/* =============================================================================
 * minds.js  —  every club thinks its own way (v416)
 * -----------------------------------------------------------------------------
 * All clubs use the same neural network (brain.js) to read the pitch. What makes them
 * different is what they care about: the weight a club puts on each of the network's
 * eight predictions, its love of skill moves, and what it has learned from its earlier
 * matches against you (kept on this device). Champions League and top-five-league clubs
 * have a hand-written character; the others get one from their name and their players.
 * ========================================================================== */
(function () {
  'use strict';
  window.RUT = window.RUT || {};
  // [progress x, keep x, take-on x, width +, tempo +, long +, shoot +, flair, how it reads on screen]
  const K = {
    carousel: [0.8, 1.9, 1, 0.004, 0.02, -0.02, -0.004, 1.0, 'keeps the ball until you lose patience'],
    positional: [0.9, 1.6, 0.8, 0.01, 0.014, -0.014, -0.002, 0.7, 'moves you around, then finds the free man'],
    storm: [1.7, 0.6, 1.4, 0.004, 0.012, 0.004, 0.008, 1.1, 'attacks the moment it wins the ball'],
    vertical: [1.9, 0.7, 0.8, -0.004, 0.018, 0.006, 0.006, 0.7, 'plays forward first, every time'],
    wings: [1.2, 1.4, 1.9, 0.022, 0.006, 0, 0, 1.5, 'gives it to the winger and lets him run at you'],
    samba: [1, 1.1, 2.8, 0.006, 0, -0.008, 0.004, 2.1, 'dribbles for fun and usually gets away with it'],
    counter: [1.6, 0.9, 1.1, 0.006, 0, 0.012, 0.002, 0.8, 'waits deep, then breaks at full speed'],
    bunker: [0.9, 1.3, 0.6, 0, -0.004, 0.016, 0, 0.5, 'gives nothing away and steals the big moment'],
    direct: [1.5, 0.6, 0.7, 0.006, 0, 0.026, 0.002, 0.5, 'goes long and fights for the second ball'],
    snipers: [1, 0.9, 1, 0, 0.004, 0, 0.022, 0.9, 'shoots from anywhere'],
    aerial: [1.1, 0.9, 1, 0.026, 0, 0.014, 0, 0.7, 'lives from crosses'],
    engine: [1.3, 1.1, 0.9, 0, 0.02, -0.004, 0.004, 0.7, 'one touch, run, one touch, run'],
    icecold: [1, 1.4, 0.9, -0.004, 0.006, 0, 0.004, 0.9, 'slow, slow, slow, then a killer pass'],
    chaos: [1.5, 0.5, 1.8, 0, 0.01, 0.008, 0.014, 1.6, 'has no plan you could read'],
  };
  const C = {
    'Man City': 'positional', Liverpool: 'storm', Arsenal: 'positional', Chelsea: 'vertical', 'Man Utd': 'counter', 'Aston Villa': 'icecold', Tottenham: 'storm', 'Nottm Forest': 'counter', Sunderland: 'engine', 'West Ham': 'direct', Newcastle: 'storm', Brighton: 'positional', Fulham: 'aerial', Everton: 'bunker', 'Crystal Palace': 'counter', Ipswich: 'direct', Brentford: 'direct', Bournemouth: 'storm', Wolves: 'counter', Leeds: 'chaos', Burnley: 'bunker',
    Barcelona: 'wings', 'Real Madrid': 'samba', 'Atlético Madrid': 'bunker', 'Athletic Club': 'wings', 'Real Sociedad': 'engine', 'Real Betis': 'icecold', Villarreal: 'vertical', Sevilla: 'aerial',
    Inter: 'vertical', Napoli: 'bunker', 'AC Milan': 'icecold', Juventus: 'counter', Atalanta: 'storm', Roma: 'engine', Como: 'carousel', Lazio: 'counter', Lecce: 'direct', Bologna: 'engine',
    PSG: 'carousel', Lille: 'icecold', Marseille: 'chaos', Rennes: 'vertical', Lyon: 'samba', Monaco: 'storm', Lens: 'storm', Galatasaray: 'direct',
    Bayern: 'snipers', Dortmund: 'storm', Leverkusen: 'engine', Stuttgart: 'positional', 'RB Leipzig': 'vertical', Hoffenheim: 'chaos', Freiburg: 'aerial', 'Werder Bremen': 'direct', Frankfurt: 'counter',
    Sporting: 'positional', Porto: 'vertical', Braga: 'engine', 'Club Brugge': 'counter', Shakhtar: 'samba', AEK: 'aerial', PSV: 'wings', Feyenoord: 'storm', Ajax: 'carousel', Benfica: 'wings',
    'Inter Miami': 'icecold', 'Al Nassr': 'snipers', 'Al Hilal': 'samba', 'Al Ahli': 'counter', 'Al Qadsiah': 'aerial', 'San Diego FC': 'engine',
  };
  let TUNE = [0.4, 0.029, 0.7, -0.007, 0.5, 0.003, 0.8];   // how strongly the characters pull: width, tempo (base, pull), long balls (base, pull), shots (base, pull)
  const KEY = 'rut_minds', keys = Object.keys(K), store = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const hash = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
  /** The character of a team: { w, flair, adapt, kind, line }. fresh = without what it learned (online: both sides must start the same). */
  function of(team, fresh) {
    const name = String((team && team.name) || 'Team'), cards = (team && team.cards) || [], h = hash(name), v = i => ((h >>> (i * 4)) & 15) / 15 - 0.5, kind = C[name] || keys[h % keys.length], k = K[kind], B = (RUT.Brain && RUT.Brain.BASE) || [1, 0.03, 0.05, 0.008, 0, 0, 0, 0];
    const avg = (pos, st) => { const L = cards.filter(c => c && pos.includes(c.position) && c.sub); return L.length ? L.reduce((a, c) => a + (c.sub[st] || 60), 0) / L.length : 70; }, dr = (avg(['LW', 'RW', 'LM', 'RM', 'CAM'], 'dribbling') - 78) / 60, pace = (avg(['ST', 'LW', 'RW', 'CF'], 'sprintSpeed') - 80) / 60, pas = (avg(['CM', 'CDM', 'CAM'], 'shortPassing') - 78) / 60, sh = (avg(['ST', 'CAM', 'CM'], 'longShots') - 74) / 900;
    const r = x => Math.round(x * 1e5) / 1e5, w = [B[0], r(B[1] * k[0] * (1 + pace + 0.2 * v(1))), r(B[2] * k[1] * (1 + pas + 0.2 * v(2))), r(B[3] * k[2] * (1 + dr + 0.3 * v(3))), r(TUNE[0] * k[3] + 0.003 * v(4)), r(TUNE[1] + TUNE[2] * k[4] + 0.004 * v(5)), r(TUNE[3] + TUNE[4] * k[5] + 0.003 * v(6)), r(TUNE[5] + TUNE[6] * k[6] + sh + 0.002 * v(7))];
    const m = { w, flair: r(k[7] * (1 + dr)), kind, line: name + ' ' + k[8] }; if (!fresh) { const a = store()[name]; if (Array.isArray(a) && a.length === 18 && a.every(Number.isFinite)) m.adapt = a.slice(); } return m;
  }
  /** After an offline match: what worked for this club stays with it, half as strong. */
  function learn(team, adapt) { try { const s = store(), n = String((team && team.name) || ''); if (!n || !adapt) return; s[n] = Array.from(adapt, x => Math.round(x * 0.5 * 1e5) / 1e5); const L = Object.keys(s); if (L.length > 160) delete s[L[0]]; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage is full or off */ } }
  /** v425: a club's way of thinking pulled a part (a: 0..1) towards one of the characters, for the game plan of the moment. */
  function tint(w0, fl, kind, a) {
    const k = K[kind], B = (RUT.Brain && RUT.Brain.BASE) || [1, 0.03, 0.05, 0.008, 0, 0, 0, 0], t = [B[0], B[1] * k[0], B[2] * k[1], B[3] * k[2], TUNE[0] * k[3], TUNE[1] + TUNE[2] * k[4], TUNE[3] + TUNE[4] * k[5], TUNE[5] + TUNE[6] * k[6]];
    return { w: w0.map((x, i) => (t[i] == null ? x : Math.round((x + (t[i] - x) * a) * 1e5) / 1e5)), flair: fl + (k[7] - fl) * a };
  }
  RUT.Minds = { of, tint, learn, KINDS: K, CLUBS: C };
})();
