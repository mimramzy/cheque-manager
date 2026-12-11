# Deploy the web app

The web app is one Bun process. It serves the client from
`app/src/main/assets` and keeps its SQLite database in `web/data`. The
`Dockerfile` in the repository root builds it.

## 1. Check the settings

Copy `web/.env.example` to `web/.env` and fill it in. The file holds only the
three settings below. Do not add `HOST` to it: the image always listens on
`0.0.0.0`, and a `HOST` value would break the published port. `PORT` and `HOST`
are optional for local runs and are not needed in Docker.

| Variable | What it is |
| --- | --- |
| `PUBLIC_URL` | Public address of the site, for example `https://cheques.example.com`. Used in the reset email link. |
| `RESEND_API_KEY` | Key from <https://resend.com/api-keys>. Without it the reset link is only printed to the log. |
| `EMAIL_FROM` | Sender, for example `Cheque Manager <no-reply@yourdomain.com>`. Until your domain is verified in Resend, use `onboarding@resend.dev`. |

Do not commit `web/.env`.

## 2. Build the image (optional)

Compose builds the image by itself. To build it alone, run this in the
repository root:

```bash
docker build -t cheque-manager .
```

## 3. Run it with a disk

One command builds the image and starts it:

```bash
docker compose up -d --build
```

Compose reads `docker-compose.yml` in the repository root. It publishes port
3000, passes `web/.env`, and mounts the named volume `cheque-data` at
`/app/web/data`, so the database stays when you replace the container.

Open <http://127.0.0.1:3000>.

Without Compose, the same run is:

```bash
docker run -d --name cheque-manager \
  -p 3000:3000 \
  -v cheque-data:/app/web/data \
  --env-file web/.env \
  --restart unless-stopped \
  cheque-manager
```

The container always listens on `0.0.0.0`, whatever the env file says. The
site uses port 3000. For another port with Compose, change the mapping in
`docker-compose.yml` to `"8080:8080"` and add `PORT=8080` to `web/.env`.
Without Compose, use `-e PORT=8080 -p 8080:8080`.

## 4. Watch the health check

The image runs a health check: it asks `/health` every 30 seconds, and three
failures in a row mark the container as unhealthy. `docker compose ps` shows
the state.

`restart: unless-stopped` starts the container again only when the process
exits. Docker does not restart a container just because it is unhealthy. To
restart on a failed check, run the container under Docker Swarm, which acts on
the health state, or use a tool such as `autoheal`.

## 5. Put HTTPS in front

Run the container behind a reverse proxy such as Caddy or nginx, and point it
at port 3000. Set `PUBLIC_URL` to the public `https://` address. The session
cookie is marked `Secure` only when the request says `https`, so the proxy
must pass `X-Forwarded-Proto`.

## 6. Keep the data safe

- Back up the volume: `docker run --rm -v cheque-data:/data -v "$PWD":/out alpine tar czf /out/cheque-data.tgz -C /data .`
- Use one container only. SQLite does not support several writers.
- To update: `git pull`, then run `docker compose up -d --build` again. The
  volume keeps the data.
- To stop: `docker compose down`. The volume stays. `docker compose down -v`
  also deletes the database, so use it only on purpose.

## Other hosts

Render, Railway, Fly.io and similar hosts can build this Dockerfile too. Use
the repository root as the build context (not `web/`), and mount a persistent
disk at `/app/web/data`.

## Railway

`railway.json` in the repository root sets the Dockerfile builder and the
`/health` check. On Railway:

1. Create a project and choose **Deploy from GitHub repo**, then pick this
   repository. Leave the root directory as the repository root.
2. Add a volume and set its mount path to `/app/web/data`.
3. Add the variables `PUBLIC_URL`, `RESEND_API_KEY` and `EMAIL_FROM`.
4. Generate a domain, then open it.

Do not add `VOLUME` to the Dockerfile: Railway refuses to build an image that
contains it. Do not set `HOST`: the entrypoint always uses `0.0.0.0`, and the
server reads the `PORT` that Railway gives it.

The image starts as root, gives `/app/web/data` to the `bun` user, then runs
the server as `bun`. A volume mounted by Railway is owned by root, so this step
is needed before SQLite can write the database. You do not need
`RAILWAY_RUN_UID`.

## Email does not arrive

Open `https://your-domain/health`. The `mail` part says if the server has a
key and which sender it uses.

- `configured: false` means `RESEND_API_KEY` is missing. The confirm link is
  then printed in the deploy log, and the sign-up page shows it to the person
  who just signed up. That is only for testing: it never appears when a key is
  set. Add the key and redeploy before you open the site to other people.
- `fromIsTest: true` means the sender is `onboarding@resend.dev`. Resend only
  delivers that sender to the address of your own Resend account. Add and
  verify a domain in Resend, then set `EMAIL_FROM` to an address on it, for
  example `Cheque Manager <no-reply@yourdomain.com>`.
- The deploy log shows the reason when Resend refuses a message, for example
  `[mail] Resend refused confirm link ... 403`.

A sign-up succeeds even when the email fails: the account is made and the page
says the email did not go out. After you fix the settings, the user can use
**Send the link again** on the sign-up page.

## Users can sign in

The Dockerfile only ships the runtime. It does not create accounts; people
sign up on the site, and their cheques stay in that one database.
