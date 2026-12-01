/* Moody AI frontend module: 09-ask-you.js
 * AI follow-up question UI and answer submission.
 * Loaded in manifest order by /js/app.js. This compatibility layer intentionally
 * uses classic-script scope so the existing shared runtime remains intact during
 * incremental migration to isolated ES modules.
 */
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

