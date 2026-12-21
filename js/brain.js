/* =============================================================================
 * brain.js  —  the neural network the computer's players think with (v416)
 * -----------------------------------------------------------------------------
 * One network, about half a million weights, for every club. It reads the whole
 * pitch (122 numbers) and one possible action (20 numbers) and predicts eight
 * things about it: danger, ground gained, keeping the ball, taking a man on,
 * using the width, playing quickly, going long, shooting. A club's personality is
 * how much it cares about each of them, so two clubs in the same spot choose
 * differently. Weights: js/brain_data.js (8-bit), trained on the game itself.
 * Only + - * and comparisons are used: every computer gets the same answer.
 * ========================================================================== */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  const NO = 8; let W = null, hid = null;
  function load(d) {
    const raw = typeof atob === 'function' ? Uint8Array.from(atob(d.b64), c => c.charCodeAt(0)) : null, q = new Int8Array(raw.buffer); let o = 0;
    W = d.layers.map(([r, c, sw, bias]) => { const w = new Float32Array(r * c); for (let i = 0; i < r; i++) { const k = sw[i]; for (let j = 0; j < c; j++) w[i * c + j] = q[o++] * k; } return { r, c, w, b: Float32Array.from(bias) }; });
    hid = W.map(l => new Float32Array(l.r));
  }
  function lin(l, x, y, relu) {                                     // y = W x + b, skipping inputs that are zero
    const { r, c, w, b } = l;
    for (let i = 0; i < r; i++) { let s = 0, k = i * c, j = 0; for (; j + 3 < c; j += 4) s += w[k + j] * x[j] + w[k + j + 1] * x[j + 1] + w[k + j + 2] * x[j + 2] + w[k + j + 3] * x[j + 3]; for (; j < c; j++) s += w[k + j] * x[j]; s += b[i]; y[i] = relu && s < 0 ? 0 : s; }
    return y;
  }
  RUT.Brain = {
    BASE: [1, 0.03, 0.05, 0.008, 0, 0, 0, 0], NAMES: ['danger', 'progress', 'keep', 'takeon', 'width', 'tempo', 'long', 'shoot'],
    load, ready: () => !!W || (window.RUT_BRAIN ? (load(window.RUT_BRAIN), true) : false),
    /** Eight predictions for each option, laid out one after the other. */
    values(S, opts) {
      let h = lin(W[0], S, hid[0], true); h = lin(W[1], h, hid[1], true); h = lin(W[2], h, hid[2], true); const n = h.length, x = new Float32Array(n + 20), out = new Float32Array(opts.length * NO); x.set(h);
      for (let i = 0; i < opts.length; i++) { x.set(opts[i].f, n); const y = lin(W[4], lin(W[3], x, hid[3], true), hid[4], false); for (let k = 0; k < NO; k++) out[i * NO + k] = y[k]; }
      return out;
    },
    size: () => W ? W.reduce((a, l) => a + l.w.length + l.b.length, 0) : 0,
  };
})();
