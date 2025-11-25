-- name: CreateAnalysisJob :one
INSERT INTO analysis_jobs (
    repo_id,
    user_id,
    status
) VALUES (
    $1, $2, 'pending'
) RETURNING *;

-- name: GetAnalysisJob :one
SELECT * FROM analysis_jobs
WHERE id = $1 LIMIT 1;

-- name: GetNextPendingAnalysisJob :one
SELECT * FROM analysis_jobs
WHERE status = 'pending'
ORDER BY created_at ASC
LIMIT 1
FOR UPDATE SKIP LOCKED;

-- name: UpdateAnalysisJobStatus :one
UPDATE analysis_jobs
SET 
    status = $2,
    logs = COALESCE(logs, '') || $3,
    project_id = COALESCE(sqlc.narg('project_id'), project_id),
    updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: GetAnalysisJobsByRepo :many
SELECT * FROM analysis_jobs
WHERE repo_id = $1
ORDER BY created_at DESC;
