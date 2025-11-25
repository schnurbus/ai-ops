CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255), -- Nullable wenn nur OAuth
    github_id BIGINT,
    avatar_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE oauth_tokens (
    user_id INT REFERENCES users(id),
    provider VARCHAR(50) DEFAULT 'github',
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    expiry TIMESTAMP,
    PRIMARY KEY (user_id, provider)
);

CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id),
    repo_name VARCHAR(255),
    repo_url TEXT,
    dockerfile_content TEXT,
    helm_chart_content JSONB, -- Speichert die Struktur des Charts
    created_at TIMESTAMP DEFAULT NOW()
);
