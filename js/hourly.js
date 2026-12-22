/* v417, v428 (JODIO): FREE PACKS FOR PLAYING. Every 30 minutes you play gives a PFTY Half-Hour Pack: a Players of the Year card is a chance, not a promise.
   The clock is saved with the club, so 20 minutes today and 10 tomorrow count. Packs you don't open stack up in the Store.
   It runs while the game is on screen and you are using it (a match always counts); after 5 idle minutes it waits for you. */
(function () {
  'use strict';
  window.RUT = window.RUT || {};
  const HOUR = 1800000, PACK = 'pftyh', IDLE = 300000, TAB = Math.random().toString(36).slice(2), LOCK = 'rut_hourly_tab';
  let hooks = {}, last = 0, input = Date.now(), queue = [];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = v => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  /** The clock of this club: ms = time towards the next pack, hours = full hours played, wait = hourly packs not opened yet (ids). */
  function data() {
    const d = RUT.State && RUT.State.data; if (!d) return null;
    const h = d.hourly && typeof d.hourly === 'object' ? d.hourly : (d.hourly = { ms: 0, hours: 0, wait: [] });
    h.ms = num(h.ms); h.hours = Math.floor(num(h.hours)); if (!Array.isArray(h.wait)) h.wait = []; return h;
  }
  const pick = () => RUT.Packs.PACKS[PACK];
  /** v428: one free pack for everybody with this update. */
  function gift() { const h = data(), st = RUT.State.data; if (!h || h.gift428) return false; h.gift428 = 1; h.ms = Math.min(h.ms, HOUR - 1000); st.packsOwned = st.packsOwned || {}; st.packsOwned[PACK] = (st.packsOwned[PACK] || 0) + 1; h.wait.unshift(PACK); RUT.State.save(); return true; }
  /** Hourly packs still unopened. A pack opened anywhere (Store, Home) leaves the pile. */
  function waiting() { const h = data(), own = (RUT.State.data && RUT.State.data.packsOwned) || {}, seen = {}; if (!h) return []; h.wait = h.wait.filter(id => { seen[id] = (seen[id] || 0) + 1; return RUT.Packs.PACKS[id] && seen[id] <= (own[id] || 0); }); return h.wait; }
  /** Adds played time and hands out a pack for each full hour. Returns the new packs. */
  function add(ms) {
    const h = data(), st = RUT.State.data, won = []; if (!h) return won; h.ms += num(ms);
    while (h.ms >= HOUR) { h.ms -= HOUR; h.hours++; const p = pick(); st.packsOwned = st.packsOwned || {}; st.packsOwned[p.id] = (st.packsOwned[p.id] || 0) + 1; h.wait.push(p.id); won.push(p); }
    if (won.length) RUT.State.save(); return won;
  }
  // two tabs of the same club: only one of them runs the clock
  function mine() { try { const [id, t] = String(localStorage.getItem(LOCK) || '').split('|'), now = Date.now(); if (id && id !== TAB && now - +t < 4000 && now >= +t) return false; localStorage.setItem(LOCK, TAB + '|' + now); } catch (e) { /* no storage: count here */ } return true; }
  const playing = () => !!(hooks.match && hooks.match());
  const counting = () => !document.hidden && !document.getElementById('auth-root') && (playing() || Date.now() - input < IDLE);
  function tick() {
    const now = performance.now(), dt = Math.min(5000, now - (last || now)); last = now;
    if (RUT.State && RUT.State.data && counting() && mine()) queue = queue.concat(add(dt));
    if (RUT.State && RUT.State.data && !playing() && !document.getElementById('auth-root') && gift()) { if (hooks.toast) hooks.toast('Update gift: a free PFTY Half-Hour Pack! Open it on Home or in the Store.', 'good'); if (hooks.changed) hooks.changed(); }
    if (queue.length && !playing() && hooks.toast) { queue.forEach(p => hooks.toast('30 minutes played! You got a ' + p.name + '. It waits for you in the Store.', 'good')); queue = []; if (hooks.changed) hooks.changed(); }      // never in the middle of a match
    paint();
  }
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function html() {
    const h = data(); if (!h) return ''; const w = waiting(), n = w.length, first = n ? RUT.Packs.PACKS[w[0]] : null;
    return `<section class="hp" aria-label="Half-hour pack"><div class="hp-i"><b>FREE PFTY PACK</b><span>Every 30 minutes you play. 15% chance of a Players of the Year card. They stack.</span></div>
      <div class="hp-m"><div class="hp-bar" role="progressbar" aria-label="Time to the next pack" aria-valuemin="0" aria-valuemax="30" aria-valuenow="${Math.floor(h.ms / 60000)}"><i style="width:${(100 * h.ms / HOUR).toFixed(1)}%"></i></div><span>Next in <b class="hp-t">${clock(HOUR - h.ms)}</b> · Packs earned: <b>${h.hours}</b></span></div>
      ${n ? `<button class="btn g" data-act="open-pack" data-pack="${w[0]}" title="${esc(first.name)}">Open ${n > 1 ? '(' + n + ' waiting)' : esc(first.name)}</button>` : ''}</section>`;
  }
  /** Keeps the numbers on screen running without drawing the whole page again. */
  function paint() { const el = document.querySelector('.hp'), h = el && data(); if (!h) return; const t = el.querySelector('.hp-t'), b = el.querySelector('.hp-bar'); if (t) t.textContent = clock(HOUR - h.ms); if (b) { b.firstElementChild.style.width = (100 * h.ms / HOUR).toFixed(1) + '%'; b.setAttribute('aria-valuenow', Math.floor(h.ms / 60000)); } }
  /** Puts the bar on Home and in the Store, after main.js has drawn the page. */
  function place(view) {
    if (view !== 'home' && view !== 'store') return; const root = document.getElementById('view'); if (!root || root.querySelector('.hp')) return;
    const tk = root.querySelector('.ax-ticker'), hd = root.querySelector('.fc-home > header'), g = view === 'store' ? root.querySelector('.grid') : null;
    const st = innerWidth <= 800 && root.querySelector('.ax-stage'); if (st) { st.insertAdjacentHTML('afterend', html()); return; }                 // phones: right under the big panel
    if (tk) tk.insertAdjacentHTML('beforebegin', html()); else if (hd) hd.insertAdjacentHTML('afterend', html()); else if (g) g.insertAdjacentHTML('beforebegin', html()); else root.insertAdjacentHTML('afterbegin', html());
  }
  function start(h) { hooks = h || {}; last = performance.now(); ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, () => { input = Date.now(); }, { passive: true, capture: true })); setInterval(tick, 1000); }
  RUT.Hourly = { start, place, add, pick, gift, waiting, data, HOUR };
})();
