/* Moody AI frontend module: 02-shared-ui.js
 * HTML escaping, time labels, toast, scrolling, avatars, and Markdown rendering.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function relTime(ts) {
  var diff = Date.now() - Number(ts);
  var m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm ago';
  var h = Math.floor(m / 60);
  if (h < 24) return h + 'h ago';
  var d = Math.floor(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return d + 'd ago';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function clockTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function toast(message, type) {
  var toastsEl = $('toasts');
  if (!toastsEl) return;
  var el = document.createElement('div');
  var palette = 'border-stone-200 bg-white/90 text-stone-700';
  var iconHtml = ICONS.info;
  if (type === 'success') {
    palette = 'border-emerald-200 bg-emerald-50/95 text-emerald-700';
    iconHtml = ICONS.checkCircle;
  }
  if (type === 'error') {
    palette = 'border-rose-200 bg-rose-50/95 text-rose-700';
    iconHtml = ICONS.alertCircle;
  }
  el.className = 'pointer-events-auto flex items-center gap-2 animate-fade-up rounded-full border px-4 py-2 text-[13px] font-medium shadow-lg backdrop-blur transition-all duration-200 ' + palette;
  el.setAttribute('role', 'status');
  el.innerHTML = iconHtml + '<span>' + escapeHtml(message) + '</span>';
  toastsEl.appendChild(el);
  setTimeout(function () {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(function () { el.remove(); }, 220);
  }, 2600);
}

function nearBottom() {
  if (!scrollArea) return false;
  return scrollArea.scrollHeight - scrollArea.scrollTop - scrollArea.clientHeight < 160;
}

function scrollToBottom(instant) {
  if (!scrollArea) return;
  if (instant) scrollArea.scrollTop = scrollArea.scrollHeight;
  else scrollArea.scrollTo({ top: scrollArea.scrollHeight, behavior: 'smooth' });
}

function avatarEl(size) {
  var wrap = document.createElement('div');
  wrap.className = 'flex h-' + size + ' w-' + size + ' shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-sm';
  wrap.innerHTML = '<img src="https://chat.junofficial.biz.id/moody.jpg" alt="Moody" class="h-full w-full object-cover" />';
  return wrap;
}

var purifyHookAdded = false;
function renderMarkdown(text) {
  if (window.marked && window.DOMPurify) {
    try {
      if (!purifyHookAdded) {
        DOMPurify.addHook('afterSanitizeAttributes', function (node) {
          if (node.tagName === 'A') {
            node.setAttribute('target', '_blank');
            node.setAttribute('rel', 'noopener noreferrer');
          }
        });
        purifyHookAdded = true;
      }
      marked.use({ gfm: true, breaks: true });
      return DOMPurify.sanitize(marked.parse(String(text)));
    } catch (e) {}
  }
  return '<p>' + escapeHtml(text).replace(/\n/g, '<br>') + '</p>';
}

