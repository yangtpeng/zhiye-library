[![CI](https://github.com/yangtpeng/zhiye-library/actions/workflows/ci.yml/badge.svg)](https://github.com/yangtpeng/zhiye-library/actions/workflows/ci.yml)

# 知页图书馆

基于 [dsjwong/library-management-system](https://github.com/dsjwong/library-management-system) 修改，保留 MIT 许可。中文版本包含馆藏管理、纸质书登记、读者自助借还，以及可选的千问馆藏检索。未配置千问时使用本地检索。馆员账号由管理员分配。

## 从源码运行本机版

1. 准备 Java 17、Maven、Node.js 22.12+ 和 PostgreSQL 16。使用空数据库。仓库不含个人数据、运行环境或本机登录密码。
2. 在 `frontend` 目录依次运行 `npm ci` 和 `npm run build`。在 `backend` 目录运行 `mvn package`。
3. 在项目根目录下的 `backend/.env` 配置 `DB_URL`、`DB_USERNAME`、`DB_PASSWORD`、`JWT_SECRET`（随机生成，至少 32 字节）、`LIBRARY_INITIAL_PASSWORD`（本机体验账号初始密码，至少 12 位）。请勿提交该文件。
4. 从项目根目录运行以下命令，打开 http://127.0.0.1:3000/ 。仅首次空库启动时生成 18 种样书和三个本机账号 `librarian`、`reader`、`writer`。三者共用初始密码，仅适合个人本地使用。

```shell
java -jar backend/target/library-management-1.0.0.jar --spring.profiles.active=local-library --server.address=127.0.0.1 --server.port=3000 --spring.web.resources.static-locations=file:./frontend/dist/
```

Windows 便携版的脚本保存在 [windows](windows/) 中。重建便携版时，把仓库目录命名为 `library-management-system`，将 `windows` 内的脚本和说明复制到仓库的上一级目录。在同级的 `runtime` 目录中放置 `java/bin/java.exe` 所属的 Java 17 环境、`pg/bin/pg_ctl.exe` 所属的 PostgreSQL 16 环境，以及改名为 `library.jar` 的后端构建产物。详情见[本机使用说明](windows/使用说明.md)。

以下为上游项目说明，截图和演示数据仅供参考。本机版无需导入旧版演示账号。

# Library Management System

A full-stack library management system with three role-based portals: a
**Student/Staff** portal for browsing, borrowing, and reading books; an
**Author** portal for submitting and managing manuscripts; and a
**Librarian** portal for approving submissions and administering the
catalog and user base. Built with Spring Boot, React, and PostgreSQL.

## Screenshots

| | |
|---|---|
| ![Landing page](docs/images/landing-light.png) | ![Student catalog](docs/images/student-catalog-light.png) |
| *Landing page* | *Student catalog* |
| ![Dark mode](docs/images/student-catalog-dark.png) | ![PDF reader with highlights and bookmarks](docs/images/student-pdf-reader.png) |
| *Dark mode* | *In-browser PDF reader* |
| ![Librarian approvals](docs/images/librarian-approvals.png) | ![Author portal](docs/images/author-books.png) |
| *Librarian review queue* | *Author portal* |

## Features

### Student / Staff portal
- Browse the approved catalog and borrow/return books, with a per-user
  active-borrow limit and automatic expiry-driven auto-return
- In-browser PDF reader with highlights, bookmarks and Qwen selection analysis
- Reading history with charts, exportable as PDF or CSV
- Book reviews, with AI-assisted sentiment display
- Book requests, including auto-download of papers from arXiv
- Notifications and personalized recommendations

### Author portal
- Submit and manage book manuscripts, including file/cover uploads
- Optional Qwen-generated book descriptions
- Reply to and flag reviews on owned books

### Librarian portal
- Approve or reject pending book submissions
- Manage the full user base
- Review and resolve book requests (priority, manual/alternative resolution)
- Stats dashboards across books, users, and borrowing activity

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Spring Boot 2.7.18 (Java 17), Spring Security, Spring Data JPA |
| Frontend | React 18, Vite, Mantine 8 |
| Database | PostgreSQL 16, Flyway (versioned migrations) |
| Auth | JWT (stateless), role-based access matrix |
| Testing | JUnit 5, Testcontainers (backend), Vitest (frontend) |

## Quick Start

### Prerequisites
- Java 17
- Maven 3.6+
- Node.js `^20.19.0` or `>=22.12.0`
- Docker (for PostgreSQL and for running backend integration tests)

### 1. Start the database
```bash
docker compose up -d
```
Starts PostgreSQL 16 on **port 5433** (mapped from the container's 5432),
database `library_db`, with a persistent named volume.

### 2. Configure the backend
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env`:
- `JWT_SECRET` — **required**. Generate one with:
  ```bash
  openssl rand -base64 48
  ```
  The backend fails fast at startup if this is missing or shorter than 32 bytes.
- `DASHSCOPE_API_KEY` — optional Qwen key. When left empty, AI-dependent
  features disable cleanly and the rest of the app works normally.
- `DASHSCOPE_BASE_URL` — optional OpenAI-compatible DashScope endpoint. It
  defaults to `https://dashscope.aliyuncs.com/compatible-mode/v1`.
- `QWEN_MODEL` — optional model name. It defaults to `qwen-plus`.

### 3. Run the backend
```bash
cd backend
mvn spring-boot:run
```
Flyway applies all schema migrations automatically on startup — no manual
SQL step is required. Backend runs at `http://localhost:8080`.

### 4. (Optional) Load demo data
```bash
psql "postgresql://postgres:postgres@localhost:5433/library_db" -f database/seed/demo-seed.sql
```
Seeds four demo accounts (metadata only — no book files/covers) and a
handful of approved books. All four accounts share the password `Demo1234!`:

| Username | Role |
|---|---|
| `demo_student` | STUDENT |
| `demo_staff` | STAFF |
| `demo_author` | AUTHOR |
| `demo_librarian` | LIBRARIAN |

### 5. Run the frontend
```bash
cd frontend
npm ci
npm run dev
```
Open `http://localhost:3000`.

## Running Tests

```bash
# Backend: ~170 backend tests (unit + Testcontainers integration) —
# Testcontainers spins up real PostgreSQL containers, so Docker must be running
cd backend && mvn verify

# Frontend: 25 frontend tests, plus lint and a production build
cd frontend && npm run lint && npm test && npm run build
```

## API Documentation

Swagger UI is available while the backend is running:
```
http://localhost:8080/swagger-ui/index.html
```
Disable it in any shared/public deployment with `SPRINGDOC_ENABLED=false`.

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DB_URL` | No | `jdbc:postgresql://localhost:5432/library_db?...` | JDBC URL. `backend/.env.example` sets this to port 5433 to match `docker-compose.yml`. |
| `DB_USERNAME` | No | `postgres` | PostgreSQL role. |
| `DB_PASSWORD` | No | — | PostgreSQL password. |
| `JWT_SECRET` | **Yes** | — | HS256 signing secret, ≥32 bytes. No default; startup fails without it. |
| `DASHSCOPE_API_KEY` | No | — | Enables Qwen Agent, text analysis, descriptions, sentiment analysis and recommendation explanations. |
| `DASHSCOPE_BASE_URL` | No | `https://dashscope.aliyuncs.com/compatible-mode/v1` | OpenAI-compatible DashScope endpoint. |
| `QWEN_MODEL` | No | `qwen-plus` | Qwen model used by the unified AI gateway. |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:3000` | Comma-separated list of allowed origins. |
| `SPRINGDOC_ENABLED` | No | `true` | Toggles Swagger UI / OpenAPI docs. |

## Security Note

Self-registration is restricted to STUDENT, STAFF and AUTHOR. Librarians
must be provisioned separately. The local-library profile is for local use only.

**Do not deploy this instance to the public internet as-is.** For a real
deployment, gate librarian and author registration behind an invite,
approval step, or admin-only creation flow.

## Known Limitations

- Timestamps are stored without timezone information (server-local); there
  is no UTC normalization.
- Spring Boot stays pinned at 2.7.18, its terminal OSS release. A 3.x
  migration is future work, not scheduled here; its dependency tree carries
  some unpatched CVEs from the 2.7 line, which is acceptable for a demo but
  not for production use.
- No refresh tokens — JWTs expire after 24 hours and the user must log in
  again.
- Book files are stored as PostgreSQL `bytea` columns. This is adequate for
  a demo/portfolio scale; a production system would use object storage
  (e.g. S3) instead.
- The production frontend build needs a reverse proxy configured for
  `/api` (development relies on Vite's dev-server proxy in `vite.config.js`).

## Architecture

```
 React SPA (Vite, Mantine)
        │  REST calls to /api/*
        ▼
 Spring Boot application
   ├─ Security filter chain: stateless JWT auth, role-based
   │  access matrix, ownership checks per resource
   └─ JPA / Flyway-managed schema
        ▼
 PostgreSQL 16
```
- **Security filter chain**: every request passes through a stateless JWT
  filter; `SecurityConfig` enforces a role matrix (STUDENT/STAFF/AUTHOR/
  LIBRARIAN) plus per-resource ownership checks, with 401/403 responses
  serialized to a consistent JSON error envelope.
- **Flyway**: the schema is defined entirely by versioned migrations
  (`V1`–`V13` under `backend/src/main/resources/db/migration`), applied
  automatically on backend startup — there is no manual schema step.

## Team

This project originated as a COMP3111 group assignment:
- **Darren** — Task 1: Student/Staff Portal
- **Alpha** — Task 2: Author Portal
- **Calvin** — Task 3: Librarian Portal

Since the course, the project has been substantially reworked: the frontend
was rebuilt, the security layer hardened, and a full test suite added.

## Documentation

- [API & Security Contracts](docs/CONTRACTS.md) — the authorization matrix,
  ownership rules, and error-envelope contract the backend enforces.

## License

MIT — see [LICENSE](LICENSE).
