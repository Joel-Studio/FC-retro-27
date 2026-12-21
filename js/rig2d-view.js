/* =============================================================================
 * rig2d-view.js  (v404)  -  multi-view 2D rig. Real drawn angles instead of one bone-billboarded art.
 *
 * The kit supplies one painted body in 5 genuinely drawn views (front, front-3/4, side, rear-3/4, rear; the left half is the mirror).
 * Each view is cut once into the same 13 layers the v403 rig uses, then re-posed by a skeleton solved in 3D. No 3D mesh, no redrawn bodies.
 *   - bodies: shared art, recoloured per player (skin tone) and per match (kit colours via RigKit).
 *   - heads:  the player's OWN supplied head at the front and 3/4 views (identity), the kit's per-player hairstyle head at side / rear (so Haaland's bun, etc.).
 *   - solver: DELTA formulation. A layer keeps its drawn pose at its sector centre yaw; the pose only adds the change of the projected bone
 *     (translation, rotation, length) between the sector centre and the real yaw. At rest, at any sector centre, the art is untouched.
 * v405: OFF by default (the players' own supplied art on the v403 rig is the default). Switch ON: localStorage.rut_view = '1'.
 * ========================================================================== */
(function () {
  'use strict';
  const RUT = window.RUT = window.RUT || {};
  const RV = RUT.RigView = window.RigView = { on: true, stats: { models: 0, fails: 0, loads: 0 } };
  try { RV.on = localStorage.getItem('rut_view') === '1'; } catch (e) { /* storage blocked: stay off */ }
  const ROOT = window.RUT_VIEW_ROOT || ((window.RUT_RIG_ROOT || 'assets/rig/') + 'v2/');
  const B64 = !!window.RUT_RIG_B64;
  const ANG = ['front', 'frontRight', 'right', 'rearRight', 'rear'], SECT = Math.PI / 4;
  const LAYER_ORDER = ['pelvis', 'leftThigh', 'leftShin', 'leftBoot', 'rightThigh', 'rightShin', 'rightBoot', 'torso', 'leftUpperArm', 'leftForearm', 'rightUpperArm', 'rightForearm', 'head'];
  const HEAD_BOX = { x: 43, y: 7, w: 42, h: 42 };                      // kit head cell (48) shrunk by the kit's own headScaleAdjustment 0.875, chin on the collar
  const H_FIG = 177, TOP_Y = 7, GROUND = 184, CX = 64;                 // figure height in cell units (head top 7 .. soles 184)
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  const getImg = name => B64 ? fetch(ROOT + name + '.txt').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => loadImg('data:image/png;base64,' + t.trim())) : loadImg(ROOT + name);
  const getJson = name => fetch(ROOT + name).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const mk = (w, h) => window.Rig2D.createCanvas(w, h);
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- shared data (one body atlas, the roster list, head packs of 16 players) ---------------- */
  const shared = { s: 0, meta: null, atlas: null, players: null }, groups = {}, recs = {}, models = {};
  function repaint() { try { const g = RUT.Rig2DGame; if (g && g.repaintCards) g.repaintCards(); } catch (e) { /* cards fill in on the next load */ } }
  function startShared() {
    shared.s = 1;
    Promise.all([getJson('body.json'), getJson('players.json'), getImg('body.png')]).then(([meta, players, img]) => {
      shared.meta = meta; shared.players = players; const c = mk(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); shared.atlas = c; shared.s = 2; repaint();
    }).catch(() => { shared.s = 3; RV.stats.fails++; });
  }
  function startGroup(g) {
    const st = groups[g] = { s: 1, img: null };
    getImg('heads/' + g + '.png').then(img => { st.img = img; st.s = 2; RV.stats.loads++; repaint(); }).catch(() => { st.s = 3; RV.stats.fails++; });
    return st;
  }
  /** 0 = not asked, 1 = loading, 2 = ready, 3 = not available (use the v403 rig) */
  RV.state = function (id) {
    if (!RV.on || !window.Rig2D) return 3;
    if (!shared.s) startShared(); if (shared.s === 1) return 1; if (shared.s === 3) return 3;
    const pl = shared.players[id]; if (!pl) return 3;
    const g = groups[pl.g] || startGroup(pl.g); return g.s;
  };
  RV.warm = function (ids) { try { (ids || []).forEach(id => RV.state(id)); } catch (e) { /* optional */ } };
  function record(id) {
    let r = recs[id]; if (r) return r;
    const pl = shared.players[id], g = groups[pl.g]; r = recs[id] = { skin: hex(pl.s), w: pl.w, heads: [] };
    for (let k = 0; k < 4; k++) { const c = mk(48, 48); c.getContext('2d').drawImage(g.img, k * 48, pl.r * 48, 48, 48, 0, 0, 48, 48); r.heads.push(c); }
    return r;
  }

  /* ---------------- per-player recolour of the shared body ---------------- */
  const SKIN_BASE = [205, 156, 117];
  const skinPix = (d, k) => d[k] > d[k + 2] * 1.13 && d[k] > d[k + 1] * 1.025 && d[k + 1] > d[k + 2] * 1.045 && d[k] > 60;
  function recolour(c, skin, gk, name) {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    const sleeve = gk && /Arm$|UpperArm|Forearm/.test(name);
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k + 3] || !skinPix(d, k)) continue;
      if (sleeve) { const lum = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2], v = Math.min(255, lum * 1.38); d[k] = d[k + 1] = d[k + 2] = v; continue; }   // goalkeeper: long sleeves and gloves take the kit colours
      for (let q = 0; q < 3; q++) d[k + q] = Math.max(0, Math.min(255, Math.round(d[k + q] * skin[q] / Math.max(SKIN_BASE[q], 20))));
      // pale skin must stay clearly more saturated than white cloth (RigKit only touches low-saturation pixels): keep skin at >= 0.28
      if (d[k] > 0) { const b2 = Math.min(d[k + 2], d[k] * 0.72), g2 = Math.min(d[k + 1], d[k] * 0.86); d[k + 2] = b2; d[k + 1] = g2; }
    }
    g.putImageData(im, 0, 0); return c;
  }

  /* ---------------- view model (same shape as a v403 rig model, plus .view/.solve3) ---------------- */
  function makeModel(id, v, gk) {
    const rec = record(id), vm = shared.meta[ANG[v]], layers = {};
    for (const l of vm.layers) {
      const c = mk(l.w, l.h); c.getContext('2d').drawImage(shared.atlas, l.ax, l.ay, l.w, l.h, 0, 0, l.w, l.h);
      recolour(c, rec.skin, gk, l.name); layers[l.name] = { name: l.name, img: c, x: l.x, y: l.y, w: l.w, h: l.h };
    }
    const hc = mk(HEAD_BOX.w, HEAD_BOX.h); { const g = hc.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(rec.heads[v <= 1 ? 0 : v - 1], 0, 0, 48, 48, 0, 0, HEAD_BOX.w, HEAD_BOX.h); }
    layers.head = { name: 'head', img: hc, x: HEAD_BOX.x, y: HEAD_BOX.y, w: HEAD_BOX.w, h: HEAD_BOX.h };
    const sole = {}; for (const side of ['left', 'right']) { const b = layers[side + 'Boot']; sole[side + 'Boot'] = [[b.x + b.w * 0.22, b.y + b.h - 1], [b.x + b.w * 0.82, b.y + b.h - 1]]; }
    const A = Object.assign({}, vm.anchors); A.pelvis = [CX, A.pelvis[1]];
    const meta = { anchors: A, sole: { left: GROUND, right: GROUND }, order: LAYER_ORDER, width: 128, height: 192 };
    RV.stats.models++;
    return { id, meta, layers, order: LAYER_ORDER, sole, W: 128, H: H_FIG, y0: TOP_Y, scratch: {}, kits: {}, _absorbed: true,
      view: { v, yawC: v * SECT, back: v >= 3, side: v === 2, sx: rec.w }, kitp: { numY: 58, numSc: 3 }, solve3: solve3v };
  }
  /** model for a facing angle (radians, negative = mirrored). Returns null while data is not ready. */
  RV.model = function (id, yaw, gk) {
    if (RV.state(id) !== 2) return null;
    const v = clamp(Math.round(Math.abs(yaw) / SECT), 0, 4), key = id + '|' + v + '|' + (gk ? 1 : 0);
    return models[key] || (models[key] = makeModel(id, v, gk));
  };

  /* ---------------- solver ---------------- */
  const BONES = { // name: [parent, pivotJoint, childJoint, lateralSign, widthDepthRatio]
    pelvis: [null, 'pelvis', 'waist', 0, 0.62], torso: ['pelvis', 'waist', 'neck', 0, 0.55], head: ['torso', 'neck', 'head', 0, 1.0],
    leftUpperArm: ['torso', 'leftShoulder', 'leftElbow', -1, 1], leftForearm: ['leftUpperArm', 'leftElbow', 'leftWrist', -1, 1],
    rightUpperArm: ['torso', 'rightShoulder', 'rightElbow', 1, 1], rightForearm: ['rightUpperArm', 'rightElbow', 'rightWrist', 1, 1],
    leftThigh: ['pelvis', 'leftHip', 'leftKnee', -1, 1], leftShin: ['leftThigh', 'leftKnee', 'leftAnkle', -1, 1], leftBoot: ['leftShin', 'leftAnkle', null, -1, 1],
    rightThigh: ['pelvis', 'rightHip', 'rightKnee', 1, 1], rightShin: ['rightThigh', 'rightKnee', 'rightAnkle', 1, 1], rightBoot: ['rightShin', 'rightAnkle', null, 1, 1],
  };
  // canonical rest skeleton (cell units; x lateral from the body centre, y down, z forward) - the stance of the kit's front view
  const CAN = { pelvis: [0, 113, 0], waist: [0, 96, 0], neck: [0, 46, 0], head: [0, 28, 0],
    leftShoulder: [-26, 57, 0], leftElbow: [-37, 84, 0], leftWrist: [-37, 109, 0], rightShoulder: [26, 57, 0], rightElbow: [37, 84, 0], rightWrist: [37, 109, 0],
    leftHip: [-11, 104, 0], leftKnee: [-16, 132, 0], leftAnkle: [-20, 170, 0], rightHip: [11, 104, 0], rightKnee: [16, 132, 0], rightAnkle: [20, 170, 0] };
  const SOLE3 = [[0, 14, -8], [0, 14, 12]];                              // heel and toe relative to the ankle
  const m3 = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
  const rx = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  const ry = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  const rz = (t, o) => { const c = Math.cos(t), s = Math.sin(t) * o; return [c, s, 0, -s, c, 0, 0, 0, 1]; };
  const mv = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  function solve3v(model, pose, view) {
    view = view || {}; const V = model.view, A = model.meta.anchors, psi = V.yawC;
    const yawIn = view.yaw === undefined ? psi : view.yaw, flip = yawIn < 0, Phi = Math.abs(yawIn), pitch = view.pitch === undefined ? 0.35 : view.pitch, sPt = Math.sin(pitch);
    const rot = pose.rot || {}, abd = pose.abd || {}, sy = pose.sy || {}, k = model.H / 256, order = model.order;
    const cP = Math.cos(Phi), sP = Math.sin(Phi), c0 = Math.cos(psi), s0 = Math.sin(psi);
    const projAt = (p, c, s) => { const xc = p[0] * c + p[2] * s, zc = -p[0] * s + p[2] * c; return [xc, p[1] + zc * sPt, zc]; };
    const R = {}, P = {}, E = {};
    for (const n of order) {
      const [par, pj, cj, o] = BONES[n]; let loc = I3; const th = rot[n] || 0;
      if (n === 'pelvis') loc = ry(pose.pelvisTwist || 0);
      else if (n === 'torso') loc = m3(ry(pose.twist || 0), rx(th));
      else if (n === 'head') loc = m3(ry(pose.headYaw || 0), rx(th));
      else if (/Boot$/.test(n)) loc = rx(th);
      else loc = m3(rx(th), rz(abd[n] || 0, o));
      R[n] = par ? m3(R[par], loc) : loc;
      const d = CAN[pj];
      if (!par) P[n] = [d[0] + (pose.dx || 0) * k, d[1] + (pose.dy || 0) * k, (pose.dz || 0) * k];
      else { const d0 = CAN[BONES[par][1]], v = mv(R[par], [d[0] - d0[0], d[1] - d0[1], d[2] - d0[2]]); P[n] = [P[par][0] + v[0], P[par][1] + v[1], P[par][2] + v[2]]; }
    }
    const bone0 = {};
    for (const n of order) {
      const [par, pj, cj] = BONES[n], d = CAN[pj], c = cj ? CAN[cj] : [d[0], d[1] + 14, d[2]], kk = sy[n] === undefined ? 1 : sy[n];
      bone0[n] = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const v = mv(R[n], [bone0[n][0], bone0[n][1] * kk, bone0[n][2]]); E[n] = [P[n][0] + v[0], P[n][1] + v[1], P[n][2] + v[2]];
    }
    // plant: lowest planted sole (body-frame y) on the ground line
    const plant = pose.plant || 'both'; let maxY = -1e9; const soleP = {};
    for (const b of ['leftBoot', 'rightBoot']) {
      soleP[b] = SOLE3.map(q => { const v = mv(R[b], q); return [P[b][0] + v[0], P[b][1] + v[1], P[b][2] + v[2]]; });
      if (plant === 'both' || plant === b) for (const q of soleP[b]) if (q[1] > maxY) maxY = q[1];
    }
    let dyPlant = (plant === 'none' || plant === 'body') ? 0 : GROUND - maxY; dyPlant -= (pose.air || 0) * k;
    const proj = p => { const q = projAt(p, cP, sP); return [q[0], q[1] + dyPlant, q[2]]; };
    const roll = rot.pelvis || 0, rc = Math.cos(roll), rs = Math.sin(roll), O = proj(P.pelvis);
    const rl = p => { const x = p[0] - O[0], y = p[1] - O[1]; return [O[0] + x * rc - y * rs, O[1] + x * rs + y * rc, p[2]]; };
    const wf = (d, ph) => Math.sqrt(Math.cos(ph) ** 2 + (d * Math.sin(ph)) ** 2);
    const M = {}, Z = {}, sx = V.sx || 1;
    for (const n of order) {
      const [par, pj, cj, o, dr] = BONES[n];
      const a = A[pj], c = cj ? A[cj] : [a[0], a[1] + 14], ur = [c[0] - a[0], c[1] - a[1]], lr = Math.hypot(ur[0], ur[1]) || 1, ar = [ur[0] / lr, ur[1] / lr], pr = [-ar[1], ar[0]];
      const b0 = projAt(bone0[n], c0, s0), l0 = Math.hypot(b0[0], b0[1]) || 1;
      const p0 = rl(proj(P[n])), p1 = rl(proj(E[n])), vp = [p1[0] - p0[0], p1[1] - p0[1]], lp = Math.hypot(vp[0], vp[1]);
      let dth = 0, sl = 1;
      if (lp > 1e-3 && l0 > 2) { dth = Math.atan2(vp[1], vp[0]) - Math.atan2(b0[1], b0[0]); sl = clamp(lp / l0, 0.3, 1.25); }
      let sw = 1;
      if (n === 'torso' || n === 'pelvis') sw = clamp(wf(dr, Phi + (n === 'torso' ? (pose.twist || 0) : (pose.pelvisTwist || 0))) / wf(dr, psi), 0.8, 1.35);
      else if (n === 'head') sw = clamp(wf(0.9, Phi + (pose.twist || 0) + (pose.headYaw || 0)) / wf(0.9, psi), 0.9, 1.12);
      const cc = Math.cos(dth), ss = Math.sin(dth), ap = [ar[0] * cc - ar[1] * ss, ar[0] * ss + ar[1] * cc], pp = [-ap[1], ap[0]];
      const a00 = sw * pp[0] * pr[0] + sl * ap[0] * ar[0], a01 = sw * pp[0] * pr[1] + sl * ap[0] * ar[1], a10 = sw * pp[1] * pr[0] + sl * ap[1] * ar[0], a11 = sw * pp[1] * pr[1] + sl * ap[1] * ar[1];
      const r0 = projAt(CAN[pj], c0, s0), tx = a[0] + (p0[0] - r0[0]), ty = a[1] + (p0[1] - r0[1]);          // pivot: drawn position + the change since the sector centre
      M[n] = [a00, a10, a01, a11, tx - (a00 * a[0] + a01 * a[1]), ty - (a10 * a[0] + a11 * a[1])];
      Z[n] = (proj(P[n])[2] + proj(E[n])[2]) * 0.5;
    }
    // Carry the painted attachment point with the parent through foreshortening.
    // This keeps the elbow, knee and ankle connected at oblique angles.
    for (const n of order) {
      if (!/Forearm$|Shin$|Boot$/.test(n)) continue;
      const [parent, joint] = BONES[n], [x,y] = A[joint];
      const m=M[n], p=M[parent];
      m[4]=p[4]+(p[0]-m[0])*x+(p[2]-m[2])*y;
      m[5]=p[5]+(p[1]-m[1])*x+(p[3]-m[3])*y;
    }
    // body bulk of this player: horizontal scale about the body centre (the supplied models' widthScale)
    if (sx !== 1) for (const n of order) { const m = M[n]; m[0] *= sx; m[2] *= sx; m[4] = CX + sx * (m[4] - CX); }
    const eps = model.H * 0.022, Zq = {}; for (const n of order) Zq[n] = Math.round(Z[n] / eps);
    const draw = order.slice().sort((x, y) => (Zq[x] - Zq[y]) || (order.indexOf(x) - order.indexOf(y)));
    { const hi = draw.indexOf('head'), ti = draw.indexOf('torso'); if (hi >= 0 && ti >= 0 && hi < ti) { draw.splice(hi, 1); draw.splice(draw.indexOf('torso') + 1, 0, 'head'); } }
    if ((abd.leftUpperArm || 0) > 1.6 || (abd.rightUpperArm || 0) > 1.6) { const hi = draw.indexOf('head'); if (hi >= 0) { draw.splice(hi, 1); draw.push('head'); } }   // arms raised (celebration): the face stays visible
    let dyScr = 0;
    if (plant === 'body') { let low = -1e9; for (const n of order) { const l = model.layers[n]; for (const cn of [[l.x, l.y + l.h], [l.x + l.w, l.y + l.h]]) { const m = M[n], q = m[1] * cn[0] + m[3] * cn[1] + m[5]; if (q > low) low = q; } } dyScr = GROUND - low - (pose.air || 0) * k; for (const n of order) M[n][5] += dyScr; }
    const solesScr = {}; for (const b in soleP) solesScr[b] = soleP[b].map(q => { const r = rl(proj(q)); return [r[0], r[1] + dyScr]; });
    return { M, draw, Phi, flip, sole: solesScr, groundRest: GROUND, dyPlant: 0, back: false };
  }
  RV.solve3v = solve3v;
})();
