# Architektur-Entwurf: AI DevOps Generator

## Tech Stack

- Backend: Go (Golang)
    - Web Framework: GoFiber
    - sqlc für Datenbank-Interaktion
    - migrate für Datenbank-Migrationen
    - GitHub Client: google/go-github
    - AI Client: Gemini API (oder Anthropic) für die Analyse
    - **Worker**: Integrierter Go-Worker für asynchrone Jobs (via Goroutines)
- Frontend: Next.js 16 (App Router) + React 19 + Tailwind CSS v4
- Datenbank: PostgreSQL (für User, Sessions, Repositories, Projekt-History und Job-Queue)

## Datenbank-Schema (PostgreSQL)

```sql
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

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token TEXT NOT NULL,
    user_agent TEXT NOT NULL,
    client_ip VARCHAR(45) NOT NULL,
    is_blocked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE repositories (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    github_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    description TEXT,
    language VARCHAR(100),
    stars INT DEFAULT 0,
    html_url TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, github_id)
);

CREATE TABLE analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repo_id INT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, running, completed, failed
    logs TEXT, -- Einfacher Log-Speicher für den User
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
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
```

## Der Workflow (Step-by-Step)

### Schritt A: Authentifizierung (Email/Password & GitHub OAuth)

1. **Register/Login**:
    - User kann sich mit Email/Passwort registrieren oder einloggen.
    - Alternativ: Login via GitHub OAuth.
2. **Session Management**:
    - Backend erstellt Access Token (kurzlebig) und Refresh Token (langlebig).
    - Refresh Token wird in `sessions` Tabelle gespeichert.
    - Tokens werden als HTTP-only Cookies gesetzt.

### Schritt B: Repository Sync

1. User verbindet GitHub Account (falls noch nicht geschehen).
2. Backend holt Repositories via GitHub API.
3. Repositories werden in der `repositories` Tabelle gecached.

### Schritt C: Repository Analyse (Der AI Agent)

Wir nutzen einen **integrierten asynchronen Worker** im Backend, um die Analyse durchzuführen, ohne den Web-Server zu blockieren.

#### Architektur:
1. **Job Queue**: Wir nutzen PostgreSQL als Queue (`analysis_jobs` Tabelle).
2. **Worker**: Eine Go-Routine im Backend pollt die DB (mit `FOR UPDATE SKIP LOCKED`) nach neuen Jobs.

#### Ablauf:
1. **Trigger**: User klickt im Frontend auf "Analyze".
2. **API**: `POST /api/v1/analyze` erstellt einen Eintrag in `analysis_jobs` (Status: `pending`) und returnt sofort `202 Accepted`.
3. **Worker**:
    - Holt sich den nächsten Job.
    - Setzt Status auf `running`.
    - Holt File-Tree von GitHub.
    - Lädt relevante Files (package.json, etc.).
    - Sendet Prompt an Gemini AI.
    - Erstellt Dockerfile & Helm Chart (vorerst nur Mock/Log).
    - Setzt Status auf `completed` und speichert Ergebnis (später in `projects` Tabelle).

### API Endpoints (Go) - V1

- **Auth**:
    - `POST /api/v1/register`: Neuer User.
    - `POST /api/v1/login`: Login mit Email/Passwort.
    - `POST /api/v1/refresh`: Refresh Access Token.
    - `GET /api/v1/me`: Aktueller User.
    - `GET /api/v1/auth/github/login`: Start GitHub OAuth.
    - `GET /api/v1/auth/github/callback`: GitHub OAuth Callback.
- **Repositories**:
    - `GET /api/v1/repositories`: Listet alle Repos des Users (aus DB).
- **Analyze**:
    - `POST /api/v1/analyze`: Erstellt einen Analyse-Job.

## API Documentation

The API is documented using OpenAPI 3.0.0. The specification file is located at `openapi.yaml`.

> [!IMPORTANT]
> This OpenAPI specification must be kept in sync with the backend code. Whenever endpoints are added, modified, or removed, the `openapi.yaml` file must be updated accordingly.