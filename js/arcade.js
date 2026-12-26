/* =============================================================================
 * arcade.js  —  v400 (JODIO): the Arcade menu
 * -----------------------------------------------------------------------------
 * One menu for the whole game, in the arcade look of design 5, with the banner
 * stage of design 1 and the spotlight player card of design 2.
 *
 *   Four places: PLAY, CLUB, MARKET, GOALS (+ MORE for guides and account).
 *   One screen: a rail on the left, a stage with your real player cards in the
 *   middle, the list of that place on the right, KICK OFF always one tap away.
 *
 * It needs nothing from the old tab bar. main.js hands over its view table and
 * card renderer in install(); the header, the phone tab bar and the MORE sheet
 * are static markup in index.html that this file keeps up to date.
 * Style: css/arcade.css. Switch the motion off with ?nofx=1 or the system
 * "reduce motion" setting.
 * ========================================================================== */
(function () {
  'use strict';
  window.RUT = window.RUT || {};

  /* ------------------------------ icons -------------------------------- */
  // 8x8 pixel icons, drawn as one path each (see the project notes)
  const ICON = {
    ball: 'M2 0h4v1H2zM1 1h6v1H1zM0 2h8v1H0zM0 3h8v1H0zM0 4h8v1H0zM0 5h8v1H0zM1 6h6v1H1zM2 7h4v1H2z',
    play: 'M0 0h1v1H0zM0 1h3v1H0zM0 2h5v1H0zM0 3h7v1H0zM0 4h7v1H0zM0 5h5v1H0zM0 6h3v1H0zM0 7h1v1H0z',
    shirt: 'M1 0h2v1H1zM5 0h2v1H5zM0 1h8v1H0zM0 2h8v1H0zM0 3h1v1H0zM2 3h4v1H2zM7 3h1v1H7zM2 4h4v1H2zM2 5h4v1H2zM2 6h4v1H2zM2 7h4v1H2z',
    bag: 'M2 0h4v1H2zM2 1h1v1H2zM5 1h1v1H5zM1 2h6v1H1zM0 3h8v1H0zM0 4h8v1H0zM0 5h8v1H0zM0 6h8v1H0zM1 7h6v1H1z',
    star: 'M3 0h2v1H3zM3 1h2v1H3zM0 2h8v1H0zM1 3h6v1H1zM2 4h4v1H2zM2 5h4v1H2zM1 6h2v1H1zM5 6h2v1H5zM1 7h1v1H1zM6 7h1v1H6z',
    bars: 'M0 1h8v1H0zM0 3h8v1H0zM0 5h8v1H0z',
    home: 'M3 0h2v1H3zM2 1h4v1H2zM1 2h6v1H1zM0 3h8v1H0zM0 4h2v1H0zM3 4h2v1H3zM6 4h2v1H6zM0 5h2v1H0zM3 5h2v1H3zM6 5h2v1H6zM0 6h2v1H0zM3 6h2v1H3zM6 6h2v1H6zM0 7h8v1H0z',
  };
  const ic = (k, cls) => `<svg class="ax-ic${cls ? ' ' + cls : ''}" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${ICON[k]}"/></svg>`;
  const RAIL_ICON = { play: 'play', club: 'shirt', market: 'bag', goals: 'star', more: 'bars' };

  /* --------------------------- the four places ------------------------- */
  // item: [view, label, one line about it, extras, badge]
  const SECTIONS = {
    play: { label: 'PLAY', desc: 'Pick a match and go.', groups: [
      ['Find a match', [['play', 'Kick off', 'Play a match now'], ['casual', 'Casual match', 'Pick any two teams'], ['online', 'Online match', 'Quick match or invite a friend'], ['rivals', 'Rivals & Champions', 'Divisions and finals']]],
      ['Competitions', [['league', 'League', 'Your season table'], ['top5', 'Top 5 Leagues', 'PL, LaLiga, Serie A and more', { t5: 'lg' }], ['top5', 'Champions League', 'Europe\'s best', { t5: 'ucl' }], ['cup', 'Knockout cup', 'Three rounds, big prizes'], ['campaign', 'Campaign', 'Ten fixtures, season prizes']]],
      ['Challenges', [['battles', 'Squad battles', 'Weekly rank against the AI'], ['penalties', 'Penalty shootout', 'Score and save'], ['freekicks', 'Free-kick shootout', 'Bend it over the wall'], ['play', 'Testing ground', 'Practise freely', { train: 1 }]]],
    ] },
    club: { label: 'CLUB', desc: 'Build, upgrade and manage your team.', groups: [
      ['Your team', [['squad', 'Squad', 'XI, subs and chemistry'], ['tactics', 'Tactics', 'Style and set pieces'], ['club', 'My club', 'All your players'], ['unassigned', 'Unassigned', 'Items waiting for a place', null, 'un'], ['staff', 'Staff & training', 'Coaches and sessions'], ['pstats', 'Player stats', 'Goals, ratings and form'], ['compare', 'Compare players', 'Side by side stats']]],
      ['Grow your players', [['evo', 'Evolutions', 'Upgrade your cards'], ['fsevo', 'Future Star evolutions', 'Grow young stars to their potential'], ['fsprog', 'Future Star progress', 'Every step and task'], ['fsgal', 'Future Stars', 'See all 30 cards']]],
      ['Style and friends', [['kits', 'Kit & Stadium', 'Design your kit and arena'], ['friends', 'Friends', 'Head to head']]],
    ] },
    market: { label: 'MARKET', desc: 'Buy, sell and open packs.', groups: [
      ['Transfers', [['market', 'Search players', 'Find a player to buy', { mt: 'search' }], ['market', 'Transfer list', 'Your listings', { mt: 'tl' }], ['market', 'Watchlist', 'Players you follow', { mt: 'wl' }], ['trade', 'Trade room', 'Swap or gift players with a friend']]],
      ['Packs and promos', [['store', 'Store', 'Open packs'], ['promoshop', 'Promo shop', 'Promo players']]],
      ['Challenges', [['sbc', 'SBCs', 'Build squads for rewards']]],
    ] },
    goals: { label: 'GOALS', desc: 'Finish challenges for rewards.', groups: [
      ['Every day', [['moments', 'Moments', 'Challenges with rewards'], ['quests', 'Quests', 'Token goals, daily and long goals', null, 'qr'], ['scout', 'Daily scout', 'A free player every day', null, 'sc']]],
      ['Progress', [['trophies', 'Trophy room', 'Level, streak and achievements', null, 'tr']]],
    ] },
    more: { label: 'MORE', desc: 'Guides and your account.', groups: [
      ['Guides', [['rules', 'Match rules', 'How it plays'], ['playstyles', 'PlayStyles guide', 'What each one does'], ['gametraits', 'Gametraits guide', 'What each one does']]],
      ['Account', [['updates', 'Update log', 'What changed in each version'], ['settings', 'Settings and saves', 'Options, account, transfer code']]],
    ] },
  };
  const ORDER = ['play', 'club', 'market', 'goals', 'more'];
  const CYCLE = ['play', 'club', 'market', 'goals'];       // the order the home screen shows itself in when nobody is touching it
  const HUBS = { home: 'play', playhub: 'play', leaguehub: 'play', clubhub: 'club', markethub: 'market', sbchub: 'market', goalshub: 'goals' };

  // which place a screen belongs to (for the highlighted tab and the trail at the top)
  const SEC_OF = { 'sbc-build': 'market', bdorgal: 'club', coach: 'club', fsgal: 'club', pstats: 'club', friends: 'club', trophies: 'goals', moments: 'goals', scout: 'goals', quests: 'goals', top5: 'play', league: 'play' };
  ORDER.forEach(k => SECTIONS[k].groups.forEach(g => g[1].forEach(it => { if (!SEC_OF[it[0]] && !(it[0] === 'play' && it[3])) SEC_OF[it[0]] = k; })));
  SEC_OF.play = 'play';
  const secOf = v => HUBS[v] || SEC_OF[v] || '';
  const labelOf = v => { for (const k of ORDER) for (const g of SECTIONS[k].groups) for (const it of g[1]) if (it[0] === v) return it[1]; return ''; };

  /* ------------------------------ state -------------------------------- */
  const A = { sec: 'play', stage: 'play', star: 0, n: 0, auto: false, lastView: '', timer: 0 };
  let U = null;                                     // what main.js handed over
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]nofx=1/.test(location.search);
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');

  /* ----------------------------- the data ------------------------------ */
  let moverCache = null;
  function movers() {   // the three biggest risers on the market in the last 24 hours (a short while cached, the sums are not free)
    if (moverCache && Date.now() - moverCache.at < 20000) return moverCache.list;
    let list = [];
    try {
      const M = RUT.Market, DB = RUT.DB;
      list = DB.players.map(c => ({ c, s: M.priceStats(c.id) })).filter(x => x.s).sort((a, b) => b.s.change24 - a.s.change24).slice(0, 3);
    } catch (e) { list = []; }
    moverCache = { at: Date.now(), list };
    return list;
  }
  function ctx() {
    const st = U.D(), State = RUT.State, SBC = RUT.SBC, DB = RUT.DB;
    const slots = (st.squad && st.squad.slots) || [];
    const xi = slots.map(id => (id ? { id, c: State.card(id) } : null)).filter(x => x && x.c).sort((a, b) => b.c.rating - a.c.rating);
    const inXI = new Set(slots.filter(Boolean));
    const bench = (st.club || []).filter(id => !inXI.has(id)).map(id => ({ id, c: State.card(id) })).filter(x => x.c).sort((a, b) => b.c.rating - a.c.rating);
    const cards = State.squadCards();
    let rating = 0, chem = 0;
    try { rating = SBC.squadRating(cards.map(c => (c ? c.rating : 0))); chem = SBC.chemistry(cards).total; } catch (e) { /* new club */ }
    let fs = [];
    try { if (RUT.EVENT === 'fstar') fs = (DB.FSTAR_IDS || []).map(id => DB.all.find(c => c.promo === 'fstar' && c.baseId === id)).filter(Boolean).sort((a, b) => b.rating - a.rating).slice(0, 3); } catch (e) { /* optional */ }
    const Q = RUT.Quests, P = RUT.Progress, Mo = RUT.Moments;
    let daily = [], qReady = 0, prog = 0, streak = 0;
    try { daily = Q.list().filter(q => q.daily); qReady = Q.readyCount(); } catch (e) { /* optional */ }
    try { prog = P.ready(); streak = P.info().streak; } catch (e) { /* optional */ }
    const scout = !!(RUT.Scout && RUT.Scout.state && !RUT.Scout.state().taken);
    let stars = 0, starsTotal = 0;
    try { stars = Mo.stars(); starsTotal = Mo.total(); } catch (e) { /* optional */ }
    const packs = Object.entries(st.packsOwned || {}).filter(([, n]) => n > 0).reduce((a, [, n]) => a + n, 0);
    return { st, xi, bench, rating, chem, fs, daily, qReady, prog, streak, scout, stars, starsTotal, packs, un: (st.unassigned || []).length, rec: st.stats || { wins: 0, draws: 0, losses: 0 } };
  }
  const badgeOf = (k, d) => ({ un: d.un, qr: d.qReady, tr: d.prog, sc: d.scout ? 1 : 0 }[k] || 0);
  const railBadge = (sec, d) => sec === 'club' ? d.un : sec === 'goals' ? d.qReady + d.prog + (d.scout ? 1 : 0) : 0;

  /* ----------------------------- card helpers -------------------------- */
  // a real card, drawn by the game, in a box that is the right size for a scale
  const CW = 160, CH = 236;
  const cardBox = (c, s, o) => `<div class="ax-cs" style="--s:${s};--w:${Math.round(CW * s)}px;--h:${Math.round(CH * s)}px"><div class="ax-sc">${U.cardHTML(c, o)}</div></div>`;
  const fan = (list, attrOf, tagOf) => {
    const pos = list.length === 1 ? [0] : list.length === 2 ? [-1, 1] : [-1, 0, 1];
    return `<div class="ax-fan">${list.map((x, i) => `<div class="ax-fc" style="--k:${pos[i]};--z:${pos[i] === 0 ? 3 : 1}">${cardBox(x.c || x, 0.74, Object.assign({ attrs: attrOf(x) }, tagOf ? { tag: tagOf(x) } : {}))}</div>`).join('')}</div>`;
  };
  const openAttr = x => x.id ? `data-act="player" data-item="${x.id}"` : `data-act="price" data-card="${x.id || (x.c && x.c.id)}"`;

  /* ------------------------------ the stage ---------------------------- */
  const btn = (cls, act, v, label, extra) => `<button class="ax-btn ${cls}" data-act="${act}" data-v="${v}"${extra || ''}>${label}</button>`;

  function slidePlay(d) {
    const top = d.xi.slice(0, 3);
    return `<article class="ax-slide" data-for="play"><div class="ax-bn">
      <div class="ax-bn-t"><small class="ax-kicker">MATCH DAY</small><h2 class="ax-h2">KICK OFF</h2>
        <p class="ax-p">XI rated <b>${d.rating}</b>, chemistry <b>${d.chem}/24</b>. Record <b>${d.rec.wins}W ${d.rec.draws}D ${d.rec.losses}L</b>.</p>
        <div class="ax-cta">${btn('y', 'nav', 'play', ic('play') + 'KICK OFF')}${btn('', 'hub-go', 'online', 'PLAY ONLINE')}</div></div>
      ${top.length ? fan(top, x => openAttr(x)) : ''}</div></article>`;
  }
  function spotInner(d) {
    const x = d.xi[Math.min(A.star, d.xi.length - 1)] || d.bench[0];
    if (!x) return `<div class="ax-bn"><div class="ax-bn-t"><small class="ax-kicker">YOUR CLUB</small><h2 class="ax-h2">NO PLAYERS YET</h2><p class="ax-p">Open your starter pack in the Store to get your first cards.</p><div class="ax-cta">${btn('y', 'nav', 'store', 'OPEN STORE')}</div></div></div>`;
    const c = x.c, DB = RUT.DB;
    const nm = String(c.name || '').toUpperCase();
    const lg = (DB.LEAGUES && DB.LEAGUES[c.league] && DB.LEAGUES[c.league].short) || '';
    return `<div class="ax-spot-word" aria-hidden="true">${esc(c.position)}</div><div class="ax-beam" aria-hidden="true"></div>
      <div class="ax-spot-card">${cardBox(c, 1.15, { attrs: `data-act="player" data-item="${x.id}"` })}</div>
      <div class="ax-spot-i"><small class="ax-kicker">SPOTLIGHT</small><h2 class="ax-h2 sm">${esc(nm)}</h2>
        <ul class="ax-chips"><li><b>${c.rating}</b> OVR</li><li>${esc(c.position)}</li>${lg ? `<li>${esc(lg)}</li>` : ''}</ul>
        <div class="ax-cta">${btn('y', 'nav', 'squad', 'OPEN SQUAD')}${btn('', 'nav', 'club', 'MY CLUB')}</div></div>`;
  }
  const slideClub = d => `<article class="ax-slide ax-spot" data-for="club">${spotInner(d)}</article>`;
  function slideMarket(d) {
    const m = movers();
    return `<article class="ax-slide" data-for="market"><div class="ax-bn">
      <div class="ax-bn-t"><small class="ax-kicker">TRANSFER MARKET</small><h2 class="ax-h2">PRICES MOVE</h2>
        <p class="ax-p">${m.length ? 'Biggest risers today.' : 'Search for a player to buy or sell.'} ${d.packs ? `<b>${d.packs}</b> pack${d.packs === 1 ? '' : 's'} ready to open.` : ''}</p>
        <div class="ax-cta">${btn('y', 'hub-go', 'market', ic('bag') + 'SEARCH', ' data-mt="search"')}${btn('', 'nav', 'store', d.packs ? 'OPEN PACKS' : 'STORE')}</div></div>
      ${m.length ? fan(m, x => `data-act="price" data-card="${x.c.id}"`, x => (x.s.change24 >= 0 ? '+' : '') + x.s.change24.toFixed(1) + '%') : ''}</div></article>`;
  }
  function slideGoals(d) {
    const done = d.daily.filter(q => q.claimed || q.ready).length, tot = d.daily.length || 4;
    const pct = Math.round(100 * Math.min(1, done / tot)), spot = d.fs.length ? d.fs.map(c => ({ c })) : (d.bench.length >= 3 ? d.bench.slice(0, 3) : d.xi.slice(3, 6));
    return `<article class="ax-slide" data-for="goals"><div class="ax-bn">
      <div class="ax-bn-t"><small class="ax-kicker">${d.fs.length ? 'FUTURE STARS 2026' : 'DAILY CHALLENGES'}</small><h2 class="ax-h2">MOMENTS</h2>
        <p class="ax-p">Earn coins and packs. <b>${d.stars}/${d.starsTotal}</b> stars${d.qReady ? `, <b>${d.qReady}</b> reward${d.qReady === 1 ? '' : 's'} to claim` : ''}.</p>
        <div class="ax-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${done}"><i style="width:${pct}%"></i><span>${done}/${tot} DAILY</span></div>
        <div class="ax-cta">${btn('y', 'nav', 'moments', 'ENTER MOMENTS')}${btn('', 'nav', 'quests', d.qReady ? 'CLAIM (' + d.qReady + ')' : 'QUESTS')}</div></div>
      ${spot.length ? fan(spot, x => x.id ? openAttr(x) : `data-act="price" data-card="${x.c.id}"`) : ''}</div></article>`;
  }

  /* ------------------------------ the panel ---------------------------- */
  function panel(sec, n) {
    const S = SECTIONS[sec], d = ctx();
    let i = 0, lo = 0;
    // v425 (JODIO): on a phone each place shows its few main choices as tiles; the rest waits behind one MORE button (css .lo). Anything with something waiting in it always shows.
    const TOP = { play: ['online', 'rivals', 'top5', 'penalties', 'freekicks', 'casual', 'battles'], club: ['squad', 'club', 'tactics', 'evo'], market: ['store', 'market:search', 'market:tl', 'sbc'], goals: ['moments', 'quests', 'scout', 'trophies'] }[sec];
    const low = (it, x, b) => { if (!TOP || b) return ''; const on = !x.train && (TOP.includes(it[0]) || TOP.includes(it[0] + ':' + x.mt)); if (!on) lo++; return on ? '' : ' lo'; };
    const body = S.groups.map(([g, items]) => `<h3 class="ax-grp">${esc(g)}</h3>` + items.map(it => {
      const x = it[3] || {}, b = it[4] ? badgeOf(it[4], d) : 0;
      return `<button class="ax-it${low(it, x, b)}" role="menuitem" data-act="hub-go" data-v="${it[0]}"${x.mt ? ` data-mt="${x.mt}"` : ''}${x.t5 ? ` data-t5="${x.t5}"` : ''}${x.train ? ' data-train="1"' : ''} data-d="${esc(it[2])}" style="--i:${i++}"><i class="ax-gt" aria-hidden="true">&gt;</i><span class="ax-tw">${esc(it[1])}</span><em class="ax-d">${esc(it[2])}</em>${b ? `<b class="ax-bdg">${b}</b>` : ''}</button>`;
    }).join('')).join('');
    const more = sec === 'more' ? `<button class="ax-it" role="menuitem" data-ax="fullscreen" data-d="Make the game fill the screen" style="--i:${i++}"><i class="ax-gt" aria-hidden="true">&gt;</i><span class="ax-tw">Full screen</span><em class="ax-d">Make the game fill the screen</em></button><button class="ax-it" role="menuitem" data-ax="logout" data-d="Save and leave this club" style="--i:${i++}"><i class="ax-gt" aria-hidden="true">&gt;</i><span class="ax-tw">Log out</span><em class="ax-d">Save and leave this club</em></button>` : '';
    return `<div class="ax-win ${n % 2 ? 'axA' : 'axB'}" data-sec="${sec}"><h2 class="ax-ptitle">${S.label}</h2><p class="ax-pdesc">${esc(S.desc)}</p>
      <div class="ax-plist" role="menu" aria-label="${S.label}">${body}${more}${lo ? '<button class="ax-moreb" type="button" aria-expanded="false" onclick="const p=this.parentNode.classList.toggle(\'all\');this.setAttribute(\'aria-expanded\',p);this.textContent=p?\'SHOW LESS\':\'MORE\'">MORE</button>' : ''}</div><p class="ax-pinfo" id="ax-info" aria-live="polite">&nbsp;</p></div>`;
  }

  /* ----------------------------- the screen ---------------------------- */
  function ticker(d) {
    const bits = [];
    if (d.streak) bits.push(`LOGIN STREAK: ${d.streak} DAY${d.streak === 1 ? '' : 'S'}`);
    bits.push(`SQUAD RATING ${d.rating}  CHEMISTRY ${d.chem}/24`);
    if (d.fs.length) bits.push('FUTURE STARS 2026 IS LIVE');
    if (d.un) bits.push(`${d.un} ITEM${d.un === 1 ? '' : 'S'} WAITING IN UNASSIGNED`);
    if (d.qReady) bits.push(`${d.qReady} QUEST REWARD${d.qReady === 1 ? '' : 'S'} TO CLAIM`);
    if (d.packs) bits.push(`${d.packs} PACK${d.packs === 1 ? '' : 'S'} READY TO OPEN`);
    bits.push(`MOMENTS: ${d.stars}/${d.starsTotal} STARS`);
    bits.push('NEW: THE ARCADE MENU');
    const one = bits.map(b => `<span>${esc(b)}</span>`).join('<i>*</i>');
    return `<div class="ax-mq" aria-hidden="true">${one}<i>*</i>${one}<i>*</i></div>`;
  }
  function screen(sec, isHome) {
    const entering = A.lastView !== U.App.view;
    if (isHome) setTimeout(() => { const b = document.querySelector('#mnav [data-axsec=play]'); if (b) b.classList.add('on'); }, 0);
    if (entering) { A.sec = sec; A.stage = sec === 'more' ? 'play' : sec; A.n = 0; A.star = 0; A.auto = !!isHome && !reduce() && !matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)').matches; }      // v425: on a phone the page never changes under your thumb
    const d = ctx();
    const rail = ORDER.map(k => {
      const b = railBadge(k, d), on = k === A.sec;
      return `<button class="ax-mi${on ? ' on' : ''}" data-sec="${k}" aria-pressed="${on}">${ic(RAIL_ICON[k], 'ax-ar')}<span>${SECTIONS[k].label}</span>${b ? `<b class="ax-bdg">${b}</b>` : ''}</button>`;
    }).join('');
    const dock = d.xi.slice(0, 4).map((x, i) => `<button class="ax-dk${i === A.star ? ' on' : ''}" data-star="${i}" aria-label="Spotlight ${esc(x.c.name)}"><div class="ax-cs" style="--s:.62;--w:99px;--h:146px"><div class="ax-sc">${U.cardHTML(x.c, { mini: false })}</div></div></button>`).join('') + `<button class="ax-dkall" data-act="nav" data-v="club">${ic('shirt')}<span>MY<br>CLUB</span></button>`;
    return `<section class="ax ax-screen" data-sec="${A.sec}" data-stage="${A.stage}"><div class="ax-crt"><div class="ax-stars" aria-hidden="true"></div>
      <div class="ax-grid">
        <div class="ax-col ax-left"><div class="ax-brand"><div class="ax-title">FC RETRO 27</div><div class="ax-sub">3D ARCADE EDITION</div></div>
          <nav class="ax-rail" aria-label="Main menu">${rail}</nav>
          <button class="ax-kick" data-act="nav" data-v="play">${ic('play')}<span>KICK OFF</span></button></div>
        <div class="ax-col ax-mid"><div class="ax-stage">${slidePlay(d)}${slideClub(d)}${slideMarket(d)}${slideGoals(d)}</div>
          ${dock ? `<div class="ax-dockw"><small class="ax-dl">YOUR STARS</small><div class="ax-dock">${dock}</div></div>` : ''}</div>
        <div class="ax-col ax-right">${panel(A.sec, A.n)}</div>
      </div>
      <div class="ax-ticker">${ticker(d)}</div><div class="ax-scan" aria-hidden="true"></div><div class="ax-vig" aria-hidden="true"></div></div></section>`;
  }

  /* --------------------------- live behaviour -------------------------- */
  function stopAuto() { clearInterval(A.timer); A.timer = 0; }
  function startAuto() {
    stopAuto();
    if (!A.auto || reduce()) return;
    A.timer = setInterval(() => {
      if (!document.querySelector('.ax-screen') || (U.App.match) || document.querySelector('#modal-root .modal')) return;
      select(CYCLE[(CYCLE.indexOf(A.sec) + 1) % CYCLE.length], true);
    }, 7000);
  }
  function select(sec, auto) {
    const root = $('.ax-screen'); if (!root || !SECTIONS[sec]) return;
    if (!auto) { A.auto = false; stopAuto(); }
    if (sec === A.sec) return;
    A.sec = sec; A.n++;
    if (sec !== 'more') A.stage = sec;
    root.dataset.sec = sec; root.dataset.stage = A.stage;
    root.querySelectorAll('.ax-mi').forEach(b => { const on = b.dataset.sec === sec; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const right = root.querySelector('.ax-right'); if (right) { right.innerHTML = panel(sec, A.n); right.classList.remove('m3-swing'); void right.offsetWidth; right.classList.add('m3-swing'); }
    if (RUT.Menu3D) RUT.Menu3D.go(sec);
  }
  function spotlight(i) {
    const root = $('.ax-screen'); if (!root) return;
    const d = ctx(); A.star = Math.max(0, Math.min(i, d.xi.length - 1));
    const sl = root.querySelector('.ax-spot'); if (sl) sl.innerHTML = spotInner(d);
    root.querySelectorAll('.ax-dk').forEach((b, k) => b.classList.toggle('on', k === A.star));
    select('club');
  }
  function info(el) { const p = $('#ax-info'); if (p) p.textContent = el && el.dataset.d ? el.dataset.d : '\u00a0'; }

  // the header, the phone bar, the trail: kept in step with the screen after every render
  function header(view, names) {
    const sec = secOf(view), hub = !!HUBS[view];
    document.querySelectorAll('[data-axsec]').forEach(b => { const on = b.dataset.axsec === sec && view !== 'home'; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.body.classList.toggle('ax-hub', hub);
    const cr = $('#crumbs');
    if (cr) cr.innerHTML = hub ? '' : `<a href="#" data-act="nav" data-v="home">HOME</a><i>&gt;</i>${sec && sec !== 'more' ? `<a href="#" data-act="nav" data-v="${sec}hub">${SECTIONS[sec].label}</a><i>&gt;</i>` : ''}<b>${esc(String((names && names[view]) || labelOf(view)).toUpperCase())}</b>`;
    let d = null; try { d = ctx(); } catch (e) { /* before the club is loaded */ }
    if (!d) return;
    const r = $('#hdr-rating'); if (r) r.textContent = String(d.rating);
    const set = (k, n) => document.querySelectorAll(`[data-axbdg="${k}"]`).forEach(e => { e.textContent = n ? String(n) : ''; e.hidden = !n; });
    set('club', d.un); set('goals', d.qReady + d.prog + (d.scout ? 1 : 0));
  }

  // runs after every render()
  function after() {
    const was = A.lastView; A.lastView = U.App.view;
    if (was != null && was !== U.App.view) { const v = $('#view'); if (v) { v.classList.remove('m3-in'); void v.offsetWidth; v.classList.add('m3-in'); clearTimeout(A.inT); A.inT = setTimeout(() => v.classList.remove('m3-in'), 450); } }   // v413: every screen opens by stepping forward into it
    if (RUT.Menu3D) { if ($('.ax-screen')) { RUT.Menu3D.go(A.sec); RUT.Menu3D.mount(); } else RUT.Menu3D.stop(); }
    if (!$('.ax-screen')) { stopAuto(); return; }
    if (was !== U.App.view || !A.timer) startAuto();
  }

  /* ---------------------------- MORE sheet ----------------------------- */
  function buildMore() {
    const body = $('#ax-more-body'); if (!body) return;
    body.innerHTML = SECTIONS.more.groups.map(([g, items]) => `<h3 class="ax-grp">${esc(g)}</h3>` + items.map(it => `<button class="ax-it" data-act="nav" data-v="${it[0]}"><i class="ax-gt" aria-hidden="true">&gt;</i><span>${esc(it[1])}</span><em class="ax-d">${esc(it[2])}</em></button>`).join('')).join('');
  }
  function fullscreen() {
    if (document.fullscreenElement || !document.fullscreenEnabled) return;
    document.documentElement.requestFullscreen().catch(() => { const n = $('#ax-more .ax-note'); if (n) n.textContent = 'Full screen is not available here. The game still fits your screen.'; });
  }

  function bindOnce() {
    const more = $('#ax-more');
    const closeMore = () => { if (more && more.open) more.close(); };
    let hoverT = 0;   // a row is chosen when the pointer rests on it, not when it only crosses it on the way to the list
    document.addEventListener('pointerover', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const mi = e.target.closest && e.target.closest('.ax-mi'); if (mi) { clearTimeout(hoverT); hoverT = setTimeout(() => select(mi.dataset.sec), 110); return; }
      const it = e.target.closest && e.target.closest('.ax-it'); if (it) { info(it); A.auto = false; stopAuto(); return; }
      if (e.target.closest && e.target.closest('.ax-grid') && A.auto && e.movementX !== undefined && (e.movementX || e.movementY)) { A.auto = false; stopAuto(); }
    });
    document.addEventListener('pointerout', e => { if (e.target.closest && e.target.closest('.ax-mi')) clearTimeout(hoverT); });
    document.addEventListener('focusin', e => {
      const mi = e.target.closest && e.target.closest('.ax-mi'); if (mi) { select(mi.dataset.sec); return; }
      const it = e.target.closest && e.target.closest('.ax-it'); if (it) info(it);
    });
    document.addEventListener('click', e => {
      const t = e.target; if (!t || !t.closest) return;
      const mi = t.closest('.ax-mi'); if (mi) { select(mi.dataset.sec); return; }
      const dk = t.closest('.ax-dk'); if (dk) { spotlight(+dk.dataset.star); return; }
      const ax = t.closest('[data-ax]');
      if (ax) {
        if (ax.dataset.ax === 'more') { if (more) { buildMore(); more.showModal(); const m = $('#ax-more-btn'); if (m) m.setAttribute('aria-expanded', 'true'); } }
        else if (ax.dataset.ax === 'close') closeMore();
        else if (ax.dataset.ax === 'fullscreen') fullscreen();
        else if (ax.dataset.ax === 'logout') { const b = $('#btn-logout'); if (b) b.click(); }
        return;
      }
      if (more && more.open && (t === more || t.closest('[data-act="nav"]') || t.closest('#btn-logout'))) closeMore();
    });
    if (more) more.addEventListener('close', () => { const m = $('#ax-more-btn'); if (m) m.setAttribute('aria-expanded', 'false'); });
    // arrow keys move through the rail and the list
    document.addEventListener('keydown', e => {
      const t = e.target; if (!t || !t.closest || !/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key)) return;
      const mi = t.closest('.ax-mi'), it = t.closest('.ax-it');
      if (mi) {
        const all = [...document.querySelectorAll('.ax-mi')], i = all.indexOf(mi);
        if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length].focus(); }
        else if (e.key === 'ArrowRight') { const f = document.querySelector('.ax-right .ax-it'); if (f) { e.preventDefault(); f.focus(); } }
      } else if (it && it.closest('.ax-right')) {
        const all = [...document.querySelectorAll('.ax-right .ax-it')], i = all.indexOf(it);
        if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(all.length - 1, i + 1)].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); all[Math.max(0, i - 1)].focus(); }
        else if (e.key === 'ArrowLeft') { const r = document.querySelector('.ax-mi.on'); if (r) { e.preventDefault(); r.focus(); } }
      }
    });
    // Full screen needs a deliberate tap: try once on the first phone navigation tap
    let tried = false;
    const mnav = $('#mnav');
    if (mnav) mnav.addEventListener('click', e => { if (!tried && e.target.closest('[data-act="nav"]') && matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)').matches) { tried = true; fullscreen(); } });
  }

  /* ------------------------------ hand-over ---------------------------- */
  function install(u) {
    U = u;
    if (/[?&]nofx=1/.test(location.search)) document.documentElement.classList.add('ax-still');
    const V = u.VIEWS;
    V.home = () => screen('play', true);
    V.playhub = V.leaguehub = () => screen('play');
    V.clubhub = () => screen('club');
    V.markethub = V.sbchub = () => screen('market');
    V.goalshub = () => screen('goals');
    bindOnce(); buildMore();
  }

  RUT.Arcade = { install, after, header, secOf, SECTIONS, ic, select, ctx, on: () => true };
})();
