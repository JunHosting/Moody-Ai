/* Moody AI frontend module: 03-preview-panel.js
 * Preview panel state, resize controls, and preview visibility events.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

