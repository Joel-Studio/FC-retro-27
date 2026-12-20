// node tests/rig2d-kits.cjs <partsRoot> <out.png> <id> [isGK]
const { createCanvas } = require('@napi-rs/canvas'); const fs = require('fs');
const Rig = require('../js/rig2d.js'); global.Rig2D = Rig; const Poses = require('../js/rig2d-poses.js'); const Kit = require('../js/rig2d-kit.js'); const { loadModel } = require('./rig2d-sheet.cjs');
(async () => {
  const [root, out, id, gk] = process.argv.slice(2); const m = await loadModel(root, id), d2r = Math.PI / 180, Z = 3, H = 62, cw = 60, ch = 90;
  const KITS = [['original', null],
    ['red stripes', { jersey: '#c8102e', jersey2: '#ffffff', pattern: 'stripes', patternN: 4, shorts: '#ffffff', socks: '#c8102e', boots: '#101010', number: 9, crest: true, captain: true, gloves: '#7cff00' }],
    ['sky hoops', { jersey: '#6cabdd', jersey2: '#ffffff', pattern: 'hoops', shorts: '#1c2c5b', socks: '#6cabdd', boots: '#f2f2f2', number: 10, crest: true, gloves: '#ff7a00' }],
    ['black sash', { jersey: '#151515', jersey2: '#d4af37', pattern: 'sash', shorts: '#151515', socks: '#d4af37', boots: '#d4af37', number: 7, crest: true, sleeves: 'secondary', gloves: '#ffffff' }],
    ['green halves', { jersey: '#0a7d3b', jersey2: '#f5f5f5', pattern: 'halves', shorts: '#f5f5f5', socks: '#0a7d3b', boots: '#ff2d55', number: 11, crest: true, gloves: '#222222' }]];
  const VIEWS = [['front', 0, 'idle'], ['front-right', 45, 'run'], ['right', 90, 'shoot'], ['rear-right', 135, 'run'], ['back', 180, 'idle'], ['rear-left', -135, 'walk'], ['front-left', -45, 'celebrate']];
  const c = createCanvas(130 + VIEWS.length * cw * Z, KITS.length * ch * Z), g = c.getContext('2d'); g.fillStyle = '#3b6b3b'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.font = '14px sans-serif';
  KITS.forEach(([name, spec], r) => { g.fillStyle = '#fff'; g.fillText(name, 6, r * ch * Z + 20);
    VIEWS.forEach(([vn, deg, anim], i) => { if (r === 0) { g.fillStyle = '#ffe'; g.fillText(vn, 130 + i * cw * Z + 4, 14); }
      const t = anim === 'shoot' ? 0.5 : anim === 'celebrate' ? 0.5 : anim === 'idle' ? 0 : 0.3 + i * 0.07;
      const f = Rig.bake(m, Poses.get(anim, t, { speed: 0.6 }), { height: H, yaw: deg * d2r, kit: 'k' + r, kitSpec: spec || undefined, isGK: !!gk });
      g.drawImage(f.canvas, 130 + i * cw * Z + (cw / 2 - f.ox) * Z, r * ch * Z + (ch - 8 - f.oy) * Z, f.w * Z, f.h * Z); }); });
  fs.writeFileSync(out, c.toBuffer('image/png'));
})();
