import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_RESULTS = 5;
const MAX_QUERY_CHARS = 400;

function parseEnvText(source) {
  const output = {};
  for (const line of String(source || '').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '');
    }
    output[match[1]] = value;
  }
  return output;
}

async function loadLocalEnv(envFile = path.join(MODULE_DIR, '.env')) {
  try { return parseEnvText(await fs.readFile(envFile, 'utf8')); } catch { return {}; }
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x([\da-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)));
}

function stripTags(value) {
  return decodeHtml(String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
}

function parseDuckDuckGo(html) {
  const results = [];
  const rows = String(html || '').match(/<tr[^>]*class=["'][^"']*result[^"']*["'][\s\S]*?<\/tr>/gi) || [];
  for (const row of rows) {
    const link = row.match(/<a[^>]*class=["'][^"']*result-link[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i)
      || row.match(/<a[^>]*href=["']([^"']+)["'][^>]*class=["'][^"']*result-link[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    let url = decodeHtml(link[1]);
    try {
      const parsed = new URL(url, 'https://lite.duckduckgo.com');
      const redirected = parsed.searchParams.get('uddg');
      url = redirected || parsed.toString();
    } catch { continue; }
    if (!/^https?:\/\//i.test(url)) continue;
    const snippetMatch = row.match(/class=["'][^"']*result-snippet[^"']*["'][^>]*>([\s\S]*?)<\//i);
    const title = stripTags(link[2]);
    const snippet = snippetMatch ? stripTags(snippetMatch[1]) : '';
    if (title && url) results.push({ title: title.slice(0, 180), url, snippet: snippet.slice(0, 360) });
    if (results.length >= MAX_RESULTS) break;
  }
  return results;
}

function normalizeResult(item, source) {
  const url = String(item?.url || item?.link || '').trim();
  if (!/^https?:\/\//i.test(url)) return null;
  return {
    title: String(item?.title || 'Untitled result').replace(/\s+/g, ' ').slice(0, 180),
    url,
    snippet: String(item?.content || item?.description || item?.snippet || '').replace(/\s+/g, ' ').slice(0, 360),
    source,
  };
}

export function createWebSearch({ fetchImpl = globalThis.fetch, env = process.env, envFile, now = Date.now } = {}) {
  const cache = new Map();
  let localEnvPromise;

  async function getKeys() {
    if (!localEnvPromise) localEnvPromise = loadLocalEnv(envFile);
    const fileEnv = await localEnvPromise;
    return {
      tavily: env.TAVILY_API_KEY || fileEnv.TAVILY_API_KEY || '',
      brave: env.BRAVE_SEARCH_API_KEY || env.BRAVE_API_KEY || fileEnv.BRAVE_SEARCH_API_KEY || fileEnv.BRAVE_API_KEY || '',
    };
  }

  async function request(url, options = {}) {
    if (typeof fetchImpl !== 'function') throw new Error('Fetch is unavailable in this Node.js runtime.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetchImpl(url, { ...options, signal: controller.signal, redirect: 'error' });
      if (!response.ok) throw new Error(`Search provider returned HTTP ${response.status}.`);
      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  async function search(query) {
    const cleanQuery = String(query || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_CHARS);
    if (!cleanQuery) throw new Error('A search query is required.');
    const key = cleanQuery.toLowerCase();
    const cached = cache.get(key);
    if (cached && cached.expiresAt > now()) return { ...cached.value, cached: true };
    if (cached) cache.delete(key);

    const keys = await getKeys();
    let provider = 'DuckDuckGo';
    let results = [];

    if (keys.tavily) {
      provider = 'Tavily';
      try {
        const response = await request('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ api_key: keys.tavily, query: cleanQuery, max_results: MAX_RESULTS, search_depth: 'basic', include_answer: false }),
        });
        const data = await response.json();
        results = (Array.isArray(data.results) ? data.results : []).map((item) => normalizeResult(item, provider)).filter(Boolean).slice(0, MAX_RESULTS);
      } catch {
        results = [];
      }
    }

    if (!results.length && keys.brave) {
      provider = 'Brave Search';
      try {
        const url = new URL('https://api.search.brave.com/res/v1/web/search');
        url.searchParams.set('q', cleanQuery);
        url.searchParams.set('count', String(MAX_RESULTS));
        const response = await request(url, { headers: { Accept: 'application/json', 'X-Subscription-Token': keys.brave } });
        const data = await response.json();
        results = (data.web?.results || []).map((item) => normalizeResult(item, provider)).filter(Boolean).slice(0, MAX_RESULTS);
      } catch {
        results = [];
      }
    }

    if (!results.length) {
      provider = 'DuckDuckGo';
      const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(cleanQuery)}`;
      const response = await request(url, { headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 MoodyAI/1.0' } });
      results = parseDuckDuckGo(await response.text()).map((item) => ({ ...item, source: provider })).slice(0, MAX_RESULTS);
    }

    const value = { query: cleanQuery, provider, results: results.slice(0, MAX_RESULTS) };
    cache.set(key, { value, expiresAt: now() + CACHE_TTL_MS });
    for (const [cacheKey, cacheValue] of cache) if (cacheValue.expiresAt <= now()) cache.delete(cacheKey);
    while (cache.size > 100) cache.delete(cache.keys().next().value);
    return { ...value, cached: false };
  }

  return { search, clearCache: () => cache.clear() };
}

const defaultSearch = createWebSearch();
export const webSearch = (...args) => defaultSearch.search(...args);
