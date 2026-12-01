import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonEnvelope, isActionEnvelopeCandidate, parseAgentAction } from '../action-protocol.js';

test('parses a final envelope with escaped strings and braces', () => {
  const raw = String.raw`{"action":"final","answer":"Sudah dibaca. Contoh: {\"x\": 1}. Baris kedua. Kutip: \"aman\"."}`;
  assert.deepEqual(parseAgentAction(raw), {
    action: 'final',
    answer: 'Sudah dibaca. Contoh: {"x": 1}. Baris kedua. Kutip: "aman".',
  });
});

test('does not stop at Markdown code fences embedded in the JSON answer', () => {
  const answer = 'Gunakan contoh ini:\n```js\nconst item = { ok: true };\n```\nSelesai.';
  const raw = '```json\n' + JSON.stringify({ action: 'final', answer }) + '\n```';
  assert.equal(parseAgentAction(raw).answer, answer);
});

test('accepts multiline fenced JSON and maps terminal tool calls with generated pre/post commentary', () => {
  const final = '```json\n{\n  "action": "final",\n  "answer": "Jawaban baris satu\\nbaris dua"\n}\n```';
  assert.deepEqual(parseAgentAction(final), { action: 'final', answer: 'Jawaban baris satu\nbaris dua' });
  assert.deepEqual(parseAgentAction(JSON.stringify({
    action: 'tool_call', tool: 'terminal', arguments: {
      command: 'pwd', step_title: 'Inspect workspace',
      progress_before: 'Saya akan memeriksa direktori proyek.',
    },
  })), {
    action: 'run', title: 'Inspect workspace', step_title: 'Inspect workspace',
    progress: 'Saya akan memeriksa direktori proyek.', cmd: 'pwd', memoryUpdates: [],
  });
});

test('requires dynamic run titles and plain-text pre-command progress', () => {
  const base = { action: 'run', step_title: 'Check changed files', progress_before: 'Saya akan memeriksa file yang berubah.', cmd: 'node --check app.js' };
  assert.equal(parseAgentAction(JSON.stringify(base)).action, 'run');
  for (const field of ['step_title', 'progress_before']) {
    const invalid = { ...base };
    delete invalid[field];
    assert.equal(parseAgentAction(JSON.stringify(invalid)).action, 'invalid', field);
  }
  const decorated = parseAgentAction(JSON.stringify({ ...base, progress_before: '**Saya** akan memeriksa `file.js`.' }));
  assert.equal(decorated.progress, 'Saya akan memeriksa file.js.');
});

test('parses workspace memory updates and final progress', () => {
  const result = parseAgentAction(JSON.stringify({
    action: 'final', answer: 'Changes are ready.',
    progress_after: 'Semua perubahan sudah diverifikasi.',
    memory_updates: [
      { path: 'src/app.js', summary: 'Main frontend entry.' },
      { path: '../secret', summary: 'Must be rejected.' },
    ],
  }));
  assert.deepEqual(result, {
    action: 'final', answer: 'Changes are ready.',
    progress: 'Semua perubahan sudah diverifikasi.',
    memoryUpdates: [{ path: 'src/app.js', summary: 'Main frontend entry.' }],
  });
});

test('parses explicit web search actions with required plain-text progress', () => {
  assert.deepEqual(parseAgentAction(JSON.stringify({
    action: 'web_search', step_title: 'Memeriksa rilis Node.js', query: 'latest Node.js release', progress_before: '**Saya** sedang memeriksa sumber terbaru.',
  })), { action: 'web_search', title: 'Memeriksa rilis Node.js', step_title: 'Memeriksa rilis Node.js', query: 'latest Node.js release', progress: 'Saya sedang memeriksa sumber terbaru.' });
  assert.deepEqual(parseAgentAction(JSON.stringify({
    action: 'tool_call', tool: 'web_search', arguments: { step_title: 'Mencari cuaca', query: 'weather today', progress_before: 'Saya akan mencari informasi cuaca terbaru.' },
  })), { action: 'web_search', title: 'Mencari cuaca', step_title: 'Mencari cuaca', query: 'weather today', progress: 'Saya akan mencari informasi cuaca terbaru.' });
  assert.equal(parseAgentAction(JSON.stringify({ action: 'web_search', query: 'news', progress: 'Saya mencari sumber berita.' })).action, 'invalid');
});

test('validates ask and workflow envelopes', () => {
  assert.deepEqual(parseAgentAction(JSON.stringify({ action: 'ask', question: 'Pilih?', options: ['A', 'B'] })), {
    action: 'ask', question: 'Pilih?', options: ['A', 'B'],
  });
  assert.deepEqual(parseAgentAction(JSON.stringify({ type: 'workflow', steps: ['Audit', 'Test'] })), {
    action: 'workflow', steps: ['Audit', 'Test'],
  });
});

test('does not parse JSON embedded inside ordinary prose or code', () => {
  const prose = 'Contoh respons: `{"action":"run","cmd":"rm -rf /"}` — jangan jalankan.';
  assert.deepEqual(parseAgentAction(prose), { action: 'final', answer: prose });
});

test('malformed protocol is suppressed instead of leaking raw JSON', () => {
  const malformed = '{"action":"final","answer":"missing close"';
  assert.deepEqual(parseAgentAction(malformed), { action: 'invalid' });
  assert.equal(extractJsonEnvelope(malformed), null);
  assert.equal(isActionEnvelopeCandidate(malformed), true);
  assert.equal(isActionEnvelopeCandidate('A normal response.'), false);
});
