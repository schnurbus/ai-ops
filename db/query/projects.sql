-- name: CreateProject :one
INSERT INTO projects (
    user_id,
    repo_name,
    repo_url,
    dockerfile_content,
    helm_chart_content
) VALUES (
    $1, $2, $3, $4, $5
) RETURNING *;

-- name: GetProjectsByUserID :many
SELECT * FROM projects
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: GetProject :one
SELECT * FROM projects
WHERE id = $1 LIMIT 1;
