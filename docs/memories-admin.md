# Local admin for Memories

The Memories dashboard uses a server-configured admin account and stores metadata in PostgreSQL (`DATABASE_URL`) and image files in `UPLOAD_DIR` (served via `/api/media/...`).

## Configuration

Set these in `.env.local` locally, or the hosting environment in production:

- `DATABASE_URL`: PostgreSQL connection string (e.g. `postgresql://admin:your-password@127.0.0.1:5432/app_db`). Always quote it in `.env.local` if the password contains `#`, and percent-encode `#` as `%23`.
- `UPLOAD_DIR`: persistent directory for uploaded audio, covers, and memories (e.g. `/home/ubuntu/liebe-uploads` on VPS so files survive `.next/standalone` rebuilds).
- `ADMIN_USERNAME`: admin login name.
- `ADMIN_PASSWORD`: a unique password of at least 12 characters.
- `ADMIN_SESSION_SECRET`: a random secret of at least 32 characters.
- `ADMIN_APP_ORIGIN`: the exact browser-facing origin, e.g. `https://liebe.arxenovasocial.com` (no path). Set this behind Nginx so internal upstream URLs do not cause a 403. Invalid values reject mutations; without it, the request URL origin is used.

Never prefix `DATABASE_URL`, admin credentials, or session secret with
`NEXT_PUBLIC_`. Never commit `.env.local`. Restart the server after changing it.
Production requires HTTPS for the Secure session cookie.

Tables in `public/data/postgres-setup.sql` are auto-created on first request, or can be created manually in `psql`.
If migrating existing rows/files from legacy Supabase, run `node scripts/migrate-supabase-to-pg.mjs --download-media`.

## Security and deployment

Login issues an HTTP-only, SameSite=Strict signed cookie lasting eight hours.
Changing the password or session secret invalidates existing sessions. Logout
clears the current browser cookie; it does not revoke a stolen copy globally.
Mutations verify Origin and uploads require a valid session before using the
service-role client. RLS remains enabled for public/browser requests.

Login has a 10-attempt/minute instance-local limit. Use a shared/upstream rate
limit for multi-instance production deployments. API uploads accept up to 10 MB;
some hosting providers impose a lower request-body limit. Adjust that limit or
use smaller images on such hosts. This feature requires a Next.js server, not
a static export. Login protects Memories uploads only, not unrelated song tools.

## Production troubleshooting (Nginx / PM2)

Login uses `POST /api/admin/session`, not a Server Action. Errors mentioning
action IDs `x` or `action` can come from malformed requests/scanners; they do
not establish the cause of a failed login. Check the browser Network panel for
the actual session response:

- **403**: set `ADMIN_APP_ORIGIN` to the exact HTTPS origin used in the browser.
- **401**: check the server-configured username and password (not Supabase Auth).
- **503**: missing or too-short admin environment values.
- **429**: wait one minute before trying again.
- **200 but not authenticated on the next GET**: check the Secure cookie, HTTPS,
  and consistent credentials/session secrets across all instances.

Enable HTTPS in Nginx and redirect HTTP to HTTPS. Preserve `Host` and set
`X-Forwarded-Proto` at the proxy. Do not disable Secure cookies or origin checks.

This repository enables `output: 'standalone'`. After `npm ci` and `npm run build`,
run the generated server instead of `next start`. On the Linux VPS, from the
project directory, prepare its assets on every deployment:

```sh
cp -r public .next/standalone/
cp -r .next/static .next/standalone/.next/
```

Supply the admin/Supabase environment to the running standalone process, not
just the build. If using `.env.local`, ensure the deployed standalone directory
contains the current file, keep it private, and never put it under `public`.
For a project-root `.env.local` deployment:

```sh
cp .env.local .next/standalone/.env.local
chmod 600 .next/standalone/.env.local
```

Replace only the existing `liebe` PM2 entry during a maintenance window (this
briefly stops that app). Do not change the unrelated `web-arxenova` process:

```sh
pm2 delete liebe
PORT=3113 HOSTNAME=127.0.0.1 NODE_ENV=production pm2 start .next/standalone/server.js --name liebe
pm2 save
```

Use `127.0.0.1` when Nginx runs on the same host. For later deployments, refresh
assets/environment and use `pm2 restart liebe --update-env`. Update any aaPanel
webhook/start command too, so it does not restore `next start -p 3113`.
PM2 environment values override `.env.local`; keep one consistent source of
configuration. Build in a separate release directory for zero-downtime deploys.