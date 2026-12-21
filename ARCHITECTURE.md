# TaskFlow architecture

## System overview

```mermaid
flowchart LR
    Browser["React + TypeScript SPA"] -->|JSON over HTTPS, Bearer token| API["Laravel API /api/v1"]
    Browser -->|TanStack Query| Cache["Client server-state cache"]
    API --> Middleware["Sanctum auth + throttling"]
    Middleware --> Validation["Form Requests + policies"]
    Validation --> Controllers["API controllers"]
    Controllers --> Actions["Feature actions"]
    Actions --> ORM["Eloquent models"]
    ORM --> Database["SQLite locally / configured production database"]
    API --> Resources["API Resources + JSON errors"]
    Resources --> Browser
```

## Backend

- Laravel's `bootstrap/app.php` mounts the API routes under `/api/v1`, renders API errors as JSON, and replaces internal details in unexpected 5xx responses.
- Routes apply Sanctum authentication and the named `api` rate limiter to protected endpoints. Registration and login have a separate six-requests-per-minute throttle.
- Form Requests own input validation. Policies enforce project ownership; task ownership is derived through its project. Unauthorized ownership checks return not-found responses to avoid disclosing another user's records.
- Controllers coordinate API Resources and feature-specific Actions under `app/Modules/`. Eloquent models declare relationships, fillable attributes, and casts.
- API Resources provide stable response shapes. Laravel's paginator supplies collection metadata and links.
- Sanctum issues personal access tokens. The configured lifetime defaults to seven days; the scheduler prunes tokens expired for at least 24 hours.

## Frontend

- The Vite application uses React Router for public and protected routes. Feature code lives in `frontend/src/features/`.
- A centralized Axios client obtains its base URL from `VITE_API_BASE_URL`, attaches the in-memory Bearer token, normalizes API errors, and clears authenticated state on an authenticated 401.
- Auth state is held in React context. TanStack Query owns remote data and is invalidated after mutations and cleared when the user signs out or the session becomes unauthorized.
- React Hook Form and Zod provide form handling and client-side checks. Laravel remains authoritative for business validation.
- The token is not written to local storage, session storage, or cookies. This limits persistence but means a page reload ends the client-side session.

## Authentication and trust boundaries

1. A user registers or logs in over HTTPS.
2. The API returns a Sanctum personal access token and a public user resource.
3. The frontend keeps the token in memory and sends it as `Authorization: Bearer <token>` on subsequent API requests.
4. Protected routes require a current user in the frontend; the API independently authenticates and authorizes every protected request.
5. Logout revokes the current token. The frontend also clears the token and private query cache if the logout request fails.

The API uses Bearer tokens rather than cookie-based SPA authentication. CORS is restricted to the comma-separated exact origins in `CORS_ALLOWED_ORIGINS`; credentials are disabled. The frontend environment variable is public configuration, never a place for secrets.

## Database and ownership

See [Database relationships](docs/DATABASE.md) for the ER diagram, foreign keys, deletion behavior, and indexes. A user owns projects; a project owns tasks. There is no direct `user_id` on tasks.

## Operational behavior

- The default development database is SQLite; PHPUnit uses SQLite `:memory:`.
- Authenticated API requests are limited to 60 per minute per user (or IP when unauthenticated); register and login are each limited to six per minute.
- Laravel's scheduler must be invoked once per minute in deployed environments for scheduled work to run.
- A multi-instance deployment needs a shared cache backend so rate-limit state is shared.

## Deliberately outside current scope

The delivered application does not implement team workspaces, invitations, custom roles, task comments, file attachments, recurring tasks, email notifications, password-reset endpoints, or an email-verification flow. These are not implied commitments or existing features.

## Improvements with more time

- Choose a persistent session strategy appropriate to the deployment (for example, Sanctum's first-party cookie flow with CSRF protections, or an explicit refresh/session design) and add session-lifecycle end-to-end tests.
- Add an OpenAPI contract and run generated or contract-based tests against the frontend/API boundary.
- Add browser-level end-to-end tests against a configured API and database.
- Add pagination controls to the project detail task preview and decide whether the dashboard project overview should show more than the API's default page.
- Add teams, password recovery, email verification, and notifications only after product requirements and authorization rules are defined.
