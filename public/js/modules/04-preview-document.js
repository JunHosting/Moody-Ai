/* Moody AI frontend module: 04-preview-document.js
 * Preview block extraction, safe document assembly, and preview scheduling.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

