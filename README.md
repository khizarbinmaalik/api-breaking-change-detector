# API Guard

API Guard watches OpenAPI specifications in GitHub repositories and explains how
changes affect existing API clients. Connect a repository, select its OpenAPI
file, and API Guard automatically receives GitHub push events, stores immutable
specification snapshots, classifies the differences, and presents breaking and
safe changes in a dashboard.

The application is a two-part JavaScript project:

- **Client:** React 19, React Router, Vite, Axios, and a dark, animated dashboard.
- **Server:** Express 5, MongoDB/Mongoose, GitHub OAuth and API access through
  Octokit, signed GitHub webhooks, and optional Gemini-generated changelogs.

## Features

- Sign in with GitHub using OAuth.
- Browse repositories available to the authenticated GitHub user.
- Connect a repository and choose an OpenAPI `.yaml`, `.yml`, or `.json` file.
- Automatically create a repository webhook when a repository is connected.
- Save the initial specification as a baseline.
- Compare later changes pushed to the repository's default branch.
- Detect changes to:
  - endpoints, methods, parameters, and request bodies;
  - response status codes and media types;
  - schema types, properties, requiredness, arrays, enums, and common constraints;
  - local OpenAPI `$ref` references.
- Classify changes as `breaking` or `safe`, with a reason for each classification.
- Generate a Markdown changelog with Gemini when configured, with an accurate
  template fallback when Gemini is unavailable.
- View repository history, summary counts, commit SHAs, and detailed diffs.
- Verify webhook signatures and encrypt GitHub access tokens and webhook secrets
  at rest.

## How it works

1. A user signs in with GitHub. The server stores the GitHub access token
   encrypted and issues a seven-day, HTTP-only JWT cookie.
2. The user connects a repository from the dashboard.
3. The server verifies repository access and the selected spec file, creates a
   per-repository webhook secret, and registers a GitHub webhook for `push` and
   `pull_request` events.
4. The current default-branch spec is saved as the baseline snapshot.
5. On a subsequent push to the default branch that changes the configured spec
   file, the server queues snapshot creation and returns `202` to GitHub.
6. The new snapshot is compared with the previous valid snapshot. Changes are
   classified according to request/response compatibility rules and stored in
   MongoDB.
7. A changelog is generated asynchronously. Gemini is used when
   `GEMINI_API_KEY` is available; otherwise API Guard stores a deterministic
   template changelog.

The current webhook handler processes `ping` and qualifying `push` events.
Although `pull_request` is included when the GitHub webhook is created, pull
request comparison is not currently exposed as a route or persisted workflow.

## Repository layout

```text
.
├── client/
│   ├── src/
│   │   ├── components/       Shared UI and visual components
│   │   ├── context/          Authentication context
│   │   └── pages/            Login, dashboard, diff list, and diff detail
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/            Database, environment, and Passport setup
│   │   ├── middleware/        Authentication and error handling
│   │   ├── models/            User, repository, snapshot, diff, changelog
│   │   ├── routes/            Auth, GitHub, repository, and webhook APIs
│   │   ├── services/          Parsing, normalization, diffing, classification
│   │   └── utils/              Encryption helpers
│   ├── .env.sample
│   └── package.json
└── README.md
```

## Requirements

- Node.js 18 or newer
- npm
- MongoDB (local or hosted)
- A GitHub OAuth App
- A publicly reachable HTTPS URL for GitHub webhooks when running outside a
  local tunnel
- Gemini API access only if AI-written changelogs are desired

## Configuration

Create the server environment file:

```bash
cd server
cp .env.sample .env
```

Fill in the values:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Express port. Defaults to `5000`. |
| `NODE_ENV` | No | Use `production` when serving the built client from Express. |
| `CLIENT_URL` | No | Client origin used for CORS and OAuth redirects. Defaults to `http://localhost:5173`. |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Secret used to sign login cookies. Use a long random value. |
| `ENCRYPTION_KEY` | Yes | Exactly 64 hexadecimal characters, representing 32 bytes for AES-256-GCM. |
| `GITHUB_CLIENT_ID` | Yes | Client ID from the GitHub OAuth App. |
| `GITHUB_CLIENT_SECRET` | Yes | Client secret from the GitHub OAuth App. |
| `GITHUB_CALLBACK_URL` | Yes | OAuth callback, normally `http://localhost:5000/api/auth/github/callback`. |
| `WEBHOOK_BASE_URL` | Yes for connecting repositories | Public base URL used to build `/api/webhooks/github`. |
| `GEMINI_API_KEY` | No | Enables AI changelog generation. Template changelogs are used without it. |
| `GEMINI_MODEL` | No | Gemini model name. Defaults to `gemini-3.1-flash-lite`. |

Generate suitable random secrets with:

```bash
openssl rand -hex 32       # ENCRYPTION_KEY
openssl rand -base64 48    # JWT_SECRET
```

`ENCRYPTION_KEY` is validated at startup and must not be changed after data has
been stored unless the encrypted tokens and webhook secrets are migrated.

### GitHub OAuth App

Create an OAuth App in GitHub Developer Settings and configure:

- **Homepage URL:** the value of `CLIENT_URL`
- **Authorization callback URL:** the value of `GITHUB_CALLBACK_URL`

The application requests `read:user`, `user:email`, and `repo` scopes. The
`repo` scope is needed to read private repositories and create/delete webhooks.
Connecting a repository also requires permission to administer its webhooks.

For local webhook development, expose the server with an HTTPS tunnel and set
`WEBHOOK_BASE_URL` to the tunnel's public origin, for example:

```text
WEBHOOK_BASE_URL=https://your-tunnel.example
```

## Installation and development

Install dependencies in both workspaces:

```bash
npm --prefix server install
npm --prefix client install
```

Start MongoDB, then run the server and client in separate terminals:

```bash
# Terminal 1
npm --prefix server run dev

# Terminal 2
npm --prefix client run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api`
requests to `http://localhost:5000`, so browser cookies work from the same
development origin.

The server exposes a health check at
[http://localhost:5000/api/health](http://localhost:5000/api/health).

## Production

Build the client:

```bash
npm --prefix client run build
```

Then start the server with production configuration:

```bash
cd server
NODE_ENV=production npm start
```

In production, Express serves `client/dist` and falls back to its
`index.html` for non-API routes. Set `CLIENT_URL` and `GITHUB_CALLBACK_URL` to
the public HTTPS origin before deploying. The production cookie is marked
`Secure`, so HTTPS is required for authentication.

## HTTP API

All paths below are relative to `/api`. Repository and GitHub listing routes
require the authenticated JWT cookie unless noted otherwise.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness check |
| `GET` | `/auth/github` | Start GitHub OAuth |
| `GET` | `/auth/github/callback` | Complete GitHub OAuth |
| `GET` | `/auth/me` | Return the current user |
| `POST` | `/auth/logout` | Clear the login cookie |
| `GET` | `/github/repos` | List the user's recently updated GitHub repositories |
| `POST` | `/repos` | Connect a repository and create its webhook |
| `GET` | `/repos` | List connected repositories |
| `DELETE` | `/repos/:id` | Disconnect a repository and remove stored data |
| `POST` | `/repos/:id/snapshots` | Manually save a snapshot for a branch, tag, or SHA |
| `GET` | `/repos/:id/snapshots` | List saved snapshots |
| `GET` | `/repos/:id/diffs` | List up to 50 diffs, newest first |
| `GET` | `/repos/:id/diffs/:diffId` | Return one full diff and its changelog |
| `POST` | `/repos/:id/diffs/:diffId/changelog/regenerate` | Retry AI changelog generation |
| `POST` | `/webhooks/github` | Receive and verify GitHub webhook events |

To connect a repository, the client sends:

```json
{
  "owner": "example",
  "name": "api",
  "specFilePath": "openapi.yaml"
}
```

`specFilePath` defaults to `openapi.yaml` and must end in `.yaml`, `.yml`, or
`.json`.

## OpenAPI support and compatibility rules

API Guard currently accepts OpenAPI **3.x** documents in YAML or JSON. It
requires a `paths` section and supports local references such as
`#/components/schemas/User`. External references are rejected. Specs larger
than two million characters are not analyzed.

The classifier treats changes in the context in which they occur:

- Removing an endpoint, changing a type, adding a required request field, and
  removing a successful response are breaking.
- Adding an endpoint or optional request field is safe.
- Removing a response property is breaking; adding one is safe.
- Request constraints becoming stricter are breaking, while response guarantees
  becoming weaker are breaking.
- Unknown structural changes are conservatively marked breaking.

An invalid spec is saved with a parse error but is not used to create a diff.
The first valid snapshot is a baseline and does not itself produce a change
report.

## Security notes

- OAuth state is checked with a short-lived HTTP-only cookie.
- Login JWTs are stored in HTTP-only cookies and are valid for seven days.
- GitHub access tokens and webhook secrets are encrypted with AES-256-GCM.
- Webhook payloads are verified with `X-Hub-Signature-256` before processing.
- Helmet, CORS, JSON size limits, and route authentication are enabled.
- Never commit `server/.env`, GitHub credentials, JWT secrets, or encryption
  keys.

## Useful scripts

### Client

```bash
npm --prefix client run dev       # Vite development server
npm --prefix client run build     # Production bundle
npm --prefix client run preview   # Preview the production bundle
```

### Server

```bash
npm --prefix server run dev       # Nodemon development server
npm --prefix server start         # Node production-style server
```

The repository does not currently define automated test or lint scripts.
`server/sample-v1.yml` and `server/sample-v2.yml` are small example specs for
manual diff experimentation.
