/* Moody AI frontend module: 08-workflow-events.js
 * Workflow updates, notes, status snapshots, and timeline rendering.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function updateWorkflowCard(cardOrWrap, eventData) {
  if (!cardOrWrap) return;
  var card = cardOrWrap.classList && cardOrWrap.classList.contains('workflow-card')
    ? cardOrWrap : cardOrWrap.querySelector('.workflow-card');
  if (!card) return;
  var data = eventData || {};
  var status = data.status || 'active';
  var titleEl = card.querySelector('.workflow-title');
  var statusEl = card.querySelector('.workflow-status');
  var pulse = card.querySelector('.workflow-pulse');
  var steps = card.querySelector('.workflow-steps');
  if (data.title && titleEl) titleEl.textContent = String(data.title);
  if (data.stepDetails && typeof data.stepDetails === 'object') card.dataset.stepDetails = JSON.stringify(data.stepDetails);
  if (Array.isArray(data.commands)) {
    card.dataset.commands = JSON.stringify(data.commands);
    renderWorkflowCommands(card);
  } else if (data.command || data.cmd) {
    var commands = [];
    try { commands = JSON.parse(card.dataset.commands || '[]'); } catch (e) {}
    var commandText = data.command || data.cmd;
    var cmdId = data.commandId || String(commandText);
    var existing = commands.filter(function (c) { return c.id === cmdId; })[0];
    var inferredStatus = data.output !== undefined ? (data.ok === false ? 'error' : 'done') : 'running';
    if (existing) {
      existing.status = data.commandStatus || inferredStatus;
      if (data.output !== undefined) existing.output = String(data.output);
      if (data.exitCode !== undefined) existing.exitCode = data.exitCode;
    } else commands.push({ id: cmdId, command: String(commandText), status: data.commandStatus || inferredStatus, output: data.output !== undefined ? String(data.output) : '', exitCode: data.exitCode !== undefined ? data.exitCode : null });
    card.dataset.commands = JSON.stringify(commands);
    renderWorkflowCommands(card);
  }

  var plan;
  try { plan = JSON.parse(card.dataset.workflowSteps || '[]'); } catch (e) { plan = []; }
  if (Array.isArray(data.steps)) {
    plan = data.steps.map(function (item, index) {
      if (typeof item === 'string') return { id: String(index + 1), label: item };
      item = item || {};
      return { id: String(item.id || item.stepId || index + 1), label: String(item.label || item.title || item.name || ''), detail: item.detail || item.note || item.summary || '' };
    }).filter(function (item) { return item.label; });
    card.dataset.workflowSteps = JSON.stringify(plan);
    card.dataset.workflowText = plan.map(function (item) { return item.label; }).join('\n');
  } else if (data.text) {
    var current = card.dataset.workflowText || '';
    current += data.append ? ((data.start && current ? '\n' : '') + String(data.text)) : (current ? '\n' : '') + String(data.text).trim();
    var label = String(data.text).trim();
    if (label) {
      plan.push({ id: String(data.stepId || ('step-' + (plan.length + 1))), label: label });
      card.dataset.workflowSteps = JSON.stringify(plan);
      card.dataset.workflowText = current;
    }
  }

  if (data.stepId && (data.note || data.detail || data.summary)) {
    var details = {};
    try { details = JSON.parse(card.dataset.stepDetails || '{}'); } catch (e) {}
    details[String(data.stepId)] = String(data.note || data.detail || data.summary);
    card.dataset.stepDetails = JSON.stringify(details);
  }
  if (Number.isInteger(data.stepIndex)) card.dataset.workflowProgressIndex = String(data.stepIndex);
  if (!plan.length && card.dataset.workflowText) plan = card.dataset.workflowText.split(/\n+/).filter(Boolean).map(function (line, index) { return { id: String(index + 1), label: line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '') }; });
  var activeIndex = Number.isInteger(data.stepIndex) ? data.stepIndex : (Number(card.dataset.workflowProgressIndex) || 0);
  if (statusEl) statusEl.textContent = status === 'complete' ? 'Selesai' : status === 'retrying' ? 'Mengalihkan model' : status === 'continuing' ? 'Melanjutkan' : 'Sedang dikerjakan';
  if (pulse) pulse.classList.toggle('is-complete', status === 'complete');
  if (steps) {
    var detailsMap = {};
    try { detailsMap = JSON.parse(card.dataset.stepDetails || '{}'); } catch (e) {}
    // Keep the user's per-step disclosure state when SSE updates rebuild the list.
    var openStepIds = new Set();
    Array.prototype.forEach.call(steps.querySelectorAll('.workflow-step-toggle[aria-expanded="true"]'), function (toggle) {
      var owner = toggle.closest('.workflow-step');
      if (owner && owner.dataset.stepId) openStepIds.add(owner.dataset.stepId);
    });
    steps.innerHTML = '';
    plan.forEach(function (item, index) {
      var step = document.createElement('div');
      var complete = status === 'complete' || index < activeIndex;
      var active = status !== 'complete' && index === activeIndex;
      step.className = 'workflow-step' + (complete ? ' is-complete' : active ? ' is-active' : ' is-pending');
      step.dataset.stepId = item.id;
      var dot = document.createElement('span'); dot.className = 'workflow-step-dot';
      var label = document.createElement('span'); label.className = 'workflow-step-label'; label.textContent = item.label;
      step.appendChild(dot); step.appendChild(label);
      var detailText = detailsMap[item.id] || item.detail || '';
      if (detailText && String(detailText).trim()) {
        var toggle = document.createElement('button');
        toggle.type = 'button'; toggle.className = 'workflow-step-toggle';
        var detailOpen = openStepIds.has(String(item.id));
        toggle.setAttribute('aria-expanded', String(detailOpen));
        toggle.setAttribute('aria-label', (detailOpen ? 'Sembunyikan' : 'Tampilkan') + ' keterangan ' + item.label);
        toggle.textContent = '···';
        var detail = document.createElement('blockquote');
        detail.className = 'workflow-step-detail';
        if (detailOpen) step.classList.add('has-open-detail');
        detail.textContent = String(detailText).trim();
        step.appendChild(toggle); step.appendChild(detail);
      }
      steps.appendChild(step);
    });
  }
  card.classList.toggle('is-complete', status === 'complete');
}

function attachWorkflowNote(card, noteEvent) {
  if (!card || !noteEvent) return false;
  var noteText = String(noteEvent.text || noteEvent.note || '').trim();
  if (!noteText) return false;
  var list = card.querySelector('.workflow-steps');
  if (!list) return false;
  var targetId = noteEvent.stepId || noteEvent.step_id;
  var target = targetId ? list.querySelector('[data-step-id="' + String(targetId).replace(/["\\]/g, '') + '"]') : null;
  if (!target && Number.isInteger(noteEvent.stepIndex)) target = list.children[noteEvent.stepIndex];
  if (!target) {
    var active = list.querySelector('.workflow-step.is-active');
    target = active || list.lastElementChild;
  }
  if (!target) return false;
  var details = {};
  try { details = JSON.parse(card.dataset.stepDetails || '{}'); } catch (e) {}
  var id = target.dataset.stepId;
  // Identical repeated SSE notes are idempotent; distinct notes are appended once.
  var prior = details[id] || '';
  if (prior.split('\n\n').indexOf(noteText) === -1) details[id] = prior ? prior + '\n\n' + noteText : noteText;
  card.dataset.stepDetails = JSON.stringify(details);
  var toggle = target.querySelector('.workflow-step-toggle');
  var detail = target.querySelector('.workflow-step-detail');
  if (!toggle) {
    toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'workflow-step-toggle';
    toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Tampilkan keterangan langkah'); toggle.textContent = '···';
    target.appendChild(toggle);
  }
  if (!detail) { detail = document.createElement('blockquote'); detail.className = 'workflow-step-detail'; target.appendChild(detail); }
  detail.textContent = details[id];
  return true;
}

function appendFlowNote(parent, text) {
  if (!parent || !String(text || '').trim()) return null;
  var note = document.createElement('div');
  note.className = 'flow-note md';
  note.innerHTML = renderMarkdown(String(text));
  parent.appendChild(note);
  return note;
}

function timelineSnapshotFrom(wrap) {
  var timelineEl = wrap && wrap.querySelector('.assistant-timeline');
  if (!timelineEl) return null;
  var items = [];
  Array.prototype.forEach.call(timelineEl.children, function (child) {
    if (child.classList.contains('workflow-card')) {
      var steps = null;
      var commands = [];
      try {
        var parsedSteps = JSON.parse(child.dataset.workflowSteps || 'null');
        if (Array.isArray(parsedSteps) && parsedSteps.length) steps = parsedSteps;
      } catch (e) {}
      try {
        var parsedCommands = JSON.parse(child.dataset.commands || '[]');
        if (Array.isArray(parsedCommands)) commands = parsedCommands;
      } catch (e) {}
      var titleEl = child.querySelector('.workflow-title');
      items.push({
        type: 'workflow',
        id: child.dataset.flowId || '',
        title: titleEl ? titleEl.textContent : 'Alur kerja Moody',
        text: child.dataset.workflowText || '',
        steps: steps,
        stepIndex: child.dataset.workflowProgressIndex !== undefined ? Number(child.dataset.workflowProgressIndex) : null,
        commands: commands,
        stepDetails: JSON.parse(child.dataset.stepDetails || '{}'),
        completed: true,
      });
    } else if (child.classList.contains('flow-note')) {
      items.push({
        type: 'note',
        text: child.dataset.rawNote || child.textContent || '',
      });
    }
  });
  return items.length ? items : null;
}

