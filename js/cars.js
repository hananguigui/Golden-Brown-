// Procedural cars: lofted bodies with real wheel arches, a glass house with pillars,
// wrap-around lamps that follow the body surface, panel gaps, Israeli yellow plates and
// alloy wheels. Four body types share five material slots, so traffic and parked cars
// render as a handful of instanced draws. lod: -1 far traffic, 0 traffic, 1 near / parked, 2 player.
export function createCarKit(THREE) {
  const TYPES = {
    sedan: { L: 4.68, W: 1.82, wb: 2.72, fo: .92, rw: .325, ra: .37, cl: .17, ys: .80, nose: .76, cowl: .97, deck: 1.0, tail: .98, bumpF: .26, bumpR: .30, zCowl: .62, zRoofF: -.14, zRoofR: -1.02, zBack: -1.66, roof: 1.45, tumble: .17, trim: 'metal', gH: .17, gW: .23, intake: .62 },
    hatch: { L: 4.25, W: 1.79, wb: 2.65, fo: .84, rw: .32, ra: .36, cl: .16, ys: .82, nose: .78, cowl: .99, deck: 1.03, tail: 1.01, bumpF: .26, bumpR: .32, zCowl: .50, zRoofF: -.28, zRoofR: -1.60, zBack: -2.0, roof: 1.47, tumble: .16, trim: 'dark', blackRoof: true, cp: -1.25, gH: .1, gW: .2, intake: .66 },
    suv: { L: 4.62, W: 1.88, wb: 2.72, fo: .93, rw: .365, ra: .41, cl: .22, ys: .94, nose: .95, cowl: 1.11, deck: 1.16, tail: 1.14, bumpF: .36, bumpR: .40, zCowl: .60, zRoofF: -.14, zRoofR: -1.84, zBack: -2.16, roof: 1.70, tumble: .15, trim: 'dark', rails: true, cladding: true, cp: -1.3, gH: .26, gW: .25, intake: .6 },
    sport: { L: 4.72, W: 1.90, wb: 2.82, fo: .93, rw: .345, ra: .385, cl: .13, ys: .78, nose: .68, cowl: .88, deck: .94, tail: .93, bumpF: .20, bumpR: .25, zCowl: .48, zRoofF: -.42, zRoofR: -1.04, zBack: -1.94, roof: 1.33, tumble: .19, trim: 'dark', lightBar: true, exhaust: true, spoiler: true, vents: true, gH: .06, gW: .17, intake: .74 },
  };
  const SLOTS = ['paint', 'glass', 'dark', 'metal', 'lit'];
  const C = (h) => new THREE.Color(h);
  const COL = { tire: C(0x131314), trim: C(0x1a1b1d), grille: C(0x0d0e10), plastic: C(0x232427), well: C(0x0a0a0b), gap: C(0x050506), housing: C(0x16181b), chrome: C(0xd9dde2), rim: C(0xc3c8ce), rimD: C(0x2e3135), hub: C(0x6a6d72), head: C(0xf4f7ff), lens: C(0xaeb8c4), tail: C(0xff1e12), tailD: C(0x8a1008), plate: C(0xffffff), white: C(0xffffff) };

  // ---------------- materials (shared). The plate atlas sits on the dark slot; every other
  // dark vertex samples the white part of it, so one material covers tyres, trim and plates.
  const atlas = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#f2c21b'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1d4fa8'; g.fillRect(0, 0, 30, 56);
    g.fillStyle = '#fff'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('IL', 15, 46);
    g.fillStyle = '#111'; g.font = 'bold 40px Arial'; g.textBaseline = 'middle'; g.fillText('82-345-06', 143, 30);
    g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 53);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const PLATE_V = [1 - 56 / 256, 1], WHITE_UV = [.5, .25];
  const MATS = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .5, roughness: .32, clearcoat: 1, clearcoatRoughness: .06 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x141c24, metalness: .2, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: .6, metalness: .1 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .9 }),
    lit: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };

  // ---------------- profile helpers (z forward, y up, x lateral; origin at mid length on the ground)
  const clamp01 = t => Math.max(0, Math.min(1, t));
  function halfW(T, z) { const h = T.L / 2, t = Math.min(1, Math.abs(z) / h) * .982, q = z > 0 ? 8 : 9; return T.W / 2 * Math.pow(Math.max(0, 1 - Math.pow(t, q)), .4); }
  function topY(T, z) {
    const h = T.L / 2;
    if (z >= T.zCowl) { const u = (z - T.zCowl) / (h - T.zCowl); let y = T.cowl - (T.cowl - T.nose) * Math.pow(u, 1.5); const r = .16 / (h - T.zCowl), u0 = 1 - r; if (u > u0) y -= .09 * Math.pow((u - u0) / r, 2); return y; }
    if (z >= T.zBack) return T.deck + (T.cowl - T.deck) * (z - T.zBack) / (T.zCowl - T.zBack);
    const v = (T.zBack - z) / (T.zBack + h); let y = T.deck + (T.tail - T.deck) * Math.pow(v, 1.5); const r = Math.min(.95, .12 / (T.zBack + h)), v0 = 1 - r; if (v > v0) y -= .08 * Math.pow((v - v0) / r, 2); return y;
  }
  const axles = T => { const zf = T.L / 2 - T.fo; return [zf, zf - T.wb]; };
  function botY(T, z) {
    const h = T.L / 2, [zf, zr] = axles(T); let y = T.cl;
    if (z > zf + T.ra) { const u = (z - zf - T.ra) / (h - zf - T.ra); y = T.cl + (T.bumpF - T.cl) * Math.pow(u, 1.25); }
    if (z < zr - T.ra) { const u = (zr - T.ra - z) / (zr - T.ra + h); y = T.cl + (T.bumpR - T.cl) * Math.pow(u, 1.25); }
    for (const za of [zf, zr]) { const d = Math.abs(z - za); if (d < T.ra) y = Math.max(y, T.rw + Math.sqrt(T.ra * T.ra - d * d)); }
    return y;
  }
  const shoulder = (T, yb, yt) => Math.min(Math.max(T.ys, yb + .04), yt - .06);
  const glassBase = (T, z) => { const yt = topY(T, z), yb = botY(T, z), ys = shoulder(T, yb, yt); return ys + .63 * (yt - ys) - .006; };
  // straight screen with a rounded junction into the roof
  const ramp = f => { f = clamp01(f); return f < .7 ? f * 1.1225 : .786 + .214 * Math.sin((f - .7) / .3 * Math.PI / 2); };
  function roofY(T, z) {
    const g = glassBase(T, z), top = T.roof - .02;
    if (z > T.zRoofF) return g + (top - g) * ramp((T.zCowl - z) / (T.zCowl - T.zRoofF));
    if (z >= T.zRoofR) { const m = (T.zRoofF + T.zRoofR) / 2, hl = (T.zRoofF - T.zRoofR) / 2; return T.roof - .02 * Math.pow((z - m) / hl, 2); }
    return g + (top - g) * ramp((z - T.zBack) / (T.zRoofR - T.zBack));
  }
  // x of the lower body's side surface at (z, y): the inverse of the ring parametrisation below
  function sideX(T, z, y) {
    const w = halfW(T, z), yt = topY(T, z), yb = botY(T, z), ys = shoulder(T, yb, yt);
    const s = y >= ys ? Math.pow(clamp01((y - ys) / Math.max(1e-4, yt - ys)), 1.6) : -Math.pow(clamp01((ys - y) / Math.max(1e-4, ys - yb)), 3.5);
    return w * Math.pow(Math.max(0, 1 - s * s), .25);
  }

  // ---------------- geometry accumulation per slot
  function Acc() { const o = {}; for (const s of SLOTS) o[s] = { p: [], n: [], u: [], c: [] }; return o; }
  const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
  function addGeo(A, slot, geo, M, col, uvRect) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, d = A[slot];
    if (M) _nm.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i); if (M) { _v.applyMatrix4(M); _n.applyMatrix3(_nm).normalize(); }
      d.p.push(_v.x, _v.y, _v.z); d.n.push(_n.x, _n.y, _n.z);
      if (uvRect && U) d.u.push(uvRect[0] + U.getX(i) * (uvRect[2] - uvRect[0]), uvRect[1] + U.getY(i) * (uvRect[3] - uvRect[1])); else d.u.push(WHITE_UV[0], WHITE_UV[1]);
      const cc = col || COL.white; d.c.push(cc.r, cc.g, cc.b);
    }
  }
  function addTris(A, slot, P, N, col) { const d = A[slot], cc = col || COL.white; for (let i = 0; i < P.length; i += 3) { d.p.push(P[i], P[i + 1], P[i + 2]); d.n.push(N[i], N[i + 1], N[i + 2]); d.u.push(WHITE_UV[0], WHITE_UV[1]); d.c.push(cc.r, cc.g, cc.b); } }
  const M4 = () => new THREE.Matrix4();
  const T_ = (x, y, z) => M4().makeTranslation(x, y, z);
  const RY = a => M4().makeRotationY(a), RX = a => M4().makeRotationX(a), RZ = a => M4().makeRotationZ(a), SC = (x, y, z) => M4().makeScale(x, y, z);
  const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
  function box(A, slot, sx, sy, sz, M, col, uvRect) { addGeo(A, slot, new THREE.BoxGeometry(sx, sy, sz), M, col, uvRect); }

  // grid surface helper: rows of points -> triangles with smooth normals; slotOf(i,k) picks the slot of a quad
  function gridSurface(A, rows, closed, slotOf, colOf) {
    const nr = rows.length, nk = rows[0].length, segK = closed ? nk : nk - 1;
    const pos = new Float32Array(nr * nk * 3); rows.forEach((r, i) => r.forEach((p, k) => pos.set(p, (i * nk + k) * 3)));
    const nor = new Float32Array(nr * nk * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const quads = [];
    for (let i = 0; i < nr - 1; i++) for (let k = 0; k < segK; k++) {
      const k2 = (k + 1) % nk, q = [i * nk + k, (i + 1) * nk + k, (i + 1) * nk + k2, i * nk + k2]; quads.push([i, k, q]);
      for (const [x, y, z] of [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]) { a.fromArray(pos, x * 3); b.fromArray(pos, y * 3); c.fromArray(pos, z * 3); e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2); for (const v of [x, y, z]) { nor[v * 3] += e1.x; nor[v * 3 + 1] += e1.y; nor[v * 3 + 2] += e1.z; } }
    }
    for (let v = 0; v < nr * nk; v++) { const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1; nor[v * 3] /= l; nor[v * 3 + 1] /= l; nor[v * 3 + 2] /= l; }
    const buckets = {};
    for (const [i, k, q] of quads) { const s = slotOf(i, k); if (!s) continue; const key = s + '|' + (colOf ? colOf(i, k) : ''); const bk = buckets[key] || (buckets[key] = { s, col: colOf ? COL[colOf(i, k)] : null, P: [], N: [] });
      for (const v of [q[0], q[2], q[1], q[0], q[3], q[2]]) { bk.P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); bk.N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); } }
    for (const k in buckets) { const bk = buckets[k]; addTris(A, bk.s, bk.P, bk.N, bk.col); }
  }
  function capFan(A, slot, ring, normal, col) { let cx = 0, cy = 0, cz = 0; for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= ring.length; cy /= ring.length; cz /= ring.length; const P = [], N = [];
    for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length]; const tri = normal[2] > 0 ? [p, q, [cx, cy, cz]] : [q, p, [cx, cy, cz]]; for (const v of tri) { P.push(v[0], v[1], v[2]); N.push(normal[0], normal[1], normal[2]); } } addTris(A, slot, P, N, col); }
  // a patch glued to the side surface (lamps, cladding, panel gaps), lifted by `off` along the normal
  function decal(A, T, slot, col, z0, z1, y0, y1, sd, off, nz, ny) {
    const Y0 = typeof y0 === 'function' ? y0 : () => y0, Y1 = typeof y1 === 'function' ? y1 : () => y1;
    const P = (z, y) => [sd * sideX(T, z, y), y, z], rows = [], NN = 48, acc = [0];
    let q0 = P(z0, (Y0(z0) + Y1(z0)) / 2);
    for (let i = 1; i <= NN; i++) { const z = z0 + (z1 - z0) * i / NN, q = P(z, (Y0(z) + Y1(z)) / 2); acc.push(acc[i - 1] + Math.hypot(q[0] - q0[0], q[2] - q0[2])); q0 = q; }
    const zAt = f => { const tg = f * acc[NN]; let j = 1; while (j < NN && acc[j] < tg) j++; const u = (tg - acc[j - 1]) / Math.max(1e-9, acc[j] - acc[j - 1]); return z0 + (z1 - z0) * (j - 1 + u) / NN; };
    for (let i = 0; i <= nz; i++) {
      const z = zAt(i / nz), a = Y0(z), b = Y1(z), r = [];
      for (let j = 0; j <= ny; j++) {
        const y = a + (b - a) * (sd > 0 ? j : ny - j) / ny, p = P(z, y), e = z > 0 ? -.004 : .004, pz = P(z + e, y), py = P(z, y + .004);
        const ax = pz[0] - p[0], ay = pz[1] - p[1], az = pz[2] - p[2], bx = py[0] - p[0], by = py[1] - p[1], bz = py[2] - p[2];
        let nx = by * az - bz * ay, nY = bz * ax - bx * az, nZ = bx * ay - by * ax; const l = Math.hypot(nx, nY, nZ) || 1; nx /= l; nY /= l; nZ /= l;
        if (nx * p[0] + nZ * p[2] < 0) { nx = -nx; nY = -nY; nZ = -nZ; }
        r.push([p[0] + nx * off, p[1] + nY * off, p[2] + nZ * off]);
      }
      rows.push(r);
    }
    gridSurface(A, rows, false, () => slot, () => col);
  }
  // flat rectangle on the front (dir 1) or rear (dir -1) face
  function faceQuad(A, slot, col, x0, x1, y0, y1, z, dir) {
    const a = [x0, y0, z], b = [x1, y0, z], c = [x1, y1, z], d = [x0, y1, z], P = [], N = [];
    for (const v of dir > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { P.push(v[0], v[1], v[2]); N.push(0, 0, dir); }
    addTris(A, slot, P, N, COL[col]);
  }

  // ---------------- one car body
  function build(type, lod, withWheels) {
    const T = TYPES[type], A = Acc(), h = T.L / 2, [zf, zr] = axles(T), li = lod + 1;
    const NS = [8, 14, 24, 40][li], K = [10, 16, 22, 32][li];
    // stations: uniform + arch edges + arch interior + key lines
    const zs = []; for (let i = 0; i <= NS; i++) zs.push(-h + T.L * i / NS);
    const ast = [4, 2, 1, 1][li];
    for (const za of [zf, zr]) { for (const e of [-1, 1]) zs.push(za + e * T.ra, za + e * (T.ra - .004), za + e * (T.ra + .004)); for (let k = 1; k < 8; k += ast) zs.push(za + T.ra * Math.cos(k * Math.PI / 8)); }
    zs.push(T.zCowl, T.zBack);
    for (const d of lod < 0 ? [.03, .1, .25] : lod === 0 ? [.015, .04, .08, .14, .24] : [.006, .016, .03, .05, .075, .105, .14, .19, .26, .35]) zs.push(h - d, -h + d);
    const Z = [...new Set(zs.map(z => Math.round(Math.max(-h, Math.min(h, z)) * 1e4) / 1e4))].sort((a, b) => a - b);
    // lower body rings
    const rings = Z.map(z => { const w = halfW(T, z), yt = topY(T, z), yb = botY(T, z), ys = shoulder(T, yb, yt); const r = [];
      for (let k = 0; k < K; k++) { const t = 2 * Math.PI * k / K, c = Math.cos(t), s = Math.sin(t); const x = w * Math.sign(c) * Math.pow(Math.abs(c), .5); const y = s >= 0 ? ys + (yt - ys) * Math.pow(s, 1 / 1.6) : ys - (ys - yb) * Math.pow(-s, 2 / 7); r.push([x, y, z]); } return r; });
    const sOf = k => Math.sin(2 * Math.PI * k / K);
    gridSurface(A, rings, true, (i, k) => (sOf(k) < -.55 && sOf(k + 1) < -.55) ? null : 'paint');
    capFan(A, 'paint', rings[rings.length - 1], [0, 0, 1]); capFan(A, 'paint', rings[0], [0, 0, -1]);
    const nzL = [2, 3, 6, 9][li], nyL = [1, 1, 2, 3][li];
    // SUV cladding: dark arch trims and a lower door band
    if (T.cladding && lod >= 0) {
      for (const za of [zf, zr]) for (const sd of [-1, 1]) { const n = lod > 0 ? 9 : 5; for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, am = (a0 + a1) / 2; const rr = T.ra + .035; const cx = za + rr * Math.cos(am), cy = T.rw + rr * Math.sin(am); box(A, 'dark', .03, .07, rr * (a1 - a0) + .01, mul(T_(sd * (halfW(T, cx) + .004), cy, cx), RX(-am + Math.PI / 2)), COL.plastic); } }
      for (const sd of [-1, 1]) decal(A, T, 'dark', 'plastic', zr + T.ra + .04, zf - T.ra - .04, z => botY(T, z) + .03, z => botY(T, z) + .15, sd, .004, lod > 0 ? 8 : 3, 2);
    }
    // greenhouse
    const GZ = Z.filter(z => z <= T.zCowl && z >= T.zBack); const gN = [6, 10, 16, 28][li]; const zB = T.zRoofF - (T.zRoofF - T.zRoofR) * .45;
    const pil = [[zB, .055]]; if (T.cp) pil.push([T.cp, .05]);
    const extra = []; for (const [zp, hw] of pil) extra.push(zp - hw, zp + hw);
    const gz = [...new Set([...(lod > 1 ? GZ : []), ...Array.from({ length: gN + 1 }, (_, i) => T.zBack + (T.zCowl - T.zBack) * i / gN), T.zRoofF, T.zRoofR, T.zRoofR + .04, ...extra].map(z => Math.round(z * 1e4) / 1e4))].sort((a, b) => a - b);
    const nR = [2, 4, 6, 6][li], nC = [1, 2, 3, 3][li];
    const kinds = []; // per profile segment: side / corner / roof
    const grows = gz.map(z => { const w = halfW(T, z), yg = glassBase(T, z), yr = Math.max(yg + .004, roofY(T, z)); const hh = yr - yg; const wb = .935 * w, wt = wb - T.tumble * Math.min(1, hh / (T.roof - yg + 1e-6)); const rc = Math.min(.075, hh * .45), cr = .028; const pts = []; const kk = [];
      pts.push([wb, yg]); kk.push('side'); pts.push([wt, yr - rc]); kk.push('corner');
      for (let j = 1; j <= nC; j++) { const a = j / nC * Math.PI / 2; pts.push([wt - rc + rc * Math.cos(a), yr - rc + rc * Math.sin(a)]); kk.push(j === nC ? 'roof' : 'corner'); }
      const xr = wt - rc; for (let j = 1; j < nR; j++) { const x = xr - 2 * xr * j / nR; pts.push([x, yr + cr * (1 - (x / Math.max(.01, xr)) ** 2)]); kk.push('roof'); }
      pts.push([-xr, yr]); kk.push('corner');
      for (let j = 1; j <= nC; j++) { const a = Math.PI / 2 + j / nC * Math.PI / 2; pts.push([-(wt - rc) + rc * Math.cos(a), yr - rc + rc * Math.sin(a)]); kk.push(j === nC ? 'side' : 'corner'); }
      pts.push([-wb, yg]); kk.push('end'); if (!kinds.length) kinds.push(...kk);
      return pts.map(([x, y]) => [x, y, z]); });
    const roofSlot = T.blackRoof ? 'dark' : 'paint', roofCol = T.blackRoof ? 'trim' : '';
    const onPil = z => pil.some(([zp, hw]) => Math.abs(z - zp) < hw);
    gridSurface(A, grows, false, (i, k) => { const z = (gz[i] + gz[i + 1]) / 2, kd = kinds[k];
      if (kd === 'corner') return roofSlot;
      if (kd === 'roof') return (z > T.zRoofF + .01 || z < T.zRoofR - .01) ? 'glass' : roofSlot;
      if (z < T.zRoofR + .04) return roofSlot;
      if (onPil(z)) return 'dark';
      return 'glass'; }, (i, k) => { const kd = kinds[k], z = (gz[i] + gz[i + 1]) / 2;
      if (kd === 'corner' || kd === 'roof') return roofCol;
      if (z < T.zRoofR + .04) return roofCol; return onPil(z) ? 'trim' : ''; });
    // beltline trim strip
    if (lod >= 0) { const rowsL = [], rowsR = []; for (const z of gz) { const w = halfW(T, z) * .935 + .005, y = glassBase(T, z); rowsR.push([[w, y - .004, z], [w, y + .02, z]]); rowsL.push([[-w, y + .02, z], [-w, y - .004, z]]); }
      const slot = T.trim === 'metal' ? 'metal' : 'dark', col = T.trim === 'metal' ? 'chrome' : 'trim'; gridSurface(A, rowsR, false, () => slot, () => col); gridSurface(A, rowsL, false, () => slot, () => col); }
    if (T.rails) for (const sd of [-1, 1]) { const z0 = T.zRoofF - .12, z1 = T.zRoofR + .05, zm = (z0 + z1) / 2, wt = halfW(T, zm) * .935 - T.tumble - .02; box(A, 'metal', .04, .035, z0 - z1, T_(sd * wt, T.roof + .03, zm), COL.rim); }
    if (lod >= 0) box(A, 'dark', .05, .055, .15, T_(0, T.roof + .03, T.zRoofR + .14), COL.trim); // shark-fin antenna
    // ---- lamps: wrap-around patches glued to the rounded corners
    const capF = halfW(T, h), capR = halfW(T, -h);
    const hy0 = T.nose - .225, hy1 = T.nose - .14, hz0 = h - .4, hz1 = h - .02;
    const ty0 = T.tail - .2, ty1 = T.tail - .11, tz0 = -h + .02, tz1 = -h + .4;
    const tapF = z => (hy1 - hy0) * .5 * clamp01((h - .14 - z) / .22), tapR = z => (ty1 - ty0) * .4 * clamp01((z + h - .16) / .22);
    for (const sd of [-1, 1]) {
      if (lod >= 0) { decal(A, T, 'dark', 'housing', hz0 - .025, hz1, z => hy0 - .016 + tapF(z), hy1 + .014, sd, .003, nzL, nyL); decal(A, T, 'dark', 'housing', tz0, tz1 + .025, z => ty0 - .014 + tapR(z), ty1 + .014, sd, .003, nzL, nyL); }
      decal(A, T, 'lit', lod > 0 ? 'lens' : 'head', hz0, hz1, z => hy0 + tapF(z), hy1, sd, .006, nzL, nyL);
      decal(A, T, 'lit', lod > 0 ? 'tailD' : 'tail', tz0, tz1, z => ty0 + tapR(z), ty1, sd, .006, nzL, nyL);
      if (lod > 0) { decal(A, T, 'lit', 'head', hz0 + .01, hz1, z => hy0 + tapF(z) + .004, z => hy0 + tapF(z) + .024, sd, .009, nzL, 1); decal(A, T, 'lit', 'tail', tz0, tz1 - .01, z => ty1 - .045, ty1 - .012, sd, .009, nzL, 1); }
      if (T.vents && lod >= 0) decal(A, T, 'dark', 'grille', h - .34, h - .06, z => T.bumpF + .05 + .05 * clamp01((h - .1 - z) / .24), T.bumpF + .19, sd, .004, nzL, nyL);
    }
    if (T.lightBar) faceQuad(A, 'lit', 'tail', -capR + .012, capR - .012, ty1 - .045, ty1 - .024, -h - .006, -1);
    // ---- front: grille, lower intake, plate
    const plY = T.bumpF + .14, gy1 = T.nose - .12, gy0 = Math.max(plY + .085, gy1 - T.gH), gw = Math.min(T.W * T.gW, capF * .93);
    box(A, 'dark', 2 * gw, gy1 - gy0, .05, T_(0, (gy0 + gy1) / 2, h - .005), COL.grille);
    if (lod > 0) for (let y = gy0 + .025; y < gy1 - .015; y += .032) box(A, T.trim === 'metal' ? 'metal' : 'dark', 2 * gw - .03, .009, .012, T_(0, y, h + .024), T.trim === 'metal' ? COL.chrome : COL.trim);
    if (T.trim === 'metal' && lod >= 0) { box(A, 'metal', 2 * gw + .03, .016, .02, T_(0, gy1 + .004, h + .016), COL.chrome); box(A, 'metal', 2 * gw + .03, .016, .02, T_(0, gy0 - .004, h + .016), COL.chrome); for (const sd of [-1, 1]) box(A, 'metal', .016, gy1 - gy0 + .02, .02, T_(sd * (gw + .007), (gy0 + gy1) / 2, h + .016), COL.chrome); }
    box(A, 'dark', Math.min(T.W * T.intake, capF * 1.9), .1, .05, T_(0, T.bumpF + .075, h - .008), COL.grille);
    const pr = [0, PLATE_V[0], 1, PLATE_V[1]];
    box(A, 'dark', .5, .1, .03, T_(0, plY, h + .014), COL.plastic); box(A, 'dark', .52, .114, .012, T_(0, plY, h + .035), COL.plate, pr);
    // ---- rear: diffuser, plate, exhausts, spoiler lip
    box(A, 'dark', Math.min(T.W * .66, capR * 1.9), .09, .06, T_(0, T.bumpR + .03, -h + .02), COL.plastic);
    const yp = Math.min(T.tail - .3, T.bumpR + .25); box(A, 'dark', .5, .1, .03, T_(0, yp, -h - .012), COL.plastic); box(A, 'dark', .52, .114, .012, T_(0, yp, -h - .033), COL.plate, pr);
    if (T.exhaust && lod >= 0) for (const sd of [-1, 1]) { const g = new THREE.CylinderGeometry(.045, .045, .14, lod > 0 ? 14 : 8); addGeo(A, 'metal', g, mul(T_(sd * capR * .72, T.bumpR + .05, -h + .02), RX(Math.PI / 2)), COL.chrome); }
    if (T.spoiler && lod >= 0) { const zs2 = -h + .16; box(A, 'dark', T.W * .62, .025, .1, T_(0, topY(T, zs2) + .012, zs2), COL.trim); }
    // ---- sides: mirrors, door handles, panel gaps
    const zRD = T.cp || T.zRoofR - .06, zFD = Math.min(zf - T.ra - .12, T.zCowl + .08);
    for (const sd of [-1, 1]) {
      const zm = T.zCowl - .16, wm = halfW(T, zm) * .935, ym = glassBase(T, zm) + .07;
      box(A, 'dark', .1, .035, .07, T_(sd * (wm + .04), ym - .03, zm), COL.trim);
      if (lod > 0) { addGeo(A, 'paint', new THREE.SphereGeometry(1, 12, 8), mul(T_(sd * (wm + .13), ym, zm - .01), SC(.1, .062, .06))); addGeo(A, 'dark', new THREE.CircleGeometry(1, 12), mul(T_(sd * (wm + .13), ym, zm - .066), RY(Math.PI), SC(.085, .05, 1)), COL.trim); }
      else box(A, 'paint', .2, .11, .1, T_(sd * (wm + .12), ym, zm - .01));
      if (lod >= 0) for (const zz of [zB + .2, zRD + .18]) box(A, T.trim === 'metal' ? 'metal' : 'paint', .022, .028, .14, T_(sd * (sideX(T, zz, glassBase(T, zz) - .1) + .006), glassBase(T, zz) - .1, zz), COL.chrome);
      if (lod > 0) for (const zg of [zFD, zB, zRD]) {
        const overArch = Math.abs(zg - zr) < T.ra + .03 || Math.abs(zg - zf) < T.ra + .03;
        const ylo = overArch ? T.rw + T.ra + .05 : botY(T, zg) + .07, yhi = glassBase(T, zg) - .012;
        if (yhi > ylo + .08) decal(A, T, 'dark', 'gap', zg - .0035, zg + .0035, ylo, yhi, sd, .0025, 1, 4);
      }
    }
    // wheel wells (stop see-through) and wheels
    for (const za of [zf, zr]) {
      box(A, 'dark', T.W - .62, T.ra + T.rw - T.cl + .005, T.ra * 2 - .02, T_(0, T.cl + (T.ra + T.rw - T.cl + .005) / 2, za), COL.well);
      // arch liners, seen from inside the arch
      const xo = halfW(T, za) - .015, xi = T.W / 2 - .31, na = [4, 6, 10, 14][li];
      for (const sd of [-1, 1]) { const rows = []; for (let j = 0; j <= na; j++) { const a = Math.PI * j / na, y = T.rw + (T.ra + .004) * Math.sin(a), z = za + (T.ra + .004) * Math.cos(a); rows.push(sd > 0 ? [[xo, y, z], [xi, y, z]] : [[-xi, y, z], [-xo, y, z]]); } gridSurface(A, rows, false, () => 'dark', () => 'well'); }
    }
    const wheels = []; const tw = .225, track = T.W / 2 - tw / 2 - .035;
    for (const za of [zf, zr]) for (const sd of [-1, 1]) wheels.push({ x: sd * track, y: T.rw, z: za, sd, front: za > 0 });
    if (withWheels) for (const w of wheels) addWheel(A, T, w, lod, T_(w.x, w.y, w.z));
    return { A, T, wheels };
  }
  function addWheel(A, T, w, lod, M) {
    const li = lod + 1, seg = [8, 12, 20, 32][li], rw = T.rw, rr = rw * .66, tw = .225, sd = w.sd;
    const prof = (lod < 1 ? [[rr, -tw / 2], [rw - .035, -tw / 2], [rw, -tw / 2 + .045], [rw, tw / 2 - .045], [rw - .035, tw / 2], [rr, tw / 2]]
      : [[rr, -tw / 2], [rw - .05, -tw / 2], [rw - .016, -tw / 2 + .022], [rw, -tw / 2 + .06], [rw, tw / 2 - .06], [rw - .016, tw / 2 - .022], [rw - .05, tw / 2], [rr, tw / 2]]).map(([r, y]) => new THREE.Vector2(r, y));
    addGeo(A, 'dark', new THREE.LatheGeometry(prof, seg), mul(M, RZ(Math.PI / 2)), COL.tire);
    const face = sd * (tw / 2 - .022);
    // single-sided disc facing outward at lateral offset x
    const disc = (r, n, x, slot, col) => addGeo(A, slot, new THREE.CircleGeometry(r, n), mul(M, T_(x, 0, 0), RY(sd * Math.PI / 2)), col);
    if (lod < 0) { disc(rr, seg, face, 'metal', COL.rim); return; }
    disc(rr, seg, sd * (tw / 2 - .1), 'dark', COL.rimD); // dark barrel seen between the spokes
    if (lod > 0) addGeo(A, 'metal', new THREE.TorusGeometry(rr - .01, .014, 4, seg), mul(M, T_(face, 0, 0), RY(Math.PI / 2)), COL.chrome);
    else addGeo(A, 'metal', new THREE.RingGeometry(rr - .03, rr, seg, 1), mul(M, T_(face + sd * .004, 0, 0), RY(sd * Math.PI / 2)), COL.chrome);
    const n = lod > 0 ? 10 : 5;
    for (let k = 0; k < n; k++) { const a = lod > 0 ? Math.floor(k / 2) / 5 * Math.PI * 2 + (k % 2 ? .13 : -.13) : k / 5 * Math.PI * 2; box(A, 'metal', .028, rr * .8, lod > 0 ? .03 : .055, mul(M, T_(face - sd * .006, 0, 0), RX(a), T_(0, rr * .52, 0)), COL.rim); }
    disc(rr * .26, lod > 0 ? 14 : 8, face + sd * .009, 'metal', COL.rim);
    if (lod > 0) { disc(rr * .11, 10, face + sd * .011, 'dark', COL.rimD); disc(rr * .78, seg, sd * (tw / 2 - .075), 'metal', COL.hub); }
  }
  function toGeos(A) { const out = {}; for (const s of SLOTS) { const d = A[s]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3)); g.computeBoundingSphere(); out[s] = g; } return out; }
  const CACHE = {};
  function geos(type, lod = 0) { const k = type + ':' + lod; return CACHE[k] || (CACHE[k] = toGeos(build(type, lod, true).A)); }
  const tris = (type, lod) => { const g = geos(type, lod); let n = 0; for (const s of SLOTS) n += g[s].attributes.position.count / 3; return n; };

  // instanced fleet of one type: one InstancedMesh per material slot; mats overrides slot materials
  function fleet(type, count, lod = 0, shadow = true, mats = {}) {
    const g = geos(type, lod), meshes = SLOTS.map(s => { const m = new THREE.InstancedMesh(g[s], mats[s] || MATS[s], Math.max(1, count)); m.count = count; m.userData.kit = type + ':' + lod; m.castShadow = shadow && s !== 'lit'; m.receiveShadow = s !== 'lit'; m.frustumCulled = false; return m; });
    return { meshes, setMatrixAt(i, M) { for (const m of meshes) m.setMatrixAt(i, M); }, setColorAt(i, c) { meshes[0].setColorAt(i, c); }, setCount(n) { for (const m of meshes) { m.count = n; m.visible = n > 0; } }, update() { for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } };
  }

  // the player's car: high detail, separate spinning / steering wheels, its own paint and lamps
  function player(type = 'sport', color = 0xb39566) {
    const { A, T, wheels } = build(type, 2, false), G = toGeos(A), g = new THREE.Group(), shell = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color, metalness: .62, roughness: .26, clearcoat: 1, clearcoatRoughness: .04 });
    const lit = MATS.lit.clone(); lit.color = new THREE.Color(1, 1, 1);
    const mats = { ...MATS, paint, lit };
    for (const s of SLOTS) { const m = new THREE.Mesh(G[s], mats[s]); m.castShadow = s !== 'lit'; m.receiveShadow = true; shell.add(m); }
    g.add(shell);
    const W = [];
    for (const w of wheels) { const a = Acc(); addWheel(a, T, w, 2, M4()); const wg = toGeos(a); const piv = new THREE.Group(); piv.position.set(w.x, w.y, w.z); const spin = new THREE.Group(); for (const s of ['dark', 'metal']) { const m = new THREE.Mesh(wg[s], MATS[s]); m.castShadow = true; spin.add(m); } piv.add(spin); g.add(piv); W.push({ piv, spin, front: w.front }); }
    return { group: g, shell, wheels: W, paint, lit, T };
  }
  return { TYPES, SLOTS, MATS, COL, geos, fleet, player, tris, typeKeys: Object.keys(TYPES) };
}

// ---------------------------------------------------------------------------------------------
// Model cars: a real car model ("Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group,
// CC BY 4.0, via the Khronos glTF sample assets; interior and logos removed, simplified into LODs).
// data/cars.glb holds meshes named <lod>_<slot> (P player, L0 near, L1 mid, L2 far) and W_<slot>,
// one wheel around its own centre; the scene's extras carry wheel and plate positions.
// The host serves no .glb, so the model ships as a standard .gltf (JSON, buffer as a base64 data URI).
// It is turned back into a GLB in memory, so no data: URL has to be fetched.
async function fetchGLB(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('car model: HTTP ' + r.status);
  const j = await r.json(), uri = j.buffers[0].uri, s = atob(uri.slice(uri.indexOf(',') + 1));
  const bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
  delete j.buffers[0].uri; j.buffers[0].byteLength = bin.length;
  const js = new TextEncoder().encode(JSON.stringify(j)), jl = (js.length + 3) & ~3, bl = (bin.length + 3) & ~3;
  const out = new Uint8Array(28 + jl + bl), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.fill(0x20, 20, 20 + jl); out.set(js, 20);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
  return out.buffer;
}

export async function createModelCarKit(THREE, GLTFLoader, url) {
  const gltf = /\.glb$/i.test(url) ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(await fetchGLB(url), '');
  const meta = gltf.scene.userData || {};
  if (!meta.wheels || !meta.wheels.length) throw new Error('car model has no metadata');
  const raw = {}; gltf.scene.traverse(o => { if (o.isMesh) raw[o.name] = o.geometry; });
  if (!raw.L0_paint || !raw.P_paint) throw new Error('car model is incomplete');
  const SLOTS = ['paint', 'paint2', 'glass', 'dark', 'metal', 'lit'];
  const atlas = plateAtlas(THREE), PLATE_V = [1 - 56 / 256, 1], WHITE = [.5, .25];
  const MATS = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .55, roughness: .3, clearcoat: 1, clearcoatRoughness: .06 }),
    paint2: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .5, roughness: .27, clearcoat: 1, clearcoatRoughness: .05 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x141c24, metalness: .2, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: .6, metalness: .1 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .9 }),
    lit: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const DARK = new THREE.Color(0x0b0b0c);
  // loaded geometry -> float position/normal/colour(rgb)/uv, plus optional extra boxes (plates)
  function rebuild(g, boxes) {
    const parts = []; if (g) parts.push({ g, uv: null });
    for (const b of boxes || []) parts.push(b);
    let nv = 0, ni = 0; for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const p of parts) {
      const a = p.g.attributes, n = a.position.count, col = a.color, uv = a.uv;
      for (let i = 0; i < n; i++) {
        P[(ov + i) * 3] = a.position.getX(i); P[(ov + i) * 3 + 1] = a.position.getY(i); P[(ov + i) * 3 + 2] = a.position.getZ(i);
        N[(ov + i) * 3] = a.normal.getX(i); N[(ov + i) * 3 + 1] = a.normal.getY(i); N[(ov + i) * 3 + 2] = a.normal.getZ(i);
        const c = p.col || null; Cc[(ov + i) * 3] = c ? c.r : col ? col.getX(i) : 1; Cc[(ov + i) * 3 + 1] = c ? c.g : col ? col.getY(i) : 1; Cc[(ov + i) * 3 + 2] = c ? c.b : col ? col.getZ(i) : 1;
        if (p.uvRect && uv) { U[(ov + i) * 2] = p.uvRect[0] + uv.getX(i) * (p.uvRect[2] - p.uvRect[0]); U[(ov + i) * 2 + 1] = p.uvRect[1] + uv.getY(i) * (p.uvRect[3] - p.uvRect[1]); }
        else { U[(ov + i) * 2] = WHITE[0]; U[(ov + i) * 2 + 1] = WHITE[1]; }
      }
      if (p.g.index) for (let i = 0; i < p.g.index.count; i++) I[oi + i] = p.g.index.getX(i) + ov; else for (let i = 0; i < n; i++) I[oi + i] = i + ov;
      ov += n; oi += p.g.index ? p.g.index.count : n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    out.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    out.setIndex(new THREE.BufferAttribute(I, 1)); out.computeBoundingSphere(); return out;
  }
  // Israeli plates front and rear on small holders
  const plate = (x, y, z, ry) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); const pl = new THREE.BoxGeometry(.52, .114, .012).applyMatrix4(M); const ho = new THREE.BoxGeometry(.5, .1, .03).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -.018)).applyMatrix4(M);
    return [{ g: pl, uvRect: [0, PLATE_V[0], 1, PLATE_V[1]], col: new THREE.Color(1, 1, 1) }, { g: ho, col: new THREE.Color(0x232427) }]; };
  const plates = [...plate(0, meta.plateF.y, meta.plateF.z + .028, 0), ...plate(0, meta.plateR.y, meta.plateR.z - .028, Math.PI)];
  const LODK = { 2: 'P', 1: 'L0', 0: 'L1', '-1': 'L2' };
  const G = {};
  for (const k of ['P', 'L0', 'L1', 'L2']) { G[k] = {}; for (const s of SLOTS) { const g = raw[k + '_' + s]; const extra = s === 'dark' && k !== 'L2' ? plates : null; if (g || extra) G[k][s] = rebuild(g, extra); } }
  const WG = {}; for (const s of ['dark', 'metal']) if (raw['W_' + s]) WG[s] = rebuild(raw['W_' + s]);
  const geos = (type, lod = 0) => G[LODK[lod] || 'L1'];
  const tris = (type, lod) => { let n = 0; const g = geos(type, lod); for (const s in g) n += g[s].index.count / 3; return n; };
  function fleet(type, count, lod = 0, shadow = true, mats = {}) {
    const g = geos(type, lod), by = {};
    const meshes = SLOTS.filter(s => g[s]).map(s => { const m = new THREE.InstancedMesh(g[s], mats[s] || MATS[s], Math.max(1, count)); m.count = count; m.userData.kit = 'gt:' + lod; m.castShadow = shadow && s !== 'lit'; m.receiveShadow = s !== 'lit'; m.frustumCulled = false; by[s] = m; return m; });
    return { meshes, setMatrixAt(i, M) { for (const m of meshes) m.setMatrixAt(i, M); },
      setColorAt(i, c, c2) { by.paint.setColorAt(i, c); if (by.paint2) by.paint2.setColorAt(i, c2 || DARK); },
      setCount(n) { for (const m of meshes) { m.count = n; m.visible = n > 0; } },
      update() { for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } };
  }
  function player(type, color = 0xb39566) {
    const g = new THREE.Group(), shell = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color, metalness: .62, roughness: .26, clearcoat: 1, clearcoatRoughness: .04 });
    const paint2 = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, metalness: .5, roughness: .22, clearcoat: 1, clearcoatRoughness: .04 });
    const lit = MATS.lit.clone(); lit.color = new THREE.Color(1, 1, 1);
    const mats = { ...MATS, paint, paint2, lit };
    for (const s of SLOTS) if (G.P[s]) { const m = new THREE.Mesh(G.P[s], mats[s]); m.castShadow = s !== 'lit'; m.receiveShadow = true; shell.add(m); }
    g.add(shell);
    const W = [];
    for (const w of meta.wheels) {
      const piv = new THREE.Group(); piv.position.set(w.x, w.y, w.z); const spin = new THREE.Group(); if (w.x < 0) spin.scale.x = -1;
      for (const s in WG) { const m = new THREE.Mesh(WG[s], MATS[s]); m.castShadow = true; m.receiveShadow = true; spin.add(m); }
      piv.add(spin); g.add(piv); W.push({ piv, spin, front: w.front });
    }
    return { group: g, shell, wheels: W, paint, lit, wr: meta.wheels[0].r };
  }
  return { model: true, SLOTS, MATS, geos, fleet, player, tris, meta, typeKeys: ['gt'] };
}

// the yellow Israeli plate atlas shared by both kits (white below the plate for untextured parts)
export function plateAtlas(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#f2c21b'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1d4fa8'; g.fillRect(0, 0, 30, 56);
  g.fillStyle = '#fff'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('IL', 15, 46);
  g.fillStyle = '#111'; g.font = 'bold 40px Arial'; g.textBaseline = 'middle'; g.fillText('82-345-06', 143, 30);
  g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// static cars (a car park) drawn with distance tiers: full detail near the camera, light meshes further away
export function carCrowd(THREE, kit, items, opts = {}) {
  const near = opts.near ?? 15, mid = opts.mid ?? 32, group = new THREE.Group();
  const byType = {}; items.forEach(it => (byType[it.t] = byType[it.t] || []).push(it));
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const sets = Object.keys(byType).map(t => {
    const list = byType[t], n = list.length;
    const tiers = [[1, near], [0, mid], [-1, Infinity]].map(([lod, d]) => ({ d2: d * d, f: kit.fleet(t, n, lod, !!opts.shadow, opts.mats), k: 0 }));
    for (const T of tiers) for (const m of T.f.meshes) { m.matrixAutoUpdate = false; group.add(m); }
    const M = list.map(it => { E.set(0, it.h || 0, 0); Q.setFromEuler(E); return new THREE.Matrix4().compose(P.set(it.x, it.y, it.z), Q, ONE); });
    return { list, tiers, M };
  });
  let last = null;
  function update(cam, force) {
    if (!force && last && last.distanceToSquared(cam) < .3) return; last = (last || new THREE.Vector3()).copy(cam);
    for (const S of sets) {
      for (const T of S.tiers) T.k = 0;
      S.list.forEach((it, i) => { const d2 = (it.x - cam.x) ** 2 + 4 * (it.y - cam.y) ** 2 + (it.z - cam.z) ** 2; const T = d2 < S.tiers[0].d2 ? S.tiers[0] : d2 < S.tiers[1].d2 ? S.tiers[1] : S.tiers[2]; const j = T.k++; T.f.setMatrixAt(j, S.M[i]); T.f.setColorAt(j, it.c, it.c2); });
      for (const T of S.tiers) { T.f.setCount(T.k); T.f.update(); }
    }
  }
  return { group, update };
}
