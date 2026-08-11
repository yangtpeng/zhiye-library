# COMP3111 Library Management System

Minimal setup guide for running this project on any device.

## What This Project Is
- Full-stack library system with 3 portals:
  - Student/Staff: browse, borrow, return, notifications
  - Author: submit/manage books
  - Librarian: review books and manage users

## Stack
- Backend: Spring Boot 2.7, Java 17, Maven
- Frontend: React 18, Vite
- Database: PostgreSQL

## Prerequisites
- Java 17+
- Maven 3.6+
- Node.js ^20.19.0 or >=22.12.0 and npm
- PostgreSQL 14+

## Project Structure
- `backend/` API server
- `frontend/` web app
- `database/` schema + migrations

## Setup (Works on Any Device)

### 1) Create Database
```sql
CREATE DATABASE library_db;
```

If your local PostgreSQL role does not already exist, create one that matches your OS username, or set `DB_USERNAME` explicitly:

**macOS/Linux:**
```bash
createuser --createdb "$USER"
```

**Windows (Command Prompt):**
```cmd
createuser --createdb %USERNAME%
```

Or, using `psql` on any platform:
```sql
CREATE ROLE your_os_username WITH LOGIN CREATEDB;
```

### 2) Configure Backend Env
Create `backend/.env`:
```dotenv
DB_URL=jdbc:postgresql://localhost:5432/library_db
DB_USERNAME=your_db_user
DB_PASSWORD=your_db_password
GEMINI_API_KEY=your_gemini_api_key
```

| Variable | Required | Description |
|---|---|---|
| `DB_URL` | Yes | JDBC URL for your PostgreSQL instance |
| `DB_USERNAME` | No* | PostgreSQL role name (see note below) |
| `DB_PASSWORD` | No* | Password for the PostgreSQL role |
| `GEMINI_API_KEY` | Yes | Google Gemini API key used for AI-generated book descriptions. Get one at [Google AI Studio](https://aistudio.google.com/apikey). |

> **Note on `DB_USERNAME`:** `backend/.env` is read as plain properties, not as a shell script, so values like `$USER` or `%USERNAME%` are not expanded there. If you want to rely on the fallback in `application.yml` (which uses the JVM `user.name` system property — your OS account name on all platforms), omit `DB_USERNAME` entirely; otherwise, set `DB_USERNAME` to your real PostgreSQL role name.

### 3) Initialize Schema (First Run)
```bash
psql -d library_db -f database/init/schema.sql
```

### 4) Run Backend
```bash
cd backend
mvn spring-boot:run
```
- Backend URL: `http://localhost:8080`

### 5) Run Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
- Frontend URL: `http://localhost:3000`

## API Documentation
Interactive API docs are available via Swagger UI while the backend is running:
```
http://localhost:8080/swagger-ui/index.html
```

## Verify It Works
1. Open `http://localhost:3000`
2. Register/login in any portal
3. Confirm backend is responding at `http://localhost:8080/api`

## Troubleshooting
- `role "postgres" does not exist`: set `DB_USERNAME` in `backend/.env` to a real PostgreSQL role, or omit `DB_USERNAME` and let `application.yml` use your OS account name (via the JVM `user.name` system property) as the fallback.
- `role "$USER" does not exist`: you likely put `$USER` literally into `backend/.env`; replace it with your actual username or remove `DB_USERNAME`.
- `500` on API calls right after schema changes: restart the backend so Flyway can apply the latest migrations on startup; migration files live under `backend/src/main/resources/db/migration`.
- Empty data in `psql`: confirm you are connected to the same DB/user as `backend/.env`.
- Port conflicts: change backend/frontend ports in config if needed.

## Team
- Darren - Task 1 (Student/Staff Portal)
- Alpha - Task 2 (Author Portal)
- Calvin - Task 3 (Librarian Portal)
