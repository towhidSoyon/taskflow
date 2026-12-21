# Backend Architecture

TaskFlow uses Laravel's standard HTTP, model, and authorization locations, with business logic grouped by module.

## Structure and responsibilities

- `app/Http/Controllers/Api/V1/` contains thin, versioned API controllers.
- `app/Http/Requests/Api/V1/` contains request validation and authorization.
- `app/Http/Resources/Api/V1/` transforms models into stable API response data.
- `app/Models/` contains Eloquent models and relationships.
- `app/Policies/` contains resource authorization rules.
- `app/Modules/Authentication/`, `Projects/`, and `Tasks/` contain module-specific `Actions/` and `Services/`. Actions encapsulate individual use cases; Services are added only for logic shared across use cases.
- `routes/api.php` declares API routes. Laravel registers them under `/api/v1`.

Authentication uses Sanctum personal access tokens. Registration and login return a bearer token once; authenticated endpoints use `auth:sanctum`, and logout revokes only the token used for that request.

Projects are owned by users through `projects.user_id`. Listing queries are scoped to the authenticated user's relationship, and `ProjectPolicy` hides other users' projects as not found. Tasks belong to projects through `tasks.project_id`; `TaskPolicy` checks the owning project on every individual task operation. Resources include `tasks_count` only when callers load that count.

The dashboard action computes task totals with one conditional-aggregation query, counts the user's projects separately, and fetches recently created and upcoming tasks with bounded queries. Every task query is scoped through the owning project; list items reuse `TaskResource` and do not lazy-load relationships.

## API conventions

Successful single-resource responses use Laravel API Resources (`data`); collections use Laravel's paginated Resource response (`data`, `links`, and `meta`). API exceptions are rendered as JSON regardless of the request's `Accept` header. Validation failures use Laravel's standard `422` response with `message` and field-keyed `errors`; other failures retain Laravel's standard status codes and `message` response.

Keep controllers focused on HTTP concerns. Put validation in Form Requests, authorization in Policies, and transactional or reusable business workflows in the owning module. Do not add a service or abstraction for simple model operations.
