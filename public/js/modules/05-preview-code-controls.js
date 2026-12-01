/* Moody AI frontend module: 05-preview-code-controls.js
 * Code block preview buttons, language decoration, and code interactions.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

    var disclosure = document.createElement('details');
    disclosure.className = 'code-disclosure';
    disclosure.open = false;
    var summary = document.createElement('summary');
    summary.className = 'code-disclosure-summary';
    summary.innerHTML = '<span class="code-disclosure-leading">' + ICONS.code + '</span>' +
      '<span class="code-disclosure-language">' + escapeHtml(language) + '</span>' +
      '<span class="code-disclosure-label">Buka kode</span>' +
      '<span class="code-disclosure-chevron" aria-hidden="true">' + ICONS.chevronDown + '</span>';
    summary.addEventListener('click', function () {
      window.setTimeout(function () {
        var label = summary.querySelector('.code-disclosure-label');
        if (label) label.textContent = disclosure.open ? 'Tutup kode' : 'Buka kode';
      }, 0);
    });
    pre.parentNode.insertBefore(disclosure, pre);
    disclosure.appendChild(summary);
    disclosure.appendChild(pre);

    var bar = document.createElement('div');
    bar.className = 'code-toolbar';
    var label = document.createElement('span');
    label.className = 'code-language inline-flex items-center gap-1.5';
    label.innerHTML = ICONS.code + '<span>' + escapeHtml(language) + '</span>';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy inline-flex items-center gap-1';
    btn.innerHTML = ICONS.copy + '<span>Copy</span>';
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText((code || pre).textContent).then(function () {
        btn.innerHTML = ICONS.check + '<span>Copied!</span>';
        setTimeout(function () { btn.innerHTML = ICONS.copy + '<span>Copy</span>'; }, 1400);
      }).catch(function () { toast('Could not copy — please copy manually.', 'error'); });
    });
    bar.appendChild(label);
    bar.appendChild(btn);
    pre.insertBefore(bar, pre.firstChild);

    if (PREVIEW_LANGUAGES.has(language)) {
      var quickActions = document.createElement('div');
      quickActions.className = 'code-quick-actions';
      quickActions.appendChild(addPreviewButton(pre, (code || pre).textContent, markdown, language));
      disclosure.parentNode.insertBefore(quickActions, disclosure.nextSibling);
    }
  });
}

