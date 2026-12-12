# Cheque Manager (web)

A small SaaS web app for tracking issued and received cheques. Users create an
account and their cheques are kept per account on the server, so the same list
opens on any device they sign in on.

## Run it

You need [Bun](https://bun.sh) (1.1 or newer).

```bash
cd web
bun server.js
```

The app starts on <http://127.0.0.1:3000>. Set `PORT` or `HOST` to change that
for a local run. The Docker image always listens on `0.0.0.0`.

The server reads the app's HTML, CSS and JavaScript from
`../app/src/main/assets`. These are the same files the Android app packages,
so a fix to the screen or the cheque logic is made in one place. `web/public`
holds only the web pages that the phone app does not have: log in, sign up,
forgot password, reset password, `auth.css` and `saas.js`.

The database is SQLite at `web/data/app.db`. It is created on first start and
is not in git.

## Accounts

- Sign up with name, email and password (8 characters or more). No email
  step: the account works and you are signed in at once.
- Passwords are hashed with Argon2id (`Bun.password`), never stored as text.
- Sessions last 30 days and use an HttpOnly, SameSite=Lax cookie.
- Each account has its own cheque list. One account cannot read another.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/signup` | Create an account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/me` | Current user |
| GET | `/api/data` | Cheques, trash and settings for the user |
| PUT | `/api/data` | Save cheques, trash and settings |
| POST | `/api/auth/forgot` | Send a password reset link |
| POST | `/api/auth/reset` | Set a new password with the link token |

## Password reset email

The forgot-password flow sends email with [Resend](https://resend.com). Create
a free account, then set these variables (Bun reads `web/.env`):

| Variable | What it is |
| --- | --- |
| `PUBLIC_URL` | Public address of the site, for example `https://cheques.example.com`. It is used in the email link. |
| `RESEND_API_KEY` | API key from <https://resend.com/api-keys>. |
| `EMAIL_FROM` | Sender, for example `Cheque Manager <no-reply@yourdomain.com>`. |

See `.env.example` for a ready template.

Without `RESEND_API_KEY` the server prints the reset link to its console, so
the flow works on your machine. Until you verify a domain in Resend, keep the
test sender `onboarding@resend.dev`: Resend then delivers only to the email
address of your own Resend account.

Reset links work for 1 hour and once only. A reset signs the account out on all
devices and lets the user log in with the new password.

## Safe sync

Every save sends the data version that the page loaded. When another device
saved in between, the server answers 409 with its copy of the data and a new
version. The page then merges the two copies and saves again, up to five
times.

The merge works per cheque, by id:

- The newer `updatedAt` of the two copies of a cheque wins.
- The trash list is merged the same way, so a deleted cheque stays in
  “Recently deleted” instead of coming back to the list.
- `deletions` maps each removed cheque id to the time it was deleted. A copy
  of that cheque whose last edit is older is dropped, so an older device
  cannot bring it back.
- `purges` maps each cheque removed for good from the trash to that time. Such
  a cheque is dropped on every device, even if the trash is limited to 30
  items.
- A cheque restored from the trash gets a newer `updatedAt` and its deletion
  marks are cleared, so it comes back on purpose.
- Settings are kept as a whole. The side with the newer `settingsAt` wins.

A notice says “Combined changes from another device” after a merge.

## Deploy

The server is one Bun process with a SQLite file. Deploy from the root of this
repository, so it can read `app/src/main/assets`. There is a `Dockerfile` in
the root. See [DEPLOY.md](../DEPLOY.md) for the image, the env vars, HTTPS and
the persistent disk for `web/data`.

## Notes

The client is the Android app's own HTML, CSS and JavaScript, served from
`app/src/main/assets`. `saas.js` adds the account line, the server sync and the
PDF report in the browser. `storage.js` has a small hook that reads the data the
server injects on page load and a hook that sends every change to the server.
