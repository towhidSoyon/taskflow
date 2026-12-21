# TaskFlow

TaskFlow is a project and task management application with a React single-page frontend and a versioned Laravel JSON API. Authenticated users can organize projects, track tasks, and view a dashboard built from their own data.

## Features

- Account registration, login, logout, and authenticated profile lookup using Sanctum personal access tokens.
- Dashboard statistics, recent tasks, upcoming tasks, and a project overview backed by the API.
- Project create, read, update, and delete operations, with search, pagination, and task counts.
- Project-scoped task management, including status and priority changes, due dates, search, filters, sorting, and pagination.
- Owner-scoped API access, request validation, JSON error responses, and rate limiting.

## Technology

- Backend: PHP 8.3+, Laravel 13, Laravel Sanctum, Eloquent, PHPUnit, Laravel Pint.
- Frontend: React 19, TypeScript 6 (strict), Vite 8, TanStack Query, Axios, React Hook Form, Zod, Tailwind CSS 4.
- Local database and automated backend tests: SQLite. The test suite uses an in-memory SQLite database.

## Requirements

- PHP 8.3 or later, Composer 2, and the PHP extensions required by Laravel. Enable `pdo_sqlite` and `sqlite3` for the default local database and test setup.
- Node.js 22.12 or later and npm.
- A Laravel-supported database for non-SQLite deployments.

## Local development

### Backend (PowerShell)

```powershell
Set-Location backend
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path database\database.sqlite)) {
    New-Item -ItemType File database\database.sqlite | Out-Null
}
php artisan key:generate
php artisan migrate
php artisan serve --host 127.0.0.1 --port 8000
```

### Backend (macOS/Linux)

```sh
cd backend
composer install
[ -f .env ] || cp .env.example .env
touch database/database.sqlite
php artisan key:generate
php artisan migrate
php artisan serve --host 127.0.0.1 --port 8000
```

If `.env` already exists, preserve it rather than copying over it. Configure the database in `backend/.env` before running migrations if you are not using SQLite.

### Frontend

In another terminal:

```powershell
Set-Location frontend
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

The equivalent macOS/Linux commands are:

```sh
cd frontend
npm ci
[ -f .env.local ] || cp .env.example .env.local
npm run dev
```

The local frontend is normally served at `http://localhost:5173`; its API base URL defaults to `http://localhost:8000/api/v1`. The backend CORS allowlist includes the local Vite origin. See the [backend setup](backend/README.md) and [frontend setup](frontend/README.md) for environment details.

## Documentation

- [Architecture and design decisions](ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Database relationships](docs/DATABASE.md)
- [Backend operations and deployment](backend/README.md)
- [Frontend setup and commands](frontend/README.md)

## Testing and quality checks

Run backend commands from `backend/`:

```sh
composer test
vendor/bin/pint --test
composer validate --strict
composer audit
```

On Windows, the Pint executable is `vendor\bin\pint`.

Run frontend commands from `frontend/`:

```sh
npm test
npm run lint
npm run format:check
npm run build
npm audit
```

See the backend README for Windows `pdo_sqlite` troubleshooting. Test and build instructions are commands to run; their presence here does not imply a result for a future checkout or environment.

## Scope and limitations

The current application is single-user/owner-scoped; it does not provide teams, invitations, or role management. The browser keeps the Bearer token in memory only, so a full page reload requires signing in again. Password reset and email verification flows, attachments, comments, recurring tasks, and notifications are not implemented. The project detail view shows only the first page of project tasks (up to 12); use the Tasks page for full task filtering and pagination.

The implementation has not been validated against a live production deployment. Production secrets, database/cache services, CORS origins, HTTPS, and the Laravel scheduler must be configured by the deployer. More improvement opportunities are documented in [Architecture](ARCHITECTURE.md).
