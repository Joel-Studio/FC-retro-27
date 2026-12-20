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
  function classify(name, d, i, gy, wristY, isGK) {
    const a = d[i + 3]; if (a < 30) return 0;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mn === mx ? 0 : (mx - mn) / mx, lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (sat > 0.24) return 0;
    if (name === 'head') return 0;
    if (name === 'torso') return lum > 118 ? 1 : 0;
    if (/UpperArm$/.test(name)) return lum > 118 ? 1 : 0;
    if (/Forearm$/.test(name)) return isGK && lum > 118 ? (gy > wristY - 5 ? 5 : 1) : 0;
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
  function backHead(src) { // hair-coloured back of the head: silhouette + outline kept, face detail removed, neck kept
    const w = src.width, h = src.height, im = pixels(src), d = im.data; let y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const H = y1 - y0 + 1, R = [], G = [], B = [];
    for (let y = y0; y < y0 + Math.max(3, Math.round(H * 0.16)); y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (l > 45) { R.push(d[i]); G.push(d[i + 1]); B.push(d[i + 2]); } } }
    const hc = R.length ? [median(R), median(G), median(B)] : [60, 45, 35];
    const out = new Uint8ClampedArray(d.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (d[i + 3] < 8) continue;
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2], rel = (y - y0) / H;
      if (rel > 0.86) { out[i] = d[i]; out[i + 1] = d[i + 1]; out[i + 2] = d[i + 2]; out[i + 3] = d[i + 3]; continue; } // neck stays
      // edge pixels keep their own (outline) colour; interior becomes hair with a gentle top-light gradient and fine strand noise
      let edge = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h || d[(yy * w + xx) * 4 + 3] < 120) edge = true; }
      if (edge && l < 90) { out[i] = d[i]; out[i + 1] = d[i + 1]; out[i + 2] = d[i + 2]; out[i + 3] = d[i + 3]; continue; }
      const nz = ((x * 73856093) ^ (y * 19349663)) & 7, sh = 1.12 - 0.42 * rel + (nz - 3.5) * 0.018 + ((x % 3 === 0) ? -0.05 : 0);
      out[i] = Math.min(255, hc[0] * sh); out[i + 1] = Math.min(255, hc[1] * sh); out[i + 2] = Math.min(255, hc[2] * sh); out[i + 3] = d[i + 3];
    }
    const c = root.Rig2D.createCanvas(w, h), g = c.getContext('2d'); const idd = g.createImageData(w, h); idd.data.set(out); g.putImageData(idd, 0, 0); return c;
  }

  K.ensure = function (model, key, spec, opts) {
    model.kits = model.kits || {}; if (model.kits[key]) return model.kits[key];
    spec = spec || {}; opts = opts || {};
    const A = model.meta.anchors, H = model.H, W = model.W, isGK = !!opts.isGK;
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
        const s = String(spec.number).slice(0, 2), sc = 0.0175 * H, gw = 5 * sc, gap = sc, tw = s.length * gw + (s.length - 1) * gap, x0 = nx - l.x - tw / 2, y0 = 0.255 * H - l.y;
        for (let k = 0; k < s.length; k++) { const rows = FONT[s[k]].split(' '); for (let ry = 0; ry < 7; ry++) for (let rx = 0; rx < 5; rx++) if (rows[ry][rx] === '1') for (let yy = 0; yy < sc; yy++) for (let xx = 0; xx < sc; xx++) { const px = Math.floor(x0 + k * (gw + gap) + rx * sc + xx), py = Math.floor(y0 + ry * sc + yy); if (px >= 0 && py >= 0 && px < w && py < h) over[py * w + px] = 2; } }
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
        const sh = Math.max(0, Math.min(1.12, lum / ref));
        d[i] = Math.min(255, rgb[0] * sh); d[i + 1] = Math.min(255, rgb[1] * sh); d[i + 2] = Math.min(255, rgb[2] * sh);
      }
      const c2 = root.Rig2D.createCanvas(w, h); c2.getContext('2d').putImageData(im, 0, 0); return c2;
    };
    const baseCanvas = (n) => toCanvas(model.layers[n].img, model.layers[n].w, model.layers[n].h);
    for (const n of model.order) { const c0 = baseCanvas(n); kit.front[n] = n === 'head' ? model.layers[n].img : build(n, c0, false); }
    // back pieces: torso without the neckline (+ number), head as hair
    const t0 = baseCanvas('torso'); { // fill the collar/neck skin with jersey tone
      const tl = model.layers.torso, w = t0.width, h = t0.height, im = pixels(t0), d = im.data, R = [], G = [], B = [];
      for (let y = Math.round(h * 0.4); y < Math.round(h * 0.6); y++) for (let x = Math.round(w * 0.3); x < Math.round(w * 0.7); x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && classify('torso', d, i, 0, 0, false) === 1) { R.push(d[i]); G.push(d[i + 1]); B.push(d[i + 2]); } }
      const jc = R.length ? [median(R), median(G), median(B)] : [220, 220, 220];
      const nxl = nx - tl.x;
      for (let y = 0; y < Math.round(h * 0.22); y++) for (let x = 0; x < w; x++) { if (Math.abs(x - nxl) > 0.17 * W) continue; const i = (y * w + x) * 4; if (d[i + 3] < 30) continue; const sat = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / (Math.max(d[i], d[i + 1], d[i + 2]) || 1), lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (sat > 0.24 || lum < 110) { const k = 0.93 + 0.0004 * y; d[i] = jc[0] * k; d[i + 1] = jc[1] * k; d[i + 2] = jc[2] * k; } }
      const tb = root.Rig2D.createCanvas(w, h); tb.getContext('2d').putImageData(im, 0, 0); kit.back.torso = build('torso', tb, true);
    }
    kit.back.head = backHead(baseCanvas('head'));
    model.kits[key] = kit; return kit;
  };
  root.RigKit = K;
  if (typeof module !== 'undefined') module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
