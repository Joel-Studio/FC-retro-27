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

  P.contact = { shoot: 0.5, pass: 0.46, 'through-pass': 0.46, lob: 0.5, header: 0.55, tackle: 0.4, 'first-touch': 0.35, dribble: 0.25 };

  P.get = function (name, t, o) {
    o = o || {}; const sp = clamp(o.speed === undefined ? 0.5 : o.speed, 0, 1);
    switch (name) {
      case 'idle': { const p = base(), b = Math.sin(t * TAU); p.rot.torso = 0.012 * b; p.rot.head = -0.012 * b; p.abd = { leftUpperArm: 0.08 + 0.02 * b, rightUpperArm: 0.08 + 0.02 * b }; p.rot.leftForearm = -0.10; p.rot.rightForearm = -0.10; p.sy = {}; return flatten(p); }
      case 'walk': return gait(t, WALK);
      case 'run': return gait(t, mix(WALK, RUN, clamp(0.35 + sp * 0.65, 0, 1)));
      case 'sprint': return gait(t, SPRINT);
      case 'dribble': { const p = gait(t, mix(WALK, RUN, 0.55)); p.rot.torso += 0.06; p.rot.leftUpperArm *= 0.7; p.rot.rightUpperArm *= 0.7; return flatten(p); }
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
      case 'first-touch': { const p = gait(0.2, WALK); const k = Math.sin(t * Math.PI); p.rot.rightThigh = -0.45 * k; p.rot.rightShin = 0.5 * k; p.rot.torso = -0.05; return flatten(p); }
      case 'header': {
        const p = base(), r = p.rot; const crouch = key([[0, 0], [0.25, 1], [0.45, 0]], t), jump = key([[0.2, 0], [0.5, 1], [0.85, 0]], t), snap = key([[0, 0], [0.35, -0.3], [0.55, 0.5], [0.8, 0.15], [1, 0]], t);
        r.leftThigh = -0.5 * crouch + 0.25 * jump; r.leftShin = 0.9 * crouch + 0.7 * jump; r.rightThigh = -0.4 * crouch - 0.15 * jump; r.rightShin = 0.8 * crouch + 0.5 * jump;
        r.torso = snap; r.head = snap * 0.6; r.leftUpperArm = 0.4 * jump; r.rightUpperArm = 0.4 * jump; p.abd = { leftUpperArm: 0.3 + 0.9 * jump, rightUpperArm: 0.3 + 0.9 * jump }; r.leftForearm = -0.5; r.rightForearm = -0.5;
        p.air = 52 * jump; p.plant = jump > 0.02 ? 'none' : 'both'; return flatten(p);
      }
      case 'tackle': { // sliding tackle: body rotates back to the ground, lead leg extended along it
        const p = base(), r = p.rot; const k = key([[0, 0], [0.35, 1], [0.8, 1], [1, 0]], t);
        r.pelvis = -1.28 * k; r.torso = -0.15 * k; r.head = 0.45 * k; r.leftThigh = lerp(0, 0.25, k); r.leftShin = lerp(0.05, 0.0, k); r.rightThigh = lerp(0, 0.15, k); r.rightShin = lerp(0.05, 1.7, k);
        p.abd = { leftUpperArm: 0.9 * k, rightUpperArm: 0.9 * k }; r.leftForearm = -0.4; r.rightForearm = -0.4;
        p.plant = 'body'; p.dx = 22 * k; return flatten(p);
      }
      case 'stumble': { const p = gait(0.2, WALK); const k = Math.sin(t * Math.PI); p.rot.torso = 0.55 * k; p.rot.head = 0.15 * k; p.abd = { leftUpperArm: 1.3 * k, rightUpperArm: 1.2 * k }; p.rot.rightThigh = -0.7 * k; p.rot.rightShin = 0.6 * k; return flatten(p); }
      case 'celebrate': {
        const p = base(), r = p.rot, b = Math.abs(Math.sin(t * TAU * 2)); const up = sstep(0, 0.15, t);
        p.abd = { leftUpperArm: 2.6 * up + 0.15 * Math.sin(t * TAU * 4), rightUpperArm: 2.6 * up - 0.15 * Math.sin(t * TAU * 4) }; r.leftForearm = -0.2; r.rightForearm = -0.2; r.torso = -0.08 * up; r.head = -0.1 * up;
        r.leftThigh = 0.1 * b; r.rightThigh = -0.1 * b; r.leftShin = 0.5 * b; r.rightShin = 0.5 * b; p.air = 26 * b; p.plant = b > 0.1 ? 'none' : 'both'; return flatten(p);
      }
      case 'gk-ready': {
        const p = base(), r = p.rot, b = Math.sin(t * TAU) * 0.04;
        r.leftThigh = -0.42; r.rightThigh = 0.34; r.leftShin = 0.95 + b; r.rightShin = 0.85 - b; r.torso = 0.32; r.head = -0.2; r.leftUpperArm = -0.35; r.rightUpperArm = -0.35; p.abd = { leftUpperArm: 0.85, rightUpperArm: 0.85 }; r.leftForearm = -0.7; r.rightForearm = -0.7; return flatten(p);
      }
      case 'gk-dive': {
        const d = o.dive || 1, p = base(), r = p.rot; const k = key([[0, 0], [0.3, 1], [0.7, 1], [1, 0.9]], t);
        r.pelvis = d * 1.4 * k; r.torso = d * 0.1 * k; r.leftUpperArm = -2.9 * k; r.rightUpperArm = -2.9 * k; p.abd = { leftUpperArm: 0.15 * k, rightUpperArm: 0.15 * k }; r.leftForearm = -0.1 * k; r.rightForearm = -0.1 * k;
        r.leftThigh = -0.2 * k; r.rightThigh = 0.25 * k; r.leftShin = 0.5 * k; r.rightShin = 0.6 * k; p.plant = 'body'; p.dx = d * 18 * k; p.air = 0; return flatten(p);
      }
      case 'gk-catch': { const p = P.get('gk-ready', t, o); const k = key([[0, 0], [0.5, 1], [1, 0.6]], t); p.rot.leftUpperArm = -1.9 * k - 0.35 * (1 - k); p.rot.rightUpperArm = p.rot.leftUpperArm; p.abd = { leftUpperArm: 0.25, rightUpperArm: 0.25 }; p.rot.torso = 0.1; p.rot.leftForearm = -0.3; p.rot.rightForearm = -0.3; return p; }
      case 'gk-parry': { const p = P.get('gk-ready', t, o); const k = Math.sin(t * Math.PI); p.rot.leftUpperArm = -2.1 * k - 0.35; p.rot.rightUpperArm = -0.35; p.abd = { leftUpperArm: 0.5, rightUpperArm: 0.85 }; p.rot.torso = 0.1 + 0.2 * k; return p; }
      default: return P.get('idle', t, o);
    }
  };
  root.Rig2DPoses = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
