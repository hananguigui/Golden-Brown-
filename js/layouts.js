// Furniture layouts per apartment type, in floor-local metres (building 2 orientation; building 1 is the mirror).
// Item: [fn, x, z, face, opts]  — (x,z) = centre of the item's back edge against the wall, face = direction it faces
// ('s' = +z, 'n' = -z, 'e' = +x, 'w' = -x). Editable pieces (sofa, dining table, coffee table) live in EDIT_DEF.
// Pure data + small geometry helpers: no three.js here, so the layout validator can run it in Node.

export const LAYOUTS = {
  B: [
    // L-kitchen: long run on the west wall, hob on the window wall, tall fridge unit at the end
    ['kit', -7.7, -8.9, 'e', { a: -10.89, b: -7.06, sink: -8.73 }],
    ['kit', -6.09, -10.89, 's', { a: -7.08, b: -5.1, cook: -5.75, skipUp: [[-7.3, -6.0]] }],
    ['fridge', -7.7, -6.39, 'e'],
    ['tv', -1.3, -8.6, 'w', { W: 1.8 }],
    ['plant', -1.75, -10.45, { h: 1.5 }],
    ['art', -4.3, -3.9, 'n', { W: 1.2, H: .7 }],
    // master
    ['bed', -12.75, -12.35, 'e', { W: 1.6, L: 2.0, ns: .4, gap: .03 }],
    ['ward', -11.85, -10.34, 'n', { W: 1.8, D: .55 }],
    ['plant', -9.86, -13.25, { h: 1.0, big: false }],
    // bedroom 2 (child)
    ['single', -12.75, -9.72, 'e', { col: 'kid1' }],
    ['desk', -12.75, -8.65, 'e', { W: 1.2 }],
    ['ward', -10.5, -7.36, 'n', { W: 1.6, D: .55 }],
    ['shelf', -9.52, -9.66, 'w', { W: .9, H: 1.8 }],
    ['rugC', -11.0, -8.75, { W: 1.3, D: 1.0, k: 'rugK' }],
    // mamad (child)
    ['single', -7.03, -1.39, 'n', { col: 'kid2' }],
    ['desk', -9.45, -2.1, 'e', { W: 1.2 }],
    ['ward', -8.85, -4.65, 's', { W: 1.2, D: .55 }],
    ['rugC', -7.9, -3.0, { W: 1.1, D: .8, k: 'rugK' }],
    // en-suite
    ['bathW', -9.42, -13.58, -7.87, -11.39],
    ['shower', -8.645, -13.58, 's', { W: 1.5, D: .84 }],
    ['toilet', -7.87, -12.1, 'w'],
    ['vanity', -9.1, -11.39, 'n', { W: .6, D: .45 }],
    // bathroom: bath tub along the top wall, wc + basin on the bottom wall (the door opens out, as in the plan)
    ['bathW', -10.84, -7.26, -8.94, -4.89],
    ['tub', -9.89, -7.26, 's', { W: 1.8, D: .68 }],
    ['toilet', -10.45, -4.89, 'n'],
    ['vanity', -9.8, -4.89, 'n', { W: .55, D: .45 }],
    // laundry
    ['washer', -12.4, -7.26, 's', { stack: true }],
    // sun balcony
    ['outdoor', -3.3, -14.35, 's', { n: 4 }],
    ['lounger', -1.75, -14.35, 's'],
    ['plant', -5.1, -11.35, { h: 1.0, big: false }],
  ],
  A: [
    // L-kitchen: sink under the window, hob on the side wall
    ['kit', -1.1, -9.2, 'e', { a: -11.49, b: -6.95, cook: -9.3 }],
    ['kit', 0.41, -11.49, 's', { a: -0.48, b: 1.3, sink: 0.0, skipUp: [[-0.62, 0.62]] }],
    ['fridge', -1.1, -6.26, 'e'],
    ['tv', 5.85, -11.49, 's', { W: 1.6 }],
    ['art', 2.1, -5.82, 'n', { W: 1.4, H: .8 }],
    // bedroom 2 (child)
    ['single', 7.37, -13.23, 's', { col: 'kid1' }],
    ['desk', 8.7, -13.23, 's', { W: 1.2 }],
    ['ward', 9.89, -10.85, 'w', { W: 1.8, D: .55 }],
    ['rugC', 8.4, -11.0, { W: 1.2, D: .9, k: 'rugK' }],
    // master: bed facing the balcony doors, wardrobe on the inner wall
    ['bed', 12.0, -9.92, 'n', { W: 1.6, L: 2.0, ns: .4, gap: .03 }],
    ['ward', 9.97, -12.33, 'e', { W: 1.8, D: .58 }],
    // bedroom 3 (child)
    ['single', 13.27, -3.33, 'w', { col: 'kid2' }],
    ['desk', 13.27, -4.65, 'w', { W: 1.2 }],
    ['ward', 9.21, -3.75, 'e', { W: 1.6, D: .55 }],
    ['shelf', 10.8, -5.69, 's', { W: 1.0, H: 1.8 }],
    ['rugC', 11.2, -4.3, { W: 1.2, D: .9, k: 'rugK' }],
    // mamad (child / study)
    ['single', 6.28, -1.39, 'n', { col: 'kid3' }],
    ['desk', 8.8, -2.16, 'w', { W: 1.2 }],
    ['ward', 6.48, -4.62, 's', { W: 1.3, D: .55 }],
    // guest wc
    ['bathW', 5.76, -6.79, 7.05, -4.87],
    ['toilet', 6.1, -4.87, 'n'],
    ['vanity', 6.4, -6.79, 's', { W: .45, D: .42 }],
    // en-suite
    ['bathW', 11.09, -9.8, 13.27, -8.0],
    ['shower', 13.27, -8.9, 'w', { W: 1.0, D: .9 }],
    ['toilet', 12.0, -8.0, 'n'],
    ['vanity', 11.95, -9.8, 's', { W: .6, D: .43 }],
    // bathroom
    ['bathW', 8.12, -8.18, 10.07, -5.77],
    ['tub', 9.04, -5.77, 'n', { W: 1.7, D: .74 }],
    ['toilet', 10.07, -7.0, 'w'],
    ['vanity', 8.12, -7.3, 'e', { W: .6, D: .45 }],
    // laundry
    ['washer', 10.75, -5.86, 'n', { stack: true }],
    // sun balcony + master balcony
    ['outdoor', 2.15, -14.45, 's', { n: 4 }],
    ['lounger', 4.6, -14.45, 's'],
    ['plant', -0.6, -14.1, { h: 1.1, big: false }],
    ['plant', 5.3, -14.1, { h: .9, big: false }],
    ['bistro', 12.55, -13.98],
    ['plant', 10.3, -14.25, { h: .9, big: false }],
  ],
  C: [
    ['kit', -9.65, 0.47, 'e', { a: -0.96, b: 1.9, sink: -0.02, skipUp: [[-0.62, 0.58]] }],
    ['kit', -8.2, -0.96, 's', { a: -9.03, b: -7.36, cook: -8.1 }],
    ['fridge', -6.97, -0.96, 's'],
    ['tv', -8.1, 6.0, 'n', { W: 1.8 }],
    ['plant', -6.42, 5.6, { h: 1.3 }],
    // master: headboard on the inner wall, wardrobe opposite
    ['bed', -14.3, 6.08, 's', { W: 1.6, L: 2.0, ns: .4, gap: .04 }],
    ['ward', -14.66, 9.91, 'n', { W: 1.8, D: .58 }],
    // en-suite
    ['bathW', -12.52, 6.08, -10.74, 8.31],
    ['shower', -11.19, 6.08, 's', { W: .9, D: .9 }],
    ['vanity', -12.52, 7.55, 'e', { W: .6, D: .45 }],
    ['toilet', -11.2, 8.31, 'n'],
    // bathroom
    ['bathW', -9.57, 6.13, -7.8, 9.41],
    ['tub', -8.69, 6.13, 's', { W: 1.7, D: .74 }],
    ['vanity', -9.57, 7.45, 'e', { W: .6, D: .45 }],
    ['toilet', -8.3, 9.41, 'n'],
    // laundry
    ['washer', -7.24, 6.13, 's', { stack: true }],
    // mamad (child)
    ['single', -14.8, 13.01, 'e', { col: 'kid2' }],
    ['desk', -14.8, 11.4, 'e', { W: 1.2 }],
    ['ward', -11.5, 12.1, 'w', { W: 1.6, D: .55 }],
    // bedroom 2 (child)
    ['single', -10.72, 13.46, 'n', { col: 'kid1' }],
    ['desk', -9.3, 13.46, 'n', { W: 1.2 }],
    ['ward', -8.2, 10.6, 'w', { W: 1.8, D: .55 }],
    ['rugC', -9.4, 11.0, { W: 1.2, D: .9, k: 'rugK' }],
    // balcony
    ['outdoor', -15.74, 3.8, 'e', { n: 4 }],
    ['lounger', -13.3, 5.75, 'n'],
    ['plant', -15.4, 2.2, { h: 1.0, big: false }],
  ],
  D: [
    ['kit', -5.84, 5.59, 'e', { a: 4.18, b: 7.0, sink: 5.2, cook: 6.3 }],
    ['fridge', -4.85, 4.18, 's'],
    ['kit', -3.95, 4.18, 's', { a: -4.45, b: -3.45 }],
    ['tv', -4.14, 9.8, 'e', { W: 1.2 }],
    ['plant', -3.85, 10.8, { h: 1.3 }],
    // master: headboard on the side wall, wardrobe opposite
    ['bed', 5.25, 5.42, 'w', { W: 1.6, L: 2.0, ns: .4, gap: .04 }],
    ['ward', 1.7, 5.08, 'e', { W: 1.8, D: .58 }],
    // bathroom by the entrance
    ['bathW', -0.16, 4.18, 1.52, 6.25],
    ['shower', 1.07, 4.18, 's', { W: .9, D: .85 }],
    ['toilet', 1.52, 5.75, 'w'],
    ['vanity', -0.16, 5.95, 'e', { W: .5, D: .45 }],
    // bathroom
    ['bathW', 0.98, 7.1, 2.96, 9.41],
    ['tub', 1.97, 9.41, 'n', { W: 1.7, D: .72 }],
    ['toilet', 2.96, 7.74, 'w'],
    ['vanity', 1.52, 7.1, 's', { W: .6, D: .45 }],
    // laundry
    ['washer', -5.08, 7.77, 's', { stack: true }],
    // mamad (child)
    ['single', 2.51, 13.04, 'n', { col: 'kid1' }],
    ['desk', 0.9, 13.04, 'n', { W: 1.2 }],
    ['ward', 1.8, 9.78, 's', { W: 1.6, D: .55 }],
    // balcony
    ['outdoor', -2.1, 13.89, 'n', { n: 2, side: true }],
    ['plant', -3.7, 13.6, { h: 1.0, big: false }],
    ['plant', -0.55, 13.6, { h: .9, big: false }],
  ],
  // ground-floor entrance lobby and residents' club (common areas)
  G: [
    ['sofaS', -1.15, -8.4, 'w', { W: 2.4, col: 'fab4' }],
    ['rugC', -2.6, -8.4, { W: 2.0, D: 2.6, k: 'rug2' }],
    ['coffeeS', -2.45, -8.4, 'w', { W: 1.1, D: .6 }],
    ['mail', -7.7, -6.4, 'e', { W: 1.8 }],
    ['plant', -7.3, -10.45, { h: 1.8 }],
    ['plant', -1.6, -10.45, { h: 1.8 }],
    ['art', -1.15, -8.4, 'w', { W: 1.6, H: 1.0, y: 1.35, k: 'art2' }],
    // residents' club
    ['dineS', -10.3, -11.7, { W: 2.4, D: 1.0, n: 8 }],
    ['sofaS', -12.75, -7.6, 'e', { W: 2.4, col: 'fab3' }],
    ['coffeeS', -11.4, -7.6, 'e', { W: 1.1, D: .6 }],
    ['rugC', -11.2, -7.6, { W: 2.0, D: 2.8, k: 'rug2' }],
    ['tv', -7.87, -6.4, 'w', { W: 1.8 }],
    ['kit', -9.45, -4.87, 'n', { a: -10.6, b: -8.3, sink: -9.45 }],
    ['plant', -12.4, -13.2, { h: 1.6 }],
    ['plant', -8.25, -13.2, { h: 1.6 }],
  ],
  // floor-12 version of A (penthouse "P"): its west wall opens to the roof terrace, so the kitchen sits on the window wall with an island
  P: [
    ['kit', 0.15, -11.49, 's', { a: -1.1, b: 1.4, sink: 0.0, cook: 1.0, skipUp: [[-0.62, 0.62]] }],
    ['island', 0.8, -9.25, 'n', { W: 2.0 }],
    ['fridge', -1.1, -6.26, 'e'],
    ['tv', 5.85, -11.49, 's', { W: 1.6 }],
    ['art', 2.1, -5.82, 'n', { W: 1.4, H: .8 }],
  ],
  // penthouse (floor 13): A and B joined
  PH: [
    // B part: kitchen with island and a family corner
    ['kit', -7.7, -8.9, 'e', { a: -10.89, b: -7.06, sink: -8.73 }],
    ['kit', -6.09, -10.89, 's', { a: -7.08, b: -5.1, cook: -5.75, skipUp: [[-7.3, -6.0]] }],
    ['fridge', -7.7, -6.39, 'e'],
    ['island', -5.0, -8.4, 'w', { W: 2.0, stools: 3 }],
    ['dineS', -4.4, -4.92, { s: 'round', W: 1.1, D: 1.1, n: 4 }],
    ['plant', -1.75, -10.45, { h: 1.5 }],
    ['art', -4.3, -3.9, 'n', { W: 1.2, H: .7 }],
    // A part: grand salon (no kitchen)
    ['tv', 5.85, -11.49, 's', { W: 1.8 }],
    ['shelf', -1.1, -11.0, 'e', { W: 0.8, H: 2.0 }],
    ['art', 2.1, -5.82, 'n', { W: 1.6, H: .9 }],
  ],
};
// bedroom wings that repeat in the penthouse / floor-12 versions
LAYOUTS.P.push(...LAYOUTS.A.filter(it => !inLiving(it, 'A')));
LAYOUTS.PH.push(...LAYOUTS.A.filter(it => !inLiving(it, 'A')), ...LAYOUTS.B.filter(it => !inLiving(it, 'B')));

// items that belong to the living/kitchen space of a type (replaced in P / PH)
function inLiving(it, t) {
  const x = it[1], z = it[2];
  if (t === 'A') return x < 6.75 && z > -11.6 && z < -5.7 && !(x > 5.7 && z > -6.9);
  if (t === 'B') return x > -7.75 && x < -1.2 && z > -11.0 && z < -3.85;
  return false;
}

// roof terraces (floors 12 and 13)
export const TERRACE = {
  P12: [
    ['loungeSet', -6.6, -9.6, 'e', { W: 2.6 }],
    ['dineS', -9.6, -12.4, { W: 1.8, D: .9, n: 6 }],
    ['parasol', -9.6, -12.4],
    ['lounger', -4.4, -14.2, 's'], ['lounger', -3.5, -14.2, 's'],
    ['planter', -12.3, -8.0, 'e', { W: 2.2 }], ['planter', -6.0, -2.0, 'n', { W: 1.6 }],
  ],
  P13: [
    ['loungeSet', -9.6, 4.6, 'e', { W: 3.0 }],
    ['dineS', -12.3, 10.5, { W: 1.8, D: .9, n: 6 }],
    ['parasol', -12.3, 10.5],
    ['jacuzzi', -1.6, 11.2],
    ['lounger', 1.6, 12.6, 'n'], ['lounger', 2.5, 12.6, 'n'], ['lounger', 3.4, 12.6, 'n'],
    ['planter', -5.4, 13.3, 'n', { W: 2.0 }], ['planter', -15.2, 6.5, 'e', { W: 2.0 }],
    ['loungeSet', 9.6, 4.6, 'w', { W: 3.0 }],
    ['dineS', 12.3, 10.5, { W: 1.8, D: .9, n: 6 }],
    ['planter', 15.2, 6.5, 'w', { W: 2.0 }],
  ],
};

// default editable furniture per layout type: centre (x,z), r = angle the front faces (0 = +z, PI/2 = +x)
const PI = Math.PI;
export const EDIT_DEF = {
  A: { sofa: { t: 's3', c: '#8e8a84', x: 4.9, z: -8.88, r: PI }, dine: { s: 'rect', m: 'wood', n: 6, x: 2.1, z: -8.6, r: 0 }, coffee: { s: 'rect', m: 'wood', x: 4.9, z: -10.2, r: 0 } },
  B: { sofa: { t: 's3', c: '#8e8a84', x: -4.08, z: -8.6, r: PI / 2 }, dine: { s: 'rect', m: 'wood', n: 4, x: -4.3, z: -4.92, r: 0 }, coffee: { s: 'rect', m: 'wood', x: -2.95, z: -8.6, r: PI / 2 } },
  C: { sofa: { t: 's3', c: '#8e8a84', x: -8.15, z: 3.375, r: 0 }, dine: { s: 'round', m: 'wood', n: 4, x: -10.75, z: 3.4, r: 0 }, coffee: { s: 'rect', m: 'wood', x: -8.1, z: 4.55, r: 0 } },
  D: { sofa: { t: 's3', c: '#8e8a84', x: -1.075, z: 9.8, r: -PI / 2 }, dine: { s: 'round', m: 'wood', n: 4, x: -2.0, z: 6.3, r: 0 }, coffee: { s: 'rect', m: 'wood', x: -2.55, z: 9.8, r: PI / 2 } },
  P: { sofa: { t: 's3', c: '#8e8a84', x: 4.9, z: -8.88, r: PI }, dine: { s: 'rect', m: 'wood', n: 6, x: 2.5, z: -7.6, r: 0 }, coffee: { s: 'rect', m: 'wood', x: 4.9, z: -10.2, r: 0 } },
  PH: { sofa: { t: 'crR', c: '#8e8a84', x: 4.55, z: -8.88, r: PI }, dine: { s: 'rect', m: 'marble', n: 8, x: 1.4, z: -8.6, r: 0 }, coffee: { s: 'round', m: 'marble', x: 5.0, z: -10.2, r: 0 } },
};
// E is C mirrored about the building's middle axis
export const MIR_AXIS = (2363 / 2 - 668) / 39.4 - 13;
EDIT_DEF.E = mirrorEdit(EDIT_DEF.C);
export function mirrorEdit(d) {
  const o = {};
  for (const k in d) {
    const it = { ...d[k] }; it.x = 2 * MIR_AXIS - it.x; it.r = -it.r;
    if (it.t === 'chR') it.t = 'chL'; else if (it.t === 'chL') it.t = 'chR';
    if (it.t === 'crR') it.t = 'crL'; else if (it.t === 'crL') it.t = 'crR';
    o[k] = it;
  }
  return o;
}

// which layout a (floor kind, slot) uses
export function layoutKey(kind, slot) {
  if (kind === 'P13') return slot === 'A' ? 'PH' : null;
  if (kind === 'P12') return slot === 'A' ? 'P' : slot === 'C' || slot === 'D' ? slot : null;
  if (kind === 'G') return slot === 'A' || slot === 'C' ? slot : slot === 'G' ? 'G' : null;
  return 'ABCDE'.includes(slot) ? slot : null;
}

// ------------------------------------------------ editable furniture catalogue (dimensions in metres)
// side: where the chaise / corner return sits, seen from the front of the sofa (+1 = the viewer's right)
export const SOFA_T = {
  crR: { name: 'פינתית ימין', W: 2.8, D: .95, ret: 2.1, side: 1 },
  chR: { name: 'שזלונג ימין', W: 2.6, D: .95, ch: 1.6, side: 1 },
  chL: { name: 'שזלונג שמאל', W: 2.6, D: .95, ch: 1.6, side: -1 },
  s3: { name: 'תלת מושבית', W: 2.2, D: .95 },
  s4: { name: 'ארבעה מושבים', W: 2.8, D: .95 },
};
export const SOFA_MENU = ['crR', 'chR', 'chL', 's3', 's4'];
export const SOFA_COLS = [['#8e8a84', 'אפור'], ['#d8cfc0', 'שמנת'], ['#3c3f44', 'פחם'], ['#2f4a6b', 'כחול'], ['#56664a', 'זית'], ['#b98c3e', 'חרדל'], ['#a2563e', 'טרקוטה'], ['#c9a6a0', 'ורוד עתיק'], ['#6e5a49', 'אגוז'], ['#e9e6df', 'לבן']];
export const TABLE_S = { round: 'עגול', oval: 'אליפטי', square: 'ריבועי', rect: 'מלבני' };
export const TABLE_M = { wood: 'עץ', marble: 'שיש', stone: 'אבן', glass: 'זכוכית' };
export const TABLE_N = { round: [4, 6], oval: [4, 6, 8], square: [4, 8], rect: [4, 6, 8] };
// dining table size [W along x, D along z] by shape and seats
export function dineSize(s, n) {
  if (s === 'round') return n >= 6 ? [1.3, 1.3] : [1.1, 1.1];
  if (s === 'oval') return n >= 8 ? [2.3, 1.1] : n >= 6 ? [1.9, 1.05] : [1.5, .95];
  if (s === 'square') return n >= 8 ? [1.4, 1.4] : [.95, .95];
  return n >= 8 ? [2.4, 1.0] : n >= 6 ? [1.8, .9] : [1.4, .85];
}
export function coffeeSize(s) { return s === 'round' ? [.9, .9] : s === 'oval' ? [1.2, .65] : s === 'square' ? [.85, .85] : [1.15, .6]; }
// chair positions around a dining table (table centre at the origin): [x, z, angle the chair faces]
export function chairSpots(s, n, W, D) {
  const out = [], off = .16;
  if (s === 'round') { const R = W / 2 + off; for (let i = 0; i < n; i++) { const t = i / n * 2 * PI; out.push([Math.sin(t) * R, Math.cos(t) * R, t + PI]); } return out; }
  if (s === 'square') {
    const per = n >= 8 ? 2 : 1;
    for (const [sx, sz, r] of [[0, 1, PI], [0, -1, 0], [1, 0, -PI / 2], [-1, 0, PI / 2]]) for (let i = 0; i < per; i++) { const t = per === 1 ? 0 : (i - .5) * W * .5; out.push([sx ? sx * (W / 2 + off) : t, sz ? sz * (D / 2 + off) : t, r]); }
    return out;
  }
  const ends = n >= 6 ? 2 : 0, side = (n - ends) / 2, sp = Math.min(.62, (W - .25) / side);
  for (const sz of [1, -1]) for (let i = 0; i < side; i++) out.push([(i - (side - 1) / 2) * sp, sz * (D / 2 + off - (s === 'oval' ? .02 : 0)), sz > 0 ? PI : 0]);
  if (ends) { out.push([W / 2 + off, 0, -PI / 2]); out.push([-W / 2 - off, 0, PI / 2]); }
  return out;
}

// ------------------------------------------------ footprints
// wall-anchored items: rectangles in the item's local u/v frame (u = across, v = depth away from the back wall)
export function footUV(fn, o = {}) {
  switch (fn) {
    case 'bed': { const W = o.W || 1.6, L = o.L || 2.0, ns = o.ns === undefined ? .45 : o.ns, g = o.gap === undefined ? .08 : o.gap; return [[-W / 2 - (ns ? g + ns : 0), W / 2 + (ns ? g + ns : 0), 0, ns ? .45 : .1], [-W / 2, W / 2, 0, L]]; }
    case 'single': { const W = o.W || .9, L = o.L || 2.0; return [[-W / 2, W / 2, 0, L]]; }
    case 'ward': return [[-(o.W || 1.6) / 2, (o.W || 1.6) / 2, 0, o.D || .6]];
    case 'dresser': return [[-(o.W || 1) / 2, (o.W || 1) / 2, 0, .45]];
    case 'tv': return [[-(o.W || 1.8) / 2, (o.W || 1.8) / 2, 0, .42]];
    case 'fridge': return [[-.37, .37, 0, .7]];
    case 'toilet': return [[-.2, .2, 0, .6]];
    case 'vanity': return [[-(o.W || .6) / 2, (o.W || .6) / 2, 0, o.D || .5]];
    case 'tub': return [[-(o.W || 1.7) / 2, (o.W || 1.7) / 2, 0, o.D || .75]];
    case 'shower': return [[-(o.W || .9) / 2, (o.W || .9) / 2, 0, o.D || .9]];
    case 'washer': return [[-.3, .3, 0, .6]];
    case 'desk': return [[-(o.W || 1.2) / 2, (o.W || 1.2) / 2, 0, .65], [-.3, .3, .65, 1.2]];
    case 'shelf': return [[-(o.W || 1) / 2, (o.W || 1) / 2, 0, .35]];
    case 'outdoor': { if (o.side) return [[-1.0, 1.0, .5, 1.3]]; return [[-.95, .95, 0, 1.85]]; }
    case 'lounger': return [[-.35, .35, 0, 1.9]];
    case 'island': return o.stools ? [[-(o.W || 2) / 2, (o.W || 2) / 2, -.45, .9]] : [[-(o.W || 2) / 2, (o.W || 2) / 2, 0, .9]];
    case 'mail': return [[-(o.W || 1.8) / 2, (o.W || 1.8) / 2, 0, .32]];
    case 'sofaS': return [[-(o.W || 2.4) / 2, (o.W || 2.4) / 2, 0, .95]];
    case 'coffeeS': return [[-(o.W || 1.1) / 2, (o.W || 1.1) / 2, 0, o.D || .6]];
    case 'loungeSet': return [[-(o.W || 2.6) / 2, (o.W || 2.6) / 2, 0, 2.2]];
    case 'planter': return [[-(o.W || 2) / 2, (o.W || 2) / 2, 0, .5]];
    default: return null; // art, wall linings
  }
}
// free-standing items placed by their centre: [fn, x, z, opts]
export const CENTRED = new Set(['plant', 'lampF', 'parasol', 'bistro', 'jacuzzi', 'rugC', 'dineS']);
// items that do not obstruct (flat on the floor or on a wall)
export const FLAT = new Set(['rug', 'rugC', 'art', 'bathW', 'parasol']);
// map local u/v to floor x/z for a face
export function mapUV(x, z, face, u, v) { return face === 's' ? [x + u, z + v] : face === 'n' ? [x - u, z - v] : face === 'e' ? [x + v, z - u] : [x - v, z + u]; }
// world-aligned rectangles [x0,x1,z0,z1] of a static item
export function itemRects(it) {
  const [fn, x, z, face, o = {}] = it;
  if (CENTRED.has(fn)) {
    const p = (face && typeof face === 'object') ? face : {};
    if (fn === 'plant') { const r = p.big === false ? .2 : .26; return [[x - r, x + r, z - r, z + r]]; }
    if (fn === 'lampF') return [[x - .2, x + .2, z - .2, z + .2]];
    if (fn === 'parasol') return [[x - .15, x + .15, z - .15, z + .15]];
    if (fn === 'bistro') return [[x - .45, x + .45, z - .45, z + .45]];
    if (fn === 'jacuzzi') return [[x - 1.1, x + 1.1, z - 1.1, z + 1.1]];
    if (fn === 'rugC') { const W = p.W || 1.2, D = p.D || .9; return [[x - W / 2, x + W / 2, z - D / 2, z + D / 2]]; }
    if (fn === 'dineS') return editRects('dine', { s: p.s || 'rect', n: p.n || 6, x, z, r: p.r || 0, W: p.W, D: p.D });
  }
  if (fn === 'kit') { const a = Math.min(o.a, o.b), b = Math.max(o.a, o.b); if (face === 'e') return [[x, x + .62, a, b]]; if (face === 'w') return [[x - .62, x, a, b]]; if (face === 's') return [[a, b, z, z + .62]]; return [[a, b, z - .62, z]]; }
  const f = footUV(fn, o); if (!f) return [];
  return f.map(([u0, u1, v0, v1]) => { const a = mapUV(x, z, face, u0, v0), b = mapUV(x, z, face, u1, v1); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; });
}

// rectangles of the editable pieces (floor frame), from their state
export function editRects(kind, st) {
  if (!st) return [];
  const R = [];
  const c = Math.cos(st.r || 0), s = Math.sin(st.r || 0);
  const rot = (lx, lz) => [st.x + lx * c + lz * s, st.z - lx * s + lz * c];
  const box = (u0, u1, v0, v1) => { const P = [rot(u0, v0), rot(u1, v0), rot(u1, v1), rot(u0, v1)]; R.push([Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))]); };
  if (kind === 'sofa') {
    const T = SOFA_T[st.t] || SOFA_T.s3, W = T.W, D = T.D, ex = T.ch || T.ret;
    if (ex) { const sd = T.side; box(-W / 2, W / 2, -D / 2, D / 2); box(sd > 0 ? W / 2 - .95 : -W / 2, sd > 0 ? W / 2 : -W / 2 + .95, D / 2, -D / 2 + ex); }
    else box(-W / 2, W / 2, -D / 2, D / 2);
  } else if (kind === 'dine') {
    const [W, D] = st.W ? [st.W, st.D] : dineSize(st.s, st.n || 4);
    box(-W / 2, W / 2, -D / 2, D / 2);
    for (const [x, z] of chairSpots(st.s, st.n || 4, W, D)) box(x - .23, x + .23, z - .23, z + .23);
  } else if (kind === 'coffee') { const [W, D] = coffeeSize(st.s); box(-W / 2, W / 2, -D / 2, D / 2); }
  return R;
}

// Door swing side: the leaf opens into the room the door serves.
const SWING = { liv: 0, hall: 0, lob: 0, club: 0, terr: 0, pat: 0, bal: 0, stair: 1, mst: 3, bed: 3, bath: 4, wc: 4, stor: 4, serv: 4, lau: 5, dry: 6, mam: -1 };
// doors drawn opening outwards in the sale plans (matched by position, any floor / slot)
export const DOOR_FLIP = [[-8.88, -5.32]];
export function swingScore(room, op) {
  if (!room) return -9;
  if (op.kind === 'entry') return room.slot === op.slot ? 10 : 0;
  const s = SWING[room.type]; return s === undefined ? 0 : s;
}

// the items of a layout (E = C mirrored about the building axis)
export function layoutItems(key) {
  if (key === 'E') return LAYOUTS.C.map(mirrorItem);
  return LAYOUTS[key] || [];
}
export function mirrorItem(it) {
  const m = x => 2 * MIR_AXIS - x, fl = { e: 'w', w: 'e', s: 's', n: 'n' };
  const [fn, x, z, face, o] = it;
  if (fn === 'bathW') return [fn, m(it[3]), it[2], m(it[1]), it[4]];
  if (typeof face !== 'string') return [fn, m(x), z, ...it.slice(3)];
  let oo = o;
  if (fn === 'kit' && (face === 's' || face === 'n')) {
    oo = { ...o, a: m(o.b), b: m(o.a) };
    if (o.sink !== undefined) oo.sink = m(o.sink);
    if (o.cook !== undefined) oo.cook = m(o.cook);
    if (o.skipUp) oo.skipUp = o.skipUp.map(([p, q]) => [m(q), m(p)]);
  }
  return [fn, m(x), z, fl[face], oo];
}

// Door geometry shared by the renderer and the validator: which side the leaf opens to, the hinge end,
// the swing zone and the clear zone inside an entrance.
const mm = (a, b) => [Math.min(a, b), Math.max(a, b)];
export function doorSwings(R, K) {
  const { NX, NZ, CELL, GX0, GZ0, PASS, DOOR, ENTRY, WALL } = K;
  const cell = (x, z) => { const i = Math.floor((x - GX0) / CELL), j = Math.floor((z - GZ0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  const out = [];
  for (const o of R.ops) {
    if (o.code !== DOOR && o.code !== ENTRY) continue;
    const al = o.axis === 'h';
    const at = (along, n) => al ? cell(o.x + along, o.z + n) : cell(o.x + n, o.z + along);
    const face = {}, room = {};
    for (const s of [-1, 1]) {
      let d = 0;
      for (; d < .6; d += CELL / 2) { const id = at(0, s * d); if (id < 0) break; const g = R.g[id]; if (g !== WALL && g < 10) break; }
      face[s] = d;
      const id = at(0, s * (d + .3)); const ri = id >= 0 ? R.room[id] : -1; room[s] = ri >= 0 ? R.rooms[ri] : null;
    }
    const sc = s => swingScore(room[s], o);
    let side = 1;
    if (sc(1) !== sc(-1)) side = sc(1) > sc(-1) ? 1 : -1;
    else { let best = -1; for (const s of [-1, 1]) { let c = 0; for (let k = 1; k <= 12; k++) { const id = at(0, s * k * .08); if (id >= 0 && PASS.has(R.g[id])) c++ } if (c > best) { best = c; side = s } } }
    if (DOOR_FLIP.some(([x, z]) => Math.abs(x - o.x) < .06 && Math.abs(z - o.z) < .06)) side = -side;
    // hinge at the end closer to a side wall, so the open leaf rests against it
    const fd = face[side] + .3; let hinge = -1, bestD = 1e9;
    for (const e of [-1, 1]) { let d = 0; for (; d < 1.6; d += CELL) { const id = at(e * (o.w / 2 + d), side * fd); if (id < 0 || !PASS.has(R.g[id])) break } if (d < bestD - 1e-6) { bestD = d; hinge = e } }
    const f0 = face[side], w = o.w;
    const span = al ? mm(o.x - w / 2, o.x + w / 2) : mm(o.z - w / 2, o.z + w / 2);
    const dep = mm(al ? o.z + side * f0 : o.x + side * f0, al ? o.z + side * (f0 + w - .03) : o.x + side * (f0 + w - .03));
    const zone = al ? [...span, ...dep] : [...dep, ...span];
    const dep2 = mm(al ? o.z + side * f0 : o.x + side * f0, al ? o.z + side * (f0 + 1.0) : o.x + side * (f0 + 1.0));
    const sp2 = al ? mm(o.x - w / 2 - .1, o.x + w / 2 + .1) : mm(o.z - w / 2 - .1, o.z + w / 2 + .1);
    const clear = al ? [...sp2, ...dep2] : [...dep2, ...sp2];
    const inside = al ? [o.x, o.z + side * (f0 + .5)] : [o.x + side * (f0 + .5), o.z];
    out.push({ o, al, side, hinge, face: f0, back: face[-side], zone, clear, inside, rooms: [room[-1], room[1]] });
  }
  return out;
}
