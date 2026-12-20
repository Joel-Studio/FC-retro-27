// Void audit: counts seam-cracks and pinholes healed (= defects that existed) and re-checks the output for residual enclosed pockets.
// node tests/rig2d-voids.cjs <partsRoot> <id,id,...>
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
const { createCanvas } = require('@napi-rs/canvas'); Rig.createCanvas = (w, h) => createCanvas(w, h);
(async () => {
  const [root, ids] = process.argv.slice(2), P = ids.split(','); const acts = ['idle', 'walk', 'run', 'sprint', 'dribble', 'brake', 'pass', 'shoot', 'header', 'tackle', 'stumble', 'celebrate'], views = [0, 45, 90, 135, 180, 225, 270, 315];
  const kits = [undefined, { jersey: '#1e5bd8', jersey2: '#ffffff', pattern: 'hoops', shorts: '#101010', socks: '#1e5bd8', boots: '#f5f5f5', number: 7, crest: true }];
  let frames = 0, withSeam = 0, withHole = 0, seamPx = 0, holePx = 0, residual = 0, worst = { n: 0 };
  for (const id of P) { const m = await loadModel(root, id), gk = false;
    for (let ki = 0; ki < kits.length; ki++) for (const a of acts) for (const v of views) for (let t = 0; t < 4; t++) {
      const f = Rig.bake(m, Poses.get(a, t / 4, { speed: 0.6 }), { height: 62, yaw: v * Math.PI / 180, kit: 'k' + ki, kitSpec: kits[ki], outline: false });
      frames++; const h = f.healed; seamPx += h.seam; holePx += h.hole; if (h.seam) withSeam++; if (h.hole) withHole++;
      if (h.seam + h.hole > worst.n) worst = { n: h.seam + h.hole, id, a, v, t, ki };
      // residual: enclosed empty pockets of <=10px in the healed output
      const w = f.w, hh = f.h, d = f.canvas.getContext('2d').getImageData(0, 0, w, hh).data, sol = new Uint8Array(w * hh), seen = new Uint8Array(w * hh); for (let i = 0; i < w * hh; i++) sol[i] = d[i * 4 + 3] ? 1 : 0;
      const st = []; for (let x = 0; x < w; x++) { st.push(x, (hh - 1) * w + x); } for (let y = 0; y < hh; y++) { st.push(y * w, y * w + w - 1); }
      for (const s0 of st) if (!sol[s0] && !seen[s0]) { const q = [s0]; seen[s0] = 1; while (q.length) { const i = q.pop(), x = i % w, y = (i / w) | 0; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < hh - 1 ? i + w : -1]) if (j >= 0 && !sol[j] && !seen[j]) { seen[j] = 1; q.push(j); } } }
      for (let i = 0; i < w * hh; i++) if (!sol[i] && !seen[i]) { let c = 0; const q = [i]; seen[i] = 1; while (q.length) { const k = q.pop(); c++; const x = k % w, y = (k / w) | 0; for (const j of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < hh - 1 ? k + w : -1]) if (j >= 0 && !sol[j] && !seen[j]) { seen[j] = 1; q.push(j); } } if (c <= 10) residual++; }
    } }
  console.log(JSON.stringify({ frames, framesWithSeamCracks: withSeam, framesWithPinholes: withHole, seamPixelsHealed: seamPx, pinholePixelsHealed: holePx, residualSmallPockets: residual, worst }));
  process.exit(residual ? 1 : 0);
})();
