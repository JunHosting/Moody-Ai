/* Moody AI frontend module: 14-composer-model.js
 * Composer events, coding mode, model selection, and menus.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function attemptSendFromInput() {
  if (!promptEl) return;
  var text = promptEl.value.trim();
  if (!text || state.sending) return;
  var attachments = state.attachments.map(function (a) { return a; });
  promptEl.value = '';
  promptEl.style.height = 'auto';
  state.attachments = [];
  var editOf = state.editingMessageId;
  state.editingMessageId = null;
  renderAttachments();
  sendMessage({ text: text, attachments: attachments, editOf: editOf });
}

if (promptEl) {
  promptEl.addEventListener('input', function () {
    promptEl.style.height = 'auto';
    promptEl.style.height = Math.min(promptEl.scrollHeight, 208) + 'px';
    updateSendButton();
  });

  promptEl.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      attemptSendFromInput();
    }
  });
}

if (sendBtn) {
  sendBtn.addEventListener('click', attemptSendFromInput);
}

function updateCodingControls() {
  if (state.codingMode && !['fullstack-app', 'react-tailwind', 'landing-page', 'node-api'].includes(state.codingStack)) state.codingStack = 'fullstack-app';
  if (codingModeBtn) {
    codingModeBtn.setAttribute('aria-checked', String(state.codingMode));
    codingModeBtn.classList.toggle('bg-emerald-50/80', state.codingMode);
    codingModeBtn.classList.toggle('text-emerald-800', state.codingMode);
  }
  if (codingModeBadge) {
    codingModeBadge.textContent = state.codingMode ? 'On' : 'Off';
    codingModeBadge.className = 'rounded-full px-2 py-0.5 text-[10px] font-semibold ' +
      (state.codingMode ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-500');
  }
  if (codingStackSelect) {
    codingStackSelect.classList.toggle('hidden', !state.codingMode);
    codingStackSelect.value = state.codingStack || 'fullstack-app';
  }
  if (codingModeHint) codingModeHint.classList.toggle('hidden', !state.codingMode);
  var visible = state.codingMode ? state.models.filter(function (item) { return item.coding; }) : state.models;
  if (state.codingMode && !visible.some(function (item) { return item.id === state.model; })) {
    state.model = 'moody-ai-pro';
  }
  try {
    localStorage.setItem('moody-coding-mode', String(state.codingMode));
    localStorage.setItem('moody-coding-stack', state.codingStack || '');
  } catch (e) {}
  renderModelOptions();
  selectModel(state.model);
}

if (codingModeBtn) codingModeBtn.addEventListener('click', function () {
  state.codingMode = !state.codingMode;
  if (state.codingMode && !state.codingStack) state.codingStack = 'fullstack-app';
  if (!state.codingMode) state.codingStack = '';
  updateCodingControls();
  closePlusMenu();
});

if (codingStackSelect) codingStackSelect.addEventListener('change', function () {
  state.codingStack = codingStackSelect.value;
  state.codingMode = Boolean(state.codingStack);
  updateCodingControls();
});

function renderModelOptions() {
  if (!modelOptionsEl) return;
  modelOptionsEl.innerHTML = '';
  var visibleModels = state.codingMode ? state.models.filter(function (m) { return m.coding; }) : state.models;
  visibleModels.forEach(function (m) {
    var item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', String(m.id === state.model));
    item.className = 'flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50';
    item.innerHTML =
      '<div class="min-w-0 flex-1">' +
        '<p class="text-[13px] font-semibold text-stone-800">' + escapeHtml(m.label) + '</p>' +
        '<p class="mt-0.5 text-[11.5px] leading-snug text-stone-400">' + escapeHtml(m.tagline) + '</p>' +
      '</div>' +
      '<svg class="model-check mt-0.5 h-4 w-4 shrink-0 ' + (m.id === state.model ? 'text-emerald-600' : 'text-transparent') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    item.addEventListener('click', function () {
      selectModel(m.id);
      closeModelMenu();
    });
    modelOptionsEl.appendChild(item);
  });
}

function selectModel(id) {
  if (!state.models.some(function (m) { return m.id === id; })) return;
  state.model = id;
  try { localStorage.setItem('moody-model', id); } catch (e) {}
  var label = modelLabel(id) || id;
  if (modelBtnLabel) modelBtnLabel.textContent = label;
  if (headerModelName) headerModelName.textContent = label;
  renderModelOptions();
  updateAttachHint();
}

function openModelMenu() {
  if (modelMenu) modelMenu.classList.remove('hidden');
  if (modelBtn) modelBtn.setAttribute('aria-expanded', 'true');
}

function closeModelMenu() {
  if (modelMenu) modelMenu.classList.add('hidden');
  if (modelBtn) modelBtn.setAttribute('aria-expanded', 'false');
}

function openPlusMenu() {
  if (plusMenu) plusMenu.classList.remove('hidden');
  if (attachBtn) attachBtn.setAttribute('aria-expanded', 'true');
  if (plusIcon) plusIcon.classList.add('rotate-45');
}

function closePlusMenu() {
  if (plusMenu) plusMenu.classList.add('hidden');
  if (attachBtn) attachBtn.setAttribute('aria-expanded', 'false');
  if (plusIcon) plusIcon.classList.remove('rotate-45');
}

if (modelBtn) {
  modelBtn.addEventListener('click', function (event) {
    event.stopPropagation();
    closePlusMenu();
    if (modelMenu) {
      modelMenu.classList.toggle('hidden');
      modelBtn.setAttribute('aria-expanded', String(!modelMenu.classList.contains('hidden')));
    }
  });
}

if (attachBtn) {
  attachBtn.addEventListener('click', function (event) {
    event.stopPropagation();
    closeModelMenu();
    if (plusMenu) {
      if (plusMenu.classList.contains('hidden')) openPlusMenu();
      else closePlusMenu();
    }
  });
}

document.addEventListener('click', function (event) {
  var modelSelectRoot = composer ? composer.querySelector('#model-select-root') : null;
  if (modelSelectRoot && !modelSelectRoot.contains(event.target)) closeModelMenu();
  var plusMenuRoot = composer ? composer.querySelector('#plus-menu-root') : null;
  if (plusMenuRoot && !plusMenuRoot.contains(event.target)) closePlusMenu();
});

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeModelMenu();
    closePlusMenu();
  }
});

