/* Moody AI frontend module: 01-app-state.js
 * Application state, DOM query helper, and composer DOM references.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
var state = {
  user: null,
  models: [],
  conversations: [],
  conversationId: null,
  model: localStorage.getItem('moody-model') || 'moody-ai-pro',
  codingMode: localStorage.getItem('moody-coding-mode') === 'true',
  codingStack: localStorage.getItem('moody-coding-stack') || '',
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

