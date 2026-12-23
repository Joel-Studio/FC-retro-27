/* v422 (JODIO): the pixel-art players on the cards. Every picture is an original drawing made for the game (skin, hair, beard, build, kit and number per player); special cards show their moment.
 *   html(card)  the picture as a div, for cardHTML        style(card)  the css behind it
 *   img(card)   an <img> address for places that need one: blank until its sheet has loaded, then filled in */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  const AT = RUT.CARD_ART || {}, CO = 8, RO = 8, PER = 48, ROOT = window.RUT_CARDS_ROOT || 'assets/cards/', V = '?v=458'; let byName = null; const sheets = {}, urls = {}, BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
  function find(c) {
    if (!c) return -1; const k = c.promo || (c.award ? 'award' : c.bdorRank ? 'bdor' : ''); let i = k ? (c.award ? AT[k + ':' + c.name + '#a'] : undefined) : undefined; if (i == null && k) i = AT[k + ':' + c.name]; if (i == null && k) i = AT['pfty:' + c.name]; if (i == null) i = AT[c.name + '|' + c.club];
    if (i == null) { if (!byName) { byName = {}; for (const q in AT) { const n = q.split('|'); if (n.length > 1 && byName[n[0]] == null) byName[n[0]] = AT[q]; } } i = byName[c.name]; } return i == null ? -1 : i;
  }
  // v458: sheets 0 to 19 have two more rows for the Icons and Heroes (numbers from 2000 on)
  // v453: the last sheet simply grows downwards (21 rows), so new pictures need no new files: some hosts allow only 512 of them
  const LAST = 20, LR = 21, EX = 2000, at = i => { if (i >= EX) { const k = i - EX; return { n: (k / 16) | 0, x: k % CO, y: 6 + ((k % 16 / CO) | 0), r: RO }; } const n = Math.min(LAST, (i / PER) | 0), j = i - n * PER; return { n, x: j % CO, y: (j / CO) | 0, r: n === LAST ? LR : RO }; };
  const src = n => ROOT + 's' + n + '.webp' + V;
  function style(c) { const i = find(c); if (i < 0) return ''; const { n, x, y, r } = at(i); return 'background-image:url(' + src(n) + ');background-size:' + CO * 100 + '% ' + r * 100 + '%;background-position:' + (x / (CO - 1) * 100).toFixed(4) + '% ' + (y / (r - 1) * 100).toFixed(4) + '%'; }
  function html(c) { const s = style(c); return s ? '<div class="c-art" role="img" aria-label="' + String(c.name).replace(/[<>"&]/g, '') + '" style="' + s + '"></div>' : ''; }
  function crop(i) { const q = at(i), S = sheets[q.n], w = S.naturalWidth / CO, k = document.createElement('canvas'); k.width = k.height = w; k.getContext('2d').drawImage(S, -q.x * w, -q.y * w); try { return k.toDataURL(); } catch (e) { return BLANK; } }
  function img(c) {
    const i = find(c); if (i < 0) return null; if (urls[i]) return urls[i]; const n = at(i).n; if (sheets[n] && sheets[n].complete && sheets[n].naturalWidth) return (urls[i] = crop(i));
    if (!sheets[n]) { const im = sheets[n] = new Image(); im.onload = () => document.querySelectorAll('img[src*="#ca="]').forEach(e => { const q = +e.getAttribute('src').split('#ca=')[1]; if (at(q).n === n) e.src = urls[q] || (urls[q] = crop(q)); }); im.src = src(n); } return BLANK + '#ca=' + i;
  }
  RUT.CardArt = { find, style, html, img };
})();
