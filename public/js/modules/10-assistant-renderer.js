/* Moody AI frontend module: 10-assistant-renderer.js
 * Assistant message rendering and regenerate controls.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function appendAssistantMessage(msg) {
  if (!messagesEl) return;
  var wrap = document.createElement('div');
  wrap.className = 'assistant-message flex gap-3 animate-fade-up';

  wrap.appendChild(avatarEl('8'));

  var col = document.createElement('div');
  col.className = 'min-w-0 flex-1';

  var head = document.createElement('div');
  head.className = 'assistant-header mb-1.5 flex flex-wrap items-center gap-2';
  var name = document.createElement('span');
  name.className = 'text-[13px] font-bold text-stone-800';
  name.textContent = 'Moody';
  head.appendChild(name);
  var modelInfo = modelLabel(msg.model);
  if (modelInfo) {
    var pill = document.createElement('span');
    pill.className = 'inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500';
    pill.innerHTML = ICONS.sparkles + '<span>' + escapeHtml(modelInfo) + '</span>';
    head.appendChild(pill);
  }
  if (msg.actualModel && msg.actualModel !== msg.model) {
    var actual = document.createElement('span');
    actual.className = 'rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700';
    actual.textContent = 'Answered by ' + msg.actualModel + (msg.fallbackUsed ? ' \u00b7 fallback' : '');
    head.appendChild(actual);
  } else if (msg.fallbackUsed) {
    var fallback = document.createElement('span');
    fallback.className = 'rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700';
    fallback.textContent = 'Fallback used';
    head.appendChild(fallback);
  }
  if (msg.status && msg.status !== 'completed') {
    var status = document.createElement('span');
    var terminalStatus = msg.status === 'failed' || msg.status === 'cancelled';
    status.className = 'generation-status rounded-full px-2 py-0.5 text-[10px] font-medium ' +
      (terminalStatus ? 'is-terminal is-error bg-rose-50 text-rose-700' : 'bg-stone-100 text-stone-500');
    status.textContent = msg.status;
    head.appendChild(status);
    if (!terminalStatus) {
      var timer = document.createElement('span');
      timer.className = 'generation-timer';
      timer.textContent = 'Connecting…';
      head.appendChild(timer);
    }
  }
  col.appendChild(head);

  var timeline = document.createElement('div');
  timeline.className = 'assistant-timeline';
  col.appendChild(timeline);

  if (Array.isArray(msg.timeline) && msg.timeline.length) {
    var restoredFlowCard = null;
    msg.timeline.forEach(function (item) {
      if (item.type === 'workflow') {
        var wfCard = restoredFlowCard || createWorkflowCard(timeline, item.text || (item.steps || []).join('\n'), item.completed === false ? 'active' : 'complete');
        restoredFlowCard = wfCard;
        if (item.id) wfCard.dataset.flowId = item.id;
        updateWorkflowCard(wfCard, {
          title: item.title,
          steps: item.steps || undefined,
          stepIndex: Number.isInteger(item.stepIndex) ? item.stepIndex : (item.steps ? item.steps.length : 0),
          commands: item.commands || [],
          stepDetails: item.stepDetails || {},
          status: item.completed === false ? 'active' : 'complete',
        });
        if (item.completed !== false) {
          wfCard.classList.add('is-collapsed');
          var hdr = wfCard.querySelector('.workflow-header');
          if (hdr) hdr.setAttribute('aria-expanded', 'false');
        }
      } else if (item.type === 'note' && item.text) {
        var existingFlow = timeline.querySelector('.workflow-card:last-of-type');
        if (existingFlow) attachWorkflowNote(existingFlow, { text: item.text });
      }
    });
  } else if ((msg.workflowSteps && msg.workflowSteps.length) || msg.workflowText) {
    var initialWorkflowText = msg.workflowText || (msg.workflowSteps || []).join('\n');
    var workflowCard = createWorkflowCard(timeline, initialWorkflowText, msg.workflowCompleted ? 'complete' : 'active');
    updateWorkflowCard(workflowCard, {
      steps: msg.workflowSteps || undefined,
      stepIndex: Number.isInteger(msg.workflowProgressIndex) ? msg.workflowProgressIndex : (msg.workflowCompleted ? (msg.workflowSteps || []).length : 0),
      status: msg.workflowCompleted ? 'complete' : 'active',
    });
    if (msg.workflowCompleted) {
      workflowCard.classList.add('is-collapsed');
      var hdrSingle = workflowCard.querySelector('.workflow-header');
      if (hdrSingle) hdrSingle.setAttribute('aria-expanded', 'false');
    }
  }

  var body = document.createElement('div');
  body.className = 'md text-[15px] leading-relaxed text-stone-800';
  body.innerHTML = renderMarkdown(msg.content);
  if (window.hljs && msg.content) {
    body.querySelectorAll('pre code').forEach(function (block) {
      try { window.hljs.highlightElement(block); } catch (e) {}
    });
  }
  decorateCodeBlocks(body, msg.content);
  if (msg.ask) {
    var askCard = appendAskYou(col, msg.ask);
    if (askCard) col.appendChild(askCard);
  } else {
    col.appendChild(body);
  }

  var tools = document.createElement('div');
  tools.className = 'mt-2 flex items-center gap-1';
  var copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-700' + ((!msg.id || msg.ask) ? ' hidden' : '');
  copy.innerHTML = ICONS.copy + '<span>Copy</span>';
  copy.addEventListener('click', function () {
    navigator.clipboard.writeText(body.dataset.rawContent || msg.content).then(function () {
      copy.innerHTML = ICONS.check + '<span>Copied!</span>';
      setTimeout(function () { copy.innerHTML = ICONS.copy + '<span>Copy</span>'; }, 1400);
    }).catch(function () { toast('Could not copy — please copy manually.', 'error'); });
  });
  tools.appendChild(copy);
  var regenerate = document.createElement('button');
  regenerate.type = 'button';
  regenerate.className = 'regenerate-button inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-700';
  regenerate.innerHTML = ICONS.refresh + '<span>Regenerate</span>';
  regenerate.dataset.eligible = String(Boolean(msg.id && msg.status === 'completed' && !msg.ask));
  if (regenerate.dataset.eligible !== 'true') regenerate.classList.add('hidden');
  regenerate.addEventListener('click', function () {
    if (state.sending || !msg.id || !state.conversationId) return;
    sendMessage({ text: 'Regenerate response', attachments: [], regenerateOf: msg.id }, { retry: true });
  });
  tools.appendChild(regenerate);
  if (msg.status === 'failed' || msg.status === 'cancelled') {
    var previousUser = messagesEl.lastElementChild;
    while (previousUser && !previousUser.classList.contains('user-message')) previousUser = previousUser.previousElementSibling;
    if (previousUser) {
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50';
      retry.innerHTML = ICONS.refresh + '<span>Retry</span>';
      retry.addEventListener('click', function () {
        if (state.sending) return;
        var originalAttachments = [];
        try { originalAttachments = JSON.parse(previousUser.dataset.attachments || '[]'); } catch (e) {}
        sendMessage({
          text: previousUser.dataset.content || '',
          attachments: originalAttachments,
          retryOf: Number(previousUser.dataset.messageId),
        }, { retry: true });
      });
      tools.appendChild(retry);
    }
  }
  col.appendChild(tools);

  wrap.appendChild(col);
  messagesEl.appendChild(wrap);
  return wrap;
}

function refreshRegenerateControls() {
  if (!messagesEl) return;
  var buttons = messagesEl.querySelectorAll('.regenerate-button');
  buttons.forEach(function (button, index) {
    button.classList.toggle('hidden', button.dataset.eligible !== 'true' || index !== buttons.length - 1);
  });
}

