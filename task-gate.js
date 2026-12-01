import { extractJsonEnvelope } from './action-protocol.js';

const cleanText = (value, max = 180) => String(value || '')
  .replace(/<[^>]*>/g, '')
  .replace(/[\u0000-\u001f]/g, ' ')
  .replace(/[\`*_~#>|]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

export function parseTaskGate(raw) {
  const data = extractJsonEnvelope(raw);
  if (!data) return { mode: 'direct', steps: [] };
  const mode = ['direct', 'plan', 'ask'].includes(data?.mode) ? data.mode : 'direct';
  if (mode === 'ask') {
    const question = cleanText(data.question, 700);
    const options = Array.isArray(data.options)
      ? data.options.map((item) => cleanText(item, 140)).filter(Boolean).slice(0, 2)
      : [];
    if (!question || options.length !== 2) return { mode: 'direct', steps: [] };
    return { mode, question, options };
  }
  if (mode === 'plan') {
    const steps = Array.isArray(data.steps)
      ? data.steps.map((item) => cleanText(item, 180)).filter(Boolean).slice(0, 5)
      : [];
    if (steps.length < 2) return { mode: 'direct', steps: [] };
    return { mode, steps };
  }
  return { mode: 'direct', steps: [] };
}

export function parseTaskStepResult(raw) {
  const text = String(raw || '').trim();
  const data = extractJsonEnvelope(text);
  if (data?.action === 'ask') {
    const question = cleanText(data.question, 700);
    const options = Array.isArray(data.options)
      ? data.options.map((item) => cleanText(item, 140)).filter(Boolean).slice(0, 2)
      : [];
    if (question && options.length === 2) return { mode: 'ask', question, options };
  }
  return { mode: 'checkpoint', checkpoint: text.slice(0, 6000) };
}
