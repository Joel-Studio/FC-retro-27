/*
 * rig2d-poses.js - pose generators for Rig2D. Angles in radians, forward-facing-right convention (see rig2d.js).
 *
 *   Poses.get(name, t, o) -> pose for Rig2D.solve/bake
 *     cycles (idle walk run sprint dribble gk-ready): t is gait phase in [0,1) and persists across turns
 *     one-shots (pass shoot header tackle celebrate gk-dive ...): t is normalised time in [0,1]
 *   o: { speed:0..1, foot:'right'|'left' (striking foot), dive:-1|1, ... }
 *   Poses.contact[name] = t of the ball-contact frame (what the engine's contact event should line up with)
 */
(function (root) {
  'use strict';
  const P = {}, TAU = Math.PI * 2;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  // piecewise-linear-with-smoothstep keyframe sampler: keys = [[t,v],...]
  const key = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], sstep(keys[i - 1][0], keys[i][0], t)); return keys[keys.length - 1][1]; };

  function base() { return { dx: 0, dy: 0, air: 0, plant: 'both', rot: {}, sy: {} }; }
  function flatten(p) { // keep boots roughly level with the ground unless a pose overrides them
    const r = p.rot, f = (s) => { if (r[s + 'Boot'] === undefined) r[s + 'Boot'] = -0.55 * ((r[s + 'Thigh'] || 0) + (r[s + 'Shin'] || 0)) - 0.02 * (r.pelvis || 0); };
    f('left'); f('right'); return p;
  }

  function gait(t, a) { // a: {thigh, knee, arm, elbow, lean, air, stance}
    const p = base(), r = p.rot, ph = t * TAU;
    for (const [side, off] of [['left', 0], ['right', Math.PI]]) {
      const f = Math.sin(ph + off), c = Math.cos(ph + off);
      r[side + 'Thigh'] = -a.thigh * f + a.stance * (side === 'left' ? 1 : -1) * 0;
      r[side + 'Shin'] = a.knee * Math.pow(Math.max(0, c), 1.15) + 0.06 + a.knee * 0.16 * Math.max(0, -c);
      r[side + 'UpperArm'] = a.arm * f; (p.abd = p.abd || {})[side + 'UpperArm'] = 0.10 + 0.10 * a.arm * Math.abs(f);
      r[side + 'Forearm'] = -(a.elbow + 0.25 * a.arm * (0.5 + 0.5 * f));
    }
    r.torso = a.lean + 0.03 * Math.sin(ph * 2); r.head = -a.lean * 0.75 + 0.03 * Math.sin(ph - 0.6); p.twist = -a.tw * Math.sin(ph); p.pelvisTwist = 0.55 * a.tw * Math.sin(ph);
    p.air = a.air * Math.max(0, Math.cos(ph * 2 + 0.6)) ;
    return flatten(p);
  }
  const WALK = { thigh: 0.34, knee: 0.7, arm: 0.26, elbow: 0.25, lean: 0.03, air: 0, stance: 0, tw: 0.10 };
  const RUN = { thigh: 0.62, knee: 1.3, arm: 0.6, elbow: 0.8, lean: 0.20, air: 7, stance: 0, tw: 0.26 };
  const SPRINT = { thigh: 0.78, knee: 1.5, arm: 0.75, elbow: 0.9, lean: 0.30, air: 11, stance: 0, tw: 0.32 };
  const mix = (A, B, k) => { const o = {}; for (const n in A) o[n] = lerp(A[n], B[n], k); return o; };


  /* ---------- table-driven gait (joint angles sampled over one cycle, periodic Catmull-Rom) ----------
   * Tables are degrees of hip FLEXION and knee FLEXION for one leg, 12 samples, p = 0 at foot strike. They are modelled on typical
   * walking/running joint-angle curves (stance-phase knee flexion for shock absorption, a double knee fold in swing). Estimates, not capture data. */
  const D2R = Math.PI / 180;
  const T = {
    walk:   { hip: [26, 20, 10, 0, -8, -12, -12, -4, 12, 24, 30, 30], knee: [4, 16, 14, 8, 6, 12, 28, 52, 62, 46, 22, 8], foot: [-0.2, -0.05, 0, 0, 0, 0.1, 0.4, 0.55, 0.4, 0.2, 0, -0.15], stance: 0.62, lean: 0.03, armA: 0.55, elbow: [0.28, 0.42], air: 0, tw: 0.10 },
    run:    { hip: [30, 20, 6, -8, -16, -4, 18, 36, 48, 48, 42, 36], knee: [16, 30, 44, 38, 36, 62, 96, 108, 98, 76, 48, 26], foot: [-0.15, -0.05, 0, 0, 0.2, 0.6, 0.5, 0.45, 0.35, 0.25, 0.1, -0.05], stance: 0.31, lean: 0.17, armA: 0.95, elbow: [1.25, 1.6], air: 7, tw: 0.24 },
    sprint: { hip: [34, 25, 12, -3, -17, -6, 22, 46, 62, 62, 54, 44], knee: [18, 34, 50, 44, 40, 70, 112, 124, 112, 86, 54, 30], foot: [-0.2, -0.05, 0, 0, 0.3, 0.7, 0.55, 0.5, 0.4, 0.3, 0.12, -0.08], stance: 0.22, lean: 0.27, armA: 1.15, elbow: [1.3, 1.7], air: 11, tw: 0.32 },
  };
  const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  const per = (arr, p) => { const n = arr.length, x = ((p % 1) + 1) % 1 * n, i = Math.floor(x), t = x - i; return cr(arr[(i - 1 + n) % n], arr[i % n], arr[(i + 1) % n], arr[(i + 2) % n], t); };
  let L1 = 40, L2 = 45;   // reference thigh/shin lengths in rest px (art 256 px tall); scaled by the rig for other sizes. v405: o.legs = [thigh, shin] overrides per model (the view rig uses 39/58)
  const footZ = (hip, knee) => L1 * Math.sin(hip) - L2 * Math.sin(-hip + knee);   // forward position of the ankle relative to the hip (body frame)
  P.table = T;
  /** Speed contract: distance the body travels per gait cycle, in standing-heights (so the engine can set phase rate = speed / strideLen). */
  const strideCache = {};
  P.strideLen = function (kind) {
    if (strideCache[kind]) return strideCache[kind]; const g = T[kind]; if (!g) return 0;
    const z0 = footZ(per(g.hip, 0) * D2R, per(g.knee, 0) * D2R), z1 = footZ(per(g.hip, g.stance) * D2R, per(g.knee, g.stance) * D2R);
    return (strideCache[kind] = (z0 - z1) / g.stance / 256);
  };
  function gaitT(kind, t, o) {
    const g = T[kind], sc = (o && o.speed !== undefined && kind === 'run') ? 0.85 + 0.3 * clamp(o.speed, 0, 1) : 1;
    const p = base(), r = p.rot, abd = p.abd = {};
    const st = g.stance, z0 = footZ(per(g.hip, 0) * D2R, per(g.knee, 0) * D2R), z1 = footZ(per(g.hip, st) * D2R, per(g.knee, st) * D2R), V = (z0 - z1) / st;
    let dz = 0, air = 0;
    for (const [side, off] of [['left', 0], ['right', 0.5]]) {
      const q = ((t + off) % 1 + 1) % 1, hip = per(g.hip, q) * sc * D2R, knee = per(g.knee, q) * D2R, th = -hip;
      r[side + 'Thigh'] = th; r[side + 'Shin'] = knee;
      r[side + 'Boot'] = per(g.foot, q) - (th + knee);                         // foot world angle from the table: flat in stance, toe-down at push-off
      // foot lock: during stance keep the planted ankle on a straight line so it does not skate
      if (q < st) { const ideal = z0 - V * q, actual = footZ(hip, knee); dz += ideal - actual; }
      // arms swing against the same-side leg; elbow flexes more as the hand comes forward
      const arm = per(g.hip, q + 0.5) * D2R, mean = 0.3 * sc, fw = clamp(0.5 - (arm - mean) * 1.0, 0, 1);
      r[side + 'UpperArm'] = -(-(arm - mean)) * g.armA * 0.9 * -1; abd[side + 'UpperArm'] = 0.10 + 0.08 * (1 - fw);
      r[side + 'Forearm'] = -(g.elbow[0] + (g.elbow[1] - g.elbow[0]) * fw) * (kind === 'walk' ? 1 : 1);
    }
    r.torso = g.lean + 0.02 * Math.sin(t * TAU * 2); r.head = -g.lean * 0.8 + 0.025 * Math.sin(t * TAU * 2 - 0.7);
    p.twist = -g.tw * Math.sin(t * TAU); p.pelvisTwist = 0.5 * g.tw * Math.sin(t * TAU);
    // two flight phases per cycle (run/sprint): after each toe-off both feet are off the ground
    if (g.air) for (const off of [0, 0.5]) { const q = ((t + off) % 1 + 1) % 1; if (q > st && q < 0.5) air = Math.max(air, g.air * Math.sin(Math.PI * (q - st) / (0.5 - st))); }
    p.air = air; p.dz = dz; return p;
  }

  const hashSeed = (x) => { if (x === undefined || x === null) return 0; x = String(x); let h = 2166136261; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; };
  P.contact = { shoot: 0.5, pass: 0.46, 'through-pass': 0.46, lob: 0.5, header: 0.55, tackle: 0.4, 'first-touch': 0.35, dribble: 0.25 };

  P.get = function (name, t, o) {
    o = o || {}; if (o.legs) { L1 = o.legs[0]; L2 = o.legs[1]; } else { L1 = 40; L2 = 45; } const sp = clamp(o.speed === undefined ? 0.5 : o.speed, 0, 1);
    switch (name) {
      case 'idle': { // v404: breathing, weight shift, a head look, a foot adjust and a relaxed arm sway; the variant and phase come from the player's id so a team does not move in unison
        const sd = hashSeed(o.seed), v = sd % 3, tt = (t + ((sd >> 3) % 100) / 100) % 1, p = base(), r = p.rot, TW = TAU;
        const br = Math.sin(tt * TW * 2), sh = Math.sin(tt * TW), shS = sstep(0, 1, 0.5 + 0.5 * sh);           // br: 2 breaths per cycle, sh: one weight shift left <-> right
        const look = key([[0, 0], [0.18, 0.0], [0.30, 0.55], [0.50, 0.55], [0.62, -0.05], [0.74, -0.5], [0.90, -0.5], [1, 0]], tt);   // look one way, back, the other way, back
        const tap = key([[0, 0], [0.56, 0], [0.62, 1], [0.68, 0.15], [0.74, 0.85], [0.80, 0], [1, 0]], tt);       // small foot-tap / adjust with the free foot
        p.dy = 1.6 * br - 1.2 * Math.abs(sh) * 0.0; p.dx = 2.2 * sh;
        r.pelvis = 0.032 * sh; r.torso = 0.014 * br + 0.02 * v - 0.012 * sh; r.head = -0.014 * br - 0.02 * v + 0.01 * sh; p.headYaw = 0.42 * look; p.twist = -0.05 * sh + 0.06 * look; p.pelvisTwist = 0.03 * sh;
        const sag = [0.05, 0.12, 0.02][v];                                                                      // variant 1 is a slightly more crouched, ready stance, 2 stands tall
        r.leftThigh = -0.05 * shS - sag * 0.3 * (1 - shS); r.rightThigh = -0.05 * (1 - shS) - sag * 0.3 * shS;
        r.leftShin = 0.05 + sag + 0.06 * (1 - shS); r.rightShin = 0.05 + sag + 0.06 * shS;
        r.rightThigh -= 0.22 * tap; r.rightShin += 0.35 * tap; r.rightBoot = -0.35 * tap; r.leftBoot = undefined;
        const sw = 0.05 * sh, ar = [0.1, 0.5, 0.0][v];
        r.leftUpperArm = -0.04 + ar * 0.5 + sw + 0.02 * br; r.rightUpperArm = -0.04 + ar * 0.5 - sw + 0.02 * br;
        p.abd = { leftUpperArm: 0.10 + 0.03 * br + (v === 1 ? 0.18 : 0), rightUpperArm: 0.10 + 0.03 * br + (v === 1 ? 0.18 : 0) };
        r.leftForearm = -(0.14 + 0.55 * ar + 0.03 * br); r.rightForearm = -(0.14 + 0.55 * ar + 0.03 * br);
        p.plant = tap > 0.05 ? 'leftBoot' : 'both'; return flatten(p);
      }
      case 'walk': return gaitT('walk', t, o);
      case 'run': return gaitT('run', t, o);
      case 'sprint': return gaitT('sprint', t, o);
      case 'dribble': { const p = gaitT('run', t, { speed: 0.3 }); p.rot.torso += 0.08; p.rot.leftUpperArm *= 0.6; p.rot.rightUpperArm *= 0.6; return p; }
      case 'brake': { const p = gait(0.12, WALK); p.rot.torso = -0.32; p.rot.head = 0.18; p.rot.leftThigh = -0.5; p.rot.leftShin = 0.15; p.rot.rightThigh = 0.12; p.rot.rightShin = 0.5; p.rot.leftUpperArm = 0.65; p.rot.rightUpperArm = -0.5; p.rot.rightForearm = -0.5; p.rot.leftForearm = -0.5; p.rot.leftBoot = undefined; p.rot.rightBoot = undefined; return flatten(p); }
      case 'shoot': case 'pass': case 'through-pass': case 'lob': {
        const big = name === 'shoot' || name === 'lob', r = {};
        const kf = o.foot === 'left' ? 'left' : 'right', sf = kf === 'left' ? 'right' : 'left', sg = kf === 'right' ? 1 : -1;
        const back = big ? 0.85 : 0.42, fwd = big ? -1.0 : -0.62, flex = big ? 1.75 : 1.0, follow = big ? -1.25 : -0.7;
        const th = key([[0, 0], [0.35, back], [0.5, fwd], [0.7, follow], [1, 0]], t);
        const sh = key([[0, 0.05], [0.35, flex], [0.46, flex * 0.9], [0.52, 0.05], [0.7, 0.2], [1, 0.05]], t);
        r[kf + 'Thigh'] = th; r[kf + 'Shin'] = sh;
        r[sf + 'Thigh'] = key([[0, 0], [0.35, -0.12], [0.5, 0.12], [1, 0]], t); r[sf + 'Shin'] = key([[0, 0.05], [0.4, 0.3], [0.6, 0.22], [1, 0.05]], t);
        const lean = key([[0, 0], [0.35, -0.16], [0.5, 0.16], [0.75, 0.2], [1, 0.02]], t);
        r.torso = lean; r.head = -lean * 0.5; r.pelvis = key([[0, 0], [0.35, 0.06 * sg], [0.5, -0.1 * sg], [1, 0]], t);
        // arms counter-balance: arm on the kicking side swings opposite to the kicking leg
        const armK = key([[0, 0.1], [0.35, -0.55], [0.5, 0.75], [1, 0.1]], t), armS = key([[0, 0.1], [0.35, 0.8], [0.5, -0.5], [1, 0.1]], t);
        r[kf + 'UpperArm'] = armK * 0.8; r[sf + 'UpperArm'] = armS * 0.8;
        r.leftForearm = -0.35; r.rightForearm = -0.35;
        const p = base(); p.rot = r; p.abd = { leftUpperArm: 0.55, rightUpperArm: 0.55 }; p.twist = key([[0, 0], [0.35, 0.28 * sg], [0.5, -0.3 * sg], [1, 0]], t); p.plant = sf + 'Boot'; return flatten(p);
      }
      case 'challenge': {
        const p = base(), lead = o.foot === 'left' ? 'left' : 'right';
        const support = lead === 'left' ? 'right' : 'left';
        const reach = key([[0,0],[0.18,0.22],[0.42,1],[0.62,0.82],[1,0]],t);
        p.plant = support + 'Boot';
        p.rot[lead+'Thigh'] = -0.78 * reach;
        p.rot[lead+'Shin'] = 0.14 * reach;
        p.rot[support+'Thigh'] = -0.23 * reach;
        p.rot[support+'Shin'] = 0.48 * reach;
        p.rot.torso = 0.24 * reach;
        p.rot.head = -0.16 * reach;
        p.rot[lead+'UpperArm'] = 0.64 * reach;
        p.rot[support+'UpperArm'] = -0.49 * reach;
        return flatten(p);
      }
      case 'first-touch': { const p = gait(0.2, WALK); const k = Math.sin(t * Math.PI); p.rot.rightThigh = -0.45 * k; p.rot.rightShin = 0.5 * k; p.rot.torso = -0.05; return flatten(p); }
      case 'header': {
        const p = base(), r = p.rot; const crouch = key([[0, 0], [0.25, 1], [0.45, 0]], t), jump = key([[0.2, 0], [0.5, 1], [0.85, 0]], t), snap = key([[0, 0], [0.35, -0.3], [0.55, 0.5], [0.8, 0.15], [1, 0]], t);
        r.leftThigh = -0.5 * crouch + 0.25 * jump; r.leftShin = 0.9 * crouch + 0.7 * jump; r.rightThigh = -0.4 * crouch - 0.15 * jump; r.rightShin = 0.8 * crouch + 0.5 * jump;
        r.torso = snap; r.head = snap * 0.6; r.leftUpperArm = 0.4 * jump; r.rightUpperArm = 0.4 * jump; p.abd = { leftUpperArm: 0.3 + 0.5 * jump, rightUpperArm: 0.3 + 0.5 * jump }; r.leftForearm = -0.5; r.rightForearm = -0.5;
        p.air = 52 * jump; p.plant = jump > 0.02 ? 'none' : 'both'; return flatten(p);
      }
      case 'tackle': { // sliding tackle: body rotates back to the ground, lead leg extended along it
        const p = base(), r = p.rot; const k = key([[0, 0], [0.35, 1], [0.8, 1], [1, 0]], t);
        r.pelvis = -1.28 * k; r.torso = -0.15 * k; r.head = 0.45 * k; r.leftThigh = lerp(0, 0.25, k); r.leftShin = lerp(0.05, 0.0, k); r.rightThigh = lerp(0, 0.15, k); r.rightShin = lerp(0.05, 1.7, k);
        p.abd = { leftUpperArm: 0.9 * k, rightUpperArm: 0.9 * k }; r.leftForearm = -0.4; r.rightForearm = -0.4;
        p.plant = 'body'; p.dx = 22 * k; return flatten(p);
      }
      case 'down': { // v403: knocked down, lying on the back with the limbs loose (replaces the old flat 'down' sprite)
        const p = base(), r = p.rot, b = Math.sin(t * TAU) * 0.03; r.pelvis = -1.5; r.torso = -0.12; r.head = 0.5;
        r.leftThigh = 0.35 + b; r.rightThigh = 0.12 - b; r.leftShin = 0.95; r.rightShin = 0.4; p.abd = { leftUpperArm: 1.05, rightUpperArm: 0.7 }; r.leftForearm = -0.3; r.rightForearm = -0.55;
        p.plant = 'body'; p.dx = 0; return flatten(p);
      }
      case 'stumble': { const p = gait(0.2, WALK); const k = Math.sin(t * Math.PI); p.rot.torso = 0.55 * k; p.rot.head = 0.15 * k; p.abd = { leftUpperArm: 0.8 * k, rightUpperArm: 0.75 * k }; p.rot.rightThigh = -0.7 * k; p.rot.rightShin = 0.6 * k; return flatten(p); }
      case 'celebrate': {
        const p = base(), r = p.rot, b = Math.abs(Math.sin(t * TAU * 2)); const up = sstep(0, 0.15, t);
        p.abd = { leftUpperArm: 2.6 * up + 0.15 * Math.sin(t * TAU * 4), rightUpperArm: 2.6 * up - 0.15 * Math.sin(t * TAU * 4) }; r.leftForearm = -0.2; r.rightForearm = -0.2; r.torso = -0.08 * up; r.head = -0.1 * up;
        r.leftThigh = 0.1 * b; r.rightThigh = -0.1 * b; r.leftShin = 0.5 * b; r.rightShin = 0.5 * b; p.air = 26 * b; p.plant = b > 0.1 ? 'none' : 'both'; return flatten(p);
      }
      case 'gk-ready': {
        const p = base(), r = p.rot, b = Math.sin(t * TAU * 2) * 0.04; p.dy = 1.2 * Math.sin(t * TAU * 2); p.dx = 1.6 * Math.sin(t * TAU); p.headYaw = 0.25 * Math.sin(t * TAU + 1);
        r.leftThigh = -0.42; r.rightThigh = 0.34; r.leftShin = 0.95 + b; r.rightShin = 0.85 - b; r.torso = 0.32; r.head = -0.2; r.leftUpperArm = -0.35; r.rightUpperArm = -0.35; p.abd = { leftUpperArm: 0.85, rightUpperArm: 0.85 }; r.leftForearm = -0.7; r.rightForearm = -0.7; return flatten(p);
      }
      case 'gk-dive': {
        const d = o.dive || 1, p = base(), r = p.rot; const k = key([[0, 0], [0.26, 1], [0.78, 1], [0.92, 0.34], [1, 0]], t);
        r.pelvis = d * 1.4 * k; r.torso = d * 0.1 * k; r.leftUpperArm = -2.9 * k; r.rightUpperArm = -2.9 * k; p.abd = { leftUpperArm: 0.15 * k, rightUpperArm: 0.15 * k }; r.leftForearm = -0.1 * k; r.rightForearm = -0.1 * k;
        r.leftThigh = -0.2 * k; r.rightThigh = 0.25 * k; r.leftShin = 0.5 * k; r.rightShin = 0.6 * k; p.plant = 'body'; p.dx = d * 18 * k;
        p.air = (o.high ? 15 : 4) * Math.sin(Math.PI * Math.min(1, t / 0.47));
        if (t >= 0.78) {
          const ready = P.get('gk-ready', 0, o);
          for (const n of Object.keys(ready.rot)) r[n] = (r[n] || 0) + (1-k) * ready.rot[n];
          if (t >= 1) return ready;
        } return flatten(p);
      }
      case 'gk-catch': { const p = P.get('gk-ready', t, o); const k = key([[0, 0], [0.5, 1], [1, 0.6]], t); p.rot.leftUpperArm = -1.9 * k - 0.35 * (1 - k); p.rot.rightUpperArm = p.rot.leftUpperArm; p.abd = { leftUpperArm: 0.25, rightUpperArm: 0.25 }; p.rot.torso = 0.1; p.rot.leftForearm = -0.3; p.rot.rightForearm = -0.3; return p; }
      case 'gk-parry': { const p = P.get('gk-ready', t, o); const k = Math.sin(t * Math.PI); p.rot.leftUpperArm = -2.1 * k - 0.35; p.rot.rightUpperArm = -0.35; p.abd = { leftUpperArm: 0.5, rightUpperArm: 0.85 }; p.rot.torso = 0.1 + 0.2 * k; return p; }
      default: return P.get('idle', t, o);
    }
  };
  root.Rig2DPoses = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
