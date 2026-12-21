# TaskFlow API reference

## Conventions

- Local base URL: `http://localhost:8000/api/v1`.
- Requests and responses use JSON. Send `Accept: application/json`; send `Content-Type: application/json` for JSON bodies.
- Protected routes require `Authorization: Bearer <personal-access-token>`.
- Success resources are wrapped in `data`. Paginated collections also include Laravel `links` and `meta`.
- Validation failures return `422` with `message` and field-keyed `errors`. Missing/invalid authentication returns `401`. Ownership failures are returned as `404`. Unexpected server errors return a generic message without exception details.
- Register and login are limited to six requests per minute. Protected routes use the `api` limiter (60 requests per minute per authenticated user).

Example request:

```http
GET /api/v1/auth/me HTTP/1.1
Host: localhost:8000
Accept: application/json
Authorization: Bearer <token>
```

Do not commit real tokens or use them in examples. The frontend stores the issued token in memory only.

## Authentication

### `POST /auth/register`

Public. Creates an account and returns `201 Created`.

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "replace-with-a-private-password",
  "password_confirmation": "replace-with-a-private-password"
}
```

Email is trimmed and lowercased. Passwords require at least eight characters and may not exceed bcrypt's 72-byte input limit. Email must be unique.

### `POST /auth/login`

Public. Authenticates credentials and returns `200 OK`. Invalid credentials return `401`.

```json
{
  "email": "ada@example.com",
  "password": "replace-with-a-private-password"
}
```

Register and login return:

```json
{
  "data": {
    "token_type": "Bearer",
    "access_token": "<returned-once-by-the-api>",
    "user": {
      "id": 1,
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "email_verified_at": null
    }
  }
}
```

Treat the token as a secret. The example value is a placeholder, not a usable credential.

### `GET /auth/me`

Authenticated. Returns the current public user resource:

```json
{
  "data": {
    "id": 1,
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "email_verified_at": null
  }
}
```

### `POST /auth/logout`

Authenticated. Revokes the current access token and returns:

```json
{
  "data": {
    "message": "Successfully logged out."
  }
}
```

Tokens expire after `SANCTUM_EXPIRATION` minutes (default `10080`, seven days). Expired tokens are pruned by the scheduled `sanctum:prune-expired --hours=24` command.

## Dashboard

### `GET /dashboard`

Authenticated; returns data for the current user's projects and tasks:

```json
{
  "data": {
    "statistics": {
      "total_projects": 0,
      "total_tasks": 0,
      "pending_tasks": 0,
      "in_progress_tasks": 0,
      "completed_tasks": 0,
      "overdue_tasks": 0,
      "tasks_due_today": 0
    },
    "recently_created_tasks": [],
    "upcoming_tasks": []
  }
}
```

The recent and upcoming lists contain at most five tasks each. Upcoming tasks are incomplete tasks due tomorrow or later. Overdue tasks are past-due and incomplete; due-today tasks exclude completed tasks.

## Projects

Project resources contain `id`, `user_id`, `name`, nullable `description`, nullable `color`, `tasks_count` when loaded, and timestamps.

### `GET /projects`

Authenticated. Lists only the current user's projects, ordered newest first. Query parameters:

| Parameter  | Meaning                                                  |
| ---------- | -------------------------------------------------------- |
| `search`   | Optional name/description search; maximum 255 characters |
| `page`     | One-based page number                                    |
| `per_page` | Page size from 1 to 100; default 15                      |

The collection has `data`, `links`, and `meta`, including `current_page`, `last_page`, `per_page`, and `total`.

### `POST /projects`

Authenticated; creates a project and returns `201 Created`.

```json
{
  "name": "Website refresh",
  "description": "Optional project context",
  "color": "#4f46e5"
}
```

`name` is required (maximum 255 characters); `description` is nullable (maximum 5000 characters); `color` is nullable and, when provided, must be a six-digit hex color.

### `GET /projects/{project}`

Returns an owned project, including its task count. A project belonging to another user is not disclosed.

### `PUT /projects/{project}`

Updates an owned project. Supported fields are the same as creation and are optional; any supplied field must satisfy the creation validation rules.

### `DELETE /projects/{project}`

Deletes an owned project and its tasks through the database cascade. Returns a `data.message` response.

## Tasks

Task resources contain `id`, `project_id`, `title`, nullable `description`, `status`, `priority`, nullable ISO date `due_date` (`YYYY-MM-DD`), and timestamps. New tasks default to `pending` status and `medium` priority.

Allowed statuses: `pending`, `in_progress`, `completed`.

Allowed priorities: `low`, `medium`, `high`.

### `GET /projects/{project}/tasks`

Authenticated and restricted to a project owned by the current user. Lists that project's tasks. Query parameters:

| Parameter                      | Meaning                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `search`                       | Optional title/description search; maximum 255 characters                        |
| `status`                       | `pending`, `in_progress`, or `completed`                                         |
| `priority`                     | `low`, `medium`, or `high`                                                       |
| `due_date`                     | Exact `YYYY-MM-DD` date                                                          |
| `due_date_from`, `due_date_to` | Inclusive date bounds; `due_date_to` cannot precede `due_date_from`              |
| `sort`                         | `title`, `status`, `priority`, `due_date`, or `created_at`; default `created_at` |
| `direction`                    | `asc` or `desc`; default `desc`                                                  |
| `page`                         | One-based page number                                                            |
| `per_page`                     | Page size from 1 to 100; default 15                                              |

Priority sorting uses low-to-high order for `asc` and high-to-low for `desc`.

### `POST /projects/{project}/tasks`

Creates a task in an owned project and returns `201 Created`.

```json
{
  "title": "Review launch plan",
  "description": "Optional task context",
  "status": "pending",
  "priority": "high",
  "due_date": "2026-12-28"
}
```

`title` is required (maximum 255 characters); `description` is nullable (maximum 5000 characters); status and priority must be allowed enum values; `due_date` is nullable and must use `YYYY-MM-DD`.

### `GET /tasks/{task}`

Returns an owned task. Task ownership is checked through its project.

### `PUT /tasks/{task}`

Updates supplied task fields (`title`, `description`, `status`, `priority`, and/or `due_date`). Validation follows the task creation constraints.

### `PATCH /tasks/{task}/status`

Changes status only:

```json
{
  "status": "completed"
}
```

### `DELETE /tasks/{task}`

Deletes an owned task and returns a `data.message` response.

## Health and CORS

Laravel exposes an unauthenticated health route at `GET /up` (outside the `/api/v1` prefix). Browser cross-origin API requests are allowed only from origins in `CORS_ALLOWED_ORIGINS`; use exact origins and do not use a wildcard for production. The Bearer-token architecture does not require CORS credential cookies.
