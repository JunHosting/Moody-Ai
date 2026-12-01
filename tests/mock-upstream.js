import http from 'node:http';

const seenPrompts = new Map();
const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
    res.writeHead(404).end(); return;
  }
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw);
  const last = body.messages[body.messages.length - 1];
  const prompt = typeof last.content === 'string'
    ? last.content
    : (last.content || []).map((part) => part.text || '').join('');
  const model = body.model;
  const allUserText = body.messages.filter((item) => item.role === 'user').map((item) => typeof item.content === 'string' ? item.content : (item.content || []).map((part) => part.text || '').join('')).join('\n');
  const systemText = body.messages.filter((item) => item.role === 'system').map((item) => String(item.content || '')).join('\n');
  const isTaskRouter = systemText.includes('MOODY TASK ROUTER');
  const isTaskWorker = systemText.includes('TASK EXECUTION');
  const promptCount = seenPrompts.get(prompt) || 0;
  if (!isTaskRouter) seenPrompts.set(prompt, promptCount + 1);


  if (isTaskRouter) {
    let routed = '{"mode":"direct"}';
    if (allUserText.includes('task-plan')) {
      routed = JSON.stringify({ mode: 'plan', steps: ['Inspect the supplied requirements', 'Implement and validate the requested changes'] });
    } else if (allUserText.includes('task-mid-ask')) {
      routed = JSON.stringify({ mode: 'plan', steps: ['Confirm the key implementation choice', 'Continue the implementation and verify the result'] });
    } else if (allUserText.includes('task-ask')) {
      routed = JSON.stringify({ mode: 'ask', question: 'Which output format should I prepare?', options: ['A concise summary', 'A detailed implementation'] });
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: routed } }] })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
    return;
  }

  if (isTaskWorker) {
    const needsChoice = allUserText.includes('task-mid-ask') && !allUserText.includes('Use React');
    const checkpoint = needsChoice
      ? JSON.stringify({ action: 'ask', question: 'Which UI framework should this workspace target?', options: ['Use React', 'Use plain HTML, CSS, and JavaScript'] })
      : "Checkpoint: completed the requested workflow step using the latest clarification.";
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: checkpoint } }] })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
    return;
  }

  if (prompt.includes('fallback-case') && model === 'moody-ai-pro') {
    res.writeHead(503, { 'Content-Type': 'application/json' }).end('{"error":"primary unavailable"}'); return;
  }
  if (prompt.includes('pre-error')) {
    res.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":"mock failure"}'); return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });
  res.flushHeaders();
  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  const chunk = (text) => send({ choices: [{ delta: { content: text } }] });
  const done = () => res.write('data: [DONE]\n\n');

  if ((prompt.includes('mid-error-stream') || prompt.includes('mid-error-retry')) && promptCount === 0) {
    chunk('partial text');
    setTimeout(() => send({ error: { message: 'mock non-retryable midstream error', status: 400 } }), 80);
    setTimeout(() => res.end(), 100);
    return;
  }
  if (prompt.includes('mid-error') && promptCount === 0) {
    chunk('partial text');
    setTimeout(() => send({ error: { message: 'mock retryable midstream error', status: 502 } }), 80);
    setTimeout(() => res.end(), 100);
    return;
  }
  if (prompt.includes('long-answer')) {
    for (let i = 0; i < 100; i++) chunk('long chunk ' + i + ' ');
    done(); res.end(); return;
  }
  if (prompt.includes('long-code-block')) {
    chunk('```javascript\n');
    for (let i = 0; i < 200; i++) chunk('const item' + i + ' = ' + i + ';\n');
    chunk('```');
    done(); res.end(); return;
  }
  if (prompt.includes('markdown-split')) {
    chunk('# Head'); chunk('ing\n\n**bold'); chunk(' text**\n\n```js\ncon'); chunk('st x = 1;\n```');
    done(); res.end(); return;
  }
  if (prompt.includes('fence-split')) {
    chunk('```'); chunk('javascript\n'); chunk('const answer = 42;'); chunk('\n```');
    done(); res.end(); return;
  }
  if (prompt.includes('delayed')) {
    setTimeout(() => chunk('first chunk '), 500);
    setTimeout(() => chunk('second chunk '), 1500);
    setTimeout(() => { done(); res.end(); }, 1600);
    return;
  }
  setTimeout(() => { chunk('mock answer'); done(); res.end(); }, 50);
});
server.listen(4001, '127.0.0.1');
