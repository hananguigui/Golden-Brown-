// Real-world surroundings for the Golden Brown model.
// Data: Overture Maps / OpenStreetMap contributors (buildings, roads, land use, places), Copernicus Sentinel-2 (imagery),
// ESA WorldCover 2021 (land cover), Copernicus DEM GLO-30 (terrain), Rehovot plan 414-1029222 sheet (plots, digitised).
import * as THREE from 'three';

export const SITE_AZ = 346.5 * Math.PI / 180; // true azimuth of scene "north" (-x)
const NEAR = 4096, FAR = 32768;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function dq(q, off) { const n = (q.length - off) >> 1, a = new Float64Array(n * 2); let x = 0, z = 0; for (let i = 0; i < n; i++) { x += q[off + 2 * i]; z += q[off + 2 * i + 1]; a[2 * i] = x * 0.1; a[2 * i + 1] = z * 0.1; } return a; }
function flat(q, off) { const n = (q.length - off) >> 1, a = new Float64Array(n * 2); for (let i = 0; i < n * 2; i++) a[i] = q[off + i]; return a; }
const lin = hex => new THREE.Color(hex);

// geometry accumulator
class GA {
  constructor(extra) { this.p = []; this.n = []; this.u = []; this.c = []; this.x = extra ? [] : null; this.xs = extra || 0; }
  v(x, y, z, nx, ny, nz, u, v, c, e) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); if (c) this.c.push(c.r, c.g, c.b); if (this.x) this.x.push(...e); }
  get count() { return this.p.length / 3; }
  build() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.x) g.setAttribute('aB', new THREE.Float32BufferAttribute(this.x, this.xs));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
// triangulate polygon rings (flat Float64Array x,z pairs) into GA at height y, normal up; uv = world xz / uvs
function triRings(ga, rings, y, uvs, col, extra) {
  const V = rings.map(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); return a; });
  if (V[0].length < 3) return;
  let faces;
  try { faces = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)); } catch (e) { return; }
  const all = V.flat();
  for (const f of faces) {
    let [a, b, c] = f.map(i => all[i]);
    if (!a || !b || !c) continue;
    const cr = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
    if (cr < 0) { const t = b; b = c; c = t; }
    for (const p of [a, b, c]) ga.v(p.x, y, p.y, 0, 1, 0, p.x / uvs, p.y / uvs, col, extra);
  }
}
// vertical walls along rings, from y0 to y1, outward for CCW (positive area) rings
function wallRings(ga, rings, y0, y1, col, extra) {
  for (const r of rings) {
    const n = r.length / 2; let ar = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; }
    const s = ar > 0 ? 1 : -1; let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; const x0 = r[2 * i], z0 = r[2 * i + 1], x1 = r[2 * j], z1 = r[2 * j + 1];
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 1e-3) continue;
      const nx = s * dz / L, nz = -s * dx / L;
      const A = [x0, y0, z0, u, y0], B = [x1, y0, z1, u + L, y0], C = [x1, y1, z1, u + L, y1], D = [x0, y1, z0, u, y1];
      const tri = s > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
      for (const q of tri) ga.v(q[0], q[1], q[2], nx, 0, nz, q[3], q[4], col, extra);
      u += L;
    }
  }
}
// ribbon along polyline pts (flat x,z) with width w at height y; v = distance (m), u = 0..1 across
function ribbon(ga, pts, w, y, col, extra) {
  const n = pts.length / 2; if (n < 2) return;
  const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]));
  const off = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let dx = pts[2 * b] - pts[2 * a], dz = pts[2 * b + 1] - pts[2 * a + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let k = 1;
    if (i > 0 && i < n - 1) { let ex = pts[2 * i] - pts[2 * i - 2], ez = pts[2 * i + 1] - pts[2 * i - 1]; const le = Math.hypot(ex, ez) || 1; ex /= le; ez /= le; k = 1 / Math.max(0.5, ex * dx + ez * dz); }
    off.push(-dz * w / 2 * k, dx * w / 2 * k);
  }
  for (let i = 0; i < n - 1; i++) {
    const P = j => [pts[2 * j] + off[2 * j], pts[2 * j + 1] + off[2 * j + 1], pts[2 * j] - off[2 * j], pts[2 * j + 1] - off[2 * j + 1]];
    const a = P(i), b = P(i + 1);
    const A = [a[0], a[1], 0, L[i]], B = [a[2], a[3], 1, L[i]], C = [b[0], b[1], 0, L[i + 1]], D = [b[2], b[3], 1, L[i + 1]];
    const cr = (C[1] - A[1]) * (B[0] - A[0]) - (C[0] - A[0]) * (B[1] - A[1]);
    const tri = cr < 0 ? [A, B, C, B, D, C] : [A, C, B, B, C, D];
    for (const q of tri) ga.v(q[0], y, q[1], 0, 1, 0, q[2], q[3], col, extra ? extra(L[n - 1]) : null);
  }
}
function pip(x, z, r) { let c = false; const n = r.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = r[2 * i], zi = r[2 * i + 1], xj = r[2 * j], zj = r[2 * j + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }
function polyArea(r) { let a = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; } return a / 2; }
function hull(pts) {
  const P = []; for (let i = 0; i < pts.length; i += 2) P.push([pts[i], pts[i + 1]]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}
function minRect(pts) {
  const H = hull(pts); let best = null;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length]; let ux = b[0] - a[0], uz = b[1] - a[1]; const l = Math.hypot(ux, uz); if (l < 1e-6) continue; ux /= l; uz /= l;
    const vx = -uz, vz = ux; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const p of H) { const s = p[0] * ux + p[1] * uz, t = p[0] * vx + p[1] * vz; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
    const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) best = { ux, uz, vx, vz, a0, a1, b0, b1, A };
  }
  return best;
}

// ---------------------------------------------------------------- canvas textures
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function tileRoofTex() {
  const [c, g] = cnv(256, 256), R = rng(5); g.fillStyle = '#c9785a'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) for (let k = 0; k < 9; k++) {
    const x = k * 32 + (row % 2) * 16 - 16, y = row * 32; const v = 0.85 + R() * 0.3;
    const grd = g.createLinearGradient(0, y, 0, y + 32); grd.addColorStop(0, `rgba(${170 * v | 0},${95 * v | 0},${70 * v | 0},1)`); grd.addColorStop(0.8, `rgba(${215 * v | 0},${130 * v | 0},${98 * v | 0},1)`); grd.addColorStop(1, `rgba(${110 * v | 0},${58 * v | 0},${40 * v | 0},1)`);
    g.fillStyle = grd; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 30, y); g.quadraticCurveTo(x + 31, y + 30, x + 16, y + 31); g.quadraticCurveTo(x + 1, y + 30, x + 2, y); g.fill();
  }
  return ctex(c);
}
function roofTex() {
  const [c, g] = cnv(256, 256), R = rng(9); g.fillStyle = '#9d9a93'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 120 + R() * 90 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},.35)`; g.fillRect(R() * 256, R() * 256, 1 + R() * 2, 1 + R() * 2); }
  g.strokeStyle = 'rgba(60,58,55,.25)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64 + 1); g.lineTo(256, i * 64 + 1); g.stroke(); }
  return ctex(c);
}
function glowTex(inner = 'rgba(255,255,255,1)') {
  const [c, g] = cnv(128, 128); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
function beamTex() {
  const [c, g] = cnv(64, 128); const grd = g.createLinearGradient(0, 128, 0, 0); grd.addColorStop(0, 'rgba(255,255,255,.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.beginPath(); g.moveTo(24, 128); g.lineTo(40, 128); g.lineTo(64, 0); g.lineTo(0, 0); g.closePath(); g.fill(); return new THREE.CanvasTexture(c);
}
function noiseTexture(size = 256, seed = 3) {
  const data = new Uint8Array(size * size * 4); const R = rng(seed);
  const base = new Float32Array(size * size); for (let i = 0; i < base.length; i++) base[i] = R();
  const smp = (x, y) => base[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, a = 0.5, f = 1;
    for (let o = 0; o < 4; o++) { const s = 32 / f; const x0 = Math.floor(x / s), y0 = Math.floor(y / s), fx = x / s - x0, fy = y / s - y0; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const k = 997 * o; const A = smp(x0 + k, y0), B = smp(x0 + 1 + k, y0), C = smp(x0 + k, y0 + 1), D = smp(x0 + 1 + k, y0 + 1);
      v += a * (A + (B - A) * sx + (C - A) * sy + (A - B - C + D) * sx * sy); a *= 0.5; f *= 2; }
    const i = (y * size + x) * 4; data[i] = data[i + 1] = data[i + 2] = Math.min(255, v * 270) | 0; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- main
export async function createWorld(o) {
  const { scene, renderer, Q, setLoad, tick, T } = o; // T: textures from app {grassT, dirtT, paveT, asphT, leafT, concT}
  const base = new URL('../', import.meta.url);
  const J = u => fetch(new URL(u, base)).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  const BM = async (u, data) => { const b = await fetch(new URL(u, base)).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.blob(); }); return createImageBitmap(b, data ? { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } : {}); };
  setLoad(30, 'טוען נתוני סביבה: מבנים, כבישים, תצלומי לוויין…'); await tick();
  const [WD, RD, PL, DEM, bSatN, bSatF, bGround, bPlan] = await Promise.all([
    J('data/world.json'), J('data/roads.json'), J('data/plan.json'), J('data/dem.json'),
    BM('tex/sat_near.jpg'), BM('tex/sat_far.jpg'), BM('tex/ground.png', 1), BM('tex/plan.png', 1)]);
  const mkT = (bm, srgb, nearest) => { const t = new THREE.Texture(bm); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } else { t.anisotropy = 8; } t.needsUpdate = true; return t; };
  const satN = mkT(bSatN, true), satF = mkT(bSatF, true), groundW = mkT(bGround, false), planT = mkT(bPlan, false, true);
  // plan pixels for vegetation
  const PN = bPlan.width; let planPx;
  { const [c, g] = cnv(PN, PN); g.drawImage(bPlan, 0, 0); planPx = g.getImageData(0, 0, PN, PN).data; }
  const planAt = (x, z) => { const i = Math.floor((x + NEAR) / (2 * NEAR) * PN), j = Math.floor((z + NEAR) / (2 * NEAR) * PN); if (i < 0 || j < 0 || i >= PN || j >= PN) return null; const k = (j * PN + i) * 4; return [planPx[k], planPx[k + 1], planPx[k + 2]]; };
  // DEM
  const demN = DEM.n, demH = DEM.half; const dem = new Float32Array(demN * demN);
  { const bin = atob(DEM.b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const i16 = new Int16Array(u8.buffer); for (let i = 0; i < dem.length; i++) dem[i] = i16[i] * DEM.scale; }
  const demAt = (x, z) => { const fx = (x + demH) / (2 * demH) * demN - 0.5, fz = (z + demH) / (2 * demH) * demN - 0.5; const i = Math.max(0, Math.min(demN - 2, Math.floor(fx))), j = Math.max(0, Math.min(demN - 2, Math.floor(fz))); const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const a = dem[j * demN + i], b = dem[j * demN + i + 1], c = dem[(j + 1) * demN + i], d = dem[(j + 1) * demN + i + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const curv = r => r * r / (2 * 6371000) * 0.87;
  const heightAt = (x, z) => { const r = Math.hypot(x, z); const b = sm(4300, 7800, r); if (b <= 0) return 0; return b * (demAt(x, z) - curv(r)); };
  const H0 = DEM.h0;

  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  const G = {}; for (const k of ['terrain', 'roads', 'bld', 'veg', 'lamps', 'traffic', 'water', 'power', 'zoning', 'future', 'parks', 'rail']) { G[k] = new THREE.Group(); G[k].name = k; root.add(G[k]); }
  const U = { uTime: { value: 0 }, uNight: { value: 0 }, uPlanAmt: { value: 0 } };
  const noiseT = noiseTexture(256, 11);

  // ------------------------------------------------ terrain
  setLoad(36, 'בונה פני שטח ותצלום לוויין…'); await tick();
  const lumMean = t => { const img = t.image; if (!img || !img.getContext) return 0.3; const g = img.getContext('2d'); const d = g.getImageData(0, 0, img.width, img.height).data; let s = 0; for (let i = 0; i < d.length; i += 16) { const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; s += 0.3 * f(d[i]) + 0.59 * f(d[i + 1]) + 0.11 * f(d[i + 2]); } return s / (d.length / 16); };
  const LG = lumMean(T.grassT), LD = lumMean(T.dirtT), LP = lumMean(T.paveT);
  function terrainGeo(segs, yfn) {
    const radii = [0]; for (let r = 18; r < 45000; r *= 1.068) radii.push(r); radii.push(46000);
    const nR = radii.length; const P = new Float32Array((1 + (nR - 1) * segs) * 3); P[1] = yfn(0, 0, 0);
    let k = 3; for (let ri = 1; ri < nR; ri++) for (let s = 0; s < segs; s++) { const a = s / segs * Math.PI * 2 + (ri % 2) * Math.PI / segs; const r = radii[ri]; const x = Math.cos(a) * r, z = Math.sin(a) * r; P[k++] = x; P[k++] = yfn(x, z, r); P[k++] = z; }
    const I = []; for (let s = 0; s < segs; s++) I.push(0, 1 + (s + 1) % segs, 1 + s);
    for (let ri = 1; ri < nR - 1; ri++) { const a0 = 1 + (ri - 1) * segs, b0 = 1 + ri * segs; for (let s = 0; s < segs; s++) { const s1 = (s + 1) % segs; const A = a0 + s, B = a0 + s1, C = b0 + s, D = b0 + s1;
      if (ri % 2) I.push(A, B, D, A, D, C); else I.push(A, B, C, B, D, C); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I);
    // fix winding to face up
    const ia = g.index.array; for (let i = 0; i < ia.length; i += 3) { const a = ia[i] * 3, b = ia[i + 1] * 3, c = ia[i + 2] * 3; const ux = P[b] - P[a], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vz = P[c + 2] - P[a + 2]; if (uz * vx - ux * vz < 0) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } }
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  const tGeo = terrainGeo(Q.terrainSegs, (x, z) => heightAt(x, z));
  const tMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  tMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tSatN: { value: satN }, tSatF: { value: satF }, tGW: { value: groundW }, tPlan: { value: planT }, tGrass: { value: T.grassT }, tDirt: { value: T.dirtT }, tPave: { value: T.paveT }, tNoise: { value: noiseT },
      uLum: { value: new THREE.Vector3(LG, LD, LP) }, uPlanAmt: U.uPlanAmt, uNight: U.uNight,
      uPal: { value: [0x000000, 0xf08a24, 0x9a5b34, 0x3fa34d, 0xb9a77c, 0xff5a3c, 0xd6d64a, 0x1f8a4c, 0x8d8f93, 0xb08d57].map(h => lin(h)) },
      uPalA: { value: [0, .55, .6, .55, .25, .5, .42, .55, .28, .38] } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTW; uniform sampler2D tSatN, tSatF, tGW, tPlan, tGrass, tDirt, tPave, tNoise; uniform vec3 uLum; uniform float uPlanAmt, uNight; uniform vec3 uPal[10]; uniform float uPalA[10];
float pcat(vec2 uv){ return floor(texture2D(tPlan, uv).r * 255.0 + 0.5); }`).replace('#include <map_fragment>', `
{
 vec2 uvN = (vTW.xz + 4096.0) / 8192.0;
 float edgeN = max(abs(vTW.x), abs(vTW.z));
 float nearW = 1.0 - smoothstep(3300.0, 4060.0, edgeN);
 vec3 sN = texture2D(tSatN, uvN).rgb;
 vec3 sF = texture2D(tSatF, (vTW.xz + 32768.0) / 65536.0).rgb;
 vec3 col = mix(sF, sN, nearW);
 float dist = distance(vTW, cameraPosition);
 vec3 gw = texture2D(tGW, uvN).rgb * nearW;
 float ws = gw.r + gw.g + gw.b + 0.001;
 float lg = dot(texture2D(tGrass, vTW.xz * 0.31).rgb, vec3(.3,.59,.11)) / uLum.x;
 float ld = dot(texture2D(tDirt, vTW.xz * 0.11).rgb, vec3(.3,.59,.11)) / uLum.y;
 float lp = dot(texture2D(tPave, vTW.xz * 0.16).rgb, vec3(.3,.59,.11)) / uLum.z;
 float det = (lg * gw.r + ld * gw.g + lp * gw.b) / ws;
 det = mix(1.0, det, clamp(ws, 0.0, 1.0));
 float dA = 1.0 - smoothstep(30.0, 1400.0, dist);
 float mn = texture2D(tNoise, vTW.xz * 0.0017).r * 0.6 + texture2D(tNoise, vTW.xz * 0.011).r * 0.4;
 col *= mix(1.0, det, dA * 0.8) * (0.86 + 0.28 * mn);
 vec3 cls = (vec3(.11,.17,.05) * gw.r + vec3(.30,.21,.12) * gw.g + vec3(.26,.25,.23) * gw.b) / ws;
 col = mix(col, cls * det, (1.0 - smoothstep(10.0, 140.0, dist)) * 0.45 * clamp(ws, 0.0, 1.0));
 if (uPlanAmt > 0.0) {
  float c0 = pcat(uvN);
  float c1 = pcat(uvN + vec2(1.0/2048.0, 0.0)), c2 = pcat(uvN + vec2(0.0, 1.0/2048.0));
  int ci = int(c0);
  vec3 pc = uPal[ci]; float pa = uPalA[ci];
  if (ci == 5 || ci == 9) { float hs = step(0.5, fract((vTW.x + vTW.z) / 9.0)); pa *= mix(0.45, 1.0, hs); }
  float e = (c1 != c0 || c2 != c0) ? 1.0 : 0.0;
  float k = uPlanAmt * nearW;
  col = mix(col, pc, pa * k);
  col = mix(col, pc * 0.45, e * 0.7 * k * step(0.5, pa));
 }
 diffuseColor.rgb *= col;
}`);
  };
  const terrain = new THREE.Mesh(tGeo, tMat); terrain.receiveShadow = true; terrain.name = 'terrain'; G.terrain.add(terrain);
  // sea (curved, below terrain on land)
  const seaGeo = terrainGeo(Math.max(96, Q.terrainSegs >> 1), (x, z, r) => -H0 - sm(4300, 7800, r) * curv(r) + 0.6);
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0f3a4d, roughness: 0.12, metalness: 0.0, envMapIntensity: 1.4 });
  const sea = new THREE.Mesh(seaGeo, seaMat); G.terrain.add(sea);

  // ------------------------------------------------ roads
  setLoad(42, 'בונה כבישים, מדרכות וסימוני דרך…'); await tick();
  const rings = poly => poly.map(q => dq(q, 0));
  const asphM = new THREE.MeshStandardMaterial({ map: T.asphT2, color: 0xffffff, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  asphM.onBeforeCompile = sh => { sh.uniforms.tNoise = { value: noiseT };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNoise;').replace('#include <map_fragment>', '#include <map_fragment>\n{ float n = texture2D(tNoise, vMapUv * 0.05).r; diffuseColor.rgb *= 0.82 + 0.3 * n; }');
  };
  const sideM = new THREE.MeshStandardMaterial({ map: T.paveT, normalMap: T.paveN, roughness: 0.82, color: 0xe6e0d6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const pathM = new THREE.MeshStandardMaterial({ map: T.paveT, roughness: 0.85, color: 0xd9cfbd, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const dirtM = new THREE.MeshStandardMaterial({ map: T.dirtT, roughness: 1, color: 0xa99d8b, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const curbC = lin(0xd7d3cb);
  { const ga = new GA(); for (const poly of RD.asph) triRings(ga, rings(poly), 0.05, 6); const g = ga.build(); if (g) { const m = new THREE.Mesh(g, asphM); m.receiveShadow = true; G.roads.add(m); } }
  { const ga = new GA(); for (const poly of RD.side) { const r = rings(poly); triRings(ga, r, 0.16, 1.2); wallRings(ga, r, 0.0, 0.16); } const g = ga.build(); if (g) { const m = new THREE.Mesh(g, sideM); m.receiveShadow = true; G.roads.add(m); } }
  { const ga = new GA(); for (const poly of RD.path) triRings(ga, rings(poly), 0.04, 1.2); const g = ga.build(); if (g) { const m = new THREE.Mesh(g, pathM); m.receiveShadow = true; G.roads.add(m); } }
  { const ga = new GA(); for (const poly of RD.dirt) triRings(ga, rings(poly), 0.03, 8); const g = ga.build(); if (g) { const m = new THREE.Mesh(g, dirtM); m.receiveShadow = true; G.roads.add(m); } }
  // markings: types 1 center dashed, 2 edge solid, 3 lane dashed, 4 residential center dashed (thin)
  { const ga = new GA(2);
    for (const m of RD.mk) { const t = m[0]; const pts = flat(m, 1); const w = t === 2 ? 0.15 : t === 4 ? 0.1 : 0.13; ribbon(ga, pts, w, 0.07, null, L => [t, L]); }
    // zebra crossings
    for (const [x, z, a, w] of RD.cr) { const dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx; const n = Math.max(2, Math.floor((w - 0.6) / 1.0));
      for (let k = 0; k < n; k++) { const off = -w / 2 + 0.55 + k * ((w - 1.1) / Math.max(1, n - 1)); const cx = x + nx * off, cz = z + nz * off;
        ribbon(ga, [cx - dx * 1.5, cz - dz * 1.5, cx + dx * 1.5, cz + dz * 1.5], 0.5, 0.072, null, () => [2, 3]); } }
    const g = ga.build();
    if (g) { const mm = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
      mm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aB; varying vec2 vB; varying float vV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vV = uv.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB; varying float vV;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 { float t = vB.x; if (t == 1.0 || t == 3.0) { if (mod(vV, 9.0) > 3.2) discard; } if (t == 4.0) { if (mod(vV, 6.0) > 2.0) discard; } }`); };
      const mk = new THREE.Mesh(g, mm); mk.receiveShadow = true; G.roads.add(mk); } }
  // rail
  { const ga = new GA(); const gr = new GA();
    for (const r of RD.rail) { ribbon(ga, r, 3.6, 0.12, null); for (const off of [-0.72, 0.72]) { const n = r.length / 2; const pts = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = r[2 * b] - r[2 * a], dz = r[2 * b + 1] - r[2 * a + 1]; const l = Math.hypot(dx, dz) || 1; pts.push(r[2 * i] - dz / l * off, r[2 * i + 1] + dx / l * off); } ribbon(gr, pts, 0.09, 0.32, null); } }
    const g = ga.build(), g2 = gr.build();
    if (g) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.dirtT, color: 0x8f877c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })); m.receiveShadow = true; G.rail.add(m); }
    if (g2) G.rail.add(new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: 0x6b6763, roughness: 0.35, metalness: 0.8 }))); }

  // ------------------------------------------------ buildings
  setLoad(50, 'מקים כ-11,000 מבנים אמיתיים בסביבה…'); await tick();
  const PAL = {
    1: ['#ece7dc', '#e5dfd2', '#d9d2c3', '#f1ede5', '#e0d6c4', '#cfc7b8', '#e9e2d4', '#d4cfc6'], 0: ['#e7e1d5', '#ddd6c9', '#efe9de', '#d6cfc1'],
    2: ['#f1ece3', '#ece2d0', '#e3d8c4', '#f4f0ea', '#dccfb9'], 3: ['#d8d9da', '#c9cdd1', '#e1dfd9', '#cfc9bf'], 4: ['#c9c6bf', '#bbb9b3', '#d2cfc7'],
    5: ['#e8dcc6', '#dccfb8', '#efe4d1'], 6: ['#eef1ee'], 7: ['#b9b3a7', '#a9a397'], 8: ['#d6d8da']
  };
  const RCOL = ['#9e9b94', '#a9a59c', '#8e8b85', '#b2aea5', '#97948c'].map(lin), TCOL = ['#b45a3c', '#a95136', '#bb6748', '#9d4c33', '#c27150'].map(lin);
  const chunks = new Map(); const CH = 420;
  const FOOT = []; // collision footprints
  const heaters = [];
  const getChunk = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = chunks.get(k); if (!c) { c = { w: new GA(4), r: new GA(), t: new GA() }; chunks.set(k, c); } return c; };
  const R0 = rng(4242);
  const addBuilding = (pts, h, kind, pitchedFlag, col, isPub, seedOverride) => {
    const n = pts.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += pts[2 * i]; cz += pts[2 * i + 1]; } cx /= n; cz /= n;
    const area = Math.abs(polyArea(pts));
    const C = getChunk(cx, cz); const seed = seedOverride ?? h1(cx * 0.137 + cz * 0.0713);
    const pal = PAL[kind] || PAL[0]; const wc = col || lin(pal[Math.floor(seed * 997) % pal.length]);
    let rect = null;
    if (pitchedFlag && (kind === 2) && area < 700) { rect = minRect(pts); if (!rect || area / rect.A < 0.66) rect = null; }
    const flatRoof = !rect; const top = flatRoof ? h + (kind === 2 || kind >= 6 ? 0.35 : 0.9) : h;
    wallRings(C.w, [pts], 0, top, wc, [seed, top, kind, h]);
    if (flatRoof) { triRings(C.r, [pts], h + 0.01, 4, RCOL[Math.floor(seed * 131) % RCOL.length]);
      if ((kind === 1 || kind === 0) && area > 260 && h > 9) { // stair/lift room on roof
        const r = minRect(pts); if (r) { const a = (r.a0 + r.a1) / 2, b = (r.b0 + r.b1) / 2; const sx = r.ux * a + r.vx * b, sz = r.uz * a + r.vz * b; const hw = 1.8, hd = 2.4;
          const q = [sx - r.ux * hw - r.vx * hd, sz - r.uz * hw - r.vz * hd, sx + r.ux * hw - r.vx * hd, sz + r.uz * hw - r.vz * hd, sx + r.ux * hw + r.vx * hd, sz + r.uz * hw + r.vz * hd, sx - r.ux * hw + r.vx * hd, sz - r.uz * hw + r.vz * hd];
          if (polyArea(q) < 0) { for (let i = 0; i < 2; i++) { const t0 = q[2 + i], t1 = q[6 + i]; q[2 + i] = t1; q[6 + i] = t0; } }
          wallRings(C.w, [q], h, h + 2.6, wc, [seed, h + 2.6, 7, h + 2.6]); triRings(C.r, [q], h + 2.61, 4, RCOL[1]); } }
      if ((kind === 1 || kind === 0 || kind === 2) && h < 45 && Math.hypot(cx, cz) < Q.heaterR) heaters.push({ pts, h, area, seed });
    } else {
      // hipped roof on min rectangle
      let { ux, uz, vx, vz, a0, a1, b0, b1 } = rect; const ov = 0.4; a0 -= ov; a1 += ov; b0 -= ov; b1 += ov;
      if (a1 - a0 < b1 - b0) { [ux, uz, vx, vz] = [vx, vz, -ux, -uz]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; }
      const Wd = b1 - b0, rh = Wd * 0.3, bm = (b0 + b1) / 2; const r1 = a0 + Wd / 2, r2 = Math.max(r1, a1 - Wd / 2);
      const P = (a, b, y) => [ux * a + vx * b, y, uz * a + vz * b];
      const A = P(a0, b0, h), B = P(a1, b0, h), Cc = P(a1, b1, h), D = P(a0, b1, h), R1 = P(r1, bm, h + rh), R2 = P(r2, bm, h + rh);
      const tc = TCOL[Math.floor(seed * 71) % TCOL.length];
      const face = (pts3) => { // uv: along eave (horizontal), rows by height
        const [p0, p1, p2] = pts3; let nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]), ny = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]), nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
        let flip = ny < 0; if (flip) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const ord = flip ? [0, 2, 1] : [0, 1, 2];
        const hl = Math.hypot(nx, nz) || 1; const ex = -nz / hl, ez = nx / hl;
        for (const i of ord) { const p = pts3[i]; const u = p[0] * ex + p[2] * ez; const v = p[1] * 1.9; C.t.v(p[0], p[1], p[2], nx, ny, nz, u, v, tc); }
      };
      face([A, B, R2]); if (r2 > r1) face([A, R2, R1]); face([Cc, D, R1]); if (r2 > r1) face([Cc, R1, R2]);
      face([D, A, R1]); face([B, Cc, R2]);
    }
    if (!isPub || true) FOOT.push(pts);
  };
  let nb = 0;
  for (const b of WD.b) {
    const kind = b[0], h = b[1] * 0.1, fl = b[2]; const pts = dq(b, 3);
    if (pts.length < 6) continue;
    addBuilding(pts, h, kind, fl & 1, null, fl & 2); nb++;
    if (nb % 2500 === 0) { setLoad(50 + nb / WD.b.length * 8, 'מקים מבנים… ' + nb.toLocaleString('he-IL')); await tick(); }
  }
  // materials
  const facM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
  facM.onBeforeCompile = sh => {
    sh.uniforms.uNight = U.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; varying vec4 vB; varying vec2 vFU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vFU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vB; varying vec2 vFU; uniform float uNight;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
 float fWin = 0.0, fLit = 0.0; vec3 fLitC = vec3(1.0);
 {
  float seed = vB.x, top = vB.y, kind = vB.z, eave = vB.w;
  vec2 f = vFU;
  float isH = kind == 2.0 ? 1.0 : 0.0;
  float fh = mix(3.05, 3.0, isH);
  float bw = isH > 0.5 ? 3.4 + fract(seed * 5.1) * 0.8 : 2.6 + fract(seed * 7.31) * 1.7;
  float yb = mix(0.5, 0.25, isH);
  vec2 g = vec2(f.x / bw, (f.y - yb) / fh);
  vec2 cl = floor(g), fr = fract(g);
  float hw = isH > 0.5 ? 0.2 : 0.17 + fract(seed * 3.7) * 0.2;
  float y0 = 0.3, y1 = mix(0.84, 0.74, isH);
  float win = step(0.5 - hw, fr.x) * step(fr.x, 0.5 + hw) * step(y0, fr.y) * step(fr.y, y1);
  win *= step(yb, f.y) * step(f.y, eave - 0.75);
  win *= step(0.14, h12(vec2(cl.x * 1.37, seed * 91.0)));
  if (kind > 5.5) win = 0.0;
  float shop = 0.0;
  if (kind == 3.0 && f.y < 4.0 && f.y > 0.25) { shop = 1.0; win = step(0.05, fract(f.x / 3.2)) * step(0.35, f.y) * step(f.y, 3.6); }
  win *= float(gl_FrontFacing);
  float hh = h12(cl + seed * 17.3);
  float shutA = step(0.42, hh) * (1.0 - shop);
  float cover = fract(hh * 7.13) * 0.95;
  float inSh = shutA * step(y1 - cover * (y1 - y0), fr.y);
  vec3 glassC = mix(vec3(0.03, 0.038, 0.048), vec3(0.11, 0.1, 0.085), step(0.78, fract(hh * 13.7)));
  vec3 shutC = vec3(0.62, 0.61, 0.58) * (0.82 + 0.18 * step(0.5, fract(fr.y * 30.0)));
  vec3 baseC = diffuseColor.rgb * (0.72 + 0.28 * smoothstep(0.0, 2.6, f.y));
  baseC *= 1.0 - 0.3 * smoothstep(top - 0.12, top, f.y);
  baseC *= 0.96 + 0.08 * h12(floor(f * vec2(0.25, 0.5)) + seed);
  if (!gl_FrontFacing) baseC = diffuseColor.rgb * 0.8;
  vec3 wc = mix(glassC, shutC, inSh);
  diffuseColor.rgb = mix(baseC, wc, win);
  fWin = win * (1.0 - inSh);
  roughnessFactor = mix(roughnessFactor, 0.07, fWin);
  metalnessFactor = mix(metalnessFactor, 0.25, fWin);
  float lh = h12(cl * 1.7 + seed * 53.1);
  fLit = fWin * step(0.5 - 0.15 * shop, lh);
  fLitC = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.88, 0.7), fract(lh * 9.1));
  fLitC = mix(fLitC, vec3(0.55, 0.7, 1.0), step(0.93, fract(lh * 17.3)));
  fLit += win * inSh * step(0.6, lh) * 0.25;
 }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += fLit * fLitC * uNight * 1.35;');
  };
  const roofM = new THREE.MeshStandardMaterial({ map: roofTex(), vertexColors: true, roughness: 0.94 });
  roofM.map.repeat.set(1, 1);
  const tileM = new THREE.MeshStandardMaterial({ map: tileRoofTex(), vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  const bldMeshes = [];
  for (const [k, c] of chunks) {
    for (const [ga, mat] of [[c.w, facM], [c.r, roofM], [c.t, tileM]]) { const g = ga.build(); if (!g) continue; const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; G.bld.add(m); bldMeshes.push(m); }
  }
  // collision grid
  const CG = 24, cgrid = new Map();
  FOOT.forEach((p, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
    for (let gx = Math.floor(x0 / CG); gx <= Math.floor(x1 / CG); gx++) for (let gz = Math.floor(z0 / CG); gz <= Math.floor(z1 / CG); gz++) { const key = gx + ',' + gz; let l = cgrid.get(key); if (!l) cgrid.set(key, l = []); l.push(i); } });
  function blocked(x, z, r = 0.3) {
    const l = cgrid.get(Math.floor(x / CG) + ',' + Math.floor(z / CG)); if (!l) return false;
    for (const i of l) { const p = FOOT[i]; if (pip(x, z, p)) return true; const n = p.length / 2;
      for (let a = 0, b = n - 1; a < n; b = a++) { const ax = p[2 * b], az = p[2 * b + 1], bx = p[2 * a], bz = p[2 * a + 1]; const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r) return true; } }
    return false;
  }

  // solar water heaters
  if (heaters.length && Q.heaterR > 0) {
    const pg = new THREE.BoxGeometry(1.0, 0.06, 1.9); pg.rotateX(0.6); pg.translate(0, 0.62, 0.15);
    const tg = new THREE.CylinderGeometry(0.28, 0.28, 1.45, 8); tg.rotateZ(Math.PI / 2); tg.translate(0, 1.12, -0.55);
    const lg = new THREE.BoxGeometry(0.06, 1.0, 0.06); lg.translate(0.55, 0.5, -0.55);
    const cols = [[pg, 0x1d2638], [tg, 0xe9e7e2], [lg, 0x8a8a86]];
    const geos = cols.map(([g, c]) => { const gg = g.toNonIndexed(); const n = gg.attributes.position.count; const cc = lin(c); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } gg.setAttribute('color', new THREE.BufferAttribute(a, 3)); gg.deleteAttribute('uv'); return gg; });
    const hg = mergeSimple(geos);
    const list = []; const southYaw = Math.atan2(Math.cos(Math.PI - SITE_AZ) * -1, Math.sin(Math.PI - SITE_AZ) * -1);
    for (const H of heaters) { const R = rng(Math.floor(H.seed * 1e6)); const cnt = Math.min(14, Math.max(1, Math.floor(H.area / 55)));
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const p = H.pts; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
      let placed = 0; for (let t = 0; t < cnt * 6 && placed < cnt; t++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (!pip(x, z, p) || blockedEdge(x, z, p, 1.3)) continue; list.push([x, H.h + 0.02, z, R()]); placed++; } }
    const im = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 }), list.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3();
    list.forEach((t, i) => { e.set(0, southYaw + (t[3] - 0.5) * 0.25, 0); q.setFromEuler(e); M.compose(pp.set(t[0], t[1], t[2]), q, s); im.setMatrixAt(i, M); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); G.bld.add(im);
  }
  function blockedEdge(x, z, p, r) { const n = p.length / 2; for (let a = 0, b = n - 1; a < n; b = a++) { const ax = p[2 * b], az = p[2 * b + 1], dx = p[2 * a] - ax, dz = p[2 * a + 1] - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r) return true; } return false; }

  // ------------------------------------------------ water (pools / ponds)
  { const ga = new GA(); for (const w of WD.w) { const r = dq(w, 1); triRings(ga, [r], 0.09, 3); } const g = ga.build();
    if (g) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2b8fb0, roughness: 0.04, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); G.water.add(m); } }

  // ------------------------------------------------ TBA plan: zoning overlay, parks, future massing
  setLoad(60, 'מסמן ייעודי קרקע לפי התב"ע ושטחי ציבור…'); await tick();
  const USE_COL = { res_hi: 0xf08a24, res_mid: 0xf5b041, res_low: 0xf7dc6f, public: 0x9a5b34, open: 0x3fa34d, path: 0x7cc47f };
  const plots = PL.plots.map(p => ({ ...p, r: Float64Array.from(p.p) }));
  const bound = Float64Array.from(PL.bound);
  { // zoning fills + outlines
    const byUse = {};
    for (const p of plots) { const ga = byUse[p.use] || (byUse[p.use] = new GA()); triRings(ga, [p.r], 0.2, 10); }
    for (const u in byUse) { const g = byUse[u].build(); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: USE_COL[u], transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 })); m.renderOrder = 2; G.zoning.add(m); }
    const ol = new GA(); for (const p of plots) { const r = p.r; ribbon(ol, [...r, r[0], r[1]], 0.6, 0.22, null); } ribbon(ol, [...bound, bound[0], bound[1]], 1.2, 0.23, null);
    const g = ol.build(); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2b2118, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 })); m.renderOrder = 3; G.zoning.add(m);
    G.zoning.visible = false;
  }
  // parks (שצ"פ): grass, paths, trees, playground, court, benches
  const parkTrees = [];
  const grassM = new THREE.MeshStandardMaterial({ map: T.grassT2, color: 0xffffff, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  const parkGA = new GA(), pathGA = new GA(), furn = new GA();
  const woodC = lin(0x8a6440), metalC = lin(0x3c4048), redC = lin(0xc84b3c), yelC = lin(0xe6b83a), bluC = lin(0x3a78b5), rubC = lin(0x9c4a3a), courtC = lin(0x3f7d6e), lineC = lin(0xf2f2f2), concC = lin(0xbdb8ae);
  const box = (ga, x, y, z, sx, sy, sz, c, yaw = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateY(yaw); g.translate(x, y + sy / 2, z); const p = g.toNonIndexed(); const P = p.attributes.position.array, N = p.attributes.normal.array, Uv = p.attributes.uv.array; for (let i = 0; i < P.length / 3; i++) ga.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], Uv[i * 2], Uv[i * 2 + 1], c); };
  const cyl = (ga, x, y, z, r, hgt, c) => { const g = new THREE.CylinderGeometry(r, r, hgt, 8); g.translate(x, y + hgt / 2, z); const p = g.toNonIndexed(); const P = p.attributes.position.array, N = p.attributes.normal.array; for (let i = 0; i < P.length / 3; i++) ga.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], 0, 0, c); };
  const PR = rng(777);
  for (const p of plots) {
    if (p.use !== 'open' && p.use !== 'path') continue;
    const r = p.r; triRings(parkGA, [r], 0.06, 4);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); z0 = Math.min(z0, r[k + 1]); z1 = Math.max(z1, r[k + 1]); }
    const [cx, cz] = p.c;
    // meandering path through the long axis
    const mr = minRect(r) || { ux: 1, uz: 0, vx: 0, vz: 1, a0: x0, a1: x1, b0: z0, b1: z1 }; { const pts = []; for (let t = 0; t <= 1.0001; t += 0.05) { const a = mr.a0 + 3 + (mr.a1 - mr.a0 - 6) * t; const b = (mr.b0 + mr.b1) / 2 + Math.sin(t * Math.PI * 2.2 + p.area) * (mr.b1 - mr.b0) * 0.22; const x = mr.ux * a + mr.vx * b, z = mr.uz * a + mr.vz * b; if (pip(x, z, r)) pts.push(x, z); } if (pts.length >= 4) ribbon(pathGA, pts, p.use === 'path' ? 4 : 2.6, 0.09, null);
      // benches + lamps along path
      for (let i = 2; i + 3 < pts.length; i += 6) { const x = pts[i], z = pts[i + 1], dx = pts[i + 2] - x, dz = pts[i + 3] - z, l = Math.hypot(dx, dz) || 1; const nx = -dz / l * 2.2, nz = dx / l * 2.2, yaw = Math.atan2(dx, dz);
        box(furn, x + nx, 0.4, z + nz, 1.8, 0.08, 0.5, woodC, yaw); box(furn, x + nx, 0, z + nz, 1.6, 0.4, 0.08, metalC, yaw); parkTrees.push([x - nx * 1.4, z - nz * 1.4, 'round', 0.9 + PR() * 0.4]); } }
    // trees on a jittered grid
    const sp = p.use === 'path' ? 9 : 8.5;
    for (let x = x0 + 3; x < x1 - 2; x += sp) for (let z = z0 + 3; z < z1 - 2; z += sp) { const jx = x + (PR() - 0.5) * 4, jz = z + (PR() - 0.5) * 4; if (!pip(jx, jz, r) || blockedEdge(jx, jz, r, 2.2)) continue; if (PR() < (p.use === 'path' ? 0.5 : 0.62)) parkTrees.push([jx, jz, PR() < 0.15 ? 'palm' : PR() < 0.3 ? 'tall' : 'round', 0.8 + PR() * 0.7]); }
    // playground in the largest open plots, court in 3002
    if (p.id === '3002') { const yaw = Math.atan2(mr.ux, mr.uz); const W = 15, L = 28; const ga = furn; box(ga, cx, 0.0, cz, W, 0.1, L, courtC, yaw);
      const ca = Math.cos(yaw), sa = Math.sin(yaw); const toW = (a, b) => [cx + a * ca + b * sa, cz - a * sa + b * ca];
      for (const s of [-1, 1]) { const [x, z] = toW(0, s * 12.6); cyl(ga, x, 0, z, 0.08, 3.05, metalC); const [bx, bz] = toW(0, s * 12.1); box(ga, bx, 2.9, bz, 1.8, 1.05, 0.06, lineC, yaw); }
      for (const [a, b, w, l] of [[0, 0, W - 0.6, 0.08], [0, 13.7, W - 0.6, 0.08], [0, -13.7, W - 0.6, 0.08], [7.2, 0, 0.08, L - 0.6], [-7.2, 0, 0.08, L - 0.6]]) { const [x, z] = toW(a, b); box(ga, x, 0.1, z, w, 0.012, l, lineC, yaw); } }
    if (p.id === '3005' || p.id === '3003' || p.id === '3001') { const px = p.id === '3001' ? cx - 8 : cx, pz = cz; const ga = furn; const c0 = new THREE.CylinderGeometry(7, 7, 0.06, 28); c0.translate(px, 0.1, pz); { const q = c0.toNonIndexed(); const P = q.attributes.position.array, N = q.attributes.normal.array; for (let i = 0; i < P.length / 3; i++) ga.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], 0, 0, rubC); }
      for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) cyl(ga, px + dx, 0, pz + dz, 0.09, 3.2, yelC);
      box(ga, px, 1.4, pz, 3.4, 0.15, 3.4, woodC); box(ga, px, 3.1, pz, 3.6, 0.9, 3.6, redC); box(ga, px + 3.2, 0.2, pz, 3.6, 0.12, 0.9, bluC, 0.35);
      for (const s of [-1, 1]) { cyl(ga, px - 5 + s * 1.6, 0, pz + 3.6, 0.07, 2.4, metalC); } box(ga, px - 5, 2.4, pz + 3.6, 3.5, 0.1, 0.1, metalC); box(ga, px - 5.5, 0.45, pz + 3.6, 0.5, 0.05, 0.25, redC); box(ga, px - 4.4, 0.45, pz + 3.6, 0.5, 0.05, 0.25, bluC); }
  }
  { const g = parkGA.build(); if (g) { const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; G.parks.add(m); }
    const g2 = pathGA.build(); if (g2) { const m = new THREE.Mesh(g2, pathM); m.receiveShadow = true; G.parks.add(m); }
    const g3 = furn.build(); if (g3) { const m = new THREE.Mesh(g3, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.castShadow = m.receiveShadow = true; G.parks.add(m); } }
  // street trees along roads inside the plan boundary
  for (const rr of WD.r) { const c = rr[0]; if (c > 9) continue; const pts = dq(rr, 4); const w = rr[2] * 0.1; let inside = false; for (let i = 0; i < pts.length; i += 2) if (pip(pts[i], pts[i + 1], bound) || Math.hypot(pts[i], pts[i + 1]) < 90) { inside = true; break; } if (!inside) continue;
    let acc = 0; for (let i = 0; i + 3 < pts.length; i += 2) { const x0 = pts[i], z0 = pts[i + 1], dx = pts[i + 2] - x0, dz = pts[i + 3] - z0, L = Math.hypot(dx, dz); if (L < 0.1) continue; for (let t = (9 - acc % 9); t < L; t += 9) { const x = x0 + dx * t / L, z = z0 + dz * t / L; for (const s of [-1, 1]) { const tx = x - dz / L * s * (w / 2 + 1.6), tz = z + dx / L * s * (w / 2 + 1.6); if (Math.abs(tx) < 47 && tz > -22.5 && tz < 24.5) continue; if (tx > -54 && tx < -44 && tz > 14 && tz < 25) continue; if (blocked(tx, tz, 1.2)) continue; parkTrees.push([tx, tz, 'round', 0.75 + PR() * 0.3, 1]); } } acc += L; } }
  // future massing (illustrative)
  const futM = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.8, transparent: true, opacity: 0.62 });
  const futLabels = [];
  for (const p of plots) { if (!p.mass) continue; const r = Float64Array.from(p.mass.p); const fl = p.mass.fl; const h = fl <= 2 ? fl * 3.2 + 0.6 : 3.6 + (fl - 1) * 3.05 + 1.2; const ga = new GA(); wallRings(ga, [r], 0, h); triRings(ga, [r], h, 4);
    const g = ga.build(); const m = new THREE.Mesh(g, futM); m.castShadow = true; m.receiveShadow = true; G.future.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), new THREE.LineBasicMaterial({ color: 0x6a645c, transparent: true, opacity: 0.6 })); G.future.add(e);
    const fl2 = new GA(); for (let f = 1; f < fl; f++) { const y = fl <= 2 ? f * 3.2 : 3.6 + (f - 1) * 3.05; const n = r.length / 2; const pts = []; for (let i = 0; i <= n; i++) pts.push(r[(i % n) * 2], r[(i % n) * 2 + 1]); for (let i = 0; i + 3 < pts.length; i += 2) { const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3]; fl2.v(ax, y, az, 0, 1, 0, 0, 0); fl2.v(bx, y, bz, 0, 1, 0, 0, 0); } }
    if (fl2.count) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(fl2.p, 3)); G.future.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x9a948a, transparent: true, opacity: 0.5 }))); }
    let cx = 0, cz = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { cx += r[2 * i]; cz += r[2 * i + 1]; }
    futLabels.push({ x: cx / n, y: h + 4, z: cz / n, t: p.mass.t, id: p.id }); FOOT.push(r); }

  // ------------------------------------------------ vegetation
  setLoad(66, 'שותל עצים, פרדסים ומטעים…'); await tick();
  const leafM = new THREE.MeshStandardMaterial({ map: T.leafT, color: 0xffffff, roughness: 0.82, metalness: 0 }); leafM.color.setRGB(1.3, 1.36, 1.12);
  leafM.onBeforeCompile = sh => { sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz;
  float sw = sin(uTime * 1.4 + ip.x * 0.21 + ip.z * 0.17) * 0.5 + sin(uTime * 2.3 + ip.x * 0.5) * 0.25;
  float hf = max(transformed.y - 0.45, 0.0);
  transformed.x += sw * 0.035 * hf; transformed.z += sw * 0.025 * hf;
 #endif`); };
  const barkM = new THREE.MeshStandardMaterial({ color: 0x5d4a3a, roughness: 0.95 });
  const palmFrondM = new THREE.MeshStandardMaterial({ map: T.frondT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  function crownGeo(seed, lumps, detail, cy, rx, ry) {
    const R = rng(seed), parts = [];
    for (let i = 0; i < lumps; i++) { const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed(); const s = (0.55 + R() * 0.35); const ox = (R() - 0.5) * 0.9, oy = (R() - 0.3) * 0.7, oz = (R() - 0.5) * 0.9; const P = g.attributes.position;
      for (let v = 0; v < P.count; v++) { const j = 1 + (h1(v * 7.1 + i * 13 + seed) - 0.5) * 0.3; P.setXYZ(v, (P.getX(v) * s * j + ox * (1 - s * 0.6)) * rx, (P.getY(v) * s * j * 0.85 + oy * 0.6) * ry + cy, (P.getZ(v) * s * j + oz * (1 - s * 0.6)) * rx); }
      parts.push(g); }
    const m = mergeSimple(parts); const P = m.attributes.position, N = m.attributes.normal;
    m.computeVertexNormals();
    for (let v = 0; v < P.count; v++) { const x = P.getX(v) / rx, y = (P.getY(v) - cy) / ry, z = P.getZ(v) / rx; const l = Math.hypot(x, y, z) || 1; const nx = N.getX(v) * 0.18 + x / l * 0.82, ny = N.getY(v) * 0.18 + y / l * 0.82 + 0.15, nz = N.getZ(v) * 0.18 + z / l * 0.82; const ln = Math.hypot(nx, ny, nz); N.setXYZ(v, nx / ln, ny / ln, nz / ln); }
    return m;
  }
  const crownHi = { round: crownGeo(5, 6, 1, 0.66, 0.42, 0.36), tall: crownGeo(9, 5, 1, 0.74, 0.3, 0.34) };
  const crownLo = { round: crownGeo(5, 2, 0, 0.66, 0.4, 0.34), tall: crownGeo(9, 2, 0, 0.74, 0.28, 0.32) };
  const trunkG = new THREE.CylinderGeometry(0.018, 0.03, 0.6, 5); trunkG.translate(0, 0.3, 0);
  const palmTrunk = new THREE.CylinderGeometry(0.03, 0.04, 1, 7); palmTrunk.translate(0, 0.5, 0);
  const palmCrown = (() => { const fr = []; for (let i = 0; i < 14; i++) { const g = new THREE.PlaneGeometry(0.09, 0.42, 1, 6); const p = g.attributes.position; for (let v = 0; v < p.count; v++) { const y = p.getY(v) + 0.21; p.setY(v, y * 0.85); p.setZ(v, -(y * y) * 1.1); } g.rotateX(-1.0 + (i % 2) * 0.3); g.rotateY(i / 14 * Math.PI * 2); g.translate(0, 1.0, 0); fr.push(g.toNonIndexed()); } return mergeSimple(fr); })();
  // tree list: [x, z, type, scale]
  const TL = [];
  { const RR = Q.treeR, R = rng(99); const i0 = Math.max(0, Math.floor((-RR + NEAR) / (2 * NEAR) * PN)), i1 = Math.min(PN - 1, Math.ceil((RR + NEAR) / (2 * NEAR) * PN)); const px = 2 * NEAR / PN;
    for (let j = i0; j <= i1; j++) for (let i = i0; i <= i1; i++) { const k = (j * PN + i) * 4; const veg = planPx[k + 1]; if (!veg || veg >= 5 || planPx[k + 2] > 0) continue;
      const x = -NEAR + (i + 0.5) * px, z = -NEAR + (j + 0.5) * px; const d = Math.hypot(x, z); if (d > RR) continue;
      const fall = d < RR * 0.6 ? 1 : 1 - (d - RR * 0.6) / (RR * 0.4) * 0.6;
      if (veg === 1) { if (R() < 0.2 * Q.treeDen * fall) TL.push([x + (R() - 0.5) * 3.6, z + (R() - 0.5) * 3.6, R() < 0.3 ? 'tall' : 'round', (R() < 0.3 ? 11 : 6.5) * (0.75 + R() * 0.6)]); }
      else if (veg === 2) { if (R() < 0.85 * Q.treeDen * fall) TL.push([x + (R() - 0.5) * 0.4, z + (R() - 0.5) * 0.4, 'round', 3.6 + R() * 1.0, 2]); }
      else if (veg === 3) { if (R() < 0.06 * Q.treeDen) TL.push([x + (R() - 0.5) * 3.6, z + (R() - 0.5) * 3.6, R() < 0.25 ? 'tall' : 'round', 6 + R() * 4]); }
      else if (veg === 4) { if (R() < 0.3 * Q.treeDen * fall) TL.push([x + (R() - 0.5) * 0.6, z, 'round', 1.6 + R() * 0.4, 2]); } } }
  for (const t of parkTrees) TL.push([t[0], t[1], t[2], t[2] === 'palm' ? 9 + t[3] * 2 : t[2] === 'tall' ? 10 * t[3] : 7 * t[3], t[4] ? 1 : 0]);
  const TCH = 260; const tchunks = new Map();
  for (const t of TL) { const k = Math.floor(t[0] / TCH) + ',' + Math.floor(t[1] / TCH); let c = tchunks.get(k); if (!c) tchunks.set(k, c = { list: [], cx: (Math.floor(t[0] / TCH) + 0.5) * TCH, cz: (Math.floor(t[1] / TCH) + 0.5) * TCH }); c.list.push(t); }
  const VCH = []; const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler(), SS = new THREE.Vector3(), PP = new THREE.Vector3(), CC = new THREE.Color();
  const greens = ['#5f7f3a', '#4f7134', '#6f8a40', '#58733a', '#3f6030', '#7b8f4a', '#4a6a3a'].map(lin), olive = ['#6f7d55', '#7a8a5e', '#65744d'].map(lin), citrus = ['#3c5a2a', '#446631', '#35522a'].map(lin);
  for (const [k, c] of tchunks) {
    const groups = {}; for (const t of c.list) { (groups[t[2]] || (groups[t[2]] = [])).push(t); }
    const ch = { cx: c.cx, cz: c.cz, hi: [], lo: [] };
    for (const type in groups) { const L = groups[type]; const R = rng(L.length * 31 + Math.floor(c.cx));
      const mk = (geo, mat, list, shadow) => { const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = true; return im; };
      if (type === 'palm') { const tr = mk(palmTrunk, new THREE.MeshStandardMaterial({ color: 0x8b7357, roughness: 0.95 }), L, true), cr = mk(palmCrown, palmFrondM, L, true);
        L.forEach((t, i) => { EE.set(0, R() * 6.28, 0); QQ.setFromEuler(EE); M4.compose(PP.set(t[0], 0, t[1]), QQ, SS.setScalar(t[3])); tr.setMatrixAt(i, M4); cr.setMatrixAt(i, M4); });
        tr.computeBoundingSphere(); cr.computeBoundingSphere(); ch.hi.push(tr, cr); ch.lo.push(cr); G.veg.add(tr, cr); continue; }
      const hi = mk(crownHi[type], leafM, L, true), lo = mk(crownLo[type], leafM, L, false), tr = mk(trunkG, barkM, L, true);
      L.forEach((t, i) => { const s = t[3]; EE.set((R() - 0.5) * 0.08, R() * 6.28, (R() - 0.5) * 0.08); QQ.setFromEuler(EE); M4.compose(PP.set(t[0], 0, t[1]), QQ, SS.set(s * (0.9 + R() * 0.2), s * (0.9 + R() * 0.25), s * (0.9 + R() * 0.2)));
        hi.setMatrixAt(i, M4); lo.setMatrixAt(i, M4); tr.setMatrixAt(i, M4);
        const pal = t[4] === 2 ? citrus : type === 'tall' ? olive : greens; CC.copy(pal[Math.floor(R() * pal.length)]).multiplyScalar(0.85 + R() * 0.3); hi.setColorAt(i, CC); lo.setColorAt(i, CC); });
      for (const m of [hi, lo, tr]) m.computeBoundingSphere();
      ch.hi.push(hi, tr); ch.lo.push(lo); G.veg.add(hi, lo, tr); }
    VCH.push(ch);
  }

  // ------------------------------------------------ street lamps (+ night light pools)
  setLoad(72, 'מוסיף תאורת רחוב ותנועה…'); await tick();
  const LMP = [];
  for (const rr of WD.r) { const c = rr[0]; if (c < 3 || c > 8) continue; const pts = dq(rr, 4); const w = rr[2] * 0.1; let near = false; for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i], pts[i + 1]) < Q.lampR) { near = true; break; } if (!near) continue;
    let acc = 0, side = 1; for (let i = 0; i + 3 < pts.length; i += 2) { const x0 = pts[i], z0 = pts[i + 1], dx = pts[i + 2] - x0, dz = pts[i + 3] - z0, L = Math.hypot(dx, dz); if (L < 0.1) continue;
      for (let t = (32 - acc % 32); t < L; t += 32) { side = -side; const x = x0 + dx * t / L, z = z0 + dz * t / L; const nx = -dz / L * side, nz = dx / L * side; const off = w / 2 + 0.9; const lx = x + nx * off, lz = z + nz * off;
        if (Math.abs(lx) < 47 && lz > -22.5 && lz < 24.5) continue; if (lx > -54 && lx < -44 && lz > 14 && lz < 25) continue; if (blocked(lx, lz, 0.6)) continue; LMP.push([lx, lz, Math.atan2(-nx, -nz), Math.min(6.5, w * 0.6) * 0]); } acc += L; } }
  let lampHeads = null, pools = null;
  if (LMP.length) {
    const pole = new THREE.CylinderGeometry(0.06, 0.1, 8, 6); pole.translate(0, 4, 0); const arm = new THREE.BoxGeometry(0.08, 0.08, 1.6); arm.translate(0, 7.9, 0.75); const poleG = mergeSimple([pole.toNonIndexed(), arm.toNonIndexed()]);
    const head = new THREE.BoxGeometry(0.35, 0.12, 0.7); head.translate(0, 7.85, 1.5);
    const pm = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x55595f, roughness: 0.5, metalness: 0.6 }), LMP.length); pm.castShadow = true;
    const hm = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 }), LMP.length);
    const pg = new THREE.PlaneGeometry(16, 16); pg.rotateX(-Math.PI / 2);
    const plm = new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -20 });
    const pl = new THREE.InstancedMesh(pg, plm, LMP.length); pl.renderOrder = 4;
    LMP.forEach((t, i) => { EE.set(0, t[2], 0); QQ.setFromEuler(EE); M4.compose(PP.set(t[0], 0, t[1]), QQ, SS.set(1, 1, 1)); pm.setMatrixAt(i, M4); hm.setMatrixAt(i, M4); M4.compose(PP.set(t[0] + Math.sin(t[2]) * 1.5, 0.25, t[1] + Math.cos(t[2]) * 1.5), QQ, SS.set(1, 1, 1)); pl.setMatrixAt(i, M4); });
    for (const m of [pm, hm, pl]) m.computeBoundingSphere();
    G.lamps.add(pm, hm, pl); lampHeads = hm; pools = pl;
  }

  // ------------------------------------------------ power lines
  { const towers = WD.tw; if (towers.length) {
      const tg = (() => { const parts = []; const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [sx, sz] of legs) { const g = new THREE.CylinderGeometry(0.08, 0.12, 30, 4); const m = new THREE.Matrix4().makeTranslation(sx * 1.6, 15, sz * 1.6); const a = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(sz, 0, -sx).normalize(), -0.1); g.applyMatrix4(a); g.applyMatrix4(m); parts.push(g.toNonIndexed()); }
        for (const y of [20, 25]) { const g = new THREE.BoxGeometry(11, 0.25, 0.25); g.translate(0, y, 0); parts.push(g.toNonIndexed()); } const g = new THREE.BoxGeometry(0.25, 3, 0.25); g.translate(0, 31, 0); parts.push(g.toNonIndexed()); return mergeSimple(parts); })();
      const im = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.5, metalness: 0.7 }), towers.length);
      towers.forEach((t, i) => { M4.compose(PP.set(t[0], heightAt(t[0], t[1]), t[1]), QQ.identity(), SS.set(1, 1, 1)); im.setMatrixAt(i, M4); }); im.castShadow = true; im.computeBoundingSphere(); G.power.add(im);
      const segs = []; for (const L of WD.pw) { const n = L.length / 2; for (let i = 0; i + 1 < n; i++) { const ax = L[2 * i], az = L[2 * i + 1], bx = L[2 * i + 2], bz = L[2 * i + 3]; const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 5 || l > 600) continue; const nx = -dz / l, nz = dx / l;
          for (const [off, y] of [[-5.3, 20], [5.3, 20], [-5.3, 25], [5.3, 25]]) { let px = ax + nx * off, pz = az + nz * off, py = y; for (let k = 1; k <= 12; k++) { const t = k / 12; const qx = ax + dx * t + nx * off, qz = az + dz * t + nz * off, qy = y - Math.sin(Math.PI * t) * l * 0.025; segs.push(px, py, pz, qx, qy, qz); px = qx; py = qy; pz = qz; } } } }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3)); G.power.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2c30, transparent: true, opacity: 0.7 })));
    } }

  // ------------------------------------------------ traffic
  const cars = []; let carBeam = null, tiers = null; const kit = o.carKit;
  if (Q.cars > 0 && RD.tr.length && kit) {
    const paths = RD.tr.map(t => { const pts = flat(t, 3); const n = pts.length / 2; const L = new Float32Array(n); for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]); return { c: t[0], dual: t[1], w: t[2], pts, L, len: L[n - 1] }; });
    const weights = paths.map(p => p.len * (p.c <= 2 ? 3 : p.c <= 4 ? 2 : p.c === 5 ? 1.2 : 0.5)); const tot = weights.reduce((a, b) => a + b, 0);
    const R = rng(1234);
    const pick = () => { let r = R() * tot; for (let i = 0; i < paths.length; i++) { r -= weights[i]; if (r <= 0) return i; } return paths.length - 1; };
    const SPD = { 1: 27, 2: 22, 3: 15, 4: 13, 5: 11, 6: 7.5 };
    for (let i = 0; i < Q.cars; i++) { const pi = pick(), p = paths[pi]; const dir = p.dual ? 1 : (R() < 0.5 ? 1 : -1); const lanes = p.dual ? (p.w >= 7 ? [-p.w / 4, p.w / 4] : [0]) : [p.w / 4];
      cars.push({ p, s: R() * p.len, dir, lane: lanes[Math.floor(R() * lanes.length)], v: SPD[p.c] * (0.8 + R() * 0.35), seg: 0 }); }
    // a realistic mix of body types and colours (white, greys and black dominate)
    const cols = ['#f4f4f2', '#1b1d22', '#9aa0a6', '#5b6c7d', '#8f1f1f', '#d8d8d8', '#2f4a6b', '#4a4a4a', '#c9c3b6', '#1e3d2f', '#f4f4f2', '#9aa0a6'];
    const TY = kit.typeKeys.length > 1 ? ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'suv', 'sport'] : kit.typeKeys, black = lin('#0b0b0c');
    cars.forEach(c => { c.col = lin(cols[Math.floor(R() * cols.length)]); c.t = TY[Math.floor(R() * TY.length)]; c.col2 = R() < 0.5 ? black : c.col; });
    const counts = {}; for (const c of cars) counts[c.t] = (counts[c.t] || 0) + 1;
    // distance tiers: full detail up close, light meshes far away (no shadows there)
    tiers = [[1, true, 40], [0, false, 160], [-1, false, 1e9]].map(([lod, sh, d]) => ({ d2: d * d, n: {}, f: Object.fromEntries(Object.keys(counts).map(t => [t, kit.fleet(t, counts[t], lod, sh)])) }));
    for (const T of tiers) for (const t in T.f) for (const m of T.f[t].meshes) G.traffic.add(m);
    const N = cars.length;
    const bg = new THREE.PlaneGeometry(4.2, 16); bg.rotateX(-Math.PI / 2); bg.translate(0, 0.14, 10);
    carBeam = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: beamTex(), color: 0xfff1d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -20 }), N); carBeam.renderOrder = 4;
    carBeam.frustumCulled = false; G.traffic.add(carBeam);
  }
  const carP = new THREE.Vector3();
  function updateTraffic(dt, cp) {
    if (!tiers) return; const N = cars.length;
    for (const T of tiers) for (const t in T.f) T.n[t] = 0;
    for (let i = 0; i < N; i++) { const c = cars[i], p = c.p; c.s += c.v * dt * c.dir; if (c.s > p.len) c.s -= p.len; if (c.s < 0) c.s += p.len;
      // locate segment
      let k = Math.min(c.seg, p.L.length - 2); while (k < p.L.length - 2 && p.L[k + 1] < c.s) k++; while (k > 0 && p.L[k] > c.s) k--; c.seg = k;
      const t = (c.s - p.L[k]) / Math.max(1e-3, p.L[k + 1] - p.L[k]); const ax = p.pts[2 * k], az = p.pts[2 * k + 1], bx = p.pts[2 * k + 2], bz = p.pts[2 * k + 3];
      let dx = (bx - ax) * c.dir, dz = (bz - az) * c.dir; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const x = ax + (bx - ax) * t + (-dz) * c.lane, z = az + (bz - az) * t + dx * c.lane;
      EE.set(0, Math.atan2(dx, dz), 0); QQ.setFromEuler(EE); M4.compose(carP.set(x, 0.02, z), QQ, SS.set(1, 1, 1));
      const d2 = (x - cp.x) ** 2 + (z - cp.z) ** 2 + cp.y * cp.y; const T = d2 < tiers[0].d2 ? tiers[0] : d2 < tiers[1].d2 ? tiers[1] : tiers[2];
      const f = T.f[c.t], j = T.n[c.t]++; f.setMatrixAt(j, M4); f.setColorAt(j, c.col, c.col2);
      carBeam.setMatrixAt(i, M4); }
    for (const T of tiers) for (const t in T.f) { T.f[t].setCount(T.n[t]); T.f[t].update(); }
    carBeam.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------ lookups (street & area names)
  const RG = 40, rgrid = new Map(); const roadsDec = [];
  WD.r.forEach((rr, idx) => { if (rr[1] < 0) return; const pts = dq(rr, 4); roadsDec.push({ n: WD.names[rr[1]], c: rr[0], pts }); const id = roadsDec.length - 1;
    for (let i = 0; i < pts.length; i += 2) { const key = Math.floor(pts[i] / RG) + ',' + Math.floor(pts[i + 1] / RG); let l = rgrid.get(key); if (!l) rgrid.set(key, l = new Set()); l.add(id); } });
  function streetAt(x, z) {
    let best = null, bd = 30; const gx = Math.floor(x / RG), gz = Math.floor(z / RG);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = rgrid.get((gx + a) + ',' + (gz + b)); if (!l) continue; for (const id of l) { const r = roadsDec[id], p = r.pts;
      for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); const d = Math.hypot(ax + dx * t - x, az + dz * t - z) - (r.c <= 3 ? 4 : 0); if (d < bd) { bd = d; best = r.n; } } } }
    return best;
  }
  function areaAt(x, z) {
    if (pip(x, z, bound)) return 'קריית ההגנה מזרח · תוכנית 414-1029222';
    let best = null, bd = 1e9; for (const L of WD.loc) { const d = Math.hypot(L[3] - x, L[4] - z) * (L[2] === 'hood' ? 1 : L[2] === 'city' ? 0.35 : 0.6); if (d < bd) { bd = d; best = L; } }
    if (!best) return ''; return best[0] + (best[2] !== 'hood' && best[1] ? ' · ' + best[1] : '');
  }

  // ------------------------------------------------ per-frame
  let lodT = 0;
  const camP = new THREE.Vector3();
  function update(dt, camera, env) {
    U.uTime.value += dt; U.uNight.value = env.night;
    if (lampHeads) { lampHeads.material.emissiveIntensity = env.night * 6; pools.material.opacity = env.night * 0.55; pools.visible = env.night > 0.03; }
    if (tiers) { const n = env.night; kit.MATS.lit.color.setScalar(0.7 + n * 4.3); carBeam.material.opacity = n * 0.35; carBeam.visible = n > 0.03; }
    updateTraffic(dt, camera.position);
    lodT -= dt; if (lodT <= 0) { lodT = 0.25; camP.copy(camera.position);
      const hiD = Q.treeHi, loD = Q.treeR + 400;
      for (const ch of VCH) { const d = Math.hypot(ch.cx - camP.x, ch.cz - camP.z) + Math.max(0, camP.y - 30) * 0.6; const hi = d < hiD; for (const m of ch.lo) m.visible = !hi && d < loD; for (const m of ch.hi) m.visible = hi; } }
  }
  function setPlanAmt(a) { U.uPlanAmt.value = a; }
  return {
    G, U, root, terrain, sea, heightAt, blocked, streetAt, areaAt, update, setPlanAmt, H0,
    labels: { roads: WD.rl.map(l => ({ n: WD.names[l[0]], x: l[1], z: l[2], a: l[3], c: l[4] })), loc: WD.loc, lu: WD.lu, plots, futLabels, bound },
    radarData: { WD, RD, plots, bound }, stats: { buildings: nb, trees: TL.length, lamps: LMP.length, cars: cars.length }
  };
}

function mergeSimple(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Uv = new Float32Array(n * 2); const hasC = list.every(g => g.attributes.color); const C = hasC ? new Float32Array(n * 3) : null; let o = 0;
  for (let g of list) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) Uv.set(g.attributes.uv.array, o * 2); if (C) C.set(g.attributes.color.array, o * 3); o += c; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(Uv, 2)); if (C) r.setAttribute('color', new THREE.BufferAttribute(C, 3)); return r;
}
