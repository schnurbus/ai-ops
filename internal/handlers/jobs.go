package handlers

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/schnurbus/ai-ops/internal/server"
)

type JobHandler struct {
	server *server.Server
}

func NewJobHandler(s *server.Server) *JobHandler {
	return &JobHandler{server: s}
}

func (h *JobHandler) GetAnalysisJob(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		return c.Status(http.StatusBadRequest).JSON(fiber.Map{"error": "Invalid job ID"})
	}

	job, err := h.server.Store.GetAnalysisJob(c.UserContext(), pgtype.UUID{Bytes: id, Valid: true})
	if err != nil {
		return c.Status(http.StatusNotFound).JSON(fiber.Map{"error": "Job not found"})
	}

	return c.JSON(job)
}

func (h *JobHandler) DownloadProjectAssets(c *fiber.Ctx) error {
	idStr := c.Params("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		return c.Status(http.StatusBadRequest).JSON(fiber.Map{"error": "Invalid project ID"})
	}

	project, err := h.server.Store.GetProject(c.UserContext(), int32(id))
	if err != nil {
		return c.Status(http.StatusNotFound).JSON(fiber.Map{"error": "Project not found"})
	}

	// Create ZIP
	buf := new(bytes.Buffer)
	w := zip.NewWriter(buf)

	// Dockerfile
	if project.DockerfileContent.Valid {
		f, err := w.Create("Dockerfile")
		if err != nil {
			return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to create zip"})
		}
		_, err = f.Write([]byte(project.DockerfileContent.String))
		if err != nil {
			return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to write zip"})
		}
	}

	// Helm Chart
	if len(project.HelmChartContent) > 0 {
		var helmFiles map[string]string
		if err := json.Unmarshal(project.HelmChartContent, &helmFiles); err == nil {
			for name, content := range helmFiles {
				f, err := w.Create("helm/" + name)
				if err != nil {
					continue
				}
				_, err = f.Write([]byte(content))
				if err != nil {
					continue
				}
			}
		}
	}

	if err := w.Close(); err != nil {
		return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to close zip"})
	}

	c.Set("Content-Type", "application/zip")
	c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=\"project-%d-assets.zip\"", id))
	return c.Send(buf.Bytes())
}
