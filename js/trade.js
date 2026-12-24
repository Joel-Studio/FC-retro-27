/* v442 (JODIO): TRADE ROOM. Two players link with a code and swap players, or give one as a gift.
   Fair trades: every card has a worth made of its market price and of what a card of its overall normally costs; both sides (cards + coins) must be close.
   The swap is done in two steps so a lost connection cannot lose or copy a card: the guest puts his side in escrow, the host completes, the guest completes. An unfinished swap is settled the next time the two meet. */
(function () {
  'use strict';
  const RUT = window.RUT = window.RUT || {}, MAX = 5, FAIR = 0.75, GIFTS = 3, TOPIC = 'rut_ctl', MAXC = 20000000;
  const DB = () => RUT.DB, S = () => RUT.State, day = () => new Date().toISOString().slice(0, 10), rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const J = () => { const d = S().data, t = d.trade || (d.trade = {}); t.open = t.open || {}; t.host = t.host || {}; t.log = t.log || []; if (!t.g || t.g.day !== day()) t.g = { day: day(), out: 0, in: 0 }; return t; };
  const ui = {}; let R = null;                              // R = the room you are in

  /* ---------------- what a card is worth ---------------- */
  let curve = null;
  function ovrPrice(r) {
    if (!curve) { const by = {}; DB().all.forEach(c => { if (!c.promo && c.value > 0) (by[c.rating] = by[c.rating] || []).push(RUT.Market.mval(c)); }); curve = []; let last = 300; for (let i = 40; i <= 99; i++) { const a = (by[i] || []).sort((x, y) => x - y), m = a.length ? a[a.length >> 1] : last * 1.25; last = curve[i] = Math.min(MAXC, Math.max(last, m)); } }
    return curve[Math.max(40, Math.min(99, Math.round(r)))];
  }
  const worth = c => Math.max(100, Math.round(Math.sqrt(Math.max(100, RUT.Market.mval(c)) * ovrPrice(c.rating)) / 50) * 50);
  /** The verdict on two sides: {a, b, ratio, ok, label}. */
  function judge(mine, theirs, mc, tc) {
    const sum = (l, c) => l.reduce((n, x) => n + worth(x), 0) + (c || 0), a = sum(mine, mc), b = sum(theirs, tc), hi = Math.max(a, b), ratio = hi ? Math.min(a, b) / hi : 0;
    return { a, b, ratio, ok: a > 0 && b > 0 && (mine.length || theirs.length) > 0 && ratio >= FAIR, label: ratio >= 0.9 ? 'GREAT TRADE' : ratio >= FAIR ? 'FAIR TRADE' : 'NOT FAIR' };
  }

  /* ---------------- cards that may leave the club ---------------- */
  function whyNot(id) {
    const d = S().data, it = d.items[id]; if (!it || it.hold) return 'gone'; const c = DB().get(it.cardId); if (!c) return 'gone';
    if (it.untradeable) return 'untradeable'; if (it.evo || d.evos.active[id]) return 'evolution'; if ((d.squad.slots || []).includes(id) || (d.squad.bench || []).includes(id)) return 'in your squad'; if ((d.transferList || []).includes(id)) return 'on the transfer list';
    return '';
  }
  const mineList = () => Object.keys(S().data.items).filter(id => !whyNot(id)).map(id => ({ id, c: DB().get(S().data.items[id].cardId) })).sort((x, y) => y.c.rating - x.c.rating || worth(y.c) - worth(x.c));
  const pack = id => { const it = S().data.items[id]; return { i: id, c: it.cardId, p: it.promo ? { b: it.promo.baseId, t: it.promo.type, n: it.promo.boost } : null, s: it.chemStyle || 'basic' }; };
  const LOCKED = ['bdor'];      /* v485 (JODIO): only Ballon d'Or cards cannot be traded */
  /** A card described by the other side, rebuilt from OUR database: made-up cards and stats do not get in. */
  function unpack(x) {
    if (!x || typeof x.c !== 'string' || x.c.length > 60) return null; let c = DB().get(x.c), promo = null;
    if (x.p) { const p = x.p; if (typeof p.b !== 'string' || typeof p.t !== 'string' || LOCKED.includes(p.t) || !Number.isFinite(+p.n) || +p.n < 0 || +p.n > 60 || !DB().get(p.b)) return null; try { const base = DB().get(p.b), known = !!c; c = c || DB().registerPromo(p.b, p.t, +p.n, x.c); if (c && !known && c.rating - base.rating > 10) return null; } catch (e) { return null; } if (!c || c.promo !== p.t || c.baseId !== p.b) return null; promo = { baseId: p.b, type: p.t, boost: +p.n }; }
    if (!c || LOCKED.includes(c.promo) || c.rating > 98) return null; if (!x.p && c.promo) { const n = String(c.id).match(/_(\d+)$/); if (c.baseId && n) promo = { baseId: c.baseId, type: c.promo, boost: +n[1] }; }
    return { i: String(x.i || '').slice(0, 20), cardId: c.id, promo, chem: typeof x.s === 'string' && DB().CHEM_STYLES[x.s] ? x.s : 'basic', card: c };
  }

  /* ---------------- the swap itself ---------------- */
  function escrow(ids, coins) { const s = S(), out = []; ids.forEach(id => { s.detach(id); s.data.items[id].hold = 1; out.push(id); }); if (coins) s.addCoins(-coins, 'Trade'); return out; }
  function give(ids) { ids.forEach(id => { if (S().data.items[id]) S().destroy(id); }); }
  function back(o) { const d = S().data; o.give.forEach(id => { const it = d.items[id]; if (it) { delete it.hold; if (!d.club.includes(id)) d.club.push(id); } }); if (o.gc) S().addCoins(o.gc, 'Trade cancelled'); }
  function take(get, coins, gift) {
    const s = S(), names = []; get.forEach(x => { const u = unpack(x); if (!u) return; const it = s.newItem(u.cardId, { promo: u.promo || undefined, untradeable: !!gift }); it.chemStyle = u.chem; s.data.club.push(it.id); names.push(u.card.name + ' ' + u.card.rating); });
    if (coins) s.addCoins(coins, 'Trade'); return names;
  }
  const line = o => { const t = J(); t.log.unshift({ t: Date.now(), w: o.club, gave: o.gaveN, got: o.gotN, gift: !!o.gift }); t.log.length = Math.min(t.log.length, 15); };
  const nm = l => l.map(x => { const u = unpack(x); return u ? u.card.name + ' ' + u.card.rating : '?'; });
  function finish(o, held) {           // your side of a completed swap
    if (!held) { S().addCoins(-o.gc, 'Trade'); } give(o.give); take(o.get, o.tc, o.gift && !o.giver); const t = J(); if (o.gift) t.g[o.giver ? 'out' : 'in'] += Math.max(o.give.length, o.get.length); o.gotN = nm(o.get).concat(o.tc ? [o.tc.toLocaleString() + ' coins'] : []); line(o); S().save();
  }

  /* ---------------- the link ---------------- */
  const send = m => { if (R && R.room) { try { Promise.resolve(R.room.emit(TOPIC, Object.assign({ k: 'tr', to: R.peer }, m))).catch(() => {}); } catch (e) { /* gone */ } } };
  const paint = () => { if (ui.view && ui.view() === 'trade') repaint(); };
  const say = (t, k) => { if (ui.toast) ui.toast(t, k || 'good'); };
  function leave(quiet) { if (!R) return; if (!quiet) send({ a: 'by' }); clearInterval(R.tm); const r = R; R = null; setTimeout(() => { try { r.off && r.off(); r.room && r.room.leave(); } catch (e) { /* gone */ } }, 300); paint(); }
  async function join(role, code) {
    leave(); code = RUT.Net.normCode(code); if (code.length < 4) { say('Type the trade code.', 'bad'); return; } const me = R = { role, code, peer: null, club: '', my: { items: [], coins: 0, gift: false }, their: { items: [], coins: 0, gift: false }, myRev: 1, theirRev: 0, lockMe: false, lockThem: false, status: 'Connecting...', seen: 0, id: rid(), chat: '' }; paint();
    try { const room = await RUT.Net.meet('rut-t' + code.toLowerCase(), role); if (R !== me) { room.leave(); return; } R.room = room; R.off = room.on(TOPIC, m => { if (R === me && !m.isMe && !m.sameTab && m.data && m.data.k === 'tr') got(m.peer, m.data); }, () => { if (R === me) { R.err = 'The connection was lost.'; paint(); } }); }
    catch (e) { if (R === me) { R.err = e && e.code === 'unavailable-id' ? 'That code is already in use. Make a new one.' : 'Could not connect. Check your internet and try again.'; paint(); } return; }
    R.status = role === 'host' ? 'Waiting for the other player...' : 'Looking for room ' + code + '...'; hello(); R.tm = setInterval(tick, 1500); paint();
  }
  const hello = re => send({ a: 'hi', n: String(S().data.clubName || 'Club').slice(0, 20), r: R.role, open: Object.keys(J().open).slice(0, 20), re: re ? 1 : 0 });
  function tick() {
    if (!R) return; const now = Date.now(); hello();
    if (R.peer && now - R.seen > 14000 && !R.err) { R.err = 'The other player left.'; if (R.tx && R.tx.st === 'pr') { J().host[R.tx.id] = 'ab'; R.tx = null; S().save(); } paint(); }
    if (R.tx && R.tx.st === 'pr' && now - R.tx.t > 9000) { J().host[R.tx.id] = 'ab'; send({ a: 'ab', tx: R.tx.id }); R.tx = null; R.lockMe = false; S().save(); say('The trade did not go through. Nothing was swapped.', 'bad'); offer(); }
    if (R.tx && R.tx.st === 'cm') send({ a: 'cm', tx: R.tx.id });
  }
  const str = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 20);
  function got(peer, m) {
    if (m.a === 'hi' && !R.peer && m.r !== R.role) { R.peer = peer; R.club = str(m.n) || 'Club'; R.status = ''; R.seen = Date.now(); hello(1); offer(); say(R.club + ' joined the trade room.'); }
    if (peer !== R.peer || m.to && R.me && m.to !== R.me) { return; }
    R.seen = Date.now(); if (R.err) { R.err = ''; paint(); }
    const t = J();
    if (m.a === 'hi') { (Array.isArray(m.open) ? m.open : []).slice(0, 20).forEach(tx => { const h = t.host[tx]; if (h === 'cm') send({ a: 'cm', tx }); else if (h === 'ab' || h === 'pr' && !(R.tx && R.tx.id === tx)) send({ a: 'ab', tx }); }); if (!m.re && !R.theirRev) offer(); return; }
    if (m.a === 'by') { R.err = R.club + ' left the room.'; paint(); return; }
    if (m.a === 'ch') { const q = CHAT[+m.c]; if (q) { R.chat = q; clearTimeout(R.ct); R.ct = setTimeout(() => { if (R) { R.chat = ''; paint(); } }, 5000); paint(); } return; }
    if (m.a === 'of') { const o = m.o || {}, raw = (Array.isArray(o.items) ? o.items : []).slice(0, MAX), it = raw.map(unpack); if (it.some(x => !x)) { R.their = { items: [], raw: [], coins: 0, gift: false }; R.theirRev = +m.v || 0; say('A card from ' + R.club + ' cannot be traded.', 'bad'); paint(); return; }
      const ch = R.theirRev !== +m.v; R.their = { items: it, raw, coins: Math.max(0, Math.min(MAXC, Math.floor(+o.coins || 0))), gift: !!o.gift }; R.theirRev = +m.v || 0; if (ch) { R.lockThem = false; if (!R.tx) R.lockMe = false; } if (R.their.gift && R.my.gift) R.my.gift = false; paint(); return; }
    if (m.a === 'lk') { R.lockThem = !!m.on && +m.y === R.myRev && +m.v === R.theirRev; paint(); maybe(); return; }
    if (m.a === 'pr' && R.role === 'guest') {        // step 1, guest: check everything again, then put his side in escrow
      const bad = check(); if (bad || !R.lockMe || +m.g !== R.myRev || +m.h !== R.theirRev || t.open[m.tx]) { if (!t.open[m.tx]) send({ a: 'no', tx: m.tx }); else send({ a: 'rd', tx: m.tx }); return; }
      const o = deal(); o.give = escrow(o.give, o.gc); t.open[String(m.tx).slice(0, 40)] = o; S().save(); send({ a: 'rd', tx: m.tx }); R.status = 'Swapping...'; paint(); return; }
    if (m.a === 'no' && R.tx && R.tx.id === m.tx && R.tx.st === 'pr') { t.host[m.tx] = 'ab'; R.tx = null; R.lockMe = R.lockThem = false; S().save(); offer(); return; }
    if (m.a === 'rd' && R.role === 'host') {         // step 2, host: complete
      if (R.tx && R.tx.id === m.tx && R.tx.st === 'pr') { const bad = check(true); if (bad) { t.host[m.tx] = 'ab'; send({ a: 'ab', tx: m.tx }); R.tx = null; S().save(); paint(); return; } t.host[m.tx] = 'cm'; finish(R.tx.o, false); R.tx.st = 'cm'; send({ a: 'cm', tx: m.tx }); done(R.tx.o); }
      else if (t.host[m.tx] === 'cm') send({ a: 'cm', tx: m.tx }); else if (t.host[m.tx]) send({ a: 'ab', tx: m.tx }); return; }
    if (m.a === 'cm') { const o = t.open[m.tx]; if (o) { delete t.open[m.tx]; finish(o, true); done(o); } send({ a: 'ok', tx: m.tx }); return; }      // step 3, guest: complete
    if (m.a === 'ab') { const o = t.open[m.tx]; if (o) { delete t.open[m.tx]; back(o); S().save(); R.status = ''; R.lockMe = false; say('The trade was cancelled. You have everything back.', 'bad'); offer(); } return; }
    if (m.a === 'ok' && R.tx && R.tx.id === m.tx) { R.tx = null; const h = Object.keys(t.host); h.slice(0, Math.max(0, h.length - 60)).forEach(k => delete t.host[k]); S().save(); paint(); }
  }
  const deal = () => ({ give: R.my.items.slice(), gc: R.my.coins, get: (R.their.raw || []).slice(), tc: R.their.coins, gift: R.my.gift || R.their.gift, giver: R.my.gift, club: R.club, gaveN: R.my.items.map(id => { const c = DB().get(S().data.items[id].cardId); return c.name + ' ' + c.rating; }).concat(R.my.coins ? [R.my.coins.toLocaleString() + ' coins'] : []), t: Date.now() });
  function done(o) { R.my = { items: [], coins: 0, gift: false }; R.their = { items: [], raw: [], coins: 0, gift: false }; R.lockMe = R.lockThem = false; R.myRev++; R.status = ''; R.last = { gift: o.gift, giver: o.giver, gave: o.gaveN, got: o.gotN }; say(o.gift ? (o.giver ? 'Gift sent to ' + o.club + '!' : o.club + ' gave you ' + o.gotN.join(', ') + '!') : 'Trade done with ' + o.club + '!'); if (ui.header) ui.header(); send({ a: 'of', v: R.myRev, o: { items: [], coins: 0, gift: false } }); paint(); }
  /** Send what is on your side of the table; any change opens both locks again. */
  function offer() { if (!R) return; R.myRev++; R.lockMe = R.lockThem = false; send({ a: 'of', v: R.myRev, o: { items: R.my.items.map(pack), coins: R.my.coins, gift: R.my.gift } }); paint(); }
  /** '' when the deal on the table may go through, else the reason. */
  function check(late) {
    if (!R || !R.peer) return 'Waiting for the other player.'; const m = R.my, h = R.their, g = J().g;
    if (m.items.some(id => whyNot(id))) return 'One of your cards is no longer available.'; if (m.coins > S().data.coins) return 'You do not have that many coins.';
    if (m.gift || h.gift) { const giver = m.gift ? m : h, other = m.gift ? h : m, n = giver.items.length; if (!n) return m.gift ? 'Add the player you want to give.' : R.club + ' is choosing a gift.'; if (giver.coins) return 'A gift is players only, no coins.'; if (other.items.length || other.coins) return 'In a gift the other side stays empty.'; if (g[m.gift ? 'out' : 'in'] + n > GIFTS) return m.gift ? `You can give ${GIFTS} players a day (${g.out} given today).` : `You can receive ${GIFTS} gifts a day (${g.in} today).`; return ''; }
    if (!m.items.length && !h.items.length) return 'Put a player on the table.'; const j = verdict(); if (!j.a || !j.b) return j.a ? R.club + ' has not offered anything yet.' : 'Add players or coins to your side.'; if (!j.ok) return j.a > j.b ? 'Not fair: ' + R.club + ' must add about ' + Math.ceil((j.a * FAIR - j.b) / 50) * 50 + ' in value.' : 'Not fair: you must add about ' + Math.ceil((j.b * FAIR - j.a) / 50) * 50 + ' in value.';
    return '';
  }
  const verdict = () => judge(R.my.items.map(id => S().data.items[id]).filter(Boolean).map(it => DB().get(it.cardId)), R.their.items.map(x => x.card), R.my.coins, R.their.coins);
  function maybe() { if (!R || R.role !== 'host' || !R.lockMe || !R.lockThem || R.tx || check()) return; const id = rid(); J().host[id] = 'pr'; S().save(); R.tx = { id, st: 'pr', t: Date.now(), o: deal() }; send({ a: 'pr', tx: id, h: R.myRev, g: R.theirRev }); R.status = 'Swapping...'; paint(); }
  const CHAT = ['Hello!', 'Deal!', 'Add a bit more', 'No, thank you', 'Show me another player', 'Thanks!'];

  /* ---------------- the screen ---------------- */
  const n0 = v => Math.round(v).toLocaleString();
  const slot = (c, id, mineSide) => `<div class="tr-s">${ui.card(c, { mini: true })}<small>${n0(worth(c))}</small>${mineSide && !R.tx ? `<button class="tr-x" data-act="tr" data-t="drop" data-v="${id}" aria-label="Take back ${ui.esc(c.name)}">✕</button>` : ''}</div>`;
  function side(me) {
    const o = me ? R.my : R.their, l = me ? o.items.map(id => [DB().get(S().data.items[id].cardId), id]) : o.items.map(x => [x.card, x.i]), lock = me ? R.lockMe : R.lockThem, other = me ? R.their.gift : R.my.gift;
    return `<section class="tr-side ${lock ? 'lock' : ''}"><header><b>${me ? 'YOU GIVE' : ui.esc(R.club).toUpperCase() + ' GIVES'}</b><span>${lock ? '✓ READY' : o.gift ? 'GIFT' : ''}</span></header><div class="tr-cards">${l.map(([c, id]) => slot(c, id, me)).join('')}${me && !other && l.length < MAX && !R.tx ? '<button class="tr-add" data-act="tr" data-t="pick">+<small>ADD PLAYER</small></button>' : ''}${!l.length && !me ? '<p class="dim">Nothing yet</p>' : ''}${me && other ? '<p class="dim">You are getting a gift. Nothing to give.</p>' : ''}</div>
      ${o.gift || other ? '' : me ? `<label class="tr-c">Coins <input id="tr-coins" type="number" inputmode="numeric" min="0" max="${MAXC}" step="100" value="${o.coins || ''}" placeholder="0" ${R.tx ? 'disabled' : ''}></label>` : `<p class="tr-c">Coins <b>${n0(o.coins)}</b></p>`}</section>`;
  }
  function room() {
    if (!R.peer || R.err) return `<div class="px tr-wait">${R.role === 'host' && !R.err ? `<h3>Your trade code</h3><button class="tr-code" data-act="tr" data-t="copy" title="Tap to copy">${ui.esc(R.code)}</button><p class="dim">Send this code to your friend. They open Trade room and type it in. Keep this page open.</p><button class="btn y" data-act="tr" data-t="copy">Copy invite</button> ` : ''}<p class="${R.err ? 'bad' : 'gold'}">${ui.esc(R.err || R.status)}</p><button class="btn r" data-act="tr" data-t="leave">${R.err ? 'Back' : 'Cancel'}</button></div>`;
    const gift = R.my.gift || R.their.gift, j = verdict(), why = check(), pct = Math.round(j.ratio * 100), g = J().g, col = gift ? 'gift' : j.ratio >= 0.9 ? 'great' : j.ratio >= FAIR ? 'ok' : 'no';
    return `<div class="tr-top"><span>Linked with <b>${ui.esc(R.club)}</b></span><span class="tr-chat">${R.chat ? '“' + ui.esc(R.chat) + '”' : ''}</span><button class="btn sm r" data-act="tr" data-t="leave">Leave</button></div>
      ${R.last ? `<div class="req ok" style="display:block">${R.last.gift ? (R.last.giver ? 'Gift sent: ' + ui.esc(R.last.gave.join(', ')) : 'You received: ' + ui.esc(R.last.got.join(', '))) : 'Trade done. You got ' + ui.esc(R.last.got.join(', ')) + ' for ' + ui.esc(R.last.gave.join(', ')) + '.'}</div>` : ''}
      <div class="tr-mode"><button class="btn sm ${gift ? '' : 'y'}" data-act="tr" data-t="mode" data-v="trade" ${R.their.gift || R.tx ? 'disabled' : ''}>Trade</button><button class="btn sm ${R.my.gift ? 'y' : ''}" data-act="tr" data-t="mode" data-v="gift" ${R.their.gift || R.tx ? 'disabled' : ''}>Give a gift (${GIFTS - g.out} left today)</button></div>
      <div class="tr-table">${side(true)}<div class="tr-mid ${col}">${gift ? '<b>GIFT</b><small>No return. The other player gets it for free.</small>' : `<b>${j.a && j.b ? j.label : 'VALUE'}</b><div class="tr-bar"><i style="width:${pct}%"></i><u style="left:${FAIR * 100}%"></u></div><small>${n0(j.a)} for ${n0(j.b)} · ${pct}%</small>`}</div>${side(false)}</div>
      <p class="tr-why ${why ? 'bad' : 'good'}">${ui.esc(R.tx || R.status ? R.status || 'Swapping...' : why || (R.lockMe ? 'Waiting for ' + R.club + ' to accept...' : 'This can go through. Both of you must accept.'))}</p>
      <div class="row tr-go">${R.lockMe ? `<button class="btn" data-act="tr" data-t="unlock" ${R.tx || R.status ? 'disabled' : ''}>Change my mind</button>` : `<button class="btn y" data-act="tr" data-t="lock" ${why || R.tx || R.status ? 'disabled' : ''}>${gift ? (R.my.gift ? 'Send gift' : 'Accept gift') : 'Accept trade'}</button>`}${CHAT.map((c, i) => `<button class="btn sm" data-act="tr" data-t="chat" data-v="${i}">${c}</button>`).join('')}</div>`;
  }
  function lobby() {
    const t = J(), n = Object.keys(t.open).length, off = ui.offline && ui.offline();
    return `<div class="grid cols-2"><div class="px"><h2>Trade room</h2><p class="dim">Link up with a friend, then swap players or give one as a gift.</p>${off ? '<p class="bad">Offline mode is on. Switch to Online mode in Settings first.</p>' : ''}
      <button class="btn y tr-big" data-act="tr" data-t="host" ${off ? 'disabled' : ''}>Open a trade room</button><h3 class="mt">Join a friend</h3><div class="row"><input id="tr-code" placeholder="TRADE CODE" maxlength="8" autocomplete="off" autocapitalize="characters" style="width:150px;text-transform:uppercase" aria-label="Trade code"><button class="btn g" data-act="tr" data-t="join" ${off ? 'disabled' : ''}>Join</button></div>
      ${n ? `<p class="gold mt">${n} unfinished trade${n > 1 ? 's' : ''}: your cards are kept safe. Meet the same player again to finish it.</p>` : ''}</div>
      <div class="px"><h3>Fair trade rules</h3><ul class="tr-rules"><li>Each card gets a value from its <b>overall</b> and its <b>market price</b>.</li><li>Both sides, coins included, must be within <b>${Math.round((1 - FAIR) * 100)}%</b> of each other. If not, the trade is blocked.</li><li>Both players must accept. Changing anything cancels both accepts.</li><li>Gifts: ${GIFTS} players a day given and ${GIFTS} received. The other club gets them for free.</li><li>Every card can be traded, also the special ones. Not allowed: Ballon d'Or cards, evolved cards, and players in your squad or on the transfer list.</li></ul></div></div>
      ${t.log.length ? `<div class="px mt"><h3>Your last trades</h3>${t.log.slice(0, 8).map(x => `<p class="tr-l"><b>${ui.esc(x.w)}</b> ${x.gift ? (x.gave.length ? 'gift sent: ' + ui.esc(x.gave.join(', ')) : 'gift received: ' + ui.esc((x.got || []).join(', '))) : ui.esc(x.gave.join(', ')) + ' → ' + ui.esc((x.got || []).join(', '))}</p>`).join('')}</div>` : ''}`;
  }
  const inner = () => { expire(); return R ? room() : lobby(); };
  function repaint() { const b = document.getElementById('tr-body'); if (!b) return; const a = document.activeElement, k = a && b.contains(a) && a.id && a.tagName === 'INPUT' ? [a.id, a.value] : null; b.innerHTML = inner(); if (k) { const e = document.getElementById(k[0]); if (e) { e.value = k[1]; e.focus(); } } }
  function expire() { const t = J(); let n = 0; Object.keys(t.open).forEach(k => { if (Date.now() - t.open[k].t > 3 * 864e5) { back(t.open[k]); delete t.open[k]; n++; } }); if (n) S().save(); }      // never met again in three days: everything comes back
  function picker(q) {
    q = (q || '').toLowerCase(); const l = mineList().filter(x => !R.my.items.includes(x.id) && (!q || (x.c.name + ' ' + x.c.position + ' ' + x.c.rating).toLowerCase().includes(q))).slice(0, 80);
    return l.map(x => `<button class="tr-p" data-act="tr" data-t="put" data-v="${x.id}">${ui.card(x.c, { mini: true })}<small>${ui.esc(x.c.name)}<br>${n0(worth(x.c))}</small></button>`).join('') || '<p class="dim">No tradeable players here. Players in your squad, untradeable and evolved cards cannot be traded.</p>';
  }
  function invite() { const t = 'Trade players with me in FC Retro 27! Open Market > Trade room and type this code: ' + R.code + '  https://fc-retro-27.vercel.app'; try { navigator.clipboard.writeText(t).then(() => say('Invite copied. Send it to your friend.'), () => say('Your code is ' + R.code)); } catch (e) { say('Your code is ' + R.code); } }
  function act(t, v) {
    if (t === 'host') return join('host', RUT.Net.newCode()); if (t === 'join') { const e = document.getElementById('tr-code'); return join('guest', e ? e.value : v || ''); }
    if (!R) return; if (t === 'leave') return leave(); if (t === 'copy') return invite(); if (t === 'chat') { send({ a: 'ch', c: +v }); say('You: ' + CHAT[+v]); return; } if (R.tx || R.status || !R.peer) return;
    if (t === 'pick') { ui.modal(`<h2>Add a player</h2><input id="tr-q" placeholder="Search name, position or overall" style="width:100%;box-sizing:border-box" autocomplete="off"><div id="tr-list" class="tr-list">${picker()}</div>`); const q = document.getElementById('tr-q'); if (q) q.addEventListener('input', () => { const l = document.getElementById('tr-list'); if (l) l.innerHTML = picker(q.value); }); return; }
    if (t === 'put') { if (R.my.items.length < MAX && !R.my.items.includes(v) && !whyNot(v)) R.my.items.push(v); ui.close(); return offer(); } if (t === 'drop') { R.my.items = R.my.items.filter(x => x !== v); return offer(); }
    if (t === 'mode') { R.my.gift = v === 'gift'; if (R.my.gift) R.my.coins = 0; return offer(); }
    if (t === 'lock') { const w = check(); if (w) { say(w, 'bad'); return; } R.lockMe = true; R.last = null; send({ a: 'lk', on: 1, v: R.myRev, y: R.theirRev }); paint(); return maybe(); } if (t === 'unlock') { R.lockMe = false; send({ a: 'lk', on: 0, v: R.myRev, y: R.theirRev }); return paint(); }
  }
  document.addEventListener('change', e => { if (e.target && e.target.id === 'tr-coins' && R && !R.tx) { R.my.coins = Math.max(0, Math.min(S().data.coins, MAXC, Math.floor(+e.target.value || 0))); e.target.blur(); offer(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'tr-code') act('join'); else if (e.key === 'Enter' && e.target && e.target.id === 'tr-coins') e.target.blur(); });
  RUT.Trade = { ui, html: () => `<div id="tr-body">${inner()}</div>`, act, join, worth, judge, unpack, whyNot, room: () => R, FAIR };
})();
