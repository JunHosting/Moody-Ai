/* Moody AI frontend module: 00-api-auth.js
 * Authentication refresh, API fetch wrapper, and login redirection.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

