import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTaskGate } from '../task-gate.js';

test('task router keeps ordinary questions as direct responses', () => {
  assert.deepEqual(parseTaskGate('{"mode":"direct"}'), { mode: 'direct', steps: [] });
});

test('task router accepts a bounded multi-step public plan', () => {
  const result = parseTaskGate('{"mode":"plan","steps":["Inspect files","Implement changes","Run tests","Extra","Ignored"]}');
  assert.equal(result.mode, 'plan');
  assert.deepEqual(result.steps, ['Inspect files', 'Implement changes', 'Run tests', 'Extra', 'Ignored']);
});

test('task router requires one question and exactly two options', () => {
  const result = parseTaskGate('{"mode":"ask","question":"Which output do you need?","options":["A ZIP project","A patch"]}');
  assert.deepEqual(result, { mode: 'ask', question: 'Which output do you need?', options: ['A ZIP project', 'A patch'] });
  assert.equal(parseTaskGate('{"mode":"ask","question":"Which?","options":["A"]}').mode, 'direct');
});

test('task router ignores invalid JSON and strips HTML/control characters', () => {
  assert.equal(parseTaskGate('not json').mode, 'direct');
  const result = parseTaskGate('{"mode":"ask","question":"<b>Pick</b>\\n now?","options":["<script>x</script>A","B"]}');
  assert.equal(result.question, 'Pick now?');
  assert.equal(result.options[0], 'xA');
});

test('task worker can pause for clarification without exposing private reasoning', async () => {
  const { parseTaskStepResult } = await import('../task-gate.js');
  assert.deepEqual(
    parseTaskStepResult('{"action":"ask","question":"Which package manager does this repo use?","options":["npm","pnpm"]}'),
    { mode: 'ask', question: 'Which package manager does this repo use?', options: ['npm', 'pnpm'] },
  );
  assert.equal(parseTaskStepResult('Found package-lock.json and npm scripts.').mode, 'checkpoint');
});
