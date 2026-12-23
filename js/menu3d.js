/* =============================================================================
 * menu3d.js  —  the world behind the menu (v413)
 * -----------------------------------------------------------------------------
 * The hub is still a normal menu; behind it stands one small night stadium and
 * every section is a place in it. Changing section flies the camera there:
 *   PLAY    the centre spot, with the match ball     CLUB  your best three players
 *   MARKET  a ring of packs                          GOALS the trophy
 *   MORE    a view from the roof
 * Weak machines only draw while the camera moves; reduced motion gets a still.
 * ========================================================================== */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  const LITE = !!window.RUT_LITE, still = () => document.documentElement.classList.contains('ax-still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPOTS = {
    play: { p: [0.6, 1.5, 7.2], t: [0.2, 0.95, 0] }, club: { p: [-21, 2.1, 9.4], t: [-21, 1.55, 0] },
    market: { p: [22, 2.6, 9.6], t: [22, 1.9, 0] }, goals: { p: [0, 2.3, -14.5], t: [0, 1.9, -24] }, more: { p: [-14, 15, 27], t: [0, 0, -6] },
  };
  let W = null, loading = null, sec = 'play', raf = 0, last = 0, mx = 0, my = 0, busy = 0;

  function canvasTex(T, w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function build() {
    const T = window.THREE, cv = document.createElement('canvas'); cv.className = 'm3-world'; cv.setAttribute('aria-hidden', 'true');
    const R = new T.WebGLRenderer({ canvas: cv, antialias: !LITE, powerPreference: 'low-power' }); R.setPixelRatio(1); R.outputEncoding = T.sRGBEncoding;
    const S = new T.Scene(); S.background = new T.Color(0x060a24); S.fog = new T.Fog(0x0a1038, 22, 74);
    const C = new T.PerspectiveCamera(46, 1.6, 0.1, 140);
    S.add(new T.HemisphereLight(0x9fb6ff, 0x1c4a24, 0.75)); const key = new T.DirectionalLight(0xffffff, 0.95); key.position.set(-8, 14, 10); S.add(key); const rim = new T.DirectionalLight(0x4df3ff, 0.5); rim.position.set(9, 6, -10); S.add(rim);
    // turf with the markings of a real pitch
    const turf = canvasTex(T, 1024, 1024, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2f7a3a' : '#276a32'; g.fillRect(0, i * h / 16, w, h / 16); } for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.strokeRect(60, 60, w - 120, h - 120); g.beginPath(); g.moveTo(60, h / 2); g.lineTo(w - 60, h / 2); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 96, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, 6, 0, 7); g.fill(); [60, h - 60 - 150].forEach(y => g.strokeRect(w / 2 - 210, y, 420, 150)); });
    const ground = new T.Mesh(new T.PlaneGeometry(76, 70), new T.MeshLambertMaterial({ map: turf })); ground.rotation.x = -Math.PI / 2; S.add(ground);
    // stands: rows of seats and people, one texture on four leaning walls
    const crowd = canvasTex(T, 1024, 256, (g, w, h) => { g.fillStyle = '#0b1030'; g.fillRect(0, 0, w, h); const P = ['#4DF3FF', '#FF4FA3', '#FFE45C', '#ffffff', '#3a4bb0', '#22306f', '#8a5a44', '#c98d6c']; for (let y = 0; y < 26; y++) for (let x = 0; x < 128; x++) { if (Math.random() < 0.16) continue; g.globalAlpha = 0.45 + Math.random() * 0.5; g.fillStyle = P[Math.random() * P.length | 0]; g.fillRect(x * 8 + 1, y * 9.8 + 3, 5, 6); g.fillStyle = '#d9a883'; g.fillRect(x * 8 + 2, y * 9.8, 3, 3); } }); crowd.wrapS = T.RepeatWrapping;
    [[0, -37, 0, 80], [-39, 0, Math.PI / 2, 74], [39, 0, -Math.PI / 2, 74], [0, 40, Math.PI, 80]].forEach(([x, z, r, w]) => { const m = crowd.clone(); m.needsUpdate = true; m.repeat.set(w / 40, 1); const s = new T.Mesh(new T.PlaneGeometry(w, 15), new T.MeshBasicMaterial({ map: m, color: 0xaab0d8 })); s.position.set(x, 6.6, z); s.rotation.order = 'YXZ'; s.rotation.y = r; s.rotation.x = -0.42; S.add(s);
      const b = new T.Mesh(new T.BoxGeometry(w, 0.9, 0.2), new T.MeshBasicMaterial({ color: r === 0 ? 0x4df3ff : 0xff4fa3 })); b.position.set(x * 0.955, 0.5, z * 0.955); b.rotation.y = r; S.add(b); });
    const glow = canvasTex(T, 128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.2, 'rgba(200,225,255,.7)'); q.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    [[-30, -34], [30, -34], [-34, 26], [34, 26]].forEach(([x, z]) => { const m = new T.Mesh(new T.BoxGeometry(0.5, 20, 0.5), new T.MeshLambertMaterial({ color: 0x2a3160 })); m.position.set(x, 10, z); S.add(m); const s = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.position.set(x, 20.5, z); s.scale.set(15, 11, 1); S.add(s); });
    const spot = (x, z, r, col) => { const m = new T.Mesh(new T.CircleGeometry(r, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); S.add(m); };
    const plinth = (x, z, r, h, col) => { const g = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(r, r * 1.08, h, 40), new T.MeshStandardMaterial({ color: 0x141a48, roughness: 0.35, metalness: 0.5 })), b = new T.Mesh(new T.TorusGeometry(r * 1.02, 0.05, 10, 60), new T.MeshBasicMaterial({ color: col })); a.position.y = h / 2; b.position.y = h; b.rotation.x = Math.PI / 2; g.add(a, b); g.position.set(x, 0, z); S.add(g); };
    // PLAY: the match ball (32 panels from the same geometry as in the match)
    const ico = new T.IcosahedronGeometry(1, 0).attributes.position, dirs = []; for (let i = 0; i < ico.count; i++) { const v = new T.Vector3().fromBufferAttribute(ico, i).normalize(); if (!dirs.some(q => q.distanceTo(v) < 0.1)) dirs.push(v); }
    const dod = new T.DodecahedronGeometry(1, 0).attributes.position, dh = []; for (let i = 0; i < dod.count; i++) { const v = new T.Vector3().fromBufferAttribute(dod, i).normalize(); if (!dh.some(q => q.distanceTo(v) < 0.1)) dh.push(v); }
    const near = dirs[0], pts = dh.slice().sort((a, b) => b.dot(near) - a.dot(near)).slice(0, 5); const onFace = pts.length && pts.every(p => Math.abs(p.dot(near) - pts[0].dot(near)) < 0.02); const rot = new T.Quaternion(); if (!onFace) rot.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2); dh.forEach(v => v.applyQuaternion(rot));
    const btex = canvasTex(T, LITE ? 256 : 768, LITE ? 128 : 384, (g, w, h) => { const im = g.createImageData(w, h), d = im.data, v = new T.Vector3(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const th = (y + 0.5) / h * Math.PI, ph = (x + 0.5) / w * Math.PI * 2; v.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); let a = -9, b = -9, pent = 0; for (const q of dirs) { const k = q.dot(v) / 2.3274; if (k > a) { b = a; a = k; pent = 1; } else if (k > b) b = k; } for (const q of dh) { const k = q.dot(v) / 2.2673; if (k > a) { b = a; a = k; pent = 0; } else if (k > b) b = k; } const gap = (a - b) * 2.3, c = gap < 0.022 ? [40, 42, 60] : pent ? (gap < 0.085 ? [240, 184, 52] : [26, 48, 132]) : [250, 250, 255], o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } g.putImageData(im, 0, 0); });
    const ball = new T.Mesh(new T.SphereGeometry(0.95, 48, 32), new T.MeshStandardMaterial({ map: btex, roughness: 0.38, metalness: 0.02 })); ball.position.set(1.9, 1.02, 0); S.add(ball); spot(1.9, 0.1, 1.2, 0x000000); spot(0, 0, 6, 0x4df3ff);
    // CLUB: three plinths for your best three
    const men = [[-21, 0], [-23.6, -1.1], [-18.4, -1.1]].map(([x, z], i) => { plinth(x, z, 0.95, i ? 0.32 : 0.55, i ? 0xff4fa3 : 0xffe45c); const c = document.createElement('canvas'); c.width = 256; c.height = 256; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const m = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05, fog: false })); m.position.set(x, (i ? 0.32 : 0.55) + 1.42, z); S.add(m); return { c, t, m }; }); spot(-21, 0, 5, 0xffe45c);
    // MARKET: a ring of packs
    const packT = [['#0b1a6e', '#4DF3FF', 'PFTY'], ['#5a0a3a', '#FF4FA3', 'GOLD'], ['#4a3600', '#FFE45C', 'ICONS'], ['#0a4038', '#59ffc8', 'STARS']].map(([a, b, n]) => canvasTex(T, 256, 384, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, a); q.addColorStop(0.5, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = -6; i < 12; i++) { g.beginPath(); g.moveTo(i * 50, 0); g.lineTo(i * 50 + 24, 0); g.lineTo(i * 50 + 200, h); g.lineTo(i * 50 + 176, h); g.fill(); } g.fillStyle = 'rgba(5,6,26,.85)'; g.fillRect(0, 146, w, 92); g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 54px Barlow, Arial'; g.fillText(n, w / 2, 178); g.font = '700 20px Barlow, Arial'; g.fillText('FC RETRO 27', w / 2, 216); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 26; i++) { g.fillRect(i * 10, 0, 5, 12); g.fillRect(i * 10, h - 12, 5, 12); } }));
    const packs = new T.Group(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, f = new T.MeshStandardMaterial({ map: packT[i % 4], roughness: 0.3, metalness: 0.45 }), e = new T.MeshStandardMaterial({ color: 0x2a3160, roughness: 0.4 }), m = new T.Mesh(new T.BoxGeometry(1.5, 2.25, 0.22), [e, e, e, e, f, f]); m.position.set(Math.sin(a) * 3.6, 1.95, Math.cos(a) * 3.6); m.rotation.y = a; packs.add(m); } packs.position.set(22, 0, 0); S.add(packs); plinth(22, 0, 1.5, 0.3, 0x4df3ff); spot(22, 0, 5.5, 0xff4fa3);
    // GOALS: the trophy
    const cup = new T.Mesh(new T.LatheGeometry([[0, 0], [0.62, 0], [0.62, 0.12], [0.36, 0.24], [0.16, 0.42], [0.13, 0.78], [0.24, 0.92], [0.55, 1.15], [0.74, 1.6], [0.8, 2.15], [0.74, 2.16], [0.66, 1.62], [0, 1.2]].map(q => new T.Vector2(q[0], q[1])), 48), new T.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.22, metalness: 0.55, emissive: 0x5a3a00, side: T.DoubleSide })); const ears = [1, -1].map(s => { const m = new T.Mesh(new T.TorusGeometry(0.36, 0.06, 12, 32), cup.material); m.position.set(s * 0.86, 1.62, 0); return m; });
    const cupG = new T.Group(); cupG.add(cup, ...ears); cupG.position.set(0, 0.8, -24); S.add(cupG); plinth(0, -24, 1.3, 0.8, 0xffe45c); spot(0, -24, 5, 0xffe45c); [[-3.4, 0xc9d3e6], [3.4, 0xd08a4a]].forEach(([x, c]) => { plinth(x, -24.6, 0.95, 0.45, c); const m = new T.Mesh(cup.geometry, new T.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.5 })); m.scale.setScalar(0.68); m.position.set(x, 0.45, -24.6); S.add(m); });
    // confetti hanging in the lights: one draw call
    const n = LITE ? 120 : 420, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cc = [new T.Color(0x4df3ff), new T.Color(0xff4fa3), new T.Color(0xffe45c)]; for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 64; pos[i * 3 + 1] = Math.random() * 13; pos[i * 3 + 2] = (Math.random() - 0.5) * 56; cc[i % 3].toArray(col, i * 3); }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(pos, 3)); cg.setAttribute('color', new T.BufferAttribute(col, 3)); const conf = new T.Points(cg, new T.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.75 })); S.add(conf);
    const s0 = SPOTS[sec] || SPOTS.play; return { T, R, S, C, cv, ball, men, packs, cupG, conf, p: s0.p.slice(), t: s0.t.slice(), from: null, k: 1, stars: '', looks: [], w: 0, h: 0, ft: 16, res: LITE ? 0.75 : window.RUT_HD ? 1.5 : Math.min(1.25, window.devicePixelRatio || 1), n: 0, mt: 0 };
  }
  /** Your best three, drawn with the match renderer and stood on the plinths. */
  function stars() {
    const A = RUT.Arcade, PA = RUT.PixelArt; if (!A || !PA || !PA.poseAt) return;
    try { const xi = A.ctx().xi.slice().sort((a, b) => b.c.rating - a.c.rating).slice(0, 3).map(x => x.c), key = xi.map(c => c.id).join(); if (key === W.stars) return; W.stars = key; W.looks = xi.map(c => PA.lookFor(c.name, RUT.DB.kitFor(c.club), c.position === 'GK', 0, { club: c.club, number: c.details && c.details.number, strength: c.sub && c.sub.strength })); W.mt = 0; } catch (e) { /* the plinths stay empty */ }
  }
  function drawMen(now) {
    const F = RUT.FigGL, PA = RUT.PixelArt; if (!F || !W.looks.length) return;
    W.looks.forEach((L, i) => { const t = now / 2600 + i * 0.3, pose = PA.poseAt(L, i ? 'idle_st' : 'gkready', t % 1), base = i ? pose : PA.poseAt(L, 'idle_st', t % 1); if (!F.begin(256, 256) || !F.figure(L, base, [0.12, 0.5, -0.5][i] + Math.sin(now / 1700 + i) * 0.12, 128, 246, 3.95, 0, {})) return; const g = W.men[i].c.getContext('2d'); g.clearRect(0, 0, 256, 256); g.drawImage(F.end(1), 0, 0); W.men[i].t.needsUpdate = true; });
  }
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function draw(now) {
    const el = W.cv.parentNode; if (!el) return false; const w = Math.round(el.clientWidth * W.res), h = Math.round(el.clientHeight * W.res); if (!w || !h) return false;
    if (w !== W.w || h !== W.h) { W.w = w; W.h = h; W.R.setSize(w, h, false); W.C.aspect = w / h; W.C.fov = w / h < 1 ? 62 : 46; W.C.updateProjectionMatrix(); }
    const to = SPOTS[sec] || SPOTS.play, dt = Math.min(0.05, (now - last) / 1000);
    if (W.k < 1) { W.k = Math.min(1, W.k + dt / 0.95); const e = ease(W.k), hop = Math.sin(Math.PI * e) * W.hop; for (let i = 0; i < 3; i++) { W.p[i] = W.from.p[i] + (to.p[i] - W.from.p[i]) * e + (i === 1 ? hop : 0); W.t[i] = W.from.t[i] + (to.t[i] - W.from.t[i]) * e; } }
    const s = still() ? 0 : 1, T = W.T; W.C.position.set(W.p[0] + mx * 0.7 * s + Math.sin(now / 5200) * 0.25 * s, W.p[1] - my * 0.35 * s, W.p[2]); W.C.lookAt(W.t[0], W.t[1], W.t[2]);
    W.ball.rotation.y += dt * 0.7; W.ball.rotation.x += dt * 0.25; W.ball.position.y = 1.35 + Math.abs(Math.sin(now / 520)) * 0.55 * s; W.packs.rotation.y += dt * 0.35; W.packs.children.forEach((m, i) => { m.position.y = 1.95 + Math.sin(now / 700 + i) * 0.12 * s; }); W.cupG.rotation.y += dt * 0.6; W.conf.position.y = -((now / 2400) % 1) * 1.2; W.conf.rotation.y = now / 60000;
    if (sec === 'club' && now - W.mt > (LITE ? 1e9 : 45) || (sec === 'club' && W.mt === 0)) { drawMen(now); W.mt = now || 1; }
    W.R.render(W.S, W.C); void T; return true;
  }
  function loop(now) {
    raf = 0; if (!W || !W.cv.isConnected || document.hidden) return;
    const gap = now - last; if (gap < (W.k < 1 || !LITE ? 15 : 30)) { raf = requestAnimationFrame(loop); return; }
    draw(now); last = now; W.n++; W.ft = W.ft * 0.92 + Math.min(120, gap) * 0.08; if (W.n > 45 && W.ft > 26 && W.res > 0.4) { W.res *= 0.8; W.n = 0; W.ft = 16; } else if (W.n > 45 && W.ft > 40) W.slow = true;       // too slow even when small: draw only while moving
    if (still() || ((LITE || W.slow) && W.k >= 1 && now > busy)) return;
    raf = requestAnimationFrame(loop);
  }
  const wake = ms => { busy = Math.max(busy, performance.now() + (ms || 0)); if (!raf && W) { last = performance.now() - 16; raf = requestAnimationFrame(loop); } };

  function mount() {
    const crt = document.querySelector('.ax-crt'); if (!crt || (location.search.indexOf('no3d=1') >= 0)) return;
    if (!W) {
      if (!loading) loading = Promise.resolve(RUT.load3D && RUT.load3D()).then(() => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 600 }))).then(() => { if (!window.THREE) throw new Error('no three'); W = build(); W.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); W.cv.remove(); W = null; loading = null; }); mount(); }).catch(e => { if (window.console) console.warn('menu world off', e); });
      return;
    }
    if (W.cv.parentNode !== crt) crt.prepend(W.cv); crt.classList.add('m3-on'); stars(); wake(1200);
  }
  function go(s) {
    s = SPOTS[s] ? s : 'play'; if (s === sec) return; sec = s; if (!W) return;
    W.from = { p: W.p.slice(), t: W.t.slice() }; W.k = still() ? 0.999 : 0; const q = SPOTS[s]; W.hop = Math.min(4, Math.hypot(q.p[0] - W.p[0], q.p[2] - W.p[2]) * 0.12); if (s === 'club') { stars(); W.mt = 0; } wake(1400);
  }
  // the panels lean with the pointer, like standing in front of them
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; const g = document.querySelector('.m3-on .ax-grid'); if (g) { g.style.setProperty('--mx', mx.toFixed(3)); g.style.setProperty('--my', my.toFixed(3)); if (LITE) wake(120); } }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(600); }); addEventListener('resize', () => wake(400));
  RUT.Menu3D = { mount, go, stop: () => { cancelAnimationFrame(raf); raf = 0; }, stats: () => W && { ms: W.ft, res: W.res, sec, k: W.k } };
})();
