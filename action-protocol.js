/** Parse Moody's private action envelope without treating arbitrary code samples as executable protocol. */
export const ACTION_PROTOCOL_INSTRUCTIONS = [
  'User-visible agent progress is a brief status update, never private chain-of-thought or hidden deliberation.',
  'Write progress_before and progress_after as one or two natural plain-text sentences with zero Markdown formatting.',
  'Do not use asterisks, underscores, hashtags, backticks, code fences, headings, tables, links, or list markers in progress text.',
  'Generate a context-specific step_title for every terminal action, and summarize actual tool results in progress_after or the next progress_before before continuing.',
].join(' ');

const ACTIONS = new Set(['final', 'run', 'ask', 'tool_call', 'workflow', 'continuation', 'structured', 'web_search']);
const TERMINAL_TOOL_NAMES = new Set(['terminal', 'run_terminal', 'execute_command', 'bash', 'shell', 'exec']);
const WEB_TOOL_NAMES = new Set(['web_search', 'search_web', 'websearch']);

function balancedObjectAt(source, start) {
  if (source[start] !== '{') return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return { start, end: index + 1, source: source.slice(start, index + 1) };
      if (depth < 0) return null;
    }
  }
  return null;
}

export function isActionEnvelopeCandidate(raw) {
  let input = String(raw ?? '').replace(/^\uFEFF/, '').trimStart();
  input = input.replace(/^```(?:json)?[ \t]*\r?\n?/i, '').trimStart();
  return /^\{\s*["']?(?:action|type)\b/i.test(input);
}

export function extractJsonEnvelope(raw) {
  const input = String(raw ?? '').replace(/^\uFEFF/, '').trim();
  if (!input) return null;
  const fence = input.match(/^```(?:json)?[ \t]*\r?\n?/i);
  const fenced = Boolean(fence);
  const source = fenced ? input.slice(fence[0].length) : input;
  const start = source.indexOf('{');
  if (start < 0) return null;
  const prefix = source.slice(0, start).trim();
  if (prefix && !/^json\s*:?$/i.test(prefix)) return null;
  const balanced = balancedObjectAt(source, start);
  if (!balanced) return null;
  const suffix = source.slice(balanced.end).trim();
  if (fenced ? !/^```\s*$/.test(suffix) : Boolean(suffix)) return null;
  try {
    const value = JSON.parse(balanced.source);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function asPlainText(value, maxLength = 24_000) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

/** Normalize only user-visible progress prose; private reasoning is never part of this protocol. */
function asProgressText(value, maxLength = 420) {
  return asPlainText(value, maxLength)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/[\`*_~#>|]/g, '')
    .replace(/^\s*(?:[-+]\s+|\d+[.)]\s+)/gm, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, ' ')
    .trim();
}

function parseArguments(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parseMemoryUpdates(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const file = asPlainText(item.path ?? item.file, 180).replace(/\\/g, '/').replace(/^\.\//, '');
    const summary = asPlainText(item.summary, 500);
    if (!file || file.startsWith('/') || file.split('/').some((part) => !part || part === '.' || part === '..') || !summary) return null;
    return { path: file, summary };
  }).filter(Boolean);
}

function normalizeToolCall(data) {
  const name = String(data.name || data.tool || data.function?.name || '').toLowerCase();
  const args = parseArguments(data.arguments ?? data.input ?? data.parameters ?? data.function?.arguments);
  if (WEB_TOOL_NAMES.has(name)) {
    const query = asPlainText(args.query ?? args.q, 400);
    const title = asProgressText(args.step_title ?? args.title, 100);
    const progress = asProgressText(args.progress_before ?? args.progress ?? args.note);
    return query && title && progress ? { action: 'web_search', query, title, step_title: title, progress } : { action: 'invalid' };
  }
  if (!TERMINAL_TOOL_NAMES.has(name)) return { action: 'unsupported', tool: name };
  const cmd = asPlainText(args.cmd ?? args.command ?? args.script, 2000);
  const title = asProgressText(args.step_title ?? args.title, 100);
  const progress = asProgressText(args.progress_before ?? args.progress, 420);
  if (!cmd || !title || !progress) return { action: 'invalid' };
  return {
    action: 'run',
    title,
    step_title: title,
    progress,
    cmd,
    memoryUpdates: parseMemoryUpdates(args.memory_updates),
  };
}

export function parseAgentAction(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return { action: 'final', answer: '' };
  const data = extractJsonEnvelope(text);
  if (!data) {
    const protocolLike = /^```?(?:json)?\s*\{\s*["'](?:action|type)["']\s*:/i.test(text)
      || /^\{\s*["'](?:action|type)["']\s*:/i.test(text);
    return protocolLike ? { action: 'invalid' } : { action: 'final', answer: text };
  }

  const action = String(data.action || data.type || '').toLowerCase();
  if (!ACTIONS.has(action)) return { action: 'invalid' };
  if (action === 'final' || action === 'continuation' || action === 'structured') {
    const answer = asPlainText(data.answer ?? data.content ?? data.message ?? data.text);
    if (!answer) return { action: 'invalid' };
    const progress = asProgressText(data.progress ?? data.progress_after, 420);
    const memoryUpdates = parseMemoryUpdates(data.memory_updates);
    return {
      action: 'final',
      answer,
      ...(progress ? { progress } : {}),
      ...(memoryUpdates.length ? { memoryUpdates } : {}),
    };
  }
  if (action === 'run') {
    const cmd = asPlainText(data.cmd ?? data.command, 2000);
    const title = asProgressText(data.step_title ?? data.title, 100);
    const progress = asProgressText(data.progress_before ?? data.progress, 420);
    if (!cmd || !title || !progress) return { action: 'invalid' };
    return {
      action: 'run', title, step_title: title, progress, cmd,
      memoryUpdates: parseMemoryUpdates(data.memory_updates),
    };
  }
  if (action === 'tool_call') return normalizeToolCall(data);
  if (action === 'web_search') {
    const query = asPlainText(data.query ?? data.q, 400);
    const title = asProgressText(data.step_title ?? data.title, 100);
    const progress = asProgressText(data.progress_before ?? data.progress, 420);
    return query && title && progress ? { action: 'web_search', query, title, step_title: title, progress } : { action: 'invalid' };
  }
  if (action === 'ask') {
    const question = asPlainText(data.question, 700);
    const options = Array.isArray(data.options)
      ? data.options.map((item) => asPlainText(item, 140)).filter(Boolean).slice(0, 2)
      : [];
    const progress = asProgressText(data.progress, 420);
    return question && options.length === 2 ? { action: 'ask', question, options, ...(progress ? { progress } : {}) } : { action: 'invalid' };
  }
  if (action === 'workflow') {
    const steps = Array.isArray(data.steps)
      ? data.steps.map((step) => asPlainText(step, 180)).filter(Boolean).slice(0, 8)
      : [];
    return steps.length ? { action: 'workflow', steps } : { action: 'invalid' };
  }
  return { action: 'invalid' };
}
