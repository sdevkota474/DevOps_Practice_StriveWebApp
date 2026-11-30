# Deployment and operations

This guide describes deploying Strive to a Linux VM using Docker Compose and the image published by GitHub Actions.

## 1. Publish an image

Push to `main`. GitHub Actions validates JavaScript and publishes:

- `ghcr.io/sdevkota474/strive-web:latest`
- `ghcr.io/sdevkota474/strive-web:sha-<commit>`

The workflow publishes on pushes to `main`; pull requests only build and validate. Check the Actions tab for the workflow result. The first published package may be private by default. If you want unauthenticated pulls, review the package settings and set its visibility to public.

## 2. Prepare a Linux host

Install Docker Engine and the Docker Compose plugin. Create a deployment directory and clone this repository:

```bash
sudo mkdir -p /opt/strive
sudo chown "$USER":"$USER" /opt/strive
git clone https://github.com/sdevkota474/DevOps_Practice_StriveWebApp.git /opt/strive
cd /opt/strive
```

Create `.env` using `.env.example` and set a unique production `JWT_SECRET`. Keep the file private and never commit it.

If the GHCR package is private, create a GitHub token with read access to packages and authenticate:

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

Store credentials securely; do not put the token in shell history or the repository.

## 3. Start or update the deployment

```bash
cd /opt/strive
docker compose pull
docker compose up -d --no-build
docker compose ps
docker compose logs --tail=100 -f strive-web
```

Compose uses the published image and keeps SQLite data in the named `strive_data` volume. The `--no-build` flag prevents the host from rebuilding the image from source.

## 4. Health and troubleshooting

```bash
curl -fsS http://localhost:3000/api/health
docker inspect --format='{{json .State.Health}}' strive-app
docker compose logs --since=15m strive-web
```

The health endpoint returns HTTP 200 when the application can query SQLite. If it fails, inspect logs and verify that the `strive_data` volume is mounted and writable.

## 5. Backup and restore SQLite

Stop writes briefly for a consistent file-level backup:

```bash
docker compose stop strive-web
docker run --rm -v strive_data:/data -v "$PWD/backups:/backup" alpine \
  sh -c 'cp /data/strive.db /backup/strive-$(date +%F-%H%M%S).db'
docker compose start strive-web
```

Keep backups outside the VM as well. Test restoring a backup before relying on it.

## 6. Production checklist

- Put the application behind a reverse proxy with HTTPS (for example, Caddy or Nginx).
- Do not expose the application port publicly if the reverse proxy can reach it over a private network; adjust the Compose port binding accordingly.
- Restrict SSH and firewall access.
- Set a strong `JWT_SECRET` and configure Google OAuth authorized origins/client ID if Google sign-in is used.
- Monitor container health, logs, host disk usage, and backup success.
- Use a tagged image (`sha-<commit>`) for deliberate rollbacks instead of relying only on `latest`.
- Roll back by setting the image tag in Compose to a previously published SHA tag, then run `docker compose pull && docker compose up -d --no-build`.

This project does not automatically deploy to a particular VM: a deployment target and secure host credentials must be configured by the repository owner.
