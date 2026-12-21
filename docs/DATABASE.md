# TaskFlow database relationships

## Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ TASKS : contains
    USERS ||--o{ PERSONAL_ACCESS_TOKENS : "tokenable (morph)"

    USERS {
        bigint id PK
        string name
        string email UK
        timestamp email_verified_at "nullable"
        string password "hashed"
        timestamps created_at
    }
    PROJECTS {
        bigint id PK
        bigint user_id FK
        string name
        text description "nullable"
        string color "nullable, length 7"
        timestamps created_at
    }
    TASKS {
        bigint id PK
        bigint project_id FK
        string title
        text description "nullable"
        string status "pending by default"
        string priority "medium by default"
        date due_date "nullable"
        timestamps created_at
    }
    PERSONAL_ACCESS_TOKENS {
        bigint id PK
        string tokenable_type
        bigint tokenable_id
        string token UK
        timestamp expires_at "nullable, indexed"
    }
```

`sessions` and `password_reset_tokens` are also created by the Laravel users migration. Their existence is framework scaffolding; TaskFlow does not currently expose a password-reset API or a cookie-session login flow.

## Relationships and ownership

- A `User` has many `Project` records through `projects.user_id`.
- A `Project` belongs to one `User` and has many `Task` records through `tasks.project_id`.
- A `Task` belongs to one `Project`. It has no direct `user_id`; authorization follows the task's project to its owner.
- Sanctum personal access tokens use a polymorphic `tokenable_type` / `tokenable_id` relationship.

## Constraints and indexes

- `users.email` is unique.
- `projects.user_id` references `users.id` and cascades on user deletion.
- `tasks.project_id` references `projects.id` and cascades on project deletion.
- Project indexes: `(user_id, name)` and `(user_id, created_at)`.
- Task indexes: `(project_id, status)`, `(project_id, priority)`, `(project_id, due_date)`, and `(project_id, created_at)`.
- Personal access token values are unique; `expires_at` is indexed for pruning.

Task `status` and `priority` are persisted as strings and cast to application enums. The API validates their values before writes. Project `color` is stored as a nullable seven-character hex string.

## Database configuration

The backend template defaults to SQLite. Set `DB_CONNECTION` and the matching `DB_*` values for another database supported by the deployed Laravel configuration. Keep production credentials outside version control and use a managed secret store. Review schema changes and run migrations as a release step; do not use destructive reset commands against production data.

Automated backend tests select SQLite `:memory:` in `backend/phpunit.xml`, so they do not depend on the local persistent database.
