# TaskFlow backend

The backend is a Laravel 13 JSON API. The frontend calls it under `/api/v1`; API route registration and JSON exception behavior are configured in `bootstrap/app.php`.

## Requirements

- PHP 8.3 or later and Composer 2.
- Laravel-required PHP extensions, including `pdo_sqlite` and `sqlite3` for the default local/test setup.
- SQLite for the default local configuration, or another database configured for the deployment.

## Local setup

From `backend/` in PowerShell:

```powershell
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path database\database.sqlite)) {
    New-Item -ItemType File database\database.sqlite | Out-Null
}
php artisan key:generate
php artisan migrate
php artisan serve --host 127.0.0.1 --port 8000
```

On macOS/Linux:

```sh
composer install
[ -f .env ] || cp .env.example .env
touch database/database.sqlite
php artisan key:generate
php artisan migrate
php artisan serve --host 127.0.0.1 --port 8000
```

Do not overwrite an existing local `.env`. The default SQLite database path is `database/database.sqlite`. Review `config/database.php` and configure `DB_CONNECTION` / `DB_*` before migrating when using another driver.

## Environment configuration

`backend/.env.example` is a local template and contains no generated `APP_KEY` or production credentials. Relevant settings:

| Variable                                     | Purpose                                                                          |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `APP_ENV`, `APP_DEBUG`, `APP_URL`, `APP_KEY` | Laravel environment, public URL, debug mode, and encryption key                  |
| `DB_CONNECTION`, `DB_*`                      | Database driver and connection                                                   |
| `CACHE_STORE`                                | Cache and rate-limiter storage                                                   |
| `SANCTUM_EXPIRATION`                         | Personal access token lifetime in minutes; default 10080 (7 days)                |
| `CORS_ALLOWED_ORIGINS`                       | Comma-separated exact frontend origins; local default is `http://localhost:5173` |
| `LOG_CHANNEL`, `LOG_LEVEL`                   | Application logging                                                              |
| `MAIL_*`                                     | Laravel mail transport settings                                                  |

Use the secret manager or deployment environment for production values. Never commit a populated `.env`, keys, passwords, or tokens. The backend `.gitignore` excludes `.env`.

## API and architecture

- Routes: `routes/api.php`; base path: `/api/v1`.
- Input validation: `app/Http/Requests/Api/V1/`.
- Authorization: `app/Policies/`; projects and tasks are owner-scoped.
- Feature operations: `app/Modules/`.
- Response resources: `app/Http/Resources/Api/V1/`.
- API endpoint details: [API reference](../docs/API.md).
- Data model and constraints: [Database relationships](../docs/DATABASE.md).
- System design: [Architecture](../ARCHITECTURE.md).

Register/login use Sanctum Bearer personal access tokens. Login and registration are throttled to six requests per minute; protected API routes use the `api` limiter. CORS is exact-origin allowlisted and does not enable cookie credentials.

## Tests and quality checks

From `backend/`:

```sh
composer test
vendor/bin/pint --test
composer validate --strict
composer audit
```

On Windows, Pint is `vendor\bin\pint`. PHPUnit uses an in-memory SQLite database as configured in `phpunit.xml`.

### Windows SQLite troubleshooting

If a test reports that SQLite is unavailable:

1. Run `php --ini` and identify the loaded CLI `php.ini`.
2. Confirm that the matching PHP installation has the SQLite DLLs in its `ext` directory.
3. Enable `extension=pdo_sqlite` and, if needed, `extension=sqlite3` in that loaded file.
4. Reopen PowerShell and verify `php -m | Select-String 'pdo_sqlite|sqlite3'`.
5. Restart the web server too if it uses that PHP installation.

The PHP CLI and web server can use different `php.ini` files.

## Production deployment

1. Set `APP_ENV=production`, `APP_DEBUG=false`, a securely generated `APP_KEY`, and `APP_URL` to the HTTPS API origin. Supply all secrets outside the repository.
2. Configure and verify the production database, cache, mail, trusted proxy, and logging settings before traffic is enabled.
3. Set `CORS_ALLOWED_ORIGINS` to the exact HTTPS frontend origin(s), comma-separated if there are several. Do not use a wildcard. The current Bearer-token frontend does not use cookie credentials.
4. From the backend release directory, install production dependencies, apply reviewed migrations, and cache framework configuration:

    ```sh
    composer install --no-dev --prefer-dist --optimize-autoloader
    php artisan migrate --force
    php artisan optimize
    ```

    Build the frontend separately as described in the [frontend deployment notes](../frontend/README.md).

5. Run Laravel's scheduler every minute:

    ```cron
    * * * * * cd /path/to/taskflow/backend && php artisan schedule:run >> /dev/null 2>&1
    ```

    The daily token-pruning schedule can be inspected with `php artisan schedule:list`. For local scheduler testing, use `php artisan schedule:work`.

6. Use a shared cache store across application instances so rate limits are consistent. Configure HTTPS, least-privilege database access, backups, log retention, and monitoring.

Do not run `migrate:fresh`, database resets, or other destructive migration commands against production data. Deployment still requires environment-specific verification; these instructions do not assert that a production environment has been configured.
