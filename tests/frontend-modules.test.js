import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const moduleNames = ['00-api-auth.js', '01-app-state.js', '02-shared-ui.js', '03-preview-panel.js', '04-preview-document.js', '05-preview-code-controls.js', '06-chat-view.js', '07-workflow-card.js', '08-workflow-events.js', '09-ask-you.js', '10-assistant-renderer.js', '11-message-errors.js', '12-chat-stream.js', '13-send-message.js', '14-composer-model.js', '15-attachments.js', '16-conversation-history.js', '17-navigation-sidebar.js', '18-workspace-init.js'];

test('app.js is a lightweight ES-module entry point', async () => {
  const app = await read('public/js/app.js');
  const info = await stat(new URL('../public/js/app.js', import.meta.url));
  assert.ok(info.size < 5_000, `app.js should remain a thin loader, got ${info.size} bytes`);
  assert.match(app, /from '\.\/core\/build-version\.js'/);
  assert.match(app, /from '\.\/core\/module-loader\.js'/);
  for (const name of moduleNames) assert.ok(app.includes(name), `missing module from manifest: ${name}`);
});

test('HTML loads app.js as an ES module without a manually maintained version string', async () => {
  const html = await read('public/index.html');
  assert.match(html, /<script type="module" src="\/js\/app\.js"><\/script>/);
  assert.doesNotMatch(html, /app\.js\?v=/);
});

test('loader loads feature chunks sequentially and adds a build query parameter', async () => {
  const loader = await read('public/js/core/module-loader.js');
  assert.match(loader, /for \(const modulePath of modulePaths\)/);
  assert.match(loader, /url\.searchParams\.set\('v', String\(version\)\)/);
  assert.match(loader, /await new Promise/);
});

test('server build-version endpoint is uncached and scans frontend source directories', async () => {
  const server = await read('server.js');
  assert.match(server, /app\.get\('\/api\/build-version'/);
  assert.match(server, /no-store, max-age=0/);
  assert.match(server, /latestFrontendMtime\(path\.join\(PUBLIC_DIR, 'js'\)\)/);
  assert.match(server, /latestFrontendMtime\(path\.join\(PUBLIC_DIR, 'css'\)\)/);
  assert.match(server, /no-cache, must-revalidate/);
});
