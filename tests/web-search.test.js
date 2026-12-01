import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebSearch } from '../web-search.js';

const response = (body, { status = 200 } = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => body,
});

test('Tavily search returns at most five concise results and caches for fifteen minutes', async () => {
  let clock = 1_000;
  let calls = 0;
  let requestBody;
  const search = createWebSearch({
    env: { TAVILY_API_KEY: 'test-tavily-key' },
    now: () => clock,
    fetchImpl: async (_url, options) => {
      calls += 1;
      requestBody = JSON.parse(options.body);
      return response({ results: Array.from({ length: 8 }, (_, i) => ({
        title: `Result ${i}`, url: `https://example.com/${i}`, content: 'A concise result.',
      })) });
    },
  });

  const first = await search.search('latest node news');
  assert.equal(first.provider, 'Tavily');
  assert.equal(first.results.length, 5);
  assert.equal(first.cached, false);
  assert.equal(requestBody.max_results, 5);
  const second = await search.search('LATEST NODE NEWS');
  assert.equal(second.cached, true);
  assert.equal(calls, 1);

  clock += 15 * 60 * 1000 + 1;
  await search.search('latest node news');
  assert.equal(calls, 2);
});

test('Brave Search is used when configured and returns normalized links', async () => {
  let calledUrl = '';
  let calledHeaders;
  const search = createWebSearch({
    env: { BRAVE_SEARCH_API_KEY: 'brave-test-key' },
    fetchImpl: async (url, options) => {
      calledUrl = String(url);
      calledHeaders = options.headers;
      return response({ web: { results: [
        { title: 'Brave result', url: 'https://example.org/page', description: 'Summary text' },
      ] } });
    },
  });
  const result = await search.search('external fact');
  assert.equal(result.provider, 'Brave Search');
  assert.match(calledUrl, /api\.search\.brave\.com/);
  assert.equal(calledHeaders['X-Subscription-Token'], 'brave-test-key');
  assert.deepEqual(result.results[0], {
    title: 'Brave result', url: 'https://example.org/page', snippet: 'Summary text', source: 'Brave Search',
  });
});

test('DuckDuckGo Lite is the no-key fallback and parses up to five results', async () => {
  let calledUrl = '';
  const html = '<table>' + Array.from({ length: 7 }, (_, i) =>
    `<tr class="result"><td><a class="result-link" href="https://example.com/${i}">Title ${i} &amp; more</a></td><td class="result-snippet">Snippet ${i} &amp; detail</td></tr>`
  ).join('') + '</table>';
  const search = createWebSearch({
    env: {},
    fetchImpl: async (url) => { calledUrl = String(url); return response(html); },
  });
  const result = await search.search('free web search');
  assert.equal(result.provider, 'DuckDuckGo');
  assert.equal(result.results.length, 5);
  assert.match(calledUrl, /^https:\/\/lite\.duckduckgo\.com\/lite\//);
  assert.equal(result.results[0].title, 'Title 0 & more');
  assert.equal(result.results[0].snippet, 'Snippet 0 & detail');
});

test('provider errors fall back to DuckDuckGo without exposing API keys', async () => {
  const requests = [];
  const search = createWebSearch({
    env: { TAVILY_API_KEY: 'secret-key' },
    fetchImpl: async (url, options) => {
      requests.push({ url: String(url), body: options.body || '' });
      if (String(url).includes('tavily')) return response({}, { status: 503 });
      return response('<tr class="result"><a class="result-link" href="https://example.net">Example</a><span class="result-snippet">Safe</span></tr>');
    },
  });
  const result = await search.search('fallback query');
  assert.equal(result.provider, 'DuckDuckGo');
  assert.equal(requests.length, 2);
  assert.match(requests[0].body, /secret-key/);
  assert.doesNotMatch(JSON.stringify(result), /secret-key/);
});

test('blank queries are rejected before making requests', async () => {
  let calls = 0;
  const search = createWebSearch({ fetchImpl: async () => { calls += 1; return response({}); } });
  await assert.rejects(search.search('   '), /query is required/i);
  assert.equal(calls, 0);
});
