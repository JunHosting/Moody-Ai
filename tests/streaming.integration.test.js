import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import path from 'node:path';
import os from 'node:os';
import jwt from 'jsonwebtoken';

const root = new URL('../', import.meta.url).pathname;
const DATA_DIR = path.join(os.tmpdir(), `moody-ai-integration-${process.pid}`);
const DB_FILE = path.join(DATA_DIR, 'moody.json');
let upstream, app, cookie;

async function waitFor(url, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await delay(100);
  }
  throw new Error('Service did not start: ' + url);
}
function responseCookies(response) {
  const headers = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') || ''];
  return headers.map((value) => value.split(';')[0]).filter(Boolean).join('; ');
}
function cookieValue(cookieHeader, name) {
  const entry = String(cookieHeader || '').split(/;\s*/).find((part) => part.startsWith(name + '='));
  return entry ? entry.slice(name.length + 1) : '';
}
function withAccess(cookieHeader, token) {
  const refresh = cookieValue(cookieHeader, 'moody_refresh');
  return `moody_token=${token}; moody_refresh=${refresh}`;
}
async function login(email) {
  const r = await fetch('http://127.0.0.1:3210/api/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'integration-password' }),
  });
  assert.equal(r.status, 200);
  return responseCookies(r);
}
async function refresh(cookieHeader, body = {}) {
  return fetch('http://127.0.0.1:3210/api/auth/refresh', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: cookieHeader },
    body: JSON.stringify(body),
  });
}
async function readStore() {
  return JSON.parse(await readFile(DB_FILE, 'utf8'));
}
async function updateStore(mutator) {
  const store = await readStore();
  mutator(store);
  await writeFile(DB_FILE, JSON.stringify(store, null, 2), 'utf8');
}
function startApp() {
  return spawn(process.execPath, ['index.js'], {
    cwd: root, stdio: 'ignore',
    env: {
      ...process.env, PORT: '3210', DATA_DIR,
      JWT_SECRET: 'test-jwt-secret',
      UPSTREAM_BASE_URL: 'http://127.0.0.1:4001/v1',
      UPSTREAM_API_KEY: 'test-upstream-key',
      XEMZZ_API_KEY: '',
      SSO_JWT_SECRET: 'integration-sso-secret',
      NODE_ENV: 'test', RATE_LIMIT_MAX: '100',
    },
  });
}
async function stopApp() {
  if (!app || app.exitCode !== null) return;
  const child = app;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  await exited;
  app = null;
}
async function restartApp() {
  await stopApp();
  app = startApp();
  await waitFor('http://127.0.0.1:3210/api/health');
}
async function chat(text, options = {}) {
  const headers = {
    'content-type': 'application/json',
    'accept': 'text/event-stream',
    'idempotency-key': options.key || crypto.randomUUID(),
    cookie: options.cookie || cookie,
  };
  return fetch('http://127.0.0.1:3210/api/chat', {
    method: 'POST', headers,
    body: JSON.stringify({
      message: text, model: options.model || 'moody-ai-pro',
      conversationId: options.conversationId || null,
      retryOf: options.retryOf || null,
      regenerateOf: options.regenerateOf || null,
      editOf: options.editOf || null,
    }),
    signal: options.signal,
  });
}
async function readSse(response, untilFirst = false) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let data = '';
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    data += decoder.decode(part.value, { stream: true });
    if (untilFirst && data.includes('event: delta')) return { data, reader };
  }
  return { data, reader };
}
function eventJson(stream, event) {
  for (const block of stream.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    if (lines.some((line) => line === 'event: ' + event)) {
      const line = lines.find((item) => item.startsWith('data:'));
      if (line) return JSON.parse(line.slice(5).trim());
    }
  }
  return null;
}

before(async () => {
  await rm(DATA_DIR, { recursive: true, force: true });
  upstream = spawn(process.execPath, ['tests/mock-upstream.js'], { cwd: root, stdio: 'ignore' });
  app = startApp();
  await waitFor('http://127.0.0.1:3210/api/health');
  cookie = await login('tester@example.test');
});
after(async () => {
  await stopApp();
  if (upstream && upstream.exitCode === null) upstream.kill('SIGTERM');
  await rm(DATA_DIR, { recursive: true, force: true });
});

test('local access JWT is accepted while it is valid and refresh cookies are HttpOnly', async () => {
  const response = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie } });
  assert.equal(response.status, 200);
  const loginCookies = response.headers.getSetCookie();
  assert.ok(loginCookies.some((item) => /moody_token=.*HttpOnly/.test(item) && /SameSite=Lax/.test(item)));
  assert.ok(loginCookies.some((item) => /moody_refresh=.*HttpOnly/.test(item) && /SameSite=Lax/.test(item)));
  const refreshToken = cookieValue(cookie, 'moody_refresh');
  assert.equal(refreshToken.length, 64);
  const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
  const sessions = (await readStore()).auth_sessions.filter((item) => item.token_hash === tokenHash);
  assert.equal(sessions.length, 1);
  assert.notEqual(sessions[0].token_hash, refreshToken);
});

test('a still-valid pre-upgrade local JWT is exchanged into a refresh session', async () => {
  const me = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie } }).then((r) => r.json());
  const legacyToken = jwt.sign({ sub: me.user.id, email: me.user.email, name: me.user.name }, 'test-jwt-secret', { expiresIn: '6d' });
  const response = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: 'moody_token=' + legacyToken } });
  assert.equal(response.status, 200);
  const migrated = responseCookies(response);
  assert.ok(cookieValue(migrated, 'moody_refresh'));
  assert.equal((await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: migrated } })).status, 200);
});

test('expired access JWT is exchanged for a new access/refresh pair', async () => {
  const me = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie } }).then((r) => r.json());
  const expired = jwt.sign({ sub: me.user.id, token_use: 'access', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-jwt-secret');
  const stalePair = withAccess(cookie, expired);
  const response = await refresh(stalePair);
  assert.equal(response.status, 200);
  const rotatedCookies = responseCookies(response);
  cookie = rotatedCookies;
  assert.ok(cookieValue(rotatedCookies, 'moody_token'));
  assert.ok(cookieValue(rotatedCookies, 'moody_refresh'));
  const restored = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: rotatedCookies } });
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).user.id, me.user.id);
});

test('expired refresh token is rejected and its session family is revoked', async () => {
  const userCookie = await login('refresh-expired@example.test');
  const raw = cookieValue(userCookie, 'moody_refresh');
  const tokenHash = createHash('sha256').update(raw).digest('hex');
  await updateStore((store) => {
    const session = store.auth_sessions.find((item) => item.token_hash === tokenHash);
    assert.ok(session, 'refresh session exists before it is expired');
    session.expires_at = Date.now() - 1;
  });
  await restartApp();
  const response = await refresh(userCookie);
  assert.equal(response.status, 401);
  const row = (await readStore()).auth_sessions.find((item) => item.token_hash === tokenHash);
  assert.ok(row.revoked_at);
});

test('invalid refresh token is rejected', async () => {
  const response = await refresh('moody_refresh=' + 'z'.repeat(64));
  assert.equal(response.status, 401);
});

test('refresh token reuse revokes the whole session family', async () => {
  const userCookie = await login('refresh-reuse@example.test');
  const oldToken = cookieValue(userCookie, 'moody_refresh');
  const first = await refresh(userCookie);
  assert.equal(first.status, 200);
  const rotated = responseCookies(first);
  const reuse = await refresh(userCookie);
  assert.equal(reuse.status, 401);
  const newToken = cookieValue(rotated, 'moody_refresh');
  const afterReuse = await refresh(rotated);
  assert.equal(afterReuse.status, 401);
  const oldHash = createHash('sha256').update(oldToken).digest('hex');
  const row = (await readStore()).auth_sessions.find((item) => item.token_hash === oldHash);
  assert.ok(row.revoked_at);
  assert.ok(row.replaced_by);
  assert.ok(newToken);
});

test('logout revokes refresh session and clears the local auth cookies', async () => {
  const userCookie = await login('logout-refresh@example.test');
  const response = await fetch('http://127.0.0.1:3210/api/logout', { method: 'POST', headers: { cookie: userCookie } });
  assert.equal(response.status, 200);
  const accessOnly = 'moody_token=' + cookieValue(userCookie, 'moody_token');
  assert.equal((await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: accessOnly } })).status, 401);
  const raw = cookieValue(userCookie, 'moody_refresh');
  const tokenHash = createHash('sha256').update(raw).digest('hex');
  const row = (await readStore()).auth_sessions.find((item) => item.token_hash === tokenHash);
  assert.ok(row.revoked_at);
  assert.equal((await refresh(userCookie)).status, 401);
});

test('refresh is bound to the database session owner, not a frontend-supplied user ID', async () => {
  const firstCookie = await login('session-owner@example.test');
  const otherCookie = await login('session-other@example.test');
  const other = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: otherCookie } }).then((r) => r.json());
  const rotatedResponse = await refresh(firstCookie, { user_id: other.user.id });
  assert.equal(rotatedResponse.status, 200);
  const ownerCookie = responseCookies(rotatedResponse);
  const owner = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: ownerCookie } }).then((r) => r.json());
  assert.notEqual(owner.user.id, other.user.id);
});

test('expired access on a conversation reload is refreshed before serving /c/:uuid', async () => {
  const response = await chat('conversation route keeps working');
  const { data } = await readSse(response);
  const done = eventJson(data, 'done');
  const me = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie } }).then((r) => r.json());
  const expired = jwt.sign({ sub: me.user.id, token_use: 'access', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-jwt-secret');
  const page = await fetch('http://127.0.0.1:3210/c/' + done.conversationId, { headers: { cookie: withAccess(cookie, expired) }, redirect: 'manual' });
  assert.equal(page.status, 200);
  const renewed = responseCookies(page);
  cookie = renewed;
  const conversation = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie: renewed } });
  assert.equal(conversation.status, 200);
});

test('chat retry after access expiry with the same idempotency key stores only one user turn', async () => {
  const me = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie } }).then((r) => r.json());
  const expired = jwt.sign({ sub: me.user.id, token_use: 'access', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-jwt-secret');
  const stalePair = withAccess(cookie, expired);
  const key = crypto.randomUUID();
  const first = await chat('auth retry does not duplicate', { key, cookie: stalePair });
  assert.equal(first.status, 401);
  const refreshed = await refresh(stalePair);
  assert.equal(refreshed.status, 200);
  const activeCookie = responseCookies(refreshed);
  cookie = activeCookie;
  const second = await chat('auth retry does not duplicate', { key, cookie: activeCookie });
  assert.equal(second.status, 200);
  const { data } = await readSse(second);
  const done = eventJson(data, 'done');
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie: activeCookie } }).then((r) => r.json());
  assert.equal(loaded.messages.filter((message) => message.role === 'user' && message.content === 'auth retry does not duplicate').length, 1);
});

test('external SSO uses its dedicated verifier and never the local JWT secret', async () => {
  const wrongKeyToken = jwt.sign({ email: 'fake-sso@example.test' }, 'test-jwt-secret', { expiresIn: '5m' });
  const rejected = await fetch('http://127.0.0.1:3210/api/auth/sso?token=' + encodeURIComponent(wrongKeyToken), { redirect: 'manual' });
  assert.equal(rejected.status, 401);
  const validToken = jwt.sign({ email: 'trusted-sso@example.test', name: 'Trusted SSO' }, 'integration-sso-secret', { expiresIn: '5m' });
  const accepted = await fetch('http://127.0.0.1:3210/api/auth/sso?token=' + encodeURIComponent(validToken), { redirect: 'manual' });
  assert.equal(accepted.status, 302);
  const ssoCookie = responseCookies(accepted);
  const me = await fetch('http://127.0.0.1:3210/api/me', { headers: { cookie: ssoCookie } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.email, 'trusted-sso@example.test');
});

test('complex task emits a real multi-step workflow and synthesizes a final answer', async () => {
  const response = await chat('task-plan');
  assert.equal(response.status, 200);
  const { data } = await readSse(response);
  const done = eventJson(data, 'done');
  const workflowEvents = data.split(/\r?\n\r?\n/).filter((block) => block.includes('event: workflow'));
  assert.ok(done);
  assert.ok(workflowEvents.length >= 3, 'workflow plan, step progress, and completion are streamed');
  assert.equal(done.reply.workflowSteps.length, 3);
  assert.equal(done.reply.workflowCompleted, true);
  assert.match(done.reply.content, /mock answer/);
});

test('AI Ask You pauses a task and resumes its saved step after the user answers', async () => {
  const first = await chat('task-mid-ask');
  const firstStream = await readSse(first);
  const paused = eventJson(firstStream.data, 'done');
  assert.equal(paused.status, 'awaiting_user');
  assert.ok(paused.reply.ask);
  assert.equal(paused.reply.ask.options.length, 2);
  assert.equal(paused.reply.workflowProgressIndex, 0);
  assert.equal(paused.reply.workflowCompleted, false);

  const resumed = await chat('Use React', { conversationId: paused.conversationId });
  const resumedStream = await readSse(resumed);
  const finished = eventJson(resumedStream.data, 'done');
  assert.ok(finished);
  assert.equal(finished.reply.workflowCompleted, true);
  assert.match(finished.reply.content, /mock answer/);

  const history = await fetch('http://127.0.0.1:3210/api/conversation/' + paused.conversationId, { headers: { cookie } }).then((r) => r.json());
  const askMessage = history.messages.find((item) => item.ask);
  assert.equal(askMessage.ask.resolved, true);
  assert.ok(history.messages.some((item) => item.role === 'user' && item.content === 'task-mid-ask'));
  assert.ok(history.messages.some((item) => item.role === 'user' && item.content === 'Use React'));
});

test('delayed first chunk arrives and is readable before generation completes', async () => {
  const started = Date.now();
  const response = await chat('delayed');
  assert.equal(response.status, 200);
  const first = await readSse(response, true);
  assert.match(first.data, /event: delta/);
  assert.ok(Date.now() - started >= 350);
  assert.ok(Date.now() - started < 1400);
  assert.ok(!first.data.includes('event: done'));
  await first.reader.cancel();
});


test('second delayed chunk follows the first chunk and precedes completion', async () => {
  const started = Date.now();
  const r = await chat('delayed-two-chunks');
  const { data } = await readSse(r);
  const elapsed = Date.now() - started;
  assert.ok((data.match(/event: delta/g) || []).length >= 2);
  assert.match(data, /event: done/);
  assert.ok(elapsed >= 1450);
});

test('long output streams to completion without synthetic workflow events', async () => {
  const r = await chat('long-answer');
  const { data } = await readSse(r);
  assert.ok((data.match(/event: delta/g) || []).length >= 1);
  assert.match(data, /event: done/);
  assert.doesNotMatch(data, /event: workflow/);
});

test('long code block is delivered without truncating the streamed payload', async () => {
  const r = await chat('long-code-block');
  const { data } = await readSse(r);
  assert.match(data, /const item0 = 0;/);
  assert.match(data, /const item199 = 199;/);
  assert.match(data, /event: done/);
});

test('markdown chunks and split code fences are preserved as stream text', async () => {
  for (const prompt of ['markdown-split', 'fence-split']) {
    const r = await chat(prompt);
    const { data } = await readSse(r);
    assert.match(data, /event: done/);
    assert.match(data, /event: delta/);
  }
});

test('provider error before the first answer chunk is reported as a failed streamed turn', async () => {
  const r = await chat('pre-error');
  assert.equal(r.status, 200);
  const { data } = await readSse(r);
  const meta = eventJson(data, 'meta');
  assert.ok(meta && meta.conversationId);
  assert.match(data, /event: error/);
  const history = await fetch('http://127.0.0.1:3210/api/conversation/' + meta.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.ok(history.messages.some((m) => m.role === 'assistant' && m.status === 'failed'));
});

test('retryable mid-stream provider failure resumes through the relay pool', async () => {
  const r = await chat('mid-error');
  const { data } = await readSse(r);
  const done = eventJson(data, 'done');
  assert.ok(done);
  assert.match(data, /event: workflow/);
  assert.match(data, /event: delta/);
  assert.doesNotMatch(data, /event: error/);
  assert.equal(done.fallbackUsed, true);
  assert.match(done.reply.content, /partial text/);
  assert.match(done.reply.content, /mock answer/);
  const history = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.ok(history.messages.some((m) => m.role === 'assistant' && m.status === 'completed'));
});

test('fallback model is disclosed in completion metadata', async () => {
  const r = await chat('fallback-case');
  const { data } = await readSse(r);
  const done = eventJson(data, 'done');
  assert.equal(done.fallbackUsed, true);
  assert.equal(done.actualModel, 'moody-ai');
});

test('idempotency key rejects a duplicate request', async () => {
  const key = crypto.randomUUID();
  const first = await chat('deduplicate me', { key });
  assert.equal(first.status, 200);
  await readSse(first);
  const second = await chat('deduplicate me', { key });
  assert.equal(second.status, 409);
});

test('conversation can be reloaded with persisted completed messages', async () => {
  const r = await chat('persistence reload');
  const { data } = await readSse(r);
  const done = eventJson(data, 'done');
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie } });
  assert.equal(loaded.status, 200);
  const body = await loaded.json();
  assert.ok(body.messages.some((m) => m.role === 'user' && m.content === 'persistence reload'));
  assert.ok(body.messages.some((m) => m.role === 'assistant' && m.status === 'completed'));
});

test('another user cannot read a conversation UUID', async () => {
  const r = await chat('private conversation');
  const { data } = await readSse(r);
  const done = eventJson(data, 'done');
  const otherCookie = await login('other@example.test');
  const read = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie: otherCookie } });
  assert.equal(read.status, 404);
});

test('retry reuses original user message without duplicating it', async () => {
  const failed = await chat('mid-error-stream');
  const { data } = await readSse(failed);
  const meta = eventJson(data, 'meta');
  const err = eventJson(data, 'error');
  assert.ok(meta && err);
  const retry = await chat('mid-error-stream', { conversationId: meta.conversationId, retryOf: meta.userMessageId });
  const { data: retryData } = await readSse(retry);
  const retryDone = eventJson(retryData, 'done');
  assert.ok(retryDone);
  assert.equal(retryDone.usage.unit, 'tokens');
  assert.ok(retryDone.usage.used > 0, 'completed retry must be charged tokens');
  assert.equal(retryDone.usage.limit, 10_000_000);
  assert.equal(retryDone.usage.reserved, 0, 'no hold may remain after the request finishes');
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + meta.conversationId, { headers: { cookie } });
  const body = await loaded.json();
  assert.equal(body.messages.filter((m) => m.role === 'user' && m.content === 'mid-error-stream').length, 1);
});

test('regenerate creates a new answer without adding a user message', async () => {
  const first = await chat('regenerate this');
  const { data } = await readSse(first);
  const done = eventJson(data, 'done');
  const next = await chat('regenerate', { conversationId: done.conversationId, regenerateOf: done.reply.id });
  const { data: nextData } = await readSse(next);
  const regenerated = eventJson(nextData, 'done');
  assert.ok(regenerated);
  assert.ok(regenerated.usage.used > done.usage.used, 'regeneration consumes additional tokens');
  assert.equal(regenerated.usage.reserved, 0);
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie } });
  const body = await loaded.json();
  assert.equal(body.messages.filter((m) => m.role === 'user' && m.content === 'regenerate this').length, 1);
  assert.equal(body.messages.filter((m) => m.role === 'assistant' && m.status === 'completed').length, 2);
});

test('edit creates a new branch while preserving the original user message', async () => {
  const first = await chat('original prompt');
  const { data } = await readSse(first);
  const done = eventJson(data, 'done');
  const originalUser = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie } }).then((r) => r.json());
  const user = originalUser.messages.find((m) => m.role === 'user');
  const edited = await fetch('http://127.0.0.1:3210/api/chat', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json', accept: 'text/event-stream', 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify({ message: 'edited prompt', model: 'moody-ai-pro', conversationId: done.conversationId, editOf: user.id }),
  });
  const { data: editedData } = await readSse(edited);
  const editDone = eventJson(editedData, 'done');
  assert.ok(editDone);
  assert.ok(editDone.usage.used > done.usage.used, 'edit consumes additional tokens');
  assert.equal(editDone.usage.reserved, 0);
  const reloaded = await fetch('http://127.0.0.1:3210/api/conversation/' + done.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.ok(reloaded.messages.some((m) => m.content === 'original prompt'));
  assert.ok(reloaded.messages.some((m) => m.content === 'edited prompt'));
});

test('client abort stops the generation and leaves a cancelled status', async () => {
  const controller = new AbortController();
  const response = await chat('delayed', { signal: controller.signal });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  while (!accumulated.includes('event: delta')) {
    const part = await reader.read();
    accumulated += decoder.decode(part.value || new Uint8Array());
  }
  const meta = eventJson(accumulated, 'meta');
  controller.abort();
  try { await reader.cancel(); } catch {}
  await delay(250);
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + meta.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.ok(loaded.messages.some((m) => m.role === 'assistant' && m.status === 'cancelled'));
});

test('reader disconnect cancels the upstream generation', async () => {
  const response = await chat('delayed-disconnect');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  while (!accumulated.includes('event: meta')) {
    const part = await reader.read();
    accumulated += decoder.decode(part.value || new Uint8Array());
  }
  const meta = eventJson(accumulated, 'meta');
  await reader.cancel();
  await delay(250);
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + meta.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.ok(loaded.messages.some((m) => m.role === 'assistant' && m.status === 'cancelled'));
});

test('retry after a partial failure keeps one user turn', async () => {
  const failed = await chat('mid-error-retry');
  const { data } = await readSse(failed);
  const meta = eventJson(data, 'meta');
  assert.ok(eventJson(data, 'error'));
  const retry = await chat('mid-error-retry', { conversationId: meta.conversationId, retryOf: meta.userMessageId });
  const { data: retryData } = await readSse(retry);
  assert.ok(eventJson(retryData, 'done'));
  const loaded = await fetch('http://127.0.0.1:3210/api/conversation/' + meta.conversationId, { headers: { cookie } }).then((r) => r.json());
  assert.equal(loaded.messages.filter((m) => m.role === 'user' && m.content === 'mid-error-retry').length, 1);
});
