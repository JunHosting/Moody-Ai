/* Moody AI frontend module: 06-chat-view.js
 * Conversation URL/view transitions and user-message rendering.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function syncConversationUrl(id) {
  var target = id ? '/c/' + encodeURIComponent(id) : '/';
  if (window.location.pathname !== target) {
    try { window.history.replaceState({ conversationId: id || null }, '', target); } catch (e) {}
  }
}

function enterChatView() {
  if (hero) hero.classList.add('hidden');
  if (chatSection) {
    chatSection.classList.remove('hidden');
    chatSection.classList.add('flex');
  }
  var inputDock = $('input-dock');
  if (inputDock) inputDock.classList.remove('hidden');

  var slot = $('dock-input-slot');
  var hSlot = $('hero-input-slot');
  if (hSlot) hSlot.innerHTML = '';
  if (slot && composer) {
    slot.innerHTML = '';
    slot.appendChild(composer);
  }
}

function enterHomeView() {
  if (chatSection) {
    chatSection.classList.add('hidden');
    chatSection.classList.remove('flex');
  }
  var inputDock = $('input-dock');
  if (inputDock) inputDock.classList.add('hidden');
  if (hero) hero.classList.remove('hidden');

  var dSlot = $('dock-input-slot');
  var slot = $('hero-input-slot');
  if (dSlot) dSlot.innerHTML = '';
  if (slot && composer) {
    slot.innerHTML = '';
    slot.appendChild(composer);
  }
  scrollToBottom(true);
}

function appendUserMessage(msg) {
  if (!messagesEl) return;
  var wrap = document.createElement('div');
  wrap.className = 'user-message flex justify-end animate-fade-up';
  wrap.dataset.messageId = msg.id || '';
  wrap.dataset.content = msg.content || '';
  wrap.dataset.attachments = JSON.stringify(msg.attachments || []);

  var col = document.createElement('div');
  col.className = 'max-w-[85%] sm:max-w-[78%]';

  (msg.attachments || []).forEach(function (raw) {
    var att = typeof raw === 'string' ? { name: 'Image attachment', dataUrl: raw, mimeType: 'image/jpeg' } : raw;
    var dataUrl = att && att.dataUrl ? att.dataUrl : (typeof raw === 'string' ? raw : '');
    var mimeType = att && att.mimeType ? att.mimeType : ((dataUrl.match(/^data:([^;,]+)/) || [])[1] || 'application/octet-stream');
    if (/^image\//i.test(mimeType) && dataUrl) {
      var img = document.createElement('img');
      img.src = dataUrl;
      img.alt = att.name || 'Attached image';
      img.className = 'mb-2 max-h-40 max-w-full rounded-xl border border-stone-200 object-cover';
      col.appendChild(img);
    } else {
      var fileCard = document.createElement('div');
      fileCard.className = 'mb-2 flex max-w-full items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-left';
      var icon = document.createElement('span');
      icon.textContent = (String(att.name || 'FILE').split('.').pop() || 'FILE').slice(0, 5).toUpperCase();
      icon.className = 'rounded-md bg-white/15 px-2 py-1 text-[9px] font-bold';
      var fileName = document.createElement('span');
      fileName.textContent = att.name || 'Attached file';
      fileName.className = 'min-w-0 truncate text-[11px]';
      fileCard.appendChild(icon);
      fileCard.appendChild(fileName);
      col.appendChild(fileCard);
    }
  });

  var bubble = document.createElement('div');
  bubble.className = 'whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-stone-900 px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm';
  bubble.textContent = msg.content;
  col.appendChild(bubble);

  var actions = document.createElement('div');
  actions.className = 'mt-1.5 flex justify-end';
  var edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-400 transition hover:bg-stone-100 hover:text-stone-700';
  edit.innerHTML = ICONS.edit + '<span>Edit</span>';
  edit.addEventListener('click', function () {
    if (!promptEl || state.sending) return;
    promptEl.value = msg.content || '';
    state.editingMessageId = msg.id;
    state.attachments = (msg.attachments || []).map(function (item) { return typeof item === 'string' ? { name: 'image', mimeType: 'image/jpeg', dataUrl: item, size: 0 } : item; });
    renderAttachments();
    promptEl.dispatchEvent(new Event('input'));
    promptEl.focus();
    toast('Edit the message, then send to continue from that point.');
  });
  actions.appendChild(edit);
  col.appendChild(actions);

  var meta = document.createElement('p');
  meta.className = 'mt-1.5 text-right text-[11px] text-stone-400';
  meta.textContent = clockTime(msg.createdAt || Date.now());
  col.appendChild(meta);

  wrap.appendChild(col);
  messagesEl.appendChild(wrap);
  return wrap;
}

