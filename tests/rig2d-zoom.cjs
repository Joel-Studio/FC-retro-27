// node tests/rig2d-zoom.cjs <partsRoot> <out.png> <id> <anim> <yawDeg> [frames] [zoom] [kitIdx]
const { createCanvas } = require('@napi-rs/canvas'); const fs = require('fs');
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
(async () => {
  const [root, out, id, anim, yaw, fr, zm, kit] = process.argv.slice(2); const N = +fr || 8, Z = +zm || 5, m = await loadModel(root, id);
  const spec = kit === '1' ? { jersey: '#c8102e', jersey2: '#ffffff', pattern: 'solid', shorts: '#ffffff', socks: '#c8102e', boots: '#101010', number: 9, crest: true } : undefined;
  const cw = 58, ch = 82, c = createCanvas(N * cw * Z, ch * Z), g = c.getContext('2d'); g.fillStyle = '#3b6b3b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
  const cyc = /walk|run|sprint|dribble|gk-ready/.test(anim);
  for (let i = 0; i < N; i++) { const t = cyc ? i / N : (N === 1 ? 0 : i / (N - 1)); const f = Rig.bake(m, Poses.get(anim, t, { speed: 0.6 }), { height: 62, yaw: +yaw * Math.PI / 180, kit: 'z' + (kit || 0), kitSpec: spec }); g.drawImage(f.canvas, i * cw * Z + (cw / 2 - f.ox) * Z, (ch - 6 - f.oy) * Z, f.w * Z, f.h * Z); }
  fs.writeFileSync(out, c.toBuffer('image/png'));
})();
