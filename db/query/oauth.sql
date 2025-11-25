-- name: UpsertOAuthToken :exec
INSERT INTO oauth_tokens (
    user_id,
    provider,
    access_token,
    refresh_token,
    expiry
) VALUES (
    $1, $2, $3, $4, $5
)
ON CONFLICT (user_id, provider) DO UPDATE
SET
    access_token = EXCLUDED.access_token,
    refresh_token = EXCLUDED.refresh_token,
    expiry = EXCLUDED.expiry;

-- name: GetOauthToken :one
SELECT * FROM oauth_tokens
WHERE user_id = $1 AND provider = $2;
