(function () {
  'use strict';
  function initWelcomeModal() {
    var modal = document.getElementById('welcome-modal');
    if (!modal) return;
    var closeButton = document.getElementById('welcome-close');
    var startButton = document.getElementById('welcome-start');
    var seen = false;
    try { seen = localStorage.getItem('moody-welcome-seen') === '1'; } catch (error) {}
    if (seen) return;

    function close() {
      modal.classList.add('is-closing');
      modal.setAttribute('aria-hidden', 'true');
      try { localStorage.setItem('moody-welcome-seen', '1'); } catch (error) {}
      window.setTimeout(function () {
        modal.hidden = true;
        modal.classList.remove('is-closing');
      }, 180);
    }

    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    if (closeButton) closeButton.addEventListener('click', close);
    if (startButton) startButton.addEventListener('click', close);
    modal.addEventListener('click', function (event) {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !modal.hidden) close();
    });
    if (startButton) startButton.focus({ preventScroll: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initWelcomeModal, { once: true });
  else initWelcomeModal();
})();
