import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
const parser = fs.readFileSync(new URL('../attachment-parser.js', import.meta.url), 'utf8');
const frontend = fs.readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('chat accepts multiple ordinary files in addition to images', () => {
  assert.match(html, /id="file-input" type="file" accept="\*\/\*" multiple/);
  assert.match(frontend, /MAX_ATTACHMENTS|state\.attachments\.length >= 10/);
  assert.match(frontend, /readFileAsDataUrl/);
  assert.match(server, /MAX_ATTACHMENTS = 10/);
  assert.match(server, /MAX_ATTACHMENT_BYTES = 8_000_000/);
  assert.match(server, /MAX_TOTAL_ATTACHMENT_BYTES = 24_000_000/);
  assert.match(server, /pendingWorkflow/);
  assert.match(server, /Melanjutkan pekerjaan dari langkah/);
});

test('attachment parser extracts source, documents, PDFs and ZIP text with bounds', () => {
  assert.match(parser, /TEXT_EXTENSIONS/);
  assert.match(parser, /application\/pdf/);
  assert.match(parser, /application\/zip/);
  assert.match(parser, /word\/document\.xml/);
  assert.match(parser, /MAX_ZIP_ENTRIES/);
  assert.match(parser, /MAX_ZIP_UNCOMPRESSED_TOTAL/);
  assert.match(parser, /MAX_ZIP_TEXT_TOTAL/);
});

test('ZIP contents are inspected in memory and cannot choose server extraction paths', () => {
  const zipFunction = parser.slice(parser.indexOf('export function extractZipEntries'), parser.indexOf('async function extractPdfText'));
  assert.match(zipFunction, /inflateRawSync/);
  assert.doesNotMatch(zipFunction, /writeFile|mkdir|extractAll|shell:\\s*true/);
});

test('workflow and AI Ask You controls are collapsible and preserve follow-up input', () => {
  assert.match(frontend, /aria-expanded', 'false'/);
  assert.match(frontend, /card\.classList\.(?:add\('is-collapsed'\)|toggle\('is-collapsed', expanded\))/);
  assert.match(frontend, /function appendAskYou/);
  assert.match(frontend, /AI ASK YOU/);
  assert.match(frontend, /Collapse/);
  assert.match(frontend, /code-block-viewport/);
  assert.match(frontend, /flow-thinking-list/);
  assert.match(frontend, /flow-note-label/);
  assert.match(frontend, /Terminal execution/);
  assert.match(frontend, /Lainnya — tulis jawaban sendiri/);
  assert.ok(frontend.includes('sendMessage({ text: String(answer).trim() });'));
});
