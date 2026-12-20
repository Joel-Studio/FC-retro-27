// Objective animation gates. node tests/rig2d-anim-tests.cjs
const P = require('../js/rig2d-poses.js'); let fail = 0; const rep = (n, ok, v) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + v); if (!ok) fail++; };
const N = 240;
for (const kind of ['walk', 'run', 'sprint']) {
  let kmin = 9, kmax = -9, hmin = 9, hmax = -9, jerk = 0, prev = null;
  for (let i = 0; i < N; i++) { const p = P.get(kind, i / N, { speed: 0.6 }); for (const s of ['left', 'right']) { const k = p.rot[s + 'Shin'], h = p.rot[s + 'Thigh']; kmin = Math.min(kmin, k); kmax = Math.max(kmax, k); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
    const cur = ['leftThigh', 'leftShin', 'rightThigh', 'rightShin', 'leftUpperArm', 'rightUpperArm'].map(n => p.rot[n]);
    if (prev) for (let j = 0; j < cur.length; j++) jerk = Math.max(jerk, Math.abs(cur[j] - prev[j])); prev = cur; }
  rep(kind + ' knee never hyperextends (min flexion >= -2deg)', kmin >= -0.035, (kmin * 57.3).toFixed(1) + 'deg');
  rep(kind + ' knee max flexion <= 135deg', kmax <= 2.36, (kmax * 57.3).toFixed(1) + 'deg');
  rep(kind + ' hip range plausible (<= 95deg total)', (hmax - hmin) * 57.3 <= 95, ((hmax - hmin) * 57.3).toFixed(1) + 'deg');
  const a = P.get(kind, 0, { speed: 0.6 }), b = P.get(kind, 1 - 1e-9, { speed: 0.6 }); let loop = 0; for (const n of Object.keys(a.rot)) loop = Math.max(loop, Math.abs(a.rot[n] - b.rot[n]));
  rep(kind + ' loop closure (frame0 vs frame end)', loop < 0.01, loop.toFixed(4) + ' rad');
  rep(kind + ' max per-frame joint step at 240 samples <= 0.06 rad (smooth)', jerk <= 0.06, jerk.toFixed(4) + ' rad');
  const L = P.strideLen(kind); rep(kind + ' stride length defined and in range 0.3..1.4 heights/cycle', L > 0.3 && L < 1.4, L.toFixed(3));
}
// left/right anti-phase symmetry
for (const kind of ['walk', 'run', 'sprint']) { let e = 0; for (let i = 0; i < 60; i++) { const t = i / 60, a = P.get(kind, t, { speed: 0.6 }), b = P.get(kind, (t + 0.5) % 1, { speed: 0.6 }); e = Math.max(e, Math.abs(a.rot.leftThigh - b.rot.rightThigh), Math.abs(a.rot.leftShin - b.rot.rightShin)); }
  rep(kind + ' legs are half a cycle apart', e < 0.001, e.toFixed(5)); }
console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exit(fail ? 1 : 0);
