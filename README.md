# Support Ticket Tracker

A small web app for tracking support requests. The dashboard supports title search, status filtering, pagination, ticket creation, status changes, deletion and live counts by status and priority. The ASP.NET Core API lives in `server` and the React frontend lives in `client`.

## Run with Docker Compose

Use Docker with the Compose plugin and Linux containers on an x86-64 machine. On the first setup, `.env` in the project root with respective varibles shared via mail

Set `MSSQL_SA_PASSWORD` between the single quotes in `.env`. Use at least eight characters drawn from at least three types among uppercase letters, lowercase letters, digits and symbols. Then start the stack.

```sh
docker compose up --build --detach --wait
```

Compose waits for SQL Server, applies the EF Core migrations, and starts the API and dashboard. Open the [dashboard](http://127.0.0.1:8080) or [Swagger UI](http://127.0.0.1:8080/swagger). If port 8080 is in use, change `TRACKER_PORT` in `.env` and use that port in both URLs.

Use `docker compose logs db migrate api web` to inspect startup. Use `docker compose down` to stop the stack. Tickets persist in the `sql-data` volume, so keep the same database password when restarting with that volume.

## Run with local SDKs

Install the .NET 10 SDK and Node.js 22.12 or newer. The default database connection uses SQL Server Express LocalDB on Windows. If you have a different SQL Server instance, set `ConnectionStrings__Tickets` to its connection string in the terminal that runs the API commands. [Download .NET 10](https://dotnet.microsoft.com/download/dotnet/10.0) · [Install LocalDB](https://learn.microsoft.com/sql/database-engine/configure-windows/sql-server-express-localdb)

From the project root, restore the EF Core CLI tool, apply the migrations and start the API.

```sh
dotnet tool restore
dotnet ef database update --project server
dotnet run --project server
```

With the API running, open a second terminal at the project root and start the frontend.

```sh
npm --prefix client ci
npm --prefix client run dev
```

On Windows PowerShell, use `npm.cmd` in place of `npm` if PowerShell blocks `npm.ps1`.

Open the [ticket dashboard](http://127.0.0.1:5173) or the API's [Swagger UI](http://localhost:5077/swagger). Vite forwards `/api` requests to port 5077. If you change the API address, set `API_PROXY_TARGET` before starting Vite.

## API

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/tickets` | Lists tickets with optional `status`, `search`, `page`, and `pageSize` query parameters. |
| `GET` | `/api/tickets/summary` | Returns counts for every status and priority. |
| `GET` | `/api/tickets/{id}` | Returns one ticket. |
| `POST` | `/api/tickets` | Creates a ticket and returns `201 Created` with a `Location` header. |
| `PUT` | `/api/tickets/{id}` | Replaces a ticket's editable fields and returns `204 No Content`. |
| `PATCH` | `/api/tickets/{id}/status` | Changes only the status and updates the timestamp. |
| `DELETE` | `/api/tickets/{id}` | Deletes the ticket and returns `204 No Content`. |

The API returns validation errors as `400` and missing tickets as `404` with Problem Details bodies. Lists are ordered newest first and return `items`, `page`, `page_size` and `total_count`. Page numbering starts at 1. The default page size is 20, with a maximum of 100. Title search matches a substring and follows the database's collation.

The summary returns `by_status` and `by_priority`. SQL Server computes both sets of counts in a single query. Categories with no tickets return zero.

## Tests and build

```sh
dotnet test server/tests/SupportTicketTracker.Tests.csproj --configuration Release
npm --prefix client ci
npm --prefix client run build
```

The xUnit tests exercise the HTTP API for creation, validation, filtering, pagination, and summary counts. Each test uses an isolated in-memory SQLite database. The frontend build runs TypeScript checks and writes the production bundle to `client/dist`. [GitHub Actions](.github/workflows/ci.yml) runs both checks on pushes and pull requests.

## Technology choices and assumptions

- ASP.NET Core controllers provide request validation and standard HTTP responses. Swagger exposes the endpoints for manual testing.
- EF Core translates filtering, pagination and summary counts to SQL. SQL Server persists the tickets and EF Core migrations track the schema in source control.
- React and TypeScript keep the dashboard and API response models typed. Vite provides the local dev server and creates the production build.
- The Compose setup publishes the dashboard on loopback and uses Nginx to serve the frontend and forward API requests from the same origin. The demo allows ticket edits without signing in.
- Statuses are `open`, `in_progress` and `closed`. A new ticket defaults to `open` and `medium` priority. Other priority values are `low` and `high`.
- A ticket needs a nonblank title of at most 120 characters. The API trims outer whitespace. An omitted description becomes an empty string.
- The server assigns IDs and UTC timestamps. `created_at` records creation time and `updated_at` records the most recent successful write. The dashboard displays dates in the browser's local time zone.

## Improvements with more time

- Require sign-in for ticket changes and record who made each change in an audit trail.
- Add ticket assignment so team members can see who owns a request.
- Add SQL Server integration checks to CI to exercise database migrations on every change.
