/* =============================================================================
 * rig2d-game.js  (v404)  —  bridge between the match renderer and the 2.5D rig (rig2d.js, rig2d-poses.js, rig2d-kit.js)
 * The rig re-poses the player's OWN supplied art as 13 bone-driven layers (no 3D mesh, no redrawn body) and bakes each frame to pixel art.
 * Players listed in assets/rig/index.json (all 484 supplied models) use it; cards without supplied art (the generated reserve pool) keep the existing sprites (sprite() returns null and engine.js falls back).
 * Switch off: localStorage.rut_rig2d = '0' (or Settings > New 2.5D players).  Every failure path returns null, so the old renderer is always the safety net.
 * ========================================================================== */
(function () {
  'use strict';
  const RUT = window.RUT = window.RUT || {};
  const pairCache = {};
  const ROOT = window.RUT_RIG_ROOT || 'assets/rig/', STEPS = 36, CAP = (window.RUT_LITE ? 700 : 1600);
  const G = RUT.Rig2DGame = { on: false, ready: 0, stats: { bakes: 0, hits: 0, fails: 0, ms: 0, maxMs: 0 } };
  try { G.on = localStorage.getItem('rut_rig2d') === '1'; } catch (e) { /* storage blocked: stay off */ }   // v407: OFF by default - the cartoon pixel players are the game's look; opt in with localStorage.rut_rig2d='1'
  let index = null, indexState = 0;                                   // 0 not asked, 1 loading, 2 ready, 3 failed
  const models = {}, cache = new Map(); G.models = models;
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  function loadIndex() {
    if (indexState) return; indexState = 1;
    fetch(ROOT + 'index.json').then(r => r.json()).then(j => { index = j.players || {}; indexState = 2; setTimeout(repaint, 0); }).catch(() => { indexState = 3; });
  }
  // v403: one file per player (assets/rig/<id>.rig = header JSON + the 13 layer PNGs), so a match needs about 22 requests instead of 290
  function loadModel(id) {
    const st = models[id] = { s: 1, m: null };
    // hosts that cannot serve .rig (the artifact page) publish packs as base64 text: window.RUT_RIG_B64 = true.
    // Players up to window.RUT_RIG_B64_SPLIT have their own <id>.rig.txt; later ones ride in pair bundles (<root>pair/<k>.txt, lines "id base64") to stay under a host's file-count limit.
    const B64 = !!window.RUT_RIG_B64, SPLIT = window.RUT_RIG_B64_SPLIT || 1e9, num = +id.slice(1);
    const dec = (t) => { const b = atob(t.trim()), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    const pairUrl = ROOT + 'pair/' + ((num - SPLIT - 1) >> 1) + '.txt';
    (B64 ? (num <= SPLIT ? fetch(ROOT + id + '.rig.txt').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(dec)
      : (pairCache[pairUrl] = pairCache[pairUrl] || fetch(pairUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => { const m = {}; for (const ln of t.split('\n')) { const k = ln.indexOf(' '); if (k > 0) m[ln.slice(0, k)] = ln.slice(k + 1); } return m; })).then(m => { if (!m[id]) throw new Error('missing'); return dec(m[id]); }))
      : fetch(ROOT + id + '.rig').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }))
    .then(async buf => {
      const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl, imgs = {};
      await Promise.all(Object.keys(head.parts).map(async n => {
        const o = head.parts[n], url = URL.createObjectURL(new Blob([new Uint8Array(buf, base + o[0], o[1])], { type: 'image/png' }));
        try { imgs[n] = await loadImg(url); } finally { URL.revokeObjectURL(url); }
      }));
      st.m = window.Rig2D.load(head.model, imgs); st.s = 2; G.ready++; repaint();
    }).catch(() => { st.s = 3; G.stats.fails++; });
  }
  const HOLD = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; c.ox = 1; c.oy = 1; c.rig = true; return c; })();   // v406: drawn for the few frames while a player's parts are still arriving, so the legacy figure never flashes up
  // game animation name -> [rig pose, time scale, options]; anything not here falls back to the old sprite
  const MAP = { walk: 'walk', jog: 'run', sprint: 'sprint', dribble: 'dribble', slide: 'tackle', tackle: 'challenge', tackle_m: 'challenge', poke: 'challenge', poke_m: 'challenge', header: 'header',
    shot: 'shoot', shot_m: 'shoot', pass: 'pass', pass_m: 'pass', chip: 'lob', chip_m: 'lob', volley: 'shoot', volley_m: 'shoot', fk: 'shoot', heel: 'pass', clear: 'shoot', clear_m: 'shoot',
    outside: 'pass', outside_m: 'pass', trap: 'first-touch', touch: 'first-touch', chest: 'first-touch', thigh: 'first-touch', stumble: 'stumble', down: 'down', up: 'celebrate', cross: 'celebrate',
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
  const gaitStates = new WeakMap();
  function transition(player, name, clock) {
    if (!Number.isFinite(clock)) return null;
    const prev = gaitStates.get(player);
    if (!/^(walk|run|dribble|sprint)$/.test(name)) {
      if (prev) gaitStates.delete(player);
      return null;
    }
    if (!prev || clock < prev.start || prev.name !== name) {
      gaitStates.set(player, {name, from: prev && prev.name, start: clock});
    }
    const state = gaitStates.get(player);
    const step = Math.round((clock - state.start) * 40);
    return state.from && step < 5 ? {from: state.from, step} : null;
  }
  G.sprite = function (p, L, anim, t, yaw, scale, clock) {
    try {
      if (!G.on || !window.Rig2D || !window.Rig2DPoses || !L) return null;
      const id = p.card && (p.card.baseId || p.card.id); if (!id) return null;           // promo cards share the art of their base player
      if (!indexState) loadIndex(); if (indexState !== 2 || !index[id]) return null;
      const name = anim.startsWith('celeb_') ? 'celebrate' : MAP[anim]; if (!name) return null;
      // Wrap before choosing the drawn view so repeated turns never stick on the rear.
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      const blend = transition(p, name, clock);
      const sectors = window.RUT_LITE ? 8 : 16;
      yaw = Math.round(yaw * sectors / Math.PI) * Math.PI / sectors;
      const RV = RUT.RigView; let vm = null, gk = !!index[id].gk;
      if (RV && RV.on) { const vs = RV.state(id); if (vs === 1) return HOLD; if (vs === 2) { vm = RV.model(id, yaw, !!p.isGK); gk = !!p.isGK; } }
      let st = null;
      if (!vm) { st = models[id] || (loadModel(id), models[id]); if (st.s === 1) return HOLD; if (st.s !== 2) return null; if (gk !== !!p.isGK && /^gk-/.test(name)) return null; }
      // The simulation enters follow-through at 0.42. Draw contact on that tick.
      if (p.cool && p.cool.kick > 0 && /^(pass|shoot|lob)$/.test(name))
        t = 0.5 + 0.5 * Math.max(0, (t - 0.42) / 0.58);
      const loop = /^(idle|walk|run|sprint|dribble|gk-ready|celebrate)$/.test(name);

      const ph = loop ? Math.round(((t % 1) + 1) % 1 * STEPS) % STEPS : Math.round(Math.min(1, Math.max(0, t)) * STEPS);
      const steps = vm ? sectors : 8, ty = Math.round(yaw * steps / Math.PI), H = Math.max(18, Math.min(150, Math.round(scale * 56 / 2) * 2));
      const spec = kitOf(L); if (vm && yaw < 0) spec._m = true;                          // mirrored sprites carry a mirrored number so it reads correctly
      const kk = 'k' + hash(JSON.stringify(spec)), key = id + '|' + (vm ? 'v|' : '') + (gk ? 'gk|' : 'field|') + (blend ? blend.from + blend.step : '') + anim + '|' + ph + '|' + ty + '|' + H + '|' + kk;
      let c = cache.get(key); if (c) { cache.delete(key); cache.set(key, c); G.stats.hits++; return c; }
      const o = { speed: anim === 'jog' ? 0.6 : 0.5, foot: /_m$/.test(anim) ? 'left' : 'right', seed: id, high: anim === 'dive_hi' }; if (vm) o.legs = [39, 58];   // v406: the kit-body rig has longer shins; the default old rig keeps 40/45
      const pose = window.Rig2DPoses.get(name, ph / STEPS, o);
      if (blend) {
        const source = window.Rig2DPoses.get(blend.from, ph / STEPS, {...o, speed: blend.from === 'run' ? 0.6 : 0.5});
        const f = blend.step / 5, u = f * f * (3 - 2 * f);
        for (const group of ['rot', 'abd']) {
          for (const bone of Object.keys(pose[group] || {}))
            pose[group][bone] = (source[group]?.[bone] || 0) * (1-u) + pose[group][bone] * u;
        }
        for (const axis of ['air','dz','twist','pelvisTwist'])
          pose[axis] = (source[axis] || 0) * (1-u) + (pose[axis] || 0) * u;
      }
      const tb = performance.now(); const f = window.Rig2D.bake(vm || st.m, pose, { direct: !!vm, height: H, yaw: ty * Math.PI / steps, kit: kk, kitSpec: spec, isGK: gk, rim: vm ? 0.12 : 0.10 });
      const dt = performance.now() - tb; G.stats.ms += dt; if (dt > G.stats.maxMs) G.stats.maxMs = dt; c = f.canvas; c.ox = Math.round(f.ox); c.oy = Math.round(f.oy); c.rig = true;
      cache.set(key, c); G.stats.bakes++; if (cache.size > CAP) cache.delete(cache.keys().next().value);
      return c;
    } catch (e) { G.stats.fails++; G.lastError = e && e.stack || String(e); if (G.stats.fails > 20) G.on = false; return null; }                 // never take the match down: disable and fall back
  };
  G.warm = function (cards) { try { if (!indexState) loadIndex(); (cards || []).forEach(c => { const k = c && (c.baseId || c.id); if (k && index && index[k] && !models[k]) loadModel(k); }); } catch (e) { /* optional */ } };

  // ---- v403: card figures. The same supplied art and the same kit rules as the match, in a signature pose, so a card and the pitch agree.
  // PixelArt.cardFigure() asks here first. While a player's parts are still arriving the <img> gets a transparent pixel tagged "#rig=id|pose";
  // every load re-paints those images, so cards drawn before the parts arrive fill in by themselves.
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAIAACwAAAAAAQABAAACAkQBADs=';
  const CARD_OUT = [['idle', 0.1], ['dribble', 0.3], ['run', 0.3], ['first-touch', 0.45], ['pass', 0.55], ['shoot', 0.42], ['idle', 0.6]], CARD_GK = [['gk-ready', 0.1], ['gk-catch', 0.5], ['gk-parry', 0.5]];
  const figs = new Map();
  function cardUrl(card, pose, st, id) {
    const RV = RUT.RigView, vm = (RV && RV.on && RV.state(id) === 2) ? RV.model(id, 0.7, card.position === 'GK') : null; if (!vm && !st) return null;
    const gk = card.position === 'GK'; let h = 7; for (let i = 0; i < card.name.length; i++) h = (h * 31 + card.name.charCodeAt(i)) >>> 0;
    let pz = pose === 'up' || pose === 'cross' ? ['celebrate', 0.3] : (gk ? CARD_GK : CARD_OUT)[h % (gk ? CARD_GK : CARD_OUT).length];
    const PA = RUT.PixelArt, L = PA.lookFor(card.name, RUT.DB.kitFor(card.club), gk, 0, { club: card.club, number: card.details && card.details.number, strength: card.sub && card.sub.strength });
    const spec = kitOf(L), key = id + '|' + (vm ? 'v|' : '') + pz[0] + '|' + hash(JSON.stringify(spec));
    let u = figs.get(key); if (u) return u;
    const o = { speed: 0.5, foot: 'right' }; if (vm) o.legs = [39, 58]; const pose2 = window.Rig2DPoses.get(pz[0], pz[1], o);
    const f = window.Rig2D.bake(vm || st.m, pose2, { height: pz[0] === 'celebrate' ? 78 : 96, yaw: vm ? 0.7 : 0.44, kit: 'c' + key, kitSpec: spec, isGK: gk, rim: vm ? 0.12 : 0.10 }), c = document.createElement('canvas');
    const SQ = 112; c.width = c.height = SQ * 2; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;                  // the card frame is square: feet on the bottom line, figure centred
    x.drawImage(f.canvas, Math.round(SQ / 2 - f.ox) * 2, Math.round(SQ - 5 - f.oy) * 2, f.canvas.width * 2, f.canvas.height * 2);
    figs.set(key, u = c.toDataURL()); return u;
  }
  G.cardFigure = function (card, pose) {
    try {
      if (!G.on || !window.Rig2D || !window.Rig2DPoses || !card) return null;
      const id = card.baseId || card.id; if (!indexState) loadIndex(); if (indexState === 3) return null;
      if (indexState === 2 && !index[id]) return null;                 // no supplied art for this card: the old figure stays
      { const RV = RUT.RigView; if (RV && RV.on && indexState === 2) { const vs = RV.state(id); if (vs === 2) return cardUrl(card, pose, null, id); if (vs === 1) return BLANK + '#rig=' + encodeURIComponent(JSON.stringify([id, pose || '', card.name, card.club, card.position, card.id])); } }
      const st = models[id] || (indexState === 2 ? (loadModel(id), models[id]) : null);
      if (st && st.s === 2) return cardUrl(card, pose, st, id);
      if (st && st.s === 3) return null;
      return BLANK + '#rig=' + encodeURIComponent(JSON.stringify([id, pose || '', card.name, card.club, card.position, card.id]));
    } catch (e) { return null; }
  };
  function repaint() {
    try {
      document.querySelectorAll('img[src*="#rig="]').forEach(im => {
        const a = JSON.parse(decodeURIComponent(im.getAttribute('src').split('#rig=')[1])), id = a[0], st = models[id];
        if (indexState === 2 && !index[id]) { im.src = BLANK; return; }
        { const RV = RUT.RigView; if (RV && RV.on) { const vs = RV.state(id); if (vs === 2) { const card = (RUT.DB && RUT.DB.byId && RUT.DB.byId[a[5]]) || { name: a[2], club: a[3], position: a[4], baseId: id }; im.src = cardUrl(card, a[1], null, id); return; } if (vs === 1) return; } }
        if (!st) { if (indexState === 2) loadModel(id); return; }
        if (st.s === 2) { const card = (RUT.DB && RUT.DB.byId && RUT.DB.byId[a[5]]) || { name: a[2], club: a[3], position: a[4], baseId: id }; im.src = cardUrl(card, a[1], st, id); }
      });
    } catch (e) { /* cards keep their blank until the next load */ }
  }
  G.repaintCards = repaint;
  loadIndex();                                                      // fetch the roster list at boot so the first match already knows who has parts
})();
