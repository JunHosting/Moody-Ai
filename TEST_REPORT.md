# Moody AI Lite — test report

## Environment

- Node.js `v22.16.0`
- npm `10.9.2`
- `npm run check`: passed
- npm registry was unavailable during dependency installation; the provided project has no `node_modules` directory

## Syntax checks

Passed with `npm run check`, including `server.js`, `action-protocol.js`, `task-gate.js`, `skill-loader.js`, `terminal-command.js`, and `public/js/app.js`.

## Fast automated suite

Passed **51/51** tests with `npm run test:fast`. Coverage includes action protocol parsing, task routing, attachment parsing, ledger concurrency, local and cloud skills, GitHub URL allowlisting, cloud cache TTL, prompt precedence, frontend skills payload, static integration checks, and direct-Bash workspace execution/path validation.

## Full `npm test`

Result: **57 passed, 1 failed** out of 58 tests. The only failing test file is `tests/streaming.integration.test.js`, which cannot load `jsonwebtoken` because dependencies are not installed. An attempt to install dependencies could not complete because npm registry access was unavailable (`EAI_AGAIN` / network timeout). The streaming integration test therefore remains unverified; the failure occurs while loading the test module, before any test assertion runs.

## Terminal execution security limitation

The runner now executes ordinary `/bin/bash` with the session workspace as `cwd`, `HOME`, and `TMPDIR`; the old `unshare`, namespace, and chroot path has been removed. It uses a 25-second timeout, process-group termination, output/resource bounds, `/workspace` alias mapping, and lexical checks against explicit parent traversal, home paths, and absolute paths outside the workspace. **This is not a kernel-enforced filesystem jail**: arbitrary shell code, symlinks, or dynamically constructed paths can bypass lexical validation. Network access is not disabled. Use a dedicated container/VM or isolated sandbox service for untrusted multi-user execution.

## Not tested

- Live provider health, live model IDs, live streaming, or provider billing
- Authenticated end-to-end browser session and SSE integration, because runtime dependencies could not be installed
- Reverse proxy buffering/timeouts
- Full Android keyboard behavior and visual screenshot matrix
- Kernel-enforced terminal isolation (intentionally not implemented because the request removes namespace/chroot use)
