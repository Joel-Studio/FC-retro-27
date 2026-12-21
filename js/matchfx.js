/* =============================================================================
 * matchfx.js  —  match sound and the crowd's HYPE meter (v413)
 * -----------------------------------------------------------------------------
 * Watches a match from the outside (score, counters, phase) once per drawn frame
 * and never writes to it, so online matches and saved replays are not affected.
 * Every sound is made here with WebAudio: there is nothing to download.
 * HYPE: good football fills the bar (passes, tricks, tackles won, shots, goals),
 * dull football drains it. Fill it for a CROWD MOMENT: +250 coins each at full
 * time, up to 5 a match.
 * ========================================================================== */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  let on = true, A = null, S = null; try { on = localStorage.getItem('rut_snd') !== '0'; } catch (e) { /* keep on */ }
  const PTS = { pass: 2.2, skill: 11, tkw: 9, shot: 7, sot: 9, save: 6, post: 12, goal: 45 }, COIN = 250, MAXM = 5;

  function audio() {
    if (!on) return null; if (A) { if (A.c.state === 'suspended') A.c.resume().catch(() => {}); return A; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return null;
    try {
      const c = new AC(), out = c.createGain(), cp = c.createDynamicsCompressor(); out.gain.value = 0.5; out.connect(cp); cp.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.94 + (Math.random() * 2 - 1) * 0.06; d[i] = l * 5 + (Math.random() - 0.5) * 0.12; }
      A = { c, out, n }; return A;
    } catch (e) { on = false; return null; }
  }
  const noise = (a, t, len, type, f0, f1, q, v) => { const s = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(); s.buffer = a.n; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(a.out); s.start(t, Math.random() * 3); s.stop(t + len + 0.05); };
  const tone = (a, t, len, type, f0, f1, v) => { const o = a.c.createOscillator(), g = a.c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(a.out); o.start(t); o.stop(t + len + 0.02); };
  const FX = {
    kick: (a, t, p) => { tone(a, t, 0.09, 'sine', 170 + 60 * p, 60, 0.35 + 0.45 * p); noise(a, t, 0.05, 'bandpass', 1500, 700, 0.8, 0.12 + 0.3 * p); },
    whistle: (a, t, n) => { for (let i = 0; i < n; i++) { const s = t + i * 0.34, len = i === n - 1 ? 0.55 : 0.2, o = a.c.createOscillator(), l = a.c.createOscillator(), lg = a.c.createGain(), g = a.c.createGain(); o.type = 'triangle'; o.frequency.value = 2650; l.frequency.value = 38; lg.gain.value = 170; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.16, s + 0.02); g.gain.setValueAtTime(0.16, s + len - 0.05); g.gain.linearRampToValueAtTime(0.0001, s + len); o.connect(g); g.connect(a.out); o.start(s); l.start(s); o.stop(s + len + 0.02); l.stop(s + len + 0.02); } },
    post: (a, t) => { [523, 1240, 2110].forEach((f, i) => tone(a, t, 0.7 - i * 0.18, 'sine', f, f * 0.99, 0.3 / (i + 1))); },
    net: (a, t) => noise(a, t, 0.32, 'highpass', 2600, 5200, 0.5, 0.5),
    ooh: (a, t) => noise(a, t, 1.3, 'bandpass', 720, 380, 1.4, 1.1),
    roar: (a, t) => { noise(a, t, 4.2, 'bandpass', 620, 1250, 0.7, 2.3); noise(a, t + 0.1, 3.2, 'bandpass', 1500, 2300, 0.8, 0.9); },
    chant: (a, t) => { for (let i = 0; i < 5; i++) noise(a, t + [0, 0.42, 0.84, 1.05, 1.26][i], 0.13, 'bandpass', 1900, 1300, 1.2, 0.9); },
    moment: (a, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(a, t + i * 0.07, 0.35, 'square', f, f, 0.06)); },
    ui: (a, t) => { tone(a, t, 0.045, 'square', 520, 760, 0.05); }, uiBig: (a, t) => { tone(a, t, 0.07, 'square', 392, 392, 0.06); tone(a, t + 0.07, 0.12, 'square', 784, 784, 0.06); },
  };
  const play = (k, x, dl) => { const a = audio(); if (a) try { FX[k](a, a.c.currentTime + 0.005 + (dl || 0), x); } catch (e) { /* a sound never stops the game */ } };
  function crowd(a) { const s = a.c.createBufferSource(), f = a.c.createBiquadFilter(), g = a.c.createGain(), lf = a.c.createOscillator(), lg = a.c.createGain(); s.buffer = a.n; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.55; g.gain.value = 0.0001; lf.frequency.value = 0.13; lg.gain.value = 70; lf.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); g.connect(a.out); s.start(); lf.start(); return { s, f, g, lf }; }
  function hush() { if (S && S.cr && A) { const c = S.cr, t = A.c.currentTime; S.cr = null; try { c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0.0001, t, 0.25); c.s.stop(t + 1.5); c.lf.stop(t + 1.5); } catch (e) { /* gone */ } } }

  function tick(m, ctx, VW, VH) {
    if (m.phase === 'replay' || m.reel || m.training) return;
    const now = performance.now();
    if (!S || S.m !== m) { hush(); S = { m, h: 0, shown: 0, moments: 0, flash: 0, last: now, c: null, kick: 0, phase: null, over: false, sc: m.score[0] + m.score[1], side: m.humSides && m.humSides.length === 1 ? m.humSides[0] : m.net ? m.net.me : 0, chant: 0 }; }
    const dt = Math.min(0.1, (now - S.last) / 1000); S.last = now; const R = m.rs || [], me = R[S.side], op = R[1 - S.side], b = m.ball; if (!me) return;
    if (m.paused) { hush(); return; }
    // --- what changed since the last frame
    const cur = {}, big = {}; Object.keys(PTS).forEach(k => { cur[k] = me[k === 'pass' ? 'pass' : k === 'tkw' ? 'tkw' : k] || 0; }); const goals = m.score[0] + m.score[1], old = S.c || cur; cur.goal = m.score[S.side];
    const fouls = (me.foul || 0) + ((op && op.foul) || 0), saves = (me.save || 0) + ((op && op.save) || 0), posts = (me.post || 0) + ((op && op.post) || 0);
    let gain = 0; for (const k in PTS) { const d = cur[k] - (old[k] || 0); if (d > 0) gain += PTS[k] * Math.min(d, 3); } void big;
    if (S.moments < MAXM || S.h < 100) S.h = Math.max(0, Math.min(100, S.h + gain - dt * (m.phase === 'play' ? 1.5 + S.h * 0.022 : 0.4)));
    if (S.h >= 100 && S.moments < MAXM) { S.moments++; S.flash = 2.4; S.h = 35; play('moment'); play('roar', 0, 0.1); }
    // --- sound
    let k = 0; for (const p of m.players) if (p.cool.kick > k) k = p.cool.kick; if (k > S.kick + 0.12) { const v = Math.hypot(b.vx, b.vy, b.vz); play('kick', Math.max(0, Math.min(1, (v - 8) / 24))); } S.kick = k;
    if (S.fouls != null && fouls > S.fouls) play('whistle', 1); if (S.saves != null && saves > S.saves) play('ooh'); if (S.posts != null && posts > S.posts) { play('post'); play('ooh', 0, 0.08); }
    if (goals > S.sc) { play('net'); play('roar', 0, 0.12); play('whistle', 1, 0.9); play('chant', 0, 3.2); }
    if (S.phase !== m.phase) { if (S.phase === 'kickoff' && m.phase === 'play') play('whistle', 1); if (m.phase === 'halftime') play('whistle', 2); S.phase = m.phase; }
    if (m.over && !S.over) { S.over = true; play('whistle', 3); play('roar', 0, 0.8); }
    S.c = cur; S.fouls = fouls; S.saves = saves; S.posts = posts; S.sc = goals;
    const a = audio(); if (a) { if (!S.cr) S.cr = crowd(a); const W = m.pw || (m.cfg && m.cfg.pw) || 120, near = 1 - Math.min(1, Math.min(b.x, Math.abs(W - b.x)) / 32); if (!S.nx || now > S.nx) { S.nx = now + 120; S.cr.g.gain.setTargetAtTime(0.2 + 0.2 * near + 0.34 * S.h / 100, a.c.currentTime, 0.5); } if (S.h > 70 && now > S.chant) { S.chant = now + 7000 + Math.random() * 5000; play('chant'); } }
    // --- goal: confetti in the scorers' colours
    if (goals > (S.g0 == null ? goals : S.g0)) { const K = (m.teams[m.goalTeam] || m.teams[0]).kit, n = window.RUT_LITE ? 50 : 110; S.cf = Array.from({ length: n }, (_, i) => ({ x: Math.random() * VW, y: -Math.random() * VH * 0.7, v: 45 + Math.random() * 55, a: Math.random() * 6, c: [K[0], K[1], '#FFE45C', '#ffffff'][i % 4] })); S.ct = 4.5; } S.g0 = goals;
    if (S.cf && S.ct > 0) { S.ct -= dt; ctx.save(); ctx.globalAlpha = Math.min(1, S.ct); for (const q of S.cf) { q.y += q.v * dt; q.a += dt * 5; ctx.fillStyle = q.c; ctx.fillRect(q.x + Math.sin(q.a) * 5, q.y, 1 + 2.4 * Math.abs(Math.cos(q.a)), 3); } ctx.restore(); }
    // --- the bar, under the clock
    S.shown += (S.h - S.shown) * (1 - Math.exp(-dt * 9)); S.flash = Math.max(0, S.flash - dt);
    const x = 8, y = VH * 0.079, w = 74, hot = S.shown > 70, tier = S.shown > 70 ? 'ON FIRE' : S.shown > 38 ? 'BUZZING' : 'HYPE';
    ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = 'rgba(5,6,26,.78)'; ctx.fillRect(x - 1.5, y - 1.5, w + 3, 7); const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#4DF3FF'); g.addColorStop(0.55, '#FFE45C'); g.addColorStop(1, '#FF4FA3'); ctx.fillStyle = g; ctx.fillRect(x, y, w * S.shown / 100, 4); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, w * S.shown / 100, 1.2);
    ctx.font = "800 6.5px Barlow, 'Arial Narrow', sans-serif"; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillStyle = hot && Math.floor(now / 160) % 2 ? '#ffffff' : hot ? '#FF4FA3' : '#cfe0ff'; ctx.fillText(tier, x, y + 6.8);
    for (let i = 0; i < MAXM; i++) { ctx.fillStyle = i < S.moments ? '#FFE45C' : 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x + w - 3 - (MAXM - 1 - i) * 6, y + 10.4, 1.9, 0, 7); ctx.fill(); }
    if (S.flash > 0) { const q = Math.min(1, S.flash / 0.5) * Math.min(1, (2.4 - S.flash) / 0.12), z = 1 + 0.5 * Math.max(0, 1 - (2.4 - S.flash) / 0.16); ctx.globalAlpha = q; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.translate(VW / 2, VH * 0.24); ctx.scale(z, z); ctx.lineJoin = 'round'; ctx.font = "900 24px Barlow, 'Arial Narrow', sans-serif"; ctx.lineWidth = 5; ctx.strokeStyle = '#05061A'; ctx.strokeText('CROWD MOMENT!', 0, 0); ctx.fillStyle = '#FFE45C'; ctx.fillText('CROWD MOMENT!', 0, 0); ctx.font = "800 9px Barlow, 'Arial Narrow', sans-serif"; ctx.lineWidth = 3; ctx.strokeText('+' + COIN + ' COINS AT FULL TIME', 0, 18); ctx.fillStyle = '#ffffff'; ctx.fillText('+' + COIN + ' COINS AT FULL TIME', 0, 18); }
    ctx.restore();
  }
  // buttons click
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.ax-kick, .ax-mi, .ax-btn, .ax-it, .ax-nav button, .ax-hkick, .ax-dk, #mnav button'); if (b) play(b.matches('.ax-kick, .ax-hkick') ? 'uiBig' : 'ui'); }, { passive: true, capture: true });
  RUT.MatchFX = { tick, end: () => { hush(); S = null; }, moments: m => (S && S.m === m ? S.moments : 0), COIN, on: () => on, toggle() { on = !on; try { localStorage.setItem('rut_snd', on ? '1' : '0'); } catch (e) { /* this visit only */ } if (!on) hush(); return on; } };
})();
