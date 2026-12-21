/*
 * rig2d-kit.js - kit customisation + back-of-body pieces for Rig2D. Works on the ORIGINAL layer pixels only.
 *
 *   RigKit.ensure(model, key, spec, opts) -> { front:{layer:canvas}, back:{torso,head,...} }   (cached in model.kits[key])
 *
 * spec: { jersey:'#c8102e', jersey2:'#ffffff', pattern:'solid|stripes|hoops|halves|sash|pin', patternN:5,
 *         sleeves:'jersey|secondary', shorts:'#ffffff', socks:'#c8102e', boots:'#111111', gloves:'#7cff00',
 *         number:9, numberColor:'#ffffff', crest:true, crestColor:'#f5c542', captain:false, armband:'#ffd400' }
 * Face, hair, skin and tattoos are never recoloured: only pixels that are low-saturation and in a clothing layer are touched.
 * No spec -> original colours (still builds the back-of-body pieces).
 */
(function (root) {
  'use strict';
  const K = {};
  const hex = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const FONT = { // 5x7 digits
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
    4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
    8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100' };

  function pixels(canvas) { const g = canvas.getContext('2d'); return g.getImageData(0, 0, canvas.width, canvas.height); }
  function toCanvas(img, w, h) { const c = root.Rig2D.createCanvas(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0); return c; }

  // classification codes: 0 none/skin, 1 jersey, 2 shorts, 3 socks, 4 boots, 5 gloves
  classify.hem = 1e9;
  function classify(name, d, i, gy, wristY, isGK) {
    const a = d[i + 3]; if (a < 30) return 0;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mn === mx ? 0 : (mx - mn) / mx, lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (sat > 0.24) return 0;
    if (name === 'head') return 0;
    if (name === 'torso') return lum > 118 ? 1 : (gy >= classify.hem ? 2 : 0);   // v405: the torso strip runs down into the top of the shorts; its dark pixels below the waist are shorts, not shirt
    if (/UpperArm$/.test(name)) return lum > 118 ? 1 : (gy >= classify.hem && lum > 44 ? 2 : 0);   // v405: arm layers that overlap the hip also carry grey shorts pixels
    if (/Forearm$/.test(name)) return isGK && lum > 118 ? (gy > wristY - 5 ? 5 : 1) : (gy >= classify.hem && lum > 44 && lum < 150 ? 2 : 0);
    if (name === 'pelvis') return lum < 150 ? 2 : (lum > 150 ? 1 : 0);
    if (/Thigh$/.test(name)) return lum < 150 ? 2 : (lum > 190 ? 3 : 0);
    if (/Shin$/.test(name)) return lum > 118 ? 3 : 0;
    if (/Boot$/.test(name)) return lum < 150 ? 4 : (lum > 190 ? 3 : 0);
    return 0;
  }

  function patternIdx(spec, x, y, ctx) {
    const p = spec.pattern || 'solid', n = spec.patternN || 5;
    switch (p) {
      case 'stripes': return Math.floor((x - ctx.tx0) / (ctx.tw / n) + 100) & 1;
      case 'hoops': return Math.floor((y - ctx.ty0) / (ctx.H * 0.052) + 100) & 1;
      case 'halves': return x < ctx.nx ? 0 : 1;
      case 'sash': return Math.abs((x - ctx.nx) + (y - ctx.ty0 - ctx.H * 0.1) * 0.72) < ctx.W * 0.17 ? 1 : 0;
      case 'pin': return ((x - ctx.tx0) / (ctx.tw / (n * 2 + 3)) % 1 + 1) % 1 < 0.2 ? 1 : 0;
      default: return 0;
    }
  }

  // ---- back-of-body pieces (derived from the same pixels, never invented faces) ----
  function median(a) { a.sort((p, q) => p - q); return a[a.length >> 1] || 0; }
  function backHead(src, neckX) { // v2: hair, crown whorl, volume shading, tapered hairline, ears and a nape shadow, all from the head's own colours
    const w = src.width, h = src.height, im = pixels(src), d = im.data; let y0 = h, y1 = -1, x0 = w, x1 = -1, sx = 0, sn = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0 + (y1 - y0) * 0.5) { sx += x; sn++; } }
    const H = y1 - y0 + 1, R = [], G = [], B = [], SR = [], SG = [], SB = [];
    { const hp = []; // hair colour: the darker half of the crown rows (a short head layer's top rows also hold forehead skin), outline pixels excluded
      for (let y = y0; y < y0 + Math.max(4, Math.round(H * 0.2)); y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (l > 14) hp.push([l, d[i], d[i + 1], d[i + 2]]); } }
      hp.sort((p, q) => p[0] - q[0]); const keep = hp.slice(Math.min(hp.length - 1, Math.floor(hp.length * 0.12)), Math.max(1, Math.ceil(hp.length * 0.6)));   // drop the darkest tail (outline) and the lightest 40% (skin, highlights)
      for (const q of keep) { R.push(q[1]); G.push(q[2]); B.push(q[3]); } }
    // skin tone: warm, mid-bright, saturated pixels from the lower face
    for (let y = y0 + Math.round(H * 0.45); y < y1; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 240) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (d[i] > d[i + 2] + 18 && mx > 110 && (mx - mn) / mx > 0.16) { SR.push(d[i]); SG.push(d[i + 1]); SB.push(d[i + 2]); } } }
    const hc = R.length ? [median(R), median(G), median(B)] : [60, 45, 35], sk = SR.length ? [median(SR), median(SG), median(SB)] : [200, 150, 120];
    const cx = sn ? sx / sn : (x0 + x1) / 2, hw = (x1 - x0) / 2 + 1;
    const alpha = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : d[(y * w + x) * 4 + 3];
    const hairLine = x => y0 + H * (0.80 + 0.07 * Math.pow(Math.min(1, Math.abs(x - cx) / hw), 1.5) - 0.07 * Math.exp(-Math.pow((x - cx) / (hw * 0.28), 2)) + 0.02 * Math.sin(x * 1.7)); // taper up in the middle, longer at the sides
    const out = new Uint8ClampedArray(d.length), put = (i, c, k, a) => { out[i] = Math.min(255, c[0] * k); out[i + 1] = Math.min(255, c[1] * k); out[i + 2] = Math.min(255, c[2] * k); out[i + 3] = a; };
    const crownY = y0 + H * 0.22;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = d[i + 3]; if (a < 8) continue;
      let edge = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (alpha(x + dx, y + dy) < 120) edge = true;
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2], rel = (y - y0) / H, dx = (x - cx) / hw;
      if (edge && l < 90) { out[i] = d[i]; out[i + 1] = d[i + 1]; out[i + 2] = d[i + 2]; out[i + 3] = a; continue; }       // keep the 1px outline
      const hl = hairLine(x);
      if (y > hl) {                                                                                                         // nape: skin, shaded darker under the hairline, light toward the collar
        const k = 0.78 + 0.22 * Math.min(1, (y - hl) / (H * 0.1)), sd = 1 - 0.18 * Math.min(1, Math.abs(dx));
        put(i, sk, k * sd, a); continue;
      }
      // hair: top light, volume falloff to the sides, strands radiating from the crown whorl, soft highlight band, grain
      const ang = Math.atan2(y - crownY, x - cx), r = Math.hypot((x - cx) / hw, (y - crownY) / H);
      const strand = 0.11 * Math.sin(ang * 8 + r * 5) + 0.05 * Math.sin(ang * 21 - r * 3);
      const vol = 1.08 - 0.34 * dx * dx - 0.30 * Math.max(0, rel - 0.5);
      const band = 0.13 * Math.exp(-Math.pow((rel - 0.26) / 0.09, 2)) * (1 - 0.6 * Math.abs(dx));
      const nz = (((x * 73856093) ^ (y * 19349663)) & 7) - 3.5, whorl = r < 0.1 ? -0.1 + r : 0;
      let k = vol + strand + band + whorl + nz * 0.012;
      if (y > hl - H * 0.035) k -= 0.16;                                                                                     // shadow where the hair meets the nape
      put(i, hc, k, a);
    }
    // ears: small skin bumps on both sides, a little in from the silhouette, with a darker inner pixel
    const eY = y0 + H * 0.56, eH = Math.max(2, Math.round(H * 0.15)), eW = Math.max(2, Math.round(H * 0.07));
    for (const side of [-1, 1]) {
      let ex = -1; for (let x = side < 0 ? x0 : x1; x >= x0 && x <= x1; x += -side) { if (alpha(x, Math.round(eY)) > 200) { ex = x; break; } }
      if (ex < 0) continue;
      for (let yy = 0; yy < eH; yy++) for (let xx = 0; xx < eW; xx++) {
        const px = ex - side * (xx + 1), py = Math.round(eY) + yy - (eH >> 1), i = (py * w + px) * 4; if (px < 0 || py < 0 || px >= w || py >= h || d[i + 3] < 200) continue;
        const inner = xx === eW - 1 || (xx === 0 && (yy === 0 || yy === eH - 1)); put(i, sk, inner ? 0.62 : 0.95 - 0.06 * yy / eH, d[i + 3]);
      }
    }
    // centre the head on the neck: the three-quarter silhouette is lopsided (bun, ponytail), the back of a head is not
    let fin = out; const sh = (neckX !== undefined && neckX !== null) ? Math.max(-Math.round(w * 0.12), Math.min(Math.round(w * 0.12), Math.round(cx - neckX))) : 0;
    if (sh) { fin = new Uint8ClampedArray(out.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nxp = x - sh; if (nxp < 0 || nxp >= w) continue; const a = (y * w + x) * 4, b = (y * w + nxp) * 4; fin[b] = out[a]; fin[b + 1] = out[a + 1]; fin[b + 2] = out[a + 2]; fin[b + 3] = out[a + 3]; } }
    const c = root.Rig2D.createCanvas(w, h), g = c.getContext('2d'); const idd = g.createImageData(w, h); idd.data.set(fin); g.putImageData(idd, 0, 0); return c;
  }


  /** Shorts as one piece. The slicer cuts the shorts hem across both thigh layers, so when a leg swings a dark flap leaves the hips and a hole opens
   *  in the shorts. Per column, every low-saturation pixel above the first skin pixel of a thigh layer (the hem) moves onto the pelvis layer.
   *  Idempotent; runs once per model before any kit is built. */
  K.absorbShorts = function (model) {
    if (model._absorbed) return; model._absorbed = true;
    const P = model.layers.pelvis; if (!P) return;
    const moved = []; let bx0 = P.x, by0 = P.y, bx1 = P.x + P.w, by1 = P.y + P.h;
    for (const n of ['leftThigh', 'rightThigh']) {
      const l = model.layers[n]; if (!l) continue; const c = toCanvas(l.img, l.w, l.h), im = pixels(c), d = im.data, w = l.w, h = l.h, list = [];
      for (let x = 0; x < w; x++) {
        let hem = -1; for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; if (d[i + 3] < 200) continue; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx && (mx - mn) / mx > 0.24 && 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] > 70) { hem = y; break; } }
        if (hem < 0) hem = Math.round(h * 0.5);                       // no skin in this column (all shorts): take the upper half only
        for (let y = 0; y < hem; y++) { const i = (y * w + x) * 4; if (d[i + 3] < 8) continue; list.push([x + l.x, y + l.y, d[i], d[i + 1], d[i + 2], d[i + 3]]); d[i + 3] = 0; }
      }
      c.getContext('2d').putImageData(im, 0, 0); l.img = c;
      for (const q of list) { moved.push(q); bx0 = Math.min(bx0, q[0]); by0 = Math.min(by0, q[1]); bx1 = Math.max(bx1, q[0] + 1); by1 = Math.max(by1, q[1] + 1); }
    }
    if (!moved.length) return;
    const nw = bx1 - bx0, nh = by1 - by0, c = root.Rig2D.createCanvas(nw, nh), g = c.getContext('2d'); g.drawImage(P.img, P.x - bx0, P.y - by0);
    const im = g.getImageData(0, 0, nw, nh), d = im.data;
    for (const q of moved) { const i = ((q[1] - by0) * nw + (q[0] - bx0)) * 4; if (d[i + 3] < q[5]) { d[i] = q[2]; d[i + 1] = q[3]; d[i + 2] = q[4]; d[i + 3] = q[5]; } }
    g.putImageData(im, 0, 0); P.img = c; P.x = bx0; P.y = by0; P.w = nw; P.h = nh;
  };

  K.ensure = function (model, key, spec, opts) {
    K.absorbShorts(model); model.kits = model.kits || {}; if (model.kits[key]) return model.kits[key];
    spec = spec || {}; opts = opts || {};
    const A = model.meta.anchors, H = model.H, W = model.W, isGK = !!opts.isGK; classify.hem = A.waist ? A.waist[1] - 1 : 1e9;
    const tl = model.layers.torso, nx = A.neck[0];
    const ctx = { H, W, nx, tx0: A.leftShoulder[0] - 0.06 * W, tw: (A.rightShoulder[0] - A.leftShoulder[0]) + 0.12 * W, ty0: tl.y };
    const col = { j: hex(spec.jersey || '#ffffff'), j2: hex(spec.jersey2 || spec.jersey || '#ffffff'), s: spec.shorts ? hex(spec.shorts) : null, k: spec.socks ? hex(spec.socks) : null, b: spec.boots ? hex(spec.boots) : null, g: spec.gloves ? hex(spec.gloves) : null };
    const customJersey = !!spec.jersey, wristY = Math.max(A.leftWrist[1], A.rightWrist[1]);
    const kit = { front: {}, back: {} };
    const build = (name, srcCanvas, isBack) => {
      const l = model.layers[name], w = srcCanvas.width, h = srcCanvas.height, im = pixels(srcCanvas), d = im.data;
      const over = new Uint8Array(w * h); // 1 crest, 2 number, 3 armband
      if (name === 'torso' && spec.crest && !isBack) { const cxp = nx + 0.17 * W - l.x, cyp = 0.29 * H - l.y, rr = 0.032 * H; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dd = Math.hypot(x - cxp, y - cyp); if (dd < rr) over[y * w + x] = dd < rr * 0.55 ? 1 : 4; } }
      if (name === 'torso' && isBack && spec.number !== undefined && spec.number !== null) {
        const kp = model.kitp, s0 = String(spec.number).slice(0, 2), s = spec._m ? s0.split('').reverse().join('') : s0, sc = kp ? kp.numSc : 0.0175 * H, gw = 5 * sc, gap = sc, tw = s.length * gw + (s.length - 1) * gap, x0 = nx - l.x - tw / 2, y0 = (kp ? kp.numY : 0.255 * H) - l.y;
        for (let k = 0; k < s.length; k++) { const rows = FONT[s[k]].split(' ').map(r => spec._m ? r.split('').reverse().join('') : r); for (let ry = 0; ry < 7; ry++) for (let rx = 0; rx < 5; rx++) if (rows[ry][rx] === '1') for (let yy = 0; yy < sc; yy++) for (let xx = 0; xx < sc; xx++) { const px = Math.floor(x0 + k * (gw + gap) + rx * sc + xx), py = Math.floor(y0 + ry * sc + yy); if (px >= 0 && py >= 0 && px < w && py < h) over[py * w + px] = 2; } }
      }
      if (spec.captain && name === 'rightUpperArm') { const sh = A.rightShoulder, el = A.rightElbow, by = sh[1] + 0.5 * (el[1] - sh[1]) - l.y; for (let y = Math.round(by) - 3; y <= Math.round(by) + 3; y++) for (let x = 0; x < w; x++) if (y >= 0 && y < h) over[y * w + x] = 3; }
      const needRecolour = customJersey || spec.shorts || spec.socks || spec.boots || spec.gloves || spec.crest || spec.captain || (isBack && spec.number !== undefined);
      if (!needRecolour) return srcCanvas;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (d[i + 3] < 30) continue;
        const gy = y + l.y, gx = x + l.x, c = classify(name, d, i, gy, wristY, isGK), o = over[y * w + x], lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        let rgb = null, ref = 228;
        if (o === 3 && lum > 40) { rgb = hex(spec.armband || '#ffd400'); ref = 200; }
        else if (c === 1 && o === 4) { rgb = hex(spec.crestColor || '#f5c542'); ref = 215; }
        else if (c === 1 && o === 1) { rgb = hex(spec.jersey2 || '#ffffff'); ref = 215; }
        else if (c === 1 && o === 2) { rgb = hex(spec.numberColor || '#ffffff'); ref = 215; }
        else if (c === 1 && customJersey) { const sec = (/Arm$/.test(name) || /UpperArm|Forearm/.test(name)) && spec.sleeves === 'secondary'; const idx = sec ? 1 : patternIdx(spec, gx, gy, ctx); rgb = idx ? col.j2 : col.j; }
        else if (c === 2 && col.s) { rgb = col.s; ref = 74; }
        else if (c === 3 && col.k) { rgb = col.k; }
        else if (c === 4 && col.b) { rgb = col.b; ref = 78; }
        else if (c === 5 && col.g) { rgb = col.g; }
        if (!rgb) continue;
        let sh = Math.max(0, Math.min(1.12, lum / ref));
        if ((rgb[0] + rgb[1] + rgb[2]) < 150) { sh = Math.max(0, Math.min(1.25, 1 + (sh - 1) * 1.45)); const lift = 150 - (rgb[0] + rgb[1] + rgb[2]); rgb = [rgb[0] + lift / 9, rgb[1] + lift / 9, rgb[2] + lift / 8]; }   // very dark kits keep visible folds
        d[i] = Math.min(255, rgb[0] * sh); d[i + 1] = Math.min(255, rgb[1] * sh); d[i + 2] = Math.min(255, rgb[2] * sh);
      }
      const c2 = root.Rig2D.createCanvas(w, h); c2.getContext('2d').putImageData(im, 0, 0); return c2;
    };
    const baseCanvas = (n) => toCanvas(model.layers[n].img, model.layers[n].w, model.layers[n].h);
    for (const n of model.order) { const c0 = baseCanvas(n); kit.front[n] = n === 'head' ? model.layers[n].img : build(n, c0, !!(model.view && model.view.back && n === 'torso')); }
    if (model.view) { model.kits[key] = kit; return kit; }                 // v404 view models are drawn from the real rear art: no synthesised back pieces
    // back pieces: torso without the neckline (+ number), head as hair
    const t0 = baseCanvas('torso'); { // fill the collar/neck skin with jersey tone
      const tl = model.layers.torso, w = t0.width, h = t0.height, im = pixels(t0), d = im.data, R = [], G = [], B = [];
      for (let y = Math.round(h * 0.4); y < Math.round(h * 0.6); y++) for (let x = Math.round(w * 0.3); x < Math.round(w * 0.7); x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && classify('torso', d, i, 0, 0, false) === 1) { R.push(d[i]); G.push(d[i + 1]); B.push(d[i + 2]); } }
      const jc = R.length ? [median(R), median(G), median(B)] : [220, 220, 220];
      const nxl = nx - tl.x;
      for (let y = 0; y < Math.round(h * 0.22); y++) for (let x = 0; x < w; x++) { if (Math.abs(x - nxl) > 0.17 * W) continue; const i = (y * w + x) * 4; if (d[i + 3] < 30) continue; const sat = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / (Math.max(d[i], d[i + 1], d[i + 2]) || 1), lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (sat > 0.24 || lum < 110) { const k = 0.93 + 0.0004 * y; d[i] = jc[0] * k; d[i + 1] = jc[1] * k; d[i + 2] = jc[2] * k; } }
      const tb = root.Rig2D.createCanvas(w, h); tb.getContext('2d').putImageData(im, 0, 0); kit.back.torso = build('torso', tb, true);
    }
    kit.back.head = backHead(baseCanvas('head'), nx - model.layers.head.x);
    model.kits[key] = kit; return kit;
  };
  root.RigKit = K;
  if (typeof module !== 'undefined') module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
