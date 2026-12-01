/* Moody AI frontend module: 13-send-message.js
 * Send-button state, request lifecycle, retry, edit, and cancellation.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function updateSendButton() {
  if (sendBtn && promptEl) {
    sendBtn.classList.toggle('hidden', state.sending);
    sendBtn.disabled = state.sending || !promptEl.value.trim();
  }
  stopBtn.classList.toggle('hidden', !state.sending);
  stopBtn.classList.toggle('inline-flex', state.sending);
}

async function sendMessage(payload, opts) {
  opts = opts || {};
  var text = String(payload.text || '').trim();
  if (!text || state.sending) return;
  var fingerprint = text + '|' + (payload.attachments || []).map(function (item) {
    if (typeof item === 'string') return item.length + ':' + item.slice(0, 48);
    return String(item.name || '') + ':' + String(item.size || 0) + ':' + String(item.dataUrl || '').slice(0, 48);
  }).join('|');
  if (!opts.retry && !payload.editOf && !payload.regenerateOf
      && state.lastSendFingerprint === fingerprint && Date.now() - state.lastSendAt < 1500) {
    if (promptEl) {
      promptEl.value = text;
      promptEl.dispatchEvent(new Event('input'));
    }
    toast('That message was just sent. Please wait before sending it again.');
    return;
  }
  if (!opts.retry && !payload.editOf && !payload.regenerateOf) {
    state.lastSendFingerprint = fingerprint;
    state.lastSendAt = Date.now();
  }

  if (messagesEl) messagesEl.querySelectorAll('.error-notice').forEach(function (n) { n.remove(); });
  if (state.conversationId === null) enterChatView();

  var previousConversationId = state.conversationId;
  var streamedConversationId = previousConversationId;
  var streamedUserMessageId = null;
  state.sending = true;
  state.generationStatus = 'connecting';
  var requestId = (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : ('req-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  state.activeRequestId = requestId;
  updateSendButton();
  if (!opts.retry) appendUserMessage({ content: text, attachments: payload.attachments, createdAt: Date.now() });
  previewState.messageKey = 'request-' + requestId;
  previewState.closedByUser = false;
  var assistantWrap = appendAssistantMessage({ content: '', model: state.model, status: 'connecting' });
  var timelineEl = assistantWrap ? assistantWrap.querySelector('.assistant-timeline') : null;
  var assistantBody = assistantWrap ? assistantWrap.querySelector('.md') : null;
  if (assistantBody) assistantBody.textContent = '';
  var flowCards = {};
  var activeFlowCard = null;
  var streamedText = '';
  var renderScheduled = false;
  var wasStopped = false;
  var generationTimer = assistantWrap ? assistantWrap.querySelector('.generation-timer') : null;
  var timerFrame = null;
  var timerStartedAtPerf = null;
  var timerStartedAtServer = 0;
  var timerBaseElapsedMs = 0;
  function paintGenerationTimer() {
    if (!generationTimer || timerStartedAtPerf === null || !state.sending) return;
    var elapsed = timerBaseElapsedMs + Math.max(0, performance.now() - timerStartedAtPerf);
    generationTimer.textContent = 'Processing · ' + (elapsed / 1000).toFixed(2) + 's';
    timerFrame = requestAnimationFrame(paintGenerationTimer);
  }
  function startGenerationTimer(meta) {
    if (!generationTimer) return;
    timerStartedAtServer = Number(meta && meta.startedAt) || Number(meta && meta.timestamp) || Date.now();
    timerBaseElapsedMs = Math.max(0, Number(meta && meta.timestamp) - timerStartedAtServer);
    if (!Number.isFinite(timerBaseElapsedMs)) timerBaseElapsedMs = 0;
    timerStartedAtPerf = performance.now();
    paintGenerationTimer();
  }
  function stopGenerationTimer(label, finalDurationMs, serverTimestamp) {
    if (timerFrame !== null) cancelAnimationFrame(timerFrame);
    timerFrame = null;
    if (!generationTimer) return;
    var elapsed = Number.isFinite(Number(finalDurationMs)) && finalDurationMs !== null && finalDurationMs !== undefined
      ? Math.max(0, Number(finalDurationMs))
      : (Number.isFinite(Number(serverTimestamp)) && timerStartedAtServer
        ? Math.max(0, Number(serverTimestamp) - timerStartedAtServer)
        : (timerStartedAtPerf === null ? timerBaseElapsedMs : timerBaseElapsedMs + Math.max(0, performance.now() - timerStartedAtPerf)));
    generationTimer.textContent = label + ' · ' + (elapsed / 1000).toFixed(2) + 's';
  }
  if (nearBottom() || opts.retry) scrollToBottom();

  try {
    var res = await streamChatRequest({
      message: text,
      model: state.model,
      conversationId: state.conversationId,
      attachments: payload.attachments || [],
      persona: state.persona,
      timeZone: state.timeZone,
      codingMode: state.codingMode,
      codingStack: state.codingStack,
      requestId: requestId,
      retryOf: opts.retry ? (payload.retryOf || null) : null,
      regenerateOf: payload.regenerateOf || null,
      editOf: payload.editOf || null,
    }, function (meta) {
      state.generationStatus = meta.status || 'streaming';
      startGenerationTimer(meta);
      var statusLabel = assistantWrap && assistantWrap.querySelector('.generation-status');
      if (statusLabel) statusLabel.textContent = state.generationStatus === 'analyzing' ? 'Menganalisis permintaan' : state.generationStatus;
      streamedConversationId = meta.conversationId;
      streamedUserMessageId = meta.userMessageId || null;
      state.conversationId = meta.conversationId;
      syncConversationUrl(meta.conversationId);
      setHeaderTitle(meta.title);
    }, function (delta) {
      state.generationStatus = 'streaming';
      var liveStatus = assistantWrap && assistantWrap.querySelector('.generation-status');
      if (liveStatus) liveStatus.textContent = 'Menulis jawaban…';
      if (activeFlowCard && !activeFlowCard.classList.contains('is-complete')) {
        updateWorkflowCard(activeFlowCard, { status: 'complete' });
      }
      streamedText += delta;
      if (assistantBody && !renderScheduled) {
        renderScheduled = true;
        requestAnimationFrame(function () {
          renderScheduled = false;
          if (state.sending && assistantBody.isConnected) renderStreamingMessage(assistantBody, streamedText, false, previewState.messageKey);
        });
      }
      if (nearBottom()) scrollToBottom(true);
    }, function (workflowEvent) {
      var validWorkflowStatuses = ['active', 'retrying', 'continuing', 'complete'];
      if (!workflowEvent || validWorkflowStatuses.indexOf(workflowEvent.status) === -1) return;
      var flowId = workflowEvent.flowId || workflowEvent.group || 'default';
      var targetCard = flowCards.__unified || null;
      if (!targetCard) {
        if (workflowEvent.status === 'complete' && !workflowEvent.steps && !String(workflowEvent.text || '').trim() && !(workflowEvent.command || workflowEvent.cmd)) return;
        if (activeFlowCard && activeFlowCard !== targetCard && !activeFlowCard.classList.contains('is-complete')) {
          updateWorkflowCard(activeFlowCard, { status: 'complete' });
        }
        targetCard = timelineEl ? createWorkflowCard(timelineEl, '', workflowEvent.status) : null;
        if (targetCard) {
          targetCard.dataset.flowId = flowId;
          flowCards.__unified = targetCard;
          flowCards[flowId] = targetCard;
          activeFlowCard = targetCard;
        }
      }
      if (targetCard) {
        updateWorkflowCard(targetCard, workflowEvent);
        if (workflowEvent.status !== 'complete') activeFlowCard = targetCard;
      }
      if (nearBottom()) scrollToBottom(true);
    }, function (noteEvent) {
      var noteText = noteEvent && (noteEvent.text || noteEvent.note) ? String(noteEvent.text || noteEvent.note).trim() : '';
      if (!noteText || !timelineEl) return;
      var noteFlowId = noteEvent.flowId || noteEvent.group || 'default';
      var noteCard = flowCards.__unified || flowCards[noteFlowId] || activeFlowCard;
      if (noteCard) attachWorkflowNote(noteCard, noteEvent);
      if (nearBottom()) scrollToBottom(true);
    }, function (activityEvent) {
      var statusLabel = assistantWrap && assistantWrap.querySelector('.generation-status');
      if (statusLabel && activityEvent && activityEvent.label) statusLabel.textContent = activityEvent.label;
    });

    state.generationStatus = 'completed';
    stopGenerationTimer('Completed', res.durationMs, res.timestamp);
    state.conversationId = res.conversationId;
    syncConversationUrl(res.conversationId);
    Object.keys(flowCards).forEach(function (key) {
      if (flowCards[key] && !flowCards[key].classList.contains('is-complete')) {
        updateWorkflowCard(flowCards[key], { status: 'complete' });
      }
    });
    var completedTimeline = timelineSnapshotFrom(assistantWrap);
    if (assistantWrap) assistantWrap.remove();
    appendAssistantMessage(Object.assign({}, completedTimeline ? { timeline: completedTimeline } : {}, res.reply));
    refreshRegenerateControls();
    upsertConversation({ id: res.conversationId, title: res.title, updatedAt: Date.now() });
    renderRecents();
    setHeaderTitle(res.title);
    renderUsage(res.usage);
    if (res.fallbackUsed) toast('The primary model was busy — Moody answered with a backup model.');
  } catch (err) {
    var retainedConversationId = err.conversationId || streamedConversationId || previousConversationId;
    state.conversationId = retainedConversationId;
    syncConversationUrl(retainedConversationId);
    if (err.name === 'AbortError') {
      wasStopped = true;
      state.generationStatus = 'cancelled';
      stopGenerationTimer('Cancelled');
      if (assistantWrap) assistantWrap.remove();
      if (state.conversationId) {
        api('/api/conversation/' + state.conversationId).then(function (data) {
          if (messagesEl) messagesEl.innerHTML = '';
          data.messages.forEach(function (m) { if (m.role === 'user') appendUserMessage(m); else appendAssistantMessage(m); });
          refreshRegenerateControls();
        }).catch(function () {});
      }
      toast('Generation cancelled.');
    } else {
      state.generationStatus = 'failed';
      stopGenerationTimer('Interrupted', null, err.timestamp);
      if (assistantWrap && streamedText.trim() && assistantBody) {
        renderStreamingMessage(assistantBody, streamedText, true, previewState.messageKey);
        var interruptedStatus = assistantWrap.querySelector('.generation-status');
        if (interruptedStatus) {
          interruptedStatus.textContent = 'Interrupted · partial answer saved';
          interruptedStatus.classList.add('is-terminal', 'is-error');
        }
      } else if (assistantWrap) {
        assistantWrap.remove();
      }
      appendErrorNotice(err.message, { text: text, attachments: payload.attachments || [], retryOf: payload.retryOf || err.userMessageId || streamedUserMessageId || null, conversationId: retainedConversationId });
    }
  } finally {
    if (timerFrame !== null) cancelAnimationFrame(timerFrame);
    timerFrame = null;
    state.abortController = null;
    state.activeRequestId = null;
    state.sending = false;
    if (state.generationStatus === 'connecting' || state.generationStatus === 'streaming') state.generationStatus = 'failed';
    updateSendButton();
    if (nearBottom()) scrollToBottom();
    if (promptEl && !wasStopped) promptEl.focus();
  }
}

