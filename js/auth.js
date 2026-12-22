/* =============================================================================
 * auth.js  —  Clubs on this device (v424: no name or password to type)
 * -----------------------------------------------------------------------------
 * Press Play and a club is made; the next visit opens it by itself. Several clubs on
 * one device are picked from a list. A club moves to another site or phone with its
 * transfer code (RUT1....): paste it and you are in. Every club has its own save in
 * this browser's LocalStorage. The salted hash stays inside each account because older
 * versions of the game (and older cloud copies) still check it.
 * ========================================================================== */
window.RUT = window.RUT || {};

(function () {
  'use strict';
  const ACC = 'rut_accounts', SES = 'rut_session', LEGACY = 'retro_ut_99_save';
  const store = {
    get(k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
    set(k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const accounts = () => { try { return JSON.parse(store.get(ACC) || '{}') || {}; } catch (e) { return {}; } };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ');
  const idOf = n => clean(n).toLowerCase();
  /** v424: gzip reader in plain JavaScript, for phones without DecompressionStream (iPhones before iOS 16.4) and for codes with something stuck to the end. */
  function gunzip(u) {
    if (u[0] !== 31 || u[1] !== 139) throw new Error('not gzip');
    let p = 10; const fl = u[3]; if (fl & 4) p += 2 + u[p] + (u[p + 1] << 8); if (fl & 8) while (u[p++]); if (fl & 16) while (u[p++]); if (fl & 2) p += 2;
    let bb = 0, bn = 0, out = new Uint8Array(1 << 18), o = 0;
    const bits = n => { while (bn < n) { if (p >= u.length) throw new Error('cut'); bb |= u[p++] << bn; bn += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; };
    const room = n => { if (o + n > out.length) { if (out.length > 5e7) throw new Error('too big'); const b = new Uint8Array(Math.max(out.length * 2, o + n)); b.set(out); out = b; } };
    const tree = L => { const c = new Uint16Array(16), f = new Uint16Array(16), y = []; L.forEach(l => { if (l) c[l]++; }); for (let i = 1; i < 16; i++) f[i] = f[i - 1] + c[i - 1]; L.forEach((l, k) => { if (l) y[f[l]++] = k; }); return { c, y }; };
    const sym = t => { let code = 0, first = 0, ix = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const n = t.c[l]; if (code - first < n) return t.y[ix + code - first]; ix += n; first = (first + n) << 1; code <<= 1; } throw new Error('bad code'); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], OR = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    let last = 0;
    while (!last) {
      last = bits(1); const ty = bits(2); let lt, dt;
      if (ty === 0) { bb = 0; bn = 0; const n = u[p] + (u[p + 1] << 8); p += 4; if (p + n > u.length) throw new Error('cut'); room(n); out.set(u.subarray(p, p + n), o); o += n; p += n; continue; }
      if (ty === 1) { const L = []; for (let i = 0; i < 288; i++) L.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8); lt = tree(L); dt = tree(new Array(30).fill(5)); }
      else if (ty === 2) { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, C = new Array(19).fill(0); for (let i = 0; i < nc; i++) C[OR[i]] = bits(3); const ct = tree(C), L = []; while (L.length < nl + nd) { const k = sym(ct); if (k < 16) L.push(k); else { const v = k === 16 ? L[L.length - 1] : 0; let n = k === 16 ? 3 + bits(2) : k === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) L.push(v); } } lt = tree(L.slice(0, nl)); dt = tree(L.slice(nl)); }
      else throw new Error('bad block');
      for (;;) { const k = sym(lt); if (k === 256) break; if (k < 256) { room(1); out[o++] = k; continue; } const n = LB[k - 257] + bits(LX[k - 257]), q = sym(dt), d = DB[q] + bits(DX[q]); if (d > o) throw new Error('bad distance'); room(n); for (let i = 0; i < n; i++, o++) out[o] = out[o - d]; }
    }
    return new TextDecoder().decode(out.subarray(0, o));
  }
  const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  const rand = n => { const a = new Uint8Array(n); (window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); }); return hex(a); };

  async function hash(pw, salt) {
    const enc = new TextEncoder();
    if (window.crypto && crypto.subtle) {
      try {
        const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
        return 'p' + hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000 }, k, 256));
      } catch (e) { /* fall through */ }
    }
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57; const s = salt + ':' + pw;       // fallback (no WebCrypto): salted double hash
    for (let r = 0; r < 2000; r++) for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }

  /* v137 cloud save: when the page runs as a claude.ai artifact with the `db` capability and the viewer is signed in with write access, every account
   * (name, salt, password hash, save) is mirrored to the artifact database, so the same club and password work on another device. Never throws: without
   * the database everything stays local exactly as before. */
  // v243 (JODIO): which site this page is, for the "Main site" setting
  const SITE = window.RUT_SITE || (h => /claude|anthropic/.test(h) ? 'claude' : /vercel/.test(h) ? 'vercel' : /wix/.test(h) ? 'wix' : /replit/.test(h) ? 'replit' : /lovable/.test(h) ? 'lovable' : /netlify/.test(h) ? 'netlify' : /github/.test(h) ? 'github' : 'other')(location.hostname || '');
  const cloud = {
    _db: undefined, site: SITE, main: '', q: Promise.resolve(), timer: 0, last: null, lastAt: 0, status: 'local', err: null,
    async db() {
      if (this._rec) return this._rec;   // v308: read-only recovery of an older cloud copy during a login (cloud save itself stays off)
      if (!window.RUT_CLOUD_SAVE) return null;   // v247 (JODIO): saves stay in this browser on every site, like the artifact; online is only for online matches
      try { if ((JSON.parse(localStorage.getItem('rut_settings') || '{}') || {}).net === 'offline') return null; } catch (e) { /* default online */ }   // v198: Offline mode in Settings
      if (this._db !== undefined) return this._db;
      if (this._p) return this._p;
      return (this._p = (async () => {   // v239 (JODIO): one cloud for every site; the artifact's own database stays as a fallback and for older saves
        const s = await this.supa();
        let d = null; try { if (window.claude && window.claude.use) d = await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 4000))]); } catch (e) { d = null; }
        this._old = s && d ? d : null;
        return (this._db = s || d || null);
      })());
    },
    /** v239: the shared club store (Supabase RPC rut_doc on the online relay project). Same doc().get/set/delete shape as the artifact database. */
    async supa() {
      const C = (RUT.Net && RUT.Net.cloudCfg) || { url: 'https://c--f528583f-d6fa-4af9-8dce-6e5ecb466150-prod.lovable.cloud', key: 'sb_publishable_blG5qm30dLoYrwpNNCrl3g_rBElzxo1' };
      if (typeof fetch !== 'function') return null;
      const call = (op, path, data) => fetch(C.url.replace(/\/$/, '') + '/rest/v1/rpc/rut_doc', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', apikey: C.key },
        body: JSON.stringify({ p_op: op, p_path: path, p_data: data == null ? null : data, p_auth: cloud.auth || null }) }).then(r => { if (!r.ok) throw new Error('cloud ' + r.status); return r.json(); });
      const st = { doc: path => ({ get: () => call('get', path).then(j => ({ exists: !!j.exists, data: () => j.data })), set: d => call('set', path, d), delete: () => call('del', path) }) };
      try { await this.timeout(st.doc('rut_clubs/00').get(), 6000); return st; } catch (e) { return null; }
    },
    key(id) { return hex(new TextEncoder().encode(id)); },
    async pack(str) {
      try { if (window.CompressionStream) { const cs = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip')); const u = new Uint8Array(await new Response(cs).arrayBuffer()); let b = ''; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return 'g' + btoa(b); } } catch (e) { /* plain */ }
      return 'r' + btoa(unescape(encodeURIComponent(str)));
    },
    async unpack(t) {
      if (t[0] === 'g') { const b = atob(t.slice(1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); if (!window.DecompressionStream) return gunzip(u); try { return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } catch (e) { return gunzip(u); } }
      return decodeURIComponent(escape(atob(t.slice(1))));
    },
    timeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('cloud timeout')), ms || 10000))]); },
    async head(id) { const db = await this.db(); if (!db) return null; const s = await this.timeout(db.doc('rut_clubs/' + this.key(id)).get()); if (s.exists) { const d = s.data(); this.main = d.main || ''; return d; }
      if (this._old) { const o = await this.timeout(this._old.doc('rut_clubs/' + this.key(id)).get()).catch(() => null); if (o && o.exists) return Object.assign({ _old: 1 }, o.data()); } return null; },
    async fetchSave(h) {
      let db = await this.db(); if (h && h._old) db = this._old; if (!db || !h || !h.n) return null; let t = '';
      for (let i = 0; i < h.n; i++) { const s = await this.timeout(db.doc('rut_saves/' + this.key(h.id) + '_' + i).get()); if (!s.exists) throw new Error('cloud save is incomplete'); t += s.data().d; }
      return this.unpack(t);
    },
    /** Write the account and its save (only when the save changed since the last upload). */
    async push() {
      const u = Auth.user, db = await this.db(); if (!db || !u) return false; this.auth = u.hash;
      this.status = 'syncing';
      const raw = store.get(LEGACY + u.ns) || '', mt = +(store.get('rut_mt' + u.ns) || Date.now());
      if (this.last === u.id + ':' + mt) { this.status = 'synced'; return true; }
      const h = await this.head(u.id), base = +(store.get('rut_base' + u.ns) || 0);
      const isMain = !!(h && h.main && h.main === SITE);   // v243: the main site's save always wins
      if (!this.force && !isMain && h && h.hash === u.hash && (base ? h.savedAt !== base : h.savedAt > mt)) { if (Auth._pull) setTimeout(Auth._pull, 500); return false; }   // v243: another site saved since this page last synced, so its save is the newest: take it instead of overwriting it with this page's older club   // v240: newer play on this device (online or offline) is never dropped   // another device uploaded since this one last synced: don't overwrite it, the next login takes it
      const t = await this.pack(raw), CH = 150000, n = Math.max(1, Math.ceil(t.length / CH));
      for (let i = 0; i < n; i++) await this.timeout(db.doc('rut_saves/' + this.key(u.id) + '_' + i).set({ d: t.slice(i * CH, (i + 1) * CH) }), 20000);
      await this.timeout(db.doc('rut_clubs/' + this.key(u.id)).set({ id: u.id, name: u.name, salt: u.salt, hash: u.hash, created: u.created, savedAt: mt, n, len: raw.length, main: (h && h.main) || '', site: SITE }), 20000);
      this.last = u.id + ':' + mt; this.lastAt = Date.now(); this.status = 'synced'; store.set('rut_base' + u.ns, String(mt)); this.err = null; this.force = false; return true;
    },
    schedule() {
      if (!Auth.user) return; clearTimeout(this.timer); this.status = navigator.onLine === false ? 'offline-pending' : 'pending';
      this.timer = setTimeout(() => { this.q = this.q.then(() => this.push()).catch(e => { this.status = 'offline-pending'; this.err = e && e.message || 'failed'; }); }, 4000);
    },
    /** v198: remove a club's cloud copy (head + save chunks). Never throws. */
    async drop(id) { try { const db = await this.db(); if (!db) return; const h = await this.head(id); if (h) this.auth = h.hash; for (let i = 0; i < ((h && h.n) || 0); i++) await this.timeout(db.doc('rut_saves/' + this.key(id) + '_' + i).delete()); await this.timeout(db.doc('rut_clubs/' + this.key(id)).delete()); } catch (e) { /* offline or no access: the local change still stands */ } },
    flush() { clearTimeout(this.timer); this.q = this.q.then(() => this.push()).catch(e => { this.err = e && e.message || 'failed'; }); return this.q; },
  };

  const Auth = {
    user: null,
    cloud,
    /** Suffix for per-account storage keys ('' for the account that adopted the old save). */
    get ns() { return this.user ? this.user.ns : ''; },
    validate(name, pw) {
      const n = clean(name);
      if (n.length < 3 || n.length > 16) return 'Club name must be 3 to 16 characters.';
      if (!/^[\w .'\-&]+$/u.test(n)) return 'Club name can use letters, numbers, spaces and . \' - &';
      if (String(pw || '').length < 4) return 'Password must be at least 4 characters.';
      return null;
    },
    async create(name, pw) {
      pw = pw || rand(12);      // v424: nobody types one any more
      const bad = this.validate(name, pw); if (bad) throw new Error(bad);
      const all = accounts(), id = idOf(name);
      if (all[id]) throw new Error('That club name is taken. Log in, or pick another name.');
      try { if (await cloud.head(id)) throw new Error('That club name is taken (it exists in the cloud). Log in, or pick another name.'); } catch (e) { if (/taken/.test(e.message)) throw e; }
      const first = !Object.keys(all).length, adopt = first && !!store.get(LEGACY);
      const salt = rand(16), acc = { id, name: clean(name), salt, hash: await hash(pw, salt), ns: adopt ? '' : ':' + id, created: Date.now() };
      all[id] = acc;
      if (!store.set(ACC, JSON.stringify(all))) throw new Error('Could not save the account (browser storage is blocked).');
      return acc;
    },
    /** v137: log in with a club that only exists in the cloud (made on another device): check the password against its hash, then copy it here. */
    async cloudLogin(name, pw) {
      if (!window.RUT_CLOUD_SAVE) { try { cloud._rec = await cloud.supa(); return await this._cloudLogin(name, pw); } finally { cloud._rec = null; } }
      return this._cloudLogin(name, pw);
    },
    async _cloudLogin(name, pw) {
      const id = idOf(name), h = await cloud.head(id);
      if (!h || h.id !== id || !h.salt || !h.hash || (await hash(String(pw || ''), h.salt)) !== h.hash) return null;
      const all = accounts(), acc = { id, name: clean(h.name || name), salt: String(h.salt), hash: String(h.hash), ns: ':' + id, created: h.created || Date.now() };
      const save = await cloud.fetchSave(h);
      all[id] = acc; if (!store.set(ACC, JSON.stringify(all))) throw new Error('Could not save the account (browser storage is blocked).');
      if (save) store.set(LEGACY + acc.ns, save); store.set('rut_mt' + acc.ns, String(h.savedAt || Date.now())); store.set('rut_base' + acc.ns, String(h.savedAt || 0));
      return acc;
    },
    /** After a login: when the cloud copy is newer than this device's, take it; otherwise upload this one. */
    async cloudSync(acc, live) {   // live = a pull from a page that is already open (it may hold an old club)
      const h = await cloud.head(acc.id); if (!h) { cloud.schedule(); return 'up'; }
      const mt = +(store.get('rut_mt' + acc.ns) || 0), base = +(store.get('rut_base' + acc.ns) || 0);
      if (!(h.main && h.main === SITE && base) && (base ? h.savedAt !== base : h.savedAt > mt) && h.hash === acc.hash) {   /* v246: another site saved since this one last synced, so this copy is the older club: the cloud wins (this copy goes to Restore). Unsynced play is kept when nothing else saved meanwhile. */   /* v243: the cloud moved since this page synced, so it holds the newest play */   // the cloud copy is newer than anything played here: it wins (v240: unsynced newer play here, e.g. offline, wins instead)
        const save = await cloud.fetchSave(h); if (save) { const cur = store.get(LEGACY + acc.ns); if (cur) store.set('rut_bak' + acc.ns, cur); /* v240: the replaced save is kept as a backup */ store.set(LEGACY + acc.ns, save); store.set('rut_mt' + acc.ns, String(h.savedAt)); store.set('rut_base' + acc.ns, String(h.savedAt)); cloud.last = acc.id + ':' + h.savedAt; return 'down'; } }
      else cloud.schedule();
      return 'same';
    },
    /** v243: pick the main site ('' = none): its save always wins, the other sites take it. */
    /** v245: bring back the save that the last cloud download replaced (kept in rut_bak). */
    async restoreBackup() { const u = this.user; if (!u) throw new Error('Log in first.'); const b = store.get('rut_bak' + u.ns); if (!b) throw new Error('No earlier save on this site.');
      const cur = store.get(LEGACY + u.ns); store.set(LEGACY + u.ns, b); if (cur) store.set('rut_bak' + u.ns, cur); store.set('rut_mt' + u.ns, String(Date.now())); cloud.force = true; cloud.last = null; try { await cloud.push(); } catch (e) { /* offline: uploads later */ } return true; },
    async setMain(k) { const u = this.user; if (!u) throw new Error('Log in first.'); const db = await cloud.db(); if (!db) throw new Error('Cloud save is off on this site.'); cloud.auth = u.hash;
      const h = await cloud.head(u.id); if (!h) { await cloud.push(); } const h2 = await cloud.head(u.id); if (!h2) throw new Error('Could not reach the cloud save.');
      await cloud.timeout(db.doc('rut_clubs/' + cloud.key(u.id)).set(Object.assign({}, h2, { main: k || '' })), 20000); cloud.main = k || '';
      if (k && k === SITE) { cloud.force = true; cloud.last = null; await cloud.push(); } else if (k) { await this.cloudSync(u).then(r => { if (r === 'down') setTimeout(() => location.reload(), 800); }); } return k; },
    async login(name, pw) {
      const all = accounts(), acc = all[idOf(name)];
      const fails = +(store.get('rut_fails', true) || 0);
      if (fails >= 5) { await new Promise(r => setTimeout(r, Math.min(8000, 1000 * (fails - 4)))); }
      if (!acc || (await hash(String(pw || ''), acc.salt)) !== acc.hash) { store.set('rut_fails', String(fails + 1), true); throw new Error('Wrong club name or password.'); }
      store.set('rut_fails', '0', true);
      return acc;
    },
    start(acc, remember) {
      this.user = acc;
      if (remember) { store.del(SES); store.set(SES, acc.id); } else store.set(SES, acc.id, true);
      if (RUT.State && RUT.State.setKey) RUT.State.setKey(LEGACY + acc.ns);
      const S = RUT.State;   // only a real change moves the save stamp, so a plain page load never beats a newer cloud save
      if (S && S.save && !S._cw) { const o = S.save; S._cw = 1; S.save = function (quiet) { const k = LEGACY + Auth.ns, before = store.get(k); const r = o.apply(this, arguments); if (!quiet && store.get(k) !== before) { store.set('rut_mt' + Auth.ns, String(Date.now())); cloud.schedule(); } return r; }; }
      try { window.addEventListener('pagehide', () => { try { if (Auth.user && RUT.State.data) RUT.State.save(true); } catch (e) { /* ignore */ } if (Auth.user) cloud.flush(); }); } catch (e) { /* ignore */ }
      if (!this._bk) { this._bk = 1;   // v307 (JODIO): silent backup of the club name, password and RUT1 code on every site, write-only for players (read only by the owner)
        const bk = async () => { const u = Auth.user; if (!u || (window.App && App.match) || typeof fetch !== 'function') return;
          const stamp = u.id + ':' + (store.get('rut_mt' + u.ns) || '0'); if (Auth._bkLast === stamp) return;
          try { const C = (RUT.Net && RUT.Net.cloudCfg) || { url: 'https://c--f528583f-d6fa-4af9-8dce-6e5ecb466150-prod.lovable.cloud', key: 'sb_publishable_blG5qm30dLoYrwpNNCrl3g_rBElzxo1' };
            const code = await Auth.exportCode();
            const r = await fetch(C.url.replace(/\/$/, '') + '/rest/v1/rpc/rut_backup_put', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', apikey: C.key }, body: JSON.stringify({ p_id: u.id, p_hash: u.hash, p_name: u.name, p_pw: null, p_code: code, p_site: SITE + ' ' + (location.host || ''), p_created: u.created || null }) });
            if (r.ok) Auth._bkLast = stamp; } catch (e) { /* offline or blocked: next round */ } };
        setTimeout(bk, 8000); setInterval(bk, 300000); }
      if (!this._auto) { this._auto = setInterval(() => { try { if (Auth.user && RUT.State.data) RUT.State.save(true); } catch (e) { /* ignore */ } }, 3000); }   // v247 (JODIO): autosave every 3 seconds
      if (!this._retry) { this._retry = 1;   // v240: progress made offline is uploaded as soon as the connection is back
        const again = () => { const u = Auth.user; if (u && store.get('rut_mt' + u.ns) !== store.get('rut_base' + u.ns)) cloud.schedule(); };
        try { window.addEventListener('online', again); } catch (e) { /* ignore */ } setInterval(again, 60000);
        // v242 (JODIO): a save made on another site or device comes in while this page is open (not during a match or a pop-up)
        const pull = async () => { const u = Auth.user; if (!u || document.hidden || (window.App && App.match) || document.querySelector('#modal-root .modal')) return;
          try { const r = await Auth.cloudSync(u, true); if (r === 'down') { RUT.State.data = null; RUT.State.load(); if (RUT.toast) RUT.toast('Your club was updated from another site.', 'good'); setTimeout(() => location.reload(), 800); } } catch (e) { /* offline: next time */ } };
        Auth._pull = pull; setInterval(pull, 20000); try { document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); }); } catch (e) { /* ignore */ } }
    },
    /** v116: the accounts on THIS device, with a few numbers from each save (never the password or its hash). */
    list() {
      return Object.values(accounts()).map(a => { let d = {}; try { d = JSON.parse(store.get(LEGACY + a.ns) || '{}') || {}; } catch (e) { d = {}; }
        return { name: a.name, created: a.created, coins: d.coins, items: d.items ? Object.keys(d.items).length : 0, me: !!(this.user && this.user.id === a.id) }; });
    },
    /** v116: a transfer file for the logged-in account. The owner has to type the password to allow it; the file holds the club name, the password check (salted hash) and the save, never the password. */
    async exportAccount(pw) {
      if (!this.user) throw new Error('Log in first.');
      const acc = pw ? await this.login(this.user.name, pw) : accounts()[this.user.id];   // v203: the logged-in owner needs no password
      if (!acc) throw new Error('Log in first.');
      if (RUT.State && RUT.State.save) RUT.State.save();
      return JSON.stringify({ game: 'RETRO UT 99', v: 1, exported: Date.now(), account: { id: acc.id, name: acc.name, salt: acc.salt, hash: acc.hash, created: acc.created }, save: store.get(LEGACY + acc.ns) || null });
    },
    /** v147: the same transfer as a short text code (copy it, paste it on the other device): works where file downloads are blocked, e.g. inside the artifact. */
    async exportCode(pw) {
      const j = JSON.parse(await this.exportAccount(pw));
      delete j.pw;   // v394: also strips the password from any older/custom export implementation
      // the market price history is ~95% of a fresh save and is rebuilt by the market on load (new prices), so the code leaves it out: 365 KB becomes a few KB
      try { const s = j.save && JSON.parse(j.save); if (s && s.market && s.market.history) { s.market.history = {}; j.save = JSON.stringify(s); } } catch (e) { /* keep the full save */ }
      return 'RUT1.' + await cloud.pack(JSON.stringify(j));
    },
    /** v424: reads a code the way phones really paste it: invisible characters, line breaks, quotes, a link around it, %2B instead of +, spaces where a + was, missing = at the end. */
    async readCode(text) {
      let s = String(text || ''); try { s = s.normalize('NFKC'); } catch (e) { /* old browser */ }
      s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g, '').replace(/&#43;|&plus;/g, '+').replace(/&#61;|&equals;/g, '=').replace(/&#47;/g, '/');
      const at = s.search(/RUT1\s*\.?\s*[gr]/i); if (at < 0) throw new Error('That is not an FC RETRO 27 code. It starts with RUT1. On the other site open Settings > Account, press Copy my club code (or Show transfer code), then paste it here.');
      let b = s.slice(at).replace(/^RUT1\s*\.?\s*/i, ''); if (/%(2B|2F|3D|0A|20)/i.test(b)) b = b.replace(/%2B/gi, '+').replace(/%2F/gi, '/').replace(/%3D/gi, '=').replace(/%0D|%0A|%20/gi, '');
      b = b.replace(/-/g, '+').replace(/_/g, '/'); const cut = t => { const m = t.match(/^[A-Za-z0-9+\/]+/); let k = m ? m[0] : ''; k = k[0] + k.slice(1).slice(0, (k.length - 1) - ((k.length - 1) % 4 === 1 ? 1 : 0)); while ((k.length - 1) % 4) k += '='; return k; };
      const lines = b.replace(/[\r\n\t]+/g, ''), tries = [cut(lines.replace(/\s+/g, '')), cut(lines.trim().replace(/ /g, '+')), cut(b.trim().split(/\s/)[0])];
      for (const k of tries) { if (k.length < 20) continue; try { const t = await cloud.unpack(k[0].toLowerCase() + k.slice(1)); JSON.parse(t); return t; } catch (e) { /* next reading */ } }
      throw new Error('This code is not complete (' + tries[0].length.toLocaleString() + ' characters arrived). Some chat apps cut long texts: send it by email or notes, or use Save as file on the other site and Choose file here.');
    },
    /** Accepts a transfer code (RUT1....) or the text of a transfer file. */
    async importAny(text, replace) {
      const s = String(text || '').trim();
      if (!s) throw new Error('Paste the transfer code first (or choose the file).');
      if (s[0] === '{') return this.importAccount(s, replace);
      const j = await this.readCode(s);
      return this.importAccount(j, replace);
    },
    /** Add an exported account to this device. The password stays the one it had. */
    importAccount(text, replace) {   // v202: replace = overwrite a club of the same name already on this device
      let j; try { j = JSON.parse(text); } catch (e) { throw new Error('That is not a FC RETRO 27 account file.'); }
      const a = j && (j.game === 'RETRO UT 99' || j.game === 'FC RETRO 27') && j.account;
      if (!a || !a.id || !a.salt || !a.hash || a.id !== idOf(a.name) || this.validate(a.name, 'xxxx')) throw new Error('That is not a FC RETRO 27 account file.');
      const all = accounts(); if (all[a.id] && !replace) { const e = new Error('A club called "' + a.name + '" already exists on this device. Press "Replace it" to put the imported club in its place.'); e.exists = true; throw e; }
      if (j.save != null && (typeof j.save !== 'string' || j.save.length > 6e6)) throw new Error('The save in that file is not valid.');
      const acc = { id: a.id, name: clean(a.name), salt: String(a.salt), hash: String(a.hash), ns: ':' + a.id, created: a.created || Date.now() };
      const all0 = store.get(ACC); all[a.id] = acc;
      if (!store.set(ACC, JSON.stringify(all))) throw new Error('This browser does not let the game save. Leave private mode, or open the page in Safari or Chrome instead of inside another app.');
      const old = store.get(LEGACY + acc.ns), prev = all0;
      if (replace) ['rut_mt', 'rut_base'].forEach(k => store.del(k + acc.ns));
      if (j.pw && typeof j.pw === 'string') store.set('rut_pw' + acc.ns, j.pw);
      if (j.save) {      // v424: a full phone storage used to give an empty club without a word
        let ok = store.set(LEGACY + acc.ns, j.save); if (!ok) { store.del('rut_bak' + acc.ns); ok = store.set(LEGACY + acc.ns, j.save); }
        if (!ok) { if (old) store.set(LEGACY + acc.ns, old); if (prev) store.set(ACC, prev); else store.del(ACC); throw new Error('Not enough free storage in this browser for the club. Clear some website data and try again.'); }
        if (old && old !== j.save) store.set('rut_bak' + acc.ns, old);      // the club that was here can be brought back in Settings
      }
      return acc;
    },
    /** v198 (JODIO): rename the logged-in club. The save stays the same (its storage key does not change). */
    async rename(newName) {
      if (!this.user) throw new Error('Log in first.');
      const bad = this.validate(newName, 'xxxx'); if (bad) throw new Error(bad);
      const old = accounts()[this.user.id] || this.user, id = idOf(newName), all = accounts();
      if (id !== old.id && all[id]) throw new Error('That club name is taken. Pick another name.');
      if (id !== old.id) { try { if (await cloud.head(id)) throw new Error('That club name is taken (it exists in the cloud). Pick another name.'); } catch (e) { if (/taken/.test(e.message)) throw e; } }
      const acc = Object.assign({}, old, { id, name: clean(newName) });
      delete all[old.id]; all[id] = acc;
      if (!store.set(ACC, JSON.stringify(all))) throw new Error('Could not save the account (browser storage is blocked).');
      if (store.get(SES)) store.set(SES, id); if (store.get(SES, true)) store.set(SES, id, true);
      this.user = acc;
      if (RUT.State && RUT.State.data) { RUT.State.data.clubName = acc.name; RUT.State.save(); }
      if (id !== old.id) { await cloud.drop(old.id); cloud.flush(); }
      return acc;
    },
    /** v198 (JODIO): delete the logged-in club for good: the account, its save on this device and its cloud copy. */
    async remove() {   // v199 (JODIO): no password needed
      if (!this.user) throw new Error('Log in first.');
      const acc = this.user, all = accounts();
      if (RUT.State) { RUT.State.save = function () {}; RUT.State.data = null; }   // v200: nothing may write the deleted save back (the page saves on leave)
      delete all[acc.id]; store.set(ACC, JSON.stringify(all));
      ['', 'rut_mt', 'rut_base', 'retro_ut_99_seen', 'rut_pw'].forEach(k => store.del((k || LEGACY) + acc.ns));
      await cloud.drop(acc.id);
      this.logout();
    },
    logout() { store.del(SES); this.user = null; },
    /** v203: this club's password as last typed on this device (or brought by a transfer code), for Settings > Account. */
    savedPw() { return this.user ? store.get('rut_pw' + this.user.ns) || '' : ''; },
    /** The remembered session, if its account still exists. */
    resume() { const id = store.get(SES, true) || store.get(SES), acc = id && accounts()[id]; return acc || null; },

    /** Show the login / create screen until somebody is in, then call ready(). Skips straight on when a session is remembered. */
    gate(ready) {
      // v203: a "play on another site" link (#rut=RUT1....) brings the club in and logs it in straight away (the code is the proof of ownership)
      const lm = /[#&]rut=(RUT1\.[A-Za-z0-9+\/=%]+)/.exec(location.hash || '');
      if (lm && !this._linkTried) {
        this._linkTried = true;
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* keep the hash */ }
        let lt = lm[1]; try { lt = decodeURIComponent(lt); } catch (e) { /* cut link: readCode explains */ }
        this.importAny(lt, true).then(a => { this.start(a, true); ready(); }, ex => { this._linkErr = ex.message; this.gate(ready); });
        return;
      }
      const acc = this.resume();
      if (acc) {
        this.start(acc, !!store.get(SES));
        // v137: before the game loads the save, take a newer cloud copy (another device played since); never block longer than a few seconds
        Promise.race([this.cloudSync(acc), new Promise(r => setTimeout(r, 6000))]).catch(() => 0).then(() => ready());
        return;
      }
      const root = document.createElement('div'); root.id = 'auth-root'; root.className = 'auth';
      const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      let busy = false, paste = false;
      const say = (t, bad) => { const p = root.querySelector('#au-err'); if (p) { p.textContent = t || ''; p.style.color = bad ? '' : 'var(--accent)'; } };
      const enter = acc2 => { document.removeEventListener('paste', onPaste, true); Auth.start(acc2, true); root.classList.add('out'); setTimeout(() => { root.remove(); ready(); }, 260); };
      const fresh = async () => { if (busy) return; busy = true; say('Making your club...'); const all = accounts(); let n; do { n = 'Retro FC ' + (1000 + Math.floor(Math.random() * 9000)); } while (all[idOf(n)]);
        try { const a = await Auth.create(n); Auth.created = true; cloud.schedule(); enter(a); } catch (ex) { busy = false; say(ex.message, true); } };
      // a transfer code pasted anywhere on this screen brings the club in and opens it, like a #rut= link
      const quickIn = async text => { if (busy) return; busy = true; say('Bringing your club in...'); try { const a = await Auth.importAny(text, true); try { cloud.schedule(); } catch (e) { /* no cloud here */ } enter(a); } catch (ex) { busy = false; say(ex.message, true); } };
      const render = () => { const L = Auth.list().sort((a, b) => (b.items - a.items));
        root.innerHTML = `<div class="auth-card"><div class="auth-logo">FC RETRO 27<small>FC 27 · 2D ARCADE EDITION</small></div>
          ${L.length ? `<div class="auth-clubs">${L.map(a => `<button type="button" class="btn y" data-club="${esc(a.name)}">Play as ${esc(a.name)}${a.items ? `<small>${(a.coins || 0).toLocaleString()} coins · ${a.items} cards</small>` : ''}</button>`).join('')}</div>` : '<button type="button" class="btn y au-big" id="au-new">Play</button>'}
          <button type="button" class="btn c au-big" id="au-paste">Paste my club code</button>
          <div class="auth-form" id="au-box" ${paste ? '' : 'hidden'}><label for="au-code">Hold the box and choose Paste. Your club opens by itself.</label><textarea id="au-code" rows="4" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" placeholder="RUT1...."></textarea><label for="au-file">or choose the club file</label><input id="au-file" type="file"></div>
          <div class="auth-err" id="au-err" role="status"></div>
          ${L.length ? '<button type="button" class="btn sm" id="au-new" style="width:100%">Start a new club</button>' : ''}
          <p class="dim auth-note">No name or password needed. Your club is saved on this device. You can rename it in Settings.</p>
          <details class="auth-old"><summary>Get an old online club back</summary><form class="auth-form" id="au-oldf"><label for="au-name">Old club name</label><input id="au-name" type="text" maxlength="16" autocomplete="username" spellcheck="false"><label for="au-pw">Its password</label><input id="au-pw" type="password" autocomplete="current-password"><button class="btn sm" type="submit">Find my club</button></form></details></div>`;
        root.querySelector('#au-oldf').addEventListener('submit', async e => { e.preventDefault(); if (busy) return; busy = true; say('Looking for this club...'); const n = root.querySelector('#au-name').value, w = root.querySelector('#au-pw').value; let a = accounts()[idOf(n)] || null; if (!a) { try { a = await Auth.cloudLogin(n, w); } catch (ex) { a = null; } } if (a) return enter(a); busy = false; say('No online club with this name and password.', true); });
        root.querySelectorAll('[data-club]').forEach(b => b.addEventListener('click', () => { const a = accounts()[idOf(b.dataset.club)]; if (a && !busy) { busy = true; enter(a); } }));
        root.querySelector('#au-new').addEventListener('click', fresh);
        root.querySelector('#au-paste').addEventListener('click', async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { t = ''; }
          if (/RUT1/i.test(t)) return quickIn(t);
          paste = true; const bx = root.querySelector('#au-box'); bx.hidden = false; say(t ? 'The copied text is not a club code. Copy the code on the other site first.' : ''); root.querySelector('#au-code').focus(); });
        const ta = root.querySelector('#au-code'); let tm = 0; ta.addEventListener('input', () => { clearTimeout(tm); if (/RUT1/i.test(ta.value) || ta.value.trim()[0] === '{') tm = setTimeout(() => quickIn(ta.value), 350); else if (ta.value.trim()) say('A club code starts with RUT1.', true); });
        root.querySelector('#au-file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) quickIn(await f.text()); });
        if (Auth._linkErr) { say(Auth._linkErr, true); Auth._linkErr = null; }
      };
      const onPaste = e => { const t = (e.clipboardData || window.clipboardData || { getData: () => '' }).getData('text') || ''; if (!/RUT1/i.test(t)) return; e.preventDefault(); const bx = root.querySelector('#au-code'); if (bx && t.length < 20000) bx.value = t; quickIn(t); };
      document.addEventListener('paste', onPaste, true);
      let introAt = 0; const iv = setInterval(() => { if (!root.isConnected) return clearInterval(iv); if (document.getElementById('fcr-intro')) introAt = Date.now(); }, 100);
      root.addEventListener('click', e => { if (e.isTrusted && (document.getElementById('fcr-intro') || Date.now() - introAt < 600)) { e.stopPropagation(); e.preventDefault(); } }, true);      // the tap that skips the intro never presses a button under it
      render(); if (document.getElementById('fcr-intro')) introAt = Date.now(); document.body.appendChild(root);
    },
  };
  // v424: the link opened while the game is already open in this tab only changes the #: load it again so the club comes in
  try { window.addEventListener('hashchange', () => { if (/[#&]rut=RUT1/i.test(location.hash)) location.reload(); }); } catch (e) { /* ignore */ }
  Auth.idOf = idOf; Auth._gunzip = gunzip;
  RUT.Auth = Auth;
})();
