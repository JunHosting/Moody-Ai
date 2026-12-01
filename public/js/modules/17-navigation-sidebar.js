/* Moody AI frontend module: 17-navigation-sidebar.js
 * Navigation state and responsive sidebar event wiring.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

