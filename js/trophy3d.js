/* v435 (JODIO): THE TROPHY LIFT. What you see after winning the Champions League: a night stadium, the cup on its stand, your captain takes it, the whole team
   crouches, shakes and jumps as it goes up, confetti cannons, flames and fireworks, then the team photo with the prize money.
   The players are the match models (js/pixelart.js + js/figgl.js); the trophy, a star held by two wings, is our own design. Needs three.js (RUT.load3D).
   RUT.Trophy.show({ club, name, cards, kit, score, opp, coins, title, sub }, done) */
(function () {
  'use strict';
  window.RUT = window.RUT || {};
  const SHOTS = [['hero', 3.4], ['walk', 3.0], ['build', 2.2], ['lift', 3.4], ['party', 4.6], ['photo', 4.4]], EDGE = []; let sum = 0; SHOTS.forEach(s => { EDGE.push(sum); sum += s[1]; }); const TOTAL = sum, LIFT = EDGE[3];
  const cl = (v, a, b) => Math.min(b, Math.max(a, v)), c01 = v => cl(v, 0, 1), lerp = (a, b, t) => a + (b - a) * t, ez = t => { t = c01(t); return t * t * (3 - 2 * t); }, out = t => 1 - Math.pow(1 - c01(t), 3);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), rnd = (a, b) => a + Math.random() * (b - a), fmt = n => Math.round(n).toLocaleString('en-US');

  function tex(T, w, h, f, rx) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; if (rx) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, 1); } return t; }
  const glowTex = T => tex(T, 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

  /** Our trophy, 0.9 m tall, standing on y = 0: a stepped foot, a slim twisted stem, two wings and a big faceted star. */
  function cup(T) {
    const G = new T.Group(), env = tex(T, 256, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff'); q.addColorStop(0.42, '#9db4e8'); q.addColorStop(0.5, '#18224c'); q.addColorStop(0.62, '#6d82bd'); q.addColorStop(1, '#0c1230'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) g.fillRect(i * 30 + 4, 14 + (i % 3) * 9, 12, 9); }); env.mapping = T.EquirectangularReflectionMapping;
    const M = c => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.5 }), silver = M(0xe9eefc), gold = M(0xffcf5a), add = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x || 0, y || 0, z || 0); G.add(q); return q; };
    add(new T.CylinderGeometry(0.17, 0.2, 0.07, 6), gold, 0, 0.035); add(new T.CylinderGeometry(0.12, 0.16, 0.06, 6), silver, 0, 0.1);
    add(new T.LatheGeometry([[0.1, 0], [0.05, 0.05], [0.035, 0.16], [0.05, 0.26], [0.11, 0.33], [0.13, 0.36], [0, 0.37]].map(p => new T.Vector2(p[0], p[1])), 24), silver, 0, 0.13);
    for (const s of [-1, 1]) { const w = new T.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(0.24, 0.04, 0.27, 0.42); w.quadraticCurveTo(0.17, 0.3, 0.12, 0.3); w.quadraticCurveTo(0.15, 0.2, 0.08, 0.17); w.quadraticCurveTo(0.09, 0.08, 0, 0); const q = add(new T.ExtrudeGeometry(w, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }), gold, s * 0.08, 0.38, -0.017); q.scale.x = s; if (s < 0) q.material = Object.assign(gold.clone(), { side: T.BackSide }); }
    const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.075 : 0.18; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } st.closePath();
    const S = add(new T.ExtrudeGeometry(st, { depth: 0.05, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.04, bevelSegments: 1 }), silver, 0, 0.71, -0.025); S.material = Object.assign(silver.clone(), { flatShading: true }); G.userData.star = S; return G;
  }

  function start(o) {
    const T = window.THREE, PA = RUT.PixelArt, F = RUT.FigGL; if (!T || !PA || !F || !F.ready()) return null;
    const W = o.w, H = o.h, view = o.canvas.getContext('2d'), gl = document.createElement('canvas'), R = new T.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(W, H, false); if (T.sRGBEncoding) R.outputEncoding = T.sRGBEncoding; R.autoClear = false;
    const scene = new T.Scene(), front = new T.Scene(), cam = new T.PerspectiveCamera(40, W / H, 0.1, 500), glow = glowTex(T), K = [o.kit[0] || '#ffffff', o.kit[1] || '#9fb8ff'], sky = 0x050824; scene.fog = new T.Fog(sky, 60, 210);
    const light = s => { s.add(new T.HemisphereLight(0xc4d2ff, 0x1c2348, 0.9)); const d = new T.DirectionalLight(0xffffff, 1.1); d.position.set(6, 14, 12); s.add(d); const p = new T.PointLight(0x7fa6ff, 1, 60); p.position.set(-9, 7, 6); s.add(p); }; light(scene); light(front);
    const box = (w, h, d, m, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); scene.add(q); return q; }, basic = (c, x) => new T.MeshBasicMaterial(Object.assign({ color: c }, x)), lam = c => new T.MeshLambertMaterial({ color: c });
    // pitch, stands full of people in the club's colours, floodlights
    const grass = new T.Mesh(new T.PlaneGeometry(150, 110), new T.MeshLambertMaterial({ map: tex(T, 512, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#1a6a34' : '#23803f'; g.fillRect(i * 32, 0, 32, h); } }) })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0, -12); scene.add(grass);
    const people = tex(T, 512, 128, (g, w, h) => { g.fillStyle = '#080b20'; g.fillRect(0, 0, w, h); const C = [K[0], K[1], K[0], '#ffffff', '#dfe6ff', '#c98f6b', '#6b4630']; for (let i = 0; i < 5200; i++) { g.globalAlpha = rnd(0.45, 1); g.fillStyle = C[(Math.random() * C.length) | 0]; g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 3, 3); } }, 5), crowd = basic(0xaab2cc, { map: people });
    [[0, -50, 0, 150], [-66, -8, 1.25, 110], [66, -8, -1.25, 110]].forEach(([x, z, ry, len]) => { const g = new T.Group(); for (let i = 0; i < 2; i++) { const m = new T.Mesh(new T.PlaneGeometry(len, 15), crowd); m.position.set(0, 6.5 + i * 12, -i * 11); m.rotation.x = -0.62; g.add(m); const b = new T.Mesh(new T.BoxGeometry(len, 1.3, 0.4), basic(i ? 0x2a3a86 : 0x0d1333)); b.position.set(0, 0.8 + i * 13.5, 5.5 - i * 11.4); g.add(b); } g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); });
    const led = new T.Mesh(new T.PlaneGeometry(120, 1.5), basic(0xffffff, { map: tex(T, 1024, 64, (g, w, h) => { g.fillStyle = '#0a1240'; g.fillRect(0, 0, w, h); g.fillStyle = '#dfe8ff'; g.font = 'italic 800 40px "Barlow Condensed", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('CHAMPIONS   \u2605   ' + String(o.name || '').toUpperCase().slice(0, 18) + '   \u2605   CHAMPIONS   \u2605', 10, 34); }, 4) })); led.position.set(0, 1, -43.8); scene.add(led);
    const lamps = []; [[-44, -46], [44, -46], [-70, 6], [70, 6]].forEach(([x, z]) => { box(0.8, 32, 0.8, lam(0x2a3260), x, 16, z); const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xeaf1ff, blending: T.AdditiveBlending, depthWrite: false, fog: false })); s.scale.set(26, 26, 1); s.position.set(x, 33, z); scene.add(s); lamps.push(s); });
    // the stage: two steps, light strips, a backdrop with a ring of stars
    const st = lam(0x0b1030), st2 = lam(0x111843), strip = basic(0x7fb0ff); box(15, 0.5, 6.4, st, 0, 0.25, 0); box(12, 0.5, 2.2, st2, 0, 0.75, -1.5); [[15.05, 0.44, 3.22], [12.05, 0.94, -0.38]].forEach(([w, y, z]) => box(w, 0.07, 0.05, strip, 0, y, z));
    const arch = new T.Group(); for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14, s = new T.Mesh(new T.OctahedronGeometry(i % 2 ? 0.1 : 0.15, 0), new T.MeshPhongMaterial({ color: i % 2 ? 0xffcf5a : 0xcfe0ff, emissive: i % 2 ? 0x8a6410 : 0x3a5fd0, shininess: 90 })); s.position.set(-Math.cos(a) * 7.6, 0.6 + Math.sin(a) * 6.3, -3.4); arch.add(s); } scene.add(arch);
    const beams = []; for (let i = 0; i < 8; i++) { const m = new T.Mesh(new T.ConeGeometry(2.6, 36, 18, 1, true), basic(i % 2 ? 0x5f8dff : 0xffffff, { transparent: true, opacity: 0.055, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.geometry.translate(0, -18, 0); m.rotation.x = Math.PI; m.position.set((i - 3.5) * 5, 0, -8); scene.add(m); beams.push(m); }
    const stand = new T.Mesh(new T.CylinderGeometry(0.3, 0.42, 1.05, 8), new T.MeshPhongMaterial({ color: 0x0e1540, shininess: 80 })); stand.position.set(0, 1.02, 2.2); scene.add(stand);
    const C = cup(T), halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xbfd2ff, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.6 })); front.add(C); scene.add(halo);
    // sparks, flames and fireworks behind the team; paper in front
    const N = 1500, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), V = new Float32Array(N * 4), life = new Float32Array(N), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('color', new T.BufferAttribute(Q, 3)); P.fill(-99);
    const pts = new T.Points(geo, new T.PointsMaterial({ size: 0.75, map: glow, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); pts.frustumCulled = false; scene.add(pts); let pi = 0; const spark = (x, y, z, a, b, c, col, t, g) => { const i = pi++ % N; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 4] = a; V[i * 4 + 1] = b; V[i * 4 + 2] = c; V[i * 4 + 3] = g; Q[i * 3] = col.r; Q[i * 3 + 1] = col.g; Q[i * 3 + 2] = col.b; life[i] = t; }, col = ['#ffffff', '#9fc0ff', '#ffd76a', K[0], K[1]].map(c => new T.Color(c));
    const PN = o.lite ? 260 : 520, paper = new T.InstancedMesh(new T.PlaneGeometry(0.085, 0.13), new T.MeshBasicMaterial({ side: T.DoubleSide }), PN), pp = Array.from({ length: PN }, () => ({ y: -9 })), D = new T.Object3D(); paper.frustumCulled = false; front.add(paper); const pc = ['#f4f7ff', '#c4cff0', '#ffd76a', K[0], K[1]].map(c => new T.Color(c)); for (let i = 0; i < PN; i++) paper.setColorAt(i, pc[i % pc.length]);
    const cannon = n => { for (let k = 0, i = 0; i < PN && k < n; i++) { const q = pp[i]; if (q.y > 0.03) continue; k++; const s = i % 2 ? 1 : -1; Object.assign(q, { x: s * 7.6, y: 0.8, z: rnd(-1, 3.4), a: -s * rnd(1, 9.5), b: rnd(8, 15), c: rnd(-2.4, 2.6), r: rnd(0, 6), w: rnd(-7, 7), t: 0 }); } };
    const rain = () => { for (let i = 0; i < PN; i++) if (pp[i].y <= 0.03) { Object.assign(pp[i], { x: rnd(-9, 9), y: rnd(6, 11), z: rnd(-3, 6), a: rnd(-0.5, 0.5), b: -0.6, c: rnd(-0.4, 0.4), r: rnd(0, 6), w: rnd(-5, 5), t: 1 }); return; } };
    const rocket = () => { const x = rnd(-40, 40), y = rnd(20, 36), c = col[(Math.random() * 5) | 0]; for (let i = 0; i < 70; i++) { const a = rnd(0, 6.283), b = Math.acos(rnd(-1, 1)), v = rnd(7, 10); spark(x, y, -58, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, c, rnd(1.1, 1.9), 4); } };
    // the team: the captain is the best man; five beside him in front, five on the step
    const cards = o.cards.filter(Boolean).slice(0, 11), cap = cards.slice().sort((a, b) => b.rating - a.rating).find(c => c.position !== 'GK') || cards[0], rest = cards.filter(c => c !== cap), spots = [[-1.35, 0.9], [1.35, 0.9], [-2.7, 0.75], [2.7, 0.75], [-4.05, 0.5]], back = [[0.75, -1.3], [-0.75, -1.3], [2.2, -1.3], [-2.2, -1.3], [3.7, -1.3]];
    const look = c => { const gk = c.position === 'GK', L = PA.lookFor(c.name, o.kit, gk, 0, { club: o.club, number: c.details && c.details.number, strength: c.sub && c.sub.strength }); if (!L.run) L.run = PA.runFor(c); return L; };
    const team = [{ L: look(cap), cap: true, x: 0, z: 1.15, y: 0.5, n: 0 }].concat(rest.map((c, i) => { const f = i < 5, s = f ? spots[i] : back[i - 5]; return { L: look(c), x: s[0], z: s[1], y: f ? 0.5 : 1.0, n: i + 1 }; }));
    const v3 = new T.Vector3(), M = 62 / 1.95;      // body units in a metre

    /** Pose, turn and place of a player at time t. */
    function act(p, t) {
      const lt = t - LIFT, clip = (n, u, m) => PA.clipPose(n, u, m, null), ph = p.n * 0.37; let x = p.x, z = p.z, y = p.y, yaw = cl(-p.x * 0.07, -0.4, 0.4), pose;
      if (p.cap) {
        const w = c01((t - EDGE[1] - 0.2) / 1.9); if (t < EDGE[1] + 2.1) { x = lerp(-4.6, -0.12, w); z = 1.5; yaw = lerp(1.35, 0.1, ez((w - 0.85) / 0.15)); pose = w < 0.96 ? PA.poseAt(p.L, 'walk', (w * 3.1) % 1) : clip('cuplow', 0); if (w >= 0.96) z = lerp(1.5, 1.5, w); }
        else if (t < LIFT) { const u = ez((t - EDGE[1] - 2.1) / 0.8); z = lerp(1.5, 1.25, u); yaw = 0.08 * Math.sin(t * 2); pose = clip('cuplow', ((t - EDGE[2]) / 0.36 % 1 + 1) % 1); }
        else if (lt < 0.95) { z = 1.25; pose = clip('cuplift', lt / 0.95); } else { z = 1.25; yaw = 0.22 * Math.sin(t * 1.3); pose = clip('cuphold', (lt / (t > EDGE[5] ? 1.6 : 0.62)) % 1); }
      } else if (t < EDGE[2]) pose = p.n % 3 ? clip('clap', ((t + ph) / 0.5) % 1) : PA.poseAt(p.L, 'idle', (t * 0.4 + ph) % 1);
      else if (t < LIFT) { pose = clip('shake', ((t + ph * 0.1) / 0.3) % 1); }
      else if (t < EDGE[5]) { const k = p.n % 4; pose = clip(k === 3 ? 'fistpump' : 'cheer', ((lt + ph * 0.18 * Math.min(1, lt)) / (k === 3 ? 0.62 : 0.56 + (p.n % 3) * 0.04)) % 1, p.n % 2 === 0); yaw += 0.35 * Math.sin(t * 2.2 + p.n); }
      else { const n = ['arms', 'fistpump', 'thumb', 'arms', 'folded'][p.n % 5]; pose = clip(n, n === 'fistpump' ? 0.35 : (t * 0.35 + ph) % 1, p.n % 2 === 0); yaw *= 0.6; }
      return { x, y, z, yaw, pose };
    }
    /** The trophy: on its stand, then in the captain's hands. */
    function placeCup(t, c) {
      const take = EDGE[1] + 2.1, k = ez((t - take) / 0.6); let x = 0, y = 1.55, z = 2.2, r = t * 0.9, tilt = 0;
      if (t > take && c) { const a = c.pose.armL, L = 0.6, sh = 1.36 + (c.pose.pelvis.y - 26) / M * 0.6, hy = c.y + sh - Math.cos(a.pitch) * L - (a.pitch > 1.8 ? 0.02 : 0.12), hz = c.z + Math.sin(a.pitch) * L + 0.14 + Math.sin(c.pose.lean || 0) * 0.35; x = lerp(0, c.x + Math.sin(c.yaw) * 0.3, k); y = lerp(1.55, hy, k); z = lerp(2.2, hz, k); r = lerp(r, Math.round(r / 6.283) * 6.283 + c.yaw + (a.pitch > 1.8 ? 0.3 * Math.sin(t * 2) : 0), k); tilt = a.pitch > 1.8 ? 0.1 * Math.sin(t * 3.1) : 0.12; }
      C.position.set(x, y, z); C.rotation.set(tilt, r, 0); halo.position.set(x, y + 0.5, z - 0.4); const g = 1 + 0.12 * Math.sin(t * 5), big = t > LIFT ? 1 + 2.4 * Math.exp(-2 * Math.pow(t - LIFT - 0.4, 2)) : 1; halo.scale.set(2.3 * g * big, 2.3 * g * big, 1);
    }
    const at = (x, y, z, a, b, c, f) => { cam.position.set(x, y, z); cam.fov = f * (W < H ? 1.55 : 1); cam.updateProjectionMatrix(); cam.lookAt(a, b, c); };
    function camera(t) {
      const s = SHOTS.length - 1 - EDGE.slice().reverse().findIndex(e => t >= e), u = c01((t - EDGE[s]) / SHOTS[s][1]), e = ez(u); let sh = 0;
      if (s === 0) { const a = lerp(-1.0, 0.35, e); at(Math.sin(a) * lerp(3.4, 2.0, e), lerp(1.5, 2.1, e), 2.2 + Math.cos(a) * lerp(3.4, 2.0, e), 0, 2.02, 2.2, 34); }
      else if (s === 1) at(lerp(-3.4, 1.9, e), 1.55, lerp(7.2, 6.2, e), lerp(-2.6, 0.1, e), 1.55, 1.2, 36);
      else if (s === 2) { sh = 0.02 * u; at(lerp(2.4, 0.9, e), lerp(1.0, 0.95, e), lerp(7.4, 6.0, e), 0, 1.5, 0.6, 38); }
      else if (s === 3) { const p = out(u * 1.6); sh = 0.07 * Math.exp(-u * 5); at(lerp(0.9, -2.0, e), lerp(0.75, 1.5, e), lerp(5.2, 7.6, p), 0, lerp(2.0, 2.35, e), 0.8, lerp(36, 44, p)); }
      else if (s === 4) { const a = lerp(-0.75, 0.62, e), r = lerp(9, 14.5, e); at(Math.sin(a) * r, lerp(1.6, 4.6, e), Math.cos(a) * r, 0, lerp(2.2, 3.1, e), 0, 42); }
      else at(0, lerp(2.1, 1.95, e), lerp(9.6, 8.6, e), 0, 1.95, 0, 36);
      if (sh) { cam.position.x += rnd(-sh, sh); cam.position.y += rnd(-sh, sh); } return s;
    }
    let t0 = performance.now(), last = t0, alive = true, raf = 0, shot = -1, acc = 0, fw = 0, shotGun = 0;
    function draw(t, dt) {
      const s = camera(t); if (s !== shot) { shot = s; if (o.onShot) o.onShot(SHOTS[s][0]); } cam.updateMatrixWorld();
      led.material.map.offset.x = t * 0.03; people.offset.y = Math.sin(t * (t > LIFT ? 9 : 3)) * (t > LIFT ? 0.012 : 0.004); arch.children.forEach((q, i) => { q.rotation.y = t + i; q.scale.setScalar(1 + 0.25 * Math.max(0, Math.sin(t * 4 - i * 0.5))); }); beams.forEach((b, i) => { b.rotation.z = Math.sin(t * (t > LIFT ? 1.3 : 0.5) + i * 0.9) * 0.5; b.material.opacity = (t > LIFT ? 0.085 : 0.045) + 0.02 * Math.sin(t * 6 + i); }); if (C.userData.star) C.userData.star.rotation.y = t * 1.6;
      // effects
      if (t > LIFT + 0.35 && shotGun === 0) { shotGun = 1; cannon(PN * 0.75); for (let i = 0; i < 3; i++) rocket(); } if (t > EDGE[4] + 0.6 && shotGun === 1) { shotGun = 2; cannon(PN * 0.5); } if (t > LIFT + 1.4) for (let i = 0; i < 2; i++) rain();
      if (t > LIFT + 0.3) { fw -= dt; if (fw <= 0) { fw = 0.42; rocket(); } if ((t - LIFT) % 2.3 < 1.1) for (const x of [-6.8, -5.6, 5.6, 6.8]) for (let i = 0; i < 2; i++) spark(x, 0.6, -2.6, rnd(-0.5, 0.5), rnd(8, 12), rnd(-0.4, 0.4), col[(Math.random() * 3) | 0], rnd(0.4, 0.75), 9); } else if (Math.random() < 0.5) spark(rnd(-9, 9), 11, rnd(-5, 1), 0, rnd(-1.6, -0.8), 0, col[(Math.random() * 3) | 0], 5, 0);
      for (let i = 0; i < N; i++) { if (life[i] <= 0) { P[i * 3 + 1] = -99; continue; } life[i] -= dt; V[i * 4 + 1] -= V[i * 4 + 3] * dt; const k = V[i * 4 + 3] === 4 ? 1 - 1.1 * dt : 1; V[i * 4] *= k; V[i * 4 + 1] *= k; V[i * 4 + 2] *= k; P[i * 3] += V[i * 4] * dt; P[i * 3 + 1] += V[i * 4 + 1] * dt; P[i * 3 + 2] += V[i * 4 + 2] * dt; } geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      for (let i = 0; i < PN; i++) { const q = pp[i]; if (q.y > 0.03) { const dr = 1 - 1.9 * dt; q.a *= dr; q.c *= dr; q.b = Math.max(-1.25, q.b * (q.b > 0 ? 1 - 0.9 * dt : 1) - 8 * dt); q.r += q.w * dt; q.x += (q.a + Math.sin(q.r) * 0.5) * dt; q.y += q.b * dt; q.z += q.c * dt; } D.position.set(q.x || 0, q.y, q.z || 0); D.rotation.set(q.r || 0, (q.r || 0) * 0.7, (q.r || 0) * 0.4); D.updateMatrix(); paper.setMatrixAt(i, D.matrix); } paper.instanceMatrix.needsUpdate = true;
      const A = team.map(p => Object.assign(act(p, t), { p })), cp = A[0]; placeCup(t, cp); stand.visible = t < EDGE[2];
      // the world, then the players from back to front, then what is in front of them
      R.setClearColor(sky, 1); R.clear(); R.render(scene, cam); view.globalCompositeOperation = 'copy'; view.drawImage(gl, 0, 0); view.globalCompositeOperation = 'source-over';
      const vis = A.filter(q => !(q.p.cap && t < EDGE[1])).map(q => { v3.set(q.x, q.y, q.z).project(cam); const X = (v3.x + 1) / 2 * W, Y = (1 - v3.y) / 2 * H, w = v3.z; v3.set(q.x, q.y + 1, q.z).project(cam); return Object.assign(q, { X, Y, w, k: Math.abs((1 - v3.y) / 2 * H - Y) }); }).filter(q => q.w < 1).sort((a, b) => b.w - a.w);
      if (s > 0 && F.begin(W, H)) { const pit = cl(Math.atan2(cam.position.y - 1.6, Math.hypot(cam.position.x, cam.position.z)), -0.2, 0.6); vis.forEach((q, i) => { const S = q.k / M, view9 = Math.atan2(cam.position.x - q.x, cam.position.z - q.z); F.figure(q.p.L, q.pose, q.yaw - view9, q.X, q.Y, S, vis.length - 1 - i, {}); }); const im = F.end(vis.length, pit); if (im) view.drawImage(im, 0, 0); }
      R.setClearColor(0, 0); R.clear(); R.render(front, cam); view.drawImage(gl, 0, 0);
      // light: a flash as it goes up and one for the photo
      const fl = Math.max(0.95 * Math.exp(-Math.max(0, t - LIFT - 0.38) * 3.2) * (t > LIFT + 0.38 ? 1 : 0), t > EDGE[5] ? Math.exp(-(t - EDGE[5]) * 4) : 0); if (fl > 0.01) { view.fillStyle = `rgba(235,242,255,${fl})`; view.fillRect(0, 0, W, H); }
    }
    function frame(now) { if (!alive) return; raf = requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; acc = Math.max(0, Math.min(TOTAL, o.clock ? o.clock() : (now - t0) / 1000)); draw(acc, dt); if (o.onTick) o.onTick(acc, TOTAL); if (acc >= TOTAL && o.onEnd) { alive = false; o.onEnd(); } }
    if (!o.manual) raf = requestAnimationFrame(frame);
    return { draw, stop() { alive = false; cancelAnimationFrame(raf); try { R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); } catch (e) { /* gone */ } } };
  }

  /* a short fanfare of our own and the roar of the crowd */
  function sound() {
    if (RUT.MatchFX && RUT.MatchFX.on && !RUT.MatchFX.on()) return null; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try {
      const a = new AC(), m = a.createGain(), t = a.currentTime + 0.05; m.gain.value = 0.5; m.connect(a.destination);
      const note = (f, s, d, g) => [1, 1.004, 2].forEach((k, i) => { const o = a.createOscillator(), v = a.createGain(), l = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f * k; l.type = 'lowpass'; l.frequency.setValueAtTime(500, t + s); l.frequency.linearRampToValueAtTime(2300, t + s + 0.12); v.gain.setValueAtTime(0, t + s); v.gain.linearRampToValueAtTime(g * (i === 2 ? 0.25 : 0.6), t + s + 0.05); v.gain.setValueAtTime(g * (i === 2 ? 0.2 : 0.5), t + s + d * 0.75); v.gain.linearRampToValueAtTime(0, t + s + d); o.connect(l); l.connect(v); v.connect(m); o.start(t + s); o.stop(t + s + d + 0.02); });
      [[196, 0.1, 1.5], [294, 0.1, 1.5], [220, 1.7, 1.4], [330, 1.7, 1.4], [247, 3.3, 1.6], [370, 3.3, 1.6], [262, 5.0, 1.5], [392, 5.0, 1.5]].forEach(n => note(n[0], n[1], n[2], 0.05)); for (let i = 0; i < 10; i++) note(147, EDGE[2] + i * 0.2, 0.12, 0.04 + i * 0.005); [294, 370, 440, 587].forEach(f => note(f, LIFT + 0.3, 2.6, 0.07)); [330, 415, 494, 659].forEach(f => note(f, LIFT + 3.1, 1.6, 0.05)); [392, 494, 587, 784].forEach(f => note(f, LIFT + 4.8, 3, 0.06));
      const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6; v.gain.setValueAtTime(0.04, t); v.gain.linearRampToValueAtTime(0.09, t + LIFT); v.gain.linearRampToValueAtTime(0.32, t + LIFT + 0.5); v.gain.linearRampToValueAtTime(0.12, t + TOTAL); n.connect(f); f.connect(v); v.connect(m); n.start(t);
      return { stop() { try { m.gain.linearRampToValueAtTime(0, a.currentTime + 0.3); setTimeout(() => a.close(), 400); } catch (e) { /* closed */ } } };
    } catch (e) { return null; }
  }

  function show(o, done) {
    let over = false, run = null, snd = null; const el = document.createElement('div'); el.className = 'tl-ov'; el.innerHTML = `<canvas></canvas><div class="tl-txt"></div><div class="tl-bars"><i></i><i></i></div><button class="tl-skip">SKIP \u25B8</button><div class="tl-bar"><i></i></div>`; document.body.appendChild(el);
    const txt = el.querySelector('.tl-txt'), bar = el.querySelector('.tl-bar i'), key = e => { if (['Escape', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } }; let count = 0;
    const end = () => { if (over) return; over = true; clearInterval(count); if (run) run.stop(); if (snd) snd.stop(); removeEventListener('keydown', key, true); el.classList.add('out'); setTimeout(() => el.remove(), 450); if (done) done(); };
    const T1 = esc(o.title || 'CHAMPIONS OF EUROPE'), nm = esc(o.name), W = {
      hero: `<div class="tl-hero"><small>${esc(o.sub || 'CHAMPIONS LEAGUE')}</small><b>${nm}</b><em>${o.score ? esc(o.score) + (o.opp ? ' v ' + esc(o.opp) : '') : ''}</em></div>`, walk: `<div class="tl-low"><small>CAPTAIN</small><b>${esc((o.cards.filter(c => c && c.position !== 'GK').sort((a, b) => b.rating - a.rating)[0] || {}).name)}</b></div>`, build: '',
      lift: `<div class="tl-big">${T1.split(' ').map((w, i) => `<span style="animation-delay:${0.35 + i * 0.12}s">${w}</span>`).join(' ')}</div>`, party: `<div class="tl-low"><small>${T1}</small><b>${nm}</b></div>`,
      photo: `<div class="tl-photo"><small>${T1}</small><b>${nm}</b>${o.coins ? '<strong>+<span>0</span> COINS</strong>' : ''}</div>` };
    const onShot = n => { txt.innerHTML = W[n] || ''; el.dataset.shot = n; if (n === 'photo' && o.coins) { const s = txt.querySelector('strong span'), t0 = performance.now(); clearInterval(count); count = setInterval(() => { const u = Math.min(1, (performance.now() - t0) / 1700); s.textContent = fmt(o.coins * (1 - Math.pow(1 - u, 3))); if (u >= 1) clearInterval(count); }, 30); } };
    el.querySelector('.tl-skip').addEventListener('click', end); addEventListener('keydown', key, true);
    const flat = () => { el.classList.add('flat'); onShot('lift'); setTimeout(() => { if (!over) onShot('photo'); }, 2600); setTimeout(end, 7000); };
    Promise.resolve(RUT.load3D ? RUT.load3D() : null).then(() => {
      if (over) return; try { const lite = !!window.RUT_LITE, asp = innerHeight / innerWidth, w = Math.round(cl(innerWidth, 480, lite ? 820 : window.RUT_HD ? 1920 : 1440) / 2) * 2, h = Math.round(w * asp / 2) * 2, cv = el.querySelector('canvas'); cv.width = w; cv.height = h; run = start(Object.assign({}, o, { canvas: cv, w, h, lite, onShot, onTick: (t, T) => { bar.style.width = t / T * 100 + '%'; }, onEnd: end })); if (run) snd = sound(); else flat(); } catch (e) { if (window.console) console.warn('trophy scene', e); flat(); }
    }, flat);
    return { end };
  }
  RUT.Trophy = { show, start, SHOTS, TOTAL };
})();
