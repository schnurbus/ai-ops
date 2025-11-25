package handlers

import (
	"net/http"
	"os"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/schnurbus/ai-ops/internal/db"
	"github.com/schnurbus/ai-ops/internal/server"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	server *server.Server
}

func NewAuthHandler(s *server.Server) *AuthHandler {
	return &AuthHandler{server: s}
}

type registerRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type userResponse struct {
	ID                int32     `json:"id"`
	Email             string    `json:"email"`
	CreatedAt         time.Time `json:"created_at"`
	ConnectedToGithub bool      `json:"connected_to_github"`
}

func newUserResponse(user db.User, connectedToGithub bool) userResponse {
	return userResponse{
		ID:                user.ID,
		Email:             user.Email,
		CreatedAt:         user.CreatedAt.Time,
		ConnectedToGithub: connectedToGithub,
	}
}

const (
	accessTokenDur  = 15 * time.Minute
	refreshTokenDur = 7 * 24 * time.Hour
)

func (h *AuthHandler) generateTokenPair(userID int32) (string, string, error) {
	// Access Token
	accessToken := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": userID,
		"exp": time.Now().Add(accessTokenDur).Unix(),
	})

	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "super-secret-key-change-me"
	}

	accessTokenString, err := accessToken.SignedString([]byte(secret))
	if err != nil {
		return "", "", err
	}

	// Refresh Token (just a random string or JWT? Plan said random string in DB, but JWT is easier to validate stateless if needed.
	// But we store it in DB, so random string (UUID) is fine and safer.
	// Let's use UUID for refresh token.
	refreshToken := uuid.New().String()

	return accessTokenString, refreshToken, nil
}

func (h *AuthHandler) setCookies(c *fiber.Ctx, accessToken, refreshToken string) {
	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		Path:     "/",
		HTTPOnly: true,
		Expires:  time.Now().Add(accessTokenDur),
		SameSite: "Lax", // or Strict
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    refreshToken,
		Path:     "/",
		HTTPOnly: true,
		Expires:  time.Now().Add(refreshTokenDur),
		SameSite: "Lax",
	})
}

func (h *AuthHandler) Register(c *fiber.Ctx) error {
	var req registerRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(http.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to hash password"})
	}

	arg := db.CreateUserParams{
		Email:        req.Email,
		PasswordHash: pgtype.Text{String: string(hashedPassword), Valid: true},
	}

	user, err := h.server.Store.CreateUser(c.UserContext(), arg)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to create user"})
	}

	accessToken, refreshToken, err := h.generateTokenPair(user.ID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to generate tokens"})
	}

	sessionID := uuid.New()
	sessionArg := db.CreateSessionParams{
		ID:           pgtype.UUID{Bytes: sessionID, Valid: true},
		UserID:       user.ID,
		RefreshToken: refreshToken,
		UserAgent:    string(c.Context().UserAgent()),
		ClientIp:     c.IP(),
		IsBlocked:    false,
		ExpiresAt:    pgtype.Timestamp{Time: time.Now().Add(refreshTokenDur), Valid: true},
	}

	_, err = h.server.Store.CreateSession(c.UserContext(), sessionArg)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to create session"})
	}

	h.setCookies(c, accessToken, refreshToken)

	hasGithub, err := h.server.Store.HasGithubToken(c.UserContext(), user.ID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to check github connection"})
	}

	return c.JSON(newUserResponse(user, hasGithub))
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	var req loginRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(http.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	user, err := h.server.Store.GetUserByEmail(c.UserContext(), req.Email)
	if err != nil {
		if err == pgx.ErrNoRows {
			return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid credentials"})
		}
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Internal server error"})
	}

	if !user.PasswordHash.Valid {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid credentials"})
	}

	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash.String), []byte(req.Password))
	if err != nil {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid credentials"})
	}

	accessToken, refreshToken, err := h.generateTokenPair(user.ID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to generate tokens"})
	}

	sessionID := uuid.New()
	sessionArg := db.CreateSessionParams{
		ID:           pgtype.UUID{Bytes: sessionID, Valid: true},
		UserID:       user.ID,
		RefreshToken: refreshToken,
		UserAgent:    string(c.Context().UserAgent()),
		ClientIp:     c.IP(),
		IsBlocked:    false,
		ExpiresAt:    pgtype.Timestamp{Time: time.Now().Add(refreshTokenDur), Valid: true},
	}

	_, err = h.server.Store.CreateSession(c.UserContext(), sessionArg)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to create session"})
	}

	h.setCookies(c, accessToken, refreshToken)

	hasGithub, err := h.server.Store.HasGithubToken(c.UserContext(), user.ID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to check github connection"})
	}

	return c.JSON(newUserResponse(user, hasGithub))
}

func (h *AuthHandler) Refresh(c *fiber.Ctx) error {
	refreshToken := c.Cookies("refresh_token")
	if refreshToken == "" {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Missing refresh token"})
	}

	session, err := h.server.Store.GetSessionByRefreshToken(c.UserContext(), refreshToken)
	if err != nil {
		if err == pgx.ErrNoRows {
			return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid refresh token"})
		}
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Internal server error"})
	}

	if session.IsBlocked {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Session blocked"})
	}

	if session.ExpiresAt.Time.Before(time.Now()) {
		return c.Status(http.StatusUnauthorized).JSON(fiber.Map{"error": "Session expired"})
	}

	accessToken, _, err := h.generateTokenPair(session.UserID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to generate tokens"})
	}

	// We only rotate access token here. Refresh token remains same until expiry.
	// Optionally we could rotate refresh token too, but let's keep it simple for now.
	// Just set the new access token cookie.

	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    accessToken,
		Path:     "/",
		HTTPOnly: true,
		Expires:  time.Now().Add(accessTokenDur),
		SameSite: "Lax",
	})

	return c.JSON(fiber.Map{"access_token": accessToken})
}

func (h *AuthHandler) Me(c *fiber.Ctx) error {
	userToken := c.Locals("user").(*jwt.Token)
	claims := userToken.Claims.(jwt.MapClaims)
	userID := int32(claims["sub"].(float64))

	user, err := h.server.Store.GetUserByID(c.UserContext(), userID)
	if err != nil {
		if err == pgx.ErrNoRows {
			return c.Status(http.StatusNotFound).JSON(fiber.Map{"error": "User not found"})
		}
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Internal server error"})
	}

	hasGithub, err := h.server.Store.HasGithubToken(c.UserContext(), user.ID)
	if err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to check github connection"})
	}

	return c.JSON(newUserResponse(user, hasGithub))
}
