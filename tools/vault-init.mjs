// Golden Brown 3D: create or update the encrypted vault from the plain site files.
//
//   GB_ADMIN_PASS=... node tools/vault-init.mjs init   <plainSiteDir> <docsDir>   new vault, admin only, no subscribers
//   GB_ADMIN_PASS=... node tools/vault-init.mjs update <plainSiteDir> <docsDir>   new site version, keeps every subscriber
//   GB_ADMIN_PASS=... node tools/vault-init.mjs extract <docsDir> <newDir>        writes the plain site back out of the vault
//
// The plain site (index.html, js/, data/, tex/) must never be committed to the public repository.
// Uses docs/assets/vault.js itself, so the formats always match the browser code.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import vm from 'vm';

globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(new URL('../docs/assets/vault.js', import.meta.url), 'utf8'));
const V = globalThis.GBVault;
const IT = 600000;

const [cmd, argA, argB] = process.argv.slice(2);
const PASS = process.env.GB_ADMIN_PASS;
if (!['init', 'update', 'extract'].includes(cmd) || !argA || !argB || !PASS) {
  console.error('usage: GB_ADMIN_PASS=... node tools/vault-init.mjs init|update <plainSiteDir> <docsDir>\n       GB_ADMIN_PASS=... node tools/vault-init.mjs extract <docsDir> <newDir>');
  process.exit(2);
}

// ---- extract: decrypt the current bundle with the admin password and write the plain files to a new folder
if (cmd === 'extract') {
  const U = JSON.parse(fs.readFileSync(path.join(argA, 'vault', 'users.json'), 'utf8'));
  const r = await V.unlock(U, V.ADMIN, PASS);
  if (!r || r.kind !== 'admin') { console.error('wrong admin password'); process.exit(1); }
  const out = path.resolve(argB), repo = path.resolve(new URL('..', import.meta.url).pathname);
  if (out === repo || out.startsWith(repo + path.sep)) { console.error('choose a folder outside the repository, so the plain files cannot be committed by mistake'); process.exit(2); }
  if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error('the output folder must be new or empty'); process.exit(2); }
  const files = V.unpack(new Uint8Array(zlib.gunzipSync(await V.decBundle(r.K, new Uint8Array(fs.readFileSync(path.join(argA, 'vault', U.bundle.f))), U.bundle.iv, U.id, U.kv))));
  for (const [p, b] of Object.entries(files)) {
    const f = path.resolve(out, p);
    if (!f.startsWith(out + path.sep)) throw new Error('unsafe path in bundle: ' + p);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b);
  }
  console.log(JSON.stringify({ cmd, id: U.id, kv: U.kv, rev: U.rev, files: Object.keys(files).length, out }));
  process.exit(0);
}

const src = argA, docs = argB;
const vaultDir = path.join(docs, 'vault'), usersFile = path.join(vaultDir, 'users.json');

// ---- pack the plain site; check that the loader's runtime path rewrites still match the code
const list = ['index.html', ...['js', 'data', 'tex'].flatMap(d => fs.readdirSync(path.join(src, d)).filter(f => !f.startsWith('.')).sort().map(f => d + '/' + f))];
const bufs = list.map(p => fs.readFileSync(path.join(src, p)));
const ASSETS = { 'index.html': ["'./data/car.gltf.json'"], 'js/world.js': ["'data/world.json'", "'data/roads.json'", "'data/plan.json'", "'data/dem.json'", "'tex/sat_near.jpg'", "'tex/sat_far.jpg'", "'tex/ground.png'", "'tex/plan.png'"] };
function rewrite(p, s) {
  const rep = (a, b, n) => { const c = s.split(a).length - 1; if (c !== n) throw new Error(`rewrite ${p}: "${a}" found ${c}x, expected ${n}`); s = s.split(a).join(b); };
  if (p === 'index.html') { s = s.replace(/import\('\.\/js\/([\w-]+\.js)'\)/g, "import('gb/$1')"); rep("'./data/car.gltf.json'", "globalThis.__gbAsset('data/car.gltf.json')", 1); }
  if (p === 'js/world.js') { rep("new URL('../', import.meta.url)", 'null', 1); rep('fetch(new URL(u, base))', 'fetch(globalThis.__gbAsset(u))', 2); }
  if (p.startsWith('js/')) s = s.replace(/from '\.\/([\w-]+\.js)'/g, "from 'gb/$1'");
  return s;
}
for (const [i, p] of list.entries()) {
  if (p !== 'index.html' && !p.endsWith('.js')) continue;
  const orig = bufs[i].toString('utf8'), s = rewrite(p, orig);
  const mods = s.match(/import\(\s*['"]\.{1,2}\/|from\s+['"]\.{1,2}\/|import\.meta/g);
  if (mods) throw new Error(`unhandled relative module reference in ${p}: ${mods.join(', ')}`);
  const refs = (orig.match(/['"`]\.?\/?(data|tex)\/[^'"`\s]+['"`]/g) || []).sort().join('|');
  if (refs !== (ASSETS[p] || []).slice().sort().join('|')) throw new Error(`unexpected asset references in ${p}: ${refs}`);
}
const man = Buffer.from(JSON.stringify(list.map((p, i) => ({ p, n: bufs[i].length }))));
const head = Buffer.alloc(8); head.write('GBX1', 0, 'latin1'); head.writeUInt32LE(man.length, 4);
const gz = new Uint8Array(zlib.gzipSync(Buffer.concat([head, man, ...bufs]), { level: 9 }));

// ---- keys
let U, A, users = [];
if (cmd === 'init') {
  if (fs.existsSync(usersFile) && !process.argv.includes('--force')) { console.error('vault exists; "update" keeps subscribers (or add --force to start over)'); process.exit(2); }
  A = V.rnd(32);
  const s = V.rnd(16), id = V.hex(V.rnd(8));
  U = { v: 1, id, it: IT, kv: 0, rev: 0, admin: { s: V.b64e(s), ...(await V.seal(await V.kek(V.ADMIN, PASS, s, IT), A, V.aad.admin(id))) } };
} else {
  U = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  const r = await V.unlock(U, V.ADMIN, PASS);
  if (!r || r.kind !== 'admin') { console.error('wrong admin password'); process.exit(1); }
  A = r.A;
  for (const e of U.users) users.push({ e, kek: await V.open(A, e.esc, V.aad.esc(U.id, e.h)) });
}
const kv = U.kv + 1, K = V.rnd(32), enc = await V.encBundle(K, gz, U.id, kv), f = `bundle-${kv}.bin`;
const next = {
  v: 1, id: U.id, it: U.it, kv, rev: U.rev + 1, updated: new Date().toISOString(),
  bundle: { f, iv: enc.iv, n: enc.ct.length },
  admin: U.admin,
  kAdmin: await V.seal(A, K, V.aad.kAdmin(U.id, kv)),
  users: [],
};
for (const { e, kek } of users) next.users.push({ ...e, k: await V.seal(kek, K, V.aad.kUser(U.id, e.h, e.exp, kv)) });

// ---- write, then prove the result opens with the admin password and holds the same files
fs.mkdirSync(vaultDir, { recursive: true });
fs.writeFileSync(path.join(vaultDir, f), enc.ct);
fs.writeFileSync(usersFile, JSON.stringify(next, null, 1) + '\n');
for (const old of fs.readdirSync(vaultDir)) if (/^bundle-\d+\.bin$/.test(old) && old !== f) fs.unlinkSync(path.join(vaultDir, old));
const chk = await V.unlock(next, V.ADMIN, PASS);
const files = V.unpack(new Uint8Array(zlib.gunzipSync(await V.decBundle(chk.K, new Uint8Array(fs.readFileSync(path.join(vaultDir, f))), next.bundle.iv, next.id, kv))));
const same = list.every((p, i) => files[p] && Buffer.from(files[p]).equals(bufs[i]));
console.log(JSON.stringify({ cmd, id: next.id, kv, rev: next.rev, bundle: f, bytes: enc.ct.length, files: list.length, subscribers: next.users.length, verified: same }));
if (!same) process.exit(1);
