package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/schnurbus/ai-ops/internal/db"
	"github.com/schnurbus/ai-ops/internal/server"
)

type GithubHandler struct {
	server *server.Server
}

func NewGithubHandler(s *server.Server) *GithubHandler {
	return &GithubHandler{server: s}
}

func (h *GithubHandler) GithubLogin(c *fiber.Ctx) error {
	clientID := os.Getenv("GITHUB_CLIENT_ID")
	redirectURL := fmt.Sprintf("https://github.com/login/oauth/authorize?client_id=%s&scope=read:user,repo", clientID)
	return c.Redirect(redirectURL)
}

type githubTokenResponse struct {
	AccessToken string `json:"access_token"`
	TokenType   string `json:"token_type"`
	Scope       string `json:"scope"`
}

type githubUserResponse struct {
	ID    int64  `json:"id"`
	Login string `json:"login"`
}

type githubRepo struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	FullName    string `json:"full_name"`
	Description string `json:"description"`
	Language    string `json:"language"`
	Stargazers  int    `json:"stargazers_count"`
	HTMLURL     string `json:"html_url"`
}

func (h *GithubHandler) GithubCallback(c *fiber.Ctx) error {
	code := c.Query("code")
	if code == "" {
		return c.Status(http.StatusBadRequest).JSON(fiber.Map{"error": "Missing code"})
	}

	clientID := os.Getenv("GITHUB_CLIENT_ID")
	clientSecret := os.Getenv("GITHUB_CLIENT_SECRET")

	// Exchange code for token
	tokenReqURL := fmt.Sprintf("https://github.com/login/oauth/access_token?client_id=%s&client_secret=%s&code=%s", clientID, clientSecret, code)
	req, _ := http.NewRequest("POST", tokenReqURL, nil)
	req.Header.Set("Accept", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to exchange token"})
	}
	defer resp.Body.Close()

	var tokenResp githubTokenResponse
	if err := json.NewDecoder(resp.Body).Decode(&tokenResp); err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to parse token response"})
	}

	if tokenResp.AccessToken == "" {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Failed to get access token"})
	}

	// Get User Info from GitHub to verify identity (optional but good practice)
	// We need to know WHICH user is connecting.
	// Assumption: User is already logged in to our app, and we have their user ID in the JWT.
	// But wait, the callback comes from GitHub to our backend. Does it carry our cookies?
	// Yes, cookies are domain-bound. If backend and frontend are same domain (or properly CORS configured), cookies should be sent.
	// Let's check if we have the access_token cookie.

	cookieToken := c.Cookies("access_token")
	if cookieToken == "" {
		// If not logged in, we might be doing "Login with GitHub".
		// But the requirement says "Connect account". So we assume user is logged in.
		// If not logged in, we should probably fail or handle login.
		// For now, let's assume "Connect" flow requires login.
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Not logged in"})
	}

	// Parse JWT to get User ID
	token, err := jwt.Parse(cookieToken, func(token *jwt.Token) (interface{}, error) {
		return []byte("super-secret-key-change-me"), nil // TODO: Env
	})

	if err != nil || !token.Valid {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid session"})
	}

	claims := token.Claims.(jwt.MapClaims)
	userID := int32(claims["sub"].(float64))

	// Store OAuth Token
	err = h.server.Store.UpsertOAuthToken(c.UserContext(), db.UpsertOAuthTokenParams{
		UserID:       userID,
		Provider:     "github",
		AccessToken:  tokenResp.AccessToken,
		RefreshToken: pgtype.Text{Valid: false}, // GitHub doesn't always give refresh tokens for web flow unless configured
		Expiry:       pgtype.Timestamp{Valid: false},
	})
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to store token"})
	}

	// Fetch Repositories
	go h.fetchAndStoreRepos(userID, tokenResp.AccessToken)

	// Redirect to Dashboard
	return c.Redirect("http://localhost:3000/dashboard")
}

func (h *GithubHandler) fetchAndStoreRepos(userID int32, accessToken string) {
	// Background task to fetch repos
	// In a real app, use a worker queue.
	ctx := context.Background()

	req, _ := http.NewRequest("GET", "https://api.github.com/user/repos?sort=updated&per_page=100", nil)
	req.Header.Set("Authorization", "Bearer "+accessToken)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		fmt.Println("Failed to fetch repos:", err)
		return
	}
	defer resp.Body.Close()

	var repos []githubRepo
	if err := json.NewDecoder(resp.Body).Decode(&repos); err != nil {
		fmt.Println("Failed to decode repos:", err)
		return
	}

	// Clear old repos? Or update?
	// For simplicity, let's delete old ones and insert new ones.
	// Transaction would be better.

	_ = h.server.Store.DeleteRepositoriesByUserID(ctx, userID)

	for _, repo := range repos {
		_, err := h.server.Store.CreateRepository(ctx, db.CreateRepositoryParams{
			UserID:      userID,
			GithubID:    repo.ID,
			Name:        repo.Name,
			FullName:    repo.FullName,
			Description: pgtype.Text{String: repo.Description, Valid: repo.Description != ""},
			Language:    pgtype.Text{String: repo.Language, Valid: repo.Language != ""},
			Stars:       pgtype.Int4{Int32: int32(repo.Stargazers), Valid: true},
			HtmlUrl:     repo.HTMLURL,
		})
		if err != nil {
			fmt.Println("Failed to insert repo:", err)
		}
	}
}
