'use strict';
/*
 * rig2d slicer (offline tool).
 * Input : a tight-cropped, transparent, neutral three-quarter-front player PNG.
 * Output: 13 layer PNGs + model.json (joint anchors, layer boxes, draw order).
 *
 * This is the FALLBACK path used when a kit model.json is not available. It fits joints
 * from the silhouette, partitions every opaque pixel into exactly one layer, and adds hidden
 * "underlay" discs at each joint so rotated limbs never open a gap. When the kit's own
 * models/<ID>/layers + model.json are present, the runtime should prefer those.
 *
 * usage: node slice.cjs <in.png> <outDir> [id]
 */
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const ORDER = ['pelvis', 'leftThigh', 'leftShin', 'leftBoot', 'rightThigh', 'rightShin', 'rightBoot',
  'torso', 'leftUpperArm', 'leftForearm', 'rightUpperArm', 'rightForearm', 'head'];
// parent of each layer and which joint (anchor name) the layer pivots about
const PARENT = {
  pelvis: null, torso: 'pelvis', head: 'torso',
  leftUpperArm: 'torso', leftForearm: 'leftUpperArm', rightUpperArm: 'torso', rightForearm: 'rightUpperArm',
  leftThigh: 'pelvis', leftShin: 'leftThigh', leftBoot: 'leftShin',
  rightThigh: 'pelvis', rightShin: 'rightThigh', rightBoot: 'rightShin',
};
const PIVOT = {
  pelvis: 'pelvis', torso: 'waist', head: 'neck',
  leftUpperArm: 'leftShoulder', leftForearm: 'leftElbow', rightUpperArm: 'rightShoulder', rightForearm: 'rightElbow',
  leftThigh: 'leftHip', leftShin: 'leftKnee', leftBoot: 'leftAnkle',
  rightThigh: 'rightHip', rightShin: 'rightKnee', rightBoot: 'rightAnkle',
};

function lum(d, i) { return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }

function fitAnchors(d, W, H) {
  const A = (x, y) => d[(y * W + x) * 4 + 3];
  const solid = (x, y) => A(x, y) > 40;
  const runs = (y) => {
    const r = []; let s = -1, gap = 0;
    for (let x = 0; x < W; x++) {
      if (solid(x, y)) { if (s < 0) s = x; gap = 0; }
      else if (s >= 0) { gap++; if (gap > 1) { r.push([s, x - gap]); s = -1; gap = 0; } }
    }
    if (s >= 0) r.push([s, W - 1 - gap]);
    return r;
  };
  const xmin = (y) => { const r = runs(y); return r.length ? r[0][0] : W * 0.1; };
  const xmax = (y) => { const r = runs(y); return r.length ? r[r.length - 1][1] : W * 0.9; };
  const yy = (f) => Math.round(f * (H - 1));

  // body centre line from the shorts row (widest run near the hips)
  let mid = W / 2;
  { const r = runs(yy(0.58)).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; if (r) mid = (r[0] + r[1]) / 2; }
  // neck x from the narrow row just above the collar
  let neckX = mid; { let sx = 0, n = 0; const y = yy(0.175); for (let x = 0; x < W; x++) if (solid(x, y)) { sx += x; n++; } if (n) neckX = sx / n; }

  // legs: two largest runs below the shorts hem
  const legC = { L: [], R: [] };
  for (let f = 0.74; f <= 0.88; f += 0.02) {
    const r = runs(yy(f)).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).sort((a, b) => a[0] - b[0]);
    if (r.length === 2) { legC.L.push([(r[0][0] + r[0][1]) / 2, yy(f), r[0]]); legC.R.push([(r[1][0] + r[1][1]) / 2, yy(f), r[1]]); }
  }
  const fitBoot = (side) => {
    const pts = legC[side]; const cx = pts.length ? pts[pts.length - 1][0] : (side === 'L' ? mid - 0.16 * W : mid + 0.16 * W);
    let top = yy(0.9), foot = yy(0.99);
    for (let y = yy(0.8); y < H; y++) {
      const rr = runs(y).filter(r => Math.abs((r[0] + r[1]) / 2 - cx) < 0.28 * W || (cx >= r[0] - 4 && cx <= r[1] + 4));
      if (!rr.length) continue; const r = rr[0];
      let dark = 0, n = 0; for (let x = r[0]; x <= r[1]; x++) { n++; if (lum(d, (y * W + x) * 4) < 110) dark++; }
      let ok = true; for (let k = 0; k < 3 && ok; k++) { const y2 = Math.min(H - 1, y + k); const q = runs(y2).filter(r2 => cx >= r2[0] - 4 && cx <= r2[1] + 4)[0]; if (!q) { ok = false; break; } let dk = 0, nn = 0; for (let x = q[0]; x <= q[1]; x++) { nn++; if (lum(d, (y2 * W + x) * 4) < 110) dk++; } if (dk / nn < 0.5) ok = false; }
      if (ok) { top = y; break; }
    }
    // sole y: lowest solid row in this leg's x neighbourhood
    for (let y = H - 1; y > top; y--) { let hit = false; for (let x = Math.max(0, Math.round(cx - 0.3 * W)); x < Math.min(W, Math.round(cx + 0.3 * W)); x++) if (solid(x, y) && lum(d, (y * W + x) * 4) < 140) { hit = true; break; } if (hit) { foot = y; break; } }
    // sock centre just above the boot
    const r0 = runs(Math.max(0, top - 4)).filter(r => cx >= r[0] - 6 && cx <= r[1] + 6)[0];
    const ax = r0 ? (r0[0] + r0[1]) / 2 : cx;
    return { ax, top, foot };
  };
  const bl = fitBoot('L'), br = fitBoot('R');
  const hipY = 0.585 * H;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mk = (b, side) => {
    const ankle = [b.ax, b.top + 0.012 * H];
    const kneeY = hipY + 0.47 * (ankle[1] - hipY);
    const pts = legC[side]; let kx = (ankle[0] + (side === 'L' ? mid - 0.2 * W : mid + 0.2 * W)) / 2;
    if (pts.length) { // nearest sampled row to the knee row
      let best = pts[0]; for (const p of pts) if (Math.abs(p[1] - kneeY) < Math.abs(best[1] - kneeY)) best = p; kx = best[0];
    }
    const ext = kx + (kx - ankle[0]) * (kneeY - hipY) / Math.max(1, ankle[1] - kneeY);
    const hx = side === 'L' ? clamp(ext, mid - 0.22 * W, mid - 0.1 * W) : clamp(ext, mid + 0.1 * W, mid + 0.22 * W);
    return { hip: [hx, hipY], knee: [kx, kneeY], ankle, sole: b.foot };
  };
  const L = mk(bl, 'L'), R = mk(br, 'R');
  const waistY = 0.505 * H;
  // measured outer-arm thickness (separate run if there is a gap to the torso, else a default)
  const armW = (side) => { const ws = []; for (const f of [0.40, 0.43, 0.46]) { const r = runs(yy(f)); if (!r.length) continue; const q = side === 'L' ? r[0] : r[r.length - 1]; const w = q[1] - q[0] + 1; if (w < 0.26 * W) ws.push(w); } return ws.length ? ws.reduce((p, c) => p + c, 0) / ws.length : 0.17 * W; };
  const awL = armW('L'), awR = armW('R');
  // armpit seams: torso edges measured on rows where the silhouette splits into arm | torso | arm
  let sl = [], sr = [];
  for (let f = 0.38; f <= 0.52; f += 0.01) { const r = runs(yy(f)); if (r.length === 3) { sl.push(r[1][0]); sr.push(r[1][1]); } }
  const med = (v) => v.sort((p, c) => p - c)[v.length >> 1];
  let seamL = sl.length >= 2 ? med(sl) : mid - 0.27 * W, seamR = sr.length >= 2 ? med(sr) : mid + 0.27 * W;
  // ---- skin-based arm fit (v403): the forearm/hand skin gives the real arm axis; shoulder sits under the sleeve cap ----
  const skin = (x, y) => { const i = (y * W + x) * 4; if (d[i + 3] < 120) return false; const r = d[i], g = d[i + 1], b = d[i + 2]; return r >= g - 4 && (r - b) >= 18 && (Math.max(r, g, b) - Math.min(r, g, b)) >= 20; };
  const skinRuns = (y, xa, xb) => { const o = []; let s0 = -1; for (let x = xa; x <= xb; x++) { if (skin(x, y)) { if (s0 < 0) s0 = x; } else if (s0 >= 0) { if (x - s0 >= 3) o.push([s0, x - 1]); s0 = -1; } } if (s0 >= 0 && xb - s0 >= 2) o.push([s0, xb]); return o; };
  const armFit = (side) => {
    const sgn = side === 'L' ? -1 : 1, ex = side === 'L' ? xmin : xmax;
    const xa = side === 'L' ? 0 : Math.round(mid + 0.10 * W), xb = side === 'L' ? Math.round(mid - 0.10 * W) : W - 1;
    const pts = []; let lastX = null, gapRows = 0, top = -1, bot = -1;
    for (let y = yy(0.34); y <= yy(0.66); y++) {
      let rr = skinRuns(y, xa, xb); if (!rr.length) { if (top >= 0 && ++gapRows > 2) break; continue; }
      let q = side === 'L' ? rr[0] : rr[rr.length - 1];             // outermost skin run
      const cx = (q[0] + q[1]) / 2;
      if (lastX !== null && Math.abs(cx - lastX) > 0.09 * W) { if (++gapRows > 2) break; continue; }
      gapRows = 0; lastX = cx; if (top < 0) top = y; bot = y; pts.push([cx, y, q[1] - q[0] + 1]);
    }
    if (pts.length < 0.07 * H || bot - top < 0.07 * H) {
      // no visible skin (long sleeves + gloves, i.e. goalkeepers): follow the outer silhouette edge, inset by half a typical arm width
      const w0 = 0.16 * W, e = []; for (let y = yy(0.38); y <= yy(0.56); y++) e.push([ex(y) - sgn * -w0 / 2 * -1 * -1, y]);
      let sx = 0, sy = 0, sxx = 0, sxy = 0; for (const q of e) { const xc = ex(q[1]) - sgn * w0 / 2; sx += q[1]; sy += xc; sxx += q[1] * q[1]; sxy += q[1] * xc; }
      const m = e.length, den = m * sxx - sx * sx, bb = den ? (m * sxy - sx * sy) / den : 0;
      const slope = Math.max(-0.12, Math.min(0.12, bb)), a0 = sy / m - slope * sx / m, xAt = (y) => a0 + slope * y;
      const shY = 0.27 * H, tipY = 0.64 * H, total = tipY - shY, elbY = shY + 0.43 * total, wrY = shY + 0.76 * total;
      const edge = ex(yy(0.30)), inner = side === 'L' ? edge + 0.34 * W : edge - 0.34 * W;
      let shX = xAt(shY); const lo = Math.min(edge + sgn * -0.08 * W, inner), hi = Math.max(edge + sgn * -0.08 * W, inner);
      shX = Math.max(lo, Math.min(hi, shX));
      return { sh: [shX, shY], el: [xAt(elbY), elbY], wr: [xAt(wrY), wrY], w: w0 / 1.0, tipY, sil: true };
    }
    // the hand is the bottom ~30% of the run; the forearm rows give the axis and the arm thickness
    const n = pts.length, fa = pts.slice(0, Math.max(5, Math.round(n * 0.7)));
    let sx = 0, sy = 0, sxx = 0, sxy = 0; for (const p of fa) { sx += p[1]; sy += p[0]; sxx += p[1] * p[1]; sxy += p[1] * p[0]; }
    const m = fa.length, den = m * sxx - sx * sx, bb = den ? (m * sxy - sx * sy) / den : 0, aa = (sy - bb * sx) / m;
    const lim = 0.12;  // keep the axis nearly vertical
    const slope = Math.max(-lim, Math.min(lim, bb)), a0 = sy / m - slope * sx / m;
    const xAt = (y) => a0 + slope * y;
    const ws = fa.map(p => p[2]).sort((p, c) => p - c), w = ws[ws.length >> 1];
    const shY = 0.27 * H, tipY = bot + 1, total = tipY - shY;
    const elbY = shY + 0.43 * total, wrY = shY + 0.76 * total;
    // shoulder x: axis extrapolated up to the cap, clamped between the outer edge and the torso seam
    const edge = ex(yy(0.30)), inner = side === 'L' ? edge + 0.34 * W : edge - 0.34 * W;
    let shX = xAt(shY); const lo = Math.min(edge + sgn * -0.08 * W, inner), hi = Math.max(edge + sgn * -0.08 * W, inner);
    shX = Math.max(lo, Math.min(hi, shX));
    return { sh: [shX, shY], el: [xAt(elbY), elbY], wr: [xAt(wrY), wrY], w, tipY };
  };
  const fL = armFit('L'), fR = armFit('R');
  // the torso/arm seam must never cut the sleeve: use the more permissive of the measured armpit seam and the arm axis +- sleeve half-width
  if (fL) seamL = Math.max(seamL, fL.sh[0] + 0.9 * fL.w); if (fR) seamR = Math.min(seamR, fR.sh[0] - 0.9 * fR.w);
  const a = {
    head: [neckX, 0.09 * H], neck: [neckX, 0.19 * H], waist: [mid, 0.52 * H], pelvis: [mid, 0.575 * H],
    leftShoulder: fL ? fL.sh : [xmin(yy(0.27)) + Math.max(0.085 * W, 0.62 * awL), 0.27 * H], rightShoulder: fR ? fR.sh : [xmax(yy(0.27)) - Math.max(0.085 * W, 0.62 * awR), 0.27 * H],
    leftElbow: fL ? fL.el : [xmin(yy(0.44)) + 0.5 * awL, 0.44 * H], rightElbow: fR ? fR.el : [xmax(yy(0.44)) - 0.5 * awR, 0.44 * H],
    leftWrist: fL ? fL.wr : [xmin(yy(0.55)) + 0.5 * awL, 0.545 * H], rightWrist: fR ? fR.wr : [xmax(yy(0.55)) - 0.5 * awR, 0.545 * H],
    leftHip: L.hip, leftKnee: L.knee, leftAnkle: L.ankle, rightHip: R.hip, rightKnee: R.knee, rightAnkle: R.ankle,
  };
  const armW2 = { left: fL ? Math.max(fL.w * 1.35, 0.10 * W) : awL, right: fR ? Math.max(fR.w * 1.35, 0.10 * W) : awR };
  return { seam: [seamL, seamR], anchors: a, armWidth: armW2, armOk: [!!fL && !fL.sil, !!fR && !fR.sil], armSkinW: [fL ? fL.w : 0, fR ? fR.w : 0], waistY, neckCutY: 0.19 * H, hipCutY: 0.60 * H, bootTop: { left: bl.top, right: br.top }, sole: { left: bl.foot, right: br.foot } };
}

function segDist(px, py, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], wx = px - a[0], wy = py - a[1];
  const L2 = vx * vx + vy * vy; let t = L2 ? (wx * vx + wy * vy) / L2 : 0; t = Math.max(0, Math.min(1, t));
  const cx = a[0] + t * vx, cy = a[1] + t * vy; return [Math.hypot(px - cx, py - cy), t];
}

function partition(d, W, H, fit) {
  const a = fit.anchors, lab = new Int8Array(W * H).fill(-1);
  const idx = Object.fromEntries(ORDER.map((n, i) => [n, i]));
  const handEnd = (w, e) => [w[0] + 0.42 * (w[0] - e[0]), w[1] + 0.42 * (w[1] - e[1])];
  const arms = {
    left: [a.leftShoulder, a.leftElbow, a.leftWrist, handEnd(a.leftWrist, a.leftElbow)],
    right: [a.rightShoulder, a.rightElbow, a.rightWrist, handEnd(a.rightWrist, a.rightElbow)],
  };
  const rad = { left: [Math.max(0.095 * W, 0.62 * fit.armWidth.left), Math.max(0.075 * W, 0.55 * fit.armWidth.left)], right: [Math.max(0.095 * W, 0.62 * fit.armWidth.right), Math.max(0.075 * W, 0.55 * fit.armWidth.right)] };
  // dark neutral-grey pixels (the supplied art's shorts) must stay with the pelvis even when a hand hangs in front of them
  const isShorts = (x, y) => { const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], l = 0.299 * r + 0.587 * g + 0.114 * b; return l > 40 && l < 125 && (Math.max(r, g, b) - Math.min(r, g, b)) < 24; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3] === 0) continue;
    let L;
    if (y < 0.15 * H || (y < fit.neckCutY && Math.abs(x - a.neck[0]) < 0.25 * W)) L = 'head';
    else {
      let best = null, bd = 1e9;
      for (const side of ['left', 'right']) {
        const P = arms[side];
        for (let s = 0; s < 3; s++) {
          const [dd] = segDist(x, y, P[s], P[s + 1]);
          const r = s === 0 ? rad[side][0] : rad[side][1];
          if (dd - r < bd) { bd = dd - r; best = side + (s === 0 ? 'UpperArm' : 'Forearm'); }
        }
      }
      const seamOk = y >= fit.waistY || (best && best.startsWith('left') ? x < fit.seam[0] : x > fit.seam[1]);
      // anything lateral to the torso seam belongs to an arm (no torso strips left behind when the arm lifts)
      const lateral = y > 0.2 * H && y < fit.hipCutY && (x < fit.seam[0] || x > fit.seam[1]);
      if (lateral) { const sd = x < fit.seam[0] ? 'left' : 'right'; let b2 = 1e9, l2 = null; const P = arms[sd]; for (let sg = 0; sg < 3; sg++) { const dd = segDist(x, y, P[sg], P[sg + 1])[0] - (sg === 0 ? rad[sd][0] : rad[sd][1]); if (dd < b2) { b2 = dd; l2 = sd + (sg === 0 ? 'UpperArm' : 'Forearm'); } } L = l2; }
      else if (bd <= 0 && y > 0.2 * H && seamOk && !(y >= 0.46 * H && isShorts(x, y))) L = best;
      else if (y < fit.waistY) L = 'torso';
      else if (y < fit.hipCutY) L = 'pelvis';
      else {
        // legs: nearest bone
        let bn = null, bdist = 1e9;
        for (const side of ['left', 'right']) {
          const hip = a[side + 'Hip'], kn = a[side + 'Knee'], an = a[side + 'Ankle'];
          const [d1] = segDist(x, y, hip, kn), [d2] = segDist(x, y, kn, an);
          if (y >= fit.bootTop[side] + 0) { const dd = Math.hypot(x - an[0], 0) ; if (dd < bdist) { bdist = dd; bn = side + 'Boot'; } continue; }
          // below the knee line (perpendicular to shin) -> shin, else thigh
          const dd = Math.min(d1, d2); if (dd < bdist) { bdist = dd; bn = side + (y > kn[1] ? 'Shin' : 'Thigh'); }
        }
        L = bn;
      }
    }
    lab[y * W + x] = idx[L];
  }
  return lab;
}

// Atlas-cell bleed: separate islands of opaque pixels (fragments of a neighbouring player's head/boots) are removed;
// only the largest 8-connected island (the body) is kept, then the image is re-cropped tight.
function cleanIslands(im) {
  let W = im.width, H = im.height; const c0 = createCanvas(W, H), g0 = c0.getContext('2d'); g0.drawImage(im, 0, 0);
  const d0 = g0.getImageData(0, 0, W, H).data, lab = new Int32Array(W * H), sizes = [0];
  let n = 0;
  for (let i = 0; i < W * H; i++) if (d0[i * 4 + 3] > 40 && !lab[i]) { n++; let cnt = 0; const st = [i]; lab[i] = n; while (st.length) { const k = st.pop(); cnt++; const x = k % W, y = (k / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (d0[j * 4 + 3] > 40 && !lab[j]) { lab[j] = n; st.push(j); } } } sizes.push(cnt); }
  let keep = 1; for (let k = 1; k <= n; k++) if (sizes[k] > sizes[keep]) keep = k;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, removed = 0;
  for (let i = 0; i < W * H; i++) { const a = d0[i * 4 + 3]; if (!a) continue; if (lab[i] === keep || (lab[i] === 0 && a <= 40 && false)) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } else if (lab[i] !== keep && lab[i] !== 0) removed++; }
  // faint (alpha<=40) pixels near the body are kept only inside the body's bounding box
  const w = x1 - x0 + 1, h = y1 - y0 + 1, c = createCanvas(w, h), g = c.getContext('2d'), out = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + y0) * W + (x + x0); if (lab[i] === keep || d0[i * 4 + 3] <= 40 && d0[i * 4 + 3] > 0 && false) for (let k = 0; k < 4; k++) out.data[(y * w + x) * 4 + k] = d0[i * 4 + k]; else if (lab[i] === 0 && d0[i * 4 + 3] > 0) for (let k = 0; k < 4; k++) out.data[(y * w + x) * 4 + k] = d0[i * 4 + k]; }
  g.putImageData(out, 0, 0);
  return { canvas: c, W: w, H: h, removedPixels: removed, islands: n, origH: H };
}

async function run(inFile, outDir, id) {
  const im0 = await loadImage(inFile); const cl = cleanIslands(im0); const W = cl.W, H = cl.H;
  const c = cl.canvas; const g = c.getContext('2d');
  const img = g.getImageData(0, 0, W, H), d = img.data;
  fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'base.png'), c.toBuffer('image/png'));
  const fit = fitAnchors(d, W, H);
  const lab = partition(d, W, H, fit);

  // base membership
  const member = ORDER.map(() => new Uint8Array(W * H));
  for (let i = 0; i < W * H; i++) if (lab[i] >= 0) member[lab[i]][i] = 1;

  // underlay: parent receives opaque child pixels within a disc at the child's joint (drawn beneath the child)
  const R = { torso: 0.16 * W, head: 0.13 * W, leftUpperArm: 0.12 * W, rightUpperArm: 0.12 * W, leftForearm: 0.1 * W, rightForearm: 0.1 * W,
    leftThigh: 0.15 * W, rightThigh: 0.15 * W, leftShin: 0.12 * W, rightShin: 0.12 * W, leftBoot: 0.11 * W, rightBoot: 0.11 * W };
  const ext = ORDER.map(() => new Uint8Array(W * H));
  for (const child of ORDER) {
    const par = PARENT[child]; if (!par) continue;
    const J = fit.anchors[PIVOT[child]], r = R[child], ci = ORDER.indexOf(child), pi = ORDER.indexOf(par);
    for (let y = Math.max(0, Math.floor(J[1] - r)); y < Math.min(H, Math.ceil(J[1] + r)); y++)
      for (let x = Math.max(0, Math.floor(J[0] - r)); x < Math.min(W, Math.ceil(J[0] + r)); x++) {
        const i = y * W + x; if (!member[ci][i] || d[i * 4 + 3] < 250) continue;
        if (Math.hypot(x - J[0], y - J[1]) <= r) ext[pi][i] = 1;
      }
  }
  // also let the child hide the parent pivot: parent pixels near the joint are mirrored into the child? (not needed: parent draws first)

  const meta = { id: id || path.basename(inFile, '.png'), width: W, height: H, source: 'rig2d-slice-fallback', anchors: {}, order: ORDER, parent: PARENT, pivot: PIVOT, layers: [], sole: fit.sole, armFit: { ok: fit.armOk, w: fit.armSkinW }, clean: { islands: cl.islands, removedPixels: cl.removedPixels, sourceHeight: cl.origH } };
  for (const [k, v] of Object.entries(fit.anchors)) meta.anchors[k] = [+v[0].toFixed(2), +v[1].toFixed(2)];
  for (let li = 0; li < ORDER.length; li++) {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 0; i < W * H; i++) if (member[li][i] || ext[li][i]) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const lc = createCanvas(w, h), lg = lc.getContext('2d'), li2 = lg.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y + y0) * W + (x + x0);
      if (member[li][i] || ext[li][i]) { for (let k = 0; k < 4; k++) li2.data[(y * w + x) * 4 + k] = d[i * 4 + k]; if (!member[li][i]) li2.data[(y * w + x) * 4 + 3] = 255; }
    }
    lg.putImageData(li2, 0, 0);
    const file = ORDER[li] + '.png'; fs.writeFileSync(path.join(outDir, file), lc.toBuffer('image/png'));
    meta.layers.push({ name: ORDER[li], file, x: x0, y: y0, w, h, pivot: PIVOT[ORDER[li]], parent: PARENT[ORDER[li]] });
  }
  fs.writeFileSync(path.join(outDir, 'model.json'), JSON.stringify(meta));
  return meta;
}
module.exports = { run, ORDER, PARENT, PIVOT, fitAnchors };
if (require.main === module) run(process.argv[2], process.argv[3], process.argv[4]).then(m => console.log('ok', m.id, m.layers.length, 'layers')).catch(e => { console.error(e); process.exit(1); });
