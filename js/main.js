/* =============================================================================
 * main.js  —  Hub UI & main loop
 * -----------------------------------------------------------------------------
 * A tiny view router (no framework): each tab is a render function that writes
 * HTML into #view. Global click delegation dispatches `data-act` attributes to
 * the ACTIONS table, so every button is a one-liner in markup.
 *
 * Main loop:
 *   • every Market.TICK_MS → market tick (prices, AI bids, sales), toasts, save
 *   • match overlay runs its own requestAnimationFrame loop (engine.js)
 * ========================================================================== */
(function () {
  'use strict';
  if (window.RUT) RUT.PORTRAITS = {};   // v165 (JODIO): no photo faces anywhere in the game: cards, HUD and menus use the drawn figures
  const { DB, State, Market, SBC, Packs, Evo, Engine } = window.RUT;
  const Net = window.RUT.Net;

  /* =============================== helpers =============================== */
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const D = () => State.data;
  const shortName = n => { if (n === 'Ronaldo Nazário') return 'RONALDO'; const p = n.split(' '); let k = p.length - 1; while (k > 1 && /^(van|von|der|den|de|di|del|da|dos|al|el|le)$/i.test(p[k - 1])) k--; return (p.length > 1 && n.length > 13 ? p.slice(k).join(' ') : n).toUpperCase(); };
  const frameOf = c => (c.promo === 'fstar' ? 'fstar fst' + Math.min(5, c.fsTier || 0) : c.rarity === 'evo' ? 'evo' : c.promo ? c.promo + (c.potLg ? ' pot-' + c.potLg : '') : c.cl ? 'cl' : c.rarity);

  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || ''); el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 4200);
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  }

  /** v446: one Team Connection as a row: a dot per player (full = in the side), its name, who and what. */
  const swHTML = (on, act, data, name) => `<button type="button" class="mv-sw" role="switch" aria-checked="${!!on}" aria-label="${esc(name)}" data-act="${act}" ${data}><i></i><span>${on ? 'ON' : 'OFF'}</span></button>`;
  const lkHTML = (l, on, me, sw) => `<div class="lk ${l.promo} ${on.filter(Boolean).length >= 2 || me ? '' : 'off'}"><span class="dots">${l.men.map((n, i) => `<i class="${on[i] || n === me ? 'on' : ''}"></i>`).join('')}</span><span><b>${esc(l.name)}</b> · ${esc(RUT.Links.KIND[l.kind])}<small>${l.men.map(n => esc(n)).join(' + ')}. ${esc(l.d)}</small></span>${sw ? swHTML(State.movesOn().lk[l.k], 'lk-tog', `data-k="${l.k}"`, l.name) : ''}${me ? `<div class="lk-info">${RUT.SM.linkInfo(l)}</div>` : ''}</div>`;
  /** v490: the clubs in a squad whose men can connect, one row per club, on from the start. */
  const lxSquad = cards => { const G = RUT.Links && RUT.Links.club ? RUT.Links.club.active(cards.map(c => c && c.position !== 'GK' ? c : null)) : []; const m = State.movesOn(); return `<h3 class="mt">Club Connections</h3>${G.length ? G.map(g => { const k = DB.kitFor(g.club); return `<div class="lk"><span class="dots">${g.at.map(() => `<i class="on" style="background:${k[0]}"></i>`).join('')}</span><span><b>${esc(g.club)}</b> · ${g.plays.length} plays<small>${g.at.map(i => esc(cards[i].name)).join(' + ')}. ${g.plays.map(l => esc(l.name.slice(g.club.length + 1))).join(', ')}.</small></span>${swHTML(!m.lx[g.club], 'lx-tog', `data-k="${esc(g.club)}"`, g.club)}</div>`; }).join('') : '<p class="dim" style="font-size:11px">Put 2 Team of the Year or Team of the League cards of the same club in your team and they can connect. Other cards have no connections.</p>'}<p class="dim" style="font-size:11px">In a match a line of light joins them when a connection is possible. Tap <b>1 time</b> (Q, SPACE, or DRIBBLE on a phone): the ball goes to the next man. He has it: tap <b>2 times</b>. The last man has it: tap <b>3 times</b> and he finishes. Tap while the bar is green. In time, it always works.</p>`; };
  const lkSquad = cards => { if (!RUT.Links) return ''; const A = RUT.Links.active(cards), R = cards.map(RUT.Links.real).filter(Boolean); if (!R.length) return ''; const near = RUT.Links.LIST.filter(l => !A.some(x => x.l === l) && R.some(c => RUT.Links.fits(c, l) && l.men.includes(c.name))).slice(0, 4); return `<h3 class="mt">Team Connections</h3>${A.map(x => lkHTML(x.l, x.at.map(i => i >= 0), null, true)).join('')}${near.map(l => lkHTML(l, l.men.map(n => R.some(c => RUT.Links.fits(c, l) && c.name === n)))).join('')}<p class="dim" style="font-size:11px">Switch on the connections you want in your matches: they all start off, and 2 of the 3 players have to be in your team. In a match you play them the same way: 1, 2, 3 taps. Special Moments are switched on inside each player: tap him in My Club.</p>`; };
  function flagCSS(nation) { return RUT.Flags.css(nation); }      // v445 (JODIO): real flags, js/flags.js
  function clubCSS(club) { const k = DB.kitFor(club); return `background:linear-gradient(135deg,${k[0]} 0 55%,${k[1]} 55%)`; }

  /** 16×16 seeded pixel portrait (2x detail): hair styles, brows, eye whites, nose, mouth, ears, beard, collar. */
  const faceCache = {};
  function faceSVG(card) {
    // Real portrait from JODIO's card sheet when we have one (js/faces.js), else the pixel face.
    const photo = RUT.FACES && RUT.FACES[card.name];
    if (photo) return `<img class="c-photo" src="${photo}" alt="" draggable="false">`;
    const key = card.baseId || card.id;
    if (faceCache[key]) return faceCache[key];
    const r = DB.rng(DB.hashStr(card.name));
    const skins = [['#f1c27d', '#d9a35f'], ['#e0ac69', '#c08a4c'], ['#c68642', '#a06a30'], ['#8d5524', '#6e3f18'], ['#ffdbac', '#e8bc8a'], ['#a86b3c', '#87532b']];
    const hairs = ['#1a1a1a', '#3b2414', '#6a4423', '#d9b45a', '#a33a1a', '#cccccc', '#f0e0a0'];
    const [sk, sh] = skins[Math.floor(r() * skins.length)], hair = hairs[Math.floor(r() * hairs.length)];
    const kit = DB.kitFor(card.club), style = Math.floor(r() * 6), beard = r() < 0.3, stubble = !beard && r() < 0.3;
    const g = Array.from({ length: 16 }, () => Array(16).fill(''));
    const fill = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (g[y] && x >= 0 && x < 16) g[y][x] = c; };
    fill(4, 3, 8, 9, sk); fill(3, 6, 1, 3, sh); fill(12, 6, 1, 3, sh); // face + ears
    fill(5, 11, 6, 1, sh); fill(6, 12, 4, 2, sk); fill(10, 4, 2, 7, sh); // jaw shading, neck, cheek shade
    // hair styles: short, buzz, afro, long, mohawk, quiff
    if (style === 0) { fill(4, 2, 8, 2, hair); fill(4, 4, 1, 2, hair); fill(11, 4, 1, 2, hair); }
    if (style === 1) { fill(4, 3, 8, 1, hair); }
    if (style === 2) { fill(3, 0, 10, 4, hair); fill(2, 2, 2, 5, hair); fill(12, 2, 2, 5, hair); }
    if (style === 3) { fill(4, 1, 8, 3, hair); fill(3, 3, 2, 7, hair); fill(11, 3, 2, 7, hair); }
    if (style === 4) { fill(7, 0, 2, 4, hair); }
    if (style === 5) { fill(4, 2, 8, 2, hair); fill(6, 0, 6, 2, hair); }
    fill(5, 6, 2, 1, '#2a1a10'); fill(9, 6, 2, 1, '#2a1a10');            // brows
    fill(5, 7, 2, 1, '#ffffff'); fill(9, 7, 2, 1, '#ffffff'); fill(6, 7, 1, 1, '#111'); fill(10, 7, 1, 1, '#111'); // eyes
    fill(8, 8, 1, 2, sh);                                                  // nose
    fill(7, 10, 3, 1, '#7a3030');                                          // mouth
    if (beard) { fill(4, 9, 8, 3, hair); fill(6, 12, 4, 1, hair); fill(7, 10, 3, 1, '#7a3030'); }
    if (stubble) { for (let x = 5; x < 11; x += 2) fill(x, 11, 1, 1, sh); }
    fill(1, 14, 14, 2, kit[0]); fill(6, 14, 4, 1, kit[1]); fill(7, 15, 2, 1, kit[1]); // shirt + collar
    let rects = '';
    g.forEach((row, y) => row.forEach((c, x) => { if (c) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`; }));
    return (faceCache[key] = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`);
  }

  const PS_ICON = {}; Object.values(DB.PLAYSTYLES).forEach(p => { PS_ICON[p.name] = p.icon; });
  const PS_DESC = {}; Object.values(DB.PLAYSTYLES).forEach(p => { PS_DESC[p.name] = p.engine; });

  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  /** Pixel-art player card (2x detail on full size: sub-info, stat bars, badges, chem style, signature aura). */
  function cardHTML(c, o) {
    o = o || {};
    if (!c) return `<div class="card ${o.mini ? 'mini' : ''} empty" ${o.attrs || ''}>${esc(o.emptyLabel || '+')}</div>`;
    const gk = c.position === 'GK';
    const L = gk ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS'] : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
    const v = [c.face.pac, c.face.sho, c.face.pas, c.face.dri, c.face.def, c.face.phy];
    const sig = DB.signatureFor(c);
    const det = c.details || {};
    // Pixel-poster card: club-coloured backdrop, full-body pixel figure (js/pixelart.js), pixel-font name,
    // rating + position top-left, one row of six stats, then flag / league / club.
    const stats = v.map((x, i) => `<span><i>${L[i]}</i><b>${x}</b></span>`).join('');
    const chem = o.chem != null ? `<div class="chem">${[0, 1, 2].map(i => `<i class="${i < o.chem ? 'on' : ''}"></i>`).join('')}</div>` : '';
    const style = o.chemStyle && DB.CHEM_STYLES[o.chemStyle];
    const kit = DB.kitFor(c.club), PA = RUT.PixelArt;
    const bg = posterBg(kit);
    const pose = sig ? (sig.aura === 'lightning' ? 'cross' : ['zen', 'wings', 'samba', 'stars', 'ballon'].includes(sig.aura) ? 'up' : 'idle') : 'idle';
    const plv = c.potl ? `;--lc:${c.potl.col[0]};--ld:${c.potl.col[1]}` : '';
    const art = RUT.CardArt ? RUT.CardArt.html(c) : '';      // v422: pixel portraits
    if (c.promo === 'pfty') return pftyCard(c, o, art || PA.cardFigure(c, pose), v, L, chem, !!art);   // v410: Players of the Year cards use the Claude Design card (css/pfty.css)
    // v168: the card is a real 3D slab: the face, eight edge layers behind it and a back plate (css .c3d)
    return `<div ${plv ? `style="${plv.slice(1)}" ` : ''}class="c3d pf2 ${o.mini ? 'mini' : ''} r-${frameOf(c)} ${c.bdorRank ? 'bd' + (c.bdorRank <= 3 ? '3' : c.bdorRank <= 10 || c.bdorRank > 30 ? '10' : '30') : c.award ? 'bd10' : ''}"><div class="card pxc pf2 ${o.mini ? 'mini' : ''} r-${frameOf(c)} ${c.bdorRank ? 'bd' + (c.bdorRank <= 3 ? '3' : c.bdorRank <= 10 || c.bdorRank > 30 ? '10' : '30') : c.award ? 'bd10' : ''} ${c.rare ? 'rare' : ''} ${sig ? 'sig sig-' + sig.aura : ''} ${o.sel ? 'sel' : ''}" ${o.attrs || ''} title="${esc(c.name)}" style="--bg:${bg};${sig ? '--sig:' + sig.color : ''}${plv}">
      ${o.mini ? CARD_BG_MINI : CARD_BG}${c.promo === 'potl' ? potlBG(c, o) : TPR[c.promo] ? TY_BG + `<div class="c-typ">${TPR[c.promo].legend ? TPR[c.promo].label : TPR[c.promo].league ? 'TOTL' : 'TOTY'}<i>${TPR[c.promo].legend ? 'FC 27' : esc(TPR[c.promo].short === 'PARIS' ? 'PSG' : TPR[c.promo].short)}</i></div>` : ''}<div class="c-shine"></div>${c.bdorRank ? `<div class="c-bdr"><i>&#9733;</i><b>${c.bdorRank > 30 ? 'HM' : '#' + c.bdorRank}</b><u>${c.bdorRank <= 3 ? 'TOP 3' : c.bdorRank <= 10 ? 'TOP 10' : c.bdorRank > 30 ? 'HONOR' : '2026'}</u></div><div class="c-bdlaurel"></div>` : ''}${c.award ? `<div class="c-bdr" title="${esc(c.award)}"><i>&#9733;</i><b style="font-size:${(Math.min(7, 22 / Math.max(...String(c.awardShort).split(" ").map(w => w.length)) * 1.45)).toFixed(1)}px;overflow-wrap:normal">${esc(c.awardShort)}</b><u>AWARD</u></div><div class="c-bdlaurel"></div>` : ''}${c.cl ? `<div class="c-cl ${c.cl.pct < 0 ? 'neg' : ''}" title="Champions League form: ${c.cl.pct > 0 ? '+' : ''}${c.cl.pct}% (base ${c.cl.base})"><i>&#9733;</i><b>${c.cl.pct > 0 ? '+' : ''}${c.cl.pct}%</b></div>` : ''}${sig ? '<div class="c-aura"></div>' : ''}
      <div class="c-ovr">${c.rating}</div><div class="c-pos">${c.position}</div>
      ${RUT.PORTRAITS && RUT.PORTRAITS[c.name] ? `<div class="c-port"><img src="${RUT.PORTRAITS[c.name]}" alt="" draggable="false"></div>` : ''}<div class="c-fig${art ? ' art' : ''}">${art || `<img src="${PA.cardFigure(c, pose)}" alt="" draggable="false">`}</div>
      <div class="c-name"${(n => n.length > (o.mini ? 10 : 12) ? ` style="font-size:${((o.mini ? 10 * 10.4 : 16 * 12.5) / n.length).toFixed(1)}px"` : "")(shortName(c.name))}>${esc(shortName(c.name).toUpperCase())}</div>
      <div class="c-stats">${stats}</div>
      <div class="c-icons"><span class="c-flag" style="${flagCSS(c.nation)}"></span><span class="c-lg">${DB.LEAGUES[c.league].short}</span><span class="c-club" style="${clubCSS(c.club)}"></span></div>
      ${style ? `<div class="c-style" title="${esc(style.name)}">${esc(style.icon)}</div>` : ''}
      ${!o.mini && RUT.GT && RUT.GT.of(c).length ? `<div class="c-gt">${RUT.GT.of(c).map(g => `<span class="gt" title="${esc(RUT.GT.BY[g.k].name + (g.lv > 2 ? ' GOLD' : g.lv > 1 ? '+' : ''))}"><img src="${RUT.GT.url(g.k, g.lv > 2 ? 3 : g.lv > 1)}" alt="" draggable="false"></span>`).join('')}</div>` : ''}${!o.mini && RUT.PSIcon && c.playStyles && c.playStyles.some(n => /\+$/.test(n)) ? `<div class="c-ps">${c.playStyles.filter(n => /\+$/.test(n)).slice(0, 4).map(n => `<span class="ps gold" title="${esc(n)}"><img src="${RUT.PSIcon.url(n, true, frameOf(c) === 'cl' ? 'clpromo' : frameOf(c))}" alt="" draggable="false"></span>`).join('')}</div>` : ''}
      ${o.tag ? `<div class="c-tag">${esc(o.tag)}</div>` : ''}${o.offpos ? '<div class="offpos">OUT OF POS</div>' : ''}${chem}
    </div>${C3D_LAYERS}${c.promo === 'toty' || c.promo === 'tots' ? C3D_GHOST : ''}${c.promo === 'pfty' && !o.mini ? PFTY_VFX : ''}${c.promo === 'potl' && !o.mini ? PL_ORB : ''}</div>`;
  }
  /** v423 (JODIO): every card in the Players of the Year shape: shield, double frame, glow ring, platform and floor grid, in the card's own colours (css .pf2). */
  /** v452 (JODIO): PLAYER OF THE LEAGUE. A black card cut like a gem, with a crown for a top edge, light that changes colour on every edge, crystals behind the player and his season written under him. No other card has this shape. */
  const PL_PATH = 'M0 42L21 17L54 35L96 6L126 25L150 1L174 25L204 6L246 35L279 17L300 42V376L264 414L150 449L36 414L0 376Z';
  function potlBG(c, o) {
    const P = c.potl || {}, s = P.st || [], id = (c.id || 'x').replace(/\W/g, '') + (o.mini ? 'm' : '');
    const ray = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283 + 0.09, b = a + 0.1 + (i * 7 % 5) * 0.035, r = 300; return `<path d="M150 158L${(150 + Math.cos(a) * r).toFixed(0)} ${(158 + Math.sin(a) * r).toFixed(0)}L${(150 + Math.cos(b) * r).toFixed(0)} ${(158 + Math.sin(b) * r).toFixed(0)}Z" style="opacity:${(0.10 + (i * 5 % 4) * 0.07).toFixed(2)}"/>`; }).join('');
    const shard = [[52, 150, 15, 92, -9], [28, 196, 11, 62, -20], [80, 118, 11, 78, -3], [248, 150, 15, 92, 9], [272, 196, 11, 62, 20], [220, 118, 11, 78, 3]].map(([x, y, w, h, r]) => `<g transform="rotate(${r} ${x} ${y})"><path class="s1" d="M${x} ${y - h}L${x + w} ${y - h * 0.62}L${x + w * 0.7} ${y + 74}H${x - w * 0.7}L${x - w} ${y - h * 0.62}Z"/><path class="s2" d="M${x} ${y - h}L${x + w} ${y - h * 0.62}L${x + w * 0.2} ${y + 74}L${x - w * 0.15} ${y - h * 0.5}Z"/></g>`).join('');
    return `<svg class="c-pl" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="h${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#ffb3f2"/><stop offset=".4" stop-color="#9ff0ff"/><stop offset=".6" stop-color="#d9ffb0"/><stop offset=".8" stop-color="#ffd9a0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><g class="ray">${ray}</g><g class="sh">${shard}</g><path class="hx" stroke="url(#h${id})" d="M150 48L245 103V213L150 268L55 213V103Z"/><path class="hx2" d="M150 62L233 110V206L150 254L67 206V110Z"/><path class="pd" d="M58 270L150 250L242 270L150 292Z"/></svg><svg class="c-pf" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><path class="g1" d="${PL_PATH}"/><path class="g2" stroke="url(#h${id})" d="${PL_PATH}"/><path class="g3" d="M9 50L24 29L54 45L97 17L126 36L150 13L174 36L203 17L246 45L276 29L291 50V371L259 406L150 439L41 406L9 371Z"/><path class="gem" d="M150 5L159 15L150 29L141 15Z"/></svg>${o.mini ? '' : `<div class="pl-tag">${esc(P.lg || '').replace(' ', '<br>')}</div><div class="pl-st"><span><b>${s[0] || 0}</b> GOALS</span><i></i><span><b>${s[1] || 0}</b> ASSISTS</span></div>`}`;
  }
  const PL_ORB = '<b class="pl-orb">' + Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg;--y:${[34, 54, 44, 97, 50, 38, 95, 56][i]}%;--z:${[9, 6, 11, 7, 6, 10, 8, 6][i]}px"></i>`).join('') + '</b>';
  const TPR = RUT.TEAM_PROMO || {}, PCL = k => k === 'hero' ? 'herox' : k;      // v458: '.hero' already is the banner of the home page
  const TY_BG = '<svg class="c-ty" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><path class="gr" d="M150 285V450M110 285L60 450M190 285L240 450M75 285L-20 450M225 285L320 450M0 300H300M0 320H300M0 346H300M0 380H300"/><circle cx="150" cy="156" r="112" class="hal"/><circle cx="150" cy="156" r="106" class="co2"/><circle cx="150" cy="156" r="97" class="in"/><circle cx="150" cy="156" r="90" class="co"/><g class="lau"><ellipse cx="36.3" cy="197.4" rx="4.2" ry="11" transform="rotate(-82 36.3 197.4)"/><ellipse cx="29.5" cy="166.5" rx="4.2" ry="11" transform="rotate(-67 29.5 166.5)"/><ellipse cx="30.8" cy="135.0" rx="4.2" ry="11" transform="rotate(-52 30.8 135.0)"/><ellipse cx="40.3" cy="104.9" rx="4.2" ry="11" transform="rotate(-37 40.3 104.9)"/><ellipse cx="57.3" cy="78.2" rx="4.2" ry="11" transform="rotate(-22 57.3 78.2)"/><ellipse cx="80.6" cy="56.9" rx="4.2" ry="11" transform="rotate(-7 80.6 56.9)"/><ellipse cx="108.6" cy="42.3" rx="4.2" ry="11" transform="rotate(8 108.6 42.3)"/><ellipse cx="139.5" cy="35.5" rx="4.2" ry="11" transform="rotate(23 139.5 35.5)"/><ellipse cx="171.0" cy="36.8" rx="4.2" ry="11" transform="rotate(38 171.0 36.8)"/><ellipse cx="263.7" cy="197.4" rx="4.2" ry="11" transform="rotate(82 263.7 197.4)"/><ellipse cx="270.5" cy="166.5" rx="4.2" ry="11" transform="rotate(67 270.5 166.5)"/><ellipse cx="269.2" cy="135.0" rx="4.2" ry="11" transform="rotate(52 269.2 135.0)"/><ellipse cx="259.7" cy="104.9" rx="4.2" ry="11" transform="rotate(37 259.7 104.9)"/><ellipse cx="242.7" cy="78.2" rx="4.2" ry="11" transform="rotate(22 242.7 78.2)"/><ellipse cx="219.4" cy="56.9" rx="4.2" ry="11" transform="rotate(7 219.4 56.9)"/><ellipse cx="191.4" cy="42.3" rx="4.2" ry="11" transform="rotate(-8 191.4 42.3)"/><ellipse cx="160.5" cy="35.5" rx="4.2" ry="11" transform="rotate(-23 160.5 35.5)"/><ellipse cx="129.0" cy="36.8" rx="4.2" ry="11" transform="rotate(-38 129.0 36.8)"/></g><path class="zap" d="M8 214l24 14-9 14 28 18-9 12 24 20M292 214l-24 14 9 14-28 18 9 12-24 20"/><ellipse cx="150" cy="268" rx="104" ry="18" class="fl"/><ellipse cx="150" cy="268" rx="84" ry="12" class="fl2"/></svg>';      // v446: ring and lightning of the Player of the Year, laurel of the Ballon d'Or (css/toty.css)
  const CARD_SHAPE = '22,3 278,3 278,11 286,11 286,19 297,19 297,386 150,447 3,386 3,19 14,19 14,11 22,11', CARD_FRAME = `<svg class="c-fr" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><polygon points="${CARD_SHAPE}" class="f2"/><polygon points="${CARD_SHAPE}" class="f1"/><polygon points="29,13 271,13 271,21 279,21 279,29 288,29 288,380 150,437 12,380 12,29 21,29 21,21 29,21" class="f3"/></svg><b class="c-mt"></b>`;
  const CARD_BG_MINI = `<div class="c-bg2"></div><svg class="c-st" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><circle cx="150" cy="158" r="98" class="r1"/><ellipse cx="150" cy="268" rx="96" ry="17" class="p1"/></svg>${CARD_FRAME}`;
  const CARD_BG = `<div class="c-bg2"></div><svg class="c-st" viewBox="0 0 300 450" preserveAspectRatio="none" aria-hidden="true"><path class="gr" d="M150 285V450M110 285L60 450M190 285L240 450M75 285L-20 450M225 285L320 450M40 285L-90 450M260 285L390 450M0 300H300M0 320H300M0 346H300M0 380H300M0 420H300"/><circle cx="150" cy="158" r="101" class="r1"/><circle cx="150" cy="158" r="92" class="r2"/><ellipse cx="150" cy="268" rx="112" ry="21" class="p2"/><ellipse cx="150" cy="268" rx="92" ry="15" class="p1"/><path class="sq" d="M52 92h5v5h-5zM244 82h6v6h-6zM66 232h4v4h-4zM232 226h5v5h-5zM80 60h3v3h-3zM218 54h4v4h-4z"/></svg>${CARD_FRAME}`;
  /** v410 (JODIO): the Players of the Year card, exactly the PFTY card of the Claude Design canvas (project/Card.dc.html), with the canvas's own player render (one atlas, assets/pfty/figs.webp, the same pixels as on the canvas).
      Every design pixel is one --u (card height / 450), so it keeps the design's exact proportions at any card size. */
  function pftyCard(c, o, fig, v, L, chem, art) {
    const FA = RUT.PFTY_FIGS || { at: {} }, FG = FA.at[(c.pftyFace || {}).img], m = o.mini ? ' mini' : '', F = c.pftyFace || {}, tag = o.tag || (art ? '' : c.pftyCeleb) || '', d1 = (-((c.pickIdx || 1) * 0.37) % 3).toFixed(2) + 's', d2 = (-((c.pickIdx || 1) * 0.61) % 2.6).toFixed(2) + 's';
    return `<div class="c3d${m} r-pfty"><div class="card pxc${m} r-pfty${o.sel ? ' sel' : ''}" ${o.attrs || ''} title="${esc(c.name)}"><div class="pf-d"><div class="pf-a" style="position: absolute; inset: calc(4 * var(--u)); clip-path: polygon(calc(16 * var(--u)) 0, calc(100% - calc(16 * var(--u))) 0, calc(100% - calc(16 * var(--u))) calc(8 * var(--u)), calc(100% - calc(8 * var(--u))) calc(8 * var(--u)), calc(100% - calc(8 * var(--u))) calc(16 * var(--u)), 100% calc(16 * var(--u)), 100% 86%, 50% 100%, 0 86%, 0 calc(16 * var(--u)), calc(8 * var(--u)) calc(16 * var(--u)), calc(8 * var(--u)) calc(8 * var(--u)), calc(16 * var(--u)) calc(8 * var(--u))); background: #4fb4ff; filter: blur(calc(9 * var(--u))); opacity: .7"></div><div style="position: absolute; inset: 0; clip-path: polygon(calc(16 * var(--u)) 0, calc(100% - calc(16 * var(--u))) 0, calc(100% - calc(16 * var(--u))) calc(8 * var(--u)), calc(100% - calc(8 * var(--u))) calc(8 * var(--u)), calc(100% - calc(8 * var(--u))) calc(16 * var(--u)), 100% calc(16 * var(--u)), 100% 86%, 50% 100%, 0 86%, 0 calc(16 * var(--u)), calc(8 * var(--u)) calc(16 * var(--u)), calc(8 * var(--u)) calc(8 * var(--u)), calc(16 * var(--u)) calc(8 * var(--u))); background: linear-gradient(160deg, #d6f0ff, #4fb4ff 35%, #1846c9 70%, #9fd8ff); padding: calc(3 * var(--u)); box-sizing: border-box"><div style="position: relative; width: 100%; height: 100%; overflow: hidden; clip-path: polygon(calc(14 * var(--u)) 0, calc(100% - calc(14 * var(--u))) 0, calc(100% - calc(14 * var(--u))) calc(7 * var(--u)), calc(100% - calc(7 * var(--u))) calc(7 * var(--u)), calc(100% - calc(7 * var(--u))) calc(14 * var(--u)), 100% calc(14 * var(--u)), 100% 86%, 50% 100%, 0 86%, 0 calc(14 * var(--u)), calc(7 * var(--u)) calc(14 * var(--u)), calc(7 * var(--u)) calc(7 * var(--u)), calc(14 * var(--u)) calc(7 * var(--u))); background: radial-gradient(110% 65% at 50% 38%, #0d3487 0%, #061a52 42%, #020a26 100%)"><div style="position: absolute; left: calc(-20 * var(--u)); right: calc(-20 * var(--u)); bottom: calc(40 * var(--u)); height: calc(170 * var(--u)); background-image: linear-gradient(rgba(79,180,255,.4) calc(1 * var(--u)), transparent calc(1 * var(--u))), linear-gradient(90deg, rgba(79,180,255,.4) calc(1 * var(--u)), transparent calc(1 * var(--u))); background-size: calc(22 * var(--u)) calc(22 * var(--u)); transform: perspective(calc(180 * var(--u))) rotateX(58deg); transform-origin: 50% 100%"></div><div style="position: absolute; left: 50%; top: calc(78 * var(--u)); width: calc(214 * var(--u)); height: calc(214 * var(--u)); margin-left: calc(-107 * var(--u)); background: rgba(24,70,201,.45); clip-path: polygon(30% 0, 70% 0, 70% 8%, 84% 8%, 84% 16%, 92% 16%, 92% 30%, 100% 30%, 100% 70%, 92% 70%, 92% 84%, 84% 84%, 84% 92%, 70% 92%, 70% 100%, 30% 100%, 30% 92%, 16% 92%, 16% 84%, 8% 84%, 8% 70%, 0 70%, 0 30%, 8% 30%, 8% 16%, 16% 16%, 16% 8%, 30% 8%)"></div><div class="pf-a" style="position: absolute; left: 50%; top: calc(92 * var(--u)); width: calc(186 * var(--u)); height: calc(186 * var(--u)); margin-left: calc(-93 * var(--u)); border-radius: 50%; border: calc(2 * var(--u)) solid #7cc8ff; background: radial-gradient(circle, #04102e 55%, #071d56); animation: pf-corona 3s ease-in-out infinite; animation-delay: ${d1}; box-shadow: 0 0 calc(36 * var(--u)) calc(10 * var(--u)) rgba(79,180,255,.75), inset 0 0 calc(20 * var(--u)) rgba(79,180,255,.5)"></div><div class="pf-a" style="position: absolute; left: 50%; top: calc(72 * var(--u)); width: calc(226 * var(--u)); height: calc(226 * var(--u)); margin-left: calc(-113 * var(--u)); border-radius: 50%; border: calc(1 * var(--u)) dashed rgba(124,200,255,.55); border-top: calc(2 * var(--u)) solid #bfe6ff; animation: pf-spin 10s linear infinite"></div><div class="pf-a" style="position: absolute; left: 50%; top: calc(82 * var(--u)); width: calc(206 * var(--u)); height: calc(206 * var(--u)); margin-left: calc(-103 * var(--u)); border-radius: 50%; border: calc(3 * var(--u)) dotted rgba(124,200,255,.3); animation: pf-spin 16s linear infinite reverse"></div><svg class="pf-a" aria-hidden="true" viewBox="0 0 294 444" style="position: absolute; inset: 0; width: 100%; height: 100%; animation: pf-zap 2.6s infinite; animation-delay: ${d2}; filter: drop-shadow(0 0 calc(3 * var(--u)) #8fd0ff) drop-shadow(0 0 calc(10 * var(--u)) #1e6bff)"><polyline points="0,206 26,222 16,236 44,256 34,268 62,292" fill="none" stroke="#f0f9ff" stroke-width="2"/><polyline points="26,222 8,248 20,256 4,284" fill="none" stroke="#9fd4ff" stroke-width="1.1"/><polyline points="294,214 268,230 278,244 250,262 260,274 232,298" fill="none" stroke="#f0f9ff" stroke-width="2"/><polyline points="268,230 286,256 274,264 290,292" fill="none" stroke="#9fd4ff" stroke-width="1.1"/><polyline points="147,0 141,22 153,32 137,58" fill="none" stroke="#f0f9ff" stroke-width="1.6"/></svg><svg class="pf-a" aria-hidden="true" viewBox="0 0 294 444" shape-rendering="crispEdges" style="position: absolute; inset: 0; width: 100%; height: 100%; animation: pf-pix 1.9s steps(1) infinite; animation-delay: ${d1}; filter: drop-shadow(0 0 calc(5 * var(--u)) #4fb4ff)"><polygon points="30,168 50,168 44,200 56,200 30,252 36,214 24,214" fill="#e6f6ff"/><polygon points="264,176 244,176 250,208 238,208 264,260 258,222 270,222" fill="#e6f6ff"/><polygon points="35,174 45,174 41,196 49,196 35,230 38,210 30,210" fill="#4fb4ff"/><polygon points="259,182 249,182 253,204 245,204 259,238 256,218 264,218" fill="#4fb4ff"/></svg><div class="pf-a" style="position: absolute; left: calc(60 * var(--u)); top: calc(300 * var(--u)); width: calc(4 * var(--u)); height: calc(4 * var(--u)); background: #e6f6ff; box-shadow: 0 0 calc(6 * var(--u)) calc(2 * var(--u)) #4fb4ff; animation: pf-rise 2.8s linear infinite; animation-delay: ${d1}"></div><div class="pf-a" style="position: absolute; left: calc(232 * var(--u)); top: calc(310 * var(--u)); width: calc(4 * var(--u)); height: calc(4 * var(--u)); background: #e6f6ff; box-shadow: 0 0 calc(6 * var(--u)) calc(2 * var(--u)) #4fb4ff; animation: pf-rise 3.4s linear infinite; animation-delay: ${d2}"></div><div class="pf-a" style="position: absolute; left: calc(110 * var(--u)); top: calc(320 * var(--u)); width: calc(2 * var(--u)); height: calc(2 * var(--u)); background: #fff; box-shadow: 0 0 calc(6 * var(--u)) calc(2 * var(--u)) #4fb4ff; animation: pf-rise 2.4s 1.2s linear infinite"></div><div class="pf-a" style="position: absolute; left: calc(190 * var(--u)); top: calc(296 * var(--u)); width: calc(2 * var(--u)); height: calc(2 * var(--u)); background: #fff; box-shadow: 0 0 calc(6 * var(--u)) calc(2 * var(--u)) #4fb4ff; animation: pf-rise 3s .5s linear infinite"></div><div style="position: absolute; left: calc(22 * var(--u)); top: calc(26 * var(--u)); display: flex; flex-direction: column; align-items: center; gap: calc(5 * var(--u)); color: #fff"><div style="font-family: Anton, sans-serif; font-size: calc(50 * var(--u)); line-height: 1; text-shadow: calc(3 * var(--u)) calc(3 * var(--u)) 0 #1846c9, 0 0 calc(14 * var(--u)) #4fb4ff">${c.rating}</div><div style="font-size: calc(11 * var(--u)); color: #7cc8ff">${c.position}</div><div style="width: calc(26 * var(--u)); height: calc(2 * var(--u)); background: #4fb4ff; margin: calc(3 * var(--u)) 0"></div><div style="font-size: calc(8 * var(--u)); color: #fff; background: rgba(2,10,38,.75); padding: calc(3 * var(--u)) calc(4 * var(--u))">${esc(F.nat || '')}</div></div><div style="position: absolute; right: calc(20 * var(--u)); top: calc(28 * var(--u)); display: flex; flex-direction: column; align-items: flex-end; gap: calc(7 * var(--u))"><div style="font-size: calc(8 * var(--u)); color: #020a26; background: #4fb4ff; padding: calc(4 * var(--u)) calc(6 * var(--u)); box-shadow: calc(2 * var(--u)) calc(2 * var(--u)) 0 #1846c9">PFTY</div><div style="font-size: calc(6 * var(--u)); color: #ffd84a; letter-spacing: calc(1 * var(--u))">MMXXVII</div>${tag ? `<div style="font-size: calc(6 * var(--u)); color: #020a26; background: #ffd84a; padding: calc(3 * var(--u)) calc(5 * var(--u)); box-shadow: calc(2 * var(--u)) calc(2 * var(--u)) 0 #b8860b; max-width: calc(90 * var(--u)); text-align: right; line-height: 1.4">${esc(tag)}</div>` : ''}</div><div class="pf-a" style="position: absolute; left: 50%; top: calc(95 * var(--u)); width: calc(180 * var(--u)); height: calc(180 * var(--u)); margin-left: calc(-90 * var(--u)); border-radius: 50%; background: repeating-conic-gradient(rgba(124,200,255,.30) 0deg 7deg, rgba(124,200,255,0) 14deg 30deg); -webkit-mask-image: radial-gradient(circle, #000 12%, transparent 70%); mask-image: radial-gradient(circle, #000 12%, transparent 70%); animation: pf-spin 24s linear infinite"></div><div style="position: absolute; left: 50%; top: calc(246 * var(--u)); width: calc(176 * var(--u)); height: calc(44 * var(--u)); margin-left: calc(-88 * var(--u))"><div style="position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(rgba(214,240,255,.75), rgba(79,180,255,.35) 38%, rgba(24,70,201,0) 70%)"></div><div style="position: absolute; inset: calc(5 * var(--u)) calc(12 * var(--u)); border-radius: 50%; border: calc(2 * var(--u)) solid #bfe6ff; box-shadow: 0 0 calc(10 * var(--u)) #4fb4ff, inset 0 0 calc(10 * var(--u)) #4fb4ff"></div><div class="pf-a" style="position: absolute; inset: 0; border-radius: 50%; border: calc(2 * var(--u)) solid #7cc8ff; opacity: 0; animation: pf-pulse 2.6s ease-out infinite"></div><div class="pf-a" style="position: absolute; inset: 0; border-radius: 50%; border: calc(2 * var(--u)) solid #ffd84a; opacity: 0; animation: pf-pulse 2.6s ease-out 1.3s infinite"></div></div><div class="pf-a" style="position: absolute; left: 0; right: 0; top: calc(56 * var(--u)); height: calc(224 * var(--u)); display: flex; justify-content: center; align-items: flex-end; animation: pf-float 2.4s ease-in-out infinite; animation-delay: ${d2}">${art ? `<div class="pf-art">${fig}</div>` : FG ? `<div role="img" aria-label="${esc(c.name)}" style="height: 100%; aspect-ratio: ${FG[2]} / ${FG[3]}; max-width: calc(274 * var(--u)); background: url(assets/pfty/figs.webp?v=412) ${(FG[0] / (FA.W - FG[2]) * 100).toFixed(4)}% ${(FG[1] / (FA.H - FG[3]) * 100).toFixed(4)}% / ${(FA.W / FG[2] * 100).toFixed(4)}% ${(FA.H / FG[3] * 100).toFixed(4)}% no-repeat; filter: drop-shadow(0 0 calc(2 * var(--u)) #d6f0ff) drop-shadow(0 0 calc(12 * var(--u)) rgba(79,180,255,.65)) drop-shadow(calc(3 * var(--u)) calc(4 * var(--u)) 0 rgba(2,10,38,.8))"></div>` : `<img src="${fig}" alt="${esc(c.name)}" draggable="false" style="height: 100%; max-width: calc(274 * var(--u)); object-fit: contain; filter: drop-shadow(0 0 calc(2 * var(--u)) #d6f0ff) drop-shadow(0 0 calc(12 * var(--u)) rgba(79,180,255,.65)) drop-shadow(calc(3 * var(--u)) calc(4 * var(--u)) 0 rgba(2,10,38,.8))">`}</div><svg aria-hidden="true" viewBox="0 0 294 444" style="position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 0 calc(3 * var(--u)) #8fd0ff) drop-shadow(0 0 calc(8 * var(--u)) #1e6bff)"><polyline class="pf-a" points="70,250 92,226 84,214 116,196 108,182 142,160" fill="none" stroke="#f0f9ff" stroke-width="2.2" stroke-dasharray="260" stroke-dashoffset="260" style="opacity: 0; animation: pf-draw 3.8s linear -0.4s infinite"/><polyline class="pf-a" points="226,262 204,240 214,226 184,206 194,190 166,172" fill="none" stroke="#f0f9ff" stroke-width="2.2" stroke-dasharray="260" stroke-dashoffset="260" style="opacity: 0; animation: pf-draw 3.8s linear -2.3s infinite"/><polyline class="pf-a" points="98,276 122,266 128,274 158,262 166,272 198,260" fill="none" stroke="#ffd84a" stroke-width="1.8" stroke-dasharray="260" stroke-dashoffset="260" style="opacity: 0; animation: pf-draw 3.8s linear -1.4s infinite"/></svg><div class="pf-a" style="position: absolute; left: calc(84 * var(--u)); top: calc(262 * var(--u)); width: calc(5 * var(--u)); height: calc(5 * var(--u)); background: #ffd84a; box-shadow: 0 0 calc(7 * var(--u)) calc(1 * var(--u)) #ffb400; opacity: 0; animation: pf-ember 3.1s linear 0s infinite"></div><div class="pf-a" style="position: absolute; left: calc(206 * var(--u)); top: calc(268 * var(--u)); width: calc(4 * var(--u)); height: calc(4 * var(--u)); background: #ffd84a; box-shadow: 0 0 calc(7 * var(--u)) calc(1 * var(--u)) #ffb400; opacity: 0; animation: pf-ember 3.6s linear -1.7s infinite"></div><div class="pf-a" style="position: absolute; left: calc(128 * var(--u)); top: calc(276 * var(--u)); width: calc(3 * var(--u)); height: calc(3 * var(--u)); background: #fff; box-shadow: 0 0 calc(7 * var(--u)) calc(1 * var(--u)) #4fb4ff; opacity: 0; animation: pf-ember 2.7s linear -0.8s infinite"></div><div class="pf-a" style="position: absolute; left: calc(176 * var(--u)); top: calc(270 * var(--u)); width: calc(5 * var(--u)); height: calc(5 * var(--u)); background: #9fd4ff; box-shadow: 0 0 calc(7 * var(--u)) calc(1 * var(--u)) #4fb4ff; opacity: 0; animation: pf-ember 3.3s linear -2.2s infinite"></div><div class="pf-a" style="position: absolute; left: calc(108 * var(--u)); top: calc(250 * var(--u)); width: calc(3 * var(--u)); height: calc(3 * var(--u)); background: #ffd84a; box-shadow: 0 0 calc(7 * var(--u)) calc(1 * var(--u)) #ffb400; opacity: 0; animation: pf-ember 2.9s linear -2.7s infinite"></div><div style="position: absolute; left: 50%; top: calc(274 * var(--u)); width: calc(170 * var(--u)); height: calc(12 * var(--u)); margin-left: calc(-85 * var(--u)); border-radius: 50%; background: radial-gradient(rgba(124,200,255,.75), rgba(124,200,255,0) 70%)"></div><div style="position: absolute; left: calc(14 * var(--u)); right: calc(14 * var(--u)); top: calc(294 * var(--u)); display: flex; flex-direction: column; align-items: center; gap: calc(6 * var(--u))"><div style="font-size: calc(7 * var(--u)); color: #d6e8ff; letter-spacing: calc(2 * var(--u)); text-align: center">${esc(F.first || '')}</div><div style="font-family: Anton, sans-serif; font-size: calc(${parseFloat(F.ns) || 34} * var(--u)); line-height: 1; letter-spacing: calc(2 * var(--u)); color: #fff; text-shadow: calc(3 * var(--u)) calc(3 * var(--u)) 0 #1846c9, 0 0 calc(14 * var(--u)) rgba(79,180,255,.85); white-space: nowrap">${esc(F.last || c.name.toUpperCase())}</div><div style="font-size: calc(7 * var(--u)); color: #7cc8ff; letter-spacing: calc(1 * var(--u)); text-align: center">${esc(F.club || String(c.club || '').toUpperCase())}</div><div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(5 * var(--u)); width: calc(228 * var(--u)); margin-top: calc(2 * var(--u))"><div style="border: calc(2 * var(--u)) solid #4fb4ff; background: rgba(79,180,255,.12); padding: calc(5 * var(--u)) 0; text-align: center; font-size: calc(7 * var(--u)); color: #fff">SM ${F.sm || 3}★</div><div style="border: calc(2 * var(--u)) solid #4fb4ff; background: rgba(79,180,255,.12); padding: calc(5 * var(--u)) 0; text-align: center; font-size: calc(7 * var(--u)); color: #fff">WF ${F.wf || 3}★</div><div style="border: calc(2 * var(--u)) solid #4fb4ff; background: rgba(79,180,255,.12); padding: calc(5 * var(--u)) 0; text-align: center; font-size: calc(7 * var(--u)); color: #fff">${esc(F.wrs || 'M/M')}</div></div><div style="font-size: calc(6 * var(--u)); color: #ffd84a; letter-spacing: calc(1 * var(--u)); margin-top: calc(3 * var(--u)); background: rgba(2,10,38,.8); padding: calc(3 * var(--u)) calc(6 * var(--u))">PLAYERS OF THE YEAR</div></div><div style="position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(0,0,0,.07) 0 calc(1 * var(--u)), transparent calc(1 * var(--u)) calc(3 * var(--u))); pointer-events: none"></div><div class="pf-a" style="position: absolute; left: 0; right: 0; top: 0; height: calc(34 * var(--u)); background: linear-gradient(rgba(124,200,255,0), rgba(124,200,255,.14), rgba(124,200,255,0)); animation: pf-scan 3.2s linear infinite; animation-delay: ${d2}; pointer-events: none"></div><div class="pf-a" style="position: absolute; top: 0; bottom: 0; left: 0; width: calc(60 * var(--u)); background: linear-gradient(90deg, rgba(255,255,255,0), rgba(214,240,255,.2), rgba(255,255,255,0)); animation: pf-shine 5s ease-in-out infinite; animation-delay: ${d1}; pointer-events: none"></div></div></div></div>${o.offpos ? '<div class="offpos">OUT OF POS</div>' : ''}${chem}</div>${C3D_LAYERS}${o.mini ? '' : PFTY_VFX}</div>`;
  }
  const C3D_LAYERS = '<i class="c3l"></i>'.repeat(8) + '<b class="c3d-back"></b>', C3D_GHOST = '<b class="c3d-ghost"></b>';
  const PFTY_VFX = '<b class="pfv pfv-aura"></b><b class="pfv pfv-ring"></b><b class="pfv pfv-bolt l"></b><b class="pfv pfv-bolt r"></b><b class="pfv pfv-sp s1"></b><b class="pfv pfv-sp s2"></b><b class="pfv pfv-sp s3"></b><b class="pfv pfv-sp s4"></b>';   // v409: Players of the Year VFX outside the card (css/pfty.css)   // v258: Team of the Year / Season cards also carry a faint second slab behind the front one

  /** Poster backdrop: a strong colour opposite the shirt on the colour wheel, so the pixel figure pops (like the reference art). */
  const bgCache = {};
  function posterBg(kit) {
    const k = kit.join();
    if (bgCache[k]) return bgCache[k];
    const hsl = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      if (!d) return [0, 0, l];
      const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return [(h * 60 + 360) % 360, s, l]; };
    const [h0, s0] = hsl(kit[0]), [h1, s1] = hsl(kit[1]);
    let hue;
    if (s0 > 0.25) hue = (h0 + 180) % 360;          // coloured shirt: complementary colour
    else if (s1 > 0.25) hue = h1;                    // white/black shirt: the club's second colour
    else hue = 355;                                  // plain kit: classic red poster
    return (bgCache[k] = `hsl(${Math.round(hue)},58%,34%)`);
  }

  function itemTag(itemId) {
    const it = D().items[itemId];
    if (State.isInSquad(itemId)) return 'XI';
    if (D().evos.active[itemId]) return 'EVO';
    if (it && it.untradeable) return 'UT';
    return '';
  }

  function miniOvr(c) { return `<span class="mini-ovr ${frameOf(c) === 'promo' || c.promo ? 'promo' : frameOf(c)}">${c.rating}</span>`; }

  /* =============================== modal ================================= */
  function modal(html, cls) {
    $('#modal-root').innerHTML = `<div class="overlay" data-act="overlay-bg"><div class="modal px ${cls || ''}">
      <button class="btn sm r close" data-act="close">X</button>${bigTxt(html)}</div></div>`;
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }
  /** v202: an in-game yes/no box. The browser's confirm() is silently blocked inside the Claude artifact (it always answered "no"). */
  function askYes(text, yes, danger) {
    return new Promise(res => {
      modal(`<h3>Are you sure?</h3><p style="font-size:9px;line-height:1.9">${esc(text)}</p><div class="row mt"><button class="btn ${danger ? 'r' : 'y'}" id="ask-yes">${esc(yes || 'Yes')}</button><button class="btn" id="ask-no">Cancel</button></div>`);
      const done = v => { closeModal(); res(v); };
      $('#ask-yes').addEventListener('click', e => { e.stopPropagation(); done(true); });
      $('#ask-no').addEventListener('click', e => { e.stopPropagation(); done(false); });
    });
  }

  /* =============================== app ================================== */
  const App = {
    view: 'home',
    marketTab: 'search', filters: {}, results: [],
    sbc: null,           // { id, slots[11] }
    clubFilter: { pos: '', rarity: '', sort: 'rating', q: '' },
    difficulty: 'pro', halfSeconds: 90, style: 'balanced', oppStyle: 'auto',
    match: null, pitch: 'huge', online: null,
  };
  window.App = App; RUT.toast = toast; // handy for debugging / tests

  /* ------------------------------ settings ------------------------------ */
  // every game option in one place; saved in this browser and applied at start-up
  const SETKEY = 'rut_settings';
  const SET = Object.assign({ net: 'online', lang: 'en', assist: 'semi', surface: 'dry', ballModel: 'match', gfx: null, camera: null, touch: 'auto' }, (function () { try { return JSON.parse(localStorage.getItem(SETKEY) || '{}') || {}; } catch (e) { return {}; } })());
  const saveSet = () => { try { localStorage.setItem(SETKEY, JSON.stringify(Object.assign({}, SET, { difficulty: App.difficulty, halfSeconds: App.halfSeconds, style: App.style, oppStyle: App.oppStyle, knockout: !!App.knockout, pitch: App.pitch }))); } catch (e) { /* storage blocked */ } };
  (function loadApp() { let o = {}; try { o = JSON.parse(localStorage.getItem(SETKEY) || '{}') || {}; } catch (e) { /* ignore */ }
    ['difficulty', 'halfSeconds', 'style', 'oppStyle', 'knockout', 'pitch'].forEach(k => { if (o[k] != null) App[k] = o[k]; }); if (/^(wide|close)$/.test(SET.camera)) SET.camera = 'tv'; if (/^(wide|close)$/.test(App.camMode)) App.camMode = 'tv'; if (SET.camera) App.camMode = SET.camera; })();
  /** On-screen touch controls: always, never, or (auto) when the main pointer is a finger. */
  const touchOn = () => SET.touch === 'on' || (SET.touch !== 'off' && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600));      // v431: a phone always gets the buttons
  const physCfg = () => ({ surface: SET.surface, ballModel: SET.ballModel, assist: SET.assist });

  function setView(v) { App.view = v; render(); window.scrollTo(0, 0); }
  matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)').addEventListener('change', () => {
    if (State.data && !App.match && !document.querySelector('#modal-root .modal')) render();
  });


  let shownCoins = null;
  function animateCoins() {
    const target = D().coins, el = $('#hdr-coins');
    if (shownCoins == null) { shownCoins = target; el.textContent = fmt(target); return; }
    const from = shownCoins, t0 = performance.now();
    if (from === target) return;
    el.classList.add(target > from ? 'up' : 'down');
    const step = now => { const k = Math.min(1, (now - t0) / 600); el.textContent = fmt(from + (target - from) * k); if (k < 1) requestAnimationFrame(step); else { shownCoins = target; el.classList.remove('up', 'down'); } };
    requestAnimationFrame(step);
  }
  /** v491 (JODIO): REBIRTH: the card with the two trophies and the button, on the Champions League page and in the Trophy Room. */
  function rbCard() {
    const q = State.rebirthInfo(), pct = Math.round(State.RB_STEP * 100), cups = Array.from({ length: q.need }, (_, i) => `<i class="${i < q.titles ? 'on' : ''}">&#127942;</i>`).join('');
    return `<div class="px rb-card ${q.ok ? 'go' : ''}"><div class="row between"><h3>Rebirth${q.n ? ' ' + q.n : ''}</h3>${q.n ? `<b class="gold">+${q.n * pct}%</b>` : ''}</div>
      <div class="rb-cups">${cups}<span>${q.max ? 'Highest rebirth reached' : q.titles + ' of ' + q.need + ' Champions League win' + (q.need > 1 ? 's' : '')}</span></div>
      <p class="dim" style="font-size:12px">${q.max ? 'You have done all ' + q.n + ' rebirths.' : `Win the Champions League${q.need > 1 ? ' ' + q.need + ' times' : ''}, then start again from zero. The other money boosts (3x coins, weekend and the rest) go off, only the rebirth boost stays. Coins, Evolutions, club XP and Squad Battles points come in <b class="good">${pct}% faster</b>${q.n ? ' on top of the ' + q.n * pct + '% you have now' : ''}, for good.`}${q.n ? ` Paid by your bonus so far: ${fmt((D().rb || {}).x || 0)} coins.` : ''}</p>
      ${q.ok ? '<button class="btn y" data-act="rebirth">Rebirth now</button>' : ''}${(z => z ? `<div class="rb-mis"><div class="row between"><b>${z.boss ? 'Next match: BOSS, 2 stars' : 'Next mission'}</b><span class="gold">${'&#9733;'.repeat(z.s % 5)}${'&#9734;'.repeat(5 - z.s % 5)}</span></div><p>${esc(z.mission.t)}</p><p class="dim">5 stars win a ${esc(z.pack.name)}. ${z.boss ? '' : `Boss match in ${RB_BOSS - 1 - z.m % RB_BOSS} match${RB_BOSS - 1 - z.m % RB_BOSS === 1 ? '' : 'es'}. `}Wins in a row: ${z.w} (every 3rd gives a star). Opponents are 50% harder after a rebirth.</p></div>` : '')(rbState())}</div>`;
  }
  /* v494 (JODIO: "make the game 50% harder and fun for players after rebirth"). Harder: every computer opponent is quicker, sharper and better drilled (lvl, sharp, kx; measured with tools/playtest/rebirth.js). Fun: a mission in every match, stars, a boss every fifth match, and a pack every 5 stars. */
  const rbCount = f => (r, m) => { const v = f(m, r); return v[0] >= v[1]; }, RB_M = [
    { id: 'w2', t: 'Win by 2 goals or more', ok: r => r.score[0] - r.score[1] >= 2 },
    { id: 'cs', t: 'Win without conceding', ok: r => r.score[0] > r.score[1] && !r.score[1] },
    { id: 'g3', t: 'Score 3 goals', n: m => [m.score[0], 3] },
    { id: 'hd', t: 'Score with a header', n: m => [(m.hdrGoals || [0])[0], 1] },
    { id: 'lk', t: 'Finish a connection (1, 2, 3 taps)', n: m => [(m.lkOk || [0])[0], 1], can: () => RUT.Links.club.active(State.squadCards().filter(c => c && c.position !== 'GK')).length > 0 },
    { id: 'gp', t: 'Turn your game plan ON twice', n: m => [(m.tcN || [0])[0], 2] },
    { id: 'st', t: 'Hit the target 4 times', n: m => [m.stats.onTarget[0], 4] },
    { id: 'cb', t: 'Come from behind and win', ok: (r, m) => !!m._rbBehind && r.score[0] > r.score[1] },
    { id: 'sc', t: 'Get 2 different goalscorers', ok: r => (r.players || []).filter(x => x.t === 0 && x.goal > 0).length >= 2 },
    { id: 'df', t: 'Score with a defender or midfielder', ok: r => (r.players || []).some(x => x.t === 0 && x.goal > 0 && /^([LR]?W?B|CB|CDM|CM|CAM|[LR]M)$/.test(x.pos)) },
    { id: 'cl', t: 'Win with 1 foul or less', ok: r => r.score[0] > r.score[1] && r.stats.fouls[0] <= 1 },
    { id: 'ps', t: 'Win with 55% of the ball', ok: r => r.score[0] > r.score[1] && r.stats.possession[0] >= 55 },
  ], RB_PACKS = ['elite', 'promo', 'elite', 'icong'], RB_BOSS = 5;
  const rbNext = () => { const b = D().rb; let L = RB_M.filter(x => x.id !== b.mi && (!x.can || x.can())); b.mi = L[Math.floor(Math.random() * L.length)].id; };
  const rbState = () => { const b = D().rb; if (!b || !State.rebirths()) return null; b.m = b.m | 0; b.s = b.s | 0; b.w = b.w | 0; if (!RB_M.some(x => x.id === b.mi)) rbNext(); return Object.assign({ boss: b.m % RB_BOSS === RB_BOSS - 1, mission: RB_M.find(x => x.id === b.mi), pack: RUT.Packs.PACKS[RB_PACKS[Math.floor(b.s / 5) % RB_PACKS.length]] }, b); };
  /** The opponent of a reborn club. */
  const rbAway = (t, boss) => Object.assign({}, t, { rb: 1, lvl: Math.min(10, (t.lvl || 0) + (t.ucl ? RBH.ul : RBH.l) + (boss ? 1 : 0)), sharp: Math.max(1, t.sharp || 1) * (t.ucl ? RBH.uk : RBH.k), kx: Math.max(t.kx || 0, t.ucl ? RBH.ux : 0) || undefined }, boss ? { kit: ['#15151c', '#ffcf4a'] } : {}), RBH = { l: 2, k: 1.25, ul: 3, uk: 1.4, ux: 0 };
  /** The mission on the screen while you play. */
  function rbChip(m, wrap, q) {
    const e = document.createElement('div'); e.className = 'rb-chip' + (q.boss ? ' boss' : ''); e.innerHTML = `<b>${q.boss ? 'BOSS MATCH · 2 STARS' : 'MISSION · 1 STAR'}</b><span>${esc(q.mission.t)}</span><i></i>`; wrap.append(e); const i = e.querySelector('i'); setTimeout(() => e.classList.add('sm'), 9000);
    const iv = setInterval(() => { if (!wrap.isConnected) { clearInterval(iv); return; } if (m.score[0] < m.score[1]) m._rbBehind = 1; if (q.mission.n) { const v = q.mission.n(m); i.textContent = Math.min(v[0], v[1]) + '/' + v[1]; e.classList.toggle('ok', v[0] >= v[1]); } }, 400);
  }
  function rbEnd(res, m, q) {
    const b = D().rb, ok = q.mission.n ? rbCount(q.mission.n)(res, m) : !!q.mission.ok(res, m), win = res.won; b.m++; b.w = win ? b.w + 1 : 0; const fire = win && b.w % 3 === 0 ? 1 : 0, got = (ok ? (q.boss ? 2 : 1) : 0) + fire, s0 = b.s; b.s += got; const packs = [];
    for (let k = Math.floor(s0 / 5); k < Math.floor(b.s / 5); k++) { const id = RB_PACKS[k % RB_PACKS.length]; D().packsOwned[id] = (D().packsOwned[id] || 0) + 1; packs.push(RUT.Packs.PACKS[id].name); }
    rbNext(); State.save();
    App.rbNote = `<div class="rb-res ${ok ? 'ok' : ''}"><b>${ok ? 'Mission complete' : 'Mission failed'}</b><span>${esc(q.mission.t)}</span><em>${'&#9733;'.repeat(got) || '&#9734;'}</em>${fire ? `<p>${b.w} wins in a row: 1 extra star</p>` : ''}${packs.length ? `<p class="gold">You won: ${packs.map(esc).join(', ')}. It waits in the Store.</p>` : `<p class="dim">${5 - b.s % 5} more star${5 - b.s % 5 === 1 ? '' : 's'} for a ${esc(rbState().pack.name)}</p>`}</div>`;
    if (packs.length) setTimeout(() => toast('Reborn stars: ' + packs.join(', ') + ' won!', 'good'), 1500);
  }
  function rbShow(n) {
    const e = document.createElement('div'); e.className = 'rb-fx'; e.innerHTML = `<div class="rb-rays"></div><i></i><i></i><i></i>${Array.from({ length: 26 }, (_, i) => `<u style="--a:${i * 137.5 % 360}deg;--d:${(i % 9) * 0.07}s;--r:${34 + (i * 7) % 30}vmin"></u>`).join('')}<div class="rb-t"><small>REBIRTH</small><b>${n}</b><span>EVERYTHING ${Math.round(n * State.RB_STEP * 100)}% FASTER</span></div>`;
    document.body.append(e); let off = 0; const end = () => { if (off) return; off = 1; e.classList.add('out'); setTimeout(() => e.remove(), 500); }; e.addEventListener('click', end); setTimeout(end, 4600);
  }
  let rbSum = 0, rbTm = 0; State.onBonus = x => { rbSum += x; clearTimeout(rbTm); rbTm = setTimeout(() => { toast('Rebirth bonus: +' + fmt(rbSum) + ' coins', 'good'); rbSum = 0; try { updateHeader(); } catch (e) { /* in a match */ } }, 900); };
  function updateHeader() {
    animateCoins();
    if (RUT.Tokens) RUT.Tokens.paintHeader();
    { const h = $('#hdr-coins'), n = State.rebirths(); let b = $('#hdr-rb'); if (n && h && !b) { b = document.createElement('b'); b.id = 'hdr-rb'; h.parentNode.append(b); } if (b) { b.textContent = n ? 'R' + n : ''; b.title = 'Rebirth ' + n + ': +' + n * 20 + '%'; b.hidden = !n; } }
    $('#hdr-club').textContent = D().clubName;
    const names = { tokens: 'Token Shop', home: 'Home', trophies: 'Trophy Room', clubhub: 'Club', playhub: 'Play', leaguehub: 'League', markethub: 'Market', sbchub: 'SBCs', friends: 'Friends', trade: 'Trade Room', moments: 'Moments', cup: 'Knockout Cup', fsevo: 'Future Star Evolutions', kits: 'Kit & Stadium', fsprog: 'Future Star Progress', fsgal: 'Future Stars', campaign: 'Campaign', scout: 'Daily Scout', compare: 'Compare Players', battles: 'Squad Battles', penalties: 'Penalty Shootout', freekicks: 'Free-Kick Shootout', updates: 'Update Log', club: 'Club', squad: 'Squad & Chemistry', play: 'Kick Off', casual: 'Casual Match', online: 'Online Match', rules: 'Match Rules', playstyles: 'PlayStyles Guide', gametraits: 'Gametraits Guide', market: 'Transfer Market', bdorgal: 'Ballon d\'Or', sbc: 'Squad Building Challenges', 'sbc-build': 'SBC Builder', evo: 'Evolutions', store: 'Store', promoshop: 'Promo Shop', coach: 'Coach', pstats: 'Player Stats', unassigned: 'Unassigned', settings: 'Settings', tactics: 'Tactics', staff: 'Staff & Training', league: 'League', top5: 'Top 5 Leagues', quests: 'Quests' };
    RUT.Arcade.header(App.view, names);   // v400: the Arcade menu keeps the header, the trail and the phone bar in step (js/arcade.js)
  }

  /* v214 (JODIO: FC 27 UT menu look, same colours): the menus use a clean sans font, so the tiny pixel-font sizes (7-9px) are scaled up,
     both in the stylesheet (once) and in the inline styles of each page. Cards keep their own fonts and sizes. */
  const bigPx = n => +n < 12 ? Math.round(n * 1.45 * 10) / 10 : +n;
  const bigTxt = h => h.replace(/font-size:\s*(\d+(?:\.\d+)?)px/g, (m, n) => 'font-size:' + bigPx(n) + 'px');
  let typeDone = false;
  function fc27Type() {
    if (typeDone) return; typeDone = true;
    const skip = /card|c3d|\.c-|pk|mb-|hud|fcr-|pxc|\.ps\b|match|canvas|intro|fc27|mnav|logo|ax-/i;
    for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; }
      const walk = list => { for (const r of list) { if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; } if (!r.style || !r.selectorText || skip.test(r.selectorText)) continue;
        const f = r.style.fontSize, m = /^(\d+(?:\.\d+)?)px$/.exec(f || ''); if (m) r.style.fontSize = bigPx(m[1]) + 'px'; } };
      walk(rs); }
  }
  function render() {
    fc27Type();
    updateHeader();
    if (!App._dailyShown && RUT.Progress && State.data && !$('#auth-root')) { App._dailyShown = true; const r = RUT.Progress.daily(); if (r) setTimeout(() => { modal(`<h3>Daily login: day ${r.n}</h3><p style="font-size:13px;line-height:1.7">+${fmt(r.coins)} coins${r.pack ? ' and a ' + (r.pack === 'prime' ? 'Prime' : 'Gold') + ' pack' : ''}. Keep your streak going: come back tomorrow for more.</p><div class="row mt"><button class="btn y" data-act="close">Nice</button><button class="btn" data-act="nav" data-v="trophies">Trophy room</button></div>`); updateHeader(); }, 900); }   // v344: login streak
    const fn = VIEWS[App.view] || VIEWS.home;
    const v = $('#view'); v.innerHTML = bigTxt(fn());
    v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); // page transition
    animateCoins(); fitPitches();
    if (App.view === 'market' && App.marketTab === 'search') bindMarketForm();
    if (App.view === 'kits') bindKits();
    if (App.view === 'club') bindClubFilters();
    if (App.view === 'play') bindPlay();
    if (App.view === 'coach') bindCoach();
    if (App.view === 'promoshop') shopBind();
    if (App.view === 'tokens') RUT.Tokens.bind();
    if (App.view === 'settings') bindSettings();
    if (App.view === 'casual') bindCasual();
    if (App.view === 'squad') { const f = $('#sq-form'); if (f) f.addEventListener('change', () => { State.setFormation(f.value); toast('Formation: ' + State.FORMS[f.value].name, 'good'); render(); }); }
    if (App.view === 'tactics') {
      [['#lab-opp', 'opp'], ['#lab-sty', 'style'], ['#lab-n', 'n'], ['#lab-half', 'half']].forEach(([id, k]) => { const e = $(id); if (e) e.addEventListener('change', () => { LAB[k] = (k === 'n' || k === 'half') ? +e.value : e.value; }); });
      drawTBoard(); pbBind(); ordersBind(); fcBind();
      const upd = () => { const g = id => { const v = ($(id) || {}).value; return v === '' || v == null ? null : +v; }; D().setPieces = { ck: g('#sp-ck'), fk: g('#sp-fk'), cstyle: ($('#sp-cs') || {}).value || '' }; State.save(); toast('Set pieces saved.'); };
      ['#sp-ck', '#sp-fk', '#sp-cs'].forEach(id => { const e = $(id); if (e) e.addEventListener('change', upd); });
    }
    State.save();
    siteLinks(true);
    RUT.Arcade.after();   // v400: autoplay and highlights of the Arcade menu
    if (RUT.Hourly) RUT.Hourly.place(App.view);   // v417: the hourly pack bar on Home and in the Store (js/hourly.js)
    if (RUT.ArcadeScreens) RUT.ArcadeScreens.dress(App.view);   // v401: the Arcade banner and skin on every screen that opens from a menu button (js/arcade-screens.js)
  }

  /* ================================ VIEWS ================================ */
  const VIEWS = {};

  /* ------------------------------ HOME ---------------------------------- */
  /* v210 (JODIO): "play this club on another site" with the club carried over. A website opens already logged in (#rut= link); the Claude page
     cannot read a link, so the code is copied as well and one paste on its login screen ("Paste my club") brings the club in. */
  const SITES = [
    { k: 'vercel', name: 'Vercel', url: 'https://fc-retro-27.vercel.app/', here: () => /vercel\.app$/.test(location.hostname) },     // v237 (JODIO): Vercel replaces Netlify as the transfer site
    { k: 'wix', name: 'Wix', url: 'https://headless-eeuplubgmqh-yimtchijoel-140b.wix-site-host.com/', here: () => /wix-site-host\.com$/.test(location.hostname) },     // v238 (JODIO): Wix site (loads the game from jsDelivr)
    { k: 'claude', name: 'Claude artifact', url: 'https://claude.ai/artifact/LK8vknaqmxJ72nuxVibgsN', clip: 1, here: () => /claude|anthropic/.test(location.hostname) },   // v248 (JODIO): the club is copied, then Paste my club on the artifact's login screen
  ];
  /* v222 (JODIO): the transfer button is a plain link that already carries the club (#rut=...), so the browser opens it like any link:
     no pop-up blocker, no "allow pop-ups" message. The code is refreshed after each render, every 10 s and when the pointer reaches the button. */
  let siteCodeAt = 0;
  async function siteLinks(force) {
    const as = document.querySelectorAll('a.site-go'); if (!as.length || !RUT.Auth.user) return;
    if (!force && Date.now() - siteCodeAt < 3000 && as[0].dataset.ready) return;
    try { State.save(); const code = encodeURIComponent(await RUT.Auth.exportCode('')); siteCodeAt = Date.now();
      document.querySelectorAll('a.site-go').forEach(a => { const x = SITES.find(q => q.k === a.dataset.k); if (x && x.url) { a.href = x.clip ? x.url : x.url + '#rut=' + code; if (x.clip) a.dataset.code = decodeURIComponent(code); a.dataset.ready = '1'; } });
    } catch (e) { /* the link still opens the site, the club can be moved with the transfer code */ }
  }
  setInterval(() => siteLinks(true), 10000);
  /* v254 (JODIO: the data from Wix / Vercel did not reach the artifact): the code is built INSIDE the click and handed to the clipboard as a promise, so it is always fresh and the browser keeps the click's permission; the message says "copied" only when it really was. */
  document.addEventListener('click', e => { const rb = e.target.closest && e.target.closest('[data-rush]'); if (rb && !rb.disabled) { App.rushOnce = true; setTimeout(() => { App.rushOnce = false; }, 2500); } }, true);   // v323: a Rush button flags the next match as Rush 5v5
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a.site-go[data-k="claude"]'); if (!a || !RUT.Auth.user) return;
    const build = async () => { State.save(true); return RUT.Auth.exportCode(''); };
    const done = ok => toast(ok ? 'Club copied. On the Claude page just press Ctrl+V (or Paste my club code): your club comes in by itself.' : 'Could not copy automatically: use Settings > Account > Copy my club code and paste it on the Claude page.', ok ? 'good' : 'bad');
    try {
      if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'text/plain': build().then(c => new Blob([c], { type: 'text/plain' })) })]).then(() => done(true), () => { build().then(c => navigator.clipboard.writeText(c)).then(() => done(true), () => done(false)); });
      else build().then(c => navigator.clipboard.writeText(c)).then(() => done(true), () => done(false));
    } catch (er) { done(false); } }, true);
  /* v424: one way in for a pasted code while a club is already open (Settings, or a paste anywhere). */
  async function bringClub(t) { if (App.match) return toast('Finish the match first.', 'bad'); toast('Bringing your club in...', 'good');
    try { State.save(true); const sv = State.save, a = await RUT.Auth.importAny(t, true); State.save = () => {}; try { RUT.Auth.start(a, true); } catch (e) { State.save = sv; throw e; } State.save = () => {}; toast(a.name + ' is ready.', 'good'); setTimeout(() => location.reload(), 600); } catch (ex) { toast(ex.message, 'bad'); } }
  /* v254: pasting a club code ANYWHERE in the game (not in a text box) brings that club in, even when you are already logged in: the pasted club replaces the same-named club here and the game reloads into it. */
  document.addEventListener('paste', e => { const t0 = e.target; if (t0 && /^(INPUT|TEXTAREA|SELECT)$/.test(t0.tagName)) return; if (!RUT.Auth.user || App.match) return;
    const t = (e.clipboardData || { getData: () => '' }).getData('text') || ''; if (!/RUT1/i.test(t)) return; e.preventDefault();
bringClub(t); }, true);
  document.addEventListener('pointerover', e => { if (e.target.closest && e.target.closest('a.site-go')) siteLinks(); }, true);
  const sitesHTML = () => !SITES.some(x => !x.here()) ? '' : `<div class="px mt"><b>Play this club on another site</b><p class="dim" style="font-size:7px;line-height:1.9">Your players, coins and progress go with you. Websites open already logged in; on Claude press <b>Paste my club code</b>.</p><div class="row">${SITES.filter(x => !x.here()).map(x => x.url ? `<a class="btn y site-go" data-k="${x.k}" href="${x.url}" target="_blank" rel="noopener">Go to ${esc(x.name)}</a>` : `<button class="btn" disabled>${esc(x.name)}: coming soon</button>`).join('')}</div></div>`;
  VIEWS.home = function () {
    const st = D(), cards = State.squadCards();
    const rating = SBC.squadRating(cards.map(c => (c ? c.rating : 0))), chem = SBC.chemistry(cards).total;
    const packs = Object.entries(st.packsOwned).filter(([, n]) => n > 0);
    const s = st.stats;
    if (matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)').matches) {
      const futureStars = (DB.FSTAR_IDS || []).map(id => DB.all.find(card => card.promo === 'fstar' && card.baseId === id)).filter(Boolean).sort((a, b) => b.rating - a.rating).slice(0, 10);
      const showcase = futureStars.map(card => cardHTML(card, { mini: true, attrs: `data-act="price" data-card="${card.id}"` })).join('');
      const link = (view, title, subtitle) => `<button data-act="nav" data-v="${view}"><b>${title}</b><small>${subtitle}</small><span aria-hidden="true">↗</span></button>`;
      return `<section class="fc-home"><header><small>YOUR CLUB</small><h1>${esc(st.clubName)}</h1></header>
        <div class="fc-home-stats" aria-label="Club summary"><div><small>Rating</small><b>${rating}</b></div><div><small>Chemistry</small><b>${chem}/24</b></div><div><small>Record</small><b>${s.wins}W · ${s.draws}D · ${s.losses}L</b></div></div>
        <section class="fc-home-stars" aria-label="Future Stars"><h2>Future Stars</h2><div class="fc-home-starstrip">${showcase || '<p>Future Stars cards are coming soon.</p>'}</div></section>
        <div class="fc-home-actions">${link('playhub', 'Play', 'Choose your match')}${link('clubhub', 'Club', 'Squad & development')}</div>
        <p class="fc-home-status">${st.unassigned.length ? st.unassigned.length + ' items waiting in Club → Unassigned' : 'Your club is ready. Pick a mode and play.'}</p></section>`;
    }
    const stars = DB.players.filter(c => DB.signatureFor(c));
    const feat = stars[Math.floor(Date.now() / 8000) % stars.length];
    if (RUT.Menu2 && RUT.Menu2.on()) {   // v284: the new FC 26/27 style menu (set by js/menu2.js)
      const xiC = cards, spot = (c, i) => c ? `<div class="m2-pl" style="left:${[50,12,30,70,88,22,50,78,15,50,85][i] || 50}%;top:${[8,28,28,28,28,50,50,50,74,78,74][i] || 50}%"><b>${c.rating}</b><small>${esc((c.name || '').split(' ').slice(-1)[0])}</small></div>` : '';
      let fig = ''; try { fig = RUT.PixelArt.cardFigure(feat, 'up'); } catch (e) { /* optional */ }
      let bdFeat = '', bdTop = '', fsOn = RUT.EVENT === 'fstar' && (DB.FSTAR_IDS || []).length > 0; try { const bd = fsOn ? DB.FSTAR_IDS.map(id => DB.all.find(c => c.promo === 'fstar' && c.baseId === id)).filter(Boolean).sort((a, b) => b.rating - a.rating).slice(0, 10) : []; if (bd.length) { const f = bd[Math.floor(Date.now() / 9000) % bd.length]; bdFeat = cardHTML(f, { attrs: `data-act="price" data-card="${f.id}"` }); bdTop = bd.map(c => cardHTML(c, { mini: true, attrs: `data-act="price" data-card="${c.id}"` })).join(''); } } catch (e) { /* optional */ }
      return RUT.Menu2.home({ st, rating, chem, figure: fig, feat: bdFeat, top10: bdTop, fs: fsOn, sbc: 5, packs: packs.reduce((a, [, k]) => a + k, 0), club: st.clubName, pos: 'Starting XI', rec: s.wins + 'W ' + s.draws + 'D ' + s.losses + 'L', goals: s.goalsFor + ':' + s.goalsAgainst, wins: s.wins, coins: (st.coins || 0).toLocaleString(), xi: xiC.map(spot).join(''), bench: st.unassigned.slice(0, 7).map(id => { const c = State.card(id); return c ? `<span class="m2-bn"><b>${c.rating}</b>${esc(c.name.split(' ').slice(-1)[0])}</span>` : ''; }).join('') });
    }
    return `<section class="hero">
      <div class="hero-txt"><div class="eyebrow">FC 27 · ULTIMATE TEAM</div><h1 class="hero-h">Build your club.<br>Play it in 1999.</h1>
        <p class="dim">Open packs, trade on a live market, complete SBCs and take your XI onto a pixel pitch where every rule counts.</p>
        <div class="row"><button class="btn y" data-act="nav" data-v="play">▶ Kick Off</button><button class="btn c" data-act="nav" data-v="store">Open Packs</button><button class="btn" data-act="nav" data-v="rules">Match Rules</button></div></div>
      <div class="hero-card">${cardHTML(feat, { attrs: `data-act="price" data-card="${feat.id}"` })}<div class="dim" style="font-size:7px;text-align:center">Signature star: ${esc(DB.signatureFor(feat).celebration)}</div></div>
    </section>
    ${mbBanner()}${digestBanner()}${SITES.some(x => !x.here()) ? `<div class="row mb" style="font-size:8px"><span class="dim">Play this club on another site:</span>${SITES.filter(x => !x.here()).map(x => x.url ? `<a class="btn sm site-go" data-k="${x.k}" href="${x.url}" target="_blank" rel="noopener">${esc(x.name)}</a>` : `<button class="btn sm" disabled>${esc(x.name)} (soon)</button>`).join('')}</div>` : ''}
    <div class="grid cols-3">
      <div class="px"><h2>${esc(st.clubName)}</h2>
        <div class="row between"><span class="dim">Squad Rating</span><span class="gold" style="font-size:18px">${rating}</span></div>
        <div class="row between"><span class="dim">Chemistry</span><span class="good" style="font-size:18px">${chem}/24</span></div>
        <div class="row between"><span class="dim">Record</span><span>${s.wins}W ${s.draws}D ${s.losses}L</span></div>
        <div class="row between"><span class="dim">Goals</span><span>${s.goalsFor} : ${s.goalsAgainst}</span></div>
        <div class="row mt"><button class="btn y" data-act="nav" data-v="play">▶ Play Match</button><button class="btn" data-act="nav" data-v="squad">Squad</button></div>
      </div>
      <div class="px"><h2>Unassigned</h2>
        <p class="dim">${st.unassigned.length ? st.unassigned.length + ' new item(s) waiting to be stored.' : 'Nothing waiting. Open a pack!'}</p>
        <div class="row">${st.unassigned.slice(0, 4).map(id => cardHTML(State.card(id), { mini: true, attrs: `data-act="player" data-item="${id}"` })).join('')}</div>
        <div class="row mt"><button class="btn c" data-act="nav" data-v="unassigned" ${st.unassigned.length ? '' : 'disabled'}>View Unassigned</button></div>
      </div>
      <div class="px"><h2>My Packs</h2>
        ${packs.length ? packs.map(([id, n]) => `<div class="row between"><span>${esc(Packs.PACKS[id].name)} ×${n}</span><button class="btn sm y" data-act="open-pack" data-pack="${id}">Open</button></div>`).join('') : '<p class="dim">No packs. Visit the Store or complete SBCs.</p>'}
        <div class="row mt"><button class="btn" data-act="nav" data-v="store">Store</button></div>
      </div>
      <div class="px"><h2>Activity</h2>
        ${st.log.slice(0, 8).map(l => `<div class="dim" style="font-size:8px;margin:4px 0">› ${esc(l.msg)}</div>`).join('') || '<p class="dim">Welcome to FC RETRO 27. Your starter XI is ready.</p>'}
      </div>
      <div class="px"><h2>Market Pulse</h2>
        ${(st.market.events || []).slice(0, 5).map(e => `<div style="font-size:8px;margin:4px 0">H${e.tick}: <span class="${e.label.includes('-') ? 'bad' : 'good'}">${esc(e.label)}</span></div>`).join('') || '<p class="dim">Quiet market. Prices drift every ' + Market.TICK_MS / 1000 + 's.</p>'}
        ${trendingHTML()}
      </div>
      <div class="px"><h2>How to play</h2>
        <p class="dim" style="font-size:8px">Open packs → store or sell items → trade on the Market (5% tax) → complete SBCs for promo packs and cards → push cheap cards through Evolutions → win matches for coins.</p>
        <button class="btn sm r" data-act="reset">Reset save</button>
      </div>
    </div>`;
  };

  /* Mbappé exchange (v85): a Kylian Mbappé card can be traded once per account for a full XI of 87-rated players (the old 94 promo card became a basic gold card) */
  const mbItem = () => { if (D().mbTrade) return null; return Object.keys(D().items).find(id => { const c = DB.get(D().items[id].cardId); return c && c.name === 'Kylian Mbappé' && !c.promo; }) || null; };
  function mbPick() {
    const used = new Set(), out = [];
    State.BASE_FORMATION.forEach(pos => {
      let best = null;
      DB.players.filter(c => !c.promo && c.altPositions.includes(pos) && !used.has(c.id)).forEach(c => { const d = Math.abs(c.rating - 87) + (c.position === pos ? 0 : 0.3) + (c.rating < 87 ? 0.1 : 0); if (!best || d < best.d) best = { c, d }; });
      used.add(best.c.id); out.push(best.c);
    });
    return out;
  }
  function mbBanner() {
    if (!mbItem()) return '';
    return `<div class="px mb"><h2>Mbappé exchange</h2><p class="dim" style="font-size:8px;line-height:1.9">Trade your Kylian Mbappé card for 11 players rated 87, one for every position of your XI. You can do this once.</p>
      <button class="btn y" data-act="mb-ask">Trade Mbappé for 11 × 87</button></div>`;
  }
  function trendingHTML() {
    const rows = DB.players.map(c => ({ c, s: Market.priceStats(c.id) })).filter(x => x.s).sort((a, b) => b.s.change24 - a.s.change24);
    const pick = rows.slice(0, 3).concat(rows.slice(-2));
    return `<h3 class="mt">Movers (24h)</h3>` + pick.map(x => `<div class="row between" style="font-size:8px;cursor:pointer" data-act="price" data-card="${x.c.id}">
      <span>${miniOvr(x.c)}${esc(x.c.name)}</span><span class="${x.s.change24 >= 0 ? 'good' : 'bad'}">${x.s.change24 >= 0 ? '▲' : '▼'}${Math.abs(x.s.change24).toFixed(1)}%</span></div>`).join('');
  }

  VIEWS.settings = function () {
    const opt = (key, cur, list) => `<div class="row">${list.map(([v, label, sub]) => `<button class="btn ${String(cur) === String(v) ? 'y' : ''}" data-act="set" data-k="${key}" data-v="${esc(v)}">${esc(label)}${sub ? `<br><span style="font-size:7px">${esc(sub)}</span>` : ''}</button>`).join('')}</div>`;
    const gfx = gfxPref();
    const cloud = RUT.Auth.cloud || {}, pending = ['pending', 'syncing', 'offline-pending'].includes(cloud.status);
    const cloudText = SET.net === 'offline' ? 'Offline · progress is safe on this device and will upload when Online mode returns' : cloud.err ? 'Waiting to sync · ' + cloud.err : pending ? (cloud.status === 'syncing' ? 'Syncing now…' : 'Changes waiting to sync…') : cloud.lastAt ? 'Cloud synced ' + new Date(cloud.lastAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Cloud save ready';
    return `<h1>Settings</h1><p class="dim">Every option in the game. Changes are saved in this browser and apply to the next match.</p>
      <div class="grid cols-2">
      <div class="px"><h3>Account</h3>
        <div class="req ${cloud.err ? '' : 'ok'}" style="display:block"><b>${esc(cloudText)}</b><br><span class="dim" style="font-size:8px">Supabase stores your club name, password check and packed save chunks. Raw RUT1 transfer codes are never stored.</span><div class="row mt"><button class="btn sm y" data-act="cloud-sync" ${SET.net === 'offline' ? 'disabled' : ''}>Sync now</button></div></div>
        <p class="dim" style="font-size:8px;line-height:1.9">${RUT.Auth.cloud && RUT.Auth.cloud._db ? '<b class="good">Cloud save is on:</b> this club is copied to the cloud a few seconds after every change. ' + (RUT.Auth.cloud.err ? ' (last upload failed: ' + esc(RUT.Auth.cloud.err) + ')' : '') + ' ' : '<b class="good">Your club is saved in this browser</b> (autosave every 3 seconds). Each site keeps its own save. '}To move <b>${esc((RUT.Auth.user || {}).name || '')}</b> to another phone, computer or site, press <b>Copy my club code</b>, open the game there and press <b>Paste my club code</b>. No name or password is needed. Keep the code private: whoever has it can play with your club.</p>
        <div class="px mt" style="font-size:9px;line-height:2"><div>Club name: <b class="gold" style="user-select:all">${esc(RUT.Auth.user ? RUT.Auth.user.name : '')}</b></div></div>
        ${sitesHTML()}
        <h3 class="mt">Lost progress?</h3><p class="dim" style="font-size:8px;line-height:1.9">If a cloud save replaced your club on this site, this brings back the club you had here before it (and keeps the other one as the backup).</p><div class="row"><button class="btn y" data-act="acc-restore">Restore my previous save</button></div>
        
        <h3 class="mt">Move your club</h3><div class="row"><button class="btn y" data-act="acc-code">Copy my club code</button><button class="btn" data-act="acc-export">Save as file</button></div><div id="acc-code-box" class="mt" hidden><p class="dim" style="font-size:8px">Copy all of this text, then paste it on the other site. Keep it private.</p><textarea id="acc-code" rows="4" readonly style="width:100%;box-sizing:border-box;font-size:10px"></textarea><div class="row mt"><button class="btn" data-act="acc-copy">Copy</button></div></div>
        <h3 class="mt">Bring a club here</h3><textarea id="acc-in" rows="3" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Club code" placeholder="Paste a RUT1.... code here" style="width:100%;box-sizing:border-box;font-size:10px"></textarea><div class="row mt"><button class="btn c" data-act="acc-in">Open this club</button></div>
        <h3 class="mt">Change club name</h3><div class="row"><input id="acc-new" maxlength="16" placeholder="new club name" style="width:140px"><button class="btn y" data-act="acc-rename">Rename club</button></div>
        <h3 class="mt">Delete account</h3><p class="dim" style="font-size:8px;line-height:1.9">Deletes this club, its players, coins and save on this device and in the cloud. This cannot be undone.</p><div class="row"><button class="btn r" data-act="acc-delete">Delete my account</button></div>
        <h3 class="mt">Accounts on this device</h3><table class="list"><tr><th>Club</th><th>Created</th><th>Coins</th><th>Cards</th></tr>${RUT.Auth.list().map(a => `<tr><td>${esc(a.name)}${a.me ? ' <span class="gold">(you)</span>' : ''}</td><td>${a.created ? new Date(a.created).toLocaleDateString() : ''}</td><td>${a.coins != null ? a.coins.toLocaleString() : '-'}</td><td>${a.items}</td></tr>`).join('')}</table>
        <p class="dim" style="font-size:7px;line-height:1.9">Only this browser's accounts are listed: other people's clubs live in their own browsers and cannot be seen from here.</p></div>
      <div class="px"><h3>Connection</h3>
        ${opt('net', SET.net, [['online', 'Online mode', 'cloud save + online matches'], ['offline', 'Offline mode', 'everything stays on this device']])}
        <p class="dim" style="font-size:8px;line-height:1.9">Offline mode: no cloud save and no online matches; Rivals games are played against AI rivals.</p>
        <label class="mt">Online match feel</label>
        ${opt('netq', SET.netq || 'auto', [['auto', 'Auto', 'set from your ping'], ['smooth', 'Smooth', 'no stutter, far / slow links'], ['fast', 'Fast', 'least delay, same Wi-Fi']])}
        <p class="dim" style="font-size:8px;line-height:1.9">Online matches connect directly between the two players, on the same Wi-Fi or different networks (relay servers are used when routers block a direct link). The host's choice is used. For the best results: Lite mode on phones (Performance), Smooth on mobile data.</p></div>
      <div class="px"><h3>Performance</h3>
        ${opt('perf', SET.perf || 'auto', [['auto', 'Auto', 'Lite on phones only'], ['lite', 'Lite mode', 'fast, softer picture'], ['full', 'Full', 'high graphics']])}
        <label class="mt">Picture quality</label>
        ${opt('res', SET.res || 'auto', [['auto', 'Auto 2K', '2K, never below 1080p unless very slow'], ['2k', 'Always 2K', '1440 lines, needs a good GPU'], ['1080', '1080p', 'faster']])}
        <p class="dim" style="font-size:8px;line-height:1.9">Lite mode is ${window.RUT_LITE ? '<b class="good">on</b>' : 'off'} on this device. Lite draws a softer picture with fewer effects, for phones and very old computers. Picture quality counts when Lite is off. Changing it reloads the game.</p></div>
      <div class="px"><h3>Language</h3>
        ${opt('lang', SET.lang, [['en', 'English'], ['fr', 'Français']])}
        <p class="dim" style="font-size:8px">Mode français: menus, commentaires et événements du match.</p></div>
      <div class="px"><h3>Commentary</h3>
        ${opt('comm', SET.comm || 'on', [['on', 'On', 'voice during matches'], ['off', 'Off']])}
        <p class="dim" style="font-size:8px">Recorded clips play where there is one (kick off for now); the other moments use the most natural voice on your device.</p></div>
      <div class="px"><h3>Match</h3>
        <label>Difficulty</label>
        ${opt('difficulty', App.difficulty, Object.entries(Engine.DIFFICULTY).map(([k, d]) => [k, d.name]))}
        <label>Half length</label>
        ${opt('halfSeconds', App.halfSeconds, [45, 90, 150, 240].map(n => [n, n + 's per half']))}
        <label>Opponent's tactic</label><select id="set-opp">${styleOptions(App.oppStyle, true)}</select>
        <label><input type="checkbox" id="set-ko" ${App.knockout ? 'checked' : ''}> Knockout tie (draw → penalty shootout, ABAB + sudden death)</label>
        <p class="dim" style="font-size:11px">Matches are 7v7: seven outfield players and a keeper on each side.</p></div>
      <div class="px"><h3>Shooting & assists</h3>
        <label>Shot assist</label>
        ${opt('assist', SET.assist, [['full', 'Fully assisted', 'one press, aim and power corrected'], ['semi', 'Semi-assisted', 'some help with aim and power'], ['manual', 'Fully manual', 'you aim every shot yourself']])}
        <p class="dim" style="font-size:8px;line-height:2">Hold SHOOT to charge the power bar and release to shoot: longer is harder. There is nothing to time. Hold SHOOT and tap LOB for a chip, THRU for a finesse curler, both for a low driven shot; a full bar is a power shot. SHOOT without the ball near a loose ball in the box strikes it first time: a volley, half-volley or header by its height. Fully assisted corrects aim and power for you. Online matches use the host's choice.</p></div>
      <div class="px"><h3>Physics</h3>
        <label>Pitch condition</label>
        ${opt('surface', SET.surface, [['dry', 'Firm & dry', 'grips, true bounce'], ['wet', 'Rain', 'skids, runs faster'], ['worn', 'Worn', 'slow, uneven bounce']])}
        <label>Match ball</label>
        ${opt('ballModel', SET.ballModel, [['match', 'Match ball', 'balanced'], ['classic', 'Classic', 'heavy, holds its line'], ['light', 'Light', 'swerves and dips']])}
        <p class="dim" style="font-size:8px;line-height:2">The ball is a real body: spin curves it (Magnus), air drag slows it, grass friction and bounce depend on the surface, and rebounds off posts, keepers and legs come from the simulation.</p></div>
      <div class="px"><h3>Graphics & camera</h3>
        <label>Graphics</label>
        ${opt('gfx', '3d', [['3d', 'Full 3D (WebGL)'], ['ultra', 'Ultra 1440p'], ['high', 'High'], ['med', 'Medium'], ['low', 'Low'], ['potato', 'Potato'], ['auto', 'Auto']])}
        <label>Camera</label>
        ${opt('camera', App.camMode || 'tv', [['tv', 'TV'], ['dyn', 'Dynamic', 'moves in near goal'], ['fc', 'FC27'], ['stadium', 'Stadium', 'high, sees most of the pitch'], ['low', 'Touchline', 'low, close to the grass'], ['end', 'End to end', 'behind your team']])}
        <label>Mobile mode (touch controls)</label>
        ${opt('touch', SET.touch || 'auto', [['auto', 'Auto', 'phones and tablets'], ['on', 'Mobile mode ON', 'stick + buttons, any device'], ['off', 'Off', 'keyboard or gamepad']])}</div>
      <div class="px"><h3>Save</h3>
        <p class="dim" style="font-size:8px">Everything saves to your browser's LocalStorage.</p>
        <div class="row"><button class="btn r" data-act="reset">Reset save</button></div></div>
      </div>`;
  };
  function bindSettings() {
    const b = $('#set-opp'); if (b) b.addEventListener('change', () => { App.oppStyle = b.value; saveSet(); });
    const vw = $('#view'); if (vw && RUT.Keys && !vw.querySelector('.kb-set')) { const d = document.createElement('div'); d.className = 'px kb-set'; d.innerHTML = '<h2>Keyboard buttons</h2><p class="dim">Choose your own key for every move, pass and shot.</p><button class="btn">Change buttons</button>'; d.querySelector('button').onclick = () => RUT.Keys.open(); const h = vw.querySelector('h1'); if (h) (h.nextElementSibling || h).after(d); else vw.prepend(d); }
    const c = $('#set-ko'); if (c) c.addEventListener('change', () => { App.knockout = c.checked; saveSet(); });
  }

  VIEWS.rules = function () {
    const sec = (t, items) => `<div class="px"><h3>${t}</h3>${items.map(i => `<div class="rule">› ${i}</div>`).join('')}</div>`;
    return `<h1>Match & UT Rules</h1><p class="dim">How the engine enforces FC 27 rules in this game.</p><div class="grid cols-2">
      ${sec('Clock', ['2 halves of 45 game-minutes, scaled to your chosen half length', 'Stoppage time +1 to +6 per half, built from fouls, cards and goal celebrations', 'Knockout ties: a draw goes to an ABAB penalty shootout, then sudden death'])}
      ${sec('Offside', ['Checked at the exact frame a teammate passes', 'Offside position: past the ball and the second-last defender (0.25m body margin), in the opponent half', 'Penalised only when the player touches the ball, including rebounds off a save', 'No offside directly from a goal kick, corner or throw-in'])}
      ${sec('Fouls & cards', ['Slides from behind, reckless slides and careless tackles can be fouls', 'Advantage: play on for 2.5s while the fouled team keeps the ball, otherwise it comes back for a free kick', 'Yellow: reckless or from-behind tackles, persistent fouling (3 fouls), stopping a fast break', 'Red: second yellow, DOGSO outside the box, violent conduct', 'DOGSO in the box: penalty plus yellow when playing the ball'])}
      ${sec('Restarts', ['Direct free kick for physical fouls, with the wall 9.15m back', 'Indirect free kick (goalkeeper holding over 6s, offside): a goal straight from it does not count', 'Penalty: keeper stays on the line until the kick', 'Goal kicks, corners, throw-ins'])}
      ${sec('Stamina & PlayStyles+', ['Below 30% stamina, Acceleration, Sprint Speed and Agility drop proportionally', 'Rapid+: 2 s speed burst when sprinting with the ball (5 s cooldown)', 'Quick Step+: 3 s sharper acceleration when sprinting without the ball (5 s cooldown)', 'Finesse Shot+: +40% curve, faster finesse shots', 'Anticipate+: +35% tackle success, half the foul chance', 'Trivela+: outside-of-the-boot curve under pressure (purple arc)'])}
      ${sec('Ultimate Team', ['Chemistry (8 players): club 2/3/4, league 2/4/5, nation 2/3/5 → 1/2/3 pts, max 24. SBC squads have 11: club 2/4/7, league 3/5/8, nation 2/5/8, max 33', 'Out-of-position players get 0 chem and give 0', 'Chemistry Styles: full boost at 3 chem, up to +8 to +15', '5% EA tax on every sale, fixed price ranges, max 100 active listings, 1/3/6/12/24h durations', 'SBCs must pass every rule at once, then burn all 11 cards', 'Ballon d\'Or cards cannot be sold or traded. You can own and play the same player more than once, even twice in one squad', 'Coins = Skill × (Completion + Goals − Conceded + Clean Sheet + Corners/Possession) − DNFs'])}
    </div>`;
  };

  /* v150: the PlayStyles guide: every style, what Silver and Gold do, and how to use it in a match */
  const PS_HOW = [
    ['Shooting', [
      ['Finesse Shot', 'On the ball, hold SHOOT (X / K), tap THROUGH (C / L) while charging, release. The ball leaves wide on a diagonal and curls back in to the far post. Aim with A / D. Cannot be combined with Power Shot.'],
      ['Power Shot', 'Hold SHOOT until the bar is almost full (over 93%) and release. Fast and dead straight, it never curves. Cannot be combined with Finesse Shot.'],
      ['Low Driven Shot', 'Hold SHOOT, tap LOB and THROUGH together, release. A low, hard shot that skids along the grass.'],
      ['Chip Shot', 'Hold SHOOT, tap LOB (V / I), release when the keeper has come off his line. The ball floats over him.'],
      ['Dead Ball', 'Works by itself on free kicks, corners and penalties: take the kick as normal.'],
      ['Precision Header', 'Works by itself: be under a cross or lob and press SHOOT or PASS as it arrives, and the header goes where you aim.'],
      ['Acrobatic', 'Press SHOOT early while a lofted ball is still coming down, and he volleys it first time.'],
      ['Gamechanger', 'Works by itself: strikes taken under pressure, off balance or awkwardly stay more accurate.'],
    ]],
    ['Passing', [
      ['Incisive Pass', 'Hold THROUGH (C / L) and release to play a through ball into space behind the line. Gold leads the runner better.'],
      ['Pinged Pass', 'Hold PASS (Z / J) and release for a hard, flat pass. Works best over medium distance.'],
      ['Tiki Taka', 'Works by itself on quick, short PASS taps between close team-mates.'],
      ['Long Ball Pass', 'Hold LOB (V / I) and release to switch play or find a striker 30 m or more away.'],
      ['Whipped Pass', 'Hold LOB from a wide area in the final third. The cross curls and arrives with extra pace.'],
      ['Inventive', 'Works by itself under pressure: he may play an outside-of-the-boot pass or flick to find a team-mate.'],
    ]],
    ['Ball control', [
      ['First Touch', 'Works by itself when receiving: harder passes are killed dead and a loose ball is reached sooner.'],
      ['Press Proven', 'Works by itself while an opponent is closing him down: fewer lost balls and cleaner passes under pressure.'],
      ['Rapid', 'Sprint (SHIFT) with the ball for a short burst of extra speed, then a cooldown. Needs 88 sprint speed for Gold.'],
      ['Technical', 'Works by itself when dribbling: the ball sticks closer to the feet in tight turns.'],
      ['Trickster', 'Chain skill moves: Q / SPACE signature move, E stepover, R feint. Gold lets him link them with less recovery.'],
    ]],
    ['Defending', [
      ['Aerial Fortress', 'Works by itself in the air: he wins more headers and challenges for crosses and long balls.'],
      ['Anticipate', 'Works by itself: a better read of when to tackle, so the standing tackle (Z / J) wins the ball more often.'],
      ['Block', 'Works by itself: stand in the way of a shot and he can throw himself in front and block it.'],
      ['Intercept', 'Works by itself: he cuts out more passes that go through his area.'],
      ['Jockey', 'Hold back and stay goal-side of the dribbler; he keeps his feet and shadows the carrier more tightly.'],
      ['Slide Tackle', 'Press SHOOT (X / K) when defending to slide in from the side or front; Gold reaches further and recovers faster.'],
      ['Quick Step', 'Sprint without the ball for a short burst of sharper acceleration, then a cooldown. Needs 88 acceleration for Gold.'],
      ['Relentless', 'Works by itself: stamina drains slower, so he keeps pressing and running late in the game.'],
      ['Bruiser', 'Works by itself: he wins more shoulder-to-shoulder contests and shrugs off challenges.'],
      ['Enforcer', 'Works by itself: a carrier shields the ball better and a defender wins more strength duels.'],
    ]],
    ['Set pieces & goalkeepers', [
      ['Long Throw', 'Works by itself on throw-ins: the thrower reaches further into the box.'],
      ['1v1 Close Down', 'Goalkeeper: works by itself, he rushes out faster against a runner through on goal and saves more close shots.'],
      ['Cross Claimer', 'Goalkeeper: works by itself, he comes for crosses from further and punches harder.'],
      ['Deflector', 'Goalkeeper: works by itself, parried shots go wide, away from danger.'],
      ['Far Reach', 'Goalkeeper: works by itself, his dives stretch further across the goal.'],
      ['Far Throw', 'Goalkeeper: works by itself, his throws and distribution travel further.'],
      ['Footwork', 'Goalkeeper: works by itself, he is better against low shots and close saves.'],
    ]],
  ];
  /* v252 (JODIO): the Gametraits guide */
  const GT_WHEN = { timef: 'The ball reaches him inside the box, facing goal.', range: '18 to 28 m out, centre of the pitch, clear sight of goal, nobody within 3 m.', crash: 'A team-mate has the ball on the wing in the final third.', perfp: 'He is pressed (a defender within 5 m) and a team-mate is free ahead.', pincr: 'He is wide in the final third and a team-mate is in the box.', switch: 'A team-mate is free on the far side, 26 m or more away.', burst: 'Open grass ahead of him, nobody close.', escape: 'A defender gets within 2.8 m of him on the ball.', ghost: 'His team has the ball in midfield and he is level with or ahead of it.', charge: 'The man on the ball takes a heavy touch (the ball runs more than 1 m from his feet) or has just received it.', shadow: 'His team does not have the ball: he tracks the nearest runner.', lane: 'A pass is in the air or rolling past him.', ditch: 'He is the last man and the attacker is within 3.4 m, outside the box.', sweep: 'A loose ball behind his defence, no team-mate nearer.', wall: 'Any shot he can reach.' };
  VIEWS.gametraits = function () {
    const G = RUT.GT; if (!G) return '<h1>Gametraits</h1>';
    const card = t => `<div class="px"><h3><img src="${G.url(t.k, false)}" alt="" style="width:24px;height:24px;vertical-align:middle"> <img src="${G.url(t.k, true)}" alt="" style="width:24px;height:24px;vertical-align:middle;margin-right:4px"> ${esc(t.name)}</h3>
      <div class="rule"><span class="pill ps silver">Normal</span> ${esc(t.d)}</div>
      <div class="rule"><span class="pill ps">Plus +</span> ${esc(t.d2)}</div>
      <div class="rule"><b>When:</b> ${esc(GT_WHEN[t.k] || '')}</div>
      <div class="rule"><b>Best for:</b> ${esc(t.pos.join(', '))}</div></div>`;
    return `<h1>Gametraits Guide</h1><p class="dim">15 Gametraits in 5 categories. Unlike a PlayStyle you press nothing: the player does it by himself in the right moment, and a red logo pops up to the right of him. Each has a normal and a plus (+) version; the plus is stronger. The logos sit on the right of the card.</p>
      <div class="px"><h3>How often</h3><div class="rule">They are special moments: a Gametrait comes off about 15% of the times it could, a Gametrait+ about 25%.</div></div>
      <div class="px"><h3>Who gets them</h3><div class="rule">Special cards (promo, evolved, Ballon d'Or, award, Player of the Week and Month) get as many Gametraits as PlayStyles+ they have. Plain gold cards get two thirds of that, rounded up. A 90+ card gets one extra. The most any card has is 3. Cards without a PlayStyle+ have none. The traits come from the player's position and his best stats, and every card rated 92 or more has the plus version, every card below 92 has the normal version.</div></div>
      ${G.CATS.map(c => `<h2 class="mt">${esc(c.name)}</h2><div class="grid cols-2">${G.LIST.filter(t => t.cat === c.k).map(card).join('')}</div>`).join('')}`;
  };
  VIEWS.playstyles = function () {
    const G = DB.PS_GUIDE;
    const card = ([n, how]) => { const t = G[n] || ['', ''], ic = PS_ICON[n + '+'] || PS_ICON[n] || '';
      return `<div class="px"><h3>${RUT.PSIcon ? `<img src="${RUT.PSIcon.url(n, true)}" alt="" style="width:22px;height:22px;vertical-align:middle"> <img src="${RUT.PSIcon.url(n, false)}" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:4px">` : esc(ic)} ${esc(n)}</h3>
        <div class="rule"><span class="pill ps silver">Silver</span> ${esc(t[0])}</div>
        <div class="rule"><span class="pill ps">Gold +</span> ${esc(t[1])}</div>
        <div class="rule"><b>How to use:</b> ${esc(how)}</div></div>`; };
    return `<h1>PlayStyles Guide</h1><p class="dim">36 PlayStyles. Silver is the weaker version (about half the effect) and a player can hold any number of them. Gold (+) is the full version: a normal card carries one, special cards (promo, evolved) two or more, and an evolution never takes a card past three. Each PlayStyle has its own logo: it sits on the left of the card and pops up over the player's head in a match when it is used. Power Shot and Finesse Shot can never be on the same player. Keys are the one-player defaults; gamepad: A pass, B shoot, X through, Y lob.</p>
      ${PS_HOW.map(([cat, list]) => `<h2 class="mt">${esc(cat)}</h2><div class="grid cols-2">${list.map(card).join('')}</div>`).join('')}`;
  };

  /* v128: sell up to 30 unassigned players at 50% of their market price for a 200,000 fee (does not use the daily sell limit) */
  const MQ_MAX = 30, MQ_FEE = 120000, MQ_PCT = 0.9;   // v143 (JODIO): the market quick sell pays 65% with a 120,000 fee (was 50% / 200,000)
  function mqValue(id) {
    const c = State.card(id), ps = Market.priceStats(D().items[id].cardId);
    return Math.round((ps ? ps.current : c.value) * MQ_PCT);
  }
  function mqOpen() {
    const st = D(), ids = st.unassigned.filter(id => { const it = st.items[id]; return it && !it.untradeable; });
    modal(`<h2>Market quick sell</h2><p class="dim" style="font-size:8px;line-height:1.8">Tick up to ${MQ_MAX} players. You get ${MQ_PCT * 100}% of their market price, minus a ${fmt(MQ_FEE)} coin fee for the whole sale.</p>
      <div class="cards mt" style="max-height:50vh;overflow:auto">${ids.map(id => `<label style="display:block;text-align:center;cursor:pointer"><input type="checkbox" class="mq-ck" data-item="${id}">${cardHTML(State.card(id), { mini: true })}<div class="gold" style="font-size:9px">${fmt(mqValue(id))}</div></label>`).join('') || '<p class="dim">No tradeable players in Unassigned.</p>'}</div>
      <p id="mq-sum" class="mt">Selected 0/${MQ_MAX}</p><div class="row mt"><button class="btn y" data-act="mq-go">Sell selected</button></div>`);
    const upd = () => {
      const on = [...document.querySelectorAll('.mq-ck:checked')];
      if (on.length > MQ_MAX) { on[on.length - 1].checked = false; on.pop(); toast('Max ' + MQ_MAX + ' players per sale', 'bad'); }
      const t = on.reduce((a, e) => a + mqValue(e.dataset.item), 0);
      $('#mq-sum').innerHTML = 'Selected ' + on.length + '/' + MQ_MAX + ' · you get <b class="gold">' + fmt(t) + '</b> − fee ' + fmt(MQ_FEE) + ' = <b class="' + (t >= MQ_FEE ? 'gold' : 'bad') + '">' + fmt(t - MQ_FEE) + '</b>';
    };
    document.querySelectorAll('.mq-ck').forEach(e => e.addEventListener('change', upd));
  }
  /* v143 (JODIO): bulk sell. Type how many players and the highest rating: that many of the lowest-rated players up to it are sold at 25% of market value, from the club (squad and bench too) or Unassigned. No fee, outside the daily sell limit. */
  const BS_PCT = 0.1875;
  const bsValue = id => { const c = State.card(id), ps = Market.priceStats(D().items[id].cardId); return Math.round((ps ? ps.current : c.value) * BS_PCT); };
  const bsScope = () => (($('#bs-s') || {}).value) || 'un';
  function bsPick(n, maxOvr, scope) {
    const st = D(), listed = new Set(st.transferList || []), un = new Set(st.unassigned || []);
    return Object.keys(st.items).filter(id => { const it = st.items[id], c = it && State.card(id); return c && !it.untradeable && !listed.has(id) && c.rating <= maxOvr && (scope === 'all' || (scope === 'un') === un.has(id)) && (scope === 'all' || !(st.sbcStorage || []).includes(id)); })
      .sort((a, b) => State.card(a).rating - State.card(b).rating || bsValue(a) - bsValue(b)).slice(0, n);
  }
  function bsOpen() {
    modal(`<h2>Bulk sell (19%)</h2><p class="dim" style="font-size:8px;line-height:1.8">Pick where to sell from (Unassigned, Assigned or both), then type how many and the highest rating: the lowest-rated players up to that rating go first, each for 19% of its market value. No fee.</p>
      <div class="row mt"><label>How many <input id="bs-n" type="number" min="1" max="500" value="10" style="width:70px"></label>
      <label>Max rating <input id="bs-r" type="number" min="1" max="99" value="75" style="width:70px"></label>
      <label>Sell from <select id="bs-s"><option value="un">Unassigned only</option><option value="club">Assigned only (club, squad, bench)</option><option value="all">Both</option></select></label></div>
      <p id="bs-sum" class="mt"></p><div class="row mt"><button class="btn r" data-act="bs-go">Sell them</button></div>`);
    const upd = () => {
      const n = Math.max(0, Math.min(500, +$('#bs-n').value || 0)), r = +$('#bs-r').value || 0, ids = bsPick(n, r, bsScope()), tot = ids.reduce((a, id) => a + bsValue(id), 0), sq = ids.filter(id => State.isInSquad(id)).length;
      $('#bs-sum').innerHTML = ids.length ? `${ids.length} players (rating ${State.card(ids[0]).rating} to ${State.card(ids[ids.length - 1]).rating}) for <b class="gold">${fmt(tot)}</b> coins${sq ? ` · <b class="bad">${sq} of them are in your squad or bench</b>` : ''}` : 'No players match.';
    };
    ['#bs-n', '#bs-r', '#bs-s'].forEach(q => $(q).addEventListener('input', upd)); upd();
  }
  /* --------------------------- UNASSIGNED ------------------------------- */
  VIEWS.unassigned = function () {
    const st = D();
    return `<div class="px"><div class="row between"><h2>Unassigned (${st.unassigned.length})</h2>
      <div class="row"><button class="btn g" data-act="unassigned-all-club">Send all to Club</button>
      <button class="btn r" data-act="unassigned-qs-bronze">Quick sell all < 65</button>
      <button class="btn y" data-act="mq-open">Market quick sell (90%)</button>
      <button class="btn p" data-act="stor-open">To SBC Storage</button>
      <button class="btn r" data-act="bs-open">Bulk sell (19%)</button></div></div>
      <p class="dim" style="font-size:8px">Click a card to store it, quick sell it, or list it on the Transfer Market.</p>
      <div class="cards mt">${st.unassigned.map(id => cardHTML(State.card(id), { attrs: `data-act="player" data-item="${id}"`, tag: itemTag(id) })).join('') || '<p class="dim">Empty.</p>'}</div></div>`;
  };

  /* ------------------------------ CLUB ---------------------------------- */
  VIEWS.club = function () {
    const f = App.clubFilter;
    let ids = D().club.slice();
    const list = ids.map(id => ({ id, c: State.card(id) })).filter(x => x.c &&
      (!f.pos || x.c.position === f.pos) && (!f.rarity || frameOf(x.c) === f.rarity || (f.rarity === 'special' && (x.c.promo || x.c.rarity === 'evo'))) &&
      (!f.q || x.c.name.toLowerCase().includes(f.q.toLowerCase())));
    list.sort((a, b) => f.sort === 'value' ? b.c.value - a.c.value : f.sort === 'name' ? a.c.name.localeCompare(b.c.name) : b.c.rating - a.c.rating);
    const pos = ['', 'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'];
    return `<div class="px"><div class="row between"><h2>Club (${D().club.length} players)</h2>
      <div class="row">
        <input id="cf-q" placeholder="Search name" value="${esc(f.q)}" style="width:150px">
        <select id="cf-pos">${pos.map(p => `<option value="${p}" ${f.pos === p ? 'selected' : ''}>${p || 'Any pos'}</option>`).join('')}</select>
        <select id="cf-rarity">${['', 'bronze', 'silver', 'gold', 'special'].map(p => `<option value="${p}" ${f.rarity === p ? 'selected' : ''}>${p || 'Any rarity'}</option>`).join('')}</select>
        <select id="cf-sort">${['rating', 'value', 'name'].map(p => `<option value="${p}" ${f.sort === p ? 'selected' : ''}>Sort: ${p}</option>`).join('')}</select>
        <button class="btn r" data-act="bs-open">Bulk sell (19%)</button>
        <button class="btn p" data-act="cst-open">To SBC Storage</button>
      </div></div>
      <div class="cards mt">${list.map(x => cardHTML(x.c, { attrs: `data-act="player" data-item="${x.id}"`, tag: itemTag(x.id) })).join('') || '<p class="dim">No players match.</p>'}</div></div>`;
  };
  /** v504: which club players the SBC Storage dialog would move (lowest rated first). */
  function clubToStorage() {
    const st = D(), num = (s, d) => { const v = parseInt(($(s) || {}).value, 10); return Number.isFinite(v) ? v : d; };
    const lo = num('#cst-lo', 1), hi = num('#cst-hi', 99), sp = !!($('#cst-sp') || {}).checked, want = Math.max(0, num('#cst-n', 0));
    const fit = st.club.map(id => ({ id, it: st.items[id], c: State.card(id) })).filter(x => x.it && x.c && !State.isInSquad(x.id) && !x.it.evo && !x.it.hold && !st.evos.active[x.id] &&
      x.c.rating >= lo && x.c.rating <= hi && (sp || (!x.c.promo && !x.it.promo))).sort((a, b) => a.c.rating - b.c.rating);
    return { fit, ids: fit.slice(0, Math.min(want, Math.max(0, 100 - (st.sbcStorage || []).length))).map(x => x.id) };
  }
  function bindClubFilters() {
    const upd = () => { App.clubFilter = { q: $('#cf-q').value, pos: $('#cf-pos').value, rarity: $('#cf-rarity').value, sort: $('#cf-sort').value }; const pos = $('#cf-q').selectionStart; render(); const q = $('#cf-q'); q.focus(); q.setSelectionRange(pos, pos); };
    ['#cf-pos', '#cf-rarity', '#cf-sort'].forEach(s => $(s).addEventListener('change', upd));
    $('#cf-q').addEventListener('input', upd);
  }

  /* ------------------------------ SQUAD --------------------------------- */
  // slot coordinates (% of pitch) for the vertical 4-3-3 layout, same order as State.FORMATION
  const SLOT_XY0 = [[50, 90], [13, 68], [36, 73], [64, 73], [87, 68], [50, 55], [27, 43], [73, 43], [15, 20], [50, 13], [85, 20]];
  /** Slot spots on the vertical pitch for the club's formation (from the engine's own coordinates: x metres from the own goal, y across). */
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function slotXYNow(k) {
    if (!k || k === '433') return SLOT_XY0;
    const f = Engine.FORMATIONS[k]; if (!f) return SLOT_XY0;
    return f.pts.map(([x, y], i) => i === 0 ? [50, 90] : [Math.round(clamp01(y / 68) * 78 + 11), Math.round(90 - (x - 4) * 1.18)]);
  }

  /* v99: the cards on the squad pitches are laid out in rows (slot numbers per row, GK first) and fitted so that none overlap: fitPitch() sizes the cards and spaces the rows evenly. */
  const FORM_ROWS = {
    '331': [[0], [1, 2, 3], [4, 5, 6], [7]], '313': [[0], [1, 2, 3], [4], [5, 6, 7]], '322': [[0], [1, 2, 3], [4, 5], [6, 7]], '232': [[0], [1, 2], [3, 4, 5], [6, 7]], '241': [[0], [1, 2], [3, 4, 5, 6], [7]], '3121': [[0], [1, 2, 3], [4], [5, 6], [7]], '412': [[0], [1, 2, 3, 4], [5], [6, 7]],
    '231': [[0], [1, 2], [3, 4, 5], [6]], '321': [[0], [1, 2, 3], [4, 5], [6]], '222': [[0], [1, 2], [3, 4], [5, 6]], '213': [[0], [1, 2], [3], [4, 5, 6]], '312': [[0], [1, 2, 3], [4], [5, 6]], '132': [[0], [1], [2, 3, 4], [5, 6]], '2121': [[0], [1, 2], [3], [4, 5], [6]],
    '433': [[0], [1, 2, 3, 4], [5], [6, 7], [8, 9, 10]], '442': [[0], [1, 2, 3, 4], [5, 6, 7, 8], [9, 10]], '4231': [[0], [1, 2, 3, 4], [5, 6], [7, 8, 9], [10]],
    '451': [[0], [1, 2, 3, 4], [5, 6, 7, 8, 9], [10]], '352': [[0], [1, 2, 3], [4, 5, 6, 7, 8], [9, 10]], '343': [[0], [1, 2, 3], [4, 5, 6, 7], [8, 9, 10]],
    '3331': [[0], [1, 2, 3], [4, 5, 6], [7], [8, 9, 10]], '532': [[0], [1, 2, 3, 4, 5], [6, 7, 8], [9, 10]], '541': [[0], [1, 2, 3, 4, 5], [6, 7, 8, 9], [10]],
    '4121': [[0], [1, 2, 3, 4], [5], [6, 7], [8], [9, 10]], '3241': [[0], [1, 2, 3], [4, 5], [6, 7, 8, 9], [10]], '4222': [[0], [1, 2, 3, 4], [5, 6], [7, 8], [9, 10]], '4321': [[0], [1, 2, 3, 4], [5, 6, 7], [8, 9], [10]],
  };
  function rowAttrs(key) {
    const rows = FORM_ROWS[key || '433'] || FORM_ROWS['433'], pts = (Engine.FORMATIONS[key || '433'] || Engine.FORMATIONS['331']).pts, out = [];
    rows.forEach((r, ri) => { const s = r.slice().sort((a, b) => pts[a][1] - pts[b][1]); s.forEach((slot, ci) => { out[slot] = `data-fr="${ri}" data-fc="${ci}" data-fn="${s.length}"`; }); });
    return out;
  }
  function fitPitch(pit) {
    const slots = [...pit.querySelectorAll('.slot[data-fr]')]; if (!slots.length) return;
    pit.style.setProperty('--cz', 1);
    const P = pit.getBoundingClientRect(); if (!P.width) return;
    const r0 = slots[1] ? slots[1].getBoundingClientRect() : slots[0].getBoundingClientRect(), w0 = r0.width, h0 = r0.height;
    const R = Math.max(...slots.map(s => +s.dataset.fr)) + 1, nmax = Math.max(...slots.map(s => +s.dataset.fn));
    const s = Math.max(0.3, Math.min(1, P.width * 0.97 / (nmax * w0 * 1.03), P.height * 0.97 / (R * h0 * 1.04)));
    pit.style.setProperty('--cz', s.toFixed(3));
    const w = w0 * s, h = h0 * s, m = P.height * 0.015, step = R > 1 ? (P.height - 2 * m - h) / (R - 1) : 0;
    slots.forEach(sl => {
      const r = +sl.dataset.fr, c = +sl.dataset.fc, n = +sl.dataset.fn;
      sl.style.left = ((c + 0.5) * 100 / n) + '%'; sl.style.top = ((P.height - m - h / 2 - r * step) * 100 / P.height) + '%';
    });
  }
  const fitPitches = () => document.querySelectorAll('.pitch').forEach(fitPitch);
  window.addEventListener('resize', () => { clearTimeout(fitPitches.t); fitPitches.t = setTimeout(fitPitches, 120); });

  function pitchHTML(slots, act) {
    const cards = slots.map(id => (id ? State.card(id) : null)), sbc = slots.length === 11, key = sbc ? '433' : State.formationKey(), POS = sbc ? State.BASE_FORMATION : State.FORMATION, SXY = slotXYNow(key), RA = rowAttrs(key);      // v444: SBC squads stay 11
    const chem = SBC.chemistry(cards, POS);
    return `<div class="pitch"><div class="box t"></div><div class="box b"></div>
      ${POS.map((pos, i) => `<div class="slot" ${RA[i]} style="left:${SXY[i][0]}%;top:${SXY[i][1]}%">
        ${cardHTML(cards[i], { mini: true, attrs: `data-act="${act}" data-slot="${i}"`, chemStyle: slots[i] && D().items[slots[i]].chemStyle, chem: cards[i] ? chem.perPlayer[i] : null, offpos: cards[i] && !chem.onPos[i], emptyLabel: '+ ' + pos })}
        <div class="lbl">${pos}</div></div>`).join('')}
    </div>`;
  }

  /* ------------------------------- roles -------------------------------- */
  /** The role a club item plays: {pos, group, role, auto}. In the XI the slot's position decides the group; elsewhere his own position. */
  function roleInfo(c, itemId) {
    const st = D(), slot = itemId ? st.squad.slots.indexOf(itemId) : -1, pos = slot >= 0 ? State.FORMATION[slot] : c.position;
    const chosen = itemId && st.items[itemId] ? st.items[itemId].role : null, group = RUT.roleGroup(pos);
    const valid = chosen && RUT.roleFits(RUT.ROLE_BY[chosen], group);
    return { pos, group, slot, role: RUT.roleOf(c, pos, valid ? chosen : null), auto: !valid };
  }
  const roleTags = r => r.add.map(t => `<span class="pill ps" style="font-size:7px">${esc((RUT.TRAIT_INFO || {})[t] || t)}</span>`).join(' ');
  function roleModal(itemId) {
    const c = State.card(itemId), ri = roleInfo(c, itemId), best = RUT.bestRole(c, ri.pos);
    modal(`<h2>Role · ${esc(c.name)} <span class="dim">(${esc(ri.pos)} · ${esc(RUT.ROLE_GROUP_NAME[ri.group])})</span></h2>
      <p class="dim" style="font-size:8px">The AI plays him from his traits plus his role: where he stands, what he tries on the ball and how he defends. Auto = the role that fits his traits and stats best (${esc(best.name)}).</p>
      <div class="row mb"><button class="btn sm ${ri.auto ? 'y' : ''}" data-act="role-set" data-item="${itemId}" data-role="">Auto · ${esc(best.name)}</button></div>
      ${RUT.rolesIn(ri.pos).map(r => `<div class="req ${!ri.auto && ri.role.key === r.key ? 'ok' : ''}" style="display:block;margin-bottom:8px">
        <div class="row between"><b>${esc(r.name)}${best.key === r.key ? ' <span class="dim">· best fit</span>' : ''}</b><button class="btn sm ${!ri.auto && ri.role.key === r.key ? 'y' : 'g'}" data-act="role-set" data-item="${itemId}" data-role="${r.key}">${!ri.auto && ri.role.key === r.key ? 'Current' : 'Use'}</button></div>
        <div class="dim" style="font-size:8px;line-height:1.7">${esc(r.desc)}</div><div>${roleTags(r)}</div></div>`).join('')}`);
  }
  const rolesPanel = () => {
    const st = D(), slots = st.squad.slots;
    return `<h3 class="mt">Roles <span class="dim" style="font-size:7px">(tap a role to change it · tap a name for stats and traits)</span></h3>
      <table class="list">${State.FORMATION.map((pos, i) => {
        const id = slots[i], c = id ? State.card(id) : null; if (!c) return `<tr><td>${pos}</td><td class="dim" colspan="2">empty</td></tr>`;
        const ri = roleInfo(c, id);
        return `<tr><td>${pos}</td><td><a href="#" data-act="player" data-item="${id}">${esc(c.name)}</a></td><td><button class="btn sm ${ri.auto ? '' : 'y'}" data-act="role-pick" data-item="${id}" title="${esc(ri.role.desc)}">${esc(ri.role.name)}${ri.auto ? ' · auto' : ''}</button></td></tr>`;
      }).join('')}</table>`;
  };

  VIEWS.squad = function () {   // v363 (JODIO): laid out like the FUT squad screen: info panel, a big striped pitch with a formation watermark, a stat panel and the subs strip
    const slots = D().squad.slots, cards = State.squadCards(), fk = State.formationKey();
    const rating = SBC.squadRating(cards.map(c => (c ? c.rating : 0))), chem = SBC.chemistry(cards);
    const avg = k => Math.round(cards.filter(c => c && c.position !== 'GK').reduce((a, c) => a + c.face[k], 0) / Math.max(1, cards.filter(c => c && c.position !== 'GK').length));
    const pss = {}; cards.forEach(c => c && c.playStyles.forEach(p => { pss[p] = (pss[p] || 0) + 1; }));
    const stars = Math.max(1, Math.min(5, Math.round((rating - 60) / 7)));
    return `<div class="fut">
      <div class="fut-top"><div class="fut-badge">FC</div><div class="fut-club"><b>${esc(D().clubName || 'My Club')}</b><span class="fut-stars">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</span> <span class="dim">Rating</span> <b class="gold">${rating}</b></div>
        <div class="fut-chem"><span class="dim">Total Chemistry</span> <b class="good">${chem.total}/24</b></div>
        <div class="row" style="margin-left:auto"><label class="dim" for="sq-form" style="font-size:11px">Formation</label> <select id="sq-form">${Engine.F7.map(k => `<option value="${k}" ${fk === k ? 'selected' : ''}>${esc(State.FORMS[k].name)}</option>`).join('')}</select>
          <button class="btn y sm" data-act="squad-auto">Auto-build best 7</button><button class="btn sm" data-act="squad-clear">Clear</button></div></div>
      <div class="fut-main"><div class="fut-stage">${pitchHTML(slots, 'squad-slot')}<div class="fut-form">${esc(State.FORMS[fk].name)}</div></div>
        <div class="fut-side"><h3>Squad stats</h3>${['pac', 'sho', 'pas', 'dri', 'def', 'phy'].map(k => statBar(k.toUpperCase(), avg(k))).join('')}
          <h3 class="mt">PlayStyles+ in XI</h3><div>${Object.keys(pss).map(p => `<span class="pill ps${/\+$/.test(p) ? '' : ' silver'}" title="${esc(PS_DESC[p] || PS_DESC[p.replace(/\+$/, '') + '+'] || '')}">${esc(PS_ICON[p] || PS_ICON[p.replace(/\+$/, '') + '+'] || '')} ${esc(p)} ×${pss[p]}</span>`).join('') || '<span class="dim">None yet</span>'}</div>
          ${lxSquad(cards)}${lkSquad(cards)}<p class="dim" style="font-size:10px;margin-top:10px">Tap a card to swap the player. Chem: club 2/3/4, nation 2/3/5, league 2/4/5 in-position players give 1/2/3 points (max 3 each). Out-of-position players get 0.</p></div></div>
      <div class="fut-bench">${benchHTML()}</div></div>`;
  };

  /** v229 (JODIO): 10 sub spots under the pitch; they can come on during a match (Subs button). */
  function benchHTML() {
    const b = D().squad.bench || [];
    return `<h3 class="mt">Subs <span class="dim" style="font-size:9px">${b.filter(Boolean).length}/10 · bring them on in a match with the Subs button</span></h3><div class="bench-row">${b.map((id, i) => `<div class="bench-slot">${cardHTML(id ? State.card(id) : null, { mini: true, attrs: `data-act="bench-slot" data-slot="${i}"`, emptyLabel: '+ SUB' })}</div>`).join('')}</div>`;
  }
  /** v363 (JODIO): card pickers. A search box and a grid of the real 3D cards instead of a word list. opts = { title, note, top (html above the search), rows [{id,c}], act, slot, pos, extra(c) } */
  function cardPickerModal(o) {
    App.pk = { rows: o.rows, act: o.act, slot: o.slot, pos: o.pos, extra: o.extra, grp: o.pos ? 'fit' : 'all', sort: o.sort || 'def' };
    const chips = [['all', 'All'], ...(o.pos ? [['fit', 'Fits ' + o.pos]] : []), ['GK', 'GK'], ['DEF', 'Defenders'], ['MID', 'Midfield'], ['ATT', 'Attackers']];
    modal(`<div class="pk-head"><div><h2>${o.title}</h2>${o.note ? `<p class="pk-note">${o.note}</p>` : ''}</div>${o.top ? `<div class="pk-acts">${o.top}</div>` : ''}</div>
      <div class="pk-tools"><label class="pk-search"><span class="pk-mag">&#9906;</span><input id="pk-q" type="text" placeholder="Search a player, club, nation or rating" autocomplete="off" spellcheck="false"></label>
        <select id="pk-sort" class="pk-sort"><option value="def">${o.sortLabel || 'Best fit first'}</option><option value="ovr">Rating: high to low</option><option value="name">Name: A to Z</option></select>
        <span class="pk-n" id="pk-n"></span></div>
      <div class="pk-chips" id="pk-chips">${chips.map(([k, l]) => `<button type="button" class="pk-chip ${App.pk.grp === k ? 'on' : ''}" data-pkg="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="pk-grid" id="pk-grid"></div>`, 'pkm');
    pkRender();
    setTimeout(() => { const q = $('#pk-q'); if (q && !('ontouchstart' in window)) q.focus(); }, 50);
  }
  const PK_GRP = { GK: ['GK'], DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'], MID: ['CDM', 'CM', 'CAM', 'LM', 'RM'], ATT: ['ST', 'CF', 'LW', 'RW'] };
  function pkRender() {
    const K = App.pk, g = $('#pk-grid'); if (!K || !g) return;
    const q = (($('#pk-q') || {}).value || '').toLowerCase().trim().split(/\s+/).filter(Boolean), sort = ($('#pk-sort') || {}).value || 'def';
    let hit = K.rows.filter(x => (K.grp === 'all' || (K.grp === 'fit' ? (x.c.altPositions.includes(K.pos) || x.c.position === K.pos) : PK_GRP[K.grp].includes(x.c.position))) && q.every(t => (x.c.name + ' ' + x.c.club + ' ' + x.c.nation + ' ' + x.c.position + ' ' + x.c.rating + ' ' + x.c.league).toLowerCase().includes(t)));
    if (sort === 'ovr') hit = hit.slice().sort((a, b) => b.c.rating - a.c.rating); else if (sort === 'name') hit = hit.slice().sort((a, b) => a.c.name.localeCompare(b.c.name));
    const shown = hit.slice(0, 60), n = $('#pk-n'); if (n) n.textContent = hit.length > shown.length ? shown.length + ' of ' + hit.length + ' shown' : hit.length + (hit.length === 1 ? ' player' : ' players');
    g.innerHTML = shown.map(x => `<div class="pk-i">${cardHTML(x.c, { mini: true, attrs: `data-act="${K.act}" data-slot="${K.slot}" data-item="${x.id}"` })}<div class="pk-nm">${esc(x.c.name)}</div><div class="pk-sub">${K.extra ? K.extra(x.c) : x.c.position + ' · ' + x.c.rating}${State.isInSquad(x.id) ? ' <i class="pk-xi">XI</i>' : ''}</div></div>`).join('') || '<div class="pk-empty">No player matches. Try another word or filter.</div>';
  }
  document.addEventListener('input', e => { if (e.target && (e.target.id === 'pk-q')) { clearTimeout(pkRender.t); pkRender.t = setTimeout(pkRender, 120); } });
  document.addEventListener('change', e => { if (e.target && e.target.id === 'pk-sort') pkRender(); });
  document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('.pk-chip'); if (!c || !App.pk) return; App.pk.grp = c.dataset.pkg; document.querySelectorAll('.pk-chip').forEach(x => x.classList.toggle('on', x === c)); pkRender(); });
  function benchPicker(i) {
    const st = D(), b = st.squad.bench, taken = new Set(st.swapPick ? st.squad.slots.concat(b).filter(Boolean) : [b[i]]);
    const rows = st.club.filter(id => !taken.has(id)).map(id => ({ id, c: State.card(id) })).filter(x => x.c).sort((x, y) => y.c.rating - x.c.rating);
    cardPickerModal({ title: 'Pick sub ' + (i + 1), top: `<button class="btn sm r" data-act="bench-remove" data-slot="${i}">Empty spot</button>${twiceBtn('bench', i)}`, rows, act: 'bench-pick', slot: i, extra: c => c.position + ' · ' + c.rating });
  }
  /* v500 (JODIO): one card can play in two places at once, before and after a rebirth. The button switches back to moving/swapping. */
  const twiceBtn = (mode, slot) => `<button class="btn sm c" data-act="twice" data-mode="${mode}" data-slot="${slot}">${D().swapPick ? 'Same player twice: OFF' : 'Same player twice: ON'}</button>`;
  function autoBench() {
    const st = D(), used = new Set(st.squad.slots.filter(Boolean));
    const pool = st.club.filter(id => !used.has(id)).map(id => ({ id, c: State.card(id) })).filter(x => x.c).sort((a, b) => b.c.rating - a.c.rating);
    const out = [], gk = pool.find(x => x.c.position === 'GK'); if (gk) { out.push(gk.id); }
    pool.forEach(x => { if (out.length < 10 && !out.includes(x.id) ) { out.push(x.id); } });
    while (out.length < 10) out.push(null); st.squad.bench = out;
  }

  function statBar(label, v) {
    const col = v >= 80 ? '#4cff7a' : v >= 70 ? '#ffe14a' : v >= 50 ? '#ff9a2a' : '#ff4d6d';
    return `<div class="stat-line"><span>${esc(label)}</span><span>${v}</span></div><div class="bar"><i style="width:${v}%;background:${col}"></i></div>`;
  }

  /** Picker for a squad / SBC slot. */
  function pickerModal(slotIdx, mode) {
    const pos = (mode === 'sbc' ? State.BASE_FORMATION : State.FORMATION)[slotIdx], st = D(), current = mode === 'sbc' ? App.sbc.slots : st.squad.slots;
    let pool = mode === 'sbc'
      ? st.club.concat(st.unassigned, st.sbcStorage || []).filter((id, k, a) => a.indexOf(id) === k && (App.sbcXI || !State.isInSquad(id)) && !current.includes(id))
      : st.club.filter(id => id !== current[slotIdx]);
    const rows = pool.map(id => ({ id, c: State.card(id) })).filter(x => x.c)
      .sort((a, b) => (b.c.altPositions.includes(pos) - a.c.altPositions.includes(pos)) || (mode === 'sbc' ? a.c.value - b.c.value : b.c.rating - a.c.rating));
    cardPickerModal({ title: 'Pick ' + pos + (mode === 'sbc' ? ' (cheapest first)' : ''),
      note: mode === 'sbc' ? (App.sbcXI ? 'Your starting XI is shown too (marked XI): a starter you pick is burned on submit.' : 'Club, unassigned and SBC storage cards. Your starting XI is hidden to protect your squad.') + ` <a href="#" data-act="sbc-xi" data-slot="${slotIdx}">${App.sbcXI ? 'Hide my XI' : 'Show my XI'}</a>` : (st.swapPick ? 'Players already in the XI will swap places.' : 'A player already in the team stays there and also plays here.'),
      top: `<button class="btn sm r" data-act="${mode}-remove" data-slot="${slotIdx}">Empty slot</button>${mode === 'squad' ? twiceBtn('squad', slotIdx) : ''}${mode === 'squad' && current[slotIdx] ? `<button class="btn sm c" data-act="player" data-item="${current[slotIdx]}">View card · stats · traits · role</button>` : ''}`,
      rows, act: mode + '-pick', slot: slotIdx, pos, extra: mode === 'sbc' ? c => c.position + ' · ' + fmt(c.value) : c => c.position + ' · ' + c.rating });
  }

  function autoBuildSquad() {
    const st = D(), used = new Set(), slots = new Array(State.XI).fill(null);
    const pool = st.club.map(id => ({ id, c: State.card(id) })).filter(x => x.c).sort((a, b) => b.c.rating - a.c.rating);
    // fill exact positions first, best rating
    State.FORMATION.forEach((pos, i) => {
      const x = pool.find(p => !used.has(p.id) && p.c.altPositions.includes(pos));
      if (x) { slots[i] = x.id; used.add(x.id); }
    });
    State.FORMATION.forEach((pos, i) => {
      if (slots[i] || pos === 'GK') return;
      const x = pool.find(p => !used.has(p.id) && p.c.position !== 'GK');
      if (x) { slots[i] = x.id; used.add(x.id); }
    });
    st.squad.slots = slots;
  }


  /* ------------------------------- TACTICS ------------------------------- */
  /* ----------------------- tactic board (2D, 11 v 11) ---------------------- */
  // The board is not a drawing: the real match engine plays two minutes with your tactic against a normal side, and the average position of every
  // player is read off, with the ball (your team has it) and without it. Change a point or a trait and the board is played again.
  const TB = { cache: {}, phase: 'with' };
  function tbProfile(spec) {
    const ready = State.squadCards().every(Boolean), cards = ready ? State.matchCards() : Engine.buildOpponent('pro', 3).cards;
    const key = spec + '#' + cards.map(c => c && c.id).join(',');
    if (TB.cache[key]) return TB.cache[key];
    const opp = Engine.buildOpponent('pro', 101), SZ = Engine.PITCH7;
    const m = new Engine.Match({ home: { name: 'You', short: 'YOU', cards }, away: opp, humans: [], halfSeconds: 120, seed: 21, pitch: SZ, n7: true, n8: true, styles: [spec, '2-2-2|'] });
    m.headless = true;
    const dir = m.teams[0].dir, W = SZ[0], H = SZ[1], mkA = () => ({ n: 0, x: new Array(22).fill(0), y: new Array(22).fill(0) }), acc = { with: mkA(), without: mkA() };
    let next = 0;
    while (!m.over && m.t < 200) {
      m.update(1 / 30);
      if (m.t >= next && m.phase === 'play' && m.ball.owner) {
        next = m.t + 0.5; const a = m.ball.owner.team === 0 ? acc.with : acc.without; a.n++;
        m.players.forEach((p, i) => { a.x[i] += dir > 0 ? p.x / W : 1 - p.x / W; a.y[i] += dir > 0 ? p.y / H : 1 - p.y / H; });
      }
    }
    const out = { cards, names: m.players.map(p => p.card.position), possession: m.result ? m.result.stats.possession[0] : Math.round(100 * acc.with.n / Math.max(1, acc.with.n + acc.without.n)) };
    ['with', 'without'].forEach(ph => { const a = acc[ph], n = Math.max(1, a.n); out[ph] = a.x.map((x, i) => ({ x: x / n, y: a.y[i] / n })); });
    const lineOf = ph => { const d = out[ph].slice(1, 7).filter((_, i) => ['LB', 'CB', 'RB'].indexOf(out.names[i + 1]) >= 0); return d.length ? d.reduce((s, p) => s + p.x, 0) / d.length : 0.3; };
    const wide = ph => { const ys = out[ph].slice(1, 7).map(p => p.y); return Math.max(...ys) - Math.min(...ys); };
    const deep = ph => { const xs = out[ph].slice(1, 7).map(p => p.x); return Math.max(...xs) - Math.min(...xs); };
    out.stats = { line: lineOf('without'), lineWith: lineOf('with'), wide: wide('with'), deep: deep('without') };
    TB.cache[key] = out;
    return out;
  }
  function tboardHTML() {
    const t = clubTac(), ph = TB.phase;
    return `<div class="px tboard"><div class="row between"><h2>How your team plays <span class="dim" style="font-size:8px">${esc(styleName(myTac()))}</span></h2>
      <span><button class="btn sm ${ph === 'with' ? 'y' : ''}" data-act="tb-phase" data-p="with">With the ball</button> <button class="btn sm ${ph === 'without' ? 'y' : ''}" data-act="tb-phase" data-p="without">Without the ball</button></span></div>
      <canvas id="tboard" width="720" height="460" style="width:100%;max-width:720px;display:block;margin:8px auto;border:1px solid #334;image-rendering:auto"></canvas>
      <div id="tb-stats" class="dim" style="font-size:8px;line-height:1.9;text-align:center">Playing two minutes of football with this tactic...</div>
      <p class="dim" style="font-size:7px;line-height:1.8;text-align:center">Blue = you, attacking to the right. Red = the other team. Each dot is where that player really stands on average in two simulated minutes. The faint dot and line show where he stands in the other phase.</p></div>`;
  }
  function drawTBoard() {
    const cv = document.getElementById('tboard'); if (!cv) return;
    setTimeout(() => {
      const cv2 = document.getElementById('tboard'); if (!cv2) return;
      let P; try { P = tbProfile(myTac()); } catch (e) { const s = document.getElementById('tb-stats'); if (s) s.textContent = 'Board unavailable: ' + e.message; return; }
      const c = cv2.getContext('2d'), W = cv2.width, H = cv2.height, ph = TB.phase, oth = ph === 'with' ? 'without' : 'with';
      c.fillStyle = '#0f5a25'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; c.fillRect(i * W / 10, 0, W / 10, H); }
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.strokeRect(10, 10, W - 20, H - 20);
      c.beginPath(); c.moveTo(W / 2, 10); c.lineTo(W / 2, H - 10); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 46, 0, 7); c.stroke();
      [[10, 1], [W - 10, -1]].forEach(([x, s]) => { c.strokeRect(s > 0 ? x : x - 96, H / 2 - 110, 96, 220); c.strokeRect(s > 0 ? x : x - 36, H / 2 - 50, 36, 100); });
      const px = p => 10 + p.x * (W - 20), py = p => 10 + p.y * (H - 20);
      // the other team (mirrored so it faces left)
      for (let i = P[ph].length / 2; i < P[ph].length; i++) { const p = P[ph][i]; c.fillStyle = 'rgba(224,60,60,.85)'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(px(p), py(p), 8, 0, 7); c.fill(); c.stroke(); }
      for (let i = 0; i < P[ph].length / 2; i++) {
        const a = P[oth][i], b = P[ph][i];
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(px(a), py(a)); c.lineTo(px(b), py(b)); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(80,140,255,.25)'; c.beginPath(); c.arc(px(a), py(a), 7, 0, 7); c.fill();
      }
      for (let i = 0; i < P[ph].length / 2; i++) { const p = P[ph][i]; c.fillStyle = '#2f7bff'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(px(p), py(p), 11, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(P.names[i], px(p), py(p)); }
      const s = P.stats, st = document.getElementById('tb-stats');
      if (st) st.innerHTML = `Possession <b class="gold">${P.possession}%</b> · back line <b class="gold">${Math.round(100 * (ph === 'with' ? s.lineWith : s.line))}%</b> up the pitch · team width <b class="gold">${Math.round(100 * s.wide)}%</b> of the pitch · team length <b class="gold">${Math.round(100 * s.deep)}%</b>`;
    }, 20);
  }

  /* Set pieces: corner and free-kick takers + the corner routine, saved with the club (D().setPieces) and handed to the engine (cfg.setPieces) in local matches */
  const spCfg = () => { const d = D(), o = d.setPieces || {}; return { ck: o.ck == null ? null : o.ck, fk: o.fk == null ? null : o.fk, cstyle: o.cstyle || '' }; };
  const spHTML = () => {
    const o = spCfg(), slots = D().squad.slots;
    const opts = k => '<option value="">Auto</option>' + slots.map((id, i) => { if (!i || !id) return ''; const c = State.card(id); return c ? `<option value="${i}" ${o[k] === i ? 'selected' : ''}>${esc(c.name)} (${c.position})</option>` : ''; }).join('');
    const sel = (id, label, body) => `<label>${label}</label><select id="${id}">${body}</select>`;
    const styles = [['', 'Auto (mixed)'], ['near', 'Near post'], ['back', 'Back post'], ['target', 'Target man'], ['top', 'Top of the box'], ['short', 'Short corner']];
    return sel('sp-ck', 'Corner taker', opts('ck')) + sel('sp-fk', 'Free-kick taker', opts('fk')) +
      sel('sp-cs', 'Corner routine', styles.map(([k, n]) => `<option value="${k}" ${o.cstyle === k ? 'selected' : ''}>${n}</option>`).join(''));
  };
  /* ---- Tactic lab (v103): simulates a batch of matches with your tactic against a plain balanced 2-2-2 version of your own club, same opponents and seeds, and shows the numbers ---- */
  const LAB = { opp: 'pro', style: 'auto', n: 8, half: 90, running: false, res: null, prog: '' };
  function labHTML() {
    const diffs = Object.entries(Engine.DIFFICULTY), r = LAB.res;
    const agg = a => { const n = a.length, s = f => a.reduce((x, m) => x + f(m), 0) / n; return { n, w: a.filter(m => m.won).length, d: a.filter(m => m.draw).length, l: a.filter(m => !m.won && !m.draw).length, gf: s(m => m.score[0]), ga: s(m => m.score[1]), sh: s(m => m.stats.shots[0]), sot: s(m => m.stats.onTarget[0]), poss: s(m => m.stats.possession[0]), tk: s(m => m.stats.tkWon[0]), shA: s(m => m.stats.shots[1]) }; };
    const row = (name, x) => `<tr><td><b>${name}</b></td><td>${x.w}-${x.d}-${x.l}</td><td>${(x.w * 3 + x.d) / x.n > 0 ? ((x.w * 3 + x.d) / x.n).toFixed(2) : '0.00'}</td><td>${x.gf.toFixed(2)}</td><td>${x.ga.toFixed(2)}</td><td>${x.sh.toFixed(1)} / ${x.sot.toFixed(1)}</td><td>${x.shA.toFixed(1)}</td><td>${x.poss.toFixed(0)}%</td><td>${x.tk.toFixed(1)}</td></tr>`;
    let out = LAB.running ? `<p class="gold">Simulating... ${esc(LAB.prog)}</p>` : '';
    if (r && !LAB.running) {
      const a = agg(r.you), b = agg(r.base), pts = x => (x.w * 3 + x.d) / x.n, gd = x => x.gf - x.ga;
      const dp = pts(a) - pts(b), dg = gd(a) - gd(b);
      const verdict = dp > 0.25 || dg > 0.4 ? '<span class="good">Better than a plain balanced setup.</span>' : dp < -0.25 || dg < -0.4 ? '<span class="bad">Worse than a plain balanced setup against this opponent. Try other points or another trait.</span>' : '<span class="gold">About the same as a plain balanced setup.</span>';
      out += `<table class="list"><tr><th></th><th>W-D-L</th><th>Pts/game</th><th>Goals for</th><th>Goals against</th><th>Shots / on target</th><th>Shots against</th><th>Possession</th><th>Tackles won</th></tr>
        ${row('Your tactic (' + esc(styleName(r.spec)) + ')', a)}${row('Plain balanced 2-2-2', b)}</table>
        <p style="font-size:9px;margin-top:6px">${verdict} Goal difference per match ${gd(a).toFixed(2)} vs ${gd(b).toFixed(2)} (${r.n} matches each, ${r.half}s halves, same opponents and seeds).</p>`;
    }
    return `<div class="px mt"><h2>Tactic lab</h2><p class="dim" style="font-size:8px;line-height:1.8">Test your tactic without playing: your club (with your formation, roles and tactic) plays a batch of computer matches against the opponent you choose, next to a plain balanced 2-2-2 version of the same club. Nothing is saved, no coins or results change.</p>
      <div class="row" style="flex-wrap:wrap;gap:8px"><span><label>Opponent</label><select id="lab-opp">${diffs.map(([k, d]) => `<option value="${k}" ${LAB.opp === k ? 'selected' : ''}>${esc(d.name)} (${d.lo}-${Math.min(d.hi, 91)})</option>`).join('')}</select></span>
        <span><label>Their tactic</label><select id="lab-sty">${styleOptions(LAB.style, true)}</select></span>
        <span><label>Matches</label><select id="lab-n">${[4, 8, 12, 20].map(n => `<option ${LAB.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span>
        <span><label>Half length</label><select id="lab-half">${[45, 90, 150].map(n => `<option value="${n}" ${LAB.half === n ? 'selected' : ''}>${n}s</option>`).join('')}</select></span></div>
      <div class="row mt"><button class="btn y" data-act="lab-run" ${LAB.running ? 'disabled' : ''}>Run test</button><button class="btn c" data-act="lab-watch">Watch one test match live</button></div>
      <div id="lab-out" class="mt">${out}</div></div>`;
  }
  function labDraw() { const e = document.getElementById('lab-out'); if (e && App.view === 'tactics') { const d = document.createElement('div'); d.innerHTML = labHTML(); const n = d.querySelector('#lab-out'); if (n) e.innerHTML = n.innerHTML; const b = document.querySelector('[data-act="lab-run"]'); if (b) b.disabled = LAB.running; } }
  function labRun() {
    if (LAB.running) return;
    const st = D(), home = { name: st.clubName, short: 'RFC', cards: State.matchCards() };
    if (!st.squad.slots.every(Boolean)) { toast('Fill your whole XI first.', 'bad'); return; }
    const spec = myTac(), base = Engine.tacSpec({ a: 2, m: 2, d: 2, trait: '', form: State.formationKey() || '' });
    LAB.running = true; LAB.res = null; LAB.prog = '0/' + LAB.n * 2;
    const opps = [], sty = []; for (let k = 0; k < LAB.n; k++) { opps.push(Engine.buildOpponent(LAB.opp)); sty.push(pickStyle(LAB.style)); }
    const res = { you: [], base: [], spec, n: LAB.n, half: LAB.half }; let i = 0;
    labDraw();
    const step = () => {
      if (i >= LAB.n * 2) { LAB.running = false; LAB.res = res; labDraw(); return; }
      const k = i % LAB.n, who = i < LAB.n ? 'you' : 'base';
      try { res[who].push(Engine.simulate(home, opps[k], { halfSeconds: LAB.half, styles: [who === 'you' ? spec : base, sty[k]], seed: 7000 + k, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], coach: who === 'you' ? [coachK(), null] : undefined })); } catch (e) { LAB.running = false; toast('Test failed: ' + e.message, 'bad'); labDraw(); return; }
      i++; LAB.prog = i + '/' + LAB.n * 2; labDraw(); setTimeout(step, 20);
    };
    setTimeout(step, 30);
  }
  VIEWS.tactics = function () {
    return `<h1>Tactics</h1>${fcHTML()}
      <div class="px mt"><h2>Set pieces</h2><p class="dim" style="font-size:8px;line-height:1.8">Who takes your corners and free kicks, and how corners are played. Auto picks the best dead-ball specialists (Free Kick Accuracy, Curve, Dead Ball+). Local matches only: online uses Auto.</p>${spHTML()}</div>`;
  };

  /* v117: PLAYER ORDERS (Club > Tactics). Each starting player can get one standing order, picked from the list or typed ("stay back", "run to goal and shoot"). */
  const ORDER_HINT = { stay: 'holds his position in his own half and never goes forward', mark: 'sticks goal-side of their striker', goal: 'when you attack he runs to the penalty spot, shoots when he gets the ball', shoot: 'shoots as soon as he has a shot in range', wide: 'hugs the touchline and moves up and down it with the ball', support: 'stays close to the ball as a passing option', press: 'chases the opponent who has the ball' };
  /** Words to an order: the first rule that matches. */
  function orderFromText(t) {
    t = String(t || '').toLowerCase(); if (!t.trim()) return null;
    if (/\b(none|clear|free|nothing|reset|no order)\b/.test(t)) return '';
    if (/(run|go|get).{0,12}(to )?(the )?goal|run in behind|attack the box|goal.?shot|go.?shoot|finish/.test(t)) return 'goal';
    if (/shoot|shot|fire away|have a go|long shot/.test(t)) return 'shoot';
    if (/stay (at )?(back|home|deep)|hold (the )?(line|position)|stay cb|stay in defen|don'?t go (forward|up)|defend|sit deep|cover/.test(t)) return 'stay';
    if (/\bmark\b|man.?mark|track|shadow|follow their/.test(t)) return 'mark';
    if (/wide|wing|touchline|width|stay out/.test(t)) return 'wide';
    if (/press|chase|harass|close (him )?down|hunt/.test(t)) return 'press';
    if (/support|close|near the ball|help|link|stay with the ball|offer/.test(t)) return 'support';
    if (/\bstay\b|\bback\b|\bhold\b/.test(t)) return 'stay';
    return null;
  }
  function ordersHTML() {
    const st = D(), rows = st.squad.slots.map((id, i) => { if (!id) return ''; const c = State.card(id), it = st.items[id] || {}, cur = it.order || '';
      return `<tr><td>${State.FORMATION[i]}</td><td><b>${esc(c.name)}</b></td><td><select data-ordsel="${id}"><option value="">No order</option>${Object.entries(Engine.ORDERS).map(([k, n]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td><td><input data-ordtxt="${id}" placeholder="or type: stay cb, run to goal" style="width:180px"></td><td class="dim" style="font-size:7px;line-height:1.7">${cur ? esc(ORDER_HINT[cur]) : ''}</td></tr>`; }).join('');
    return `<div class="px"><h2>Player orders <span class="dim" style="font-size:8px">tell a player how to play</span></h2><p class="dim" style="font-size:8px;line-height:1.9">Give a starter one standing order and the computer plays him that way in every local match: <b>stay back</b> (holds his own half), <b>mark their striker</b>, <b>run to goal and shoot</b>, <b>shoot on sight</b>, <b>stay wide</b>, <b>stay close to the ball</b>, <b>press the ball</b>. Pick from the list or type it in your own words and press Enter. The order goes with the player; it doesn't apply while you control him yourself.</p>
      <div style="overflow-x:auto"><table class="list"><tr><th>Pos</th><th>Player</th><th>Order</th><th>Type an order</th><th></th></tr>${rows}</table></div>
      <div class="row mt"><button class="btn sm r" data-act="ord-clear">Clear all orders</button></div></div>`;
  }
  function ordersBind() {
    document.querySelectorAll('[data-ordsel]').forEach(e => e.addEventListener('change', () => { State.setItemOrder(e.dataset.ordsel, e.value); toast(e.value ? 'Order: ' + Engine.ORDERS[e.value] : 'Order removed', 'good'); render(); }));
    document.querySelectorAll('[data-ordtxt]').forEach(e => e.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; const k = orderFromText(e.value); if (k == null) { toast('I did not understand that order. Try: stay back, mark their striker, run to goal and shoot, stay wide, press the ball.', 'bad'); return; } State.setItemOrder(e.dataset.ordtxt, k); toast(k ? 'Order: ' + Engine.ORDERS[k] : 'Order removed', 'good'); render(); }));
  }
  /* ======================= v114: PLAY BOARD (Tactics) =======================
   * Drag your 11 points and the opponents', pick a player, pick an action (short pass, long ball, through ball, cross, shoot), click the receiver. "Run simulations" plays the play in the
   * real match engine (defenders and all) in six what-if set-ups the board offers. Plays you save and switch on are used by the computer-controlled players in your own matches, and the
   * team keeps score of how they go in the matches the computer plays for you. */
  const PB_ACTS = { short: ['Short pass', '#4aa0ff'], long: ['Long ball', '#ffd400'], through: ['Through ball', '#7dffa8'], cross: ['Cross', '#ff9f4a'], shoot: ['Shoot', '#ff4a4a'] };
  const PB = { mine: null, opp: null, steps: [], sel: null, pend: null, name: '', level: 'pro', n: 8, running: false, prog: '', res: null, vars: null, drag: null, editId: null };
  function pbReset(full) {
    const key = Engine.buildTactic(myTac()).formation;
    PB.mine = Engine.formSpots(key).map(q => q.slice()); PB.opp = Engine.BOARD_OPP.map(q => q.slice());
    if (full !== false) { PB.steps = []; PB.sel = null; PB.pend = null; PB.res = null; PB.vars = null; PB.editId = null; }
  }
  const pbCards = () => { try { return State.squadCards(); } catch (e) { return []; } };
  const pbName = slot => { const c = pbCards()[slot]; return (c ? c.name.split(' ').slice(-1)[0] : 'Player') + ' #' + (slot + 1); };
  const pbLast = () => PB.steps.length ? PB.steps[PB.steps.length - 1] : null;
  const pbDesc = (st, i) => (i + 1) + '. ' + pbName(st.from) + (st.act === 'shoot' ? ' shoots' : ' → ' + PB_ACTS[st.act][0].toLowerCase() + ' → ' + pbName(st.to));
  function pbHTML() {
    if (!PB.mine) pbReset();
    const plays = D().plays || [], last = pbLast(), done = last && last.act === 'shoot';
    const hint = PB.pend ? `Now click the player who gets the ${PB_ACTS[PB.pend][0].toLowerCase()}.` : !PB.steps.length ? (PB.sel != null ? pbName(PB.sel) + ' starts with the ball. Pick an action.' : 'Click the player who starts the play (he gets the ball), then pick an action. Drag any dot to move it.') : done ? 'The play ends with a shot. Run the simulations or save it.' : pbName(last.to) + ' has the ball next. Pick the next action.';
    const stepsHTML = PB.steps.length ? PB.steps.map((st, i) => `<span class="pill ps" style="font-size:8px;margin:2px">${esc(pbDesc(st, i))}${i === PB.steps.length - 1 ? ` <a href="#" data-act="pb-undo">✕</a>` : ''}</span>`).join('') : '<span class="dim" style="font-size:8px">No steps yet.</span>';
    return `<div class="px"><h2>Play board <span class="dim" style="font-size:8px">draw a play, test it, teach it to the team</span></h2>
      <p class="dim" style="font-size:8px;line-height:1.9">Blue = your XI, attacking to the right. Red = the other team. Drag the dots, click a player, pick an action and click who gets the ball (up to 4 steps). The board then plays it for real in six set-ups (opponents as drawn, high press, deep block, man-marking, ball-side shift, receiver closed down) and shows what worked. Plays you save and switch on are used when the computer plays your team (Watch AI vs AI, Quick Sim, and League or Top 5 matches you let it play). When you control the ball yourself the carrier is you, so a drawn play cannot start by itself.</p>
      <canvas id="pb" width="720" height="460" style="width:100%;max-width:720px;display:block;margin:8px auto;border:1px solid #334;touch-action:none;cursor:grab"></canvas>
      <div class="row" style="flex-wrap:wrap;gap:6px;justify-content:center">${Object.entries(PB_ACTS).map(([k, [n]]) => `<button class="btn sm ${PB.pend === k ? 'y' : ''}" data-act="pb-act" data-k="${k}" ${done ? 'disabled' : ''}>${n}</button>`).join('')}</div>
      <p class="gold" style="font-size:8px;text-align:center;line-height:1.9;margin:6px 0">${esc(hint)}</p>
      <div style="text-align:center">${stepsHTML}</div>
      <div class="row mt" style="flex-wrap:wrap;gap:8px;align-items:flex-end"><span><label>Opponent level</label><select id="pb-lvl">${Object.entries(Engine.DIFFICULTY).map(([k, d]) => `<option value="${k}" ${PB.level === k ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></span>
        <span><label>Runs per set-up</label><select id="pb-n">${[6, 10, 16].map(n => `<option ${PB.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span>
        <span><label>Name</label><input id="pb-name" value="${esc(PB.name)}" maxlength="24" placeholder="e.g. Long ball to the wing" style="width:190px"></span></div>
      <div class="row mt" style="flex-wrap:wrap;gap:6px"><button class="btn y" data-act="pb-run" ${PB.running || !PB.steps.length ? 'disabled' : ''}>▶ Run simulations</button><button class="btn c" data-act="pb-vars" ${PB.running || !PB.steps.length ? 'disabled' : ''}>Find the best actions</button><button class="btn" data-act="pb-prove" ${PB.running || !plays.some(x => x.on) ? 'disabled' : ''}>Test saved plays in matches</button><button class="btn g" data-act="pb-save" ${PB.steps.length ? '' : 'disabled'}>${PB.editId ? 'Update saved play' : 'Save play'}</button><button class="btn sm" data-act="pb-reset">Reset points</button><button class="btn sm r" data-act="pb-clear">Clear steps</button></div>
      <div id="pb-out" class="mt">${pbOutHTML()}</div>
      <h3 class="mt">Saved plays</h3>${plays.length ? plays.map(pl => pbSavedHTML(pl)).join('') : '<p class="dim" style="font-size:8px;line-height:1.9">None yet. Draw a play, run the simulations, save it, and switch “Team uses it” on.</p>'}</div>`;
  }
  const pbEff = pl => { const r = pl.res || {}, live = pl.live || { n: 0, ok: 0 }, sim = r.overall == null ? 0.5 : r.overall; return (sim * 10 + live.ok) / (10 + live.n); };
  function pbSavedHTML(pl) {
    const live = pl.live || { n: 0, ok: 0 }, r = pl.res, off = live.n >= 4 && live.ok / live.n < 0.25;
    return `<div class="mt" style="padding:6px;border:1px solid ${pl.on ? '#ffd400' : '#334'}"><div class="row between" style="flex-wrap:wrap;gap:6px"><b>${esc(pl.name)}</b><span><button class="btn sm ${pl.on ? 'g' : ''}" data-act="pb-use" data-id="${pl.id}">Team uses it: ${pl.on ? 'ON' : 'OFF'}</button> <button class="btn sm" data-act="pb-load" data-id="${pl.id}">Edit</button> <button class="btn sm r" data-act="pb-del" data-id="${pl.id}">Delete</button></span></div>
      <p class="dim" style="font-size:8px;line-height:1.8;margin:3px 0">${pl.steps.map((st, i) => esc(pbDesc(st, i))).join(' · ')}</p>
      <p style="font-size:8px;line-height:1.8;margin:0">${r ? `Board runs: <b class="${r.overall >= 0.5 ? 'good' : r.overall >= 0.3 ? 'gold' : 'bad'}">${Math.round(r.overall * 100)}%</b> worked (loose ${Math.round(r.rL * 100)}%, pressed ${Math.round(r.rT * 100)}%)` : 'Not simulated yet'} · In matches the computer played: ${live.n ? live.ok + ' of ' + live.n + ' worked' : 'not used yet'}${off ? ' · <span class="bad">the team stopped using it (it failed too often)</span>' : pl.on && r ? ' · the team picks it when a carrier stands near his point' + (pbEff(pl) < 0.3 ? ' <span class="bad">(rate under 30%, rarely used)</span>' : '') : ''}</p></div>`;
  }
  const RES_NAME = { ok: 'worked', goal: 'goal', sot: 'on target', shot: 'shot missed', lost: 'ball lost', out: 'ball out', timeout: 'pass not received' };
  function pbOutHTML() {
    if (PB.running) return `<p class="gold" style="font-size:9px">Simulating... ${esc(PB.prog)}</p>`;
    let h = '';
    if (PB.res) {
      const R = PB.res;
      h += `<h3>Simulation · ${R.n} runs per set-up vs ${esc(Engine.DIFFICULTY[R.level].name)}${R.stale ? ' <span class="bad" style="font-size:8px">· you moved points since this run: run again</span>' : ''}</h3><div style="overflow-x:auto"><table class="list"><tr><th>Set-up</th><th>Worked</th><th>Goal</th><th>On target</th><th>Ball lost</th><th>Not received / out</th><th></th></tr>
        ${R.rows.map(r => `<tr><td><b>${esc(r.name)}</b><br><span class="dim" style="font-size:7px">${esc(r.desc)}</span></td><td><b class="${r.ok / R.n >= 0.5 ? 'good' : r.ok / R.n >= 0.3 ? 'gold' : 'bad'}">${Math.round(r.ok / R.n * 100)}%</b></td><td>${r.t.goal || 0}</td><td>${r.t.sot || 0}</td><td>${r.t.lost || 0}</td><td>${(r.t.timeout || 0) + (r.t.out || 0)}</td><td><span style="display:inline-block;height:6px;width:${Math.round(r.ok / R.n * 80)}px;background:#ffd400"></span></td></tr>`).join('')}</table></div>
        <p style="font-size:9px;margin-top:6px">Overall <b class="${R.overall >= 0.5 ? 'good' : R.overall >= 0.3 ? 'gold' : 'bad'}">${Math.round(R.overall * 100)}%</b> of the runs worked (loose set-ups ${Math.round(R.rL * 100)}%, pressed ${Math.round(R.rT * 100)}%). ${R.worst ? 'It breaks most at: ' + esc(R.worst) + '.' : ''}</p>
        <p class="dim" style="font-size:7px;line-height:1.9">“Worked” = every pass reached its receiver; if the play ends with a shot, the shot must also be on target or a goal. Each run nudges every player by about a metre, so the numbers are percentages over ${R.n} runs, not one fixed outcome. The computer plays the other 10 on both sides after the start.</p>`;
    }
    if (PB.vars) {
      h += `<h3 class="mt">Best action at each step</h3><div style="overflow-x:auto"><table class="list"><tr><th>Step</th>${Object.entries(PB_ACTS).filter(([k]) => k !== 'shoot').map(([k, v]) => `<th>${v[0]}</th>`).join('')}<th></th></tr>
        ${PB.vars.map(v => `<tr><td>${esc(pbDesc(PB.steps[v.i], v.i))}</td>${['short', 'long', 'through', 'cross'].map(k => `<td class="${k === v.best ? 'good' : ''}"><b>${v.r[k] == null ? '-' : Math.round(v.r[k] * 100) + '%'}</b>${k === PB.steps[v.i].act ? ' <span class="dim">(now)</span>' : ''}</td>`).join('')}<td>${v.best !== PB.steps[v.i].act ? `<button class="btn sm g" data-act="pb-apply" data-i="${v.i}" data-k="${v.best}">Use ${PB_ACTS[v.best][0]}</button>` : '<span class="good">best</span>'}</td></tr>`).join('')}</table></div>
        <p class="dim" style="font-size:7px;line-height:1.9">Each cell: how often the whole play worked when only this step's action was changed (same points, three set-ups: as drawn, high press, receiver closed down).</p>`;
    }
    if (PB.prove) { const P = PB.prove, d = (a, b) => (b - a >= 0 ? '+' : '') + (b - a).toFixed(2);
      h += `<h3 class="mt">Test in matches · ${P.n} simulated matches each vs ${esc(Engine.DIFFICULTY[P.level].name)}</h3><p style="font-size:9px;line-height:1.9">Same club, opponents and seeds, once without and once with your drawn plays. The computer ran a drawn play <b>${P.uses}</b> time${P.uses === 1 ? '' : 's'} in the ${P.n} matches and <b class="${P.uses && P.oks / P.uses >= 0.5 ? 'good' : 'gold'}">${P.oks}</b> worked.</p>
        <table class="list"><tr><th></th><th>Goals for</th><th>Goals against</th><th>Shots for</th></tr><tr><td>Without plays</td><td>${P.gfA.toFixed(2)}</td><td>${P.gaA.toFixed(2)}</td><td>${P.shA.toFixed(1)}</td></tr><tr><td>With plays</td><td>${P.gfB.toFixed(2)}</td><td>${P.gaB.toFixed(2)}</td><td>${P.shB.toFixed(1)}</td></tr><tr><td>Change</td><td>${d(P.gfA, P.gfB)}</td><td>${d(P.gaA, P.gaB)}</td><td>${d(P.shA, P.shB)}</td></tr></table>
        <p class="dim" style="font-size:7px;line-height:1.9">${P.uses < 3 ? 'Few uses: a play only starts when the computer carrier stands near his drawn point and the receiver is near his, so draw it where your team really plays. ' : ''}${P.n} matches is a small sample: a difference under about 0.3 goals is within the match-to-match swing.</p>`; }
    return h;
  }
  const pbOut = () => { const e = $('#pb-out'); if (e && App.view === 'tactics') e.innerHTML = pbOutHTML(); };
  const pbHome = () => ({ name: D().clubName, short: 'RFC', cards: State.matchCards() });
  const pbPlay = () => ({ id: 'pb', mine: PB.mine, steps: PB.steps, on: true });
  function pbCtx(play, opp) { const s0 = play.steps[0]; return { mine: play.mine, ball: play.mine[s0.from], tgt: s0.to != null ? play.mine[s0.to] : null }; }
  /** Runs the scenarios one run at a time (the page stays alive). job(): { play, keys, n, onDone(rows) } */
  function pbRunJobs(play, keys, n, level, done) {
    const home = pbHome(), away = Engine.buildOpponent(level, 5), scn = Engine.BOARD_SCN.filter(x => keys.includes(x.key));
    const jobs = []; scn.forEach(sc => { const opp = sc.fn(PB.opp, pbCtx(play)); for (let k = 0; k < n; k++) jobs.push({ sc, opp, k }); });
    const rows = scn.map(sc => ({ key: sc.key, name: sc.name, desc: sc.desc, ok: 0, t: {}, at: {} }));
    let i = 0;
    const step = () => {
      if (!PB.running) return;
      const t0 = performance.now();
      while (i < jobs.length && performance.now() - t0 < 40) {
        const j = jobs[i++], row = rows.find(r => r.key === j.sc.key);
        let r; try { r = Engine.boardSim({ home, away, play, opp: j.opp, seed: 300 + j.k, styles: [myTac(), 'balanced'], tacGain: [CLUB_GAIN, 0], pitch: App.pitch || 'huge' }); } catch (e) { PB.running = false; toast('Simulation failed: ' + e.message, 'bad'); pbOut(); return; }
        row.t[r.res] = (row.t[r.res] || 0) + 1; if (r.ok) row.ok++; if (!r.ok) row.at[r.at] = (row.at[r.at] || 0) + 1;
      }
      PB.prog = i + ' / ' + jobs.length; pbOut();
      if (i < jobs.length) setTimeout(step, 10); else done(rows);
    };
    PB.running = true; PB.prog = '0 / ' + jobs.length; pbOut(); setTimeout(step, 20);
  }
  function pbRun() {
    if (PB.running || !PB.steps.length) return;
    const play = pbPlay(), keys = Engine.BOARD_SCN.map(x => x.key), n = PB.n, level = PB.level; PB.vars = null;
    pbRunJobs(play, keys, n, level, rows => {
      PB.running = false; const avg = ks => { const rr = rows.filter(r => ks.includes(r.key)); return rr.reduce((a, r) => a + r.ok, 0) / (rr.length * n); };
      const fails = {}; rows.forEach(r => Object.entries(r.at).forEach(([k, v]) => { fails[k] = (fails[k] || 0) + v; }));
      const wk = Object.entries(fails).sort((a, b) => b[1] - a[1])[0];
      PB.res = { n, level, rows, overall: avg(keys), rL: avg(['drawn', 'deep', 'side']), rT: avg(['press', 'mark', 'recv']), worst: wk ? 'step ' + (+wk[0] + 1) + ' (' + pbDesc(PB.steps[+wk[0]], +wk[0]).replace(/^\d+\.\s*/, '') + ')' : '' };
      pbOut(); const h = $('#pb-out'); if (h) h.scrollIntoView({ block: 'nearest' });
    });
  }
  function pbVars() {
    if (PB.running || !PB.steps.length) return;
    const acts = ['short', 'long', 'through', 'cross'], idxs = PB.steps.map((s, i) => i).filter(i => PB.steps[i].act !== 'shoot'), out = [], n = Math.max(6, PB.n - 2), level = PB.level;
    if (!idxs.length) { toast('Only a shot in this play: nothing to compare.', 'bad'); return; }
    PB.res = PB.res; PB.vars = null; const queue = []; idxs.forEach(i => acts.forEach(a => queue.push({ i, a })));
    const next = () => {
      if (!queue.length) { PB.running = false; PB.vars = idxs.map(i => { const r = {}; out.filter(o => o.i === i).forEach(o => { r[o.a] = o.rate; }); const best = acts.slice().sort((a, b) => (r[b] || 0) - (r[a] || 0) || (a === PB.steps[i].act ? -1 : 1))[0]; return { i, r, best }; }); pbOut(); return; }
      const q = queue.shift(), play = pbPlay(); play.steps = PB.steps.map((s, k) => k === q.i ? Object.assign({}, s, { act: q.a }) : s);
      PB.running = false; const tot = idxs.length * acts.length, doneN = tot - queue.length;
      pbRunJobs(play, ['drawn', 'press', 'recv'], n, level, rows => { out.push({ i: q.i, a: q.a, rate: rows.reduce((a, r) => a + r.ok, 0) / (rows.length * n) }); PB.prog = 'comparing actions ' + (tot - queue.length) + ' / ' + tot; next(); });
      PB.prog = 'comparing actions ' + doneN + ' / ' + tot;
    };
    next();
  }
  function pbProve() {
    if (PB.running) return; const on = (D().plays || []).filter(pl => pl.on);
    if (!on.length) { toast('Save and switch on at least one play first.', 'bad'); return; }
    const st = D(); if (!st.squad.slots.every(Boolean)) { toast('Fill your whole XI first.', 'bad'); return; }
    const home = pbHome(), spec = myTac(), n = 10, opps = [], sty = [], A = [], B = [];
    for (let k = 0; k < n; k++) { opps.push(Engine.buildOpponent(PB.level)); sty.push(pickStyle('auto')); }
    let i = 0; PB.running = true; PB.prove = null; PB.prog = 'matches 0 / ' + n * 2; pbOut();
    const step = () => {
      if (!PB.running) return;
      if (i >= n * 2) {
        PB.running = false; const sum = (L, f) => L.reduce((a, r) => a + f(r), 0) / L.length, uses = B.reduce((a, r) => a + (r.plan || []).length, 0), oks = B.reduce((a, r) => a + (r.plan || []).filter(e => e.ok).length, 0);
        PB.prove = { n, level: PB.level, uses, oks, gfA: sum(A, r => r.score[0]), gfB: sum(B, r => r.score[0]), gaA: sum(A, r => r.score[1]), gaB: sum(B, r => r.score[1]), shA: sum(A, r => r.stats.shots[0]), shB: sum(B, r => r.stats.shots[0]) }; pbOut(); return;
      }
      const k = i % n, isB = i >= n;
      try { (isB ? B : A).push(Engine.simulate(home, opps[k], { halfSeconds: 90, styles: [spec, sty[k]], seed: 8000 + k, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], plays: isB ? [playsCfg(), null] : undefined })); }
      catch (e) { PB.running = false; toast('Test failed: ' + e.message, 'bad'); pbOut(); return; }
      i++; PB.prog = 'matches ' + i + ' / ' + n * 2; pbOut(); setTimeout(step, 20);
    };
    setTimeout(step, 20);
  }
  function pbDraw() {
    const cv = document.getElementById('pb'); if (!cv || !PB.mine) return;
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, X = f => 14 + f * (W - 28), Y = f => 12 + f * (H - 24);
    c.fillStyle = '#0f5a25'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; c.fillRect(X(i / 10), 12, (W - 28) / 10, H - 24); }
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.strokeRect(X(0), Y(0), X(1) - X(0), Y(1) - Y(0));
    c.beginPath(); c.moveTo(X(0.5), Y(0)); c.lineTo(X(0.5), Y(1)); c.stroke(); c.beginPath(); c.arc(X(0.5), Y(0.5), 40, 0, 7); c.stroke();
    [0, 1].forEach(sd => { const bx = sd ? X(1) - (X(1) - X(0)) * 0.157 : X(0), bw = (X(1) - X(0)) * 0.157; c.strokeRect(bx, Y(0.2), bw, Y(0.8) - Y(0.2)); });
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(X(1) - 6, Y(0.43), 6, Y(0.57) - Y(0.43)); c.fillRect(X(0), Y(0.43), 6, Y(0.57) - Y(0.43));
    const dot = (q, col, lab, sel, small) => { const x = X(q[0]), y = Y(q[1]); c.beginPath(); c.arc(x, y, small ? 10 : 12, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = sel ? 4 : 2; c.strokeStyle = sel ? '#ffd400' : '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = 'bold 10px monospace'; c.textAlign = 'center'; c.fillText(lab, x, y + 4); };
    PB.opp.forEach((q, i) => dot(q, '#c0392b', String(i + 1), false, true));
    // arrows
    const involved = new Set(); PB.steps.forEach(st => { involved.add(st.from); if (st.to != null) involved.add(st.to); });
    PB.steps.forEach((st, i) => {
      const a = PB.mine[st.from], col = PB_ACTS[st.act][1];
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3; c.setLineDash(st.act === 'long' || st.act === 'cross' ? [9, 6] : st.act === 'through' ? [2, 5] : []);
      let tx, ty; if (st.act === 'shoot') { tx = X(1); ty = Y(0.5); } else { const b = PB.mine[st.to]; tx = X(b[0]); ty = Y(b[1]); }
      const x0 = X(a[0]), y0 = Y(a[1]), ang = Math.atan2(ty - y0, tx - x0), sx = x0 + Math.cos(ang) * 14, sy = y0 + Math.sin(ang) * 14, ex = tx - Math.cos(ang) * (st.act === 'shoot' ? 4 : 15), ey = ty - Math.sin(ang) * (st.act === 'shoot' ? 4 : 15);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - Math.cos(ang - 0.4) * 11, ey - Math.sin(ang - 0.4) * 11); c.lineTo(ex - Math.cos(ang + 0.4) * 11, ey - Math.sin(ang + 0.4) * 11); c.fill();
      c.fillStyle = '#000'; c.font = 'bold 11px monospace'; c.fillText(String(i + 1), (sx + ex) / 2 + 1, (sy + ey) / 2 - 5); c.fillStyle = '#fff'; c.fillText(String(i + 1), (sx + ex) / 2, (sy + ey) / 2 - 6);
    });
    PB.mine.forEach((q, i) => { dot(q, involved.has(i) ? '#2a7be4' : '#1b4f9a', String(i + 1), PB.sel === i, false); c.fillStyle = '#fff'; c.font = '9px monospace'; c.textAlign = 'center'; c.fillText(pbName(i).replace(/ #\d+$/, ''), X(q[0]), Y(q[1]) + 24); });
    if (PB.steps.length) { const q = PB.mine[PB.steps[0].from]; c.beginPath(); c.arc(X(q[0]) + 13, Y(q[1]) - 13, 5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke(); }
  }
  function pbBind() {
    const cv = document.getElementById('pb'); if (!cv) return;
    pbDraw();
    const pos = e => { const r = cv.getBoundingClientRect(), kx = cv.width / r.width, ky = cv.height / r.height; return [(e.clientX - r.left) * kx, (e.clientY - r.top) * ky]; };
    const hit = (x, y) => { let best = null, bd = 18; ['mine', 'opp'].forEach(k => PB[k].forEach((q, i) => { const d = Math.hypot(14 + q[0] * (cv.width - 28) - x, 12 + q[1] * (cv.height - 24) - y); if (d < bd) { bd = d; best = { k, i }; } })); return best; };
    cv.addEventListener('pointerdown', e => {
      const [x, y] = pos(e), h = hit(x, y); if (!h) return;
      if (PB.pend && h.k === 'mine') {
        const from = PB.steps.length ? pbLast().to : PB.sel;
        if (h.i === from) { toast('Pick a different player to receive it.', 'bad'); return; }
        PB.steps.push({ from, to: h.i, act: PB.pend }); PB.pend = null; PB.sel = h.i; PB.res = null; PB.vars = null; rerender(); return;
      }
      if (h.k === 'mine' && !PB.steps.length) PB.sel = h.i;
      PB.drag = h; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; pbDraw();
    });
    cv.addEventListener('pointermove', e => { if (!PB.drag) return; const [x, y] = pos(e); PB[PB.drag.k][PB.drag.i] = [Math.min(1, Math.max(0, (x - 14) / (cv.width - 28))), Math.min(1, Math.max(0, (y - 12) / (cv.height - 24)))]; PB.res = PB.res; pbDraw(); });
    const up = () => { if (PB.drag) { PB.drag = null; cv.style.cursor = 'grab'; if (PB.res) PB.res.stale = true; rerender(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    [['#pb-lvl', 'level'], ['#pb-n', 'n'], ['#pb-name', 'name']].forEach(([id, k]) => { const e = $(id); if (e) e.addEventListener(k === 'name' ? 'input' : 'change', () => { PB[k] = k === 'n' ? +e.value : e.value; }); });
  }
  const rerender = () => { if (App.view === 'tactics') render(); };
  const playsCfg = () => (D().plays || []).filter(pl => pl.on && pl.res && !((pl.live || {}).n >= 4 && pl.live.ok / pl.live.n < 0.25)).map(pl => { const eff = pbEff(pl), r = pl.res; return { id: pl.id, name: pl.name, on: true, mine: pl.mine, steps: pl.steps, rL: Math.min(1, eff * (r.rL / Math.max(0.01, r.overall))), rT: Math.min(1, eff * (r.rT / Math.max(0.01, r.overall))) }; });
  function playsLive(m) {
    const log = m && m.planLog; if (!log || !log.length) return;
    const pls = D().plays || []; let n = 0, ok = 0;
    log.forEach(e => { const pl = pls.find(x => x.id === e.id); if (!pl) return; pl.live = pl.live || { n: 0, ok: 0 }; pl.live.n++; if (e.ok) pl.live.ok++; n++; if (e.ok) ok++; });
    State.save(); toast('The computer ran ' + n + ' of your drawn play' + (n > 1 ? 's' : '') + ': ' + ok + ' worked. The board keeps score in Tactics → Play board.', ok ? 'good' : '');
  }
  App.pbDraw = pbDraw; App.PB = PB;

  /* ======================= v108: COACH, RECORDINGS AND HIGHLIGHTS ======================= */
  const Rec = RUT.Rec, Coach = RUT.Coach;
  const coachK = () => { const c = D().coach; return c && c.on && c.knobs && !Coach.empty(c.knobs) ? c.knobs : null; };
  const COACH = { text: '', read: null, running: false, prog: '', proof: null, n: 12, opp: 'pro', recs: null, loading: false };
  function loadRecs() {
    if (COACH.loading) return; COACH.loading = true;
    Rec.list().then(l => { COACH.recs = l; COACH.loading = false; if (App.view === 'coach' && !COACH.running) render(); }).catch(() => { COACH.recs = []; COACH.loading = false; });
  }
  /* v111: every 3 recorded matches the game cuts a highlight reel from them (the 2 best moments of each match, 6 at most). The digests hold match ids and clip numbers, the clips themselves stay in the recordings. */
  const DIGEST_N = 3;
  function digestAdd(meta) {
    const d = D(); d.recStream = (d.recStream || []).filter(x => x !== meta.id); d.recStream.push({ id: meta.id, clips: meta.clips.map((c, i) => ({ i, score: c.score })) });
    if (d.recStream.length < DIGEST_N) { State.save(); return null; }
    const take = d.recStream.splice(0, DIGEST_N), picks = [];
    take.forEach(t => t.clips.slice().sort((a, b) => b.score - a.score).slice(0, 2).sort((a, b) => a.i - b.i).forEach(c => picks.push({ id: t.id, i: c.i })));
    const dg = { id: 'd' + Date.now().toString(36), ts: Date.now(), ids: take.map(t => t.id), picks, seen: false };
    d.digests = [dg].concat(d.digests || []).slice(0, 6); State.save(); return dg;
  }
  const latestDigest = () => { const l = (D().digests || []).find(x => x.picks.length); return l || null; };
  function digestBanner() {
    const g = latestDigest(); if (!g) return '';
    const left = DIGEST_N - (D().recStream || []).length;
    return `<div class="px mb"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">${g.seen ? 'Your 3-game highlights' : '★ New: your 3-game highlights'}</h2>
      <p class="dim" style="font-size:8px;line-height:1.9;margin:4px 0 0">${g.picks.length} moments from your last 3 matches, played back from the recordings. ${left === DIGEST_N ? 'The next reel comes after your next 3 matches.' : 'The next reel comes after ' + left + ' more match' + (left > 1 ? 'es' : '') + '.'}</p></div>
      <button class="btn y" data-act="digest-play" data-id="${g.id}">▶ Watch the highlights</button></div></div>`;
  }
  function saveRec(m, o) {
    Rec.finish(m, { tag: o.tag || 'Match', coach: !!(m.cfg.coach && m.cfg.coach[0]) }).then(meta => {
      if (!meta) return; COACH.recs = null;
      const dg = digestAdd(meta);
      if (dg) { toast(dg.picks.length ? 'Your 3-game highlights are ready: ' + dg.picks.length + ' moments from your last 3 matches. Watch them on the Home page or in Club → Coach & Highlights.' : 'Three matches recorded, but no highlight moments in them.', dg.picks.length ? 'good' : ''); return; }
      toast(meta.clips.length ? meta.clips.length + ' highlight' + (meta.clips.length > 1 ? 's' : '') + ' saved. Open Club → Coach & Highlights to watch them.' : 'Match recorded (no highlight moments this time).', 'good');
    }).catch(() => { /* recording is optional */ });
  }
  App.saveRec = saveRec;
  const pctTxt = (id, d) => Rec.MET[id].pct ? (d >= 0 ? '+' : '') + (d * 100).toFixed(1) + ' pts' : (d >= 0 ? '+' : '') + d.toFixed(Rec.MET[id].d == null ? 1 : Rec.MET[id].d + (Math.abs(d) < 1 ? 1 : 0));
  function coachOutHTML() {
    if (COACH.running) return `<p class="gold">Simulating... ${esc(COACH.prog)}</p>`;
    const P = COACH.proof; if (!P) return '';
    const c = P.cmp, o = c.overall;
    const rows = c.checks.map(({ it, p }) => {
      if (!p) return `<tr><td><b>${esc(it.name)}</b><br><span class="dim">“${esc(it.clause)}”</span></td><td colspan="5" class="dim">${it.form ? 'Changes your formation when you click Apply (a formation change moves players in Squad, so it was not simulated).' : it.note ? esc(it.note) : 'No direct meter for this one: judged by the results below.'}</td></tr>`;
      const mine = Rec.mean(p.id, P.samples), cls = p.ok ? 'good' : p.verdict === 'moved the other way' ? 'bad' : 'dim';
      return `<tr><td><b>${esc(it.name)}</b><br><span class="dim">“${esc(it.clause)}”</span></td><td>${esc(Rec.MET[p.id].name)}</td><td>${Rec.fmt(p.id, p.a)}</td><td>${Rec.fmt(p.id, p.b)}</td><td>${pctTxt(p.id, p.d)}</td><td class="${cls}">${p.verdict} (${p.level === 'clear' ? 'clear' : p.level === 'likely' ? 'likely' : 'within the noise'})<br><span class="dim">your recorded matches: ${Rec.fmt(p.id, mine)}${P.samples.length ? ' (' + P.samples.length + ')' : ''}</span></td></tr>`;
    }).join('');
    const dgd = o.gdB - o.gdA, verdict = o.level === 'noise' ? '<span class="gold">No clear difference in results: the numbers moved less than the match-to-match swing.</span>' : dgd > 0 ? `<span class="good">Better results (${o.level === 'clear' ? 'clear' : 'likely'}).</span>` : `<span class="bad">Worse results (${o.level === 'clear' ? 'clear' : 'likely'}). Consider softening the instruction.</span>`;
    return `<h3 class="mt">Proof · ${c.overall.n} matches each vs ${esc(Engine.DIFFICULTY[P.opp].name)}</h3>
      <p class="dim" style="font-size:8px;line-height:1.9">Same club, same opponents, same seeds, once with your plain tactic and once with the coach's changes. The meter shows whether the team really changed the way you asked.</p>
      <div style="overflow-x:auto"><table class="list"><tr><th>You said</th><th>Meter</th><th>Before</th><th>After</th><th>Change</th><th>Result</th></tr>${rows}</table></div>
      <div style="overflow-x:auto"><table class="list mt"><tr><th></th><th>Points / match</th><th>Goals for</th><th>Goals against</th><th>Goal difference</th></tr>
        <tr><td><b>Before (no coach)</b></td><td>${o.ptsA.toFixed(2)}</td><td>${o.gfA.toFixed(2)}</td><td>${o.gaA.toFixed(2)}</td><td>${o.gdA.toFixed(2)}</td></tr>
        <tr><td><b>After (coach)</b></td><td>${o.ptsB.toFixed(2)}</td><td>${o.gfB.toFixed(2)}</td><td>${o.gaB.toFixed(2)}</td><td>${o.gdB.toFixed(2)}</td></tr></table></div>
      <p style="font-size:9px;margin-top:6px">${verdict}</p>
      <p class="dim" style="font-size:7px;line-height:1.9">“Clear” means the change is more than twice the random swing between matches, “likely” more than 1.2 times. The test matches are played by the computer on both sides, so they show how your team plays the instruction when the computer controls it; your own control is not simulated.</p>`;
  }
  const coachDraw = () => { const e = $('#co-out'); if (e && App.view === 'coach') e.innerHTML = coachOutHTML(); };
  function coachTest() {
    if (COACH.running || !COACH.read) return;
    const st = D(); if (!st.squad.slots.every(Boolean)) { toast('Fill your whole XI first.', 'bad'); return; }
    const items = COACH.read.items.filter(i => !i.form), K = Coach.merge(items);
    if (Coach.empty(K)) { toast('Nothing to simulate in that instruction.', 'bad'); return; }
    const home = { name: st.clubName, short: 'RFC', cards: State.matchCards() }, spec = myTac(), n = COACH.n, half = 90, opps = [], sty = [];
    for (let k = 0; k < n; k++) { opps.push(Engine.buildOpponent(COACH.opp)); sty.push(pickStyle('auto')); }
    const base = [], co = []; let i = 0;
    COACH.running = true; COACH.proof = null; COACH.prog = '0/' + n * 2; coachDraw();
    const step = () => {
      if (!COACH.running) return;
      if (i >= n * 2) { COACH.running = false; COACH.proof = { cmp: Coach.compare(COACH.read.items, base, co, half), opp: COACH.opp, samples: Rec.samples(COACH.recs || []) }; coachDraw(); return; }
      const k = i % n, isCo = i >= n;
      try { (isCo ? co : base).push(Engine.simulate(home, opps[k], { halfSeconds: half, styles: [spec, sty[k]], seed: 7000 + k, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], coach: isCo ? [K, null] : undefined })); }
      catch (e) { COACH.running = false; toast('Test failed: ' + e.message, 'bad'); coachDraw(); return; }
      i++; COACH.prog = i + '/' + n * 2; coachDraw(); setTimeout(step, 20);
    };
    setTimeout(step, 30);
  }
  function bindCoach() {
    const t = $('#co-text'); if (t) t.addEventListener('input', () => { COACH.text = t.value; });
    [['#co-opp', 'opp'], ['#co-n', 'n']].forEach(([id, k]) => { const e = $(id); if (e) e.addEventListener('change', () => { COACH[k] = k === 'n' ? +e.value : e.value; }); });
    if (COACH.running || COACH.proof) coachDraw();
  }
  const COACH_EG = ['press higher and play wider', 'fullbacks overlap, wingers cut inside, fewer long shots', 'sit deep and counter attack, keeper plays out from the back', 'keep possession with short passes, striker drops deep', 'tackle less aggressively and stay compact', 'play 4-4-2 and push the defensive line up'];
  VIEWS.coach = function () {
    if (COACH.recs == null) loadRecs();
    const recs = COACH.recs || [], samples = Rec.samples(recs), cur = D().coach, R = COACH.read;
    const tend = Rec.tendencies(samples);
    const autoPanel = `<div class="px"><h2>Auto coach in matches</h2><p class="dim" style="font-size:8px;line-height:1.9">When it is on, the coach watches the score, the shots and the clock in your own Kick Off, League and Top 5 matches and changes your tactic by itself (for example more attack when you are losing late, deeper when you lead). You can still change it yourself with the Tactics button or keys 1-9. Every change is shown on the match and saved in the recording.</p><div class="row mt"><button class="btn ${D().autoCoach ? 'g' : ''}" data-act="coach-auto">${D().autoCoach ? 'Auto coach: ON' : 'Auto coach: OFF'}</button></div>${(() => { const ch = recs.filter(r => r.auto && r.auto.length).slice(0, 3); return ch.length ? '<div class="mt"><h3>Recent changes by the coach</h3>' + ch.map(r => '<div class="dim" style="font-size:8px;line-height:1.9;margin-top:4px">' + esc(r.home + ' ' + (r.score ? r.score[0] + '-' + r.score[1] : '') + ' ' + r.away) + ': ' + r.auto.map(a => esc((a.min != null ? a.min + "' " : '') + a.label)).join(' · ') + '</div>').join('') + '</div>' : ''; })()}</div>`;
    const active = cur && cur.on ? `<div class="px"><h2>The coach is on</h2><p class="gold" style="font-size:9px;line-height:1.9">“${esc(cur.text)}”</p><p class="dim" style="font-size:8px;line-height:1.9">${Coach.describe(cur.knobs).map(esc).join(' · ') || 'Formation only'}</p>
        <p class="dim" style="font-size:7px;line-height:1.9">Used in Kick Off, League, Top 5, Quick Sim and the Tactic Lab. Not in online or casual matches.</p>
        <div class="row mt"><button class="btn r" data-act="coach-off">Turn the coach off</button></div></div>` : '';
    const readHTML = !R ? '' : `<div class="mt"><h3>What I understood</h3>${R.items.length ? R.items.map(it => `<div class="mt" style="padding:6px;border:1px solid #334"><b class="gold">${esc(it.name)}</b> <span class="dim" style="font-size:8px">“${esc(it.clause)}”</span>
        <p style="font-size:8px;line-height:1.8;margin:4px 0 0">${it.form ? 'Switches your formation to ' + esc(it.form.split('').join('-')) + '.' : it.note ? esc(it.note) : Coach.describe(it.eff).map(esc).join(' · ')}</p></div>`).join('') : '<p class="bad" style="font-size:9px">I did not recognise any instruction.</p>'}
        ${R.unknown.length ? `<p class="dim" style="font-size:8px;line-height:1.9">I did not understand: ${R.unknown.map(u => '“' + esc(u) + '”').join(', ')}. Try words like press, line, wide, cross, short passes, long balls, counter, shoot, tackle, man-mark, or a position with a job (“striker drops deep”).</p>` : ''}</div>
      ${R.items.length ? `<div class="row mt" style="flex-wrap:wrap;gap:8px"><span><label>Test against</label><select id="co-opp">${Object.entries(Engine.DIFFICULTY).map(([k, d]) => `<option value="${k}" ${COACH.opp === k ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></span>
        <span><label>Matches</label><select id="co-n">${[8, 12, 20, 30].map(n => `<option ${COACH.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span></div>
        <div class="row mt"><button class="btn c" data-act="coach-test" ${COACH.running ? 'disabled' : ''}>Prove it with a simulation</button><button class="btn g" data-act="coach-apply">Apply to my team</button></div>` : ''}`;
    const coachPanel = `<div class="px"><h2>AI Coach</h2><p class="dim" style="font-size:8px;line-height:1.9">Tell your team how to play, in your own words. The coach reads it, changes the tactic and the positions' roles, and can prove with simulated matches (and your own recorded matches) that the team really plays that way. It is a rule-based reader built into the game, not a chat bot: it shows you exactly what it understood and what it did not.</p>
      <textarea id="co-text" rows="3" style="width:100%;box-sizing:border-box;font:inherit;padding:8px;background:#0b1020;color:#fff;border:2px solid #334" placeholder="e.g. press higher, fullbacks overlap, fewer long shots, keeper plays out from the back">${esc(COACH.text)}</textarea>
      <div class="row mt" style="flex-wrap:wrap;gap:6px">${COACH_EG.map(t => `<button class="btn sm" data-act="coach-ask" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="row mt"><button class="btn y" data-act="coach-read">Read it</button></div>
      ${readHTML}<div id="co-out" class="mt">${coachOutHTML()}</div></div>`;
    const sugPanel = `<div class="px"><h2>The coach's notes on how you play</h2>${tend.length ? tend.map(t => `<div class="mt" style="padding:6px;border:1px solid #334"><b>${esc(t.text)}</b><p class="dim" style="font-size:8px;line-height:1.8;margin:3px 0">${esc(t.ev)}</p>${t.ask ? `<button class="btn sm" data-act="coach-ask" data-t="${esc(t.ask)}">Coach this: “${esc(t.ask)}”</button>` : ''}</div>`).join('') : `<p class="dim" style="font-size:8px;line-height:1.9">${recs.length ? 'Nothing stands out yet. Play a few more matches.' : 'Play a match with your own team (Kick Off, League or Top 5) and the game records it. The notes and numbers appear here, based on what you really did.'}</p>`}</div>`;
    const metIds = ['pass', 'short', 'long', 'fwd', 'wing', 'cross', 'thru', 'shot', 'far', 'box', 'conv', 'skill', 'tk', 'tkw', 'foul', 'wonHigh', 'lostOwn', 'line', 'width', 'poss', 'gf', 'ga', 'sh', 'shA'];
    const styleTbl = samples.length ? `<div class="px"><h2>How you play · last ${samples.length} recorded match${samples.length > 1 ? 'es' : ''}</h2><table class="list">${metIds.map(id => { const v = Rec.mean(id, samples); if (v == null) return ''; const bar = Rec.MET[id].pct ? `<span style="display:inline-block;height:6px;width:${Math.round(v * 100)}px;background:#ffd400"></span>` : ''; return `<tr><td>${esc(Rec.MET[id].name)}</td><td><b>${Rec.fmt(id, v)}</b> ${bar}</td></tr>`; }).join('')}</table>
      <p class="dim" style="font-size:7px;line-height:1.9">Counts are scaled to 90 s halves so matches of any length compare.</p></div>` : '';
    const when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const recHTML = recs.length ? recs.map(r => `<div class="px mt"><div class="row between" style="flex-wrap:wrap;gap:6px"><b>${esc(r.tag)} · ${esc(r.home)} ${r.score[0]}-${r.score[1]} ${esc(r.away)}</b><span class="dim" style="font-size:8px">${when(r.ts)}${r.coach ? ' · coach on' : ''}${r.ended ? '' : ' · quit early'}</span></div>
        ${r.clips.length ? `<div class="row mt" style="flex-wrap:wrap;gap:6px">${r.clips.map((c, i) => `<button class="btn sm" data-act="rec-clip" data-id="${r.id}" data-i="${i}">▶ ${esc(c.label)}</button>`).join('')}</div>` : '<p class="dim" style="font-size:8px">No highlight moments in this one.</p>'}
        <div class="row mt">${r.clips.length ? `<button class="btn y" data-act="rec-reel" data-id="${r.id}">▶ Play the highlight reel</button>` : ''}<button class="btn sm r" data-act="rec-del" data-id="${r.id}">Delete</button></div>
        ${r.saved === false ? '<p class="dim" style="font-size:7px">Browser storage is blocked: this recording lasts until you close the page.</p>' : ''}</div>`).join('')
      : `<div class="px mt"><p class="dim" style="font-size:8px;line-height:1.9">No recordings yet. Every Kick Off, League, Playoff and Top 5 match you play with your own team is recorded automatically (a few KB: the match set-up and your button presses), and the best moments are picked: goals, saves, skill moves that led to a shot, woodwork, shots on target and big tackles. Online, casual and Testing Ground matches are not recorded.</p></div>`;
    return `<h1>Coach &amp; Highlights</h1>
      <div class="grid cols-2"><div>${active}${autoPanel}${coachPanel}</div><div>${sugPanel}${styleTbl}</div></div>
      ${playersPanel(recs)}<div class="mt">${digestBanner()}<h2>Highlights</h2><p class="dim" style="font-size:8px;line-height:1.9">Every ${DIGEST_N} matches the game also cuts a 3-game highlight reel. Highlights are not videos: the game plays the match again from its recording, exactly as it happened, and cuts to the best moments (slow motion around the key moment). The newest 12 matches are kept in this browser.</p>${COACH.recs == null ? '<p class="dim">Loading...</p>' : recHTML}</div>`;
  };
  /* v113: highlights and improvement requests for each player. The match recorder counts what every player did (passes, shots, tackles, fouls...); the clips carry the player's name. */
  const clipPlayer = c => c.p || ((/ · (.+?)(?: denies | wins |\s\(|,|$)/.exec(c.label || '') || [])[1] || null);
  function playerAgg(recs) {
    const M = {};
    recs.forEach(r => {
      (r.pl || []).forEach(x => { const a = M[x.n] || (M[x.n] = { n: x.n, games: 0, c: {}, clips: [], pos: x.pos, ovr: x.ovr, id: x.id, ts: 0 }); a.games++; Object.keys(x.c).forEach(k => { a.c[k] = (a.c[k] || 0) + x.c[k]; }); if (r.ts >= a.ts) { a.ts = r.ts; a.pos = x.pos; a.ovr = x.ovr; a.id = x.id; } });
      (r.clips || []).forEach((c, i) => { const nm = clipPlayer(c); if (!nm) return; const a = M[nm] || (M[nm] = { n: nm, games: 0, c: {}, clips: [], pos: null, ovr: null, id: null, ts: 0 }); a.clips.push({ id: r.id, i, label: c.label }); });
    });
    return Object.values(M).sort((x, y) => (y.c.goal || 0) - (x.c.goal || 0) || y.clips.length - x.clips.length || (y.c.shot || 0) - (x.c.shot || 0) || x.n.localeCompare(y.n));
  }
  const KEYSTATS = { GK: ['gkDiving', 'gkHandling', 'gkReflexes', 'gkPositioning', 'gkKicking'], CB: ['standingTackle', 'interceptions', 'defAwareness', 'strength', 'headingAccuracy', 'slidingTackle'], FB: ['standingTackle', 'interceptions', 'crossing', 'sprintSpeed', 'stamina', 'defAwareness'], DM: ['standingTackle', 'interceptions', 'defAwareness', 'shortPassing', 'strength'], CM: ['shortPassing', 'vision', 'ballControl', 'longPassing', 'stamina'], AM: ['vision', 'shortPassing', 'dribbling', 'ballControl', 'longShots'], W: ['dribbling', 'crossing', 'acceleration', 'sprintSpeed', 'finishing'], ST: ['finishing', 'positioning', 'shotPower', 'ballControl', 'headingAccuracy'] };
  const STAT_NAME = k => k.replace(/^gk/, 'GK ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, ch => ch.toUpperCase());
  function squadItemByName(name) { const st = D(); for (let i = 0; i < st.squad.slots.length; i++) { const id = st.squad.slots[i]; if (!id) continue; const c = State.card(id); if (c && c.name === name) return { id, slot: i, card: c }; } return null; }
  /** Plain-English change requests for one player, from what he did in the recorded matches and his card. Each can carry a role to set or a sentence for the coach. */
  function playerAdvice(a) {
    const out = [], it = squadItemByName(a.n), c = it && it.card, sub = (c && c.sub) || {}, g = RUT.roleGroup(a.pos || (c && c.position) || 'CM'), n = Math.max(1, a.games), x = k => a.c[k] || 0;
    const role = key => { const r = RUT.ROLE_BY[key]; return r && it && RUT.roleFits(r, RUT.roleGroup(State.FORMATION[it.slot])) ? key : null; };
    const add = (title, why, o) => out.push(Object.assign({ title, why }, o || {}));
    if (x('shot') >= 4 && x('far') / x('shot') >= 0.5) add('Takes too many long shots', x('far') + ' of his ' + x('shot') + ' shots were from far out' + (sub.longShots != null ? ' (Long Shots ' + sub.longShots + ', Finishing ' + sub.finishing + ')' : '') + '. Closer shots score far more often.', { ask: 'fewer long shots', role: g === 'ST' ? role('st-poach') : g === 'AM' ? role('am-sh') : g === 'W' ? role('w-inv') : null });
    if (g === 'ST' && a.games >= 2 && x('shot') / n < 1.5) add('Rarely gets a shot away', 'Only ' + x('shot') + ' shot' + (x('shot') === 1 ? '' : 's') + ' in ' + a.games + ' matches. A runner behind the line or a poacher sees more of the ball in the box.', { ask: 'keep possession with short passes, striker drops deep', role: role('st-chn') || role('st-poach') });
    if (x('foul') >= 3 && x('foul') > x('tkw')) add('Gives away too many fouls', x('foul') + ' fouls against ' + x('tkw') + ' tackles won. Tell the team to tackle less and hold its shape.', { ask: 'tackle less aggressively and stay compact', role: g === 'CB' ? role('cb-lib') : g === 'DM' ? role('dm-hold') : null });
    if ((g === 'CB' || g === 'DM' || g === 'FB') && a.games >= 2 && x('tkw') / n < 0.5) add('Wins very few tackles', x('tkw') + ' clean tackle' + (x('tkw') === 1 ? '' : 's') + ' in ' + a.games + ' matches. A ball-winning role makes him step in and challenge.', { role: g === 'CB' ? role('cb-stop') : g === 'DM' ? role('dm-des') : role('fb-def'), ask: 'press higher and tackle more' });
    if ((g === 'W' || g === 'FB') && a.games >= 2 && x('cross') === 0) add('Never crosses', 'No crosses in ' + a.games + ' matches. A touchline role keeps him wide so he can deliver.', { role: g === 'W' ? role('w-trad') : role('fb-att'), ask: 'fullbacks overlap, wingers cut inside, fewer long shots' });
    if (x('skill') >= 4 && x('goal') + x('sot') === 0) add('Many skill moves, no end product', x('skill') + ' skill moves and no shot on target. Have the team pass more and keep the ball moving.', { ask: 'keep possession with short passes, striker drops deep' });
    if (g === 'GK' && x('save') >= 1) add('Saves', x('save') + ' save' + (x('save') === 1 ? '' : 's') + ' in ' + a.games + ' match' + (a.games === 1 ? '' : 'es') + '. A sweeper-keeper starts attacks, a shot-stopper stays on his line.', { role: role('gk-sweep') });
    const keys = KEYSTATS[g] || [], vals = keys.map(k => [k, sub[k]]).filter(v => v[1] != null).sort((p, q) => p[1] - q[1]);
    if (vals.length) add('Weakest key stat: ' + STAT_NAME(vals[0][0]) + ' ' + vals[0][1], 'His key stats for this position: ' + vals.map(v => STAT_NAME(v[0]) + ' ' + v[1]).join(', ') + '. An evolution or a chemistry style lifts it.', { nav: 'evo' });
    return { it, c, out };
  }
  const statLine = a => { const x = k => a.c[k] || 0, bits = []; if (x('goal')) bits.push(x('goal') + ' goal' + (x('goal') > 1 ? 's' : '')); if (x('shot')) bits.push(x('shot') + ' shots (' + x('sot') + ' on target, ' + x('far') + ' from far)'); if (x('pass')) bits.push(x('pass') + ' passes (' + x('thru') + ' through, ' + x('cross') + ' crosses)'); if (x('skill')) bits.push(x('skill') + ' skill moves'); if (x('tkw')) bits.push(x('tkw') + ' tackles won'); if (x('foul')) bits.push(x('foul') + ' fouls'); if (x('save')) bits.push(x('save') + ' saves'); if (x('post')) bits.push(x('post') + ' off the woodwork'); return bits.join(' · ') || 'Nothing counted yet'; };
  function playersPanel(recs) {
    const agg = playerAgg(recs).filter(a => a.games || a.clips.length);
    if (!agg.length) return '';
    return `<div class="px mt"><h2>Your players · highlights and change requests</h2><p class="dim" style="font-size:8px;line-height:1.9">What each player really did in your recorded matches. “Highlights” plays only his moments from the recordings. “Improve” gives change requests from his numbers: a role to try, a sentence for the coach, or the stat to work on. Matches recorded before this update have highlights but no counters.</p>
      <div style="overflow-x:auto"><table class="list"><tr><th>Player</th><th>Pos</th><th>Apps</th><th>G</th><th>Shots</th><th>On target</th><th>Passes</th><th>Skills</th><th>Tackles won</th><th>Fouls</th><th>Saves</th><th></th></tr>
      ${agg.slice(0, 16).map(a => `<tr><td><b>${esc(a.n)}</b>${a.ovr ? ' <span class="dim">' + a.ovr + '</span>' : ''}</td><td>${esc(a.pos || '')}</td><td>${a.games || '-'}</td><td>${a.c.goal || 0}</td><td>${a.c.shot || 0}${a.c.far ? ' <span class="dim">(' + a.c.far + ' far)</span>' : ''}</td><td>${a.c.sot || 0}</td><td>${a.c.pass || 0}</td><td>${a.c.skill || 0}</td><td>${a.c.tkw || 0}</td><td>${a.c.foul || 0}</td><td>${a.c.save || 0}</td>
        <td style="white-space:nowrap">${a.clips.length ? `<button class="btn sm y" data-act="pl-clips" data-n="${esc(a.n)}">▶ ${a.clips.length}</button> ` : ''}<button class="btn sm c" data-act="pl-improve" data-n="${esc(a.n)}">Improve</button></td></tr>`).join('')}</table></div></div>`;
  }
  function playerModal(name) {
    const a = playerAgg(COACH.recs || []).find(z => z.n === name); if (!a) return;
    const { it, c, out } = playerAdvice(a), nb = (a.games ? a.games + ' recorded match' + (a.games > 1 ? 'es' : '') : 'no counted matches yet');
    modal(`<h2>${esc(a.n)} <span class="dim">${esc(a.pos || (c && c.position) || '')}${a.ovr ? ' · ' + a.ovr : ''}</span></h2><p class="dim" style="font-size:8px;line-height:1.9">${esc(statLine(a))} · ${nb}</p>
      ${a.clips.length ? `<div class="row mt"><button class="btn y" data-act="pl-clips" data-n="${esc(a.n)}">▶ Watch his ${a.clips.length} highlight${a.clips.length > 1 ? 's' : ''}</button></div>` : '<p class="dim" style="font-size:8px">No highlight moments for him yet.</p>'}
      <h3 class="mt">Change requests</h3>${out.length ? out.map((o, i) => `<div class="mt" style="padding:6px;border:1px solid #334"><b class="gold">${esc(o.title)}</b><p class="dim" style="font-size:8px;line-height:1.8;margin:3px 0">${esc(o.why)}</p><div class="row" style="flex-wrap:wrap;gap:6px">
        ${o.role && it ? `<button class="btn sm g" data-act="pl-role" data-item="${it.id}" data-role="${o.role}" data-n="${esc(a.n)}">Set role: ${esc(RUT.ROLE_BY[o.role].name)}</button>` : ''}${o.ask ? `<button class="btn sm" data-act="pl-ask" data-t="${esc(o.ask)}">Ask the coach: “${esc(o.ask)}”</button>` : ''}${o.nav ? `<button class="btn sm" data-act="nav-close" data-v="${o.nav}">Open Evolutions</button>` : ''}</div></div>`).join('') : '<p class="dim" style="font-size:8px">Nothing to change: play a few more matches for firmer numbers.</p>'}
      ${it ? '' : '<p class="dim" style="font-size:7px;line-height:1.9">He is not in your current XI, so a role cannot be set here.</p>'}
      <div class="row mt"><button class="btn" data-act="close">Close</button></div>`);
  }
  function playerClips(name) {
    const list = []; (COACH.recs || []).forEach(r => { const idx = []; (r.clips || []).forEach((c, i) => { if (clipPlayer(c) === name) idx.push(i); }); if (idx.length) list.push({ id: r.id, idx }); });
    if (!list.length) { toast('No highlights for him yet.', 'bad'); return; }
    closeModal(); playList(list.slice(0, 6));
  }
  /** Highlight reel: build the same match, feed it the recorded inputs, simulate to each clip (not drawn) and play the clip. */
  async function playReel(id, only) {
    const meta = (COACH.recs || []).find(r => r.id === id); if (!meta) return;
    const idx = meta.clips.map((c, i) => i); playList([{ id, idx: only != null ? [only] : idx }]);
  }
  /** Play a list of [{id, idx:[clip numbers]}] one match after another (one match for a normal reel, three for the 3-game highlights). */
  async function playList(list) {
    if (App.match) return;
    if (COACH.recs == null) { try { COACH.recs = await Rec.list(); } catch (e) { COACH.recs = []; } }
    const items = [];
    for (const it of list) {
      const meta = (COACH.recs || []).find(r => r.id === it.id); if (!meta) continue;
      const clips = it.idx.map(i => meta.clips[i]).filter(Boolean); if (!clips.length) continue;
      items.push({ meta, clips });
    }
    if (!items.length) { toast('Those recordings are gone.', 'bad'); return; }
    const wrap = document.createElement('div'); wrap.className = 'match-wrap reel';
    wrap.innerHTML = `<div class="match-bar"><span></span><span></span><span><button class="btn sm" data-ract="cam">Camera: ${camLabel(App.camMode)}</button><button class="btn sm" data-ract="skip">Skip clip</button><button class="btn sm r" data-ract="close">Close</button></span></div><canvas class="game"></canvas><div class="reel-ov" id="reel-ov"></div>`;
    document.body.appendChild(wrap);
    const ov = wrap.querySelector('#reel-ov'), say = (h, cls) => { ov.className = 'reel-ov' + (cls ? ' ' + cls : ''); ov.innerHTML = h; };
    let m = null, k = 0, closed = false, gone = 0;
    const close = () => { closed = true; if (m) m.stop(); wrap.remove(); App.match = null; };
    const total = items.reduce((a, x) => a + x.clips.length, 0), before = n => items.slice(0, n).reduce((a, x) => a + x.clips.length, 0);
    async function runOne() {
      if (closed) return;
      const { meta, clips } = items[k], data = await Rec.get(meta.id);
      if (closed) return;
      if (!data) { gone++; if (++k < items.length) return runOne(); say(`<b>End of the highlights</b><div class="row" style="justify-content:center;margin-top:8px"><button class="btn r" data-ract="close">Close</button></div>`, 'end'); return; }
      const cfg = JSON.parse(data.snap); cfg.camera = App.camMode || 'tv';
      const old = wrap.querySelector('canvas'), cv = old.cloneNode(false); old.replaceWith(cv);
      m = new Engine.Match(cfg); m.recPlay(data.inputs, data.ax, data.tcl); App.match = m;
      const head = items.length > 1 ? esc(meta.tag) + ' · ' + esc(meta.home) + ' ' + meta.score[0] + '-' + meta.score[1] + ' ' + esc(meta.away) + '<br>' : '';
      m.reelStart(clips.map(c => ({ a: c.a, b: c.b, k: c.k })), {
        cue: i => say(head + 'Cueing highlight ' + (before(k) + i + 1) + ' of ' + total + '...', 'cue'),
        start: i => say(head + '<b>' + (before(k) + i + 1) + '/' + total + '</b> ' + esc(clips[i].label), 'lab'),
        done: () => {
          if (k + 1 < items.length) { m.stop(); k++; runOne(); return; }
          say(`<b>End of the highlights</b><div class="row" style="justify-content:center;margin-top:8px"><button class="btn y" data-ract="again">Watch again</button><button class="btn r" data-ract="close">Close</button></div>`, 'end');
        },
      });
      m.start(cv);
    }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-ract]'); if (!b) return; const a = b.dataset.ract;
      if (a === 'close') close();
      if (a === 'skip' && m) m.reelSkip();
      if (a === 'cam' && m) { App.camMode = m.nextCamera(); b.textContent = 'Camera: ' + camLabel(m.camMode); }
      if (a === 'again') { close(); playList(list); }
    });
    runOne();
  }
  function playDigest(id) {
    const g = (D().digests || []).find(x => x.id === id); if (!g) return;
    g.seen = true; State.save();
    const by = {}; g.picks.forEach(p => { (by[p.id] = by[p.id] || []).push(p.i); });
    playList(g.ids.filter(x => by[x]).map(x => ({ id: x, idx: by[x] })));
  }

  /* ------------------------------- PLAY --------------------------------- */
  VIEWS.play = function () {
    const ready = D().squad.slots.every(Boolean);
    const diffs = Object.entries(Engine.DIFFICULTY);
    return `<div class="grid cols-2"><div class="px"><h2>Kick Off</h2>
      <label>Opponent</label>
      <div class="row">${diffs.map(([k, d]) => `<button class="btn ${App.difficulty === k ? 'y' : ''}" data-act="diff" data-d="${k}">${esc(d.name)}<br><span style="font-size:7px">${d.lo}-${Math.min(d.hi, 91)} OVR</span></button>`).join('')}</div>
      <label>Half length (real seconds)</label>
      <select id="half-len">${[45, 90, 150, 240].map(s => `<option value="${s}" ${App.halfSeconds === s ? 'selected' : ''}>${s}s per half</option>`).join('')}</select>
      <label>Your tactic</label>
      <p class="dim" style="font-size:8px;line-height:1.9"><b>${esc(styleName(myTac()))}</b> · ${esc(styleBlurb(myTac()))} <a href="#" data-act="nav" data-v="tactics">Change it in Club → Tactics</a></p>
      <label>Opponent's tactic</label>
      <select id="sty-opp">${styleOptions(App.oppStyle, true)}</select>
      <p class="dim" style="font-size:8px;line-height:1.9">${App.oppStyle !== 'auto' ? esc(styleBlurb(App.oppStyle)) : esc(styleBlurb('auto'))}</p>
      <label><input type="checkbox" id="ko" ${App.knockout ? 'checked' : ''}> Knockout tie (draw → penalty shootout, ABAB + sudden death)</label>
      <div class="row mt">
        <button class="btn y" data-act="match" data-mode="play" ${ready ? '' : 'disabled'}>▶ Play (you control)</button>
        <button class="btn c" data-act="match" data-mode="watch" ${ready ? '' : 'disabled'}>Watch AI vs AI</button>
        <button class="btn y" data-act="match" data-mode="play" data-rush="1" ${ready ? '' : 'disabled'}>Rush 5v5 (you control)</button>
        <button class="btn c" data-act="match" data-mode="watch" data-rush="1" ${ready ? '' : 'disabled'}>Rush 5v5 Watch</button>
        <button class="btn" data-act="match" data-mode="sim" ${ready ? '' : 'disabled'}>Quick Sim</button>
      </div>
      <div class="mt cas-promo"><h3>Online Match · 2 players, 2 computers</h3><p class="dim" style="font-size:8px">Host a game and share the game code, or enter your friend's code, and play each other with your own club XI in 7v7.</p>
        <button class="btn y" data-act="nav" data-v="online">Play online</button></div>
            <div class="mt cas-promo"><h3>Casual Match · 2 players</h3><p class="dim" style="font-size:8px">Build two teams from any players in the game and play a friend on one keyboard or two gamepads. No coins, no DNF.</p>
        <button class="btn g" data-act="nav" data-v="casual">Set up a casual match</button></div>
      <div class="mt cas-promo"><h3>Testing Ground · 1 player</h3><p class="dim" style="font-size:8px">A huge empty pitch for you alone, or a full CPU team to play against (Opponent AI). Pick any player, then add cones, pressing defenders, attackers, a keeper or team-mates, and feed crosses to test everything. Live speed and strike read-out. No clock, fouls or rewards.</p>
        <button class="btn c" data-act="train">Open the testing ground</button></div>
      ${ready ? '' : '<p class="bad">Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.</p>'}
      <p class="dim" style="font-size:8px">Rewards: coins scale with opponent difficulty, result and goals. Evolving players progress only if they start.</p>
      </div>
      <div class="px"><h2>Controls</h2>
        <p style="font-size:8px;line-height:2.2">
        <span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> move · <span class="kbd">SHIFT</span> sprint<br>
        <span class="kbd">Z</span> pass · defending: standing tackle<br>
        <span class="kbd">X</span> shoot (↑/↓ aim) · defending: slide<br>
        <span class="kbd">C</span> through ball · defending: switch player<br>
        <span class="kbd">V</span> lob / long ball / cross · defending: hold for a team-mate to press<br>
        Skill moves on the ball (hold a direction): <span class="kbd">Q</span> or <span class="kbd">SPACE</span> the player's own signature dribble (3 s cooldown, better with higher Dribbling) · <span class="kbd">E</span> stepover · <span class="kbd">R</span> body feint. Pass goes to the team-mate you face; more power reaches further. Shots plant your feet and rise with power.<br>
        Hold any of them on the ball to fill the power bar: longer = harder, white tick = ideal pass weight.<br>
        Hold SHOOT (X or left click) and aim the arrow with A / D or the mouse: you stop and walk up to the shot, the longer you hold the harder it goes<br>
        Hold SHOOT, release to shoot · while holding: tap LOB = chip, THRU = finesse, both = low driven<br>
        <b>Team Connection</b> (two or more connected Team of the Year players): when its name shows, press <span class="kbd">Q</span> or <span class="kbd">SPACE</span> twice (phone: DRIBBLE twice). <b>Double tap PASS</b> = through ball. Mouse: left click shoots or tackles, right click passes or slides.<br>
        <span class="kbd">M</span> camera TV / wide / close · <span class="kbd">P</span> pause</p>
        <h3>PlayStyles+ on the pitch</h3>
        <p class="dim" style="font-size:8px;line-height:2">Rapid+ leaves a yellow trail · Finesse Shot+ curls with a cyan trail · Power Shot+ red streak · Pinged Pass+ laser line · Intercept+ blue ring · Bruiser+ CRUNCH! · Quick Step+ dust burst</p>
      </div></div>`;
  };
  /* Tactics: 3 bars (Attack / Midfield / Defence, 6 points) + 1 tactical trait, saved with the club (D().tactics). Other teams use a trait on its own. */
  const TT = () => Engine.TACTIC_TRAITS;
  const CLUB_GAIN = 3; let EARN = 1.3, INCOME = 5.7; State.onEcon = () => { EARN = State.earnK(); INCOME = 5.7 * State.coinK(); };      /* v484 (JODIO): three times more again */   // v421 (JODIO): 90% more income: every payout for playing (matches, leagues, tournaments, quests, rewards) is 1.9x what it was; card sales, fees and prices are unchanged
  const clubTac = () => { const d = D(), t = d.tactics || {}; const v = Engine.tacFix(t.a == null ? 2 : t.a, t.m == null ? 2 : t.m, t.d == null ? 2 : t.d); d.tactics = { a: v[0], m: v[1], d: v[2], trait: TT()[t.trait] ? t.trait : '' }; return d.tactics; };
  /* v210 (JODIO): FC 27 TACTICS (Club > Tactics). A tactical preset, the formation, a build-up style, a defensive approach with a line height, and a role
     + focus for every position on a pitch view, with a Team Tactical Analysis radar. Saved as D().fctac; D().tacMode picks FC 27 ('fc') or the classic points.
     fctac = { preset (shown; 'x' = Custom), base (the preset whose touches and default roles it keeps), bu, da, ln 0..99, man (line set by hand), roles {slot: 'fc-..:f'} } */
  const FCP = () => Engine.FC_PRESETS;
  const tacMode = () => 'fc';   // v214 (JODIO): FC 27 tactics are the only tactics
  const fcFromPreset = k => { const P = FCP()[k]; return { preset: k, base: k === 'x' ? 's' : k, bu: P.bu, da: P.da, ln: P.ln, man: false, roles: {} }; };
  const fcTac = () => { const d = D(); if (!d.fctac || !FCP()[d.fctac.preset]) d.fctac = fcFromPreset('s'); const t = d.fctac; t.roles = t.roles || {}; if (!FCP()[t.base]) t.base = t.preset === 'x' ? 's' : t.preset; return t; };
  const fcSpec = () => { const t = fcTac(); return Engine.tacSpec({ fc: { bu: t.bu, da: t.da, ln: t.ln, pr: t.base }, form: State.formationKey() || '' }); };
  const famTag = f => f === 2 ? '<em class="fam f2">++</em>' : f === 1 ? '<em class="fam f1">+</em>' : '';
  /* v215 (JODIO: tiles overlapped): every depth line of the formation gets its own evenly spaced row, and players in a row keep a minimum gap */
  function fcSpots(pts) {
    const ix = pts.map((p, i) => i).sort((a, b) => pts[a][0] - pts[b][0]), rows = [];
    ix.forEach(i => { const r = rows[rows.length - 1]; if (r && Math.abs(pts[i][0] - pts[r[0]][0]) < 5) r.push(i); else rows.push([i]); });
    const out = [], n = rows.length;
    rows.forEach((r, k) => {
      const y = n > 1 ? 91 - k * 82 / (n - 1) : 50;
      r.sort((a, b) => pts[a][1] - pts[b][1]);
      let xs = r.map(i => Math.max(10, Math.min(90, 4 + pts[i][1] / 68 * 92)));
      const gap = 21; if (xs.some((x, j) => j && x - xs[j - 1] < gap)) { const w = Math.min(82, (r.length - 1) * 26), mid = xs.reduce((a, b) => a + b, 0) / xs.length, c = Math.max(10 + w / 2, Math.min(90 - w / 2, mid)); xs = r.map((_, j) => r.length > 1 ? c - w / 2 + j * w / (r.length - 1) : c); }
      r.forEach((i, j) => { out[i] = [y, xs[j]]; });
    });
    return out;
  }
  /* v216 (JODIO, FC 27 role zones): the pitch is cut into a 6 x 8 grid of squares and each square is shaded by how often the player, in his
     role and focus, goes there: dark = a lot, light = rarely, empty = never. It reads the same tags the match AI uses (RUT.effectiveTags),
     so the picture matches how he really moves. In possession and out of possession are separate maps. */
  const ZC = 6, ZR = 8;
  function fcZones(i, key) {
    const pts = (Engine.FORMATIONS[State.formationKey()] || Engine.FORMATIONS['331']).pts, p = pts[i], c = State.squadCards()[i], pos = State.FORMATION[i];
    if (!p) return null;
    const tg = c ? RUT.effectiveTags(c, pos, key || State.slotRole(i)) : new Set(), h = t => tg.has(t), foc = String(key || State.slotRole(i) || '').split(':')[1] || 'b';
    const X = p[1] / 68 * 100, Y = Math.min(100, p[0] / 64 * 100), side = X < 40 ? -1 : X > 60 ? 1 : 0, gk = pos === 'GK';
    const map = att => RUT.zoneMap(X, Y, tg, foc, gk, att);
    return { att: map(true), def: map(false) };
  }
  const zoneCells = (g, mini) => g.map(v => { const l = v < 0.14 ? 0 : v < 0.35 ? 1 : v < 0.6 ? 2 : v < 0.82 ? 3 : 4; return `<i class="z${l}"></i>`; }).join('');
  const zoneGrid = (g, label, mini) => `<div class="fcz ${mini ? 'mini' : ''}"><div class="fcz-grid">${zoneCells(g)}</div>${label ? `<small>${label}</small>` : ''}</div>`;
  function fcPitchHTML() {
    const key = State.formationKey(), pts = (Engine.FORMATIONS[key] || Engine.FORMATIONS['331']).pts, cards = State.squadCards(), sp = fcSpots(pts);
    // v214 (JODIO's FC 27 screenshot): dark player tiles on the pitch: surname, role with ++/+, focus, position, and a rating dot
    return `<div class="fc-pitch fc27-pitch"><div class="fc27-lines"><i class="m"></i><i class="c"></i><i class="b"></i><i class="b t"></i><i class="g"></i><i class="g t"></i></div><div class="fc27-zones" id="fc-zones">${'<i></i>'.repeat(ZC * ZR)}</div><div class="fc27-zl" id="fc-zl">Hover or tap a player to see his zones</div>${pts.map((p, i) => {
      const c = cards[i], pos = State.FORMATION[i], r = RUT.ROLE_BY[State.slotRole(i)] || (c ? RUT.roleOf(c, pos) : null), fam = c && r && r.fc ? RUT.roleFam(c, r.key, pos) : 0;
      return `<button class="fc-mk fc27-mk" data-act="fc-role" data-i="${i}" data-z="${(fcZones(i) || { att: [] }).att.map(v => v.toFixed(2)).join(',')}" title="${esc((c ? c.name : 'Empty') + (r ? ' · ' + r.name : ''))}" style="top:${sp[i][0].toFixed(1)}%;left:${sp[i][1].toFixed(1)}%">${c ? `<u>${c.rating}</u>` : ''}<b>${esc(c ? c.name.split(' ').slice(-1)[0] : 'Empty')}</b><span>${esc(r ? r.name : 'Auto')}${famTag(fam)}</span><i>${esc(r && r.focusName ? r.focusName : '')}</i><small>${esc(pos)}</small></button>`;
    }).join('')}</div>`;
  }
  /** Team Tactical Analysis: six 0..100 scores from the built tactic and the roles on the pitch, with strengths and warnings. */
  function fcAnalysis() {
    const T = Engine.buildTactic(fcSpec()), cards = State.squadCards(), tags = [], fams = [];
    for (let i = 1; i < State.XI; i++) { const c = cards[i]; if (!c) continue; const pos = State.FORMATION[i], r = RUT.ROLE_BY[State.slotRole(i)] || RUT.roleOf(c, pos); tags.push(RUT.effectiveTags(c, pos, r && r.key)); fams.push(r && r.fc ? RUT.roleFam(c, r.key, pos) : 1); }
    const cnt = (...ks) => tags.reduce((a, q) => a + (ks.some(k => q.has(k)) ? 1 : 0), 0), cl = v => Math.round(Math.max(5, Math.min(99, v)));
    const v = {
      ATK: cl(28 + cnt('run', 'late', 'box', 'gun', 'chn') * 6 + T.counter * 10 + (T.runs - 2) * 6 + T.fbHigh * 1.2),
      DEF: cl(38 + cnt('hld', 'anc', 'stp', 'lib', 'rec', 'tck') * 6 - T.line * 1.2 + T.backFwd * 1.5 + (T.restGap - 4) * 2),
      WID: cl(15 + cnt('wid', 'wb', 'ovl', 'crs') * 9 - cnt('inv', 'ifb') * 6 + (T.width - 1) * 120 + T.cross * 15),
      END: cl(18 + (T.press - 1) * 12 + T.counterPress * 3 + cnt('wrk', 'dur', 'prs') * 6 - cnt('lzy') * 6),
      LEN: cl(55 - T.line * 1.4 + (T.runsFwd ? 12 : 0) - T.drop9 * 0.8 + T.backFwd * 1.2 - (T.squeeze || 0.75) * 10),
      BLD: cl(35 + (T.shortW - 1) * 40 + T.eager * 4 - (T.vert - 1) * 25 - (T.range - 1) * 25 + cnt('sfe', 'vis', 'bpl') * 4 + (T.pivot ? 8 : 0)),
    };
    const good = [], warn = [], none = fams.filter(f => f === 0).length, fit = fams.filter(f => f === 2).length;
    if (v.ATK >= 70) good.push(['Plenty Of Runners In Behind', 'Lots of players attack the space and the box.']); if (v.ATK < 32) warn.push(['Few Players Attack The Box', 'Chances will be rare: give a role an Attack focus.']);
    if (v.DEF >= 70) good.push(['Solid Defensive Block', 'Hard to play through, with cover behind the ball.']); if (v.DEF < 32) warn.push(['Exposed At The Back', 'A high line and few holders leave space behind.']);
    if (v.WID >= 65) good.push(['Stretches The Pitch', 'Width on both flanks pulls the defence apart.']); if (v.WID < 32) warn.push(['Lacking Wide Options', 'Nobody holds the width: add a Winger or Wingback.']);
    if (v.END >= 75) warn.push(['Energy Hungry', 'Players will tire late on: rotate or press less.']); if (v.END < 30) warn.push(['Team Hardly Breaks A Sweat', 'Little pressing: the other team can play freely.']); if (v.END >= 45 && v.END < 75) good.push(['Good Work Rate', 'They press and cover without running out of legs.']);
    if (v.LEN >= 72) warn.push(['Big Gaps Between The Lines', 'Forwards and defenders are far apart.']); if (v.LEN < 35) good.push(['Compact Shape', 'Short distances between the lines.']);
    if (v.BLD >= 68) good.push(['Patient Build-Up', 'Keeps the ball and moves it through the lines.']); if (v.BLD < 30) good.push(['Direct Play', 'Skips midfield to get forward fast.']);
    if (fit >= 4) good.push(['Players Suit Their Roles', fit + ' players are in their best role (++).']); if (none >= 2) warn.push(['Players Out Of Their Roles', none + ' players have no + in their role: tap them on the pitch.']);
    if (!good.length && !warn.length) good.push(['Well Balanced', 'No big strengths or weaknesses: a side that can do a bit of everything.']);
    return { v, good, warn };
  }
  function radarSVG(v) {
    const ks = Object.keys(v), cx = 120, cy = 104, R = 70, pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / ks.length; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const poly = f => ks.map((k, i) => pt(i, f(k)).map(x => x.toFixed(1)).join(',')).join(' ');
    return `<svg viewBox="0 0 240 210" class="fc-radar" role="img" aria-label="Team tactical analysis">${[0.25, 0.5, 0.75, 1].map(f => `<polygon points="${poly(() => R * f)}" fill="none" stroke="#3a4560"/>`).join('')}${ks.map((k, i) => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#3a4560"/>`; }).join('')}<polygon points="${poly(k => R * v[k] / 100)}" fill="rgba(255,212,0,.32)" stroke="#ffd400" stroke-width="2"/>${ks.map((k, i) => { const [x, y] = pt(i, R + 18); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="#e8ecf4" font-size="10" font-family="monospace" text-anchor="middle" dominant-baseline="middle">${k} ${v[k]}</text>`; }).join('')}</svg>`;
  }
  const FC_ICON = { x: '&#9881;', s: '&#9878;', w: '&#8644;', p: '&#9673;', c: '&#9889;', l: '&#10150;', h: '&#9650;', t: '&#10022;', b: '&#9638;' };
  function fcHTML() {
    const t = fcTac(), P = FCP(), B = Engine.FC_BUILD, Df = Engine.FC_DEF, fk = State.formationKey(), A = fcAnalysis(), ks = ['x'].concat(Object.keys(P).filter(k => k !== 'x'));
    const opt = (o, cur) => Object.entries(o).map(([k, x]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    return `<div class="fc27"><div class="fc27-head"><h2>Tactical Presets</h2><span>${ks.length - 1} Presets available.</span></div>
      <div class="fc27-body"><div class="fc27-side"><div class="fc27-list">${ks.map(k => `<button class="fc27-pre ${t.preset === k ? 'on' : ''}" data-act="fc-preset" data-k="${k}"><div><b>${esc(k === 'x' ? 'Custom' : P[k].name)}</b><p>${esc(k === 'x' ? 'Tactics that you have customised.' : P[k].blurb)}</p></div><em>${FC_ICON[k] || '&#9679;'}</em>${t.preset === k ? '<s>&#10003;</s>' : ''}</button>`).join('')}</div>
        <div class="fc27-edit"><label>Formation</label><select id="fc-form">${Object.entries(State.FORMS).map(([k, f]) => `<option value="${k}" ${k === fk ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
          <label>Build-Up Style</label><select id="fc-bu">${opt(B, t.bu)}</select><p>${esc(B[t.bu].blurb)}</p>
          <label>Defensive Approach</label><select id="fc-da">${opt(Df, t.da)}</select><p>${esc(Df[t.da].blurb)}</p>
          <label>Line Height <b id="fc-lnv">${t.ln}</b></label><input type="range" id="fc-ln" min="0" max="99" value="${t.ln}" ${t.man ? '' : 'disabled'}>
          <label class="fc-chk"><input type="checkbox" id="fc-man" ${t.man ? 'checked' : ''}> Manually Adjust Line</label></div></div>
        <div class="fc27-main"><h3>${esc(P[t.preset].name)}${t.preset === 'x' && t.base !== 's' ? ' <span>from ' + esc(P[t.base].name) + '</span>' : ''} <span>· ${esc((State.FORMS[fk] || {}).name || '')}</span></h3>${fcPitchHTML()}<p class="fc27-tip">Tap a player to change his role and focus. ++ = his best role there, + = a good fit.</p></div></div>
      <div class="fc27-an"><div><h3>Team Tactical Analysis</h3>${radarSVG(A.v)}</div><div>${A.good.map(([h, d]) => `<div class="fc-an good"><b>&#10003; ${esc(h)}</b><span>${esc(d)}</span></div>`).join('')}${A.warn.map(([h, d]) => `<div class="fc-an bad"><b>! ${esc(h)}</b><span>${esc(d)}</span></div>`).join('')}</div></div></div>`;
  }
  function fcRoleModal(i) {
    const c = State.squadCards()[i], pos = State.FORMATION[i], cur = State.slotRole(i), cb = cur && RUT.ROLE_BY[cur] ? RUT.ROLE_BY[cur].base : '';
    if (!c) { toast('Put a player in this position first.', 'bad'); return; }
    const cr = RUT.ROLE_BY[cur] || RUT.roleOf(c, pos), z = fcZones(i);
    modal(`<h1>${esc(pos)} · ${esc(c.name)}</h1>
      <div class="fcz-head"><div><b class="gold">${esc(cr ? cr.name : 'Auto')}${cr && cr.focusName ? ' · ' + esc(cr.focusName) : ''}</b><p class="dim">Where he goes in this role. Dark squares = he goes there a lot, light = rarely, empty = never.</p></div>
        ${z ? zoneGrid(z.att, 'In possession') + zoneGrid(z.def, 'Out of possession') : ''}</div>
      <p class="dim" style="font-size:8px;line-height:1.8">Pick a role, then its focus. ++ = his best role here, + = a good fit. The small map shows that role's zones.</p>${RUT.fcRolesIn(pos).map(r => { const fk = cb === r.key ? cur : r.key + ':' + (r.foc.includes('b') ? 'b' : r.foc[0]), mz = fcZones(i, fk); return `<div class="req fcz-role ${cb === r.key ? 'ok' : ''}">${mz ? zoneGrid(mz.att, '', true) : ''}<div><b>${esc(r.name)} ${famTag(RUT.roleFam(c, r.key, pos))}</b><p class="dim" style="font-size:8px;line-height:1.7">${esc(r.desc)}</p><div class="row">${r.foc.map(f => `<button class="btn sm ${cur === r.key + ':' + f ? 'y' : ''}" data-act="fc-set" data-i="${i}" data-k="${r.key}:${f}">${esc(RUT.FOCUS[f].name)}</button>`).join('')}</div></div></div>`; }).join('')}
      <div class="row mt"><button class="btn" data-act="fc-set" data-i="${i}" data-k="">Use the preset's role</button><button class="btn" data-act="close">Close</button></div>`, 'wide');
  }
  function fcBind() {
    const zg = $('#fc-zones'), zl = $('#fc-zl');
    if (zg) { const cells = zg.children, show = el => { const v = el ? el.dataset.z.split(',').map(Number) : []; for (let k = 0; k < cells.length; k++) { const x = v[k] || 0; cells[k].className = el ? 'z' + (x < 0.14 ? 0 : x < 0.35 ? 1 : x < 0.6 ? 2 : x < 0.82 ? 3 : 4) : ''; } if (zl) zl.textContent = el ? el.title + ' · in possession' : 'Hover or tap a player to see his zones'; document.querySelectorAll('.fc27-mk.zon').forEach(e => e.classList.remove('zon')); if (el) el.classList.add('zon'); };
      document.querySelectorAll('.fc27-mk').forEach(el => { el.addEventListener('mouseenter', () => show(el)); el.addEventListener('focus', () => show(el)); });
      zg.parentElement.addEventListener('mouseleave', () => show(null)); }
    const t = fcTac(), save = msg => { D().tacMode = 'fc'; State.save(); if (msg) toast(msg, 'good'); render(); };
    const on = (id, fn) => { const e = $(id); if (e) e.addEventListener('change', () => fn(e)); };
    on('#fc-pre', e => { const k = e.value, P = FCP()[k]; if (k === 'x') { t.preset = 'x'; return save(); } Object.assign(t, fcFromPreset(k)); if (P.form && State.FORMS[P.form] && P.form !== State.formationKey()) State.setFormation(P.form); save('Preset: ' + P.name); });
    on('#fc-form', e => { State.setFormation(e.value); t.preset = 'x'; save('Formation: ' + State.FORMS[e.value].name); });
    on('#fc-bu', e => { t.bu = e.value; t.preset = 'x'; save(); });
    on('#fc-da', e => { t.da = e.value; if (!t.man) t.ln = Engine.FC_DEF[e.value].ln; t.preset = 'x'; save(); });
    on('#fc-man', e => { t.man = e.checked; if (!t.man) t.ln = Engine.FC_DEF[t.da].ln; save(); });
    const ln = $('#fc-ln'); if (ln) { ln.addEventListener('input', () => { $('#fc-lnv').textContent = ln.value; }); ln.addEventListener('change', () => { t.ln = +ln.value; t.preset = 'x'; save(); }); }
  }
  const myTac = () => fcSpec();
  const styleOptions = (cur, auto) => (auto ? `<option value="auto" ${cur === 'auto' ? 'selected' : ''}>Auto (a random tactic)</option>` : '') + `<option value="balanced" ${cur === 'balanced' ? 'selected' : ''}>Balanced (no trait)</option>` + Object.entries(TT()).map(([k, t]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  const styleBlurb = k => k === 'auto' ? 'A random tactic every match.' : Engine.buildTactic(k).blurb;
  const styleName = k => Engine.buildTactic(k).name;
  const validStyle = k => k === 'balanced' || !!TT()[k] || /^[0-3]-[0-3]-[0-3]\|/.test(String(k)) || /^F[bscl][bdha]\d\d[a-z]/.test(String(k));
  const pickStyle = k => {
    if (k !== 'auto' && validStyle(k)) return k;
    const P = [[2, 2, 2], [3, 2, 1], [2, 3, 1], [1, 2, 3], [2, 1, 3], [1, 3, 2], [3, 1, 2], [2, 2, 1], [1, 2, 2]], ks = Object.keys(TT()), pt = P[Math.floor(Math.random() * P.length)];
    return pt.join('-') + '|' + ks[Math.floor(Math.random() * ks.length)];
  };
  function bindPlay() { const gm = $('#gm-mode'); if (gm) gm.addEventListener('change', () => { App.rushMode = gm.value === 'rush'; saveSet(); }); const so = $('#sty-opp'); if (so) so.addEventListener('change', () => { App.oppStyle = so.value; saveSet(); render(); });
    const s = $('#half-len'); if (s) s.addEventListener('change', () => { App.halfSeconds = +s.value; saveSet(); }); const k = $('#ko'); if (k) k.addEventListener('change', () => { App.knockout = k.checked; saveSet(); }); }

  const SKILL_MULT = { amateur: 0.6, semi: 0.8, pro: 1, world: 1.3, legendary: 1.6 };

  const gfxPref = () => { try { return localStorage.getItem('rut_gfx') || '3d'; } catch (e) { return '3d'; } };
  const gfxLabel = g => ({ auto: 'Auto', ultra: 'Ultra 1440p', '3d': 'Full 3D (WebGL)', high: 'High', med: 'Medium', low: 'Low', potato: 'Potato' }[g || (function () { try { return localStorage.getItem('rut_gfx'); } catch (e) { return null; } })() || '3d'] || 'Auto');
  const camLabel = mode => ({ fc: 'FC27', tv: 'TV', dyn: 'Dynamic', stadium: 'Stadium', wide: 'Wide', low: 'Touchline', close: 'Close', end: 'End to end' }[mode] || 'TV');
  const TEMPO = 0.9, ONLINE_TEMPO = 0.9, RUSH_TEMPO = 0.94, RUSH_PITCH = [120, 86];      // v460 (JODIO): slower, so you see what happens; every pitch has 50% more grass
  //                              // v316 (JODIO): matches you play run 20% faster; Rush is 5v5 on a small pitch
  function startMatch(mode) {
    if (App.rushOnce && mode !== 'sim') { App.rushOnce = false; mode = 'rush' + mode; }
    if (mode === 'rush' || mode === 'rushplay' || mode === 'rushwatch') { const st = D(), ra = Engine.buildOpponent(App.difficulty); runMatch({ tag: 'Rush 5v5', home: { name: st.clubName, short: 'RFC', cards: State.matchCards() }, away: ra, humans: mode === 'rushwatch' ? [] : [0], knockout: true, rush: true, pitch: RUSH_PITCH, halfSeconds: 60, noIntro: true, styles: [myTac(), pickStyle(App.oppStyle)], onEnd: res => finishMatch(res, ra), onQuit: quitMatch }); return; }
    const st = D();
    const home = { name: st.clubName, short: 'RFC', cards: State.matchCards() };
    const away = Engine.buildOpponent(App.difficulty), styles = [myTac(), pickStyle(App.oppStyle)];
    if (mode === 'sim') {
      const res = Engine.simulate(home, away, { halfSeconds: App.halfSeconds, knockout: App.knockout, styles, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], coach: [coachK(), null], train: [trainBoost(), null], plays: (D().plays || []).some(pl => pl.on) ? [playsCfg(), null] : undefined });
      playsLive({ planLog: res.plan });
      recordPlayerStats(res, away);
      finishMatch(res, away);
      return;
    }
    runMatch({
      tag: 'Kick Off', home, away, humans: mode === 'play' ? [0] : [], knockout: App.knockout, styles,
      onEnd: res => finishMatch(res, away),
      onQuit: quitMatch,
    });
  }


  /* ----------------------- STAFF & TRAINING (v118) ----------------------- */
  const SF = () => RUT.Staff, trainBoost = () => (RUT.Staff ? RUT.Staff.boost() : null);
  const AUTO = { running: false, prog: '', res: null, prev: null, n: 4, half: 60 };
  const sfStars = n => '<span class="gold">' + '★'.repeat(n) + '</span><span class="dim">' + '★'.repeat(5 - n) + '</span>';
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function sfCoachHTML(c) {
    const s = SF(), p = s.poolOf(c.id), st = s.STYLES[p.style], S0 = s.S(), now = Date.now(), max = s.perDay(c), head = S0.head === c.id;
    const left = max - c.used - (c.act ? 1 : 0), run = c.act;
    const btns = Object.entries(s.AREAS).map(([k, nm]) => `<button class="btn sm ${k === p.area ? 'y' : ''}" data-act="sf-train" data-id="${c.id}" data-area="${k}" ${run || left <= 0 ? 'disabled' : ''}>${nm}${k === p.area ? ' ★' : ''}</button>`).join(' ');
    return `<div class="px mt"><div class="row between"><b>${esc(p.name)}</b><span>${sfStars(p.stars)}${head ? ' <span class="good" style="font-size:8px">HEAD COACH</span>' : ''}</span></div>
      <p class="dim" style="font-size:8px;line-height:1.8">Plays <b>${esc(st.n)}</b> · prefers <b>${s.AREAS[p.area]}</b> (full gain; other areas half) · site: <b>${esc(p.site)}</b>, ${esc(p.drill)}</p>
      <p style="font-size:8px;margin:4px 0">Sessions today: <b>${c.used}</b> done${run ? ' + 1 running' : ''} of <b>${max}</b> · each +${s.gainOf(c, p.area).toFixed(1)} points in his area · fee <b>${fmt(s.feeOf(c.id))}c</b> per session</p>
      ${run ? `<div style="background:#1c2434;border:1px solid #556;height:10px"><div data-sfbar="${run.start}:${run.end}" style="height:100%;background:#ffd400;width:${Math.min(100, (now - run.start) / (run.end - run.start) * 100)}%"></div></div><p style="font-size:8px;margin:3px 0">Training ${esc(s.AREAS[run.area].toLowerCase())}: <b data-sfend="${run.end}">${mmss(run.end - now)}</b> left. It keeps running while you play.</p>` : ''}
      <div class="row mt" style="flex-wrap:wrap;gap:4px">${btns}</div>
      <div class="row mt" style="flex-wrap:wrap;gap:4px">${run ? `<button class="btn sm y" data-act="sf-watch" data-id="${c.id}">Watch the drill</button>` : ''}<button class="btn sm ${c.auto ? 'g' : ''}" data-act="sf-auto" data-id="${c.id}">Run all day: ${c.auto ? 'ON' : 'OFF'}</button>
        <button class="btn sm c" data-act="sf-style" data-id="${c.id}">Use ${esc(st.n)} setup now</button><button class="btn sm ${head ? 'g' : ''}" data-act="sf-head" data-id="${c.id}">${head ? 'Head coach' : 'Make head coach'}</button><button class="btn sm r" data-act="sf-fire" data-id="${c.id}">Release</button></div></div>`;
  }

  /* ---- v119: live drill simulation of your XI while a coach trains them (a picture of the session, stars set the quality) ---- */
  let drillRAF = 0;
  function drillView(coachId) {
    const s = SF(), S0 = s.S(), c = S0.coaches.find(x => x.id === coachId); if (!c || !c.act) { toast('That coach is not training right now.', 'bad'); return; }
    const p = s.poolOf(coachId), st = p.stars, area = c.act.area, W = 640, H = 380;
    const xi = State.squadCards().map((cd, i) => cd ? { cd, i, pos: State.FORMATION[i], nm: cd.name.split(' ').slice(-1)[0].toUpperCase().slice(0, 9), r: cd.rating } : null).filter(Boolean);
    const isA = q => /^(ST|CF|LW|RW|CAM|LM|RM)$/.test(q.pos), isD = q => /^(CB|LB|RB|LWB|RWB)$/.test(q.pos), isG = q => q.pos === 'GK';
    let grp = area === 'att' ? xi.filter(isA) : area === 'def' ? xi.filter(isD) : area === 'gk' ? xi.filter(q => isG(q) || isA(q)) : xi.filter(q => !isA(q) && !isD(q) && !isG(q));
    if (grp.length < 3) grp = xi.filter(q => !isG(q));
    const gk = xi.find(isG) || xi[0], tempo = 0.8 + 0.12 * st, skill = 0.05 * st;       // stars: faster drills, cleaner execution
    const extra = st >= 4 ? 2 : st >= 2 ? 1 : 0, rng = Math.random;
    const wrap = document.createElement('div'); wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(5,8,20,.93);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px';
    wrap.innerHTML = `<div style="font-size:11px"><b>${esc(p.name)}</b> ${sfStars(st)} · ${esc(p.site)} · <span class="gold">${esc(s.AREAS[area])} drill: ${esc(p.drill)}</span></div>
      <canvas width="${W}" height="${H}" style="max-width:96vw;max-height:60vh;border:2px solid #556;background:#1e7a34"></canvas>
      <div id="dr-stat" style="font-size:9px;line-height:1.8;text-align:center"></div>
      <div style="font-size:8px" class="dim">Tempo x${tempo.toFixed(2)}, execution +${Math.round(skill * 100)}% and ${extra ? extra + ' extra defender(s) / ball(s)' : 'a basic set-up'} come from the coach's ${st} star${st > 1 ? 's' : ''}. This is a picture of the session; the real gain is the points the session pays when its 5 minutes are up.</div>
      <div class="row"><span style="font-size:9px">Session: <b id="dr-left"></b> left</span><button class="btn r" id="dr-close">Close</button></div>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('canvas'), g = cv.getContext('2d'), stat = wrap.querySelector('#dr-stat'), left = wrap.querySelector('#dr-left');
    const mk = (q, x, y, col) => ({ q, x, y, tx: x, ty: y, col: col || '#2a6bd6' });
    const T = { ok: 0, bad: 0, goals: 0, saves: 0, shots: 0 };
    let ents = [], ball = { x: W / 2, y: H / 2, fx: 0, fy: 0, tx: W / 2, ty: H / 2, t: 1, arc: 0 }, beat = 0, holder = 0, label = '';
    const kick = (tx, ty, dur, arc) => { ball.fx = ball.x; ball.fy = ball.y; ball.tx = tx; ball.ty = ty; ball.t = 0; ball.dur = dur / tempo; ball.arc = arc || 0; };
    const ok = (q, base) => rng() < Math.min(0.97, base + skill + (q.r - 70) * 0.004);
    if (area === 'mid' || area === 'def' && false) {
      const n = Math.min(8, Math.max(4, grp.length)), cx = W / 2, cy = H / 2, R = 120;
      ents = grp.slice(0, n).map((q, i) => { const a = i / n * Math.PI * 2; return mk(q, cx + R * Math.cos(a), cy + R * Math.sin(a) * 0.75); });
      for (let i = 0; i < 1 + extra; i++) ents.push(Object.assign(mk({ nm: 'PRESS', r: 70 }, cx, cy, '#d63a3a'), { def: 1 }));
      holder = 0; ball.x = ents[0].x; ball.y = ents[0].y; label = 'Rondo: keep the ball against ' + (1 + extra) + ' presser(s)';
    } else if (area === 'def') {
      const n = Math.min(5, grp.length); ents = grp.slice(0, n).map((q, i) => mk(q, 140, 70 + i * (H - 140) / Math.max(1, n - 1)));
      ents.push(Object.assign(mk({ nm: 'BALL', r: 70 }, 480, H / 2, '#d63a3a'), { att: 1 })); for (let i = 0; i < extra; i++) ents.push(Object.assign(mk({ nm: 'RUN', r: 70 }, 520, 100 + i * 180, '#d63a3a'), { att: 1 }));
      label = 'Defensive shape: hold the line as the ball moves';
    } else {
      ents = grp.slice(0, 5).map((q, i) => mk(q, 330 + (i % 3) * 50, 100 + (i % 2) * 180)); ents.push(Object.assign(mk(gk.q || gk, 40, H / 2, '#e0b400'), { gk: 1 }));
      for (let i = 0; i < extra; i++) ents.push(Object.assign(mk({ nm: 'DEF', r: 70 }, 150, 120 + i * 140, '#d63a3a'), { def: 1 }));
      label = area === 'gk' ? 'Shot stopping: ' + (st >= 4 ? 'two balls at once' : 'one shot at a time') : 'Finishing: cross, shoot, rebound';
    }
    let last = performance.now(), acc = 0, shooter = 0;
    function doBeat() {
      if (area === 'mid') {
        const f = ents[holder], cands = ents.filter(e => !e.def && e !== f), to = cands[Math.floor(rng() * cands.length)], pr = ents.filter(e => e.def);
        const pass = ok(f.q, 0.72 - 0.06 * pr.length);
        if (pass) { T.ok++; holder = ents.indexOf(to); kick(to.x, to.y, 0.55); } else { T.bad++; const d = pr[0]; kick(d.x, d.y, 0.5); setTimeout(() => { if (ents.indexOf(to) >= 0) { ball.x = to.x; ball.y = to.y; holder = ents.indexOf(to); } }, 700 / tempo); }
        pr.forEach(d => { d.tx = (pass ? to.x : d.x) + (rng() - 0.5) * 60; d.ty = (pass ? to.y : d.y) + (rng() - 0.5) * 60; });
      } else if (area === 'def') {
        const b = ents.filter(e => e.att), tgt = b[Math.floor(rng() * b.length)], by = 40 + rng() * (H - 80);
        tgt.tx = 380 + rng() * 220; tgt.ty = by; const d = ents.filter(e => !e.att);
        d.forEach((e, i) => { const hold = ok(e.q, 0.78); e.tx = 140 + (tgt.tx > 480 ? 40 : 0) + (hold ? 0 : 30); e.ty = 70 + (by - 40) * 0.5 + i * (H - 200) / Math.max(1, d.length - 1) + (hold ? 0 : (rng() - 0.5) * 70); });
        const held = d.filter(e => Math.abs(e.tx - d[0].tx) < 20).length >= d.length - 1; if (held) T.ok++; else T.bad++;
        kick(tgt.tx, tgt.ty, 0.7);
      } else {
        const sh = ents.filter(e => !e.gk && !e.def)[shooter++ % Math.max(1, ents.filter(e => !e.gk && !e.def).length)], G = ents.find(e => e.gk) || ents[0];
        sh.tx = 330 + rng() * 60; sh.ty = 90 + rng() * 200; T.shots++;
        const on = ok(sh.q, 0.62), save = ok(G.q, 0.46 + 0.02 * (st - 3));
        const gy = H / 2 + (rng() - 0.5) * 120; kick(25, on ? gy : (rng() < 0.5 ? 60 : H - 60), 0.55, 18);
        setTimeout(() => { if (!on) { T.bad++; return; } if (save) { T.saves++; G.ty = Math.max(70, Math.min(H - 70, gy)); } else { T.goals++; G.ty = gy > H / 2 ? H / 2 - 60 : H / 2 + 60; } T.ok++; }, 520 / tempo);
        setTimeout(() => { G.ty = H / 2; }, 1500 / tempo);
      }
    }
    function frame(now) {
      if (!document.body.contains(wrap)) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; acc += dt * tempo;
      if (acc > (area === 'gk' ? 1.0 : area === 'att' ? 1.5 : 0.95)) { acc = 0; doBeat(); }
      ents.forEach(e => { const k = Math.min(1, dt * 4.5 * tempo); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; });
      if (ball.t < 1) { ball.t = Math.min(1, ball.t + dt / ball.dur); ball.x = ball.fx + (ball.tx - ball.fx) * ball.t; ball.y = ball.fy + (ball.ty - ball.fy) * ball.t; }
      g.clearRect(0, 0, W, H); g.fillStyle = '#1e7a34'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'; g.fillRect(i * W / 8, 0, W / 8, H); }
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.strokeRect(6, 6, W - 12, H - 12);
      if (area === 'att' || area === 'gk') { g.strokeRect(6, H / 2 - 110, 110, 220); g.strokeRect(6, H / 2 - 36, 40, 72); g.fillStyle = '#fff'; g.fillRect(2, H / 2 - 26, 6, 52); }
      if (area === 'mid') { g.beginPath(); g.arc(W / 2, H / 2, 125, 0, 7); g.stroke(); }
      ents.forEach(e => { g.fillStyle = e.col; g.beginPath(); g.arc(e.x, e.y, 13, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.font = '9px monospace'; g.textAlign = 'center'; g.fillText(e.q.nm || '', e.x, e.y - 18); if (e.q.r && !e.def && !e.att) { g.fillStyle = '#ffd400'; g.fillText(e.q.r, e.x, e.y + 4); } });
      const bz = Math.sin(ball.t * Math.PI) * ball.arc; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(ball.x, ball.y + 3, 6, 3, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y - bz, 6, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
      const tot = T.ok + T.bad;
      stat.innerHTML = `<b>${esc(label)}</b><br>` + (area === 'att' || area === 'gk' ? `Shots ${T.shots} · goals <b class="good">${T.goals}</b> · saved ${T.saves} · off target ${T.shots - T.goals - T.saves < 0 ? 0 : T.shots - T.goals - T.saves}` : `Clean: <b class="good">${T.ok}</b> · errors <b class="bad">${T.bad}</b>${tot ? ' · ' + Math.round(T.ok / tot * 100) + '%' : ''}`);
      const run = c.act; left.textContent = run ? mmss(run.end - Date.now()) : 'done';
      if (!run || run.end <= Date.now() && !S0.coaches.find(x => x.id === coachId).act) { left.textContent = 'done'; }
      drillRAF = requestAnimationFrame(frame);
    }
    wrap.querySelector('#dr-close').addEventListener('click', () => { cancelAnimationFrame(drillRAF); wrap.remove(); });
    drillRAF = requestAnimationFrame(frame);
  }


  /* v120: before / after test: your club against the same computer sides with the training boost off (before) and on (after) */
  const TT0 = { running: false, prog: '', res: null, n: 8, half: 90 };
  function trainTestHTML() {
    const r = TT0.res, s = SF(), b = s.boost();
    const row = (nm, o) => `<tr><td>${esc(nm)}</td><td>${o.w}-${o.d}-${o.l}</td><td>${(o.pts / o.n).toFixed(2)}</td><td>${(o.gf / o.n).toFixed(2)}</td><td>${(o.ga / o.n).toFixed(2)}</td><td>${(o.sh / o.n).toFixed(1)}</td></tr>`;
    const out = r ? `<table class="list"><tr><th></th><th>W-D-L</th><th>Pts/game</th><th>Goals for</th><th>Goals against</th><th>Shots</th></tr>${row('Before training (no boost)', r.a)}${row('After training (' + Object.entries(r.boost || {}).map(([k, v]) => s.AREAS[k][0] + ' +' + (v * 100).toFixed(1) + '%').join(' ') + ')', r.b)}</table>
      <p style="font-size:9px;margin-top:6px">${r.b.gf - r.b.ga > r.a.gf - r.a.ga ? '<span class="good">Training helps: goal difference per match ' + ((r.a.gf - r.a.ga) / r.a.n).toFixed(2) + ' before, ' + ((r.b.gf - r.b.ga) / r.b.n).toFixed(2) + ' after.</span>' : '<span class="gold">No clear gain in this sample (goal difference ' + ((r.a.gf - r.a.ga) / r.a.n).toFixed(2) + ' before, ' + ((r.b.gf - r.b.ga) / r.b.n).toFixed(2) + ' after). More sessions raise the boost; try more matches.</span>'} ${r.n} matches each, ${r.half}s halves, same opponents and seeds.</p>` : '';
    return `<div class="px mt"><h2>Training results: before and after</h2><p class="dim" style="font-size:8px;line-height:1.9">Plays your club against the same computer opponents twice, once with the training boost switched off (how you were before the coaches) and once with it on, and shows both side by side. ${b ? '' : 'Train first: there is no boost yet.'}</p>
      <div class="row mt" style="flex-wrap:wrap;gap:8px"><span><label>Matches</label><select id="tt-n">${[6, 8, 12, 20].map(n => `<option ${TT0.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span></div>
      <div class="row mt"><button class="btn y" data-act="tt-run" ${TT0.running || !b ? 'disabled' : ''}>${TT0.running ? 'Testing ' + esc(TT0.prog) : 'Run before / after test'}</button></div><div id="tt-out" class="mt">${out}</div></div>`;
  }
  function ttDraw() { if (App.view !== 'staff') return; const e = document.getElementById('tt-out'), d = document.createElement('div'); d.innerHTML = trainTestHTML(); const n = d.querySelector('#tt-out'), btn = document.querySelector('[data-act="tt-run"]'), nb = d.querySelector('[data-act="tt-run"]'); if (e && n) e.innerHTML = n.innerHTML; if (btn && nb) { btn.textContent = nb.textContent; btn.disabled = nb.disabled; } }
  function ttRun() {
    if (TT0.running) return;
    const d = D(); if (!d.squad.slots.every(Boolean)) { toast('Fill your whole XI first.', 'bad'); return; }
    const bo = trainBoost(); if (!bo) { toast('Train first: no boost yet.', 'bad'); return; }
    const n = $('#tt-n'); if (n) TT0.n = +n.value;
    const home = { name: d.clubName, short: 'RFC', cards: State.matchCards() }, opps = [], sty = [];
    for (let k = 0; k < TT0.n; k++) { opps.push(Engine.buildOpponent(App.difficulty)); sty.push(pickStyle('auto')); }
    const mk = () => ({ w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0, sh: 0, n: 0 }), A = mk(), B = mk(), jobs = []; for (let k = 0; k < TT0.n; k++) { jobs.push([k, 0]); jobs.push([k, 1]); }
    TT0.running = true; TT0.res = null; TT0.prog = '0/' + jobs.length; let q = 0; ttDraw();
    const step = () => {
      if (q >= jobs.length) { TT0.running = false; TT0.res = { a: A, b: B, n: TT0.n, half: TT0.half, boost: bo }; RUT.Staff.note('Before/after test: goal difference ' + ((A.gf - A.ga) / A.n).toFixed(2) + ' before, ' + ((B.gf - B.ga) / B.n).toFixed(2) + ' after'); ttDraw(); return; }
      const [k, on] = jobs[q], T = on ? B : A;
      try { const r = Engine.simulate(home, opps[k], { halfSeconds: TT0.half, styles: [myTac(), sty[k]], seed: 9100 + k, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], coach: [coachK(), null], train: [on ? bo : null, null] });
        const g = r.score[0] - r.score[1]; T.n++; T.gf += r.score[0]; T.ga += r.score[1]; T.sh += r.stats.shots[0]; if (g > 0) { T.w++; T.pts += 3; } else if (g < 0) T.l++; else { T.d++; T.pts++; } } catch (e) { TT0.running = false; toast('Test failed: ' + e.message, 'bad'); ttDraw(); return; }
      q++; TT0.prog = q + '/' + jobs.length; ttDraw(); setTimeout(step, 15);
    };
    setTimeout(step, 30);
  }

  function autoHTML() {
    const r = AUTO.res, pts = x => x.pts.toFixed(2);
    const tbl = r ? `<table class="list"><tr><th>Setup</th><th>W-D-L</th><th>Pts/game</th><th>Goal diff/game</th></tr>${r.rows.map(x => `<tr class="${x.best ? 'me' : ''}"><td>${esc(x.name)}${x.best ? ' ✔' : ''}</td><td>${x.w}-${x.d}-${x.l}</td><td>${pts(x)}</td><td>${x.gd.toFixed(2)}</td></tr>`).join('')}</table>
      <p style="font-size:9px;margin-top:6px"><span class="good">Applied: ${esc(r.title)}.</span> ${AUTO.n} matches of ${AUTO.half}s halves per setup, same opponents and seeds. ${AUTO.prev ? '<button class="btn sm" data-act="auto-undo">Undo, go back to my old setup</button>' : ''}</p>` : '';
    return `<div class="px mt"><h2>Auto setup: find everything for me</h2>
      <p class="dim" style="font-size:8px;line-height:1.9">One press tests all ${SF().STYLES.length} playbook systems (shape, tactic points and trait) with your real players in computer matches, then tries other point splits on the best one, and sets up your formation, tactic and the auto coach for you. Your coach's training boost is included. It needs a full XI and takes a moment; your old setup can be restored.</p>
      <div class="row mt" style="flex-wrap:wrap;gap:8px"><span><label>Matches per setup</label><select id="auto-n">${[3, 4, 6, 8].map(n => `<option ${AUTO.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span>
        <span><label>Half length</label><select id="auto-half">${[45, 60, 90].map(n => `<option value="${n}" ${AUTO.half === n ? 'selected' : ''}>${n}s</option>`).join('')}</select></span></div>
      <div class="row mt"><button class="btn y" data-act="auto-run" ${AUTO.running ? 'disabled' : ''}>${AUTO.running ? 'Testing ' + esc(AUTO.prog) : 'Find and set up my best tactics'}</button></div>
      <div id="auto-out" class="mt">${tbl}</div></div>`;
  }
  VIEWS.staff = function () {
    const s = SF(), S0 = s.S(), b = s.boost() || {}, cap = s.CAP[s.bestStars()] * 100, hired = S0.coaches, now = Date.now();
    const area = Object.entries(s.AREAS).map(([k, nm]) => `<div style="margin:4px 0"><div class="row between" style="font-size:9px"><span>${nm}</span><span><b>${S0.pts[k].toFixed(1)}</b> pts · AI <b class="${b[k] ? 'good' : 'dim'}">+${((b[k] || 0) * 100).toFixed(1)}%</b></span></div>
      <div style="background:#1c2434;border:1px solid #556;height:8px"><div style="height:100%;background:#26c281;width:${Math.min(100, S0.pts[k] / s.FULL * 100)}%"></div></div></div>`).join('');
    const pool = s.POOL.filter(c => !hired.some(h => h.id === c.id)).sort((a, c) => c.stars - a.stars);
    const cards = pool.map(c => `<div class="row between" style="padding:5px 0;border-bottom:1px solid #223"><span style="font-size:8px;line-height:1.7"><b>${esc(c.name)}</b> ${sfStars(c.stars)}<br><span class="dim">${esc(s.STYLES[c.style].n)} · ${s.AREAS[c.area]} · ${esc(c.site)} · ${s.PERDAY[c.stars]} sessions a day · ${fmt(s.feeOf(c.id))}c per session</span></span>
      <button class="btn sm y" data-act="sf-hire" data-id="${c.id}" ${hired.length >= s.MAXC || D().coins < s.COST[c.stars] ? 'disabled' : ''}>${fmt(s.COST[c.stars])}c</button></div>`).join('');
    return `<h1>Staff &amp; Training</h1>
      <p class="dim" style="font-size:8px;line-height:1.9">Hire up to ${s.MAXC} coaches from ${s.POOL.length}. Each session costs a fee (30% of the coach's price spread over his day's sessions) and each coach has stars, his own way of playing from the Soccer Tactics Playbook, a favourite area and his own training site. A session takes <b>5 minutes of real time</b> and keeps running while you play your matches. Sessions a day: 1★ ${s.PERDAY[1]}, 2★ ${s.PERDAY[2]}, 3★ ${s.PERDAY[3]}, 4★ ${s.PERDAY[4]}, 5★ ${s.PERDAY[5]}. Sessions turn into <b>better AI</b> for that area's players whenever your club plays or you watch: up to +${cap.toFixed(0)}% with your best coach (1★ ${s.CAP[1] * 100}%, 3★ ${s.CAP[3] * 100}%, 5★ ${s.CAP[5] * 100}%; full effect at ${s.FULL} points). The AI gain also sharpens that area's skills (finishing, passing, tackling, saves). It applies to your Kick Off, Casual, League and Top 5 matches, not online.</p>
      <div class="grid cols-2"><div class="px"><h2>Team training</h2>${area}<p class="dim" style="font-size:8px;margin-top:6px">${hired.length ? 'Best coach: ' + s.bestStars() + '★.' : 'Hire a coach to start training.'}</p>
        <div class="row mt"><button class="btn ${S0.manage ? 'g' : ''}" data-act="sf-manage">Head coach manages my tactics: ${S0.manage ? 'ON' : 'OFF'}</button></div>
        <p class="dim" style="font-size:8px;line-height:1.8">When on, the head coach sets his formation, points and trait after every finished session.</p>
        ${S0.log.length ? '<h3 class="mt">Training log</h3>' + S0.log.slice(0, 6).map(l => `<div class="dim" style="font-size:8px;line-height:1.8">${new Date(l.t).toLocaleTimeString()} ${esc(l.msg)}</div>`).join('') : ''}</div>
      <div class="px"><h2>Hire a coach (${hired.length}/${s.MAXC})</h2><div style="max-height:520px;overflow:auto">${cards || '<p class="dim">You have hired everyone.</p>'}</div><p class="dim" style="font-size:8px">Releasing a coach gives no refund; his points stay with the team.</p></div></div>
      <div id="sf-coaches">${hired.map(sfCoachHTML).join('')}</div>
      ${trainTestHTML()}
`;
  };
  function sfLive() {
    if (App.view !== 'staff') return;
    const now = Date.now();
    document.querySelectorAll('[data-sfend]').forEach(e => { e.textContent = mmss(+e.dataset.sfend - now); });
    document.querySelectorAll('[data-sfbar]').forEach(e => { const [a, b] = e.dataset.sfbar.split(':').map(Number); e.style.width = Math.min(100, (now - a) / (b - a) * 100) + '%'; });
  }
  function sfTick() {
    if (!RUT.Staff || !D()) return;
    const n = RUT.Staff.tick();
    if (n) { toast(n === 1 ? 'A training session finished.' : n + ' training sessions finished.', 'good'); if (App.view === 'staff' && !App.match) render(); updateHeader(); }
    sfLive();
  }
  function autoDraw() { if (App.view !== 'staff') return; const e = document.getElementById('auto-out'); const d = document.createElement('div'); d.innerHTML = autoHTML(); const n = d.querySelector('#auto-out'), btn = document.querySelector('[data-act="auto-run"]'), nb = d.querySelector('[data-act="auto-run"]'); if (e && n) e.innerHTML = n.innerHTML; if (btn && nb) { btn.textContent = nb.textContent; btn.disabled = nb.disabled; } }
  function autoRun() {
    if (AUTO.running) return;
    const d = D(); if (!d.squad.slots.every(Boolean)) { toast('Fill your whole XI first.', 'bad'); return; }
    const sfn = SF(), snap = { form: d.formation, slots: d.squad.slots.slice(), tac: JSON.parse(JSON.stringify(d.tactics || { a: 2, m: 2, d: 2, trait: '' })), auto: !!d.autoCoach, mode: d.tacMode };
    const restore = () => { d.formation = snap.form; d.squad.slots = snap.slots.slice(); State.applyFormation(); };
    const sets = sfn.STYLES.map(st => { State.setFormation(st.form); return { st, cards: State.matchCards() }; });
    restore();
    const opps = [], osty = []; for (let k = 0; k < AUTO.n; k++) { opps.push(Engine.buildOpponent(App.difficulty)); osty.push(pickStyle('auto')); }
    const tb = trainBoost(), res = new Map(), name = (st, v) => st.n + (v ? ' ' + v.join('-') : '');
    const jobs = []; sets.forEach((x, i) => { for (let k = 0; k < AUTO.n; k++) jobs.push({ i, k, v: null }); });
    AUTO.running = true; AUTO.res = null; AUTO.prog = '0/' + jobs.length; let q = 0, stage = 1, best = null, extra = 0;
    const key = j => j.i + (j.v ? ':' + j.v.join('') : '');
    const rec = (j, r) => { const o = res.get(key(j)) || { i: j.i, v: j.v, w: 0, d: 0, l: 0, gd: 0, n: 0 }; const g = r.score[0] - r.score[1]; if (g > 0) o.w++; else if (g < 0) o.l++; else o.d++; o.gd += g; o.n++; res.set(key(j), o); };
    const fin = () => {
      const rows = [...res.values()].map(o => ({ o, name: name(sets[o.i].st, o.v && o.v), w: o.w, d: o.d, l: o.l, pts: (o.w * 3 + o.d) / o.n, gd: o.gd / o.n })).map(x => Object.assign(x, { sc: x.pts + 0.35 * x.gd })).sort((a, c) => c.sc - a.sc);
      const top = rows[0], st = sets[top.o.i].st, v = top.o.v || [st.a, st.m, st.d];
      State.setFormation(st.form); d.tactics = { a: v[0], m: v[1], d: v[2], trait: st.t }; d.autoCoach = true; d.tacMode = 'classic'; State.save();
      top.best = true; AUTO.prev = snap; AUTO.res = { rows: rows.slice(0, 14), title: name(st, v) + ' (' + State.FORMS[st.form].name + ')' }; AUTO.running = false;
      RUT.Staff.note('Auto setup chose ' + AUTO.res.title); render(); toast('Auto setup done: ' + AUTO.res.title, 'good');
    };
    const step = () => {
      if (q >= jobs.length) {
        if (stage === 1) {
          stage = 2; const rows = [...res.values()].map(o => ({ o, sc: (o.w * 3 + o.d) / o.n + 0.35 * o.gd / o.n })).sort((a, c) => c.sc - a.sc), bi = rows[0].o.i, st = sets[bi].st;
          const V = [[2, 2, 2], [3, 2, 1], [2, 3, 1], [1, 3, 2], [3, 1, 2], [2, 1, 3], [1, 2, 3], [2, 2, 1]].filter(v => v.join('') !== [st.a, st.m, st.d].join(''));
          V.forEach(v => { for (let k = 0; k < AUTO.n; k++) jobs.push({ i: bi, k, v }); }); AUTO.prog = q + '/' + jobs.length;
          return setTimeout(step, 10);
        }
        return fin();
      }
      const j = jobs[q], x = sets[j.i], v = j.v || [x.st.a, x.st.m, x.st.d];
      const home = { name: d.clubName, short: 'RFC', cards: x.cards }, spec = Engine.tacSpec({ a: v[0], m: v[1], d: v[2], trait: x.st.t, form: x.st.form });
      try { rec(j, Engine.simulate(home, opps[j.k], { halfSeconds: AUTO.half, styles: [spec, osty[j.k]], seed: 8100 + j.k, pitch: Engine.PITCH7, tacGain: [CLUB_GAIN, 0], train: [tb, null] })); } catch (e) { AUTO.running = false; toast('Auto setup failed: ' + e.message, 'bad'); autoDraw(); return; }
      q++; AUTO.prog = q + '/' + jobs.length; autoDraw(); setTimeout(step, 15);
    };
    autoDraw(); setTimeout(step, 30);
  }

  /* ------------------------------ LEAGUE -------------------------------- */
  const LG = () => RUT.League;
  VIEWS.league = function () {
    const L = LG().cur(), g = D().league, rows = LG().table(), t = LG().TIERS[g.code[0]], R = LG().range(g.code), ready = D().squad.slots.every(Boolean);
    const played = Object.keys(L.me).length, my = rows.find(r => r.me);
    const next = LG().ORDER[LG().ORDER.indexOf(g.code) + 1];
    const tbl = `<table class="lg"><tr><th>#</th><th style="text-align:left">Club</th><th>OVR</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr>${rows.map(r => `<tr class="${r.me ? 'me' : ''} ${r.rank <= 2 ? 'up' : ''}"><td>${r.rank}</td><td style="text-align:left">${esc(r.name)}${r.me ? ' (you)' : ''}</td><td>${r.me ? '' : Math.round(r.ovr)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>`;
    const nx = LG().next();
    const fx = L.teams.map((tm, i) => { const res = L.me[i], isNx = i === nx;
      return `<div class="row between lg-fx"><span><b>${esc(tm.name)}</b> <span class="dim" style="font-size:7px">${Math.round(tm.ovr)} OVR · ${esc(styleName(tm.tac))}</span></span>
        ${res ? `<span class="${res[0] > res[1] ? 'good' : res[0] < res[1] ? 'bad' : 'gold'}">${res[0]} - ${res[1]}</span>`
          : isNx ? `<span><span class="gold" style="font-size:7px">NEXT</span> <button class="btn sm y" data-act="lg-play" data-i="${i}" data-mode="play" ${ready ? '' : 'disabled'}>Play</button> <button class="btn sm y" data-act="lg-play" data-i="${i}" data-mode="play" data-rush="1" ${ready ? '' : 'disabled'}>Rush</button> <button class="btn sm c" data-act="lg-play" data-i="${i}" data-mode="watch" ${ready ? '' : 'disabled'}>Watch</button></span>`
          : '<span class="dim">-</span>'}</div>`; }).join('');
    return `<h2>League ${esc(g.code)} <span class="dim" style="font-size:9px">season ${g.season}${g.titles ? ' · A1 top-2 finishes: ' + g.titles : ''}</span></h2>
      <div class="row mb">${LG().ORDER.map(c => `<span class="btn sm ${c === g.code ? 'y' : ''}" style="pointer-events:none;opacity:${LG().ORDER.indexOf(c) <= LG().ORDER.indexOf(g.code) ? 1 : 0.45}">${c}</span>`).join('')}</div>
      <div class="grid cols-2"><div class="px"><h3>Table</h3>${tbl}
        <p class="dim" style="font-size:7px;line-height:1.9">${esc(t.name)} · clubs rated ${Math.round(R.lo)}-${Math.round(R.hi)} OVR · win +3, draw +1, loss -3, plus 1 point per goal of goal difference · top 2 ${next ? 'move up to ' + next : 'stay at the top'}</p></div>
      <div class="px"><h3>Fixtures (${played}/${L.teams.length})</h3>${fx}
        ${L.done ? `<div class="mt"><p class="${L.rank <= 2 ? 'good' : 'bad'}">Season over: you finished ${L.rank}${L.rank === 1 ? 'st' : L.rank === 2 ? 'nd' : L.rank === 3 ? 'rd' : 'th'}${L.rank <= 2 ? ' - promoted!' : ' - not enough for promotion.'}</p><button class="btn y" data-act="lg-next">${L.rank <= 2 ? (next ? 'Move up to ' + next : 'Claim reward') : 'Start a new season'}</button></div>` : ''}
        ${ready ? '' : '<p class="bad">Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.</p>'}
        ${LG().playoff() ? (po => `<div class="mt px"><h3>Promotion playoff</h3><p class="dim" style="font-size:7px;line-height:1.9">${po.top5 ? `Skip a full A1 season: play one knockout match against the strongest League A1 team. Win and the Top 5 Leagues are unlocked. It costs ${fmt(po.cost)} coins win or lose, and your League season carries on.` : `Skip the table: play one knockout match against a League ${po.next} club. Win and you jump straight to ${po.next}. It costs ${fmt(po.cost)} coins win or lose (League B's costs more), and your current ${esc(g.code)} season is dropped.`}</p><button class="btn y" data-act="lg-po-ask" ${ready ? '' : 'disabled'}>Play for ${po.top5 ? 'the Top 5' : po.next} (${fmt(po.cost)})</button></div>`)(LG().playoff()) : ''}
        <p class="dim" style="font-size:7px;line-height:1.9">Every club has its own players and tactic, and the game draws your next opponent at random. League matches use your Club tactic and the half length from Kick Off. This league pays ${fmt(t.win)} per win and ${fmt(t.goal)} per goal you score. Quitting a match counts as a DNF and the fixture stays open.</p></div></div>`;
  };
  function playoffMatch() {
    const r = LG().startPlayoff(); if (!r) { toast('Not enough coins for the playoff', 'bad'); return; }
    updateHeader();
    const st = D(), from = st.league.code, home = { name: st.clubName, short: 'RFC', cards: State.matchCards() }, styles = [myTac(), r.tac];
    const done = res => finishMatch(res, r.away, { mult: 1, q: { mode: 'playoff', code: r.code }, coins: () => 0, after: x => {
      if (!x.won) return '<p class="bad">Playoff lost: you stay where you are. The fee is gone.</p>';
      const msg = LG().promote(r.code); if (msg) { if (r.code !== 'TOP5') RUT.Quests.event('promo', { code: from }); return r.code === 'TOP5' ? `<p class="good">${esc(msg)} Open League → Top 5 Leagues.</p>` : `<p class="good">${esc(msg)} Open League to start your new season.</p>`; }
      return ''; } });
    runMatch({ tag: 'Playoff', home, away: r.away, humans: [0], knockout: true, styles, onEnd: done, onQuit: quitMatch });
  }
  function leagueMatch(i, mode) {
    const st = D(), L = LG().cur(), tm = L.teams[i]; if (!tm || L.me[i] || L.done || i !== LG().next()) return;
    const home = { name: st.clubName, short: 'RFC', cards: State.matchCards() }, away = LG().opponent(i), styles = [myTac(), tm.tac];
    const code = D().league.code;
    const done = res => finishMatch(res, away, { mult: 1, q: { mode: 'league', code }, coins: r => LG().payout(...penScore(r)), after: r => {
      const o = LG().record(i, ...penScore(r)); if (!o || !o.finished) return '';
      if (o.up) RUT.Quests.event('promo', { code });
      const unlock = code === 'A1' && !D().league.a1note ? (D().league.a1note = 1, '<p class="gold">League A1 finished: the Top 5 Leagues are unlocked! Open League → Top 5 Leagues.</p>') : '';
      return `<p class="${o.up ? 'good' : 'bad'}">Season over: ${o.rank}${o.rank === 1 ? 'st' : o.rank === 2 ? 'nd' : o.rank === 3 ? 'rd' : 'th'} place${o.up ? ' - you go up!' : '.'} Open League to continue.</p>${unlock}`; } });
    runMatch({ tag: 'League ' + code, home, away, humans: mode === 'play' ? [0] : [], knockout: false, styles, onEnd: done,
      onQuit: quitMatch });
  }


  /* --------------------------- TOP 5 LEAGUES ---------------------------- */
  const T5 = () => RUT.Top5;
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  /* v201 (JODIO): Top 5 Champions League tab and the Ballon d'Or gallery */
  function uclHTML() {
    const C = T5().ucl, U = C.get(), K = C.UCL, ready = D().squad.slots.every(Boolean), fmtS = st => C.STAGE_NAME[st] || st;
    const head = `<p class="dim" style="font-size:8px;line-height:1.9">The 35 strongest clubs of the Top 5 leagues and you, in the new Champions League format: one 36-club league phase (4 matches, one club from each of 4 pots), top 8 straight into the round of 16, 9th-24th a knockout play-off, 25th-36th out. Then round of 16, quarter-finals, semi-finals and the final. Every knockout tie is <b>two legs, played back to back</b>: leg 1 is 5v5, leg 2 is 7v7, the goals of both count, and level after both means extra time and penalties. No daily limit. Every round is longer, pays more and has a stronger and smarter opponent. <b class="gold">Win the trophy: ${fmt(K.stage.win)} coins.</b></p><table class="lg"><tr><th style="text-align:left">Round</th><th>AI level</th><th>Half</th><th>Win</th><th>Goal</th><th>Reach it</th></tr>${Object.keys(K.rd).map(r => `<tr class="${U && !U.out && !U.won && U.stage === r ? 'me' : ''}"><td style="text-align:left">${fmtS(r)}</td><td>${K.rd[r].lvl}/8</td><td>${K.rd[r].half} s</td><td>${K.rd[r].win / 1e6}M</td><td>${K.rd[r].goal / 1e3}K</td><td>${K.stage[r] ? K.stage[r] / 1e6 + 'M' : '-'}</td></tr>`).join('')}</table>`;
    const skip = C.canSkip() ? `<div class="mt"><button class="btn c" data-act="ucl-skip" ${D().coins >= C.SKIP ? '' : 'disabled'}>Skip to the Round of 16 · ${fmt(C.SKIP)} coins</button>${D().coins >= C.SKIP ? '' : `<p class="dim" style="font-size:11px">You need ${fmt(C.SKIP - D().coins)} more coins.</p>`}</div>` : '';      // v443
    if (!U) return `<div class="px"><h3>Champions League</h3>${head}<p class="gold" style="font-size:8px">Titles: ${T5().root().uclTitles || 0}</p><button class="btn y" data-act="ucl-start">Enter the Champions League</button>${skip}</div><div class="mt">${rbCard()}</div>`;
    const nx = C.next(), left = 1, rows = C.table();
    const tbl = `<table class="lg"><tr><th>#</th><th style="text-align:left">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>${rows.map(r => `<tr class="${r.me ? 'me' : ''} ${r.rank <= 8 ? 'up' : r.rank > 24 ? 'dn' : ''}"><td>${r.rank}</td><td style="text-align:left">${esc(r.name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>`;
    const fx = U.opp.map((ci, k) => `<div class="row between lg-fx"><span>MD ${k + 1} · <b>${esc(U.clubs[ci].name)}</b> <span class="dim" style="font-size:7px">${Math.round(U.clubs[ci].ovr * 10) / 10} OVR</span></span><span>${U.res[k] ? `<span class="${U.res[k][0] > U.res[k][1] ? 'good' : U.res[k][0] < U.res[k][1] ? 'bad' : 'gold'}">${U.res[k][0]}-${U.res[k][1]}</span>` : k === U.md && U.stage === 'lp' ? '<span class="gold">NEXT</span>' : '-'}</span></div>`).join('');
    const ko = U.ko ? ['po', 'r16', 'qf', 'sf', 'f'].filter(r => U.ko.rounds[r]).map(r => `<div class="mt"><b class="gold" style="font-size:8px">${fmtS(r)}</b>${U.ko.rounds[r].map(([a, b], k) => { const nm = id => (id === -1 ? D().clubName : id == null ? '?' : U.clubs[id].name), w = U.ko.win && U.ko.win[r] ? U.ko.win[r][k] : undefined;
        return `<div class="row between" style="font-size:8px;margin:2px 0;${a === -1 || b === -1 ? 'color:var(--gold,#ffd24a)' : ''}"><span class="${w === a ? 'good' : ''}">${esc(nm(a))}</span><span class="dim">v</span><span class="${w === b ? 'good' : ''}" style="text-align:right">${esc(nm(b))}</span></div>`; }).join('')}</div>`).join('') : '';
    const status = U.won ? `<p class="good">Champions of Europe! +${fmt(K.stage.win)} coins.</p><button class="btn y" data-act="ucl-show">Watch the trophy lift again</button>` : U.out ? `<p class="bad">Knocked out${U.ko && U.ko.rank > 24 ? ` (${ord(U.ko.rank)} in the league phase)` : ''}.</p>` : '';
    const play = nx ? `<div class="mt"><p style="font-size:9px"><b>Next: ${fmtS(nx.stage)}${nx.stage === 'lp' ? ' matchday ' + (nx.md + 1) + '/' + U.opp.length : ''}</b> v <b>${esc(nx.club.name)}</b> <span class="dim">${Math.round(nx.club.ovr * 10) / 10} OVR</span></p>
      <p class="dim" style="font-size:8px">No daily limit: play as many matches as you like.</p>
      ${nx.ko ? `<div class="leg-bar"><div class="${nx.leg === 1 ? 'on' : 'ok'}"><b>LEG 1</b><span>5v5</span><i>${nx.leg === 2 ? nx.agg.join(' - ') : 'next'}</i></div><div class="${nx.leg === 2 ? 'on' : ''}"><b>LEG 2</b><span>7v7</span><i>${nx.leg === 2 ? 'next' : ''}</i></div></div>` : ''}<button class="btn y" data-act="ucl-play" data-mode="play" ${ready && left > 0 ? '' : 'disabled'}>${nx.ko ? 'Play leg ' + nx.leg : 'Play'}</button> ${nx.ko ? '' : `<button class="btn y" data-act="ucl-play" data-mode="play" data-rush="1" ${ready && left > 0 ? '' : 'disabled'}>Rush</button>`} <button class="btn c" data-act="ucl-play" data-mode="watch" ${ready && left > 0 ? '' : 'disabled'}>Watch (AI plays)</button>${ready ? '' : '<p class="bad">Your team needs 8 players (7 and a keeper).</p>'}</div>` : '';
    return `<div class="grid cols-2"><div class="px"><h3>Champions League <span class="dim" style="font-size:8px">season ${U.season} · ${fmtS(U.stage === 'out' ? 'lp' : U.stage)} · earned ${fmt(U.earned)}</span></h3>${status}${play}${U.out || U.won ? '' : skip}${U.paid ? '<p class="gold" style="font-size:11px">Paid entry: you started in the Round of 16.</p>' : ''}
        <div class="mt">${head.slice(head.indexOf('<table'))}</div><h3 class="mt">League phase</h3>${fx}${ko}
        ${U.won || U.out ? '<button class="btn y mt" data-act="ucl-start">New Champions League season</button>' + skip : '<button class="btn sm mt" data-act="ucl-quit">Leave this season</button>'}</div>
      <div class="px"><h3>League phase table</h3>${tbl}<p class="dim" style="font-size:7px">1-8 (green) round of 16 · 9-24 play-off · 25-36 (red) out</p></div></div><div class="mt">${rbCard()}</div>`;
  }
  VIEWS.top5 = function () {
    const base = top5View();
    if (!T5().unlocked()) return base;
    const tab = App.t5tab || 'lg';
    return `<div class="row mb"><button class="btn sm ${tab === 'lg' ? 'y' : ''}" data-act="t5-tab" data-t="lg">Leagues</button><button class="btn sm ${tab === 'ucl' ? 'y' : ''}" data-act="t5-tab" data-t="ucl">Champions League</button></div>` + (tab === 'ucl' ? uclHTML() : base);
  };
  VIEWS.bdorgal = () => VIEWS.club(); // Retired event; owned cards stay in Club.
  function top5View() {
    const T = T5(), lgNow = D().league ? D().league.code : 'C3';
    if (!T.unlocked()) return `<h2>Top 5 Leagues</h2><div class="px"><h3>Locked</h3>
      <p>Finish a League A1 season to unlock LaLiga, the Premier League, Serie A, Ligue 1 and the Bundesliga. Each has 20 real-life based clubs with 80-90 rated players and a four times smarter AI.</p>
      <p class="dim">You are in League ${esc(lgNow)}.</p><p class="dim" style="font-size:8px">The Top 5 Champions League opens here at the same time.</p><button class="btn y" data-act="nav" data-v="league">Go to League</button></div>`;
    const R = T.root(), L = R.cur, ready = D().squad.slots.every(Boolean);
    if (!L) {
      return `<h2>Top 5 Leagues <span class="dim" style="font-size:9px">season ${R.season}</span></h2>
        <p class="dim" style="font-size:8px;line-height:1.9">Pick a league. You join as the 21st club: 40 matches (home and away against each of the 20 clubs), real football points (win 3, draw 1), every club plays with a 50% smarter brain. Wins pay ${fmt(T.T5.win)}, draws ${fmt(T.T5.draw)}, every goal ${fmt(T.T5.goal)}, and the final place pays up to ${fmt(T.seasonReward(1).coins)} plus packs.</p>
        <div class="grid cols-3">${T.ORDER.map(lg => { const def = T.LGS[lg], top = def.teams.slice(0, 3).map(t => t[0]).join(', '), ovr = def.teams.map(t => t[1]);
          return `<div class="px"><h3>${esc(def.name)}</h3><p class="dim" style="font-size:8px;line-height:1.9">20 clubs · ${Math.min(...ovr)}-${Math.max(...ovr)} OVR<br>${esc(top)} ...</p>
            <p class="gold" style="font-size:8px">Titles: ${(R.titles && R.titles[lg]) || 0}</p><button class="btn y" data-act="top5-pick" data-lg="${lg}">Play ${esc(def.name)}</button></div>`; }).join('')}</div>`;
    }
    const def = T.LGS[L.lg], rows = T.table(), nx = T.next(), played = T.played(), total = T.total();
    const tbl = `<table class="lg"><tr><th>#</th><th style="text-align:left">Club</th><th>OVR</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr>${rows.map(r => `<tr class="${r.me ? 'me' : ''} ${r.rank <= 4 ? 'up' : r.rank >= 19 ? 'dn' : ''}"><td>${r.rank}</td><td style="text-align:left">${r.me ? esc(r.name) + ' (you)' : `<a href="#" data-act="t5-squad" data-n="${esc(r.name)}">${esc(r.name)}</a>`}</td><td>${r.me ? '' : Math.round(r.ovr * 10) / 10}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table>`;
    const resCell = res => `<span class="${res[0] > res[1] ? 'good' : res[0] < res[1] ? 'bad' : 'gold'}">${res[0]}-${res[1]}</span>`;
    const fx = L.teams.map((tm, i) => { const cells = L.me[i].map((res, leg) => res ? resCell(res)
        : nx && nx[0] === i && nx[1] === leg ? `<span><span class="gold" style="font-size:7px">NEXT · MD ${nx[2] != null ? nx[2] + 1 : ''}</span> <button class="btn sm y" data-act="t5-play" data-i="${i}" data-leg="${leg}" data-mode="play" ${ready ? '' : 'disabled'}>Play</button> <button class="btn sm y" data-act="t5-play" data-i="${i}" data-leg="${leg}" data-mode="play" data-rush="1" ${ready ? '' : 'disabled'}>Rush</button> <button class="btn sm c" data-act="t5-play" data-i="${i}" data-leg="${leg}" data-mode="watch" ${ready ? '' : 'disabled'}>Watch</button></span>`
        : '<span class="dim">-</span>');
      return `<div class="row between lg-fx"><span><b>${esc(tm.name)}</b> <span class="dim" style="font-size:7px">${Math.round((L.rounds ? T.strength(tm.name) : tm.ovr) * 10) / 10} OVR · ${esc(styleName(tm.tac))}</span></span><span class="row" style="gap:10px">${cells.join('')}</span></div>`; }).join('');
    const lr = T.lastRound(), news = T.news().slice(0, 14);
    const lastHTML = lr ? `<div class="px"><h3>Matchday ${lr.r + 1} results</h3>${lr.res.map(x => `<div class="row between" style="font-size:8px;margin:3px 0;${x.me ? 'color:var(--gold,#ffd24a)' : ''}"><span>${esc(x.h)}</span><b>${x.s[0]} - ${x.s[1]}</b><span style="text-align:right">${esc(x.a)}</span></div>`).join('')}</div>` : '';
    const newsHTML = `<div class="px"><h3>Transfer news</h3>${news.length ? news.map(n => `<div style="font-size:8px;margin:4px 0;line-height:1.6"><span class="dim">${n.w}</span> <b>${esc(n.n)}</b> <span class="dim">${n.pos} ${n.ovr}</span><br>${esc(n.f)} → <b>${esc(n.t)}</b> <span class="gold">€${n.fee}M</span></div>`).join('') : '<p class="dim" style="font-size:8px">No deals yet. The summer window opens when a season starts, the winter window halfway through.</p>'}</div>`;
    const rw = L.done ? T.seasonReward(L.rank) : null;
    return `<h2>${esc(def.name)} <span class="dim" style="font-size:9px">season ${R.season} · titles: ${(R.titles && R.titles[L.lg]) || 0}${L.rounds ? ' · matchday ' + Math.min(L.rounds.length, L.round + 1) + '/' + L.rounds.length : ''}</span></h2>
      <div class="grid cols-2"><div class="px"><h3>Table</h3>${tbl}
        <p class="dim" style="font-size:7px;line-height:1.9">Top 4 (green) Champions League · bottom 3 (red) relegation zone, you stay up · win 3, draw 1, loss 0, goal difference breaks ties. Click a club to see its squad.</p></div>
      <div class="px"><h3>Fixtures (${played}/${total})</h3>${fx}
        ${L.done ? `<div class="mt"><p class="${L.rank <= 4 ? 'good' : 'gold'}">Season over: you finished ${ord(L.rank)} (${esc(rw.label)}). Reward: ${fmt(rw.coins)} coins${Object.keys(rw.packs).length ? ' + ' + RUT.Quests.packText(rw.packs) : ''}.</p><button class="btn y" data-act="t5-next">Claim and pick a league</button></div>` : ''}
        ${played === 0 && !L.done ? '<button class="btn sm" data-act="t5-change">Change league</button>' : ''}
        ${ready ? '' : '<p class="bad">Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.</p>'}
        <p class="dim" style="font-size:7px;line-height:1.9">Each matchday the other clubs play at the same time as you: their scores tick up on the match screen and the table updates when your match ends. Clubs trade players in a summer and a winter window, so their squads change. Wins pay ${fmt(T.T5.win)}, draws ${fmt(T.T5.draw)}, every goal ${fmt(T.T5.goal)}; every goal you concede costs ${fmt(t5GoalFee())}, a defeat 50% of a win. Quitting is a 3-0 defeat on the table and costs ${fmt(QUIT_FEE)}.</p></div></div>
      <div class="grid cols-2 mt">${lastHTML}${newsHTML}</div>`;
  }
  function uclTrophy(x, done) {
    const cs = State.matchCards(), kit = App.uclKit || (DB.kitFor(clubOfCards(cs))).slice(); RUT.Trophy.show(Object.assign({ name: D().clubName, cards: cs, kit, club: clubOfCards(cs), coins: T5().ucl.UCL.stage.win, title: 'CHAMPIONS OF EUROPE', sub: 'CHAMPIONS LEAGUE' }, x || {}), done);
  }
  /** v455 (JODIO): knockout ties are two legs, back to back: 5v5, then 7v7. Leg 1 may end level; leg 2 goes to extra time and penalties when the goals of both legs are level. */
  function uclMatch(mode) {
    App.rushOnce = App.rushOnce && !(T5().ucl.next() || {}).ko;
    const C = T5().ucl, nx = C.next(); if (!nx) return;
    if (!C.begin()) return;
    const st = D(), home = { name: st.clubName, short: 'RFC', cards: State.matchCards() }, away = C.opponent(nx.i), styles = [myTac(), withShape(nx.club.tac)], leg = nx.leg || 0, ag = nx.agg || [0, 0], rd = C.UCL.rd[nx.stage];
    const tot = r => [r.score[0] + ag[0], r.score[1] + ag[1]], through = r => { const t = tot(r); return t[0] > t[1] || t[0] === t[1] && !!r.pens && r.pens[0] > r.pens[1]; };
    // v435 (JODIO): the final is won: the trophy lift first, then the result
    const done = res => { if (leg === 1) { const x = finishMatch(res, away, Object.assign(pay(), { quiet: true })); legTwo({ stage: C.STAGE_NAME[nx.stage], home, away, score: res.score, events: res.events, players: res.players, coins: x }, () => uclMatch(mode)); return; }
      paid(res); if (nx.stage === 'f' && through(res) && RUT.Trophy) uclTrophy({ score: tot(res).join(' - ') + (res.pens ? ' (' + res.pens.join('-') + ' pens)' : ''), opp: away.name }); };      // paid first, so closing the page cannot lose the coins; the ceremony plays on top
    const pay = () => ({ mult: 1, q: { mode: 'ucl' }, goal: rd.goal, coins: r => C.payout(...(leg ? r.score : penScore(r)), nx.stage) / EARN, lossFee: leg === 1 ? undefined : null, after: r => {
      rivLearn(r);
      const o = C.record(...(nx.ko ? r.score : penScore(r)), r.pens ? (r.pens[0] > r.pens[1] ? 0 : 1) : null); if (!o) return ''; updateHeader();
      const sum = leg === 2 ? `<p class="gold">On aggregate: ${o.agg.join(' - ')}${r.pens ? ', penalties ' + r.pens.join(' - ') : ''}</p>` : '';
      if (o.leg) return '';
      if (o.champion) return sum + `<p class="good">CHAMPIONS OF EUROPE! +${fmt(o.bonus)} coins.</p>${(q => q.max ? '' : q.ok ? '<p class="gold">You can do a REBIRTH now: open the Champions League page.</p>' : `<p class="gold">Rebirth: ${q.titles} of ${q.need} Champions League win${q.need > 1 ? 's' : ''}.</p>`)(State.rebirthInfo())}`;
      if (o.out || o.outNow) return sum + `<p class="bad">${o.outNow ? 'League phase over: ' + ord(o.rank) + '. You are out of the Champions League.' : 'Knocked out of the Champions League.'}</p>`;
      if (o.drawn) return `<p class="good">League phase over: ${ord(o.rank)}. ${o.rank <= 8 ? 'Straight into the round of 16' : 'Into the knockout play-off'} (+${fmt(o.bonus)} coins).</p>`;
      return sum + (o.bonus ? `<p class="good">Through to the ${C.STAGE_NAME[C.get().stage]} (+${fmt(o.bonus)} coins).</p>` : ''); } });
    const paid = res => finishMatch(res, away, pay());
    runMatch(Object.assign({ tag: 'Champions League · ' + C.STAGE_NAME[nx.stage] + (leg ? ' · Leg ' + leg : ''), home, away, humans: mode === 'play' ? [0] : [], knockout: leg !== 1 && !!nx.ko, styles, onEnd: done, pitch: 'colossal', halfSeconds: rd.half, long: rd.half,
      preview: { stage: C.STAGE_NAME[nx.stage], leg, agg: ag, md: nx.md, lvl: rd.lvl, win: rd.win, goal: rd.goal, prize: nx.ko ? (nx.stage === 'f' ? C.UCL.stage.win : C.UCL.stage[({ po: 'r16', r16: 'qf', qf: 'sf', sf: 'f' })[nx.stage]]) : 0, res: C.get().res.slice() },
      onQuit: () => { C.record(0, 3, 1); quitMatch(); toast('You quit: recorded as a 3-0 defeat.' + (leg === 1 ? ' Leg 2 is still to play.' : ''), 'bad'); } },
      leg === 1 ? { rush: true, leg1: true, pitch: RUSH_PITCH, halfSeconds: 60, long: undefined } : leg === 2 ? { agg: ag } : {}));
  }
  const t5GoalFee = () => goalCut(T5().T5.goal * EARN);
  function top5Match(i, leg, mode) {
    const st = D(), T = T5(), L = T.cur(), tm = L && L.teams[i], nx = T.next(); if (!tm || L.done || !nx || nx[0] !== i || nx[1] !== leg) return;
    const live = T.begin();                                              // the other clubs' matches of this matchday, played out while yours runs
    const home = { name: st.clubName, short: 'RFC', cards: State.matchCards() }, away = T.opponent(i), styles = [myTac(), withShape(tm.tac)], lg = L.lg;
    let goalFees = 0, conceded = 0;
    const done = res => finishMatch(res, away, { mult: 1, q: { mode: 'top5', lg }, coins: r => T.payout(...penScore(r)), fees: () => goalFees, after: r => {
      try { T.learnFrom(r.scout); } catch (e) { /* the clubs just do not remember this one */ }
      const o = T.record(i, leg, ...penScore(r)); if (!o || !o.finished) return '';
      RUT.Quests.event('t5end', { lg, rank: o.rank });
      return `<p class="${o.rank <= 4 ? 'good' : 'gold'}">Season over: ${ord(o.rank)} place. Open Top 5 Leagues to claim your reward.</p>`; } });
    runMatch({ tag: 'Top 5 Leagues', comp: lg, home, away, humans: mode === 'play' ? [0] : [], knockout: false, styles, onEnd: done, pitch: 'colossal', halfSeconds: 150, live,
      onGoal: team => { if (team !== 1) return; conceded++; const t = chargeCoins(t5GoalFee(), 'Goal conceded'); goalFees += t; updateHeader(); if (t) toast('Goal conceded: -' + fmt(t) + ' coins', 'bad'); },
      onQuit: () => { T.forfeit(i, leg, conceded); quitMatch(); toast('You quit: recorded as a 3-0 defeat.', 'bad'); } });
  }

  /* ------------------------------ QUESTS -------------------------------- */
  /** v344 (JODIO): trophy room: club level, login streak and achievements */
  VIEWS.trophies = function () { return rbCard() + trophyRoom(); };
  const trophyRoom = function () {
    const Pg = RUT.Progress, i = Pg.info(), list = Pg.list(), done = list.filter(a => a.done).length;
    const dots = [1, 2, 3, 4, 5, 6, 7].map(n => { const on = ((i.streak - 1) % 7) + 1 >= n && i.streak > 0, r = Pg.dayReward(n); return `<div style="flex:1;min-width:64px;padding:8px 4px;text-align:center;border:1px solid ${on ? '#ffd400' : '#334'};border-radius:8px;background:${on ? 'rgba(255,212,0,.12)' : 'transparent'}"><div class="${on ? 'gold' : 'dim'}" style="font-size:11px">Day ${n}</div><div style="font-size:11px">${fmt(r.coins)}${n === 7 ? '<br>+ Gold pack' : ''}</div></div>`; }).join('');
    const rows = list.map(a => `<div class="mt" style="padding:8px;border:1px solid ${a.done ? '#ffd400' : '#334'};border-radius:8px"><div class="row between"><b class="${a.done ? 'gold' : ''}">${a.done ? '&#127942; ' : ''}${esc(a.name)}</b><span class="dim" style="font-size:11px">${fmt(a.coins)} coins</span></div><div class="dim" style="font-size:11px">${esc(a.desc)} (${a.v}/${a.goal})</div><div style="background:#1c2434;height:6px;border-radius:3px;margin:4px 0"><div style="height:100%;border-radius:3px;background:${a.done ? '#ffd400' : '#26c281'};width:${Math.round(a.v / a.goal * 100)}%"></div></div>${a.claimed ? '<span class="dim" style="font-size:11px">Claimed</span>' : a.done ? `<button class="btn sm y" data-act="ach-claim" data-id="${a.id}">Claim ${fmt(a.coins)}</button>` : ''}</div>`).join('');
    return `<h2>Trophy Room</h2>
      <div class="px"><h3>Club level ${i.lv}</h3><div style="background:#1c2434;height:12px;border-radius:6px"><div style="height:100%;border-radius:6px;background:linear-gradient(90deg,#c9961a,#ffd400);width:${i.pct}%"></div></div><p class="dim" style="font-size:11px">${fmt(i.xp)} XP, ${fmt(i.hi - i.xp)} to level ${i.lv + 1}. Every match you play earns XP: more for goals and wins. Each new level pays coins.</p></div>
      <div class="px mt"><h3>Login streak: ${i.streak} day${i.streak === 1 ? '' : 's'} <span class="dim" style="font-size:11px">best ${i.best}</span></h3><div class="row" style="gap:6px;flex-wrap:wrap">${dots}</div><p class="dim" style="font-size:11px">Open the game every day to keep it going. Miss a day and it starts again. Day 14 pays a Gold pack, day 21 a Prime pack.</p></div>
      <div class="px mt"><h3>Achievements ${done}/${list.length}</h3>${rows}</div>`;
  };
  /* v345 batch 2: Moments, Squad Battles, Penalty Shootout */
  const AI_STYLES = ['2-2-2|tikitaka', '1-3-2|wings', '3-1-2|lowblock', '3-2-1|counter', '1-2-3|gegen', '2-3-1|positional', '2-2-2|total'];
  function aiChallenge(tag, tier, half, xo) {
    if (!onlineSquadReady()) { autoBuildSquad(); if (!onlineSquadReady()) { toast('Your team needs 8 players (7 and a keeper). Go to Squad, Auto-build.', 'bad'); return; } }
    const seed = (Math.random() * 1e9) | 0, nm = ['Moment XI', 'Battle FC', 'Rival Select', 'Pixel Stars', 'Retro Legends'][seed % 5], st = AI_STYLES[seed % AI_STYLES.length];
    const away = Engine.buildOpponent({ name: nm, lo: tier.lo, hi: tier.hi, pool: 'all', floor: tier.lo - 4 }, seed); away.name = nm;
    const home = { name: D().clubName, short: 'RFC', cards: State.matchCards() };
    runMatch({ tag, home, away, humans: [0], knockout: true, extraTime: false, noSpeed: false, halfSeconds: half, styles: [myTac(), withShape(st)], onEnd: res => finishMatch(res, away, Object.assign({ mult: 1, coins: () => 0, lossFee: 0, noGa: true }, xo)), onQuit: () => { render(); } });
  }
  const stars3 = n => '&#9733;'.repeat(n) + '&#9734;'.repeat(3 - n);
  VIEWS.moments = function () {
    const M = RUT.Moments, rows = M.list.map(m => { const dn = M.done(m.id); return `<div class="mt" style="padding:8px;border:1px solid ${dn ? '#ffd400' : '#334'};border-radius:8px"><div class="row between"><b class="${dn ? 'gold' : ''}">${esc(m.name)} <span class="gold">${stars3(m.stars)}</span></b><span class="dim" style="font-size:11px">${dn ? 'Completed' : fmt(m.coins) + ' coins'}</span></div><div class="dim" style="font-size:11px">${esc(m.desc)} Squad ${m.lo}-${m.hi}, 60 s halves.</div><button class="btn sm ${dn ? '' : 'y'}" data-act="mom-play" data-id="${m.id}">${dn ? 'Play again' : 'Play'}</button></div>`; }).join('');
    return `<h2>Moments</h2><div class="px"><h3>Stars ${M.stars()}/${M.total()}</h3><p class="dim" style="font-size:11px">Short matches with one goal to achieve. Each Moment pays coins the first time you complete it. Losing the match costs 50% of what the Moment pays.</p></div><div class="px mt">${rows}</div>`;
  };
  VIEWS.battles = function () {
    const B = RUT.Battles, s = B.state(), steps = B.claimable().map(c => `<div class="row between mt" style="padding:6px;border:1px solid ${c.ok ? '#ffd400' : '#334'};border-radius:8px"><span class="${c.ok ? 'gold' : 'dim'}">${c.st.pts} points</span><span style="font-size:11px">${fmt(c.st.coins)} coins${c.st.pack ? ' + ' + c.st.pack + ' pack' : ''}</span>${c.got ? '<span class="dim" style="font-size:11px">Claimed</span>' : c.ok ? `<button class="btn sm y" data-act="sb-claim" data-i="${c.i}">Claim</button>` : '<span class="dim" style="font-size:11px">Locked</span>'}</div>`).join('');
    const tiers = B.TIERS.map(t => `<div class="mt" style="padding:8px;border:1px solid #334;border-radius:8px"><div class="row between"><b>${t.name}</b><span class="dim" style="font-size:11px">squads ${t.lo}-${t.hi}</span></div><div class="dim" style="font-size:11px">Win +${t.win} pts, draw +${t.draw}, ${fmt(t.coins)} coins per win. 90 s halves.</div><button class="btn sm y" data-act="sb-play" data-t="${t.id}">Play</button></div>`).join('');
    return `<h2>Squad Battles</h2><div class="px"><h3>This week: ${s.pts} points (${s.played} played)</h3><p class="dim" style="font-size:11px">Beat AI squads to earn rank points. Rewards unlock as your points grow and the table resets every Monday.</p>${steps}</div><div class="px mt"><h3>Choose a battle</h3>${tiers}</div>`;
  };
  /* v349 (JODIO): Club, Play, League, Market and SBCs each open their own FC 27 style tile page (no dropdown menus under the buttons). */
  const HUBS = {
    clubhub: ['Club', [['evo', 'Evolutions', 'Upgrade your cards', 'evo'], ['fsevo', 'Future Star Evolutions', 'Grow young stars to their potential', 'quest'], ['fsprog', 'Future Star Progress', 'See every step and task', 'quest'], ['fsgal', 'Future Stars', 'See all 30 cards', 'evo'], ['kits', 'Kit & Stadium', 'Design your kit and arena', 'squad'], ['squad', 'Squad', 'XI, subs and chemistry', 'squad'], ['tactics', 'Tactics', 'Style and set pieces', 'squad'], ['staff', 'Staff & Training', 'Coaches and sessions', 'club'],
      ['club', 'My Club', 'All your players', 'club'], ['pstats', 'Player Stats', 'Goals, ratings, form', 'quest'], ['unassigned', 'Unassigned', 'Items to place', 'store', 'un'], ['trophies', 'Trophy Room', 'Level, streak, achievements', 'sbc', 'tr'],
      ['friends', 'Friends', 'Head to head', 'market'], ['playstyles', 'PlayStyles Guide', 'What each one does', 'play'], ['gametraits', 'Gametraits Guide', 'What each one does', 'quest']]],
    playhub: ['Play', [['play', 'Kick Off', 'Play a match', 'play'], ['casual', 'Casual Match', 'Pick any two teams', 'squad'], ['online', 'Online Match', 'Quick match or invite', 'market'], ['rivals', 'Rivals & Champions', 'Divisions and finals', 'sbc'],
      ['moments', 'Moments', 'Challenges with rewards', 'quest'], ['cup', 'Knockout Cup', 'Three rounds, big prizes', 'store'], ['campaign', 'Campaign', 'Ten fixtures, season prizes', 'evo'], ['battles', 'Squad Battles', 'Weekly rank vs AI', 'evo'], ['penalties', 'Penalty Shootout', 'Score and save', 'play'],
      ['scout', 'Daily Scout', 'Free player every day', 'club', 'sc'], ['compare', 'Compare Players', 'Side by side stats', 'squad'], ['play', 'Testing Ground', 'Practise freely', 'evo', '', { train: 1 }], ['rules', 'Match Rules', 'How it plays', 'quest'], ['freekicks', 'Free-Kick Shootout', 'Bend it over the wall', 'play'], ['updates', 'Update Log', 'What changed in each version', 'quest']]],
    leaguehub: ['League', [['league', 'League', 'Your season', 'play'], ['top5', 'Top 5 Leagues', 'PL, LaLiga, Serie A and more', 'squad', '', { t5: 'lg' }], ['top5', 'Champions League', 'Europe\'s best', 'store', '', { t5: 'ucl' }]]],
    markethub: ['Market', [['market', 'Search', 'Find players', 'market', '', { mt: 'search' }], ['market', 'Transfer List', 'Your listings', 'sbc', '', { mt: 'tl' }], ['market', 'Watchlist', 'Players you follow', 'quest', '', { mt: 'wl' }], ['promoshop', 'Promo Shop', 'Promo players', 'store'], ['fsgal', 'Future Stars', 'See all 30 cards', 'evo'], ['trade', 'Trade Room', 'Swap or gift with a friend', 'market'], ['tokens', 'Token Shop', 'Buy top cards with tokens', 'store']]],
    sbchub: ['SBCs', [['sbc', 'Challenges', 'Build squads for rewards', 'sbc'], ['store', 'Store', 'Open packs', 'store'], ['promoshop', 'Promo Shop', 'Promo players', 'market'], ['tokens', 'Token Shop', 'Quests, challenges, cards', 'store']]],
  };
  // Each mobile hub features one destination and groups the rest by purpose.
  const MOBILE_HUBS = {
    clubhub: [5, [['Manage your squad', [6, 7, 8, 10]], ['Develop players', [0, 1, 2, 3]], ['Clubhouse and guides', [4, 9, 11, 12, 13, 14]]]],
    playhub: [0, [['Find a match', [1, 2, 3]], ['Events and challenges', [4, 5, 6, 7, 9]], ['Practise and learn', [8, 13, 10, 11, 12, 14]]]],
    leaguehub: [0, [['Other competitions', [1, 2]]]],
    markethub: [0, [['Manage transfers', [1, 2, 5]], ['Special cards', [6, 3, 4]]]],
    sbchub: [0, [['Packs and promos', [3, 1, 2]]]],
  };
  const HUB_OF = { clubhub: 'club squad tactics staff pstats evo fsevo fsprog kits playstyles gametraits unassigned trophies friends', playhub: 'play casual online rivals moments cup campaign scout compare battles penalties freekicks updates rules', leaguehub: 'league top5', markethub: 'market promoshop fsgal tokens', sbchub: 'sbc sbc-build' };
  const hubOf = v => Object.keys(HUB_OF).find(k => HUB_OF[k].split(' ').includes(v)) || v;
  const hubPage = key => {
    const M = RUT.Menu2, st = D(), badge = { un: st.unassigned.length, tr: RUT.Progress ? RUT.Progress.ready() : 0, sc: RUT.Scout && !RUT.Scout.state().taken ? 1 : 0 }, H = HUBS[key], items = H[1];
    const tile = t => { const ex = t[5] || {}, bd = t[4] ? badge[t[4]] : 0; return `<button class="m2-tile" data-act="hub-go" data-v="${t[0]}"${ex.mt ? ` data-mt="${ex.mt}"` : ''}${ex.t5 ? ` data-t5="${ex.t5}"` : ''}${ex.train ? ' data-train="1"' : ''}><b>${esc(t[1])}</b><small>${esc(t[2])}</small>${M && M.art ? M.art(t[3]) : ''}${bd ? `<span class="m2-bdg">${bd}</span>` : ''}</button>`; };
    if (matchMedia('(max-width: 800px), (max-height: 500px) and (pointer: coarse)').matches) {
      const [featured, groups] = MOBILE_HUBS[key];
      const active = Math.min(App.mobileHubTabs?.[key] || 0, groups.length - 1);
      const sections = groups.map(([title, indices], index) =>
        `<div class="fc-hub-panel" role="tabpanel" id="${key}-panel-${index}" aria-labelledby="${key}-tab-${index}" ${index === active ? '' : 'hidden'}>${indices.map(i => tile(items[i])).join('')}</div>`
      ).join('');
      const tabs = groups.map(([title], index) =>
        `<button role="tab" id="${key}-tab-${index}" aria-controls="${key}-panel-${index}" aria-selected="${index === active}" data-act="mobile-hub-tab" data-key="${key}" data-index="${index}">${esc(title)}</button>`
      ).join('');
      return `<section class="fc-hub"><header><button class="btn" data-act="nav" data-v="home" aria-label="Back to Home">‹</button><h1>${esc(H[0])}</h1></header><div class="fc-hub-feature">${tile(items[featured])}</div><div class="fc-hub-panels">${sections}</div><div class="fc-hub-tabs" role="tablist" aria-label="${esc(H[0])} sections">${tabs}</div></section>`;
    }
    let rows = ''; for (let i = 0; i < items.length; i += 4) rows += `<div class="m2-tiles m2-tiles3">${items.slice(i, i + 4).map(tile).join('')}</div>`;
    return `<section class="m2 m2-c"><div class="m2-bar"><b>${H[0]}</b></div>${rows}</section>`;
  };
  Object.keys(HUBS).forEach(k => { VIEWS[k] = () => hubPage(k); });
  VIEWS.campaign = function () {
    const C = RUT.Camp, c = C.state(), dn = C.done();
    const fx = C.FIX.map((f, i) => { const r = c.log[i]; return `<div class="row between mt" style="padding:6px 8px;border:1px solid ${i === c.i && !dn ? '#ffd400' : '#334'};border-radius:8px"><b class="${i === c.i && !dn ? 'gold' : ''}">Match ${i + 1}</b><span class="dim" style="font-size:11px">squads ${f[0]}-${f[1]}</span><b class="${r === 'W' ? 'good' : r === 'L' ? 'bad' : 'gold'}">${r || ''}</b></div>`; }).join('');
    const pr = C.PRIZE.map(x => `${x.pts} pts: ${fmt(x.coins)}${x.pack ? ' + ' + x.pack + ' pack' : ''}`).join(' &middot; ');
    return `<h2>Campaign</h2><div class="px"><h3>${c.pts} points after ${c.i} of ${C.FIX.length}</h3><p class="dim" style="font-size:11px">Ten fixtures against stronger and stronger squads. Win 3 points, draw 1. Losing costs nothing. Prizes at the end: ${pr}.</p>${fx}<p class="mt">${dn ? '<button class="btn y" data-act="camp-restart">Start a new campaign</button>' : `<button class="btn y" data-act="camp-play">Play match ${c.i + 1}</button>`}</p></div>`;
  };
  VIEWS.scout = function () {
    const S = RUT.Scout.state(), cards = S.offers.map(id => DB.get(id));
    return `<h2>Daily Scout</h2><div class="px"><p class="dim" style="font-size:11px">A scout shows 3 players every day, picked for your club level. Take one for free (it goes to Unassigned), or turn them all down for 3,800 coins.</p>${S.taken ? '<p class="gold">You have chosen today. Come back tomorrow.</p>' : `<div class="row" style="gap:14px;flex-wrap:wrap">${cards.map((c, i) => `<div style="text-align:center">${cardHTML(c)}<br><button class="btn sm y" data-act="scout-take" data-i="${i}">Sign ${esc(c.name.split(' ').slice(-1)[0])}</button></div>`).join('')}</div><p><button class="btn sm" data-act="scout-skip">Turn them down (+2,000 coins)</button></p>`}</div>`;
  };
  VIEWS.cup = function () {
    const C = RUT.Cup, s = C.state(), rows = C.ROUNDS.map((r, i) => `<div class="row between mt" style="padding:8px;border:1px solid ${s.alive && s.round === i ? '#ffd400' : '#334'};border-radius:8px"><b class="${s.alive && s.round === i ? 'gold' : ''}">${r.name}</b><span class="dim" style="font-size:11px">squads ${r.lo}-${r.hi} &middot; ${fmt(r.coins)} coins${r.pack ? ' + gold pack' : ''}</span></div>`).join('');
    return `<h2>Knockout Cup</h2><div class="px"><p class="dim" style="font-size:11px">Pay ${fmt(C.FEE)} coins to enter. Win three knockout matches in a row (90 s halves, penalties if level) to lift the cup. Lose once and you are out. Prizes are paid after every win.</p>${rows}<p class="mt">${s.alive ? `<button class="btn y" data-act="cup-play">Play ${C.ROUNDS[s.round].name}</button>` : `<button class="btn y" data-act="cup-enter">Enter the cup (${fmt(C.FEE)})</button>`}</p></div>`;
  };
  VIEWS.compare = function () {
    const st = D(), items = st.club.concat(st.unassigned).map(id => State.card(id)).filter(Boolean).sort((a, b) => b.rating - a.rating).slice(0, 300);
    const A = App.cmp || (App.cmp = { a: items[0] && items[0].id, b: items[1] && items[1].id }), ca = items.find(c => c.id === A.a) || items[0], cb = items.find(c => c.id === A.b) || items[1];
    const opt = sel => items.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.rating} ${esc(c.name)} ${c.position}</option>`).join('');
    const rows = ca && cb ? ['pac', 'sho', 'pas', 'dri', 'def', 'phy'].map(k => { const x = ca.face[k], y = cb.face[k]; return `<div class="row between" style="padding:4px 0"><b class="${x >= y ? 'good' : ''}">${x}</b><span class="dim">${k.toUpperCase()}</span><b class="${y >= x ? 'good' : ''}">${y}</b></div>`; }).join('') : '';
    return `<h2>Compare Players</h2><div class="px"><div class="row" style="gap:10px;flex-wrap:wrap"><select id="cmp-a" data-act-change="cmp">${opt(ca && ca.id)}</select><select id="cmp-b" data-act-change="cmp">${opt(cb && cb.id)}</select></div>${ca && cb ? `<div class="row" style="gap:20px;justify-content:center;flex-wrap:wrap;margin-top:10px">${cardHTML(ca)}<div style="min-width:160px;align-self:center"><div class="row between"><b class="${ca.rating >= cb.rating ? 'good' : ''}">${ca.rating}</b><span class="dim">OVR</span><b class="${cb.rating >= ca.rating ? 'good' : ''}">${cb.rating}</b></div>${rows}</div>${cardHTML(cb)}</div>` : '<p class="dim">You need two players.</p>'}</div>`;
  };
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.actChange === 'cmp') { App.cmp = { a: $('#cmp-a').value, b: $('#cmp-b').value }; render(); } });
  /* v426 (JODIO): the two shootouts of the Play menu are played on the real pitch with your own squad, kick by kick: five each, then sudden death. */
  const soPage = fk => {
    const Pn = RUT.Pen, st = fk ? Pn.fkState() : Pn.state(), left = fk ? Pn.fkLeft() : Pn.left(), L = App.soLast && App.soLast.fk === fk ? App.soLast : null;
    return `<h2>${fk ? 'Free-Kick Shootout' : 'Penalty Shootout'}</h2><div class="px">${L ? `<h3 class="${L.won ? 'good' : 'bad'}">${L.won ? 'YOU WIN' : 'YOU LOSE'} ${L.sc[0]} - ${L.sc[1]}</h3><p class="gold">${L.paid ? '+' + fmt(L.paid) + ' coins' : 'No coins: you have used today\'s rewarded shootouts.'}</p>` : ''}
      <p style="font-size:12px">${fk ? 'Five free kicks each from 20 to 26 metres, with a wall and a keeper, then sudden death.' : 'Five penalties each on the real pitch, then sudden death.'} Your own squad takes them, best takers first.</p>
      <ul style="font-size:12px;line-height:1.8"><li><b>Your kick:</b> move the target with the stick, arrows or mouse, then hold SHOOT for power and let go.</li>${fk ? '<li><b>Bend:</b> CURL changes the side it bends to, KNUCKLE makes it wobble (C and Z on a keyboard).</li><li><b>Their kick:</b> move your keeper left or right before the strike.</li>' : '<li><b>Ring:</b> let go when it is small for a more exact kick. THROUGH makes it a chip.</li><li><b>Their kick:</b> push left or right to pick your dive.</li>'}</ul>
      <p style="font-size:12px">Pays 50% of a match in ${rivOffline().name}: ${fmt(soCoins(5, true))} coins for a win with 5 out of 5, ${fmt(soCoins(3, true))} for a win with 3, ${fmt(soCoins(3, false))} for 3 goals and a defeat. Paid shootouts left today: <b class="gold">${left}</b> &middot; best score ${st.best || 0}</p>
      <button class="btn y" data-act="so-start" data-fk="${fk ? 1 : 0}">${L ? 'Play again' : 'Start shootout'}</button></div>`;
  };
  VIEWS.penalties = () => soPage(false); VIEWS.freekicks = () => soPage(true);
  function soStart(fk) {
    const cards = State.matchCards(); if (cards.filter(Boolean).length < 8) { toast('You need 8 players in your squad (7 and a keeper).', 'bad'); return; }
    let r = null; const back = () => { App.view = fk ? 'freekicks' : 'penalties'; updateHeader(); render(); };
    const m = runMatch({ home: { name: D().clubName, short: 'RFC', cards }, away: Engine.buildOpponent(App.difficulty), humans: [0], noIntro: true, noSpeed: true, shootout: fk ? 'fk' : 'pens', onEnd: res => { const sc = res.pens || [0, 0]; r = { fk, sc, won: !!res.won }; r.paid = soPay(fk, sc[0], r.won); App.soLast = r; back(); }, onQuit: () => { App.soLast = null; back(); } }); return m;
  }
  /* v426: the update log */
  const UPDATES = [
    [505, '26 Dec 2026', ['<b>Five daily token goals</b> in GOALS > Quests: 200, 300, 400, 500 and 600 tokens (2,000 a day at most). They get harder with your league, your team rating and rebirth', 'Selling a Player of the Year, Team of the Year, Team of the League or Player of the League card for tokens now pays <b>60%</b> of its shop price', '<b>Added time</b> fixed: the clock keeps counting past 45:00 and 90:00, added time is longer, and the referee lets an attack finish', 'Defenders now hold their line at the kick-off instead of running forward']],
    [504, '26 Dec 2026', ['<b>Quick sell for tokens</b> from the card screen (Player of the Year, Team of the Year, Team of the League and Player of the League).', '<b>Club → To SBC Storage:</b> pick how many players and which overalls. You can bring them back the same way.']],
    [503, '26 Dec 2026', ['<b>New: tokens and the Token Shop</b> (the TOKENS button at the top). Buy any Player of the Year, Team of the Year, Team of the League or Player of the League card. The top cards cost 10,000 tokens.', '<b>Get tokens</b> from very hard token quests, stake challenges, trading in spare cards, or with coins. You start with 300.']],
    [502, '26 Dec 2026', ['<b>The same rule now covers Team of the Year, Team of the League and Player of the League cards:</b> after a rebirth they cannot be sold, listed or traded.']],
    [501, '26 Dec 2026', ['<b>After a rebirth, Player of the Year cards cannot be sold,</b> listed or traded. You can still play them and use them in SBCs.']],
    [500, '26 Dec 2026', ['<b>One player, two places.</b> Pick a player who is already in your team and he plays in both spots, before and after a rebirth. To move him instead, press "Same player twice" in the player list.']],
    [499, '25 Dec 2026', ['<b>Every pack is 15% cheaper after a rebirth.</b> The new Phoenix packs and all the others in the Store. The old price is crossed out.']],
    [498, '25 Dec 2026', ['<b>Six new packs after a rebirth, all under 500,000 coins.</b> The Phoenix packs have better luck and the rebirth does not make them weaker: Gold (60K), Elite (125K), Promo (200K), Hero (275K, 20% Hero), Icon (375K, 15% Icon) and Player of the Year (475K, 10%). They are first in the Store.']],
    [497, '24 Dec 2026', ['<b>Shootouts pay 50% of your league.</b> A penalty or free-kick shootout against the computer now pays half of what a match in your league pays, also in offline Rivals. A higher league means more money. The first 3 a day pay.']],
    [496, '24 Dec 2026', ['<b>Rivals against the computer pays the normal money now.</b> A match pays the same as one in your own league, and a penalty or free-kick shootout pays the same as the normal ones (the first 3 a day, shared). Only online Rivals pays more, and only online wins count for the weekly coins.', '<b>Reset save keeps your rebirth.</b> Coins, players and progress start again, your rebirth and its boost stay. The button is in Settings.']],
    [495, '24 Dec 2026', ['<b>After a rebirth every computer team is smarter and defends much better.</b> They read your passes and step in, stay close to their man, close the man on the ball at once and stand in the way of your shots. Look before you pass, and move the ball quickly.']],
    [494, '24 Dec 2026', ['<b>After a rebirth the game is 50% harder and has more to play for.</b> Every match gives you a mission. Do it and you win a star, 5 stars win a pack. Every 5th match is a Boss match for 2 stars, and every 3rd win in a row gives a star.', '<b>All packs are weaker after a rebirth:</b> the best players and special cards come half as often. Guaranteed cards stay guaranteed.', '<b>Connections are only for Team of the Year and Team of the League cards.</b> Special Moments are only for those and for Player of the Year and Player of the League cards.']],
    [493, '24 Dec 2026', ['<b>A rebirth turns off every other money boost:</b> the 3x coins, the +90%, the +30% and the weekend boost. Only the rebirth boost stays. Goals against you, defeats and prizes shrink the same way. Clubs without a rebirth keep everything.']],
    [492, '24 Dec 2026', ['<b>Rebirth needs only 1 Champions League win now,</b> not 2.']],
    [491, '24 Dec 2026', ['<b>REBIRTH.</b> Win the Champions League 2 times and you can start again from zero. After it coins, Evolutions, club XP and Squad Battles points come in 20% faster, for good. Each new rebirth adds 20% more, up to 5 times. You find it on the Champions League page and in the Trophy Room.', '<b>The best players are 50% harder to pack:</b> half the chance of an 88+ player and of a special card, and the highest cards in the picks come half as often. Guaranteed cards stay guaranteed.']],
    [490, '24 Dec 2026', ['<b>Tactics matter in 5v5 and 7v7.</b> Every tactic has its own shape, passing and pressing, and your team keeps to it.', '<b>Game plan meter</b> under the score: play the way your tactic wants and it fills. When it is full the plan is ON for 15 seconds: the whole team thinks and moves faster and its own passes arrive.', '<b>Role+ and Role++</b> change what a player does: a poacher follows in every shot, a stopper steps in front of his man, a playmaker gets free and somebody runs for him.', '<b>Connections: any 2 players of the same club.</b> Tap 1 time, then 2 times, then 3 times while the bar is green (Q, SPACE, or DRIBBLE on a phone). In time, it always works.', '<b>Keeper rush: press E twice.</b> Phone: KEEPER.', '<b>Gametraits+ always work:</b> Range Finder+ and Time Finisher+ always hit the target and score about 9 of 10.', '<b>Computer teams defend corners</b> man for man.']],
    [489, '24 Dec 2026', ['<b>The Player of the Year Guaranteed Pick now shows 6 cards</b> and you keep 2 of them.']],
    [488, '24 Dec 2026', ['<b>You keep 2 players in every player pick:</b> Player of the Year, Team of the Year, Team of the Year Ultimate and Team of the League. The Team of the League Pick now shows 4 cards.']],
    [487, '24 Dec 2026', ['<b>New pack: Player of the Year Guaranteed Pick, 25,000,000 coins.</b> You see all the Player of the Year cards and keep the one you want.']],
    [486, '24 Dec 2026', ['<b>Every 97 is worth 20,000,000 and every 96 is worth 14,000,000.</b>', '<b>Quick sell pays 90% of the market price at once:</b> a 97 gives 18,000,000 right away.']],
    [485, '24 Dec 2026', ['<b>Every card can now be sold and traded,</b> also the ones you already own. Only Ballon d\'Or cards stay locked.', '<b>A higher overall is always worth more.</b> New market prices for every card: a 97 is the most expensive.', 'Special cards sell for their own price, no longer for the price of the normal card.']],
    [484, '24 Dec 2026', ['<b>Three times more coins</b> for matches, leagues, cups, quests and rewards.', '<b>A defeat now costs 50% of a win,</b> it was 75%. Goals against you cost less as well.', '<b>Fully assisted shooting looks for the free corner:</b> 9 shots in 10 fly away from the keeper and on target.']],
    [483, '24 Dec 2026', ['<b>Strikers, wingers and attacking midfielders stay up front.</b> They never come back to defend.', '<b>Defenders stay back.</b> They start in their own place at the kick-off and no longer run up to the halfway line.', 'Midfielders go up and down.']],
    [482, '23 Dec 2026', ['<b>5v5 is five players and a keeper, 7v7 is seven players and a keeper.</b> Your team got one more man: check him in Squad.', '<b>Moments work:</b> once one starts it goes right about 9 times in 10. Cut inside and shoot: top corner. The move fits the place, the man in front of him, his strong foot and the player himself, with his own trick.', '<b>Structured defending in every mode:</b> defenders stay in their own half, strikers stay up top, wingers on their side, and no crowd round one man.', '<b>Defenders cut across</b> to get in front of you instead of running behind you, and they stop backing off.', '<b>Shots go off at once,</b> without slowing down first.', '<b>Corners of the computer are crossed in,</b> not into the hands of the keeper.', 'Your team-mates run into the free space.', 'Olise has his real hairstyle, and beards look better.']],
    [481, '23 Dec 2026', ['<b>A double tap does the moment right away,</b> 30% of the time: Q or SPACE on PC, DRIBBLE on a phone. After every try there are 3 seconds of cooldown.', '<b>The name of the moment shows big over the player.</b>', 'Are his moments switched off? Then the game says so.', '<b>Your defenders:</b> the higher the rating (from 80 to 95), the better they read the game, get there and win the ball.', '<b>Your team-mates</b> get to their place faster and look for free space, so you can pass to them.']],
    [480, '23 Dec 2026', ['<b>Q twice or SPACE twice (DRIBBLE twice on a phone) now always does the moment</b> when its name shows. The 30% chance now decides if a moment comes up.']],
    [479, '23 Dec 2026', ['<b>Moments: press Q twice,</b> or DRIBBLE twice on a phone. The game picks the one that fits the place and the situation, and it works 30% of the time.', '<b>New effect:</b> a pillar of light, a gold star and a streak behind him show that the moment was used.']],
    [478, '23 Dec 2026', ['<b>Low Driven Shot:</b> with this PlayStyle (+ or not), every shot under half the bar goes low.', '<b>Finesse shots</b> go in less, and only curl into the far post if you aim there. Moments stay the same.', '<b>Champions League:</b> from the round of 16 the computer scores about twice as often.']],
    [477, '23 Dec 2026', ['<b>Moments last 3 seconds at most,</b> from the name to the end of the move.', '<b>Fixed:</b> when you did not tap, the slow motion could stay on. Now the name goes away and the match carries on.', '<b>Power Shots</b> only from outside the box, with at least half the bar. <b>The bar fills faster.</b>', '<b>Aim with the mouse:</b> click and a line shows where you point, and the shot goes that way. The arrow over your player is gone.']],
    [476, '23 Dec 2026', ['<b>One button for moments and connections:</b> double tap SPACE, or DRIBBLE on a phone. Shooting moments also take a double tap on SHOOT.', '<b>Nothing to follow after that:</b> no circles, lines or name strips, only the move.']],
    [475, '23 Dec 2026', ['<b>Moments and connections with one button:</b> F on a keyboard, DRIBBLE on a phone. Or double tap SPACE or SHOOT. No more click cycles.', '<b>Mouse:</b> with the ball, left click shoots and right click passes. Without it, left click tackles and right click slides.', '<b>Double tap PASS for a through ball.</b> It never starts or stops a moment.']],
    [474, '23 Dec 2026', ['<b>No more green timing on shots:</b> hold SHOOT and release, that is all. The green zone on the power bar, the TIME IT bar and the green ring of the moments are gone. After the last click of a moment he does the move by himself.']],
    [473, '23 Dec 2026', ['<b>Every moment does what it says:</b> a pass is always played, also when the team-mate moved while you clicked. A dribble waits until the man is in front of him, beats him and bursts away. The shield ends with a turn and a sprint.', 'The match is slower while you click, so the situation stays the same.']],
    [471, '23 Dec 2026', ['<b>You choose your moments and connections:</b> they are all off now. Tap a player in My Club or your squad and switch on the ones you want. Only those come up in your matches. Connections can be switched on in the Squad page too.', '<b>A picture for every one:</b> when it comes up, what happens step by step, and a tip.', '<b>Slow motion:</b> when a moment or connection comes up you get about 3 to 4 seconds for the clicks, and the move itself starts in slow motion. Not online: there both players share the same clock.']],
    [470, '23 Dec 2026', ['<b>Only two buttons:</b> every signature moment and Team Connection is a cycle of clicks now, different each time (left, right, right, left). On a computer: left and right click (or Z and X). On a phone: PASS and SHOOT, and the next one lights up. With the ball, shoot once more when the ring is green.', 'You can keep running and steering while you do it.']],
    [469, '23 Dec 2026', ['<b>A small store:</b> nine packs. New player picks: Team of the Year (10M, keep 1 of 3; 20M, keep 3 of 5, with better players) and Team of the League (15M, keep 1 of 2).', '<b>Signature moments are combinations now:</b> type the keys on screen, then press SHOOT when the ring is in the green. Players of the Year have 10, Team of the Year cards 6, Team of the League and Player of the League cards 5.', '<b>Default buttons for everybody:</b> SPACE dribbles by itself (with Trickster he picks the trick), Q and E are your two special dribbles, X or right click shoots, Z or left click passes, C is the through ball. Change them in Buttons.', '<b>Crosses really bend,</b> most of all with Whipped Pass+. Finesse shots bend about half as much as before.', '<b>The computer crosses and takes corners properly:</b> whipped to the near post, the back post or the best header.', '<b>A smarter opponent:</b> the computer decides quicker, tackles and finishes better.', '<b>Bigger goals.</b>', '<b>Lucky and unlucky days:</b> about one player in five has a good day, one in five a bad one, and the weaker team gets a bit more luck.', '<b>More Dead Ball+</b> for the real free-kick takers. No card has the same PlayStyle twice.']],
    [468, '23 Dec 2026', ['<b>Shots from outside the box</b> (open play) go in 57% less, for you and for the computer.', '<b>Finesse shots</b> are weaker: they go in 30% less, from anywhere.', '<b>Fixed:</b> a keeper who catches the ball can no longer slide behind his own line with it and concede.']],
    [467, '23 Dec 2026', ['<b>Champions League clubs</b> always shoot on target, their passes have 95% less error, and they defend smarter: they read the play better and tackle cleaner.', '<b>25% slower:</b> the whole match, crosses included, at the same speed on every computer.']],
    [466, '23 Dec 2026', ['<b>Computer players play their position.</b> The striker is a poacher: he stays on the shoulder of the last defender, does not run back to defend, and moves into the box for the cross. Defenders stay at home, midfielders do the work in between, the winger on the far side stays high and wide for the counter.', '<b>Knockout matches:</b> every club thinks faster, plays more as a team and reads you sooner than in the league phase.']],
    [465, '23 Dec 2026', ['<b>Fast and dynamic again:</b> matches run about 25% faster than in the last versions.', '<b>The same speed on every computer.</b> On a slower computer or phone the match could go into slow motion. It keeps its speed now, and the picture gets lighter sooner when the machine cannot keep up.', '<b>Champions League:</b> the big clubs are smarter. They decide faster, pass truer, play more as a team and learn sooner how you play. The bigger the club, the stronger.']],
    [464, '23 Dec 2026', ['<b>Smaller players</b> in every match view.', '<b>No more close-ups.</b> The camera no longer zooms in on a shot, goals and replays are shown from your match view, and set pieces, Touchline and End to end are filmed from further away.']],
    [463, '23 Dec 2026', ['<b>The ball is 50% faster:</b> passes, shots and crosses fly the same path in less time.', '<b>You decide when your keeper rushes out.</b> Without the ball press Q or SPACE; on a phone press KEEPER. He stays in his goal otherwise. Only the Sweeper Keeper Gametrait makes a keeper come out by himself. Computer keepers follow the same rule.']],
    [462, '23 Dec 2026', ['<b>Two views are back:</b> Touchline (low, close to the grass) and End to end (behind your team). Pick them in Settings or with the Camera button in a match.']],
    [461, '23 Dec 2026', ['<b>You are more in control.</b> Players do half as much by themselves: Gametraits and Trickster+ dribbles start on their own half as often. When a pass is on its way and you steer, the receiver follows you and only runs to the ball by himself for the last 8 metres.']],
    [460, '23 Dec 2026', ['<b>Slower game.</b> Matches run almost 30% slower, online too, so you can see what is happening.', '<b>Bigger pitches.</b> Every pitch has 50% more grass: 7v7, 5v5, duels and training.']],
    [459, '23 Dec 2026', ['<b>No card limit any more.</b> Play with as many Team of the Year, Icon or other special cards as you like. The 5M fee is gone.', '<b>Special packs are harder.</b> Special cards are much rarer in every pack that is not guaranteed, and the highest rated ones are rarer in the guaranteed packs too. The chances on each pack are the real ones.', '<b>New card pictures.</b> Realistic, smaller heads and slightly fuller bodies on every card. Haaland has a blond buzz cut, Bellingham has more hair on top and no beard.']],
    [458, '23 Dec 2026', ['<b>Icons and Heroes.</b> 137 Icons and 97 Heroes with their FC 26 / FC 27 ratings, from Pelé and Maradona (95) to the Heroes (85 to 89). Every one has his own look, card and film, 1 or 2 PlayStyles+ and one Gametrait+.', 'Icon Guaranteed Pack: 1M for one Icon. Icon Pack: 550,000, not guaranteed. Hero packs: 700,000 and 400,000. Icons and Heroes always have full chemistry.', '<b>Better heads.</b> Every player has his own head shape, hairline and jawline. Hair, eyes and beards are redrawn in game and on all cards. Haaland has his long hair again, and Messi, Mbappé and Dembélé are redone.']],
    [456, '23 Dec 2026', ['<b>Walkout films.</b> A special card that comes out of a pack now gets his own film: he walks in through the dark, his country, position and club pass by, the lights go on, he shows what he is known for, his card is built and he celebrates next to it. The whole opening lasts 40 seconds or more. Every player has his own entrance, world, moves and title. Tap for the next part, SKIP to end it.', '<b>Card limit:</b> lifting the limit of 3 for one card type costs 5M.']],
    [455, '23 Dec 2026', ['<b>Champions League knockouts are two legs</b>, played back to back: leg 1 is 5v5, leg 2 is 7v7, and the goals of both count. After leg 1 you go down the tunnel: welcome to leg 2.', '<b>New match preview</b> on Champions League nights: the two stars face to face, both teams compared, and what is at stake.', '<b>Smarter, organized AI.</b> One man goes to the ball, one covers, everybody else takes his own opponent. The computer also decides by itself when to use a connection or a special moment.', '<b>3 card limit.</b> At most 3 Team of the Year cards (all clubs together) and at most 3 of every other special type can play at once. 5M coins lifts the limit of one type for good.', '<b>Goals against cost coins:</b> 75% of what a goal you score pays. A defeat costs 75% of a win.', '<b>The ball is always a real 3D ball</b>, the same size next to the players in every camera, and it goes into the net, behind the threads. The cameras that made the players big (Wide, Close, Touchline, End to end) are gone.']],
    [454, '23 Dec 2026', ['<b>Special Moments:</b> every Player of the Year has 10 things he really does in matches, every Player of the League has 5. When the moment is right it comes up one time in four: press <b>E</b>, or on a phone the glowing DRIBBLE button. Your stick picks the side or the man.', 'Dribbles, sprints, shots, passes, crosses, tackles and saves. Mbappé pushes it past his man twice, Yamal cuts in and shoots, Donnarumma makes himself two metres wide. The full list is on each card.', '<b>Player of the League</b> moments turn one PlayStyle right up while they happen.', '<b>Long Ball Pass+:</b> the runner never stops, the ball drops into his stride.', '<b>PlayStyles are stronger</b> and light up when they work.', '<b>Gametraits</b> now wait for the moment you would want, and yours never fires while you hold a button or steer away. They come off 95% for Players and Teams of the Year, 90% for the League cards, 80% for everybody else.', 'The computer uses moments too, by its own choice.']],
    [453, '23 Dec 2026', ['<b>Team of the League:</b> the best side of every big league, 93 to 95. Man City, Barcelona, Inter, Bayern and Lens, plus Galatasaray as a bonus. 82 new cards in their own shirt pattern.', '<b>Player of the League (96):</b> Haaland, Mbappé, Olise, Dimarco, Lepaul and Osimhen on a card cut like a gem with a crown on top. No other card has this shape.', '<b>39 new Team Connections</b> built on how these clubs really play. Four new kinds: the striker who drops deep (Kane), the cutback (City), the counter-attack (Lens) and the offside trap (Barcelona).', '<b>New clubs:</b> Lens and Galatasaray with 28 players, and Esteban Lepaul, top scorer of France.', '<b>Store sections</b> so you find your pack faster, and all new cards are on show in the Promo Shop.']],
    [451, '23 Dec 2026', ['<b>New shooting animations:</b> power shot, long shot, finesse whip, pressed shot, weak foot, turn and shoot, toe-poke, low drive. The camera moves in while the player taps the ball and lines it up, and big strikes slow down for a moment.', '<b>Pressed shots:</b> with a defender holding you, you get less power. Strong players lose less.', '<b>New crosses, long balls, through balls and passes</b> with a real swing you can see.', '<b>Real sprinting:</b> body right forward, knees up, arms pumping. Top speed is now 38 km/h for 99 pace.', '<b>Touches:</b> good feet keep the ball close, weaker feet knock it further ahead.', '<b>Trickster+:</b> every dribble button does the best move for the moment, and one time in three he beats a man by himself. <b>Technical+:</b> full speed with the ball, and one tackle in six misses him.']],
    [450, '23 Dec 2026', ['<b>Team Connection combos:</b> press PASS when the name shows, then press the buttons on the screen in the right order. W A S D on a computer; on a phone your buttons turn into A to F. A wrong button or running out of time breaks the play, a quick combo gives the runner a boost.', '<b>Cards of the Year:</b> see every Player of the Year and Team of the Year card in the Promo Shop, with the ones you own.', '<b>Guaranteed Team of the Year packs</b> now cost 15M. A TOTY card is certain, a starting eleven card is a 40% chance.']],
    [449, '22 Dec 2026', ['<b>More animations:</b> keepers jump to claim the ball, defenders shuffle side to side in front of you, tripped players really stumble, and a proper jumping fist pump after a goal.']],
    [448, '22 Dec 2026', ['<b>Goal camera:</b> when the scorer reaches the corner, the camera drops onto the grass in front of him and swings round.', '<b>Team and Player of the Year goals:</b> the floodlights go down, a spotlight finds him and flares burn in his colours.', '<b>Overhead kicks</b> from players with Acrobatic, bigger volleys, higher headers and softer first touches.', '<b>Better shaped players:</b> still blocks, now with a waist, thighs, calves and slim ankles.']],
    [447, '22 Dec 2026', ['<b>Every player checked against his real 2026/27 picture:</b> hair, colour, beard, headband and skin, on the cards and in the match. Faces look at you now.', '<b>Team of the Year opening:</b> 30 seconds, worst card to best, with clues but no names. Without a big card it is a 15 second show. Player of the Year cards rated 94+ get it too.', '<b>Shooting:</b> finesse shots start wide and bend into the far post, knuckleballs really wobble, Power Shots only from outside the box, and you see which foot he hits it with.', '<b>Passing:</b> Pinged Pass spins straight over the grass, Incisive Pass bends round defenders on the ground.', '<b>PlayStyles are twice as strong</b> and twice as accurate.', '<b>New running, sprinting and dribbling,</b> from slow-motion film, and up to 4 stepovers in a row on the move.', '<b>No stat above 98</b> on any card. Team of the Year packs are cheaper (500k and 5.5M) and a little harder to hit.']],
    [446, '22 Dec 2026', ['<b>Team of the Year: Arsenal and PSG.</b> 34 new cards rated 94 to 97, each with his own pose, and four new packs in the Store.', '<b>Team Connections:</b> 2 or 3 of these players in your side unlock secret plays, like Vitinha to Kvaratskhelia, one touch, and Dembélé is through. When the name shows, press PASS. The Squad page shows which ones you have.', '<b>Gold Gametraits</b> on Players of the Year: red and gold, and they wait for the perfect moment. A gold Pinpoint Cross sends the striker to the box first, then bends the ball onto his head.', '<b>Every player card is pixel art again,</b> with better light, faces and hair.', '<b>Fixed:</b> Ghost Runner, Box Crasher, Shadow Marker and Charge Defender now really make their runs.']],
    [445, '22 Dec 2026', ['<b>The game is now 7v7,</b> keeper included, on a pitch a little bigger than Rush 5v5. As quick as 5v5, but with offside.', '<b>Seven new formations:</b> 2-3-1, 3-2-1, 2-2-2, 2-1-3, 3-1-2, 1-3-2 and 2-1-2-1. Your best seven are picked for you; the others moved to your bench.', '<b>Chemistry</b> is out of 21 with 7 players. SBCs still use 11.', '<b>New player pictures on every card:</b> real light and shadow, skin, hair, cloth folds and faces, no more pixels.', '<b>Cards:</b> metal frame, stadium lights behind the player and sharper text.', '<b>Fixed:</b> real flags for every country (15 had none), award names that ran off the badge, OUT OF POS over the rating, keepers with gloves through their sleeves, and auto-subs crashing with a second keeper.']],
    [443, '22 Dec 2026', ['<b>Champions League:</b> pay 5,000,000 coins to go straight to the Round of 16.', '<b>Shorter league phase:</b> 4 matches instead of 8.']],
    [442, '22 Dec 2026', ['<b>Trade room (Market):</b> link up with a friend by code and swap up to 5 players each, with coins if you like.', '<b>Fair trades:</b> cards are valued by overall and market price, and an unfair trade is blocked.', '<b>Gifts:</b> give up to 3 players a day to a friend.']],
    [441, '22 Dec 2026', ['<b>High graphics on laptops:</b> laptops with a touch screen, 4 cores or 4 GB are no longer treated like phones.', '<b>2K picture:</b> computers now play at 1440 lines with smooth edges, finer shadows and more contrast. Change it in Settings, Performance, Picture quality.']],
    [440, '22 Dec 2026', ['<b>Nobody can take the ball off a goalkeeper</b> who has it in his hands or at his feet in his own box.', '<b>Solid keepers:</b> a slow ball no longer rolls through the goalkeeper. He gathers it, on his feet or on the ground.', '<b>New shooting animations:</b> a full power strike with a jump, a low drive with the chest over the ball, and a finish at full stretch. Every shot has a bigger, longer swing.']],
    [439, '22 Dec 2026', ['<b>No hands on a back pass:</b> when a team-mate plays the ball back, the keeper has to use his feet.']],
    [438, '22 Dec 2026', ['<b>Curved ground passes:</b> passes along the grass now bend, and players with good curve or a passing PlayStyle bend them around a defender in the way.', '<b>Stronger PlayStyles:</b> normal PlayStyles work about 60% harder. Passing PlayStyles are more accurate.', '<b>Better first touch:</b> the ball stays closer when a player takes it in, most of all with First Touch.', '<b>Solid bodies:</b> an opponent\'s pass no longer goes through your players. It hits them, or they win it.']],
    [437, '22 Dec 2026', ['<b>Free kicks on phones fixed:</b> PASS, THROUGH and LONG BALL work again from far out in landscape, and closer free kicks now have a PASS button too.', 'The 8M PFTY Featured Pack is gone. One you still hold is now a PFTY Storm Throne Pack.', 'Every 97 Vitinha was swapped for a Players of the Year midfielder rated below 94.', 'A defeat now costs 75% of what a win in that match pays.']],
    [436, '22 Dec 2026', ['<b>New match animations:</b> first touches with the foot, thigh and chest, hard stops, shoulder battles, runners who raise an arm for the ball and real two-handed throw-ins.', '<b>More feeling:</b> hands on the head after a near miss, team-mates clapping, a beaten keeper on his knees, and winners and losers at the final whistle.']],
    [435, '22 Dec 2026', ['<b>Win the Champions League and lift the trophy:</b> a full 3D ceremony with your own team, your captain, confetti, flames and fireworks.', '<b>Aim the long ball:</b> hold LONG BALL and move the landing spot with W A S D, the joystick or the cursor, then let go. A quick tap still finds the marked player.']],
    [434, '22 Dec 2026', ['<b>Champions League:</b> win the trophy for 20,000,000 coins. Every round is longer, pays more (1M to 3M a win) and has a stronger, smarter opponent.', '<b>Champions finals:</b> longer matches, 1,000,000 coins a win and up to 8,000,000 at the end.', '<b>Passes:</b> the player your pass will go to is always marked, and the ball goes to him. Fewer passes are cut out.', '<b>Twice the luck in every pack.</b> The new odds are on the packs.', '<b>Penalties:</b> your keeper now dives to the side you pick.']],
    [433, '22 Dec 2026', ['<b>Free PFTY pack every 30 minutes, even when you are not playing.</b> The clock keeps running with the game closed. Come back within a day and every pack is waiting (up to 48 at a time).']],
    [432, '22 Dec 2026', ['<b>Free kicks on phones, step by step:</b> you have 5 seconds to aim, then you choose where your player stands, then you hold SHOOT.', '<b>Position matters:</b> one side bends the ball in, the other side bends it out, and straight behind the ball is a knuckleball.']],
    [431, '22 Dec 2026', ['<b>Online:</b> matches run 32% faster, on a smaller pitch, with sharper team-mates. Both players need this version.', '<b>Online on phones:</b> the player who joins now gets the right buttons: PASS and SHOOT when he has the ball.', '<b>Fouls:</b> every foul stops play for a free kick or a penalty, with its own camera, aim and power bar, from anywhere on the pitch.', '<b>Free kicks on phones:</b> tap a spot in the goal or drag a finger to aim, then hold SHOOT. CURL and KNUCKLE have their own buttons.', '<b>Rivals:</b> pick 11v11, Rush 5v5, Penalties or Free kicks. Everyone in a mode waits in one queue, so Rivals players find each other.', '<b>Online shootouts:</b> both players take their own kicks and guard their own goal.', '<b>Extra time:</b> a match that is level after 90 minutes now goes to extra time, then to penalties.', '<b>100,000 coins at least for every win</b> once the Top 5 Leagues are open (not in Leagues C, B and A).']],
    [430, '22 Dec 2026', ['<b>Penalties:</b> choose first, then shoot. On a phone, tap one of six spots in the goal, then hold SHOOT.', '<b>In goal:</b> the taker waits until you have picked LEFT, STAY or RIGHT.', '<b>Shots:</b> slower and more natural. <b>Keepers</b> dive about half a second after the shot and no further than the ball.', '<b>Corners:</b> saved and blocked shots go behind for a corner much more often.', '<b>Net:</b> it catches the ball and moves in shootouts too.', '<b>Tied matches</b> go straight to a penalty shootout. The winner gets the win in the table too.', '<b>Champions League:</b> no daily match limit.', '<b>Phones:</b> Penalty and Free-kick shootout are on the Play page.']],
    [429, '22 Dec 2026', ['<b>PFTY packs:</b> cards now turn one by one, from the lowest to the highest, each with its own animation. Tap for the next card, or SKIP.', '<b>43 special scenes:</b> every Players of the Year player has his own.']],
    [428, '22 Dec 2026', ['<b>Free gift:</b> everybody gets one PFTY Half-Hour Pack with this update. Open it on Home or in the Store.', '<b>Free pack every 30 minutes you play</b> (it was every hour): a PFTY pack with a 15% chance of a Players of the Year card.', '<b>PFTY pack opening:</b> much more animation: neon floor, a wheel of cards, comets, breaking glass, fireworks, footballs and ribbons.']],
    [427, '22 Dec 2026', ['<b>PFTY packs from SBCs:</b> weaker. Players are rated 85 to 88 and a PFTY card is much rarer. Packs bought in the store are unchanged.', '<b>PFTY pack challenges:</b> now need a squad rated 85 (Arcade) or 88 (Crystal).']],
    [426, '22 Dec 2026', ['<b>Free-kick shootout:</b> new. Five free kicks each over a wall, then sudden death.', '<b>Penalty shootout:</b> now real kicks on the pitch with your own squad.', '<b>Curved crosses:</b> LONG BALL from the wing bends the ball into the box. A short press finds the nearest man, a long press the far post.', '<b>Back passes:</b> keepers play them with their feet, not their hands.', '<b>Phone menus:</b> cleaner, upright and sideways.', '<b>Players of the Year SBCs:</b> stricter. Squads rated 89 to 92, two players per nation and club at most, four leagues. PFTY cards won in the old SBCs were removed, pack ones stay.', '<b>Update log:</b> this page.']],
    [425, '22 Dec 2026', ['<b>Faster matches,</b> with the same playing time.', '<b>LONG BALL and DRIBBLE buttons</b> on phones, and a smaller match menu.', '<b>Through balls</b> go behind the defence. <b>Shots</b> dip and can knuckle. <b>Long balls</b> fly slower and higher.', '<b>Keepers</b> are twice as fast and rush out more. <b>Goals</b> have a real size.', '<b>Computer teams</b> pick a new game plan each match and change it during play.', '<b>Players of the Year SBCs:</b> 12 cards rated 90 to 94 and two daily pack challenges.', '<b>Replays</b> use the camera you play with. You can use the same player twice.']],
    [424, '22 Dec 2026', ['<b>No more login:</b> press Play and you are in.', '<b>Club codes on phones:</b> copy on one site, paste on the other.', '<b>Player looks:</b> hair and beards corrected for about 30 players.']],
    [423, '22 Dec 2026', ['<b>New card art and design:</b> pixel-art players with their own build, hair, skin and kit.']],
    [422, '22 Dec 2026', ['<b>Coached computer teams:</b> fewer needless back passes, more runs into space.', '<b>Income:</b> 90% more coins.']],
    [421, 'Dec 2026', ['<b>Passing:</b> players turn to their man and use the inside of the foot.', '<b>Left and right foot:</b> every player has his real stronger foot.']],
  ];
  const updHTML = u => `<ul style="line-height:1.7">${u[2].map(x => `<li>${x}</li>`).join('')}</ul>`;
  VIEWS.updates = () => `<h2>Update Log</h2>${UPDATES.map((u, i) => `<div class="px mb"><div class="row between"><h3>Version ${u[0]}${i ? '' : ' <span class="good">NEW</span>'}</h3><span class="dim">${u[1]}</span></div>${updHTML(u)}</div>`).join('')}`;
  /* v503 (JODIO): tokens (js/tokens.js) */
  const tkUi = () => Object.assign(RUT.Tokens.ui, { esc, toast, modal, close: closeModal, card: cardHTML, render: () => { updateHeader(); render(); }, play: tokenMatch });
  VIEWS.tokens = () => { tkUi(); return RUT.Tokens.view(); };
  /* v504 (JODIO): quick sell for tokens, straight from the card */
  function tokenSellBtn(itemId, c, it) {
    const Tk = RUT.Tokens; if (!Tk || !Tk.groupOf((it.promo && it.promo.type) || c.promo)) return '';
    tkUi(); const x = Tk.spares().find(s => s.id === itemId);
    if (x) return `<button class="btn c" data-act="tk" data-t="askin" data-v="${itemId}">Quick sell for ${fmt(Tk.tradeValue(x.c))} tokens</button>`;
    return State.isInSquad(itemId) ? '<span class="dim" style="font-size:7px">Take him out of your team to sell him for tokens</span>' : '';
  }
  function tokenMatch(m, opp) {
    const st = D(), Tk = RUT.Tokens;
    if (!st.squad.slots.every(Boolean)) { toast('Fill your whole team first.', 'bad'); return; }
    const team = State.matchCards(), why = Tk.blocked(m, team); if (why) { toast(why, 'bad'); return; }
    closeModal(); Tk.kickOff(m); App.rushOnce = false;
    const home = { name: st.clubName, short: 'RFC', cards: team }, away = Engine.buildOpponent(opp);
    runMatch({ tag: 'Token · ' + m.title, home, away, humans: [0], knockout: false, halfSeconds: 90, noSpeed: true, noSubs: true, styles: [myTac(), pickStyle('auto')],
      onEnd: res => finishMatch(res, away, { mult: 1, q: { mode: 'token' }, lossFee: 0, noGa: true, noFloor: true, after: r => Tk.finish(m, r) }),
      onQuit: () => { quitMatch(); if (m.stake) toast('You quit: your ' + m.stake + ' token stake is lost.', 'bad'); } });
  }
  VIEWS.trade = function () { Object.assign(RUT.Trade.ui, { esc, toast, modal, close: closeModal, card: cardHTML, view: () => App.view, header: updateHeader, offline: () => SET.net === 'offline' }); return RUT.Trade.html(); };      // v442 (JODIO): js/trade.js
  VIEWS.friends = function () {
    const F = RUT.Friends, list = F.list().sort((a, b) => (b.last || 0) - (a.last || 0) || a.name.localeCompare(b.name));
    const rows = list.map(f => { const n = f.w + f.d + f.l, a = f.agent && RUT.Agents.find(f.agent), ap = a && RUT.Agents.progress(a); return `<div class="mt" style="padding:8px;border:1px solid #334;border-radius:8px"><div class="row between"><b>${a ? '<span class="good">● ONLINE</span> [AI AGENT] ' : '<span class="good">HUMAN PLAYER</span> '}${esc(a ? a.displayName : f.name)}${a ? ` <span class="dim">@${esc(a.tag)}</span>` : ''}</b><span class="dim" style="font-size:11px">${ap ? `LV ${ap.level} · OVR ${ap.rating} · ${ap.wins}-${ap.draws}-${ap.losses}` : n ? `W${f.w} D${f.d} L${f.l} · goals ${f.gf}-${f.ga}` : 'No matches yet'}</span></div><div class="row mt" style="gap:6px">${a ? `<button class="btn sm y" data-act="agent-play" data-agent="${a.id}">Play now</button><button class="btn sm c" data-act="agent-chat" data-agent="${a.id}">Chat</button>` : `<button class="btn sm y" data-act="fr-invite" data-n="${esc(f.name)}">Invite to play</button><button class="btn sm" data-act="fr-copy" data-n="${esc(f.name)}">Copy message</button>`}<button class="btn sm r" data-act="fr-remove" data-n="${esc(f.name)}">Remove</button></div></div>`; }).join('');
    const agents = RUT.Agents.list.map(a => { const p = RUT.Agents.progress(a), added = !!F.find(a.id); return `<div style="padding:7px;border:1px solid #27364d;border-radius:7px"><div><span class="good">●</span> <b>${esc(a.displayName)}</b> <span class="dim">@${esc(a.tag)} · [AI]</span></div><div class="dim" style="font-size:8px">LV ${p.level} · OVR ${p.rating} · ${esc(a.style)}</div><div class="row mt">${added ? '<span class="good" style="font-size:8px">FRIEND</span>' : `<button class="btn sm" data-act="agent-add" data-agent="${a.id}">Add</button>`}<button class="btn sm y" data-act="agent-play" data-agent="${a.id}">Play</button></div></div>`; }).join('');
    return `<h2>Friends</h2>
      <div class="px"><h3>Add a friend</h3><p class="dim" style="font-size:11px">Type their exact club name. Your friend code is your club name: <b class="gold">${esc(D().clubName)}</b>. Friends are saved with your club.</p>
        <div class="row" style="gap:6px"><input id="fr-name" placeholder="CLUB NAME" maxlength="20" style="width:200px" autocomplete="off"><button class="btn y" data-act="fr-add">Add friend</button></div><p id="fr-msg" class="dim" style="font-size:11px"></p></div>
      <div class="px mt"><h3>Trade room</h3><p class="dim" style="font-size:11px">Swap players with a friend or give one as a gift.</p><button class="btn y" data-act="nav" data-v="trade">Open Trade room</button></div>
      <div class="px mt"><h3>Your friends (${list.length})</h3>${rows || '<p class="dim" style="font-size:11px">No friends yet. Add a club above, or tap Add friend after an online match.</p>'}
        <p class="dim" style="font-size:11px">Invite to play opens Online, makes a game code and copies a message you can send to your friend. The head-to-head record updates after each online match against them.</p></div>
      <div class="px mt"><h3>Online FC Agents (50)</h3><p class="dim" style="font-size:9px">Always-available computer opponents with persistent public progression. They play through the normal match AI and are clearly tagged as AI.</p><div class="grid cols-3">${agents}</div></div>`;
  };
  VIEWS.quests = function () {
    const Q = RUT.Quests, tab = App.questTab || 'all', all = Q.list(), ready = all.filter(q => q.ready).length;
    const shown = all.filter(q => tab === 'all' || q.cat === tab);
    const rank = q => (q.ready ? 0 : q.claimed ? 3 : q.locked ? 2 : 1);
    shown.sort((a, b) => rank(a) - rank(b) || (a.cat === 'league' && b.cat === 'league' ? (a.tier || 0) - (b.tier || 0) : 0) || Object.keys(Q.DIFF).indexOf(a.diff) - Object.keys(Q.DIFF).indexOf(b.diff));
    const done = all.filter(q => q.claimed || q.p >= q.goal).length;
    const card = q => { const d = Q.DIFF[q.diff], pc = Math.round(100 * q.p / q.goal), pk = q.reward.packs ? ' + ' + Q.packText(q.reward.packs) : '';
      return `<div class="qcard ${q.ready ? 'ready' : ''} ${q.claimed ? 'claimed' : ''} ${q.locked ? 'locked' : ''}">
        <div class="row between"><b>${esc(q.title)}</b><span class="qdiff" style="background:${d.color}">${d.name}</span></div>
        <div class="qbar"><i style="width:${pc}%"></i></div>
        <div class="row between"><span class="dim" style="font-size:8px">${q.locked ? esc(q.lock) : fmt(q.p) + ' / ' + fmt(q.goal)}</span><span class="gold" style="font-size:8px">+${fmt(q.reward.coins)}${esc(pk)}</span></div>
        <div style="margin-top:6px">${q.claimed ? '<span class="good" style="font-size:8px">Claimed' + (q.daily ? ' (back tomorrow)' : '') + '</span>' : q.ready ? `<button class="btn sm y" data-act="q-claim" data-id="${q.id}">Claim</button>` : ''}</div></div>`; };
    return `<h2>Quests <span class="dim" style="font-size:9px">${done}/${all.length} done</span></h2>
      <div class="row mb" style="flex-wrap:wrap;gap:6px">${Q.CATS.map(([k, l]) => `<button class="btn sm ${tab === k ? 'y' : ''}" data-act="q-tab" data-t="${k}">${l}</button>`).join('')}
        <span style="margin-left:auto">${ready ? `<button class="btn y" data-act="q-claimall">Claim all (${ready})</button>` : '<span class="dim" style="font-size:8px">Nothing to claim</span>'}</span></div>
      ${RUT.Tokens && (tab === 'all' || tab === 'daily') ? (tkUi(), `<div class="mb">${RUT.Tokens.dailyHTML()}</div>`) : ''}
      <p class="dim" style="font-size:7px;line-height:1.9">Easy quests pay a little, hard ones pay a lot, and league quests pay more the higher the league. Daily quests reset at midnight and pay more the higher your league (x${Q.dailyMult()} now). Leagues you have already climbed out of count as done.</p>
      <div class="grid cols-3">${shown.map(card).join('')}</div>`;
  };

  /** Full-screen match overlay shared by Kick Off and Casual: canvas, camera / speed / pause / quit, touch pad for player 1. */
  /* v113: the in-match tactics panel */
  const TAC_BTNS = [['attack', 'Attack more', '1'], ['defend', 'Defend more', '2'], ['pressUp', 'Press higher', '3'], ['pressDown', 'Press lower', '4'], ['lineUp', 'Line up', '5'], ['lineDown', 'Line down', '6'], ['wide', 'Play wider', '7'], ['narrow', 'Play narrower', '8'], ['direct', 'More direct', '9'], ['short', 'Short passing', ''], ['counter', 'Counter', ''], ['reset', 'Reset', '']];
  const tacPopHTML = () => `<div class="tac-pop" hidden><div class="tp-h">TACTICS <small></small></div><div class="tp-g">${TAC_BTNS.map(([k, l, h]) => `<button class="btn sm" data-mact="tq" data-k="${k}">${h ? '<span class="kbd">' + h + '</span>' : ''}${l}</button>`).join('')}</div><div class="tp-s dim"></div></div>`;
  function tacPopFill(tp, m, team, msg) {
    const n = (m.qn && m.qn[team]) || {}, names = { att: 'Attack', prs: 'Press', ln: 'Line', wd: 'Width', dr: 'Directness', cn: 'Counter' };
    const st = Object.keys(n).filter(k => n[k]).map(k => names[k] + ' ' + (n[k] > 0 ? '+' : '') + n[k]).join(' · ');
    tp.querySelector('.tp-s').textContent = msg || (st ? 'Now: ' + st : 'Your starting tactic. Each press moves it one step (two at most).');
    const log = (m.autoLog || []).filter(x => x.team === team).slice(-1)[0];
    tp.querySelector('small').textContent = false ? (log ? '· coach: ' + log.label.toLowerCase() : '· auto coach on') : '';
  }

  /* v430 (JODIO): on a phone you choose first, then shoot. A penalty (in a match or a shootout) and a free kick of the shootout show the goal split in six: tap where it should go, tap again to change, then hold SHOOT.
   * In goal: LEFT, STAY or RIGHT, and the taker waits for your pick. Everything goes through the finger's aim or the stick, so recordings and online matches see ordinary inputs. */
  function penTouch(m, wrap, hu) {
    let mode = '', el = null, aimed = null, key = null, drag = null, pt = null, since = 0, t0 = 0, want9 = null, sent = 0; const view = wrap.querySelector('canvas');
    const clear = () => { if (el) el.remove(); el = null; mode = ''; aimed = null; t0 = 0; want9 = null; wrap.classList.remove('fk-pos', 'pt-on', 'pt-pick', 'pt-ready', 'pt-keep', 'fk-on', 'pt-far'); if (drag) drag.remove(); drag = null; pt = null; const c9 = m.ctls && m.ctls[hu]; if (c9) c9.lngW = null; };
    const ready = () => { if (wrap.classList.contains('pt-ready') || !el) return; wrap.classList.remove('pt-pick'); wrap.classList.add('pt-ready');
      if (!wrap.classList.contains('fk-on')) { el.querySelector('.pt-h').textContent = '2. HOLD SHOOT, THEN LET GO'; return; }
      wrap.classList.add('fk-pos'); if (drag) drag.remove(); drag = null; el.querySelector('.pt-h').textContent = '2. POSITION, THEN HOLD SHOOT'; const nx = el.querySelector('.pt-next'); if (nx) nx.remove();      // v432 (JODIO): the aim is set; now choose where the taker stands
      const L = lefty(), bx = document.createElement('div'); bx.className = 'fk-row'; bx.innerHTML = [[-1, '\u25C0 LEFT', L ? 'outside curl' : 'inside curl'], [0, 'BEHIND', 'knuckleball'], [1, 'RIGHT \u25B6', L ? 'inside curl' : 'outside curl']].map(([v, a, b]) => `<button data-p="${v}">${a}<small>${b}</small></button>`).join(''); el.appendChild(bx); };
    const lefty = () => { const o = m.ball.owner; return !!(o && m.leftFoot(o)); }, posNow = () => { const c = m.ctls[hu], n = lefty() ? 1 : -1; return c.spKnuckle ? 0 : (c.spCurve || 1) > 0 ? n : -n; };
    const stick = (x, y) => { m.setStick(x, y, false); setTimeout(() => m.setStick(0, 0, false), 130); };
    const place = () => {      // the six fields lie on the goal, wherever the camera shows it
      const pr = m.proj, r = view.getBoundingClientRect(), D = RUT.Engine.dims(), G = RUT.Engine.goal(), own = m.ball.owner; if (!pr || !own || !el) return; const gx = m.teams[own.team].dir > 0 ? D[0] : 0, a = pr(gx, D[1] / 2 - G[0], G[1]), b = pr(gx, D[1] / 2 + G[0], 0), VW = view.width / view.height * 360, k = Math.min(r.width / VW, r.height / 360), ox = r.left + (r.width - VW * k) / 2, oy = r.top + (r.height - 360 * k) * (innerWidth < innerHeight ? 0 : 0.5);
      const w0 = wrap.getBoundingClientRect(), x1 = Math.min(a.x, b.x) * k + ox - w0.left, x2 = Math.max(a.x, b.x) * k + ox - w0.left, y1 = Math.min(a.y, b.y) * k + oy - w0.top, y2 = Math.max(a.y, b.y) * k + oy - w0.top; const Z = el.querySelector('.pt-goal'), ok = x2 - x1 > 24 && performance.now() - since > 1100 && y2 - y1 > 14 && x1 > -40 && x2 < r.width + 40; Z.hidden = !ok; if (!ok) return; Z.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${y2 - y1}px`; };
    const tick = () => {
      if (!wrap.isConnected || m.stopped) { clear(); return; } requestAnimationFrame(tick); const o = m.ball.owner, S = m._so, mfk = !S && !m.penaltyKick && m.sp && m.sp.kind === 'FREE KICK' && m.sp.taker === o, fk = !!(S && S.fk || mfk), lng = mfk && m.ctls[hu] && o.team === hu && (q => q && q.lng)(m.spMode(o, m.ctls[hu])), live = o && !o._runUp && (m.penaltyKick || fk && m.sp) && (m.phase === 'play' || !mfk) && !m.paused && !(S && S.res), c = m.ctls[hu], want = !live ? '' : o.team === hu && c ? (lng ? 'far' : 'kick') : o.team !== hu && c && !mfk ? 'keep' : '';
      const id = want ? want + (S ? 's' + (S.taker && S.taker.slot) + S.taker.team : 'm') : ''; if (id !== key) { key = id; clear(); if (want) {
        if (want === 'keep' && c) { c.mouseP = null; c.mouseK = false; c.touch = null; if (m.net) m.net.touch = null; }      // v434: the spot of your last kick must not steer your keeper
        mode = want; el = document.createElement('div'); el.className = 'pt pt-' + want + (fk ? ' fk' : ''); since = performance.now(); if (want === 'far') wrap.classList.add('pt-far'); else wrap.classList.add('pt-on', want === 'kick' ? 'pt-pick' : 'pt-keep'); if (fk && want === 'kick') wrap.classList.add('fk-on');
        if (fk && want !== 'keep') {      // v431 (JODIO): put a finger anywhere on the picture and drag: the target follows it
          drag = document.createElement('div'); drag.className = 'pt-drag'; wrap.appendChild(drag); const mv = ev => { ev.preventDefault(); const M = m.screenToPitch(ev.clientX, ev.clientY), o = m.ball.owner, S = o && m.spMode(o, m.ctls[hu]), pr = m.proj; if (!M || !S || !pr) return; const D = RUT.Engine.dims(); m.ctls[hu].lngW = S.lng ? m.lngAt(M, S) : null; pt = S.lng ? () => M : (q => () => m.proj(S.gx, q[0], q[1]))(m.underCursor(M, (y, z) => pr(S.gx, y, z), D[1] / 2, 1.2)); aimed = null;      // the point on the goal or the grass, so it stays put while the camera turns
          if (el) el.querySelectorAll('[data-q]').forEach(x => x.classList.remove('on')); };
          drag.addEventListener('pointerdown', ev => { try { drag.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ } mv(ev); }); drag.addEventListener('pointermove', ev => { if (ev.buttons || ev.pointerType === 'touch') mv(ev); }); }
        el.innerHTML = want === 'far' ? '<div class="pt-h">DRAG TO AIM, THEN PASS OR LONG BALL</div>' : want === 'kick' ? `<div class="pt-goal">${[0, 1].map(r => [0, 1, 2].map(q => `<button data-q="${q}" data-r="${r}" aria-label="${['Left', 'Middle', 'Right'][q]} ${r ? 'low' : 'high'}"></button>`).join('')).join('')}</div><div class="pt-h">1. TAP WHERE TO SHOOT</div>${fk ? '<button class="pt-next" data-next="1">DONE</button>' : ''}`
          : `<div class="pt-h">${fk ? 'MOVE YOUR KEEPER' : 'PICK YOUR DIVE'}</div><div class="so-pick">${[['\u25C0 LEFT', -1], [fk ? 'MIDDLE' : 'STAY', 0], ['RIGHT \u25B6', 1]].map(([l, v]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`; wrap.appendChild(el);
        el.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* no motor */ }
          if (b.dataset.next) { ready(); return; } if (b.dataset.p) { want9 = +b.dataset.p; return; } if (wrap.classList.contains('fk-pos')) return;
          if (mode === 'keep') { const v = +b.dataset.v; if (fk && m.net) { const gy = m._so ? m._so.gy : 0, d = v || -Math.sign(gy); if (v || Math.abs(gy) > 0.1) { m.setStick(d, 0, false); setTimeout(() => m.setStick(0, 0, false), v ? 220 : Math.abs(gy) / 4.5 / (m.tempo || 1) * 1000); } } else if (fk) { if (m._so) m._so.gy = v ? Math.max(-3.6, Math.min(3.6, m._so.gy + v * 1.2)) : 0; } else stick(v, v ? 0 : 1); if (!fk) el.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); return; }
          aimed = b; pt = null; el.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('on', x === b)); if (!fk) ready(); }); } }
      if (pt && (mode === 'kick' || mode === 'far')) { const c9 = m.ctls[hu], q = pt(); if (c9 && Number.isFinite(q.x) && Math.abs(q.x) < 5000) { c9.mouseP = { x: q.x, y: q.y }; c9.mouseOn = performance.now(); c9.mouseK = true; } }
      if (mode === 'kick' && fk) {
        const now = performance.now(), gone = el.querySelector('.pt-goal').hidden;
        if (!wrap.classList.contains('fk-pos')) {      // five seconds to aim, counted from the moment he can see the goal
          if (!t0 && (!gone || now - since > 2200)) t0 = now; const left = t0 ? Math.max(0, 5 - (now - t0) / 1000) : 5, h = el.querySelector('.pt-h'), tx = `1. AIM  ${Math.ceil(left)}`; if (h.textContent !== tx) h.textContent = tx; h.style.setProperty('--t', left / 5); if (left <= 0) ready();
        } else {      // the taker's place travels as ordinary button presses, so online matches stay the same on both screens
          if (want9 != null && m.ctls[hu] && now - sent > 450) { if (posNow() === want9) want9 = null; else { const a = want9 === 0 ? 'pass' : 'through'; sent = now; m.press(a, true, hu); setTimeout(() => m.press(a, false, hu), 40); } }
          const at = want9 == null ? posNow() : want9; el.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', +x.dataset.p === at)); }
      }
      if (mode === 'kick' && !fk && !wrap.classList.contains('pt-ready') && performance.now() - since > 2200 && el.querySelector('.pt-goal').hidden) ready();      // the goal is out of the picture: never leave him without a SHOOT button
      if (mode === 'kick') { place(); if (aimed && !el.querySelector('.pt-goal').hidden) { const r = aimed.getBoundingClientRect(), q = +aimed.dataset.q; m.mouse('aim', r.left + r.width * (q === 0 ? 0.42 : q === 2 ? 0.58 : 0.5), r.top + r.height * (+aimed.dataset.r ? 0.62 : 0.5), hu); } } };
    requestAnimationFrame(tick);
  }

  /* v419: the shootout is played on the real pitch, kick by kick: you aim and strike your side's, and pick the dive against theirs. The strip on top keeps the score. */
  function shootout3D(m, wrap, hu, done, fk) {
    const FK = [[20, -5], [22, 7], [24, -10], [19, 9], [26, 0]], fst = p => p.card.sub.fkAccuracy || p.card.sub.freeKickAccuracy || p.card.sub.curve || 60;      // v426: the five spots of the free-kick shootout
    const pstat = p => fk ? fst(p) + (p.tr.has('fk') ? 12 : 0) : (p.card.sub.penalties || 50) + (p.tr.has('pen') ? 25 : 0), takers = [0, 1].map(t => m.players.filter(p => p.team === t && !p.isGK).sort((a, b) => pstat(b) - pstat(a))), gks = [0, 1].map(t => m.players.find(p => p.team === t && p.isGK)), sc = [0, 0], kicks = [[], []], keep = { t: m.t, dir: m.teams.map(t => t.dir), stats: JSON.stringify(m.stats) };
    const box = document.createElement('div'); box.className = 'so-bar'; wrap.appendChild(box); wrap.classList.add('so-on'); wrap.classList.add(fk ? 'so-fk' : 'so-pens'); const sleep = ms => new Promise(r => setTimeout(r, ms)), alive = () => wrap.isConnected && !m.stopped;
    const draw = (now, msg) => { box.innerHTML = `<div class="so-in">${[0, 1].map(t => `<div class="so-t ${t === hu ? 'me' : ''} ${now === t ? 'on' : ''}"><b>${esc(m.teams[t].name)}</b><span>${Array.from({ length: Math.max(5, kicks[t].length + (now === t ? 1 : 0)) }, (_, i) => `<i class="${kicks[t][i] == null ? (now === t && i === kicks[t].length ? 'n' : '') : kicks[t][i] ? 'g' : 'x'}"></i>`).join('')}</span><em>${sc[t]}</em></div>`).join('')}</div>${msg ? `<div class="so-m">${msg}</div>` : ''}`; };
    return (async () => {
      m.score = m.score.slice(); draw(-1, fk ? 'FREE-KICK SHOOTOUT' : 'PENALTY SHOOTOUT'); await sleep(1500); let over = false;
      for (let r = 0; r < 30 && alive() && !over; r++) for (const t of [0, 1]) {
        if (!alive()) return; const k = takers[t][r % takers[t].length]; draw(t, `${esc(k.card.name)} <small>${fk ? 'FREE KICKS ' + Math.round(fst(k)) + ' · ' + Math.round(Math.hypot(...FK[r % 5])) + ' M' : 'PENALTIES ' + Math.round(k.card.sub.penalties || 50)}</small>`);
        const res = await new Promise(ok => { m.soKick(k, gks[1 - t], ok, fk ? { d: FK[r % 5][0], y: FK[r % 5][1] } : null); const w = setInterval(() => { if (!alive()) { clearInterval(w); ok(null); } else if (!m._so) clearInterval(w); }, 500); }); if (res == null || !alive()) return;
        const g = res === 'goal'; kicks[t].push(g); if (g) sc[t]++; draw(-1, g ? 'GOAL!' : res === 'saved' ? 'SAVED!' : res === 'blocked' ? 'BLOCKED!' : 'MISSED!'); await sleep(500);
        const left = n => Math.max(0, 5 - n); if (r < 5 && (sc[0] + left(kicks[0].length) < sc[1] || sc[1] + left(kicks[1].length) < sc[0])) { over = true; break; } if (t === 1 && r >= 4 && sc[0] !== sc[1]) over = true;
      }
      if (!alive()) return; draw(-1, `${esc(m.teams[sc[0] > sc[1] ? 0 : 1].name)} WIN ${Math.max(...sc)} - ${Math.min(...sc)}`); await sleep(2000);
      m.t = keep.t; m.teams.forEach((t, i) => { t.dir = keep.dir[i]; }); m.stats = JSON.parse(keep.stats); box.remove(); wrap.classList.remove('so-on', 'so-pens', 'so-fk'); done({ sc, kicks });
    })();
  }

  /** v431: the strip on top during an online shootout (the kicks themselves run inside the match, the same on both screens). */
  function netShootBar(m, wrap, hu) {
    let box = null, last = ''; const iv = setInterval(() => {
      if (!wrap.isConnected || m.stopped) { clearInterval(iv); return; } const H = m._sho; if (!H || m.over && !m._so) { if (box && m.over) { box.remove(); box = null; wrap.classList.remove('so-on', 'so-pens', 'so-fk'); } return; }
      if (!box) { box = document.createElement('div'); box.className = 'so-bar'; wrap.appendChild(box); wrap.classList.add('so-on', H.fk ? 'so-fk' : 'so-pens'); }
      const k = H.k, txt = H.msg ? esc(H.msg) : k ? `${esc(k.card.name)} <small>${H.now === hu ? 'YOUR KICK' : 'YOU ARE IN GOAL'}</small>` : '', key = H.n + '|' + H.now + '|' + txt; if (key === last) return; last = key;
      box.innerHTML = `<div class="so-in">${[0, 1].map(t => `<div class="so-t ${t === hu ? 'me' : ''} ${H.now === t ? 'on' : ''}"><b>${esc(m.teams[t].name)}</b><span>${Array.from({ length: Math.max(5, H.kicks[t].length + (H.now === t ? 1 : 0)) }, (_, i) => `<i class="${H.kicks[t][i] == null ? (H.now === t && i === H.kicks[t].length ? 'n' : '') : H.kicks[t][i] ? 'g' : 'x'}"></i>`).join('')}</span><em>${H.sc[t]}</em></div>`).join('')}</div>${txt ? `<div class="so-m">${txt}</div>` : ''}`;
    }, 100);
  }

  /* v136 (JODIO): in a knockout match the human takes the penalty shootout kicks: pick a corner, stop the timing bar; as the keeper pick the dive. The AI side's kicks use the old odds. */
  function askPens(m, wrap, hu, done) {
    if (m.hx >= 5 && m.soKick && m.gfx === '3d' && !m._u3Fail) return shootout3D(m, wrap, hu, done);
    const pstat = p => Math.min(99, p.card.sub.penalties + (p.tr.has('pen') ? 25 : 0));
    const sorted = t => m.players.filter(p => p.team === t && !p.isGK).sort((a, b) => pstat(b) - pstat(a));
    const takers = [sorted(0), sorted(1)], gks = [0, 1].map(t => m.players.find(p => p.team === t && p.isGK));
    const sc = [0, 0], kicks = [[], []], box = document.createElement('div'); box.className = 'pk'; wrap.appendChild(box);
    const sleep = ms => new Promise(r => setTimeout(r, ms)), alive = () => wrap.isConnected, rnd = Math.random;
    const tally = () => [0, 1].map(t => `<div class="pk-row ${t === hu ? 'me' : ''}"><b>${esc(m.teams[t].name)}</b><span class="pk-dots">${Array.from({ length: Math.max(5, kicks[t].length) }, (_, i) => `<i class="${kicks[t][i] == null ? '' : kicks[t][i] ? 'g' : 'x'}"></i>`).join('')}</span><em>${sc[t]}</em></div>`).join('');
    const show = (title, body) => { box.innerHTML = `<div class="pk-in"><div class="pk-h">PENALTY SHOOTOUT</div>${tally()}<div class="pk-t">${title}</div>${body}</div>`; };
    const goal = (inner) => `<div class="pk-goal">${inner}</div>`;
    const pickZone = () => new Promise(res => { show('Pick your corner', goal([0, 1].map(r => [0, 1, 2].map(c => `<button class="pk-z" data-z="${c}${r}">${r ? 'LOW' : 'HIGH'}</button>`).join('')).join(''))); box.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => res(b.dataset.z))); });
    const pickDive = () => new Promise(res => { show('Pick the keeper dive', goal(['LEFT', 'MIDDLE', 'RIGHT'].map((l, c) => `<button class="pk-z dive" data-d="${c}">${l}</button>`).join(''))); box.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => res(+b.dataset.d))); });
    const timing = (zone) => new Promise(res => {
      show('Stop the bar in the green', goal(`<div class="pk-aim c${zone[0]} r${zone[1]}"></div>`) + '<div class="pk-bar"><i class="pk-g"></i><u></u></div><button class="btn y pk-go">SHOOT</button>');
      const mk = box.querySelector('.pk-bar u'), t0 = performance.now(); let x = 0, done0 = false;
      const tick = () => { if (done0 || !alive()) return; const ph = ((performance.now() - t0) / 1150) % 2; x = ph < 1 ? ph : 2 - ph; mk.style.left = x * 100 + '%'; requestAnimationFrame(tick); };
      const stop = () => { if (done0) return; done0 = true; document.removeEventListener('keydown', key, true); res(x); };
      const key = e => { if (['z', 'x', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); stop(); } };
      document.addEventListener('keydown', key, true); box.querySelector('.pk-go').addEventListener('click', stop); requestAnimationFrame(tick);
    });
    /* v181 (JODIO: "make penalty animation"): each kick plays out as a short FC-style scene from behind the taker: run-up, strike, the keeper's dive, the net */
    const PA = RUT.PixelArt, lookOf = p => p._look || PA.lookFor(p.card.name, m.teams[p.team].kit, p.isGK, p.team, { club: m.teams[p.team].club });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const scene = (k, g, txt, zone, dive) => new Promise(res => {
      show(`<span id="pk-cap">${esc(k.card.name)}</span>`, '<canvas class="pk-cv" width="480" height="270" style="width:min(90vw,480px);image-rendering:pixelated;border:3px solid #000"></canvas>');
      const cv = box.querySelector('.pk-cv'), x = cv.getContext('2d'), W = 480, H = 270, gl = 130, gr = 350, gt = 52, gb = 150, t0 = performance.now();
      const col = +zone[0], row = +zone[1], miss = txt === 'MISSED', saved = txt === 'SAVED';
      const tx = gl + 30 + col * 80 + (miss ? (col - 1 || 1) * 70 : 0), ty = (row ? gb - 18 : gt + 18) - (miss && col === 1 ? 45 : 0);
      const kx = W / 2, kL = lookOf(k), gL = g ? lookOf(g) : null;
      const spr = (L, a, t, yaw, sc, px, py, flip) => { const c = PA.sprite(L, a, t, yaw, sc); x.save(); if (flip) { x.translate(px * 2, 0); x.scale(-1, 1); } x.drawImage(c, Math.round(px - c.ox), Math.round(py - c.oy)); x.restore(); };
      const frame = now => {
        if (!alive()) return res();
        const T = (now - t0) / 1000;
        x.fillStyle = '#2f7d32'; x.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#358a38' : '#2f7d32'; x.fillRect(0, 150 + i * 15, W, 15); }
        x.fillStyle = '#1c2a1c'; x.fillRect(0, 0, W, 40); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(gl, gt, gr - gl, gb - gt);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; for (let i = gl; i <= gr; i += 10) { x.beginPath(); x.moveTo(i, gt); x.lineTo(i, gb); x.stroke(); } for (let j = gt; j <= gb; j += 10) { x.beginPath(); x.moveTo(gl, j); x.lineTo(gr, j); x.stroke(); }
        x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(40, gb); x.lineTo(W - 40, gb); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(gl, gb); x.lineTo(gl, gt); x.lineTo(gr, gt); x.lineTo(gr, gb); x.stroke();
        const kick = 0.75, bt = clamp((T - kick) / 0.32, 0, 1);
        // keeper: set, then dives as the ball is struck
        if (gL) { const dv = T < kick - 0.05 ? 0 : clamp((T - kick + 0.05) / 0.45, 0, 1), side = dive - 1, gx = W / 2 + side * 95 * Math.min(1, dv * 1.4);
          if (side === 0 || dv === 0) spr(gL, 'gkready', T % 1, 0, 1.25, gx, gb + 4, false); else spr(gL, row ? 'dive_lo' : 'dive_hi', dv, Math.PI / 2, 1.25, gx, gb + 4, side < 0); }
        // ball: on the spot, then flies (into the net, off the keeper, or wide / over)
        let bx = kx, by = 212, br = 6;
        if (bt > 0) { const u = saved ? Math.min(bt, 0.8) / 0.8 : bt; bx = kx + (tx - kx) * u; by = 212 + (ty - 212) * u - Math.sin(u * Math.PI) * 18; br = 6 - 3 * u;
          if (saved && bt >= 0.8) { const v = (T - kick - 0.256) * 3; bx = tx - (tx - W / 2) * 0.1 + (col - 1) * 40 * v; by = ty + 60 * v; } }
        x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(bx, Math.max(by + br, bt > 0 ? 212 - 60 * bt : 212) + 2, br, br * 0.4, 0, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); x.fillStyle = '#1c2f80'; x.beginPath(); x.arc(bx - br * 0.3, by - br * 0.2, br * 0.4, 0, 7); x.fill();
        // taker from behind: run-up, strike, follow-through
        const run = clamp(T / kick, 0, 1), px = kx - 28 + 18 * run, py = 262 - 44 * run;
        if (T < kick - 0.12) spr(kL, 'jog', (T * 1.8) % 1, Math.PI + 0.35, 1.9, px, py, false); else spr(kL, 'shot', clamp(0.3 + (T - kick + 0.12) / 0.5, 0, 1), Math.PI + 0.35, 1.9, px, py, false);
        if (T > kick + 0.45) { x.font = '900 34px Barlow Condensed, sans-serif'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#000'; x.fillStyle = txt === 'GOAL!' ? '#7dff7a' : '#ff6a6a'; x.strokeText(txt, W / 2, 30 + 6 * Math.max(0, 1 - (T - kick - 0.45) * 5)); x.fillText(txt, W / 2, 30 + 6 * Math.max(0, 1 - (T - kick - 0.45) * 5)); }
        if (T < 2.3) requestAnimationFrame(frame); else res();
      };
      requestAnimationFrame(frame);
    });
    let curK = null, curG = null;
    const reveal = async (txt, cls, zone, dive) => { if (curK && PA) { try { await scene(curK, curG, txt, zone, dive); return; } catch (e) { /* fall back to the plain picture */ } } show(`<span class="${cls}">${txt}</span>`, goal(`<div class="pk-keeper c${dive}"></div><div class="pk-ball c${zone[0]} r${zone[1]}"></div>`)); await sleep(1500); };
    return (async () => {
      for (let r = 0; r < 30 && alive(); r++) {
        for (const t of [0, 1]) {
          if (!alive()) return;
          const k = takers[t][r % takers[t].length], g = gks[1 - t], pen = pstat(k), save = Math.min(0.8, Math.max(0.4, 0.6 + ((g ? g.card.sub.gkReflexes : 70) - 80) / 160));
          let ok = false, txt = '', zone = '11', dive = 1;
          if (t === hu) {
            show(`${esc(k.card.name)} steps up`, ''); await sleep(700); zone = await pickZone(); if (!alive()) return;
            const x = await timing(zone), acc = Math.max(0, Math.min(1, 1 - (Math.abs(x - 0.5) - 0.1) / 0.4));
            dive = Math.floor(rnd() * 3);
            const miss = Math.min(0.9, (1 - pen / 99) * 0.2 + (1 - acc) * 0.32 + (zone[1] === '0' ? 0.04 : 0));
            if (rnd() < miss) txt = 'MISSED'; else if (dive === +zone[0] && rnd() < save) txt = 'SAVED'; else { ok = true; txt = 'GOAL!'; }
          } else if (1 - t === hu) {
            show(`${esc(k.card.name)} will take it`, ''); await sleep(700); dive = await pickDive(); if (!alive()) return;
            const c = rnd() < 0.2 ? 1 : (rnd() < 0.5 ? 0 : 2); zone = c + '' + (rnd() < 0.5 ? 0 : 1);
            if (rnd() < Math.min(0.9, (1 - pen / 99) * 0.2 + 0.06)) txt = 'MISSED'; else if (dive === c && rnd() < save) txt = 'SAVED'; else { ok = true; txt = 'GOAL!'; }
          } else { ok = rnd() < Math.min(0.93, Math.max(0.5, 0.76 + (pen - 80) / 100 - ((g ? g.card.sub.gkReflexes : 60) - 80) / 160)); txt = ok ? 'GOAL!' : 'SAVED'; zone = Math.floor(rnd() * 3) + '' + (rnd() < 0.5 ? 0 : 1); dive = Math.floor(rnd() * 3); }
          kicks[t].push(ok); if (ok) sc[t]++; curK = k; curG = g;
          await reveal(txt, ok ? 'g' : 'x', zone, dive);
          const left = n => Math.max(0, 5 - n);
          if (r < 5 && (sc[0] + left(kicks[0].length) < sc[1] || sc[1] + left(kicks[1].length) < sc[0])) r = 99;
          if (r === 99) break;
        }
        if (r === 99) break;
        if (r >= 4 && sc[0] !== sc[1]) break;
      }
      if (!alive()) return;
      show(`${esc(m.teams[0].name)} ${sc[0]} - ${sc[1]} ${esc(m.teams[1].name)}`, ''); await sleep(1600);
      box.remove(); done({ sc, kicks });
    })();
  }

  /* ============ v455 (JODIO): Champions League nights: the match preview, and "Welcome to leg 2" between the two legs ============ */
  /** The night sky behind both scenes: floodlight beams, drifting star shapes, and the pitch or a tunnel running away from the camera. Returns a stop function; S.warp 0..1 rushes through the tunnel, S.flash lights it up. */
  function uclNight(cv, S) {
    const g = cv.getContext('2d'); let raf = 0, last = performance.now(), t = 0; const N = 46, st = Array.from({ length: N }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, r: 0.5 + (i * 7 % 10) / 10, s: 0.2 + (i * 3 % 7) / 9, a: i }));
    const star = (x, y, r, a) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * Math.PI / 5, k = i % 2 ? r * 0.42 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * k, y + Math.sin(q) * k); } g.closePath(); };
    const step = now => {
      raf = requestAnimationFrame(step); const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; const W = cv.width = cv.clientWidth || innerWidth, H = cv.height = cv.clientHeight || innerHeight, w = S.warp || 0;
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#02041a'); bg.addColorStop(0.55, '#0a1c66'); bg.addColorStop(1, '#04103c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const hy = H * (0.58 - 0.08 * w), cx = W / 2; g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) { const bx = W * (i + 0.5) / 9, an = Math.sin(t * 0.5 + i * 1.7) * 0.32 + (0.5 - (i + 0.5) / 9) * 0.5, L = H * 1.25, wd = W * 0.045, gr = g.createLinearGradient(bx, 0, bx + Math.sin(an) * L, L); gr.addColorStop(0, 'rgba(150,190,255,' + (0.34 + 0.3 * (S.flash || 0)) + ')'); gr.addColorStop(1, 'rgba(60,110,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(bx - 3, 0); g.lineTo(bx + 3, 0); g.lineTo(bx + Math.sin(an) * L + wd, L); g.lineTo(bx + Math.sin(an) * L - wd, L); g.fill(); }
      const gl = g.createRadialGradient(cx, hy, 0, cx, hy, W * 0.5); gl.addColorStop(0, 'rgba(120,170,255,' + (0.42 + 0.45 * w) + ')'); gl.addColorStop(1, 'rgba(20,50,180,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
      g.lineWidth = 1.4;                                                     // the floor: grass stripes and lines to the horizon
      for (let i = 0; i < 16; i++) { const z = ((i / 16 + t * (0.05 + w * 1.4)) % 1), y = hy + (H - hy) * z * z; g.strokeStyle = 'rgba(110,160,255,' + (0.5 * z) + ')'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (let i = -9; i <= 9; i++) { g.strokeStyle = 'rgba(110,160,255,.22)'; g.beginPath(); g.moveTo(cx + i * W * 0.012, hy); g.lineTo(cx + i * W * 0.16, H); g.stroke(); }
      if (w > 0.01) for (let i = 0; i < 12; i++) { const z = ((i / 12 + t * 1.1) % 1), k = z * z * 1.7 + 0.03, a = w * Math.min(1, z * 2.4) * 0.75; g.strokeStyle = i % 3 ? 'rgba(90,140,255,' + a + ')' : 'rgba(190,235,255,' + a + ')'; g.lineWidth = 2 + 16 * k; const ww = W * 0.62 * k, hh = H * 0.72 * k; g.beginPath(); g.moveTo(cx - ww, hy + hh * 0.75); g.lineTo(cx - ww, hy - hh * 0.55); g.quadraticCurveTo(cx, hy - hh * 1.35, cx + ww, hy - hh * 0.55); g.lineTo(cx + ww, hy + hh * 0.75); g.stroke(); }      // tunnel ribs
      st.forEach(q => { q.y -= dt * 0.03 * q.s * (1 + 8 * w); if (q.y < -0.05) q.y = 1.05; g.fillStyle = 'rgba(200,225,255,' + (0.16 + 0.2 * q.s) + ')'; star(q.x * W + Math.sin(t * 0.4 + q.a) * 12, q.y * H, q.r * H * 0.014, t * 0.3 * q.s + q.a); g.fill(); });
      if (S.flash > 0) { g.fillStyle = 'rgba(210,230,255,' + 0.55 * S.flash + ')'; g.fillRect(0, 0, W, H); S.flash = Math.max(0, S.flash - dt * 1.6); }
      g.globalCompositeOperation = 'source-over';
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }
  /** Plays timed scenes over that sky: [[ms, html, onStart?], …]. A tap on a scene goes to the next one, Skip ends it. */
  function uclShow(root, scenes, go) {
    const el = document.createElement('div'); el.className = 'un-ov'; el.innerHTML = '<canvas></canvas><div class="un-stage"></div><button class="btn sm pm-skip">Skip ▸</button><div class="pm-bar"><i></i></div>'; root.appendChild(el);
    const S = { warp: 0, flash: 0 }, stop = uclNight(el.querySelector('canvas'), S), stage = el.querySelector('.un-stage'), bar = el.querySelector('.pm-bar i'), tot = scenes.reduce((a, x) => a + x[0], 0); let i = -1, tm = 0, over = false;
    const end = () => { if (over) return; over = true; clearTimeout(tm); removeEventListener('keydown', key, true); el.classList.add('out'); setTimeout(() => { stop(); el.remove(); }, 380); go(); };
    const next = () => { if (over) return; clearTimeout(tm); if (++i >= scenes.length) { end(); return; } const x = scenes[i], sofar = scenes.slice(0, i + 1).reduce((a, q) => a + q[0], 0); stage.innerHTML = `<div class="un-sc">${bigTxt(x[1])}</div>`; if (x[2]) x[2](S, stage); bar.style.transition = `width ${x[0]}ms linear`; bar.style.width = sofar / tot * 100 + '%'; tm = setTimeout(next, x[0]); };
    const key = e => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') end(); else next(); };
    el.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.pm-skip')) end(); else next(); }); addEventListener('keydown', key, true); next(); return el;
  }
  const unOvr = cs => Math.round(cs.reduce((a, c) => a + (c.rating || 0), 0) / Math.max(1, cs.length));
  const unDots = n => `<div class="un-dots">${Array.from({ length: n }, (_, i) => `<i style="--i:${i};animation-delay:${0.25 + i * 0.09}s"></i>`).join('')}</div>`;
  /** Before a Champions League match: the round, the two stars face to face, the sides compared, and what is at stake. */
  function uclPreview(o, wrap, go) {
    const P = o.preview, H = (o.home.cards || []).filter(Boolean), A = (o.away.cards || []).filter(Boolean); if (H.length < 5 || A.length < 5) { go(); return; }
    const top = cs => cs.slice().sort((a, b) => b.rating - a.rating), h = top(H), a = top(A), of = (cs, k, gk) => { const q = cs.filter(c => (c.position === 'GK') === !!gk); return Math.round(q.reduce((n, c) => n + (c.face[k] || 0), 0) / Math.max(1, q.length)); };
    const rows = [['Pace', 'pac'], ['Shooting', 'sho'], ['Passing', 'pas'], ['Dribbling', 'dri'], ['Defending', 'def'], ['Strength', 'phy']].map(([n, k]) => [n, of(H, k), of(A, k)]); { const k = cs => (cs.find(c => c.position === 'GK') || {}).rating || 0; rows.push(['Keeper', k(H), k(A)]); }
    const style = s => { try { return styleName(s); } catch (e) { return 'Balanced'; } }, form = P.res.slice(-5).map(q => `<i class="${q[0] > q[1] ? 'w' : q[0] < q[1] ? 'l' : 'd'}">${q[0]}-${q[1]}</i>`).join('') || '<i class="d">First match</i>';
    const sm = p => { const M = RUT.SM && RUT.SM.of && RUT.SM.of(p); return M && M.length ? esc(M[0].n || M[0].name || '') : (p.playStyles || []).filter(x => /\+$/.test(x)).slice(0, 2).map(esc).join(' · ') || esc(p.position); };
    uclShow(wrap, [
      [3000, `<div class="un-title"><small>CHAMPIONS LEAGUE NIGHT</small><h1>${[...P.stage.toUpperCase()].map((c, i) => `<b style="animation-delay:${i * 0.045}s">${c === ' ' ? '&nbsp;' : c}</b>`).join('')}</h1>${P.leg ? `<div class="un-leg">LEG ${P.leg} OF 2 <span>${P.leg === 1 ? '5v5' : '7v7'}</span></div>` : `<div class="un-leg">MATCHDAY ${(P.md || 0) + 1}</div>`}</div>`, S => { S.flash = 1; }],
      [4200, `<div class="un-face"><div class="un-p l">${cardHTML(h[0])}<b>${esc(h[0].name)}</b><small>${sm(h[0])}</small></div><div class="un-vs"><span>${esc(o.home.name)}</span><em>VS</em><span>${esc(o.away.name)}</span></div><div class="un-p r">${cardHTML(a[0])}<b>${esc(a[0].name)}</b><small>${sm(a[0])}</small></div></div>`, S => { setTimeout(() => { S.flash = 0.9; }, 650); }],
      [4600, `<div class="un-tape"><h2><span>${esc(o.home.name)} <b>${unOvr(H)}</b></span><i>HEAD TO HEAD</i><span><b>${unOvr(A)}</b> ${esc(o.away.name)}</span></h2>${rows.map((q, i) => `<div class="un-r" style="animation-delay:${i * 0.16}s"><b class="${q[1] >= q[2] ? 'up' : ''}">${q[1]}</b><u><s style="width:${q[1]}%;animation-delay:${0.2 + i * 0.16}s"></s></u><span>${q[0]}</span><u class="r"><s style="width:${q[2]}%;animation-delay:${0.2 + i * 0.16}s"></s></u><b class="${q[2] >= q[1] ? 'up' : ''}">${q[2]}</b></div>`).join('')}</div>`],
      [4200, `<div class="un-stake"><div><h3>How they play</h3><p>${esc(style((o.styles || [])[1]))}</p><small>AI level ${P.lvl} of 8</small><div class="un-mini">${a.slice(0, 3).map(c => cardHTML(c, { mini: true })).join('')}</div></div><div><h3>What is at stake</h3><p class="gold">Win: ${fmt(P.win)} coins</p><small>${fmt(P.goal)} for every goal, 50% of that lost for every goal against</small>${P.prize ? `<p class="gold">Go through: ${fmt(P.prize)} coins</p>` : ''}<h3>Your season</h3><div class="un-form">${form}</div></div></div>`],
      ...(P.leg ? [[2600, `<div class="un-rule"><h2>${P.leg === 1 ? 'TWO LEGS. ONE NIGHT.' : 'IT ALL COUNTS NOW'}</h2><div class="un-two"><div class="on"><b>LEG 1</b>${unDots(5)}<span>5v5</span></div><div><b>LEG 2</b>${unDots(7)}<span>7v7</span></div></div><p>The goals of both legs are added up.</p></div>`, S => { S.flash = 0.7; }]] : []),
    ], go);
  }
  /** Between the legs: the score of leg 1, a run down the tunnel, "WELCOME TO LEG 2", and what you need. */
  function legTwo(x, go) {
    const d = x.score[0] - x.score[1], mine = x.events.filter(e => e.kind === 'goal' || /^GOAL!/.test(e.text || '')).map(e => `<div>${e.min}' ${esc(String(e.text).replace(/^GOAL!\s*/, ''))}</div>`).slice(0, 7).join('');
    const need = d > 0 ? `You lead by ${d}. A draw in leg 2 is enough.` : d < 0 ? `You are ${-d} down. Win by ${1 - d} to go through, by ${-d} for extra time.` : 'All square. Whoever wins leg 2 goes through.', C = x.coins || {}, net = (C.coins || 0) - (C.lossFee || 0) - (C.gaFee || 0);
    const H = x.home.cards.filter(Boolean), A = x.away.cards.filter(Boolean), best = (x.players || []).filter(p => p.t === 0).sort((a, b) => (b.goal || 0) * 3 + (b.ast || 0) * 2 + (b.sot || 0) + (b.tkw || 0) - (a.goal || 0) * 3 - (a.ast || 0) * 2 - (a.sot || 0) - (a.tkw || 0))[0], bc = best && H.concat(State.benchCards().filter(Boolean)).find(c => c.name === best.n);
    uclShow(document.body, [
      [4200, `<div class="un-res"><small>${esc(x.stage)} · FULL TIME, LEG 1</small><h2><span>${esc(x.home.name)}</span><b>${x.score[0]}</b><i>-</i><b>${x.score[1]}</b><span>${esc(x.away.name)}</span></h2><div class="un-ev">${mine || '<div>No goals in leg 1</div>'}</div><p class="${net >= 0 ? 'gold' : 'bad'}">${net >= 0 ? '+' : '-'}${fmt(Math.abs(net))} coins</p></div>`],
      ...(bc ? [[3000, `<div class="un-star"><div>${cardHTML(bc)}</div><div><small>YOUR BEST IN LEG 1</small><h2>${esc(bc.name)}</h2><p>${[[best.goal, 'goal'], [best.ast, 'assist'], [best.save, 'save'], [best.tkw, 'tackle'], [best.pc, 'pass']].filter(q => q[0]).map(q => `<b>${q[0]}</b> ${q[1]}${q[0] > 1 ? (q[1] === 'pass' ? 'es' : 's') : ''}`).join(' · ')}</p></div></div>`]] : []),
      [4600, `<div class="un-wel"><small>WELCOME TO</small><h1>${[...'LEG 2'].map((c, i) => `<b style="animation-delay:${0.5 + i * 0.12}s">${c === ' ' ? '&nbsp;' : c}</b>`).join('')}</h1><div class="un-flip"><span class="a">5v5</span><span class="b">7v7</span></div>${unDots(7)}</div>`, S => { const t0 = performance.now(), f = () => { const u = (performance.now() - t0) / 1000; S.warp = u < 3 ? Math.min(1, u * 1.6) : Math.max(0, 1 - (u - 3) * 1.4); if (u < 4) requestAnimationFrame(f); else S.warp = 0; }; f(); setTimeout(() => { S.flash = 1; }, 520); setTimeout(() => { S.flash = 1; }, 2900); }],
      [3600, `<div class="un-need"><small>ON AGGREGATE</small><h2><b>${x.score[0]}</b><i>-</i><b>${x.score[1]}</b></h2><p>${esc(need)}</p><div class="un-lines"><div>${H.slice(0, 7).map(c => cardHTML(c, { mini: true })).join('')}</div><div>${A.slice(0, 7).map(c => cardHTML(c, { mini: true })).join('')}</div></div></div>`],
    ], go);
  }

  /* v226 (JODIO: "make the pregame animation like the XI reveal and everything FC27 does"): FC-style pre-match show before kick-off.
     Match-up card with both crests, then each Starting XI revealed card by card on a pitch (team rating, formation), the players to watch,
     and a KICK OFF flash. About 11 s; any key, tap or the Skip button jumps straight to the match. Not used online or in training. */
  function preMatchFlat(o, wrap, go) {
    const xi = t => (t && t.cards || []).filter(Boolean).slice(0, 11), H = xi(o.home), A = xi(o.away);
    if (H.length < 8 || A.length < 8) { go(); return; }
    const ovr = cs => Math.round(cs.reduce((a, c) => a + (c.rating || 0), 0) / cs.length);
    const crest = (t, side) => { const nm = String(t.name || '?'), ini = nm.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase(); return `<div class="pm-crest ${side}"><b>${esc(ini)}</b></div>`; };
    const row = c => { const p = c.position || ''; return p === 'GK' ? 0 : /^(CB|LB|RB|LWB|RWB)$/.test(p) ? 1 : /^(CDM|CM|LM|RM|CAM)$/.test(p) ? 2 : 3; };
    const lr = c => { const p = c.position || ''; return /^L/.test(p) ? -1 : /^R/.test(p) ? 1 : 0; };
    const pitch = (cs, team, tag) => {
      const rows = [[], [], [], []]; cs.forEach(c => rows[row(c)].push(c)); rows.forEach(r => r.sort((a, b) => lr(a) - lr(b)));
      const used = rows.filter(r => r.length), shape = used.slice(1).map(r => r.length).join('-');
      let k = 0;
      const lines = used.slice().reverse().map(r => `<div class="pm-line">${r.map(c => `<div class="pm-slot" style="animation-delay:${0.25 + 0.13 * (k++)}s">${cardHTML(c, { mini: true })}</div>`).join('')}</div>`).join('');
      return `<div class="pm-xi"><div class="pm-xi-head"><span class="pm-tag">${tag}</span><h2>${esc(team.name)}</h2><div class="pm-meta"><span>OVR <b>${ovr(cs)}</b></span><span>${esc(shape)}</span></div></div><div class="pm-pitch">${lines}</div></div>`;
    };
    const best = cs => cs.slice().sort((a, b) => b.rating - a.rating)[0];
    const tag = esc(o.tag || (o.knockout ? 'Cup tie' : 'Match day'));
    const ucl = /champions league/i.test(o.tag || '');
    const trophy = '<svg viewBox="0 0 100 140"><defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7ff"/><stop offset=".5" stop-color="#aab8d8"/><stop offset="1" stop-color="#e6ecff"/></linearGradient></defs><path d="M30 8h40c0 30-4 52-20 58C34 60 30 38 30 8z" fill="url(#tg)"/><path d="M30 14c-14 0-20 8-18 18s12 16 22 16M70 14c14 0 20 8 18 18s-12 16-22 16" fill="none" stroke="#d0d9f0" stroke-width="5" stroke-linecap="round"/><rect x="45" y="64" width="10" height="34" fill="url(#tg)"/><path d="M32 124h36l-6-26H38z" fill="url(#tg)"/><rect x="26" y="124" width="48" height="10" rx="3" fill="#8e9cc4"/></svg>';
    const scenes = [
      ...(ucl && !o.preview ? [[2100, `<div class="pm-ucl">${trophy}<h2>UEFA CHAMPIONS LEAGUE</h2><p>${esc(o.home.name)} v ${esc(o.away.name)}</p></div>`]] : []),
      [1900, `<div class="pm-vs"><p class="pm-comp">${tag}</p><div class="pm-teams">${crest(o.home, 'h')}<div class="pm-name">${esc(o.home.name)}<small>OVR ${ovr(H)}</small></div><span class="pm-v">VS</span><div class="pm-name">${esc(o.away.name)}<small>OVR ${ovr(A)}</small></div>${crest(o.away, 'a')}</div></div>`],
      [3300, pitch(A, o.away, 'Starting 7 · Away')],
      [3300, pitch(H, o.home, 'Starting 7 · Home')],
      [2100, `<div class="pm-watch"><p class="pm-comp">Players to watch</p><div class="pm-pair"><div>${cardHTML(best(H))}<span>${esc(o.home.name)}</span></div><div>${cardHTML(best(A))}<span>${esc(o.away.name)}</span></div></div></div>`],
      [1000, `<div class="pm-ko">KICK OFF</div>`],
    ];
    const ov = document.createElement('div'); ov.className = 'pm-ov'; ov.innerHTML = `<div class="pm-stage"></div><button class="btn sm pm-skip">Skip ▸</button><div class="pm-bar"><i></i></div>`;
    wrap.appendChild(ov);
    const stage = ov.querySelector('.pm-stage'), barI = ov.querySelector('.pm-bar i'), total = scenes.reduce((a, s) => a + s[0], 0);
    let i = -1, done = false, tm = 0;
    const end = () => { if (done) return; done = true; clearTimeout(tm); window.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => ov.remove(), 350); go(); };
    const key = e => { e.preventDefault(); e.stopPropagation(); end(); };
    const next = () => { if (done) return; i++; if (i >= scenes.length) { end(); return; } stage.innerHTML = `<div class="pm-scene">${bigTxt(scenes[i][1])}</div>`;
      const sofar = scenes.slice(0, i + 1).reduce((a, s) => a + s[0], 0); barI.style.transition = `width ${scenes[i][0]}ms linear`; barI.style.width = (sofar / total * 100) + '%'; tm = setTimeout(next, scenes[i][0]); };
    ov.addEventListener('click', end); window.addEventListener('keydown', key, true);
    next();
  }

  /* v370 (JODIO): the pre-match show is full 3D now (js/intro3d.js): stadium, tunnel, both teams walking out in their kits, a 3D board with the XI cards,
     one look per competition. Phones / Lite mode and any 3D failure fall back to the flat show above. */
  function preMatch(o, wrap, go) {
    if (o.preview && o.preview.leg !== 2 && !o._pv) { o._pv = 1; uclPreview(o, wrap, () => (o.rush ? go() : preMatch(o, wrap, go))); return; }      // v455
    const ok = t => (t && t.cards || []).filter(Boolean).length >= 7;
    if (!ok(o.home) || !ok(o.away)) { go(); return; }
    if (window.RUT_LITE || SET.intro3d === false || !RUT.Intro3D || !RUT.load3D) { preMatchFlat(o, wrap, go); return; }
    let used = false; const flat = () => { if (!used) { used = true; preMatchFlat(o, wrap, go); } };
    Promise.resolve(RUT.load3D()).then(() => { if (used || !wrap.isConnected) return; if (!window.THREE) { flat(); return; } try { used = true; preMatch3D(o, wrap, go); } catch (e) { if (window.console) console.warn('3D intro failed', e); used = false; flat(); } }, flat);
  }
  function preMatch3D(o, wrap, go) {
    const xi = t => (t && t.cards || []).filter(Boolean).slice(0, 11), H = xi(o.home), A = xi(o.away), TH = RUT.Intro3D.themeFor(o);
    const ovr = cs => Math.round(cs.reduce((a, c) => a + (c.rating || 0), 0) / cs.length);
    const row = c => { const p = c.position || ''; return p === 'GK' ? 0 : /^(CB|LB|RB|LWB|RWB)$/.test(p) ? 1 : /^(CDM|CM|LM|RM|CAM)$/.test(p) ? 2 : 3; };
    const lr = c => { const p = c.position || ''; return /^L/.test(p) ? -1 : /^R/.test(p) ? 1 : 0; };
    const board = (cs, team, cls) => {
      const rows = [[], [], [], []]; cs.forEach(c => rows[row(c)].push(c)); rows.forEach(r => r.sort((a, b) => lr(a) - lr(b)));
      const used = rows.filter(r => r.length), shape = used.slice(1).map(r => r.length).join('-'); let k = 0;
      const lines = used.slice().reverse().map(r => `<div class="pm-line">${r.map(c => `<div class="pm-slot" style="animation-delay:${0.2 + 0.1 * (k++)}s">${cardHTML(c, { mini: true })}</div>`).join('')}</div>`).join('');
      return `<div class="pm3-board ${cls}" style="--ac:${TH.c[0]}"><div class="pm3-hd"><small>${esc(TH.name)}</small><h2>${esc(team.name)}</h2><span>OVR <b>${ovr(cs)}</b> &middot; ${esc(shape)}</span></div><div class="pm-pitch">${lines}</div></div>`;
    };
    const kitOf = (t, cs) => (t.kit && t.kit.length ? t.kit : DB.kitFor(clubOfCards(cs))).slice();
    const hk = kitOf(o.home, H); let ak = kitOf(o.away, A);
    if (hexDist(hk[0], ak[0]) < 110) ak = hexDist(hk[0], ak[1]) >= 110 ? [ak[1], ak[0]] : ['#222222', '#ffffff'];
    const ov = document.createElement('div'); ov.className = 'pm-ov pm3'; ov.style.setProperty('--ac', TH.c[0]); ov.innerHTML = `<canvas class="pm3-gl"></canvas><div class="pm-stage"></div><button class="btn sm pm-skip">Skip ▸</button><div class="pm-bar"><i></i></div>`;
    wrap.appendChild(ov);
    const stage = ov.querySelector('.pm-stage'), barI = ov.querySelector('.pm-bar i'), cvs = ov.querySelector('canvas');
    let done = false, run = null;
    const end = () => { if (done) return; done = true; if (run) run.stop(); window.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => ov.remove(), 350); go(); };
    const key = e => { e.preventDefault(); e.stopPropagation(); end(); };
    ov.addEventListener('click', end); window.addEventListener('keydown', key, true);
    const scenes = {
      ident: () => `<div class="pm3-ident"><small>${esc(TH.sub)}</small><h1>${esc(TH.name)}</h1><p>${esc(o.home.name)} <i>v</i> ${esc(o.away.name)}</p></div>`,
      walk: () => `<div class="pm3-lt"><div><b>${esc(o.home.name)}</b><small>OVR ${ovr(H)}</small></div><span>VS</span><div><b>${esc(o.away.name)}</b><small>OVR ${ovr(A)}</small></div><p>${esc(o.tag || 'Match day')}</p></div>`,
      away: () => board(A, o.away, 'r'), home: () => board(H, o.home, 'l'),
      ko: () => `<div class="pm3-ko"><div>${esc(o.home.name)}</div><b>KICK OFF</b><div>${esc(o.away.name)}</div></div>`,
    };
    const w = Math.max(640, Math.min(1280, wrap.clientWidth || innerWidth)), h = Math.round(w * (wrap.clientHeight || innerHeight) / Math.max(1, wrap.clientWidth || innerWidth));
    cvs.width = w; cvs.height = h;
    run = RUT.Intro3D.start({ canvas: cvs, w, h, theme: TH, home: { cards: H, kit: hk, name: o.home.name, club: o.home.club || clubOfCards(H) }, away: { cards: A, kit: ak, name: o.away.name, club: o.away.club || clubOfCards(A) }, stadiumLed: o.stadium && o.stadium.name ? o.stadium.name.toUpperCase() : '',
      onShot: (i, nm) => { stage.innerHTML = `<div class="pm3-scene s-${nm}">${bigTxt(scenes[nm]())}</div>`; }, onTick: (t, T) => { barI.style.width = (t / T * 100) + '%'; }, onEnd: end });
    if (!run) end();
  }

  /** v229 (JODIO): substitution panel. Pick the player going off, then the sub coming on. The match pauses while it is open. */
  function subPop(wrap, m, S) {
    let pop = wrap.querySelector('.sub-pop'); if (pop) { pop.remove(); m.paused = S.wasPaused; return; }
    S.wasPaused = !!m.paused; m.paused = true; let outSlot = null;
    pop = document.createElement('div'); pop.className = 'sub-pop'; wrap.appendChild(pop);
    const draw = () => {
      const xi = m.players.filter(p => p.team === 0 && !p.dummy).sort((a, b) => a.slot - b.slot), left = S.max - S.used;
      pop.innerHTML = `<div class="sp-h">SUBSTITUTIONS <small>${left} of ${S.max} left</small><button class="btn sm" data-sp="close">Done ▸</button></div>
        <div class="sp-cols"><div><h4>On the pitch</h4>${xi.map(p => `<button class="sp-row${outSlot === p.slot ? ' on' : ''}" data-sp="out" data-k="${p.slot}" ${left ? '' : 'disabled'}><b>${p.card.rating}</b><span>${esc(p.card.name)}</span><i>${p.fpos || p.card.position}</i><em style="--s:${Math.round(p.stamina)}%"></em></button>`).join('')}</div>
        <div><h4>Subs</h4>${S.pool.map((c, i) => `<button class="sp-row" data-sp="in" data-k="${i}" ${outSlot == null || !left ? 'disabled' : ''}><b>${c.rating}</b><span>${esc(c.name)}</span><i>${c.position}</i></button>`).join('') || '<p class="dim">No subs left.</p>'}</div></div>
        <p class="dim sp-n">${outSlot == null ? 'Pick the player going off.' : 'Now pick who comes on.'}</p>`;
    };
    pop.addEventListener('click', e => {
      e.stopPropagation(); const b = e.target.closest('[data-sp]'); if (!b) return; const k = +b.dataset.k;
      if (b.dataset.sp === 'close') { pop.remove(); m.paused = S.wasPaused; return; }
      if (b.dataset.sp === 'out') outSlot = outSlot === k ? null : k;
      if (b.dataset.sp === 'in' && outSlot != null) { const c = S.pool[k]; if (m.substitute(0, outSlot, c)) { S.pool.splice(k, 1); S.used++; toast(c.name + ' comes on', 'good'); } outSlot = null; }
      draw();
    });
    draw();
  }

  /** v329 (JODIO): before a Rush match, pick your 4 outfield players, where each plays on the pitch, and how each moves when you are not controlling him. */
  const RUSH_MOVES = { '': 'Normal (his role)', stay: 'Stay back and defend', mark: 'Mark their striker', goal: 'Run to goal and shoot', shoot: 'Shoot on sight', wide: 'Stay wide', support: 'Stay close to the ball', press: 'Press the ball' };
  function rushSetup(o, go) {
    const cards = o.home.cards || [], lab = State.BASE_FORMATION, seen = {};
    const slotName = i => { const l = lab[i] || 'POS'; seen[l] = (seen[l] || 0) + 1; return l; };
    const names = []; for (let i = 1; i <= 10; i++) names[i] = slotName(i);
    const ord = names.map((l, i) => i && names.filter(x => x === l).length > 1 ? l + ' ' + (names.slice(1, i + 1).filter(x => x === l).length) : l);
    const pool = []; for (let i = 1; i <= 10; i++) if (cards[i]) pool.push(cards[i]); (State.benchCards() || []).forEach(c => { if (c && c.position !== 'GK' && !pool.some(x => x.name === c.name) && !(cards[0] && cards[0].name === c.name)) pool.push(c); });   // v329: the whole club can play Rush, not only the XI
    const top = pool.map((c, i) => i).sort((a, b) => pool[b].rating - pool[a].rating);
    const prev = App.rushPrev || {}, defI = top.slice(0, 5), defS = [2, 5, 8, 9, 10];
    const rows = [0, 1, 2, 3, 4].map(r => {
      const pi = prev.i && pool[prev.i[r]] ? prev.i[r] : defI[r], sl = prev.slot ? prev.slot[r] : (defS[r]), mv = prev.order ? prev.order[r] : '';
      return `<tr><td class="gold">${r + 1}</td>
        <td><select data-rs="i${r}">${top.map(i => `<option value="${i}" ${i === pi ? 'selected' : ''}>${esc(pool[i].name)} (${pool[i].rating}, ${esc(pool[i].position)})</option>`).join('')}</select></td>
        <td><select data-rs="s${r}">${ord.map((l, i) => i ? `<option value="${i}" ${i === sl ? 'selected' : ''}>${esc(l)}</option>` : '').join('')}</select></td>
        <td><select data-rs="o${r}">${Object.entries(RUSH_MOVES).map(([k, n]) => `<option value="${k}" ${k === mv ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td></tr>`; }).join('');
    modal(`<h3>Rush 5v5: set up your team</h3><p class="dim" style="font-size:9px;line-height:1.8">Your keeper stays in goal. Pick five outfield players, where each one plays, and how he moves while you control someone else. Each player and each position can be used once.</p>
      <table class="tbl" style="width:100%"><tr><th>#</th><th>Player</th><th>Position</th><th>Movement</th></tr>${rows}</table>
      <div class="row mt"><button class="btn y" id="rs-go">Kick off</button><button class="btn" id="rs-auto">Best five, auto</button></div>`);
    const val = k => document.querySelector(`[data-rs="${k}"]`).value;
    document.getElementById('rs-auto').onclick = () => { o.rushSetup = null; App.rushPrev = null; closeModal(); go(); };
    document.getElementById('rs-go').onclick = () => {
      const L5 = [0, 1, 2, 3, 4], i = L5.map(r => +val('i' + r)), slot = L5.map(r => +val('s' + r)), order = L5.map(r => val('o' + r));
      if (new Set(i).size < 5) { toast('Pick five different players.', 'bad'); return; }
      if (new Set(slot).size < 5) { toast('Give each player his own position.', 'bad'); return; }
      App.rushPrev = { i, slot, order }; o.rushSetup = L5.map(r => ({ card: pool[i[r]], slot: slot[r], order: order[r] }));
      closeModal(); go();
    };
  }

  /* v444 (JODIO): the game is 7v7, keeper included, on a pitch a little bigger than Rush 5v5 (98 x 70), quick like 5v5 but with offside. Rush, the 1v1 duel and the Testing Ground keep their own sizes. */
  const seven = o => !(o.duel || o.rush || o.training), TEMPO7 = 0.9;
  function runMatch(o) {
    if (App.rushOnce && !o.online && !o.training && !o.duel) { App.rushOnce = false; o.rush = true; o.pitch = RUSH_PITCH; o.halfSeconds = 60; o.noIntro = true; o.tag = (o.tag ? o.tag + ' · ' : '') + 'Rush 5v5'; }   // v323: Rush buttons next to Play / Watch everywhere
    if (o.rush && !o._rushSet && !o.online && o.home && o.home.name === D().clubName) { rushSetup(o, () => { o._rushSet = true; runMatch(o); }); return; }   // v329: pick positions and movement first
    if (!o.duel && !o.training) o.n8 = true; if (seven(o)) { o.n7 = true; o.pitch = Engine.PITCH7; ['home', 'away'].forEach((k, i) => { const t = o[k]; if (t && t.cards && t.cards.length > 8) o[k] = Object.assign({}, t, { cards: Engine.pick7(t.cards, Engine.form7((o.styles || [])[i], t.cards)) }); }); }
    if (!o.online && !o.training && !o.agg && RUT.MenuFX) RUT.MenuFX.enter();   // v328: "Entering the grounds"
    const humans = o.humans || [], two = humans.length > 1 && !o.online;
    const canTac = humans.length === 1 && !o.online && !o.training && !o.duel && !o.rush;      // v113: tactic changes during the match (by button / keys 1-9) and the auto coach
    const btnTac = canTac ? '<button class="btn sm y" data-mact="tac">Tactics</button>' : '';
    // v229 (JODIO): substitutions from the 10 sub spots, when this is the user's own club (max 5 changes, like FC)
    const myXI = (State.squadCards() || []).filter(Boolean).map(c => c.name), homeNames = ((o.home && o.home.cards) || []).map(c => c && c.name);
    const benchPool = canTac && !o.noSubs && humans[0] === 0 && myXI.length === 8 && homeNames.filter(n => myXI.includes(n)).length >= 6 ? State.benchCards().filter(c => !homeNames.includes(c.name)).map(c => State.tagMoves(c)) : [];
    const subSt = { pool: benchPool.slice(), used: 0, max: 5, off: new Set() };
    const btnSub = benchPool.length ? '<button class="btn sm y" data-mact="subs">Subs</button>' : '';
    const hint = o.training ? '<span class="kbd">Z</span>pass <span class="kbd">X</span>shoot <span class="kbd">C</span>thru <span class="kbd">V</span>lob · <span class="kbd">SPACE</span>dribble <span class="kbd">Q</span><span class="kbd">E</span>special dribbles · <span class="kbd">B</span>ball <span class="kbd">N</span>reset <span class="kbd">F</span>cross <span class="kbd">G</span>ground ball'
      : !humans.length ? 'AI vs AI' : two
      ? '<span class="kbd">P1</span>WASD F G H T <span class="kbd">P2</span>arrows J K L I · hold = power'
      : RUT.Keys ? RUT.Keys.hint() : '<span class="kbd">Z</span>pass <span class="kbd">X</span>shoot <span class="kbd">C</span>thru <span class="kbd">V</span>lob · hold = power · <span class="kbd">Q</span>/<span class="kbd">SPACE</span>signature dribble <span class="kbd">E</span>stepover <span class="kbd">R</span>feint';
    const wrap = document.createElement('div');
    wrap.className = 'match-wrap';
    const touch = touchOn() && (humans.length > 0);
    const btnCam = `<button class="btn sm" data-mact="cam">Camera: ${camLabel(App.camMode)}</button>`, btnGfx = `<button class="btn sm" data-mact="gfx" title="Graphics quality. Auto lowers it by itself if the game runs slowly">Gfx: ${gfxLabel()}</button>`;
    const btnSpeed = o.online || o.noSpeed ? '' : '<button class="btn sm" data-mact="speed">Speed x1</button>', btnPause = o.online ? '' : '<button class="btn sm" data-mact="pause">Pause</button>';
    const SPV = { behind: 'Behind', high: 'High', side: 'Side', tv: 'Match cam' }, btnSp = `<button class="btn sm" data-mact="spv" title="Camera for penalties, corners and free kicks">Set pieces: ${SPV[SET.spView || 'behind']}</button>`;
    const btnKeys = '<button class="btn sm" data-mact="keys">Buttons</button>', btnSnd = `<button class="btn sm" data-mact="snd">Sound: ${RUT.MatchFX && RUT.MatchFX.on() ? 'On' : 'Off'}</button>`;
    const btnFull = '<button class="btn sm" data-mact="full">Fullscreen</button>', btnQuit = '<button class="btn sm r" data-mact="quit">Quit</button>';
    const ping = o.online ? '<span class="ping" id="m-ping">...</span>' : '';
    const top = touch
      ? `<div class="match-bar mb-top"><span></span><span></span><span class="mb-right">${ping}${o.online ? '' : '<button class="btn sm ic" data-mact="pause" aria-label="Pause">❚❚</button>'}<button class="btn sm ic" data-mact="menu" aria-label="Menu">☰</button></span><div class="mb-menu" hidden><button class="btn sm mm-go" data-mact="menu">▶ Back to the match</button>${btnTac}${btnSub}${btnCam}${btnSp}${btnGfx}${btnSpeed}${btnSnd}${btnFull}${btnQuit}</div></div>`
      : `<div class="match-bar mb-top"><span>${esc(o.home.name)} vs ${esc(o.away.name)}</span>
        <span>${o.live ? "" : hint}</span>
        <span>${ping}${btnTac}${btnSub}${btnCam}${btnSp}${btnGfx}${btnSpeed}${btnPause}${humans.length ? btnKeys : ''}${btnSnd}${btnFull}${btnQuit}</span></div>`;
    const tcHTML = `<div class="tc"><div class="tc-zone"><span class="tc-home"><i></i></span></div><div class="tc-stick"><i></i></div>
        <div class="ef-act" data-mode="att">${[['dash', 'DASH'], ['pass', 'PASS'], ['thru', 'THROUGH'], ['shot', 'SHOOT'], ['skill', 'DRIBBLE'], ['long', 'LONG BALL']].map(([k, l]) => `<div class="ef-b ef-${k}" data-ef="${k}" role="button" aria-label="${l}"><i class="ef-ring"></i><svg class="ef-i ia" viewBox="0 0 32 32" aria-hidden="true">${EF_ICON.att[k] || (k === 'long' ? '<path d="M4 25C8 8 20 6 26 19"/><path d="M27 12l-.6 8-7-3"/><circle class="f" cx="5" cy="26" r="3.4"/>' : '')  || '<path d="M5 25c4 0 3-7 7-7s3 7 7 7 3-9 7-9"/><path d="M22 12l5 4-4 5"/><circle class="f" cx="9" cy="9" r="4"/>'}</svg><svg class="ef-i id" viewBox="0 0 32 32" aria-hidden="true">${EF_ICON.def[k] || (k === 'skill' ? '<path d="M9 27V15a2 2 0 0 1 4 0v-7a2 2 0 0 1 4 0v-1a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v11c0 4-3 6-6 6z"/><path d="M10 23h14"/>' : '')}</svg><b>${l}</b><small></small><em class="lk-l">${'ABCDEF'[['dash', 'pass', 'thru', 'shot', 'skill', 'long'].indexOf(k)]}</em></div>`).join('')}<div class="ef-tip" aria-live="off"></div></div><div class="tc-rot">↻ Rotate your phone for a wider pitch</div></div>`;
    const bottom = !humans.length ? '<div class="match-bar mb-bot"><span class="dim">Sit back and enjoy the pixels.</span></div>'
      : touch ? tcHTML
      : `<div class="match-bar mb-bot"><div class="pad">${['left', 'up', 'down', 'right'].map(d => `<button class="btn sm" data-pad="${d}">${{ left: '◀', up: '▲', down: '▼', right: '▶' }[d]}</button>`).join('')}<button class="btn sm" data-pad="sprint">SPR</button></div>
        <div class="pad"><button class="btn sm c" data-pad="pass">PASS</button><button class="btn sm r" data-pad="shoot">SHOOT</button><button class="btn sm p" data-pad="through">THRU</button><button class="btn sm y" data-pad="lob">LOB</button><button class="btn sm" data-pad="sig">SKILL</button><button class="btn sm" data-pad="step">STEP</button><button class="btn sm" data-pad="feint">FEINT</button><button class="btn sm" data-pad="knock">RUN</button></div></div>`;
    if (touch) wrap.classList.add('touch');
    wrap.innerHTML = `${top}<canvas class="game"></canvas>${o.training ? trainPanelHTML() : ''}${canTac ? tacPopHTML() : ''}${bottom}`;
    document.body.appendChild(wrap);
    // v103: with a human in a local match every AI player reads the game better (smart 1.5: the reading attributes go half way to 99), and the club's own tactics run twice as strong (stretch 3 instead of 1.5)
    const hu = humans.length > 0 && !o.online && !o.training && !o.duel && !o.shootout, sm = t => ((hu || o.online && !o.duel) && t && !(t.smart >= 1.5) ? Object.assign({}, t, { smart: 1.5 }) : t);
    const own = !o.online && !o.training && !o.duel && !o.rush && !o.shootout && o.home && o.home.name === D().clubName;
    const rbq = hu && humans.length === 1 && humans[0] === 0 && o.home && o.home.name === D().clubName ? rbState() : null; if (rbq && o.away) o.away = rbAway(o.away, rbq.boss);      // v494
    const recOn = !!(RUT.Rec && hu && humans.length === 1 && !o.online && !o.training && !o.duel && !o.rush);       // v108: your local matches are recorded (set-up + your inputs), so highlights can be replayed exactly
    if (own) { try { applyClubKit(o); } catch (e) { /* the club keeps its normal kit */ } }
    const mcfg = {
      hx: RUT.Brain && RUT.Brain.ready() ? 44 : 2,   // v413: human-like AI, v415: passes and moves, shields the ball, v416: the neural brain (js/brain.js)
      minds: RUT.Minds ? [o.home, o.away].map(t => { const k = RUT.Minds.of(t, !!o.online); if (o.rush) { k.flair *= 1.7; k.w = k.w.slice(); k.w[1] *= 1.4; k.w[3] *= 2; k.w[7] += 0.01; } else if (o.n7) { k.flair *= 1.35; k.w = k.w.slice(); k.w[1] *= 1.2; k.w[3] *= 1.5; } return k; }) : undefined,   // v416: each club's own character (js/minds.js)
      stadium: o.stadium || null,
      balance: (hu && humans.length === 1 && !o.online) ? (lv => [humans[0] === 0 ? 0 : lv, humans[0] === 1 ? 0 : lv])(Engine.AIBal ? Engine.AIBal.level(D().aiBal) : (RUT.AIBal ? RUT.AIBal.level(D().aiBal) : 0)) : undefined,   // v306 (JODIO): AI balancer
      home: sm(o.home), away: sm(o.away), tacGain: own ? [CLUB_GAIN, 0] : undefined, coach: own ? [coachK(), null] : undefined, train: own ? [trainBoost(), null] : undefined, autoCoach: false ? [humans[0] === 0, humans[0] === 1] : undefined, plays: (own && !humans.length && !o.online && !o.training && !o.duel && (D().plays || []).some(pl => pl.on)) ? [playsCfg(), null] : undefined, humans, halfSeconds: (o.halfSeconds || App.halfSeconds) * (humans.length && !o.online && !o.training && !o.duel ? (o.rush ? RUSH_TEMPO / 1.2 : o.n7 ? TEMPO7 / 1.1 : TEMPO / 1.1) : 1),      // v425: the faster pace gives more football, not a shorter match
      setPieces: (!o.online && !o.training && !o.duel && humans.length === 1 && humans[0] === 0) ? [spCfg(), null] : undefined, agg: o.agg || undefined, leg: o.leg1 ? 1 : undefined, knockout: o.leg1 ? false : o.knockout || !!o.shootout || (humans.length === 1 && !o.online && !o.training && !o.duel),      // v430 (JODIO): a tied match always goes to a shootout
      extraTime: !!o.extraTime || (humans.length === 1 && !o.online && !o.training && !o.duel && !o.rush && !o.shootout), camera: App.camMode || 'tv', seed: o.seed,
      penAsk: (humans.length === 1 && !o.online && !o.training) ? (mm, cb) => (o.shootout ? shootout3D(mm, wrap, humans[0], cb, o.shootout === 'fk') : askPens(mm, wrap, humans[0], cb)) : undefined,
      long: o.long || undefined,      // v434: seconds a half, for the long matches
      training: o.training || null, duel: !!o.duel, rush: !!o.rush, n7: !!o.n7, n8: !!o.n8, rushSetup: o.rushSetup || null, pitch: o.pitch || App.pitch || 'huge', surface: (o.phys || physCfg()).surface, ballModel: (o.phys || physCfg()).ballModel, assist: (o.phys || physCfg()).assist, styles: o.styles, brain: o.brain || (gfxPref() === 'ultra' ? 'ultra' : 'std'),
      press: (hu && humans.length === 1 && !o.online && RUT.AIBal) ? (pr => [humans[0] === 0 ? 0 : pr, humans[0] === 1 ? 0 : pr])(RUT.AIBal.pressure(D().aiBal)) : undefined,   // v309 (JODIO): smarter AI when you win 2+ of the last 3
      onEnd: res => { if (hu && humans.length === 1 && !o.online && RUT.AIBal) { const hw = humans[0] === 0 ? res.won : (!res.won && !res.draw); D().aiBal = RUT.AIBal.push(D().aiBal, hw ? 1 : res.draw ? 0.5 : 0); State.save(); }   // v306: the balancer remembers how you did
        { const mo = own && humans.length && RUT.MatchFX ? RUT.MatchFX.moments(m) : 0; if (mo) { State.addCoins(mo * RUT.MatchFX.COIN, 'Crowd moments x' + mo); toast('Crowd moments x' + mo + ': +' + (mo * RUT.MatchFX.COIN).toLocaleString() + ' coins', 'good'); } }   // v413
        if (RUT.Minds && m.minds && !o.online && !o.training && !o.duel && !o.shootout) [o.home, o.away].forEach((t, i) => { if (!humans.includes(i)) RUT.Minds.learn(t, m.minds[i].adapt); });   // v416: the computer's club remembers what worked against you
        if (rbq) rbEnd(res, m, rbq);
        if (own) recordPlayerStats(res, o.away); if (recOn) saveRec(m, o); if (!o.shootout) playsLive(m); res.human = humans.length > 0; setTimeout(() => { m.stop(); wrap.remove(); App.match = null; o.onEnd(res); }, 3000); },
    };
    const snap = recOn ? RUT.Rec.snapshot(mcfg) : null;
    const m = new Engine.Match(mcfg); if (humans.length && !o.online && !o.training && !o.duel) m.tempo = o.rush ? RUSH_TEMPO : o.n7 ? TEMPO7 : TEMPO;   // v418 (JODIO): normal matches smooth rather than fast, Rush fast rather than smooth
    if (o.online) m.tempo = o.duel ? TEMPO : ONLINE_TEMPO;      // v431 (JODIO): online ran at the old slow pace
    m.spView = SET.spView || "behind"; m.touchUI = touch;
    if (recOn) m.recStart(snap);

    App.match = m; if (rbq) rbChip(m, wrap, rbq);
    if (o.onGoal) m.cfg.onGoal = o.onGoal;
    if (RUT.Minds && mcfg.minds && !o.training && !o.duel && !o.online) { const i = humans.includes(1) ? 0 : 1; m.ticker = mcfg.minds[i].line; m.tickerT = 7; }   // v416: a word about how they play
    if (o.live) {                                                         // the rest of the matchday, live: scores follow this match's clock
      const box = document.createElement('div'); box.className = 't5-live'; wrap.appendChild(box);
      const tick = () => {
        if (!wrap.isConnected) { clearInterval(iv); return; }
        const p = Math.max(0, Math.min(1, m.t / (2 * m.halfSeconds)));
        box.innerHTML = `<b>MATCHDAY ${o.live.r + 1}</b>` + o.live.fx.map(f => { let h = 0, a = 0; f.g.forEach(g => { if (g[0] <= p) { if (g[1]) a++; else h++; } }); return `<div><span>${esc(f.h)}</span><b>${h}-${a}</b><span>${esc(f.a)}</span></div>`; }).join('');
      };
      const iv = setInterval(tick, 500); tick();
    }
    if (o.styles && !o.training && (o.online || !mcfg.minds)) { m.ticker = styleName(o.styles[0]) + ' vs ' + styleName(o.styles[1]); m.tickerT = 4; }
    m.onCamera = mode => { App.camMode = mode; const cb = wrap.querySelector('[data-mact="cam"]'); if (cb) cb.textContent = 'Camera: ' + camLabel(mode); };
    if (o.online) {                                                      // lockstep: inputs travel, both machines run the same match
      const on = o.online, sess = on.session;
      m.ticker = 'ONLINE MATCH'; m.tickerT = 3;
      m.netSetup({ me: on.me, D: on.delay || 8, pumpMs: () => sess.pumpGap(), rtt: () => sess.rtt, minD: SET.netq === 'smooth' ? 8 : 4, maxD: 46, send: msg => sess.sendInput(msg), sendState: (at, st) => sess.sendState(at, st) });
      sess.inHandler = d => m.netRecv(d);
      const gone = msg => { clearInterval(watch); sess.close(true); m.stop(); wrap.remove(); App.match = null; App.online = null; toast(msg, 'bad'); render(); };
      on.abort = gone;
      const watch = setInterval(() => { if (!App.match || App.match !== m) { clearInterval(watch); return; } if (performance.now() - m.net.lastRx > 20000) gone('The other player stopped responding. Match ended.'); }, 1000);
      m.cfg.onEnd0 = m.cfg.onEnd; m.cfg.onEnd = res => { clearInterval(watch); m.cfg.onEnd0(res); };   // the session stays open for a rematch
    }
    if (o.online) { if (o.shootout) m.shoStart(o.shootout === 'fk'); netShootBar(m, wrap, o.online.me); }
    const kick = () => { if (!wrap.isConnected) return; m.start(wrap.querySelector('canvas')); if (o.shootout && !o.online) { const t0 = performance.now(), iv = setInterval(() => { if (!wrap.isConnected || m.stopped) { clearInterval(iv); return; } if (m.gfx === '3d' && !m._u3Fail && !m._cam3 && performance.now() - t0 < 6000) return; clearInterval(iv); m.score = [0, 0]; m.stats && (m.half = 2); m.finish(); }, 150); } };      // v426: a shootout on its own goes straight to the spot
    if (!o.online && !o.training && !o.duel && !o.noIntro && !(SET.intro === false)) preMatch(o, wrap, kick); else kick();   // v226: FC-style pre-match show first
    { const cv = wrap.querySelector('canvas');   // left mouse button = hold SHOOT and aim with the pointer
      const mp = (t, e) => { if (e.pointerType !== 'mouse') { if (t !== 'up' && m.mouse) m.mouse('aim', e.clientX, e.clientY); return; } m.mouse(t, e.clientX, e.clientY, null, t === 'move' ? null : e.button); };      // v419: hold left = shoot, right = pass, wheel = through ball; a finger on the goal moves the target
      if (humans.length) cv.style.cursor = 'none'; cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
      cv.addEventListener('pointerdown', e => mp('down', e)); cv.addEventListener('pointermove', e => mp('move', e));
      window.addEventListener('pointerup', e => { if (wrap.isConnected) mp('up', e); }); }
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-mact]'); if (!b) return;
      const a = b.dataset.mact;
      if (a === 'cam') { App.camMode = m.nextCamera(); b.textContent = 'Camera: ' + camLabel(m.camMode); }
      if (a === 'gfx') { b.textContent = 'Gfx: ' + gfxLabel(m.nextGfx()); }
      if (a === 'keys' && RUT.Keys) RUT.Keys.open(m);
      if (a === 'snd' && RUT.MatchFX) b.textContent = 'Sound: ' + (RUT.MatchFX.toggle() ? 'On' : 'Off');
      if (a === 'speed') { m.speed = m.speed === 1 ? 4.5 : 1; b.textContent = 'Speed x' + m.speed; }
      if (a === 'pause') { m.paused = !m.paused; b.textContent = b.classList.contains('ic') ? (m.paused ? '▶' : '❚❚') : (m.paused ? 'Resume' : 'Pause'); }
      if (a === 'menu') { const mm = wrap.querySelector('.mb-menu'); if (mm) { mm.hidden = !mm.hidden; wrap.classList.toggle('mm-open', !mm.hidden); const pb = wrap.querySelector('.mb-right [data-mact="pause"]'); if (pb && (mm.hidden ? wrap._mmP && m.paused : !m.paused)) { wrap._mmP = !mm.hidden; pb.click(); } } }
      if ((a === 'tac' || a === 'subs') && wrap.classList.contains('mm-open')) wrap.querySelector('.mm-go').click();
      if (a === 'subs') subPop(wrap, m, subSt);
      if (a === 'spv') { const ks = Object.keys(SPV), nx = ks[(ks.indexOf(SET.spView || 'behind') + 1) % ks.length]; SET.spView = nx; saveSet(); m.spView = nx; b.textContent = 'Set pieces: ' + SPV[nx]; }
      if (a === 'tac') { const tp = wrap.querySelector('.tac-pop'); if (tp) { tp.hidden = !tp.hidden; tacPopFill(tp, m, humans[0]); } }
      if (a === 'tq') { const lab = m.tacShift(humans[0], b.dataset.k, false); const tp = wrap.querySelector('.tac-pop'); if (tp) tacPopFill(tp, m, humans[0], lab === false ? 'That is already as far as it goes.' : lab); }
      if (a === 'full') { try { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); } catch (e) { /* not supported */ } }
      if (a === 'quit') { if (o.online && o.online.session) o.online.session.close(); if (recOn && !m.over) saveRec(m, o); playsLive(m); m.stop(); wrap.remove(); App.match = null; if (o.onQuit) o.onQuit(); }
    });
    if (canTac) {
      const KQ = { Digit1: 'attack', Digit2: 'defend', Digit3: 'pressUp', Digit4: 'pressDown', Digit5: 'lineUp', Digit6: 'lineDown', Digit7: 'wide', Digit8: 'narrow', Digit9: 'direct' };
      const kh = e => { if (!wrap.isConnected) { window.removeEventListener('keydown', kh); return; } const k = KQ[e.code]; if (!k || e.repeat || m.over) return; m.tacShift(humans[0], k, false); const tp = wrap.querySelector('.tac-pop'); if (tp && !tp.hidden) tacPopFill(tp, m, humans[0]); };
      window.addEventListener('keydown', kh);
    }
    if (o.training) bindTrainPanel(wrap, m);
    if (wrap.classList.contains('touch')) { bindTouch(wrap, m); if (humans.length && !o.training) penTouch(m, wrap, o.online ? o.online.me : humans[0]); }
    if (o.online) { // connection read-out (round trip to the other player)
      const sess = o.online.session, pg = wrap.querySelector('#m-ping');
      const iv = setInterval(() => {
        if (!wrap.isConnected) { clearInterval(iv); return; }
        const r = sess && sess.rtt; if (!pg) return;
        const stall = m.net && m.net.stall > 0.4;
        pg.textContent = stall ? 'waiting...' : r ? Math.round(r) + ' ms' + (sess.linkOpen && sess.linkOpen() ? ' · direct' : '') : '...';
        pg.className = 'ping ' + (stall ? 'bad' : !r ? '' : r < 80 ? 'good' : r < 160 ? 'mid' : 'bad');
      }, 500);
    }
    const pad = (e, down) => { const b = e.target.closest('[data-pad]'); if (!b) return; e.preventDefault(); m.press(b.dataset.pad, down); };
    wrap.addEventListener('pointerdown', e => pad(e, true));
    wrap.addEventListener('pointerup', e => pad(e, false));
    wrap.addEventListener('pointerleave', e => pad(e, false));
    return m;
  }

  /**
   * Touch controls: a floating analog stick anywhere on the left half (push to the rim to sprint), big round action buttons on the
   * right, labels that change between attack and defence, and fullscreen on the first touch.
   */
  /* v419: what each touch button does, as a picture */
  const EF_ICON = {
    att: { dash: '<path d="M6 7l9 9-9 9M16 7l9 9-9 9"/>', pass: '<circle class="f" cx="7" cy="24" r="3.4"/><path d="M11 20.500 24 8M15.500 7.500H24.500V16.500"/>', thru: '<circle class="f" cx="6" cy="16" r="3.200"/><path d="M12 16H27M21 10l6 6-6 6M14.500 6.500v5M14.500 20.500v5"/>', shot: '<circle cx="20" cy="13" r="7"/><path d="M20 9.500l3.300 2.400-1.200 3.900h-4.200l-1.200-3.900zM4 19l6-1.800M5 25l8-3.800M11.500 28l4.500-4"/>' },
    def: { dash: '<path d="M6 7l9 9-9 9M16 7l9 9-9 9"/>', pass: '<circle cx="16" cy="16" r="8"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7"/>', thru: '<path d="M7 11h17l-5-5M25 21H8l5 5"/>', shot: '<circle class="f" cx="9" cy="8" r="3.200"/><path d="M9 12.500 13 20l14 4M13 20l-7 4M4 28h24"/>' },
  };
  function bindTouch(wrap, m) {
    const zone = wrap.querySelector('.tc-zone'), base = wrap.querySelector('.tc-stick'), knob = base.firstElementChild;
    let id = null, ox = 0, oy = 0, dash = false, sx = 0, sy = 0, rim = false;
    const send = () => m.setStick(sx, sy, dash || rim);
    const R = () => Math.max(38, Math.min(innerWidth, innerHeight) * 0.12);
    const drive = (x, y) => {
      const r = R(); let dx = x - ox, dy = y - oy; const L = Math.hypot(dx, dy);
      if (L > r) { dx *= r / L; dy *= r / L; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      let nx = dx / r, ny = dy / r; const mag = Math.hypot(nx, ny);
      if (mag < 0.16) { nx = 0; ny = 0; } else { const k = (mag - 0.16) / (0.84 * mag); nx *= k; ny *= k; }
      sx = nx; sy = ny; rim = Math.hypot(x - ox, y - oy) > r * 1.45; send();                              // pushing well past the edge also sprints
      if (Math.hypot(x - ox, y - oy) > r * 1.7) { const q = Math.hypot(x - ox, y - oy), k = (q - r * 1.7) / q, rc = wrap.getBoundingClientRect(); ox += (x - ox) * k; oy += (y - oy) * k; base.style.left = (ox - rc.left) + 'px'; base.style.top = (oy - rc.top) + 'px'; }   // the stick follows a thumb that drifts
      base.classList.toggle('rim', rim || dash);
    };
    const end = e => { if (e.pointerId !== id) return; id = null; base.classList.remove('on', 'rim'); knob.style.transform = ''; sx = sy = 0; rim = false; send(); };
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch (err) { /* ignore */ }
      const rc = wrap.getBoundingClientRect(); ox = e.clientX; oy = e.clientY;
      base.style.left = (ox - rc.left) + 'px'; base.style.top = (oy - rc.top) + 'px'; base.classList.add('on'); drive(ox, oy);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === id) drive(e.clientX, e.clientY); });
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    // the first touch asks for fullscreen (a gesture is required); a gentle rotate hint in portrait
    let fs = false;
    wrap.addEventListener('pointerdown', () => { if (fs) return; fs = true; try { if (!document.fullscreenElement && wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {}); } catch (e) { /* ignore */ } }, { once: false });
    const rot = wrap.querySelector('.tc-rot'); if (rot) { rot.addEventListener('pointerdown', () => rot.remove()); setTimeout(() => rot.remove(), 7000); }
    // v414: four big buttons that change with possession, and flicks on them (the layout people know from mobile football games).
    //   ball:     DASH hold = sprint, tap = sharp touch, flick = skill | PASS tap / hold, flick up or down = lofted | THROUGH, flick = lofted | SHOOT hold = power, flick up = chip, flick sideways = curler
    //   no ball:  DASH hold = sprint | PRESSURE hold = close him down, tap = tackle | SWITCH | SLIDE
    // Everything goes through m.press, so online matches and recordings see ordinary button presses.
    const act = wrap.querySelector('.ef-act'), tip = act.querySelector('.ef-tip'), btn = k => act.querySelector('.ef-' + k), held = {};
    const LAB = { att: { dash: ['DASH', 'flick = skill'], pass: ['PASS', 'flick ↕ lofted'], thru: ['THROUGH', 'flick ↕ lofted'], shot: ['SHOOT', '↑ chip · ↔ curl'], skill: ['DRIBBLE', 'tap'], long: ['LONG BALL', 'hold = further'] }, def: { dash: ['DASH', 'hold to run'], pass: ['PRESSURE', 'tap = tackle'], thru: ['SWITCH', 'next man'], shot: ['SLIDE', 'last resort'], skill: ['KEEPER', 'rush out'], long: ['LONG BALL', ''] } };
    const onBall = () => { const c = m.ctls && m.ctls[m.human]; return !!(c && c.controlled && m.ball.owner === c.controlled); };
    const buzz = n => { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* no motor */ } };
    let tipT = 0; const say = t => { tip.textContent = t; tip.classList.remove('go'); void tip.offsetWidth; tip.classList.add('go'); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('go'), 700); };
    const tap = a => { m.press(a, true); setTimeout(() => m.press(a, false), 40); };
    // v425 (JODIO): one DRIBBLE button. A tap picks the right move for the moment: his own signature move when it is ready and a man is near, a knock-on into open grass, else a feint or a stepover in turn. A flick still picks the move yourself.
    let alt = 0; const dribble = () => {
      const p = m.ctls[m.human].controlled; if (!p || p.skill) return; if (m.hx >= 29) { tap('auto'); say(p.pf && p.pf['Trickster'] ? 'TRICKSTER' : 'DRIBBLE'); return; } let d = 99, ahead = 99; const hx = p.fx || 0, hy = p.fy || 0;
      m.players.forEach(o => { if (o.team === p.team) return; const x = o.x - p.x, y = o.y - p.y, l = Math.hypot(x, y); d = Math.min(d, l); if (x * hx + y * hy > 0.5 * l) ahead = Math.min(ahead, l); });
      const k = p.cool.sigcd <= 0 && d < 9 ? 'sig' : ahead > 9 && Math.hypot(p.vx || 0, p.vy || 0) > 4.5 ? 'knock' : (alt++ % 2 ? 'step' : 'feint'); tap(k); say({ sig: 'SIGNATURE', knock: 'KNOCK ON', step: 'STEPOVER', feint: 'FEINT' }[k]); };
    const flick = (h, dir) => {
      h.fl = dir; buzz(14);
      if (h.k === 'dash' || h.k === 'skill') { if (h.on) { const mv = { up: ['sig', 'SIGNATURE'], right: ['step', 'STEPOVER'], left: ['feint', 'FEINT'], down: ['knock', 'KNOCK ON'] }[dir]; tap(mv[0]); say(mv[1]); } return; }
      if (!h.on) return;
      if (h.k === 'long') return;
      if (h.k === 'shot') { const chip = dir === 'up'; tap(chip ? 'lob' : 'through'); say(chip ? 'CHIP' : 'CURLER'); return; }
      if (dir === 'up' || dir === 'down') { m.press('lob', true); h.a = 'lob'; say('LOFTED'); }
    };
    // v450 (JODIO): while a Team Connection combo runs the six buttons are A B C D E F
    const LK_L = ['dash', 'pass', 'thru', 'shot', 'skill', 'long']; m.lkTouch = true; let lkOn = false;
    act.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-ef]'); if (!b) return; e.preventDefault(); const k = b.dataset.ef;
      if (m.combo2 && m.combo2() && (k === 'pass' || k === 'shot')) { const C = m.combo2(), ok = C.seq[C.i] === (k === 'shot' ? 1 : 0), a = k === 'shot' ? 'shoot' : 'pass'; b.classList.remove('ok', 'no'); void b.offsetWidth; b.classList.add(ok ? 'ok' : 'no'); setTimeout(() => b.classList.remove('ok', 'no'), 260); buzz(ok ? 14 : 50); tap(a); return; }      // v470: the two buttons of a combination
      if (m.lkCombo && m.lkCombo()) { const C = m.lkCombo(), i = LK_L.indexOf(k), ok = i === C.seq[C.i] % 6; b.classList.remove('ok', 'no'); void b.offsetWidth; b.classList.add(ok ? 'ok' : 'no'); setTimeout(() => b.classList.remove('ok', 'no'), 260); buzz(ok ? 12 : 60); m.press('k' + (4 + i), true); return; }
      if (held[k]) return;
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const on = onBall(), h = held[k] = { k, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on, a: null, fl: null }; b.classList.add('down'); buzz(6);
      if (k === 'dash') { dash = true; send(); } else if (k === 'skill') { /* on release: tap or flick */ } else { h.a = k === 'pass' ? (on ? 'pass' : 'lob') : k === 'thru' ? 'through' : k === 'long' ? 'lob' : 'shoot'; m.press(h.a, true); }
    });
    act.addEventListener('pointermove', e => { const b = e.target.closest('[data-ef]'), h = b && held[b.dataset.ef]; if (!h || h.id !== e.pointerId || h.fl) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; if (Math.hypot(dx, dy) > 24) flick(h, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); });
    const up = e => {
      const b = e.target.closest('[data-ef]'), h = b && held[b.dataset.ef]; if (!h || h.id !== e.pointerId) return; delete held[h.k]; b.classList.remove('down'); const quick = e.timeStamp - h.t < 230;
      if (h.k === 'skill' && m.hx >= 38) { if (!h.fl) m.twice(m.ctls[m.human], () => { tap('mom'); buzz(26); }, () => { if (onBall()) dribble(); else { tap(m.hx >= 44 ? 'gkr' : 'sig'); say('KEEPER OUT'); buzz(20); } }); return; }
      if (h.k === 'skill') { if (m.hx >= 34 ? m.trigReady(m.ctls[m.human]) : m.hx < 30 && m.smOffer && m.smOffer()) { tap(m.hx >= 35 ? 'auto' : 'mom'); buzz(26); return; } if (!h.fl && onBall()) dribble(); else if (!onBall()) { tap('sig'); say('KEEPER OUT'); buzz(20); } return; }
      if (h.k === 'dash') { dash = false; send(); if (quick && !h.fl && h.on && onBall()) { tap('knock'); say('SHARP TOUCH'); } return; }
      m.press(h.a, false); if (h.k === 'pass' && !h.on && quick) { tap('pass'); say('TACKLE'); }
    };
    act.addEventListener('pointerup', up); act.addEventListener('pointercancel', up);
    let last = null;
    const paintUI = () => {
      if (!wrap.isConnected) { m.setStick(0, 0, false); return; }
      requestAnimationFrame(paintUI);
      const on = onBall(), md = on ? 'att' : 'def', c = m.ctls && m.ctls[m.human];
      { const C2 = m.combo2 && m.combo2(), nx = C2 ? (C2.seq[C2.i] ? 'shot' : 'pass') : null; if (act._nx !== nx) { act._nx = nx; ['pass', 'shot'].forEach(k => btn(k).classList.toggle('c2', k === nx)); if (nx) { buzz(12); btn('pass').querySelector('b').textContent = 'PASS'; btn('shot').querySelector('b').textContent = 'SHOOT'; } else last = null; } }      // v470: the button to press next lights up
      { const q = !!(m.lkCombo && m.lkCombo()); if (q !== lkOn) { lkOn = q; act.classList.toggle('lk-on', q); } const r = !q && on && m.hx >= 20 && m.hx < 34 && m.lkR && m.lkR[m.human] && !m.lkS[m.human]; if (act._lr !== !!r) { act._lr = !!r; act.classList.toggle('lk-rdy', !!r); } }
      const mk = md + (wrap.classList.contains('so-fk') || wrap.classList.contains('fk-on') ? 'f' : '') + (wrap.classList.contains('fk-on') && !wrap.classList.contains('so-fk') ? 'c' : ''); if (mk !== last) { last = mk; act.dataset.mode = md; for (const k in LAB[md]) { const b = btn(k); b.querySelector('b').textContent = (mk.startsWith('attf') && { thru: 'CURL', pass: 'KNUCKLE', long: mk === 'attfc' ? 'PASS' : null }[k]) || LAB[md][k][0]; b.querySelector('small').textContent = LAB[md][k][1]; } }
      { const l9 = m.hx >= 44 && m.lkUi(m.ctls[m.human]), q9 = m.hx >= 34 ? m.trigReady(m.ctls[m.human]) : null, o = l9 ? { m: { n: l9.n, w: l9.w }, p: { card: {} }, col: l9.col, t0: 0, until: 1e9 } : m.hx >= 34 ? (q9 ? q9.o || { m: { n: q9.R.x.l.name, w: 'PLAY IT' }, p: q9.R.c.a, t0: 0, until: 1e9 } : null) : m.hx < 30 && !lkOn && m.smOffer && m.smOffer(), b = btn('skill'), key = o ? o.m.n + o.m.w : ''; if (b._sm !== key) { b._sm = key; b.classList.toggle('mom', !!o); act.classList.toggle('mom-on', !!o); b.style.setProperty('--mc', o && o.col ? o.col : o && o.p.card.promo === 'potl' ? ((o.p.card.potl || {}).col || ['#c9f4ff'])[0] : '#5fb4ff'); b.querySelector('b').textContent = o ? o.m.w : LAB[md].skill[0]; b.querySelector('small').textContent = o ? o.m.n : LAB[md].skill[1]; if (o) buzz(18); } if (o) b.style.setProperty('--ml', Math.max(0, (o.until - m.t) / (o.until - o.t0)).toFixed(2)); }      // v454: a Special Moment takes over the DRIBBLE button
      const ch = c && c.hold ? Math.max(0, Math.min(1, c.charge || 0)) : 0, hk = c && c.hold ? { shoot: 'shot', through: 'thru', pass: 'pass', lob: held.long ? 'long' : held.thru ? 'thru' : 'pass' }[c.hold] : null;
      ['pass', 'thru', 'shot', 'long'].forEach(k => { const v = k === hk ? ch.toFixed(2) : '0', b = btn(k); if (b._v !== v) { b._v = v; b.style.setProperty('--p', v); } });
    };
    requestAnimationFrame(paintUI);
  }

  /* --------------------------- TESTING GROUND --------------------------- */
  // One player on a big pitch. Everything is changed live from the panel: player, pitch, dummies, keeper, team-mates.
  const TRAIN_LVL = { amateur: 62, pro: 78, world: 88, legendary: 93 };
  const AI_FOE_SLOTS = [2, 3, 6, 1, 4, 5, 7, 8, 9, 10], AI_MATE_SLOTS = [10, 8, 7, 6, 5, 2, 3, 1, 4];   // which positions the first n opponents / AI team-mates take
  const TR = { pitch: 'huge', foes: 0, foeMode: 'cone', lvl: 'pro', mates: 0, keeper: false, hero: null, ai: false, aiFoes: 5, aiMates: 4, aiFoeGK: true, aiMyGK: false, aiStyle: 'balanced', fkSpot: 'rand', cnSide: 'left' };
  // v231 (JODIO): more free-kick spots: [distance m, sideways m from the middle]
  const FK_SPOTS = [['rand', 'Random 20-30 m', null], ['c18', 'Central 18 m', [18, 0]], ['c22', 'Central 22 m', [22, 0]], ['c25', 'Central 25 m', [25, 0]], ['c30', 'Central 30 m', [30, 0]], ['c35', 'Long range 35 m', [35, 0]], ['l20', 'Left 20 m', [20, -9]], ['r20', 'Right 20 m', [20, 9]], ['l25', 'Left 25 m', [25, -13]], ['r25', 'Right 25 m', [25, 13]], ['lw', 'Wide left (cross or shoot)', [22, -24]], ['rw', 'Wide right (cross or shoot)', [22, 24]], ['la', 'Edge of box, left angle', [17, -14]], ['ra', 'Edge of box, right angle', [17, 14]]];
  const fkSpot = () => (FK_SPOTS.find(f => f[0] === TR.fkSpot) || FK_SPOTS[0])[2];
  const cornerCards = () => { const r = TRAIN_LVL[TR.lvl]; return { side: TR.cnSide, mates: [0, 1, 2, 3, 4].map(i => trainPick(i % 2 ? ['CB'] : ['ST', 'CM'], 82, i)).filter(Boolean), foes: [0, 1, 2, 3, 4, 5, 6].map(i => trainPick(i < 5 ? ['CB', 'CDM'] : ['CM', 'ST'], r, i)).filter(Boolean), keeper: trainPick(['GK'], r, 0) || null }; };
  function trainPick(positions, rating, n) {
    const pool = DB.all.filter(c => !c.promo && positions.includes(c.position)).sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
    return pool[n % Math.max(1, Math.min(6, pool.length))];
  }
  function trainCards() {
    const r = TRAIN_LVL[TR.lvl], atk = TR.foeMode === 'attack';
    if (TR.ai) {                                                       // Opponent AI: a real CPU team (and AI team-mates) playing full match AI around you
      const F = State.BASE_FORMATION, foeSlots = AI_FOE_SLOTS.slice(0, TR.aiFoes), mateSlots = AI_MATE_SLOTS.slice(0, TR.aiMates);
      return { hero: TR.hero, foeMode: 'ai', pitch: TR.pitch, foeSlots, mateSlots, styles: [myTac(), TR.aiStyle],
        foes: foeSlots.map((sl, i) => trainPick([F[sl]], r, i)), mates: mateSlots.map((sl, i) => trainPick([F[sl]], 80, i)),
        keeper: TR.aiFoeGK ? trainPick(['GK'], r, 0) : null, mateKeeper: TR.aiMyGK ? trainPick(['GK'], 80, 1) : null };
    }
    return {
      hero: TR.hero, foeMode: TR.foeMode, pitch: TR.pitch,
      foes: Array.from({ length: TR.foes }, (_, i) => trainPick(atk ? ['ST', 'LW', 'RW'] : ['CB', 'LB', 'RB'], r, i)),
      mates: Array.from({ length: TR.mates }, (_, i) => trainPick(['CM', 'CAM', 'RM'], 80, i)),
      keeper: TR.keeper ? trainPick(['GK'], r, 0) : null,
    };
  }
  function trainPanelHTML() {
    const sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    return `<div class="tr-panel shut"><button class="btn sm y" data-tr="toggle">Setup ▸</button><div class="tr-body">
      <label>Player</label><input id="tr-hero" list="tr-dl" value="${esc(TR.hero.name)}" autocomplete="off"><datalist id="tr-dl">${DB.all.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
      <label>Pitch</label>${sel('tr-pitch', [['huge', 'Huge 196x142'], ['large', 'Large 159x118'], ['standard', 'Standard 129x98']], TR.pitch)}
      <label>Opponents</label><div class="row">${sel('tr-foes', [0, 1, 2, 3, 4].map(n => [n, n]), TR.foes)}${sel('tr-mode', [['cone', 'Cones (still)'], ['press', 'Defenders (press)'], ['attack', 'Attackers (you defend)']], TR.foeMode)}${sel('tr-lvl', [['amateur', 'Weak'], ['pro', 'Good'], ['world', 'World class']], TR.lvl)}</div>
      <div class="tr-ai"><label>Opponent AI · a full CPU team that attacks and defends (turns the cones and defenders above off)</label>
        <div class="row"><label style="margin:0"><input type="checkbox" id="tr-ai" ${TR.ai ? 'checked' : ''}> Play against the CPU</label>${sel('tr-ailvl', [['amateur', 'Weak'], ['pro', 'Good'], ['world', 'World class'], ['legendary', 'Legendary']], TR.lvl)}<select id="tr-aistyle">${styleOptions(TR.aiStyle, false)}</select></div>
        <div class="row">${sel('tr-aifoes', Array.from({ length: 11 }, (_, n) => [n, n + ' opponents']), TR.aiFoes)}${sel('tr-aimates', Array.from({ length: 10 }, (_, n) => [n, n + ' AI team-mates']), TR.aiMates)}${sel('tr-aigk', [[1, 'Their keeper'], [0, 'No keeper (their goal is open)']], TR.aiFoeGK ? 1 : 0)}${sel('tr-aimygk', [[0, 'No keeper for me'], [1, 'My keeper in goal']], TR.aiMyGK ? 1 : 0)}</div></div>
      <label>Free-kick spot · corner side</label><div class="row">${sel('tr-fkspot', FK_SPOTS.map(f => [f[0], f[1]]), TR.fkSpot)}${sel('tr-cnside', [['left', 'Corner from the left'], ['right', 'Corner from the right']], TR.cnSide)}</div>
      <label>Goalkeeper (cones / defenders modes)</label>${sel('tr-gk', [[0, 'No keeper'], [1, 'Keeper in goal']], TR.keeper ? 1 : 0)}
      <label>Team-mates (play it back)</label>${sel('tr-mates', [0, 1, 2, 3].map(n => [n, n]), TR.mates)}
      <div class="row mt"><button class="btn sm g" data-tr="ball">Ball to feet · B</button><button class="btn sm" data-tr="reset">Reset all · N</button><button class="btn sm c" data-tr="cross">Cross · F</button><button class="btn sm c" data-tr="ground">Ground ball · G</button><button class="btn sm y" data-tr="fk">Free kick · 7</button><button class="btn sm y" data-tr="corner">Corner test · 9</button><button class="btn sm y" data-tr="pen">Penalty · 8</button></div>
    </div></div>`;
  }
  function bindTrainPanel(wrap, m) {
    const panel = wrap.querySelector('.tr-panel'); m.fkSpot = fkSpot(); m.cornerCfg = cornerCards;
    const apply = e => {
      const hn = panel.querySelector('#tr-hero').value.trim().toLowerCase();
      const hc = DB.all.filter(c => c.name.toLowerCase() === hn).sort((a, b) => b.rating - a.rating)[0] || (hn.length > 2 ? DB.all.filter(c => c.name.toLowerCase().includes(hn)).sort((a, b) => b.rating - a.rating)[0] : null);
      if (hc) { TR.hero = hc; panel.querySelector('#tr-hero').value = hc.name; }
      TR.pitch = panel.querySelector('#tr-pitch').value; TR.foes = +panel.querySelector('#tr-foes').value; TR.foeMode = panel.querySelector('#tr-mode').value;
      TR.lvl = panel.querySelector(TR.ai || (e && e.target && e.target.id === 'tr-ailvl') ? '#tr-ailvl' : '#tr-lvl').value; TR.keeper = panel.querySelector('#tr-gk').value === '1'; TR.mates = +panel.querySelector('#tr-mates').value;
      TR.ai = panel.querySelector('#tr-ai').checked; TR.aiFoes = +panel.querySelector('#tr-aifoes').value; TR.aiMates = +panel.querySelector('#tr-aimates').value;
      TR.aiFoeGK = panel.querySelector('#tr-aigk').value === '1'; TR.aiMyGK = panel.querySelector('#tr-aimygk').value === '1'; TR.aiStyle = panel.querySelector('#tr-aistyle').value;
      if (TR.ai) panel.querySelector('#tr-ailvl').value = TR.lvl; else panel.querySelector('#tr-lvl').value = TR.lvl;
      const only = e && e.target && (e.target.id === 'tr-fkspot' || e.target.id === 'tr-cnside');
      TR.fkSpot = panel.querySelector('#tr-fkspot').value; TR.cnSide = panel.querySelector('#tr-cnside').value; m.fkSpot = fkSpot();
      if (only) { if (e.target.id === 'tr-fkspot') m.trainSet('fk', fkSpot()); else m.trainCorner(cornerCards()); return; }
      m.trainConfig(trainCards());
    };
    panel.addEventListener('change', e => { apply(e); if (e.target.tagName === 'SELECT' || e.target.id === 'tr-hero' || e.target.type === 'checkbox') e.target.blur(); });
    panel.addEventListener('click', e => {
      const b = e.target.closest('[data-tr]'); if (!b) return;
      const a = b.dataset.tr;
      if (a === 'toggle') { panel.classList.toggle('shut'); b.textContent = panel.classList.contains('shut') ? 'Setup ▸' : 'Setup ▾'; }
      if (a === 'ball') m.trainBall(); if (a === 'reset') m.trainReset();
      if (a === 'cross') m.trainFeed('cross'); if (a === 'ground') m.trainFeed('ground'); if (a === 'fk') m.trainSet('fk', fkSpot()); if (a === 'pen') m.trainSet('pen'); if (a === 'corner') m.trainCorner(cornerCards());
    });
  }
  function startTraining() {
    if (!TR.hero) TR.hero = State.matchCards()[State.XI - 1] || DB.all.slice().sort((a, b) => b.rating - a.rating)[0];
    const cfg = trainCards();
    runMatch({
      home: { name: 'Testing Ground', short: 'YOU', cards: [TR.hero] }, away: { name: 'Dummies', short: 'CPU', cards: [trainPick(['CB'], 78, 0)] },
      humans: [0], training: cfg, pitch: TR.pitch, styles: cfg.styles, onQuit: () => render(),
    });
  }

  /* ------------------------------- ONLINE ------------------------------- */
  // Two players, two computers: one hosts and shares a game code, the other types it in. Both play with their own club XI in 7v7.
  // Needs the artifact's live room (see js/net.js); the match itself is lockstep (see "ONLINE (lockstep)" in engine.js).
  function onlineSquadReady() { return D().squad.slots.every(Boolean); }
  const duelMode = () => SET.onlineMode === 'duel';
  const DUEL_PITCH = [98, 69];                                          // smaller than the standard 105x80
  const duelPlayer = () => (SET.duelPick && DB.get(SET.duelPick)) || State.matchCards()[State.XI - 1] || DB.all.slice().sort((a, b) => b.rating - a.rating)[0];
  /** A 1v1 squad: the picked player plus the keeper whose rating is closest to his. Padded to 8 cards so the squad swap is unchanged. */
  function duelSquad() {
    const pl = duelPlayer(), gks = DB.players.concat(DB.reserves).filter(c => c.position === 'GK');
    const gk = gks.sort((a, b) => Math.abs(a.rating - pl.rating) - Math.abs(b.rating - pl.rating))[0] || DB.reserves[0];
    return [gk, pl].concat(new Array(6).fill(pl));
  }
  function duelPicker() {
    const clubs = Object.keys(DB.CLUBS).sort();
    modal(`<h2>1v1 Duel · pick your player</h2>
      <div class="row mb"><input id="dp-q" placeholder="Search name" style="flex:1;min-width:120px">
        <select id="dp-club"><option value="">Any club</option>${clubs.map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div id="dp-list"></div>`, 'wide');
    const draw = () => {
      const q = $('#dp-q').value.trim().toLowerCase(), cl = $('#dp-club').value;
      const rows = casualPool().filter(c => c.position !== 'GK' && (!q || c.name.toLowerCase().includes(q)) && (!cl || c.club === cl)).slice(0, 80);
      $('#dp-list').innerHTML = `<table class="list"><tr><th>OVR</th><th>Name</th><th>Pos</th><th>Club</th><th>PAC</th><th>SHO</th><th>DRI</th><th></th></tr>
        ${rows.map(c => `<tr><td>${miniOvr(c)}</td><td>${esc(c.name)}</td><td>${c.position}</td><td>${esc(c.club)}</td><td>${c.face.pac}</td><td>${c.face.sho}</td><td>${c.face.dri}</td>
        <td><button class="btn sm g" data-act="duel-pick" data-card="${c.id}">Pick</button></td></tr>`).join('')}</table>${rows.length ? '' : '<p class="dim">No players match.</p>'}`;
    };
    $('#dp-q').addEventListener('input', draw); $('#dp-club').addEventListener('change', draw);
    draw(); $('#dp-q').focus();
  }
  /** Direct connection (WebRTC, no Claude account): the two players swap one code each. */
  function directHTML() {
    const R = App.direct, can = Net && Net.Direct && typeof RTCPeerConnection === 'function';
    const intro = `<h3 class="mt">No Claude account? Direct connection</h3><p class="dim" style="font-size:8px;line-height:1.9">Play without any account or server: the host makes an invite code, sends it to a friend in any chat app, the friend sends a reply code back, and you are connected. Pick the match type above first.</p>`;
    if (!can) return `${intro}<p class="bad" style="font-size:9px">This page cannot make direct connections (WebRTC is blocked inside the Claude page). Use the <b>game code</b> above instead: it works here and needs no codes to swap. Direct connection works on the website and in a normal browser tab.</p>`;
    if (!R) return `${intro}<div class="row"><button class="btn y" data-act="dr-host">Host direct</button><button class="btn g" data-act="dr-join">Join direct</button><button class="btn sm" data-act="dr-test">Test connection</button></div><p id="dr-test-out" style="font-size:9px">${esc(App.directTest || '')}</p>`;
    const box = (id, val, ro, ph) => `<textarea id="${id}" rows="4" ${ro ? 'readonly' : ''} placeholder="${ph}" spellcheck="false" autocomplete="off" autocapitalize="off" style="width:100%;font-size:9px;word-break:break-all">${esc(val || '')}</textarea>`;
    const err = (R.error ? `<p class="bad" style="font-size:9px">${esc(R.error)}</p>` : '') + (R.warn ? `<p class="gold" style="font-size:9px">${esc(R.warn)}</p>` : '');
    const cancel = '<div class="row mt"><button class="btn r" data-act="dr-cancel">Cancel</button></div>';
    if (R.role === 'host') return `${intro}<div class="px"><b>Host</b><label>1. Send this invite code to your friend</label>${R.mine ? box('dr-mine', R.mine, true, '') + '<div class="row"><button class="btn sm c" data-act="dr-copy">Copy invite</button><button class="btn sm" data-act="dr-share">Share</button></div>' : '<p class="dim">Creating the invite...</p>'}
      <label>2. Paste the reply code your friend sends back</label>${box('dr-paste', R.paste, false, 'RUTZ-...')}
      <div class="row"><button class="btn y" data-act="dr-connect" ${R.mine && !R.busy ? '' : 'disabled'}>${R.busy ? 'Connecting...' : 'Connect'}</button></div>${err}${cancel}</div>`;
    return `${intro}<div class="px"><b>Guest</b><label>1. Paste the host's invite code</label>${box('dr-paste', R.paste, false, 'RUTZ-...')}
      <div class="row"><button class="btn y" data-act="dr-make-reply" ${R.busy || R.mine ? 'disabled' : ''}>${R.busy ? 'Working...' : 'Create reply'}</button></div>
      ${R.mine ? `<label>2. Send this reply code back to the host</label>${box('dr-mine', R.mine, true, '')}<div class="row"><button class="btn sm c" data-act="dr-copy">Copy reply</button><button class="btn sm" data-act="dr-share">Share</button></div><p class="gold" style="font-size:9px">Waiting for the host to connect...</p>` : ''}${err}${cancel}</div>`;
  }
  VIEWS.online = function () {
    const O = App.online, ready = duelMode() || onlineSquadReady();
    const head = (SET.net === 'offline' ? `<div class="px mb"><b class="gold">Offline mode is on.</b> <span class="dim">Switch to Online mode in Settings to play other people.</span></div>` : '') + `<h2>Online Match</h2><p class="dim" style="font-size:8px;line-height:1.9">Tap <b>Quick match</b> to be paired with another player automatically, or play a friend over the internet: a club match (7v7) or a 1v1 Duel (any player you like, small pitch). One of you hosts and shares the game code, the other types it in. No account is needed: just open the website. Quick match wins pay 300,000 coins once your Top 5 Leagues are open; games with a code are for fun.</p>`;
    let body;
    const steps = O => { const st = O.theirRating ? 3 : O.theirClub ? 2 : 1; const L = ['Connect', 'Friend found', 'Squads swapped', 'Play'];
      return `<div class="lobby-steps">${L.map((l, i) => `<span class="${i < st ? 'done' : i === st ? 'now' : ''}">${i < st ? '✓ ' : ''}${l}</span>`).join('')}</div>`; };
    let lastCode = ''; try { lastCode = localStorage.getItem('rut_last_code') || ''; } catch (e) { /* ignore */ }
    if (!O && App.quick) {
      const Q = App.quick;
      body = `<div class="qm-search">${Q.kind ? `<p class="gold">${Q.kind === 'champs' ? 'CHAMPIONS' : 'DIVISION RIVALS · ' + rivDivName(RV().div).toUpperCase() + ' · ' + RIV_GM[Q.gm][0].toUpperCase()}</p><p class="dim" style="font-size:8px">No free player after ${RIV_WAIT} s? You play an AI rival instead.</p>` : ''}${mmSearchHTML(Q)}<h3 id="qm-status">${esc(Q.status)}</h3><p class="dim" id="qm-count" style="font-size:8px">${Q.online} ${Q.online === 1 ? 'player' : 'players'} in the queue</p>
        <p class="dim" style="font-size:8px;line-height:1.9">Keep this page open. You will be matched with the next player who ${Q.kind ? 'picks the same Rivals mode' : 'taps Quick match'}, and the game starts by itself. Tell a friend to tap it too.</p>
        <div class="row" style="justify-content:center">${Q.kind ? '<button class="btn g" data-act="riv-ai">Play an AI rival now</button>' : ''}<button class="btn r" data-act="qm-cancel">Cancel</button></div></div>`;
    } else if (!O) {
      const dp = duelMode() ? duelPlayer() : null;
      body = `<div class="qm-hero"><button class="btn y qm-btn" data-act="qm-start">⚡ QUICK MATCH</button><p class="dim" style="font-size:8px">Finds an opponent automatically. No codes, no setup. 7v7 with offside, quick and fluid.${ready ? '' : ' Your XI is built for you.'}</p><button class="btn g" data-act="nav" data-v="rivals">🏆 Division Rivals &amp; Champions</button></div>
        <div class="row mt"><button class="btn ${duelMode() ? '' : 'y'}" data-act="on-mode" data-m="club">Club team (7v7)</button><button class="btn ${duelMode() ? 'y' : ''}" data-act="on-mode" data-m="duel">1v1 Duel</button></div>
        ${dp ? `<div class="req ok" style="display:block">Your player: <b>${esc(dp.name)}</b> ${miniOvr(dp)} ${dp.position} · ${esc(dp.club)} <button class="btn sm c" data-act="on-pick">Pick player</button></div>` : ''}
        ${ready ? '' : '<p class="bad">Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.</p>'}
        <div class="row mt"><button class="btn y" data-act="on-host" ${ready ? '' : 'disabled'}>Host a game</button></div>
        <h3 class="mt">Join a game</h3>
        <div class="row"><input id="on-code" placeholder="GAME CODE" maxlength="8" value="${esc(lastCode)}" style="width:150px;text-transform:uppercase" autocomplete="off" autocapitalize="characters" inputmode="text" enterkeyhint="go"><button class="btn g" data-act="on-join" ${ready ? '' : 'disabled'}>Join</button></div>`;
      body += directHTML();
    } else {
      const host = O.role === 'host';
      body = `${O.quick && !O.error ? mmLinkHTML(O) : steps(O)}
        ${O.quick ? '' : host ? `<label>Game code</label><div class="gold code-box" data-act="on-copy" title="Tap to copy">${esc(O.code)}</div>
          <div class="row"><button class="btn sm c" data-act="on-copy">Copy code</button><button class="btn sm" data-act="on-share">Share invite</button></div>
          <p class="dim" style="font-size:8px">Tell your friend this code. It works while this screen is open.</p>` : `<label>Game code</label><div class="gold" style="font-size:20px;letter-spacing:4px">${esc(O.code)}</div>`}
        <p style="font-size:9px">${esc(O.error || O.status || '')}</p>
        ${O.theirClub ? `<div class="req ok" style="display:block"><b>${esc(O.theirClub)}</b>${O.theirRating ? ' · squad rating ' + O.theirRating : ' · loading the squad...'}<br><span id="on-ping" class="ping">${O.rtt ? Math.round(O.rtt) + ' ms' : 'measuring the connection...'}</span></div>` : ''}
        ${host && O.theirRating && !O.error && !O.quick ? `<label>Half length (real seconds)</label><select id="on-half">${[45, 90, 150, 240].map(n => `<option value="${n}" ${App.halfSeconds === n ? 'selected' : ''}>${n}s per half</option>`).join('')}</select>
          <label>Your tactic</label><p class="dim" style="font-size:8px">${esc(styleName(myTac()))} (Club → Tactics)</p>
          <label>Their style</label><select id="on-sty-opp">${styleOptions('balanced', false)}</select>
          <p class="dim" style="font-size:8px">Pitch condition, ball and shot assist come from your Settings (${esc(SET.surface)} · ${esc(SET.ballModel)} · ${esc(SET.assist)}); both players use them.</p>
          <div class="row mt"><button class="btn y" data-act="on-start">▶ Start match</button></div>` : ''}
        ${!host && O.theirRating && !O.error && !O.quick ? '<p class="gold">Squads swapped. Waiting for the host to start the match...</p>' : ''}
        ${O.quick && O.theirRating && !O.error ? '<p class="gold">Starting the match...</p>' : ''}
        <div class="row mt"><button class="btn r" data-act="on-leave">${O.error ? 'Back' : 'Leave'}</button></div>`;
    }
    return `<div class="grid cols-2"><div class="px">${head}${body}</div>
      <div class="px"><h2>How it plays</h2><p style="font-size:8px;line-height:2.2">Both machines run the same match; only button presses travel, delayed by about 0.13 s so they stay in step. Controls are the same as Kick Off: you control your own team, the host plays from the left, the guest from the right.<br>
        If the other side's connection stalls you will see <b>WAITING FOR OPPONENT</b> and the match carries on when it returns. For the smoothest game both players should use the same browser, ideally Chrome. The match can't be paused.</p></div></div>`;
  };
  function onlineSet(patch) { if (!App.online) return; Object.assign(App.online, patch); if (App.view === 'online' && !App.match) render(); }
  function onlineEvent(ev) {
    const O = App.online; if (!O) return;
    if (ev.type === 'status') onlineSet({ status: ev.text });
    else if (ev.type === 'ping') {                                      // update the read-out in place: a full re-render would reset the lobby's selects
      O.rtt = ev.rtt; const pg = $('#on-ping'); if (pg) { pg.textContent = Math.round(ev.rtt) + ' ms · ' + (ev.rtt < 80 ? 'great' : ev.rtt < 160 ? 'good' : ev.rtt < 300 ? 'playable' : 'laggy'); pg.className = 'ping ' + (ev.rtt < 80 ? 'good' : ev.rtt < 160 ? 'mid' : 'bad'); }
    }
    else if (ev.type === 'rematch-ask') { O.rematchAsked = true; const b = $('#rm-note'); if (b) b.textContent = 'Your opponent wants a rematch!'; }
    else if (ev.type === 'paired') onlineSet({ theirClub: ev.club, status: 'Connected. Swapping squads...' });
    else if (ev.type === 'team') { if (ev.club && !O.namedOpp) { O.namedOpp = 1; mmFound(O.quick ? D().clubName : (O.club || D().clubName), ev.club, ev.rating); } onlineSet({ theirClub: ev.club, theirRating: ev.rating, status: O.quick ? 'Opponent found. Starting...' : O.role === 'host' ? 'Ready. Pick the options and start.' : 'Squads swapped.' }); quickAutoStart(O); }
    else if (ev.type === 'error') { if (App.match && O.abort) O.abort(ev.text); else if (!quickRetry(O, 'Could not connect to that opponent. Searching again...')) onlineSet({ error: ev.text }); }
    else if (ev.type === 'bye') { if (App.match && O.abort) O.abort('The other player left the match.'); else if (!quickRetry(O, 'Your opponent left. Searching again...')) { toast('The other player left.', 'bad'); App.online = null; if (App.view === 'online') render(); } }
    else if (ev.type === 'start') {
      const cfg = ev.cfg; if (O.quick) { O.quick.played = true; clearTimeout(O.quick.timer); } O.me = cfg.me; O.delay = cfg.delay; closeModal(); O.rematchAsked = false;
      runMatch({ tag: 'Online · vs ' + (cfg.me === 0 ? cfg.away.name : cfg.home.name), home: cfg.home, away: cfg.away, humans: [0, 1], knockout: true, extraTime: cfg.gm === '11' || !cfg.gm, noSpeed: true, styles: cfg.styles, seed: cfg.seed, halfSeconds: cfg.half, pitch: cfg.duel ? DUEL_PITCH : cfg.gm === 'rush' ? RUSH_PITCH : (cfg.pitch || 'huge'), long: O.quick && O.quick.kind === 'champs' ? CH_HALF : undefined, rush: cfg.gm === 'rush', shootout: cfg.gm === 'pens' || cfg.gm === 'fk' ? cfg.gm : undefined, duel: !!cfg.duel, brain: cfg.brain, phys: cfg.phys,
        online: O, onEnd: res => onlineResult(res, cfg.home, cfg.away, cfg.me), onQuit: () => { App.online = null; render(); } });
    }
  }
  function onlineStartSession(role, code, transport, quick) {
    if (!Net) { toast('Online play is not available in this build.', 'bad'); return; }
    if (transport) code = 'DIRECT';
    else { code = Net.normCode(code); if (code.length < 4) { toast('Enter the game code.', 'bad'); return; }
      try { localStorage.setItem('rut_last_code', role === 'guest' ? code : ''); } catch (e) { /* ignore */ } }
    if (!duelMode() && !onlineSquadReady()) { toast('Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.', 'bad'); if (transport) transport.leave(); App.direct = null; render(); return; }
    const duel = duelMode(), sess = new Net.Session({ role, code, transport: transport || null, club: duel ? duelPlayer().name.slice(0, 20) : D().clubName, cards: duel ? duelSquad() : State.matchCards(), duel, tac: myTac(), onEvent: onlineEvent });
    App.online = { role, code, status: 'Connecting...', session: sess, error: null, theirClub: '', theirRating: 0, quick: quick || null };
    if (quick) quickWatch(App.online);
    render();
    sess.connect();
  }

  /* ---- Quick match: one tap, automatic pairing (Net.Quick), then the host starts the game by itself ---- */
  /* v234 (JODIO: new matchmaking animation): your crest and squad rating on the left, a spinning wheel of rival crests on the right,
     radar sweep and pulse rings behind, live search clock. When the opponent is found a full-screen VS slam shows both clubs. */
  const MM_NAMES = ['Real Rivals', 'United FC', 'Atletico Pixel', 'Inter 99', 'Dynamo Retro', 'Sporting Arcade', 'Olympique 8-Bit', 'Borussia Block', 'Celtic Cart', 'Ajax Bitmap'];
  const mmIni = n => String(n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  function mmSearchHTML(Q) {
    const me = D().clubName || 'You', r = quickRating(), t = Math.max(0, Math.floor((Date.now() - Q.t0) / 1000));
    return `<div class="mm"><div class="mm-bg"><i></i><i></i><i></i><b class="mm-sweep"></b></div>
      <div class="mm-side mm-me"><div class="mm-crest"><span>${esc(mmIni(me))}</span></div><div class="mm-name">${esc(me)}</div><div class="mm-ovr">OVR <b>${r}</b></div></div>
      <div class="mm-vs">VS<small id="mm-clock">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</small></div>
      <div class="mm-side mm-opp"><div class="mm-crest q"><div class="mm-roll">${MM_NAMES.concat(MM_NAMES.slice(0, 1)).map(n => `<span>${esc(mmIni(n))}</span>`).join('')}</div></div><div class="mm-name">Searching<span class="mm-dots"><i>.</i><i>.</i><i>.</i></span></div><div class="mm-ovr">OVR <b>??</b></div></div></div>`;
  }
  setInterval(() => { const c = document.getElementById('mm-clock'), Q = App.quick; if (c && Q) { const t = Math.floor((Date.now() - Q.t0) / 1000); c.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); } }, 500);
  function mmLinkHTML(O) {   // quick match: opponent picked, connecting and swapping squads
    const me = D().clubName || 'You', th = O.theirClub || '';
    return `<div class="mm"><div class="mm-bg"><i></i><i></i><i></i><b class="mm-sweep"></b></div>
      <div class="mm-side mm-me"><div class="mm-crest"><span>${esc(mmIni(me))}</span></div><div class="mm-name">${esc(me)}</div><div class="mm-ovr">OVR <b>${quickRating()}</b></div></div>
      <div class="mm-vs">VS<small>${th ? 'READY' : 'LINKING'}</small></div>
      <div class="mm-side mm-opp"><div class="mm-crest${th ? '' : ' q'}">${th ? `<span>${esc(mmIni(th))}</span>` : `<div class="mm-roll">${MM_NAMES.concat(MM_NAMES.slice(0, 1)).map(n => `<span>${esc(mmIni(n))}</span>`).join('')}</div>`}</div><div class="mm-name">${th ? esc(th) : 'Opponent found'}</div><div class="mm-ovr">OVR <b>${O.theirRating || '??'}</b></div></div></div>`;
  }
  function mmFound(mine, theirs, rating) {
    const ov = document.createElement('div'); ov.className = 'mm-found';
    ov.innerHTML = `<div class="mm-flash"></div><p>OPPONENT FOUND</p><div class="mm-pair"><div class="mm-side l"><div class="mm-crest"><span>${esc(mmIni(mine))}</span></div><div class="mm-name">${esc(mine)}</div></div><div class="mm-vs big">VS</div><div class="mm-side r"><div class="mm-crest"><span>${esc(mmIni(theirs))}</span></div><div class="mm-name">${esc(theirs)}</div>${rating ? `<div class="mm-ovr">OVR <b>${rating}</b></div>` : ''}</div></div>`;
    document.body.appendChild(ov); setTimeout(() => ov.classList.add('out'), 2300); setTimeout(() => ov.remove(), 2800);
  }
  function quickRating() { try { return duelMode() ? (duelPlayer().rating || 70) : Net.avgRating(State.matchCards()); } catch (e) { return 70; } }
  function agentChat(a, typing) {
    const all = D().agentChats || (D().agentChats = {}), log = all[a.id] || (all[a.id] = []);
    modal(`<div id="agent-chat-${a.id}"><h2>[AI AGENT] ${esc(a.displayName)} <span class="dim">@${esc(a.tag)}</span></h2><p class="dim" style="font-size:9px">Natural automated replies. This is an FC Agent, not a human account. Messages stay in this club save.</p><div style="max-height:260px;overflow:auto">${log.slice(-20).map(m => `<p class="${m.me ? 'gold' : 'good'}"><b>${m.me ? 'You' : esc(a.displayName)}:</b> ${esc(m.text)}</p>`).join('') || '<p class="dim">Say hello or ask for a match.</p>'}${typing ? `<p class="dim"><b>${esc(a.displayName)}:</b> typing…</p>` : ''}</div><div class="row mt"><input id="agent-msg" maxlength="240" placeholder="Type a message" style="flex:1" ${typing ? 'disabled' : ''}><button class="btn y" data-act="agent-send" data-agent="${a.id}" ${typing ? 'disabled' : ''}>Send</button><button class="btn" data-act="close">Close</button></div></div>`);
  }
  function agentMatch(a) {
    if (!a || App.match) return;
    if (!onlineSquadReady()) { autoBuildSquad(); if (!onlineSquadReady()) { toast('Your team needs 8 players (7 and a keeper).', 'bad'); return; } }
    if (App.quick) { clearTimeout(App.quick.bot); clearTimeout(App.quick.wide); try { App.quick.q && App.quick.q.close(); } catch (e) { /* closed */ } App.quick = null; }
    const p = RUT.Agents.progress(a), lo = Math.max(68, p.rating - 4), away = Engine.buildOpponent({ name: '[AI] ' + a.displayName, lo, hi: Math.min(96, p.rating + 2), pool: 'all', specials: p.level >= 35, floor: lo - 3 }, a.seed + p.matches);
    away.name = '[AI AGENT] ' + a.displayName;
    const home = { name: D().clubName, short: 'RFC', cards: State.matchCards() };
    const O = App.online = { role: 'host', theirClub: a.displayName, theirRating: p.rating, agent: a.id, quick: { agent: true, played: true } };
    runMatch({ tag: 'Online · [AI AGENT] ' + a.displayName, home, away, humans: [0], knockout: true, extraTime: true, noSpeed: true, pitch: 'huge', halfSeconds: 150, seed: a.seed + p.matches, styles: [myTac(), withShape(a.style)],
      onEnd: res => onlineResult(res, home, away, 0), onQuit: () => { if (App.online === O) App.online = null; render(); } });
  }
  // v431 (JODIO): what a Rivals match is, and its share of the full Rivals pay (the short ones pay less)
  const RIV_GM = { 11: ['7v7', 1], rush: ['Rush 5v5', 0.8], pens: ['Penalties', 0.6], fk: ['Free kicks', 0.6] }, rivGm = () => (RIV_GM[SET.rivMode] ? String(SET.rivMode) : '11'), rivK = g => (RIV_GM[g] || RIV_GM[11])[1];
  function quickSearch(skip, kind, gm) {
    gm = kind === 'rivals' ? (RIV_GM[gm] ? String(gm) : rivGm()) : '11';
    if (!Net || !Net.Quick) { toast('Online play is not available in this build.', 'bad'); return; }
    if (SET.net === 'offline') { if (kind) { toast('Offline mode: you face an AI rival.', 'good'); rivalsAI(kind, gm); } else toast('Offline mode is on. Switch to Online mode in Settings to play online.', 'bad'); return; }   // v198
    if (kind && duelMode()) { SET.onlineMode = 'club'; saveSet(); }               // Rivals and Champions are always Club XI
    if (!duelMode() && !onlineSquadReady()) { autoBuildSquad(); if (!onlineSquadReady()) { toast('Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.', 'bad'); return; } }
    if (App.quick && App.quick.q) App.quick.q.close();
    const duel = duelMode(), Q = App.quick = { status: 'Searching for an opponent...', online: 1, skip: skip || [], q: null, t0: Date.now(), kind: kind || null, gm };
    if (kind) Q.ai = setTimeout(() => { if (App.quick !== Q) return; clearTimeout(Q.wide); Q.q.close(); App.quick = null; toast('No player free right now: you face an AI rival.', 'good'); rivalsAI(kind, gm); }, RIV_WAIT * 1000);
    else Q.bot = setTimeout(() => { if (App.quick !== Q) return; const a = RUT.Agents.pick(Q.skip); toast('Matched with [AI AGENT] ' + a.displayName + '.', 'good'); agentMatch(a); }, 8000);
    // v229 (JODIO): look for someone close by first (same time-zone band, so likely the same country or wifi area: lower ping), then anyone after 12 s
    const near = 'z' + Math.round(-new Date().getTimezoneOffset() / 180);
    const mk = region => new Net.Quick({ mode: kind ? kind + (gm === '11' ? '' : '-' + gm) : duel ? 'duel' : 'club', region, club: duel ? duelPlayer().name : D().clubName, rating: quickRating(), skip: Q.skip,
      onStatus: (text, n) => { if (App.quick !== Q) return; Q.status = text; Q.online = n; const el = $('#qm-status'); if (el) { el.textContent = text; const c = $('#qm-count'); if (c) c.textContent = n + (n === 1 ? ' player' : ' players') + ' in the queue'; } else if (App.view === 'online' && !App.match) render(); },
      onMatch: m => { if (App.quick !== Q) return; clearTimeout(Q.ai); clearTimeout(Q.bot); clearTimeout(Q.wide); App.quick = null; onlineStartSession(m.role, m.code, null, { peer: m.peer, skip: Q.skip, t0: Date.now(), kind: Q.kind, gm: Q.gm }); },
      onFail: text => { if (App.quick !== Q) return; App.quick = null; toast(text, 'bad'); if (App.view === 'online' && !App.match) render(); } });
    Q.q = mk(kind ? '' : near); Q.status = kind ? 'Searching for a Rivals player...' : 'Searching for a player near you...';      // v431 (JODIO): Rivals players all wait in one queue, so two of them always find each other
    if (!kind) Q.wide = setTimeout(() => { if (App.quick !== Q) return; try { Q.q.close(); } catch (e) { /* gone */ } Q.q = mk(''); Q.status = 'Searching everywhere...'; Q.q.start(); }, 12000);
    render();
    Q.q.start();
  }
  function quickCancel() { if (App.quick) { clearTimeout(App.quick.ai); clearTimeout(App.quick.bot); clearTimeout(App.quick.wide); if (App.quick.q) App.quick.q.close(); } App.quick = null; render(); }
  /** If a quick match never comes together (the other player went away), go back to searching without them. */
  function quickRetry(O, why) {
    if (!O.quick || O.quick.played || App.online !== O || App.match) return false;
    const skip = (O.quick.skip || []).concat(O.quick.peer || []).slice(-8);
    if (O.session) O.session.close(true);
    App.online = null; toast(why || 'Opponent did not answer. Searching again...', 'bad'); quickSearch(skip, O.quick.kind, O.quick.gm); return true;
  }
  function quickWatch(O) {
    O.quick.timer = setTimeout(() => { if (App.online === O && !O.theirClub && !O.rematching) quickRetry(O); }, 20000);
  }
  /** Host, quick match: start as soon as both squads are in and the connection is measured. The guest's tactic travels in its hello. */
  const QUICK_HALF = 150;
  function quickAutoStart(O) {
    if (!O.quick || O.role !== 'host' || O.quick.starting) return; O.quick.starting = true;
    const t0 = performance.now(), go = () => {
      if (App.online !== O || !O.session || O.session.closed) return;
      if ((O.session.rttN || 0) < 4 && performance.now() - t0 < 2500) { setTimeout(go, 150); return; }       // a few pings first: the input delay is sized from them
      const gt = O.session.theirTac, opp = gt && validStyle(gt) ? gt : 'balanced';
      O.session.start({ duel: duelMode(), seed: 1 + Math.floor(Math.random() * 2e9), half: O.quick.kind ? 90 : QUICK_HALF, gm: O.quick.gm || '11', pitch: 'huge', brain: gfxPref() === 'ultra' ? 'ultra' : 'std', phys: physCfg(), styles: [myTac(), opp] });   // Quick match: 11v11 on the immense (colossal) pitch, 150 s halves, real time
      onlineSet({ status: 'Starting the match...' });
    };
    setTimeout(go, 400);
  }
  function frCopy(name, code) { const t = 'Hi ' + name + ', join my FC Retro 27 match! Open the game, go to Play > Online, tap Join a game and type the code ' + code + '. Club: ' + D().clubName; try { navigator.clipboard.writeText(t).then(() => toast('Invite message copied. Send it to ' + name, 'good'), () => toast(t)); } catch (e) { toast(t); } }
  const onLoss = win => { const t = chargeCoins(Math.round(win * LOSS_CUT), 'Online match lost'); updateHeader(); return t ? `<p class="bad">Defeat: -${fmt(t)} coins</p>` : ''; };
  const onGa = n => { const t = n > 0 ? chargeCoins(n * goalCut(INCOME * 60 * EARN), 'Goals conceded') : 0; updateHeader(); return t ? `<p class="bad">Goals conceded: -${fmt(t)} coins</p>` : ''; };
  function onlineResult(res, home, away, me) {
    const st2 = res.stats, ps9 = penScore(res), mine = ps9[me], theirs = ps9[1 - me], O = App.online;
    let rv = ''; if (O && O.quick && O.quick.kind) { const ch = O.quick.kind === 'champs'; let c = Math.round((ch ? Math.round(champPay(mine, theirs) * EARN) : rivCoins(mine, theirs) * rivK(O.quick.gm)) * State.weekendK()); if (mine > theirs) c = winFloor(c); State.addCoins(c, (ch ? 'Champions' : 'Rivals') + ' match'); rv = `<p class="gold">+${fmt(c)} coins</p>` + (ch ? champFees(mine, theirs) : (mine < theirs ? onLoss(winFloor(rivCoins(1, 0) * rivK(O.quick.gm) * State.weekendK())) : '') + onGa(theirs)) + rivRecord(O.quick.kind, mine, theirs); State.save(); }
    else if (O && O.quick && mine > theirs && winFloor(0)) { const c = winFloor(0); State.addCoins(c, 'Online win'); rv = `<p class="gold">+${fmt(c)} coins</p>`; State.save(); }
    else if (O && O.quick && mine < theirs && winFloor(0)) { rv = onLoss(winFloor(0)); State.save(); }
    if (O && O.quick && !O.quick.kind && theirs > 0) { rv += onGa(theirs); State.save(); }
    let frH = ''; if (O && O.theirClub && RUT.Friends && !(O.quick && O.quick.kind)) { const f = RUT.Friends.record(O.theirClub, mine, theirs); frH = f ? `<p class="gold" style="font-size:9px">Friend ${esc(f.name)}: W${f.w} D${f.d} L${f.l}</p>` : `<p><button class="btn sm c" id="fr-addopp" data-act="fr-addopp">Add ${esc(O.theirClub)} as a friend</button></p>`; }
    modal(`<h1>${mine > theirs ? 'YOU WIN!' : mine < theirs ? 'YOU LOSE' : 'DRAW'}</h1>${frH}
      <h2>${esc(home.name)} ${res.score[0]} - ${res.score[1]} ${esc(away.name)}</h2>
      ${[['Possession', st2.possession[0] + '%', st2.possession[1] + '%'], ['Shots', st2.shots[0], st2.shots[1]], ['On target', st2.onTarget[0], st2.onTarget[1]], ['Passes', st2.passes[0], st2.passes[1]], ['Tackles', st2.tackles[0], st2.tackles[1]]]
        .map(r => `<div class="row between"><span>${r[1]}</span><span class="dim">${r[0]}</span><span>${r[2]}</span></div>`).join('')}
      ${res.pens ? `<p class="gold">Penalties: ${res.pens.join(' - ')}</p>` : ''}${rv}<p class="gold" id="rm-note" style="font-size:9px">${O && O.rematchAsked ? 'Your opponent wants a rematch!' : ''}</p>
      <div class="row mt">${O && O.session && !O.session.closed ? '<button class="btn y" data-act="on-rematch" id="rm-btn">Rematch</button>' : ''}${O && O.quick ? '<button class="btn g" data-act="qm-again">New opponent</button>' : ''}<button class="btn" data-act="on-back">Back to Online</button></div>`);
  }

  /* ---- v172: Division Rivals and Champions (JODIO: "online, Rivals/Champs"). Online matches against real players found by Quick match;
     if nobody is free within RIV_WAIT seconds an AI rival of your division's level steps in. State lives in D().rivals, weeks start Monday (UTC). ---- */
  const RIV_WAIT = 60, RIV_NEED = 12, CH_GAMES = 15, CH_QUAL = 4;
  const rivDivName = i => (i >= 10 ? 'Elite' : 'Division ' + (10 - i));
  const rivWeekCoins = (div, w) => (w < 3 ? 0 : Math.round(INCOME * (10000 + div * 6000 + Math.min(w, 20) * 1500)));
  const CH_HALF = 150, champCoins = w => State.pay(w * 600000 + (w >= 13 ? 15000000 : w >= 11 ? 9000000 : w >= 7 ? 3000000 : 0));      // v434 (JODIO): longer Champions matches, rewards in millions
  // v262 (JODIO): a Rivals win pays 120K in Division 10 up to 230K in Division 5, then 240K in Division 4 up to 310K in Division 1 (Elite 310K); 45% less against an AI rival. Draws and defeats pay as before.
  const rivWin = div => INCOME * (div >= 10 ? 310000 : div <= 5 ? 120000 + div * 22000 : 240000 + (div - 6) * 70000 / 3);
  const rivCoins = (gf, ga, ai) => (gf > ga ? Math.round(rivWin(RV().div) * (ai ? 0.55 : 1)) : Math.round((gf === ga ? 600 : 300) * EARN * INCOME));
  /** v263: an AI style string gets the shape of its system ('2-2-2|tikitaka' -> '2-2-2|tikitaka@0'); */
  const withShape = st => { st = String(st || ''); if (st.indexOf('@') >= 0) return st; const k = (st.split('|')[1] || ''), f = Engine.SYS_FORM[k]; return f == null ? st : st + '@' + f; };
  const rivLearn = r => { try { T5().learnFrom(r.scout); } catch (e) { /* the rivals just do not remember this one */ } };   // v262: Rivals / Champions / Champions League sides remember how you play
  // v207 (JODIO): each Champions match pays and costs 40% more than any other mode: win 56K and goal 14K (Champions League 40K / 10K, both before the +30%), goal conceded 21K (Top 5 15K), defeat 14K (10K), quitting 28K (20K). A draw counts as a defeat.
  const CH_PAY = { get win() { return State.pay(3000000) / EARN; }, get goal() { return State.pay(300000) / EARN; }, get conceded() { return goalCut(State.pay(300000)); }, get loss() { return goalCut(State.pay(3000000)); }, quit: 28000 };
  const champPay = (gf, ga) => (gf > ga ? CH_PAY.win : 0) + gf * CH_PAY.goal;
  function champFees(gf, ga) {
    const t = chargeCoins(ga * CH_PAY.conceded, 'Champions: goals conceded') + (gf > ga ? 0 : chargeCoins(Math.round(winFloor(champPay(1, 0) * EARN * State.weekendK()) * LOSS_CUT), 'Champions: defeat'));
    updateHeader(); return t ? `<p class="bad">Champions: -${fmt(t)} coins (${ga} conceded${gf > ga ? '' : ', defeat'})</p>` : '';
  }
  function rivWeek() { const n = new Date(), t = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()), dow = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - dow * 864e5).toISOString().slice(0, 10); }
  function RV() {
    const st = D(); let r = st.rivals;
    if (!r || typeof r !== 'object') r = st.rivals = { div: 0, pts: 0, week: rivWeek(), w: 0, d: 0, l: 0, champQ: false, champs: null, pending: null };
    if (r.week !== rivWeek()) {                                    // a new week: bank last week's rewards for the Claim button, then reset
      const c = rivWeekCoins(r.div, r.ow == null ? r.w : r.ow) + (r.champs && !r.champs.paid ? champCoins(r.champs.w) : 0);
      if (c) r.pending = { coins: c + (r.pending ? r.pending.coins : 0) };
      r.week = rivWeek(); r.w = r.d = r.l = r.ow = 0; r.champQ = false; r.champs = null; State.save();
    }
    return r;
  }
  const rivChampsOpen = () => { const r = RV(); return r.champQ && r.champs && r.champs.g < CH_GAMES; };
  /** Records one Rivals or Champions result and returns the note for the full-time pop-up. */
  function rivRecord(kind, gf, ga, ai) {
    const r = RV(); if (r.ow == null) r.ow = r.w; if (kind !== 'champs' && gf > ga && !ai) r.ow++;      // v496: ow = wins against real players, the only ones the weekly coins count
    const win = gf > ga, draw = gf === ga; let out = '';
    if (kind === 'champs') {
      const c = r.champs; if (!c || c.g >= CH_GAMES) return '';
      c.g++; if (win) c.w++; else c.l++;                           // Champions: a draw counts as a loss
      out = `<p class="${win ? 'good' : 'bad'}">Champions: ${c.w} W - ${c.l} L (${c.g}/${CH_GAMES} played)</p>`;
      if (c.g >= CH_GAMES && !c.paid) { c.paid = true; const p = Math.round(champCoins(c.w) * State.weekendK()); State.addCoins(p, 'Champions finals: ' + c.w + ' wins'); out += `<p class="gold">Finals over with ${c.w} wins: +${fmt(p)} coins</p>`; }
    } else {
      const was = r.div;
      if (win) { r.w++; r.pts += 3; } else if (draw) { r.d++; r.pts += 1; } else { r.l++; r.pts = Math.max(0, r.pts - 1); }
      if (r.div < 10 && r.pts >= RIV_NEED) { r.div++; r.pts = 0; }
      out = `<p class="${win ? 'good' : draw ? 'gold' : 'bad'}">Rivals: ${win ? '+3' : draw ? '+1' : '-1'} rank points · ${rivDivName(r.div)} ${r.div >= 10 ? r.pts + ' pts' : r.pts + '/' + RIV_NEED}</p>`;
      if (r.div > was) out += `<p class="gold">PROMOTED to ${rivDivName(r.div)}!</p>`;
      if (r.w >= CH_QUAL && !r.champQ) { r.champQ = true; r.champs = { g: 0, w: 0, l: 0, paid: false }; out += '<p class="gold">You qualified for this week\'s Champions finals!</p>'; }
    }
    State.save(); return out;
  }
  /** What a shootout against the computer pays: the first three of a day, the same in the Penalties and Free kicks menus and in offline Rivals (they share the three). */
  function soPay(fk, goals, won) { return RUT.Pen[fk ? 'fkFinish' : 'finish'](Math.min(5, goals), won, soCoins(goals, won)); }
  /** v497 (JODIO: "shootouts give 50% of the money you make in the league"): five kicks scored count as three goals of a league match, so 5 out of 5 and a win = half of a 3-0 league win. */
  function soCoins(goals, won) { const L = rivOffline(); let c = Math.round(L.pay(Math.min(5, goals) * 0.6, won ? -1 : 99) * EARN * State.weekendK()); if (won && L.floor) c = winFloor(c); return Math.round(c * 0.5); }
  /** v496 (JODIO: "offline Rivals must give the same money as the league the player is in, only online gives more"): the payout of his own league. */
  function rivOffline() {
    let c = null; try { c = T5().cur(); } catch (e) { c = null; } if (c && !c.done) return { name: 'Top 5 Leagues', floor: true, pay: (a, b) => T5().payout(a, b) };
    const code = (D().league && D().league.code) || 'C3', T = LG().TIERS[code[0]]; return { name: 'League ' + code, floor: false, pay: (a, b) => (a > b ? T.win : 0) + a * T.goal };
  }
  function rivalsAI(kind, gm) {
    gm = kind === 'rivals' && RIV_GM[gm] ? String(gm) : '11';
    if (!onlineSquadReady()) { autoBuildSquad(); if (!onlineSquadReady()) { toast('Your team needs 8 players (7 and a keeper). Go to Squad → Auto-build.', 'bad'); return; } }
    // v261 (JODIO): Division 10 to 6 rivals field 81-96 players, Division 5 to 1, Elite and the Champions finals 90-96. Every rival has its own way of playing, and switches it mid-match to beat you.
    const r = RV(), top = kind === 'champs' || r.div >= 5, lo = top ? 90 : 81, seed = (Math.random() * 1e9) | 0;
    const RIVALS = [['Real Rivals', '2-2-2|tikitaka'], ['United FC', '1-3-2|wings'], ['Atletico Pixel', '3-1-2|lowblock'], ['Inter 99', '3-2-1|counter'], ['Dynamo Retro', '1-2-3|gegen'],
      ['Sporting Arcade', '2-3-1|positional'], ['Olympique 8-Bit', '2-1-3|highline'], ['Borussia Block', '2-2-2|total'], ['Lazio Lite', '1-3-2|falsenine'], ['Benfica Bytes', '3-1-2|gegen@11']].map(x => [x[0], withShape(x[1])]);
    const RV0 = RIVALS[seed % RIVALS.length];
    const away = Engine.buildOpponent({ name: RV0[0], lo, hi: 96, pool: 'all', specials: kind === 'champs', floor: lo - 4 }, seed); away.name = RV0[0];
    let prior = null; try { prior = T5().root().scout || null; } catch (e) { /* no memory yet */ }
    away.learn = { prior, every: 6 }; away.switchTac = true; if (kind === 'champs') { away.sharp = 1.5; away.smart = 2; }      // v434 (JODIO): the round-by-round strength is for the Champions League only
    const home = { name: D().clubName, short: 'RFC', cards: State.matchCards() };
    runMatch({ tag: kind === 'champs' ? 'Champions' : 'Rivals' + (gm === '11' ? '' : ' · ' + RIV_GM[gm][0]), home, away, humans: [0], knockout: true, extraTime: gm === '11', noSpeed: true, pitch: gm === 'rush' ? RUSH_PITCH : 'huge', rush: gm === 'rush', shootout: gm === 'pens' || gm === 'fk' ? gm : undefined, noIntro: gm !== '11', long: kind === 'champs' ? CH_HALF : undefined, halfSeconds: 90, styles: [myTac(), RV0[1]],
      onEnd: res => finishMatch(res, away, Object.assign({ mult: 1, q: { mode: kind }, lossFee: kind === 'champs' ? 0 : null, noGa: kind === 'champs', coins: x => champPay(x.score[0], x.won ? -1 : 99) }, kind === 'champs' ? {} : gm === 'pens' || gm === 'fk' ? { paid: soPay(gm === 'fk', (res.pens || [0, 0])[0], !!res.won), coins: () => 0, lossFee: 0, noGa: true } : (L => ({ coins: x => L.pay(...penScore(x)), noFloor: !L.floor }))(rivOffline()), {
        after: x => (rivLearn(x), '') + (kind === 'champs' ? champFees(x.won ? 1 : 0, x.score[1]) : '') + rivRecord(kind, x.won ? 1 : 0, x.won ? 0 : x.draw ? 0 : 1, true) })),
      onQuit: () => quitMatch(kind === 'champs' ? CH_PAY.quit : null) });
  }
  VIEWS.rivals = function () {
    const r = RV(), c = r.champs, elite = r.div >= 10, pct = elite ? 100 : Math.round(r.pts / RIV_NEED * 100);
    const bar = (p, col) => `<div style="height:10px;background:#222;border:2px solid #000;margin:6px 0"><div style="height:100%;width:${p}%;background:${col}"></div></div>`;
    const claim = r.pending ? `<div class="px" style="border-color:#f5c542"><h3 class="gold">Weekly rewards ready</h3><p>+${fmt(r.pending.coins)} coins from last week.</p><button class="btn y" data-act="riv-claim">Claim</button></div>` : '';
    const ch = !r.champQ ? `<p>Win <b>${CH_QUAL}</b> Rivals matches this week to qualify.</p>${bar(Math.min(100, r.w / CH_QUAL * 100), '#7aa7ff')}<p class="dim" style="font-size:8px">${Math.min(r.w, CH_QUAL)}/${CH_QUAL} wins</p>`
      : c.g < CH_GAMES ? `<p class="good">Qualified! ${c.w} W - ${c.l} L · ${c.g}/${CH_GAMES} played</p>${bar(c.g / CH_GAMES * 100, '#f5c542')}<p class="dim" style="font-size:8px">Draws count as losses (AI matches go to penalties). Reward now: ${fmt(champCoins(c.w))} coins.</p><button class="btn y" data-act="riv-play" data-k="champs">🏆 Play Champions</button>`
      : `<p class="gold">Finals done: ${c.w} wins, ${fmt(champCoins(c.w))} coins paid. Qualify again next week.</p>`;
    return `<h2>Division Rivals &amp; Champions</h2>${claim}<div class="grid cols-2">
      <div class="px"><h2>Division Rivals</h2><h3 class="gold">${rivDivName(r.div)}</h3>${bar(pct, '#4caf50')}
        <p class="dim" style="font-size:8px">${elite ? 'Top division: ' + r.pts + ' rank points' : r.pts + '/' + RIV_NEED + ' rank points to ' + rivDivName(r.div + 1)} · win +3, draw +1, loss -1</p>
        <p>This week: <b>${r.w}</b> W · ${r.d} D · ${r.l} L</p>
        <p class="dim" style="font-size:8px">Weekly reward (3+ online wins, you have ${r.ow == null ? r.w : r.ow}): ${fmt(rivWeekCoins(r.div, Math.max(3, r.ow == null ? r.w : r.ow)))} coins, paid when the week ends (Monday). Each match also pays coins.</p>
        <div class="row riv-gm" style="justify-content:center;gap:8px;margin:10px 0">${Object.keys(RIV_GM).map(g => `<button class="btn sm ${rivGm() === g ? 'y' : ''}" data-act="riv-gm" data-g="${g}">${RIV_GM[g][0]}</button>`).join('')}</div>
        <button class="btn y qm-btn" data-act="riv-play" data-k="rivals">⚡ PLAY RIVALS · ${RIV_GM[rivGm()][0].toUpperCase()}</button>
        <p class="dim" style="font-size:8px">You are paired with a real player who picked the same mode. Rank points are the same in every mode. <b>Online</b> pays the big Rivals money (Rush 80%, shootouts 60% of it). If nobody is free after ${RIV_WAIT} s, an AI rival plays you: that is <b>offline</b> and pays what you normally get, a match like one in ${rivOffline().name}, a shootout half of that.</p></div>
      <div class="px"><h2>Champions</h2>${ch}
        <p class="dim" style="font-size:8px;line-height:1.9">The richest and riskiest games: every win pays ${fmt(CH_PAY.win * EARN)}, every goal ${fmt(CH_PAY.goal * EARN)}; every goal conceded costs ${fmt(CH_PAY.conceded)}, a defeat or draw ${fmt(CH_PAY.loss)}, quitting ${fmt(CH_PAY.quit)}. Finals rewards by wins: 7+ = +1M bonus, 11+ = +3M, 13+ = +5M, plus 200K per win. Matches are longer (150 s a half).</p></div></div>`;
  };

  /* ------------------------------ CASUAL -------------------------------- */
  // Two people build any XI from every player in the game and play each other (or the CPU). No coins, no DNF.
  const CAS_POS = State.FORMS['331'].pos, CAS_XY = slotXYNow('331');      // v482: casual teams play 3-3-1
  const casualKey = () => 'retro_ut_99_casual8' + (RUT.Auth ? RUT.Auth.ns : '');
  const CTL_NAME = { p1: 'Player 1', p2: 'Player 2', cpu: 'CPU' };
  function casualState() {
    if (App.casual) return App.casual;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(casualKey()) || 'null'); } catch (e) { c = null; }
    if (!c || !Array.isArray(c.teams) || c.teams.length !== 2) c = { teams: [{ name: 'Home 7', ctl: 'p1', ids: [] }, { name: 'Away 7', ctl: 'p2', ids: [] }] };
    c.teams.forEach((t, i) => {
      t.name = String(t.name || (i ? 'Away 7' : 'Home 7')).slice(0, 18);
      t.ctl = CTL_NAME[t.ctl] ? t.ctl : 'cpu';
      t.style = validStyle(t.style) ? t.style : 'balanced';
      t.ids = (Array.isArray(t.ids) ? t.ids : []).slice(0, 8).map(id => (id && DB.get(id) ? id : null));
      while (t.ids.length < 8) t.ids.push(null);
    });
    return (App.casual = c);
  }
  function saveCasual() { try { localStorage.setItem(casualKey(), JSON.stringify(App.casual)); } catch (e) { /* storage blocked: keep it for this visit */ } }
  const casualPool = () => DB.players.concat(DB.reserves).slice().sort((a, b) => b.rating - a.rating);
  const castCards = t => t.ids.map(id => (id ? DB.get(id) : null));

  /** Best XI by position from a pool of cards (no duplicate names), optionally shuffled for a random team. */
  function casualAuto(pool, random) {
    const ids = new Array(8).fill(null), used = new Set();
    const list = random ? pool.slice().sort(() => Math.random() - 0.5) : pool;
    CAS_POS.forEach((pos, i) => { const c = list.find(x => !used.has(x.name) && x.altPositions.includes(pos)); if (c) { ids[i] = c.id; used.add(c.name); } });
    CAS_POS.forEach((pos, i) => { if (ids[i] || pos === 'GK') return; const c = list.find(x => !used.has(x.name) && x.position !== 'GK'); if (c) { ids[i] = c.id; used.add(c.name); } });
    return ids;
  }

  function casualPitchHTML(ti) {
    const t = casualState().teams[ti], cards = castCards(t), chem = SBC.chemistry(cards, CAS_POS);
    const RA = rowAttrs('331');
    return `<div class="pitch"><div class="box t"></div><div class="box b"></div>
      ${CAS_POS.map((pos, i) => `<div class="slot" ${RA[i]} style="left:${CAS_XY[i][0]}%;top:${CAS_XY[i][1]}%">
        ${cardHTML(cards[i], { mini: true, attrs: `data-act="cas-slot" data-team="${ti}" data-slot="${i}"`, chem: cards[i] ? chem.perPlayer[i] : null, offpos: cards[i] && !chem.onPos[i], emptyLabel: '+ ' + pos })}
        <div class="lbl">${pos}</div></div>`).join('')}
    </div>`;
  }

  VIEWS.casual = function () {
    const C = casualState();
    const panel = ti => {
      const t = C.teams[ti], cards = castCards(t), n = cards.filter(Boolean).length;
      const rating = n ? SBC.squadRating(cards.map(c => (c ? c.rating : 0))) : 0;
      return `<div class="px cas-team"><div class="row between"><input class="cas-name" data-team="${ti}" value="${esc(t.name)}" maxlength="18" aria-label="Team name">
          <span class="gold" style="font-size:16px">${rating || '--'}</span></div>
        <div class="row"><select class="cas-style" data-team="${ti}" aria-label="Style">${styleOptions(t.style || 'balanced', false)}</select></div>
        <div class="row">${['p1', 'p2', 'cpu'].map(k => `<button class="btn sm ${t.ctl === k ? (k === 'cpu' ? 'c' : 'y') : ''}" data-act="cas-ctl" data-team="${ti}" data-ctl="${k}">${CTL_NAME[k]}</button>`).join('')}</div>
        ${casualPitchHTML(ti)}
        <div class="row mt"><button class="btn sm g" data-act="cas-auto" data-team="${ti}">Best XI</button><button class="btn sm" data-act="cas-random" data-team="${ti}">Random</button><button class="btn sm" data-act="cas-club" data-team="${ti}">My club XI</button><button class="btn sm r" data-act="cas-clear" data-team="${ti}">Clear</button></div>
        <p class="dim" style="font-size:7px">${n}/8 picked · tap a slot to choose any player</p></div>`;
    };
    const hs = C.teams.map(t => t.ctl).filter(k => k !== 'cpu');
    const keys = hs.length === 2
      ? `<b>Player 1</b>: <span class="kbd">WASD</span> move · <span class="kbd">L-SHIFT</span> sprint · <span class="kbd">F</span> pass · <span class="kbd">G</span> shoot · <span class="kbd">H</span> through · <span class="kbd">T</span> lob (or gamepad 1)<br>
         <b>Player 2</b>: <span class="kbd">←↑↓→</span> move · <span class="kbd">R-SHIFT</span> sprint · <span class="kbd">J</span> pass · <span class="kbd">K</span> shoot · <span class="kbd">L</span> through · <span class="kbd">I</span> lob (or <span class="kbd">, . / ;</span>, numpad 0-4, gamepad 2)`
      : hs.length === 1 ? `<span class="kbd">←↑↓→</span>/<span class="kbd">WASD</span> move · <span class="kbd">SHIFT</span> sprint · <span class="kbd">Z</span> pass · <span class="kbd">X</span> shoot · <span class="kbd">C</span> through · <span class="kbd">V</span> lob (or a gamepad)` : 'CPU vs CPU: sit back and watch.';
    return `<div class="px mb"><h2>Casual Match</h2>
        <p class="dim" style="font-size:8px">Pick any players in the game for both teams. No coins, no DNF. Hold pass / shoot / through / lob to fill the power bar; the result depends on that player's stats.</p>
        <p style="font-size:8px;line-height:2.1">${keys}</p>
        <div class="row"><select id="cas-half">${[45, 90, 150, 240].map(v => `<option value="${v}" ${App.halfSeconds === v ? 'selected' : ''}>${v}s per half</option>`).join('')}</select>
          <button class="btn y" data-act="cas-start">▶ Kick off</button><button class="btn" data-act="cas-swap">Swap sides</button></div></div>
      <div class="grid cols-2">${panel(0)}${panel(1)}</div>`;
  };
  function bindCasual() {
    document.querySelectorAll('.cas-name').forEach(el => el.addEventListener('input', () => { casualState().teams[+el.dataset.team].name = el.value.slice(0, 18); saveCasual(); }));
    document.querySelectorAll('.cas-style').forEach(el => el.addEventListener('change', () => { casualState().teams[+el.dataset.team].style = el.value; saveCasual(); }));
    const h = $('#cas-half'); if (h) h.addEventListener('change', () => { App.halfSeconds = +h.value; });
  }

  /** Player picker for a casual slot: search by name, filter by position and club, best first. */
  function casualPicker(ti, slot) {
    const pos = CAS_POS[slot];
    const clubs = Object.keys(DB.CLUBS).sort();
    modal(`<h2>${esc(casualState().teams[ti].name)} · pick ${pos}</h2>
      <div class="row mb"><input id="cp-q" placeholder="Search name" style="flex:1;min-width:120px">
        <select id="cp-pos"><option value="${pos}">${pos} (can play)</option><option value="">Any position</option>${CAS_POS.filter((x, i, a) => a.indexOf(x) === i && x !== pos).map(x => `<option value="${x}">${x}</option>`).join('')}</select>
        <select id="cp-club"><option value="">Any club</option>${clubs.map(c => `<option>${esc(c)}</option>`).join('')}</select>
        <button class="btn sm r" data-act="cas-empty" data-team="${ti}" data-slot="${slot}">Empty slot</button></div>
      <div id="cp-list"></div>`, 'wide');
    const draw = () => {
      const q = $('#cp-q').value.trim().toLowerCase(), ps = $('#cp-pos').value, cl = $('#cp-club').value;
      const taken = new Set(castCards(casualState().teams[ti]).filter(Boolean).map(c => c.name));
      const rows = casualPool().filter(c => (!q || c.name.toLowerCase().includes(q)) && (!ps || c.altPositions.includes(ps)) && (!cl || c.club === cl)).slice(0, 80);
      $('#cp-list').innerHTML = `<table class="list"><tr><th>OVR</th><th>Name</th><th>Pos</th><th>Club</th><th>PAC</th><th>SHO</th><th>PAS</th><th></th></tr>
        ${rows.map(c => `<tr><td>${miniOvr(c)}</td><td>${esc(c.name)}</td><td class="${c.altPositions.includes(pos) ? 'good' : 'bad'}">${c.position}</td><td>${esc(c.club)}</td><td>${c.face.pac}</td><td>${c.face.sho}</td><td>${c.face.pas}</td>
        <td>${taken.has(c.name) ? '<span class="dim">in XI</span>' : `<button class="btn sm g" data-act="cas-pick" data-team="${ti}" data-slot="${slot}" data-card="${c.id}">Pick</button>`}</td></tr>`).join('')}</table>
        ${rows.length ? '' : '<p class="dim">No players match.</p>'}`;
    };
    $('#cp-q').addEventListener('input', draw); $('#cp-pos').addEventListener('change', draw); $('#cp-club').addEventListener('change', draw);
    draw(); $('#cp-q').focus();
  }

  function startCasual() {
    const C = casualState();
    let filled = 0;
    C.teams.forEach(t => {
      if (t.ids.every(Boolean)) return;
      const used = new Set(castCards(t).filter(Boolean).map(c => c.name)), pool = casualPool();
      t.ids = t.ids.map((id, i) => { if (id) return id; const c = pool.find(x => !used.has(x.name) && x.altPositions.includes(CAS_POS[i])) || pool.find(x => !used.has(x.name)); used.add(c.name); filled++; return c.id; });
    });
    if (filled) toast('Filled ' + filled + ' empty slot(s) with the best available players');
    saveCasual();
    const team = t => ({ name: t.name || 'XI', short: (t.name || 'XI').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'XI', cards: castCards(t) });
    const home = team(C.teams[0]), away = team(C.teams[1]);
    // human order: Player 1 first (left keyboard / pad 1), then Player 2
    const humans = ['p1', 'p2'].map(k => C.teams.findIndex(t => t.ctl === k)).filter(i => i >= 0);
    runMatch({ home, away, humans, knockout: false, styles: C.teams.map(t => (t.style || 'balanced') + (String(t.style || '').includes('@') ? '' : '@' + Engine.FORM_KEYS.indexOf('331'))), onEnd: res => casualResult(res, home, away), onQuit: () => render() });
  }
  function casualResult(res, home, away) {
    const st2 = res.stats, ps = penScore(res), w = ps[0] > ps[1] ? home.name : ps[1] > ps[0] ? away.name : null;
    modal(`${res.pens ? `<p class="gold">Penalties: ${res.pens.join(' - ')}</p>` : ''}<h1>${w ? esc(w).toUpperCase() + ' WIN!' : 'DRAW'}</h1>
      <h2>${esc(home.name)} ${res.score[0]} - ${res.score[1]} ${esc(away.name)}</h2>
      ${[['Possession', st2.possession[0] + '%', st2.possession[1] + '%'], ['Shots', st2.shots[0], st2.shots[1]], ['On target', st2.onTarget[0], st2.onTarget[1]], ['Passes', st2.passes[0], st2.passes[1]], ['Tackles', st2.tackles[0], st2.tackles[1]], ['Fouls', st2.fouls[0], st2.fouls[1]]]
        .map(r => `<div class="row between"><span>${r[1]}</span><span class="dim">${r[0]}</span><span>${r[2]}</span></div>`).join('')}
      <div class="mt">${res.events.slice(-12).map(e => `<div style="font-size:8px;margin:3px 0">${e.min}' ${esc(e.text)}</div>`).join('')}</div>
      <div class="row mt"><button class="btn y" data-act="cas-rematch">Rematch</button><button class="btn" data-act="nav-close" data-v="casual">Back to teams</button></div>`);
  }

  /** Coin fees (v90): abandoning a match costs 20,000, losing one costs 10,000 (never more than you have). */
  const goalCut = g => Math.round(g * LOSS_CUT * State.weekendK());      // v455 (JODIO): a goal against you costs 50% of what a goal you score pays
  const QUIT_FEE = 20000, LOSS_CUT = 0.5;      /* v484 (JODIO): half of it, was 75% */      // v437 (JODIO): a defeat costs 75% of what a 1-0 win in that match would have paid
  function chargeCoins(n, why) { const d = D(), t = Math.max(0, Math.min(n, d.coins)); if (t) State.addCoins(-t, why); return t; }
  function quitMatch(fee) {
    D().dnf++; if (D().rb) D().rb.w = 0; const t = chargeCoins(typeof fee === 'number' ? fee : QUIT_FEE, 'Match abandoned'); State.save(); updateHeader(); render();
    toast('DNF: match abandoned. No rewards, -' + fmt(t) + ' coins, and -100 coins on future matches.', 'bad');
  }

  /** v430: the score that goes in a table after a shootout: the winner gets one goal more, so a tie on the pitch counts as a win there. */
  const penScore = r => { const s = r.score.slice(); if (r.pens && s[0] === s[1]) s[r.pens[0] > r.pens[1] ? 0 : 1]++; return s; };
  /** v431 (JODIO): once the Top 5 Leagues are open, every win pays at least 100,000 coins, except in Leagues C, B and A. */
  const WIN_FLOOR = 300000, winFloor = c => { try { return T5().unlocked() ? Math.max(c, State.pay(WIN_FLOOR)) : c; } catch (e) { return c; } };
  function finishMatch(res, away, xo) {
    const st = D(), s = st.stats;
    // Coins = Skill Multiplier × (Completion + Goals − Conceded + Clean Sheet + Corner/Possession bonuses) − DNFs
    const mult = xo && xo.mult != null ? xo.mult : SKILL_MULT[App.difficulty] || 1, st2s = res.stats;
    const parts = { completion: 400, goals: res.score[0] * 60, conceded: -res.score[1] * 30, cleanSheet: res.score[1] === 0 ? 150 : 0,
      corners: (st2s.corners ? st2s.corners[0] : 0) * 15, possession: st2s.possession[0] > 50 ? 100 : 0, win: res.won ? 300 : res.draw ? 100 : 0 };
    const dnfPenalty = Math.min(st.dnf, 5) * 100;
    let coins = Math.max(0, Math.round(INCOME * mult * Object.values(parts).reduce((x, y) => x + y, 0) - dnfPenalty));
    if (xo && xo.coins) coins = xo.coins(res);                                                  // League: a fixed payout per win and per goal
    coins = Math.round(coins * EARN * State.weekendK());                                                          // v103: +30% on everything earned by playing
    if (res.won && res.human && !(xo && (xo.noFloor || xo.q && xo.q.mode === 'league'))) coins = winFloor(coins);
    if (xo && xo.paid != null) coins = xo.paid;      // v496: a shootout that is already paid
    if (st.dnf > 0) st.dnf--; // each completed match clears one DNF
    s.matches++; s.goalsFor += res.score[0]; s.goalsAgainst += res.score[1];
    if (res.won) s.wins++; else if (res.draw) s.draws++; else s.losses++;
    if (!(xo && xo.paid != null)) State.addCoins(coins, 'Match ' + res.score.join('-') + ' vs ' + away.name);
    try { if (RUT.Progress) { const hg = App.match && App.match.hdrGoals ? App.match.hdrGoals[0] : 0; for (let k = 0; k < hg; k++) RUT.Progress.onHeader(); const pr = RUT.Progress.onMatch(res); setTimeout(() => toast('+' + pr.gain + ' XP' + (pr.lv1 > pr.lv0 ? ' · LEVEL ' + pr.lv1 + '! +' + pr.pay.toLocaleString() + ' coins' : ''), 'good'), 1200); } } catch (e) { console.warn(e); }   // v344
    let winPay = 0; if (!res.won && !res.draw && !(xo && xo.lossFee != null)) { winPay = xo && xo.coins ? xo.coins(Object.assign({}, res, { score: [1, 0], pens: null, won: true, draw: false })) : Math.round(INCOME * mult * (parts.completion + 60 + 150 + parts.corners + parts.possession + 300)); winPay = Math.round(winPay * EARN * State.weekendK()); if (res.human && !(xo && (xo.noFloor || xo.q && xo.q.mode === 'league'))) winPay = winFloor(winPay); }
    const lossFee = !res.won && !res.draw ? chargeCoins(xo && xo.lossFee != null ? xo.lossFee : Math.round(winPay * LOSS_CUT), 'Match lost') : 0;
    let gaFee = 0; if (res.human && res.score[1] > 0 && !(xo && (xo.fees || xo.noGa))) {      // v455: every goal conceded
      const at = n => xo.coins(Object.assign({}, res, { score: [n, 0], pens: null, won: true, draw: false })), g = xo && xo.goal != null ? xo.goal : xo && xo.coins ? (at(2) - at(1)) * EARN : INCOME * mult * 60 * EARN;
      gaFee = chargeCoins(res.score[1] * goalCut(g > 0 ? g : INCOME * mult * 60 * EARN), 'Goals conceded'); }
    const evoNotes = Evo.onMatch({ won: res.won, goalsFor: res.score[0], goalsAgainst: res.score[1], players: res.players });
    if (Evo.fsDone && Evo.fsDone.length) { const q = Evo.fsDone.splice(0); setTimeout(() => q.forEach((d, i) => setTimeout(() => fsEvoFX(d), i * 7500)), 900); }   // v358: 3D evolve scene
    try { const qd = Object.assign({ mode: 'friendly', level: App.difficulty }, xo && xo.q); RUT.Quests.event('match', Object.assign(qd, { won: res.won, draw: res.draw, gf: res.score[0], ga: res.score[1] })); } catch (e) { /* quests are optional */ }
    evoNotes.forEach(n => toast(n, 'good'));
    const lgNote = xo && xo.after ? xo.after(res) : '';
    State.save(); render(); if (xo && xo.quiet) return { coins, lossFee, gaFee };      // v455: the next leg follows straight away
    const st2 = res.stats;
    modal(`<h1>${res.won ? 'VICTORY!' : res.draw ? 'DRAW' : 'DEFEAT'}</h1>
      <h2>${esc(st.clubName)} ${res.score[0]} - ${res.score[1]} ${esc(away.name)}</h2>
      <div class="grid cols-2"><div>
        ${[['Possession', st2.possession[0] + '%', st2.possession[1] + '%'], ['Fouls', st2.fouls[0], st2.fouls[1]], ['Corners', st2.corners[0], st2.corners[1]], ['Shots', st2.shots[0], st2.shots[1]], ['On target', st2.onTarget[0], st2.onTarget[1]], ['Passes', st2.passes[0], st2.passes[1]], ['Tackles', st2.tackles[0], st2.tackles[1]]]
          .map(r => `<div class="row between"><span>${r[1]}</span><span class="dim">${r[0]}</span><span>${r[2]}</span></div>`).join('')}
        ${res.pens ? `<p class="gold">Penalties: ${res.pens.join(' - ')}</p>` : ''}
        <div class="dim" style="font-size:7px">×${mult} skill · completion 400 · goals ${parts.goals} · conceded ${parts.conceded} · clean sheet ${parts.cleanSheet} · corners ${parts.corners} · possession ${parts.possession} · result ${parts.win}${dnfPenalty ? ' · DNF −' + dnfPenalty : ''}</div>
        ${(n => { App.rbNote = ''; return n; })(App.rbNote || '')}<p class="gold mt">+${fmt(coins)} coins</p>${lossFee ? `<p class="bad">Defeat: -${fmt(lossFee)} coins</p>` : ''}${gaFee ? `<p class="bad">Goals conceded: -${fmt(gaFee)} coins</p>` : ''}${xo && xo.fees && xo.fees() ? `<p class="bad">Goals conceded: -${fmt(xo.fees())} coins</p>` : ''}${lgNote}${evoNotes.map(n => `<p class="good">${esc(n)}</p>`).join('')}
      </div><div><h3>Match events</h3>${res.events.map(e => `<div style="font-size:8px;margin:3px 0">${e.min}' ${esc(e.text)}</div>`).join('')}</div></div>
      ${res.players ? '<h3 class="mt">Your XI: player stats</h3>' + psTable(res.players.filter(x => x.t === 0), false) : ''}
      <div class="row mt"><button class="btn y" data-act="close">Continue</button> <button class="btn" data-act="nav" data-v="pstats">All player stats</button></div>`);
  }

  /* ============ v124: PLAYER STATS (per player, XI) ============ */
  const PSK = ['shot', 'sot', 'goal', 'ast', 'key', 'pass', 'pc', 'tk', 'tkw', 'int', 'foul', 'save', 'post', 'skill'];
  function recordPlayerStats(res, away) {
    if (!res || !res.players) return;
    const st = D(); st.pstats = st.pstats || {};
    const mine = res.players.filter(x => x.t === 0);
    mine.forEach(x => { const a = st.pstats[x.n] || (st.pstats[x.n] = { n: x.n, gp: 0 }); a.pos = x.pos; a.ovr = x.ovr; a.gp++; PSK.forEach(k => { a[k] = (a[k] || 0) + (x[k] || 0); }); });
    st.lastPS = { score: res.score.slice(), opp: away && away.name || '', at: Date.now(), p: mine };
    State.save();
  }
  function psTable(rows, total) {
    const order = State.squadCards().map(c => c && c.name), at = r => { const i = order.indexOf(r.n); return i < 0 ? 99 : i; };
    rows = rows.slice().sort((a, b) => at(a) - at(b));
    const v = (r, k) => r[k] || 0, pct = r => v(r, 'pass') ? Math.round(100 * v(r, 'pc') / v(r, 'pass')) + '%' : '–';
    const cols = [['G', r => v(r, 'goal')], ['A', r => v(r, 'ast')], ['Shots', r => v(r, 'shot')], ['On tgt', r => v(r, 'sot')], ['Key pass', r => v(r, 'key')], ['Passes', r => v(r, 'pass')], ['Pass %', pct], ['Tackles', r => v(r, 'tk')], ['Won', r => v(r, 'tkw')], ['Intercept', r => v(r, 'int')], ['Fouls', r => v(r, 'foul')], ['Saves', r => v(r, 'save')], ['Dribbles', r => v(r, 'skill')]];
    return `<table class="list"><tr><th>Pos</th><th>Player</th><th>OVR</th>${total ? '<th>GP</th>' : ''}${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr>${rows.map(r => `<tr><td>${esc(r.pos || '')}</td><td>${esc(r.n)}</td><td>${r.ovr || ''}</td>${total ? '<td>' + v(r, 'gp') + '</td>' : ''}${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="16" class="dim">No matches yet.</td></tr>'}</table>`;
  }
  VIEWS.pstats = function () {
    const st = D(), tab = App.pstTab || 'last', all = Object.values(st.pstats || {}), cur = State.squadCards().filter(Boolean).map(c => c.name);
    const rows = tab === 'last' ? (st.lastPS ? st.lastPS.p : []) : all.filter(r => cur.includes(r.n));
    const sub = tab === 'last' ? (st.lastPS ? 'Last match: ' + esc(st.clubName) + ' ' + st.lastPS.score.join(' - ') + ' ' + esc(st.lastPS.opp) : 'Play a match with your XI to fill this page.') : 'Totals over every match your current XI played with the club (' + (st.stats.matches || 0) + ' matches in total).';
    return `<h2>Player Stats</h2><div class="row mb"><button class="btn ${tab === 'last' ? 'y' : ''}" data-act="pst-tab" data-t="last">Last match</button><button class="btn ${tab === 'all' ? 'y' : ''}" data-act="pst-tab" data-t="all">All matches</button>
      <button class="btn sm r" style="margin-left:auto" data-act="pst-reset">${App.pstArm ? 'Tap again to reset' : 'Reset stats'}</button></div><div class="px"><p class="dim" style="font-size:8px;margin:0 0 8px">${sub}</p>${psTable(rows, tab === 'all')}
      <p class="dim" style="font-size:7px;margin:8px 0 0">Counted in matches you play or watch with your own club (online and casual matches are not counted). Key pass = a pass your team-mate shoots from within 7 seconds. Assist = a key pass before a goal. Pass % = passes that reached a team-mate. Dribbles = skill moves.</p></div>`;
  };

  /* ------------------------------ MARKET -------------------------------- */
  VIEWS.market = function () {
    const tabs = [['search', 'Search'], ['tl', 'Transfer List'], ['wl', 'Watchlist']];
    const body = App.marketTab === 'tl' ? transferListHTML() : App.marketTab === 'wl' ? watchlistHTML() : searchHTML();
    return `<div class="row mb">${tabs.map(([k, l]) => `<button class="btn ${App.marketTab === k ? 'y' : ''}" data-act="mtab" data-t="${k}">${l}${k === 'tl' ? ' (' + D().transferList.length + ')' : k === 'wl' ? ' (' + D().watchlist.length + ')' : ''}</button>`).join('')}
      <span class="dim" style="margin-left:auto;font-size:8px">Market hour H${D().market.tick} · tax 5%</span></div>${(() => { const si = Market.sellInfo(); return `<div class="px mb"><div class="row between"><span>Players sold today: <b class="${si.left ? 'gold' : 'bad'}">${si.n}/${si.limit}</b> <span class="dim" style="font-size:8px">${si.left ? si.left + ' left' : 'limit reached'} · quick sells and listings count · resets at midnight</span></span>
      <button class="btn sm ${si.n ? 'y' : ''}" data-act="sell-reset" ${si.n && D().coins >= si.resetCost ? '' : 'disabled'}>Reset limit · ${fmt(si.resetCost)} coins</button></div></div>`; })()}${body}`;
  };

  function searchHTML() {
    const f = App.filters;
    const leagues = Object.values(DB.LEAGUES);
    const clubs = Object.keys(DB.CLUBS).filter(c => !f.league || DB.CLUBS[c][0] === f.league).sort();
    const pos = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'];
    const sel = (id, opts, val, any) => `<select id="${id}"><option value="">${any}</option>${opts.map(o => `<option value="${esc(o[0])}" ${val === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    return `<div class="grid mk-grid"><div class="px"><h2>Search</h2>
      <label>Name</label><input id="f-name" value="${esc(f.name || '')}" placeholder="e.g. Mbappé">
      <label>League</label>${sel('f-league', leagues.map(l => [l.code, l.name]), f.league, 'Any league')}
      <label>Club</label>${sel('f-club', clubs.map(c => [c, c]), f.club, 'Any club')}
      <label>Position</label>${sel('f-pos', pos.map(p => [p, p]), f.position, 'Any position')}
      <label>Rarity</label>${sel('f-rarity', [['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold']], f.rarity, 'Any rarity')}
      <label>Rating min / max</label><div class="row"><input id="f-minr" type="number" min="40" max="99" value="${esc(f.minRating || '')}" style="width:70px"><input id="f-maxr" type="number" min="40" max="99" value="${esc(f.maxRating || '')}" style="width:70px"></div>
      <label>Buy Now min / max</label><div class="row"><input id="f-minb" type="number" value="${esc(f.minBuyNow || '')}" style="width:100px"><input id="f-maxb" type="number" value="${esc(f.maxBuyNow || '')}" style="width:100px"></div>
      <div class="row mt"><button class="btn y" data-act="msearch">Search</button><button class="btn" data-act="mreset">Reset</button></div>
      <h3 class="mt">Tax calculator</h3>
      <input id="tax-in" type="number" placeholder="Sale price" style="width:140px"><div id="tax-out" class="dim" style="font-size:8px">EA takes 5% of every sale.</div>
      </div>
      <div class="px"><h2>Results</h2><div id="mresults">${resultsHTML()}</div></div></div>`;
  }

  function resultsHTML() {
    if (!App.results.length) return '<p class="dim">Set filters and hit Search.</p>';
    const rows = App.results.map(id => Market.getListing(id)).filter(Boolean);
    return `<table class="list"><tr><th>OVR</th><th>Player</th><th>Club / League</th><th>Bid</th><th>Buy Now</th><th>Price*</th><th>Time</th><th></th></tr>
      ${rows.map(l => {
        const c = DB.get(l.cardId), active = l.status === 'active';
        const mine = l.bidder === 'you';
        return `<tr><td>${miniOvr(c)}</td><td><a href="#" data-act="price" data-card="${c.id}">${esc(c.name)}</a><br><span class="dim">${c.position} · ${c.nation}</span></td>
          <td>${esc(c.club)}<br><span class="dim">${DB.LEAGUES[c.league].short}</span></td>
          <td>${l.currentBid ? fmt(l.currentBid) + (mine ? ' <span class="good">(you)</span>' : '') : '<span class="dim">' + fmt(l.startPrice) + '</span>'}</td>
          <td class="gold">${fmt(l.buyNow)}</td><td class="dim">${fmt(Market.currentPrice(c.id))}</td>
          <td>${active ? Market.timeLeftLabel(l) : '<span class="dim">' + l.status + '</span>'}</td>
          <td>${active ? `<button class="btn sm" data-act="mbid" data-l="${l.id}">Bid ${fmt(Market.nextBid(l.currentBid, l.startPrice))}</button><button class="btn sm y" data-act="mbuy" data-l="${l.id}">Buy</button>` : ''}</td></tr>`;
      }).join('')}</table><p class="dim" style="font-size:7px">*Price = live FUTBIN-style tracked price. Click a name for the price graph.</p>`;
  }

  function readFilters() {
    const v = id => ($(id) ? $(id).value.trim() : '');
    App.filters = { name: v('#f-name'), league: v('#f-league'), club: v('#f-club'), position: v('#f-pos'), rarity: v('#f-rarity'), minRating: v('#f-minr'), maxRating: v('#f-maxr'), minBuyNow: v('#f-minb'), maxBuyNow: v('#f-maxb') };
  }
  function bindMarketForm() {
    $('#f-league').addEventListener('change', () => { readFilters(); App.filters.club = ''; render(); });
    $('#tax-in').addEventListener('input', e => {
      const t = Market.tax(+e.target.value || 0);
      $('#tax-out').innerHTML = `Fee <span class="bad">−${fmt(t.fee)}</span> · You get <span class="good">${fmt(t.net)}</span>`;
    });
    ['#f-name', '#f-minr', '#f-maxr', '#f-minb', '#f-maxb'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') ACTIONS.msearch(); }));
  }

  function transferListHTML() {
    const rows = Market.myListings();
    return `<div class="px"><div class="row between"><h2>Transfer List</h2><button class="btn" data-act="mclear-sold">Clear sold</button></div>
      <p class="dim" style="font-size:8px">List items from your Club or Unassigned pile (click a card → List). AI buyers snipe fair Buy Now prices; overpriced cards expire.</p>
      ${rows.length ? `<table class="list"><tr><th>OVR</th><th>Player</th><th>Status</th><th>Start</th><th>Buy Now</th><th>Bid</th><th>Price*</th><th>Time</th><th></th></tr>
      ${rows.map(r => {
        const l = r.listing, c = l ? DB.get(l.cardId) : State.card(r.itemId);
        const status = r.sold ? `<span class="good">SOLD ${fmt(l.soldFor)}</span>` : !l ? '<span class="dim">Not listed</span>' : l.status === 'active' ? '<span class="gold">Active</span>' : '<span class="bad">Expired</span>';
        return `<tr><td>${miniOvr(c)}</td><td>${esc(c.name)}</td><td>${status}</td><td>${l ? fmt(l.startPrice) : '-'}</td><td>${l ? fmt(l.buyNow) : '-'}</td>
          <td>${l && l.currentBid ? fmt(l.currentBid) : '-'}</td><td class="dim">${fmt(Market.currentPrice(c.id))}</td><td>${l && l.status === 'active' ? Market.timeLeftLabel(l) : '-'}</td>
          <td>${r.sold ? '' : `${!l || l.status !== 'active' ? `<button class="btn sm y" data-act="player" data-item="${r.itemId}">Relist</button>` : ''}<button class="btn sm" data-act="munlist" data-item="${r.itemId}">To Club</button>`}</td></tr>`;
      }).join('')}</table>` : '<p class="dim">Nothing listed.</p>'}</div>`;
  }

  function watchlistHTML() {
    const rows = D().watchlist.map(id => Market.getListing(id)).filter(Boolean);
    return `<div class="px"><h2>Watchlist</h2>${rows.length ? `<table class="list"><tr><th>OVR</th><th>Player</th><th>Status</th><th>Bid</th><th>Buy Now</th><th>Time</th><th></th></tr>
      ${rows.map(l => { const c = DB.get(l.cardId), win = l.bidder === 'you';
        return `<tr><td>${miniOvr(c)}</td><td>${esc(c.name)}</td><td>${l.status !== 'active' ? l.status : win ? '<span class="good">Winning</span>' : l.bidder ? '<span class="bad">Outbid</span>' : 'Watching'}</td>
        <td>${l.currentBid ? fmt(l.currentBid) : fmt(l.startPrice)}</td><td>${fmt(l.buyNow)}</td><td>${l.status === 'active' ? Market.timeLeftLabel(l) : '-'}</td>
        <td>${l.status === 'active' ? `${win ? '' : `<button class="btn sm" data-act="mbid" data-l="${l.id}">Bid ${fmt(Market.nextBid(l.currentBid, l.startPrice))}</button>`}<button class="btn sm y" data-act="mbuy" data-l="${l.id}">Buy</button><button class="btn sm r" data-act="munwatch" data-l="${l.id}">✕</button>` : ''}</td></tr>`; }).join('')}
      </table>` : '<p class="dim">Bid on players to track them here. Won auctions go to Unassigned.</p>'}</div>`;
  }

  /** FUTBIN-style price graph, drawn chunky at low resolution. */
  function drawGraph(canvas, hist) {
    const W = 320, H = 120; canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#070a1f'; g.fillRect(0, 0, W, H);
    const min = Math.min(...hist), max = Math.max(...hist), pad = (max - min) * 0.1 || 1;
    const lo = min - pad, hi = max + pad;
    const X = i => Math.round(30 + i * (W - 36) / (hist.length - 1)), Y = v => Math.round(8 + (1 - (v - lo) / (hi - lo)) * (H - 22));
    g.fillStyle = '#1b2260';
    for (let i = 0; i <= 4; i++) g.fillRect(30, Math.round(8 + i * (H - 22) / 4), W - 36, 1);
    for (let d = 0; d < hist.length; d += 24) g.fillRect(X(d), 8, 1, H - 22);
    // area + stepped line
    g.fillStyle = 'rgba(255,225,74,0.12)';
    hist.forEach((v, i) => { if (i) g.fillRect(X(i - 1), Y(v), X(i) - X(i - 1), H - 14 - Y(v)); });
    g.fillStyle = '#ffe14a';
    hist.forEach((v, i) => { if (!i) return; const x0 = X(i - 1), x1 = X(i), y0 = Y(hist[i - 1]), y1 = Y(v); g.fillRect(x0, y0, x1 - x0 + 1, 2); g.fillRect(x1, Math.min(y0, y1), 2, Math.abs(y1 - y0) + 2); });
    g.font = '7px "Press Start 2P", monospace'; g.fillStyle = '#9aa3d9';
    const k = v => v >= 1000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + 'k' : String(v);
    g.fillText(k(max), 2, Y(max) + 3); g.fillText(k(min), 2, Y(min) + 3);
    g.fillText('-4d', 30, H - 3); g.fillText('now', W - 26, H - 3);
    const last = hist[hist.length - 1];
    g.fillStyle = '#3cf2ff'; g.fillRect(X(hist.length - 1) - 2, Y(last) - 2, 5, 5);
  }

  /* ------------------------- player / price modal ----------------------- */
  const swSet = (b, on) => { b.setAttribute('aria-checked', String(on)); b.querySelector('span').textContent = on ? 'ON' : 'OFF'; };
  function openPlayer(itemId, cardId) {
    const st = D();
    const it = itemId ? st.items[itemId] : null;
    const c = it ? State.card(it) : DB.get(cardId);
    if (!c) return;
    const where = !it ? 'market' : st.unassigned.includes(itemId) ? 'unassigned' : st.transferList.includes(itemId) ? 'tl' : 'club';
    const ps = Market.priceStats(it ? it.cardId : c.id);
    const groups = c.position === 'GK'
      ? { Goalkeeping: ['gkDiving', 'gkHandling', 'gkKicking', 'gkReflexes', 'gkPositioning'], Physical: ['acceleration', 'sprintSpeed', 'agility', 'reactions', 'strength'] }
      : { Pace: ['acceleration', 'sprintSpeed'], Shooting: ['positioning', 'finishing', 'shotPower', 'longShots', 'volleys', 'penalties'], Passing: ['vision', 'crossing', 'fkAccuracy', 'shortPassing', 'longPassing', 'curve'], Dribbling: ['agility', 'balance', 'reactions', 'ballControl', 'dribbling', 'composure'], Defending: ['interceptions', 'headingAccuracy', 'defAwareness', 'standingTackle', 'slidingTackle'], Physical: ['jumping', 'stamina', 'strength', 'aggression'] };
    const pretty = k => k.replace(/^gk/, '').replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()).trim();
    const tradeable = it && !it.untradeable && !State.isInSquad(itemId);
    const qs = State.quickSellValue(c, it);
    const dup = it && State.isDuplicate(itemId);
    const curr = ps ? ps.current : c.value;
    const activeListing = it && st.market.listings.find(l => l.itemId === itemId && l.seller === 'you' && l.status === 'active');
    const listForm = tradeable && !activeListing ? `<h3 class="mt">List on Transfer Market</h3>
      <div class="row"><div><label>Start price</label><input id="l-start" type="number" value="${DB.roundToIncrement(curr * 0.8)}" style="width:110px"></div>
      <div><label>Buy Now</label><input id="l-bin" type="number" value="${DB.roundToIncrement(curr)}" style="width:110px"></div>
      <div><label>Duration</label><select id="l-dur">${Object.keys(Market.DURATIONS).map(d => `<option value="${d}" ${d === '1h' ? 'selected' : ''}>${d}</option>`).join('')}</select></div></div>
      <div class="dim" style="font-size:7px">Price range ${fmt(Market.priceRange(DB.get(it.cardId)).min)} – ${fmt(Market.priceRange(DB.get(it.cardId)).max)} · max ${Market.MAX_ACTIVE_LISTINGS} active listings · 1 market hour = ${Market.TICK_MS / 1000}s</div>
      <div id="l-tax" class="dim" style="font-size:8px"></div>
      <button class="btn y" data-act="list-item" data-item="${itemId}">List item</button>` : '';
    modal(`<div class="grid" style="grid-template-columns: 150px 1fr; gap:20px">
      <div>${cardHTML(c, { chemStyle: it && it.chemStyle })}<div class="mt" style="font-size:8px">${DB.signatureFor(c) ? `<div class="pill ps">★ SIGNATURE: ${esc(DB.signatureFor(c).celebration)}</div>` : ''}
        <div>${esc(c.name)}</div><div class="dim">${esc(c.club)} · ${esc(DB.LEAGUES[c.league].name)}</div>
        <div class="dim">${c.nation} · ${c.altPositions.join('/')}</div>
        ${c.generated ? '<div class="dim">Reserve pool</div>' : ''}${c.promo ? `<div class="gold">${c.promo === 'potl' ? 'PLAYER OF THE LEAGUE' : TPR[c.promo] ? TPR[c.promo].legend ? TPR[c.promo].label : TPR[c.promo].league ? 'TEAM OF THE LEAGUE' : 'TEAM OF THE YEAR' : c.promo.toUpperCase()} promo</div>` : ''}${c.clInfo ? `<div class="dim" style="font-size:7px">CL form +${c.clInfo.pct}%${c.clInfo.avg ? ' · avg ' + c.clInfo.avg + ' in ' + c.clInfo.games + ' game' + (c.clInfo.games > 1 ? 's' : '') : ' · no games yet'}</div>` : ''}${c.evoLevel ? `<div class="good">Evolved ×${c.evoLevel}</div>` : ''}</div></div>
      <div>
        ${RUT.GT && RUT.GT.of(c).length ? `<h3>Gametraits</h3><div>${RUT.GT.of(c).map(g => { const t = RUT.GT.BY[g.k]; return `<div class="pill ps" style="background:${g.lv > 2 ? 'linear-gradient(90deg,#a3201a,#b87a10)' : '#a3201a'}"><img src="${RUT.GT.url(g.k, g.lv > 2 ? 3 : g.lv > 1)}" alt="" style="width:14px;height:14px;vertical-align:middle"> ${esc(t.name + (g.lv > 2 ? ' GOLD' : g.lv > 1 ? '+' : ''))} <span style="color:#fff;opacity:.7">— ${esc(g.lv > 2 ? RUT.GT.D3[g.k] : g.lv > 1 ? t.d2 : t.d)}</span></div>`; }).join('')}</div>` : ''}
        ${RUT.SM && RUT.SM.of(c) ? `<h3>Special Moments</h3><p class="dim" style="font-size:11px;margin:0 0 6px">Press Q or SPACE twice (phone: DRIBBLE twice, pad: R3 twice) and there is a 30% chance that he does one, with its name on the screen. The place and the situation decide which. After every try, also when it fails, you wait 3 seconds.</p>${it ? `<div class="mv-all"><span>They all start off. Switch on the ones you want in your matches.</span><button class="btn sm" data-act="sm-all" data-card="${c.id}" data-on="1">All on</button><button class="btn sm" data-act="sm-all" data-card="${c.id}">All off</button></div>` : ''}<div class="smo">${RUT.SM.of(c).map(m => `<div><b>${esc(m.n)}</b>${m.ps ? `<em>${esc(m.ps)}+</em>` : ''}${it ? swHTML(State.movesOn().sm[c.id + '|' + m.k], 'sm-tog', `data-card="${c.id}" data-k="${m.k}"`, m.n) : ''}${RUT.SM.info(m.k, c.name)}</div>`).join('')}</div>` : ''}
        ${RUT.Links && RUT.Links.of(c).length ? `<h3>Team Connections</h3>${RUT.Links.of(c).map(l => lkHTML(l, l.men.map(() => false), c.name, !!it)).join('')}` : ''}
        <h3>PlayStyles+</h3><div>${c.playStyles.map(p => { const g = /\+$/.test(p); const k = p.replace(/\+$/, '') + '+'; return `<div class="pill ps${g ? '' : ' silver'}">${esc(PS_ICON[p] || PS_ICON[k] || '')} ${esc(p)} <span style="color:#fff;opacity:.6">— ${esc(PS_DESC[k] || PS_DESC[p] || '')}</span></div>`; }).join('') || '<span class="dim">None</span>'}</div>
        ${(() => { if (!RUT.roleOf) return ''; const ri = roleInfo(c, itemId); return `<h3 class="mt">Role <span class="dim" style="font-size:7px">(${esc(ri.pos)} · ${esc(RUT.ROLE_GROUP_NAME[ri.group])}${ri.auto ? ' · auto, best fit' : ''})</span></h3><div class="pill ps">${esc(ri.role.name)} <span style="color:#fff;opacity:.6">— ${esc(ri.role.desc)}</span></div>${it && where === 'club' ? `<button class="btn sm mt" data-act="role-pick" data-item="${itemId}">Change role</button>` : ''}`; })()}
        
        <div class="stat-grid mt">${Object.entries(groups).map(([g, keys]) => `<div class="grp"><h3>${g}</h3>${keys.map(k => statBar(pretty(k), c.sub[k] || 0)).join('')}</div>`).join('')}</div>
        ${ps ? `<h3 class="mt">Price history (FUTBIN-style)</h3>
          <div class="row between" style="font-size:8px"><span>Now <span class="gold">${fmt(ps.current)}</span></span><span>24h <span class="${ps.change24 >= 0 ? 'good' : 'bad'}">${ps.change24 >= 0 ? '+' : ''}${ps.change24.toFixed(1)}%</span></span>
          <span>Min ${fmt(ps.min)}</span><span>Max ${fmt(ps.max)}</span><span>Avg ${fmt(ps.avg)}</span><span class="dim">Range ${fmt(ps.range.min)}–${fmt(ps.range.max)}</span></div>
          <canvas class="graph" id="pgraph"></canvas>` : ''}
        <div class="row mt">
          ${where === 'unassigned' && !dup ? `<button class="btn g" data-act="to-club" data-item="${itemId}">Send to Club</button>` : ''}
          ${dup && where === 'unassigned' ? `<span class="pill" style="background:#5a1020">DUPLICATE</span><button class="btn p" data-act="to-storage" data-item="${itemId}">SBC Storage</button>` : ''}
          ${it && where !== 'tl' && !State.isInSquad(itemId) ? `<button class="btn r" data-act="quick-sell" data-item="${itemId}">Quick sell +${fmt(qs)}</button><span class="dim" style="font-size:7px">Sold today ${Market.sellInfo().n}/${Market.sellInfo().limit}</span>` : ''}
          ${it ? tokenSellBtn(itemId, c, it) : ''}
          ${where === 'market' ? `<button class="btn y" data-act="search-card" data-card="${c.id}">Search market</button>` : ''}
          ${it && it.untradeable ? '<span class="dim" style="font-size:8px">Untradeable</span>' : ''}
          ${it && State.isInSquad(itemId) ? '<span class="dim" style="font-size:8px">In your starting XI</span>' : ''}
        </div>
        ${it && where !== 'market' ? `<h3 class="mt">Chemistry Style</h3><div class="row">${Object.entries(DB.CHEM_STYLES).filter(([k]) => (c.position === 'GK') === ['wall', 'cat'].includes(k)).map(([k, cs]) => `<button class="btn sm ${it.chemStyle === k ? 'y' : ''}" data-act="chem-style" data-item="${itemId}" data-style="${k}" title="${esc(Object.entries(cs.sub).map(([a, b]) => '+' + b + ' ' + a).join(', '))}">${esc(cs.icon + ' ' + cs.name)}</button>`).join('')}</div><p class="dim" style="font-size:7px">Full boost at 3 chem, partial at 1–2, none at 0.</p>` : ''}
        ${listForm}
      </div></div>`);
    if (ps) drawGraph($('#pgraph'), ps.history);
    const upd = () => { const b = +($('#l-bin') || {}).value || 0; if ($('#l-tax')) { const t = Market.tax(b); $('#l-tax').innerHTML = `If sold at Buy Now: fee <span class="bad">−${fmt(t.fee)}</span>, you receive <span class="good">${fmt(t.net)}</span>`; } };
    if ($('#l-bin')) { $('#l-bin').addEventListener('input', upd); upd(); }
  }

  /* ------------------------------- SBCs --------------------------------- */
  VIEWS.sbc = function () {
    const groups = {};
    SBC.SBCS.forEach(s => { (groups[s.group] = groups[s.group] || []).push(s); });
    const rewardText = r => r.type === 'pack' ? Packs.PACKS[r.packId].name : r.type === 'card' ? DB.get(r.baseId).name + (r.promo === 'nlpofm' ? ' NLPOFM' : r.promo === 'clpromo' ? ' CL promo' : '') : fmt(r.amount) + ' coins';
    const dl = SBC.daily();
    const head = `<div class="px mb"><div class="row between"><span>SBCs today: <b class="${dl.left ? 'gold' : 'bad'}">${dl.n}/${dl.limit}</b> <span class="dim" style="font-size:8px">${dl.left ? dl.left + ' left' : 'limit reached'} · resets at midnight</span></span>
      <button class="btn sm ${dl.n ? 'y' : ''}" data-act="sbc-reset" ${dl.n && D().coins >= dl.resetCost ? '' : 'disabled'}>Reset limit · ${fmt(dl.resetCost)} coins</button></div>
      <p class="dim" style="font-size:8px;margin:6px 0 0">Packs won from SBCs have weaker odds for high-rated players and are opened first. SBCs that reward a 91+ card cost coins to validate.</p></div>`;
    return head + Object.entries(groups).map(([g, list]) => `<h2>${esc(g)}</h2><div class="grid cols-3 mb">${list.map(s => {
      const done = D().sbcDone[s.id] || 0, avail = SBC.isAvailable(s);
      const rc = s.reward.type === 'card' ? (s.reward.promo === 'nlpofm' || s.reward.promo === 'clpromo' || s.reward.promo === 'lpotm' || s.reward.promo === 'lpotw' || s.reward.promo === 'pfty' ? DB.registerPromo(s.reward.baseId, s.reward.promo, s.reward.boost) : DB.get(s.reward.baseId)) : null;
      return `<div class="px"><div class="row between"><h3>${esc(s.name)}</h3>${done ? `<span class="good" style="font-size:8px">✓ ${s.repeatable || (avail && s.reward.type === 'pack') ? '×' + done : s.reward.type === 'pack' ? 'DONE · again after the daily refresh or a reset' : 'DONE'}</span>` : ''}</div>
        <p class="dim" style="font-size:8px">${esc(s.desc)}</p>
        <div class="row">${rc ? cardHTML(rc, { mini: true }) : `<div class="pack ${Packs.PACKS[s.reward.packId].tier}" style="width:70px;height:96px;margin:0;font-size:7px"><div class="stripe"></div>${esc(Packs.PACKS[s.reward.packId].name)}</div>`}
          <div style="flex:1;font-size:7px">${s.reqs.map(r => `<div>• ${esc(SBC.RULES[r.type]([], { rating: 0, chem: 0 }, r).label)}</div>`).join('')}</div></div>
        ${SBC.feeOf(s) ? `<div class="bad" style="font-size:8px;margin-top:4px">Validation fee: ${fmt(SBC.feeOf(s))} coins</div>` : ''}
        <div class="row between mt"><span class="gold" style="font-size:8px">Reward: ${esc(rewardText(s.reward))}</span>
        <button class="btn sm y" data-act="sbc-open" data-id="${s.id}" ${avail ? '' : 'disabled'}>${avail ? 'Build' : 'Done'}</button></div></div>`;
    }).join('')}</div>`).join('');
  };

  VIEWS['sbc-build'] = function () {
    const s = SBC.SBCS.find(x => x.id === App.sbc.id);
    const v = SBC.validate(s, App.sbc.slots);
    return `<div class="grid cols-2"><div class="px">${pitchHTML(App.sbc.slots, 'sbc-slot')}</div>
      <div class="px"><div class="row between"><h2>${esc(s.name)}</h2><button class="btn sm" data-act="nav" data-v="sbc">Back</button></div>
        <p class="dim" style="font-size:8px">${esc(s.desc)}</p>
        <div class="row between"><span class="dim">Rating</span><span class="gold" style="font-size:18px">${v.rating} <span class="dim" style="font-size:8px">(${v.exact.toFixed(2)})</span></span></div>
        <div class="row between"><span class="dim">Chemistry</span><span class="good" style="font-size:18px">${v.chem}/33</span></div>
        <h3 class="mt">Requirements</h3>
        <div class="req ${v.isValid ? 'ok' : 'no'}"><span>isValid: ${v.isValid}</span><span class="dim">${esc(v.error || 'ready to submit')}</span></div>
        ${v.results.map(r => `<div class="req ${r.pass ? 'ok' : 'no'}"><span>${r.pass ? '✓' : '✗'} ${esc(r.label)}</span><span class="dim">${esc(r.detail)}</span></div>`).join('')}
        <div class="row mt"><button class="btn c" data-act="sbc-auto">Auto-fill (best + cheapest)</button><button class="btn" data-act="sbc-clear">Clear</button>
          <button class="btn y" data-act="sbc-submit" ${v.ok ? '' : 'disabled'}>Submit${SBC.feeOf(s) ? ' (−' + fmt(SBC.feeOf(s)) + ')' : ''}</button></div>
        <p class="dim" style="font-size:8px">SBCs today: ${SBC.daily().n}/${SBC.DAILY_LIMIT}${SBC.feeOf(s) ? ' · this one costs ' + fmt(SBC.feeOf(s)) + ' coins to validate' : ''}.</p>
        <p class="dim" style="font-size:8px">Submitted players are consumed. Players in your starting XI are protected and can't be used.</p>
        <p class="dim" style="font-size:8px">Squad rating uses FC's weighted formula: players above the average add their excess again before dividing by 11.</p>
      </div></div>`;
  };

  /* ---------------------------- EVOLUTIONS ------------------------------ */
  /** The card as it will be once the evolution is complete (same rules as State.card: boosts, clamps, PlayStyle gates). */
  function evoProject(c, evo) {
    const b = evo.boosts, cl = RUT.DB.clamp, face = {}, subS = {};
    Object.keys(c.face).forEach(k => { face[k] = cl(c.face[k] + (b.face[k] || 0), 1, 99); });
    Object.keys(c.sub).forEach(k => { subS[k] = cl(c.sub[k] + (b.sub[k] || 0), 1, 99); });
    const rating = cl(c.rating + b.rating, 1, c.pot ? Math.max(c.pot, c.rating) : Math.max(94, c.rating));
    return Object.assign({}, c, { rating, face, sub: subS, rarity: 'evo', playStyles: (() => { if (c.promo === 'fstar') { const add = b.ps.filter(x => !c.playStyles.includes(x)).slice(0, 6); return RUT.DB.psGate(rating, subS, c.playStyles.concat(add), add, 3); } const e = RUT.DB.evoPs(c.playStyles, b.ps); return RUT.DB.psGate(rating, subS, c.playStyles.concat(e.ps), e.ps, e.cap); })() });
  }
  /** Before / after picture of what an evolution does to a player: both cards, every FACE stat as a bar with its gain, PlayStyles gained or refused. */
  function evoPreviewHTML(c, evo) {
    const a = evoProject(c, evo), keys = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
    const rows = keys.map(k => { const d = a.face[k] - c.face[k];
      return `<div class="evo-st"><span class="k">${k.toUpperCase()}</span><div class="evo-bar"><i class="b" style="width:${c.face[k]}%"></i>${d > 0 ? `<i class="g" style="left:${c.face[k]}%;width:${d}%"></i>` : ''}</div><span class="n">${c.face[k]}<em> → </em><b class="${d > 0 ? 'good' : ''}">${a.face[k]}</b>${d > 0 ? ` <small class="good">+${d}</small>` : ''}</span></div>`; }).join('');
    const gained = a.playStyles.filter(x => !c.playStyles.includes(x)), kept = a.playStyles.filter(x => c.playStyles.includes(x));
    const refused = evo.boosts.ps.filter(x => !a.playStyles.includes(x));
    const chips = kept.map(x => `<span class="ps-chip">${esc(x)}</span>`).concat(gained.map(x => `<span class="ps-chip new">+ ${esc(x)}</span>`), refused.map(x => `<span class="ps-chip no" title="Needs 88+ speed / acceleration, and gold cards hold 2 PlayStyles at most">✕ ${esc(x)}</span>`)).join('') || '<span class="dim" style="font-size:7px">No PlayStyles</span>';
    return `<div class="evo-prev"><div class="evo-cards">${cardHTML(c, { mini: true })}<div class="evo-arrow">➜<br><small class="good">+${a.rating - c.rating} OVR</small></div>${cardHTML(a, { mini: true })}</div>
      <div class="evo-stats">${rows}</div><div class="evo-ps">${chips}</div></div>`;
  }

  VIEWS.fsgal = function () {   // v353: every Future Star card to look at, with the potential
    const D0 = RUT.DB, list = (D0.FSTAR_IDS || []).map(id => D0.all.find(c => c.promo === 'fstar' && c.baseId === id)).filter(Boolean).sort((a, b) => b.rating - a.rating || b.pot - a.pot);
    const own = {}; D().club.concat(D().unassigned).forEach(id => { const c = State.card(id); if (c && c.promo === 'fstar') own[c.baseId] = (own[c.baseId] || 0) + 1; });
    return `<h2>Future Stars 2026</h2><p class="dim" style="font-size:11px">All ${list.length} Future Star cards. +1%, no PlayStyles, and each one can grow to its potential with Future Star Evolutions. Get them from the Future Star Packs and the Store, SBCs, the market and the Promo Shop. Tap a card for its price.</p>
      <p><button class="btn y" data-act="nav" data-v="store">Open the Store</button> <button class="btn" data-act="nav" data-v="fsevo">Future Star Evolutions</button></p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px">${list.map(c => `<div style="text-align:center">${cardHTML(c, { mini: true, attrs: `data-act="price" data-card="${c.id}"` })}<div style="font-size:10px;line-height:1.7;margin-top:4px"><b>${esc(c.name)}</b><br><span class="dim">${c.position} &middot; ${esc(c.club)}</span><br><span class="gold">${c.rating} &rarr; ${c.pot} potential</span>${own[c.baseId] ? '<br><span class="good">You own ' + own[c.baseId] + '</span>' : ''}</div></div>`).join('')}</div>`;
  };

  /* v369 (JODIO: "a place where players can modify their kits and their stadium, like FC27"): Club > Kit & Stadium */
  const KIT_PRESETS = [['#c8102e', '#ffffff'], ['#1d428a', '#ffffff'], ['#ffffff', '#111111'], ['#111111', '#f4c542'], ['#00a651', '#ffffff'], ['#6a1f80', '#ffffff'], ['#f58220', '#111111'], ['#6cace4', '#ffffff'], ['#a50044', '#004d98'], ['#ffe667', '#005187'], ['#1b1b3a', '#ff6ad5'], ['#0a8a6a', '#f4e04a']];
  const clubOfCards = cs => { const n = {}; (cs || []).forEach(c => { if (c) n[c.club] = (n[c.club] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; };
  function kitsOf() {
    const d = D(); if (!d.kits) { const auto = DB.kitFor(clubOfCards(State.squadCards())); d.kits = { custom: false, home: auto.slice(), away: ['#ffffff', '#111111'], stadium: { name: '', led: '#f4c542', fans: 'mixed' } }; }
    return d.kits;
  }
  const hexRGB = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0x888888; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hexDist = (a, b) => { const x = hexRGB(a), y = hexRGB(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  /** Your own matches: your kit, your stadium; the away kit is worn when the opponent's colours clash with your home kit. */
  function applyClubKit(o) {
    const K = kitsOf(); o.stadium = K.stadium && (K.stadium.name || K.stadium.fans === 'home' || K.stadium.led !== '#f4c542') ? Object.assign({}, K.stadium) : null;
    if (!K.custom) return;
    const opp = o.away && (o.away.kit || DB.kitFor(clubOfCards(o.away.cards)));
    o.home.kit = (opp && hexDist(K.home[0], opp[0]) < 110) ? K.away.slice() : K.home.slice();
  }
  function shirtSVG(k, num) {
    const a = k[0], b = k[1];
    return `<svg viewBox="0 0 120 150" class="kit-svg"><path d="M34 10 L52 4 Q60 14 68 4 L86 10 L112 36 L98 56 L86 46 L86 108 L34 108 L34 46 L22 56 L8 36 Z" fill="${a}" stroke="rgba(0,0,0,.45)" stroke-width="2"/><path d="M52 4 Q60 16 68 4" fill="none" stroke="${b}" stroke-width="4"/><path d="M8 36 L22 56 L34 46 L30 24 Z M112 36 L98 56 L86 46 L90 24 Z" fill="${b}" opacity=".9"/><text x="60" y="68" text-anchor="middle" font-family="Barlow Condensed,Arial" font-weight="800" font-size="30" fill="${b}">${num}</text><rect x="38" y="108" width="44" height="22" rx="3" fill="${b}" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/><rect x="40" y="130" width="14" height="16" fill="${a}"/><rect x="66" y="130" width="14" height="16" fill="${a}"/></svg>`;
  }
  function kitsPreview() {
    const K = kitsOf(), S = K.stadium, nm = (S.name || (D().clubName + ' Arena')).toUpperCase(), fan = S.fans === 'home' ? [K.home[0], K.home[1], '#ffffff'] : ['#c8102e', '#1d428a', '#f4c542', '#ffffff', '#2e7d32', '#6cace4'];
    const crowd = Array.from({ length: 90 }, (_, i) => `<i style="background:${fan[(i * 7 + (i >> 3)) % fan.length]}"></i>`).join('');
    return `<div class="kit-row"><div><h4>Home</h4>${shirtSVG(K.home, 10)}</div><div><h4>Away</h4>${shirtSVG(K.away, 10)}</div>
      <div class="kit-std"><h4>Stadium</h4><div class="std-crowd">${crowd}</div><div class="std-led" style="color:${S.led}">${esc(nm.slice(0, 22))} &nbsp; ${esc(D().clubName.toUpperCase().slice(0, 14))} &nbsp; ${esc(nm.slice(0, 22))}</div><div class="std-pitch"></div></div></div>`;
  }
  VIEWS.kits = function () {
    const K = kitsOf(), S = K.stadium, ci = (id, v, lab) => `<label class="kit-c">${lab}<input type="color" id="${id}" value="${v}"></label>`;
    return `<h2>Kit &amp; Stadium</h2><div class="px"><p class="dim" style="font-size:11px">Design your home and away kit and your stadium. Your kit is used in every match you play; the away kit comes out when the other team's colours are too close to yours. Your stadium name shows on the LED boards and the pre-match intro, and the fans can wear your colours.</p>
      <div id="kit-prev">${kitsPreview()}</div>
      <div class="kit-ctl"><div><h3>Home kit</h3>${ci('kit-h0', K.home[0], 'Shirt')}${ci('kit-h1', K.home[1], 'Trim and shorts')}</div><div><h3>Away kit</h3>${ci('kit-a0', K.away[0], 'Shirt')}${ci('kit-a1', K.away[1], 'Trim and shorts')}</div>
      <div><h3>Stadium</h3><label class="kit-c">Name<input type="text" id="kit-sn" maxlength="18" placeholder="${esc(D().clubName)} Arena" value="${esc(S.name)}" style="width:160px"></label>${ci('kit-sl', S.led, 'LED colour')}<label class="kit-c">Fans<select id="kit-sf"><option value="mixed" ${S.fans !== 'home' ? 'selected' : ''}>Mixed colours</option><option value="home" ${S.fans === 'home' ? 'selected' : ''}>My club colours</option></select></label></div></div>
      <h3 class="mt">Presets</h3><div class="row" style="gap:8px;flex-wrap:wrap">${KIT_PRESETS.map((p, i) => `<button class="kit-pre" data-act="kit-preset" data-i="${i}" style="background:linear-gradient(135deg,${p[0]} 0 55%,${p[1]} 55%)" title="Use as home kit"></button>`).join('')}</div>
      <div class="row mt"><button class="btn" data-act="kit-reset">Back to club default</button></div></div>`;
  };
  function bindKits() {
    const K = kitsOf(), upd = () => { K.custom = true; State.save(); const p = $('#kit-prev'); if (p) p.innerHTML = kitsPreview(); };
    [['#kit-h0', () => K.home, 0], ['#kit-h1', () => K.home, 1], ['#kit-a0', () => K.away, 0], ['#kit-a1', () => K.away, 1]].forEach(([id, arr, i]) => { const e = $(id); if (e) e.addEventListener('input', () => { arr()[i] = e.value; upd(); }); });
    const sl = $('#kit-sl'); if (sl) sl.addEventListener('input', () => { K.stadium.led = sl.value; upd(); });
    const sn = $('#kit-sn'); if (sn) sn.addEventListener('input', () => { K.stadium.name = sn.value.replace(/[^\w .'&-]/g, '').slice(0, 18); upd(); });
    const sf = $('#kit-sf'); if (sf) sf.addEventListener('change', () => { K.stadium.fans = sf.value; upd(); });
  }
  VIEWS.fsevo = function () {   // v351: the 30 Future Star evolutions
    const st = D(), mine = st.club.concat(st.unassigned).map(id => State.card(id)).filter(c => c && c.promo === 'fstar');
    const groups = [['st', 'Striker'], ['wg', 'Winger'], ['am', 'Playmaker'], ['cm', 'Midfielder'], ['fb', 'Full-back'], ['cb', 'Defender']];
    const body = groups.map(([k, nm]) => `<div class="px mt"><h3>${nm}</h3><div class="grid cols-3">${Evo.EVOS.filter(e => e.group === k).map(e => { const b = e.boosts; return `<div class="px"><h3>${esc(e.name)}</h3><div style="font-size:8px">Cost: <span class="${e.cost ? 'gold' : 'good'}">${e.cost ? fmt(e.cost) + ' coins' : 'Free'}</span></div><div style="font-size:8px">${e.objectives.map(o => '&bull; ' + esc(o.label)).join('<br>')}</div><div style="font-size:8px" class="mt good">+${b.rating} OVR (max his potential) &middot; ${Object.entries(b.face).map(([x, v]) => '+' + v + ' ' + x.toUpperCase()).join(' ')}${b.ps.length ? ' &middot; ' + b.ps.join(', ') : ''}</div><button class="btn sm y mt" data-act="evo-pick" data-id="${e.id}">Choose player</button></div>`; }).join('')}</div></div>`).join('');
    const sp = k => `<div class="grid cols-3">${Evo.EVOS.filter(e => e.kind === k).map(e => `<div class="px"><h3>${esc(e.name)}</h3><div style="font-size:8px">Cost: <span class="gold">${fmt(e.cost)} coins</span></div><div style="font-size:8px">${e.objectives.map(o => '&bull; ' + esc(o.label)).join('<br>')}</div><div style="font-size:8px;opacity:.7">${esc(e.eligText)}</div><button class="btn sm y mt" data-act="evo-pick" data-id="${e.id}">Choose player</button></div>`).join('')}</div>`;
    const special = `<div class="px mt"><h3>PlayStyle+ evolutions (up to 3 per player)</h3>${sp('ps')}</div><div class="px mt"><h3>Gametrait+ evolutions (up to 2 per player)</h3>${sp('gt')}</div>`;
    return `<h2>Future Star Evolutions</h2><div class="px"><p class="dim" style="font-size:11px">Only for Future Star cards. Five steps for each position, each step needs the one before. A card can never go past its potential (a 91 Yamal with potential 95 stops at 95). The five steps must be done in order (1 to 5). They give OVR, stats, 2 normal PlayStyles (steps 2 and 4) and 2 normal Gametraits (steps 3 and 5). Every PlayStyle+ and Gametrait+ is a special evolution at the bottom: up to 3 of each per player, any Future Star, nothing else needed.</p>${mine.length ? '<div class="row" style="gap:10px;flex-wrap:wrap">' + mine.map(c => `<div style="text-align:center">${cardHTML(c, { mini: true })}<div class="dim" style="font-size:9px">${c.rating} / ${c.pot} pot</div></div>`).join('') + '</div>' : '<p class="gold">You have no Future Star cards yet. Get them from packs (Future Star Pack in the Store), SBCs, the market or the Promo Shop.</p>'}</div>${body}${special}`;
  };
  VIEWS.fsprog = function () {   // v361 (JODIO): where every Future Star's evolution progress is seen
    const st = D(), seen = {}, items = st.club.concat(st.unassigned).filter(id => st.items[id] && !seen[id] && (seen[id] = 1)).map(id => ({ id, c: State.card(id) })).filter(x => x.c && x.c.promo === 'fstar').sort((a, b) => (b.c.fsTier || 0) - (a.c.fsTier || 0) || b.c.rating - a.c.rating);
    const rows = items.map(({ id, c }) => {
      const act = st.evos.active[id], evo = act && Evo.EVOS.find(e => e.id === act.evoId), tier = c.fsTier || 0, pot = c.pot || c.rating;
      const pips = [1, 2, 3, 4, 5].map(n => `<i style="display:inline-block;width:26px;height:10px;margin-right:3px;border-radius:3px;background:${n <= tier ? 'linear-gradient(90deg,#ff6ad5,#b04cff)' : '#2a1a3a'};box-shadow:${n <= tier ? '0 0 6px #ff6ad5' : 'none'}"></i>`).join('');
      const bars = evo ? evo.objectives.map(o => { const q = Math.floor(Math.min(o.target, (act.progress && act.progress[o.key]) || 0) * 10) / 10; return `<div class="stat-line"><span>${esc(o.label)}</span><span>${q}/${o.target}</span></div><div class="bar"><i style="width:${q / o.target * 100}%;background:#ff6ad5"></i></div>`; }).join('') + (State.isInSquad(id) ? '<p class="good" style="font-size:9px">In XI: progressing</p>' : '<p class="bad" style="font-size:9px">Not in your XI: add to the squad to progress</p>') : (tier >= 5 || c.rating >= pot ? '<p class="good" style="font-size:10px">Fully grown</p>' : `<p class="dim" style="font-size:10px">No evolution running. Next: step ${tier + 1}.</p><button class="btn sm y" data-act="nav" data-v="fsevo">Start step ${tier + 1}</button>`);
      return `<div class="px"><div class="row" style="gap:12px;align-items:flex-start">${cardHTML(c, { mini: true, attrs: `data-act="player" data-item="${id}"` })}<div style="flex:1;min-width:0"><h3>${esc(c.name)} <span class="dim" style="font-size:10px">${c.position}</span></h3><div style="margin:6px 0">${pips} <span class="dim" style="font-size:10px">step ${tier} of 5</span></div><div style="font-size:11px">Rating <b>${c.rating}</b> of potential <b class="gold">${pot}</b> (needs at least 3 evolutions)</div><div class="bar" style="margin:6px 0"><i style="width:${Math.min(100, c.rating / pot * 100)}%;background:#ff6ad5"></i></div>${evo ? `<h3 style="margin-top:8px">${esc(evo.name)}</h3>` : ''}${bars}</div></div></div>`;
    }).join('');
    return `<h2>Future Star Progress</h2><div class="px"><p class="dim" style="font-size:11px">Every Future Star you own, how far each one has evolved, and what the running evolution still needs. Each completed step gives the card a new design.</p><div class="row"><button class="btn y" data-act="nav" data-v="fsevo">Future Star Evolutions</button> <button class="btn" data-act="nav" data-v="fsgal">All Future Stars</button></div></div>${rows || '<div class="px mt"><p class="dim">You have no Future Star cards yet. Open a Future Star pack, or buy one on the market.</p></div>'}`;
  };
  VIEWS.evo = function () {
    const st = D();
    const active = Object.entries(st.evos.active);
    return `<div class="px"><h2>Active Evolutions (${active.length}/${Evo.MAX_ACTIVE_EVOS})</h2>
      ${active.length ? `<div class="grid cols-3">${active.map(([itemId, a]) => {
        const evo = Evo.EVOS.find(e => e.id === a.evoId);
        return `<div class="row">${cardHTML(State.card(itemId), { mini: true, attrs: `data-act="player" data-item="${itemId}"` })}<div style="flex:1">
          <h3>${esc(evo.name)}</h3>${evo.objectives.map(o => { const p = Math.floor(Math.min(o.target, a.progress[o.key] || 0) * 10) / 10; return `<div class="stat-line"><span>${esc(o.label)}</span><span>${p}/${o.target}</span></div><div class="bar"><i style="width:${p / o.target * 100}%;background:#4cff7a"></i></div>`; }).join('')}
          ${State.isInSquad(itemId) ? '<p class="good" style="font-size:7px">In XI — progressing</p>' : '<p class="bad" style="font-size:7px">Not in XI — add to squad to progress</p>'}${evoPreviewHTML(State.card(itemId), evo)}</div></div>`;
      }).join('')}</div>` : '<p class="dim">No active Evolutions.</p>'}</div>
      <h2 class="mt">Available</h2><p><button class="btn y" data-act="nav" data-v="fsevo">Future Star Evolutions (30)</button></p><div class="grid cols-3">${Evo.EVOS.filter(e => !e.fs && !e.fsx).map(e => {
        const b = e.boosts;
        return `<div class="px"><h3>${esc(e.name)}</h3><p class="dim" style="font-size:8px">${esc(e.desc)}</p>
          <div style="font-size:8px">Cost: <span class="${e.cost ? 'gold' : 'good'}">${e.cost ? fmt(e.cost) + ' coins' : 'Free'}</span></div>
          <div style="font-size:8px">Eligibility: <span class="gold">${esc(e.eligText)}</span></div>
          <div style="font-size:8px" class="mt">${e.objectives.map(o => '• ' + esc(o.label)).join('<br>')}</div>
          <div style="font-size:8px" class="mt good">Upgrades: +${b.rating} OVR · ${Object.entries(b.face).map(([k, v]) => '+' + v + ' ' + k.toUpperCase()).join(' · ')}${b.ps.length ? ' · ' + b.ps.join(', ') : ''}</div>
          <button class="btn sm y mt" data-act="evo-pick" data-id="${e.id}">Choose player</button></div>`;
      }).join('')}</div>`;
  };

  function evoPicker(evoId) {
    const evo = Evo.EVOS.find(e => e.id === evoId), st = D();
    const rows = st.club.map(id => ({ id, c: State.card(id) })).filter(x => x.c && evo.eligible(x.c) && !st.evos.active[x.id] && !(st.items[x.id].evo && st.items[x.id].evo.applied.includes(evoId)));
    modal(`<h2>${esc(evo.name)} — eligible players</h2><p class="dim" style="font-size:8px">Evolved cards can still be sold.${evo.cost ? ' Cost: <span class="gold">' + fmt(evo.cost) + ' coins</span>' + (st.coins < evo.cost ? ' <span class="bad">(not enough coins)</span>' : '') : ''}</p>
      <div class="evo-list">${rows.map(x => `<div class="evo-opt" data-act="evo-start" data-id="${evoId}" data-item="${x.id}">${evoPreviewHTML(x.c, evo)}<button class="btn sm y" data-act="evo-start" data-id="${evoId}" data-item="${x.id}">Evolve ${esc(x.c.name)}</button></div>`).join('') || '<p class="dim">No eligible players in your club.</p>'}</div>`);
  }

  /* ======================= v109: PROMO SHOP ======================= */
  /* Buy any Nations League / Champions League promo player straight from the shop at his current market value; handing in his plain gold card as an add-on takes 90% of that card's market value off the price. Not a sale, so it does not use the daily sell limit. */
  const PSHOP = { type: 'all', name: '', sort: 'rating', open: false };
  const PSHOP_TYPES = { nlpofm: ['NL Player of the Month', 5], nlstar: ['NL Star', 3], clpromo: ['Champions League', 4], lpotw: ['Player of the Week', 1], lpotm: ['Player of the Month', 2], toty: ['Team of the Year', 0], tots: ['Team of the Season', 0], fstar: ['Future Star', 1] };
  const PSHOP_TRADE = 0.9;
  /* v450 (JODIO): Cards of the Year: every Player of the Year and Team of the Year card to look at. They only come from their packs. */
  const YEAR_SETS = { pfty: ['Players of the Year', 'Player of the Year', 'pftyg1'], tafc: ['Arsenal Team of the Year', 'Arsenal TOTY', 'totypick'], tpsg: ['PSG Team of the Year', 'PSG TOTY', 'totypick'], potl: ['Players of the League', 'Player of the League', 'totlpick'] };
  Object.keys(TPR).forEach(k => { const T = TPR[k]; if (T.legend) YEAR_SETS[k] = [T.club, T.label === 'ICON' ? 'Icon' : 'Hero', k + 'g']; else if (T.league && k !== 'potl') YEAR_SETS[k] = [T.club + ' · ' + T.lg, 'Team of the League', 'totlpick']; });      // v452
  const yearCards = k => DB.all.filter(c => c.promo === k).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  const yearOwned = () => new Set(Object.values(D().items).map(it => it && it.cardId));
  function yearHTML(k) {
    const own = yearOwned(), q = PSHOP.name.trim().toLowerCase(), L = yearCards(k), S = q ? L.filter(c => c.name.toLowerCase().includes(q) || c.club.toLowerCase().includes(q)) : L, n = L.filter(c => own.has(c.id)).length;
    return `<div class="px yr-head ${PCL(k)} mb"><div><h3>${esc(YEAR_SETS[k][0])}</h3><p>You own <b>${n}</b> of ${L.length}. They only come from packs. Tap a card for stats, Gametraits and connections.</p><div class="yr-bar"><i style="width:${Math.round(n / L.length * 100)}%"></i></div></div><button class="btn y" data-act="st-tab" data-t="${k === 'pfty' ? 'pfty' : k === 'potl' ? 'potl' : TPR[k].legend ? 'legend' : TPR[k].league ? 'totl' : 'toty'}">Go to packs</button></div>
      <div class="yr-grid">${S.map(c => `<div class="yr-c ${own.has(c.id) ? 'own' : ''}">${cardHTML(c, { attrs: `data-act="price" data-card="${c.id}"` })}<span>${own.has(c.id) ? '&#10003; In your club' : 'Not owned yet'}</span></div>`).join('') || '<div class="dim">No card matches.</div>'}</div>`;
  }
  const yearTabs = () => { const own = yearOwned(); return `<div class="yr-tabs mb">${Object.entries(YEAR_SETS).map(([k, v]) => { const L = yearCards(k); return `<button class="yr-tab ${PCL(k)} ${PSHOP.type === k ? 'on' : ''}" data-act="ps-type" data-t="${PSHOP.type === k ? 'all' : k}"><b>${esc(v[0])}</b><small>${L.filter(c => own.has(c.id)).length} of ${L.length} owned</small></button>`; }).join('')}</div>`; };
  const shopPrice = c => DB.roundToIncrement(Market.currentPrice(c.id));
  function shopTradeItem(c) {   // an owned, free, plain copy of the promo player's gold card
    const d = D();
    for (const k of ['unassigned', 'sbcStorage', 'club']) {
      const id = (d[k] || []).find(x => { const it = d.items[x]; return it && it.cardId === c.baseId && !it.evo && !State.isInSquad(x); });
      if (id) return id;
    }
    return null;
  }
  const shopCredit = c => { const b = DB.get(c.baseId); return b ? Math.floor(shopPrice(b) * PSHOP_TRADE) : 0; };
  function shopCards() {
    let l = DB.all.filter(c => PSHOP_TYPES[c.promo] && c.baseId);
    if (PSHOP.type !== 'all') l = l.filter(c => c.promo === PSHOP.type);
    const q = PSHOP.name.trim().toLowerCase(); if (q) l = l.filter(c => c.name.toLowerCase().includes(q) || c.club.toLowerCase().includes(q));
    const price = new Map(l.map(c => [c.id, shopPrice(c)]));
    l.sort(PSHOP.sort === 'price' ? (a, b) => price.get(b.id) - price.get(a.id) : PSHOP.sort === 'cheap' ? (a, b) => price.get(a.id) - price.get(b.id) : (a, b) => b.rating - a.rating || price.get(b.id) - price.get(a.id));
    return l;
  }
  VIEWS.promoshop = function () {
    if (YEAR_SETS[PSHOP.type]) return `<h2>Promo Shop</h2>${yearTabs()}<div class="row mb"><button class="btn sm" data-act="ps-type" data-t="all">Back to all promos</button><input id="ps-name" value="${esc(PSHOP.name)}" placeholder="Search name or club" style="width:170px"></div>${yearHTML(PSHOP.type)}`;
    const all = shopCards(), shown = all;   // v121: every promo player is listed (was the first 48)
    const tabs = [['all', 'All promos']].concat(Object.entries(PSHOP_TYPES).map(([k, v]) => [k, v[0]]));
    return `<h2>Promo Shop</h2>${yearTabs()}<div class="px mb"><p class="dim" style="font-size:8px;line-height:1.9;margin:0">Buy a promo player at his live market value. Own his plain gold card? Hand it in as an add-on and <b class="gold">${Math.round(PSHOP_TRADE * 100)}%</b> of that gold card's market value comes off the price. Bought players arrive in Unassigned. Buying here does not use your daily sell limit.</p></div>
      <div class="row mb">${tabs.map(([k, l]) => `<button class="btn sm ${PSHOP.type === k ? 'y' : ''}" data-act="ps-type" data-t="${k}">${esc(l)}</button>`).join('')}
        <input id="ps-name" value="${esc(PSHOP.name)}" placeholder="Search name or club" style="width:150px">
        <select id="ps-sort"><option value="rating" ${PSHOP.sort === 'rating' ? 'selected' : ''}>Highest rated</option><option value="price" ${PSHOP.sort === 'price' ? 'selected' : ''}>Price high to low</option><option value="cheap" ${PSHOP.sort === 'cheap' ? 'selected' : ''}>Price low to high</option></select>
        <span class="dim" style="font-size:8px;margin-left:auto">${all.length} promo player${all.length === 1 ? '' : 's'}</span></div>
      <div class="grid cols-3">${shown.map(c => {
        const pr = shopPrice(c), ti = shopTradeItem(c), cr = ti ? shopCredit(c) : 0, net = Math.max(0, pr - cr), tag = PSHOP_TYPES[c.promo][0] + (c.occ > 1 ? ' #' + c.occ : '');
        return `<div class="px"><div class="row">${cardHTML(c, { mini: true, attrs: `data-act="price" data-card="${c.id}"` })}<div style="flex:1;font-size:8px;line-height:1.8">
          <b>${esc(c.name)}</b><div class="dim">${esc(tag)} · ${esc(c.position)} · ${c.rating}</div><div>Market value <span class="gold">${fmt(pr)}</span></div></div></div>
          <div class="row mt" style="flex-wrap:wrap"><button class="btn sm y" data-act="ps-buy" data-card="${c.id}" ${D().coins >= pr ? '' : 'disabled'}>Buy · ${fmt(pr)}</button>
          ${ti ? `<button class="btn sm g" data-act="ps-buy" data-card="${c.id}" data-trade="1" ${D().coins >= net ? '' : 'disabled'} title="Hands in your ${esc(c.name)} gold card">+ Gold card · ${fmt(net)}</button>` : `<span class="dim" style="font-size:7px">No spare ${esc(c.name.split(' ').slice(-1)[0])} gold card</span>`}</div></div>`;
      }).join('') || '<div class="dim">No promo players match.</div>'}</div>`;
  };
  function shopBind() {
    const n = $('#ps-name'), s = $('#ps-sort');
    if (n) n.addEventListener('change', () => { PSHOP.name = n.value; render(); });
    if (s) s.addEventListener('change', () => { PSHOP.sort = s.value; render(); });
  }
  function shopBuy(cardId, trade) {
    const c = DB.get(cardId); if (!c || !PSHOP_TYPES[c.promo]) return { ok: false, msg: 'That card is not in the shop.' };
    const pr = shopPrice(c); let ti = null, cr = 0;
    if (trade) { ti = shopTradeItem(c); if (!ti) return { ok: false, msg: 'You have no spare gold card of ' + c.name + ' to hand in.' }; cr = shopCredit(c); }
    const net = Math.max(0, pr - cr);
    if (D().coins < net) return { ok: false, msg: 'You need ' + fmt(net) + ' coins.' };
    if (ti) State.destroy(ti);
    State.addCoins(-net, 'Promo Shop: ' + c.name);
    const it = State.newItem(c.id, { promo: { baseId: c.baseId, type: c.promo, boost: c.pickIdx || PSHOP_TYPES[c.promo][1] } }); D().unassigned.push(it.id);
    State.log('Bought ' + c.name + ' (' + PSHOP_TYPES[c.promo][0] + ')' + (ti ? ' with his gold card' : '')); State.save();
    return { ok: true, msg: 'Bought ' + c.name + ' for ' + fmt(net) + (ti ? ' (gold card handed in, -' + fmt(cr) + ')' : '') + '. Check Unassigned.' };
  }

  /* ------------------------------- STORE -------------------------------- */
  VIEWS.store = function () {
    const st = D();
    const kind = p => p.tier === 'pfty' ? 'pfty' : p.tier !== 'toty' ? 'gold' : p.anim === 'potl' ? 'potl' : (TPR[p.anim] || {}).legend ? 'legend' : p.anim === 'mix' || (TPR[p.anim] || {}).league ? 'totl' : 'toty';
    return `<h2>Store</h2>${st.pick ? `<div class="px mb pk-wait"><b>Your ${esc((Packs.PACKS[st.pick.packId] || {}).name || 'pick')} is still open.</b> <button class="btn y" data-act="pick-open">Choose your player${st.pick.take > 1 ? 's' : ''}</button></div>` : ''}<div class="grid cols-3">${Object.values(Packs.PACKS).filter(p => (!p.storeHidden && (!p.rbOnly || State.rebirths()) || st.packsOwned[p.id]) && p.tier !== "bdor").sort((a, b) => (st.packsOwned[b.id] > 0) - (st.packsOwned[a.id] > 0) || (a.ord == null ? 99 : a.ord) - (b.ord == null ? 99 : b.ord)).map(p => {
      const owned = st.packsOwned[p.id] || 0;
      p = RUT.Packs.view(p); const odds = p.odds ? p.odds.join(' · ') : p.bands.map(b => `${b[0]}${b[1] >= 99 ? '+' : '-' + b[1]}: ${Math.round(b[2] / p.bands.reduce((a, x) => a + x[2], 0) * 1000) / 10}%`).join(' · ');
      return `<div class="px${p.tier === 'bdor' ? ' st-bdor' : ''}${p.tier === 'pfty' ? ' st-pfty' : ''}${p.tier === 'toty' ? ' st-toty ' + PCL(p.anim) : ''}" style="text-align:center">${p.tier === 'toty' ? `<div class="st-tytitle">${p.pick ? 'PLAYER PICK · KEEP ' + p.pick.take + ' OF ' + p.pick.opts : p.anim === 'potl' ? 'PLAYER OF THE LEAGUE' : p.anim === 'mix' ? 'TEAM OF THE LEAGUE · 6 CLUBS' : (TPR[p.anim] || {}).legend ? (p.anim === 'icon' ? 'ICONS OF THE GAME' : 'HEROES OF THE GAME') : TPR[p.anim] ? 'TEAM OF THE LEAGUE · ' + esc(TPR[p.anim].short) : 'TEAM OF THE YEAR · ' + (p.anim === 'afc' ? 'ARSENAL' : 'PSG')}${p.team.chance >= 1 && !p.pick ? ' · GUARANTEED' : ''}</div>` : ''}${p.tier === 'pfty' ? `<div class="st-pftytitle">&#9889; ${p.pick ? 'PLAYER PICK · KEEP ' + p.pick.take + ' OF ' + p.pick.opts : 'PLAYERS OF THE YEAR'}${p.pfty && p.pfty.chance >= 1 ? ' · GUARANTEED' : ''} &#9889;</div>` : ''}${p.tier === 'bdor' ? `<div class="st-bdtitle">&#9733; ${p.id === 'bdorg' ? 'GUARANTEED' : "BALLON D'OR 2026"} &#9733;</div><div class="st-ball"></div>` : ''}<div class="pack ${p.tier}"><div class="stripe"></div><div style="position:relative">${esc(p.name.toUpperCase())}<br><br>${p.pick ? 'KEEP ' + p.pick.take + ' OF ' + p.pick.opts : p.count + ' ITEMS'}</div></div>
        ${p.rbOnly ? '<div class="good" style="font-size:9px">REBIRTH PACK · BETTER LUCK</div>' : ''}<div class="gold">${p.price ? (p.oldPrice > p.price ? '<s class="dim">' + fmt(p.oldPrice) + '</s> ' : '') + fmt(p.price) + ' coins' : 'Free'}</div><div class="${p.untradeable ? 'dim' : 'gold'}" style="font-size:8px">${p.tier === 'bdor' ? 'Can be sold, except Ballon d\'Or cards' : 'Can be sold and traded'}</div><div class="dim" style="font-size:7px;margin:6px 0">${esc(odds)}${p.guaranteeMin ? ' · 1× ' + p.guaranteeMin + '+ guaranteed' : ''}${p.promoChance ? ' · TOTW upgrades' : ''}</div>
        <div class="row" style="justify-content:center">${owned ? `<button class="btn g" data-act="open-pack" data-pack="${p.id}">Open (${owned})</button>` : ''}
        ${p.price ? `<button class="btn y" data-act="buy-pack" data-pack="${p.id}" ${st.coins >= p.price ? '' : 'disabled'}>Buy & Open</button>` : ''}${p.tier === 'pfty' || p.tier === 'toty' ? `<button class="btn sm" data-act="ps-type" data-t="${p.tier === 'pfty' ? 'pfty' : p.anim === 'afc' ? 'tafc' : p.anim === 'psg' ? 'tpsg' : p.anim === 'mix' ? 'lmci' : p.anim}">See all cards</button>` : ''}</div></div>`;
    }).join('')}</div>`;
  };

  /** Pack opening → optional 16-bit walkout → reveal grid. */
  function openPack(packId, buy) {
    if (D().pick) { toast('Finish the pick you already opened first.'); pickScreen(); return; }
    const res = Packs.open(packId, { buy }); if (res.ok && res.pick) { updateHeader(); pickScreen(true); return; }
    showPack(res, packId);
  }
  /** v469 (JODIO): a player pick. The options lie face down, turn over from the lowest to the best, and you click the ones you keep. */
  function pickScreen(fresh) {
    const P = D().pick; if (!P) return; closeModal(); const own = yearOwned(), O = P.opts.map((o, i) => ({ i, c: Packs.pickCard(o) })), sel = new Set(), order = O.slice().sort((a, b) => a.c.rating - b.c.rating); document.querySelector('.pks')?.remove();
    const el = document.createElement('div'); el.className = 'pks n' + O.length + (O.length > 8 ? ' all' : ''); el.innerHTML = `<div class="pks-h"><h2>${esc((Packs.PACKS[P.packId] || {}).name || 'Player Pick')}</h2><p>Keep ${P.take} of ${O.length}</p></div><div class="pks-r">${O.map(o => `<button class="pks-c ${PCL(o.c.promo)}" data-i="${o.i}" aria-label="${esc(o.c.name)}, ${o.c.rating}" disabled><span class="pks-in"><span class="pks-b"><i>?</i></span><span class="pks-f">${cardHTML(o.c, {})}</span></span><em>${own.has(o.c.id) ? 'You already own him' : '&nbsp;'}</em></button>`).join('')}</div><div class="pks-g"><button class="btn y" disabled>Choose ${P.take}</button></div>`;
    document.body.appendChild(el); const go = el.querySelector('.pks-g .btn'), say = () => { const n = P.take - sel.size; go.disabled = n !== 0; go.textContent = n ? (n === P.take ? 'Choose ' + n : 'Choose ' + n + ' more') : 'Keep ' + O.filter(o => sel.has(o.i)).map(o => o.c.name.split(' ').slice(-1)[0]).join(', '); };
    const all = () => el.querySelectorAll('.pks-c').forEach(b => { b.classList.add('up'); b.disabled = false; }); if (fresh && O.length <= 8) { order.forEach((o, n) => setTimeout(() => { const b = el.querySelector(`[data-i="${o.i}"]`); if (b) { b.classList.add('up'); if (n === order.length - 1) { b.classList.add('top'); setTimeout(all, 700); } } }, 700 + n * 750)); } else all();
    el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('.pks-c'); if (b && !b.disabled) { const i = +b.dataset.i; if (sel.has(i)) sel.delete(i); else { if (sel.size >= P.take) { if (P.take > 1) return; sel.clear(); } sel.add(i); } el.querySelectorAll('.pks-c').forEach(q => q.classList.toggle('on', sel.has(+q.dataset.i))); say(); return; }
      if (e.target === go && !go.disabled) { const res = Packs.takePick([...sel]); if (!res.ok) { toast(res.msg, 'bad'); return; } el.remove(); showPack(res, res.packId); } });
  }
  function showPack(res, packId) {
    if (res.ok && res.dupes && res.dupes.length) setTimeout(() => toast(res.dupes.length + ' player(s) in this pack you already have: play them together, or sell them.'), 2500);
    if (!res.ok) { toast(res.msg, 'bad'); return; }
    updateHeader();
    if (State.lastTrim) { const n = State.lastTrim; State.lastTrim = 0; setTimeout(() => toast('Unassigned is full (100): ' + n + ' lowest-rated player(s) deleted', 'bad'), 3000); }
    res.items = res.items.filter(id => State.item(id));
    const pk = res.items.map(id => State.card(id)), goat = pk.find(c => c && c.name === 'Lionel Messi') || pk.find(c => c && c.name === 'Cristiano Ronaldo');   // v142 (JODIO): any Ronaldo in a pack gets the GOAT walkout; v200: any Messi too, with his own scene
    const pfb = pk.filter(c => c && c.promo === 'pfty').sort((a, b) => b.rating - a.rating)[0];   // v409: a PFTY card always gets the PFTY walkout
    const tyb = pk.filter(c => c && TPR[c.promo]).sort((a, b) => b.rating - a.rating)[0]; if (tyb && !pfb) { res.walkout = true; res.best = tyb; }      // v446
    if (pfb) { res.walkout = true; res.best = pfb; }
    else if (tyb) { /* v452: he keeps the stage, also when a Messi is in the same pack */ }
    else if (goat) { res.walkout = true; res.best = goat; }
    else { const fsb = pk.filter(c => c && c.promo === 'fstar').sort((a, b) => b.rating - a.rating)[0]; if (fsb) { res.walkout = true; res.best = fsb; } }   // v355 (JODIO): any Future Star card in a pack gets the pink Future Star walkout
    let def = Packs.PACKS[packId]; res.packId = packId; if (def && def.pick && res.best) def = Object.assign({}, def, { anim: res.best.promo === 'tafc' ? 'afc' : res.best.promo === 'tpsg' ? 'psg' : res.best.promo === 'pfty' ? def.anim : res.best.promo });   // v162: every walkout from the Ballon d'Or pack gets the golden 3D plaques
    if (pfb && def.tier === 'pfty' && RUT.TOTYFX) { packFX(def, () => RUT.TOTYFX.show('pfty', pk, Object.assign({}, def, { _best: pfb }), () => walkout(res)), pfb, pk); return; }      // v447 (JODIO): a Player of the Year (94+) inside: the long show, worst to best
    if (def.tier === 'pfty' && RUT.PFTY && RUT.PFTY.reveal) { packFX(def, () => RUT.PFTY.reveal(pk, cardHTML, () => (goat && !pfb ? walkout(res) : revealPack(res, def))), pfb || pk.filter(Boolean).sort((a, b) => b.rating - a.rating)[0]); return; }      // v429 (JODIO): lowest to highest, one by one
    packFX(def, () => (res.walkout ? walkout(res) : revealPack(res, def)), res.best || pk.filter(Boolean).sort((a, b) => b.rating - a.rating)[0], pk);
  }

  /** v358 (JODIO): 3D scene when a Future Star finishes an evolution: the card floats in a dark stage, energy rings and sparks spiral into it, it flashes and spins, and the new rating, the step and any new PlayStyle show. d = { name, pos, before, after, step, evo, ps }. Click to skip. */
  function fsEvoFX(d) {
    const run = () => {
      const T = window.THREE;
      const el = document.createElement('div'); el.className = 'fsp3 fse';
      el.innerHTML = `<canvas></canvas><div class="fsp3-cap c1 on" style="top:9%">EVOLVING...</div><div class="fsp3-cap c2" style="top:9%">${esc(d.evo.toUpperCase())}</div><div class="fse-res"><div class="fse-n">+${Math.max(0, d.after - d.before)} OVR</div><div class="fse-s">${esc(d.name.toUpperCase())} · ${d.before} → ${d.after}${d.ps && d.ps.length ? '<br>NEW: ' + esc(d.ps.join(', ')) : ''}</div></div><div class="fsp3-flash"></div><div class="fsp3-out"></div><div class="skip">click to skip</div>`;
      document.body.appendChild(el);
      const cv = el.querySelector('canvas'), W = innerWidth, H = innerHeight;
      const renderer = new T.WebGLRenderer({ canvas: cv, antialias: !window.RUT_LITE }); renderer.setPixelRatio(window.RUT_DPR()); renderer.setSize(W, H, false); renderer.setClearColor(0x0e0414, 1); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(48, W / H, 0.1, 100); scene.fog = new T.FogExp2(0x1a0828, 0.03);
      scene.add(new T.AmbientLight(0xffffff, 0.45)); const l1 = new T.PointLight(0xff5ad8, 14, 30), l2 = new T.PointLight(0x9a4cff, 14, 30); l1.position.set(-4, 2, 4); l2.position.set(4, -2, 3); scene.add(l1, l2);
      const face = rating => { const c = document.createElement('canvas'); c.width = 400; c.height = 600; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 400, 600); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#ffb3ec'); gr.addColorStop(0.7, '#b04cff'); gr.addColorStop(1, '#4a1a7a'); g.fillStyle = gr; g.fillRect(0, 0, 400, 600);
        g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; for (let k = -600; k < 900; k += 40) { g.beginPath(); g.moveTo(k, 600); g.lineTo(k + 600, 0); g.stroke(); }
        g.textAlign = 'center'; g.fillStyle = '#4a0a5a'; g.font = 'bold 150px "Barlow Condensed", Impact, sans-serif'; g.fillText(String(rating), 200, 190); g.font = 'bold 54px "Barlow Condensed", Impact, sans-serif'; g.fillText(d.pos, 200, 250);
        g.font = '170px serif'; g.fillStyle = 'rgba(255,255,255,.9)'; g.shadowColor = '#ff6ad5'; g.shadowBlur = 30; g.fillText('★', 200, 420); g.shadowBlur = 0;
        g.fillStyle = '#4a0a5a'; g.font = 'bold 44px "Barlow Condensed", Impact, sans-serif'; g.fillText(d.name.toUpperCase().slice(0, 18), 200, 500); g.font = '20px "Press Start 2P", monospace'; g.fillText('FUTURE STAR', 200, 550);
        g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(7, 7, 386, 586); return new T.CanvasTexture(c); };
      const edge = new T.MeshStandardMaterial({ color: 0xffd9f6, metalness: 0.9, roughness: 0.3, emissive: 0x5a0a52, emissiveIntensity: 0.4 });
      const mkFace = tx => new T.MeshStandardMaterial({ map: tx, metalness: 0.35, roughness: 0.45, emissive: 0x4a1a60, emissiveIntensity: 0.25 });
      const fMat = mkFace(face(d.before)), back = new T.MeshStandardMaterial({ color: 0x7a2ab0, metalness: 0.8, roughness: 0.3 });
      const card = new T.Mesh(new T.BoxGeometry(2.4, 3.6, 0.14), [edge, edge, edge, edge, fMat, back]); scene.add(card);
      const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,140,230,.6)'); r.addColorStop(1, 'rgba(255,100,220,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
      const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 })); halo.scale.set(9, 11, 1); halo.position.z = -0.6; card.add(halo);
      const rings = [0, 1, 2, 3].map(k => { const r = new T.Mesh(new T.TorusGeometry(1, 0.025, 8, 90), new T.MeshBasicMaterial({ color: [0xff6ad5, 0xffffff, 0xb04cff, 0xffc2ee][k], blending: T.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); scene.add(r); return r; });
      const NP = 420, pos = new Float32Array(NP * 3), ph = []; for (let i = 0; i < NP; i++) ph.push({ a: Math.random() * 6.283, r: 3 + Math.random() * 5, h: (Math.random() - 0.5) * 8, sp: 0.6 + Math.random() }); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
      const pts = new T.Points(pg, new T.PointsMaterial({ color: 0xffc2ee, size: 0.12, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })); scene.add(pts);
      const clamp01 = x => Math.min(1, Math.max(0, x)), ease = x => 1 - Math.pow(1 - clamp01(x), 3);
      let t = 0, last = performance.now(), raf = 0, ended = false, swapped = false;
      const flashEl = el.querySelector('.fsp3-flash'), outEl = el.querySelector('.fsp3-out'), c1 = el.querySelector('.c1'), c2 = el.querySelector('.c2'), res = el.querySelector('.fse-res');
      const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); try { renderer.dispose(); } catch (e) { /* gone */ } el.remove(); };
      el.addEventListener('click', end);
      const SW = 3.6;   // the flash and the rating swap
      const loop = () => {
        if (ended) return; raf = requestAnimationFrame(loop);
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) t += dt;
        const arr = ease(t / 1.2), charge = clamp01((t - 1.2) / (SW - 1.2)), after = clamp01((t - SW) / 1.2);
        card.position.set(0, 0.7 + Math.sin(t * 1.6) * 0.1 + (1 - arr) * -4, 0); card.scale.setScalar((0.6 + 0.4 * arr) * (1 + charge * 0.12) * (1 + (1 - ease(after * 2)) * (t > SW ? 0.25 : 0)));
        card.rotation.set(Math.sin(t * 0.8) * 0.12, (1 - arr) * 6 + Math.sin(t * 0.9) * 0.3 + charge * charge * 12.6 + (t > SW ? Math.sin((t - SW) * 0.9) * 0.2 - 0 : 0), 0);
        halo.material.opacity = 0.25 + charge * 0.7 - (t > SW ? clamp01((t - SW) / 1.5) * 0.5 : 0);
        for (let i = 0; i < NP; i++) { const q = ph[i], k = t < SW ? Math.max(0.05, 1 - charge * 0.92) : 1 + (t - SW) * 1.2, a = q.a + t * q.sp * (1 + charge * 3); pos[i * 3] = Math.cos(a) * q.r * k; pos[i * 3 + 1] = q.h * (t < SW ? k : 1 + (t - SW)) + Math.sin(t + i) * 0.1; pos[i * 3 + 2] = Math.sin(a) * q.r * k * 0.7; } pg.attributes.position.needsUpdate = true;
        rings.forEach((r, k) => { if (t < SW) { const u = (charge * 3 + k * 0.7) % 1; r.position.set(0, -2.6 + u * 5.2, 0); r.rotation.x = Math.PI / 2; r.scale.setScalar(2.2 - u * 1.2 + k * 0.2); r.material.opacity = charge * (0.9 * Math.sin(u * 3.14)); } else { const rt = t - SW - k * 0.18; if (rt < 0) { r.material.opacity = 0; return; } r.position.set(0, 0, 0); r.rotation.set(1.1 + k * 0.4, k * 0.6, rt * 1.5); r.scale.setScalar(0.5 + rt * 7); r.material.opacity = Math.max(0, 0.9 - rt * 0.5); } });
        const ang = t * 0.35 + (t > SW ? (t - SW) * 0.3 : 0), rad = 8.5 - 2.2 * ease(t / 3) - (t > SW ? Math.min(1.2, (t - SW) * 0.5) : 0);
        cam.position.set(Math.sin(ang) * 2.2, 0.4 + Math.sin(t * 0.7) * 0.4, rad); cam.lookAt(0, 0, 0); cam.fov = 48 + charge * 8 + (t > SW ? Math.sin(clamp01((t - SW) / 0.35) * 3.14) * 14 : 0); cam.updateProjectionMatrix();
        l1.position.set(Math.cos(t * 1.5) * 5, 2, Math.sin(t * 1.5) * 5 + 3); l1.intensity = 14 + charge * 30;
        if (t >= SW && !swapped) { swapped = true; fMat.map = face(d.after); fMat.needsUpdate = true; flashEl.classList.add('on'); c1.classList.remove('on'); c2.classList.add('on'); res.classList.add('on'); }
        if (t > 8) outEl.style.opacity = clamp01((t - 8) / 0.8);
        renderer.render(scene, cam); if (t >= 9) end();
      };
      loop();
    };
    if (!RUT.load3D) return;
    Promise.resolve(RUT.load3D()).then(() => { if (window.THREE) { try { run(); } catch (e) { if (window.console) console.warn('Evolve 3D failed', e); } } });
  }
  RUT.fsEvoFX = fsEvoFX; RUT.runMatchTest = o => runMatch(o); RUT.cardHTMLTest0 = cardHTML; RUT.liveMatch = () => App.match; RUT.cardHTMLTest = cardHTML; RUT.walkoutTest = (c) => walkout({ best: c, items: [], packId: "fstarg" });
  /** v357 (JODIO): the Future Star pack in real 3D, about 10 s: a star tunnel, the foil pack flies in and the camera orbits it, it charges and cracks along a light seam, then glowing cards, rings and sparks burst past the camera. Click once to jump to the crack, again to skip. */
  function fsPackFX(def, done) {
    const fallback = () => fsPackCSS(def, done);
    if (!RUT.load3D) return fallback();
    Promise.resolve(RUT.load3D()).then(() => { if (window.THREE) { try { fsPackGL(def, done); return; } catch (e) { if (window.console) console.warn('Future Star 3D pack failed', e); } } fallback(); }, fallback);
  }
  function fsPackGL(def, done) {
    const T = window.THREE, el = document.createElement('div'); el.className = 'fsp3';
    el.innerHTML = '<canvas></canvas><div class="fsp3-cap c1">FUTURE STAR</div><div class="fsp3-cap c2">THE NEXT GENERATION</div><div class="fsp3-cap c3">OPENING...</div><div class="fsp3-flash"></div><div class="fsp3-out"></div><div class="skip">click to skip</div>';
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), W = innerWidth, H = innerHeight;
    const renderer = new T.WebGLRenderer({ canvas: cv, antialias: !window.RUT_LITE, alpha: false }); renderer.setPixelRatio(window.RUT_DPR()); renderer.setSize(W, H, false); renderer.setClearColor(0x0e0414, 1); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
    const scene = new T.Scene(); scene.fog = new T.FogExp2(0x1a0828, 0.018);
    const cam = new T.PerspectiveCamera(50, W / H, 0.1, 200);
    scene.add(new T.AmbientLight(0xffffff, 0.3));
    const key = new T.PointLight(0xffffff, 5, 40), rimA = new T.PointLight(0xff4fd0, 9, 40), rimB = new T.PointLight(0x9a4cff, 9, 40); scene.add(key, rimA, rimB);
    // the pack's foil face
    const fc = document.createElement('canvas'); fc.width = 512; fc.height = 800; const g = fc.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 512, 800); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#ffb3ec'); gr.addColorStop(0.65, '#c050ff'); gr.addColorStop(1, '#5a1a8a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 800);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (let k = -800; k < 1300; k += 46) { g.beginPath(); g.moveTo(k, 800); g.lineTo(k + 800, 0); g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = '#ff6ad5'; g.shadowBlur = 26; g.font = '170px serif'; g.fillText('★', 256, 310);
    g.shadowBlur = 0; g.font = 'bold 62px "Press Start 2P", monospace'; g.fillStyle = '#4a0a5a'; g.fillText('FUTURE', 256 + 4, 450 + 4); g.fillText('STAR', 256 + 4, 530 + 4); g.fillStyle = '#fff'; g.fillText('FUTURE', 256, 450); g.fillText('STAR', 256, 530);
    g.font = 'bold 22px "Press Start 2P", monospace'; g.fillStyle = '#4a0a5a'; g.fillText(def.count + ' ITEMS', 256, 640);
    g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(7, 7, 498, 786);
    const tex = new T.CanvasTexture(fc); tex.anisotropy = 4;
    const tTop = tex.clone(), tBot = tex.clone(); tTop.needsUpdate = tBot.needsUpdate = true; tTop.repeat.set(1, 0.5); tTop.offset.set(0, 0.5); tBot.repeat.set(1, 0.5); tBot.offset.set(0, 0);
    const edge = new T.MeshStandardMaterial({ color: 0xffd9f6, metalness: 0.9, roughness: 0.25, emissive: 0x5a0a52, emissiveIntensity: 0.5, transparent: true });
    const face = m => new T.MeshStandardMaterial({ map: m, metalness: 0.35, roughness: 0.45, emissive: 0x4a1a60, emissiveIntensity: 0.2, transparent: true });
    const back = new T.MeshStandardMaterial({ color: 0x7a2ab0, metalness: 0.8, roughness: 0.3, transparent: true });
    const PW = 2.2, PH = 3.4, PD = 0.36;
    const halfTop = new T.Mesh(new T.BoxGeometry(PW, PH / 2, PD), [edge, edge, edge, edge, face(tTop), back]); halfTop.position.y = PH / 4;
    const halfBot = new T.Mesh(new T.BoxGeometry(PW, PH / 2, PD), [edge, edge, edge, edge, face(tBot), back]); halfBot.position.y = -PH / 4;
    const pack = new T.Group(); pack.add(halfTop, halfBot); scene.add(pack);
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,140,230,.6)'); r.addColorStop(1, 'rgba(255,100,220,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 })); halo.scale.set(9, 9, 1); halo.position.z = -0.5; pack.add(halo);
    const seam = new T.Mesh(new T.PlaneGeometry(PW * 1.5, 0.09), new T.MeshBasicMaterial({ color: 0xffffff, blending: T.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); seam.position.z = PD / 2 + 0.02; pack.add(seam);
    // star tunnel
    const NS = 900, sp = new Float32Array(NS * 3); for (let i = 0; i < NS; i++) { const a = Math.random() * 6.283, r = 3 + Math.random() * 22; sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = Math.sin(a) * r * 0.7; sp[i * 3 + 2] = -90 + Math.random() * 100; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffd6f6, size: 0.22, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })); scene.add(stars);
    // rings, burst sparks, three cards
    const rings = [0, 1, 2].map(k => { const r = new T.Mesh(new T.TorusGeometry(1, 0.03, 8, 90), new T.MeshBasicMaterial({ color: [0xff6ad5, 0xffffff, 0xb04cff][k], blending: T.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); r.visible = false; scene.add(r); return r; });
    const NB = 320, bp = new Float32Array(NB * 3), bv = []; for (let i = 0; i < NB; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = 3 + Math.random() * 9; bv.push([Math.sin(b) * Math.cos(a) * v, Math.sin(b) * Math.sin(a) * v, Math.cos(b) * v]); }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(bp, 3));
    const burst = new T.Points(bg, new T.PointsMaterial({ color: 0xffc2ee, size: 0.16, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); scene.add(burst);
    const cardTex = col => { const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d'), r = x.createLinearGradient(0, 0, 200, 300); r.addColorStop(0, '#fff'); r.addColorStop(0.4, col); r.addColorStop(1, '#4a0a6a'); x.fillStyle = r; x.fillRect(0, 0, 200, 300); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(4, 4, 192, 292); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '90px serif'; x.textAlign = 'center'; x.fillText('★', 100, 150); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(30, 200, 140, 10); x.fillRect(50, 225, 100, 10); return new T.CanvasTexture(c); };
    const cards = ['#ff6ad5', '#ffffff', '#b04cff'].map((col, i) => { const m = new T.Mesh(new T.PlaneGeometry(1.5, 2.2), new T.MeshBasicMaterial({ map: cardTex(col), transparent: true, side: T.DoubleSide, opacity: 0 })); m.visible = false; const gl2 = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); gl2.scale.set(5, 6, 1); gl2.position.z = -0.1; m.add(gl2); scene.add(m); return m; });
    const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3), clamp01 = x => Math.min(1, Math.max(0, x));
    let t = 0, last = performance.now(), raf = 0, ended = false, burstOn = false, flashed = false;
    const capEls = ['c1', 'c2', 'c3'].map(c => el.querySelector('.' + c)), flashEl = el.querySelector('.fsp3-flash'), outEl = el.querySelector('.fsp3-out');
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); try { renderer.dispose(); } catch (e) { /* gone */ } el.remove(); done(); };
    el.addEventListener('click', () => { if (t < 6.2) t = 6.2; else end(); });
    const loop = () => {
      if (ended) return; raf = requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.RUT_PFX_HOLD) t += dt;
      // star tunnel speed: very fast at the start, slow once the pack has arrived
      const spd = (t < 2.2 ? 70 * (1 - ease(t / 2.2)) + 6 : 4) * (t > 6.3 ? 6 : 1), a = sg.attributes.position.array;
      for (let i = 0; i < NS; i++) { a[i * 3 + 2] += spd * dt; if (a[i * 3 + 2] > 12) a[i * 3 + 2] = -90; } sg.attributes.position.needsUpdate = true;
      // pack
      const arr = ease(t / 2.2), orb = clamp01((t - 2.2) / 3.3), eo = orb * orb * (3 - 2 * orb);
      let shake = 0; if (t > 4) shake = (t < 5.5 ? (t - 4) / 1.5 * 0.05 : 0.09) * (t < 6.3 ? 1 : 0);
      pack.position.set((Math.random() - 0.5) * shake, Math.sin(t * 1.7) * 0.12 + (Math.random() - 0.5) * shake, -60 * (1 - arr));
      pack.rotation.set(Math.sin(t * 0.9) * 0.12, (1 - arr) * 9 + Math.sin(t * 0.7) * 0.25 * (1 - eo * 0.8), (1 - arr) * 0.6 + Math.sin(t * 1.1) * 0.04);
      const charge = clamp01((t - 5.4) / 0.9); pack.scale.setScalar(1 + charge * 0.14);
      halo.material.opacity = 0.3 + charge * 0.6 + (t > 6.3 ? -clamp01((t - 6.3) / 1.2) * 0.9 : 0);
      // camera: flies in, orbits, then pushes through the burst
      let cx, cy, cz, roll = 0;
      if (t < 2.2) { cx = 0; cy = 0.3; cz = 14 - 5 * ease(t / 2.2); }
      else if (t < 6.3) { const ang = -1.5 * (1 - eo), rad = 9 - 3.2 * eo; cx = Math.sin(ang) * rad; cz = Math.cos(ang) * rad; cy = 0.4 + Math.sin(orb * 3.1416) * 1.6; roll = Math.sin(ang) * 0.12; }
      else { const u = clamp01((t - 6.3) / 2.7); cx = Math.sin(u * 2.2) * 0.8; cy = 0.3 + Math.sin(u * 3) * 0.4; cz = 7.2 - u * 1.8; roll = Math.sin(u * 4) * 0.08; }
      cam.position.set(cx, cy, cz); cam.lookAt(0, 0, 0); cam.rotation.z += roll; cam.fov = 50 + (t > 6.3 ? Math.sin(clamp01((t - 6.3) / 0.4) * 3.14) * 12 : 0) + charge * 6; cam.updateProjectionMatrix();
      key.position.set(Math.cos(t * 1.3) * 6, 3, Math.sin(t * 1.3) * 6 + 4); key.intensity = 5 + charge * 14; rimA.position.set(-5, 2, -3); rimB.position.set(5, -2, 3);
      // crack
      const ck = clamp01((t - 6.3) / 1.1), cke = ck * ck;
      seam.material.opacity = t < 6.3 ? charge * 0.7 : (1 - clamp01((t - 6.3) / 0.7)); seam.scale.x = 0.3 + (t < 6.3 ? charge : 1) * 0.7 + (t > 6.3 ? ck * 1.2 : 0);
      halfTop.position.y = PH / 4 + cke * 7; halfTop.rotation.z = cke * -0.6; halfBot.position.y = -PH / 4 - cke * 7; halfBot.rotation.z = cke * 0.6;
      [edge, back].forEach(m => { m.opacity = 1 - clamp01((ck - 0.5) * 2); }); halfTop.material[4].opacity = halfBot.material[4].opacity = 1 - clamp01((ck - 0.5) * 2);
      if (t >= 6.3 && !flashed) { flashed = true; burstOn = true; flashEl.classList.add('on'); rings.forEach(r => { r.visible = true; }); burst.material.opacity = 1; cards.forEach(c => { c.visible = true; }); }
      if (burstOn) {
        const bt = t - 6.3, pa = bg.attributes.position.array; for (let i = 0; i < NB; i++) { pa[i * 3] = bv[i][0] * bt; pa[i * 3 + 1] = bv[i][1] * bt; pa[i * 3 + 2] = bv[i][2] * bt; } bg.attributes.position.needsUpdate = true; burst.material.opacity = Math.max(0, 1 - bt / 2.6);
        rings.forEach((r, k) => { const rt = bt - k * 0.25; if (rt < 0) { r.material.opacity = 0; return; } r.scale.setScalar(0.5 + rt * 7); r.material.opacity = Math.max(0, 0.9 - rt * 0.45); r.rotation.set(1.2 + k * 0.4, k * 0.5, rt); });
        cards.forEach((c, i) => { const ct = bt - 0.15 - i * 0.22; if (ct < 0) { c.material.opacity = 0; return; } const th = ct * 2.1 + i * 2.09, rr = Math.min(1, ct / 1.2) * (2.6 - i * 0.2); c.position.set(Math.cos(th) * rr, Math.sin(th * 0.8) * rr * 0.55, Math.min(1, ct / 1.6) * 1.2 - i * 0.2); c.rotation.set(Math.sin(ct * 2) * 0.4, ct * 1.6, Math.cos(ct * 1.5) * 0.3); c.scale.setScalar(0.3 + 0.55 * ease(ct / 1.1)); c.material.opacity = Math.min(1, ct * 3) * (1 - clamp01((t - 8.9) / 0.6)); });
      }
      capEls[0].classList.toggle('on', t > 0.9 && t < 2.9); capEls[1].classList.toggle('on', t > 3.0 && t < 5.4); capEls[2].classList.toggle('on', t > 5.4 && t < 6.5);
      if (t > 9) outEl.style.opacity = clamp01((t - 9) / 0.9);
      renderer.render(scene, cam);
      if (t >= 10) end();
    };
    loop();
  }
  /** (fallback without WebGL) */
  /** v356 (JODIO): Future Star pack opening, FC26 style (no ball): the foil pack glides in, charges, a seam of light splits it, both halves fly apart and light beams in rating colours shoot up. Click to skip. */
  function fsPackCSS(def, done) {
    const el = document.createElement('div'); el.className = 'fsp';
    const beams = Array.from({ length: 9 }, (_, i) => `<i class="fsp-b" style="--i:${i};--x:${(i - 4) * 11}%;--c:${['#ff6ad5', '#ffffff', '#b04cff', '#ff9ae6', '#ffffff', '#b04cff', '#ff6ad5', '#ffffff', '#ff9ae6'][i]}"></i>`).join('');
    const dots = Array.from({ length: 50 }, () => `<i class="fsp-d" style="--x:${Math.round(Math.random() * 100)}%;--dl:${(Math.random() * 2.2).toFixed(2)}s;--s:${(1 + Math.random() * 3).toFixed(1)}px"></i>`).join('');
    const face = `<div class="fsp-star">&#9733;</div><div class="fsp-nm">FUTURE<br>STAR</div><div class="fsp-ct">${def.count} ITEMS</div>`;
    el.innerHTML = `<div class="fsp-bg"></div>${dots}<div class="fsp-stage"><div class="fsp-pack"><div class="fsp-half top"><div class="fsp-art">${face}</div></div><div class="fsp-half bot"><div class="fsp-art">${face}</div></div><div class="fsp-seam"></div><div class="fsp-sheen"></div></div>${beams}<div class="fsp-flash"></div></div><div class="skip">click to skip</div>`;
    document.body.appendChild(el);
    let went = false, ended = false, t1, t2;
    const end = () => { if (ended) return; ended = true; clearTimeout(t1); clearTimeout(t2); el.remove(); done(); };
    const go = () => { if (went) return; went = true; clearTimeout(t1); el.classList.add('go'); t2 = setTimeout(end, 2600); };
    if (!window.RUT_PFX_HOLD) t1 = setTimeout(go, 2600);
    el.addEventListener('click', () => (went ? end() : go()));
  }

  /** v155: 3D pack opening (CSS 3D). The pack spins in, shakes, its front tears open in a flash and the cards follow. The Ballon d'Or pack is golden with a flying golden ball. Click to speed up or skip. */
  function packFX(def, done, best, cards) {
    if (RUT.TOTYFX && RUT.TOTYFX.packFX(def, done, best, cards)) return;      // v446: Team of the Year club packs
    if (RUT.PackScenes && RUT.PackScenes.packFX(def, done, best)) return;   // v416: every pack has its own scene (js/packscenes.js)
    if (def.tier === 'pfty' && RUT.PFTY) return RUT.PFTY.packFX(def, done, best, '');   // v409 (v429: the fan stays face down, the cards turn one by one after it): each PFTY pack has its own scene (js/pfty.js)
    if (/^fstar/.test(def.id)) return fsPackFX(def, done);
    const gold = def.tier === 'bdor', fsP = /^fstar/.test(def.id), el = document.createElement('div');
    el.className = 'pfx' + (gold ? ' gold' : '') + (fsP ? ' fs' : '');
    const sp = Array.from({ length: gold ? 70 : 44 }, () => { const a = Math.random() * 6.283, d = 160 + Math.random() * 420; return `<i class="spark" style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * .7)}px;--z:${Math.round(Math.random() * 500)}px;--d:${(0.55 + Math.random() * .4).toFixed(2)}s;${gold ? 'background:#ffd04a;' : fsP ? 'background:#ff6ad5;' : ''}"></i>`; }).join('');
    const face = `<div class="stripe"></div><div style="position:relative">${esc(def.name.toUpperCase())}<br><br>${def.count} ITEMS</div>`;
    el.innerHTML = `<canvas class="pfx-gl"></canvas><div class="floor"></div><div class="rays"></div><div class="pfx-pillar"></div>${gold ? `<div class="ptitle">BALLON D'OR</div>` : fsP ? `<div class="ptitle">FUTURE STAR</div>` : ''}
      <div class="scene"><div class="pfx-ring r1"></div><div class="pfx-ring r2"></div><div class="pfx-ring r3"></div><div class="face front pack ${def.tier}" style="margin:0;width:auto;height:auto">${face}</div><div class="face back pack ${def.tier}" style="margin:0;width:auto;height:auto"></div><div class="side l pack ${def.tier}"></div><div class="side r pack ${def.tier}"></div></div>
      ${sp}<div class="light"></div><div class="skip">click to skip</div>`;
    document.body.appendChild(el);
    let went = false, ended = false, t1, t2, stopGL = null;
    if (def.id === 'cl') el.classList.add('cl');
    const end = () => { if (ended) return; ended = true; clearTimeout(t1); clearTimeout(t2); if (stopGL) stopGL(); el.remove(); done(); };
    const go = () => { if (went) return; went = true; clearTimeout(t1); el.classList.add('go'); t2 = setTimeout(end, gold ? 3600 : 2400); };
    if (!window.RUT_PFX_HOLD) t1 = setTimeout(go, gold ? 3200 : 2400);   // (the hold flag is for screenshots in tests)
    el.addEventListener('click', () => (went ? end() : go()));
    // WebGL backdrop (three.js): the golden Ballon d'Or trophy for its pack, drifting light for the others. Without WebGL the CSS scene stands on its own.
    if (RUT.load3D) Promise.resolve(RUT.load3D()).then(() => { if (!ended && window.THREE) { try { stopGL = packGL(el, gold ? 'bdor' : fsP ? 'fstar' : def.id === 'cl' ? 'cl' : 'std').stop; } catch (e) { if (window.console) console.warn('Pack 3D backdrop failed', e); } } });
  }

  /** The 3D scene of a pack opening and of the Ballon d'Or / Champions League reveal. kind: 'bdor' golden ball on a pedestal, 'cl' silver-blue starball, 'std' rings and sparks.
   *  Returns { stop, plaque(what, card), hidePlaque(), boost(v) }. The plaque is a 3D gold slab in front of the ball that flips to show the country, then the position, then the club. */
  function packGL(el, kind, opts) {
    opts = opts || {};
    const T = window.THREE, cv = el.querySelector('canvas.pfx-gl'), W = innerWidth, H = innerHeight, gold = kind === 'bdor', fsK = kind === 'fstar', cl = kind === 'cl' || fsK;
    const renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: !window.RUT_LITE }); renderer.setPixelRatio(window.RUT_DPR()); renderer.setSize(W, H, false);   // v204: Lite mode keeps the 3D pack scenes, at lighter settings
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, W / H, 0.1, 100); cam.position.set(0, 1.2, 8.5); cam.lookAt(0, 0.6, 0);
    const P = fsK ? { amb: 0xffd6f4, key: 0xffffff, rim: 0xb04cff, metal: 0xffd9f6, emis: 0x5a0a52, ring: 0xff7ad9, spark: 0xffc2ee } : gold ? { amb: 0xffe6a8, key: 0xffd27a, rim: 0xff9a2a, metal: 0xf4c542, emis: 0x6b4300, ring: 0xffd34a, spark: 0xffdf8a } : cl ? { amb: 0xbfd2ff, key: 0xdbe7ff, rim: 0x3a64ff, metal: 0xe3ebff, emis: 0x0a1c5a, ring: 0x9fc0ff, spark: 0xcfe0ff } : { amb: 0xbfc8ff, key: 0xffffff, rim: 0x7a8cff, metal: 0x9fb4ff, emis: 0x1a2a6a, ring: 0xaab8ff, spark: 0xdfe6ff };
    scene.add(new T.AmbientLight(P.amb, 0.5));
    const key = new T.PointLight(P.key, 34, 40), rim = new T.PointLight(P.rim, 40, 40); key.position.set(4, 5, 6); rim.position.set(-5, 2, -3); scene.add(key, rim);
    const gmat = new T.MeshStandardMaterial({ color: P.metal, metalness: 0.95, roughness: 0.22, emissive: P.emis, emissiveIntensity: 0.6 });
    const trophy = new T.Group(); scene.add(trophy);
    if (gold || cl) {
      const tex = document.createElement('canvas'); tex.width = 512; tex.height = 256; const g = tex.getContext('2d'); g.fillStyle = gold ? '#f2c14a' : fsK ? '#fff4fc' : '#eef3ff'; g.fillRect(0, 0, 512, 256);
      if (gold) { g.strokeStyle = '#8a5f06'; g.lineWidth = 5; for (let x = 0; x < 512; x += 64) for (let y = 0; y < 256; y += 64) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.5; g.lineTo(x + 32 + Math.cos(a) * 26, y + 32 + Math.sin(a) * 26); } g.closePath(); g.stroke(); } }
      else { g.fillStyle = fsK ? '#d12e9c' : '#0a1c5a'; for (let x = 0; x < 512; x += 64) for (let y = 0; y < 256; y += 64) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 9 : 24; g.lineTo(x + 32 + Math.cos(a) * r, y + 32 + Math.sin(a) * r); } g.closePath(); g.fill(); } }
      const ball = new T.Mesh(new T.SphereGeometry(1.35, 48, 32), new T.MeshStandardMaterial({ map: new T.CanvasTexture(tex), color: 0xffffff, metalness: 0.9, roughness: 0.25, emissive: gold ? 0x4a2f00 : fsK ? 0x5a0a52 : 0x0a1c5a, emissiveIntensity: 0.3 })); ball.position.y = 2.1; trophy.add(ball);
      const stem = new T.Mesh(new T.CylinderGeometry(0.28, 0.5, 1.1, 24), gmat); stem.position.y = 0.55; trophy.add(stem);
      const base = new T.Mesh(new T.CylinderGeometry(1.3, 1.5, 0.35, 40), gmat); base.position.y = 0.05; trophy.add(base);
      const base2 = new T.Mesh(new T.CylinderGeometry(1.0, 1.15, 0.3, 40), gmat); base2.position.y = 0.38; trophy.add(base2);
      for (let k = 0; k < 2; k++) { const ring = new T.Mesh(new T.TorusGeometry(2.0 + k * 0.45, 0.025, 8, 80), new T.MeshBasicMaterial({ color: P.ring, transparent: true, opacity: 0.55 })); ring.position.y = 2.1; ring.rotation.x = 1.2 + k; trophy.add(ring); trophy.userData['r' + k] = ring; }
      trophy.position.set(0, -1.6, -4); trophy.scale.setScalar(1.6);
    } else {
      for (let k = 0; k < 3; k++) { const ring = new T.Mesh(new T.TorusGeometry(2.4 + k * 0.5, 0.03, 8, 80), new T.MeshBasicMaterial({ color: P.ring, transparent: true, opacity: 0.4 })); ring.position.set(0, 1.0, -3); ring.rotation.set(k, k * 0.7, 0); trophy.add(ring); trophy.userData['r' + k] = ring; }
    }
    // the plaque: a 3D slab in front of the ball whose face shows the country, the position or the club
    let plq = null, plqTex = null, plqMat = null;
    if (opts.plaque && (gold || cl)) {
      plq = new T.Group(); plqMat = new T.MeshBasicMaterial({ color: 0xffffff }); const edge = gmat;
      const slab = new T.Mesh(new T.BoxGeometry(3.3, 2.15, 0.24), [edge, edge, edge, edge, plqMat, edge]); plq.add(slab);
      const frame = new T.Mesh(new T.BoxGeometry(3.6, 2.45, 0.16), edge); frame.position.z = -0.12; plq.add(frame);
      plq.position.set(0, 0.9, 2.4); plq.visible = false; scene.add(plq);
    }
    const N = 520, pos = new Float32Array(N * 3), vel = []; for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = Math.random() * 12 - 4; pos[i * 3 + 2] = Math.random() * -14 + 3; vel.push(0.4 + Math.random() * 1.2); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pts = new T.Points(pg, new T.PointsMaterial({ color: P.spark, size: 0.09, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })); scene.add(pts);
    let raf = 0, t0 = performance.now(), live = true, boost = 0, boostTo = null, flipT = -1;
    const loop = () => {
      if (!live) return; raf = requestAnimationFrame(loop);
      const t = (performance.now() - t0) / 1000, go = boostTo != null ? boostTo : (el.classList.contains('go') ? 1 : 0); boost += (go - boost) * 0.06;
      const baseY = (gold || cl) ? -1.6 : 0;
      trophy.rotation.y = t * (0.7 + boost * 3.2) + (flipT >= 0 ? Math.max(0, 1 - (t - flipT) / 0.9) * 4 : 0); trophy.position.y = baseY + Math.sin(t * 1.6) * 0.18 + boost * 0.8; trophy.scale.setScalar(((gold || cl) ? 1.6 : 1) * (1 + boost * 0.55));
      if (trophy.userData.r0) { trophy.userData.r0.rotation.z = t * 0.9; trophy.userData.r0.scale.setScalar(1 + Math.sin(t * 3) * 0.04 + boost * 0.3); }
      if (trophy.userData.r1) trophy.userData.r1.rotation.z = -t * 1.3;
      if (trophy.userData.r2) trophy.userData.r2.rotation.x = t * 0.8;
      if (plq && plq.visible) { const f = flipT >= 0 ? Math.min(1, (t - flipT) / 0.8) : 1, e = 1 - Math.pow(1 - f, 3); plq.rotation.y = (1 - e) * -6.283 + Math.sin(t * 1.3) * 0.12; plq.rotation.x = Math.sin(t * 1.1) * 0.05; plq.position.y = 0.9 + Math.sin(t * 1.8) * 0.08; plq.scale.setScalar(0.35 + 0.65 * Math.min(1, e * 1.4)); }
      key.position.x = Math.cos(t * 1.4) * 6; key.position.z = Math.sin(t * 1.4) * 6 + 2; key.intensity = 34 + boost * 28;
      const a = pg.attributes.position.array; for (let i = 0; i < N; i++) { a[i * 3 + 1] += vel[i] * 0.016 * (1 + boost * 3); if (a[i * 3 + 1] > 9) a[i * 3 + 1] = -4; }
      pg.attributes.position.needsUpdate = true; cam.position.x = Math.sin(t * 0.5) * 1.4; cam.position.z = 8.5 - boost * 1.4; cam.lookAt(0, 0.8, 0);
      renderer.render(scene, cam);
    };
    loop();
    const face = (what, c) => {   // the picture on the plaque
      const cvs = document.createElement('canvas'); cvs.width = 660; cvs.height = 430; const g = cvs.getContext('2d'), Wd = 660, Ht = 430;
      const txt = (str, size, y, col) => { g.font = 'bold ' + size + 'px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size / 6; g.strokeStyle = '#000'; g.strokeText(str, Wd / 2, y); g.fillStyle = col || '#fff'; g.fillText(str, Wd / 2, y); };
      if (what === 'nation') { const im = RUT.Flags.img(c.nation); if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, Wd, Ht); else { const f = DB.flagFor(c.nation), col = f.c; for (let k = 0; k < 3; k++) { g.fillStyle = col[k]; if (f.dir === 'h') g.fillRect(0, k * Ht / 3, Wd, Ht / 3 + 1); else g.fillRect(k * Wd / 3, 0, Wd / 3 + 1, Ht); } } txt(c.nation, 70, Ht - 60); }
      else if (what === 'pos') { const gr = g.createRadialGradient(Wd / 2, Ht / 2 - 30, 20, Wd / 2, Ht / 2, 340); gr.addColorStop(0, fsK ? '#ffffff' : '#fff3b8'); gr.addColorStop(1, fsK ? '#b0309a' : '#a8760a'); g.fillStyle = gr; g.fillRect(0, 0, Wd, Ht); g.fillStyle = fsK ? '#4a0a5a' : '#3a2600'; g.font = 'bold 150px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.position, Wd / 2, Ht / 2 - 20); g.font = 'bold 30px "Press Start 2P", monospace'; g.fillText((c.altPositions || []).filter(x => x !== c.position).slice(0, 3).join('  '), Wd / 2, Ht - 55); }
      else { const k = DB.kitFor(c.club), gr = g.createLinearGradient(0, 0, Wd, Ht); gr.addColorStop(0, k[0]); gr.addColorStop(0.55, k[0]); gr.addColorStop(0.551, k[1]); gr.addColorStop(1, k[1]); g.fillStyle = gr; g.fillRect(0, 0, Wd, Ht); txt(c.club.toUpperCase(), c.club.length > 12 ? 40 : 56, Ht - 60); }
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 10; g.strokeRect(5, 5, Wd - 10, Ht - 10);
      return cvs;
    };
    return {
      stop() { live = false; cancelAnimationFrame(raf); try { renderer.dispose(); } catch (e) { /* gone */ } },
      plaque(what, c) { if (!plq) return false; if (plqTex) plqTex.dispose(); plqTex = new T.CanvasTexture(face(what, c)); plqTex.anisotropy = 4; plqMat.map = plqTex; plqMat.needsUpdate = true; plq.visible = true; flipT = (performance.now() - t0) / 1000; return true; },
      hidePlaque() { if (plq) plq.visible = false; },
      boost(v) { boostTo = v; },
    };
  }

const NATION_FULL = {ARG: 'Argentina',AUT: 'Austria',BEL: 'Belgium',BFA: 'Burkina Faso',BRA: 'Brazil',CAN: 'Canada',CIV: 'Ivory Coast',CMR: 'Cameroon',COD: 'DR Congo',COL: 'Colombia',CRO: 'Croatia',CZE: 'Czechia',DEN: 'Denmark',ECU: 'Ecuador',EGY: 'Egypt',ENG: 'England',ESP: 'Spain',FRA: 'France',GAB: 'Gabon',GAM: 'Gambia',GEO: 'Georgia',GER: 'Germany',GHA: 'Ghana',GRE: 'Greece',GUI: 'Guinea',HUN: 'Hungary',IRL: 'Ireland',ITA: 'Italy',JAM: 'Jamaica',JPN: 'Japan',KOR: 'South Korea',KVX: 'Kosovo',MAR: 'Morocco',MEX: 'Mexico',MOZ: 'Mozambique',NED: 'Netherlands',NGA: 'Nigeria',NIR: 'Northern Ireland',NOR: 'Norway',NZL: 'New Zealand',POL: 'Poland',POR: 'Portugal',RUS: 'Russia',SCO: 'Scotland',SEN: 'Senegal',SRB: 'Serbia',SUI: 'Switzerland',SVK: 'Slovakia',SVN: 'Slovenia',SWE: 'Sweden',TUR: 'Turkey',UKR: 'Ukraine',URU: 'Uruguay',USA: 'United States',UZB: 'Uzbekistan',WAL: 'Wales'};
  const POS_FULL = { GK: 'Goalkeeper', CB: 'Centre-back', LB: 'Left-back', RB: 'Right-back', LWB: 'Left wing-back', RWB: 'Right wing-back', CDM: 'Defensive midfielder', CM: 'Central midfielder', CAM: 'Attacking midfielder', LM: 'Left midfielder', RM: 'Right midfielder', LW: 'Left winger', RW: 'Right winger', CF: 'Second striker', ST: 'Striker' };
  function walkout(res) {
    closeModal();
    const c = res.best;
    {      // v456 (JODIO): every special card gets his own film; with the opening before it, 40 seconds or more
      const def = Packs.PACKS[res.packId] || {}, sp = c && (c.promo === 'pfty' || TPR[c.promo] || /^(bdor|award|fstar|clpromo|toty|tots|icon|hero)$/.test(c.promo || '')), pre = c && (c.promo === 'pfty' && def.tier === 'pfty' ? (c.rating >= 93 ? 30 : 22) : TPR[c.promo] && def.tier === 'toty' ? (c.rating >= 93 || c.legend ? 23 : 15) : 7);
      if (sp && RUT.TOTYFX && RUT.TOTYFX.film) { const nx = () => revealPack(res, Packs.PACKS[res.packId]); try { if (RUT.TOTYFX.film(res, cardHTML, nx, pre)) return; } catch (e) { console.warn('film', e); } } }
    if (c && TPR[c.promo] && RUT.TOTYFX) return RUT.TOTYFX.walkout(res, cardHTML, () => revealPack(res, Packs.PACKS[res.packId]));
    if (c && c.promo === 'pfty' && RUT.PFTY) return RUT.PFTY.walkout(res, cardHTML, () => revealPack(res, Packs.PACKS[res.packId]));   // v409: the PFTY walkout
    const el = document.createElement('div');
    el.className = 'walkout';
    const glKind = c.promo === 'fstar' ? null : (c.promo === 'bdor' || c.promo === 'award' || (res.packId === 'bdor' || res.packId === 'bdorg')) ? 'bdor' : (c.promo === 'clpromo' || c.cl) ? 'cl' : null;   // v160: the Ballon d'Or and Champions League cards are revealed on a 3D trophy
    el.innerHTML = `${glKind ? '<canvas class="pfx-gl"></canvas>' : ''}<canvas class="fw"></canvas><div class="stage"></div><p class="dim" style="position:absolute;bottom:20px;z-index:2">click to skip</p>`;
    if (glKind) el.classList.add('gl', 'wo-' + glKind);
    if (c.promo === 'fstar') el.classList.add('wo-fstar');
    document.body.appendChild(el);
    const stage = el.querySelector('.stage');
    let gl = null, sigStop = null;
    // pixel fireworks
    const cv = el.querySelector('canvas.fw'); cv.width = 200; cv.height = 112;
    const g = cv.getContext('2d'); const parts = [];
    const cols = c.promo === 'fstar' ? ['#ff6ad5', '#ffffff', '#b04cff'] : c.promo === 'bdor' || c.promo === 'award' ? ['#ffd04a', '#fff3c0', '#b8861b'] : c.rarity === 'promo' ? ['#ff5ad8', '#3cf2ff', '#ffffff'] : ['#ffe14a', '#ffffff', '#ff9a2a'];
    let alive = true;
    const burst = () => { const x = 20 + Math.random() * 160, y = 15 + Math.random() * 50; for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, s = 0.5 + Math.random() * 1.5; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 40 + Math.random() * 20, c: cols[i % cols.length] }); } };
    const loop = () => {
      if (!alive) return;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 200, 112);
      if (Math.random() < 0.08) burst();
      parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life--; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); });
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      requestAnimationFrame(loop);
    };
    loop();
    // v157: FC-style 3D reveal: a slab with real thickness flies out of the dark, spins into place under a light sweep; nation, then position coin, then club crest, then the card flips in
    const slab = (front, w, h, rad, inner) => `<div class="w3-slab" style="width:${w}px;height:${h}px">${Array.from({ length: 9 }, (_, n) => `<i class="w3-l" style="${front};border-radius:${rad};transform:translateZ(${-(n + 1) * 3}px);filter:brightness(${0.62 - n * 0.04})"></i>`).join('')}<i class="w3-f" style="${front};border-radius:${rad}">${inner || ''}</i></div>`;
    const flash = () => { el.classList.remove('w3-flash'); void el.offsetWidth; el.classList.add('w3-flash'); };
    el.querySelector('canvas.fw').insertAdjacentHTML('afterend', '<div class="w3-floor"></div><div class="w3-rays"></div><div class="w3-streak"></div>');
    const steps = [
      () => { flash(); if (gl && gl.plaque('nation', c)) { stage.innerHTML = `<div class="w3-capgl">${esc(c.nation)}</div>`; return; } stage.innerHTML = `<div class="w3 w3-in">${slab(flagCSS(c.nation), 300, 190, '6px')}<div class="w3-cap">${esc(c.nation)}</div></div>`; },
      () => { flash(); if (gl && gl.plaque('pos', c)) { stage.innerHTML = `<div class="w3-capgl">${esc(c.position)}</div>`; return; } stage.innerHTML = `<div class="w3 w3-in w3-spin">${slab('background:radial-gradient(circle at 35% 30%,#fff6c8,#f4c542 45%,#8a5f06)', 190, 190, '50%', `<b class="w3-pos">${esc(c.position)}</b>`)}<div class="w3-cap">${esc((c.altPositions || []).slice(0, 3).join(' · '))}</div></div>`; },
      () => { flash(); if (gl && gl.plaque('club', c)) { stage.innerHTML = `<div class="w3-capgl">${esc(c.club.toUpperCase())}</div>`; burst(); burst(); return; } stage.innerHTML = `<div class="w3 w3-in">${slab(clubCSS(c.club), 210, 210, '22%')}<div class="w3-cap">${esc(c.club.toUpperCase())}</div></div>`; burst(); burst(); },
      ...(DB.signatureFor(c) ? [() => { const sg = DB.signatureFor(c); el.classList.add('wo-' + sg.aura); stage.innerHTML = `<div class="big sigtxt" style="color:${sg.color}">${esc(sg.walkout)}</div>`; for (let k = 0; k < 6; k++) burst(); }] : []),
      ...(c.promo === 'bdor' ? [Object.assign(() => { el.classList.add('wo-bdor'); stage.innerHTML = `<div class="bdor-t"><div class="b1">THE WINNERS OF FOOTBALL</div><div class="b2">BALLON D'OR</div><div class="b3">${c.bdorRank <= 3 ? 'TOP 3 \u00b7 NOMINEE #' + c.bdorRank : c.bdorRank <= 10 ? 'TOP 10 \u00b7 NOMINEE #' + c.bdorRank : 'NOMINEE #' + c.bdorRank}</div></div>`; el.querySelector('canvas.fw').style.opacity = 1; for (let k = 0; k < 10; k++) setTimeout(burst, k * 200); }, { long: true })] : []),
      ...(c.promo === 'fstar' ? [Object.assign(() => { el.classList.add('wo-fstar'); stage.innerHTML = `<div class="fs-t"><div class="f1">THE NEXT GENERATION</div><div class="f2">FUTURE STAR</div><div class="f3">${esc(c.name.toUpperCase())} \u00b7 POTENTIAL ${c.pot || ''}</div></div>`; el.querySelector('canvas.fw').style.opacity = 1; for (let k = 0; k < 10; k++) setTimeout(burst, k * 200); }, { long: true })] : []),
      ...(c.name === 'Lionel Messi' ? [Object.assign(() => {   // v200 (JODIO): after THE GOAT, the commentary lines roll in over Argentina's stripes
        el.classList.add('wo-messi'); stage.innerHTML = '<div class="messi"><div class="m-stripes"></div><div class="m-l m1">ANKARA MESSI!</div><div class="m-l m2">ANKARA MESSI!! ANKARA MESSI!!!</div><div class="m-l m3">HERE COMES MESSI...</div><div class="m-10">10</div><div class="m-n">\u2605 LIONEL MESSI \u2605</div></div>';
        for (let k = 0; k < 20; k++) setTimeout(burst, 400 + k * 230); }, { long: true, dur: 5600 })] : []),
      ...(c.name === 'Cristiano Ronaldo' ? [Object.assign(() => { el.classList.add('wo-goat'); stage.innerHTML = '<div class="goat"><div class="goat-crown">\u265B</div><div class="goat-l1">THE</div><div class="goat-l2">GREATEST</div><div class="goat-l3">OF ALL TIME</div><div class="goat-n">CRISTIANO RONALDO \u00b7 CR7</div></div>'; for (let k = 0; k < 12; k++) setTimeout(burst, k * 180); }, { long: true })] : []),
      ...(RUT.PackScenes && RUT.PackScenes.isStar(c) && RUT.FigGL ? [Object.assign(() => { flash(); if (gl) gl.hidePlaque(); el.classList.add('wo-sig'); sigStop = RUT.PackScenes.signature(stage, c); }, { long: true, dur: 4300 })] : []),   // v416: the ~100 best-known players run, strike and celebrate their own way first
      () => { if (sigStop) { sigStop(); sigStop = null; } flash(); if (gl) { gl.hidePlaque(); gl.boost(1); } stage.innerHTML = `<div class="w3 w3-cardflip">${cardHTML(c)}</div><div class="big w3-name" style="font-size:14px">${esc(c.name.toUpperCase())}</div>`; burst(); burst(); burst(); for (let k = 0; k < 8; k++) setTimeout(burst, k * 160); },
    ];
    if (c.promo === 'fstar') {   // v368 (JODIO): the Future Star reveal has its own scouting-report scenes: nation orb, club shield, position diamond, each docking into a pink star-path bar
      el.insertAdjacentHTML('beforeend', '<div class="fsw-beam"></div><div class="fsw-bar"></div>');
      const bar = el.querySelector('.fsw-bar'), chip = (k, t) => bar.insertAdjacentHTML('beforeend', `<span class="fsw-chip"><small>${k}</small>${esc(t)}</span>`);
      const scene = (label, big, shape, k, t, extra) => Object.assign(() => { flash(); stage.innerHTML = `<div class="fsw"><div class="l">${label}</div>${shape}<div class="v">${esc(big)}</div>${extra || ''}</div>`; setTimeout(() => chip(k, t), 1500); burst(); burst(); }, { long: true, dur: 2500 });
      steps.splice(0, 3,
        scene('SCOUTING REPORT · HOME NATION', (NATION_FULL[c.nation] || c.nation).toUpperCase(), `<div class="orb" style="${flagCSS(c.nation)}"></div>`, 'NATION', NATION_FULL[c.nation] || c.nation),
        scene('SIGNED FOR THE FUTURE · CLUB', c.club.toUpperCase(), `<div class="shield" style="${clubCSS(c.club)}"></div>`, 'CLUB', c.club),
        scene('ON THE PITCH · POSITION', (POS_FULL[c.position] || c.position).toUpperCase(), `<div class="dia"><b>${esc(c.position)}</b></div>`, 'POSITION', c.position, `<div class="alt">${esc((c.altPositions || []).slice(0, 3).join(' · '))}</div>`));
    }
    let i = 0, timer;
    const next = () => { if (i < steps.length) { const st = steps[i++]; st(); timer = setTimeout(next, i === steps.length ? 2200 : st.long ? (st.dur || 3600) : 1300); } else finish(); };
    const finish = () => { if (!alive) return; alive = false; clearTimeout(timer); if (sigStop) sigStop(); if (gl) gl.stop(); el.remove(); revealPack(res); };
    el.addEventListener('click', finish);
    if (glKind && RUT.load3D) {
      let begun = false; const begin = () => { if (!begun && alive) { begun = true; next(); } };
      Promise.resolve(RUT.load3D()).then(() => { if (alive && window.THREE) { try { gl = packGL(el, glKind, { plaque: true }); } catch (e) { gl = null; if (window.console) console.warn('Reveal 3D failed', e); } } }).then(begin, begin);
      setTimeout(begin, 3500);
    } else next();
  }

  function revealPack(res, def) {
    render();
    const bd = def && def.tier === 'bdor';
    modal(`<h2>${bd ? '&#9733; BALLON D\'OR PACK &#9733;' : 'Pack contents'}</h2><div class="cards reveal-grid">${res.items.map((id, i) => `<div style="animation-delay:${i * 0.06}s">${cardHTML(State.card(id), { attrs: `data-act="player" data-item="${id}" style="animation-delay:${i * 0.07}s"` })}</div>`).join('')}</div>
      <div class="row mt"><button class="btn g" data-act="unassigned-all-club">Send all to Club</button><button class="btn c" data-act="nav-close" data-v="unassigned">Go to Unassigned</button></div>`, bd ? 'bdm' : '');
  }

  /* =============================== ACTIONS =============================== */
  const ACTIONS = {
    'sf-hire': el => { const m = SF().hire(el.dataset.id); if (m) toast(m, 'bad'); else toast('Coach hired.', 'good'); updateHeader(); render(); },
    'sf-watch': el => drillView(el.dataset.id),
    'sf-fire': el => { SF().fire(el.dataset.id); toast('Coach released.'); render(); },
    'sf-train': el => { const m = SF().start(el.dataset.id, el.dataset.area); if (m) toast(m, 'bad'); else toast('Session started: 5 minutes.', 'good'); render(); },
    'sf-auto': el => { const c = SF().S().coaches.find(x => x.id === el.dataset.id); if (!c) return; c.auto = !c.auto; if (c.auto && !c.act) SF().start(c.id, c.last || SF().poolOf(c.id).area); State.save(); render(); },
    'sf-head': el => { SF().S().head = el.dataset.id; State.save(); render(); },
    'sf-style': el => { const p = SF().poolOf(el.dataset.id); SF().applyStyle(p.style); toast('Setup: ' + SF().STYLES[p.style].n, 'good'); render(); },
    'sf-manage': () => { const s = SF().S(); s.manage = !s.manage; if (s.manage && s.head) SF().applyStyle(SF().poolOf(s.head).style); State.save(); render(); },
    'tt-run': () => ttRun(),
    'auto-run': () => { const n = $('#auto-n'), h = $('#auto-half'); if (n) AUTO.n = +n.value; if (h) AUTO.half = +h.value; autoRun(); },
    'auto-undo': () => { const p = AUTO.prev; if (!p) return; D().formation = p.form; D().squad.slots = p.slots.slice(); State.applyFormation(); D().tactics = p.tac; D().autoCoach = p.auto; D().tacMode = p.mode; State.save(); AUTO.prev = null; AUTO.res = null; toast('Old setup restored.', 'good'); render(); },
    nav: el => setView(el.dataset.v),
    tr: el => RUT.Trade.act(el.dataset.t, el.dataset.v),
    tk: el => { tkUi(); RUT.Tokens.act(el); },
    'nav-close': el => { closeModal(); setView(el.dataset.v); },
    close: () => closeModal(),
    'overlay-bg': (el, e) => { if (e.target === el) closeModal(); },
    reset: () => modal(`<h2>Reset your save?</h2><p class="dim">Your coins, players, packs, Evolutions, leagues, trophies and level start again like a new game. This cannot be undone.</p><p class="good">${State.rebirths() ? 'You keep Rebirth ' + State.rebirths() + ' and its +' + State.rebirths() * 20 + '% boost.' : 'If you had a rebirth, it would stay.'} Your club name and kit stay too.</p>
      <div class="row"><button class="btn r" data-act="reset-confirm">Reset save</button><button class="btn" data-act="close">Keep playing</button></div>`),
    rebirth: async () => { const q = State.rebirthInfo(); if (!q.ok) return; if (q.held) { toast('Finish or cancel your open trade first.', 'bad'); return; }
      if (!(await askYes('Your coins, players, packs, Evolutions, leagues, trophies and level all go back to zero. You keep your club name and kit. ' + (q.n ? '' : 'All money boosts go off (3x coins, weekend, the rest), so matches pay much less than now, opponents get 50% harder and every pack gets weaker. ') + 'The rebirth boost is then +' + (q.n + 1) * Math.round(State.RB_STEP * 100) + '%. This cannot be undone.', 'Yes, start again', true))) return;
      if (!State.rebirth()) return; App.results = []; setView('home'); updateHeader(); rbShow(State.rebirths()); },
    'reset-confirm': () => { closeModal(); if (!State.reset()) { toast('Finish or cancel your open trade first.', 'bad'); return; } App.results = []; setView('home'); updateHeader(); toast(State.rebirths() ? 'New game started. Rebirth ' + State.rebirths() + ' kept.' : 'New game started.', 'good'); },
    player: el => openPlayer(el.dataset.item),
    price: el => openPlayer(null, el.dataset.card),

    // unassigned / club item actions
    'to-club': el => { const r = State.moveToClub(el.dataset.item); toast(r.isValid ? 'Sent to club' : r.error, r.isValid ? 'good' : 'bad'); if (r.isValid) { closeModal(); render(); } },
    'to-storage': el => { const r = State.toSbcStorage(el.dataset.item); toast(r.isValid ? 'Stored in SBC Storage' : r.error, r.isValid ? 'good' : 'bad'); if (r.isValid) { closeModal(); render(); } },
    'role-pick': el => roleModal(el.dataset.item),
    'role-set': el => { State.setItemRole(el.dataset.item, el.dataset.role); toast(el.dataset.role ? 'Role: ' + RUT.ROLE_BY[el.dataset.role].name : 'Role: Auto', 'good'); closeModal(); if (App.view === 'squad') render(); openPlayer(el.dataset.item); },
    'tac-pt': el => { const t = clubTac(), k = el.dataset.k, d = +el.dataset.d, o = { a: t.a, m: t.m, d: t.d }; o[k] += d; const v = Engine.tacFix(o.a, o.m, o.d); if (v[0] !== o.a || v[1] !== o.m || v[2] !== o.d) { toast('A bar on 3 keeps the others at 2 or less, 6 points in all.', 'bad'); return; } D().tactics = { a: o.a, m: o.m, d: o.d, trait: t.trait }; D().tacMode = 'classic'; State.save(); render(); },
    'tac-trait': el => { const t = clubTac(); t.trait = t.trait === el.dataset.t ? '' : el.dataset.t; D().tacMode = 'classic'; State.save(); render(); },
    'tac-classic': () => { D().tacMode = 'classic'; State.save(); toast('Classic tactics active.', 'good'); render(); },
    'fc-preset': el => { const t = fcTac(), k = el.dataset.k, P = FCP()[k]; if (!P) return; if (k === 'x') { t.preset = 'x'; State.save(); render(); return; } Object.assign(t, fcFromPreset(k)); if (P.form && State.FORMS[P.form] && P.form !== State.formationKey()) State.setFormation(P.form); State.save(); toast('Preset: ' + P.name, 'good'); render(); },
    'fc-activate': () => { D().tacMode = 'fc'; State.save(); toast('FC 27 tactics active.', 'good'); render(); },
    'fc-role': el => fcRoleModal(+el.dataset.i),
    'fc-set': el => { const t = fcTac(), i = el.dataset.i; if (el.dataset.k) t.roles[i] = el.dataset.k; else delete t.roles[i]; D().tacMode = 'fc'; State.save(); closeModal(); const r = RUT.ROLE_BY[State.slotRole(+i)]; toast(r ? r.name + (r.focusName ? ' · ' + r.focusName : '') : 'Role reset', 'good'); render(); },
    'lab-run': () => labRun(),
    'lab-watch': () => { App.difficulty = LAB.opp; App.oppStyle = LAB.style; startMatch('watch'); },
    'tb-phase': el => { TB.phase = el.dataset.p; render(); },
    'tac-reset': () => { D().tactics = { a: 2, m: 2, d: 2, trait: clubTac().trait }; D().tacMode = 'classic'; State.save(); render(); },
    'sm-tog': el => { const on = el.getAttribute('aria-checked') !== 'true'; State.setMove('sm', el.dataset.card + '|' + el.dataset.k, on); swSet(el, on); },
    'lx-tog': el => { const on = el.getAttribute('aria-checked') !== 'true', m = State.movesOn(); if (on) delete m.lx[el.dataset.k]; else m.lx[el.dataset.k] = 1; State.save(); swSet(el, on); },
    'lk-tog': el => { const on = el.getAttribute('aria-checked') !== 'true'; State.setMove('lk', el.dataset.k, on); document.querySelectorAll(`[data-act="lk-tog"][data-k="${el.dataset.k}"]`).forEach(b => swSet(b, on)); },
    'sm-all': el => { const on = !!el.dataset.on; document.querySelectorAll('#modal-root [data-act="sm-tog"]').forEach(b => { State.setMove('sm', b.dataset.card + '|' + b.dataset.k, on); swSet(b, on); }); },
    'chem-style': el => { const r = State.setChemStyle(el.dataset.item, el.dataset.style); if (!r.isValid) toast(r.error, 'bad'); else openPlayer(el.dataset.item); },
    'quick-sell': el => {
      if (!Market.sellTake(1)) { toast(Market.sellMsg(), 'bad'); return; }
      const c = State.card(el.dataset.item), v = State.quickSellValue(c, D().items[el.dataset.item]);
      State.destroy(el.dataset.item); State.addCoins(v, 'Quick sold ' + c.name); closeModal(); toast('Quick sold ' + c.name + ' +' + fmt(v), 'good'); render();
    },
    'list-item': el => {
      const r = Market.list(el.dataset.item, $('#l-start').value, $('#l-bin').value, $('#l-dur').value);
      toast(r.msg, r.isValid ? 'good' : 'bad'); if (r.ok) { closeModal(); render(); }
    },
    'unassigned-all-club': () => { let dup = 0; D().unassigned.slice().forEach(id => { if (!State.moveToClub(id).isValid) dup++; }); closeModal(); toast(dup ? dup + ' duplicate(s) stayed in Unassigned (list, store or quick sell them)' : 'All items sent to club', dup ? '' : 'good'); render(); },
    'cst-open': () => {   // v504 (JODIO): from the Club, a chosen number of players of a chosen overall go to SBC Storage
      const st = D(), n = (st.sbcStorage || []).length;
      modal(`<h2>Club to SBC Storage</h2><p class="dim" style="font-size:8px;line-height:1.8">Players in your team, on your bench or in an Evolution stay in the Club. Storage holds 100 and has ${Math.max(0, 100 - n)} free.</p>
        <div class="row mt" style="flex-wrap:wrap;gap:8px"><label>How many <input id="cst-n" type="number" min="1" max="100" value="10" style="width:70px"></label>
          <label>Overall from <input id="cst-lo" type="number" min="1" max="99" value="1" style="width:60px"></label><label>to <input id="cst-hi" type="number" min="1" max="99" value="83" style="width:60px"></label></div>
        <label class="row mt" style="font-size:9px"><input id="cst-sp" type="checkbox"> Also take special cards</label>
        <p id="cst-info" class="gold" style="font-size:9px"></p>
        <div class="row mt"><button class="btn p" data-act="cst-go">Move them</button>${n ? `<button class="btn" data-act="cst-back">Bring back all ${n} to Club</button>` : ''}<button class="btn" data-act="close">Cancel</button></div>`);
      const info = () => { const e = $('#cst-info'); if (e) { const p = clubToStorage(); e.textContent = p.fit.length + ' player(s) fit · ' + p.ids.length + ' will move'; } };
      ['#cst-n', '#cst-lo', '#cst-hi', '#cst-sp'].forEach(s => { const e = $(s); if (e) e.addEventListener('input', info); });
      info();
    },
    'cst-go': () => {
      const st = D(), { ids } = clubToStorage();
      if (!ids.length) { toast((st.sbcStorage || []).length >= 100 ? 'SBC Storage is full (100)' : 'No player fits that choice', 'bad'); return; }
      ids.forEach(id => { State.detach(id); st.sbcStorage.push(id); }); State.save(); closeModal(); render();
      toast('Moved ' + ids.length + ' to SBC Storage', 'good');
    },
    'cst-back': () => { const st = D(), ids = (st.sbcStorage || []).slice(); ids.forEach(id => State.moveToClub(id)); State.save(); closeModal(); render(); toast(ids.length + ' player(s) back in the Club', 'good'); },
    'stor-open': () => {   // v290 (JODIO): send all (or a chosen number of) Unassigned players to SBC Storage
      const n = D().unassigned.length, room = Math.max(0, 100 - (D().sbcStorage || []).length);
      if (!n) { toast('Unassigned is empty', 'bad'); return; }
      modal(`<h2>To SBC Storage</h2><p class="dim" style="font-size:8px;line-height:1.8">Moves Unassigned players (lowest rated first) into SBC Storage, where SBCs can use them. Storage holds 100 and has ${room} free.</p>
        <div class="row mt"><label>How many <input id="st-n" type="number" min="1" max="100" value="${Math.min(n, room)}" style="width:70px"></label><button class="btn p" data-act="stor-go">Move them</button><button class="btn" data-act="stor-all">All</button></div>`);
    },
    'stor-all': () => { const el = $('#st-n'); if (el) el.value = Math.min(D().unassigned.length, 100); ACTIONS['stor-go'](); },
    'stor-go': () => {
      const st = D(), room = 100 - (st.sbcStorage || []).length, want = Math.max(0, +($('#st-n') || {}).value || 0), k = Math.min(want, room, st.unassigned.length);
      if (!k) { toast(room <= 0 ? 'SBC Storage is full (100)' : 'Nothing to move', 'bad'); return; }
      const ids = st.unassigned.slice().sort((a, b) => State.card(a).rating - State.card(b).rating).slice(0, k);
      ids.forEach(id => { State.detach(id); st.sbcStorage.push(id); }); State.save(); closeModal();
      toast('Moved ' + k + ' to SBC Storage' + (want > k ? ' (storage full or fewer players)' : ''), 'good'); render();
    },
    'mq-open': () => mqOpen(),
    'bs-open': () => bsOpen(),
    'bs-go': () => {
      const ids = bsPick(Math.max(0, Math.min(500, +$('#bs-n').value || 0)), +$('#bs-r').value || 0, bsScope());
      if (!ids.length) { toast('No players match', 'bad'); return; }
      const total = ids.reduce((a, id) => a + bsValue(id), 0), sq = ids.filter(id => State.isInSquad(id)).length;
      const sell = () => { ids.forEach(id => State.destroy(id)); State.addCoins(total, 'Bulk sell'); State.save(); closeModal(); toast('Sold ' + ids.length + ' players for ' + fmt(total), 'good'); render(); };
      if (sq) { askYes(sq + ' of these players are in your squad or bench and will leave it. Sell anyway?', 'Sell anyway', true).then(ok => { if (ok) sell(); }); return; }
      sell();
    },
    'mq-go': () => {
      const ids = [...document.querySelectorAll('.mq-ck:checked')].map(e => e.dataset.item).filter(id => D().unassigned.includes(id));
      if (!ids.length) { toast('Tick up to ' + MQ_MAX + ' players first', 'bad'); return; }
      if (ids.length > MQ_MAX) { toast('Max ' + MQ_MAX + ' players per sale', 'bad'); return; }
      if (!State.canAfford(MQ_FEE)) { toast('The fee is ' + fmt(MQ_FEE) + ' coins', 'bad'); return; }
      let total = 0; ids.forEach(id => { total += mqValue(id); });
      State.addCoins(-MQ_FEE, 'Market quick sell fee'); ids.forEach(id => State.destroy(id));
      State.addCoins(total, 'Market quick sell'); State.save(); closeModal();
      toast('Sold ' + ids.length + ' for ' + fmt(total) + ' (fee ' + fmt(MQ_FEE) + ', net ' + fmt(total - MQ_FEE) + ')', total >= MQ_FEE ? 'good' : ''); render();
    },
    'unassigned-qs-bronze': () => {
      let total = 0, cut = 0; D().unassigned.slice().forEach(id => { const c = State.card(id); if (c.rating < 65) { if (!Market.sellTake(1)) { cut++; return; } total += State.quickSellValue(c, D().items[id]); State.destroy(id); } });
      if (total) State.addCoins(total, 'Bulk quick sell');
      toast(cut ? (total ? 'Quick sold for ' + fmt(total) + ', but ' : '') + 'daily sell limit reached, ' + cut + ' card(s) kept. Reset it in the Transfer Market.' : 'Quick sold for ' + fmt(total), cut && !total ? 'bad' : 'good'); render();
    },

    // squad
    'squad-slot': el => pickerModal(+el.dataset.slot, 'squad'),
    'squad-pick': el => {
      const sl = D().squad.slots, i = +el.dataset.slot, id = el.dataset.item, j = sl.indexOf(id);
      if (j >= 0 && D().swapPick) sl[j] = sl[i];
      sl[i] = id; State.save(); closeModal(); render();
    },
    'squad-remove': el => { D().squad.slots[+el.dataset.slot] = null; closeModal(); render(); },
    'squad-auto': () => { autoBuildSquad(); autoBench(); render(); toast('Best seven and subs selected', 'good'); },
    'bench-slot': el => benchPicker(+el.dataset.slot),
    'twice': el => { D().swapPick = !D().swapPick; State.save(); if (el.dataset.mode === 'bench') benchPicker(+el.dataset.slot); else pickerModal(+el.dataset.slot, 'squad'); },
    'bench-pick': el => { const b = D().squad.bench, i = +el.dataset.slot, j = b.indexOf(el.dataset.item); if (j >= 0 && D().swapPick) b[j] = b[i]; b[i] = el.dataset.item; State.save(); closeModal(); render(); },
    'bench-remove': el => { D().squad.bench[+el.dataset.slot] = null; closeModal(); render(); },
    'squad-clear': () => { D().squad.slots = new Array(State.XI).fill(null); render(); },

    // settings
    set: el => {
      const k = el.dataset.k, v = el.dataset.v;
      if (k === 'lang') { SET.lang = v; RUT.i18n.set(v); }
      else if (k === 'difficulty') App.difficulty = v;
      else if (k === 'halfSeconds') App.halfSeconds = +v;
      else if (k === 'pitch') App.pitch = v;
      else if (k === 'camera') { SET.camera = v; App.camMode = v; }
      else if (k === 'netq') { SET.netq = v; }
      else if (k === 'perf' || k === 'res') { SET[k] = v; try { localStorage.setItem(SETKEY, JSON.stringify(SET)); } catch (e) { /* ignore */ } location.reload(); return; }
      else if (k === 'net') { SET.net = v; try { RUT.Auth.cloud._db = undefined; if (v === 'online') RUT.Auth.cloud.schedule(); } catch (e) { /* ignore */ } toast(v === 'offline' ? 'Offline mode: progress stays on this device until you reconnect.' : 'Online mode is on. Cloud sync started.', 'good'); }
      else if (k === 'gfx') { try { localStorage.setItem('rut_gfx', v); } catch (e) { /* ignore */ } SET.gfx = v; }
      else SET[k] = v;
      saveSet(); render();
    },
    'cloud-sync': () => { try { RUT.Auth.cloud.force = true; RUT.Auth.cloud.last = null; RUT.Auth.cloud.schedule(); toast('Cloud sync started.', 'good'); setTimeout(() => { if (App.view === 'settings') render(); }, 4500); } catch (e) { toast('Cloud sync could not start.', 'bad'); } },

    // play
    diff: el => { App.difficulty = el.dataset.d; saveSet(); render(); },
    match: el => startMatch(el.dataset.mode),
    'lg-play': el => leagueMatch(+el.dataset.i, el.dataset.mode),
    'lg-po-ask': () => { const po = LG().playoff(); if (!po) return;
      modal(`<h1>PROMOTION PLAYOFF</h1><p>Pay <b>${fmt(po.cost)}</b> coins and play one knockout match against ${po.top5 ? 'the strongest League A1 team' : 'a League ' + po.next + ' club'} (extra time and penalties if needed). Win and you ${po.top5 ? 'unlock the Top 5 Leagues' : 'jump straight to ' + po.next}. Lose and the fee is gone.${po.top5 ? '' : ' If you win, your current ' + esc(D().league.code) + ' season is dropped.'}</p>
        <div class="row mt"><button class="btn y" data-act="lg-po-go" ${State.canAfford(po.cost) ? '' : 'disabled'}>Pay ${fmt(po.cost)} and play</button><button class="btn" data-act="close">Cancel</button></div>${State.canAfford(po.cost) ? '' : '<p class="bad">Not enough coins.</p>'}`); },
    'lg-po-go': () => { closeModal(); playoffMatch(); },
    'top5-pick': el => { if (!T5().pick(el.dataset.lg)) toast('Finish your current season first', 'bad'); render(); },
    't5-squad': el => { const q = T5().squad(el.dataset.n); if (!q) return; const row = x => `<div class="row between" style="font-size:8px;margin:2px 0"><span>${esc(x.name)}</span><span class="dim">${x.pos} · ${x.age}y</span><b>${x.ovr}</b></div>`; modal(`<h2>${esc(q.name)} <span class="dim" style="font-size:9px">${q.ovr} OVR · budget €${q.bud}M</span></h2><div class="grid cols-2"><div><h3>Starting XI</h3>${q.xi.map(row).join('')}</div><div><h3>Squad</h3>${q.bench.map(row).join('')}</div></div><div class="row mt"><button class="btn y" data-act="close">Close</button></div>`); },
    't5-play': el => top5Match(+el.dataset.i, +el.dataset.leg, el.dataset.mode),
    't5-next': () => { const o = T5().advance(); if (o) toast(`${T5().LGS[o.lg].name}: ${ord(o.rank)} place, +${fmt(o.reward.coins)} coins${Object.keys(o.reward.packs).length ? ' + ' + RUT.Quests.packText(o.reward.packs) : ''}`, 'good'); updateHeader(); render(); },
    't5-tab': el => { App.t5tab = el.dataset.t; render(); },
    'ucl-show': () => { if (State.matchCards().filter(Boolean).length < 8) { toast('Your team needs 8 players (7 and a keeper).', 'bad'); return; } uclTrophy({ coins: 0 }); },
    'ucl-skip': async () => { const C = T5().ucl; if (!C.canSkip()) return; if (!(await askYes('Pay ' + fmt(C.SKIP) + ' coins and go straight to the Round of 16? The coins are not given back if you lose.', 'Pay ' + fmt(C.SKIP)))) return; const r = C.skip(); if (!r.ok) { toast(r.msg, 'bad'); return; } toast('You are in the Round of 16!', 'good'); updateHeader(); render(); },
    'ucl-start': () => { T5().ucl.start(); State.save(); render(); },
    'ucl-quit': async () => { if (!(await askYes('Leave this Champions League season? Your progress in it is lost.', 'Leave', true))) return; T5().ucl.quit(); render(); },
    'ucl-play': el => uclMatch(el.dataset.mode),
    't5-change': () => { const R = T5().root(); R.cur = null; R.lg = null; State.save(); render(); },
    'q-tab': el => { App.questTab = el.dataset.t; render(); },
    'fr-add': async () => { const i = $('#fr-name'), msg = $('#fr-msg'); if (!i) return; if (msg) msg.textContent = 'Checking...'; const r = await RUT.Friends.add(i.value); if (r.ok) { toast(r.msg, 'good'); render(); } else if (msg) msg.textContent = r.msg; },
    'fr-remove': el => { if (RUT.Friends.remove(el.dataset.n)) render(); },
    'fr-invite': el => { App.inviteFriend = el.dataset.n; if (!onlineSquadReady()) autoBuildSquad(); onlineStartSession('host', Net ? Net.newCode() : ''); App.view = 'online'; render(); setTimeout(() => { const O = App.online; if (O && O.code) frCopy(el.dataset.n, O.code); }, 300); },
    'fr-copy': el => { const O = App.online; if (O && O.code) frCopy(el.dataset.n, O.code); else toast('Tap Invite to play first: it makes the game code.', 'bad'); },
    'fr-addopp': () => { const O = App.online, n = O && O.theirClub; if (n && RUT.Friends.addKnown(n)) { toast(n + ' added to friends.', 'good'); const b = $('#fr-addopp'); if (b) b.remove(); } },
    'agent-add': async el => { const a = RUT.Agents.find(el.dataset.agent); if (!a) return; const r = await RUT.Friends.add(a.tag); toast(r.msg, r.ok ? 'good' : 'bad'); if (r.ok) render(); },
    'agent-play': el => agentMatch(RUT.Agents.find(el.dataset.agent)),
    'agent-chat': el => { const a = RUT.Agents.find(el.dataset.agent); if (a) agentChat(a); },
    'agent-send': el => { const a = RUT.Agents.find(el.dataset.agent), inp = $('#agent-msg'); if (!a || !inp || !inp.value.trim()) return; const all = D().agentChats || (D().agentChats = {}), log = all[a.id] || (all[a.id] = []), text = inp.value.trim(); log.push({ me: 1, text, at: Date.now() }); if (log.length > 40) all[a.id] = log.slice(-40); State.save(); agentChat(a, true); setTimeout(() => { const cur = (D().agentChats || {})[a.id] || []; cur.push({ me: 0, text: RUT.Agents.reply(a, text), at: Date.now() }); if (cur.length > 40) D().agentChats[a.id] = cur.slice(-40); State.save(); if (document.getElementById('agent-chat-' + a.id)) agentChat(a, false); }, 650 + a.seed % 900); },
    'mom-play': el => { const m = RUT.Moments.get(el.dataset.id); if (!m) return; App.moment = m.id; aiChallenge('Moment: ' + m.name, m, 60, { after: x => { const r = RUT.Moments.finish(m.id, x); return r ? (r.ok ? `<p class="good">Moment complete!${r.first ? ' +' + fmt(r.coins) + ' coins' : ' (already done, no reward)'}</p>` : '<p class="bad">Moment not completed: ' + esc(m.desc) + (x.won || x.draw ? '' : ' (-' + fmt(chargeCoins(goalCut(m.coins), 'Moment lost')) + ' coins)') + '</p>') : ''; } }); },
    'sb-play': el => { const t = RUT.Battles.TIERS.find(x => x.id === el.dataset.t); if (!t) return; aiChallenge('Squad Battles: ' + t.name, t, 90, { after: x => { const r = RUT.Battles.result(t, Object.assign({}, x, { score: penScore(x) })); if (r.win) State.addCoins(t.coins, 'Squad Battles win'); return `<p class="gold">Squad Battles: +${r.pts} points${r.win ? ' and +' + fmt(t.coins) + ' coins' : ''}${(f => (f ? ', -' + fmt(f) + ' coins for the ' + (r.win ? 'goals against' : 'result and the goals against') : ''))((x.won || x.draw ? 0 : chargeCoins(goalCut(t.coins), 'Squad Battles defeat')) + chargeCoins(x.score[1] * goalCut(INCOME * 60 * EARN), 'Goals conceded'))} (this week ${RUT.Battles.state().pts})</p>`; } }); },
    'sb-claim': el => { const st = RUT.Battles.claim(+el.dataset.i); if (st) { toast('+' + fmt(st.coins) + ' coins' + (st.pack ? ' and a ' + st.pack + ' pack' : ''), 'good'); updateHeader(); render(); } },
    'so-start': el => soStart(el.dataset.fk === '1'),
    'kit-preset': el => { const K = kitsOf(), p = KIT_PRESETS[+el.dataset.i]; K.home = p.slice(); K.custom = true; State.save(); render(); },
    'kit-reset': () => { delete D().kits; State.save(); toast('Kit and stadium reset', 'good'); render(); },
    'mobile-hub-tab': el => {
      const tabs = App.mobileHubTabs || (App.mobileHubTabs = {});
      tabs[el.dataset.key] = Number(el.dataset.index);
      render();
      document.getElementById(el.id)?.focus();
    },
    'release-dismiss': () => {
      try { localStorage.setItem('rut_release_seen_' + window.RUT_VERSION, '1'); } catch (e) { /* storage unavailable */ }
      closeModal();
    },
    'hub-go': el => { if (el.dataset.train) { startTraining(); return; } if (el.dataset.mt) App.marketTab = el.dataset.mt; if (el.dataset.v === 'top5') App.t5tab = el.dataset.t5 || 'lg'; setView(el.dataset.v); },
    'camp-play': () => { const C = RUT.Camp; if (C.done()) return; const t = C.tier(), n = C.state().i + 1; aiChallenge('Campaign: match ' + n, t, 90, { after: x => { const o = C.result(x); if (!o) return ''; updateHeader(); return `<p class="gold">Campaign: +${o.p} points (${C.state().pts})</p>` + (o.pay ? `<p class="gold">Campaign finished! +${fmt(o.pay.coins)} coins${o.pay.pack ? ' and a ' + o.pay.pack + ' pack' : ''}</p>` : o.over ? '<p class="dim">Campaign finished, no prize this time. Start a new one.</p>' : ''); } }); },
    'camp-restart': () => { RUT.Camp.restart(); render(); },
    'scout-take': el => { const c = RUT.Scout.take(+el.dataset.i); if (c) { toast(c.name + ' signed. Find him in Unassigned.', 'good'); render(); updateHeader(); } },
    'scout-skip': () => { if (RUT.Scout.skip()) { toast('+3,800 coins', 'good'); updateHeader(); render(); } },
    'cup-enter': () => { const e = RUT.Cup.enter(); if (e) { toast(e, 'bad'); return; } updateHeader(); render(); },
    'cup-play': () => { const C = RUT.Cup, s = C.state(), r = C.ROUNDS[s.round]; if (!s.alive || !r) return; aiChallenge('Knockout Cup: ' + r.name, r, 90, { after: x => { const o = C.result(x); if (!o) return ''; updateHeader(); return o.won ? `<p class="gold">${o.champion ? 'YOU WON THE CUP! ' : 'Through! '}+${fmt(o.prize)} coins${o.pack ? ' and a gold pack' : ''}</p>` : '<p class="bad">Knocked out of the cup.</p>'; } }); },
    'ach-claim': el => { const a = RUT.Progress.claim(el.dataset.id); if (a) { toast('Achievement: ' + a.name + ' +' + a.coins.toLocaleString() + ' coins', 'good'); updateHeader(); render(); } },
    'q-claim': el => { const r = RUT.Quests.claim(el.dataset.id); toast(r.msg, r.ok ? 'good' : 'bad'); updateHeader(); render(); },
    'q-claimall': () => { const r = RUT.Quests.claimAll(); toast(r.n ? `Claimed ${r.n} quests: +${fmt(r.coins)} coins${Object.keys(r.packs).length ? ' + ' + RUT.Quests.packText(r.packs) : ''}` : 'Nothing to claim', r.n ? 'good' : 'bad'); updateHeader(); render(); },
    'lg-next': () => { const m = LG().advance(); if (m) { toast(m, 'good'); updateHeader(); } render(); },
    train: () => startTraining(),

    // online
    'qm-start': () => quickSearch(),
    'qm-cancel': () => quickCancel(),
    'qm-again': () => { const k = App.online && App.online.quick ? App.online.quick.kind : null, g = k ? App.online.quick.gm : null; if (App.online && App.online.session) App.online.session.close(); App.online = null; closeModal(); setView('online'); quickSearch(null, k, g); },
    'riv-play': el => { const k = el.dataset.k === 'champs' ? 'champs' : 'rivals'; if (k === 'champs' && !rivChampsOpen()) return; setView('online'); quickSearch(null, k); },
    'riv-gm': el => { SET.rivMode = el.dataset.g; saveSet(); render(); },
    'riv-ai': () => { const Q = App.quick; if (!Q || !Q.kind) return; clearTimeout(Q.ai); clearTimeout(Q.wide); if (Q.q) Q.q.close(); App.quick = null; rivalsAI(Q.kind, Q.gm); },
    'riv-claim': () => { const r = RV(), p = r.pending; if (!p) return; r.pending = null; const pc = Math.round(p.coins * State.weekendK()); State.addCoins(pc, 'Weekly Rivals and Champions rewards'); State.save(); toast('+' + fmt(pc) + ' coins claimed', 'good'); render(); },
    'on-host': () => onlineStartSession('host', Net ? Net.newCode() : ''),
    'dr-test': () => {
      let link; try { link = new Net.Direct(); } catch (e) { App.directTest = 'WebRTC is blocked here: ' + e.message; render(); return; }
      App.directTest = 'Testing...'; render();
      link.createInvite().then(() => { const r = link.report(); link.leave(); App.directTest = r.srflx ? 'OK: WebRTC works and a public address was found (' + r.srflx + '). Direct play should work across networks.' : r.host ? 'WebRTC works but no public address was found: direct play will only work between devices on the same wifi.' : 'WebRTC started but found no network address. Direct play will not work in this browser.'; render(); })
        .catch(e => { App.directTest = 'Direct connection is blocked here: ' + (e && e.message); render(); });
    },
    'dr-host': () => {
      let link; try { link = new Net.Direct(); } catch (e) { toast('Direct connection is blocked here: ' + e.message, 'bad'); return; }
      const R = App.direct = { role: 'host', link, mine: '', paste: '', busy: false, error: '', warn: '' }; render();
      link.createInvite().then(code => { if (App.direct === R) { R.mine = code; const r = link.report(); if (!r.srflx) R.warn = 'No public address found: this invite works between devices on the same wifi only.'; render(); } }).catch(e => { if (App.direct === R) { R.error = (e && e.message) || 'Could not create the invite'; render(); } });
    },
    'dr-join': () => { let link; try { link = new Net.Direct(); } catch (e) { toast('Direct connection is blocked here: ' + e.message, 'bad'); return; } App.direct = { role: 'guest', link, mine: '', paste: '', busy: false, error: '', warn: '' }; render(); },
    'dr-make-reply': () => {
      const R = App.direct; if (!R || R.busy) return; R.busy = true; R.error = ''; render();
      R.link.joinInvite(R.paste).then(code => { if (App.direct !== R) return; R.busy = false; R.mine = code; if (!R.link.report().srflx) R.warn = 'No public address found: this works between devices on the same wifi only.'; render(); return R.link.ready.then(() => { if (App.direct === R) { App.direct = null; onlineStartSession('guest', 'DIRECT', R.link); } }); })
        .catch(e => { if (App.direct === R) { R.busy = false; R.error = e.message; render(); } });
    },
    'dr-connect': () => {
      const R = App.direct; if (!R || R.busy || !R.mine) return; R.busy = true; R.error = ''; render();
      const timer = setTimeout(() => { if (App.direct === R && R.busy) { R.busy = false; R.error = 'Still not connected. Check the reply code is the newest one, and that your friend keeps their page open. Strict networks may block a direct link: try the game code instead.'; render(); } }, 25000);
      R.link.acceptReply(R.paste).then(() => { clearTimeout(timer); if (App.direct === R) { App.direct = null; onlineStartSession('host', 'DIRECT', R.link); } })
        .catch(e => { clearTimeout(timer); if (App.direct === R) { R.busy = false; R.error = e.message; render(); } });
    },
    'dr-copy': () => { const R = App.direct; if (!R || !R.mine) return; const ok = () => toast('Code copied', 'good'); try { navigator.clipboard.writeText(R.mine).then(ok, () => { const t = $('#dr-mine'); if (t) { t.select(); document.execCommand('copy'); ok(); } }); } catch (e) { const t = $('#dr-mine'); if (t) { t.select(); try { document.execCommand('copy'); ok(); } catch (x) { /* manual copy */ } } } },
    'dr-share': () => { const R = App.direct; if (!R || !R.mine) return; if (navigator.share) navigator.share({ title: 'FC RETRO 27', text: R.mine }).catch(() => {}); else ACTIONS['dr-copy'](); },
    'dr-cancel': () => { if (App.direct && App.direct.link) App.direct.link.leave(); App.direct = null; render(); },
    'on-mode': el => { SET.onlineMode = el.dataset.m === 'duel' ? 'duel' : 'club'; saveSet(); render(); },
    'on-pick': () => duelPicker(),
    'duel-pick': el => { SET.duelPick = el.dataset.card; saveSet(); closeModal(); render(); },
    'on-join': () => onlineStartSession('guest', ($('#on-code') || {}).value),
    'on-copy': () => {
      const O = App.online; if (!O) return; const t = O.code;
      const done = () => toast('Game code ' + t + ' copied', 'good');
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, () => toast('Code: ' + t)); return; } } catch (e) { /* fall through */ }
      toast('Code: ' + t);
    },
    'on-share': () => {
      const O = App.online; if (!O) return;
      const text = 'Play FC RETRO 27 with me: open the game, go to Play > Online Match > Join a game and enter the code ' + O.code;
      if (navigator.share) navigator.share({ title: 'FC RETRO 27', text }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Invite copied', 'good'), () => toast(text));
    },
    'on-rematch': el => {
      const O = App.online; if (!O || !O.session || !O.session.wantRematch()) { toast('The other player has left.', 'bad'); return; }
      el.disabled = true; el.textContent = 'Waiting for your opponent...';
    },
    'on-back': () => { if (App.online && App.online.session) App.online.session.close(); App.online = null; closeModal(); setView('online'); },
    'on-leave': () => { if (App.online && App.online.session) App.online.session.close(); App.online = null; render(); },
    'on-start': () => {
      const O = App.online; if (!O || !O.session) return;
      App.halfSeconds = +($('#on-half') || {}).value || App.halfSeconds; 
      O.session.start({ duel: duelMode(), seed: 1 + Math.floor(Math.random() * 2e9), half: App.halfSeconds, brain: gfxPref() === 'ultra' ? 'ultra' : 'std', phys: physCfg(), styles: [myTac(), ($('#on-sty-opp') || {}).value || 'balanced'] });
      onlineSet({ status: 'Starting...' });
    },
    // casual
    'cas-slot': el => casualPicker(+el.dataset.team, +el.dataset.slot),
    'cas-pick': el => { casualState().teams[+el.dataset.team].ids[+el.dataset.slot] = el.dataset.card; saveCasual(); closeModal(); render(); },
    'cas-empty': el => { casualState().teams[+el.dataset.team].ids[+el.dataset.slot] = null; saveCasual(); closeModal(); render(); },
    'cas-ctl': el => {
      const T = casualState().teams, i = +el.dataset.team, k = el.dataset.ctl, o = T[1 - i];
      if (k !== 'cpu' && o.ctl === k) o.ctl = T[i].ctl !== 'cpu' ? T[i].ctl : (k === 'p1' ? 'p2' : 'p1');   // one person per side
      T[i].ctl = k; saveCasual(); render();
    },
    'cas-auto': el => { casualState().teams[+el.dataset.team].ids = casualAuto(casualPool(), false); saveCasual(); render(); },
    'cas-random': el => { casualState().teams[+el.dataset.team].ids = casualAuto(casualPool().filter(c => c.rating >= 70), true); saveCasual(); render(); },
    'cas-club': el => {
      const ids = State.matchCards().map(c => (c ? c.id : null));
      casualState().teams[+el.dataset.team].ids = ids.map(id => (id && DB.get(id) ? id : null)); saveCasual(); render();
    },
    'cas-clear': el => { casualState().teams[+el.dataset.team].ids = new Array(8).fill(null); saveCasual(); render(); },
    'cas-swap': () => { const C = casualState(); C.teams.reverse(); saveCasual(); render(); },
    'cas-start': () => startCasual(),
    'cas-rematch': () => { closeModal(); startCasual(); },

    // market
    mtab: el => { App.marketTab = el.dataset.t; Market.clearWon(); render(); },
    msearch: () => { readFilters(); App.results = Market.search(App.filters).map(l => l.id); render(); },
    mreset: () => { App.filters = {}; App.results = []; render(); },
    mbuy: el => { const r = Market.buyNow(el.dataset.l); toast(r.msg, r.ok ? 'good' : 'bad'); render(); },
    mbid: el => { const r = Market.bid(el.dataset.l); toast(r.msg, r.ok ? 'good' : 'bad'); render(); },
    munwatch: el => { const r = Market.unwatch(el.dataset.l); if (!r.ok) toast(r.msg, 'bad'); render(); },
    munlist: el => { const r = Market.unlist(el.dataset.item); if (!r.ok) toast(r.msg, 'bad'); render(); },
    'mclear-sold': () => { Market.clearSold(); render(); },
    'search-card': el => { const c = DB.get(el.dataset.card); closeModal(); App.marketTab = 'search'; App.filters = { name: c.name }; App.results = Market.search(App.filters).map(l => l.id); setView('market'); },

    // SBC
    'sbc-open': el => { App.sbc = { id: el.dataset.id, slots: new Array(11).fill(null) }; setView('sbc-build'); },
    'sbc-slot': el => pickerModal(+el.dataset.slot, 'sbc'),
    'sbc-pick': el => { App.sbc.slots[+el.dataset.slot] = el.dataset.item; closeModal(); render(); },
    'sbc-remove': el => { App.sbc.slots[+el.dataset.slot] = null; closeModal(); render(); },
    'sbc-auto': () => {
      App.sbc.slots = SBC.autoFill(App.sbc.id, App.sbc.slots); const i = SBC.autoInfo() || {};
      if (!i.valid) toast('No squad from your club and SBC storage (starting XI included) meets every requirement. The closest try is placed.', 'bad');
      else if (i.xi) toast('Built a valid squad. ' + i.xi + ' of the players come from your starting XI: they are marked (XI) and burn if you submit. Press Clear to undo.', 'good');
      else toast('Built a valid squad from your club, unassigned items and SBC storage.', 'good');
      render(); },
    'sbc-xi': el => { App.sbcXI = !App.sbcXI; pickerModal(+el.dataset.slot, 'sbc'); },
    'sbc-clear': () => { App.sbc.slots = new Array(11).fill(null); render(); },
    'st-tab': el => { App.stTab = el.dataset.t; if (App.view !== 'store') setView('store'); else render(); },
    'ps-type': el => { PSHOP.type = el.dataset.t; if (App.view !== 'promoshop') setView('promoshop'); else render(); },
    'pst-tab': el => { App.pstTab = el.dataset.t; render(); },
    'pst-reset': () => { if (App.pstArm) { App.pstArm = false; D().pstats = {}; D().lastPS = null; State.save(); } else App.pstArm = true; render(); },
    'ps-buy': el => { const r = shopBuy(el.dataset.card, !!el.dataset.trade); toast(r.msg, r.ok ? 'good' : 'bad'); updateHeader(); render(); },
    'sell-reset': () => { const r = Market.sellReset(); toast(r.msg, r.ok ? 'good' : 'bad'); updateHeader(); render(); },
    'sbc-reset': () => { const r = SBC.resetDaily(); toast(r.msg, r.ok ? 'good' : 'bad'); updateHeader(); render(); },
    'sbc-submit': () => {
      const r = SBC.submit(App.sbc.id, App.sbc.slots);
      if (!r.isValid) { (r.errors || [r.msg]).slice(0, 3).forEach(e => toast(e, 'bad')); return; }
      toast(r.msg, 'good');
      App.sbc = null; setView('sbc');
      if (r.reward.type === 'pack') {
        modal(`<h1>SBC COMPLETE!</h1><p>Reward: <span class="gold">${esc(Packs.PACKS[r.reward.packId].name)}</span></p>
          <div class="row"><button class="btn y" data-act="open-pack" data-pack="${r.reward.packId}">Open now</button><button class="btn" data-act="close">Later</button></div>`);
      } else if (r.reward.itemId) {
        modal(`<h1>SBC COMPLETE!</h1><div class="row" style="justify-content:center">${cardHTML(State.card(r.reward.itemId))}</div>
          <p style="text-align:center">Your reward is waiting in Unassigned.</p><div class="row" style="justify-content:center"><button class="btn y" data-act="nav-close" data-v="unassigned">View</button></div>`);
      }
    },

    // evo
    'evo-pick': el => evoPicker(el.dataset.id),
    'evo-start': el => { const r = Evo.startEvo(el.dataset.id, el.dataset.item); toast(r.msg, r.ok ? 'good' : 'bad'); closeModal(); render(); },

    // store
    'mb-ask': () => { const id = mbItem(); if (!id) return; const pick = mbPick();
      modal(`<h1>MBAPPÉ EXCHANGE</h1><p>Your Kylian Mbappé card is removed for good and you get these 11 players (rating in brackets). One exchange per account.</p>
        <div class="row" style="flex-wrap:wrap;gap:6px">${pick.map(c => `<span class="dim" style="font-size:8px">${esc(c.name)} (${c.rating}, ${c.position})</span>`).join(' · ')}</div>
        <div class="row mt"><button class="btn y" data-act="mb-go">Trade</button><button class="btn" data-act="close">Cancel</button></div>`); },
    'mb-go': () => { const id = mbItem(); if (!id) { closeModal(); return; }
      const pick = mbPick(); State.destroy(id); pick.forEach(c => { const it = State.newItem(c.id, {}); D().unassigned.push(it.id); });
      D().mbTrade = true; State.log('Mbappé exchange: 11 players rated 87 received'); State.save(); closeModal(); toast('Traded Mbappé for 11 players rated 87. Check Unassigned.', 'good'); render(); },
    // v108 coach + recordings
    'coach-read': () => { const t = $('#co-text'); if (t) COACH.text = t.value; COACH.read = Coach.interpret(COACH.text); COACH.proof = null; render(); },
    'coach-ask': el => { COACH.text = el.dataset.t; COACH.read = Coach.interpret(COACH.text); COACH.proof = null; render(); },
    'coach-test': () => coachTest(),
    'coach-apply': () => {
      const R = COACH.read; if (!R || !R.items.length) return; const K = Coach.merge(R.items);
      D().coach = { text: COACH.text, on: true, knobs: K, items: R.items.map(i => ({ id: i.id, name: i.name })), at: Date.now() };
      if (R.form && State.formationKey() !== R.form && (State.FORMS[R.form])) { State.setFormation(R.form); toast('Formation: ' + State.FORMS[R.form].name, 'good'); }
      State.save(); toast('The coach is on. Your matches now follow the instruction.', 'good'); render();
    },
    'pl-clips': el => playerClips(el.dataset.n),
    'pl-improve': el => playerModal(el.dataset.n),
    'pl-role': el => { State.setItemRole(el.dataset.item, el.dataset.role); toast('Role set: ' + RUT.ROLE_BY[el.dataset.role].name, 'good'); playerModal(el.dataset.n); },
    'pl-ask': el => { closeModal(); COACH.text = el.dataset.t; COACH.read = Coach.interpret(COACH.text); COACH.proof = null; setView('coach'); },
    'pb-act': el => { const k = el.dataset.k, last = pbLast(); if (last && last.act === 'shoot') return; const from = last ? last.to : PB.sel; if (from == null) { toast('Click the player who starts the play first.', 'bad'); return; } if (PB.steps.length >= 4) { toast('Four steps at most.', 'bad'); return; } if (k === 'shoot') { PB.steps.push({ from, act: 'shoot' }); PB.pend = null; PB.res = null; PB.vars = null; } else PB.pend = PB.pend === k ? null : k; rerender(); },
    'pb-undo': () => { PB.steps.pop(); PB.pend = null; PB.res = null; PB.vars = null; if (!PB.steps.length) PB.sel = PB.sel; rerender(); },
    'pb-clear': () => { PB.steps = []; PB.pend = null; PB.res = null; PB.vars = null; PB.editId = null; rerender(); },
    'pb-reset': () => { pbReset(true); rerender(); },
    'pb-run': () => pbRun(),
    'pb-vars': () => pbVars(),
    'pb-prove': () => pbProve(),
    'pb-apply': el => { const i = +el.dataset.i; PB.steps[i] = Object.assign({}, PB.steps[i], { act: el.dataset.k }); PB.res = null; PB.vars = null; rerender(); toast('Step ' + (i + 1) + ' is now ' + PB_ACTS[el.dataset.k][0].toLowerCase() + '. Run the simulations to confirm.', 'good'); },
    'pb-save': () => {
      if (!PB.steps.length) return; const d = D(); d.plays = d.plays || [];
      const nm = (PB.name || '').trim() || 'Play ' + (d.plays.length + 1), r = PB.res && !PB.res.stale ? { overall: PB.res.overall, rL: PB.res.rL, rT: PB.res.rT, n: PB.res.n, level: PB.res.level } : null;
      const ex = PB.editId && d.plays.find(x => x.id === PB.editId);
      if (ex) { Object.assign(ex, { name: nm, mine: PB.mine.map(q => q.slice()), opp: PB.opp.map(q => q.slice()), steps: PB.steps.map(x => Object.assign({}, x)), res: r || ex.res, live: r ? { n: 0, ok: 0 } : ex.live }); }
      else { if (d.plays.length >= 8) { toast('Eight saved plays at most: delete one first.', 'bad'); return; } d.plays.push({ id: 'p' + Date.now().toString(36), name: nm, mine: PB.mine.map(q => q.slice()), opp: PB.opp.map(q => q.slice()), steps: PB.steps.map(x => Object.assign({}, x)), res: r, live: { n: 0, ok: 0 }, on: !!r }); PB.editId = d.plays[d.plays.length - 1].id; }
      State.save(); toast(r ? 'Saved. The computer will use it when it plays your team.' : 'Saved, but not simulated yet: run the simulations, then save again so the team can use it.', r ? 'good' : ''); rerender();
    },
    'pb-use': el => { const pl = (D().plays || []).find(x => x.id === el.dataset.id); if (!pl) return; if (!pl.on && !pl.res) { toast('Run the simulations on this play and save it first.', 'bad'); return; } pl.on = !pl.on; State.save(); rerender(); },
    'pb-del': el => { D().plays = (D().plays || []).filter(x => x.id !== el.dataset.id); if (PB.editId === el.dataset.id) PB.editId = null; State.save(); rerender(); },
    'pb-load': el => { const pl = (D().plays || []).find(x => x.id === el.dataset.id); if (!pl) return; PB.mine = pl.mine.map(q => q.slice()); PB.opp = (pl.opp || Engine.BOARD_OPP).map(q => q.slice()); PB.steps = pl.steps.map(x => Object.assign({}, x)); PB.name = pl.name; PB.editId = pl.id; PB.sel = pl.steps[0].from; PB.pend = null; PB.res = null; PB.vars = null; rerender(); window.scrollTo(0, 0); },
    'acc-site': async el => { const x = SITES.find(q => q.k === el.dataset.k); if (!x || !x.url) return;
      try { const code = await RUT.Auth.exportCode(''), url = x.url + '#rut=' + encodeURIComponent(code); let ok = false;
        if (x.k === 'claude') { try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { const ta = document.createElement('textarea'); ta.value = code; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); } }
        const w = window.open(url, '_blank', 'noopener');
        toast(x.k === 'claude' ? (ok ? 'Club copied. On the Claude page press Paste my club code.' : 'Use Settings > Account > Copy my club code, then press Paste my club code on the Claude page.') : w ? 'Opening your club on ' + x.name + '...' : 'Pop-up blocked: allow pop-ups and press it again.', ok || x.k !== 'claude' ? 'good' : 'bad');
      } catch (e) { toast(e.message, 'bad'); } },
    'acc-lovable': async () => { try { const url = 'https://retro-charm-site.lovable.app/#rut=' + encodeURIComponent(await RUT.Auth.exportCode('')), w = window.open(url, '_blank', 'noopener');
      const ta = $('#acc-code'), box = $('#acc-code-box'); ta.value = url; box.hidden = false; ta.focus(); ta.select();
      toast(w ? 'Opening your club on Lovable...' : 'Copy this link and open it in your browser: it logs you in on Lovable.', 'good'); } catch (e) { toast(e.message, 'bad'); } },
    'acc-restore': async () => { try { await RUT.Auth.restoreBackup(); toast('Previous save restored.', 'good'); setTimeout(() => location.reload(), 800); } catch (e) { toast(e.message, 'bad'); } },
    'acc-main': async el => { try { await RUT.Auth.setMain(el.dataset.v); toast(el.dataset.v ? 'Main site set: its save always wins now.' : 'No main site: the newest save wins.', 'good'); render(); } catch (e) { toast(e.message, 'bad'); } },
    'acc-code': async () => { try { State.save(true); const mk = RUT.Auth.exportCode(''); let ok = false;      // v424: the clipboard gets a promise, because phones only allow copying straight from the tap
      try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': mk.then(c => new Blob([c], { type: 'text/plain' })) })]); ok = true; } } catch (e) { ok = false; }
      const code = await mk, ta = $('#acc-code'), box = $('#acc-code-box'); if (!ok) { try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { ok = false; } } if (ta) { ta.value = code; box.hidden = false; if (!ok) { ta.focus(); ta.select(); ta.setSelectionRange(0, code.length); } }
      toast(ok ? 'Club code copied. Open the game on the other site and press Paste my club code.' : 'Your code is in the box: press Copy, then paste it on the other site.', 'good'); } catch (e) { toast(e.message, 'bad'); } },
    'acc-in': () => bringClub(($('#acc-in') || {}).value || ''),
    'acc-copy': async () => { const ta = $('#acc-code'); if (!ta || !ta.value) return; ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; } if (!ok) { try { await navigator.clipboard.writeText(ta.value); ok = true; } catch (e) { ok = false; } } toast(ok ? 'Copied.' : 'Select the text and copy it by hand (Ctrl+C).', ok ? 'good' : 'bad'); },
    'acc-rename': async () => { const nn = ($('#acc-new') || {}).value || ''; try { const a = await RUT.Auth.rename(nn); toast('Club renamed to ' + a.name, 'good'); render(); } catch (e) { toast(e.message, 'bad'); } },
    'acc-delete': async () => {
      if (!(await askYes('Delete ' + (RUT.Auth.user ? RUT.Auth.user.name : 'this club') + ' for good? Its players, coins and save are removed on this device and in the cloud. This cannot be undone.', 'Delete my account', true))) return;
      try { await RUT.Auth.remove(); toast('Account deleted.', 'good'); setTimeout(() => location.reload(), 600); } catch (e) { toast(e.message, 'bad'); } },
    'acc-export': async () => { const pw = ''; try { const txt = await RUT.Auth.exportAccount(pw); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'retro-ut-99-' + RUT.Auth.user.id.replace(/[^\w-]+/g, '_') + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Transfer file saved. Import it on the other device.', 'good'); } catch (e) { toast(e.message, 'bad'); } },
    'ord-clear': () => { D().squad.slots.forEach(id => { if (id && D().items[id]) delete D().items[id].order; }); State.save(); toast('All orders cleared.', 'good'); rerender(); },
    'coach-auto': () => { D().autoCoach = !D().autoCoach; State.save(); toast(D().autoCoach ? 'Auto coach on: it will change your tactic during your matches.' : 'Auto coach off.'); render(); },
    'coach-off': () => { if (D().coach) D().coach.on = false; State.save(); toast('Coach off: back to your plain tactic (a formation change stays; change it in Squad).'); render(); },
    'digest-play': el => playDigest(el.dataset.id),
    'rec-reel': el => playReel(el.dataset.id),
    'rec-clip': el => playReel(el.dataset.id, +el.dataset.i),
    'rec-del': el => { Rec.del(el.dataset.id).then(() => { COACH.recs = null; if (App.view === 'coach') render(); }); },
    'pick-open': () => pickScreen(),
    'open-pack': el => { closeModal(); openPack(el.dataset.pack, false); },
    'buy-pack': el => openPack(el.dataset.pack, true),
  };
  App.actions = ACTIONS;

  document.addEventListener('input', e => { if (e.target && e.target.id === 'dr-paste' && App.direct) App.direct.paste = e.target.value; });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'on-code') ACTIONS['on-join'](e.target, e); });
  document.addEventListener('click', e => {
    if (e.target.closest('#mnav-more')) { $('#tabs').classList.toggle('open'); window.scrollTo(0, 0); return; }
    if (e.target.closest('#burger')) { $('#tabs').classList.toggle('open'); return; }
    const tab = e.target.closest('#tabs button');
    if (tab && tab.dataset.train) { $('#tabs').classList.remove('open'); startTraining(); return; }
    if (tab) { if (tab.dataset.mt) App.marketTab = tab.dataset.mt; if (tab.dataset.view === 'top5') App.t5tab = tab.dataset.t5 || 'lg'; $('#tabs').classList.remove('open'); setView(tab.dataset.view); return; }
    const sg = e.target.closest('a.site-go');
    if (sg) { toast(sg.dataset.ready ? 'Opening your club on Vercel in a new tab...' : 'Opening Vercel. If your club is not there, use Settings > Account > Copy my club code.', 'good'); return; }   // v222: the browser follows the link itself
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACTIONS[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    // an inner action (e.g. a card in the modal) must not also trigger the overlay close
    if (el.dataset.act !== 'overlay-bg') e.stopPropagation();
    try { fn(el, e); } catch (err) { toast('Something went wrong: ' + ((err && err.message) || err), 'bad'); if (window.console) console.error(err); }   // never fail silently
  });

  /* ============================== MAIN LOOP ============================== */
  let marketOwed = 0;                                                  // v105: ticks skipped during a match (the tick costs a few ms: a hitch mid-play), caught up after it
  function marketTick() {
    if (App.match) { marketOwed = Math.min(marketOwed + 1, 12); return; }
    let notes = [];
    for (let i = 0; i < marketOwed; i++) notes = notes.concat(Market.tick(true));
    marketOwed = 0;
    notes = notes.concat(Market.tick());
    notes.slice(0, 4).forEach(n => toast(n, /SOLD|Won/.test(n) ? 'good' : /Outbid|did not/.test(n) ? 'bad' : ''));
    updateHeader();
    // live-refresh only the parts that don't hold user input
    if (App.view === 'market' && !App.match && !$('#modal-root').children.length) {
      if (App.marketTab === 'search') { const r = $('#mresults'); if (r) r.innerHTML = resultsHTML(); }
      else render();
    }
  }

  function boot() {
    if (SET.lang === 'fr') RUT.i18n.set('fr');
    State.load();
    if (RUT.Auth && RUT.Auth.user && D().clubName !== RUT.Auth.user.name) D().clubName = RUT.Auth.user.name;   // the club is named after the account
    if (!D().aw198) { D().aw198 = 1; const ids = Object.keys(D().items).filter(id => (D().items[id].promo || {}).type === 'award'); ids.forEach(id => State.destroy(id)); if (ids.length) State.save(); }   // v198 (JODIO): the first award cards (wrong winners) are removed
    Market.init();
    if (RUT.WelcomeGift && RUT.WelcomeGift.grant()) setTimeout(() => toast("Your one-time gift: 11 special players rated 89–92 are in your Club.", "good"), 1000);
    // v140 (JODIO): every club named like "FC Barcelone" gets one CL Doué card, once (checked on every login so accounts made later are covered too)
    try {
      const nm = String(D().clubName || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
      const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i].concat(Array(b.length).fill(0))); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
      const barca = nm.length >= 5 && (/barcelon|barcelo|barsa|barca/.test(nm) || lev(nm, 'fcbarcelone') <= 3 || lev(nm, 'fcbarcelona') <= 3);
      const g = D().gifts || (D().gifts = {});
      if (barca && !g.doueFCB) {
        const base = RUT.DB.players.find(c => !c.promo && c.name === 'Désiré Doué'), card = base && RUT.DB.registerPromo(base.id, 'clpromo', 4);
        if (card) { const it = State.newItem(card.id, { promo: { baseId: base.id, type: 'clpromo', boost: 4 } }); D().club.push(it.id); g.doueFCB = 1; setTimeout(() => toast('Gift for FC Barcelone: a Champions League Doué card is in your club', 'good'), 800); }
      }
    } catch (e) { console.warn('gift failed', e); }
    if (RUT.Quests) RUT.Quests.notify = msg => toast(msg, 'good');
    const releaseKey = 'rut_release_seen_' + window.RUT_VERSION;
    let releaseSeen = false;
    try { releaseSeen = localStorage.getItem(releaseKey) === '1'; } catch (e) { /* show once this session */ }
    if (!releaseSeen) {
      const releaseTimer = setInterval(() => {
        if (App.match || document.querySelector('#modal-root .modal') || document.getElementById('fcr-intro')) return;
        clearInterval(releaseTimer);
        modal(`<h1>What's new</h1><p class="gold">FC RETRO 27 · Version ${window.RUT_VERSION}</p>
          ${updHTML(UPDATES[0])}<p class="dim">Everything older is in MORE, Update log.</p>
          <button class="btn y" data-act="release-dismiss">Let's play</button>`);
      }, 1000);
    }

    State.save();
    render();
    if (RUT.Hourly) RUT.Hourly.start({ match: () => App.match, toast, changed: () => { if ((App.view === 'home' || App.view === 'store') && !App.match && !document.querySelector('#modal-root .modal')) render(); } });
    if (D().seven444) { delete D().seven444; State.save(); setTimeout(() => toast('7v7 now means seven players and a keeper, so your team has one more man. Check him in Squad.', 'good'), 5200); }
    if (D().vit437) { const g = D().vit437; delete D().vit437; State.save(); setTimeout(() => toast('Your 97 Vitinha was removed. You got ' + g.join(' and ') + ' instead.', 'good'), 3500); }
    if (D().pftyTaken) { const n = D().pftyTaken; delete D().pftyTaken; State.save(); setTimeout(() => toast(n + ' Players of the Year card' + (n > 1 ? 's' : '') + ' from the old SBCs removed. The SBCs are open again with stricter rules.', 'bad'), 3500); }
    setInterval(marketTick, Market.TICK_MS);
    if (RUT.Staff) RUT.Staff.onManage = id => RUT.Staff.applyStyle(RUT.Staff.poolOf(id).style);
    sfTick(); setInterval(sfTick, 1000);
    window.addEventListener('beforeunload', () => State.save());
    let seen = true; try { seen = !!localStorage.getItem('retro_ut_99_seen' + (RUT.Auth ? RUT.Auth.ns : '')); } catch (e) { /* storage blocked */ }
    if (!seen) {
      try { localStorage.setItem('retro_ut_99_seen' + (RUT.Auth ? RUT.Auth.ns : ''), '1'); } catch (e) { /* ignore */ }
      modal(`<h1>WELCOME TO FC RETRO 27</h1>
        <p>You start with <span class="gold">${fmt(D().coins)} coins</span>, a starter XI and a Starter Pack. Open it, build your XI, then climb the League from C3 to A1.</p>
        <p class="dim" style="font-size:8px">Ratings for the 150 headline players are estimates (FC 27 ratings aren't public). Everything saves to your browser's LocalStorage.</p>
        <div class="row"><button class="btn y" data-act="open-pack" data-pack="starter">Open your Starter Pack</button><button class="btn" data-act="close">Later</button></div>`);
    }
  }
  RUT.Arcade.install({ VIEWS, App, D, cardHTML });   // v400: the Arcade menu takes over Home and the four place pages (js/arcade.js)
  const lo = document.getElementById('btn-logout');
  if (lo) lo.addEventListener('click', () => { State.save(); RUT.Auth.logout(); location.reload(); });
  RUT.Auth.gate(boot);
})();

/* v164: cards tilt toward the mouse in 3D and their gloss follows it */
(function () {
  let last = null;
  document.addEventListener('pointermove', e => {
    const c = e.target && e.target.closest && (e.target.closest('.c3d') || e.target.closest('.card.pxc'));
    if (last && last !== c) { last.style.removeProperty('--rx'); last.style.removeProperty('--ry'); last = null; }
    if (!c || e.pointerType === 'touch') return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--ry', ((x - 0.5) * 40).toFixed(1) + 'deg'); c.style.setProperty('--rx', ((0.5 - y) * 28).toFixed(1) + 'deg');
    c.style.setProperty('--mx', (x * 100).toFixed(0) + '%'); c.style.setProperty('--my', (y * 100).toFixed(0) + '%');
    last = c;
  }, { passive: true });
})();
