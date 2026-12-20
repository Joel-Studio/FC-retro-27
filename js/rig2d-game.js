/* =============================================================================
 * rig2d-game.js  (v402 test build)  —  bridge between the match renderer and the 2.5D rig (rig2d.js, rig2d-poses.js, rig2d-kit.js)
 * The rig re-poses the player's OWN supplied art as 13 bone-driven layers (no 3D mesh, no redrawn body) and bakes each frame to pixel art.
 * Only players listed in assets/rig/index.json have parts; everyone else keeps the existing sprites (sprite() returns null and engine.js falls back).
 * Switch off: localStorage.rut_rig2d = '0' (or Settings > New 2.5D players).  Every failure path returns null, so the old renderer is always the safety net.
 * ========================================================================== */
(function () {
  'use strict';
  const RUT = window.RUT = window.RUT || {};
  const ROOT = window.RUT_RIG_ROOT || 'assets/rig/', STEPS = 24, CAP = (window.RUT_LITE ? 700 : 1600);
  const G = RUT.Rig2DGame = { on: true, ready: 0, stats: { bakes: 0, hits: 0, fails: 0, ms: 0, maxMs: 0 } };
  try { G.on = localStorage.getItem('rut_rig2d') !== '0'; } catch (e) { /* storage blocked: keep on */ }
  let index = null, indexState = 0;                                   // 0 not asked, 1 loading, 2 ready, 3 failed
  const models = {}, cache = new Map();
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  function loadIndex() {
    if (indexState) return; indexState = 1;
    fetch(ROOT + 'index.json').then(r => r.json()).then(j => { index = j.players || {}; indexState = 2; }).catch(() => { indexState = 3; });
  }
  function loadModel(id) {
    const st = models[id] = { s: 1, m: null };
    fetch(ROOT + id + '/model.json').then(r => r.json()).then(async meta => {
      const imgs = {}; await Promise.all(meta.layers.map(async l => { imgs[l.name] = await loadImg(ROOT + id + '/' + l.file); }));
      st.m = window.Rig2D.load(meta, imgs); st.s = 2; G.ready++;
    }).catch(() => { st.s = 3; G.stats.fails++; });
  }
  // game animation name -> [rig pose, time scale, options]; anything not here falls back to the old sprite
  const MAP = { walk: 'walk', jog: 'run', sprint: 'sprint', dribble: 'dribble', slide: 'tackle', tackle: 'pass', tackle_m: 'pass', poke: 'pass', poke_m: 'pass', header: 'header',
    shot: 'shoot', shot_m: 'shoot', pass: 'pass', pass_m: 'pass', chip: 'lob', chip_m: 'lob', volley: 'shoot', volley_m: 'shoot', fk: 'shoot', heel: 'pass', clear: 'shoot', clear_m: 'shoot',
    outside: 'pass', outside_m: 'pass', trap: 'first-touch', touch: 'first-touch', chest: 'first-touch', thigh: 'first-touch', stumble: 'stumble', up: 'celebrate', cross: 'celebrate',
    idle: 'idle', idle_cb: 'idle', idle_fb: 'idle', idle_dm: 'idle', idle_cm: 'idle', idle_w: 'idle', idle_st: 'idle', gkready: 'gk-ready', save: 'gk-catch', dive_lo: 'gk-dive', dive_hi: 'gk-dive',
    roll: 'pass', roll_m: 'pass', step: 'walk', step_m: 'walk', feint: 'walk', feint_m: 'walk', shield: 'idle', jostle: 'idle', argue: 'idle', knock: 'stumble' };
  const PATTERN = { stripes: 'stripes', hoops: 'hoops', halves: 'halves', sash: 'sash', pin: 'pin' };
  function kitOf(L) {
    const pat = PATTERN[L.pattern] || 'solid', spec = { jersey: L.shirt, jersey2: L.trim || L.shirt, pattern: pat, shorts: L.shorts, socks: L.socks, boots: L.boots, crest: false };
    if (L.pattern === 'sleeves') spec.sleeves = 'secondary';
    if (L.number != null && L.number !== '') { const n = parseInt(L.number, 10); if (n >= 0 && n < 100) { spec.number = n; spec.numberColor = L.numCol; } }
    if (L.gloves) spec.gloves = L.gloves;
    return spec;
  }
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  /** Returns a canvas (with .ox .oy: the feet point) or null when this player / animation is not handled. */
  G.sprite = function (p, L, anim, t, yaw, scale) {
    try {
      if (!G.on || !window.Rig2D || !window.Rig2DPoses || !L) return null;
      const id = p.card && p.card.id; if (!id) return null;
      if (!indexState) loadIndex(); if (indexState !== 2 || !index[id]) return null;
      const st = models[id] || (loadModel(id), models[id]); if (st.s !== 2) return null;
      const name = MAP[anim]; if (!name) return null;
      const gk = !!index[id].gk; if (gk !== !!p.isGK && /^gk-/.test(name)) return null;
      const ph = Math.round(((t % 1) + 1) % 1 * STEPS) % STEPS, ty = Math.round(yaw * 8 / Math.PI) , H = Math.max(18, Math.min(150, Math.round(scale * 56 / 2) * 2));
      const spec = kitOf(L), kk = 'k' + hash(JSON.stringify(spec)), key = id + '|' + anim + '|' + ph + '|' + ty + '|' + H + '|' + kk;
      let c = cache.get(key); if (c) { cache.delete(key); cache.set(key, c); G.stats.hits++; return c; }
      const o = { speed: anim === 'jog' ? 0.6 : 0.5, foot: /_m$/.test(anim) ? 'left' : 'right' };
      const pose = window.Rig2DPoses.get(name, ph / STEPS, o);
      const tb = performance.now(); const f = window.Rig2D.bake(st.m, pose, { height: H, yaw: ty * Math.PI / 8, kit: kk, kitSpec: spec, isGK: gk });
      const dt = performance.now() - tb; G.stats.ms += dt; if (dt > G.stats.maxMs) G.stats.maxMs = dt; c = f.canvas; c.ox = Math.round(f.ox); c.oy = Math.round(f.oy);
      cache.set(key, c); G.stats.bakes++; if (cache.size > CAP) cache.delete(cache.keys().next().value);
      return c;
    } catch (e) { G.stats.fails++; if (G.stats.fails > 20) G.on = false; return null; }                 // never take the match down: disable and fall back
  };
  G.warm = function (cards) { try { if (!indexState) loadIndex(); (cards || []).forEach(c => { if (c && c.id && index && index[c.id] && !models[c.id]) loadModel(c.id); }); } catch (e) { /* optional */ } };
})();
