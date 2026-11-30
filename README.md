# Strive — Habit & Vaishnava Lunar Challenge Tracker

A self-hosted habit, streak, and Vaishnava lunar calendar tracker built with **Node.js**, **Express**, **SQLite**, and **Tailwind CSS**. Strive helps users track challenge windows, daily habits, points, streaks, and lunar tithis such as Ekadashi, Purnima, and Amavasya.

## Features

- Challenge window management and progress tracking
- Daily habit checklist, customizable points, completion bonus, and streak tracking
- Vaishnava lunar calendar with Ekadashi, Parana, Purnima, and Amavasya information
- Email/password authentication and optional Google sign-in
- SQLite storage for users, settings, and daily logs
- Docker image and Docker Compose deployment
- Persistent SQLite volume and application health endpoint
- GitHub Actions CI for JavaScript syntax checks and Docker image build/publishing to GHCR

## Technology stack

- **Frontend:** HTML, Tailwind CSS (CDN), Vanilla JavaScript, Lucide Icons, Google Identity Services
- **Backend:** Node.js 20, Express
- **Database:** SQLite (`sqlite3`)
- **Authentication:** JWT, `bcryptjs`, Google OAuth ID-token verification
- **DevOps:** Docker, Docker Compose, GitHub Actions

## Repository structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── strive-app/
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Run locally with Docker Compose

Requirements: Docker Engine and the Docker Compose plugin.

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and set a strong, unique `JWT_SECRET`. You can generate one with:

   ```bash
   openssl rand -hex 32
   ```

3. (Optional) Set `GOOGLE_CLIENT_ID` in `.env` if Google sign-in is configured. Leave it blank to disable Google sign-in configuration.

4. Build and start the service:

   ```bash
   docker compose up -d --build
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## Useful operations

View container status and health:

```bash
docker compose ps
docker inspect --format='{{json .State.Health}}' strive-app
```

Follow application logs:

```bash
docker compose logs -f strive-web
```

Stop the application (the named database volume is retained):

```bash
docker compose down
```

Rebuild and restart after code changes:

```bash
docker compose up -d --build
```

## SQLite persistence

The application reads the database location from `DB_PATH`. The Compose deployment sets it to `/app/data/strive.db` and mounts the named Docker volume `strive_data` at `/app/data`.

The database therefore survives container replacement and ordinary `docker compose down`. **Do not use `docker compose down -v` unless you intend to delete the stored database.** Back up important data before upgrades or migrations.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `JWT_SECRET` | Yes in production | Secret used to sign authentication tokens. Set a strong random value in `.env`; never commit it. |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID for Google sign-in. Configure the matching client ID in the frontend as well. |
| `PORT` | No | Application port; defaults to `3000`. |
| `DB_PATH` | No | SQLite file path; defaults to `strive-app/strive.db` when running directly. Compose sets `/app/data/strive.db`. |

The server exits if `JWT_SECRET` is missing when `NODE_ENV=production`. The local development fallback is not intended for deployment.

## Health check

`GET /api/health` returns HTTP 200 with `{"status":"ok"}` when the server can query SQLite. Docker and Compose use this endpoint to report container health.

## Continuous integration

The GitHub Actions workflow runs on pushes and pull requests to `main`. It:

1. Installs backend dependencies using `npm ci`
2. Checks backend and frontend JavaScript syntax
3. Builds the Docker image

On pushes to `main`, the workflow publishes `ghcr.io/sdevkota474/strive-web` with `latest` and commit-SHA tags. Pull requests build without publishing. It does not automatically deploy to a VM.

## Deployment guide

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for Linux VM setup, GHCR image pulls, health checks, SQLite backup, monitoring basics, and rollback instructions.

## Security and deployment notes

- Keep `.env` out of Git. The repository ignores it; `.env.example` contains placeholders only.
- Use a unique production `JWT_SECRET`; rotate it if it is exposed.
- Configure Google OAuth only with the correct authorized origins and client ID.
- The included Compose setup is a small self-hosting baseline, not a complete hardened production platform. For public deployment, use HTTPS through a reverse proxy, restrict access to the host, back up SQLite, and monitor logs and disk space.

## Future improvements

- Automated release and image publishing to a container registry
- Remote deployment workflow
- Automated application tests and API integration tests
- Metrics and dashboards
- Backup and restore scripts for SQLite
- Deployment rollback documentation
