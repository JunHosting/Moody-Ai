/* Moody AI frontend module: 18-workspace-init.js
 * Usage/identity, suggestions, scroll controls, settings navigation, and app startup.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
function fmtTokens(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return String(n);
}

function renderUsage(usage) {
  if (!usage) return;
  var pct = usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;
  var usageText = $('usage-text');
  if (usageText) usageText.textContent = fmtTokens(usage.used) + ' / ' + fmtTokens(usage.limit) + ' tokens';
  var usageEl = $('usage-text');
  if (usageEl) usageEl.title = 'Remaining: ' + Number(usage.remaining).toLocaleString() + ' tokens' + (usage.reserved ? ' (' + Number(usage.reserved).toLocaleString() + ' held for in-progress requests)' : '');
  var bar = $('usage-bar');
  if (bar) {
    bar.style.width = pct + '%';
    bar.className = 'h-full rounded-full transition-all duration-500 ' +
      (pct >= 100 ? 'bg-rose-500' : pct >= 70 ? 'bg-gradient-to-r from-amber-400 to-amber-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500');
  }
}

function renderIdentity() {
  var user = state.user || {};
  var userAvatar = $('user-avatar');
  if (userAvatar) userAvatar.textContent = user.initials || 'M';
  var userName = $('user-name');
  if (userName) userName.textContent = user.name || 'Moody user';
  var userEmail = $('user-email');
  if (userEmail) userEmail.textContent = user.email || '';

  var hour = new Date().getHours();
  var part = hour < 5 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 22 ? 'Good evening' : 'Hello';
  var greeting = $('greeting');
  if (greeting) greeting.textContent = part;
  var greetingName = $('greeting-name');
  if (greetingName) greetingName.textContent = (user.name || 'there').split(/\s+/)[0];
}

var SUGGESTIONS = [
  { icon: 'lightbulb', text: 'Explain quantum computing like I\u2019m five' },
  { icon: 'pen', text: 'Draft a polite follow-up email' },
  { icon: 'coffee', text: 'Brainstorm names for a coffee shop' },
  { icon: 'feather', text: 'Write a haiku about rainy mornings' },
  { icon: 'code', text: 'Build a responsive landing page in HTML' },
  { icon: 'terminal', text: 'Debug a Node.js Express API route' },
];
var SUGGESTION_ICONS = {
  lightbulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  feather: '<path d="M12.67 19a2 2 0 0 0 1.42-.59l4.32-4.32A9.66 9.66 0 0 0 21 7.28V3h-4.28a9.66 9.66 0 0 0-6.81 2.59L3.59 11.91A2 2 0 0 0 3 13.33V19z"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
};

function renderSuggestions() {
  var wrap = $('suggestions');
  if (!wrap) return;
  wrap.innerHTML = '';
  SUGGESTIONS.forEach(function (s) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'flex items-center gap-2.5 rounded-2xl border border-stone-200/80 bg-white/70 px-4 py-3 text-left text-[13px] font-medium text-stone-600 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-white hover:text-stone-900 hover:shadow-md';
    btn.innerHTML =
      '<svg class="h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SUGGESTION_ICONS[s.icon] + '</svg>' +
      '<span class="truncate">' + escapeHtml(s.text) + '</span>';
    btn.addEventListener('click', function () {
      if (promptEl) {
        promptEl.value = s.text;
        promptEl.dispatchEvent(new Event('input'));
        promptEl.focus();
      }
    });
    wrap.appendChild(btn);
  });
}

if (scrollArea) {
  scrollArea.addEventListener('scroll', function () {
    var scrollBottom = $('scroll-bottom');
    if (scrollBottom) scrollBottom.classList.toggle('hidden', nearBottom());
  });
}

var scrollBottomBtn = $('scroll-bottom');
if (scrollBottomBtn) {
  scrollBottomBtn.addEventListener('click', function () { scrollToBottom(); });
}

window.moodyToast = toast;

function goToSettings() {
  window.location.href = withPort('/settings');
}

(async function init() {
  try {
    setActiveNav('home');
    renderSuggestions();
    updateSendButton();
    updateCodingControls();

    var moreBtn = document.getElementById('more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', goToSettings);
    }

    var profileTrigger = document.getElementById('user-profile-trigger');
    if (profileTrigger) {
      profileTrigger.addEventListener('click', goToSettings);
    }

    var results = await Promise.all([
      api('/api/me'),
      api('/api/models'),
      api('/api/history'),
    ]);
    state.user = results[0].user;
    state.models = results[1].models;
    state.conversations = results[2].conversations;
    updateCodingControls();

    renderIdentity();
    renderUsage(results[0].usage);
    renderModelOptions();

    var preferred = state.models.some(function (m) { return m.id === state.model; })
      ? state.model : (state.models[0] && state.models[0].id);
    if (preferred) selectModel(preferred);

    renderRecents();
    var routeId = window.location.pathname.match(/^\/c\/([0-9a-f-]{36})$/i);
    if (routeId) await loadConversation(decodeURIComponent(routeId[1]));
  } catch (err) {
    if (err.status === 401) {
      redirectToLogin();
      return;
    }
    toast('Could not load your workspace: ' + err.message, 'error');
  }
})();
