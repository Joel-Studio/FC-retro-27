/* =============================================================================
 * arcade-screens.js  —  v401 (JODIO): the Arcade look for every screen that
 * opens from a menu button (Store, Market, Squad, Moments, Quests, ...)
 * -----------------------------------------------------------------------------
 * main.js still builds each screen (its buttons and data are untouched). After
 * every render it calls dress(view), which
 *   - puts a title banner on top: BACK button, pixel icon, title, one line about
 *     the screen, live chips (coins, stars, rating ...) and a small animated
 *     pixel scene that belongs to that screen,
 *   - tags #view with data-ax-v="<view>" and --sx (the colour of that screen),
 *     which css/arcade-screens.css uses to restyle panels, buttons, tabs,
 *     tables, inputs and bars in the same pixel look as the home menu.
 * Home and the four place pages are left alone (js/arcade.js draws those).
 * Motion stops with ?nofx=1 or the system "reduce motion" setting.
 * ========================================================================== */
(function () {
  'use strict';
  window.RUT = window.RUT || {};

  /* ------------------------------ icons -------------------------------- */
  // 8x8 bitmaps, '#' is a pixel
  const BM = {
    ball: ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'],
    play: ['#.......', '###.....', '#####...', '#######.', '#######.', '#####...', '###.....', '#.......'],
    pack: ['#.#.#.#.', '########', '#..##..#', '#.####.#', '#.####.#', '#..##..#', '########', '#.#.#.#.'],
    coin: ['..####..', '.######.', '##.##.##', '##.##.##', '##.##.##', '##.##.##', '.######.', '..####..'],
    bars: ['......##', '......##', '....####', '....####', '..######', '..######', '########', '########'],
    shirt: ['##....##', '########', '########', '#.####.#', '..####..', '..####..', '..####..', '..####..'],
    board: ['########', '#......#', '#.#..#.#', '#..##..#', '#..##..#', '#.#..#.#', '#......#', '########'],
    cards: ['.####...', '.#..#...', '.#.#####', '.#.#...#', '.###...#', '...#...#', '...#...#', '...#####'],
    box: ['########', '#......#', '########', '.#....#.', '.#.##.#.', '.#....#.', '.######.', '........'],
    up: ['...##...', '..####..', '.######.', '########', '..####..', '..####..', '..####..', '..####..'],
    star: ['...##...', '...##...', '########', '.######.', '..####..', '..####..', '.##..##.', '.#....#.'],
    grid: ['###.###.', '###.###.', '###.###.', '........', '###.###.', '###.###.', '###.###.', '........'],
    person: ['..####..', '..####..', '..####..', '...##...', '.######.', '########', '########', '########'],
    flag: ['.####...', '.#####..', '.######.', '.#####..', '.####...', '.#......', '.#......', '.#......'],
    lens: ['.####...', '#....#..', '#....#..', '#....#..', '.####...', '....##..', '.....##.', '......##'],
    cup: ['########', '#.####.#', '#.####.#', '.######.', '..####..', '...##...', '..####..', '.######.'],
    blocks: ['####....', '####....', '####.###', '####.###', '....####', '....####', '........', '........'],
    table: ['########', '#......#', '########', '#.#.#.##', '########', '#.#.#.##', '########', '........'],
    crown: ['#..##..#', '##.##.##', '########', '########', '.######.', '.######.', '........', '........'],
    bracket: ['###.....', '..#.....', '..#####.', '..#...#.', '..#####.', '..#.....', '###.....', '........'],
    swords: ['#......#', '##....##', '.##..##.', '..####..', '..####..', '.##..##.', '##....##', '#......#'],
    net: ['########', '#.#.#.##', '########', '#.#.#.##', '########', '#......#', '#......#', '#......#'],
    globe: ['..####..', '.#.##.#.', '#..##..#', '########', '#..##..#', '.#.##.#.', '..####..', '........'],
    bolt: ['...###..', '..###...', '.###....', '######..', '..###...', '..##....', '.##.....', '.#......'],
    gear: ['...##...', '#.####.#', '.######.', '###..###', '###..###', '.######.', '#.####.#', '...##...'],
    book: ['#######.', '#.....#.', '#.###.#.', '#.....#.', '#.###.#.', '#.....#.', '#######.', '.#######'],
    gem: ['...##...', '..####..', '.######.', '########', '.######.', '..####..', '...##...', '........'],
    shield: ['########', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
    clip: ['..####..', '########', '#......#', '#.####.#', '#......#', '#.####.#', '#......#', '########'],
    home: ['...##...', '..####..', '.######.', '########', '##.##.##', '##.##.##', '##.##.##', '########'],
    back: ['...##...', '..###...', '.####...', '#####...', '.####...', '..###...', '...##...', '........'],
    spark: ['...#....', '...#....', '...#....', '#######.', '...#....', '...#....', '...#....', '........'],
  };
  const pathOf = rows => { let d = ''; rows.forEach((r, y) => { const m = r.match(/#+/g); if (!m) return; let x = 0; r.replace(/#+|\.+/g, s => { if (s[0] === '#') d += `M${x} ${y}h${s.length}v1h-${s.length}z`; x += s.length; return s; }); }); return d; };
  const PATH = {}; Object.keys(BM).forEach(k => { PATH[k] = pathOf(BM[k]); });
  const svg = (k, cls) => `<svg class="ax-ic${cls ? ' ' + cls : ''}" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${PATH[k] || PATH.ball}"/></svg>`;

  /* ------------------------ colours of the screens ---------------------- */
  const C = { cy: '#4DF3FF', pk: '#FF4FA3', ye: '#FFE45C', vi: '#9AA6FF', gr: '#5CFF9A', or: '#FFA23A', br: '#D08A4A', si: '#C9D2E0', wh: '#FFFFFF' };

  // scene pieces: [icon, colour, left %, size px, animation, delay s, lift px]
  const S = (i, c, x, w, a, d, b) => ({ i, c, x, w, a, d: d || 0, b: b == null ? 18 : b });

  const fmt = n => Math.round(n).toLocaleString('en-US');
  const chip = (l, v) => [l, String(v)];

  // title, icon, colour, one line, scene, chips (from the club data)
  const DEF = {
    play: { t: 'KICK OFF', i: 'play', c: C.cy, d: 'Choose your match and play.', sc: [S('ball', C.wh, 62, 40, 'slide', 0, 14), S('play', C.cy, 18, 44, 'bob', 0), S('star', C.ye, 84, 26, 'blink', .4, 70)] },
    casual: { t: 'CASUAL MATCH', i: 'ball', c: C.cy, d: 'Pick any two teams and play.', sc: [S('shirt', C.cy, 18, 44, 'bob', 0), S('ball', C.wh, 50, 34, 'slide', .2, 14), S('shirt', C.pk, 76, 44, 'bob', .5)] },
    online: { t: 'ONLINE MATCH', i: 'globe', c: C.cy, d: 'Quick match or invite a friend.', sc: [S('globe', C.cy, 50, 62, 'turn', 0, 24), S('person', C.ye, 14, 30, 'bob', .2), S('person', C.pk, 84, 30, 'bob', .6)] },
    rivals: { t: 'RIVALS', i: 'bolt', c: C.pk, d: 'Climb the divisions to the Champions.', sc: [S('bolt', C.ye, 30, 50, 'blink', 0, 24), S('bolt', C.pk, 62, 40, 'blink', .4, 30), S('crown', C.ye, 86, 34, 'bob', .2)] },
    league: { t: 'LEAGUE', i: 'table', c: C.ye, d: 'Your season table and fixtures.', sc: [S('table', C.ye, 30, 58, 'bob', 0), S('cup', C.ye, 70, 44, 'bob', .4), S('star', C.cy, 90, 22, 'blink', .2, 60)] },
    top5: { t: 'TOP 5 LEAGUES', i: 'crown', c: C.vi, d: 'The Premier League, LaLiga, Serie A and more.', sc: [S('crown', C.ye, 50, 60, 'bob', 0, 24), S('star', C.vi, 22, 26, 'blink', .3, 60), S('star', C.vi, 80, 26, 'blink', .7, 56)] },
    cup: { t: 'KNOCKOUT CUP', i: 'bracket', c: C.ye, d: 'Win every round to lift it.', sc: [S('bracket', C.vi, 24, 52, 'bob', 0), S('bracket', C.vi, 52, 40, 'bob', .3), S('cup', C.ye, 82, 48, 'bob', .6)] },
    battles: { t: 'SQUAD BATTLES', i: 'swords', c: C.pk, d: 'Weekly rank against the AI.', sc: [S('swords', C.pk, 50, 66, 'pop', 0, 22), S('star', C.ye, 22, 24, 'blink', .2, 60), S('star', C.ye, 82, 24, 'blink', .6, 54)] },
    freekicks: { t: 'FREE-KICK SHOOTOUT', i: 'net', c: C.ye, d: 'Bend it over the wall.', sc: [S('net', C.cy, 74, 64, 'bob', 0, 18), S('person', C.pk, 46, 34, 'bob', .3), S('ball', C.wh, 18, 26, 'slide', 0, 16)] },
    updates: { t: 'UPDATE LOG', i: 'table', c: C.cy, d: 'What changed in each version.', sc: [S('table', C.cy, 34, 58, 'bob', 0), S('star', C.ye, 74, 30, 'blink', .3, 50)] },
    penalties: { t: 'PENALTY SHOOTOUT', i: 'net', c: C.cy, d: 'Score and save.', sc: [S('net', C.cy, 70, 64, 'bob', 0, 18), S('ball', C.wh, 24, 28, 'slide', 0, 16)] },
    squad: { t: 'SQUAD', i: 'shirt', c: C.cy, d: 'Your XI, subs and chemistry.', sc: [S('shirt', C.cy, 22, 46, 'bob', 0), S('shirt', C.cy, 46, 46, 'bob', .2), S('shirt', C.cy, 70, 46, 'bob', .4), S('star', C.ye, 90, 22, 'blink', .1, 62)],
      ch: d => [chip('RATING', d.rating), chip('CHEMISTRY', d.chem + '/21')] },
    tactics: { t: 'TACTICS', i: 'board', c: C.vi, d: 'Style, shape and set pieces.', sc: [S('board', C.vi, 36, 62, 'bob', 0), S('ball', C.wh, 70, 26, 'slide', 0, 16)], ch: d => [chip('RATING', d.rating)] },
    club: { t: 'MY CLUB', i: 'cards', c: C.pk, d: 'Every player you own.', sc: [S('cards', C.pk, 30, 62, 'bob', 0, 20), S('cards', C.cy, 64, 46, 'bob', .4, 20), S('star', C.ye, 90, 22, 'blink', .2, 60)],
      ch: d => [chip('PLAYERS', (d.st.club || []).length), chip('UNASSIGNED', d.un)] },
    unassigned: { t: 'UNASSIGNED', i: 'box', c: C.ye, d: 'Items waiting for a place.', sc: [S('box', C.ye, 44, 62, 'bob', 0), S('up', C.cy, 76, 30, 'rise', .2)], ch: d => [chip('WAITING', d.un)] },
    evo: { t: 'EVOLUTIONS', i: 'up', c: C.gr, d: 'Upgrade your cards.', sc: [S('up', C.gr, 24, 36, 'rise', 0), S('up', C.gr, 50, 48, 'rise', .3), S('up', C.gr, 78, 36, 'rise', .6)] },
    fsevo: { t: 'FUTURE STAR EVOLUTIONS', i: 'star', c: C.gr, d: 'Grow young stars to their potential.', sc: [S('star', C.ye, 30, 50, 'bob', 0, 20), S('up', C.gr, 62, 40, 'rise', .2), S('star', C.gr, 86, 24, 'blink', .5, 60)] },
    fsprog: { t: 'FUTURE STAR PROGRESS', i: 'bars', c: C.gr, d: 'Every step and task.', sc: [S('bars', C.gr, 34, 56, 'grow', 0), S('bars', C.ye, 66, 40, 'grow', .3)] },
    fsgal: { t: 'FUTURE STAR GALLERY', i: 'gem', c: C.ye, d: 'Every Future Star card, with its potential.', sc: [S('gem', C.ye, 30, 46, 'bob', 0), S('gem', C.cy, 56, 34, 'bob', .3), S('gem', C.pk, 80, 40, 'bob', .6)] },
    kits: { t: 'KIT & STADIUM', i: 'shirt', c: C.pk, d: 'Design your kit and arena.', sc: [S('shirt', C.pk, 26, 50, 'bob', 0), S('shirt', C.wh, 52, 50, 'bob', .25), S('shirt', C.ye, 78, 50, 'bob', .5)] },
    friends: { t: 'FRIENDS', i: 'person', c: C.cy, d: 'Head to head with friends.', sc: [S('person', C.cy, 28, 44, 'bob', 0), S('person', C.pk, 52, 44, 'bob', .25), S('person', C.ye, 76, 44, 'bob', .5)] },
    market: { t: 'TRANSFER MARKET', i: 'coin', c: C.gr, d: 'Buy, sell and watch players.', sc: [S('coin', C.ye, 22, 40, 'spin', 0, 20), S('bars', C.gr, 52, 52, 'grow', .2), S('coin', C.ye, 84, 30, 'spin', .5, 26)] },
    store: { t: 'STORE', i: 'pack', c: C.or, d: 'Open packs and find new players.', sc: [S('pack', C.br, 22, 46, 'bob', 0, 22), S('pack', C.si, 46, 54, 'bob', .25, 22), S('pack', C.ye, 72, 46, 'bob', .5, 22), S('star', C.wh, 92, 20, 'blink', .1, 74)],
      ch: d => [chip('PACKS OWNED', d.packs)] },
    promoshop: { t: 'PROMO SHOP', i: 'gem', c: C.pk, d: 'Promo players for coins.', sc: [S('gem', C.pk, 34, 54, 'bob', 0), S('coin', C.ye, 68, 34, 'spin', .3, 22), S('star', C.cy, 86, 22, 'blink', .1, 64)] },
    sbc: { t: 'SQUAD BUILDING CHALLENGES', i: 'blocks', c: C.vi, d: 'Build squads for rewards.', sc: [S('blocks', C.vi, 34, 56, 'pop', 0), S('pack', C.ye, 72, 40, 'bob', .3, 22)] },
    'sbc-build': { t: 'BUILD YOUR SQUAD', i: 'blocks', c: C.vi, d: 'Fill every slot, then hand it in.', sc: [S('blocks', C.vi, 40, 56, 'pop', 0), S('shirt', C.cy, 74, 38, 'bob', .3)] },
    moments: { t: 'MOMENTS', i: 'star', c: C.ye, d: 'Short challenges with coin rewards.', sc: [S('star', C.ye, 26, 40, 'blink', 0, 24), S('star', C.ye, 50, 54, 'blink', .3, 24), S('star', C.ye, 76, 40, 'blink', .6, 24)],
      ch: d => [chip('STARS', d.stars + '/' + d.starsTotal)] },
    quests: { t: 'QUESTS', i: 'flag', c: C.cy, d: 'Daily and long goals.', sc: [S('flag', C.cy, 30, 50, 'bob', 0), S('coin', C.ye, 62, 32, 'spin', .3, 22), S('star', C.ye, 86, 22, 'blink', .1, 62)],
      ch: d => [chip('READY TO CLAIM', d.qReady)] },
    scout: { t: 'DAILY SCOUT', i: 'lens', c: C.gr, d: 'A free player every day.', sc: [S('lens', C.gr, 44, 58, 'slide', 0, 20), S('person', C.ye, 80, 36, 'bob', .3)] },
    trophies: { t: 'TROPHY ROOM', i: 'cup', c: C.ye, d: 'Level, streak and achievements.', sc: [S('cup', C.ye, 50, 62, 'bob', 0, 20), S('star', C.wh, 26, 22, 'blink', .2, 66), S('star', C.wh, 78, 22, 'blink', .6, 60)],
      ch: d => [chip('LOGIN STREAK', d.streak), chip('TO CLAIM', d.prog)] },
    rules: { t: 'MATCH RULES', i: 'book', c: C.vi, d: 'How a match plays.', sc: [S('book', C.vi, 50, 58, 'bob', 0), S('spark', C.ye, 26, 22, 'blink', .2, 60)] },
    playstyles: { t: 'PLAYSTYLES', i: 'gem', c: C.vi, d: 'What each PlayStyle does.', sc: [S('gem', C.vi, 40, 52, 'bob', 0), S('gem', C.pk, 70, 36, 'bob', .4)] },
    gametraits: { t: 'GAMETRAITS', i: 'shield', c: C.vi, d: 'What each Gametrait does.', sc: [S('shield', C.vi, 40, 52, 'bob', 0), S('shield', C.cy, 70, 36, 'bob', .4)] },
    settings: { t: 'SETTINGS', i: 'gear', c: C.cy, d: 'Options, account and saves.', sc: [S('gear', C.cy, 40, 56, 'turn', 0, 20), S('gear', C.pk, 70, 34, 'turn', 0, 24)] },
    coach: { t: 'COACH', i: 'clip', c: C.vi, d: 'Coaching and training.', sc: [S('clip', C.vi, 44, 54, 'bob', 0), S('star', C.ye, 74, 24, 'blink', .3, 60)] },
    pstats: { t: 'PLAYER STATS', i: 'bars', c: C.pk, d: 'Goals, assists and form.', sc: [S('bars', C.pk, 40, 56, 'grow', 0), S('bars', C.cy, 70, 38, 'grow', .3)] },
    staff: { t: 'STAFF', i: 'person', c: C.vi, d: 'Your coaching team.', sc: [S('person', C.vi, 36, 46, 'bob', 0), S('person', C.cy, 62, 46, 'bob', .3)] },
    compare: { t: 'COMPARE', i: 'bolt', c: C.cy, d: 'Two players side by side.', sc: [S('person', C.cy, 28, 42, 'bob', 0), S('bolt', C.ye, 50, 40, 'blink', .2, 22), S('person', C.pk, 72, 42, 'bob', .3)] },
    campaign: { t: 'CAMPAIGN', i: 'flag', c: C.ye, d: 'Your road to the title.', sc: [S('flag', C.ye, 44, 54, 'bob', 0), S('cup', C.ye, 78, 40, 'bob', .4)] },
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = s => document.querySelector(s);

  function sceneHTML(def) {
    return (def.sc || []).map(p => `<i class="ax-sp ax-a-${p.a}" style="left:${p.x}%;width:${Math.round(p.w * 1.3)}px;height:${Math.round(p.w * 1.3)}px;bottom:${p.b}px;color:${p.c};animation-delay:${p.d}s">${svg(p.i)}</i>`).join('');
  }

  function dress(view) {
    const v = document.getElementById('view'); if (!v) return;
    const def = DEF[view];
    const A = RUT.Arcade;
    if (!def) { v.removeAttribute('data-ax-v'); v.style.removeProperty('--sx'); document.body.classList.remove('ax-sx'); return; }
    document.body.classList.add('ax-sx');
    v.setAttribute('data-ax-v', view);
    v.style.setProperty('--sx', def.c);

    // the old page title becomes part of the banner (a line of its own only when it says more than the title)
    const extra = [];
    const h2 = v.firstElementChild;
    if (h2 && h2.tagName === 'H2') {
      const main = (h2.childNodes[0] && h2.childNodes[0].nodeType === 3 ? h2.childNodes[0].textContent : h2.textContent).trim();
      const rest = [...h2.children].map(e => e.textContent.trim()).filter(Boolean);
      if (main && main.toLowerCase().replace(/[^a-z0-9]/g, '') !== def.t.toLowerCase().replace(/[^a-z0-9]/g, '') && !def.t.toLowerCase().includes(main.toLowerCase())) extra.push(['', main]);
      rest.forEach(r => extra.push(['', r]));
      h2.remove();
    }

    let d = null; try { d = A && A.ctx ? A.ctx() : null; } catch (e) { /* before the club is loaded */ }
    const chips = [].concat(extra, (def.ch && d ? def.ch(d) : []));
    if (d && !chips.length) chips.push(chip('COINS', fmt(d.st.coins || 0)));

    const sec = A ? A.secOf(view) : '';
    const place = sec && sec !== 'more' && A.SECTIONS[sec] ? { v: sec + 'hub', l: A.SECTIONS[sec].label } : { v: 'home', l: 'HOME' };
    const tag = v.querySelector('h1') ? 'h2' : 'h1';
    const html = `<div class="ax-sb" role="region" aria-label="${esc(def.t)}">
      <div class="ax-sb-l">
        <button class="ax-sb-back" data-act="nav" data-v="${place.v}">${svg('back')}<span>${esc(place.l)}</span></button>
        <div class="ax-sb-id"><span class="ax-sb-ic">${svg(def.i)}</span><div class="ax-sb-tx"><${tag} class="ax-sb-t">${esc(def.t)}</${tag}><p class="ax-sb-d">${esc(def.d)}</p></div></div>
        ${chips.length ? `<div class="ax-sb-chips">${chips.map(c => `<span class="ax-chip">${c[0] ? `<i>${esc(c[0])}</i>` : ''}<b>${esc(c[1])}</b></span>`).join('')}</div>` : ''}
      </div>
      <div class="ax-sb-sc" aria-hidden="true">${sceneHTML(def)}<span class="ax-sb-gr"></span></div>
    </div>`;
    v.insertAdjacentHTML('afterbegin', html);
  }

  RUT.ArcadeScreens = { dress, DEF, icon: svg, BM };
})();
