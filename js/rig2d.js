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
    return { meta, layers, order: meta.order, sole, W: meta.width, H: meta.height, scratch: {} };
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

  Rig.drawLayers = function (ctx, model, sol, T) {
    for (const n of model.order) {
      const l = model.layers[n], M = mul(T, sol.M[n]);
      ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
      ctx.drawImage(l.img, l.x, l.y);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  /* bake one pixel-art frame. opts: height (px of the standing figure), ss (supersample, default 3),
   * flip (mirror about the body centre), view, outline (default true), levels (colour levels per channel) */
  Rig.bake = function (model, pose, opts) {
    opts = opts || {};
    const H = opts.height || 62, ss = opts.ss || 3, sc = H / model.H, hs = sc * ss;
    const sol = Rig.solve(model, pose, opts.view);
    const padX = model.W * 1.5, padTop = model.H * 0.34, padBot = model.H * 0.06;
    const cx = model.meta.anchors.pelvis[0];
    const rx0 = cx - padX, rw = padX * 2, ry0 = -padTop, rh = model.H + padTop + padBot;
    const fw = Math.ceil(rw * sc), fh = Math.ceil(rh * sc);
    const key = fw + 'x' + fh + 's' + ss;
    let S = model.scratch[key];
    if (!S) { S = model.scratch[key] = { hi: Rig.createCanvas(fw * ss, fh * ss), lo: Rig.createCanvas(fw, fh) }; }
    const hg = S.hi.getContext('2d'); hg.setTransform(1, 0, 0, 1, 0, 0); hg.clearRect(0, 0, S.hi.width, S.hi.height);
    hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high';
    // rest->hi-res: translate by plant shift, then scale
    const T = [hs, 0, 0, hs, -rx0 * hs, (-ry0 + sol.dyPlant) * hs];
    Rig.drawLayers(hg, model, sol, T);
    const lg = S.lo.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, fw, fh);
    lg.imageSmoothingEnabled = true; lg.imageSmoothingQuality = 'high';
    lg.drawImage(S.hi, 0, 0, fw, fh);
    const id = lg.getImageData(0, 0, fw, fh), d = id.data, lv = opts.levels || 28;
    const q = 255 / (lv - 1);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 112) { d[i + 3] = 0; continue; }
      d[i + 3] = 255;
      d[i] = Math.round(d[i] / q) * q; d[i + 1] = Math.round(d[i + 1] / q) * q; d[i + 2] = Math.round(d[i + 2] / q) * q;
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
    if (opts.flip) { const f = Rig.createCanvas(cw, chh), fg = f.getContext('2d'); fg.translate(cw, 0); fg.scale(-1, 1); fg.drawImage(out, 0, 0); out = f; }
    const gx = (cx - rx0) * sc - x0, ox = opts.flip ? cw - gx : gx;
    const oy = (Math.max(model.meta.sole.left, model.meta.sole.right) - ry0) * sc - y0;
    return { canvas: out, ox, oy, w: cw, h: chh, scale: sc, sol, bytes: cw * chh * 4 };
  };

  root.Rig2D = Rig;
  if (typeof module !== 'undefined') module.exports = Rig;
})(typeof window !== 'undefined' ? window : globalThis);
