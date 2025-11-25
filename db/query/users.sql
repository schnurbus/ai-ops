-- name: CreateUser :one
INSERT INTO users (
  email,
  password_hash,
  github_id,
  avatar_url
) VALUES (
  $1, $2, $3, $4
) RETURNING *;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email = $1 LIMIT 1;

-- name: HasGithubToken :one
SELECT EXISTS (
    SELECT 1 FROM oauth_tokens
    WHERE user_id = $1 AND provider = 'github'
);

-- name: GetUserByID :one
SELECT * FROM users
WHERE id = $1 LIMIT 1;
