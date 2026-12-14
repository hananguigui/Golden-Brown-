// HUD: map labels (roads, settlements, land use, plots) drawn on a 2D overlay, compass, GTA-style radar, location line.
import * as THREE from 'three';
import { SITE_AZ } from './world.js';

const CAT_COL = { agri: '#e3e07a', orch: '#b7e07a', vine: '#d8b0e8', green: '#cfe9ff', nat: '#7fe0a3', cem: '#c9d3c9', park: '#8fe39b', cons: '#ffb27a', sport: '#9fe0d0' };
const LU_ST = { cons: 'מיועד לבינוי / בבנייה', park: 'לא צפוי להיבנות', cem: 'לא צפוי להיבנות', nat: 'לא צפוי להיבנות', sport: 'שטח ספורט פתוח', agri: 'שימוש נוכחי', orch: 'שימוש נוכחי', vine: 'שימוש נוכחי' };
const USE_TXT = { res_hi: 'מגורים – בנייה רוויה', res_mid: 'מגורים', res_low: 'מגורים – בנייה נמוכה', public: 'מבנים ומוסדות ציבור', open: 'שצ"פ – שטח ציבורי פתוח', path: 'שטח ציבורי פתוח / מעבר' };
const USE_COL = { res_hi: '#f08a24', res_mid: '#f5b041', res_low: '#f7dc6f', public: '#b07045', open: '#3fa34d', path: '#7cc47f' };

// true azimuth (radians, clockwise from north) of a scene direction
export function trueAz(dx, dz) { return SITE_AZ + Math.atan2(-dz, -dx); }
// scene direction (dx,dz) for a true azimuth
export function dirOfAz(az) { const b = az - SITE_AZ; return [-Math.cos(b), -Math.sin(b)]; }

export function createHUD(o) {
  const { world, camera, onNorth, layers, occ } = o;
  const L = world.labels;
  // agricultural labels inside the neighbourhood plan are stale map data (the plan zones it for housing): drop them
  { const B = L.bound; const inB = (x, z) => { let c = false; for (let i = 0, j = B.length - 2; i < B.length; j = i, i += 2) { const xi = B[i], zi = B[i + 1], xj = B[j], zj = B[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
    L.lu = L.lu.filter(l => !((l[0] === 'agri' || l[0] === 'orch' || l[0] === 'vine' || l[0] === 'cons') && inB(l[3], l[4]))); }
  // ---------- label overlay canvas
  const cv = document.createElement('canvas'); cv.id = 'lblc'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
  document.body.appendChild(cv); const g = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
  resize(); addEventListener('resize', resize);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const proj = (x, y, z) => { v.set(x, y, z).project(camera); if (v.z > 1 || v.z < -1) return null; return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
  const boxes = [];
  const free = (x0, y0, x1, y1) => { for (const b of boxes) if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) return false; boxes.push([x0, y0, x1, y1]); return true; };
  function txt(s, x, y, size, weight, fill, stroke, align = 'center') { g.font = `${weight} ${size}px Heebo, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(2.5, size * 0.28); g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); }
  function draw(mode) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H); boxes.length = 0;
    if (!layers.labels && !layers.roadNames && !layers.places && !layers.landLabels && !layers.zoning) return;
    const cp = camera.position; const alt = Math.max(2, cp.y);
    const occB = occ ? occ() : null;
    const occluded = (x, y, z) => {
      if (!occB || !occB.length) return false; const o3 = [cp.x, cp.y, cp.z], d3 = [x - cp.x, y - cp.y, z - cp.z];
      for (const b of occB) {
        if (cp.x > b[0] && cp.x < b[1] && cp.y > b[2] && cp.y < b[3] && cp.z > b[4] && cp.z < b[5]) continue;
        let t0 = 0, t1 = 1, hit = true;
        for (let k = 0; k < 3 && hit; k++) { const mn = b[k * 2], mx = b[k * 2 + 1];
          if (Math.abs(d3[k]) < 1e-9) { if (o3[k] < mn || o3[k] > mx) hit = false; continue; }
          let ta = (mn - o3[k]) / d3[k], tb = (mx - o3[k]) / d3[k]; if (ta > tb) { const t = ta; ta = tb; tb = t; }
          if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) hit = false; }
        if (hit) return true; }
      return false; };
    const walk = mode === 'walk';
    // plots (zoning)
    if (layers.zoning && !walk) {
      for (const p of L.plots) { const s = proj(p.c[0], 2, p.c[1]); if (!s) continue; const d = Math.hypot(p.c[0] - cp.x, p.c[1] - cp.z, cp.y); if (d > 2600) continue;
        const t1 = 'מגרש ' + p.id, t2 = USE_TXT[p.use] || ''; g.font = '600 12px Heebo, Arial'; const w = Math.max(g.measureText(t2).width, 60) + 16;
        if (!free(s[0] - w / 2, s[1] - 18, s[0] + w / 2, s[1] + 18)) continue;
        g.fillStyle = 'rgba(20,18,16,.78)'; rr(s[0] - w / 2, s[1] - 17, w, 34, 8); g.fill(); g.fillStyle = USE_COL[p.use] || '#fff'; g.fillRect(s[0] - w / 2 + 6, s[1] - 11, 4, 22);
        txt(t1, s[0] + 3, s[1] - 7, 12.5, 700, '#fff', null); txt(t2, s[0] + 3, s[1] + 8, 11.5, 500, '#e8dcc8', null); }
      for (const f of L.futLabels) { const s = proj(f.x, f.y, f.z); if (!s) continue; const d = Math.hypot(f.x - cp.x, f.z - cp.z, cp.y - f.y); if (d > 1400) continue; g.font = '500 11px Heebo'; const w = g.measureText(f.t).width + 14; if (!free(s[0] - w / 2, s[1] - 10, s[0] + w / 2, s[1] + 10)) continue; g.fillStyle = 'rgba(255,255,255,.82)'; rr(s[0] - w / 2, s[1] - 10, w, 20, 6); g.fill(); txt(f.t, s[0], s[1] + 1, 11, 600, '#3a332a', null); }
    }
    // settlements
    if (layers.places && !walk) {
      const list = [];
      for (const l of L.loc) { const [n, t, kind, x, z] = l; const d = Math.hypot(x - cp.x, z - cp.z); const big = kind === 'city' || kind === 'town';
        const maxD = kind === 'hood' ? Math.max(900, alt * 9) : big ? 30000 : Math.max(5000, alt * 60); if (d > maxD || (kind === 'hood' && alt > 1800)) continue;
        const y = kind === 'hood' ? 30 : 60; const s = proj(x, y, z); if (!s) continue; if (occluded(x, y, z)) continue; list.push([d * (big ? 0.5 : kind === 'hood' ? 1.4 : 1), s, n, t, kind]); }
      list.sort((a, b) => a[0] - b[0]);
      for (const [d, s, n, t, kind] of list.slice(0, 70)) { const big = kind === 'city' || kind === 'town', hood = kind === 'hood'; const size = big ? 19 : hood ? 13 : 15.5;
        g.font = `700 ${size}px Heebo`; const w = g.measureText(n).width; if (!free(s[0] - w / 2 - 4, s[1] - size, s[0] + w / 2 + 4, s[1] + (t ? 16 : 6))) continue;
        if (!hood) { g.fillStyle = big ? '#ffd27a' : '#fff'; g.beginPath(); g.arc(s[0], s[1] + 14 + (t ? 10 : 0), 3, 0, 7); g.fill(); }
        txt(n, s[0], s[1] - 2, size, hood ? 600 : 800, hood ? '#f3ead8' : '#ffffff', 'rgba(15,14,12,.85)');
        if (t && !hood) txt(t, s[0], s[1] + 14, 11.5, 600, big ? '#ffd27a' : '#bfe6a8', 'rgba(15,14,12,.85)'); }
    }
    // land-use labels
    if (layers.landLabels && !walk) {
      const list = []; for (const l of L.lu) { const [c, t, nm, x, z, ha] = l; const d = Math.hypot(x - cp.x, z - cp.z); if (d > Math.max(1400, alt * 7) || d > 4500) continue; const s = proj(x, 3, z); if (!s || occluded(x, 3, z)) continue; list.push([d / Math.sqrt(ha + 1), s, c, nm || t, nm ? t : '', ha]); }
      list.sort((a, b) => a[0] - b[0]);
      for (const [d, s, c, a, b, ha] of list.slice(0, 26)) { g.font = '600 12.5px Heebo'; const w = g.measureText(a).width; if (!free(s[0] - w / 2 - 6, s[1] - 10, s[0] + w / 2 + 6, s[1] + (b ? 22 : 10))) continue;
        txt(a, s[0], s[1], 12.5, 700, CAT_COL[c] || '#fff', 'rgba(15,14,12,.8)'); txt((b ? b + ' · ' : '') + (LU_ST[c] ? LU_ST[c] + ' · ' : '') + Math.round(ha * 10).toLocaleString('he-IL') + ' דונם', s[0], s[1] + 14, 10.5, 500, 'rgba(255,255,255,.8)', 'rgba(15,14,12,.75)'); }
    }
    // road names (rotated along the road)
    if (layers.roadNames) {
      const maxD = walk ? 140 : Math.min(2600, Math.max(320, alt * 4.5)); const list = [];
      for (const r of L.roads) { const d = Math.hypot(r.x - cp.x, r.z - cp.z); if (d > maxD) continue; if (!walk && alt > 700 && r.c > 4) continue; if (!walk && alt > 260 && r.c > 6) continue;
        const s = proj(r.x, 0.5, r.z); if (!s || occluded(r.x, 0.5, r.z)) continue; list.push([d * (r.c <= 3 ? 0.5 : 1), s, r]); }
      list.sort((a, b) => a[0] - b[0]); const seen = new Map();
      for (const [d, s, r] of list.slice(0, 60)) {
        const e = proj(r.x + Math.cos(r.a) * 8, 0.5, r.z + Math.sin(r.a) * 8); if (!e) continue; let ang = Math.atan2(e[1] - s[1], e[0] - s[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
        const k = r.n; const prev = seen.get(k); if (prev && Math.hypot(prev[0] - s[0], prev[1] - s[1]) < 260) continue;
        const size = r.c <= 3 ? 13.5 : 12.5; g.font = `700 ${size}px Heebo`; const w = g.measureText(r.n).width + 16; const hb = Math.abs(Math.cos(ang)) * w / 2 + 8, vb = Math.abs(Math.sin(ang)) * w / 2 + 9;
        if (!free(s[0] - hb, s[1] - vb, s[0] + hb, s[1] + vb)) continue; seen.set(k, s);
        g.save(); g.translate(s[0], s[1]); g.rotate(ang); g.fillStyle = r.c <= 2 ? 'rgba(42,92,170,.92)' : 'rgba(250,250,248,.94)'; rr(-w / 2, -10, w, 20, 10); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke(); txt(r.n, 0, 1, size, 700, r.c <= 2 ? '#fff' : '#2a2622', null); g.restore(); }
    }
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- compass
  const comp = document.createElement('button'); comp.id = 'compass'; comp.setAttribute('aria-label', 'מצפן – לחיצה מפנה לצפון'); comp.title = 'לחיצה: פנייה לצפון';
  comp.innerHTML = '<canvas width="168" height="168"></canvas><span id="compDeg"></span>'; document.body.appendChild(comp);
  const cc = comp.querySelector('canvas').getContext('2d'); const degEl = comp.querySelector('#compDeg');
  comp.onclick = () => onNorth && onNorth();
  let lastAz = 1e9;
  const LET = [['צ', 0, '#ff5a4a'], ['מז', 90, '#fff'], ['ד', 180, '#fff'], ['מע', 270, '#fff']];
  function drawCompass(az) {
    if (Math.abs(az - lastAz) < 0.002) return; lastAz = az;
    const c = cc, S = 168, R = 70; c.clearRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2);
    c.fillStyle = 'rgba(16,15,14,.72)'; c.beginPath(); c.arc(0, 0, R + 10, 0, 7); c.fill(); c.strokeStyle = 'rgba(231,198,144,.6)'; c.lineWidth = 2; c.stroke();
    c.rotate(-az);
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; const l = i % 18 === 0 ? 12 : i % 6 === 0 ? 8 : 4; c.strokeStyle = i % 18 === 0 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.45)'; c.lineWidth = i % 18 === 0 ? 2.5 : 1.2; c.beginPath(); c.moveTo(Math.sin(a) * (R + 6), -Math.cos(a) * (R + 6)); c.lineTo(Math.sin(a) * (R + 6 - l), -Math.cos(a) * (R + 6 - l)); c.stroke(); }
    for (const [t, deg, col] of LET) { const a = deg * Math.PI / 180; c.save(); c.translate(Math.sin(a) * (R - 18), -Math.cos(a) * (R - 18)); c.rotate(az); c.fillStyle = col; c.font = `800 ${t.length > 1 ? 21 : 26}px Heebo, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 1); c.restore(); }
    c.fillStyle = '#ff5a4a'; c.beginPath(); c.moveTo(0, -R + 34); c.lineTo(7, -6); c.lineTo(-7, -6); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(0, R - 34); c.lineTo(7, 6); c.lineTo(-7, 6); c.closePath(); c.fill();
    c.restore(); c.fillStyle = '#e7c690'; c.beginPath(); c.moveTo(S / 2, 4); c.lineTo(S / 2 + 7, 15); c.lineTo(S / 2 - 7, 15); c.closePath(); c.fill();
    let d = Math.round(((az * 180 / Math.PI) % 360 + 360) % 360); const names = ['צפון', 'צפון-מזרח', 'מזרח', 'דרום-מזרח', 'דרום', 'דרום-מערב', 'מערב', 'צפון-מערב'];
    degEl.textContent = `${d}° · ${names[Math.round(d / 45) % 8]}`;
  }

  // ---------- radar (GTA style)
  const rad = document.createElement('div'); rad.id = 'radar'; rad.innerHTML = '<canvas width="400" height="400"></canvas><div id="loc"><b></b><span></span></div>'; document.body.appendChild(rad);
  const rc = rad.querySelector('canvas').getContext('2d'); const locB = rad.querySelector('#loc b'), locS = rad.querySelector('#loc span');
  const MAPR = 2600, MAPN = 2600; const MPX = MAPN / (2 * MAPR); // px per meter
  const map = document.createElement('canvas'); map.width = map.height = MAPN; const mg = map.getContext('2d');
  { const { WD, RD, plots, bound } = world.radarData; const T = (x, z) => [(x + MAPR) * MPX, (z + MAPR) * MPX];
    mg.fillStyle = '#5d6a4a'; mg.fillRect(0, 0, MAPN, MAPN);
    // land use tint from plan raster is heavy; use simple fills for parks/agri labels? keep ground plain
    const poly = (r, fill) => { mg.beginPath(); for (let i = 0; i < r.length; i += 2) { const [a, b] = T(r[i], r[i + 1]); i ? mg.lineTo(a, b) : mg.moveTo(a, b); } mg.closePath(); mg.fillStyle = fill; mg.fill(); };
    const dec = (q, off) => { const a = []; let x = 0, z = 0; for (let i = off; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; a.push(x / 10, z / 10); } return a; };
    for (const p of plots) poly(p.r, ({ res_hi: '#b9773a', res_mid: '#c59a4a', res_low: '#cdb35c', public: '#8a5a3c', open: '#4f8f45', path: '#6f9a5a' })[p.use]);
    for (const b of WD.b) { const r = dec(b, 3); poly(r, '#3a3833'); }
    const order = [[16, 9, '#c7c2b6', 0.6], [8, 6, '#e8e4da', 1], [5, 5, '#f0ede6', 1], [4, 3, '#f7d774', 1.2], [2, 1, '#f0a050', 1.4]];
    mg.lineCap = mg.lineJoin = 'round';
    for (const [cmax, cmin, col, k] of order) { mg.strokeStyle = col; for (const rr of WD.r) { const c = rr[0]; if (c > cmax || c < cmin) continue; const r = dec(rr, 4); mg.lineWidth = Math.max(1.6, rr[2] / 10 * MPX * k); mg.beginPath(); for (let i = 0; i < r.length; i += 2) { const [a, b] = T(r[i], r[i + 1]); i ? mg.lineTo(a, b) : mg.moveTo(a, b); } mg.stroke(); } }
    mg.strokeStyle = 'rgba(255,255,255,.7)'; mg.lineWidth = 2; mg.setLineDash([6, 4]); mg.beginPath(); for (let i = 0; i < bound.length; i += 2) { const [a, b] = T(bound[i], bound[i + 1]); i ? mg.lineTo(a, b) : mg.moveTo(a, b); } mg.closePath(); mg.stroke(); mg.setLineDash([]);
    // our two towers
    mg.fillStyle = '#e7c690'; for (const bx of [-23, 23]) { const [a, b] = T(bx - 15, -14); mg.fillRect(a, b, 30 * MPX, 28 * MPX); }
  }
  let radarZoom = 1;
  function drawRadar(pos, yawAz, mode, zoomM) {
    const S = 400, R = 192, c = rc; c.clearRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2);
    c.beginPath(); c.arc(0, 0, R, 0, 7); c.clip(); c.fillStyle = '#3e4636'; c.fillRect(-R, -R, 2 * R, 2 * R);
    const scale = R / zoomM; // px per meter
    // rotate so that heading is up: world true-north angle on screen = -yawAz
    c.save(); c.rotate(-yawAz);
    // map canvas: x right = scene +x? map px = (x+MAPR)*MPX horizontally, (z+MAPR) vertically. Convert to true-north-up first.
    // scene north (-x) has azimuth SITE_AZ: rotate map so that -x points to angle SITE_AZ from up.
    c.rotate(SITE_AZ); c.rotate(Math.PI / 2);
    c.scale(scale / MPX, scale / MPX); c.translate(-(pos.x + MAPR) * MPX, -(pos.z + MAPR) * MPX);
    c.drawImage(map, 0, 0);
    c.restore();
    // player arrow
    c.fillStyle = '#ffd27a'; c.strokeStyle = '#1b1610'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -16); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.stroke(); c.fill();
    // north marker on rim
    const na = -yawAz; c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(Math.sin(na) * (R - 20), -Math.cos(na) * (R - 20), 15, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 19px Heebo'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('צ', Math.sin(na) * (R - 20), -Math.cos(na) * (R - 20) + 1);
    // site marker when off-screen
    const dx = 0 - pos.x, dz = 0 - pos.z; const dist = Math.hypot(dx, dz);
    if (dist * scale > R - 24) { const a = trueAz(dx, dz) - yawAz; c.fillStyle = '#e7c690'; c.beginPath(); c.arc(Math.sin(a) * (R - 20), -Math.cos(a) * (R - 20), 12, 0, 7); c.fill(); c.fillStyle = '#1b1610'; c.font = '800 14px Heebo'; c.fillText('★', Math.sin(a) * (R - 20), -Math.cos(a) * (R - 20) + 1); }
    c.restore();
    c.strokeStyle = 'rgba(231,198,144,.75)'; c.lineWidth = 4; c.beginPath(); c.arc(S / 2, S / 2, R, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.font = '600 18px Heebo'; c.textAlign = 'center'; c.fillText(zoomM >= 1000 ? (zoomM / 1000).toFixed(1) + ' ק"מ' : Math.round(zoomM) + ' מ׳', S / 2, S - 26);
  }
  let locT = 0;
  function update(dt, mode, pos, fwd, zOverride) {
    const az = trueAz(fwd.x, fwd.z); drawCompass(az);
    const showR = layers.radar; rad.style.display = showR ? 'block' : 'none';
    if (showR) { const zoomM = zOverride ? zOverride : mode === 'walk' ? 110 : mode === 'fly' ? Math.min(2400, Math.max(260, pos.y * 3)) : Math.min(2400, Math.max(300, pos.y * 2.2)); drawRadar(pos, az, mode, zoomM); }
    locT -= dt; if (locT <= 0) { locT = 0.4; const st = world.streetAt(pos.x, pos.z); const ar = world.areaAt(pos.x, pos.z); locB.textContent = st || (mode === 'walk' ? '' : ''); locS.textContent = ar; locB.style.display = st ? 'block' : 'none'; }
    draw(mode);
  }
  return { update, resize, canvas: cv, compass: comp, radar: rad };
}
