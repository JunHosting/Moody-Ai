'use strict';

(function () {
  var THEME_KEY = 'moody-theme';

  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    system: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  };

  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { return 'system'; }
  }

  function isDark(theme) {
    return theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function applyTheme(theme) {
    document.documentElement.classList.toggle('dark', isDark(theme));
    var icon = document.getElementById('theme-icon');
    if (icon) {
      var key = theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'system';
      icon.innerHTML = ICONS[key];
    }
    var btn = document.getElementById('theme-btn');
    if (btn) btn.title = 'Theme: ' + theme;
  }

  function cycleTheme() {
    var current = getTheme();
    var next = current === 'system' ? 'light' : current === 'light' ? 'dark' : 'system';
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme(next);
    if (typeof window.moodyToast === 'function') window.moodyToast('Theme: ' + next, 'success');
  }

  applyTheme(getTheme());

  document.addEventListener('DOMContentLoaded', function () {
    applyTheme(getTheme());
    var btn = document.getElementById('theme-btn');
    if (btn) btn.addEventListener('click', cycleTheme);
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
      if (getTheme() === 'system') applyTheme('system');
    });
  });

  window.moodyTheme = { get: getTheme, apply: applyTheme, cycle: cycleTheme };
})();