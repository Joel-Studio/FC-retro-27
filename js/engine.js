/* =============================================================================
 * engine.js  —  1999 Arcade Match Engine (2.5D broadcast view, 3D ball / bodies / cloth nets)
 * -----------------------------------------------------------------------------
 * One simulation powers every mode:
 *   • PLAY    — you control the home side
 *   • CASUAL  — two people (one keyboard or two gamepads), or one vs the CPU
 *   • WATCH   — AI vs AI, rendered (1x / 4.5x speed)
 *   • SIM     — AI vs AI, headless, fast-forwarded to a final score
 *
 * Every stat goes through nrm(): 35 → 0 … 99 → 1, so a 91 is far better than a 60.
 *   Sprint Speed / Acceleration → top speed 5.4 … 10.2 m/s, accel 4.5 … 19.5 m/s²
 *   Agility + Balance            → turning; Dribbling → speed on the ball; Ball Control → first touch, heavy touches
 *   Short / Long Passing, Vision → pass speed, error, through-ball lead; Crossing for crosses
 *   Finishing / Long Shots       → shot error and the power-bar sweet spot; Shot Power → speed; Composure under pressure
 *   Tackles / Interceptions      → reach, success, lanes cut; Aggression → fouls; Strength → body checks (mass)
 *   GK Diving / Reflexes / Handling / Positioning → reach, save chance, catches vs parries, angles
 *   OVR → football brain (iq): 60 = poor decisions and slow reads, 90 = smart runs, marking, shot selection
 *
 * Controls (one player):  Arrows/WASD move · SHIFT sprint
 *   Z / J  pass          (defending: standing tackle)
 *   X / K  shoot, aim with ↑/↓  (defending: slide tackle)
 *   C / L  through ball  (defending: switch player)
 *   V / I  lob, long ball or cross (defending: hold for a team-mate to press)
 *   On the ball every button charges a power bar while held and fires on release.
 * Skill moves (on the ball, hold a direction): Q or SPACE = the player's own signature dribble (3 s cooldown) · E stepover · R body feint (P1: Q Y E R, P2: 7 0 8 9).
 * Two players: P1 WASD + L-Shift, F G H T · P2 arrows + R-Shift, J K L I (or , . / ; and numpad 0-4).
 * Gamepads: A pass, B shoot, X through, Y lob, bumpers / triggers sprint. M cycles the camera (TV / wide / close).
 * ========================================================================== */
window.RUT = window.RUT || {};

(function () {
  'use strict';

  /* v416: the same sums on every device. Browsers round sin, exp, pow... differently in the last digit, and online both players run the same match from the
   * same inputs, so one such digit grew into two different matches ("OUT OF SYNC"). While a v416 match steps, these versions built only from + - * / and sqrt
   * (which every browser rounds the same way) are used. Older recordings keep the browser's own. */
  const NM = window.Math; let DET = false;
  const Math = (() => {
    const HP = 1.5707963267948966, P2 = [1], N2 = [1]; for (let i = 1; i < 1100; i++) { P2[i] = P2[i - 1] * 2; N2[i] = N2[i - 1] / 2; }
    const ks = x => { const z = x * x; return x + x * z * (-0.16666666666666632 + z * (0.00833333333332249 + z * (-0.0001984126982985795 + z * (0.0000027557313707070068 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10))))); };
    const kc = x => { const z = x * x; return 1 - z / 2 + z * z * (0.0416666666666666 + z * (-0.001388888888887411 + z * (0.00002480158728947673 + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11))))); };
    const red = x => { const n = NM.round(x / HP); return [n - 4 * NM.floor(n / 4), (x - n * 1.5707963267341256) - n * 6.077100506506192e-11]; };
    const sin = x => { if (!(x > -1e6 && x < 1e6)) return 0; const [q, y] = red(x); return q === 0 ? ks(y) : q === 1 ? kc(y) : q === 2 ? -ks(y) : -kc(y); };
    const cos = x => { if (!(x > -1e6 && x < 1e6)) return 1; const [q, y] = red(x); return q === 0 ? kc(y) : q === 1 ? -ks(y) : q === 2 ? -kc(y) : ks(y); };
    const exp = x => { if (x !== x) return x; if (x > 709) return Infinity; if (x < -740) return 0; const n = NM.round(x * 1.4426950408889634), y = (x - n * 0.6931471803691238) - n * 1.9082149292705877e-10; let t = 1, a = 1; for (let i = 1; i < 15; i++) { t = t * y / i; a += t; } return n >= 0 ? a * P2[n] : a * N2[-n]; };
    const log = x => { if (x <= 0) return x === 0 ? -Infinity : NaN; if (x === Infinity || x !== x) return x; let e = 0; while (x >= 1.4142135623730951) { x /= 2; e++; } while (x < 0.7071067811865476) { x *= 2; e--; } const f = (x - 1) / (x + 1), z = f * f; let t = f, a = 0; for (let i = 1; i < 26; i += 2) { a += t / i; t *= z; } return 2 * a + e * 0.6931471805599453; };
    const pow = (x, y) => { if (y === 0) return 1; if (y === 1) return x; if (y === 2) return x * x; if (y === 0.5) return NM.sqrt(x); if (x === 0) return y > 0 ? 0 : Infinity; if (y === NM.floor(y) && y > 0 && y < 64) { let a = 1, b = x, n = y; while (n) { if (n & 1) a *= b; b *= b; n >>= 1; } return a; } return x < 0 ? NaN : exp(y * log(x)); };
    const at = x => { const s = x < 0; if (s) x = -x; const v = x > 1; if (v) x = 1 / x; let k = 0; while (x > 0.13) { x = x / (1 + NM.sqrt(1 + x * x)); k++; } const z = x * x; let t = x, a = 0; for (let i = 1; i < 20; i += 2) { a += t / i; t *= -z; } a *= P2[k]; if (v) a = HP - a; return s ? -a : a; };
    const atan2 = (y, x) => { if (x > 0) return at(y / x); if (x < 0) return y >= 0 ? at(y / x) + 3.141592653589793 : at(y / x) - 3.141592653589793; return y > 0 ? HP : y < 0 ? -HP : 0; };
    const hyp = (...v) => { let a = 0; for (let i = 0; i < v.length; i++) a += v[i] * v[i]; return NM.sqrt(a); };
    const D = { sin, cos, exp, log, pow, atan2, atan: at, hypot: hyp, tan: x => sin(x) / cos(x), acos: x => x >= 1 ? 0 : x <= -1 ? 3.141592653589793 : atan2(NM.sqrt(1 - x * x), x), asin: x => x >= 1 ? HP : x <= -1 ? -HP : atan2(x, NM.sqrt(1 - x * x)) }, M = {};
    for (const k of Object.getOwnPropertyNames(NM)) { const f = NM[k], d = D[k]; M[k] = d ? (a, b, c, e) => DET ? (c === undefined ? d(a, b) : e === undefined ? d(a, b, c) : d(a, b, c, e)) : (c === undefined ? (b === undefined ? f(a) : f(a, b)) : e === undefined ? f(a, b, c) : f(a, b, c, e)) : f; }
    M.hypot = (a, b, c) => DET ? (c === undefined ? NM.sqrt(a * a + b * b) : NM.sqrt(a * a + b * b + c * c)) : (c === undefined ? NM.hypot(a, b) : NM.hypot(a, b, c));
    return M;
  })();
  RUT.mexp = x => Math.exp(x);   // for the parts of the match rules that live in other files

  /* ----------------------------- constants ------------------------------- */
  let PITCH_W = 105, PITCH_H = 68, PW2 = 52.5, PH2 = 34;                // the pitch can be resized per match (setPitch): PW2/PH2 are its centre
  const IC_PSC = 3, SH_PSC = 2;                                          // reach and appetite grow with the pitch (a bigger pitch spreads the play, so shots and interceptions would dry up)
  let PSC = 1;                                                           // how much bigger the pitch is than the standard one (linear); used to keep reach and shot appetite in proportion
  let GOAL_HALF = 8.0, GOAL_H = 3.4;      // v425 (JODIO, hx 8): a real-shaped goal, set per match: 11.2 x 3.6 m = 7.32 x 2.44 scaled to the big pitch
  const setGoal = (real, big) => { GOAL_HALF = big ? 6.3 : real ? 5.6 : 8; GOAL_H = big ? 3.95 : real ? 3.6 : 3.4; };      // v469 (JODIO, hx 29): a bigger goal
  //                                  // JODIO's big arcade goal: 16 m wide (twice the old width) and 3.4 m high (v309 raised it to 5.1 m, reverted in v310)
  const LEARN_FIRST = 12, LEARN_EVERY = 12;                           // seconds into the match of the first read of the other side's play, then how often the AI re-reads it
  const DEF_PUSH = 0.1, DEF_LINE = 3, DEF_UP = 4, DEF_HOLD = 0.25, DEF_FOLLOW = 9;   // v91: AI defenders hold a higher line (depth cap and line shift, metres)
  const AI_SHOOT = 1.5;                                                  // AI shot appetite
  const HOT_SHOOT = 0.6, HOT_SKILL = 0.7, HOT_DEFK = 0.8, HOT_TKL = 0.15, HOT_SPREAD = 1.45, HOT_SAVE = 0.04;   // Top 5 "hot" scoring
  let VCAP = 29 / 3.6, VSTEP = 0.0556, JOGK = 0.64;                      // the top speed of the whole game: 29 km/h until hx 20; v451 (JODIO): 38 km/h for 99 pace, 0.3 km/h a point
  const setCap = fast => { VCAP = (fast ? 38 : 29) / 3.6; VSTEP = fast ? 0.0833 : 0.0556; JOGK = fast ? 0.56 : 0.64; };
  const TRX = (typeof window !== 'undefined' && window.__TRX != null) ? window.__TRX : 2, tx2 = m => Math.max(0.05, 1 + (m - 1) * TRX);                // v128: traits and roles act 2x as strongly for AI-driven players (multiplier m becomes 1 + (m-1)*2)
  const PACE = 0.8;                                                      // every player's top speed is scaled by this (JODIO: 20% slower)
  const PITCH_SIZES = { standard: [105, 80], large: [130, 96], huge: [160, 116], colossal: [200, 145] };   // taller than the real 68 m so there is room for the wide goals
  const PITCH_GROW = 1;                // v218 grew pitches 40%; v219 (JODIO: "the tactics board, not the field") back to 1
  function setPitch(w, h) {
    w = clamp(Math.round(w * PITCH_GROW), 70, 280); h = clamp(Math.round(h * PITCH_GROW), 50, 203);
    if (w === PITCH_W && h === PITCH_H) return;
    PITCH_W = w; PITCH_H = h; PW2 = w / 2; PH2 = h / 2; PSC = Math.sqrt(w * h / 8400);
    if (typeof GFX !== 'undefined' && GFX) GFX.ground = null;           // ground and stands are rebuilt for the new size on the next frame
  }
  const PPM = 6;                       // pixels per metre (internal resolution)
  const MARGIN = 6;                    // metres of stands drawn around the pitch
  let VIEW_W = 480; const VIEW_H = 360, VOFF = (360 - 270) / 2;    // logical drawing space (16:9); the canvas itself is 1280x720 and the context is scaled by SC
  const OUT_W = 1440, OUT_H = 1080;   // default size; the real canvas matches the window's aspect at 1080 lines
  let SC = OUT_H / VIEW_H;            // device pixels per logical pixel; drops automatically on slow machines
  const ACTOR_BIG = 1.4;               // players and ball are drawn this much larger than true scale for readability
  const PLAYER_BIG = ACTOR_BIG * 1.0, BALL_BIG = 2.4;   // v407: players back to full size (were 0.9): more visible   // v176 (JODIO, from a real TV frame): players 10% smaller, ball 2x, so the ball is about a fifth of a player's height
  const FORMATION_433 = [              // home side, attacking → (+x)
    [4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [35, 34], [43, 22], [47, 45], [62, 11], [66, 34], [62, 57],
  ];

  /* ------------------------- formations and tactical styles ------------------------- */
  // A formation lists 11 home positions (x metres from own goal, y across a 105x68 pitch; stretched to the real pitch) by slot. Slot 0 is the keeper,
  // slots 1..nDef the back line, nDef+1..fwdFrom-1 the midfield, fwdFrom..10 the forwards. The AI reads roles from these numbers, not from fixed slots.
  const FORMATIONS = {
    '433': { nDef: 4, fwdFrom: 8, pts: FORMATION_433 },
    '442': { nDef: 4, fwdFrom: 9, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [42, 13], [37, 28], [37, 40], [42, 55], [60, 27], [60, 41]] },
    '352': { nDef: 3, fwdFrom: 9, pts: [[4, 34], [20, 17], [18, 34], [20, 51], [40, 5], [33, 34], [44, 22], [44, 46], [40, 63], [62, 26], [62, 42]] },
    '3331': { nDef: 3, fwdFrom: 8, pts: [[4, 34], [24, 16], [22, 34], [24, 52], [38, 20], [34, 34], [38, 48], [50, 34], [62, 10], [66, 34], [62, 58]] },
    '532': { nDef: 5, fwdFrom: 9, pts: [[4, 34], [24, 6], [18, 21], [13, 34], [18, 47], [24, 62], [30, 22], [30, 34], [30, 46], [50, 27], [50, 41]] },
    // v97: more shapes for the club's own formation picker (slot order as in RUT.State.FORMS)
    '4231': { nDef: 4, fwdFrom: 10, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [34, 26], [34, 42], [50, 11], [48, 34], [50, 57], [66, 34]] },
    '451': { nDef: 4, fwdFrom: 10, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [44, 9], [40, 25], [34, 34], [40, 43], [44, 59], [64, 34]] },
    '343': { nDef: 3, fwdFrom: 8, pts: [[4, 34], [22, 17], [19, 34], [22, 51], [40, 8], [36, 26], [36, 42], [40, 60], [60, 11], [66, 34], [60, 57]] },
    '541': { nDef: 5, fwdFrom: 10, pts: [[4, 34], [24, 6], [18, 21], [13, 34], [18, 47], [24, 62], [38, 12], [34, 28], [34, 40], [38, 56], [62, 34]] },
    // v118: the four playbook shapes the game did not have yet (diamond, 3-2-4-1, box, Christmas tree)
    '4121': { nDef: 4, fwdFrom: 9, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [32, 34], [42, 22], [42, 46], [52, 34], [64, 27], [64, 41]] },
    '3241': { nDef: 3, fwdFrom: 10, pts: [[4, 34], [22, 17], [19, 34], [22, 51], [34, 26], [34, 42], [48, 8], [50, 26], [50, 42], [48, 60], [66, 34]] },
    '4222': { nDef: 4, fwdFrom: 9, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [34, 26], [34, 42], [50, 20], [50, 48], [64, 27], [64, 41]] },
    '4321': { nDef: 4, fwdFrom: 10, pts: [[4, 34], [22, 10], [19, 26], [19, 42], [22, 58], [38, 22], [34, 34], [38, 46], [52, 24], [52, 44], [66, 34]] },
    // v444 (JODIO): the 7v7 shapes: keeper, back line, midfield, forwards
    '231': { n7: 1, nDef: 2, fwdFrom: 6, fb: [], pts: [[4, 34], [20, 22], [20, 46], [41, 10], [36, 34], [41, 58], [61, 34]] },
    '321': { n7: 1, nDef: 3, fwdFrom: 6, fb: [1, 3], pts: [[4, 34], [23, 12], [18, 34], [23, 56], [40, 22], [40, 46], [61, 34]] },
    '222': { n7: 1, nDef: 2, fwdFrom: 5, fb: [], pts: [[4, 34], [20, 21], [20, 47], [38, 20], [38, 48], [60, 24], [60, 44]] },
    '213': { n7: 1, nDef: 2, fwdFrom: 4, fb: [], pts: [[4, 34], [20, 22], [20, 46], [36, 34], [57, 11], [62, 34], [57, 57]] },
    '312': { n7: 1, nDef: 3, fwdFrom: 5, fb: [1, 3], pts: [[4, 34], [23, 12], [18, 34], [23, 56], [39, 34], [60, 23], [60, 45]] },
    '132': { n7: 1, nDef: 1, fwdFrom: 5, fb: [], pts: [[4, 34], [18, 34], [37, 11], [33, 34], [37, 57], [59, 24], [59, 44]] },
    '2121': { n7: 1, nDef: 2, fwdFrom: 6, fb: [], pts: [[4, 34], [20, 21], [20, 47], [32, 34], [46, 14], [46, 54], [62, 34]] },
  };
  /* v482 (JODIO): 7v7 is seven outfield players and a keeper, 5v5 is five and a keeper. The eight-man shapes; the seven-man ones above stay for old recordings. */
  Object.assign(FORMATIONS, {
    '331': { n7: 1, nDef: 3, fwdFrom: 7, fb: [], pts: [[4, 34], [21, 14], [18, 34], [21, 54], [43, 9], [36, 34], [43, 59], [61, 34]] },
    '313': { n7: 1, nDef: 3, fwdFrom: 5, fb: [], pts: [[4, 34], [21, 14], [18, 34], [21, 54], [36, 34], [56, 10], [62, 34], [56, 58]] },
    '322': { n7: 1, nDef: 3, fwdFrom: 6, fb: [], pts: [[4, 34], [21, 13], [18, 34], [21, 55], [39, 22], [39, 46], [60, 24], [60, 44]] },
    '232': { n7: 1, nDef: 2, fwdFrom: 6, fb: [], pts: [[4, 34], [19, 23], [19, 45], [42, 9], [35, 34], [42, 59], [60, 24], [60, 44]] },
    '241': { n7: 1, nDef: 2, fwdFrom: 7, fb: [], pts: [[4, 34], [19, 23], [19, 45], [44, 9], [35, 25], [35, 43], [44, 59], [61, 34]] },
    '3121': { n7: 1, nDef: 3, fwdFrom: 7, fb: [], pts: [[4, 34], [21, 14], [18, 34], [21, 54], [32, 34], [47, 12], [47, 56], [62, 34]] },
    '412': { n7: 1, nDef: 4, fwdFrom: 6, fb: [1, 4], pts: [[4, 34], [23, 9], [18, 26], [18, 42], [23, 59], [38, 34], [60, 23], [60, 45]] },
  });
  const F8 = ['331', '313', '322', '232', '241', '3121', '412'], MAP8 = { 433: '313', 442: '232', 4231: '331', 451: '241', 352: '232', 343: '313', 3331: '331', 532: '322', 541: '331', 4121: '3121', 3241: '241', 4222: '322', 4321: '331', 231: '331', 321: '331', 222: '232', 213: '313', 312: '322', 132: '232', 2121: '3121' };
  let EIGHT = true;      // the side is eight men (set per match; old recordings: seven)
  const F7 = ['231', '321', '222', '213', '312', '132', '2121'], MAP7 = { 433: '213', 442: '222', 4231: '231', 451: '231', 352: '132', 343: '213', 3331: '231', 532: '312', 541: '321', 4121: '2121', 3241: '231', 4222: '222', 4321: '231' };
  let SEVEN = false;      // the match being built or played is 7v7 (set per match, like the pitch)
  const posOf = k => { const S = RUT.State, f = k && ((S.FORMS && S.FORMS[k]) || (S.FORMS11 && S.FORMS11[k])); return f ? f.pos : null; };
  /** Which 7v7 shape a side plays: the one its tactic names, else the one its seven cards fit best, else the 7v7 version of its trait's shape. */
  function form7(style, cards) {
    const f = parseTactic(style).form; if (EIGHT) { if (F8.includes(f)) return f; const c = (cards || []).filter(Boolean); if (c.length === 8 && cards.length === 8) { let best = '331', bs = -1; F8.forEach(k => { const p = posOf(k), v = cards.reduce((n, x, i) => n + (!x ? 0 : x.position === p[i] ? 3 : (x.altPositions || []).includes(p[i]) ? 2 : 0), 0); if (v > bs) { bs = v; best = k; } }); return best; }
      if (!f && !parseTactic(style).trait && c.length > 8) return ['331', '313', '3121', '331', '232', '313', '241', '322'][c.reduce((a, x) => a + x.rating * 7 + x.name.length, 0) % 8]; const t = buildTactic(style).formation; return MAP8[f] || MAP8[t] || (F8.includes(t) ? t : '331'); }
    if (F7.includes(f)) return f; const c = (cards || []).filter(Boolean);
    if (c.length === 7 && cards.length === 7) { let best = '231', bs = -1; F7.forEach(k => { const p = posOf(k), v = cards.reduce((n, x, i) => n + (!x ? 0 : x.position === p[i] ? 3 : (x.altPositions || []).includes(p[i]) ? 2 : 0), 0); if (v > bs) { bs = v; best = k; } }); return best; }
    if (!f && !parseTactic(style).trait && c.length > 7) return ['231', '222', '2121', '231', '321', '213', '312', '222'][c.reduce((a, x) => a + x.rating * 7 + x.name.length, 0) % 8];      // a computer side has its own favourite shape
    return MAP7[f] || MAP7[buildTactic(style).formation] || (F7.includes(buildTactic(style).formation) ? buildTactic(style).formation : '231');
  }
  /** Seven men out of a bigger side for a shape: the best one who plays there, for every place. */
  function pick7(cards, form) {
    const N7 = EIGHT ? 8 : 7; if (!cards || cards.length <= N7) return cards; const p = posOf(form) || posOf(EIGHT ? '331' : '231'), left = cards.filter(Boolean).sort((a, b) => b.rating - a.rating), out = new Array(N7).fill(null), take = (i, ok) => { const k = left.findIndex(ok); if (k >= 0) out[i] = left.splice(k, 1)[0]; };
    p.forEach((q, i) => take(i, c => c.position === q)); p.forEach((q, i) => { if (!out[i]) take(i, c => (c.altPositions || []).includes(q)); });
    const grp = q => (/^(CB|LB|RB|LWB|RWB)$/.test(q) ? 1 : /^(ST|CF|LW|RW)$/.test(q) ? 3 : q === 'GK' ? 0 : 2); p.forEach((q, i) => { if (!out[i]) take(i, c => grp(c.position) === grp(q)); }); p.forEach((q, i) => { if (!out[i]) take(i, c => q === 'GK' || c.position !== 'GK'); }); return out;
  }
  const FORM_KEYS = ['433', '442', '4231', '451', '352', '343', '3331', '532', '541', '4121', '3241', '4222', '4321', '231', '321', '222', '213', '312', '132', '2121', '331', '313', '322', '232', '241', '3121', '412'];   // the index is the one-character code in a tactic string ('2-2-2|wings@1' = 4-4-2)
  // Style knobs (all 1 / 0 = the balanced default). line: block shift toward the opponent in metres; width: stretch across the pitch; press: how many
  // players swarm the carrier; pressZone: the own-end share of the pitch in which they press (below it they drop and contain); counterPress: seconds
  // of all-out pressing after losing the ball; vert/shortW/range/eager: passing taste (forward, short, long, keen to pass); targetMan: bonus for passing
  // to forwards; counter: bonus for the quick ball forward in the seconds after winning it; cross: wide carriers in the final third cross; runs: runners
  // in behind; manMark: man-to-man strength; libero: slot that sweeps behind the line; trap: the whole line steps up as one; restGap: how far behind the
  // ball the back line stays while attacking; fbHigh/fbIn: full-backs push up / tuck inside; pivot: the first midfielder drops between the centre-backs;
  // drop9 / inside: the false nine drops deep while the wingers cut in; rotate: seconds between positional swaps; lanes: spread over five vertical
  // lanes (at most two per lane); aggro: how hard they tackle (more fouls and cards); longShot: appetite for shooting from range.
  const TAC_DEF = { name: 'Balanced', blurb: 'The standard 4-3-3.', backFwd: 0, link: 0, formation: '433', line: 0, width: 1, press: 1, pressZone: 1, counterPress: 0, vert: 1, shortW: 1, range: 1, eager: 0, targetMan: 0, counter: 0,
    shoot: 1, cross: 0, runs: 2, runsFwd: false, manMark: 0, libero: 0, trap: false, squeeze: 0.75, restGap: 4, fbSlots: [1, 4], fbHigh: 0, fbIn: 0, pivot: false, drop9: 0, inside: 0, rotate: 0, lanes: false, aggro: 1, longShot: 1 };
  const mkT = o => Object.assign({}, TAC_DEF, o);
  /* The tactics system. A team has 6 tactic points over three bars (Attack, Midfield, Defence, 0..3 each; if one bar has 3 the others
     stop at 2) and one tactical trait (a playing style) that also picks the role every position plays. A tactic is a string "A-M-D|trait",
     for example "3-2-1|longball", so it travels through the net layer like the old style names did. */
  const TACTIC_TRAITS = {
    longball: { name: 'Long ball', blurb: 'Hit it early and long. Poacher on the last defender, wingers sprinting far upfront, a shadow striker behind, holding midfielders.',
      add: { range: 0.6, vert: 0.6, targetMan: 6, cross: 0.25, longShot: 0.3, counter: 0.3 }, set: {},
      roles: { GK: 'gk-stop', CB: 'cb-stop', FB: 'fb-def', DM: 'dm-hold', CM: 'cm-b2b', AM: 'am-sh', W: 'w-run', ST: 'st-poach' } },
    tikitaka: { name: 'Tiki-taka', blurb: 'Short quick passing, a deep pivot, high full-backs and a counter-press after every loss.',
      add: { shortW: 0.5, eager: 3, vert: -0.4, range: -0.3, shoot: -0.1, longShot: -0.4, counterPress: 3, fbHigh: 6 }, set: { pivot: true },
      roles: { GK: 'gk-sweep', CB: 'cb-ball', FB: 'fb-att', DM: 'dm-reg', CM: 'cm-met', AM: 'am-10', W: 'w-inv', ST: 'st-f9' } },
    gegen: { name: 'Gegenpress', blurb: 'Win it back at once: three or four swarm the carrier, then straight vertical passes.',
      add: { press: 2, counterPress: 5, vert: 0.6, aggro: 0.3, restGap: 3, runs: 1 }, set: {},
      roles: { GK: 'gk-sweep', CB: 'cb-stop', FB: 'fb-att', DM: 'dm-des', CM: 'cm-b2b', AM: 'am-sh', W: 'w-run', ST: 'st-prs' } },
    counter: { name: 'Counter-attack', blurb: 'Sit, absorb, then break at pace: fast balls in behind for a channel runner and wide targets.',
      add: { counter: 1, vert: 0.8, range: 0.3, runs: 1, shoot: 0.1, line: -4, pressZone: -0.2 }, set: { runsFwd: true },
      roles: { GK: 'gk-stop', CB: 'cb-stop', FB: 'fb-def', DM: 'dm-des', CM: 'cm-car', AM: 'am-sh', W: 'w-run', ST: 'st-chn' } },
    wings: { name: 'Wing play', blurb: 'Touchline wingers, overlapping wing-backs, crosses for a target man.',
      add: { width: 0.25, cross: 0.5, targetMan: 3, fbHigh: 6, shoot: 0.1 }, set: {},
      roles: { GK: 'gk-stop', CB: 'cb-stop', FB: 'fb-wb', DM: 'dm-reg', CM: 'cm-b2b', AM: 'am-10', W: 'w-trad', ST: 'st-tar' } },
    positional: { name: 'Positional play', blurb: 'Five vertical lanes, at most two players per lane, inverted full-backs and attacks through the half-spaces.',
      add: { shortW: 0.3, eager: 2, vert: -0.2, fbIn: 0.4 }, set: { lanes: true, pivot: true },
      roles: { GK: 'gk-sweep', CB: 'cb-ball', FB: 'fb-inv', DM: 'dm-piv', CM: 'cm-miz', AM: 'am-fw', W: 'w-inv', ST: 'st-2nd' } },
    lowblock: { name: 'Low block', blurb: 'A deep 5-3-2: everybody behind the ball, a sweeper, man-marking, then a quick counter.',
      add: { line: -8, pressZone: -0.3, backFwd: 8, vert: 0.8, range: 0.5, counter: 0.6, aggro: 0.25, manMark: 0.4 }, set: { formation: '532', libero: 3, fbSlots: [1, 5] },
      roles: { GK: 'gk-stop', CB: 'cb-stop', FB: 'fb-def', DM: 'dm-hold', CM: 'cm-met', AM: 'am-sh', W: 'w-def', ST: 'st-tar' } },
    total: { name: 'Total football', blurb: 'Nobody has a fixed position: players rotate and every outfielder joins the attack.',
      add: { rotate: 9, runs: 1, shortW: 0.2 }, set: {},
      roles: { GK: 'gk-sweep', CB: 'cb-hyb', FB: 'fb-att', DM: 'dm-car', CM: 'cm-b2b', AM: 'am-free', W: 'w-inv', ST: 'st-comp' } },
    falsenine: { name: 'False nine', blurb: 'The striker drops into midfield, the wingers cut in and attack the empty box.',
      add: { drop9: 22, inside: 0.7, shortW: 0.2, shoot: -0.1 }, set: {},
      roles: { GK: 'gk-sweep', CB: 'cb-ball', FB: 'fb-att', DM: 'dm-reg', CM: 'cm-miz', AM: 'am-sh', W: 'w-inv', ST: 'st-f9' } },
    highline: { name: 'High line', blurb: 'The whole line steps up as one and traps offside, a sweeper-keeper behind it, a hard press up front.',
      add: { line: 8, press: 1, counterPress: 3, aggro: 0.2 }, set: { trap: true, squeeze: 0.65 },
      roles: { GK: 'gk-sweep', CB: 'cb-ball', FB: 'fb-att', DM: 'dm-piv', CM: 'cm-b2b', AM: 'am-10', W: 'w-run', ST: 'st-prs' } },
  };
  /* v210 (JODIO): FC 27 tactics. A build-up style, a defensive approach, a line height (0..100) and a tactical preset, laid over the plain 2-2-2 side.
     Tactic string "F<build><defence><line 00-99><preset>@<formation>", e.g. "Fsh75p@0" (Possession: Short Passing, High, 75, 4-3-3). The roles of
     the preset reach AI sides through T.roles (by position group); the club's own role + focus per position travels on its cards. */
  const FC_BUILD = {
    b: { name: 'Balanced', blurb: 'Mixes short and direct passing.', add: {} },
    s: { name: 'Short Passing', blurb: 'Patient short passes, players come close to offer.', add: { shortW: 0.5, eager: 3, vert: -0.4, range: -0.3, longShot: -0.3, link: 0.5 }, set: { pivot: true } },
    c: { name: 'Counter', blurb: 'Wins it and goes forward fast, runners break in behind.', add: { counter: 0.9, vert: 0.8, range: 0.3, runs: 1, shoot: 0.1 }, set: { runsFwd: true } },
    l: { name: 'Long Ball', blurb: 'Skips midfield with long balls to the forwards.', add: { range: 0.6, vert: 0.6, targetMan: 5, cross: 0.2, counter: 0.3 } },
  };
  const FC_DEF = {
    b: { name: 'Balanced', ln: 50, blurb: 'A mid block that presses when the ball comes close.', add: {} },
    d: { name: 'Deep', ln: 25, blurb: 'Drops deep and stays compact, little pressing.', add: { pressZone: -0.35, press: -1, counterPress: -2, backFwd: 6, restGap: 4 } },
    h: { name: 'High', ln: 75, blurb: 'Pushes up, squeezes the space and plays offside.', add: { press: 1, counterPress: 3 }, set: { trap: true, squeeze: 0.6 } },
    a: { name: 'Aggressive', ln: 65, blurb: 'Hunts the ball everywhere with hard tackles and a counter-press.', add: { press: 2, counterPress: 5, aggro: 0.3, restGap: 2 } },
  };
  const FC_PRESETS = {
    s: { name: 'Standard', form: '4231', bu: 'b', da: 'b', ln: 50, add: {}, blurb: 'A balanced side that can do a bit of everything.',
      roles: { GK: 'fc-gk:d', CB: 'fc-def:d', FB: 'fc-fb:b', DM: 'fc-dlp:u', CM: 'fc-b2b:b', AM: 'fc-pm:b', W: 'fc-wng:b', ST: 'fc-af:a' } },
    w: { name: 'Wing Play', form: '442', bu: 'b', da: 'b', ln: 50, add: { width: 0.25, cross: 0.5, targetMan: 3, fbHigh: 6 }, blurb: 'Wide wingers and overlapping wing-backs cross for a target forward.',
      roles: { GK: 'fc-gk:d', CB: 'fc-def:d', FB: 'fc-awb:a', DM: 'fc-hold:d', CM: 'fc-b2b:b', AM: 'fc-pm:b', W: 'fc-wng:a', ST: 'fc-tf:a' } },
    p: { name: 'Possession', form: '433', bu: 's', da: 'h', ln: 65, add: { shortW: 0.2, eager: 2 }, set: { lanes: true }, blurb: 'Keep the ball, move it through the lines, win it back high.',
      roles: { GK: 'fc-bpk:u', CB: 'fc-bpd:u', FB: 'fc-iwb:b', DM: 'fc-dlp:u', CM: 'fc-pm:r', AM: 'fc-pm:r', W: 'fc-wpm:b', ST: 'fc-f9:u' } },
    c: { name: 'Counter Attack', form: '4231', bu: 'c', da: 'd', ln: 30, add: {}, blurb: 'Sit deep, then break at pace with runners in behind.',
      roles: { GK: 'fc-gk:d', CB: 'fc-stp:d', FB: 'fc-fb:d', DM: 'fc-hold:d', CM: 'fc-b2b:b', AM: 'fc-ss:a', W: 'fc-if:a', ST: 'fc-af:a' } },
    l: { name: 'Long Ball', form: '442', bu: 'l', da: 'b', ln: 45, add: {}, blurb: 'Hit it long to a target forward and win the second ball.',
      roles: { GK: 'fc-gk:d', CB: 'fc-stp:d', FB: 'fc-fb:d', DM: 'fc-hold:d', CM: 'fc-b2b:b', AM: 'fc-ss:a', W: 'fc-wng:a', ST: 'fc-tf:a' } },
    h: { name: 'High Press', form: '433', bu: 'b', da: 'a', ln: 80, add: {}, set: { trap: true, squeeze: 0.65 }, blurb: 'Everybody presses high and wins the ball near their goal.',
      roles: { GK: 'fc-swk:a', CB: 'fc-stp:a', FB: 'fc-wb:b', DM: 'fc-hold:b', CM: 'fc-b2b:a', AM: 'fc-ss:a', W: 'fc-if:b', ST: 'fc-af:a' } },
    t: { name: 'Tiki-Taka', form: '433', bu: 's', da: 'h', ln: 70, add: { shortW: 0.4, eager: 3, counterPress: 3 }, set: { pivot: true }, blurb: 'Short quick passing triangles and a counter-press after every loss.',
      roles: { GK: 'fc-bpk:u', CB: 'fc-bpd:u', FB: 'fc-fsb:b', DM: 'fc-dlp:u', CM: 'fc-pm:u', AM: 'fc-pm:r', W: 'fc-if:r', ST: 'fc-f9:r' } },
    b: { name: 'Park the Bus', form: '532', bu: 'c', da: 'd', ln: 10, add: { manMark: 0.4, backFwd: 8 }, set: { libero: 3, fbSlots: [1, 5] }, blurb: 'Five at the back, everybody behind the ball, then a long clearance.',
      roles: { GK: 'fc-gk:d', CB: 'fc-def:d', FB: 'fc-fb:d', DM: 'fc-chf:d', CM: 'fc-hold:d', AM: 'fc-ss:b', W: 'fc-wm:d', ST: 'fc-tf:b' } },
    x: { name: 'Custom', form: '', bu: 'b', da: 'b', ln: 50, add: {}, blurb: 'Your own mix.', roles: null },
  };
  const TAC_MAXPTS = 6, TAC_GAIN = 1.5;
  /** Normalise points: each bar 0..3, the total at most 6, and a bar on 3 keeps the others at 2 or less. */
  function tacFix(a, m, d) {
    let v = [a, m, d].map(x => clamp(Math.round(+x || 0), 0, 3));
    if (v.includes(3)) { const k = v.indexOf(3); v = v.map((x, i) => i === k ? 3 : Math.min(x, 2)); }
    while (v[0] + v[1] + v[2] > TAC_MAXPTS) { const k = v.indexOf(Math.max(...v)); v[k]--; }
    return v;
  }
  function parseTactic(spec) {
    spec = String(spec || '');
    let form = '';
    { const k = spec.indexOf('@'); if (k >= 0) { form = FORM_KEYS[+spec.slice(k + 1)] || ''; spec = spec.slice(0, k); } }      // '@n': the club's chosen formation
    { const f = /^F([bscl])([bdha])(\d\d)([a-z])/.exec(spec); if (f) return { a: 2, m: 2, d: 2, trait: '', form, fc: { bu: f[1], da: f[2], ln: +f[3], pr: FC_PRESETS[f[4]] ? f[4] : 'x' } }; }
    if (TACTIC_TRAITS[spec]) spec = '2-2-2|' + spec;
    const [pts, tr] = spec.split('|'), n = (pts || '').split('-');
    const v = n.length === 3 ? tacFix(n[0], n[1], n[2]) : [2, 2, 2];
    return { a: v[0], m: v[1], d: v[2], trait: TACTIC_TRAITS[tr] ? tr : '', form };
  }
  const tacSpec = t => (t.fc ? 'F' + t.fc.bu + t.fc.da + String(clamp(Math.round(t.fc.ln), 0, 99)).padStart(2, '0') + (t.fc.pr || 'x') : t.a + '-' + t.m + '-' + t.d + '|' + (t.trait || '')) + (t.form && FORM_KEYS.indexOf(t.form) >= 0 ? '@' + FORM_KEYS.indexOf(t.form) : '');
  const _tacCache = {};
  /** The engine knobs for a tactic string. Attack = high line, runs in behind, shots, quick forward balls; Midfield = short passing, the forwards come
      deep to play; Defence = low block, little pressing, and the attackers drop back as well when the ball is lost. */
  function rawTactic(P0) {
    if (P0.fc) {   // v210: FC 27 tactic: the plain side, then build-up, defensive approach, line height and the preset's own touches
      const T = rawTactic({ a: 2, m: 2, d: 2, trait: '' }), f = P0.fc;
      [FC_BUILD[f.bu], FC_DEF[f.da], FC_PRESETS[f.pr]].forEach(x => { if (!x) return; Object.keys(x.add || {}).forEach(k => { T[k] = (T[k] || 0) + x.add[k]; }); Object.assign(T, x.set || {}); });
      T.line = (clamp(f.ln, 0, 99) - 50) / 50 * 12;
      T.pressZone = clamp(T.pressZone, 0.3, 1); T.press = clamp(Math.round(T.press), 1, 5); T.shortW = clamp(T.shortW, 0.7, 2);
      return T;
    }
    const { a, m, d } = P0, tt = TACTIC_TRAITS[P0.trait], T = Object.assign({}, TAC_DEF);
    T.line = 5 * (a - 2) - 7 * (d - 2);
    T.width = 1 + 0.06 * (a - 2) - 0.04 * (d - 2);
    T.pressZone = [1, 1, 0.85, 0.4][d];
    T.press = clamp(2 + 0.5 * (a - 2) + 0.5 * (m - 2) - 0.5 * (d - 2), 1, 4);
    T.counterPress = clamp(2 + 2 * (a - 2) + (m - 2) - 3 * (d - 2), 0, 9);
    T.runs = [0, 1, 2, 3][a]; T.runsFwd = a === 3;
    T.counter = [0, 0.3, 0.6, 1.1][a]; T.shoot = 1 + 0.07 * (a - 2); T.fbHigh = [0, 0, 4, 10][a];
    T.vert = clamp(1 + 0.15 * (a - 2) - 0.25 * (m - 2), 0.5, 2.2);
    T.shortW = [0.9, 1, 1.2, 1.5][m]; T.eager = [0, 0, 0, 1][a] + [0, 1, 2, 4][m];
    T.pivot = m >= 2; T.lanes = m === 3; T.drop9 = [0, 0, 8, 18][m]; T.inside = [0, 0, 0.2, 0.5][m]; T.link = [0, 0, 0.5, 1][m];
    T.backFwd = [0, 0, 3, 14][d]; T.restGap = [2, 3, 6, 10][d]; T.aggro = 1 + 0.08 * (d - 2) + 0.05 * (a - 2);
    if (tt) {
      Object.keys(tt.add).forEach(k => { T[k] = (T[k] || 0) + tt.add[k]; });
      Object.assign(T, tt.set);
      T.pressZone = clamp(T.pressZone, 0.3, 1); T.press = clamp(Math.round(T.press), 1, 5); T.shortW = clamp(T.shortW, 0.7, 2);
    }
    return T;
  }
  const GAIN_KEYS = ['line', 'width', 'press', 'pressZone', 'counterPress', 'vert', 'shortW', 'range', 'eager', 'targetMan', 'counter', 'cross', 'runs', 'fbHigh', 'fbIn', 'backFwd', 'restGap', 'drop9', 'inside', 'link', 'aggro', 'longShot', 'manMark', 'shoot'];
  function buildTactic(spec, gain) {
    const P0 = parseTactic(spec), key = tacSpec(P0) + (gain ? '#' + gain : '') + (SEVEN ? EIGHT ? '~8' : '~7' : '');
    if (_tacCache[key]) return _tacCache[key];
    const { a, m, d } = P0, tt = TACTIC_TRAITS[P0.trait], T = rawTactic(P0), B0 = rawTactic(parseTactic('2-2-2|'));
    // v94: tactics are felt, not hinted at: every knob's distance from the plain 2-2-2 side is stretched by half again (line height, width, press, directness, crosses, runs...)
    GAIN_KEYS.forEach(k => { if (typeof T[k] === 'number' && typeof B0[k] === 'number') T[k] = B0[k] + (T[k] - B0[k]) * (gain || TAC_GAIN); });
    T.width = clamp(T.width, 0.8, 1.4); T.pressZone = clamp(T.pressZone, 0.25, 1); T.press = clamp(Math.round(T.press), 1, 5); T.vert = clamp(T.vert, 0.4, 2.8); T.shortW = clamp(T.shortW, 0.6, 2.4);
    T.counterPress = clamp(T.counterPress, 0, 12); T.runs = clamp(Math.round(T.runs), 0, 4); T.restGap = Math.max(1, T.restGap); T.shoot = clamp(T.shoot, 0.7, 1.5); T.cross = clamp(T.cross, 0, 1.2); T.backFwd = Math.max(0, T.backFwd); T.eager = Math.max(0, T.eager); T.fbHigh = Math.max(0, T.fbHigh);
    T.name = (tt ? tt.name : 'Balanced') + ' ' + a + '-' + m + '-' + d;
    T.blurb = (tt ? tt.blurb + ' ' : '') + 'Attack ' + a + ', Midfield ' + m + ', Defence ' + d + '.';
    T.roles = tt ? tt.roles : null; T.spec = key.replace('~7', '');
    if (P0.fc) {
      const f = P0.fc, pr = FC_PRESETS[f.pr];
      T.name = pr.name + ' · ' + FC_BUILD[f.bu].name + ' · ' + FC_DEF[f.da].name + ' ' + f.ln;
      T.blurb = (f.pr !== 'x' ? pr.blurb + ' ' : '') + 'Build-up: ' + FC_BUILD[f.bu].blurb + ' Defence: ' + FC_DEF[f.da].blurb + ' Line height ' + f.ln + '.';
      T.roles = pr.roles || FC_PRESETS.s.roles; T.fc = f;
    }     // an AI side keeps its 4-3-3 (its cards are picked for it); the club's preset changes the club's own formation, which comes in as '@'
    if (P0.fc && P0.form && FORMATIONS[P0.form]) { T.formation = P0.form; T.formKey = P0.form; }
    if (P0.fc && T.formation !== '532') { T.libero = TAC_DEF.libero; T.fbSlots = TAC_DEF.fbSlots; }     // the sweeper / wing-back slots of Park the Bus only fit its 5-3-2
    if (P0.form && FORMATIONS[P0.form]) { T.formation = P0.form; T.formKey = P0.form; }     // the club's own formation beats the trait's shape
    { const F = FORMATIONS[T.formation] || FORMATIONS['433'];      // v444: a 7v7 match only knows the 7v7 shapes, Rush and old recordings only the others
      if (SEVEN) { if (EIGHT ? !F8.includes(T.formation) : !F.n7 || F8.includes(T.formation)) T.formation = EIGHT ? MAP8[T.formation] || '331' : MAP7[T.formation] || '231'; T.formKey = T.formation; T.fbSlots = FORMATIONS[T.formation].fb; T.libero = 0; T.pivot = T.formation === '2121' || T.formation === '3121'; T.fbHigh = Math.min(T.fbHigh, 5); if (!(T.rotate > 0)) T.rotate = 12; T.eager += 1.5; }
      else if (F.n7) { T.formation = '433'; T.formKey = ''; } }
    return (_tacCache[key] = T);
  }
  const PS = n => n; // readability helper for PlayStyle names
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** v306 (JODIO): AI balancer. The last 10 results against the AI set a level from -1 (you keep losing: the AI eases off, down to 4 overall) to +1 (you keep winning: the AI gets up to 7 overall stronger).
   *  A history of 0.6 (win = 1, draw = 0.5, loss = 0) is the target: a win in about 3 of 5. Fewer than 3 results: no change. */
  const AI_RATING_LIFT = true;   // v314 (JODIO): the rating boosts (Top 5 level and balancer) are back, but only for the AI side that plays against a human, never for the human's own team or AI against AI
  const AIBal = {
    TARGET: 0.5, WINDOW: 10,   // v315 (JODIO): harsher, a win rate of 1 in 2 already pushes the AI up
    level(hist) { const h = (hist || []).slice(-this.WINDOW); if (h.length < 3) return 0; const avg = h.reduce((x, y) => x + y, 0) / h.length; return clamp((avg - this.TARGET) * 5.2, -1, 1); },
    add(level) { return level > 0 ? 10.4 * level : 3 * level; },
    /** v309 (JODIO): short window. When you win 2 or more of your last 3 games the AI plays smarter (0..1): more chances in the box, more goals from them, shots from range when it has no pass. */
    pressure(hist) { const h = (hist || []).slice(-3); if (h.length < 2) return 0; const avg = h.reduce((x, y) => x + y, 0) / h.length; return clamp((avg - 0.5) * 3.12, 0, 1); },
    push(hist, r) { const h = (hist || []).concat([r]); return h.slice(-this.WINDOW); },
    lift(cards, add) { if (!AI_RATING_LIFT) return cards; return cards.map(c => { if (!c || !add) return c; const nr = clamp(Math.round(c.rating + add), 40, 99); if (nr === c.rating) return c; const k = nr / c.rating, up = v => clamp(Math.round(v * k), 1, 99), face = {}, sub = {};
      Object.keys(c.face || {}).forEach(x => { face[x] = up(c.face[x]); }); Object.keys(c.sub || {}).forEach(x => { sub[x] = up(c.sub[x]); }); return Object.assign({}, c, { rating: nr, face, sub }); }); },
  };
  RUT.AIBal = AIBal;
  const len = (x, y) => Math.sqrt(x * x + y * y);
  const dist = (a, b) => len(a.x - b.x, a.y - b.y);
  /** Any attribute → 0..1 (35 → 0, 99 → 1). Every stat drives the engine through this curve, so a 91 is far better than a 60. */
  const nrm = v => clamp(((v == null ? 55 : v) - 35) / 64, 0, 1);
  /** v108: per-team play counters (passes, shots by zone, recoveries, shape...). Cheap, always on: they feed the play-style page, the highlights and the coach's before / after proof. */
  const mkRS = () => ({ pass: 0, fwd: 0, back: 0, long: 0, short: 0, lob: 0, thru: 0, cross: 0, lane: [0, 0, 0], shot: 0, sot: 0, box: 0, edge: 0, far: 0, gBox: 0, gEdge: 0, gFar: 0, skill: 0, tk: 0, tkw: 0, foul: 0, won: 0, wonHigh: 0, lost: 0, lostOwn: 0, save: 0, post: 0, lineS: 0, lineN: 0, widS: 0, widN: 0 });
  /** v108 coach: a set of knob changes ({add:{knob:delta}, set:{}, roles:{GROUP:role}}) laid over a built tactic (a copy), clamped like buildTactic does. */
  function applyCoach(T0, K) {
    const T = Object.assign({}, T0), add = K.add || {};
    Object.keys(add).forEach(k => { T[k] = (typeof T[k] === 'number' ? T[k] : 0) + add[k]; });
    Object.assign(T, K.set || {});
    if (K.roles) T.roles = Object.assign({}, T.roles || {}, K.roles);
    T.width = clamp(T.width, 0.8, 1.45); T.pressZone = clamp(T.pressZone, 0.25, 1); T.press = clamp(Math.round(T.press), 1, 5); T.vert = clamp(T.vert, 0.4, 2.8); T.shortW = clamp(T.shortW, 0.6, 2.4);
    T.counterPress = clamp(T.counterPress, 0, 12); T.runs = clamp(Math.round(T.runs), 0, 4); T.restGap = Math.max(1, T.restGap); T.shoot = clamp(T.shoot, 0.6, 1.8); T.cross = clamp(T.cross, 0, 1.4);
    T.backFwd = Math.max(0, T.backFwd); T.eager = Math.max(0, T.eager); T.fbHigh = Math.max(0, T.fbHigh); T.aggro = clamp(T.aggro, 0.4, 2); T.manMark = clamp(T.manMark, 0, 1); T.longShot = Math.max(0, T.longShot);
    T.range = clamp(T.range, 0.4, 2.2); T.targetMan = Math.max(0, T.targetMan); T.counter = clamp(T.counter, 0, 2); T.link = clamp(T.link, 0, 2); T.drop9 = Math.max(0, T.drop9); T.inside = clamp(T.inside, 0, 1.2); T.fbIn = clamp(T.fbIn, 0, 1.2); T.rotate = Math.max(0, T.rotate);
    T.coach = true; T.name = T.name + ' + Coach';
    return T;
  }

  /* --------------------- pitch condition, ball model, shot assist ------------------ */
  /** roll: rolling resistance (rain makes the ball run on), grip: how much a bounce bites (skids on wet turf), irr: random bounce on a worn pitch. */
  const SURF = {
    dry:  { name: 'Firm & dry', roll: 1,    grip: 1,    bounce: 1,    irr: 0,    slick: 0 },
    wet:  { name: 'Rain',       roll: 0.55, grip: 0.45, bounce: 0.94, irr: 0.02, slick: 1 },
    worn: { name: 'Worn',       roll: 1.35, grip: 0.8,  bounce: 0.9,  irr: 0.16, slick: 0 },
  };
  /** drag / magnus scale air resistance and swerve, mass the weight of a touch, bounce the restitution. */
  const BALLS = {
    match:   { name: 'Match ball', drag: 1,    magnus: 1,    bounce: 1,    mass: 1 },
    classic: { name: 'Classic',    drag: 0.85, magnus: 0.8,  bounce: 0.96, mass: 1.15 },
    light:   { name: 'Light',      drag: 1.2,  magnus: 1.3,  bounce: 1.04, mass: 0.9 },
  };
  /** aim: error cut; power: share of a mistimed power-bar correction; time: how much a mistimed press is softened; win: green window (s). */
  const ASSIST = {
    full:   { aim: 0.5,  power: 0, time: 0.7, win: 0.14, needPress: false },   // v197 (JODIO): full auto picks the side only; the power is whatever you charged
    semi:   { aim: 0.45, power: 0.6,  time: 0.55, win: 0.14, needPress: false },
    manual: { aim: 1,    power: 0,   time: 0,    win: 0.075, needPress: true },
  };

  /* ------------------------------ Player --------------------------------- */
  function makePlayer(card, team, slot, rng, troles, fpos) {
    const s = card.sub, ps = new Set(card.playStyles);
    const pf = {}; card.playStyles.forEach(n => { pf[n.replace(/\+$/, '')] = /\+$/.test(n) ? 1.95 : 0.55; });
    const gt = RUT.GT ? RUT.GT.of(card) : [];
    if (card.position === 'GK') { const gs = card.sub || {}, ga = ((gs.gkDiving || 0) + (gs.gkReflexes || 0) + (gs.gkPositioning || 0) + (gs.gkHandling || 0)) / 4; if (ga >= 90) { const gm = 1.4 + 0.04 * Math.min(9, ga - 90); Object.keys(pf).forEach(k => { pf[k] *= gm; }); } }   // v251 (JODIO): a 90+ keeper gets far more out of his PlayStyles (1.4x at 90, up to 1.76x at 99)   // v148: PlayStyle tier factor (Silver 0.55); v167 (JODIO): PlayStyle+ is 1.5, half as strong again as before
    const isGK = card.position === 'GK' || slot === 0;
    // role play (js/roles.js): his traits with the role of his pitch slot layered on top (a chosen role on the card, else the best fit)
    const rpos = RUT.State && RUT.State.BASE_FORMATION && slot >= 0 && slot < 11 ? (fpos || RUT.State.BASE_FORMATION)[slot] : card.position;   // the labels of the team's own formation (AI sides: 4-3-3)
    // the team's tactical trait picks the role for the position, unless the card has a role of its own chosen for that position group
    const rg = RUT.roleGroup ? RUT.roleGroup(rpos) : null, own = card.role && RUT.ROLE_BY && RUT.roleFits(RUT.ROLE_BY[card.role], rg);
    const chosen = !own && troles && rg && troles[rg] ? troles[rg] : undefined;
    const role = RUT.roleOf ? RUT.roleOf(card, rpos, chosen) : null;
    const tr = RUT.effectiveTags ? RUT.effectiveTags(card, rpos, chosen) : (RUT.traitsFor ? RUT.traitsFor(card) : new Set());   // trait tags (js/traits.js) that steer the AI
    const n = v => clamp(((v == null ? 55 : v) - 35) / 64, 0, 1);   // stat → 0..1
    // top speed (JODIO v85): a 99 sprint speed runs at 29 km/h, the fastest speed anyone can reach, and Mbappé (94) at 28 km/h; 0.2 km/h per point below that, nobody under 18 km/h
    const spd = v => clamp(VCAP - (99 - (v == null ? 55 : v)) * VSTEP, 5.0, VCAP);
    const sprint = spd(s.sprintSpeed);
    // defending catch-up: while chasing a ball carrier, pace counts as 85/80 (x1.0625) of the defender's own stat, so 80 pace can run down 85 pace, 70 can run down 74.4, 90 down 95.6
    const A80 = 4.5 + 15 * Math.pow(n(80), 1.1), defK = isGK ? 1 : spd(Math.min(99, (s.sprintSpeed == null ? 55 : s.sprintSpeed) * 1.0625)) / spd(s.sprintSpeed);
    return {
      defK, card, team, slot, isGK, ps, pf, gt, fpos: rpos, name: card.name.split(' ').slice(-1)[0].toUpperCase(),
      iq: clamp((card.rating - 60) / 30, -0.25, 1.15) + (role && role.fc && RUT.roleFam ? [-0.04, 0.04, 0.08][RUT.roleFam(card, role.key, rpos)] : 0),   // football brain from OVR: 60 → 0 (weak decisions), 90 → 1 (smart); v210: FC 27 role familiarity ++ / + reads the game better, no + a little worse
      x: 0, y: 0, vx: 0, vy: 0, fx: team === 0 ? 1 : -1, fy: 0,
      sprintMax: isGK ? (5.4 + 2.2 * n(s.speed)) * PACE : sprint, jogMax: (isGK ? (5.4 + 2.2 * n(s.speed)) * PACE : sprint) * JOGK,
      accel: (A80 + ((4.5 + 15 * Math.pow(n(s.acceleration), 1.1)) - A80) * 0.6) * (tr.has('brs') ? 1.12 : 1),
      turnAcc: 6 + 22 * n(((s.agility || 60) + (s.balance || 60)) / 2),
      agil: n((s.agility || 60) * 0.65 + (s.balance || 60) * 0.35),      // how quickly he re-aims his run: 0 = heavy, 1 = a dancer
      mass: 66 + 24 * n(s.strength) + 6 * (pf['Bruiser'] || 0),
      tr, role, order: card.order || null, mood: 1, moodT: 20 + rng() * 30, isoT: 0,
      stamina: 100, sprinting: false, moveT: 0,
      cool: { kick: 0, tackle: 0, stun: 0, slide: 0, decide: rng() * 0.3, think: rng() * 0.3, look: 0, skillcd: 0, sigcd: 0, rush: 0, fooled: 0, plant: 0, head: 0, volley: 0, trap: 0, ls: 0 },
      callT: -9, callQ: 0, warnT: -9, sayT: -9,
      trail: [], trailT: 0, anim: 0,
      dive: null, holdT: 0,
    };
  }

  /* ------------------------------- Match --------------------------------- */
  /** v229 (JODIO): in-match substitution. The player in this team's slot takes the new card's body, brain and look; position and match state stay. */
  function subPlayer(team, slot, card) {
    const old = this.players.find(p => p.team === team && p.slot === slot && !p.dummy); if (!old || !card) return false;
    const fk = this.tac[team].formKey, fresh = makePlayer(card, team, slot, this.rng, this.tac[team].roles, posOf(fk));
    if (this.hx >= 15) this.psUp(fresh);
    const out = old.card;
    ['defK', 'card', 'isGK', 'ps', 'pf', 'gt', 'fpos', 'name', 'iq', 'sprintMax', 'jogMax', 'accel', 'turnAcc', 'agil', 'mass', 'tr', 'role', 'order'].forEach(k => { old[k] = fresh[k]; });
    old.stamina = 100; old.mood = 1; old._look = null; old.dive = null;
    this.subs = this.subs || [0, 0]; this.subs[team]++;
    this.log && this.log.push && this.log.push({ t: this.t, type: 'sub', team, out: out.name, in: card.name });
    if (this.cfg.onEvent) try { this.cfg.onEvent({ type: 'sub', team, out: out.name, in: card.name }); } catch (e) { /* ignore */ }
    return true;
  }
  /**
   * @param cfg {
   *   home:{name, cards[11], kit?}, away:{name, cards[11], kit?},
   *   humanTeam: 0 | null, halfSeconds: 90, seed?, onEnd?(result), onEvent?(e)
   * }
   */
  function Match(cfg) {
    this.cfg = cfg; EIGHT = !!cfg.n8; this.n7 = SEVEN = !!cfg.n7 && !cfg.rush && !cfg.duel && !cfg.training; this.quick = !!cfg.rush || this.n7;      // v444 (JODIO): 7v7 with the quick feet of 5v5
    { const sz = Array.isArray(cfg.pitch) ? cfg.pitch : (PITCH_SIZES[cfg.pitch] || PITCH_SIZES.huge), BG = cfg.training && !Array.isArray(cfg.pitch) ? 1.225 : 1; setPitch(sz[0] * BG, sz[1] * BG); setGoal((cfg.hx | 0) >= 8, (cfg.hx | 0) >= 29); setCap((cfg.hx | 0) >= 21); }
    let seed = cfg.seed != null ? cfg.seed : (Math.random() * 1e9) | 0;
    this.bk = (cfg.hx | 0) >= 26 ? 1.5 : 1; this.gkR = [0, 0];
    this.det = DET = (cfg.hx | 0) >= 3;   // v416: device-independent maths
    this.rng = RUT.DB.rng(seed);
    this.seed0 = seed; this.tk = 0; this.rs = [mkRS(), mkRS()]; this._po = -1; this._ls = [null, null]; this.rec = null; this.reel = null;     // v108: recorder / reel state
    this.halfSeconds = cfg.rush ? 60 : cfg.long ? clamp(cfg.long, 60, 400) :      // v434 (JODIO): Champions League and Champions matches are longer
      ((cfg.humans && cfg.humans.length) || cfg.humanTeam === 0 || cfg.humanTeam === 1) && !cfg.train ? 90 : (cfg.halfSeconds || 90);   // v302 (JODIO): every match a person plays is 90 seconds a half (Testing Ground keeps its own clock)
    this.brain = cfg.brain === 'ultra' ? 1 : 0;                           // Ultra mode: the computer players read the game faster and better (same on both sides, so it is part of the match setup)
    this.brainR = this.brain ? 0.6 : 1;
    this.surf = SURF[cfg.surface] || SURF.dry;                            // pitch condition and match ball: part of the match setup (same on both sides online)
    this.ballM = BALLS[cfg.ballModel] || BALLS.match;
    this.assist = ASSIST[cfg.assist] ? cfg.assist : 'semi';
    if (cfg.rush) [cfg.home, cfg.away].forEach((t, ti) => { const c = t.cards, o = c.slice(1, 11).filter(Boolean).sort((a, b) => b.rating - a.rating).slice(0, cfg.n8 ? 5 : 4), k = [c[0]]; const su = ti === 0 && Array.isArray(cfg.rushSetup) && cfg.rushSetup.length === (cfg.n8 ? 5 : 4) ? cfg.rushSetup : null;   // v329 (JODIO): the user picks the 4 outfield players, their pitch slots and orders before a Rush match
      if (su) su.forEach(r => { const cd = r.card || c[r.i]; if (cd && r.slot >= 1 && r.slot <= 10) k[r.slot] = r.order ? Object.assign({}, cd, { order: r.order }) : cd; }); else if (cfg.n8) { const left = o.slice(), lb = RUT.State.BASE_FORMATION, grp = q => (/^(CB|LB|RB|LWB|RWB)$/.test(q) ? 1 : /^(ST|CF)$/.test(q) ? 3 : /^[LR][WM]$/.test(q) ? 4 : 2), S5 = [2, 9, 8, 10, 5], put = f => S5.forEach(sl => { if (k[sl]) return; const j = left.findIndex(x => f(x, lb[sl], sl)); if (j >= 0) k[sl] = left.splice(j, 1)[0]; }); put((x, q) => x.position === q); put((x, q) => (x.altPositions || []).includes(q)); put((x, q) => grp(x.position) === grp(q)); put(() => true); } /* v482: a centre-back, a midfielder, two wingers and a striker, each in his own place */ else [2, 5, 8, 10].forEach((sl, i) => { k[sl] = o[i]; }); t.cards = k; });   // v316 Rush 5v5: a keeper (slot 0) and your four best outfield players in slots 2, 5, 8, 10
    if (this.n7) { const f7 = [cfg.home, cfg.away].map((t, i) => form7((cfg.styles || [])[i], t.cards)); this.f7 = f7; ['home', 'away'].forEach((k, i) => { if (cfg[k].cards.length !== (EIGHT ? 8 : 7)) cfg[k] = Object.assign({}, cfg[k], { cards: pick7(cfg[k].cards, f7[i]) }); }); }
    if (cfg.duel) [cfg.home, cfg.away].forEach(t => { const c = t.cards, k = [c[0]]; k[9] = c[1]; t.cards = k; });   // 1v1 duel: a keeper (slot 0) and one outfield player (slot 9) each
    if (Array.isArray(cfg.balance)) {   // v306: the balancer's lift for the AI sides (levels from AIBal.level, 0 for a human side)
      const b0 = cfg.balance; cfg.home = Object.assign({}, cfg.home, { cards: AIBal.lift(cfg.home.cards, AIBal.add(b0[0] || 0)) }); cfg.away = Object.assign({}, cfg.away, { cards: AIBal.lift(cfg.away.cards, AIBal.add(b0[1] || 0)) });
    }
    {   // v300 (JODIO): AI sides of Top 5 level or higher (smart >= 4: Top 5 Leagues, Champions League) play like players 3-10 overall better, never above 96; the lower the rating the bigger the lift
      const hs0 = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []);
      [cfg.home, cfg.away].forEach((t, ti) => { if (!AI_RATING_LIFT || !t || t._eb || t.smart < 4 || !hs0.length || hs0.includes(ti) || !t.cards) return; t._eb = true;
        const avg0 = t.cards.reduce((x, c) => x + (c ? c.rating : 0), 0) / Math.max(1, t.cards.filter(Boolean).length), cap0 = Math.round(93 + 3 * clamp((avg0 - 76) / 12, 0, 1));   // v309: a weak side is lifted up to 93, a strong one up to 96
        t.cards = t.cards.map(c => { if (!c || c.rating >= cap0) return c; const add = clamp(10 - (c.rating - 70) * 0.35, 3, 10), nr = Math.min(cap0, Math.round(c.rating + add + (t.plus || 0))), k = nr / c.rating, up = v => clamp(Math.round(v * k), 1, 99), face = {}, sub = {};
          Object.keys(c.face || {}).forEach(x => { face[x] = up(c.face[x]); }); Object.keys(c.sub || {}).forEach(x => { sub[x] = up(c.sub[x]); });
          return Object.assign({}, c, { rating: nr, face, sub }); }); });
    }
    this.teams = [cfg.home, cfg.away].map((t, i) => ({
      name: t.name, label: String(t.name || '').replace(/[^\w .'&-]/g, '').trim().slice(0, 9).toUpperCase(), short: (t.short || t.name).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(),
      kit: t.kit || kitFor(t.cards), club: t.club || mainClub(t.cards), dir: i === 0 ? 1 : -1,
    }));
    if (colorClose(this.teams[0].kit[0], this.teams[1].kit[0])) this.teams[1].kit = [this.teams[1].kit[1], this.teams[1].kit[0]];
    if (colorClose(this.teams[0].kit[0], this.teams[1].kit[0])) this.teams[1].kit = ['#222222', '#ffffff'];
    const styles = cfg.styles || ['balanced', 'balanced'];
    this.tac = [0, 1].map(i => buildTactic(styles[i], cfg.tacGain && cfg.tacGain[i]));
    if (this.n7) this.tac = this.tac.map((T, i) => { const f = this.f7[i]; return T.formation === f ? T : Object.assign({}, T, { formation: f, formKey: f, fbSlots: FORMATIONS[f].fb, pivot: f === '2121' || f === '3121' }); });
    if (cfg.coach) [0, 1].forEach(i => { if (cfg.coach[i]) this.tac[i] = applyCoach(this.tac[i], cfg.coach[i]); });      // v108: the club's AI coach instructions (local matches)
          // v103: cfg.tacGain = [club, foe] stretch of the tactic knobs (default 1.5; the club's own tactics run at 3 in local matches)
    {   // computer teams get bolder and more aggressive the better their players are: more pressing, longer and more direct passing, more runs and shots from range
      const hs = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []);
      const boost1 = (t, ti) => {
        if (hs.includes(ti) || !t.cards || !t.cards.length) return;
        const avg = t.cards.reduce((a, c) => a + (c ? c.rating : 60), 0) / t.cards.length, lvl = clamp((avg - 62) / 28, 0, 1), T = this.tac[ti] = Object.assign({}, this.tac[ti]);        // a copy: tactics are shared between teams / matches
        T.level = lvl;
        T.press = clamp(T.press + Math.round(lvl * 1.6), 1, 5); T.counterPress += 0.8 * lvl; T.aggro *= 1 + 0.3 * lvl;
        if (lvl >= 0.28) { T.manMark = Math.max(T.manMark, 0.45 + 0.35 * lvl); }   // League B3 and up: the defenders pick a man each and stick to him
        T.eager += 0.4 * lvl; T.vert += 0.2 * lvl; T.range += 0.25 * lvl; T.counter += 0.4 * lvl; T.longShot *= 1 + 0.25 * lvl; T.shoot *= 1 + 0.15 * lvl;
        if (lvl > 0.55) T.runs = clamp(T.runs + 1, 0, 3);
        if (t.hot > 1) { T.hot = t.hot; T.shoot *= 1 + HOT_SHOOT * (t.hot - 1); T.eager += 0.25 * (t.hot - 1); }   // Top 5 Leagues clubs: far more dangerous against the human side (hot = goal multiplier aimed for)
        if (t.gb > 1) { T.gb = t.gb; T.shoot *= 1 + 0.7 * (t.gb - 1); T.press = clamp(T.press + 1, 1, 5); T.counterPress += 3; T.vert += 0.35; T.eager += 0.6; T.runs = clamp(T.runs + 1, 0, 4); T.counter += 0.5; }                      // v120: Top 5 goal boost (gb 5 = about five times the goals of a normal side)
        if (t.elite) { T.elite = true; T.press = clamp(T.press + 1, 1, 5); T.shoot *= 1.5; T.eager += 0.3; T.runs = clamp(T.runs + 1, 0, 3); }   // League A1: stronger than Legendary Galácticos, ruthless finishers whose shots are always on target
      };
      [cfg.home, cfg.away].forEach(boost1);
      this._rebuildTac = (ti, style) => {   // v261: an AI side that switches its way of playing gets the same boosts a fresh tactic would get
        const T0 = this.tac[ti] = buildTactic(style, cfg.tacGain && cfg.tacGain[ti]); boost1([cfg.home, cfg.away][ti], ti);
        const T = this.tac[ti] = Object.assign({}, this.tac[ti]); T.defSmart = true; T.manMark = Math.max(T.manMark, T.level >= 0.28 ? 0 : 0.45);
        T.runs = clamp(T.runs + 1, 0, 3); T.vert *= 1.1; T.range *= 1.15; T.shoot *= 1.5; T.atk = 1; return T;
      };
    }
    [0, 1].forEach(ti => { const T = this.tac[ti] = Object.assign({}, this.tac[ti]); T.defSmart = true; T.manMark = Math.max(T.manMark, T.level >= 0.28 ? 0 : 0.45); });   // every side's AI defenders (the client's team-mates too) pick a man and stay with him
    // attacking knowledge +50% for every side's AI: more runs, more direct play, longer passing range, more shots, clearer reading of the pass (the passing style itself stays the tactic's: only tiki-taka / positional sides pass short and back)
    [0, 1].forEach(ti => { const T = this.tac[ti]; T.runs = clamp(T.runs + 1, 0, 3); T.vert *= 1.1; T.range *= 1.15; T.shoot *= 1.5; T.atk = 1; });
    this.learn = null;                                                                // Top 5 Leagues clubs study the other side's way of playing and change their tactic to beat it
    [cfg.home, cfg.away].forEach((t, ti) => { if (t && t.learn) { this.learn = this.learn || {}; this.learn[ti] = { sw: !!t.switchTac, trait: String((cfg.styles || [])[ti] || '').split('|')[1] || '', swAt: 0, swN: 0, base: this.tac[ti], prior: t.learn.prior || null, every: t.learn.every || LEARN_EVERY, next: t.learn.every || LEARN_FIRST, log: [], count: 0 }; } });
    if (this.learn) this.scout = [0, 1].map(() => ({ hold: 0, wing: 0, centre: 0, passes: 0, longP: 0, shots: 0, longS: 0, skills: 0, lineS: 0, lineN: 0, preS: 0, preN: 0 }));
    this.lostAt = [-99, -99]; this.wonAt = [-99, -99]; this.nextRot = [9, 12];
    this.shoutT = [-9, -9]; this.shoutK = [{}, {}]; this.gkClaim = [-9, -9]; this.cm = [null, null];
    this.spCfg = cfg.setPieces || [null, null];                            // v95: your corner / free-kick assignments (local matches only; online uses the automatic ones)
    this.players = [];
    // a `smart` side (Top 5 Leagues, 1.5): its reading-of-the-game attributes are raised by half the distance to 99 (vision, composure, reactions, positioning, interceptions, defensive awareness), which in 800+ simulated matches against a same-rated side wins it clearly more (see v84 notes)
    const SMART_KEYS = ['vision', 'composure', 'reactions', 'positioning', 'interceptions', 'defAwareness'];
    const TRAIN_KEYS = { att: ['finishing', 'shotPower', 'dribbling', 'positioning', 'ballControl'], mid: ['shortPassing', 'longPassing', 'vision', 'ballControl', 'stamina'], def: ['standingTackle', 'slidingTackle', 'interceptions', 'defAwareness', 'strength'], gk: ['gkDiving', 'gkReflexes', 'gkHandling', 'gkPositioning'] };
    const HOT_DEF = ['standingTackle', 'slidingTackle', 'interceptions', 'defAwareness', 'reactions', 'positioning'];
    const HOT_KEYS = ['finishing', 'shotPower', 'longShots', 'volleys', 'shortPassing', 'longPassing', 'crossing', 'curve', 'dribbling', 'ballControl', 'agility', 'balance'];
    const smartCards = (t, ti) => ((t.smart > 1 || t.hot > 1 || (cfg.train && cfg.train[ti])) ? t.cards.map(c => { if (!c) return c; const sub = Object.assign({}, c.sub); if (t.smart > 1) SMART_KEYS.forEach(k => { if (sub[k] != null) sub[k] = Math.round(sub[k] + Math.min(1, t.smart - 1) * (99 - sub[k])); });
      if (t.hot > 1 && c.position !== 'GK') HOT_DEF.forEach(k => { if (sub[k] != null) sub[k] = Math.round(sub[k] + Math.min(1, (t.hot - 1) * HOT_SKILL * HOT_DEFK) * (99 - sub[k])); });
      if (t.hot > 1 && !(c.position === 'GK')) HOT_KEYS.forEach(k => { if (sub[k] != null) sub[k] = Math.round(sub[k] + Math.min(1, (t.hot - 1) * HOT_SKILL) * (99 - sub[k])); });
      { const tr = cfg.train && cfg.train[ti], ar = c.position === 'GK' ? 'gk' : /^(CB|LB|RB|LWB|RWB)$/.test(c.position) ? 'def' : /^(ST|CF|LW|RW|CAM|LM|RM)$/.test(c.position) ? 'att' : 'mid';   // v120: training also sharpens the area's own skills
        if (tr && tr[ar]) (TRAIN_KEYS[ar]).forEach(k => { if (sub[k] != null) sub[k] = Math.round(sub[k] + Math.min(0.9, 2 * tr[ar]) * (99 - sub[k])); }); }
      return Object.assign({}, c, { sub }); }) : t.cards);
    [cfg.home, cfg.away].forEach((t, ti) => smartCards(t, ti).forEach((c, i) => this.players.push(makePlayer(c || fallbackCard(i), ti, i, this.rng, this.tac[ti].roles, posOf(this.tac[ti].formKey)))));
    this.sharp = [cfg.home, cfg.away].map(t => (cfg.hx | 0) >= 6 && t && t.sharp > 1 ? t.sharp : 1);      // v420: Top 5, Champions League and Champions sides: 1.5 = decides in two thirds of the time and is that much surer of the best option
    [cfg.home, cfg.away].forEach((t, ti) => { if (t && t.smart > 1.5) this.players.forEach(p => { if (p.team === ti) p.iq = Math.min(1.2, p.iq + 0.3 * (t.smart - 1.5)); }); });   // v94: past 1.5 the football brain itself sharpens (2.0 = +0.15)
    if (this.brain) this.players.forEach(p => { p.iq = Math.min(1.15, p.iq + 0.1); });
    this.lvl = [cfg.home, cfg.away].map(t => clamp((t && t.lvl) || 0, 0, 10));      // v434 (JODIO): how strong a Champions side is, one step more every round: quicker feet and heads, cleaner tackles and passes, better finishing and keeping
    this.kx = [cfg.home, cfg.away].map(t => (cfg.hx | 0) >= 37 && t && t.kx ? t.kx : 0); this.kx.forEach((k, i) => { if (k) { this.sharp[i] += KX_S * k; this.lvl[i] = Math.min(10, this.lvl[i] + KX_L * k); } });      // v478 (JODIO): from the round of 16 on the Champions League computer scores twice as often
    this.players.forEach(p => { const k = this.lvl[p.team]; if (k) { p.sprintMax *= 1 + 0.022 * k; p.jogMax *= 1 + 0.035 * k; p.accel *= 1 + 0.08 * k; p.turnAcc *= 1 + 0.08 * k; } });
    if ((cfg.hx | 0) >= 29) { const hm = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []); if (hm.length) [0, 1].forEach(i => { if (hm.includes(i)) return; this.sharp[i] += 0.25; this.lvl[i] = Math.min(10, this.lvl[i] + 0.5); }); }      // v469 (JODIO: smarter AI): the computer you play against decides quicker and is one half step stronger
    this.sharp = this.sharp.map((v, i) => v * (1 + 0.12 * this.lvl[i]));
    // v120: past smart 2 the side also thinks faster (smart 4 = decisions twice as quick) and its passes find their man more truly
    this.pressMask = cfg.pressMask == null ? 7 : cfg.pressMask;
    this.pressT = Array.isArray(cfg.press) ? [cfg.press[0] || 0, cfg.press[1] || 0] : [0, 0];   // v309 balancer pressure per side
    this.rbT = [cfg.home, cfg.away].map(t => (t && t.rb ? 1 : 0)); this.players.forEach(p => { if (this.rbT[p.team] && !p.isGK) p.iq = Math.min(1.2, p.iq + 0.15); });      // v495 (JODIO): the opponents of a reborn club, see rbDef
    this.uclT = [cfg.home, cfg.away].map(t => !!(t && t.ucl));      // v467 (JODIO): Champions League clubs: every shot on target, passes with 95% less error, better reading and cleaner tackles at the back
    this.smartT = [cfg.home, cfg.away].map(t => (t && t.smart) || 1); this.teamIQ = [cfg.home, cfg.away].map(t => (t && t.teamIQ) || 1); /* v201: Champions League sides play 1.5x more as a team */ this.thinkK = this.smartT.map(v => v > 2 ? 2 / v : 1);
    /* v481 (JODIO): a person's own team. Team-mates get to their place faster and get free (below); a highly rated defender reads the game, gets there and wins the ball more: nothing at 80, all of it from 95. */
    if ((cfg.hx | 0) >= 40) { const hm = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []); [cfg.home, cfg.away].forEach((t, i) => { if (!(hm.includes(i) || t && t.usr)) return; (this.usr = this.usr || [0, 0])[i] = 1; this.players.forEach(p => { if (p.team !== i || p.isGK) return; const df = /^(CB|LB|RB|LWB|RWB|CDM)$/.test(p.card.position), k = df ? clamp(((p.card.rating || 80) - 80) / 15, 0, 1) : 0; p.iq = Math.min(1.2, p.iq + 0.2 * k); p.jogMax *= 1.15; if (k) { p.dfK = k; p.sprintMax *= 1 + 0.04 * k; p.accel *= 1 + 0.15 * k; p.turnAcc *= 1 + 0.15 * k; } }); }); }
    /* v219 (JODIO: "FC 27's hardest AI, for every AI, most for the opponent"). From FC 27's Legendary/Ultimate: faster reactions, less time
       to recover after losing the ball (longer counter-press), a compact block that shifts to the ball side, a back line that drops off when
       the carrier has time (defends the through ball), switching play when the other side crowds one flank, attacking the central zone, and
       calmer finishing. eliteT 0..1 per side: Top 5 / Champions League (smart >= 4) 1, an AI opponent of a human 0.65, the human's own
       AI team-mates 0.35, AI vs AI 0.5. cfg.home/away.elite overrides. */
    { const hs = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []);
      this.humSides = hs; this.eliteT = [cfg.home, cfg.away].map((t, ti) => t && t.elite != null ? t.elite : hs.includes(ti) ? 0.35 : t && t.smart >= 4 ? 1 : hs.length ? 0.65 : 0.5);
      this.thinkK = this.thinkK.map((k, ti) => k * (1 - 0.3 * this.eliteT[ti])); }
    // v118 training: cfg.train[team] = { att, mid, def, gk } (fractions, 0.10 = 10% better AI) lifts the football brain of that area's players
    [0, 1].forEach(t => { const tr = cfg.train && cfg.train[t]; if (!tr) return; this.players.forEach(p => { if (p.team !== t) return; const ps = p.fpos || p.card.position, k = p.isGK ? 'gk' : /^(CB|LB|RB|LWB|RWB)$/.test(ps) ? 'def' : /^(ST|CF|LW|RW)$/.test(ps) ? 'att' : 'mid'; if (tr[k]) { p.iq = Math.min(1.25, p.iq + 2.5 * tr[k]); p.tf = tr[k]; } }); });   // p.tf = trained fraction: sharper positioning (v128)
    [0, 1].forEach(t => { const n = this.players.filter(p => p.team === t && p.tr.has('ldr')).length; if (n) this.players.forEach(p => { if (p.team === t && !p.tr.has('ldr')) p.iq = Math.min(1.15, p.iq + 0.03 * Math.min(2, n)); }); });   // leaders organise the others
    this.ball = { x: PW2, y: PH2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, last: null, noPick: null, noPickT: 0, trail: [], trailType: null, shot: null };
    this.score = [0, 0];
    this.t = 0; this.half = 1;
    this.phase = 'kickoff'; this.phaseT = 1.2; this.kickTeam = 0;
    this.effects = []; this.events = [];
    this.stats = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], tkWon: [0, 0], possession: [0, 0], fouls: [0, 0], corners: [0, 0], cards: [] }; this.pstat = {}; this._lp = [null, null]; this._kp = [null, null];
    this.flow = [0, 0];   // v394: completed-pass streak; a turnover resets it
    this.stoppage = 0; this.added = null; this.advantage = null; this.offsideList = [];
    // human controllers: one per human team. cfg.humans = [0] (you vs AI), [0, 1] (two players), [] (AI vs AI)
    const humans = cfg.humans || (cfg.humanTeam === 0 || cfg.humanTeam === 1 ? [cfg.humanTeam] : []);
    this.ctls = [null, null];
    humans.forEach((t, i) => { this.ctls[t] = newCtl(t, humans.length > 1 ? (i ? 'p2' : 'p1') : 'all', i); });
    this.human = humans.length ? humans[0] : null;
    this.hx = cfg.hx | 0; if (this.hx >= 3 && !(RUT.Brain && (RUT.Brain.ready() || cfg.brainLog))) this.hx = 2;
    if (this.hx >= 15) this.players.forEach(p => this.psUp(p));
    this.brainLog = cfg.brainLog || null; this.minds = [0, 1].map(i => { const m = (cfg.minds && cfg.minds[i]) || {}; return { w: m.w || (RUT.Brain ? RUT.Brain.BASE : [1]), flair: m.flair != null ? m.flair : 1, adapt: (m.adapt || new Array(18).fill(0)).slice(), trace: [], avg: 0 }; });   // v413: the computer plays like a person (pace changes, a look before the pass, picks a lane and commits). Off in simulated results and in older recordings, so those stay exact
    this.cam = { x: PW2, y: PH2 }; this.camMode = CAM_ORDER.includes(cfg.camera) ? cfg.camera : 'tv'; this.gfx = 'auto'; this.tagMode = 2;   // name tags: 0 off, 1 all players, 2 only the ones you control + the ball carrier
    this.speed = 1; this.tempo = 1; this.over = false;
    this.ticker = 'KICK OFF!'; this.tickerT = 3;
    this.training = cfg.training || null;
    if (this.training) { this.halfSeconds = 1e9; this.noOffside = true; this.trainSetup(); this.ticker = 'TESTING GROUND'; }
    else this.setupKickoff(0);
  }

  /** A human controller: its own input, controlled player, shot charge and queued action. */
  function newCtl(team, keys, idx) {
    return { team, keys, idx, input: { up: false, down: false, left: false, right: false, sprint: false }, pad: null,
      controlled: null, queued: null, hold: null, mod: null, strike: null, arm: null, grace: 0, charge: 0, power: 0, pressHeld: false, pendingReceiver: null, manualSwitchT: 0, aim: 0, wd: 0, aimSet: null, mouseAim: false, mouseP: null };
  }

  function mainClub(cards) {
    const counts = {}; cards.forEach(c => { if (c) counts[c.club] = (counts[c.club] || 0) + 1; });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  }
  function kitFor(cards) { return RUT.DB.kitFor(mainClub(cards)); }
  function hex(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
  function colorClose(a, b) { const x = hex(a), y = hex(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 140; }
  function fallbackCard(i) { return RUT.DB.reserves.find(c => c.position === RUT.State.BASE_FORMATION[i]) || RUT.DB.reserves[0]; }

  const P = Match.prototype;
  P.substitute = subPlayer;
  const tl = t => (RUT.i18n && RUT.i18n.lang === 'fr' ? RUT.i18n.t(t) : t);   // French mode: ticker, events, floating texts and scoreboard words
  // older code and tests read these on the match: they map to the first human controller
  ['controlled', 'input', 'queued', 'hold', 'charge', 'power', 'pendingReceiver', 'manualSwitchT'].forEach(k => Object.defineProperty(P, k, {
    get: function () { const c = this.ctls && this.ctls[this.human]; return c ? c[k] : null; },
    set: function (v) { const c = this.ctls && this.ctls[this.human]; if (c) c[k] = v; },
  }));
  P.ctlOf = function (p) { const c = p && this.ctls[p.team]; return c && c.controlled === p ? c : null; };

  /* --------------------------- set pieces -------------------------------- */
  /** v362: the depth band (metres on a 105 m pitch, from his own goal) of the squares a player's role covers, in and out of possession. Cached until his role changes. */
  P.zoneBand = function (p) {
    if (p._zbTr === p.tr && p._zb) return p._zb;
    const f = FORMATIONS[this.tac[p.team].formation].pts[p.slot]; if (!f) return null;
    const X = f[1] / 68 * 100, Y = Math.min(100, f[0] / 64 * 100), ZR = RUT.ZONE_R, ZC = RUT.ZONE_C, out = {};
    [['att', true], ['def', false]].forEach(([k, att]) => {
      const g = RUT.zoneMap(X, Y, p.tr, 'b', false, att); let lo = 1e9, hi = -1e9;
      for (let r = 0; r < ZR; r++) for (let q = 0; q < ZC; q++) if (g[r * ZC + q] >= 0.18) { const zy = (ZR - r - 0.5) / ZR * 100; lo = Math.min(lo, zy - 100 / ZR / 2); hi = Math.max(hi, zy + 100 / ZR / 2); }
      out[k] = hi < lo ? [0, 105] : [Math.max(0, lo) * 0.64, Math.min(100, hi) * 0.64];
    });
    p._zbTr = p.tr; p._zb = out; return out;
  };
  P.homeSpot = function (p, kickoff) {
    if (p.home) return p.home;                                           // testing ground dummies stand where they were put
    const T = this.tac[p.team], f = FORMATIONS[T.formation].pts[p.slot];
    const sx = PITCH_W / 105, sy = PITCH_H / 80;
    let x = f[0] * sx, y = PH2 + (f[1] * 80 / 68 * sy - PH2) * (p.slot ? T.width : 1);   // formations are drawn for 105x68 and stretch with the pitch (and the style's width)
    if (kickoff) x = this.hx >= 42 && this.isBack(p) ? x * 1.45 : Math.min(x * (this.isUp(p) ? 0.86 : 0.5), PW2 - 2);      /* v483: the defenders start where they stay, no sprint up the pitch after the kick-off */
    return p.team === 0 ? { x, y } : { x: PITCH_W - x, y: PITCH_H - y };
  };

  P.setupKickoff = function (team) {
    this.players.forEach(p => { const h = this.homeSpot(p, true); p.x = h.x; p.y = h.y; p.vx = p.vy = 0; p.dive = null; p.cool.stun = 0; p.cool.slide = 0; });
    const b = this.ball;
    Object.assign(b, { x: PW2, y: PH2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, shot: null, trail: [], inNet: null });
    const taker = this.players.find(p => p.team === team && p.slot === 9) || this.players.filter(p => p.team === team && !p.isGK).pop() || this.players.find(p => p.team === team);
    taker.x = PW2 - this.teams[team].dir * 0.8; taker.y = PH2;
    this.giveBall(taker);
    this.phase = 'kickoff'; this.phaseT = 1.0; this.kickTeam = team; this.koT = this.t;
    this.armSet('KICKOFF', team, taker);
  };

  /**
   * Restart rules: until the taker plays the ball he stands still and may only pass (kick-off, throw-in, goal kick and indirect free kick: no shot),
   * and the opponents stay out of the circle round the ball (centre circle at the kick-off, 10 m at corners and free kicks, the box at goal kicks).
   * At the kick-off everybody also stays in his own half. The restriction ends with the taker's first kick (or a safety timeout).
   */
  P.armSet = function (kind, team, taker) {
    const b = this.ball, R = { 'KICKOFF': 12, 'CORNER': 10, 'FREE KICK': 10, 'INDIRECT FREE KICK': 10, 'THROW IN': 4, 'GOAL KICK': 0 };
    this.sp = { kind, team, taker, x: taker.x, y: taker.y, bx: b.x, by: b.y, t: 0, r: R[kind] || 0, noShoot: !(kind === 'CORNER' || kind === 'FREE KICK') };
    this.spAfter = null; this.fkWall = null;
    if (this.hx >= 11 && kind === 'FREE KICK') this.ctls.forEach(c => { if (c) { c.spAim = 0; c.spH = Math.abs((this.teams[team].dir > 0 ? PITCH_W : 0) - b.x) < 40 ? 0.7 : 0.4; c.spCurve = 1; c.spKnuckle = false; c.hold = c.queued = c.strike = null; } });      // v431: a fresh aim for every free kick, and a button held during the foul does not take it
    if (kind === 'CORNER') this.planCorner(team, taker);
    else if (kind === 'FREE KICK') this.planFreeKick(team, taker);
  };
  P.enforceSet = function (dt) {
    const s = this.sp; if (!s) return;
    const b = this.ball; s.t += dt;
    if (b.owner !== s.taker || dist(b, { x: s.bx, y: s.by }) > 3 || s.t > (this.hx >= 12 && s.kind === 'FREE KICK' && this.ctlOf(s.taker) ? 26 : this.hx >= 11 && this.ctls[0] && this.ctls[1] ? 10 : 16)) {
      if (s.plan && b.owner !== s.taker && s.t < 16) { this.spAfter = { plan: s.plan, kind: s.kind, team: s.team, taker: s.taker, until: this.t + 3.2, wall: s.wall }; if (s.wall) { this.fkWall = { players: s.wall, until: this.t + 2.2, jump: this.rng() < 0.6, t0: this.t }; } }
      this.sp = null; return;
    }
    const tk = s.taker; tk.x = s.x; tk.y = s.y; tk.vx = tk.vy = 0; tk.sx = tk.sy = 0; tk.tx = tk.ty = 0;
    this.players.forEach(o => {
      if (o === tk) return;
      if (s.kind === 'KICKOFF') { const d = this.teams[o.team].dir; if ((o.x - PW2) * d > -0.5) { o.x = PW2 - d * 0.5; if (o.vx * d > 0) o.vx = 0; } }     // own half only
      if (o.team === s.team) return;
      if (s.kind === 'GOAL KICK') {
        if (this.inBox(o, s.team)) { const gx = s.team === 0 ? 0 : PITCH_W; o.x = gx + (s.team === 0 ? 1 : -1) * 16.7; o.vx = 0; }
      } else if (s.r && !(o.isGK && (s.kind === 'CORNER' || s.kind === 'FREE KICK' || s.kind === 'INDIRECT FREE KICK'))) {
        let dx = o.x - s.bx, dy = o.y - s.by; const d = len(dx, dy);
        if (d < s.r) { if (d < 0.01) { dx = PW2 > s.bx ? 1 : -1; dy = 0; } const k = s.r / (d < 0.01 ? 1 : d); o.x = clamp(s.bx + dx * k, 0.5, PITCH_W - 0.5); o.y = clamp(s.by + dy * k, 0.5, PITCH_H - 0.5); o.vx *= 0.2; o.vy *= 0.2; }
      }
    });
  };
  /** The computer-controlled taker: waits a moment, then plays a pass (a cross at a corner), since he may not move. */
  P.setTake = function (p) {
    const s = this.sp, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0;
    if (s.t < 0.9 + 0.5 * (1 - clamp(p.iq, 0, 1)) || (s.kind === 'FREE KICK' && s.t < 2.2 && Math.abs(gx - p.x) < 34)) return false;
    if (s.kind === 'THROW IN' && (p.pf['Long Throw'] || 0) && Math.abs(gx - p.x) < 42) {              // v148 Long Throw: a flat, hard throw into the box, to the best header
      let tg = null, ts = -1; this.players.forEach(o => { if (o.team === p.team && o !== p && !o.isGK && this.inBox(o, 1 - p.team)) { const sc = this.aerial(o) - 0.004 * dist(p, o); if (sc > ts) { ts = sc; tg = o; } } });
      if (tg) { this.pass(p, tg, false, { power: 0.9, lob: true }); return true; }
    }
    if (s.kind === 'CORNER' && s.plan && s.roles && this.cornerTake(p)) return true;
    if (s.kind === 'FREE KICK' && s.plan) { const r = this.fkTake(p); if (r) return true; if (r === null) return false; }
    if (s.kind === 'CORNER' && s.plan && s.t < 5) return false;
    let best = null, bs = -1e9;
    this.players.forEach(o => {
      if (o.team !== p.team || o === p || o.isGK) return;
      const d = dist(p, o); if (d < 3 || d > 60) return;
      let open = 1e9; this.players.forEach(q => { if (q.team !== p.team) open = Math.min(open, dist(q, o)); });
      const prog = (o.x - p.x) * dir;
      let sc = Math.min(open, 9) + prog * 0.15 - this.laneBlocked(p, o) * 4 - d * 0.05;
      if (s.kind === 'CORNER') sc = Math.min(open, 8) - Math.abs(gx - o.x) * 0.2 - Math.abs(o.y - PH2) * 0.15;
      if (sc > bs) { bs = sc; best = o; }
    });
    if (!best) return false;
    this.pass(p, best, false, s.kind === 'CORNER' ? { power: 0.8, lob: true } : undefined);
    return true;
  };


  /* ------------------------------------------------------------------------------------------------
   * Set pieces (v95), after EA SPORTS FC 26's corner and free-kick systems.
   * CORNERS: fewer attackers by default (less congested, fewer counters). Attacking assignments: Near Post, Back Post, Target Player, Top of Box
   *   and Defensive Cover (they stay back); a short-corner partner calls for it. Defending assignments: Threat Marker (goal-side of a dangerous
   *   header), Post Watcher (on the line), Near Post, Back Post, and the zonal rest; two attackers stay up for the counter.
   * FREE KICKS: a wall of 2-5 men 9.15 m away (it jumps), the best dead-ball taker (Free Kick Accuracy, Curve, Dead Ball+), a low driven shot at
   *   the far corner or an outside-foot curler over the wall; further out a cross into the box or a quick pass. Throw-ins go to a full-back / winger.
   * ---------------------------------------------------------------------------------------------- */
  P.dead = function (p) {                                                       // dead-ball quality 0..1.2 (corners and free kicks)
    const s = p.card.sub; return nrm(0.5 * (s.fkAccuracy || s.shotPower || 55) + 0.3 * (s.curve || 55) + 0.2 * (s.crossing || 55)) + 0.2 * (p.pf['Dead Ball'] || 0);
  };
  P.pickTaker = function (team, label, bx, by) {
    const cfg = this.spCfg[team], slot = cfg && (label === 'CORNER' ? cfg.ck : label === 'FREE KICK' ? cfg.fk : null);
    const mates = this.players.filter(p => p.team === team && !p.isGK);
    if (slot != null) { const t = mates.find(p => p.slot === slot); if (t) return t; }
    if (label === 'CORNER') return mates.slice().sort((a, c) => (this.dead(c) + 0.25 * (c.tr.has('ck') ? 1 : 0)) - (this.dead(a) + 0.25 * (a.tr.has('ck') ? 1 : 0)))[0];
    if (label === 'FREE KICK') {
      const gX = this.teams[team].dir > 0 ? PITCH_W : 0, d = Math.abs(gX - bx);
      return mates.slice().sort((a, c) => (this.dead(c) + (d < 34 ? 0.25 * (c.tr.has('fk') ? 1 : 0) + 0.002 * (c.card.sub.shotPower || 0) : 0)) - (this.dead(a) + (d < 34 ? 0.25 * (a.tr.has('fk') ? 1 : 0) + 0.002 * (a.card.sub.shotPower || 0) : 0)))[0];
    }
    if (label === 'THROW IN') {                                                  // a full-back or wide man, whoever is nearest on that side
      const wide = mates.filter(p => ['LB', 'RB', 'LM', 'RM', 'LW', 'RW'].indexOf(p.card.position) >= 0);
      const pool = wide.length ? wide : mates;
      const gX = this.teams[team].dir > 0 ? PITCH_W : 0, att = Math.abs(gX - bx) < 45;   // v148: in the attacking half the Long Throw specialist takes it
      const lts = att ? mates.filter(m => (m.pf['Long Throw'] || 0) && Math.hypot(m.x - bx, m.y - by) < 40).sort((a, c) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(c.x - bx, c.y - by)) : [];
      if (lts.length) return lts[0];
      return pool.slice().sort((a, c) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(c.x - bx, c.y - by))[0];
    }
    return null;
  };
  /** Put a player on his spot at once if he is far (dead ball: everybody jogs into position), else he walks the last bit. */
  P.placeAt = function (p, x, y) { const d = Math.hypot(x - p.x, y - p.y); if (d > 6) { const k = (d - 6) / d; p.x += (x - p.x) * k; p.y += (y - p.y) * k; } p.vx = p.vy = 0; };

  P.planCorner = function (team, taker) {
    const b = this.ball, dir = this.teams[team].dir, gx = dir > 0 ? PITCH_W : 0, side = b.y < PH2 ? -1 : 1, plan = new Map();
    const cfg = (this.spCfg[team] && this.spCfg[team].atk) || {}, def = (this.spCfg[1 - team] && this.spCfg[1 - team].def) || {};
    const mates = this.players.filter(p => p.team === team && p !== taker && !p.isGK);
    const used = new Set(), bySlot = k => { const sl = cfg[k]; if (sl == null) return null; const p = mates.find(m => m.slot === sl && !used.has(m)); if (p) used.add(p); return p || null; };
    const rank = (arr, f) => arr.filter(p => !used.has(p)).sort((a, c) => f(c) - f(a));
    const isDef = p => ['CB', 'LB', 'RB', 'CDM'].indexOf(p.card.position) >= 0;
    const covers = [];
    if (cfg.cover) cfg.cover.forEach(sl => { const p = mates.find(m => m.slot === sl && !used.has(m)); if (p) { used.add(p); covers.push(p); } });
    if (this.hx >= 41) { covers.length = 0; used.clear(); mates.forEach(p => { if (this.isBack(p)) { used.add(p); covers.push(p); } }); }      /* v482: the back line stays behind the halfway line, everybody else is in the box */
    else if (!cfg.cover) rank(mates.filter(isDef), p => nrm(p.card.sub.defAwareness) + 0.4 * nrm(p.card.sub.sprintSpeed)).slice(0, this.hx >= 29 && mates.length < 7 ? 1 : 2).forEach(p => { used.add(p); covers.push(p); });      // v469: in 5v5 and 7v7 one man stays back, the others attack the corner
    const take = (k, f) => bySlot(k) || (() => { const p = rank(mates, f)[0]; if (p) used.add(p); return p; })();
    const lkc = this.hx >= 18 && this.lkCorner ? this.lkCorner(team, taker) : null, target = take('target', p => (p === lkc ? 9 : 0) + this.aerial(p) + 0.1 * nrm(p.card.sub.headingAccuracy));
    const back = take('back', p => this.aerial(p) + (isDef(p) ? 0.08 : 0));
    const near = take('near', p => 0.5 * this.aerial(p) + 0.5 * nrm(p.card.sub.positioning) + (p.card.position === 'ST' ? 0.1 : 0));
    const top = take('top', p => nrm(p.card.sub.longShots) + 0.5 * nrm(p.card.sub.shortPassing) + 0.3 * nrm(p.card.sub.composure));
    const rest = rank(mates, p => nrm(p.card.sub.shortPassing)), partner = rest[0], others = rest.slice(1);
    const put = (p, x, y, role, extra) => { if (!p) return; plan.set(p, Object.assign({ x, y, role }, extra || {})); this.placeAt(p, x, y); };
    const sg = gx - dir * 0;
    put(near, gx - dir * 4.5, PH2 + side * 6.2, 'near', { run: [0, 0] });
    put(back, gx - dir * 6, PH2 - side * 5.2, 'back', { run: [0.8, -0.6] });
    put(target, gx - dir * 10.5, PH2 - side * 1.5, 'target', { run: [-1.2, 0.5] });
    put(top, gx - dir * 19.5, PH2 - side * 5, 'top');
    put(partner, b.x - dir * 6.5, b.y + (PH2 - b.y) * 0.12, 'short');
    const edge = [[gx - dir * 24, PH2 + side * 11], [gx - dir * 23, PH2 - side * 12]];
    others.forEach((p, i) => { if (i < 2) put(p, edge[i][0], edge[i][1], 'edge'); else { used.add(p); covers.push(p); } });   // the rest stay back too: fewer men forward, fewer counters
    const cv = [[PW2 - dir * 4, PH2 - 11], [PW2 - dir * 6, PH2 + 11], [PW2 - dir * 10, PH2], [PW2 - dir * 12, PH2 - 20], [PW2 - dir * 12, PH2 + 20]];
    covers.forEach((p, i) => put(p, cv[i % cv.length][0], cv[i % cv.length][1], 'cover'));
    // the defending side
    const dteam = 1 - team, dg = gx, ai9 = this.hx >= 44 && (this.n7 || !!this.cfg.rush) && !this.ctls[dteam], ups = ai9 ? this.upMen(dteam).sort((x, y) => this.aerial(x) - this.aerial(y) || x.slot - y.slot).slice(0, 1) : this.upMen(dteam), dd = this.players.filter(p => p.team === dteam && !p.isGK && !ups.includes(p)), dUsed = new Set();
    const atk = [target, back, near, top].filter(Boolean);
    const dRank = (f) => dd.filter(p => !dUsed.has(p)).sort((a, c) => f(c) - f(a));
    const dBy = k => { const sl = def[k]; if (sl == null) return null; const p = dd.find(m => m.slot === sl && !dUsed.has(m)); if (p) dUsed.add(p); return p || null; };
    ups.forEach(p => { plan.set(p, { x: PW2 - dir * 0.8, y: PH2 + clamp(this.homeY(p), -PH2 + 6, PH2 - 6), role: 'up' }); this.placeAt(p, PW2 - dir * 0.8, plan.get(p).y); });      /* v483: they wait at the halfway line */
    if (ai9) {      /* v490 (JODIO: "make the opponent AI defend more in corner kicks"): only one man stays up. First a man on every attacker in the box, goal-side and close; then the near post, the middle of the six-yard box and the edge */
      const pl9 = (p, x, y, role, extra) => { dUsed.add(p); plan.set(p, Object.assign({ x, y, role }, extra || {})); this.placeAt(p, x, y); }, H = [target, back, near, top].filter(Boolean).sort((a, c) => this.aerial(c) - this.aerial(a)), D = dd.slice().sort((a, c) => this.aerial(c) - this.aerial(a) || a.slot - c.slot), nz = D.length > 4 ? 2 : 1, Z = [[dg - dir * 3.4, PH2 + side * 3.6, 'nearD'], [dg - dir * 5.2, PH2 - side * 1, 'zone'], [dg - dir * 17, PH2 + side * 3, 'edgeD'], [dg - dir * 0.8, PH2 - side * 6, 'post']];
      const best = D.shift(); if (best) pl9(best, Z[1][0], Z[1][1], 'zone', { hunt: 1 }); H.forEach((m, i) => { if (D.length > nz - 1 || i < 2 && D.length) pl9(D.shift(), m.x, m.y, 'mark', { mark: m, hunt: 1 }); }); [Z[0], Z[2], Z[3]].forEach(z => { if (D.length) pl9(D.shift(), z[0], z[1], z[2], z[2] === 'edgeD' ? null : { hunt: 1 }); });
      this.sp.plan = plan; this.sp.roles = { target, back, near, top, short: partner }; return;
    }
    const postA = dBy('postA') || (() => { const p = dRank(p => -this.aerial(p))[0]; if (p) dUsed.add(p); return p; })();
    const postB = dBy('postB') || (() => { const p = dRank(p => -this.aerial(p) + 0.01 * nrm(p.card.sub.reactions))[0]; if (p) dUsed.add(p); return p; })();
    const nearD = dBy('near') || (() => { const p = dRank(p => this.aerial(p) * 0.6 + nrm(p.card.sub.standingTackle) * 0.4)[0]; if (p) dUsed.add(p); return p; })();
    const backD = dBy('back') || (() => { const p = dRank(p => this.aerial(p) * 0.6 + nrm(p.card.sub.standingTackle) * 0.4)[0]; if (p) dUsed.add(p); return p; })();
    const threat = dBy('threat') || (() => { const p = dRank(p => this.aerial(p) + nrm(p.card.sub.strength) * 0.2)[0]; if (p) dUsed.add(p); return p; })();
    const dput = (p, x, y, role, extra) => { if (!p) return; plan.set(p, Object.assign({ x, y, role }, extra || {})); this.placeAt(p, x, y); };
    dput(postA, dg - dir * 0.8, PH2 + side * 6.5, 'post');                           // Post Watcher: on the line by the near post
    dput(postB, dg - dir * 0.8, PH2 - side * 6.5, 'post');                           // and the far post
    dput(nearD, dg - dir * 3.2, PH2 + side * 4, 'nearD');                            // Near Post
    dput(backD, dg - dir * 3.4, PH2 - side * 3.5, 'backD');                          // Back Post
    const hdr = atk.slice().sort((a, c) => this.aerial(c) - this.aerial(a));
    dput(threat, hdr[0] ? hdr[0].x : dg - dir * 9, hdr[0] ? hdr[0].y : PH2, 'mark', { mark: hdr[0] || null });                  // Threat Marker: sticks to the best header
    const zonal = dRank(p => this.aerial(p)), zs = [[dg - dir * 6.5, PH2 + side * 1], [dg - dir * 7.5, PH2 - side * 5], [dg - dir * 9, PH2 + side * 5], [dg - dir * 12, PH2 - side * 1.5]];
    let zi = 0, markI = 1;
    zonal.forEach(p => {
      if (dUsed.has(p)) return;
      if (hdr[markI] && zi < 4 && markI < 3) { dUsed.add(p); const m = hdr[markI++]; dput(p, m.x, m.y, 'mark', { mark: m }); return; }
      if (zi < 4) { dUsed.add(p); dput(p, zs[zi][0], zs[zi][1], 'zone'); zi++; return; }
    });
    const left = dd.filter(p => !dUsed.has(p)), up = [[PW2 - dir * 0, PH2 - 8], [PW2 - dir * 0, PH2 + 8]];
    left.forEach((p, i) => { dUsed.add(p); if (i < 2) dput(p, up[i][0], up[i][1], 'up'); else dput(p, dg - dir * 19, PH2 + (i % 2 ? 7 : -7), 'edgeD'); });    // two stay up for the counter, the rest guard the edge
    this.sp.plan = plan; this.sp.roles = { target, back, near, top, short: partner };
  };

  P.planFreeKick = function (team, taker) {
    const b = this.ball, dir = this.teams[team].dir, gx = dir > 0 ? PITCH_W : 0, gd = Math.hypot(gx - b.x, PH2 - b.y), plan = new Map();
    if (gd > 40 || Math.abs(gx - b.x) < 3) return;                                 // far from goal: a quick restart, no set routine
    const mates = this.players.filter(p => p.team === team && p !== taker && !p.isGK), used = new Set();
    const ups = this.upMen(1 - team), dd = this.players.filter(p => p.team !== team && !p.isGK && !ups.includes(p)); ups.forEach(p => { plan.set(p, { x: PW2 - dir * 0.8, y: PH2 + clamp(this.homeY(p), -PH2 + 6, PH2 - 6), role: 'up' }); this.placeAt(p, PW2 - dir * 0.8, plan.get(p).y); });
    if (this.hx >= 42) mates.filter(p => this.isBack(p)).forEach((p, i) => { used.add(p); plan.set(p, { x: PW2 - dir * 10, y: PH2 + clamp(this.homeY(p), -PH2 + 8, PH2 - 8), role: 'cover' }); this.placeAt(p, PW2 - dir * 10, plan.get(p).y); });
    const wide = Math.abs(b.y - PH2) > 18, n = clamp((gd < 20 ? 5 : gd < 26 ? 4 : gd < 32 ? 3 : 2) - (wide ? 1 : 0), 2, 5);
    // the wall: 9.15 m from the ball on the line to the goal's centre, the tallest defenders, a man a little over the near post
    const ux = (gx - b.x) / gd, uy = (PH2 - b.y) / gd, wx = b.x + ux * 9.2, wy = b.y + uy * 9.2, px = -uy, py = ux;
    const wallers = dd.slice().sort((a, c) => (c.card.details && c.card.details.height || 180) - (a.card.details && a.card.details.height || 180)).slice(0, n);
    wallers.forEach((p, i) => { const off = (i - (n - 1) / 2) * 0.78; const x = wx + px * off, y = wy + py * off; plan.set(p, { x, y, role: 'wall' }); p.x = x; p.y = y; p.vx = p.vy = 0; });
    // attackers: three in the box, a lay-off man beside the taker, one on the edge, two stay back
    const rank = f => mates.filter(p => !used.has(p)).sort((a, c) => f(c) - f(a));
    const put = (p, x, y, role) => { if (!p) return; used.add(p); plan.set(p, { x, y, role }); this.placeAt(p, x, y); };
    const heads = rank(p => this.aerial(p));
    [[gx - dir * 10, PH2 - 6], [gx - dir * 8, PH2 + 1], [gx - dir * 11, PH2 + 7]].forEach(sp => put(heads.shift(), sp[0], sp[1], 'box'));
    put(rank(p => nrm(p.card.sub.shortPassing))[0], b.x - dir * 4 - ux * 0, b.y + (b.y < PH2 ? 5 : -5), 'layoff');
    put(rank(p => nrm(p.card.sub.longShots))[0], gx - dir * 22, PH2 + (b.y < PH2 ? 6 : -6), 'edge');
    mates.filter(p => !used.has(p)).sort((a, c) => (['CB', 'CDM'].indexOf(c.card.position) >= 0 ? 1 : 0) - (['CB', 'CDM'].indexOf(a.card.position) >= 0 ? 1 : 0)).forEach((p, i) => put(p, PW2 - dir * (6 + 3 * i), PH2 + (i % 2 ? 12 : -12), 'cover'));
    // the rest of the defence: markers on the box men, the others hold the edge
    const rest = dd.filter(p => !plan.has(p)), boxMen = mates.filter(p => plan.get(p) && plan.get(p).role === 'box');
    rest.forEach((p, i) => { const m = boxMen[i]; if (m) plan.set(p, { x: m.x, y: m.y, role: 'mark', mark: m }); else plan.set(p, { x: gx - dir * 17, y: PH2 + (i % 2 ? 9 : -9), role: 'edgeD' }); this.placeAt(p, plan.get(p).x, plan.get(p).y); });
    this.sp.plan = plan; this.sp.wall = wallers; this.sp.gd = gd;
  };

  /** A player on a set-piece assignment: walks to his spot (a threat marker stays goal-side of his man); after the kick the runners attack the delivery. */
  P.setPlayMove = function (p, R, sp, after) {
    const b = this.ball, ownG = this.teams[p.team].dir > 0 ? 0 : PITCH_W;
    if (after && R.role !== 'wall') { if (dist(p, b) < 4.2 && b.z < 2.9 && !b.shot) return false; }   // the ball is on him: normal play
    let tx = R.x, ty = R.y, spr = false;
    if (R.mark) { const m = R.mark; tx = m.x + (ownG - m.x) * 0.1; ty = m.y + (PH2 - m.y) * 0.04; spr = after; }
    if (R.hunt) { const m = R.mark; if (m) { const l = len(ownG - m.x, PH2 - m.y) || 1; tx = m.x + (ownG - m.x) / l * 0.9; ty = m.y + (PH2 - m.y) / l * 0.9; spr = after || dist(p, m) > 2; } const lt = after && (b.cross || b.passTo); if (lt && !b.owner) { const d = len(lt.x - p.x, lt.y - p.y); if (d < (R.role === 'zone' || m && lt.p === m ? 16 : 8)) { p._lkSp = this.t + 0.3; tx = lt.x + (ownG - lt.x) * 0.06; ty = lt.y; spr = true; } } }      // he attacks the ball where it comes down
    if (after && R.run && R.role !== 'wall') { const lt = b.cross || b.passTo; if (lt) { tx = lt.x + R.run[0]; ty = lt.y + R.run[1]; spr = true; } }
    this.seek(p, tx, ty, spr);
    if (R.role === 'wall') { this.face(p, b.x - p.x, b.y - p.y); p.tx = p.ty = 0; if (after && this.fkWall && this.fkWall.jump && this.t - this.fkWall.t0 < 0.5) { if (this.hx < 5) p.cool.head = 0.4; else if (p._wj !== this.fkWall.t0) { p._wj = this.fkWall.t0; p.cool.head = 0.5; } } }
    return true;
  };
  /** Free-kick wall: a low shot is stopped by the men in it, one over 2.1 m (2.45 m if they jump) sails over. */
  P.wallCheck = function () {
    const w = this.fkWall, b = this.ball; if (!w) return;
    if (this.t > w.until || b.owner) { this.fkWall = null; return; }
    const top = w.jump && this.t - w.t0 < 0.7 ? 2.45 : 2.1;
    for (const p of w.players) {
      if (len(b.x - p.x, b.y - p.y) < 0.75 && b.z < top && (b.vx * (p.x - b.x) + b.vy * (p.y - b.y)) > -0.5 * 100) {
        this.deflect(p, 0.45); this.fkWall = null; this.say('WALL!'); return;
      }
    }
  };

  /** The computer-controlled corner: short (partner calls for it), low to the top of the box, or a high delivery to the near post, back post or target player. */
  P.cornerTake = function (p) { if (this.hx >= 41 && p._runUp && !p._runUp.go) return true;
    const s = this.sp, R = s.roles || {}, TK = this.tac[p.team], gm = this.gameMode(p.team);
    const ready = (() => { let n = 0, d = 0; s.plan.forEach((r, q) => { if (q.team === p.team && r.role !== 'cover' && r.role !== 'short') { n++; d += dist(q, r); } }); return !n || d / n < 2.6; })();
    if (!ready && s.t < 5) return false;
    const w = { near: 0.24, back: 0.3, target: 0.3, top: 0.1, short: 0.05 };
    if (TK.shortW >= 1.4 || TK.lanes || TK.pivot) w.short += 0.2;
    if (TK.cross >= 0.4) { w.back += 0.1; w.near += 0.1; }
    if (gm > 0) { w.short += 0.15; w.top += 0.1; } else if (gm < 0) { w.short = 0.02; w.target += 0.15; }
    const cs = (this.spCfg[p.team] || {}).cstyle; if (cs && w[cs] != null) w[cs] += 1.6;                 // the coach's call (Tactics > Set pieces)
    const keys = Object.keys(w).filter(k => R[k]); let tot = 0; keys.forEach(k => { tot += w[k]; });
    let r = this.rng() * tot, pick = keys[0]; for (const k of keys) { r -= w[k]; if (r <= 0) { pick = k; break; } }
    if (!pick) return false;
    if (this.hx >= 29 && (pick === 'near' || pick === 'back' || pick === 'target')) {      // v469 (JODIO): the computer's corner: it picks a spot in front of a runner and whips it there
      const t = R[pick], pl = s.plan.get(t), dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, sd = p.y < PH2 ? -1 : 1, at = this.hx >= 41 ? (pick === 'near' ? { x: gx - dir * 7, y: PH2 + sd * 5 } : pick === 'back' ? { x: gx - dir * 7.5, y: PH2 - sd * 6 } : { x: gx - dir * 10, y: PH2 - sd * 0.5 }) : pick === 'near' ? { x: gx - dir * 5.2, y: PH2 + sd * 3.6 } : pick === 'back' ? { x: gx - dir * 6.5, y: PH2 - sd * 5 } : { x: gx - dir * 8.5, y: PH2 - sd * 0.5 };
      if (pl) { this.say('CORNER · ' + { near: 'NEAR POST', back: 'BACK POST', target: 'TARGET MAN' }[pick]); this.pass(p, t, false, { power: 0.9, lob: true, at, whip: 1 }); if (this.hx >= 41) this.ball.ckT = { team: p.team, until: this.t + 2.6, gk: this.rng() < 0.12 }; this.ball.passTo = { p: t, x: at.x, y: at.y, hv: true }; t._lkRun = { x: at.x, y: at.y, until: this.t + 2.4 }; t._lkSp = this.t + 2.4; t._lkB = this.t + 3; if (this.rng() < 0.55 + 0.35 * this.dead(p)) t._lkHd = this.t + 3; return true; }
    }
    if (this.hx >= 18 && this.lkCorner && R.target && this.lkCorner(p.team, p) === R.target) pick = 'target';
    const tgt = R[pick];
    if (pick === 'short') { this.say('SHORT CORNER'); this.pass(p, tgt, false); return true; }
    if (pick === 'top') { this.say('CORNER · TOP OF THE BOX'); this.pass(p, tgt, false, { power: 0.75 }); return true; }
    this.say('CORNER · ' + { near: 'NEAR POST', back: 'BACK POST', target: 'TARGET MAN' }[pick]);
    this.pass(p, tgt, false, { power: 0.9, lob: true }); return true;
  };

  /** The computer-controlled free kick: a direct shot from range (low driven at the far corner, or an outside-foot curler over the wall), else a cross, else a pass. */
  P.fkTake = function (p) {
    const s = this.sp, b = this.ball, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, gd = Math.hypot(gx - b.x, PH2 - b.y), dq = this.dead(p);
    if (s.plan && s.t < 3.2 && gd < 36) return null;                               // let the wall and the box set (null = keep waiting)
    if (s.plan && gd < 34 && this.rng() < clamp(0.15 + 0.4 * dq - (gd - 20) * 0.02, 0.05, 0.6)) {
      const curl = gd > 21 && (p.tr.has('fk') || dq > 0.55 || s.wall) && this.rng() < 0.6 + 0.3 * dq;
      this.fkShoot(p, curl ? 'curl' : 'low'); return true;
    }
    const R = s.plan ? Array.from(s.plan.entries()).filter(e => e[1].role === 'box').map(e => e[0]) : [];
    if (R.length && gd < 52) { const t = R.sort((a, c) => this.aerial(c) - this.aerial(a))[0]; this.say('FREE KICK · INTO THE BOX'); this.pass(p, t, false, { power: 0.9, lob: true }); return true; }
    return false;
  };
  /** Direct free kick. low = a driven strike at the far corner; curl = outside-foot, over the wall and bending in. Accuracy from Free Kick Accuracy, Curve and Dead Ball+. */
  P.fkShoot = function (p, style) {
    const s = p.card.sub, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, b = this.ball, d = len(gx - b.x, PH2 - b.y), q = clamp(this.dead(p), 0, 1.15);
    const gk = this.players.find(o => o.isGK && o.team !== p.team), side = gk && Math.abs(gk.y - PH2) > 0.8 ? (gk.y > PH2 ? -1 : 1) : (this.rng() < 0.5 ? -1 : 1);
    const dg = this.ballM.drag, ay = PH2 + side * GOAL_HALF * (0.18 + 0.4 * this.rng() * Math.min(1, q + 0.2));
    let spin = 0, tspin = 0.5, speed, vz;
    const errA = (0.04 + 0.1 * (1 - Math.min(1, q))) * (0.7 + d / 30);
    let ang = Math.atan2(ay - b.y, gx - b.x);
    if (style === 'low') {
      speed = clamp(19 + 10 * nrm(s.shotPower), 18, 30); vz = 0.55 + this.rng() * 0.8; spin = this.gauss() * 0.06;
    } else {
      const wd = 9.4; let best = null, be = 1e9;                                    // pick pace and loft that clear the wall (2.3 m at 9.4 m) and drop under the bar
      for (let sp = 19; sp <= 30; sp += 1) for (let z = 3; z <= 9.5; z += 0.25) {
        const f1 = flightSim(sp, z, dg, wd), f2 = flightSim(sp, z, dg, d);
        if (!f1.ok || !f2.ok || f1.zAt < 2.4 || f2.zAt > 2.6 || f2.zAt < 0.5) continue;
        const e = Math.abs(f2.zAt - 1.5) * 2 + sp * 0.02; if (e < be) { be = e; best = [sp, z]; }
      }
      if (!best) { speed = 26; vz = 6.5; } else { speed = best[0] * (0.96 + 0.06 * nrm(s.shotPower)); vz = best[1]; }
      spin = -side * dir * 0.9 * (0.55 + 0.45 * nrm(s.curve)) * (1 + 0.15 * Math.max(p.pf['Dead Ball'] || 0, p.pf['Finesse Shot'] || 0));
      tspin = 0.35; const T = d / speed; ang -= spin * this.ballM.magnus * T * 0.5;
    }
    ang += this.gauss() * errA;
    let scuff = false; if (this.rng() < clamp((1 - q) * 0.12, 0, 0.1)) { scuff = true; speed *= 0.6; vz *= 0.5; }
    this.kick(p, Math.cos(ang) * speed, Math.sin(ang) * speed, vz, spin, 'shot', tspin);
    p.kickType = style === 'curl' ? 'fk' : 'shot';
    this.ball.shot = { team: p.team, by: p, saveChecked: false, pen: false, bk: false, type: style === 'curl' ? 'finesse' : 'low', q: clamp(q, 0, 1), scuff, green: false, fk: true };
    this.stats.shots[p.team]++;
    this.say(style === 'curl' ? 'FREE KICK · CURLED OVER THE WALL' : 'FREE KICK · LOW AT THE FAR CORNER');
    this.psIconAny(p, ['Dead Ball', style === 'curl' && 'Finesse Shot', 'Power Shot'], 'ball');
    this.fx({ type: 'text', x: p.x, y: p.y - 2, text: style === 'curl' ? 'CURLER' : 'DRIVEN', color: '#ffd040', life: 0.9 });
  };

  P.restart = function (team, x, y, label) {
    if (this._so) { if (!this._so.res) this._so.res = 'missed'; return; }
    if (this.training) { this.say('OUT - BALL BACK TO YOU'); this.trainBall(); return; }
    const b = this.ball;
    Object.assign(b, { x: clamp(x, 0.5, PITCH_W - 0.5), y: clamp(y, 0.5, PITCH_H - 0.5), z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, shot: null, trail: [], inNet: null });
    let taker = null, best = 1e9;
    this.players.forEach(p => { if (p.team === team && !(p.isGK && label !== 'GOAL KICK')) { const d = dist(p, b); if (d < best) { best = d; taker = p; } } });
    if (label === 'GOAL KICK') taker = this.players.find(p => p.team === team && p.isGK);
    else if (label === 'CORNER' || label === 'FREE KICK' || label === 'THROW IN') { let tk = this.pickTaker(team, label, b.x, b.y); const cf9 = this.spCfg[team], own9 = cf9 && (label === 'CORNER' ? cf9.ck : label === 'FREE KICK' ? cf9.fk : null) != null; if (tk && !own9 && this.hx >= 42 && this.isBack(tk) && (b.x - PW2) * this.teams[team].dir > 0 && !this.ctlOf(tk)) { const o = this.players.filter(q => q.team === team && !q.isGK && !this.isBack(q) && q.cool.stun <= 0).sort((a, z) => dist(a, b) - dist(z, b) || a.slot - z.slot)[0]; if (o) tk = o; } if (tk) taker = tk; }   // v95: the dead-ball specialist, or the full-back for a throw-in
    if (!taker) taker = this.players.find(p => p.team === team && !p.isGK) || this.players.find(p => p.team === team);   // v422: never without a taker
    if (!taker) return;
    taker.x = b.x; taker.y = b.y; this.giveBall(taker);
    taker.cool.decide = 0.6;
    this.say(label);
    this.noOffside = ['GOAL KICK', 'CORNER', 'THROW IN'].includes(label);
    this.offsideList = []; this.penaltyKick = false; this.spAfter = null; this.fkWall = null;
    if (label === 'CORNER') this.stats.corners[team]++;
    this.phase = 'restart'; this.phaseT = 0.7;
    this.armSet(label, team, taker);
  };

  P.contactEvent = function (player, kind, x, y) {
    player.contact = { kind, time: this.t, tick: this.tk, yaw: Math.atan2(Number.isFinite(x) ? x : player.fx, Number.isFinite(y) ? y : player.fy) };
  };

  /** v468 (JODIO): a keeper who has the ball never slides or steps behind his own goal line with it (his throw from there counted as a goal). */
  P.gkLine = function (g) { const d = this.teams[g.team].dir, x0 = d > 0 ? 0 : PITCH_W, b = this.ball, m = 1.1; if (Math.abs(g.y - PH2) > GOAL_HALF + 1.5) return; if ((g.x - x0) * d < m) { g.x = x0 + m * d; if (g.vx * d < 0) g.vx = 0; } if ((b.x - x0) * d < 0.6) b.x = x0 + 0.6 * d; };
  P.giveBall = function (p) {
    const b = this.ball; if (this.hx >= 44 && this.phase === 'play' && this.lkX) { const X = this.lkX[1 - p.team]; if (X && X.ph === 'fly' && !b.owner && b.smP) return; if (X && b.owner === X.to) return; }      /* v490: nobody gets between a connection */
    if (b.owner && p.team !== b.owner.team && (this.gkSafe(b.owner) || this.hx >= 41 && b.owner._smMy && b.owner._smS > this.t && this.phase === 'play')) return;
    if (p.isGK && this.hx >= 28) this.gkLine(p);
    const incoming = Math.hypot(b.vx - p.vx, b.vy - p.vy);
    const approach = incoming > 0.1 ? Math.abs((b.vx - p.vx) * p.fy - (b.vy - p.vy) * p.fx) / incoming : 0;
    const pressure = this.players.some(other => other.team !== p.team && Math.hypot(other.x - p.x, other.y - p.y) < 2);
    p.firstTouch = { until: this.t + Math.min(0.4, 0.08 + incoming / 150 + approach * 0.08 + (pressure ? 0.06 : 0)),
      offset: Math.min(0.65, incoming / 45 * (1 - nrm(p.card.sub.ballControl || 60)) + approach * 0.12) * (this.hx >= 15 ? 0.75 * Math.max(0.15, 1 - 0.45 * (p.pf['First Touch'] || 0)) : 1) };      // v438: the ball stays closer on the first touch, closest for a First Touch man
    this.contactEvent(p, p.isGK ? 'save' : 'touch');
    p._touchOwnerTick = this.tk;
    const prev = b.owner || b.last;
    if (prev && prev.team !== p.team) { this.lostAt[prev.team] = this.t; this.wonAt[p.team] = this.t; }
    if (b.passTo && prev && this.pstat) { if (prev.team === p.team) { if (p !== prev) this.pst(prev, 'pc'); } else this.pst(p, 'int'); }
    if (prev && prev !== p) {
      if (prev.team === p.team && b.passTo) {
        const n = this.flow[p.team] = Math.min(10, (this.flow[p.team] || 0) + 1);
        if (!this.headless && (n === 5 || n === 10)) this.say(n === 10 ? 'FLOW MAX · CRISP PASSING' : 'FLOW x5 · KEEP IT MOVING');
      } else if (prev.team !== p.team) {
        this.flow[prev.team] = 0;
        this.flow[p.team] = 0;
      }
    }
    if (b.indirect && p !== b.indirect) b.indirect = null;
    if (prev && prev !== p && prev.team === p.team) {   // v335 (JODIO): count how often the same two team-mates swap the ball (tiki-taka ping-pong)
      const pp = this.pp = this.pp || [null, null], q = pp[p.team];
      if (q && this.t - q.t < 7 && ((q.a === prev && q.b === p) || (q.a === p && q.b === prev))) { q.n++; q.t = this.t; } else pp[p.team] = { a: prev, b: p, n: 1, t: this.t };
    }
    if (p.isGK) p._feet = this.hx >= 9 && this.phase === 'play' && (!!(prev && prev !== p && prev.team === p.team && (this.hx >= 16 ? !b.dfl : b.passTo)) || !this.inBox(p, p.team)); b.dfl = false;      // v426 (JODIO): a team-mate's pass, or a ball outside his box, stays at his feet: no hands
    b.airZ = b.owner ? 0 : b.z; b.airT = this.t;   // v332: a ball taken out of the air (a cross) can still be headed at goal for a moment
    p.dribbleTouch = null;
    b.owner = p; b.last = p; b.z = 0; b.vz = 0; b.spin = 0; b.tspin = 0; b.shot = null; b.trailType = null; b.passTo = null; b.cross = null; b.gotT = this.t; b.gotSp = this._inSp || 0;
    const c = this.ctls[p.team]; if (c) c.controlled = p;
  };

  P.say = function (text) { text = tl(text); this.ticker = text; this.tickerT = 2.5; };
  P.event = function (text, kind) {
    const e = { min: this.minute(), text: tl(text), kind: kind || 'info' };
    this.events.push(e); this.say(text);
    if (this.cfg.onEvent) this.cfg.onEvent(e);
  };
  /** v505: a shot in the air, or the side with the ball inside the last third. */
  P.liveAttack = function () {
    const b = this.ball; if (this.phase !== 'play') return false; if (b.shot) return true;
    const t = b.owner ? b.owner.team : (b.last ? b.last.team : null); if (t == null) return false;
    return (b.x - PITCH_W / 2) * this.teams[t].dir > PITCH_W / 6;
  };
  P.minute = function () { const m = Math.floor((this.t / this.halfSeconds) * 45) + 1, cap = this.half <= 2 ? this.half * 45 : 90 + (this.half - 2) * 15; return m > cap ? cap + '+' + (m - cap) : m; };
  /** v158: the logo of a PlayStyle pops up over the head of the player who uses it (replaces the old text pops, rings, lasers and coloured trails). Only if he really has that PlayStyle. */
  /*  v166 (JODIO): only PlayStyle+ shows its logo, and the logo stays over his head for as long as the PlayStyle+ is at work:
   *  'ball' = until the ball he played is controlled by somebody (or play stops), 'own' = while he keeps the ball,
   *  a function = while it returns true, a number = that many seconds. It follows him and fades once the move is done. */
  P.psIcon = function (p, name, until) {
    if (this.headless || !p || !p.pf || !(p.pf[name] >= 1)) return false;
    const b = this.ball, t0 = this.t;
    let live;
    if (typeof until === 'function') live = until;
    else if (until === 'own') live = () => b.owner === p;
    else if (until === 'ball') live = () => !b.owner && b.last === p && this.phase === 'play';
    else { const d = until || 1.1; live = () => this.t - t0 < d; }
    if (this.hx >= 23 && (!p.psOn || p.psOn.name !== name) && !/Technical|Relentless|Press Proven|Enforcer/.test(name)) { this.fx({ type: 'ring', x: p.x, y: p.y, life: 0.55, color: '#ffd36a' }); }      // v454: you see it when a PlayStyle+ does its work
    p.psOn = { name, t0, live, off: null };
    return true;
  };
  P.psIconAny = function (p, names, until) { for (const n of names) if (n && this.psIcon(p, n, until)) return n; return null; };
  /** Each tick: the always-on PlayStyles+ show while they are in use (Press Proven, Enforcer, Technical on the ball, Relentless on a long sprint), and finished logos fade out. */
  P.psTick = function () {
    if (this.headless) return;
    const b = this.ball;
    for (const p of this.players) {
      const o = p.psOn;
      if (o) {
        const on = this.t - o.t0 < 0.6 || (this.t - o.t0 < 9 && o.live());
        if (on) o.off = null; else if (o.off == null) o.off = this.t; else if (this.t - o.off > 0.3) p.psOn = null;
      }
      if (p.psOn || !p.pf || this.phase !== 'play') continue;
      if (b.owner === p) {
        const pr = this.pressure(p);
        if (pr >= 1 && this.psIconAny(p, ['Press Proven', 'Enforcer'], () => b.owner === p && this.pressure(p) >= 1)) continue;
        if (len(p.vx, p.vy) > 2.5) this.psIcon(p, 'Technical', () => b.owner === p && len(p.vx, p.vy) > 1.5);
      } else if (p.sprinting && p.stamina != null && (p.pf['Relentless'] || 0) >= 1 && (p._sprT = (p._sprT || 0) + 1 / 30) > 1.5) this.psIcon(p, 'Relentless', () => p.sprinting);
      if (!p.sprinting) p._sprT = 0;
    }
  };
  P.fx = function (o) { if (!this.headless) this.effects.push(Object.assign({ t: 0 }, o)); };

  /* ------------------------------ kicking -------------------------------- */
  P.leftFoot = function (p) { if (p._lf == null) p._lf = !!(p.card.details && p.card.details.foot === 'Left'); return p._lf; };   // v421: his real stronger foot, from the card
  /** v421: the foot for this ball. A target to his left is a right-foot ball (the inside of the boot faces it), a target to his right a left-foot ball; straight ahead he uses his better foot, or the other
   *  one when a defender stands on that side. A man with a poor weak foot goes round it with the outside of the good one. (dx, dy) = where the ball goes. Returns { left, out, weak }. */
  P.strikeFoot = function (p, dx, dy, shot) {
    const L = len(dx, dy) || 1, F = len(p.fx, p.fy) || 1, cr = (p.fx * dy - p.fy * dx) / L / F, dt = (p.fx * dx + p.fy * dy) / L / F, strong = this.leftFoot(p), wf = (p.card.details && p.card.details.weakFoot) || 3; let left = strong;
    if (shot && this.hx >= 29 && this.smR && this.smR[p.team] && this.smR[p.team].p === p) return { left: strong, out: false, weak: false };      // v469: his own move ends on his good foot
    if (shot && this.hx >= 19) { if (Math.abs(cr) > 0.2 && cr < 0 !== strong && wf >= (shot === 2 ? 3 : 5)) left = !strong; return { left, out: false, weak: left !== strong }; }      // v447 (JODIO): a left-footer shoots with his left, a right-footer with his right; a curler to the far post with the foot that bends it that way, if the weak one is good enough
    if (Math.abs(cr) > 0.3 && dt > -0.75) left = cr > 0;
    else { let nd = 2.3, sd = 0; for (const o of this.players) { if (o.team === p.team || o.isGK) continue; const ox = o.x - p.x, oy = o.y - p.y, d = len(ox, oy); if (d < nd) { nd = d; sd = (p.fx * oy - p.fy * ox) / F; } } if (Math.abs(sd) > 0.6 && wf >= 3) left = sd < 0; }
    let out = false; if (left !== strong && (wf <= 2 || wf === 3 && Math.abs(cr) < 0.55)) { left = strong; out = Math.abs(cr) > 0.3; }
    return { left, out, weak: left !== strong };
  };
  P.kick = function (p, vx, vy, vz, spin, trailType, tspin) {
    if (this.ball.owner && p !== this.ball.owner && p.team !== this.ball.owner.team && this.gkSafe(this.ball.owner)) return;
    const b = this.ball; this._kz = b.z;
    this.contactEvent(p, 'kick', vx, vy);
    b.dfl = false; b.owner = null; b.last = p; b.vx = vx; b.vy = vy; b.vz = vz; b.spin = spin || 0; b.tspin = tspin || 0;
    b.noPick = p; b.noPickT = 0.25; b.trailType = trailType || null; b.trail = []; b.passTo = null; b.cross = null;
    p.cool.kick = 0.35; p.kickType = trailType === 'shot' ? 'shot' : vz > 4 ? 'chip' : Math.hypot(vx, vy) > 21 ? 'drive' : 'pass';
    { const sp0 = Math.hypot(vx, vy), dir0 = this.teams[p.team].dir, own = dir0 > 0 ? p.x : PITCH_W - p.x;   // v317: clearances, outside-foot passes (picked by the tick, so online stays in step)
      if (trailType !== 'shot' && !p.isGK && ['CB', 'LB', 'RB', 'CDM'].indexOf(p.card.position) >= 0 && own < PITCH_W * 0.3 && (vz > 3 || sp0 > 19)) p.kickType = 'clear';
      else if (this.hx >= 7) { if (p.kickType === 'pass' && sp0 < 18 && (p.fx * vx + p.fy * vy) / Math.max(1, sp0) < -0.75) p.kickType = 'heel'; else if ((p.kickType === 'pass' || p.kickType === 'drive') && p._kf && p._kf.out) p.kickType = 'outside'; }      // v421: a heel only for a man behind him, the outside only when the other foot was needed
      else if (p.kickType === 'pass' && sp0 < 18 && (this.tk * 11 + p.slot) % 17 === 0) p.kickType = 'heel';
      else if (p.kickType === 'pass' && sp0 < 21 && (this.tk * 7 + p.slot * 3) % 5 === 0) p.kickType = 'outside'; }   // v181: lofted passes scoop, driven ones swing like a shot
    if (this.training && p === this.hero) this.lastKick = { speed: Math.sqrt(vx * vx + vy * vy + vz * vz), lift: vz, t: this.t };
    if (!p.isGK) { if (this._kz > (this.hx >= 5 ? 1.6 : 1.4)) p.cool.head = 0.5; else if (this._kz > 0.7) p.cool.volley = 0.45; }
  };

  /** The ground ball's roll with the turf's friction (the same law as the ball model): distance covered, time taken and speed left. Stops at `d` if given. */
  function rollSim(v0, rf, d) {
    let v = v0, x = 0, t = 0; const h = 0.02;
    while (t < 8) {
      if (d != null && x >= d) return { x, t, v, ok: true };
      const ns = Math.max(0, v * (1 - 0.6 * rf * h) - 0.8 * rf * h);
      if (ns < 0.15) return { x, t, v: 0, ok: d == null || x >= d };
      v = ns; x += v * h; t += h;
    }
    return { x, t, v, ok: d == null || x >= d };
  }

  /** A lofted ball through the air drag (the law of integrateBall3D): where it is, and how high, when it has flown `d` metres along the ground; `ok` false if it lands short. */
  function flightSim(sp, vz, dg, d) {
    let x = 0, z = 0.1, vh = sp, v3 = vz, t = 0; const h = 0.02;
    while (t < 6) {
      const v = Math.sqrt(vh * vh + v3 * v3), k = 0.0125 * dg * v;
      vh -= k * vh * h; v3 -= (9.81 + k * v3) * h; x += vh * h; z += v3 * h; t += h;
      if (x >= d) return { ok: true, zAt: z, t, reach: x };
      if (z <= 0 && v3 < 0) return { ok: false, zAt: 0, t, reach: x };
    }
    return { ok: false, zAt: 0, t, reach: x };
  }

  /** A curled ball still has to land on its man: fly the straight shot for its time in the air, then turn the launch angle against the bend and trim the pace until the curved path ends on the line to the target at the same range. */
  /** v469 (JODIO): how much spin a cross needs to bend as much as a finesse shot. The angle it starts off by: about 25 degrees for a normal crosser, 33 with Whipped Pass (or Dead Ball at a corner), about 40 with the + version. */
  P.bendTo = function (p, ang, speed, vz, sgn, dd, box) {
    const s = p.card.sub, w = Math.max(p.pf['Whipped Pass'] || 0, this.sp ? p.pf['Dead Ball'] || 0 : 0), want = 0.32 + 0.14 * nrm(((s.curve || 60) + (s.crossing || 60)) / 2) + (w >= 2 ? 0.26 : w > 0 ? 0.13 : 0); let k = 0.9;
    for (let i = 0; i < 4; i++) { const d = Math.abs(this.curveAim(ang, speed, vz, sgn * k, dd, box).ang - ang); k = clamp(k * want / Math.max(0.02, d), 0.2, 6); } return sgn * k;
  };
  P.curveAim = function (ang, speed, vz, spin, dd, box) {
    const dg = this.ballM.drag, mg = this.ballM.magnus, h = 0.02;
    const f = flightSim(speed, vz, dg, box ? dd : 1e9), T = f.t, R = f.reach;
    let delta = 0, sp = speed;
    for (let it = 0; it < 6; it++) {
      let vh = sp, v3 = vz, ph = delta, sn = spin, x = 0, y = 0;
      for (let t = 0; t < T; t += h) {
        const v = Math.sqrt(vh * vh + v3 * v3), k = 0.0125 * dg * v;
        vh -= k * vh * h; v3 -= (9.81 + k * v3) * h; ph += sn * mg * h; sn *= 1 - 0.5 * h;
        x += vh * Math.cos(ph) * h; y += vh * Math.sin(ph) * h;
      }
      delta -= Math.atan2(y, x); sp *= clamp(R / (Math.hypot(x, y) || 1), 0.8, 1.25);
    }
    return { ang: ang + delta, speed: sp };
  };

  /** v438 (JODIO): PlayStyles count for more: a plain one works at 0.9 (was 0.55), so every PlayStyle can be felt; a PlayStyle+ keeps its 1.95. */
  P.psUp = function (p) { if (p._psUp) return; p._psUp = 1; for (const k in p.pf) { if (this.hx >= 19) p.pf[k] = p.pf[k] < 1.1 ? (this.hx >= 23 ? 1.5 : 1.3) : this.hx >= 23 ? Math.max(2.8, Math.min(p.pf[k] * 1.44, 3.6)) : p.pf[k] * 1.35; else if (p.pf[k] < 1.1) p.pf[k] *= 1.64; } };      // v447 (JODIO): twice the effect again
  /** v438 (JODIO): a pass along the grass that bends. Everyone strikes it with a little curl off his stronger foot; when a defender stands in the lane, a man with the feet for it bends it round him. Returns null for a straight pass. */
  P.grassCurl = function (p, target, ang, speed, dd) {
    if (dd < 8 || dd > 45 || speed < 6) return null; const s = p.card.sub, f = p.pf, mg = this.ballM.magnus * 0.3;
    const ps = Math.max(f['Incisive Pass'] || 0, f['Pinged Pass'] || 0, f['Whipped Pass'] || 0, f['Inventive'] || 0, f['Trivela'] || 0, f['Finesse Shot'] || 0, f['Technical'] || 0), A = 0.35 + 0.6 * nrm(s.curve || 60) + 0.35 * ps;
    const ux = Math.cos(ang), uy = Math.sin(ang); let sd = this.leftFoot(p) ? 1 : -1, th = clamp(0.08 + dd * 0.005, 0.1, 0.24) * clamp(A, 0.5, 1.2), hard = false; const inc = this.hx >= 19 && f['Incisive Pass']; if (inc) th = clamp(0.3 + dd * 0.012, 0.36, 0.72);      // v447 (JODIO): an incisive pass really bends on the grass on its way to him
    const hit = h => { let n = 0; for (const q of this.players) { if (q.team === p.team) continue; const rx = q.x - p.x, ry = q.y - p.y, a = (rx * ux + ry * uy) / dd; if (a < 0.06 || a > 0.96) continue; if (Math.abs(-rx * uy + ry * ux - 4 * h * a * (1 - a)) < 0.9) n++; } return n; };      // h = how far the arc swings out at half way
    const n0 = hit(0); if (n0) { let best = n0, bh = 0; for (const h of [1.2, -1.2, 1.9, -1.9, 2.7, -2.7, 3.6, -3.6].concat(inc ? [4.6, -4.6] : [])) { if (8 * Math.abs(h) / dd > (inc ? 1.6 : Math.min(1.35, A))) continue; const n = hit(h); if (n < best) { best = n; bh = h; } } if (bh) { sd = -Math.sign(bh); th = 8 * Math.abs(bh) / dd; hard = true; } }
    if (!hard) { const h = th * dd / 8; if (hit(-sd * h) > n0) sd = -sd; if (hit(-sd * h) > n0) return null; }      // never bent into a defender
    // the ball slows down as it rolls and the spin dies away: walk along the path once to find the first direction
    const T = dd / (0.82 * speed), sp = sd * th / (mg * (1 - Math.exp(-0.5 * T)) / 0.5); let h = 0, sn = sp, x = 0, y = 0; for (let i = 0; i < 24; i++) { const dt = T / 24, v = speed * (1 - 0.36 * (i + 0.5) / 24); h += sn * mg * dt; sn *= 1 - 0.5 * dt; x += v * Math.cos(h) * dt; y += v * Math.sin(h) * dt; }
    return { ang: ang - Math.atan2(y, x), spin: sp, hard };
  };
  /** Pass to a teammate. `through` leads the receiver into space. `o` (human power bar): {power 0..1, lob}. */
  P.pass = function (p, target, through, o) {
    if (this.hx >= 18 && this.lkGo && !(o && o._lk) && this.lkGo(p, target, o)) return;      // v446: he is about to pass and a Team Connection is ready: the play begins
    if (this.hx >= 2 && !this.ctlOf(p) && !p.isGK && this.phase === 'play' && !this.sp && (p.slot > FORMATIONS[this.tac[p.team].formation].nDef || this.n7 && this.players.some(o => o.team === p.team && !o.isGK && o !== p && (o.x - p.x) * this.teams[p.team].dir < -2))) {   // v415: pass and move: he plays it and goes, into the side with more room
      const d = this.teams[p.team].dir; let bs = -1, by = p.y; for (const e of [-9, 0, 9]) { const y = clamp(p.y + e, 4, PITCH_H - 4), x = p.x + d * 10; let fr = 12; for (const q of this.players) if (q.team !== p.team) fr = Math.min(fr, len(q.x - x, q.y - y)); if (fr > bs) { bs = fr; by = y; } }
      if (bs > 3.5) p._pm = { x: clamp(p.x + d * 12, 3, PITCH_W - 3), y: by, until: this.t + 1.7 };
    }
    if (this.deferKick(p, () => this.pass(p, target, through, o))) return;
    o = o || {}; if (this.hx >= 7) p._kf = p._sw && p._sw.foot || this.strikeFoot(p, target.x - p.x, target.y - p.y);
    const s = p.card.sub, b = this.ball, dir = this.teams[p.team].dir;
    const d = dist(p, target);
    if (this.smartT[p.team] >= 4.5 && !this.ctlOf(p) && !p.isGK && !o.lob && d < 26) { p._g2 = { x: clamp(p.x + dir * 12, 2, PITCH_W - 2), y: clamp(p.y + (PH2 - p.y) * 0.3, 3, PITCH_H - 3), until: this.t + 2.2 }; target._g1 = { from: p, t: this.t }; }   // v201 Top 5 / UCL: pass and move (give-and-go)
    // crosses from wide in the final third use Crossing; long balls Long Passing; the rest Short Passing
    const crossing = o.lob && Math.abs(p.y - PH2) > 18 && ((p.x - PW2) * dir) > 18;
    const pasN = nrm(p.isGK ? s.gkKicking : crossing ? s.crossing : (d > 30 || o.lob) ? s.longPassing : s.shortPassing);
    const flow = Math.min(10, (this.flow && this.flow[p.team]) || 0);
    let speed = clamp(7.5 + d * 1.05, 13, 33) * (0.88 + 0.32 * pasN) * 1.1 * (1 + flow * 0.01);  // v394: possession builds up to 10% crisper passing
    const pinged = (p.pf['Pinged Pass'] || 0);
    const fixed = o.power != null;                                                  // human power bar: constant pace, the bar only picks the range
    if (fixed) speed = (through ? 21 : 27) * (0.92 + 0.16 * pasN);
    if (fixed && !through && !o.lob && o.power > 0.15) speed *= 1 + 0.4 * (o.power - 0.15) / 0.85;   // v205 (JODIO): held past 15% the pass is driven harder (up to +40% pace at a full bar)
    speed *= 1 + (this.hx >= 19 ? 0.07 : 0.3) * pinged;      // v447 (JODIO): a pinged pass is crisp and dead straight, spinning over the grass, not a missile
    if (this.sp && this.sp.kind === 'THROW IN' && this.sp.taker === p) speed *= 1 + 0.25 * (p.pf['Long Throw'] || 0);          // v148 Long Throw: more power, more distance
    if (p.isGK) speed *= 1 + 0.12 * (p.pf['Far Throw'] || 0);                                                                  // v148 Far Throw: the keeper's distribution travels further
    if (through && !fixed) speed *= 0.8;                                            // through balls are weighted, not driven: slower and shorter
    // aim at where he will be: solve the interception point (ball speed vs his run) instead of a single linear lead
    let tx = target.x, ty = target.y;
    const roll13 = this.hx >= 13 && !o.lob && !through;      // v434 (JODIO): the lead is worked out with the ball's real roll, so it meets the runner instead of arriving behind him
    for (let it = 0; it < 4; it++) { const D9 = len(tx - p.x, ty - p.y), R9 = roll13 && D9 < 28 ? rollSim(speed, this.surf.roll, D9) : null; if (R9 && R9.ok) { tx = target.x + target.vx * R9.t / this.bk; ty = target.y + target.vy * R9.t / this.bk; continue; } const tr = D9 / speed / this.bk; tx = target.x + target.vx * tr * 0.95; ty = target.y + target.vy * tr * 0.95; }
    // v205 (JODIO): a long ball to a team-mate who is making a run is played into his path, like a lofted through ball
    if ((o.lob || (o.power == null && d > 28)) && !through && !p.isGK && len(tx - p.x, ty - p.y) >= 25) {
      const hv = len(target.vx, target.vy), runs = hv > 2.5 && ((target.vx * dir) > 2.5 || (target.run && target.run.until > this.t));
      if (runs) { const lead = 3 + 2 * (o.power != null ? o.power : nrm(s.vision)) + (p.pf['Long Ball Pass'] || 0); tx += target.vx / hv * lead; ty += target.vy / hv * lead; }
    }
    if (o.at) { tx = o.at.x; ty = o.at.y; }      // v435: exactly where the player put the marker
    if (through) {
      // v92: a through ball always ends up 1 to 3 m in front of the runner (the power bar picks the 1-3 m), whoever plays it. It is aimed with the real roll of the ball
      // (friction slows it, so the runner has moved on by the time it arrives), always has the pace to get there, and carries no aim error.
      // v425 (hx 8, JODIO): it goes THROUGH: 4 to 10 m ahead of him, turned towards goal and behind the last man, as long as he gets there before the keeper.
      let lead = clamp(o.power != null ? 1 + 2 * o.power : 1 + 2 * nrm(s.vision), 1, 3); const rf = this.surf.roll;
      const hv = len(target.vx, target.vy); let ux = hv > 1.5 ? target.vx / hv : dir, uy = hv > 1.5 ? target.vy / hv : 0;
      if (this.hx >= 8) {
        const gX = dir > 0 ? PITCH_W : 0, gl = len(gX - target.x, PH2 - target.y) || 1; ux = ux * 0.6 + (gX - target.x) / gl * 0.4; uy = uy * 0.6 + (PH2 - target.y) / gl * 0.4; const ul = len(ux, uy) || 1; ux /= ul; uy /= ul;
        lead = 4 + 6 * clamp(o.power != null ? o.power : 0.25 + 0.6 * nrm(s.vision), 0, 1); const gk = this.players.find(q => q.isGK && q.team !== p.team);
        if (gk) while (lead > 2) { const x = target.x + target.vx * 0.8 + ux * lead, y = target.y + target.vy * 0.8 + uy * lead; if (Math.abs(gX - x) > 5 && len(gk.x - x, gk.y - y) > lead * 0.9 + 1.5) break; lead -= 0.5; }
      }
      const varr = this.hx >= 8 ? Math.max(5, hv * 0.85) : Math.max(8, hv + 3);                                            // it arrives only a little faster than he runs, so he can take it in his stride
      const weigh = d1 => { for (const va of [varr, 4, 0]) { let v = Math.max(9, hv + 4); while (v < 36) { const r = rollSim(v, rf, d1); if (r.ok && r.v >= va) return v; v += 0.5; } } return 36; };
      for (let it = 0; it < 12; it++) {
        const d0 = len(tx - p.x, ty - p.y);
        speed = weigh(d0);
        const tt = rollSim(speed, rf, d0).t / this.bk;
        tx = target.x + target.vx * tt + ux * lead; ty = target.y + target.vy * tt + uy * lead;
      }
      tx = clamp(tx, 1, PITCH_W - 1); ty = clamp(ty, 1, PITCH_H - 1);
      { const d1 = len(tx - p.x, ty - p.y), far = rollSim(36, rf, null).x * 0.97; if (d1 > far) { tx = p.x + (tx - p.x) * far / d1; ty = p.y + (ty - p.y) * far / d1; } }   // beyond the longest ball that can roll: play it as far as it goes
      speed = weigh(len(tx - p.x, ty - p.y));
    }
    tx = clamp(tx, 1, PITCH_W - 1); ty = clamp(ty, 1, PITCH_H - 1);
    let err = 0.006 + 0.14 * Math.pow(1 - pasN, 1.5) + (through ? 0.03 * (1 - nrm(s.vision)) : 0);   // a decent passer finds his man within a metre or so
    if (this.pressure(p) < 2) err *= 1 + (1 - nrm(s.composure)) * 0.6;          // rushed under pressure
    if (p.tr.has('nlk')) err *= 1.15;
    if (p.isGK && p.tr.has('shk')) err *= 1.7;                                  // shaky with his feet
    if (this.bigMoment(p)) err *= 0.85;
    err /= p.mood;
    err *= this.ctlOf(p) ? 0 : this.uclT[p.team] ? 0.05 : this.smartT[p.team] > 1 ? 0.35 / this.teamIQ[p.team] / (1 + 0.4 * this.lvl[p.team]) : 1;   // v201: Champions League sides pass even truer                  // v120: a human's pass goes exactly where it was aimed; smart sides' passes find their man far more truly
    err *= 1 - flow * 0.015;   // v394: Flow rewards clean build-up without making passes automatic
    if (d < 20) err *= this.hx >= 15 ? Math.max(0.05, 1 - 0.6 * (p.pf['Tiki Taka'] || 0)) : 1 - 0.6 * (p.pf['Tiki Taka'] || 0);
    if (through) err *= this.hx >= 15 ? Math.max(0.05, 1 - 0.6 * (p.pf['Incisive Pass'] || 0)) : 1 - 0.6 * (p.pf['Incisive Pass'] || 0);
    if (d > 30) err *= this.hx >= 15 ? Math.max(0.05, 1 - 0.6 * (p.pf['Long Ball Pass'] || 0)) : 1 - 0.6 * (p.pf['Long Ball Pass'] || 0);
    if (p.isGK) err *= 1 - 0.3 * (p.pf['Far Throw'] || 0);
    if (this.hx >= 19) { if (pinged) err *= 0.3; if (d >= 20 && p.pf['Tiki Taka']) err *= 0.7; if (p.pf['Whipped Pass'] && o.lob) err *= 0.5; }      // v447: twice as true
    if (through) err = 0;
    const LBP = p.pf['Long Ball Pass'] || p.pf['Far Throw'] && p.isGK || 0, str = this.hx >= 23 && o.lob && !through && !o.at && !o.whip && !(this.sp && this.sp.taker === p) && !target.isGK && d > 20 && (o.str || LBP >= 1) ? this.lbStride(p, target, dir) : null;      // v454 (JODIO): Long Ball Pass+: the runner never stops, the ball comes down in front of him at his speed
    if (str) { tx = str.x; ty = str.y; err = 0; }
    const ang = Math.atan2(ty - p.y, tx - p.x) + clamp(this.gauss(), -2.2, 2.2) * err;
    let dd = len(tx - p.x, ty - p.y);
    // power bar weight: the ideal fill for this distance vs. what was held. Good passers correct a badly judged weight.
    let weight = 1;
    if (o.power != null && !through && false) {
      const ideal = o.lob ? clamp((dd - 10) / 45, 0, 1) : clamp((dd - 5) / 40, 0, 1);
      weight = 1 + (o.power - ideal) * (o.lob ? 0.9 : 0.7) * (1.15 - pasN);
      speed *= weight; dd *= o.lob ? weight : 1;
    }
    const wideX = this.hx >= 9 && Math.abs(p.y - PH2) > 12 && Math.abs((dir > 0 ? PITCH_W : 0) - p.x) < PITCH_W * 0.36;      // v426: a cross
    const lofted = !through && (o.lob || (o.power == null && (dd > 28 || (dd > 12 && this.laneBlocked(p, { x: tx, y: ty }) > 0))));
    let vz = 0;
    const boxCross = !str && !(o.at && !this.players.some(q => q.team === p.team && q !== p && dist(q, o.at) < 5)) && lofted && !p.isGK && dd > 14 && this.inBox({ x: tx, y: ty }, 1 - p.team);
    const whip = (o.whip || p.pf['Whipped Pass'] || (boxCross && target && (target.card.position === 'ST' || target.card.position === 'CF' || target.slot >= (this.n7 ? FORMATIONS[this.tac[p.team].formation].fwdFrom : 8)) ? 0.9 : 0)) && lofted && (crossing || boxCross || Math.abs(p.y - PH2) > 14) || (wideX && boxCross ? 0.8 : 0);          // v105: a curled cross with added pace
    if (boxCross) {                                                                // v92: a long ball to a man in the box is a high cross that arrives at head height
      const T = clamp(0.8 + dd / 20, 1.3, 2.9) * (whip ? 0.9 : 1), dg = this.ballM.drag;
      vz = (2.1 + 4.9 * T * T) / T; speed = dd / T * 1.04;
      for (let it = 0; it < 7; it++) {                                            // fly it through the real air drag and fix pace and loft until it comes down at the man at 2.1 m
        const f = flightSim(speed, vz, dg, dd);
        if (!f.ok) { speed *= 1.12; continue; }
        speed *= dd / Math.max(1, f.reach) * 0.5 + 0.5; vz += (2.1 - f.zAt) / Math.max(0.8, f.t) * 0.8;
      }
    } else if (lofted && (dd >= 25 && !crossing || str)) {
      // v205 (JODIO): long balls are driven: faster and flatter, and they come down ON the receiver (about knee height) instead of bouncing short of him. Long Ball Pass(+) adds pace.
      const lbp = p.pf['Long Ball Pass'] || 0, dg = this.ballM.drag;
      speed = (fixed ? 29 * (0.92 + 0.16 * pasN) * (1 + 0.3 * pinged) * (o.power > 0.15 ? 1 + 0.25 * (o.power - 0.15) / 0.85 : 1) : clamp(14 + dd * 0.38, 20, 34)) * (1 + 0.1 * lbp);
      if (this.hx >= 8) speed = clamp(12.5 + dd * 0.23, 17, 26) * (1 + 0.06 * lbp) * (fixed ? 0.95 + 0.1 * pasN : 1);      // v425 (JODIO): a real long ball: slower off the foot, up in the air, and time to run under it
      const vm = this.hx >= 8 ? 17 : 13; vz = clamp(4.9 * dd / speed, 3, vm);
      for (let it = 0; it < 8; it++) {
        const f = flightSim(speed, vz, dg, dd);
        if (!f.ok) { if (vz < vm) vz *= 1.12; else speed *= 1.06; continue; }
        vz += (0.7 - f.zAt) / Math.max(0.5, f.t) * 0.8;
      }
      vz = clamp(vz, 3, vm + 1);
    } else if (lofted) { // chip it so it drops just short of the target and rolls on
      if (fixed) {                                                                // same pace at any range: a longer ball just flies higher
        speed = (this.hx >= 8 ? 17 : 21) * (0.92 + 0.16 * pasN) * (1 + 0.3 * pinged);
        const T = (dd * 0.9) / speed; vz = clamp(4.9 * T * 1.4, 3.6, 17);   // v149: long balls fly higher
        speed = (dd * 0.9) / (2 * vz / 9.8);
      } else {
        vz = (crossing ? 4.2 : 3.5) + dd * 0.09;
        const T = 2 * vz / 9.8;
        speed = (dd * 0.88) / T;
      }
    }
    let pspin = 0, ptrail = pinged ? 'pinged' : null, ang2 = ang;
    if (whip && vz > 0) {
      // v105 Whipped Pass+: a real curled cross. Sidespin bends the flight in towards the goal, with extra pace; the launch angle and pace are solved so the curve still lands on the man.
      const mag = 0.42 + 0.3 * nrm(s.curve || 60) + 0.15 * nrm(s.crossing || 60), sgn = (Math.sign(Math.cos(ang) * (PH2 - p.y)) || 1) * (wideX && this.leftFoot(p) === (Math.cos(ang) * (PH2 - p.y) < 0) ? -1 : 1);      // v426: struck with his better foot, so from one wing it swings in to the goal and from the other away from the keeper
      pspin = sgn * mag * (wideX ? 3 : 1); ptrail = 'finesse';
      if (this.hx >= 29) pspin = this.bendTo(p, ang, speed, vz, sgn, dd, boxCross);
      const cs = this.curveAim(ang, speed, vz, pspin, dd, boxCross); ang2 = cs.ang; speed = cs.speed;
    }
    const cnC = this.sp && this.sp.kind === 'CORNER' && this.sp.taker === p ? this.ctlOf(p) : null;   // v187: your corner's shape (Z knuckleball, C in / outswinger)
    if (cnC && vz > 0) {
      if (cnC.spKnuckle) { pspin = this.gauss() * 0.35; ptrail = 'pinged'; ang2 = ang; }
      else { const mag = 0.42 + 0.3 * nrm(s.curve || 60) + 0.15 * nrm(s.crossing || 60), sgn = (Math.sign(Math.cos(ang) * (PH2 - p.y)) || 1) * ((cnC.spCurve || 1) < 0 ? -1 : 1);
        pspin = this.hx >= 29 ? this.bendTo(p, ang, speed, vz, sgn, dd, boxCross) : sgn * mag; ptrail = 'finesse'; const cs = this.curveAim(ang, speed, vz, pspin, dd, boxCross); ang2 = cs.ang; speed = cs.speed; }
    }
    const inv = Math.max(p.pf['Inventive'] || 0, p.pf['Trivela'] || 0);
    if (!cnC && (o.triv || inv && this.pressure(p) < 3 && this.rng() < 0.6 * inv)) { // outside of the boot under pressure (Trivela+ does it too since v166)
      pspin = 0.9 * (o.triv ? (this.leftFoot(p) ? 1 : -1) : this.rng() < 0.5 ? -1 : 1); ptrail = 'trivela';
    }
    let gc = this.hx >= 15 && !vz && !pspin && !p.isGK && !(this.sp && this.sp.kind !== 'FREE KICK') ? this.grassCurl(p, target, ang, speed, dd) : null; if (gc && through && !gc.hard && !(this.hx >= 19 && p.pf['Incisive Pass'])) gc = null; if (gc && pinged && !gc.hard && !through && this.hx >= 19) gc = null; if (gc) { ang2 = gc.ang; pspin = gc.spin; if (gc.hard || this.hx >= 19 && through) ptrail = 'finesse'; }
    this.kick(p, Math.cos(ang2) * speed, Math.sin(ang2) * speed, vz, pspin, ptrail);
    this.ball.passTo = { p: target, x: tx, y: ty, hv: fixed }; this.ball._str = null; if (str) { const f = flightSim(speed, vz, this.ballM.drag, dd); this.ball.sure = true; this.ball._sureT = 0; this.ball._str = { p: target, x: tx, y: ty, ux: str.ux, uy: str.uy, at: this.t + (f.ok ? f.t : dd / speed) / this.bk }; if (!this.headless) this.fx({ type: 'ring', x: tx, y: ty, life: 1.1, color: '#ffd36a' }); } if (gc) this.ball.passTo.cv = 1;
    this.ball._cvT = 0; if (this.hx >= 29 && vz > 0 && pspin && ptrail === 'finesse') { const f = flightSim(speed, vz, this.ballM.drag, dd); this.ball._cvT = this.t + (f.ok ? f.t : dd / speed) / this.bk * 0.8; }      // v469: the cross flies its whole bend before it looks for his head
    if (this.hx >= 29 && boxCross && !target.isGK && !this.ctlOf(p) && this.inBox(target, 1 - p.team) && !this.ctlOf(target)) { if (this.rng() < this.orgOf(p.team).hdr + 0.35 * nrm(s.crossing || 55)) target._lkHd = this.t + 3; target._lkB = this.t + 2.5; }      // the computer attacks the cross with its head
    if (pspin && !gc && !(cnC && cnC.spKnuckle)) { this.ball.sure = true; this.ball._sureT = 0; }   // v259 (JODIO): a curving pass (Whipped Pass+, Trivela / outside of the boot, curled corner) always goes to the player it was aimed at
    if (this.hx >= 18 && this.sp && this.sp.kind === 'CORNER' && this.lkCorner && this.lkCorner(p.team, p) === target) { this.ball.sure = true; this.ball._sureT = 0; target._lkHd = this.t + 3; target._lkB = this.t + 3; this.lkShow(p.team, this._lkCk, [p, target]); }
    this.ball.cross = boxCross ? { p: target, x: tx, y: ty, t: this.t } : null;
    this.offsideSnapshot(p);
    this.stats.passes[p.team]++;
    this.ev('pass', p, { d: dd, tx, lob: lofted, thru: !!through, cross: !!boxCross || !!crossing });
    if (this.learn) { const sc = this.scout[p.team]; sc.passes++; if (d > 26 || o.lob || through) sc.longP++; }
    this.psIconAny(p, [whip && p.pf['Whipped Pass'] && 'Whipped Pass', ptrail === 'trivela' && 'Inventive', ptrail === 'trivela' && 'Trivela', 'Pinged Pass', through && 'Incisive Pass', d > 30 && 'Long Ball Pass', d < 20 && 'Tiki Taka',
      this.sp && this.sp.kind === 'THROW IN' && this.sp.taker === p && 'Long Throw', p.isGK && 'Far Throw'], 'ball');   // v166: the logo of the PlayStyle+ that shaped this pass rides over him until it arrives
    const c = this.ctls[p.team]; if (c) { c.pendingReceiver = target; target.autoUntil = this.t + 4; target.hlUntil = this.t + 2.2; }   // the receiver runs onto the ball by himself until it reaches him
  };

  /**
   * Power bar sweet spot for a shot: releasing inside the green zone gives the cleanest strike. The zone is wider for
   * better finishers (Long Shots from distance). Returns {lo, hi} on the 0..1 bar.
   */
  P.shotZone = function (p) {
    const s = p.card.sub, gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, d = len(gx - p.x, PH2 - p.y);
    const fin = nrm(d > 20 ? s.longShots : s.finishing), c = d > 20 ? 0.74 : 0.62, hw = (0.035 + 0.13 * fin) * (this.assist === 'manual' ? 1 : this.assist === 'semi' ? 1.5 : 1.35);
    return { lo: c - hw, hi: c + hw };
  };
  /** Shot = the zone check plus pass-type stats for the other bars: ideal fill for the current best target (white tick). */
  P.barIdeal = function (p, c) {
    if (c.hold === 'shoot') return null;
    let dx = c.input.right - c.input.left, dy = c.input.down - c.input.up;
    const pd0 = c.pad || c.touch; if (pd0 && (pd0.x || pd0.y)) { dx = pd0.x; dy = pd0.y; }
    const L = len(dx, dy);
    const t = this.pickTarget(p, L ? dx / L : p.fx, L ? dy / L : p.fy, false, c.charge, c.hold === 'lob');
    if (!t || c.hold === 'through') return null;
    const d = dist(p, t);
    return c.hold === 'lob' ? clamp((d - 10) / 45, 0, 1) : clamp((d - 5) / 40, 0, 1);
  };

  /**
   * Everything about the strike that is not the shooter's finishing stat, as an error multiplier (1 = a textbook strike) and a power multiplier.
   *   body shape   shooting across the body, or turned away from the target, costs accuracy (agility and balance soften it)
   *   momentum     sideways or backwards running at the moment of contact; off balance after a skill move / challenge
   *   stronger foot  a target that needs the weaker foot (weak-foot stars)
   *   lane         a defender's lunging leg or body in the shooting lane
   *   fatigue      a tired human player
   *   first time   a ball struck on arrival: pace comes from the incoming ball, accuracy depends on how it came and on the finisher
   */
  P.shotCtx = function (p, ang, sf) {
    const s = p.card.sub, b = this.ball, dx = Math.cos(ang), dy = Math.sin(ang);
    const across = clamp((1 - (p.fx * dx + p.fy * dy)) / 2, 0, 1);
    const body = 1 + 1.4 * Math.pow(across, 1.5) * (1.3 - 0.6 * p.agil);
    const mx = p.sprintMax || 8, lat = Math.abs(p.vx * dy - p.vy * dx) / mx, back = Math.max(0, -(p.vx * dx + p.vy * dy)) / mx;
    let mom = 1 + 0.35 * lat + 0.4 * back;
    if (p.cool.stun > 0 || p.skill || p.cool.fooled > 0) mom *= 1.35;
    const cross = p.fx * dy - p.fy * dx, wf = (p.card.details && p.card.details.weakFoot) || 3, left = p.card.details && p.card.details.foot === 'Left';
    const weakSide = left ? cross > 0.15 : cross < -0.15;
    let foot = weakSide ? 1 + (5 - wf) * 0.1 * clamp(Math.abs(cross) / 0.4, 0, 1) : 1;
    if (this.hx >= 7) { const k = this.strikeFoot(p, dx, dy, sf); p._kf = k; foot = k.weak ? 1 + (5 - wf) * 0.1 : k.out ? 1.12 : 1; }      // v421: the foot he really hits it with
    let lane = 0;
    for (const o of this.players) {
      if (o.team === p.team || o.isGK) continue;
      const vx = o.x - p.x, vy = o.y - p.y, al = vx * dx + vy * dy;
      if (al < 0.4 || al > 11) continue;
      const pd = Math.abs(vx * dy - vy * dx);
      lane = Math.max(lane, clamp(1 - pd / 2.2, 0, 1) * (1 - al / 11) * (o.cool.slide > 0 ? 1.4 : 1));
    }
    const tired = p.stamina < 45 ? 1 + (45 - p.stamina) / 120 : 1;
    const ft = b.gotT != null && this.t - b.gotT < 0.35 && !b.owner ? 1 : (b.owner === p && this.t - (b.gotT == null ? -9 : b.gotT) < 0.35 ? 1 : 0);
    return { body, mom, foot, lane: 1 + 0.5 * lane, tired, ft, across };
  };

  /* v478 (JODIO): Champions League clubs from the round of 16 on: decide quicker, five steps stronger, shoot sooner, lose the ball less, beat the keeper more. Measured at round-of-16 strength: 3.9 -> 7.9 goals a match (26 to 35 matches). */
  const KX_S = 1.2, KX_L = 5;
  const KX_V = 0.1, KX_T = 0.45;
  const KX_SAVE = 0.35;
  /** A kicked/loose ball struck on the move. Types: normal, low, finesse, chip, power, volley, header (and auto-picked by ball height). */
  P.shotType = function (p, opt) {
    if (opt.type) return opt.type;
    const z = this.ball.owner === p ? 0 : this.ball.z;
    if (z > 1.35) return 'header';
    if (this.ball.owner === p && this.ball.airZ > 1.2 && this.t - this.ball.airT < 0.45) return 'header';   // v332 (JODIO): timed finishing from a cross is a header, with his heading accuracy
    if (z > 0.3) return 'volley';
    if ((p.pf['Finesse Shot'] || 0)) return 'finesse';
    if ((p.pf['Power Shot'] || 0)) return 'power';
    if ((p.pf['Low Driven Shot'] || 0)) return 'low';
    return 'normal';
  };

  /** Shoot at goal. aim ∈ [-1, 1] (top/bottom post), power ∈ [0.2, 1]. `bar` = the human's raw power-bar fill (0..1).
   *  opt: {long, type, timing:{kind:'green'|'early'|'none', d}, assist, first}. */
  P.shoot = function (p, aim, power, bar, opt) {
    if (this.hx >= 18 && p._lkB > this.t && !this.penaltyKick && !this.sp) { p._lkB = 0; this.shoot(p, aim, power, bar, Object.assign({}, opt, { onFrame: true })); if (this.ball.shot && this.ball.shot.by === p) this.ball.shot.gte = Math.max(this.ball.shot.gte || 0, 1); return; }      // v446: the end of a Team Connection
    if (!(this.sp && this.sp.taker === p && this.sp.noShoot) && this.deferKick(p, () => this.shoot(p, aim, power, bar, opt))) return;
    opt = opt || {};
    if (this.sp && this.sp.taker === p && this.sp.noShoot) return;                  // at a kick-off, throw-in or goal kick the taker may only pass
    const longS = !!opt.long;                                                      // an AI 'have a go' from distance: full power, rising ball
    if (longS) power = 1;
    const s = p.card.sub, dir = this.teams[p.team].dir, b = this.ball;
    const gx = dir > 0 ? PITCH_W : 0;
    const d = len(gx - p.x, PH2 - p.y);
    let type = this.shotType(p, opt); const loose = b.owner !== p;
    if (type !== 'header' && !this.penaltyKick && !(this.sp && this.sp.taker === p) && ((b.owner === p && b.airZ > 1.2 && this.t - b.airT < 0.5) || (b.owner !== p && b.z > 0.9 && b.last && b.last !== p && b.last.team === p.team && !b.shot))) type = 'header';   // v339 (JODIO): a finish off a cross or long ball is a header (Precision Header+ or not), never a low driven shot
    if (type === 'header' && !this.penaltyKick && !this.inBox(p, 1 - p.team)) type = (b.owner !== p && b.z > 0.3) ? 'volley' : 'normal';   // v372 (JODIO): a header at goal only works inside the opponent's box; outside it is an ordinary strike
    let greenPS = false;   // v325 (JODIO): a human's Power Shot / Finesse Shot only fire when the bar is released in the green zone, and then the ball rises higher
    if (bar != null && this.hx >= 33) { greenPS = type === 'power' || type === 'finesse'; } else if (bar != null && (type === 'power' || type === 'finesse')) { const zz = this.shotZone(p); if (bar >= zz.lo && bar <= zz.hi) greenPS = true; else if (bar < zz.lo) { type = 'low'; if (!this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 3, text: 'LOW DRIVEN', color: '#ffd040', life: 0.9 }); } else type = 'normal'; }   // v329: below green = a low driven shot with a pop-up
    if (this.hx >= 36 && bar != null && bar < 0.5 && type === 'power' && !this.penaltyKick && !(this.sp && this.sp.taker === p)) { type = 'normal'; greenPS = false; } /* v477 (JODIO): a Power Shot needs half the bar, and only outside the box */
    const h19 = this.hx >= 19, open19 = h19 && !this.penaltyKick && !(this.sp && this.sp.taker === p), inB = this.inBox(p, 1 - p.team);
    let calm = false; if (open19 && type === 'power' && inB) { type = 'normal'; calm = true; greenPS = false; }      // v447 (JODIO): a Power Shot is for outside the box, on every pitch; inside it he simply finishes well
    const AS = ASSIST[opt.assist || this.assist];
    const finesse = type === 'finesse', powerPS = type === 'power', low = type === 'low', chip = type === 'chip', volley = type === 'volley', head = type === 'header';
    if (head && b.z < 1.75) b.z = 1.75;   // v332 (JODIO): the header leaves from the head, not the feet
    const gk = this.players.find(o => o.isGK && o.team !== p.team);
    let ty = opt.ty != null ? opt.ty : PH2 + aim * (GOAL_HALF - 0.55);
    const netShot = opt.ty != null && !this.penaltyKick && this.rng() < (this.ctlOf(p) && (opt.assist || this.assist) === 'full' ? 0.65 : 0.9);   // v309 (JODIO): full auto nerfed, fewer of its shots are forced on frame   // v138: 9 in 10 semi / full-auto shots go into the net even when he is not facing the goal
    if (netShot) ty = PH2 + clamp(ty - PH2, -(GOAL_HALF - 0.9), GOAL_HALF - 0.9);
    if (netShot && (opt.assist || this.assist) === 'full' && this.ctlOf(p) && !head && !chip) {   // v206 (JODIO): your full-auto shots and finesse curlers go wider, out by the post (better finishers closer to it)
      const fin0 = nrm(d > 20 ? s.longShots : s.finishing);
      let off = ty - PH2;
      if (Math.abs(off) < 1.5 && gk && Math.abs(gk.y - PH2) > 0.5) off = gk.y > PH2 ? -1 : 1;                           // straight at the keeper: the open side
      const wide = (GOAL_HALF - 0.9) * (finesse ? 0.5 + 0.15 * fin0 : 0.72 + 0.22 * fin0);
      ty = PH2 + (Math.sign(off) || 1) * clamp(Math.max(Math.abs(off), wide), 0, GOAL_HALF - 0.6);
    }
    if (open19 && finesse && Math.abs(PH2 - p.y) > 2 && d > 7) { const fs = Math.sign(PH2 - p.y); ty = PH2 + fs * (GOAL_HALF - 0.45 - 0.5 * (1 - nrm(s.finishing))); aim = fs * Math.max(0.6, Math.abs(aim));
      if (this.hx >= 37 && bar != null) { const w = opt.ty != null ? opt.ty - PH2 : aim * GOAL_HALF; this._fq9 = w * fs > 1.2 ? 1 : 0; if (!this._fq9) ty = PH2 + clamp(w, -(GOAL_HALF - 0.6), GOAL_HALF - 0.6); } }      /* v478 (JODIO): your finesse shot only curls into the far post when you aim there; aimed at the keeper or the near post it goes there, and is easy to save */      // v447 (JODIO): a finesse shot always bends into the far post
    const ps0 = p.card.position, elite = ((!!this.tac[p.team].elite || ps0 === 'ST' || ps0 === 'CF' || ps0 === 'RW' || ps0 === 'LW' || this.uclT[p.team]) && !this.ctlOf(p) && !p.isGK) || !!opt.onFrame;   // A1 teams, and every AI striker / winger in any league: shots always on frame
    const autoA = !!opt.auto || elite, humanAs = (autoA || ((bar != null || opt.human) && this.assist !== 'manual')) && (!opt.long || elite) && !this.penaltyKick;
    // auto-assist with no aim given: pick a corner away from the keeper; how close to the post depends on the shooter's finishing
    if (humanAs && (autoA || this.assist === 'full') && aim === 0 && opt.ty == null && !head && !chip) {
      const side = gk && Math.abs(gk.y - PH2) > 0.8 ? (gk.y > PH2 ? -1 : 1) : (this.rng() < 0.5 ? -1 : 1);
      ty = PH2 + side * (GOAL_HALF - 0.55) * clamp(0.35 + 0.55 * nrm(d > 20 ? s.longShots : s.finishing) + this.gauss() * 0.1, 0.2, 0.95);
    }
    if (this.hx >= 6 && opt.ty != null && bar != null) ty = PH2 + clamp((ty - PH2) * 1.17, -(GOAL_HALF - 0.55), GOAL_HALF - 0.55);      // v420: he has run closer by the time he strikes, so the same body angle would end nearer the keeper
    let speed = (11 + 22 * nrm(s.shotPower)) * (0.5 + 0.5 * power) * (this.hx >= 10 ? 0.84 : 1);      // v430 (JODIO): shots are slower, so you see them fly
    //                // power stat scales how hard it is hit
    if (this.hx >= 6 && bar != null && !this.penaltyKick && len(p.vx, p.vy) > 2.5) speed *= 1.03;      // v420: the run goes into the ball
    const hold9 = this.hx >= 21 && open19 && !head && !volley && !loose ? this.holder(p) : null; if (hold9) speed *= 0.84 + 0.1 * hold9.k;      // v451 (JODIO): with a man's arm on him he cannot get everything into it; a strong player loses less
    if (open19) speed *= finesse ? 0.84 : 0.92;      // v447 (JODIO): a little slower, so the flight can be seen
    if (powerPS) speed *= (p.pf['Power Shot'] || 0) ? 1 + (h19 ? 0.1 : 0.15) * p.pf['Power Shot'] : 1.12;
    if (low) speed *= 1.3;                                                          // v208 (JODIO): low driven shots fly 30% faster
    // the stat that decides the accuracy of this kind of strike
    const fin = head ? nrm(0.5 * (s.headingAccuracy || 55) + 0.25 * (s.positioning || 55) + 0.25 * (s.finishing || 55))
      : volley ? nrm(0.65 * (s.volleys || s.finishing || 55) + 0.35 * (s.finishing || 55))
      : nrm(d > 20 ? s.longShots : s.finishing);
    let err = 0.02 + 0.36 * Math.pow(1 - fin, 1.3) + (d / 40) * (d > 20 ? 0.1 : 0.07) + (power > 0.9 ? 0.04 : 0);
    if (this.pressure(p) < 2) err *= 1 + (1 - nrm(s.composure)) * 0.7;
    if (p.tr.has('fin')) err *= 0.85;
    if (d > 20 && p.tr.has('lng')) err *= 0.85;
    if (volley && (bar != null || opt.human) && this.assist !== 'manual') err *= 0.8;          // assisted volleys are easier to keep on frame
    if (volley || head) err *= p.tr.has('wka') && head ? 1.5 : p.tr.has('air') && head ? 0.8 : 1;
    if (this.bigMoment(p)) err *= 0.85;
    if (p.tr.has('sub') && (parseInt(this.minute(), 10) >= 70)) err *= 0.85;
    if (!this.ctlOf(p)) err *= 1 - 0.18 * this.eliteT[p.team];                     // v219: elite AI finishes more calmly
    if (calm) err *= p.pf['Power Shot'] ? 0.5 : 0.75; if (h19 && (powerPS && p.pf['Power Shot'] || finesse && p.pf['Finesse Shot'] || low && p.pf['Low Driven Shot'] || head && p.pf['Precision Header'] || volley && p.pf['Acrobatic'] || chip && p.pf['Chip Shot'])) err *= 0.55;      // v447: the right PlayStyle for this strike: twice as accurate
    if (powerPS) err *= 1.18;                                                       // wind-up strikes trade accuracy for pace
    // v148 PlayStyles per the guide: Low Driven = accuracy (its speed is the attributes' own), Precision Header = header accuracy + power, Acrobatic = volleys, Chip = chips, Gamechanger = fancy / awkward strikes under pressure
    if (low) err *= 1 - 0.3 * (p.pf['Low Driven Shot'] || 0);
    if (head) err *= 1 - 0.35 * (p.pf['Precision Header'] || 0);
    if (volley) err *= 1 - 0.3 * (p.pf['Acrobatic'] || 0);
    if (chip) err *= 1 - 0.4 * (p.pf['Chip Shot'] || 0);
    if (this.pressure(p) >= 1) err *= 1 - 0.25 * (p.pf['Gamechanger'] || 0);
    const bk = this.boxKiller(p);
    if (bk) { err *= 0.35; speed *= 1.06; }
    else if (!opt.human && this.elite85(p)) { err *= 0.6; speed *= 1.04; }          // an 85+ striker of the ball is deadly from anywhere, not just in the box
    err /= p.mood;
    const isPen = !!this.penaltyKick;
    // v128 finisher edge: a high-finishing striker inside the box (human or AI) places it better and is harder to save, to a degree (full inside ~11 m, gone by 19 m)
    const fe = !isPen && !longS && !head && !chip && opt.ty == null ? clamp((nrm(s.finishing) - 0.55) / 0.45, 0, 1) * clamp((19 - d) / 8, 0, 1) : 0;
    if (fe && !bk) err *= 1 - 0.35 * fe;
    if (fe && (bar != null || opt.human) && gk) { const side = Math.abs(gk.y - PH2) > 0.8 ? (gk.y > PH2 ? -1 : 1) : (this.rng() < 0.5 ? -1 : 1); ty += (PH2 + side * (GOAL_HALF - 0.8) - ty) * 0.5 * fe; }
    // the error model: body shape, momentum, foot, lane, fatigue, first time. Penalties are a quiet run-up: none of it applies.
    const ang0 = Math.atan2(ty - p.y, gx - p.x);
    const X = isPen ? null : this.shotCtx(p, ang0, finesse ? 2 : 1);
    if (X) {
      err *= X.body * X.mom * X.foot * X.lane * X.tired * 0.93;
      if (X.ft && !head) { err *= 1 + 0.25 * (1 - nrm(0.5 * (s.finishing || 55) + 0.5 * (s.ballControl || 55))); speed *= 1 + 0.12 * clamp((b.gotSp || 0) / 22, 0, 1); }
      if (X.ft && (b.owner !== p)) speed *= 1;
    }
    // header: power and direction come from the jump timing, positioning and strength against the marker
    let jt = 1, win = 1;
    if (head) {
      const own = 0.5 * nrm(s.strength) + 0.5 * nrm(s.jumping), peak = 1.5 + 0.6 * nrm(s.jumping);
      jt = 1 - clamp(Math.abs(b.z - peak) / 1.0, 0, 1);
      let opp = 0.35; for (const o of this.players) if (o.team !== p.team && !o.isGK && dist(o, p) < 1.9) opp = Math.max(opp, 0.5 * nrm(o.card.sub.strength) + 0.5 * nrm(o.card.sub.jumping) + 0.12 * (o.pf['Aerial Fortress'] || 0));
      win = clamp(0.55 + own - opp, 0.2, 1);
      speed = (6 + 14 * nrm(0.35 * (s.headingAccuracy || 55) + 0.25 * (s.jumping || 55) + 0.25 * (s.strength || 55) + 0.15 * (s.positioning || 55))) * (0.5 + 0.5 * power) * (0.55 + 0.45 * jt * win);
      err *= 1 + (1 - jt) * 0.9 + (1 - win) * 0.7;
      speed *= 1 + 0.12 * (p.pf['Precision Header'] || 0) + 0.15 * (p.pf['Power Header'] || 0);   // v166: Power Header+ heads it harder
      speed *= 1.35;   // v327 (JODIO): headers are faster
      err *= 1 - 0.4 * clamp((nrm(s.headingAccuracy || 55) - 0.6) / 0.4, 0, 1);   // good heading accuracy: a true header
    }
    let skied = 0, timeCut = 1;
    if (bar != null && this.hx >= 33) err *= 0.6; /* v474 (JODIO): no green zone any more: the bar is only how hard he hits it */
    else if (bar != null) {
      // human power bar: green zone = clean strike; over-hit balloons it and sprays wide, under-hit is weak but tidy. Assists pull an
      // over- or under-charged bar back toward the sweet spot.
      const z = this.shotZone(p), mid = (z.lo + z.hi) / 2;
      bar = bar + (mid - bar) * AS.power * (bar > z.hi || bar < z.lo ? 1 : 0);
      if (bar >= z.lo && bar <= z.hi) { err *= 0.55; if (!this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 2, text: 'PERFECT!', color: '#60ff60', life: 0.7 }); }
      else if (bar > z.hi) { const over = bar - z.hi; err += over * 0.35 * (1.25 - fin); skied = over * (42 - 20 * nrm(s.shotPower)); }
      else err *= 0.9;
    }
    // timed finishing: a second press at the moment of contact green-hits the strike; a mistimed one drags it wide or takes the sting out of it
    const tm = opt.timing;
    if (tm) {
      if (tm.kind === 'green') { err *= 0.45; speed *= 1.04; this.fx({ type: 'text', x: p.x, y: p.y - 3.2, text: 'GREEN HIT!', color: '#40ff90', life: 0.9 }); }
      else if (tm.kind === 'early') {
        const off = clamp((tm.d - AS.win) / 0.25, 0, 1) * (1 - AS.time);
        err += off * 0.22; timeCut = 1 - 0.35 * off; speed *= timeCut;
        if (off > 0.12) this.fx({ type: 'text', x: p.x, y: p.y - 3.2, text: 'MISTIMED', color: '#ff9060', life: 0.8 });
      } else if (AS.needPress) err *= 1.12;                                          // fully manual and no timing press: a scruffier strike
    }
    if (this.penaltyKick) { err = (0.012 + Math.pow(1 - clamp((s.penalties || 50) / 99, 0, 1), 1.3) * 0.3) * (p.tr.has('pen') ? 0.6 : 1) * (this.bigMoment(p) ? 0.85 : 1); this.penaltyKick = false; }   // v186 (JODIO): accuracy comes from the Penalties stat: 95 hits the spot, 60 sprays
    // assisted shooting: a correction layer on the human's strike (lower difficulties keep a weak aim on frame)
    if (bar != null || opt.timing || opt.human) err *= AS.aim;
    if ((bar != null || opt.human) && this.assist !== 'manual') {                  // assisted shooting rewards a good finisher: more pace and a truer strike
      const fq = nrm(Math.max(s.finishing || 55, d > 20 ? s.longShots || 55 : 0)) * (this.assist === 'full' ? 0.85 : 0.75);
      err *= 1 - 0.35 * fq; speed *= 1 + 0.14 * fq;
    }
    let spin = this.gauss() * 0.12, tspin = (this.rng() - 0.4) * 0.4;
    let ang = Math.atan2(ty - p.y, gx - p.x);
    let curlComp = 0;
    const ff = p.pf['Finesse Shot'] || 0;
    const fkC = !this.penaltyKick && this.sp && this.sp.kind === 'FREE KICK' && this.sp.taker === p ? this.ctlOf(p) : null, knuck = !!(fkC && fkC.spKnuckle);
    const fkDirect = !!(this.sp && this.sp.kind === 'FREE KICK' && this.sp.taker === p);
    if ((!elite || open19 && finesse) && !knuck && (fkC || finesse || (s.curve > 82 && !chip && !head && this.rng() < 0.4))) {
      // v148 curl (JODIO, per the PlayStyles guide): the strike starts out wide on a diagonal and bends back in to the far post. Aim pre-compensates the bend.
      let side = aim === 0 ? (Math.abs(PH2 - p.y) > 2 ? Math.sign(PH2 - p.y) : (this.rng() < 0.5 ? -1 : 1)) : Math.sign(aim);     // with no aim given the curler goes for the far post
      if (fkC && (fkC.spCurve || 1) < 0) side = -side;                              // v187: outside of the boot, it bends away instead
      var dbK = fkC ? (p.pf['Dead Ball'] || 0) : 0;                                 // v188: Dead Ball (+) = a bigger, truer bend from a free kick
      spin = -side * dir * (finesse ? 0.8 * (1 + 0.45 * (ff || 0.8)) : 0.8) * (0.85 + 0.3 * nrm(s.curve));     // Finesse Shot+: +100% curve (silver +55%); the curve stat decides how much it bends
      tspin = 0.25;
      if (finesse) speed *= 1 + 0.08 * (ff || 0.8);
      const T = d / speed;
      spin *= 1 + 0.45 * (dbK || 0);
      if (open19 && finesse) spin *= this.hx >= 29 ? 1.5 : 2.4;      // v469 (JODIO): the finesse shot bent like a boomerang
      let comp = spin * this.ballM.magnus * T * 0.5; const lim = (open19 && finesse ? (this.hx >= 29 ? 0.36 + 0.03 * (ff || 0.6) : 0.66 + 0.045 * (ff || 0.6)) : finesse ? 0.4 + 0.12 * (ff || 0.8) : 0.4) + 0.2 * (dbK || 0);       // the run-up angle is capped (gold 0.64 rad, silver 0.56): a longer shot bends a little less instead
      if (Math.abs(comp) > lim) { spin *= lim / Math.abs(comp); comp = Math.sign(comp) * lim; }
      curlComp = comp;
      err *= finesse ? 1 - 0.3 * (ff || 0.8) : 1;
      err *= 1 - 0.35 * (dbK || 0);
    }
    if (elite && !(open19 && finesse)) { spin = 0; curlComp = 0; }                                       // no curl or swerve: it goes where it was aimed
    if (knuck) { const db = p.pf['Dead Ball'] || 0; spin = (this.gauss() * 0.5 + (this.rng() < 0.5 ? -0.3 : 0.3)) * (1 + 0.4 * db); tspin = -0.25 * db; speed *= 1.1 + 0.06 * db; curlComp = 0; err *= 1 - 0.35 * db; }   // v188: Dead Ball (+) knuckles harder (more dip) and truer   // v187 knuckleball: no spin, wobbles and dips late
    if (powerPS && !elite) { tspin = 0; if (this.rng() < 0.25 + 0.3 * nrm(s.shotPower)) spin = this.gauss() * 0.6; }    // a hard, spinless strike can knuckle and dip late
    if ((p.pf['Power Shot'] || 0) >= 1) spin = 0;                                          // v139: a Power Shot+ player's strike never curves or knuckles: it goes dead straight
    if (volley) tspin = 0.55;
    if (low) tspin = 0.6;
    ang += this.gauss() * err * (elite ? 0.35 : 1);
    // assisted shots are pulled back onto the frame (most of the time for good finishers; poor ones can still miss)
    if (humanAs && (!head || elite || nrm(s.headingAccuracy || 55) > 0.8)) {
      const fullA = autoA || this.assist === 'full', keep = elite || netShot ? 1 : this.assist === 'semi' && !autoA ? clamp(0.8 + 0.18 * fin, 0.8, 0.99) : clamp((fullA ? 0.6 : 0.3) + (fullA ? 0.38 : 0.4) * fin, 0.2, 0.97);   // semi assist keeps about 80-97% of shots on frame
      const yG = p.y + Math.tan(ang) * (gx - p.x), lim = GOAL_HALF - 0.35;
      if (Math.abs(yG - PH2) > lim && Math.cos(ang) * dir > 0 && this.rng() < keep) ang = Math.atan2(PH2 + clamp(yG - PH2, -lim, lim) - p.y, gx - p.x);
    }
    // scuffed / toe-poked: a poor strike (large error) sometimes catches the ball badly
    const sc = clamp((err - 0.14) * 0.3, 0, 0.18);
    let scuff = false;
    if (sc > 0 && !elite && this.rng() < sc) { scuff = true; speed *= 0.55; ang += this.gauss() * 0.12; }
    // harder hit = higher: full-power strikes lift off the ground; accurate finishers keep it down (the shot-accuracy stat), weak ones balloon
    let lift = (bar != null || longS ? (humanAs ? 9 : 11) * (1 + 0.015 * Math.max(0, d - 20)) : 1.6) * clamp((power - 0.45) / 0.55, 0, 1) * (1.15 - 0.75 * fin) * (low ? 0.25 : 1) * 2;   // v137: shots fly up to 2x as high
    let vz = (low ? 0.3 : 0.6 + this.rng() * 2.2 * (1 - fin * 0.7)) + lift + skied + (greenPS ? 1.1 : 0);
    if (volley) vz = 0.3 + this.rng() * 1.2 * (1 - fin) + lift * 0.6 + Math.max(0, b.z - 0.5) * -0.8;       // taken on the half-turn: keeps down if it is hit cleanly
    if (head) vz = -(0.6 + 2.6 * nrm(s.headingAccuracy) * jt) * (1 + 0.5 * clamp((nrm(s.headingAccuracy || 55) - 0.6) / 0.4, 0, 1)) + (1 - jt) * 3.2 + this.gauss() * 0.5 * (1 - fin);   // v327: a good header is driven down and bounces up past the keeper   // nodded down; a mistimed jump sends it up
    if (scuff) vz *= 0.5;
    if (finesse && curlComp && !chip && !isPen && this._fq9 !== 0 && Math.abs(p.y - PH2) > 2 && Math.abs(gx - p.x) > 4) {   // v223 (JODIO): a finesse shot to the far post finishes at the far post: aim error may push it wide, not back into the middle
      const dx = gx - p.x, ay = p.y + Math.tan(ang) * dx, fs = Math.sign(PH2 - p.y);
      if (Math.sign(ay - PH2) === fs || Math.abs(ay - PH2) < 1) { const minOff = open19 ? GOAL_HALF - 0.75 - 0.9 * (1 - fin) : GOAL_HALF - 2.5 - 1.0 * (1 - fin); if ((ay - PH2) * fs < minOff) ang = Math.atan2(PH2 + fs * minOff - p.y, dx); }
    }
    const curlAimY = curlComp && !chip ? p.y + Math.tan(ang) * (gx - p.x) : null;                               // v149: where the curler is meant to cross the line (the keeper reads the swerve from this)
    if (curlComp && !chip) ang -= curlComp;                                          // v148: the bend is added to the launch angle last, after the aim, the error and the keep-on-frame pull-back, so an assisted curler still starts wide and bends back in
    if (chip) {
      // reads the keeper: a lob with the apex above his reach that drops under the bar. Goes where he is not; a keeper on his line is hard to lift it over.
      const kd = gk ? Math.abs(gk.x - gx) : 0, T = clamp(1.25 + 0.012 * d, 1.1, 1.75);
      speed = Math.max(4, (d * 0.92) / T) * (1 + this.gauss() * 0.04 * (1 - fin));
      vz = 4.905 * T * (1 + this.gauss() * 0.05 * (1 - fin) * (1 - 0.5 * (p.pf['Chip Shot'] || 0)) + (kd < 1.8 ? 0.05 : 0));
      tspin = -1.0; spin *= 0.4; err *= 0.6;
    }
    // v187: penalties and direct free kicks: the keeper picks a side (or stays in the middle) at random before the strike
    if (isPen) { const gk0 = this.players.find(q => q.isGK && q.team !== p.team); if (gk0) { gk0._guess = this.ctls[gk0.team] ? (gk0._penPick || 0) : this.hx >= 5 ? (r => r < 0.4 ? -1 : r < 0.8 ? 1 : 0)(this.rng()) : [-1, 0, 1][Math.floor(this.rng() * 3)]; if (this.hx >= 5) gk0._read = this.rng() < 0.04 + 0.12 * nrm(gk0.card.sub.gkReflexes || 60) && !this.ctls[gk0.team]; gk0._penPick = null; } }   // v207: free kicks are no longer guessed: the keeper dives at the ball
    // v197 (JODIO): a human 94+ shooter never hits it at the keeper: a strike heading within 1.6 m of him is switched to the open side
    { const sho = Math.max(p.card.face && p.card.face.sho || 0, s.finishing || 0);
      if (sho >= 94 && this.ctlOf(p) && gk && !isPen && !chip && !head && Math.abs(gx - p.x) > 1) { const dx = gx - p.x, cross = curlAimY != null ? curlAimY : p.y + Math.tan(ang + (curlComp && !chip ? curlComp : 0)) * dx;
        if (Math.abs(cross - gk.y) < 1.6) { const side = Math.abs(gk.y - PH2) > 0.5 ? (gk.y > PH2 ? -1 : 1) : (cross >= gk.y ? 1 : -1); ang = Math.atan2(PH2 + side * (GOAL_HALF - 0.9) - p.y, dx) - (curlComp && !chip ? curlComp : 0); } } }
    // v196 (JODIO): assisted shooting for a human shooter: full auto keeps 95% of shots on frame, semi auto 90% (semi still goes where he aimed; only a shot that would miss is pulled inside the post / under the bar)
    { const am = opt.assist || this.assist;
      if (this.ctlOf(p) && (am === 'full' || am === 'semi') && !isPen && !chip && !head && Math.abs(gx - p.x) > 1 && this.rng() < (am === 'full' ? 0.6 : 0.66)) {   // forced share; with shots that stay on frame by themselves the total lands at about 95% / 90%
        const dx = gx - p.x, aimed = curlAimY != null ? curlAimY : p.y + Math.tan(ang) * dx, lim = GOAL_HALF - 0.35, ty = clamp(aimed, PH2 - lim, PH2 + lim);
        if (ty !== aimed) { ang = Math.atan2(ty - p.y, dx) - (curlComp && !chip ? curlComp : 0); }
        if (!curlComp) spin *= 0.3;                                                    // no wild swerve taking it back off target
        const T = Math.abs(dx) / Math.max(1, Math.abs(Math.cos(ang)) * speed), zT = vz * T - 4.905 * T * T;
        if (zT > GOAL_H - 0.3) vz = (GOAL_H * 0.65 + 4.905 * T * T) / T; } }
    // v182 (JODIO: "very long full-power shots: 0% chance of a goal"): from 30 m or more at full power it always flies over the bar
    if (!isPen && !chip && !head && d >= 30 && power >= 0.95 && !opt.onFrame) { const T = d / Math.max(8, speed); vz = Math.max(vz, (6 + 4.905 * T * T) / T); }
    if (opt.onFrame && !head) { const T = Math.abs(gx - p.x) / Math.max(1, Math.abs(Math.cos(ang)) * speed), zT = vz * T - 4.905 * T * T; if (zT > GOAL_H - 0.45) vz = (GOAL_H * 0.55 + 4.905 * T * T) / T; }   // v342 (JODIO): a Range Finder strike never flies over the bar
    if (fkC && this.hx >= 5 && !chip && !isPen && !head) { const f = this.fkSolve(p, power, fkC.spH, knuck), q0 = clamp(this.dead(p), 0, 1); speed = f.speed; vz = f.vz + this.gauss() * (0.16 + 0.5 * (1 - q0)) * (knuck ? 1.7 : 1) + (power > 0.94 ? 0.9 * (1 - 0.6 * q0) : 0); fkC.spH = null; }      // v419: a full bar is hard to keep down
    if (isPen && this.hx >= 5) { const k = this.penStrike(p, power); ang = k.ang; speed = k.speed; vz = k.vz; spin = 0; tspin = 0; curlComp = 0; }
    if (bar != null && this.hx >= 6) { if (!isPen && !fkDirect) p.cool.follow = 0.5; } else if (bar != null) { p.cool.plant = 0.12; p.vx *= 0.8; p.vy *= 0.8; }                               // v327 (JODIO): shots can be hit on the run: he barely breaks stride
    if (open19 && !isPen && !head && !chip && !low && !volley && !scuff && !skied && !(opt.long && power >= 0.95 && d >= 30) && (finesse && curlComp || powerPS || d > 14)) {      // v447: it flies in under the bar instead of rolling over the line
      const T = Math.hypot(d, ty - p.y) / Math.max(8, speed * (1 - 0.0065 * d)) * (finesse ? 1.1 : 1.02), zt = clamp((finesse ? 1.7 : 1.4) + 0.55 * this.gauss() * (1.3 - fin), 0.3, finesse ? 2.7 : 3), v0 = (zt + 4.905 * T * T) / T; vz = finesse || this.rng() < 0.7 ? v0 : vz; }
    if (curlComp && !chip && Math.abs(gx - p.x) > 4) {   // v223 (JODIO): the launch angle is solved on the real flight (spin fading, drag, bounces), so a curler aimed at the far post bends in and finishes at the far post instead of drifting back to the middle
      const dx = gx - p.x, tgt = p.y + Math.tan(ang + curlComp) * dx;
      for (let it = 0; it < 3; it++) { const yc = this.curlCross(p.x, p.y, Math.cos(ang) * speed, Math.sin(ang) * speed, vz, spin, tspin, gx); if (yc == null || Math.abs(tgt - yc) < 0.05) break; ang += dir * Math.atan2(tgt - yc, Math.abs(dx)); }
    }
    let tight = 0; if (this.hx >= 6 && !isPen && !fkDirect) {      // v420: from the byline there is hardly any goal to see. tight = 0 (open) .. 1 (almost none); most of those go across the face or into the side netting, for everybody and every kind of shot
      const ax = Math.max(0.3, Math.abs(gx - b.x)), ay = Math.abs(b.y - PH2), see = Math.atan2(ay + GOAL_HALF, ax) - Math.atan2(ay - GOAL_HALF, ax); tight = clamp((0.68 - see / (2 * Math.atan2(GOAL_HALF, Math.sqrt(ax * ax + ay * ay)))) / 0.24, 0, 1);      /* against the same distance straight in front, so a long shot from the middle is not a tight one */
      if (tight > 0 && this.rng() < 0.97 * tight) { const sd = b.y > PH2 ? 1 : -1, y = this.rng() < 0.45 ? PH2 + sd * (GOAL_HALF + 0.5 + 0.9 * this.rng() + Math.min(5, Math.max(0, ay - GOAL_HALF) / ax * 0.7)) : PH2 - sd * (GOAL_HALF + 5 + 9 * this.rng() + 6 * tight); ang = Math.atan2(y - b.y, gx - b.x); spin = 0; }
    }
    // v425 (hx 8, JODIO): livelier strikes with real ball flight. A clean, hard hit without spin is a knuckleball: the air pushes it one way, then the other, and it drops late. The rest leave the foot faster and dip more.
    let kn = null; if (this.hx >= 8 && !isPen && !head && !chip && !tight) {
      if (!fkDirect) { if (this.hx < 10) speed *= 1.05; if (!finesse) tspin += 0.22 * power; }
      if (h19 && (knuck || !finesse && !low && !curlComp && power > 0.55 && !inB && d > 14 && this.rng() < 0.45 + 0.5 * nrm(s.shotPower))) { spin = 0; tspin = Math.min(tspin, 0.1); kn = { a: (0.75 + 0.55 * nrm(s.shotPower)) * (this.rng() < 0.5 ? -1 : 1), w: 6.5 + 2.5 * this.rng(), p: 0.6 * this.rng(), t0: this.t, big: 1 }; }      // v447 (JODIO): a knuckleball you can see: it wobbles left and right, then drops
      else if (!h19 && (knuck || !finesse && !low && !curlComp && power > 0.72 && d > 13 && this.rng() < 0.25 + 0.5 * nrm(s.shotPower))) { spin = 0; tspin = Math.min(tspin, 0.15); kn = { a: (0.22 + 0.2 * nrm(s.shotPower)) * (this.rng() < 0.5 ? -1 : 1), w: 5.5 + 3 * this.rng(), p: 0.6 * this.rng(), t0: this.t }; }
    }
    this.kick(p, Math.cos(ang) * speed, Math.sin(ang) * speed, vz, spin, powerPS ? 'power' : (finesse ? 'finesse' : 'shot'), tspin);
    p.kickType = 'shot';
    if (h19 && !this.headless && this.ctlOf(p) && !head && !chip && p._kf) this.fx({ type: 'text', x: p.x, y: p.y - 4.1, text: (p._kf.left ? 'LEFT FOOT' : 'RIGHT FOOT') + (hold9 ? ' · PRESSED' : kn ? ' · KNUCKLEBALL' : finesse ? ' · CURL' : powerPS ? ' · POWER SHOT' : ''), color: kn ? '#ffd23c' : finesse ? '#7fe6ff' : '#ffffff', life: 0.9 });
    const q = clamp(1 - err / 0.32, 0, 1);
    this.ball.shot = { team: p.team, by: p, saveChecked: false, pen: isPen, fk: fkDirect && !isPen, bk, fe, type, q, tight, scuff, green: !!(tm && tm.kind === 'green'), curl: curlAimY != null ? Math.abs(curlComp) : 0, aimY: curlAimY, pw: power, fx: p.x }; if (kn) this.ball.shot.kn = kn; if (opt.gte) this.ball.shot.gte = opt.gte;
    this.stats.shots[p.team]++;
    if (!isPen) this.ev('shot', p, { head: !!head, volley: !!volley, chip: !!chip });
    if (this.learn && !isPen) { const sc = this.scout[p.team]; sc.shots++; if (Math.abs(p.x - (this.teams[p.team].dir > 0 ? PITCH_W : 0)) > 0.19 * PITCH_W) sc.longS++; }
    if (head && (p.pf['Precision Header'] || 0) >= 1 && !this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 3.4, text: 'PRECISION HEADER+', color: '#9fd8ff', life: 1.1 });   // v332 (JODIO): the PlayStyle pops up when used
    this.psIconAny(p, [powerPS && 'Power Shot', finesse && 'Finesse Shot', chip && 'Chip Shot', low && 'Low Driven Shot', volley && 'Acrobatic', head && 'Power Header', head && 'Precision Header', this.pressure(p) >= 1 && 'Gamechanger'], 'ball');   // v166: stays until the shot is over
    if (scuff && !this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 3.2, text: 'SCUFFED', color: '#c0c0c0', life: 0.7 });
  };

  /** First-time strike at a ball that is not under control: a volley, half-volley or header decided by its height at contact. */
  P.firstTime = function (p, aim, power, human) {
    const b = this.ball;
    b.gotT = this.t; b.gotSp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    p.cool.plant = 0.06;
    this.shoot(p, aim, power, null, { human: !!human, assist: this.assist });
  };
  /** SHOOT pressed without the ball: strike a loose ball in the attacking third at once, or arm a first-time strike for when it arrives. */
  P.loosePress = function (p, c, dx, dy) {
    const b = this.ball; if (b.owner || b.noPick === p) return false;
    const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0;
    const air = b.z > 0.6 || (b.passTo && b.passTo.p === p && b.vz !== 0);                  // a lob or cross still in the air can be armed from further out
    if (len(gx - b.x, PH2 - b.y) > (air ? 50 : 38)) return false;
    const aim = dy < -0.3 ? -1 : dy > 0.3 ? 1 : 0, d = dist(p, b), maxZ = 1.5 + 0.6 * nrm(p.card.sub.jumping);
    if (d < 2.2 && b.z <= maxZ) { this.firstTime(p, aim, 0.8, true); return true; }
    if (d < 9 && (b.z > 0.2 || len(b.vx, b.vy) > 2)) { c.arm = { until: this.t + 0.7, aim }; return true; }
    if (air && d < 26) { c.arm = { until: this.t + 1.9, aim }; return true; }                       // lobbed pass on its way: press SHOOT early and he volleys it first time as it arrives
    return false;
  };
  /** The AI meets a ball in the box: some finishers go first time instead of taking a touch. */
  P.aiFirstTime = function (p, sp) {
    const b = this.ball, tr = p.tr;
    if (p.cool.kick > 0 || p.cool.stun > 0 || !this.inBox(p, 1 - p.team) || !(b.z > 0.45 || sp > 9)) return false;
    if (b.last && b.last.team !== p.team && !(b.last.isGK)) return false;
    const fin = nrm(Math.max(p.card.sub.finishing || 55, p.card.sub.volleys || 55));
    if (this.rng() > 0.3 * fin * fin * (tr.has('box') ? 1.4 : 1) * (tr.has('sel') ? 0.6 : 1)) return false;
    const gk = this.players.find(o => o.team !== p.team && o.isGK), side = gk ? (gk.y < PH2 ? 1 : -1) : (this.rng() < 0.5 ? -1 : 1);
    this.tallyShot(p);
    this.firstTime(p, clamp(side * (0.3 + 0.5 * this.rng()), -1, 1), 0.7 + this.rng() * 0.3, false);
    return true;
  };

  /** An 85+ shooter (Shooting or Finishing) inside the box: sharper, harder to save, and keen to pull the trigger. */
  P.boxKiller = function (p) {
    if (p._bk === undefined) p._bk = Math.max(p.card.face && p.card.face.sho || 0, p.card.sub.finishing || 0) >= 85;
    return p._bk && this.inBox(p, p.team === 0 ? 1 : 0);
  };

  /** AI 85+ shooters (Shooting, Finishing or Long Shots) are sharper everywhere and keener to shoot. */
  P.elite85 = function (p) {
    if (p._el === undefined) p._el = !p.isGK && Math.max(p.card.face && p.card.face.sho || 0, p.card.sub.finishing || 0, p.card.sub.longShots || 0) >= 85;
    return p._el;
  };

  /** True when no outfield opponent is ahead of this carrier (level with him or nearer to goal) in a wide corridor: only the keeper is left. */
  P.isClear = function (p) {
    const dir = this.teams[p.team].dir;
    return !this.players.some(o => o.team !== p.team && !o.isGK && (o.x - p.x) * dir > -1.5 && Math.abs(o.y - p.y) < 26);
  };

  P.pressure = function (p) { let d = 1e9; this.players.forEach(o => { if (o.team !== p.team) d = Math.min(d, dist(o, p)); }); return d; };

  P.laneBlocked = function (from, to, noGK) {
    let n = 0;
    const dx = to.x - from.x, dy = to.y - from.y, L = len(dx, dy) || 1;
    this.players.forEach(o => {
      if (o.team === from.team || (noGK && o.isGK)) return;
      const t = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / (L * L), 0, 1);
      const px = from.x + dx * t, py = from.y + dy * t;
      const r = 0.7 + 1.4 * clamp(((o.card.sub.interceptions || 60) + 20 * (o.pf['Intercept'] || 0) - 60) / 30, 0, 1);
      if (t > 0.05 && t < 0.95 && len(o.x - px, o.y - py) < r) n++;
    });
    return n;
  };

  P.gauss = function () { let u = 0, v = 0; while (!u) u = this.rng(); while (!v) v = this.rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* ------------------------------ tackling ------------------------------- */
  /** League dribblers (AI sides at B3 and up) get an edge when the man in front of them is a real player. */

  /* ------------------ the Top 5 AI that learns how you play ------------------ */
  /** What the scouted side has done so far (blended with what earlier matches of the season showed): 0..1 shares and rates per minute. */
  P.scoutProfile = function (st, prior) {
    const s = this.scout[st], mins = Math.max(0.2, s.hold / 60), D = { wing: 0.4, long: 0.2, longShot: 0.25, skills: 1, line: 0.45, press: 1.3 };
    const mix = (obs, n, k, key) => { const pw = prior && prior[key] != null ? 6 : 0; return (obs * n + (prior && prior[key] != null ? prior[key] : D[key]) * pw + D[key] * k) / (n + pw + k); };
    const wing = mix(s.wing / Math.max(1, s.wing + s.centre), s.wing + s.centre > 0 ? Math.min(40, (s.wing + s.centre) / 10) : 0, 4, 'wing');
    return {
      wing, long: mix(s.longP / Math.max(1, s.passes), s.passes, 8, 'long'), longShot: mix(s.longS / Math.max(1, s.shots), s.shots, 3, 'longShot'),
      skills: mix(s.skills / mins, Math.min(20, mins * 2), 3, 'skills'), line: mix(s.lineS / Math.max(1, s.lineN), Math.min(30, s.lineN / 5), 3, 'line'), press: mix(s.preS / Math.max(1, s.preN), Math.min(30, s.preN / 5), 3, 'press'),
    };
  };
  /** Every tick: watch the scouted side (where it attacks, how high its line stands, how hard it closes the ball down); every few seconds re-plan. */
  P.learnStep = function (dt) {
    const b = this.ball;
    [0, 1].forEach(ti => {
      const L = this.learn[ti]; if (!L) return;
      const st = 1 - ti, s = this.scout[st], dir = this.teams[st].dir;
      if (b.owner && b.owner.team === st) { s.hold += dt; if (Math.abs(b.y - PH2) / PH2 > 0.5) s.wing += dt; else s.centre += dt; }
      else if (b.owner && b.owner.team === ti && Math.round(this.t * 60) % 6 === 0) {
        const own = dir > 0 ? 0 : PITCH_W; let sum = 0, n = 0, near = 0;
        this.players.forEach(p => { if (p.team !== st || p.isGK) return; if (p.slot >= 1 && p.slot <= (this.n7 ? FORMATIONS[this.tac[st].formation].nDef : 4)) { sum += Math.abs(p.x - own) / PITCH_W; n++; } if (dist(p, b.owner) < 12) near++; });
        if (n) { s.lineS += sum / n; s.lineN++; } s.preS += near; s.preN++;
      }
      if (this.t >= L.next && this.phase === 'play') { L.next = this.t + L.every; this.adaptTactic(ti, L); }
    });
  };
  /** Rebuild the tactic from the club's own one plus the answers to what the scouted side does. Pure arithmetic on match state: nothing random. */
  /** v263: every system has its own shape (index into FORM_KEYS): tiki-taka 4-3-3, wings 4-4-2, low block 5-3-2, counter 3-5-2, gegenpress 4-2-3-1, positional 3-2-4-1, high line 3-4-3, total football diamond, false nine 4-3-2-1 */
  const SYS_FORM = { tikitaka: 0, wings: 1, lowblock: 7, counter: 4, gegen: 2, positional: 10, highline: 5, total: 9, falsenine: 12, longball: 1 };
  /** After a change of system mid-match: new roles and traits for every outfield man from the new shape's labels and the new tactic's roles. */
  P.reroleTeam = function (ti) {
    const T = this.tac[ti], fk = T.formKey, fpos = posOf(fk);
    if (!fpos || !RUT.roleGroup || !RUT.roleOf || !RUT.effectiveTags) return;
    this.players.forEach(p => {
      if (p.team !== ti || p.isGK || p.slot < 1 || p.slot > 10) return;
      const rpos = fpos[p.slot], rg = RUT.roleGroup(rpos), own = p.card.role && RUT.ROLE_BY && RUT.roleFits(RUT.ROLE_BY[p.card.role], rg), chosen = !own && T.roles && rg && T.roles[rg] ? T.roles[rg] : undefined;
      p.role = RUT.roleOf(p.card, rpos, chosen); p.tr = RUT.effectiveTags(p.card, rpos, chosen);
    });
  };
  /**
   * v425 (JODIO: "each game feels the same"), hx 8: a computer side draws a game plan for every match and changes it as the match goes. A plan is a whole way of playing (shape, pressing, line, width)
   * plus a way of thinking on the ball. Half of it stays the club's own character. It changes after a while, after conceding, and when time is running out. Everything comes from the match's own dice.
   */
  const PLANS = [['tikitaka', 'carousel', '3-2-1'], ['positional', 'positional', '2-3-1'], ['gegen', 'storm', '2-2-2'], ['highline', 'vertical', '3-2-1'], ['wings', 'wings', '3-1-2'], ['wings', 'aerial', '2-2-2'], ['counter', 'counter', '1-2-3'], ['counter', 'snipers', '2-1-3'],
    ['lowblock', 'bunker', '1-2-3'], ['longball', 'direct', '2-1-3'], ['total', 'engine', '2-3-1'], ['total', 'samba', '3-2-1'], ['falsenine', 'icecold', '2-3-1'], ['gegen', 'chaos', '3-1-2']];
  P.planTick = function () {
    if (!this._rebuildTac || this.training || this.phase !== 'play') return; const hs = this.halfSeconds;
    for (let ti = 0; ti < 2; ti++) {
      if (this.ctls[ti] || this.hx >= 44 && this.tac[ti].fc) continue; const G = this._gp || (this._gp = []), g = G[ti] || (G[ti] = { used: [], next: 0, w0: this.tac[ti].width, form: this.tac[ti].formKey || (this.n7 ? (EIGHT ? '331' : '231') : '433'), own: this.minds[ti].w, fl: this.minds[ti].flair, sc: 0, n: 0 });
      const played = this.t + (this.half === 2 && this.t < hs ? hs : 0), left = 1 - played / (hs * 2), sc = this.score[ti] - this.score[1 - ti];
      if (sc < g.sc && g.next > this.t + 4) g.next = this.t + 4; g.sc = sc; if (this.t < g.next) continue;
      let pool = PLANS.map((p, i) => i).filter(i => !g.used.includes(i)); if (!pool.length) { g.used = g.used.slice(-1); pool = PLANS.map((p, i) => i).filter(i => !g.used.includes(i)); }
      const fit = i => { const k = PLANS[i][0]; let w = 1; if (g.n && sc < 0) w *= k === 'lowblock' || k === 'counter' ? 0.15 : k === 'gegen' || k === 'highline' || k === 'wings' ? 2 : 1; if (g.n && sc > 0 && left < 0.4) w *= k === 'lowblock' || k === 'counter' || k === 'tikitaka' ? 2.5 : 0.7;
        if (g.n && this.learn && this.learn[ti]) { const f = this.scoutProfile(1 - ti, this.learn[ti].prior); if (f.line > 0.52 && (k === 'counter' || k === 'longball')) w *= 2.5; if (f.line < 0.38 && (k === 'wings' || k === 'positional')) w *= 2.5; if (f.press > 2.1 && (k === 'longball' || k === 'total')) w *= 2; if (f.wing > 0.48 && k === 'lowblock') w *= 2; } return w; };      // from the second plan on it answers what you do
      const W = pool.map(fit); let r = this.rng() * W.reduce((a, b) => a + b, 0), j = 0; while (j < W.length - 1 && (r -= W[j]) > 0) j++;
      const id = pool[j], [trait, kind, pts] = PLANS[id]; g.used.push(id); g.id = id; g.n++; g.next = this.t + hs * (0.4 + 0.35 * this.rng());
      const T = this._rebuildTac(ti, pts + '|' + trait + '@' + Math.max(0, FORM_KEYS.indexOf(g.form))); if (sc < 0 && left < 0.25) { T.runs = 3; T.shoot *= 1.2; T.vert += 0.4; }
      T.width = Math.max(T.width, g.w0 * (trait === 'falsenine' || trait === 'counter' || trait === 'lowblock' ? 0.92 : trait === 'wings' ? 1.12 : 1.02));      // he keeps using the whole pitch
      this.tac[ti] = T; const L = this.learn && this.learn[ti]; if (L) { L.base = T; L.trait = trait; } this.reroleTeam(ti);
      if (RUT.Minds && RUT.Minds.tint) { const q = RUT.Minds.tint(g.own, g.fl, kind, 0.6); this.minds[ti].w = q.w; this.minds[ti].flair = q.flair; }
      if (!this.headless && g.n > 1) this.say((this.teams[ti].name + ': ' + TACTIC_TRAITS[trait].name).toUpperCase().slice(0, 56));
    }
  };
  P.adaptTactic = function (ti, L) {
    if (this.hx < 8 && L.sw && this._rebuildTac && this.t >= 20 && this.t - L.swAt >= 60) {   // v261 (JODIO): Rivals / Champions / Champions League sides change their whole way of playing to beat the human, and say so
      const sp = this.scoutProfile(1 - ti, L.prior), sc0 = this.score[ti] - this.score[1 - ti], sh = this.stats.shots ? this.stats.shots[1 - ti] - this.stats.shots[ti] : 0;
      if (sc0 < 0 || (sc0 === 0 && sh >= 3) || (L.swN === 0 && this.t >= 60 && sc0 <= 0)) {
        const rot = ['gegen', 'counter', 'tikitaka', 'wings', 'highline', 'lowblock', 'positional', 'total', 'falsenine'];
        let want = sp.line > 0.52 ? 'counter' : sp.line < 0.38 ? (sp.wing > 0.4 ? 'positional' : 'wings') : sp.long > 0.3 ? 'highline' : sp.press > 2.1 ? 'total' : sp.wing > 0.48 ? 'lowblock' : sp.wing < 0.3 ? 'wings' : 'gegen';
        if (want === L.trait) want = rot[(rot.indexOf(want) + 1 + L.swN) % rot.length];
        const pts = [[2, 2, 2], [3, 2, 1], [1, 2, 3], [2, 3, 1], [3, 1, 2]][(L.swN + this.score[ti] + this.score[1 - ti]) % 5];
        if (RUT.Engine && RUT.Engine.TACTIC_TRAITS[want]) {
          const T = this._rebuildTac(ti, pts.join('-') + '|' + want + (SYS_FORM[want] != null ? '@' + SYS_FORM[want] : '')); L.base = T; L.trait = want; L.swAt = this.t; L.swN++;
          this.reroleTeam(ti);
          const nm = RUT.Engine.TACTIC_TRAITS[want].name; L.log.push(Math.round(this.t) + 's: switches to ' + nm);
          if (!this.headless) this.say((this.teams[ti].name + ' SWITCH TO ' + nm).toUpperCase().slice(0, 56));
        }
      }
    }
    const pf = this.scoutProfile(1 - ti, L.prior), T = Object.assign({}, L.base), notes = [], hs = this.halfSeconds, left = (hs * 2 - (this.t + (this.half === 2 ? 0 : hs))) / (hs * 2);
    const sc = this.score[ti] - this.score[1 - ti], P1 = k => clamp(k, 0, 1);
    if (pf.wing > 0.48) { const k = P1((pf.wing - 0.48) / 0.2); T.fbHigh = 0; T.width += 0.1 * k; T.manMark = Math.max(T.manMark, 0.7); T.press = clamp(T.press + (k > 0.5 ? 1 : 0), 1, 5); notes.push('shuts the wings'); }
    else if (pf.wing < 0.3) { const k = P1((0.3 - pf.wing) / 0.15); T.width -= 0.1 * k; T.trap = true; T.squeeze = 0.6; T.aggro *= 1 + 0.1 * k; notes.push('packs the middle'); }
    if (pf.long > 0.3) { const k = P1((pf.long - 0.3) / 0.2); T.line -= 7 * k; T.trap = false; T.backFwd += 5 * k; notes.push('drops deeper against long balls'); }
    else if (pf.long < 0.14) { const k = P1((0.14 - pf.long) / 0.1); T.line += 5 * k; T.press = clamp(T.press + 1, 1, 5); T.counterPress += 2 * k; T.pressZone = 1; notes.push('presses their short passing'); }
    if (pf.skills > 1.6) { const k = P1((pf.skills - 1.6) / 2); T.aggro *= 1 - 0.14 * k; T.manMark = Math.max(T.manMark, 0.6); T.restGap += 2 * k; notes.push('stays on its feet against dribblers'); }
    if (pf.longShot > 0.35) { T.press = clamp(T.press + 1, 1, 5); T.squeeze = Math.min(T.squeeze, 0.6); notes.push('closes down shooters'); }
    if (pf.line > 0.52) { const k = P1((pf.line - 0.52) / 0.12); T.vert += 0.6 * k; T.counter += 0.6 * k; T.range += 0.4 * k; T.runs = 3; T.runsFwd = true; notes.push('plays in behind their high line'); }
    else if (pf.line < 0.38) { const k = P1((0.38 - pf.line) / 0.1); T.shortW += 0.25 * k; T.eager += k; T.longShot += 0.5 * k; T.shoot *= 1 + 0.15 * k; T.fbHigh += 4 * k; notes.push('works the ball against their low block'); }
    if (pf.press > 2.1) { const k = P1((pf.press - 2.1) / 1.2); T.vert += 0.4 * k; T.range += 0.3 * k; T.shortW -= 0.15 * k; notes.push('plays out of their press'); }
    else if (pf.press < 1.0) { T.shortW += 0.25; T.eager += 1; notes.push('takes its time on the ball'); }
    if (left < 0.3 && sc < 0) { T.runs = 3; T.shoot *= 1.25; T.vert += 0.4; T.counterPress += 2; notes.push('goes all out'); }
    else if (left < 0.3 && sc > 0) { T.line -= 5; T.shortW += 0.4; T.press = clamp(T.press - 1, 1, 5); notes.push('protects the lead'); }
    T.press = clamp(Math.round(T.press), 1, 5); T.shortW = clamp(T.shortW, 0.7, 2); T.pressZone = clamp(T.pressZone, 0.3, 1); T.width = clamp(T.width, 0.8, 1.2); T.aggro = clamp(T.aggro, 0.7, 1.4); T.manMark = clamp(T.manMark, 0, 1);
    this.tac[ti] = T; L.count++;
    if (notes.length && L.count > 1) { const msg = this.teams[ti].name + ' ' + notes.slice(0, 2).join(' and '); L.log.push(Math.round(this.t) + 's: ' + notes.join(', ')); if (!this.headless && L.count % 2 === 0) this.say(msg.toUpperCase().slice(0, 56)); }
    else if (notes.length) L.log.push(Math.round(this.t) + 's: ' + notes.join(', '));
  };
  P.aiEdge = function (car, def) { return !!car && !!def && !this.ctlOf(car) && !!this.ctlOf(def) && (this.tac[car.team].level || 0) >= 0.28; };
  /** v440 (JODIO): nobody can take the ball off a goalkeeper who has it: not in his hands, not at his feet in his own box. */
  P.gkSafe = function (g) { if (this.lkC && g && this.ball.owner === g && this.lkC[g.team] && this.lkC[g.team].R.c.a === g) return true;      // v450: nobody takes the ball while you type the combo
    return this.hx >= 17 && !!g && g.isGK && this.ball.owner === g && this.phase === 'play' && !this.sp && !this._so && (!g._feet || this.inBox(g, g.team)); };
  P.tackle = function (def, slide) {
    const b = this.ball, car = b.owner;
    def.cool.tackle = 0.6;
    if (!slide) { def.tackleT = 0.4; def._tv = (this.tk + def.slot) % 3; }                   // standing tackle animation
    if (slide) {
      def.cool.slide = 0.8;
      const sp = 8.5;
      def.vx = def.fx * sp; def.vy = def.fy * sp;
    }
    if (def.cool.fooled > 0 && car && car.team !== def.team) { def.cool.stun = Math.max(def.cool.stun, 0.3); return; }   // wrong-footed: he can't get a foot in
    if (!car || car.team === def.team) return;
    if (this.gkSafe(car)) { def.cool.stun = Math.max(def.cool.stun, slide ? 0.5 : 0.3); return; }
    if (car._smS > this.t && (this.hx >= 29 && this.smR && this.smR[car.team] && (this.smR[car.team].tm || this.hx >= 31 && this.smR[car.team].ok) && this.smR[car.team].p === car || this.hx >= 31 || this.rng() < 0.92)) { def.cool.stun = Math.max(def.cool.stun, 0.4); return; }      // v454: in the middle of a Special Moment he rides the tackle
    if (this.hx >= 21 && car.pf['Technical'] && !(car.cool.stun > 0) && dist(def, car) < 3 && this.rng() < (car.pf['Technical'] > 1.5 ? 1 / 6 : 0.1)) {      // v451 (JODIO): one tackle in six simply misses a Technical+ man: he takes it past the foot
      const s = (def.x - car.x) * -car.fy + (def.y - car.y) * car.fx > 0 ? -1 : 1, ex = car.fx - car.fy * s * 0.9, ey = car.fy + car.fx * s * 0.9, el = len(ex, ey) || 1; car._cut = { x: ex / el, y: ey / el, until: this.t + 0.26 }; car._evT = this.t; car._evS = s; def.cool.stun = Math.max(def.cool.stun, slide ? 0.75 : 0.5); this.stats.tackles[def.team]++;
      this.psIcon(car, 'Technical', () => this.ball.owner === car && this.t - car._evT < 1.2); this.fx({ type: 'text', x: car.x, y: car.y - 2.4, text: 'EVADED!', color: '#7dffd0', life: 0.8 }); return; }
    const dsx = def.card.sub, acc = clamp(0.5 * nrm(slide ? dsx.slidingTackle : dsx.standingTackle) + 0.22 * nrm(dsx.defAwareness) + 0.15 * nrm(dsx.interceptions) + 0.13 * clamp(def.iq, 0, 1), 0, 1);   // timing and aim of the challenge
    const reach = (slide ? 1.5 + 1.0 * nrm(def.card.sub.slidingTackle) + 0.6 * (def.pf['Slide Tackle'] || 0) : 1.05 + 0.6 * nrm(def.card.sub.standingTackle))   /* v184: about 25% shorter (JODIO) */ * (this.ctlOf(def) ? 1.15 : 1);   // v167: control advantage, the man you defend with reaches further
    if (dist(def, car) > reach) { if (!slide) def.cool.stun = 0.25; return; }
    this.stats.tackles[def.team]++;
    this.ev('tk', def, { car });
    // from behind: a tackle coming up the carrier's back can never win the ball (a slide from behind can still be a foul)
    const behindCar = (def.fx * car.fx + def.fy * car.fy) > 0.35 && ((car.x - def.x) * car.fx + (car.y - def.y) * car.fy) > 0;
    if (behindCar && !slide) { def.cool.stun = Math.max(def.cool.stun, 0.35); if (this.rng() < 0.3) this.say(def.name + ' CANNOT GET IN FROM BEHIND'); return; }
    if (this.rng() > 0.56 + 0.44 * acc + (this.uclT[def.team] && !this.ctlOf(def) ? 0.12 : 0) + 0.05 * this.lvl[def.team] + 0.15 * (def.dfK || 0) - (this.aiEdge(car, def) ? 0.1 : 0)) { def.cool.stun = slide ? 0.55 : 0.35; if (this.rng() < 0.3) this.say(def.name + ' MISTIMES IT'); return; }   // mistimed: the better the defender, the rarer
    const ds = def.card.sub, cs = car.card.sub;
    let p = 0.55 + (nrm(slide ? ds.slidingTackle : ds.standingTackle) - nrm(((cs.dribbling || 60) + (cs.ballControl || 60)) / 2)) * 0.95 + (nrm(ds.strength) - nrm(cs.strength)) * 0.25 + (nrm(ds.defAwareness) - 0.5) * 0.12;
    
    p += 0.1 * (def.pf['Bruiser'] || 0);
    if (!slide) p += 0.05 * (def.pf['Jockey'] || 0);
    if (slide) p += 0.15 * (def.pf['Slide Tackle'] || 0);
    p -= 0.05 * (car.pf['Trickster'] || 0);
    if (this.tac[def.team].hot > 1) p += HOT_TKL * (this.tac[def.team].hot - 1);              // Top 5 Leagues defenders win the ball far more often
    if (this.aiEdge(car, def)) p -= 0.14;                                  // a League dribbler rides a human's challenge much more often
    p -= 0.08 * (car.pf['Press Proven'] || 0);
    p -= 0.04 * (car.pf['Technical'] || 0);
    p -= 0.07 * (car.pf['Enforcer'] || 0); p += 0.03 * (def.pf['Enforcer'] || 0);                // v148 Enforcer: a carrier shields the ball better, a defender wins the shoulder challenge more
    p *= 1 + 0.35 * (def.pf['Anticipate'] || 0); // Anticipate+: +35% tackle success
    p += (this.defQ(def) - 0.5) * 0.3;                                   // all-round defending: the better the defender, the more often he wins the ball
    p += 0.05 * (this.lvl[def.team] - this.lvl[car.team]) + 0.2 * (def.dfK || 0); if (this.kx[car.team] && !this.ctlOf(car)) p -= KX_T; /* v478: harder to win the ball from him */
    p = clamp(p, 0.1, this.tac[def.team].hot > 1 ? 0.95 : 0.86);
    const fromBehind = slide && (def.fx * car.fx + def.fy * car.fy) > 0.5;
    let foulP = slide ? (fromBehind ? 0.8 : 0.3) : 0.2;
    foulP *= (0.55 + 0.8 * nrm(ds.aggression)) * this.tac[def.team].aggro;
    foulP *= 1 - 0.5 * (def.pf['Anticipate'] || 0);
    if (def.tr.has('hot')) foulP *= 1.5; if (def.tr.has('stp')) foulP *= 1.15; if (def.tr.has('clm')) foulP *= 0.6; if (car.tr.has('div')) foulP *= 1.5;
    const won = !behindCar && this.rng() < p;
    if ((!won || fromBehind) && this.rng() < foulP) { this.foul(def, car, fromBehind ? 'slide from behind' : slide ? 'reckless slide' : 'careless tackle'); return; }
    if (won) {
      this.stats.tkWon[def.team]++;
      this.ev('tkw', def, { car });
      this.contactEvent(def, 'tackle', car.x - def.x, car.y - def.y);
      if ((def.pf['Bruiser'] || 0)) car.cool.stun = 0.8;
      this.psIconAny(def, ['Bruiser', slide && 'Slide Tackle', 'Anticipate', !slide && 'Jockey', !slide && 'Enforcer'], 1.2);   // v166
      if (!slide && len(def.vx - car.vx, def.vy - car.vy) < 5 && this.rng() < 0.45 + 0.35 * nrm(ds.ballControl || 60) + 0.15 * (def.pf['Anticipate'] || 0)) { this.giveBall(def); }
      else {
        const a = Math.atan2(def.fy, def.fx) + (this.rng() - 0.5);
        this.kick(def, Math.cos(a) * 7, Math.sin(a) * 7, 0, 0, null);
        b.noPick = car; b.noPickT = 0.4;
      }
      car.cool.stun = Math.max(car.cool.stun, 0.35);
      if (this.rng() < 0.3) this.say(def.name + ' WINS IT!');
    } else {
      def.cool.stun = slide ? 0.7 : 0.45;
      this.psIconAny(car, ['Trickster', 'Press Proven', 'Enforcer', 'Technical'], () => this.ball.owner === car && this.t - car.psOn.t0 < 1.5);
    }
  };

  /* ------------------------------- update -------------------------------- */
  P.update = function (dt) {
    if (this.over) return; DET = this.det;
    if (this._so && !this.headless && !this.net) this.ctls.forEach(c => { if (!c) return; const mp = c.mouseP ? this.mousePad(c) : null; if (mp) c.touch = mp; else if (c.touch && c.touch.m) c.touch = null; c.tdir = 0; });      // v430: the finger and the mouse aim in a shootout too (they were skipped)
    if (this._so) { this.soStep(dt); return; }
    if (this._sho) { this.shoStep(dt); return; }
    this.tk++; if (this.hx >= 29 && !this._luck && !this.training && this.players.length) this.luckInit();
    if (this.hx >= 36 && this.phase !== 'play' && this.smO) for (let i = 0; i < 2; i++) { this.smO[i] = null; if (this.smR && this.smR[i]) this.smEnd(i); if (this.ctls[i]) this.ctls[i].dt = null; } /* v477: play stopped (goal, throw-in, half-time): the moment is over */
    if (!this.net && !this.headless && !(this.rec && this.rec.mode === 'play')) this.ctls.forEach(c => { if (!c) return; const mp = c.mouseP ? this.mousePad(c) : null; if (mp) c.touch = mp; else if (c.touch && c.touch.m) c.touch = null; c.tdir = c.idx || mp ? 0 : this.stickDir(c); });
    if (this.penaltyKick) this._penC = (this._penC || 0) + dt;
    this.runUpTick(dt);
    this.trWallTick();
    if (this.rec) { if (this.rec.mode === 'rec') this.recSample(); else { this.recApply(); this.tclApply(); } }
    if (this.plan) this.planStep();
    if (this.cfg.autoCoach && this.tk % 180 === 0 && this.phase === 'play' && !this.over) this.autoStep();      // v113: the coach changes the tactic during the match
    if (this.tickerT > 0) this.tickerT -= dt;
    this.effects.forEach(e => { e.t += dt; }); this.effects = this.effects.filter(e => e.t < e.life);

    if (!this.headless) this.stepNets(dt);
    if (this.phase === 'play' || (this.phase === 'goal' && this._gT != null && this.phaseT > this._gT - 0.8)) this.recordReplay();
    else if (this.phase === 'kickoff' || this.phase === 'restart') { if (!(this.hx >= 5 && this._hl && this.phase === 'restart' && this.skillReplay())) this._rpBuf = []; }
    if (this.phase === 'replay') {
      this._rpT += this._dir ? dt : dt * 0.75;
      if (!this._rp || (this._dir ? this._rpT >= this._dir.T : this._rpT * 30 >= this._rp.length - 1)) this.endReplay();
      return;
    }
    if (this.phase === 'goal') {
      this.phaseT -= dt;
      this.celebrate(dt);
      this.integratePlayers(dt, true);
      if (!this.ball.owner) this.integrateBall3D(dt);
      if (this.netHit) this.netHit.t += dt;
      if (this.hx >= 5) for (const p of this.players) if (p.dvT != null) { p.dvT += dt; if (p.dvT > 1.7) p.dvT = null; }
      if (this.phaseT <= 0) { if (this.training) this.trainReset(); else if (!this.startReplay()) this.setupKickoff(this.kickTeam); }
      return;
    }
    if (this.phase === 'halftime') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) { this.half = this.nextHalf || 2; this.nextHalf = null; this.setupKickoff(this.half % 2 ? 0 : 1); }
      return;
    }
    if (this.phase === 'kickoff' || this.phase === 'restart') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.phase = 'play';
      this.updateControl(); this.integratePlayers(dt, true); this.enforceSet(dt);
      this.stickBall(dt, true);
      return;
    }

    // clock
    this.t += dt;
    // advantage window resolution
    if (this.advantage) {
      const a = this.advantage; a.t -= dt;
      const ours = this.ball.owner ? this.ball.owner.team === a.team : (this.ball.last && this.ball.last.team === a.team);
      if (!ours) { this.advantage = null; this.event('Advantage gone - free kick back', 'foul'); this.freeKick(a.team, a.x, a.y, false); return; }
      if (a.t <= 0) { this.advantage = null; this.say('ADVANTAGE PLAYED'); }
    }
    // GK may hold the ball for max 6 seconds → indirect free kick
    const bo = this.ball.owner;
    if (bo && bo.isGK && bo.holdT > 6 && !this.training) { bo.holdT = 0; this.event('GK held the ball > 6s', 'foul'); this.freeKick(1 - bo.team, bo.x + this.teams[bo.team].dir * 6, bo.y, true); return; }
    // stoppage time: announced at 45/90, +1..+6 from fouls, cards, goals, VAR
    const hs0 = this.halfSeconds, regEnd = this.half <= 2 ? hs0 * this.half : hs0 * 2 + (this.half - 2) * hs0 / 3;   // v229: halves 3-4 = extra time, 15 match minutes each
    if (this.t >= regEnd && this.added == null) { this.added = clamp(Math.round(1 + this.stoppage * 1.6 + this.rng() + (this.half === 2 ? 1 : 0)), 1, this.half === 1 ? 5 : this.half === 2 ? 7 : 3); this.stoppage = 0; this.event('+' + this.added + ' minutes added', 'board'); this.say('+' + this.added + ' ADDED TIME'); }
    let endT = regEnd + (this.added || 0) * this.halfSeconds / 45;
    if (this.added != null && this.t >= endT && this.t < endT + this.halfSeconds * 3 / 45 && this.liveAttack()) endT = this.t + 1;   // v505: the referee lets an attack finish (3 match minutes at most)
    if (this.half === 1 && this.added != null && this.t >= endT) { this.added = null; this.t = this.halfSeconds; this.phase = 'halftime'; this.phaseT = this.headless ? 0 : 2; this.say('HALF TIME'); this.event('Half time ' + this.score.join('-'), 'whistle'); return; }
    if (this.half >= 2 && this.added != null && this.t >= endT) {
      // v229 (JODIO): extra time when level after 90 (cfg.extraTime), then penalties (cfg.knockout)
      if (this.half === 2 && this.cfg.extraTime && this.isLevel() && !this.training) { this.added = null; this.t = regEnd; this.nextHalf = 3; this.phase = 'halftime'; this.phaseT = this.headless ? 0 : 2.5; this.say('EXTRA TIME'); this.event('Extra time ' + this.score.join('-'), 'whistle'); return; }
      if (this.half === 3) { this.added = null; this.t = regEnd; this.nextHalf = 4; this.phase = 'halftime'; this.phaseT = this.headless ? 0 : 1.5; this.say('EXTRA TIME HALF TIME'); this.event('Extra time half time ' + this.score.join('-'), 'whistle'); return; }
      this.finish(); return;
    }

    const b = this.ball;
    const posTeam = b.owner ? b.owner.team : (b.last ? b.last.team : 0);
    this.stats.possession[posTeam] += dt;
    this.rsStep();
    if (this.learn) this.learnStep(dt);

    this.updateControl();
    if (this.hx >= 11 && this.penaltyKick && this.ctls[0] && this.ctls[1] && this._penC > 14 && this.ball.owner && this.ctlOf(this.ball.owner) && !this.ball.owner._runUp) this.shoot(this.ball.owner, 0, 0.7);      // v431: nobody can hold up an online match at a penalty
    for (let tm = 0; tm < 2; tm++) { const R = this.tac[tm].rotate; if (R && !this.training && this.t > this.nextRot[tm]) { this.rotateRoles(tm); this.nextRot[tm] = this.t + R * (0.7 + 0.6 * this.rng()); } }
    if (this.training) this.heroTop = Math.max(this.heroTop || 0, len(this.hero.vx, this.hero.vy));
    this.gtPre(); if (this.hx >= 21) this.trickTick(); if (this.hx >= 44) this.tcTick(); if (this.hx >= 18) this.lkTick(); if (this.hx >= 23) this.smTick(); if (this.hx >= 8) this.planTick();
    this.players.forEach(p => {
      for (const k in p.cool) if (p.cool[k] > 0) p.cool[k] -= dt;
      const c = this.ctlOf(p);
      if (this.hx >= 8 && this.penaltyKick && this.sp && this.sp.noShoot) this.penaltyKick = false;      // v425: a penalty the half-time whistle cut off must not hang over the kick-off
      if (this.hx >= 5 && this.penaltyKick && this.ball.owner && !p.isGK && (this.ball.owner !== p || !c)) { p.tx = p.ty = 0; p.vx = p.vy = 0; p.sprinting = false; if (this.ball.owner === p) { if (this._penT == null) this._penT = this.t; if (this.t - this._penT > 0.9 && !p._runUp && !this.penWait(p.team, this.t - this._penT)) this.shoot(p, 0, 0.7); } }
      else if (c) this.humanThink(p, dt, c);
      else if (p.dummy) this.dummyThink(p, dt);
      else if (p.isGK) this.gkThink(p, dt);
      else this.aiThink(p, dt);
      if (p.skill) this.skillStep(p, dt);
      if (p.cool.fooled > 0 && p.foolDir) { p.tx = p.foolDir.x * p.jogMax * 0.9; p.ty = p.foolDir.y * p.jogMax * 0.9; p.sprinting = false; }   // wrong-footed: carried the wrong way
    });
    this.integratePlayers(dt, false);
    this.psTick();
    this.gtStep(dt);
    this.collidePlayers(dt);
    this.enforceSet(dt);
    this.updateBall(dt);
    this.aerialStep(dt);
    if (this.fkWall) this.wallCheck();
    if (this.netHit) this.netHit.t += dt;
    if (this.hx >= 3 && this.tk % 30 === 0) this.brainLearn();
    this.checkPickup();
    this.checkBounds();
  };

  /* ---------------------------- testing ground --------------------------- */
  // One player (you) on a big pitch with whatever you want to test against: still cones or pressing defenders, attackers to
  // defend against, a keeper, team-mates who play the ball back, and balls fed in from the side. No clock, no fouls, no offside.
  // cfg.training = { hero: card, mates: [cards], foes: [cards], foeMode: 'cone' | 'press' | 'attack', keeper: card | null }
  const TRAIN_FOES = [[0.55, 0.5], [0.5, 0.3], [0.5, 0.7], [0.62, 0.5]], TRAIN_MATES = [[0.5, 0.12], [0.5, 0.88], [0.72, 0.35]];
  P.trainSetup = function () {
    const T = this.training, rng = this.rng; this._trCorner = null;
    this.players = [];
    const mk = (card, team, slot, dummy, fx, fy) => {
      const p = makePlayer(card, team, slot, rng, this.tac[team].roles); p.dummy = dummy; p.home = { x: PITCH_W * fx, y: PITCH_H * fy };
      this.players.push(p); return p;
    };
    this.hero = mk(T.hero, 0, 9, null, 0.3, 0.5);
    const full = T.foeMode === 'ai';
    if (full) {
      // full match AI: real formation, real defending and attacking. The opponents defend the right-hand goal and counter-attack; your AI team-mates play with you.
      const place = (c, team, slot) => {
        const p = makePlayer(c, team, slot, rng, this.tac[team].roles); this.players.push(p);
        const h = this.homeSpot(p, false); p.start = { x: h.x, y: h.y }; return p;
      };
      (T.mates || []).slice(0, 9).forEach((c, i) => place(c, 0, (T.mateSlots || [10, 8, 7, 6, 5, 2, 3, 1, 4])[i]));
      (T.foes || []).slice(0, 10).forEach((c, i) => place(c, 1, (T.foeSlots || [2, 3, 6, 1, 4, 5, 7, 8, 9, 10])[i]));
      if (T.keeper) place(T.keeper, 1, 0);
      if (T.mateKeeper) place(T.mateKeeper, 0, 0);
    } else {
    (T.mates || []).slice(0, 3).forEach((c, i) => mk(c, 0, [10, 8, 7][i], 'still', TRAIN_MATES[i][0], TRAIN_MATES[i][1]));
    const attack = T.foeMode === 'attack';
    (T.foes || []).slice(0, 4).forEach((c, i) => {
      const f = attack ? [[0.72, 0.5], [0.66, 0.3], [0.66, 0.7], [0.6, 0.5]][i] : TRAIN_FOES[i];
      mk(c, 1, attack ? 9 - Math.min(i, 2) : [2, 3, 1, 4][i], T.foeMode === 'cone' ? 'cone' : null, f[0], f[1]);
    });
    if (T.keeper) mk(T.keeper, 1, 0, null, 0.995, 0.5);
    }
    this.teams[0].short = 'YOU'; this.teams[1].short = 'CPU';
    this.stats = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], tkWon: [0, 0], possession: [0, 0], fouls: [0, 0], corners: [0, 0], cards: [] }; this.pstat = {}; this._lp = [null, null]; this._kp = [null, null];
    this.score = [0, 0]; this.heroTop = 0; this.lastKick = null;
    this.ctls[0] && (this.ctls[0].controlled = this.hero);
    this.trainReset();
  };
  /** Change the testing ground live: any of { hero, mates, foes, foeMode, keeper, pitch }. */
  P.trainConfig = function (c) {
    const T = this.training;
    ['hero', 'mates', 'foes', 'foeMode', 'keeper', 'mateSlots', 'foeSlots', 'mateKeeper', 'styles'].forEach(k => { if (c[k] !== undefined) T[k] = c[k]; });
    if (T.styles) this.tac = [0, 1].map(i => buildTactic(T.styles[i]));
    if (c.pitch && PITCH_SIZES[c.pitch]) { setPitch(PITCH_SIZES[c.pitch][0] * 1.225, PITCH_SIZES[c.pitch][1] * 1.225); T.pitch = c.pitch; this.nets = null; }
    this.trainSetup();
  };
  /** Everyone back to their marks, ball at the hero's feet (or at the first attacker's in attack mode). */
  P.trainReset = function () {
    if (this._trCorner) { this.trainCorner(this._trCorner); return; }
    this.players.forEach(p => {
      const hm = p.start || p.home; p.x = hm.x; p.y = hm.y; p.vx = p.vy = p.tx = p.ty = 0; p.dive = null; p.skill = null; p.stamina = 100;
      for (const k in p.cool) p.cool[k] = 0;
      p.cool.decide = 0.3;
    });
    this.hero.fx = 1; this.hero.fy = 0;
    this.players.filter(p => p.team === 1).forEach(p => { p.fx = -1; p.fy = 0; });
    this.offsideList = []; this.advantage = null; this.goalFlash = 0; this.celebration = null; this.netHit = null;
    this.phase = 'play'; this.phaseT = 0;
    const carrier = this.training.foeMode === 'attack' ? this.players.find(p => p.team === 1 && !p.isGK) : null;
    if (this.training.foeMode === 'ai') { this.players.forEach(p => { p.plan = null; p.space = null; }); }
    Object.assign(this.ball, { x: this.hero.x, y: this.hero.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, shot: null, trail: [], inNet: null, last: null, indirect: null });
    if (carrier) { this.ball.x = carrier.x; this.ball.y = carrier.y; this.giveBall(carrier); carrier.cool.decide = 0.2; }
    else this.giveBall(this.hero);
    this.cam.x = this.ball.x; this.cam.y = this.ball.y;
  };
  /** Ball back to the hero's feet, wherever he is (attack mode restarts everything instead). */
  P.trainBall = function () {
    this.trWall = null; this._trSet = false; this.penaltyKick = false;
    if (this.training.foeMode === 'attack') { this.trainReset(); return; }
    const h = this.hero; h.x = clamp(h.x, 2, PITCH_W - 2); h.y = clamp(h.y, 2, PITCH_H - 2);
    Object.assign(this.ball, { x: h.x, y: h.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, shot: null, trail: [], inNet: null, last: null, indirect: null });
    this.phase = 'play'; this.goalFlash = 0; this.celebration = null;
    this.giveBall(h); h.cool.decide = 0;
  };
  /** v182 (JODIO: "test free kicks and penalties in Testing Ground"): put the hero on a direct free kick (20-30 m, random angle) or the penalty spot. */
  P.trainSet = function (kind, spot) {
    const h = this.hero, b = this.ball, dir = this.teams[h.team].dir, gx = dir > 0 ? PITCH_W : 0;
    // v231 (JODIO: more free-kick spots): spot = [distance m, sideways m from the middle], else random 20-30 m
    const pen = kind === 'pen', d = pen ? 11 : spot ? spot[0] : 20 + this.rng() * 10, y = pen ? PH2 : spot ? PH2 + spot[1] : PH2 + (this.rng() - 0.5) * 26;
    this.players.forEach(p => { if (p !== h && !p.isGK && Math.hypot(p.x - (gx - dir * d), p.y - y) < 9.5) { p.x -= dir * 10; } });
    h.x = gx - dir * (d + 1.6); h.y = y + (pen ? 0.9 : 1.4); h.vx = h.vy = 0; this.face(h, dir, 0);
    Object.assign(b, { x: gx - dir * d, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, shot: null, trail: [], inNet: null, last: null, indirect: null, passTo: null });
    this.phase = 'play'; this.goalFlash = 0; this.celebration = null;
    this.giveBall(h); h.cool.decide = 0; this.armSet('FREE KICK', h.team, h); this.penaltyKick = pen; this._trSet = true;
    // v188: a four-man wall 9.15 m from the ball on the line to the middle of the goal (free kicks only); it jumps when the ball is struck
    if (!pen) { const L = Math.hypot(gx - b.x, PH2 - b.y) || 1, ux = (gx - b.x) / L, uy = (PH2 - b.y) / L; this.trWall = { x: b.x + ux * 9.15, y: b.y + uy * 9.15, ux, uy, n: 4, w: 0.62, jumpT: null, look: null }; }
    else this.trWall = null;
    if (this.sp) this.sp.r = pen ? 0 : this.sp.r;
    const gk = this.players.some(p => p.isGK && p.team !== h.team);
    this.say(pen ? (gk ? 'PENALTY - AIM WITH THE ARROWS, HOLD X TO SHOOT' : 'PENALTY - TURN ON "KEEPER IN GOAL" FOR A KEEPER') : 'FREE KICK ' + Math.round(d) + ' M - AIM, HOLD X TO SHOOT');
    this.cam.x = b.x; this.cam.y = b.y;
  };
  /** v231 (JODIO: "a corner test where the opponent is a normal AI set up like a corner"): your attackers in the box, AI defenders
   *  marking them plus two zonal men and a keeper, you on the corner flag. Everyone plays on with the normal match AI after the kick. */
  P.trainCorner = function (c) {
    const h = this.hero, rng = this.rng, dir = this.teams[h.team].dir, gx = dir > 0 ? PITCH_W : 0, side = c.side === 'right' ? 1 : -1;
    const cy = side < 0 ? 0.4 : PITCH_H - 0.4, near = side < 0 ? PH2 - 3.6 : PH2 + 3.6, far = side < 0 ? PH2 + 3.6 : PH2 - 3.6;
    this.players = [h]; this._trCorner = c;
    const put = (card, team, slot, x, y) => { const p = makePlayer(card, team, slot, rng, this.tac[team].roles); p.x = x; p.y = y; p.home = { x, y }; p.start = { x, y }; p.fx = -dir * (team ? 1 : -1); p.fy = 0; this.players.push(p); return p; };
    const runs = [[11, PH2], [7, near], [8, far], [14, PH2 - 6], [17, PH2 + 5]];
    const att = (c.mates || []).slice(0, 5).map((card, i) => put(card, 0, [9, 10, 8, 7, 6][i], gx - dir * runs[i][0], runs[i][1]));
    (c.foes || []).slice(0, att.length).forEach((card, i) => { const a = att[i]; const p = put(card, 1, [2, 3, 1, 4, 5][i], a.x + dir * 1.2, a.y + (PH2 - a.y) * 0.08); p.mark = a; });
    (c.foes || []).slice(att.length, att.length + 2).forEach((card, i) => put(card, 1, [6, 7][i], gx - dir * (i ? 9 : 5.5), i ? PH2 : near));
    if (c.keeper) put(c.keeper, 1, 0, gx - dir * 1, PH2);
    h.x = gx - dir * 0.6; h.y = cy; h.vx = h.vy = 0; h.home = h.start = { x: h.x, y: h.y }; this.face(h, -dir, -side * 0.6);
    Object.assign(this.ball, { x: gx - dir * 0.3, y: side < 0 ? 0.3 : PITCH_H - 0.3, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, shot: null, trail: [], inNet: null, last: null, indirect: null, passTo: null });
    this.trWall = null; this.penaltyKick = false; this.phase = 'play'; this.goalFlash = 0; this.celebration = null; this.netHit = null; this.offsideList = []; this.advantage = null;
    this.players.forEach(p => { for (const k in p.cool) p.cool[k] = 0; p.cool.decide = 0.3; p.plan = null; p.space = null; p.dive = null; p.skill = null; });
    this.ctls[0] && (this.ctls[0].controlled = h);
    this.giveBall(h); h.cool.decide = 0; this.armSet('CORNER', h.team, h); this._trSet = true;
    this.say('CORNER - AIM WITH A / D, HOLD X TO CROSS · N = AGAIN');
    this.cam.x = this.ball.x; this.cam.y = this.ball.y;
  };
  /** v183: the FC-style set-piece camera (behind the ball, facing goal) while a penalty or a direct free kick within 40 m waits to be taken. */
  P.spCamera = function () {
    const b = this.ball, o = b.owner; if (!o || this.phase === 'goal') return null;
    const s = this.sp, pen = !!this.penaltyKick, fk = s && s.kind === 'FREE KICK' && s.taker === o, cn = s && s.kind === 'CORNER' && s.taker === o;
    if (!pen && !fk && !cn && !o._runUp) return null;
    const dir = this.teams[o.team].dir, gx = dir > 0 ? PITCH_W : 0; if (fk && !pen && Math.abs(gx - b.x) >= 40) return this.hx >= 11 && this.ctlOf(o) ? { bx: b.x, by: b.y, gx, gy: PH2, pen: false, lng: true } : null;
    if (cn) return { bx: b.x, by: b.y, gx: gx - dir * 11, gy: PH2, pen: false, corner: true };
    if (o._runUp && !pen && !fk) return o._runUp.cam || null;
    return { bx: b.x, by: b.y, gx, gy: PH2, pen };
  };
  /**
   * v419 run-ups. T = seconds from the first step to the strike, back / side = where he starts (metres behind and beside the ball), at = how far along he is at each moment [time, share of the way],
   * step = length of a stride (small = quick little steps), st = how he waits, hop = the moment of a little jump. Everyone else gets one of the plain ones by position and height.
   */
  const RUNS = {
    std: { T: 1.2, back: 4.4, side: 2.3, at: [[0, 0], [0.22, 0.08], [0.5, 0.33], [0.8, 0.77], [1, 1]], st: 'fkready' },
    long: { T: 1.45, back: 6.2, side: 1.9, at: [[0, 0], [0.24, 0.08], [0.5, 0.3], [0.8, 0.74], [1, 1]], st: 'lookup' },
    short: { T: 0.95, back: 2.7, side: 2.1, at: [[0, 0], [0.25, 0.14], [0.6, 0.5], [1, 1]], step: 0.75, st: 'calm' },
    stroll: { T: 1.4, back: 3.6, side: 2.4, at: [[0, 0], [0.3, 0.2], [0.65, 0.55], [1, 1]], st: 'hips' },
    // the ones people know
    power: { T: 1.4, back: 5.6, side: 1.5, at: [[0, 0], [0.16, 0.03], [0.45, 0.27], [0.78, 0.7], [1, 1]], step: 0.85, st: 'fkready' },      // legs wide, a breath, then straight and hard at it
    stutter: { T: 1.6, back: 4.2, side: 2.3, at: [[0, 0], [0.2, 0.2], [0.38, 0.4], [0.5, 0.5], [0.62, 0.54], [0.74, 0.6], [1, 1]], step: 0.7, st: 'calm' },   // starts, all but stops to look at the keeper, then goes
    hopskip: { T: 1.5, back: 4.0, side: 2.2, at: [[0, 0], [0.2, 0.18], [0.46, 0.56], [0.58, 0.68], [0.7, 0.74], [1, 1]], hop: 0.47, st: 'lookup' },             // a skip in the middle of the run
    tiny: { T: 1.35, back: 3.8, side: 2.6, at: [[0, 0], [0.3, 0.16], [0.55, 0.34], [0.8, 0.7], [1, 1]], step: 0.55, st: 'bounce' },                              // quick little steps first
    whip: { T: 1.25, back: 3.8, side: 3.4, at: [[0, 0], [0.22, 0.1], [0.55, 0.42], [0.82, 0.8], [1, 1]], st: 'lookup' },                                          // comes from far round to wrap his foot across it
    breath: { T: 1.75, back: 5.0, side: 2.4, at: [[0, 0], [0.3, 0.03], [0.5, 0.2], [0.8, 0.7], [1, 1]], st: 'hips' },                                             // one more breath, long even steps
  };
  // [free kicks and corners, penalties]
  const RUN_BY = { 'Cristiano Ronaldo': ['power', 'power'], 'Lionel Messi': ['short', 'short'], 'Kylian Mbappé': ['tiny', 'stutter'], 'Erling Haaland': ['long', 'long'], 'Harry Kane': ['breath', 'breath'], 'Robert Lewandowski': ['whip', 'stutter'], 'Bruno Fernandes': ['whip', 'hopskip'], 'Cole Palmer': ['stroll', 'stroll'], 'Bukayo Saka': ['whip', 'tiny'], 'Mohamed Salah': ['long', 'long'], 'Vinícius Jr.': ['tiny', 'stutter'], 'Jude Bellingham': ['long', 'hopskip'], 'Martin Ødegaard': ['whip', 'stroll'], 'Kevin De Bruyne': ['whip', 'long'], 'Trent Alexander-Arnold': ['whip', 'long'], 'Paulo Dybala': ['whip', 'short'], 'Antoine Griezmann': ['short', 'hopskip'], 'Lamine Yamal': ['whip', 'stutter'], 'Raphinha': ['whip', 'hopskip'], 'Michael Olise': ['whip', 'stroll'], 'Declan Rice': ['long', 'long'], 'Dominik Szoboszlai': ['power', 'long'], 'Christian Eriksen': ['stroll', 'stroll'], 'Phil Foden': ['short', 'tiny'], 'Alexander Isak': ['stroll', 'stutter'], 'Rafael Leão': ['stroll', 'stroll'], 'Jamal Musiala': ['tiny', 'stutter'], 'Florian Wirtz': ['whip', 'hopskip'], 'Luka Modrić': ['whip', 'stroll'], 'Joshua Kimmich': ['whip', 'breath'], 'Federico Valverde': ['power', 'long'], 'Ivan Toney': ['breath', 'stutter'], 'Lautaro Martínez': ['long', 'breath'], 'Romelu Lukaku': ['long', 'long'], 'Reece James': ['power', 'long'], 'James Maddison': ['whip', 'stroll'], 'Ousmane Dembélé': ['short', 'stutter'], 'Son Heung-min': ['whip', 'long'], 'Neymar': ['whip', 'stutter'], 'Julián Álvarez': ['whip', 'long'], 'Viktor Gyökeres': ['power', 'power'], 'Victor Osimhen': ['long', 'hopskip'], 'Khvicha Kvaratskhelia': ['whip', 'tiny'], 'Bernardo Silva': ['short', 'stroll'], 'Achraf Hakimi': ['power', 'long'], 'Marcus Rashford': ['power', 'stutter'] };
  P.runStyle = function (p, pen) {
    const k = pen ? '_rs1' : '_rs0'; if (p[k]) return p[k]; const m = RUN_BY[p.card.name]; let h = 0; const n = p.card.name || ''; for (let i = 0; i < n.length; i++) h = (h * 33 + n.charCodeAt(i)) % 1009;
    return p[k] = RUNS[m ? m[pen ? 1 : 0] : ((p.card.details && p.card.details.height) || 180) > 187 ? (h % 3 ? 'long' : 'std') : ['std', 'std', 'short', 'long', 'stroll', 'whip'][h % 6]];
  };
  /** v184 (JODIO: "a run-up like FC27; I should see the players far from the ball"): at a penalty, direct free kick or corner the taker is drawn
   *  a few steps back and to the side of the ball; his kick waits while he runs in (drawing only, the simulation keeps him on the ball).
   *  v419: he places it, walks backwards to his mark, waits in his own way and comes in on a curve. f = how much of the way is left, w = seconds since the ball was placed. */
  /** v432 (JODIO): where the taker of a free kick stands follows the kick you chose: his natural side (inside curl), the other side (outside curl) or straight behind the ball (knuckleball). He walks across. Drawing only. */
  P.runSide = function (p, c) {
    const k = this.ctlOf(p); if (!k || c.pen || c.corner || c.lng) return 1; const to = k.spKnuckle ? 0.12 : (k.spCurve || 1) < 0 ? -1 : 1, now = performance.now(), q = p._sd && now - p._sd.t < 400 ? p._sd : (p._sd = { v: to, t: now });
    q.v += clamp(to - q.v, -(now - q.t) / 450, (now - q.t) / 450); q.t = now; return q.v;
  };
  P.runOff = function (p) {
    const c = this.ball.owner === p && this.spCamera(); if (!c) return null; const R = this.runStyle(p, c.pen), short = c.corner ? 0.86 : 1;
    const L = Math.hypot(c.gx - c.bx, c.gy - c.by) || 1, dx = (c.gx - c.bx) / L, dy = (c.gy - c.by) / L, lf = this.leftFoot(p) ? 1 : -1, back = R.back * short, side = R.side * lf * short * this.runSide(p, c), wt = this._so ? this._so.t : this.penaltyKick ? this._penC || 0 : this.sp ? this.sp.t : 9;
    let f = 1; if (p._runUp) { const u = 1 - clamp(p._runUp.left / p._runUp.T, 0, 1), A = R.at; let i = 0; while (i < A.length - 2 && u > A[i + 1][0]) i++; const s = (j) => { const a = A[Math.max(0, j - 1)], b = A[Math.min(A.length - 1, j + 1)]; return (b[1] - a[1]) / Math.max(1e-3, b[0] - a[0]); }, h = A[i + 1][0] - A[i][0], t = clamp((u - A[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      f = 1 - clamp((2 * t3 - 3 * t2 + 1) * A[i][1] + (t3 - 2 * t2 + t) * h * (i ? s(i) : 0) + (3 * t2 - 2 * t3) * A[i + 1][1] + (t3 - t2) * h * (i + 1 === A.length - 1 ? s(i + 1) * 0.55 : s(i + 1)), 0, 1); }
    const q = clamp((wt - 0.15) / clamp(Math.hypot(back, side) * 0.4, 1.3, 2.6), 0, 1), bk = q * q * (3 - 2 * q), F = f * (0.12 + 0.88 * bk), w = Math.pow(F, 0.82);
    return { x: -dx * back * F - dy * side * w, y: -dy * back * F + dx * side * w, f: F, w: wt, bk, R, len: Math.hypot(back, side) };
  };
  /** v187 (JODIO): at your direct free kick or corner A / D move the aim, X strikes (a corner: the cross), Z switches knuckleball, C curls it in or out. */
  P.spMode = function (p, c) {
    const s = this.sp, b = this.ball;
    if (!c || !p || b.owner !== p || p._runUp) return null; const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0;
    if (this.penaltyKick) return this.hx >= 5 ? { pen: true, corner: false, dir, gx, cx: gx, cy: PH2 } : null;
    if (!s || s.taker !== p) return null;
    if (s.kind === 'CORNER') return { corner: true, dir, gx, cx: gx - dir * 10, cy: PH2 };
    if (s.kind === 'FREE KICK' && Math.abs(gx - b.x) < 40) return { corner: false, dir, gx, cx: gx, cy: PH2 };
    if (s.kind === 'FREE KICK' && this.hx >= 11) return { corner: false, lng: true, dir, gx, cx: gx, cy: PH2 };      // v431: further out the same view, for a pass or a long ball
    return null;
  };
  P.spTarget = function (m, c) { if (m.lng) { const b = this.ball, a = Math.atan2(PH2 - b.y, m.gx - b.x) + (c.spAim || 0) * m.dir * 1.05, d = 14 + 40 * (c.spH == null ? 0.4 : c.spH); return { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d }; }
    return m.corner ? { x: m.cx + (this.hx >= 5 ? m.dir * (0.55 - (c.spH == null ? 0.55 : c.spH)) * -9 : 0), y: m.cy + (c.spAim || 0) * 12 } : { x: m.gx, y: PH2 + (c.spAim || 0) * (GOAL_HALF - 0.55) }; };
  /** v419: the strike of a direct free kick. pow = the bar, h = how high in the goal (0..1). Finds the lift that takes the ball to that height when it crosses the line. */
  P.fkSolve = function (p, pow, h, kn) {
    const b = this.ball, gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, d = len(gx - b.x, PH2 - b.y), z = 0.35 + (h == null ? 0.55 : h) * 2.75;
    const speed = (18.5 + 12 * clamp(pow, 0.15, 1)) * (0.92 + 0.14 * nrm(p.card.sub.shotPower)) * (kn ? 1.05 : 1); let a = 0.2, c = 12;
    const fit = v => { a = 0.2; c = 14; for (let i = 0; i < 13; i++) { const m = (a + c) / 2, f = flightSim(v, m, this.ballM.drag, d); if (f.ok && f.zAt > z) c = m; else a = m; } return (a + c) / 2; };
    if (this.hx < 10) { c = 12; for (let i = 0; i < 13; i++) { const m = (a + c) / 2, f = flightSim(speed, m, this.ballM.drag, d); if (f.ok && f.zAt > z) c = m; else a = m; } return { speed, vz: (a + c) / 2, z, d }; }
    let v = speed * 0.88, w = fit(v); if (h == null || h > 0.45) for (let k = 0; k < 9; k++) { const f = flightSim(v, w, this.ballM.drag, 9.2); if (f.ok && f.zAt > 2.6 || v < 14) break; v *= 0.95; w = fit(v); }      // v430: aimed high it is lifted up and over the wall and drops again; aimed low it is driven
    return { speed: v, vz: w, z, d };
  };
  /** Holds a set-piece kick until the run-up is done. Returns true when the call was deferred. */
  P.deferKick = function (p, fn) {
    if (p._runUp) return !p._runUp.go;
    const c = this.ball.owner === p && this.spCamera(); if (!c) return false;
    const T = this.hx >= 5 ? this.runStyle(p, c.pen).T * (c.corner ? 0.85 : 1) : c.pen ? 0.75 : 0.65; p._runUp = { left: T, T, fn, go: false, cam: c }; return true;
  };
  /** v188 Testing Ground wall: blocks a ball that reaches the wall line below the men's jump, then clears away after the kick. */
  P.trWallTick = function () {
    const w = this.trWall, b = this.ball; if (!w) return;
    if (b.owner) { w.prev = null; return; }
    if (w.jumpT == null) w.jumpT = this.t;
    const side = (b.x - w.x) * w.ux + (b.y - w.y) * w.uy, lat = (b.x - w.x) * -w.uy + (b.y - w.y) * w.ux;
    if (w.prev != null && w.prev < 0 && side >= 0 && Math.abs(lat) < w.n * w.w / 2 + 0.15 && b.z < 1.95 + 0.45 * Math.min(1, Math.sin(Math.min(1, (this.t - w.jumpT) / 0.5) * Math.PI))) {
      const sp = Math.hypot(b.vx, b.vy); b.vx = -w.ux * sp * 0.25 + (this.rng() - 0.5) * 4; b.vy = -w.uy * sp * 0.25 + (this.rng() - 0.5) * 4; b.vz = 2 + this.rng() * 2; b.shot = null;
      this.say('BLOCKED BY THE WALL');
    }
    w.prev = side;
    if (this.t - w.jumpT > 3) { this.trWall = null; this._trSet = false; }
  };
  P.runUpTick = function (dt) {
    for (const p of this.players) { const r = p._runUp; if (!r) continue;
      if (this.ball.owner !== p) { p._runUp = null; continue; }
      p.vx = 0; p.vy = 0;
      r.left -= dt; if (r.left <= 0) { r.go = true; try { r.fn(); } finally { p._runUp = null; } } }
  };
  /** Feed a ball in towards the hero: 'cross' arrives at head height, 'ground' is a rolling pass to the feet. */
  P.trainFeed = function (kind) {
    const h = this.hero, b = this.ball, side = this.rng() < 0.5 ? -1 : 1;
    const sx = clamp(h.x + 12, 2, PITCH_W - 2), sy = clamp(h.y + (kind === 'cross' ? side * 15 : (this.rng() - 0.5) * 8), 2, PITCH_H - 2);
    const dx = h.x + h.vx * 0.6 - sx, dy = h.y + h.vy * 0.6 - sy;
    Object.assign(b, { x: sx, y: sy, z: kind === 'cross' ? 0.5 : 0, owner: null, shot: null, trail: [], spin: 0, last: null, noPick: null, noPickT: 0, passTo: null, inNet: null, trailType: null });
    if (kind === 'cross') { const T = 1.5; b.vx = dx / T; b.vy = dy / T; b.vz = (1.9 - 0.5 + 0.5 * 9.81 * T * T) / T; }
    else { const L = len(dx, dy) || 1; b.vx = dx / L * 10; b.vy = dy / L * 10; b.vz = 0; }
    this.phase = 'play'; this.say(kind === 'cross' ? 'CROSS IN - HEADER, CHEST OR VOLLEY' : 'GROUND BALL - FIRST TOUCH');
  };
  /** Still dummies: cones just stand; team-mates play the ball straight back to you after a moment. */
  P.dummyThink = function (p, dt) {
    const b = this.ball, h = this.hero;
    p.tx = p.ty = 0; p.sprinting = false;
    this.face(p, b.x - p.x, b.y - p.y);
    if (p.dummy === 'still' && b.owner === p) {
      p.trainT = (p.trainT || 0) + dt;
      if (p.trainT > 0.8) { p.trainT = 0; const d = dist(p, h); this.pass(p, h, false, { power: clamp(d / 40, 0.2, 1) }); }
    } else p.trainT = 0;
  };

  /* --------------------------- human control ----------------------------- */
  P.updateControl = function () {
    const b = this.ball;
    this.ctls.forEach(c => {
      if (!c) return;
      if (this.training && this.hero) { c.controlled = this.hero; return; }      // testing ground: you are always the one player
      if (c.manualSwitchT > 0) c.manualSwitchT -= 1 / 60;
      if (c.controlled && !this.players.includes(c.controlled)) c.controlled = null;     // sent off
      if (b.owner && b.owner.team === c.team && !(this.cfg.duel && b.owner.isGK)) { c.controlled = b.owner; return; }   // 1v1 duel: the keeper distributes by himself, you keep your player
      if (c.pendingReceiver && !b.owner) { c.controlled = c.pendingReceiver; return; }
      c.pendingReceiver = null;
      const near = this.nearestTo(c.team, b, true);
      // auto-switch: when the opponent has it and our man is far off the ball, or a loose ball is clearly closer to a teammate
      if (!c.controlled || c.controlled.isGK || (!(c.manualSwitchT > 0) && ((b.owner && dist(c.controlled, b) > 12) || (!b.owner && near && dist(near, b) + 6 < dist(c.controlled, b))))) c.controlled = near;
    });
  };

  P.nearestTo = function (team, pt, outfieldOnly, exclude) {
    let best = null, bd = 1e9;
    this.players.forEach(p => { if (p.team !== team || (outfieldOnly && p.isGK) || p === exclude) return; const d = dist(p, pt); if (d < bd) { bd = d; best = p; } });
    return best;
  };

  /** The scorer sprints to the corner flag at the end he scored in, his team-mates run to join him, then he celebrates there. */
  P.celebrate = function (dt) {
    this.players.forEach(p => { p.celRun = false; });
    const c = this.celebration; if (!c || this.headless || this.training) return;
    const p = c.p, team = this.goalTeam, dir = this.teams[team].dir;
    if (!c.flag) c.flag = { x: dir > 0 ? PITCH_W - 1.0 : 1.0, y: p.y < PH2 ? 1.0 : PITCH_H - 1.0 };
    const f = c.flag, d = len(f.x - p.x, f.y - p.y);
    if (c.run && d < 1.8) c.run = false;
    if (c.run) { const k = clamp(d / 5, 0.3, 1); p.celRun = true; p.sprinting = true; p.tx = (f.x - p.x) / d * p.sprintMax * 1.3 * k; p.ty = (f.y - p.y) / d * p.sprintMax * 1.3 * k; c.ct = 0; }
    else c.ct += dt;
    this.players.forEach(q => {
      if (q === p || q.team !== team || q.isGK) return;
      const dq = len(p.x - q.x, p.y - q.y);
      if (dq > 4 + (q.slot % 3) * 1.2) { q.celRun = true; q.sprinting = false; const m = q.jogMax * 1.15; q.tx = (p.x - q.x) / dq * m; q.ty = (p.y - q.y) / dq * m; }
    });
  };

  /** Goal replay: the last few seconds of play are kept as snapshots (30 per second) and shown again, slightly slowed, after the celebration. */
  P.recordReplay = function () {
    if (this.headless || this.training) return;
    this._rpN = (this._rpN || 0) + 1; if (this._rpN & 1) return;
    const ps = this.players.map(p => { const q = Object.assign({}, p); q.cool = Object.assign({}, p.cool); if (p.skill) q.skill = Object.assign({}, p.skill); return q; });
    const b = this.ball, bq = Object.assign({}, b); bq.trail = []; bq.owner = b.owner ? ps[this.players.indexOf(b.owner)] : null;
    const buf = this._rpBuf || (this._rpBuf = []); buf.push({ ps, b: bq }); this._rpC = (this._rpC || 0) + 1; if (buf.length > (this.hx >= 5 ? 230 : 135)) buf.shift();
  };
  P.startReplay = function (kind) {
    const buf = this._rpBuf; if (this.headless || this.training || !buf || buf.length < 40) return false;
    this._rp = buf.slice(); this._rpT = 0; this.phase = 'replay'; this.goalFlash = 0; this._dir = null; if (this.hx >= 5) this.planReplay(kind || 'goal'); return true;
  };
  P.endReplay = function () {
    this._rp = null; this._rpBuf = []; this._dir = null; this._slow = 1; this._cutN = (this._cutN || 0) + 1; this._hl = null; const k = this._rpBack; this._rpBack = null;
    if (k) { this.phase = 'restart'; this.phaseT = k; return; }      // a dribble was shown while the ball was dead: on with the throw-in, corner or free kick
    this.setupKickoff(this.kickTeam);
  };
  /** v419: a defender was sent the wrong way. Beating two men, or one with a signature move, is worth showing again when the ball next goes dead. */
  P.noteBeat = function (p, sig) {
    const h = this._hl; if (h && h.p === p && this.t - h.t < 3.5) { h.n += sig ? 1.5 : 1; h.t = this.t; h.f1 = this._rpC || 0; } else this._hl = { p, i: this.players.indexOf(p), n: sig ? 1.5 : 1, t: this.t, f0: this._rpC || 0, f1: this._rpC || 0 };
  };
  P.skillReplay = function () {
    const h = this._hl; this._hl = null; if (!h || h.n < 1 || this.net || this.cfg.rush || this.headless || this.t - h.t > 9 || this.t - (this._hlT == null ? -99 : this._hlT) < 40) return false;
    this._hl = h; const pt = this.phaseT; if (!this.startReplay('skill')) { this._hl = null; return false; } this._hlT = this.t; this._rpBack = pt; return true;
  };
  /**
   * v419 the replay director. A goal is shown from several places: a camera running along the touchline, one behind the man who hits it, one in his face as he strikes it, one behind the net,
   * one low on the goal line, one riding behind the ball. Which ones, and in which order, depends on where and how it was scored. Each shot = { a: angle, f0, f1: first and last snapshot, v: speed }.
   */
  P.planReplay = function (kind) {
    const R = this._rp, n = R.length, D = this._dir = { kind, s: [], i: -1, T: 0 }, quick = !!(this.cfg.rush || this.net), flat = this.gfx !== '3d' || !!this._u3Fail || !RUT.Render3D, at = f => clamp(Math.round(f), 0, n - 1);
    if (kind === 'skill') {
      const h = this._hl, a = n - 1 - ((this._rpC || 0) - h.f0), b = n - 1 - ((this._rpC || 0) - h.f1); D.pi = h.i;
      D.s.push({ a: 'run', f0: at(a - 34), f1: at(b + 30), v: 0.7 }); if (!flat && !this.oneView) D.s.push({ a: 'front', f0: at(a - 18), f1: at(b + 24), v: 0.42 });
    } else {
      let k = -1; for (let i = n - 1; i > 0 && k < 0; i--) if (R[i].b.shot && !R[i - 1].b.shot) k = i; for (let i = n - 1; i > 0 && k < 0; i--) if (!R[i].b.owner && R[i - 1].b.owner) k = i; if (k < 0) k = at(n - 60);
      const S = R[k].b, dir = this.goalTeam != null ? this.teams[this.goalTeam].dir : 1, gx = dir > 0 ? PITCH_W : 0, d = Math.abs(gx - S.x), sh = S.shot, wide = Math.abs(S.y - PH2) > 9, turn = (this.score[0] + this.score[1]) % 2, h = this._hl;
      Object.assign(D, { k, S: { x: S.x, y: S.y, z: S.z }, gx, dir, pi: sh && sh.by ? this.players.findIndex(q => q.card === sh.by.card && q.team === sh.by.team) : -1 });
      const from = h && this.players[D.pi] === h.p ? Math.min(k - 60, n - 1 - ((this._rpC || 0) - h.f0) - 16) : k - 62;
      const far = d > 17, E = n - 1, air = S.z > 1.2, main = far ? 'ball' : 'behind', low = wide || air || turn ? 'post' : 'face';
      if (flat || this.oneView) D.s.push({ a: 'run', f0: at(from), f1: E, v: 0.75 });
      else if (quick) D.s.push({ a: main, f0: at(k - 26), f1: E, v: 0.75 }, { a: 'net', f0: at(k - 5), f1: E, v: 0.6 });
      else D.s.push({ a: 'run', f0: at(from), f1: at(E - 6), v: 0.95 }, { a: main, f0: at(k - 20), f1: E, v: 0.5 }, { a: low, f0: at(k - (low === 'face' ? 16 : 10)), f1: low === 'face' ? at(k + 9) : E, v: low === 'face' ? 0.3 : 0.5 }, { a: 'net', f0: at(k - 5), f1: E, v: 0.42 });
    }
    D.s.forEach(q => { q.T = (q.f1 - q.f0) / 30 / q.v; if (q.T > 4.2) { q.v *= q.T / 4.2; q.T = 4.2; } D.T += q.T; });
    if (this.net) { const T = (Math.min(n, 135) - 1) / 30 / 0.75, m = D.T / T; D.s.forEach(q => { q.T /= m; q.v *= m; }); D.T = T; }      // online both sides wait exactly the same time
  };
  /** Which shot is on and which snapshot it is at. Sets the slow motion for the figures and marks the cut. */
  P.replayAt = function () {
    const D = this._dir; if (!D) return this._rpT * 30; let t = Math.min(this._rpT, D.T - 0.001), i = 0; while (i < D.s.length - 1 && t >= D.s[i].T) t -= D.s[i++].T;
    const q = D.s[i]; if (D.i !== i) { D.i = i; D.c = null; this._cutN = (this._cutN || 0) + 1; this._bv = null; this._wf = null; } D.t = t; this._slow = q.v; return q.f0 + t * 30 * q.v;
  };
  /** v448 (JODIO): the scorer has reached the corner: the camera goes down on the grass in front of him and swings slowly round. Drawing only. */
  const NEVER_CLOSE = true;      // v464 (JODIO): no camera goes near a player: no zoom on a shot, goals and replays are shown from the match view, set pieces from further back
  P.celCam = function (dt) {
    if (NEVER_CLOSE) return null;
    const c = this.celebration; if (this.phase !== 'goal' || !c || c.run || this.training || this._so || this.headless || !this._u3) return null; c.ot = (c.ot || 0) + (this.paused ? 0 : dt);
    const p = c.p, u = clamp(c.ot / 4.5, 0, 1), e = u * u * (3 - 2 * u), a = (p.x > PW2 ? -1 : 1) * (0.75 - 1.15 * e), R = 8.6 - 2.2 * e; return { p: [clamp(p.x + Math.sin(a) * R, -6, PITCH_W + 6), Math.min(PITCH_H + 8.5, p.y + Math.cos(a) * R), 2.5 - 1.0 * e], t: [p.x, p.y, 1.35], f: 36 - 5 * e };
  };
  /** v448 (JODIO): a goal by a Team or Player of the Year: the floodlights go down, a spotlight finds him, flares in his colours burn all round and paper falls. */
  P.starShow = function (ctx, proj) {
    const c = this.celebration; if (this.phase !== 'goal' || !c || !(c.p.card.promo === 'pfty' || (RUT.TEAM_PROMO || {})[c.p.card.promo])) return; const p = c.p, k = p.card.promo, t = c.st = (c.st || 0) + (this.paused ? 0 : 1 / 60), on = clamp(t * 1.6, 0, 1), C = k === 'tafc' ? ['255,48,56', '255,255,255', '255,206,84'] : k !== 'tpsg' && k !== 'pfty' ? ((p.card.potl || {}).col || RUT.TEAM_PROMO[k].col).slice(0, 1).concat(k === 'potl' ? ['#ffffff', '#c9f4ff'] : [RUT.TEAM_PROMO[k].col[2], '#ffffff']).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join()) : k === 'tpsg' ? ['52,98,255', '226,22,48', '255,255,255'] : ['64,170,255', '255,206,84', '190,235,255'], s = proj(p.x, p.y, 1), r = Math.max(26, s.k * 3.4);
    ctx.save(); { const g = ctx.createRadialGradient(s.x, s.y, r * 0.55, s.x, s.y, r * 3.2); g.addColorStop(0, 'rgba(2,3,14,0)'); g.addColorStop(1, 'rgba(2,3,14,' + (0.62 * on).toFixed(3) + ')'); ctx.fillStyle = g; ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40); }
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const x = s.x + (i - 1) * r * 1.5 + Math.sin(t * 1.3 + i * 2) * r * 0.5, g = ctx.createLinearGradient(x, 0, s.x, s.y); g.addColorStop(0, `rgba(${C[i]},${0.26 * on})`); g.addColorStop(1, `rgba(${C[i]},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 4, -10); ctx.lineTo(x + 4, -10); ctx.lineTo(s.x + r * 0.62, s.y + s.k); ctx.lineTo(s.x - r * 0.62, s.y + s.k); ctx.fill(); }
    if (!c.run) { const ct = c.fl = (c.fl || 0) + (this.paused ? 0 : 1 / 60), lite = !!window.RUT_LITE, N = lite ? 4 : 7; for (let i = 0; i < N; i++) { const a = Math.PI * (1.02 + 0.96 * i / (N - 1)), fx = p.x + Math.cos(a) * 5.2, fy = p.y + Math.sin(a) * 3.2, col = C[i % 3], q = proj(fx, fy, 0.25), fk = 0.75 + 0.25 * Math.sin(ct * 31 + i * 5); if (q.k < 0.5 || q.k > s.k * 1.25 || Math.abs(q.x - s.x) < s.k * 1.15) continue;
        const gg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.k * 0.62 * fk); gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(0.16, `rgba(${col},.85)`); gg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q.x, q.y, q.k * 0.62, 0, 7); ctx.fill();
        for (let j = 0; j < (lite ? 5 : 9); j++) { const u = (ct * 0.42 + j / 9 + i * 0.137) % 1, z = proj(fx + Math.sin(j * 7 + ct * 0.8 + i) * (0.3 + u * 1.3), fy, 0.4 + u * 5.2), R = z.k * (0.35 + u * 1.5), A = 0.24 * (1 - u) * Math.min(1, u * 6) * Math.min(1, ct); const h = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, R); h.addColorStop(0, `rgba(${col},${A.toFixed(3)})`); h.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(z.x, z.y, R, 0, 7); ctx.fill(); } } }
    ctx.globalCompositeOperation = 'source-over'; for (let i = 0; i < (window.RUT_LITE ? 30 : 80); i++) { const x = (i * 97.3 + Math.sin(t * 1.6 + i) * 16) % VIEW_W, y = (i * 53.7 + t * (46 + i % 5 * 12)) % (VIEW_H + 20) - 10; ctx.globalAlpha = 0.85 * on; ctx.fillStyle = `rgb(${C[i % 3]})`; ctx.fillRect(x, y, 1 + 2 * Math.abs(Math.cos(t * 5 + i)), 2.2); } ctx.restore();
  };
  /** Where the camera of the current replay shot stands: { p: [x, y, height], t: [x, y, height], f: field of view }. */
  P.oneView = true;      // v425 (JODIO): every replay is shown from the camera you play with, in one go
  P.cineCam = function (dt) {
    const D = this._dir; if (NEVER_CLOSE || this.oneView || !D || D.i < 0) return null; const q = D.s[D.i], b = this.ball, u = clamp(D.t / q.T, 0, 1), W = this.players[D.pi], P2 = PH2; let p, t, f = 40, e = 0.12;
    if (q.a === 'run') { const o = W && D.kind === 'skill' ? W : b, sx = D.kind === 'skill' ? 0 : -D.dir * 5; p = [clamp(o.x + sx, 6, PITCH_W - 6), Math.min(PITCH_H + 9, o.y + (D.kind === 'skill' ? 13 : 23)), D.kind === 'skill' ? 3.2 : 6.5 - 1.5 * u]; t = [o.x, o.y, 0.9 + b.z * 0.4]; f = D.kind === 'skill' ? 30 : 34; e = 0.22; }
    else if (q.a === 'front') { const o = W || b, dr = this.teams[o.team != null ? o.team : 0].dir; p = [clamp(o.x + dr * 9, -3, PITCH_W + 3), o.y - 3.5, 1.7]; t = [o.x, o.y, 1.1]; f = 30; e = 0.25; }
    else { const S = D.S, L = Math.hypot(D.gx - S.x, P2 - S.y) || 1, ux = (D.gx - S.x) / L, uy = (P2 - S.y) / L, sd = S.y > P2 ? 1 : -1;
      if (q.a === 'behind') { p = [S.x - ux * (8.5 - 1.6 * u) - uy * 2, S.y - uy * (8.5 - 1.6 * u) + ux * 2, 2.7]; t = [b.x * 0.65 + D.gx * 0.35, b.y * 0.65 + P2 * 0.35, 0.9 + b.z * 0.35]; f = 42; }
      else if (q.a === 'ball') { p = [b.x - ux * 7.5, b.y - uy * 7.5 + 0.6, Math.max(2, b.z * 0.8 + 1.5)]; t = [b.x + ux * 6, b.y + uy * 6, 0.8 + b.z * 0.6]; f = 44; e = 0.09; }
      else if (q.a === 'face') { const o = W || S; p = [S.x + ux * 7 - uy * 2.6, S.y + uy * 7 + ux * 2.6, 1.5 + 0.3 * u]; t = [o.x, o.y, 1.15]; f = 30 - 3 * u; }
      else if (q.a === 'post') { p = [D.gx - D.dir * 2.2, P2 - sd * (GOAL_HALF + 8.5), 1.4 + 0.6 * u]; t = [b.x * 0.8 + D.gx * 0.2, b.y * 0.8 + P2 * 0.2, 0.9 + b.z * 0.5]; f = 38; }
      else { p = [D.gx + D.dir * (7.2 - u), P2 - sd * (4 - 2 * u), 5.4]; t = [b.x * 0.55 + (D.gx - D.dir * 9) * 0.45, b.y * 0.6 + P2 * 0.4, 0.8 + b.z * 0.3]; f = 46; } }
    const c = D.c, k = c ? 1 - Math.exp(-dt / e) : 1, m = (x, y) => x.map((v, i) => v + (y[i] - v) * k); return D.c = c ? { p: m(c.p, p), t: m(c.t, t), f } : { p, t, f };
  };

  /** Mouse aim: the axis (-1..1) that turns the arrow toward the pointer. Picks the goal-line point whose screen direction from the player best matches the pointer. */
  P.mouseAxis = function (p, c, gain) {
    if (!c.mouseP || !this.proj) return 0;
    const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, s0 = this.proj(p.x, p.y, 0);
    const mx = c.mouseP.x - s0.x, my = c.mouseP.y - s0.y;
    if (mx * mx + my * my < 4) return 0;
    const ma = Math.atan2(my, mx); let best = 0, bd = 9;
    for (let a = -1.3; a <= 1.301; a += 0.05) {
      const q = this.proj(gx, PH2 + a * (GOAL_HALF - 0.55), 0), d = Math.abs(Math.atan2(Math.sin(Math.atan2(q.y - s0.y, q.x - s0.x) - ma), Math.cos(Math.atan2(q.y - s0.y, q.x - s0.x) - ma)));
      if (d < bd) { bd = d; best = a; }
    }
    return clamp((best - c.aim) * dir * (gain || 1.6) * 2, -1, 1) * dir * dir;
  };
  /** Holding SHOOT: the player stops, walks slowly toward the aim point and A / D (or the mouse) swings the arrow; the bar sets the power. */
  /** v420: he shoots on the run. While SHOOT is held he keeps going at the pace he had (or gets going, if he stood still) instead of stopping to walk. */
  P.shotRun = function (p, c, dt) {
    if (this.hx >= 41) { if (c.hsp == null) c.hsp = clamp(len(p.vx, p.vy), 4.6, 9); const g41 = Math.abs((this.teams[p.team].dir > 0 ? PITCH_W : 0) - p.x), v41 = g41 < 5 ? 2.5 : c.hsp; p.sprinting = v41 > p.jogMax; p.tx = p.fx * v41; p.ty = p.fy * v41; c.wd += v41 * dt; return; }      /* v482 (JODIO): he never slows down to shoot */
    if (c.hsp == null) c.hsp = clamp(len(p.vx, p.vy) * 0.95, 4, 6.6); const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, v = Math.abs(gx - p.x) < 5 ? 2 : c.wd > 9 ? 3.4 : c.hsp;
    p.sprinting = false; p.tx = p.fx * v; p.ty = p.fy * v; c.wd += v * dt;
  };
  P.aimStep = function (p, c, dt, dx) {
    const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0;
    let ax = dx;
    if (this.rec && this.rec.mode === 'play') ax = this.rec.axAt(this.tk, c.team, ax);
    else if (c.mouseAim && !this.net && c.mouseP) { ax = Math.round(this.mouseAxis(p, c, 1.6) * 1000) / 1000; if (this.rec && this.rec.mode === 'rec') this.rec.ax.push([this.tk, c.team, ax]); }
    c.aim = clamp(c.aim + ax * dir * 6 * dt, -1.3, 1.3);
    p.sprinting = false;
    const ty = PH2 + c.aim * (GOAL_HALF - 0.55), fx = gx - p.x, fy = ty - p.y, L = len(fx, fy) || 1;
    p.fx = fx / L; p.fy = fy / L;
    if (this.hx >= 6) this.shotRun(p, c, dt); else if (c.wd < 2.4) { p.tx = p.fx * 1.2; p.ty = p.fy * 1.2; c.wd += 1.2 * dt; } else { p.tx = 0; p.ty = 0; }
  };
  /** Semi / full assist, holding SHOOT: no arrow. The body is locked to the way he faced at the press, and A / D only pick front-left / front-right of that. */
  P.faceStep = function (p, c, dt, dx) {
    if (c.hfx == null) { c.hfx = p.fx; c.hfy = p.fy; }
    if (this.hx >= 36 && c.mAim) { const l = len(dx, c._my || 0); if (l > 0.5 && dx * this.teams[p.team].dir > 0.05) { c.hfx = dx / l; c.hfy = c._my / l; } dx = 0; } /* v477: towards the cursor, for as long as the button is down */
    if (Math.abs(dx) > 0.3) { c.side = dx < 0 ? -1 : 1; c.sideT = 0.35; } else if (c.sideT > 0) { c.sideT -= dt; if (c.sideT <= 0) c.side = 0; }
    p.fx = c.hfx; p.fy = c.hfy;
    if (this.assist !== 'full') {
      p.sprinting = false;
      if (this.hx >= 6) this.shotRun(p, c, dt); else if (c.wd < 2.4) { p.tx = p.fx * 1.2; p.ty = p.fy * 1.2; c.wd += 1.2 * dt; } else { p.tx = 0; p.ty = 0; }
    } else if (this.hx >= 6 && !p.tx && !p.ty) this.shotRun(p, c, dt);
  };
  /** Where a facing-based shot lands on the goal line (y): straight along (hfx, hfy), turned 24 degrees to his left (A) or right (D). */
  P.faceTarget = function (p, c, side) {
    const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0;
    let fx = c.hfx != null ? c.hfx : p.fx, fy = c.hfy != null ? c.hfy : p.fy;
    const l = len(fx, fy) || 1; fx /= l; fy /= l;
    const th = side * 0.42, cs = Math.cos(th), sn = Math.sin(th);
    const rx = fx * cs - fy * sn, ry = fx * sn + fy * cs;
    const fw = Math.max(0.25, rx * dir);
    return clamp(p.y + ry / fw * Math.abs(gx - p.x), PH2 - 40, PH2 + 40);
  };
  /** Pointer position (client px) to the drawing space. */
  P.screenToPitch = function (cx, cy) {
    const cv = this._cv; if (!cv) return null;
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return null;
    const fit = Math.min(r.width / cv.width, r.height / cv.height), ox = (r.width - cv.width * fit) / 2, oy = (r.height - cv.height * fit) * (innerWidth < innerHeight ? 0 : 0.5);      // upright phones draw the picture at the top
    return { x: (cx - r.left - ox) / fit * (VIEW_W / cv.width), y: (cy - r.top - oy) / fit * (VIEW_H / cv.height) };
  };
  /** v435: the team-mate who gets to a spot first, for a long ball played there. */
  P.lobMan = function (p, q) {
    let best = null, bt = 1e9; this.players.forEach(o => { if (o.team !== p.team || o === p || o.isGK) return; const t = len(o.x + o.vx * 0.6 - q.x, o.y + o.vy * 0.6 - q.y) / (o.sprintMax || 8); if (t < bt) { bt = t; best = o; } }); return best;
  };
  /** The mouse: with the ball left = SHOOT, right = PASS; without it left = tackle, right = slide (v475, JODIO), wheel button = THROUGH BALL, all towards the cursor. At free kicks, corners and penalties moving it moves the target. ('aim' = a finger on the goal, only aims.) */
  P.mouse = function (type, cx, cy, who, btn) {
    const pt = this.screenToPitch(cx, cy); if (!pt) return;
    const idx = this.net ? this.net.me : (who == null ? this.ctls.findIndex(c => c && c.keys && c.keys !== 'none') : who);
    const c = this.ctls[idx < 0 ? 0 : idx]; if (!c) return; const dead = this.sp || this.penaltyKick || this._so, on9 = !!(c.controlled && this.ball.owner === c.controlled) || !!dead, act = btn === 1 ? 'through' : (btn === 2) === on9 ? 'pass' : 'shoot', go = (a, d) => { if (this.net) this.netIn(a, d); else this.action(c, a, d); };
    if (type === 'down' && !dead && RUT.Keys && RUT.Keys.mouseOn && !RUT.Keys.mouseOn()) return;      // v469: the mouse buttons can be switched off
    c.mouseP = pt; c.mouseOn = performance.now(); c.mouseK = true;
    if (type === 'down' && btn !== 1 && this.combo2()) { go(act, true); go(act, false); return; }      // v470: a click of a combination
    if (type === 'down') {
      if (this.phase === 'replay') { go(act, true); return; }
      const on = on9; if (!on && act === 'through') return;
      if (c.mBtn) return; c.mBtn = act; if (act === 'shoot') { c.mouseAim = true; if (this.hx >= 36 && on && !dead) go('maim', true); } if (on && !dead) c.mL = { t: c.mouseOn, act }; go(act, true);
    } else if (type === 'up') {
      if (!c.mBtn) return;
      go(c.mBtn, false); c.mBtn = null; c.mRel = 2; c.mouseAim = false; if (c.mL) c.mL.t = c.mouseOn;
    }
  };
  /** Which point of a plane is under the cursor? f(u, v) = that plane's point on screen; starts from a guess and closes in. */
  P.underCursor = function (m, f, u, v) {
    for (let i = 0; i < 9; i++) { const a = f(u, v), b = f(u + 0.05, v), c = f(u, v + 0.05), j1 = (b.x - a.x) / 0.05, j2 = (c.x - a.x) / 0.05, j3 = (b.y - a.y) / 0.05, j4 = (c.y - a.y) / 0.05, D = j1 * j4 - j2 * j3, ex = m.x - a.x, ey = m.y - a.y; if (Math.abs(D) < 1e-6 || a.x < -900) break; const du = clamp((ex * j4 - ey * j2) / D, -6, 6), dv = clamp((j1 * ey - j3 * ex) / D, -6, 6); u += du; v += dv; if (Math.abs(du) + Math.abs(dv) < 0.005) break; }
    return [u, v];
  };
  /** v431: a free kick from far out: the aim [side, distance] whose spot on the grass lies closest to a point of the screen. */
  P.lngAt = function (M, S) {
    let a0 = 0, h0 = 0.5, da = 1.3, dh = 0.5; for (let k = 0; k < 4; k++) { let bd = 1e18, A = a0, H = h0; for (let i = -5; i <= 5; i++) for (let j = -4; j <= 4; j++) { const a = clamp(a0 + da * i / 5, -1.3, 1.3), h = clamp(h0 + dh * j / 4, 0, 1), T = this.spTarget(S, { spAim: a, spH: h }), q = this.proj(T.x, T.y, 0), d = q.x < -900 ? 1e17 : (q.x - M.x) ** 2 + (q.y - M.y) ** 2; if (d < bd) { bd = d; A = a; H = h; } } a0 = A; h0 = H; da *= 0.25; dh *= 0.3; } return [a0, h0];
  };
  /** v419: the cursor as stick input, so that recordings and online matches need nothing new. null = the mouse is not in use. */
  P.mousePad = function (c) {
    const M = c && c.mouseP, p = c && c.controlled, b = this.ball, pr = this.proj; if (!M || !pr || !c.mouseK || !p) return null; const I = this.net ? this.net.cur : c.input; if (!(this.hx >= 36 && (c.mBtn || c.mRel > 0)) && (I.up || I.down || I.left || I.right)) { if (!c.mBtn) c.mouseK = false; return null; }
    const S = this.spMode(p, c);
    if (!S && c.hold === 'lob' && c.lob && b.owner === p) { if (performance.now() - (c.mouseOn || 0) > 6000) return null; const q = this.underCursor(M, (x, y) => pr(x, y, 0), c.lob.x, c.lob.y), ex = q[0] - c.lob.x, ey = q[1] - c.lob.y, l = len(ex, ey), v = Math.min(1, l / (LOB_V * 0.07)); return l < 0.4 ? { x: 0, y: 0, sprint: false, m: 1 } : { x: ex / l * v, y: ey / l * v, sprint: false, m: 1 }; }      // v435: the landing spot follows the cursor
    if (S) { let wa, wh; if (S.lng) { const w = c.lngW || this.lngAt(M, S); wa = w[0]; wh = w[1]; }
      else if (S.corner) { const q = this.underCursor(M, (x, y) => pr(x, y, 0), S.cx, S.cy); wa = (q[1] - S.cy) / 12; wh = 0.55 + (q[0] - S.cx) / (9 * S.dir); }
      else { const q = this.underCursor(M, (y, z) => pr(S.gx, y, z), PH2, 1.2), H = GOAL_HALF - (S.pen ? 0.35 : 0.55); wa = (q[0] - PH2) / H; wh = (q[1] - (S.pen ? 0.25 : 0.35)) / 2.75; }
      const sg = Math.sign((S.cx - b.x) || S.dir) || 1, ax = clamp((clamp(wa, -1.3, 1.3) - (c.spAim || 0)) * 9, -1, 1) * sg, ay = -clamp((clamp(wh, 0, 1) - (c.spH == null ? 0.55 : c.spH)) * 9, -1, 1); return { x: Math.abs(ax) < 0.03 ? 0 : ax, y: Math.abs(ay) < 0.03 ? 0 : ay, sprint: false, m: 1 }; }
    if (this.penaltyKick && b.owner && b.owner.team !== c.team) { const g = pr(this.teams[c.team].dir > 0 ? 0 : PITCH_W, PH2, 1), d = M.x - g.x; return Math.abs(d) < 26 ? null : { x: d > 0 ? 1 : -1, y: 0, sprint: false, m: 1 }; }
    if (!c.mBtn && !(c.mRel > 0)) return null; if (!c.mBtn) c.mRel--;
    if (this.hx >= 36 && (c.mBtn === 'shoot' || !c.mBtn && c.mAim) && b.owner === p) { const gx = this.teams[c.team].dir > 0 ? PITCH_W : 0, g = this.underCursor(M, (y, z) => pr(gx, y, z), PH2, 1.2); if (Math.abs(g[0] - PH2) < GOAL_HALF + 1 && g[1] > -0.4 && g[1] < 5) { const ex = gx - p.x, ey = clamp(g[0], PH2 - GOAL_HALF + 0.5, PH2 + GOAL_HALF - 0.5) - p.y, l = Math.hypot(ex, ey) || 1; return { x: ex / l, y: ey / l, sprint: false, m: 1 }; } } /* v477: the cursor is on the goal: aim at that spot between the posts */
    const q = this.underCursor(M, (x, y) => pr(x, y, 0), b.x, b.y), dx = q[0] - p.x, dy = q[1] - p.y, L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L, sprint: false, m: 1 };
  };
  /** The cursor itself: a small sight while the ball is at his feet or a dead ball waits, a dot otherwise. */
  P.drawCursor = function (ctx) {
    const c = this.ctls[this.net ? this.net.me : Math.max(0, this.human || 0)]; if (!c || !c.mouseP || this.touchUI || this.paused || performance.now() - (c.mouseOn || 0) > 4000 && !c.mBtn) return; const { x, y } = c.mouseP, p = c.controlled, on = p && this.ball.owner === p, sp = this.spMode(p, c), col = c.mBtn === 'shoot' ? '#ffe15a' : c.mBtn ? '#66e8ff' : '#ffffff';
    ctx.save(); ctx.lineCap = 'round';
    /* v477 (JODIO): click, and one clear line runs from the player to the cursor; it stays for a moment after a quick click */
    const mL = c.mL, mA = mL ? c.mBtn ? 1 : clamp((650 - (performance.now() - mL.t)) / 250, 0, 1) : 0; if (mL && on && this.proj) { const s = this.proj(p.x, p.y, 0.2); mL.x = s.x; mL.y = s.y; }
    if (mA > 0 && mL.x != null && !sp) { const d = Math.hypot(x - mL.x, y - mL.y) || 1, ux = (x - mL.x) / d, uy = (y - mL.y) / d; if (d > 16) { ctx.globalAlpha = mA; for (const [w, k] of [[4, 'rgba(0,0,0,.45)'], [2, mL.act === 'shoot' ? '#ffe15a' : '#66e8ff']]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(mL.x + ux * 7, mL.y + uy * 7); ctx.lineTo(x - ux * 7, y - uy * 7); ctx.stroke(); } ctx.globalAlpha = 1; } }
    const r = on || sp ? 5 : 2.4; for (const [w, k] of [[2.8, 'rgba(0,0,0,.5)'], [1.3, col]]) { ctx.strokeStyle = k; ctx.lineWidth = w; if (on || sp) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 1.5), y + Math.sin(a) * (r + 1.5)); ctx.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4)); ctx.stroke(); } } }
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill(); ctx.restore();
  };

  P.humanThink = function (p, dt, c) {
    const inp = c.input, pad = c.pad || c.touch, b = this.ball;
    if (!(this.hx >= 25 && (inp.left || inp.right || inp.up || inp.down || pad && len(pad.x || 0, pad.y || 0) > 0.35) && dist(p, b) > 8) && (p.autoUntil > this.t || (!b.owner && !b.shot && b.passTo && b.passTo.p === p && this.phase === 'play'))) {      // v461: steer and he is yours; he only helps himself for the last 8 metres   // after a pass / heavy touch the AI runs the player to the ball before you get him back (v166: for as long as the pass is still his)
      if (b.owner || p.cool.stun > 0 || p.cool.slide > 0) p.autoUntil = 0;
      else { this.aiThink(p, dt); c.queued = null; return; }
    }
    let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (pad && (pad.x || pad.y)) { dx = pad.x; dy = pad.y; }
    if (this.hx >= 29 && b.owner === p && this.smO && this.smO[p.team] && this.smO[p.team].p === p && this.smO[p.team].seq && (this.smO[p.team].i > 1 || this.smO[p.team].acc)) { const v = Math.max(3, Math.min(len(p.vx, p.vy), p.sprintMax * 0.9)); p.tx = p.fx * v; p.ty = p.fy * v; c.hold = null; c.queued = null; return; }      // v469: he keeps his run while you type the combination
    if (this.hx < 30 && this.lkC && this.lkC[p.team] && b.owner === p) { const l = pad ? len(dx, dy) : 0, v = p.jogMax * 0.55; if (l > 0.2) { p.tx = dx / l * v; p.ty = dy / l * v; } else { p.tx = p.fx * 2.4; p.ty = p.fy * 2.4; } p.sprinting = false; c.hold = null; c.queued = null; return; }      // v450: he shields the ball and rolls on while you type the combo
    if (c.tdir) { const x = dx, d = c.tdir; dx = -dy * d; dy = x * d; }      // v419: seen from behind the team, up on the stick is up the pitch
    const spm = this.spMode(p, c);
    if (spm) {                                                                     // v187: A / D slide the aim along the goal (free kick) or the box (corner), seen from behind the ball
      const fx0 = spm.cx - b.x, L0 = len(fx0, spm.cy - b.y) || 1;
      c.spAim = clamp((c.spAim || 0) + dx * Math.sign(fx0 / L0 || spm.dir) * (this.hx >= 5 ? (pad && (pad.x || pad.y) ? 2.5 : 1.15) : 1.4) * dt, -1.3, 1.3);
      if (spm.pen) { const cp = nrm(((p.card.sub.composure || 65) + (p.card.sub.penalties || 60)) / 2); c.ringT = (c.ringT || 0) + dt * (1.25 - 0.45 * cp) * (this.bigMoment(p) ? 1.15 : 1); c.ring = 1 + (1.15 - 0.55 * cp) * 0.5 * (1 + Math.sin(c.ringT * 6.283)); if (c.hold === 'shoot') c.ringAt = c.ring; }      // v419: the composure ring breathes; let go when it is small
      if (this.hx >= 5) c.spH = clamp((c.spH == null ? 0.55 : c.spH) - dy * (pad && (pad.x || pad.y) ? 2.2 : 0.95) * dt, 0, 1);      // v419: up / down = higher or lower in the goal (a corner: nearer or further from it)
      const T = this.spTarget(spm, c), fx = T.x - p.x, fy = T.y - p.y, LL = len(fx, fy) || 1; p.fx = fx / LL; p.fy = fy / LL; c.aim = c.spAim;
      dx = 0; dy = 0;
    }
    const L = len(dx, dy);
    p.sprinting = (inp.sprint || (pad && pad.sprint)) && L > 0;
    const max = p.sprinting ? p.sprintMax : p.jogMax;
    if (p.cool.plant > 0) { p.sprinting = false; p.tx = 0; p.ty = 0; }
    else if (L > 0 && p.cool.rush > 0) { p.sprinting = true; p.tx = dx / Math.max(1, L) * p.sprintMax; p.ty = dy / Math.max(1, L) * p.sprintMax; }
    else if (L > 0) { p.tx = dx / Math.max(1, L) * max; p.ty = dy / Math.max(1, L) * max; } else if (p.cool.follow > 0) { p.tx = p.fx * 3.4; p.ty = p.fy * 3.4; } else { p.tx = 0; p.ty = 0; }      // v420: he runs out of the shot
    if (b.owner === p && (this.penaltyKick || (this.sp && this.sp.taker === p) || p._runUp)) { p.tx = 0; p.ty = 0; p.sprinting = false; p.vx = 0; p.vy = 0; }   // v188: the taker of a penalty, free kick or corner stays put (A / D only aim)

    // v435 (JODIO): hold LONG BALL and move the landing spot yourself: W A S D, the stick or the cursor. A quick tap still finds the marked man
    if (this.hx >= 14 && c.hold === 'lob' && b.owner === p && !spm && !this.sp && !this.penaltyKick && this.phase === 'play' && !p.isGK) {
      c.lobT = (c.lobT || 0) + dt;
      if (!c.lob) { const o = c.tgt && c.tgt.o, d = o ? clamp(dist(p, o), 14, 75) : 32, a = o ? Math.atan2(o.y + o.vy * 0.9 - p.y, o.x + o.vx * 0.9 - p.x) : Math.atan2(p.fy, p.fx); c.lob = { x: clamp(p.x + Math.cos(a) * d, 2, PITCH_W - 2), y: clamp(p.y + Math.sin(a) * d, 2, PITCH_H - 2), mv: 0 }; }
      const q = c.lob, l = len(dx, dy); if (l > 0.05) { const k = Math.min(1, l) / l, v = LOB_V * (pad && (pad.x || pad.y) ? 1 : Math.min(1, 0.45 + c.lobT * 0.9)); q.x += dx * k * v * dt; q.y += dy * k * v * dt; q.mv = 1; }
      { const rx = q.x - p.x, ry = q.y - p.y, r = len(rx, ry) || 1, R = clamp(r, 9, 78) / r; q.x = clamp(p.x + rx * R, 1.5, PITCH_W - 1.5); q.y = clamp(p.y + ry * R, 1.5, PITCH_H - 1.5); }
      const gx9 = q.x - p.x, gy9 = q.y - p.y, g9 = len(gx9, gy9) || 1; if (c.lobT > 0.16) { p.fx = gx9 / g9; p.fy = gy9 / g9; } dx = dy = 0;      // the stick is busy with the target: he keeps rolling the way he was going
      if (c.lobGo == null) c.lobGo = [p.vx, p.vy]; dx = 0; dy = 0;
    } else if (c.hold !== 'lob' && !(c.queued === 'lob')) { c.lob = null; c.lobT = 0; c.lobGo = null; }
    // power bars fill while the button is held on the ball (shots fill a little slower than passes)
    if (c.hold) {
      if (b.owner !== p) c.hold = null;
      else {
        let T = c.hold === 'shoot' ? 0.9 : 0.8;
        if (c.hold === 'shoot' && this.assist !== 'manual') T = 0.62 - 0.2 * nrm(p.card.sub.finishing || 55) * (this.assist === 'full' ? 1 : 0.8);   // assisted: a bar that fills fast, faster for good finishers
        if (this.hx >= 36) T *= 0.68; /* v477: the bar fills about 1.5 times as fast */
        c.charge = Math.min(1, c.charge + dt / T);
        if (spm) { /* v187: the aim is set with A / D before the strike */ }
        else if (c.hold === 'shoot' && this.assist === 'manual') this.aimStep(p, c, dt, dx);   // manual keeps the arrow; semi and full have none: the shot goes where he faces (A / D bend it)
        else if (c.hold === 'shoot') { c._my = dy; this.faceStep(p, c, dt, dx); }
      }
    }
    // timed finishing: the wind-up runs to contact; a second shoot press before contact is the timing input
    if (c.strike) {
      const k = c.strike; k.t += dt;
      if (b.owner !== p || p.cool.stun > 0) c.strike = null;
      else {
        p.sprinting = false; if (this.hx >= 6) { const v = this.penaltyKick || this.sp && this.sp.taker === p ? 0 : this.hx >= 41 ? Math.max(4.6, c.hsp || 0) : Math.max(3.2, (c.hsp || 4) * 0.85); p.tx = p.fx * v; p.ty = p.fy * v; } else { p.tx *= 0.6; p.ty *= 0.6; }   // v327: the wind-up happens on the move
        if (k.t >= k.T) {
          c.strike = null; c.grace = 0.18;
          const AS = ASSIST[this.assist], dd = k.press == null ? null : k.T - k.press;
          const timing = this.hx >= 33 ? undefined : dd == null ? { kind: 'none' } : dd <= AS.win ? { kind: 'green' } : { kind: 'early', d: dd };
          this.shoot(p, k.aim, k.pw, k.bar, this.assist === 'full' && this.hx >= 21 ? { type: k.type, ty: k.ty } : { type: k.type, timing, ty: k.ty });
        }
        return;
      }
    }
    if (c.grace > 0) c.grace -= dt;
    if (p._sw) { const w = p._sw; if (b.owner !== p || w.got !== b.gotT || p.cool.stun > 0 || p.cool.slide > 0) p._sw = null; else { p.tx *= 0.9; p.ty *= 0.9; if (this.t >= w.at - 1e-6) { this.pass(p, w.o, w.act === 'through', { power: w.power, lob: w.act === 'lob', at: w.spot }); p._sw = null; } c.queued = null; return; } }
    // one-shot actions are queued by the keyboard / pad handlers
    const act = c.queued; c.queued = null; const spot = act === 'lob' && c.lob && (c.lob.mv || c.lobT > 0.3) ? { x: c.lob.x, y: c.lob.y } : null; if (act) { c.lob = null; c.lobT = 0; c.lobGo = null; }
    // v434 (JODIO): the man the pass will go to is marked all the time, and the ball goes to the man who is marked
    if (this.hx >= 13) { if (b.owner !== p || spm || this.penaltyKick || c.hold === 'shoot') { if (!act) c.tgt = null; }
      else if (!act) { const k = c.hold && c.hold !== 'shoot' ? c.hold : 'pass'; c.tgt = { k, o: k === 'lob' && c.lob && (c.lob.mv || c.lobT > 0.3) ? this.lobMan(p, c.lob) : this.pickTarget(p, L > 0 ? dx / L : p.fx, L > 0 ? dy / L : p.fy, k === 'through', c.hold ? c.charge : 0.12, k === 'lob') }; } }
    const marked = a => this.hx >= 13 && c.tgt && c.tgt.k === a && c.tgt.o ? c.tgt.o : null;
    if (!act || p.cool.slide > 0) return;
    const hasBall = b.owner === p, power = c.power;
    if (SKILL_KEYS[act]) { if (hasBall) this.skill(p, act, L > 0 ? dx / L : p.fx, L > 0 ? dy / L : p.fy); return; }
    if (hasBall) {
      if (this.hx >= 7 && !spm && !this.sp && !this.penaltyKick && this.phase === 'play' && !p._runUp && (act === 'pass' || act === 'through' || act === 'lob')) {      // v421: the leg swings first (about an eighth of a second), so the ball leaves when the boot meets it and he has turned to his man
        const t = spot ? this.lobMan(p, spot) : marked(act) || this.pickTarget(p, L > 0 ? dx / L : p.fx, L > 0 ? dy / L : p.fy, act === 'through', power, act === 'lob');
        if (t) p._sw = { spot, o: t, act, power, t0: this.t, at: this.t + (b.airZ > 1.2 && this.t - (b.airT || -9) < 0.45 ? 0 : this.t - (b.gotT == null ? -9 : b.gotT) < 0.3 ? (this.hx >= 21 ? 0.1 : 0.07) : this.hx >= 21 ? (act === 'lob' ? 0.27 : act === 'through' ? 0.2 : 0.17) : act === 'lob' ? 0.15 : 0.13), got: b.gotT, foot: this.strikeFoot(p, t.x - p.x, t.y - p.y) }; if (p._sw && this.hx >= 34 && act === 'pass' && power < 0.22) p._sw.at = Math.max(p._sw.at, this.t + 0.24); /* room for the second tap */
      } else if (act === 'pass' || act === 'through' || act === 'lob') {
        const t = marked(act) || this.pickTarget(p, L > 0 ? dx / L : p.fx, L > 0 ? dy / L : p.fy, act === 'through', power, act === 'lob');
        if (t) this.pass(p, t, act === 'through', { power, lob: act === 'lob' });
      } else if (act === 'shoot') {
        const fb = this.assist !== 'manual';
        const side = fb && !(this.hx >= 36 && c.mAim) ? (Math.abs(dx) > 0.3 ? (dx < 0 ? -1 : 1) : c.sideT > 0 ? c.side : 0) : 0;
        const fty = fb ? this.faceTarget(p, c, side) : null;
        const aim = fb ? 0 : c.aimSet != null ? c.aimSet : dy < -0.3 ? -1 : dy > 0.3 ? 1 : 0; c.aimSet = null; c.hfx = null; c.hfy = null; c.side = 0; c.sideT = 0;   // the arrow's aim (A / D or mouse); without one, ↑ far post, ↓ near post
        // shot type: hold SHOOT, tap LOB for a chip, THRU for a finesse curler, both for a low driven shot; a full bar is a power shot
        const m = c.mod || {}; c.mod = null;
        const type = m.lob && m.through ? 'low' : m.lob ? 'chip' : m.through ? 'finesse' : (power > 0.93 && !(p.pf['Finesse Shot'] || 0) ? 'power' : this.hx >= 37 && power < 0.5 && (p.pf['Low Driven Shot'] || 0) > 0 && !spm && !this.penaltyKick && !(b.airZ > 1.2 && this.t - (b.airT || -9) < 0.45) ? 'low' : null);      /* v478 (JODIO): under half the bar, a player with Low Driven Shot (+ or not) hits it low */
        const pw = clamp(power, 0.2, 1);
        const h21 = this.hx >= 21 && !spm && !this.sp && !this.penaltyKick && this.phase === 'play' && !(b.airZ > 1.2 && this.t - (b.airT || -9) < 0.45);
        if (h21) {      // v451 (JODIO): time to see the strike: the big ones take longer, with a man on him he has to hurry
          const kd = type || this.shotType(p, {}), D = len((this.teams[p.team].dir > 0 ? PITCH_W : 0) - p.x, PH2 - p.y), box = this.inBox(p, 1 - p.team), pwr = kd === 'power' && !box && (this.hx < 36 || power >= 0.5), near = this.pressure(p) < 1.7, fst = this.t - (b.gotT == null ? -9 : b.gotT) < 0.35;
          let T = pwr ? 0.46 : kd === 'finesse' ? 0.38 : D > 24 ? 0.4 : kd === 'chip' ? 0.25 : 0.27; if (near) T *= 0.68; if (fst) T *= 0.72;
          c.strike = { aim, pw, bar: power, type, ty: fty, t: 0, T: this.hx >= 41 ? 0.05 : Math.max(0.17, T), press: null, kd: kd === 'power' && (box || this.hx >= 36 && power < 0.5) ? 'normal' : kd, big: !near && (pwr || kd === 'finesse' || D > 24) };
        } else if (this.assist === 'full') this.shoot(p, aim, pw, power, { type, ty: fty });
        else {
          const tt = type === 'power' ? 0.3 : type === 'chip' || type === 'finesse' ? 0.24 : type === 'low' ? 0.18 : 0.2;
          c.strike = { aim, pw, bar: power, type, ty: fty, t: 0, T: b.airZ > 1.2 && this.t - (b.airT || -9) < 0.45 ? 0.04 : this.t - (b.gotT == null ? -9 : b.gotT) < 0.35 ? tt * 0.6 : tt, press: null };   // v337 (JODIO): a ball headed out of the air goes at once, no wind-up   // a first-time strike has no wind-up
          if (this.hx >= 41) c.strike.T = Math.min(c.strike.T, 0.05); else if (this.hx >= 6) { c.strike.T = Math.max(c.strike.T, b.airZ > 1.2 && this.t - (b.airT || -9) < 0.45 ? 0 : 0.2); } else { p.cool.plant = 0.08; p.vx *= 0.8; p.vy *= 0.8; }
        }
      }
    } else {
      if (act === 'pass') { if (p.cool.tackle <= 0) this.tackle(p, false); }
      else if (act === 'shoot') {
        if (!this.loosePress(p, c, dx, dy) && p.cool.slide <= 0 && p.cool.tackle <= 0) this.tackle(p, true);
      }
      else if (act === 'through') { c.controlled = this.nearestTo(p.team, b, true, p); c.manualSwitchT = 1.5; }
    }
  };

  /**
   * Best teammate in a direction (dot product × closeness). With a power bar fill, the pass goes to the teammate
   * whose distance best matches it (a short tap finds the nearest man, a full bar the far one).
   */
  P.pickTarget = function (p, dx, dy, through, power, lob) {
    // the pass goes to a team-mate in the direction the player faces (held direction, else his body): a short tap finds the nearest man in
    // that cone and a fuller bar reaches past him to the next ones, so power picks the distance
    let best = null, bs = -1e9;
    if (lob && this.hx >= 9 && power != null && Math.abs(p.y - PH2) > 12) {      // v426 (JODIO): from the wing the LONG BALL button is a cross: it finds a man in the box, a short press the nearest one, a long press the far post
      const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0; if (Math.abs(gx - p.x) < PITCH_W * 0.36) {
        const box = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && Math.abs(gx - o.x) < 20 && Math.abs(o.y - PH2) < 19 && len(o.x - p.x, o.y - p.y) > 9).map(o => { const d = len(o.x - p.x, o.y - p.y); return { o, d, dot: ((o.x - p.x) * dx + (o.y - p.y) * dy) / d }; });
        if (box.length) { const lo = Math.min(...box.map(c => c.d)), hi = Math.max(...box.map(c => c.d)), w = lo + (hi - lo) * clamp((power - 0.15) / 0.7, 0, 1); box.forEach(c => { c.s = c.dot * 1.5 - Math.abs(c.d - w) * 0.14 + 0.8 * this.aerial(c.o); }); return box.sort((a, c) => c.s - a.s)[0].o; }
      } }
    const want = power == null ? null : lob ? 14 + 80 * power : 6 + 42 * power;
    const cands = [];
    this.players.forEach(o => {
      if (o.team !== p.team || o === p || o.isGK) return;
      const vx = o.x - p.x, vy = o.y - p.y, d = len(vx, vy);
      if (d < 2.5 || d > (lob ? 110 : 52)) return;
      const dot = (vx * dx + vy * dy) / d;
      if (dot < -0.17) return;                                       // facing forward he can pass ahead or straight to either side, never behind him
      cands.push({ o, d, dot });
    });
    const cone = cands.filter(c => c.dot > 0.64);                  // within about 50 degrees of where he faces
    const pool = cone.length ? cone : cands.filter(c => c.dot > 0.1);
    pool.forEach(c => {
      let s = c.dot * 3 - c.d * 0.03 - (lob ? 0 : this.laneBlocked(p, c.o) * 0.8);
      if (want != null) s -= Math.abs(c.d - want) * 0.3;                // the bar is the range: tap = nearest man in front, full = the furthest
      if (through) s += (c.o.x - p.x) * this.teams[p.team].dir * 0.05;
      if (s > bs) { bs = s; best = c.o; }
    });
    return best || (cands.sort((a, c) => a.d - c.d)[0] || {}).o || null;
  };

  /* ------------------------------ outfield AI ---------------------------- */
  /** How good a player is at defending, 0..1, from his own defending stats (Tackle, Awareness, Interceptions, Sliding, Strength, Aggression). Cached per card. */
  P.defQ = function (p) {
    if (p._dq == null) {
      const s = p.card.sub;
      p._dq = clamp(0.32 * nrm(s.standingTackle) + 0.26 * nrm(s.defAwareness) + 0.14 * nrm(s.interceptions) + 0.1 * nrm(s.slidingTackle) + 0.1 * nrm(s.strength) + 0.08 * nrm(s.aggression)
        + (this.uclT[p.team] ? 0.14 : 0) + (this.rbT[p.team] ? 0.12 : 0) + 0.06 * (p.pf['Anticipate'] || 0) + 0.04 * (p.pf['Bruiser'] || 0) + 0.04 * (p.pf['Jockey'] || 0) + (p.tr.has('stp') ? 0.04 : 0), 0, 1);
    }
    return p._dq;
  };

  /** Game management from score and clock: -1 protect a lead late, +1 chase a deficit late, 0 normal. */
  P.gameMode = function (team) {
    const m = parseInt(this.minute(), 10) || 0, g9 = this.cfg.agg || [0, 0], d = this.score[team] + g9[team] - this.score[1 - team] - g9[1 - team];
    if (d > 0 && m >= 75) return -1;
    if (d < 0 && m >= 70) return 1;
    return 0;
  };
  /* ------------------------------ v455 (JODIO): TEAM ORGANISATION ------------------------------
   * The computer side defends and attacks as one unit, the way real teams measure up on tracking data (scaled to 7v7 and 5v5): one man goes to the ball, one covers
   * behind him on the inside, everybody else takes one opponent, goal-side and closer the nearer he is to goal, inside a block that slides with the ball. A second man
   * joins the press only on a trigger: right after losing it, a carrier with his back turned, or one shut in on the touchline. With the ball they hold the width, keep
   * a man or two at home and give the carrier a triangle. The numbers come from a self-play search (1,141 matches).
   */
  const ORG = { cov: 4.9, covIn: 0.5, tight: 1.5, loose: 4.6, lane: 0.125, blockW: 37, shift: 0.55, trig: 2.3, sup: 9.8, supB: 8.4, wide: 0.41, rest: 13, space: 11 };
  Match.ORG = ORG;
  const ORG29 = Object.assign({}, ORG, { cross: 0.78, hdr: 0.5 }); Match.ORG29 = ORG29;      // v469: 1,938 training matches on the bigger pitch and goal found nothing better than the old numbers, so only crossing is new
  P.orgOf = function (t) { if (this.hx >= 44 && !(this._orgP && this._orgP[t])) return this.rbT[t] ? this.rbOrg(t) : this.tcOf(t).O; return this._orgP && this._orgP[t] || (this.hx >= 29 ? ORG29 : ORG); };
  /** v466 (JODIO: play by their position, a striker is a poacher). The man of a team who stays up front: its most central striker. */
  P.poacher = function (team) {
    const K = '_poa' + team, c = this[K]; if (c && this.t - c.t < 1 && this.t >= c.t) return c.p; const F = FORMATIONS[this.tac[team].formation]; let q = null, bs = -1e9;
    this.players.forEach(p => { if (p.team !== team || p.isGK || p.dummy) return; const k = p.card.position, st = k === 'ST' || k === 'CF', fw = p.slot >= F.fwdFrom; if (!st && !fw) return; const v = (fw ? 10 : 0) + (st ? 8 : 0) - Math.abs((F.pts[p.slot] || [0, 34])[1] - 34) * 0.1; if (v > bs) { bs = v; q = p; } });
    this[K] = { t: this.t, p: q }; return q;
  };
  /** How deep a man of this position works when the other side has the ball (share of the pitch from his own goal). */
  /** v482 (JODIO): the back line never crosses the halfway line, in any mode; forwards and wide men keep their place up the pitch when the other side has the ball. */
  P.isBack = function (p) { if (this.hx < 41 || p.isGK || p.dummy || this.training || this.cfg.duel || this._so) return false; return p.slot >= 1 && p.slot <= FORMATIONS[this.tac[p.team].formation].nDef; };
  P.isHigh = function (p) { if (this.hx < 41 || p.isGK) return false; if (this.isUp(p)) return true; return p.slot >= FORMATIONS[this.tac[p.team].formation].fwdFrom || p.slot > FORMATIONS[this.tac[p.team].formation].nDef && /^[LR][WM]$/.test(p.card.position) || Math.abs((FORMATIONS[this.tac[p.team].formation].pts[p.slot] || [0, 34])[1] - 34) > 20 && p.slot > FORMATIONS[this.tac[p.team].formation].nDef; };
  /** v483 (JODIO: "wingers and strikers stay up front no matter what, defenders stay back no matter what, midfield can come up and down"): the men who never come back to defend: the forward slots, and strikers, wingers and attacking midfielders in midfield, as long as one midfielder is left to run. */
  P.isUp = function (p) {
    if (this.hx < 42 || p.isGK || p.dummy || this.training || this.cfg.duel || this._so) return false; const fk = this.tac[p.team].formation, F = FORMATIONS[fk]; if (p.slot <= F.nDef) return false; if (p.slot >= F.fwdFrom) return true;
    const k = p.team + fk + this.players.length; let c = this['_up' + p.team]; if (!c || c.k !== k) { const mid = this.players.filter(q => q.team === p.team && !q.isGK && q.slot > F.nDef && q.slot < F.fwdFrom), up = mid.filter(q => /^(ST|CF|LW|RW|CAM)$/.test(q.card.position)); if (up.length && up.length === mid.length) { up.sort((a, z) => Math.abs(this.homeY(z)) - Math.abs(this.homeY(a)) || a.slot - z.slot); up.pop(); } c = this['_up' + p.team] = { k, s: new Set(up.map(q => q.slot)) }; }
    return c.s.has(p.slot);
  };
  P.upMen = function (team) { return this.hx < 42 ? [] : this.players.filter(p => p.team === team && this.isUp(p)); };
  P.homeY = function (p) { return ((FORMATIONS[this.tac[p.team].formation].pts[p.slot] || [0, 34])[1] - 34) / 34 * PH2 * (this.teams[p.team].dir > 0 ? 1 : -1); };
  P.homeDepth = function (p) { const F = FORMATIONS[this.tac[p.team].formation], k = p.card.position; return p.slot >= F.fwdFrom ? (k === 'LW' || k === 'RW' || k === 'LM' || k === 'RM' ? 0.46 : 0.55) : p.slot <= F.nDef ? 0.2 : k === 'CAM' ? 0.42 : k === 'CDM' ? 0.29 : 0.36; };
  /** Who does what when `team` does not have the ball. One plan for the whole side, five times a second. */
  P.orgPlan = function (team) {
    const key = '_og' + team, c = this[key]; if (c && this.t - c.t < 0.2 && this.t >= c.t && c.own === this.ball.owner) return c;
    const b = this.ball, O = this.orgOf(team), dir = this.teams[team].dir, own = dir > 0 ? 0 : PITCH_W, rs = !!this.cfg.rush, to = b.owner || b.passTo && b.passTo.p.team !== team && b.passTo.p || null, at = to && !b.owner ? { x: to.x + (b.x - to.x) * 0.2, y: to.y + (b.y - to.y) * 0.2 } : b;
    const m = new Map(), prev = c && c.man || new Map(), man = new Map(), out = { t: this.t, own: b.owner, m, man }, ch = b.owner || !to ? this.chaserFor(team) : null;
    const us = this.players.filter(p => p.team === team && !p.isGK && p.cool.stun <= 0), them = this.players.filter(o => o.team !== team && !o.isGK && o !== to), dg = Math.hypot(at.x - own, at.y - PH2), ux = (own - at.x) / (dg || 1), uy = (PH2 - at.y) / (dg || 1);
    let free = us.filter(p => p !== ch && !this.ctlOf(p));
    // v466: the striker does not come back to defend. He waits on the last defender's shoulder, on the side away from the ball, ready for the counter
    const pos9 = this.hx >= 27; if (this.hx >= 41) {      /* v482: striker and wide men stay in their own places, ready for the counter */
      const bd9 = (at.x - own) * dir; free.filter(p => this.isHigh(p)).forEach(p => { const fw = p.slot >= FORMATIONS[this.tac[team].formation].fwdFrom, hy = this.homeY(p), wide = Math.abs(hy) > PH2 * 0.45; let x = own + dir * clamp(bd9 + (wide ? 11 : 17), PITCH_W * (this.isUp(p) ? 0.52 : wide ? 0.42 : fw ? 0.5 : 0.44), PITCH_W * 0.66), y = PH2 + clamp(hy * (wide ? 1.05 : 1) + (at.y - PH2) * (wide ? 0.08 : 0.22), -PH2 + 4, PH2 - 4); m.set(p, { x, y, s: Math.abs(p.x - x) > 12, k: 'out' }); }); free = free.filter(p => !m.has(p)); }
    else if (pos9) { const q = this.poacher(team); if (q && free.includes(q)) { let ln = own + dir * PITCH_W * 0.52; const ds = this.players.filter(o => o.team !== team && !o.isGK).map(o => (o.x - own) * dir).sort((a, z) => z - a)[0]; if (ds != null) ln = own + dir * clamp(ds - 0.8, PITCH_W * 0.5, PITCH_W * 0.7);
      m.set(q, { x: ln, y: PH2 + (at.y > PH2 ? -1 : 1) * PITCH_H * 0.1, s: Math.abs(q.x - ln) > 14, k: 'out' }); free = free.filter(p => p !== q); }
      // the winger on the far side stays high and wide as well; the one on the ball's side helps
      const Fw = FORMATIONS[this.tac[team].formation], wg = free.filter(p => p.slot > Fw.nDef && (/^[LR][WM]$/.test(p.card.position) || p.slot >= Fw.fwdFrom)).sort((a, z) => Math.abs(z.y - at.y) - Math.abs(a.y - at.y))[0];
      if (wg && free.length > (rs ? 2 : 3) && Math.abs(wg.y - at.y) > PITCH_H * 0.18) { const x = own + dir * clamp((at.x - own) * dir + 12, PITCH_W * 0.42, PITCH_W * 0.6); m.set(wg, { x, y: PH2 + (at.y > PH2 ? -1 : 1) * PITCH_H * 0.36, s: Math.abs(wg.x - x) > 14, k: 'out' }); free = free.filter(p => p !== wg); } }
    const cost9 = (p, x) => pos9 ? Math.abs(this.homeDepth(p) * PITCH_W - (x - own) * dir) * 0.3 : 0;
    // a pass is on its way: the nearest man closes the receiver, on the goal side
    if (!b.owner && to && free.length) { const x = at.x + ux * 1.3, y = at.y + uy * 1.3; let q = null, bd = 1e9; free.forEach(p => { const d = len(p.x - x, p.y - y) + cost9(p, x) * 0.5; if (d < bd) { bd = d; q = p; } }); m.set(q, { x, y, s: 1, k: 'press' }); out.press = q; free = free.filter(p => p !== q); }
    const pr = out.press || ch || us.find(p => this.ctlOf(p));
    // the cover: behind the presser, a little inside. Close to goal he comes tighter; on a trigger he joins in and shuts the other side
    if (free.length > 1 || free.length && dg < 24) {
      const cs = b.owner ? len(b.owner.vx, b.owner.vy) : 0, od = -dir, back = b.owner && b.owner.fx * od < -0.25, wall = Math.min(at.y, PITCH_H - at.y) < 6, hot = this.t - this.lostAt[team] < O.trig, beaten = pr && Math.abs(pr.x - own) > Math.abs(at.x - own) + 0.8 && len(pr.x - at.x, pr.y - at.y) > 1.6;
      const pk = this.hx >= 44 && (this.tcOf(team).d === 'a' && (at.x - own) * dir > PITCH_W * 0.42 || (this.tcOn(team) || {}).key === 'a'), two = (this.hx < 41 || pk) && b.owner && !b.owner.isGK && !beaten && (pk || hot || back && cs < 4.5 || wall && cs < 5) && pr && len(pr.x - at.x, pr.y - at.y) < 4.5, side = Math.abs(at.y - PH2) > 3 ? (at.y > PH2 ? -1 : 1) : (pr && pr.y > at.y ? -1 : 1);
      let d = beaten ? Math.min(2.4, dg * 0.2) : clamp(dg * 0.28, 2.4, O.cov * (rs ? 1.15 : 1)), a = beaten ? 0.1 : O.covIn; if (two) { d = 2.1; a = 1.5; }
      const ca = Math.cos(a), sa = Math.sin(a) * (ux * side >= 0 ? 1 : -1), x = at.x + (ux * ca - uy * sa) * d, y = at.y + (ux * sa + uy * ca) * d;
      let q = null, bd = 1e9; free.forEach(p => { const v = len(p.x - x, p.y - y) - (c && c.cover === p ? 2.5 : 0) + ((p.x - at.x) * dir > 1 ? 4 : 0) + cost9(p, x); if (v < bd) { bd = v; q = p; } });
      if (q && !(rs && bd > 16)) { out.cover = q; out.two = !!two; m.set(q, { x, y, s: beaten || two || bd > 5, k: two ? 'trap' : 'cover' }); free = free.filter(p => p !== q); }
    }
    // everybody else: one opponent each, the most dangerous first
    const yc = PH2 + (at.y - PH2) * O.shift, hw = O.blockW / 2 * (rs ? 1.12 : 1), top = clamp((at.x - own) * dir + 5, 14, PITCH_W * 0.62);
    const spot = o => { const l = Math.hypot(own - o.x, PH2 - o.y) || 1, near = clamp(1 - (l - 12) / 30, 0, 1), off = O.loose + (O.tight - O.loose) * near; let x = o.x + (own - o.x) / l * off + (at.x - o.x) * O.lane * (1 - near * 0.6), y = o.y + (PH2 - o.y) / l * off + (at.y - o.y) * O.lane * (1 - near * 0.6);
      const dp = (x - own) * dir; if (dp > top) x = own + dir * top; if (near < 0.7) y = clamp(y, yc - hw, yc + hw); return { x, y, near }; };
    const T = them.map(o => { const l = Math.hypot(own - o.x, PH2 - o.y); return { o, w: l + dist(o, at) * 0.25 - (o._lkRun || o._smGo ? 8 : 0), p: spot(o) }; }).sort((a, z) => a.w - z.w);
    T.forEach(t => { if (!free.length) return; let q = null, bd = 1e9; free.forEach(p => { const v = len(p.x - t.p.x, p.y - t.p.y) - (prev.get(p) === t.o ? 4 : 0) + (p.slot >= FORMATIONS[this.tac[team].formation].fwdFrom ? 5 : 0) + cost9(p, t.p.x); if (v < bd) { bd = v; q = p; } });
      man.set(q, t.o); m.set(q, { x: t.p.x, y: t.p.y, s: bd > 3 && (t.p.near > 0.12 || bd > 6), k: 'mark', o: t.o }); free = free.filter(p => p !== q); });
    // a man over: he guards the space in front of the goal, or waits up the pitch as the way out
    free.forEach((p, i) => { const up = p.slot >= FORMATIONS[this.tac[team].formation].fwdFrom && dg > 26; m.set(p, up ? { x: clamp(at.x + dir * 9, 8, PITCH_W - 8), y: PH2 + (PH2 - at.y) * 0.3, s: 0, k: 'out' } : { x: own + dir * clamp(dg * 0.45, 9, 26), y: PH2 + (at.y - PH2) * 0.35 + i * 6, s: 1, k: 'zone' }); });
    // two of them never stand on the same grass
    const L = [...m.entries()]; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i][1], B = L[j][1], dx = B.x - A.x, dy = B.y - A.y, d = len(dx, dy), S = 3.2; if (d < S && A.k !== 'trap' && B.k !== 'trap') { const k = (S - d) / 2 / (d || 1), ex = d ? dx * k : 0, ey = d ? dy * k : S / 2; if (A.k !== 'press' && A.k !== 'cover') { A.x -= ex; A.y -= ey; } B.x += ex; B.y += ey; } }
    if (this.hx >= 44) this.tcLine(team, m, at);
    if (this.hx >= 41) for (const [p, q] of m) { if (q.k === 'press' || q.k === 'out') continue; const dx = q.x - at.x, dy = q.y - at.y, d = len(dx, dy), S = q.k === 'cover' ? 3.6 : 6; if (d < S && !(q.o && dist(q.o, at) < 5)) { const l = d || 1, nx = d > 0.3 ? dx / l : ux, ny = d > 0.3 ? dy / l : uy; q.x = at.x + nx * S; q.y = at.y + ny * S; } }      /* one man goes to the ball, one covers, nobody else comes into that circle */
    this[key] = out; return out;
  };
  /** Moves one computer player to his place in that plan. True when it had something for him. */
  P.orgMove = function (p) {
    const b = this.ball, r = this.orgPlan(p.team).m.get(p); if (!r) return false; const car = b.owner, dq = this.defQ(p), dir = this.teams[p.team].dir;
    let x = r.x, y = r.y, s = !!r.s;
    if (r.o) { const o = r.o, k = Math.min(0.35, this.t - this['_og' + p.team].t + 0.12); x += o.vx * k; y += o.vy * k; if (b.passTo && b.passTo.p === o && !car) { x = o.x + (b.x - o.x) * 0.3; y = o.y + (b.y - o.y) * 0.3; s = true; } else if ((o.x - p.x) * dir < -1 && len(o.vx, o.vy) > 5) s = true; }      // his man has got behind him: he turns and runs
    if (this.eliteT[p.team] < 1 && this.smartT[p.team] < 2 && dist(p, b) > 16) { const w = 1.6 * (1 - clamp(p.iq, 0, 1)); x += Math.sin(this.t * 0.6 + p.slot * 2.1) * w; y += Math.cos(this.t * 0.5 + p.slot * 1.3) * w; }      // the weaker his reading, the looser his place
    if (r.k === 'cover' && dist(p, b) < 14) this.shout(p, 'COVER!', '#9fd0ff'); else if (r.k === 'trap' && dist(p, b) < 8) this.shout(p, 'TRAP!', '#ffb070');
    this.seek(p, x, y, s);
    if (car && (r.k === 'trap' || r.k === 'cover' && dist(p, car) < 2) && p.cool.tackle <= 0 && p.cool.decide <= 0) { p.cool.decide = 0.2 + this.rng() * 0.1; if (dist(p, b) < 1.1 + 0.6 * nrm(p.card.sub.standingTackle) && this.rng() < 0.4 + 0.4 * dq) this.tackle(p, false); }
    return true;
  };
  /** With the ball: where this player belongs. The carrier gets one man each side of him at an angle, the wide men hold the line, somebody stays at home. */
  /** v482 (JODIO: "make better runs"): your own forwards. One at a time looks for the widest hole in their last line, waits on the shoulder of the defender next to it and goes the moment you pass; the next one goes when he is done. */
  P.usrRuns = function (team) {
    const b = this.ball, car = b.owner, dir = this.teams[team].dir, own = dir > 0 ? 0 : PITCH_W, gX = own + dir * PITCH_W, U = this._uR || (this._uR = [0, 0]); if (!car || car.team !== team || car.isGK || this.t < U[team] || (car.x - own) * dir < PITCH_W * 0.36 || this.sp) return;
    const ln = this.offsideLine(team), L = this.players.filter(o => o.team !== team && !o.isGK && Math.abs(gX - o.x) < Math.abs(gX - car.x) + 2 && Math.abs(gX - o.x) < 55).sort((a, z) => a.y - z.y), ys = [6].concat(L.map(o => o.y), [PITCH_H - 6]), gaps = []; for (let i = 0; i + 1 < ys.length; i++) gaps.push({ y: clamp((ys[i] + ys[i + 1]) / 2, 9, PITCH_H - 9), w: ys[i + 1] - ys[i] });
    let best = null, bs = 3; this.players.forEach(p => { if (p.team !== team || p === car || !this.isHigh(p) || this.ctlOf(p) || p._lkRun || p.cool.stun > 0 || (this.t - (p._uT || -9)) < 3) return; for (const g of gaps) { const d = Math.abs(p.y - g.y), v = Math.min(g.w, 22) * 0.5 - d * 0.22 - Math.abs(g.y - PH2) * 0.1 + (p.slot >= FORMATIONS[this.tac[team].formation].fwdFrom ? 1 : 0); if (d < 26 && v > bs) { bs = v; best = { p, g }; } } });
    if (!best) { U[team] = this.t + 0.4; return; } const X = ln != null && !this.cfg.rush ? ln + dir * 11 : car.x + dir * 20; best.p._lkRun = { x: clamp(X, 7, PITCH_W - 7), y: best.g.y, until: this.t + 2.3 }; best.p._lkSp = this.t + 2.3; best.p._uT = this.t; U[team] = this.t + 1.3;
  };
  P.orgShape = function (p, tx, ty) {
    const b = this.ball, car = b.owner, O = this.orgOf(p.team), dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, key = '_oa' + p.team, rs = !!this.cfg.rush; let c = this[key];
    if (!c || this.t - c.t > 0.3 || this.t < c.t || c.car !== car) {
      const us = this.players.filter(q => q.team === p.team && !q.isGK && q !== car), adv = (car.x - own) * dir, m = new Map(), old = c || {};
      // at home: the deepest men stay behind the ball, one more than nobody in 5v5, two in 7v7 once the ball is up the pitch
      const po = this.hx >= 27 ? this.poacher(p.team) : null, F9 = FORMATIONS[this.tac[p.team].formation], rl = q => po ? (q === po ? 200 : q.slot > F9.nDef ? 60 * this.homeDepth(q) : 0) : 0;      // v466: the defenders stay at home, not whoever happens to be deep
      const deep = us.slice().sort((a, z) => rl(a) - rl(z) + (a.x - own) * dir - (z.x - own) * dir + (a.slot - z.slot) * 0.6), nr = rs ? 1 : adv > PITCH_W * 0.45 ? 2 : 1, rest = deep.slice(0, nr);
      const bk9 = this.hx >= 41 && adv > PITCH_W * 0.34 ? us.filter(q => this.isBack(q)).sort((a, z) => this.homeY(a) - this.homeY(z)) : null;
      if (bk9 && bk9.length) { const n9 = bk9.length, X9 = this.hx >= 42 ? clamp(adv - 18, 9, PITCH_W * 0.36) : clamp(adv - 11, 9, PITCH_W * 0.465), opp = this.players.filter(o => o.team !== p.team && !o.isGK && (o.x - own) * dir < PITCH_W * 0.6); bk9.forEach((q, i) => { let x = X9, y = PH2 + (i - (n9 - 1) / 2) * PITCH_H * (n9 > 2 ? 0.25 : 0.3) + (car.y - PH2) * 0.16; const o = opp.filter(o => Math.abs(o.y - y) < PITCH_H * 0.15).sort((a, z) => (a.x - z.x) * dir)[0]; if (o) { x = Math.min(x, (o.x - own) * dir - 1.6); y += (o.y - y) * 0.7; } m.set(q, { x: own + dir * clamp(x, 9, PITCH_W * 0.47), y, w: 0.92, k: 'rest' }); }); }      /* v482: a line, side by side, each with his own man */
      else rest.forEach((q, i) => m.set(q, { x: own + dir * clamp(adv - O.rest - i * 1.5, 9, PITCH_W * 0.56), y: PH2 + (car.y - PH2) * 0.35 + (nr > 1 ? (i ? 1 : -1) * 8 * (rest[0].y > rest[1].y ? -1 : 1) : 0), w: 0.75, k: 'rest' }));
      // v466: the striker lives between the last two defenders and moves across the goal, never square with the carrier
      if (po && po !== car && !m.has(po)) { const ln = this.offsideLine(p.team), gX = own + dir * PITCH_W, near = Math.abs(car.x - gX) < 32, wideC = Math.abs(car.y - PH2) > PITCH_H * 0.24, x = near ? gX - dir * (wideC ? 7.5 : 10) : ln != null && !rs ? ln - dir * 0.8 : car.x + dir * 20; m.set(po, { x: clamp(dir > 0 ? Math.max(x, car.x + (near ? -4 : 8)) : Math.min(x, car.x - (near ? -4 : 8)), 6, PITCH_W - 6), y: PH2 + (car.y > PH2 ? -1 : 1) * (wideC ? 3.2 : 5.5), w: 0.85, k: 'poach' }); }
      const oth = us.filter(q => !m.has(q));
      // support: the two nearest, each on his own side, one ahead and one level or behind
      const sd = car.y > PH2 ? -1 : 1, pts = [{ x: car.x + dir * O.sup * 0.72, y: car.y + sd * O.sup * 0.72 }, { x: car.x - dir * O.supB * 0.35, y: car.y - (Math.min(car.y, PITCH_H - car.y) > 11 ? sd : -sd) * O.supB }];
      pts.slice(0, oth.length > 2 ? 2 : 1).forEach((q0, i) => { let q = null, bd = 1e9; oth.forEach(o => { if (m.has(o)) return; const v = len(o.x - q0.x, o.y - q0.y) - (old['s' + i] === o ? 3 : 0); if (v < bd) { bd = v; q = o; } }); if (q) { old['s' + i] = q; m.set(q, { x: clamp(q0.x, 4, PITCH_W - 4), y: clamp(q0.y, 3.5, PITCH_H - 3.5), w: i ? 0.5 : 0.42, k: 'sup' }); } });
      // the far side stays wide
      const far = oth.filter(o => !m.has(o)).sort((a, z) => (z.y - a.y) * (car.y < PH2 ? 1 : -1))[0]; if (far) m.set(far, { x: null, y: PH2 + (car.y < PH2 ? 1 : -1) * PITCH_H * O.wide * (adv > PITCH_W * 0.72 ? 0.5 : 1), w: 0.55, k: 'wide' });
      c = this[key] = { t: this.t, car, m, s0: old.s0, s1: old.s1 };
    }
    const r = c.m.get(p); if (!r) return null; return { x: r.x == null ? tx : tx + (r.x - tx) * r.w, y: ty + (r.y - ty) * r.w, k: r.k };
  };
  P.aiThink = function (p, dt) {
    const b = this.ball, dir = this.teams[p.team].dir, iq = clamp(p.iq, 0, 1);
    p.sprinting = false;
    if (p.cool.stun > 0 || p.cool.slide > 0 || p.cool.plant > 0) { p.tx = 0; p.ty = 0; return; }
    if (p.tr.has('iso')) { let nm = 1e9; this.players.forEach(o => { if (o.team === p.team && o !== p) nm = Math.min(nm, dist(o, p)); }); p.isoT = nm > 22 ? p.isoT + dt : Math.max(0, p.isoT - dt * 2); }

    if (this.rcvChase(p)) return;          // v166: the man a pass is played to goes for it before anything else (orders, drawn plays, set-piece runs)
    { const spx = this.sp && this.sp.plan ? this.sp : (this.spAfter && this.t < this.spAfter.until ? this.spAfter : null);          // v95: set-piece assignments (corner / free kick)
      if (spx && p !== spx.taker && !p.isGK && b.owner !== p) { const Rp = spx.plan.get(p); if (Rp && this.setPlayMove(p, Rp, spx, spx === this.spAfter)) return; } }
    if (p._lkRun && b.owner !== p) { if (p._lkRun.until > this.t && p.cool.stun <= 0) { let x = p._lkRun.x; const ln = b.owner && b.owner.team === p.team && !p._lkRun.late ? this.offsideLine(p.team) : null; if (ln != null && (x - ln) * dir > -0.6) x = ln - dir * 0.6; p.sprinting = true; this.seek(p, x, p._lkRun.y, true); return; } p._lkRun = null; }      // v446: a run of a Team Connection or a Gametrait, onside until the ball is played
    if (p._go && p._go.until > this.t && !b.owner) { this.seek(p, p._go.x, p._go.y, true); return; }       // v105: the closest man runs to where the high ball will come down
    // knocked the ball ahead: sprint onto it
    if (p.cool.rush > 0 && !b.owner && b.last === p) { this.seek(p, b.x + b.vx * 0.25, b.y + b.vy * 0.25, true); return; }
    // --- ball carrier ---
    if (b.owner === p) { this.carrierThink(p, dt); return; }
    if (p.order && this.phase === 'play' && this.orderMove(p)) return;                    // v117: his standing order
    if (this.plan && this.plan.team === p.team && this.planHold(p)) return;       // v114: a player in the drawn play walks to his point and waits for the ball

    // a ball in flight: the receiver runs onto its path (a through ball too, he goes to meet it where he can first reach it),
    // and if our pass is going to be cut out the team-mate best placed stops what he was doing and goes for the ball
    // the man a pass was played to never gives up on it: he chases it however far it runs, until somebody has the ball
    if (this.rcvChase(p)) return;
    if (!b.owner && !b.shot && len(b.vx, b.vy) > 3 && !p.isGK && p.cool.fooled <= 0) {
      if (b.last && b.last.team === p.team) {
        const race = this.passRace(), mine = race[p.team], theirs = race[1 - p.team];
        if (mine && mine.p === p && theirs && theirs.t < mine.t + 0.15) { this.shout(p, 'MINE!', '#ffe14a'); this.seek(p, mine.q.x, mine.q.y, true); return; }   // we'll lose it: contest it
      }
    }
    const weHave = b.owner && b.owner.team === p.team;
    const theyHave = b.owner && b.owner.team !== p.team, org = this.hx >= 24 && (this.n7 || !!this.cfg.rush) && !this.training && !(this._noOrg && this._noOrg[p.team]);
    // communication: a team-mate close to the carrier warns him when a man is on him (one voice at a time)
    if (weHave && b.owner !== p && !b.owner.isGK && dist(p, b.owner) < 14 && this.t - (b.owner._manOn || -9) > 2.5) {
      let n = 1e9; this.players.forEach(o => { if (o.team !== p.team) n = Math.min(n, dist(o, b.owner)); });
      if (n < 3) { b.owner._manOn = this.t; this.shout(p, 'MAN ON!', '#ffb070'); b.owner.warnT = this.t; }
    }
    const chaser = this.chaserFor(p.team);
    const TC = this.tac[p.team], F = FORMATIONS[TC.formation], own = dir > 0 ? 0 : PITCH_W;
    // pressing: after a turnover the whole team presses everywhere (counter-press); otherwise only in the styles' own press zone, below it they drop and contain
    const cpress = this.t - this.lostAt[p.team] < TC.counterPress + 2.5 * this.eliteT[p.team];   // v219: elite sides counter-press longer
    const zoneOK = cpress || Math.abs(b.x - own) / PITCH_W <= TC.pressZone + (this.hx >= 6 ? 0.22 : 0);
    if (cpress && chaser === p && theyHave && this.t - this.lostAt[p.team] < 0.6) this.shout(p, 'PRESS!', '#ffb070');
    const kclaim = this.t - this.gkClaim[p.team] < 0.7;                                            // the keeper shouted: leave it to him

    /* v482 (JODIO: do not chase from behind): the carrier is past him. He runs diagonally to the place where he can be in front of him again, on the inside, between him and the goal; near enough he closes in from there. */
    if (this.hx >= 41 && theyHave && !p.isGK && !b.owner.isGK && p.cool.stun <= 0 && (chaser === p || dist(p, b.owner) < 9 && this.isBack(p))) {
      const car = b.owner, dg = Math.abs(car.x - own), dp = Math.abs(p.x - own), dC = dist(p, car); if (dg < dp + 0.6 && dC > 1.5 && dC < 24 && dg > 3) {
        const ux = own - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1, sp = Math.max(4.5, len(car.vx, car.vy)), k = clamp(1.2 - dg / 60, 0.45, 0.9), hx9 = car.vx / sp * (1 - k) + ux / ul * k, hy9 = car.vy / sp * (1 - k) + uy / ul * k, hl = len(hx9, hy9) || 1, V = Math.max(6.5, p.sprintMax); let Q = null;
        for (let T = 0.25; T <= 3; T += 0.25) { const x = car.x + hx9 / hl * sp * T, y = car.y + hy9 / hl * sp * T, sd = car.y > PH2 ? -1 : 1, X = x + ux / ul * 1.3, Y = y + (Math.abs(car.y - PH2) > 3 ? sd * 0.9 : 0); if (Math.abs(X - own) < 4) { Q = { X, Y }; break; } if (len(X - p.x, Y - p.y) <= V * T) { Q = { X, Y }; break; } }
        if (!Q) Q = { X: own + (car.x - own) * 0.35, Y: PH2 + (car.y - PH2) * 0.35 }; p.sprinting = true; this.seek(p, clamp(Q.X, 2, PITCH_W - 2), clamp(Q.Y, 2, PITCH_H - 2), true); if (chaser === p && dC < 2 && p.cool.tackle <= 0 && p.cool.decide <= 0) { p.cool.decide = 0.15; if (this.rng() < 0.5 * this.defQ(p)) this.tackle(p, false); } return;
      }
    }
    // beaten one-on-one: the carrier is past him heading for goal, so he calls for cover, a team-mate steps up and he picks up another man
    if (theyHave && chaser === p && !p.isGK && TC.defSmart && p.cool.stun <= 0) {
      const car = b.owner, dC = dist(p, car), sCar = len(car.vx, car.vy);
      if (dC < 7 && sCar > 2 && Math.abs(car.x - own) < Math.abs(p.x - own) - 1.5 && (own - car.x) * car.vx > 0) {
        this._beat = { team: p.team, p, t: this.t }; this._chT = -1; this['_mk' + p.team] = null;
        this.shout(p, 'BEATEN!', '#ff8080');
        const nc = this.chaserFor(p.team); if (nc && nc !== p) this.shout(nc, 'I GOT HIM!', '#9fd0ff');
        this.seek(p, car.x + (own - car.x) * 0.3, car.y, true); return;
      }
    }
    if (!weHave && chaser === p && theyHave && !zoneOK) {
      const car = b.owner, ux = own - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1;
      const gap = this.hx >= 6 ? 3.4 : 6.5; this.seek(p, car.x + ux / ul * gap, car.y + uy / ul * gap, dist(p, car) > (this.hx >= 6 ? 6 : 12));               // contain: stay goal-side, never lunge
      return;
    }
    // v455: one plan for the whole side (hx 24)
    if (org && !p.isGK && !weHave) {
      const ours = !theyHave && b.passTo && b.passTo.p.team === p.team && !b.shot;
      if (ours && b.passTo.p !== p && p.plan) { this.seek(p, p.plan.x, p.plan.y, false); return; }      // our own pass is rolling: everybody keeps his place, only the receiver goes to the ball
      if (this.rbT[p.team] && !ours && this.rbDef(p, chaser)) return;
      if (this.hx >= 44 && !ours && p !== chaser && this.roleDef(p)) return;
      if (!ours && (p !== chaser || !theyHave && b.passTo && b.passTo.p.team !== p.team) && !(kclaim && !theyHave) && this.orgMove(p)) return;
    }
    if (theyHave && p !== chaser && zoneOK && !p.isGK) {
      const nP = Math.min(5, TC.press + (cpress ? 1 : 0));
      const rank = nP >= 2 ? this.pressRank(p.team, chaser).indexOf(p) : -1;
      if (rank >= 0 && rank < (cpress ? nP - 1 : Math.min(nP - 1, this.hx >= 6 && dist(p, b) < 13 ? 2 : 1)) && !p.tr.has('lzy')) {   // one helper at most outside the counter-press: the rest stay on their men (no bunching round the ball)                                                              // swarm: cut the carrier's angles at about 4.5 m
        const car = b.owner, ux = own - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1, ang = [0.9, -0.9, 1.9, -1.9][rank] || 0;
        const cx = ux / ul, cy = uy / ul, rx = cx * Math.cos(ang) - cy * Math.sin(ang), ry = cx * Math.sin(ang) + cy * Math.cos(ang);
        const gp = this.hx >= 6 ? (rank === 0 ? 1.7 : 3.4) : 4.5; this.seek(p, car.x + rx * gp, car.y + ry * gp, true);      // v420: the second man goes right up to him
        if (p.cool.tackle <= 0 && p.cool.decide <= 0) {
          p.cool.decide = 0.2 + this.rng() * 0.1;
          if (dist(p, car) < 1.4 + 0.8 * nrm(p.card.sub.standingTackle) && this.rng() < (this.hx >= 6 ? 0.8 : 0.45) * TC.aggro * (0.35 + 0.9 * this.defQ(p)) * (p.tr.has('stp') ? 1.25 : 1)) this.tackle(p, false);
        }
        return;
      }
    }

    if (!weHave && chaser === p && !(kclaim && !theyHave)) {
      if (!theyHave) {                                   // loose ball: smart players read where it is going
        if (dist(p, b) < 6 && len(b.vx, b.vy) < 8) this.shout(p, 'MINE!', '#ffe14a');
        const lead = clamp(dist(p, b) / 12, 0.1, 0.6) * (0.45 + 0.55 * iq);
        this.seek(p, b.x + b.vx * lead, b.y + b.vy * lead, true);
        return;
      }
      // close the carrier down. Smart defenders come in on the goal side and wait for the touch; weak ones charge at the ball
      const car = b.owner, gx = dir > 0 ? 0 : PITCH_W, dC = dist(p, car);
      let tx = car.x + car.vx * 0.3, ty = car.y + car.vy * 0.3;
      const dq = this.defQ(p);
      if (dC > 3.2) { const ux = gx - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1; tx += ux / ul * 1.3 * dq; ty += uy / ul * 1.3 * dq; }
      else { tx += (car.x - p.x) / (dC || 1) * 1.2; ty += (car.y - p.y) / (dC || 1) * 1.2; }   // engage: step through the ball
      { const cs2 = len(car.vx, car.vy);                                                  // stronger than the carrier: come alongside and lean on him instead of running into his chest
        if (dC < 5 && cs2 > 2 && this.bullyPower(p) > this.bullyPower(car) + 0.08) {
          const nx = -car.vy / cs2, ny = car.vx / cs2, sg = ((p.x - car.x) * nx + (p.y - car.y) * ny) >= 0 ? 1 : -1;
          tx = car.x + car.vx * 0.25 + nx * sg * 0.85; ty = car.y + car.vy * 0.25 + ny * sg * 0.85;
        } }
      // jockey: a defender (not a pressing side) backs off goal-side of the carrier at his pace and waits for a heavy touch instead of diving in
      let jock = TC.defSmart && p.slot >= 1 && p.slot <= F.nDef && !cpress && dC < (this.hx >= 6 ? 3.6 : 5.5) && dC > 1.7 && !this.ctlOf(p) && Math.abs(car.x - own) > 14;
      if (jock && (this.hx >= 6 || (p.fpos || RUT.State.BASE_FORMATION[p.slot]) === 'CB')) {                                 // centre-backs jockey for 2 seconds at most, then go for the tackle
        if (p.jockCar !== car || this.t - (p.jockLast || -9) > 0.6) { p.jockCar = car; p.jockT0 = this.t; }
        p.jockLast = this.t;
        if (this.t - p.jockT0 > (this.hx >= 41 ? 0.12 : this.hx >= 6 ? 0.35 : 0.8)) jock = false;
      }
      if (jock) {
        const ux = own - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1;
        this.seek(p, car.x + car.vx * 0.2 + ux / ul * 1.8, car.y + car.vy * 0.2 + uy / ul * 1.8, dC > 4);
      } else this.seek(p, tx, ty, true);
      if (p.cool.tackle <= 0 && p.cool.decide <= 0) {
        p.cool.decide = (0.13 - 0.06 * dq + this.rng() * 0.06) / this.sharp[p.team];
        const reach = 1.05 + 0.6 * nrm(p.card.sub.standingTackle), dB = dist(p, b), loose = dist(b, car) > 1.25;
        if (dB < reach && this.rng() < ((this.hx >= 6 ? 0.7 : 0.5) + 0.45 * dq + (dB < reach * 0.7 ? 0.15 : 0)) * (p.tr.has('stp') ? 1.2 : 1) * (jock && !loose ? 0.8 : 1)) this.tackle(p, false);
        else if (dC > 1.2 && dC < 3.2 && !(jock && !loose)) {
          // slide: smart players only from the front or side with the ball exposed; weak players dive in from anywhere
          const behind = (p.fx * car.fx + p.fy * car.fy) > 0.5 && ((car.x - p.x) * car.fx + (car.y - p.y) * car.fy) > 0;
          const want = dq > 0.5 ? !behind && this.rng() < (this.hx >= 6 ? 0.2 : 0.09) * dq : this.rng() < 0.05 * (1.2 - dq);
          if (want) { this.face(p, b.x - p.x, b.y - p.y); this.tackle(p, true); }
        }
      }
      return;
    }
    if (theyHave && this.secondFor(p.team) === p) {
      if (dist(p, b) < 14) this.shout(p, 'COVER!', '#9fd0ff');
      const gx = dir > 0 ? 0 : PITCH_W, hc = this.ctls[p.team];
      if (hc && hc.pressHeld) { this.seek(p, b.x + b.vx * 0.3, b.y + b.vy * 0.3, true); return; }   // human calls a team-mate to press
      if (this.smartT[p.team] > 2 && b.owner && dist(p, b) < 10 && ((b.x - (dir > 0 ? 0 : PITCH_W)) * dir) > PITCH_W * 0.5) {   // v192 FC27 Legendary pressing triggers: a fresh first touch, a carrier facing his own goal or a back pass brings the second man in to trap him
        const od = this.teams[b.owner.team].dir, facingBack = b.owner.fx * od < -0.2, fresh = this.t - (b.gotT || -9) < 0.7;
        if (facingBack && fresh) { this.seek(p, b.x + b.vx * 0.35, b.y + b.vy * 0.35, true); return; } }
      // smart: cut the pass to their most dangerous runner; weak: just back off towards goal
      // cover: sit goal-side of the presser (about 7 m off the carrier) so there is a second line, but never double up on the ball
      const danger = iq > 0.35 ? this.players.filter(o => o.team !== p.team && !o.isGK && o !== b.owner).sort((a, c) => Math.abs(a.x - gx) - Math.abs(c.x - gx))[0] : null;
      const ux = gx - b.x, uy = PH2 - b.y, ul = len(ux, uy) || 1;
      let cx = b.x + ux / ul * 7, cy = b.y + uy / ul * 7;
      if (danger) { cx += (danger.x - cx) * 0.3 * iq; cy += (danger.y - cy) * 0.3 * iq; }
      this.seek(p, cx, cy, dist(p, { x: cx, y: cy }) > 8);
      return;
    }

    // recovery run: caught upfield when the ball is lost, sprint back goal-side of the ball through the middle (do not watch it)
    if (theyHave && !p.isGK && p.slot >= 1 && p.slot < F.fwdFrom && p !== chaser && this.t - this.lostAt[p.team] < 6 && (p.x - own) * dir > (b.x - own) * dir + 4) {
      this.seek(p, clamp(b.x - dir * 7, 2, PITCH_W - 2), b.y + (PH2 - b.y) * 0.45, true);
      return;
    }
    // rush zone: any other attacker inside the area in front of goal is rushed by the one defender sent at him
    if (!weHave && !p.isGK && TC.defSmart && p.slot >= 1 && p.slot < F.fwdFrom && p !== chaser && !(kclaim && !theyHave)) {
      const rt = this.rushMap(p.team).m.get(p);
      if (rt && rt !== b.owner) {
        if (b.passTo && b.passTo.p === rt && !b.owner) { this.seek(p, rt.x + (b.x - rt.x) * 0.4, rt.y + (b.y - rt.y) * 0.4, true); return; }   // a pass is coming: get in front of him
        const ux = own - rt.x, uy = PH2 - rt.y, ul = len(ux, uy) || 1;
        this.seek(p, rt.x + ux / ul * 1.6, rt.y + uy / ul * 1.6, true);
        return;
      }
    }
    // League B3 and up: each defender / holding midfielder sticks to one man, stays goal-side and cuts out the pass to him
    if (!weHave && !p.isGK && TC.defSmart && p.slot < F.fwdFrom && !(kclaim && !theyHave)) {
      const mk = this.marks(p.team).get(p);
      // centre-backs step out: a carrier advancing on their patch is closed down while a team-mate covers behind
      if (b.owner && p.card.position === 'CB' && p.slot <= F.nDef) {
        const car = b.owner, dC2 = dist(p, car), depth = (p.x - own) * dir;
        if (dC2 < 26 && (car.x - own) * dir > depth - 1 && (car.x - own) * dir < PITCH_W * 0.75 && this.players.some(o => o.team === p.team && o !== p && !o.isGK && o.slot >= 1 && o.slot <= F.nDef && (o.x - own) * dir < depth - 1.5 && dist(o, p) < 24) && Math.abs(car.y - p.y) < 22) {
          const ux = own - car.x, uy = PH2 - car.y, ul = len(ux, uy) || 1;
          this.seek(p, car.x + ux / ul * 3.2, car.y + uy / ul * 3.2, true);
          return;
        }
      }
      // the holding midfielder drops into the gap when a centre-back steps out to press
      if (b.owner && p.slot > F.nDef && (p.card.position === 'CDM' || p.tr.has('anc'))) {
        const cbs = this.players.filter(o => o.team === p.team && !o.isGK && o.slot >= 1 && o.slot <= F.nDef && o.card.position === 'CB');
        if (cbs.length >= 2) {
          cbs.sort((a, c) => (a.x - own) * dir - (c.x - own) * dir);
          const dp = cbs[0], sh = cbs[cbs.length - 1];
          if ((sh.x - dp.x) * dir > 6 && dist(sh, b.owner) < 22) { this.seek(p, dp.x + dir * 1, dp.y + (sh.y >= dp.y ? 8 : -8), true); return; }
        }
      }
      if (mk) {
        const ux = own - mk.x, uy = PH2 - mk.y, ul = len(ux, uy) || 1, dBM = dist(b, mk), tight = clamp(1 - dBM / 45, 0, 1);
        if (b.passTo && b.passTo.p === mk && !b.owner) {                                                    // a pass is on its way to my man: step into the lane and take it
          const dB = dist(p, b);
          if (dB < 3 && b.z < 2) this.seek(p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, true);
          else this.seek(p, mk.x + (b.x - mk.x) * 0.5, mk.y + (b.y - mk.y) * 0.5, true);
          return;
        }
        const off = 3.8 - 1.8 * tight - (p.slot <= F.nDef ? DEF_UP * (1 - tight) : 0);                      // v91: defenders mark from higher up, level with a far-off attacker instead of two or three metres behind him
        let mx = mk.x + ux / ul * off + (b.x - mk.x) * 0.1, my = mk.y + uy / ul * off + (b.y - mk.y) * 0.1;
        if (this.humSides && this.humSides.includes(p.team) && p.slot <= F.nDef) {   // v224 (JODIO): your AI defenders sit goal side of their striker and don't follow him up the pitch
          const hx = mk.x + ux / ul * 2.2, hy = mk.y + uy / ul * 2.2, cap = PITCH_W * 0.34; mx = hx; my = hy;
          if ((mx - own) * dir > cap) { mx = own + dir * cap; my = mk.y + (PH2 - mk.y) * 0.25; } }
        this.seek(p, mx, my, dist(p, { x: mx, y: my }) > 3);
        return;
      }
    }
    // --- shape --- weaker players re-read the game less often, so they react late
    if (p.cool.think > 0 && p.plan) { this.seek(p, p.plan.x, p.plan.y, p.plan.sprint); return; }
    p.cool.think = (0.08 + 0.55 * (1 - (weHave ? iq : 0.4 * iq + 0.6 * this.defQ(p))) * (0.6 + 0.8 * this.rng())) * this.brainR * this.thinkK[p.team] * (p.slot > F.nDef && p.slot < F.fwdFrom ? 0.6 : 1) + (p.slot % 5) * 0.06;   // reactions are staggered: nobody re-reads the game on the same frame
    const h = this.homeSpot(p, false);
    const roleFac = p.slot <= F.nDef ? 1 : p.slot < F.fwdFrom ? 0.7 : 0.4, isDef = p.slot >= 1 && p.slot <= F.nDef, isFwd = p.slot >= F.fwdFrom;
    const farK = dist(p, b) > 28 && !weHave ? 0.8 : 1;                                                // far from the ball: stay at the post, do not drift after it
    let tx = h.x + (b.x - PW2) * (isDef && !weHave && (b.x - PW2) * dir < 0 ? 0.55 - DEF_HOLD : 0.55) * farK + (weHave ? 7 : -3) * dir + dir * (TC.line + (isDef && !weHave ? DEF_LINE : 0)) * roleFac;
    let ty = h.y + (b.y - PH2) * 0.28;
    if (!weHave && !isDef && TC.backFwd) tx -= dir * TC.backFwd * (isFwd ? 1 : 0.5);              // low block: the attackers drop back to defend as well when the ball is lost
    // the team moves with the ball: when it is in the opponent's half, midfield and attack push up and slide ball-side
    { const k = clamp(((b.x - PW2) * dir) / PW2, 0, 1);
      if (k > 0) {
        if (!isDef) { tx += dir * k * (isFwd ? 12 : 20) + (weHave ? 0 : dir * k * 5); ty += (b.y - PH2) * 0.22 * k; }
        else tx += dir * k * DEF_FOLLOW;                                                                  // v91: defenders push up with the team too
        if (weHave && !isDef && !isFwd && !p.tr.has('anc') && !p.tr.has('hld')) tx += dir * k * 11;
        // wingers and strikers link up: they stay within passing range of the ball-carrying midfield instead of stranding themselves up front
        if (weHave && isFwd && b.owner && !b.owner.isGK && b.owner.team === p.team && !p.tr.has('lzy')) {
          const dB = dist(p, b.owner);
          const dl = 20 - 8 * TC.link;
          if (dB > dl) { const pull = Math.min(0.35 + 0.15 * TC.link, (dB - dl) / 60); tx += (b.owner.x - tx) * pull * 0.6; ty += (b.owner.y - ty) * pull * 0.5; }
        }      // midfield joins the attack: close enough to play one-twos with the forwards
        else if (weHave) tx += dir * k * 8;
      }
    }
    if (!weHave && TC.trap && p.slot < F.fwdFrom) {                                                  // zona mista: the whole line steps up as one
      const lineX = clamp(b.x - dir * 18, 0, PITCH_W), hl = own + dir * (FORMATIONS[TC.formation].pts[1][0] * PITCH_W / 105);
      tx = lineX + (h.x - hl) * TC.squeeze;
    }
    if (weHave) {                                                                                    // style roles in possession
      if (TC.fbSlots.includes(p.slot)) { tx += dir * TC.fbHigh; ty += (PH2 - ty) * TC.fbIn; }
      if (TC.pivot && p.slot === F.nDef + 1 && (b.x - own) * dir < PW2) { tx = own + dir * 21 * PITCH_W / 105; ty = PH2 + (ty - PH2) * 0.3; }
      const cf = isFwd && Math.abs(h.y - PH2) < 0.1 * PITCH_H, wing = isFwd && Math.abs(h.y - PH2) > 0.22 * PITCH_H;
      if (TC.drop9 && cf && (b.x - own) * dir > 20) { tx -= dir * TC.drop9; ty = PH2 + (ty - PH2) * 0.4; }
      if (TC.inside && wing && (b.x - own) * dir > 45) { ty = PH2 + (ty - PH2) * (1 - TC.inside); tx += dir * 6; }
      if (TC.lanes && p.slot > F.nDef) {                                                             // five lanes, at most two players per lane
        const lanes = this.laneMap(p.team); if (lanes.has(p)) ty = ty * 0.45 + lanes.get(p) * 0.55;
      }
    }
    // traits: where each kind of player stands
    { const tr = p.tr, gA = dir > 0 ? PITCH_W : 0, tx0 = tx, ty0 = ty;
      if (!weHave && tr.has('lzy') && !isDef) tx += dir * 9;                                          // stays up for the counter
      if ((!weHave && tr.has('iso') && p.isoT > 5) && !isDef) tx += dir * 6;                          // drifts out of the game
      if (!weHave && tr.has('wrk') && !isDef) tx -= dir * 5;                                          // tracks back
      if (tr.has('anc')) { tx -= dir * 4; ty = PH2 + (ty - PH2) * 0.55; }                             // anchor: deep and central
      if (tr.has('wid')) ty = PH2 + (ty - PH2) * 1.3;
      if (weHave && isFwd && tr.has('drp') && !TC.drop9 && (b.x - own) * dir > 20) { tx -= dir * 12; ty = PH2 + (ty - PH2) * 0.4; }
      // role play: where each role stands
      const adv = (b.x - own) * dir, side = h.y >= PH2 ? 1 : -1;
      if (tr.has('hld') && weHave) tx -= dir * 5;                                                     // holds his position in possession
      if (tr.has('lib')) tx -= dir * (weHave ? 5 : 7);                                                // sweeper: deep behind the line
      if (tr.has('hyb') && weHave && adv > PITCH_W * 0.3) { tx += dir * 14; ty = PH2 + (ty - PH2) * 0.7; }   // defender-midfielder steps into midfield
      if (tr.has('wb')) tx += dir * (weHave ? 6 : 3);                                                 // wing-back: high and wide
      if (tr.has('ifb') && weHave && adv > PITCH_W * 0.3) { tx += dir * 9; ty = PH2 + (ty - PH2) * 0.3; }   // inverted full-back tucks inside
      if (tr.has('hsp') && !isDef) ty = ty * 0.6 + (PH2 + side * 14) * 0.4;                           // half-space
      if (tr.has('tck') && !weHave && !isDef) { ty = PH2 + (ty - PH2) * 0.5; tx -= dir * 6; }         // tucks in to help the midfield
      if (tr.has('prs') && !weHave && isFwd && adv > PITCH_W * 0.4) tx += (b.x - tx) * 0.3;                                // leads the press
      if (tr.has('chn') && !isDef) ty = ty * 0.5 + (PH2 + side * 16) * 0.5;                           // the channel between full-back and centre-back
      if (tr.has('free') && !isDef) { tx = b.x + dir * (weHave ? 8 : -4); ty = b.y + (p.y >= b.y ? 1 : -1) * 12; }   // free role: wherever the ball is
      if (tr.has('sub')) tx += dir * ((parseInt(this.minute(), 10) >= 70) ? 4 : -4);                                  // impact sub: patient, then up the pitch
      if (TRX !== 1 && (tx !== tx0 || ty !== ty0)) { tx = tx0 + (tx - tx0) * TRX; ty = ty0 + (ty - ty0) * TRX; }      // v128: 2x trait/role positioning
    }
    if (tx !== tx) tx = h.x;
    { const gm = this.gameMode(p.team);                                                               // late in the game: protect a lead (drop) or chase a deficit (push up)
      if (gm < 0) tx -= dir * (isDef ? 3 : isFwd ? 4 : 5); else if (gm > 0) tx += dir * (isDef ? 6 : isFwd ? 3 : 5); }
    // depth cap: nobody drifts too far up the pitch (out of possession the line stays near halfway, in possession the back line holds)
    { const cap = weHave ? (isDef ? 0.6 + DEF_PUSH * 0.4 : isFwd ? 1.2 : 0.85) : (isDef ? 0.42 + DEF_PUSH : isFwd ? 0.78 : 0.56 + DEF_PUSH * 0.5), dep = (tx - own) * dir;
      if (dep > cap * PITCH_W) tx = own + dir * cap * PITCH_W; }
    // v362 (JODIO): every outfield man (AI or a team-mate you are not controlling) stays inside the squares his role covers, so a poacher never drops into midfield or defence
    if (!p.isGK && p.slot >= 1 && !p.tr.has('free') && RUT.zoneMap) {
      const zb = this.zoneBand(p);
      if (zb) { const bd = weHave ? zb.att : zb.def, k105 = 105 / PITCH_W; let dep = (tx - own) * dir * k105; const d2 = clamp(dep, bd[0] - 3, bd[1] + 10); if (d2 !== dep) tx = own + dir * d2 / k105; }
    }
    // spacing: team-mates spread out instead of sticking together, pushed apart from anyone within 9 m of where he wants to stand
    { let px = 0, py = 0;
      for (const o of this.players) {
        if (o === p || o.team !== p.team || o.isGK) continue;
        const dx = tx - o.x, dy = ty - o.y, d = len(dx, dy);
        const SP = 13 * (this.tac[p.team].hot > 1 ? HOT_SPREAD : 1) * (1 + 3 * (p.tf || 0));
        if (d < SP) { const k = (SP - d) * 0.55 / (d || 1); px += (d ? dx : (p.slot > o.slot ? 1 : -1)) * k; py += (d ? dy : 0.3) * k; }
      }
      const pl = len(px, py); if (pl > 0) { const f = Math.min(this.tac[p.team].hot > 1 ? 11 : 7, pl) / pl; tx += px * f; ty += py * f; }
      if (!p.isGK && p.slot > 0) ty = PH2 + (ty - PH2) * 1.1; }        // and a little wider across the pitch
    // team shape for every AI side: out of possession the back line holds one line, and the midfield stays within reach of it (compact, no gaps to play through)
    if (!weHave && !p.isGK && F.nDef > 0) {
      const ln = this.backLine(p.team);
      if (ln != null) {
        if (isDef && p.tf) tx += (ln - tx) * Math.min(0.8, 4 * p.tf);                                  // trained defenders hold the line together
        if (!isDef && !isFwd) { const maxD = 0.42 * PITCH_W, dx = (tx - ln) * dir; if (dx > maxD) tx -= dir * (dx - maxD) * (0.4 + 0.3 * iq); }
      }
    }
    // v219 elite block: shift to the ball side, close the gaps, and the back line drops off a carrier with time to pick a pass
    { const EL = this.eliteT[p.team];
      if (EL && !weHave && !p.isGK) {
        if (!isFwd) ty += (b.y - ty) * 0.16 * EL;
        if (theyHave && isDef && b.owner && !b.owner.isGK) { const car = b.owner, fwdFace = car.fx * this.teams[car.team].dir > 0.3, free = this.pressure(car) > 5, nearUs = Math.abs(car.x - own) < PITCH_W * 0.62;
          if (fwdFace && free && nearUs) tx -= dir * 4.5 * EL; }
        if (!isDef && !isFwd) { const ln = this.backLine(p.team); if (ln != null) { const maxD = (0.42 - 0.1 * EL) * PITCH_W, dx = (tx - ln) * dir; if (dx > maxD) tx -= dir * (dx - maxD) * 0.6; } }
      } }
    if (weHave) {
      // runs in behind: a chosen runner times a diagonal run along the offside line into the gap between their centre-backs
      const run = this.runFor(p);
      if (run) {
        p.cool.think = 0.12;
        const ln = this.offsideLine(p.team), allow = ln != null ? ln + dir * (3.2 * (1 - iq) - 0.5 * iq) : run.x;
        const rx = (run.x - allow) * dir > 0 ? allow : run.x;
        p.plan = { x: rx, y: run.y, sprint: true };
        this.seek(p, rx, run.y, true);
        return;
      }
      if (isFwd && (b.x - PW2) * dir > -10) tx += dir * 6 + Math.sin(this.t * 0.7 + p.slot) * 3;
      else if (isFwd && b.owner && b.owner.team === p.team && !b.owner.isGK && !p.tr.has('lzy')) tx -= dir * 7;                  // ball still deep: drop a step to link up with the midfield
      const sp = this.comms(p.team).spots.get(p);                                                     // support triangle around the carrier
      if (sp) { const w = 0.35 + 0.25 * iq + Math.min(0.3, 2.5 * (p.tf || 0)); tx += (sp.x - tx) * w; ty += (sp.y - ty) * w; }
      else if (!isDef && b.owner && !b.owner.isGK) { const q = this.findSpace(p, tx, ty, b.owner); tx = q.x; ty = q.y; }   // everyone else looks for a pocket of space
      if (!isDef && !isFwd && b.owner && b.owner !== p) { const nz = 1 - Math.min(0.8, 4 * (p.tf || 0)); tx += Math.sin(this.t * 0.9 + p.slot * 1.7) * 4 * dir * nz; ty += Math.cos(this.t * 0.7 + p.slot * 2.3) * 5 * nz; }   // midfielders keep moving: they drift into new pockets, never stand still
      // final third: midfielders, wide men and forwards all arrive around the box for the cut-back, the rebound and the cross
      { const k = ((b.x - own) * dir) / PITCH_W;
        if (k > 0.68 && !isDef && b.owner && b.owner.team === p.team && b.owner !== p && !b.owner.isGK) {
          const gA = dir > 0 ? PITCH_W : 0, sn = p.slot % 5, w = (isFwd ? 0.65 : 0.5) * (p.tr.has('lzy') ? 0.6 : 1);
          tx += (gA - dir * (11 + (sn % 3) * 4) - tx) * w; ty += (PH2 + (sn - 2) * 5.5 - ty) * w * (p.tr.has('wid') ? 0.4 : 1);
        } }
      // v192 FC27-style runs for Top 5 sides: the full-back overlaps a wide carrier, the nearest midfielder underlaps into the half-space, the striker bends his run across the centre-back
      if (this.smartT[p.team] > 2 && b.owner && b.owner.team === p.team && b.owner !== p && !b.owner.isGK && ((b.owner.x - own) * dir) > PITCH_W * 0.42) {
        const car = b.owner, side = Math.sign(car.y - PH2) || 1, wideC = Math.abs(car.y - PH2) > PITCH_H * 0.2;
        const mates = this.players.filter(o => o.team === p.team && o !== car && !o.isGK && Math.sign(o.y - PH2) === side);
        const fb = wideC ? mates.filter(o => o.slot <= F.nDef).sort((a, c) => dist(a, car) - dist(c, car))[0] : null;
        const um = mates.filter(o => o.slot > F.nDef && o.slot < F.fwdFrom).sort((a, c) => dist(a, car) - dist(c, car))[0];
        const k3 = ((car.x - own) * dir) / PITCH_W;
        if (p === fb && k3 < 0.75 && ((p.x - car.x) * dir) < 2) { tx += (car.x + dir * 8 - tx) * 0.6; ty += (clamp(car.y + side * 5, 2, PITCH_H - 2) - ty) * 0.6; }
        else if (p === um && wideC && k3 < 0.68) { tx += (car.x + dir * 6 - tx) * 0.45; ty += (PH2 + side * PITCH_H * 0.12 - ty) * 0.45; }
      }
      // v201 Top 5 / UCL structure: the passer runs on for the return, the midfield and attack push up, the nearest midfielder comes short to offer the one-two
      if (this.smartT[p.team] >= 4.5 && !p.isGK && b.owner && b.owner.team === p.team && b.owner !== p && !b.owner.isGK) {
        const car = b.owner, k4 = ((car.x - own) * dir) / PITCH_W;
        if (p._g2 && p._g2.until > this.t) { tx += (p._g2.x - tx) * 0.75; ty += (p._g2.y - ty) * 0.75; }
        else {
          if (k4 > 0.3 && p.slot > F.nDef) tx += dir * (p.slot < F.fwdFrom ? 6 : 3);
          if (p.slot > F.nDef && p.slot < F.fwdFrom && dist(p, car) < 22 && dist(p, car) > 9) {
            const sup = this.players.filter(o => o.team === p.team && o !== car && !o.isGK && o.slot > F.nDef && o.slot < F.fwdFrom).sort((a, c) => dist(a, car) - dist(c, car))[0];
            if (sup === p) { const side = Math.sign(p.y - car.y) || 1, w = 0.5; tx += (car.x - dir * 2 - tx) * w; ty += (clamp(car.y + side * 8, 3, PITCH_H - 3) - ty) * w; }
          }
        }
      }
      // v444 (JODIO): 7v7 plays like 5v5: everybody comes towards the ball and offers a short pass, the last man covers, and the free men keep swapping pockets
      if (this.n7 && !org && b.owner && b.owner.team === p.team && b.owner !== p && !b.owner.isGK && !p.isGK) {
        const car = b.owner; let last = null, rank = 0; const dp = dist(p, car); for (const o of this.players) if (o.team === p.team && !o.isGK && o !== car) { if (!last || (o.x - last.x) * dir < 0) last = o; if (o !== p && dist(o, car) < dp) rank++; }
        if (p !== last) { const sd = Math.sign(p.y - car.y) || (p.slot % 2 ? 1 : -1), w = rank < 2 ? 0.42 : 0.22, R = rank < 2 ? 12 : 19; tx += (car.x + dir * (rank === 0 ? 5 : rank === 1 ? 1 : 11) - tx) * w; ty += (clamp(car.y + sd * R + Math.sin(this.t * 0.8 + p.slot * 2.1) * 3, 3, PITCH_H - 3) - ty) * w; }
      }
      // smart forwards hold the offside line until the pass; weak ones drift offside
      const line = this.offsideLine(p.team);
      if (line != null && (line - b.x) * dir > 0) {
        const allow = line + dir * (3.5 * (1 - iq) - 0.6 * iq);
        if ((tx - allow) * dir > 0) tx = allow;
      }
    } else if (p.slot < F.fwdFrom) {
      // defending: smart players pick up a runner and stay goal-side of him; weak ones watch the ball
      const mark = this.marks(p.team).get(p);
      if (mark) {
        const gx = dir > 0 ? 0 : PITCH_W, w = Math.max(clamp(0.15 + 0.7 * iq * (0.6 + 0.4 * nrm(p.card.sub.defAwareness)), 0, 0.85), 0.9 * TC.manMark);
        tx += (mark.x + (gx - mark.x) * 0.12 - tx) * w; ty += (mark.y + (PH2 - mark.y) * 0.12 - ty) * w;
      }
      const bw = 0.32 * (1 - iq);
      tx += (b.x - tx) * bw; ty += (b.y - ty) * bw;
    }
    // v421: a Top 5 / Champions League side makes the pitch big: with the ball anywhere but on his flank or right in front of goal, the wide man stands near his touchline, ahead of the ball, and is there for the switch
    if (weHave && this.hx >= 7 && this.sharp[p.team] > 1 && b.owner && b.owner.team === p.team && b.owner !== p && !p.isGK && !this.ctlOf(p)) {
      const adv = (b.x - own) * dir / PITCH_W, sd = h.y >= PH2 ? 1 : -1, off = Math.abs(h.y - PH2) / PH2, onSide = (b.y - PH2) * sd > 0.35 * PH2, wing = !isDef && (off > 0.42 || /^[LR][WM]$/.test(p.card.position) && off > 0.25);
      if (wing && adv < 0.74 && !onSide) { const line = this.offsideLine(p.team), x = b.x + dir * (adv < 0.4 ? 16 : 11); ty += (PH2 + sd * (PH2 - 9) - ty) * 0.8; tx += ((line != null && (x - line) * dir > -2 ? line - dir * 2 : x) - tx) * 0.6; }
      else if (wing && adv < 0.74 && dist(p, b.owner) < 12 && Math.abs(b.owner.y - PH2) > 0.5 * PH2) tx += dir * 9;      // ball already on his side: he runs down the line in front of it
      else if (!isDef && !wing && Math.abs(b.y - PH2) < 0.35 * PH2 && dist(p, b.owner) < 10) ty += (p.y >= b.y ? 1 : -1) * 6;      // nobody stands on top of the man with the ball
    }
    // traits that act on the final position (after support triangles and the offside line): overlaps, box arrivals, inverted drifts
    if (weHave) {
      const tr = p.tr, gA = dir > 0 ? PITCH_W : 0;
      { const car = b.owner, pos = p.card.position, fbk = pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB', kA = car ? ((car.x - own) * dir) / PITCH_W : 0;
        if (car && car.team === p.team && car !== p && !car.isGK && !this.ctlOf(p)) {
          const cpos = car.card.position, cWing = cpos === 'LW' || cpos === 'RW' || cpos === 'LM' || cpos === 'RM', out = p.y >= PH2 ? 1 : -1;
          if (fbk && cWing && kA > 0.45 && Math.abs(car.y - p.y) < 24 && (car.x - p.x) * dir > 5) {                       // fullback behind his winger: overlap outside or underlap inside, varied
            const key = Math.floor(this.t / 5);
            if (p._ovT !== key) { p._ovT = key; p._ovM = this.rng() < 0.55 ? 1 : -1; }
            if (p._ovM > 0) { tx = car.x + dir * 9; ty = clamp(car.y + out * 7, 3, PITCH_H - 3); } else { tx = car.x + dir * 6; ty = car.y - out * 9; }
          } else if (!isDef && !isFwd && kA > 0.7 && Math.abs(gA - car.x) < 14 && Math.abs(car.y - PH2) > 13) {              // byline cutback: midfielders arrive at the penalty spot and the edge of the box
            tx = gA - dir * (12 + (p.slot % 3) * 4); ty = PH2 + ((p.slot % 2) ? 5 : -5);
          } else if (isFwd && kA > 0.62 && Math.abs(car.y - PH2) > 14 && Math.abs(h.y - PH2) > 0.2 * PITCH_H && (car.y - PH2) * (h.y - PH2) < 0) {   // ball on the other flank: the far winger attacks the back post
            tx = gA - dir * 7; ty = PH2 + (h.y >= PH2 ? 1 : -1) * 6;
          }
        } }
      if (tr.has('ovl')) tx += dir * 10;                                                              // overlaps
      if (tr.has('inv') && (b.x - own) * dir > PITCH_W * 0.45) ty = PH2 + (ty - PH2) * 0.75;           // drifts in off the touchline
      if (tr.has('late') && !isFwd && !isDef && (b.x - own) * dir > PITCH_W * 0.55) { tx = gA - dir * 16; ty = PH2 + clamp(ty - PH2, -12, 12) * 0.6; }   // arrives at the edge of the box
      if (tr.has('box') && isFwd && (b.x - PW2) * dir > 5) { tx = gA - dir * 10; ty = PH2 + (ty - PH2) * 0.35; }   // lives in the box
      const ln2 = this.offsideLine(p.team);                                                           // ...but never past the offside line
      if (ln2 != null && (ln2 - b.x) * dir > 0 && !isDef) { const allow = ln2 + dir * (3.5 * (1 - iq) - 0.6 * iq); if ((tx - allow) * dir > 0) tx = allow; }
    }
    // defenders hold a line
    if (isDef) { const gap = weHave ? (p.tr.has('ovl') || p.tr.has('wb') || p.tr.has('hyb') ? Math.max(2, TC.restGap - 10) : p.tr.has('hld') ? TC.restGap + 4 : TC.restGap) : 4; tx = dir > 0 ? Math.min(tx, b.x - gap) : Math.max(tx, b.x + gap); }
    // v224 (JODIO): an AI side playing a human pushes its back line up behind the ball; the human's own AI defenders stay back and pick up the strikers in their half
    { const hs = this.humSides;
      if (hs && hs.length && isDef && !this.ctlOf(p)) {
        if (!hs.includes(p.team)) { if (weHave) { const push = Math.min(12, 6 + 0.06 * Math.max(0, (b.x - own) * dir)); tx += dir * push; if ((tx - (b.x - dir * 5)) * dir > 0) tx = b.x - dir * 5; } }
        else if (!weHave) {
          tx -= dir * 5; const dcap = PITCH_W * 0.34; if ((tx - own) * dir > dcap) tx = own + dir * dcap;
          let mk = null, md = 18;
          for (const o of this.players) { if (o.team === p.team || o.isGK || o === b.owner || (o.x - own) * dir > PITCH_W * 0.42) continue;
            const d0 = len(o.x - tx, o.y - ty); if (d0 >= md) continue;
            if (this.players.some(q => q !== p && q.team === p.team && !q.isGK && len(q.x - o.x, q.y - o.y) < 3.5 && len(q.x - o.x, q.y - o.y) < len(p.x - o.x, p.y - o.y))) continue;   // a team-mate already has him
            mk = o; md = d0; }
          if (mk) { tx = mk.x - dir * 1.8; ty = mk.y + (PH2 - mk.y) * 0.15; }      // goal side of the striker, a step inside
        } else tx -= dir * 6;                                                        // in possession they hold back for the counter
      } }
    if (this.hx >= 41 && weHave && this.usr && this.usr[p.team] && p.slot === 1) this.usrRuns(p.team);
    if (org && weHave && b.owner !== p && !b.owner.isGK && !p.isGK && !this.ctlOf(p)) {      // v455: his place in the attack, then room round every team-mate
      const q = this.orgShape(p, tx, ty); if (q) { tx = q.x; ty = q.y; } if (this.hx >= 44) { const z = this.roleSpot(p, tx, ty); if (z) { tx = z.x; ty = z.y; } }
      if (!q || q.k !== 'rest') for (const o of this.players) { if (o === p || o.team !== p.team || o.isGK) continue; const ox = o.plan && o !== b.owner && o.slot < p.slot ? o.plan.x : o.x, oy = o.plan && o !== b.owner && o.slot < p.slot ? o.plan.y : o.y, dx = tx - ox, dy = ty - oy, d = len(dx, dy), S = o === b.owner ? 7.5 : this.hx >= 44 ? this.orgOf(p.team).space : (this._orgP && this._orgP[p.team] || ORG).space; if (d < S) { const k = (S - d) * 0.6 / (d || 1); tx += (d ? dx : dir) * k; ty += (d ? dy : (p.slot % 2 ? 1 : -1)) * k; } }
      const l9 = this.offsideLine(p.team); if (l9 != null && !this.cfg.rush && (l9 - b.x) * dir > 0 && (tx - l9) * dir > -0.4) tx = l9 - dir * 0.4;
    }
    /* v481 (JODIO): your team-mates get free: each looks at the places a few steps around him and takes the one with grass around it and an open line to the ball. 105 to 117 matches each, old -> new: possession +11%, own shots 6.5 -> 7.1, shots against 12.3 -> 10.0 */
    if (this.usr && this.usr[p.team] && b.owner && b.owner.team === p.team && b.owner !== p && !p.isGK && !this.sp && dist(p, b) < 45) {
      const car = b.owner; if (!(p._fsT > this.t && p._fsC === car)) {
        p._fsT = this.t + 0.4 + 0.02 * p.slot; p._fsC = car; let best = null, bv = -1e9; const lnF = this.offsideLine(p.team), px = clamp(tx, 3, PITCH_W - 3), py = clamp(ty, 3, PITCH_H - 3), dp = len(px - p.x, py - p.y) || 1, S0 = Math.min(dp, 5) / dp, qx = p.x + (px - p.x) * S0, qy = p.y + (py - p.y) * S0;
          const val = (X, Y, stay) => { let f = 9, m = 12; for (const o of this.players) { if (o === p || o.dummy) continue; const l = len(o.x + o.vx * 0.5 - X, o.y + o.vy * 0.5 - Y); if (o.team !== p.team) { if (!o.isGK) f = Math.min(f, l); } else if (o !== car) m = Math.min(m, l); } const dc = len(X - car.x, Y - car.y); return Math.min(f, 6.5) - 3 * Math.min(2, this.laneBlocked(car, { x: X, y: Y }, true)) + 0.12 * (X - p.x) * dir - 0.3 * Math.max(0, 8 - m) - 0.25 * len(X - px, Y - py) - (dc < 7 ? 3 : dc > 30 ? 1.5 : 0) + stay; };
          for (const [X, Y, st] of [[qx, qy, 1.2], [p.x, p.y, 0.4], [p.x + dir * 5, p.y, 0], [p.x - dir * 4, p.y, 0], [p.x, p.y + 5, 0], [p.x, p.y - 5, 0], [p.x + dir * 4, p.y + 4, 0], [p.x + dir * 4, p.y - 4, 0], [p.x - dir * 3, p.y + 5, 0], [p.x - dir * 3, p.y - 5, 0]]) {
            const x9 = clamp(X, 3, PITCH_W - 3), y9 = clamp(Y, 3, PITCH_H - 3); if (st !== 1.2 && (lnF != null && (x9 - lnF) * dir > -0.3 && (lnF - b.x) * dir > 0 || isDef && (x9 - px) * dir > 5)) continue; const v = val(x9, y9, st); if (v > bv) { bv = v; best = st === 1.2 ? { o: 0 } : { x: x9, y: y9, o: 1 }; }
          } p._fs = best || { o: 0 };
      }
      if (p._fs.o) { tx = p._fs.x; ty = p._fs.y; }
    }
    if ((tx - own) * dir < 7) tx = own + dir * 7;                                                    // never inside the keeper's six-yard box
    tx = clamp(tx, 2, PITCH_W - 2); ty = clamp(ty, 2, PITCH_H - 2);
    p.plan = { x: tx, y: ty, sprint: len(tx - p.x, ty - p.y) > (this.usr && this.usr[p.team] && weHave ? 4 : !weHave && p.tr.has('rec') ? 5 : 9) };
    this.seek(p, tx, ty, p.plan.sprint);
  };

  /**
   * Off-the-ball runs. While `team` has the ball in the middle or attacking third and the carrier has a moment on it, up to two onside
   * runners (forwards and attacking mids, best brain and pace first) get a target in the channel between their defenders, beyond the line.
   * Smart runners hold the line until the pass is played (see aiThink); weak ones mistime and drift offside.
   */
  P.runFor = function (p) {
    if (p._pm && p._pm.until > this.t) { const ln = this.offsideLine(p.team), d = this.teams[p.team].dir; if (ln == null || (p._pm.x - ln) * d < 0) return p._pm; }
    const team = p.team, key = '_rn' + team, b = this.ball;
    if (!this[key] || this.t - this[key].t > 0.35 || this.t < this[key].t) {
      const dir = this.teams[team].dir, gx = dir > 0 ? PITCH_W : 0, car = b.owner;
      const out = { t: this.t, m: new Map() };
      const TR = this.tac[team], FR = FORMATIONS[TR.formation], quick = TR.counter && this.t - this.wonAt[team] < 4;
      if (car && car.team === team && !car.isGK && (((car.x - 40) * dir > -8) || quick) && (car.x - gx) * dir < -14) {
        let near = 1e9; this.players.forEach(o => { if (o.team !== team) near = Math.min(near, dist(o, car)); });
        if (near > 2.6 || Math.abs(car.y - PH2) > 18) {
          const defs = this.players.filter(o => o.team !== team && !o.isGK);
          const cands = this.players.filter(o => o.team === team && !o.isGK && o !== car && o.slot > FR.nDef && (!TR.runsFwd || o.slot >= FR.fwdFrom || o.tr.has('run')) && o.stamina > 30 && !(o.run && this.t < o.run.until - 1.2))
            .map(o => ({ o, sc: o.iq * 0.8 + nrm(o.card.sub.sprintSpeed) * 0.6 + nrm(o.card.sub.positioning || 60) * 0.5 + (o.slot >= FR.fwdFrom ? 0.5 : 0) + (o.tr.has('run') ? 0.8 : 0) + (o.tr.has('late') ? 0.5 : 0) + (o.slot < FR.fwdFrom ? 0.7 : 0) - (o.tr.has('drp') || o.tr.has('lzy') ? 0.3 : 0) + ((o.card.position === 'ST' || o.card.position === 'CF') ? 1.6 : 0) + this.rng() * 0.4 }))
            .sort((a, c) => c.sc - a.sc).slice(0, TR.runs + 1);
          const line = this.offsideLine(team);
          cands.forEach(({ o }) => {
            if (line != null && (o.x - line) * dir > 2.5) return;                 // already offside: hold
            let by = o.y, bd = -1;
            [o.y - 14, o.y - 7, o.y, o.y + 7, o.y + 14, PH2 - 10, PH2 + 10].forEach(y => {
              y = clamp(y, 6, PITCH_H - 6); let md = 1e9; defs.forEach(d => { md = Math.min(md, Math.abs(d.y - y) * 1.0 + Math.max(0, (d.x - (line != null ? line : o.x)) * dir) * 0.3); });
              if (md > bd) { bd = md; by = y; }
            });
            const depth = 7 + 8 * nrm(o.card.sub.sprintSpeed);
            out.m.set(o, { x: (line != null ? line : o.x) + dir * depth, y: by, until: this.t + 2.4 });
          });
        }
      }
      this[key] = out;
    }
    const r = this[key].m.get(p);
    if (r) p.run = r;
    return r && r.until > this.t ? r : null;
  };

  /** Where the ball will be over the next three seconds (0.1 s steps): the same drag, gravity, bounce and turf friction as the real thing. */
  P.ballPath = function () {
    if (this._bp && this._bp.t === this.t) return this._bp.pts;
    const b = this.ball, pts = [], h = 0.1;
    let x = b.x, y = b.y, z = b.z, vx = b.vx, vy = b.vy, vz = b.vz;
    for (let i = 1; i <= 30; i++) {
      if (z > 0 || vz > 0) {
        const v = Math.sqrt(vx * vx + vy * vy + vz * vz), k = 0.0125 * v;
        vx -= k * vx * h; vy -= k * vy * h; vz -= (9.81 + k * vz) * h; z += vz * h;
        if (z <= 0) { z = 0; if (vz < -0.9) { vz = -vz * 0.7; vx *= 0.93; vy *= 0.93; } else vz = 0; }
      } else { const sp = len(vx, vy), ns = Math.max(0, sp * (1 - 0.6 * h) - 0.8 * h); if (sp > 1e-6) { vx *= ns / sp; vy *= ns / sp; } }
      x += vx * h; y += vy * h; pts.push({ t: i * h, x, y, z });
      if (x < -2 || x > PITCH_W + 2 || y < -2 || y > PITCH_H + 2) break;
    }
    this._bp = { t: this.t, pts }; return pts;
  };
  /** The first point on the ball's path this player can get to in time (sprinting, after a short reaction), or null. */
  /** v166 (JODIO): the man a pass was played to runs for it and never stops until he has it or somebody else does.
   *  He meets the ball at the first point of its path he can reach; if he cannot reach it in time he chases it to where it will stop. */
  P.rcvChase = function (p) {
    const b = this.ball;
    if (b.owner || b.shot || !b.passTo || b.passTo.p !== p || p.isGK || p.cool.fooled > 0 || this.phase !== 'play') return false;
    const sp = len(b.vx, b.vy), dB = dist(p, b);
    if (sp <= 3) { this.seek(p, b.x + b.vx * 0.2, b.y + b.vy * 0.2, true); return true; }
    const q = this.reachPoint(p);
    if (dB < 10 && dB > 3) this.shout(p, 'MINE!', '#ffe14a');
    if (dB < 6 && b.z < 2) this.seek(p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, true);
    else if (q) this.seek(p, q.x, q.y, true);
    else { const path = this.ballPath(), end = path[path.length - 1] || b; this.seek(p, end.x, end.y, true); }
    return true;
  };
  P.reachPoint = function (p) {
    const vmax = Math.max(4, p.sprintMax * 0.92);
    for (const q of this.ballPath()) { if (q.z > 2.1) continue; if (Math.max(0, dist(p, q) - 0.9) / vmax + 0.12 <= q.t) return q; }
    return null;
  };
  /** Per team, who gets to the ball in flight first (and when): {p, t, q} or null. Cached for the tick. */
  P.passRace = function () {
    if (this._pr2 && this._pr2.t === this.t) return this._pr2.r;
    const r = [null, null];
    this.players.forEach(o => {
      if (o.cool.stun > 0) return;
      const q = this.reachPoint(o);
      if (q && (!r[o.team] || q.t < r[o.team].t)) r[o.team] = { p: o, t: q.t, q };
    });
    this._pr2 = { t: this.t, r }; return r;
  };
  /** Defenders and midfielders nearest the ball, closest first, without the main chaser: who swarms in a press. */
  P.pressRank = function (team, chaser) {
    const key = '_pr' + team;
    if (this[key] && this[key].t === this.t && this[key].c === chaser) return this[key].list;
    const b = this.ball;
    const list = this.players.filter(o => o.team === team && !o.isGK && o !== chaser && o.cool.stun <= 0 && !o.tr.has('lzy')).sort((a, c) => (dist(a, b) - (a.tr.has('wrk') ? 4 : 0) - (a.tr.has('prs') ? 6 : 0) - (a.slot > 0 && a.slot < FORMATIONS[this.tac[a.team].formation].fwdFrom && a.slot > FORMATIONS[this.tac[a.team].formation].nDef ? 4 : 0)) - (dist(c, b) - (c.tr.has('wrk') ? 4 : 0) - (c.tr.has('prs') ? 6 : 0) - (c.slot > 0 && c.slot < FORMATIONS[this.tac[c.team].formation].fwdFrom && c.slot > FORMATIONS[this.tac[c.team].formation].nDef ? 4 : 0)));
    this[key] = { t: this.t, c: chaser, list }; return list;
  };
  /** Positional play: the outfield spread over five vertical lanes, so no lane holds more than two players. */
  P.laneMap = function (team) {
    const key = '_ln' + team;
    if (this[key] && this.t - this[key].t < 0.5 && this.t >= this[key].t) return this[key].m;
    const F = FORMATIONS[this.tac[team].formation], m = new Map();
    const ps = this.players.filter(o => o.team === team && !o.isGK && o.slot > F.nDef).sort((a, c) => a.y - c.y);
    ps.forEach((o, i) => m.set(o, PITCH_H * (0.1 + 0.2 * Math.min(4, Math.floor(i * 5 / ps.length)))));
    this[key] = { t: this.t, m }; return m;
  };
  P.tacLS = function (p) { return this.tac[p.team].longShot; };
  /** Total football: now and then two outfield team-mates swap roles. */
  P.rotateRoles = function (team) {
    const ps = this.players.filter(o => o.team === team && !o.isGK && o.slot > 0 && !this.ctlOf(o) && o.cool.stun <= 0 && this.ball.owner !== o);
    if (ps.length < 2) return;
    const a = ps[Math.floor(this.rng() * ps.length)], b2 = ps[Math.floor(this.rng() * ps.length)];
    if (a === b2) return; if (this.hx >= 42 && (this.isBack(a) || this.isBack(b2) || this.isUp(a) || this.isUp(b2))) return;      /* v483: only midfielders swap places, a defender never turns into a striker */
    const t = a.slot; a.slot = b2.slot; b2.slot = t; a.plan = b2.plan = null; a.run = b2.run = null;
  };

  /** x of the offside line that `team`'s attackers face: the second-last opponent, never inside their own half. */
  P.offsideLine = function (team) {
    const key = '_ol' + team;
    if (this[key] && this[key].t === this.t) return this[key].x;
    const dir = this.teams[team].dir, gx = dir > 0 ? PITCH_W : 0;
    const ds = this.players.filter(p => p.team !== team).map(p => Math.abs(gx - p.x)).sort((a, c) => a - c);
    const x = ds.length > 1 ? gx - dir * Math.min(ds[1], PW2) : null;
    this[key] = { t: this.t, x }; return x;
  };
  /** Big-game players (clu) are at their best late on or when the team is not winning. */
  P.bigMoment = function (p) { return p.tr.has('clu') && (this.minute() >= 75 || (this.half === 2 && this.score[p.team] <= this.score[1 - p.team])); };
  /** Inconsistent players (inc) swing between an off spell and a hot one every 30-60 s. */
  /** v469 (JODIO): nobody has the same day twice. About one player in five has a lucky day, one in five an unlucky one; the weaker side gets a little more of the luck. */
  P.luckInit = function () {
    this._luck = 1; const av = [0, 1].map(t => { const L = this.players.filter(p => p.team === t); return L.reduce((a, p) => a + (p.card.rating || 70), 0) / Math.max(1, L.length); });
    this.players.forEach(p => { const up = clamp(0.2 + (av[1 - p.team] - av[p.team]) * 0.025, 0.1, 0.4), r = this.rng(); p.luck = r < up ? 1 : r > 1 - clamp(0.4 - up, 0.08, 0.3) ? -1 : 0; if (p.luck) p.mood = p.luck > 0 ? 1.16 : 0.86;
      if (p.luck && !this.headless && this.ctls[p.team]) this.fx({ type: 'text', x: p.x, y: p.y - 3, text: p.luck > 0 ? '\u25B2 LUCKY DAY' : '\u25BC OFF DAY', color: p.luck > 0 ? '#5fe39a' : '#ff8d98', life: 3 }); });
  };
  P.moodTick = function (p, dt) {
    if (p.tr.has('sub')) {                                                                           // impact sub: 6% slower before 70', 6% quicker after
      const late = (parseInt(this.minute(), 10) >= 70);
      if (late !== p._sl) { p._sl = late; if (!p._sm0) p._sm0 = [p.sprintMax, p.jogMax]; const f = late ? 1.06 : 0.95; p.sprintMax = p._sm0[0] * f; p.jogMax = p._sm0[1] * f; }
    }
    if (!p.tr.has('inc')) return; p.moodT -= dt; if (p.moodT <= 0) { p.moodT = 30 + this.rng() * 30; p.mood = this.rng() < 0.5 ? 0.8 : 1.18; } };

  /* ------------------------------ team talk ------------------------------ */
  /**
   * Team-mates talk: the open man CALLS for the ball (the carrier favours a call and reads it more reliably), a team-mate warns the carrier
   * about a man closing from his blind side (MAN ON!, he plays quicker), the keeper CLAIMS crosses and loose balls (defenders peel off),
   * the nearest man announces the press / cover, and markers hand an attacker over (SWITCH!). Support runs make triangles around the carrier.
   */
  const SHOUT_GAP = { 'MINE!': 6, 'COVER!': 6, 'HERE!': 4 };
  P.shout = function (p, text, color) {
    const k = this.shoutK[p.team];
    if (this.t - this.shoutT[p.team] < 0.8 || this.t - p.sayT < 2.5 || this.t - (k[text] || -9) < (SHOUT_GAP[text] || 2.5)) return;
    this.shoutT[p.team] = this.t; p.sayT = this.t; k[text] = this.t;
    this.fx({ type: 'text', x: p.x, y: p.y - 2.4, text, color: color || '#bfe9ff', life: 0.75 });
  };
  P.claim = function (p, text) { if (p.isGK) this.gkClaim[p.team] = this.t; this.shout(p, text, '#ffe14a'); };
  /** Average x of the team's centre-backs and full-backs (the back line), refreshed a few times a second. */
  P.backLine = function (team) {
    const c = this._bl || (this._bl = [null, null]);
    if (c[team] && this.t - c[team].t < 0.25 && this.t >= c[team].t) return c[team].x;
    let sx = 0, n = 0;
    this.players.forEach(o => { if (o.team === team && !o.isGK && o.slot >= 1 && o.slot <= FORMATIONS[this.tac[team].formation].nDef) { sx += o.x; n++; } });
    c[team] = { t: this.t, x: n ? sx / n : null };
    return c[team].x;
  };
  P.comms = function (team) {
    const c = this.cm[team];
    if (c && this.t - c.t < 0.2 && this.t >= c.t) return c;
    const b = this.ball, car = b.owner, dir = this.teams[team].dir, out = { t: this.t, spots: new Map() };
    this.cm[team] = out;
    if (!car || car.team !== team || car.isGK) return out;
    const mates = this.players.filter(o => o.team === team && o !== car && !o.isGK && o.cool.stun <= 0);
    const opps = this.players.filter(o => o.team !== team);
    let nearOpp = 1e9, near = null;
    opps.forEach(o => { const d = dist(o, car); if (d < nearOpp) { nearOpp = d; near = o; } });
    // calls: an open team-mate with a clear lane shouts for it (the quality of the call is how open he really is)
    let loud = null;
    mates.forEach(o => {
      const d = dist(car, o); if (d < 5 || d > 32) return;
      let open = 1e9; opps.forEach(q => { open = Math.min(open, dist(q, o)); });
      const q = clamp((open - 2) / 7, 0, 1) * (1 - Math.min(1, this.laneBlocked(car, o))) * (0.6 + 0.4 * clamp(o.iq, 0, 1));
      if (q > 0.45) { o.callT = this.t; o.callQ = q; if (!loud || q > loud.callQ) loud = o; }
    });
    if (loud && loud.callQ > 0.8 && (loud.x - car.x) * dir > 0) this.shout(loud, 'HERE!');
    // a man closing from behind / the blind side: the nearest team-mate warns the carrier
    if (near && !near.isGK && nearOpp < 4.5 && ((near.x - car.x) * car.fx + (near.y - car.y) * car.fy) < 0) {
      car.warnT = this.t;
      let w = null, wd = 28; mates.forEach(o => { const d = dist(o, car); if (d < wd) { wd = d; w = o; } });
      if (w) this.shout(w, 'MAN ON!', '#ff9a7a');
    }
    // support triangles: the two nearest team-mates (not the chosen runners) take diagonal spots about 9 m off the carrier; pressed, one is a safe outlet
    const rn = this['_rn' + team], runners = rn && rn.m;
    const sup = mates.filter(o => o.slot > 0 && dist(car, o) < 28 && !(runners && runners.has(o))).sort((a, d) => dist(car, a) - dist(car, d)).slice(0, 2).sort((a, d) => a.y - d.y);
    const pressed = nearOpp < 3.2;
    sup.forEach((o, k) => {
      const side = sup.length > 1 ? (k === 0 ? -1 : 1) : (near && near.y > car.y ? -1 : 1);
      const back = pressed && ((sup.length > 1 && dist(car, o) <= dist(car, sup[1 - k])) || sup.length === 1);
      const sx = back ? car.x - dir * 4 : car.x + dir * 9 * Math.cos(0.8), sy = car.y + side * (back ? 7 : 9 * Math.sin(0.8));
      out.spots.set(o, { x: clamp(sx, 2, PITCH_W - 2), y: clamp(sy, 2, PITCH_H - 2) });
    });
    return out;
  };

  /**
   * Off-the-ball movement into space: around his shape position (tx, ty) the player scores a grid of nearby spots by how far the nearest opponent is,
   * how open the lane from the carrier is, how supportive the distance to the carrier is (about 16 m) and how much further up the pitch it is,
   * and walks to the best one. Smarter players read the space better (a wider, less noisy search); the choice is kept for about half a second.
   */
  P.findSpace = function (p, tx, ty, car) {
    const sp = p.space;
    if (sp && this.t - sp.t < 0.45 && this.t >= sp.t && Math.abs(sp.bx - tx) < 12 && Math.abs(sp.by - ty) < 12) return sp;
    const dir = this.teams[p.team].dir, iq = clamp(p.iq, 0, 1), opps = this.players.filter(o => o.team !== p.team);
    const ln = this.offsideLine(p.team), allow = ln != null && (ln - this.ball.x) * dir > 0 ? ln + dir * (3.5 * (1 - iq) - 0.6 * iq) : null;   // spots past the offside line are no use
    let best = { x: tx, y: ty }, bs = -1e9;
    for (const dx of [-5, 0, 6, 12, 18]) for (const dy of [-22, -14, -7, 0, 7, 14, 22]) {
      let x = clamp(tx + dir * dx, 3, PITCH_W - 3); if (allow != null && (x - allow) * dir > 0) x = allow; const y = clamp(ty + dy, 3, PITCH_H - 3), pt = { x, y };
      let open = 16; opps.forEach(o => { const d = dist(o, pt); if (d < open) open = d; });
      let sc = Math.min(open, 14) * (2.2 + 1.0 * iq) + dx * 0.25 - Math.abs(dist(car, pt) - 18) * 0.08 - Math.hypot(dx, dy) * 0.05 - dist(p, pt) * 0.02 - this.laneBlocked(car, pt) * 3 + this.gauss() * (1 - iq) * 0.9;
      if (sc > bs) { bs = sc; best = pt; }
    }
    return (p.space = { x: best.x, y: best.y, t: this.t, bx: tx, by: ty });
  };

  /** Man-marking for `team` when defending: each defender / midfielder picks up the nearest free attacker, most dangerous first. Markers are sticky and hand over with a call. */
  /**
   * The rush zone: the whole area in front of a side's goal (about a quarter of the pitch deep, most of its width). Every attacker inside it is
   * rushed by one AI defender or midfielder each, nearest pairs first, one man per attacker, the carrier first. Cached a few times a second.
   */
  P.rushMap = function (team) {
    const key = '_rz' + team, c = this[key];
    if (c && this.t - c.t < 0.15 && this.t >= c.t) return c;
    const dir = this.teams[team].dir, own = dir > 0 ? 0 : PITCH_W, TM = this.tac[team], FM = FORMATIONS[TM.formation], b = this.ball;
    const m = new Map(), inv = new Map(), out = { t: this.t, m, inv };
    this[key] = out;
    const R = PITCH_W * 0.24, HW = PITCH_H * 0.4;
    const att = this.players.filter(o => o.team !== team && !o.isGK && Math.abs(o.x - own) < R && Math.abs(o.y - PH2) < HW)
      .sort((a, c2) => (a === b.owner ? -1e9 : Math.abs(a.x - own)) - (c2 === b.owner ? -1e9 : Math.abs(c2.x - own)));
    if (!att.length) return out;
    const defs = this.players.filter(p => p.team === team && !p.isGK && p.slot >= 1 && p.slot < FM.fwdFrom && p.cool.stun <= 0 && !(this._beat && this._beat.p === p && this.t - this._beat.t < 1.8));
    const used = new Set();
    att.forEach(o => {
      let best = null, bd = 45;
      defs.forEach(p => { if (used.has(p)) return; const d = dist(p, o) - (this._rzp && this._rzp[team] && this._rzp[team].get(o) === p ? 3 : 0); if (d < bd) { bd = d; best = p; } });   // keep the man you had
      if (best) { used.add(best); m.set(best, o); inv.set(o, best); }
    });
    this._rzp = this._rzp || [null, null]; this._rzp[team] = inv;
    return out;
  };
  P.marks = function (team) {
    const key = '_mk' + team;
    if (this[key] && this.t - this[key].t < 0.25 && this.t >= this[key].t) return this[key].m;
    const dir = this.teams[team].dir, gx = dir > 0 ? 0 : PITCH_W, b = this.ball;
    const TM = this.tac[team], FM = FORMATIONS[TM.formation];
    const ours = this.players.filter(p => p.team === team && !p.isGK && p.slot < FM.fwdFrom && p.slot !== TM.libero);
    const theirs = this.players.filter(p => p.team !== team && !p.isGK && p !== b.owner).sort((a, c) => Math.abs(a.x - gx) - Math.abs(c.x - gx));
    const m = new Map(), used = new Set(), prev = this['_mkp' + team] || new Map(), inv = new Map();
    const dFor = (p, o) => { const h = TM.manMark ? p : this.homeSpot(p, false); return TM.manMark ? len(o.x - p.x, o.y - p.y) : len(o.x - (h.x + (b.x - PW2) * 0.45), o.y - h.y); };
    theirs.forEach(o => {
      let best = null, bd = TM.manMark ? 70 : 15;
      ours.forEach(p => { if (used.has(p)) return; const d = dFor(p, o); if (d < bd) { bd = d; best = p; } });
      const pm = prev.get(o);
      if (pm && pm !== best && !used.has(pm) && ours.includes(pm)) {       // keep the man you had unless a team-mate is clearly better placed
        const dp = dFor(pm, o);
        if (dp < (best ? bd + 3 : (TM.manMark ? 70 : 15))) best = pm;
      }
      if (best) {
        used.add(best); m.set(best, o); inv.set(o, best);
        if (pm && pm !== best && ours.includes(pm) && dist(best, o) < 14) this.shout(best, 'SWITCH!', '#9fd0ff');
      }
    });
    this['_mkp' + team] = inv;
    this[key] = { t: this.t, m }; return m;
  };

  P.chaserFor = function (team) {
    const key = 'ch' + team;
    if (this._chT === this.t && this[key] !== undefined) return this[key];
    const b = this.ball;
    let best = null, bd = 1e9;
    const bp = { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 };
    const bt = this._beat;
    const own9 = this.teams[team].dir > 0 ? b.x : PITCH_W - b.x, po9 = this.hx >= 27 && !(b.last && b.last.team === team && !b.owner) && own9 < PITCH_W * 0.5 ? this.poacher(team) : null;      // v466: the striker only presses in the other half
    const h41 = this.hx >= 41, dr9 = this.teams[team].dir, on9 = dr9 > 0 ? 0 : PITCH_W, bdp = (b.x - on9) * dr9, pen9 = p => !h41 ? 0 : this.isBack(p) && bdp > PITCH_W * (this.hx >= 42 ? 0.42 : 0.5) ? 60 : this.isUp(p) && bdp < PITCH_W * 0.47 && dist(p, b) > 5 ? 60 : this.isHigh(p) && bdp < PITCH_W * 0.46 && !(b.last && b.last.team === team && !b.owner) && dist(p, b) > 5 ? 28 : 0;
    this.players.forEach(p => { if (p.team !== team || p.isGK || p.cool.stun > 0) return; if (bt && bt.p === p && this.t - bt.t < 1.8) return; const d = pen9(p) + dist(p, bp) + (p === po9 && dist(p, b) > 5 ? 30 : 0) + (b.owner && b.owner.team !== team ? (p.tr.has('lzy') ? 14 : 0) + (p.tr.has('iso') && p.isoT > 5 ? 8 : 0) - (p.tr.has('wrk') ? 3 : 0) - (p.tr.has('stp') ? 1.5 : 0) : 0); if (d < bd) { bd = d; best = p; } });
    if (b.owner && b.owner.team !== team && this.tac[team].defSmart) { const rz = this.rushMap(team).inv.get(b.owner); if (rz) best = rz; }   // a carrier inside the rush zone: his rusher is the one pressing
    // defend one at a time: the man already pressing the carrier keeps the job unless a team-mate is clearly closer
    this.presser = this.presser || [null, null];
    const cur = po9 && this.presser[team] === po9 && best !== po9 || this.presser[team] && pen9(this.presser[team]) ? null : this.presser[team];
    if (!b.owner && cur && cur !== best && cur.cool.stun <= 0 && !cur.isGK && dist(cur, bp) < bd + 3.5) best = cur;   // loose ball: the man already going for it keeps going until someone gets it
    if (b.owner && b.owner.team !== team && cur && cur !== best && cur.cool.stun <= 0 && !cur.isGK && !(bt && bt.p === cur && this.t - bt.t < 1.8) && dist(cur, bp) < bd + 2.2) best = cur;
    this.presser[team] = best;
    if (this._chT !== this.t) { this._chT = this.t; this.ch0 = undefined; this.ch1 = undefined; this.sc0 = undefined; this.sc1 = undefined; }
    this[key] = best; return best;
  };
  P.secondFor = function (team) {
    const key = 'sc' + team;
    if (this[key] !== undefined && this._chT === this.t) return this[key];
    const first = this.chaserFor(team), b = this.ball;
    let best = null, bd = 1e9;
    this.players.forEach(p => { if (p.team !== team || p.isGK || p === first) return; const d = dist(p, b); if (d < bd) { bd = d; best = p; } });
    this[key] = best; return best;
  };

  const DRIVE = 0, OUT_BASE = 0.1;
  // how willing a player is to try his luck from outside the box: 'Long Shots'/'Finesse' types and strikers of the ball do, selfless and box players don't
  P.outsideK = function (p) {
    if (p.outK == null) {
      const tr = p.tr, ls = nrm(p.card.sub.longShots);
      p.outK = clamp(OUT_BASE + 0.45 * (ls - 0.6) + TRX * ((tr.has('lng') ? 0.3 : 0) + (tr.has('gun') ? 0.12 : 0) + (tr.has('fin') ? 0.08 : 0) - (tr.has('sel') ? 0.12 : 0) - (tr.has('box') ? 0.15 : 0)), 0.08, 1);
    }
    return p.outK;
  };

  // a team's outside-the-box attempts stay near 30% of its shots (0.43 outside per inside); traits decide WHO takes them (outsideK)
  P.outsideAllowed = function (p) {
    const q = this.shotQ || (this.shotQ = [[0, 0], [0, 0]]), t = q[p.team];
    return t[1] < (this.humSides && this.humSides.length && !this.humSides.includes(p.team) ? 0.36 : 0.2) * t[0] + 0.3;                                           // v94: from outside the box at most about one shot in five
  };
  /** The danger zone: the box and the edge of it (19 m deep, 23 m either side of the goal's centre). Shots from here count as close-range shots. */
  P.inZone = function (p) { const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0; return this.inBox(p, 1 - p.team) || (Math.abs(p.x - gx) < 17.5 && Math.abs(p.y - PH2) < 21); };
  P.tallyShot = function (p) { const q = this.shotQ || (this.shotQ = [[0, 0], [0, 0]]); q[p.team][this.inZone(p) ? 0 : 1]++; };

  P.carrierThink = function (p, dt) {
    if (this.sp && this.sp.taker === p && !this.ctlOf(p)) { this.setTake(p); return; }
    if (this.plan && this.plan.actor === p && !this.plan.waiting && !this.plan.fin) { p.tx = 0; p.ty = 0; return; }       // v114: the carrier of a drawn play waits a beat for the receiver
    if (!this.plan && this.cfg.plays && this.cfg.plays[p.team] && this.phase === 'play' && !this.sp && !this.ctlOf(p) && this.t >= ((this.planCool || [0, 0])[p.team] || 0)) {      // v114: start a play the team was taught
      let no = 1e9; this.players.forEach(o => { if (o.team !== p.team) { const d = dist(o, p); if (d < no) no = d; } });
      if (this.planPick(p, no)) { p.tx = 0; p.ty = 0; return; }
    }
    if ((p.order === 'goal' || p.order === 'shoot') && this.phase === 'play' && !(this.sp && this.sp.noShoot)) {      // v117: orders "run to goal and shoot" / "shoot on sight"
      const od = this.teams[p.team].dir, ogx = od > 0 ? PITCH_W : 0, odg = len(ogx - p.x, PH2 - p.y);
      if (odg < (p.order === 'goal' ? 34 : 27) * PSC) { this.shoot(p, clamp((this.rng() - 0.5) * 1.2, -1, 1), 0.9, null, { auto: true, assist: 'full' }); return; }
      if (p.order === 'goal') { this.seek(p, ogx - od * 10, PH2, true); return; }
    }
    if (this.hx >= 3 && !this.ctlOf(p) && !p.isGK && !(this.sp && this.sp.taker === p) && this.neuralThink(p, dt)) return;
    const s = p.card.sub, iq = clamp(p.iq, 0, 1);
    const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, ownG = dir > 0 ? 0 : PITCH_W, gm = this.gameMode(p.team);
    const dGoal = len(gx - p.x, PH2 - p.y);
    const TK = this.tac[p.team], FC = FORMATIONS[TK.formation], quickWin = this.t - this.wonAt[p.team] < 4, tr = p.tr;
    const LA = (TK.level || 0) >= 0.6 && !this.ctlOf(p), pos = p.card.position, isWinger = pos === 'LW' || pos === 'RW' || pos === 'LM' || pos === 'RM', isST = pos === 'ST' || pos === 'CF';   // League A sides: wingers run and cross, the ST hunts goals and links up
    const wingAI = !this.ctlOf(p) && isWinger, fwdAI = !this.ctlOf(p) && isST;   // v110: in every league the computer's wingers cross, take defenders on and run the byline; its strikers feed the midfield
    if (tr.has('iso')) { let nm = 1e9; this.players.forEach(o => { if (o.team === p.team && o !== p) nm = Math.min(nm, dist(o, p)); }); p.isoT = nm > 22 ? p.isoT + dt : Math.max(0, p.isoT - dt * 2); }
    let nearOpp = 1e9, opp = null;
    this.players.forEach(o => { if (o.team !== p.team) { const d = dist(o, p); if (d < nearOpp) { nearOpp = d; opp = o; } } });

    // shoot? In range the carrier keeps reading the chance (distance, angle, a clear lane): smart players take good
    // chances quickly and pass up bad ones, weak ones shoot from anywhere and hesitate on good chances.
    const reachD = 20 + 12 * nrm(s.longShots);
    const clear = dGoal < 62 && this.isClear(p);                                  // nobody in front of him but the keeper: run at goal and shoot
    if (p.cool.look <= 0 && p.cool.kick <= 0 && dGoal < (clear ? Math.max(reachD + 6, 36) : reachD + 6)) {
      p.cool.look = (0.09 + 0.12 * (1 - iq) + this.rng() * 0.05) * this.brainR * this.thinkK[p.team] * (this.inBox(p, 1 - p.team) ? 0.5 : 1);
      const angleOk = Math.abs(PH2 - p.y) < dGoal * 0.9, angle = Math.abs(PH2 - p.y) / Math.max(1, dGoal);
      const q = clamp(1 - (dGoal - 6) / (reachD - 6), 0, 1) * clamp(1 - angle * 0.8, 0.2, 1) / (1 + (0.4 + 0.8 * iq) * this.laneBlocked(p, { x: gx, y: PH2 }, true));
      const smartP = clamp(2.5 * q + 0.04, 0, 0.92), weakP = dGoal < 32 ? 0.13 + 0.45 * q : 0;
      let shootP = weakP + (smartP - weakP) * iq;
      if (nearOpp < 2.5) shootP *= q > 0.2 ? 1.5 : 1.15;                     // get it off before the tackle comes in
      if (!this.inZone(p) && !clear) shootP *= this.outsideAllowed(p) ? this.outsideK(p) : 0;                       // from outside the box only shooters try it (about 30% of a team's shots)
      shootP = Math.min(0.97, shootP * (TK.gb > 1 ? 1 + 0.3 * (TK.gb - 1) : 1) * (LA && isST ? 1.35 : 1) * AI_SHOOT * (1 + SH_PSC * (PSC - 1) * (this.inBox(p, 1 - p.team) ? 3 : 1)) * TK.shoot * (tr.has('gun') ? tx2(1.35) : 1) * (tr.has('sel') ? tx2(0.8) : 1) * (tr.has('box') && dGoal < 22 ? tx2(1.2) : 1) * (this.boxKiller(p) ? 1.25 : 1) * (tr.has('inv') && dGoal > 14 && dGoal < 28 && Math.abs(p.y - PH2) < 18 ? tx2(1.5) : 1) * (this.elite85(p) ? 1.3 : 1) * (gm > 0 ? 1.25 : gm < 0 ? 0.8 : 1) * (this.humSides && this.humSides.length && !this.humSides.includes(p.team) ? 1.45 : 1) * (TK.gb > 1 ? 1.5 : 1));   // v297 (JODIO): every AI side shoots more against a real player   // v309: and more still when you keep winning
      if (clear) shootP = dGoal < 16 ? Math.max(shootP, 0.7) : Math.min(shootP, 0.04 + 0.1 * nrm(s.longShots));   // v94: a free run on goal: he keeps running into the box and shoots from close (only the long-shot specialists try it from 20 m+)
      const stThrough = clear && isST && !p.isGK && !this.ctlOf(p);                 // a striker through on goal runs into the box first, then finishes
      if (stThrough) shootP = dGoal > 15 ? 0 : 0.95;
      const inB = (this.inZone(p) || (stThrough && dGoal <= 15)) && !p.isGK;
      if (inB) shootP = Math.max(shootP, 0.55 + 0.35 * q);                          // in the box he shoots: no more passing it around or dribbling in circles
      if ((angleOk || (inB && dGoal < 14) || stThrough) && this.rng() < shootP) {
        const gk = this.players.find(o => o.team !== p.team && o.isGK);
        const side = gk ? (gk.y < PH2 ? 1 : -1) : (this.rng() < 0.5 ? -1 : 1);
        // smart: the far corner away from the keeper; weak: closer to the middle (easy saves)
        const aim = side * (0.3 + 0.65 * iq * (0.85 + 0.15 * this.rng())) + (this.rng() - 0.5) * 0.6 * (1 - iq);
        this.tallyShot(p);
        if (inB) this.shoot(p, 0, 0.8 + this.rng() * 0.2, null, { auto: true, assist: 'full' });      // box finishers use auto aim: a corner away from the keeper, kept on frame
        else this.shoot(p, clamp(aim, -1, 1), 0.75 + this.rng() * 0.25);
        return;
      }
    }
    // long shots: good strikers of the ball let fly from 21-38 m when the lane is clear, with all the power they have, so it rises
    const lsN = tr.has('lng') ? Math.max(nrm(s.longShots), 0.65) : nrm(s.longShots);
    if (p.cool.ls <= 0 && p.cool.kick <= 0 && dGoal > 21 && dGoal < 38) {
      p.cool.ls = 0.4;
      const prs = (this.pressMask & 2) ? (this.pressT[p.team] || 0) : 0;   // v309: no pass on, the balancer lets him have a go from range
      let noOpt = false; if (prs > 0 && !this.ctlOf(p)) { noOpt = !this.players.some(o => o.team === p.team && o !== p && !o.isGK && (o.x - p.x) * this.teams[p.team].dir > -2 && dist(o, p) < 32 && dist(o, p) > 6 && this.laneBlocked(p, o) < 0.5 && this.players.every(q => q.team === p.team || dist(q, o) > 5)); }
      if (noOpt && lsN > 0.4 && nearOpp > 2.0 && nearOpp < 5 && Math.abs(PH2 - p.y) < dGoal * 0.9 && this.laneBlocked(p, { x: gx, y: PH2 }, true) < 1 && this.rng() < 0.01 + 0.05 * prs) {
        const gk0 = this.players.find(o => o.team !== p.team && o.isGK); const side0 = gk0 ? (gk0.y < PH2 ? 1 : -1) : (this.rng() < 0.5 ? -1 : 1);
        this.tallyShot(p); this.shoot(p, clamp(side0 * (0.3 + 0.5 * this.rng()), -1, 1), 1, null, { long: true }); return;
      }
      if (lsN > 0.5 && this.outsideAllowed(p) && this.rng() < 0.1 * this.outsideK(p) / OUT_BASE && nearOpp > 2.2 && Math.abs(PH2 - p.y) < dGoal * 0.8 && this.laneBlocked(p, { x: gx, y: PH2 }, true) < 1 && this.rng() < (0.03 + 0.2 * lsN * lsN) * (this.tacLS ? this.tacLS(p) : 1) * (tr.has('lng') ? 1.8 : 1)) {
        const gk = this.players.find(o => o.team !== p.team && o.isGK);
        const side = gk ? (gk.y < PH2 ? 1 : -1) : (this.rng() < 0.5 ? -1 : 1);
        this.tallyShot(p);
        this.shoot(p, clamp(side * (0.3 + 0.5 * this.rng()), -1, 1), 1, null, { long: true });
        return;
      }
    }
    // v413: first a touch, then a look up. With time on the ball he takes a beat before he plays it; pressed, or in the box, it goes first time
    const hum = this.hx && !this.ctlOf(p) && !p.isGK;
    if (hum && p._got !== this.ball.gotT) { p._got = this.ball.gotT; p._hd = null; p._beat = this.t + (this.hx >= 4 && this.quick ? (this.n7 ? 0.6 : 0.55) : this.hx >= 6 ? 0.78 : 1) / this.sharp[p.team] * (nearOpp < 3 || this.inBox(p, 1 - p.team) ? 0.05 : (0.16 + 0.3 * this.rng() * this.rng() + 0.16 * (1 - iq))); }
    if (p.cool.decide <= 0 && p.cool.kick <= 0 && !(p._hold > this.t) && !(hum && this.t < p._beat && nearOpp > 2.2)) {
      p.cool.decide = ((0.24 - 0.15 * iq) + this.rng() * (0.15 - 0.07 * iq)) * (this.t - p.warnT < 0.7 ? 0.65 : 1) * (p.isoT > 5 ? 1.5 : 1) * this.brainR * this.thinkK[p.team] * (LA ? 0.75 : 1);   // League A moves it quicker   // smart players make decisions faster; a warning speeds him up
      // wing-play: a wide carrier in the final third whips it into the box for the target man and the poacher
      // byline: pull it back low to a team-mate arriving at the penalty spot (the best chance in the game)
      if (!p.isGK && Math.abs(gx - p.x) < 13 && Math.abs(p.y - PH2) > 13 && this.rng() < 0.7) {
        const tgt = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && Math.abs(o.y - PH2) < 13 && Math.abs(gx - o.x) > 7 && Math.abs(gx - o.x) < 26 && Math.abs(gx - o.x) > Math.abs(gx - p.x) + 2 && dist(o, p) > 5)
          .map(o => { let open = 1e9; this.players.forEach(q => { if (q.team !== p.team) open = Math.min(open, dist(q, o)); }); return { o, sc: Math.min(open, 9) - this.laneBlocked(p, o) * 4 }; }).sort((a, c) => c.sc - a.sc)[0];
        if (tgt && tgt.sc > 1.5) { this.pass(p, tgt.o, false, { power: 0.6 }); return; }
      }
      if (!p.isGK && !this.ctlOf(p) && Math.abs(p.y - PH2) > 0.2 * PITCH_H && dGoal > 14 && dGoal < 56 * PSC) {   // v329 (JODIO): a striker in the box gets a cross to head: a wide carrier looks for him first
        const stb = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && (o.slot >= FC.fwdFrom || o.card.position === 'ST' || o.card.position === 'CF') && Math.abs(o.y - PH2) < 15 && Math.abs(gx - o.x) < 20 * PSC && Math.abs(gx - o.x) < dGoal - 3)
          .map(o => { let open = 1e9; this.players.forEach(q => { if (q.team !== p.team) open = Math.min(open, dist(q, o)); }); return { o, sc: Math.min(open, 8) + nrm(o.card.sub.headingAccuracy || 55) * 3 }; }).sort((x, y) => y.sc - x.sc)[0];
        if (stb && this.rng() < 0.45 + 0.4 * nrm(s.crossing || 55)) { this.pass(p, stb.o, false, { power: 0.8, lob: true }); return; }
      }
      const crossK = Math.max(TK.cross, tr.has('crs') ? 0.45 : 0, wingAI ? (this.hx >= 29 ? this.orgOf(p.team).cross : 0.4) : 0);
      const lw = LA && isWinger;   // League A wingers cross from further out and wider
      if (crossK && Math.abs(p.y - PH2) > (wingAI ? 0.14 : lw ? 0.17 : crossK >= 0.4 ? 0.2 : 0.28) * PITCH_H && dGoal > 14 && dGoal < (wingAI ? 66 : lw ? 62 : tr.has('crs') || crossK >= 0.4 ? 60 : 38) && this.rng() < crossK * (crossK >= 0.4 ? 0.75 : 0.4) * (tr.has('crs') ? tx2(1.5) : 1) * (lw ? 1.4 : 1)) {
        const tgt = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && (o.slot >= FC.fwdFrom - (wingAI ? 1 : 0) || tr.has('crs')) && Math.abs(o.y - PH2) < (lw || wingAI ? 24 : tr.has('crs') ? 20 : 16) && Math.abs(gx - o.x) < (wingAI ? Math.max(lw ? 36 : 0, 30 * PSC) : lw ? 36 : tr.has('crs') ? 28 : 22)).sort((a, c) => Math.abs(gx - a.x) - Math.abs(gx - c.x))[0];
        const tgt2 = tgt || (wingAI && dGoal < 48 * PSC ? this.players.filter(o => o.team === p.team && o !== p && !o.isGK && o.slot > FC.nDef && Math.abs(gx - o.x) < 40 * PSC && Math.abs(gx - o.x) < dGoal - 4).sort((a, c) => Math.abs(gx - a.x) - Math.abs(gx - c.x))[0] : null);   // v110: a winger with no striker in the box still swings it to the nearest attacker arriving
        if (tgt2) { this.pass(p, tgt2, false, { power: 0.8, lob: true }); return; }
      }
      // pass? weak players misjudge options (noise) and ignore defenders in the lane; smart ones spot runners in behind
      let best = null, bs = -1e9, braw = -1e9, through = false;
      const EL = this.eliteT[p.team]; let sideLoad = 0;                     // v219: how crowded the carrier's flank is (share of their outfield men within 22 m across)
      if (EL) { let n = 0, m = 0; this.players.forEach(q => { if (q.team !== p.team && !q.isGK) { m++; if (Math.abs(q.y - p.y) < 22) n++; } }); sideLoad = m ? n / m : 0; }
      const laneW = 9 * (0.5 + 0.5 * iq), noise = (1 + 7 * (1 - iq)) * (TK.atk ? 0.5 : 1), range = (32 + 12 * nrm(s.vision)) * TK.range * (tr.has('vis') ? 1.15 : 1) * (tr.has('swi') ? 1.3 : 1) * (tr.has('bpl') && p.slot <= FC.nDef ? 1.2 : 1);
      this.players.forEach(o => {
        if (o.team !== p.team || o === p) return;
        const d = dist(p, o); if (d < 4 || d > range) return;
        let open = 1e9; this.players.forEach(q2 => { if (q2.team !== p.team) open = Math.min(open, dist(q2, o)); });
        const prog = (o.x - p.x) * dir, called = this.t - o.callT < 0.9;
        const runs = ((o.vx * dir) > 3 && o.slot >= FC.fwdFrom - 1) || (o.run && o.run.until > this.t && (o.run.x - o.x) * dir > 4);
        // v296 (JODIO): every AI side passes the ball about and plays fewer long balls, except a direct ball to a striker who is close to the box and open (he then shoots)
        const aiK = !this.ctlOf(p) && !p.isGK, dirBall = aiK && (o.card.position === 'ST' || o.card.position === 'CF' || o.slot >= FC.fwdFrom) && Math.abs(gx - o.x) < 32 && Math.abs(o.y - PH2) < 24 && open > 4.5 && prog > 8;
        const longAdj = aiK ? (dirBall ? 8 : (d > 26 ? -(d - 26) * 0.4 : 0) + (d < 22 && prog > -4 ? 1.5 : 0) + (d < 24 && open > 6 && !this.laneBlocked(p, o) ? 3.5 : 0) + (this.smartT[p.team] >= 4.5 && Math.abs(gx - o.x) < 34 && Math.abs(o.y - PH2) < 26 && open > 4 && prog > 0 ? 5 : 0)) : 0;   // v301: top sides keep working the ball into the box, so they make many chances   // v296: and more simple passes to a free man
        const raw = prog * 0.45 * TK.vert + Math.min(open, 9) * (tr.has('sfe') ? 1.5 : 1.1) - this.laneBlocked(p, o) * laneW * (TK.vert > 1.5 ? 0.6 : 1) * (tr.has('sfe') ? 1.3 : 1) - d * 0.2 * TK.shortW - (o.isGK ? 14 : 0) + (runs ? 4 * iq + (o.run && o.run.until > this.t ? 5 * iq : 0) : 0) + (o.slot >= FC.fwdFrom ? TK.targetMan : 0) + (TK.counter && quickWin ? prog * 0.3 * TK.counter : 0) + (called ? 2.5 + 3.5 * o.callQ : 0)
          + (tr.has('vis') && runs ? 3 : 0) + (tr.has('swi') && d > 24 && Math.abs(o.y - p.y) > 14 ? 4 : 0) + (tr.has('vrt') ? prog * 0.15 : 0) + (tr.has('bpl') && p.slot <= FC.nDef ? prog * 0.1 : 0)
          + (o.tr.has('tgt') && Math.abs(gx - o.x) < 40 ? 3 : 0) + (o.tr.has('run') && prog > 5 ? 1.5 : 0)
          + (this.smartT[p.team] > 2 ? (d > 24 && Math.abs(o.y - p.y) > 20 && open > 8 && prog > -3 ? 2 : 0) + (open > 7 && prog > 6 ? 3 : 0) : 0)
          + (this.smartT[p.team] >= 4.5 ? (p._g1 && p._g1.from === o && this.t - p._g1.t < 3 && prog > 1 && open > 3 ? 6 : 0) + (d < 18 && open > 4 ? 2.5 : 0) - (d > 30 && !(open > 12 && prog > 10) ? 5 : 0) : 0)   // v201 tiki-taka: the one-two back to the runner, short passes to a free man, no hopeful long balls   // v192 FC27 Legendary: switch play to the free side, play into space, never into a marked man
          + (EL ? EL * ((sideLoad > 0.55 && Math.abs(o.y - p.y) > 24 && open > 6 ? 4 : 0) + (Math.abs(o.y - PH2) < 0.16 * PITCH_H && (o.x - ownG) * dir > PITCH_W * 0.6 && open > 4 ? 2.5 : 0)) : 0)   // v219: switch play off a crowded flank; find the man free in the central attacking zone
          + (TK.cross >= 0.3 && Math.abs(o.y - PH2) > 0.22 * PITCH_H && (o.x - ownG) * dir > PITCH_W * 0.45 ? 7 * TK.cross : 0)                                   // v94: a crossing side finds its wide men in the attacking half
          + (LA && (o.card.position === 'ST' || o.card.position === 'CF') && prog > 0 && !p.isGK ? (p.slot <= FC.nDef + 3 ? 5 : 2) : 0)                      // League A: get it to the striker quickly
          - (TK.shortW < 1.5 && !p.isGK ? (d < 12 ? 2.5 : 0) + (prog < -2 ? 3 : 0) : 0)                                 // only short-passing tactics (tiki-taka, positional) keep recycling it
          - (!p.isGK && (p.x - ownG) * dir < PITCH_W * 0.22 && (o.x - ownG) * dir < PITCH_W * 0.25 && Math.abs(o.y - p.y) > 14 ? 7 : 0)               // never pass across your own box
          + gm * prog * 0.12
          + (TK.vert < 1.4 && (p.x - ownG) * dir < PW2 * 1.15 ? ((o.slot > FC.nDef && o.slot < FC.fwdFrom ? 3 : 0) - (p.slot >= 1 && p.slot <= FC.nDef && o.slot >= FC.fwdFrom && d > 25 ? 3 : 0)) : 0)               // build through the midfield: defenders look for the midfielders, not the long ball
          + (fwdAI && dGoal >= 24 && o.slot > FC.nDef && o.slot < FC.fwdFrom ? 5 : 0)                                                               // v110: a striker with his back to goal plays it to the midfield, they build the attack
          + (LA && isST && (o.card.position === 'LW' || o.card.position === 'RW' || o.card.position === 'CAM' || o.card.position === 'LM' || o.card.position === 'RM') ? 4 : 0) + longAdj;   // and the striker lays it off to the wingers / CAM for help
        let pingPen = 0; { const q = this.pp && this.pp[p.team]; if (q && q.n >= 2 && this.t - q.t < 7 && (q.a === o || q.b === o) && (this.quick || this.smartT[p.team] >= 4.5) && !this.ctlOf(p)) pingPen = 9 * (q.n - 1); }   // v335 (JODIO): Rush, Top 5 and Champions League AI make good combinations but stop ping-ponging between two players
        const sc = raw - pingPen + this.gauss() * noise * (called ? 0.55 : 1);                    // the noise changes WHICH option he sees, not how keen he is to pass
        if (sc > bs) { bs = sc; best = o; braw = raw - pingPen; through = runs && open > 4 && prog > 0; }
      });
      const warned = this.t - p.warnT < 0.7, pressured = nearOpp < 2.4 || (warned && nearOpp < 4.5);
      // traits colour the choice: dribblers and fearless players hold on, selfless / playmaking ones release it, poor link-up players keep it
      const drive = dGoal < 42 && nearOpp > 3.5 && !this.inBox(p, 1 - p.team) ? DRIVE : 0;     // a free man near the box carries it in rather than recycling it or trying his luck from range
      const bias = drive + (wingAI && nearOpp > 3 && dGoal > 16 ? 5 : 0) + (wingAI && nearOpp > 2 && nearOpp < 8 && (p.x - ownG) * dir > PITCH_W * 0.45 && dGoal > 20 ? 5 : 0) + (LA && isST && dGoal < 30 ? 6 : 0) + (fwdAI && dGoal >= 28 ? -3 : 0) + (tr.has('dri') ? 3 : 0) + (tr.has('nlk') ? 4 : 0) + (tr.has('gun') ? 2 : 0) - (tr.has('sel') ? 3 : 0) - (tr.has('vis') ? 1.5 : 0), pbias = (tr.has('fea') ? 3 : 0) + (tr.has('dri') ? 1.5 : 0) - (tr.has('sel') ? 1.5 : 0);
      const boxNoPass = this.inBox(p, 1 - p.team) && !p.isGK && dGoal < 20 && !(nearOpp < 1.4 && this.laneBlocked(p, { x: gx, y: PH2 }, true) > 1.2);   // in the box he is there to score
      const stClear = clear && isST && !p.isGK && !this.ctlOf(p);                                // a striker with nobody ahead of him: no pass, he runs at goal
      const wantPass = best && !boxNoPass && !stClear && !(clear && dGoal < 55 && nearOpp > 3) && (pressured ? braw > 2 - 4 * iq - TK.eager * 0.5 + pbias : braw > 8 + this.rng() * 6 - TK.eager + bias);
      if (wantPass) { this.pass(p, best, through); return; }
      // in doubt, kick it out: a defender hemmed in near his own goal clears it long and wide
      if (!p.isGK && p.slot >= 1 && p.slot <= FC.nDef && (p.x - ownG) * dir < PITCH_W * 0.28 && (nearOpp < 2.8 || (warned && nearOpp < 4.5))) {
        const tgt = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && (o.x - p.x) * dir > 22 && Math.abs(o.y - PH2) > 16).sort((a, c) => (c.x - a.x) * dir - Math.abs(c.y - p.y) * 0.1 + Math.abs(a.y - p.y) * 0.1)[0];
        if (tgt) { this.pass(p, tgt, false, { power: 1, lob: true }); return; }
       
      }
    }
    // skill moves: face up a defender and beat him in his planted step (roll head-on, stepover wide, feint close in, knock-and-run into space)
    const sm = (p.card.details && p.card.details.skillMoves) || 2;
    if (opp && sm >= 2 && !p.skill && !this.inBox(p, 1 - p.team) && p.cool.skillcd <= 0 && p.cool.kick <= 0 && p.cool.look <= 0.05 && nearOpp > 1.7 && nearOpp < (wingAI ? 8 : 5.6)) {
      const ovx = opp.x - p.x, ovy = opp.y - p.y, od = len(ovx, ovy) || 1, front = (ovx * dir) / od;       // is he between me and goal?
      const sf = this.skillFactor(p);
      if (front > (wingAI ? 0.05 : 0.35) && this.rng() < (0.05 + 0.2 * sf) * (this.aiEdge(p, opp) ? 1.6 : 1) / (1 + 1.5 * Math.max(0, (p.skChain || 0) - (this.t - (p.skLast || -99)) / 2.5)) * (0.5 + 0.5 * iq) * (sm - 1) / 2.2 * (tr.has('dri') ? 2.2 : 1) * (tr.has('fea') ? 1.3 : 1) * (wingAI ? ((p.x - ownG) * dir > PITCH_W * 0.4 ? 3.5 : 1.8) : 1)) {
        const space = Math.abs(gx - opp.x) > 12 && this.laneBlocked(p, { x: p.x + dir * 12, y: p.y }, true) < 0.5;
        const fast = nrm(s.sprintSpeed) - nrm(opp.card.sub.sprintSpeed) > 0.08;
        const wide = Math.abs(p.y - PH2) > 17;
        const kind = space && fast && this.rng() < 0.55 ? 'knock' : nearOpp < 2.9 ? (this.rng() < 0.5 ? 'roll' : 'feint') : (wide || sm >= 4) && this.rng() < 0.7 ? 'step' : 'feint';
        if (this.skill(p, kind, dir, (PH2 - p.y) * 0.02)) return;
      }
    }
    // dribble toward goal; smart players swerve away from pressure, weak ones run into it
    let wmIn = false;
    if (isWinger && !tr.has('wid') && !tr.has('inv') && (p.x - ownG) * dir > PITCH_W * 0.5 && dGoal < 55) { const key = Math.floor(this.t / 4); if (p._wmT !== key) { p._wmT = key; p._wmI = this.rng() < 0.45; } wmIn = p._wmI; }   // read the fullback: cut inside or go for the byline
    const invK = wmIn && !(TK.cross >= 0.3) ? 1.6 : tr.has('inv') && (p.x - PW2) * dir > -8 ? 1.6 : (tr.has('wid') || (wingAI && dGoal > 30) || (TK.cross >= 0.3 && (isWinger || (TK.fbSlots && TK.fbSlots.indexOf(p.slot) >= 0)) && (p.x - ownG) * dir > PITCH_W * 0.4 && dGoal > 16)) ? 0.15 : 1;      // v94: a crossing side's wide men run the touchline to the byline      // inverted wingers cut inside, wide men stay out
    let tx = gx - p.x, ty = (PH2 - p.y) * 0.6 * invK;
    const L = len(tx, ty) || 1; tx /= L; ty /= L;
    if (opp && nearOpp < 5) {
      const ax = p.x - opp.x, ay = p.y - opp.y, al = len(ax, ay) || 1;
      const w = (5 - nearOpp) / 5 * (0.35 + 0.75 * iq);
      tx += ax / al * w; ty += ay / al * w * 1.3;
    }
    if (p.y < 4) ty += 0.5; if (p.y > PITCH_H - 4) ty -= 0.5;
    if (hum && this.humanDribble(p, tx, ty, nearOpp, opp, dGoal, clear, iq, gx)) return;
    const L2 = len(tx, ty) || 1;
    p.sprinting = (nearOpp > 4 || (clear && isST && !p.isGK)) && (p.stamina > 25 || !this.ctlOf(p));
    const max = p.sprinting ? p.sprintMax : p.jogMax;
    p.tx = tx / L2 * max; p.ty = ty / L2 * max;
  };

  /**
   * v413: dribbling like a person with a pad. He looks at the lanes in front of him (who is there, where they are heading, the touchline),
   * picks one and sticks with it for a moment instead of correcting 60 times a second, and he changes pace: slows down to draw a man in,
   * then bursts into the gap; with nobody near he carries it at a jog, head up, unless there is grass to attack.
   */
  /* ============================ THE BRAIN (v416) ============================
   * With hx 3 the man on the ball is not run by rules. A neural network (js/brain.js, about half a million weights, trained on hundreds of thousands of
   * decisions from matches the game played against itself) looks at everybody on the pitch and predicts what each thing he could do now would lead to:
   * danger created, ground gained, keeping the ball, and so on. He does what he values most. How a club values those things is its personality
   * (cfg.minds), and it shifts during the match as his side learns what works against you. Plain arithmetic only, so both computers in an online match agree.
   */
  const BS = 122, BA = 20, BT = { carry: 0, burst: 1, pass: 2, thru: 3, lob: 4, shoot: 5 };
  P.brainState = function (p, nearOpp) {
    const F = new Float32Array(BS), dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, gx = PITCH_W - own, s = p.card.sub, D = p.card.details || {}, mates = [], foes = []; let k = 0;
    for (const o of this.players) { if (o === p) continue; const dx = (o.x - p.x) * dir, dy = (o.y - p.y) * dir; (o.team === p.team ? mates : foes).push([dx * dx + dy * dy, o, dx, dy]); }
    mates.sort((a, c) => a[0] - c[0] || a[1].slot - c[1].slot); foes.sort((a, c) => a[0] - c[0] || a[1].slot - c[1].slot);
    for (let i = 0; i < 10; i++, k += 5) { const m = mates[i]; if (!m) continue; F[k] = m[2] / 30; F[k + 1] = m[3] / 30; F[k + 2] = m[1].vx * dir / 8; F[k + 3] = m[1].vy * dir / 8; F[k + 4] = m[1].isGK ? -1 : m[1].slot / 10; }
    for (let i = 0; i < 11; i++, k += 4) { const m = foes[i]; if (!m) { F[k] = 3; continue; } F[k] = m[2] / 30; F[k + 1] = m[3] / 30; F[k + 2] = m[1].vx * dir / 8; F[k + 3] = m[1].vy * dir / 8; }
    const dG = len(gx - p.x, PH2 - p.y), ln = this.offsideLine(p.team), ps = p.card.position;
    const self = [(p.x - own) * dir / PITCH_W * 2 - 1, (p.y - PH2) * dir / PH2, p.vx * dir / 8, p.vy * dir / 8, p.fx * dir, p.fy * dir, dG / 60, Math.abs(p.y - PH2) / Math.max(4, dG), Math.min(nearOpp, 12) / 12, Math.min(3, this.t - (this.ball.gotT || 0)) / 3,
      nrm(s.shortPassing), nrm(s.vision), nrm(s.dribbling), nrm(s.sprintSpeed), nrm(s.finishing), nrm(s.longShots), nrm(s.composure), nrm(s.strength), (D.skillMoves || 2) / 5,
      p.slot <= FORMATIONS[this.tac[p.team].formation].nDef ? 1 : 0, /^(CDM|CM|CAM)$/.test(ps) ? 1 : 0, /^[LR][WM]$/.test(ps) ? 1 : 0, /^(ST|CF)$/.test(ps) ? 1 : 0, clamp(this.score[p.team] - this.score[1 - p.team], -3, 3) / 3, Math.min(1.2, this.t / (2 * this.halfSeconds)), ln == null ? 0 : (ln - p.x) * dir / 40, clamp(p.iq, 0, 1), PSC];
    for (let i = 0; i < self.length; i++) F[k + i] = self[i];
    return F;
  };
  /** Everything he could do right now, each with what he can see about it. */
  P.brainOptions = function (p, nearOpp) {
    const out = [], dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, gx = PITCH_W - own, foes = this.players.filter(o => o.team !== p.team), ln = this.offsideLine(p.team), FC = FORMATIONS[this.tac[p.team].formation], dG = len(gx - p.x, PH2 - p.y), want = Math.atan2(PH2 - p.y, gx - p.x);
    const lane = (x, y, skip) => { const dx = x - p.x, dy = y - p.y, L = len(dx, dy) || 1; let c = 6; for (const o of foes) { if (skip && o.isGK) continue; const u = clamp(((o.x - p.x) * dx + (o.y - p.y) * dy) / (L * L), 0.06, 1); c = Math.min(c, len(o.x + o.vx * u * L / 22 - p.x - dx * u, o.y + o.vy * u * L / 22 - p.y - dy * u) / (0.5 + 0.5 * u)); } return c / 6; };
    const open = (x, y) => { let c = 10; for (const o of foes) c = Math.min(c, len(o.x + o.vx * 0.5 - x, o.y + o.vy * 0.5 - y)); return c / 10; };
    const add = (type, x, y, d) => { const f = new Float32Array(BA), dx = (x - p.x) * dir, dy = (y - p.y) * dir, L = len(dx, dy) || 1; f[type] = 1; f[6] = (x - own) * dir / PITCH_W * 2 - 1; f[7] = (y - PH2) * dir / PH2; f[8] = dx / 30; f[9] = dy / 30; f[10] = L / 40; f[13] = dx / L; f[14] = dy / L; f[15] = len(gx - x, PH2 - y) / 60; const q = Object.assign({ type, x, y, f }, d); out.push(q); return q; };
    for (let i = 0; i < 9; i++) {                                                 // carry it: nine directions round the line to goal, at a jog or flat out
      const a = want + (i - 4) * 0.62, cx = Math.cos(a), cy = Math.sin(a), ex = p.x + cx * 7, ey = p.y + cy * 7; if (ey < 1 || ey > PITCH_H - 1 || ex < 1 || ex > PITCH_W - 1) continue;
      let free = 14; for (const o of foes) { const rx = o.x + o.vx * 0.45 - p.x, ry = o.y + o.vy * 0.45 - p.y, al = rx * cx + ry * cy; if (al < -1 || al > 14) continue; if (Math.abs(rx * cy - ry * cx) < 1.5 + al * 0.13) free = Math.min(free, Math.max(0, al)); }
      for (let b = 0; b < 2; b++) { const q = add(b, ex, ey, { a, free }); q.f[11] = open(ex, ey); q.f[12] = free / 14; }
    }
    if (p.cool.kick <= 0 && !(p._hold > this.t)) {
      for (const o of this.players) {
        if (o.team !== p.team || o === p) continue; const d = dist(p, o); if (d < 4 || d > 58) continue; const ahead = (o.x - p.x) * dir; if (ln != null && (o.x - ln) * dir > 0.4 && ahead > 0) continue;
        const op = open(o.x, o.y), lc = lane(o.x, o.y), fw = o.vx * dir / 8, fd = o.slot >= FC.fwdFrom ? 1 : 0, put = q => { q.f[16] = fw; q.f[17] = fd; q.f[18] = o.isGK ? 1 : 0; q.f[19] = nrm(o.card.sub.sprintSpeed); q.o = o; };
        if (d < 36) { const q = add(2, o.x, o.y); q.f[11] = op; q.f[12] = lc; put(q); }
        if (!o.isGK && ahead > -4 && d < 40 && (fw > 0.2 || fd)) { const x = clamp(o.x + dir * 7, 1, PITCH_W - 1), q = add(3, x, o.y); q.f[11] = open(x, o.y); q.f[12] = lane(x, o.y); put(q); }
        if (!o.isGK && d > 15) { const q = add(4, o.x, o.y); q.f[11] = op; q.f[12] = lc; put(q); }
      }
      if (dG < 36 && !(this.sp && this.sp.noShoot)) { const q = add(5, gx, PH2); q.f[11] = clamp(1 - Math.abs(p.y - PH2) / Math.max(4, dG), 0, 1); q.f[12] = lane(gx, PH2, true); q.f[16] = this.laneBlocked(p, { x: gx, y: PH2 }, true) / 3; q.f[17] = nrm(p.card.sub.finishing); q.f[18] = nrm(p.card.sub.longShots); q.f[19] = Math.min(nearOpp, 6) / 6; }
    }
    return out;
  };
  /** A sensible guess, used only to make training matches: mostly reasonable choices with plenty of odd ones mixed in. */
  P.brainGuess = function (q, dG) { const f = q.f; return q.type < 2 ? f[8] * 5 + f[12] * 2.2 + (q.type ? (f[12] > 0.6 ? 0.6 : -0.7) : 0) - 1.2 : q.type === 5 ? 6.2 - dG / 5 + f[11] * 1.4 - f[16] * 1.5 : f[8] * 1.7 + f[11] * 1.9 + f[12] * 2.4 - f[10] * 0.8 - 2 - (q.type === 4 ? 0.9 : 0) - f[18] * 1.2; };
  /** v421 (hx 7): what a Top 5 or Champions League side adds to the network's own reading of the pitch: get the ball out of a crowded middle to the free man on the wing, switch sides, let wingers run at
   *  their man, look for the cut-back or the cross, and shoot from good positions instead of from far out. Same unit as the network's values: about 0.01 is a small nudge, 0.05 a clear preference. */
  const WX = [0.1, 0.06, 3, 0.2, 0.02, 0.03, 4, 0.02, 0.6, 0.03, 0.02, 1], oWide = q => /^[LR][WM]$/.test(q.o.card.position);
  P.wideSense = function (p, dG, nearOpp) {
    const dir = this.teams[p.team].dir, yN = Math.abs(p.y - PH2) / PH2, W = /^[LR][WM]$/.test(p.card.position), S = Math.sign(p.y - PH2) || 1, held = this.t - (this.ball.gotT || 0), k = this.sharp[p.team] - 0.5, X = this._wx || WX, C = X[11] || 0; let crowd = 0;
    for (const o of this.players) if (o.team !== p.team && !o.isGK && (o.x - p.x) * dir > -4 && (o.x - p.x) * dir < 14 && Math.abs(o.y - p.y) < 11) crowd++;
    const mid = yN < 0.42, last = dG < 40, jam = mid ? Math.min(1, crowd / 3) : 0;
    return q => { const f = q.f; let v = 0;
      if (q.type < 2) {
        const fwd = f[13], out = f[14] * dir * S;      // forward, and towards his own touchline
        if (q.free < 5 && fwd > 0.3) v -= W && !mid ? 0 : 0.012 + 0.016 * jam;
        if (mid && !last) v += (out > 0.4 ? 0.008 : -0.006) * jam * X[3];
        if (Math.abs(f[7]) > 0.9) v -= 0.02;
        if (!W) v -= Math.min(0.06, Math.max(0, held - X[8]) * 0.03);
        if (W && !mid) { if (fwd > 0.5) v += q.type ? 0.014 : 0.008; if (last && out < -0.2 && fwd > 0) v += 0.018; }
        if (last && dG < 34 && dG > 13 && f[15] * 60 < dG - 2 && q.free > 4) v += X[9];
      } else if (q.type === 5) {
        const wf = (p.card.details && p.card.details.weakFoot) || 3, fk = this.strikeFoot(p, (dir > 0 ? PITCH_W : 0) - p.x, PH2 - p.y), ang = f[11], clear = f[12], sk = dG < 19 ? f[17] : f[18];
        v += dG < 14 ? 0.1 : dG < 19 ? 0.075 : dG < 24 ? X[10] * (0.4 + sk) : dG < 28 ? -0.03 + 0.04 * sk * clear : -0.1 + 0.05 * sk * clear;
        v += 0.04 * (clear - 0.45) - 0.05 * Math.max(0, f[16] - 0.3) - 0.06 * Math.max(0, 0.35 - ang); if (fk.weak) v -= 0.006 * (5 - wf); if (this.kx[p.team] && dG < 25) v += KX_V * (0.5 + clear); /* v478: he takes his chances sooner */
      } else {
        const o = q.o, op = f[11], ln = f[12], ty = Math.abs(f[7]), oW = /^[LR][WM]$/.test(o.card.position) || /^[LR]W?B$/.test(o.card.position) && f[8] > 0, wide = ty > 0.5, far = wide && (o.y - PH2) * S < 0 && !mid || wide && f[10] * 40 > 22, box = f[15] * 60 < 20 && ty < 0.36;
        if (f[18]) return -0.01;
        if (op < 0.22 && !box) v -= 0.022; { const L = f[10] * 40; if (q.type !== 4) v -= 0.1 * Math.max(0, 0.42 + 0.012 * Math.max(0, L - 14) - ln) + 0.0012 * Math.max(0, L - 20); else if (op > 0.45 && L > 22) v += 0.008; if (L < 17 && op > 0.35 && ln > 0.5) v += X[7]; } if (ty > 0.9) v -= 0.012;
        if (wide && op > 0.38 && (q.type === 4 || ln > 0.4) && (mid || far || f[8] > 0.2)) { v += X[0] * ((mid ? 0.012 : 0) + 0.018 * Math.min(1, op) + 0.03 * jam + (oW ? 0.01 : 0)) * (last ? 0.6 : 1); if (far) v += 0.01 * X[0]; if (q.type === 4) v += f[10] * 40 > 24 ? 0.018 : -0.03; }
        else if (q.type === 4 && !(box && !mid)) v -= 0.02;
        if (mid && ty < 0.35 && f[8] < 0.25 && crowd > 1) v -= 0.012;
        if (q.type === 3 && oW && op > 0.4 && ln > 0.35) v += 0.016;
        if (box && !mid && last && Math.abs(o.x - p.x) < 26) v += q.type === 4 ? (dG < 34 ? 0.075 + 0.04 * op : 0.03) : ln > 0.28 ? 0.085 + 0.05 * op : 0;      // the cut-back or the cross
      }
      if (q.type !== 5) v += (q.type < 2 ? X[5] * (W && !mid ? 1.6 : 1) : X[1]) * clamp(f[8], -0.6, 0.8) * (f[11] > 0.25 ? 1 : 0.3) + (q.type > 1 && f[11] > 0.4 && (q.type === 4 || f[12] > 0.42) ? X[4] * (oWide(q) ? 1.5 : 1) : 0);      // forwards when it is on
      if (!mid && last) v += X[2] * 0.02 * clamp((yN - Math.abs(f[7])) * 2, -0.5, 1);      // from the wing the way is towards goal
      if (C) {      // v422, the coach: 922 decisions were stopped and every option played out for 6 seconds. What paid: running into space and the through ball. What did not: going back without need, long balls sideways, dribbling into a tackle.
        const fwd = f[13], calm = nearOpp > 2.6;
        if (q.type === 0 || q.type === 1) { if (!calm && !W && q.free < 6) v -= 0.018 * C; else if (fwd > 0.5 && q.free > 7) v += (q.type ? 0.016 : 0.004) * C; }
        else if (q.type !== 5) {
          if (fwd < -0.25 && calm) v -= (0.014 - 0.02 * fwd + 0.008 * f[10] * 2) * C;      // nobody near: do not pass back
          if (q.type === 3 && f[11] > 0.25 && f[12] > 0.3) v += (0.016 + 0.012 * Math.max(0, fwd)) * C;      // play him through
          if (q.type === 4 && fwd < 0.3 && f[15] * 60 > 24) v -= 0.012 * C;
        }
      }
      return v * k; };
  };
  P.neuralThink = function (p, dt) {
    const B = RUT.Brain, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, dG = len(gx - p.x, PH2 - p.y), iq = clamp(p.iq, 0, 1); let nearOpp = 1e9, opp = null;
    for (const o of this.players) if (o.team !== p.team) { const d = dist(o, p); if (d < nearOpp) { nearOpp = d; opp = o; } }
    if (p._got !== this.ball.gotT) { p._got = this.ball.gotT; p._nd = null; p._beat = this.t + (this.hx >= 4 && this.quick ? (this.n7 ? 0.6 : 0.55) : this.hx >= 6 ? 0.78 : 1) / this.sharp[p.team] * (nearOpp < 3 || this.inBox(p, 1 - p.team) ? 0.04 : 0.12 + 0.26 * this.rng() * this.rng() + 0.14 * (1 - iq)); }
    if (p._pl && p._pl.got !== this.ball.gotT) p._pl = null;
    if (p._pl) {
      if (this.t < p._pl.at) { p.tx *= 0.985; p.ty *= 0.985; return true; }
      const q = p._pl.q; p._pl = null;
      if (this.hx >= 7 && (q.type === 2 || q.type === 3) && p._again !== this.ball.gotT && this.laneBlocked(p, q.o, true) >= 1) { p._again = this.ball.gotT; p._nd = null; return true; }      // v421: somebody stepped into the lane while he swung: he checks and looks again (once)
      if (q.type === 5) {
        const gk = this.players.find(o => o.team !== p.team && o.isGK), side = gk ? (gk.y < PH2 ? 1 : -1) : (this.rng() < 0.5 ? -1 : 1), d2 = len(gx - p.x, PH2 - p.y); this.tallyShot(p);
        if (this.inZone(p)) this.shoot(p, 0, 0.8 + this.rng() * 0.2, null, { auto: true, assist: 'full' }); else this.shoot(p, clamp(side * (0.35 + 0.55 * iq), -1, 1), d2 > 21 ? 1 : 0.8 + this.rng() * 0.2, null, d2 > 21 ? { long: true } : undefined);
      } else this.pass(p, q.o, q.type === 3, q.type === 4 ? { power: clamp(q.f[10] * 1.1, 0.35, 1), lob: true } : undefined);
      return true;
    }
    let q = p._nd; const danger = q && !q.tight && nearOpp < 2.1;
    if ((!q || this.t >= q.until || danger) && !p.skill) {
      const S = this.brainState(p, nearOpp), opts = this.brainOptions(p, nearOpp), mind = this.minds[p.team], L = this.brainLog; let best = null, bv = -1e9;
      const wait = this.t < p._beat && nearOpp > 2.2; if (!opts.length) return false;
      if (L && L.explore[p.team]) { const T = L.noise; for (const o of opts) { if (wait && o.type > 1) continue; const v = this.brainGuess(o, dG) + T * (this.gauss() + (this.rng() < 0.06 ? 3 * this.rng() : 0)); if (v > bv) { bv = v; best = o; } } }
      else {
        const V = B.values(S, opts), w = mind.w, nw = w.length, ad = mind.adapt, zone = dG < 26 ? 2 : dG < PITCH_W * 0.55 ? 1 : 0, tau = (this.hx >= 8 ? 0.007 + 0.035 * (1 - iq) : 0.012 + 0.05 * (1 - iq)) / this.sharp[p.team] * (L && L.eps ? L.eps : 1), WS = this.hx >= 7 && this.sharp[p.team] > 1 ? this.wideSense(p, dG, nearOpp) : null, TS = this.hx >= 44 && (this.n7 || this.cfg.rush) ? this.tcSense(p) : null;
        for (let i = 0; i < opts.length; i++) { const o = opts[i]; if (wait && o.type > 1) continue; let v = ad[zone * 6 + o.type]; for (let k = 0; k < nw; k++) v += w[k] * V[i * nw + k]; if (WS) v += WS(o); if (TS) v += TS(o); if (q && o.type < 2 && q.a != null) v += 0.006 * Math.cos(o.a - q.a); o.v = v; v += tau * (this.rng() + this.rng() + this.rng() - 1.5); if (v > bv) { bv = v; best = o; } }
        if (best) mind.trace.push({ t: this.t, i: zone * 6 + best.type, x: p.x, v: best.v }); if (mind.trace.length > 40) mind.trace.shift();
      }
      if (!best) { p.tx *= 0.9; p.ty *= 0.9; return true; }
      if (L) L.rows.push({ k: this.tk - 1, t: this.t, team: p.team, S, A: best.f, type: best.type });
      p._nd = q = best; q.tight = nearOpp < 2.1;
      if (q.type > 1) { p._nd = null; p._pl = { q, at: this.t + (this.hx >= 4 && this.quick ? 0.75 : 1) / (0.5 + 0.5 * this.sharp[p.team]) * (q.type === 5 ? (this.hx >= 41 ? 0.12 : this.hx >= 21 ? (dG > 22 ? 0.36 : 0.28) : this.hx >= 4 ? 0.2 : 0.15) : q.type === 4 ? (this.hx >= 21 ? 0.28 : this.hx >= 7 ? 0.24 : 0.17) : this.hx >= 7 ? 0.15 : 0.1) * (nearOpp < 2 ? 0.5 : 1), t0: this.t, got: this.ball.gotT }; return true; }
      q.until = this.t + (this.hx >= 4 && this.quick ? 0.65 : this.hx >= 6 ? 0.84 : 1) / this.sharp[p.team] * (q.type ? 0.26 : 0.3) + 0.2 * this.rng() * (nearOpp < 3 ? 0.4 : 1);
      // a man in front of him and the feet for it: beat him with a move instead of running at him
      const wm = this.hx >= 7 && this.sharp[p.team] > 1 && /^[LR][WM]$/.test(p.card.position) && Math.abs(p.y - PH2) > 0.3 * PH2 ? (this._wx || WX)[6] || 4 : 1, sm = (p.card.details && p.card.details.skillMoves) || 2, ox = opp ? opp.x - p.x : 0, oy = opp ? opp.y - p.y : 0;
      if (opp && sm >= 2 && p.cool.skillcd <= 0 && nearOpp > 1.3 && nearOpp < (wm > 1 ? 7 : 5.5) && !this.inBox(p, 1 - p.team) && (ox * Math.cos(q.a) + oy * Math.sin(q.a)) / nearOpp > -0.1 && this.rng() < (0.16 + 0.95 * this.skillFactor(p)) * (sm - 1) / 3 * mind.flair * wm) {
        const kind = q.free > 8 && nrm(p.card.sub.sprintSpeed) - nrm(opp.card.sub.sprintSpeed) > 0.08 && this.rng() < 0.4 ? 'knock' : p.cool.sigcd <= 0 && this.rng() < 0.45 ? 'sig' : nearOpp < 2.8 ? (this.rng() < 0.5 ? 'roll' : 'feint') : 'step'; if (this.skill(p, kind, Math.cos(q.a), Math.sin(q.a))) return true; }
    }
    if (!q || q.a == null) return true;
    p.sprinting = q.type === 1 && nearOpp > 1.3; const close = opp && nearOpp < 6 && ((opp.x - p.x) * Math.cos(q.a) + (opp.y - p.y) * Math.sin(q.a)) > 0, max = p.sprinting ? p.sprintMax : p.jogMax * (close ? 0.7 : 1);
    p.tx = Math.cos(q.a) * max; p.ty = Math.sin(q.a) * max; return true;
  };
  /** The part that changes while he plays: compare what he expected with what happened eight seconds on, and trust that kind of choice a little more or less. */
  P.brainLearn = function () {
    for (let ti = 0; ti < 2; ti++) { const M = this.minds[ti], T = M.trace, dir = this.teams[ti].dir; while (T.length && this.t - T[0].t > 6) { const e = T.shift(), o = this.ball.owner, kept = o ? (o.team === ti ? 1 : -1) : 0, gain = clamp((this.ball.x - e.x) * dir / 40, -1, 1), sc = this.score[ti] - this.score[1 - ti] - (e.sc || 0); void sc;
      const got = kept * 0.5 + (kept > 0 ? 0.5 * gain : 0.25 * gain); M.avg += (got - M.avg) * 0.02; M.adapt[e.i] = clamp(M.adapt[e.i] * 0.998 + 0.0016 * (got - M.avg), -0.035, 0.035); } }
  };

  P.humanDribble = function (p, tx, ty, nearOpp, opp, dGoal, clear, iq, gx) {
    const L = len(tx, ty) || 1, want = Math.atan2(ty / L, tx / L), dir = this.teams[p.team].dir, h = p._hd;
    const danger = nearOpp < 2.2 && h && !h.tight;                                                    // someone has arrived: think again now
    if (!h || this.t >= h.until || danger) {
      let best = -1e9, ba = want, bfree = 0;
      for (let i = -5; i <= 5; i++) {
        const a = want + i * 0.29, cx = Math.cos(a), cy = Math.sin(a); let free = 14;
        for (const o of this.players) {
          if (o.team === p.team) continue; const rx = o.x + o.vx * 0.45 - p.x, ry = o.y + o.vy * 0.45 - p.y, al = rx * cx + ry * cy; if (al < -1 || al > 14) continue;
          const lat = Math.abs(rx * cy - ry * cx) - (o.isGK ? 0.5 : 0); if (lat < 1.5 + al * 0.13) free = Math.min(free, Math.max(0, al));
        }
        const ex = p.x + cx * 6, ey = p.y + cy * 6, out = ey < 1.5 || ey > PITCH_H - 1.5 || ex < 1 || ex > PITCH_W - 1 ? 7 : 0;
        const sc = Math.cos(i * 0.29) * (3.2 + (dGoal < 30 ? 1.6 : 0)) + Math.min(free, 11) * (0.3 + 0.34 * iq) - out + (h ? 1.1 * Math.cos(a - h.a) : 0) + this.rng() * 1.5 * (1.15 - iq);
        if (sc > best) { best = sc; ba = a; bfree = free; }
      }
      if (this.hx >= 2 && bfree < 2.6 && nearOpp < 2.4 && opp && dGoal > 18) {   // v415: nowhere to go: he puts his body between man and ball and turns away, buying time for a pass
        const aw = Math.atan2(p.y - opp.y, p.x - opp.x), d = Math.atan2(Math.sin(aw - want), Math.cos(aw - want)); ba = want + clamp(d, -1.9, 1.9); p._beat = 0; p._hd = { a: ba, pace: 'draw', tight: true, until: this.t + 0.28 + 0.15 * this.rng() }; }
      else {
      const front = opp && ((opp.x - p.x) * dir) > 0;
      let pace = 'run'; if (clear || bfree > 9) pace = 'burst'; else if (front && nearOpp > 2.4 && nearOpp < 6.5 && !(h && h.pace === 'draw')) pace = 'draw'; else if (h && h.pace === 'draw' && bfree > 3) pace = 'burst'; else if (nearOpp > 9 && dGoal > 38) pace = 'look';
      p._hd = { a: ba, pace, tight: nearOpp < 2.2, until: this.t + (pace === 'draw' ? 0.2 + 0.16 * this.rng() : pace === 'look' ? 0.4 + 0.5 * this.rng() : 0.24 + 0.26 * this.rng()) * (nearOpp < 3 ? 0.65 : 1) };
      }
    }
    const q = p._hd; p.sprinting = q.pace === 'burst' && nearOpp > 1.5;
    const max = p.sprinting ? p.sprintMax : p.jogMax * (q.pace === 'draw' ? 0.62 : q.pace === 'look' ? 0.85 : 1.08);
    p.tx = Math.cos(q.a) * max; p.ty = Math.sin(q.a) * max; return true;
  };

  /* ------------------------------ skill moves ----------------------------- */
  const SKILL_DUR = { roll: 0.44, step: 0.52, feint: 0.4, knock: 0.32 };
  /** How well this player sells a move: Dribbling first, then Agility, Ball Control and the card's skill-move stars. */
  P.skillFactor = function (p) {
    const s = p.card.sub, sm = (p.card.details && p.card.details.skillMoves) || 2;
    return clamp(0.5 * nrm(s.dribbling) + 0.2 * nrm(s.agility) + 0.1 * nrm(s.ballControl) + 0.2 * (sm - 1) / 4, 0, 1);
  };
  /**
   * The four dribbling techniques, all on the ball:
   *   roll    sole on top of the ball, dragged sideways to a new lane while the hips follow
   *   step    a stepover: the foot loops round the ball, the shoulder drops, then out the other side
   *   feint   body feint: no touch, a sharp dip of shoulder and hips to one side, then explode the other way
   *   knock   knock-and-run: a big touch into space, then sprint after it
   * roll / step / feint wrong-foot nearby defenders in front of the carrier: the chance rises with the carrier's skill and drops with
   * the defender's awareness, agility and brain; a fooled defender is dragged the wrong way and cannot tackle for a moment.
   */
  /** v451 (JODIO): Trickster+ on the card. */
  P.trick = function (p) { if (p._tk9 !== p.card) { p._tk9 = p.card; p._tk = !!(p.card.playStyles || []).includes('Trickster+'); } return p._tk; };
  /** The best dribble for this moment. Which side is open, how far the man is, how fast both come, and where the goal is decide the move: a fake one way and a cut the other, a croqueta when he is on top of him, stepovers when there is room, a knock past him when the grass behind is free. */
  P.smartDribble = function (p, dx, dy, auto) {
    if (p.skill || p.cool.skillcd > 0 || this.ball.owner !== p) return false; const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0; let o = null, bd = 7; for (const q of this.players) if (q.team !== p.team && !q.isGK && !(q.cool.stun > 0)) { const d = dist(q, p); if (d < bd && (q.x - p.x) * dx + (q.y - p.y) * dy > -0.2 * d) { bd = d; o = q; } }
    const open = s => { const a = Math.atan2(dy, dx) + s * 0.85, x = p.x + Math.cos(a) * 5, y = p.y + Math.sin(a) * 5; let r = 9; for (const q of this.players) if (q.team !== p.team && q !== o) r = Math.min(r, len(q.x - x, q.y - y)); if (o) r += clamp(((o.y - p.y) * dx - (o.x - p.x) * dy) * -s * 0.9, -1.5, 1.5); if (x < 2 || x > PITCH_W - 2 || y < 2 || y > PITCH_H - 2) r -= 9; return r + 0.22 * (len(gx - p.x, PH2 - p.y) - len(gx - x, PH2 - y)); };      // free grass there, away from him, not out of play, and towards goal (so he cuts inside)
    const s = open(1) >= open(-1) ? 1 : -1, sm = (p.card.details && p.card.details.skillMoves) || 3, V = len(p.vx, p.vy); let ahead = 12; for (const q of this.players) if (q.team !== p.team) { const ax = q.x - p.x, ay = q.y - p.y, l = len(ax, ay); if (ax * dx + ay * dy > 0.86 * l) ahead = Math.min(ahead, l); }
    const kind = !o ? (ahead > 10 && V > 4 ? 'knock' : 'step') : bd < 1.9 ? 'roll' : bd < 3.6 ? 'feint' : ahead > 9 && V > 5 && (p.card.sub.sprintSpeed || 60) > (o.card.sub.sprintSpeed || 60) + 4 ? 'knock' : sm >= 4 && bd > 4 ? 'step' : 'feint';
    if (!this.skill(p, kind, dx, dy, true)) return false; const k = p.skill; if (k) { k.side = -s; k.w = kind === 'step' ? 0.95 : 1.35; k.smart = 1; if (kind === 'feint') { k.dur = 0.54; k.cut = 1; } if (k.n) k.n = Math.min(k.n, bd < 5 ? 2 : 3), k.dur = 0.27 * k.n + 0.26; p.cool.skillcd = k.dur + (auto ? 0.8 : 0.35); }
    this.psIcon(p, 'Trickster', () => this.ball.owner === p && this.t - (p._trT || 0) < 1.3); p._trT = this.t; return true;
  };
  /** Trickster+: a man runs straight at him: one time in three he beats him by himself. Rolled once for each man who comes. */
  P.trickTick = function () {
    const p = this.ball.owner; if (!p || p.isGK || this.phase !== 'play' || this.sp || this.penaltyKick || this.tk % 3 || !this.trick(p) || p.skill || p.cool.skillcd > 0 || p.cool.stun > 0 || p._sw || p._pl || p._cut || this.lkC && this.lkC[p.team]) return; const c = this.ctlOf(p); if (c && (c.strike || c.hold)) return;
    for (const q of this.players) { if (q.team === p.team || q.isGK || q.cool.stun > 0 || q.cool.fooled > 0) continue; const ax = q.x - p.x, ay = q.y - p.y, d = len(ax, ay); if (d > 4 || d < 1 || ax * p.fx + ay * p.fy < 0.64 * d) continue; const cl = ((p.vx - q.vx) * ax + (p.vy - q.vy) * ay) / d; if (cl < 1.6 || p._tO === q && this.t - p._tT < 2.5) continue; p._tO = q; p._tT = this.t; if (this.rng() < (this.hx >= 25 ? 1 / 6 : 1 / 3)) this.smartDribble(p, p.fx, p.fy, true); return; }
  };
  P.skill = function (p, kind, dx, dy, own9) {
    if (kind === 'auto') {      // v469 (JODIO): SPACE. With Trickster he picks the trick himself; without it a simple dribble that fits
      if (this.sp && this.sp.taker === p) return false; const l = len(dx, dy), ux = l > 0.2 ? dx / l : p.fx, uy = l > 0.2 ? dy / l : p.fy; if (p.pf['Trickster']) return this.smartDribble(p, ux, uy);
      let bd = 99, ah = 99; for (const q of this.players) if (q.team !== p.team) { const x = q.x - p.x, y = q.y - p.y, d = len(x, y); bd = Math.min(bd, d); if (x * ux + y * uy > 0.5 * d) ah = Math.min(ah, d); } kind = ah > 9 && len(p.vx, p.vy) > 4.5 ? 'knock' : bd < 2.2 ? 'roll' : 'feint';
    } else if (this.hx >= 29 && !own9 && this.ctlOf(p)) { /* v469: Q, E and R do exactly the move you chose for them */ }
    else if (this.hx >= 21 && !own9 && this.trick(p) && !(this.sp && this.sp.taker === p)) return this.smartDribble(p, len(dx, dy) > 0.2 ? dx / len(dx, dy) : p.fx, len(dx, dy) > 0.2 ? dy / len(dx, dy) : p.fy);      // v451: with Trickster+ every dribble button (and the computer's own idea) becomes the best move for this moment
    const b = this.ball;
    if (this.sp && this.sp.taker === p) return false;
    if (p.skill || b.owner !== p || p.cool.kick > 0 || p.cool.stun > 0 || p.cool.slide > 0 || p.cool.skillcd > 0) return false;
    const sig = kind === 'sig';
    if (sig) { if (p.cool.sigcd > 0) return false; kind = this.sigOf(p).kind; }          // Q / Space: the player's own dribble, once every 3 s
    const L = len(dx, dy), fx = L > 0.2 ? dx / L : p.fx, fy = L > 0.2 ? dy / L : p.fy;
    p._sk = -(p._sk || 1);
    p.skill = { kind, t: 0, dur: SKILL_DUR[kind], side: p._sk, fx, fy, fired: false, sig };
    if (this.hx >= 19 && kind === 'step' && !(sig && /ELASTICO|NUTMEG/.test(this.sigOf(p).name))) { const sm = (p.card.details && p.card.details.skillMoves) || 2; p.skill.n = clamp(sm - 1, 1, 4); p.skill.dur = 0.27 * p.skill.n + 0.26; if (p.skill.n % 2) p.skill.side = p._sk; }      // v447 (JODIO): one stepover after the other while he runs at his man, then the push into space
    if (this.learn) this.scout[p.team].skills++;
    this.ev('skill', p, { kind, sig });
    p.fx = fx; p.fy = fy;
    // no hard limit, but moves in quick succession lose their sting: every extra move inside a few seconds lengthens the recovery and wrong-foots less
    const chain = sig ? 1 : Math.max(0, (p.skChain || 0) - (this.t - (p.skLast || -99)) / 2.5) + 1;
    if (!sig) { p.skChain = chain; p.skLast = this.t; }
    p.skill.chain = chain;
    p.cool.skillcd = sig ? p.skill.dur + 0.15 : p.skill.dur + 0.4 + 0.55 * (chain - 1) * (chain - 1);
    if (sig) { p.cool.sigcd = 3 + p.skill.dur; const si = this.sigOf(p); this.fx({ type: 'text', x: p.x, y: p.y - 3, text: si.name, color: '#ff9a2e', life: 0.9 }); }
    if (kind === 'knock') {
      const s = p.card.sub, ctrl = nrm(((s.ballControl || 60) + (s.dribbling || 60)) / 2);
      const D = 4 + 3.5 * nrm(s.sprintSpeed) + 1.0 * this.rng();                       // touch length: pace sets how far you can afford to push it
      let sp = (0.5 + 0.8 * D) * (1 + this.gauss() * 0.16 * (1 - ctrl));              // a poor touch is too short (stolen) or too long (keeper's)
      const ang = Math.atan2(fy, fx) + this.gauss() * 0.2 * (1 - ctrl);
      this.kick(p, Math.cos(ang) * sp, Math.sin(ang) * sp, 0, 0, null);
      p.cool.kick = 0; b.noPickT = 0.12; p.cool.rush = 1.5; p.sprinting = true;
    }
    return true;
  };
  /** Signature dribbles (Q / Space) from the list JODIO supplied: move type, a flavour name and a mastery bonus from the player's dribble total. Everyone else gets a default by build. */
  const SIGS = {};
  [['lamine yamal', 'feint', 'LA CUARENTA', 97], ['vinicius jr.', 'step', 'ELASTICO', 53], ['vinicius junior', 'step', 'ELASTICO', 53], ['rafael leao', 'feint', 'PELOPINCHO', 38],
    ['michael olise', 'roll', 'CROQUETA', 68], ['jeremy doku', 'step', 'STEP-OVER CUT', 41], ['bradley barcola', 'step', 'STEPOVER BURST', 48], ['morgan rogers', 'knock', 'POWER CARRY', 31],
    ['khvicha kvaratskhelia', 'feint', 'KVARADONA', 30], ['nuno mendes', 'feint', 'DROP SHOULDER', 54], ['jamie gittens', 'feint', 'WINGER FEINT', 27], ['ousmane dembele', 'step', 'DOUBLE STEPOVER', 24],
    ['kylian mbappe', 'knock', 'SPRINT DRIBBLE', 41], ['jude bellingham', 'roll', 'BALL ROLL', 26], ['jamal musiala', 'feint', 'MADCHEN', 19], ['kenan yildiz', 'step', 'STEPOVER', 43],
    ['desire doue', 'roll', 'CROQUETA', 45], ['francisco conceicao', 'step', 'NUTMEG STEP', 23], ['vitinha', 'roll', 'BALL ROLL', 22], ['jens petter hauge', 'feint', 'BYLINE FEINT', 30],
    ['luis diaz', 'feint', 'DIAZ SPIN', 27], ['achraf hakimi', 'knock', 'OVERLAP DRIVE', 19], ['alejandro balde', 'knock', 'PACE DRIBBLE', 21], ['lazar samardzic', 'roll', 'BALL ROLL', 20],
    ['leroy sane', 'knock', 'SPRINT DRIBBLE', 24], ['oscar gloukh', 'roll', 'CROQUETA', 24], ['johan bakayoko', 'step', 'STEPOVER', 19], ['gabriel martinelli', 'knock', 'PACE DRIBBLE', 18],
    ['joel monteiro', 'feint', 'BODY FEINT', 20], ['martin baturina', 'feint', 'TIGHT FEINT', 19], ['noni madueke', 'step', 'STEPOVER', 25], ['hugo ekitike', 'feint', 'BODY FEINT', 22],
    ['julian alvarez', 'feint', 'QUICK TURN', 21], ['harry kane', 'roll', 'BALL ROLL', 19], ['trincao', 'step', 'ELASTICO', 19], ['giuliano simeone', 'feint', 'BODY FEINT', 19],
    ['florian wirtz', 'roll', 'CROQUETA', 19], ['maghnes akliouche', 'step', 'ELASTICO', 19], ['mauro junior', 'feint', 'BODY FEINT', 18], ['savinho', 'step', 'ELASTICO', 17], ['savio', 'step', 'ELASTICO', 17],
    ['gelson martins', 'knock', 'PACE DRIBBLE', 17], ['daniel podence', 'step', 'ELASTICO', 16], ['wilson odobert', 'step', 'STEPOVER', 18], ['emmanuel addai', 'feint', 'BODY FEINT', 15],
    ['amar dedic', 'feint', 'CROSS FEINT', 15], ['kevin', 'step', 'STEPOVER', 26]
  ].forEach(r => { SIGS[r[0]] = { kind: r[1], name: r[2], m: 0.04 + 0.12 * Math.min(r[3], 60) / 60 }; });
  P.sigOf = function (p) {
    const c = p.card; if (c._sig) return c._sig;
    const key = String(c.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    let r = SIGS[key];
    if (!r) {                                                                                    // not on the list: a default by build
      const sm = (c.details && c.details.skillMoves) || 2, pos = c.position;
      const kind = sm >= 4 ? 'step' : (c.sub.sprintSpeed || 60) >= 86 ? 'knock' : ['CM', 'CAM', 'CDM', 'CB', 'LM', 'RM'].indexOf(pos) >= 0 ? 'roll' : 'feint';
      r = { kind, name: { step: 'STEPOVER', knock: 'PACE DRIBBLE', roll: 'BALL ROLL', feint: 'BODY FEINT' }[kind], m: 0 };
    }
    return (c._sig = r);
  };
  /** How well a skill move comes off: the card's skill factor, plus the signature bonus and a lift for the player's own move. */
  P.sigSf = function (p, k) { const f = this.skillFactor(p); return k && k.sig ? clamp(f * 1.15 + this.sigOf(p).m, 0, 1) : f; };
  P.skillStep = function (p, dt) {
    const k = p.skill; k.t += dt;
    const u = clamp(k.t / k.dur, 0, 1), perp = { x: -k.fy * k.side, y: k.fx * k.side };
    if (k.kind !== 'knock') {
      { const m9 = k.n ? 0.8 : this.hx >= 19 ? 0.6 : 0.45; p.tx *= m9; p.ty *= m9; } p.sprinting = false;
      p.skOx = 0; p.skOy = 0; if (k.n) { const u9 = clamp((k.t - 0.27 * k.n) / 0.26, 0, 1); p.skOx = -perp.x * 0.55 * u9; p.skOy = -perp.y * 0.55 * u9; }
      if (k.kind === 'roll') { const e = Math.sin(Math.PI * u) * 1.0; p.skOx = perp.x * e; p.skOy = perp.y * e; }
      if (!k.fired && u >= (k.n ? (0.27 * k.n - 0.06) / k.dur : 0.5)) {
        k.fired = true;
        const sf = this.sigSf(p, k) / (1 + 0.8 * ((k.chain || 1) - 1)), R = (k.kind === 'step' ? 4.3 : k.kind === 'feint' ? 3.7 : 3.4) * (k.sig ? 0.85 + 0.45 * sf : 1);
        // a signature dribble is only as good as the dribbler: a weak one can botch the touch (nobody fooled, ball nudged away)
        const sloppy = k.sig && this.rng() < 0.4 * (1 - sf) * (1 - sf);
        if (sloppy) {
          const ang = Math.atan2(k.fy, k.fx) + this.gauss() * 0.6; this.kick(p, Math.cos(ang) * 4.5, Math.sin(ang) * 4.5, 0, 0, null); p.cool.kick = 0; this.ball.noPickT = 0.12;
          this.fx({ type: 'text', x: p.x, y: p.y - 2, text: 'SLOPPY!', color: '#ff6060', life: 0.8 });
        }
        if (!sloppy) this.players.forEach(o => {
          if (o.team === p.team || o.isGK || o.cool.stun > 0) return;
          const vx = o.x - p.x, vy = o.y - p.y, d = len(vx, vy);
          if (d > R || (vx * k.fx + vy * k.fy) / (d || 1) < 0.1) return;
          const os = o.card.sub, ch = clamp(0.3 + 0.6 * sf - 0.35 * nrm(((os.defAwareness || 60) + (os.agility || 60)) / 2) - 0.25 * clamp(o.iq, 0, 1) + (k.smart ? 0.22 : 0) + (k.kind === 'feint' ? 0.08 : 0) + (this.aiEdge(p, o) ? 0.2 : 0), 0.05, 0.95);
          if (this.rng() < ch) {
            if (this.hx >= 5) this.noteBeat(p, k.sig); o.cool.fooled = k.sig ? 0.6 + 0.6 * sf : 0.85; o.foolDir = { x: perp.x, y: perp.y };
            this.fx({ type: 'text', x: o.x, y: o.y - 2, text: k.kind === 'step' ? 'STEPOVER!' : k.kind === 'roll' ? 'ROLLED!' : 'FEINT!', color: '#ffe14a', life: 0.8 });
          }
        });
      }
    }
    if (u >= 1) {                                                                     // exit: burst away from the side that was sold
      p.skill = null; p.skOx = 0; p.skOy = 0;
      if (k.kind !== 'knock') {
        let ex = k.fx - perp.x * (k.w || 0.7), ey = k.fy - perp.y * (k.w || 0.7); const el = len(ex, ey) || 1; ex /= el; ey /= el;
        const sf = this.sigSf(p, k), imp = (1.8 + 2.2 * sf) * (k.sig ? 1.2 : 1) * (k.n ? 1.15 : 1);
        p.vx += ex * imp; p.vy += ey * imp; p.fx = ex; p.fy = ey; p.cool.rush = 0.6; if (k.smart) p._cut = { x: ex, y: ey, until: this.t + 0.4 };
      }
    }
  };

  P.seek = function (p, x, y, sprint) {
    // v506: players stay in the position the tactic gives them, unless the ball is close or coming to them
    if (this.phase === 'play' && !p.isGK && !p.dummy && !p.home && !this.training && !this.cfg.duel && !this.penaltyKick && !this.ctlOf(p) && this.ball.owner !== p && !(this.ball.passTo && this.ball.passTo.p === p) && dist(p, this.ball) > 10) {
      const F = FORMATIONS[this.tac[p.team].formation], h = this.homeSpot(p), d9 = this.teams[p.team].dir, back = p.slot >= 1 && p.slot <= F.nDef, front = p.slot >= F.fwdFrom;
      const W = PITCH_H * (front ? 0.22 : back ? 0.17 : 0.2);
      y = h.y + clamp(y - h.y, -W, W);
      if (back && !(this.tac[p.team].fbSlots || []).includes(p.slot)) { if ((x - PW2) * d9 > PITCH_W * 0.1) x = PW2 + d9 * PITCH_W * 0.1; }
      else if (front && (x - PW2) * d9 < -PITCH_W * 0.15) x = PW2 - d9 * PITCH_W * 0.15;
    }
    // v505: for the first seconds after a kick-off the defenders hold their starting line, then ease into the match
    if (this.koT != null && this.t - this.koT < 9 && this.phase === 'play' && !p.isGK && p.slot >= 1 && p.slot <= FORMATIONS[this.tac[p.team].formation].nDef && !this.training && !this.ctlOf(p) && dist(p, this.ball) > 8) {
      const hx0 = this.homeSpot(p, true).x, d0 = this.teams[p.team].dir;
      if ((x - hx0) * d0 > 0 && (this.ball.x - hx0) * d0 > 4) { x = hx0 + (x - hx0) * clamp((this.t - this.koT - 6) / 3, 0, 1); if (this.t - this.koT < 6) sprint = false; }
    }
    const dx = x - p.x, dy = y - p.y, d = len(dx, dy);
    if (d < 0.4) { p.tx = 0; p.ty = 0; return; }
    // computer-controlled players (everyone the human isn't driving) run at their real top speed and never tire: any real distance is a sprint
    const ai = !this.ctlOf(p);
    let ease1 = 1;
    if (ai && this.hx && !p.isGK && this.phase === 'play') {   // v413: people don't sprint three metres. He runs when it matters, jogs into place, and strolls when the ball is far away
      const db = dist(p, this.ball), urgent = sprint && !(db > 20 && d < 9); p._spr = urgent ? d > 1.6 : p._spr ? d > 3.5 : d > (db < 18 ? 5.5 : 9); p.sprinting = p._spr;
      if (!p._spr && !urgent) ease1 = db > 32 && d < 7 ? 0.5 : db > 20 && d < 5 ? 0.72 : 1;
      if (!urgent && this.t - this.wonAt[1 - p.team] < 0.18 + 0.05 * (p.slot % 5)) ease1 *= 0.6;   // the ball has just been lost: it takes a beat to react
    } else p.sprinting = ai ? (sprint || (d > 2.5 && !p.isGK)) : sprint && p.stamina > 20;
    const max = (p.sprinting ? p.sprintMax : p.jogMax) * ease1 * clamp(d / 3, 0.25, 1);
    p.tx = dx / d * max; p.ty = dy / d * max;
  };
  P.face = function (p, dx, dy) { const L = len(dx, dy); if (L > 0.01) { p.fx = dx / L; p.fy = dy / L; } };

  /* ------------------------------ goalkeeper ----------------------------- */
  P.gkThink = function (p, dt) {
    const b = this.ball, dir = this.teams[p.team].dir, gx = dir > 0 ? 0 : PITCH_W;
    if ((this.training && this._trSet || this.penaltyKick) && b.owner && b.owner.team !== p.team) { p.tx = 0; p.ty = 0; p.vx = 0; p.vy = 0; p.x = gx + dir * 0.4; p.y = PH2; if (this.hx >= 5 && this.penaltyKick) { p._sw = (p._sw || 0) + dt; p.y = PH2 + Math.sin(p._sw * 2.6) * 0.55 + Math.sin(p._sw * 6.1) * 0.12; this.face(p, b.x - p.x, b.y - p.y); }      /* on his toes, up and down the line */
      const hc = this.penaltyKick && this.ctls[p.team];                                   // v207 (JODIO): your keeper at a penalty: A / D picks the dive (seen from behind the taker), W / S stays in the middle; the last press counts
      if (hc && hc.input) { const hp = this.hx >= 5 && (hc.pad || hc.touch), ix = hp && Math.abs(hp.x) > 0.45 ? Math.sign(hp.x) : (hc.input.right ? 1 : 0) - (hc.input.left ? 1 : 0), iy = (hc.input.up || hc.input.down || hp && Math.abs(hp.y) > 0.6) ? 1 : 0; if (ix) p._penPick = ix * this.teams[b.owner.team].dir; else if (iy) p._penPick = 0; }
      return; }
    { const spk = this.sp;                                                                // v207 (JODIO): a direct free kick against him: he waits on his line (a step to the ball's side), then dives at the strike
      if (spk && spk.kind === 'FREE KICK' && spk.team !== p.team && b.owner && b.owner === spk.taker && Math.abs(b.x - gx) < 40) {
        if (this._so && this._so.fk) { const S = this._so, hc = this.ctls[p.team], hp = hc && (hc.pad || hc.touch), ix = !hc ? 0 : hp && Math.abs(hp.x) > 0.3 ? hp.x : (hc.input.right ? 1 : 0) - (hc.input.left ? 1 : 0);      // v426: you move your keeper along the line before the strike
          S.gy = clamp(S.gy + ix * 4.5 * dt, -GOAL_HALF * 0.65, GOAL_HALF * 0.65); p.x = gx + dir * 0.5; p.y = PH2 + S.gy; p.vx = p.vy = p.tx = p.ty = 0; this.face(p, b.x - p.x, b.y - p.y); return; }
        this.seek(p, gx + dir * 0.5, PH2 + clamp((b.y - PH2) * 0.04, -0.7, 0.7)); this.face(p, b.x - p.x, b.y - p.y); return; } }   // v188: Testing Ground set piece: on his line, still, until the strike
    const s = p.card.sub;
    if (b.owner === p) {
      // hold briefly, then distribute
      if (this.hx >= 5 && p.dvT != null) { p.dvT += dt; p.dive = null; if (p.dvT > 1.7) p.dvT = null; p.tx = 0; p.ty = 0; return; }      // v419: he gets up with the ball first
      p.holdT += dt; p.tx = 0; p.ty = 0;
      const keiq = clamp(p.iq, 0, 1);
      if (p.holdT > 0.45 + 0.6 * (1 - keiq)) {
                                                                      // a sharp keeper gets it away quickly
        p.holdT = 0;
        let best = null, bs = -1e9;
        this.players.forEach(o => {
          if (o.team !== p.team || o === p) return;
          let open = 1e9; this.players.forEach(q => { if (q.team !== p.team) open = Math.min(open, dist(q, o)); });
          const press = this.players.some(q => q.team !== p.team && dist(q, o) < 7);
          const s2 = Math.min(open, 10) - dist(p, o) * 0.12 * (1.1 - nrm(s.gkKicking)) + (this.rng() * 3) + (this.t - o.callT < 1 ? 2 + 3 * o.callQ : 0) - (press ? 3 * keiq : 0) + (open > 9 ? (o.x - p.x) * dir * -0.05 * keiq : 0);   // good kickers find players further away; a smart one avoids the marked man and plays to the free one upfield
          if (s2 > bs) { bs = s2; best = o; }
        });
        if (best) this.pass(p, best, false);
      }
      return;
    }
    p.holdT = 0;
    // an attacker dribbling inside the small box: the keeper comes and picks the ball up
    { const car = b.owner && b.owner.team !== p.team && !b.owner.isGK ? b.owner : null;
      if (car && Math.abs(car.x - gx) < 5.5 && Math.abs(car.y - PH2) < 9.16 && dist(p, car) < 3.4 && p.dvT == null) {
        p.pickT = (p.pickT || 0) + dt; this.seek(p, car.x, car.y, true);
        if (p.pickT > 0.3 - 0.15 * nrm(s.gkHandling)) { p.pickT = 0; this.claim(p, 'KEEPER!'); this.giveBall(p); return; }
      } else p.pickT = 0; }
    if (p.feet && this.t >= p.feet.t) {                                                 // diving at the attacker's feet: the outcome lands a moment after the launch
      const f = p.feet, car = b.owner; p.feet = null;
      if (f.win && car === f.car && dist(p, car) < 6) { this.claim(p, 'KEEPER WINS IT!'); this.giveBall(p); }
      else if (car === f.car && !f.win && f.foul && dist(p, car) < 3.5) this.foul(p, car, 'keeper dived in');
    }
    p.diveMove = false;
    // the dive animation clock: launch, fly, land, lie there a moment, get up (1.7 s in all)
    if (p.dvT != null) { p.dvT += dt; if (p.dvT > 1.7) p.dvT = null; }
    if (p.dvT != null && (p.dvT > 0.8 || this.hx >= 10 && !p.dive) && p.dvT < 1.35) { p.tx = 0; p.ty = 0; p.dive = null; return; }   // down on the turf
    // diving: an explosive sideways launch to where the ball will be (the keeper's dive stat sets how fast and how far)
    if (p.dive) {
      p.dive.t += dt;
      if (p.dive.t > p.dive.react) {
        if (this.hx >= 10 && p.dive.y0 == null) { p.dive.y0 = p.y; const g = p.dive.y - p.y, L = Math.max(0, Math.abs(g) - (p.dive.far || p.dive.hi ? 0.55 : 0)); p.dive.y = p.y + Math.sign(g) * Math.min(L, 3.3); }      // v430: his hands get to the ball, his body does not fly past it, and no dive is longer than a man can jump
        const dy = p.dive.y - p.y, sp = (7 + 7 * nrm(s.gkDiving)) * (this.hx >= 10 ? 1.05 : 1.3);   // v278 (JODIO): keeper dives 30% faster
       
        p.diveMove = true; p.tx = 0; p.ty = Math.abs(dy) < 0.15 ? 0 : clamp(dy * 9, -sp, sp);
      } else { p.tx = 0; p.ty = 0; }
      if (p.dive.t > 1.0) p.dive = null;
      return;
    }
    // v309 (JODIO): an AI keeper whose shot was deflected or re-aimed after he committed turns the dive to where the ball is now going
    if (!b.owner && b.shot && b.shot.team !== p.team && !b.shot.fool && !this.ctls[p.team] && p.dive && p.dvT != null && p.dive.t < (p.dive.react || 0) + 0.12 && b.vx * dir < -2.5) {
      const tl2 = (gx + dir * 0.4 - b.x) / b.vx;
      if (tl2 > 0 && tl2 < 3.4) { const sh2 = b.shot, rl = this.hx >= 6 ? this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx) : null, ey = rl != null ? rl : sh2.curl > 0.12 && sh2.aimY != null ? sh2.aimY : b.y + b.vy * tl2;
        if (Math.abs(ey - PH2) < GOAL_HALF + 0.15 && Math.abs(ey - p.dive.y) > 1.6) { p.dive.y = clamp(ey, PH2 - GOAL_HALF - 0.5, PH2 + GOAL_HALF + 0.5); if (p.dive.y0 != null) p.dive.y = clamp(p.dive.y, p.dive.y0 - 3.3, p.dive.y0 + 3.3); p.dvSide = ey >= p.y ? 1 : -1; } }
    }
    if (this.hx >= 5 && !b.owner && b.shot && b.shot.pen && b.shot.team !== p.team && p._guess != null && b.vx * dir < -2.5) {      // v419: a penalty. He commits as it is struck: to the side he picked, or to the right one when he reads the taker's hips
      if (this.hx >= 10) { if (b.shot._t0 == null) { b.shot._t0 = this.t; b.shot._dl = clamp(Math.abs(b.x - gx) / Math.abs(b.vx) / this.bk - 0.3, 0.1, 0.5); } if (this.t - b.shot._t0 < b.shot._dl) { p.tx = 0; p.ty = 0; return; } }      // v430 (JODIO): he waits on his line for the strike, then goes: up to half a second after it, as late as he still can
      const tl = Math.max(0.05, (gx + dir * 0.4 - b.x) / b.vx), ey = b.y + b.vy * tl, zt = Math.max(0, b.z + b.vz * tl - 4.9 * tl * tl), act = Math.abs(ey - PH2) < 1.6 ? 0 : ey > PH2 ? 1 : -1, gs = p._read ? act : p._guess; p._guess = null; p._read = false;
      const right = gs === act, y = gs === 0 ? PH2 : right ? clamp(ey, PH2 - GOAL_HALF, PH2 + GOAL_HALF) : PH2 + gs * (GOAL_HALF * (0.5 + 0.3 * this.rng())), hi = right ? zt > 1.1 : this.rng() < 0.35; b.shot.pg = right ? 1 : 0;
      p.dive = { y, t: 0, react: 0.02, hi, far: gs !== 0 }; if (gs !== 0 || hi) { p.dvT = 0; p.dvHi = hi; p.dvZ = right ? zt : 1.4; p.dvSide = y >= p.y ? 1 : -1; } return;
    }
    // a shot or a ball into the area: read where it will cross the keeper's position and how high, then go for it
    if (!b.owner && b.shot && b.shot.team !== p.team && b.vx * dir < -2.5 && p.dvT == null) {      // a real shot only: passes and clearances are not dived at
      const tk = (p.x - b.x) / b.vx, tl = (gx + dir * 0.4 - b.x) / b.vx, h10 = this.hx >= 10; if (b.shot._t0 == null) { b.shot._t0 = this.t; b.shot._dl = Math.max(0.12, Math.min(0.5, tl / this.bk - 0.3)); } const hold = h10 && this.t - b.shot._t0 < b.shot._dl;      // v430 (JODIO): he reads the shot and dives half a second after it is struck (sooner only when the ball would already be past him)
      if (tl > 0 && tl < 3.4) {                                                                        // even a ball that has already got past him: he turns and throws himself at it
        const sh = b.shot, curly = sh.curl > 0.12 && sh.aimY != null;
        if (curly && sh.fool == null) sh.fool = (sh.fk || b.trailType === 'finesse') && this.rng() < (0.95 - 0.4 * nrm(((s.gkReflexes || 60) + (s.gkPositioning || 60)) / 2) - 0.1 * (p.pf['Far Reach'] || 0) - (sh.fk ? 0.35 : 0)) * (this.ctls[p.team] ? 1 : 0.35);   // v309: AI keepers are wrong-footed far less often   // v207: from his line at a free kick he reads the bend better   // v149: a finesse shot starts wide; the keeper goes with where it looks headed and is sometimes wrong-footed when it bends
        const tk2 = Math.max(tk, Math.min(0.12, tl)), cy = b.y + b.vy * tk2, zt = Math.max(0, b.z + b.vz * tk2 - 4.9 * tk2 * tk2), zl = b.z + b.vz * tl - 4.9 * tl * tl;
        const real = this.hx >= 6 && !sh.pen ? this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx) : null;      // v420: he sees the whole flight, bend included, and always goes the way the ball is really going. A curler can only make him start a touch late
        const late = real != null && sh.fool; if (late) sh.fool = false;
        const endY = real != null ? real : curly ? sh.aimY : b.y + b.vy * tl, onTarget = Math.abs(endY - PH2) < GOAL_HALF + 0.15 && zl < GOAL_H + 0.1 && zl > -0.5;        // inside the posts and under the bar, or he stays on his feet
        if (onTarget && this.hx >= 6 && !sh.pen) {      // v420: he does not throw himself down while the ball is still on its way. He gets his feet across to where it is going and goes only when he has to
          const gap = Math.abs(endY - p.y), need = 0.16 + Math.max(0, gap - 0.9) / (7.5 + 5 * nrm(s.gkDiving)), wait = clamp(need + 0.07, 0.24, 0.6);
          if (hold || tl / this.bk > wait && !(h10 && tl / this.bk < 0.3)) { this.face(p, b.x - p.x, b.y - p.y); p.tx = clamp((gx + dir * 0.7 - p.x) * 4, -3, 3); const v = (3.1 + 1.5 * nrm(s.gkPositioning || 60)) * (h10 ? 1.35 : this.hx >= 8 ? 2 : 1); p.ty = clamp((endY - p.y) * 4, -v, v); return; }
        }
        if (onTarget) {
          // anticipation: the sharper the reflexes and positioning, the sooner he moves; a keeper who guesses the corner early gets there
          let react = Math.max(0.02, (0.08 * this.gkWeak(p) - (p.tr.has('stk') ? 0.03 : 0) + 0.3 - 0.24 * nrm(s.gkReflexes) - 0.06 * nrm(s.gkPositioning) - 0.05 * clamp(p.iq, 0, 1) - 0.04 * (p.pf['Footwork'] || 0)) * 0.5 * (1 - 0.4 * clamp(((s.gkReflexes || 0) + (s.gkDiving || 0)) / 2 - 89, 0, 10) / 10));   // v251: a 90+ keeper starts his dive up to 40% sooner   // dives go early: half the old reaction time
          if (sh.fk) react *= 0.4; if (late) react += 0.09;                                                       // v207: set on his line for a free kick, he is ready for it
          const hard = (sh.pw || 0) >= 0.92;   // v188 (JODIO): a 92%+ power strike is read, not guessed: no dive, he steps straight into its path
          const gs = (sh.pen || sh.fk) && p._guess != null && (!hard || (sh.pen && this.ctls[p.team])) ? p._guess : null; p._guess = null;   // v207: your own keeper's penalty pick holds even against a power strike
          if (hard && gs == null) { const ty = clamp(real != null ? endY : cy, PH2 - GOAL_HALF - 0.5, PH2 + GOAL_HALF + 0.5); p.dive = { y: ty, t: 0, react: react * 0.5, hi: zt > 1.1, far: false }; if (zt > 1.1 || Math.abs(ty - p.y) > 0.3) { p.dvT = 0; p.dvHi = zt > 1.1; p.dvZ = zt; p.dvSide = ty >= p.y ? 1 : -1; } return; }   // v221 (JODIO): he still reads it, but throws himself at it instead of stepping across
          const hi = zt > 1.1, dy0 = gs != null ? PH2 + gs * (GOAL_HALF - 0.9) : real != null ? endY : curly && !sh.fool ? endY : cy, far = gs != null ? gs !== 0 : Math.abs(dy0 - p.y) > 0.3;   // v221 (JODIO): dives for anything not straight at him (was 0.8 m)   // v187: a guessed side
          p.dive = { y: clamp(dy0, PH2 - GOAL_HALF - 0.5, PH2 + GOAL_HALF + 0.5), t: 0, react, hi, far };
          if (far || hi) { p.dvT = 0; p.dvHi = hi; p.dvZ = zt; p.dvSide = dy0 >= p.y ? 1 : -1; }   // v220: dvZ = how high the ball crosses him, the 3D dive rises to meet it          // the visible dive (a shuffle for shots at the body)
          return;
        }
      }
    }
    // v463 (JODIO): the keeper only leaves his goal when you press the button for it (Q / SPACE without the ball, KEEPER on a phone) or when his Sweeper Keeper Gametrait sends him
    const stay = this.hx >= 26;
    if (stay && this.gkR[p.team] > this.t) {
      const o = b.owner; if (o && o.team === p.team || b.shot && b.shot.team !== p.team || Math.abs(b.x - gx) > 45) this.gkR[p.team] = 0;
      else {
        const t9 = o ? 0 : Math.min(0.6, dist(p, b) / 14) * this.bk, qx = o ? o.x - dir * 0.8 : b.x + b.vx * t9, qy = o ? o.y : b.y + b.vy * t9; this.seek(p, clamp(qx, 0.5, PITCH_W - 0.5), clamp(qy, 1, PITCH_H - 1), true);
        if (o && dist(p, o) < 2.4) { const box = this.inBox(p, p.team); p.rushT = (p.rushT || 0) + dt; if (p.rushT > (box ? 0.3 : 0.45) - 0.2 * nrm(s.gkHandling)) { p.rushT = 0; this.gkR[p.team] = 0; if (this.rng() < clamp(0.45 + 0.35 * nrm(s.gkPositioning) + 0.2 * (p.pf['1v1 Close Down'] || 0) - 0.25 * nrm(o.card.sub.dribbling || 60), 0.3, 0.85)) { o.cool.stun = Math.max(o.cool.stun || 0, 0.4); if (box) { this.claim(p, 'KEEPER!'); this.giveBall(p); } else { b.owner = null; b.last = p; b.vx = dir * 13; b.vy = (this.rng() - 0.5) * 12; b.vz = 3; b.shot = null; b.passTo = null; b.noPick = o; b.noPickT = 0.4; this.say(p.name + ' CLEARS IT'); } } else p.cool.stun = 0.6; } }
        else p.rushT = 0;
        return;
      }
    }
    if (this.hx >= 41 && b.ckT && !b.owner && !b.shot && this.t < b.ckT.until && !b.ckT.gk) { this.seek(p, gx + dir * 1.1, PH2 + clamp((b.y - PH2) * 0.25, -2.2, 2.2), false); return; }      /* v482: a good corner is out of his reach: he stays on his line and waits for the header */
    const h8 = this.hx >= 8, swp = p.tr.has('swp'), stk = p.tr.has('stk'), cmd = p.tr.has('cmd');
    const inBox = Math.abs(b.x - gx) < (swp ? 22 : 16.5) && Math.abs(b.y - PH2) < 20;
    const rush = 0.75 + 0.45 * nrm(s.gkPositioning) + (swp ? 0.25 : 0) + 0.25 * (p.pf['Cross Claimer'] || 0) + (h8 ? 0.45 : 0);   // good keepers come for loose balls they can win
    const chaser = this.chaserFor(1 - p.team);
    if (!b.owner && inBox && b.z > 0.9 && (b.vx * dir) < 4 && (!stay || dist(p, b) < 7)) {
      const tl = (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 19.62 * b.z))) / 9.81;      // when it comes down
      const lx = b.x + b.vx * tl, ly = b.y + b.vy * tl;
      if (Math.abs(lx - gx) < (cmd ? 18 : 15) + 3 * (p.pf['Cross Claimer'] || 0) && Math.abs(ly - PH2) < (cmd ? 22 : 18) && (!chaser || dist(p, { x: lx, y: ly }) < dist(chaser, { x: lx, y: ly }) * rush + 1)) { this.claim(p, 'KEEPER!'); this.seek(p, lx - dir * 0.5, ly, true); return; }
    }
    if (!b.owner && (!stay || dist(p, b) < 5 && inBox) && (inBox || (Math.abs(b.x - gx) < 24 && Math.abs(b.y - PH2) < 20 && nrm(s.gkPositioning) > 0.55)) && chaser && dist(p, b) < dist(chaser, b) * rush && b.z < 2.2) {
      this.claim(p, 'KEEPER!'); this.seek(p, b.x, b.y, true); return;
    }
    // sweeping: a ball played in behind the line that he can reach before the attacker, he comes out and gets it
    { const ki = clamp(p.iq, 0, 1);
      if (!stay && !b.owner && !b.shot && ki > (h8 ? 0.2 : 0.55) && Math.abs(b.x - gx) < (h8 ? 16 + 14 * ki : 9 + 9 * ki) && !p.tr.has('stk')) {
        const px2 = b.x + b.vx * 0.7, py2 = b.y + b.vy * 0.7, tK = dist(p, { x: px2, y: py2 }) / Math.max(4, p.sprintMax);
        let tO = 1e9; this.players.forEach(o => { if (o.team !== p.team && !o.isGK) tO = Math.min(tO, dist(o, { x: px2, y: py2 }) / Math.max(4, o.sprintMax)); });
        if (b.z < 2 && tK < tO * ((h8 ? 0.72 : 0.58) + 0.2 * ki)) { this.claim(p, 'KEEPER!'); this.seek(p, px2, py2, true); return; }
      } }
    // positioning: on the line between ball and goal centre; the closer the danger the further he comes out to shrink the angle
    const car = b.owner && b.owner.team !== p.team ? b.owner : null, dBall = len(b.x - gx, b.y - PH2);
    let adv = clamp(dBall * 0.08, 1, 5) * (0.55 + 0.6 * nrm(s.gkPositioning));
    if (car && dBall < 28) adv = clamp(dBall * (0.18 + 0.14 * nrm(s.gkPositioning)), 2, 9);    // narrowing the angle on a runner
    adv *= swp ? 1.15 : stk ? 0.85 : 1;                                              // sweepers stand high, shot-stoppers on the line
    // diving at the feet: a dribbler at close range inside the box, the keeper may throw himself at the ball
    if (car && b.owner === car && Math.abs(car.x - gx) < 20 && Math.abs(car.y - PH2) < 22 && !this.ctlOf(p)) {
      const dc = dist(p, car);
      if (dc < (stay ? 3 : 6.5) && dc > 1.4 && Math.abs(car.x - gx) < 20 && p.dvT == null && !p.feet && this.t > (p.feetCD || 0)) {   // a dribbler at close range: the keeper may dive at his feet for the ball
        p.feetCD = this.t + 2.5;
        if (this.rng() < 0.85) {
          const cs = car.card.sub, win = clamp(0.5 + 0.3 * nrm(s.gkHandling) + 0.15 * nrm(s.gkDiving) - 0.35 * nrm(((cs.dribbling || 60) + (cs.ballControl || 60)) / 2) - (car.skill ? 0.2 : 0), 0.15, 0.85);
          const w = this.rng() < win, fl = this.rng() < 0.12;
          p.dive = { y: clamp(car.y, PH2 - GOAL_HALF - 0.5, PH2 + GOAL_HALF + 0.5), t: 0, react: 0.04, hi: false, far: true };
          p.dvT = 0; p.dvHi = false; p.dvSide = car.y >= p.y ? 1 : -1;
          p.vx += (car.x - p.x) / dc * 4;
          p.feet = { t: this.t + 0.22, win: w, foul: fl, car };
        }
      }
    }
    // one on one: the attacker is clean through with no defender near him, so he closes him down fast and spreads himself
    let oneOne = false;
    if (stay) adv = Math.min(adv, 4.5);
    if (!stay && car && dBall < 20 && Math.abs(car.y - PH2) < 14 && nrm(s.gkPositioning) > 0.4 && !this.players.some(o => o.team === p.team && !o.isGK && dist(o, car) < 8)) { adv = clamp(dBall * 0.55, 3, 11); oneOne = true; }
    // keeper rush: an attacker running at goal in the box area, the keeper charges out at him and smothers the ball at his feet
    if (!stay && car && (!oneOne || h8) && Math.abs(car.x - gx) < (h8 ? 31 : 24) + 4 * (p.pf['1v1 Close Down'] || 0) && Math.abs(car.y - PH2) < (h8 ? 22 : 18) && (car.x - gx) * dir > 0 && !this.players.some(o => o.team === p.team && !o.isGK && dist(o, car) < (h8 ? 3 : 5))) {
      const dc = dist(p, car);
      if (h8 && Math.abs(car.x - gx) > 15) { const k = clamp(1.05 - Math.abs(car.x - gx) / 32, 0.12, 0.55), sx = gx + (car.x - gx) * k, sy = PH2 + (car.y - PH2) * k; this.seek(p, sx, sy, dist(p, { x: sx, y: sy }) > 2.5); p.rushT = 0; return; }      // v425: from range he comes out part of the way and stays on the line of the shot; he charges once the man is close
      this.seek(p, car.x - dir * 1.2, car.y, true);
      if (dc < 2.6 && Math.abs(car.x - gx) < 16.5) {
        p.rushT = (p.rushT || 0) + dt;
        if (p.rushT > 0.55 - 0.3 * nrm(s.gkHandling) + 0.2 * (1 - nrm(s.gkPositioning)) - 0.15 * (p.pf['1v1 Close Down'] || 0)) { p.rushT = 0; this.claim(p, 'KEEPER!'); this.giveBall(p); }
      } else p.rushT = 0;
      return;
    }
    p.rushT = 0;
    const ang = Math.atan2(b.y - PH2, b.x - gx);
    const nearPost = clamp((b.y - PH2) * 0.14 * (0.5 + nrm(s.gkPositioning)), -1.6, 1.6);   // from a wide angle he covers the near post first
    this.seek(p, gx + Math.cos(ang) * adv, PH2 + clamp(Math.sin(ang) * adv + nearPost, -GOAL_HALF * 0.85, GOAL_HALF * 0.85), oneOne);
  };

  /* --------------------------- integration ------------------------------- */
  /**
   * Movement model. Desired velocity (tx,ty) is split into components parallel
   * and perpendicular to the current velocity: the parallel change is capped by
   * ACCELERATION, the perpendicular (turning) change by AGILITY+BALANCE. That's
   * what makes a 97-pace / 98-agility winger feel snappy and a 63-pace CB feel
   * like a lorry.
   */
  P.integratePlayers = function (dt, frozen) {
    const b = this.ball;
    this.players.forEach(p => {
      if (this.hx >= 8 && p.isGK && p._gk2 !== p.card) { p._gk2 = p.card; p.sprintMax *= 2; p.jogMax *= 2; p.accel *= 2; p.turnAcc *= 1.6; }      // v425 (JODIO): keepers move twice as fast
      let tx = p.tx || 0, ty = p.ty || 0;
      if (frozen && !p.celRun) { tx = 0; ty = 0; }
      if (p.cool.stun > 0) { tx = 0; ty = 0; }
      if (p._smGo) { const g = p._smGo; if (this.t > g.until || p.cool.stun > 0 || p.cool.slide > 0) p._smGo = null; else { const ax = g.x - p.x, ay = g.y - p.y, l = len(ax, ay), v = Math.min((p.sprintMax || 8) * g.K, l * 7); tx = l > 0.15 ? ax / l * v : 0; ty = l > 0.15 ? ay / l * v : 0; p.sprinting = g.K >= 0.95 && l > 1; } }      // v454
      if (p._cut) { const c = p._cut; if (this.t > c.until || b.owner !== p || p.cool.stun > 0 || p.skill) p._cut = null; else { tx = c.x * p.sprintMax * 0.95; ty = c.y * p.sprintMax * 0.95; p.sprinting = true; } }      // v451: he goes where the dribble took him before you get him back
      // fluid running: the intended velocity is eased in rather than snapped, so changes of direction are arcs. Agile, balanced players
      // re-aim in about 0.06 s, heavy ones in a quarter of a second. Stops and stuns cut it straight away.
      if (p.sx == null || frozen || p.cool.stun > 0 || p.cool.slide > 0 || p.diveMove) { p.sx = tx; p.sy = ty; }
      else { const k = 1 - Math.exp(-dt / (0.06 + 0.2 * (1 - (p.agil != null ? p.agil : 0.5)))); p.sx += (tx - p.sx) * k; p.sy += (ty - p.sy) * k; tx = p.sx; ty = p.sy; }
      if (p.diveMove && !frozen) { p.vx *= (1 - 4 * dt); p.vy = ty; p.sx = p.sy = 0; }              // a keeper's dive is a launch, not a run
      else if (p.cool.slide > 0) { p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt); }
      else {
        const hasBall = b.owner === p;
        if (!hasBall && !p.isGK && b.owner && b.owner.team !== p.team && p.defK > 1 && dist(p, b.owner) < 22) { tx *= p.defK; ty *= p.defK; }   // defending: catch-up pace
        if (hasBall) { const m = this.hx >= 21 && p.sprinting ? 0.9 + 0.06 * nrm(p.card.sub.dribbling) + (p.pf['Technical'] ? (p.pf['Technical'] > 1.5 ? 0.06 : 0.03) : 0) : 0.74 + 0.24 * nrm(p.card.sub.dribbling); tx *= m; ty *= m; }      // v451: at full speed with the ball he is nearly as fast as without it, a Technical man just as fast
        // Rapid+: a 2 s burst of pace, only while sprinting with the ball, then a 5 s cooldown. Quick Step+: 3 s of sharper acceleration, only while sprinting without the ball, then 5 s cooldown
        if ((p.pf['Rapid'] || 0)) {
          if (p.rbT > 0) { if (hasBall && p.sprinting) { p.rbT -= dt; tx *= 1 + 0.042 * p.pf['Rapid']; ty *= 1 + 0.042 * p.pf['Rapid']; if (p.rbT <= 0) { p.rbT = 0; p.rbCD = 5; } } else { p.rbT = 0; p.rbCD = 5; } }
          else if (p.rbCD > 0) p.rbCD -= dt;
          else if (hasBall && p.sprinting && !frozen) { p.rbT = 2; this.psIcon(p, 'Rapid', () => p.rbT > 0); }
        }
        if ((p.pf['Quick Step'] || 0)) {
          if (p.qbT > 0) { if (!hasBall && p.sprinting) p.qbT -= dt; else p.qbT = 0; if (p.qbT <= 0) { p.qbT = 0; p.qbCD = 5; } }
          else if (p.qbCD > 0) p.qbCD -= dt;
          else if (!hasBall && p.sprinting && !frozen) { p.qbT = 3; this.psIcon(p, 'Quick Step', () => p.qbT > 0); }
        }
        // below 30% stamina, Acceleration / Sprint Speed / Agility degrade proportionally
        const stamMul = p.stamina < 30 && this.ctlOf(p) ? 0.7 + 0.3 * (p.stamina / 30) : 1; tx *= stamMul; ty *= stamMul;
        { const L2 = len(tx, ty); if (L2 > VCAP && !(this.hx >= 8 && p.isGK)) { tx *= VCAP / L2; ty *= VCAP / L2; } }   // nobody ever runs faster than 29 km/h (bursts, catch-up and celebrations included)
        const sp = len(p.vx, p.vy);
        let acc = p.accel * stamMul, turn = p.turnAcc * stamMul; const vx0 = p.vx, vy0 = p.vy, rush = this.hx >= 4 && this.quick; if (rush) { acc *= this.n7 ? 1.28 : 1.35; turn *= 1.3; }      // v418: Rush is quick feet and sharp cuts
        if (p._lkSp > this.t) { acc *= 1.4; tx *= 1.07; ty *= 1.07; }      // v446: the run of a Team Connection
        if (p.qbT > 0) acc *= 1 + 0.5 * (p.pf['Quick Step'] || 0);
        if (hasBall && (p.pf['Technical'] || 0)) turn *= 1 + 0.25 * p.pf['Technical'];
        if (hasBall && (p.pf['Trickster'] || 0)) turn *= 1 + 0.04 * p.pf['Trickster'];
        let dvx = tx - p.vx, dvy = ty - p.vy;
        if (sp > 0.5) {
          const ux = p.vx / sp, uy = p.vy / sp;
          let par = dvx * ux + dvy * uy;
          let perpX = dvx - par * ux, perpY = dvy - par * uy;
          // explosive first steps that taper towards top speed (an exponential-looking build), and braking quicker than accelerating
          const maxPar = (par > 0 ? acc * clamp(1.3 - 0.7 * sp / Math.max(4, p.sprintMax), 0.6, 1.3) : acc * (1.3 + 0.3 * nrm(p.card.sub.balance || 60))) * dt;
          par = clamp(par, -maxPar, maxPar);
          const pl = len(perpX, perpY), maxPerp = turn * dt / (1 + 0.32 * Math.pow(sp / Math.max(1, p.sprintMax), 2));
          if (pl > maxPerp) { perpX *= maxPerp / pl; perpY *= maxPerp / pl; }
          p.vx += par * ux + perpX; p.vy += par * uy + perpY;
        } else {
          const l = len(dvx, dvy), m = acc * dt;
          if (l > m) { dvx *= m / l; dvy *= m / l; }
          p.vx += dvx; p.vy += dvy;
        }
        if (this.hx >= 4 && !rush && !p.isGK) {     // v418: weight. The push builds up and fades over a few hundredths instead of switching on and off, so runs, cuts and stops flow into each other (shorter for the man you control)
          const k = 1 - Math.exp(-dt / (this.ctlOf(p) ? 0.04 : 0.09)), ax = p.vx - vx0, ay = p.vy - vy0; p.jx = (p.jx || 0) + (ax - (p.jx || 0)) * k; p.jy = (p.jy || 0) + (ay - (p.jy || 0)) * k; p.vx = vx0 + p.jx; p.vy = vy0 + p.jy;
        }
      }
      if (p.tackleT > 0) { p.tackleT -= dt; p.vx *= (1 - 4 * dt); p.vy *= (1 - 4 * dt); }
      if (!p.diveMove && !(p.cool.slide > 0) && !p.isGK) { const v2 = len(p.vx, p.vy); if (v2 > VCAP) { p.vx *= VCAP / v2; p.vy *= VCAP / v2; } }   // 29 km/h is the fastest anyone runs (slides and dives are not running)
      if (this.hx >= 41 && this.phase === 'play' && !this.sp && !this.ctlOf(p) && this.isBack(p) && !(p._smGo && p._smGo.sm)) { const d9 = this.teams[p.team].dir, dep = (p.x - (d9 > 0 ? 0 : PITCH_W)) * d9, lim = this.hx < 42 || this.ball.owner === p || this.ball.passTo && this.ball.passTo.p === p ? PITCH_W / 2 - 1.2 : PITCH_W * (!this.ball.owner && dist(p, this.ball) < 9 ? 0.46 : 0.4); if (dep > lim - 2.5 && p.vx * d9 > 0) p.vx *= Math.max(0, (lim - dep) / 2.5); if (dep > lim + 0.3) p.vx = -d9 * Math.min(6, 1.5 + (dep - lim)); }      /* v482: he stops at the halfway line */
      if (this.hx >= 42 && this.phase === 'play' && !this.sp && !(this.spAfter && this.t < this.spAfter.until) && !this.ctlOf(p) && this.ball.owner !== p && !(this.ball.passTo && this.ball.passTo.p === p) && !(!this.ball.owner && dist(p, this.ball) < 8) && !(p._smGo && p._smGo.sm) && p.cool.stun <= 0 && this.isUp(p)) { const d9 = this.teams[p.team].dir, dep = (p.x - (d9 > 0 ? 0 : PITCH_W)) * d9, lim = PITCH_W * 0.5; if (dep < lim + 2.5 && p.vx * d9 < 0) p.vx *= Math.max(0, (dep - lim) / 2.5); if (dep < lim - 0.3) { p.vx = d9 * Math.max(p.vx * d9, Math.min(6, 1.5 + (lim - dep))); } }      /* v483: strikers, wingers and attacking midfielders never drop into their own half */
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = clamp(p.x, -2, PITCH_W + 2); p.y = clamp(p.y, -2, PITCH_H + 2);
      const sp2 = len(p.vx, p.vy);
      if (sp2 > 0.3 && p.cool.slide <= 0) {
        // the body turns toward the direction of travel at a rate set by agility and balance (smooth, weighty turns, not snaps)
        const nx = p.vx / sp2, ny = p.vy / sp2, f = 1 - Math.exp(-(9 + 16 * p.agil) * dt);
        let qx = p.fx + (nx - p.fx) * f, qy = p.fy + (ny - p.fy) * f;
        if (qx * qx + qy * qy < 0.04) { qx = -p.fy * 0.3 + nx * 0.1; qy = p.fx * 0.3 + ny * 0.1; }      // a full about-turn swings round instead of collapsing
        const ql = len(qx, qy) || 1; p.fx = qx / ql; p.fy = qy / ql;
      }
      else if (this.hx && !p.isGK && b.owner !== p && this.phase === 'play' && p.cool.kick <= 0 && !p.skill) {   // v413: standing players watch the ball
        const lx = b.x - p.x, ly = b.y - p.y, ll = len(lx, ly); if (ll > 1) { const f = 1 - Math.exp(-5 * dt); let qx = p.fx + (lx / ll - p.fx) * f, qy = p.fy + (ly / ll - p.fy) * f; const ql = len(qx, qy); if (ql > 0.2) { p.fx = qx / ql; p.fy = qy / ql; } } }
      p.moveT = sp2 > 1 ? p.moveT + dt : 0;
      p.anim += sp2 * dt;
      const g0 = p.gait || 0;
      p.gait = (g0 + sp2 * dt / (1.15 + (this.hx >= 21 ? 0.4 : 0.3) * sp2)) % 1;   // gait phase: one cycle = two steps, longer strides when faster
      if (!frozen && b.owner === p && g0 < 0.47 && p.gait >= 0.47) { p._tn = (p._tn || 0) + 1; this.touch(p, sp2); }
      // stamina
      this.moodTick(p, dt);
      const st = p.card.sub.stamina || 70;
      if (p.sprinting && sp2 > p.jogMax * 0.9) p.stamina -= dt * (this.cfg.long ? 90 / this.halfSeconds : 1) * (1.75 - 1.2 * nrm(st)) * (1 - 0.6 * (p.pf['Relentless'] || 0)) * (p.tr.has('dur') ? 0.8 : p.tr.has('frg') ? 1.25 : 1) * (p.tr.has('sub') && (parseInt(this.minute(), 10) < 70) ? 0.6 : 1) * 3.6 * (b.owner === p ? 1.4 : 1);   // sprinting (and sprinting with the ball) is expensive
      else if (b.owner === p && sp2 > 2) p.stamina -= dt * (1.0 - 0.55 * nrm(st)) * (1 - 0.5 * (p.pf['Relentless'] || 0));   // dribbling at a jog still wears him down
      else p.stamina += dt * (sp2 > 3 ? 0.7 : 1.2);
      if (!this.ctlOf(p)) p.stamina = 100;                                                           // the AI never tires
      p.stamina = clamp(p.stamina, 0, 100);
      // Rapid+ trail + Quick Step+ dust (visual only)
      if (!this.headless) {
        p.trailT -= dt;
        if (p.rbT > 0 && p.sprinting && sp2 > p.jogMax && p.trailT <= 0) { p.trail.push({ x: p.x, y: p.y, life: 0.3, t: 0 }); p.trailT = 0.04; }
        p.trail.forEach(q => { q.t += dt; }); p.trail = p.trail.filter(q => q.t < q.life);
        if (p.qbT > 0 && p.moveT > 0 && p.moveT < 0.25 && this.rng() < 0.5) this.fx({ type: 'dust', x: p.x - p.fx, y: p.y + 0.5, life: 0.4 });
      }
    });
  };

  /**
   * 3D bodies: every player is a solid cylinder (0.42 m radius). Overlapping players are pushed apart, the
   * heavier (stronger) one moves less, and their velocities along the contact exchange momentum. A hard run
   * into the ball carrier can knock him off the ball, depending on speed, Strength and Balance.
   */
  const BODY_R = 0.42;
  /** Physical presence, 0..1: Strength first, then Balance, Aggression, Stamina and Jumping. Decides who wins a shoulder-to-shoulder battle. */
  P.bullyPower = function (p) {
    if (p._bp == null) {
      const s = p.card.sub;
      p._bp = clamp(0.5 * nrm(s.strength) + 0.2 * nrm(s.balance) + 0.15 * nrm(s.aggression) + 0.1 * nrm(s.stamina) + 0.05 * nrm(s.jumping) + 0.08 * (p.pf['Bruiser'] || 0) + 0.06 * (p.pf['Enforcer'] || 0) + (p.tr.has('stp') ? 0.03 : 0), 0, 1);
    }
    return p._bp;
  };
  /**
   * Running shoulder to shoulder (side by side, bodies touching, opposing teams): the physically stronger player leans on the other and
   * drives him sideways and off his line, slowing him; the bigger the gap in Strength / Balance / Aggression the harder it is. A carrier who is
   * the weaker one gets shouldered off the ball; the stronger one holds his man off. A big gap can send the weaker man stumbling.
   */
  P.shoulder = function (a, c, d, dx, dy, dt) {
    const sa = len(a.vx, a.vy), sc = len(c.vx, c.vy);
    if (Math.max(sa, sc) < 1.5) return;
    const mx = a.vx + c.vx, my = a.vy + c.vy, ml = len(mx, my) || 1;
    if (Math.abs((dx * mx + dy * my) / (d * ml)) > 0.65) return;           // one is in front of the other: that is a collision or a tackle, not a shoulder battle
    const diff = this.bullyPower(a) - this.bullyPower(c), k = Math.abs(diff) - 0.04;
    if (k <= 0) return;
    const strong = diff > 0 ? a : c, weak = diff > 0 ? c : a, sx = (weak.x - strong.x) / d, sy = (weak.y - strong.y) / d;
    weak.vx += sx * 22 * k * dt; weak.vy += sy * 22 * k * dt;                  // the stronger man is never moved by the weaker one
    weak.vx *= 1 - 1.4 * k * dt; weak.vy *= 1 - 1.4 * k * dt;
    const b = this.ball;
    if (b.owner === weak && !(weak.bumpT && this.t - weak.bumpT < 0.9) && this.rng() < clamp(2.2 * (k - 0.02), 0, 1.4) * dt) {
      weak.bumpT = this.t; weak.cool.stun = Math.max(weak.cool.stun, 0.3);
      const ang = Math.atan2(sy, sx) + (this.rng() - 0.5) * 1.2;
      this.kick(strong, Math.cos(ang) * 4, Math.sin(ang) * 4, 0.5, 0, null); strong.cool.kick = 0; b.noPick = weak; b.noPickT = 0.35;
      this.fx({ type: 'text', x: weak.x, y: weak.y - 2, text: 'SHOULDERED OFF!', color: '#ffb040', life: 0.8 });
    } else if (k > 0.3 && !(weak.bumpT && this.t - weak.bumpT < 1.2) && this.rng() < 0.5 * k * dt) {
      weak.bumpT = this.t; weak.cool.stun = Math.max(weak.cool.stun, 0.35);
    }
  };
  P.collidePlayers = function (dt) {
    const ps = this.players, b = this.ball;
    for (let i = 0; i < ps.length; i++) for (let k = i + 1; k < ps.length; k++) {
      const a = ps[i], c = ps[k], R = BODY_R * 2 + (this.hx >= 15 && a.team !== c.team ? 0.14 : 0);
      if (a.cool.stun > 0.5 || c.cool.stun > 0.5) continue;                 // bodies on the grass don't block
      let dx = c.x - a.x, dy = c.y - a.y; const d2 = dx * dx + dy * dy;
      if (dt && a.team !== c.team && d2 < (R + 0.9) * (R + 0.9) && d2 > 1e-6 && !a.isGK && !c.isGK) this.shoulder(a, c, Math.sqrt(d2), dx, dy, dt);
      if (d2 >= R * R) continue;
      // Stable pair-index normal also separates coincident bodies without randomness.
      if (d2 < 1e-6) { const angle = (i * 31 + k * 17) * 2.39996; dx = Math.cos(angle) * 0.001; dy = Math.sin(angle) * 0.001; }

      const d = Math.max(0.001, Math.hypot(dx, dy)), ov = R - d;
      let ma = a.mass || 75, mc = c.mass || 75;
      if (a.team !== c.team && !a.isGK && !c.isGK) { const gap = this.bullyPower(a) - this.bullyPower(c); if (gap > 0.05) ma *= 1 + Math.min(6, gap * 25); else if (gap < -0.05) mc *= 1 + Math.min(6, -gap * 25); }   // a stronger player cannot be bodied off by a weaker one
      const mt = ma + mc;
      dx /= d; dy /= d;
      a.x -= dx * ov * mc / mt; a.y -= dy * ov * mc / mt; c.x += dx * ov * ma / mt; c.y += dy * ov * ma / mt;
      const vn = (c.vx - a.vx) * dx + (c.vy - a.vy) * dy;
      if (vn >= 0) continue;
      const imp = Math.min(8, -1.08 * vn) / (1 / ma + 1 / mc);
      a.vx -= imp / ma * dx; a.vy -= imp / ma * dy; c.vx += imp / mc * dx; c.vy += imp / mc * dy;
      // shoulder to shoulder with the ball carrier
      const car = b.owner === a ? a : b.owner === c ? c : null, hit = car === a ? c : a;
      if (!car || hit.team === car.team || this.gkSafe(car) || -vn < 3.4 || (car.bumpT && this.t - car.bumpT < 0.8)) continue;
      car.bumpT = this.t;
      const cs = car.card.sub, hs = hit.card.sub;
      if ((hit.fx * car.fx + hit.fy * car.fy) > 0.35 && ((car.x - hit.x) * car.fx + (car.y - hit.y) * car.fy) > 0) continue;   // nobody bodies the ball off a carrier from behind
      if (this.bullyPower(car) >= this.bullyPower(hit) - 0.02) continue;                     // a carrier at least as strong cannot be bumped off the ball
      const pLose = clamp(0.12 + (-vn - 3.4) * 0.1 + ((hs.strength || 60) - (cs.strength || 60)) / 90 - ((cs.balance || 60) - 60) / 160, 0.03, 0.75);
      if (this.rng() < pLose) {
        car.cool.stun = 0.4;
        const ang = Math.atan2(car.vy, car.vx) + (this.rng() - 0.5) * 1.6;
        this.kick(hit, Math.cos(ang) * 4.5, Math.sin(ang) * 4.5, 0.6, 0, null); hit.cool.kick = 0; b.noPick = car; b.noPickT = 0.35;
        this.fx({ type: 'text', x: car.x, y: car.y - 2, text: 'BUMP!', color: '#ffb040', life: 0.7 });
      }
    }
  };

  /** Each dribbling touch at full sprint: poor Ball Control / Dribbling knocks the ball too far ahead (anyone can steal it). */
  P.touch = function (p, sp) {
    if (!p.sprinting || sp < p.jogMax * 0.95) return;
    const c = nrm(((p.card.sub.ballControl || 60) + (p.card.sub.dribbling || 60)) / 2);
    if (this.rng() > 0.22 * Math.pow(1 - c, 2)) return;
    const b = this.ball, k = sp + 2.5 + this.rng() * 2;
    b.owner = null; b.last = p; b.vx = p.fx * k; b.vy = p.fy * k; b.vz = 0; b.noPick = p; b.noPickT = 0.28; b.passTo = null;
    if (this.ctlOf(p)) { p.cool.rush = 1.5; p.autoUntil = this.t + (this.hx >= 25 ? 0.8 : 1.6); }                  // the AI sprints him onto the ball before you get him back
    p.cool.trap = 0.4;
    this.fx({ type: 'text', x: p.x, y: p.y - 2, text: 'HEAVY TOUCH', color: '#ffd0a0', life: 0.6 });
  };

  /**
   * Dribbling: the ball is carried a touch ahead of the feet and eased onto that spot, so it swings round smoothly through turns
   * instead of snapping. Faster running pushes it further out; the feet alternate it a little to either side. `snap` = set pieces.
   */
  /** v451 (JODIO): how far the last touch sent the ball in front of him, in metres. Good feet and Technical: short touches, the ball stays with him. Poor feet at full speed: big ones, and he runs after it. */
  P.pushOut = function (o, sp) {
    const c = this.ctlOf(o), T = o.pf['Technical'] || 0; if (o.isGK || o.skill || o._sw || o._pl || o._runUp || this.lkC && this.lkC[o.team] || c && (c.strike || c.hold) || sp < 1.5) { o._pa = (o._pa || 0) * 0.86; return o._pa; }
    const tc = nrm(((o.card.sub.ballControl || 60) + (o.card.sub.dribbling || 60)) / 2), fast = clamp((sp - o.jogMax) / Math.max(1, o.sprintMax - o.jogMax), 0, 1); let A = (0.25 + 0.35 * (1 - tc)) * (1 - fast) + (0.55 + 1.5 * Math.pow(1 - tc, 0.8)) * fast; if (T) A *= T > 1.5 ? 0.4 : 0.6;
    const u = (((o.gait || 0) - 0.47 + 1) % 1), w = A > 1.05 ? ((o._tn & 1) + u) / 2 : u; const want = A * 4 * w * (1 - w); o._pa = (o._pa || 0) + (want - (o._pa || 0)) * 0.3; return o._pa;
  };
  P.stickBall = function (dt, snap) {
    const b = this.ball, o = b.owner;
    if (!o) return;
    const sp = len(o.vx, o.vy), k = clamp(sp / Math.max(1, o.sprintMax), 0, 1);
    const beat = Math.floor((o.gait || 0) * 2);
    const cadence = Math.max(0.16, 0.42 - k * 0.22);
    const settling = o.firstTouch && o.firstTouch.until > this.t ? Math.min(0.12, o.firstTouch.offset) : 0;
    const lead = 0.48 + k * 0.28 + settling + (this.hx >= 21 && !snap ? this.pushOut(o, sp) : 0), far9 = this.hx >= 21 ? 2.6 : 0.95;
    const targetX = o.x + o.fx * lead + (o.skOx || 0), targetY = o.y + o.fy * lead + (o.skOy || 0);
    const previousX = b.x, previousY = b.y;
    // Control responds every step; stride cadence controls animation only.
    const blend = snap || !dt || o.skill || !o.dribbleTouch ? 1 : 1 - Math.exp(-dt / 0.025);
    b.x += (targetX - b.x) * blend; b.y += (targetY - b.y) * blend;
    const distance = Math.hypot(b.x - o.x, b.y - o.y);
    if (distance > far9 && !o.skill) {
      b.x = o.x + (b.x - o.x) * far9 / distance; b.y = o.y + (b.y - o.y) * far9 / distance;
    }
    if (this.hx >= 21 && distance > 1.25 && !o.skill && this.phase === 'play' && !this.sp && this.tk % 3 === 0) for (const q of this.players) if (q.team !== o.team && !q.isGK && !(q.cool.stun > 0) && !(q.cool.fooled > 0) && (q.x - b.x) ** 2 + (q.y - b.y) ** 2 < 0.5 && !this.gkSafe(o)) { if (this.rng() < 0.3) { this.giveBall(q); return; } break; }      // v451: a heavy touch can be nicked off him
    b.vx = dt ? (b.x - previousX) / dt : o.vx; b.vy = dt ? (b.y - previousY) / dt : o.vy;
    if (!o.dribbleTouch || snap || beat !== o.dribbleTouch.beat && this.t - o.dribbleTouch.time >= cadence * 0.65
        || this.t - o.dribbleTouch.time >= cadence) {
      o.dribbleTouch = { time: this.t, beat }; this.contactEvent(o, 'touch');
    }
    b.z = 0; b.vz = 0;
  };

  P.updateBall = function (dt) {
    const b = this.ball;
    if (b.noPickT > 0) { b.noPickT -= dt; if (b.noPickT <= 0) b.noPick = null; }
    if (b.owner) { const g8 = this.hx >= 28 && b.owner.isGK && this.phase === 'play' ? b.owner : null; if (g8) this.gkLine(g8); this.stickBall(dt); if (g8) this.gkLine(g8); return; }
    dt *= this.bk;      // v463 (JODIO): a free ball flies the same path, half as fast again
    // sidespin bends the flight path (Magnus force perpendicular to the velocity: it rotates the heading at a rate set by the spin,
    // so a curler swerves more late in its flight as drag slows it); a rolling ball is barely deflected. It bleeds off with time and a heavier air.
    if (b.spin) {
      const air = b.z > 0.05 || b.vz > 0 ? 1 : 0.3;
      const a = b.spin * this.ballM.magnus * air * dt, c = Math.cos(a), s = Math.sin(a);
      const vx = b.vx * c - b.vy * s; b.vy = b.vx * s + b.vy * c; b.vx = vx;
      b.spin *= (1 - 0.5 * dt);
    }
    const kn = b.shot && b.shot.kn; if (kn && b.z > 0.05) {      // the knuckleball: little side pushes that turn round, and a late drop
      const t = this.t - kn.t0, sp = len(b.vx, b.vy); if (sp > 12) { const a = kn.a * Math.sin(kn.w * t + kn.p) * clamp(t * 5, 0, 1) * dt, c = Math.cos(a), sn = Math.sin(a), vx = b.vx * c - b.vy * sn; b.vy = b.vx * sn + b.vy * c; b.vx = vx; b.vz += (Math.sin(kn.w * 1.3 * t + kn.p * 2) * 2.2 - clamp((t - 0.35) * 6, 0, 3.2)) * dt; } }
    if (b.tspin) b.tspin *= (1 - 0.35 * dt);
    // a pass in flight bends a little towards its receiver, so it stays on target when he changes direction
    if (b.passTo && !b.shot && !(this.hx >= 8 && b.passTo.thru) && b.passTo.p && b.z < 1.2 && b.passTo.p !== b.last && b.last && this.ctlOf(b.last)) {   // human passes only
      const tg = b.passTo.p, sp = len(b.vx, b.vy);
      if (sp > 4) {
        const tt = Math.min(1.2, dist(tg, b) / sp), px = tg.x + tg.vx * tt * 0.9, py = tg.y + tg.vy * tt * 0.9;
        let da = Math.atan2(py - b.y, px - b.x) - Math.atan2(b.vy, b.vx) - (b.passTo.cv ? b.spin * this.ballM.magnus * 0.3 * tt * 0.5 : 0);      // v438: a curled pass keeps its bend, the arc as a whole is steered to him
         da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) < 0.7) {
          const st = clamp(da, -2.6 * dt, 2.6 * dt), c = Math.cos(st), s2 = Math.sin(st), vx = b.vx * c - b.vy * s2; b.vy = b.vx * s2 + b.vy * c; b.vx = vx;
          b.passTo.x = px; b.passTo.y = py;
        }
      }
    }
    if (this.hx >= 41) { if (b.shot && b.shot.gd) this.smGuide(); else if (b.smP) this.smHome(); }
    this.integrateBall3D(dt);
    if (!this.headless && b.trailType && len(b.vx, b.vy) > 5) { b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 16) b.trail.shift(); }
    else if (b.trail.length) b.trail.shift();
    if (len(b.vx, b.vy) < 5 && b.shot) b.shot = null;
    this.checkSave();
  };

  /* ------------------------- 3D ball physics ---------------------------
   * The ball is a real 3D body (x, y on the pitch, z = height):
   *   - gravity, quadratic air drag and spin (Magnus curve) while airborne;
   *   - bounces with restitution and turf friction, then rolling resistance;
   *   - collisions with the round posts and crossbar of both goals;
   *   - once over the line it is held by the net (back, sides and sloped roof),
   *     and every hit makes the net bulge (drawn by drawGoal3D).
   * Fast balls are integrated in sub-steps so a 30 m/s shot cannot tunnel
   * through a 12 cm post.
   * --------------------------------------------------------------------- */
  const BALL_R = 0.11, POST_R = 0.06, NET_DEPTH = 3.2, NET_TOP_BACK = 2.9;
  /** v223: where a struck ball crosses the goal line x = gx (no players, no randomness): the same spin, drag, dip, bounce and roll as updateBall / integrateBall3D. */
  P.curlCross = function (x, y, vx, vy, vz, spin, tspin, gx) {
    const mg = this.ballM.magnus, dg = this.ballM.drag, S = this.surf, h = 1 / 120, sgn = Math.sign(gx - x); let z = 0;
    for (let i = 0; i < 600; i++) {
      if (spin) { const a = spin * mg * (z > 0.05 || vz > 0 ? 1 : 0.3) * h, c = Math.cos(a), sn = Math.sin(a), nx = vx * c - vy * sn; vy = vx * sn + vy * c; vx = nx; spin *= 1 - 0.5 * h; }
      if (tspin) tspin *= 1 - 0.35 * h;
      if (z > 0 || vz > 0) {
        const v = Math.sqrt(vx * vx + vy * vy + vz * vz), k = 0.0125 * dg * v; vx -= k * vx * h; vy -= k * vy * h; vz -= (9.81 + k * vz) * h;
        if (tspin) vz -= 0.12 * mg * tspin * Math.sqrt(vx * vx + vy * vy) * h;
        z += vz * h;
        if (z <= 0) { z = 0; if (vz < -0.9) { const g = S.grip, hk = 1 - 0.07 * g + (S.slick ? 0.035 : 0) + 0.06 * (tspin || 0) * g, hs = Math.sqrt(vx * vx + vy * vy); vz = -vz * 0.7 * S.bounce * this.ballM.bounce;
          if (hs > 0.01) { const nx = -vy / hs, ny = vx / hs, sd = spin * 0.7 * g; vx = vx * hk + nx * sd; vy = vy * hk + ny * sd; } spin *= 0.7; tspin *= 0.4; } else vz = 0; }
      } else { const rf = S.roll, sp = Math.sqrt(vx * vx + vy * vy), ns = Math.max(0, sp * (1 - 0.6 * rf * h) - 0.8 * rf * h); if (ns < 0.15) return null; vx *= ns / sp; vy *= ns / sp; }
      const px = x; x += vx * h; y += vy * h;
      if ((x - gx) * sgn >= 0) { const f = (gx - px) / ((x - px) || 1e-9); return y - vy * h * (1 - f); }
    }
    return null;
  };

  P.integrateBall3D = function (dt) {
    const b = this.ball;
    const sp3 = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    const steps = clamp(Math.ceil(sp3 * dt / 0.08), 1, 8), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (b.z > 0 || b.vz > 0) {
        // airborne: gravity + quadratic drag (k = rho*Cd*A / 2m for a size-5 ball)
        const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), k = 0.0125 * this.ballM.drag * v;
        b.vx -= k * b.vx * h; b.vy -= k * b.vy * h; b.vz -= (9.81 + k * b.vz) * h;
        // Magnus lift / dip from top- and backspin: topspin drags the ball down (a dipping volley), backspin holds it up (a chip that floats and stops)
        if (b.tspin) b.vz -= 0.12 * this.ballM.magnus * b.tspin * Math.sqrt(b.vx * b.vx + b.vy * b.vy) * h;
        b.z += b.vz * h;
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -0.9) {
            // the bounce: restitution from the ball and the turf, grip from the surface. Wet turf skids the ball on (it keeps and even gains
            // pace), spin kicks it forward (topspin) or checks it (backspin) and sideways (sidespin); a worn pitch throws it off line.
            const S = this.surf, g = S.grip, tsp = b.tspin || 0;
            b.vz = -b.vz * 0.7 * S.bounce * this.ballM.bounce;
            const hk = 1 - 0.07 * g + (S.slick ? 0.035 : 0) + 0.06 * tsp * g;
            const hs = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
            if (hs > 0.01) { const nx = -b.vy / hs, ny = b.vx / hs, side = b.spin * 0.7 * g; b.vx = b.vx * hk + nx * side; b.vy = b.vy * hk + ny * side; }
            if (S.irr && -b.vz > -1) { b.vx += this.gauss() * S.irr * Math.min(8, hs) * 0.5; b.vy += this.gauss() * S.irr * Math.min(8, hs) * 0.5; b.vz *= 1 + this.gauss() * S.irr * 0.6; }
            b.spin *= 0.7; if (b.tspin) b.tspin *= 0.4;
          } else b.vz = 0;
        }
      } else {
        // rolling resistance: proportional drag + a constant decel (feels like real turf)
        const rf = this.surf.roll, sp = len(b.vx, b.vy), ns = Math.max(0, sp * (1 - 0.6 * rf * h) - 0.8 * rf * h);
        if (ns < 0.15) { b.vx = 0; b.vy = 0; } else { b.vx *= ns / sp; b.vy *= ns / sp; }
      }
      b.x += b.vx * h; b.y += b.vy * h;
      this.frameCollide();
      if (b.inNet != null) this.netCollide(b.inNet, h);
    }
  };

  /** Bounce off posts (vertical cylinders) and crossbars (horizontal cylinders). */
  P.frameCollide = function () {
    const b = this.ball, R = BALL_R + POST_R;
    if (b.x > 3 && b.x < PITCH_W - 3) return;
    [0, PITCH_W].forEach(gx => {
      // posts
      [PH2 - GOAL_HALF, PH2 + GOAL_HALF].forEach(py => {
        const dx = b.x - gx, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy);
        if (d < R && d > 1e-4 && b.z < GOAL_H) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; this.woodwork('POST', -vn); }
          b.x = gx + nx * R; b.y = py + ny * R;
        }
      });
      // crossbar
      if (Math.abs(b.y - PH2) < GOAL_HALF) {
        const dx = b.x - gx, dz = b.z - GOAL_H, d = Math.sqrt(dx * dx + dz * dz);
        if (d < R && d > 1e-4) {
          const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
          if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; this.woodwork('BAR', -vn); }
          b.x = gx + nx * R; b.z = GOAL_H + nz * R;
        }
      }
    });
  };
  P.woodwork = function (what, speed) {
    const b = this.ball;
    if (b.shot) b.shot.saveChecked = true;
    if (speed < 3 || (this._woodT && this.t - this._woodT < 0.3)) return;
    this._woodT = this.t;
    this.say(what === 'POST' ? 'OFF THE POST!' : 'OFF THE BAR!');
    if (b.last) this.ev('post', b.last, {});
    this.event((what === 'POST' ? 'Hit the post' : 'Hit the bar') + (b.last ? ' - ' + b.last.card.name : ''), 'woodwork');
    this.fx({ type: 'text', x: b.x, y: b.y - 2, text: 'CLANG!', color: '#ffffff', life: 0.8 });
    this.fx({ type: 'shake', life: 0.2 });
  };

  /**
   * Keep the ball inside the net after it crosses the line. The net is soft: the ball sinks into the back, the side
   * netting and the roof against a heavily damped spring (it stretches up to ~0.5 m and soaks up almost all of the
   * ball's speed, so the ball drops into the goal). The cloth mesh (stepNets) is pushed by the ball and drawn by drawGoal3D.
   */
    function netStretch(net, index, normal, hit) {
      if (!hit || hit.side !== net.side || hit.t < 0 || hit.t > 2.5 || net.pin[index]) return 0;
      const k = index * 3, q = net.p0;
      const dx = q[k] - hit.x, dy = q[k + 1] - hit.y, dz = q[k + 2] - hit.z;
      const along = dx * normal[0] + dy * normal[1] + dz * normal[2];
      const radial = Math.max(0, dx * dx + dy * dy + dz * dz - along * along);
      const local = Math.exp(-radial / 1.5) * Math.exp(-along * along / 1.8);
      const age = hit.t;
      const pulse = (1 - Math.exp(-age * 32)) * Math.exp(-age * 2.4) * (1 + 0.2 * Math.sin(age * 18));
      return 9.6 * (0.55 + 0.45 * hit.s) * local * pulse;
    }
    /** v415: the same hit on a fine mesh: a pocket that grows out from the ball, a wave that runs to the ropes and comes back, then a slow settle. x, y, z = the resting point, edge = 0 on the frame .. 1 inside. */
    RUT.netWave = function (x, y, z, nrm, hit, edge) {
      const a = hit.t; if (a < 0 || a > 2.6 || edge <= 0) return 0; const dx = x - hit.x, dy = y - hit.y, dz = z - hit.z, al = dx * nrm[0] + dy * nrm[1] + dz * nrm[2], r2 = Math.max(0, dx * dx + dy * dy + dz * dz - al * al), r = Math.sqrt(r2), s = 0.45 + 0.55 * hit.s, near = Math.exp(-al * al / 2.6);
      const pocket = 2.5 * s * Math.exp(-r2 / (0.5 + 2.6 * Math.min(1, a * 4))) * (1 - Math.exp(-a * 26)) * (a < 0.22 ? 1 : Math.exp(-(a - 0.22) * 2.6) * (1 + 0.28 * Math.sin((a - 0.22) * 13)));
      const wave = 0.42 * s * Math.sin(r * 2.6 - a * 13) * Math.exp(-a * 1.7) * Math.exp(-r * 0.22) * Math.min(1, a * 9) * Math.min(1, Math.max(0, a * 11 - r));
      return (pocket * Math.pow(edge, 0.55) + wave * edge) * near;
    };
  RUT.netStretch = netStretch;
  const NET_K = 1500, NET_C = 66, NET_MAX = 0.55;
  P.netCollide = function (side, h) {
    const b = this.ball, dir = side ? 1 : -1, gx = side ? PITCH_W : 0;
    h = h || 1 / 60;
    const depth = (b.x - gx) * dir;                       // metres behind the goal line
    if (depth < 0) return;
    const hit = (y, z, s) => { if (s > 1.5 && !(this.netHit && this.netHit.t < 0.25)) this.netHit = { side, x: b.x, y, z, t: 0, s: Math.min(1, s / 18) }; };
    const soft = (pen, v, max) => {                       // returns the velocity change along the outward normal
      if (pen > max) return { clamp: true };
      return { dv: -(NET_K * pen + NET_C * v) * h };
    };
    // back of the net
    const pb = depth - (NET_DEPTH - BALL_R);
    if (pb > 0) {
      const vo = b.vx * dir; hit(b.y, b.z, vo);
      const r = soft(pb, vo, NET_MAX);
      if (r.clamp) { b.x = gx + dir * (NET_DEPTH - BALL_R + NET_MAX); if (vo > 0) b.vx = -vo * 0.15 * dir; }
      else b.vx += dir * r.dv;
      b.vy *= 1 - 4 * h; b.vz *= 1 - 2 * h; b.spin = 0;   // the mesh grips the ball
    }
    // side netting
    const lim = GOAL_HALF - BALL_R, ps = Math.abs(b.y - PH2) - lim;
    if (ps > 0) {
      const sg = Math.sign(b.y - PH2), vo = b.vy * sg; hit(b.y, b.z, vo);
      const r = soft(ps, vo, 0.4);
      if (r.clamp) { b.y = PH2 + sg * (lim + 0.4); if (vo > 0) b.vy = -vo * 0.15 * sg; }
      else b.vy += sg * r.dv;
      b.vx *= 1 - 3 * h;
    }
    // sloped roof
    const roof = GOAL_H + (NET_TOP_BACK - GOAL_H) * clamp(depth / NET_DEPTH, 0, 1) - BALL_R, pr = b.z - roof;
    if (pr > 0) {
      hit(b.y, b.z, b.vz);
      const r = soft(pr, b.vz, 0.4);
      if (r.clamp) { b.z = roof + 0.4; if (b.vz > 0) b.vz = -b.vz * 0.15; }
      else b.vz += r.dv;
    }
  };

  /* --------------------------- cloth nets ---------------------------------
   * Each goal has a Verlet cloth: back, roof and two side panels, every panel edge tied to the frame, interior knots
   * free. Links only resist stretching (a little slack, so the net hangs), gravity pulls the knots down, and the ball
   * pushes knots outward along each panel's normal, so the net bulges around it and ripples back. It is purely visual:
   * it only runs when the match is rendered.
   * ------------------------------------------------------------------------ */
  function makeNet(side) {
    const dir = side ? 1 : -1, gx = side ? PITCH_W : 0, y1 = PH2 - GOAL_HALF, y2 = PH2 + GOAL_HALF;
    const P0 = [], pin = [], links = [], panels = [];
    const add = (x, y, z, pinned) => { P0.push(x, y, z); pin.push(pinned ? 1 : 0); return pin.length - 1; };
    const panel = (name, nu, nv, f, normal) => {
      const idx = [];
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = f(u / nu, v / nv); idx.push(add(q[0], q[1], q[2], u === 0 || v === 0 || u === nu || v === nv)); }
      const at = (u, v) => idx[v * (nu + 1) + u];
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
        if (u < nu) links.push(at(u, v), at(u + 1, v)); if (v < nv) links.push(at(u, v), at(u, v + 1));
      }
      panels.push({ name, nu, nv, at, normal });
    };
    const roofZ = t => GOAL_H + (NET_TOP_BACK - GOAL_H) * t;
    panel('back', 16, 6, (u, v) => [gx + dir * NET_DEPTH, y1 + (y2 - y1) * u, NET_TOP_BACK * v], [dir, 0, 0]);
    panel('roof', 16, 5, (u, v) => [gx + dir * NET_DEPTH * v, y1 + (y2 - y1) * u, roofZ(v)], [dir * 0.174, 0, 0.985]);
    panel('far', 6, 6, (u, v) => [gx + dir * NET_DEPTH * u, y1, roofZ(u) * v], [0, -1, 0]);
    panel('near', 6, 6, (u, v) => [gx + dir * NET_DEPTH * u, y2, roofZ(u) * v], [0, 1, 0]);
    const pos = Float32Array.from(P0), prev = Float32Array.from(P0), rest = [];
    for (let i = 0; i < links.length; i += 2) {
      const a = links[i] * 3, c = links[i + 1] * 3;
      rest.push(1.03 * Math.hypot(P0[a] - P0[c], P0[a + 1] - P0[c + 1], P0[a + 2] - P0[c + 2]));   // 3% slack
    }
    return { side, pos, prev, pin, links, rest, panels, awake: 120, p0: Float32Array.from(P0) };
  }

  P.stepNets = function (dt) {
    if (!this.nets) this.nets = [makeNet(0), makeNet(1)];
    const b = this.ball;
    this.nets.forEach(net => {
      const gx = net.side ? PITCH_W : 0, near = Math.abs(b.x - gx) < NET_DEPTH + 1.5 && Math.abs(b.y - PH2) < GOAL_HALF + 1.5;
      if (near && b.inNet === net.side) net.awake = 120;
      if (net.awake <= 0) return;
      net.awake--;
      const { pos, prev, pin, links, rest } = net, n = pin.length, g = -9.81 * 0.35 * dt * dt;
      for (let i = 0; i < n; i++) {
        if (pin[i]) continue;
        const k = i * 3;
        for (let a = 0; a < 3; a++) { const v = (pos[k + a] - prev[k + a]) * 0.965; prev[k + a] = pos[k + a]; pos[k + a] += v; }
        pos[k + 2] += g;
      }
      // the ball pushes knots outward (only once it is inside this goal)
      const RC = 0.32, ballIn = b.inNet === net.side;   // knots are ~0.5 m apart, so the ball pushes a 0.32 m patch
      for (let it = 0; it < 4; it++) {
        if (ballIn) net.panels.forEach(pl => {
          const nx = pl.normal[0], ny = pl.normal[1], nz = pl.normal[2];
          for (let v = 1; v < pl.nv; v++) for (let u = 1; u < pl.nu; u++) {
            const k = pl.at(u, v) * 3, rx = pos[k] - b.x, ry = pos[k + 1] - b.y, rz = pos[k + 2] - b.z;
            const along = rx * nx + ry * ny + rz * nz, px = rx - along * nx, py = ry - along * ny, pz = rz - along * nz;
            const perp2 = px * px + py * py + pz * pz;
            if (perp2 < RC * RC) { const need = Math.sqrt(RC * RC - perp2); if (along < need) { const d = need - along; pos[k] += nx * d; pos[k + 1] += ny * d; pos[k + 2] += nz * d; } }
          }
        });
        for (let l = 0, r = 0; l < links.length; l += 2, r++) {
          const i = links[l], j = links[l + 1], a = i * 3, c = j * 3;
          const dx = pos[c] - pos[a], dy = pos[c + 1] - pos[a + 1], dz = pos[c + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d <= rest[r] || d < 1e-6) continue;                 // a net only resists stretching
          const f = (d - rest[r]) / d, wi = pin[i] ? 0 : 1, wj = pin[j] ? 0 : 1, w = wi + wj; if (!w) continue;
          pos[a] += dx * f * wi / w; pos[a + 1] += dy * f * wi / w; pos[a + 2] += dz * f * wi / w;
          pos[c] -= dx * f * wj / w; pos[c + 1] -= dy * f * wj / w; pos[c + 2] -= dz * f * wj / w;
        }
      }
      for (let i = 0; i < n; i++) if (!pin[i] && pos[i * 3 + 2] < 0.02) pos[i * 3 + 2] = 0.02;   // rests on the grass
    });
  };

  /** Keeper save check — once per shot, when the ball enters the keeper's reach. */
  /** 0 for a keeper whose core stats average 90+, rising to 1 at 60: below 90 a keeper is beatable (shorter reach, slower reactions, fewer saves). */
  P.gkWeak = function (gk) {
    if (gk._weak == null) { const s = gk.card.sub; gk._weak = clamp((90 - ((s.gkDiving || 60) + (s.gkReflexes || 60) + (s.gkPositioning || 60) + (s.gkHandling || 60)) / 4) / 30, 0, 1); }
    return gk._weak;
  };
  const SAVE_CONTACT = 0.75;   // v343 (JODIO): the ball only bounces off the keeper when it reaches his body: a save needs the ball within this share of his reach
  /** v440 (JODIO): the keeper's body is solid. A slow ball that reaches him never rolls through him into the goal, beaten or not, standing or stretched out on the grass: he gathers it. A hard one that hits him square bounces off. */
  P.keeperBody = function () {
    const b = this.ball; if (b.owner || b.inNet || this.phase !== 'play') return false;
    const sp = len(b.vx, b.vy); if (sp > 26 || b.shot && (b.shot.sm === 1 || b.shot.sm === 3) && sp > 5) return false;
    for (const g of this.players) {
      if (!g.isGK || g.cool.stun > 0.3 || b.noPick === g || (b.last === g && sp > 6)) continue; const dir = this.teams[g.team].dir, gx = dir > 0 ? 0 : PITCH_W; if (Math.abs(g.x - gx) > 17 || b.vx * dir > -0.2 && sp > 1.5) continue;      // only a ball on its way to his goal
      const down = g.dvT != null && g.dvT > 0.12 && g.dvT < 1.45, L = down ? 1.5 * (g.dvSide || 1) : 0, y0 = Math.min(g.y, g.y + L), y1 = Math.max(g.y, g.y + L), d = len(b.x - g.x, b.y - clamp(b.y, y0, y1)), slow = sp < 13;
      if (d > (slow ? 0.85 : 0.5) || b.z > (down ? 1.5 : 2.1)) continue;
      const sh = b.shot; if (sh && sh.team !== g.team) { if (!sh.saveChecked) this.stats.onTarget[sh.team]++; this.ev('save', g, { by: sh.by }); }
      this.contactEvent(g, 'save', b.x - g.x, b.y - g.y); b.shot = null; b.sure = false;
      if (slow) { this.giveBall(g); if (!this.headless) this.say('SAFE HANDS!'); }
      else { b.vx = dir * (2 + 4 * this.rng()); b.vy = (Math.sign(b.y - g.y) || 1) * (4 + 4 * this.rng()); b.vz = 1.5 + this.rng(); b.spin = b.tspin = 0; b.last = g; b.noPick = g; b.noPickT = 0.4; b.trailType = null; b.passTo = null; if (!this.headless) this.say('GREAT SAVE ' + g.name + '!'); }
      return true;
    }
    return false;
  };
  P.checkSave = function () {
    const b = this.ball;
    if (this.hx >= 17 && this.keeperBody()) return;
    if (!b.shot || b.shot.saveChecked) return;
    const gk = this.players.find(p => p.isGK && p.team !== b.shot.team);
    if (!gk) return;                                                       // testing ground without a keeper
    const s = gk.card.sub;
    const diving = gk.dive && gk.dive.t > gk.dive.react, weak = this.gkWeak(gk);
    const reach = (this.ctls[gk.team] ? 0.5 : 0) + (this.tac[b.shot.team].gb > 1 && !this.ctlOf(b.shot.by) ? 1.3 : 0) - 0.4 * weak + (gk.tr.has('stk') ? 0.25 : 0) + 1.5 + 1.5 * nrm(s.gkDiving) + 0.55 * (gk.pf['Far Reach'] || 0) + (diving ? (1.0 + 0.8 * nrm(s.gkDiving)) * 1.3 : 0) + (b.shot && b.shot.fk ? 1.8 : 0) + (diving && b.z > 1.6 ? 0.6 : 0) + (clamp(((s.gkDiving || 0) + (s.gkReflexes || 0) + (s.gkPositioning || 0) + (s.gkHandling || 0)) / 4 - 89, 0, 10) / 10) * (0.8 + (diving ? 0.5 : 0));   // v251: a 90+ keeper reaches further and higher. v220 (JODIO): a high dive stretches further up into the top corners. v207: a free kick, set on his line: a fuller stretch. a full-stretch dive adds a body length
    const sh0 = b.shot.by.card, shoK = Math.max(sh0.face && sh0.face.sho || 0, sh0.sub.finishing || 0), k70 = gk.card.rating >= 92 && shoK >= gk.card.rating + 2;   // v286 (JODIO): a 92+ keeper against a shooter 2+ above him saves 70% and concedes 30%, vs anyone, under any rule
    const gl9 = this.teams[gk.team].dir > 0 ? 0 : PITCH_W, f9 = b.shot.far9 && Math.abs(b.x - gl9) < 1.8 && dist(gk, b) < 7 && b.z < GOAL_H && Math.abs(b.y - PH2) < GOAL_HALF;      // v468: he gets there
    if (!f9 && (dist(gk, b) > Math.max(1.0, reach * SAVE_CONTACT) + (k70 ? 3 : 0) || b.z > GOAL_H + 0.4 + (k70 ? 0.9 : 0.5 * clamp(((s.gkDiving || 0) + (s.gkReflexes || 0)) / 2 - 89, 0, 10) / 10))) return;
    const reactionReady = !gk.dive || gk.dive.t >= gk.dive.react;
    const contactReach = (diving ? 1.55 : 0.9) + 0.35 * nrm(s.gkDiving);
    const contactHeight = diving ? 2.6 : 2.05;
    if (!f9 && (!reactionReady || dist(gk, b) > contactReach || b.z > contactHeight)) return;
    this.contactEvent(gk, 'save', b.x - gk.x, b.y - gk.y);
    b.shot.saveChecked = true;
    const sp = len(b.vx, b.vy);
    if (this.hx >= 5 && b.shot.pen) {      // v419: right side or not, then how far into the corner, how high and how hard
      const w = clamp((Math.abs(b.y - PH2) / GOAL_HALF - 0.45) / 0.45, 0, 1), h = clamp((b.z - 1.4) / 1.3, 0, 1), q = clamp(0.61 + 0.5 * (nrm(((s.gkReflexes || 60) + (s.gkDiving || 60)) / 2) - 0.75) + (gk.tr.has('pks') ? 0.14 : 0) + (this.ctls[gk.team] ? 0.08 : 0) - 0.36 * w - 0.22 * h - 0.022 * (sp - 22), 0.08, 0.95);
      if (this.rng() >= q) { b.shot.beat = true; return; }
      this.pstEv('save', gk, gk.team); this.stats.onTarget[b.shot.team]++; this.fx({ type: 'text', x: gk.x, y: gk.y - 2, text: 'SAVED!', color: '#6fffa0', life: 1.2 }); this.say(gk.name + ' SAVES THE PENALTY'); b.shot = null;
      if (w < 0.35 && sp < 23) { this.giveBall(gk); return; } const o = this.teams[gk.team].dir, up = b.z > 1.3; b.vx = o * (3 + 5 * this.rng()); b.vy = (b.y > PH2 ? 1 : -1) * (6 + 6 * this.rng()); b.vz = up ? 3 + 2 * this.rng() : 1.5; b.spin = 0; b.last = gk; b.noPick = gk; b.noPickT = 0.5; return;
    }
    const shooterDist = dist(b.shot.by, gk);
    let p = 0.42 + (nrm(s.gkReflexes) - 0.62) * 1.4 - (sp - 22) / 32 + (gk.dive ? 0.1 - 0.12 * clamp(Math.abs(gk.dive.y - b.y) - 1, 0, 2) : -0.18);   // read the shot early and he gets a hand to it
    if (this.ctls[gk.team]) p += 0.14;                                        // v289 (JODIO): the keeper on the player's side is better overall
    p -= 0.16 * weak;                                                         // below 90 a keeper is beatable
    if (this.tac[b.shot.team].hot > 1 && !this.ctlOf(b.shot.by)) p -= HOT_SAVE * (this.tac[b.shot.team].hot - 1);                   // Top 5 Leagues finishers beat keepers more often
    if (this.tac[b.shot.team].elite && !this.ctlOf(b.shot.by)) p -= 0.14;                  // League A1 finishers beat keepers far more often
    if (!this.ctlOf(b.shot.by) && this.humSides && this.humSides.includes(gk.team)) p -= 0.07;   // v315 (JODIO): the opponent AI scores more against a real player
    if (b.shot.bk) p -= 0.3;                                                  // an 85+ finisher in the box places it
    if ((this.pressMask & 4) && this.pressT[b.shot.team] && !this.ctlOf(b.shot.by) && this.inBox(b.shot.by, 1 - b.shot.team)) p -= 0.45 * this.pressT[b.shot.team];   // v309: you keep winning, so their chances inside the box are finished better
    if (b.shot.fe) p -= 0.22 * b.shot.fe;                                     // v128 finisher edge
    if (b.shot.pen && gk.tr.has('pks')) p += 0.12;                           // penalty specialists
    if (b.shot.gte) p -= 0.14 + 0.1 * Math.min(2.3, b.shot.gte);                              // v254 Time Finisher / Range Finder: a clean, well placed strike
    { const rw = gtLv(gk, 'wall'); if (rw && (this.hx < 7 || this.gtRoll(gk, 'wall'))) { p += 0.12 + 0.1 * Math.min(2.4, rw); if (this.gtSure(gk, 'wall')) p = Math.max(p, 0.9); this.gtPop(gk, 'wall'); } if (gk._lkD > this.t) p += 0.13; if (gk._smK > this.t) { p += 0.3; if (!this.headless) this.fx({ type: 'text', x: gk.x, y: gk.y - 3, text: (gk._smKk === 'star' ? 'SPREAD!' : gk._smKk === 'finger' ? 'FINGERTIPS!' : gk._smKk === 'reflx' ? 'REFLEX!' : 'STRONG HANDS!'), color: '#9fe0ff', life: 1 }); } }   // v251 Reflex Wall
    if (shooterDist < 14) p += 0.1 * (gk.pf['Footwork'] || 0) + 0.06 * (gk.pf['1v1 Close Down'] || 0);
    if (b.trailType === 'power') p -= 0.08;
    if (b.trailType === 'finesse') p -= 0.05;
    // the physics-aware read: where the ball is against his reach, how fast it is, how it is spinning and how well it was struck
    const sh = b.shot, lat = Math.abs(b.y - gk.y), rr = lat / Math.max(0.5, reach);          // 0 = at his body, 1 = at the end of his fingertips
    const wide = Math.abs(b.y - PH2) > GOAL_HALF * 0.55, lowBall = b.z < 0.45;
    p -= 0.2 * clamp(rr - 0.45, 0, 1) * (0.6 + 0.4 * sp / 26);                           // a placed shot away from him
    if (wide && lowBall && gk.dive && Math.abs(gk.dive.y - b.y) > 1.2) p -= 0.1;         // low driven to the far post with him leaning the wrong way: nearly unsaveable
    p -= 0.07 * clamp(Math.abs(b.spin) / 0.8, 0, 1.5) * (1.1 - nrm(s.gkReflexes));          // swerve and dip are hard to read
    if (b.shot.kn) p -= 0.06;
    p -= 0.05 * clamp(Math.abs(b.tspin || 0), 0, 1) * (1.1 - nrm(s.gkReflexes));
    p -= 0.12 * ((sh.q == null ? 0.5 : sh.q) - 0.5);                                         // a cleanly struck ball is harder to stop
    if (sh.green) p -= 0.05;
    p += 0.05;
    if (sh.tight) p += 0.7 * sh.tight;      // the near post is his
    if (this.hx >= 6 && !sh.fk) p += clamp((Math.abs((this.teams[gk.team].dir > 0 ? 0 : PITCH_W) - (sh.fx != null ? sh.fx : b.x)) - 19) * 0.03, 0, 0.45);      // v420: from far out he has all the time in the world to get there
    if (sh.fk) p += 0.3;                                                                     // a free kick is seen coming: the keeper sets himself behind the wall
    if (sh.scuff) p += 0.1;                                                                  // a scuffed effort is slow and easy
    if (rr < 0.25 && sp < 16 && b.z < 1.6) p += 0.16 * (0.5 + nrm(s.gkHandling));            // a lazy central shot is swallowed
    if (this.tac[b.shot.team].gb > 1 && !this.ctlOf(b.shot.by)) p /= Math.pow(this.tac[b.shot.team].gb, 0.3);   // v301 (JODIO): the top AI scores through volume of chances, not by scoring every shot (was ^0.6)     // v120: Top 5 goal boost
    p *= this.hx >= 29 ? 1.15 : 1.4;                                                                                // v188 (JODIO): keepers save 40% more
    const shoS = Math.max(b.shot.by.card.face && b.shot.by.card.face.sho || 0, b.shot.by.card.sub.finishing || 0);   // v197 (JODIO): 90+ shooters beat keepers far more often, more again with Finesse / Power Shot
    if (shoS >= 90) { const pfs = Math.max(b.shot.by.pf['Finesse Shot'] || 0, b.shot.by.pf['Power Shot'] || 0); p -= 0.32 + 0.05 * (shoS - 90) + 0.12 * pfs; }
    const eg = clamp(((s.gkDiving || 60) + (s.gkReflexes || 60) + (s.gkPositioning || 60) + (s.gkHandling || 60)) / 4 - 82, 0, 11) / 11;   // v250 (JODIO): a top keeper (93 = full) stops clearly more, most of all against weak shooters
    if (eg > 0) p += eg * (0.12 + 0.28 * clamp((84 - shoS) / 30, 0, 1));
    { const fx = b.shot.fx != null ? b.shot.fx : b.shot.by.x, gxl = this.teams[b.shot.team].dir > 0 ? PITCH_W : 0;      // v188 (JODIO): a low drive from far outside the box is saved
      if (lowBall && Math.abs(fx - gxl) > 22 && shoS < 90) p = Math.max(p, 0.97); }
    p += 0.045 * (this.lvl[gk.team] - this.lvl[b.shot.team]);
    p = clamp(p, this.tac[b.shot.team].gb > 1 && !this.ctlOf(b.shot.by) ? (this.kx[b.shot.team] ? 0.06 : 0.55 - 0.07 * this.lvl[b.shot.team]) : 0.1, eg > 0 && shoS < 80 ? 0.995 : 0.98);   // v301 (JODIO): even the top AI's best chances are saved about half the time: they score through the number of chances
    if (k70) p = 0.7;
    this.stats.onTarget[b.shot.team]++;
    this.ev('sot', b.shot.by, { team: b.shot.team });
    if (this._so && this._so.fk) p = clamp(0.84 - 0.16 * Math.abs(b.y - PH2 - this._so.gy) + 0.3 * (nrm(s.gkReflexes) - 0.7), 0.08, 0.9);      // v426: a free-kick shootout is about placing it away from where the keeper stands
    if (this.hx >= 29) p -= 0.05 * ((b.shot.by.luck || 0) - (gk.luck || 0));      // v469: luck
    if (this.kx[b.shot.team] && !this.ctlOf(b.shot.by)) p = Math.max(0.06, p - KX_SAVE * this.kx[b.shot.team]);      // v478
    if (b.shot.sm) p = b.shot.sm === 3 ? 0 : b.shot.sm === 1 ? 0.2 : Math.max(p, 0.72);
    if (b.shot.far9) p = 1;      // v468
    const saved = this.rng() < p; if (!saved) b.shot.beat = true;

    if (saved) {
      this.ev('save', gk, { by: b.shot.by });
      this.psIconAny(gk, [shooterDist < 14 && 'Footwork', shooterDist < 14 && '1v1 Close Down', b.z > 1.8 && 'Cross Claimer', 'Far Reach', 'Deflector'], 1.4);   // v166
      const catchP = (0.15 + 0.75 * nrm(s.gkHandling)) * clamp((30 - sp) / 12, 0, 1) * (rr < 0.55 ? 1 : 0.35) * (b.z > 2 ? 0.5 : 1);
      if (b.shot.far9 || this.rng() < catchP) { if (b.shot.far9) { const l9 = this.teams[gk.team].dir > 0 ? 1 : -1, x9 = l9 > 0 ? 0 : PITCH_W; if ((gk.x - x9) * l9 < 1.2) gk.x = x9 + 1.2 * l9; if (Math.abs(b.y - gk.y) > 1.2) gk.y = b.y - Math.sign(b.y - gk.y) * 1.2; b.x = gk.x; } this.giveBall(gk); this.say('SAFE HANDS!'); }
      else if (this.hx >= 10 && this.rng() < 0.55 + 0.15 * nrm(s.gkHandling)) {      // v430 (JODIO): far more saves go behind for a corner
        this.turnBehind(gk.team, b.y - gk.y, true); b.last = gk; b.noPick = gk; b.noPickT = 0.6; b.trailType = null; this.say('FINGERTIP SAVE ' + gk.name + '!');
        this.fx({ type: 'text', x: gk.x, y: gk.y - 2, text: 'FINGERTIPS!', color: '#80ff80', life: 0.8 });
      }
      else if (rr > 0.8 && this.rng() < 0.65) {
        // fingertip save: a nudge over the bar or round the post, for a corner
        const dir2 = this.teams[gk.team].dir, sd = Math.sign(b.y - gk.y) || 1;
        b.vx = -dir2 * (2 + this.rng() * 3); b.vy = sd * (3 + this.rng() * 3); b.vz = b.z > 1.4 || this.rng() < 0.5 ? 3 + this.rng() * 2.5 : 1; b.spin = 0; b.tspin = 0;
        b.last = gk; b.noPick = gk; b.noPickT = 0.3; b.trailType = null;
        this.say('FINGERTIP SAVE ' + gk.name + '!');
        this.fx({ type: 'text', x: gk.x, y: gk.y - 2, text: 'FINGERTIPS!', color: '#80ff80', life: 0.8 });
      }
      else if (b.z > 1.8) {
        // punch: the high ball is fisted clear, forward and out to the side
        const dir2 = this.teams[gk.team].dir, sd = Math.sign(b.y - PH2) || (this.rng() < 0.5 ? -1 : 1);
        b.vx = dir2 * (6 + this.rng() * 5) * (1 + 0.35 * (gk.pf['Cross Claimer'] || 0)); b.vy = sd * (4 + this.rng() * 5); b.vz = 4 + this.rng() * 3; b.spin = 0; b.tspin = 0;
        b.last = gk; b.noPick = gk; b.noPickT = 0.3; b.trailType = null;
        this.say('PUNCHED CLEAR!');
        this.fx({ type: 'text', x: gk.x, y: gk.y - 2, text: 'PUNCH!', color: '#80ff80', life: 0.8 });
      }
      else {
        // parry: good hands push it wide, away from the danger zone; poor ones spill it back into the box
        const dir = this.teams[gk.team].dir, h = nrm(s.gkHandling), side = Math.sign(b.y - gk.y) || (this.rng() < 0.5 ? -1 : 1);
        const wide = this.rng() < 0.35 + 0.55 * h + 0.3 * (gk.pf['Deflector'] || 0);
        b.vx = dir * (wide ? 1.5 + this.rng() * 3 : 4 + this.rng() * 5); b.vy = wide ? side * (7 + this.rng() * 6) * (1 + 0.3 * (gk.pf['Deflector'] || 0)) : (this.rng() - 0.5) * 12; b.vz = 2 + this.rng() * 2; b.spin = 0; b.tspin = 0;
        b.last = gk; b.noPick = gk; b.noPickT = 0.3; b.trailType = null;
        this.say('GREAT SAVE ' + gk.name + '!');
        this.fx({ type: 'text', x: gk.x, y: gk.y - 2, text: 'SAVE!', color: '#80ff80', life: 0.8 });
      }
      b.shot = null;
      gk.dive = null;
    }
  };

  /** How well a player wins a header, 0..1: height, jumping, strength and heading skill (cached per player). */
  /** v490 (JODIO: "make the opponent AI defend more in corner kicks"): the corner comes down and a man of the computer's side is there too: they go up together, and the better header with the better place wins it. */
  P.ckDuel = function () {
    const b = this.ball, T = b.passTo && b.passTo.p; if (this._ckS == null || this.t - this._ckS > 3.5) return; if (this.sp && this.sp.kind === 'CORNER') { this._ckD = 0; return; } if (this._ckD || b.owner || b.shot || !T || b.smP || this.phase !== 'play') return; const dt = 1 - T.team; if (this.ctls[dt] || !this.inBox(T, dt) || b.z > 3.7 || dist(T, b) > 3.6) return; this._ckD = 1;
    const D = this.players.filter(q => q.team === dt && !q.isGK && q.cool.stun <= 0 && dist(q, b) < 4.6).sort((x, y) => dist(x, b) - this.aerial(x) * 2 - dist(y, b) + this.aerial(y) * 2 || x.slot - y.slot); if (!D.length) return; const q = D[0], p = clamp(0.5 + 0.5 * (this.aerial(q) - this.aerial(T)) + (D.length > 1 ? 0.12 : 0), 0.35, 0.8); if (this.rng() >= p) return;
    b.cross = null; b.sure = false; b.passTo = null; T._lkHd = 0; T._lkB = 0; T._lkRun = null; q.x += (b.x - q.x) * 0.5; q.y += (b.y - q.y) * 0.5; const d = this.teams[dt].dir, a = Math.atan2((q.y < PH2 ? -1 : 1) * 0.75, d), v = 16 + 7 * this.aerial(q), hi = b.z > 1.2; this.kick(q, Math.cos(a) * v, Math.sin(a) * v, 6, 0, null); if (hi) q.cool.head = 0.5; else q.cool.volley = 0.45; this.say(q.name + (hi ? ' HEADS IT CLEAR' : ' CLEARS IT')); T.cool.stun = Math.max(T.cool.stun, 0.25);
  };
  P.aerial = function (p) {
    if (p._ae == null) { const s = p.card.sub, h = (p.card.details && p.card.details.height) || 180; p._ae = clamp(0.3 * clamp((h - 165) / 35, 0, 1) + 0.3 * nrm(s.jumping) + 0.25 * nrm(s.strength) + 0.15 * nrm(s.headingAccuracy), 0, 1); }
    return p._ae;
  };
  /**
   * v105 heading: while a ball is in the air, work out where it will come down to head height (2.4 m), and send the CLOSEST man of each team to that spot
   * (computer-controlled men run there). Only those men jump for it, timed so the jump peaks as the ball arrives; the duel is then settled by who is closest and
   * who is the better header. The keeper claims his own crosses as before.
   */
  /** v419: is the ball about to be at head height, within reach of this man? He only leaves the ground then (before, anyone within 4 m of a cross jumped, even when it was rolling). */
  P.headSoon = function (p) {
    const b = this.ball; if (p.cool.head > 0 || p.cool.stun > 0 || b.last === p && b.noPickT > 0) return false;
    for (let t = 0.06; t < 0.32; t += 0.08) { const z = b.z + b.vz * t - 4.905 * t * t; if (z > 1.75 && z < 2.55 + 0.5 * this.aerial(p) && len(b.x + b.vx * t - p.x - (p.vx || 0) * t, b.y + b.vy * t - p.y - (p.vy || 0) * t) < 1.25) return true; }
    return false;
  };
  P.aerialStep = function (dt) {
    const b = this.ball;
    if (this.training || b.owner || b.shot || (b.z < 0.9 && b.vz < 3)) { this._air = null; return; }
    let A = this._air;
    if (!A || this.t - A.t0 >= 0.05) {
      const dg = this.ballM.drag, mg = this.ballM.magnus, h = 0.05;
      let x = b.x, y = b.y, z = b.z, vx = b.vx, vy = b.vy, vz = b.vz, sp = b.spin, hit = null;
      if (z >= 0.9 && z <= 2.4) hit = { x, y, t: 0 };
      for (let t = 0; t < 3.2 && !hit; t += h) {
        const v = Math.sqrt(vx * vx + vy * vy + vz * vz), k = 0.0125 * dg * v;
        vx -= k * vx * h; vy -= k * vy * h; vz -= (9.81 + k * vz) * h;
        if (sp) { const a = sp * mg * h, c = Math.cos(a), sn = Math.sin(a), nx = vx * c - vy * sn; vy = vx * sn + vy * c; vx = nx; sp *= 1 - 0.5 * h; }
        x += vx * h; y += vy * h; z += vz * h;
        if (z <= 2.4 && vz < 0) hit = { x, y, t: t + h };
        if (z <= 0) break;
      }
      if (hit && (hit.x < -3 || hit.x > PITCH_W + 3 || hit.y < -3 || hit.y > PITCH_H + 3)) hit = null;
      A = this._air = { t0: this.t, hit, sel: new Set() };
      if (hit) {
        [0, 1].forEach(tm => {
          let best = null, bd = 1e9;
          this.players.forEach(p => {
            if (p.team !== tm || p.isGK || p.cool.stun > 0 || p.cool.slide > 0 || p.dummy) return;
            const d = Math.hypot(p.x - hit.x, p.y - hit.y);
            if (d < bd && d / ((p.sprintMax || 7) * 0.92) <= hit.t + 0.8) { bd = d; best = p; }
          });
          const gk = this.players.find(p => p.team === tm && p.isGK), og = this.teams[tm].dir > 0 ? 0 : PITCH_W;
          if (best && gk && Math.abs(hit.x - og) < 20 && Math.hypot(gk.x - hit.x, gk.y - hit.y) < bd) best = null;     // his keeper is nearer: he comes for it
          if (best) { A.sel.add(best); if (!this.ctlOf(best)) best._go = { x: hit.x, y: hit.y, until: this.t + 0.22 }; }
        });
      }
    }
    if (!A.hit) return;
    const left = A.hit.t - (this.t - A.t0);
    A.sel.forEach(p => {                                                                 // jump so that the peak of the leap meets the ball
      if (this.hx >= 5 ? this.headSoon(p) : left <= 0.3 && left > -0.2 && p.cool.head <= 0 && Math.hypot(p.x - A.hit.x, p.y - A.hit.y) < 3.2 && b.z < 3.6) p.cool.head = 0.5;
    });
  };
  const fastAt2 = (b, p) => (b.passTo && b.passTo.p === p ? 24 + 12 * nrm(p.card.sub.ballControl || 60) : 15);
  P.checkPickup = function () {
    const b = this.ball;
    if (b.owner) return;
    let best = null, bd = 1e9;
    const sp = len(b.vx, b.vy), duel = [], air = this._air && this._air.hit ? this._air : null;
    this.players.forEach(p => {
      if (p === b.noPick || p.cool.stun > 0 || p.dummy === 'cone' || b.smP && p.team !== b.smP.q.team || p.isGK && b.ckT && this.t < b.ckT.until && !b.ckT.gk && !b.shot && p.team !== b.ckT.team && Math.abs(b.x - (this.teams[p.team].dir > 0 ? 0 : PITCH_W)) > 1.6 || b.shot && b.shot.sm === 3) return;
      if (b.shot && !p.isGK) {                                           // a struck shot flies through outfield players: no blocks, no bounces ... except a defender with the Block PlayStyle (v148)
        const bl = Math.max(p.pf['Block'] || 0, p._lkD > this.t ? 1.5 : 0, this.rbT[p.team] && !p.isGK && !this.ctlOf(p) ? 0.9 : 0);
        if (bl && b.shot.sm !== 3 && p.team !== b.shot.team && b.z < 1.6 && dist(p, b) < 0.8 + 1.0 * bl && !(b.shot.bl && b.shot.bl.has(p))) {
          (b.shot.bl || (b.shot.bl = new Set())).add(p);
          if (this.rng() < 0.2 + 0.3 * bl) { this.deflect(p, 0.35); if (this.hx >= 10 && Math.abs(b.x - (this.teams[p.team].dir > 0 ? 0 : PITCH_W)) < 16 && this.rng() < 0.5) { this.turnBehind(p.team, b.y - p.y, false); b.shot = null; b.last = p; } this.fx({ type: 'text', x: p.x, y: p.y - 2, text: 'BLOCK!', color: '#7fb8ff', life: 0.7 }); this.psIcon(p, 'Block', 1.2); }
        }
        return;
      }
      const s = p.card.sub;
      if (this.hx >= 13 && b.passTo && p.team !== b.passTo.p.team && !p.isGK && this.ctls[b.passTo.p.team] && dist(p, b) < 1.8) { const q = b.passTo.sl || (b.passTo.sl = new Map()); if (!q.has(p)) q.set(p, this.rng() < 0.6 - 0.04 * this.lvl[p.team]); if (q.get(p)) return; }      // v434 (JODIO): a player's pass to the marked man slips past more than half of the legs in its way
      let maxZ = p.isGK ? 2.7 : 1.5 + 0.6 * nrm(s.jumping) + 0.3 * (p.pf['Aerial Fortress'] || 0);
      const jumper = !p.isGK && (air ? air.sel.has(p) || (b.cross && dist(p, b) < 1.4) : !!b.cross);     // v105: the closest man of each side goes up for a high ball, the taller and stronger jump higher
      if (jumper && dist(p, b) < 4) {
        if (this.hx >= 5 ? this.headSoon(p) : b.z < 3.4 && b.vz <= 0.6 && p.cool.head <= 0) p.cool.head = this.hx >= 5 ? 0.5 : 0.45;
        maxZ += 0.5 + 0.6 * this.aerial(p);
      }
      if (b.z > maxZ) return;
      let r = 0.62 + 0.42 * nrm(((s.ballControl || 60) + (s.reactions || 60)) / 2) + (this.hx >= 15 ? 0.3 : 0.2) * (p.pf['First Touch'] || 0);
      { const reach = 0.38 * nrm(s.ballControl || 60); r += (b.shot ? 0 : (b.last && b.last.team !== p.team ? 0.25 : 1)) * reach; }   // full reach: good ball control gets a foot to a loose ball from further out (less against opponents' passes, none against shots)
      const fastAt = b.passTo && b.passTo.p === p ? 24 + 12 * nrm(s.ballControl || 60) : 15;   // a pass meant for him is played to be received; good touch tames a hard one
      if (sp > fastAt && !p.isGK) r *= clamp(1.3 - sp / 40, 0.6, 1);          // a fast ball is harder to reach out for
      const opp = b.last && b.last.team !== p.team;
      if (opp) {
        // cutting out a pass is hard: only a 90+ Interceptions player reads and reaches it like a specialist (Intercept+ counts as +20)
        const ic = clamp(((s.interceptions || 60) + 20 * (p.pf['Intercept'] || 0) - 60) / 30, 0, 1);
        if (b.passTo && b.passTo.p !== p && !b.shot) r *= (0.14 + 0.86 * ic * ic) * 0.9 * (1 + IC_PSC * (PSC - 1));
        if (this.rbT[p.team] && b.passTo && b.passTo.p.team !== p.team && !b.shot && !b.smP && !p.isGK) r *= 1.35;      // v495: he reads the pass, so his foot is there
        if (b.passTo && b.passTo.p !== p && !b.shot) { const lc = Math.min(2.4, gtLv(p, 'lane')); if (lc && (this.hx < 7 || (p._lnP !== b.passTo && (p._lnP = b.passTo, p._lnR = this.gtRoll(p, 'lane')), p._lnR))) { r *= 1 + 0.8 * lc; this.gtPop(p, 'lane'); } }
        r += 0.2 * ic; r *= 0.78;                                          // v184 (JODIO): shorter interception reach
        if (!p.isGK && sp > 3 && ((b.x - p.x) * b.vx + (b.y - p.y) * b.vy) > 0) return;   // v184: a ball already past him (moving away) can't be cut out from behind
        if (b.passTo && b.passTo.p !== p && !b.shot && b.passTo.hv && b.z > 0.5) r *= 0.6;   // v149: a lofted long ball from a human's power bar is much harder to cut out
      }
      if (opp && this.hx >= 15 && !p.isGK && !b.shot && b.passTo && b.z < 1.5) r = Math.max(r, BODY_R + BALL_R + 0.05);      // v438: a pass that runs into his legs is his
      if (p.isGK && Math.abs(b.x - (this.teams[p.team].dir > 0 ? 0 : PITCH_W)) < 17) r += 0.6;
      if (p.isGK && b.shot && b.shot.team !== p.team) r *= 1 - 0.45 * this.gkWeak(p);       // below 90 a keeper's body is not enough to stop it
      if (p.isGK && b.shot && b.shot.beat && b.shot.team !== p.team) return;                   // v197: the save roll already beat him
      if (p.cool.slide > 0) r += 0.5;
      if (b.shot && opp && !p.isGK) r *= 0.75;                            // a struck shot is hard to block
      const d = dist(p, b);
      if (jumper) r += 0.45;
      if (d < r) { duel.push(p); if (d < bd) { bd = d; best = p; } }
    });
    if (best && (b.cross || air) && b.z > 1.1 && duel.length > 1) {                 // aerial duel: the closest man to the ball with the better header (height, jumping, strength) wins it
      let bs = -1; duel.forEach(q => { const sc = this.aerial(q) + this.rng() * 0.18 - 0.06 * dist(q, b) + (air && air.sel.has(q) ? 0.08 : 0); if (sc > bs) { bs = sc; best = q; } });
      duel.forEach(q => { if (q !== best) { q.cool.stun = Math.max(q.cool.stun, 0.25); if (this.hx < 5 || b.z > 1.65) q.cool.head = Math.max(q.cool.head, 0.45); } });
    }
    if (!best) { this.bodyHits(); return; }
    const p = best;
    // a shot on goal can't be "picked up" by the goalkeeper here; checkSave handles keepers
    if (b.shot && p.isGK && p.team !== b.shot.team && !b.shot.saveChecked) return;
    if (b.sure && b.passTo && !b.shot && b.passTo.p && p !== b.passTo.p) { if (this.hx >= 15) this.bodyHits(); return; }   // v251 Perfect Pass: nobody cuts it out; v259 curving passes too, and no other team-mate steals it either
    const opp = b.last && b.last.team !== p.team;
    // fast balls may squirm loose depending on control
    if (sp > fastAt2(this.ball, p) && !p.isGK) {      // a fast ball: control it, or it bounces off the body
      const ctrl = nrm(((p.card.sub.ballControl || 60) + (p.card.sub.reactions || 60)) / 2);
      if (this.rng() > clamp(0.2 + (this.hx >= 13 && b.passTo && b.passTo.p === p && this.ctlOf(p) ? 0.18 : 0) + 0.78 * ctrl + (this.hx >= 15 ? 0.08 + 0.2 * (p.pf['First Touch'] || 0) : 0.12 * (p.pf['First Touch'] || 0)) - (sp - fastAt2(this.ball, p)) / 45, 0.12, this.hx >= 15 ? 0.985 : 0.96)) { this.deflect(p, 0.35); return; }
    }
    if (p.cool.slide > 0 && opp) { // a slide that meets a loose ball pokes it on
      this.kick(p, p.fx * 8, p.fy * 8, 0, 0, null); return;
    }
    if (this.offsideList && this.offsideList.includes(p) && !opp) { // active involvement → offside
      this.offsideList = []; this.event('OFFSIDE ' + p.card.name, 'offside');
      this.fx({ type: 'offside', x: p.x, life: 1.2 });
      this.freeKick(1 - p.team, p.x, p.y, true); return;
    }
    if (opp && !(b.last && b.last.isGK)) this.offsideList = [];
    if ((b.cross || air) && b.z > 1.1 && !p.isGK && opp && !this.training) {         // a defender wins the header: he heads it clear
      b.cross = null; const dp = this.teams[p.team].dir, ang = Math.atan2((p.y < PH2 ? -1 : 1) * 0.55, dp), v = 15 + 8 * this.aerial(p);
      const lowB = this.hx >= 5 && b.z < 1.6; this.kick(p, Math.cos(ang) * v, Math.sin(ang) * v, 5, 0, null); if (lowB) p.cool.volley = 0.45; else p.cool.head = 0.5; this.say(p.name + (lowB ? ' CLEARS IT' : ' HEADS IT CLEAR')); this.psIcon(p, 'Aerial Fortress', 'ball'); this.ctls.forEach(c => { if (c) c.pendingReceiver = null; }); return;
    }
    if (!p.isGK && !b.shot && !this.training) {                        // a finisher meets the ball in the box: strike it first time
      const ctl = this.ctlOf(p);
      if (!opp && (p.pf['Precision Header'] || 0) > 0 && b.z > 1.1 && (b.cross || (b.passTo && b.passTo.p === p)) && Math.abs(p.x - (this.teams[p.team].dir > 0 ? PITCH_W : 0)) < 0.28 * PITCH_W && this.phase === 'play' && this.inBox(p, 1 - p.team)) { this.firstTime(p, 0, 0.85, !!ctl); return; }   // v341 (JODIO): Precision Header (+ or not) always heads a cross or long ball at goal
      if (ctl && ctl.arm && ctl.arm.until > this.t) { const a = ctl.arm; ctl.arm = null; this.firstTime(p, a.aim, 0.8, true); return; }
      if (!ctl && !opp && this.aiFirstTime(p, sp)) return;
    }
    if (opp && (p.pf['Intercept'] || 0) && b.last && !b.last.isGK) this.psIcon(p, 'Intercept', 1.2);
    else if (!opp && sp > 12) this.psIcon(p, 'First Touch', 1.0);   // v166: a hard ball tamed
    if (opp && b.shot && p.isGK === false) this.say('BLOCKED!');
    if (!p.isGK) { if (b.z > (this.hx >= 5 ? 1.7 : 1.35)) p.cool.head = 0.5; else if (sp > 3 && !opp || this.hx >= 5 && b.z > 0.8) { p.cool.trap = 0.4; p.trapZ = b.z; } }   // v181: trapZ picks chest / thigh / foot control
    this.giveBall(p);
    // settle the ball first: good control (and smart players) get their head up sooner
    const settle = Math.max(0.06, (0.16 - 0.08 * nrm(p.card.sub.ballControl)) * (1 - 0.6 * (p.pf['First Touch'] || 0))) + this.rng() * 0.12;
    p.cool.look = Math.max(p.cool.look, settle);
    p.cool.decide = Math.max(p.cool.decide, (0.35 - 0.15 * (p.pf['First Touch'] || 0)) + this.rng() * 0.4);
    this.ctls.forEach(c => { if (c) c.pendingReceiver = null; });
  };

  /** A ball that nobody controls still can't pass through bodies: it hits legs, chest or head and bounces off. */
  P.bodyHits = function () {
    const b = this.ball;
    const solid = this.hx >= 15; if (b.smP || len(b.vx, b.vy) < (solid ? 2 : 4) || b.shot || (!solid && b.sure && b.passTo && b.passTo.p)) return;      // v438 (JODIO): no pass goes through an opponent's body any more, the curved ones included   // v259: a sure / curving pass flies past everyone but its man
    for (const p of this.players) {
      if (p === b.noPick || p.cool.stun > 0.5) continue;
      if (b.z > (p.cool.slide > 0 ? 0.6 : 1.85)) continue;
      const foe = solid && b.last && p.team !== b.last.team; if (solid && b.sure && !foe) continue;
      if (dist(p, b) < BODY_R + BALL_R + (foe && b.z < 1.6 ? 0.05 : 0)) { if (foe) b.sure = false; this.deflect(p, 0.3); return; }
    }
  };
  /** Bounce the ball off a player's body (a vertical cylinder): where it hits decides the new flight. */
  /** v430: turns the ball behind `team`'s own goal line, round the post or over the bar, never into the goal. */
  P.turnBehind = function (team, side, over) {
    const b = this.ball, dir = this.teams[team].dir, d = Math.max(0.3, Math.abs(b.x - (dir > 0 ? 0 : PITCH_W))); b.spin = 0; b.tspin = 0;
    if (over && b.z > 1.5 && d < 5 && this.rng() < 0.6) { b.vx = -dir * d / 0.36; b.vz = (GOAL_H + 0.6 - b.z) / 0.36 + 1.77; b.vy = (Math.sign(side) || 1) * (1 + 2 * this.rng()); return; }
    const off = b.y - PH2, sd = Math.abs(off) > 1.2 ? Math.sign(off) : Math.sign(side) || (this.rng() < 0.5 ? -1 : 1), need = Math.max(0, GOAL_HALF + 1.4 - sd * off), vy = 8 + 3 * this.rng() + d * 0.25, T = Math.max(d / 14, need / vy * 1.35);
    b.vx = -dir * Math.max(1.6, d / T * 1.1); b.vy = sd * vy; if (d / Math.abs(b.vx) < need / vy) b.vx = -dir * d / (need / vy * 1.2); b.vz = 1.5 + 2 * this.rng();
  };
  P.deflect = function (p, e) {
    const b = this.ball, d = dist(p, b) || 1, nx = (b.x - p.x) / d, ny = (b.y - p.y) / d;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    b.vx *= 0.72; b.vy *= 0.72;                                                   // the body soaks up energy
    if (b.z > 1.45) b.vz = Math.abs(b.vz) * 0.4 + 2.5 + this.rng() * 2;          // off the head: loops up
    else if (b.z > 0.8) b.vz = 0.6 + this.rng();                                  // off the chest: drops
    else b.vz = Math.abs(b.vz) * 0.3;                                             // off the legs: stays low
    b.x = p.x + nx * (BODY_R + BALL_R + 0.02); b.y = p.y + ny * (BODY_R + BALL_R + 0.02);
    if (b.shot && b.shot.team !== p.team && !p.isGK) { this.say('BLOCKED!'); b.shot = null; }
    b.dfl = true; b.last = p; b.noPick = p; b.noPickT = 0.18; b.trailType = null; b.passTo = null;
  };

  P.checkBounds = function () {
    if (this.hx >= 44 && (this.n7 || this.cfg.rush)) this.ckDuel();
    if (this.hx >= 41) { const b9 = this.ball; if (this.sp && this.sp.kind === 'CORNER') this._ckS = this.t; else if (this._ckS != null && !b9.owner && this.t - this._ckS >= 0 && this.t - this._ckS < 0.7) { if (b9.ckT && !b9.ckT.k) { b9.ckT.k = 1; b9.ckT.until = this.t + 2.6; } const e = 0.15; if (b9.x < e || b9.x > PITCH_W - e) { b9.x = clamp(b9.x, e, PITCH_W - e); if ((b9.x < PW2 ? b9.vx : -b9.vx) < 0) b9.vx *= -0.2; } if (b9.y < e || b9.y > PITCH_H - e) { b9.y = clamp(b9.y, e, PITCH_H - e); if ((b9.y < PH2 ? b9.vy : -b9.vy) < 0) b9.vy *= -0.2; } } }      /* v482: a corner starts on the corner of the pitch: its bend may not carry it over the line at once (it was a goal kick before) */
    const b = this.ball;
    if (b.owner) return;
    const lastTeam = b.last ? b.last.team : 0;
    if (b.x < 0 || b.x > PITCH_W) {
      const leftSide = b.x < 0;
      if (Math.abs(b.y - PH2) < GOAL_HALF && b.z < GOAL_H && b.indirect && b.last === b.indirect) {
        this.say('INDIRECT - NO GOAL'); b.indirect = null; this.restart(leftSide ? 0 : 1, leftSide ? 5.5 : PITCH_W - 5.5, PH2, 'GOAL KICK'); return;
      }
      if (Math.abs(b.y - PH2) < GOAL_HALF && b.z < GOAL_H) {
        const scorer = leftSide ? 1 : 0; // home attacks the right goal (x = 105)
        this.goal(scorer);
        return;
      }
      if (b.shot && Math.abs(b.y - PH2) < GOAL_HALF + 4) this.say('JUST WIDE!');
      const defTeam = leftSide ? 0 : 1;
      if (lastTeam === defTeam) this.restart(1 - defTeam, leftSide ? 0.5 : PITCH_W - 0.5, b.y < PH2 ? 0.5 : PITCH_H - 0.5, 'CORNER');
      else this.restart(defTeam, leftSide ? 5.5 : PITCH_W - 5.5, PH2 + (b.y < PH2 ? -6 : 6), 'GOAL KICK');
      return;
    }
    if (b.y < 0 || b.y > PITCH_H) this.restart(1 - lastTeam, b.x, b.y < 0 ? 0.5 : PITCH_H - 0.5, 'THROW IN');
  };

  /* ----------------------- referee: fouls, cards ------------------------ */
  P.inBox = function (pt, defTeam) { const gx = defTeam === 0 ? 0 : PITCH_W; return Math.abs(pt.x - gx) < 16.5 && Math.abs(pt.y - PH2) < 20.16; };
  P.isLastMan = function (def, car) {
    const gx = def.team === 0 ? 0 : PITCH_W;
    return !this.players.some(o => o.team === def.team && o !== def && !o.isGK && Math.abs(o.x - gx) < Math.abs(car.x - gx));
  };
  P.card = function (p, color, why) {
    if (color === 'yellow') { p.yellows = (p.yellows || 0) + 1; if (p.yellows >= 2) { color = 'red'; why = 'second yellow'; } }
    this.event((color === 'red' ? 'RED CARD ' : 'YELLOW CARD ') + p.card.name + ' (' + why + ')', color);
    { let n = 0; this.players.forEach(q => { if (q !== p && !q.isGK && n < 4 && Math.hypot(q.x - p.x, q.y - p.y) < (q.team === p.team ? 7 : 13)) { q._argue = this.t + 2.4; n++; } }); }   // v319: players crowd the referee and argue
    this.fx({ type: 'card', x: p.x, y: p.y, color: color === 'red' ? '#ff2a2a' : '#ffe600', life: 1.6 });
    this.stoppage += 0.4;
    if (color === 'red') { // ejection: player leaves the pitch
      p.sentOff = true; this.players = this.players.filter(q => q !== p);
      if (p.isGK) { const ng = this.players.filter(q => q.team === p.team).sort((a, b) => a.slot - b.slot)[0]; if (ng) { ng.isGK = true; ng.slot = 0; } }
      this.ctls.forEach(c => { if (c && c.controlled === p) c.controlled = null; });
    }
  };
  /** Foul → advantage / free kick / penalty, with card logic (incl. DOGSO). */
  P.foul = function (def, car, kind) {
    if (this.training) { car.cool.stun = Math.max(car.cool.stun, 0.6); this.say('FOUL - PLAY ON (no free kicks here)'); return; }
    this.stoppage += 0.25; def.fouls = (def.fouls || 0) + 1;
    this.stats.fouls = this.stats.fouls || [0, 0]; this.stats.fouls[def.team]++;
    this.ev('foul', def, { car });
    car.cool.stun = Math.max(car.cool.stun, 0.6);
    const box = this.inBox(car, def.team);
    const gx = def.team === 0 ? 0 : PITCH_W;
    const dogso = this.isLastMan(def, car) && Math.abs(car.x - gx) < 32 && (car.vx * (gx - car.x)) > 0;
    const violent = (def.card.sub.aggression || 60) > 82 && this.rng() < 0.03;
    if (violent) this.card(def, 'red', 'violent conduct');
    else if (dogso && !box) this.card(def, 'red', 'DOGSO, last man');
    else if (dogso && box) this.card(def, this.rng() < 0.15 ? 'red' : 'yellow', 'DOGSO in the box'); // double jeopardy: yellow when playing the ball
    else if (kind === 'slide from behind' || kind === 'reckless slide') this.card(def, 'yellow', kind);
    else if (def.tr.has('hot') && this.rng() < 0.18) this.card(def, 'yellow', 'temper');
    else if (def.fouls >= 3) this.card(def, 'yellow', 'persistent fouling');
    else if (len(car.vx, car.vy) > 6 && (car.vx * (gx - car.x)) > 0 && Math.abs(car.x - PW2) < 30) this.card(def, 'yellow', 'stopping a fast break');
    if (box) { this.event('PENALTY! ' + def.name + ' fouls ' + car.name, 'penalty'); this.penalty(car.team); return; }
    // advantage: fouled team keeps clean possession and momentum → play on for 2.5s
    if (this.hx < 11 && this.ball.owner && this.ball.owner.team === car.team && this.ball.owner !== car) {      // v431 (JODIO): no more advantage: every foul stops play for a free kick or a penalty
     
      this.advantage = { team: car.team, x: car.x, y: car.y, t: 2.5, startX: this.ball.x };
      this.say('ADVANTAGE!'); return;
    }
    this.event('FOUL by ' + def.name + ' (' + kind + ')', 'foul');
    this.freeKick(car.team, car.x, car.y, false);
  };
  P.freeKick = function (team, x, y, indirect) {
    this.restart(team, x, y, indirect ? 'INDIRECT FREE KICK' : 'FREE KICK');
    this.ball.indirect = indirect ? this.ball.owner : null;
    // wall: opponents at least 9.15m from the ball
    this.players.forEach(o => { if (o.team !== team) { const d = dist(o, this.ball); if (d < 9.15) { const a = Math.atan2(o.y - this.ball.y, o.x - this.ball.x); o.x = this.ball.x + Math.cos(a) * 9.2; o.y = this.ball.y + Math.sin(a) * 9.2; } } });
  };
  P.penalty = function (team) {
    const dir = this.teams[team].dir, sx = dir > 0 ? PITCH_W - 11 : 11, gx = dir > 0 ? PITCH_W : 0;
    const penScore = p => p.card.sub.penalties + (p.tr.has('pen') ? 25 : 0) + (p.tr.has('clu') ? 4 : 0);
    const taker = this.players.filter(p => p.team === team && !p.isGK).sort((a, b) => penScore(b) - penScore(a))[0];
    this.players.forEach(p => { if (p === taker || p.isGK) return; if (Math.abs(p.x - gx) < 20) p.x = gx - dir * 21; });
    const gk = this.players.find(p => p.isGK && p.team !== team);
    if (gk) { gk.x = gx - dir * 0.3; gk.y = PH2; gk.dive = null; } // GK on the line until the ball is struck
    Object.assign(this.ball, { x: sx, y: PH2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, shot: null, trail: [], inNet: null });
    taker.x = sx - dir * 1; taker.y = PH2; this.giveBall(taker); taker.cool.decide = 0;
    this.penaltyKick = true; this.phase = 'restart'; this.phaseT = this.hx >= 5 ? 1.5 : 1.2; this.noOffside = true; this.sp = null;
    if (this.hx >= 5) {      // v419: the others line up along the edge of the box, mixed, and wait
      this._penT = null; this._penC = 0; this.ctls.forEach(c => { if (c) { c.spAim = 0; c.spH = 0.3; c.spCurve = 1; c.spKnuckle = false; c.ring = c.ringAt = 1; } }); if (gk) { gk._penPick = null; gk._penAt = null; gk._guess = null; gk.dvT = null; }
      const o = this.players.filter(p => p !== taker && !p.isGK && Math.abs(p.x - gx) < 45).sort((a, b) => a.y - b.y || a.slot - b.slot), n = Math.min(12, o.length); o.forEach((p, i) => { if (i >= n) { if (Math.abs(p.x - gx) < 24) p.x = gx - dir * (26 + i % 3); return; } const y = PH2 + (i - (n - 1) / 2) * 3.1; p.y = y; p.x = gx - dir * (Math.abs(y - PH2) < 8 ? 21 : 17.4 + (i % 2) * 0.8); p.vx = p.vy = 0; this.face(p, gx - p.x, PH2 - p.y); });
      taker.x = sx - dir * 0.35; this.ball.x = sx;
    }
  };
  /** v419: where a penalty goes and how hard. A person aims anywhere in the goal and lets go when the ring is small; the computer picks a corner by how good the taker is. */
  P.penStrike = function (p, pow) {
    const b = this.ball, s = p.card.sub, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, c = this.ctlOf(p), q = clamp(((s.penalties || 60) + (p.tr.has('pen') ? 8 : 0) + (this.bigMoment(p) ? 4 : 0) - 40) / 59, 0, 1), GH = GOAL_HALF - 0.35; let y, z, C, chip = false, pw = clamp(pow, 0.2, 1);
    if (c) { y = (c.spAim || 0) * GH; z = 0.25 + (c.spH == null ? 0.3 : c.spH) * 2.75; C = clamp(c.ringAt || 1.3, 1, 2.2); chip = (c.spCurve || 1) < 0; }
    else { const r = this.rng(), sd = this.rng() < 0.5 ? -1 : 1, high = this.rng() < 0.2 + 0.2 * q; y = r < 0.08 ? 0 : sd * GH * (0.7 + 0.2 * this.rng()); z = high ? 1.8 + 0.9 * this.rng() : 0.3 + 0.5 * this.rng(); C = 1.1 + 0.5 * (1 - q) * this.rng(); chip = r < 0.03 * q; pw = 0.55 + 0.3 * this.rng(); }
    if (chip) { y *= 0.35; z = 1.7; } const over = clamp((pw - 0.86) / 0.14, 0, 1), sy = (0.14 + 1.15 * (1 - q)) * C * C * (1 + 0.5 * over), sz = (0.09 + 0.5 * (1 - q)) * C * C * (1 + 0.5 * over);
    y += this.gauss() * sy; z = Math.max(0.12, z + this.gauss() * sz + over * 0.55 * (1.25 - q)); const dx = gx - b.x, d = len(dx, PH2 + y - b.y), sp = chip ? 9.5 : (17.5 + 13 * pw) * (this.hx >= 10 ? 0.86 : 1) * (0.94 + 0.1 * nrm(s.shotPower)); let lo = -2, hi = 14; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, f = flightSim(sp, m, this.ballM.drag, d); if (f.ok && f.zAt > z) hi = m; else lo = m; }
    return { ang: Math.atan2(PH2 + y - b.y, dx), speed: sp, vz: Math.max(0.1, (lo + hi) / 2), chip };
  };
  /** Offside snapshot at the instant of a pass: attackers past the ball AND the second-last defender. */
  P.offsideSnapshot = function (passer) {
    if (this.cfg.duel || this.cfg.rush) { this.offsideList = []; return; }                                // 1v1 duel: no offside
    if (this.noOffside) { this.noOffside = false; this.offsideList = []; return; } // none from goal kick / corner / throw-in
    const dir = this.teams[passer.team].dir, gx = dir > 0 ? PITCH_W : 0;
    const defs = this.players.filter(p => p.team !== passer.team).map(p => Math.abs(gx - p.x)).sort((a, b) => a - b);
    const secondLast = defs.length > 1 ? defs[1] : 0;
    const bodyMargin = 0.25; // any playable part of the body
    this.offsideList = this.players.filter(p => p.team === passer.team && p !== passer &&
      (p.x - PW2) * dir > 0 &&                          // opponent half
      Math.abs(gx - p.x) + bodyMargin < secondLast &&    // past second-last defender
      Math.abs(gx - p.x) < Math.abs(gx - this.ball.x));  // past the ball
  };

  P.goal = function (team) {
    if (this._so) { if (!this._so.res) this._so.res = 'goal'; this.ball.owner = null; this.ball.inNet = this.ball.x > PITCH_W / 2 ? 1 : 0; this.ball.shot = null; return; }      // v430: the ball is in the net here too, so the net catches it and moves
    this.score[team]++;
    { const hs = this.ball.shot; if (hs && hs.type === 'header') { this.hdrGoals = this.hdrGoals || [0, 0]; this.hdrGoals[team]++; } }   // v344: for the Header king achievement
    if (this.cfg.onGoal && !this.headless) this.cfg.onGoal(team, this.score.slice());   // screen side effects only (fees, tickers); never touches the sim
    const sh = this.ball.last && this.ball.last.team === team ? this.ball.last : null;
    this.ev('goal', sh, { team });
    this.event('GOAL! ' + (sh ? sh.card.name : this.teams[team].name) + ' ' + this.score.join('-'), 'goal');
    this.stoppage += 0.6;
    this.goalFlash = 2.2; this.goalTeam = team;
    { const dr = this.teams[team].dir, cols = ['#e23b3b', '#3b7be2', '#f2f2f2', '#ffb020']; const c0 = cols[(this.score[0] * 2 + this.score[1] + team) % 4]; for (let i = 0; i < 12; i++) this.fx({ type: 'smoke', x: (dr > 0 ? PITCH_W + 3 : -3) + (i % 3) * dr * 1.2, y: PH2 + (i - 5.5) * 3.4, color: c0, life: 3.2 + (i % 4) * 0.3, dx: dr * (0.2 + (i % 3) * 0.1) }); }   // v319: smoke bombs behind the goal
    const sig = sh && RUT.DB.signatureFor(sh.card);
    this.celebration = sh ? { p: sh, sig, t: 0, ct: 0, run: true, flag: null } : null;
    if (sig) { this.say(sig.celebration + '!'); this.goalFlash = 3.2; }
    this.fx({ type: 'shake', life: 0.5 });
    this.phase = 'goal'; this.phaseT = this.headless ? 0 : this.training ? 2.6 : 3.6 + (sig ? 1.4 : 0) + (sh ? Math.min(7, Math.hypot((this.teams[team].dir > 0 ? PITCH_W : 0) - sh.x, (sh.y < PH2 ? 0 : PITCH_H) - sh.y) / 7.5) : 0); this._gT = this.phaseT; this.kickTeam = 1 - team;   // run to the corner flag, celebrate, then the replay
    this.ball.owner = null; this.ball.inNet = this.ball.x > PITCH_W / 2 ? 1 : 0; this.ball.shot = null;
  };

  /** v419: one kick of the shootout on the real pitch. Always at the same end; the others stand at the halfway line. Calls back with 'goal', 'saved' or 'missed'. */
  P.soKick = function (taker, gk, cb, fk) {
    const S = this._so = { fk: fk || null, gy: 0, t: 0, taker, gk, cb, hit: null, res: null, end: 0 }, tm = taker.team, b = this.ball; this.over = false; this.teams[tm].dir = 1; this.teams[1 - tm].dir = -1; this.added = null; this.celebration = null; this.goalFlash = 0; this.effects = []; this.netHit = null; this._cutN = (this._cutN || 0) + 1;
    this.players.forEach(p => { for (const k in p.cool) p.cool[k] = 0; p.skill = null; p.dive = null; p.dvT = null; p._runUp = null; p.vx = p.vy = p.tx = p.ty = 0; p.tackleT = 0; p.x = PW2 + 2 + p.team * 3; p.y = PH2 + (p.slot - 5.5) * 1.25 * (p.team ? -1 : 1); this.face(p, 1, 0); });
    const o = this.players.find(p => p.isGK && p.team === tm); if (o) { o.x = PITCH_W - 3; o.y = PH2 - 19; }
    this.players.forEach(p => { p.isGK0 = p.isGK; }); this.penalty(tm); this.players.forEach(p => { if (p !== taker && p.team === tm && this.ball.owner === p) this.ball.owner = null; });
    b.x = PITCH_W - 11; b.y = PH2; taker.x = b.x - 0.35; taker.y = PH2; this.giveBall(taker); this.players.forEach(p => { if (p !== taker && p !== gk && p !== o) { p.x = PW2 + 2 + p.team * 3; p.y = PH2 + (p.slot - 5.5) * 1.25; } }); this.penaltyKick = true; this.phase = 'play'; this.phaseT = 0; this._penT = null; this.cam.x = PITCH_W - 12; this.cam.y = PH2;
    if (fk) {      // v426 (JODIO): the free-kick shootout: the same thing from further out, with a wall. fk = { d: metres to the goal line, y: metres from the middle }
      this.penaltyKick = false; b.x = PITCH_W - fk.d; b.y = PH2 + fk.y; taker.x = b.x - 0.4; taker.y = b.y; this.giveBall(taker); b.x = PITCH_W - fk.d; b.y = PH2 + fk.y;
      const gd = len(fk.d, fk.y), ux = fk.d / gd, uy = -fk.y / gd, n = gd < 21 ? 5 : gd < 27 ? 4 : 3, near = Math.sign(fk.y) || 1, hgt = p => p.card.details && p.card.details.height || 180;
      const wall = this.players.filter(p => p.team !== tm && !p.isGK).sort((a, c) => hgt(c) - hgt(a) || a.slot - c.slot).slice(0, n); wall.forEach((p, i) => { const off = (i - (n - 1) / 2) * 0.72 - near * -0.5; p.x = b.x + ux * 9.2 - uy * off; p.y = b.y + uy * 9.2 + ux * off; p.vx = p.vy = p.tx = p.ty = 0; this.face(p, b.x - p.x, b.y - p.y); });
      gk.x = PITCH_W - 0.5; gk.y = PH2; gk.dive = null; gk.dvT = null; gk._guess = null; S.wall = wall;
      this.sp = { kind: 'FREE KICK', team: tm, taker, x: taker.x, y: taker.y, bx: b.x, by: b.y, t: 0, r: 0, noShoot: false, plan: new Map(wall.map(p => [p, { x: p.x, y: p.y, role: 'wall' }])), wall, gd }; this.fkWall = null; this.spAfter = null;
      this.ctls.forEach(c => { if (c) { c.spAim = 0; c.spH = 0.7; c.spCurve = 1; c.spKnuckle = false; c.hold = c.queued = c.strike = null; } });
    }
  };
  /** v430 (JODIO), hx 10: you are in goal at a penalty: the taker waits until you have picked a side (7 s at most), then gives you half a second. */
  P.penWait = function (team, waited) {
    if (this.hx < 10 || !this.ctls[1 - team] || waited > 7) return false; const g = this.players.find(q => q.isGK && q.team !== team); if (!g) return false;
    if (g._penPick == null) { g._penAt = null; return true; } if (g._penAt == null) g._penAt = this.t; return this.t - g._penAt < 0.5;
  };
  /** v431 (JODIO): the shootout inside the simulation, for online matches: both screens play the same kicks, each player strikes his own and guards against the other's. fk = free kicks. */
  const SHO_FK = [[20, -5], [22, 7], [24, -10], [19, 9], [26, 0]];
  P.shoStart = function (fk) {
    const st = p => fk ? (p.card.sub.fkAccuracy || p.card.sub.freeKickAccuracy || p.card.sub.curve || 60) + (p.tr.has('fk') ? 12 : 0) : (p.card.sub.penalties || 50) + (p.tr.has('pen') ? 25 : 0);
    this._sho = { fk: !!fk, takers: [0, 1].map(t => this.players.filter(p => p.team === t && !p.isGK).sort((a, b) => st(b) - st(a) || a.slot - b.slot)), gks: [0, 1].map(t => this.players.find(p => p.team === t && p.isGK)), sc: [0, 0], kicks: [[], []], n: 0, wait: 3, now: -1, msg: fk ? 'FREE-KICK SHOOTOUT' : 'PENALTY SHOOTOUT', end: false, keep: { t: this.t, dir: this.teams.map(t => t.dir) } };
    this.half = Math.max(2, this.half); this.over = false; this.phase = 'pens'; this.penaltyKick = false; this.sp = null; this.ball.owner = null; this.ball.shot = null;
  };
  P.shoStep = function (dt) {
    const H = this._sho; H.wait -= dt; if (H.wait > 0) return;
    if (H.end) { this.t = H.keep.t; this.teams.forEach((t, i) => { t.dir = H.keep.dir[i]; }); this.pens = { sc: H.sc, kicks: H.kicks }; this.event('PENALTIES ' + H.sc.join('-'), 'pens'); this.finish(); return; }
    const t = H.n % 2, r = H.n >> 1, k = H.takers[t][r % H.takers[t].length], f = SHO_FK[r % 5]; H.now = t; H.k = k; H.msg = '';
    this.soKick(k, H.gks[1 - t], res => {
      this.over = false; const g = res === 'goal'; H.kicks[t].push(g); if (g) H.sc[t]++; H.n++; H.now = -1; H.wait = 0.5; H.msg = g ? 'GOAL!' : res === 'saved' ? 'SAVED!' : res === 'blocked' ? 'BLOCKED!' : 'MISSED!';
      const left = n => Math.max(0, 5 - n), a = H.kicks[0].length, b = H.kicks[1].length;
      if (r < 5 && (H.sc[0] + left(a) < H.sc[1] || H.sc[1] + left(b) < H.sc[0]) || t === 1 && r >= 4 && H.sc[0] !== H.sc[1] || H.n >= 60) { H.end = true; H.wait = 2; if (H.sc[0] === H.sc[1]) H.sc[this.rng() < 0.5 ? 0 : 1]++; H.msg = this.teams[H.sc[0] > H.sc[1] ? 0 : 1].name + ' WIN ' + Math.max(...H.sc) + ' - ' + Math.min(...H.sc); }
    }, H.fk ? { d: f[0], y: f[1] } : null);
  };
  P.soStep = function (dt) {
    const S = this._so, b = this.ball; S.t += dt; this.soT = (this.soT || 0) + dt; this.runUpTick(dt); this.effects.forEach(e => { e.t += dt; }); this.effects = this.effects.filter(e => e.t < e.life); if (!this.headless) this.stepNets(dt); if (this.netHit) this.netHit.t += dt;
    const t0 = this.t; this.t += dt; this.players.forEach(p => { for (const k in p.cool) if (p.cool[k] > 0) p.cool[k] -= dt; });
    const c = this.ctls[S.taker.team]; if (c) { c.controlled = S.taker; if (b.owner === S.taker) { if (S.t > 0.6) this.humanThink(S.taker, dt, c); if (this._sho && S.t > (this.hx >= 12 && S.fk ? 24 : 14) && b.owner === S.taker && !S.taker._runUp) { if (S.fk) this.fkShoot(S.taker, 'curl'); else this.shoot(S.taker, 0, 0.7); } } } else if (b.owner === S.taker && !S.taker._runUp && S.t > (S.fk ? 2.6 : 1.7) && !(!S.fk && this.penWait(S.taker.team, S.t))) { if (S.fk) this.fkShoot(S.taker, this.rng() < 0.8 ? 'curl' : 'low'); else this.shoot(S.taker, 0, 0.7); }
    if (S.fk && this.sp) this.sp.t += dt;
    if (c && S.hit) c.hold = c.queued = null; this.gkThink(S.gk, dt); if (b.owner === S.gk || this.hx >= 10 && S.hit && !S.gk.dive && (S.res || !b.shot || b.shot.beat)) S.gk.tx = S.gk.ty = 0; this.integratePlayers(dt, false);
    if (b.owner !== S.taker && !S.hit) { S.hit = S.t; S.sh = b.shot; if (S.fk) { this.fkWall = { players: S.wall, until: this.t + 2.2, jump: this.rng() < 0.6, t0: this.t }; if (this.fkWall.jump) S.wall.forEach(p => { p.cool.head = 0.5; }); this.sp = null; } }
    if (S.fk && this.fkWall) { const w = this.fkWall; this.wallCheck(); if (!this.fkWall && this.t < w.until && !b.owner) S.blk = true; }
    this.updateBall(dt); if (S.hit && !S.res) { if (b.owner === S.gk || S.sh && !b.shot && b.last === S.gk) S.res = 'saved'; else if (S.t - S.hit > (S.fk ? 2.8 : 2.2)) S.res = S.blk ? 'blocked' : 'missed'; else this.checkBounds(); if (S.blk && S.res === 'missed') S.res = 'blocked'; }
    if (S.res && !S.end) { S.end = S.t; const w = S.res === 'goal' ? S.taker : S.gk; this.crowdUp = S.res === 'goal'; this.fx({ type: 'text', x: w.x, y: w.y - 2, text: S.res === 'goal' ? 'GOAL!' : S.res === 'saved' ? 'SAVED!' : S.res === 'blocked' ? 'BLOCKED!' : 'MISSED!', color: S.res === 'goal' ? '#6fffa0' : '#ff7a6e', life: 1.4 }); if (S.res === 'goal') this.goalFlash = 1.2; }
    if (S.end && S.t - S.end > 1.5) { this._so = null; this.sp = null; this.fkWall = null; this.over = true; this.phase = 'pens'; this.goalFlash = 0; S.cb(S.res); }
  };
  /** ABAB penalty shootout: 5 rounds, then sudden death. */
  P.shootout = function () {
    const takers = [0, 1].map(t => this.players.filter(p => p.team === t && !p.isGK).sort((a, b) => (b.card.sub.penalties + (b.tr.has('pen') ? 25 : 0)) - (a.card.sub.penalties + (a.tr.has('pen') ? 25 : 0))));
    const gks = [0, 1].map(t => this.players.find(p => p.team === t && p.isGK));
    const sc = [0, 0], kicks = [[], []];
    for (let r = 0; r < 30; r++) {
      for (const t of [0, 1]) {
        const k = takers[t][r % takers[t].length], g = gks[1 - t];
        const pScore = clamp(0.76 + (k.card.sub.penalties - 80) / 100 - ((g ? g.card.sub.gkReflexes : 60) - 80) / 160, 0.5, 0.93);
        const ok = this.rng() < pScore; kicks[t].push(ok); if (ok) sc[t]++;
        const left = n => Math.max(0, 5 - n);
        if (r < 5 && (sc[0] + left(kicks[0].length) < sc[1] || sc[1] + left(kicks[1].length) < sc[0])) return { sc, kicks };
      }
      if (r >= 4 && sc[0] !== sc[1]) return { sc, kicks };
    }
    return { sc, kicks };
  };

  /** v455: level? In the second leg of a tie the goals of the first one count too. */
  P.isLevel = function () { const g = this.cfg.agg || [0, 0]; return this.score[0] + g[0] === this.score[1] + g[1]; };
  P.finish = function () {
    if (this.cfg.knockout && this.isLevel() && !this.pens) {
      if (this.net && this.hx >= 11 && !this._sho) { this.shoStart(false); return; }      // v431: online ties are kicked by both players
      const penEv = () => this.event('PENALTIES ' + this.pens.sc.join('-') + ' ' + this.pens.kicks.map(k => k.map(x => (x ? 'O' : 'X')).join('')).join(' / '), 'pens');
      if (this.cfg.penAsk && !this._penAsked) {          // v136: the human takes the shootout kicks (or picks the keeper's dive); main.js shows the kick screen, then hands the result back
        this._penAsked = true; this.over = true; this.phase = 'pens';
        this.cfg.penAsk(this, pens => { this.pens = pens; penEv(); this.finish(); });
        return;
      }
      this.pens = this.shootout(); penEv();
    }
    this.over = true; this.phase = 'end';
    this.say('FULL TIME');
    this.event('Full time ' + this.score.join('-'), 'whistle');
    const tot = this.stats.possession[0] + this.stats.possession[1] || 1;
    if (this.rec && this.rec.mode === 'rec') this.rec.ticks = this.tk;
    this.result = {
      rs: this.rs, tk: this.tk, players: (this.players.forEach(q => { const id = q.team + '|' + q.card.name; if (!this.pstat[id]) this.pstat[id] = { n: q.card.name, t: q.team, pos: q.fpos || q.card.position, ovr: q.card.rating, id: q.card.id }; }), Object.values(this.pstat)),
      score: this.score.slice(), events: this.events, teams: this.teams.map(t => t.name),
      stats: Object.assign({}, this.stats, { possession: [Math.round(this.stats.possession[0] / tot * 100), Math.round(this.stats.possession[1] / tot * 100)] }),
      pens: this.pens ? this.pens.sc : null, scout: this.learn ? this.scoutProfile(this.learn[1] ? 0 : 1) : null, learnLog: this.learn ? (this.learn[0] || this.learn[1]).log : null,
      agg: this.cfg.agg ? [this.score[0] + this.cfg.agg[0], this.score[1] + this.cfg.agg[1]] : undefined,
      won: this.cfg.agg && this.pens ? this.pens.sc[0] > this.pens.sc[1] : this.score[0] > this.score[1] || (this.pens && this.pens.sc[0] > this.pens.sc[1]), draw: this.score[0] === this.score[1] && !this.pens,
    };
    if (this.cfg.onEnd) this.cfg.onEnd(this.result);
  };

  /* =============================== RENDER ================================ */
  /*
   * "2.5D" pixel renderer. Everything is still flat 2D pixel art, but it is
   * drawn through a broadcast-style perspective camera (Mode-7 technique):
   *   - the pitch is a flat texture, resampled one screen row at a time so it
   *     shrinks into the distance;
   *   - the stands are flat pixel billboards stood up around the pitch, drawn
   *     column by column at their real depth;
   *   - players are small pixel sprites, scaled by depth and depth-sorted;
   *   - the ball and the goal frames use a real height (z) axis, with ground
   *     shadows that separate from the ball as it rises.
   * The match simulation is unchanged: it still works on the 2D top-down pitch.
   */
  // Three cameras. TV is the broadcast view from JODIO's reference shot: a high gantry camera ~34 m up and ~95 m
  // back, about 47 m of pitch across the middle of the screen and players near true scale. WIDE is the closer
  // high view, CLOSE the zoomed-in arcade view. Actor sizes divide by ZOOM; FY = how much the camera follows the ball up/down.
  const CAMS = {
    // v355 (JODIO): the 2D looks use the same on-screen size as the 3D camera. F = 3D pixels per metre at the focus point (view height / (2 tan(fov/2)) / camera distance) x BACK, so a player and the ball are the same size in every graphics mode
    fc: { F: 835, H: 36.7, BACK: 97, ROW: 128, Z: 2.4, FY: 0.5 },
    tv: { F: 1034, H: 29.6, BACK: 97, ROW: 128, Z: 2.4, FY: 0.5 },
    dyn: { F: 1100, H: 29.6, BACK: 97, ROW: 128, Z: 2.4, FY: 0.6 },        // v419: dynamic, stadium, touchline and end to end
    stadium: { F: 900, H: 40, BACK: 97, ROW: 128, Z: 2.1, FY: 0.4 },
    end: { F: 1034, H: 29.6, BACK: 97, ROW: 128, Z: 2.1, FY: 0.5 },
  };
  const CAM_ORDER = ['tv', 'dyn', 'fc', 'stadium', 'low', 'end'];      // v462 (JODIO): Touchline and End to end are back; Wide and Close stay out
 ;
  // Graphics: canvas resolution (share of 1080 lines) per preset. Auto starts high and steps down by itself when frames run long.
  const GFX_Q = { ultra: 1440 / 1080, '3d': 1, high: 1, med: 0.67, low: 0.5, potato: 0.34 }, Q_STEPS = [1, 0.83, 0.67, 0.5, 0.34];
  const GFX_ORDER = ['3d', 'high', 'med', 'low', 'potato', 'auto'];   // v360 (JODIO): the in-game Gfx button cycles every look again (it was stuck on 3D)
  let ZOOM, CAM_F, CAM_H, CAM_HOR, CAM_BACK, CAM_FY;
  function useCam(mode) { const c = CAMS[mode] || CAMS.tv; ZOOM = c.Z; CAM_F = c.F; CAM_H = c.H; CAM_BACK = c.BACK; CAM_FY = c.FY; CAM_HOR = c.ROW + VOFF - c.H * c.F / c.BACK; }
  useCam('tv');
  const GPPM = 24;         // ground texture pixels per metre
  const GMX = 12, GMY_FAR = 6, GMY_NEAR = 12; // ground margins around the pitch (m)
  const STAND_H = 16, SPPM = 12; // stand height (m) and stand texture pixels per metre
  const BOARD_COLS = ['#ffd800', '#00a0ff', '#ff3060', '#ffffff', '#30e070', '#ff8a00'];

  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => clamp(Math.round(f >= 0 ? s + (255 - s) * f : s * (1 + f)), 0, 255);
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch).map(v => v.toString(16).padStart(2, '0')).join('');
  };

  const GFX = { ground: null, standsFar: null, standsEnd: null, sprite: null, faces: {} };

  function buildGround() {
    const W = (PITCH_W + GMX * 2) * GPPM, H = (PITCH_H + GMY_FAR + GMY_NEAR) * GPPM;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const r = RUT.DB.rng(99), K = GPPM / 8;
    const X = m => Math.round((m + GMX) * GPPM), Y = m => Math.round((m + GMY_FAR) * GPPM);
    // surround: concrete + seats beyond the run-off
    g.fillStyle = '#2a2a3a'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3 * K) for (let x = 0; x < W; x += 3 * K) if (r() < 0.5) { g.fillStyle = ['#3a3050', '#4a2a3a', '#2a3a5a'][Math.floor(r() * 3)]; g.fillRect(x, y, 2 * K, 2 * K); }
    // run-off turf
    g.fillStyle = '#4a7a38'; g.fillRect(X(-5), Y(-4), (PITCH_W + 10) * GPPM, (PITCH_H + 8) * GPPM);
    // mowing pattern: broad stripes across the length, soft natural greens like a TV pitch
    for (let i = 0; i < 15; i++) {
      g.fillStyle = i % 2 ? '#6f9c4c' : '#628e43';
      g.fillRect(X(i * PITCH_W / 15), Y(0), Math.ceil(PITCH_W / 15 * GPPM), PITCH_H * GPPM);
    }
    for (let j = 0; j < 8; j++) if (j % 2) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(X(0), Y(j * PITCH_H / 8), PITCH_W * GPPM, Math.ceil(PITCH_H / 8 * GPPM)); }
    // grass grain (dithered pixels)
    for (let k = 0; k < 16000 * K * K; k++) { g.fillStyle = r() < 0.5 ? 'rgba(20,50,10,0.10)' : 'rgba(255,255,220,0.07)'; g.fillRect(X(-5) + Math.floor(r() * (PITCH_W + 10) * GPPM), Y(-4) + Math.floor(r() * (PITCH_H + 8) * GPPM), K, K); }
    // pitch markings (2 texels thick so they survive perspective resampling)
    g.fillStyle = '#f4f4f4';
    const T = Math.round(1.5 * K), T2 = T >> 1;
    const hline = (x1, x2, y) => g.fillRect(X(x1), Y(y) - T2, X(x2) - X(x1) + T, T);
    const vline = (x, y1, y2) => g.fillRect(X(x) - T2, Y(y1), T, Y(y2) - Y(y1) + T);
    const rect = (x, y, w, h) => { hline(x, x + w, y); hline(x, x + w, y + h); vline(x, y, y + h); vline(x + w, y, y + h); };
    const arc = (cx, cy, rad, a0, a1) => { const n = Math.ceil(rad * GPPM * 7); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.fillRect(X(cx + Math.cos(a) * rad) - T2, Y(cy + Math.sin(a) * rad) - T2, T, T); } };
    rect(0, 0, PITCH_W, PITCH_H);
    vline(PITCH_W / 2, 0, PITCH_H);
    arc(PW2, PH2, 9.15, 0, Math.PI * 2);
    g.fillRect(X(PW2) - 2 * K, Y(PH2) - 2 * K, 4 * K, 4 * K);
    [0, 1].forEach(side => {
      rect(side ? PITCH_W - 16.5 : 0, PH2 - 20.16, 16.5, 40.32);
      rect(side ? PITCH_W - 5.5 : 0, PH2 - 9.16, 5.5, 18.32);
      const spot = side ? PITCH_W - 11 : 11;
      g.fillRect(X(spot) - 2 * K, Y(PH2) - 2 * K, 4 * K, 4 * K);
      const a = Math.acos(5.5 / 9.15);
      if (side) arc(spot, PH2, 9.15, Math.PI - a, Math.PI + a); else arc(spot, PH2, 9.15, -a, a);
    });
    [[0, 0, 0], [PITCH_W, 0, Math.PI / 2], [PITCH_W, PITCH_H, Math.PI], [0, PITCH_H, -Math.PI / 2]].forEach(([x, y, a]) => arc(x, y, 1, a, a + Math.PI / 2));
    // worn goalmouths
    [0, PITCH_W - 6].forEach(x0 => { for (let k = 0; k < 500 * K * K; k++) { g.fillStyle = 'rgba(120,90,50,0.18)'; g.fillRect(X(x0 + r() * 6), Y(PH2 - 4 + r() * 8), 2 * K, 2 * K); } });
    return c;
  }

  /** A stand billboard: tiers of pixel fans, aisles, a front wall and a roof. Two frames so the crowd can bounce. */
  function buildStands(widthM, seed) {
    const W = Math.round(widthM * 4), H = STAND_H * 4, UP = 3;
    const frames = [0, 1].map(frame => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const r = RUT.DB.rng(seed);
      // structure
      g.fillStyle = '#141428'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#2b2b46'; g.fillRect(0, 0, W, 8);                  // roof
      g.fillStyle = '#4a4a6a'; g.fillRect(0, 8, W, 1);
      for (let x = 0; x < W; x += 24) { g.fillStyle = '#0a0a18'; g.fillRect(x, 0, 2, 8); }
      g.fillStyle = '#20203a'; g.fillRect(0, 34, W, 4);                 // tier balcony with LED ribbon
      for (let x = 0; x < W; x += 6) { g.fillStyle = BOARD_COLS[(x / 6) % BOARD_COLS.length | 0]; g.fillRect(x, 35, 5, 2); }
      g.fillStyle = '#1a1a2e'; g.fillRect(0, H - 5, W, 5);              // front wall
      // fans: 2x3 pixel people with a coloured shirt and a head (muted under the floodlights)
      const shirts = ['#b04048', '#4058b0', '#c8c8d0', '#c8a840', '#3c9058', '#c06890', '#7a48b0', '#c87830'];
      const skins = ['#d8ac70', '#b07840', '#7a4a22', '#e8c49a', '#c89860'];
      [[10, 33, 0.72], [39, H - 6, 1]].forEach(([y0, y1, lit]) => {
        for (let y = y0; y < y1; y += 4) for (let x = 0; x < W; x += 3) {
          if ((x % 48) < 3) continue;                                       // aisle
          if (r() < 0.14) continue;                                         // empty seat
          const jump = frame && r() < 0.5 ? -1 : 0;
          g.globalAlpha = lit;
          g.fillStyle = shirts[Math.floor(r() * shirts.length)]; g.fillRect(x, y + 1 + jump, 2, 2);
          g.fillStyle = skins[Math.floor(r() * skins.length)]; g.fillRect(x, y + jump, 2, 1);
          if (frame && r() < 0.2) { g.fillStyle = '#ffffff'; g.fillRect(x + 1, y - 1 + jump, 1, 1); } // waving
          g.globalAlpha = 1;
        }
      });
      // shading: darker under the roof
      const grd = g.createLinearGradient(0, 9, 0, 26); grd.addColorStop(0, 'rgba(0,0,0,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 9, W, 17);
      const up = document.createElement('canvas'); up.width = W * UP; up.height = H * UP;   // soft, not blocky
      const ug = up.getContext('2d'); ug.imageSmoothingEnabled = true; ug.imageSmoothingQuality = 'high'; ug.drawImage(c, 0, 0, W * UP, H * UP);
      return up;
    });
    return frames;
  }

  P.setGfx = function (mode) { this.gfx = GFX_Q[mode] ? mode : 'auto'; if (this.gfx !== 'auto') this._q = GFX_Q[this.gfx]; try { localStorage.setItem('rut_gfx', this.gfx); } catch (e) {} RUT.load3D(); return this.gfx; };
  /** v151: the three.js renderer is only downloaded when Full 3D is chosen. */
  RUT.load3D = function () {
    if (RUT.Render3D || RUT._l3) return RUT._l3;
    const add = src => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
    return (RUT._l3 = add('js/three.min.js').then(() => add('js/render3d.js')).catch(e => { RUT._l3 = null; if (window.console) console.warn('3D renderer failed to load', e); }));
  };
  P.nextGfx = function () { return this.setGfx(GFX_ORDER[(GFX_ORDER.indexOf(this.gfx) + 1) % GFX_ORDER.length]); };
  P.nextCamera = function () { this.camMode = CAM_ORDER[(CAM_ORDER.indexOf(this.camMode) + 1) % CAM_ORDER.length]; return this.camMode; };

  /** Ultra graphics: draw the match with the WebGL renderer, then the pixel HUD on top. Returns false when 3D is unavailable (the pixel view at 1440 lines is used). */
  const ULTRA_WEBGL = false;                 // the WebGL character view is parked: Ultra keeps the same look as High, just at 1440 lines with finer detail
  /** v419: which way the end-to-end camera looks: up the pitch, the way the human's team attacks. */
  P.endDir = function () { const t = this.net ? this.net.me : this.human != null && this.human >= 0 ? this.human : 0; return this.teams[t] ? this.teams[t].dir : 1; };
  /** v419: should this player's stick be turned for the end-to-end camera? +1 / -1 = the way he looks, 0 = no. Free-kick, penalty and shot aiming already think in screen directions. */
  P.stickDir = function (c) {
    if (this._so || this.net && this.penaltyKick || this.camMode !== 'end' || !c || !this._u3 || this._u3Fail || this.gfx !== '3d') return 0; const p = c.controlled, b = this.ball;
    if (p && b.owner === p && (c.hold === 'shoot' || this.penaltyKick || this.spMode(p, c))) return 0; return this.endDir();
  };
  /** v420: 0..1, how far the camera has moved in on the ball: quickly in when a shot is struck, gently out again when it is over. Drawing only. */
  P.shotZoom = function (dt) {
    if (NEVER_CLOSE) return null;
    const b = this.ball, Z = this._zm || (this._zm = { k: 0, t: 0, x: b.x, y: b.y, w: 0, p: 0, h: 0 });
    // v451 (JODIO): it already moves in while he lines the shot up and swings, further for a power shot, a long shot or a curler, and it stays on him for a blink after the strike
    let wu = 0, big = 0, sh = null; { const o = b.owner, c = o && this.ctlOf(o); if (o && c && o._sw && o._sw.act === 'lob' && this.phase === 'play' && !this.sp && !this.spCamera()) { wu = 0.45; sh = o; } else if (o && this.phase === 'play' && !this._so && !this.sp && !this.penaltyKick && !this.spCamera() && !this._spK && !o.isGK) {
      if (c && c.strike) { wu = 1; big = c.strike.big ? 1 : 0; } else if (c && c.hold === 'shoot' && !(this.net && this.ctls[this.net.me] !== c)) { wu = 0.2 + 0.6 * clamp(c.charge, 0, 1); big = c.charge > 0.85 ? 0.6 : 0; } else if (!c && o._pl && o._pl.got === b.gotT && o._pl.q.type === 5) wu = 0.7; if (wu) sh = o; } }
    if (sh) { Z.who = sh; Z.h = 0.16; } else if (Z.h > 0 && !this.paused) Z.h -= dt; if (!this.paused) { Z.w += (wu - Z.w) * (1 - Math.exp(-dt / (wu > Z.w ? 0.14 : 0.3))); Z.p += ((wu ? big : Z.h > 0 && Z.p > 0.3 ? 1 : 0) - Z.p) * (1 - Math.exp(-dt / (wu ? 0.16 : 0.3))); }
    const on = !!(b.shot && !b.owner && this.phase === 'play' && !this._so && !this.spCamera() && !this._spK) || this.phase === 'goal' && this._gT != null && this._gT - this.phaseT < 0.5 && Z.k > 0.05;
    if (!this.paused) { Z.k += ((on ? 1 : 0) - Z.k) * (1 - Math.exp(-dt / (on ? 0.16 : 0.42))); if (Z.k < 0.004) Z.k = 0; const e = 1 - Math.exp(-dt / 0.09), q = Z.h > 0 && Z.who ? Z.who : b, live = Z.k > 0.02 || Z.w > 0.02; Z.x += (q.x - Z.x) * (live ? e : 1); Z.y += (q.y - Z.y) * (live ? e : 1); if (Z.w < 0.004) Z.w = 0; if (Z.p < 0.004) Z.p = 0; }
    const K = Math.max(Z.k * Z.k * (3 - 2 * Z.k), Z.w * Z.w * (3 - 2 * Z.w)); return K ? { k: K, p: Z.p, x: Z.x, y: Z.y, z: b.owner ? 0 : b.z } : null;
  };
  P.ultraDraw = function (ctx, camX, shake, crowdFrame, CW, CH) {
    const R3 = RUT.Render3D;
    if (!R3 || this._u3Fail || !R3.supported()) return false;
    try {
      if (!this._u3 || this._u3.ground !== GFX.ground) {
        if (this._u3) this._u3.dispose();
        this._u3 = R3.create({ W: PITCH_W, H: PITCH_H, ground: GFX.ground, standsFar: GFX.standsFar, standsEnd: GFX.standsEnd, GMX, GMY_FAR, GMY_NEAR, STAND_H, GOAL_HALF, GOAL_H, NET_DEPTH, NET_TOP_BACK, BOARD_COLS, stadium: this.cfg.stadium || null, fanCols: (this.cfg.stadium && this.cfg.stadium.fans === 'home' && this.teams && this.teams[0]) ? this.teams[0].kit : null, clubName: this.teams && this.teams[0] ? this.teams[0].name : '' });
      }
      const U = this._u3, now = performance.now(), dt = clamp((now - (this._u3t || now)) / 1000, 0, 0.1); this._u3t = now;
      // too heavy for this machine? after a couple of seconds of slow frames drop to High so the game stays playable
      this._u3n = (this._u3n || 0) + 1; this._u3sum = (this._u3sum || 0) + dt;
      if (this._u3scale == null) { const q = this.startQ(); this._u3scale = q[1]; }
      if (this._u3n >= (this._u3w || 70) || this._u3sum > 1.5 && this._u3n > 11) {      // v465: a slow computer gets its lighter picture after 1.5 s, not after 70 slow frames
        const av = this._u3sum / this._u3n, u = this._u3scale, q = this._u2q || 1; this._u3w = 150; let ch = false;       // v418: slow: first a softer stadium, then the players, and only then further down; fast: the stadium sharpens again
        if (av > 0.0225 && !window.RUT_KEEP3D) { ch = true; const f = av > 0.034 ? 0.72 : 0.86; const bad = av > 0.05 && window.RUT_RES !== '2k', q0 = bad ? Math.min(0.72, this._qMin) : this._qMin, u0 = bad ? Math.min(0.5, this._uMin) : this._uMin, um = Math.max(0.5, u0), qm = Math.max(0.72, q0);      // v441: under 20 pictures a second it may still go lower, so the game stays playable
          if (u > um) this._u3scale = Math.max(um, u * f); else if (q > qm) this._u2q = Math.max(qm, q * f); else if (u > u0) this._u3scale = Math.max(u0, u * f); else if (q > q0) this._u2q = Math.max(q0, q * f); else ch = false; }
        else if (av < 0.0175 && !document.hidden) { if (q < (this._qTop || 1) - 0.02 && !this._qUp) { this._qUp = 1; ch = true; this._u2q = Math.min(this._qTop, q * 1.12); } else if (u < (this._uTop || 1)) { ch = true; this._u3scale = Math.min(this._uTop || 1, u * 1.1); } }
        if (ch) try { localStorage.setItem('rut_sharp2', JSON.stringify([+(this._u2q || 1).toFixed(3), +this._u3scale.toFixed(3), window.RUT_HD ? 2 : 1])); } catch (e) { /* storage off */ }
        this._u3n = this._u3sum = 0; }
      const lowGPU = !!window.RUT_LOW_GPU, frame3D = this._u3frame = (this._u3frame || 0) + 1;
      const prior = this._stadiumCamera;
      const cameraMoved = !prior || this._zm && (this._zm.k > 0 || this._zm.w > 0) || Math.abs(prior.x - camX) > 0.08 || Math.abs(prior.y - this.cam.y) > 0.08 || prior.mode !== this.camMode;
      const draw3D = !lowGPU || cameraMoved || this.phase === 'replay' || this.spCamera() || this._spK || frame3D === 1 || frame3D % 4 === 0 || shake || this.phase === 'goal';
      if (draw3D) this._stadiumCamera = { x: camX, y: this.cam.y, mode: this.camMode };
      const gs = Math.min(1, (this._u3scale || 0.6) * OUT_H / CH), GW = Math.round(CW * gs), GH = Math.round(CH * gs);
      const cine = this.phase === 'replay' ? this.cineCam(dt) : this.celCam(dt); let spc = this.spView === 'tv' || NEVER_CLOSE && this.sp && this.sp.kind === 'CORNER' && !this._so || cine || this.phase === 'replay' ? null : this.spCamera(); if (spc && spc.lng) { const o9 = this.ball.owner, c9 = o9 && this.ctlOf(o9), m9 = o9 && this.spMode(o9, c9); if (this.net && c9 !== this.ctls[this.net.me]) spc = null; else if (m9) { const T9 = this.spTarget(m9, { spAim: (c9.spAim || 0) * 0.5, spH: c9.spH });      // the camera turns half as far as the aim, so the cursor settles
        spc.gx = T9.x; spc.gy = T9.y; this._lngT = T9; } else if (this._lngT) { spc.gx = this._lngT.x; spc.gy = this._lngT.y; } }      // v419: the set-piece camera stays with the strike for a moment before it lets go
      if (spc) { const o = this.ball.owner, r = o && o._runUp, cc = o && this.ctlOf(o); this._spK = { c: spc, t: 0 }; spc = Object.assign({ view: this.spView || 'behind', run: r ? 1 - clamp(r.left / r.T, 0, 1) : 0, lf: o && this.leftFoot(o) ? -1 : 1, far: o ? (r => Math.max(0, r.back - 3.8 + (r.side - 2.3) * 0.9))(this.runStyle(o, spc.pen)) : 0, aim: spc.lng ? 0 : cc ? cc.spAim || (spc.pen ? (cc.aim || 0) * 0.5 : 0) : 0 }, spc); this._spK.c = spc; }
      else if (this._spK && !(NEVER_CLOSE && this._spK.c.corner) && !cine) { const q = this._spK, b = this.ball; q.t += this.paused ? 0 : dt; if (q.t < (this._so ? 9 : q.c.corner ? 0.5 : q.c.pen ? 1.6 : 1.15) && (!b.owner || this._so) && (this.phase === 'play' || this.phase === 'goal')) spc = Object.assign({}, q.c, { run: 1, follow: { x: b.x, y: b.y, z: b.z, t: q.t } }); else this._spK = null; }
      U.frame(this, { w: GW, h: GH, mode: this.camMode, endDir: this.endDir(), cine, zoom: this.shotZoom(dt), camX, camY: this.cam.y, fy: CAM_FY, shake, crowd: crowdFrame, dt, draw: draw3D, sprites: true, gpuBall: !!(RUT.FigGL && RUT.FigGL.ready()), spCam: spc });   // v394: weak GPUs cache the stadium between refreshes; the moving match layer and controls stay at display speed
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(U.canvas, 0, 0, CW, CH); ctx.restore();
      const proj = (x, y, z) => { const q = U.proj(x, y, z, VIEW_W, VIEW_H); if (q.d < 0.6) { q.x = q.y = -9999; q.k = 0.01; } return q; };      // what is behind the lens is not drawn
      this._cam3 = U.look.k ? U : null; this.proj = proj; this._cv = ctx.canvas;
      this.drawGroundFx(ctx, proj); if (!cine) this.drawFcGround(ctx, proj);
      // v171 (JODIO: "the players look the same as normal mode, with the better 3D physics"): soft shadows, then the pixel players and the ball, far to near
      const G3 = RUT.FigGL && RUT.FigGL.begin(CW, CH) ? RUT.FigGL : null;   // v413: players, ball and shadows drawn live on the GPU (js/figgl.js); the painted sprites below are the fallback
      this._rdt = dt; if (G3) this.worldFx(ctx, proj, dt * (this.phase === 'replay' ? this._slow || 1 : 1));
      if (!G3) this.players.forEach(p => { const ro = this.runOff(p), s = proj(p.x + (ro ? ro.x : 0) + 0.25 / ZOOM, p.y + (ro ? ro.y : 0), 0), a = s.k / ZOOM * PLAYER_BIG * this._sizeOf(p); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(s.x + 0.4 * a, s.y, 0.62 * a, 0.2 * a, 0, 0, Math.PI * 2); ctx.fill(); });
      { const kOf = (x, y) => proj(x, y, 0).k;   // v185: sorted by distance to the camera (the set-piece camera looks down the pitch, not across it)
        const items = this.players.map(p => { const ro = this.runOff(p); const near = cine ? proj(p.x, p.y, 1).d < 4.6 && !(this._dir && this.players[this._dir.pi] === p) : spc && this._cam3 && U.look.k > 0.8 && this.ball.last !== p && this.ball.owner !== p && proj(p.x, p.y, 1).d < 9; return { y: near ? 0 : kOf(p.x + (ro ? ro.x : 0), p.y + (ro ? ro.y : 0)), draw: d => this.drawPlayer3D(ctx, p, proj, G3, d) }; });   // v177: the ball joins the depth sort so a player never hides it
        { const bp = this.ballDrawPos(); items.push({ y: kOf(bp.x, bp.y) * 1.002, ball: 1, draw: d => this.drawBall3D(ctx, this.ball, proj, G3, d) }); }
        this.trWallItems(ctx, proj, kOf, G3).forEach(it => items.push(it)); if (this._cam3) for (let i = items.length - 1; i >= 0; i--) if (items[i].y < 0.02) items.splice(i, 1); items.sort((a, c) => a.y - c.y);
        if (!G3) items.forEach(it => it.draw());
        else { const n = items.length, hud = []; items.map((it, i) => [it, i]).sort((a, c) => (a[0].ball || 0) - (c[0].ball || 0)).forEach(([it, i]) => { const h = it.draw(n - 1 - i); if (typeof h === 'function') hud.push(h); }); const gc = G3.end(n, U.tilt()); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(gc, 0, 0); ctx.restore(); hud.forEach(f => f()); } }
      const b = this.ball, tc = G3 ? null : { shot: '#ffffff' }[b.trailType];
      if (tc) b.trail.forEach((q, i) => { const s = proj(q.x, q.y, q.z + 0.11); ctx.globalAlpha = i / b.trail.length * 0.8; ctx.fillStyle = tc; const w = Math.max(2, Math.round(0.25 * s.k / ZOOM)); ctx.fillRect(Math.round(s.x - w / 2), Math.round(s.y - w / 2), w, w); });
      ctx.globalAlpha = 1;
      if (G3) this.bootFx(ctx, proj, dt * (this.phase === 'replay' ? this._slow || 1 : 1));
      this.starShow(ctx, proj);
      this.drawOverlay(ctx, proj, false);
      return true;
    } catch (e) {
      if (window.console) console.warn('Ultra 3D failed, using the pixel view', e);
      this._u3Fail = true; try { this._u3 && this._u3.dispose(); } catch (e2) { /* gone */ } this._u3 = null;
      return false;
    }
  };

  /* The Mode-7 ground drawn on the GPU: one WebGL pass instead of ~700 drawImage strips per frame. Same projection maths as the strip loop
   * (which stays as the fallback); the ground texture is uploaded once per pitch and mip-mapped so the far rows filter cleanly. */
  P.groundGL = function (ctx, G, a) {
    let S = this._gg;
    if (S === false) return false;
    try {
      if (!S) {
        const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
        const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
        if (!gl || Math.max(G.width, G.height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) { this._gg = false; return false; }
        const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const pr = gl.createProgram();
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
        gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize, uTexSize;
uniform float uSC, uOx, uOy, uHor, uK, uF, uVW, uCamX, uCamY, uGMX, uGMYF, uGPPM, uStart;
out vec4 o;
void main(){
  float row = uSize.y - gl_FragCoord.y;
  float t = row / uSC - uOy - uHor;
  float d = uK / max(t, 0.0001);
  float wy = uCamY - d;
  float halfW = (uVW * 0.5) * d / uF;
  float left = uCamX - halfW - uOx * d / uF;
  float wx = left + (gl_FragCoord.x / uSize.x) * 2.0 * halfW;
  vec2 sp = vec2((wx + uGMX) * uGPPM, (wy + uGMYF) * uGPPM);
  vec4 c = texture(uTex, sp / uTexSize);
  if (row < uStart || t <= 0.0 || sp.x < 0.0 || sp.y < 0.0 || sp.x >= uTexSize.x || sp.y >= uTexSize.y) discard;
  o = vec4(c.rgb, 1.0);
}`));
        gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, G);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        const U = {}; ['uTex', 'uSize', 'uTexSize', 'uSC', 'uOx', 'uOy', 'uHor', 'uK', 'uF', 'uVW', 'uCamX', 'uCamY', 'uGMX', 'uGMYF', 'uGPPM', 'uStart'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
        S = this._gg = { cv, gl, pr, tex, U, G, vao: gl.createVertexArray() };
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this._gg = null; });
      }
      if (S.G !== G) { this._gg = null; return this.groundGL(ctx, G, a); }
      const { cv, gl, U } = S;
      if (cv.width !== a.CW || cv.height !== a.CH) { cv.width = a.CW; cv.height = a.CH; }
      // v105: only the rows below the horizon hold ground: scissor the pass to them and copy just that block (the sky rows were transparent anyway)
      const gy0 = Math.min(a.CH - 1, Math.max(0, Math.ceil((a.hor + 1) * a.SC))), gh = a.CH - gy0;
      gl.viewport(0, 0, a.CW, a.CH); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, a.CW, gh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(S.pr); gl.bindVertexArray(S.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex);
      gl.uniform1i(U.uTex, 0); gl.uniform2f(U.uSize, a.CW, a.CH); gl.uniform2f(U.uTexSize, G.width, G.height);
      gl.uniform1f(U.uSC, a.SC); gl.uniform1f(U.uOx, a.ox); gl.uniform1f(U.uOy, a.oy); gl.uniform1f(U.uHor, a.hor); gl.uniform1f(U.uK, a.K); gl.uniform1f(U.uF, a.F);
      gl.uniform1f(U.uVW, a.VW); gl.uniform1f(U.uCamX, a.camX); gl.uniform1f(U.uCamY, a.camY); gl.uniform1f(U.uGMX, GMX); gl.uniform1f(U.uGMYF, GMY_FAR); gl.uniform1f(U.uGPPM, GPPM);
      gl.uniform1f(U.uStart, Math.max(0, Math.ceil((a.hor + 1) * a.SC)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, 0, gy0, a.CW, gh, 0, gy0, a.CW, gh); ctx.restore();
      return true;
    } catch (err) { this._gg = false; return false; }
  };
  /** v418: how sharp to start: [players, ball and HUD; stadium], as a share of 1080 lines. Strong machines get the real pixels of the screen (up to 1.5x); weaker ones start high too and
   *  step down only if frames are really slow. What this device could hold is remembered, so the next match starts there. */
  const HD_Q = 1440 / 1080;
  P.startQ = function () {
    const sw = RUT.FigGL && RUT.FigGL.software(), low = !!window.RUT_LOW_GPU, hd = !!window.RUT_HD && !sw, cv = this.canvas, px = cv && cv.clientHeight ? cv.clientHeight * (window.devicePixelRatio || 1) / OUT_H : 1; let k = null;
    try { k = JSON.parse(localStorage.getItem('rut_sharp2') || 'null'); } catch (e) { /* start fresh */ }
    // v441 (JODIO): a computer starts at 2K (1440 lines) and never goes under 1080 lines by itself; with 2K chosen in Settings it stays at 2K
    const top = sw ? 0.5 : low ? 1 : hd ? clamp(px, HD_Q, 1.5) : clamp(px, 1, 1.5), force = hd && window.RUT_RES === '2k'; this._qTop = top; this._uTop = hd ? HD_Q : 1; this._qMin = force ? HD_Q : sw || low ? 0.42 : 1; this._uMin = force ? 1 : sw || low ? 0.34 : 0.7;
    const q = !force && Array.isArray(k) && k[2] === (hd ? 2 : 1) && k[0] > 0.3 && k[1] > 0.3 ? [Math.min(top, k[0] * 1.08), Math.min(this._uTop, k[1])] : [top, sw ? 0.34 : low ? 0.6 : hd ? 1.1 : 0.9]; return [Math.max(this._qMin, q[0]), Math.max(this._uMin, q[1])];
  };
  P.render = function (ctx) {
    if (!GFX.ground) {
      GFX.ground = buildGround();
      GFX.standsFar = buildStands(PITCH_W + GMX * 2, 7);
      GFX.standsEnd = buildStands(PITCH_H + GMY_FAR + GMY_NEAR, 11);
      GFX.sprite = document.createElement('canvas'); GFX.sprite.width = 32; GFX.sprite.height = 40;
    }
    this._cine = !NEVER_CLOSE && this.phase === 'replay' && !!this._dir && !this.oneView || !NEVER_CLOSE && this.phase === 'goal' && !!this.celebration && !this.celebration.run && !this.training && !this._so && !!this._u3 && !this._u3Fail; if (this.phase === 'replay' && this._cutC !== this._cutN) { this._cutC = this._cutN; const B = this.ball; Object.assign(this.cam, { x: B.x, y: B.y, vx: 0, vy: 0 }); } useCam(this._cine ? 'tv' : this.camMode);
    const b = this.ball;
    // ---- camera: follows the ball, leads it a little
    const ft = this.phase === 'goal' && this.celebration ? this.celebration.p : b;   // after a goal the camera follows the scorer to the corner
    { // v418: the camera is on a spring, so it glides off and settles without a jerk, at any frame rate. In Rush it is much keener
      const C = this.cam, now = performance.now(), dt = clamp((now - (this._camT || now)) / 1000, 0, 0.1), quick = this.cfg.rush ? 1.7 : this.n7 ? 1.45 : 1, tx = ft.x + clamp((ft.vx || 0) * 0.35, -7, 7), ty = ft.y; this._camT = now;
      if (!this.paused && dt > 0) { if (Math.abs(tx - C.x) > 45) { C.x = tx; C.y = ty; C.vx = C.vy = 0; } let left = dt; while (left > 1e-4) { const h = Math.min(left, 1 / 120); left -= h; const wx = 6.4 * quick, wy = 5 * quick; C.vx = (C.vx || 0) + (wx * wx * (tx - C.x) - 2 * wx * (C.vx || 0)) * h; C.vy = (C.vy || 0) + (wy * wy * (ty - C.y) - 2 * wy * (C.vy || 0)) * h; C.x += C.vx * h; C.y += C.vy * h; } }
    }
    const camX = clamp(this.cam.x, 12, PITCH_W - 12);
    const camY = this.cam.y * CAM_FY + PH2 * (1 - CAM_FY) + CAM_BACK;
    let shake = 0; this.effects.forEach(e => { if (e.type === 'shake') shake = 2; });
    const ox = shake ? Math.round((Math.random() - 0.5) * shake * 2) : 0, oy = shake ? Math.round((Math.random() - 0.5) * shake * 2) : 0;
    const proj = (wx, wy, wz) => {
      const d = Math.max(4, camY - wy), k = CAM_F / d;
      return { x: VIEW_W / 2 + (wx - camX) * k + ox, y: CAM_HOR + CAM_H * k - (wz || 0) * k + oy, k };
    };
    this.proj = proj; this._cv = ctx.canvas;
    // full screen: the drawing space follows the window's aspect (4:3 up to ultra-wide) at 1080 lines (times the adaptive quality)
    const gpuFig = !!(RUT.FigGL && RUT.FigGL.ready()) && this.gfx === '3d' && !this._u3Fail, weakScale = gpuFig ? (this._u2q || (this._u2q = this.startQ()[0])) : window.RUT_LOW_GPU ? Math.min(this._u3scale || 0.44, 0.44) : (this._u3scale || 0.65);   // v413: the players, ball and HUD get a sharp canvas of their own size; only the stadium behind them is drawn at the adaptive scale
    if (this.gfx !== 'auto') this._q = GFX_Q[this.gfx] * weakScale;
    else this._q = Math.min(this._q || 1, weakScale);   // v394: weak GPUs cap the internal resolution while keeping the high-quality materials and lighting
    const LQ = this._q || 1, lite = LQ <= 0.85, lite2 = LQ <= 0.5, lite3 = LQ <= 0.35;      // cheaper drawing on weak machines
    { const PX = RUT.PixelArt; if (PX && PX.setHD && PX.isHD() === lite) PX.setHD(!lite); }                                       // HD sprites (more parts, 1.4x supersampled) unless the machine is struggling
    { const cv = ctx.canvas, asp = cv.clientWidth > 50 && cv.clientHeight > 50 ? cv.clientWidth / cv.clientHeight : 4 / 3, q = this._q || 1;
      VIEW_W = clamp(Math.round(VIEW_H * asp), 360, 840);     // portrait phones get a square view, letterboxed by the canvas (object-fit)
      { const c = CAMS[this.camMode] || CAMS.tv, f = Math.min(1, VIEW_W / 480); CAM_F = c.F * f; CAM_HOR = c.ROW + VOFF - c.H * CAM_F / c.BACK; }   // a narrow view pulls the camera back so the same width of pitch stays visible
      const wantW = Math.round(VIEW_W * 3 * q), wantH = Math.round(OUT_H * q);
      if (cv.width !== wantW || cv.height !== wantH) { cv.width = wantW; cv.height = wantH; } }
    const CW = ctx.canvas.width, CH = ctx.canvas.height; SC = CH / VIEW_H;
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    ctx.imageSmoothingEnabled = !lite3; ctx.imageSmoothingQuality = lite ? 'low' : 'high';
    const crowdFrame = (this.phase === 'goal' || this.goalFlash > 0) ? (Math.floor(this.t * 8) % 2) : (Math.floor(this.t * 1.5) % 7 === 0 ? 1 : 0);
    if (this.ultraDraw(ctx, camX, !!shake, crowdFrame, CW, CH)) return;       // Ultra: the real 3D renderer (js/render3d.js) at 1440 lines

    // ---- sky
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.6);
    sky.addColorStop(0, '#070a22'); sky.addColorStop(1, '#3a2458');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // ---- far stand (a wall at the far edge of the ground)
    const far = proj(-GMX, -GMY_FAR, 0), farR = proj(PITCH_W + GMX, -GMY_FAR, 0);
    ctx.drawImage(GFX.standsFar[crowdFrame], Math.round(far.x), Math.round(far.y - STAND_H * far.k), Math.round(farR.x - far.x), Math.round(STAND_H * far.k));
    // floodlight towers on the far roof
    [-6, 30, 75, 111].forEach(lx => {
      const q = proj(lx, -GMY_FAR, STAND_H + 6), base = proj(lx, -GMY_FAR, STAND_H);
      ctx.fillStyle = '#30304a'; ctx.fillRect(Math.round(q.x), Math.round(q.y), Math.max(1, Math.round(q.k * 0.4)), Math.round(base.y - q.y));
      ctx.fillStyle = '#fffbe0'; ctx.fillRect(Math.round(q.x - q.k * 1.2), Math.round(q.y - q.k), Math.round(q.k * 2.8), Math.round(q.k * 1.2));
      if (!lite) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, q.k * 9);
      glow.addColorStop(0, 'rgba(255,250,210,0.55)'); glow.addColorStop(1, 'rgba(255,250,210,0)');
      ctx.fillStyle = glow; ctx.fillRect(q.x - q.k * 9, q.y - q.k * 9, q.k * 18, q.k * 18);
      ctx.restore(); }
    });

    // ---- end stands (walls along the goal lines), drawn far → near column by column
    const endTex = GFX.standsEnd[crowdFrame], endW = endTex.width;
    [-GMX, PITCH_W + GMX].forEach(wx => {
      const step = lite ? 0.5 : LQ > 1.2 ? 0.1 : 0.2;
      for (let wy = -GMY_FAR; wy < PITCH_H + GMY_NEAR; wy += step) {
        const a = proj(wx, wy, 0), c2 = proj(wx, wy + step, 0);
        const x0 = Math.min(a.x, c2.x), w = Math.abs(c2.x - a.x) + 1;
        if (x0 > VIEW_W || x0 + w < 0) continue;
        const sx0 = Math.floor((wy + GMY_FAR) * SPPM);
        const flip = wx > 0 ? sx0 : endW - 1 - sx0;
        ctx.drawImage(endTex, clamp(flip, 0, endW - 1), 0, 1, endTex.height, Math.floor(x0), Math.round(a.y - STAND_H * a.k), Math.ceil(w), Math.round(STAND_H * a.k));
      }
    });

    // ---- ground: Mode-7 style, one screen row at a time
    const G = GFX.ground;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);          // one device row at a time, exact 720p
    const RS = lite2 ? 2 : 1;                                  // lite: two device rows per strip
    const onGPU = this.groundGL(ctx, G, { CW, CH, SC, ox, oy, hor: CAM_HOR, K: CAM_H * CAM_F, F: CAM_F, VW: VIEW_W, camX, camY });
    for (let dyp = onGPU ? CH : Math.max(0, Math.ceil((CAM_HOR + 1) * SC)); dyp < CH; dyp += RS) {
      const rowD = (y) => CAM_H * CAM_F / (y / SC - oy + 0.5 / SC - CAM_HOR);
      const d = rowD(dyp), wy = camY - d;
      if (wy < -GMY_FAR) continue;
      const srcY = (wy + GMY_FAR) * GPPM;
      if (srcY >= G.height) break;
      const srcH = clamp((rowD(dyp + RS) - d) * GPPM, 1, 8);
      const halfW = (VIEW_W / 2) * d / CAM_F;
      const left = camX - halfW - ox * d / CAM_F;
      let srcX = (left + GMX) * GPPM, srcW = halfW * 2 * GPPM, dx = 0, dw = CW;
      if (srcX < 0) { const cut = -srcX; dx = cut / srcW * CW; dw -= dx; srcW -= cut; srcX = 0; }
      if (srcX + srcW > G.width) { const cut = srcX + srcW - G.width; dw -= cut / (halfW * 2 * GPPM) * CW; srcW -= cut; }
      if (srcW <= 0 || dw <= 0) continue;
      ctx.drawImage(G, srcX, Math.min(srcY, G.height - srcH), srcW, srcH, dx, dyp, dw, RS);
    }
    ctx.restore();
    // distance haze + floodlight warmth
    if (!lite) {
      const haze = ctx.createLinearGradient(0, Math.max(0, far.y - 10), 0, VIEW_H);
      haze.addColorStop(0, 'rgba(120,110,170,0.28)'); haze.addColorStop(0.5, 'rgba(120,110,170,0.06)'); haze.addColorStop(1, 'rgba(255,240,200,0.05)');
      ctx.fillStyle = haze; ctx.fillRect(0, Math.max(0, far.y - 10), VIEW_W, VIEW_H);
    }

    // ---- advertising boards (vertical billboards standing on the ground)
    const boardSeg = (x1, y1, x2, y2, col) => {
      const a = proj(x1, y1, 0), c2 = proj(x2, y2, 0), a1 = proj(x1, y1, 0.9), c1 = proj(x2, y2, 0.9);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(a1.x, a1.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(Math.min(a.x, c2.x), Math.min(a.y, c2.y) - 1, Math.abs(c2.x - a.x), 1);
    };
    for (let i = 0, x = -5; x < PITCH_W + 5; x += 6, i++) boardSeg(x, -3.5, x + 5.8, -3.5, BOARD_COLS[i % BOARD_COLS.length]);
    for (let i = 0, y = -3.5; y < PITCH_H + 3.5; y += 6, i++) { boardSeg(-4, y, -4, y + 5.8, BOARD_COLS[(i + 2) % BOARD_COLS.length]); boardSeg(PITCH_W + 4, y, PITCH_W + 4, y + 5.8, BOARD_COLS[(i + 4) % BOARD_COLS.length]); }

    // ---- ground-level effects: Pinged+ lasers, rings, offside line, Rapid+ trails, shadows
    this.drawGroundFx(ctx, proj);
    this.drawFcGround(ctx, proj);
    this.players.forEach(p => p.trail.forEach(q => {
      const s = proj(q.x, q.y, 0);
      ctx.globalAlpha = (1 - q.t / q.life) * 0.55; ctx.fillStyle = '#ffe600';
      const ak = s.k / ZOOM; ctx.fillRect(Math.round(s.x - 0.3 * ak), Math.round(s.y - 1.7 * ak), Math.max(2, Math.round(0.6 * ak)), Math.round(1.7 * ak));
    }));
    ctx.globalAlpha = 1;
    // soft elliptical shadows (floodlights, so they fall slightly right)
    this.players.forEach(p => { const ro = this.runOff(p), s = proj(p.x + (ro ? ro.x : 0) + 0.25 / ZOOM, p.y + (ro ? ro.y : 0), 0), a = s.k / ZOOM * PLAYER_BIG * this._sizeOf(p); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(s.x + 0.4 * a, s.y, 0.62 * a, 0.2 * a, 0, 0, Math.PI * 2); ctx.fill(); });
    { const bp = this.ballDrawPos(), s = proj(bp.x, bp.y, 0), w = Math.max(1.5, 0.3 * s.k / ZOOM * ACTOR_BIG * BALL_BIG / (1 + b.z * 0.25)); ctx.fillStyle = 'rgba(0,0,0,' + (0.4 / (1 + b.z * 0.3)) + ')'; ctx.beginPath(); ctx.ellipse(s.x, s.y, w, w * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }

    // ---- depth-sorted 3D objects: players, ball, goal frames (far → near)
    const items = this.players.map(p => ({ y: p.y, draw: () => this.drawPlayer3D(ctx, p, proj) }));
    items.push({ y: b.y + 0.01, draw: () => this.drawBall3D(ctx, b, proj) });
    [0, 1].forEach(side => {
      items.push({ y: PH2 - GOAL_HALF - 0.05, draw: () => this.drawGoal3D(ctx, side, proj, 'back') });
      items.push({ y: PH2 + GOAL_HALF + 0.05, draw: () => this.drawGoal3D(ctx, side, proj, 'front') });
    });
    items.sort((a, c) => a.y - c.y).forEach(it => it.draw());

    // ball trail (Finesse cyan curve / Power red streak / Pinged laser / Trivela purple)
    const tc = { shot: '#ffffff' }[b.trailType];
    if (tc) b.trail.forEach((q, i) => { const s = proj(q.x, q.y, q.z + 0.11); ctx.globalAlpha = i / b.trail.length * 0.8; ctx.fillStyle = tc; const w = Math.max(2, Math.round(0.25 * s.k / ZOOM)); ctx.fillRect(Math.round(s.x - w / 2), Math.round(s.y - w / 2), w, w); });
    ctx.globalAlpha = 1;

    this.drawOverlay(ctx, proj, lite);
  };

  { const render0 = P.render;
    P.render = function (ctx) {                                                         // during a replay, draw the recorded frame (blended between snapshots) instead of the live players
      if (this.phase !== 'replay' || !this._rp) return render0.call(this, ctx);
      const n = this._rp.length, F = this.replayAt(), i = Math.min(n - 1, Math.floor(F)), k = Math.min(1, F - i), f = this._rp[i], g = this._rp[Math.min(n - 1, i + 1)];
      const ps = f.ps.map((p, j) => { const q = Object.assign({}, p), r = g.ps[j]; q.x = p.x + (r.x - p.x) * k; q.y = p.y + (r.y - p.y) * k; return q; });
      const bq = Object.assign({}, f.b); bq.x += (g.b.x - f.b.x) * k; bq.y += (g.b.y - f.b.y) * k; bq.z += (g.b.z - f.b.z) * k; bq.owner = f.b.owner ? ps[f.ps.indexOf(f.b.owner)] : null;
      const rp = this.players, rb = this.ball; this.players = ps; this.ball = bq;
      try { return render0.call(this, ctx); } finally { this.players = rp; this.ball = rb; }
    };
  }

  /** Everything drawn over the scene in screen space: floating effects, celebration, vignette, radar and the HUD. */
  P.drawOverlay = function (ctx, proj, lite) {
    const b = this.ball;
    // ---- v166: PlayStyle+ logos ride over the heads of the players using them, smaller than before, in the colours of their card
    if (RUT.PSIcon && this.phase !== 'replay' && !(this._cam3 && this.camMode !== 'end')) for (const p of this.players) {
      const o = p.psOn; if (!o) continue;
      const age = this.t - o.t0, fade = o.off != null ? Math.max(0, 1 - (this.t - o.off) / 0.3) : 1, pop = Math.min(1, age * 8);
      const s = proj(p.x, p.y, 3.0 + Math.sin(age * 5) * 0.06), sz = Math.max(13, Math.round(s.k * 1.87 / ZOOM * (0.7 + 0.3 * pop)));   // v226 (JODIO): 10% bigger
      if (!p._psTint) { const c = p.card || {}; p._psTint = c.rarity === 'evo' ? 'evo' : c.promo || (c.cl ? 'clpromo' : c.rarity) || 'gold'; }
      ctx.globalAlpha = fade; ctx.drawImage(RUT.PSIcon.canvas(o.name, true, p._psTint), Math.round(s.x - sz / 2), Math.round(s.y - sz), sz, sz);
      { const fs = Math.max(8, Math.round(sz * 0.3)), label = String(o.name).replace(/\+$/, '').toUpperCase() + '+';   // v226 (JODIO): the PlayStyle's name on top of its logo
        ctx.font = `800 ${fs}px Barlow, 'Arial Narrow', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, fs * 0.28); ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(label, Math.round(s.x), Math.round(s.y - sz - 1));
        ctx.fillStyle = '#ffe08a'; ctx.fillText(label, Math.round(s.x), Math.round(s.y - sz - 1)); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
      ctx.globalAlpha = 1;
    }
    // ---- v251 Gametraits: a red round logo pops up to the RIGHT of the player doing it
    if (RUT.GT && this.phase !== 'replay' && !(this._cam3 && this.camMode !== 'end')) for (const p of this.players) {
      const o = p.gtOn; if (!o) continue;
      const age = this.t - o.t0; if (age > 1.5) { p.gtOn = null; continue; }
      const fade = age > 1.1 ? Math.max(0, 1 - (age - 1.1) / 0.4) : 1, pop = Math.min(1, age * 8);
      const s = proj(p.x, p.y, 1.6), sz = Math.max(9, Math.round(s.k * 0.95 / ZOOM * (0.7 + 0.3 * pop))), x = Math.round(s.x + sz * 0.8), y = Math.round(s.y - sz * 0.5);
      ctx.globalAlpha = fade; ctx.drawImage(RUT.GT.canvas(o.k, o.lv > 2 ? 3 : o.lv > 1), x, y, sz, sz);
      { const fs = Math.max(6, Math.round(sz * 0.36)), label = RUT.GT.BY[o.k].name.toUpperCase() + (o.lv > 2 ? ' GOLD' : o.lv > 1 ? '+' : '');
        ctx.font = `800 ${fs}px Barlow, 'Arial Narrow', sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, fs * 0.28); ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(label, x + sz + 3, y + sz / 2); ctx.fillStyle = o.lv > 2 ? '#ffd45a' : '#ff7b6e'; ctx.fillText(label, x + sz + 3, y + sz / 2); ctx.textBaseline = 'alphabetic'; }
      ctx.globalAlpha = 1;
    }
    // ---- floating effects: dust, text, cards
    this.effects.forEach(e => {
      const a = 1 - e.t / e.life;
      if (e.type === 'dust') { const s = proj(e.x, e.y, e.t * 1.5); ctx.fillStyle = 'rgba(220,220,200,' + a * 0.7 + ')'; ctx.fillRect(Math.round(s.x + e.t * 6), Math.round(s.y), Math.max(2, Math.round(s.k * 0.3 / ZOOM)), Math.max(2, Math.round(s.k * 0.3 / ZOOM))); }
      if (e.type === 'smoke') { const s = proj(e.x + (e.dx || 0) * e.t, e.y, 0.8 + e.t * 1.6), r = Math.max(3, s.k * (1.2 + e.t * 1.1) / ZOOM); ctx.globalAlpha = Math.max(0, a) * 0.38; ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      if (e.type === 'text') { const s = proj(e.x, e.y + 2, 2.4 + e.t * 1.5); this.pixelText(ctx, e.text, Math.round(s.x), Math.round(s.y), e.color, 'center', a); }
      if (e.type === 'card') { const s = proj(e.x, e.y, 2.6); const h = Math.min(1, e.t * 6); const w = Math.max(5, Math.round(s.k * 0.9 / ZOOM)), hh = Math.round(w * 1.4 * h); ctx.fillStyle = '#000'; ctx.fillRect(Math.round(s.x + s.k * 0.4 / ZOOM) - 1, Math.round(s.y - hh) - 1, w + 2, hh + 2); ctx.fillStyle = e.color; ctx.fillRect(Math.round(s.x + s.k * 0.4 / ZOOM), Math.round(s.y - hh), w, hh); }
    });

    this.ctls.forEach(c => {                                                   // the aim arrow while SHOOT is held
      if (!c || c.hold !== 'shoot' || !c.controlled || b.owner !== c.controlled || this.assist !== 'manual' || c.mBtn) return;
      const p = c.controlled, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, gy = PH2 + c.aim * (GOAL_HALF - 0.55);
      const L = 1.5, ux = (gx - p.x) / (len(gx - p.x, gy - p.y) || 1), uy = (gy - p.y) / (len(gx - p.x, gy - p.y) || 1);
      const tipZ = 0.4 + 2.4 * c.charge, col = Math.abs(c.aim) > 1 ? '#ff9020' : 'hsl(' + Math.round(50 - 50 * c.charge) + ',100%,55%)', N = 12;
      const px = [], gp = [];
      for (let i = 0; i <= N; i++) { const f = i / N, wx = p.x + ux * L * f, wy = p.y + uy * L * f; px.push(proj(wx, wy, 0.3)); gp.push(proj(wx, wy, 0)); }
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); gp.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); px.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
      const e = px[N], q = px[N - 1], an = Math.atan2(e.y - q.y, e.x - q.x), hs = 3.5;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(an) * hs, e.y + Math.sin(an) * hs); ctx.lineTo(e.x + Math.cos(an + 2.5) * hs, e.y + Math.sin(an + 2.5) * hs); ctx.lineTo(e.x + Math.cos(an - 2.5) * hs, e.y + Math.sin(an - 2.5) * hs); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
    this.drawCelebration(ctx, proj);
    if (this.phase === 'replay') {                                                      // v419: cinema bars, a small label with the angle, and a quick sweep across every cut
      const D = this._dir, bar = 13; ctx.fillStyle = 'rgba(4,6,18,.92)'; ctx.fillRect(0, 0, VIEW_W, bar); ctx.fillRect(0, VIEW_H - bar, VIEW_W, bar);
      const lab = D && D.kind === 'skill' ? 'SKILL REPLAY' : 'REPLAY', x = 14, y = bar + 9; ctx.fillStyle = 'rgba(8,12,36,.82)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 78, y); ctx.lineTo(x + 73, y + 14); ctx.lineTo(x - 5, y + 14); ctx.fill();
      ctx.fillStyle = Math.floor(performance.now() / 500) % 2 ? '#ff4d5e' : '#7a2030'; ctx.beginPath(); ctx.arc(x + 6, y + 7, 2.4, 0, 7); ctx.fill(); this.fcText(ctx, lab, x + 13, y + 7.4, '#ffffff', 'left', 8.5, 800);
      if (D && D.s.length > 1) for (let i = 0; i < D.s.length; i++) { ctx.fillStyle = i < D.i ? '#5fe39a' : 'rgba(255,255,255,.28)'; ctx.fillRect(x - 5 + i * 20, y + 17, 17, 2); if (i === D.i) { ctx.fillStyle = '#5fe39a'; ctx.fillRect(x - 5 + i * 20, y + 17, 17 * clamp(D.t / D.s[i].T, 0, 1), 2); } }
      if (!this.net) this.fcText(ctx, this.touchUI ? 'TAP TO SKIP' : 'PRESS ANY BUTTON TO SKIP', VIEW_W / 2, VIEW_H - bar / 2, 'rgba(255,255,255,.6)', 'center', 6, 700);
      if (D && D.t < 0.2 && D.i > 0) { const k = D.t / 0.2, X = -VIEW_W * 0.35 + VIEW_W * 1.7 * k; [['#5fe39a', 0, 0.16], ['#0b1436', -0.13, 0.2], ['#ffffff', -0.32, 0.05]].forEach(([c, o, w]) => { const a = X + o * VIEW_W, z = VIEW_W * w; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(a + 60, 0); ctx.lineTo(a + z + 60, 0); ctx.lineTo(a + z - 60, VIEW_H); ctx.lineTo(a - 60, VIEW_H); ctx.fill(); }); }
    }
    // vignette
    if (!GFX.vignette) {                                  // painted once at output size
      const vc = document.createElement('canvas'); vc.width = OUT_W; vc.height = OUT_H; const vx = vc.getContext('2d');
      const vg = vx.createRadialGradient(OUT_W / 2, OUT_H / 2, OUT_H * 0.45, OUT_W / 2, OUT_H / 2, OUT_W * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)');
      vx.fillStyle = vg; vx.fillRect(0, 0, OUT_W, OUT_H); GFX.vignette = vc;
    }
    if (!lite) ctx.drawImage(GFX.vignette, 0, 0, VIEW_W, VIEW_H);
    if (this.phase === 'replay') return; this.drawCursor(ctx);
    const dead = this._so || this.penaltyKick || this.sp && this.sp.taker && b.owner === this.sp.taker && this.ctlOf(b.owner) && this.spCamera(); if (!dead) this.drawRadar(ctx);
    this.drawHUD(ctx);
  };

  /** Lasers, rings and the offside line drawn on the pitch (screen space, through `proj`). */
  P.drawGroundFx = function (ctx, proj) {
    if (this._mfx) this.momFx(ctx, true); if (this.hx >= 44) { this.tcDraw(ctx, true); this.lxDraw(ctx, true); } else if (this.lk && this.phase === 'play') this.lkDraw(ctx, proj);
    this.effects.forEach(e => {
      const a = 1 - e.t / e.life;
      if (e.type === 'laser') {
        const p1 = proj(e.x1, e.y1, 0.2), p2 = proj(e.x2, e.y2, 0.2);
        ctx.strokeStyle = 'rgba(120,255,255,' + a + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      if (e.type === 'ring') { const q = proj(e.x, e.y, 0); ctx.strokeStyle = e.color; ctx.globalAlpha = a; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(q.x, q.y, (0.5 + e.t * 4) * q.k, (0.5 + e.t * 4) * q.k * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
      if (e.type === 'offside') { const p1 = proj(e.x, 0, 0), p2 = proj(e.x, PITCH_H, 0); ctx.strokeStyle = 'rgba(255,60,60,' + a + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); this.pixelText(ctx, 'OFFSIDE', Math.round(p1.x) + 3, Math.max(24, Math.round(p1.y) - 12), '#ff6060', 'left', a); }
    });
  };


  /** The power bar under the controlled player: fill colour by action, green sweet zone for shots, white tick = ideal pass weight. */
  P.drawPowerBar = function (ctx, p, c, cx, y) {
    const big = c.hold === 'shoot', W = big ? 40 : 26, H = big ? 6 : 4, x = Math.round(cx - W / 2);
    const col = { shoot: '#ff4040', pass: '#40c8ff', through: '#c070ff', lob: '#ffd040' }[c.hold];
    ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, W + 2, H + 2);
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(x, y, W, H);
    if (c.hold === 'shoot' && this.hx < 33) { const z = this.shotZone(p); ctx.fillStyle = 'rgba(80,255,80,0.55)'; ctx.fillRect(x + Math.round(z.lo * W), y, Math.max(1, Math.round((z.hi - z.lo) * W)), H); }
    ctx.fillStyle = col; ctx.fillRect(x, y + 1, Math.round(W * c.charge), H - 2);
    const ideal = this.barIdeal(p, c);
    if (ideal != null) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + Math.round(ideal * W), y - 1, 1, H + 2); }
    this.pixelText(ctx, { shoot: 'SHOT', pass: 'PASS', through: 'THRU', lob: 'LOB' }[c.hold], cx, y + H + 2, col, 'center', 1, 5);
  };

  /** Timed finishing: a marker runs to the contact line at the right end; a second SHOOT press inside the green window green-hits the strike. */
  P.drawStrikeBar = function (ctx, p, c, cx, y) {
    const k = c.strike, W = 26, H = 4, x = Math.round(cx - W / 2), AS = ASSIST[this.assist];
    const u = clamp(k.t / k.T, 0, 1), gw = Math.max(2, Math.round(W * AS.win / k.T));
    ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, W + 2, H + 2);
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(x, y, W, H);
    ctx.fillStyle = 'rgba(80,255,80,0.7)'; ctx.fillRect(x + W - gw, y, gw, H);
    ctx.fillStyle = k.press != null ? '#ffe14a' : '#ffffff'; ctx.fillRect(x + Math.round((k.press != null ? clamp(k.press / k.T, 0, 1) : u) * (W - 1)), y - 1, 1, H + 2);
    this.pixelText(ctx, 'TIME IT', cx, y + H + 2, '#40ff90', 'center', 1, 5);
  };

  /** Player = the shared pixel figure (js/pixelart.js, same art as the cards), scaled by depth so the pixels stay chunky. */
  /** On-screen size from the body: height (cm) with a little for strength, so a 195 cm target man towers over a 168 cm winger. */
  P._camK = function () { return this._cine ? 0.7 : this.camMode === 'fc' ? 0.66 : 0.76; };      // v464 (JODIO): players a fifth smaller in every view
  // before:      // v447 (JODIO): bigger again, so the moves can be seen   // v328 (JODIO, FC27 broadcast video): players look smaller against the pitch and goals on the TV and FC27 cameras
  P._sizeOf = function (p) {
    if (!p._size) { const h = (p.card.details && p.card.details.height) || 180, st = (p.card.sub && p.card.sub.strength) || 60;
      p._size = clamp(0.9 + 0.2 * clamp((h - 165) / 35, 0, 1) + 0.04 * (nrm(st) - 0.5), 0.88, 1.12); }
    return p._size * this._camK();
  };
  /** The animation a player is in right now ({ anim, t }): shared by the pixel sprites and the Ultra 3D models. */
  P.animOf = function (p) {
    const PA = RUT.PixelArt;
    const cel = this.phase === 'goal' && this.celebration && this.celebration.p === p ? this.celebration : null;
    const team = this.phase === 'goal' && this.goalTeam === p.team && !cel;
    const sp = len(p.vx, p.vy), cc = this.ctlOf(p);
    // pick the animation: real gait cycles by speed, dribble on the ball, pass / shot kicks, celebrations
    let anim = 'idle', t = (this.t * 0.45 + (p.slot + p.team * 11) * 0.17) % 1;
    if (p._runUp) { anim = 'jog'; t = (this.t * 2.6) % 1; }
    else if (p.cool.slide > 0) { anim = 'slide'; t = 1 - p.cool.slide / 0.8; }
    else if (p.cool.stun > 0.5) anim = 'down';
    else if (p.skill) { anim = p.skill.kind + (p.skill.side < 0 && p.skill.kind !== 'knock' ? '_m' : ''); t = clamp(p.skill.t / p.skill.dur, 0, 1); }
    else if (p.cool.stun > 0.05 && !(p.cool.head > 0)) { anim = 'stumble'; t = (this.t * 2.2) % 1; }
    else if (p._argue > this.t && sp < 2.5) { anim = 'argue'; t = (this.t * 1.4) % 1; }
    else if (p.tackleT > 0) { anim = p._tv === 2 ? 'poke' : 'tackle'; if (p._tv === 1 || this.leftFoot(p)) anim += '_m'; t = 1 - p.tackleT / 0.4; }
    else if (cel && !cel.run && cel.sig && cel.sig.aura === 'lightning') anim = 'cross';
    else if (cel ? !cel.run : (team && sp < 1.2)) {
      anim = 'up'; t = (this.t * 1.7 + (p.slot + p.team * 11) * 0.23) % 1;
      if (cel) {                                              // the scorer: a star's own celebration, otherwise one picked from his name
        const pick = PA.playerStyle(p.card).celeb;
        const ct = cel.ct || 0;
        if (pick === 'cross') anim = 'cross';
        else if (pick !== 'up') {
          anim = 'celeb_' + pick;
          const ci = PA.clipInfo(pick); t = ci ? (ci.loop ? (ct / ci.d) % 1 : clamp(ct / ci.d, 0, 1)) : pick === 'siu' ? clamp(ct / 1.7, 0, 1) : pick === 'slide' || pick === 'bow' ? clamp(ct / 1.6, 0, 1) : (ct * (pick === 'dance' ? 0.9 : 0.5)) % 1;
        }
      }
    }
    else if (p.dvT != null) { anim = p.dvHi ? 'dive_hi' : 'dive_lo'; t = clamp(p.dvT / 1.7, 0, 1); }
    else if (p.cool.head > 0) { anim = 'header'; t = 1 - p.cool.head / 0.5; }
    else if (p.cool.volley > 0) { anim = this.kickLeft(p) ? 'volley_m' : 'volley'; t = 1 - p.cool.volley / 0.45; }
    else if (p.cool.kick > 0) { { const kt = p.kickType; anim = kt === 'fk' ? 'fk' : kt === 'heel' ? 'heel' : kt === 'clear' ? 'clear' : kt === 'outside' ? 'outside' : kt === 'shot' || kt === 'drive' ? 'shot' : kt === 'chip' ? 'chip' : 'pass'; if ((anim === 'clear' || anim === 'outside') && this.leftFoot(p)) anim += '_m'; } t = 0.42 + 0.58 * (1 - p.cool.kick / 0.35); }   // the ball leaves at contact, then the follow-through
    else if (cc && cc.strike && this.ball.owner === p) { anim = 'shot'; t = 0.05 + 0.3 * clamp(cc.strike.t / cc.strike.T, 0, 1); }
    else if (cc && cc.hold === 'shoot' && this.ball.owner === p && cc.wd < 2.3 && sp < 1.8) { anim = 'walk'; t = p.gait || 0; }   // walking up to the shot while aiming
    else if (cc && cc.hold && this.ball.owner === p && sp < 1.8) { anim = cc.hold === 'shoot' ? 'shot' : 'pass'; t = 0.05 + 0.3 * cc.charge; }  // wind-up while charging
    else if (p.cool.trap > 0 && (p.trapZ || 0) > 0.85) { anim = 'chest'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0 && (p.trapZ || 0) > 0.35) { anim = 'thigh'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0 && sp < 5) { anim = 'trap'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0) { anim = 'touch'; t = 1 - p.cool.trap / 0.4; }          // a first touch on the move
    else if (this.bodyAnim(p, sp)) { anim = p._body; t = (this.t * 1.6 + p.slot * 0.13) % 1; }   // v181: shielding and bodying when two players are shoulder to shoulder
    else if (sp > 0.6) {
      t = p.gait || 0;
      anim = this.ball.owner === p && !(this.hx >= 21 && p.sprinting && sp > p.jogMax * 1.05) ? 'dribble' : sp < 2.4 ? 'walk' : (p.sprinting && sp > p.jogMax * 0.92) ? 'sprint' : 'jog';
    } else anim = PA.idleFor(p.isGK ? 'GK' : p.card.position);   // a stance for the position (keeper crouch, CB arms crossed, ...)
    return { anim, t };
  };

  /** v181: the carrier shields when a defender is tight on him, and that defender leans in with his shoulder (FC-style physical duels). */
  P.bodyAnim = function (p, sp) {
    const o = this.ball.owner; p._body = null;
    if (!o || p.isGK || this.phase !== 'play' || sp > 6.5) return false;
    if (o === p) { for (const q of this.players) if (q.team !== p.team && !q.isGK && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 2.6) { p._body = 'shield'; return true; } return false; }
    if (o.team !== p.team && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 2.0) { p._body = 'jostle'; return true; }
    return false;
  };
  /** v188: the Testing Ground wall drawn as four pixel defenders in the opponents' kit (they jump as the ball is struck). */
  P.trWallItems = function (ctx, proj, kOf, G3) {
    const w = this.trWall; if (!w) return [];
    const PA = RUT.PixelArt; if (!w.look) w.look = PA.lookFor('Wall Man', this.teams[1].kit, false, 1, { club: this.teams[1].club });
    const out = [], jt = w.jumpT == null ? 0 : clamp((this.t - w.jumpT) / 0.6, 0, 1), hop = Math.sin(jt * Math.PI) * 0.5;
    const yaw = Math.atan2(-w.uy, -w.ux);
    for (let i = 0; i < w.n; i++) {
      const o = (i - (w.n - 1) / 2) * w.w, x = w.x - w.uy * o, y = w.y + w.ux * o;
      out.push({ y: kOf(x, y), draw: d => { const s = proj(x, y, hop), sc = Math.min(s.k / ZOOM / 12.5 * PLAYER_BIG * SC, 4); if (G3 && G3.figure(w.look, PA.poseAt(w.look, jt > 0 && jt < 1 ? 'header' : 'idle_cb', jt), Math.PI / 2 - yaw - (this._cam3 ? this._cam3.turnAt(x, y) : 0), s.x * SC, s.y * SC, sc, d)) return; const c = PA.sprite(w.look, jt > 0 && jt < 1 ? 'header' : 'idle_cb', jt, Math.PI / 2 - yaw, sc);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(s.x * SC - c.ox), Math.round(s.y * SC - c.oy)); ctx.restore(); } });
    }
    return out;
  };
  P.drawPlayer3D = function (ctx, p, proj, G3, depth) {
    const PA = RUT.PixelArt;
    const kit = this.teams[p.team].kit;
    if (!p._look || p._lookKit !== kit) {
      const T = this.teams[p.team];
      p._look = PA.lookFor(p.card.name, kit, p.isGK, p.team, { club: T.club, number: p.card.details && p.card.details.number, strength: p.card.sub.strength });
      p._lookKit = kit;
    }
    const cel = this.phase === 'goal' && this.celebration && this.celebration.p === p ? this.celebration : null;
    const team = this.phase === 'goal' && this.goalTeam === p.team && !cel;
    const sp = len(p.vx, p.vy), cc = this.ctlOf(p);
    // pick the animation: real gait cycles by speed, dribble on the ball, pass / shot kicks, celebrations
    let anim = 'idle', t = (this.t * 0.45 + (p.slot + p.team * 11) * 0.17) % 1;
    if (p._runUp) { anim = 'jog'; t = (this.t * 2.6) % 1; }
    else if (p.cool.slide > 0) { anim = 'slide'; t = 1 - p.cool.slide / 0.8; }
    else if (p.cool.stun > 0.5) anim = 'down';
    else if (p.skill) { anim = p.skill.kind + (p.skill.side < 0 && p.skill.kind !== 'knock' ? '_m' : ''); t = clamp(p.skill.t / p.skill.dur, 0, 1); }
    else if (p.cool.stun > 0.05 && !(p.cool.head > 0)) { anim = 'stumble'; t = (this.t * 2.2) % 1; }
    else if (p._argue > this.t && sp < 2.5) { anim = 'argue'; t = (this.t * 1.4) % 1; }
    else if (p.tackleT > 0) { anim = p._tv === 2 ? 'poke' : 'tackle'; if (p._tv === 1 || this.leftFoot(p)) anim += '_m'; t = 1 - p.tackleT / 0.4; }
    else if (cel && !cel.run && cel.sig && cel.sig.aura === 'lightning') anim = 'cross';
    else if (cel ? !cel.run : (team && sp < 1.2)) {
      anim = 'up'; t = (this.t * 1.7 + (p.slot + p.team * 11) * 0.23) % 1;
      if (cel) {                                              // the scorer: a star's own celebration, otherwise one picked from his name
        const pick = PA.playerStyle(p.card).celeb;
        const ct = cel.ct || 0;
        if (pick === 'cross') anim = 'cross';
        else if (pick !== 'up') {
          anim = 'celeb_' + pick;
          const ci = PA.clipInfo(pick); t = ci ? (ci.loop ? (ct / ci.d) % 1 : clamp(ct / ci.d, 0, 1)) : pick === 'siu' ? clamp(ct / 1.7, 0, 1) : pick === 'slide' || pick === 'bow' ? clamp(ct / 1.6, 0, 1) : (ct * (pick === 'dance' ? 0.9 : 0.5)) % 1;
        }
      }
    }
    else if (p.dvT != null) { anim = p.dvHi ? 'dive_hi' : 'dive_lo'; t = clamp(p.dvT / 1.7, 0, 1); }
    else if (p.cool.head > 0) { anim = 'header'; t = 1 - p.cool.head / 0.5; }
    else if (p.cool.volley > 0) { anim = this.kickLeft(p) ? 'volley_m' : 'volley'; t = 1 - p.cool.volley / 0.45; }
    else if (p.cool.kick > 0) { { const kt = p.kickType; anim = kt === 'fk' ? 'fk' : kt === 'heel' ? 'heel' : kt === 'clear' ? 'clear' : kt === 'outside' ? 'outside' : kt === 'shot' || kt === 'drive' ? 'shot' : kt === 'chip' ? 'chip' : 'pass'; if ((anim === 'clear' || anim === 'outside') && this.leftFoot(p)) anim += '_m'; } t = 0.42 + 0.58 * (1 - p.cool.kick / 0.35); }   // the ball leaves at contact, then the follow-through
    else if (cc && cc.strike && this.ball.owner === p) { anim = 'shot'; t = 0.05 + 0.3 * clamp(cc.strike.t / cc.strike.T, 0, 1); }
    else if (cc && cc.hold === 'shoot' && this.ball.owner === p && cc.wd < 2.3 && sp < 1.8) { anim = 'walk'; t = p.gait || 0; }   // walking up to the shot while aiming
    else if (cc && cc.hold && this.ball.owner === p && sp < 1.8) { anim = cc.hold === 'shoot' ? 'shot' : 'pass'; t = 0.05 + 0.3 * cc.charge; }  // wind-up while charging
    else if (p.cool.trap > 0 && (p.trapZ || 0) > 0.85) { anim = 'chest'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0 && (p.trapZ || 0) > 0.35) { anim = 'thigh'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0 && sp < 5) { anim = 'trap'; t = 1 - p.cool.trap / 0.4; }
    else if (p.cool.trap > 0) { anim = 'touch'; t = 1 - p.cool.trap / 0.4; }          // a first touch on the move
    else if (this.bodyAnim(p, sp)) { anim = p._body; t = (this.t * 1.6 + p.slot * 0.13) % 1; }   // v181: shielding and bodying when two players are shoulder to shoulder
    else if (sp > 0.6) {
      t = p.gait || 0;
      anim = this.ball.owner === p && !(this.hx >= 21 && p.sprinting && sp > p.jogMax * 1.05) ? 'dribble' : sp < 2.4 ? 'walk' : (p.sprinting && sp > p.jogMax * 0.92) ? 'sprint' : 'jog';
    } else anim = PA.idleFor(p.isGK ? 'GK' : p.card.position);   // a stance for the position (keeper crouch, CB arms crossed, ...)
    // which way the player faces (camera looks toward -y): 0 = toward the camera, +PI/2 = screen right; 8 directions
    // the drawn facing eases towards the real one (agile players swing round faster), so the sprite turns through its angles instead of flipping
    { const tf = Math.atan2(p.fx, p.fy); if (p._vf == null) p._vf = tf; let dd = tf - p._vf; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); p._vf += dd * (1 - Math.exp(-(1 / 60) / (0.04 + 0.1 * (1 - (p.agil != null ? p.agil : 0.5)))));  }
    const yaw = anim.startsWith('dive_') ? (p.dvSide >= 0 ? 1 : -1) * Math.PI / 2 : Math.round(p._vf / (Math.PI / 4)) * (Math.PI / 4);   // dives are drawn side-on so they read from the broadcast camera
    const ro = this.runOff(p), s = proj(p.x + (ro ? ro.x : 0), p.y + (ro ? ro.y : 0), 0), big0 = PLAYER_BIG * this._sizeOf(p), sc = Math.min(s.k / ZOOM / 9 * big0, 50 / (9 * SC));   // v183: capped like the sprite itself so tags stay on the head up close
    // rendered at exactly its on-screen size (about 4.2 px per unit of k), so the pixels stay crisp near and far
    const big = PLAYER_BIG * this._sizeOf(p);
    if ((anim === 'shot' || anim === 'pass' || anim === 'chip') && this.kickLeft(p)) anim += '_m';
    const ayaw = anim === 'up' || anim === 'cross' || anim.startsWith('celeb_') ? 0 : yaw, ascale = s.k / ZOOM / 12.5 * big * SC;
    if (G3 && this.figure3D(G3, p, anim, t, anim === 'down' ? null : ayaw === 0 && yaw !== 0 ? 0 : anim.startsWith('dive_') ? yaw : ayaw === yaw ? p._vf : ayaw, s, ascale, depth)) return this._cine ? null : () => this.drawPlayerHud(ctx, p, s, sc, cc);
    const R2 = RUT.Rig2DGame, spr = (R2 && R2.sprite(p, p._look, anim, t, ayaw === yaw && !/^(up|cross|celeb_|dive_)/.test(anim) ? p._vf : ayaw, ascale, this.t)) || PA.sprite(p._look, anim, t, ayaw, ascale);   // v403: the supplied 2.5D players (all 484 models); the old sprite is only the fallback for cards without supplied art
    const flip = anim === 'down' && p.fx < 0 && !spr.rig;
    const dxd = Math.round(s.x * SC - spr.ox), dyd = Math.round(s.y * SC - spr.oy);   // device pixels
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    if (flip) { ctx.translate(Math.round(s.x * SC) * 2, 0); ctx.scale(-1, 1); }
    if (p.hlUntil > this.t && this.ball.owner !== p) {                      // the man being passed to: a white outline that fades
      const hc = this._hlc || (this._hlc = document.createElement('canvas')), hx = hc.getContext('2d');
      if (hc.width !== spr.width || hc.height !== spr.height) { hc.width = spr.width; hc.height = spr.height; } else hx.clearRect(0, 0, hc.width, hc.height); hx.globalCompositeOperation = 'source-over'; hx.drawImage(spr, 0, 0);
      hx.globalCompositeOperation = 'source-in'; hx.fillStyle = '#fff'; hx.fillRect(0, 0, hc.width, hc.height);
      const o = Math.max(1, Math.round(1.6 * SC)); ctx.globalAlpha = Math.min(1, (p.hlUntil - this.t) / 0.5);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.drawImage(hc, dxd + Math.round(Math.cos(a) * o), dyd + Math.round(Math.sin(a) * o)); }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(spr, dxd, dyd);
    ctx.restore();
    this.drawPlayerHud(ctx, p, s, sc, cc);
  };

  /** v415: effects lying in the world, under the players: the wake of a struck ball, the thump of the strike, turf thrown up by studs, and the rush behind a man at full speed. Drawing only. */
  P.worldFx = function (ctx, proj, dt) {
    const F = this._wf || (this._wf = { p: [], tr: [], ring: [], k: 0 }), b = this.ball, lite = !!window.RUT_LITE, v = Math.hypot(b.vx, b.vy, b.vz), max = lite ? 60 : 160, bv = this._bv || { x: 0, y: 0 };
    const add = (x, y, z, vx, vy, vz, life, c, s) => { if (F.p.length < max) F.p.push({ x, y, z, vx, vy, vz, t: 0, life, c, s }); };
    let kk = 0; for (const p of this.players) if (p.cool.kick > kk) kk = p.cool.kick;
    if (kk > F.k + 0.1 && v > 15) { const pw = clamp((v - 13) / 18, 0, 1), u = Math.hypot(b.vx, b.vy) || 1; F.ring.push({ x: b.x, y: b.y, t: 0, pw }); F.kind = Math.abs(b.spin || 0) > 0.6 ? 'curl' : b.vz > 7 ? 'lift' : 'drive'; for (let i = 0; i < (lite ? 6 : 14) * (0.4 + pw); i++) { const a = Math.random() * 6.28, s = 0.8 + Math.random() * 2.4; add(b.x, b.y, 0.05, -b.vx / u * s + Math.cos(a) * s, -b.vy / u * s + Math.sin(a) * s, 1.5 + Math.random() * 3, 0.35 + Math.random() * 0.3, i % 3 ? '#4f8a35' : '#8a6a42', 0.09); } }
    F.k = kk;
    if (!this.paused) for (const p of this.players) { const m = p._mo; if (!m) continue; const sp = len(p.vx || 0, p.vy || 0), h = Math.floor((m.ph || 0) * 2); if (h !== m.fh) { if (m.fh != null && sp > 4.5 && !(p.dvT != null)) { const s = clamp((sp - 4) / 4, 0.2, 1), n = lite ? 1 : 3; for (let i = 0; i < n; i++) add(p.x + (Math.random() - 0.5) * 0.3, p.y + (Math.random() - 0.5) * 0.2, 0.04, -p.vx * 0.12 + (Math.random() - 0.5), -p.vy * 0.12 + (Math.random() - 0.5), 0.7 + Math.random() * 1.4 * s, 0.28 + Math.random() * 0.16, i ? '#5d9a3e' : 'rgba(214,226,178,.55)', i ? 0.06 : 0.17); } m.fh = h; }
      if (p.cool.slide > 0.2 && Math.random() < 0.7) add(p.x, p.y, 0.05, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1 + Math.random() * 1.6, 0.4, Math.random() < 0.5 ? '#4f8a35' : '#8a6a42', 0.09); }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const p of this.players) { const sp = len(p.vx || 0, p.vy || 0), top = (p.sprintMax || 8) * 0.86; if (sp < top || p.isGK || !p.sprinting) continue; const a = clamp((sp - top) / 0.9, 0, 1) * 0.3, ux = p.vx / sp, uy = p.vy / sp;       // air streaming past at top speed
      for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.5, z = 0.7 + i * 0.75, w = 0.6 + 0.5 * Math.sin(this.t * 17 + i * 2.1 + p.slot), s = proj(p.x - ux * (0.9 + w * 0.3) - uy * o, p.y - uy * (0.9 + w * 0.3) + ux * o, z), e = proj(p.x - ux * (1.9 + w) - uy * o, p.y - uy * (1.9 + w) + ux * o, z), g = ctx.createLinearGradient(s.x, s.y, e.x, e.y); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.5, s.k * 0.035); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke(); } }
    F.ring = F.ring.filter(r => (r.t += dt) < 0.32); for (const r of F.ring) { const s = proj(r.x, r.y, 0), k = r.t / 0.32, R = s.k * (0.25 + 1.5 * r.pw * (1 - (1 - k) ** 3)); ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - k)})`; ctx.lineWidth = Math.max(0.4, 2.4 * r.pw * (1 - k)); ctx.beginPath(); ctx.ellipse(s.x, s.y, R, R * 0.42, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (!b.owner && v > 13) F.tr.push([b.x, b.y, b.z, v, 0, bv.x / SC, bv.y / SC]); F.tr.forEach(q => { q[4] += dt; }); F.tr = F.tr.filter(q => q[4] < 0.34); if (b.owner && F.tr.length) F.tr = F.tr.filter(q => q[4] < 0.15);
    { const Q = this._pgs; if (Q && Q.length > 2) { ctx.lineWidth = 1.3; for (let s2 = 0; s2 < 2; s2++) { ctx.beginPath(); Q.forEach((q, i) => { const s = proj(q[0], q[1], q[2]), a = q[3] * 26 + s2 * Math.PI, r = s.k * 0.3 * (0.35 + i / Q.length), X = s.x + Math.cos(a) * r, Y = s.y - s.k * 0.22 + Math.sin(a) * r; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.strokeStyle = 'rgba(190,240,255,.6)'; ctx.stroke(); } } }
    if (F.tr.length > 1) { const shot = b.trailType === 'shot' || F.tr[0][3] > 20, C = shot ? { curl: ['90,235,255', '210,250,255'], lift: ['255,228,92', '255,250,215'], drive: ['255,120,60', '255,238,200'] }[F.kind || 'drive'] : ['255,255,255', '255,255,255'], P = F.tr.map(q => { const s = proj(q[0], q[1], q[2]); return [s.x + q[5], s.y + q[6] - s.k * 0.2, s.k, clamp((q[3] - 12) / 16, 0.15, 1), 1 - q[4] / 0.34]; });
      for (let pass = 0; pass < (shot ? 2 : 1); pass++) for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], f = c[4] * (i / P.length); ctx.strokeStyle = `rgba(${C[pass]},${(pass ? 0.6 : shot ? 0.34 : 0.2) * f * c[3]})`; ctx.lineWidth = Math.max(0.5, c[2] * (pass ? 0.16 : 0.44) * f); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); } }
    F.p = F.p.filter(q => (q.t += dt) < q.life); for (const q of F.p) { q.vz -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(0, q.z + q.vz * dt); const s = proj(q.x, q.y, q.z), k = 1 - q.t / q.life, w = Math.max(0.6, s.k * q.s * (q.s > 0.1 ? 1.7 - k : 1)); ctx.globalAlpha = k; ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(s.x, s.y, w, 0, 7); ctx.fill(); }
    ctx.restore();
  };

  /** v451: the streak behind the boot while the leg whips through: orange for a power or long shot, blue for a curler, white for the rest, thin for a pass. */
  P.bootFx = function (ctx, proj, dt) {
    const B = this._boot; if (!B || !B.length) return; B.forEach(q => { q[3] += this.paused ? 0 : dt; }); const L = this._boot = B.filter(q => q[3] < 0.2); ctx.save(); ctx.lineCap = 'round';
    for (let i = 1; i < L.length; i++) { const c = L[i]; let a = null; for (let j = i - 1; j >= 0; j--) if (L[j][4] === c[4]) { a = L[j]; break; } if (!a || c[3] > a[3] || Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) > 1.6) continue; const s = proj(a[0], a[1], a[2]), e = proj(c[0], c[1], c[2]), f = 1 - c[3] / 0.2, C = ['255,255,255', '120,230,255', '255,150,70', '255,255,255'][c[5]], w = c[5] ? 0.3 : 0.15;
      ctx.strokeStyle = `rgba(${C},${(c[5] ? 0.42 : 0.26) * f})`; ctx.lineWidth = Math.max(0.6, e.k * w * f); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke(); if (c[5]) { ctx.strokeStyle = `rgba(255,255,255,${0.7 * f})`; ctx.lineWidth = Math.max(0.4, e.k * 0.08 * f); ctx.stroke(); } }
    ctx.restore();
  };

  /** The foot of the kick he is in or has just made (v421). */
  P.kickLeft = function (p) { const k = p._sw && p._sw.foot || p._kf; return k ? k.left : this.leftFoot(p); };
  /** v451 (JODIO): the man with a hand on him: the nearest opponent within a metre and a half who can use his arms. s = the side he is on (+1 = left), k = 0..1 how well the man on the ball holds him off. */
  P.holder = function (p) {
    let o = null, bd = 1.5; for (const q of this.players) if (q.team !== p.team && !q.isGK && !q.dummy && !(q.cool.stun > 0) && !(q.cool.slide > 0)) { const d = dist(q, p); if (d < bd) { bd = d; o = q; } }
    return o ? { o, s: (o.x - p.x) * p.fy - (o.y - p.y) * p.fx > 0 ? 1 : -1, k: clamp(0.5 + ((p.card.sub.strength || 60) - (o.card.sub.strength || 60)) / 50, 0, 1) } : null;
  };
  /** Which strike suits this shot (v451: a different one for every situation). ty = the kind of shot when it is known, kf = the foot he uses. v = ball speed once it is hit. */
  P.shotClip = function (p, v, st, ty, kf) {
    const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, d = len(gx - p.x, PH2 - p.y), own = st.shot === 'pass' ? 'shot' : st.shot; if (this.penaltyKick || this.sp || this._so) return own;
    const H = this.holder(p), first = this.t - (this.ball.gotT == null ? -9 : this.ball.gotT) < 0.35, box = this.inBox(p, 1 - p.team), turn = (p.fx * (gx - p.x) + p.fy * (PH2 - p.y)) / (len(p.fx, p.fy) || 1) / (d || 1), n = (p.slot + Math.floor(this.t * 2)) % 3;
    if (ty === 'chip') return 'chip'; if (ty == null) ty = (p.pf['Finesse Shot'] || 0) && d < 27 ? 'finesse' : (p.pf['Power Shot'] || 0) && !box ? 'power' : (p.pf['Low Driven Shot'] || 0) ? 'low' : null;
    if (H) return d < 11 ? (n ? 'toepoke' : 'stretch') : 'held';
    if (kf && kf.weak) return 'weakft'; if (first && d < 20) return n === 0 ? 'stretch' : 'snap'; if (turn < 0.35) return 'turnsh';
    if (ty === 'finesse') return 'whip'; if (ty === 'power') return own === 'knuckle' ? 'knuckle' : d > 25 ? 'longsh' : 'power'; if (ty === 'low') return 'lowdr';
    if (d > 23) return own === 'knuckle' ? 'knuckle' : 'longsh'; if (d < 13 && n !== 0) return 'place'; if (!box && n === 0) return 'power'; return own !== 'shot' && own !== 'curl' ? own : n === 1 ? 'shotb' : 'shot';
  };
  /** v451: and which pass: under a hand, off the weaker foot, in his stride, slid through, pinged, or the plain one. */
  P.passClip = function (p, o, act, kf) {
    if (act === 'lob') { const V0 = len(p.vx, p.vy); return Math.abs(p.y - PH2) > PITCH_H * 0.2 && (p.x - PW2) * this.teams[p.team].dir > PITCH_W * 0.13 ? (V0 > 5 ? 'crossrun' : 'cross') : 'long'; } const D = dist(p, o), V = len(p.vx, p.vy), al = V > 0.5 ? (p.vx * (o.x - p.x) + p.vy * (o.y - p.y)) / V / (D || 1) : 0;
    if (kf.out) return 'trivela'; if (this.holder(p)) return 'passheld'; if (this.t - (this.ball.gotT || -9) < 0.4) return 'pass1'; if (kf.weak) return 'passweak'; if ((p.pf['Pinged Pass'] || 0) && D > 13) return 'ping'; if (act === 'through') return 'thru'; if (D > 19) return D > 25 ? 'ping' : 'drive'; return V > 4.2 && al > 0.55 ? 'passrun' : 'pass';
  };
  /** v451: how far the swing is when `w` of the wind-up time is gone. He gets the leg back fast, HOLDS it there for a moment so you can see it, and then it comes through like a whip. */
  const whipU = (ci, w) => { const uk = ci.T[1], end = ci.c - 0.012 / ci.d; if (w < 0.42) { const e = w / 0.42; return uk * (1 - (1 - e) * (1 - e)); } if (w < 0.62) return uk + (w - 0.42) / 0.2 * 0.025; return uk + 0.025 + (end - uk - 0.025) * Math.pow((w - 0.62) / 0.38, 1.45); };
  const weakSty = (s, k) => k && k.weak ? Object.assign({}, s || {}, { back: ((s && s.back) || 1) * 0.94, follow: ((s && s.follow) || 1) * 0.94, arms: ((s && s.arms) || 1) * 1.2 }) : s || null;      // off the weaker foot: a shorter, more careful swing with the arms out
  const PASS_STY = { back: 1.2, follow: 1.2, arms: 1.12 }, bigSty = s => Object.assign({}, s || {}, { back: ((s && s.back) || 1) * 1.1, follow: ((s && s.follow) || 1) * 1.08, arms: ((s && s.arms) || 1) * 1.08 });      // v447: bigger swings, so passes and shots read from the stands
  const PASSY = /^(pass|pass1|drive|trivela|passrun|passweak|passheld|ping|thru)$/, SHOTTY = /^(shot|knuckle|bike|snap|place|curl|power|lowdr|stretch|shotb|longsh|whip|held|weakft|turnsh|toepoke)$/, LOBBY = /^(long|cross|crossrun|chip)$/, KICKY = n => PASSY.test(n) || SHOTTY.test(n) || LOBBY.test(n);
  /** v413: one player on the GPU. The pose is continuous, and a new animation grows out of the last pose instead of cutting to it. */
  P.figure3D = function (G3, p, anim, t, yaw, s, scale, depth) {
    const PA = RUT.PixelArt, dt = this.paused ? 0 : (this._rdt || 0.0167) * (this._slow || 1), down = anim === 'down', L = p._look, m = p._mo && p._mo.L === L ? p._mo : (p._mo = { L, anim, pose: null, from: null, k: 1, yaw: null, roll: 0, cut: this._cutN });
    if (m.cut !== this._cutN) { for (const k in m) delete m[k]; Object.assign(m, { L, anim, pose: null, from: null, k: 1, yaw: null, roll: 0, cut: this._cutN }); }      // a replay cut: nothing is carried over from the last shot
    const anim0 = anim, left = this.leftFoot(p), b0 = this.ball, st = PA.playerStyle(p.card); L.lf = left; let clip = null, cu = 0, mir = left, sty = null, runPh = null;
    { // which whole-body clip is he in? (v416) a strike runs on its own clock, so the follow-through is never cut short
      const k = p.cool.kick || 0; if (dt > 0 && b0.last === p && k > (m.ck || 0) + 0.06) { const v = Math.hypot(b0.vx, b0.vy, b0.vz), kt = p.kickType, up = b0.vz / Math.max(1, v), wide = Math.abs(p.y - PH2) > 17 && (p.x - PW2) * this.teams[p.team].dir > 12;
        let n = m.ti != null && this.t - m.ti < 0.4 ? 'tithrow' : p.cool.head > 0 ? (m.hv && m.hv !== 'headlose' ? m.hv : m.hv ? 'headwin' : 'nod') : p.isGK ? (b0.vz > 7 || v > 25 ? 'punt' : 'throw') : p.cool.volley > 0 ? ((b0.trailType === 'shot' || kt === 'shot') && (p.pf['Acrobatic'] || p.card.promo && p.card.rating >= 94) && (p.card.sub.agility || 60) > 74 ? 'bike' : 'volley') : b0.trailType === 'shot' || kt === 'shot' || kt === 'fk' ? (up > 0.55 ? 'chip' : b0.shot && b0.shot.kn && b0.shot.kn.big ? 'knuckle' : this.shotClip(p, v, st, Math.abs(b0.spin || 0) > 0.6 ? 'finesse' : null, p._kf)) : kt === 'heel' ? 'heel' : kt === 'outside' ? 'trivela' : kt === 'clear' ? 'long' : b0.vz > 4 ? (wide ? 'cross' : v > 17 ? 'long' : 'chip') : v > 29 ? 'drive' : this.t - (p._gotAt || -9) < 0.45 ? 'pass1' : 'pass';
        if (m.lcl && m.lcl !== n && (SHOTTY.test(n) && SHOTTY.test(m.lcl) || (PASSY.test(n) || LOBBY.test(n)) && (PASSY.test(m.lcl) || LOBBY.test(m.lcl)) || n === 'heel' && PASSY.test(m.lcl))) n = m.lcl;      // the leg is already on its way: finish the swing he started
        const c = PA.clipInfo(n), same = m.lcl === n && m.lcu != null, kf = p._kf, sty = SHOTTY.test(n) ? bigSty(weakSty(st.sty, kf)) : PASS_STY;
        m.act = { n, d: c.d, c: c.c, u: clamp(m.lcu != null && m.lcl === n ? m.lcu : 0, PASSY.test(n) ? c.c - 0.01 : c.c - 0.1 / c.d, PASSY.test(n) ? c.c : c.c - 0.035 / c.d), aim: v > 3 && n !== 'heel' ? Math.atan2(b0.vx, b0.vy) : null, sty, mir: same ? m.mir : p.isGK || !kf ? left : kf.left, pass: PASSY.test(n) }; } m.ck = k;
      if (m.act) { m.act.u += dt / m.act.d; if (m.act.u >= 1 || /^(slide|down|stumble|tackle|poke|dive)/.test(anim) || this.phase === 'goal' && this.celebration && this.celebration.p === p && !this.celebration.run) m.act = null; }
      const cc = this.ctlOf(p), ce = anim.startsWith('celeb_') ? anim.slice(6) : null, V = len(p.vx || 0, p.vy || 0), own = b0.owner === p, live = this.phase === 'play' || this.phase === 'replay';
      // v419: short movements that play through to the end once they start: a tackle, a slide and the way back up, being caught, skipping over a leg, a sharp cut
      if (dt > 0) { const c = p.cool, one = (n, l) => { m.one = { n, d: PA.clipInfo(n).d, u: 0, mir: l }; };
        if ((p.tackleT || 0) > (m.tt || 0) + 0.1) one(p._tv === 2 ? 'poke' : 'block', left !== (p._tv === 1)); m.tt = p.tackleT || 0;
        if (p._evT != null && p._evT > (m.ev == null ? this.t - 0.1 : m.ev) && live && own) { m.ev = p._evT; one('cutin', p._evS < 0); }
        if (c.slide > (m.sl || 0) + 0.2) one('slidetk', left); m.sl = c.slide || 0;
        if (c.stun > (m.su || 0) + 0.12 && c.stun <= 0.5 && V > 1.5 && !(p.tackleT > 0) && !(c.head > 0) && !(c.slide > 0) && !p.isGK && this.t - (p._lost || -9) < 0.2) one('trip', p.slot % 2 === 0); m.su = c.stun || 0;
        if (own) p._lost = this.t; if (m.own && !own && b0.owner && b0.owner.team !== p.team) p._lost = this.t; m.own = own;
        if (own && live && V > 3 && !m.one && !p.skill) { for (const q of this.players) if (q.team !== p.team && q.cool.slide > 0.35 && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 4) { one('hurdle', p.slot % 2 === 0); break; } }
        if (own && live && V > 2.2) { const h = Math.atan2(p.vx, p.vy), dh = m.oh == null ? 0 : Math.atan2(Math.sin(h - m.oh), Math.cos(h - m.oh)); m.oh = m.oh == null ? h : m.oh + dh * (1 - Math.exp(-dt / 0.16)); m.cw = (m.cw || 0) - dt; if (Math.abs(dh) > 0.85 && m.cw <= 0 && !m.one && !m.act && !p.skill && !p.isGK && V < 7.5) { one('cutin', dh < 0); m.cw = 0.7; m.oh = h; } } else m.oh = null;
        // v436: first touches with the whole body, a hard stop, and the keeper gathering the ball
        if (c.trap > (m.tp || 0) + 0.12 && !p.isGK && !m.act && !p.skill && !(c.head > 0)) { const z9 = p.trapZ || 0; if (z9 > 0.85) one('chestc', left); else if (z9 > 0.35) one('thighc', left); else if (V < 3.4) one('trapc', left); } m.tp = c.trap || 0;
        if (p.isGK) { if (own && !m.go && live && !p._feet && p.dvT == null && V < 4) one('catchb', false); m.go = own; }
        m.vh = Math.max(V, (m.vh || 0) - dt * 9); if (live && !own && !p.isGK && !m.one && !m.act && V < 2.4 && m.vh > 5.2 && !(c.stun > 0) && !p.skill) { one('brake', p.slot % 2 === 0); m.vh = 0; }
        if (m.one && m.one.n === 'brake' && V > 3.6) m.one = null;
        if (m.act && SHOTTY.test(m.act.n)) this._shv = { p, t: this.t };
        if (m.one) { m.one.u += dt / m.one.d; if (m.one.u >= 1 || m.act || p.skill || p.cool.stun > 0.5 || this.phase === 'goal' && this.celebration && this.celebration.p === p || m.one.n === 'cutin' && !own) m.one = null; }
      }
      if (!own) m.rd = null; const fkw = this.fkWall && this.fkWall.players.some(q => q === p || q.slot === p.slot && q.team === p.team), rn = p._runUp, spC = own && (rn || this.penaltyKick || this.sp && this.sp.taker && this.sp.taker.slot === p.slot && this.sp.taker.team === p.team) && this.runOff(p);
      if (anim.startsWith('dive_')) {      // v419: the keeper goes down sideways, chest to the field, hands to the ball
        clip = 'dive'; cu = t; const d0 = this.teams[p.team].dir; mir = p.dvSide * d0 > 0; yaw = d0 * Math.PI / 2 + clamp((b0.y - p.y) * d0 * -0.02, -0.25, 0.25); m.act = m.one = null;
      }
      else if (spC) {      // the taker: he waits, comes in on a curve with real steps, and the leg swing starts so that the foot is on the ball exactly when it leaves
        const cam = this.spCamera(), n = cam.corner ? 'cross' : cam.pen ? (st.shot === 'pass' ? 'shot' : st.shot) : 'curl', ci = PA.clipInfo(n), Wn = ci.c * ci.d, tb = Math.atan2(-spC.x, -spC.y), ga = Math.atan2(cam.gx - cam.bx, cam.gy - cam.by); m.act = m.one = null;
        // his feet follow the ground he really covers: backwards to his mark, then walking, jogging or running by how fast he is going
        const done = (1 - spC.f) * spC.len, mv = m.rd == null || dt <= 0 ? 0 : done - m.rd; m.rd = done; m.rv = (m.rv || 0) + ((dt > 0 ? mv / dt : m.rv || 0) - (m.rv || 0)) * (1 - Math.exp(-dt / 0.05)); const rv = Math.abs(m.rv), stride = (rv < 2 || !rn ? 1.5 : rv < 4.4 ? 2.1 : 2.7) * (rn && spC.R.step || 1); m.rp = (m.rp || 0) + mv / stride;
        if (rn && rn.left < Wn) { clip = n; cu = clamp((Wn - rn.left) / ci.d, 0, ci.c); sty = cam.pen ? st.sty : null; yaw = ga; }
        else if (rn && spC.R.hop && 1 - rn.left / rn.T > spC.R.hop && (1 - rn.left / rn.T - spC.R.hop) * rn.T < 0.36) { clip = 'hop'; cu = (1 - rn.left / rn.T - spC.R.hop) * rn.T / 0.36; yaw = tb; }
        else if (rv > 0.35) { anim = rv < 2 || !rn ? 'walk' : rv < 4.4 ? 'jog' : 'sprint'; runPh = m.rp; yaw = spC.bk < 1 || !rn ? ga : tb; if (rn) yaw = tb; }
        else { clip = cam.corner ? 'signal' : spC.R.st; m.clk = (m.clk || 0) + dt; cu = (m.clk / PA.clipInfo(clip).d) % 1; mir = false; yaw = ga; }
      }
      else if (this.sp && this.sp.wall && this.sp.wall.some(q => q.slot === p.slot && q.team === p.team) && V < 0.8) { clip = 'wall'; m.clk = (m.clk || p.slot * 0.4) + dt; cu = (m.clk / 1.8) % 1; mir = p.slot % 2 === 0; }
      else if (fkw && p.cool.head > 0) { clip = 'walljump'; cu = clamp(1 - p.cool.head / 0.5, 0, 1) * 0.9; mir = p.slot % 2 === 0; }
      else if (p.skill) { const q = p.skill, nm = q.sig ? this.sigOf(p).name : ''; clip = q.look ? q.look : q.kind === 'roll' ? 'croqueta' : q.kind === 'knock' ? 'knock' : q.n ? (q.t < 0.27 * q.n ? 'sost' : 'sopush') : q.cut ? 'fakecut' : q.kind === 'step' ? (/ELASTICO|NUTMEG/.test(nm) ? 'elastico' : /DOUBLE|BURST/.test(nm) || ((p.card.details && p.card.details.skillMoves) || 2) >= 5 ? 'double' : 'stepover') : /SPIN|TURN|KVARA|PELO/.test(nm) ? 'spin' : 'dropshoulder'; cu = clamp(q.t / q.dur, 0, 1); mir = q.side < 0; if (q.n) { if (clip === 'sost') { cu = (q.t / 0.54) % 1; if (q.n % 2 === 0) mir = !mir; } else cu = clamp((q.t - 0.27 * q.n) / 0.26, 0, 1); } }
      else if (m.act) { clip = m.act.n; cu = m.act.u; sty = m.act.sty; if (m.act.mir != null) mir = m.act.mir; }
      else if (anim === 'header') {      // in the air: does he win it, lose it, or is he on his own?
        const t0 = 1 - p.cool.head / 0.5; if (m.hv == null) { let o = null; for (const q of this.players) if (q.team !== p.team && !q.isGK && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 4.5 && q.cool.head > 0) o = q; m.hv = o ? (this.aerial(p) >= this.aerial(o) ? 'headwin' : 'headlose') : b0.z > 2.15 ? 'header' : 'nod'; }
        if (b0.last === p && m.hv === 'headlose') m.hv = 'headwin'; const ci = PA.clipInfo(m.hv); clip = m.hv; cu = t0 < 0.55 ? t0 / 0.55 * ci.c : ci.c + (t0 - 0.55) / 0.45 * (1 - ci.c); mir = p.slot % 2 === 0; yaw = V < 3 ? Math.atan2(b0.x - p.x, b0.y - p.y) : yaw; }
      else if (own && !p.isGK && this.sp && this.sp.kind === 'THROW IN' && this.sp.taker && this.sp.taker.slot === p.slot && this.sp.taker.team === p.team && V < 1.2) { clip = 'tiready'; m.clk = (m.clk || 0) + dt; cu = (m.clk / 1.5) % 1; mir = false; m.ti = this.t; }      // v436: a real throw-in, both hands behind the head
      else if (m.one) { clip = m.one.n; cu = m.one.u; mir = m.one.mir; }
      else if (b0.owner === p && (p._pl && p._pl.got === b0.gotT || p._sw && p._sw.got === b0.gotT)) {      // the wind-up of a pass or shot: the leg he needs, drawn back and brought through to the ball
        const q = p._sw || p._pl, ty = p._sw ? (q.act === 'lob' ? 4 : 2) : q.q.type, o = p._sw ? q.o : q.q.o, gd = this.teams[p.team].dir > 0 ? PITCH_W : 0, kf = q.foot || (q.foot = ty === 5 ? this.strikeFoot(p, gd - p.x, PH2 - p.y, p.pf['Finesse Shot'] ? 2 : 1) : this.strikeFoot(p, o.x - p.x, o.y - p.y));
        clip = q.clip || (q.clip = ty === 5 ? this.shotClip(p, null, st, null, kf) : this.passClip(p, o, ty === 4 ? 'lob' : ty === 3 || q.act === 'through' ? 'through' : 'pass', kf)); mir = kf.left; const ci = PA.clipInfo(clip), w = clamp((this.t - q.t0) / Math.max(0.03, q.at - q.t0), 0, 1); cu = whipU(ci, w); m.wk = 1; sty = SHOTTY.test(clip) ? bigSty(weakSty(st.sty, kf)) : PASS_STY; }
      else if (cc && b0.owner === p && !p.isGK && this.hx >= 21 && cc.strike) {      // v451: the strike itself: its own clip for the kind of shot and the foot
        const k = cc.strike, kf = k._f || (k._f = this.strikeFoot(p, (this.teams[p.team].dir > 0 ? PITCH_W : 0) - p.x, (k.ty != null ? k.ty : PH2) - p.y, k.kd === 'finesse' ? 2 : 1)); clip = k._c || (k._c = this.shotClip(p, null, st, k.kd || 'normal', kf)); mir = kf.left; cu = whipU(PA.clipInfo(clip), clamp(k.t / k.T, 0, 1)); m.wk = 1; sty = bigSty(weakSty(st.sty, kf)); }
      else if (cc && b0.owner === p && !p.isGK && this.hx >= 21 && cc.hold === 'shoot') {      // SHOOT is held: he lines it up with quick little taps, side on for a curler
        const fin = cc.mod && cc.mod.through || (p.pf['Finesse Shot'] || 0) && !(cc.mod && cc.mod.lob); if (!cc._hf) cc._hf = this.strikeFoot(p, (this.teams[p.team].dir > 0 ? PITCH_W : 0) - p.x, PH2 - p.y, fin ? 2 : 1); clip = fin ? 'setcurl' : 'settap'; mir = cc._hf.left; m.sk = (m.sk || 0) + dt * Math.max(1.7, V / 2.3); cu = m.sk % 1; }
      else if (cc && b0.owner === p && (cc.strike || cc.hold && V < 1.8) && !(cc.hold === 'shoot' && cc.wd < 2.3) && !p.isGK) { const sh = cc.strike || cc.hold === 'shoot'; clip = sh ? (cc.mod && cc.mod.through ? 'curl' : cc._hc || (cc._hc = this.shotClip(p, null, st))) : cc.hold === 'lob' ? 'long' : 'pass'; if (!cc._hf) cc._hf = sh ? this.strikeFoot(p, (this.teams[p.team].dir > 0 ? PITCH_W : 0) - p.x, PH2 - p.y, cc.mod && cc.mod.through || p.pf['Finesse Shot'] ? 2 : 1) : { left }; mir = cc._hf.left; { const ci = PA.clipInfo(clip), top = ci.c * 0.45, w = cc.strike ? clamp(cc.strike.t / cc.strike.T, 0, 1) : 0; const s0 = m.lcl === clip && m.lcu != null ? Math.min(m.lcu, top) : 0; if (cc.strike && cc.strike._s == null) cc.strike._s = m.lcl === clip ? s0 : 0.04; cu = cc.strike ? cc.strike._s + (ci.c - 0.05 / ci.d - cc.strike._s) * w : 0.03 + (top - 0.03) * Math.sqrt(clamp(cc.charge || 0, 0, 1)); } /* holding draws the leg back, letting go brings it through */ sty = sh ? weakSty(st.sty, cc._hf) : null; }
      else if (ce && PA.clipInfo(ce)) { clip = ce; cu = t; mir = false; if (!PA.clipInfo(ce).loop && t >= 1) { clip = 'heart'; cu = (this.t / 2) % 1; } }
      else if (this.phase === 'end') {      // v436: the final whistle: arms up for the winners, down for the others
        const s9 = this.pens ? this.pens.sc : this.score, w = s9[p.team] - s9[1 - p.team], k9 = (p.slot * 7 + p.team) % 4, n9 = w > 0 ? ['cheer', 'fistpump', 'cheer', 'arms'][k9] : w < 0 ? ['kneel', 'headhands', 'bent', 'hips'][k9] : ['clap', 'hips', 'clap', 'bent'][k9]; clip = n9; m.clk = (m.clk == null ? p.slot * 0.3 : m.clk) + dt; cu = (m.clk / PA.clipInfo(n9).d) % 1; mir = p.slot % 2 === 0; if (w > 0) yaw = 0; }
      else if (this.phase === 'goal' && this.goalTeam != null && this.goalTeam !== p.team && p.isGK && V < 1.5 && p.dvT == null) { clip = 'kneel'; m.clk = (m.clk || 0) + dt; cu = (m.clk / 2.8) % 1; }
      else if (this._shv && this.phase === 'restart' && this.t - this._shv.t < 3.2 && V < 3 && !own && (this._shv.p === p || p.team === this._shv.p.team && !p.isGK && p.slot % 3 === 0 && (p.x - this._shv.p.x) ** 2 + (p.y - this._shv.p.y) ** 2 < 600)) { clip = this._shv.p === p ? 'headhands' : 'clap'; m.clk = (m.clk || 0) + dt; cu = (m.clk / PA.clipInfo(clip).d) % 1; mir = false; }      // so close: hands on the head, and the others clap him on
      else if (anim === 'up' && p.slot % 3 === 0) { clip = 'cheer'; cu = (this.t / 0.58 + p.slot * 0.23) % 1; mir = false; }
      else if (anim === 'up' && p.slot % 3) { clip = p.slot % 3 === 1 ? 'fistpump' : 'heart'; cu = (this.t * (clip === 'heart' ? 0.5 : 1.1) + p.slot * 0.23) % 1; mir = false; }
      else if (p.isGK && b0.owner === p && !p._feet && len(p.vx || 0, p.vy || 0) < 3) { clip = 'hold'; cu = (this.t / 1.4) % 1; mir = false; }
      else if (live && !own && !p.isGK && b0.owner && b0.owner.team !== p.team && /^(idle|walk|jog)/.test(anim) && V < (m.jk ? 4.4 : 3.4) && (b0.x - p.x) ** 2 + (b0.y - p.y) ** 2 < (m.jk ? 30 : 20)) { m.jk = 1; clip = 'jockey'; m.clk = (m.clk || 0) + dt * (0.5 + V * 0.42); cu = m.clk % 1; mir = false; yaw = Math.atan2(b0.x - p.x, b0.y - p.y); }      // v419: he sits in front of the man on the ball, low and side on
      else if (live && own && !p.isGK && V < 0.45 && !this.sp && !this.penaltyKick && /^idle/.test(anim) && (m.still = (m.still || 0) + dt) > 0.45) { clip = 'sole'; m.clk = (m.clk || 0) + dt; cu = (m.clk / 1.7) % 1; mir = left; }
      if (cc && !cc.hold && !cc.strike) cc._hf = cc._hc = null; if (b0.owner === p) p._gotAt = b0.gotT == null ? -9 : b0.gotT;
      if (clip !== 'jockey') m.jk = 0; if (V > 0.45 || !own) m.still = 0; if (!(p.cool.head > 0)) m.hv = null;
      // he turns his whole body to where the ball goes: from the wind-up on, and through the kick
      if (m.act && m.act.aim != null && m.act.u < 0.75) yaw = m.act.aim; else if (b0.owner === p && p._sw && p._sw.got === b0.gotT && yaw != null) yaw = Math.atan2(p._sw.o.x - p.x, p._sw.o.y - p.y); else if (b0.owner === p && p._pl && p._pl.got === b0.gotT && yaw != null) { const q = p._pl.q, d = this.teams[p.team].dir, ax = q.o ? q.o.x - p.x : (d > 0 ? PITCH_W : 0) - p.x, ay = q.o ? q.o.y - p.y : PH2 - p.y; yaw = Math.atan2(ax, ay); }
      if (!clip && /^(shot|pass|chip|fk|volley|heel|clear|outside)/.test(anim)) { const v = len(p.vx || 0, p.vy || 0); anim = v > 6 ? 'sprint' : v > 2.5 ? 'jog' : v > 0.4 ? 'walk' : 'idle'; t = anim === 'idle' ? (this.t * 0.6 + p.slot * 0.17) % 1 : (p.gait || 0) % 1; }   // the kick is over: straight back into his stride
      // v451: the replay shows the wind-up too: what the swing looked like is kept with the player, and played back from there
      if (this.phase === 'replay') { const w = p._wu; if (w && !m.act && !p.skill && PA.clipInfo(w[0])) { clip = w[0]; cu = w[1]; mir = w[2]; sty = w[3]; yaw = w[4]; m.wk = 1; } } else p._wu = m.wk && clip || clip === 'settap' || clip === 'setcurl' ? [clip, cu, mir, sty, yaw] : null;
      const wk = !!clip && (m.wk || m.act && KICKY(clip)); m.wk = 0; m.kick = wk; if (clip !== 'settap' && clip !== 'setcurl') m.sk = 0;
      m.lcl = clip; m.lcu = cu; if (clip) anim = 'C:' + clip;
    }
    if (m.pose && m.anim !== anim) for (const k of ['spin', 'flip']) if (m.pose[k]) m.pose[k] = Math.atan2(Math.sin(m.pose[k]), Math.cos(m.pose[k]));
    if (m.anim !== anim) { m.from = m.pose; m.k = 0; m.T = /^(walk|jog|sprint|dribble)$/.test(anim) && /^(walk|jog|sprint|dribble)$/.test(m.anim) ? 0 : /^(walk|jog|sprint|dribble|idle|gkready|down|stumble|up|celeb)/.test(anim) ? 0.22 : m.kick ? 0.055 : anim[0] === 'C' ? 0.13 : 0.09; m.anim = anim; if (!m.T) m.k = 1; }
    if (!L.run) L.run = PA.runFor(p.card); const run = L.run, gaitA = /^(walk|jog|sprint)$/.test(anim);
    { const g = p.gait || 0; let dg = m.g0 == null ? 0 : g - m.g0; dg -= Math.round(dg); m.g0 = g; m.ph = gaitA ? (((m.ph == null ? g : m.ph) + dg * (1 + (run.cad - 1) * (b0.owner === p ? 0 : anim === 'sprint' ? 1 : 0.5))) % 1 + 1) % 1 : m.ph == null ? g : (() => { let e = g - (m.ph + dg); e -= Math.round(e); return ((m.ph + dg + e * (1 - Math.exp(-dt / 0.12))) % 1 + 1) % 1; })(); if (runPh != null) m.ph = ((runPh % 1) + 1) % 1; if (gaitA || anim === 'dribble') t = m.ph; }   // his own cadence (with the ball the stride stays tied to his touches)
    let pose;
    if (gaitA || anim === 'dribble') {                                       // v414: walk, jog, sprint and dribble are one movement: their weights glide, so he grows into a sprint and settles out of it on the same stride
      const W = m.W || (m.W = { walk: 0, jog: 0, sprint: 0, dribble: 0, [anim]: 1 }), k = 1 - Math.exp(-dt / 0.17); let sum = 0;
      for (const n in W) { W[n] += ((n === anim ? 1 : 0) - W[n]) * k; if (W[n] < 0.03 && n !== anim) W[n] = 0; if (W[n]) { sum += W[n]; pose = pose ? PA.mixPose(pose, PA.poseAt(L, n, t), W[n] / sum) : PA.poseAt(L, n, t); } }
    } else if (clip) {
      m.W = null; pose = PA.clipPose(clip, cu, mir, sty); const v = len(p.vx || 0, p.vy || 0);
      if ((m.act || m.one && clip === m.one.n) && v > 2.5 && cu > (SHOTTY.test(clip) ? 0.76 : 0.62)) { const g = v > 6 ? 'sprint' : 'jog', e = SHOTTY.test(clip) ? clamp((cu - 0.76) / 0.24, 0, 1) : clamp((cu - 0.62) / 0.34, 0, 1);      // v440: a shot is swung all the way through before he runs on
         pose = PA.mixPose(pose, PA.poseAt(L, g, m.ph), e * e * (3 - 2 * e)); }      // runs out of the follow-through
    } else { m.W = null; pose = PA.poseAt(L, down ? 'idle' : anim, down ? 0.25 : t); }
    if (anim === 'sprint' || anim === 'jog') { const push = clamp(1 - len(p.vx || 0, p.vy || 0) / Math.max(4, (p.sprintMax || 8) * 0.92), 0, 1) * (p.sprinting ? 1 : 0.3) * run.drive * 1.15; m.push = (m.push || 0) + (push - (m.push || 0)) * (1 - Math.exp(-dt / 0.12)); pose.lean += m.push * (anim === 'sprint' ? 0.35 : 1); pose.pelvis.y -= m.push * 3; pose.head.down -= m.push * 0.5; if (b0.owner === p && anim === 'sprint') pose.head.down += 0.22; }   // the drive phase: low out of the blocks, rising as he reaches top speed
    if (m.k < 1 && m.from) { m.k = Math.min(1, m.k + dt / m.T); const e = m.k * m.k * (3 - 2 * m.k); pose = PA.mixPose(m.from, pose, e); }
    if (m.pose && dt > 0 && (gaitA || anim === 'dribble' || clip && !p.skill)) pose = PA.mixPose(m.pose, pose, 1 - Math.exp(-dt / (m.kick ? 0.007 : gaitA || anim === 'dribble' ? 0.024 : 0.03)));   // rounds off the corners in the foot and arm paths
    m.pose = pose;
    // v413: moments that deserve their own body shape, layered on top of the animation (the pose stays continuous, so they flow in and out)
    { const c = p.cool, b = this.ball, sm = q => q * q * (3 - 2 * q), kick = false;
      if (kick && b.last === p && !m.kk && c.kick > 0) { m.kk = 1; m.curl = Math.abs(b.spin || 0) > 0.6 || anim === 'fk' ? 1 : 0; m.high = b.vz > 6.5 ? 1 : 0; } else if (!kick) m.kk = 0;
      const rv9 = this.phase === 'play' && !p.isGK && b.owner !== p && !clip ? len(p.vx || 0, p.vy || 0) : 0, ow = b.owner; let call = 0, duel = 0, ds = m.ds || 1;
      if (rv9 > 2.5 && ow && ow.team === p.team && (this.t * 0.31 + p.slot * 0.37) % 1 < 0.28) { const D9 = dist(p, ow), up9 = (p.x - ow.x) * this.teams[p.team].dir; if (D9 > 9 && D9 < 34 && up9 > 2 && this.pressure(p) > 3.5) call = 1; }
      if (this.phase === 'play' && !p.isGK && !(c.head > 0) && len(p.vx || 0, p.vy || 0) > 3.8 && !clip) for (const q of this.players) if (q.team !== p.team && (q === ow || p === ow) && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 2.4) { duel = 1; ds = m.ds = ((q.x - p.x) * p.fy - (q.y - p.y) * p.fx) > 0 ? 1 : -1; break; }
      // v451: a hand on the shooter: his arm goes back to keep the man off, the other man's arm goes across him
      let fend = 0, grab = 0; if (!p.isGK && (this.phase === 'play' || this.phase === 'replay')) { const act = q => { const w = q._mo; return !!(w && (w.kick || w.clip === 'settap' || w.clip === 'setcurl')) && !(w.cu > 0.72 && w.kick); };
        if (m.kick || clip === 'settap' || clip === 'setcurl') { if (!(cu > 0.72 && m.kick)) for (const q of this.players) if (q.team !== p.team && !q.isGK && !(q.cool.stun > 0) && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 2.9) { fend = 1; m.fs = ((q.x - p.x) * Math.cos(m.yaw || 0) - (q.y - p.y) * Math.sin(m.yaw || 0)) > 0 ? 1 : -1; break; } }
        else if (!(c.stun > 0) && !(c.slide > 0) && !(c.head > 0)) { const q = ow || b.last; if (q && q.team !== p.team && !q.isGK && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 2.9 && act(q)) { grab = 1; m.gs = ((q.x - p.x) * Math.cos(m.yaw || 0) - (q.y - p.y) * Math.sin(m.yaw || 0)) > 0 ? 1 : -1; } } }
      const tg = { call, duel, fend, grab, beat: (c.fooled > 0 || (c.stun > 0.05 && c.stun <= 0.5)) && !p.isGK ? 1 : 0, curl: kick && m.kk && m.curl ? 1 : 0, drive: kick && m.kk && !m.curl && !m.high ? 1 : 0, lift: kick && m.kk && m.high && !m.curl ? 1 : 0, sad: this.phase === 'goal' && this.goalTeam != null && this.goalTeam !== p.team && len(p.vx || 0, p.vy || 0) < 2 ? 1 : 0 };
      const S = m.S || (m.S = { call: 0, fend: 0, grab: 0, duel: 0, beat: 0, curl: 0, drive: 0, lift: 0, sad: 0 }); let any = 0; for (const n in S) { S[n] += (tg[n] - S[n]) * (1 - Math.exp(-dt / (n === 'sad' ? 0.35 : 0.07))); if (S[n] < 0.01) S[n] = 0; any += S[n]; }
      if (any) { const q = PA.mixPose(pose, pose, 1), mir = anim.endsWith('_m') ? -1 : 1, u = clamp(t, 0, 1), th = sm(clamp((u - 0.42) / 0.4, 0, 1)), A = q.armL, C = q.armR; q.twist = q.twist || 0; q.roll = q.roll || 0; q.yaw = q.yaw || 0;
        if (S.call) { const k = S.call, a = p.slot % 2 ? A : C; a.pitch += (2.75 - a.pitch) * k; a.roll += (0.32 + 0.14 * Math.sin(this.t * 11) - a.roll) * k; a.elbow += (0.15 - a.elbow) * k; q.head.down -= 0.12 * k; }      // v436: he wants it: one arm up on the run
        if (S.fend) { const k = S.fend, g = m.fs || 1, a = g > 0 ? A : C; a.pitch += (-0.5 - a.pitch) * k * 0.8; a.roll += (1.25 - a.roll) * k * 0.85; a.elbow += (0.5 - a.elbow) * k; q.roll -= g * 0.12 * k; }
        if (S.grab) { const k = S.grab, g = m.gs || 1, a = g > 0 ? A : C, z = g > 0 ? C : A; a.pitch += (1.35 - a.pitch) * k; a.roll += (0.45 - a.roll) * k; a.elbow += (0.25 - a.elbow) * k; z.pitch += (0.9 - z.pitch) * k * 0.7; z.elbow += (0.5 - z.elbow) * k * 0.7; q.lean += 0.16 * k; q.roll += g * 0.1 * k; }
        if (S.duel) { const k = S.duel, a = ds > 0 ? A : C; q.roll += ds * 0.17 * k; a.roll += 0.75 * k; a.elbow += 0.4 * k; q.lean += 0.06 * k; q.pelvis.y -= 0.8 * k; }      // shoulder to shoulder: he leans in and holds him off with the arm
        if (S.beat) { const k = S.beat, w = Math.sin(this.t * 9 + p.slot); q.footL.x += 3.4 * k; q.footR.x -= 3.4 * k; q.pelvis.y -= 2.6 * k; q.lean -= 0.16 * k; q.twist += 0.6 * k * (p.slot % 2 ? 1 : -1); q.head.down += 0.35 * k; A.roll += (0.75 + 0.15 * w) * k; C.roll += (0.75 - 0.15 * w) * k; }      // sent the wrong way or nutmegged: legs apart, arms out, looking round for the ball
        if (S.curl) { const k = S.curl; q.roll += mir * 0.3 * k; q.lean -= 0.1 * k; q.yaw += mir * (0.38 - 0.75 * th) * k; q.twist -= mir * 0.4 * th * k; q.pelvis.x += mir * 1.5 * k; (mir > 0 ? A : C).roll += 0.7 * k; (mir > 0 ? C : A).pitch -= 0.45 * th * k; }   // curler: body tilted away, hips open, the foot wraps across
        if (S.drive) { const k = S.drive; q.lean += 0.2 * k; q.head.down += 0.25 * k; q.twist += mir * 0.3 * th * k; q.pelvis.y -= 0.8 * k; q.pelvis.z = (q.pelvis.z || 0) + 2.4 * th * k; }                    // driven: chest over the ball, falling through it
        if (S.lift) { const k = S.lift; q.lean -= 0.22 * k; A.roll += 0.4 * k; C.roll += 0.4 * k; q.head.down -= 0.4 * th * k; }                                                             // lifted: leaning back under it
        if (S.sad) { const k = S.sad, v = p.slot % 3; q.head.down += 0.75 * k; q.lean += 0.12 * k; if (v === 0) { A.roll += 0.5 * k; C.roll += 0.5 * k; A.elbow += 1.5 * k; C.elbow += 1.5 * k; } else if (v === 1) { A.pitch += 2.3 * k; C.pitch += 2.3 * k; A.elbow += 1.1 * k; C.elbow += 1.1 * k; } }   // conceding: heads drop, hands on hips or on the head
        pose = q; } }
    // weight: he leans into a turn, forward as he pushes off and back as he brakes, with the hips and shoulders working against each other
    { const vx = p.vx || 0, vy = p.vy || 0, k = 1 - Math.exp(-dt / 0.11); if (m.vx == null) { m.vx = vx; m.vy = vy; m.ax = m.ay = 0; }
      if (dt > 0) { m.ax += (clamp((vx - m.vx) / dt, -14, 14) - m.ax) * k; m.ay += (clamp((vy - m.vy) / dt, -14, 14) - m.ay) * k; } m.vx = vx; m.vy = vy;
      if (/^(walk|jog|sprint|dribble|idle)/.test(anim)) { const fl = len(p.fx, p.fy) || 1, fx = p.fx / fl, fy = p.fy / fl, fwd = clamp((m.ax * fx + m.ay * fy) * 0.022, -0.2, 0.2), lat = clamp((m.ax * fy - m.ay * fx) * 0.026, -0.26, 0.26);
        pose = Object.assign({}, pose, { lean: (pose.lean || 0) + fwd, roll: (pose.roll || 0) + lat, twist: (pose.twist || 0) * 1.35, pelvis: Object.assign({}, pose.pelvis, { x: pose.pelvis.x - lat * 5, y: pose.pelvis.y - Math.abs(lat) * 3 }) }); } }
    const side = p.fx < 0 ? -1 : 1; if (yaw == null) yaw = side * Math.PI / 2;
    if (m.yaw == null) { m.yaw = yaw; m.yv = 0; }
    { const ag = clamp((p.card.sub.agility || 65) / 100 + (m.act || p._pl || p._sw ? 0.6 : 0), 0.3, 1.45), vmax = (200 + 560 * ag * ag) * Math.PI / 180, d = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)), w0 = 9 + 11 * ag;      // v414: agility 95 turns at about 700 degrees a second, 60 at about 400; he swings into the turn and out of it
      let left = dt; while (left > 1e-5) { const h = Math.min(left, 1 / 120); left -= h; const e = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)); m.yv += (w0 * w0 * e - 2 * w0 * m.yv) * h; m.yv = clamp(m.yv, -vmax, vmax); m.yaw += m.yv * h; }
      if (clip && PASSY.test(clip) || clip === 'long' || clip === 'cross' || clip === 'crossrun') { const e = Math.max(0, 1 - Math.max(0, cu - 0.3) / 0.4); pose = Object.assign({}, pose, { twist: (pose.twist || 0) + clamp(d * 0.55, -0.7, 0.7) * e, roll: (pose.roll || 0) + clamp(m.yv * 0.02, -0.16, 0.16) }); }      // v421: the shoulders open towards his man before the hips get there
      if (/^(walk|jog|sprint|dribble)$/.test(anim)) { const b = clamp(m.yv * 0.028, -0.2, 0.2); pose = Object.assign({}, pose, { roll: (pose.roll || 0) + b, twist: (pose.twist || 0) + clamp(d * 0.35, -0.4, 0.4), head: Object.assign({}, pose.head) }); } }      // shoulders lead, the body banks
    m.roll += ((down ? side * Math.PI / 2 : 0) - m.roll) * (1 - Math.exp(-dt / 0.07)); if (Math.abs(m.roll) < 0.01) m.roll = 0;
    const A = this._cam3 ? this._cam3.turnAt(p.x, p.y) : 0; m.vyaw = down ? m.yaw : m.yaw - A;      // v419: seen from where the camera really is
    m.dep = depth; m.sx = s.x * SC; m.sy = s.y * SC; m.sc = scale; m.fr = this._u3frame;
    const f = Math.abs(m.roll) / (Math.PI / 2), hl = p.hlUntil > this.t && this.ball.owner !== p ? Math.min(1, (p.hlUntil - this.t) / 0.5) : 0;
    let dive = null; { const on = clip === 'dive', um = s.k * SC / scale, hi = p.dvHi, hp = on ? pose.hp || 0 : 0, py = pose.pelvis.y, ta = on ? (pose.dv || 0) * (1 - (hi ? 0.2 : 0) * hp) * (mir ? -1 : 1) : 0;
      m.dva = (m.dva || 0) + (ta - (m.dva || 0)) * (1 - Math.exp(-dt / 0.03)); if (Math.abs(m.dva) < 0.01) m.dva = 0;
      if (m.dva) { const an = Math.abs(m.dva), base = -py * (1 - Math.cos(an)) + 5.2 * Math.sin(an), want = hi ? clamp((p.dvZ || 1.8) * um - (py + base + 30 * Math.cos(an)), 5, 30) : 4.5, lift = base + want * hp; dive = [m.vyaw, m.dva, py, lift]; const j = cu > 0.5 ? 14 : 27; m.hands = [Math.sign(m.dva) * Math.sin(an) * (j - 10), py + lift + j * Math.cos(an)]; } else m.hands = null; }
    const fl = pose.flip || 0; m.clip = clip; m.cu = cu; m.mir = mir;
    // v451: the path of the boot, for the streak it leaves in the air (bootFx)
    if (m.kick && dt > 0 && cu > 0.2 && !p.isGK) { const c9 = PA.clipInfo(clip); if (c9 && c9.c && cu > c9.c - 0.16 && cu < c9.c + 0.2) { const f9 = mir ? pose.footL : pose.footR, um = Math.max(0.5, s.k * SC / scale), cs = Math.cos(m.yaw), sn = Math.sin(m.yaw), B9 = this._boot || (this._boot = []); B9.push([p.x + (f9.x * cs + (f9.z + 2) * sn) / um, p.y + (-f9.x * sn + (f9.z + 2) * cs) / um, f9.y / um, 0, p.slot + p.team * 40, SHOTTY.test(clip) ? (clip === 'whip' || clip === 'curl' ? 1 : /^(power|longsh|knuckle)$/.test(clip) ? 2 : 3) : 0]); } }
    return G3.figure(L, pose, m.vyaw, s.x * SC, s.y * SC, scale, depth, { roll: m.roll + fl, ox: Math.sign(m.roll) * 24 * f + Math.sin(fl) * 25, oy: 4.5 * f + 25 - Math.cos(fl) * 25, hl, dive, open: anim0 === 'up' || anim0 === 'cross' || anim0.startsWith('celeb'), flip: pose.flip || 0 });
  };

  /** Screen-space extras for one player: cards, tag, control arrow, power bar. `s` = his feet on screen, `sc` = on-screen size. */
  P.drawPlayerHud = function (ctx, p, s, sc, cc) {
    const top = s.y - 38 * sc;
    if (p.yellows) { ctx.fillStyle = '#ffe600'; ctx.fillRect(Math.round(s.x + 7 * sc), Math.round(top), Math.max(2, Math.round(2 * sc)), Math.max(3, Math.round(3 * sc))); }
    if (p.rbT > 0 && p.sprinting) { ctx.fillStyle = '#ffe600'; ctx.fillRect(Math.round(s.x - 9 * sc), Math.round(s.y - 22 * sc), 2, 2); ctx.fillRect(Math.round(s.x - 11 * sc), Math.round(s.y - 18 * sc), 2, 2); }
    if (this.tagMode === 1 || (this.tagMode === 2 && (cc || this.ball.owner === p))) this.drawTag(ctx, p, s, sc, !!cc);
    if (cc) {
      const blink = Math.floor(this.t * 6) % 2 === 0, mc = blink ? (cc.idx ? '#40e8ff' : '#ffff40') : '#ffffff', ax = Math.round(s.x), ay = Math.round(top - 6);
      /* v477 (JODIO): no more arrow over his head; the ring under him and his name show who you are */
      if (this.ctls[0] && this.ctls[1]) this.pixelText(ctx, this.net ? (cc.idx === this.net.me ? 'YOU' : 'OPP') : cc.idx ? 'P2' : 'P1', ax, ay - 9, mc, 'center', 1, 6);
      if (p.cool.sigcd > 0 && this.ball.owner === p) { const w = 14, f = Math.max(0, Math.min(1, 1 - p.cool.sigcd / 3)); ctx.fillStyle = '#000'; ctx.fillRect(ax - 8, Math.round(s.y + 17), w + 2, 3); ctx.fillStyle = '#ff9a2e'; ctx.fillRect(ax - 7, Math.round(s.y + 18), Math.round(w * f), 1); }
      if (cc.hold && !(this.penaltyKick || this.sp && this.sp.taker === p && this.spCamera())) this.drawPowerBar(ctx, p, cc, ax, Math.round(s.y + (cc.hold === 'shoot' ? 12 : 4)));
      else if (cc.strike && cc.strike.p !== 0 && this.hx < 33) this.drawStrikeBar(ctx, p, cc, ax, Math.round(s.y + 4));
    }
  };

  /** A name tag under the feet: a rating chip (gold 90+, green 80+, yellow 70+, grey below) and the surname, on the team's kit colour. */
  P.drawTag = function (ctx, p, s, sc, mine) {
    { const parts0 = p.card.name.split(' '); let n0 = parts0[parts0.length - 1]; if (/^(JR\.?|SR\.?|II|III)$/i.test(n0) && parts0.length > 1) n0 = parts0[parts0.length - 2];   // v167: FC-style tag, a clean name over his head
      ctx.globalAlpha = p.cool.stun > 0.5 ? 0.6 : 1; this.fcText(ctx, n0.toUpperCase().slice(0, 12), s.x, s.y - 38 * sc - 14, mine ? '#ffffff' : '#e8f0ff', 'center', 6, 800); ctx.globalAlpha = 1; return; }
    const r = p.card.rating, size = 4.2, parts = p.card.name.split(' ');
    let nm = parts[parts.length - 1]; if (/^(JR\.?|SR\.?|II|III)$/i.test(nm) && parts.length > 1) nm = parts[parts.length - 2];
    nm = nm.toUpperCase(); if (nm.length > 10) nm = nm.slice(0, 10);
    ctx.save(); ctx.font = size + 'px "Press Start 2P", monospace'; ctx.textBaseline = 'top';
    const rw = Math.ceil(ctx.measureText(String(r)).width) + 2.5, nw = Math.ceil(ctx.measureText(nm).width) + 2.5, w = rw + nw, h = size + 2.4;
    const x = Math.round(s.x - w / 2), y = Math.round(s.y + 2.5 * sc + 1);
    ctx.globalAlpha = p.cool.stun > 0.5 ? 0.6 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(x + rw, y, nw, h);
    ctx.fillStyle = r >= 90 ? '#ffd23a' : r >= 80 ? '#5fe07a' : r >= 70 ? '#e8e060' : '#b8b8b8'; ctx.fillRect(x, y, rw, h);
    if (mine) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.5; ctx.strokeRect(x - 0.25, y - 0.25, w + 0.5, h + 0.5); }
    ctx.fillStyle = '#101010'; ctx.fillText(String(r), x + 1.25, y + 1.3);
    ctx.fillStyle = '#000000'; ctx.fillText(nm, x + rw + 1.7, y + 1.8); ctx.fillText(nm, x + rw + 0.8, y + 1.8); ctx.fillText(nm, x + rw + 1.25, y + 2.3); ctx.fillText(nm, x + rw + 1.25, y + 1.3);   // dark outline so it reads on any grass
    ctx.fillStyle = '#ffffff'; ctx.fillText(nm, x + rw + 1.25, y + 1.8);
    ctx.restore();
  };

  /** 3D pixel ball: a lit sphere with black panels, rotated by a real 3x3 matrix so it rolls along its direction of travel. */
  const PANELS = (() => {
    const out = [[0, 0, 1], [0, 0, -1]];
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; out.push([Math.cos(a) * 0.894, Math.sin(a) * 0.894, 0.447]); out.push([Math.cos(a + Math.PI / 5) * 0.894, Math.sin(a + Math.PI / 5) * 0.894, -0.447]); }
    return out;
  })();
  const ballCanvas = { c: null, g: null, n: 0 };
  function rotM(M, ax, ay, az, ang) {           // M := R(axis, ang) * M
    const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    const R = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
               t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
               t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
    const o = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = R[i * 3] * M[j] + R[i * 3 + 1] * M[3 + j] + R[i * 3 + 2] * M[6 + j];
    return o;
  }
  P.ballDrawPos = function () {
    const b = this.ball, o = b.owner;
    if (!o || o.skill || len(o.vx, o.vy) <= 0.6) return { x: b.x, y: b.y };
    const u = ((o.gait || 0) - 0.47 + 1) % 1, e1 = q => q * q * (3 - 2 * q), f = u < 0.2 ? e1(u / 0.2) : 1 - e1((u - 0.2) / 0.8), d = -0.25 + 0.5 * f;
    return { x: b.x + o.fx * d, y: b.y + o.fy * d };
  };
  /** v455: the side and roof netting between the camera and a ball that lies in the goal. The threads are the cloth itself, so they bulge and swing with it. */
  P.netOver = function (ctx, proj, X, Y, R) {
    const net = this.nets && this.nets[this.ball.inNet ? 1 : 0]; if (!net) return; const P0 = net.pos; ctx.save(); ctx.beginPath(); ctx.arc(X, Y, R * 1.02, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(245,248,255,.78)'; ctx.lineWidth = Math.max(0.35, R * 0.1); ctx.beginPath();
    for (const pl of net.panels) { if (pl.name !== 'near' && pl.name !== 'roof') continue; const S = 2; const q = (u, v) => { const u0 = Math.min(pl.nu - 1, Math.floor(u)), v0 = Math.min(pl.nv - 1, Math.floor(v)), fu = u - u0, fv = v - v0, g = (a, b) => { const i = pl.at(a, b) * 3; return [P0[i], P0[i + 1], P0[i + 2]]; }, A = g(u0, v0), B = g(u0 + 1, v0), C = g(u0, v0 + 1), D = g(u0 + 1, v0 + 1), o = [0, 1, 2].map(k => (A[k] * (1 - fu) + B[k] * fu) * (1 - fv) + (C[k] * (1 - fu) + D[k] * fu) * fv); return proj(o[0], o[1], o[2]); };
      const near = (a, b) => Math.min(a.x, b.x) < X + R && Math.max(a.x, b.x) > X - R && Math.min(a.y, b.y) < Y + R && Math.max(a.y, b.y) > Y - R;
      for (let v = 0; v <= pl.nv * S; v++) for (let u = 0; u <= pl.nu * S; u++) { const a = q(u / S, v / S); if (u < pl.nu * S) { const c = q((u + 1) / S, v / S); if (near(a, c)) { ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); } } if (v < pl.nv * S) { const c = q(u / S, (v + 1) / S); if (near(a, c)) { ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); } } } }
    ctx.stroke(); ctx.restore();
  };
  P.drawBall3D = function (ctx, b, proj, G3, depth) {
    // dribbling (drawn only, physics keep the ball at the feet): each stride the right foot pushes it ahead and the player runs onto it
    const { x: bx, y: by } = this.ballDrawPos();
    const s = proj(bx, by, b.z + BALL_R);
    { // a locator under the ball (a bright ring on the turf, plus a thin drop line when it is in the air) so it never gets lost
      const g0 = proj(bx, by, 0), rr = Math.max(4, 0.85 * g0.k / ZOOM * ACTOR_BIG), pulse = 0.75 + 0.2 * Math.sin(this.t * 7);
      void rr; void pulse;   // v167 (JODIO): no yellow ring round the ball any more
    }
    const n = Math.max(Math.round(11 * SC / 3), Math.round(1.05 * Math.min(s.k, 3 * 12.5 * ZOOM / (PLAYER_BIG * SC)) / ZOOM * ACTOR_BIG * BALL_BIG * 0.36 * SC)   /* v183: capped like the player sprites (close set-piece camera) */);      // about 14% of a player's height: never above the knee    // device pixels: the ball is rendered at true 720p size
    // v455 (JODIO): one size for the ball in every view, a fixed share of the players' size. It only gets smaller with distance, smoothly, and it is always the same solid
    let near3 = 0; if (G3) { const sp9 = this._cine || this._so || this.penaltyKick || this._spK, w9 = this._cine ? 1.14 : sp9 ? 1.08 : 1.26, k9 = this._bk == null ? w9 : this._bk + (w9 - this._bk) * (1 - Math.exp(-(this._rdt || 0.0167) / 0.22)); this._bk = k9; near3 = Math.hypot(k9 * s.k / ZOOM * SC, 7.4 * SC / 3); }
    // roll: rotate about the horizontal axis perpendicular to the velocity (screen: x right, y down = toward camera, z up)
    let M = this._ballM || [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const sp = len(b.vx, b.vy);
    if (sp > 0.05) {
      const ang = Math.min(0.6, sp * (G3 ? this._rdt || 0.0167 : 1 / 60) / BALL_R * 0.35);           // capped so the pattern stays readable
      M = rotM(M, -b.vy / sp, b.vx / sp, 0, ang);
    }
    if (b.spin) M = rotM(M, 0, 0, 1, b.spin * 0.05);
    this._ballM = M;
    if (G3) {   // v416: the ball is its own solid. It shares the depth of the player next to it (legs pass in front of it and behind it), it only moves when a foot has moved it, and it rolls exactly as far as it travels
      const PA = RUT.PixelArt, R = (near3 || n) * 0.4725, g0 = proj(b.x, b.y, 0), g1 = proj(b.x, b.y, b.z), dt = this.paused ? 0 : (this._rdt || 0.0167) * (this._slow || 1), U3 = this._cam3, T = U3 ? U3.tilt() : 0.4, va = U3 ? U3.turnAt(b.x, b.y) : 0, ca = Math.cos(va), sa = Math.sin(va), o = b.owner, B = this._bv || (this._bv = { x: 0, y: 0, z: 0, wx: b.x, wy: b.y });
      let q = null, bd = 2.6; for (const p of this.players) { const m = p._mo; if (!m || m.fr !== this._u3frame) continue; const d = p === o ? 0 : len(p.x - b.x, p.y - b.y); if (d < bd) { bd = d; q = p; } }
      const m = q && q._mo; let tx = 0, ty = 0, z = 0, slab = depth, tau = 0.09, own = false;
      if (m) {
        slab = m.dep; const rr = R / m.sc, um = Math.max(1, g0.k * SC / m.sc); z = ((b.y - q.y) * ca + (b.x - q.x) * sa) * um; let lx = 0, lz = 0, ly = 0;
        const c = Math.cos(m.vyaw), sn = Math.sin(m.vyaw), foot = m.act && m.act.u < m.act.c && b.last === q;
        const ro = q === o && this.runOff(q);
        if (ro && ro.f > 0.04) { z = 0; tau = 0.05; } else if (q === o || foot) {
          own = true; const v = len(q.vx, q.vy), sgn = m.L.lf ? 1 : -1, cb = m.clip ? PA.clipBall(m.clip, m.cu, m.mir) : null;
          if (q.isGK && m.hands) { lx = m.hands[0]; ly = m.hands[1]; lz = 5; tau = 0.04; }
          else if (q.isGK && m.clip === 'hold') { lz = 7.5; ly = 25; tau = 0.05; }
          else if (m.clip === 'tiready' || m.clip === 'tithrow') { lx = 0; ly = 41; lz = m.clip === 'tiready' ? -3 : -4 + 12 * clamp(m.cu / 0.3, 0, 1); tau = 0.045; }
          else if (m.clip === 'catchb') { const c9 = clamp(m.cu / 0.4, 0, 1); lz = 15 - 7.5 * c9; ly = 28 - 3 * c9; tau = 0.05; }
          else if (cb) { lx = cb[0]; lz = cb[1] + rr * 0.6; tau = 0.035; }                          // in a skill the ball follows the feet
          else if (foot || (m.clip && !q.skill)) { const k9 = m.kick, c9 = k9 && PA.clipInfo(m.clip); lx = (k9 ? (m.mir ? 1 : -1) : sgn) * 3; lz = 8.4 + rr * 0.7 + (c9 && c9.c ? 3.2 * clamp(1 - m.cu / c9.c, 0, 1) : 0); tau = k9 ? 0.03 : 0.05; }                     // under the striking foot until it is hit
          else {
            // the touch: his stronger foot meets the ball at u = 0 and sends it off a little faster than he runs; friction slows it and he runs onto it again for the next one
            const u = ((q.gait || 0) - 0.47 + 1) % 1, go = v > 0.6 ? 4 * u * (1 - u) : 0; lz = 9.2 + rr * 0.8 + (this.hx >= 21 ? Math.max(0, q._pa || 0) * um * 0.9 : go * Math.min(12, 1.2 + v * 1.15)); lx = sgn * 2.6 * (1 - 0.5 * go); tau = 0.03;
          }
          const X = lx * c + lz * sn, Z = -lx * sn + lz * c; z = Z; tx = m.sx + X * m.sc - g1.x * SC; ty = m.sy + (Z * Math.sin(T) - ly * Math.cos(T)) * m.sc - g1.y * SC;
        }
      }
      if (this._bown !== own) { this._bown = own; B.t = 0; } B.t = (B.t || 0) + dt; const k = 1 - Math.exp(-dt / (own && B.t < 0.16 ? 0.06 : tau)); B.x += (tx - B.x) * k; B.y += (ty - B.y) * k; B.z += (z - B.z) * (1 - Math.exp(-dt / 0.03));
      { const ex = B.x / (g0.k * SC), ey = B.y / (g0.k * SC * 0.42), wx = b.x + ex * ca + ey * sa, wy = b.y - ex * sa + ey * ca, gx = wx - B.wx, gy = wy - B.wy, dx = gx * ca - gy * sa, dy = gx * sa + gy * ca, d = Math.hypot(dx, dy); B.wx = wx; B.wy = wy; M = this._bM || [1, 0, 0, 0, 1, 0, 0, 0, 1]; if (d > 1e-4 && d < 3) M = rotM(M, -dy / d, dx / d, 0, Math.min(o ? 0.9 : 0.46, d / (R / (g0.k * SC)))); if (b.spin && !o) M = rotM(M, 0, 0, 1, b.spin * 3 * dt); if (!o && b.trailType === 'pinged' && b.z < 0.6) { const v9 = len(b.vx, b.vy); if (v9 > 3) { M = rotM(M, b.vx / v9, b.vy / v9, 0, 17 * dt); const F9 = this._pgs || (this._pgs = []); F9.push([b.x, b.y, b.z, this.t]); if (F9.length > 16) F9.shift(); } } else if (this._pgs) this._pgs = null; this._bM = M; }      // v447 (JODIO): a pinged pass spins like a drill as it goes over the grass
      const X = g1.x * SC + B.x, Y = g1.y * SC + B.y - R * 0.93, held = own && m && (m.clip === 'hold' || m.clip === 'catchb' || m.clip === 'tiready' || !!m.hands), hgt = Math.max(0, b.z) + (held ? 1 : 0), w = R / SC, sX = g0.x + B.x / SC + hgt * 0.17 * g0.k + w * 0.3, sY = held ? m.sy / SC + 1 : g0.y + B.y / SC - hgt * 0.065 * g0.k, al = 0.5 / (1 + hgt * 0.35), gw = 1 + Math.min(1.4, hgt * 0.16);
      ctx.fillStyle = 'rgba(0,0,0,' + (al * 0.5).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(sX, sY, w * 1.25 * gw, w * 0.5 * gw, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,' + al.toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(sX - w * 0.1, sY, w * 0.8 * gw, w * 0.3 * gw, 0, 0, Math.PI * 2); ctx.fill();
      G3.ball(X, Y, R, slab, M, clamp(B.z, -40, 40));
      if (b.inNet != null && !(U3 && Math.abs(va) > 0.6)) return () => this.netOver(ctx, proj, X / SC, Y / SC, R / SC);      // v455: he is behind the netting, so the threads run in front of him
      return;
    }
    const N = n + 2;                                                  // 1 px margin for the soft edge
    if (ballCanvas.n !== N) { ballCanvas.c = document.createElement('canvas'); ballCanvas.c.width = ballCanvas.c.height = N; ballCanvas.g = ballCanvas.c.getContext('2d'); ballCanvas.n = N; }
    const g = ballCanvas.g, r = n / 2, c0 = N / 2 - 0.5;
    const same = ballCanvas.n === N && ballCanvas.img && ballCanvas.M && M.every((v, i) => v === ballCanvas.M[i]);   // v251: a ball that hasn't turned or changed size keeps its last picture
    if (same) { ctx.drawImage(ballCanvas.c, (s.x * SC - N / 2) / SC, (s.y * SC - N / 2) / SC, N / SC, N / SC); return; }
    const img = (ballCanvas.img && ballCanvas.img.width === N) ? ballCanvas.img : (ballCanvas.img = g.createImageData(N, N)), d = img.data; ballCanvas.M = M.slice();
    const sm = (a, c, x) => { const t = clamp((x - a) / (c - a), 0, 1); return t * t * (3 - 2 * t); };
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const sx = (px - c0) / r, sy = (py - c0) / r, d2 = sx * sx + sy * sy, rr = Math.sqrt(d2);
      const edge = clamp((1 - rr) * r + 0.5, 0, 1);                  // anti-aliased silhouette
      if (edge <= 0) continue;
      const sz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2)));
      const X = M[0] * sx + M[3] * sz + M[6] * -sy, Y = M[1] * sx + M[4] * sz + M[7] * -sy, Z = M[2] * sx + M[5] * sz + M[8] * -sy;
      let dark = 0, rim = 0; for (const q of PANELS) { const dt = q[0] * X + q[1] * Y + q[2] * Z; dark = Math.max(dark, sm(0.875, 0.915, dt)); rim = Math.max(rim, sm(0.845, 0.87, dt)); }   // soft panel edges
      rim = Math.max(0, rim - dark); const band = (1 - sm(0.07, 0.1, Math.abs(Z))) * (1 - Math.max(dark, rim));   // v177 (JODIO: "give the ball some design"): navy panels, gold trim, a red FCR band
      // light from the upper left, a soft terminator and a little bounce from the grass underneath
      const nl = -sx * 0.42 - sy * 0.62 + sz * 0.66;
      const lit = clamp(0.42 + 0.58 * nl, 0, 1) * (1 - 0.18 * sm(0.6, 1, rr)) + 0.10 * clamp(sy, 0, 1) * sz;
      const spec = Math.pow(clamp(nl * 1.15 - 0.15, 0, 1), 14) * 0.55;
      const mix = (w, nv, gd, rd, k) => w + (nv - w) * dark + (gd - w) * rim + (rd - w) * band;
      const ring = sm(0.86, 0.97, rr), sh = (0.64 + 0.36 * lit), dk = 1 - 0.7 * ring, ch = base => clamp(base * sh + spec * 255, 0, 255) * dk;   // dark rim so it reads on the pale turf
      const i = (py * N + px) * 4; d[i] = ch(mix(252, 28, 236, 214)); d[i + 1] = ch(mix(252, 48, 182, 38)); d[i + 2] = ch(mix(258, 128, 52, 52)); d[i + 3] = Math.round(255 * edge);
    }
    g.putImageData(img, 0, 0);
    ctx.drawImage(ballCanvas.c, (s.x * SC - N / 2) / SC, (s.y * SC - N / 2) / SC, N / SC, N / SC);
  };

  /** 3D goal: round posts with light and shadow sides, a deep net mesh with shaded panels and a slight sag. */
  P.drawGoal3D = function (ctx, side, proj, part) {
    const gx = side ? PITCH_W : 0, bx = side ? PITCH_W + NET_DEPTH : -NET_DEPTH;
    const y1 = PH2 - GOAL_HALF, y2 = PH2 + GOAL_HALF, TOPB = NET_TOP_BACK;
    const line = (a, c, col, w) => { const p1 = proj(a[0], a[1], a[2]), p2 = proj(c[0], c[1], c[2]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); };
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((q, i) => { const s = proj(q[0], q[1], q[2]); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); }); ctx.closePath(); ctx.fill(); };
    // a "round" post: three parallel strokes (shadow, body, highlight)
    const post = (a, c) => {
      const k = proj(a[0], a[1], a[2]).k, w = Math.max(2, k * 0.16);
      line(a, c, '#8a8a9a', w + 1.5); line(a, c, '#f4f4f8', w); line(a, c, '#ffffff', Math.max(1, w * 0.35));
    };
    // the cloth mesh (stepNets): shaded cells and knot lines straight from the particle positions
    if (!this.nets) this.nets = [makeNet(0), makeNet(1)];
    const net = this.nets[side], pos = net.pos;
    /* v370 (JODIO: the net must stretch like in real life in every graphics mode): in the 2D modes the push is drawn 1.7x stronger, the lines stay visible at low resolution, and a moving net is brighter */
    const flat = this.gfx !== '3d', xg = flat ? 1.7 : 1, p0 = net.p0, qv = Math.max(0.2, this._q || 1), lw = flat ? Math.min(1.7, Math.max(0.42, 0.62 / qv)) : 0.42, hot = flat && net.awake > 0;
    const sp = (i, normal) => {
      const k = i * 3, stretch = netStretch(net, i, normal, this.netHit);
      return proj(pos[k] + normal[0] * stretch, pos[k + 1] + normal[1] * stretch, pos[k + 2] + normal[2] * stretch);
    };
    const drawPanel = (pl, fill, lineCol) => {
      const S = [];
      for (let v = 0; v <= pl.nv; v++) for (let u = 0; u <= pl.nu; u++) S.push(sp(pl.at(u, v), pl.normal));
      const at = (u, v) => S[v * (pl.nu + 1) + u];
      if (fill) {
        ctx.fillStyle = fill; ctx.beginPath();
        for (let v = 0; v < pl.nv; v++) for (let u = 0; u < pl.nu; u++) { const a = at(u, v), c = at(u + 1, v), d = at(u + 1, v + 1), e = at(u, v + 1); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath(); }
        ctx.fill();
      }
      ctx.strokeStyle = lineCol; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let v = 0; v <= pl.nv; v++) for (let u = 0; u <= pl.nu; u++) { const a = at(u, v); if (u < pl.nu) { const c = at(u + 1, v); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); } if (v < pl.nv) { const c = at(u, v + 1); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); } }
      ctx.stroke();
    };
    const PL = {}; net.panels.forEach(pl => { PL[pl.name] = pl; });
    const mesh = hot ? 'rgba(255,255,255,0.82)' : flat ? 'rgba(240,240,255,0.65)' : 'rgba(240,240,255,0.5)', meshD = hot ? 'rgba(235,235,255,0.6)' : flat ? 'rgba(210,210,235,0.45)' : 'rgba(210,210,235,0.32)';
    if (part === 'back') {
      // ground shadow of the goal
      poly([[gx, y1, 0], [bx, y1, 0], [bx, y2, 0], [gx, y2, 0]], 'rgba(0,0,0,0.18)');
      drawPanel(PL.back, 'rgba(20,20,40,0.2)', mesh);
      drawPanel(PL.far, 'rgba(255,255,255,0.07)', meshD);
      drawPanel(PL.roof, 'rgba(255,255,255,0.09)', meshD);
      // back frame + far post
      line([bx, y1, 0], [bx, y1, TOPB], '#c8c8d8', 1.1); line([gx, y1, GOAL_H], [bx, y1, TOPB], '#c8c8d8', 1.1); line([bx, y1, TOPB], [bx, y2, TOPB], '#b8b8c8', 1);
      post([gx, y1, 0], [gx, y1, GOAL_H]);
    } else {
      // near side net + frame, crossbar, near post
      drawPanel(PL.near, 'rgba(255,255,255,0.08)', mesh);
      line([bx, y2, 0], [bx, y2, TOPB], '#c8c8d8', 1.1); line([gx, y2, GOAL_H], [bx, y2, TOPB], '#c8c8d8', 1.1);
      post([gx, y1, GOAL_H], [gx, y2, GOAL_H]);
      post([gx, y2, 0], [gx, y2, GOAL_H]);
    }
  };

  /** Signature-star celebration particles drawn around the scorer. */
  P.drawCelebration = function (ctx, proj) {
    const c = this.celebration; if (!c || this.phase !== 'goal') return;
    c.t += 1 / 60;
    const s = proj(c.p.x, c.p.y, 1.2 / ZOOM), x = s.x, y = s.y, t = c.t, sig = c.sig, R = s.k / ZOOM / 7;
    if (!sig) { ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 1 - t / 2) + ')'; ctx.beginPath(); ctx.ellipse(x, y + 1.2 * s.k / ZOOM, (1 + t * 3) * s.k / ZOOM, (1 + t * 3) * s.k / ZOOM * 0.45, 0, 0, 6.28); ctx.stroke(); return; }
    const col = sig.color;
    ctx.fillStyle = col;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.28 + t * (sig.fx === 'spiral' ? 3 : 1);
      let px, py;
      if (sig.fx === 'bolts') { if ((i + Math.floor(t * 10)) % 3) continue; px = x + Math.cos(a) * 14 * R; py = y + Math.sin(a) * 10 * R; ctx.fillRect(px, py - 3, 2, 3); ctx.fillRect(px + 1, py, 2, 3); continue; }
      if (sig.fx === 'aura') { const r = (10 + Math.sin(t * 4) * 2) * R; px = x + Math.cos(a) * r; py = y + Math.sin(a) * r * 0.6; }
      else if (sig.fx === 'frost' || sig.fx === 'feathers' || sig.fx === 'sand') { px = x + Math.cos(a * 3.7) * 18 * R; py = y - 14 * R + ((t * 20 + i * 7) % 30) * R; }
      else if (sig.fx === 'confetti') { ctx.fillStyle = ['#4cff7a', '#ffe600', '#3c8bff', '#ff4040'][i % 4]; px = x + Math.cos(a) * (6 + t * 20) * R; py = y + Math.sin(a) * (6 + t * 20) * R + t * t * 8; }
      else { px = x + Math.cos(a) * (4 + t * 16) * R; py = y + Math.sin(a) * (4 + t * 16) * R; }
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
    this.pixelText(ctx, sig.celebration, VIEW_W / 2, 130 + VOFF, col, 'center', Math.min(1, t * 2), 8);
  };

  /** Mini radar (top right): the 3D camera never shows the whole pitch, so this does. */
  P.drawRadar = function (ctx) {
    const W = 78, H = 46, X = Math.round(VIEW_W / 2 - W / 2), Y = VIEW_H - H - 4;   // v167: bottom centre, see-through, like the FC broadcast radar
    ctx.fillStyle = 'rgba(10,20,14,0.45)'; ctx.fillRect(X - 1, Y - 1, W + 2, H + 2);
    ctx.fillStyle = 'rgba(40,110,60,0.35)'; ctx.fillRect(X, Y, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(X + W / 2, Y, 1, H);
    ctx.fillRect(X, Y + H / 2 - 9, 1, 18); ctx.fillRect(X + W - 1, Y + H / 2 - 9, 1, 18);
    const m = (wx, wy) => [Math.round(X + wx / PITCH_W * (W - 1)), Math.round(Y + wy / PITCH_H * (H - 1))];
    this.players.forEach(p => { const [a, c] = m(p.x, p.y); const rc = this.ctlOf(p); ctx.fillStyle = rc ? (rc.idx ? '#40e8ff' : '#ffff40') : this.teams[p.team].kit[0]; ctx.fillRect(a - 1, c - 1, 3, 3); ctx.fillStyle = '#000'; ctx.fillRect(a - 1, c + 2, 3, 1); });
    const [bx, by] = m(this.ball.x, this.ball.y); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 1, by - 1, 2, 2);
  };

  /** Card portrait for the HUD, when we have one (js/faces.js). */
  function hudFace(name) {
    if (!RUT.FACES || !RUT.FACES[name] || typeof Image === 'undefined') return null;
    if (!GFX.faces[name]) { const img = new Image(); img.src = RUT.FACES[name]; GFX.faces[name] = img; }
    return GFX.faces[name].complete ? GFX.faces[name] : null;
  }

  /** Chunky pixel text with a hard drop shadow. */
  /** v167: broadcast-style text (FC look): Barlow Condensed, bold, with a soft shadow. */
  P.fcText = function (ctx, text, x, y, color, align, size, weight) {
    ctx.save(); ctx.font = (weight || 700) + ' ' + (size || 8) + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(tl(text), x + 0.4, y + 0.5);
    ctx.fillStyle = color || '#fff'; ctx.fillText(tl(text), x, y); ctx.restore();
  };
  P.pixelText = function (ctx, text, x, y, color, align, alpha, size) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    text = tl(text);
    ctx.font = (size || 8) + 'px "Press Start 2P", monospace';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#000'; ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y);
    ctx.restore();
  };

  /** Testing-ground read-out: your speed, the last strike, and a tally of what you have tried. */
  P.drawTrainHUD = function (ctx) {
    const h = this.hero, sp = len(h.vx, h.vy);
    const st = this.stats, k = this.lastKick, line = (y, txt, col) => this.pixelText(ctx, txt, 8, y, col || '#ffffff', 'left', 1, 6);
    ctx.fillStyle = 'rgba(0,0,40,0.72)'; ctx.fillRect(4, 24, 190, 58);
    line(27, 'TESTING GROUND ' + PITCH_W + 'x' + PITCH_H + 'm', '#ffe14a');
    line(37, 'SPEED ' + sp.toFixed(1) + ' m/s  ' + (sp * 3.6).toFixed(0) + ' km/h');
    line(46, 'TOP ' + this.heroTop.toFixed(1) + ' / MAX ' + h.sprintMax.toFixed(1) + ' m/s', '#7fdcff');
    line(55, k ? 'LAST STRIKE ' + k.speed.toFixed(1) + ' m/s  LIFT ' + k.lift.toFixed(1) : 'LAST STRIKE -', '#ff9a6a');
    line(64, 'GOALS ' + this.score[0] + '  SHOTS ' + st.shots[0] + ' (' + st.onTarget[0] + ' ON)  PASSES ' + st.passes[0], '#4cff7a');
    line(73, 'TACKLES ' + st.tackles[0] + '  CONCEDED ' + this.score[1], '#4cff7a');
  };

  P.drawHUD = function (ctx) {
    if (RUT.MatchFX && !this._so) { try { RUT.MatchFX.tick(this, ctx, VIEW_W, VIEW_H); } catch (e) { RUT.MatchFX = null; } }   // v413: sound and the hype bar (looks at the match, never changes it)
    const T = this.teams, b9 = this.ball, quiet = this._so || this.penaltyKick || this.sp && b9.owner && b9.owner === this.sp.taker && this.spCamera();
    if (this._so) return;
    if (this.training) this.drawTrainHUD(ctx);
    else {
    // v167 (JODIO's FC 27 pictures): a broadcast score bug, top left: kit stripe, club short names, the score in a dark box, the clock under it
    /* v369 (JODIO: show the full name of both teams, not RFC): the name boxes grow to fit the club name */
    const nmOf = t => String((t && t.name) || t.label || 'CLUB').toUpperCase().replace(/[^\w .'&-]/g, '').trim().slice(0, 20) || 'CLUB';
    ctx.save(); ctx.font = '800 9px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; const wA = Math.max(24, ctx.measureText(nmOf(T[0])).width + 10), wB = Math.max(24, ctx.measureText(nmOf(T[1])).width + 10); ctx.restore();
    const X = 6, Y = 6, SW = 28, H = 12, W = 4 + wA + SW + wB;
    const min = this.phase === 'end' || this.phase === 'pens' || this._so ? (this.pens || this.phase === 'pens' || this._so ? 'PEN' : 'FT') : (() => { const all = Math.floor(this.t / this.halfSeconds * 45 * 60); return String(Math.floor(all / 60)).padStart(2, '0') + ':' + String(all % 60).padStart(2, '0'); })();   /* v505: it keeps counting through added time (it used to fall back to 44:xx / 89:xx) */
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(X, Y, W, H);
    ctx.fillStyle = T[0].kit[0]; ctx.fillRect(X, Y, 2, H); ctx.fillStyle = T[1].kit[0]; ctx.fillRect(X + W - 2, Y, 2, H);
    ctx.fillStyle = '#1b1530'; ctx.fillRect(X + 2 + wA, Y, SW, H);
    this.fcText(ctx, nmOf(T[0]), X + 2 + wA / 2, Y + H / 2, '#14102a', 'center', 9, 800); this.fcText(ctx, nmOf(T[1]), X + 2 + wA + SW + wB / 2, Y + H / 2, '#14102a', 'center', 9, 800);
    this.fcText(ctx, this.score[0] + ' - ' + this.score[1], X + 2 + wA + SW / 2, Y + H / 2, '#ffffff', 'center', 9, 800);
    if (this.cfg.agg || this.cfg.leg) { const g = this.cfg.agg, t = g ? 'AGG ' + (this.score[0] + g[0]) + ' - ' + (this.score[1] + g[1]) : 'LEG 1 OF 2'; ctx.fillStyle = 'rgba(18,40,120,.92)'; ctx.fillRect(X + W - 52, Y + H, 52, 9); this.fcText(ctx, t, X + W - 26, Y + H + 4.6, '#cfe0ff', 'center', 7, 800); }      // v455: two legs
    ctx.fillStyle = 'rgba(10,10,20,.85)'; ctx.fillRect(X, Y + H, 32, 9); this.fcText(ctx, min, X + 16, Y + H + 4.6, '#ffffff', 'center', 7.5, 700);
    if (this.added != null && this.phase === 'play') { ctx.fillStyle = '#1d8f3e'; ctx.fillRect(X + 32, Y + H, 14, 9); this.fcText(ctx, '+' + this.added, X + 39, Y + H + 4.6, '#ffffff', 'center', 7.5, 700); }
    }
    if (this._mfx) this.momFx(ctx, false); if (this.phase === 'play') this.momHint(ctx); if (this.lk && this.phase === 'play') this.lkBanner(ctx); if (this.hx >= 44) { this.tcDraw(ctx, false); this.lxDraw(ctx, false); }
    if (this.speed > 1) this.pixelText(ctx, 'x' + this.speed, VIEW_W - 6, 8, '#ff80ff', 'right');
    { const ft = this.human == null ? -1 : this.human, n = ft >= 0 && this.flow ? this.flow[ft] || 0 : 0;
      if (n >= 3) { const col = n >= 10 ? '#ffe14a' : '#66e8ff'; this.pixelText(ctx, 'FLOW x' + n, VIEW_W - 6, 8, col, 'right'); } }
    // v419, on a phone: no ticker across the bottom; two plates by the radar instead: your man and the man he is up against, each with rating and energy
    if (this.touchUI) { const me = this.controlled, b = this.ball; if (me && this.phase === 'play' && !this._so && !this.penaltyKick && !(this.sp && b.owner === this.sp.taker && this.spCamera())) {
        let o = b.owner && b.owner.team !== me.team ? b.owner : null, bd = 1e9; if (!o) for (const q of this.players) if (q.team !== me.team && !q.isGK) { const d = (q.x - b.x) ** 2 + (q.y - b.y) ** 2; if (d < bd) { bd = d; o = q; } }
        const plate = (p, x, right) => { if (!p) return; const W = 74, y = VIEW_H - 22, g = ctx.createLinearGradient(x, 0, x + W, 0), k = this.teams[p.team].kit[0]; g.addColorStop(right ? 0 : 1, 'rgba(7,11,34,.82)'); g.addColorStop(right ? 1 : 0, 'rgba(7,11,34,.25)'); ctx.fillStyle = g; ctx.fillRect(x, y, W, 14); ctx.fillStyle = k; ctx.fillRect(right ? x : x + W - 2, y, 2, 14);
          const n = p.card.name.split(' ').pop().toUpperCase().slice(0, 11), t = p.fpos || p.card.position; this.fcText(ctx, right ? p.card.rating + '  ' + n : n + '  ' + p.card.rating, right ? x + 6 : x + W - 6, y + 4.8, '#fff', right ? 'left' : 'right', 7, 800); this.fcText(ctx, t, right ? x + W - 4 : x + 4, y + 4.8, 'rgba(255,255,255,.65)', right ? 'right' : 'left', 5.5, 700);
          const w = W - 12, e = clamp(p.stamina / 100, 0, 1), bx = right ? x + 6 : x + 6; ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(bx, y + 10, w, 1.8); ctx.fillStyle = e > 0.4 ? '#5fe39a' : '#ff9a2a'; ctx.fillRect(right ? bx : bx + w * (1 - e), y + 10, w * e, 1.8); };
        plate(me, Math.round(VIEW_W / 2 - 39 - 78), false); plate(o, Math.round(VIEW_W / 2 + 39 + 4), true); } }
    // ticker
    else if (quiet) { /* the set-piece panel is there */ }
    else if (this.tickerT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, VIEW_H - 14, VIEW_W, 14);
      this.pixelText(ctx, this.ticker, VIEW_W / 2, VIEW_H - 11, '#ffffff', 'center');
    } else if (this.ctls[0] && this.ctls[1]) {                     // two players: P1 on the left, P2 on the right
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, VIEW_H - 14, VIEW_W, 14);
      const bar = (c, x, right) => { if (!c.controlled) return; const p = c.controlled, col = c.idx ? '#40e8ff' : '#ffe14a';
        this.pixelText(ctx, (this.net ? (c.idx === this.net.me ? 'YOU ' : 'OPP ') : c.idx ? 'P2 ' : 'P1 ') + p.name + ' ' + p.card.rating, x, VIEW_H - 11, col, right ? 'right' : 'left');
        const bx = right ? VIEW_W - 6 - 160 - 44 : 6 + 160; ctx.fillStyle = '#333'; ctx.fillRect(bx, VIEW_H - 9, 40, 4); ctx.fillStyle = p.stamina > 40 ? '#4cff4c' : '#ff9a2a'; ctx.fillRect(bx, VIEW_H - 9, Math.round(40 * p.stamina / 100), 4); };
      [0, 1].forEach(t => { const c = this.ctls[t]; bar(c, c.idx ? VIEW_W - 6 : 6, !!c.idx); });
    } else if (this.controlled && this.human != null) {
      const c = this.controlled;
      // v167: FC-style player panel, bottom left: number/rating, name, a thin stamina bar
      const PX0 = 5, PY0 = VIEW_H - 15, PW0 = 78;
      const gr = ctx.createLinearGradient(PX0, 0, PX0 + PW0, 0); gr.addColorStop(0, 'rgba(12,30,40,.85)'); gr.addColorStop(1, 'rgba(12,30,40,.35)');
      ctx.fillStyle = gr; ctx.fillRect(PX0, PY0, PW0, 8);
      this.fcText(ctx, c.card.rating + '  ' + c.name, PX0 + 3, PY0 + 4.2, '#ffffff', 'left', 7, 800);
      { const lr = this.liveRating(c); ctx.fillStyle = lr >= 8 ? '#1f9d55' : lr >= 6.5 ? '#2f7d4a' : lr >= 6 ? '#55606a' : '#a0402e'; ctx.fillRect(PX0 + PW0 + 2, PY0, 12, 8); this.fcText(ctx, lr.toFixed(1), PX0 + PW0 + 8, PY0 + 4.2, '#ffffff', 'center', 6.5, 800); }   // v167: live match rating
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(PX0, PY0 + 9, PW0 * 0.8, 2); ctx.fillStyle = c.stamina > 40 ? '#3fe08a' : '#ff9a2a'; ctx.fillRect(PX0, PY0 + 9, Math.round(PW0 * 0.8 * c.stamina / 100), 2);
      // v169: FC-style PlayStyle+ gem beside the stamina bar: the PS+ in use, else the player's first PS+ dimmed
      if (RUT.PSIcon) { const on = c.psOn && c.psOn.off == null ? c.psOn.name : null, own = (c.card.playStyles || []).find(n => /\+$/.test(n));
        if (on || own) { if (!c._psTint) { const cd = c.card || {}; c._psTint = cd.rarity === 'evo' ? 'evo' : cd.promo || (cd.cl ? 'clpromo' : cd.rarity) || 'gold'; }
          ctx.globalAlpha = on ? 1 : 0.45; ctx.drawImage(RUT.PSIcon.canvas(on || own, true, c._psTint), PX0 + PW0 * 0.8 + 1, PY0 + 6.5, 9, 9); ctx.globalAlpha = 1; } }
    }
    if (this.goalFlash > 0) {
      this.goalFlash -= 1 / 60;
      const cols = ['#ff3030', '#ffe600', '#30ff60', '#30c0ff', '#ff40ff'];
      this.fcText(ctx, 'GOAL!', this._cine ? VIEW_W * 0.2 : VIEW_W / 2, this._cine ? VIEW_H * 0.3 : 108 + VOFF, cols[Math.floor(this.goalFlash * 12) % cols.length], 'center', 40, 900);
    }
    if (this.phase === 'halftime') this.fcText(ctx, 'HALF TIME', VIEW_W / 2, 118 + VOFF, '#ffffff', 'center', 26, 900);
    if (this.phase === 'end') this.fcText(ctx, 'FULL TIME', VIEW_W / 2, 118 + VOFF, '#ffe14a', 'center', 26, 900);
    if (this.paused) this.fcText(ctx, 'PAUSED', VIEW_W / 2, 118 + VOFF, '#ffffff', 'center', 26, 900);
    if (this.net) {
      if (this.net.desync) this.pixelText(ctx, 'SYNCING...', VIEW_W / 2, 126 + VOFF, '#ff6060', 'center', 1, 10);
      else if (this.net.stall > 0.6) this.pixelText(ctx, 'WAITING FOR OPPONENT...', VIEW_W / 2, 126 + VOFF, '#ffe14a', 'center', 1, 10);
    }
  };


  /* ================= v117: PLAYER ORDERS =================
   * A standing order from the club's Orders page ("stay back", "run to goal and shoot"...). It steers the computer-controlled player (everyone you are not controlling, in every local match). */
  const ORDERS = { stay: 'Stay back', mark: 'Mark their striker', goal: 'Run to goal and shoot', shoot: 'Shoot on sight', wide: 'Stay wide', support: 'Stay close to the ball', press: 'Press the ball' };
  P.orderMove = function (p) {
    const o = p.order, b = this.ball, dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, gx = dir > 0 ? PITCH_W : 0;
    if (!o || o === 'shoot' || b.owner === p || p.isGK) return false;
    if (!b.owner && b.passTo && b.passTo.p === p) return false;
    const weHave = b.owner && b.owner.team === p.team, theyHave = b.owner && b.owner.team !== p.team, hs = this.homeSpot(p, false), dB = dist(p, b);
    if (!b.owner && dB < 7) return false;                                                  // a loose ball close by: normal play
    let tx, ty, sp = false;
    if (o === 'stay') {
      if (theyHave && dB < 8) return false;                                                // may still tackle what comes to him
      tx = hs.x; ty = hs.y + (b.y - PH2) * 0.2; if ((tx - PW2) * dir > -2) tx = PW2 - dir * 2;
      sp = dist(p, { x: tx, y: ty }) > 14;
    } else if (o === 'goal') {
      if (weHave && (b.x - PW2) * dir > -PITCH_W * 0.12) { tx = gx - dir * (13 + 3 * PSC); ty = PH2 + (PH2 - b.y) * 0.25; sp = true; }
      else { tx = PW2 + dir * 4; ty = hs.y; sp = theyHave && false; }
    } else if (o === 'wide') {
      ty = hs.y < PH2 ? 4 : PITCH_H - 4; tx = clamp(b.x + dir * (weHave ? 14 : -8), own + dir * 8, gx - dir * 6); sp = weHave && dist(p, { x: tx, y: ty }) > 14;
    } else if (o === 'support') {
      if (theyHave && dB < 12) return false;
      tx = b.x - dir * 7; ty = b.y + (p.y < b.y ? -6 : 6); sp = dB > 20;
    } else if (o === 'press') {
      if (!theyHave) return false;
      tx = b.owner.x; ty = b.owner.y; sp = true;
    } else if (o === 'mark') {
      const FCo = FORMATIONS[this.tac[1 - p.team].formation]; let tg = p._mk && this.t < p._mk.until ? p._mk.o : null;
      if (!tg) { let bd = 1e9; this.players.forEach(q => { if (q.team !== p.team && !q.isGK && q.slot >= FCo.fwdFrom) { const d = dist(q, p) - (q.card.position === 'ST' || q.card.position === 'CF' ? 12 : 0); if (d < bd) { bd = d; tg = q; } } }); if (tg) p._mk = { o: tg, until: this.t + 4 }; }
      if (!tg) return false;
      if (b.owner === tg && dist(p, tg) < 4) return false;                                  // he has it and I am on him: tackle through normal play
      tx = tg.x - dir * 1.6; ty = tg.y; sp = dist(p, tg) > 5;
    } else return false;
    this.seek(p, tx, ty, sp); return true;
  };
  /* ================= v114: PLAY BOARD =================
   * A play is drawn on the 2D board: where your 11 stand, and up to 4 steps ("Mulder: long ball to Fenwick", "Fenwick: shoot"). Board points are 0..1 across the pitch (x from your own goal to theirs).
   * The same engine that plays the match runs the play: boardSim() puts everybody on their points, gives the ball to the first player and lets the real AI (defenders included) play it out,
   * so the numbers are what the match engine does, not an estimate. Plays the sims like are taught to the team: a computer-controlled carrier who stands where the board says starts the play. */
  P.bpt = function (team, pt) { return team === 0 ? { x: pt[0] * PITCH_W, y: pt[1] * PITCH_H } : { x: (1 - pt[0]) * PITCH_W, y: (1 - pt[1]) * PITCH_H }; };
  P.planMake = function (play, team, actor) { return { play, team, i: 0, actor, waiting: false, gotAt: this.t, t0: this.t, sentAt: 0, tgt: null, fin: 0 }; };
  P.planPick = function (p, nearOpp) {
    const plays = this.cfg.plays && this.cfg.plays[p.team]; if (!plays) return false;
    for (const play of plays) {
      const s0 = play.steps[0]; if (!play.on || !s0 || s0.from !== p.slot) continue;
      const rate = nearOpp < 5 * PSC ? play.rT : play.rL; if (rate != null && rate < 0.3) continue;
      const sp = this.bpt(p.team, play.mine[p.slot]); if (dist(p, sp) > 14 * PSC) continue;
      let ok = true;
      if (s0.act !== 'shoot') { const tg = this.players.find(o => o.team === p.team && o.slot === s0.to); if (!tg || this.ctlOf(tg)) ok = false; else { const tp = this.bpt(p.team, play.mine[tg.slot]); if (dist(tg, tp) > 26 * PSC) ok = false; } }
      if (!ok) continue;
      this.plan = this.planMake(play, p.team, p); return true;
    }
    return false;
  };
  P.planHold = function (p) {
    const pl = this.plan; if (!pl || pl.team !== p.team || pl.fin || p.isGK) return false;
    const b = this.ball; if (b.owner === p || (b.passTo && b.passTo.p === p && !b.owner)) return false;
    const st = pl.play.steps; let hold = false;
    for (let k = pl.i; k < st.length; k++) if (st[k].to === p.slot || (k > pl.i && st[k].from === p.slot)) hold = true;
    if (!hold) return false;
    const pt = this.bpt(pl.team, pl.play.mine[p.slot]); this.seek(p, pt.x, pt.y, false); return true;
  };
  P.planEnd = function (res) {
    const pl = this.plan; if (!pl) return; this.plan = null;
    const ok = res === 'ok' || res === 'goal' || res === 'sot';
    (this.planLog = this.planLog || []).push({ id: pl.play.id, i: pl.i, res, ok, min: this.minute() });
    (this.planCool = this.planCool || [0, 0])[pl.team] = this.t + 10;
    if (this.scn) { this.scn.done = true; this.scn.res = res; this.scn.at = pl.i; this.scn.ok = ok; }
  };
  P.planStep = function () {
    const pl = this.plan; if (!pl) return;
    const b = this.ball, st = pl.play.steps, s = st[pl.i], now = this.t;
    if (pl.fin) {
      if (this.score[pl.team] > pl.sc0) return this.planEnd('goal');
      if (now - pl.fin > 4.5) return this.planEnd(this.stats.onTarget[pl.team] > pl.sot0 ? 'sot' : 'shot');
      return;
    }
    if (this.phase !== 'play' || this.sp) return this.planEnd('out');
    if (pl.waiting) {
      if (b.owner) {
        if (b.owner !== pl.tgt) return this.planEnd('lost');
        pl.i++; pl.waiting = false; pl.gotAt = now; pl.actor = b.owner;
        if (pl.i >= st.length || this.ctlOf(b.owner)) return this.planEnd('ok');
      } else if (now - pl.sentAt > 5) return this.planEnd('timeout');
      return;
    }
    if (b.owner !== pl.actor) return this.planEnd(b.owner ? 'lost' : 'timeout');
    const p = pl.actor, a = s.act, tg = a === 'shoot' ? null : this.players.find(o => o.team === pl.team && o.slot === s.to);
    if (a !== 'shoot' && !tg) return this.planEnd('timeout');
    if (now - pl.gotAt < 0.3) return;                                                                // a beat on the ball before he plays it
    if (!this.scn && now - pl.gotAt < 2.2) {                                                            // in a match the receiver first walks to his point (up to 2 s)
      const need = a === 'shoot' ? [] : st.slice(pl.i).map(z => z.to).filter(x => x != null).slice(0, 1);
      if (need.some(sl => { const q = this.players.find(o => o.team === pl.team && o.slot === sl); if (!q) return false; const pt = this.bpt(pl.team, pl.play.mine[sl]); return dist(q, pt) > 5 * PSC; })) return;
    }
    if (a === 'shoot') {
      pl.fin = now; pl.sc0 = this.score[pl.team]; pl.sot0 = this.stats.onTarget[pl.team];
      const dGoal = len((p.team === 0 ? PITCH_W : 0) - p.x, PH2 - p.y);
      if (dGoal < 34 * PSC) this.shoot(p, 0, 0.9, null, { auto: true, assist: 'full' }); else this.shoot(p, 0, 1, null, { long: true });
      return;
    }
    this.pass(p, tg, a === 'through', { lob: a === 'long' || a === 'cross' });
    pl.waiting = true; pl.sentAt = now; pl.tgt = tg;
  };
  /** Board defaults and the what-if opponents the board offers (each returns the 11 opponent points for one run). */
  const BOARD_OPP = [[0.97, 0.5], [0.8, 0.12], [0.8, 0.36], [0.8, 0.64], [0.8, 0.88], [0.66, 0.28], [0.66, 0.5], [0.66, 0.72], [0.52, 0.2], [0.52, 0.5], [0.52, 0.8]];
  const BOARD_SCN = [
    { key: 'drawn', name: 'As drawn', desc: 'The opponents stand exactly where you put them.', fn: (o) => o },
    { key: 'press', name: 'High press', desc: 'They step up 12% of the pitch and squeeze towards the ball.', fn: (o, c) => o.map((q, i) => { if (i === 0) return q; const d = Math.hypot(q[0] - c.ball[0], q[1] - c.ball[1]), k = d < 0.4 ? 0.4 : 0.1; return [q[0] - 0.12 + (c.ball[0] - q[0]) * k, q[1] + (c.ball[1] - q[1]) * k]; }) },
    { key: 'deep', name: 'Deep block', desc: 'They drop 10% of the pitch back and squeeze together.', fn: (o) => o.map((q, i) => i === 0 ? q : [q[0] + 0.1, q[1] + (0.5 - q[1]) * 0.18]) },
    { key: 'mark', name: 'Man-marking', desc: 'Every opponent stands goal-side of one of your players.', fn: (o, c) => { const out = o.map(q => q.slice()), free = c.mine.map((q, i) => i).filter(i => i > 0); o.forEach((q, i) => { if (i === 0 || !free.length) return; let bi = 0, bd = 9; free.forEach((f, k) => { const d = Math.hypot(c.mine[f][0] - q[0], c.mine[f][1] - q[1]); if (d < bd) { bd = d; bi = k; } }); const f = free.splice(bi, 1)[0]; out[i] = [Math.min(0.99, c.mine[f][0] + 0.022), c.mine[f][1] + (c.mine[f][1] > 0.5 ? -0.01 : 0.01)]; }); return out; } },
    { key: 'side', name: 'Ball-side shift', desc: 'The block slides towards the side the ball is on.', fn: (o, c) => o.map((q, i) => i === 0 ? q : [q[0], Math.min(0.97, Math.max(0.03, q[1] + (c.ball[1] - 0.5) * 0.4))]) },
    { key: 'recv', name: 'Receiver closed down', desc: 'Two opponents stand next to the player who gets the first pass.', fn: (o, c) => { if (!c.tgt) return o; const out = o.map(q => q.slice()), idx = o.map((q, i) => i).filter(i => i > 0).sort((a, b) => Math.hypot(o[a][0] - c.tgt[0], o[a][1] - c.tgt[1]) - Math.hypot(o[b][0] - c.tgt[0], o[b][1] - c.tgt[1])).slice(0, 2); idx.forEach((i, k) => { out[i] = [Math.min(0.99, c.tgt[0] + 0.03), c.tgt[1] + (k ? 0.03 : -0.03)]; }); return out; } },
  ];
  P.scnInit = function (play, oppPos) {
    this.phase = 'play'; this.phaseT = 0; this.sp = null; this.spAfter = null; this.scn = { done: false }; this.planLog = [];
    this.players.forEach(p => {
      const pt = p.team === 0 ? this.bpt(0, play.mine[p.slot]) : { x: oppPos[p.slot][0] * PITCH_W, y: oppPos[p.slot][1] * PITCH_H };
      p.x = pt.x; p.y = pt.y; p.vx = p.vy = 0; p.dive = null; p.cool.stun = 0; p.cool.slide = 0;
    });
    const a = this.players.find(p => p.team === 0 && p.slot === play.steps[0].from), b = this.ball;
    Object.assign(b, { x: a.x, y: a.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, tspin: 0, owner: null, shot: null, trail: [], inNet: null });
    this.giveBall(a); this.kickTeam = 0;
    this.plan = this.planMake(play, 0, a);
  };
  /** One board run: o = { home, away, play, opp, seed, styles, tacGain, pitch }. Returns { ok, res, at } (res: ok / goal / sot / shot / lost / out / timeout). */
  function boardSim(o) {
    const m = new Match({ home: o.home, away: o.away, humanTeam: null, halfSeconds: 60, seed: o.seed, styles: o.styles, tacGain: o.tacGain, pitch: o.pitch });
    m.headless = true;
    let sd = (o.seed * 2654435761) >>> 0; const jr = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 2, J = o.jit == null ? 0.012 : o.jit;      // every run nudges everybody by up to ~1.2% of the pitch so runs differ
    const jp = q => [Math.min(1, Math.max(0, q[0] + jr() * J)), Math.min(1, Math.max(0, q[1] + jr() * J))];
    m.scnInit(Object.assign({}, o.play, { mine: o.play.mine.map(jp) }), o.opp.map(jp));
    let g = 0; while (!m.scn.done && g++ < 900) m.update(1 / 30);
    return { ok: !!m.scn.ok, res: m.scn.res || 'timeout', at: m.scn.at == null ? 0 : m.scn.at };
  }
  /** Home spots of a formation as board points (own goal at x = 0), slot by slot. */
  function formSpots(key) { const F = FORMATIONS[key] || FORMATIONS['433']; return F.pts.map(f => [f[0] / 105, f[1] / 68]); }

  /* ================= v108: MATCH RECORDER, PLAY COUNTERS, HIGHLIGHT REEL ================= */
  // The simulation is deterministic (seed + 60 Hz ticks), so a match is stored as its set-up plus the human's inputs (a few KB), and any moment can be played back exactly
  // by building the same match, feeding it the same inputs and simulating up to it. Nothing is a video; nothing is approximated.
  const EVKEEP = { goal: 1, shot: 1, sot: 1, save: 1, post: 1, skill: 1, tkw: 1, foul: 0 };
  /** Called at every play event: updates the counters of the team and, while recording, keeps the moments that can become highlights. */
  /** v113: per-player counters while recording (they feed the player highlights and improvement requests; they never touch the simulation). */
  P.psAdd = function (p, key) {
    if (!p || !this.rec || this.rec.mode !== 'rec') return;
    const PS = this.rec.ps || (this.rec.ps = {}), id = p.team + '|' + p.card.name, s = PS[id] || (PS[id] = { n: p.card.name, t: p.team, pos: p.fpos, ovr: p.card.rating, id: p.card.id, c: {} });
    s.c[key] = (s.c[key] || 0) + 1;
  };
  /** v124: per-player match counters (always on, never touch the simulation): shot sot goal ast key pass pc tk tkw int foul save post skill. They go to result.players and the Player Stats page. */
  /** v167 (JODIO's FC 27 pictures): the green defending range ring round the man you control when they have the ball,
   *  and at your direct free kick an aim box on the ball, a curving line toward goal and the strike name under him. */
  P.drawFcGround = function (ctx, proj) {
    const b = this.ball, ring = (x, y, r, col, w) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, s = proj(x + Math.cos(a) * r, y + Math.sin(a) * r, 0); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); } ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
    this.ctls.forEach(c => {
      const p = c && c.controlled; if (!p || this.phase !== 'play') return;
      if (b.owner && b.owner.team !== p.team && !p.isGK) {
        const r = 2.4 * (1 + 0.15 * clamp(((p.card.sub.defAwareness || 60) - 60) / 30, 0, 1)), a = 0.75 + 0.2 * Math.sin(this.t * 6);
        ring(p.x, p.y, r, 'rgba(60,255,140,' + a.toFixed(2) + ')', 1.3);
      }
    });
    const sp = this.sp;
    { const c = this.net ? this.ctls[this.net.me] : this.ctls[this.human], q = c && c.tgt && c.tgt.o; if (q && this.phase === 'play' && b.owner && b.owner === c.controlled) {      // v434: the marked man
        const R = 1.15 + 0.12 * Math.sin(this.t * 7), col = c.tgt.k === 'through' ? '185,139,255' : c.tgt.k === 'lob' ? '255,157,60' : '95,227,154'; ring(q.x, q.y, R, `rgba(${col},.95)`, 1.6); ring(q.x, q.y, R * 0.55, `rgba(${col},.45)`, 0.8);
        const s = proj(q.x, q.y, 2.75), off = s.x < 8 || s.x > VIEW_W - 8 || s.y < 14 || s.y > VIEW_H - 6;
        if (off && s.x > -900) {      // off the picture: an arrow at the edge points at him
          const X = clamp(s.x, 16, VIEW_W - 16), Y = clamp(s.y, 34, VIEW_H - 40), a = Math.atan2(s.y - Y, s.x - X); ctx.save(); ctx.translate(X, Y); ctx.rotate(a); ctx.fillStyle = `rgb(${col})`; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-3, -5.5); ctx.lineTo(-3, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); this.fcText(ctx, q.card.name.split(' ').pop().toUpperCase().slice(0, 10), clamp(X, 34, VIEW_W - 34), Y - 9, `rgb(${col})`, 'center', 7, 800);
        } else if (s.x > -900) { ctx.fillStyle = `rgb(${col})`; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(s.x - 4, s.y - 5); ctx.lineTo(s.x + 4, s.y - 5); ctx.lineTo(s.x, s.y); ctx.closePath(); ctx.fill(); ctx.stroke(); } } }
    { const c = this.net ? this.ctls[this.net.me] : this.ctls[this.human], q = c && c.hold === 'lob' && c.lob, p = c && c.controlled; if (q && p && b.owner === p && this.phase === 'play' && (q.mv || c.lobT > 0.16)) {      // v435: where the long ball comes down
        const D9 = len(q.x - b.x, q.y - b.y), hz = 2 + D9 * 0.12, T9 = performance.now() / 1000; ctx.save(); ctx.lineCap = 'round';
        const P9 = []; for (let i = 0; i <= 34; i++) { const u = i / 34; P9.push(proj(b.x + (q.x - b.x) * u, b.y + (q.y - b.y) * u, 0.2 + Math.sin(u * Math.PI) * hz)); }
        for (let i = 1; i < P9.length; i++) { if (P9[i].x < -900 || P9[i - 1].x < -900) continue; const w = (i / 34 * 3 - T9 * 1.6) % 1, on = (w + 1) % 1 < 0.62; if (!on) continue; ctx.strokeStyle = `rgba(255,190,80,${0.35 + 0.6 * i / 34})`; ctx.lineWidth = 1 + 1.4 * i / 34; ctx.beginPath(); ctx.moveTo(P9[i - 1].x, P9[i - 1].y); ctx.lineTo(P9[i].x, P9[i].y); ctx.stroke(); }
        ring(q.x, q.y, 2.3, 'rgba(0,0,0,.45)', 3.4); ring(q.x, q.y, 2.3, '#ffb347', 1.9); ring(q.x, q.y, 2.3 * (1 - (T9 * 1.3) % 1), 'rgba(255,228,150,.9)', 1.1); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + T9, A = proj(q.x + Math.cos(a) * 1.7, q.y + Math.sin(a) * 1.7, 0), B = proj(q.x + Math.cos(a) * 3, q.y + Math.sin(a) * 3, 0); ctx.strokeStyle = '#ffe4a0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
        const s9 = proj(q.x, q.y, 0); if (s9.x > -900) this.fcText(ctx, Math.round(D9) + ' M', s9.x, s9.y + 12, '#ffe4a0', 'center', 7.5, 800); ctx.restore(); } }
    // v419: a direct free kick. The target sits in the goal and moves in all directions; the line is the ball's real flight with the power you hold, and it turns red where the wall would get it
    if (!this.penaltyKick && sp && sp.kind === 'FREE KICK' && sp.taker && this.ctlOf(sp.taker) && b.owner === sp.taker && !sp.taker._runUp && this.phase === 'play' && Math.abs((this.teams[sp.taker.team].dir > 0 ? PITCH_W : 0) - b.x) < 40) {
      const p = sp.taker, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, c = this.ctlOf(p) || {}, aim = c.spAim || 0, kn = !!c.spKnuckle, out = (c.spCurve || 1) < 0, S = p.card.sub, pw = c.hold === 'shoot' ? c.charge || 0 : 0.62;
      const F = this.fkSolve(p, pw, c.spH, kn), ty = PH2 + aim * (GOAL_HALF - 0.55), side = (aim === 0 ? (Math.abs(PH2 - p.y) > 2 ? Math.sign(PH2 - p.y) : 1) : Math.sign(aim)) * (out ? -1 : 1), bow = kn ? 0 : -side * clamp(0.3 + 0.12 * nrm(S.curve) + 0.2 * (p.pf['Dead Ball'] || 0), 0.2, 0.6), D = F.d, dx = (gx - b.x) / D, dy = (ty - b.y) / D;
      const N = 46, pts = []; { let x = 0, z = 0.1, v = F.speed, w = F.vz, h = 0.02, last = -1; for (let i = 0; i < 260 && x < D; i++) { const q = Math.sqrt(v * v + w * w), k = 0.0125 * this.ballM.drag * q; v -= k * v * h; w -= (9.81 + k * w) * h; x += v * h; z += w * h; if (z < 0.1) { z = 0.1; w = Math.abs(w) * 0.4; } const u = Math.min(1, x / D), n = Math.floor(u * N); if (n !== last) { last = n; const l = bow * D * u * (1 - u); pts.push([b.x + dx * D * u - dy * l, b.y + dy * D * u + dx * l, z, u]); } } }
      let hit = false; if (sp.wall && sp.wall.length) { const w0 = sp.wall[0], wd = len(w0.x - b.x, w0.y - b.y); for (const q of pts) if (Math.abs(q[3] * D - wd) < 0.9 && q[2] < 2.25 && sp.wall.some(o => len(o.x - q[0], o.y - q[1]) < 1)) hit = true; }
      const col = hit ? '255,92,92' : '95,240,170', see = 0.72; ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) { const q = pts[i], u = q[3]; if (u > see) break; const A = proj(...pts[i - 1].slice(0, 3)), B = proj(q[0], q[1], q[2]); if (A.x < -900 || B.x < -900) continue; ctx.strokeStyle = `rgba(${col},${0.95 * (1 - u / see) + 0.1})`; ctx.lineWidth = Math.max(0.8, 2.6 * (1 - u)); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
      const q0 = clamp(this.dead(p), 0, 1), T = proj(gx, ty, F.z), r = Math.max(5, T.k * (0.34 + 0.6 * (1 - q0)) / ZOOM * (pw > 0.94 ? 1.5 : 1)), sw = Math.sin(performance.now() / 260) * 0.6;      // the ring is how exact this taker is
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(T.x, T.y, r + sw, 0, 7); ctx.stroke(); ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(T.x, T.y, 1.3, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2 + 0.785, a0 = r + sw + 1.5; ctx.beginPath(); ctx.moveTo(T.x + Math.cos(g) * a0, T.y + Math.sin(g) * a0); ctx.lineTo(T.x + Math.cos(g) * (a0 + 3), T.y + Math.sin(g) * (a0 + 3)); ctx.stroke(); } ctx.restore();
      this.spPanel(ctx, p, c, kn ? 'KNUCKLEBALL' : out ? 'OUTSIDE CURL' : 'INSIDE CURL', 'FREE KICK', Math.round(D) + ' M', S.fkAccuracy || S.freeKickAccuracy || S.curve || 70, this.touchUI ? 'AIM  5 SECONDS      CHOOSE YOUR POSITION      HOLD SHOOT' : null);
    }
    // v186 (JODIO: "for penalties choose a side, accuracy from the stat"): your aim point on the goal with a spread circle sized by his Penalties stat
    if (this.penaltyKick && b.owner && this.ctlOf(b.owner) && !b.owner._runUp && this.phase === 'play') {      // v419: the target sits anywhere in the goal; the outer ring is his composure, the coloured disc is how exact he is right now
      const p = b.owner, c = this.ctlOf(p), dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, pen = p.card.sub.penalties || 50, q = clamp((pen + (p.tr.has('pen') ? 8 : 0) - 40) / 59, 0, 1), chip = (c.spCurve || 1) < 0, y = PH2 + (c.spAim || 0) * (GOAL_HALF - 0.35) * (chip ? 0.35 : 1), z = chip ? 1.7 : 0.25 + (c.spH == null ? 0.3 : c.spH) * 2.75, T = proj(gx, y, z), u = T.k / ZOOM, R = c.ring || 1, r0 = Math.max(3.4, u * (0.2 + 0.85 * (1 - q)) * 0.62), good = clamp((R - 1) / 0.5, 0, 1), col = `rgb(${Math.round(95 + 160 * good)},${Math.round(240 - 130 * good)},${Math.round(170 - 80 * good)})`;
      ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.arc(T.x, T.y, r0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(T.x, T.y, r0 * (0.5 + R), 0, 7); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(T.x, T.y, r0 * 1.5, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(T.x, T.y, 1.2, 0, 7); ctx.fill(); ctx.restore();
      if (!this.touchUI) this.spPanel(ctx, p, c, chip ? 'PANENKA' : 'PLACED', 'PENALTY', '', pen);
    }
    if (this.penaltyKick && b.owner && !this.ctlOf(b.owner) && this.ctls[1 - b.owner.team] && !this.touchUI) {   // v207: you are in goal: pick a dive
      const g = this.players.find(q => q.isGK && q.team !== b.owner.team), D = this.teams[b.owner.team].dir, pk = g && g._penPick ? g._penPick * D : 0, W = 196, x = Math.round(VIEW_W / 2 - W / 2), y0 = VIEW_H - 42; ctx.save(); ctx.fillStyle = 'rgba(7,11,34,.84)'; ctx.fillRect(x, y0, W, 33);
      [['\u25C0 LEFT', -1], ['STAY', 0], ['RIGHT \u25B6', 1]].forEach(([l, v], i) => { const X = x + 5 + i * 63, on = pk === v; ctx.fillStyle = on ? '#5fe39a' : 'rgba(255,255,255,.12)'; ctx.fillRect(X, y0 + 13, 60, 11); this.fcText(ctx, l, X + 30, y0 + 19, on ? '#06122a' : '#fff', 'center', 7, 800); });
      this.fcText(ctx, 'YOUR KEEPER: PICK A SIDE BEFORE HE STRIKES IT', x + W / 2, y0 + 7, '#ffffff', 'center', 7, 800); this.fcText(ctx, this.touchUI ? 'PUSH THE STICK' : 'MOUSE OR  A  LEFT      W / S  STAY      D  RIGHT', x + W / 2, y0 + 28.5, 'rgba(255,255,255,.75)', 'center', 6, 700); ctx.restore();
    }
    if (!this.penaltyKick && sp && sp.kind === 'FREE KICK' && sp.taker && b.owner === sp.taker && this.phase === 'play' && this.ctlOf(sp.taker) && (!this.net || this.ctlOf(sp.taker) === this.ctls[this.net.me])) {      // v431: a free kick from further out: who the ball will find, and the same panel
      const p = sp.taker, c = this.ctlOf(p), M = this.spMode(p, c);
      if (M && M.lng) {
        const lob = !c.hold || c.hold === 'lob', pow = c.hold ? 0.25 + 0.75 * (c.charge || 0) : null; let q = null; try { q = this.pickTarget(p, p.fx, p.fy, c.hold === 'through', pow == null ? clamp((c.spH == null ? 0.4 : c.spH) * 0.5, 0.1, 1) : pow, lob); } catch (e) { q = null; }
        if (q && q.x != null) { const d = Math.hypot(q.x - b.x, q.y - b.y); ctx.save(); ctx.setLineDash([3, 2]); ctx.beginPath(); for (let i = 0; i <= 28; i++) { const u = i / 28, s = proj(b.x + (q.x - b.x) * u, b.y + (q.y - b.y) * u, lob ? Math.sin(u * Math.PI) * (2 + d * 0.13) : 0.1); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); } ctx.strokeStyle = 'rgba(95,240,170,.95)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
          ring(q.x, q.y, 1.6 + 0.25 * Math.sin(this.t * 6), 'rgba(95,240,170,.95)', 1.5); const s1 = proj(q.x, q.y, 0); this.fcText(ctx, q.card.name.split(' ').pop().toUpperCase(), s1.x, s1.y + 9, '#5fe39a', 'center', 7.5, 800); }
        this.spPanel(ctx, p, c, c.hold === 'pass' ? 'PASS' : c.hold === 'through' ? 'THROUGH BALL' : 'LONG BALL', 'FREE KICK', Math.round(Math.hypot(M.gx - b.x, PH2 - b.y)) + ' M', p.card.sub.longPassing || 70, this.touchUI ? 'STICK OR DRAG  AIM      PASS      THROUGH      HOLD LONG BALL' : 'MOUSE / W A S D  AIM      CLICK / X  LONG BALL      Z  PASS      C  THROUGH');
      }
    }
    // v181 (JODIO: "copy FC27 corners"): at your corner, the delivery arc to the man it will find and a pulsing landing zone, with the delivery type
    if (sp && sp.kind === 'CORNER' && sp.taker && this.ctlOf(sp.taker) && b.owner === sp.taker) {
      const p = sp.taker, c = this.ctlOf(p), pow = c && c.hold ? 0.3 + 0.7 * (c.charge || 0) : 0.8, dir = this.teams[p.team].dir;
      let q = null; try { q = this.pickTarget(p, p.fx, p.fy, false, pow, true); } catch (e) { q = null; }
      if (q && q.x != null) {
        const kn = !!(c && c.spKnuckle), cv = c && (c.spCurve || 1) < 0 ? -1 : 1;
        const whip = kn ? 0 : ((p.pf['Whipped Pass'] || p.pf['Dead Ball'] || 0) ? 1 : 0.6) * -cv, d = Math.hypot(q.x - b.x, q.y - b.y);   // v187: an inswinger bows away from goal, an outswinger toward it
        ctx.setLineDash([2, 2]); ctx.beginPath();
        for (let i = 0; i <= 28; i++) { const u = i / 28, X = b.x + (q.x - b.x) * u + dir * Math.sin(u * Math.PI) * whip * 2.6, Y = b.y + (q.y - b.y) * u, Z = Math.sin(u * Math.PI) * (3 + d * 0.09), s = proj(X, Y, Z); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); }
        ctx.strokeStyle = 'rgba(255,225,90,.9)'; ctx.lineWidth = 0.9; ctx.stroke(); ctx.setLineDash([]);
        const pr = 1.5 + 0.25 * Math.sin(this.t * 6);
        ring(q.x, q.y, pr, 'rgba(255,225,90,.95)', 1.3); ring(q.x, q.y, pr * 0.45, 'rgba(255,255,255,.8)', 0.8);
        if (q.card) { const s1 = proj(q.x, q.y, 0); this.fcText(ctx, q.card.name.split(' ').pop().toUpperCase(), s1.x, s1.y + 8, '#ffe15a', 'center', 7, 800); }
        if (!p._runUp) this.spPanel(ctx, p, c, kn ? 'KNUCKLEBALL' : cv > 0 ? 'INSWINGER' : 'OUTSWINGER', 'CORNER', '', p.card.sub.crossing || 70);
      }
    }
  };
  /** v419: the panel under a free kick or corner: who takes it, the kind of strike, the power bar and the buttons. */
  P.spPanel = function (ctx, p, c, kind, title, dist, stat, hint) {
    const W = 262, H = 33, x = Math.round(VIEW_W / 2 - W / 2), y = VIEW_H - H - 9, nm = p.card.name.split(' ').pop().toUpperCase(), pw = c.hold ? c.charge || 0 : 0, sk = (X, Y, w, h, c0) => { ctx.fillStyle = c0; ctx.beginPath(); ctx.moveTo(X + 5, Y); ctx.lineTo(X + w, Y); ctx.lineTo(X + w - 5, Y + h); ctx.lineTo(X, Y + h); ctx.fill(); };
    ctx.save(); sk(x, y, W, H, 'rgba(7,11,34,.84)'); sk(x, y, 68, 11, '#5fe39a'); this.fcText(ctx, title + (dist ? ' ' + dist : ''), x + 34, y + 5.8, '#06122a', 'center', 7, 800); this.fcText(ctx, nm + '  ' + Math.round(stat), x + 75, y + 5.8, '#ffffff', 'left', 7.5, 800); this.fcText(ctx, kind, x + W - 9, y + 5.8, '#ffe15a', 'right', 7.5, 800);
    sk(x + 7, y + 14, W - 14, 6, 'rgba(255,255,255,.16)'); if (pw > 0) { const g = ctx.createLinearGradient(x, 0, x + W, 0); g.addColorStop(0, '#5fe39a'); g.addColorStop(0.68, '#ffe15a'); g.addColorStop(0.94, '#ff4d5e'); sk(x + 7, y + 14, Math.max(7, (W - 14) * pw), 6, g); } ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x + 7 + (W - 14) * 0.62, y + 13, 1, 8);
    if (hint) this.fcText(ctx, hint, x + W / 2, y + 26.5, 'rgba(255,255,255,.78)', 'center', 6, 700); else if (title === 'PENALTY') this.fcText(ctx, this.touchUI ? (this._so ? 'STICK  AIM      HOLD SHOOT, LET GO ON THE SMALL RING' : 'STICK  AIM      HOLD SHOOT, LET GO ON THE SMALL RING      THROUGH  PANENKA') : 'MOUSE / W A S D  AIM      HOLD CLICK / X, LET GO ON THE SMALL RING      C  PANENKA', x + W / 2, y + 26.5, 'rgba(255,255,255,.78)', 'center', 6, 700); else this.fcText(ctx, this.touchUI ? (title === 'CORNER' ? 'STICK' : 'DRAG') + '  AIM      HOLD ' + (title === 'CORNER' ? 'SHOOT  CROSS' : 'SHOOT  POWER') + '      THROUGH  CURL      PASS  KNUCKLE' : 'MOUSE / W A S D  AIM      HOLD CLICK / X  ' + (title === 'CORNER' ? 'CROSS' : 'POWER') + '      C  CURL      Z  KNUCKLE', x + W / 2, y + 26.5, 'rgba(255,255,255,.78)', 'center', 6, 700); ctx.restore();
  };
  /** v167: a live FC-style match rating (6.0 start) from what he has done so far. */
  P.liveRating = function (p) {
    const S = this.pstat && this.pstat[p.team + '|' + p.card.name]; if (!S) return 6.0;
    const r = 6.0 + 0.03 * (S.pc || 0) + 0.3 * (S.key || 0) + 0.1 * (S.sot || 0) + 1.1 * (S.goal || 0) + 0.7 * (S.ast || 0) + 0.15 * (S.tkw || 0) + 0.12 * (S.int || 0) + 0.25 * (S.save || 0) + 0.04 * (S.skill || 0) - 0.15 * (S.foul || 0);
    return Math.max(3, Math.min(10, r));
  };
  P.pst = function (p, key) {
    if (!p || !p.card) return;
    const id = p.team + '|' + p.card.name, S = this.pstat[id] || (this.pstat[id] = { n: p.card.name, t: p.team, pos: p.fpos || p.card.position, ovr: p.card.rating, id: p.card.id });
    S[key] = (S[key] || 0) + 1;
  };
  P.pstEv = function (k, p, t) {
    if (!p || !this.pstat) return;
    if (k === 'pass') { this.pst(p, 'pass'); const pt = this.ball.passTo; this._lp[t] = { from: p, to: pt && pt.p, t: this.t }; }
    else if (k === 'shot') {
      this.pst(p, 'shot'); const lp = this._lp[t];
      if (lp && lp.to === p && lp.from !== p && this.t - lp.t < 7) { this.pst(lp.from, 'key'); this._kp[t] = { from: lp.from, t: this.t }; this._lp[t] = null; } else this._kp[t] = null;
    }
    else if (k === 'goal') { this.pst(p, 'goal'); const kp = this._kp[t]; if (kp && kp.from !== p && this.t - kp.t < 8) { this.pst(kp.from, 'ast'); this._kp[t] = null; } }
    else if (k === 'sot' || k === 'tk' || k === 'tkw' || k === 'foul' || k === 'save' || k === 'post' || k === 'skill') this.pst(p, k);
  };
  P.ev = function (k, p, o) {
    o = o || {}; const t = p ? p.team : o.team, R = this.rs && this.rs[t]; if (!R) return;
    this.pstEv(k, p, t);
    const dir = this.teams[t].dir; let z = null;
    if (k === 'pass') {
      R.pass++; if (o.lob) R.lob++; if (o.thru) R.thru++; if (o.cross) R.cross++;
      if (o.d > 26 || o.lob || o.thru) R.long++; else if (o.d < 14) R.short++;
      const fw = (o.tx - p.x) * dir; if (fw > 3) R.fwd++; else if (fw < -3) R.back++;
      if ((p.x - PW2) * dir > PITCH_W / 6) R.lane[p.y < PH2 - PITCH_H / 6 ? 0 : p.y > PH2 + PITCH_H / 6 ? 2 : 1]++;
      this.psAdd(p, 'pass'); if (o.thru) this.psAdd(p, 'thru'); if (o.cross) this.psAdd(p, 'cross'); if (o.lob) this.psAdd(p, 'lob');
      if (o.thru && this.rec && this.rec.mode === 'rec') this._lastThru = { team: t, tk: this.tk, by: p.card.name };
      return;
    }
    if (k === 'shot') { const dd = Math.abs((dir > 0 ? PITCH_W : 0) - p.x); z = dd < 18 ? 'box' : dd < 0.19 * PITCH_W ? 'edge' : 'far'; R.shot++; R[z]++; this._ls[t] = { tk: this.tk, z, dd }; o.z = z; o.dd = dd; }
    else if (k === 'sot') R.sot++;
    else if (k === 'goal') { const l = this._ls[t]; R['g' + (l && this.tk - l.tk < 400 ? l.z[0].toUpperCase() + l.z.slice(1) : 'Box')]++; if (l && this.tk - l.tk < 400) { o.z = l.z; o.dd = l.dd; } }
    else if (k === 'save') R.save++;
    else if (k === 'post') R.post++;
    else if (k === 'skill') R.skill++;
    else if (k === 'tk') R.tk++;
    else if (k === 'tkw') { R.tkw++; o.own = this.inBox(p, t); o.high = (p.x - PW2) * dir > 0; }
    else if (k === 'foul') R.foul++;
    if (p && k !== 'pass') { this.psAdd(p, k); if (k === 'shot' && z === 'far') this.psAdd(p, 'far'); if (k === 'goal' && o.z === 'far') this.psAdd(p, 'farGoal'); }
    if (this.rec && this.rec.mode === 'rec' && EVKEEP[k]) {
      const E = this.rec.events; if (E.length > 600) return;
      const e = { k, tk: this.tk, min: this.minute(), team: t, p: p ? p.card.name : null, sc: this.score.join('-') };
      if (o.z) { e.z = o.z; e.dd = Math.round(o.dd); }
      if (o.head) e.head = 1; if (o.volley) e.volley = 1; if (o.chip) e.chip = 1;
      if (o.by) e.by = o.by.card.name;
      if (k === 'tkw') { e.own = o.own ? 1 : 0; e.high = o.high ? 1 : 0; if (o.car) e.car = o.car.card.name; }
      if (k === 'skill') { e.kind = o.kind; if (o.sig) e.sig = 1; }
      if (k === 'goal') { const th = this._lastThru; if (th && th.team === t && this.tk - th.tk < 420) e.thru = th.by; const sk = this.rec.lastSkill; if (sk && sk.team === t && this.tk - sk.tk < 360) e.skill = sk.by; }
      if (k === 'skill') this.rec.lastSkill = { team: t, tk: this.tk, by: e.p };
      E.push(e);
    }
  };
  /** Possession changes (recoveries high up the pitch, losses in your own half) and, twice a second, the shape of each team: how high the back line sits when the other team has it, how wide the team plays with it. */
  P.rsStep = function () {
    const b = this.ball, ot = b.owner ? b.owner.team : -1;
    if (ot >= 0) {
      if (this._po >= 0 && this._po !== ot && !this.sp) {
        const adv = (b.x - PW2) * this.teams[ot].dir, W = this.rs[ot], L = this.rs[1 - ot];
        W.won++; if (adv > 0) W.wonHigh++; L.lost++; if (adv > 0) L.lostOwn++;
      }
      this._po = ot;
    }
    if (this.phase === 'play' && this.tk % 30 === 0 && ot >= 0) {
      for (let t = 0; t < 2; t++) {
        const out = this.players.filter(p => p.team === t && !p.isGK && !p.dummy); if (out.length < 5) continue;
        if (ot !== t) { const gx = this.teams[t].dir > 0 ? 0 : PITCH_W, d = out.map(p => Math.abs(p.x - gx)).sort((a, c) => a - c).slice(0, 4); this.rs[t].lineS += d.reduce((a, c) => a + c, 0) / d.length; this.rs[t].lineN++; }
        else { let lo = 1e9, hi = -1e9; out.forEach(p => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }); this.rs[t].widS += hi - lo; this.rs[t].widN++; }
      }
    }
  };
  /** Start recording this (local, one-human) match. `snap` is the JSON of the match set-up, taken before the match was built. */
  P.recStart = function (snap) {
    this.rec = { mode: 'rec', snap, seed: this.seed0, inputs: [], ax: [], tcl: [], q: [], last: {}, events: [], brk: null, ticks: 0, lastSkill: null };
  };
  /** Each tick, before it runs: note what the human controllers hold (pad values are rounded to 1/1000 in the live game too, so playback is exact). */
  P.recSample = function () {
    const R = this.rec;
    this.ctls.forEach(c => {
      if (!c) return; const t = c.team, I = c.input, pd = c.pad || c.touch;
      let px = 0, py = 0, ps = 0;
      if (pd) { pd.x = Math.round(pd.x * 1000) / 1000; pd.y = Math.round(pd.y * 1000) / 1000; px = pd.x; py = pd.y; ps = pd.sprint ? 1 : 0; }
      const m = (I.up ? 1 : 0) | (I.down ? 2 : 0) | (I.left ? 4 : 0) | (I.right ? 8 : 0) | (I.sprint ? 16 : 0) | (ps ? 32 : 0) | (c.tdir > 0 ? 64 : c.tdir < 0 ? 128 : 0);
      const L = R.last[t] || (R.last[t] = [0, 0, 0]), acts = R.q.filter(e => e[0] === t).map(e => e[1]);
      if (m !== L[0] || px !== L[1] || py !== L[2] || acts.length) { L[0] = m; L[1] = px; L[2] = py; R.inputs.push(acts.length ? [this.tk, t, m, px, py, acts] : [this.tk, t, m, px, py]); }
    });
    R.q.length = 0;
  };
  /** Playback: apply the recorded inputs that fall on this tick. */
  P.recApply = function () {
    const R = this.rec, A = R.inputs;
    while (R.i < A.length && A[R.i][0] <= this.tk) {
      const e = A[R.i++], c = this.ctls[e[1]]; if (!c) continue;
      const m = e[2], I = c.input;
      I.up = !!(m & 1); I.down = !!(m & 2); I.left = !!(m & 4); I.right = !!(m & 8); I.sprint = !!(m & 16); c.tdir = m & 64 ? 1 : m & 128 ? -1 : 0;
      c.touch = null; c.pad = (e[3] || e[4] || (m & 32)) ? { x: e[3], y: e[4], sprint: !!(m & 32) } : null;
      if (e[5]) e[5].forEach(code => { const a = NET_ACTS[code >> 1]; if (a) this.action(c, a, !!(code & 1)); });
    }
  };
  /** Set up playback of a stored recording on a freshly built identical match. */
  P.recPlay = function (inputs, ax, tcl) {
    const amap = {}; (ax || []).forEach(e => { amap[e[0] + ':' + e[1]] = e[2]; });
    this.rec = { mode: 'play', inputs, i: 0, tcl: tcl || [], ti: 0, axAt: (tk, t, d) => { const v = amap[tk + ':' + t]; return v === undefined ? d : v; } };
    this.ctls.forEach(c => { if (c) { c.keys = 'none'; c.pad = null; c.touch = null; } });
  };
  /* ---- v113: tactic changes during a match (yours, by button, and the coach's own) ---- */
  // Each change is a set of knob deltas laid over the tactic the match started with; an axis (attack, pressing, line...) can be pushed two steps either way.
  const QUICK = {
    attack:    { ax: 'att', s: 1,  cap: 2, name: 'Attack more',        add: { runs: 1, line: 2.5, fbHigh: 4, shoot: 0.08, backFwd: -1.5 } },
    defend:    { ax: 'att', s: -1, cap: 2, name: 'Defend more',        add: { runs: -1, line: -4, backFwd: 4, restGap: 2, pressZone: -0.15, fbHigh: -4 } },
    pressUp:   { ax: 'prs', s: 1,  cap: 2, name: 'Press higher',       add: { press: 1.5, pressZone: 0.25, counterPress: 4, aggro: 0.1, line: 2 } },
    pressDown: { ax: 'prs', s: -1, cap: 2, name: 'Press lower',        add: { press: -1.5, pressZone: -0.25, counterPress: -4, line: -2 } },
    lineUp:    { ax: 'ln',  s: 1,  cap: 2, name: 'Defensive line up',  add: { line: 7, restGap: -1.5, backFwd: -1 } },
    lineDown:  { ax: 'ln',  s: -1, cap: 2, name: 'Defensive line down', add: { line: -6, backFwd: 3, restGap: 1.5 } },
    wide:      { ax: 'wd',  s: 1,  cap: 2, name: 'Play wider',         add: { width: 0.15, fbHigh: 5, inside: -0.15, cross: 0.25 } },
    narrow:    { ax: 'wd',  s: -1, cap: 2, name: 'Play narrower',      add: { width: -0.12, inside: 0.4, cross: -0.15 } },
    direct:    { ax: 'dr',  s: 1,  cap: 2, name: 'More direct',        add: { vert: 0.3, range: 0.25, shortW: -0.25, targetMan: 1.5 } },
    short:     { ax: 'dr',  s: -1, cap: 2, name: 'Short passing',      add: { shortW: 0.3, vert: -0.25, range: -0.2, eager: 1.5, link: 0.3 } },
    counter:   { ax: 'cn',  s: 1,  cap: 1, name: 'Counter-attack',     add: { counter: 0.5, vert: 0.25, runs: 0.7, line: -2 } },
  };
  P.tacShift = function (team, key, auto) {
    if (!this.tac0) { this.tac0 = this.tac.slice(); this.qn = [{}, {}]; this.qsum = [{}, {}]; }
    let label;
    if (key === 'reset') { this.qn[team] = {}; this.qsum[team] = {}; this.tac[team] = this.tac0[team]; label = 'Back to the starting tactic'; }
    else {
      const Q = QUICK[key]; if (!Q) return false;
      const n = this.qn[team][Q.ax] || 0, nn = n + Q.s; if (Math.abs(nn) > Q.cap) return false;
      this.qn[team][Q.ax] = nn; const sum = this.qsum[team];
      Object.keys(Q.add).forEach(k => { sum[k] = (sum[k] || 0) + Q.add[k]; });
      this.tac[team] = applyCoach(this.tac0[team], { add: sum }); label = Q.name;
    }
    if (!auto && this.rec && this.rec.mode === 'rec') this.rec.tcl.push([this.tk, team, key]);
    if (!this.headless) { this.ticker = (auto ? 'COACH: ' : 'TACTIC: ') + label.toUpperCase(); this.tickerT = 3; }
    return label;
  };
  /** Playback: the recorded manual changes, applied just before the tick they were made in. */
  P.tclApply = function () { const R = this.rec, A = R.tcl || []; while (R.ti < A.length && A[R.ti][0] < this.tk) { const e = A[R.ti++]; this.tacShift(e[1], e[2], true); } };
  /** The coach reads the match every 3 seconds (never twice within 20 s) from the score, the clock, the shots and the ball, and moves the tactic one step: chase a goal late, protect a lead, drop deeper when outshot, go wide when it has the ball but no chances. */
  P.autoStep = function () {
    const A = this.cfg.autoCoach; if (!this.autoLog) this.autoLog = [];
    for (let t = 0; t < 2; t++) {
      if (!A[t]) continue;
      const last = this.autoLog.filter(x => x.team === t).slice(-1)[0]; if (last && this.tk - last.tk < 1200) continue;
      if (!this.tac0) this.tacShift(t, '__init', true);
      const n = (this.qn && this.qn[t]) || {}, my = this.score[t], op = this.score[1 - t], d = my - op, frac = this.t / (2 * this.halfSeconds), R = this.rs[t], O = this.rs[1 - t];
      const tot = this.stats.possession[0] + this.stats.possession[1] || 1, poss = this.stats.possession[t] / tot;
      let key = null, why = '';
      if (d < 0 && frac >= 0.55 && (n.att || 0) < (d <= -2 ? 2 : 1)) { key = 'attack'; why = 'we are behind, we need a goal'; }
      else if (d < 0 && frac >= 0.8 && (n.dr || 0) < 1) { key = 'direct'; why = 'running out of time, go direct'; }
      else if (d > 0 && frac >= 0.7 && (n.att || 0) > (d >= 2 ? -2 : -1)) { key = 'defend'; why = 'protect the lead'; }
      else if (d >= 0 && frac > 0.2 && O.shot - R.shot >= 4 && (n.ln || 0) > -1) { key = 'lineDown'; why = 'we are being outshot, sit deeper'; }
      else if (d <= 0 && frac > 0.3 && poss > 0.58 && R.shot < 3 && (n.wd || 0) < 1) { key = 'wide'; why = 'plenty of the ball but no chances, stretch them'; }
      else if (d === 0 && frac > 0.85 && (n.att || 0) < 1) { key = 'attack'; why = 'level late on, go for the win'; }
      else if (d === 0 && frac < 0.55 && last && (last.key === 'attack' || last.key === 'direct' || last.key === 'defend') && ((n.att || 0) !== 0 || (n.dr || 0) > 0)) { key = 'reset'; why = 'back to the plan'; }
      if (key && key !== '__init') { const lab = this.tacShift(t, key, true); if (lab) this.autoLog.push({ tk: this.tk, team: t, key, label: lab, why, min: this.minute(), sc: this.score.join('-') }); }
    }
  };

  /** Highlight reel: `clips` = [{a, b, k}] ticks in order. Between clips the match is simulated without drawing; inside a clip it plays at normal speed, slowed around the key moment k. */
  P.reelStart = function (clips, cb) { this.reel = { clips, i: 0, mode: 'ff', acc: 0, cb: cb || {} }; this._reelNew = true; };
  P.reelFrame = function (dt) {
    const R = this.reel; if (!R || R.done) return;
    if (R.i < R.clips.length && R.clips[R.i].b <= this.tk) R.i++;                                                       // overtaken (overlap): skip it
    const cl = R.clips[R.i];
    if (!cl || this.over) { R.done = true; if (R.cb.done) R.cb.done(); return; }
    if (R.mode === 'ff') {
      if (this._reelNew) { this._reelNew = false; if (R.cb.cue) R.cb.cue(R.i, cl); }
      const t0 = performance.now(); while (this.tk < cl.a && !this.over && performance.now() - t0 < 14) this.update(1 / 60);
      if (this.tk >= cl.a || this.over) { R.mode = 'play'; R.acc = 0; if (R.cb.start) R.cb.start(R.i, cl); }
      return;
    }
    const near = Math.abs(this.tk - cl.k) < 30;
    R.acc = Math.min(R.acc + dt * (near ? 0.5 : 1), 4 / 60);
    while (R.acc >= 1 / 60 && this.tk < cl.b && !this.over) { this.update(1 / 60); R.acc -= 1 / 60; }
    if (this.tk >= cl.b || this.over) { R.i++; R.mode = 'ff'; this._reelNew = true; if (R.cb.end) R.cb.end(R.i - 1); }
  };
  P.reelSkip = function () { const R = this.reel; if (!R || R.done) return; R.i++; R.mode = 'ff'; this._reelNew = true; };

  /* ============================ RUNTIME LOOP ============================= */
  // keyboard layouts: one human uses every key; two humans share the keyboard (P1 left side, P2 right side)
  const KEYS = {
    all: { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyZ: 'pass', KeyJ: 'pass', KeyX: 'shoot', KeyK: 'shoot', KeyC: 'through', KeyL: 'through', KeyV: 'lob', KeyI: 'lob', KeyQ: 'sig', KeyE: 'step', KeyR: 'feint', Space: 'auto' },
    p1: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ShiftLeft: 'sprint', KeyF: 'pass', KeyG: 'shoot', KeyH: 'through', KeyT: 'lob', KeyQ: 'sig', KeyE: 'step', KeyR: 'feint', KeyY: 'sig' },
    p2: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ShiftRight: 'sprint', KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'lob',
      Comma: 'pass', Period: 'shoot', Slash: 'through', Semicolon: 'lob', Numpad0: 'sprint', Numpad1: 'pass', Numpad2: 'shoot', Numpad3: 'through', Numpad4: 'lob', Digit7: 'sig', Digit8: 'step', Digit9: 'feint', Digit0: 'sig' },
  };
  KEYS.none = {};                                                  // an online opponent's controller: its input arrives over the network, never the keyboard
  const SKILL_KEYS = { roll: 1, step: 1, feint: 1, knock: 1, sig: 1, auto: 1 };
  const MOVE = { up: 1, down: 1, left: 1, right: 1, sprint: 1 };
  // v450 (JODIO): Team Connection combos. k0-k3 = W A S D (or the arrows), k4-k9 = the phone buttons A-F. One drawn number 0-11 gives both: number % 4 on a keyboard, number % 6 on a phone
  const LK_KEY = { k0: 0, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8, k9: 9 }, LK_MOVE = { up: 'k0', left: 'k1', down: 'k2', right: 'k3' };

  /**
   * A pass / shoot / through / lob button going down or up for one controller. On the ball every button charges a
   * power bar while held and fires on release; off the ball they act at once (tackle, slide, switch, team-mate press).
   */
  P.action = function (c, a, down) {
    if (this.rec && this.rec.mode === 'rec' && NET_ACT_ID[a] != null && !c._by) this.rec.q.push([c.team, NET_ACT_ID[a] * 2 + (down ? 1 : 0)]);      // v108: every button goes in the match recording
    if (a === 'lkt') { if (down) this.lkTap(c); return; } if (a === 'maim') { c.mAim = 1; c.mAt = this.t; return; } if (a === 'shoot' && down && !c._by && this.t - (c.mAt == null ? -9 : c.mAt) > 0.05) c.mAim = 0; /* v477: this shot is aimed with the mouse */
    if (this.hx >= 34 && !c._by && this.trig(c, a, down)) return; /* v475: one button or a double tap starts a moment or a connection */
    if (down && this.hx >= 30 && this.hx < 34 && (a === 'pass' || a === 'shoot') && this.two(c, a === 'shoot' ? 1 : 0)) return;      // v470: the two buttons of a combination
    if (a === 'shoot' && down && this.hx >= 29 && this.smPress(c)) return;      // v469: the timed SHOOT of a moment
    if (a === 'mom') { if (!down) return; const o = this.smO && this.smO[c.team]; if (o && o.seq && this.hx < 30 && this.smLive(o)) { if (!o.acc) { o.acc = 1; o.until = Math.max(o.until, this.t + 2.6); } return; } if (o && this.smLive(o)) { this.smGo(o.p, o.m); return; } a = 'step'; }      // v454: the button of a Special Moment (nothing on offer any more: a stepover)
    if (LK_KEY[a] != null) { if (down) this.lkKey(c.team, LK_KEY[a]); return; }      // v450: a button of a Team Connection combo
    if (down && this.lkC && this.lkC[c.team]) { if (a !== 'shoot') return; this.lkC[c.team] = null; this.lkNext[c.team] = this.t + 5; }      // during the combo only SHOOT breaks in: he shoots instead
    if (this.phase === 'replay') { if (down && !this.net) this._rpT = 1e9; return; }
    if (this.phase === 'goal' && down && !this.net && !this.training && this._gT != null && this._gT - this.phaseT > 0.7) { this.phaseT = Math.min(this.phaseT, 0.01); return; }   // v335 (JODIO): any button skips the goal celebration                 // any button skips the replay (not online)
    if (a === 'gkr' && !(this.hx >= 44 && this.phase === 'play' && !this.sp)) return; if (this.hx >= 44 && a !== 'gkr' && (a === 'sig' || a === 'auto') && this.phase === 'play' && !this.sp && !(this.ball.owner && this.ball.owner.team === c.team)) return;      // v490 (JODIO): the keeper comes out on E twice (phone: KEEPER), not on Q or SPACE any more
    if ((a === 'sig' || a === 'auto' || a === 'gkr') && this.hx >= 26 && this.phase === 'play' && !this.sp && !(this.ball.owner && this.ball.owner.team === c.team)) { if (down) { this.gkR[c.team] = this.t + 2.5; if (!this.headless) { const g = this.players.find(q => q.isGK && q.team === c.team); if (g) this.fx({ type: 'text', x: g.x, y: g.y - 3, text: 'KEEPER OUT!', color: '#5fe39a', life: 1 }); } } return; }      // v463: without the ball this button sends your keeper out
    if (SKILL_KEYS[a]) { if (down) c.queued = a; return; }   // skill moves are single taps
    if (a === 'lob') c.pressHeld = down;
    const onBall = this.ball.owner && this.ball.owner === c.controlled;
    if (c.strike) { if (down && a === 'shoot' && c.strike.press == null) c.strike.press = c.strike.t; return; }   // the timing press
    if (down && a === 'shoot' && c.grace > 0) return;
    const spm = onBall && this.spMode(c.controlled, c);
    if (spm && !spm.lng && (a === 'pass' || a === 'through')) {                                 // v187: Z = knuckleball on / off, C = curl inward / outward
      if (down) { if (spm.pen) { if (a === 'through') c.spCurve = (c.spCurve || 1) > 0 ? -1 : 1; } else if (a === 'pass') c.spKnuckle = !c.spKnuckle; else { c.spCurve = (c.spCurve || 1) > 0 ? -1 : 1; c.spKnuckle = false; } }
      return;
    }
    if (spm && (spm.corner || spm.lng) && a === 'shoot') {                                        // X delivers the corner: a lofted ball to the man nearest the aim
      if (down) { c.hold = 'lob'; c.charge = 0; } else if (c.hold === 'lob') { c.hold = null; c.power = Math.max(spm.lng ? 0.25 : 0.55, c.charge); c.queued = 'lob'; }
      return;
    }
    if (down && onBall && c.hold === 'shoot' && (a === 'lob' || a === 'through')) { c.mod = c.mod || {}; c.mod[a] = true; return; }
    if (!down && (a === 'lob' || a === 'through') && c.hold === 'shoot') return;
    if (down && onBall) { c.hold = a; c.charge = 0; if (a === 'shoot' && !spm) { c.aim = 0; c.wd = 0; c.aimSet = null; c.hfx = null; c.hfy = null; c.hsp = null; c.side = 0; c.sideT = 0; } return; }
    if (!down) { if (c.hold === a) { if (a === 'shoot') c.aimSet = c.aim; c.hold = null; c.power = c.charge; c.queued = a; } return; }
    if (a !== 'lob') c.queued = a;
  };

  /** Gamepads (standard mapping): pad 1 → first human, pad 2 → second. Stick / d-pad move, A pass, B shoot, X through, Y lob, bumpers / triggers sprint. */
  P.pollPads = function () {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let pads; try { pads = Array.from(navigator.getGamepads()).filter(Boolean); } catch (e) { return; }
    if (this.net) {                                                                                  // online: the first pad drives my own player
      const g = pads[0], n = this.net; if (!g) { n.pad = null; return; }
      const B = k => !!(g.buttons[k] && g.buttons[k].pressed);
      let x = Math.abs(g.axes[0] || 0) > 0.3 ? g.axes[0] : 0, y = Math.abs(g.axes[1] || 0) > 0.3 ? g.axes[1] : 0;
      if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) y = -1; if (B(13)) y = 1;
      const now = { pass: B(0), shoot: B(1), through: B(2), lob: B(3), k0: B(12), k1: B(14), k2: B(13), k3: B(15), mom: B(11) || B(10) }, prev = n.padPrev || {};
      for (const a in now) if (now[a] !== !!prev[a] && (LK_KEY[a] == null || now[a] && this.hx < 30 && (this.lkMine(this.ctls[n.me]) || this.smCombo(this.ctls[n.me])))) { if (LK_KEY[a] != null) this._lkArrow = true; if (a === 'mom' && this.hx >= 38) { if (now[a]) this.twice(this.ctls[n.me], () => { this.netIn('mom', true); this.netIn('mom', false); }, () => {}); } else this.netIn(a, now[a]); }
      n.padPrev = now; n.pad = { x, y, sprint: B(4) || B(5) || B(6) || B(7) };
      return;
    }
    this.ctls.filter(Boolean).sort((a, b) => a.idx - b.idx).forEach((c, i) => {
      const g = pads[i]; if (!g) { c.pad = null; return; }
      const B = k => !!(g.buttons[k] && g.buttons[k].pressed);
      let x = Math.abs(g.axes[0] || 0) > 0.3 ? g.axes[0] : 0, y = Math.abs(g.axes[1] || 0) > 0.3 ? g.axes[1] : 0;
      if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) y = -1; if (B(13)) y = 1;
      const now = { pass: B(0), shoot: B(1), through: B(2), lob: B(3), k0: B(12), k1: B(14), k2: B(13), k3: B(15), mom: B(11) || B(10) }, prev = c.padPrev || {};
      for (const a in now) if (now[a] !== !!prev[a] && (LK_KEY[a] == null || now[a] && this.hx < 30 && (this.lkMine(c) || this.smCombo(c)))) { if (LK_KEY[a] != null) this._lkArrow = true; if (a === 'mom' && this.hx >= 38) { if (now[a]) this.twice(c, () => { this.action(c, 'mom', true); this.action(c, 'mom', false); }, () => {}); } else this.action(c, a, now[a]); }
      c.padPrev = now; c.pad = { x, y, sprint: B(4) || B(5) || B(6) || B(7) };
    });
  };

  /* ============================ ONLINE (lockstep) ============================ */
  // Both machines build the same match (same seed, same two squads) and run the same fixed 60 Hz simulation. Only controller inputs travel:
  // what I press at tick n is played at tick n + D on both machines, so the two simulations never differ. The sim waits (and says so) when
  // the other side's inputs for the tick haven't arrived yet. Every second both sides compare a hash of the state to spot a desync.
  const LOB_V = 46;      // v435: metres a second the landing spot of a long ball moves
  const NET_ACTS = ['pass', 'shoot', 'through', 'lob', 'roll', 'step', 'feint', 'knock', 'sig', 'k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'mom', 'auto', 'maim', 'lkt', 'gkr'], NET_ACT_ID = {}; NET_ACTS.forEach((a, i) => { NET_ACT_ID[a] = i; });
  /** net = { me: 0|1, send(msg) }. D = input delay in ticks (8 = 133 ms). */
  P.netSetup = function (net) {
    const n = this.net = Object.assign({ D: 8, tick: 0, frames: [{}, {}], acts: [], cur: { up: 0, down: 0, left: 0, right: 0, sprint: 0 }, pad: null, rx: [-1, -1], peerAck: -1,
      hashes: {}, theirHash: {}, desync: false, stall: 0, lastRx: performance.now(), sentAt: 0,
      fill: 0, ahead: 0, low: 99, lowT: 0, theirLow: null, okT: 0, fix: null, snaps: {}, fixes: 0 }, net);   // v416: fill = my last scheduled tick, ahead = ticks I run in front of the other side, low = the thinnest their inputs' buffer got lately
    if (this.tempo > 1) n.D = Math.round(n.D * this.tempo);      // v431: faster ticks, the same delay in milliseconds
    this.ctls.forEach((c, i) => { if (c) c.keys = i === n.me ? 'all' : 'none'; });
    for (let k = 0; k < n.D; k++) { n.frames[0][k] = 0; n.frames[1][k] = 0; }
    n.rx = [n.D - 1, n.D - 1]; this.human = n.me;      // v431: on the joining player's screen "my player" is his own, not the host's (phone buttons, name plates)
    n.fill = n.D - 1; this.speed = 1; this.paused = false;
  };
  P.netIn = function (a, down) {
    const n = this.net; if (!n) return;
    if (MOVE[a]) n.cur[a] = down ? 1 : 0; else if (NET_ACT_ID[a] != null && n.acts.length < 24) n.acts.push(NET_ACT_ID[a] * 2 + (down ? 1 : 0));
  };
  P.netCapture = function () {
    const n = this.net; let c = n.cur, pd = n.pad || n.touch;
    const td = this.stickDir(this.ctls[n.me]); if (td) { const u = c.up, d = c.down, l = c.left, r = c.right; c = { up: td > 0 ? l : r, down: td > 0 ? r : l, left: td > 0 ? d : u, right: td > 0 ? u : d, sprint: c.sprint }; if (pd) pd = { x: -pd.y * td, y: pd.x * td, sprint: pd.sprint }; }
    { const q = this.ctls[n.me], mp = q && q.mouseP ? this.mousePad(q) : null; if (mp) { pd = mp; c = { up: 0, down: 0, left: 0, right: 0, sprint: c.sprint }; } }
    let m = (c.up ? 1 : 0) | (c.down ? 2 : 0) | (c.left ? 4 : 0) | (c.right ? 8 : 0) | (c.sprint ? 16 : 0), px = 0, py = 0;
    if (pd && (pd.x || pd.y)) { px = Math.round(clamp(pd.x, -1, 1) * 100); py = Math.round(clamp(pd.y, -1, 1) * 100); }
    { const mc = this.ctls[n.me]; if (mc && mc.mouseAim && mc.hold === 'shoot' && this.assist === 'manual' && mc.controlled && this.ball.owner === mc.controlled) { px = Math.round(100 * this.mouseAxis(mc.controlled, mc, 1.6)); py = 0; m &= ~(1 | 2 | 4 | 8); } }
    if (pd && pd.sprint) m |= 32;
    const a = n.acts; n.acts = [];
    return (m === 0 && !px && !py && !a.length) ? 0 : [m, px, py, a];
  };
  P.netApply = function (c, f) {
    if (!c) return;
    const I = c.input, m = f ? f[0] | 0 : 0, px = f ? f[1] | 0 : 0, py = f ? f[2] | 0 : 0;
    I.up = !!(m & 1); I.down = !!(m & 2); I.left = !!(m & 4); I.right = !!(m & 8); I.sprint = !!(m & 16);
    c.pad = (px || py || (m & 32)) ? { x: px / 100, y: py / 100, sprint: !!(m & 32) } : null;
    if (f && f[3]) f[3].forEach(e => { const a = NET_ACTS[(e | 0) >> 1]; if (a) this.action(c, a, !!(e & 1)); });
  };
  P.netHash = function () {
    let h = 2166136261 >>> 0; const mix = v => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) >>> 0; };
    this.players.forEach(p => { mix(p.x); mix(p.y); }); const b = this.ball; mix(b.x); mix(b.y); mix(b.z); mix(this.score[0] * 7 + this.score[1]); mix(this.t);
    return h;
  };
  /** One simulation tick, or false when the opponent's input for it hasn't arrived. */
  P.netStep = function (step) {
    const n = this.net, peer = 1 - n.me;
    if (n.fix && n.tick === n.fix.at && !this.netFix()) { n.stall += step; if (n.stall > 5) { n.fixedAt = n.fix.at; n.fix = null; } return false; }                  // both sides stop on the same tick until the host's picture of the match has arrived
    if (n.frames[0][n.tick] === undefined || n.frames[1][n.tick] === undefined) { n.stall += step; n.low = Math.min(n.low, -1); return false; }
    n.stall = 0; n.low = Math.min(n.low, n.rx[peer] - n.tick);
    while (n.fill < n.tick + n.D) n.frames[n.me][++n.fill] = this.netCapture();                       // a bigger delay schedules an extra tick, a smaller one skips a turn: the other side just plays what was scheduled
    this.ctls.forEach((c, i) => this.netApply(c, n.frames[i][n.tick]));
    this.update(step);
    n.tick++;
    if (n.tick % 60 === 0) {
      const h = this.netHash(); n.hashes[n.tick] = h; this.netCheck(n.tick);
      delete n.hashes[n.tick - 600]; delete n.theirHash[n.tick - 600];
    }
    for (let i = 0; i < 2; i++) { const old = n.tick - 2; if (i !== n.me && n.frames[i][old] !== undefined) delete n.frames[i][old]; }
    return true;
  };
  /** Two different matches (should not happen since v416): both sides agree on a tick a moment ahead, and there the host's players, ball, score and clock replace the guest's. */
  P.netCheck = function (k) {
    const n = this.net; if (n.hashes[k] == null || n.theirHash[k] == null || n.hashes[k] === n.theirHash[k]) return;
    if (n.fix || k <= (n.fixedAt || 0)) return; n.desync = true; n.fix = { at: k + 240 };
  };
  P.netFix = function () {
    const n = this.net, at = n.fix.at; let st = n.snaps[at];
    if (n.me === 0) { if (!st) { st = n.snaps[at] = this.netState(); n.snapAt = at; } } else if (!st) return false;
    this.netLoad(st, at); n.fix = null; n.fixedAt = at; n.desync = false; n.fixes++; if (n.me === 1) n.snaps = {}; return true;
  };
  const plain = o => { const q = {}; for (const k in o) { const v = o[k]; if (k[0] === '_') continue; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' || v === null) q[k] = v; } return q; };
  P.netState = function () {
    const idx = q => q ? this.players.indexOf(q) : -1, b = this.ball;
    return { p: this.players.map(q => { const o = plain(q); return { o, c: plain(q.cool || {}) }; }), b: plain(b), w: idx(b.owner), l: idx(b.last), ph: this.phase, pt: this.phaseT, t: this.t, sc: this.score.slice(), h: this.half, c: this.ctls.map(c => c ? idx(c.controlled) : -1) };
  };
  P.netLoad = function (st, at) {
    const own = q => q >= 0 ? this.players[q] : null, set = (o, v) => { for (const k in v) if (k !== '__proto__' && (typeof o[k] === typeof v[k] || o[k] == null)) o[k] = v[k]; };
    st.p.forEach((q, i) => { const p = this.players[i]; if (!p) return; for (const k in p) if (k[0] === '_' && !/^_(mo|look|sty|wol)$/.test(k)) delete p[k]; p.skill = null; set(p, q.o); for (const k in p.cool) p.cool[k] = 0; set(p.cool, q.c); });
    const b = this.ball; for (const k in b) if (k[0] === '_') delete b[k]; set(b, st.b); b.owner = own(st.w); b.last = own(st.l); this.lkC = [null, null]; this.smO = [null, null]; this.smR = [null, null]; this.phase = st.ph; this.phaseT = st.pt; this.t = st.t; this.score[0] = st.sc[0]; this.score[1] = st.sc[1]; if (st.h != null) this.half = st.h;
    this.ctls.forEach((c, i) => { if (c) { c.spAim = 0; c.spH = null; c.spKnuckle = false; c.spCurve = 1; c.controlled = own(st.c[i]); c.hold = null; c.strike = null; c.charge = 0; } }); this.rng = RUT.DB.rng((at * 7919 + 17) >>> 0);
  };
  /** Runs an online match for dt seconds: paced so both sides stay on the same moment, caught up smoothly, and drawn between ticks. Returns how far into the next tick we are (0..1). */
  P.netRun = function (dt) {
    const n = this.net, step = 1 / 60; n.acc = (n.acc || 0);
    const buf = n.rx[1 - n.me] - n.tick;                                                            // their inputs that are already here, in ticks
    // pace: whoever is in front eases off, whoever is behind picks up, never by more than 6%, which nobody can see. A long hiccup is caught up at up to 2x.
    let rate = 1 - clamp(n.ahead * 0.012, -0.06, 0.06); if (n.ahead < -10) rate = Math.min(2, 1 + (-n.ahead - 6) * 0.05); else if (buf <= 0) rate *= 0.9; n.rate = rate;
    n.acc = Math.min(n.acc + dt * rate * this.tempo, step * 20); let did = 0;
    while (n.acc >= step && did < 20 && !this.over) { if (n.acc < step * 2 || did === 19) this.lerpSave(); if (!this.netStep(step)) { n.acc = Math.min(n.acc, step * 1.5); break; } n.acc -= step; did++; }
    // the input delay follows the link: thin buffer on their side = schedule a little earlier; comfortably full for a while = give the time back
    n.lowT += dt; if (n.lowT > 1) { n.lowT = 0; n.myLow = n.low; n.low = 99; if (n.theirLow != null) { if (n.theirLow < 1 && n.D < (n.maxD || 30)) { n.D += n.theirLow < 0 ? 2 : 1; n.okT = 0; } else if (n.theirLow > 3) { if (++n.okT >= 4 && n.D > (n.minD || 3)) { n.D--; n.okT = 2; } } else n.okT = 0; n.theirLow = null; } }
    return n.stall > 0 ? 1 : clamp(n.acc / step, 0, 1);
  };
  /** Send my newest inputs plus every one they have not confirmed yet, so a lost message costs nothing. */
  P.netPump = function (now) {
    const n = this.net, gap = typeof n.pumpMs === 'function' ? n.pumpMs() : n.pumpMs || 40; if (now - n.sentAt < gap - 2) return; n.sentAt = now;
    const peer = 1 - n.me, from = n.peerAck + 1, f = [];
    for (let k = from; k <= n.fill && f.length < 90; k++) { const x = n.frames[n.me][k]; f.push(x === undefined ? 0 : x); }
    for (const k in n.frames[n.me]) if (+k < Math.min(n.peerAck, n.tick) - 2) delete n.frames[n.me][k];
    const hk = n.tick - (n.tick % 60), msg = { s: from, f, a: n.rx[peer], t: n.tick }; if (n.myLow != null) msg.m = n.myLow;
    if (hk > 0 && n.hashes[hk] != null) msg.h = [hk, n.hashes[hk]];
    if (n.me === 0 && n.snapAt && n.tick - n.snapAt < 240 && n.sendState && now - (n.snapSent || 0) > 500) { n.snapSent = now; n.sendState(n.snapAt, n.snaps[n.snapAt]); }
    n.send(msg);
  };
  /** Input from the other player (a message from netPump on their side). */
  P.netRecv = function (msg) {
    const n = this.net; if (!n || !msg || typeof msg !== 'object') return;
    const peer = 1 - n.me; n.lastRx = performance.now();
    if (Array.isArray(msg.f) && Number.isInteger(msg.s) && msg.s >= 0 && msg.s < 1e7 && msg.f.length <= 200) {
      msg.f.forEach((f, i) => {
        const k = msg.s + i; if (n.frames[peer][k] !== undefined || k < n.tick - 1) return;
        n.frames[peer][k] = Array.isArray(f) ? [f[0] | 0, f[1] | 0, f[2] | 0, Array.isArray(f[3]) ? f[3].slice(0, 24).map(e => e | 0) : []] : 0;
      });
      while (n.frames[peer][n.rx[peer] + 1] !== undefined) n.rx[peer]++;
    }
    if (Number.isInteger(msg.a) && msg.a <= n.fill) n.peerAck = Math.max(n.peerAck, msg.a);
    if (Number.isInteger(msg.m)) n.theirLow = n.theirLow == null ? msg.m : Math.min(n.theirLow, msg.m);
    if (Number.isInteger(msg.t) && msg.t >= (n.peerTick || 0) && msg.t < n.tick + 6000) { n.peerTick = msg.t; const lag = clamp((n.rtt ? n.rtt() : 60) || 60, 0, 1500) / 2 / 16.667 * this.tempo, a = n.tick - (msg.t + lag); n.ahead += (clamp(a, -60, 60) - n.ahead) * (Math.abs(a - n.ahead) > 20 ? 0.5 : 0.12); }
    if (msg.S && n.me === 1 && Number.isInteger(msg.S.at) && msg.S.st && Array.isArray(msg.S.st.p)) n.snaps[msg.S.at] = msg.S.st;
    if (Array.isArray(msg.h) && msg.h.length === 2) { n.theirHash[msg.h[0]] = msg.h[1]; this.netCheck(msg.h[0]); }
  };

  /** v451 (JODIO): your own power shot, long shot or curler plays slower while the leg comes through and just after. Never online: both sides must keep the same clock. The match itself is not changed by it. */
  P.bigSlow = function (dt) {
    if (this.hx < 21 || this.speed > 1 || this.training && this.speed < 1) return 1; const c = this.ctls.find(q => q && q.strike && q.strike.big); if (c) this._bs = 0.16; else if (this._bs > 0) this._bs -= dt; const k = this._bs > 0 ? 0.55 : 1; this._bsk = (this._bsk == null ? 1 : this._bsk) + (k - (this._bsk == null ? 1 : this._bsk)) * (1 - Math.exp(-dt / 0.05)); return this._bsk;
  };
  /** Attach to a canvas and run with requestAnimationFrame (fixed 60 Hz steps). */
  P.start = function (canvas) {
    this.canvas = canvas; this._q = 1;
    this.setGfx('3d'); // Full 3D is the match default, including touch devices.
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });   // GPU-composited canvas, low-latency presentation
    const step = 1 / 60;
    let acc = 0, last = performance.now(), lerpK = 1;
    this.onKeyDown = e => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;   // typing in the testing-ground panel is not play
      let used = false;
      this.ctls.forEach(c => {
        let a = c && KEYS[c.keys][e.code]; if (!a) return; if (a === 'step' && this.hx >= 44 && this.phase === 'play' && !this.sp && !(this.ball.owner && this.ball.owner.team === c.team)) { used = true; if (e.repeat || this.paused) return; const n9 = performance.now(); if (c._e2 && n9 - c._e2 < 450) { c._e2 = 0; if (this.net) { this.netIn('gkr', true); this.netIn('gkr', false); } else { this.action(c, 'gkr', true); this.action(c, 'gkr', false); } } else c._e2 = n9; return; } /* v490 (JODIO): E twice = the keeper rushes out */ if (a === 'step' && !e.repeat && this.smMine(c) && this.hx < 29) a = 'mom'; else if (this.hx >= 39 && c.keys === 'all' && a === 'auto') { used = true; if (e.repeat || this.paused) return; const go = z => { if (this.net) { this.netIn(z, true); this.netIn(z, false); } else { this.action(c, z, true); this.action(c, z, false); } }; this.twice(c, () => go('mom'), () => go('auto')); return; } /* v480 (JODIO): SPACE twice too */ else if (c.keys === 'all' && (a === 'sig' || a === 'step') && RUT.Keys && RUT.Keys.move) { const q9 = a === 'sig'; a = RUT.Keys.move(a); if (q9 && this.hx >= 38) { used = true; if (e.repeat || this.paused) return; const go = z => { if (this.net) { this.netIn(z, true); this.netIn(z, false); } else { this.action(c, z, true); this.action(c, z, false); } }; this.twice(c, () => go('mom'), () => go(a)); return; } } /* v479 (JODIO): Q twice = a moment */
        used = true; if (this.hx < 30 && LK_MOVE[a] && !e.repeat && (this.lkMine(c) || this.smCombo(c))) { this._lkArrow = /^Arrow/.test(e.code); if (this.net) this.netIn(LK_MOVE[a], true); else this.action(c, LK_MOVE[a], true); }
        if (this.net) { if (MOVE[a] || !e.repeat) this.netIn(a, true); return; }
        if (MOVE[a]) c.input[a] = true; else if (!e.repeat) this.action(c, a, true);
      });
      if (used) e.preventDefault();
      if (this.training && !e.repeat) {
        if (e.code === 'KeyB') this.trainBall(); else if (e.code === 'KeyN') this.trainReset();
        else if (e.code === 'KeyF') this.trainFeed('cross'); else if (e.code === 'KeyG') this.trainFeed('ground');
        else if (e.code === 'Digit7') this.trainSet('fk', this.fkSpot || null); else if (e.code === 'Digit8') this.trainSet('pen'); else if (e.code === 'Digit9' && this.cornerCfg) this.trainCorner(this.cornerCfg());
      }
      if ((e.code === 'KeyP' || e.code === 'Escape') && !this.net) this.paused = !this.paused;   // an online match can't be paused
      if (e.code === 'KeyL' && !e.repeat) this.tagMode = (this.tagMode + 1) % 3;
      if (e.code === 'KeyM') { this.nextCamera(); if (this.onCamera) this.onCamera(this.camMode); }
    };
    this.onKeyUp = e => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      this.ctls.forEach(c => {
        let a = c && KEYS[c.keys][e.code]; if (!a) return; if (c.keys === 'all' && (a === 'sig' || a === 'step') && RUT.Keys && RUT.Keys.move) a = RUT.Keys.move(a);
        if (this.net) { this.netIn(a, false); return; }
        if (MOVE[a]) c.input[a] = false; else this.action(c, a, false);
      });
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    const frame = now => {
      if (this.stopped) return;
      const dt = Math.min(0.25, (now - last) / 1000); last = now;      // v465 (JODIO): the match runs at the same speed on every computer. With few pictures a second it used to go into slow motion
      if (!this.rec || this.rec.mode !== 'play') this.pollPads();
      if (this.net) {
        lerpK = this.netRun(dt); this.netPump(now);
      } else if (this.reel) { if (!this.paused) this.reelFrame(dt);
      } else if (!this.paused) {
        acc += dt * this.speed * this.tempo * (this.hx >= 31 ? this.cineSlow(dt) : this.lkC && (this.lkC[0] || this.lkC[1]) || this.smSlow() ? 0.5 : 1) * this.bigSlow(dt);      // v450: half speed while you type a combo; v451: the big strikes slow down for a moment
        acc = Math.min(acc, step * Math.max(20, 20 * this.speed));              // a slow frame never snowballs into a burst of catch-up steps: the game just runs a touch slower
        while (acc >= step) { if (acc < step * 2) this.lerpSave(); this.update(step); acc -= step; }
        lerpK = clamp(acc / step, 0, 1);
      }
      // v105: the simulation runs at 60 Hz, so drawing more often than 60 times a second on a 90 / 120 / 144 Hz screen only repeats the same picture:
      // draw at most ~60 fps (a 120 Hz screen draws every 2nd frame, 144 Hz about every 2.4th). Half the drawing work there, same look.
      if (this.reel && this.reel.mode === 'ff') { this.raf = requestAnimationFrame(frame); return; }                   // v108: cueing the next highlight: simulate without drawing
      const FT = window.RUT_LITE && this._lite30 ? 33.333 : 16.667;   // v293 (JODIO): Lite aims for 60 fps and only drops to 30 when frames stay slower than ~24 ms for a second or two
                                                           // v200 Lite mode draws at 30 fps (the simulation stays 60 Hz)
      this._ra = Math.min((this._ra || 0) + dt * 1000, FT * 3.6);
      if (this._ra < FT - 5.7) { this.raf = requestAnimationFrame(frame); return; }
      this._ra = Math.max(-6, this._ra - FT);
      const dtR = Math.min(0.1, (now - (this._lastR || now - 16.7)) / 1000); this._lastR = now;
      if (this.reel || this.paused || this.phase === 'replay') this.render(ctx); else this.lerpDraw(ctx, lerpK);
      // adaptive resolution: if frames keep taking too long, step the canvas down (1440 -> 1080 -> 720 wide), never below 3/4 of that
      this._ft = (this._ft || 16.7) * 0.9 + dtR * 1000 * 0.1; this._fn = (this._fn || 0) + 1;
      if (this.gfx === 'auto' && this._fn > 40 && this._ft > 22 && this._q > 0.34) { const i0 = Q_STEPS.findIndex(v => v < this._q - 0.001); this._q = Q_STEPS[Math.min(Q_STEPS.length - 1, i0 + (this._ft > 36 ? 1 : 0))]; this._fn = 0; this._ft = 16.7; }
      if (window.RUT_LITE && !this._lite30 && this._fn > 90 && this._ft > 24) this._lite30 = true;
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
    // v96: the match keeps playing when the tab is hidden or another window is in front (browsers freeze requestAnimationFrame there).
    // A worker's clock is not throttled, so it drives the simulation (no drawing) and the frame loop picks up again when the tab is back. Local matches only.
    let bg = null;
    const bgStop = () => { if (bg) { try { bg.terminate(); } catch (e) { /* gone */ } bg = null; } };
    const bgTick = () => {
      if (this.stopped || this.reel || !document.hidden) return;
      const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
      if (this.net) { this.netRun(Math.min(dt, 0.1)); this.netPump(now); return; }                    // v416: online, a hidden tab keeps playing its part, so the other player never waits for it
      if (this.paused) return;
      acc = Math.min(acc + dt * this.speed, step * 40);
      if (this.rec && this.rec.mode === 'rec' && this.rec.brk == null) this.rec.brk = this.tk;                           // v108: the hidden-tab shortcut changes the sim path, so the recording is only exact up to here
      const hl = this.headless; this.headless = true;                                    // no effects or cloth to pile up while nobody watches
      try { for (let n = 0; acc >= step && n < 40; n++) { this.update(step); acc -= step; } } finally { this.headless = hl; }
    };
    this.onVis = () => {
      if (this.stopped || this.reel) return;
      if (document.hidden) {
        last = performance.now();
        if (!bg) { try { bg = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},40)'], { type: 'text/javascript' }))); bg.onmessage = bgTick; } catch (e) { bg = null; this._bgFallback = setInterval(bgTick, 250); } }
      } else { bgStop(); if (this._bgFallback) { clearInterval(this._bgFallback); this._bgFallback = null; } last = performance.now(); }
    };
    document.addEventListener('visibilitychange', this.onVis);
    this._bgStop = bgStop;
  };

  /** v413: the match runs in fixed 1/60 s steps but screens don't refresh in time with them (and matches play at 1.1x), which showed as judder.
   *  The picture is drawn between the last two steps; every value is put back afterwards, so the simulation never sees it. */
  P.lerpSave = function () {
    const q = this._lrP || (this._lrP = new Map()); q.clear();
    for (const p of this.players) q.set(p, [p.x, p.y, p.gait || 0]);
    const b = this.ball; this._lrB = [b.x, b.y, b.z, b.owner];
  };
  P.lerpDraw = function (ctx, k) {
    const q = this._lrP, lb = this._lrB, b = this.ball, keep = [];
    if (!q || !lb || k >= 1) return this.render(ctx);
    for (const p of this.players) {
      const a = q.get(p); if (!a) continue; const dx = p.x - a[0], dy = p.y - a[1]; if (dx * dx + dy * dy > 4) continue;     // a jump (kick-off, substitution) is not smoothed
      keep.push([p, p.x, p.y, p.gait]); p.x = a[0] + dx * k; p.y = a[1] + dy * k;
      if (p.gait != null) { let dg = p.gait - a[2]; dg -= Math.round(dg); p.gait = ((a[2] + dg * k) % 1 + 1) % 1; }
    }
    const bx = b.x, by = b.y, bz = b.z, jump = (bx - lb[0]) ** 2 + (by - lb[1]) ** 2 > 9;
    if (!jump) { b.x = lb[0] + (bx - lb[0]) * k; b.y = lb[1] + (by - lb[1]) * k; b.z = lb[2] + (bz - lb[2]) * k; }
    const x1 = b.x, y1 = b.y, z1 = b.z;
    try { this.render(ctx); } finally { for (const s of keep) { s[0].x = s[1]; s[0].y = s[2]; s[0].gait = s[3]; } if (b.x === x1 && b.y === y1 && b.z === z1) { b.x = bx; b.y = by; b.z = bz; } }
  };

  P.stop = function () {
    this.stopped = true; cancelAnimationFrame(this.raf); if (RUT.MatchFX) RUT.MatchFX.end();
    if (this.onVis) document.removeEventListener('visibilitychange', this.onVis);
    if (this._bgStop) this._bgStop(); if (this._bgFallback) clearInterval(this._bgFallback);
    if (this._u3) { try { this._u3.dispose(); } catch (e) { /* gone */ } this._u3 = null; }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  };

  /** On-screen analog stick (touch): x, y in -1..1, sprint. Kept apart from gamepads so the two never overwrite each other. */
  P.setStick = function (x, y, sprint, who) {
    const t = (x || y || sprint) ? { x, y, sprint: !!sprint } : null;
    if (this.net) { this.net.touch = t; return; }
    const c = this.ctls[who != null ? who : this.human]; if (c) c.touch = t;
  };

  /** Virtual-button API for touch/on-screen controls (who: team index of the human, default the first). */
  P.press = function (action, down, who) {
    if (this.net) { this.netIn(action, down); return; }
    const c = this.ctls[who != null ? who : this.human]; if (!c) return;
    if (MOVE[action]) { c.input[action] = down; return; }
    this.action(c, action, down);
  };

  /* ============================== HELPERS ================================ */
  /** Headless full match: AI vs AI, fixed 30 Hz steps, returns the result. */
  function simulate(home, away, opts) {
    opts = opts || {};
    const m = new Match({ home, away, humanTeam: null, halfSeconds: opts.halfSeconds || 90, seed: opts.seed, styles: opts.styles, tacGain: opts.tacGain, pitch: opts.pitch, coach: opts.coach, plays: opts.plays, train: opts.train, hx: opts.hx, n7: opts.n7 !== false });
    m.headless = true;
    const step = 1 / 30;
    let guard = 0;
    while (!m.over && guard++ < 100000) m.update(step);
    if (m.planLog && m.result) m.result.plan = m.planLog;
    return m.result;
  }

  /** Build an AI opponent XI for a difficulty level. */
  const DIFFICULTY = {
    amateur: { name: 'Sunday League XI', lo: 60, hi: 70, pool: 'reserves' },
    semi: { name: 'Semi-Pro United', lo: 68, hi: 76, pool: 'reserves' },
    pro: { name: 'Pro Athletic', lo: 75, hi: 82, pool: 'all' },
    world: { name: 'World Class FC', lo: 83, hi: 87, pool: 'players' },
    legendary: { name: 'Legendary Galácticos', lo: 87, hi: 99, pool: 'players' },
  };
  function buildOpponent(level, seed) {
    const d = typeof level === 'object' && level ? level : DIFFICULTY[level] || DIFFICULTY.pro;
    const r = RUT.DB.rng(seed != null ? seed : (Math.random() * 1e9) | 0);
    const pool = d.specials ? RUT.DB.all.filter(c => c.rating >= d.lo && c.rating <= d.hi && !c.bdorUntradeable) : RUT.DB[d.pool].filter(c => !c.promo && c.rating >= d.lo && c.rating <= d.hi);   // v226: specials = promo cards too (Champions)
    const used = new Set(), usedName = new Set();
    const cards = RUT.State.BASE_FORMATION.map(pos => {
      let opts = pool.filter(c => c.altPositions.includes(pos) && !used.has(c.id) && !usedName.has(c.name) && (!d.gkLo || pos !== 'GK' || c.rating >= d.gkLo));
      if (!opts.length) opts = RUT.DB.all.filter(c => !c.promo && c.altPositions.includes(pos) && c.rating >= (d.floor || d.lo - 6) && c.rating <= d.hi && !used.has(c.id));
      if (!opts.length) opts = pool.filter(c => !used.has(c.id));
      const c = opts[Math.floor(r() * opts.length)];
      used.add(c.id); usedName.add(c.name); return c;
    });
    return { name: d.name, short: d.name.split(' ')[0], cards };
  }


  /* ---------------------------- v251 GAMETRAITS --------------------------- */
  const gtLv = (p, k) => { if (!p || !p.gt) return 0; for (let i = 0; i < p.gt.length; i++) if (p.gt[i].k === k) return p.gt[i].lv; return 0; };      // 1 normal, 2 plus, 3 gold (v446, Players of the Year)
  const GT98 = 0.98, GTP = lv => (lv > 1 ? 0.993 : GT98);   // v259 (JODIO): a normal Gametrait 98%, a Gametrait+ 99%
  // v254 (JODIO):   // v254 (JODIO): a Gametrait does what it promises 98% of the time
  P.gtPop = function (p, k) { if (this.headless || !p.gt) return; const lv = gtLv(p, k); if (lv && (!p.gtOn || p.gtOn.k !== k || this.t - p.gtOn.t0 > 1.6)) p.gtOn = { k, lv, t0: this.t }; };
  /** v421: a Gametrait is a special moment, not the normal state: each chance is rolled once, and it comes off 15% of the time (25% for a Gametrait+). */
  /** v454 (JODIO): how often a Gametrait comes off when it fires, and how often it fires. Players and Teams of the Year 95%, today's League cards 90%, everybody else 80%. Fires: normal cards one time in four, higher rated ones one time in three, the special ones more. */
  P.gtTier = function (p) { if (p._gtT !== p.card) { p._gtT = p.card; const k = p.card.promo, T = (RUT.TEAM_PROMO || {})[k]; p._gtR = k === 'pfty' || T && !T.league ? [0.95, 0.6] : T ? [0.9, 0.5] : [0.8, p.card.rating >= 87 || k ? 1 / 3 : 0.25]; } return p._gtR; };
  P.gtHit = function (p, lv) { if (this.hx >= 44 && (this.ctls[p.team] || this.usr && this.usr[p.team]) && (lv >= 2 || lv == null && p.gt.some(q => q.lv >= 2))) return true; return this.hx >= 23 ? this.rng() < this.gtTier(p)[0] : this.rng() < GTP(lv); };
  /** v490 (JODIO: "make all Gametraits+ work"): a Gametrait+ of a person's team never rolls dice: when its moment is there, it happens and it comes off. */
  P.gtSure = function (p, k) { return this.hx >= 44 && !!(this.ctls[p.team] || this.usr && this.usr[p.team]) && gtLv(p, k) >= 2; };
  /** Its shots: always on target, 9 of 10 go in. */
  P.gtShot = function (p, type) { const ok = this.rng() < 0.9; if (ok) this.smShot({ p, ok: true, my: 1, k: 'lx', lx: 1, m: { on: 'o', n: '' } }, type, { pow: 0.96 }); else this.shoot(p, 0, 0.95, null, { auto: true, assist: 'full', type, onFrame: true }); this.gtN = this.gtN || { n: 0, ok: 0 }; this.gtN.n++; if (ok) this.gtN.ok++; };
  P.gtRoll = function (p, k) { if (this.gtSure(p, k === 'charge2' ? 'charge' : k)) return true; if (this.hx >= 23) return this.rng() < this.gtTier(p)[1]; if (gtLv(p, k === 'charge2' ? 'charge' : k) === 3) return this.rng() < 0.6; return this.rng() < (gtLv(p, k === 'charge2' ? 'charge' : k) > 1 ? 0.25 : 0.15); };
  /* ------------------------- v454 SPECIAL MOMENTS (JODIO) ------------------------- */
  // js/links.js (at the end) holds what each Player of the Year / Player of the League does. Here: when it fits, the one-in-four roll, the offer to you (E, the DRIBBLE button), and doing it.
  const SM_P = 0.25, SM_OFFER = 2.6;
  const SM_W = { cutf: 6, cutl: 6, outs: 5, fakes: 5, far: 4, knuck: 4, low: 4, near: 3, chip: 5, cross: 4, cutb: 4, crosse: 3, first: 6, head: 6, vol: 6, wall: 2, thru: 2.5, carry: 0.5, hold: 0.5 };      // v469: the moments that end in a goal or a cross come first
  P.smBest = function (N) { let x = this.rng() * N.reduce((a, m) => a + (SM_W[m.k] || 1), 0); for (const m of N) if ((x -= SM_W[m.k] || 1) <= 0) return m; return N[N.length - 1]; };
  P.smOf = function (p) { if (p._smC !== p.card) { const d = p.card.promo ? p.card : RUT.DB && RUT.DB.get && RUT.DB.get(p.card.id); p._smC = p.card; p._smL = RUT.SM && !p.dummy ? RUT.SM.of(p.card) || (d ? RUT.SM.of(d) : null) : null; if (p._smL && Array.isArray(p.card.smx)) { p._smL = p._smL.filter(m => p.card.smx.includes(m.k)); if (!p._smL.length) p._smL = null; } } return p._smL; };      // v471: only what the player switched on
  /** The stick of whoever controls him, as a direction on the pitch (0, 0 = no aim). */
  P.smAim = function (p) {
    const c = this.ctlOf(p) || this.ctls[p.team]; if (!c) return { x: 0, y: 0, l: 0 }; const pad = c.pad || c.touch, I = c.input; let x = (I.right ? 1 : 0) - (I.left ? 1 : 0), y = (I.down ? 1 : 0) - (I.up ? 1 : 0);
    if (pad && (pad.x || pad.y)) { x = pad.x; y = pad.y; } if (c.tdir) { const q = x; x = -y * c.tdir; y = q * c.tdir; } const l = len(x, y); return l > 0.2 ? { x: x / l, y: y / l, l } : { x: 0, y: 0, l: 0 };
  };
  /** Everything about the moment that the fits look at. */
  P.smCtx = function (p) {
    const b = this.ball, d = this.teams[p.team].dir, gx = d > 0 ? PITCH_W : 0, X = { d, gx, gX: (gx - p.x) * d, dg: len(gx - p.x, PH2 - p.y), wide: Math.abs(p.y - PH2), sd: Math.sign(p.y - PH2) || 1, V: len(p.vx, p.vy) }; let o = null, o1 = 99, ahead = 26; X.near = 0;
    for (const q of this.players) if (q.team !== p.team && !q.dummy) { const l = dist(q, p); if (!q.isGK) { if (l < o1) { o1 = l; o = q; } if (l < 9) X.near++; } else X.gk = q; const ax = (q.x - p.x) * d, ay = Math.abs(q.y - p.y); if (ax > 0 && ay < 3 + ax * 0.32) ahead = Math.min(ahead, l); }
    X.o = o; X.o1 = o1; X.ahead = ahead; X.off = this.offsideLine(p.team); X.lane = this.laneBlocked(p, { x: gx, y: PH2 }, true); X.mates = this.players.filter(q => q.team === p.team && q !== p && !q.isGK && !q.dummy && q.cool.stun <= 0); return X;
  };
  P.smFree = function (q) { let r = 30; for (const o of this.players) if (o.team !== q.team && !o.dummy) r = Math.min(r, dist(o, q)); return r; };
  /** The man for a pass: the best of those who fit, nearest to the stick when you aim. */
  P.smMan = function (p, X, ok, sc) {
    const A = this.smAim(p); let T = null, bs = -1e9; for (const q of X.mates) { const l = dist(q, p); if (!ok(q, l)) continue; const s = sc(q, l) + (A.l ? 14 * ((q.x - p.x) * A.x + (q.y - p.y) * A.y) / (l || 1) : 0); if (s > bs) { bs = s; T = q; } } return T;
  };
  const SMT = {      // who gets the ball
    thru: (m, p, X) => m.smMan(p, X, (q, l) => l > 7 && l < 36 && (q.x - p.x) * X.d > 1 && (X.off == null || (q.x - X.off) * X.d < 0.5) && !m.laneBlocked(p, q, true) && (X.gx - q.x) * X.d > 9, (q, l) => -Math.abs((X.gx - q.x) * X.d) * 0.4 + Math.min(8, m.smFree(q)) - Math.abs(l - 17) * 0.2),
    hook: (m, p, X) => m.smMan(p, X, (q, l) => l > 14 && l < 46 && (q.x - p.x) * X.d > 6 && (X.off == null || (q.x - X.off) * X.d < 0.5) && (X.gx - q.x) * X.d > 13, (q, l) => -Math.abs((X.gx - q.x) * X.d) * 0.4 + Math.min(8, m.smFree(q))),
    swi: (m, p, X) => m.smMan(p, X, (q, l) => l > 23 && l < 70 && Math.abs(q.y - p.y) > 17 && (q.x - p.x) * X.d > -4 && m.smFree(q) > 5.5, (q, l) => Math.min(14, m.smFree(q)) + (q.x - p.x) * X.d * 0.25),
    ping: (m, p, X) => m.smMan(p, X, (q, l) => l > 11 && l < 34 && (q.x - p.x) * X.d > 5 && m.smFree(q) > 2.6 && !m.laneBlocked(p, q, true), (q, l) => (q.x - p.x) * X.d * 0.4 + Math.min(7, m.smFree(q))),
    box: (m, p, X) => m.smMan(p, X, (q, l) => (X.gx - q.x) * X.d < 28 && Math.abs(q.y - PH2) < 19 && l > 6 && (X.off == null || (q.x - X.off) * X.d < 1 || (p.x - q.x) * X.d > 0), q => m.aerial(q) * 6 + Math.min(4, m.smFree(q)) - Math.abs((X.gx - q.x) * X.d - 9) * 0.4 - Math.abs(q.y - PH2) * 0.25),
    wall: (m, p, X) => m.smMan(p, X, (q, l) => l > 4.5 && l < 18 && (q.x - p.x) * X.d > -2.5 && !m.laneBlocked(p, q, true), (q, l) => (q.x - p.x) * X.d * 0.3 - Math.abs(l - 9) * 0.4),
  };
  /** Which way a dribble goes: free grass, away from the man, towards goal, and where your stick points. */
  P.smWay = function (p, X, spread) {
    const A = this.smAim(p), base = A.l ? Math.atan2(A.y, A.x) : Math.atan2((PH2 - p.y) * 0.35, X.gx - p.x); let best = null, bs = -1e9; for (const e of [0, -0.35, 0.35, -0.7, 0.7, -1.1, 1.1, -1.5, 1.5]) { if (Math.abs(e) > (spread || 1.2)) continue; const x = Math.cos(base + e), y = Math.sin(base + e), ex = p.x + x * 8, ey = p.y + y * 8; let r = 11; for (const q of this.players) if (q.team !== p.team && !q.dummy) r = Math.min(r, len(q.x - ex, q.y - ey), 1.6 * len(q.x - p.x - x * 3.5, q.y - p.y - y * 3.5)); if (ex < 1.5 || ex > PITCH_W - 1.5 || ey < 1.5 || ey > PITCH_H - 1.5) r -= 12; const s = r + 0.25 * (X.dg - len(X.gx - ex, PH2 - ey)) - Math.abs(e) * (A.l ? 3 : 1.4); if (s > bs) { bs = s; best = { x, y, r }; } } return best;
  };
  const SMF = {      // does it fit now? p has the ball
    push: (m, p, X) => X.o1 < 4.4 && X.o1 > 0.9 && X.V > 2.6 && X.gX > 13 && m.smWay(p, X).r > 6,
    carry: (m, p, X) => X.o1 > 1.8 && X.ahead > 7.5 && X.gX > 26 && X.V > 1.5,
    turn: (m, p, X) => X.o1 < 2.5 && !p.skill,
    pause: (m, p, X) => X.o1 > 1.5 && X.o1 < 5 && X.gX < 66 && X.gX > 7,
    hold: (m, p, X) => X.o1 < 2.1 && X.dg > 11,
    cutf: (m, p, X) => X.gX > 5 && X.gX < (m.hx >= 29 ? 34 : 27) && X.wide > 6.5 && X.wide < (m.hx >= 29 ? 33 : 27) && X.dg < (m.hx >= 29 ? 38 : 32) && X.o1 < (m.hx >= 29 ? 11 : 8),
    cutl: (m, p, X) => X.gX > 4 && X.gX < (m.hx >= 29 ? 30 : 24) && X.wide > 5.5 && X.wide < (m.hx >= 29 ? 30 : 24) && X.dg < (m.hx >= 29 ? 34 : 28) && X.o1 < (m.hx >= 29 ? 11 : 8),
    outs: (m, p, X) => X.gX > 6 && X.gX < 30 && X.wide > 4 && X.wide < 26 && X.o1 < 6,
    fakes: (m, p, X) => X.dg < 26 && X.dg > 6 && (X.lane || X.o1 < 4) && X.o1 < 6.5,
    far: (m, p, X) => X.dg > 17.5 && X.dg < 32 && !X.lane && X.wide < 19 && X.o1 > 1.4,
    knuck: (m, p, X) => X.dg > 19 && X.dg < 33 && !X.lane && X.wide < 17 && X.o1 > 1.6,
    low: (m, p, X) => X.dg > 6 && X.dg < 20 && X.gX > 2.5 && !X.lane,
    near: (m, p, X) => X.dg > 4.5 && X.dg < 17 && X.wide > 4 && X.gX > 2,
    chip: (m, p, X) => X.dg < 19 && X.dg > 6 && X.gk && Math.abs(X.gk.x - X.gx) > 3 && dist(X.gk, p) > 3.2 && X.o1 > 1.2,
    thru: (m, p, X) => X.gX > 16 && !!SMT.thru(m, p, X), hook: (m, p, X) => X.gX > 24 && !!SMT.hook(m, p, X), swi: (m, p, X) => X.near >= 1 && !!SMT.swi(m, p, X), ping: (m, p, X) => X.o1 < 8 && !!SMT.ping(m, p, X), triv: (m, p, X) => X.o1 < 7 && X.gX > 14 && !!(SMT.thru(m, p, X) || SMT.ping(m, p, X)),
    cross: (m, p, X) => X.wide > PH2 * 0.34 && X.gX < 36 && X.gX > 3 && !!SMT.box(m, p, X), crosse: (m, p, X) => X.wide > PH2 * 0.26 && X.gX > 21 && X.gX < 50 && !!SMT.box(m, p, X), cutb: (m, p, X) => X.wide > PH2 * 0.3 && X.gX < 25 && !!SMT.box(m, p, X),
    wall: (m, p, X) => X.o1 < 7 && X.gX > 12 && X.gX < 80 && !!SMT.wall(m, p, X),
    roll: (m, p, X) => !!m.smMan(p, X, (q, l) => l > 7 && l < 34 && m.smFree(q) > 5 && !m.laneBlocked(p, q, true), q => m.smFree(q)), throw: (m, p, X) => !!SMF.thr(m, p, X), thr: (m, p, X) => m.smMan(p, X, (q, l) => l > 14 && l < 48 && (q.x - p.x) * X.d > 10 && m.smFree(q) > 4, (q, l) => (q.x - p.x) * X.d * 0.3 + Math.min(10, m.smFree(q))), punt: (m, p, X) => !!SMF.pnt(m, p, X), pnt: (m, p, X) => m.smMan(p, X, (q, l) => l > 34 && l < 78 && (X.off == null || (q.x - X.off) * X.d < 0.5), (q, l) => (q.x - p.x) * X.d * 0.4 + Math.min(8, m.smFree(q))),
  };
  /** The moments that fit p right now. */
  /** v471 (JODIO: no shots from half court): how far from goal, in metres, each shooting move may start; and no shot of a moment at all from more than 28. */
  const SM_MAX = { cutf: 28, cutl: 23, outs: 24, fakes: 21, far: 26, knuck: 27, low: 18, near: 15, chip: 18, first: 17, vol: 17, head: 12 };
  P.smFits = function (p, L) { const F = this.smFits0(p, L); if (this.hx < 31 || !F.length) return F; const T = this.ball.owner === p ? p : this.ball.passTo && this.ball.passTo.p === p ? this.ball.passTo : p, d = len((this.teams[p.team].dir > 0 ? PITCH_W : 0) - T.x, PH2 - T.y); return F.filter(m => !SM_MAX[m.k] || d <= SM_MAX[m.k]); };
  P.smFits0 = function (p, L) {
    const b = this.ball, car = b.owner, own = this.teams[p.team].dir > 0 ? 0 : PITCH_W, out = [];
    if (car === p) { if (p.cool.kick > 0 || p.cool.stun > 0) return out; const X = this.smCtx(p); for (const m of L) if (m.on === (p.isGK ? 'g' : 'o') && SMF[m.k](this, p, X)) out.push(m); return out; }
    if (p.isGK) { const gd = Math.abs(b.x - own), foe = car ? car.team !== p.team : b.last && b.last.team !== p.team; if (!foe) return out; const cd = car ? dist(car, p) : 99, bx = car && this.inBox(car, p.team), one = car && !this.players.some(q => q.team === p.team && !q.isGK && !q.dummy && Math.abs(q.x - own) < Math.abs(car.x - own) - 0.5 && dist(q, car) < 14);
      for (const m of L) { const k = m.k; if (k === 'star' ? car && cd < 17 && one : k === 'finger' ? car && gd > 13 && gd < 31 && Math.abs(b.y - PH2) < 22 : k === 'reflx' ? bx && cd < 13 : k === 'para' ? car && gd < 24 && Math.abs(b.y - PH2) < 20 : k === 'claim' ? !car && b.z > 1.6 && gd < 15 && Math.abs(b.y - PH2) < 13 && !b.shot : k === 'sweep' ? !car && !b.shot && gd > 9 && gd < 31 && Math.abs(b.y - PH2) < 24 && this.smFirst(p, 1.5) : k === 'smoth' ? !b.shot && !car && dist(p, b) < 8 && b.z < 1 : false) out.push(m); } return out; }
    if (!car && b.passTo && b.passTo.p === p && !b.shot) { const X = this.smCtx(p), T = b.passTo, tx = (X.gx - T.x) * X.d; for (const m of L) if (m.on === 'r' && tx < (m.k === 'head' ? 15 : 21) && Math.abs(T.y - PH2) < 17 && (m.k === 'first' ? b.vz === 0 || b.z < 0.9 : b.z > 0.9 || b.vz > 2)) out.push(m); return out; }
    if (car && car.team === p.team) { const X = this.smCtx(p), cx = (X.gx - car.x) * X.d, on = X.off == null || (p.x - X.off) * X.d < 0.3; for (const m of L) if (m.on === 'a' && (m.k === 'run' ? on && X.gX > 18 && cx > X.gX - 6 && cx < X.gX + 42 && this.pressure(car) > 1.4 : m.k === 'runb' ? cx < 32 && X.gX > 13 && X.gX < 40 : m.k === 'rune' ? cx < 27 && Math.abs(car.y - PH2) > 12 && X.gX < 28 && X.gX > 5 : X.gX < 48 && cx > X.gX + 12 && dist(car, p) > 14)) out.push(m); return out; }
    if (car && car.team !== p.team && !car.isGK) { const d = dist(p, car), cg = Math.abs(car.x - own), pg = Math.abs(p.x - own); for (const m of L) { const k = m.k; if (m.on === 'd' && (k === 'tack' ? d < 3.7 && pg < cg + 1.5 : k === 'slide' ? d > 1.8 && d < 5.2 && !this.inBox(car, p.team) : k === 'reco' ? d > 2 && d < (this.hx >= 41 ? 9 : 13) && pg > cg + 0.5 : k === 'block' ? cg < 27 && Math.abs(car.y - PH2) < 20 && d < 8 && pg < cg + 1 : k === 'press' ? d > (this.hx >= 41 ? 2.2 : 3.2) && d < (this.hx >= 41 ? 8.5 : 12) && cg > 24 : false)) out.push(m); } return out; }
    if (!car && b.last && b.last.team !== p.team && !b.shot) { const q = this.smMeet(p); for (const m of L) if (m.on === 'd' && (m.k === 'inter' ? q && b.passTo && b.z < 2.2 : m.k === 'clear' ? b.z > 1.3 && Math.abs(b.x - own) < PITCH_W * 0.4 && dist(p, b) < 12 : false)) out.push(m); }
    return out;
  };
  P.smFirst = function (p, gain) { const b = this.ball, me = dist(p, b); return !this.players.some(q => q !== p && !q.dummy && (q.team === p.team && !q.isGK || q.team !== p.team) && dist(q, b) < me - gain); };
  /** Where he can meet a ball on the move, or null. */
  P.smMeet = function (p) { const b = this.ball, v = len(b.vx, b.vy); if (v < 5) return null; for (let t = 0.1; t < 1.7; t += 0.1) { const f = Math.max(0.5, 1 - 0.16 * t), x = b.x + b.vx * t * f, y = b.y + b.vy * t * f; if (x < 1 || x > PITCH_W - 1 || y < 1 || y > PITCH_H - 1) return null; if (len(x - p.x, y - p.y) < 1.1 + (p.sprintMax || 8) * 1.1 * t) return { x, y, t }; } return null; };
  P.smTick = function () {
    if (this.hx >= 34) this.trigTick();
    if (this.hx === 39 && RUT.SM && this.tk % 6 === 1) for (const c of this.ctls) if (c) this.smRoll(c);
    if (!RUT.SM) return; const O = this.smO || (this.smO = [null, null]), R = this.smR || (this.smR = [null, null]);
    if (this._smLast && this.phase === 'goal') { const q = this._smLast; this._smLast = null; if (!this.headless && this.t - q.t < 4 && this.ball.last !== null) { this.say((q.p.name || q.p.card.name).toUpperCase() + ' · ' + q.m.n.toUpperCase() + (q.top && q.ok ? ' · TOP CORNER!' : ' · GOAL!')); this.fx({ type: 'text', x: q.p.x, y: q.p.y - 4, text: q.m.n.toUpperCase() + '!', color: '#ffd36a', life: 2 }); } }
    if (this.phase !== 'play' || this.sp || this.penaltyKick || this._so) { for (let i = 0; i < 2; i++) { if (R[i]) this.smEnd(i); O[i] = null; } return; }
    for (let ti = 0; ti < 2; ti++) {
      if (R[ti]) this.smStep(ti, R[ti]);
      const o = O[ti]; if (this.hx >= 30) { if (o && o.i && o.i < o.seq.length && this.t - o.hit > 0.55) { const c = this.ctls[ti]; O[ti] = null; o.p._smN = this.t + 3; if ((o.m.on === 'o' || o.m.on === 'g') && o.i === 1 && c && this.ball.owner === o.p && !c.hold) { c.power = o.k0 ? 0.6 : 0.3; if (o.k0) c.aimSet = c.aim; c.queued = o.k0 ? 'shoot' : 'pass'; } continue; } } else if (o && o.seq && o.i && o.i < o.seq.length && this.t - o.hit > 1) o.i = 0;      /* v470: only one press came: it was an ordinary pass or shot after all */
      if ((this.hx >= 36 || this.hx < 30) && o && (/* v477: from 470 to 476 this line sat behind a comment, so an offer, and its slow motion, never ran out */ this.t > o.until || o.p.cool.stun > 0 || !this.smLive(o))) O[ti] = null;
      if (this.hx >= 36 && this.ctls[ti]) { const Q = this._smQ || (this._smQ = [-9, -9]); if (R[ti] || O[ti]) Q[ti] = this.t; if (this.t - Q[ti] < 2) continue; } /* v477: a pause between two moments, so they never run into each other */
      if (this.tk % 6 !== ti * 3 || R[ti] || O[ti] || this.lkC && this.lkC[ti] || this.lkS && this.lkS[ti]) continue;
      for (const p of this.players) {
        if (p.team !== ti || !this.smOf(p) || p.cool.stun > 0 || p._smN > this.t) continue; const F = this.smFits(p, p._smL); if (!F.length) continue; const E = p._smE || (p._smE = {}), N = []; for (const m of F) { if (!(this.t - (E[m.k] == null ? -9 : E[m.k]) < 1.2)) N.push(m); E[m.k] = this.t; } if (!N.length) continue;
        p._smN = this.t + 0.7; const m = this.hx >= 29 ? this.smBest(N) : N[Math.floor(this.rng() * N.length)], c = this.ctls[ti], mine = c && m.on !== 'a' && (c.controlled === p || p.isGK); if (mine && this.hx >= 38) continue; /* v479: yours start with Q twice */ if (this.rng() >= (this.smP || (mine ? (this.hx >= 31 ? SM_W[m.k] > 2 ? 0.2 : m.on === 'g' ? 0.1 : m.on === 'd' || m.on === 'k' ? 0.12 : 0.15 : this.hx >= 29 ? SM_W[m.k] > 2 ? 0.95 : m.on === 'g' ? 0.12 : m.on === 'o' || m.on === 'r' ? 0.42 : 0.35 : SM_P) : m.on === 'o' || m.on === 'r' || m.on === 'g' ? 1 / 3 : m.on === 'k' ? SM_P : 0.1))) continue;      // the computer chooses for itself: one time in three with the ball, seldom without it
        if (mine) { O[ti] = { p, m, t0: this.t, until: this.t + (this.hx >= 36 ? (this.net ? 1.3 : 0.4) : this.hx >= 31 ? (this.net ? 3.2 : this.hx >= 32 ? 1.05 : 1.45) : SM_OFFER * (this.net ? 1.2 : 1)), had: this.ball.owner }; p._smN = this.t + (this.hx >= 29 ? SM_W[m.k] > 2 ? 6 : 3 : 5); if (this.hx >= 29) this.smAsk(O[ti]); } else { p._smN = this.t + 8; this.smGo(p, m); } break;
      }
    }
  };
  /** Is the offer still about the same situation? */
  P.smLive = function (o) { const b = this.ball, k = o.m.on, p = o.p; if (k === 'o' || k === 'g') return b.owner === p; if (k === 'r') return !b.owner && b.passTo && b.passTo.p === p; if (this.t - o.t0 < 0.5) return true; const foe = b.owner ? b.owner.team !== p.team : b.last && b.last.team !== p.team; return foe && (p.isGK || !!this.ctlOf(p)); };
  /** The offer this controller sees. */
  /* v469 (JODIO): every moment is a combination and then SHOOT at the right time. seq: 3 keys with the ball, 2 without (number % 4 = W A S D, number % 6 = the phone buttons A to F). When it is typed the move starts and the ring closes: SHOOT in the green makes it perfect, too early or too late and it can go wrong. Off the ball there is no time for a ring: SHOOT right after the keys does it. */
  const SM_CUT = { cutf: 1, cutl: 1, outs: 1, fakes: 1 };
  /** v470 (JODIO: "multiple right and left clicks in different cycles"): n clicks, 0 = left / PASS, 1 = right / SHOOT, both of them in it from three clicks on, never three of the same in a row. */
  P.cycle = function (n) { const L = []; for (let i = 0; i < n; i++) { let v = this.rng() < 0.5 ? 0 : 1; if (i > 1 && L[i - 1] === v && L[i - 2] === v || i === n - 1 && n > 2 && L.every(q => q === v)) v = 1 - v; L.push(v); } return L; };
  P.smAsk = function (o) { if (this.hx >= 34) return; if (this.hx >= 30) { o.seq = this.cycle(o.m.on === 'o' ? (this.rng() < 0.5 ? 3 : 4) : o.m.on === 'g' ? 3 : 2); o.i = 0; o.hit = -9; return; } const n = o.m.on === 'o' ? 3 : 2; o.seq = []; o.i = 0; o.hit = -9; let v = -1; for (let i = 0; i < n; i++) { let q = Math.floor(this.rng() * 12); while (v >= 0 && (q % 4 === v % 4 || q % 6 === v % 6)) q = (q + 1) % 12; o.seq.push(q); v = q; } };
  /* v470 (JODIO: "just two buttons"): a combination is a cycle of presses of PASS (left click, 0) and SHOOT (right click, 1). true = the press was used up.
     A first press that does not fit is an ordinary pass or shot, so an offer never gets in your way. Without the ball the first press also does its normal job (tackle, slide). */
  P.two = function (c, k) {
    const ti = c.team; if (this.lkC && this.lkC[ti]) { this.lkKey(ti, k); return true; } const S = this.smR && this.smR[ti], o = this.smO && this.smO[ti]; if (S && S.tm && S.tm.p == null) return k === 0; if (S && S.auto && this.t - S.t0 < 0.7) return true;
    if (!o || !o.seq || o.i >= o.seq.length || !this.smLive(o)) return false; const on = o.m.on === 'o' || o.m.on === 'g';
    if (o.seq[o.i] !== k) { this.smO[ti] = null; o.p._smN = this.t + 3; if (o.i && on) { if (!this.headless) this._smHit = { t0: this.t, bad: 1, u: 1 }; return true; } return false; }
    o.i++; o.hit = this.t; if (o.i < o.seq.length) { o.k0 = k; return on; }
    if (on) this.smRing(o, ti); else { this.smGo(o.p, o.m); if (this.smR[ti]) this.smR[ti].ok = true; } return true;
  };
  /* v475 (JODIO): a moment or a connection starts with one button (F, the DRIBBLE button on a phone, R3 on a pad), a double tap on SPACE or a double tap on SHOOT. PASS never touches it: a double tap on PASS is a through ball. */
  /** v479 (JODIO): the moment that fits right now for the man you control (or your keeper): his own list, the place and the situation decide. No dice in here, so the screen may ask too. */
  P.smCan = function (c) {
    if (!c || !RUT.SM || this.phase !== 'play' || this.sp || this.penaltyKick || this._so) return null; const ti = c.team; if (this.smR && this.smR[ti] || this.lkS && this.lkS[ti]) return null; let best = null, bw = -1, X8 = null; const gk = this.players.find(q => q.isGK && q.team === ti);
    for (const p of [c.controlled, gk]) { if (!p || p.team !== ti || p.cool.stun > 0 || !this.smOf(p)) continue; for (const m of this.smFits(p, p._smL)) { if (m.on === 'a') continue; const w = this.hx >= 41 ? 50 + this.smScore(p, m, X8 || (X8 = this.smCtx(p))) : (SM_W[m.k] || 1) * (p._smU === m.k ? 0.45 : 1); if (w > bw) { bw = w; best = { p, m }; } } if (best) break; X8 = null; }
    return best;
  };
  /** v480 (JODIO: "make double tap Q execute the moment"): the dice fall before you press. A new situation: 30% that a moment comes up; when it does it stays on the screen and Q twice always does it. */
  P.smRoll = function (c) {
    const q = this.smCan(c), W = c.smW, L = c.smL; if (q) {
      if (W) { W.q = q; W.seen = this.t; if (this.t - W.t0 > 6) { c.smW = null; c.smNx = this.t + 1.5; } }
      else if (this.t >= (c.smNx || 0) && !(L && L.k === q.m.k && L.p === q.p && this.t - L.seen < 0.8 && this.t - L.t0 < 2.5)) { c.smNx = this.t + 1; c.smL = { k: q.m.k, p: q.p, t0: this.t, seen: this.t }; if (this.rng() < (this.smP3 == null ? 0.3 : this.smP3)) c.smW = { q, t0: this.t, seen: this.t }; }
      else if (L && L.k === q.m.k && L.p === q.p) L.seen = this.t;
    } else if (W && (this.t - W.seen > 0.7 || this.phase !== 'play' || this.smR[c.team])) c.smW = null;
  };
  /** The moment that is up for this controller; it holds on for a blink when the situation changes under your fingers. */
  P.smUp = function (c) {
    const W = c && c.smW; if (!W || this.phase !== 'play' || this.sp || this.smR && this.smR[c.team] || this.lkS && this.lkS[c.team]) return null; const { p, m } = W.q, b = this.ball; if (p.cool.stun > 0 || (m.on === 'o' || m.on === 'g') && b.owner !== p || !p.isGK && c.controlled !== p) return null; return W.q;
  };
  /** v481 (JODIO: "make double tap do the moment"): what a double tap does right now. First what fits best; with the ball and nothing that fits, one of his other moments that make sense from here (never a shot from too far, a cross only out wide). */
  /** v482 (JODIO: "moments that fit the situation and the player"): how well this move suits this very second: his own order of moves (the first ones are what he is known for), his strong foot and the side he is on, the man in front of him, the space, the keeper and the runners. */
  P.smScore = function (p, m, X) {
    const k = m.k, side = (p.y - PH2) * X.d, rightWing = side > 0, left = this.leftFoot(p), inv = rightWing === left, ox = X.o ? (X.o.x - p.x) * X.d : 0, front = X.o && ox > 0.2, wide = X.wide; let s = Math.max(0, 9 - (m.i || 0)) * 0.42 - (p._smU === k ? 2.5 : 0);
    const shot = SM_MAX[k] && m.on === 'o'; if (shot) { s += X.dg < 25 ? 4 : 2; if (X.dg < 13 && (k === 'far' || k === 'knuck' || k === 'cutf')) s -= 3; }
    switch (k) {
      case 'cutf': s += wide > 7 ? (inv ? 4 : -4) : 0; if (X.dg > 14 && X.dg < 25) s += 1.5; if (front && X.o1 < 6) s += 1; break;
      case 'cutl': s += wide > 6 ? (inv ? 2.5 : -2) : 0; if (X.dg < 20) s += 1.5; break;
      case 'outs': s += wide > 6 ? (inv ? 0 : 2.5) : 0; if (front && X.o1 < 4) s += 2; break;
      case 'fakes': s += front && X.o1 < 4.5 ? 3 : -1.5; break;
      case 'far': case 'knuck': s += X.dg > 18 ? 3 : 0; s += X.o1 > 4 ? 1.5 : 0; break;
      case 'low': s += X.o1 > 2 ? 2 : 0; if (X.dg < 16) s += 1.5; break;
      case 'near': s += wide > 6 && X.dg < 13 ? 2.5 : -1; break;
      case 'chip': s += X.gk && Math.abs(X.gk.x - X.gx) > 5 ? 4 : -2.5; break;
      case 'push': s += front && X.o1 > 1 && X.o1 < 4 ? 3 : -1; if (X.gX > 30) s += 1.5; break;
      case 'carry': s += X.ahead > 13 ? 4 : X.ahead > 9 ? 2 : -2; break;
      case 'turn': s += !front && X.o1 < 2.6 ? 4 : X.near >= 2 ? 2 : 0; break;
      case 'pause': s += front && X.o1 > 1.5 && X.o1 < 4 && X.V < 7 ? 3.5 : 0; if (wide > 14) s += 1; break;
      case 'hold': s += X.near >= 2 && !front ? 3 : -2; break;
      case 'wall': s += front && X.o1 < 5 ? 3 : 0; break;
      case 'thru': case 'hook': case 'triv': s += X.gX < 60 ? 3 : 1; break;
      case 'swi': s += X.near >= 2 ? 3 : 0; break;
      case 'ping': s += X.gX > 40 ? 1.5 : 0; break;
      case 'cross': case 'crosse': case 'cutb': { let n = 0; for (const q of X.mates) if ((X.gx - q.x) * X.d < 20 && Math.abs(q.y - PH2) < 15) n++; s += Math.min(3, n * 1.6); if (k === 'cutb') s += X.gX < 12 ? 4 : -1; else if (k === 'cross') s += X.gX < 24 ? 2 : 0; else s += X.gX > 24 ? 2 : -1; break; }
      default: s += (SM_W[k] || 1) * 0.5;
    }
    return s;
  };
  P.smPick = function (c) {
    if (!c || this.t < (c.smCd || 0)) return null; const q = this.smCan(c); if (q) return q; const p = c.controlled; if (!p || this.ball.owner !== p || p.cool.stun > 0 || this.phase !== 'play' || this.sp || this.penaltyKick || this._so || this.smR && this.smR[c.team] || this.lkS && this.lkS[c.team]) return null;
    const L = this.smOf(p); if (!L) return null; const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, d = len(gx - p.x, PH2 - p.y); let best = null, bw = -1, X9 = null;
    for (const m of L) { if (m.on !== (p.isGK ? 'g' : 'o') || SM_MAX[m.k] && d > SM_MAX[m.k] * 0.9 || /^(cross|crosse|cutb)$/.test(m.k) && !(Math.abs(gx - p.x) < 30 && Math.abs(p.y - PH2) > 14) || /^(hook|swi)$/.test(m.k) && Math.abs(p.y - PH2) < 10) continue; if (this.hx >= 41 && /^(thru|triv|ping|hook|swi|cross|crosse|cutb|wall|roll|throw|punt)$/.test(m.k)) continue; /* v482: a pass needs a man who is really there */ const w = this.hx >= 41 ? 50 + this.smScore(p, m, X9 || (X9 = this.smCtx(p))) : (SM_W[m.k] || 1) * (p._smU === m.k ? 0.3 : 1) * (SM_MAX[m.k] && d > 22 ? 0.4 : 1); if (w > bw) { bw = w; best = { p, m }; } } return best;
  };
  /** Q twice: 3 times in 10 it happens; otherwise it is an ordinary dribble, and the next try counts after 1.5 seconds. */
  P.smTry = function (c) {
    const ti = c.team, N9 = this.hx >= 39, N0 = this.hx >= 40, b9 = this.ball, m9 = c.controlled; if (N0 && m9 && !b9.owner && b9.last === m9 && !b9.shot && !b9.passTo && dist(b9, m9) < 3.2 && b9.z < 1.2) this.giveBall(m9); /* the first tap already knocked it on */
    const R = this.hx < 44 && this.lkR && this.lkR[ti], own = this.ball.owner, q = N0 && R && own && R.c.a === own && this.ctlOf(own) === c && !(this.lkS && this.lkS[ti]) && !(this.smR && this.smR[ti]) ? null : /* a connection whose name shows comes first */ N0 ? this.smPick(c) : N9 ? this.smUp(c) : this.t >= (c.smCd || 0) ? this.smCan(c) : null, clr = () => { c.hold = null; c.queued = null; c.charge = 0; c.strike = null; };
    const say9 = (t, col) => { if (N0 && !this.headless && !(this.net && this.net.me !== ti) && m9) this.fx({ type: 'text', x: m9.x, y: m9.y + 3, text: t, color: col || '#ffd36a', life: 1.1 }); }, wait9 = N0 && this.t < (c.smCd || 0) ? Math.ceil((c.smCd - this.t) / 0.9) : 0;
    if (q) { c.smCd = this.t + (N0 ? 2.7 : 1.5); c.smW = null; c.smNx = this.t + 4; if (N9 && !N0 || this.rng() < (this.smP3 == null ? 0.3 : this.smP3)) { clr(); q.p.skill = null; q.p._sw = null; q.p._smU = q.m.k; c.smCd = this.t + (N0 ? 2.7 : 4); if (q.m.on === 'o' || q.m.on === 'g') this.smGo(q.p, q.m, { auto: 1 }); else this.smGo(q.p, q.m); if (this.smR[ti]) this.smR[ti].ok = true; return true; } say9('NOT THIS TIME', '#ff9d8a'); }
    if (R && own && R.c.a === own && this.ctlOf(own) === c && !this.lkS[ti] && !this.smR[ti]) { clr(); this.lkBegin(ti, R); if (this.lkS[ti]) this.lkS[ti].fast = true; return true; }
    if (own && own === m9 && R && R.c.a === own) { /* the connection just could not start */ } else if (wait9) say9('WAIT ' + wait9, '#c9d4ff'); else if (N0 && !q && m9 && this.smOf(m9)) say9('NOTHING FITS HERE', '#c9d4ff');
    else if (N0 && !q && m9) { const d9 = m9.card.promo ? m9.card : RUT.DB && RUT.DB.get && RUT.DB.get(m9.card.id); say9(d9 && RUT.SM.of(d9) ? 'HIS MOMENTS ARE OFF' : 'HE HAS NO MOMENTS'); }
    if (own && own === c.controlled && !own.skill) { c._by = 1; this.action(c, 'auto', true); this.action(c, 'auto', false); c._by = 0; } return false;
  };
  /** Two taps on this machine: the first waits a quarter of a second, but only while something fits; `one` is what a single tap does. */
  P.twice = function (c, send, one) {
    if (this.lkWants(c)) { clearTimeout(c._t2t); c._t2 = 0; if (this.net) { this.netIn('lkt', true); this.netIn('lkt', false); } else { this.action(c, 'lkt', true); this.action(c, 'lkt', false); } return true; }      /* v490: every tap counts for the connection */
    const now = performance.now(); if (c._t2 && now - c._t2 < 450) { clearTimeout(c._t2t); c._t2 = 0; send(); return true; } c._t2 = now; clearTimeout(c._t2t); if (!(this.hx >= 40 && c.controlled && this.ball.owner === c.controlled) && this.trigReady(c)) c._t2t = setTimeout(() => { if (!this.over) one(); }, 300); else one(); return false;
  };
  /** What this controller could start now: { o } a moment, { R } a connection, or null. */
  P.trigReady = function (c) {
    if (!c || this.phase !== 'play' || this.sp || this.rec && this.rec.mode === 'play' && this.headless) return null; const ti = c.team, o = this.smO && this.smO[ti]; if (this.hx >= 38) { const q = this.hx === 39 ? this.smUp(c) : this.t >= (c.smCd || 0) ? this.smCan(c) : null; if (q) return { o: { p: q.p, m: q.m, t0: this.t, until: this.t + 1 } }; } else if (o && this.smLive(o)) return { o };
    const R = this.hx < 44 && this.lkR && this.lkR[ti], p = this.ball.owner; return R && p && R.c.a === p && this.ctlOf(p) === c && !(this.lkS && this.lkS[ti]) && !(this.smR && this.smR[ti]) ? { R } : null;
  };
  P.trigFire = function (c) {
    const q = this.trigReady(c), ti = c.team; if (!q) return false; c.hold = null; c.queued = null; c.charge = 0; c.dt = null;
    if (q.o) { const o = q.o; if (o.m.on === 'o' || o.m.on === 'g') this.smRing(o, ti); else { this.smGo(o.p, o.m); if (this.smR[ti]) this.smR[ti].ok = true; } } else { this.lkBegin(ti, q.R); if (this.lkS[ti]) this.lkS[ti].fast = true; } return true;
  };
  P.trig = function (c, a, down) {
    const one = this.hx >= 35; /* v476 (JODIO): one button only, double tapped: SPACE, DRIBBLE on a phone, R3 on a pad */
    if (this.hx >= 38 && a !== 'pass') { if (a === 'mom') { if (down) this.smTry(c); return true; } const S9 = this.smR && this.smR[c.team]; return !!(S9 && S9.auto && (a === 'shoot' || a === 'auto') && this.t - S9.t0 < 0.5); }
    if (a === 'mom' && !one) { if (down) this.trigFire(c); return true; }
    if (a === 'pass' && down) {      /* the second tap on PASS while the leg still swings: it becomes a through ball */
      const p = c.controlled, w = p && p._sw; if (!w || w.act !== 'pass' || this.ball.owner !== p) return false; const x = w.o.x - p.x, y = w.o.y - p.y, l = len(x, y) || 1, t = this.pickTarget(p, x / l, y / l, true, 0.4, false); w.o = t || w.o; w.act = 'through'; w.power = 0.45; w.at = this.t + 0.07; if (!this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 3, text: 'THROUGH BALL', color: '#c070ff', life: 0.7 }); c.eat = 'pass'; return true;
    }
    if (!down && c.eat === a) { c.eat = null; return true; }
    if (a !== 'shoot' && a !== 'auto' && a !== 'mom') return false; const S = this.smR && this.smR[c.team], T = c.dt; if (S && S.auto && this.t - S.t0 < 0.5) return true; const q9 = one && a === 'shoot' ? this.trigReady(c) : null; if (one && a === 'shoot' && !(T && T.a === a) && !(q9 && q9.o && SM_MAX[q9.o.m.k])) return false; /* a shooting moment also takes SHOOT twice */
    if (!down) { if (T && T.a === a) { T.up = 1; return true; } return false; }
    if (T && T.a === a) { c.dt = null; if (this.trigFire(c)) { c.eat = a; return true; } return false; }
    if (!this.trigReady(c)) return a === 'mom'; c.dt = { a, t: this.t }; return true;
  };
  /** Only one tap came: it was an ordinary shot or dribble after all. */
  P.trigTick = function () {
    for (let i = 0; i < 2; i++) { const c = this.ctls[i], T = c && c.dt; if (!T || this.t - T.t < (this.net ? 0.32 : this.smO && this.smO[c.team] ? 0.13 : 0.26)) continue; c.dt = null; if (T.a === 'mom') continue; c._by = 1; this.action(c, T.a, true); if (T.up) { if (c.hold === 'shoot') c.charge = Math.max(c.charge, 0.3); this.action(c, T.a, false); } c._by = 0; }
  };
  P.smRing = function (o, ti) { if (this.hx >= 33) { this.smGo(o.p, o.m, { auto: 1 }); return; } const cut = !!SM_CUT[o.m.k]; this.smGo(o.p, o.m, { t0: this.t, T: cut ? 1.02 : 0.8, a: cut ? 0.66 : 0.5, b: cut ? 0.86 : 0.76, wait: cut ? 0 : 1 }); };
  /** The combination on this screen that still waits for a press: { seq, i } or null. */
  P.combo2 = function () { if (this.hx < 30 || this.hx >= 34) return null; const c = this.ctls[this.net ? this.net.me : Math.max(0, this.human || 0)], C = this.lkMine(c), o = C ? null : this.smMine(c); return C || (o && o.seq && o.i < o.seq.length ? o : null); };
  /** One button of a combination on the screen: a mouse with the right half lit, the phone button's name, the pad's letter, or your own key when the mouse is off. */
  P.twoKey = function (ctx, X, Y, W, H, v, st) {
    const touch = !!this.lkTouch, pad = this.ctls.some(c => c && c.pad), col = st === 'ok' ? '#35d46b' : st === 'no' ? '#ff3b4e' : st === 'cur' ? '#ffffff' : '#3a4468', ink = st === 'cur' ? '#0a0c1c' : '#ffffff', ms = !touch && !pad && !(RUT.Keys && RUT.Keys.mouseOn && !RUT.Keys.mouseOn()); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(X, Y, W, H, 5); ctx.fill();
    if (!ms) { const K = RUT.Keys && RUT.Keys.cur ? RUT.Keys.cur() : {}, t = touch ? (v ? 'SHOOT' : 'PASS') : pad ? (v ? 'B' : 'A') : String((v ? K.shoot : K.pass) || (v ? 'KeyX' : 'KeyZ')).replace(/^Key|^Digit/, '').toUpperCase(); this.fcText(ctx, t, X + W / 2, Y + H / 2 + 0.6, ink, 'center', touch ? 10 : t.length > 3 ? 7 : 14, 800); return; }
    const mw = H * 0.52, mh = H * 0.74, x = X + 5, y = Y + (H - mh) / 2, on = st === 'cur' ? '#e8202f' : '#ffd36a'; ctx.save(); ctx.lineWidth = 1.3; ctx.strokeStyle = ink; ctx.beginPath(); ctx.roundRect(x, y, mw, mh, mw * 0.45); ctx.clip(); ctx.fillStyle = on; ctx.fillRect(v ? x + mw / 2 : x, y, mw / 2, mh * 0.48); ctx.restore(); ctx.lineWidth = 1.3; ctx.strokeStyle = ink; ctx.beginPath(); ctx.roundRect(x, y, mw, mh, mw * 0.45); ctx.moveTo(x, y + mh * 0.48); ctx.lineTo(x + mw, y + mh * 0.48); ctx.moveTo(x + mw / 2, y); ctx.lineTo(x + mw / 2, y + mh * 0.48); ctx.stroke();
    this.fcText(ctx, v ? 'RIGHT' : 'LEFT', x + mw + 3.5, Y + H / 2 + 0.6, ink, 'left', 7.6, 800);
  };
  P.smKey = function (ti, k) {
    if (this.hx >= 30) return;
    const o = this.smO && this.smO[ti]; if (!o || !o.seq || o.i >= o.seq.length || k >= 4 && !o.acc) return; const hit = i => k < 4 ? k === o.seq[i] % 4 : k - 4 === o.seq[i] % 6;
    if (!hit(o.i)) { o.i = hit(0) ? 1 : 0; o.bad = this.t; o.hit = this.t; return; } o.i++; o.hit = this.t; if (o.i < o.seq.length) return;
    if (o.m.on !== 'o' && o.m.on !== 'g') { o.until = Math.max(o.until, this.t + 1.2); return; } if (!this.smLive(o)) return; const cut = !!SM_CUT[o.m.k]; this.smGo(o.p, o.m, { t0: this.t, T: cut ? 1.02 : 0.8, a: cut ? 0.66 : 0.5, b: cut ? 0.86 : 0.76, wait: cut ? 0 : 1 });
  };
  /** SHOOT while a moment waits for it. true = it was used up. */
  P.smPress = function (c) {
    const ti = c.team, S = this.smR && this.smR[ti], o = this.smO && this.smO[ti]; if (S && S.tm && S.tm.p == null && S.p.team === ti) { S.tm.p = clamp((this.t - S.tm.t0) / S.tm.T, 0, 1); S.tm.good = S.tm.p >= S.tm.a - 0.02 && S.tm.p <= S.tm.b + 0.02; S.tm.at = this.t; S.ok = S.tm.good || this.rng() < 0.4; if (!this.headless) { this._smHit = { t0: this.t, good: S.tm.good, late: S.tm.p > S.tm.b, u: S.tm.p, S: S.tm, p: { x: S.p.x, y: S.p.y } }; } return true; }
    if (o && o.seq && o.i >= o.seq.length && this.smLive(o)) { this.smGo(o.p, o.m); if (this.smR[ti]) this.smR[ti].ok = true; if (!this.headless) this._smHit = { t0: this.t, good: true, u: 0.7 }; return true; } return false;
  };
  /** The combination this controller is typing. */
  P.smCombo = function (c) { const o = this.hx === 29 ? this.smMine(c) : null; return o && o.seq && o.i < o.seq.length ? o : null; };
  /** v471 (JODIO): slow motion. While a combination of yours is on the screen the match runs at 0.4 (about 3.5 seconds for the clicks), during the ring at 0.5, and the move itself starts at 0.45 for up to two seconds. Eased, and never online or in a recording. */
  P.cineSlow = function (dt) {
    if (this.net || this.rec && this.rec.mode === 'play') return 1; let k = 1; const n = this._cn || (this._cn = [0, 0]);
    for (let i = 0; i < 2; i++) { if (!this.ctls[i]) continue; const o = this.smO && this.smO[i], S = this.smR && this.smR[i], C = this.lkC && this.lkC[i], L = this.lkS && this.lkS[i], ring = S && S.tm && S.tm.p == null;
      if (S && (S.tm || S.auto) || L && L.fast != null) { const id = S && (S.tm || S.auto) ? S : L; if (this._cnI !== id && !ring) { this._cnI = id; n[i] = this.hx >= 36 ? 0.8 : 1.8; } } if (o && (o.seq || this.hx >= 34) || C) k = Math.min(k, this.hx >= 32 ? 0.28 : 0.4); else if (this.hx >= 44 && this.lkX && this.lkX[i] && this.lkX[i].ph === 'ring') k = Math.min(k, 0.6); else if (ring) k = Math.min(k, 0.5); else if (n[i] > 0 && this.phase === 'play') { n[i] -= dt; k = Math.min(k, this.hx >= 36 ? 0.6 : 0.45); } }
    if (this.hx >= 36) { if (k < 1) { this._cw = (this._cw || 0) + dt; this._cq = 0; if (this._cw > 2.8) k = 1; } else if ((this._cq = (this._cq || 0) + dt) > 0.4) this._cw = 0; } /* v477: real seconds. Whatever goes wrong, slow motion stops after 3 */
    this._ck = (this._ck == null ? 1 : this._ck) + (k - (this._ck == null ? 1 : this._ck)) * (1 - Math.exp(-dt / 0.09)); return this._ck;
  };
  P.smSlow = function () { if (this.hx < 29 || this.net || this.rec && this.rec.mode === 'play') return false; for (let i = 0; i < 2; i++) { const o = this.smO && this.smO[i], S = this.smR && this.smR[i]; if (this.ctls[i] && (o && o.seq && (this.hx >= 30 ? o.i > 0 : o.acc || o.i > 1) || S && S.tm && S.tm.p == null)) return true; } return false; };
  P.smMine = function (c) { return c && this.smO && !(this.rec && this.rec.mode === 'play') ? this.smO[c.team] : null; };
  P.smOffer = function () { return this.smMine(this.ctls[this.net ? this.net.me : this.human]); };
  P.smEnd = function (ti) { const S = this.smR[ti]; if (!S) return; this.smR[ti] = null; const p = S.p; if (S.pf) p.pf = S.pf; p._smS = this.hx >= 31 && S.ok && S.m.on === 'o' && this.ball.owner === p ? this.t + (this.hx >= 41 && S.my ? 1.5 : 0.8) : 0; if (p._smGo && p._smGo.sm) p._smGo = null; };
  /** It happens. */
  P.smGo = function (p, m, tm) {
    const ti = p.team, b = this.ball, c = this.ctlOf(p); this.smO[ti] = null; if (this.smR[ti]) this.smEnd(ti); const S = this.smR[ti] = { p, m, k: m.k, t0: this.t, g0: this.t, ts: this.t, step: 0, ok: this.rng() < (p.card.promo === 'potl' ? 0.92 : 0.95), n: 0, tm: tm && !tm.auto ? tm : null }; if (tm && tm.auto) { S.auto = 1; S.ok = this.rng() < 0.9; if (SM_DRIB[m.k]) S.arm = this.t; }
    if (c) { c.hold = c.queued = null; c.charge = 0; c.strike = null; } if (m.ps && p.pf) { S.pf = p.pf; p.pf = Object.assign({}, p.pf, { [m.ps]: 2.85 }); }
    if (!this.headless && this.hx >= 38) { const C = p.card.promo === 'potl' ? ((p.card.potl || {}).col || ['#c9f4ff'])[0] : ((RUT.TEAM_PROMO || {})[p.card.promo] || {}).col ? RUT.TEAM_PROMO[p.card.promo].col[0] : '#4fb4ff'; this._mfx = { t0: this.t, n: m.n.toUpperCase(), p, C, tr: [], x: p.x, y: p.y }; }
    if (!this.headless && this.hx >= 35) this.say(String(p.name || p.card.name).toUpperCase() + ': ' + m.n.toUpperCase()); /* v476: nothing on the screen after the start, only the move */
    else if (!this.headless) { const T = p.card.promo === 'potl' ? { a: ((p.card.potl || {}).col || ['#c9f4ff'])[0], b: '#0b0b14' } : { a: '#3fa0ff', b: '#071a4a' }; this._smFx = { t0: this.t, name: m.n, who: p.name || p.card.name, ps: m.ps, p, T }; this.fx({ type: 'ring', x: p.x, y: p.y, life: 0.7, color: T.a }); if (m.ps) this.psIcon(p, m.ps, 1.8); this.say(String(p.name || p.card.name).toUpperCase() + ': ' + m.n.toUpperCase()); }
    this.smStats = this.smStats || {}; this.smStats[m.k] = (this.smStats[m.k] || 0) + 1; this.smStep(ti, S);
  };
  /** A shot of a moment: the stick picks the corner, else the far one (near = the near one). */
  const k9 = k => k === 'outs';
  P.smShot = function (S, type, o) {
    const p = S.p, X = this.smCtx(p), A = this.smAim(p); if (this.hx >= 31 && X.dg > (S.lx ? 40 : this.hx >= 32 ? 30 : 28)) { const q = this.hx >= 32 ? this.smAny(p, X, 'thru') : null; if (q) { this.pass(p, q, true, { power: 0.7, _lk: 1 }); this.ball.sure = true; this.ball._sureT = 0; } this.smEnd(p.team); return; } /* too far out to shoot: he plays the killer pass instead */ o = o || {}; if (this.hx >= 32) { p.cool.kick = 0; p.skill = null; p.cool.skillcd = 0; } let side = o.near ? X.sd : -X.sd; if (X.wide < 2.5 && X.gk) side = X.gk.y > PH2 ? -1 : 1; if (A.l && Math.abs(A.y) > 0.55 && !o.near) side = Math.sign(A.y);
    const ty = PH2 + side * (GOAL_HALF - (o.near ? 0.55 : 0.5)); if (S.ok) this.shoot(p, 0, o.pow || 0.9, null, { auto: true, assist: 'full', type, ty, onFrame: true, long: !!o.long, gte: 2 }); else this.shoot(p, side * 0.8, o.pow || 0.9, null, { auto: true, assist: 'full', type });
    if (this.hx >= 29 && this.ball.shot && this.ball.shot.by === p) { const b = this.ball, h = b.shot; h.sm = S.ok ? 1 : 2; h.far9 = false; if (this.hx >= 41 && S.my) { S.ok = S.lx ? true : this.rng() < 0.95; h.sm = S.ok ? 3 : 2; if (S.ok) { const fin = b.trailType === 'finesse', z = type === 'finesse' ? 3.2 : type === 'low' ? 0.35 : type === 'chip' ? 2.4 : type === 'power' ? 2.9 : 1.6, sg = Math.sign(ty - PH2) || 1; h.gd = { x: X.gx, d: X.d, y: PH2 + sg * (GOAL_HALF - 0.62), z, L: Math.max(4, X.gX), c: type === 'finesse' ? sg * clamp(X.gX * 0.16, 1, 4) : k9(S.k) ? -sg * clamp(X.gX * 0.1, 0.5, 2.2) : 0 }; h.aimY = h.gd.y; h.curl = 0; b.kn = 0; h.kn = null; } } this._smLast = { t: this.t, m: S.m, p, ok: S.ok, top: b.trailType === 'finesse' }; if (!S.ok) { const r = this.rng(), k = X.gk, w = Math.hypot(b.vx, b.vy), ty = r < 0.45 && k ? k.y : r < 0.8 ? PH2 + side * (GOAL_HALF + 0.8 + 2 * this.rng()) : null; if (ty != null) { const a = Math.atan2(ty - b.y, X.gx - b.x); b.vx = Math.cos(a) * w; b.vy = Math.sin(a) * w; b.spin *= 0.15; h.curl = 0; h.aimY = ty; if (r < 0.45) h.far9 = true; } } }      // v469: a perfect moment beats the keeper most of the time, a badly timed one rarely
    S.step = 9; S.ts = this.t;
  };
  P.smMark = function (S, had) { const b = this.ball; if (!had || b.owner || b.shot || b.last !== S.p && !(S.q && b.last === S.q) || !b.passTo || !b.passTo.p || b.passTo.p.team !== S.p.team || b.smP) return; if (S.pk == null) S.pk = this.rng() < 0.95 ? 1 : 0; if (S.pk) b.smP = { q: b.passTo.p, t0: this.t, until: this.t + 3.2 }; };
  P.smRun = function (p, x, y, T, K) { p._smGo = { x: clamp(x, 1.5, PITCH_W - 1.5), y: clamp(y, 1.5, PITCH_H - 1.5), until: this.t + T, K: K || 1, sm: 1 }; };
  P.smWin = function (S, car, r) { const p = S.p; if (this.ball.owner !== car || this.gkSafe(car) || car.isGK || dist(p, car) > r) return false; if (S.ok) { car.cool.stun = Math.max(car.cool.stun, 0.55); this.stats.tackles[p.team]++; this.giveBall(p); } return true; };
  /** v472 (JODIO: "the moment never does anything"): the man he saw has moved while you clicked? Then the next best one gets it. A pass is always a pass. */
  P.smAny = function (p, X, k) {
    if (this.hx < 32) return null; const far = k === 'hook' || k === 'swi', box = k === 'cross', want = k === 'wall' ? 10 : far ? 34 : k === 'ping' ? 20 : 17;
    return this.smMan(p, X, (q, l) => l > 3.5 && l < (far || box ? 75 : 45), (q, l) => box ? -Math.hypot((X.gx - q.x) * X.d - 9, q.y - PH2) : (q.x - p.x) * X.d * 0.35 + Math.min(7, this.smFree(q)) - Math.abs(l - want) * 0.35 - (far ? 0 : 3 * this.laneBlocked(p, q, true)));
  };
  const SM_SHOT = /^(cutf|cutl|outs|fakes|far|knuck|low|near|chip|first|vol|head)$/;
  /** v482 (JODIO: "they should work 100% of the time"): a moment a person started is carried through. He cannot be robbed in the middle of it, a heavy touch comes back to him, and a defender or a keeper gets there. */
  P.smHelp = function (ti, S) {
    const p = S.p, b = this.ball; if (S.my == null) S.my = this.ctls[ti] ? 1 : 0; if (!S.my) return; p.cool.stun = 0; p.cool.fooled = 0; p._smMy = 1;
    if (S.m.on === 'o' && S.step !== 9) { if (b.owner === p) p._smS = this.t + 0.25; else if (!b.owner && (b.last === p || S.k !== 'push' && dist(p, b) < 2.6) && !b.shot && !b.passTo && S.k !== 'push' && dist(p, b) < 3.5 && b.z < 1.6) { p.cool.kick = 0; b.noPick = null; this.giveBall(p); } }
    if (b.shot || b.owner && b.owner.team === ti || !/^(inter|clear|tack|slide|reco|press|claim|sweep|smoth)$/.test(S.k)) return;
    const o = b.owner, tx = o ? o.x + o.vx * 0.2 : b.x + b.vx * 0.25, ty = o ? o.y + o.vy * 0.2 : b.y + b.vy * 0.25, d = len(tx - p.x, ty - p.y); if (d < 14) S.near = 1;
    if (o && (this.gkSafe(o) || o.isGK)) return; if (d > (o ? 1.5 : 1.1)) { const v = Math.min(14, d * 8 + 2), q = 0.45; p.vx += ((tx - p.x) / d * v - p.vx) * q; p.vy += ((ty - p.y) / d * v - p.vy) * q; p.sprinting = true; }
  };
  /** v482: a moment's pass: no opponent touches it, and it comes down at the feet of the man it is meant for. 5 in 100 can be cut out like any other pass. */
  P.smHome = function () {
    const b = this.ball, P9 = b.smP, q = P9.q; if (b.owner || b.shot || this.t > P9.until || b.passTo && b.passTo.p !== q || q.cool.stun > 0.6) { if (b.owner || b.shot || this.t > P9.until) b.smP = null; return; }
    const d = dist(q, b), sp = Math.max(6, Math.hypot(b.vx, b.vy)), tt = clamp(d / sp, 0.08, 1.6); if (d < 2 && b.z < 2.1 || d < 1.3 && b.z < 2.8) { b.smP = null; b.noPick = null; q.cool.kick = 0; this.giveBall(q); return; }
    if (this.t - P9.t0 > 0.12) { const X = q.x + q.vx * tt * 0.8, Y = q.y + q.vy * tt * 0.8, l = len(X - b.x, Y - b.y) || 1, v = Math.max(sp, 9), k = d < 9 ? 0.3 : 0.1; b.vx += ((X - b.x) / l * v - b.vx) * k; b.vy += ((Y - b.y) / l * v - b.vy) * k; if (b.z > 0.6) { const w = (0.7 - b.z) / tt + 4.905 * tt; b.vz += (w - b.vz) * 0.25; } }
    if (d < 14) q._smGo = { x: clamp(b.x + b.vx * tt * 0.6, 1.5, PITCH_W - 1.5), y: clamp(b.y + b.vy * tt * 0.6, 1.5, PITCH_H - 1.5), until: this.t + 0.06, K: 1.1 };
  };
  /** v482: where a moment's shot goes: a corner that fits the kind of shot, reached exactly. The bend of a curler is drawn into the path; 5 in 100 go wrong on purpose. */
  P.smGuide = function () {
    const b = this.ball, g = b.shot && b.shot.gd; if (!g || b.owner || b.inNet != null) return; const rem = (g.x - b.x) * g.d; if (rem < 0.6) return; const sp = Math.max(14, Math.hypot(b.vx, b.vy)), tt = rem / Math.max(8, Math.abs(b.vx)), u = clamp(rem / g.L, 0, 1);
    const y = g.y + g.c * u * u * 0.5, vy = (g.y - b.y) / tt - g.c * u * (1 - u) * 1.2 / Math.max(0.15, tt); b.vy += (vy - b.vy) * 0.35; if (rem < 7) b.vy += ((g.y - b.y) / tt - b.vy) * 0.5; b.vx = g.d * Math.max(Math.abs(b.vx), 13);
    b.vz = clamp((g.z - b.z) / tt + 4.905 * tt, -14, 13); b.spin = 0; b.tspin = 0; b.sm9 = this.t;
  };
  /** v482: the move you SEE inside a moment is the one he is known for: [when he cuts inside, when he goes outside, when he turns away]. Drawing only. */
  const SM_OWN = { 'Michael Olise': ['dropshoulder', 'croqueta', 'croqueta'], 'Lamine Yamal': ['dropshoulder', 'double', 'croqueta'], 'Lionel Messi': ['dropshoulder', 'dropshoulder', 'croqueta'], 'Vinícius Jr.': ['elastico', 'double', 'spin'], 'Kylian Mbappé': ['double', 'stepover', 'dropshoulder'], 'Cristiano Ronaldo': ['double', 'double', 'spin'], 'Jérémy Doku': ['stepover', 'double', 'spin'], 'Khvicha Kvaratskhelia': ['fakecut', 'elastico', 'dropshoulder'], 'Ousmane Dembélé': ['double', 'stepover', 'croqueta'], 'Jamal Musiala': ['croqueta', 'dropshoulder', 'croqueta'], 'Pedri': ['dropshoulder', 'croqueta', 'croqueta'], 'Vitinha': ['dropshoulder', 'croqueta', 'spin'], 'Jude Bellingham': ['dropshoulder', 'stepover', 'spin'], 'Désiré Doué': ['elastico', 'croqueta', 'spin'], 'Mohamed Salah': ['fakecut', 'stepover', 'spin'], 'Bukayo Saka': ['fakecut', 'stepover', 'dropshoulder'], 'Phil Foden': ['croqueta', 'dropshoulder', 'spin'], 'Cole Palmer': ['dropshoulder', 'stepover', 'dropshoulder'], 'Rayan Cherki': ['elastico', 'double', 'croqueta'], 'Raphinha': ['elastico', 'stepover', 'spin'], 'Luis Díaz': ['stepover', 'elastico', 'spin'], 'Eberechi Eze': ['croqueta', 'elastico', 'spin'], 'Bernardo Silva': ['dropshoulder', 'croqueta', 'spin'], 'Allan Saint-Maximin': ['elastico', 'double', 'spin'], 'Martin Ødegaard': ['dropshoulder', 'croqueta', 'croqueta'], 'Leroy Sané': ['fakecut', 'stepover', 'spin'], 'Frenkie de Jong': ['dropshoulder', 'croqueta', 'spin'] };
  P.smOwn = function (p, i) { const o = SM_OWN[p.card.name]; return o ? o[i] : null; };
  const SM_DRIB = { push: 1, turn: 1, pause: 1, hold: 1, carry: 1 };
  P.smStep = function (ti, S) { if (this.hx < 41) return this.smStep0(ti, S); const o = this.ball.owner, had = o && (o === S.p || o === S.q); this.smHelp(ti, S); this.smStep0(ti, S); if (S.my) this.smMark(S, had); };
  P.smStep0 = function (ti, S) {
    const p = S.p, b = this.ball, k = S.k, t = this.t - S.t0, has = b.owner === p, end = () => this.smEnd(ti); if (!(this.hx >= 41 && S.my) && p.cool.stun > 0 || t > 4.5 || this.hx >= 36 && this.ctls[ti] && this.t - S.g0 > (this.hx >= 38 ? (S.auto && !this.net ? 1.9 : 2.4) : S.auto && !this.net ? 1.1 : 1.4)) { end(); return; } /* v477 (JODIO): name and move together never take more than 3 seconds */ if (S.step === 9) { if (this.t - S.ts > 0.35) end(); return; }
    if (S.tm && S.tm.wait) {      // the ring closes first; he keeps the ball close and keeps moving
      if (!has) { end(); return; } p._smS = this.t + 0.1; if (S.tm.p == null) { const K9 = this.hx >= 32 && SM_MAX[k] && this.players.find(q => q.isGK && q.team !== ti && dist(q, p) < 3.2); if (t < S.tm.T && !K9) return; S.ok = this.rng() < 0.4; } S.tm.wait = 0; if (S.tm.p == null) S.tm.p = 1; S.t0 = S.ts = this.t; if (this.hx >= 32 && SM_DRIB[k]) S.arm = this.t; this.smStep(ti, S); return;
    }
    if (S.arm != null) { const X = this.smCtx(p);      // v472: a dribble waits until the man is really in front of him (at most a second), then it happens
      if (!has) { end(); return; } p._smS = this.t + 0.1; if (k !== 'carry' && X.o1 > 3.4 && this.t - S.arm < (this.hx >= 38 ? 0.6 : this.hx >= 36 ? 0.3 : 1) && X.o) { const l = X.o1 || 1; X.o.vx += (p.x - X.o.x) / l * 0.25; X.o.vy += (p.y - X.o.y) / l * 0.25; return; } S.arm = null; S.t0 = S.ts = this.t; S.big = 1; if (!this.headless && this.hx < 35) { this.fx({ type: 'ring', x: p.x, y: p.y, life: 0.6, color: '#ffd36a' }); if (X.o && X.o1 < 6) this.fx({ type: 'text', x: X.o.x, y: X.o.y - 3, text: 'BEATEN!', color: '#ffe14a', life: 1 }); } this.smStep(ti, S); return;
    }
    const X = this.smCtx(p), go = (T, K, x, y) => { if (S.big) { T += 0.25; K = Math.max(K, 1.3); this.players.forEach(q => { if (q.team !== ti && !q.isGK && !q.dummy && dist(q, p) < 4) q.cool.stun = Math.max(q.cool.stun, 0.9); }); } p._cut = { x, y, until: this.t + T }; p._burst = this.t + T + (S.big ? 0.9 : 0.5); p._burstK = K; p.sprinting = true; }, fool = (r, s) => this.players.forEach(q => { if (q.team !== ti && !q.isGK && !q.dummy && dist(q, p) < r) q.cool.stun = Math.max(q.cool.stun, s); });
    const pass = (q, th, o) => { b.sure = false; this.pass(p, q, th, Object.assign({ _lk: 1 }, o)); if (S.ok) { b.sure = true; b._sureT = 0; } S.step = 9; S.ts = this.t; };
    switch (k) {
      case 'push': {      // knock, run, knock again: this is the one Mbappé does
        if (has && (S.step === 0 || this.t - S.ts > 0.3)) { if (S.n >= (S.my ? 1 : 2)) { go(0.35, 1.12, p.fx, p.fy); S.step = 9; S.ts = this.t; return; } const w = this.smWay(p, X, S.n ? 0.75 : 1.2); if (S.n && w.r < 4) { S.step = 9; S.ts = this.t; return; } if (!S.n) fool(3.4, 0.45); const D = (S.n ? 9.5 : 7) + 2.5 * nrm(p.card.sub.sprintSpeed); this.kick(p, w.x * (2 + 1.02 * D), w.y * (2 + 1.02 * D), 0, 0, null); p.cool.kick = 0; b.noPickT = 0.14; p.cool.rush = 1.7; p.sprinting = true; S.n++; S.step = 1; S.ts = this.t; S.w = w; return; }
        if (!b.owner) { this.smRun(p, b.x + b.vx * 0.3, b.y + b.vy * 0.3, 0.12, 1.14); if (this.t - S.ts > 0.35 && dist(p, b) < (S.my ? 2.6 : 1.7)) this.giveBall(p); else if (S.my && this.t - S.ts > 0.5) { const l = dist(p, b) || 1; b.vx += ((p.x - b.x) / l * 3 + p.vx - b.vx) * 0.12; b.vy += ((p.y - b.y) / l * 3 + p.vy - b.vy) * 0.12; } } else if (!has) end(); return; }
      case 'carry': if (S.my && has && t > 0.2 && (Math.abs(p.y - PH2) > PH2 - 5 && (p.y - PH2) * p.fy > 0 || X.gX < 7)) { end(); return; } if (!has) { if (t > 0.3) end(); return; } p._smS = this.t + 0.1; p._burst = this.t + 0.2; p._burstK = S.big ? 1.32 : 1.1; p.sprinting = true; if (!S.step) { S.step = 1; const w = this.smWay(p, X, 0.7); go(0.3, 1.1, w.x, w.y); } if (t > 2.1) end(); return;
      case 'turn': if (!S.step) { if (!has) { end(); return; } const w = this.smWay(p, X, 1.6), s = X.o && (X.o.x - p.x) * -p.fy + (X.o.y - p.y) * p.fx > 0 ? -1 : 1; S.w = w; S.step = 1; S.ts = this.t; p.cool.skillcd = 0; if (this.skill(p, S.n % 2 ? 'roll' : X.o1 < 1.7 ? 'roll' : 'feint', p.fx, p.fy, true) && p.skill) { p.skill.side = s; p.skill.look = this.smOwn(p, 2); p.skill.smart = 1; } return; } if (!has) { end(); return; } p._smS = this.t + 0.1; if (this.t - S.ts > 0.34) { fool(3.2, 0.6); p.skill = null; go(0.45, 1.1, S.w.x, S.w.y); S.step = 9; S.ts = this.t; } return;
      case 'pause': if (!has) { end(); return; } p._smS = this.t + 0.1; if (t < 0.38) { p.vx *= 0.86; p.vy *= 0.86; p._smGo = { x: p.x, y: p.y, until: this.t + 0.05, K: 0, sm: 1 }; if (X.o && X.o1 < 4.5) { X.o.vx *= 0.9; X.o.vy *= 0.9; } return; } { const w = this.smWay(p, X, 1.1); fool(3.8, 0.42); go(0.7, 1.14, w.x, w.y); S.step = 9; S.ts = this.t; } return;
      case 'hold': if (!has) { end(); return; } p._smS = this.t + 0.1; if (X.o1 < 1.25 && X.o) { const l = X.o1 || 1; X.o.vx += (X.o.x - p.x) / l * 0.7; X.o.vy += (X.o.y - p.y) / l * 0.7; } if (S.big && t > 0.9) { const w = this.smWay(p, X, 1.5); go(0.45, 1.3, w.x, w.y); S.step = 9; S.ts = this.t; return; } if (t > 2) end(); return;
      case 'cutf': case 'cutl': case 'outs': case 'fakes': {
        if (!has) { end(); return; } p._smS = this.t + 0.1;
        if (!S.step) { S.step = 1; S.ts = this.t; const inn = k === 'cutf' || k === 'cutl' || k === 'fakes' && X.wide > 5, A = this.smAim(p); let sy = inn ? -X.sd : X.sd; if (k === 'fakes' && A.l && Math.abs(A.y) > 0.4) sy = Math.sign(A.y); const w = { x: X.d * (k === 'outs' ? 0.86 : 0.34), y: sy * (k === 'outs' ? 0.5 : 0.94) }, l = len(w.x, w.y); S.w = { x: w.x / l, y: w.y / l }; p.cool.skillcd = 0; const s = p.fx * S.w.y - p.fy * S.w.x > 0 ? 1 : -1; if (this.skill(p, 'feint', p.fx, p.fy, true) && p.skill) { p.skill.side = -s; p.skill.look = this.smOwn(p, k === 'outs' ? 1 : 0); p.skill.dur = 0.44; p.skill.cut = 1; p.skill.smart = 1; } return; }
        if (S.step === 1 && this.t - S.ts > 0.3) { S.step = 2; S.ts = this.t; p.skill = null; fool(3.4, 0.6); go(k === 'outs' ? 0.55 : 0.4, 1.08, S.w.x, S.w.y); return; }
        if (S.step === 2 && S.tm ? S.tm.p != null && this.t - S.ts > 0.1 || t > S.tm.T : S.step === 2 && this.t - S.ts > (k === 'outs' ? 0.5 : 0.34)) { if (S.tm && S.tm.p == null) { S.tm.p = 1; S.ok = this.rng() < 0.4; } this.smShot(S, k === 'cutf' ? 'finesse' : k === 'fakes' ? (X.dg > 17 ? 'finesse' : 'low') : 'low', { pow: k === 'cutl' ? 0.95 : 0.88 }); } return; }
      case 'far': if (!has) { end(); return; } this.smShot(S, S.m.ps === 'Finesse Shot' ? 'finesse' : 'power', { pow: 1 }); return;
      case 'knuck': if (!has) { end(); return; } this.smShot(S, 'power', { pow: 1 }); if (b.shot) { b.spin = 0; b.trailType = 'pinged'; b.kn = 1; } return;
      case 'low': if (!has) { end(); return; } this.smShot(S, 'low', {}); return;
      case 'near': if (!has) { end(); return; } this.smShot(S, 'low', { near: 1, pow: 0.96 }); return;
      case 'chip': if (!has) { end(); return; } this.smShot(S, 'chip', { pow: 0.7 }); return;
      case 'thru': { if (!has) { end(); return; } const q = SMT.thru(this, p, X) || this.smAny(p, X, 'thru'); if (!q) { end(); return; } pass(q, true, { power: 0.7 }); return; }
      case 'triv': { if (!has) { end(); return; } const q = SMT.thru(this, p, X) || SMT.ping(this, p, X) || this.smAny(p, X, 'triv'); if (!q) { end(); return; } pass(q, false, { power: 0.55, triv: 1 }); return; }
      case 'ping': { if (!has) { end(); return; } const q = SMT.ping(this, p, X) || this.smAny(p, X, 'ping'); if (!q) { end(); return; } pass(q, false, { power: 0.95 }); return; }
      case 'hook': case 'swi': { if (!has) { end(); return; } const q = SMT[k](this, p, X) || this.smAny(p, X, k); if (!q) { end(); return; } this.pass(p, q, false, { lob: true, power: 0.75, _lk: 1, str: 1 }); S.step = 9; S.ts = this.t; return; }
      case 'cross': case 'crosse': { if (!has) { end(); return; } if (!S.step) { const q = SMT.box(this, p, X) || this.smAny(p, X, 'cross'); if (!q) { end(); return; } let x = X.gx - X.d * 8.5; if (X.off != null && (x - X.off) * X.d > 0 && (p.x - X.off) * X.d < 0) x = X.off + X.d * 1.5; S.q = q; S.x = x; S.y = PH2 - X.sd * 2; S.step = 1; S.ts = this.t; q._lkRun = { x, y: S.y, until: this.t + 2 }; if (!this.headless) this.shout(p, 'GO!', '#ffd45a'); return; } if (this.t - S.ts < 0.32) return; const q = S.q; this.pass(p, q, false, { lob: true, power: 0.85, at: { x: S.x, y: S.y }, whip: 1.1, _lk: 1 }); b.passTo = { p: q, x: S.x, y: S.y, hv: true }; if (S.ok) { b.sure = true; b._sureT = 0; q._lkHd = this.t + 3; q._lkB = this.t + 3; } q._lkRun = { x: S.x, y: S.y, until: this.t + 2 }; S.step = 9; S.ts = this.t; return; }
      case 'cutb': { if (!has) { end(); return; } p._smS = this.t + 0.1; if (!S.step) { S.step = 1; S.q = SMT.box(this, p, X) || this.smAny(p, X, 'cross'); if (!S.q) { end(); return; } fool(2.6, 0.4); const w = { x: X.d * 0.95, y: X.sd * 0.1 }; go(clamp((X.gX - 6) / 9, 0.2, 0.9), 1.1, w.x, w.y); S.T = clamp((X.gX - 6) / 9, 0.2, 0.9); S.q._lkRun = { x: X.gx - X.d * 11, y: PH2 + X.sd * 1.5, until: this.t + 2 }; return; } if (t < S.T) return; const q = S.q; S.q._lkB = this.t + 3; pass(q, false, { power: 0.6 }); return; }
      case 'wall': { if (!S.step) { if (!has) { end(); return; } const q = SMT.wall(this, p, X) || this.smAny(p, X, 'wall'); if (!q) { end(); return; } S.q = q; S.step = 1; S.ts = this.t; this.pass(p, q, false, { power: 0.45, _lk: 1 }); b.sure = true; b._sureT = 0; const far = X.off == null ? p.x + X.d * 15 : X.off + X.d * 7; p._lkRun = { x: clamp(far, 6, PITCH_W - 6), y: clamp(p.y + (PH2 - p.y) * 0.35, 5, PITCH_H - 5), until: this.t + 3 }; p._lkSp = this.t + 3; return; } const q = S.q; if (S.step === 1) { if (b.owner === q) { q.cool.kick = 0; S.step = 9; S.ts = this.t; p._lkRun = null; this.pass(q, p, true, { power: 0.6, _lk: 1 }); if (S.ok) { b.sure = true; b._sureT = 0; } fool(2.5, 0.3); } else if (b.owner || this.t - S.ts > 2) { p._lkRun = null; end(); } } return; }
      case 'first': case 'vol': case 'head': { if (has) { if (k === 'head' && b.airZ > 1) this.shoot(p, 0, 0.95, null, { auto: true, assist: 'full', type: 'header', onFrame: S.ok, gte: S.ok ? 2 : 0 }), S.step = 9, S.ts = this.t; else this.smShot(S, k === 'vol' && b.airZ > 0.4 ? 'volley' : 'low', { pow: 0.95 }); return; } if (b.owner || b.shot || !(b.passTo && b.passTo.p === p)) { end(); return; } const T = b.passTo; this.smRun(p, dist(p, b) < 6 ? b.x + b.vx * 0.2 : T.x, dist(p, b) < 6 ? b.y + b.vy * 0.2 : T.y, 0.12, 1.1); if (dist(p, b) < 1.9 && b.z < 2.9) this.giveBall(p); return; }
      case 'run': case 'runb': case 'rune': case 'drop': { if (S.step) { if (t > 2.2 || b.owner && b.owner.team !== ti) end(); return; } S.step = 1; const car = b.owner; let x, y; if (k === 'drop' && car) { const l = dist(p, car) || 1, s = Math.min(l, 11) / l; x = car.x + (p.x - car.x) * s; y = car.y + (p.y - car.y) * s; } else if (k === 'run') { x = X.gx - X.d * 11; y = p.y + (PH2 - p.y) * 0.4; } else { x = X.gx - X.d * (k === 'rune' ? 6 : 13); y = k === 'rune' && car ? PH2 + (Math.sign(car.y - PH2) || 1) * 3 : PH2 + (p.y > PH2 ? 4 : -4); } p._lkRun = { x: clamp(x, 4, PITCH_W - 4), y: clamp(y, 4, PITCH_H - 4), until: this.t + 2.4 }; p._lkSp = this.t + 2.4; p._lkB = this.t + 5; return; }
      case 'tack': case 'slide': case 'reco': case 'press': { const car = b.owner; if (!car || car.team === ti || car.isGK) { if (!car && dist(p, b) < 1.6 && b.z < 1.2 && S.ok) this.giveBall(p); if (has || car && (!S.my || car.team === ti || car.isGK) || t > (S.my ? 2.6 : 1)) end(); return; } if (S.my && dist(p, car) < 11) car.cool.kick = Math.max(car.cool.kick, 0.2); const T = S.my ? 3 : k === 'reco' ? 3 : k === 'press' ? 1.9 : 0.8; if (t > T) { end(); return; } this.smRun(p, car.x + car.vx * 0.18, car.y + car.vy * 0.18, 0.12, k === 'reco' ? 1.2 : 1.14); if (dist(p, car) < (k === 'slide' ? 2.7 : this.hx >= 31 ? 2.5 : 1.75)) { if (k === 'slide') p.cool.slide = 0.7; else { p.tackleT = 0.4; p._tv = 1; } this.ev('tk', p, { car }); this.smWin(S, car, 3); if (!S.ok) p.cool.stun = 0.35; S.step = 9; S.ts = this.t; } return; }
      case 'block': { const car = b.owner; if (!S.step) { S.step = 1; p._lkD = this.t + 2.6; } if (t > 2.6 || has || car && car.team === ti) { end(); return; } const s = car || b, own = X.d > 0 ? 0 : PITCH_W, l = len(own - s.x, PH2 - s.y) || 1; this.smRun(p, s.x + (own - s.x) / l * 2, s.y + (PH2 - s.y) / l * 2, 0.12, 1.1); if (b.shot && !car && dist(p, b) < 1.7 && b.z < 1.9 && S.ok && b.last && b.last.team !== ti) { b.shot = null; const a = Math.atan2(b.y - PH2, (b.x - own)) + (this.rng() - 0.5) * 1.2; b.vx = Math.cos(a) * 7; b.vy = Math.sin(a) * 7; b.vz = 2.2; b.last = p; b.passTo = null; if (!this.headless) this.fx({ type: 'text', x: p.x, y: p.y - 2.4, text: 'BLOCKED!', color: '#9fe0ff', life: 0.9 }); S.step = 9; S.ts = this.t; } return; }
      case 'inter': case 'clear': { if (b.owner) { if (S.my && b.owner.team !== ti && !b.owner.isGK && t < 2.3) { const car = b.owner; if (dist(p, car) < 6) car.cool.kick = Math.max(car.cool.kick, 0.2); if (dist(p, car) < 2.5) { p.tackleT = 0.4; p._tv = 1; this.ev('tk', p, { car }); this.smWin(S, car, 3); S.step = 9; S.ts = this.t; } return; } end(); return; } const q = this.smMeet(p); if (dist(p, b) < (S.ok ? S.my ? 3.8 : this.hx >= 31 ? 3 : 2.1 : 1) && b.z < (k === 'clear' ? 3.1 : 2.4)) { b.passTo = null; b.sure = false; this.giveBall(p); if (k === 'clear' && X.o1 < 4) { this.kick(p, X.d * 17, (p.y > PH2 ? 1 : -1) * 5, 7, 0, null); b.passTo = null; } S.step = 9; S.ts = this.t; return; } const g = q || b; this.smRun(p, g.x, g.y, 0.12, 1.18); if (t > (S.my ? 2.3 : 1.8)) end(); return; }
      case 'star': case 'finger': case 'reflx': case 'para': { if (S.my && b.shot && b.shot.team !== ti && !b.shot.pen && !(b.shot.gd) && !S.sv) { S.sv = 1; if (this.rng() < 0.95) b.shot.far9 = true; } /* v482: he gets there */ p._smK = this.t + 0.1; p._smKk = k; if (t > 2.8 || b.owner && b.owner.team === ti) end(); return; }
      case 'claim': case 'sweep': case 'smoth': { if (b.owner) { end(); return; } const q = k === 'claim' ? b : this.smMeet(p) || b; this.smRun(p, q.x, q.y, 0.12, 1.15); if (dist(p, b) < 2.2 && b.z < 3.3 && (S.ok || dist(p, b) < 1)) { b.shot = null; this.giveBall(p); S.step = 9; S.ts = this.t; } if (t > 2.2) end(); return; }
      case 'roll': { if (!has) { end(); return; } const q = this.smMan(p, X, (q, l) => l > 7 && l < 36 && this.smFree(q) > 4 && !this.laneBlocked(p, q, true), q => this.smFree(q)); if (!q) { end(); return; } pass(q, false, { power: 0.4 }); return; }
      case 'throw': case 'punt': { if (!has) { end(); return; } const q = SMF[k === 'throw' ? 'thr' : 'pnt'](this, p, X); if (!q) { end(); return; } this.pass(p, q, false, { lob: true, power: 0.8, _lk: 1, str: 1 }); S.step = 9; S.ts = this.t; return; }
    }
    end();
  };
  /** The offer on your screen (on a phone it is the DRIBBLE button instead), and the name when it happens. */
  /** v479 (JODIO): the special effect of a moment: a pillar of light, a gold star that bursts, and a streak of light behind him while he does it. under = on the grass, else over the players. */
  P.momFx = function (ctx, under) {
    const F = this._mfx, pr = this.proj; if (!F || !pr) return; const a = this.t - F.t0; if (a < 0 || a > 1.7 || this.phase === 'replay') { this._mfx = null; return; } const s0 = pr(F.x, F.y, 0), s = pr(F.p.x, F.p.y, 0); if (s.x < -900 || s0.x < -900) return; const K = s0.k || 8;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (under) {
      const T = F.tr, L = T[T.length - 1]; if (!L || Math.hypot(L.x - F.p.x, L.y - F.p.y) > 0.25) { T.push({ x: F.p.x, y: F.p.y, t: this.t }); if (T.length > 26) T.shift(); }
      for (let i = 1; i < T.length; i++) { const f = clamp(1 - (this.t - T[i].t) / 0.55, 0, 1) * clamp((1.7 - a) * 3, 0, 1); if (f <= 0) continue; for (const [z, w, c] of [[0.35, 5, F.C], [0.95, 3.4, '#ffd36a'], [0.65, 1.3, '#ffffff']]) { const u = pr(T[i - 1].x, T[i - 1].y, z), v = pr(T[i].x, T[i].y, z); ctx.globalAlpha = 0.6 * f; ctx.strokeStyle = c; ctx.lineWidth = w * f; ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(v.x, v.y); ctx.stroke(); } }
      const b = clamp(1 - a / 0.6, 0, 1); if (b > 0) { const w = K * (0.35 + 1.1 * b), h = K * 9 * Math.min(1, a * 9), g = ctx.createLinearGradient(0, s0.y, 0, s0.y - h - 1); g.addColorStop(0, F.C); g.addColorStop(0.5, F.C); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.globalAlpha = 0.65 * b; ctx.fillRect(s0.x - w / 2, s0.y - h, w, h); ctx.globalAlpha = 0.85 * b; const g2 = ctx.createLinearGradient(0, s0.y, 0, s0.y - h * 0.8 - 1); g2.addColorStop(0, 'rgba(255,255,255,.85)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g2; ctx.fillRect(s0.x - w * 0.14, s0.y - h * 0.8, w * 0.28, h * 0.8); }
    } else {
      const c = pr(F.x, F.y, 1.1), u = clamp(a / 0.5, 0, 1); if (u < 1) { const R = K * (1.2 + 2.6 * Math.sqrt(u)), r = R * 0.12; ctx.globalAlpha = 1 - u; ctx.translate(c.x, c.y); ctx.rotate(u * 0.8); for (const [q, col] of [[1, '#ffd36a'], [0.6, '#ffffff']]) { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 8; i++) { const l = (i % 2 ? r : R) * q, w = i * Math.PI / 4; ctx.lineTo(Math.cos(w) * l, Math.sin(w) * l); } ctx.closePath(); ctx.fill(); } ctx.rotate(-u * 0.8); ctx.translate(-c.x, -c.y); }
      const v = clamp(a / 0.9, 0, 1); if (v < 1) for (let i = 0; i < 14; i++) { const w = i * 2.399, l = K * (0.6 + (2.2 + (i % 4) * 0.7) * (1 - (1 - v) * (1 - v))), x = c.x + Math.cos(w) * l, y = c.y + Math.sin(w) * l * 0.75 + K * 1.6 * v * v, z = Math.max(0.6, K * 0.2 * (1 - v)); ctx.globalAlpha = 1 - v; ctx.fillStyle = i % 3 ? F.C : '#ffe9a8'; ctx.save(); ctx.translate(x, y); ctx.rotate(0.785 + v * 4); ctx.fillRect(-z, -z, z * 2, z * 2); ctx.restore(); }
    }
    if (!under && F.n) { const g = clamp(a / 0.12, 0, 1), o = clamp((1.7 - a) * 3, 0, 1), sz = Math.min(15, 300 / F.n.length) * (1.35 - 0.35 * g), w = F.n.length * sz * 0.66, x = clamp(s.x, w / 2 + 8, VIEW_W - w / 2 - 8), y = Math.max(40, s.y - K * 5.2 - 14); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = o * 0.82; ctx.fillStyle = '#0a0f22'; ctx.fillRect(x - w / 2 - 7, y - sz * 0.72, w + 14, sz * 1.44); ctx.fillStyle = F.C; ctx.fillRect(x - w / 2 - 7, y + sz * 0.72, (w + 14) * g, 1.8); ctx.globalAlpha = o; this.fcText(ctx, F.n, x, y + 0.8, '#ffd36a', 'center', sz, 800); }
    ctx.restore();
  };
  /** The small line under your man while a moment fits: which button, and which one. */
  P.momHint = function (ctx) {
    if (this.hx < 38 || this.lkTouch || !this.proj) return; const c = this.ctls[this.net ? this.net.me : Math.max(0, this.human || 0)]; if (!c || !c.controlled) return; if (this._mhT == null || Math.abs(this.t - this._mhT) > 0.12) { this._mhT = this.t; const q = this.trigReady(c); this._mh = q && q.o || null; } const o = this._mh; if (!o || this.smR && this.smR[c.team]) return;
    const s = this.proj(o.p.x, o.p.y, 0); if (s.x < -900) return; const K9 = RUT.Keys && RUT.Keys.cur ? RUT.Keys.cur() : {}, k = this.ctls.some(q => q && q.pad) ? 'R3' : String(K9.sig || 'KeyQ').replace(/^Key|^Digit/, '').toUpperCase(), t = o.m.n.toUpperCase(), y = Math.round(s.y + 24), W = 12 + k.length * 4, x = Math.round(s.x - (W * 2 + 6 + t.length * 3.3) / 2);
    ctx.save(); for (let i = 0; i < 2; i++) { const X = x + i * (W + 2); ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.roundRect(X, y - 6, W, 12, 3); ctx.fill(); this.fcText(ctx, k, X + W / 2, y + 0.6, '#1a0e00', 'center', 8.4, 800); } this.fcText(ctx, t, x + W * 2 + 7, y + 0.6, '#ffffff', 'left', 7, 800); ctx.restore();
  };
  /** v469: the combination of a moment, then the ring that closes on SHOOT. */
  P.smKeys = function (ctx, o) {
    const me = this.net ? this.net.me : this.human, S = this.smR && this.smR[me], touch = !!this.lkTouch, pad = this.ctls.some(c => c && c.pad), H9 = this._smHit, col = q => q && q.card.promo === 'potl' ? ((q.card.potl || {}).col || ['#c9f4ff'])[0] : q && ((RUT.TEAM_PROMO || {})[q.card.promo] || {}).col ? RUT.TEAM_PROMO[q.card.promo].col[0] : '#5fb4ff';
    if (o && this.hx >= 34) {
      const w = 196, x = VIEW_W / 2 - w / 2, y = VIEW_H - 84, C = col(o.p), left = clamp((o.until - this.t) / Math.max(0.1, o.until - o.t0), 0, 1), K9 = RUT.Keys && RUT.Keys.cur ? RUT.Keys.cur() : {}, key = q => String(q || '').replace(/^Key|^Digit/, '').toUpperCase(); ctx.save(); ctx.fillStyle = 'rgba(6,10,24,.9)'; ctx.fillRect(x, y, w, 44); ctx.fillStyle = C; ctx.fillRect(x, y, w, 1.6); ctx.fillRect(x, y + 42.2, w * left, 1.8);
      this.fcText(ctx, (String(o.p.name || o.p.card.name).split(' ').slice(-1)[0] + ' · ' + o.m.n).toUpperCase(), VIEW_W / 2, y + 9, '#ffffff', 'center', Math.min(8.4, 230 / (o.m.n.length + 10)), 800);
      const chips = [[touch ? 'DRIBBLE x2' : pad ? 'R3 x2' : key(K9.auto || 'Space') + ' x2', 1]].concat(SM_MAX[o.m.k] ? [['SHOOT x2', 0]] : []), W = chips.map(q => Math.max(22, q[0].length * 5.4 + 12)), tw = W.reduce((a, b) => a + b, 0) + (chips.length - 1) * 6; let X = VIEW_W / 2 - tw / 2;
      chips.forEach((q, i) => { ctx.fillStyle = q[1] ? '#ffd36a' : '#3a4468'; ctx.beginPath(); ctx.roundRect(X, y + 17, W[i], 20, 5); ctx.fill(); this.fcText(ctx, q[0], X + W[i] / 2, y + 27.6, q[1] ? '#1a0e00' : '#ffffff', 'center', 8.6, 800); X += W[i] + 6; }); ctx.restore();
    } else if (o && o.seq && this.hx >= 30) {
      const n = o.seq.length, W = touch ? 40 : 50, K = 24, G = 5, ring = o.m.on === 'o' || o.m.on === 'g', w = Math.max(160, n * W + (n - 1) * G + 24), x = VIEW_W / 2 - w / 2, y = VIEW_H - 88, C = col(o.p), left = clamp((o.until - this.t) / Math.max(0.1, o.until - o.t0), 0, 1), x0 = VIEW_W / 2 - (n * W + (n - 1) * G) / 2; ctx.save(); ctx.fillStyle = 'rgba(6,10,24,.9)'; ctx.fillRect(x, y, w, 50); ctx.fillStyle = C; ctx.fillRect(x, y, w, 1.6); ctx.fillRect(x, y + 48.2, w * left, 1.8);
      this.fcText(ctx, (String(o.p.name || o.p.card.name).split(' ').slice(-1)[0] + ' · ' + o.m.n).toUpperCase(), VIEW_W / 2, y + 9, '#ffffff', 'center', Math.min(8.4, 230 / (o.m.n.length + 10)), 800); o.seq.forEach((v, i) => this.twoKey(ctx, x0 + i * (W + G), y + 17, W, K, v, i < o.i ? 'ok' : i === o.i ? 'cur' : '')); ctx.restore();
    } else if (o && o.seq && (!touch || o.acc || o.i >= o.seq.length)) {
      const n = o.seq.length, K = 24, G = 6, w = Math.max(150, (n + 1) * K + n * G + 40), x = VIEW_W / 2 - w / 2, y = VIEW_H - 88, C = col(o.p), left = clamp((o.until - this.t) / Math.max(0.1, o.until - o.t0), 0, 1), done = o.i >= n, bad = o.bad && this.t - o.bad < 0.3; ctx.save();
      ctx.fillStyle = 'rgba(6,10,24,.9)'; ctx.fillRect(x, y, w, 50); ctx.fillStyle = bad ? '#ff5b5b' : C; ctx.fillRect(x, y, w, 1.6); ctx.fillRect(x, y + 48.2, w * left, 1.8); this.fcText(ctx, (String(o.p.name || o.p.card.name).split(' ').slice(-1)[0] + ' · ' + o.m.n).toUpperCase(), VIEW_W / 2, y + 9, '#ffffff', 'center', Math.min(8.4, 230 / (o.m.n.length + 10)), 800);
      const x0 = VIEW_W / 2 - ((n + 1) * K + n * G + 16) / 2; o.seq.forEach((v, i) => { const ok = i < o.i, cur = i === o.i, X = x0 + i * (K + G), Y = y + 17; ctx.fillStyle = ok ? '#35d46b' : cur ? '#ffffff' : '#3a4468'; ctx.beginPath(); ctx.roundRect(X, Y, K, K, touch ? K / 2 : 5); ctx.fill(); const q = touch ? v % 6 : v % 4, ink = cur ? '#0a0c1c' : '#ffffff';
        if (touch || !this._lkArrow && !pad) this.fcText(ctx, (touch ? 'ABCDEF' : 'WASD')[q], X + K / 2, Y + K / 2 + 0.6, ink, 'center', 14, 800); else { ctx.save(); ctx.translate(X + K / 2, Y + K / 2); ctx.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][q]); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 1); ctx.lineTo(2, 1); ctx.lineTo(2, 7); ctx.lineTo(-2, 7); ctx.lineTo(-2, 1); ctx.lineTo(-6, 1); ctx.fill(); ctx.restore(); } });
      const X = x0 + n * (K + G), Y = y + 17, u = 0.5 + 0.5 * Math.sin(this.t * 14); ctx.globalAlpha = done ? 0.7 + 0.3 * u : 0.75; ctx.fillStyle = done ? '#ffd36a' : '#3a4468'; ctx.beginPath(); ctx.roundRect(X, Y, K + 16, K, 5); ctx.fill(); ctx.globalAlpha = 1; this.fcText(ctx, 'SHOOT', X + (K + 16) / 2, Y + K / 2 + 0.6, done ? '#1a0e00' : '#ffffff', 'center', 9.5, 800); ctx.restore();
    }
    const T = S && S.tm && S.tm.p == null ? S.tm : null, R = T || H9 && this.t - H9.t0 < 0.7 && this.t >= H9.t0 && H9.S; if (R && this.proj) {
      const P9 = T ? S.p : H9.p || this.ball, q = this.proj(P9.x, P9.y, 0.9), u = T ? clamp((this.t - T.t0) / T.T, 0, 1) : H9.u, r = v => 44 - 32 * v; ctx.save(); ctx.lineWidth = r(R.a) - r(R.b); ctx.strokeStyle = 'rgba(53,212,107,.65)'; ctx.beginPath(); ctx.arc(q.x, q.y, (r(R.a) + r(R.b)) / 2, 0, 6.283); ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = T ? '#ffffff' : H9.good ? '#35d46b' : '#ff5b5b'; ctx.beginPath(); ctx.arc(q.x, q.y, r(u), 0, 6.283); ctx.stroke(); if (T) this.fcText(ctx, this.hx >= 30 && !touch && !pad && !(RUT.Keys && RUT.Keys.mouseOn && !RUT.Keys.mouseOn()) ? 'RIGHT CLICK' : 'SHOOT', q.x, q.y - 52, '#ffd36a', 'center', 9, 800); ctx.restore();
    }
    if (H9) { const a = this.t - H9.t0; if (a > 0.9 || a < 0) this._smHit = null; else { ctx.save(); ctx.globalAlpha = clamp((0.9 - a) * 3, 0, 1); this.fcText(ctx, H9.bad ? 'WRONG BUTTON' : H9.good ? 'PERFECT' : H9.late ? 'TOO LATE' : 'TOO EARLY', VIEW_W / 2, VIEW_H - 104 - a * 10, H9.good ? '#5fe39a' : '#ff8d98', 'center', 15, 800); ctx.restore(); } }
  };
  P.smDraw = function (ctx) {
    const o = this.smOffer(), F = this._smFx; if (this.hx >= 29) this.smKeys(ctx, o); else if (o && !this.lkTouch) { const t = o.m.n.toUpperCase(), left = clamp((o.until - this.t) / (o.until - o.t0), 0, 1), u = 0.5 + 0.5 * Math.sin(this.t * 9), w = 132, x = VIEW_W / 2 - w / 2, y = VIEW_H - 71, C = o.p.card.promo === 'potl' ? ((o.p.card.potl || {}).col || ['#c9f4ff'])[0] : '#5fb4ff'; ctx.save(); ctx.fillStyle = '#060a18'; ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 6, y + 19); ctx.lineTo(x, y + 19); ctx.fill(); ctx.fillStyle = C; ctx.fillRect(x + 1, y + 17.4, (w - 8) * left, 1.8); ctx.globalAlpha = 0.65 + 0.35 * u; ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 9, y + 3.2, 13, 11.6); ctx.globalAlpha = 1; this.fcText(ctx, this.ctls.some(c => c && c.pad) ? 'R3' : 'E', x + 15.5, y + 9.3, '#1a0e00', 'center', 8.4, 800); this.fcText(ctx, o.p.isGK ? 'KEEPER MOMENT' : o.m.ps ? o.m.ps.toUpperCase() + '+' : 'SPECIAL MOMENT', x + 27, y + 4.9, C, 'left', 4.8, 700); this.fcText(ctx, t, x + 27, y + 11.6, '#ffffff', 'left', Math.min(8.4, 150 / t.length), 800); ctx.restore(); }
    if (F) { const age = this.t - F.t0; if (age > 2.2 || age < 0) { this._smFx = null; return; } const a = age > 1.7 ? (2.2 - age) / 0.5 : 1, g = Math.min(1, age * 7), w = 150 * g, x = VIEW_W / 2 - w / 2, y = 34; ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = F.T.b; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 8, y + 21); ctx.lineTo(x, y + 21); ctx.fill(); ctx.fillStyle = F.T.a; ctx.fillRect(x + 4, y + 19.5, Math.max(0, w - 12), 1.6); ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 8, y, Math.max(0, w - 8), 1.2); if (g > 0.8) { this.fcText(ctx, String(F.who).toUpperCase() + (F.ps ? ' · ' + F.ps.toUpperCase() + '+' : ''), VIEW_W / 2, y + 5.7, '#ffd36a', 'center', 5.4, 700); this.fcText(ctx, F.name.toUpperCase(), VIEW_W / 2, y + 13.6, '#ffffff', 'center', Math.min(10, 190 / F.name.length), 800); } ctx.restore(); }
  };

/* ------------------------- v446 TEAM CONNECTIONS (JODIO) ------------------------- */
  /** The connections awake in each side (js/links.js), with the men on the pitch. Worked out once, and again after a substitution. */
  P.lkInit = function () {
    this._lkSub = (this.subs || [0, 0]).join(); const L = RUT.Links;
    this.lk = [0, 1].map(ti => { const men = this.players.filter(p => p.team === ti && !p.dummy); return L ? L.active(men.map(p => p.card)).filter(x => { const T = x.at.filter(i => i >= 0).map(i => men[i].card.lkx); return !T.some(Array.isArray) || T.some(q => Array.isArray(q) && q.includes(x.l.k)); }).map(x => ({ l: x.l, men: x.at.map(i => (i >= 0 ? men[i] : null)), n: x.n })) : []; });
    if (this.hx >= 44) {      /* v490: the clubs in each side: any two men of one club */
      this.lkX = this.lkX || [null, null]; this.lxG = [0, 1].map(ti => { const men = this.players.filter(p => p.team === ti && !p.dummy && !p.isGK); return L && L.club ? L.club.active(men.map(p => p.card)).map(g => { const G = g.at.map(i => men[i]), X = G.map(p => p.card.lkx).filter(Array.isArray); return { club: g.club, men: G, plays: X.length ? g.plays.filter(l => X.some(x => x.includes(l.k))) : g.plays }; }).filter(g => g.plays.length) : []; });
      this.lxG.forEach((A, ti) => { if (!this.ctls[ti]) A.forEach(g => { const M = g.men.slice().sort((x, y) => Math.abs(this.isUp(x) ? 1 : 0) - (this.isUp(y) ? 1 : 0) || x.slot - y.slot), f = M[M.length - 1]; const l = g.plays.find(x => x.kind === (M.length > 2 ? 'tri' : 'wall')); if (l) this.lk[ti].push({ l: Object.assign({}, l, { kind: 'tri' }), men: M.length > 2 ? [M[0], M[1], f] : [M[0], f, null], n: Math.min(3, M.length), any: 1 }); }); });
    }
    this.lkS = this.lkS || [null, null]; this.lkR = [null, null]; this.lkC = this.lkC || [null, null]; this.lkNext = this.lkNext || [this.t + 6, this.t + 6]; this.lkD = this.lkD || [0, 0];
  };
  P.lkShow = function (ti, x, men) { if (!x) return; this.lkN = this.lkN || [0, 0]; this.lkN[ti]++; if (this.headless) return; if (this.hx >= 35) { this.say(x.l.name); return; } const T = (RUT.TEAM_PROMO || {})[x.l.promo] || { col: ['#ffd36a', '#222', '#ffd36a'] }; this._lkFx = { t0: this.t, name: x.l.name, full: x.n === 3, col: T.col, men: men.filter(Boolean), team: ti }; this.say(x.l.name); };
  P.lkCorner = function (ti, taker) { if (!this.lk) return null; const x = this.lk[ti].find(c => c.l.kind === 'cor'); if (!x) return null; this._lkCk = x; const h = x.men[2] && x.men[2] !== taker ? x.men[2] : x.men.find(m => m && m !== taker); return h || null; };
  /** Who does what when `a` has the ball: [first, wall, runner]. With two players it is a one-two. */
  P.lkCast = function (x, a) {
    const o = x.men.filter(m => m && m !== a && m.cool.stun <= 0); if (!x.men.includes(a) || !o.length) return null; const k = x.l.kind, fin = x.men[2];
    if (k === 'swi') { const f = fin && fin !== a ? fin : o[0]; return { a, w: null, f }; }
    if (k === 'cnt') { const f = fin && fin !== a ? fin : o[0]; return { a, w: o.find(m => m !== f) || null, f }; }
    if (k === 'cut') return fin && fin !== a ? { a, w: o.find(m => m !== fin) || null, f: fin } : null;
    if (k === 'drop') { const w = x.men[1]; return w && w !== a && o.includes(w) ? { a, w, f: fin && fin !== a && o.includes(fin) ? fin : a } : null; }      // v452
    if (k === 'over') { const f = fin && fin !== a ? fin : null; if (!f) return null; return { a, w: o.find(m => m !== f) || null, f }; }
    if (o.length === 1) return { a, w: o[0], f: a }; const f = o.includes(fin) ? fin : o[1]; return { a, w: o.find(m => m !== f), f };
  };
  /** Is the moment right? Only then does the play wake up. */
  P.lkFits = function (x, c) {
    const { a, w, f } = c, d = this.teams[a.team].dir, own = d > 0 ? 0 : PITCH_W, k = (a.x - own) * d / PITCH_W, kind = x.l.kind; if (this.pressure(a) < 1 || a.isGK) return false;
    if (kind === 'tri' || kind === 'air') { if (k < 0.24 || k > 0.87 || !w) return false; const q = dist(a, w); if (q < 4.5 || q > (kind === 'air' ? 38 : 31) || (w.x - a.x) * d < -11) return false; if (kind === 'tri' && this.laneBlocked(a, w, true)) return false; if (f !== a && ((f.x - a.x) * d < -15 || dist(w, f) > 46)) return false; const ln = this.offsideLine(a.team), gl = d > 0 ? PITCH_W : 0; return ln == null || Math.abs(gl - ln) > 9; }
    if (kind === 'drop') { const q = dist(a, w), ln = this.offsideLine(a.team), gl = d > 0 ? PITCH_W : 0; return k > 0.2 && k < 0.78 && q > 6 && q < 44 && (w.x - a.x) * d > -2 && (f === a || (f.x - a.x) * d > -12) && (ln == null || Math.abs(gl - ln) > 9); }
    if (kind === 'cut') return k > 0.7 && k < 0.97 && Math.abs(a.y - PH2) > PITCH_H * 0.17 && dist(a, f) < 38;
    if (kind === 'cnt') { const q = dist(a, f), ln = this.offsideLine(a.team), gl = d > 0 ? PITCH_W : 0; return this.t - this.lostAt[1 - a.team] < 3.4 && k > 0.12 && k < 0.72 && q > 9 && q < 58 && (f.x - a.x) * d > 3 && (ln == null || Math.abs(gl - ln) > 11); }
    if (kind === 'over') return k > 0.38 && k < 0.88 && Math.abs(a.y - PH2) > PITCH_H * 0.14 && dist(a, f) < 32 && (a.x - f.x) * d > -6 && (a.x - f.x) * d < 28;
    if (kind === 'swi') { const q = dist(a, f); return k > 0.14 && k < 0.74 && q > 21 && q < 66 && (f.x - a.x) * d > (this.hx >= 22 ? -3 : 4) && this.pressure(f) > 1.6; }
    return false;
  };
  P.lkTick = function () {
    if (!this.lk || this._lkSub !== (this.subs || [0, 0]).join()) this.lkInit(); if (!this.lk[0].length && !this.lk[1].length && !(this.hx >= 44 && (this.lxG[0].length || this.lxG[1].length))) return;
    const b = this.ball, live = this.phase === 'play' && !this.sp && !this.penaltyKick && !this._so;
    for (let ti = 0; ti < 2; ti++) {
      if (this.hx >= 44 && this.ctls[ti] && this.lxTick(ti, live)) continue; if (!this.lk[ti].length) continue; if (!live) { this.lkS[ti] = null; this.lkR[ti] = null; this.lkC[ti] = null; continue; }
      const C = this.lkC[ti]; if (C) { this.lkR[ti] = null; const { a, w, f } = C.R.c; if (b.owner !== a || !this.ctlOf(a) || a.cool.stun > 0 || w && w.cool.stun > 0 || f.cool.stun > 0) this.lkC[ti] = null; else if (this.t - C.t0 > C.T) this.lkFail(ti, 'TOO SLOW'); continue; }
      const S = this.lkS[ti]; if (S) { this.lkStep(ti, S); continue; }
      const car = b.owner; if (this.tk % 6 !== ti) continue; const d = this.teams[ti].dir, own = d > 0 ? 0 : PITCH_W;
      if (car && car.team !== ti) {      // without the ball: the hunt and the last line
        this.lkR[ti] = null; if (this.t < this.lkD[ti] || car.isGK) continue; const k = (car.x - own) * d / PITCH_W;
        const pr = this.t - this.lostAt[ti] < 0.7 && (this.hx < 24 || (this.lkD[ti] = this.t + 3, this.rng() < 0.35)) && this.lk[ti].find(x => x.l.kind === 'press' && x.men.filter(m => m && dist(m, car) < 24).length >= 2); if (pr) { this.lkD[ti] = this.t + 16; this.lkS[ti] = { x: pr, kind: 'press', t0: this.t, step: 0, car }; this.lkShow(ti, pr, pr.men); continue; }
        const D0 = p => (p.x - own) * d, tp = k > 0.28 && k < 0.62 && this.lk[ti].find(x => x.l.kind === 'trap'); if (tp && tp.men.filter(m => m && D0(m) < D0(car) - 3).length >= 2) { const back = Math.min(...this.players.filter(p => p.team === ti && !p.isGK && !p.dummy).map(D0)); const rn = this.players.filter(p => p.team !== ti && p !== car && !p.isGK && !p.dummy && D0(p) < back + 11 && D0(p) > back - 1.5).sort((p, q) => D0(p) - D0(q))[0]; if (rn) { this.lkD[ti] = this.t + 20; this.lkS[ti] = { x: tp, kind: 'trap', t0: this.t, step: 0, rn }; if (!this.ctlOf(rn)) rn._lkRun = { x: clamp(rn.x - d * 3, 3, PITCH_W - 3), y: rn.y, until: this.t + 1.9, late: 1 }; tp.men.forEach(m => { if (m) m._lkD = this.t + 3; }); this.lkShow(ti, tp, tp.men); continue; } }      // v452: a runner waits on the line
        const gt = k < 0.27 && Math.abs(car.y - PH2) < 24 && this.lk[ti].find(x => x.l.kind === 'gate'); if (gt) { this.lkD[ti] = this.t + 34; this.lkS[ti] = { x: gt, kind: 'gate', t0: this.t, step: 0 }; gt.men.forEach(m => { if (m) m._lkD = this.t + 4.5; }); this.lkShow(ti, gt, gt.men); }
        continue;
      }
      if (!car || this.t < this.lkNext[ti] || car.isGK) { this.lkR[ti] = null; continue; }
      let best = null; for (const x of this.lk[ti]) { if (x.l.kind === 'cor' || x.l.kind === 'press' || x.l.kind === 'gate' || x.l.kind === 'trap') continue; const c = this.lkCast(x, car); if (c && this.lkFits(x, c) && (!best || x.n > best.x.n || x.n === best.x.n && x.l.k !== this._lkLast && best.x.l.k === this._lkLast)) best = { x, c }; }
      if (best) best.t = this.t; else { const o = this.lkR[ti]; if (o && this.ctlOf(car) && o.c.a === car && this.t - o.t < (this.hx >= 20 ? 1.4 : 0.8) && (!o.c.w || o.c.w.cool.stun <= 0)) best = o; }      // the hint stays up a moment, so there is time to press
      this.lkR[ti] = best; if (best && !this.ctlOf(car) && this.t - (b.gotT || 0) > 0.25) {      // the computer plays it, you play it with PASS
        if (this.hx < 24) this.lkBegin(ti, best);
        else { const w9 = car._lkW; if (!w9 || w9.g !== b.gotT || w9.k !== best.x.l.k) { const gX = d > 0 ? PITCH_W : 0, f9 = best.c.f || best.c.w, near = f9 ? clamp(1 - Math.hypot(gX - f9.x, PH2 - f9.y) / 45, 0, 1) : 0.4, pr = this.pressure(car); car._lkW = { g: b.gotT, k: best.x.l.k, y: this.rng() < 0.2 + 0.16 * near + (pr > 4 ? 0.05 : -0.04) + 0.02 * this.lvl[ti] }; }      // v455 (JODIO): he chooses to, about one chance in three or four, more often when it can end in a goal
          if (car._lkW.y) this.lkBegin(ti, best); } }
    }
  };
  /** You press a pass button while the play is ready. */
  P.lkGo = function (p, target, o) { if (!this.lkR || this.sp || this.phase !== 'play') return false; const R = this.lkR[p.team]; if (this.hx >= 34 && this.ctlOf(p)) return false; if (!R || R.c.a !== p || this.lkS[p.team] || this.ball.owner !== p) return false; if (this.hx >= 20 && this.ctlOf(p)) this.lkAsk(p.team, R); else this.lkBegin(p.team, R); return true; };
  /** v450 (JODIO): your own plays need the combo: 3 buttons with two connected players, 4 with three. Online there is no half speed, so there is more match time. */
  P.lkAsk = function (ti, R) {
    const N = this.hx >= 30 ? (R.x.n === 3 ? 5 : 4) : R.x.n === 3 ? 4 : 3, seq = []; let v = -1;
    if (this.hx >= 30) seq.push(...this.cycle(N));      // v470 (JODIO): a cycle of clicks with two buttons
    else for (let i = 0; i < N; i++) { let q = Math.floor(this.rng() * 12); while (v >= 0 && (q % 4 === v % 4 || q % 6 === v % 6)) q = (q + 1) % 12; seq.push(q); v = q; }
    this.lkR[ti] = null; this.lkC[ti] = { R, seq, i: 0, t0: this.t, T: this.hx >= 31 ? (this.net ? 3.6 : this.hx >= 32 ? 1.1 : 1.6) : (N === 4 ? 2.5 : 2) * (this.net ? 1.6 : 1), hit: -9 }; const c = this.ctls[ti]; if (c) { c.hold = c.queued = null; c.charge = 0; }
  };
  /** One combo button. k: 0-3 keyboard, 4-9 phone. The first moment forgives a key you were still running with. */
  P.lkKey = function (ti, k) {
    const C = this.lkC && this.lkC[ti]; if (!C) { this.smKey(ti, k); return; } const ok = this.hx >= 30 ? k === C.seq[C.i] : k < 4 ? k === C.seq[C.i] % 4 : k - 4 === C.seq[C.i] % 6;
    if (!ok) { if (this.hx < 30 && C.i === 0 && this.t - C.t0 < 0.22) return; this.lkFail(ti, 'WRONG BUTTON'); return; }
    C.i++; C.hit = this.t; if (C.i < C.seq.length) return;
    this.lkC[ti] = null; const fast = this.t - C.t0 < C.T * 0.62; this.lkBegin(ti, C.R); if (this.lkS[ti]) this.lkS[ti].fast = fast; if (this._lkFx && !this.headless) this._lkFx.fast = fast;
  };
  P.lkFail = function (ti, why) { const C = this.lkC[ti]; this.lkC[ti] = null; this.lkNext[ti] = this.t + 6; if (!this.headless && C) this._lkBad = { t0: this.t, why, C, team: ti }; };
  /** The combo this controller is typing (not in a recording being played back). */
  P.lkMine = function (c) { return c && this.lkC && !(this.rec && this.rec.mode === 'play') ? this.lkC[c.team] : null; };
  P.lkCombo = function () { if (this.hx >= 30) return null; const c = this.ctls[this.net ? this.net.me : this.human], o = this.lkMine(c) ? null : this.smCombo(c); return o && o.acc ? o : this.lkMine(c); };
  P.lkBegin = function (ti, R) {
    const { x, c } = R, k = x.l.kind, d = this.teams[ti].dir, gx = d > 0 ? PITCH_W : 0; this.lkR[ti] = null; this.lkNext[ti] = this.t + (x.any ? 26 : x.n === 3 ? 13 : 17); this._lkLast = x.l.k; const S = this.lkS[ti] = { x, c, kind: k, step: 1, t0: this.t, ts: this.t };
    this.lkShow(ti, x, [c.a, c.w, c.f]); const ln = this.offsideLine(ti), far = ln == null ? c.f.x + d * 16 : ln + d * 9; c.f._lkSp = this.t + 4;
    if (k === 'tri' || k === 'air') { c.f._lkRun = { x: clamp(far, 6, PITCH_W - 6), y: clamp(c.f.y + (PH2 - c.f.y) * 0.45, 5, PITCH_H - 5), until: this.t + 3 }; this.pass(c.a, c.w, false, k === 'air' ? { lob: true, power: 0.6, _lk: 1 } : { power: 0.4, _lk: 1 }); this.ball.sure = true; this.ball._sureT = 0; }
    else if (k === 'drop') { const q = dist(c.a, c.w) || 1, s = Math.min(q, 11) / q; c.w._lkRun = { x: c.a.x + (c.w.x - c.a.x) * s, y: c.a.y + (c.w.y - c.a.y) * s, until: this.t + 1.6 }; c.w._lkSp = this.t + 1.6; c.f._lkRun = { x: clamp(far, 6, PITCH_W - 6), y: clamp(c.f.y + (PH2 - c.f.y) * 0.4, 5, PITCH_H - 5), until: this.t + 4 }; }
    else if (k === 'cut') { const sd = Math.sign(c.a.y - PH2) || 1; S.at = { x: gx - d * 11.5, y: PH2 + sd * 1.5 }; c.f._lkRun = { x: S.at.x, y: S.at.y, until: this.t + 2.4 }; if (c.w) c.w._lkRun = { x: gx - d * 5.5, y: PH2 - sd * 3.5, until: this.t + 2.4 }; }
    else if (k === 'cnt') { [c.a, c.w, c.f].forEach(m => { if (m) { m._burst = this.t + 2.2; m._burstK = 1.08; } }); if (c.w) c.w._lkRun = { x: clamp(far - d * 8, 6, PITCH_W - 6), y: clamp(PH2 * 2 - c.f.y, 6, PITCH_H - 6), until: this.t + 3 }; this.pass(c.a, c.f, true, { power: 0.8, _lk: 1 }); this.ball.sure = true; this.ball._sureT = 0; }
    else if (k === 'over') { const sd = Math.sign(c.a.y - PH2) || 1; c.f._lkRun = { x: clamp(c.a.x + d * 15, 5, PITCH_W - 5), y: PH2 + sd * (PH2 - 4.5), until: this.t + 2.6 }; if (c.w) c.w._lkRun = { x: gx - d * 10, y: PH2 - sd * 2, until: this.t + 5 }; }
    else if (k === 'swi') { c.f._lkRun = { x: clamp(c.f.x + d * 16, 6, PITCH_W - 6), y: clamp(c.f.y + (PH2 - c.f.y) * 0.12, 4, PITCH_H - 4), until: this.t + 4 }; if (c.w) c.w._lkRun = { x: gx - d * 14, y: PH2, until: this.t + 4 }; this.pass(c.a, c.f, false, { lob: true, power: 0.85, _lk: 1 }); this.ball.sure = true; this.ball._sureT = 0; }
  };
  P.lkStep = function (ti, S) {
    if (this.hx >= 36 && this.ctls[ti] && this.t - S.t0 > 2.6) { this.players.forEach(m => { if (m.team === ti && (m._lkTr || S.x.men.includes(m))) { m._lkRun = null; m._lkTr = 0; } }); this.lkS[ti] = null; return; } /* v477: 3 seconds at most */
    const b = this.ball, c = S.c, d = this.teams[ti].dir, gx = d > 0 ? PITCH_W : 0, end = () => { this.lkS[ti] = null; if (c) [c.a, c.w, c.f].forEach(m => { if (m) m._lkRun = null; }); };
    if (S.kind === 'press') { const o = b.owner; if (this.t - S.t0 > 4 || o && o.team === ti) { S.x.men.forEach(m => { if (m) m._lkRun = null; }); this.lkS[ti] = null; if (o && o.team === ti && !this.headless) this.say('WON IT BACK!'); return; }
      if (o && !o.isGK) S.x.men.forEach((m, i) => { if (!m || this.ctlOf(m)) return; m._lkSp = this.t + 0.4; m._lkRun = { x: o.x + o.vx * 0.25 + (i - 1) * 0.9, y: o.y + o.vy * 0.25 + (i - 1) * 0.7, until: this.t + 0.25 }; if (dist(m, o) < 1.7 && m.cool.tackle <= 0) this.tackle(m, false); }); return; }
    if (S.kind === 'trap') { const o = b.owner, own = d > 0 ? 0 : PITCH_W, bx = (b.x - own) * d, stop = () => { this.players.forEach(m => { if (m.team === ti && m._lkTr) { m._lkRun = null; m._lkTr = 0; } }); this.lkS[ti] = null; };
      if (this.t - S.t0 > 3 || o && o.team === ti || bx < PITCH_W * 0.24 || S.step && !o && this.t - S.ts > 0.6) { stop(); return; }
      if (!S.step && this.t - S.t0 > 1.1 && o && o !== S.rn && !this.ctlOf(o) && !o.isGK) { S.step = 1; S.ts = this.t; const ln = this.offsideLine(1 - ti); if (ln != null && (S.rn.x - ln) * -d > 0.3 && this.rng() < (S.x.n === 3 ? 0.75 : 0.5)) this.pass(o, S.rn, true, { power: 0.7, _lk: 1 }); }      // he sends his runner a moment too late
      const L = clamp(bx - 6.5, PITCH_W * 0.2, PITCH_W * 0.5); this.players.forEach(m => { if (m.team !== ti || m.isGK || m.dummy || this.ctlOf(m) || m.cool.stun > 0) return; if ((m.x - own) * d < L - 0.4) { m._lkSp = this.t + 0.3; m._lkTr = 1; m._lkRun = { x: own + d * L, y: m.y, until: this.t + 0.25 }; } }); return; }
    if (S.kind === 'gate') { const o = b.owner; if (this.t - S.t0 > 4.5 || o && o.team === ti || !o && b.last && b.last.team === ti && !b.shot) { S.x.men.forEach(m => { if (m) m._lkRun = null; }); this.lkS[ti] = null; return; }
      const own = d > 0 ? 0 : PITCH_W; if (o && o.team !== ti) S.x.men.filter(m => m && !m.isGK && !this.ctlOf(m)).forEach((m, i) => { const w = 0.16 + 0.12 * i; m._lkSp = this.t + 0.4; m._lkRun = { x: o.x + (own - o.x) * w, y: o.y + (PH2 - o.y) * w, until: this.t + 0.25 }; }); return; }
    if (b.owner && b.owner.team !== ti || this.t - S.ts > 4.2) { end(); return; }
    const done = f => { f._lkRun = null; f._lkB = this.t + 4; if (S.fast) { f._burst = this.t + 1; f._burstK = 1.12; }      // v450: a quick combo sends him away faster
      if (!this.headless && this.hx < 35) { this.fx({ type: 'ring', x: f.x, y: f.y, life: 0.6, color: S.x && ((RUT.TEAM_PROMO || {})[S.x.l.promo] || {}).col ? RUT.TEAM_PROMO[S.x.l.promo].col[2] : '#ffd36a' }); } this.lkOk = this.lkOk || [0, 0]; this.lkOk[ti]++; this.lkS[ti] = null; };
    if (S.kind === 'tri' || S.kind === 'air') {
      if (S.step === 1 && b.owner === c.w) { S.step = 2; S.ts = this.t; const w = c.w, f = c.f; w.cool.kick = 0; if (dist(w, f) < 5 && this.pressure(w) > 3) { end(); return; } this.pass(w, f, true, { power: 0.75, _lk: 1 }); b.sure = true; b._sureT = 0; f._lkRun = null; return; }
      if (S.step === 2 && b.owner === c.f) { done(c.f); return; } if (b.owner && b.owner !== c.a && b.owner !== c.w && b.owner !== c.f) end(); return;
    }
    if (S.kind === 'drop') {
      if (S.step === 1 && b.owner === c.w) { S.step = 2; S.ts = this.t; }
      if (S.step === 1) { if (b.owner && b.owner !== c.a) { end(); return; } if (b.owner === c.a && !this.ctlOf(c.a)) c.a._hold = this.t + 0.06; if (b.owner === c.a && (dist(c.a, c.w) < 17 || this.t - S.t0 > 0.6)) { S.step = 2; S.ts = this.t; c.w._lkRun = null; c.a.cool.kick = 0; this.pass(c.a, c.w, false, { power: 0.45, _lk: 1 }); b.sure = true; b._sureT = 0; } return; }
      if (S.step === 2) { if (b.owner === c.w) { S.step = 3; S.ts = this.t; c.w.cool.kick = 0; this.pass(c.w, c.f, true, { power: 0.8, _lk: 1 }); b.sure = true; b._sureT = 0; c.f._lkRun = null; } else if (b.owner && b.owner !== c.a) end(); return; }
      if (b.owner === c.f) done(c.f); else if (b.owner && b.owner !== c.w) end(); return;
    }
    if (S.kind === 'cut') {
      if (S.step === 1) { if (b.owner && b.owner !== c.a) { end(); return; } if (b.owner === c.a && !this.ctlOf(c.a)) c.a._hold = this.t + 0.06; if (b.owner === c.a && (Math.hypot(c.f.x - S.at.x, c.f.y - S.at.y) < 3 || this.t - S.t0 > 1)) { S.step = 2; S.ts = this.t; c.a.cool.kick = 0; this.pass(c.a, c.f, false, { power: 0.62, _lk: 1 }); b.sure = true; b._sureT = 0; } return; }
      if (b.owner === c.f) done(c.f); else if (b.owner && b.owner !== c.a) end(); return;
    }
    if (S.kind === 'swi' || S.kind === 'cnt') { if (b.owner === c.f) done(c.f); else if (b.owner && b.owner !== c.a) end(); return; }
    if (S.kind === 'over') {
      if (S.step === 1) { if (b.owner && b.owner !== c.a) { end(); return; } if (this.hx >= 22) { if (b.owner === c.a && !this.ctlOf(c.a)) c.a._hold = this.t + 0.06; } if (b.owner === c.a && ((c.f.x - c.a.x) * d > 1.5 || this.t - S.t0 > 1.15)) { S.step = 2; S.ts = this.t; c.f._lkRun = null; if (this.hx >= 22) c.a.cool.kick = 0; this.pass(c.a, c.f, true, { power: 0.6, _lk: 1 }); b.sure = true; b._sureT = 0; } return; }
      if (S.step === 2) { if (b.owner === c.f) { const T = c.w && Math.abs(c.w.x - gx) < 24 ? c.w : null; if (!T) { done(c.f); return; } if (Math.abs(c.f.x - gx) > 34 && this.t - S.ts < 3) { S.go = 1; c.f._burst = this.t + 0.3; c.f._burstK = 1.15; return; } const sd = Math.sign(c.f.y - PH2) || 1, x = clamp(c.f.x + d * 1, Math.min(gx - d * 8, gx - d * 11), Math.max(gx - d * 8, gx - d * 11)), y = PH2 - sd * 1.5; S.step = 3; S.ts = this.t; T._lkRun = { x, y, until: this.t + 2 }; this.pass(c.f, T, false, { lob: true, power: 0.8, at: { x, y }, whip: 1, _lk: 1 }); b.passTo = { p: T, x, y, hv: true }; b.sure = true; b._sureT = 0; T._lkHd = this.t + 3; T._lkB = this.t + 3; } else if (b.owner && b.owner !== c.a) end(); return; }
      if (S.step === 3 && (b.shot || b.owner)) { this.lkOk = this.lkOk || [0, 0]; if (b.shot) this.lkOk[ti]++; this.lkS[ti] = null; }
    }
  };
  /** On the grass: the thread between the players of a play, and rings under them while it is ready. */
  P.lkDraw = function (ctx, proj) {
    const F = this._lkFx, R = this.lkR && this.ctls.map((c, i) => (c && c.controlled === this.ball.owner && !(this.net && this.net.me !== i) ? this.lkR[i] : null)).find(Boolean), th = (A, B, col, a, w) => { const N = 14; ctx.beginPath(); for (let i = 0; i <= N; i++) { const f = i / N, q = proj(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, 0.12 + Math.sin(f * 3.1416) * 0.5); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
    const ring = (p, col, a, k) => { const q = proj(p.x, p.y, 0); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(q.x, q.y, k * q.k, k * q.k * 0.45, 0, 0, 6.283); ctx.stroke(); };
    ctx.save(); ctx.lineCap = 'round';
    if (R && !(this.lkS && this.lkS[R.c.a.team])) { const T = (RUT.TEAM_PROMO || {})[R.x.l.promo], u = 0.5 + 0.5 * Math.sin(this.t * 7), c = R.c; ctx.setLineDash([3, 4]); ctx.lineDashOffset = -this.t * 22; if (c.w) th(c.a, c.w, T.col[2], 0.45 + 0.3 * u, 1.4); if (c.f !== c.a) th(c.w && R.x.l.kind !== 'over' ? c.w : c.a, c.f, T.col[2], 0.35 + 0.3 * u, 1.2); ctx.setLineDash([]); [c.w, c.f].forEach(m => { if (m && m !== c.a && this.hx < 35) ring(m, T.col[2], 0.6 + 0.3 * u, 0.95 + 0.12 * u); }); }
    if (F) { const age = this.t - F.t0; if (age > 2.6 || age < 0) this._lkFx = null; else { const a = age > 1.8 ? (2.6 - age) / 0.8 : Math.min(1, age * 5), m = F.men; for (let i = 0; i + 1 < m.length; i++) { th(m[i], m[i + 1], F.col[0], a * 0.5, 5); th(m[i], m[i + 1], '#fff', a * 0.9, 1.4); } m.forEach(p => ring(p, F.col[2], a, 1 + 0.25 * Math.sin(age * 9))); } }
    ctx.restore();
  };
  /** v450: the combo on the screen: the buttons in order, the ones already pressed in green, and the time running out. */
  P.lkKeys = function (ctx) {
    const me = this.net ? this.net.me : null, B = this._lkBad; if (B && (this.t - B.t0 > 1.1 || this.t < B.t0)) this._lkBad = null;
    const ti = [0, 1].find(i => this.ctls[i] && (me == null || me === i) && this.lkMine(this.ctls[i])), C = ti == null ? null : this.lkC[ti], bad = !C && this._lkBad && (me == null || me === B.team) ? this._lkBad : null; if (!C && !bad) return false;
    const Q = C || bad.C, c = this.ctls[C ? ti : bad.team], T = (RUT.TEAM_PROMO || {})[Q.R.x.l.promo] || { col: ['#ffd36a', '#222', '#ffd36a'] }, touch = !!this.lkTouch, two = this.hx >= 30, n = Q.seq.length, K = two ? (touch ? 42 : 52) : 30, G = two ? 5 : 8, w = Math.max(132, n * K + (n - 1) * G + 24), x = VIEW_W / 2 - w / 2, y = 46, H = 64, age = this.t - (bad ? bad.t0 : Q.t0), arrows = c && (c.keys === 'p2' || this._lkArrow);
    const sh = bad ? Math.sin(age * 70) * 4 * Math.max(0, 1 - age * 2.5) : 0; ctx.save(); ctx.translate(sh, 0); ctx.globalAlpha = bad ? Math.max(0, Math.min(1, (1.1 - age) * 3)) : 1;
    ctx.fillStyle = 'rgba(6,8,20,.86)'; ctx.fillRect(x, y, w, H); ctx.fillStyle = bad ? '#ff3b4e' : T.col[2]; ctx.fillRect(x, y, w, 1.6);
    this.fcText(ctx, bad ? bad.why : Q.R.x.l.name.toUpperCase(), VIEW_W / 2, y + 10, bad ? '#ff8d98' : '#ffffff', 'center', 9, 800);
    const x0 = VIEW_W / 2 - (n * K + (n - 1) * G) / 2, y0 = y + 19;
    Q.seq.forEach((v, i) => {
      const done = i < Q.i, cur = i === Q.i, miss = bad && cur, k = touch ? v % 6 : v % 4, pop = done && i === Q.i - 1 ? Math.max(0, 1 - (this.t - Q.hit) * 6) : 0, s = K + (cur && !bad ? 3 + Math.sin(this.t * 14) : 0) + pop * 7, X = x0 + i * (K + G) + K / 2, Y = y0 + K / 2, col = miss ? '#ff3b4e' : done ? '#35d46b' : cur ? '#ffffff' : '#3a4060', ink = cur && !miss ? '#0a0c1c' : '#ffffff';
      if (two) { this.twoKey(ctx, X - K / 2, y0, K, 28, v, miss ? 'no' : done ? 'ok' : cur ? 'cur' : ''); return; }
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(X - s / 2, Y - s / 2 + 2.4, s, s, touch ? s / 2 : 6); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(X - s / 2, Y - s / 2, s, s, touch ? s / 2 : 6); ctx.fill();
      if (touch || !arrows) this.fcText(ctx, (touch ? 'ABCDEF' : 'WASD')[k], X, Y + 0.8, ink, 'center', 18, 800);
      else { ctx.save(); ctx.translate(X, Y); ctx.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][k]); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 1); ctx.lineTo(3, 1); ctx.lineTo(3, 9); ctx.lineTo(-3, 9); ctx.lineTo(-3, 1); ctx.lineTo(-8, 1); ctx.fill(); ctx.restore(); }
    });
    if (!bad) { const u = Math.max(0, 1 - age / Q.T); ctx.fillStyle = '#23283f'; ctx.fillRect(x + 12, y + H - 8, w - 24, 3.4); ctx.fillStyle = u > 0.38 ? '#ffd84a' : '#ff5b3e'; ctx.fillRect(x + 12, y + H - 8, (w - 24) * u, 3.4); }
    ctx.restore(); return true;
  };
  /** The name of the play, in a strip under the top of the screen. */
  P.lkBanner = function (ctx) {
    if (this.lkKeys(ctx)) return; if (this.hx >= 23 && (this.smFx_on = !!(this._smFx || this.smOffer() || this.hx >= 29 && (this._smHit || this.smR && this.smR.some(q => q && q.tm))))) this.smDraw(ctx); if (this._smFx || this.hx >= 44) return;
    const F = this._lkFx, R = this.lkR && this.ctls.map((c, i) => (c && c.controlled === this.ball.owner && !(this.net && this.net.me !== i) ? this.lkR[i] : null)).find(Boolean);
    if (F) { const age = this.t - F.t0, a = age > 1.9 ? Math.max(0, (2.5 - age) / 0.6) : 1, o = Math.min(1, age * 6), w = 156, x = VIEW_W / 2 - w / 2 * o, y = 34; if (age < 2.5 && age >= 0) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = F.col[1]; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + w * o, y); ctx.lineTo(x + w * o - 8, y + 21); ctx.lineTo(x, y + 21); ctx.fill(); ctx.fillStyle = F.col[0]; ctx.fillRect(x + 4, y + 19.5, w * o - 12, 1.5); ctx.fillStyle = F.col[2]; ctx.fillRect(x + 8, y, w * o - 8, 1.2); if (o > 0.8) { this.fcText(ctx, F.fast ? 'PERFECT COMBO' : F.full ? 'TEAM CONNECTION · COMPLETE' : 'TEAM CONNECTION', VIEW_W / 2, y + 5.6, F.col[2], 'center', 5.4, 700); this.fcText(ctx, F.name.toUpperCase(), VIEW_W / 2, y + 13.6, '#ffffff', 'center', 10, 800); } ctx.restore(); } }
    else if (R && !(this.lkS && this.lkS[R.c.a.team])) { const T = (RUT.TEAM_PROMO || {})[R.x.l.promo], t = R.x.l.name.toUpperCase(), K9 = RUT.Keys && RUT.Keys.cur ? RUT.Keys.cur() : {}, w = 164, x = VIEW_W / 2 - w / 2, u = 0.5 + 0.5 * Math.sin(this.t * 8); ctx.save(); ctx.fillStyle = '#070916'; ctx.fillRect(x, 32, w, 15); ctx.fillStyle = T.col[0]; ctx.fillRect(x, 32, 3, 15); ctx.globalAlpha = 0.55 + 0.45 * u; ctx.fillStyle = T.col[2]; ctx.fillRect(x + 7, 35, 54, 9); ctx.globalAlpha = 1; this.fcText(ctx, this.lkTouch ? 'DRIBBLE x2' : this.ctls.some(c => c && c.pad) ? 'R3 x2' : String((this.hx >= 38 ? K9.sig || 'KeyQ' : K9.auto) || 'Space').replace(/^Key|^Digit/, '').toUpperCase() + ' x2', x + 34, 39.8, '#1a0e00', 'center', 7, 800); this.fcText(ctx, t, x + 66, 39.8, '#ffffff', 'left', 8, 800); ctx.restore(); }
  };
/* ------------------------- v490 (JODIO): THE GAME PLAN ------------------------- */
  /* A tactic is now something the players do. Each one has its own shape with and without the ball (numbers over ORG), its own way of choosing a pass (V), and a game plan meter: play the way the tactic
     wants and the meter fills; when it is full the plan is ON for 12 seconds and the whole side does its own thing: see tcOn. All of it is behaviour: no rating changes. */
  const TCP = {
    b: { n: 'BALANCED', O: {}, ln: 50 },
    s: { n: 'CAROUSEL', O: { sup: 7.6, supB: 6.6, wide: 0.34, space: 8.5, trig: 3, tight: 1.3, rest: 11 }, ln: 65 },
    l: { n: 'ROUTE ONE', O: { sup: 13, supB: 9.5, wide: 0.36, rest: 16, space: 12 }, ln: 42 },
    c: { n: 'LIGHTNING BREAK', O: { sup: 12, supB: 9, wide: 0.44, tight: 1.4, loose: 6, blockW: 30, trig: 0.8, rest: 15, cov: 4.2 }, ln: 28 },
    w: { n: 'WING STORM', O: { sup: 11, wide: 0.47, space: 12.5, cross: 1, hdr: 0.75 }, ln: 50 },
    a: { n: 'WOLF PACK', O: { tight: 1.1, loose: 2.6, cov: 3.4, trig: 4.6, blockW: 44, sup: 9 }, ln: 78 },
    d: { n: 'THE WALL', O: { tight: 1.1, loose: 7.5, blockW: 26, shift: 0.42, trig: 0.6, cov: 3.6, sup: 11, wide: 0.42, rest: 16 }, ln: 14 },
  };
  const TC_OF = { tikitaka: ['s', 's', 70], positional: ['s', 's', 58], falsenine: ['s', 's', 55], gegen: ['b', 'a', 78], total: ['s', 'a', 66], counter: ['c', 'd', 30], lowblock: ['c', 'd', 12], longball: ['l', 'b', 42], wings: ['w', 'b', 50], highline: ['b', 'h', 80] }, _tcC = {};
  /** The plan of a team: att = what it does with the ball, def = without it, ln = how high the line stands, key = the plan the meter is about. */
  P.tcOf = function (ti) {
    const T = this.tac[ti], f = T.fc, q = f ? null : parseTactic(T.spec || ''), id = f ? f.bu + f.da + f.ln + f.pr : '|' + (q.fc ? q.fc.bu + q.fc.da + q.fc.ln + q.fc.pr : q.trait); if (_tcC[id]) return _tcC[id];
    let a = 'b', d = 'b', ln = 50, key = 'b'; const g = f || q.fc; if (g) { a = g.pr === 'w' ? 'w' : g.bu; d = g.da === 'h' ? 'h' : g.da; ln = g.ln; key = g.pr === 'b' ? 'd' : g.pr === 'h' ? 'a' : a !== 'b' ? a : d === 'a' || d === 'h' ? 'a' : d === 'd' ? 'd' : 'b'; }
    else if (TC_OF[q.trait]) { [a, d, ln] = TC_OF[q.trait]; key = q.trait === 'lowblock' ? 'd' : a !== 'b' ? a : 'a'; if (q.trait === 'total') key = 'a'; }
    const O = Object.assign({}, ORG29), A = TCP[a].O, D = d === 'h' ? { tight: 1.3, loose: 3.4, blockW: 40, trig: 3.4 } : d === 's' ? { trig: 3 } : TCP[d] ? TCP[d].O : {};
    for (const k of ['sup', 'supB', 'wide', 'rest', 'space', 'cross', 'hdr']) if (A[k] != null) O[k] = A[k]; for (const k of ['tight', 'loose', 'cov', 'trig', 'blockW', 'shift']) { const v = D[k] != null ? D[k] : A[k]; if (v != null) O[k] = v; }
    return (_tcC[id] = { a, d, ln, key, O, n: TCP[key].n });
  };
  P.tcOn = function (ti) { const z = this.tcz && this.tcz[ti]; return z && z.until > this.t ? z : null; };
  /** Things that are part of the plan fill the meter. */
  P.tcAdd = function (ti, v, p) {
    if (this.tcOn(ti)) return; const M = this.tcM || (this.tcM = [0, 0]); M[ti] = Math.min(1, M[ti] + v); if (M[ti] < 1) return; M[ti] = 0; const c = this.tcOf(ti); this.tcz = this.tcz || [null, null]; this.tcz[ti] = { until: this.t + 15, t0: this.t, key: c.key, n: c.n }; this.tcN = this.tcN || [0, 0]; this.tcN[ti]++;
    if (!this.headless && this.ctls[ti] && !(this.net && this.net.me !== ti)) this.say('GAME PLAN ON: ' + c.n); void p;
  };
  P.tcTick = function () {
    const b = this.ball, o = b.owner; if (this.phase !== 'play' || this.training || this._so || !(this.n7 || this.cfg.rush)) return; const L = this._tcL || (this._tcL = { p: null }), K = this._tcK;
    if (o && o !== L.p) {
      const ti = o.team, c = this.tcOf(ti), dir = this.teams[ti].dir, k = (o.x - (dir > 0 ? 0 : PITCH_W)) * dir / PITCH_W, q = L.p; L.p = o;
      if (q && q.team === ti && K && K.p === q) {      // a pass that arrived
        const l = len(o.x - K.x, o.y - K.y), pr = (o.x - K.x) * dir, wd = Math.abs(o.y - PH2) > PITCH_H * 0.27, quick = this.t - (this.wonAt[ti] || -99) < 6;
        this.tcAdd(ti, c.key === 's' ? (l < 24 ? 0.13 : 0.03) : c.key === 'l' ? (K.lob || l > 26 && pr > 8 ? 0.3 : 0.04) : c.key === 'c' ? (quick && pr > 8 ? 0.38 : 0.04) : c.key === 'w' ? (wd ? 0.2 : 0.05) : c.key === 'b' ? 0.09 : 0.04, o);
      } else if (q && q.team !== ti) {      // the ball is won
        this.tcAdd(ti, c.key === 'a' ? (k > 0.42 ? 0.45 : 0.18) : c.key === 'd' ? (k < 0.42 ? 0.34 : 0.12) : c.key === 'c' ? 0.22 : c.key === 'b' ? 0.18 : 0.12, o);
        if (c.key === 'c' || c.a === 'c') this.tcBreak(ti, o);
      }
      if (!o.isGK) this.roleGot(o);
    }
    if (this.tk % 6 < 2) this.tcPress(this.tk % 6);
    { const S = this._tcS || (this._tcS = [0, 0]); for (let ti = 0; ti < 2; ti++) { const on = this.tcOn(ti) ? 1 : 0; if (on !== S[ti]) { S[ti] = on; this.sharp[ti] = on ? this.sharp[ti] * 1.35 : this.sharp[ti] / 1.35; this.thinkK[ti] = on ? this.thinkK[ti] / 1.35 : this.thinkK[ti] * 1.35; } } }      // everybody knows what comes next: they see it and play it a third sooner
    for (let ti = 0; ti < 2; ti++) { const z = this.tcOn(ti); if (!z || this.tk % 12 !== ti) continue; this.players.forEach(p => { if (p.team === ti && !p.isGK && p !== o && !p.dummy && len(p.vx, p.vy) > 1.2) p._lkSp = Math.max(p._lkSp || 0, this.t + 0.25); }); }      // everybody gets to his place first
  };
  /** Counter-attack: the ball is won and the forwards go at once, each in his own lane. */
  /** With the plan on, the man who presses gets there: he closes the last metres faster and goes in at the right moment. */
  P.tcPress = function (ti) {
    const z = this.tcOn(ti), car = this.ball.owner; if (!z || !car || car.team === ti || car.isGK || this.sp) return; const q = this.chaserFor(ti); if (!q || this.ctlOf(q)) return; const d = dist(q, car); if (d < 12) q._lkSp = this.t + 0.2; if (d < (z.key === 'a' || z.key === 'd' ? 2.1 : 1.8) && q.cool.tackle <= 0 && q.cool.stun <= 0 && this.t > (q._tcT || 0)) { q._tcT = this.t + 0.7; if (this.rng() < 0.35 + 0.35 * this.defQ(q)) this.tackle(q, false); }
  };
  P.tcBreak = function (ti, car) {
    if (this.sp) return; const dir = this.teams[ti].dir, own = dir > 0 ? 0 : PITCH_W; if ((car.x - own) * dir > PITCH_W * 0.66) return; const ln = this.offsideLine(ti), on = this.tcOn(ti);
    this.players.filter(p => p.team === ti && p !== car && !this.ctlOf(p) && !p.isGK && p.cool.stun <= 0 && this.isUp(p)).slice(0, on ? 3 : 2).forEach(p => { p._lkRun = { x: clamp(ln != null ? ln + dir * 12 : car.x + dir * 26, 7, PITCH_W - 7), y: clamp(p.y + (PH2 + this.homeY(p) * 0.8 - p.y) * 0.6, 6, PITCH_H - 6), until: this.t + (on ? 3 : 2.3) }; p._lkSp = this.t + 2.4; });
  };
  /** What the plan thinks of an option of the man on the ball. Same unit as wideSense: 0.01 a nudge, 0.05 a clear wish. */
  P.tcSense = function (p) {
    const c = this.tcOf(p.team), dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, k = (p.x - own) * dir / PITCH_W, quick = this.t - (this.wonAt[p.team] || -99) < 6, up = q => q.o && this.isUp(q.o), on = this.tcOn(p.team) ? 1.5 : 1, a = c.a, deep = c.d === 'd' && k < 0.3;
    return q => { const f = q.f, L = f[10] * 40, fw = f[8]; let v = 0; if (q.type === 5) return a === 's' && k > 0.66 ? 0.03 : 0;
      if (a === 's') v = q.type === 4 ? (k > 0.66 && f[15] * 60 < 18 ? 0 : -0.05) : q.type === 3 && k > 0.5 && f[11] > 0.3 && f[12] > 0.35 ? 0.06 : q.type > 1 ? (L < 20 ? (k > 0.62 && fw <= 0 ? 0.008 : 0.032) : -0.02) + (fw > 0 ? 0.02 : 0) : k > 0.6 ? 0.012 : -0.012;
      else if (a === 'l') v = q.type === 4 && up(q) && k < 0.66 ? 0.095 : q.type > 1 && L < 13 ? -0.02 : 0;
      else if (a === 'c') v = quick ? (q.type > 1 ? (fw > 0.15 ? 0.05 + (up(q) ? 0.03 : 0) : -0.03) : q.type === 1 && f[13] > 0.6 ? 0.03 : 0) : q.type === 3 ? 0.02 : 0;
      else if (a === 'w') v = q.type > 1 ? (Math.abs(f[7]) > 0.52 && k < 0.8 ? 0.05 : q.type === 4 && k > 0.62 && Math.abs(p.y - PH2) > PITCH_H * 0.2 && Math.abs(f[7]) < 0.4 ? 0.07 : 0) : 0;
      if (a !== 'l' && a !== 's' && q.type === 4 && !(k > 0.62 && Math.abs(p.y - PH2) > PITCH_H * 0.18) && !(a === 'c' && quick)) v -= a === 'w' ? 0.02 : 0.045;      // the ball stays on the grass unless the plan says otherwise
      if (deep) v += q.type > 1 && fw > 0.2 ? 0.02 : q.type < 2 ? -0.015 : 0; return v * on; };
  };
  { const pass0 = P.pass; P.pass = function (p, q, th, o) {
    const r = pass0.apply(this, arguments); if (this.hx < 44 || !q || q.x == null || this.phase !== 'play' || this.sp) return r; const b = this.ball, l = dist(p, q); this._tcK = { p, x: p.x, y: p.y, lob: !!(o && o.lob) }; if (b.owner) return r;
    const z = this.tcOn(p.team); if (z && (z.key === 's' && l < 26 || z.key === 'b' && l < 20 || z.key === 'l' && o && o.lob || z.key === 'c' && (q.x - p.x) * this.teams[p.team].dir > 6 || z.key === 'w' && (o && o.lob || Math.abs(q.y - PH2) > PITCH_H * 0.27))) { b.sure = true; b._sureT = 0; }      // the pass the plan is built on arrives
    if (p._rpSee > this.t) { p._rpSee = 0; b.sure = true; b._sureT = 0; } return r; }; }
  /** The line: high sides step up, deep sides stay home. Only for the men at the back, and never behind a man who runs past them. */
  P.tcLine = function (team, m, at) {
    const c = this.tcOf(team), dir = this.teams[team].dir, own = dir > 0 ? 0 : PITCH_W, bd = (at.x - own) * dir, L = PITCH_W * (0.1 + 0.29 * c.ln / 100), on = this.tcOn(team), wall = on && on.key === 'd', car = this.ball.owner;
    if ((c.d === 'a' || c.d === 'h' && c.ln >= 60) && bd > PITCH_W * (c.d === 'a' ? 0.45 : 0.6)) { const T = this.players.filter(o => o.team !== team && !o.isGK && o !== car && (o.x - own) * dir > PITCH_W * 0.45).sort((x, y) => dist(x, at) - dist(y, at) || x.slot - y.slot), U = [...m].filter(e => e[1].k === 'out' && !this.ctlOf(e[0])); T.forEach(o => { let q = null, bq = 30; U.forEach(e => { if (e[1].hp) return; const l = dist(e[0], o); if (l < bq) { bq = l; q = e; } }); if (q) { const l = len(at.x - o.x, at.y - o.y) || 1; q[1].hp = 1; q[1].x = o.x + (at.x - o.x) / l * 2.2 - dir * 0.8; q[1].y = o.y + (at.y - o.y) / l * 2.2; q[1].s = bq > 3; } }); }      // high press: the forwards take away the short passes
    m.forEach((r, p) => { if (r.k === 'press' || r.k === 'out' || r.k === 'trap' || r.k === 'cover' && bd < PITCH_W * 0.45) return; let x = (r.x - own) * dir;
      if (this.isBack(p)) { if (c.ln >= 58 && bd > L + 7 && !(r.o && (r.o.x - own) * dir < x + 1)) x = Math.max(x, Math.min(L, bd - 7)); else if (c.ln <= 40 && bd > L) x = Math.min(x, L + (wall ? 0 : 3)); }
      else if (!this.isUp(p)) { if (c.ln <= 40) x = Math.min(x, L + (wall ? 8 : 13)); else if (c.ln >= 58 && bd > PITCH_W * 0.5) x = Math.max(x, Math.min(bd - 5, L + 14)); }
      r.x = own + dir * Math.max(3, x); });
  };

/* ------------------------- v495 (JODIO: "make all AI smarter and better at defending" after a rebirth) ------------------------- */
  /** Their shape without the ball: closer to their men, more in the passing lanes, and they hunt longer after losing it. */
  P.rbOrg = function (t) { const c = this.tcOf(t), K = this._rbO || (this._rbO = [null, null]); if (!K[t] || K[t].c !== c) K[t] = { c, O: Object.assign({}, c.O, { tight: c.O.tight * 0.75, loose: c.O.loose * 0.68, cov: c.O.cov * 0.85, lane: 0.2, trig: c.O.trig + 1.2 }) }; return K[t].O; };
  /** The best man to cut out a pass: the first who can be on its way before it arrives. Worked out once for each moment. */
  P.rbReader = function (team) {
    const b = this.ball, K = this._rbR || (this._rbR = [null, null]), c = K[team]; if (c && c.k === (this.tk / 3 | 0)) return c; let q = null, m = null; const T = b.passTo && b.passTo.p, v = len(b.vx, b.vy), ta = T ? dist(T, b) / Math.max(6, v) : 1.2;
    if (b.z < 2.4 || v > 5) for (const p of this.players) { if (p.team !== team || p.isGK || p.cool.stun > 0 || this.ctlOf(p) || p.dummy) continue; const x = this.smMeet(p); if (x && x.t < ta + 0.12 && (!m || x.t < m.t)) { m = x; q = p; } }
    return (K[team] = { k: this.tk / 3 | 0, p: q, m });
  };
  /** One of them without the ball. True when he has something better to do than his place in the block. */
  P.rbDef = function (p, chaser) {
    const b = this.ball, car = b.owner, dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W; if (p.isGK || this.sp || p.cool.stun > 0) return false;
    if (!car && b.passTo && b.passTo.p && b.passTo.p.team !== p.team && !b.shot && !b.smP) {      // a pass is on its way: the one who can reach it goes, and the marker steps in front of his man
      const R = this.rbReader(p.team); if (R.p === p) { p._lkSp = this.t + 0.2; p.sprinting = true; this.seek(p, R.m.x, R.m.y, true); return true; }
      const T = b.passTo.p; if (dist(p, T) < 5 && !(R.p && dist(R.p, T) < 3) && (T.x - p.x) * dir > -1) { const l = dist(T, b) || 1; p._lkSp = this.t + 0.2; this.seek(p, T.x + (b.x - T.x) / l * 1.4, T.y + (b.y - T.y) / l * 1.4, true); return true; } return false;
    }
    if (!car || car.team === p.team || car.isGK) return false; const D = len(own - car.x, PH2 - car.y);
    if (p !== chaser && D < 31 && D > 6) {      // he can shoot: the nearest man on the goal side stands in the way of the ball
      const K = this._rbB || (this._rbB = [null, null]); let c = K[p.team]; if (!c || c.k !== (this.tk / 6 | 0)) { let q = null, bd = 9; const x = car.x + (own - car.x) / D * 2.6, y = car.y + (PH2 - car.y) / D * 2.6; for (const o of this.players) if (o.team === p.team && !o.isGK && o !== chaser && !this.ctlOf(o) && o.cool.stun <= 0 && Math.abs(o.x - own) < Math.abs(car.x - own) + 1) { const l = len(o.x - x, o.y - y) - (c && c.p === o ? 1.5 : 0); if (l < bd) { bd = l; q = o; } } c = K[p.team] = { k: this.tk / 6 | 0, p: q }; }
      if (c.p === p) { p._lkSp = this.t + 0.15; this.seek(p, car.x + car.vx * 0.15 + (own - car.x) / D * 2.6, car.y + car.vy * 0.15 + (PH2 - car.y) / D * 2.6, true); return true; }
    }
    if (p === chaser && dist(p, car) > 3 && dist(p, car) < 20) p._lkSp = this.t + 0.15;      // he closes the space at once, then stays on his feet
    return false;
  };

/* ------------------------- v490 (JODIO): ROLE+ ------------------------- */
  /* What a role does, done by a man who really knows it. + does it now and then, ++ every time it is on. Nothing here touches a stat: it is where he goes, when he goes and how fast he sees it. */
  const RK = { 'fc-af': 'run', 'fc-poa': 'box', 'fc-f9': 'pocket', 'fc-tf': 'hold', 'st-poach': 'box', 'st-tar': 'hold', 'st-comp': 'run', 'st-f9': 'pocket', 'st-2nd': 'pocket', 'st-prs': 'run', 'st-chn': 'run', 'st-sub': 'run', 'fc-wng': 'line', 'fc-wm': 'line', 'fc-wpm': 'pocket', 'fc-if': 'cutin', 'w-trad': 'line', 'w-inv': 'cutin', 'w-run': 'run', 'w-def': 'pocket',
    'fc-ss': 'late', 'fc-c10': 'pocket', 'fc-pm': 'pocket', 'fc-hw': 'line', 'am-10': 'pocket', 'am-sh': 'late', 'am-fw': 'cutin', 'am-free': 'pocket', 'fc-b2b': 'late', 'fc-bc': 'late', 'cm-b2b': 'late', 'cm-met': 'show', 'cm-car': 'show', 'cm-miz': 'late', 'fc-hold': 'shield', 'fc-chf': 'shield', 'fc-dlp': 'show', 'dm-des': 'shield', 'dm-reg': 'show', 'dm-piv': 'show', 'dm-hold': 'shield', 'dm-car': 'show',
    'fc-fb': 'guard', 'fc-wb': 'flank', 'fc-awb': 'flank', 'fc-fsb': 'tuck', 'fc-iwb': 'tuck', 'fb-def': 'guard', 'fb-att': 'flank', 'fb-wb': 'flank', 'fb-inv': 'tuck', 'fc-def': 'guard', 'fc-stp': 'step', 'fc-bpd': 'show', 'fc-wdb': 'guard', 'cb-stop': 'step', 'cb-ball': 'show', 'cb-lib': 'guard', 'cb-hyb': 'show' };
  const RSAY = { run: 'IN BEHIND!', box: 'NEAR POST!', cutin: 'FAR POST!', late: 'ARRIVING!', step: 'MINE!', shield: 'LANE SHUT!' };
  /** 0, 1 (+) or 2 (++) for the role he plays in this match, and what kind of role it is. */
  P.rpOf = function (p) { const r = p.role; if (p._rpR !== r) { p._rpR = r; p._rp = !r || p.isGK || p.dummy ? 0 : r.fc ? (RUT.roleFam ? RUT.roleFam(p.card, r.key, p.fpos) : 0) : 1; p._rk = r ? RK[r.base || r.key] || null : null; if (p._rp && this.rbT[p.team]) p._rp = 2; } return p._rp; };
  P.roleSay = function (p, k) { if (!this.headless && RSAY[k] && p._rp === 2 && this.ctls[p.team]) this.shout(p, RSAY[k], '#ffe14a'); };
  P.roleRun = function (p, x, y, T, k) { p._rpT = this.t + (p._rp === 2 ? 5 : 9); p._lkRun = { x: clamp(x, 4, PITCH_W - 4), y: clamp(y, 4, PITCH_H - 4), until: this.t + T }; p._lkSp = this.t + T; this.rpN = this.rpN || {}; this.rpN[k] = (this.rpN[k] || 0) + 1; this.roleSay(p, k); };
  /** The free place of a few round (x, y): grass around it and an open line to the ball. */
  P.roleFree = function (p, x, y) { const b = this.ball; let q = null, bs = -1e9; for (let i = 0; i < 9; i++) { const X = clamp(x + (i % 3 - 1) * 4.5, 5, PITCH_W - 5), Y = clamp(y + ((i / 3 | 0) - 1) * 5, 4, PITCH_H - 4); let o = 9; for (const e of this.players) if (e.team !== p.team) o = Math.min(o, len(e.x - X, e.y - Y)); const v = o - 3 * this.laneBlocked(b.owner || b, { x: X, y: Y }, true) - 0.12 * len(X - p.x, Y - p.y); if (v > bs) { bs = v; q = { x: X, y: Y }; } } return q; };
  /** With the ball: where his role takes him. */
  P.roleSpot = function (p, tx, ty) {
    const lv = this.rpOf(p), k = p._rk; if (!lv || !k || this.sp) return null; const b = this.ball, car = b.owner, dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W, gx = own + dir * PITCH_W, kb = (car.x - own) * dir / PITCH_W, w = (lv === 2 ? 0.85 : 0.45) * (this.cfg.rush ? 0.55 : 1), sd = Math.sign(car.y - PH2) || 1, me = Math.sign(this.homeY(p)) || Math.sign(p.y - PH2) || 1, go = this.t > (p._rpT || 0) && !p._lkRun, mix = q => q ? { x: tx + (q.x - tx) * w, y: ty + (q.y - ty) * w } : null, wideC = Math.abs(car.y - PH2) > PITCH_H * 0.2;
    if (k === 'run') { if (go && kb > 0.28 && kb < 0.75 && this.pressure(car) > 2 && this.t - (b.gotT || 0) > 0.25) { const ln = this.offsideLine(p.team), y = Math.abs(p.y - PH2) > 14 ? p.y + (PH2 - p.y) * 0.45 : p.y - sd * 7; this.roleRun(p, ln != null ? ln + dir * 11 : car.x + dir * 20, y, 2.1, k); } return null; }
    if (k === 'box') { if (go && kb > 0.6 && wideC) this.roleRun(p, gx - dir * 6, PH2 + sd * 2.6, 1.8, k); return null; }
    if (k === 'cutin') { if (go && kb > 0.46 && (car.y - PH2) * me < 4) this.roleRun(p, gx - dir * 10, PH2 + me * 4, 2.3, k); return null; }
    if (k === 'late') { if (go && kb > 0.6 && !this.isBack(p)) this.roleRun(p, gx - dir * 12.5, PH2 - sd * 2, 2, k); return null; }
    if (k === 'line') return mix({ x: tx, y: PH2 + me * (PH2 - 3.5) });
    if (k === 'hold') return kb < 0.62 ? mix({ x: car.x + dir * 19, y: PH2 + (car.y - PH2) * 0.4 }) : null;
    if (this.tk % 9 === p.slot % 9 || !p._rpQ || p._rpQ.c !== car) { const q = k === 'pocket' ? this.roleFree(p, car.x + dir * 13, PH2 + (car.y - PH2) * 0.35) : k === 'show' ? this.roleFree(p, car.x - dir * (this.isBack(p) ? 7 : 1), car.y - sd * 12) : null; p._rpQ = { c: car, q }; }
    if (k === 'pocket' || k === 'show') return dist(p, car) < 42 ? mix(p._rpQ.q) : null;
    if (k === 'tuck') return mix({ x: Math.min((tx - own) * dir + 5, PITCH_W * 0.39) * dir + own, y: PH2 + me * 8 });
    if (k === 'flank') return mix({ x: Math.min((tx - own) * dir + 7, PITCH_W * 0.4) * dir + own, y: PH2 + me * (PH2 - 5) });
    return null;
  };
  /** Without the ball: he reads it a step earlier than the others. True when he has gone for it himself. */
  P.roleDef = function (p) {
    const lv = this.rpOf(p), k = p._rk; if (!lv) return false; const b = this.ball, T = !b.owner && b.passTo, dir = this.teams[p.team].dir, own = dir > 0 ? 0 : PITCH_W;
    if (T && T.p && T.p.team !== p.team && !b.smP && (k === 'step' || k === 'shield' || k === 'guard') && this.t > (p._rpT || 0)) { const d = dist(p, T.p); if (d < (lv === 2 ? 9 : 6) && dist(T.p, b) > d * 0.8) { p._rpT = this.t + (lv === 2 ? 3 : 7); p._rpG = { q: T.p, until: this.t + 0.9 }; p._lkSp = this.t + 0.9; this.rpN = this.rpN || {}; this.rpN[k] = (this.rpN[k] || 0) + 1; this.roleSay(p, k); } }
    const G = p._rpG; if (G) { if (G.until < this.t || b.owner && b.owner.team === p.team) p._rpG = null; else { const o = G.q, x = b.owner ? o.x : o.x + (b.x - o.x) * 0.22, y = b.owner ? o.y : o.y + (b.y - o.y) * 0.22; p.sprinting = true; this.seek(p, x, y, true); return true; } }
    if (k === 'shield' && b.owner && b.owner.team !== p.team && !this.isUp(p) && (b.x - own) * dir > PITCH_W * 0.2 && dist(p, b) > 7) { let q = null, bd = 1e9; for (const o of this.players) if (o.team !== p.team && !o.isGK && o !== b.owner) { const v = (o.x - own) * dir + Math.abs(o.y - PH2) * 0.5; if (v < bd) { bd = v; q = o; } } if (q && (b.x - q.x) * dir > 9) { const r = this.orgPlan(p.team).m.get(p); if (r && r.k !== 'press' && r.k !== 'cover' && r.k !== 'mark') { this.seek(p, q.x + (b.x - q.x) * 0.3, q.y + (b.y - q.y) * 0.3, dist(p, q) > 9); return true; } } }
    return false;
  };
  /** The ball comes to him: what his role does with the first second. */
  P.roleGot = function (p) {
    const lv = this.rpOf(p), k = p._rk; if (!lv || !k || lv < 2 && this.t < (p._rpB || 0)) return; p._rpB = this.t + 8; const dir = this.teams[p.team].dir;
    if (k === 'hold') { if (p.fx * dir < 0.5) p._smS = Math.max(p._smS || 0, this.t + 0.35 * lv); }      // back to goal: he holds his man off
    else if (k === 'line' || k === 'flank' || k === 'run' || k === 'cutin') { if (p.cool.stun <= 0) { p._burst = this.t + 0.45 * lv; p._burstK = 1.03; } }      // first touch into the space
    else if (k === 'pocket' || k === 'show') { p._rpSee = this.t + 0.8 * lv; if (this.sp) return; const f = this.players.find(q => q.team === p.team && q !== p && this.isUp(q) && !this.ctlOf(q) && !q._lkRun && q.cool.stun <= 0 && (q.x - p.x) * dir > 0); if (f) { const ln = this.offsideLine(p.team); f._lkRun = { x: clamp(ln != null ? ln + dir * 9 : p.x + dir * 18, 6, PITCH_W - 6), y: clamp(f.y + (PH2 - f.y) * 0.3, 5, PITCH_H - 5), until: this.t + 1.7 }; f._lkSp = this.t + 1.7; } }      // the playmaker has it: somebody goes, and his first pass is on the money
  };
  /** A shot of ours: the poacher and the late runner follow it in. */
  P.roleShot = function (p) { this.players.forEach(q => { if (q.team !== p.team || q === p || this.ctlOf(q) || this.rpOf(q) < 1 || q._rk !== 'box' && q._rk !== 'late') return; const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0; if (Math.abs(q.x - gx) < 34) { q._lkRun = { x: gx - dir * 5, y: PH2 + (q.y > PH2 ? 2.5 : -2.5), until: this.t + 1.4, late: 1 }; q._lkSp = this.t + 1.4; } }); };

/* ------------------------- v490 (JODIO): CONNECTIONS 1 - 2 - 3 ------------------------- */
  /* Any two men of one club can do it (js/links.js Links.club), and the 60 named plays too. One tap: the ball goes to the next man. He has it: two taps. The last man has it: three taps, and he finishes.
     The taps count while the bar is green, which is most of the time. In time = it works, always. Too late = nothing happens and you keep the ball. */
  const LX_T = 1.75, LX_G = 0.2;
  const LXS = { tri: [0, 1, 'finesse'], wall: [0, 1, 'low'], air: [2, 0, 'power'], over: [0, 1, 'low'], swi: [0, 2, 'finesse'], drop: [0, 1, 'chip'], cut: [0, 0, 'power'], cnt: [1, 1, 'low'] };
  /** Every group of men who can connect with `a`: [{ men, l }] */
  P.lxOffer = function (ti, a) {
    const L = RUT.Links, d = this.teams[ti].dir, own = d > 0 ? 0 : PITCH_W, k = (a.x - own) * d / PITCH_W; if (k < 0.2 || k > 0.94) return null; const wide = Math.abs(a.y - PH2) > PITCH_H * 0.19, won = this.t - this.lostAt[1 - ti] < 3.4, ok = m => m && m !== a && !m.isGK && m.cool.stun <= 0 && !m.dummy, last = this._lxLast || '';
    const cast = (M, kind) => { const O = M.filter(ok); if (!O.length) return null; if (O.length === 1) { const q = dist(a, O[0]); return q > 3.5 && q < 48 && (O[0].x - a.x) * d > -22 ? { a, w: O[0], f: a } : null; }
      const F = O.slice().sort((x, z) => ((z.x - x.x) * d + (this.isUp(z) ? 9 : 0) - (this.isUp(x) ? 9 : 0)) || x.slot - z.slot), f = F[0], W = F.slice(1).filter(q => { const l = dist(a, q); return l > 3.5 && l < 46 && (q.x - a.x) * d > -24; }).sort((x, z) => Math.abs(dist(a, x) - 13) - Math.abs(dist(a, z) - 13) || x.slot - z.slot)[0];
      if (!W || dist(W, f) > 78) return null; void kind; return { a, w: W, f }; };
    let best = null, bs = -1e9; const add = (l, M, v) => { const c = cast(M, l.kind); if (!c) return; v += l.k === last ? -6 : 0; if (v > bs) { bs = v; best = { x: { l, men: [c.a, c.w, c.f], n: c.f === c.a ? 2 : 3 }, c }; } };
    for (const x of this.lk[ti]) if (!x.any && LXS[x.l.kind] && x.men.includes(a)) { const f = x.l.kind, v = f === 'cut' ? (k > 0.68 && wide ? 9 : -99) : f === 'over' ? (wide && k > 0.36 ? 8 : -99) : f === 'cnt' ? (won ? 10 : -99) : 6; if (v > 0) add(x.l, x.men, v + x.n); }
    const G = this.lxG[ti].find(g => g.men.includes(a)); if (G) { const c = cast(G.men, 'tri'); if (c) { const one = c.f === a, far = Math.abs(c.f.y - a.y) > PITCH_H * 0.36; for (const l of G.plays) { const f = l.kind, v = one ? (f === 'wall' ? 5 : -99) : f === 'cnt' ? (won ? 8 : -99) : f === 'cut' ? (k > 0.7 && wide ? 7 : -99) : f === 'over' ? (wide && k > 0.36 ? 6 : -99) : f === 'swi' ? (far ? 5.5 : -99) : f === 'drop' ? (this.isUp(c.w) && (c.w.x - a.x) * d > 4 ? 5 : -99) : f === 'tri' ? 4 : f === 'wall' ? 2 : -99; if (v > 0) add(l, G.men, v); } } }
    void L; return best;
  };
  /** One tick of the player's own connections. True: nothing else has to look at connections for this side now. */
  P.lxTick = function (ti, live) {
    const b = this.ball, X = this.lkX[ti], car = b.owner;
    if (!live) { if (X) this.lxEnd(ti); this.lkR[ti] = null; return true; }
    if (X) { this.lxStep(ti, X); return true; }
    if (!car) { this.lkR[ti] = null; return !!(b.last && b.last.team === ti); } if (car.team !== ti) { this.lkR[ti] = null; return false; }
    if (this.lkS[ti] || this.smR && this.smR[ti] || car.isGK || !this.ctlOf(car) || this.t < this.lkNext[ti]) { this.lkR[ti] = null; return !this.lkS[ti]; }
    if (this.tk % 6 !== ti) return true; const o = this.lkR[ti], D9 = car._lxD, n = D9 && D9.g === b.gotT && !D9.y ? null : this.lxOffer(ti, car); if (n && !(D9 && D9.g === b.gotT)) { car._lxD = { g: b.gotT, y: this.rng() < 0.5 }; if (!car._lxD.y) { this.lkR[ti] = null; return true; } }      // JODIO: half of the times one is possible, it is there
    if (o && o.c.a === car && this.t - o.t0 > 5) { this.lkR[ti] = null; this.lkNext[ti] = this.t + 2; return true; }      // not wanted: the hint goes away for a while
    if (n) { if (o && o.c.a === car && o.x.l === n.x.l && o.c.w === n.c.w && o.c.f === n.c.f) o.t = this.t; else if (!(o && o.c.a === car && this.t - o.t < 1 && o.c.w.cool.stun <= 0)) this.lkR[ti] = { x: n.x, c: n.c, t: this.t, t0: o && o.c.a === car ? o.t0 : this.t }; } else if (o && (o.c.a !== car || this.t - o.t > 1.2)) this.lkR[ti] = null;
    return true;
  };
  /** Is the button for a connection now? (every tap goes there instead of to a dribble or a moment) */
  P.lkWants = function (c) { if (!c || this.hx < 44 || !this.lkX || this.phase !== 'play' || this.sp || this.rec && this.rec.mode === 'play' && this.headless) return false; const ti = c.team, R = this.lkR && this.lkR[ti], o = this.ball.owner; return !!(this.lkX[ti] && this.lkX[ti].ph !== 'dash') || !!(R && o && o === R.c.a && this.ctlOf(o) === c && !(this.smR && this.smR[ti])); };
  P.lkTap = function (c) {
    const ti = c.team; if (!this.lkWants(c)) return; const X = this.lkX[ti]; c.hold = c.queued = null; c.charge = 0; c.strike = null; if (!X) { this.lxStart(ti, this.lkR[ti]); return; }
    X.tapT = this.t; if (X.ph !== 'ring') return; if (this.t - X.t0 < LX_T * LX_G) { X.early = this.t; return; } if (++X.n >= X.need) this.lxGood(ti, X);
  };
  P.lxSend = function (X, p, q, how) {
    const b = this.ball; p.skill = null; p.cool.kick = 0; p.cool.stun = 0; q._lkRun = null; q.cool.stun = 0; p._smMy = 0; p._smS = 0; this.pass(p, q, how === 1, how === 2 ? { lob: true, power: 0.75, _lk: 1 } : { power: how ? 0.7 : 0.45, _lk: 1 }); b.sure = true; b._sureT = 0; b.smP = { q, t0: this.t, until: this.t + 4 }; X.ph = 'fly'; X.to = q; X.from = p; X.t0 = this.t; X.n = 0; X.early = 0;
  };
  P.lxRun = function (X, p) { const d = this.teams[p.team].dir, ln = this.offsideLine(p.team), gx = d > 0 ? PITCH_W : 0, x = clamp(ln != null ? ln + d * 12 : p.x + d * 20, 8, PITCH_W - 8); p._lkRun = { x: (gx - x) * d < 11 ? gx - d * 11 : x, y: clamp(p.y + (PH2 - p.y) * 0.5, 6, PITCH_H - 6), until: this.t + 6 }; p._lkSp = this.t + 6; };
  P.lxStart = function (ti, R) {
    const { x, c } = R, X = this.lkX[ti] = { x, c, step: 1, ti, col: this.lxCol(x.l), hit: this.t, g0: this.t }; this.lkR[ti] = null; this._lxLast = x.l.k; this.lkNext[ti] = this.t + 3; this.lkN = this.lkN || [0, 0]; this.lkN[ti]++; if (this.smO) this.smO[ti] = null;
    this.lxSend(X, c.a, c.w, LXS[x.l.kind][0]); if (c.f !== c.w) this.lxRun(X, c.f); if (!this.headless) this.say(x.l.name);
  };
  P.lxEnd = function (ti, bad) { const X = this.lkX[ti]; this.lkX[ti] = null; if (!X) return; [X.c.a, X.c.w, X.c.f].forEach(m => { if (m) { m._lkRun = null; m._smMy = 0; } }); if (this.ball.smP && this.ball.smP.q === X.to) this.ball.smP = null; if (bad) { this.lkNext[ti] = this.t + 3; this.lxNo = this.lxNo || [0, 0]; this.lxNo[ti]++; if (!this.headless) this._lxOut = { t0: this.t, bad, X, ti }; } };
  P.lxStep = function (ti, X) {
    const b = this.ball, o = b.owner, q = X.to;
    if (X.ph === 'fly') { if (o === q) { X.ph = 'ring'; X.t0 = this.t; X.need = X.step + 1; X.n = 0; X.step++; X.hit = this.t; q._smMy = 1; q._smS = this.t + 0.3; q.cool.stun = 0; return; } if (o && this.t - X.t0 > 0.1 || this.t - X.t0 > 4.2) { this.lxEnd(ti); return; } if (this.t - X.t0 > 1.4 && dist(q, b) < 3 && b.z < 2.4) { b.noPick = null; q.cool.kick = 0; this.giveBall(q); } return; }
    if (b.shot || b.passTo || o && o !== q && o.team !== q.team) { this.lxEnd(ti); return; }      // he did something else with it
    if (X.ph === 'dash') { const d = this.teams[ti].dir, gx = d > 0 ? PITCH_W : 0, D = len(gx - q.x, PH2 - q.y); this.smHelp(ti, X.S); q._smGo = { x: gx - d * 9, y: PH2 + clamp((q.y - PH2) * 0.4, -9, 9), until: this.t + 0.06, K: 1.18 }; if (D < 27 && o === q) { this.lkX[ti] = null; q._smGo = null; q._smMy = 0; this.smShot({ p: q, ok: true, my: 1, k: 'lx', lx: 1, m: { on: 'o', n: X.x.l.name } }, LXS[X.x.l.kind][2], { pow: 0.95 }); } else if (this.t - X.t0 > 7) this.lxEnd(ti); return; }
    const S = X.S || (X.S = { m: { on: 'o' }, k: 'lx', step: 0 }); S.p = q; S.my = 1; this.smHelp(ti, S);
    if (X.step === 3) { const d = this.teams[ti].dir, gx = d > 0 ? PITCH_W : 0; if ((gx - q.x) * d > 13) q._smGo = { x: gx - d * 11, y: PH2 + (q.y - PH2) * 0.45, until: this.t + 0.06, K: 1.05 }; } else if (X.c.f !== q && !X.c.f._lkRun) this.lxRun(X, X.c.f);
    if (this.t - X.t0 > LX_T) this.lxEnd(ti, 'TOO LATE');
  };
  P.lxGood = function (ti, X) {
    const q = X.to, K = LXS[X.x.l.kind]; X.hit = this.t; if (X.step === 2) { this.lxSend(X, q, X.c.f, K[1]); if (!this.headless) this._lxHit = { t0: this.t, x: q.x, y: q.y, col: X.col }; return; }
    const d = this.teams[ti].dir, gx = d > 0 ? PITCH_W : 0, D = len(gx - q.x, PH2 - q.y); this.lkX[ti] = null; this.lkNext[ti] = this.t + 6; this.lkOk = this.lkOk || [0, 0]; this.lkOk[ti]++; [X.c.a, X.c.w, X.c.f].forEach(m => { m._lkRun = null; m._smMy = 0; }); q._smGo = null;
    if (!this.headless) { this._lxOut = { t0: this.t, X, ti }; this._lxHit = { t0: this.t, x: q.x, y: q.y, col: X.col, big: 1 }; }
    if (D < 34) { this.smShot({ p: q, ok: true, my: 1, k: 'lx', lx: 1, m: { on: 'o', n: X.x.l.name } }, K[2], { pow: 0.95 }); this.lxGoalT = this.t; } else { X.ph = 'dash'; X.t0 = this.t; this.lkX[ti] = X; }      // still far out: he is through, nobody catches him, and he finishes it himself
  };
  P.lxCol = function (l) { if (l.col) return l.col; const T = (RUT.TEAM_PROMO || {})[l.promo], br = h => { const n = parseInt(String(h).slice(1), 16) || 0; let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; const m = Math.max(r, g, b, 1), z = m < 170 ? 170 / m : 1; r = Math.min(255, r * z + (m < 60 ? 60 : 0)); g = Math.min(255, g * z + (m < 60 ? 90 : 0)); b = Math.min(255, b * z + (m < 60 ? 160 : 0)); return `rgb(${r | 0},${g | 0},${b | 0})`; }; const k = l.club && RUT.DB && RUT.DB.kitFor ? RUT.DB.kitFor(l.club) : T ? [T.col[0], T.col[2]] : ['#37e0ff', '#ffffff']; return [br(k[0]), br(k[1])]; };
  /** What the phone button says. */
  P.lkUi = function (c) { if (!this.lkWants(c)) return null; const X = this.lkX[c.team], R = this.lkR[c.team]; return X ? { n: X.x.l.name, w: X.ph === 'ring' ? 'TAP x' + Math.max(1, X.need - X.n) : '. . .', col: X.col[0], g: X.ph === 'ring' && this.t - X.t0 >= LX_T * LX_G } : { n: R.x.l.name, w: 'TAP x1', col: this.lxCol(R.x.l)[0], g: 1 }; };
  /** The look: a live wire of light in the club's colours that runs over the grass from man to man, six-sided plates under them, and a bar with a green part. Nothing here changes the match. */
  P.lxDraw = function (ctx, under) {
    const pr = this.proj; if (!pr || this.phase !== 'play') return; const me = this.net ? this.net.me : null, ti = [0, 1].find(i => this.ctls[i] && (me == null || me === i)); if (ti == null || !this.lkX) return; const t = this.t, X = this.lkX[ti], R = !X && this.lkWants(this.ctls[ti]) ? this.lkR[ti] : null, F = this._lxOut && t - this._lxOut.t0 < 1.7 && t >= this._lxOut.t0 ? this._lxOut : null, H = this._lxHit && t - this._lxHit.t0 < 0.7 ? this._lxHit : null; if (!X && !R && !F && !H) return;
    const hex = (x, y, r, rot, z) => { ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = rot + i * Math.PI / 3, s = pr(x + Math.cos(a) * r, y + Math.sin(a) * r, z || 0); if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); } };
    const wire = (A, B, C, a, live, cut) => { const n = 18, L = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L, P9 = []; for (let i = 0; i <= n; i++) { const u = i / n, e = Math.sin(u * Math.PI), j = live ? (Math.sin(u * 31 + t * 27) * 0.34 + Math.sin(u * 17 - t * 41) * 0.26) * e : 0; P9.push(pr(A.x + (B.x - A.x) * u + nx * j, A.y + (B.y - A.y) * u + ny * j, 0.12 + e * (live ? 0.5 : 0.15))); }
      for (const [w, c, q] of [[9, C[0], 0.22], [4, C[1], 0.55], [1.6, '#ffffff', 0.95]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = a * q * (live ? 1 : 0.55); ctx.beginPath(); P9.forEach((s, i) => { if (cut && Math.abs(i / n - 0.5) < cut) { return; } if (i && !(cut && Math.abs((i - 1) / n - 0.5) < cut)) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); }); ctx.stroke(); }
      if (!cut) for (let i = 0; i < 5; i++) { const u = (t * (live ? 1.7 : 0.7) + i / 5) % 1, s = P9[Math.min(n, u * n | 0)], z = live ? 3 : 2; ctx.globalAlpha = a * Math.sin(u * Math.PI); ctx.fillStyle = '#ffffff'; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(0.785); ctx.fillRect(-z / 2, -z / 2, z, z); ctx.restore(); } };
    const Q = X || R || F && F.X, C = X ? X.col : R ? this.lxCol(R.x.l) : F ? F.X.col : H.col, c = Q && Q.c, men = c ? (c.f === c.a ? [c.a, c.w, c.a] : [c.a, c.w, c.f]) : [];
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (under) {
      ctx.globalCompositeOperation = 'lighter'; const st = X ? X.step : F && !F.bad ? 4 : 0, fa = F ? clamp((1.2 - (t - F.t0)) * 2, 0, 1) : 1;
      if (men.length) { for (let i = 0; i < 2; i++) wire(men[i], men[i + 1], F && F.bad ? ['#ff4a5e', '#ff9aa5'] : C, fa * (R ? 0.55 + 0.25 * Math.sin(t * 7) : 1), !R && !(F && F.bad) && i < Math.max(1, st), F && F.bad ? clamp((t - F.t0) * 0.9, 0.06, 0.5) : 0);
        [...new Set(men)].forEach((p, i) => { const on = X && X.to === p, r = on ? 1.7 : 1.25; ctx.globalAlpha = fa * (on ? 0.95 : 0.6); ctx.strokeStyle = C[1]; ctx.lineWidth = on ? 3 : 1.8; hex(p.x, p.y, r, t * (i % 2 ? -1.6 : 1.6)); ctx.stroke(); ctx.globalAlpha = fa * (on ? 0.35 : 0.16); ctx.fillStyle = C[0]; hex(p.x, p.y, r, t * (i % 2 ? -1.6 : 1.6)); ctx.fill(); }); }
      if (X && X.ph === 'ring') { const u = clamp((t - X.t0) / LX_T, 0, 1), g = u >= LX_G; ctx.globalAlpha = 0.95; ctx.strokeStyle = g ? '#4dff8f' : '#ffffff'; ctx.lineWidth = 3.4; hex(X.to.x, X.to.y, 1.9 + 3.4 * (1 - u), -t * 2.4); ctx.stroke(); }
      if (H) { const u = clamp((t - H.t0) / 0.7, 0, 1), e = 1 - (1 - u) * (1 - u); for (let i = 0; i < (H.big ? 4 : 2); i++) { ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = i % 2 ? H.col[1] : H.col[0]; ctx.lineWidth = 5 * (1 - u) + 0.6; hex(H.x, H.y, 1 + e * ((H.big ? 11 : 6) - i * 1.7), i * 0.5 + u * 1.4); ctx.stroke(); } for (let i = 0; i < (H.big ? 18 : 9); i++) { const a = i * 2.399, r = e * (H.big ? 7 : 4) * (0.6 + (i % 5) * 0.12), z = 0.3 + 3.4 * u * (1 - u) * (1 + i % 3), s = pr(H.x + Math.cos(a) * r, H.y + Math.sin(a) * r, z), s2 = pr(H.x + Math.cos(a - 0.25) * r * 0.75, H.y + Math.sin(a - 0.25) * r * 0.75, z * 0.8); ctx.globalAlpha = 1 - u; ctx.strokeStyle = i % 2 ? H.col[1] : '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s2.x, s2.y); ctx.lineTo(s.x, s.y); ctx.stroke(); } }
      ctx.restore(); return;
    }
    const key = this.lkTouch ? 'DRIBBLE' : this.ctls.some(q => q && q.pad) ? 'R3' : String((RUT.Keys && RUT.Keys.cur ? RUT.Keys.cur().sig : '') || 'KeyQ').replace(/^Key|^Digit/, '').toUpperCase() + ' / SPACE';
    const plate = (p, need, n, ring) => { const s = pr(p.x, p.y, 0), K = s.k || 8, w = this.lkTouch ? 92 : 100, x = clamp(s.x, w / 2 + 6, VIEW_W - w / 2 - 6), y = Math.max(46, s.y - K * 4.6 - 24), u = ring ? clamp((t - X.t0) / LX_T, 0, 1) : 0, g = !ring || u >= LX_G; ctx.globalAlpha = 0.93; ctx.fillStyle = '#070b18'; ctx.beginPath(); ctx.moveTo(x - w / 2 + 6, y - 11); ctx.lineTo(x + w / 2, y - 11); ctx.lineTo(x + w / 2 - 6, y + 13); ctx.lineTo(x - w / 2, y + 13); ctx.fill(); ctx.fillStyle = C[0]; ctx.fillRect(x - w / 2 + 6, y - 11, w - 6, 1.6);
      this.fcText(ctx, key, x - w / 2 + 9, y - 2.4, '#ffffff', 'left', 7.5, 800); for (let i = 0; i < need; i++) { const X9 = x + w / 2 - 12 - (need - 1 - i) * 12, on = i < n, z = 4.2 + (!on && i === n && g ? Math.sin(t * 16) * 0.8 : 0); ctx.beginPath(); for (let j = 0; j < 6; j++) ctx.lineTo(X9 + Math.cos(j * Math.PI / 3) * z, y - 2.4 + Math.sin(j * Math.PI / 3) * z); ctx.closePath(); ctx.fillStyle = on ? '#4dff8f' : g ? '#ffffff' : '#55607c'; ctx.fill(); }
      if (ring) { const bx = x - w / 2 + 6, bw = w - 16; ctx.fillStyle = '#39415c'; ctx.fillRect(bx, y + 6, bw, 3.6); ctx.fillStyle = '#26c768'; ctx.fillRect(bx + bw * LX_G, y + 6, bw * (1 - LX_G), 3.6); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + bw * u - 1, y + 4.4, 2.4, 6.8); } else this.fcText(ctx, Q.x.l.name.toUpperCase(), x - 1, y + 7.6, C[1], 'center', Math.min(6.6, 150 / Q.x.l.name.length), 800); };
    if (R) plate(R.c.a, 1, 0, false); else if (X && X.ph === 'ring') plate(X.to, X.need, X.n, true);
    if (X && X.ph !== 'dash') { const st = X.step - (X.ph === 'ring' ? 1 : 0), w = 150, x = VIEW_W / 2 - w / 2, y = 33; ctx.globalAlpha = 0.9; ctx.fillStyle = '#070b18'; ctx.fillRect(x, y, w, 17); ctx.fillStyle = C[0]; ctx.fillRect(x, y + 17, w * clamp(st / 3, 0, 1), 2); this.fcText(ctx, X.x.l.name.toUpperCase(), VIEW_W / 2, y + 9, '#ffffff', 'center', 8.5, 800); }
    if (F) { const a = t - F.t0, o = clamp(a / 0.14, 0, 1), f = clamp((1.7 - a) * 3, 0, 1), y = 62, w = VIEW_W * o; ctx.globalAlpha = f * 0.92; if (F.bad) { this.fcText(ctx, F.bad, VIEW_W / 2, y, '#ff6b7a', 'center', 14, 800); } else { const n = X => String(X.name || X.card.name).toUpperCase(), who = (men[0] === men[2] ? [men[0], men[1]] : men).map(n).join('  >  '); ctx.fillStyle = C[0]; ctx.beginPath(); ctx.moveTo(VIEW_W / 2 - w / 2, y - 13); ctx.lineTo(VIEW_W / 2 + w / 2, y - 19); ctx.lineTo(VIEW_W / 2 + w / 2, y - 16); ctx.lineTo(VIEW_W / 2 - w / 2, y - 10); ctx.fill(); ctx.fillStyle = 'rgba(7,11,24,.86)'; ctx.beginPath(); ctx.moveTo(VIEW_W / 2 - w / 2, y - 10); ctx.lineTo(VIEW_W / 2 + w / 2, y - 16); ctx.lineTo(VIEW_W / 2 + w / 2, y + 14); ctx.lineTo(VIEW_W / 2 - w / 2, y + 20); ctx.fill(); ctx.fillStyle = C[1]; ctx.beginPath(); ctx.moveTo(VIEW_W / 2 - w / 2, y + 20); ctx.lineTo(VIEW_W / 2 + w / 2, y + 14); ctx.lineTo(VIEW_W / 2 + w / 2, y + 17); ctx.lineTo(VIEW_W / 2 - w / 2, y + 23); ctx.fill(); if (o === 1) { this.fcText(ctx, 'CONNECTED', VIEW_W / 2, y - 3, '#ffffff', 'center', 15, 800); this.fcText(ctx, who, VIEW_W / 2, y + 9.5, C[1], 'center', Math.min(7.5, 330 / who.length), 700); } } }
    ctx.restore();
  };
  /** The game plan on the screen: a thin meter under the score; when it is on, its name and the shape of the team drawn on the grass for a moment. */
  P.tcDraw = function (ctx, under) {
    const me = this.net ? this.net.me : null, ti = [0, 1].find(i => this.ctls[i] && (me == null || me === i)); if (ti == null || this.phase !== 'play' || this.training || this._so || !(this.n7 || this.cfg.rush)) return; const c = this.tcOf(ti), z = this.tcOn(ti), pr = this.proj, col = '#5cf2c0';
    ctx.save();
    if (under) { const a = z ? this.t - z.t0 : 9; if (pr && a < 1.8) { const g = clamp(a / 0.5, 0, 1), o = clamp((1.8 - a) * 2, 0, 1), F = FORMATIONS[this.tac[ti].formation], us = this.players.filter(p => p.team === ti && !p.isGK && !p.dummy), ln = [us.filter(p => p.slot <= F.nDef), us.filter(p => p.slot > F.nDef && p.slot < F.fwdFrom), us.filter(p => p.slot >= F.fwdFrom)].filter(l => l.length).map(l => l.sort((x, y) => x.y - y.y)); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -this.t * 30; ctx.globalAlpha = 0.75 * o;
      const seg = (A, B) => { const s = pr(A.x, A.y, 0.05), e = pr(A.x + (B.x - A.x) * g, A.y + (B.y - A.y) * g, 0.05); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke(); }; ln.forEach((l, i) => { for (let j = 0; j + 1 < l.length; j++) seg(l[j], l[j + 1]); if (ln[i + 1]) { seg(l[0], ln[i + 1][0]); if (l.length > 1 || ln[i + 1].length > 1) seg(l[l.length - 1], ln[i + 1][ln[i + 1].length - 1]); } }); } ctx.restore(); return; }
    const S = this._tcAt || { x: 6, y: 34 }, w = 74, v = z ? clamp((z.until - this.t) / 15, 0, 1) : (this.tcM || [0, 0])[ti]; ctx.globalAlpha = 0.86; ctx.fillStyle = '#070b18'; ctx.fillRect(S.x, S.y, w, 12); ctx.globalAlpha = 1; this.fcText(ctx, z ? z.n : 'PLAN: ' + c.n, S.x + 4, S.y + 5, z ? col : '#cfd6ea', 'left', Math.min(5.6, 100 / (c.n.length + (z ? 0 : 6))), 800); ctx.fillStyle = '#2a3350'; ctx.fillRect(S.x, S.y + 10, w, 2); ctx.fillStyle = z ? (Math.sin(this.t * 10) > 0 ? '#ffffff' : col) : col; ctx.fillRect(S.x, S.y + 10, w * v, 2); ctx.restore();
  };
    /** v454: where a long ball should land so that the runner takes it without slowing down: his run, held onside until the kick, and the time the ball needs. */
  P.lbStride = function (p, T, dir) {
    const gx = dir > 0 ? PITCH_W : 0, hv = len(T.vx, T.vy); let ux = hv > 2 ? T.vx / hv : dir, uy = hv > 2 ? T.vy / hv : 0; if (ux * dir < 0.3) { ux = dir; uy = (PH2 - T.y) * 0.012; } { const gl = len(gx - T.x, PH2 - T.y) || 1; ux = ux * 0.7 + (gx - T.x) / gl * 0.3; uy = uy * 0.7 + (PH2 - T.y) / gl * 0.3; const l = len(ux, uy) || 1; ux /= l; uy /= l; }
    const v = (T.sprintMax || 8) * 0.88; let run = 9, x = T.x, y = T.y; for (let i = 0; i < 6; i++) { const D = len(x - p.x, y - p.y), sp = clamp(12.5 + D * 0.23, 17, 26); run = clamp((D / sp) * 1.12 * v - 1, 4, 26); x = T.x + ux * run; y = T.y + uy * run; }
    const k = this.players.find(q => q.isGK && q.team !== p.team); while (run > 4 && (Math.abs(gx - x) < 12 || k && len(k.x - x, k.y - y) < 9)) { run -= 1; x = T.x + ux * run; y = T.y + uy * run; } return { x: clamp(x, 3, PITCH_W - 3), y: clamp(y, 3, PITCH_H - 3), ux, uy };
  };
  /** While it is in the air he times his run, and the ball drops into it: no stop, no turn. */
  P.strideStep = function (S) {
    const b = this.ball, T = S.p, left = S.at - this.t, d = len(S.x - T.x, S.y - T.y), al = (S.x - T.x) * S.ux + (S.y - T.y) * S.uy, vm = T.sprintMax || 8; if (left < -0.9 || T.cool.stun > 0) { b._str = null; return; }
    const v = clamp(left > 0.1 ? d / left : vm, vm * 0.45, vm * 1.06), ex = S.x + S.ux * (al < 1.5 || left < 0.35 ? 6 : 0), ey = S.y + S.uy * (al < 1.5 || left < 0.35 ? 6 : 0); T._smGo = { x: ex, y: ey, until: this.t + 0.06, K: v / vm };
    const q = dist(T, b); if (left < 0.45) { const k = 0.1; b.vx += ((T.x + T.vx * 0.12 - b.x) * 3.4 + T.vx - b.vx) * k; b.vy += ((T.y + T.vy * 0.12 - b.y) * 3.4 + T.vy - b.vy) * k; } if (q < 1.5 && b.z < 1.5 || left < -0.35 && q < 2.4 && b.z < 2) { b.sure = false; b._str = null; const vx = T.vx, vy = T.vy; this.giveBall(T); T.vx = vx; T.vy = vy; T._burst = this.t + 0.6; T._burstK = 1.04; T._smGo = { x: T.x + S.ux * 6, y: T.y + S.uy * 6, until: this.t + 0.3, K: Math.max(0.8, len(vx, vy) / vm) }; }
  };
    /** cooldown gate: true when the trait may fire now, and starts its cooldown */
  P.gtGo = function (p, k, cd) { const c = p._gtc || (p._gtc = {}); if ((c[k] || 0) > this.t) return false; if (this.gtSure(p, k === 'charge2' ? 'charge' : k)) { c[k] = this.t + (k === 'range' || k === 'timef' ? 9 : cd * 1.4); return true; } if (this.hx >= 25 && this.rng() < 0.5) { c[k] = this.t + cd * 2.4; return false; }      // v461 (JODIO): players do half as much by themselves
    if (gtLv(p, k) === 3 && this.hx >= 18) { c[k] = this.t + cd * 2.4; return true; }      // v446: gold never rolls the dice: the caller only asks when the moment is perfect
       if (this.hx >= 7 && !this.gtRoll(p, k)) { c[k] = this.t + 3.5; return false; } c[k] = this.t + cd / (gtLv(p, k) > 1 ? 0.3 : 0.2);   // v289 (JODIO): Gametraits fire half as often;   // v278 (JODIO): Gametrait+ 30% stronger, comes round 30% sooner
       return true; };
  /** v446: a run that also holds while a man has the ball (before, p._go was only followed when the ball was loose, so these runs never happened) */
  P.gtRun = function (p, x, y, T) { const o = { x: clamp(x, 2, PITCH_W - 2), y: clamp(y, 2, PITCH_H - 2), until: this.t + T }; if (this.hx >= 18) p._lkRun = o; else p._go = o; };
  /** after a Gametrait tackle: if he did not get the ball, the trait still wins it 98% of the time */
  P.gtWin = function (p, car, lv) { const b = this.ball; if (b.owner === car && dist(p, car) < 3.8 && this.gtHit(p, lv)) { car.cool.stun = Math.max(car.cool.stun, 0.4); this.giveBall(p); } };
  /** the man on the ball: his traits run BEFORE the AI thinks, so a Time Finisher shoots before the AI would pass or dribble */
  P.gtPre = function () {
    if (this.phase !== 'play' || this.sp || !RUT.GT) return;
    const b = this.ball, car = b.owner;
    if (car && car.gt && car.gt.length && !car.isGK && !(car.cool.kick > 0) && this.tk % 2 === 0) this.gtOwner(car, this.t - (car === this._gtO ? (this._gtT || 0) : this.t), true);
  };
  P.gtStep = function (dt) {
    if (this.phase !== 'play' || this.sp || !RUT.GT) return;
    const b = this.ball, car = b.owner;
    if (b._str && (b.owner || b.shot || !b.passTo)) b._str = null;
    if (b.sure && b._str && !b.owner && !b.shot && b.passTo && b.passTo.p === b._str.p) this.strideStep(b._str);
    else if (b.sure) {   // v254 a "sure" pass (Perfect Pass, Switch Master, Pinpoint Cross): the ball bends towards its man and he takes it in
      const tg = b.passTo && b.passTo.p;
      if (!tg || b.owner || b.shot || this.t - (b._sureT || (b._sureT = this.t)) > 6) { b.sure = false; b._sureT = 0; }
      else { const sp = len(b.vx, b.vy), dx = tg.x - b.x, dy = tg.y - b.y, d = Math.hypot(dx, dy) || 1;
        if (d < 2.6 && b.z < 3.2) { b.sure = false; b._sureT = 0; if (b.z > 0.9 && tg._lkHd > this.t && !tg.isGK && this.inBox(tg, 1 - tg.team)) { tg._lkHd = 0; this.firstTime(tg, 0, 0.92, !!this.ctlOf(tg)); } else if (b.z > 1.1 && (tg.pf['Precision Header'] || 0) > 0 && !tg.isGK && Math.abs(tg.x - (this.teams[tg.team].dir > 0 ? PITCH_W : 0)) < 0.28 * PITCH_W && this.inBox(tg, 1 - tg.team)) this.firstTime(tg, 0, 0.85, !!this.ctlOf(tg)); else this.giveBall(tg); }   // v341: a Precision Header man heads a curled cross at goal instead of taking it in
        else if (sp > 2 && !(b._cvT > this.t)) { const k = b._cvT ? 0.16 : 0.3, sp2 = Math.max(sp, 11); b.vx += (dx / d * sp2 - b.vx) * k; b.vy += (dy / d * sp2 - b.vy) * k; } }
    } else b._sureT = 0;
    if (car !== this._gtO) { this._gtO = car; this._gtT = this.t; if (b.sure && car) b.sure = false; }
    const age = this.t - (this._gtT || 0);
    if (b.sure && car) b.sure = false;
    const heavy = this.tk % 3 === 0;
    if (car && car._burst > this.t) { const sp = len(car.vx, car.vy), cap = this.hx >= 21 ? Math.min(VCAP, (car.sprintMax || 8) * car._burstK) : (car.sprintMax || 8) * car._burstK; if (sp > 2 && sp < cap) { const k = 1 + 0.9 * dt * 1.2; car.vx *= k; car.vy *= k; } }
    if (!heavy) return;
    const dirOf = t => this.teams[t].dir;
    this.players.forEach(p => {
      if (!p.gt || !p.gt.length || p.dummy || p === car || this.ctlOf(p)) return;
      const hasBall = car && car.team === p.team, dir = dirOf(p.team), gx = dir > 0 ? PITCH_W : 0;
      let lv;
      if ((lv = gtLv(p, 'charge')) && car && car.team !== p.team && !p.isGK) {
        const d = dist(p, car), loose = (dist(car, b) > 1.15 || age < 0.35) && !(this.hx >= 23 && this.inBox(car, p.team) && d > 2);
        if (d < 7 + 2 * lv && loose && p.cool.slide <= 0 && p.cool.tackle <= 0 && this.gtGo(p, 'charge', 2.4 - 0.4 * lv)) {
          this.gtPop(p, 'charge'); this.gtRun(p, car.x, car.y, 0.8);
          if (d < 2.6) { p._gtSl = true; this.tackle(p, true); this.gtWin(p, car); }
        }
        if (d < 2.6 && loose && p.cool.slide <= 0 && !p._gtSl && this.gtGo(p, 'charge2', 1.2)) { this.gtPop(p, 'charge'); this.tackle(p, true); this.gtWin(p, car, lv); }
        p._gtSl = false;
      }
      if ((lv = gtLv(p, 'ditch')) && car && car.team !== p.team && this.isLastMan(p, car) && dist(p, car) < 3.4 && this.inBox(car, p.team) === false && p.cool.slide <= 0 && this.gtGo(p, 'ditch', 3)) { this.gtPop(p, 'ditch'); this.tackle(p, true); this.gtWin(p, car); }
      if ((lv = gtLv(p, 'shadow')) && !hasBall && car && !p.isGK && this.tk % 6 === 0 && (this.hx < 7 || (p._shK !== b.gotT && (p._shK = b.gotT, p._shR = this.gtRoll(p, 'shadow')), p._shR))) {
        let near = null, nd = 1e9; this.players.forEach(o => { if (o.team !== p.team && o !== car && !o.isGK && !o.dummy) { const d = dist(o, p); if (d < nd && d < 18) { nd = d; near = o; } } });
        if (near) { this.gtPop(p, 'shadow'); const own = this.teams[p.team].dir > 0 ? 0 : PITCH_W; this.gtRun(p, near.x + (own - near.x) * (0.06 + 0.02 * Math.min(2, lv)), near.y + (PH2 - near.y) * 0.05, 0.6); }
      }
      if ((lv = gtLv(p, 'ghost')) && hasBall && !p.isGK && Math.abs(car.x - gx) > 30 && Math.abs(car.x - gx) < 70 && (p.x - car.x) * dir > -4 && (lv < 3 || this.hx < 18 || this.pressure(car) > 3.5) && this.gtGo(p, 'ghost', 5 - Math.min(2, lv))) {
        this.gtPop(p, 'ghost'); this.gtRun(p, clamp(gx - dir * (14 - 3 * Math.min(2, lv)), 4, PITCH_W - 4), clamp(p.y + (PH2 - p.y) * 0.35, 5, PITCH_H - 5), 2.2);
      }
      if ((lv = gtLv(p, 'crash')) && hasBall && !p.isGK && Math.abs(car.x - gx) < 38 && Math.abs(car.y - PH2) > 14 && Math.abs(p.x - gx) > 14 && this.gtGo(p, 'crash', 5 - Math.min(2, lv))) {
        this.gtPop(p, 'crash'); this.gtRun(p, clamp(gx - dir * (9 + (lv > 1 ? 0 : 2)), 3, PITCH_W - 3), PH2 + (p.y > PH2 ? 4 : -4), 2.5);
      }
      if (this.hx >= 26 && p.isGK && car && car.team !== p.team && !car.isGK && (lv = gtLv(p, 'sweep')) && !(this.gkR[p.team] > this.t)) {      // v463: a man clean through: the Sweeper Keeper goes out to him
        const og = dir > 0 ? 0 : PITCH_W, d9 = Math.abs(car.x - og); if (d9 < 24 && d9 > 6 && Math.abs(car.y - PH2) < 16 && !this.players.some(o => o.team === p.team && !o.isGK && dist(o, car) < 4) && this.gtGo(p, 'sweep', 3)) { this.gtPop(p, 'sweep'); this.gkR[p.team] = this.t + 2; }
      }
      if ((lv = gtLv(p, 'sweep')) && p.isGK && !car && !b.shot && (p._gtc && p._gtc.sweep > this.t ? false : true)) {
        const og = dir > 0 ? 0 : PITCH_W, bd = Math.abs(b.x - og);
        if (bd < 16 + 2 * lv && bd > 9 && Math.abs(b.y - PH2) < 22 && !this.players.some(o => o.team === p.team && !o.isGK && dist(o, b) < dist(p, b))) {
          const opp = this.players.some(o => o.team !== p.team && dist(o, b) < dist(p, b) - 2);
          if ((!opp || lv > 1) && this.gtGo(p, 'sweep', 3)) { this.gtPop(p, 'sweep'); if (this.hx >= 26) this.gkR[p.team] = this.t + 1.8; else p._go = { x: b.x, y: b.y, until: this.t + 1.2 }; }
        }
      }
    });
  };
  /** traits of the man with the ball (any controller): they fire a moment after he receives it, on the first free moment */
  P.gtOwner = function (p, age, heavy) {
    if (this.hx >= 5 && (this.penaltyKick || this._so)) return;      // v419: nobody but the player takes the penalty
    if (!heavy || this.deferKick && false) return;
    const b = this.ball, dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, dg = dist(p, { x: gx, y: PH2 });
    const opps = this.players.filter(o => o.team !== p.team && !o.isGK && !o.dummy);
    const press = opps.reduce((m, o) => Math.min(m, dist(o, p)), 99);
    // v454: only when you would want it. Your own player waits while you hold a button or steer somewhere else; everybody looks at the picture first
    const H9 = this.hx >= 23, hc = H9 ? this.ctlOf(p) : null, A9 = hc ? this.smAim(p) : null; if (hc && (hc.hold || hc.strike || hc.queued)) return; if (H9 && this.smR && this.smR[p.team] && this.smR[p.team].p === p) return;
    const good = (x, y, mn) => { if (!H9) return true; if (A9 && A9.l) { const l = len(x - p.x, y - p.y) || 1; return ((x - p.x) * A9.x + (y - p.y) * A9.y) / l > (mn == null ? 0.2 : mn); } return true; }, room = (o, r) => !H9 || opps.every(q => dist(q, o) > r);
    let lv;
    if ((lv = gtLv(p, 'timef')) && this.inBox(p, 1 - p.team) && age < 0.5 + 0.2 * lv && Math.abs(p.x - gx) < (this.gtSure(p, 'timef') ? 18 : 14) && (lv < 3 || this.hx < 18 || this.gtSure(p, 'timef') || !this.laneBlocked(p, { x: gx, y: PH2 }, true)) && good(gx, PH2, 0) && (!H9 || this.gtSure(p, 'timef') || !this.laneBlocked(p, { x: gx, y: PH2 }, true)) && this.gtGo(p, 'timef', 2.5)) {
      this.gtPop(p, 'timef'); if (this.gtSure(p, 'timef')) { this.gtShot(p, 'low'); return; } this.shoot(p, 0, (lv > 1 ? 0.9 : 0.84) + this.rng() * 0.1, null, { auto: true, assist: 'full', type: b.airZ > 1.2 && this.t - b.airT < 0.5 ? null : 'low' }); if (b.shot && b.shot.by === p && (this.hx < 23 || this.gtHit(p, lv))) b.shot.gte = lv; return;
    }
    if ((lv = gtLv(p, 'range')) && !this.inBox(p, 1 - p.team) && dg >= 17 && dg <= 27 + 5 * Math.min(2, lv) && Math.abs(p.y - PH2) < 20 && !this.laneBlocked(p, { x: gx, y: PH2 }, true) && press > (lv === 3 ? 4 : 3) && age > 0.15 && good(gx, PH2, 0.35) && this.gtGo(p, 'range', 7 - Math.min(2, lv))) {
      this.gtPop(p, 'range'); if (this.gtSure(p, 'range')) { this.gtShot(p, 'finesse'); return; } this.shoot(p, 0, Math.min(1, 0.88 + 0.08 * lv), null, { auto: true, assist: 'full', long: dg > 22, onFrame: true });   // v338 (JODIO): Range Finder strikes are always on target if (b.shot && b.shot.by === p) b.shot.gte = lv; return;
    }
    const mates = this.players.filter(o => o.team === p.team && o !== p && !o.isGK && !o.dummy);
    if (this.hx >= 18 && p._pcr) {      // v446: the gold Pinpoint Cross is on: he looks up, the striker is already going, and the ball bends onto his head
      const q = p._pcr; if (this.t < q.at) return; p._pcr = null; if (this.t - q.at < 0.5 && !q.T.isGK) { this.pass(p, q.T, false, { lob: true, power: 0.85, at: { x: q.x, y: q.y }, whip: 1 }); b.passTo = { p: q.T, x: q.x, y: q.y, hv: true }; b.sure = true; b._sureT = 0; q.T._lkHd = this.t + 3; q.T._lkB = this.t + 3; q.T._lkRun = { x: q.x, y: q.y, until: this.t + 2 }; } return;
    }
    if (gtLv(p, 'pincr') === 3 && this.hx >= 18 && Math.abs(p.y - PH2) > PH2 * 0.5 && Math.abs(p.x - gx) < 38 && Math.abs(p.x - gx) > 5 && press > 1.6 && age > 0.2 && !this.inBox(p, 1 - p.team)) {
      const sd = Math.sign(p.y - PH2) || 1, line = this.offsideLine(p.team); let T = null, bs = -1; for (const o of mates) { const far = Math.abs(o.x - (gx - dir * 9)) + Math.abs(o.y - PH2) * 0.7; if (far > 27) continue; const sc = this.aerial(o) + 0.6 * nrm(o.card.sub.headingAccuracy || 60) + 0.4 * nrm(o.card.sub.positioning || 60) - far * 0.02; if (sc > bs) { bs = sc; T = o; } }
      if (T && good(gx - dir * 9, PH2, 0) && this.gtGo(p, 'pincr', 4)) { let x = gx - dir * 8.5; if (line != null && (x - line) * dir > 0 && (p.x - line) * dir < 0) x = line + dir * 1.5; const y = PH2 - sd * 2.2; this.gtPop(p, 'pincr'); this.shout(p, 'GO!', '#ffd45a'); T._lkRun = { x, y, until: this.t + 1.6 }; p._pcr = { T, x, y, at: this.t + 0.42 }; return; }
    }
    if ((lv = gtLv(p, 'pincr')) && (lv < 3 || this.hx < 18) && Math.abs(p.y - PH2) > PH2 * 0.55 && Math.abs(p.x - gx) < 34 && Math.abs(p.x - gx) > 8 && !this.inBox(p, 1 - p.team)) {
      const tgt = mates.filter(o => this.inBox(o, 1 - p.team)).sort((a, c) => Math.abs(a.y - PH2) - Math.abs(c.y - PH2))[0];
      if (tgt && age > 0.25 && good(tgt.x, tgt.y, 0) && this.gtGo(p, 'pincr', 6 - lv)) { this.gtPop(p, 'pincr'); this.pass(p, tgt, false, { lob: true, power: 0.8 }); b.sure = this.gtHit(p, lv); return; }
    }
    if ((lv = gtLv(p, 'perfp')) && press < 5 && age > 0.2) {
      const offL = opps.reduce((m, o) => Math.max(m, (o.x - gx) * -dir), -99) * -1 + 0 && opps.reduce((m, o) => Math.min(m, (gx - o.x) * dir), 99);   // distance of the deepest opponent from the attacked goal line
      const fw = mates.filter(o => (gx - o.x) * dir >= offL - 0.4 && Math.abs(o.y - PH2) < PH2 - 3 && (o.x - p.x) * dir > 6 && dist(o, p) < 32 + 8 * lv && Math.abs(o.x - gx) > 4 && !this.laneBlocked(p, o, true)).sort((a, c) => Math.abs(c.x - gx) - Math.abs(a.x - gx)).reverse()[0];
      if (fw && good(fw.x, fw.y) && room(fw, 2.6) && this.gtGo(p, 'perfp', 11 - 2 * lv)) { this.gtPop(p, 'perfp'); this.pass(p, fw, true, { power: 0.75 }); b.sure = this.gtHit(p, lv); return; }
    }
    if ((lv = gtLv(p, 'switch')) && press < 7 && age > 0.2) {
      const far = mates.filter(o => o.y > 6 && o.y < PITCH_H - 6 && o.x > 5 && o.x < PITCH_W - 5 && (o.x - p.x) * dir > 3 && Math.abs(o.y - p.y) > 24 && dist(o, p) > 26 && !opps.some(q => dist(q, o) < 7)).sort((a, c) => dist(a, p) - dist(c, p))[0];
      if (far && good(far.x, far.y, 0) && room(far, 8) && this.gtGo(p, 'switch', 12 - 2 * lv)) { this.gtPop(p, 'switch'); this.pass(p, far, false, { power: 0.9, lob: true, str: this.hx >= 23 ? 1 : 0 }); b.sure = this.gtHit(p, lv); return; }
    }
    if ((lv = gtLv(p, 'escape')) && press < 2.8 && age > 0.1 && p.cool.skillcd <= 0 && this.gtGo(p, 'escape', 4 - Math.min(2, lv))) {
      const o = opps.sort((a, c) => dist(a, p) - dist(c, p))[0];
      if (o) { const dx = p.x - o.x, dy = p.y - o.y, l = Math.hypot(dx, dy) || 1; if (this.skill(p, 'roll', -dy / l, dx / l)) { this.gtPop(p, 'escape'); if (this.gtSure(p, 'escape')) { p._smMy = 1; p._smS = this.t + 0.9; p._burst = this.t + 1.1; p._burstK = 1.05; o.cool.stun = Math.max(o.cool.stun, 0.45); } } }
    }
    if ((lv = gtLv(p, 'burst')) && press > 6 && (!this.ctlOf(p) || H9 && p.sprinting && A9.x * dir > 0.6) && this.gtGo(p, 'burst', 10 - Math.min(2, lv) * (this.hx >= 18 ? 2 : 1))) {
      const ahead = opps.every(o => !((o.x - p.x) * dir > 0 && (o.x - p.x) * dir < 18 && Math.abs(o.y - p.y) < 8));
      if (ahead) { this.gtPop(p, 'burst'); p._burst = this.t + 0.9 + 0.5 * lv; p._burstK = 1 + 0.08 * Math.min(2.4, lv); if (this.gtSure(p, 'burst')) p._lkSp = this.t + 2; }
    }
  };

  /* v467 (JODIO): every shot of a Champions League club goes on target. Whatever the strike was, a ball that would miss is put just inside the post, or under the bar. */
  const KX_FAR = 0.55;
  const shoot0 = P.shoot;
  P.shoot = function (p) {
    this._fq9 = null; const out = shoot0.apply(this, arguments), b = this.ball; if (this.hx >= 44 && b.shot && b.shot.by === p && !this.sp) this.roleShot(p); if (this._fq9 != null && b.shot && b.shot.by === p) b.shot.fq9 = this._fq9; if (this.hx >= 28 && b.shot && b.shot.by === p && !b.owner && !b.shot.l9 && !(this.hx >= 29 && this.smR && this.smR[p.team] && this.smR[p.team].p === p)) { b.shot.l9 = 1; b.shot.far9 = !this.penaltyKick && !b.shot.fk && !(this.sp && this.sp.taker === p) && this.rng() < 1 - (this.inBox(p, 1 - p.team) ? 1 : 0.55) * (b.trailType === 'finesse' || b.shot.type === 'finesse' ? (this.hx >= 37 ? (b.shot.fq9 === 0 ? 0.3 : 0.63) : 0.7) : 1) - (this.kx[p.team] && !this.ctlOf(p) ? KX_FAR * this.kx[p.team] : 0); }
    const sm9 = this.hx >= 29 && this.smR && this.smR[p.team], smK = sm9 && sm9.p === p && sm9.ok;
    if (smK && b.shot && !b.owner && b.shot.type === 'chip') { const gx = this.teams[p.team].dir > 0 ? PITCH_W : 0, gk = this.players.find(q => q.isGK && q.team !== p.team), D = Math.abs(gx - b.x), ty = PH2 + (gk && gk.y > PH2 ? -1 : 1) * GOAL_HALF * 0.45, sp = clamp(D * 0.85, 8, 15), T = D / sp, a = Math.atan2(ty - b.y, gx - b.x); b.vx = Math.cos(a) * sp * 1.04; b.vy = Math.sin(a) * sp * 1.04; b.vz = (1.5 + 4.905 * T * T) / T; b.spin = b.tspin = 0; b.shot.on9 = 1; b.shot.kn = null; if (gk) gk.cool.stun = Math.max(gk.cool.stun, 0.55); }      // v469: over him and down under the bar
    if ((this.uclT[p.team] && !this.ctlOf(p) || smK) && b.shot && b.shot.by === p && !b.owner && !this.penaltyKick && !b.shot.on9) {
      b.shot.on9 = 1; const dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, dx = (gx - b.x) * dir; if (dx < 0.4) return out;
      const fly = (vx, vy, vz, sp, ts) => { let x = b.x, y = b.y, z = Math.max(0, b.z), t = 0; const h = 0.01, mg = this.ballM.magnus, dg = this.ballM.drag; while ((gx - x) * dir > 0 && t < 5) { const air = z > 0 || vz > 0; if (sp) { const a = sp * mg * (air ? 1 : 0.3) * h, c = Math.cos(a), n = Math.sin(a), q = vx * c - vy * n; vy = vx * n + vy * c; vx = q; sp *= 1 - 0.5 * h; }
        if (air) { const k = 0.0125 * dg * Math.sqrt(vx * vx + vy * vy + vz * vz), sh = Math.sqrt(vx * vx + vy * vy); vx -= k * vx * h; vy -= k * vy * h; vz -= (9.81 + k * vz + 0.12 * mg * ts * sh) * h; z += vz * h; if (z <= 0) { z = 0; vz = vz < -0.9 ? -vz * 0.7 : 0; } } x += vx * h; y += vy * h; t += h; } return { y, z, ok: t < 5 }; };
      if (smK && sm9.k !== 'knuck') b.shot.kn = b.kn = null;
      const L = GOAL_HALF - 0.45, top = GOAL_H - 0.35; let f = fly(b.vx, b.vy, b.vz, b.spin, b.tspin || 0);
      if (smK && b.spin && b.trailType === 'finesse') {      // v469: it keeps its bend and still ends inside the post
        const ty = PH2 + (b.shot.aimY != null && Math.abs(b.shot.aimY - PH2) > 1 ? Math.sign(b.shot.aimY - PH2) : f.ok ? Math.sign(f.y - PH2) || 1 : 1) * (L - 0.25); for (let k = 0; k < 9 && f.ok; k++) { const v = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx) + (ty - f.y) / dx * dir * 0.8; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; if (this.hx >= 31) b.vz += clamp(top - 0.35 - f.z, -1.5, 1.5) / Math.max(0.5, Math.abs(dx) / Math.max(8, v)) * 0.8; else if (f.z > top) b.vz = b.vz * 0.93 - 0.05; f = fly(b.vx, b.vy, b.vz, b.spin, b.tspin || 0); if (Math.abs(f.y - ty) < 0.15 && f.z <= top && (this.hx < 31 || f.z > top - 0.7)) break; } b.shot.aimY = ty;
      }
      if (!f.ok || Math.abs(f.y - PH2) > L || f.z > top) {
        const sp = Math.max(17, Math.sqrt(b.vx * b.vx + b.vy * b.vy)), ty = PH2 + clamp(f.ok ? f.y - PH2 : 0, -L, L); b.spin = 0; b.tspin = 0; b.shot.kn = null; b.shot.curl = 0; b.shot.aimY = ty; const a = Math.atan2(ty - b.y, gx - b.x); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.vz = Math.max(0.5, b.vz);
        for (let k = 0; k < 14; k++) { f = fly(b.vx, b.vy, b.vz, 0, 0); if (f.z > top) b.vz = b.vz * 0.86 - 0.12; else break; }
      }
    }
    /* v484 (JODIO: "full auto must not shoot straight at the keeper, 90% accuracy"): with fully assisted shooting, 9 of a person's 10 shots fly on target into the corner the keeper leaves free. The side he aims at is kept unless the keeper stands there */
    if (this.hx >= 43 && b.shot && b.shot.by === p && !b.owner && !b.shot.au9 && this.ctlOf(p) && this.assist === 'full' && !this.penaltyKick && !b.shot.fk && !smK && !(this.sp && this.sp.taker === p) && b.shot.type !== 'chip' && b.shot.type !== 'header') {
      b.shot.au9 = 1; const gk = this.players.find(q => q.isGK && q.team !== p.team), dir = this.teams[p.team].dir, gx = dir > 0 ? PITCH_W : 0, dx = (gx - b.x) * dir, r1 = this.rng(), r2 = this.rng();
      if (dx > 0.8 && r1 < 0.9) {
        b.shot.far9 = false; b.shot.kn = b.kn = null; const L = GOAL_HALF - 0.45, v = Math.max(15, Math.hypot(b.vx, b.vy)), tl = dx / v, y0 = this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx), ky = gk ? gk.y : PH2, aimS = y0 != null && Math.abs(y0 - PH2) > 0.8 ? Math.sign(y0 - PH2) : 0, open = s => Math.abs(PH2 + s * L - ky) + (s === aimS ? 1.2 : 0), sd = open(1) === open(-1) ? (r2 < 0.5 ? 1 : -1) : open(1) > open(-1) ? 1 : -1, ty = this.inBox(p, 1 - p.team) ? PH2 + sd * (L - 0.7 * r2) : PH2 + clamp(ky - PH2 + sd * (1.45 + 0.75 * r2), -L, L);      /* from outside the box it still flies past him, but nearer, so he can dive for it: long shots stay harder */
        if (Math.abs(b.spin) > 0 && b.trailType !== 'finesse') b.spin = 0;
        let a = Math.atan2(ty - b.y, gx - b.x); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v;
        for (let i = 0; i < 7; i++) { const k = this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx); if (k == null || Math.abs(k - ty) < 0.12) break; a = Math.atan2(b.vy, b.vx) + (ty - k) / dx * dir * 0.85; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
        const zAt = () => b.z + b.vz * tl * 1.06 - 4.905 * tl * tl * 1.12, top = GOAL_H - 0.45; for (let i = 0; i < 20 && zAt() > top; i++) b.vz -= 0.3;
        b.shot.aimY = ty;
      }
    }
    // v468 (JODIO): shots from outside the box (open play) go in about 57% less, measured with the keeper's line fix: 45% of them flies within the keeper's reach and he holds it. Finesse shots, from anywhere, go in 30% less on top of that
    if (b.shot && b.shot.by === p && b.shot.far9 && !b.shot.f9 && !b.owner) {
      b.shot.f9 = 1; const gk = this.players.find(q => q.isGK && q.team !== p.team), gx = this.teams[p.team].dir > 0 ? PITCH_W : 0;
      if (gk) { const v = Math.hypot(b.vx, b.vy), L = GOAL_HALF - 0.5, sd = Math.sign(b.y + b.vy * (gx - b.x) / (b.vx || 1) - gk.y) || 1, ty = clamp(gk.y + sd * (0.7 + 0.7 * this.rng()), PH2 - L, PH2 + L), c = this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx); if (c != null && Math.abs(c - PH2) < GOAL_HALF) { let k = c; for (let i = 0; i < 4 && k != null; i++) { const a = Math.atan2(b.vy, b.vx) + (ty - k) / (gx - b.x) * 0.9; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; k = this.curlCross(b.x, b.y, b.vx, b.vy, b.vz, b.spin, b.tspin, gx); } b.shot.aimY = ty; } }
    }
    return out;
  };
  RUT.Engine = { dims: () => [PITCH_W, PITCH_H], goal: () => [GOAL_HALF, GOAL_H], KEYS, SYS_FORM, F7: F8, form7, pick7, PITCH7: [137, 98], Match, simulate, boardSim, ORDERS, formSpots, BOARD_SCN, BOARD_OPP, applyCoach, QUICK, buildOpponent, DIFFICULTY, TACTIC_TRAITS, FC_BUILD, FC_DEF, FC_PRESETS, buildTactic, parseTactic, tacFix, tacSpec, TAC_MAXPTS, FORMATIONS, FORM_KEYS, VIEW_W, VIEW_H, OUT_W, OUT_H, PITCH_W, PITCH_H, PITCH_SIZES };
})();
