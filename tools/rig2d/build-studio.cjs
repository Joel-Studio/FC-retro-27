// node build-studio.cjs <partsRoot> <out.html> id:Name:gk? ...
const fs = require('fs'), path = require('path'); const root = process.argv[2], out = process.argv[3], specs = process.argv.slice(4);
const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
const models = {}; for (const s of specs) { const [id, name, gk] = s.split(':'); const meta = JSON.parse(fs.readFileSync(path.join(root, id, 'model.json'))); const png = {}; for (const l of meta.layers) png[l.name] = 'data:image/png;base64,' + fs.readFileSync(path.join(root, id, l.file)).toString('base64'); models[id] = { name, gk: !!gk, meta, png }; }
let html = fs.readFileSync(path.join(__dirname, 'studio.template.html'), 'utf8');
const strip = (s) => s.replace(/if \(typeof module[^\n]*\n/g, '');
html = html.replace('/*__RIG__*/', () => strip(read('js/rig2d.js'))).replace('/*__POSES__*/', () => strip(read('js/rig2d-poses.js'))).replace('/*__KIT__*/', () => strip(read('js/rig2d-kit.js'))).replace('/*__MODELS__*/', () => JSON.stringify(models));
fs.writeFileSync(out, html); console.log('studio', (html.length / 1024).toFixed(0) + ' KB');
