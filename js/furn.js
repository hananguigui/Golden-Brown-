// Furniture geometry: static layouts per apartment type (from layouts.js) and the editable pieces
// (sofas, dining tables, coffee tables). Everything is built into an Acc (merged per material).
import * as LAY from './layouts.js';

export function initFurn(d) {
  const { THREE, Acc, FM, std, tex, RoundedBoxGeometry } = d;
  const PI = Math.PI, FA = { s: 0, e: PI / 2, n: PI, w: -PI / 2 };
  const M4 = () => new THREE.Matrix4();

  // extra materials used by the furniture
  const XM = {
    kid1: std({ map: tex.fabT, color: 0x6f93b8, roughness: .95 }),
    kid2: std({ map: tex.fabT, color: 0xd09a7e, roughness: .95 }),
    kid3: std({ map: tex.fabT, color: 0x8fae84, roughness: .95 }),
    rugK: std({ map: tex.fabT, color: 0xd9cdb8, roughness: 1 }),
    tWood: std({ map: tex.woodD, roughness: .42 }),
    tOak: std({ map: tex.woodL, roughness: .5 }),
    tMarble: std({ map: tex.marT, normalMap: tex.marN, normalScale: new THREE.Vector2(.25, .25), roughness: .1 }),
    tStone: std({ map: tex.concT, color: 0xb3a691, roughness: .62 }),
    tGlass: new THREE.MeshPhysicalMaterial({ color: 0xcfe6e4, roughness: .04, metalness: 0, transparent: true, opacity: .32, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    brass: std({ color: 0xb89260, roughness: .3, metalness: .85 }),
    chairF: std({ map: tex.fabT, color: 0xcfc6b8, roughness: .95 }),
    teak: std({ map: tex.woodL, color: 0xc8a27a, roughness: .7 }),
    cushO: std({ map: tex.fabT, color: 0xe9e4da, roughness: 1 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x5fb8c9, roughness: .05, transparent: true, opacity: .75, envMapIntensity: 1.4 }),
    planter: std({ color: 0x55585c, roughness: .8 }),
    soil: std({ color: 0x3b2f25, roughness: 1 }),
  };
  const MATS = { ...FM, ...XM };

  // a placement frame: local (u, v) with the item facing +v, rotated by a (radians) about y
  function FR(acc, X, Z, a = 0) {
    const c = Math.cos(a), s = Math.sin(a);
    const quarter = Math.abs(Math.round(a / (PI / 2)) * (PI / 2) - a) < 1e-4;
    const map = (u, v) => [X + u * c + v * s, Z - u * s + v * c];
    const R = (x, y, z) => M4().makeRotationY(a).setPosition(x, y, z);
    const P = {
      X, Z, a, map,
      box(k, u0, u1, v0, v1, y0, y1) {
        if (quarter) { const p = map(u0, v0), q = map(u1, v1); acc.box(k, p[0], y0, p[1], q[0], y1, q[1]); return }
        const [x, z] = map((u0 + u1) / 2, (v0 + v1) / 2);
        acc.geo(k, new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(v1 - v0)), R(x, (y0 + y1) / 2, z));
      },
      rbox(k, u0, u1, v0, v1, y0, y1, r = .03) {
        const w = Math.abs(u1 - u0), h = Math.abs(y1 - y0), dd = Math.abs(v1 - v0);
        if (!RoundedBoxGeometry || Math.min(w, h, dd) < 2.2 * r) return P.box(k, u0, u1, v0, v1, y0, y1);
        const [x, z] = map((u0 + u1) / 2, (v0 + v1) / 2);
        acc.geo(k, new RoundedBoxGeometry(w, h, dd, 2, r), R(x, (y0 + y1) / 2, z));
      },
      cyl(k, u, v, y0, h, r, r2 = r, seg = 18) { const [x, z] = map(u, v); acc.geo(k, new THREE.CylinderGeometry(r2, r, h, seg), M4().makeTranslation(x, y0 + h / 2, z)) },
      sph(k, u, v, y, r, sy = 1) { const [x, z] = map(u, v); acc.geo(k, new THREE.IcosahedronGeometry(r, 1), M4().makeTranslation(x, y, z).multiply(M4().makeScale(1, sy, 1))) },
      cylF(k, u, v, y, r, len) { const [x, z] = map(u, v); const g = new THREE.CylinderGeometry(r, r, len, 24); g.rotateX(PI / 2); acc.geo(k, g, R(x, y, z)) },
      geo(k, g, u, v, y, extra) { const [x, z] = map(u, v); const m = R(x, y, z); if (extra) m.multiply(extra); acc.geo(k, g, m) },
      // position along the wall (floor metres) -> local u
      ua(m) { return Math.abs(s) < .5 ? (m - X) * Math.sign(c) : -(m - Z) * Math.sign(s) },
    };
    return P;
  }

  const F = {
    bed(P, W = 1.6, L = 2.0, col = 'fab3', ns = .42, gap = .05) {
      P.rbox(col, -W / 2 - .03, W / 2 + .03, 0, .1, .05, 1.12, .035);
      P.rbox(col, -W / 2 - .02, W / 2 + .02, .1, L, .1, .34, .03);
      for (const u of [-W / 2 + .04, W / 2 - .08]) for (const v of [.16, L - .1]) P.box('black', u, u + .04, v, v + .04, 0, .1);
      P.rbox('linen', -W / 2 + .01, W / 2 - .01, .12, L - .02, .34, .56, .045);
      P.rbox('fab2', -W / 2 - .02, W / 2 + .02, L * .44, L + .012, .5, .6, .03);
      P.box('fab2', -W / 2 - .02, W / 2 + .02, L - .005, L + .02, .28, .55);
      P.rbox('fab4', -W / 2 - .01, W / 2 + .01, L * .74, L * .86, .6, .63, .012);
      const two = W > 1.2, pw = two ? (W - .22) / 2 : W - .16;
      for (let i = 0; i < (two ? 2 : 1); i++) { const u0 = -W / 2 + .08 + i * (pw + .06); P.rbox('linen', u0, u0 + pw, .14, .5, .55, .73, .07) }
      if (two) P.rbox(col, -.25, .25, .5, .62, .56, .74, .05);
      if (ns > 0) for (const sg of [-1, 1]) {
        const a = sg * (W / 2 + gap), b = sg * (W / 2 + gap + ns), u0 = Math.min(a, b), u1 = Math.max(a, b), uc = (u0 + u1) / 2;
        P.box('woodL', u0, u1, 0, .42, .12, .52); P.box('black', u0 + .03, u1 - .03, .03, .4, 0, .12);
        P.box('black', u0 + .02, u1 - .02, .42, .425, .3, .32);
        P.cyl('brass', uc, .22, .52, .3, .01); P.cyl('shade', uc, .22, .8, .2, .13, .09);
      }
    },
    single(P, W = .9, L = 2.0, col = 'kid1') {
      P.box('white', -W / 2, W / 2, 0, .05, 0, .95); P.box('white', -W / 2, W / 2, L - .04, L, 0, .5);
      P.box('white', -W / 2, -W / 2 + .03, .05, L - .04, .1, .32); P.box('white', W / 2 - .03, W / 2, .05, L - .04, .1, .32);
      P.rbox('linen', -W / 2 + .03, W / 2 - .03, .05, L - .04, .3, .5, .04);
      P.rbox(col, -W / 2 + .01, W / 2 - .01, L * .36, L - .03, .46, .56, .03);
      P.box(col, -W / 2, -W / 2 + .02, L * .36, L - .04, .26, .54);
      P.rbox('linen', -W / 2 + .1, W / 2 - .1, .08, .46, .5, .65, .06);
      P.rbox(col === 'kid1' ? 'kid2' : 'kid1', -.16, .1, .5, .72, .54, .7, .06);
    },
    ward(P, W, H = 2.45, D = .6) {
      P.box('white', -W / 2, W / 2, 0, D, .06, H); P.box('black', -W / 2 + .02, W / 2 - .02, 0, D - .04, 0, .06);
      const n = Math.max(2, Math.round(W / .5));
      for (let i = 1; i < n; i++) { const u = -W / 2 + W * i / n; P.box('black', u - .003, u + .003, D, D + .004, .08, H - .02) }
      for (let i = 0; i < n; i++) { const u = -W / 2 + W * (i + .5) / n + (i % 2 ? -.4 : .4) * W / n; P.box('brass', u - .007, u + .007, D, D + .03, .75, 1.55) }
    },
    dresser(P, W = 1) {
      P.box('woodL', -W / 2, W / 2, 0, .45, .1, .82); P.box('black', -W / 2 + .03, W / 2 - .03, .02, .42, 0, .1);
      for (const y of [.33, .57]) P.box('black', -W / 2 + .02, W / 2 - .02, .45, .452, y - .003, y + .003);
      P.box('mirror', -W * .35, W * .35, 0, .02, 1.05, 1.85); P.cyl('ceramicD', W / 2 - .15, .2, .82, .22, .05, .07);
    },
    tv(P, W = 1.8) {
      const sw = Math.min(1.45, W * .8), sh = sw * .5625;
      P.box('woodD', -W / 2, W / 2, 0, .4, .22, .52); P.box('black', -W / 2 + .02, W / 2 - .02, .4, .402, .24, .5);
      for (let i = 1; i < 3; i++) { const u = -W / 2 + W * i / 3; P.box('black', u - .003, u + .003, .4, .403, .24, .5) }
      P.box('black', -sw / 2 - .012, sw / 2 + .012, 0, .03, .99, 1.012 + sh); P.box('screen', -sw / 2, sw / 2, .03, .034, 1.0, 1.0 + sh);
      P.box('black', -.42, .42, .18, .28, .52, .59);
      P.cyl('ceramicD', W / 2 - .18, .2, .52, .26, .07, .09); P.sph('leaf', W / 2 - .18, .2, .86, .12);
      P.box('fab2', -W / 2 + .1, -W / 2 + .32, .1, .3, .52, .58); P.box('art1', -W / 2 + .12, -W / 2 + .3, .12, .28, .58, .62);
    },
    kit(P, a, b, o = {}) {
      const u0 = Math.min(P.ua(a), P.ua(b)), u1 = Math.max(P.ua(a), P.ua(b));
      P.box('woodL', u0, u1, .03, .58, .1, .88); P.box('black', u0, u1, .06, .5, 0, .1); P.box('quartz', u0, u1, 0, .62, .88, .92); P.box('quartz', u0, u1, 0, .015, .92, 1.5);
      for (let u = u0 + .6; u < u1 - .1; u += .6) P.box('black', u - .003, u + .003, .58, .585, .12, .86);
      P.box('black', u0 + .03, u1 - .03, .58, .59, .79, .8);
      if (o.sink !== undefined) { const s = P.ua(o.sink); P.box('steelD', s - .38, s + .38, .1, .52, .915, .925); P.cyl('chrome', s, .08, .92, .32, .016); P.box('chrome', s - .015, s + .015, .08, .3, 1.2, 1.23) }
      if (o.cook !== undefined) {
        const c = P.ua(o.cook);
        P.box('quartzD', c - .3, c + .3, .05, .57, .92, .925); for (const [du, dv] of [[-.14, .17], [.14, .17], [-.14, .42], [.14, .42]]) P.cyl('steelD', c + du, dv, .925, .004, .085);
        P.box('black', c - .3, c + .3, .58, .6, .25, .82); P.box('steel', c - .27, c + .27, .6, .61, .74, .76);
        P.box('steel', c - .3, c + .3, 0, .5, 1.62, 1.7); P.box('steel', c - .14, c + .14, 0, .26, 1.7, 2.6);
      }
      const skip = (o.skipUp || []).map(([p, q]) => [Math.min(P.ua(p), P.ua(q)), Math.max(P.ua(p), P.ua(q))]);
      if (o.cook !== undefined) { const c = P.ua(o.cook); skip.push([c - .34, c + .34]) }
      if (o.upper !== false) {
        let segs = [[u0, u1]];
        for (const [s0, s1] of skip) segs = segs.flatMap(([x, y]) => s1 <= x || s0 >= y ? [[x, y]] : [[x, s0], [s1, y]].filter(([p, q]) => q - p > .25));
        for (const [x, y] of segs) { P.box('white', x, y, 0, .35, 1.5, 2.3); for (let u = x + .5; u < y - .1; u += .5) P.box('black', u - .003, u + .003, .35, .355, 1.52, 2.28); P.box('emis', x + .02, y - .02, .2, .33, 1.49, 1.5) }
      }
    },
    island(P, W = 2, stools = 0) {
      P.box('woodD', -W / 2 + .05, W / 2 - .05, .05, .85, .1, .9); P.box('black', -W / 2 + .08, W / 2 - .08, .1, .8, 0, .1);
      P.box('quartz', -W / 2, W / 2, 0, .9, .9, .94); P.box('quartz', -W / 2, -W / 2 + .04, 0, .9, 0, .9); P.box('quartz', W / 2 - .04, W / 2, 0, .9, 0, .9);
      for (let i = 0; i < stools; i++) { const u = -W / 2 + W * (i + .5) / stools; P.cyl('fab3', u, -.25, .62, .06, .19, .19, 20); P.cyl('black', u, -.25, 0, .62, .02); P.cyl('black', u, -.25, 0, .02, .17) }
      for (const u of [-W / 4, W / 4]) { P.cyl('black', u, .45, 1.9, .9, .006); P.cyl('shade', u, .45, 1.66, .24, .05, .14) }
    },
    fridge(P) {
      P.box('steel', -.37, .37, 0, .68, 0, 1.92); P.box('black', -.004, .004, .68, .684, .02, 1.9); P.box('black', -.37, .37, .68, .684, 1.2, 1.205);
      for (const u of [-.05, .05]) P.box('chrome', u - .01, u + .01, .68, .72, .55, 1.1);
    },
    toilet(P) {
      P.box('bathW', -.3, .3, 0, .12, 0, 1.15); P.box('chrome', -.11, .11, .12, .125, .95, 1.07);
      P.rbox('ceramic', -.18, .18, .12, .58, .3, .43, .06); P.rbox('ceramic', -.185, .185, .12, .6, .43, .46, .02);
    },
    vanity(P, W = .6, D = .47) {
      P.box('woodL', -W / 2, W / 2, 0, D - .02, .42, .82); P.box('black', -W / 2 + .02, W / 2 - .02, D - .02, D - .015, .6, .605);
      P.box('quartz', -W / 2, W / 2, 0, D, .82, .86); P.rbox('ceramic', -Math.min(.22, W / 2 - .05), Math.min(.22, W / 2 - .05), .08, D - .05, .86, .99, .03);
      P.box('chrome', -.012, .012, .03, .16, .86, 1.12); P.box('chrome', -.012, .012, .03, .16, 1.1, 1.12);
      P.box('mirror', -W / 2, W / 2, 0, .02, 1.12, 1.9); P.box('emis', -W / 2 + .02, W / 2 - .02, .02, .028, 1.92, 1.95);
    },
    tub(P, W = 1.7, D = .75) {
      P.box('ceramic', -W / 2, W / 2, 0, D, 0, .56); P.rbox('ceramicD', -W / 2 + .07, W / 2 - .07, .07, D - .07, .48, .57, .06);
      P.box('glassP', -W / 2 + .05, -W / 2 + .85, D - .03, D - .015, .56, 1.95); P.box('chrome', -W / 2 + .05, -W / 2 + .07, D - .035, D - .01, .56, 1.95);
      P.cyl('chrome', -W / 2 + .22, .1, 1.55, .35, .012); P.cyl('chrome', -W / 2 + .22, .2, 1.9, .015, .1);
      P.box('bathW', -W / 2, W / 2, 0, .012, .56, 2.1);
    },
    shower(P, W = .9, D = .9) {
      P.box('ceramic', -W / 2, W / 2, 0, D, 0, .03); P.box('steelD', -.05, .05, D / 2 - .05, D / 2 + .05, .03, .032);
      P.box('glassP', -W / 2, W / 2, D - .02, D, .03, 2.0); P.box('chrome', -W / 2, -W / 2 + .02, D - .03, D, .03, 2.0); P.box('chrome', W / 2 - .02, W / 2, D - .03, D, .03, 2.0);
      P.cyl('chrome', 0, .22, 2.0, .015, .14); P.box('chrome', -.01, .01, 0, .22, 2.0, 2.02); P.box('chrome', -.02, .02, 0, .05, 1.05, 1.2);
      P.box('bathW', -W / 2, W / 2, 0, .012, .03, 2.1);
    },
    washer(P, stack) {
      P.box('whiteG', -.3, .3, 0, .6, 0, .85); P.cylF('steelD', 0, .6, .45, .2, .02); P.cylF('glassP', 0, .61, .45, .17, .02); P.box('black', -.25, .1, .6, .605, .74, .8);
      if (stack) { P.box('whiteG', -.3, .3, 0, .6, .86, 1.7); P.cylF('steelD', 0, .6, 1.3, .2, .02); P.box('black', -.25, .1, .6, .605, 1.58, 1.64) }
    },
    desk(P, W = 1.2) {
      P.box('woodL', -W / 2, W / 2, 0, .62, .72, .75); P.box('white', -W / 2, -W / 2 + .04, 0, .62, 0, .72); P.box('white', W / 2 - .4, W / 2, 0, .58, 0, .72);
      for (const y of [.25, .5]) P.box('black', W / 2 - .38, W / 2 - .02, .58, .583, y - .003, y + .003);
      P.box('black', -.28, .28, .08, .1, .9, 1.22); P.box('black', -.02, .02, .1, .16, .75, .9); P.box('black', -.1, .1, .06, .18, .75, .76);
      P.cyl('black', -W / 2 + .15, .15, .75, .35, .008); P.cyl('shade', -W / 2 + .15, .15, 1.1, .1, .06, .05);
      P.rbox('fab', -.24, .24, .8, 1.18, .44, .52, .03); P.rbox('fab', -.23, .23, 1.13, 1.2, .52, .95, .03); P.cyl('black', 0, 1.0, .05, .39, .025); P.cyl('black', 0, 1.0, 0, .05, .26, .26, 5);
    },
    shelf(P, W = 1, H = 2) {
      P.box('woodL', -W / 2, W / 2, 0, .35, 0, .03);
      for (let y = .4; y <= H; y += .4) P.box('woodL', -W / 2, W / 2, 0, .35, y, y + .03);
      P.box('woodL', -W / 2, -W / 2 + .03, 0, .35, 0, H); P.box('woodL', W / 2 - .03, W / 2, 0, .35, 0, H);
      for (let y = .43, i = 0; y < H; y += .4, i++) for (let u = -W / 2 + .08; u < W / 2 - .12; u += .06 + ((i * 7 + u * 100) % 3) * .02) P.box(['art1', 'art2', 'art3', 'fab4'][(i + ((u * 50) | 0)) % 4], u, u + .035, .05, .28, y, y + .22 + ((u * 31) % 3) * .03);
    },
    plant(P, u, v, h = 1.2, big = true) { P.cyl(big ? 'pot' : 'potT', u, v, 0, .42, .2, .24); P.sph('leaf', u, v, .42 + h * .45, h * .36, 1.2); P.sph('leaf', u + .12, v - .08, .42 + h * .7, h * .24); P.sph('leaf', u - .14, v + .1, .42 + h * .62, h * .22) },
    art(P, W = 1, H = .7, y = 1.3, k = 'art1') { P.box('black', -W / 2 - .025, W / 2 + .025, 0, .03, y - .025, y + H + .025); P.box('linen', -W / 2, W / 2, .03, .032, y, y + H); P.box(k, -W / 2 + .06, W / 2 - .06, .032, .036, y + .06, y + H - .06) },
    lampF(P, u, v) { P.cyl('black', u, v, 0, .03, .18); P.cyl('brass', u, v, .03, 1.42, .012); P.cyl('shade', u, v, 1.42, .3, .2, .14) },
    pendant(acc, x, z, yTop, k = 'dome', len = 1.2) {
      const P = FR(acc, x, z, 0);
      if (k === 'bar') { P.cyl('black', -len / 2 + .1, 0, 1.75, yTop - 1.75, .004); P.cyl('black', len / 2 - .1, 0, 1.75, yTop - 1.75, .004); P.box('black', -len / 2, len / 2, -.03, .03, 1.7, 1.75); P.box('shade', -len / 2 + .02, len / 2 - .02, -.025, .025, 1.695, 1.7) }
      else { P.cyl('black', 0, 0, 1.85, yTop - 1.85, .005); acc.geo('shade', new THREE.CylinderGeometry(.06, .26, .24, 28, 1, true), M4().makeTranslation(x, 1.74, z)) }
    },
    chairD(P, leg = 'black', c = 'chairF') {
      P.rbox(c, -.22, .22, .06, .48, .44, .51, .025); P.rbox(c, -.21, .21, .02, .08, .5, .9, .025);
      for (const u of [-.19, .17]) for (const v of [.04, .43]) P.box(leg, u, u + .022, v, v + .022, 0, .44);
    },
    outdoor(P, n = 4, side = false) {
      if (side) { P.cyl('teak', 0, .9, 0, .72, .32, .32, 24); P.cyl('black', 0, .9, 0, .7, .025); for (const u of [-.62, .62]) { P.box('teak', u - .24, u + .24, .7, 1.12, .4, .45); P.box('teak', u - .24, u + .24, 1.08, 1.12, .45, .85); P.box('black', u - .2, u + .2, .72, 1.08, 0, .4) } return }
      P.box('teak', -.75, .75, .55, 1.3, .7, .74); for (const u of [-.68, .64]) for (const v of [.6, 1.21]) P.box('black', u, u + .04, v, v + .04, 0, .7);
      const spots = n >= 4 ? [[-.38, .3, 0], [.38, .3, 0], [-.38, 1.55, PI], [.38, 1.55, PI]] : [[0, .3, 0], [0, 1.55, PI]];
      for (const [u, v, r] of spots) { const fw = r ? -1 : 1; P.box('teak', u - .22, u + .22, v - .2, v + .2, .42, .46); P.box('teak', u - .22, u + .22, v - fw * .2, v - fw * .16, .46, .85); P.box('cushO', u - .2, u + .2, v - .18, v + .18, .46, .5); P.box('black', u - .2, u + .2, v - .18, v + .18, 0, .42) }
    },
    lounger(P) { P.box('teak', -.35, .35, 0, 1.9, .22, .3); P.box('cushO', -.32, .32, .05, 1.3, .3, .37); P.box('cushO', -.32, .32, 1.3, 1.85, .3, .72); for (const u of [-.33, .29]) for (const v of [.05, 1.8]) P.box('black', u, u + .04, v, v + .04, 0, .22) },
    bistro(P) { P.cyl('black', 0, 0, 0, .72, .02); P.cyl('black', 0, 0, 0, .02, .2); P.cyl('teak', 0, 0, .7, .03, .3, .3, 24); for (const s of [-1, 1]) { P.cyl('black', s * .55, 0, 0, .45, .02); P.cyl('cushO', s * .55, 0, .43, .05, .2, .2, 20); P.box('black', s * .55 + s * .17, s * .55 + s * .2, -.18, .18, .45, .85) } },
    sofa(P, W = 2.4, c = 'fab') {
      P.rbox(c, -W / 2, W / 2, 0, .95, .12, .42, .03); P.rbox(c, -W / 2, W / 2, 0, .22, .42, .84, .04);
      P.rbox(c, -W / 2, -W / 2 + .16, 0, .95, .12, .62, .04); P.rbox(c, W / 2 - .16, W / 2, 0, .95, .12, .62, .04);
      const n = W > 2 ? 3 : 2; for (let i = 0; i < n; i++) { const a = -W / 2 + .16 + (W - .32) * i / n, b = -W / 2 + .16 + (W - .32) * (i + 1) / n; P.rbox(c, a + .005, b - .005, .22, .93, .42, .55, .04); P.rbox('fab2', a + .04, b - .04, .2, .38, .5, .82, .05) }
    },
    coffee(P, W = 1.1, D = .6) { P.rbox('tOak', -W / 2, W / 2, 0, D, .36, .4, .01); for (const u of [-W / 2 + .04, W / 2 - .08]) for (const v of [.04, D - .08]) P.box('black', u, u + .04, v, v + .04, 0, .36); P.sph('ceramicD', .1, D / 2, .45, .08, 1.1) },
    mail(P, W) { P.box('steel', -W / 2, W / 2, 0, .3, .9, 2.0); for (let i = 0; i < 10; i++) { const u = -W / 2 + W * (i + .5) / 10; for (let y = .95; y < 1.95; y += .33) P.box('black', u - W / 22, u + W / 22, .3, .305, y, y + .28) } },
    loungeSet(P, W = 2.6) {
      P.box('teak', -W / 2, W / 2, 0, .85, .08, .36); P.box('cushO', -W / 2 + .05, W / 2 - .05, .05, .82, .36, .48); P.box('cushO', -W / 2 + .05, W / 2 - .05, .02, .22, .48, .78);
      P.box('teak', -W / 2 - .12, -W / 2, 0, .85, .08, .58); P.box('teak', W / 2, W / 2 + .12, 0, .85, .08, .58);
      P.box('teak', -.55, .55, 1.25, 1.85, .34, .38); P.box('black', -.5, .5, 1.3, 1.8, 0, .34);
    },
    planter(P, W = 2) { P.box('planter', -W / 2, W / 2, 0, .5, 0, .55); P.box('soil', -W / 2 + .04, W / 2 - .04, .04, .46, .5, .54); for (let u = -W / 2 + .3; u < W / 2 - .2; u += .45) P.sph('leaf', u, .25, .8, .28, 1.1) },
    parasol(P) { P.cyl('black', 0, 0, 0, .06, .25); P.cyl('teak', 0, 0, 0, 2.4, .025); acc_cone(P) },
    jacuzzi(P) { P.rbox('teak', -1.1, 1.1, -1.1, 1.1, 0, .75, .04); P.rbox('ceramicD', -.98, .98, -.98, .98, .55, .76, .08); P.box('water', -.95, .95, -.95, .95, .6, .7) },
  };
  function acc_cone(P) { const g = new THREE.ConeGeometry(1.4, .45, 8, 1, true); P.geo('cushO', g, 0, 0, 2.3) }

  // static layout -> Acc
  function bathWalls(acc, x0, z0, x1, z1, h = 2.1) { const t = .012; acc.box('bathW', x0, 0, z0, x0 + t, h, z1); acc.box('bathW', x1 - t, 0, z0, x1, h, z1); acc.box('bathW', x0, 0, z0, x1, h, z0 + t); acc.box('bathW', x0, 0, z1 - t, x1, h, z1) }
  function placeItem(a, it, wt) {
    const fn = it[0], x = it[1], z = it[2];
    const cen = LAY.CENTRED.has(fn), o = (cen ? it[3] : it[4]) || {};
    const P = cen ? FR(a, x, z, 0) : (fn === 'bathW' ? null : FR(a, x, z, FA[it[3]] || 0));
    switch (fn) {
      case 'bed': F.bed(P, o.W || 1.6, o.L || 2, o.col || 'fab3', o.ns === undefined ? .42 : o.ns, o.gap === undefined ? .05 : o.gap); break;
      case 'single': F.single(P, o.W || .9, o.L || 2, o.col || 'kid1'); break;
      case 'ward': F.ward(P, o.W || 1.6, 2.45, o.D || .6); break;
      case 'dresser': F.dresser(P, o.W || 1); break;
      case 'tv': F.tv(P, o.W || 1.8); break;
      case 'kit': F.kit(P, o.a, o.b, o); break;
      case 'island': F.island(P, o.W || 2, o.stools || 0); break;
      case 'fridge': F.fridge(P); break;
      case 'toilet': F.toilet(P); break;
      case 'vanity': F.vanity(P, o.W || .6, o.D || .47); break;
      case 'tub': F.tub(P, o.W || 1.7, o.D || .75); break;
      case 'shower': F.shower(P, o.W || .9, o.D || .9); break;
      case 'washer': F.washer(P, o.stack); break;
      case 'desk': F.desk(P, o.W || 1.2); break;
      case 'shelf': F.shelf(P, o.W || 1, o.H || 1.8); break;
      case 'outdoor': F.outdoor(P, o.n || 4, o.side); break;
      case 'lounger': F.lounger(P); break;
      case 'mail': F.mail(P, o.W || 1.8); break;
      case 'sofaS': F.sofa(P, o.W || 2.4, o.col || 'fab'); break;
      case 'coffeeS': F.coffee(P, o.W || 1.1, o.D || .6); break;
      case 'loungeSet': F.loungeSet(P, o.W || 2.6); break;
      case 'planter': F.planter(P, o.W || 2); break;
      case 'art': F.art(P, o.W || 1, o.H || .7, o.y || 1.3, o.k || 'art1'); break;
      case 'bathW': bathWalls(a, it[1], it[2], it[3], it[4]); break;
      case 'plant': F.plant(P, 0, 0, o.h || 1.2, o.big !== false); break;
      case 'lampF': F.lampF(P, 0, 0); break;
      case 'rugC': { const W = o.W || 1.2, D = o.D || .9; a.box(o.k || 'rug', x - W / 2, .004, z - D / 2, x + W / 2, .014, z + D / 2); break }
      case 'bistro': F.bistro(P); break;
      case 'parasol': F.parasol(P); break;
      case 'jacuzzi': F.jacuzzi(P); break;
      case 'dineS': buildDine(a, { s: o.s || 'rect', m: o.m || 'wood', n: o.n || 6, W: o.W, D: o.D }, wt, x, z, o.r || 0, false); break;
    }
  }
  function buildItems(acc, items, wt) { for (const it of items) placeItem(acc, it, wt) }

  // ------------------------------------------------ editable pieces (built around their own origin)
  const TOP = { wood: 'tWood', marble: 'tMarble', stone: 'tStone', glass: 'tGlass' };
  function tableTop(P, s, m, W, D, H, T) {
    const k = TOP[m] || 'tWood';
    if (s === 'round' || s === 'oval') { const g = new THREE.CylinderGeometry(.5, .5, T, 56); g.scale(W, 1, D); P.geo(k, g, 0, 0, H - T / 2) }
    else P.rbox(k, -W / 2, W / 2, -D / 2, D / 2, H - T, H, Math.min(.012, T / 2.5));
  }
  function tableBase(P, s, m, W, D, H, T, coffee) {
    const y1 = H - T, round = s === 'round' || s === 'oval';
    if (round) {
      if (m === 'wood') { const n = s === 'oval' ? 2 : 1; for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i - .5) * W * .45; P.cyl('tWood', u, 0, 0, y1, coffee ? .16 : .1, coffee ? .2 : .07, 20); P.cyl('tWood', u, 0, 0, .03, coffee ? .2 : .3, coffee ? .2 : .3, 24) } }
      else if (m === 'glass') { for (let i = 0; i < 3; i++) { const t = i / 3 * 2 * PI; P.box('brass', Math.sin(t) * W * .28 - .012, Math.sin(t) * W * .28 + .012, Math.cos(t) * D * .28 - .012, Math.cos(t) * D * .28 + .012, 0, y1) } P.cyl('brass', 0, 0, y1 - .03, .03, Math.min(W, D) * .3, Math.min(W, D) * .3, 32) }
      else { const k = TOP[m]; const n = s === 'oval' ? 2 : 1; for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i - .5) * W * .42; P.cyl(k, u, 0, 0, y1, coffee ? .22 : .16, coffee ? .22 : .12, 28) } }
      return;
    }
    if (m === 'wood') { const a = .06; for (const u of [-W / 2 + .05, W / 2 - .05 - a]) for (const v of [-D / 2 + .05, D / 2 - .05 - a]) P.box('tWood', u, u + a, v, v + a, 0, y1); if (!coffee) for (const v of [-D / 2 + .06, D / 2 - .08]) P.box('tWood', -W / 2 + .1, W / 2 - .1, v, v + .02, y1 - .08, y1) }
    else if (m === 'glass') { for (const u of [-W / 2 + .06, W / 2 - .09]) { P.box('black', u, u + .03, -D / 2 + .06, -D / 2 + .09, 0, y1); P.box('black', u, u + .03, D / 2 - .09, D / 2 - .06, 0, y1); P.box('black', u, u + .03, -D / 2 + .06, D / 2 - .06, 0, .03); P.box('black', u, u + .03, -D / 2 + .06, D / 2 - .06, y1 - .03, y1) } }
    else { const k = TOP[m]; const t = coffee ? .1 : .08; if (W > 1.2 || coffee) { for (const u of [-W / 2 + .12, W / 2 - .12 - t]) P.box(k, u, u + t, -D / 2 + .08, D / 2 - .08, 0, y1) } else P.box(k, -.12, .12, -.12, .12, 0, y1) }
  }
  function buildDine(acc, st, wt, ox = 0, oz = 0, or = 0, pendant = true) {
    const n = st.n || 4, [W, D] = st.W ? [st.W, st.D] : LAY.dineSize(st.s, n);
    const P = FR(acc, ox, oz, or), H = .75, T = st.m === 'glass' ? .014 : st.m === 'wood' ? .045 : .03;
    tableTop(P, st.s, st.m, W, D, H, T); tableBase(P, st.s, st.m, W, D, H, T, false);
    const leg = st.m === 'wood' ? 'tWood' : st.m === 'glass' ? 'brass' : 'black';
    for (const [x, z, r] of LAY.chairSpots(st.s, n, W, D)) { const bx = x - Math.sin(r) * .25, bz = z - Math.cos(r) * .25; const [wx, wz] = P.map(bx, bz); F.chairD(FR(acc, wx, wz, or + r), leg) }
    if (pendant && wt) { const [cx, cz] = P.map(0, 0); if (st.s === 'rect' || st.s === 'oval') { const g = FR(acc, cx, cz, or); g.cyl('black', -W * .3, 0, 1.75, wt - 1.75, .004); g.cyl('black', W * .3, 0, 1.75, wt - 1.75, .004); g.box('black', -W * .33, W * .33, -.03, .03, 1.7, 1.75); g.box('shade', -W * .33 + .02, W * .33 - .02, -.024, .024, 1.694, 1.7) } else F.pendant(acc, cx, cz, wt, 'dome') }
    return acc;
  }
  function buildCoffee(acc, st) {
    const [W, D] = LAY.coffeeSize(st.s), P = FR(acc, 0, 0, 0), H = .4, T = st.m === 'glass' ? .012 : .035;
    acc.box('rug', -1.25, .004, -.95, 1.25, .016, .95);
    tableTop(P, st.s, st.m, W, D, H, T); tableBase(P, st.s, st.m, W, D, H, T, true);
    P.sph('ceramicD', W * .18, 0, H + .07, .07, 1.2); P.box('art1', -W * .3, -W * .3 + .22, -.1, .08, H, H + .03); P.box('fab2', -W * .3 + .01, -W * .3 + .2, -.09, .07, H + .03, H + .05);
    return acc;
  }
  // sofa: front faces +v, viewer-right = +u; flip mirrors the side (building 1 is drawn mirrored)
  function buildSofa(acc, st, flip) {
    const T = LAY.SOFA_T[st.t] || LAY.SOFA_T.s3, P = FR(acc, 0, 0, 0);
    const W = T.W, D = T.D, sd = (T.side || 0) * (flip ? -1 : 1), ex = T.ch || T.ret || 0;
    const arm = .16, back = .22, y0 = .12, ys = .42, L0 = -W / 2, L1 = W / 2, vb = -D / 2, vf = D / 2;
    const k = 'sofa', kp = 'sofaP';
    const armAt = (u0, u1, v0, v1) => P.rbox(k, u0, u1, v0, v1, y0, .64, .05);
    const cushions = (u0, u1, v0, v1, n, alongV) => { for (let i = 0; i < n; i++) { if (alongV) { const a = v0 + (v1 - v0) * i / n, b = v0 + (v1 - v0) * (i + 1) / n; P.rbox(k, u0, u1, a + .005, b - .005, ys, ys + .14, .05) } else { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n; P.rbox(k, a + .005, b - .005, v0, v1, ys, ys + .14, .05) } } };
    const backC = (u0, u1, n) => { for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n; P.rbox(k, a + .01, b - .01, vb + back - .02, vb + back + .15, ys + .12, .86, .06) } };
    // main body
    P.rbox(k, L0, L1, vb, vf, y0, ys, .03); P.rbox(k, L0, L1, vb, vb + back, ys, .84, .05);
    let s0 = L0 + arm, s1 = L1 - arm;
    if (T.ret) {
      if (sd > 0) { armAt(L0, L0 + arm, vb, vf); s1 = L1 - back } else { armAt(L1 - arm, L1, vb, vf); s0 = L0 + back }
      const r0 = sd > 0 ? L1 - .95 : L0, r1 = sd > 0 ? L1 : L0 + .95, v1 = vb + ex;
      P.rbox(k, r0, r1, vf - .03, v1, y0, ys, .03);
      const b0 = sd > 0 ? L1 - back : L0, b1 = sd > 0 ? L1 : L0 + back; P.rbox(k, b0, b1, vb, v1, ys, .84, .05);
      armAt(r0, r1, v1 - arm, v1);
      const c0 = sd > 0 ? r0 : r0 + back, c1 = sd > 0 ? r1 - back : r1;
      cushions(c0, c1, vf, v1 - arm, Math.max(1, Math.round((v1 - arm - vf) / .7)), true);
      const bc0 = sd > 0 ? L1 - back - .17 : L0 + back, bc1 = sd > 0 ? L1 - back : L0 + back + .17;
      const nr = Math.max(1, Math.round((v1 - arm - vb - back) / .75)); for (let i = 0; i < nr; i++) { const a = vb + back + (v1 - arm - vb - back) * i / nr, b = vb + back + (v1 - arm - vb - back) * (i + 1) / nr; P.rbox(k, bc0, bc1, a + .01, b - .01, ys + .12, .86, .06) }
    } else if (T.ch) {
      if (sd > 0) { armAt(L0, L0 + arm, vb, vf); s1 = L1 - .95 } else { armAt(L1 - arm, L1, vb, vf); s0 = L0 + .95 }
      const r0 = sd > 0 ? L1 - .95 : L0, r1 = sd > 0 ? L1 : L0 + .95, v1 = vb + ex;
      P.rbox(k, r0, r1, vf - .03, v1, y0, ys, .03);
      const o0 = sd > 0 ? L1 - arm : L0, o1 = sd > 0 ? L1 : L0 + arm; P.rbox(k, o0, o1, vb, v1, y0, .62, .05);
      const c0 = sd > 0 ? r0 : r0 + arm, c1 = sd > 0 ? r1 - arm : r1; P.rbox(k, c0 + .005, c1 - .005, vb + back, v1 - .02, ys, ys + .14, .05);
      backC(c0, c1, 1);
    } else { armAt(L0, L0 + arm, vb, vf); armAt(L1 - arm, L1, vb, vf) }
    const nm = Math.max(1, Math.round((s1 - s0) / .68));
    cushions(s0, s1, vb + back, vf - .02, nm, false); backC(s0, s1, nm);
    // accent pillows at the ends of the main seat
    for (const u of [s0 + .12, s1 - .12]) { const a = u - .2, b = u + .2; P.rbox(kp, a, b, vb + back + .1, vb + back + .24, ys + .14, ys + .52, .07) }
    // legs
    for (const u of [L0 + .06, L1 - .1]) for (const v of [vb + .06, vf - .1]) P.box('black', u, u + .04, v, v + .04, 0, y0);
    // floor lamp at the free end
    const lu = (T.ret || T.ch) ? (sd > 0 ? L0 - .28 : L1 + .28) : L0 - .28; F.lampF(P, lu, vb + .25);
    return acc;
  }
  function sofaMats(col) {
    const c = new THREE.Color(col), hsl = {}; c.getHSL(hsl);
    const acc = new THREE.Color().setHSL((hsl.h + .08) % 1, Math.min(1, hsl.s * .8 + .1), hsl.l > .55 ? hsl.l - .3 : hsl.l + .22);
    return { sofa: std({ map: tex.fabT, color: c, roughness: .96 }), sofaP: std({ map: tex.fabT, color: acc, roughness: .95 }) };
  }
  return { FA, FR, F, MATS, buildItems, buildDine, buildCoffee, buildSofa, sofaMats, bathWalls };
}
