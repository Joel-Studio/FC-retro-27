// node tests/rig2d-views.cjs <partsRoot> <out.png> <id> <anim> [frames] [height]
const { createCanvas } = require('@napi-rs/canvas'); const fs = require('fs');
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
(async () => {
  const [root, out, id, anim, fr, hh] = process.argv.slice(2); const H = +hh || 62, N = +fr || 6, Z = 3, d2r = Math.PI / 180;
  const VIEWS = [['front', 0], ['front-right', 45], ['right', 90], ['rear-right', 135], ['back', 180], ['rear-left', -135], ['left', -90], ['front-left', -45]];
  const m = await loadModel(root, id); const cw = 62, ch = 92;
  const c = createCanvas(110 + N * cw * Z, VIEWS.length * ch * Z); const g = c.getContext('2d'); g.fillStyle = '#3b6b3b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.font = '14px sans-serif';
  const cyc = /walk|run|sprint|dribble|gk-ready/.test(anim);
  VIEWS.forEach(([name, deg], r) => { g.fillStyle = '#fff'; g.fillText(name, 6, r * ch * Z + 22); g.fillText(deg + '°', 6, r * ch * Z + 40);
    for (let i = 0; i < N; i++) { const t = cyc ? i / N : (N === 1 ? 0 : i / (N - 1)); const f = Rig.bake(m, Poses.get(anim, t, { speed: 0.6 }), { height: H, yaw: deg * d2r }); g.drawImage(f.canvas, 110 + i * cw * Z + (cw / 2 - f.ox) * Z, r * ch * Z + (ch - 8 - f.oy) * Z, f.w * Z, f.h * Z); } });
  fs.writeFileSync(out, c.toBuffer('image/png'));
})();
