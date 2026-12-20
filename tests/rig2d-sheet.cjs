// contact sheet: node tests/rig2d-sheet.cjs <partsRoot> <outPng> <id> [height]
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('fs'), path = require('path');
const Rig = require('../js/rig2d.js'), Poses = require('../js/rig2d-poses.js');
Rig.createCanvas = (w, h) => createCanvas(w, h);
async function loadModel(root, id) {
  const meta = JSON.parse(fs.readFileSync(path.join(root, id, 'model.json'))); const images = {};
  for (const l of meta.layers) images[l.name] = await loadImage(path.join(root, id, l.file));
  return Rig.load(meta, images);
}
module.exports = { loadModel };
if (require.main === module) (async () => {
  const [root, out, id, hh] = process.argv.slice(2); const H = +hh || 62, Z = 3;
  const m = await loadModel(root, id);
  const rows = [['walk', 8, {}], ['run', 8, { speed: 0.6 }], ['sprint', 8, {}], ['shoot', 8, {}], ['pass', 8, {}], ['header', 8, {}], ['tackle', 8, {}], ['celebrate', 8, {}], ['gk-ready', 3, {}], ['gk-dive', 5, { dive: 1 }], ['idle', 1, {}]];
  const DEP = +(process.argv[6] || 0.65); const cw = 64, ch = 92;
  const cols = 8, c = createCanvas(cols * cw * Z + 120, rows.length * ch * Z); const g = c.getContext('2d');
  g.fillStyle = '#3b6b3b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.font = '14px sans-serif';
  rows.forEach(([name, n, o], r) => {
    g.fillStyle = '#fff'; g.fillText(name, 6, r * ch * Z + 20);
    for (let i = 0; i < n; i++) { const t = (name === 'walk' || name === 'run' || name === 'sprint' || name === 'gk-ready' || name === 'idle') ? i / n : (n === 1 ? 0 : i / (n - 1)); const gait = /walk|run|sprint|dribble|brake/.test(name); const f = Rig.bake(m, Poses.get(name, t, o), { height: H, view: { depth: gait ? DEP : DEP * 0.5 } }); g.drawImage(f.canvas, 120 + i * cw * Z + (cw / 2 - f.ox) * Z, r * ch * Z + (ch - 8 - f.oy) * Z, f.w * Z, f.h * Z); }
  });
  fs.writeFileSync(out, c.toBuffer('image/png')); console.log('sheet', c.width, c.height);
})();
