/* =============================================================================
 * packs.js  —  Store, pack odds & Evolutions
 * -----------------------------------------------------------------------------
 * Packs draw from the live database with weighted rating bands. Results land in
 * the unassigned pile; the UI plays a 16-bit walkout when the best item is 86+.
 *
 * Evolutions take an eligible low-rated card through objectives that are
 * progressed by matches (RUT.Evo.onMatch) and permanently boost the item.
 * ========================================================================== */
window.RUT = window.RUT || {};

(function () {
  'use strict';

  /* -------------------------------- Packs -------------------------------- */
  // bands: [minRating, maxRating, weight]
  const PACKS = {
    starter: { id: 'starter', name: 'Starter Pack', price: 0, count: 11, tier: 'silver', bands: [[60, 64, 30], [65, 74, 60], [75, 79, 10]], storeHidden: true },
    bronze:  { id: 'bronze', name: 'Bronze Pack', price: 750, count: 8, tier: 'bronze', bands: [[50, 64, 100]] },
    silver:  { id: 'silver', name: 'Silver Pack', price: 20000, count: 8, tier: 'silver', bands: [[65, 74, 100]] },
    gold:    { id: 'gold', fstarChance: 0.01, name: 'Gold Pack', price: 60000, count: 6, tier: 'gold', nlpofmChance: 0.0025, clChance: 0.015, nlstarChance: 0.02, bands: [[75, 79, 62], [80, 82, 26], [83, 85, 9], [86, 87, 2.3], [88, 99, 0.12]] },
    premium: { id: 'premium', fstarChance: 0.025, name: 'Premium Gold Pack', price: 80000, count: 12, tier: 'gold', guaranteeMin: 82, nlpofmChance: 0.006, clChance: 0.04, nlstarChance: 0.05, bands: [[75, 79, 52], [80, 82, 30], [83, 85, 13], [86, 87, 4.2], [88, 99, 0.25]] },
    // Published odds: 84+ player 100% · 88+ player 18.5% (promo cards were removed from the game)
    elite:   { id: 'elite', fstarChance: 0.06, name: 'Elite Gold Pack', price: 100000, count: 12, tier: 'gold', guaranteeMin: 86, nlpofmChance: 0.03, clChance: 0.14, nlstarChance: 0.15, bands: [[83, 85, 50], [86, 87, 45], [88, 99, 5]] },   // v303 (JODIO): better luck   // the best Gold pack
    promo:   { id: 'promo', fstarChance: 0.2, name: 'Promo Pack', price: 300000, count: 5, tier: 'promo', guaranteeMin: 85, topChance: 0.12, nlpofmChance: 0.1, clChance: 0.3, nlstarChance: 0.35, promoGuarantee: true, bands: [[84, 85, 40], [86, 87, 51], [88, 99, 9]],   // v303 (JODIO): better luck and always a promo card   // v193 (JODIO): 88+ nerfed (was topChance 0.185, band 15)
               odds: ['85+ player: 100%', '88+ player: 8%', 'NLPOFM card: 7%', 'Nations League Star card: 30%', 'CL promo card: 25%'] },
    fstar:   { id: 'fstar', name: 'Future Star Pack', price: 200000, count: 5, tier: 'promo', guaranteeMin: 80, fstarChance: 0.35, bands: [[80, 82, 58], [83, 85, 33], [86, 87, 8], [88, 99, 1]],   // v353 (JODIO): 200K, a Future Star is NOT guaranteed
               odds: ['Future Star card: 35%', '80+ player: 100%', '88+ player: 1%'] },
    fstarg:  { id: 'fstarg', name: 'Guaranteed Future Star Pack', price: 1500000, count: 6, tier: 'promo', guaranteeMin: 86, fstarChance: 1, fstarCount: 2, fstarTop: 12, bands: [[85, 87, 70], [88, 99, 30]],   // v353 (JODIO): 1.5M, two Future Stars guaranteed, from the 12 best potentials
               odds: ['2 Future Star cards: 100% (from the 12 best potentials)', '85+ player: 100%', '88+ player: 30%'] },
    // v99: more packs. `pos` limits the pack to those positions.
    jumbo:   { id: 'jumbo', fstarChance: 0.06, name: 'Jumbo Gold Pack', price: 190000, count: 20, tier: 'gold', guaranteeMin: 87, nlpofmChance: 0.03, clChance: 0.14, nlstarChance: 0.15, bands: [[83, 85, 26], [86, 87, 65], [88, 99, 9]],
               odds: ['20 players', '87+ player: 100%', '88+ player: about 9% a slot', 'CL promo card: 14%', 'Nations League Star: 15%'] },
    attack:  { id: 'attack', name: 'Attacker Pack', price: 90000, count: 8, tier: 'gold', pos: ['ST', 'CF', 'LW', 'RW'], guaranteeMin: 82, clChance: 0.04, bands: [[75, 79, 48], [80, 82, 32], [83, 85, 15], [86, 87, 4.7], [88, 99, 0.3]],
               odds: ['Strikers and wingers only', '82+ player: 100%'] },
    mid:     { id: 'mid', name: 'Midfielder Pack', price: 90000, count: 8, tier: 'gold', pos: ['CAM', 'CM', 'CDM', 'LM', 'RM'], guaranteeMin: 82, clChance: 0.04, bands: [[75, 79, 48], [80, 82, 32], [83, 85, 15], [86, 87, 4.7], [88, 99, 0.3]],
               odds: ['Midfielders only', '82+ player: 100%'] },
    defend:  { id: 'defend', name: 'Defender Pack', price: 80000, count: 8, tier: 'gold', pos: ['CB', 'LB', 'RB', 'LWB', 'RWB'], guaranteeMin: 82, clChance: 0.04, bands: [[75, 79, 48], [80, 82, 32], [83, 85, 15], [86, 87, 4.7], [88, 99, 0.3]],
               odds: ['Defenders only', '82+ player: 100%'] },
    keeper:  { id: 'keeper', name: 'Goalkeeper Pack', price: 45000, count: 5, tier: 'silver', pos: ['GK'], guaranteeMin: 80, bands: [[70, 79, 35], [80, 82, 40], [83, 85, 18], [86, 87, 6], [88, 99, 1]],
               odds: ['Goalkeepers only', '80+ keeper: 100%'] },
    // v120: more packs in the 100k-200k range (odds in the lines below; 88+ stays rare)
    prime:   { id: 'prime', fstarChance: 0.05, name: 'Prime Gold Pack', price: 120000, count: 14, tier: 'gold', guaranteeMin: 86, nlpofmChance: 0.02, clChance: 0.1, nlstarChance: 0.12, bands: [[83, 85, 38], [86, 87, 57], [88, 99, 5]],   // v144: every pricier pack has better odds per card than the one below it
               odds: ['14 players', '86+ player: 100%', '88+ player: about 5% a slot', 'CL promo card: 10%', 'Nations League Star: 12%'] },
    strikerx: { id: 'strikerx', name: 'Elite Attacker Pack', price: 130000, count: 8, tier: 'gold', pos: ['ST', 'CF', 'LW', 'RW'], guaranteeMin: 86, clChance: 0.08, bands: [[83, 85, 50], [86, 87, 43], [88, 99, 7]],
               odds: ['Strikers and wingers only', '86+ player: 100%'] },
    midx:    { id: 'midx', name: 'Elite Midfielder Pack', price: 130000, count: 8, tier: 'gold', pos: ['CAM', 'CM', 'CDM', 'LM', 'RM'], guaranteeMin: 86, clChance: 0.08, bands: [[83, 85, 50], [86, 87, 43], [88, 99, 7]],
               odds: ['Midfielders only', '86+ player: 100%'] },
    defx:    { id: 'defx', name: 'Elite Defender Pack', price: 120000, count: 8, tier: 'gold', pos: ['CB', 'LB', 'RB', 'LWB', 'RWB'], guaranteeMin: 86, clChance: 0.08, bands: [[83, 85, 50], [86, 87, 43], [88, 99, 7]],
               odds: ['Defenders only', '86+ player: 100%'] },
    gkx:     { id: 'gkx', name: 'Elite Goalkeeper Pack', price: 100000, count: 5, tier: 'gold', pos: ['GK'], guaranteeMin: 85, bands: [[83, 85, 55], [86, 87, 35], [88, 99, 10]],
               odds: ['Goalkeepers only', '85+ keeper: 100%'] },
    mega:    { id: 'mega', fstarChance: 0.06, name: 'Mega Gold Pack', price: 160000, count: 16, tier: 'gold', guaranteeMin: 86, nlpofmChance: 0.025, clChance: 0.12, nlstarChance: 0.14, bands: [[83, 85, 32], [86, 87, 61], [88, 99, 7]],
               odds: ['16 players', '86+ player: 100%', '88+ player: about 7% a slot', 'CL promo card: 12%', 'Nations League Star: 14%'] },
    titan:   { id: 'titan', fstarChance: 0.07, name: 'Titan Pack', price: 200000, count: 24, tier: 'gold', guaranteeMin: 87, nlpofmChance: 0.04, clChance: 0.16, nlstarChance: 0.18, bands: [[83, 85, 20], [86, 87, 69], [88, 99, 11]],
               odds: ['24 players', '87+ player: 100%', '88+ player: about 11% a slot', 'CL promo card: 16%', 'Nations League Star: 18%'] },
    cl:      { id: 'cl', name: 'Champions League Pack', price: 600000, count: 5, tier: 'cl', guaranteeMin: 84, clChance: 1, bands: [[80, 82, 45], [83, 85, 40], [86, 87, 15]],
               odds: ['1 Champions League promo card: 100%', '89+ Champions League card: about 65% (was 23%)', '84+ player: 100%'] },
    nl:      { id: 'nl', name: 'Nations League Pack', price: 450000, count: 5, tier: 'nl', guaranteeMin: 84, nlstarChance: 1, nlpofmChance: 0.1, bands: [[80, 82, 45], [83, 85, 40], [86, 87, 15]],
               odds: ['1 Nations League Star card: 100%', '84+ player: 100%', 'NLPOFM card: 10%'] },
    // v155 (700k since v158): Ballon d'Or pack. Any Ballon d'Or card 16.5% since v163 (ranks 11-30 14%, top 10 2%, top 3 0.5%), 5 cards, 86+ guaranteed
    bdor:    { id: 'bdor', name: "Ballon d'Or Pack", price: 300000, count: 5, tier: 'bdor', guaranteeMin: 86, bdorChance: [0.002, 0.008, 0.02, 0.15], awardChance: 0.02, bands: [[84, 85, 45], [86, 87, 51], [88, 99, 4]], bdorUntradeable: true,   // v189 (JODIO): fewer 88+ golds, BdO cards untradeable; v191 nerfed (any BdO card 30.5% -> 18%)
               odds: ['5 players', '86+ player: 100%', '88+ gold: 4%', "Any Ballon d'Or card: 18%", "Ballon d'Or rank 15-30 or Ronaldo HM: 15%", "Ballon d'Or rank 11-14: 2%", "Ballon d'Or top 10 (rank 4-10): 0.8%", "Ballon d'Or top 3 (95 OVR): 0.2%", "Award winner card (94): 2%", "Ballon d'Or cards are untradeable and only come from this pack"] },
    // v191 (JODIO): 7M Guaranteed Ballon d'Or pack: one Ballon d'Or card every time, top 10 very rare
    bdorg:   { id: 'bdorg', name: "Guaranteed Ballon d'Or Pack", price: 3000000, count: 5, tier: 'bdor', guaranteeMin: 86, bdorChance: [0.01, 0.05, 0.185, 0.755], awardChance: 0.05, bands: [[84, 85, 45], [86, 87, 51], [88, 99, 4]], bdorUntradeable: true,
               odds: ['5 players', "Ballon d'Or card: 100%", "Ballon d'Or rank 15-30 or Ronaldo HM: 75.5%", "Ballon d'Or rank 11-14: 18.5%", "Ballon d'Or top 10 (rank 4-10): 5%", "Ballon d'Or top 3 (95-96 OVR): 1%", "Award winner card (94): 5%", "Ballon d'Or cards are untradeable"] },
    // v409 (JODIO): PLAYERS OF THE YEAR. Two 8M packs with a guaranteed PFTY card and five packs where a PFTY card is a chance. Each has its own opening scene (js/pfty.js, `anim`).
    pftyg1: { id: 'pftyg1', name: 'PFTY Storm Throne Pack', price: 8000000, count: 6, tier: 'pfty', anim: 'storm', guaranteeMin: 87, bands: [[85, 87, 60], [88, 99, 40]], untradeable: true, pfty: { chance: 1, pool: 'all' },
               odds: ['1 Players of the Year card: 100% (any of the 43)', '87+ player: 100%', '88+ player: about 40% a slot', 'PFTY cards are untradeable'] },
    pftya:  { id: 'pftya', name: 'PFTY Arcade Pack', price: 400000, count: 5, tier: 'pfty', anim: 'arcade', guaranteeMin: 84, bands: [[83, 85, 55], [86, 87, 38], [88, 99, 7]], untradeable: true, pfty: { chance: 0.05, pool: 'all' },
               odds: ['PFTY card: 5% (not guaranteed)', '84+ player: 100%', '88+ player: about 7% a slot'] },
    pftyw:  { id: 'pftyw', name: 'PFTY Hyperwarp Pack', price: 750000, count: 5, tier: 'pfty', anim: 'warp', guaranteeMin: 85, bands: [[84, 85, 45], [86, 87, 45], [88, 99, 10]], untradeable: true, pfty: { chance: 0.1, pool: 'all' },
               odds: ['PFTY card: 10% (not guaranteed)', '85+ player: 100%', '88+ player: about 10% a slot'] },
    pftyc:  { id: 'pftyc', name: 'PFTY Crystal Pack', price: 1200000, count: 6, tier: 'pfty', anim: 'crystal', guaranteeMin: 86, bands: [[84, 85, 35], [86, 87, 50], [88, 99, 15]], untradeable: true, pfty: { chance: 0.16, pool: 'all' },
               odds: ['PFTY card: 16% (not guaranteed)', '86+ player: 100%', '88+ player: about 15% a slot'] },
    pftyv:  { id: 'pftyv', name: 'PFTY Vortex Pack', price: 2000000, count: 6, tier: 'pfty', anim: 'vortex', guaranteeMin: 86, bands: [[84, 85, 25], [86, 87, 55], [88, 99, 20]], untradeable: true, pfty: { chance: 0.25, pool: 'all' },
               odds: ['PFTY card: 25% (not guaranteed)', '86+ player: 100%', '88+ player: about 20% a slot'] },
    // v428 (JODIO): the free pack of every 30 minutes (js/hourly.js). Never sold
    pftyh:  { id: 'pftyh', name: 'PFTY Half-Hour Pack', price: 0, storeHidden: true, count: 5, tier: 'pfty', anim: 'any', guaranteeMin: 84, bands: [[82, 84, 55], [85, 86, 35], [87, 88, 8], [89, 99, 2]], untradeable: true, pfty: { chance: 0.15, pool: 'all' },
               odds: ['PFTY card: 15% (not guaranteed)', '84+ player: 100%', '87+ player: about 10% a slot'] },
    pftyn:  { id: 'pftyn', name: 'PFTY Supernova Pack', price: 3500000, count: 6, tier: 'pfty', anim: 'nova', guaranteeMin: 87, bands: [[85, 87, 65], [88, 99, 35]], untradeable: true, pfty: { chance: 0.4, pool: 'all', featuredBoost: 2 },
               odds: ['PFTY card: 40% (not guaranteed)', 'Featured PFTY cards twice as likely', '87+ player: 100%', '88+ player: about 35% a slot'] },
  };

  // v446 (JODIO): TEAM OF THE YEAR club packs, a little cheaper than Players of the Year
  [['tafc', 'Arsenal', 'afc'], ['tpsg', 'PSG', 'psg']].forEach(([pr, club, a]) => {
    PACKS['ty' + a + 'g'] = { id: 'ty' + a + 'g', name: 'TOTY ' + club + ' Guaranteed Pack', price: 15000000, count: 6, tier: 'toty', anim: a, guaranteeMin: 87, bands: [[85, 87, 60], [88, 99, 40]], untradeable: true, team: { promo: pr, chance: 1, xi: 0.4 }, odds: ['1 Team of the Year ' + club + ' card: 100%', 'A starting eleven card: 40% (not guaranteed)', '87+ player: 100%', '88+ player: about 40% a slot', 'TOTY cards are untradeable'] };
    PACKS['ty' + a] = { id: 'ty' + a, name: 'TOTY ' + club + ' Pack', price: 500000, count: 5, tier: 'toty', anim: a, guaranteeMin: 85, bands: [[84, 85, 45], [86, 87, 45], [88, 99, 10]], untradeable: true, team: { promo: pr, chance: 0.07 }, odds: ['TOTY card: 7% (not guaranteed)', '85+ player: 100%', '88+ player: about 10% a slot', 'TOTY cards are untradeable'] };
  });

  // v452 (JODIO): TEAM OF THE LEAGUE and PLAYER OF THE LEAGUE
  const LEAGUE_P = Object.keys(RUT.TEAM_PROMO || {}).filter(k => RUT.TEAM_PROMO[k].league && k !== 'potl' && !RUT.TEAM_PROMO[k].legend);
  PACKS.potlg = { id: 'potlg', name: 'Player of the League Guaranteed Pack', price: 20000000, count: 6, tier: 'toty', anim: 'potl', guaranteeMin: 87, bands: [[85, 87, 55], [88, 99, 45]], untradeable: true, team: { promo: 'potl', chance: 1 }, odds: ['1 Player of the League card (96): 100%', '87+ player: 100%', '88+ player: about 45% a slot', 'Player of the League cards are untradeable'] };
  PACKS.potl = { id: 'potl', name: 'Player of the League Pack', price: 1000000, count: 5, tier: 'toty', anim: 'potl', guaranteeMin: 86, bands: [[84, 85, 35], [86, 87, 50], [88, 99, 15]], untradeable: true, team: { promo: 'potl', chance: 0.06 }, odds: ['Player of the League card (96): 6% (not guaranteed)', '86+ player: 100%', '88+ player: about 15% a slot'] };
  PACKS.tylg = { id: 'tylg', name: 'Team of the League Pack', price: 500000, count: 5, tier: 'toty', anim: 'mix', guaranteeMin: 85, bands: [[84, 85, 45], [86, 87, 45], [88, 99, 10]], untradeable: true, team: { promos: LEAGUE_P, chance: 0.08 }, odds: ['Team of the League card from any of the 6 clubs: 8% (not guaranteed)', '85+ player: 100%', '88+ player: about 10% a slot'] };
  LEAGUE_P.forEach(pr => { const T = RUT.TEAM_PROMO[pr]; PACKS['ty_' + pr] = { id: 'ty_' + pr, name: T.club + ' Guaranteed Pack', price: 10000000, count: 6, tier: 'toty', anim: pr, guaranteeMin: 87, bands: [[85, 87, 62], [88, 99, 38]], untradeable: true, team: { promo: pr, chance: 1 }, odds: ['1 Team of the League ' + T.club + ' card (93 to 95): 100%', '87+ player: 100%', '88+ player: about 38% a slot', 'Team of the League cards are untradeable'] }; });

  // v458 (JODIO): Icons and Heroes
  [['icon', 'Icon', 1000000, 550000, 0.12, '88 to 95'], ['hero', 'Hero', 700000, 400000, 0.14, '85 to 89']].forEach(([k, n, g, p, ch, rg]) => {
    PACKS[k + 'g'] = { id: k + 'g', name: n + ' Guaranteed Pack', price: g, count: 6, tier: 'toty', anim: k, guaranteeMin: 86, bands: [[84, 87, 70], [88, 99, 30]], untradeable: true, team: { promo: k, chance: 1 }, odds: ['1 ' + n + ' (' + rg + '): 100%', '86+ player: 100%', '88+ player: about 30% a slot', n + ' cards are untradeable'] };
    PACKS[k + 'p'] = { id: k + 'p', name: n + ' Pack', price: p, count: 5, tier: 'toty', anim: k, guaranteeMin: 85, bands: [[84, 85, 45], [86, 87, 45], [88, 99, 10]], untradeable: true, team: { promo: k, chance: ch }, odds: [n + ' card: ' + Math.round(ch * 100) + '% (not guaranteed)', '85+ player: 100%', '88+ player: about 10% a slot'] }; });

  /** v409: which PFTY pick (1-based) a pack gives: higher overalls are rarer; `pool` 'featured' keeps to the 13 Featured cards. */
  function pftyPick(r, cfg) {
    const P = (RUT.PFTY_DATA || {}).picks || [], ids = (RUT.DB && RUT.DB.PFTY_IDS) || [];
    const w = P.map((p, i) => (!ids[i] || (cfg.pool === 'featured' && p.set !== 'featured')) ? 0 : (1 / (1 + Math.pow(Math.max(0, p.rating - 89), 2) * 0.6)) * (cfg.featuredBoost && p.set === 'featured' ? cfg.featuredBoost : 1));
    halve(w, P.map(p => p.rating >= 95)); if (RUT.State.rebirths()) halve(w, P.map(p => p.rating >= 94)); let x = r() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { if (w[i] && (x -= w[i]) <= 0) return i + 1; }
    return w.findIndex(v => v > 0) + 1;
  }

  // v155: every pack under 200,000 coins pays out less: 88+ weight x0.5, 86-87 x0.8, 83-85 x0.9 and promo chances x0.7 (the shown odds are recomputed)
  // v162 (JODIO): some packs give tradeable players, some untradeable (untradeables cannot be listed or sold, only used in squads, SBCs and evolutions)
  ['starter', 'bronze', 'silver', 'gold', 'premium', 'attack', 'mid', 'defend', 'keeper', 'cl', 'nl'].forEach(id => { if (PACKS[id]) PACKS[id].untradeable = true; });

  Object.values(PACKS).forEach(p => {
    if (!p.price || p.price >= 200000 || p.nerfed155) return;
    const tot0 = p.bands.reduce((a, b) => a + b[2], 0);
    p.bands = p.bands.map(b => [b[0], b[1], b[2] * (b[0] >= 88 ? 0.5 : b[0] >= 86 ? 0.8 : b[0] >= 83 ? 0.9 : 1)]);
    ['nlpofmChance', 'nlstarChance', 'clChance'].forEach(k => { if (p[k]) p[k] = Math.round(p[k] * 0.7 * 10000) / 10000; });
    const tot = p.bands.reduce((a, b) => a + b[2], 0), top = p.bands.filter(b => b[0] >= 88).reduce((a, b) => a + b[2], 0) / tot * 100;
    if (p.odds) p.odds = p.odds.map(t => t.replace(/about [\d.]+% a slot/, 'about ' + (Math.round(top * 10) / 10) + '% a slot').replace(/(CL promo card|Nations League Star): \d+%/, (m, n) => { const k = n === 'CL promo card' ? p.clChance : p.nlstarChance; return n + ': ' + Math.round(k * 1000) / 10 + '%'; }));
    p.nerfed155 = true;
  });

  // v434 (JODIO): twice the luck in every pack. The best band (and 86-87 in the ordinary gold packs) and every promo chance count double, up to 100%; the odds on the pack are worked out again.
  const LUCK = 2;
  Object.values(PACKS).forEach(p => {
    if (p.tier === 'bdor' || p.lucky434 || p.pfty || p.team) return; p.lucky434 = true;
    if (p.bands.length === 1) { const [a, b, w] = p.bands[0]; p.bands = [[a, b, w], [Math.ceil((a + b) / 2), b, w]]; }      // one band only: its better half is twice as likely
    else {
      const tot = p.bands.reduce((a, b) => a + b[2], 0), low = p.bands[0][0], best = p.bands[p.bands.length - 1][0], good = b => b[0] === best || low < 83 && b[0] >= 86, g = p.bands.filter(good).reduce((a, b) => a + b[2], 0) / tot, to = Math.min(0.9, g * LUCK);
      p.bands = p.bands.map(b => [b[0], b[1], b[2] / tot * 100 * (good(b) ? to / g : (1 - to) / (1 - g))]);
    }
    ['topChance', 'nlpofmChance', 'clChance', 'nlstarChance', 'fstarChance', 'promoChance'].forEach(k => { if (p[k]) p[k] = Math.min(1, p[k] * LUCK); });
    if (p.pfty) p.pfty.chance = Math.min(1, p.pfty.chance * LUCK);
    if (p.team) p.team.chance = Math.min(1, p.team.chance * LUCK);
    const T = p.bands.reduce((a, b) => a + b[2], 0), from = n => Math.round(p.bands.filter(b => b[0] >= n).reduce((a, b) => a + b[2], 0) / T * 1000) / 10, pc = v => Math.round(v * 1000) / 10 + '%';
    if (p.odds) p.odds = p.odds.map(t => t.replace(/^(8[78])\+ player: (?:about )?(?!100)[\d.]+%( a slot)?$/, (m, n) => `${n}+ player: about ${from(+n)}% a slot`)
      .replace(/^(CL promo card|Nations League Star(?: card)?|NLPOFM card|Future Star card|PFTY card|TOTY card): [\d.]+%/, (m, n) => { const v = /^TOTY/.test(n) ? p.team.chance : /^CL/.test(n) ? p.clChance : /^Nat/.test(n) ? p.nlstarChance : /^NLP/.test(n) ? p.nlpofmChance : /^Fut/.test(n) ? p.fstarChance : p.pfty.chance; return n + ': ' + pc(v); }));
  });

  // v459 (JODIO: make the special packs hard): no double luck in the packs of special cards, and these are the real chances of a special card. Guaranteed packs keep their promise.
  const HARD = { pftyh: 0.05, pftya: 0.02, pftyw: 0.04, pftyc: 0.06, pftyv: 0.1, pftyn: 0.18, tyafc: 0.025, typsg: 0.025, tylg: 0.03, potl: 0.02, iconp: 0.05, herop: 0.07 };
  Object.keys(HARD).forEach(id => { const p = PACKS[id], q = p && (p.pfty || p.team); if (!q) return; q.chance = HARD[id]; if (p.odds) p.odds = p.odds.map((t, i) => i ? t : t.replace(/: [\d.]+%/, ': ' + Math.round(HARD[id] * 1000) / 10 + '%')); });
  ['clChance', 'nlstarChance', 'nlpofmChance', 'fstarChance'].forEach(k => Object.values(PACKS).forEach(p => { if (!p[k] || p[k] >= 1 || p.tier === 'bdor') return; p[k] = Math.round(p[k] * 500) / 1000; const L = { clChance: 'CL promo card', nlstarChance: 'Nations League Star(?: card)?', nlpofmChance: 'NLPOFM card', fstarChance: 'Future Star card' }[k]; if (p.odds) p.odds = p.odds.map(t => t.replace(new RegExp('^(' + L + '): [\\d.]+%'), (m, n) => n + ': ' + Math.round(p[k] * 1000) / 10 + '%')); }));

  /* v469 (JODIO: "I don't like that there are 1,000 packs in the store"): nine packs are sold, the others only come as rewards. Three of them are PLAYER PICKS: you see the options and choose.
     opts = how many you see, take = how many you keep, w = the weight of each overall (a higher one is rarer), potl = the weight of a Player of the League card. */
  const PICK = {
    pftypick: { name: 'Player of the Year Guaranteed Pick', price: 25000000, opts: 6, take: 2, promos: ['pfty'], w: { 97: 0.22, 96: 0.35, 95: 0.7, 94: 0.8, 93: 0.8, 92: 0.6, 90: 0.4, 89: 0.4 }, anim: 'storm', text: ['2 Player of the Year cards guaranteed', 'You see 6 of them and keep 2'] },      /* v487 (JODIO): 25 million */
    totypick: { name: 'Team of the Year Pick', price: 10000000, opts: 3, take: 2, promos: ['tafc', 'tpsg'], w: { 97: 0.12, 96: 0.45, 95: 0.8, 94: 1.25 }, anim: 'afc', text: ['You see 3 Team of the Year cards and keep 2'] },
    totypick2: { name: 'Team of the Year Ultimate Pick', price: 20000000, opts: 5, take: 2, promos: ['tafc', 'tpsg'], w: { 97: 1, 96: 1, 95: 0.45, 94: 0.12 }, anim: 'psg', text: ['You see 5 Team of the Year cards and keep 2', 'Higher rated players than the 10M pick'] },
    totlpick: { name: 'Team of the League Pick', price: 15000000, opts: 4, take: 2, promos: LEAGUE_P, w: { 95: 0.45, 94: 1, 93: 1.2 }, potl: 0.06, anim: 'mix', text: ['You see 4 Team of the League or Player of the League cards and keep 2'] },
  };
  /** v487: the cards of a set and their base ids: Players of the Year have their own list. */
  const setPicks = k => (k === 'pfty' ? (RUT.PFTY_DATA || {}).picks || [] : RUT.TEAM_PROMO[k].picks), setIds = k => (k === 'pfty' ? RUT.DB.PFTY_IDS : RUT.DB.TEAM_IDS[k]);
  /** v491 (JODIO: "make it harder to pack the best players by 50%"): the best ones (top[i]) together get exactly half the chance they had. */
  function halve(L, top, f) { let s = 0, t = 0; L.forEach((x, i) => { const w = f ? x[f] : x; t += w; if (top[i]) s += w; }); if (!s || s >= t) return L; const k = (t - s) / (2 * t - s); L.forEach((x, i) => { if (top[i]) { if (f) x[f] *= k; else L[i] *= k; } }); return L; }
  /** Every card a pick can show, with its chance. */
  function pickPool(P) {
    const L = []; P.promos.concat(P.potl ? ['potl'] : []).forEach(k => { setPicks(k).forEach((q, i) => { const w = k === 'potl' ? 0 : P.w[q[1] || q.rating] || 0.3; if (k === 'potl' || w) L.push({ k, i: i + 1, w, r: q[1] || q.rating }); }); });
    if (P.potl) { const sum = L.reduce((a, x) => a + x.w, 0), n = L.filter(x => x.k === 'potl').length; L.forEach(x => { if (x.k === 'potl') x.w = sum * P.potl / (1 - P.potl) / n; }); }
    halve(L, L.map(x => x.k === 'potl' || x.r >= 96 || !L.some(q => q.r >= 96 && q.k !== 'potl') && x.r >= 95), 'w'); if (RUT.State.rebirths()) halve(L, L.map(x => x.k === 'potl' || x.r >= 95), 'w'); return L;
  }
  Object.keys(PICK).forEach(id => { const P = PICK[id], L = pickPool(P), W = L.reduce((a, x) => a + x.w, 0), by = {}; L.forEach(x => { const k = x.k === 'potl' ? 'Player of the League (96)' : x.r; by[k] = (by[k] || 0) + x.w; });
    PACKS[id] = { id, name: P.name, price: P.price, count: P.opts, tier: P.promos[0] === 'pfty' ? 'pfty' : 'toty', anim: P.anim, bands: [[93, 99, 1]], untradeable: true, pick: P, [P.promos[0] === 'pfty' ? 'pfty' : 'team']: { promos: P.promos, chance: 1, pool: 'all' }, odds: P.text.concat([P.all ? 'Rated 89 to 97' : 'Each option: ' + Object.keys(by).sort((a, b) => (/^\d/.test(b) ? +b : 99) - (/^\d/.test(a) ? +a : 99)).map(k => k + (/^\d/.test(k) ? ' rated ' : ' ') + (Math.round(by[k] / W * 1000) / 10) + '%').join(', '), 'The cards are untradeable']) }; });
  const SOLD = ['pftypick', 'totypick', 'totypick2', 'totlpick', 'pftyg1', 'icong', 'herog', 'promo', 'elite', 'gold']; Object.values(PACKS).forEach(p => { if (SOLD.indexOf(p.id) < 0) p.storeHidden = true; else p.ord = SOLD.indexOf(p.id); });
  /** Buy (or open an owned) pick: the options are drawn and saved, so a closed page never loses them. */
  function openPick(def, opts) {
    const st = RUT.State.data; if (st.pick) return { ok: true, pick: st.pick, resumed: true };
    def = Object.assign({}, def, { price: rbPrice(def.price) });
    if (opts.buy) { if (st.coins < def.price) return { ok: false, isValid: false, msg: 'Pack Failed: not enough coins (' + def.price.toLocaleString() + ' needed).' }; } else if (!st.packsOwned[def.id]) return { ok: false, msg: 'You do not own this pack' };
    const r = opts.random || Math.random, L = pickPool(def.pick).filter(x => setIds(x.k) && setIds(x.k)[x.i - 1]), out = [];
    if (def.pick.all) L.sort((a, b) => b.r - a.r || a.i - b.i).forEach(q => out.push({ k: q.k, i: q.i }));      /* v487: every card, the best first */
    else while (out.length < def.pick.opts && L.length) { let x = r() * L.reduce((a, q) => a + q.w, 0), i = 0; for (; i < L.length - 1; i++) if ((x -= L[i].w) <= 0) break; const q = L.splice(i, 1)[0], nm = (setPicks(q.k)[q.i - 1] || {}).name; if (nm && out.some(o => (setPicks(o.k)[o.i - 1] || {}).name === nm)) continue; out.push({ k: q.k, i: q.i }); }
    if (out.length < (def.pick.all ? 1 : def.pick.opts)) return { ok: false, msg: 'Pack Failed: the cards could not be loaded. Nothing was charged.' };
    if (opts.buy) st.coins -= def.price; else st.packsOwned[def.id]--;
    st.pick = { packId: def.id, opts: out, take: def.pick.take }; RUT.State.save(); return { ok: true, pick: st.pick };
  }
  const pickCard = o => RUT.DB.registerPromo(setIds(o.k)[o.i - 1], o.k, o.i);
  /** Keep the chosen options (their places in the list). */
  function takePick(idx) {
    const st = RUT.State.data, P = st.pick; if (!P) return { ok: false, msg: 'There is no pick open.' }; const S = Array.from(new Set(idx)).filter(i => P.opts[i]); if (S.length !== P.take) return { ok: false, msg: 'Choose ' + P.take + '.' };
    const items = S.map(i => { const o = P.opts[i], c = pickCard(o); return RUT.State.newItem(c.id, { promo: { baseId: setIds(o.k)[o.i - 1], type: o.k, boost: o.i }, untradeable: true }); });
    st.pick = null; items.sort((a, b) => RUT.State.card(b).rating - RUT.State.card(a).rating); items.forEach(it => st.unassigned.push(it.id)); const best = RUT.State.card(items[0]);
    try { RUT.Quests && RUT.Quests.event('pack', { packId: P.packId, best: best.rating }); } catch (e) { /* quests are optional */ }
    RUT.State.log('Picked ' + items.map(i => RUT.State.card(i).name).join(', ')); RUT.State.save();
    return { ok: true, items: items.map(i => i.id), dupes: items.filter(i => RUT.State.isDuplicate(i.id)).map(i => i.id), walkout: true, best, packId: P.packId };
  }

  function pickBand(bands, r) {
    const total = bands.reduce((a, b) => a + b[2], 0);
    let x = r() * total;
    for (const b of bands) { if ((x -= b[2]) <= 0) return b; }
    return bands[bands.length - 1];
  }

  let PACK_CAP = 99;   // v304 (JODIO): no pack except the Ballon d'Or packs can give a card above 90
  function drawCard(bands, r, pos) {
    for (let tries = 0; tries < 10; tries++) {
      const b0 = pickBand(bands, r), b = [Math.min(b0[0], PACK_CAP - 2), Math.min(b0[1], PACK_CAP)];
      const pool = RUT.DB.all.filter(c => !c.promo && c.rating >= b[0] && c.rating <= b[1] && (!pos || pos.includes(c.position)));
      if (pool.length) return pool[Math.floor(r() * pool.length)];
    }
    const any = RUT.DB.all.filter(c => !c.promo && (!pos || pos.includes(c.position)));
    return any.length ? any[Math.floor(r() * any.length)] : RUT.DB.reserves[0];
  }

  /** The weaker version of a pack for SBC rewards: the 83+ bands lose weight (86+ lose most), the guaranteed rating is 2 lower, promo cards are rarer. */
  function nerfed(def) {
    const o = Object.assign({}, def);
    o.bands = def.bands.map(b => [b[0], b[1], b[2] * (b[0] >= 88 ? 0.06 : b[0] >= 86 ? 0.15 : b[0] >= 83 ? 0.4 : 1)]);   // v192 (JODIO): SBC packs nerfed again (was 0.15 / 0.3 / 0.6)
    if (def.guaranteeMin) o.guaranteeMin = Math.max(75, def.guaranteeMin - 3);
    if (def.topChance) o.topChance = def.topChance * 0.2;
    ['nlpofmChance', 'nlstarChance', 'clChance', 'bdorChance'].forEach(k => { if (Array.isArray(def[k])) o[k] = def[k].map(v => v * 0.15); else if (def[k] && def[k] < 1) o[k] = def[k] * 0.15; });
    if (def.pfty) { o.bands = [[85, 86, 60], [87, 88, 40]]; o.guaranteeMin = 85; o.pfty = Object.assign({}, def.pfty, { chance: def.pfty.chance * 0.15 }); }      // v427 (JODIO): a PFTY pack won in an SBC holds players rated 85 to 88, and a PFTY card is far rarer (it kept its full chance before)
    o.nerfTop = true;
    return o;
  }

  /** v304: a base id for a promo card that stays within the pack cap; in the Promo Pack cards rated 89-90 are favoured. */
  function pickOk(ids, type, boost, r, def) {
    let last = ids[Math.floor(r() * ids.length)];
    for (let t = 0; t < 14; t++) {
      const id = ids[Math.floor(r() * ids.length)], c = RUT.DB.registerPromo(id, type, boost);
      if (!c || c.rating > PACK_CAP) continue; last = id;
      if (def.id !== 'promo' || c.rating >= 89 || t >= 8 || r() > 0.6) return id;
    }
    return last;
  }

  /** v160 (JODIO): Champions League cards rated 89+ are likelier: their weight is x6 in the Champions League pack and x2.5 in every other pack that can hold one (88+ was 28% of the CL cards). */
  function clPick(r, mult) {
    const L = RUT.CL.promoBase, w = L.map(id => { const c = RUT.DB.registerPromo(id, 'clpromo', 4); return c && c.rating > PACK_CAP ? 0 : c && c.rating >= 89 ? mult : 1; });
    let x = r() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < L.length; i++) { if ((x -= w[i]) <= 0) return L[i]; }
    return L[L.length - 1];
  }

  /**
   * Open a pack the user owns (or buys on the spot).
   * Returns { ok, items:[itemId...] sorted best-first, walkout:boolean }.
   */
  const PACK_FREE = 7, PACK_FEE = 200000;
  function open(packId, opts) {
    opts = opts || {};
    const st = RUT.State.data; let def = PACKS[packId];
    PACK_CAP = PACKS[packId] && (PACKS[packId].tier === 'bdor' || PACKS[packId].tier === 'pfty' || PACKS[packId].tier === 'toty') ? 99 : 90;   // v409: PFTY packs reach the PFTY overalls
    if (!def) return { ok: false, isValid: false, msg: 'Pack Failed: unknown pack.' };
    if (def.pick) return openPick(def, opts);      // v469: a player pick
    def = rbView(def);
    if (def.tier === 'bdor') return { ok: false, isValid: false, msg: 'This event has ended. Your owned players are kept.' };
    // v193 (JODIO): after 7 packs opened in a day (any pack, bought or owned) each further one costs a 200,000 fee
    const dk = (d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate())(new Date());
    if (!st.packDay || st.packDay.d !== dk) st.packDay = { d: dk, n: 0 };
    const pFee = 0;                                                               // v207 (JODIO): the extra-pack fee is gone; packs opened are still counted
    if (pFee && st.coins < pFee + (opts.buy ? def.price : 0)) return { ok: false, isValid: false, msg: 'Pack Failed: ' + PACK_FREE + ' packs opened today, each extra pack costs a ' + PACK_FEE.toLocaleString() + ' coin fee' + (opts.buy ? ' on top of its price' : '') + '.' };
    if (opts.buy && def.rbOnly && !RUT.State.rebirths()) return { ok: false, isValid: false, msg: 'Pack Failed: this pack is only sold after a rebirth.' };
    if (opts.buy && def.storeHidden) return { ok: false, isValid: false, msg: 'Pack Failed: this pack is not for sale.' };
    if (opts.buy) {
      if (st.coins < def.price) return { ok: false, isValid: false, msg: 'Pack Failed: not enough coins (' + def.price.toLocaleString() + ' needed).' };
      st.coins -= def.price;
    } else {
      if (!st.packsOwned[packId]) return { ok: false, msg: 'You do not own this pack' };
      st.packsOwned[packId]--;
    }
    st.packDay.n++; if (pFee) st.coins -= pFee;
    const r = opts.random || Math.random;
    // v100: a pack won from an SBC has weaker odds for high-rated players (opened before bought or quest packs of the same kind)
    let nerf = false;
    if (!opts.buy && st.sbcPacks && st.sbcPacks[packId] > 0) { st.sbcPacks[packId]--; nerf = true; }
    if (nerf) def = nerfed(def);
    if (RUT.State.isWeekend && RUT.State.isWeekend() && def.bands) {   // v312 (JODIO): weekend pack boost, about +50% on the chance of 88+ (and 86+) players and of promo cards (all ratings still capped as before)
      const o = Object.assign({}, def); o.bands = def.bands.map(b => [b[0], b[1], b[2] * (b[0] >= 88 ? 2.4 : b[0] >= 86 ? 1.5 : b[0] >= 83 ? 1.25 : 1)]);
      ['topChance', 'nlpofmChance', 'clChance', 'nlstarChance', 'totwChance', 'pwChance', 'promoChance'].forEach(k => { if (o[k]) o[k] = Math.min(0.95, o[k] * 1.5); }); def = o;
    }
    const cards = [];
    for (let i = 0; i < def.count; i++) cards.push(drawCard(def.bands, r, def.pos));
    if (def.guaranteeMin && !cards.some(c => c.rating >= def.guaranteeMin)) {
      cards[0] = drawCard(def.bands.filter(b => b[1] >= def.guaranteeMin).map(b => [Math.max(b[0], def.guaranteeMin), b[1], b[2]]), r, def.pos);
    }
    // published-odds slot: 88+ at topChance, otherwise 84-87 (guaranteed 84+)
    if (def.topChance) cards[0] = r() < def.topChance ? drawCard([[88, 99, 1]], r, def.pos) : drawCard(def.nerfTop ? [[def.guaranteeMin || 82, 85, 1]] : [[def.guaranteeMin >= 85 ? 85 : 84, 87, 1]], r, def.pos);
    // one roll per pack for an FC Promo (TOTW pixel-frame, +2) upgrade of the best pull
    let promoIdx = -1;
    if (def.promoChance && r() < def.promoChance) { promoIdx = 0; cards.forEach((c, i) => { if (c.rating > cards[promoIdx].rating) promoIdx = i; }); }
    let nlIdx = -1, nlBase = null;
    if (def.nlpofmChance && r() < def.nlpofmChance) { nlBase = pickOk(Object.keys(RUT.DB.NLPOFM), 'nlpofm', 5, r, def); nlIdx = 0; cards.forEach((c, i) => { if (c.rating < cards[nlIdx].rating) nlIdx = i; }); }   // an NLPOFM card takes the place of the weakest pull
    let nsIdx = -1, nsBase = null;
    if (def.nlstarChance && r() < def.nlstarChance) { nsBase = pickOk(RUT.DB.NLSTAR_IDS, 'nlstar', 3, r, def); cards.forEach((c, i) => { if (i !== nlIdx && (nsIdx < 0 || c.rating < cards[nsIdx].rating)) nsIdx = i; }); }
    let pwIdx = -1, pwBase = null;   // v249 (JODIO): a Player of the Week card (half the NL Star chance) takes the weakest free slot
    if (def.nlstarChance && RUT.DB.POTW_IDS && RUT.DB.POTW_IDS.length && r() < Math.min(0.5, def.nlstarChance * 0.5)) { pwBase = pickOk(RUT.DB.POTW_IDS, 'lpotw', 1, r, def); cards.forEach((c, i) => { if (i !== nlIdx && i !== nsIdx && (pwIdx < 0 || c.rating < cards[pwIdx].rating)) pwIdx = i; }); }
    const fsSlots = {};   // v351/v353 (JODIO): Future Star cards (young players, no PlayStyles) take the weakest free slots; def.fstarCount of them, from the best `fstarTop` potentials when set
    if (RUT.DB.FSTAR_IDS && RUT.DB.FSTAR_IDS.length && def.fstarChance && r() < def.fstarChance) {
      let pool = RUT.DB.FSTAR_IDS.slice(); if (def.fstarTop) pool = pool.sort((a, b) => (RUT.FSTAR.picks[RUT.DB.FSTAR_POS[b] - 1].pot || 0) - (RUT.FSTAR.picks[RUT.DB.FSTAR_POS[a] - 1].pot || 0)).slice(0, def.fstarTop);
      for (let n = 0; n < (def.fstarCount || 1) && pool.length; n++) { const k = Math.floor(r() * pool.length), base = pool.splice(k, 1)[0]; let w = -1; cards.forEach((c, i) => { if (i !== nlIdx && i !== nsIdx && i !== pwIdx && !fsSlots[i] && (w < 0 || c.rating < cards[w].rating)) w = i; }); if (w >= 0) fsSlots[w] = base; }
    }
    let clIdx = -1, clBase = null;     // a Champions League promo card takes the place of the weakest pull that is not already a promo
    if (def.clChance && RUT.CL && RUT.CL.promoBase.length && r() < def.clChance) { clBase = clPick(r, def.id === 'cl' || def.id === 'promo' ? 6 : 2.5); cards.forEach((c, i) => { if (i !== nlIdx && i !== nsIdx && i !== pwIdx && !fsSlots[i] && (clIdx < 0 || c.rating < cards[clIdx].rating)) clIdx = i; }); }
    if (def.promoGuarantee && nlIdx < 0 && nsIdx < 0 && pwIdx < 0 && clIdx < 0) {   // v303 (JODIO): a Promo Pack always holds at least one promo card (NL Star, Champions League or NLPOFM)
      const weakest = () => { let w = 0; cards.forEach((c, i) => { if (c.rating < cards[w].rating) w = i; }); return w; }, x = r();
      if (x < 0.45 && RUT.DB.NLSTAR_IDS && RUT.DB.NLSTAR_IDS.length) { nsBase = pickOk(RUT.DB.NLSTAR_IDS, 'nlstar', 3, r, def); nsIdx = weakest(); }
      else if (x < 0.9 && RUT.CL && RUT.CL.promoBase.length) { clBase = clPick(r, 6); clIdx = weakest(); }
      else { nlBase = pickOk(Object.keys(RUT.DB.NLPOFM), 'nlpofm', 5, r, def); nlIdx = weakest(); }
    }
    // v291 (JODIO): from 29 Oct 2026 the chance of a top-10 Ballon d'Or card grows 1 point a day (0.4 top 3, 0.6 ranks 4-10), taken from the lowest band, so the total chance stays the same
    const bdBoost = bc => { const d = Math.max(0, Math.floor((Date.now() - Date.parse('2026-10-29T00:00:00')) / 864e5) + 1) * 0.01, n = bc.length, take = Math.min(d, bc[n - 1] * 0.9); return bc.map((v, i) => i === 0 ? v + take * 0.4 : i === 1 ? v + take * 0.6 : i === n - 1 ? v - take : v); };
    let bdIdx = -1, bdRank = 0;   // a Ballon d'Or card takes the place of the weakest pull
    if (def.bdorChance && RUT.DB.BDOR_IDS && (!RUT.bdorPackable || RUT.bdorPackable())) {   // v282: from 2 Nov 2026 no new Ballon d'Or cards come out of packs
      const x = r(), bc = bdBoost(def.bdorChance), c3 = bc[0], c10 = c3 + bc[1], c14 = bc.length > 3 ? c10 + bc[2] : c10, call = c14 + (bc.length > 3 ? bc[3] : bc[2]);
      if (x < call) { bdRank = x < c3 ? 1 + Math.floor(r() * 3) : x < c10 ? 4 + Math.floor(r() * 7) : x < c14 ? 11 + Math.floor(r() * 4) : (bc.length > 3 ? 15 : 11) + Math.floor(r() * (RUT.DB.BDOR_IDS.length - (bc.length > 3 ? 14 : 10))); bdIdx = 0; cards.forEach((c, i) => { if (c.rating < cards[bdIdx].rating) bdIdx = i; }); }
    }
    let awIdx = -1, awN = 0;   // v197: an award winner card (Gerd Müller, Kopa, Yashin) takes the place of the weakest other pull
    if (def.awardChance && RUT.DB.AWARD_IDS && (!RUT.bdorPackable || RUT.bdorPackable()) && r() < def.awardChance) { const ids = RUT.DB.AWARD_IDS; awN = 1 + Math.floor(r() * ids.length); if (ids[awN - 1]) cards.forEach((c, i) => { if (i !== bdIdx && (awIdx < 0 || c.rating < cards[awIdx].rating)) awIdx = i; }); }
    let pfIdx = -1, pfN = 0;   // v409 (JODIO): a Players of the Year card takes the place of the weakest pull
    if (def.pfty && RUT.DB.PFTY_IDS && RUT.DB.PFTY_IDS.length && r() < def.pfty.chance) { pfN = pftyPick(r, def.pfty); if (pfN > 0) { pfIdx = 0; cards.forEach((c, i) => { if (c.rating < cards[pfIdx].rating) pfIdx = i; }); } }
    let tyIdx = -1, tyN = 0; const tyP = def.team && (def.team.promos ? def.team.promos[Math.floor(r() * def.team.promos.length)] : def.team.promo); if (def.team && RUT.DB.TEAM_IDS && r() < def.team.chance) {      // v446: 97s are half as likely as the rest
      const T = RUT.TEAM_PROMO[tyP].picks, lg = RUT.TEAM_PROMO[tyP].league, w = RUT.TEAM_PROMO[tyP].legend ? T.map(p => 1 / Math.pow(1.55, Math.max(0, p.rating - 87))) : T.map((p, i) => RUT.DB.TEAM_IDS[tyP][i] ? (p.rating >= 97 ? 0.12 : p.rating >= 96 ? 0.3 : p.rating >= 95 ? 0.6 : 1.25) : 0);
      { const mx = Math.max(...T.map((p, i) => (w[i] ? p.rating : 0))), tp = Math.min(96, mx); halve(w, T.map(p => p.rating >= tp)); if (RUT.State.rebirths()) halve(w, T.map(p => p.rating >= tp - 1)); }
      if (def.team.xi) { const s = [0, 0]; w.forEach((v, i) => { s[i < 11 ? 0 : 1] += v; }); w.forEach((v, i) => { w[i] = i < 11 ? v / s[0] * def.team.xi : v / s[1] * (1 - def.team.xi); }); }      // v450 (JODIO): the guaranteed pack promises a TOTY card, a starting eleven card (the first 11 picks) is only a chance
      let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if (w[i] && (x -= w[i]) <= 0) { tyN = i + 1; break; }
      if (tyN) { tyIdx = 0; cards.forEach((c, i) => { if (c.rating < cards[tyIdx].rating) tyIdx = i; }); } }
    const ut = !!def.untradeable;
    const items = cards.map((c, i) => {
      if (i === tyIdx) { const k = tyP, baseId = RUT.DB.TEAM_IDS[k][tyN - 1], card = RUT.DB.registerPromo(baseId, k, tyN); if (card) return RUT.State.newItem(card.id, { promo: { baseId, type: k, boost: tyN }, untradeable: true }); }
      if (i === pfIdx) { const baseId = RUT.DB.PFTY_IDS[pfN - 1], card = RUT.DB.registerPromo(baseId, 'pfty', pfN); if (card) return RUT.State.newItem(card.id, { promo: { baseId, type: 'pfty', boost: pfN }, untradeable: true }); }
      if (i === awIdx) { const baseId = RUT.DB.AWARD_IDS[awN - 1], card = RUT.DB.registerPromo(baseId, 'award', awN); return RUT.State.newItem(card.id, { promo: { baseId, type: 'award', boost: awN }, untradeable: true }); }
      if (i === bdIdx) { const baseId = RUT.DB.BDOR_IDS[bdRank - 1], card = RUT.DB.registerPromo(baseId, 'bdor', bdRank); return RUT.State.newItem(card.id, { promo: { baseId, type: 'bdor', boost: bdRank  }, untradeable: ut || !!def.bdorUntradeable }); }
      if (fsSlots[i]) { const fsBase = fsSlots[i], fb = RUT.DB.FSTAR_POS[fsBase], card = RUT.DB.registerPromo(fsBase, 'fstar', fb); return RUT.State.newItem(card.id, { promo: { baseId: fsBase, type: 'fstar', boost: fb }, untradeable: ut }); }
      if (i === clIdx) { const card = RUT.DB.registerPromo(clBase, 'clpromo', 4); if (card.rating <= PACK_CAP) return RUT.State.newItem(card.id, { promo: { baseId: clBase, type: 'clpromo', boost: 4  }, untradeable: ut }); }
      if (i === pwIdx) { const card = RUT.DB.registerPromo(pwBase, 'lpotw', 1); if (card.rating <= PACK_CAP) return RUT.State.newItem(card.id, { promo: { baseId: pwBase, type: 'lpotw', boost: 1 }, untradeable: ut }); }
      if (i === nsIdx) { const card = RUT.DB.registerPromo(nsBase, 'nlstar', 3); if (card.rating <= PACK_CAP) return RUT.State.newItem(card.id, { promo: { baseId: nsBase, type: 'nlstar', boost: 3  }, untradeable: ut }); }
      if (i === nlIdx) { const card = RUT.DB.registerPromo(nlBase, 'nlpofm', 5); if (card.rating <= PACK_CAP) return RUT.State.newItem(card.id, { promo: { baseId: nlBase, type: 'nlpofm', boost: 5  }, untradeable: ut }); }
      if (i === promoIdx) {
        const promo = RUT.DB.registerPromo(c.id, 'totw', 2);
        if (promo.rating <= PACK_CAP) return RUT.State.newItem(promo.id, { promo: { baseId: c.id, type: 'totw', boost: 2 }, untradeable: true });
      }
      return RUT.State.newItem(c.id, { untradeable: ut });
    });
    items.sort((a, b) => RUT.State.card(b).rating - RUT.State.card(a).rating);
    items.forEach(it => st.unassigned.push(it.id));
    const best = RUT.State.card(items[0]);
    try { RUT.Quests && RUT.Quests.event('pack', { packId, best: best.rating }); } catch (e) { /* quests are optional */ }
    RUT.State.log('Opened ' + def.name + ' — best: ' + best.name + ' ' + best.rating);
    RUT.State.save();
    const dupes = items.filter(i => RUT.State.isDuplicate(i.id)).map(i => i.id);
    return { ok: true, isValid: true, items: items.map(i => i.id), dupes, walkout: best.rating >= 86 || best.rarity === 'promo' || !!RUT.DB.signatureFor(best), best };
  }

  /* ------------------------------ Evolutions ----------------------------- */
  const EVOS = [
    { id: 'pace_merchant', name: 'Pace Merchant', desc: 'Turn a forward into a Rapid+ burner.',
      eligible: c => c.position !== 'GK' && c.rating <= 82 && c.face.pac <= 88 && c.sub.sprintSpeed >= 84 && ['ST', 'LW', 'RW', 'LM', 'RM', 'CAM'].includes(c.position),
      eligText: 'Attacker · OVR ≤ 82 · PAC ≤ 88 · Sprint Speed ≥ 84',
      objectives: [{ key: 'played', label: 'Play 2 matches', target: 2 }, { key: 'goals', label: 'Score 3 team goals', target: 3 }],
      boosts: { rating: 2, face: { pac: 4, dri: 2, sho: 1 }, sub: { acceleration: 4, sprintSpeed: 4, agility: 2, finishing: 1 }, ps: ['Rapid+'] } },
    { id: 'maestro', name: 'Midfield Maestro', desc: 'Pinged Pass+ for your engine room.',
      eligible: c => ['CM', 'CDM', 'CAM'].includes(c.position) && c.rating <= 80,
      eligText: 'CM / CDM / CAM · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'won', label: 'Win 1 match', target: 1 }],
      boosts: { rating: 2, face: { pas: 4, dri: 2 }, sub: { shortPassing: 4, vision: 4, longPassing: 3, ballControl: 2 }, ps: ['Pinged Pass+'] } },
    { id: 'wall', name: 'The Wall', desc: 'Bruiser+ defender upgrade.',
      eligible: c => ['CB', 'LB', 'RB'].includes(c.position) && c.rating <= 80,
      eligText: 'CB / LB / RB · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 2 matches', target: 2 }, { key: 'cleanSheets', label: 'Keep 1 clean sheet', target: 1 }],
      boosts: { rating: 2, face: { def: 4, phy: 3 }, sub: { standingTackle: 4, slidingTackle: 4, strength: 3, defAwareness: 3 }, ps: ['Bruiser+'] } },

    // --- 15 more Evolutions: from free to very expensive (the price is paid in coins when you start one) ---
    { id: 'poacher', name: 'Box Poacher', desc: 'A free finishing touch for a goalscorer.', cost: 0,
      eligible: c => ['ST', 'CF'].includes(c.position) && c.rating <= 78,
      eligText: 'ST / CF · OVR ≤ 78',
      objectives: [{ key: 'played', label: 'Play 2 matches', target: 2 }, { key: 'goals', label: 'Score 2 team goals', target: 2 }],
      boosts: { rating: 1, face: { sho: 3 }, sub: { finishing: 4, positioning: 4, composure: 2 }, ps: [] } },
    { id: 'clinical', name: 'Clinical Finisher', desc: 'Finesse Shot+ and sharper finishing for a forward.', cost: 5000,
      eligible: c => ['ST', 'CF', 'LW', 'RW'].includes(c.position) && c.rating <= 84,
      eligText: 'ST / CF / LW / RW · OVR ≤ 84',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'goals', label: 'Score 4 team goals', target: 4 }],
      boosts: { rating: 2, face: { sho: 4, dri: 1 }, sub: { finishing: 5, shotPower: 3, composure: 3, volleys: 3 }, ps: ['Finesse Shot+'] } },
    { id: 'sniper', name: 'Long Range Sniper', desc: 'Power Shot+ from outside the box.', cost: 8000,
      eligible: c => ['CAM', 'CM', 'LM', 'RM', 'LW', 'RW', 'CDM'].includes(c.position) && c.rating <= 82,
      eligText: 'Midfielder / winger · OVR ≤ 82',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'goals', label: 'Score 3 team goals', target: 3 }],
      boosts: { rating: 2, face: { sho: 4, phy: 1 }, sub: { longShots: 6, shotPower: 4, curve: 3 }, ps: ['Power Shot+'] } },
    { id: 'engine', name: 'Box-to-Box Engine', desc: 'Relentless+ stamina for a midfield workhorse.', cost: 10000,
      eligible: c => ['CM', 'CDM', 'CAM'].includes(c.position) && c.rating <= 82,
      eligText: 'CM / CDM / CAM · OVR ≤ 82',
      objectives: [{ key: 'played', label: 'Play 4 matches', target: 4 }, { key: 'won', label: 'Win 2 matches', target: 2 }],
      boosts: { rating: 2, face: { phy: 4, pac: 2 }, sub: { stamina: 6, strength: 3, aggression: 3, sprintSpeed: 2 }, ps: ['Relentless+'] } },
    { id: 'architect', name: 'Deep Lying Architect', desc: 'Long Ball Pass+ from the base of midfield.', cost: 12000,
      eligible: c => ['CDM', 'CM'].includes(c.position) && c.rating <= 80,
      eligText: 'CDM / CM · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'won', label: 'Win 2 matches', target: 2 }],
      boosts: { rating: 2, face: { pas: 5, def: 1 }, sub: { longPassing: 6, vision: 4, shortPassing: 3, reactions: 2 }, ps: ['Long Ball Pass+'] } },
    { id: 'fullback', name: 'Marauding Fullback', desc: 'Whipped Pass+ and legs for a wide defender.', cost: 14000,
      eligible: c => ['LB', 'RB', 'LWB', 'RWB'].includes(c.position) && c.rating <= 80,
      eligText: 'LB / RB / LWB / RWB · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'won', label: 'Win 2 matches', target: 2 }],
      boosts: { rating: 2, face: { pac: 4, pas: 2 }, sub: { crossing: 6, stamina: 4, sprintSpeed: 4, acceleration: 3 }, ps: ['Whipped Pass+'] } },
    { id: 'magician', name: 'Street Magician', desc: 'Trickster+ dribbling for a creative attacker.', cost: 15000,
      eligible: c => ['LW', 'RW', 'CAM', 'LM', 'RM'].includes(c.position) && c.rating <= 80,
      eligText: 'Winger / CAM · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'goals', label: 'Score 3 team goals', target: 3 }],
      boosts: { rating: 2, face: { dri: 5, pac: 1 }, sub: { dribbling: 5, agility: 5, balance: 4, ballControl: 4 }, ps: ['Trickster+'] } },
    { id: 'sweeper', name: 'Ball-Playing Defender', desc: 'Incisive Pass+ from the back line.', cost: 18000,
      eligible: c => ['CB', 'CDM'].includes(c.position) && c.rating <= 80,
      eligText: 'CB / CDM · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'cleanSheets', label: 'Keep 1 clean sheet', target: 1 }],
      boosts: { rating: 2, face: { pas: 4, def: 2 }, sub: { shortPassing: 4, longPassing: 5, interceptions: 4, composure: 3 }, ps: ['Incisive Pass+'] } },
    { id: 'colossus', name: 'Aerial Colossus', desc: 'Precision Header+ for a towering centre-back.', cost: 20000,
      eligible: c => c.position === 'CB' && c.rating <= 82,
      eligText: 'CB · OVR ≤ 82',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'cleanSheets', label: 'Keep 2 clean sheets', target: 2 }],
      boosts: { rating: 2, face: { phy: 5, def: 3 }, sub: { headingAccuracy: 6, jumping: 6, strength: 5, defAwareness: 2 }, ps: ['Precision Header+'] } },
    { id: 'shotstopper', name: 'Shot Stopper', desc: 'Far Reach+ and sharper reflexes for a goalkeeper.', cost: 25000,
      eligible: c => c.position === 'GK' && c.rating <= 84,
      eligText: 'GK · OVR ≤ 84',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'cleanSheets', label: 'Keep 2 clean sheets', target: 2 }],
      boosts: { rating: 2, face: { phy: 2 }, sub: { gkDiving: 5, gkReflexes: 5, gkHandling: 4, gkPositioning: 4, reactions: 3 }, ps: ['Far Reach+'] } },
    { id: 'target_man', name: 'Target Man', desc: 'Bruiser+ strength and heading for a big striker.', cost: 30000,
      eligible: c => ['ST', 'CF'].includes(c.position) && c.rating <= 85,
      eligText: 'ST / CF · OVR ≤ 85',
      objectives: [{ key: 'played', label: 'Play 4 matches', target: 4 }, { key: 'goals', label: 'Score 5 team goals', target: 5 }],
      boosts: { rating: 2, face: { phy: 5, sho: 2 }, sub: { strength: 6, headingAccuracy: 5, jumping: 4, finishing: 2 }, ps: ['Bruiser+'] } },
    { id: 'ice_cold', name: 'Ice Cold', desc: 'Dead Ball+ composure from the spot and on free kicks.', cost: 40000,
      eligible: c => c.position !== 'GK' && c.rating <= 82,
      eligText: 'Outfield · OVR ≤ 82',
      objectives: [{ key: 'played', label: 'Play 4 matches', target: 4 }, { key: 'goals', label: 'Score 4 team goals', target: 4 }],
      boosts: { rating: 1, face: { sho: 3, pas: 2 }, sub: { penalties: 8, composure: 6, fkAccuracy: 6, curve: 4 }, ps: ['Dead Ball+'] } },
    { id: 'lockdown', name: 'Lockdown Defender', desc: 'Anticipate+ and Jockey+: nothing gets past.', cost: 60000,
      eligible: c => ['CB', 'LB', 'RB', 'CDM'].includes(c.position) && c.rating <= 84,
      eligText: 'CB / LB / RB / CDM · OVR ≤ 84',
      objectives: [{ key: 'played', label: 'Play 5 matches', target: 5 }, { key: 'cleanSheets', label: 'Keep 3 clean sheets', target: 3 }],
      boosts: { rating: 3, face: { def: 5, pac: 3, phy: 2 }, sub: { standingTackle: 5, interceptions: 5, defAwareness: 5, reactions: 3 }, ps: ['Anticipate+', 'Jockey+'] } },
    { id: 'rising_star', name: 'Rising Star', desc: 'A young talent grows into a star.', cost: 100000,
      eligible: c => c.position !== 'GK' && c.rating <= 80 && (c.details && c.details.age != null ? c.details.age <= 21 : false),
      eligText: 'Outfield · age ≤ 21 · OVR ≤ 80',
      objectives: [{ key: 'played', label: 'Play 5 matches', target: 5 }, { key: 'won', label: 'Win 3 matches', target: 3 }, { key: 'goals', label: 'Score 5 team goals', target: 5 }],
      boosts: { rating: 4, face: { pac: 3, sho: 3, pas: 3, dri: 3, def: 3, phy: 3 }, sub: { acceleration: 3, sprintSpeed: 3, finishing: 3, shortPassing: 3, dribbling: 3, ballControl: 3, strength: 3 }, ps: ['Technical+'] } },
    { id: 'legend', name: 'Legendary Upgrade', desc: 'The ultimate step for a world-class player.', cost: 250000,
      eligible: c => c.position !== 'GK' && c.rating >= 84 && c.rating <= 90,
      eligText: 'Outfield · OVR 84-90',
      objectives: [{ key: 'played', label: 'Play 8 matches', target: 8 }, { key: 'won', label: 'Win 5 matches', target: 5 }, { key: 'goals', label: 'Score 10 team goals', target: 10 }],
      boosts: { rating: 3, face: { pac: 2, sho: 3, pas: 3, dri: 3, def: 2, phy: 2 }, sub: { finishing: 3, vision: 3, ballControl: 3, dribbling: 3, composure: 4, reactions: 3 }, ps: ['First Touch+'] } },
    // --- v120: 10 expensive Evolutions (150,000 to 600,000 coins), for strong cards ---
    { id: 'elite_finisher', name: 'Elite Finisher', desc: 'Finesse Shot+ and Power Shot+ for a top forward.', cost: 150000,
      eligible: c => ['ST', 'CF', 'LW', 'RW'].includes(c.position) && c.rating >= 80 && c.rating <= 86,
      eligText: 'ST / CF / LW / RW · OVR 80-86',
      objectives: [{ key: 'played', label: 'Play 6 matches', target: 6 }, { key: 'goals', label: 'Score 8 team goals', target: 8 }],
      boosts: { rating: 3, face: { sho: 4, pac: 2, dri: 2 }, sub: { finishing: 5, shotPower: 4, longShots: 4, composure: 4 }, ps: ['Finesse Shot+', 'Power Shot+'] } },
    { id: 'midfield_general', name: 'Midfield General', desc: 'Pinged Pass+ and Tiki Taka+ for a top midfielder.', cost: 180000,
      eligible: c => ['CM', 'CDM', 'CAM'].includes(c.position) && c.rating >= 80 && c.rating <= 86,
      eligText: 'CM / CDM / CAM · OVR 80-86',
      objectives: [{ key: 'played', label: 'Play 6 matches', target: 6 }, { key: 'won', label: 'Win 4 matches', target: 4 }],
      boosts: { rating: 3, face: { pas: 5, dri: 3, def: 2 }, sub: { shortPassing: 5, longPassing: 5, vision: 5, ballControl: 4 }, ps: ['Pinged Pass+', 'Tiki Taka+'] } },
    { id: 'iron_wall', name: 'Iron Wall', desc: 'Bruiser+ and Anticipate+ for a top centre-back.', cost: 200000,
      eligible: c => ['CB'].includes(c.position) && c.rating >= 80 && c.rating <= 86,
      eligText: 'CB · OVR 80-86',
      objectives: [{ key: 'played', label: 'Play 6 matches', target: 6 }, { key: 'cleanSheets', label: 'Keep 4 clean sheets', target: 4 }],
      boosts: { rating: 3, face: { def: 5, phy: 4, pac: 2 }, sub: { standingTackle: 5, slidingTackle: 4, interceptions: 5, defAwareness: 5, strength: 4 }, ps: ['Bruiser+', 'Anticipate+'] } },
    { id: 'wing_wizard', name: 'Wing Wizard', desc: 'Trickster+ and Whipped Pass+ for a top winger.', cost: 220000,
      eligible: c => ['LW', 'RW', 'LM', 'RM'].includes(c.position) && c.rating >= 78 && c.rating <= 86,
      eligText: 'LW / RW / LM / RM · OVR 78-86',
      objectives: [{ key: 'played', label: 'Play 7 matches', target: 7 }, { key: 'goals', label: 'Score 9 team goals', target: 9 }],
      boosts: { rating: 3, face: { dri: 5, pac: 3, pas: 3 }, sub: { dribbling: 5, agility: 5, crossing: 5, curve: 4, sprintSpeed: 2 }, ps: ['Trickster+', 'Whipped Pass+'] } },
    { id: 'sweeper_keeper', name: 'Sweeper Keeper', desc: 'Far Reach+ and a huge step up for a top goalkeeper.', cost: 250000,
      eligible: c => c.position === 'GK' && c.rating >= 78 && c.rating <= 88,
      eligText: 'GK · OVR 78-88',
      objectives: [{ key: 'played', label: 'Play 7 matches', target: 7 }, { key: 'cleanSheets', label: 'Keep 5 clean sheets', target: 5 }],
      boosts: { rating: 4, face: { pac: 4, sho: 4, pas: 4, dri: 4, phy: 3 }, sub: { gkDiving: 6, gkReflexes: 6, gkHandling: 5, gkPositioning: 5, gkKicking: 5 }, ps: ['Far Reach+'] } },
    { id: 'dead_ball_king', name: 'Dead Ball King', desc: 'Dead Ball+ and Power Shot+ from set pieces and distance.', cost: 280000,
      eligible: c => c.position !== 'GK' && c.rating >= 80 && c.rating <= 88,
      eligText: 'Outfield · OVR 80-88',
      objectives: [{ key: 'played', label: 'Play 8 matches', target: 8 }, { key: 'goals', label: 'Score 10 team goals', target: 10 }],
      boosts: { rating: 2, face: { sho: 4, pas: 3 }, sub: { fkAccuracy: 10, penalties: 10, longShots: 6, curve: 6, shotPower: 4, composure: 4 }, ps: ['Dead Ball+', 'Power Shot+'] } },
    { id: 'complete_forward', name: 'Complete Forward', desc: 'First Touch+ and Technical+ for an 84-90 striker.', cost: 320000,
      eligible: c => ['ST', 'CF'].includes(c.position) && c.rating >= 84 && c.rating <= 90,
      eligText: 'ST / CF · OVR 84-90',
      objectives: [{ key: 'played', label: 'Play 8 matches', target: 8 }, { key: 'won', label: 'Win 5 matches', target: 5 }, { key: 'goals', label: 'Score 12 team goals', target: 12 }],
      boosts: { rating: 3, face: { sho: 3, pac: 2, dri: 3, pas: 3, phy: 2 }, sub: { finishing: 4, positioning: 4, ballControl: 4, dribbling: 3, heading: 3, composure: 4 }, ps: ['First Touch+', 'Technical+'] } },
    { id: 'metronome', name: 'The Metronome', desc: 'Incisive Pass+ and Pinged Pass+ for an 84-90 playmaker.', cost: 380000,
      eligible: c => ['CM', 'CDM', 'CAM'].includes(c.position) && c.rating >= 84 && c.rating <= 90,
      eligText: 'CM / CDM / CAM · OVR 84-90',
      objectives: [{ key: 'played', label: 'Play 9 matches', target: 9 }, { key: 'won', label: 'Win 6 matches', target: 6 }],
      boosts: { rating: 3, face: { pas: 4, dri: 3, def: 2, phy: 2 }, sub: { shortPassing: 4, longPassing: 5, vision: 5, ballControl: 4, composure: 4, stamina: 3 }, ps: ['Incisive Pass+', 'Pinged Pass+'] } },
    { id: 'fullback_legend', name: 'Fullback Legend', desc: 'Whipped Pass+ and Relentless+ for an 82-90 full-back.', cost: 450000,
      eligible: c => ['LB', 'RB', 'LWB', 'RWB'].includes(c.position) && c.rating >= 82 && c.rating <= 90,
      eligText: 'LB / RB / LWB / RWB · OVR 82-90',
      objectives: [{ key: 'played', label: 'Play 9 matches', target: 9 }, { key: 'cleanSheets', label: 'Keep 4 clean sheets', target: 4 }],
      boosts: { rating: 3, face: { pac: 3, def: 4, pas: 3, phy: 3 }, sub: { crossing: 5, stamina: 5, standingTackle: 4, interceptions: 4, sprintSpeed: 2, shortPassing: 3 }, ps: ['Whipped Pass+', 'Relentless+'] } },
    { id: 'ballon_dor', name: 'Golden Ball', desc: 'The most expensive upgrade: a world-class outfielder becomes a monster.', cost: 600000,
      eligible: c => c.position !== 'GK' && c.rating >= 86 && c.rating <= 91,
      eligText: 'Outfield · OVR 86-91',
      objectives: [{ key: 'played', label: 'Play 12 matches', target: 12 }, { key: 'won', label: 'Win 8 matches', target: 8 }, { key: 'goals', label: 'Score 15 team goals', target: 15 }],
      boosts: { rating: 4, face: { pac: 3, sho: 4, pas: 4, dri: 4, def: 3, phy: 3 }, sub: { finishing: 4, vision: 4, ballControl: 4, dribbling: 4, composure: 5, reactions: 4, shortPassing: 4 }, ps: ['First Touch+', 'Technical+'] } },
  ];
  /* v351 (JODIO): 30 Future Star evolutions: six position groups x five tiers, only for Future Star cards. Tier N needs tier N-1 done. A card never passes its potential (card.pot). */
  /* v358 (JODIO): Future Star evolution tasks follow the position. Keys starting p_ count that player's own stat in the match (goals, assists, key passes, dribbles, tackles won, interceptions, passes, saves); the others are team results. */
  const FS_TASKS = {
    st: [['p_goal', 'Score ', ' goals', [2, 4, 6, 9, 12]], ['p_sot', 'Hit the target ', ' times', [3, 6, 9, 13, 18]]],
    wg: [['p_skill', 'Complete ', ' dribbles', [5, 10, 15, 22, 30]], ['p_ast', 'Make ', ' assists', [1, 2, 4, 6, 8]]],
    am: [['p_key', 'Create ', ' chances (key passes)', [3, 6, 10, 15, 21]], ['p_ast', 'Make ', ' assists', [1, 2, 4, 6, 8]]],
    cm: [['p_pc', 'Complete ', ' passes', [15, 35, 60, 90, 130]], ['p_int', 'Make ', ' interceptions', [2, 4, 7, 10, 14]]],
    fb: [['p_tkw', 'Win ', ' tackles', [3, 6, 10, 15, 21]], ['p_key', 'Create ', ' chances (key passes)', [1, 3, 5, 8, 11]]],
    cb: [['cleanSheets', 'Keep ', ' clean sheets', [1, 2, 3, 5, 7]], ['p_int', 'Make ', ' interceptions', [3, 6, 10, 15, 21]]],
  };
  const FS_GROUPS = [
    { key: 'st', name: 'Striker', pos: ['ST', 'CF'], face: { sho: 3, pac: 2, dri: 2, phy: 1 }, sub: { finishing: 4, positioning: 4, shotPower: 3, acceleration: 2, ballControl: 2 }, ps: [null, 'Finesse Shot', null, 'First Touch', null], gt: [null, null, 'timef', null, 'crash'] },
    { key: 'wg', name: 'Winger', pos: ['LW', 'RW', 'LM', 'RM'], face: { pac: 3, dri: 3, pas: 1, sho: 1 }, sub: { acceleration: 3, sprintSpeed: 3, dribbling: 4, agility: 3, crossing: 2 }, ps: [null, 'Trickster', null, 'Whipped Pass', null], gt: [null, null, 'escape', null, 'pincr'] },
    { key: 'am', name: 'Playmaker', pos: ['CAM'], face: { pas: 3, dri: 3, sho: 2 }, sub: { vision: 4, shortPassing: 4, ballControl: 3, longShots: 2, curve: 2 }, ps: [null, 'Incisive Pass', null, 'Technical', null], gt: [null, null, 'perfp', null, 'range'] },
    { key: 'cm', name: 'Midfielder', pos: ['CM', 'CDM'], face: { pas: 3, def: 2, phy: 2, dri: 1 }, sub: { shortPassing: 3, longPassing: 3, interceptions: 3, stamina: 4, strength: 2 }, ps: [null, 'Pinged Pass', null, 'Relentless', null], gt: [null, null, 'switch', null, 'lane'] },
    { key: 'fb', name: 'Full-back', pos: ['LB', 'RB', 'LWB', 'RWB'], face: { def: 3, pac: 2, pas: 2, phy: 1 }, sub: { standingTackle: 3, interceptions: 3, stamina: 4, crossing: 3, sprintSpeed: 2 }, ps: [null, 'Relentless', null, 'Whipped Pass', null], gt: [null, null, 'charge', null, 'pincr'] },
    { key: 'cb', name: 'Defender', pos: ['CB'], face: { def: 4, phy: 3, pac: 1, pas: 1 }, sub: { standingTackle: 4, slidingTackle: 3, defAwareness: 4, strength: 4, heading: 3 }, ps: [null, 'Bruiser', null, 'Anticipate', null], gt: [null, null, 'shadow', null, 'ditch'] },
  ];
  const FS_TIERS = [
    { n: 1, label: 'Rising', ovr: 2, cost: 100000, obj: [['played', 'Play 2 matches', 2]] },
    { n: 2, label: 'Prospect', ovr: 3, cost: 250000, obj: [['played', 'Play 4 matches', 4], ['won', 'Win 2 matches', 2]] },
    { n: 3, label: 'Breakthrough', ovr: 3, cost: 500000, obj: [['played', 'Play 6 matches', 6]] },
    { n: 4, label: 'Star', ovr: 4, cost: 900000, obj: [['played', 'Play 8 matches', 8], ['won', 'Win 5 matches', 5]] },
    { n: 5, label: 'Prime', ovr: 4, cost: 1500000, obj: [['played', 'Play 10 matches', 10], ['won', 'Win 7 matches', 7]] },
  ];
  FS_GROUPS.forEach(g => FS_TIERS.forEach(t => {
    const mult = 0.5 + t.n * 0.25, scale = o => { const r = {}; Object.keys(o).forEach(k => { r[k] = Math.max(1, Math.round(o[k] * mult)); }); return r; };
    EVOS.push({ id: 'fs_' + g.key + '_' + t.n, fs: true, tier: t.n, group: g.key, name: g.name + ' ' + t.n + ': ' + t.label, desc: 'Future Star ' + g.name.toLowerCase() + ' upgrade, step ' + t.n + ' of 5.', cost: t.cost,
      eligible: c => c.promo === 'fstar' && (c.fsTier || 0) === t.n - 1,   // v359 (JODIO): any Future Star can take any group's evolution
      eligText: 'Any Future Star · ' + (t.n > 1 ? 'step ' + (t.n - 1) + ' done' : 'first step'),
      objectives: t.obj.map(o => ({ key: o[0], label: o[1], target: o[2] })).concat(FS_TASKS[g.key].map(q => ({ key: q[0], label: q[1] + q[3][t.n - 1] + q[2], target: q[3][t.n - 1] }))),
      boosts: { rating: t.ovr, face: scale(g.face), sub: scale(g.sub), ps: g.ps[t.n - 1] ? [g.ps[t.n - 1]] : [], gt1: g.gt[t.n - 1] ? [g.gt[t.n - 1]] : [] } });
  }));
  /* v366 (JODIO): the five-step path gives OVR, stats, 2 normal PlayStyles (steps 2, 4) and 2 normal Gametraits (steps 3, 5). v365:  PlayStyle+ and Gametrait+ come from separate Future Star evolutions: a player takes up to 4 of each, any Future Star card, nothing else needed. */
  const GKPS = ['Far Reach+', 'Footwork+', 'Cross Claimer+', 'Deflector+', 'Far Throw+', '1v1 Close Down+'];
  const FSX_PS = Array.from(new Set(Object.values(RUT.DB.PLAYSTYLES || {}).map(x => x.name).filter(n => /\+$/.test(n))));
  const FSX_MAX = 3, FSX_GT_MAX = 2;   // v409 (JODIO): a card holds 2 Gametraits+ at most
  FSX_PS.forEach(ps => {
    const base = ps.replace(/\+$/, ''), other = base === 'Power Shot' ? 'Finesse Shot' : base === 'Finesse Shot' ? 'Power Shot' : null, gk = GKPS.includes(ps);
    EVOS.push({ id: 'fsx_ps_' + base.toLowerCase().replace(/[^a-z0-9]/g, ''), fsx: true, kind: 'ps', name: ps + ' (PlayStyle)', desc: 'Adds ' + ps + '. A Future Star takes up to ' + FSX_MAX + ' PlayStyle+ evolutions.', cost: 250000,
      eligible: c => c.promo === 'fstar' && (c.fsxPs || 0) < FSX_MAX && (c.position === 'GK') === gk && !(c.playStyles || []).some(x => x === ps || x === base || (other && x.replace(/\+$/, '') === other) || (ps === 'Rapid+' && x === 'Quick Step+') || (ps === 'Quick Step+' && x === 'Rapid+'))
        && (ps !== 'Rapid+' || c.sub.sprintSpeed >= 88) && (ps !== 'Quick Step+' || c.sub.acceleration >= 88),
      eligText: (gk ? 'Future Star keeper' : 'Future Star outfielder') + ' · ' + FSX_MAX + ' PlayStyle+ max' + (ps === 'Rapid+' ? ' · needs 88 sprint speed' : ps === 'Quick Step+' ? ' · needs 88 acceleration' : ''),
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'won', label: 'Win 2 matches', target: 2 }],
      boosts: { rating: 0, face: {}, sub: {}, ps: [ps], gt: [] } });
  });
  (RUT.GT ? RUT.GT.LIST : []).forEach(t => {
    EVOS.push({ id: 'fsx_gt_' + t.k, fsx: true, kind: 'gt', name: t.name + '+ (Gametrait)', desc: 'Adds ' + t.name + '+. A Future Star takes up to ' + FSX_GT_MAX + ' Gametrait+ evolutions.', cost: 250000,
      eligible: c => c.promo === 'fstar' && (c.fsxGt || 0) < FSX_GT_MAX && t.pos.indexOf(c.position) >= 0 && !(c.gtX || []).includes(t.k) && !(c.gtN || []).includes(t.k),
      eligText: 'Future Star who plays ' + t.pos.join('/') + ' · ' + FSX_GT_MAX + ' Gametrait+ max',
      objectives: [{ key: 'played', label: 'Play 3 matches', target: 3 }, { key: 'won', label: 'Win 2 matches', target: 2 }],
      boosts: { rating: 0, face: {}, sub: {}, ps: [], gt: [t.k] } });
  });
  const MAX_ACTIVE_EVOS = 3;

  function startEvo(evoId, itemId) {
    const st = RUT.State.data, evo = EVOS.find(e => e.id === evoId);
    const it = st.items[itemId];
    if (!evo || !it) return { ok: false, msg: 'Invalid evolution' };
    if (st.evos.active[itemId]) return { ok: false, msg: 'Item is already evolving' };
    if (Object.keys(st.evos.active).length >= MAX_ACTIVE_EVOS) return { ok: false, msg: 'Max ' + MAX_ACTIVE_EVOS + ' active Evolutions' };
    if (it.evo && it.evo.applied.includes(evoId)) return { ok: false, msg: 'Already completed this Evolution' };
    if (!evo.eligible(RUT.State.card(it))) return { ok: false, msg: 'Card is not eligible' };
    const cost = evo.cost || 0;
    if (cost > st.coins) return { ok: false, msg: 'Not enough coins: ' + evo.name + ' costs ' + cost.toLocaleString() + '.' };
    if (cost) RUT.State.addCoins(-cost, 'Evolution: ' + evo.name);
    st.evos.active[itemId] = { evoId, progress: Object.assign({}, st.evoBank) }; st.evoBank = {};      // v491: what the rebirth bonus had left over goes to the next evolution
    RUT.State.save();
    return { ok: true, msg: RUT.State.card(it).name + ' started ' + evo.name + (cost ? ' (−' + cost.toLocaleString() + ' coins)' : '') };
  }

  /**
   * Called after each match with { won, goalsFor, goalsAgainst }. Only evolving
   * players who were in the starting XI progress. Completed evos apply boosts.
   */
  function onMatch(result) {
    const st = RUT.State.data, done = [];
    Object.keys(st.evos.active).forEach(itemId => {
      if (!RUT.State.isInSquad(itemId)) return;
      const a = st.evos.active[itemId], evo = EVOS.find(e => e.id === a.evoId);
      const p = a.progress, b4 = Object.assign({}, p);
      p.played = (p.played || 0) + 1;
      p.goals = (p.goals || 0) + result.goalsFor;
      p.won = (p.won || 0) + (result.won ? 1 : 0);
      p.cleanSheets = (p.cleanSheets || 0) + (result.goalsAgainst === 0 ? 1 : 0);
      { const me = (result.players || []).find(x => x.t === 0 && x.n === RUT.State.card(st.items[itemId]).name), PM = { p_goal: 'goal', p_sot: 'sot', p_skill: 'skill', p_ast: 'ast', p_key: 'key', p_pc: 'pc', p_int: 'int', p_tkw: 'tkw', p_save: 'save' };
        if (me) Object.keys(PM).forEach(k => { p[k] = (p[k] || 0) + (me[PM[k]] || 0); }); }
      { const k = RUT.State.rebirthK() - 1; if (k > 0) { const B = a.bonus || (a.bonus = {}); Object.keys(p).forEach(q => { const x = Math.round((p[q] - (b4[q] || 0)) * k * 100) / 100; if (x > 0) { p[q] = Math.round((p[q] + x) * 100) / 100; B[q] = Math.round(((B[q] || 0) + x) * 100) / 100; } }); } }      // v491: each match counts for 1.2 matches after a rebirth
      if (evo.objectives.every(o => (p[o.key] || 0) >= o.target)) {
        if (a.bonus) { st.evoBank = st.evoBank || {}; evo.objectives.forEach(o => { const x = Math.min(a.bonus[o.key] || 0, (p[o.key] || 0) - o.target); if (x > 0) st.evoBank[o.key] = Math.min(1, Math.round(((st.evoBank[o.key] || 0) + x) * 100) / 100); }); }
        const it = st.items[itemId];
        it.evo = it.evo || { applied: [], boosts: { rating: 0, face: {}, sub: {}, ps: [] } };
        const b = it.evo.boosts;
        const c0 = RUT.State.card(it); let gain = evo.boosts.rating;
        if (evo.fs && c0.pot) { const gap = Math.max(0, c0.pot - c0.rating), left = Math.max(1, 3 - (c0.fsTier || 0)); gain = Math.min(gain, Math.max(1, Math.ceil(gap / left))); }   // v358: a Future Star needs at least 3 evolutions to reach his potential
        b.rating += gain;
        Object.entries(evo.boosts.face).forEach(([k, v]) => { b.face[k] = (b.face[k] || 0) + v; });
        Object.entries(evo.boosts.sub).forEach(([k, v]) => { b.sub[k] = (b.sub[k] || 0) + v; });
        b.ps = Array.from(new Set(b.ps.concat(evo.boosts.ps))); b.gt = Array.from(new Set((b.gt || []).concat(evo.boosts.gt || []))); b.gt1 = Array.from(new Set((b.gt1 || []).concat(evo.boosts.gt1 || [])));
        it.evo.applied.push(evo.id);
        delete st.evos.active[itemId];
        done.push(RUT.State.card(it).name + ' completed ' + evo.name + '!');
        if (evo.fs) { const c1 = RUT.State.card(it); (RUT.Evo.fsDone = RUT.Evo.fsDone || []).push({ name: c1.name, pos: c1.position, before: c0.rating, after: c1.rating, step: evo.tier, evo: evo.name, ps: evo.boosts.ps }); }
        RUT.State.log('Evolution complete: ' + RUT.State.card(it).name + ' (' + evo.name + ')');
        try { RUT.Quests && RUT.Quests.event('evo'); } catch (e) { /* quests are optional */ }
      }
    });
    return done;
  }

  /* v485 (JODIO): the players of every pack can be sold and traded, except Ballon d'Or cards */
  Object.values(PACKS).forEach(p => { p.untradeable = false; if (p.odds) p.odds = p.odds.map(t => /Ballon/.test(t) ? t : t.replace(/are untradeable/i, 'can be sold and traded')); });

  /* v491 (JODIO): the best players are 50% harder to pack, in every pack: half the chance of an 88+ player in each slot and of a special card. Guaranteed packs keep their promise, only the best cards in them are rarer. */
  Object.values(PACKS).forEach(p => {
    if (p.pick || p.tier === 'bdor') return; const T = p.bands.map(b => b[0] >= 88); halve(p.bands, T, 2); if (p.topChance) p.topChance /= 2;
    ['nlpofmChance', 'clChance', 'nlstarChance', 'fstarChance'].forEach(k => { if (p[k] && p[k] < 1) p[k] = Math.round(p[k] * 5000) / 10000; }); [p.pfty, p.team].forEach(q => { if (q && q.chance < 1) q.chance = Math.round(q.chance * 5000) / 10000; });
    const tot = p.bands.reduce((a, b) => a + b[2], 0), from = n => Math.round(p.bands.filter(b => b[0] >= n).reduce((a, b) => a + b[2], 0) / tot * 1000) / 10, pc = v => Math.round(v * 1000) / 10 + '%', ch = (p.pfty || p.team || {}).chance;
    if (p.odds) p.odds = p.odds.map((t, i) => i === 0 && ch && ch < 1 ? t.replace(/: [\d.]+%/, ': ' + pc(ch)) : /^88\+ player: (?!100)/.test(t) ? '88+ player: about ' + from(88) + '% a slot' : t.replace(/^(CL promo card|Nations League Star(?: card)?|NLPOFM card|Future Star card): (?!100)[\d.]+%/, (m, n) => n + ': ' + pc(/^CL/.test(n) ? p.clChance : /^Nat/.test(n) ? p.nlstarChance : /^NLP/.test(n) ? p.nlpofmChance : p.fstarChance)));
  });

  /* v498 (JODIO: "more packs under 500k with higher luck in rebirth 1"): six packs that are only sold from the first rebirth on. Their odds below are the real ones: written last, so none of the older luck changes and not the rebirth nerf touch them. */
  [['rbgold', 'Phoenix Gold Pack', 60000, 'gold', 5, 84, [[83, 85, 62], [86, 87, 33], [88, 99, 5]], {}],
    ['rbelite', 'Phoenix Elite Pack', 125000, 'gold', 6, 86, [[83, 85, 35], [86, 87, 54], [88, 99, 11]], {}],
    ['rbstar', 'Phoenix Promo Pack', 200000, 'promo', 5, 86, [[84, 85, 35], [86, 87, 51], [88, 99, 14]], { clChance: 0.3, nlstarChance: 0.3 }],
    ['rbhero', 'Phoenix Hero Pack', 275000, 'toty', 5, 86, [[84, 85, 32], [86, 87, 52], [88, 99, 16]], { anim: 'hero', team: { promo: 'hero', chance: 0.2 } }, 'Hero card'],
    ['rbicon', 'Phoenix Icon Pack', 375000, 'toty', 5, 87, [[84, 85, 24], [86, 87, 56], [88, 99, 20]], { anim: 'icon', team: { promo: 'icon', chance: 0.15 } }, 'Icon card'],
    ['rbpoty', 'Phoenix Player of the Year Pack', 475000, 'pfty', 5, 87, [[84, 85, 18], [86, 87, 57], [88, 99, 25]], { anim: 'nova', pfty: { chance: 0.1, pool: 'all' } }, 'Player of the Year card']
  ].forEach(([id, name, price, tier, count, g, bands, x, sp], i) => {
    const c = (x.team || x.pfty || {}).chance;
    PACKS[id] = Object.assign({ id, name, price, tier, count, guaranteeMin: g, bands, rbOnly: true, untradeable: false, ord: -10 + i,
      odds: (sp ? [sp + ': ' + Math.round(c * 100) + '% (not guaranteed)'] : []).concat(x.clChance ? ['CL promo card: ' + x.clChance * 100 + '%', 'Nations League Star card: ' + x.nlstarChance * 100 + '%'] : [], ['88+ player: about ' + bands[2][2] + '% a slot', 'Better luck, only after a rebirth']) }, x);
  });

  /** v494 (JODIO: "make all packs be nerfed on rebirth 1"): from the first rebirth on every pack is weaker again: half the chance of its best players in each slot and of every special card. What is guaranteed stays. */
  function nerfRb(p) {
    if (p.pick) { const L = pickPool(p.pick), W = L.reduce((a, x) => a + x.w, 0), by = {}; L.forEach(x => { const k = x.k === 'potl' ? 'Player of the League (96)' : x.r + ' rated'; by[k] = (by[k] || 0) + x.w; }); return Object.assign({}, p, { odds: p.pick.text.concat(['After a rebirth, each option: ' + Object.keys(by).sort((a, b) => (parseInt(b) || 99) - (parseInt(a) || 99)).map(k => k + ' ' + Math.round(by[k] / W * 1000) / 10 + '%').join(', ')]) }); }
    const o = Object.assign({}, p, { bands: p.bands.map(b => b.slice()) }), hi = Math.max(...o.bands.map(b => b[0])), lo = Math.min(...o.bands.map(b => b[0])), best = hi >= 86 ? 86 : hi; if (hi > lo) halve(o.bands, o.bands.map(b => b[0] >= best && b[0] > lo), 2);
    ['topChance', 'nlpofmChance', 'clChance', 'nlstarChance', 'fstarChance'].forEach(k => { if (o[k] && o[k] < 1) o[k] /= 2; }); ['pfty', 'team'].forEach(k => { if (o[k] && o[k].chance < 1) o[k] = Object.assign({}, o[k], { chance: o[k].chance / 2 }); });
    const tot = o.bands.reduce((a, b) => a + b[2], 0), from = Math.round(o.bands.filter(b => b[0] >= 88).reduce((a, b) => a + b[2], 0) / tot * 1000) / 10, half = (m, v) => ': ' + Math.round(v * 50) / 100 + '%';
    if (o.odds) o.odds = o.odds.map(t => /100%|\+ player/.test(t) && !/^88\+/.test(t) ? t : /^88\+ player/.test(t) ? '88+ player: about ' + from + '% a slot' : t.replace(/: ([\d.]+)%/, half)); return o;
  }
  /* v499 (JODIO: "make packs in rebirth 1 10-20% cheaper"): every pack costs 15% less after a rebirth. The store and open() both read the price from here. */
  const RB_OFF = 0.15, rbPrice = n => (RUT.State.rebirths() ? Math.round(n * (1 - RB_OFF) / 250) * 250 : n);
  const rbView = p => { if (!p || !RUT.State.rebirths()) return p; const o = p.rbOnly ? p : nerfRb(p); return Object.assign({}, o, { price: rbPrice(p.price), oldPrice: p.price }, o.odds && { odds: o.odds.map(t => /PFTY|TOTY|Players? of the (Year|League)|Team of the (Year|League)/i.test(t) ? t.replace(/can be sold and traded/i, 'cannot be sold after a rebirth') : t) }); };

  RUT.Packs = { view: rbView, pftyPick, PACKS, open, takePick, pickCard, pickPool, PICK };
  RUT.Evo = { EVOS, MAX_ACTIVE_EVOS, startEvo, onMatch };
})();
