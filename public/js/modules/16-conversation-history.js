/* Moody AI frontend module: 16-conversation-history.js
 * Conversation cache, recent history, load/delete, and new-chat behavior.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function upsertConversation(conv) {
  var existing = state.conversations.filter(function (c) { return c.id === conv.id; })[0];
  if (existing) {
    existing.title = conv.title || existing.title;
    existing.updatedAt = conv.updatedAt || existing.updatedAt;
  } else {
    state.conversations.unshift(Object.assign({ title: 'New chat', messageCount: 0 }, conv));
  }
  state.conversations.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
}

function renderRecents() {
  if (!recentsEl) return;
  recentsEl.innerHTML = '';
  if (!state.conversations.length) {
    var empty = document.createElement('li');
    empty.className = 'px-3 py-6 text-center text-[12px] leading-relaxed text-stone-400';
    empty.textContent = 'No conversations yet — start one above.';
    recentsEl.appendChild(empty);
    return;
  }
  state.conversations.forEach(function (conv) {
    var li = document.createElement('li');
    var isActive = conv.id === state.conversationId;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ' +
      (isActive ? 'bg-emerald-50/80 text-stone-900 ring-1 ring-emerald-200/70' : 'text-stone-600 hover:bg-stone-100/80');
    btn.setAttribute('aria-label', 'Open conversation: ' + conv.title);
    btn.setAttribute('aria-current', isActive ? 'true' : 'false');

    btn.innerHTML =
      '<svg class="h-4 w-4 shrink-0 ' + (isActive ? 'text-emerald-600' : 'text-stone-400') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
      '<span class="min-w-0 flex-1">' +
        '<span class="block truncate text-[13px] font-medium">' + escapeHtml(conv.title) + '</span>' +
        '<span class="block text-[11px] text-stone-400">' + relTime(conv.updatedAt) + '</span>' +
      '</span>';

    var del = document.createElement('span');
    del.setAttribute('role', 'button');
    del.setAttribute('tabindex', '0');
    del.setAttribute('aria-label', 'Delete conversation: ' + conv.title);
    del.className = 'shrink-0 rounded-lg p-1.5 text-stone-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 focus:opacity-100 group-hover:opacity-100';
    del.innerHTML = '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
    del.addEventListener('click', function (event) {
      event.stopPropagation();
      deleteConversation(conv.id);
    });
    del.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); deleteConversation(conv.id); }
    });

    btn.appendChild(del);
    btn.addEventListener('click', function () { loadConversation(conv.id); });
    li.appendChild(btn);
    recentsEl.appendChild(li);
  });
}

async function loadConversation(id) {
  if (state.sending) { toast('Please wait for Moody to finish replying.'); return; }
  try {
    var data = await api('/api/conversation/' + id);
    state.conversationId = id;
    syncConversationUrl(id);
    if (messagesEl) messagesEl.innerHTML = '';
    data.messages.forEach(function (m) {
      if (m.role === 'user') appendUserMessage(m);
      else appendAssistantMessage(m);
    });
    var lastAssistant = data.messages.slice().reverse().find(function (item) { return item.role === 'assistant'; });
    if (lastAssistant && extractPreviewBlocks(lastAssistant.content).length) {
      previewState.messageKey = 'history-' + id;
      previewState.closedByUser = false;
      schedulePreviewUpdate(lastAssistant.content, 'Conversation preview', previewState.messageKey);
    }
    refreshRegenerateControls();
    enterChatView();
    setHeaderTitle(data.conversation.title);
    renderRecents();
    closeSidebar();
    scrollToBottom(true);
  } catch (err) {
    if (err.status === 404) {
      state.conversationId = null;
      syncConversationUrl(null);
      if (messagesEl) messagesEl.innerHTML = '';
      setHeaderTitle('New chat');
      enterHomeView();
      renderRecents();
    }
    toast(err.message, 'error');
  }
}

async function deleteConversation(id) {
  try {
    await api('/api/conversation/' + id, { method: 'DELETE' });
    state.conversations = state.conversations.filter(function (c) { return c.id !== id; });
    if (state.conversationId === id) {
      state.conversationId = null;
      syncConversationUrl(null);
      if (messagesEl) messagesEl.innerHTML = '';
      setHeaderTitle('New chat');
      enterHomeView();
    }
    renderRecents();
    toast('Conversation deleted', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function setHeaderTitle(title) {
  if (headerTitle) headerTitle.textContent = title;
}

function startNewChat() {
  if (state.sending) { toast('Please wait for Moody to finish replying.'); return; }
  state.conversationId = null;
  syncConversationUrl(null);
  if (messagesEl) messagesEl.innerHTML = '';
  setHeaderTitle('New chat');
  enterHomeView();
  renderRecents();
  closeSidebar();
  if (promptEl) promptEl.focus();
}

var newProjectBtn = $('new-project');
if (newProjectBtn) {
  newProjectBtn.addEventListener('click', startNewChat);
}

document.querySelectorAll('.nav-item[data-nav="home"]').forEach(function (item) {
  item.addEventListener('click', function () {
    setActiveNav('home');
    startNewChat();
  });
});

