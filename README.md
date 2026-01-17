# Birthday Message Service

A backend service that sends birthday messages to users at 9 AM in their local timezone.

## Prerequisites

Before you start, make sure you have these installed:

- **Node.js** (version 18 or higher) - [Download here](https://nodejs.org/)
- **Docker** - [Download here](https://www.docker.com/products/docker-desktop/)

To check if they're installed, run:

```bash
node --version    # Should show v18.x.x or higher
docker --version  # Should show Docker version
```

## Quick Start

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Set Up Environment

Copy the example environment file:

```bash
cp .env.example .env
```

### Step 3: Start the Database (PostgreSQL & Redis)

```bash
docker compose up -d postgres redis postgres-test
```

Wait about 10 seconds for the databases to start, then verify they're running:

```bash
docker compose ps
```

You should see `postgres`, `redis`, and `postgres-test` with status "Up".

### Step 4: Run the Application

```bash
npm run dev
```

The server will start at `http://localhost:3000`.

## Testing

### Run All Tests (without Docker)

If you don't have Docker running, you can still run most tests:

```bash
SKIP_DB_TESTS=1 SKIP_REDIS_TESTS=1 npm test
```

### Run All Tests (with Docker)

Make sure Docker containers are running (Step 3), then:

```bash
npm test
```

### Run Specific Test Types

```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# End-to-end tests only
npm run test:e2e

# Watch mode (re-runs tests when files change)
npm run test:watch

# With coverage report
npm run test:coverage
```

## API Endpoints

Once the server is running, you can test these endpoints:

### Health Check

```bash
curl http://localhost:3000/api/v1/health
```

### Create a User

```bash
curl -X POST http://localhost:3000/api/v1/user \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "birthday": "1990-05-15",
    "location": "America/New_York"
  }'
```

### Get All Users

```bash
curl http://localhost:3000/api/v1/user
```

### Get a User by ID

```bash
curl http://localhost:3000/api/v1/user/1
```

### Update a User

```bash
curl -X PUT http://localhost:3000/api/v1/user/1 \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane"
  }'
```

### Delete a User

```bash
curl -X DELETE http://localhost:3000/api/v1/user/1
```

## Project Structure

```
src/
├── config/          # Configuration (env variables)
├── delivery/        # HTTP handlers (controllers, routes)
├── entity/          # Database entities (User, BirthdayMessage)
├── impl/            # Implementation (PostgreSQL, Redis)
├── infrastructure/  # Database connections
├── job/             # Background jobs
├── migrations/      # Database migrations
├── pkg/             # Shared utilities (logger, timezone, errors)
├── repository/      # Data access interfaces
├── scheduler/       # Task scheduler
├── usecase/         # Business logic
├── app.ts           # Application setup
└── server.ts        # Entry point

tests/
├── unit/            # Unit tests
├── integration/     # Integration tests
├── e2e/             # End-to-end tests
└── fixtures/        # Test helpers
```

## Common Issues

### "Cannot connect to database"

Make sure Docker containers are running:

```bash
docker compose up -d postgres redis postgres-test
```

### "Port 3000 is already in use"

Either stop the other application using port 3000, or change the port in `.env`:

```
SERVER_PORT=3001
```

### Tests failing with "role test does not exist"

Make sure `postgres-test` container is running:

```bash
docker compose up -d postgres-test
```

## Stopping the Application

1. Press `Ctrl+C` to stop the server
2. Stop Docker containers:

```bash
docker compose down
```
