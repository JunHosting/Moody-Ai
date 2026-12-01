import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('server persists generation lifecycle and additive migration fields', async () => {
  const source = await read('server.js');
  for (const token of ["'connecting'", "'streaming'", "'completed'", "'cancelled'", "'failed'", 'request_id', 'actual_model', 'fallback_used']) {
    assert.ok(source.includes(token), 'missing lifecycle/migration token: ' + token);
  }
  assert.match(source, /AbortController/);
  assert.match(source, /X-Accel-Buffering/);
  assert.match(source, /RELAY_CHUNK_TOKENS/);
  assert.match(source, /RELAY_POOL/);
  assert.match(source, /finishReason/);
  assert.match(source, /unavailableRelays/);
  assert.doesNotMatch(source, /sk-xmz-[A-Za-z0-9]+/);
});

test('server validates ownership, request IDs, and image MIME/size', async () => {
  const source = await read('server.js');
  assert.match(source, /store\.conversations\.find\(\(c\) => c\.id === convId && Number\(c\.user_id\) === Number\(req\.user\.id\)\)/);
  assert.match(source, /Idempotency-Key/);
  assert.match(source, /validChatAttachment/);
  assert.match(source, /MAX_ATTACHMENT_BYTES/);
  assert.match(source, /MAX_TOTAL_ATTACHMENT_BYTES/);
  assert.match(source, /MAX_ACTIVE_STREAMS/);
  assert.match(source, /RATE_LIMIT_MAX/);
});

test('JWT refresh uses additive hashed sessions, rotation, and a separate SSO verifier', async () => {
  const source = await read('server.js');
  // This ZIP uses an atomic JSON file store, not SQLite migrations.
  assert.match(source, /auth_sessions: \[\]/);
  assert.match(source, /createHash\('sha256'\)/);
  assert.match(source, /hashRefreshToken/);
  assert.match(source, /token_hash: hashRefreshToken/);
  assert.match(source, /revokeSessionFamily/);
  assert.match(source, /replaced_by/);
  assert.match(source, /ACCESS_TTL_SECONDS = 15 \* 60/);
  assert.match(source, /REFRESH_TTL_MS = 30 \* 24/);
  assert.match(source, /sid: sessionId/);
  assert.match(source, /activeSession/);
  assert.match(source, /secure: process\.env\.NODE_ENV === 'production'/);
  assert.match(source, /sameSite: 'lax'/);
  assert.match(source, /httpOnly: true/);
  const sso = source.slice(source.indexOf("app.get('/api/auth/sso'"), source.indexOf("app.post('/api/auth/refresh'"));
  assert.match(sso, /SSO_JWT_PUBLIC_KEY/);
  assert.match(sso, /SSO_JWT_SECRET/);
  assert.doesNotMatch(sso, /jwt\.verify\(token, JWT_SECRET/);
});

test('frontend coalesces concurrent 401 refreshes into one request', async () => {
  const source = await read('public/js/app.js');
  const prefixEnd = source.indexOf('\nvar state = {');
  assert.ok(prefixEnd > 0, 'frontend bootstrap boundary found');
  let refreshCalls = 0;
  const pathCalls = Object.create(null);
  const makeResponse = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
  const context = {
    sessionStorage: { getItem: () => '' },
    window: { location: { pathname: '/c/00000000-0000-4000-8000-000000000001', search: '', hash: '', replace: () => { context.redirected = true; } } },
    fetch: async (url) => {
      if (url === '/api/auth/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 15));
        return makeResponse(200, { success: true });
      }
      pathCalls[url] = (pathCalls[url] || 0) + 1;
      if (url === '/api/second' && pathCalls[url] === 1) await new Promise((resolve) => setTimeout(resolve, 40));
      return pathCalls[url] === 1 ? makeResponse(401, { error: 'expired' }) : makeResponse(200, { ok: true });
    },
  };
  vm.runInNewContext(source.slice(0, prefixEnd) + "\nglobalThis.runConcurrent = () => Promise.all([api('/api/first'), api('/api/second')]);", context);
  const results = await context.runConcurrent();
  assert.equal(results.length, 2);
  assert.equal(refreshCalls, 1);
  assert.equal(pathCalls['/api/first'], 2);
  assert.equal(pathCalls['/api/second'], 2);
  assert.equal(Boolean(context.redirected), false);
  assert.match(source, /authGeneration/);
  assert.match(source, /authRefreshFailed/);
});

test('frontend sanitizes Markdown and sends idempotency keys', async () => {
  const source = await read('public/js/app.js');
  assert.ok(source.includes('DOMPurify.sanitize'));
  assert.match(source, /Idempotency-Key/);
  assert.match(source, /regenerateOf/);
  assert.match(source, /editOf/);
  assert.match(source, /AbortController/);
  assert.match(source, /refreshInFlight/);
  assert.match(source, /Idempotency-Key': payload.requestId/);
  assert.match(source, /response = await fetch\(withPort\('\/api\/chat'\), chatRequestOptions\)/);
});

test('all application and test JavaScript files pass Node syntax checking', async () => {
  const files = [
    'server.js', 'index.js', 'public/js/app.js', 'public/js/theme.js',
    'tests/mock-upstream.js', 'tests/streaming.integration.test.js', 'tests/static.test.js',
  ];
  for (const file of files) {
    const checked = spawnSync(process.execPath, ['--check', new URL('../' + file, import.meta.url).pathname], { encoding: 'utf8' });
    assert.equal(checked.status, 0, file + ': ' + checked.stderr);
  }
});


test('coding mode, safe live preview, workflow stream, and clean routes are integrated', async () => {
  const server = await read('server.js');
  const app = await read('public/js/app.js');
  const html = await read('public/index.html');
  const css = await read('public/css/style.css');
  assert.match(server, /CODING_MODEL_IDS/);
  assert.match(server, /configuredModelKey/);
  assert.match(server, /filter\(\(\[id, m\]\) => PUBLIC_MODEL_IDS\.has\(id\) && Boolean\(m\.apiKey/);
  assert.match(server, /Choose a valid coding stack template/);
  assert.match(server, /sendWorkflowEvent/);
  assert.match(server, /DEFAULT_TOKEN_ALLOCATION/);
  assert.match(server, /app\.get\('\/settings'/);
  assert.match(server, /app\.get\('\/c\/:id/);
  assert.match(server, /\['\/login\.html', '\/login'\]/);
  assert.match(server, /requestedPath\.toLowerCase\(\)\.endsWith\('\.html'\)/);
  assert.match(app, /eventName === 'workflow'/);
  assert.match(app, /validWorkflowStatuses/);
  assert.match(app, /preview-resize/);
  assert.match(app, /Live Preview/);
  assert.match(app, /tailwindcss/);
  assert.match(app, /current \+= data\.append \?/);
  assert.match(html, /sandbox="allow-scripts allow-modals allow-forms"/);
  assert.match(html, /id="coding-stack-select"/);
  assert.doesNotMatch(html, />Soon</);
  assert.doesNotMatch(app, /coming soon/i);
  assert.match(css, /#preview-panel/);
  assert.match(css, /cursor: col-resize/);
  assert.match(css, /#sidebar\.sidebar-hidden/);
  assert.match(css, /\.workflow-card/);
  const settings = await read('public/Account/Profile-Settings.html');
  assert.doesNotMatch(settings, /Coming soon/i);
  assert.match(settings, /withPort\('\/'\)/);
});


test('JSON-backed token allocation uses 10 million by default and preserves existing accounts', async () => {
  const source = await read('server.js');
  assert.match(source, /const DEFAULT_ALLOCATION = 10_000_000/);
  assert.match(source, /const ACCOUNT_TOKEN_ALLOCATION = Number\(process\.env\.DEFAULT_TOKEN_ALLOCATION\)/);
  assert.match(source, /function ensureTokenAccount\(userId\)/);
  assert.match(source, /store\.token_accounts\.find/);
  assert.match(source, /token_accounts: \[\]/);
  assert.match(source, /allocation: ACCOUNT_TOKEN_ALLOCATION/);
  assert.match(source, /async setAllocation/);
  assert.match(source, /async adjustAllocation/);
});


test('normal chat suppresses private action envelopes and propagates persistence failures', async () => {
  const server = await read('server.js');
  assert.match(server, /isActionEnvelopeCandidate\(rawContent\)/);
  assert.match(server, /publicAction\.answer/);
  assert.match(server, /responseProtocolHeld/);
  assert.match(server, /const write = saveQueue\.catch\(\(\) => \{\}\)/);
  assert.match(server, /createSerialQueue/);
  assert.match(server, /return withLedgerMutation\(async \(\) => \{/);
});
