/*
 * rig2d.js - 2D cut-out rig for the FC RETRO 27 player models.
 *
 *  Rig.load(meta, images)            -> model (layers keyed by name)
 *  Rig.solve(model, pose, view)      -> { M:{layer:matrix}, sole:{leftBoot:[x,y],rightBoot:[x,y],...}, dyPlant }
 *  Rig.bake(model, pose, opts)       -> { canvas, ox, oy, scale }   (pixel-art frame, ground point at ox,oy)
 *
 * Conventions: rest space = source-art pixels (y down). Positive rotation = clockwise on screen.
 * For a figure facing screen-right a forward-swinging leg is a NEGATIVE angle and a forward-leaning torso is POSITIVE.
 * No allocation per call except the returned canvas; scratch canvases are reused per model size.
 */
(function (root) {
  'use strict';
  const Rig = {};
  Rig.createCanvas = function (w, h) { const c = (typeof document !== 'undefined') ? document.createElement('canvas') : null; if (!c) throw Error('Rig.createCanvas must be set'); c.width = w; c.height = h; return c; };

  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const ID = [1, 0, 0, 1, 0, 0];
  const about = (J, th, sx, sy) => { // T(J) R(th) S(sx,sy) T(-J)
    const c = Math.cos(th), s = Math.sin(th);
    const a = c * sx, b = s * sx, cc = -s * sy, d = c * sy;
    return [a, b, cc, d, J[0] - (a * J[0] + cc * J[1]), J[1] - (b * J[0] + d * J[1])];
  };
  const apply = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  Rig.load = function (meta, images) {
    const layers = {};
    for (const l of meta.layers) layers[l.name] = Object.assign({ img: images[l.name] }, l);
    const by = (n) => layers[n];
    const sole = {};
    for (const side of ['left', 'right']) { const b = by(side + 'Boot'); sole[side + 'Boot'] = [[b.x + b.w * 0.22, b.y + b.h - 1], [b.x + b.w * 0.82, b.y + b.h - 1]]; }
    const model = { meta, layers, order: meta.order, sole, W: meta.width, H: meta.height, scratch: {} };
    if (!meta.view && !meta.noUnder) { try { Rig.fillUnder(model); } catch (e) { model.underErr = String(e); } }
    return model;
  };

  /* v405 "under-arm fill". The supplied art is cut into a straight torso strip and a straight pelvis strip; the shirt and shorts that sit UNDER the arms were never drawn
   * (the arms covered them). As soon as an arm swings off the body a slit opened and the outline pass filled it black. Here, once per model, each row of the torso / pelvis
   * layer is widened sideways to the rest silhouette's edge with its own fabric colour (median of the 3 nearest non-outline pixels, a touch darker as it is in shade).
   * At rest the arms cover it exactly, in motion it closes the gap. Works on every one of the 484 packs, no re-cut needed. */
  Rig.fillUnder = function (model) {
    const W = model.W, H = model.H, L = model.layers, A = model.meta.anchors, waistY = A.waist[1];
    const mask = Rig.createCanvas(W, H), mg = mask.getContext('2d'); for (const n of model.order) { const l = L[n]; if (l.img) mg.drawImage(l.img, l.x, l.y); }
    const md = mg.getImageData(0, 0, W, H).data, solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && md[(y * W + x) * 4 + 3] > 100;
    const thighTop = Math.min(L.leftThigh ? L.leftThigh.y : 1e9, L.rightThigh ? L.rightThigh.y : 1e9);
    for (const n of ['torso', 'pelvis']) {   // torso: the shirt under the arms. pelvis: the hip part of the shorts under the hands (the arm layers carry those pixels, so an arm that swings away left a hole)
      const l = L[n]; if (!l || !l.img) continue; const isT = n === 'torso', CAP = isT ? Math.max(4, Math.round(l.w * 0.115)) : 26, minLum = isT ? 70 : 38;
      const lc = Rig.createCanvas(l.w, l.h), lg = lc.getContext('2d'); lg.drawImage(l.img, 0, 0); const ld = lg.getImageData(0, 0, l.w, l.h).data;
      const rowExt = (y) => { let a = -1, b = -1; for (let x = 0; x < l.w; x++) if (ld[(y * l.w + x) * 4 + 3] > 100) { if (a < 0) a = x; b = x; } return a < 0 ? null : [a, b]; };
      let fullA = 1e9, fullB = -1; if (!isT) for (let y = 0; y < l.h; y++) if (l.y + y >= thighTop) { const e = rowExt(y); if (e) { fullA = Math.min(fullA, e[0]); fullB = Math.max(fullB, e[1]); } }   // the shorts' full width, seen where the thighs start
      const ext = []; let nl = 0, nr = 0;                                   // per row: how far to widen on the left / right
      for (let y = 0; y < l.h; y++) {
        const gy = l.y + y, e0 = rowExt(y);
        if (!e0 || gy >= (isT ? waistY : thighTop) || (!isT && gy < waistY)) { ext.push(null); continue; }
        const a = e0[0], b = e0[1]; let el = 0, er = 0;
        if (isT) { while (el < CAP && solid(l.x + a - 1 - el, gy)) el++; while (er < CAP && solid(l.x + b + 1 + er, gy)) er++; }
        else { el = Math.min(CAP, Math.max(0, a - fullA)); er = Math.min(CAP, Math.max(0, fullB - b)); }
        ext.push({ a, b, el, er }); if (el > nl) nl = el; if (er > nr) nr = er;
      }
      if (!nl && !nr) continue;
      const nw = l.w + nl + nr, nc = Rig.createCanvas(nw, l.h), ng = nc.getContext('2d'); ng.drawImage(l.img, nl, 0);
      const nid = ng.getImageData(0, 0, nw, l.h), nd = nid.data;
      const pick = (y, x0, dir) => { // median colour of the 3 nearest opaque, non-outline pixels walking inward from x0
        const c = []; for (let x = x0; x >= 0 && x < l.w && c.length < 3; x += dir) { const i = (y * l.w + x) * 4; if (ld[i + 3] > 100 && (ld[i] + ld[i + 1] + ld[i + 2]) / 3 > minLum) c.push([ld[i], ld[i + 1], ld[i + 2]]); }
        if (!c.length) return null; const m = k => c.map(v => v[k]).sort((p, q) => p - q)[c.length >> 1]; return [m(0) * 0.88, m(1) * 0.88, m(2) * 0.88];
      };
      const colL = [], colR = [];   // fill colours per row, then a 7-row vertical average so the fabric's shading does not band
      for (let y = 0; y < l.h; y++) { const e = ext[y]; colL.push(e && e.el ? pick(y, e.a, 1) : null); colR.push(e && e.er ? pick(y, e.b, -1) : null); }
      const sm = (col, y) => { let r = 0, g = 0, b = 0, n = 0; for (let k = -3; k <= 3; k++) { const c = col[y + k]; if (c) { r += c[0]; g += c[1]; b += c[2]; n++; } } return n ? [r / n, g / n, b / n] : null; };
      for (let y = 0; y < l.h; y++) { const e = ext[y]; if (!e) continue;
        const cl = e.el ? sm(colL, y) : null, cr = e.er ? sm(colR, y) : null;
        for (let k = 1; k <= e.el && cl; k++) { const i = (y * nw + (nl + e.a - k)) * 4; nd[i] = cl[0]; nd[i + 1] = cl[1]; nd[i + 2] = cl[2]; nd[i + 3] = 255; }
        for (let k = 1; k <= e.er && cr; k++) { const i = (y * nw + (nl + e.b + k)) * 4; nd[i] = cr[0]; nd[i + 1] = cr[1]; nd[i + 2] = cr[2]; nd[i + 3] = 255; }
      }
      ng.putImageData(nid, 0, 0); l.img = nc; l.x -= nl; l.w = nw; l.filled = [nl, nr];
    }
    // The forearm layers of short-sleeve players also carry a rectangular block of the shirt hem and the shorts beside the fist (the slicer cut a straight column). It flew off with the
    // hand in every run and shot frame as a grey box. The shorts / shirt under the hand are redrawn above (pelvis fill), so drop everything in the layer that is not skin or outline.
    // Long sleeves (a layer that is mostly cloth) and goalkeepers are left alone.
    if (!model.meta.gk) for (const n of ['leftForearm', 'rightForearm']) {
      const l = L[n]; if (!l || !l.img) continue; const c = Rig.createCanvas(l.w, l.h), g = c.getContext('2d'); g.drawImage(l.img, 0, 0); const im = g.getImageData(0, 0, l.w, l.h), d = im.data, N = l.w * l.h;
      const cloth = new Uint8Array(N); let op = 0, cl = 0;
      for (let k = 0; k < N; k++) { const i = k * 4; if (d[i + 3] < 100) continue; op++; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if ((mx ? (mx - mn) / mx : 0) <= 0.24 && lum >= 44) { cloth[k] = 1; cl++; } }
      if (!op || cl / op >= 0.6 || cl / op < 0.1) continue;
      for (let k = 0; k < N; k++) if (cloth[k]) d[k * 4 + 3] = 0;
      const seen = new Uint8Array(N), stk = new Int32Array(N); let best = null;                    // keep only the biggest connected piece (drops loose outline slivers of the removed block)
      for (let s0 = 0; s0 < N; s0++) { if (seen[s0] || d[s0 * 4 + 3] < 100) continue; const comp = []; let sp = 0; stk[sp++] = s0; seen[s0] = 1;
        while (sp) { const q = stk[--sp]; comp.push(q); const x = q % l.w, y = (q / l.w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= l.w || yy >= l.h) continue; const r = yy * l.w + xx; if (!seen[r] && d[r * 4 + 3] >= 100) { seen[r] = 1; stk[sp++] = r; } } }
        if (!best || comp.length > best.length) best = comp; }
      if (!best) continue; const keep = new Uint8Array(N); for (const q of best) keep[q] = 1; for (let k = 0; k < N; k++) if (!keep[k]) d[k * 4 + 3] = 0;
      g.putImageData(im, 0, 0); l.img = c; l.trimmed = true;
    }
    return model;
  };

  /* pose: {dx,dy,air, rot:{layer:rad}, sy:{layer:k}, plant:'both'|'leftBoot'|'rightBoot'|'none'}
   * view: {depth:0..1} 0 = limbs swing in the screen plane, 1 = swing is toward/away from the camera
   *       (swing angle is converted to limb foreshortening instead of a lateral scissor). */
  Rig.solve = function (model, pose, view) {
    const m = model.meta, A = m.anchors, rot = pose.rot || {}, sy = pose.sy || {};
    const depth = (view && view.depth) || 0;
    const M = {};
    const piv = (n) => A[m.pivot[n]];
    for (const n of model.order) {
      const par = m.parent[n];
      let th = rot[n] || 0, k = sy[n] === undefined ? 1 : sy[n];
      if (depth > 0 && par && /Thigh|Shin|UpperArm|Forearm/.test(n)) {
        // depth swing: keep a fraction of the angle as lateral motion, convert the rest to length foreshortening
        const lat = th * (1 - depth), fs = Math.cos(th * depth * 0.9);
        th = lat; k *= fs;
      }
      const L = about(piv(n), th, 1, k);
      M[n] = par ? mul(M[par], L) : mul([1, 0, 0, 1, (pose.dx || 0), (pose.dy || 0)], L);
    }
    const solePts = {};
    let maxY = -1e9, plantY = -1e9;
    const plant = pose.plant || 'both';
    for (const b of ['leftBoot', 'rightBoot']) {
      solePts[b] = model.sole[b].map(p => apply(M[b], p));
      for (const p of solePts[b]) { if (p[1] > maxY) maxY = p[1]; if (plant === 'both' || plant === b) if (p[1] > plantY) plantY = p[1]; }
    }
    const groundRest = Math.max(model.meta.sole.left, model.meta.sole.right);
    if (plant === 'body') { // lowest corner of any layer rectangle (slides, dives)
      plantY = -1e9;
      for (const n of model.order) { const l = model.layers[n], M2 = M[n]; for (const c of [[l.x, l.y + l.h], [l.x + l.w, l.y + l.h]]) { const q = apply(M2, c); if (q[1] > plantY) plantY = q[1]; } }
    }
    const dyPlant = plant === 'none' ? 0 : (groundRest - plantY);
    return { M, sole: solePts, dyPlant: dyPlant - (pose.air || 0), groundRest, maxY };
  };


  /* ---------- skeleton-driven billboards (no 3D mesh, no new pixels) ----------
   * The pose is solved as a 3D joint chain (sagittal swing, abduction, twist) and projected with a camera yaw/pitch.
   * Each layer stays the ORIGINAL art; it is only moved, rotated and stretched along its projected bone.
   * view: { yaw: facing angle in radians (0 = toward camera, PI/2 = screen-right, PI = away; negative = mirrored),
   *          pitch: camera tilt (default 0.35) } */
  const NATIVE_YAW = 25 * Math.PI / 180;
  const BONES = { // name: [parent, pivotJoint, childJoint, lateralSign, widthDepthRatio]
    pelvis: [null, 'pelvis', 'waist', 0, 0.62], torso: ['pelvis', 'waist', 'neck', 0, 0.55], head: ['torso', 'neck', 'head', 0, 1.0],
    leftUpperArm: ['torso', 'leftShoulder', 'leftElbow', -1, 1], leftForearm: ['leftUpperArm', 'leftElbow', 'leftWrist', -1, 1],
    rightUpperArm: ['torso', 'rightShoulder', 'rightElbow', 1, 1], rightForearm: ['rightUpperArm', 'rightElbow', 'rightWrist', 1, 1],
    leftThigh: ['pelvis', 'leftHip', 'leftKnee', -1, 1], leftShin: ['leftThigh', 'leftKnee', 'leftAnkle', -1, 1], leftBoot: ['leftShin', 'leftAnkle', null, -1, 1],
    rightThigh: ['pelvis', 'rightHip', 'rightKnee', 1, 1], rightShin: ['rightThigh', 'rightKnee', 'rightAnkle', 1, 1], rightBoot: ['rightShin', 'rightAnkle', null, 1, 1],
  };
  const m3 = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
  const rx = (t) => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; };          // y' = y c + z s ; z' = -y s + z c
  const ry = (t) => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  const rz = (t, o) => { const c = Math.cos(t), s = Math.sin(t) * o; return [c, s, 0, -s, c, 0, 0, 0, 1]; };    // outward abduction, o = lateral sign
  const mv = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  Rig.solve3 = function (model, pose, view) {
    view = view || {}; const A = model.meta.anchors, cx = A.pelvis[0], cosN = Math.cos(NATIVE_YAW);
    const yawIn = view.yaw === undefined ? NATIVE_YAW : view.yaw, flip = yawIn < 0, Phi = Math.abs(yawIn), pitch = view.pitch === undefined ? 0.35 : view.pitch;
    const rot = pose.rot || {}, abd = pose.abd || {}, sy = pose.sy || {};
    const rest = (n) => [(A[n][0] - cx) / cosN, A[n][1], 0];
    const R = {}, P = {}, E = {}, order = model.order;
    const cP = Math.cos(Phi), sP = Math.sin(Phi), sPt = Math.sin(pitch);
    const out = {}; let ground = 0;
    const planeY = (v) => v; // body-frame y is kept for planting
    // pass 1: joint chain in body space
    for (const n of order) {
      const [par, pj, cj, o] = BONES[n];
      let loc = I3;
      let th = rot[n] || 0;
      if (n === 'pelvis') loc = ry(pose.pelvisTwist || 0);
      else if (n === 'torso') loc = m3(ry(pose.twist || 0), rx(th));
      else if (n === 'head') loc = m3(ry(pose.headYaw || 0), rx(th));
      else if (/Boot$/.test(n)) loc = rx(th);
      else loc = m3(rx(th), rz(abd[n] || 0, o));
      const Rl = par ? m3(R[par], loc) : loc; R[n] = Rl;
      if (!par) P[n] = [rest(pj)[0] + (pose.dx || 0), rest(pj)[1] + (pose.dy || 0), (pose.dz || 0) * (model.H / 256)];
      else { const pp = BONES[par][1], d = rest(pj), d0 = rest(pp), v = mv(R[par], [d[0] - d0[0], d[1] - d0[1], d[2] - d0[2]]); P[n] = [P[par][0] + v[0], P[par][1] + v[1], P[par][2] + v[2]]; }
    }
    for (const n of order) { const [par, pj, cj] = BONES[n]; const d = rest(pj), c = cj ? rest(cj) : [d[0], d[1] + 14, 0]; const k = sy[n] === undefined ? 1 : sy[n]; const v = mv(R[n], [(c[0] - d[0]), (c[1] - d[1]) * k, c[2] - d[2]]); E[n] = [P[n][0] + v[0], P[n][1] + v[1], P[n][2] + v[2]]; }
    // plant: lowest planted sole (body-frame y) on the ground line
    const solePts = {}; let maxY = -1e9; const plant = pose.plant || 'both';
    for (const b of ['leftBoot', 'rightBoot']) {
      const d = rest(BONES[b][1]); solePts[b] = model.sole[b].map(q => { const v = mv(R[b], [(q[0] - cx) / cosN - d[0], q[1] - d[1], 0]); return [P[b][0] + v[0], P[b][1] + v[1], P[b][2] + v[2]]; });
      if (plant === 'both' || plant === b) for (const q of solePts[b]) if (q[1] > maxY) maxY = q[1];
    }
    const groundRest = Math.max(model.meta.sole.left, model.meta.sole.right);
    let dyPlant = (plant === 'none' || plant === 'body') ? 0 : groundRest - maxY;
    dyPlant -= (pose.air || 0);
    // pass 2: project, roll, billboard matrices
    const proj = (v) => { const xc = v[0] * cP + v[2] * sP, zc = -v[0] * sP + v[2] * cP; return [xc + cx, v[1] + dyPlant + zc * sPt, zc]; };
    const roll = rot.pelvis || 0, rc = Math.cos(roll), rs = Math.sin(roll), O = proj(P.pelvis);
    const rl = (p) => { const x = p[0] - O[0], y = p[1] - O[1]; return [O[0] + x * rc - y * rs, O[1] + x * rs + y * rc, p[2]]; };
    const M = {}, Z = {}; const gpix = {};
    const wf = (d, extra) => { const ph = Phi + (extra || 0); return Math.sqrt(Math.cos(ph) ** 2 + (d * Math.sin(ph)) ** 2) / Math.sqrt(cosN ** 2 + (d * Math.sin(NATIVE_YAW)) ** 2); };
    const HEADCAP = [0.9, 1.12]; // faces are never squashed harder than this
    for (const n of order) {
      const [par, pj, cj, o, dr] = BONES[n];
      const a = A[pj], c = cj ? A[cj] : [a[0], a[1] + 14];
      const ur = [c[0] - a[0], c[1] - a[1]], lr = Math.hypot(ur[0], ur[1]) || 1, ar = [ur[0] / lr, ur[1] / lr], pr = [-ar[1], ar[0]];
      const p0 = rl(proj(P[n])), p1 = rl(proj(E[n])); let vp = [p1[0] - p0[0], p1[1] - p0[1]]; let lp = Math.hypot(vp[0], vp[1]);
      let ap = lp > 1e-3 ? [vp[0] / lp, vp[1] / lp] : ar; const pp = [-ap[1], ap[0]];
      if (lp > 1e-3 && (ar[0] * ap[0] + ar[1] * ap[1]) < -0.2 && /Thigh|Shin|UpperArm|Forearm|Boot/.test(n) === false) { /* keep */ }
      let sl = Math.max(0.3, Math.min(1.25, lp / lr)), sw = 1;
      if (n === 'torso' || n === 'pelvis') sw = wf(dr, n === 'torso' ? (pose.twist || 0) : (pose.pelvisTwist || 0));
      if (n === 'head') sw = Math.max(HEADCAP[0], Math.min(HEADCAP[1], wf(0.9, (pose.twist || 0) + (pose.headYaw || 0))));
      // 2x2: A = sw*pp*pr^T + sl*ap*ar^T
      const a00 = sw * pp[0] * pr[0] + sl * ap[0] * ar[0], a01 = sw * pp[0] * pr[1] + sl * ap[0] * ar[1], a10 = sw * pp[1] * pr[0] + sl * ap[1] * ar[0], a11 = sw * pp[1] * pr[1] + sl * ap[1] * ar[1];
      M[n] = [a00, a10, a01, a11, p0[0] - (a00 * a[0] + a01 * a[1]), p0[1] - (a10 * a[0] + a11 * a[1])];
      Z[n] = (proj(P[n])[2] + proj(E[n])[2]) * 0.5;
    }
    // far-to-near draw order: camera depth of the bone midpoint, ties keep the rig's own order
    const eps = model.H * 0.022, Zq = {}; for (const n of order) Zq[n] = Math.round(Z[n] / eps);   // layers within ~2% of the body height in depth are ties: they keep the rig's own order (thigh under shin, upper arm under forearm)
    const draw = order.slice().sort((x, y) => (Zq[x] - Zq[y]) || (order.indexOf(x) - order.indexOf(y)));
    { const hi = draw.indexOf('head'), ti = draw.indexOf('torso'); if (hi >= 0 && ti >= 0 && hi < ti) { draw.splice(hi, 1); draw.splice(draw.indexOf('torso') + 1, 0, 'head'); } }   // the head always sits on the collar: the torso's neckline must never paint over the nape or hair
    // body plant (slides, dives): lowest screen corner of any layer
    let dyScr = 0;
    if (plant === 'body') { let low = -1e9; for (const n of order) { const l = model.layers[n]; for (const c of [[l.x, l.y + l.h], [l.x + l.w, l.y + l.h]]) { const q = apply(M[n], c); if (q[1] > low) low = q[1]; } } dyScr = groundRest - low; for (const n of order) M[n][5] += dyScr; }
    const solesScr = {}; for (const b in solePts) solesScr[b] = solePts[b].map(q => { const r = rl(proj(q)); return [r[0], r[1] + dyScr]; });
    return { M, draw, Phi, flip, sole: solesScr, groundRest, dyPlant: 0, back: Phi > 1.75, swapHead: Phi > 1.75 };
  };

  Rig.drawLayers = function (ctx, model, sol, T, variant) {
    for (const n of (sol.draw || model.order)) {
      const l = model.layers[n], M = mul(T, sol.M[n]);
      ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
      ctx.drawImage((variant && variant[n]) || l.img, l.x, l.y);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  /* bake one pixel-art frame. opts: height (px of the standing figure), ss (supersample, default 3),
   * flip (mirror about the body centre), view, outline (default true), levels (colour levels per channel) */

  /** Void healer, run on the downscaled RGBA before the alpha cut.
   *  1. SEAM: a pixel with partial alpha (24..111) whose left+right or top+bottom neighbours are solid is a layer seam that the hard cut would
   *     open into a 1px crack (and the outline pass would then draw a dark line through the body). It becomes solid, coloured from its solid neighbours.
   *     A real gap (alpha ~0, e.g. between the legs) is untouched, because nothing covers it.
   *  2. HOLE: a fully transparent pocket of <= maxHole pixels not connected to the frame border is a pinhole: filled with the mean of its border.
   *  Scratch arrays live on S so a bake allocates nothing per frame (after the first of a size). */
  Rig.healVoids = function (d, w, h, S, stat, maxHole) {
    maxHole = maxHole || 10; const n = w * h;
    if (!S.hv || S.hv.n !== n) S.hv = { n, solid: new Uint8Array(n), seen: new Uint8Array(n), q: new Int32Array(n), comp: new Int32Array(Math.max(64, maxHole + 2)) };
    const V = S.hv, sol = V.solid, seen = V.seen, q = V.q; seen.fill(0);
    for (let i = 0; i < n; i++) sol[i] = d[i * 4 + 3] >= 112 ? 1 : 0;
    const paint = (i, nbr) => { let r = 0, g = 0, b = 0, c = 0; for (const j of nbr) { if (j >= 0 && sol[j]) { r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2]; c++; } } if (!c) return false; d[i * 4] = r / c; d[i * 4 + 1] = g / c; d[i * 4 + 2] = b / c; d[i * 4 + 3] = 255; return true; };
    const nb4 = (x, y, i) => [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    // 1) seams (decide from the original solid map so a healed pixel does not cascade into its neighbours)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = d[i * 4 + 3]; if (sol[i] || a < 24) continue;
      if ((sol[i - 1] && sol[i + 1]) || (sol[i - w] && sol[i + w])) { if (paint(i, nb4(x, y, i))) { d[i * 4 + 3] = 255; stat.seam++; } }
    }
    for (let i = 0; i < n; i++) sol[i] = d[i * 4 + 3] >= 112 ? 1 : 0;
    // 2) pinholes: flood the empty area from the border; any other empty pocket that is small gets filled
    let qh = 0, qt = 0;
    for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) if (!sol[i] && !seen[i]) { seen[i] = 1; q[qt++] = i; }
    for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (!sol[i] && !seen[i]) { seen[i] = 1; q[qt++] = i; }
    while (qh < qt) { const i = q[qh++], x = i % w, y = (i / w) | 0; for (const j of nb4(x, y, i)) if (j >= 0 && !sol[j] && !seen[j]) { seen[j] = 1; q[qt++] = j; } }
    for (let s0 = 0; s0 < n; s0++) {
      if (sol[s0] || seen[s0]) continue;
      let c = 0; qh = qt = 0; q[qt++] = s0; seen[s0] = 1;
      while (qh < qt) { const i = q[qh++]; if (c < V.comp.length) V.comp[c] = i; c++; const x = i % w, y = (i / w) | 0; for (const j of nb4(x, y, i)) if (j >= 0 && !sol[j] && !seen[j]) { seen[j] = 1; q[qt++] = j; } }
      if (c <= maxHole) { for (let k = 0; k < c; k++) { const i = V.comp[k], x = i % w, y = (i / w) | 0; let r = 0, g = 0, b = 0, m = 0; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1, x > 1 ? i - 2 : -1, x < w - 2 ? i + 2 : -1, y > 1 ? i - 2 * w : -1, y < h - 2 ? i + 2 * w : -1]) if (j >= 0 && sol[j]) { r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2]; m++; } if (m) { d[i * 4] = r / m; d[i * 4 + 1] = g / m; d[i * 4 + 2] = b / m; d[i * 4 + 3] = 255; stat.hole++; } } }
    }
  };

  Rig.bake = function (model, pose, opts) {
    opts = opts || {}; if (root.RigKit && root.RigKit.absorbShorts) root.RigKit.absorbShorts(model);
    const H = opts.height || 62, ss = opts.ss || 3, sc = H / model.H, hs = sc * ss;
    const use3 = opts.rig3 !== false; const sol = use3 ? (model.solve3 || Rig.solve3)(model, pose, { yaw: opts.yaw, pitch: opts.pitch }) : Rig.solve(model, pose, opts.view); const mirror = use3 ? sol.flip : false;
    const padX = model.W * 1.5, padTop = model.H * 0.34, padBot = model.H * 0.06;
    const cx = model.meta.anchors.pelvis[0];
    const rx0 = cx - padX, rw = padX * 2, ry0 = (model.y0 || 0) - padTop, rh = model.H + padTop + padBot;
    const fw = Math.ceil(rw * sc), fh = Math.ceil(rh * sc);
    // Match sprites only. Bound the projected layers instead of reading and
    // scanning transparent pixels on every cache miss. Cards keep the full bake.
    if (opts.direct && model.solve3) {
      let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
      for (const n of sol.draw) {
        const [a,b,c,d,e,f]=sol.M[n], l=model.layers[n];
        const x=a*l.x+c*l.y+e, y=b*l.x+d*l.y+f;
        left=Math.min(left,x+Math.min(0,a*l.w)+Math.min(0,c*l.h));
        right=Math.max(right,x+Math.max(0,a*l.w)+Math.max(0,c*l.h));
        top=Math.min(top,y+Math.min(0,b*l.w)+Math.min(0,d*l.h));
        bottom=Math.max(bottom,y+Math.max(0,b*l.w)+Math.max(0,d*l.h));
      }
      const x=Math.floor(left*sc)-1, y=Math.floor(top*sc)-1;
      const w=Math.ceil(right*sc)-x+1, h=Math.ceil(bottom*sc)-y+1;
      const canvas=Rig.createCanvas(w,h), ctx=canvas.getContext('2d');
      const kit=model.kits?.[opts.kit] || root.RigKit?.ensure(model,opts.kit,opts.kitSpec,{isGK:opts.isGK});
      const sign=mirror?-1:1, offset=mirror?w+x:-x;
      ctx.imageSmoothingEnabled=true;
      Rig.drawLayers(ctx,model,sol,[sign*sc,0,0,sc,offset,-y],kit?.front);
      return {canvas,ox:offset+sign*cx*sc,oy:Math.max(model.meta.sole.left,model.meta.sole.right)*sc-y,w,h,sol,scale:sc,bytes:w*h*4};
    }
    const key = fw + 'x' + fh + 's' + ss;
    let S = model.scratch[key];
    if (!S) { S = model.scratch[key] = { hi: Rig.createCanvas(fw * ss, fh * ss), lo: Rig.createCanvas(fw, fh) }; }
    const hg = S.hi.getContext('2d'); hg.setTransform(1, 0, 0, 1, 0, 0); hg.clearRect(0, 0, S.hi.width, S.hi.height);
    hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high';
    // rest->hi-res: translate by plant shift, then scale
    const T = [hs, 0, 0, hs, -rx0 * hs, (-ry0 + sol.dyPlant) * hs];
    const kname = opts.kit || 'default'; let kitv = model.kits && model.kits[kname]; if (!kitv && root.RigKit && (opts.kitSpec || sol.back)) kitv = root.RigKit.ensure(model, kname, opts.kitSpec, { isGK: opts.isGK }); const variant = kitv ? (sol.back ? Object.assign({}, kitv.front, kitv.back) : kitv.front) : null;
    Rig.drawLayers(hg, model, sol, T, variant);
    const lg = S.lo.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, fw, fh);
    lg.imageSmoothingEnabled = true; lg.imageSmoothingQuality = 'high';
    lg.drawImage(S.hi, 0, 0, fw, fh);
    const id = lg.getImageData(0, 0, fw, fh), d = id.data, lv = opts.levels || 28;
    const q = 255 / (lv - 1);
    const heal = opts.heal !== false, hs0 = { seam: 0, hole: 0 };
    if (heal) Rig.healVoids(d, fw, fh, S, hs0);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 112) { d[i + 3] = 0; continue; }
      d[i + 3] = 255;
      d[i] = Math.round(d[i] / q) * q; d[i + 1] = Math.round(d[i + 1] / q) * q; d[i + 2] = Math.round(d[i + 2] / q) * q;
    }
    if (opts.specks !== false && model.view) { // v404: drop isolated blobs (< 7 px) that no layer connects to the figure (tiny scraps of a far hand seen edge-on)
      const n = fw * fh, seen = new Uint8Array(n), st = new Int32Array(n);
      for (let s0 = 0; s0 < n; s0++) {
        if (seen[s0] || !d[s0 * 4 + 3]) continue; let sp = 0, c = 0; st[sp++] = s0; seen[s0] = 1; const comp = [];
        while (sp) { const i = st[--sp]; c++; if (c <= 7) comp.push(i); const x = i % fw, y = (i / fw) | 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= fw || yy >= fh) continue; const j = yy * fw + xx; if (!seen[j] && d[j * 4 + 3]) { seen[j] = 1; st[sp++] = j; } } }
        if (c < 7) for (const i of comp) d[i * 4 + 3] = 0;
      }
    }
    if (opts.rim) { // v404 form light: a lighter pixel where the top-left edge meets air, a darker one at the bottom-right (flipped sprites light from the other side)
      const a0 = new Uint8Array(fw * fh); for (let i = 0; i < a0.length; i++) a0[i] = d[i * 4 + 3] ? 1 : 0;
      const lx = (opts.flip !== undefined ? opts.flip : mirror) ? 1 : -1, hi = 1 + opts.rim, lo = 1 - opts.rim * 1.1;
      for (let y = 1; y < fh - 1; y++) for (let x = 1; x < fw - 1; x++) {
        const i = y * fw + x; if (!a0[i]) continue; let k = 1;
        if (!a0[i + lx] || !a0[i - fw]) k = hi; else if (!a0[i - lx] || !a0[i + fw]) k = lo;
        if (k !== 1) { d[i * 4] = Math.min(255, d[i * 4] * k); d[i * 4 + 1] = Math.min(255, d[i * 4 + 1] * k); d[i * 4 + 2] = Math.min(255, d[i * 4 + 2] * k); }
      }
    }
    if (opts.outline !== false) { // 1px dark outline on empty neighbours of the silhouette
      const a = new Uint8Array(fw * fh); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] ? 1 : 0;
      const oc = opts.outlineColor || [24, 20, 22];
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        const i = y * fw + x; if (a[i]) continue;
        if ((x > 0 && a[i - 1]) || (x < fw - 1 && a[i + 1]) || (y > 0 && a[i - fw]) || (y < fh - 1 && a[i + fw])) { d[i * 4] = oc[0]; d[i * 4 + 1] = oc[1]; d[i * 4 + 2] = oc[2]; d[i * 4 + 3] = 255; }
      }
    }
    // tight crop: keep only the occupied rectangle; ox,oy stay the ground point relative to the cropped canvas
    let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (d[(y * fw + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const cw = x1 - x0 + 1, chh = y1 - y0 + 1;
    S.full = S.full || Rig.createCanvas(fw, fh); const fcv = S.full, fgx = fcv.getContext('2d'); fgx.clearRect(0, 0, fw, fh); fgx.putImageData(id, 0, 0);
    let out = Rig.createCanvas(cw, chh), og = out.getContext('2d');
    og.drawImage(fcv, x0, y0, cw, chh, 0, 0, cw, chh);
    if (opts.flip !== undefined ? opts.flip : mirror) { const f = Rig.createCanvas(cw, chh), fg = f.getContext('2d'); fg.translate(cw, 0); fg.scale(-1, 1); fg.drawImage(out, 0, 0); out = f; }
    const doFlip = opts.flip !== undefined ? opts.flip : mirror; const gx = (cx - rx0) * sc - x0, ox = doFlip ? cw - gx : gx;
    const oy = (Math.max(model.meta.sole.left, model.meta.sole.right) - ry0) * sc - y0;
    return { canvas: out, ox, oy, w: cw, h: chh, scale: sc, sol, bytes: cw * chh * 4, healed: hs0 };
  };

  root.Rig2D = Rig;
  if (typeof module !== 'undefined') module.exports = Rig;
})(typeof window !== 'undefined' ? window : globalThis);
