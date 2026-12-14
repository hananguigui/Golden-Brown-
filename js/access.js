// Access and sharing.
// - Admin profile: username + password, kept hashed in the artifact's database (only the artifact's
//   owner/editors can read or write it). The admin sets "my apartments", viewing locks, asking prices,
//   furniture arrangements and furniture locks, creates users and makes a view-only settings link.
// - Users: personal links (#u-…) whose profile is encrypted with the user's own username + password.
// - Share links: #s- (admin settings, view only), #v- (one apartment's visualisation), #m- (marketing card).
// A link carries its settings; anyone holding it can read them. Locks hide apartments in this page,
// they are not a security boundary.

export const BASE = 'https://claude.ai/artifact/8omvWq6LpxLbvkdpYiAiWT';
const enc = new TextEncoder(), dec = new TextDecoder();

// ------------------------------------------------ SHA-256, HMAC, PBKDF2 (WebCrypto when present)
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256(msg) {
  const l = msg.length, nb = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(nb); m.set(msg); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l * 8 / 4294967296));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64);
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + w[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10)) }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer); for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]); return out;
}
function hmac(key, msg) {
  if (key.length > 64) key = sha256(key);
  const ip = new Uint8Array(64 + msg.length), op = new Uint8Array(96);
  for (let i = 0; i < 64; i++) { const k = key[i] || 0; ip[i] = k ^ 0x36; op[i] = k ^ 0x5c }
  ip.set(msg, 64); op.set(sha256(ip), 64); return sha256(op);
}
export async function pbkdf2(pass, salt, it, len) {
  try {
    if (globalThis.crypto && crypto.subtle) {
      const k = await crypto.subtle.importKey('raw', pass, 'PBKDF2', false, ['deriveBits']);
      return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, k, len * 8));
    }
  } catch (e) { /* fall back to the JS version below (same result) */ }
  const out = new Uint8Array(len);
  for (let blk = 1, pos = 0; pos < len; blk++, pos += 32) {
    const s = new Uint8Array(salt.length + 4); s.set(salt); new DataView(s.buffer).setUint32(salt.length, blk);
    let u = hmac(pass, s); const t = u.slice();
    for (let i = 1; i < it; i++) { u = hmac(pass, u); for (let j = 0; j < 32; j++) t[j] ^= u[j] }
    out.set(t.subarray(0, Math.min(32, len - pos)), pos);
  }
  return out;
}
const ITER = 30000;
const rand = n => { const b = new Uint8Array(n); crypto.getRandomValues(b); return b };
const credBytes = (u, p) => enc.encode(String(u).trim().toLowerCase() + '\u0000' + String(p));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => new Uint8Array((s.match(/../g) || []).map(x => parseInt(x, 16)));
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0 }
function stream(key, iv, data) {
  const out = new Uint8Array(data.length);
  for (let i = 0, blk = 0; i < data.length; blk++) {
    const ctr = new Uint8Array(iv.length + 4); ctr.set(iv); new DataView(ctr.buffer).setUint32(iv.length, blk);
    const ks = hmac(key, ctr); for (let j = 0; j < 32 && i < data.length; j++, i++) out[i] = data[i] ^ ks[j];
  }
  return out;
}
export async function seal(u, p, plain) {
  const salt = rand(16), iv = rand(12), km = await pbkdf2(credBytes(u, p), salt, ITER, 64);
  const ct = stream(km.subarray(0, 32), iv, plain), tag = hmac(km.subarray(32), cat(iv, ct)).subarray(0, 16);
  return cat(new Uint8Array([1]), salt, iv, tag, ct);
}
export async function open(u, p, box) {
  if (!box || box[0] !== 1 || box.length < 46) return null;
  const salt = box.subarray(1, 17), iv = box.subarray(17, 29), tag = box.subarray(29, 45), ct = box.subarray(45);
  const km = await pbkdf2(credBytes(u, p), salt, ITER, 64);
  if (!same(hmac(km.subarray(32), cat(iv, ct)).subarray(0, 16), tag)) return null;
  return stream(km.subarray(0, 32), iv, ct);
}
function cat(...a) { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length } return o }

// ------------------------------------------------ compact links (deflate + base62; the hash may only hold letters, digits and hyphens)
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export function b62enc(bytes) { let n = 1n; for (const b of bytes) n = (n << 8n) | BigInt(b); let s = ''; while (n > 0n) { s = B62[Number(n % 62n)] + s; n /= 62n } return s }
export function b62dec(s) { let n = 0n; for (const ch of s) { const i = B62.indexOf(ch); if (i < 0) throw new Error('bad link'); n = n * 62n + BigInt(i) } const out = []; while (n > 1n) { out.push(Number(n & 255n)); n >>= 8n } return new Uint8Array(out.reverse()) }
// raw DEFLATE decoder (RFC 1951): synchronous, so opening a link never waits on browser streams
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CLO = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
export function inflateRaw(src) {
  let pos = 0, bit = 0, n = 0, buf = new Uint8Array(Math.max(256, src.length * 4));
  const put = v => { if (n >= buf.length) { const nb = new Uint8Array(buf.length * 2); nb.set(buf); buf = nb } buf[n++] = v };
  const bits = k => { let v = 0; for (let i = 0; i < k; i++) { if (pos >= src.length) throw new Error('eof'); v |= ((src[pos] >> bit) & 1) << i; if (++bit === 8) { bit = 0; pos++ } } return v };
  const table = lens => { let max = 0; for (const l of lens) if (l > max) max = l; const cnt = new Array(max + 1).fill(0); for (const l of lens) if (l) cnt[l]++; const next = []; let c = 0; for (let b = 1; b <= max; b++) { c = (c + (cnt[b - 1] || 0)) << 1; next[b] = c } const m = new Map(); lens.forEach((l, s) => { if (l) m.set(l * 65536 + next[l]++, s) }); return { m, max } };
  const sym = t => { let c = 0; for (let l = 1; l <= t.max; l++) { c = (c << 1) | bits(1); const s = t.m.get(l * 65536 + c); if (s !== undefined) return s } throw new Error('bad code') };
  let fin = 0;
  while (!fin) {
    fin = bits(1); const type = bits(2);
    if (type === 0) { if (bit) { bit = 0; pos++ } if (pos + 4 > src.length) throw new Error('eof'); const len = src[pos] | src[pos + 1] << 8; pos += 4; if (pos + len > src.length) throw new Error('eof'); for (let i = 0; i < len; i++) put(src[pos++]); continue }
    let lt, dt;
    if (type === 1) { const l = []; for (let i = 0; i < 288; i++) l.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8); lt = table(l); dt = table(new Array(30).fill(5)) }
    else if (type === 2) {
      const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Array(19).fill(0);
      for (let i = 0; i < hc; i++) cl[CLO[i]] = bits(3);
      const ct = table(cl), lens = [];
      while (lens.length < hl + hd) { const s = sym(ct); if (s < 16) lens.push(s); else if (s === 16) { if (!lens.length) throw new Error('bad'); const p = lens[lens.length - 1]; for (let r = 3 + bits(2); r > 0; r--) lens.push(p) } else if (s === 17) { for (let r = 3 + bits(3); r > 0; r--) lens.push(0) } else { for (let r = 11 + bits(7); r > 0; r--) lens.push(0) } }
      lt = table(lens.slice(0, hl)); dt = table(lens.slice(hl, hl + hd));
    } else throw new Error('bad block');
    for (;;) { const s = sym(lt); if (s < 256) put(s); else if (s === 256) break; else { const i = s - 257; if (i >= 29) throw new Error('bad len'); const len = LB[i] + bits(LE[i]); const ds = sym(dt); if (ds >= 30) throw new Error('bad dist'); const d = DB[ds] + bits(DE[ds]); if (d > n) throw new Error('bad dist'); for (let k = 0; k < len; k++) put(buf[n - d]) } }
  }
  return buf.slice(0, n);
}
const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
async function zip(bytes) {
  try {
    if (typeof CompressionStream === 'undefined') throw 0;
    const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(bytes).catch(() => { }); w.close().catch(() => { });
    const out = new Uint8Array(await within(new Response(cs.readable).arrayBuffer(), 2500)), back = inflateRaw(out);
    if (back.length !== bytes.length || back.some((v, i) => v !== bytes[i]) || out.length >= bytes.length) throw 0;
    return cat(new Uint8Array([1]), out);
  } catch (e) { return cat(new Uint8Array([0]), bytes) }
}
async function unzip(b) { return b[0] === 0 ? b.subarray(1) : inflateRaw(b.subarray(1)) }
export async function packJSON(o) { return zip(enc.encode(JSON.stringify(o))) }
export async function unpackJSON(b) { return JSON.parse(dec.decode(await unzip(b))) }

// ------------------------------------------------ helpers
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const ss = { get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null') } catch (e) { return null } }, set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const nis = n => '₪' + Math.round(n).toLocaleString('he-IL');
const r2 = v => Math.round(v * 100) / 100;
export function packFurn(st) {
  if (!st) return null; const o = {};
  if (st.sofa) o.sofa = { t: st.sofa.t, c: st.sofa.c, x: r2(st.sofa.x), z: r2(st.sofa.z), r: r2(st.sofa.r) };
  if (st.dine) o.dine = { s: st.dine.s, m: st.dine.m, n: st.dine.n, x: r2(st.dine.x), z: r2(st.dine.z), r: r2(st.dine.r) };
  if (st.coffee) o.coffee = { s: st.coffee.s, m: st.coffee.m, x: r2(st.coffee.x), z: r2(st.coffee.z), r: r2(st.coffee.r) };
  return o;
}
function validFurn(f) {
  if (!f || typeof f !== 'object') return null; const o = {};
  const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 60;
  if (f.sofa && num(f.sofa.x) && num(f.sofa.z) && num(f.sofa.r) && /^(s3|s4|chR|chL|crR|crL)$/.test(f.sofa.t)) o.sofa = { t: f.sofa.t, c: /^#[0-9a-fA-F]{6}$/.test(f.sofa.c) ? f.sofa.c : '#8e8a84', x: f.sofa.x, z: f.sofa.z, r: f.sofa.r };
  if (f.dine && num(f.dine.x) && num(f.dine.z) && num(f.dine.r) && /^(round|oval|square|rect)$/.test(f.dine.s)) o.dine = { s: f.dine.s, m: /^(wood|marble|stone|glass)$/.test(f.dine.m) ? f.dine.m : 'wood', n: [4, 6, 8].includes(f.dine.n) ? f.dine.n : 4, x: f.dine.x, z: f.dine.z, r: f.dine.r };
  if (f.coffee && num(f.coffee.x) && num(f.coffee.z) && num(f.coffee.r) && /^(round|oval|square|rect)$/.test(f.coffee.s)) o.coffee = { s: f.coffee.s, m: /^(wood|marble|stone|glass)$/.test(f.coffee.m) ? f.coffee.m : 'wood', x: f.coffee.x, z: f.coffee.z, r: f.coffee.r };
  return Object.keys(o).length ? o : null;
}

// ------------------------------------------------ the access controller
export function initAccess(o) {
  const { UNITS, unitByN, toast, onChange, goApt, planImage } = o;
  const ALL = [...UNITS[1], ...UNITS[2]].map(u => u.n).sort((a, b) => a - b);
  const isUnit = n => ALL.includes(n);
  const nums = a => Array.isArray(a) ? [...new Set(a.map(Number).filter(isUnit))] : [];
  const defCfg = () => ({ mine: [83], lock: [], price: {}, sp: 1, furn: {}, flock: [] });
  function norm(c) {
    c = c && typeof c === 'object' ? c : {};
    const price = {}; if (c.price && typeof c.price === 'object') for (const k in c.price) { const n = +k, v = +c.price[k]; if (isUnit(n) && v > 0 && v < 1e9) price[n] = Math.round(v) }
    const furn = {}; if (c.furn && typeof c.furn === 'object') for (const k in c.furn) { const n = +k, f = validFurn(c.furn[k]); if (isUnit(n) && f) furn[n] = f }
    const mine = nums(c.mine);
    return { mine: c.mine ? mine : [83], lock: nums(c.lock), price, sp: c.sp === 0 ? 0 : 1, furn, flock: nums(c.flock) };
  }
  const S = { role: 'guest', link: null, cfg: defCfg(), user: null, box: null, lk: null, db: null, write: false, owner: false, dbCfg: null, dbLoaded: false, saving: false, again: false };

  // ---------- apartment-only views (user, #v-, #m-)
  function aptCfg(n, price, furn, flock) { return { mine: [n], lock: ALL.filter(x => x !== n), price: price ? { [n]: price } : {}, sp: price ? 1 : 0, furn: furn ? { [n]: furn } : {}, flock: flock ? [n] : [] } }
  // the admin's furniture lock reaches a user's apartment live only when the database is readable (user signed in to Claude);
  // users created while it was on got a link without edit permission
  const adminFlock = n => !!(S.dbCfg && S.dbCfg.flock.includes(n));
  function userCfg() {
    const u = S.user, loc = ls.get('gb3d_u_' + u.name) || {}, al = adminFlock(u.n);
    const furn = al ? (S.dbCfg.furn[u.n] || validFurn(u.f)) : (validFurn(loc.furn) || validFurn(u.f));
    const price = loc.price > 0 ? loc.price : u.p || 0;
    return aptCfg(u.n, price, furn, !u.e || !!loc.flock || al);
  }

  // ---------- hash
  async function readHash() {
    const h = (location.hash || '').replace(/^#/, '');
    const m = /^([svmu])-([0-9A-Za-z]{4,})$/.exec(h);
    S.link = null; S.box = null; S.lk = null;
    if (!m) return;
    try {
      const bytes = b62dec(m[2]);
      if (m[1] === 'u') { S.link = 'u'; S.box = bytes; return }
      const d = await unpackJSON(bytes);
      S.link = m[1]; S.lk = d;
      if (m[1] === 's') S.cfg = norm(d);
      else if (isUnit(+d.n)) S.cfg = aptCfg(+d.n, +d.p > 0 ? Math.round(+d.p) : 0, validFurn(d.f), true);
      else S.link = null;
    } catch (e) { S.link = null; toast('הקישור אינו תקין') }
  }

  // ---------- database (owner settings for signed-in viewers; admin profile)
  async function connect() {
    const C = globalThis.claude; if (!C || typeof C.use !== 'function') return;
    try { S.db = await C.use('db') } catch (e) { S.db = null }
    let user = null; try { user = await C.use('user') } catch (e) { }
    if (user) { try { S.owner = !!(await user.isOwner()) } catch (e) { } try { S.write = !!(await user.canEdit()) || S.owner } catch (e) { } }
    if (!S.db) return;
    const t = setTimeout(() => { if (!S.dbLoaded) S.dbLoaded = 'late' }, 10000);
    try {
      S.db.doc('gb/config').onSnapshot(snap => {
        if (snap.metadata && snap.metadata.fromCache === false) { S.dbLoaded = true; clearTimeout(t) }
        S.dbCfg = snap.exists ? norm(snap.data()) : null;
        if (S.role === 'guest' || (S.role === 'admin' && !S.dirty)) { S.cfg = S.dbCfg ? structuredClone(S.dbCfg) : defCfg(); onChange('cfg') }
        else if (S.role === 'user' && S.user) { S.cfg = userCfg(); onChange('cfg') }
      }, () => { clearTimeout(t) });
    } catch (e) { }
  }
  async function saveCfg() {
    if (S.role !== 'admin' || !S.db) return;
    if (S.saving) { S.again = true; return }
    S.saving = true;
    try { await S.db.doc('gb/config').set(JSON.parse(JSON.stringify(S.cfg))) } catch (e) { toast('השמירה נכשלה: ' + (e && e.code || 'שגיאה')) }
    S.saving = false; if (S.again) { S.again = false; saveCfg() }
  }
  let saveT = 0; const saveSoon = () => { S.dirty = true; clearTimeout(saveT); saveT = setTimeout(saveCfg, 700) };

  // ---------- public API
  const api = {
    get role() { return S.role }, get cfg() { return S.cfg }, get user() { return S.user }, get link() { return S.link },
    mine: () => S.cfg.mine, isMine: n => S.cfg.mine.includes(n), primary: () => S.cfg.mine[0] || null,
    markedLocked: n => S.cfg.lock.includes(n),
    isLocked: n => S.role !== 'admin' && S.cfg.lock.includes(n),
    price: n => (S.cfg.sp && S.cfg.price[n]) || 0,
    furn: n => S.cfg.furn[n] || null,
    furnLocked: n => S.cfg.flock.includes(n),
    canEditFurn: n => S.role === 'admin' ? true : S.role === 'user' ? (S.user.e && S.user.n === n && !S.cfg.flock.includes(n)) : false,
    showContract: n => n === 83 && (S.role === 'admin' || (S.role === 'guest' && S.cfg.mine.includes(83))),
    devPrice: () => S.role === 'admin' || S.role === 'guest',
    saveFurn(n, st) {
      const f = validFurn(packFurn(st)); if (!f) return;
      if (S.role === 'admin') { S.cfg.furn[n] = f; saveSoon() }
      else if (S.role === 'user' && S.user.n === n) { const loc = ls.get('gb3d_u_' + S.user.name) || {}; loc.furn = f; ls.set('gb3d_u_' + S.user.name, loc); S.cfg.furn[n] = f }
    },
    resetFurn(n) {
      if (S.role === 'admin') { delete S.cfg.furn[n]; saveSoon() }
      else if (S.role === 'user') { const loc = ls.get('gb3d_u_' + S.user.name) || {}; delete loc.furn; ls.set('gb3d_u_' + S.user.name, loc); S.cfg = userCfg() }
      onChange('furn');
    },
    setFurnLock(n, on) {
      if (S.role === 'admin') { S.cfg.flock = on ? [...new Set([...S.cfg.flock, n])] : S.cfg.flock.filter(x => x !== n); saveSoon() }
      else if (S.role === 'user' && S.user.e) { const loc = ls.get('gb3d_u_' + S.user.name) || {}; loc.flock = !!on; ls.set('gb3d_u_' + S.user.name, loc); S.cfg = userCfg() }
      onChange('furn');
    },
    openPanel, openLogin, shareApt, logout,
  };

  // ------------------------------------------------ dialogs
  const dlg = document.getElementById('dlg'), body = document.getElementById('dlgBody');
  function show(html, wide) { body.innerHTML = html; dlg.classList.toggle('wide', !!wide); dlg.style.display = 'flex'; const f = body.querySelector('input,button'); if (f) setTimeout(() => f.focus(), 30); }
  function close() { dlg.style.display = 'none'; body.innerHTML = '' }
  dlg.addEventListener('click', e => { if (e.target === dlg) close() });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dlg.style.display === 'flex') close() });
  const q = s => body.querySelector(s);
  async function copy(text, inp) {
    try { await navigator.clipboard.writeText(text); toast('הקישור הועתק'); return } catch (e) { }
    try { if (inp) { inp.focus(); inp.select(); if (document.execCommand('copy')) { toast('הקישור הועתק'); return } } } catch (e) { }
    toast('סמנו את הקישור והעתיקו ידנית');
  }
  function shareBlock(url, msg, subj) {
    const t = encodeURIComponent(msg + '\n' + url);
    return `<div class="share"><input class="lnk" readonly value="${esc(url)}" aria-label="קישור"><div class="row">
      <button class="cp" data-u="${esc(url)}">העתקת קישור</button>
      <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${t}">וואטסאפ</a>
      <a class="btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(msg)}">טלגרם</a>
      <a class="btn" href="mailto:?subject=${encodeURIComponent(subj || msg)}&body=${t}">מייל</a></div></div>`;
  }
  function wireShare(root = body) { root.querySelectorAll('button.cp').forEach(b => b.onclick = () => copy(b.dataset.u, b.closest('.share').querySelector('.lnk'))) }
  const aptLabel = n => { const r = unitByN(n); return r ? `דירה ${n} · בניין ${r.b} · קומה ${r.f} · ${r.u.r} חד׳` : 'דירה ' + n };

  // ---------- login
  function openLogin(msg) {
    const userLink = S.link === 'u' && S.box;
    if (!userLink && !S.db) { show(`<h2>כניסת מנהל</h2><p>כניסת מנהל פועלת כשבעל ההדמיה מחובר ל-Claude ופותח אותה מהקישור הרגיל.</p><p class="note">משתמשים שקיבלו קישור אישי נכנסים דרך הקישור שלהם.</p><div class="row"><button id="dX">סגירה</button></div>`); q('#dX').onclick = close; return }
    show(`<h2>${userLink ? 'כניסה לאזור האישי' : 'כניסת מנהל'}</h2>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <form id="lgF" autocomplete="on"><label>שם משתמש<input id="lgU" autocomplete="username" required maxlength="60"></label>
      <label>סיסמה<input id="lgP" type="password" autocomplete="current-password" required maxlength="120"></label>
      <div class="row"><button type="submit" class="on">כניסה</button><button type="button" id="dX">ביטול</button></div><p class="note" id="lgN"></p></form>`);
    q('#dX').onclick = close;
    q('#lgF').onsubmit = async e => {
      e.preventDefault(); const u = q('#lgU').value.trim(), p = q('#lgP').value; if (!u || !p) return;
      q('#lgN').textContent = 'בודק…';
      if (userLink) {
        const plain = await open(u, p, S.box);
        if (!plain) { q('#lgN').textContent = 'שם המשתמש או הסיסמה שגויים'; return }
        let prof; try { prof = await unpackJSON(plain) } catch (er) { prof = null }
        if (!prof || !isUnit(+prof.n)) { q('#lgN').textContent = 'הקישור פגום'; return }
        S.user = { name: String(prof.name || u).slice(0, 60), n: +prof.n, e: !!prof.e, p: +prof.p > 0 ? Math.round(+prof.p) : 0, f: validFurn(prof.f) };
        S.role = 'user'; S.cfg = userCfg(); ss.set('gb3d_user', { box: hex(S.box), user: S.user });
        close(); onChange('role'); toast('שלום, ' + S.user.name); goApt(S.user.n, 'doll'); return;
      }
      if (!S.write) { q('#lgN').textContent = 'רק בעל ההדמיה (או עורך שהוזמן) יכול להיכנס כמנהל.'; return }
      let cred = null; try { const s = await S.db.doc('adm/cred').get(); cred = s.exists ? s.data() : null } catch (er) { q('#lgN').textContent = 'אין חיבור למסד הנתונים כרגע'; return }
      if (!cred) { setupAdmin(u, p); return }
      const h = await pbkdf2(credBytes(u, p), unhex(cred.s), cred.it || ITER, 32);
      if (String(cred.u) !== u.toLowerCase() || !same(h, unhex(cred.h))) { q('#lgN').textContent = 'שם המשתמש או הסיסמה שגויים'; return }
      becomeAdmin(u);
    };
  }
  function setupAdmin(u, p) {
    show(`<h2>יצירת פרופיל מנהל</h2><p>זו הכניסה הראשונה. הפרטים שתבחרו יהיו שם המשתמש והסיסמה של פרופיל העריכה.</p>
      <form id="suF"><label>שם משתמש<input id="suU" value="${esc(u)}" required maxlength="60" autocomplete="username"></label>
      <label>סיסמה (8 תווים לפחות)<input id="suP" type="password" value="" required minlength="8" maxlength="120" autocomplete="new-password"></label>
      <label>אימות סיסמה<input id="suP2" type="password" required minlength="8" maxlength="120" autocomplete="new-password"></label>
      <div class="row"><button type="submit" class="on">יצירה וכניסה</button><button type="button" id="dX">ביטול</button></div><p class="note" id="suN"></p></form>`);
    q('#suP').value = p; q('#dX').onclick = close;
    q('#suF').onsubmit = async e => {
      e.preventDefault(); const uu = q('#suU').value.trim(), p1 = q('#suP').value, p2 = q('#suP2').value;
      if (p1.length < 8) { q('#suN').textContent = 'הסיסמה קצרה מדי'; return } if (p1 !== p2) { q('#suN').textContent = 'הסיסמאות אינן תואמות'; return }
      await writeCred(uu, p1) && becomeAdmin(uu);
    };
  }
  async function writeCred(u, p) {
    const salt = rand(16), h = await pbkdf2(credBytes(u, p), salt, ITER, 32);
    try { await S.db.doc('adm/cred').set({ u: u.toLowerCase(), s: hex(salt), h: hex(h), it: ITER, at: new Date().toISOString() }); return true }
    catch (e) { toast('השמירה נכשלה: ' + (e && e.code || 'שגיאה')); return false }
  }
  function becomeAdmin(u) {
    S.role = 'admin'; S.admin = u; S.cfg = S.dbCfg ? structuredClone(S.dbCfg) : defCfg(); ss.set('gb3d_admin', 1);
    close(); onChange('role'); toast('נכנסת כמנהל'); openPanel();
  }
  function logout() {
    const was = S.role; S.role = 'guest'; S.user = null; ss.set('gb3d_admin', null); ss.set('gb3d_user', null);
    S.cfg = S.link === 's' || S.link === 'v' || S.link === 'm' ? S.cfg : (S.dbCfg ? structuredClone(S.dbCfg) : defCfg());
    if (S.link === 'u') S.cfg = { ...defCfg(), lock: ALL.slice() };
    if (S.link) S.role = 'link';
    close(); onChange('role'); toast(was === 'admin' ? 'יצאת מפרופיל המנהל' : 'יצאת מהאזור האישי');
  }

  // ---------- panels
  function openPanel(tab) {
    if (S.role === 'admin') return adminPanel(tab || 'apts');
    if (S.role === 'user') return userPanel();
    openLogin();
  }
  function tabs(cur) {
    const T = [['apts', 'דירות'], ['users', 'משתמשים'], ['share', 'שיתוף'], ['acct', 'חשבון']];
    return `<div class="tabs" role="tablist">${T.map(([k, t]) => `<button role="tab" data-t="${k}" class="${k === cur ? 'on' : ''}" aria-selected="${k === cur}">${t}</button>`).join('')}</div>`;
  }
  function wireTabs() { body.querySelectorAll('.tabs button').forEach(b => b.onclick = () => adminPanel(b.dataset.t)) }
  function adminPanel(tab) {
    if (tab === 'apts') return aptsTab();
    if (tab === 'users') return usersTab();
    if (tab === 'share') return shareTab();
    return acctTab();
  }
  function aptsTab() {
    const C = S.cfg, rows = [];
    for (const b of [2, 1]) for (const u of [...UNITS[b]].sort((x, y) => y.f - x.f || x.n - y.n)) {
      rows.push(`<tr data-n="${u.n}"><td><b>${u.n}</b></td><td>${b} / ${u.f}</td><td>${esc(u.t)} · ${u.r} חד׳</td>
        <td><input type="checkbox" class="cM" ${C.mine.includes(u.n) ? 'checked' : ''} aria-label="שלי ${u.n}"></td>
        <td><input type="checkbox" class="cL" ${C.lock.includes(u.n) ? 'checked' : ''} aria-label="נעולה ${u.n}"></td>
        <td><input type="checkbox" class="cF" ${C.flock.includes(u.n) ? 'checked' : ''} aria-label="רהיטים נעולים ${u.n}"></td>
        <td><input class="cP" inputmode="numeric" placeholder="—" value="${C.price[u.n] || ''}" aria-label="מחיר מבוקש ${u.n}"></td></tr>`);
    }
    show(`<h2>פרופיל מנהל</h2>${tabs('apts')}
      <div class="row tools"><input id="aF" placeholder="חיפוש מספר דירה / קומה" aria-label="חיפוש">
      <label class="chk"><input type="checkbox" id="aSP" ${C.sp ? 'checked' : ''}> הצגת מחיר מבוקש</label></div>
      <div class="row tools"><button data-a="allMine">כל הדירות שלי</button><button data-a="noMine">ניקוי "שלי"</button><button data-a="lockOthers">נעילת כל הדירות שאינן שלי</button><button data-a="unlock">ביטול כל הנעילות</button></div>
      <div class="tbl"><table><thead><tr><th>דירה</th><th>בניין / קומה</th><th>טיפוס</th><th>שלי</th><th>נעולה לצפייה</th><th>רהיטים נעולים</th><th>מחיר מבוקש ₪</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      <p class="note">השינויים נשמרים אוטומטית ומוצגים לכל מי שפותח את ההדמיה מחובר. מי שמקבל קישור צפייה רואה את ההגדרות שהיו בעת יצירת הקישור.</p>
      <p class="note">"נעולה לצפייה": הדירה מכוסה ואי אפשר להיכנס אליה. "רהיטים נעולים": משתמשים לא יכולים לשנות את הסידור. משתמשים שייווצרו מעכשיו יקבלו את הנעילה בקישור, ומשתמשים קיימים יקבלו אותה כשהם מחוברים ל-Claude.</p>
      <div class="row"><button id="dX">סגירה</button></div>`, true);
    wireTabs(); q('#dX').onclick = close;
    const upd = () => { saveSoon(); onChange('cfg') };
    body.querySelectorAll('tbody tr').forEach(tr => {
      const n = +tr.dataset.n;
      tr.querySelector('.cM').onchange = e => { const C = S.cfg; C.mine = e.target.checked ? [...new Set([...C.mine, n])] : C.mine.filter(x => x !== n); upd() };
      tr.querySelector('.cL').onchange = e => { const C = S.cfg; C.lock = e.target.checked ? [...new Set([...C.lock, n])] : C.lock.filter(x => x !== n); upd() };
      tr.querySelector('.cF').onchange = e => { const C = S.cfg; C.flock = e.target.checked ? [...new Set([...C.flock, n])] : C.flock.filter(x => x !== n); upd() };
      tr.querySelector('.cP').onchange = e => { const C = S.cfg; const v = Math.round(+String(e.target.value).replace(/[^\d.]/g, '')); if (v > 0 && v < 1e9) C.price[n] = v; else { delete C.price[n]; e.target.value = '' } upd() };
    });
    q('#aSP').onchange = e => { S.cfg.sp = e.target.checked ? 1 : 0; upd() };
    q('#aF').oninput = e => { const s = e.target.value.trim(); body.querySelectorAll('tbody tr').forEach(tr => { tr.style.display = !s || tr.textContent.includes(s) ? '' : 'none' }) };
    body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a, C = S.cfg;
      if (a === 'allMine') C.mine = ALL.slice(); if (a === 'noMine') C.mine = []; if (a === 'lockOthers') C.lock = ALL.filter(x => !C.mine.includes(x)); if (a === 'unlock') C.lock = [];
      upd(); aptsTab();
    });
  }
  async function usersTab() {
    const opts = ALL.map(n => `<option value="${n}">${esc(aptLabel(n))}</option>`).join('');
    show(`<h2>פרופיל מנהל</h2>${tabs('users')}
      <h3>משתמש חדש</h3><p class="note">משתמשים רואים רק את הדירה שלהם, יכולים לשתף ממנה קישור הדמיה וקישור שיווקי, ולערוך רהיטים אם תאפשרו.</p>
      <form id="nuF" class="grid2"><label>שם משתמש<input id="nuU" required maxlength="40" autocomplete="off"></label>
      <label>סיסמה (6 תווים לפחות)<input id="nuP" required minlength="6" maxlength="80" autocomplete="new-password"></label>
      <label>דירה<select id="nuN">${opts}</select></label>
      <label>מחיר מבוקש ₪ (רשות)<input id="nuPr" inputmode="numeric" placeholder="—"></label>
      <label class="chk"><input type="checkbox" id="nuE" checked> מותר לערוך רהיטים <small id="nuEn" style="color:var(--mute)"></small></label>
      <div class="row"><button type="submit" class="on">יצירת משתמש וקישור</button></div></form>
      <div id="nuOut"></div><h3>משתמשים קיימים</h3><div id="uList" class="note">טוען…</div>
      <div class="row"><button id="dX">סגירה</button></div>`, true);
    wireTabs(); q('#dX').onclick = close;
    const mineN = S.cfg.mine[0]; if (mineN) q('#nuN').value = mineN;
    q('#nuN').onchange = () => { const n = +q('#nuN').value, fl = S.cfg.flock.includes(n); q('#nuPr').value = S.cfg.price[n] || ''; q('#nuE').checked = !fl; q('#nuE').disabled = fl; q('#nuEn').textContent = fl ? '(הרהיטים בדירה זו נעולים בלשונית "דירות")' : '' }; q('#nuN').onchange();
    q('#nuF').onsubmit = async e => {
      e.preventDefault(); const name = q('#nuU').value.trim(), pass = q('#nuP').value, n = +q('#nuN').value, pr = Math.round(+String(q('#nuPr').value).replace(/[^\d.]/g, '')) || 0, ed = q('#nuE').checked;
      if (!name || pass.length < 6) return;
      q('#nuOut').innerHTML = '<p class="note">מצפין…</p>';
      const prof = { name, n, e: ed ? 1 : 0, p: pr > 0 ? pr : 0, f: S.cfg.furn[n] || null, at: Date.now() };
      const box = await seal(name, pass, await packJSON(prof)), url = BASE + '#u-' + b62enc(box);
      const id = 'u' + hex(rand(6));
      try { await S.db.doc('admu/' + id).set({ name, n, e: ed ? 1 : 0, at: new Date().toISOString(), url }) } catch (er) { toast('שמירת המשתמש ברשימה נכשלה (הקישור עדיין תקף)') }
      q('#nuOut').innerHTML = `<div class="okbox"><b>המשתמש נוצר.</b> שלחו את הקישור ואת הסיסמה (מומלץ בנפרד). את הסיסמה לא ניתן לשחזר.${shareBlock(url, 'הקישור האישי שלך להדמיית הדירה בפרויקט Golden Brown', 'גישה להדמיית הדירה')}</div>`;
      wireShare(q('#nuOut')); q('#nuF').reset(); if (S.cfg.mine[0]) q('#nuN').value = S.cfg.mine[0]; q('#nuN').onchange(); listUsers();
    };
    listUsers();
  }
  async function listUsers() {
    const box = q('#uList'); if (!box) return;
    let docs = []; try { const s = await S.db.collection('admu').get(); docs = s.docs.filter(d => d.exists) } catch (e) { box.textContent = 'לא ניתן לטעון את הרשימה כרגע'; return }
    if (!q('#uList')) return;
    if (!docs.length) { box.textContent = 'עדיין אין משתמשים.'; return }
    box.innerHTML = `<table class="ul"><thead><tr><th>משתמש</th><th>דירה</th><th>עריכה</th><th>נוצר</th><th></th></tr></thead><tbody>${docs.map(d => { const v = d.data() || {}; return `<tr data-id="${esc(d.id)}"><td>${esc(v.name)}</td><td>${esc(v.n)}</td><td>${v.e ? 'כן' : 'לא'}</td><td>${esc(String(v.at || '').slice(0, 10))}</td><td><button class="cpU" data-u="${esc(v.url || '')}">העתקת קישור</button> <button class="rmU">מחיקה</button></td></tr>` }).join('')}</tbody></table><p class="note">מחיקה מוציאה את המשתמש מהרשימה. קישור שכבר נשלח ממשיך להיפתח עם הסיסמה שלו.</p>`;
    box.querySelectorAll('.cpU').forEach(b => b.onclick = () => copy(b.dataset.u));
    box.querySelectorAll('.rmU').forEach(b => b.onclick = async () => { const id = b.closest('tr').dataset.id; try { await S.db.doc('admu/' + id).delete() } catch (e) { } listUsers() });
  }
  async function shareTab() {
    show(`<h2>פרופיל מנהל</h2>${tabs('share')}<h3>קישור צפייה בלבד עם ההגדרות שלך</h3>
      <p class="note">הקישור כולל את הדירות שלך, הנעילות, המחירים וסידורי הרהיטים כפי שהם עכשיו. מי שפותח אותו לא יכול לשנות דבר.</p><div id="shOut" class="note">יוצר קישור…</div>
      <p class="note">כדי שאחרים יוכלו לפתוח קישור, ההדמיה עצמה צריכה להיות משותפת. משתפים אותה מכפתור השיתוף ב-claude.ai, למשל כקישור ציבורי.</p>
      <div class="row"><button id="dX">סגירה</button></div>`, true);
    wireTabs(); q('#dX').onclick = close;
    const c = S.cfg, url = BASE + '#s-' + b62enc(await packJSON({ mine: c.mine, lock: c.lock, price: c.price, sp: c.sp, furn: c.furn, flock: c.flock }));
    if (!q('#shOut')) return;
    q('#shOut').innerHTML = shareBlock(url, 'הדמיית תלת מימד של פרויקט Golden Brown', 'הדמיית הפרויקט'); wireShare(q('#shOut'));
  }
  function acctTab() {
    show(`<h2>פרופיל מנהל</h2>${tabs('acct')}<h3>שינוי שם משתמש וסיסמה</h3>
      <form id="cpF" class="grid2"><label>שם משתמש<input id="cpU" value="${esc(S.admin || '')}" required maxlength="60" autocomplete="username"></label>
      <label>סיסמה חדשה<input id="cpP" type="password" required minlength="8" maxlength="120" autocomplete="new-password"></label>
      <label>אימות<input id="cpP2" type="password" required minlength="8" maxlength="120" autocomplete="new-password"></label>
      <div class="row"><button type="submit">עדכון</button></div><p class="note" id="cpN"></p></form>
      <div class="row"><button id="lo">יציאה מפרופיל המנהל</button><button id="dX">סגירה</button></div>`, true);
    wireTabs(); q('#dX').onclick = close; q('#lo').onclick = logout;
    q('#cpF').onsubmit = async e => { e.preventDefault(); const u = q('#cpU').value.trim(), p = q('#cpP').value; if (p !== q('#cpP2').value) { q('#cpN').textContent = 'הסיסמאות אינן תואמות'; return } if (await writeCred(u, p)) { S.admin = u; q('#cpN').textContent = 'עודכן' } };
  }
  function userPanel() {
    const u = S.user, loc = ls.get('gb3d_u_' + u.name) || {}, price = loc.price > 0 ? loc.price : u.p || 0, ce = u.e && !adminFlock(u.n);
    show(`<h2>האזור האישי · ${esc(u.name)}</h2><p>${esc(aptLabel(u.n))}</p>
      <div class="row"><button id="uGo">לדירה שלי</button><button id="uWalk">סיור בדירה</button>${ce ? '<button id="uEd">עיצוב רהיטים</button>' : ''}</div>
      ${ce ? `<label class="chk"><input type="checkbox" id="uFl" ${loc.flock ? 'checked' : ''}> נעילת סידור הרהיטים</label>` : `<p class="note">${u.e ? 'סידור הרהיטים ננעל על ידי המנהל.' : 'סידור הרהיטים נקבע על ידי המנהל.'}</p>`}
      <h3>שיתוף הדירה</h3>
      <div class="grid2"><label>מחיר מבוקש ₪<input id="uPr" inputmode="numeric" value="${price || ''}" placeholder="—"></label>
      <label>פרטי קשר לכרטיס השיווקי (רשות)<input id="uCt" maxlength="80" value="${esc(loc.contact || '')}" placeholder="למשל: לפרטים 050-0000000"></label></div>
      <div class="row"><button id="uMk" class="on">יצירת קישורים</button></div><div id="uOut"></div>
      <div class="row"><button id="lo">יציאה</button><button id="dX">סגירה</button></div>`, true);
    q('#dX').onclick = close; q('#lo').onclick = logout;
    q('#uGo').onclick = () => { close(); goApt(u.n, 'doll') }; q('#uWalk').onclick = () => { close(); goApt(u.n, 'walk') };
    if (ce) { q('#uEd').onclick = () => { close(); goApt(u.n, 'edit') }; q('#uFl').onchange = e => api.setFurnLock(u.n, e.target.checked) }
    q('#uMk').onclick = async () => {
      const pr = Math.round(+String(q('#uPr').value).replace(/[^\d.]/g, '')) || 0, ct = q('#uCt').value.trim().slice(0, 80);
      const l2 = ls.get('gb3d_u_' + u.name) || {}; l2.price = pr; l2.contact = ct; ls.set('gb3d_u_' + u.name, l2); S.cfg = userCfg(); onChange('cfg');
      q('#uOut').innerHTML = await shareHTML(u.n, pr, S.cfg.furn[u.n], ct); wireShare(q('#uOut'));
    };
  }
  async function shareHTML(n, pr, furn, contact) {
    const f = packFurn(furn), v = BASE + '#v-' + b62enc(await packJSON({ n, p: pr || 0, f })), m = BASE + '#m-' + b62enc(await packJSON({ n, p: pr || 0, f, c: contact || '' }));
    const r = unitByN(n), what = r ? `דירת ${r.u.r} חדרים, קומה ${r.f}` : 'דירה';
    return `<h3>קישור הדמיה</h3>${shareBlock(v, `הדמיית תלת מימד של ה${what} בפרויקט Golden Brown`, 'הדמיית הדירה')}
      <h3>קישור שיווקי</h3>${shareBlock(m, `למכירה: ${what} בפרויקט Golden Brown${pr ? ' · ' + nis(pr) : ''}`, 'דירה למכירה')}
      <p class="note">הקישורים כוללים את סידור הרהיטים והמחיר כפי שהם עכשיו. אתם מחליטים למי לשלוח אותם. כדי שאחרים יוכלו לפתוח אותם, בעל ההדמיה צריך לשתף אותה ב-claude.ai (למשל כקישור ציבורי).</p>`;
  }
  async function shareApt(n) {
    if (S.role === 'user' && S.user.n === n) return userPanel();
    if (S.role !== 'admin') return;
    show(`<h2>שיתוף ${esc(aptLabel(n))}</h2><div id="saOut" class="note">יוצר קישורים…</div><div class="row"><button id="dX">סגירה</button></div>`, true);
    q('#dX').onclick = close; q('#saOut').innerHTML = await shareHTML(n, S.cfg.price[n] || 0, S.cfg.furn[n], ''); wireShare(q('#saOut'));
  }

  // ---------- marketing card (#m-)
  function marketing() {
    const d = S.lk, n = +d.n, r = unitByN(n); if (!r) return;
    const u = r.u, pr = +d.p > 0 ? Math.round(+d.p) : 0, img = planImage ? planImage(n, validFurn(d.f)) : '';
    const el = document.getElementById('mkt');
    el.innerHTML = `<div class="mk"><div class="mkHead"><small>Golden Brown · בניין ${r.b}</small><h2>דירת ${u.r} חדרים · קומה ${r.f}</h2>${pr ? `<div class="mkPrice">${nis(pr)}</div>` : ''}</div>
      ${img ? `<img class="mkPlan" alt="תוכנית הדירה עם ריהוט" src="${img}">` : ''}
      <div class="kv"><div><small>שטח דירה</small><b>${esc(u.a)} מ"ר</b></div><div><small>מרפסת / גינה</small><b>${esc(u.bal)} מ"ר</b></div><div><small>חניות</small><b>${esc(u.pk)}</b></div><div><small>מחסן</small><b>${u.st ? esc(u.st) + ' מ"ר' : '—'}</b></div><div><small>טיפוס</small><b>${esc(u.t)}</b></div><div><small>מספר דירה</small><b>${n}</b></div></div>
      ${d.c ? `<p class="mkC">${esc(String(d.c).slice(0, 80))}</p>` : ''}
      <div class="row"><button id="mk3d" class="on">הדמיית תלת מימד</button><button id="mkWalk">סיור בתוך הדירה</button></div>
      <p class="note">הדמיה להמחשה בלבד. המידע מבוסס על תוכניות המכר ועל המחירון.</p><button class="x" id="mkX" aria-label="סגירה">סגירה</button></div>`;
    el.style.display = 'flex';
    el.querySelector('#mk3d').onclick = () => { el.style.display = 'none'; goApt(n, 'doll') };
    el.querySelector('#mkWalk').onclick = () => { el.style.display = 'none'; goApt(n, 'walk') };
    el.querySelector('#mkX').onclick = () => { el.style.display = 'none' };
  }

  // ---------- start
  api.start = async () => {
    await readHash();
    if (S.link === 's' || S.link === 'v' || S.link === 'm') S.role = 'link';
    if (S.link === 'u') {
      S.role = 'link'; S.cfg = { ...defCfg(), lock: ALL.slice() };
      const sv = ss.get('gb3d_user');
      if (sv && sv.box === hex(S.box) && sv.user && isUnit(+sv.user.n)) { S.user = sv.user; S.role = 'user'; S.cfg = userCfg() }
    }
    connect().then(() => { if (!S.link && ss.get('gb3d_admin') && S.write) { S.role = 'admin'; S.admin = ''; S.cfg = S.dbCfg ? structuredClone(S.dbCfg) : defCfg(); onChange('role') } });
    onChange('role');
    if (S.link === 'u' && S.role !== 'user') setTimeout(() => openLogin(), 400);
    if (S.link === 'm') setTimeout(marketing, 300);
    if ((S.link === 'v') && S.lk) setTimeout(() => goApt(+S.lk.n, 'doll'), 300);
  };
  addEventListener('hashchange', async () => { S.role = 'guest'; S.user = null; S.cfg = S.dbCfg ? structuredClone(S.dbCfg) : defCfg(); await api.start() });
  return api;
}
