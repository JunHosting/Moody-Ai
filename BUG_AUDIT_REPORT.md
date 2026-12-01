# Moody AI Lite — bug audit and implementation report

## Executive summary

The supplied archive was inspected and modified in place in the working copy. The reported raw `{"action":"final","answer":"..."}` symptom was consistent with a protocol envelope reaching the ordinary chat rendering path without being normalized. The previous action parser used a first-brace/last-brace slice, and the terminal directly launched Bash with only a changed working directory; that was not an isolation boundary.

The update fixes the parser path, adds a streaming protocol gate for ordinary chat, hardens token persistence/reservation behavior, preserves partial stream output, adds server-backed date/time context, improves the dark/mobile styling layer, and adds a modular local/cloud Agent Skills system. The terminal runner was subsequently changed to ordinary Bash with workspace cwd and lexical path checks; it is not a kernel-enforced filesystem jail.

## Project structure and dependency audit

| Area | Finding | Action |
|---|---|---|
| Entry point | `package.json` points to `index.js`; `index.js` imports `server.js` | Verified; no entry-point replacement needed |
| Attachment parser | `attachment-parser.js` exists | Retained; existing bounded ZIP/document parsing remains |
| Task gate | `task-gate.js` exists; previously relied on naive brace slicing | Reused shared scanner from `action-protocol.js` |
| Action parser | Could leak protocol JSON / misparse nested braces and escaped strings | Replaced with string-aware balanced JSON parser + schema normalization |
| Streaming | SSE existed; error path removed assistant element and discarded partial text | Retain partial output, add event ordering checks, timestamps, duration, timer cleanup |
| Persistence | JSON write queue swallowed write/rename failures | Persistence rejects on failure; temp file cleanup added |
| Token accounting | Concurrent reservations were not serialized in the server's JSON ledger | Added a per-process mutation queue; no overspend between concurrent reservations in one process |
| Terminal | Earlier direct Bash cwd runner was not an isolation boundary | Updated to ordinary Bash with session workspace cwd, timeout/process-group cleanup, resource limits, and best-effort lexical path checks; no namespace/chroot dependency |
| Date/time | No authoritative request timezone context | Backend clock context, configurable IANA default, Settings override |
| Frontend | Responsive baseline present; no complete device QA evidence | Added premium dark interaction layer, live generation badge/timer, narrow-screen overflow and reduced-motion rules |

## Files changed / added

- `action-protocol.js` — shared parser and action schema normalization
- `serial-queue.js` — serialized async ledger mutation queue
- `task-gate.js` — parser integration
- `server.js` — ordinary-chat protocol suppression, stream timestamps, token ledger serialization/persistence errors, timezone context, terminal sandbox runner
- `scripts/moody-terminal-sandbox.sh` — ordinary Bash runner rooted at the session workspace as cwd (not a filesystem jail)
- `terminal-command.js` — workspace alias normalization and lexical traversal/path checks
- `skill-loader.js`, `skills/*.md` — local and GitHub Raw Agent Skills loader with TTL cache
- `public/js/app.js` — SSE event ordering, partial-response retention, backend-duration timer, timezone request field
- `public/css/style.css` — dark premium surfaces, processing states, responsive overflow behavior, reduced-motion handling
- `public/Account/Profile-Settings.html` — IANA timezone selection
- `public/index.html` — file input accepts all attachment types supported by the server
- `tests/action-protocol.test.js` — action protocol coverage
- `tests/terminal-sandbox.test.js` — escape/write-boundary test for the terminal sandbox
- `tests/workspace.static.test.js` — updated stale assertion to match the existing collapse toggle behavior
- `.env.example`, `README.md`, `DEPLOYMENT.md`, `TEST_REPORT.md`, `.gitignore`

## Security and operational notes

1. The current terminal runner executes ordinary Bash with the session workspace as cwd/HOME/TMPDIR. It rejects explicit `..`, home-directory, and absolute-path references outside `/workspace`, maps `/workspace` to the active session directory, applies a 25-second timeout, kills the process group on timeout/disconnect, and applies best-effort shell resource limits.
2. **This is not a strong filesystem jail.** Shell text validation and cwd do not stop symlink escapes, dynamically constructed paths, or arbitrary programs from accessing host files. Network access is not disabled, and the application does not create a kernel namespace or chroot. Do not expose the terminal to untrusted users on a shared host; use a dedicated container/VM or isolated sandbox service for that threat model.
3. Workspace aggregate disk usage is not quota-enforced; a production sandbox service should add per-project disk quotas.
4. The JSON store is single-process. The ledger mutation queue protects concurrent requests inside one process, not multiple application replicas sharing one JSON file.
5. `persistJson()` now throws on failed writes; the caller can mark the response failed instead of silently returning a false success.
6. The model catalog is not proof of provider availability. Current relays use OpenAI-compatible requests; native Anthropic/Gemini API adapters and BYOK management were not added.
7. Provider usage fields are preferred. When not supplied, the existing token estimator is used and usage is marked estimated; exact billing cannot be claimed.
8. No browser screenshot matrix was captured; CSS/DOM static and syntax tests are not equivalent to visual QA on Android hardware.
9. The uploaded source archive included a `.env` file with credential material. The deliverable intentionally excludes `.env`; rotate provider, session-signing, and identity-provider secrets that were present in the uploaded archive before deploying the source.

## Residual risks / incomplete work

- Add proper adapter modules for Anthropic, Google Gemini, and custom providers; current relays are OpenAI-compatible.
- Add user-selectable Single, Dual, Multi, Expert, and Best Answer modes and explicit per-task model routing controls.
- Add BYOK secrets storage/rotation and user-managed provider endpoint controls with encrypted-at-rest key handling.
- Add context-window, request budget, max output, temperature, top-p, timeout, and retry settings in the UI.
- Add per-user usage history/control-center UI and provider-reported cost display where source data exists.
- Replace local JSON persistence with a transactional database before multi-process or multi-replica deployment.
- Add terminal aggregate disk quota and a dedicated sandbox service/container runtime for production.
- Complete visual QA with authenticated desktop/mobile browser screenshots at 360, 390, 412 px, tablet, and desktop sizes; test keyboard/composer behavior on Android.
- Install dependencies and run the streaming integration suite; `jsonwebtoken` is not installed in this environment and npm registry access failed during installation.
