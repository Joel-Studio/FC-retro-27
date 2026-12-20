// node tests/rig2d-verify3.cjs <partsRoot> id1 id2 ...   (8 views x kits x all actions)
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
const { createCanvas } = require('@napi-rs/canvas'); Rig.createCanvas = (w, h) => createCanvas(w, h);
const ANIMS = [['idle',1],['walk',12],['run',12],['sprint',12],['dribble',8],['brake',1],['pass',8],['shoot',8],['lob',6],['header',8],['tackle',8],['stumble',6],['celebrate',8],['first-touch',6],['gk-ready',6],['gk-dive',8],['gk-catch',6],['gk-parry',6]];
const VIEWS = [0, 45, 90, 135, 180, -135, -90, -45], d2r = Math.PI / 180;
function stats(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h); let n = 0, solid = 0;
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3]) { solid++; if (!seen[i]) { n++; const st = [i]; seen[i] = 1; while (st.length) { const k = st.pop(), x = k % w, y = (k / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (d[j * 4 + 3] && !seen[j]) { seen[j] = 1; st.push(j); } } } } }
  return { n, solid }; }
const KIT = { jersey: '#c8102e', jersey2: '#ffffff', pattern: 'stripes', shorts: '#ffffff', socks: '#c8102e', boots: '#111111', number: 9, crest: true, captain: true, gloves: '#7cff00' };
(async () => {
  const [root, ...ids] = process.argv.slice(2); const r = { frames: 0, disc: [], ms: [], bytes: 0, maxBytes: 0, tiny: [] };
  for (const id of ids) { const m = await loadModel(root, id);
    for (const [kname, spec] of [['orig', null], ['kit', KIT]]) for (const deg of VIEWS) {
      const base = stats(Rig.bake(m, Poses.get('idle', 0), { height: 62, yaw: deg * d2r, kit: id + kname, kitSpec: spec || undefined, isGK: id === 'p008' }).canvas);
      for (const [a, n] of ANIMS) for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (/walk|run|sprint|dribble|gk-ready/.test(a) ? i / n : i / (n - 1));
        const t0 = process.hrtime.bigint(); const f = Rig.bake(m, Poses.get(a, t, { speed: 0.6, dive: 1 }), { height: 62, yaw: deg * d2r, kit: id + kname, kitSpec: spec || undefined, isGK: id === 'p008' }); r.ms.push(Number(process.hrtime.bigint() - t0) / 1e6);
        r.frames++; r.bytes += f.bytes; r.maxBytes = Math.max(r.maxBytes, f.bytes); const s = stats(f.canvas);
        if (s.n > base.n) r.disc.push(`${id}/${kname} ${a}@${t.toFixed(2)} yaw${deg} comps=${s.n}`);
        if (s.solid < base.solid * 0.25 && !/dive|tackle/.test(a)) r.tiny.push(`${id} ${a} yaw${deg} solid=${s.solid}`);
      } } }
  r.ms.sort((a, b) => a - b); const q = (p) => r.ms[Math.min(r.ms.length - 1, Math.floor(p * r.ms.length))].toFixed(2);
  const byAnim = {}; for (const x of r.disc) { const k = x.split(' ')[1].split('@')[0]; byAnim[k] = (byAnim[k] || 0) + 1; }
  console.log(JSON.stringify({ players: ids.length, frames: r.frames, disconnected: r.disc.length, disconnectedByAnim: byAnim, sample: r.disc.slice(0, 6), tinyFrames: r.tiny.length, avgFrameKB: (r.bytes / r.frames / 1024).toFixed(1), maxFrameKB: (r.maxBytes / 1024).toFixed(1), bakeMs: { p50: q(0.5), p95: q(0.95), max: r.ms[r.ms.length - 1].toFixed(1) } }, null, 1));
})();
