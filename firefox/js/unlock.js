// VTOP Helper — re-enable right-click and DevTools shortcuts blocked by the page.
(() => {
  'use strict';
  if (window.__vtopHelperUnlocked) return;
  window.__vtopHelperUnlocked = true;

  const isBlockedShortcut = (e) => {
    const key = (e.key || '').toLowerCase();
    if (key === 'f12') return true;
    if (e.ctrlKey && e.shiftKey && !e.altKey && ['i', 'j', 'c', 'k'].includes(key)) return true;
    if (e.ctrlKey && !e.shiftKey && !e.altKey && (key === 'u' || key === 's')) return true;
    return false;
  };

  // Stop the page's handlers from seeing these events, but keep the browser's
  // native default action (context menu, DevTools, view-source) working.
  const swallow = (e) => e.stopImmediatePropagation();

  window.addEventListener('contextmenu', swallow, true);
  window.addEventListener('selectstart', swallow, true);
  window.addEventListener('dragstart', swallow, true);
  window.addEventListener('copy', swallow, true);
  window.addEventListener('cut', swallow, true);
  window.addEventListener(
    'mousedown',
    (e) => {
      if (e.button === 2) swallow(e);
    },
    true,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (isBlockedShortcut(e)) swallow(e);
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (isBlockedShortcut(e)) swallow(e);
    },
    true,
  );
})();
