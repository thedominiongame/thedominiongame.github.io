// The Horizon case. The S26 Ultra one is the real design. Every other phone gets one shaped round it, with the same badge.
import * as T from 'three';
import { withRest } from './damage.js';
import { rr, cut, slab, smooth, camera } from './phone.js';
const merge = L => { L = L.map(g => g.index ? g.toNonIndexed() : g); const o = new T.BufferGeometry(); for (const k of ['position', 'normal']) { const n = L.reduce((a, g) => a + g.attributes[k].array.length, 0), A = new Float32Array(n); let i = 0; for (const g of L) { A.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new T.BufferAttribute(A, 3)); } return o; };
export function buildCase(p, raw, mats, skin, logo = true) {
  const real = p.id === 's26u', w = p.w, h = p.h, t = p.t, z0 = -t - 1.7, kz = real ? 1 : 14.54 / (4.9 - z0), R = p.sharp ? 7 : p.look === 'nokia' ? 20 : 13; skin.setHalf(real ? { x: 42, y: 84.7, z0: -9.64, z1: 4.9 } : { x: w / 2 + 3, y: h / 2 + 3, z0: z0 * kz, z1: 4.9 * kz }, kz); skin.reset();
  const out = [], add = (g, name) => { withRest(g, kz); const m = new T.Mesh(g, mats[name] || mats.logo); m.castShadow = m.receiveShadow = true; m.userData.part = name; m.userData.n0 = g.attributes.normal.array.slice(); out.push(m); return m; };
  const c = camera(p); let low = h / 2 - 8, hole = null; const B = [...c.l.map(([x, y, r]) => [x - r - 1.5, y - r - 1.5, x + r + 1.5, y + r + 1.5])]; for (const q of [c.b, c.k]) if (q) B.push([q[0] - q[2] / 2 - 1, q[1] - q[3] / 2 - 1, q[0] + q[2] / 2 + 1, q[1] + q[3] / 2 + 1]); if (c.f) B.push([c.f[0] - 3, c.f[1] - 3, c.f[0] + 3, c.f[1] + 3]);
  if (B.length) { const x0 = Math.max(-w / 2 + .5, Math.min(...B.map(b => b[0]))), y0 = Math.min(...B.map(b => b[1])), x1 = Math.min(w / 2 - .5, Math.max(...B.map(b => b[2]))), y1 = Math.min(h / 2 - .5, Math.max(...B.map(b => b[3]))); hole = rr(x1 - x0, y1 - y0, Math.min(8, (x1 - x0) / 2.1, (y1 - y0) / 2.1), (x0 + x1) / 2, (y0 + y1) / 2); low = y0 - 2; }
  let plate = [-26, -77, 26, 14], shift = m => m;
  if (!real) {
    const ow = w + 7.6, oh = h + 7.6, back = rr(ow, oh, R), L = []; if (hole) cut(back, hole); L.push(slab(back, .06, 4.9, 1.1, 14)); L.push(slab(cut(rr(ow, oh, R), rr(w + .4, h + .4, Math.max(2, R - 3.6))), z0, 1.4, .9, 14)); L.push(slab(cut(rr(ow - 3, oh - 3, R - 1.5), rr(w - 3.4, h - 3.4, Math.max(1.5, R - 5))), z0 + .05, -t - .12, .3, 14));
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const s = new T.Shape(), cx = i * (ow / 2 - R), cy = j * (oh / 2 - R), a = Math.atan2(j, i), r1 = R + 1.5, n = 12; for (let k = 0; k <= n; k++) { const q = a - 1 + 2 * k / n; s[k ? 'lineTo' : 'moveTo'](cx + Math.cos(q) * r1, cy + Math.sin(q) * r1); } for (let k = n; k >= 0; k--) { const q = a - 1.05 + 2.1 * k / n; s.lineTo(cx + Math.cos(q) * (R - 1.4), cy + Math.sin(q) * (R - 1.4)); } L.push(slab(s, z0 + 1.2, 4.3, .7, 4)); }
    for (const [x, y, l] of [[1, h / 2 - 41, 24], [-1, h / 2 - 42, 15]]) if (p.front) L.push(slab(rr(l, Math.min(5, t * .6), 2.2), 0, 1.2, .5, 8).rotateX(Math.PI / 2).rotateZ(-x * Math.PI / 2).translate(x * (ow / 2 - .3), y, -t / 2));
    const g = merge(L.map(smooth)); add(g, 'shell'); const bot = -h / 2 + 4, s = Math.min((w - 5) / 59, (low - bot) / 97), cy = (low + bot) / 2; plate = [-26 * s, cy - 45.5 * s, 26 * s, cy + 45.5 * s]; if (s < .25) logo = false;
    shift = a => { for (let i = 0; i < a.length; i += 3) { a[i] *= s; a[i + 1] = (a[i + 1] + 31.5) * s + cy; } return a; };
  }
  for (const m of raw) { if (!real && m.name === 'shell' || !logo && m.name !== 'shell') continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(shift(m.p.slice()), 3)); g.setAttribute('normal', new T.BufferAttribute(m.n.slice(), 3)); g.setIndex(new T.BufferAttribute(m.i, 1)); add(g, m.name); }
  return { meshes: out, plate, z0, h: p.look === 'brick' ? h : h, half: real ? [42.8, 85.6] : [w / 2 + 3.8, h / 2 + 3.8] };
}
