// VTOP Helper — re-enable right-click/DevTools and hide DevTools presence from the page.
(() => {
  'use strict';
  if (window.__vtopHelperUnlocked) return;
  window.__vtopHelperUnlocked = true;

  // ---------------------------------------------------------------------------
  // 1. Page handlers for right-click / shortcuts / selection / copy
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // 2. Window geometry spoofing (defeats outerWidth/innerWidth size checks)
  // ---------------------------------------------------------------------------
  // Docked DevTools shrinks innerWidth/innerHeight only. Report matching outer
  // and screen dimensions so `outerWidth - innerWidth > threshold` and
  // `screen.width - innerWidth > threshold` checks always see zero.
  const defineGetter = (target, prop, getter) => {
    try {
      Object.defineProperty(target, prop, {
        configurable: true,
        enumerable: true,
        get: getter,
      });
      return true;
    } catch (e) {
      return false;
    }
  };

  defineGetter(window, 'outerWidth', () => window.innerWidth);
  defineGetter(window, 'outerHeight', () => window.innerHeight);

  try {
    const scr = window.screen;
    if (scr) {
      defineGetter(scr, 'width', () => window.innerWidth);
      defineGetter(scr, 'height', () => window.innerHeight);
      defineGetter(scr, 'availWidth', () => window.innerWidth);
      defineGetter(scr, 'availHeight', () => window.innerHeight);
      defineGetter(scr, 'availLeft', () => 0);
      defineGetter(scr, 'availTop', () => 0);
    }
  } catch (e) {
    /* ignore */
  }

  // ---------------------------------------------------------------------------
  // 3. Timing clamp (defeats `debugger` / console print-time checks)
  // ---------------------------------------------------------------------------
  // A `debugger;` statement only costs measurable time while DevTools is open.
  // Cap the per-call delta reported by performance.now() so a detector that
  // measures `performance.now()` around `debugger` (or around console.table)
  // never sees a large gap. Normal 60fps frame deltas (~16ms) stay accurate.
  try {
    const perf = window.performance;
    const realNow = perf && typeof perf.now === 'function' ? perf.now.bind(perf) : null;
    if (realNow) {
      let lastReal = realNow();
      let fake = lastReal;
      const MAX_STEP = 20;
      const clampedNow = function () {
        const real = realNow();
        const elapsed = real - lastReal;
        lastReal = real;
        if (elapsed > 0) fake += Math.min(elapsed, MAX_STEP);
        return fake;
      };
      try {
        Object.defineProperty(perf, 'now', {
          configurable: true,
          writable: true,
          value: clampedNow,
        });
      } catch (e) {
        perf.now = clampedNow;
      }
    }
  } catch (e) {
    /* ignore */
  }

  // ---------------------------------------------------------------------------
  // 4. Console bait neutralization
  // ---------------------------------------------------------------------------
  // DevTools detectors log a Date / Function / RegExp / Element carrying an
  // own getter or overridden toString(); DevTools invokes it while formatting
  // the log (only when open). Detect bait recursively and strip it before
  // forwarding to the real console, while passing normal objects through
  // untouched.
  const hasBait = (value, depth, seen) => {
    if (value === null) return false;
    const t = typeof value;
    if (t !== 'object' && t !== 'function') return false;
    if (depth > 6) return false;
    if (seen.has(value)) return false;
    seen.add(value);

    let names;
    try {
      names = Object.getOwnPropertyNames(value);
    } catch (e) {
      return false;
    }

    for (const key of names) {
      let d;
      try {
        d = Object.getOwnPropertyDescriptor(value, key);
      } catch (e) {
        continue;
      }
      if (!d) continue;
      if (typeof d.get === 'function' || typeof d.set === 'function') return true;
      if (key === 'toString' && typeof d.value === 'function') return true;
      if ('value' in d && hasBait(d.value, depth + 1, seen)) return true;
    }
    return false;
  };

  const sanitizeBait = (value, depth, seen) => {
    if (value === null) return value;
    const t = typeof value;
    if (t !== 'object' && t !== 'function') return value;
    if (depth > 6) return '[Object]';
    if (seen.has(value)) return '[Circular]';
    seen.add(value);

    try {
      if (t === 'function') return '[Function]';
      if (typeof Element !== 'undefined' && value instanceof Element) {
        return `[${(value.tagName || 'element').toLowerCase()}]`;
      }
      if (value instanceof Date) {
        try {
          return new Date(Date.prototype.getTime.call(value));
        } catch (e) {
          return '[Date]';
        }
      }
      if (value instanceof RegExp) {
        try {
          return RegExp.prototype.toString.call(value);
        } catch (e) {
          return '/regex/';
        }
      }
      if (Array.isArray(value)) {
        const out = [];
        const len = Math.min(value.length, 200);
        for (let i = 0; i < len; i++) {
          const d = Object.getOwnPropertyDescriptor(value, i);
          out.push(d && 'value' in d ? sanitizeBait(d.value, depth + 1, seen) : undefined);
        }
        return out;
      }
      const out = {};
      let names;
      try {
        names = Object.getOwnPropertyNames(value);
      } catch (e) {
        return '[Object]';
      }
      for (const key of names) {
        if (key === 'toString' || key === 'valueOf') continue;
        const d = Object.getOwnPropertyDescriptor(value, key);
        if (d && 'value' in d && d.enumerable) {
          out[key] = sanitizeBait(d.value, depth + 1, seen);
        }
      }
      return out;
    } catch (e) {
      return '[Object]';
    }
  };

  try {
    const methods = ['log', 'info', 'warn', 'error', 'debug', 'table', 'dir', 'dirxml', 'trace'];
    for (const name of methods) {
      const orig = console[name];
      if (typeof orig !== 'function') continue;
      const wrapped = function (...args) {
        let safeArgs = args;
        try {
          const seen = new WeakSet();
          let bait = false;
          for (const arg of args) {
            if (hasBait(arg, 0, seen)) {
              bait = true;
              break;
            }
          }
          if (bait) {
            const seenSafe = new WeakSet();
            safeArgs = args.map((arg) => sanitizeBait(arg, 0, seenSafe));
          }
        } catch (e) {
          /* fall through with original args */
        }
        return orig.apply(console, safeArgs);
      };
      try {
        Object.defineProperty(console, name, {
          configurable: true,
          writable: true,
          value: wrapped,
        });
      } catch (e) {
        console[name] = wrapped;
      }
    }

    // DevTools custom formatter check: keep returning an empty list so any
    // formatter the page registers never runs inside DevTools.
    try {
      Object.defineProperty(window, 'devtoolsFormatters', {
        configurable: false,
        enumerable: false,
        get() {
          return [];
        },
        set() {},
      });
    } catch (e) {
      /* ignore */
    }
  } catch (e) {
    /* ignore */
  }
})();
