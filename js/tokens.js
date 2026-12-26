/* v503 (JODIO): TOKENS. A second currency for the Player of the Year, Team of the Year, Team of the League and Player of the League cards (never Icons or Heroes).
   Get them from trade-ins, very hard token quests, stake challenges, or coins. Spend them in the Token Shop. main.js gives this file its screen helpers in RUT.Tokens.ui. */
window.RUT = window.RUT || {};
RUT.Tokens = (function () {
  const TOP = 10000, LOW = 1000, TOP_VALUE = 20000000, TRADE_IN = 0.25, GIFT = 300;
  const GROUPS = [['all', 'All'], ['pfty', 'Player of the Year'], ['toty', 'Team of the Year'], ['totl', 'Team of the League'], ['potl', 'Player of the League']];
  const COIN_PACKS = [[100, 600000], [500, 2750000], [2000, 10000000]];
  const OPP = {
    world: { name: 'World Class FC', short: 'WCF', lo: 83, hi: 87, pool: 'players', label: 'World Class (83-87)' },
    elite: { name: 'Token Elite', short: 'ELI', lo: 88, hi: 95, pool: 'players', specials: true, label: 'Elite (88-95)' },
    titans: { name: 'Token Titans', short: 'TTN', lo: 92, hi: 99, pool: 'players', specials: true, label: 'Titans (92-99)' },
  };
  const margin = r => r.score[0] - r.score[1];
  const topScorer = r => Math.max(0, ...(r.players || []).filter(p => p.t === 0).map(p => p.goal || 0));
  /* each quest pays once a day; you may try as often as you like */
  const QUESTS = [
    { id: 'hat', title: 'Hat-trick Hero', opp: 'elite', pay: 300, goal: 'Win, and one of your players scores 3 or more.', test: r => r.won && topScorer(r) >= 3 },
    { id: 'wall', title: 'Brick Wall', opp: 'elite', pay: 400, goal: 'Win without conceding. They get at most 1 shot on target.', test: r => r.won && r.score[1] === 0 && r.stats.onTarget[1] <= 1 },
    { id: 'demo', title: 'Demolition', opp: 'titans', pay: 600, goal: 'Win by 4 goals or more.', test: r => r.won && margin(r) >= 4 },
    { id: 'gold', title: 'Gold Standard', opp: 'world', pay: 700, goal: 'Win with a team where every player is rated 82 or lower.', need: cards => cards.every(c => c.rating <= 82), needMsg: 'Every player in your team must be rated 82 or lower.', test: r => r.won },
    { id: 'perfect', title: 'The Perfect Match', opp: 'titans', pay: 1200, goal: 'Win by 3+, no goals against, 60%+ of the ball and no fouls.', test: r => r.won && margin(r) >= 3 && r.score[1] === 0 && r.stats.possession[0] >= 60 && r.stats.fouls[0] === 0 },
  ];
  /* stake challenges: the stake is taken at kick-off; fail (or quit) and it is gone */
  const STAKES = [
    { id: 's1', title: 'Safe Bet', opp: 'world', stake: 100, pay: 180, perDay: 5, goal: 'Win the match.', test: r => r.won },
    { id: 's2', title: 'High Roller', opp: 'elite', stake: 300, pay: 750, perDay: 3, goal: 'Win by 2 goals or more.', test: r => r.won && margin(r) >= 2 },
    { id: 's3', title: 'All or Nothing', opp: 'titans', stake: 1000, pay: 3000, perDay: 1, goal: 'Win by 2 or more without conceding.', test: r => r.won && margin(r) >= 2 && r.score[1] === 0 },
  ];
  const ui = {}, S = () => RUT.State, D = () => RUT.State.data, DB = () => RUT.DB, n0 = n => Math.round(n).toLocaleString();
  const V = { tab: 'shop', group: 'all', name: '', sort: 'high' };

  const groupOf = type => {
    if (type === 'pfty' || type === 'potl') return type;
    const T = type && (RUT.TEAM_PROMO || {})[type];
    return !T || T.legend ? null : T.league ? 'totl' : 'toty';
  };
  const valueOf = c => (RUT.Market ? RUT.Market.mval(c) : c.value);
  const price = c => Math.max(LOW, Math.min(TOP, Math.round(TOP * Math.sqrt(valueOf(c) / TOP_VALUE) / 50) * 50));
  const tradeValue = c => Math.round(price(c) * TRADE_IN);
  const cards = () => DB().all.filter(c => c.baseId && groupOf(c.promo));

  /** The token purse, with today's counters. Lives in the save, so a new game or a rebirth starts it again. */
  function T() {
    const d = D(), day = new Date().toDateString();
    if (!d.tokens) d.tokens = { n: GIFT, day, quests: {}, stakes: {} };
    if (d.tokens.day !== day) Object.assign(d.tokens, { day, quests: {}, stakes: {} });
    return d.tokens;
  }
  const balance = () => (D() ? T().n : 0);
  function change(n, why) { T().n = Math.max(0, T().n + n); S().log(why + ' ' + (n >= 0 ? '+' : '') + n0(n) + ' tokens'); S().save(); paintHeader(); }
  function paintHeader() { const e = document.getElementById('hdr-tok'); if (e && D()) e.textContent = n0(balance()); }

  function buy(cardId) {
    const c = DB().get(cardId); if (!c || !groupOf(c.promo)) return { ok: false, msg: 'That card is not in the Token Shop.' };
    const p = price(c); if (balance() < p) return { ok: false, msg: 'You need ' + n0(p) + ' tokens.' };
    const ids = c.promo === 'pfty' ? DB().PFTY_IDS : DB().TEAM_IDS[c.promo];
    const it = S().newItem(c.id, { promo: { baseId: c.baseId, type: c.promo, boost: ids.indexOf(c.baseId) + 1 } });
    it.tok = true; it.untradeable = true;                       // bought with tokens: never sold for coins
    D().club.push(it.id); change(-p, 'Token Shop: ' + c.name);
    return { ok: true, msg: c.name + ' joined your club (-' + n0(p) + ' tokens).' };
  }
  /** Spare cards of the four kinds that can be handed in: not in the team, not listed, not evolving, not held by a trade. */
  function spares() {
    const d = D(), ids = [...new Set([].concat(d.club, d.unassigned, d.sbcStorage || []))];
    return ids.map(id => ({ id, it: d.items[id], c: S().card(id) }))
      .filter(x => x.it && x.c && !x.it.evo && !x.it.hold && !d.evos.active[x.id] && !S().isInSquad(x.id) && groupOf((x.it.promo && x.it.promo.type) || x.c.promo))
      .sort((a, b) => tradeValue(b.c) - tradeValue(a.c));
  }
  function tradeIn(itemId) {
    const x = spares().find(s => s.id === itemId); if (!x) return { ok: false, msg: 'That card cannot be traded in. Take him out of your team first.' };
    const v = tradeValue(x.c); S().destroy(itemId); change(v, 'Traded in ' + x.c.name);
    return { ok: true, msg: x.c.name + ' traded in: +' + n0(v) + ' tokens.' };
  }
  function buyTokens(i) {
    const p = COIN_PACKS[i]; if (!p) return { ok: false, msg: 'Not found.' };
    if (D().coins < p[1]) return { ok: false, msg: 'You need ' + n0(p[1]) + ' coins.' };
    S().addCoins(-p[1], 'Bought ' + n0(p[0]) + ' tokens'); change(p[0], 'Bought with coins');
    return { ok: true, msg: '+' + n0(p[0]) + ' tokens.' };
  }

  const find = id => QUESTS.find(q => q.id === id) || STAKES.find(q => q.id === id);
  /** Checks a quest or challenge before kick-off; returns a message when it cannot start. */
  function blocked(m, team) {
    if (new Set(team.map(c => c.name)).size !== team.length) return 'Token matches need a different player in every spot: take the repeated player out.';
    if (m.need && !m.need(team)) return m.needMsg;
    if (m.stake) { if ((T().stakes[m.id] || 0) >= m.perDay) return 'No entries left today. Come back tomorrow.'; if (balance() < m.stake) return 'You need ' + n0(m.stake) + ' tokens to enter.'; }
    else if (T().quests[m.id]) return 'Already done today. Come back tomorrow.';
    return null;
  }
  function kickOff(m) { if (!m.stake) return; T().stakes[m.id] = (T().stakes[m.id] || 0) + 1; change(-m.stake, m.title + ': stake'); }
  /** Full time: pays out and returns the line shown on the result screen. */
  function finish(m, res) {
    const ok = !!m.test(res);
    if (ok) { if (!m.stake) T().quests[m.id] = true; change(m.pay, m.title + ': passed'); return `<p class="good">${ui.esc(m.title)} passed! +${n0(m.pay)} tokens (you have ${n0(balance())})</p>`; }
    S().save(); return `<p class="bad">${ui.esc(m.title)} failed: ${ui.esc(m.goal)}${m.stake ? ' You lost your ' + n0(m.stake) + ' token stake.' : ' Try again.'}</p>`;
  }

  function shopHTML() {
    const q = V.name.trim().toLowerCase(), bal = balance(), own = new Set(Object.values(D().items).map(i => i && i.cardId));
    const L = cards().filter(c => (V.group === 'all' || groupOf(c.promo) === V.group) && (!q || c.name.toLowerCase().includes(q) || c.club.toLowerCase().includes(q)));
    L.sort(V.sort === 'low' ? (a, b) => price(a) - price(b) || b.rating - a.rating : (a, b) => price(b) - price(a) || b.rating - a.rating);
    return `<div class="row mb" style="flex-wrap:wrap;gap:6px">${GROUPS.map(([k, l]) => `<button class="btn sm ${V.group === k ? 'y' : ''}" data-act="tk" data-t="group" data-v="${k}">${l}</button>`).join('')}
        <input id="tk-name" value="${ui.esc(V.name)}" placeholder="Search name or club" style="width:160px"><button class="btn sm" data-act="tk" data-t="sort">${V.sort === 'high' ? 'Most expensive first' : 'Cheapest first'}</button></div>
      <p class="dim" style="font-size:8px">${L.length} cards. Cards bought with tokens cannot be sold for coins.</p>
      <div class="grid cols-3">${L.map(c => { const p = price(c); return `<div class="px" style="text-align:center">${ui.card(c, { mini: true, attrs: `data-act="price" data-card="${c.id}"` })}<div style="font-size:9px"><b>${ui.esc(c.name)}</b>${own.has(c.id) ? ' <span class="good">owned</span>' : ''}</div>
        <button class="btn sm y" data-act="tk" data-t="ask" data-v="${c.id}" ${bal >= p ? '' : 'disabled'}>${n0(p)} tokens</button></div>`; }).join('') || '<p class="dim">No card matches.</p>'}</div>`;
  }
  function matchCardHTML(m) {
    const done = !m.stake && T().quests[m.id], left = m.stake ? m.perDay - (T().stakes[m.id] || 0) : 0, off = m.stake ? left <= 0 || balance() < m.stake : done;
    return `<div class="px"><h3>${ui.esc(m.title)}</h3><p style="font-size:9px;line-height:1.8">${ui.esc(m.goal)}</p><p class="dim" style="font-size:8px">Against ${OPP[m.opp].label} · 90 second halves</p>
      <p class="gold" style="font-size:10px">${m.stake ? 'Stake ' + n0(m.stake) + ' · win ' + n0(m.pay) + ' tokens · ' + left + ' left today' : '+' + n0(m.pay) + ' tokens · once a day'}</p>
      ${done ? '<span class="good" style="font-size:9px">Done today</span>' : `<button class="btn y" data-act="tk" data-t="play" data-v="${m.id}" ${off ? 'disabled' : ''}>Play</button>`}</div>`;
  }
  function view() {
    const tabs = [['shop', 'Token Shop'], ['quests', 'Token Quests'], ['stakes', 'Challenges'], ['trade', 'Trade In'], ['coins', 'Buy Tokens']];
    let body = '';
    if (V.tab === 'shop') body = shopHTML();
    else if (V.tab === 'quests') body = `<p class="dim" style="font-size:8px">Very hard. You play yourself, with no player twice and no subs.</p><div class="grid cols-3">${QUESTS.map(matchCardHTML).join('')}</div>`;
    else if (V.tab === 'stakes') body = `<p class="bad" style="font-size:9px">Your stake is taken at kick-off. Fail or quit and you lose it.</p><div class="grid cols-3">${STAKES.map(matchCardHTML).join('')}</div>`;
    else if (V.tab === 'trade') body = `<p class="dim" style="font-size:8px">Hand in a spare Player of the Year, Team of the Year, Team of the League or Player of the League card for ${TRADE_IN * 100}% of its shop price. The card is gone for good.</p><div class="grid cols-3">${spares().map(x => `<div class="px" style="text-align:center">${ui.card(x.c, { mini: true })}<div style="font-size:9px"><b>${ui.esc(x.c.name)}</b></div><button class="btn sm y" data-act="tk" data-t="askin" data-v="${x.id}">Trade in +${n0(tradeValue(x.c))}</button></div>`).join('') || '<p class="dim">No spare cards to trade in. Cards in your team are kept safe.</p>'}</div>`;
    else body = `<p class="dim" style="font-size:8px">You have ${n0(D().coins)} coins. Coins are the expensive way to get tokens.</p><div class="grid cols-3">${COIN_PACKS.map((p, i) => `<div class="px" style="text-align:center"><h3>${n0(p[0])} tokens</h3><button class="btn y" data-act="tk" data-t="coins" data-v="${i}" ${D().coins >= p[1] ? '' : 'disabled'}>${n0(p[1])} coins</button></div>`).join('')}</div>`;
    return `<h2>Tokens <span class="gold">${n0(balance())}</span></h2><div class="row mb" style="flex-wrap:wrap;gap:6px">${tabs.map(([k, l]) => `<button class="btn ${V.tab === k ? 'y' : ''}" data-act="tk" data-t="tab" data-v="${k}">${l}</button>`).join('')}</div>${body}`;
  }
  function bind() { const e = document.getElementById('tk-name'); if (e) e.addEventListener('change', () => { V.name = e.value; ui.render(); }); }

  function act(el) {
    const t = el.dataset.t, v = el.dataset.v, say = r => { ui.close(); ui.toast(r.msg, r.ok ? 'good' : 'bad'); ui.render(); };
    if (t === 'tab') { V.tab = v; ui.render(); }
    else if (t === 'group') { V.group = v; ui.render(); }
    else if (t === 'sort') { V.sort = V.sort === 'high' ? 'low' : 'high'; ui.render(); }
    else if (t === 'ask') { const c = DB().get(v); ui.modal(`<h3>Buy ${ui.esc(c.name)} for ${n0(price(c))} tokens?</h3><div class="row mt"><button class="btn y" data-act="tk" data-t="buy" data-v="${v}">Buy</button><button class="btn" data-act="close">Cancel</button></div>`); }
    else if (t === 'buy') say(buy(v));
    else if (t === 'askin') { const x = spares().find(s => s.id === v); if (x) ui.modal(`<h3>Trade in ${ui.esc(x.c.name)} for ${n0(tradeValue(x.c))} tokens?</h3><p class="dim">The card leaves your club for good.</p><div class="row mt"><button class="btn y" data-act="tk" data-t="in" data-v="${v}">Sell for tokens</button><button class="btn" data-act="close">Keep him</button></div>`); }
    else if (t === 'in') say(tradeIn(v));
    else if (t === 'coins') say(buyTokens(+v));
    else if (t === 'play') { const m = find(v); if (m) ui.play(m, OPP[m.opp]); }
  }

  return { ui, view, bind, act, balance, paintHeader, blocked, kickOff, finish, price, tradeValue, cards, spares, buy, tradeIn, buyTokens, groupOf, find, QUESTS, STAKES, OPP, COIN_PACKS };
})();
