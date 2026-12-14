/* Golden Brown 3D: encrypted vault helpers, shared by the subscriber login (app/) and the admin panel (admin/).
 *
 * The site is stored encrypted (vault/bundle-<kv>.bin, AES-256-GCM with a content key K).
 * vault/users.json holds key slots, never passwords or personal details:
 *   admin  : the admin key A, wrapped with a key derived from the admin password (PBKDF2-SHA256)
 *   kAdmin : K wrapped with A
 *   users  : per subscriber, K wrapped with a key derived from that subscriber's password, an expiry date,
 *            and (for the admin only) the subscriber's derived key and username, both wrapped with A.
 * Subscribers are looked up by a hash of their username, so usernames are not readable in the public file.
 */
(() => {
  'use strict';
  const te = new TextEncoder(), td = new TextDecoder();
  const b64e = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const b64d = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const hex = u => [...u].map(x => x.toString(16).padStart(2, '0')).join('');
  const norm = u => String(u || '').trim().toLowerCase();
  const ADMIN = 'admin';
  const aad = {
    admin: id => `gb3d|admin|${id}`,
    kAdmin: (id, kv) => `gb3d|k|admin|${id}|${kv}`,
    kUser: (id, h, exp, kv) => `gb3d|k|user|${id}|${h}|${exp}|${kv}`,
    esc: (id, h) => `gb3d|esc|${id}|${h}`,
    name: (id, h) => `gb3d|name|${id}|${h}`,
    bundle: (id, kv) => `gb3d|bundle|${id}|${kv}`,
    tok: id => `gb3d|tok|${id}`,
  };
  async function userHash(id, user) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(`gb3d|user|${id}|${norm(user)}`)))); }
  async function kek(user, pass, salt, it) {
    const base = await crypto.subtle.importKey('raw', te.encode(norm(user) + '\u0000' + pass), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, base, 256));
  }
  const key = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, use);
  async function seal(raw, data, ad) {
    const iv = rnd(12);
    return { i: b64e(iv), w: b64e(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(ad) }, await key(raw, ['encrypt']), data))) };
  }
  async function open(raw, box, ad) {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(box.i), additionalData: te.encode(ad) }, await key(raw, ['decrypt']), b64d(box.w)));
  }
  async function encBundle(K, gz, id, kv) {
    const iv = rnd(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad.bundle(id, kv)) }, await key(K, ['encrypt']), gz));
    return { iv: b64e(iv), ct };
  }
  async function decBundle(K, ct, ivB64, id, kv) {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(ivB64), additionalData: te.encode(aad.bundle(id, kv)) }, await key(K, ['decrypt']), ct));
  }
  // Returns {kind:'admin', A, K}, {kind:'user', K, exp, h} or null.
  async function unlock(U, user, pass) {
    const u = norm(user);
    if (u === ADMIN) {
      try {
        const A = await open(await kek(ADMIN, pass, b64d(U.admin.s), U.it), U.admin, aad.admin(U.id));
        return { kind: 'admin', A, K: await open(A, U.kAdmin, aad.kAdmin(U.id, U.kv)) };
      } catch (e) { return null; }
    }
    const h = await userHash(U.id, u), s = U.users.find(x => x.h === h);
    if (!s) { await kek(u, pass, rnd(16), U.it); return null; } // same cost as a real attempt
    try { return { kind: 'user', K: await open(await kek(u, pass, b64d(s.s), U.it), s.k, aad.kUser(U.id, h, s.exp, U.kv)), exp: s.exp, h }; }
    catch (e) { return null; }
  }
  async function gunzip(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  function unpack(raw) {
    if (td.decode(raw.subarray(0, 4)) !== 'GBX1') throw new Error('bad bundle');
    const ml = new DataView(raw.buffer, raw.byteOffset).getUint32(4, true), man = JSON.parse(td.decode(raw.subarray(8, 8 + ml)));
    const files = {}; let off = 8 + ml;
    for (const f of man) { files[f.p] = raw.subarray(off, off + f.n); off += f.n; }
    return files;
  }
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  const addYear = s => { const [y, m, d] = s.split('-').map(Number); const t = new Date(y + 1, m - 1, d); if (t.getMonth() !== m - 1) t.setDate(0); return iso(t); };
  const fmtDate = s => { const [y, m, d] = String(s).split('-'); return `${d}.${m}.${y}`; };
  const supported = () => !!(window.crypto && crypto.subtle && window.DecompressionStream && window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'));
  window.GBVault = { te, td, b64e, b64d, rnd, hex, norm, ADMIN, aad, userHash, kek, seal, open, encBundle, decBundle, unlock, gunzip, unpack, iso, today, addYear, fmtDate, supported };
})();
