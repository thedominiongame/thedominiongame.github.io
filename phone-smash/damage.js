// Damage is painted into an unfolded "skin" of the object: red = scuffing, green = height, blue = mud and dust.
// Glass has a second skin: red/green = how each splinter is tilted, blue = the crack lines.
import * as T from 'three';
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const PX = 11.6, W = 2048, H = 2604, BX = 43, BY = 86, Z0 = -11, ZT = 17;       // mm covered by each face
// face: 0 back(+z) 1 front(-z) 2 left(-x) 3 right(+x) 4 bottom(-y) 5 top(+y)
const ORG = [[0, 0], [1024, 0], [0, 2003], [0, 2203], [0, 2403], [1024, 2403]];
const uvOf = (f, p) => f < 2 ? [p.x + BX, p.y + BY] : f < 4 ? [p.y + BY, p.z - Z0] : [p.x + BX, p.z - Z0];

export class Skin {
  constructor(half, glass) {
    this.hv = new T.Vector3(); this.zu = { value: 0 }; this.setHalf(half); this.glass = glass; this.rev = [0, 0, 0, 0, 0, 0]; this.a = this.make('#008000'); this.c = glass ? this.make('#808000') : null; this.holes = this.mask(); this.cells = [[], []]; this.gone = [[], []];
  }
  make(fill) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, W, H);
    const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = T.NoColorSpace; g.lineCap = g.lineJoin = 'round'; return { g, t, fill };
  }
  // Missing chunks, one picture for the back (left half) and the front (right half)
  mask() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return { g, t }; }
  inside(face, x, y) { return this.gone[face].some(P => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }); }
  hole(face, P) { const g = this.holes.g; this.gone[face].push(P); if (this.s !== 1) P = P.map(v => [v[0] * this.s, v[1] * this.s]); g.save(); g.beginPath(); g.rect(face * 512, 0, 512, 1024); g.clip(); g.translate(face * 512, 0); g.scale(512 / 86, 1024 / 172); g.fillStyle = '#fff'; g.beginPath(); P.forEach((v, i) => i ? g.lineTo(v[0] + BX, v[1] + BY) : g.moveTo(v[0] + BX, v[1] + BY)); g.fill(); g.restore(); this.holes.t.needsUpdate = true; }
  reset() { this.bump(); this.cells = [[], []]; this.gone = [[], []]; this.holes.g.fillStyle = '#000'; this.holes.g.fillRect(0, 0, 1024, 1024); this.holes.t.needsUpdate = true; for (const s of [this.a, this.c]) if (s) { s.g.globalCompositeOperation = 'source-over'; s.g.globalAlpha = 1; s.g.fillStyle = s.fill; s.g.fillRect(0, 0, W, H); s.t.needsUpdate = true; } }
  bump() { this.rev = this.rev.map(v => v + 1); }
  // Brings the marks on one face over from another skin: new place = m.k * old place + m.t
  copy(src, m) { for (const n of ['a', 'c']) { if (!this[n]) continue; const g = this[n].g, A = i => m.k[i] * this.s / src.s, B = [BX, BY], E = i => ORG[m.to][i] + (m.t[i] * this.s + B[i]) * PX - A(i) * (ORG[m.from][i] + B[i] * PX), q = (i, v) => ORG[m.from][i] + (v * src.s + B[i]) * PX, x = q(0, m.box[0]), y = q(1, m.box[1]), w = q(0, m.box[2]) - x, h = q(1, m.box[3]) - y; g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.setTransform(A(0), 0, 0, A(1), E(0), E(1)); g.drawImage(src[n].g.canvas, x, y, w, h, x, y, w, h); g.restore(); this[n].t.needsUpdate = true; }
    if (!m.to && !m.from) for (const P of src.gone[0]) if (!P.seen) { const q = P.map(v => [v[0] * m.k[0] + m.t[0], v[1] * m.k[1] + m.t[1]]), x = P[0][0], y = P[0][1]; if (x < m.box[0] || x > m.box[2] || y < m.box[1] || y > m.box[3]) continue; P.seen = q.seen = 1; this.hole(0, q); } }
  wash() { this.bump(); const g = this.a.g; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffff00'; g.fillRect(0, 0, W, H); this.a.t.needsUpdate = true; }
  setHalf(h, kz = 1, s = 1) { this.half = h; this.kz = kz; this.s = s; this.hv.set(h.x, h.y, h.z1); this.zu.value = h.z0; }
  // Thick phones are squashed to the same depth before they are painted on
  flat(p) { return { x: p.x * this.s, y: p.y * this.s, z: p.z * this.kz }; } // wide phones are shrunk to fit too
  px(f, p) { const u = uvOf(f, p); return [ORG[f][0] + u[0] * PX, ORG[f][1] + u[1] * PX]; }
  // Runs draw(g, x, y, k) in pixels on every face that a ball of radius r round p touches
  each(p, r, draw, layer = this.a, only) { p = this.flat(p); r *= this.s;
    const h = this.half, d = [h.z1 - p.z, p.z - h.z0, p.x + h.x, h.x - p.x, p.y + h.y, h.y - p.y];
    for (let f = 0; f < 6; f++) {
      if (only && !only.includes(f)) continue; const q = Math.max(0, d[f]); if (q >= r) continue; this.rev[f]++;
      const [x, y] = this.px(f, p), g = layer.g; g.save(); g.beginPath();
      g.rect(ORG[f][0], ORG[f][1], (f == 2 || f == 3 ? 2 * BY : 2 * BX) * PX, f < 2 ? 2 * BY * PX : ZT * PX); g.clip();
      g.translate(x, y); g.scale(PX * this.s, PX * this.s); draw(g, Math.sqrt(1 - (q / r) ** 2), f); g.restore();
    }
    layer.t.needsUpdate = true;
  }
  // Grazing contact with rough concrete: bundles of parallel scratches, pits and a torn centre
  scuff(p, r, dir, k = 1, dust = .4) {
    this.each(p, r, (g, s) => {
      const R = r * s, a = dir + rnd(-.25, .25); g.rotate(a);
      g.globalCompositeOperation = 'lighter';
      for (let i = 0, n = 150 * k * s * Math.min(3, R / 6); i < n; i++) {
        const q = Math.sqrt(Math.random()) * R, t = rnd(0, 6.283), x = q * Math.cos(t) * 1.25, y = q * Math.sin(t) * .8, l = rnd(.3, 4.2) * (1 - q / R * .6) * Math.min(1, R / 7), v = rnd(18, 105) * k ** .5 * (1 - (q / R) ** 2);
        g.strokeStyle = `rgb(${v | 0},0,0)`; g.lineWidth = rnd(.05, .2); g.beginPath(); g.moveTo(x - l / 2, y); g.quadraticCurveTo(x, y + rnd(-.25, .25), x + l / 2, y + rnd(-.3, .3)); g.stroke();
      }
      for (let i = 0, n = 34 * k * s; i < n; i++) { const q = rnd() ** .7 * R * .8, t = rnd(0, 6.283); g.fillStyle = `rgb(${rnd(50, 150) | 0},0,${rnd(0, 40 * dust) | 0})`; g.beginPath(); g.ellipse(q * Math.cos(t), q * Math.sin(t), rnd(.08, .45), rnd(.06, .28), t, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'difference';
      for (let i = 0, n = 46 * k * s; i < n; i++) {
        const q = rnd() * R * .85, t = rnd(0, 6.283), x = q * Math.cos(t), y = q * Math.sin(t) * .8, l = rnd(.3, 3), v = rnd(12, 62) * Math.min(1.3, k) * (1 - q / R);
        g.strokeStyle = `rgb(0,${v | 0},0)`; g.lineWidth = rnd(.1, .38); g.beginPath(); g.moveTo(x - l, y); g.lineTo(x + l, y + rnd(-.2, .2)); g.stroke();
      }
      g.globalCompositeOperation = 'lighter'; const o = g.createRadialGradient(0, 0, 0, 0, 0, R); o.addColorStop(0, `rgb(${30 * k | 0},0,${60 * dust | 0})`); o.addColorStop(1, '#000'); g.fillStyle = o; g.fillRect(-R, -R, 2 * R, 2 * R);
    });
  }
  // The round print of a hammer face, with a sharp half-moon where its edge bit
  hammer(p, r, k = 1) {
    this.each(p, r * 1.5, (g, s) => {
      const R = r * s; g.rotate(rnd(0, 6.28)); g.globalCompositeOperation = 'difference';
      let o = g.createRadialGradient(R * .2, 0, R * .1, 0, 0, R); o.addColorStop(0, `rgb(0,${52 * k | 0},0)`); o.addColorStop(.8, `rgb(0,${40 * k | 0},0)`); o.addColorStop(1, '#000'); g.fillStyle = o; g.fillRect(-R, -R, 2 * R, 2 * R);
      g.strokeStyle = `rgb(0,${58 * k | 0},0)`; g.lineWidth = .4; g.beginPath(); g.arc(0, 0, R * .92, -1.2, 1.2); g.stroke();
      g.globalCompositeOperation = 'lighter'; o = g.createRadialGradient(0, 0, R * .5, 0, 0, R * 1.05); o.addColorStop(0, `rgb(${16 * k | 0},0,0)`); o.addColorStop(.86, `rgb(${62 * k | 0},0,0)`); o.addColorStop(1, '#000'); g.fillStyle = o; g.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
      for (let i = 0; i < 60 * k; i++) { const t = rnd(-1.5, 1.5), q = R * rnd(.82, 1.02), l = rnd(.2, 1.3); g.strokeStyle = `rgb(${rnd(40, 150) | 0},0,0)`; g.lineWidth = rnd(.05, .16); g.beginPath(); g.arc(0, 0, q, t, t + l / R); g.stroke(); }
    });
  }
  // One dragged segment of a nail
  scratch(f, a, b, k = 1, seed = 0) { this.rev[f]++; a = this.flat(a); b = this.flat(b);
    const [x0, y0] = this.px(f, a), [x1, y1] = this.px(f, b), L = Math.hypot(x1 - x0, y1 - y0); if (L > 260 || L < .4) return; const g = this.a.g, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    const line = (o, w, c, op) => { g.globalCompositeOperation = op; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0 + nx * o, y0 + ny * o); g.lineTo(x1 + nx * o, y1 + ny * o); g.stroke(); };
    line(0, 5.2, `rgb(0,${40 * k | 0},0)`, 'difference'); line(3.6, 2.2, `rgb(0,${22 * k | 0},0)`, 'lighter'); line(-3.4, 2, `rgb(0,${18 * k | 0},0)`, 'lighter'); line(rnd(-.7, .7), 3, `rgb(${rnd(130, 190) * k | 0},0,0)`, 'lighter');
    for (let i = 0; i < L / 4; i++) { const t = rnd(), o = rnd(-5, 5); g.fillStyle = `rgb(${rnd(40, 160) | 0},0,0)`; g.fillRect(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o, rnd(.6, 2.4), rnd(.6, 2)); }
    this.a.t.needsUpdate = true;
  }
  // Hard plastic splitting: dark hairlines with stress-white edges, kept inside box [x0,y0,x1,y1]
  split(p, k, box) {
    this.each(p, 90, g => {
      g.beginPath(); g.rect(box[0] - p.x, box[1] - p.y, box[2] - box[0], box[3] - box[1]); g.clip(); const n = 3 + rnd(0, 3) * k | 0; let a = rnd(0, 6.28);
      for (let i = 0; i < n; i++) { a += 6.283 / n * rnd(.7, 1.3); let d = a, x = 0, y = 0; const P = [[0, 0]], L = rnd(9, 38) * k; for (let q = 0; q < L;) { const s = rnd(.8, 3); d = a + (d - a) * .6 + rnd(-.4, .4); x += Math.cos(d) * s; y += Math.sin(d) * s; q += s; P.push([x, y]); }
        for (const [op, c, w] of [['lighter', 'rgb(34,0,0)', 1.5], ['difference', 'rgb(0,122,0)', .24]]) { g.globalCompositeOperation = op; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); } }
    }, this.a, [0]);
  }
  // Soot and melted plastic
  burn(p, r, k = 1) { this.each(p, r, (g, s) => { const R = r * s; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const x = rnd(-R, R) * .3, y = rnd(-R, R) * .3, o = g.createRadialGradient(x, y, 0, x, y, R * .8); o.addColorStop(0, `rgb(0,0,${34 * k | 0})`); o.addColorStop(1, '#000'); g.fillStyle = o; g.fillRect(-R * 1.5, -R * 1.5, 3 * R, 3 * R); } g.globalCompositeOperation = 'difference'; for (let i = 0; i < 5 * k; i++) { const a = rnd(0, 6.28), q = rnd() * R * .7, z = rnd(.5, 2.4), o = g.createRadialGradient(Math.cos(a) * q, Math.sin(a) * q, 0, Math.cos(a) * q, Math.sin(a) * q, z); o.addColorStop(0, 'rgb(0,34,0)'); o.addColorStop(1, '#000'); g.fillStyle = o; g.fillRect(-R * 1.5, -R * 1.5, 3 * R, 3 * R); } }); }
  mud(p, r) {
    this.each(p, r, (g, s) => {
      const R = r * s, n = 16, pts = [...Array(n)].map((_, i) => { const a = i / n * 6.283, q = R * rnd(.36, .62); return [Math.cos(a) * q, Math.sin(a) * q]; });
      const blob = (P, c, op) => { g.globalCompositeOperation = op; g.fillStyle = c; g.beginPath(); P.forEach((q, i) => { const m = P[(i + 1) % P.length], e = [(q[0] + m[0]) / 2, (q[1] + m[1]) / 2]; i ? g.quadraticCurveTo(q[0], q[1], e[0], e[1]) : g.moveTo(e[0], e[1]); }); g.closePath(); g.fill(); };
      for (let j = 0; j < 5; j++) { const q = 1 - j * .17; blob(pts.map(v => [v[0] * q + rnd(-.3, .3), v[1] * q + rnd(-.3, .3)]), `rgb(0,0,${j ? 38 : 130})`, 'lighter'); }
      for (let i = 0; i < 70; i++) { const a = rnd(0, 6.283), q = R * (.4 + rnd() ** 1.5 * .6), z = rnd(.12, 1.1) * (1.25 - q / R); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgb(0,0,${rnd(80, 220) | 0})`; g.beginPath(); g.ellipse(Math.cos(a) * q, Math.sin(a) * q, z * rnd(1, 2.4), z, a, 0, 7); g.fill(); }
      for (let i = 0; i < 220; i++) { const a = rnd(0, 6.283), q = rnd() * R * .5; g.fillStyle = `rgb(0,0,${rnd(4, 40) | 0})`; g.fillRect(Math.cos(a) * q, Math.sin(a) * q, rnd(.1, .45), rnd(.1, .45)); }
    });
  }
  // Glass: long jagged spokes, broken rings between them and crushed glass at the hit
  shatter(face, p, k = 1, max = 400) {
    if (!this.c) return;
    this.each(p, 400, g => {
      const n = 9 + (rnd(4, 8) * k | 0), rings = 5 + (4 * k | 0), rad = [2.2]; for (let i = 1; i < rings; i++) rad.push(rad[i - 1] * rnd(1.45, 1.8) + .8);
      const sp = []; let a = rnd(0, 6.28);
      for (let i = 0; i < n; i++) { a += 6.283 / n * rnd(.6, 1.4); let len = Math.min(max, rnd() < .45 * k ? 400 : rnd(18, 60) * k), dir = a, P = [[0, 0]], q = 0, x = 0, y = 0; while (q < len && P.length < 90) { const s = rnd(1.2, 5.5); dir = a + (dir - a) * .7 + rnd(-.17, .17); x += Math.cos(dir) * s; y += Math.sin(dir) * s; q += s; P.push([x, y]); } sp.push({ P, len }); }
      const at = (s, r) => { let b = s.P[0]; for (const c of s.P) { const rb = Math.hypot(...b), rc = Math.hypot(...c); if (rc >= r) { const t = (r - rb) / (rc - rb || 1); return [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t]; } b = c; } return null; };
      g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) for (let j = 0; j < rings; j++) {
        const A = sp[i], B = sp[(i + 1) % n], r0 = j ? rad[j - 1] : 0, r1 = rad[j], c = [at(A, r0), at(A, r1), at(B, r1), at(B, r0)]; if (c.some(v => !v)) continue; this.cells[face].push({ P: c.map(v => [p.x + v[0], p.y + v[1]]), j, r: rad[j] }); const t = 46 / (1 + j * .55) * k;
        g.globalAlpha = .85; g.fillStyle = `rgb(${128 + rnd(-t, t) | 0},${128 + rnd(-t, t) | 0},0)`; g.beginPath(); c.forEach((v, m) => m ? g.lineTo(...v) : g.moveTo(...v)); g.fill();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
      const crack = (P, w, v) => { for (const [ww, vv] of [[w * 3.2, v * .13], [w, v]]) { g.strokeStyle = `rgb(0,0,${Math.min(255, vv) | 0})`; g.lineWidth = ww; g.beginPath(); P.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); } };
      for (const s of sp) {
        for (let i = 1; i < s.P.length; i++) { const f = 1 - i / s.P.length * .6; crack([s.P[i - 1], s.P[i]], rnd(.1, .2) * (.6 + f * .6), rnd(130, 250) * f); }
        for (let b = 0; b < 2 * k; b++) { const i = rnd(1, s.P.length - 2) | 0, c = s.P[i]; if (!c) continue; let d = Math.atan2(c[1], c[0]) + rnd(.35, .9) * (rnd() < .5 ? -1 : 1), x = c[0], y = c[1], P = [c]; for (let m = 0; m < rnd(3, 9); m++) { d += rnd(-.3, .3); x += Math.cos(d) * rnd(1, 4); y += Math.sin(d) * rnd(1, 4); P.push([x, y]); } crack(P, .08, 130); }
      }
      for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) if (rnd() < 1.02 - j * .1) { const u = at(sp[i], rad[j]), v = at(sp[(i + 1) % n], rad[j] * rnd(.9, 1.1)); if (!u || !v) continue; const m = [(u[0] + v[0]) / 2 * rnd(.97, 1.09), (u[1] + v[1]) / 2 * rnd(.97, 1.09)]; crack([u, m, v], rnd(.07, .15), rnd(110, 220) - j * 9); }
      const cr = 1.7 + 1.6 * k; for (let i = 0; i < 260 * k; i++) { const q = rnd() ** .8 * cr, t = rnd(0, 6.283), x = Math.cos(t) * q, y = Math.sin(t) * q, z = rnd(.1, .55); g.fillStyle = `rgb(0,0,${rnd(20, 150) | 0})`; g.beginPath(); g.moveTo(x + rnd(-z, z), y + rnd(-z, z)); g.lineTo(x + rnd(-z, z), y + rnd(-z, z)); g.lineTo(x + rnd(-z, z), y + rnd(-z, z)); g.fill(); }
    }, this.c, [face]);
    this.each(p, 3 + 2 * k, (g, s) => { g.globalCompositeOperation = 'difference'; for (let i = 0; i < 40 * k; i++) { const q = rnd() * 2.6 * k, t = rnd(0, 6.283); g.fillStyle = `rgb(0,${rnd(20, 70) | 0},0)`; g.beginPath(); g.ellipse(q * Math.cos(t), q * Math.sin(t), rnd(.1, .5), rnd(.1, .4), t, 0, 7); g.fill(); } }, this.a, [face]);
  }
}

// Presses a dent into real geometry and turns the normals with it
export function dent(mesh, p, n, r, depth) {
  const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal, a = P.array, m = N.array, s = mesh.geometry.boundingSphere;
  if (s && s.center.distanceTo(p) > s.radius + r) return;
  const f = (x, y, z) => { const d = Math.hypot(x - p.x, y - p.y, z - p.z) / r; return d >= 1 ? 0 : depth * (1 - d * d) ** 2 * (1 + .22 * Math.sin(x * 1.9 + y * 1.3) * Math.cos(z * 2.1 + y)); }; let hit = false;
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2], v = f(x, y, z); if (!v) continue; hit = true; const e = .25, G = [(f(x + e, y, z) - v) / e, (f(x, y + e, z) - v) / e, (f(x, y, z + e) - v) / e];
    a[i] -= n.x * v; a[i + 1] -= n.y * v; a[i + 2] -= n.z * v; const k = n.x * m[i] + n.y * m[i + 1] + n.z * m[i + 2]; let X = m[i] + G[0] * k, Y = m[i + 1] + G[1] * k, Z = m[i + 2] + G[2] * k; const l = Math.hypot(X, Y, Z) || 1; m[i] = X / l; m[i + 1] = Y / l; m[i + 2] = Z / l;
  }
  if (hit) P.needsUpdate = N.needsUpdate = true;
}

const GLSL = `
uniform mat3 normalMatrix; uniform sampler2D skinA, skinC, skinM; uniform float holes, skinZm; uniform vec3 skinHalf; uniform float skinZ0, wear, printed, bumpK; uniform vec3 wearCol; varying vec3 vP, vN;
const vec2 SZ = vec2(${W}., ${H}.);
vec2 fuv(int f, vec3 p){ vec2 u = f<2 ? p.xy+vec2(${BX}.,${BY}.) : f<4 ? vec2(p.y+${BY}., p.z+${-Z0}.) : vec2(p.x+${BX}., p.z+${-Z0}.);
  vec2 o = f==0?vec2(0.):f==1?vec2(1024.,0.):f==2?vec2(0.,2003.):f==3?vec2(0.,2203.):f==4?vec2(0.,2403.):vec2(1024.,2403.); return (o+u*${PX})/SZ; }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float n31(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
struct Hurt { float scuff, h, mud, crack; vec2 tilt; vec3 bump; };
void take(int f, vec3 U, vec3 V, float w, inout Hurt H){ if(w<.02) return; vec2 u=fuv(f,vP), e=1./SZ; vec4 a=texture2D(skinA,u);
  float hx=dot(texture2D(skinA,u+vec2(e.x,0.)).gb,vec2(1.,.2))-dot(texture2D(skinA,u-vec2(e.x,0.)).gb,vec2(1.,.2)), hy=dot(texture2D(skinA,u+vec2(0.,e.y)).gb,vec2(1.,.2))-dot(texture2D(skinA,u-vec2(0.,e.y)).gb,vec2(1.,.2));
  H.scuff+=w*a.r; H.h+=w*(a.g-.502); H.mud+=w*a.b; H.bump-=w*(U*hx+V*hy);
  #ifdef GLASS
  vec4 c=texture2D(skinC,u); H.crack+=w*c.b; H.tilt+=w*(c.rg-.502);
  float cx=texture2D(skinC,u+vec2(e.x,0.)).b-texture2D(skinC,u-vec2(e.x,0.)).b, cy=texture2D(skinC,u+vec2(0.,e.y)).b-texture2D(skinC,u-vec2(0.,e.y)).b; H.bump+=w*(U*cx+V*cy)*.35; H.bump+=w*(U*(c.r-.502)+V*(c.g-.502))*.3;
  #endif
}
Hurt hurt; float gHurt;
void readHurt(){ hurt=Hurt(0.,0.,0.,0.,vec2(0.),vec3(0.)); vec3 n=normalize(vN), w=pow(abs(n),vec3(6.)); w/=w.x+w.y+w.z; const vec3 X=vec3(1,0,0),Y=vec3(0,1,0),Z=vec3(0,0,1);
  if(n.z>0.){ if(vP.z>skinHalf.z-6.) take(0,X,Y,w.z,hurt);} else if(vP.z<skinZ0+1.9) take(1,X,Y,w.z,hurt);
  if(n.x*vP.x>0. && abs(vP.x)>skinHalf.x-4.) take(n.x<0.?2:3,Y,Z,w.x,hurt); if(n.y*vP.y>0. && abs(vP.y)>skinHalf.y-4.) take(n.y<0.?4:5,X,Z,w.y,hurt); }
`;
export function wearable(mat, skin, { wear = 1, col = '#8f9195', printed = 0, bump = 5, holes = 0 } = {}) {
  if (skin.glass) mat.defines = { ...mat.defines, GLASS: '' };
  const none = skin.a.t;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { skinA: { value: skin.a.t }, skinM: { value: skin.holes.t }, holes: { value: holes }, skinZm: { value: holes === 2 ? -99 : -4 }, skinC: { value: skin.c ? skin.c.t : none }, skinHalf: { value: skin.hv }, skinZ0: skin.zu, wear: { value: wear }, wearCol: { value: new T.Color(col) }, printed: { value: printed }, bumpK: { value: bump } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vP, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=rest; vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float rim=0.; if(holes>.5){ bool bk=vP.z>skinZm; vec2 hu=vec2((vP.x+43.)/172.+(bk?0.:.5),(vP.y+86.)/172.); float hv=texture2D(skinM,hu).r; if(hv>.5) discard; rim=smoothstep(.02,.4,hv); }
        readHurt(); float grit=n31(vP*7.), scr=clamp(hurt.scuff*wear*1.35,0.,1.); float mud=smoothstep(.12,.42,hurt.mud+(grit-.5)*.12); float dust=clamp(hurt.mud*2.2,0.,.55)*(1.-mud);
        diffuseColor.rgb=mix(diffuseColor.rgb,wearCol*(.75+.5*grit),scr); diffuseColor.rgb*=1.-clamp(-hurt.h*1.5,0.,.62)*(1.-scr*.7);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.38,.33),dust*(.4+.6*grit)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.031,.018),vec3(.115,.076,.046),grit)*(1.-.35*n31(vP*1.3)),mud);
        #ifdef GLASS
        float ck=clamp(hurt.crack*1.25,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.88,.9),ck*.85);
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.8,.86,.86),wearCol*1.25,holes>1.5?1.:.25),rim*.8);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.92,scr*.8); roughnessFactor=mix(roughnessFactor,.5+.4*grit,mud); roughnessFactor=mix(roughnessFactor,.9,dust);
        #ifdef GLASS
        roughnessFactor=mix(roughnessFactor,.6,ck);
        #endif`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-max(mud,dust);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 b=hurt.bump*bumpK; float far=length(fwidth(vP));
          if(printed>0.){ float side=1.-smoothstep(.55,.9,abs(normalize(vN).z)); float fl=1.-smoothstep(.05,.13,far);
            b.z+=side*fl*cos((vP.z+4.9)*31.416)*.2*printed; b.xy+=(1.-side)*vec2(n31(vP*5.5)-.5,n31(vP*5.5+9.)-.5)*.42*printed*(1.-smoothstep(.12,.4,far)); }
          vec3 on=normalize(normalize(vN)+b); normal=normalize(normal+normalize(normalMatrix*on)-normalize(normalMatrix*normalize(vN)));
        }`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normal;\n#endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance*=1.-mud;
        #ifdef GLASS
        totalEmissiveRadiance=totalEmissiveRadiance*(1.-ck*.7)+ck*.12*step(.001,dot(emissive,vec3(1.))); totalEmissiveRadiance*=1.-rim;
        #endif`);
  };
  mat.customProgramCacheKey = () => 'wear' + skin.glass; return mat;
}
export const withRest = (g, kz = 1, s = 1) => { const a = g.attributes.position.clone(), q = a.array; if (kz !== 1 || s !== 1) for (let i = 2; i < q.length; i += 3) { q[i] *= kz; q[i - 1] *= s; q[i - 2] *= s; } g.setAttribute('rest', a); g.computeBoundingSphere(); return g; };
