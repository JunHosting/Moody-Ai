/* Moody AI frontend module: 11-message-errors.js
 * Error notices, model labels, and stop-generation control.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function appendErrorNotice(errorMessage, payload) {
  if (!messagesEl) return;
  messagesEl.querySelectorAll('.error-notice').forEach(function (n) { n.remove(); });

  var wrap = document.createElement('div');
  wrap.className = 'flex gap-3 animate-fade-up error-notice';
  wrap.appendChild(avatarEl('8'));

  var card = document.createElement('div');
  card.className = 'rounded-2xl rounded-tl-md border border-rose-100 bg-rose-50/80 px-4 py-3';

  var msgRow = document.createElement('div');
  msgRow.className = 'flex items-start gap-2 text-rose-700';
  msgRow.innerHTML = '<span class="mt-0.5">' + ICONS.alertCircle + '</span>';

  var msg = document.createElement('p');
  msg.className = 'text-[14px] leading-relaxed';
  msg.textContent = errorMessage;
  msgRow.appendChild(msg);
  card.appendChild(msgRow);

  if (payload) {
    var retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-rose-700 underline decoration-rose-300 underline-offset-2 transition hover:decoration-rose-600';
    retry.innerHTML = ICONS.refresh + '<span>Try again</span>';
    retry.addEventListener('click', function () {
      wrap.remove();
      sendMessage(payload, { retry: true });
    });
    card.appendChild(retry);
  }

  wrap.appendChild(card);
  messagesEl.appendChild(wrap);
  return wrap;
}

function modelLabel(id) {
  var found = state.models.filter(function (m) { return m.id === id; })[0];
  return found ? found.label : null;
}

var stopBtn = document.createElement('button');
stopBtn.type = 'button';
stopBtn.id = 'stop-generating-btn';
stopBtn.className = 'hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-100';
stopBtn.innerHTML = ICONS.stop + '<span>Stop generating</span>';
if (sendBtn && sendBtn.parentElement) sendBtn.parentElement.insertBefore(stopBtn, sendBtn);
stopBtn.addEventListener('click', function () {
  if (state.abortController) state.abortController.abort();
});

