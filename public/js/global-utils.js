'use strict';
/**
 * global-utils.js — shared browser helpers.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * `escapeHTML` was declared as a top-level `const`/`function` in six different
 * scripts (modal.js, wireframe-snippets.js, clinical-form-builder.js,
 * components/hospital.js, station-api.js, station-builder.js). Classic
 * <script> tags share ONE global scope, so any page loading two of them died
 * with:
 *     SyntaxError: Identifier 'escapeHTML' has already been declared
 * and the entire page stopped working — no buttons, no menus, nothing.
 * (station-index.html and all-stations.html were dead for this reason.)
 *
 * The fix is one shared definition on `window`, which is re-assignable and
 * therefore safe to have in several files. The local copies were removed.
 *
 * Loading order does not matter: every consumer reads `window.escapeHTML` at
 * call time, not at parse time.
 */
(function (global) {
  const ENTITIES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  const escapeHTML = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ENTITIES[c]);
  };

  // Only define it if nothing has claimed the name yet, so a page that loads
  // this before another script keeps a single implementation.
  if (typeof global.escapeHTML !== 'function') {
    global.escapeHTML = escapeHTML;
  }

  // Expose the raw implementation for files that need the canonical version
  // regardless of load order.
  global.NamaMedicalEscapeHTML = escapeHTML;
})(typeof window !== 'undefined' ? window : globalThis);
