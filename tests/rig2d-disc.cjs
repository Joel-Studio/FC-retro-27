// Per-player / per-part disconnect finder: node tests/rig2d-disc.cjs <partsRoot> <outJson> id id ...
// A frame is "disconnected" when it has more 4-connected pieces than the idle frame of the same view (a hand, foot or forearm floating off the body).
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
const { createCanvas } = require('@napi-rs/canvas'); Rig.createCanvas = (w, h) => createCanvas(w, h);
const ANIMS = [['walk',6],['run',6],['sprint',6],['dribble',4],['pass',4],['shoot',4],['lob',4],['header',4],['tackle',4],['stumble',4],['celebrate',4],['first-touch',4],['brake',1],['gk-ready',3],['gk-dive',4],['gk-catch',3],['gk-parry',3]];
const VIEWS = [0, 45, 90, 135, 180, -135, -90, -45], d2r = Math.PI / 180;
function comps(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h), sizes = [];
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] && !seen[i]) { let n = 0; const st = [i]; seen[i] = 1; while (st.length) { const k = st.pop(), x = k % w, y = (k / w) | 0; n++; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { const j = ny * w + nx; if (d[j * 4 + 3] && !seen[j]) { seen[j] = 1; st.push(j); } } } } sizes.push(n); }
  return sizes.sort((a, b) => b - a); }
(async () => { const [root, out, ...ids] = process.argv.slice(2), res = {};
  for (const id of ids) { const m = await loadModel(root, id), r = { frames: 0, disc: 0, byAnim: {}, byView: {}, ex: [], minor: 0 };
    for (const deg of VIEWS) { const base = comps(Rig.bake(m, Poses.get('idle', 0), { height: 62, yaw: deg * d2r, kit: id + 'k', isGK: false }).canvas).length;
      for (const [a, n] of ANIMS) for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (/walk|run|sprint|dribble|gk-ready/.test(a) ? i / n : i / (n - 1));
        const f = Rig.bake(m, Poses.get(a, t, { speed: 0.6, dive: 1 }), { height: 62, yaw: deg * d2r, kit: id + 'k', isGK: false }), s = comps(f.canvas); r.frames++;
        if (s.length > base) { r.disc++; r.byAnim[a] = (r.byAnim[a] || 0) + 1; r.byView[deg] = (r.byView[deg] || 0) + 1; if (s[s.length - 1] <= 4) r.minor++; if (r.ex.length < 4) r.ex.push(`${a}@${t.toFixed(2)} yaw${deg} sizes=${s.slice(0, 4).join(',')}`); } } }
    res[id] = r; }
  require('fs').writeFileSync(out, JSON.stringify(res)); })();
