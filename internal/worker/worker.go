package worker

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/google/generative-ai-go/genai"
	"github.com/google/go-github/v69/github"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/schnurbus/ai-ops/internal/db"
	"golang.org/x/oauth2"
	"google.golang.org/api/option"
)

type Worker struct {
	store *db.Queries
	db    *pgxpool.Pool
}

func NewWorker(pool *pgxpool.Pool) *Worker {
	return &Worker{
		store: db.New(pool),
		db:    pool,
	}
}

func (w *Worker) Start(ctx context.Context) {
	log.Println("Worker started...")
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("Worker stopping...")
			return
		case <-ticker.C:
			w.processNextJob(ctx)
		}
	}
}

func (w *Worker) processNextJob(ctx context.Context) {
	tx, err := w.db.Begin(ctx)
	if err != nil {
		log.Printf("Worker: Failed to begin transaction: %v", err)
		return
	}
	defer tx.Rollback(ctx)

	q := w.store.WithTx(tx)

	job, err := q.GetNextPendingAnalysisJob(ctx)
	if err != nil {
		if err != pgx.ErrNoRows {
			log.Printf("Worker: Error fetching job: %v", err)
		}
		return
	}

	log.Printf("Worker: Picked up job %s for repo %d", job.ID.String(), job.RepoID)

	_, err = q.UpdateAnalysisJobStatus(ctx, db.UpdateAnalysisJobStatusParams{
		ID:        job.ID,
		Status:    "running",
		Logs:      pgtype.Text{String: "Job started\n", Valid: true},
		ProjectID: pgtype.Int4{Valid: false},
	})
	if err != nil {
		log.Printf("Worker: Failed to update job status to running: %v", err)
		return
	}

	if err := tx.Commit(ctx); err != nil {
		log.Printf("Worker: Failed to commit transaction: %v", err)
		return
	}

	w.executeJob(ctx, job)
}

func (w *Worker) executeJob(ctx context.Context, job db.AnalysisJob) {
	log.Printf("Worker: Executing job %s...", job.ID.String())

	// 1. Fetch Job Details (Repo & User)
	repo, err := w.store.GetRepository(ctx, job.RepoID)
	if err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Failed to fetch repository: %v", err))
		return
	}

	// 2. Fetch User's GitHub Token
	token, err := w.store.GetOauthToken(ctx, db.GetOauthTokenParams{
		UserID:   repo.UserID,
		Provider: "github",
	})
	if err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Failed to fetch GitHub token: %v", err))
		return
	}

	// 3. Initialize GitHub Client
	ts := oauth2.StaticTokenSource(
		&oauth2.Token{AccessToken: token.AccessToken},
	)
	tc := oauth2.NewClient(ctx, ts)
	ghClient := github.NewClient(tc)

	// 4. Fetch File Tree
	w.logJob(ctx, job.ID, "Fetching repository file tree...")
	tree, _, err := ghClient.Git.GetTree(ctx, repo.FullName, repo.FullName, "HEAD", true)
	if err != nil {
		// Fallback: try to get the default branch if "HEAD" fails or just list root
		// But usually owner/repo is enough. Wait, GetTree takes owner, repo, sha.
		// We need the owner and repo name split.
		parts := strings.Split(repo.FullName, "/")
		if len(parts) != 2 {
			w.failJob(ctx, job.ID, fmt.Sprintf("Invalid repo full name: %s", repo.FullName))
			return
		}
		owner, repoName := parts[0], parts[1]

		// Get default branch SHA first
		r, _, errRepo := ghClient.Repositories.Get(ctx, owner, repoName)
		if errRepo != nil {
			w.failJob(ctx, job.ID, fmt.Sprintf("Failed to get repo info: %v", errRepo))
			return
		}

		tree, _, err = ghClient.Git.GetTree(ctx, owner, repoName, r.GetDefaultBranch(), true)
		if err != nil {
			w.failJob(ctx, job.ID, fmt.Sprintf("Failed to fetch git tree: %v", err))
			return
		}
	}

	// 5. Identify and Fetch Key Files
	var fileTreeStr strings.Builder
	var fileContents strings.Builder

	interestingFiles := map[string]bool{
		"Dockerfile": true, "docker-compose.yml": true, "package.json": true,
		"go.mod": true, "requirements.txt": true, "pom.xml": true,
		"build.gradle": true, "Makefile": true, "Gemfile": true,
		"composer.json": true, "mix.exs": true, "Cargo.toml": true,
	}

	parts := strings.Split(repo.FullName, "/")
	owner, repoName := parts[0], parts[1]

	for _, entry := range tree.Entries {
		path := entry.GetPath()
		fileTreeStr.WriteString(path + "\n")

		if interestingFiles[path] || strings.HasSuffix(path, ".json") || strings.HasSuffix(path, ".yaml") || strings.HasSuffix(path, ".yml") {
			// Limit to root or depth 1 for now to save tokens, or just specific names
			if strings.Count(path, "/") > 1 {
				continue
			}

			// Fetch content
			content, _, _, err := ghClient.Repositories.GetContents(ctx, owner, repoName, path, nil)
			if err == nil && content != nil {
				decoded, err := content.GetContent()
				if err == nil {
					// Truncate large files
					if len(decoded) > 5000 {
						decoded = decoded[:5000] + "...(truncated)"
					}
					fileContents.WriteString(fmt.Sprintf("\n--- %s ---\n%s\n", path, decoded))
				}
			}
		}
	}

	// 6. Call Gemini
	w.logJob(ctx, job.ID, "Analyzing with Gemini AI...")
	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" {
		w.failJob(ctx, job.ID, "GEMINI_API_KEY not set")
		return
	}

	genaiClient, err := genai.NewClient(ctx, option.WithAPIKey(apiKey))
	if err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Failed to create Gemini client: %v", err))
		return
	}
	defer genaiClient.Close()

	// iter := genaiClient.ListModels(ctx)
	// for {
	// 	m, err := iter.Next()
	// 	if err == iterator.Done {
	// 		break
	// 	}
	// 	if err != nil {
	// 		panic(err)
	// 	}
	// 	fmt.Println(m.Name, m.Description)
	// }

	model := genaiClient.GenerativeModel("gemini-3-pro-preview")
	model.SetTemperature(0.2) // Low temperature for deterministic code generation

	prompt := fmt.Sprintf(`
You are a DevOps expert. Analyze the following project structure and configuration files to generate a deployment strategy.

Project Structure:
%s

Configuration Files Content:
%s

Task:
1. Determine the programming language and framework.
2. Create a production-ready Multi-Stage Dockerfile.
3. Create a Helm Chart structure (values.yaml).

Output must be valid JSON with the following structure:
{
  "language": "string",
  "framework": "string",
  "dockerfile": "string",
  "helm_values": "string (yaml content)",
  "helm_deployment": "string (yaml content)"
}
Return ONLY the JSON.
`, fileTreeStr.String(), fileContents.String())

	resp, err := model.GenerateContent(ctx, genai.Text(prompt))
	if err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Gemini generation failed: %v", err))
		return
	}

	if len(resp.Candidates) == 0 || resp.Candidates[0].Content == nil {
		w.failJob(ctx, job.ID, "Gemini returned no content")
		return
	}

	part := resp.Candidates[0].Content.Parts[0]
	text, ok := part.(genai.Text)
	if !ok {
		w.failJob(ctx, job.ID, "Gemini returned non-text content")
		return
	}

	// Clean up JSON (remove markdown code blocks if present)
	jsonStr := string(text)
	jsonStr = strings.TrimPrefix(jsonStr, "```json")
	jsonStr = strings.TrimPrefix(jsonStr, "```")
	jsonStr = strings.TrimSuffix(jsonStr, "```")
	jsonStr = strings.TrimSpace(jsonStr)

	var result struct {
		Language       string `json:"language"`
		Framework      string `json:"framework"`
		Dockerfile     string `json:"dockerfile"`
		HelmValues     string `json:"helm_values"`
		HelmDeployment string `json:"helm_deployment"`
	}

	if err := json.Unmarshal([]byte(jsonStr), &result); err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Failed to parse Gemini output: %v. Output: %s", err, jsonStr))
		return
	}

	// 7. Save Project
	helmContent := map[string]string{
		"values.yaml":     result.HelmValues,
		"deployment.yaml": result.HelmDeployment,
	}
	helmBytes, _ := json.Marshal(helmContent)

	project, err := w.store.CreateProject(ctx, db.CreateProjectParams{
		UserID:            pgtype.Int4{Int32: job.UserID, Valid: true},
		RepoName:          pgtype.Text{String: repo.Name, Valid: true},
		RepoUrl:           pgtype.Text{String: repo.HtmlUrl, Valid: true},
		DockerfileContent: pgtype.Text{String: result.Dockerfile, Valid: true},
		HelmChartContent:  helmBytes,
	})
	if err != nil {
		w.failJob(ctx, job.ID, fmt.Sprintf("Failed to save project: %v", err))
		return
	}

	// 8. Complete Job
	w.store.UpdateAnalysisJobStatus(ctx, db.UpdateAnalysisJobStatusParams{
		ID:        job.ID,
		Status:    "completed",
		Logs:      pgtype.Text{String: fmt.Sprintf("Analysis completed. Detected %s/%s.\n", result.Language, result.Framework), Valid: true},
		ProjectID: pgtype.Int4{Int32: project.ID, Valid: true},
	})
	log.Printf("Worker: Job %s completed successfully", job.ID.String())
}

func (w *Worker) failJob(ctx context.Context, jobID pgtype.UUID, reason string) {
	log.Printf("Worker: Job %s failed: %s", jobID.String(), reason)
	w.store.UpdateAnalysisJobStatus(ctx, db.UpdateAnalysisJobStatusParams{
		ID:        jobID,
		Status:    "failed",
		Logs:      pgtype.Text{String: fmt.Sprintf("Failed: %s\n", reason), Valid: true},
		ProjectID: pgtype.Int4{Valid: false},
	})
}

func (w *Worker) logJob(ctx context.Context, jobID pgtype.UUID, message string) {
	w.store.UpdateAnalysisJobStatus(ctx, db.UpdateAnalysisJobStatusParams{
		ID:        jobID,
		Status:    "running",
		Logs:      pgtype.Text{String: message + "\n", Valid: true},
		ProjectID: pgtype.Int4{Valid: false},
	})
}

func uuidToPgtype(id uuid.UUID) pgtype.UUID {
	return pgtype.UUID{Bytes: id, Valid: true}
}
