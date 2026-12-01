# Moody AI deployment notes

## Runtime and persistent storage

This source version uses a local JSON file store, not the old SQLite HTTP service. At startup, `server.js` loads and writes:

- Default path: `database/moody.json`
- Override: `DATA_DIR=/path/to/persistent/folder`, resulting file: `$DATA_DIR/moody.json`

The folder must be writable by the Node process and stored on persistent disk. Back up `moody.json` before upgrades. Do not run multiple application processes against the same JSON file; this store is designed for a single Node process and uses atomic file replacement, not a multi-process database lock. Existing SQLite files or `DB_URL` / `DB_KEY` variables are not used by this version. Do not delete or overwrite a production `moody.json` during deployment.

## Required production environment

Set secrets in the platform environment manager; do not commit a real `.env` file.

- `NODE_ENV=production`
- `JWT_SECRET` — long, random signing secret for local access and refresh sessions
- `UPSTREAM_BASE_URL` — OpenAI-compatible provider base URL
- `UPSTREAM_API_KEY` — provider key for Moody-AI models
- `PORT` — optional, defaults to `3210`
- `DATA_DIR` — optional persistent directory; defaults to `./database`

Optional provider and SSO settings:

- `XEMZZ_API_KEY` and `XEMZZ_BASE_URL` — enable Xemzz catalog entries and their relay fallbacks. Without the key, those entries are hidden from the model selector.
- `SSO_JWT_PUBLIC_KEY` — public PEM key when the external identity provider signs RS256 tokens.
- `SSO_JWT_SECRET` — dedicated shared secret only when the provider contract uses HS256. Never reuse `JWT_SECRET` unless that is explicitly the external SSO contract.
- `SSO_JWT_ISSUER` / `SSO_JWT_AUDIENCE` — optional expected SSO claims.

Optional tuning:

- `DEFAULT_TOKEN_ALLOCATION` — token allocation for accounts created or initialized without a ledger account; defaults to `10000000`. Existing account allocations are preserved.
- `RELAY_CHUNK_TOKENS` — output-token budget per provider call, 256–32768; default `8192`.
- `MAX_ACTIVE_STREAMS` — concurrent chat requests per user per process; default `3`.
- `RATE_LIMIT_MAX` — chat requests per user per minute; default `12`.
- `ADMIN_EMAILS` — comma-separated administrator email addresses for token-allocation endpoints.
- `ENABLE_DEMO_ACCOUNT=true` — development demo account. Keep unset/false in production.
- `ENABLE_MOCK_GOOGLE_AUTH=true` — testing only. Keep disabled in production.

Production startup exits if `JWT_SECRET` or `UPSTREAM_API_KEY` is missing. `XEMZZ_API_KEY` is optional.

## Task workflow, progress, and AI Ask You

Each user turn gets a bounded task-router model call. It chooses one of three paths:

1. **Direct** for ordinary questions, greetings, short explanations, summaries, and project-status questions. Project status is answered as normal conversation, not shown as thinking.
2. **Plan** for complex multi-file/project work. The model creates 2–5 public action summaries; each step runs as a separate worker model call; another model call synthesizes the final response. Workflow cards are collapsed by default.
3. **Ask You** when one essential detail blocks safe progress. The card presents exactly two model-generated choices plus an `Other` free-text path. A clarification raised during a task preserves completed checkpoints and resumes at the paused workflow step after the user replies.

Public workflow cards show task actions and execution status, not private chain-of-thought. Internal hidden deliberation is not displayed. A planned task has at most five worker steps; each worker and the final synthesis have bounded provider-call timeouts (up to four minutes each), and active token reservations expire after 45 minutes. Actual completion time depends on provider speed, token balance, relay availability, and reverse-proxy limits; no fixed 20–30 minute runtime is guaranteed.

## Model catalog and image capability

`server.js` contains 11 configured model entries: 3 Moody entries and 8 Xemzz entries. `/api/models` only exposes entries with the corresponding provider key configured. The relay fallback pool contains six candidates. Do not add guessed model IDs; provider model IDs must actually exist and be enabled for the configured account.

Image attachments are sent only to models marked `vision: true`. If the selected model is not vision-capable, the image is not silently represented as understood; the model receives an availability note instead.

## Attachments

The file picker accepts multiple files. Per chat turn: up to 10 files, 8 MB per file, 24 MB total. Supported content extraction includes plain text/source files, ZIP archives (bounded in-memory extraction), DOCX, PPTX, XLSX, PDF via `pdftotext` when installed, and images for vision-capable models. Unsupported binary formats may be attached but are represented to the model only by filename/type/size; they are not magically decoded. ZIP parsing is bounded to 80 entries, 1 MB per entry, and 4 MB total extracted data. PDF extraction runs with a 12-second process limit and temporary-file cleanup.

Install `poppler-utils` (or the platform package providing `pdftotext`) if searchable PDF extraction is required. Image-only/scanned PDFs need an OCR service; this version does not include OCR.

## Reverse proxy and streaming

The Express response sets SSE headers (`text/event-stream`, `no-cache, no-transform`, `X-Accel-Buffering: no`) and sends a 15-second heartbeat. Configure Nginx or another reverse proxy to disable buffering/compression for `/api/chat`, preserve streaming, and allow upstream/read timeouts compatible with long-running workflows. No proxy configuration was included in the supplied ZIP, so it has not been changed or verified.

## Sessions and token ledger

- Access JWT: 15 minutes, bound to an active session record; cookies are HttpOnly and SameSite=Lax (Secure in production).
- Refresh token: random opaque value, 30-day inactivity lifetime with a 180-day absolute session-family limit. Only its SHA-256 hash is stored.
- Refresh rotates tokens; reuse of a rotated token revokes the session family.
- New token accounts default to 10,000,000 tokens. Existing allocations are not overwritten by the default.
- Usage is stored append-only in `token_usage`; reservations are tracked and stale reservations are expired on startup and on usage reads.
- Admin endpoints: `GET /api/admin/tokens/:userId` and `POST /api/admin/tokens/:userId` with `{ "allocation": n }` or `{ "delta": n }`. Access is limited to `ADMIN_EMAILS`; adjustments are audited in the JSON store.

## Install and test

```bash
npm install
cp .env.example .env
# Fill in JWT_SECRET and UPSTREAM_API_KEY (plus XEMZZ_API_KEY if used)
npm test
npm start
```

The integration test uses local ports `3210` and `4001`, a temporary JSON data directory, and a mock OpenAI-compatible upstream. Python is not required. `pdftotext` is optional and only needed for searchable PDF extraction.

## Updated action protocol, persistence, timezone, and terminal safety

- The private model action envelope is parsed with the shared scanner in `action-protocol.js`. Normal chat final envelopes are normalized to their public `answer` field before they can reach the SSE renderer. Malformed action envelopes are suppressed with a safe retry message.
- SSE events contain backend timestamps; `done` includes the server-calculated elapsed duration. The frontend preserves partial text on interruption and prevents content after `done`.
- Token-ledger mutations are serialized inside the single Node process. JSON persistence errors now propagate instead of being swallowed, so a response is not marked successful when its final save/settlement fails.
- `MOODY_DEFAULT_TIME_ZONE` sets the backend date/time context (default `Asia/Jakarta`). The user may override the timezone in Settings; the selected IANA zone is saved locally and supplied on each request.
- The terminal runner uses ordinary `/bin/bash` with the session workspace as its current directory; it no longer depends on `unshare`, namespaces, or chroot. It preserves a 25-second timeout, process-group termination, output/resource limits, and lexical checks against `..` and absolute paths outside `/workspace`. This is **not** a strong filesystem jail: arbitrary shell programs can bypass text-based checks, and network access is not disabled. Use a dedicated container/VM or isolated sandbox service for untrusted multi-user execution.

The updated project intentionally ships without a `.env` file. Copy `.env.example` and populate secrets via the host's secret manager.

## Additional scripts

```bash
npm run check           # Node syntax checks for entry point, server, protocol, skills, terminal command checks, and browser app
npm run test:fast       # parser, task gate, attachments, ledger, skills, static checks, terminal runner
npm run test:integration # local server + mock upstream streaming integration
npm test                # all tests
```
