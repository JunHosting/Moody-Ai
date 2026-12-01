import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/js/app.js'), 'utf8');
const functionBody = (name) => {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} missing`);
  const next = source.indexOf('\nfunction ', start + 1);
  return source.slice(start, next < 0 ? source.length : next);
};

test('preview builder recognizes HTML and related frontend code blocks', () => {
  const body = functionBody('buildPreviewDocument');
  assert.match(body, /block\.language === 'html' \|\| block\.language === 'htm'/);
  assert.match(source, /var PREVIEW_LANGUAGES = new Set\(/);
});

test('unsupported code-only requests return no preview document', () => {
  assert.match(functionBody('buildPreviewDocument'), /if \(!blocks\.length\) return null/);
});

test('preview builder wraps HTML fragments in a document shell', () => {
  assert.match(functionBody('buildPreviewDocument'), /<!doctype html><html><head><\/head><body>/i);
});

test('preview builder combines separate CSS and JavaScript blocks', () => {
  const body = functionBody('buildPreviewDocument');
  assert.match(body, /css && !hasInlineCss/);
  assert.match(body, /if \(!hasInlineJs\) jsBlocks\.forEach/);
});

test('preview builder escapes script and style closing tags', () => {
  assert.match(functionBody('escapeScriptContent'), /replace\([\s\S]*script/);
  assert.match(functionBody('escapeStyleContent'), /replace\([\s\S]*style/);
});

test('live preview is opened on explicit click rather than automatically', () => {
  assert.match(functionBody('addPreviewButton'), /openLivePreview\(/);
  assert.match(functionBody('schedulePreviewUpdate'), /renderPreview\(markdown, title\)/);
  assert.doesNotMatch(functionBody('schedulePreviewUpdate'), /setPreviewOpen\(true\)/);
});
