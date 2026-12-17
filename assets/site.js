/* HD Company demo — small progressive enhancements, no dependencies. */
(function () {
  'use strict';

  // Mobile navigation
  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.hasAttribute('hidden');
      if (open) { links.removeAttribute('hidden'); } else { links.setAttribute('hidden', ''); }
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // The contact form is a visual mock in this demo: it is not wired to anything.

  // Current year
  var y = document.getElementById('year');
  if (y) { y.textContent = String(new Date().getFullYear()); }
})();
