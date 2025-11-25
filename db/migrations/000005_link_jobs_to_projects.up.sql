ALTER TABLE analysis_jobs ADD COLUMN project_id INT REFERENCES projects(id);
