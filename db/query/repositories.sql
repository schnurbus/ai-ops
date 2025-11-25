-- name: CreateRepository :one
INSERT INTO repositories (
    user_id,
    github_id,
    name,
    full_name,
    description,
    language,
    stars,
    html_url
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8
) RETURNING *;

-- name: GetRepositoriesByUserID :many
SELECT * FROM repositories
WHERE user_id = $1
ORDER BY stars DESC;

-- name: DeleteRepositoriesByUserID :exec
DELETE FROM repositories
WHERE user_id = $1;

-- name: GetRepository :one
SELECT * FROM repositories
WHERE id = $1 LIMIT 1;
