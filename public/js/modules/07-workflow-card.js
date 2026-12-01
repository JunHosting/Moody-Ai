/* Moody AI frontend module: 07-workflow-card.js
 * Workflow card construction and command-list rendering.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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
  header.innerHTML = '<span class="flow-spinner"></span><span class="workflow-pulse"></span><span class="workflow-title">AI PROCESSING FLOW</span><span class="workflow-status">Menyiapkan</span><span class="workflow-chevron inline-flex items-center">' + ICONS.chevronDown + '</span>';
  var body = document.createElement('div');
  body.className = 'workflow-body';
  var list = document.createElement('div');
  list.className = 'workflow-steps';
  var cmdList = document.createElement('div');
  cmdList.className = 'flow-cmd-list hidden';
  body.appendChild(list);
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
  if (!cmdList) return;
  var commands = [];
  try { commands = JSON.parse(card.dataset.commands || '[]'); } catch (e) {}
  if (!commands.length) {
    cmdList.classList.add('hidden');
    cmdList.innerHTML = '';
    return;
  }
  cmdList.classList.remove('hidden');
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
    badge.textContent = st === 'running' ? 'Running' : st === 'error' ? 'Exit ' + (item.exitCode != null ? item.exitCode : '1') : 'OK';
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

