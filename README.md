[![Continuous Integration](https://github.com/rutkowski-tomasz/ExpenseSplitter/actions/workflows/ci.yml/badge.svg)](https://github.com/rutkowski-tomasz/ExpenseSplitter/actions/workflows/ci.yml)

# 💵 ExpenseSplitter

ExpenseSplitter is a Domain-Driven Design (DDD) implemented API, meticulously crafted in C#. This project serves as a vivid showcase of how Clean Architecture principles can be applied, with an emphasis on creating a robust and scalable solution for managing expenses among users. The API allows users to create settlements, add participants, and manage expenses with flexible splitting options, ensuring a comprehensive expense settlement system.

# 🦩 Features / patterns

1. **API** split into: Domain, Application, Infrastructure, Presentation layers
2. **Domain layer**: Entities, ValueObjects, DomainEvents, Domain Services, Strongly typed IDs
3. **Application Layer**: CQRS using MediatR with ICommand, IQuery, ICommandHandler, IQueryHandler abstractions, Logging for ICommandHandler, Validators with handling middleware, Result-driven communication, Idempotent/duplicated request handling, Railway-oriented programming (showcase)
4. **Presentation Layer**: Minimal API with Swagger documentation, Trace ID middleware, Rate limiting
5. **Frontend (app)**: App built using Vertical Slice Architecture with React, TypeScript, Vite, and Tailwind CSS
6. **Infrastructure Layer**: EF Core (DbContext, Entity mapping, DB migrations, Repositories), Authentication & Authorization, Database migrations
7. **Testing**: Automated testing in CI, code coverage collection and history comparison, Architecture tests, testcontainers integration testing
8. **CI/CD**: Dependabot integration, auto monthly dependency updates, Trivy scanning, SonarAnalyzer static-code analysis, automatic semantic-release, docker image publishing
9. Docker support with docker compose orchestration
10. **Observability**: OpenTelemetry integration for comprehensive monitoring, tracing, and logging with Grafana Cloud


# 🛹 Big picture

To let you quickly understand the domain and relationships of the project entities I decided to create a class diagram.

![ExpenseSplitter.Api class diagram](images/ExpenseSplitter.Diagram.drawio.png "Class diagram")

# 📸 App Screenshots

Get a quick glance at the look of ExpenseSplitter in action:

<table>
  <tr>
    <td align="center"><img src="images/0-login.png" width="250"/><br/>Login</td>
    <td align="center"><img src="images/1-create-settlement.png" width="250"/><br/>Create Settlement</td>
    <td align="center"><img src="images/2-add-expense.png" width="250"/><br/>Add Expense</td>
    <td align="center"><img src="images/3-dashboard.png" width="250"/><br/>Dashboard</td>
  </tr>
  <tr>
    <td align="center"><img src="images/4-settlement-example1.png" width="250"/><br/>Settlement Example 1</td>
    <td align="center"><img src="images/5-settlement-example1-reimbursement.png" width="250"/><br/>Reimbursement Example 1</td>
    <td align="center"><img src="images/6-settelement-example2.png" width="250"/><br/>Settlement Example 2</td>
    <td align="center"><img src="images/6-settlement-example2-reimbursement.png" width="250"/><br/>Reimbursement Example 2</td>
  </tr>
  <tr>
    <td align="center"><img src="images/7-join-settlement.png" width="250"/><br/>Join Settlement</td>
    <td align="center"><img src="images/8-claim-participant.png" width="250"/><br/>Claim Participant</td>
    <td></td>
    <td></td>
  </tr>
</table>

## 🗺️ Endpoints map

All paths are prefixed with `/api/v1`.

| Method  | Path   | Notes  |
|---|---|---|
| 🟩 POST | /users/login | |
| 🟩 POST | /users/register | |
| 🟦 GET | /users/me | |
| 🟩 POST | /settlements | Generates invite code |
| 🟦 GET | /settlements | Page-based pagination |
| 🟦 GET | /settlements/cursor | Cursor-based pagination |
| 🟦 GET | /settlements/{settlementId} | |
| 🟨 PUT | /settlements/{settlementId} | |
| 🟥 DELETE | /settlements/{settlementId} | |
| 🟦 GET | /settlements/{settlementId}/expenses | |
| 🟩 POST | /settlements/join | Join using invite code |
| 🟩 POST | /settlements/{settlementId}/leave | |
| 🟦 GET | /settlements/{settlementId}/reimbursement | Balances and suggested reimbursements |
| 🟪 PATCH | /settlements/{settlementId}/participants/{participantId}/claim | |
| 🟩 POST | /expenses | |
| 🟦 GET | /expenses/{expenseId} | |
| 🟨 PUT | /expenses/{expenseId} | |
| 🟥 DELETE | /expenses/{expenseId} | |

# 🔭 Further development ideas

1. Add websockets for real time updates
2. Currency support
3. Outbox pattern

# 👨‍💻 Development

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22](https://nodejs.org) with [pnpm](https://pnpm.io/installation)
- [Docker](https://docs.docker.com/get-docker) with Docker Compose

The app calls the API over HTTPS, so trust the .NET development certificate once:

```sh
dotnet dev-certs https --trust
```

## Environment Configuration

The application uses environment variables for configuration. Copy the example environment file and configure it with your values:

```sh
cp .env.example .env
```

The defaults are enough for local development. The database credentials have to match the connection string in `appsettings.Development.json`, and the OpenTelemetry values are only needed to send data to Grafana Cloud.

## Start dependencies

```sh
docker compose up -d expensesplitter-db expensesplitter-idp expensesplitter-cache expensesplitter-pgadmin
```

The database and cache keep their data in `.containers`, Keycloak and pgAdmin in Docker volumes. To start from scratch, run `docker compose down -v` and remove `.containers`.

## Run API (backend)

```sh
dotnet run --project api/src/ExpenseSplitter.Api.Presentation/ExpenseSplitter.Api.Presentation.csproj
```

Database migrations are applied on startup in the development environment.

## Run App (frontend)

```sh
cd app
pnpm install
pnpm dev
```

The app uses the API at `https://localhost:5001`. To use a different one, set `VITE_API_BASE_URL` in `app/.env` (see `app/.env.example`).

## Local URLs

| What | URL |
|---|---|
| App | http://localhost:8080 |
| API | https://localhost:5001 |
| Swagger | https://localhost:5001/swagger |
| Health checks | https://localhost:5001/health |
| Keycloak | http://localhost:18080 |
| pgAdmin | http://localhost:5050 |

## Run tests

API tests (integration tests use testcontainers, so Docker has to be running):

```sh
dotnet test api/ExpenseSplitter.Api.slnx
```

App checks:

```sh
cd app
pnpm lint
pnpm typecheck
pnpm test
```

## Run API in Docker

The container serves HTTPS using a development certificate from your home directory. Export it once, using a password of your choice:

```sh
dotnet dev-certs https -ep ~/.aspnet/https/ExpenseSplitter.Api.Presentation.pfx -p <password>
dotnet user-secrets set "Kestrel:Certificates:Development:Password" <password> --project api/src/ExpenseSplitter.Api.Presentation
```

On Windows, export the certificate to `%APPDATA%\ASP.NET\Https` and switch to the `${APPDATA}` volumes in `docker-compose.override.yml`.

Then start the API together with its dependencies:

```sh
docker compose up -d --build
```

## Create db migration

```sh
dotnet tool install --global dotnet-ef
dotnet ef migrations add --startup-project api/src/ExpenseSplitter.Api.Presentation --project api/src/ExpenseSplitter.Api.Infrastructure ...
```
