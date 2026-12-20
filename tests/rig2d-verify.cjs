// objective checks for the pilot: node tests/rig2d-verify.cjs <partsRoot> id1 id2 ...
const { createCanvas } = require('@napi-rs/canvas');
const Rig = require('../js/rig2d.js'), Poses = require('../js/rig2d-poses.js'), { loadModel } = require('./rig2d-sheet.cjs');
const ANIMS = [['idle',1],['walk',16],['run',16],['sprint',16],['dribble',16],['brake',1],['pass',12],['shoot',12],['lob',12],['header',12],['tackle',12],['stumble',8],['celebrate',12],['first-touch',8],['gk-ready',8],['gk-dive',10],['gk-catch',8],['gk-parry',8]];
function comps(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h); let n = 0, enclosed = 0;
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] && !seen[i]) { n++; const st = [i]; seen[i] = 1; while (st.length) { const k = st.pop(), x = k % w, y = (k / w) | 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (d[j * 4 + 3] && !seen[j]) { seen[j] = 1; st.push(j); } } } }
  // enclosed transparent pixels (not reachable from the border)
  const bg = new Uint8Array(w * h), st = []; for (let x = 0; x < w; x++) for (const y of [0, h - 1]) st.push(y * w + x); for (let y = 0; y < h; y++) for (const x of [0, w - 1]) st.push(y * w + x);
  while (st.length) { const k = st.pop(); if (bg[k] || d[k * 4 + 3]) continue; bg[k] = 1; const x = k % w, y = (k / w) | 0; if (x > 0) st.push(k - 1); if (x < w - 1) st.push(k + 1); if (y > 0) st.push(k - w); if (y < h - 1) st.push(k + w); }
  for (let i = 0; i < w * h; i++) if (!d[i * 4 + 3] && !bg[i]) enclosed++;
  return { n, enclosed }; }
(async () => {
  const [root, ...ids] = process.argv.slice(2); const res = { frames: 0, disconnected: [], holes: [], plantErr: [], bytes: 0, maxBytes: 0, ms: [] };
  for (const id of ids) { const m = await loadModel(root, id); const base = comps(Rig.bake(m, Poses.get('idle', 0), { height: 62 }).canvas); res.baseline = res.baseline || {}; res.baseline[id] = base;
    for (const [a, n] of ANIMS) for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (/walk|run|sprint|dribble|gk-ready/.test(a) ? i / n : i / (n - 1));
      const pose = Poses.get(a, t, { speed: 0.6, dive: 1 }); const gait = /walk|run|sprint|dribble|brake/.test(a);
      const t0 = process.hrtime.bigint(); const f = Rig.bake(m, pose, { height: 62, view: { depth: gait ? 0.85 : 0.4 } }); res.ms.push(Number(process.hrtime.bigint() - t0) / 1e6);
      res.frames++; res.bytes += f.bytes; res.maxBytes = Math.max(res.maxBytes, f.bytes);
      const c = comps(f.canvas); if (c.n > base.n) res.disconnected.push(`${id} ${a}@${t.toFixed(2)} comps=${c.n}`);
      if (c.enclosed > base.enclosed + 24 && !/tackle|celebrate|gk-dive|header|gk-/.test(a)) res.holes.push(`${id} ${a}@${t.toFixed(2)} enclosed=${c.enclosed}`);
      // foot planting: a planted boot's lowest sole point must sit on the ground line (rest-space) when plant is both/boot
      if (!pose.plant || pose.plant === 'both' || /Boot/.test(pose.plant)) { const lowest = Math.max(...['leftBoot','rightBoot'].filter(b => pose.plant === 'both' || !pose.plant || pose.plant === b).flatMap(b => f.sol.sole[b].map(p => p[1]))) + f.sol.dyPlant + (pose.air || 0); res.plantErr.push(Math.abs(lowest - f.sol.groundRest)); }
    } }
  res.ms.sort((a, b) => a - b); const q = (p) => res.ms[Math.min(res.ms.length - 1, Math.floor(p * res.ms.length))].toFixed(2);
  console.log(JSON.stringify({ idleBaseline: res.baseline, players: ids.length, frames: res.frames, disconnectedFrames: res.disconnected.length, disconnectedSample: res.disconnected.slice(0, 8), holeFrames: res.holes.length, holeSample: res.holes.slice(0, 8), maxPlantErrRestPx: Math.max(...res.plantErr).toFixed(3), avgFrameKB: (res.bytes / res.frames / 1024).toFixed(1), maxFrameKB: (res.maxBytes / 1024).toFixed(1), bakeMs: { p50: q(0.5), p95: q(0.95), max: res.ms[res.ms.length - 1].toFixed(1) }, node: process.version }, null, 1));
})();
