/* v409 (JODIO): PLAYERS OF THE YEAR — the seven pack opening scenes and the PFTY walkout.
   Every PFTY pack has its own scene (def.anim): storm, eclipse, arcade, warp, crystal, vortex, nova. Each is a 2D canvas world with a real
   3D pack (CSS) moving through it, about 7 s, with a burst at the end. Click once to jump to the burst, again to skip.
   A PFTY card in the pack gets the PFTY walkout: nation, position, club, then the 3D card spins in with its outside VFX. */
(function () {
  'use strict';
  window.RUT = window.RUT || {};
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp01 = x => Math.max(0, Math.min(1, x)), ease = x => 1 - Math.pow(1 - clamp01(x), 3), easeIn = x => clamp01(x) * clamp01(x);
  const lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  /* ------------------------------------------------------------ shared drawing */
  function bolt(g, x1, y1, x2, y2, disp, depth, out) {   // midpoint-displacement lightning, returns the points
    if (depth <= 0) { out.push([x2, y2]); return out; }
    const mx = (x1 + x2) / 2 + rnd(-disp, disp), my = (y1 + y2) / 2 + rnd(-disp, disp) * 0.4;
    bolt(g, x1, y1, mx, my, disp / 2, depth - 1, out); bolt(g, mx, my, x2, y2, disp / 2, depth - 1, out); return out;
  }
  function strokeBolt(g, pts, x0, y0, w, col, glow) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.shadowColor = glow; g.shadowBlur = w * 8;
    [[w * 3.2, glow, 0.35], [w, col, 1]].forEach(([lw, c, a]) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); });
    g.restore();
  }
  function lightning(g, x1, y1, x2, y2, w, col, glow, branches) {
    const pts = bolt(g, x1, y1, x2, y2, Math.hypot(x2 - x1, y2 - y1) * 0.28, 7, []); strokeBolt(g, pts, x1, y1, w, col, glow);
    for (let b = 0; b < (branches || 0); b++) { const p = pts[Math.floor(rnd(2, pts.length - 3))]; if (!p) continue; const a = Math.atan2(y2 - y1, x2 - x1) + rnd(-0.9, 0.9), L = rnd(40, 140); const bp = bolt(g, p[0], p[1], p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L, L * 0.3, 5, []); strokeBolt(g, bp, p[0], p[1], w * 0.5, col, glow); }
    return pts;
  }
  function glowDot(g, x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a == null ? 1 : a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  function ring(g, x, y, r, w, col, a) { g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.shadowColor = col; g.shadowBlur = w * 4; g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, 6.283); g.stroke(); g.restore(); }
  function stars(n, W, H) { return Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: rnd(0.4, 1.8), tw: rnd(0, 6.28) })); }

  /* ------------------------------------------------------------ the seven scenes */
  // Each: init(W, H) -> state; frame(g, t, W, H, s, P) draws the world and sets P (pack pose: x, y, s, rx, ry, rz, o, glow). BURST = time of the burst. Ends at DUR.
  const SCENES = {
    storm: { title: 'STORM THRONE', sub: 'GUARANTEED PLAYERS OF THE YEAR', BURST: 5.2, DUR: 7.0, col: '#9fd4ff',
      init: (W, H) => ({ clouds: Array.from({ length: 26 }, () => ({ x: rnd(-0.2, 1.2) * W, y: rnd(0, 0.42) * H, r: rnd(80, 220), v: rnd(6, 22) })), rain: Array.from({ length: 220 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: rnd(700, 1100) })), next: 0.6, strikes: [] }),
      frame(g, t, W, H, s, P, dt) {
        const flash = s.strikes.reduce((a, k) => Math.max(a, 1 - (t - k.t) * 5), 0);
        g.fillStyle = `rgb(${4 + flash * 40},${10 + flash * 60},${28 + flash * 90})`; g.fillRect(0, 0, W, H);
        s.clouds.forEach(c => { c.x += c.v * dt; if (c.x - c.r > W) c.x = -c.r; glowDot(g, c.x, c.y, c.r, `rgba(${40 + flash * 120},${60 + flash * 140},${110 + flash * 140},0.55)`); });
        g.strokeStyle = 'rgba(160,200,255,.35)'; g.lineWidth = 1; g.beginPath(); s.rain.forEach(d => { d.y += d.v * dt; d.x -= d.v * 0.18 * dt; if (d.y > H) { d.y = -20; d.x = Math.random() * W * 1.2; } g.moveTo(d.x, d.y); g.lineTo(d.x + 4, d.y - 18); }); g.stroke();
        const cx = W / 2, floor = H * 0.8;   // throne: a glowing dais
        g.save(); g.translate(cx, floor); g.scale(1, 0.28); ring(g, 0, 0, 160 + Math.sin(t * 3) * 6, 6, '#4fb4ff', 0.8); ring(g, 0, 0, 110, 3, '#d6f0ff', 0.6); g.restore();
        if (t > s.next && t < s.BURST - 0.2) { s.next = t + rnd(0.35, 0.8) * (1 - t / 7); s.strikes.push({ t, x: cx + rnd(-W * 0.4, W * 0.4) }); }
        s.strikes = s.strikes.filter(k => t - k.t < 0.22); s.strikes.forEach(k => lightning(g, k.x + rnd(-40, 40), -10, k.x + rnd(-120, 120), floor - rnd(0, 200), 2.2, '#f0f9ff', '#4fb4ff', 2));
        const land = ease(t / 2.4); P.x = cx; P.y = lerp(-H * 0.5, H * 0.46, land) + Math.sin(t * 2) * 6; P.s = 1; P.ry = (1 - land) * 540 + Math.sin(t * 1.3) * 14; P.rx = 8; P.glow = 0.4 + flash;
        if (t >= s.BURST) { const u = t - s.BURST; if (u < 0.3) lightning(g, cx, -10, cx, H * 0.46, 7, '#ffffff', '#7cc8ff', 6); ring(g, cx, H * 0.46, u * 1400, 10 * (1 - clamp01(u)), '#d6f0ff', 1 - clamp01(u * 1.2)); P.s = 1 + u * 0.6; P.o = 1 - clamp01(u * 2.5); }
      } },
    eclipse: { title: 'ECLIPSE', sub: 'GUARANTEED FEATURED PFTY', BURST: 5.4, DUR: 7.2, col: '#ffd84a',
      init: (W, H) => ({ st: stars(260, W, H) }),
      frame(g, t, W, H, s, P) {
        g.fillStyle = '#01030c'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.42, R = Math.min(W, H) * 0.17;
        s.st.forEach(p => { g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + p.tw)); g.fillStyle = '#cfe3ff'; g.fillRect(p.x, p.y, p.r, p.r); }); g.globalAlpha = 1;
        const cover = ease((t - 0.4) / 3.4);   // the moon slides over the sun
        glowDot(g, cx, cy, R * (2.2 + cover * 2.2), `rgba(255,216,74,${0.35 + cover * 0.25})`);
        g.save(); g.translate(cx, cy); g.rotate(t * 0.25); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, L = R * (1.25 + cover * (0.6 + 0.5 * Math.sin(i * 7.3 + t * 2))); g.strokeStyle = `rgba(255,${200 + (i % 3) * 18},120,${0.15 + cover * 0.35})`; g.lineWidth = 2; g.beginPath(); g.moveTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.stroke(); } g.restore();
        g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
        g.fillStyle = '#020614'; g.beginPath(); g.arc(cx + lerp(R * 2.4, 0, cover), cy + lerp(-R * 0.4, 0, cover), R * 1.01, 0, 6.283); g.fill();
        if (cover > 0.97 && t < s.BURST) { const a = Math.sin(t * 9) * 0.5 + 0.5; glowDot(g, cx + R * 0.7, cy - R * 0.7, R * 0.5, 'rgba(255,255,255,1)', a); ring(g, cx, cy, R * 1.02, 3, '#ffe9a8', 0.9); }
        const rise = ease((t - 2.2) / 2.4); P.x = cx; P.y = lerp(cy + R * 0.2, H * 0.5, rise); P.s = lerp(0.2, 1, rise); P.o = clamp01((t - 2.2) * 2); P.ry = Math.sin(t * 1.1) * 22 + (1 - rise) * 360; P.rx = 6; P.glow = 0.5 * rise;
        if (t >= s.BURST) { const u = t - s.BURST; glowDot(g, cx, cy, R * (2 + u * 16), `rgba(255,236,170,${1 - clamp01(u * 0.9)})`); for (let k = 0; k < 3; k++) ring(g, cx, cy, u * (900 + k * 300), 8 - k * 2, k === 1 ? '#4fb4ff' : '#ffd84a', 1 - clamp01(u * 1.1)); P.s = 1 + u * 0.5; P.o = 1 - clamp01(u * 2.5); }
      } },
    arcade: { title: 'INSERT COIN', sub: 'PFTY ARCADE PACK', BURST: 4.9, DUR: 6.6, col: '#3fd0ff', pixel: true,
      init: () => ({ bits: [] }),
      frame(g, t, W, H, s, P) {
        g.fillStyle = '#020a2a'; g.fillRect(0, 0, W, H); const cx = W / 2, hz = H * 0.62;
        g.strokeStyle = 'rgba(63,208,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 18; i++) { const y = hz + Math.pow((i + (t * 2) % 1) / 18, 2) * (H - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(cx + i * 30, hz); g.lineTo(cx + i * 240, H); g.stroke(); }
        g.font = `${Math.round(Math.min(W, H) * 0.035)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.fillStyle = '#ffd84a';
        if (t < 1.6 && Math.floor(t * 3) % 2 === 0) g.fillText('INSERT COIN', cx, H * 0.2);
        if (t < 1.4) { const cyc = lerp(H * 0.05, H * 0.38, easeIn(t / 1.4)); g.fillStyle = '#ffd84a'; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) g.fillRect(cx + x * 6, cyc + y * 6, 6, 6); }
        if (t >= 1.4 && t < 3.6) { const n = 3 - Math.floor((t - 1.4) / 0.73); g.save(); g.font = `${Math.round(Math.min(W, H) * 0.2)}px "Press Start 2P", monospace`; g.fillStyle = '#3fd0ff'; g.shadowColor = '#3fd0ff'; g.shadowBlur = 30; g.fillText(String(Math.max(1, n)), cx, H * 0.4); g.restore(); }
        const show = clamp01((t - 3.4) / 1.2), px = Math.max(1, Math.round(28 * (1 - show)));   // the pack 'pixelates in'
        P.x = cx; P.y = H * 0.46; P.s = 1; P.o = show > 0 ? 1 : 0; P.pixel = px; P.ry = Math.sin(t * 2) * 10; P.rx = 4; P.glow = 0.3;
        if (t >= s.BURST) { const u = t - s.BURST; if (!s.bits.length) for (let i = 0; i < 160; i++) s.bits.push({ a: rnd(0, 6.28), v: rnd(200, 900), c: ['#3fd0ff', '#ffd84a', '#fff', '#4f7dff'][i % 4], z: rnd(4, 12) });
          s.bits.forEach(b => { const d = b.v * u; g.fillStyle = b.c; g.globalAlpha = 1 - clamp01(u * 0.9); g.fillRect(cx + Math.cos(b.a) * d, H * 0.46 + Math.sin(b.a) * d + u * u * 300, b.z, b.z); }); g.globalAlpha = 1; P.o = 1 - clamp01(u * 3); }
        g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);   // CRT scanlines
      } },
    warp: { title: 'HYPERWARP', sub: 'PFTY HYPERWARP PACK', BURST: 5.0, DUR: 6.8, col: '#9fd4ff',
      init: () => ({ st: Array.from({ length: 420 }, () => ({ a: rnd(0, 6.283), z: rnd(0.05, 1), h: rnd(190, 230) })) }),
      frame(g, t, W, H, s, P, dt) {
        g.fillStyle = 'rgba(1,4,15,.35)'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.46, sp = 0.15 + easeIn(t / s.BURST) * 2.6, rev = t >= s.BURST;
        s.st.forEach(p => { const z0 = p.z; p.z -= (rev ? -sp * 2 : sp) * dt; if (p.z < 0.02) p.z = 1; if (p.z > 1) p.z = 0.02; const r0 = 40 / z0, r1 = 40 / p.z, k = Math.min(W, H) / 400;
          g.strokeStyle = `hsla(${p.h},100%,${70 + 30 * (1 - p.z)}%,${1 - p.z})`; g.lineWidth = (1 - p.z) * 3; g.beginPath(); g.moveTo(cx + Math.cos(p.a) * r0 * k, cy + Math.sin(p.a) * r0 * k); g.lineTo(cx + Math.cos(p.a) * r1 * k, cy + Math.sin(p.a) * r1 * k); g.stroke(); });
        for (let i = 0; i < 5; i++) { const u = ((t * sp * 0.6 + i / 5) % 1); ring(g, cx, cy, Math.pow(u, 2) * Math.max(W, H), 2 + u * 6, '#4fb4ff', (1 - u) * 0.5); }
        const fly = ease((t - 1) / 3.2); P.x = cx; P.y = cy; P.s = lerp(0.05, 1, fly); P.o = clamp01((t - 1) * 3); P.rz = (1 - fly) * 200; P.ry = Math.sin(t * 3) * 8; P.rx = 6; P.glow = 0.3 + sp * 0.2;
        if (rev) { const u = t - s.BURST; glowDot(g, cx, cy, 80 + u * 900, `rgba(214,240,255,${1 - clamp01(u)})`); P.s = 1 + u * 0.8; P.o = 1 - clamp01(u * 2.5); }
      } },
    crystal: { title: 'CRYSTAL', sub: 'PFTY CRYSTAL PACK', BURST: 5.0, DUR: 6.9, col: '#bff3ff',
      init: (W, H) => { const cx = W / 2, cy = H * 0.46, R = Math.min(W, H) * 0.32, sh = []; for (let i = 0; i < 22; i++) { const a0 = i / 22 * 6.283, a1 = (i + 1) / 22 * 6.283, r0 = R * rnd(0.8, 1.15), r1 = R * rnd(0.8, 1.15); sh.push({ pts: [[cx, cy], [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0 * 1.3], [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1 * 1.3]], a: (a0 + a1) / 2, v: rnd(300, 800), sp: rnd(-6, 6) }); }
        return { sh, cracks: Array.from({ length: 9 }, () => ({ a: rnd(0, 6.283), pts: [] })), cx, cy, R }; },
      frame(g, t, W, H, s, P) {
        const bg = g.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, Math.max(W, H) * 0.7); bg.addColorStop(0, '#0b2a6b'); bg.addColorStop(1, '#01040f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
        P.x = s.cx; P.y = s.cy; P.s = 0.9; P.ry = Math.sin(t * 0.8) * 18; P.rx = 5; P.glow = 0.4; P.o = 1;
        const u = t - s.BURST;
        s.sh.forEach((q, i) => { const off = u > 0 ? q.v * u : 0, dy = u > 0 ? 500 * u * u : 0, rot = u > 0 ? q.sp * u : 0; g.save(); g.translate(Math.cos(q.a) * off, Math.sin(q.a) * off + dy);
          const mx = (q.pts[1][0] + q.pts[2][0]) / 2, my = (q.pts[1][1] + q.pts[2][1]) / 2; g.translate(mx, my); g.rotate(rot); g.translate(-mx, -my);
          g.globalAlpha = u > 0 ? 1 - clamp01(u * 0.8) : 0.55; const gr = g.createLinearGradient(q.pts[1][0], q.pts[1][1], q.pts[0][0], q.pts[0][1]); gr.addColorStop(0, 'rgba(191,243,255,.55)'); gr.addColorStop(1, 'rgba(79,180,255,.08)'); g.fillStyle = gr; g.strokeStyle = 'rgba(230,250,255,.8)'; g.lineWidth = 1.5;
          g.beginPath(); q.pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke(); g.restore(); });
        g.globalAlpha = 1;
        if (u < 0) { const grow = clamp01((t - 1.5) / 3.3); s.cracks.forEach(c => { while (c.pts.length < grow * 14) { const L = c.pts.length ? c.pts[c.pts.length - 1] : [s.cx, s.cy]; c.a += rnd(-0.5, 0.5); c.pts.push([L[0] + Math.cos(c.a) * s.R / 12, L[1] + Math.sin(c.a) * s.R / 12 * 1.3]); }
            g.strokeStyle = '#ffffff'; g.shadowColor = '#7cf'; g.shadowBlur = 12; g.lineWidth = 2; g.beginPath(); g.moveTo(s.cx, s.cy); c.pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); g.shadowBlur = 0; });
          for (let k = 0; k < 4; k++) { const a = t * 1.7 + k * 1.6; glowDot(g, s.cx + Math.cos(a) * s.R * 0.8, s.cy + Math.sin(a * 1.3) * s.R, 26, 'rgba(255,255,255,.9)', 0.5 + 0.5 * Math.sin(t * 6 + k)); } }
        else { glowDot(g, s.cx, s.cy, 60 + u * 700, `rgba(191,243,255,${1 - clamp01(u * 1.2)})`); P.s = 0.9 + u * 0.6; P.o = 1 - clamp01(u * 2.5); }
      } },
    vortex: { title: 'VORTEX', sub: 'PFTY VORTEX PACK', BURST: 5.2, DUR: 7.0, col: '#7c8bff',
      init: () => ({ p: Array.from({ length: 700 }, () => ({ a: rnd(0, 6.283), r: rnd(0.05, 1), h: rnd(-1, 1), sp: rnd(0.6, 1.6), c: Math.random() < 0.7 ? '#4fb4ff' : Math.random() < 0.5 ? '#d6f0ff' : '#7c8bff' })) }),
      frame(g, t, W, H, s, P) {
        g.fillStyle = 'rgba(2,6,20,.28)'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.46, M = Math.min(W, H) * 0.55, pull = clamp01((t - 2.6) / 2.6), u = t - s.BURST;
        s.p.forEach(q => { q.a += q.sp * (0.02 + pull * 0.09) / Math.max(0.15, q.r); const rr = (u > 0 ? q.r * (1 + u * 3) : q.r * (1 - pull * 0.85)) * M, x = cx + Math.cos(q.a) * rr, y = cy + Math.sin(q.a) * rr * 0.38 + q.h * M * 0.5 * (1 - pull * 0.8);
          g.fillStyle = q.c; g.globalAlpha = u > 0 ? 1 - clamp01(u) : 0.85; g.fillRect(x, y, 2.2, 2.2); }); g.globalAlpha = 1;
        for (let k = 0; k < 3; k++) { g.save(); g.translate(cx, cy); g.rotate(t * (2 + k) + k * 2); g.scale(1, 0.38); g.strokeStyle = ['#4fb4ff', '#d6f0ff', '#7c8bff'][k]; g.globalAlpha = 0.5; g.lineWidth = 3; g.beginPath(); for (let a = 0; a < 9; a += 0.1) { const r = M * (1 - pull * 0.8) * (a / 9); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.restore(); }
        P.x = cx; P.y = cy - pull * 20; P.s = 0.6 + pull * 0.4; P.o = clamp01(t * 2); P.ry = t * t * 60; P.rx = 8; P.glow = 0.3 + pull;
        if (u > 0) { ring(g, cx, cy, u * 1500, 12 * (1 - clamp01(u)), '#d6f0ff', 1 - clamp01(u)); glowDot(g, cx, cy, 90 + u * 800, `rgba(124,139,255,${1 - clamp01(u)})`); P.ry = 0; P.s = 1 + u * 0.7; P.o = 1 - clamp01(u * 2.5); }
      } },
    nova: { title: 'SUPERNOVA', sub: 'PFTY SUPERNOVA PACK', BURST: 5.4, DUR: 7.3, col: '#ffb46a',
      init: () => ({ p: Array.from({ length: 520 }, () => ({ a: rnd(0, 6.283), r: rnd(0.4, 1.4), v: rnd(0.4, 1.2) })), shells: [0, 0.18, 0.4] }),
      frame(g, t, W, H, s, P) {
        g.fillStyle = 'rgba(3,2,10,.35)'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.44, M = Math.max(W, H) * 0.6, u = t - s.BURST, implode = clamp01(t / s.BURST);
        const Rs = Math.min(W, H) * (0.12 + Math.sin(t * 7) * 0.006 * implode) * (1 - easeIn(implode) * 0.85);
        if (u < 0) { s.p.forEach(q => { const r = q.r * M * (1 - easeIn(implode * q.v)), x = cx + Math.cos(q.a + t * 0.4) * r, y = cy + Math.sin(q.a + t * 0.4) * r * 0.8; g.fillStyle = `rgba(255,${180 + q.v * 60},${120 + q.v * 100},.9)`; g.fillRect(x, y, 2, 2); });
          glowDot(g, cx, cy, Rs * 3.2, 'rgba(255,170,80,.75)'); glowDot(g, cx, cy, Rs * 1.6, 'rgba(255,240,200,1)'); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(cx, cy, Math.max(2, Rs * 0.7), 0, 6.283); g.fill(); }
        else { s.shells.forEach((d, k) => { const uu = u - d; if (uu < 0) return; const r = uu * M * 1.4; glowDot(g, cx, cy, r, ['rgba(255,230,170,', 'rgba(79,180,255,', 'rgba(255,120,80,'][k] + (1 - clamp01(uu * 0.8)) + ')', 0.8); ring(g, cx, cy, r * 0.8, 6, ['#ffe0a0', '#4fb4ff', '#ff8a5a'][k], 1 - clamp01(uu)); });
          s.p.forEach(q => { const r = u * q.v * M * 1.6, x = cx + Math.cos(q.a) * r, y = cy + Math.sin(q.a) * r * 0.8; g.fillStyle = '#fff2d8'; g.globalAlpha = 1 - clamp01(u * 0.8); g.fillRect(x, y, 2.5, 2.5); }); g.globalAlpha = 1; }
        P.x = cx; P.y = H * 0.48; const app = ease((t - 2.4) / 2); P.s = lerp(0.3, 1, app); P.o = u < 0 ? app : 1 - clamp01(u * 2.5); P.ry = Math.sin(t * 1.4) * 18 + (1 - app) * 180; P.rx = 6; P.glow = implode;
        if (u > 0) P.s = 1 + u * 0.6;
      } },
  };

  /* ------------------------------------------------------------ the pack face */
  function packFace(def, sc) {
    return `<div class="pfp-face"><div class="pfp-foil"></div><div class="pfp-top">PLAYERS OF THE YEAR</div><div class="pfp-logo">PFTY</div><div class="pfp-bolt"></div>
      <div class="pfp-name">${esc(def.name.replace(/^PFTY /, '').toUpperCase())}</div><div class="pfp-sub">${def.pfty && def.pfty.chance >= 1 ? 'GUARANTEED' : Math.round(def.pfty.chance * 100) + '% PFTY'} · ${def.count} ITEMS</div></div><div class="pfp-back"></div>`;
  }

  /** Play the opening scene of a PFTY pack, then done(). */
  function packFX(def, done, best, html) { if (def.anim === 'any') { const K = Object.keys(SCENES); def = Object.assign({}, def, { anim: K[Math.random() * K.length | 0] }); } const sc = SCENES[def.anim] || SCENES.storm; quick(def, sc, { title: sc.title, sub: sc.sub, face: packFace(def, sc), best, html }, done); }
  /** v425 (JODIO): the PFTY opening, about 3 s with everything in it, whatever is inside: the scene runs fast, P F T Y slams in, the pack charges (sparks, speed lines, orbs, beats, shake),
   *  tears in two over a beam of light, the cards fly out in a fan and the best one flips over. With a PFTY inside the fan turns gold and the walkout follows. */
  const FB = 1.75, FE = 3.1;
  /** v428 (JODIO: "way more animation"): the extra layers. before(): a neon floor racing at you, a wheel of cards round the pack, comets, camera flashes, hexagons locking in. after(): broken glass, fireworks, light columns, footballs, ribbons. */
  function extras(W, H, COL, lite, hit) {
    const M = Math.min(W, H), cx = W / 2, cy = H * 0.46, n = (a, b) => lite ? a : b, mk = (k, f) => Array.from({ length: k }, f), c = () => COL[Math.random() * 4 | 0];
    const comets = mk(n(5, 12), () => ({ t: rnd(0, 1.5), y: rnd(-0.1, 0.8) * H, d: Math.random() < 0.5 ? 1 : -1, s: rnd(1.6, 2.8), k: rnd(0.1, 0.45), c: c() })), snaps = mk(n(14, 46), () => ({ x: rnd(0, W), y: rnd(0, H * 0.34), t: rnd(0, 3) })), glass = mk(n(16, 44), () => ({ a: rnd(0, 6.283), v: rnd(0.5, 1.9) * M, z: rnd(0.03, 0.11) * M, r: rnd(-8, 8), p: [rnd(0.5, 1), rnd(1.6, 2.6), rnd(3.6, 5)] })),
      fire = mk(hit ? 8 : 5, (_, i) => ({ t: 0.12 + i * 0.17, x: rnd(0.12, 0.88) * W, y: rnd(0.1, 0.5) * H, c: COL[i % 4], q: mk(n(16, 34), (_, j) => ({ a: j * 6.283 / n(16, 34) + rnd(-0.1, 0.1), v: rnd(0.6, 1) })) })), balls = mk(n(4, 9), (_, i) => ({ a: -1.57 + (i - 4) * 0.27 + rnd(-0.1, 0.1), v: rnd(1.1, 1.8), r: rnd(0.02, 0.042) * M, s: rnd(-9, 9) })), ribs = mk(n(8, 20), () => ({ x: rnd(0, W), y: rnd(-0.5, 0) * H, v: rnd(0.35, 0.7) * H, w: rnd(5, 11), p: rnd(0, 6), c: c() }));
    const ball = (g, x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = hit ? '#ffd84a' : '#fff'; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill(); g.fillStyle = '#12205e'; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(Math.cos(i * 1.2566) * r * 0.42, Math.sin(i * 1.2566) * r * 0.42); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.2566 + 0.63) * r * 0.9, Math.sin(i * 1.2566 + 0.63) * r * 0.9, r * 0.24, 0, 6.283); g.fill(); } g.restore(); };
    return {
      before(g, r, c) { g.save();
        const hz = H * 0.66; g.globalAlpha = 0.5 * Math.min(1, r * 4); g.strokeStyle = COL[0]; g.lineWidth = 1.5; g.beginPath(); for (let i = -9; i <= 9; i++) { g.moveTo(cx + i * W * 0.018, hz); g.lineTo(cx + i * W * 0.2, H); } for (let i = 0; i < 9; i++) { const w = ((i + r * (3 + c * 9)) % 9) / 9, y = hz + (H - hz) * w * w; g.moveTo(0, y); g.lineTo(W, y); } g.stroke();      // the floor
        snaps.forEach(q => { const w = 1 - Math.abs(r - q.t) * 14; if (w > 0) glowDot(g, q.x, q.y, 26, '#ffffff', w); });
        g.globalCompositeOperation = 'lighter'; comets.forEach(q => { const w = (r - q.t) * q.s; if (w <= 0 || w >= 1) return; const x = q.d > 0 ? w * W * 1.3 - W * 0.15 : W * 1.15 - w * W * 1.3, y = q.y + w * H * q.k, L = W * 0.22 * q.d, gr = g.createLinearGradient(x, y, x - L, y - H * q.k * 0.17); gr.addColorStop(0, '#fff'); gr.addColorStop(0.2, q.c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.strokeStyle = gr; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - L, y - H * q.k * 0.17); g.stroke(); glowDot(g, x, y, 16, q.c, 1); });
        for (let i = 0; i < 3; i++) { const w = clamp01((r - 0.25 - i * 0.4) / 0.3); if (w <= 0) continue; const R = M * (0.9 - 0.5 * easeIn(w) + i * 0.06), a = (1 - w) * 2 + r * (i % 2 ? -0.8 : 0.8); g.globalAlpha = 0.75 * w; g.strokeStyle = COL[i + 1]; g.lineWidth = 3; g.setLineDash([R * 0.5, R * 0.18]); g.beginPath(); for (let j = 0; j <= 6; j++) g.lineTo(cx + Math.cos(a + j * 1.0472) * R, cy + Math.sin(a + j * 1.0472) * R); g.stroke(); g.setLineDash([]); }      // hexagons lock round it
        g.globalCompositeOperation = 'source-over'; const L = []; for (let i = 0; i < 10; i++) { const a = i * 0.6283 + r * (1.5 + c * 7); L.push([Math.sin(a), a, i]); } L.sort((a, b) => a[0] - b[0]).forEach(([z, a, i]) => { const R = M * 0.52 * (1 - 0.75 * Math.pow(c, 4)) * Math.min(1, r * 3), k = 0.7 + 0.3 * z, w = M * 0.085 * k * Math.max(0.12, Math.abs(z)), h = M * 0.125 * k, x = cx + Math.cos(a) * R, y = cy + z * R * 0.28; g.globalAlpha = 0.35 + 0.45 * (z + 1) / 2; g.fillStyle = '#0d1c66'; g.fillRect(x - w / 2, y - h / 2, w, h); g.strokeStyle = COL[i % 4]; g.lineWidth = 2; g.strokeRect(x - w / 2, y - h / 2, w, h); });      // the wheel of cards falls into the pack
        g.restore(); },
      after(g, u) { g.save(); const fade = 1 - clamp01((u - 1.25) / 0.45);
        g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const x = W * (i + 0.5) / 7, w = ease((u - 0.1 - Math.abs(i - 3) * 0.05) / 0.3); if (w <= 0) continue; const gr = g.createLinearGradient(0, H, 0, H - H * w); gr.addColorStop(0, COL[i % 4]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.28 * fade; g.fillStyle = gr; g.fillRect(x - W * 0.022, H - H * w, W * 0.044, H * w); }
        fire.forEach(f => { const w = (u - f.t) / 0.85; if (w <= 0 || w >= 1) return; const R = M * 0.3 * (1 - Math.pow(1 - w, 3)); if (w < 0.15) glowDot(g, f.x, f.y, M * 0.16, '#fff', 1 - w * 6); g.fillStyle = f.c; f.q.forEach(q => { for (let j = 0; j < 3; j++) { const d = R * q.v * (1 - j * 0.09); g.globalAlpha = (1 - w) * (1 - j * 0.3); const z = 4 - j; g.fillRect(f.x + Math.cos(q.a) * d - z / 2, f.y + Math.sin(q.a) * d + w * w * M * 0.09 - z / 2, z, z); } }); });
        g.globalCompositeOperation = 'source-over'; glass.forEach(q => { const w = clamp01(u / 0.9); if (w >= 1) return; const d = q.v * (1 - Math.pow(1 - w, 2)); g.save(); g.translate(cx + Math.cos(q.a) * d, cy + Math.sin(q.a) * d + u * u * H * 0.35); g.rotate(q.r * u); g.scale(Math.cos(q.r * u * 1.3), 1); g.globalAlpha = 0.6 * (1 - w); g.fillStyle = '#bfe6ff'; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); q.p.forEach((a, i) => g.lineTo(Math.cos(a) * q.z * (1 - i * 0.2), Math.sin(a) * q.z)); g.closePath(); g.fill(); g.stroke(); g.restore(); });
        g.globalAlpha = fade; balls.forEach(q => { const w = u - 0.05; if (w > 0) ball(g, cx + Math.cos(q.a) * q.v * W * 0.62 * w, cy + Math.sin(q.a) * q.v * H * 0.75 * w + w * w * H * 0.75, q.r, q.s * w); });
        ribs.forEach(q => { const y = q.y + (u - 0.25) * q.v * 1.6; if (u < 0.25 || y > H) return; g.fillStyle = q.c; for (let j = 0; j < 7; j++) g.fillRect(q.x + Math.sin(q.p + u * 6 + j * 0.6) * 9, y + j * 5, q.w * Math.abs(Math.cos(q.p + u * 5 + j * 0.4)) + 1, 5); });
        g.restore(); } };
  }
  function quick(def, sc, o, done) {
    const hit = !!(o.best && o.best.promo === 'pfty'), N = Math.max(3, Math.min(7, def.count || 5)), mid = (N - 1) / 2, el = document.createElement('div');
    el.className = 'pfo pff pfo-' + (def.anim || 'storm') + (hit ? ' hit' : '');
    el.innerHTML = `<canvas></canvas><div class="pff-l">${'PFTY'.split('').map((c, i) => `<b style="--i:${i}">${c}</b>`).join('')}</div><div class="pfo-cap"><b>${esc(o.title)}</b><i>${esc(o.sub)}</i></div><div class="pff-beam"></div>
      ${Array.from({ length: N }, (_, i) => `<div class="pff-c"><div class="pff-bk">PFTY</div>${i === Math.round(mid) && !hit && o.html ? `<div class="pff-fr">${o.html}</div>` : ''}</div>`).join('')}
      <div class="pfo-pk"><div class="pfp${sc.pixel ? ' px' : ''}" style="--pc:${sc.col}">${o.face}</div></div><div class="pfo-pk pff-h t"><div class="pfp" style="--pc:${sc.col}">${o.face}</div></div><div class="pfo-pk pff-h b"><div class="pfp" style="--pc:${sc.col}">${o.face}</div></div>
      <div class="pff-w">${hit ? 'A PLAYER OF THE YEAR IS INSIDE!' : 'WHO IS INSIDE?'}</div><div class="pfo-flash"></div><div class="pfo-skip">tap to skip</div>`;
    document.body.appendChild(el);
    const lite = !!window.RUT_LITE, cv = el.querySelector('canvas'), g = cv.getContext('2d'), dpr = lite ? 1 : Math.min(devicePixelRatio || 1, 1.5), W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    const pk = el.querySelector('.pfo-pk'), pfp = pk.firstElementChild, [ht, hb] = el.querySelectorAll('.pff-h'), flash = el.querySelector('.pfo-flash'), cap = el.querySelector('.pfo-cap'), beam = el.querySelector('.pff-beam'), word = el.querySelector('.pff-w'), cards = [...el.querySelectorAll('.pff-c')];
    const s = sc.init(W, H), M = Math.min(W, H), cx = W / 2, cy = H * 0.46, COL = hit ? ['#ffd84a', '#fff6d0', '#ff9a3c', '#4fb4ff'] : [sc.col, '#ffffff', '#4fb4ff', '#ffd84a']; s.BURST = sc.BURST; s.col = sc.col;
    const inn = Array.from({ length: lite ? 60 : 140 }, () => ({ a: rnd(0, 6.283), d: rnd(0.35, 1), o: Math.random(), v: rnd(0.8, 1.8), c: COL[Math.random() * 4 | 0] })), out = Array.from({ length: lite ? 90 : 240 }, () => ({ a: rnd(0, 6.283), v: rnd(0.2, 1.3) * M, z: rnd(3, 9), sp: rnd(-9, 9), c: COL[Math.random() * 4 | 0] }));
    const X = extras(W, H, COL, lite, hit);
    const BEAT = [0.35, 0.75, 1.1, 1.35, 1.55]; let r = reduce() ? FB : 0, last = performance.now(), raf = 0, ended = false;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); el.remove(); done(); };
    el.addEventListener('click', () => { if (r < FB) r = FB; else end(); });
    const loop = () => {
      if (ended) return; raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) r += dt;
      const u = r - FB, c = clamp01(r / FB), k = sc.BURST / FB, t = u < 0 ? r * k : sc.BURST + u, P = { x: cx, y: cy, s: 1, rx: 0, ry: 0, rz: 0, o: 1, glow: 0.3, pixel: 1 };
      try { sc.frame(g, t, W, H, s, P, u < 0 ? dt * Math.min(k, 2) : dt); } catch (e) { if (window.console) console.warn('PFTY scene', e); end(); return; }
      const beat = BEAT.reduce((a, b) => (r >= b ? Math.max(a, 1 - (r - b) * 6) : a), 0);
      if (u < 0) {
        X.before(g, r, c); g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < (lite ? 24 : 54); i++) { const a = i * 2.399 + Math.floor(r * 18), q = (i * 0.37 + r * 2.4) % 1, r0 = M * (0.35 + q * 0.7); g.strokeStyle = COL[i % 4]; g.globalAlpha = c * c * 0.5 * (1 - q); g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * (r0 + M * 0.3 * c), cy + Math.sin(a) * (r0 + M * 0.3 * c)); g.stroke(); }      // speed lines
        inn.forEach(q => { const w = (r * q.v + q.o) % 1, d = q.d * (1 - w) * (1 - w) * M * 0.8, a = q.a + w * 3.2; g.fillStyle = q.c; g.globalAlpha = Math.min(1, w * 3) * (0.35 + c * 0.65); g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + w * 3, 2 + w * 3); });      // sparks pulled in
        for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const a = r * (5 + c * 9) + i * 1.571 - j * 0.09; glowDot(g, cx + Math.cos(a) * M * 0.27, cy + Math.sin(a) * M * 0.27 * (0.45 + 0.4 * Math.sin(i)), M * 0.045 * (1 - j / 8), COL[i], (1 - j / 7) * c); }      // orbs with tails
        BEAT.forEach((b, i) => { const w = (r - b) * 2.6; if (w > 0 && w < 1) ring(g, cx, cy, M * (0.12 + w * 0.7), 6 * (1 - w), COL[i % 4], 1 - w); }); g.restore();
        if (!lite || beat > 0.6) if (beat > 0.35) lightning(g, cx + rnd(-W, W) * 0.6, -10, cx + rnd(-60, 60), cy, 2 + c * 2, '#fff', COL[0], 1);
        const sh = c * c * 9; P.x = lerp(P.x, cx, c) + rnd(-sh, sh); P.y = lerp(P.y, cy, c) + rnd(-sh, sh); P.rz = (P.rz || 0) + rnd(-1, 1) * c * 4; P.s = P.s * (1 + beat * 0.16) * (1 + easeIn((r - FB + 0.35) / 0.35) * 0.25 * (r > FB - 0.35 ? 1 : 0)); P.glow = Math.max(P.glow, c + beat);
      } else {
        g.save(); const w = clamp01(u / 1.1); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + u * 0.7; g.globalAlpha = (1 - w) * 0.5; g.fillStyle = COL[i % 4]; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); g.lineTo(cx + Math.cos(a + 0.12) * W, cy + Math.sin(a + 0.12) * W); g.fill(); }      // god rays
        out.forEach(q => { const d = q.v * (1 - Math.pow(1 - clamp01(u / 1.2), 3)) * 1.3; g.save(); g.translate(cx + Math.cos(q.a) * d, cy + Math.sin(q.a) * d + u * u * H * 0.22); g.rotate(q.sp * u); g.globalAlpha = 1 - clamp01((u - 0.5) / 0.8); g.fillStyle = q.c; g.fillRect(-q.z / 2, -q.z / 2, q.z, q.z * 0.6); g.restore(); }); g.restore();      // confetti
        for (let i = 0; i < 3; i++) { const w2 = (u - i * 0.12) * 1.5; if (w2 > 0 && w2 < 1) ring(g, cx, cy, w2 * M * 1.1, 14 * (1 - w2), COL[i], 1 - w2); }
        if (hit && u < 0.8) lightning(g, cx + rnd(-W, W) * 0.5, -10, cx + rnd(-90, 90), cy, 4, '#fff', '#ffd84a', 2);
        X.after(g, u); P.o = 0;
      }
      const T = (x, y, z, rx, ry, rz) => `translate(${x}px, ${y}px) translate(-50%,-50%) scale(${z}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
      pk.style.transform = T(P.x, P.y, P.s, P.rx, P.ry, P.rz || 0); pk.style.opacity = P.o; pfp.style.setProperty('--glow', P.glow);
      const h = ease(u / 0.55); [ht, hb].forEach((q, i) => { const d = i ? 1 : -1; q.style.opacity = u < 0 ? 0 : 1 - clamp01((u - 0.12) * 2.6); q.style.transform = T(cx + d * h * M * 0.22, cy + d * h * M * 0.5, 1.25 + h * 0.2, d * h * 50, h * 90, d * h * 38); });
      beam.style.opacity = u < -0.3 ? 0 : u < 0 ? (u + 0.3) * 3 : 1 - clamp01(u / 0.6); beam.style.transform = `translate(-50%,-50%) scale(${u < 0 ? 0.2 + (u + 0.3) * 2 : 1 + u * 4}, ${u < 0 ? 0.4 : 1 + u * 7})`;
      cards.forEach((q, i) => { const w = ease((u - 0.05 - Math.abs(i - mid) * 0.045) / 0.6), b = i === Math.round(mid), f = b ? ease((u - 0.42) / 0.35) : 0, gone = clamp01((u - 1.02) * 5); q.style.opacity = u > 0.05 ? (w > 0 ? 1 : 0) * (1 - gone * (hit ? 1 : 0.6)) : 0; q.style.zIndex = b ? 9 : 5 - Math.abs(Math.round(i - mid)); const sp = Math.min(W / (N + 1), M * 0.17) * 1.05; q.style.transform = T(cx + (i - mid) * sp * w, cy + Math.abs(i - mid) ** 2 * M * 0.018 * w - (b ? f * M * 0.03 : 0) + (1 - w) * M * 0.1, (0.25 + 0.75 * w) * (b ? 1 + f * 0.5 : 1), 0, (1 - w) * 540 + (b && q.children[1] ? f * 180 : 0), (i - mid) * 8 * w); });
      word.style.opacity = u > 0.5 ? 1 : 0; word.style.transform = `scale(${1 + (1 - ease((u - 0.5) / 0.22)) * 1.8})`;
      const q = u < 0 ? c * c * 5 + beat * 7 : Math.max(0, 1 - u * 2.4) * 22; cv.style.transform = `scale(1.05) translate(${rnd(-q, q)}px, ${rnd(-q, q)}px)`;
      cap.style.opacity = clamp01(r * 5) * (1 - clamp01((u + 0.3) * 5)); flash.style.opacity = u >= 0 ? Math.max(0, 1 - u * 3.4) : beat * 0.12;
      if (r >= FE) end();
    };
    loop();
  }

  /** Any scene with any pack face (v416: js/packscenes.js plays every other pack through this). o: {title, sub, face, best} */
  function play(def, sc, o, done) {
    const el = document.createElement('div');
    el.className = 'pfo pfo-' + (def.anim || 'storm');
    el.innerHTML = `<canvas></canvas><div class="pfo-cap"><b>${esc(o.title)}</b><i>${esc(o.sub)}</i></div><div class="pfo-pk"><div class="pfp${sc.pixel ? ' px' : ''}" style="--pc:${sc.col}">${o.face}</div></div><div class="pfo-flash"></div><div class="pfo-skip">click to skip</div>`;
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), dpr = window.RUT_LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    let W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    const pk = el.querySelector('.pfo-pk'), pfp = el.querySelector('.pfp'), flash = el.querySelector('.pfo-flash'), cap = el.querySelector('.pfo-cap');
    const s = sc.init(W, H); s.BURST = sc.BURST; s.col = sc.col;
    let t = reduce() ? sc.BURST : 0, last = performance.now(), raf = 0, ended = false;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); el.remove(); done(); };
    el.addEventListener('click', () => { if (t < sc.BURST) t = sc.BURST; else end(); });
    const loop = () => {
      if (ended) return; raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) t += dt;
      const P = { x: W / 2, y: H / 2, s: 1, rx: 0, ry: 0, rz: 0, o: 1, glow: 0.3, pixel: 1 };
      try { sc.frame(g, t, W, H, s, P, dt, o.best); } catch (e) { if (window.console) console.warn('PFTY scene', e); end(); return; }
      pk.style.transform = `translate(${P.x}px, ${P.y}px) translate(-50%,-50%) scale(${P.s}) rotateX(${P.rx}deg) rotateY(${P.ry}deg) rotateZ(${P.rz || 0}deg)`;
      pk.style.opacity = P.o; pfp.style.setProperty('--glow', P.glow); pfp.style.filter = P.pixel > 1 ? `blur(${P.pixel / 6}px) contrast(1.4)` : '';
      cap.style.opacity = clamp01(t * 1.5) * (1 - clamp01((t - sc.BURST + 0.6) * 2));
      flash.style.opacity = t >= sc.BURST ? Math.max(0, 1 - (t - sc.BURST) * 1.6) : 0;
      if (t >= sc.DUR) end();
    };
    loop();
  }

  /* ------------------------------------------------------------ PFTY walkout */
  /** res.best is the PFTY card. cardHTML is main.js's card drawer. done() opens the pack contents. */
  function walkout(res, cardHTML, done) {
    const c = res.best, el = document.createElement('div'); el.className = 'pfo pfo-wo';
    const club = (c.club || '').toUpperCase(), clues = [['NATION', c.nation || ''], ['POSITION', c.position], ['CLUB', club]];
    el.innerHTML = `<canvas></canvas><div class="pfw-title">PLAYERS OF THE YEAR</div><div class="pfw-clue"><i></i><b></b></div>
      <div class="pfw-stage"><div class="pfw-spin">${cardHTML(c, { tag: c.pftyCeleb || '' })}</div></div><div class="pfw-name"></div><div class="pfo-flash"></div><div class="pfo-skip">click to continue</div>`;
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), W = innerWidth, H = innerHeight, dpr = window.RUT_LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5); cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    const clue = el.querySelector('.pfw-clue'), stage = el.querySelector('.pfw-stage'), spin = el.querySelector('.pfw-spin'), name = el.querySelector('.pfw-name'), flash = el.querySelector('.pfo-flash');
    const REV = 1.8, conf = Array.from({ length: window.RUT_LITE ? 80 : 200 }, () => ({ a: rnd(0, 6.283), v: rnd(0.2, 1.2), z: rnd(3, 9), sp: rnd(-8, 8), c: ['#ffd84a', '#fff', '#4fb4ff', '#7cc8ff'][Math.random() * 4 | 0] })); let t = reduce() ? REV : 0, last = performance.now(), raf = 0, ended = false, strikes = [], next = 0.3, ci = -1;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); el.remove(); done(); };
    el.addEventListener('click', () => { if (t < REV) t = REV; else end(); });
    const loop = () => {
      if (ended) return; raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) t += dt;
      g.fillStyle = 'rgba(1,4,16,.4)'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.47;
      for (let i = 0; i < 4; i++) ring(g, cx, cy, ((t * 160 + i * 120) % 520), 2, '#4fb4ff', 0.25);
      if (t > next) { next = t + rnd(0.18, 0.5); strikes.push({ t, a: rnd(0, 6.283) }); }
      strikes = strikes.filter(k => t - k.t < 0.16); strikes.forEach(k => lightning(g, cx + Math.cos(k.a) * W, cy + Math.sin(k.a) * H, cx + Math.cos(k.a) * 140, cy + Math.sin(k.a) * 180, 2, '#f0f9ff', '#4fb4ff', 1));
      const bt = t < REV ? 1 - (t % 0.6) * 4 : 1 - (t - REV) * 2.5, sk = Math.max(0, bt) * (t < REV ? 9 : 22); cv.style.transform = `scale(1.05) translate(${rnd(-sk, sk)}px, ${rnd(-sk, sk)}px)`; if (bt > 0) ring(g, cx, cy, (1 - bt) * Math.min(W, H) * 0.8, 10 * bt, '#ffd84a', bt);
      g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + t * 0.5; g.globalAlpha = t < REV ? 0.05 : 0.11; g.fillStyle = i % 2 ? '#4fb4ff' : '#ffd84a'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); g.lineTo(cx + Math.cos(a + 0.16) * W, cy + Math.sin(a + 0.16) * W); g.fill(); } g.restore();
      if (t > REV && t < REV + 2.4) { const v = t - REV; conf.forEach(q => { const d = q.v * Math.min(W, H) * ease(v / 1.3); g.save(); g.translate(cx + Math.cos(q.a) * d, cy + Math.sin(q.a) * d + v * v * H * 0.1); g.rotate(q.sp * v); g.globalAlpha = 1 - clamp01((v - 1.2) / 1.2); g.fillStyle = q.c; g.fillRect(-q.z / 2, -q.z / 2, q.z, q.z * 0.6); g.restore(); }); }
      const k = Math.min(2, Math.floor(t / 0.6)); if (t < REV && k !== ci) { ci = k; clue.querySelector('i').textContent = clues[k][0]; clue.querySelector('b').textContent = clues[k][1]; clue.classList.remove('on'); void clue.offsetWidth; clue.classList.add('on'); }
      if (t >= REV) { clue.style.opacity = 0; const u = t - REV; stage.classList.add('on'); spin.style.transform = `rotateY(${(1 - ease(u / 0.9)) * 1080}deg) scale(${lerp(3.2, 1, ease(u / 0.55))})`; flash.style.opacity = Math.max(0, 1 - u * 2.2);
        if (u > 0.7) { name.textContent = c.name.toUpperCase() + ' · ' + c.rating; name.classList.add('on'); }
        if (u < 1) for (let q = 0; q < 2; q++) lightning(g, cx + rnd(-W / 2, W / 2), -10, cx + rnd(-80, 80), cy, 3, '#ffffff', '#7cc8ff', 3); }
    };
    loop();
  }

  /* ================= v429 (JODIO): the cards one by one, lowest to highest =================
   * Every card has its own way in, its own turn and its own burst, and none repeats inside a pack. A Players of the Year card gets the special scene of that player:
   * SPECIAL[id] = [scene, way in, colour, colour, colour, line]. Tap = next card, SKIP = all of them. */
  const SPECIAL = {
    p043: ['wind', 'dash', '#2f6bff', '#ffffff', '#ff4d5e', 'TOO FAST TO CATCH'], p105: ['rocket', 'slam', '#ff3b3b', '#ffffff', '#ffd84a', 'GOAL MACHINE'], p108: ['magic', 'spiral', '#ff5a6e', '#ffd9f0', '#7c5cff', 'LEFT FOOT MAGIC'], p046: ['wings', 'rise', '#ffffff', '#ffd84a', '#8fb4ff', 'ARMS WIDE OPEN'], p131: ['pass', 'flip', '#4fb4ff', '#ffffff', '#ff4d6a', 'THE METRONOME'],
    p138: ['wave', 'float', '#2ad4ff', '#ffffff', '#1846c9', 'SMOOTH CONTROL'], p008: ['save', 'drop', '#5fe39a', '#ffffff', '#2f8cff', 'THE GIANT IN GOAL'], p137: ['wall', 'slam', '#ffd84a', '#ffffff', '#2f6bff', 'NOTHING GETS PAST'], p016: ['quake', 'drop', '#ff4242', '#ffffff', '#ffb020', 'ROCK AT THE BACK'], p135: ['wind', 'swing', '#ff4d6a', '#ffffff', '#3ad6a0', 'UP AND DOWN ALL DAY'],
    p130: ['rocket', 'dash', '#3ad66a', '#ffffff', '#ff4242', 'RIGHT SIDE ROCKET'], p274: ['bolt', 'jump', '#ffd84a', '#ffffff', '#2f6bff', 'JUMP, TURN, LAND'], p273: ['magic', 'rise', '#ff9ad6', '#ffffff', '#6fd0ff', 'MAGIC AT HIS FEET'], p047: ['save', 'spiral', '#ffe45c', '#ffffff', '#8a5cff', 'ALL ARMS AND LEGS'], p053: ['shield', 'flip', '#ff4242', '#ffffff', '#3a66ff', 'CLOSED DOOR'],
    p005: ['save', 'swing', '#ff5a5a', '#ffe45c', '#3ad66a', 'CALM AND SAFE'], p004: ['shield', 'rise', '#ff8a2a', '#ffffff', '#ff4242', 'THE COMMANDER'], p011: ['ice', 'float', '#7cdcff', '#ffffff', '#ff4242', 'COOL AS ICE'], p015: ['wall', 'drop', '#6fd0ff', '#ffffff', '#1846c9', 'THE LAST LINE'], p084: ['curl', 'swing', '#2f6bff', '#ffffff', '#101a4a', 'WHIPPED FROM THE LEFT'],
    p117: ['wind', 'jump', '#ff4242', '#ffffff', '#ffb020', 'FULL SPEED AHEAD'], p113: ['curl', 'spiral', '#ff4d4d', '#ffe45c', '#ffffff', 'BENT INTO THE CORNER'], p056: ['shield', 'dash', '#c0305a', '#ffd84a', '#2f4bff', 'LOCKED DOWN'], p057: ['pass', 'swing', '#ffffff', '#ffd84a', '#7c9cff', 'FIFTY METRES, ON THE SPOT'], p160: ['quake', 'jump', '#2f6bff', '#ffffff', '#ffd84a', 'POWER DOWN THE RIGHT'],
    p003: ['pass', 'rise', '#6fd0ff', '#ffffff', '#ffd84a', 'RUNS THE WHOLE GAME'], p107: ['robot', 'flip', '#ff4242', '#ffffff', '#5fe39a', 'PERFECT TIMING'], p017: ['bolt', 'dash', '#2f6bff', '#ffe45c', '#ffffff', 'WINS IT EVERY TIME'], p049: ['magic', 'float', '#ffd84a', '#ffffff', '#c0305a', 'SEES IT FIRST'], p010: ['fire', 'slam', '#ff4a2a', '#ffd84a', '#ffffff', 'ENGINE ON FIRE'],
    p134: ['bolt', 'spiral', '#ff4d6a', '#ffffff', '#4fb4ff', 'EVERYWHERE AT ONCE'], p018: ['curl', 'rise', '#ff3b3b', '#ffe45c', '#ffffff', 'THE FINAL BALL'], p012: ['ice', 'drop', '#5aa8ff', '#ffffff', '#bfe6ff', 'ICE COLD'], p106: ['party', 'spiral', '#ff4242', '#ffffff', '#ffd84a', 'DANCES PAST YOU'], p044: ['party', 'dash', '#ffe45c', '#3ad66a', '#ffffff', 'DANCE TIME'],
    p132: ['fire', 'swing', '#ff6a2a', '#ffffff', '#ff2a5a', 'CHAOS ON THE LEFT'], p048: ['fire', 'jump', '#ffd84a', '#ff4a2a', '#c0305a', 'NEVER STOPS RUNNING'], p002: ['curl', 'dash', '#ff4242', '#ffffff', '#5fe39a', 'CUT IN, CURL IT'], p045: ['wings', 'spiral', '#ffd84a', '#c0305a', '#4f6bff', 'BORN TO SHINE'], p129: ['bolt', 'flip', '#ff4d6a', '#4fb4ff', '#ffffff', 'BOTH FEET, NO WARNING'],
    p001: ['robot', 'slam', '#7cdcff', '#ffffff', '#ff4242', 'TARGET LOCKED'], p052: ['rocket', 'jump', '#ffd84a', '#ffffff', '#c0305a', 'ONE TOUCH, GOAL'], p075: ['quake', 'swing', '#2f8cff', '#ffffff', '#ffd84a', 'THE BULL CHARGES'],
  };
  const hx = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  /** The special scenes. u = seconds since the scene began, v = seconds since the card turned (negative before). */
  const FX = {
    bolt(g, q, u, v) { const k = v < 0 ? 0.3 : v < 1 ? 1 : 0.35; for (let i = 0; i < 3; i++) if (Math.random() < k) { const a = Math.random() * 6.283; lightning(g, q.x + Math.cos(a) * q.M, q.y + Math.sin(a) * q.M, q.x + Math.cos(a) * q.M * 0.2, q.y + Math.sin(a) * q.M * 0.26, 3, '#fff', q.C[i], 2); } for (let i = 0; i < 3; i++) ring(g, q.x, q.y, ((u * 0.9 + i / 3) % 1) * q.M * 0.8, 3, q.C[i], 0.5 * (1 - (u * 0.9 + i / 3) % 1)); },
    fire(g, q, u, v) { g.globalCompositeOperation = 'lighter'; const n = q.n(60, 150), k = v < 0 ? 0.55 : 1; for (let i = 0; i < n; i++) { const p = (u * (0.7 + hx(i)) + hx(i + 50)) % 1, x = q.x + (hx(i + 9) - 0.5) * q.M * 1.1 * k + Math.sin(u * 5 + i) * 10, y = q.y + q.M * 0.48 - p * q.M * (0.6 + 0.6 * hx(i + 3)) * k; glowDot(g, x, y, q.M * 0.07 * (1 - p) + 3, q.C[p < 0.3 ? 1 : 0], (1 - p) * 0.75); } },
    ice(g, q, u, v) { const e = ease(v < 0 ? u * 0.4 : 0.55 + v), n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hx(i) * 0.2, L = q.M * (0.3 + 0.38 * hx(i + 4)) * e, w = 0.07 + 0.05 * hx(i + 7); g.globalAlpha = 0.55; g.fillStyle = q.C[i % 2 ? 0 : 2]; g.beginPath(); g.moveTo(q.x + Math.cos(a - w) * q.M * 0.12, q.y + Math.sin(a - w) * q.M * 0.12); g.lineTo(q.x + Math.cos(a) * L, q.y + Math.sin(a) * L); g.lineTo(q.x + Math.cos(a + w) * q.M * 0.12, q.y + Math.sin(a + w) * q.M * 0.12); g.fill(); g.globalAlpha = 0.9; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); } g.fillStyle = '#fff'; for (let i = 0; i < q.n(40, 110); i++) { const y = ((hx(i) + u * (0.12 + 0.2 * hx(i + 2))) % 1) * q.H, z = 2 + hx(i + 5) * 4; g.globalAlpha = 0.8; g.fillRect(hx(i + 8) * q.W + Math.sin(u * 2 + i) * 16, y, z, z); } },
    wind(g, q, u, v) { const f = v < 0 ? 1 : 1.8; for (let i = 0; i < q.n(40, 100); i++) { const s = 0.8 + 2.2 * hx(i), p = (u * s * f + hx(i + 3)) % 1.3, x = q.W * (1.15 - p), L = q.W * 0.06 * s * f, y = hx(i + 6) * q.H; g.globalAlpha = 0.65; g.fillStyle = q.C[i % 3]; g.fillRect(x, y, L, 1.5 + 2.5 * hx(i + 1)); } g.globalAlpha = 1; for (let i = 1; i < 6; i++) { g.globalAlpha = 0.22 * (1 - i / 6) * (v < 0 ? 0.5 : 1); g.fillStyle = q.C[0]; const w = q.M * 0.3, h = w * 1.45; g.fillRect(q.x - w / 2 + i * q.M * 0.09, q.y - h / 2, w, h); } },
    magic(g, q, u, v) { g.globalCompositeOperation = 'lighter'; const n = q.n(50, 130), e = v < 0 ? 1.25 - Math.min(0.9, u * 0.7) : 0.35 + ease(v) * 0.75; for (let i = 0; i < n; i++) { const p = i / n, a = p * 18 + u * 2.6, d = q.M * (0.08 + p * 0.62) * e, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d * 0.9, z = 2 + 5 * Math.abs(Math.sin(u * 6 + i)); g.globalAlpha = 0.9; g.fillStyle = q.C[i % 3]; g.fillRect(x - z / 2, y - 1, z, 2); g.fillRect(x - 1, y - z / 2, 2, z); } for (let i = 0; i < 3; i++) { const a = u * 2 + i * 2.094; glowDot(g, q.x + Math.cos(a) * q.M * 0.4, q.y + Math.sin(a * 1.3) * q.M * 0.36, q.M * 0.08, q.C[i], 0.9); } },
    curl(g, q, u, v) { const nx = q.W * 0.5 - q.M * 0.46, ny = q.y - q.M * 0.4, nw = q.M * 0.92, nh = q.M * 0.34, hit = v > 0 ? Math.max(0, 1 - v * 1.6) : 0; g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 16; i++) { const x = nx + nw * i / 16; g.moveTo(x, ny); g.quadraticCurveTo(x + (nx + nw * 0.8 - x) * 0.25 * hit, ny + nh * 0.5, x, ny + nh); } for (let i = 0; i <= 7; i++) { g.moveTo(nx, ny + nh * i / 7); g.lineTo(nx + nw, ny + nh * i / 7); } g.stroke(); g.globalAlpha = 1; g.lineWidth = 5; g.strokeRect(nx, ny, nw, nh);
      const T = Math.min(1, u / q.R), P = w => [q.W * 0.04 + (nx + nw * 0.84 - q.W * 0.04) * w, q.H * 0.95 + (ny + nh * 0.3 - q.H * 0.95) * w - Math.sin(w * 3.14) * q.H * 0.16 + Math.sin(w * 3.14) * q.H * 0.1 * w]; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const w = T - i * 0.014; if (w > 0) { const [x, y] = P(w); glowDot(g, x, y, q.M * 0.045 * (1 - i / 30), q.C[i % 3], 1 - i / 26); } } g.globalCompositeOperation = 'source-over'; const [x, y] = P(T); foot(g, x, y + (v > 0 ? Math.min(nh * 0.6, v * v * q.H * 0.5) : 0), q.M * 0.04, u * 14, '#fff'); if (v > 0 && v < 0.6) ring(g, x, y, v * q.M, 8 * (1 - v / 0.6), q.C[1], 1 - v / 0.6); },
    wall(g, q, u, v) { const bw = q.M * 0.16, bh = q.M * 0.075; for (let r = 0; r < 11; r++) for (let c = -5; c <= 5; c++) { const i = r * 11 + c + 5, w = ease((u - 0.02 * r - 0.01 * hx(i) * 10) / 0.4), x = q.x + (c + (r % 2 ? 0.5 : 0)) * bw, y = q.y + q.M * 0.42 - r * bh, d = (1 - w) * q.H * (hx(i) > 0.5 ? 1 : -1), pu = v > 0 ? Math.max(0, 1 - Math.abs(v * 1.6 - Math.hypot(x - q.x, y - q.y) / q.M) * 5) : 0; g.globalAlpha = 0.5 * w + pu * 0.5; g.fillStyle = pu > 0.3 ? q.C[0] : i % 3 ? '#1a2a7a' : '#223596'; g.fillRect(x - bw / 2 + 1.5, y + d - bh / 2 + 1.5, bw - 3, bh - 3); } },
    save(g, q, u, v) { for (let i = 0; i < 7; i++) { const T = 0.25 + i * 0.2, w = (u - T) / 0.32, a = hx(i + 2) * 6.283, bx = q.x + Math.cos(a) * q.M * 0.27, by = q.y + Math.sin(a) * q.M * 0.33; if (w < 0) continue; if (w < 1) foot(g, bx + Math.cos(a) * q.M * (1 - w), by + Math.sin(a) * q.M * (1 - w), q.M * 0.045, u * 12, '#fff'); else { const z = w - 1, b = a + 0.9; if (z < 1.6) { ring(g, bx, by, z * q.M * 0.22, 7 * (1 - z / 1.6), q.C[i % 3], 1 - z / 1.6); foot(g, bx + Math.cos(b) * q.M * z * 0.8, by + Math.sin(b) * q.M * z * 0.8 + z * z * q.M * 0.2, q.M * 0.045, u * 16, '#fff'); } } } g.globalAlpha = 0.35; g.strokeStyle = q.C[0]; g.lineWidth = 4; g.beginPath(); g.ellipse(q.x, q.y, q.M * 0.31, q.M * 0.38, 0, 0, 6.283); g.stroke(); },
    pass(g, q, u, v) { const n = 9, N = Array.from({ length: n }, (_, i) => [q.x + Math.cos(i * 2.4) * q.M * (0.36 + 0.24 * hx(i)), q.y + Math.sin(i * 2.4) * q.M * (0.32 + 0.12 * hx(i + 3))]), sp = v < 0 ? 5 : 8, k = u * sp, a = Math.floor(k), w = k - a; for (let j = 0; j < 8; j++) { const s = N[(a - j + n * 99) % n], e = N[(a - j + 1 + n * 99) % n]; if (a - j < 0) break; g.globalAlpha = 1 - j / 8; g.strokeStyle = q.C[j % 3]; g.lineWidth = 4 - j * 0.4; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(j ? e[0] : s[0] + (e[0] - s[0]) * w, j ? e[1] : s[1] + (e[1] - s[1]) * w); g.stroke(); } N.forEach((p, i) => { g.globalAlpha = 1; const on = i === a % n; g.fillStyle = on ? '#fff' : q.C[0]; g.beginPath(); g.arc(p[0], p[1], on ? 11 : 7, 0, 6.283); g.fill(); }); const s = N[a % n], e = N[(a + 1) % n]; foot(g, s[0] + (e[0] - s[0]) * w, s[1] + (e[1] - s[1]) * w, q.M * 0.03, u * 10, '#fff'); },
    wave(g, q, u, v) { const up = v < 0 ? 0.12 : 0.12 + 0.3 * Math.sin(Math.min(1, v / 1.1) * 3.14) + 0.1; for (let k = 0; k < 4; k++) { g.globalAlpha = 0.45; g.fillStyle = q.C[k === 3 ? 1 : k % 2 ? 0 : 2]; g.beginPath(); g.moveTo(0, q.H); for (let x = 0; x <= q.W; x += 14) g.lineTo(x, q.H * (1 - up * (1 - k * 0.17)) + Math.sin(x * 0.011 + u * (2.4 + k * 0.7) + k) * q.H * 0.035 + Math.sin(x * 0.027 - u * 3) * 7); g.lineTo(q.W, q.H); g.fill(); } g.fillStyle = '#fff'; for (let i = 0; i < q.n(30, 80); i++) { const p = (u * 0.7 + hx(i)) % 1; g.globalAlpha = 1 - p; g.beginPath(); g.arc(hx(i + 4) * q.W, q.H * (1 - up * 0.8) - p * q.H * 0.35, 2 + hx(i + 6) * 4, 0, 6.283); g.fill(); } },
    quake(g, q, u, v) { const y0 = q.y + q.M * 0.4, e = v < 0 ? Math.min(0.4, u * 0.3) : 1; g.strokeStyle = q.C[0]; g.shadowColor = q.C[2]; g.shadowBlur = 16; for (let i = 0; i < 11; i++) { let x = q.x, y = y0, a = (i / 10) * 3.4 - 0.13; g.lineWidth = 5 - i % 3; g.globalAlpha = 0.95; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7 * e; j++) { a += (hx(i * 9 + j) - 0.5) * 0.9; x += Math.cos(a) * q.M * 0.12; y += Math.sin(a) * q.M * 0.045; g.lineTo(x, y); } g.stroke(); } g.shadowBlur = 0; if (v > 0) for (let i = 0; i < q.n(24, 60); i++) { const x = q.x + (hx(i) - 0.5) * q.M * 2.2 * v, y = y0 - q.H * (0.5 + 0.7 * hx(i + 2)) * v + q.H * 0.75 * v * v, z = 6 + 16 * hx(i + 5); if (y > q.H) continue; g.save(); g.translate(x, y); g.rotate(v * 7 * (hx(i + 7) - 0.5)); g.globalAlpha = 1; g.fillStyle = i % 3 ? '#4a5272' : q.C[i % 2 ? 0 : 2]; g.fillRect(-z / 2, -z / 2, z, z * 0.8); g.restore(); } },
    shield(g, q, u, v) { const e = v < 0 ? 0.5 + u * 0.15 : 1 + 0.12 * Math.sin(v * 5) * Math.max(0, 1 - v); for (let k = 0; k < 3; k++) { const s = q.M * (0.47 + k * 0.11) * e, w = clamp01((u - k * 0.2) * 2.5); g.globalAlpha = 0.85 * w; g.strokeStyle = q.C[k]; g.lineWidth = 7 - k * 2; g.beginPath(); g.moveTo(q.x, q.y - s); g.quadraticCurveTo(q.x + s * 0.5, q.y - s * 0.72, q.x + s * 0.86, q.y - s * 0.74); g.quadraticCurveTo(q.x + s * 0.95, q.y + s * 0.4, q.x, q.y + s * 1.02); g.quadraticCurveTo(q.x - s * 0.95, q.y + s * 0.4, q.x - s * 0.86, q.y - s * 0.74); g.quadraticCurveTo(q.x - s * 0.5, q.y - s * 0.72, q.x, q.y - s); g.stroke(); if (!k) { g.globalAlpha = 0.16 * w; g.fillStyle = q.C[0]; g.fill(); } } for (let i = 0; i < 10; i++) { const p = (u * 1.4 + hx(i)) % 1, a = hx(i + 3) * 6.283, d = q.M * (1.1 - p * 0.55); g.globalAlpha = p; g.strokeStyle = q.C[2]; g.lineWidth = 3; g.beginPath(); g.moveTo(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); g.lineTo(q.x + Math.cos(a) * (d + 40), q.y + Math.sin(a) * (d + 40)); g.stroke(); } },
    party(g, q, u, v) { for (let i = 0; i < q.n(60, 170); i++) { const p = (hx(i) + u * (0.25 + 0.3 * hx(i + 1))) % 1, x = hx(i + 2) * q.W + Math.sin(u * 4 + i) * 22, z = 6 + 7 * hx(i + 4); g.save(); g.translate(x, p * q.H * 1.1 - 20); g.rotate(u * 5 * (hx(i + 5) - 0.5)); g.scale(1, Math.cos(u * 8 + i)); g.globalAlpha = 0.95; g.fillStyle = q.C[i % 3]; g.fillRect(-z / 2, -z / 4, z, z / 2); g.restore(); } g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const a = -1.57 + Math.sin(u * 2.6 + i) * 0.6, x = q.W * (i + 0.5) / 6; g.globalAlpha = 0.2; g.fillStyle = q.C[i % 3]; g.beginPath(); g.moveTo(x, q.H); g.lineTo(x + Math.cos(a - 0.07) * q.H * 1.3, q.H + Math.sin(a - 0.07) * q.H * 1.3); g.lineTo(x + Math.cos(a + 0.07) * q.H * 1.3, q.H + Math.sin(a + 0.07) * q.H * 1.3); g.fill(); } },
    robot(g, q, u, v) { const s = q.M * 0.07, sy = ((u * 0.8) % 1) * q.H; g.lineWidth = 1; for (let r = 0; r * s * 1.5 < q.H + s; r++) for (let c = 0; c * s * 1.74 < q.W + s; c++) { const x = c * s * 1.74 + (r % 2 ? s * 0.87 : 0), y = r * s * 1.5, k = Math.max(0, 1 - Math.abs(y - sy) / (q.H * 0.16)); g.globalAlpha = 0.1 + k * 0.7; g.strokeStyle = q.C[0]; g.beginPath(); for (let j = 0; j < 7; j++) g.lineTo(x + Math.cos(j * 1.047 + 0.52) * s * 0.9, y + Math.sin(j * 1.047 + 0.52) * s * 0.9); g.stroke(); } const e = v < 0 ? 1.5 - Math.min(0.9, u * 0.75) : 0.72; g.globalAlpha = 1; g.strokeStyle = v < 0 ? q.C[2] : q.C[0]; g.lineWidth = 4; for (let k = 0; k < 4; k++) { const a = k * 1.571 + u * 1.2; g.beginPath(); g.arc(q.x, q.y, q.M * 0.55 * e, a, a + 1.05); g.stroke(); g.beginPath(); g.arc(q.x, q.y, q.M * 0.64 * e, -a, -a + 0.5); g.stroke(); const b = k * 1.571; g.beginPath(); g.moveTo(q.x + Math.cos(b) * q.M * 0.5 * e, q.y + Math.sin(b) * q.M * 0.5 * e); g.lineTo(q.x + Math.cos(b) * q.M * 0.72 * e, q.y + Math.sin(b) * q.M * 0.72 * e); g.stroke(); } },
    rocket(g, q, u, v) { g.globalCompositeOperation = 'lighter'; if (v < 0) { const w = easeIn(u / q.R), x = q.W * 1.05 + (q.x - q.W * 1.05) * w, y = -q.H * 0.05 + (q.y + q.H * 0.05) * w, dx = q.W * 1.05 - q.x, dy = -q.H * 0.05 - q.y; for (let i = 0; i < 34; i++) glowDot(g, x + dx * i * 0.013 + rnd(-6, 6), y + dy * i * 0.013 + rnd(-6, 6), q.M * 0.09 * (1 - i / 38), q.C[i < 8 ? 1 : i % 2 ? 0 : 2], 1 - i / 34); g.globalCompositeOperation = 'source-over'; foot(g, x, y, q.M * 0.05, u * 20, '#fff'); } else { for (let k = 0; k < 3; k++) { const w = v * 1.2 - k * 0.14; if (w > 0 && w < 1) ring(g, q.x, q.y, w * q.M, 18 * (1 - w), q.C[k], 1 - w); } for (let i = 0; i < q.n(50, 140); i++) { const a = hx(i) * 6.283, d = q.M * (0.3 + hx(i + 1)) * ease(v / 1.2), z = 4 + 8 * hx(i + 2); glowDot(g, q.x + Math.cos(a) * d, q.y + Math.sin(a) * d + v * v * q.H * 0.1, z * 2, q.C[i % 3], Math.max(0, 1 - v / 1.7)); } } },
    wings(g, q, u, v) { const e = v < 0 ? 0.25 + 0.1 * Math.sin(u * 5) : 0.35 + 0.65 * ease(v / 0.7) + 0.05 * Math.sin(v * 4); for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.17 + r * 0.05 + (1 - e) * 0.9, L = q.M * (0.72 - i * 0.045 - r * 0.15) * e; g.save(); g.translate(q.x + s * q.M * 0.1, q.y - q.M * 0.02 + i * 4); g.scale(s, 1); g.rotate(a); g.globalAlpha = 0.62; g.fillStyle = q.C[r]; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.6, -L * 0.1, L, 0); g.quadraticCurveTo(L * 0.6, L * 0.09, 0, 0); g.fill(); g.globalAlpha = 0.8; g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); g.restore(); } g.fillStyle = q.C[1]; if (v > 0) for (let i = 0; i < 40; i++) { const p = (hx(i) + v * 0.3) % 1; g.globalAlpha = 1 - p; g.save(); g.translate(hx(i + 3) * q.W + Math.sin(v * 3 + i) * 24, p * q.H); g.rotate(Math.sin(v * 2 + i)); g.fillRect(-9, -2, 18, 4); g.restore(); } },
  };
  function foot(g, x, y, r, a, col) { g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 1; g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill(); g.fillStyle = '#12205e'; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(Math.cos(i * 1.2566) * r * 0.42, Math.sin(i * 1.2566) * r * 0.42); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.2566 + 0.63) * r * 0.86, Math.sin(i * 1.2566 + 0.63) * r * 0.86, r * 0.22, 0, 6.283); g.fill(); } g.restore(); }
  /** The ways in: w = 0..1 of the arrival. Returns [x, y, scale, rotateX, rotateY, rotateZ] on top of the resting place (in screen sizes). */
  const WAYS = {
    drop: w => { const b = w < 0.6 ? easeIn(w / 0.6) : 1 - Math.sin((w - 0.6) / 0.4 * 3.14) * 0.09; return [0, -(1 - b) * 0.9, 1, 0, 0, (1 - w) * 14]; }, slam: w => [0, 0, 1 + (1 - easeIn(w)) * 4.5, (1 - w) * 50, 0, (1 - w) * -20], spiral: w => { const d = (1 - ease(w)) * 0.75, a = w * 8; return [Math.cos(a) * d, Math.sin(a) * d * 0.7, 0.3 + 0.7 * w, 0, 0, (1 - w) * 720]; }, dash: w => [-(1 - ease(w)) * 1.1, 0, 1, 0, (1 - ease(w)) * -70, (1 - ease(w)) * -12],
    rise: w => [0, (1 - ease(w)) * 0.9, 0.6 + 0.4 * ease(w), (1 - w) * -70, 0, 0], swing: w => [Math.sin((1 - w) * 2.2) * 0.5, -(1 - ease(w)) * 0.35, 1, 0, 0, Math.sin((1 - w) * 6) * 40 * (1 - w)], flip: w => [0, 0, 0.2 + 0.8 * ease(w), (1 - ease(w)) * 720, 0, 0], float: w => [(1 - w) * 0.28 * Math.sin(w * 9), (1 - ease(w)) * -0.6, 0.8 + 0.2 * w, 0, 0, Math.sin(w * 9) * 16 * (1 - w)], jump: w => [(1 - w) * -0.42, -Math.sin(w * 3.14) * 0.34 + (1 - ease(w)) * 0.5, 1, 0, w * 360, 0], roll: w => [(1 - ease(w)) * 1, 0.05 * (1 - w), 1, 0, 0, (1 - ease(w)) * 540],
  };
  /** The bursts of an ordinary card when it turns. v = seconds since the turn. */
  const BURST = [
    (g, q, v) => { for (let i = 0; i < 40; i++) { const a = i * 0.157, d = q.M * (0.2 + 0.5 * hx(i)) * ease(v / 0.6), z = 7 * (1 - v / 0.8); g.fillStyle = q.C[i % 3]; g.fillRect(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, z, z); } },
    (g, q, v) => { for (let k = 0; k < 3; k++) { const w = v * 1.5 - k * 0.16; if (w > 0 && w < 1) ring(g, q.x, q.y, w * q.M * 0.75, 11 * (1 - w), q.C[k], 1 - w); } },
    (g, q, v) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + v, L = q.M * 0.8 * ease(v / 0.4); g.globalAlpha = Math.max(0, 0.6 - v * 0.75); g.fillStyle = q.C[i % 3]; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + Math.cos(a) * L, q.y + Math.sin(a) * L); g.lineTo(q.x + Math.cos(a + 0.14) * L, q.y + Math.sin(a + 0.14) * L); g.fill(); } },
    (g, q, v) => { for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.3, d = q.M * 0.75 * ease(v / 0.8); foot(g, q.x + Math.cos(a) * d, q.y + Math.sin(a) * d + v * v * q.H * 0.35, q.M * 0.028, v * 12, q.C[1]); } },
    (g, q, v) => { if (v < 0.45) for (let i = 0; i < 3; i++) lightning(g, q.x + rnd(-1, 1) * q.W * 0.5, -10, q.x + rnd(-50, 50), q.y, 3, '#fff', q.C[i], 1); },
    (g, q, v) => { for (let i = 0; i < 46; i++) { const p = v / 0.8, a = i * 2.4 + v * 5, d = q.M * 0.6 * p * hx(i); glowDot(g, q.x + Math.cos(a) * d, q.y + Math.sin(a) * d - p * q.M * 0.25, 12 * (1 - p) + 1, q.C[i % 3], Math.max(0, 1 - p)); } },
    (g, q, v) => { const w = q.M * 0.3 + v * q.M * 1.1; for (let k = 0; k < 3; k++) { const s = w - k * q.M * 0.13; if (s <= 0) continue; g.save(); g.translate(q.x, q.y); g.rotate(v * 2 + k * 0.4); g.globalAlpha = Math.max(0, 1 - v * 1.3); g.strokeStyle = q.C[k]; g.lineWidth = 7 * Math.max(0.1, 1 - v); g.strokeRect(-s / 2, -s / 2, s, s); g.restore(); } },
    (g, q, v) => { for (let i = 0; i < 24; i++) { const x = q.W * hx(i), h = q.H * (0.3 + 0.6 * hx(i + 2)) * Math.sin(Math.min(1, v / 0.75) * 3.14); g.globalAlpha = 0.5; g.fillStyle = q.C[i % 3]; g.fillRect(x, q.H - h, q.W * 0.018, h); } },
  ];
  function reveal(list, cardHTML, done) {
    const L = list.filter(Boolean).slice().sort((a, b) => (a.promo === 'pfty') - (b.promo === 'pfty') || a.rating - b.rating).sort((a, b) => a.rating - b.rating); if (!L.length || reduce()) { done(); return; }
    const el = document.createElement('div'), lite = !!window.RUT_LITE, mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }, ways = mix(Object.keys(WAYS)), bursts = mix(BURST), W = innerWidth, H = innerHeight, M = Math.min(W, H), cx = W / 2, cy = H * 0.44; el.className = 'pfo pfrv';
    el.innerHTML = `<canvas></canvas><div class="pfrv-n"></div><div class="pfrv-line"></div><div class="pfrv-st"><div class="pfrv-f"></div><div class="pfrv-b">PFTY</div></div><div class="pfrv-name"></div><div class="pfrv-tray">${L.map(() => '<i></i>').join('')}</div><div class="pfo-flash"></div><button class="pfrv-skip">SKIP</button>`; document.body.appendChild(el);
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), dpr = lite ? 1 : Math.min(devicePixelRatio || 1, 1.5), $ = s => el.querySelector(s), st = $('.pfrv-st'), fr = $('.pfrv-f'), bk = $('.pfrv-b'), nm = $('.pfrv-name'), no = $('.pfrv-n'), ln = $('.pfrv-line'), fl = $('.pfo-flash'), tray = [...el.querySelectorAll('.pfrv-tray i')]; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr);
    let i = -1, t = 0, last = performance.now(), raf = 0, ended = false, S = null, turned = false;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); el.remove(); done(); };
    const next = () => { if (S) { tray[i].innerHTML = S.mini; tray[i].className = 'on' + (S.sp ? ' sp' : ''); } if (++i >= L.length) { end(); return; } const c = L[i], sp = c.promo === 'pfty' ? SPECIAL[c.baseId] || ['bolt', 'spiral', '#4fb4ff', '#ffffff', '#ffd84a', 'PLAYER OF THE YEAR'] : null, top = i === L.length - 1;
      S = { c, sp, way: WAYS[sp ? sp[1] : ways[i % ways.length]], bu: bursts[i % bursts.length], C: sp ? sp.slice(2, 5) : c.promo ? ['#d58aff', '#ffffff', '#4fb4ff'] : c.rating >= 88 ? ['#ffd84a', '#ffffff', '#ff9a3c'] : c.rating >= 85 ? ['#ffe9a0', '#ffffff', '#4fb4ff'] : ['#4fb4ff', '#ffffff', '#8fb4ff'], IN: sp ? 1.25 : 0.42, D: sp ? 3.7 : top ? 1.9 : 1.15, mini: cardHTML(c, { mini: true }) };
      t = 0; turned = false; fr.innerHTML = cardHTML(c, sp ? { tag: c.pftyCeleb || '' } : {}); nm.textContent = ''; nm.className = 'pfrv-name'; el.classList.toggle('sp', !!sp); el.style.setProperty('--k', S.C[0]); no.textContent = (i + 1) + ' / ' + L.length; ln.textContent = sp ? 'PLAYER OF THE YEAR' : ''; };
    el.addEventListener('click', e => { if (e.target.closest('.pfrv-skip')) { end(); return; } if (t < S.IN) t = S.IN; else next(); });
    const size = () => { const f = fr.firstElementChild, h = f ? f.offsetHeight || 380 : 380; return Math.min(1.25, H * 0.56 / h, W * 0.62 / (f ? f.offsetWidth || 260 : 260)); };
    const loop = () => { if (ended) return; raf = requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) t += dt; if (t >= S.D) { next(); if (ended) return; }
      const v = t - S.IN, q = { x: cx, y: cy, W, H, M, C: S.C, R: S.IN, n: (a, b) => (lite ? a : b) }, w = clamp01(t / (S.IN * (S.sp ? 0.8 : 1)));
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#030714'; g.fillRect(0, 0, W, H); { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, M * 0.95); gr.addColorStop(0, S.C[0]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = (S.sp ? 0.34 : 0.2) + (v > 0 ? Math.max(0, 0.45 - v) : 0); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      for (let k = 0; k < (lite ? 20 : 46); k++) { const p = (hx(k) + now / 9000 * (0.4 + hx(k + 1))) % 1; g.globalAlpha = 0.5; g.fillStyle = S.C[k % 3]; g.fillRect(hx(k + 2) * W, H * (1 - p), 2.5, 2.5); }
      g.save(); g.globalAlpha = 1; if (S.sp) (FX[S.sp[0]] || FX.bolt)(g, q, t, v); else { if (v < 0) { g.globalAlpha = w; for (let k = 0; k < 3; k++) ring(g, cx, cy, M * (0.75 - 0.4 * w) + k * 14, 3, S.C[k], w * 0.6); } else if (v < 0.8) S.bu(g, q, v); } g.restore();
      const [ox, oy, sc, rx, ry, rz] = S.way(w), f = v < 0 ? 0 : ease(v / (S.sp ? 0.6 : 0.32)), out = clamp01((t - S.D + 0.16) / 0.16), z = size(), sh = v > 0 ? Math.max(0, 1 - v * 3) * (S.sp ? 20 : 8) : S.sp ? w * w * 5 : 0, tr = tray[i].getBoundingClientRect(), fx = lerp(cx + ox * W * 0.6, tr.left + tr.width / 2, out), fy = lerp(cy + oy * H * 0.8, tr.top + tr.height / 2, out), turn = v < 0 ? 180 + ry : 180 - f * (S.sp ? 900 : 180), pop = 1 + (v > 0 ? Math.sin(clamp01(v / 0.35) * 3.14) * 0.16 : 0) + (S.sp && v > 0.6 ? Math.sin(v * 3) * 0.015 : 0);
      st.style.transform = `translate(${fx + rnd(-sh, sh)}px, ${fy + rnd(-sh, sh)}px) translate(-50%,-50%) perspective(1100px) scale(${z * sc * pop * (1 - out * 0.75)}) rotateX(${rx}deg) rotateY(${turn}deg) rotateZ(${rz}deg)`; st.style.opacity = Math.min(1, t * 9);
      if (v >= 0 && !turned) { turned = true; nm.textContent = S.c.name.toUpperCase() + ' · ' + S.c.rating; nm.className = 'pfrv-name on' + (S.sp ? ' sp' : ''); if (S.sp) { ln.textContent = S.sp[5]; ln.classList.remove('on'); void ln.offsetWidth; ln.classList.add('on'); } }
      fl.style.opacity = v >= 0 ? Math.max(0, (S.sp ? 1 : 0.55) - v * 3.2) : 0; };
    next(); loop();
  }

  RUT.PFTY = { packFX, play, walkout, reveal, SPECIAL, FX, SCENES };
})();
