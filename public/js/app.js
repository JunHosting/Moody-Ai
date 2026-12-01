'use strict';

var GATEWAY_PORT = (function () {
  try { return sessionStorage.getItem('xtp') || ''; } catch (e) { return ''; }
})();

function withPort(url) {
  if (!GATEWAY_PORT) return url;
  return url + (url.indexOf('?') === -1 ? '?' : '&') + 'XTransformPort=' + GATEWAY_PORT;
}

var ICONS = {
  play: '<svg class="h-3 w-3 inline-block shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  copy: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  check: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  edit: '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  refresh: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  stop: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  chevronDown: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  alertCircle: '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>',
  checkCircle: '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
  info: '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
  code: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  sparkles: '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>',
};

var refreshInFlight = null;
var authGeneration = 0;
var authRefreshFailed = false;
var loginRedirecting = false;

function redirectToLogin() {
  if (loginRedirecting || window.location.pathname === '/login') return;
  loginRedirecting = true;
  var returnTo = window.location.pathname + window.location.search + window.location.hash;
  if (!returnTo || returnTo.charAt(0) !== '/' || returnTo.indexOf('//') === 0) returnTo = '/';
  window.location.replace(withPort('/login?returnTo=' + encodeURIComponent(returnTo)));
}

function refreshSession() {
  if (authRefreshFailed) return Promise.resolve(false);
  if (!refreshInFlight) {
    refreshInFlight = (async function () {
      try {
        var response = await fetch(withPort('/api/auth/refresh'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Accept': 'application/json' },
        });
        if (response.ok) { authGeneration += 1; }
        else { authRefreshFailed = true; }
        return response.ok;
      } catch (error) {
        authRefreshFailed = true;
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function api(path, options) {
  options = options || {};
  if (options.body && typeof options.body === 'string') {
    options.headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  }
  var requestOptions = Object.assign({ credentials: 'same-origin' }, options);
  var requestAuthGeneration = authGeneration;
  var res;
  try {
    res = await fetch(withPort(path), requestOptions);
    if (res.status === 401 && path !== '/api/auth/refresh' && path !== '/api/login' && path !== '/api/logout') {
      if (res.body && res.body.cancel) { try { await res.body.cancel(); } catch (e) {} }
      var refreshed = requestAuthGeneration !== authGeneration || await refreshSession();
      if (refreshed) {
        res = await fetch(withPort(path), requestOptions);
        if (res.status === 401) redirectToLogin();
      } else {
        redirectToLogin();
      }
    }
  } catch (e) {
    if (e && e.status) throw e;
    throw new Error('Network error — please check your connection.');
  }
  var data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) {
    var err = new Error(data && data.error ? data.error : 'Request failed (' + res.status + ')');
    err.status = res.status;
    throw err;
  }
  return data;
}

function readStoredStringArray(key) {
  try {
    var value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value.filter(function (item) { return typeof item === 'string'; }) : [];
  } catch (e) { return []; }
}


var state = {
  user: null,
  models: [],
  conversations: [],
  conversationId: null,
  model: localStorage.getItem('moody-model') || 'moody-ai-pro',
  codingMode: localStorage.getItem('moody-coding-mode') === 'true',
  codingStack: localStorage.getItem('moody-coding-stack') || '',
  skillsCatalog: [],
  activeSkills: readStoredStringArray('moody-active-skills'),
  persona: localStorage.getItem('moody-persona') || 'Default',
  timeZone: localStorage.getItem('moody-timezone') || 'Asia/Jakarta',
  attachments: [],
  sending: false,
  abortController: null,
  generationStatus: 'completed',
  activeRequestId: null,
  editingMessageId: null,
  lastSendFingerprint: null,
  lastSendAt: 0,
};

var $ = function (id) { return document.getElementById(id); };

var sidebar = $('sidebar'), sidebarOverlay = $('sidebar-overlay');
var scrollArea = $('scroll-area'), hero = $('hero'), chatSection = $('chat');
var messagesEl = $('messages'), recentsEl = $('recents');
var headerTitle = $('header-title'), headerModelName = $('header-model-name');

var composerTemplate = $('composer-template');
var composer = composerTemplate ? composerTemplate.content.firstElementChild.cloneNode(true) : null;

var heroInputSlot = $('hero-input-slot');
var dockInputSlot = $('dock-input-slot');
if (dockInputSlot) dockInputSlot.innerHTML = '';
if (heroInputSlot && composer) {
  heroInputSlot.innerHTML = '';
  heroInputSlot.appendChild(composer);
}

var promptEl = composer ? composer.querySelector('#prompt') : null;
var sendBtn = composer ? composer.querySelector('#send-btn') : null;
var attachBtn = composer ? composer.querySelector('#attach-btn') : null;
var plusIcon = composer ? composer.querySelector('#plus-icon') : null;
var plusMenu = composer ? composer.querySelector('#plus-menu') : null;
var menuPhotoBtn = composer ? composer.querySelector('#menu-photo-btn') : null;
var menuFilesBtn = composer ? composer.querySelector('#menu-files-btn') : null;
var attachmentsEl = composer ? composer.querySelector('#attachments') : null;
var attachHint = composer ? composer.querySelector('#attach-hint') : null;
var modelBtn = composer ? composer.querySelector('#model-btn') : null;
var modelMenu = composer ? composer.querySelector('#model-menu') : null;
var modelOptionsEl = composer ? composer.querySelector('#model-options') : null;
var modelBtnLabel = composer ? composer.querySelector('#model-btn-label') : null;
var codingModeBtn = composer ? composer.querySelector('#coding-mode-btn') : null;
var codingModeBadge = composer ? composer.querySelector('#coding-mode-badge') : null;
var codingStackSelect = composer ? composer.querySelector('#coding-stack-select') : null;
var codingModeHint = composer ? composer.querySelector('#coding-mode-hint') : null;
var skillsControlRoot = composer ? composer.querySelector('#skills-control-root') : null;
var skillsBtn = composer ? composer.querySelector('#skills-btn') : null;
var skillsCount = composer ? composer.querySelector('#skills-count') : null;
var skillsPopover = composer ? composer.querySelector('#skills-popover') : null;
var skillsListEl = composer ? composer.querySelector('#skills-list') : null;
var skillsStatus = composer ? composer.querySelector('#skills-status') : null;
var skillsCloseBtn = composer ? composer.querySelector('#skills-close-btn') : null;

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

var PREVIEW_LANGUAGES = new Set(['html', 'htm', 'css', 'tailwind', 'tailwindcss', 'js', 'javascript', 'mjs', 'jsx', 'tsx', 'ts', 'typescript', 'react']);
var previewPanel = $('preview-panel');
var previewFrame = $('preview-frame');
var previewTitle = $('preview-title');
var previewState = { markdown: '', srcdoc: '', closedByUser: false, messageKey: '', timer: null };
var previewReload = $('preview-reload');
var previewFullscreen = $('preview-fullscreen');
var previewClose = $('preview-close');
var previewResize = $('preview-resize');
var previewMinWidth = 300;
var previewPreferredWidth = 0;
try { previewPreferredWidth = Number(localStorage.getItem('moody-preview-width')) || 0; } catch (e) {}
function previewMaxWidth() {
  var root = $('app');
  var sidebarWidth = isDesktopLayout() && sidebar && !sidebar.classList.contains('sidebar-hidden') ? sidebar.getBoundingClientRect().width : 0;
  var mainMinimum = window.innerWidth <= 900 ? 240 : 360;
  return Math.max(previewMinWidth, Math.min(960, Math.floor((root ? root.clientWidth : window.innerWidth) - sidebarWidth - mainMinimum)));
}
function setPreviewWidth(width, persist) {
  if (!previewPanel) return;
  var min = window.innerWidth <= 900 ? 280 : 320;
  previewMinWidth = min;
  var max = previewMaxWidth();
  var next = Math.max(min, Math.min(max, Math.round(width)));
  var root = $('app');
  if (root) root.style.setProperty('--preview-width', next + 'px');
  if (previewResize) {
    previewResize.setAttribute('aria-valuemin', String(min));
    previewResize.setAttribute('aria-valuemax', String(max));
    previewResize.setAttribute('aria-valuenow', String(next));
  }
  if (persist) { try { localStorage.setItem('moody-preview-width', String(next)); } catch (e) {} }
  return next;
}
if (previewResize) {
  var previewRoot = $('app');
  setPreviewWidth(previewPreferredWidth > 0 ? previewPreferredWidth : (previewRoot ? previewRoot.clientWidth : window.innerWidth) * 0.42, false);
  var resizeStart = null;
  previewResize.addEventListener('pointerdown', function (event) {
    if (window.innerWidth <= 640 || !previewPanel.classList.contains('is-open')) return;
    resizeStart = { x: event.clientX, width: previewPanel.getBoundingClientRect().width };
    previewResize.setPointerCapture && previewResize.setPointerCapture(event.pointerId);
    document.body.classList.add('is-resizing-preview');
    event.preventDefault();
  });
  previewResize.addEventListener('pointermove', function (event) {
    if (!resizeStart) return;
    setPreviewWidth(resizeStart.width + resizeStart.x - event.clientX, false);
  });
  function finishPreviewResize() {
    if (!resizeStart) return;
    resizeStart = null;
    document.body.classList.remove('is-resizing-preview');
    var width = previewPanel.getBoundingClientRect().width;
    setPreviewWidth(width, true);
  }
  previewResize.addEventListener('pointerup', finishPreviewResize);
  previewResize.addEventListener('pointercancel', finishPreviewResize);
  previewResize.addEventListener('keydown', function (event) {
    var current = previewPanel.getBoundingClientRect().width;
    var next = current;
    if (event.key === 'ArrowLeft') next += 24;
    else if (event.key === 'ArrowRight') next -= 24;
    else if (event.key === 'Home') next = 320;
    else if (event.key === 'End') next = previewMaxWidth();
    else return;
    event.preventDefault();
    setPreviewWidth(next, true);
  });
  previewResize.addEventListener('dblclick', function () {
    var root = $('app');
    setPreviewWidth((root ? root.clientWidth : window.innerWidth) * 0.42, true);
  });
}
window.addEventListener('resize', function () {
  if (previewPanel && previewPanel.classList.contains('is-open')) setPreviewWidth(previewPanel.getBoundingClientRect().width, false);
});
if (previewReload) previewReload.addEventListener('click', function () {
  if (previewFrame && previewState.srcdoc) previewFrame.srcdoc = previewState.srcdoc;
});
if (previewFullscreen) previewFullscreen.addEventListener('click', function () {
  if (previewPanel && previewPanel.requestFullscreen) previewPanel.requestFullscreen().catch(function () {});
});
if (previewClose) previewClose.addEventListener('click', function () { setPreviewOpen(false); });

function extractPreviewBlocks(markdown) {
  var blocks = [];
  var expression = /```([a-zA-Z0-9_+.-]*)[^\S\r\n]*\r?\n([\s\S]*?)(?:\r?\n```|$)/g;
  var match;
  while ((match = expression.exec(String(markdown || ''))) !== null) {
    var language = (match[1] || '').toLowerCase();
    if (PREVIEW_LANGUAGES.has(language)) blocks.push({ language: language, code: match[2] || '' });
  }
  return blocks;
}

function escapeScriptContent(value) {
  return String(value || '').replace(/<\/script/gi, '<\\/script');
}

function escapeStyleContent(value) {
  return String(value || '').replace(/<\/style/gi, '<\\/style');
}

function buildPreviewDocument(markdown) {
  var blocks = extractPreviewBlocks(markdown);
  if (!blocks.length) return null;
  var htmlBlock = blocks.find(function (block) { return block.language === 'html' || block.language === 'htm'; });
  var css = blocks.filter(function (block) { return block.language === 'css' || block.language === 'tailwind' || block.language === 'tailwindcss'; }).map(function (block) { return block.code; }).join('\n');
  var jsBlocks = blocks.filter(function (block) { return block.language === 'js' || block.language === 'javascript' || block.language === 'mjs'; });
  var hasInlineCss = /<style[\s>]/i.test(htmlBlock ? htmlBlock.code : '');
  var hasInlineJs = /<script[\s>]/i.test(htmlBlock ? htmlBlock.code : '');
  var reactBlocks = blocks.filter(function (block) { return ['jsx', 'tsx', 'ts', 'typescript', 'react'].includes(block.language); });
  var hasReact = reactBlocks.length > 0;
  var html = htmlBlock ? htmlBlock.code : (hasReact ? '<main id="moody-react-root"></main>' : '<main id="app" class="preview-root"></main>');
  var reactCode = reactBlocks.map(function (block) { return block.code; }).join('\n\n');
  var csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdnjs.cloudflare.com https://unpkg.com; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'">`;
  var baseStyles = '<style>html,body{min-height:100%;margin:0}body{font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}*{box-sizing:border-box}img,video,canvas,svg{max-width:100%}</style>';
  if (!/^\s*<!doctype|^\s*<html[\s>]/i.test(html)) html = '<!doctype html><html><head></head><body>' + html + '</body></html>';
  if (!/<head[\s>]/i.test(html)) html = html.replace(/<html([^>]*)>/i, '<html$1><head></head>');
  if (!/<body[\s>]/i.test(html)) html = html.replace(/<\/html>/i, '<body></body></html>');
  var headInsert = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + csp + baseStyles + '<script src="https://cdn.tailwindcss.com"></script>' + (hasReact ? '<script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script><script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script><script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.25.6/babel.min.js"></script>' : '') + (css && !hasInlineCss ? '<style>' + escapeStyleContent(css) + '</style>' : '');
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, headInsert + '</head>');
  else html = html.replace(/<body[\s>]/i, '<head>' + headInsert + '</head><body');

  var bodyInsert = '';
  if (hasReact) {
    if (!/id=["']moody-react-root["']/.test(html)) bodyInsert += '<div id="moody-react-root"></div>';
    var normalizedReact = reactCode
      .replace(/^\s*import\s+[^;]+;?\s*$/gm, '')
      .replace(/export\s+default\s+function\s+(\w+)/g, 'function $1')
      .replace(/export\s+default\s+(\w+)\s*;?/g, '')
      .replace(/(?<![\w.])useState\s*\(/g, 'React.useState(')
      .replace(/(?<![\w.])useEffect\s*\(/g, 'React.useEffect(')
      .replace(/(?<![\w.])useMemo\s*\(/g, 'React.useMemo(')
      .replace(/(?<![\w.])useCallback\s*\(/g, 'React.useCallback(')
      .replace(/(?<![\w.])useRef\s*\(/g, 'React.useRef(');
    bodyInsert += '<script type="text/babel" data-presets="env,react,typescript">' + escapeScriptContent(normalizedReact) + '\n;(() => { const Root = (typeof App !== "undefined" && App) || (typeof app !== "undefined" && app) || (typeof defaultExport !== "undefined" && defaultExport); if (Root && typeof Root === "function" && !/ReactDOM\.createRoot|ReactDOM\.render/.test(' + JSON.stringify(normalizedReact) + ')) { ReactDOM.createRoot(document.getElementById("moody-react-root")).render(React.createElement(Root)); } })();</script>';
  }
  if (!hasInlineJs) jsBlocks.forEach(function (block) {
    bodyInsert += '<script>' + escapeScriptContent(block.code) + '</script>';
  });
  if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, bodyInsert + '</body>');
  else html += bodyInsert;
  return html;
}

function setPreviewOpen(open) {
  if (!previewPanel) return;
  previewPanel.classList.toggle('is-open', Boolean(open));
  previewPanel.setAttribute('aria-hidden', String(!open));
  var appRoot = $('app');
  if (appRoot) appRoot.classList.toggle('preview-open', Boolean(open));
  if (!open) previewState.closedByUser = true;
}

function renderPreview(markdown, title) {
  var srcdoc = buildPreviewDocument(markdown);
  if (!srcdoc || !previewFrame) return false;
  previewState.markdown = markdown;
  previewState.srcdoc = srcdoc;
  previewFrame.srcdoc = srcdoc;
  if (previewTitle) previewTitle.textContent = title || 'Rendered from Moody\u2019s latest code response';
  return true;
}

function openLivePreview(markdown, title) {
  previewState.closedByUser = false;
  if (renderPreview(markdown, title)) setPreviewOpen(true);
}

function schedulePreviewUpdate(markdown, title, messageKey) {
  var blocks = extractPreviewBlocks(markdown);
  if (!blocks.length) return;
  if (previewState.messageKey !== messageKey) {
    previewState.messageKey = messageKey;
    previewState.closedByUser = false;
  }
  if (!previewPanel || (!previewPanel.classList.contains('is-open') && previewState.closedByUser)) return;
  if (previewState.timer) clearTimeout(previewState.timer);
  previewState.timer = setTimeout(function () {
    renderPreview(markdown, title);
  }, 320);
}

function addPreviewButton(pre, code, markdown, language) {
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'code-preview inline-flex items-center gap-1';
  btn.innerHTML = ICONS.play + '<span>Live Preview</span>';
  btn.addEventListener('click', function () {
    openLivePreview(markdown || ('```' + language + '\n' + code + '\n```'), language.toUpperCase() + ' code preview');
  });
  return btn;
}

function decorateCodeBlocks(container, markdown) {
  container.querySelectorAll('pre').forEach(function (pre) {
    if (pre.dataset.decorated === 'true') return;
    pre.dataset.decorated = 'true';
    var code = pre.querySelector('code');
    var languageMatch = code && code.className.match(/language-([\w+.-]+)/);
    var language = languageMatch ? languageMatch[1].toLowerCase() : 'code';
    var source = code || pre;
    var raw = source.textContent || '';
    var lineCount = Math.max(1, raw.replace(/\n$/, '').split('\n').length);
    var shell = document.createElement('div');
    shell.className = 'code-block-shell';
    if (lineCount > 6) shell.classList.add('has-overflow');
    var toolbar = document.createElement('div');
    toolbar.className = 'code-toolbar';
    var languageBadge = document.createElement('span');
    languageBadge.className = 'code-language';
    languageBadge.innerHTML = ICONS.code + '<span>' + escapeHtml(language) + '</span>';
    var actions = document.createElement('div');
    actions.className = 'code-toolbar-actions';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'code-expand';
    toggle.textContent = 'Expand';
    toggle.hidden = lineCount <= 6;
    var copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'code-copy inline-flex items-center gap-1';
    copy.innerHTML = ICONS.copy + '<span>Copy</span>';
    var viewport = document.createElement('div');
    viewport.className = 'code-block-viewport' + (lineCount > 6 ? ' is-preview' : '');
    toggle.addEventListener('click', function () {
      var expanded = viewport.classList.toggle('is-expanded');
      viewport.classList.toggle('is-preview', !expanded && lineCount > 6);
      toggle.textContent = expanded ? 'Collapse' : 'Expand';
    });
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(raw).then(function () {
        copy.innerHTML = ICONS.check + '<span>Copied</span>';
        setTimeout(function () { copy.innerHTML = ICONS.copy + '<span>Copy</span>'; }, 1400);
      }).catch(function () { toast('Could not copy — please copy manually.', 'error'); });
    });
    actions.appendChild(toggle);
    actions.appendChild(copy);
    toolbar.appendChild(languageBadge);
    toolbar.appendChild(actions);
    var parent = pre.parentNode;
    parent.insertBefore(shell, pre);
    shell.appendChild(toolbar);
    shell.appendChild(viewport);
    viewport.appendChild(pre);
    if (PREVIEW_LANGUAGES.has(language)) {
      var quickActions = document.createElement('div');
      quickActions.className = 'code-quick-actions';
      quickActions.appendChild(addPreviewButton(pre, raw, markdown, language));
      shell.parentNode.insertBefore(quickActions, shell.nextSibling);
    }
  });
}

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

function createWorkflowCard(parent, initialText, initialStatus) {
  var card = document.createElement('section');
  card.className = 'workflow-card';
  card.dataset.workflowText = '';
  card.dataset.commands = '[]';
  card.dataset.stepDetails = '{}';
  var header = document.createElement('button');
  header.type = 'button';
  header.className = 'workflow-header';
  header.setAttribute('aria-expanded', 'true');
  header.innerHTML = '<span class="flow-spinner"></span><span class="workflow-pulse"></span><span class="workflow-title">Moody activity</span><span class="workflow-status">Menyiapkan</span><span class="workflow-chevron inline-flex items-center">' + ICONS.chevronDown + '</span>';
  var body = document.createElement('div');
  body.className = 'workflow-body';
  var list = document.createElement('div');
  list.className = 'workflow-steps';
  var thinkingList = document.createElement('div');
  thinkingList.className = 'flow-thinking-list';
  card.dataset.flowNotes = '[]';
  var cmdList = document.createElement('div');
  cmdList.className = 'flow-cmd-list hidden';
  body.appendChild(list);
  body.appendChild(thinkingList);
  var terminalHeading = document.createElement('div');
  terminalHeading.className = 'flow-terminal-heading hidden';
  terminalHeading.textContent = 'Terminal execution';
  body.appendChild(terminalHeading);
  body.appendChild(cmdList);
  header.addEventListener('click', function () {
    var expanded = header.getAttribute('aria-expanded') === 'true';
    header.setAttribute('aria-expanded', String(!expanded));
    card.classList.toggle('is-collapsed', expanded);
  });
  // Delegation keeps each step toggle working when streaming updates rebuild step contents.
  list.addEventListener('click', function (event) {
    var toggle = event.target.closest('.workflow-step-toggle');
    if (!toggle || !list.contains(toggle)) return;
    var step = toggle.closest('.workflow-step');
    if (!step || !step.querySelector('.workflow-step-detail')) return;
    var expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    toggle.setAttribute('aria-label', (expanded ? 'Tampilkan' : 'Sembunyikan') + ' keterangan langkah');
    step.classList.toggle('has-open-detail', !expanded);
  });
  card.appendChild(header);
  card.appendChild(body);
  if (parent) parent.appendChild(card);
  if (initialText) updateWorkflowCard(card, { text: initialText, status: initialStatus || 'active' });
  return card;
}

function renderWorkflowCommands(card) {
  var cmdList = card.querySelector('.flow-cmd-list');
  var terminalHeading = card.querySelector('.flow-terminal-heading');
  if (!cmdList) return;
  var commands = [];
  try { commands = JSON.parse(card.dataset.commands || '[]'); } catch (e) {}
  if (!commands.length) {
    cmdList.classList.add('hidden');
    if (terminalHeading) terminalHeading.classList.add('hidden');
    cmdList.innerHTML = '';
    return;
  }
  cmdList.classList.remove('hidden');
  if (terminalHeading) terminalHeading.classList.remove('hidden');
  cmdList.innerHTML = '';
  commands.forEach(function (item) {
    var box = document.createElement('div');
    box.className = 'flow-cmd-item';
    var bar = document.createElement('div');
    bar.className = 'flow-cmd-bar';
    var promptSpan = document.createElement('span');
    promptSpan.className = 'flow-cmd-prompt';
    promptSpan.textContent = '$';
    var cmdSpan = document.createElement('span');
    cmdSpan.className = 'flow-cmd-text';
    cmdSpan.textContent = item.command || '';
    var badge = document.createElement('span');
    var st = item.status || 'done';
    badge.className = 'flow-cmd-badge ' + (st === 'running' ? 'is-running' : st === 'error' ? 'is-err' : 'is-ok');
    badge.textContent = st === 'running' ? 'Running' : st === 'error' ? 'ERR' : 'OK';
    if (st === 'error') badge.title = 'Command exited with code ' + (item.exitCode != null ? item.exitCode : '1');
    bar.appendChild(promptSpan);
    bar.appendChild(cmdSpan);
    bar.appendChild(badge);
    box.appendChild(bar);
    if (item.output) {
      var pre = document.createElement('pre');
      pre.className = 'flow-cmd-output';
      pre.textContent = item.output;
      box.appendChild(pre);
    }
    cmdList.appendChild(box);
  });
}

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
  if (statusEl) statusEl.textContent = status === 'complete' ? 'Selesai' : status === 'retrying' ? 'Mencoba kembali' : status === 'continuing' ? 'Melanjutkan' : 'Sedang dikerjakan';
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
  var noteText = String(noteEvent.text || noteEvent.note || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\`*_~#>|]/g, '')
    .replace(/^\s*(?:[-+]\s+|\d+[.)]\s+)/gm, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!noteText) return false;
  var notes = [];
  try { notes = JSON.parse(card.dataset.flowNotes || '[]'); } catch (e) {}
  if (!Array.isArray(notes)) notes = [];
  if (notes.indexOf(noteText) !== -1) return true;
  notes.push(noteText);
  card.dataset.flowNotes = JSON.stringify(notes);
  var list = card.querySelector('.flow-thinking-list');
  if (!list) {
    list = document.createElement('div');
    list.className = 'flow-thinking-list';
    var body = card.querySelector('.workflow-body');
    var terminalHeading = body && body.querySelector('.flow-terminal-heading');
    if (body) body.insertBefore(list, terminalHeading || body.firstChild);
  }
  var note = document.createElement('section');
  note.className = 'flow-note';
  var label = document.createElement('span');
  label.className = 'flow-note-label';
  label.textContent = 'Thinking';
  var text = document.createElement('p');
  text.className = 'flow-note-text';
  text.textContent = noteText;
  note.appendChild(label);
  note.appendChild(text);
  list.appendChild(note);
  return true;
}

function appendFlowNote(parent, text) {
  if (!parent || !String(text || '').trim()) return null;
  var note = document.createElement('div');
  note.className = 'flow-note md';
  note.textContent = String(text).replace(/[`*_~#>|]/g, '').replace(/\s+/g, ' ').trim();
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
        notes: JSON.parse(child.dataset.flowNotes || '[]'),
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

function appendAskYou(parent, ask) {
  var card = document.createElement('section');
  card.className = 'ask-you-card';
  var top = document.createElement('div');
  top.className = 'ask-you-top';
  var eyebrow = document.createElement('span');
  eyebrow.className = 'ask-you-eyebrow';
  eyebrow.textContent = '✦ AI ASK YOU';
  var status = document.createElement('span');
  status.className = 'ask-you-status';
  status.textContent = ask.resolved ? 'Sudah dijawab' : 'Menunggu jawabanmu';
  top.appendChild(eyebrow);
  top.appendChild(status);
  card.appendChild(top);
  var question = document.createElement('p');
  question.className = 'ask-you-question';
  question.textContent = ask.question || 'I need one detail before continuing.';
  card.appendChild(question);

  var options = Array.isArray(ask.options) ? ask.options.slice(0, 2) : [];
  var choices = document.createElement('div');
  choices.className = 'ask-you-choices';
  var allButtons = [];
  function submitAnswer(answer) {
    if (ask.resolved || state.sending || !String(answer || '').trim()) return;
    ask.resolved = true;
    allButtons.forEach(function (button) { button.disabled = true; });
    status.textContent = 'Jawaban terkirim';
    card.classList.add('is-resolved');
    sendMessage({ text: String(answer).trim() });
  }
  options.forEach(function (option) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'ask-you-choice';
    button.textContent = option;
    button.disabled = Boolean(ask.resolved);
    button.addEventListener('click', function () { submitAnswer(option); });
    choices.appendChild(button);
    allButtons.push(button);
  });
  var other = document.createElement('button');
  other.type = 'button';
  other.className = 'ask-you-choice ask-you-other';
  other.textContent = 'Lainnya — tulis jawaban sendiri';
  other.disabled = Boolean(ask.resolved);
  choices.appendChild(other);
  allButtons.push(other);
  card.appendChild(choices);

  var customWrap = document.createElement('div');
  customWrap.className = 'ask-you-custom hidden';
  var customInput = document.createElement('textarea');
  customInput.rows = 2;
  customInput.maxLength = 2000;
  customInput.placeholder = 'Tulis jawabanmu sendiri…';
  customInput.className = 'ask-you-input';
  var customSubmit = document.createElement('button');
  customSubmit.type = 'button';
  customSubmit.className = 'ask-you-submit';
  customSubmit.textContent = 'Kirim jawaban';
  customSubmit.addEventListener('click', function () { submitAnswer(customInput.value); });
  customWrap.appendChild(customInput);
  customWrap.appendChild(customSubmit);
  card.appendChild(customWrap);
  other.addEventListener('click', function () {
    if (ask.resolved) return;
    customWrap.classList.toggle('hidden');
    if (!customWrap.classList.contains('hidden')) customInput.focus();
  });
  if (ask.resolved) {
    choices.querySelectorAll('button').forEach(function (button) { button.disabled = true; });
    card.classList.add('is-resolved');
  }
  return card;
}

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
        (Array.isArray(item.notes) ? item.notes : []).forEach(function (note) { attachWorkflowNote(wfCard, { text: note }); });
        if (item.completed !== false) {
          wfCard.classList.add('is-collapsed');
          var hdr = wfCard.querySelector('.workflow-header');
          if (hdr) hdr.setAttribute('aria-expanded', 'false');
        }
      } else if (item.type === 'note' && item.text) {
        var existingFlow = timeline.querySelector('.workflow-card:last-of-type');
        if (!existingFlow) {
          existingFlow = createWorkflowCard(timeline, '', 'complete');
          existingFlow.classList.add('is-complete', 'is-collapsed');
          var emptyHeader = existingFlow.querySelector('.workflow-header');
          if (emptyHeader) emptyHeader.setAttribute('aria-expanded', 'false');
        }
        attachWorkflowNote(existingFlow, { text: item.text });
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

  if (msg.workspaceChanges && ['created', 'modified', 'deleted'].some(function (key) { return Array.isArray(msg.workspaceChanges[key]) && msg.workspaceChanges[key].length; })) {
    var changes = msg.workspaceChanges;
    var changesCard = document.createElement('section');
    changesCard.className = 'workspace-changes-card';
    var changesHead = document.createElement('div');
    changesHead.className = 'workspace-changes-head';
    var changesTitle = document.createElement('strong');
    changesTitle.textContent = 'Project updates';
    var changesSummary = document.createElement('span');
    changesSummary.textContent = changes.summary || 'Workspace files changed';
    changesHead.appendChild(changesTitle);
    changesHead.appendChild(changesSummary);
    changesCard.appendChild(changesHead);
    var changesList = document.createElement('ul');
    changesList.className = 'workspace-changes-list';
    [['Created', changes.created], ['Updated', changes.modified], ['Removed', changes.deleted]].forEach(function (group) {
      (Array.isArray(group[1]) ? group[1] : []).forEach(function (item) {
        var row = document.createElement('li');
        var status = document.createElement('span');
        status.className = 'workspace-change-status';
        status.textContent = group[0];
        var file = document.createElement('code');
        file.textContent = item.path;
        row.appendChild(status);
        row.appendChild(file);
        if (group[0] !== 'Removed' && (item.added || item.removed)) {
          var counts = document.createElement('span');
          counts.className = 'workspace-change-counts';
          counts.textContent = '+' + (item.added || 0) + ' / −' + (item.removed || 0) + ' lines';
          row.appendChild(counts);
        }
        changesList.appendChild(row);
      });
    });
    changesCard.appendChild(changesList);
    var download = document.createElement('a');
    download.className = 'workspace-download-button';
    download.href = withPort('/api/conversation/' + encodeURIComponent(state.conversationId) + '/workspace.zip');
    download.textContent = 'Download Project (.zip)';
    download.setAttribute('download', 'moody-project.zip');
    changesCard.appendChild(download);
    col.appendChild(changesCard);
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

var stopBtn = document.createElement('button');
stopBtn.type = 'button';
stopBtn.id = 'stop-generating-btn';
stopBtn.className = 'hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-100';
stopBtn.innerHTML = ICONS.stop + '<span>Stop generating</span>';
if (sendBtn && sendBtn.parentElement) sendBtn.parentElement.insertBefore(stopBtn, sendBtn);
stopBtn.addEventListener('click', function () {
  if (state.abortController) state.abortController.abort();
});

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
      activeSkills: state.activeSkills.slice(),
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
      if (!noteCard) {
        noteCard = createWorkflowCard(timelineEl, '', 'active');
        noteCard.dataset.flowId = noteFlowId;
        flowCards.__unified = noteCard;
        flowCards[noteFlowId] = noteCard;
        activeFlowCard = noteCard;
      }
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

function persistSkills() {
  try {
    localStorage.setItem('moody-active-skills', JSON.stringify(state.activeSkills));
  } catch (e) {}
}

function activeSkillCount() {
  return state.activeSkills.length;
}

function updateSkillsButton() {
  var count = activeSkillCount();
  if (skillsCount) {
    skillsCount.textContent = String(count);
    skillsCount.classList.toggle('hidden', count === 0);
  }
  if (skillsBtn) {
    var active = count > 0;
    skillsBtn.classList.toggle('skills-button-active', active);
    skillsBtn.setAttribute('aria-label', 'Skills, ' + count + ' active');
  }
}

function setSkillsStatus(message, isError) {
  if (!skillsStatus) return;
  skillsStatus.textContent = message;
  skillsStatus.classList.toggle('text-rose-600', Boolean(isError));
  skillsStatus.classList.toggle('text-stone-400', !isError);
}

function renderSkillsPopover() {
  if (!skillsListEl) return;
  skillsListEl.innerHTML = '';
  if (!state.skillsCatalog.length) {
    var empty = document.createElement('p');
    empty.className = 'px-1 py-3 text-[11px] text-stone-400';
    empty.textContent = 'No local skills are available.';
    skillsListEl.appendChild(empty);
  }

  state.skillsCatalog.forEach(function (skill) {
    var row = document.createElement('label');
    row.className = 'skill-row flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-stone-50';
    var copy = document.createElement('span');
    copy.className = 'min-w-0 flex-1';
    var title = document.createElement('span');
    title.className = 'block truncate text-[11.5px] font-semibold text-stone-700';
    title.textContent = skill.name || skill.id;
    var description = document.createElement('span');
    description.className = 'mt-0.5 block truncate text-[10px] leading-snug text-stone-400';
    description.textContent = skill.description || 'Supplemental agent instructions';
    copy.appendChild(title);
    copy.appendChild(description);

    var switchWrap = document.createElement('span');
    switchWrap.className = 'skill-switch relative inline-flex shrink-0 items-center';
    var toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = state.activeSkills.indexOf(skill.id) !== -1;
    toggle.setAttribute('aria-label', 'Enable ' + (skill.name || skill.id));
    toggle.addEventListener('change', function () {
      var index = state.activeSkills.indexOf(skill.id);
      if (toggle.checked && index === -1) state.activeSkills.push(skill.id);
      if (!toggle.checked && index !== -1) state.activeSkills.splice(index, 1);
      persistSkills();
      updateSkillsButton();
    });
    switchWrap.appendChild(toggle);
    row.appendChild(copy);
    row.appendChild(switchWrap);
    skillsListEl.appendChild(row);
  });


}

async function loadSkillsCatalog() {
  try {
    var data = await api('/api/skills');
    state.skillsCatalog = Array.isArray(data.skills) ? data.skills : [];
    var validIds = state.skillsCatalog.map(function (skill) { return skill.id; });
    state.activeSkills = state.activeSkills.filter(function (id) { return validIds.indexOf(id) !== -1; });
    persistSkills();
    renderSkillsPopover();
    updateSkillsButton();
  } catch (error) {
    state.skillsCatalog = [];
    renderSkillsPopover();
    updateSkillsButton();
    setSkillsStatus(error.message || 'Could not load local skills.', true);
  }
}

function openSkillsPopover() {
  if (skillsPopover) skillsPopover.classList.remove('hidden');
  if (skillsBtn) skillsBtn.setAttribute('aria-expanded', 'true');
  closeModelMenu();
  closePlusMenu();
  renderSkillsPopover();
}

function closeSkillsPopover() {
  if (skillsPopover) skillsPopover.classList.add('hidden');
  if (skillsBtn) skillsBtn.setAttribute('aria-expanded', 'false');
}


function updateCodingControls() {
  if (state.codingMode && !['fullstack-app', 'react-tailwind', 'landing-page', 'node-api'].includes(state.codingStack)) state.codingStack = 'fullstack-app';
  if (codingModeBtn) {
    codingModeBtn.setAttribute('aria-pressed', String(state.codingMode));
    codingModeBtn.classList.toggle('bg-emerald-50/80', state.codingMode);
    codingModeBtn.classList.toggle('text-emerald-800', state.codingMode);
    codingModeBtn.classList.toggle('border-emerald-200', state.codingMode);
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

if (skillsBtn) skillsBtn.addEventListener('click', function (event) {
  event.stopPropagation();
  if (skillsPopover && !skillsPopover.classList.contains('hidden')) closeSkillsPopover();
  else openSkillsPopover();
});
if (skillsCloseBtn) skillsCloseBtn.addEventListener('click', closeSkillsPopover);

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

function modelLabel(id) {
  var match = state.models.find(function (model) { return model.id === id; });
  return match ? match.label : null;
}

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
  if (skillsControlRoot && !skillsControlRoot.contains(event.target)) closeSkillsPopover();
});

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    closeModelMenu();
    closePlusMenu();
    closeSkillsPopover();
  }
});

var fileInput = $('file-input');
if (fileInput) {
  fileInput.multiple = true;
}

loadSkillsCatalog();

if (menuPhotoBtn && fileInput) {
  menuPhotoBtn.addEventListener('click', function () {
    closePlusMenu();
    fileInput.accept = 'image/*';
    fileInput.click();
  });
}

if (menuFilesBtn && fileInput) {
  menuFilesBtn.addEventListener('click', function () {
    closePlusMenu();
    fileInput.removeAttribute('accept');
    fileInput.click();
  });
}

if (fileInput) {
  fileInput.addEventListener('change', async function (event) {
    var files = Array.prototype.slice.call(event.target.files || []);
    event.target.value = '';
    var totalBytes = state.attachments.reduce(function (sum, item) { return sum + (item.size || 0); }, 0);
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (state.attachments.length >= 10) { toast('Maksimal 10 file per pesan.', 'error'); break; }
      if (file.size > 8 * 1024 * 1024) { toast('File "' + file.name + '" melebihi batas 8 MB.', 'error'); continue; }
      if (totalBytes + file.size > 24 * 1024 * 1024) { toast('Total ukuran lampiran maksimal 24 MB.', 'error'); break; }
      try {
        var dataUrl = /^image\/(jpeg|png|webp|gif)$/i.test(file.type)
          ? await downscaleImage(file, 1280)
          : await readFileAsDataUrl(file);
        state.attachments.push({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: dataUrl,
        });
        totalBytes += file.size;
      } catch (e) {
        toast('Tidak bisa membaca file "' + file.name + '".', 'error');
      }
    }
    renderAttachments();
  });
}

function readFileAsDataUrl(file) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Read failed')); };
    reader.onload = function () { resolve(String(reader.result || '')); };
    reader.readAsDataURL(file);
  });
}

function downscaleImage(file, maxDim) {
  return new Promise(function (resolve, reject) {
    if (!file.type || !/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || file.size > 8 * 1024 * 1024) { reject(new Error('Not a supported image')); return; }
    var reader = new FileReader();
    reader.onerror = function () { reject(new Error('Read failed')); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { reject(new Error('Decode failed')); };
      img.onload = function () {
        var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        try { resolve(canvas.toDataURL('image/jpeg', 0.82)); }
        catch (e) { resolve(reader.result); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderAttachments() {
  if (!attachmentsEl) return;
  attachmentsEl.innerHTML = '';
  attachmentsEl.classList.toggle('hidden', state.attachments.length === 0);
  attachmentsEl.classList.toggle('flex', state.attachments.length > 0);
  state.attachments.forEach(function (att, idx) {
    var chip = document.createElement('div');
    chip.className = 'attachment-chip group';
    var isImage = /^image\//i.test(att.mimeType || '') && att.dataUrl;
    if (isImage) {
      var img = document.createElement('img');
      img.src = att.dataUrl;
      img.alt = att.name || 'Image attachment';
      img.className = 'attachment-thumbnail';
      chip.appendChild(img);
    } else {
      var icon = document.createElement('span');
      icon.className = 'attachment-file-icon';
      icon.textContent = (String(att.name || 'FILE').split('.').pop() || 'FILE').slice(0, 5).toUpperCase();
      chip.appendChild(icon);
      var name = document.createElement('span');
      name.className = 'attachment-file-name';
      name.textContent = att.name || 'Attached file';
      chip.appendChild(name);
    }
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remove attachment');
    remove.className = 'attachment-remove';
    remove.textContent = '×';
    remove.addEventListener('click', function () {
      state.attachments.splice(idx, 1);
      renderAttachments();
    });
    chip.appendChild(remove);
    attachmentsEl.appendChild(chip);
  });
  updateAttachHint();
}

function updateAttachHint() {
  if (!attachHint) return;
  var hasUnsupportedImages = state.attachments.some(function (item) {
    return /^image\//i.test(item.mimeType || '') && !state.models.some(function (model) { return model.id === state.model && model.vision; });
  });
  attachHint.classList.toggle('hidden', !hasUnsupportedImages);
  if (hasUnsupportedImages) attachHint.textContent = 'Model ini tidak mencantumkan dukungan Vision; file teks dan dokumen tetap bisa dibaca.';
}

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

function setActiveNav(name) {
  document.querySelectorAll('.nav-item').forEach(function (el) {
    var active = el.getAttribute('data-nav') === name;
    el.className = 'nav-item flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ' +
      (active ? 'bg-emerald-50/80 text-emerald-700' : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900');
  });
}

function isDesktopLayout() { return window.matchMedia('(min-width: 768px)').matches; }

function syncSidebarControls() {
  var open = sidebar && !sidebar.classList.contains('sidebar-hidden') && (isDesktopLayout() || !sidebar.classList.contains('-translate-x-full'));
  var toggle = $('sidebar-open');
  if (sidebar) { sidebar.setAttribute('aria-hidden', String(!open)); sidebar.inert = !open; }
  if (toggle) { toggle.setAttribute('aria-expanded', String(Boolean(open))); toggle.setAttribute('aria-label', open ? 'Close sidebar' : 'Open sidebar'); }
  if (previewPanel && previewPanel.classList.contains('is-open')) setPreviewWidth(previewPanel.getBoundingClientRect().width, false);
}

function openSidebar() {
  if (sidebar) {
    sidebar.classList.remove('sidebar-hidden');
    sidebar.classList.remove('-translate-x-full');
  }
  if (sidebarOverlay && !isDesktopLayout()) sidebarOverlay.classList.remove('hidden');
  else if (sidebarOverlay) sidebarOverlay.classList.add('hidden');
  syncSidebarControls();
}

function closeSidebar(forceClose) {
  if (isDesktopLayout() && !forceClose) return;
  if (sidebar) {
    if (isDesktopLayout()) sidebar.classList.add('sidebar-hidden');
    else sidebar.classList.add('-translate-x-full');
  }
  if (sidebarOverlay) sidebarOverlay.classList.add('hidden');
  syncSidebarControls();
}

function toggleSidebar() {
  var closed = sidebar && (sidebar.classList.contains('sidebar-hidden') || (!isDesktopLayout() && sidebar.classList.contains('-translate-x-full')));
  if (closed) openSidebar(); else closeSidebar(true);
}

var sidebarOpenBtn = $('sidebar-open');
if (sidebarOpenBtn) sidebarOpenBtn.addEventListener('click', toggleSidebar);

var sidebarCloseBtn = $('sidebar-close');
if (sidebarCloseBtn) sidebarCloseBtn.addEventListener('click', function () { closeSidebar(true); });

if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);
window.addEventListener('resize', function () {
  if (!sidebar) return;
  if (isDesktopLayout()) {
    if (sidebar.classList.contains('-translate-x-full')) sidebar.classList.add('sidebar-hidden');
    if (sidebarOverlay) sidebarOverlay.classList.add('hidden');
  } else if (sidebar.classList.contains('sidebar-hidden')) {
    sidebar.classList.remove('sidebar-hidden');
    sidebar.classList.add('-translate-x-full');
  } else if (!sidebar.classList.contains('-translate-x-full') && sidebarOverlay) {
    sidebarOverlay.classList.remove('hidden');
  }
  syncSidebarControls();
});
syncSidebarControls();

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
