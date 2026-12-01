/* Moody AI frontend module: 12-chat-stream.js
 * SSE transport, streamed events, and streaming-message rendering.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
async function streamChatRequest(payload, onMeta, onDelta, onWorkflow, onNote, onActivity) {
  var controller = new AbortController();
  state.abortController = controller;
  var response;
  var chatRequestOptions = {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream', 'Idempotency-Key': payload.requestId },
    body: JSON.stringify(payload),
    signal: controller.signal,
  };
  var requestAuthGeneration = authGeneration;
  try {
    response = await fetch(withPort('/api/chat'), chatRequestOptions);
    if (response.status === 401) {
      if (response.body && response.body.cancel) { try { await response.body.cancel(); } catch (e) {} }
      var refreshed = requestAuthGeneration !== authGeneration || await refreshSession();
      if (refreshed) {
        response = await fetch(withPort('/api/chat'), chatRequestOptions);
        if (response.status === 401) redirectToLogin();
      } else {
        redirectToLogin();
      }
    }
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Network error — please check your connection.');
  }

  if (!response.ok) {
    var failure = {};
    try { failure = await response.json(); } catch (e) {}
    var requestError = new Error(failure.error || 'Request failed (' + response.status + ')');
    requestError.status = response.status;
    requestError.conversationId = failure.conversationId || null;
    requestError.userMessageId = failure.userMessageId || null;
    throw requestError;
  }
  if (!response.body || !response.body.getReader) throw new Error('This browser does not support response streaming.');

  var reader = response.body.getReader();
  var decoder = new TextDecoder();
  var buffer = '';
  var result = null;
  var doneReceived = false;
  function dispatch(eventText) {
    var eventName = 'message';
    var dataLines = [];
    eventText.split(/\r?\n/).forEach(function (line) {
      if (line.indexOf('event:') === 0) eventName = line.slice(6).trim();
      else if (line.indexOf('data:') === 0) dataLines.push(line.slice(5).replace(/^ /, ''));
    });
    if (!dataLines.length) return;
    var data;
    try { data = JSON.parse(dataLines.join('\n')); } catch (e) { return; }
    if (eventName === 'meta' && !doneReceived) onMeta(data);
    if (eventName === 'delta') {
      if (doneReceived) throw new Error('The stream protocol sent content after the completion event.');
      if (typeof data.text === 'string' && data.text) onDelta(data.text);
    }
    if (eventName === 'workflow' && onWorkflow) onWorkflow(data);
    if (eventName === 'note' && onNote) onNote(data);
    if (eventName === 'activity' && onActivity) onActivity(data);
    if (eventName === 'done') { if (!doneReceived) { result = data; doneReceived = true; } }
    if (eventName === 'error') {
      var streamError = new Error(data.error || 'The response could not be completed.');
      streamError.conversationId = data.conversationId || null;
      streamError.userMessageId = data.userMessageId || null;
      streamError.timestamp = Number(data.timestamp) || null;
      throw streamError;
    }
  }

  try {
    while (true) {
      var part = await reader.read();
      if (part.done) break;
      buffer += decoder.decode(part.value, { stream: true });
      var boundary;
      while ((boundary = buffer.search(/\r?\n\r?\n/)) !== -1) {
        var eventText = buffer.slice(0, boundary);
        var separator = buffer.slice(boundary).match(/^\r?\n\r?\n/)[0];
        buffer = buffer.slice(boundary + separator.length);
        dispatch(eventText);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) dispatch(buffer);
  } catch (error) {
    try { await reader.cancel(); } catch (e) {}
    throw error;
  }
  if (!result) {
    if (controller.signal.aborted) throw new DOMException('The request was cancelled.', 'AbortError');
    throw new Error('The stream ended before the response was completed.');
  }
  return result;
}

function renderStreamingMessage(body, content, completed, messageKey) {
  body.dataset.rawContent = content;
  body.classList.toggle('is-streaming', !completed && Boolean(content));
  body.innerHTML = renderMarkdown(content);
  if (window.hljs && completed) body.querySelectorAll('pre code').forEach(function (block) {
    try { window.hljs.highlightElement(block); } catch (e) {}
  });
  decorateCodeBlocks(body, content);
  schedulePreviewUpdate(content, 'Live preview \u00b7 generated code', messageKey || 'stream-response');
}

