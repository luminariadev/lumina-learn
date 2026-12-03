<div align="center">

# Lumina Learn

### Learning Management System with native academic-agent integration

Laravel 13 API, Rust integration engine built on `academic-core`, and a responsive React web app, all on PostgreSQL (Neon).

[![CI](https://github.com/luminariadev/lumina-learn/actions/workflows/ci.yml/badge.svg)](https://github.com/luminariadev/lumina-learn/actions/workflows/ci.yml)
[![Docker](https://github.com/luminariadev/lumina-learn/actions/workflows/docker.yml/badge.svg)](https://github.com/luminariadev/lumina-learn/actions/workflows/docker.yml)
[![Release](https://img.shields.io/github/v/release/luminariadev/lumina-learn?display_name=tag)](https://github.com/luminariadev/lumina-learn/releases)
[![License: MIT](https://img.shields.io/github/license/luminariadev/lumina-learn)](LICENSE)
[![Laravel 13](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)](https://laravel.com)
[![PHP 8.3+](https://img.shields.io/badge/PHP-8.3%2B-777BB4?logo=php&logoColor=white)](https://www.php.net)
[![Rust 1.82+](https://img.shields.io/badge/Rust-1.82%2B-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![PostgreSQL on Neon](https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=white)](https://neon.tech)
[![academic-agent](https://img.shields.io/badge/academic--agent-v0.4.0%20compatible-6E56CF)](https://github.com/luminariadev/academic-agent)
[![GHCR](https://img.shields.io/badge/ghcr.io-lumina--learn-blue?logo=docker&logoColor=white)](https://github.com/luminariadev?tab=packages&repo_name=lumina-learn)

</div>

## Why Lumina Learn

Campus LMS deadlines usually live in one place while students actually work from Discord, phone calendars and personal reminders. Lumina Learn is a full LMS (classes, live and recorded lessons, video library, materials, assignments, grading) that speaks [academic-agent](https://github.com/luminariadev/academic-agent) natively:

- **Pull, zero configuration**: a student pastes one generated TOML snippet into `academic-agent.toml` and every Lumina deadline flows into academic-agent's `redb` store, the live `.ics` calendar and the H-72/H-24/H-3/OVERDUE Discord reminders.
- **All three academic-agent sync paths**: an RFC 5545 feed with `ETag`/`304` caching (`ics_feed`), a Canvas compatible REST endpoint (`canvas_api`) and a Moodle compatible web service (`moodle_api`).
- **Signed webhooks back into the LMS**: academic-agent's `[n8n]` block posts `new_academic_task` events with `X-Academic-Signature`; tasks created from Discord `/add`, uploads or webdelta show up in the Lumina dashboard.
- **Same extraction brain**: lecturers upload a syllabus (PDF, DOCX, TXT, MD) and the engine runs `academic_core::parse_document` and `extract_from_text` (LLM with the bilingual Indonesian and English heuristic fallback) to draft assignments for review.
- **Contract tested against the real thing**: CI runs academic-agent's own `sync_lms_source`, `parse_ics_events` and n8n dispatcher against the engine, so a format drift fails the build.

## Preview

![Lumina Learn Login](docs/assets/login.png)

![Lumina Learn Student Dashboard](docs/assets/dashboard-student.png)

## Architecture

```mermaid
flowchart LR
    W["lumina-web<br/>React SPA"] -- "REST /api/v1 (Sanctum)" --> A["lumina-api<br/>Laravel 13"]
    A -- "Eloquent" --> DB[("PostgreSQL<br/>Neon")]
    A -- "POST /internal/extract" --> E["lumina-engine<br/>Rust Axum + academic-core"]
    E -- "sqlx" --> DB
    AG["academic-agent<br/>(student machine)"] -- "ics_feed / canvas_api / moodle_api" --> E
    AG -- "signed new_academic_task" --> E
    A -. "optional push POST /api/tasks" .-> AG
    AG --> DC["Discord / Hermes / Calendar"]
```

| Service | Path | Stack | Responsibility |
| :--- | :--- | :--- | :--- |
| lumina-api | `apps/api` | Laravel 13, PHP 8.3+, Sanctum, queues, scheduler | System of record, auth and RBAC, all LMS endpoints, owner of the database schema |
| lumina-engine | `apps/engine` | Rust, Axum 0.8, sqlx, `academic-core` v0.4.0 | academic-agent compatible feeds, webhook receiver, document extraction |
| lumina-web | `apps/web` | React 19, Vite, TypeScript, Tailwind CSS v4 | Responsive dashboard following the Learnthru design system |

## Connecting academic-agent

1. Open **Integrations** in Lumina Learn, generate a **calendar feed token** and a **webhook secret**.
2. Copy the generated snippet into `academic-agent.toml` and the two secrets into the `.env` next to it:

```toml
[lms]
enabled = true
sync_interval_secs = 900
notify_on_sync = true

[[lms.sources]]
name = "lumina-learn"
kind = "ics_feed"
url = "https://engine.example.com/feeds/calendar.ics?token=${LUMINA_FEED_TOKEN}"
default_course = "Lumina Learn"
enabled = true

[n8n]
enabled = true
webhook_url = "https://engine.example.com/hooks/academic-agent/<connection-id>"
secret = "${LUMINA_WEBHOOK_SECRET}"
timeout_secs = 10
```

3. Run `academic-agent validate` and `academic-agent serve --with-lms-sync --with-cron`.

| academic-agent source | Lumina endpoint | Auth |
| :--- | :--- | :--- |
| `kind = "ics_feed"` | `GET /feeds/calendar.ics?token=ll_feed_...` (ETag, Last-Modified, 304) | feed token in query, redacted by academic-agent |
| `kind = "canvas_api"` | `GET /api/v1/users/self/upcoming_events` | `Bearer ll_lms_...` |
| `kind = "moodle_api"` | `GET /webservice/rest/server.php?wsfunction=core_calendar_get_action_events_by_timesort` | `wstoken=ll_lms_...` |
| `[n8n]` webhook | `POST /hooks/academic-agent/{connection}` | `X-Academic-Signature: sha256=<hmac>` |

Tokens are stored as SHA-256 digests only; webhook secrets and optional push tokens are sealed with AES-256-GCM using a key shared by the API and the engine.

## Quickstart (local)

Requirements: PHP 8.3+ with `pdo_pgsql`, Composer 2, Rust 1.82+, Node.js 22+, Docker.

```bash
git clone https://github.com/luminariadev/lumina-learn.git
cd lumina-learn
docker compose -f infra/docker-compose.yml up -d postgres   # Postgres 17 on port 55432
```

API:

```bash
cd apps/api
composer install
cp .env.example .env
php artisan key:generate
# set ENGINE_INTERNAL_TOKEN and INTEGRATION_ENCRYPTION_KEY (commands are in .env.example)
php artisan migrate --seed
php artisan serve --port=8000
php artisan queue:work      # in another terminal
php artisan schedule:work   # in another terminal
```

Engine:

```bash
cd apps/engine
cp .env.example .env        # reuse the same ENGINE_INTERNAL_TOKEN and INTEGRATION_ENCRYPTION_KEY
cargo run --release
```

Web:

```bash
cd apps/web
npm install
cp .env.example .env
npm run dev
```

### Demo accounts (local seed only)

Password for all seeded demo accounts: `password`

| Role | Name | Email | NIM |
| :--- | :--- | :--- | :--- |
| Student | Stella Walton | `stella@lumina.test` | `20260001` |
| Instructor | Nadia Prameswari | `nadia@lumina.test` | `-` |
| Instructor | Bima Santoso | `bima@lumina.test` | `-` |
| Admin | Admin Lumina | `admin@lumina.test` | `-` |

### Neon

Set `DB_URL` in `apps/api/.env` to the pooled connection string (`-pooler` host, `sslmode=require`) and `DB_URL_DIRECT` to the direct one, then migrate with `php artisan migrate --database=pgsql_direct`. The engine uses the pooled string as `DATABASE_URL`.

## Testing

```bash
# API: 52 feature and unit tests on PostgreSQL
cd apps/api && php artisan test && vendor/bin/pint --test

# Engine: unit tests plus academic-agent contract tests (database migrated by Laravel)
cd apps/engine && cargo fmt --all -- --check && cargo clippy --all-targets -- -D warnings && cargo test

# Web: lint, typecheck, Vitest component tests, and production build
cd apps/web && npm run lint && npm run typecheck && npm run test && npm run build
```

The engine contract suite covers: feed parsing by `academic_core::parse_ics_events`, end to end `sync_lms_source` for `ics_feed`, `canvas_api` and `moodle_api` (including `304 Not Modified` and shifted deadlines), webhook delivery through academic-agent's `dispatch_new_task`, and extraction through the multipart contract used by the API.

## API overview

All endpoints live under `/api/v1` and return snake_case JSON with ISO 8601 UTC timestamps.

| Area | Endpoints |
| :--- | :--- |
| Auth | `POST auth/register`, `POST auth/login`, `POST auth/logout`, `GET/PATCH me`, `PUT me/password` |
| Learning | `GET dashboard`, `GET classroom`, `GET/POST courses`, `GET lessons`, `POST lessons/{id}/join`, `POST lessons/{id}/progress`, `GET videos` |
| Assignments | `GET assignments`, `POST courses/{slug}/assignments`, `POST assignments/{id}/submissions`, `PATCH submissions/{id}/grade` |
| Syllabus AI | `POST courses/{slug}/syllabus-imports`, `GET syllabus-imports/{id}`, `POST syllabus-imports/{id}/publish` |
| academic-agent | `GET integrations`, `POST integrations/tokens`, `POST integrations/academic-agent/webhook`, `GET integrations/academic-agent/config`, `GET agent-tasks` |
| Planning | `GET calendar`, `GET/POST reminders`, `GET notifications`, `GET search` |

## Project structure

```text
apps/api      Laravel 13 API, migrations, policies, jobs, scheduler, tests
apps/engine   Rust integration engine and academic-agent contract tests
apps/web      React web app
infra         docker-compose for Postgres and an optional academic-agent container
.github       CI, Docker (GHCR) and release workflows
```

## Roadmap

- **v0.1.0**: PostgreSQL schema, Laravel API with RBAC, syllabus extraction pipeline, reminders, Rust engine with ICS, Canvas and Moodle compatible feeds, signed webhooks, contract tests, CI and Docker images.
- **v0.2.0**: Responsive React web app (dashboard, classroom, live and recorded lessons, video library, assignments, calendar, integrations, instructor studio, admin).

## License

MIT. See [LICENSE](LICENSE).
