# Moody AI Lite — hardening update

> **Security notice:** The source archive provided for this overhaul contained a `.env` file with credentials. The cleaned deliverable deliberately excludes it. Rotate any provider API keys, JWT/session secrets, and SSO secrets that were present in the uploaded archive before deploying. Start from `.env.example` and use new secrets.
This repository is an updated version of the supplied Moody AI Lite source archive. The work focused on correctness and safety in the areas that were producing visible failures: private action JSON leaking into chat, parser fragility, stream interruption handling, token-ledger write behavior, terminal execution, modular skills, and server-backed date/time context.

## Runtime

- Node.js 20 or newer
- npm
- Linux with `/bin/bash` for the workspace-scoped terminal runner
- A persistent writable `DATA_DIR`
- At least one configured OpenAI-compatible upstream

The supplied `index.js` is the actual package entry point and imports `server.js`. `attachment-parser.js` and `task-gate.js` are present; the task gate now uses the shared action-protocol JSON scanner rather than first-brace/last-brace extraction.

## Setup

```bash
npm install
cp .env.example .env
# Configure JWT_SECRET and UPSTREAM_API_KEY in .env
npm run check
npm test
npm start
```

Do not commit `.env`. Keep the JSON database on persistent storage and back it up before deployment. This version uses a single-process JSON store; do not run multiple server replicas against the same `DATA_DIR`.

## Important changes

### Action protocol

`serial-queue.js` serializes asynchronous ledger mutations and recovers after a failed task. `action-protocol.js` reads a complete top-level JSON envelope with string-aware brace tracking. It supports `final`, `continuation`, `run`, `tool_call`, `ask`, `workflow`, and `structured` responses, including fenced JSON. Normal chat responses that begin with a private action envelope are held until classified, then a final answer is reduced to its public `answer` field. Malformed/private protocol responses are replaced with a safe error instead of being printed as raw JSON. A `run` request is executable only in the project-agent path and only through the configured terminal runner.

### Streaming

The browser incrementally decodes UTF-8 SSE chunks, checks event order, rejects deltas after `done`, and requires a completion event. The server adds timestamps and server-measured duration to SSE events. If a stream fails after text has arrived, the partial answer remains visible with an interrupted state and retry action rather than being discarded. The browser uses `requestAnimationFrame` for its elapsed-time display and stops the timer on completion, cancellation, or failure.

### Terminal

The terminal runner now starts ordinary Bash directly with the current session workspace as `cwd`, `HOME`, and `TMPDIR`. The old `unshare`/namespace and chroot dependency has been removed. Node enforces a 25-second wall-clock timeout, kills the process group on timeout/disconnect, bounds captured output, and rejects explicit parent traversal and absolute path operands outside `/workspace`. `/workspace/...` references are mapped to the active session directory.

**Security boundary:** ordinary Bash plus `cwd` and textual path checks is not a kernel-enforced filesystem jail. A sufficiently creative command can bypass lexical checks through symlinks, dynamically constructed paths, or a program that accesses the filesystem itself; the runner also does not disable network access or provide an aggregate disk quota. Do not expose this direct-Bash mode to mutually untrusted users as a strong sandbox. For production-grade isolation, run each session in a dedicated container/VM or a separate sandbox service with a locked-down UID, filesystem, network policy, and disk/process quotas.

### Agent Skills

`skills/` contains compact Markdown guidance files (`superpowers-planner`, `ui-taste-designer`, and `deep-debugger`). Authenticated clients load the local catalog from `GET /api/skills`; chat requests may select local IDs via `activeSkills` and import HTTPS Markdown from `raw.githubusercontent.com` via `customSkillUrls`. Cloud responses are cached in memory for one hour, redirects are rejected, and file size/count limits are enforced. Skill text is injected as supplemental guidance beneath the core system rules and cannot override the action protocol or task-gate constraints.

### Token ledger

Ledger mutations are serialized within the Node process so concurrent reservations cannot race each other. JSON persistence now propagates write failures to callers rather than swallowing them. A response is not sent as `done` if persistence or token settlement fails. Token values are still estimates when the upstream provider does not return usage metadata; those rows are marked as estimated.

### Date and time

The backend injects the current ISO timestamp, localized date/time, weekday, and IANA timezone into the model context. Default timezone is `Asia/Jakarta`; set `MOODY_DEFAULT_TIME_ZONE` to change it. Users can override the timezone in Settings, saved in browser local storage and sent with chat requests.

## Environment configuration

See [`.env.example`](.env.example) for safe placeholders and [DEPLOYMENT.md](DEPLOYMENT.md) for deployment details. Never put real keys into source control or a client-side setting. This archive's original `.env` file is intentionally not included in the updated ZIP.

## Test commands

```bash
npm run check
npm run test:fast
npm run test:integration
npm test
```

`npm test` includes the streaming integration test, which requires installed dependencies (`express`, `cookie-parser`, `jsonwebtoken`). The integration test uses a local mock upstream; it does not prove that any live provider key or model endpoint works.

## Scope and known limitations

This update does not claim a complete ChatGPT-equivalent product overhaul. The existing model catalog and automatic peer-review workflow are preserved, but the UI does not yet provide all requested collaboration modes (Single/Dual/Multi/Expert/Best Answer), full BYOK/provider endpoint management, native Anthropic and Gemini provider adapters, or a complete usage/budget control center. Current configured relays are OpenAI-compatible. Provider credentials, model IDs, endpoint reachability, and real billing/usage must be validated in the deployment environment.

The responsive CSS and chat interaction layer were improved, but no authenticated live browser screenshot suite or 360/390/412 px device matrix was run in this environment. See `BUG_AUDIT_REPORT.md` and `TEST_REPORT.md` for verified results and open work.
