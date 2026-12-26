/* =============================================================================
 * state.js  —  LocalStorage-backed game state
 * -----------------------------------------------------------------------------
 * One JSON blob under `retro_ut_99_save`. Holds coins, every owned item, the
 * club / unassigned / transfer-list piles, the active squad, the market
 * simulation, SBC + Evolution progress and match stats.
 *
 * An *item* is one owned copy of a card:
 *   { id:'i42', cardId:'p006', untradeable:false, evo:null|{...}, obtained:ts }
 * Duplicates are allowed (each copy is its own item).
 * ========================================================================== */
window.RUT = window.RUT || {};

(function () {
  'use strict';
  let KEY = 'retro_ut_99_save';                       // per account once logged in (RUT.Auth)
  const VERSION = 1;
  const LIMITED_PROMOS = ['bdor'];      /* v485 (JODIO): only Ballon d'Or cards stay locked, every other card can be sold and traded */   // v299: these can never be listed or sold
  const BASE_FORMATION = ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'ST', 'RW']; // 4-3-3 (attack): the formation every AI side's cards are picked for
  const XI = 8;                                        // v444 (JODIO): the game is 7v7, keeper included
  const FORMATION = ['GK', 'CB', 'CB', 'CB', 'LM', 'CM', 'RM', 'ST'];            // the club's own XI layout: the same array object always, rewritten in place when the player changes formation
  // v97: formations the player can pick. Slot order follows the engine's FORMATIONS table (keeper, back line left to right, midfield, forwards).
  const FORMS = {      // v482 (JODIO): 7v7 = seven outfield players and a keeper
    '331': { name: '3-3-1', pos: ['GK', 'CB', 'CB', 'CB', 'LM', 'CM', 'RM', 'ST'] },
    '313': { name: '3-1-3', pos: ['GK', 'CB', 'CB', 'CB', 'CM', 'LW', 'ST', 'RW'] },
    '322': { name: '3-2-2', pos: ['GK', 'LB', 'CB', 'RB', 'CM', 'CM', 'ST', 'ST'] },
    '232': { name: '2-3-2', pos: ['GK', 'CB', 'CB', 'LM', 'CM', 'RM', 'ST', 'ST'] },
    '241': { name: '2-4-1', pos: ['GK', 'CB', 'CB', 'LM', 'CM', 'CM', 'RM', 'ST'] },
    '3121': { name: '3-1-2-1', pos: ['GK', 'LB', 'CB', 'RB', 'CDM', 'LM', 'RM', 'ST'] },
    '412': { name: '4-1-2', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'ST', 'ST'] },
  };
  const FORMS7 = {
    '231': { name: '2-3-1', pos: ['GK', 'CB', 'CB', 'LM', 'CM', 'RM', 'ST'] },
    '321': { name: '3-2-1', pos: ['GK', 'LB', 'CB', 'RB', 'CM', 'CM', 'ST'] },
    '222': { name: '2-2-2', pos: ['GK', 'CB', 'CB', 'CM', 'CM', 'ST', 'ST'] },
    '213': { name: '2-1-3', pos: ['GK', 'CB', 'CB', 'CM', 'LW', 'ST', 'RW'] },
    '312': { name: '3-1-2', pos: ['GK', 'LB', 'CB', 'RB', 'CM', 'ST', 'ST'] },
    '132': { name: '1-3-2', pos: ['GK', 'CB', 'LM', 'CM', 'RM', 'ST', 'ST'] },
    '2121': { name: '2-1-2-1', pos: ['GK', 'CB', 'CB', 'CDM', 'LM', 'RM', 'ST'] },
  };
  /** The 11-a-side shapes: only for recordings made before v444, Rush and the AI's rosters. */
  const FORMS11 = Object.assign({}, FORMS7, {
    '433': { name: '4-3-3', pos: BASE_FORMATION },
    '442': { name: '4-4-2', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'] },
    '4231': { name: '4-2-3-1', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CDM', 'LW', 'CAM', 'RW', 'ST'] },
    '451': { name: '4-5-1', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CDM', 'CM', 'RM', 'ST'] },
    '352': { name: '3-5-2', pos: ['GK', 'CB', 'CB', 'CB', 'LM', 'CDM', 'CM', 'CM', 'RM', 'ST', 'ST'] },
    '343': { name: '3-4-3', pos: ['GK', 'CB', 'CB', 'CB', 'LM', 'CM', 'CM', 'RM', 'LW', 'ST', 'RW'] },
    '3331': { name: '3-3-3-1', pos: ['GK', 'CB', 'CB', 'CB', 'CM', 'CDM', 'CM', 'CAM', 'LW', 'ST', 'RW'] },
    '532': { name: '5-3-2', pos: ['GK', 'LB', 'CB', 'CB', 'CB', 'RB', 'CM', 'CM', 'CM', 'ST', 'ST'] },
    '541': { name: '5-4-1', pos: ['GK', 'LB', 'CB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST'] },
    '4121': { name: '4-1-2-1-2', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'ST', 'ST'] },
    '3241': { name: '3-2-4-1', pos: ['GK', 'CB', 'CB', 'CB', 'CDM', 'CDM', 'LM', 'CAM', 'CAM', 'RM', 'ST'] },
    '4222': { name: '4-2-2-2', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CDM', 'CAM', 'CAM', 'ST', 'ST'] },
    '4321': { name: '4-3-2-1', pos: ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CDM', 'CM', 'CAM', 'CAM', 'ST'] },
  });

  function freshState() {
    return {
      version: VERSION, clubName: 'Retro FC', coins: 150000,
      items: {}, club: [], unassigned: [], transferList: [],
      tactics: { a: 2, m: 2, d: 2, trait: '' },
      squad: { formation: '4-3-3', slots: new Array(XI).fill(null), bench: new Array(10).fill(null) },
      sbcStorage: [],          // SBC Duplicate Storage (max 100)
      dnf: 0,                  // matches quit early (reduce coin earnings)
      market: null,            // filled by RUT.Market.init()
      watchlist: [],           // listing ids the user has bid on
      sbcDone: {},             // sbcId -> times completed
      evos: { active: {} },    // itemId -> { evoId, progress:{...} }
      packsOwned: { starter: 1 },
      league: null,            // League mode: { code, season, titles, cur }
      stats: { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 },
      nextItemId: 1, log: [],
    };
  }

  const State = {
    FORMATION, BASE_FORMATION, FORMS, FORMS11, XI,
    setKey(k) { KEY = k; },
    data: null,

    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
      if (raw) {
        try { this.data = JSON.parse(raw); } catch (e) { this.data = null; }
      }
      if (!this.data || this.data.version !== VERSION) {
        this.data = freshState(); this.applyFormation();
        this.grantStarterSquad();
      }
      // forward-compatible defaults for saves made before v2 rules
      const d = this.data; this.econ();
      if (!d.squad.bench) d.squad.bench = new Array(10).fill(null);
      if (!Array.isArray(d.squad.slots)) d.squad.slots = [];
      if (d.squad.slots.length !== XI) this.toSeven();
      while (d.squad.bench.length < 10) d.squad.bench.push(null);   // v229 (JODIO): 10 sub spots
      if (!d.sbcStorage) d.sbcStorage = [];
      if (d.dnf == null) d.dnf = 0;
      // one-off: PlayStyles are capped at 2 on gold cards and evolutions; every owned item that had more is trimmed and pays 15,000 coins
      if (!d.psCap) {
        let n = 0;
        Object.values(d.items).forEach(it => { const bc = RUT.DB.get(it.cardId); if (!bc) return; const c = this.card(it); const gp = a => a.filter(x => /\+$/.test(x)); const had = Math.max(bc.psRaw || 0, it.evo ? Array.from(new Set(gp(bc.playStyles).concat(gp(it.evo.boosts.ps)))).length : 0); if (c && bc.rating + (it.evo ? it.evo.boosts.rating : 0) >= 75 && had > 2) n++; });
        d.psCap = true;
        if (n) { d.coins += 15000 * n; this.log('PlayStyle cap: ' + n + ' card(s) trimmed to 2 PlayStyles, +' + (15000 * n).toLocaleString() + 'c'); d.psCapPaid = 15000 * n; }
      }
      // one-off (v149): cards under 86 carry one gold PlayStyle at most; every owned copy that lost one pays 15,000 coins
      if (!d.psCap86) {
        let n = 0;
        Object.values(d.items).forEach(it => { const bc = RUT.DB.get(it.cardId); if (bc && !it.evo && !bc.promo && bc.rating < 86 && (bc.psRaw || 0) >= 2) n++; });
        d.psCap86 = true;
        if (n) { d.coins += 15000 * n; this.log('PlayStyle limit (under 86 = one gold PlayStyle): ' + n + ' card(s) trimmed, +' + (15000 * n).toLocaleString() + 'c'); }
      }
      // one-off: cards that broke the pace rule (Rapid+ under 88 sprint speed / Quick Step+ under 88 acceleration) lose it, get no replacement and pay 10,000 coins each
      if (!d.paceFix) {
        let n = 0;
        Object.values(d.items).forEach(it => { const bc = RUT.DB.get(it.cardId); if (!bc) return; let bad = !!bc.psBroke;
          if (it.evo && !bad) { const c = this.card(it); bad = (it.evo.boosts.ps || []).some(x => (x === 'Rapid+' && c.sub.sprintSpeed < 88) || (x === 'Quick Step+' && c.sub.acceleration < 88)); }
          if (bad) n++; });
        d.paceFix = true;
        if (n) { d.coins += 10000 * n; this.log('Pace rule: ' + n + ' card(s) lost Rapid+/Quick Step+, +' + (10000 * n).toLocaleString() + 'c'); }
      }
      // one-off (v84c): the quests paid too much, so every account over 1,000,000 coins is set back to 350,000
      if (!d.coinCap350) { d.coinCap350 = true; if (d.coins > 1000000) { this.log('Coins over 1,000,000 set back to 350,000 (the quests paid too much): was ' + d.coins.toLocaleString()); d.coins = 350000; } }
      // (v162: the old line that made every owned card tradeable on each load is gone: packs now decide, see Packs.PACKS[id].untradeable)
      if (!d.tradeFix162) { d.tradeFix162 = true; Object.values(d.items).forEach(it => { it.untradeable = false; }); }   // one-off: every card owned before v162 stays tradeable
      Object.values(d.items).forEach(it => { const c1 = RUT.DB.get(it.cardId), t = (it.promo && it.promo.type) || (c1 && c1.promo); it.untradeable = !!it.tok || LIMITED_PROMOS.includes(t) || this.rbLocked(t); });   // v299 (JODIO): Ballon d'Or and the other limited edition cards (award, TOTY, TOTS, Future Star, POTW, POTM)   // v188 (JODIO): Ballon d'Or cards are untradeable
      /* v501 (JODIO): after a rebirth, Player of the Year cards cannot be sold; any that were already listed come back to the club. */
      if (this.rebirths() && d.market && Array.isArray(d.market.listings)) d.market.listings = d.market.listings.filter(l => { const it = l.seller === 'you' && d.items[l.itemId], c = it && RUT.DB.get(it.cardId); if (!it || !this.rbLocked((it.promo && it.promo.type) || (c && c.promo))) return true; d.transferList = (d.transferList || []).filter(x => x !== l.itemId); if (!d.club.includes(l.itemId)) d.club.push(l.itemId); return false; });
      // promo cards (TOTW, TOTS, POTM, flashback...) no longer exist: every owned one becomes that player's basic gold card
      { let n = 0; Object.values(d.items).forEach(it => { if (it.promo && (it.promo.type === 'nlpofm' || it.promo.type === 'nlstar' || it.promo.type === 'clpromo' || it.promo.type === 'lpotw' || it.promo.type === 'lpotm' || it.promo.type === 'bdor' || it.promo.type === 'award' || it.promo.type === 'fstar' || it.promo.type === 'toty' || it.promo.type === 'tots' || it.promo.type === 'pfty' || (RUT.TEAM_PROMO || {})[it.promo.type])) {   /* v361: Future Star (and TOTY/TOTS) were missing here, so every load turned them into plain gold cards */ if (!RUT.DB.get(it.cardId)) RUT.DB.registerPromo(it.promo.baseId, it.promo.type, it.promo.boost, it.cardId); } else if (it.promo) { if (RUT.DB.get(it.promo.baseId)) { it.cardId = it.promo.baseId; n++; } delete it.promo; } });
        if (n) this.log('Promo cards removed: ' + n + ' card(s) swapped for their basic gold versions'); }
      // one-off (v426, JODIO): PFTY cards won in the too easy v425 SBCs are taken back and those SBCs open again with the strict rules. A PFTY card from a pack stays (with two copies only one goes, a copy outside the squad first)
      if (!d.pftySbc426) { d.pftySbc426 = true; let n = 0; const inXI = id => ((d.squad && d.squad.slots) || []).includes(id);
        Object.keys(d.sbcDone || {}).filter(k => /^pfty_p\d+$/.test(k) && d.sbcDone[k] > 0).forEach(k => { const base = k.slice(5), L = Object.values(d.items).filter(it => it.promo && it.promo.type === 'pfty' && it.promo.baseId === base).sort((x, y) => inXI(x.id) - inXI(y.id)); L.slice(0, d.sbcDone[k]).forEach(it => { this.destroy(it.id); n++; }); delete d.sbcDone[k]; });
        if (n) { d.pftyTaken = n; this.log('Players of the Year SBC cards removed: ' + n + ' (the SBCs are stricter now and open again)'); } }
      // one-off (v437, JODIO): the 8M Featured pack is gone (one you still hold becomes a Storm Throne Pack), and every 97 Vitinha is swapped for a Players of the Year midfielder below 94
      if (!d.pfty437) { d.pfty437 = true; const po = d.packsOwned || {}; if (po.pftyg2) po.pftyg1 = (po.pftyg1 || 0) + po.pftyg2; delete po.pftyg2;
        const P = (RUT.PFTY_DATA || {}).picks || [], ids = RUT.DB.PFTY_IDS || [], v = P.findIndex(p => p.name === 'Vitinha'), pool = ['Jamal Musiala', 'Moisés Caicedo'].map(n => P.findIndex(p => p.name === n)).filter(i => i >= 0 && ids[i]), got = [];
        if (v >= 0 && pool.length) Object.values(d.items).filter(it => it.promo && it.promo.type === 'pfty' && it.promo.baseId === ids[v]).forEach((it, k) => {
          const own = i => Object.values(d.items).some(o => o.promo && o.promo.type === 'pfty' && o.promo.baseId === ids[i]), i = pool.find(q => !own(q)), j = i == null ? pool[k % pool.length] : i, card = RUT.DB.registerPromo(ids[j], 'pfty', j + 1); if (!card) return;
          const at = ((d.squad && d.squad.slots) || []).indexOf(it.id); this.destroy(it.id); const n = this.newItem(card.id, { promo: { baseId: ids[j], type: 'pfty', boost: j + 1 }, untradeable: true }); d.club.push(n.id); if (at >= 0) d.squad.slots[at] = n.id; got.push(card.name + ' ' + card.rating); });
        if (got.length) { d.vit437 = got; this.log('97 Vitinha removed, replaced by ' + got.join(', ')); } }
      // (nothing left to re-register)
      Object.values(this.data.items).forEach(it => {
        if (it.promo && !RUT.DB.get(it.cardId)) RUT.DB.registerPromo(it.promo.baseId, it.promo.type, it.promo.boost, it.cardId);
      });
      this.applyFormation();
      return this.data;
    },

    /** v156 (JODIO): Unassigned holds 100 players at most; extras are deleted, lowest rating first (oldest first among equals), no coins paid. */
    UNASSIGNED_MAX: 100, lastTrim: 0,
    trimUnassigned() {
      const d = this.data; if (!d || !d.unassigned || d.unassigned.length <= this.UNASSIGNED_MAX) return 0;
      const rate = id => { const c = this.cardRaw(id); return c ? c.rating : 0; };
      const order = d.unassigned.map((id, i) => ({ id, i, r: rate(id) })).sort((a, b) => a.r - b.r || a.i - b.i);
      const drop = order.slice(0, d.unassigned.length - this.UNASSIGNED_MAX).map(x => x.id);
      drop.forEach(id => this.destroy(id));
      this.lastTrim += drop.length; this.log('Unassigned is full (100): ' + drop.length + ' lowest-rated player(s) deleted');
      return drop.length;
    },

    save() {
      this.trimUnassigned();
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); this._saveErr = 0; } catch (e) { console.warn('Save failed', e);   // v240: never lose progress silently
        if (!this._saveErr && RUT.toast) RUT.toast('Could not save on this device (storage full or blocked). Your cloud save is still kept.', 'bad'); this._saveErr = 1; }
    },

    /** v496 (JODIO): a new game. Rebirths stay (with their boost), everything else starts again: coins, players, packs, leagues, trophies, stars. */
    reset() {
      const o = this.data; if (o && Object.values(o.items || {}).some(i => i.hold)) return false; if (!o) { this.load(); return true; }
      const n = this.rebirths(), f = this.blank(o); if (n) f.rb = { n, titles: o.rb.titles || 0, at: o.rb.at || Date.now(), x: o.rb.x || 0, s: 0 };
      this.begin(f, 'New game started' + (n ? ': rebirth ' + n + ' kept' : '')); return true;
    },
    /** A fresh save that remembers the club's name and kit and which one-off gifts were given. */
    blank(o) {
      const f = freshState(); f.clubName = o.clubName; Object.keys(o).forEach(k => { if (o[k] === true && f[k] === undefined) f[k] = true; }); ['kits', 'gifts', 'aw198', 'vit437'].forEach(k => { if (o[k] !== undefined) f[k] = o[k]; }); if (o.trade) f.trade = { g: o.trade.g, log: o.trade.log };
      if (o.hourly) f.hourly = { ms: 0, hours: 0, wait: [], gift428: o.hourly.gift428 }; if (o.prog) f.prog = { streak: o.prog.streak || 0, best: o.prog.streak || 0, lastDay: o.prog.lastDay || '', xp: 0, claimed: {}, lvPaid: 1 }; return f;
    },
    begin(f, msg) { this.data = f; this.applyFormation(); this.grantStarterSquad(); this.log(msg); this.save(); this.load(); RUT.Market.init(true); this.save(); },

    /** A starter XI + bench of generated players so the user can play from minute one. */
    grantStarterSquad() {
      const pool = RUT.DB.reserves.filter(c => c.rating >= 64 && c.rating <= 74);
      const used = new Set();
      FORMATION.forEach((pos, i) => {
        const c = pool.find(p => p.position === pos && !used.has(p.id)) || pool.find(p => p.altPositions.includes(pos) && !used.has(p.id));
        if (!c) return;
        used.add(c.id);
        const it = this.newItem(c.id, { untradeable: true });
        this.data.club.push(it.id); this.data.squad.slots[i] = it.id;
      });
      // a few extra bronze/silver bodies for early SBCs
      RUT.DB.reserves.filter(c => c.rating < 70 && !used.has(c.id)).slice(0, 10).forEach(c => {
        const it = this.newItem(c.id, {}); this.data.club.push(it.id);
      });
    },

    /** v501/v502 (JODIO): after a rebirth these cards cannot be sold: Player of the Year, Team of the Year, Team of the League, Player of the League. Icons and Heroes can. */
    rbLocked(type) { const T = type && (RUT.TEAM_PROMO || {})[type]; return this.rebirths() > 0 && (type === 'pfty' || !!(T && !T.legend)); },

    newItem(cardId, opts) {
      opts = opts || {};
      const id = 'i' + (this.data.nextItemId++);
      const c0 = RUT.DB.get(cardId);
      const it = { id, cardId, untradeable: false, evo: null, obtained: Date.now(), chemStyle: c0 && c0.position === 'GK' ? 'wall' : 'basic' };
      if (opts.promo) it.promo = opts.promo;
      if (LIMITED_PROMOS.includes((opts.promo && opts.promo.type) || (c0 && c0.promo)) || this.rbLocked((opts.promo && opts.promo.type) || (c0 && c0.promo))) it.untradeable = true;   // v299 (JODIO): Ballon d'Or and the other limited edition cards can never be sold
      this.data.items[id] = it;
      return it;
    },

    item(id) { return this.data.items[id]; },

    /** Resolve an item to its effective card (base card + any Evolution boosts). */
    card(itemOrId) {
      const raw = this.cardRaw(itemOrId);
      const card = raw && RUT.CL ? RUT.CL.apply(raw) : raw;
      if (!card || (card.name !== 'Raphinha' && !/^Kylian Mbapp[eé]$/.test(card.name))) return card;
      return RUT.DB.mbappeFix(RUT.DB.raphinhaFix(Object.assign({}, card, { face: Object.assign({}, card.face), sub: Object.assign({}, card.sub) })));
    },   // v96: Champions League form on top
    cardRaw(itemOrId) {
      const it = typeof itemOrId === 'string' ? this.data.items[itemOrId] : itemOrId;
      if (!it) return null;
      const base = RUT.DB.get(it.cardId);
      if (!base || !it.evo) return base;
      const b = it.evo.boosts, clamp = RUT.DB.clamp, top = base.pot ? Math.max(base.pot, base.rating) : Math.max(94, base.rating);   // v351: a Future Star card stops at its potential
      const face = {}; Object.keys(base.face).forEach(k => { face[k] = clamp(base.face[k] + (b.face[k] || 0), 1, RUT.DB.faceCap ? RUT.DB.faceCap(Math.min(base.rating + (b.rating || 0), top)) : 98); });
      const sub = {}; Object.keys(base.sub).forEach(k => { sub[k] = clamp(base.sub[k] + (b.sub[k] || 0), 1, 98); });
      return Object.assign({}, base, {
        rating: clamp(base.rating + b.rating, 1, top), face, sub, rarity: 'evo', evoLevel: it.evo.applied.length, fsTier: it.evo.applied.filter(x => /^fs_/.test(x)).length, fsxPs: it.evo.applied.filter(x => /^fsx_ps_/.test(x)).length, fsxGt: it.evo.applied.filter(x => /^fsx_gt_/.test(x)).length, gtX: (b.gt || []).slice(), gtN: (b.gt1 || []).slice(),
        playStyles: (() => { if (base.promo === 'fstar') { const add = b.ps.filter(x => !base.playStyles.includes(x)).slice(0, 6); return RUT.DB.psGate(clamp(base.rating + b.rating, 1, top), sub, base.playStyles.concat(add), add, 3); } const e = RUT.DB.evoPs(base.playStyles, b.ps); return RUT.DB.psGate(clamp(base.rating + b.rating, 1, top), sub, base.playStyles.concat(e.ps), e.ps, e.cap); })().filter((n, i, L) => L.findIndex(x => x.replace(/\+$/, '') === n.replace(/\+$/, '')) === i),
      });
    },

    /** The club's formation key ('433', '442'...), or null for the default 4-3-3 (then the tactic trait picks the shape on the pitch). */
    formationKey() { const k = this.data && this.data.formation; return k && FORMS[k] ? k : '331'; },
    /** v444 (JODIO): an 11-man squad becomes a 7-man one: the closest 7v7 shape, the best man for every place, the other starters go to free bench spots (nobody leaves the club). */
    toSeven() {
      const d = this.data, M = { 433: '313', 442: '232', 4231: '331', 451: '241', 352: '232', 343: '313', 3331: '331', 532: '322', 541: '331', 4121: '3121', 3241: '241', 4222: '322', 4321: '331', 231: '331', 321: '331', 222: '232', 213: '313', 312: '322', 132: '232', 2121: '3121' };
      if (!FORMS[d.formation]) d.formation = M[d.formation || '433'] || '331'; const pos = FORMS[d.formation].pos, rate = id => { const c = this.cardRaw(id); return c ? c.rating : 0; };
      const nm = new Set(), left = d.squad.slots.filter(id => id && d.items[id]).sort((a, b) => rate(b) - rate(a)).concat((d.squad.bench || []).filter(id => id && d.items[id]).sort((a, b) => rate(b) - rate(a)), (d.club || []).filter(id => id && d.items[id] && !d.squad.slots.includes(id) && !(d.squad.bench || []).includes(id)).sort((a, b) => rate(b) - rate(a)).slice(0, 60)).filter(id => { const c = this.cardRaw(id); if (!c || nm.has(c.name)) return false; nm.add(c.name); return true; }), old = d.squad.slots.filter(Boolean), out = new Array(XI).fill(null), take = (i, ok) => { const k = left.findIndex(id => { const c = this.cardRaw(id); return c && ok(c); }); if (k >= 0) out[i] = left.splice(k, 1)[0]; };
      pos.forEach((p, i) => take(i, c => c.position === p)); pos.forEach((p, i) => { if (!out[i]) take(i, c => c.altPositions.includes(p)); }); pos.forEach((p, i) => { if (!out[i] && p !== 'GK') take(i, c => c.position !== 'GK'); });
      d.squad.slots = out; d.squad.bench = (d.squad.bench || []).filter(id => id && !out.includes(id)); left.forEach(id => { if (old.includes(id) && d.squad.bench.length < 10 && !d.squad.bench.includes(id)) d.squad.bench.push(id); }); while (d.squad.bench.length < 10) d.squad.bench.push(null);
      d.setPieces = null; (d.plays || []).forEach(p => { p.on = false; }); d.seven444 = true;
    },
    /** Rewrite the shared FORMATION array in place to the saved formation (the squad slots were saved in that layout already). */
    applyFormation() { const f = FORMS[this.formationKey()].pos; FORMATION.length = XI; for (let i = 0; i < XI; i++) FORMATION[i] = f[i]; },
    /** Change the club's formation: the XI is re-seated, each player to a slot of his own position where he can, the rest out of position. */
    setFormation(key) {
      if (!FORMS[key]) return false;
      const d = this.data, old = d.squad.slots.filter(Boolean), pos = FORMS[key].pos, out = new Array(XI).fill(null), left = old.slice();
      const take = (i, test) => { const k = left.findIndex(id => test(this.card(id))); if (k >= 0) { out[i] = left.splice(k, 1)[0]; return true; } return false; };
      for (let i = 0; i < XI; i++) take(i, c => c && c.position === pos[i]);
      for (let i = 0; i < XI; i++) if (!out[i]) take(i, c => c && c.altPositions.includes(pos[i]));
      for (let i = 0; i < XI && left.length; i++) if (!out[i]) out[i] = left.shift();
      d.formation = key; d.squad.slots = out; this.applyFormation(); this.save(); return true;
    },

    /** Remove an item from every pile (club, unassigned, transfer list, squad). */
    detach(itemId) {
      const d = this.data;
      ['club', 'unassigned', 'transferList', 'sbcStorage'].forEach(k => { d[k] = (d[k] || []).filter(x => x !== itemId); });
      d.squad.slots = d.squad.slots.map(x => (x === itemId ? null : x));
      d.squad.bench = (d.squad.bench || []).map(x => (x === itemId ? null : x));
      delete d.evos.active[itemId];
    },

    destroy(itemId) { this.detach(itemId); delete this.data.items[itemId]; },

    /** Is another copy of this card (same base player) already in the main club? */
    isDuplicate(itemId) {
      const it = this.data.items[itemId]; if (!it) return false;
      const key = (RUT.DB.get(it.cardId) || {}).baseId || it.cardId;
      return this.data.club.some(id => { if (id === itemId) return false; const o = this.data.items[id]; const c = o && RUT.DB.get(o.cardId); return c && (c.baseId || c.id) === key && c.id === it.cardId; });
    },

    /**
     * v425 (JODIO): the same card may be in the club, and in the squad, more than once.
     * Returns { isValid, error? }.
     */
    moveToClub(itemId) {
      const it = this.data.items[itemId];
      if (!it) return { isValid: false, error: 'Item not found.' };
      this.detach(itemId); this.data.club.push(itemId);
      return { isValid: true };
    },

    toSbcStorage(itemId) {
      const d = this.data;
      if (d.sbcStorage.length >= 100) return { isValid: false, error: 'SBC Storage is full (100 items).' };
      if (!this.isDuplicate(itemId)) return { isValid: false, error: 'Only duplicates can go to SBC Storage.' };
      this.detach(itemId); d.sbcStorage.push(itemId);
      return { isValid: true };
    },

    setChemStyle(itemId, style) {
      const it = this.data.items[itemId];
      if (!it || !RUT.DB.CHEM_STYLES[style]) return { isValid: false, error: 'Unknown chemistry style.' };
      const gk = RUT.DB.get(it.cardId).position === 'GK', gkStyle = ['wall', 'cat'].includes(style);
      if (gk !== gkStyle) return { isValid: false, error: gk ? 'Goalkeepers can only use GK styles (Wall, Cat).' : 'GK styles are for goalkeepers only.' };
      it.chemStyle = style; this.save();
      return { isValid: true };
    },

    /** Starting XI as the match engine sees it: chemistry styles applied by each player's chem. */
    /* v471 (JODIO): the moments and connections of your own club start OFF. moves = { sm: { 'cardId|kind': 1 }, lk: { connection: 1 } }: only these come up in your matches. */
    movesOn() { const d = this.data, m = d.moves && typeof d.moves === 'object' ? d.moves : (d.moves = {}); m.sm = m.sm || {}; m.lk = m.lk || {}; m.lx = m.lx || {}; return m; },
    setMove(kind, key, on) { const m = this.movesOn()[kind]; if (on) m[key] = 1; else delete m[key]; this.save(); },
    /** A card for a match, with what is switched on for it. A card without these lists (a computer team) uses everything. */
    tagMoves(c) { if (!c) return c; const S = RUT.SM && RUT.SM.of(c), L = RUT.Links ? RUT.Links.of(c) : [], X = RUT.Links && RUT.Links.club && RUT.Links.real(c) ? RUT.Links.club.plays(c.club) : []; if (!S && !L.length && !X.length) return c; const m = this.movesOn(); return Object.assign({}, c, { smx: (S || []).filter(x => m.sm[c.id + '|' + x.k]).map(x => x.k), lkx: L.filter(l => m.lk[l.k]).map(l => l.k).concat(X.filter(() => !m.lx[c.club]).map(l => l.k)) }); },
    matchCards() {
      const cards = this.squadCards();
      const chem = RUT.SBC.chemistry(cards);
      return cards.map((c, i) => { if (!c) return c; const m = RUT.DB.applyChemStyle(c, this.data.items[this.data.squad.slots[i]].chemStyle, chem.perPlayer[i]), r = this.slotRole(i), od = this.data.items[this.data.squad.slots[i]].order; return this.tagMoves((r || od) ? Object.assign({}, m, r ? { role: r } : {}, od ? { order: od } : {}) : m); });
    },
    /** The role chosen for the player in XI slot i (null = Auto, the best fit). A role that doesn't belong to the slot's position group is ignored. */
    slotRole(i) {
      const g = RUT.roleGroup(FORMATION[i]), d = this.data;
      if (d.tacMode !== 'classic' && d.fctac && RUT.Engine) {   // v210: FC 27 tactics: the role + focus set for this position, else the preset's role for the position group
        const fr = (d.fctac.roles || {})[i], P = RUT.Engine.FC_PRESETS[d.fctac.base || d.fctac.preset] || {}, pr = (P.roles || RUT.Engine.FC_PRESETS.s.roles)[g];
        if (fr && RUT.roleFits(RUT.ROLE_BY[fr], g)) return fr;
        if (pr && RUT.roleFits(RUT.ROLE_BY[pr], g)) return pr;
      }
      const it = d.items[d.squad.slots[i]], r = it && it.role, role = r && RUT.ROLE_BY ? RUT.ROLE_BY[r] : null;
      return role && RUT.roleFits(role, g) ? r : null;
    },
    /** Give a club item a role (null = Auto). The role goes with the player, wherever he plays. */
    setItemRole(itemId, key) { const it = this.data.items[itemId]; if (!it) return; if (key) it.role = key; else delete it.role; this.save(); },
    /** v117: a standing order for a player (stay back, run to goal...; null = none). Goes with the player. */
    setItemOrder(itemId, key) { const it = this.data.items[itemId]; if (!it) return; if (key) it.order = key; else delete it.order; this.save(); },
    benchCards() { return (this.data.squad.bench || []).map(id => (id ? this.card(id) : null)).filter(Boolean); },

    /** v311 (JODIO): weekend boost, +50% on every kind of income (match, league, Top 5, Champions League, Rivals, quests) on Saturday and Sunday (the player's local days). */
    isWeekend() { const d = new Date().getDay(); return d === 0 || d === 6; },
    weekendK() { return this.isWeekend() && !this.rebirths() ? 1.5 : 1; },
    /** v493 (JODIO: "at rebirth delete all the money buffs except the rebirth buff"): the payouts in the code hold the old boosts (x3 of v484 and x1.9 of v421 = 5.7, and x1.3 for playing). After a rebirth they are off: only rebirthK is left. */
    coinK() { return this.rebirths() ? 1 / 5.7 : 1; }, earnK() { return this.rebirths() ? 1 : 1.3; }, pay(n) { return Math.round(n * this.coinK()); },
    /** The payout tables (RUT.ECON: [object, key]) follow. Runs after every load. */
    econ() { (RUT.ECON || []).forEach(e => { if (e[2] == null) e[2] = e[0][e[1]]; e[0][e[1]] = this.pay(e[2]); }); if (this.onEcon) this.onEcon(); },
    /** v491 (JODIO): REBIRTH. Win the Champions League (v492: once), start again from zero, and everything you earn after it goes 20% faster, for each rebirth (5 at most). d.rb = { n, titles, at, x: what the bonus has paid }. */
    RB_NEED: 1, RB_STEP: 0.2, RB_MAX: 5,
    rebirths() { return Math.max(0, Math.min(this.RB_MAX, ((this.data && this.data.rb) || {}).n | 0)); },
    rebirthK() { return 1 + this.RB_STEP * this.rebirths(); },
    /** What the bonus adds to an amount you earned. */
    rbBonus(n) { const x = n > 0 ? Math.round(n * (this.rebirthK() - 1)) : 0; if (x) { this.data.rb.x = (this.data.rb.x || 0) + x; if (this.onBonus) this.onBonus(x); } return x; },
    rebirthInfo() { const t = (this.data.top5 && this.data.top5.uclTitles) | 0, n = this.rebirths(); return { n, titles: Math.min(this.RB_NEED, t), need: this.RB_NEED, max: n >= this.RB_MAX, ok: t >= this.RB_NEED && n < this.RB_MAX, held: Object.values(this.data.items).some(i => i.hold) }; },
    /** Everything back to zero. Kept: the club's name and kit, the one-off flags (so no welcome gift is paid twice) and the rebirths. */
    rebirth() {
      const q = this.rebirthInfo(), o = this.data; if (!q.ok || q.held) return false; const f = this.blank(o); f.coins = 0;
      f.rb = { n: q.n + 1, titles: ((o.rb && o.rb.titles) || 0) + ((o.top5 && o.top5.uclTitles) | 0), at: Date.now(), x: 0, s: ((o.rb && o.rb.s) || 0) };
      this.begin(f, 'REBIRTH ' + f.rb.n + ': everything 20% faster'); return true;
    },
    addCoins(n, why) { if (n > 0 && !/sold|sell|trade|refund/i.test(why || '')) n += this.rbBonus(n); this.data.coins += n; if (why) this.log(why + (n >= 0 ? ' +' : ' ') + n.toLocaleString() + 'c'); },

    canAfford(n) { return this.data.coins >= n; },

    log(msg) { this.data.log.unshift({ t: Date.now(), msg }); this.data.log.length = Math.min(this.data.log.length, 40); },

    /** Quick-sell price (instant coins, like FUT's discard value). */
    quickSellValue(card, item) {
      if (item && item.untradeable) return 0; // FC rule: untradeables quick sell for 0
      /* v486 (JODIO): a quick sell pays 90% of his market price, right away */
      const id = item && item.cardId || card.id, ps = RUT.Market && this.data.market ? RUT.Market.priceStats(id) : null, base = RUT.DB.get(id) || card;
      return Math.floor((ps ? ps.current : RUT.Market ? RUT.Market.mval(base) : card.value) * 0.9);
    },

    squadCards() { return this.data.squad.slots.map(id => (id ? this.card(id) : null)); },

    isInSquad(itemId) { return this.data.squad.slots.includes(itemId) || (this.data.squad.bench || []).includes(itemId); },
  };

  RUT.State = State;
})();
