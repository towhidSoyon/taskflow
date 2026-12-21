# TaskFlow frontend

TaskFlow's frontend is a React and TypeScript single-page application built with Vite. It includes registration/login, an API-backed dashboard, project management, and project-scoped task management.

## Requirements and local setup

Use Node.js 22.12 or later and npm. From `frontend/`:

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

On macOS/Linux:

```sh
npm ci
[ -f .env.local ] || cp .env.example .env.local
npm run dev
```

Set `VITE_API_BASE_URL` to the Laravel API root, normally `http://localhost:8000/api/v1` for local development. The backend CORS template allows the default Vite origin. Vite variables are delivered to browser code: do not put credentials, tokens, or other secrets in `VITE_*` settings.

## Technology and structure

- React and strict TypeScript, Vite, Tailwind CSS, and React Router.
- TanStack Query for API state and cache invalidation.
- A centralized Axios client for the API base URL, Bearer header, and normalized errors.
- React Hook Form and Zod for forms and client-side validation.
- `src/app/` wires providers, protected/public routes, and the application layout.
- `src/components/` contains shared feedback and dialog primitives.
- `src/features/` owns authentication, dashboard, projects, and tasks code.
- `src/lib/api/` and `src/lib/query/` hold shared API and query-client code.

The access token is held in memory and is not stored in local storage, session storage, or cookies. A browser reload therefore requires the user to sign in again. An authenticated 401 clears the token and private query cache.

## Tests and quality checks

From `frontend/`:

```sh
npm test
npm run lint
npm run format:check
npm run build
npm audit
```

`npm run build` runs the TypeScript project build before Vite creates production assets. `npm run test:watch` starts Vitest in watch mode.

## Production build

Set `VITE_API_BASE_URL` to the deployed HTTPS API base URL in the frontend build environment, then run `npm ci` and `npm run build`. The generated static assets are in `dist/`; configure the hosting platform with a single-page-app history fallback to `index.html`. Configure the backend CORS allowlist to include the exact frontend origin.

Vite's `VITE_*` values are public build-time configuration, not runtime secrets. Never include a Bearer token or private credential in the build environment.

## Current limitations

The client has no token refresh or persistence flow. Teams, invitations, roles, password recovery, email verification, comments, attachments, recurring tasks, and notifications are outside the current implementation. See [Architecture](../ARCHITECTURE.md) and the [API reference](../docs/API.md).
