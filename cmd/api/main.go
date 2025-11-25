package main

import (
	"context"
	"log"
	"os"

	jwtware "github.com/gofiber/contrib/jwt"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/swagger"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"github.com/schnurbus/ai-ops/internal/db"
	"github.com/schnurbus/ai-ops/internal/handlers"
	"github.com/schnurbus/ai-ops/internal/server"
	"github.com/schnurbus/ai-ops/internal/worker"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found")
	}

	dbSource := os.Getenv("DB_SOURCE")
	if dbSource == "" {
		dbSource = "postgresql://postgres:postgres@localhost:5432/ai_ops?sslmode=disable"
	}

	connPool, err := pgxpool.New(context.Background(), dbSource)
	if err != nil {
		log.Fatal("cannot connect to db:", err)
	}
	defer connPool.Close()

	store := db.New(connPool)

	// Start Worker
	w := worker.NewWorker(connPool)
	go w.Start(context.Background())

	srv := server.NewServer(store)
	authHandler := handlers.NewAuthHandler(srv)

	// API Versioning
	api := srv.App.Group("/api")
	v1 := api.Group("/v1")

	v1.Post("/register", authHandler.Register)
	v1.Post("/login", authHandler.Login)
	v1.Post("/refresh", authHandler.Refresh)

	// OAuth Routes
	githubHandler := handlers.NewGithubHandler(srv)
	v1.Get("/auth/github/login", githubHandler.GithubLogin)
	v1.Get("/auth/github/callback", githubHandler.GithubCallback)

	// Protected Routes
	repoHandler := handlers.NewRepoHandler(srv)

	// JWT Middleware
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		jwtSecret = "super-secret-key-change-me"
	}
	v1.Use(jwtware.New(jwtware.Config{
		SigningKey:  jwtware.SigningKey{Key: []byte(jwtSecret)},
		TokenLookup: "cookie:access_token",
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "Unauthorized",
			})
		},
	}))

	v1.Get("/repositories", repoHandler.GetRepositories)
	v1.Post("/analyze", repoHandler.AnalyzeRepo)
	v1.Get("/me", authHandler.Me)

	// Swagger UI
	srv.App.Get("/openapi.yaml", func(c *fiber.Ctx) error {
		return c.SendFile("./openapi.yaml")
	})
	srv.App.Get("/swagger/*", swagger.New(swagger.Config{
		URL: "/openapi.yaml",
	}))

	log.Fatal(srv.App.Listen(":8080"))
}
