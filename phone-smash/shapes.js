// Soft organic shapes: a distance field of blended capsules turned into a mesh (surface nets).
import * as T from 'three';
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const dist = (c, x, y, z) => { // tapered capsule, optionally squashed front to back
  const [ax, ay, az] = c.a, f = c.f || 1, dx = c.b[0] - ax, dy = c.b[1] - ay, dz = (c.b[2] - az) / f, px = x - ax, py = y - ay, pz = (z - az) / f, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-9)));
  return (Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (c.r + ((c.s ?? c.r) - c.r) * t)) * f;
};
export function blend(caps, step, k, paint) {
  const f = (x, y, z) => { let d = 1e3; for (const c of caps) d = smin(d, dist(c, x, y, z), c.k ?? k); return d; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of caps) for (const p of [c.a, c.b]) for (let i = 0; i < 3; i++) { const r = Math.max(c.r, c.s ?? 0) + step * 3; lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), [X, Y, Z] = n, D = new Float32Array(X * Y * Z), B = 6, rad = (B / 2 + 1.2) * step * 1.7321;
  for (let k0 = 0; k0 < Z; k0 += B) for (let j0 = 0; j0 < Y; j0 += B) for (let i0 = 0; i0 < X; i0 += B) {
    const c = f(lo[0] + (i0 + B / 2) * step, lo[1] + (j0 + B / 2) * step, lo[2] + (k0 + B / 2) * step), far = Math.abs(c) > rad;
    for (let q = k0; q < Math.min(Z, k0 + B); q++) for (let j = j0; j < Math.min(Y, j0 + B); j++) for (let i = i0; i < Math.min(X, i0 + B); i++) D[i + X * (j + Y * q)] = far ? c : f(lo[0] + i * step, lo[1] + j * step, lo[2] + q * step);
  }
  const V = [], N = [], C = [], I = [], id = new Int32Array(X * Y * Z).fill(-1), O = [0, 1, X, X + 1, X * Y, X * Y + 1, X * Y + X, X * Y + X + 1], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], col = new T.Color();
  for (let q = 0; q < Z - 1; q++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const o = i + X * (j + Y * q); let m = 0; for (let e = 0; e < 8; e++) if (D[o + O[e]] < 0) m |= 1 << e; if (!m || m === 255) continue; let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of E) if (!(m >> a & 1) !== !(m >> b & 1)) { const u = D[o + O[a]], v = D[o + O[b]], t = u / (u - v), mx = (k) => (a >> k & 1) + ((b >> k & 1) - (a >> k & 1)) * t; sx += mx(0); sy += mx(1); sz += mx(2); c++; }
    const x = lo[0] + (i + sx / c) * step, y = lo[1] + (j + sy / c) * step, z = lo[2] + (q + sz / c) * step, e = step * .6, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1;
    id[o] = V.length / 3; V.push(x, y, z); N.push(g[0] / l, g[1] / l, g[2] / l); let best = 1e9, bc = caps[0]; for (const k of caps) { const d = dist(k, x, y, z); if (d < best) { best = d; bc = k; } } col.set(paint ? paint(bc.c, x, y, z) : bc.c); C.push(col.r, col.g, col.b);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let q = 1; q < Z - 1; q++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = i + X * (j + Y * q), s = D[o] < 0; if (s !== D[o + 1] < 0) quad(id[o - X - X * Y], id[o - X * Y], id[o], id[o - X], s); if (s !== D[o + X] < 0) quad(id[o - 1 - X * Y], id[o - 1], id[o], id[o - X * Y], s); if (s !== D[o + X * Y] < 0) quad(id[o - 1 - X], id[o - X], id[o], id[o - 1], s);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
const cap = (a, b, r, s, c, o) => ({ a, b, r, s, c, ...o });

// Rigger's gloves, in millimetres
const HIDE = '#b88a50', HIDE2 = '#8f6a3c', CUFF = '#c9a468', VEST = '#ff5f14';
const leather = (c, x, y, z) => { const k = .92 + .1 * Math.sin(x * .31 + Math.sin(y * .23) * 2) * Math.cos(z * .27 + y * .19); return new T.Color(c).multiplyScalar(k); };
const skinned = g => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nhp=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
  varying vec3 hp; float hh(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);} float hn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {vec3 a=hp*.9,b=hp*.16; normal=normalize(normal+.2*(vec3(hn(a),hn(a+7.),hn(a+13.))-.5)+.3*(vec3(hn(b),hn(b+7.),hn(b+13.))-.5));} diffuseColor.rgb*=.72+.5*hn(hp*.06)*(.6+.6*hn(hp*.5));`); }; const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; return q; };
export function cradleHand() { // left hand under the phone. Phone centre = origin, the side you see = +z
  const c = []; for (let i = 0; i < 4; i++) { const y = 20 - i * 23, l = [0, 3, 1, -4][i]; c.push(cap([-28, y - 8, -25], [22, y, -25], 10.5, 9.6, HIDE), cap([22, y, -25], [52 + l * .3, y + 2, -12], 9.6, 8.8, HIDE), cap([52 + l * .3, y + 2, -12], [51.5, y + 2, 7], 8.6, 7.4, HIDE2)); }
  c.push(cap([-36, -78, -29], [-32, 12, -25], 14, 13, HIDE), cap([-16, -86, -30], [-10, -36, -27], 15, 12, HIDE), cap([-40, -82, -26], [-55, -42, -10], 16, 12.5, HIDE), cap([-55, -42, -10], [-52.5, 0, 6], 12, 9, HIDE2));
  c.push(cap([-28, -92, -34], [-36, -150, -54], 27, 27, HIDE), cap([-35, -138, -50], [-42, -192, -70], 33, 37, CUFF, { k: 3 }), cap([-42, -184, -68], [-80, -390, -170], 34, 46, VEST, { k: 2 }));
  return skinned(blend(c, 2.6, 7, leather));
}
export function gripHand(inline) { // a fist round a handle that runs along x
  const c = [], at = (x, t, r) => [x, Math.sin(t * .01745) * r, Math.cos(t * .01745) * r];
  for (let i = 0; i < 4; i++) { const x = -33 + i * 21.5; c.push(cap(at(x, 62, 36), at(x, -8, 31), 11, 10.2, HIDE), cap(at(x, -8, 31), at(x, -85, 27), 10, 9.4, HIDE), cap(at(x, -85, 27), at(x - 1, -150, 25), 9.2, 8, HIDE2)); }
  c.push(cap(at(-32, 78, 35), at(32, 78, 35), 13.5, 13.5, HIDE), cap(at(-26, 112, 35), at(32, 112, 37), 15, 15, HIDE), cap([-18, 44, -16], at(-42, 170, 32), 15, 12.5, HIDE), cap(at(-42, 170, 32), at(-38, 225, 27), 12, 9.5, HIDE2));
  c.push(...(inline ? [cap([12, 42, -6], [74, 74, -10], 25, 27, HIDE), cap([64, 70, -9], [116, 92, -14], 33, 37, CUFF, { k: 3 }), cap([110, 89, -14], [330, 165, -34], 34, 46, VEST, { k: 2 }), cap([330, 165, -34], [640, 300, -60], 46, 60, VEST)] : [cap([8, 44, -6], [26, 108, -8], 26, 27, HIDE), cap([24, 96, -8], [40, 148, -10], 33, 37, CUFF, { k: 3 }), cap([38, 142, -10], [105, 350, -30], 34, 46, VEST, { k: 2 }), cap([105, 350, -30], [230, 640, -60], 46, 60, VEST)]));
  return skinned(blend(c, 2.6, 7, leather));
}

// A person in hi-vis, in metres, feet at 0, facing +z
export function person({ vest = '#ff6a13', skin = '#b98363', hair = '#2c211a', beard = 0, hat = '#f5f2e8', pose = 0, glasses = 0, fine = .0052 } = {}) {
  const g = new T.Group(), body = [], J = '#27344a', S = '#22314d', P = ({ 0: [[-.27, 1.12, .0], [-.27, .86, .07], [.27, 1.12, 0], [.28, .86, .07]], 1: [[-.28, 1.13, -.02], [-.25, .88, .08], [.3, 1.2, .14], [.25, 1.34, .4]], 2: [[-.29, 1.14, .02], [-.07, 1.1, .2], [.29, 1.14, .02], [.07, 1.15, .21]], 3: [[-.3, 1.15, -.06], [-.14, .98, .09], [.3, 1.15, -.06], [.14, .98, .09]], 4: [[-.27, 1.15, .0], [-.2, 1.0, .2], [.3, 1.18, .16], [.2, 1.38, .36]] })[pose];
  for (const s of [-1, 1]) {
    body.push(cap([s * .11, .07, -.05], [s * .125, .055, .15], .058, .05, '#a5763f'), cap([s * .11, .07, -.04], [s * .108, .2, -.03], .06, .062, '#a5763f'), cap([s * .107, .19, -.03], [s * .104, .5, .01], .07, .074, J), cap([s * .104, .5, .01], [s * .09, .92, 0], .076, .102, J));
    const e = s < 0 ? P[0] : P[2], h = s < 0 ? P[1] : P[3]; body.push(cap([s * .19, 1.405, -.012], e, .066, .052, S), cap(e, h, .05, .037, S)); const d = h.map((v, i) => v - e[i]), l = Math.hypot(...d), u = d.map(v => v / l);
    body.push(cap(h.map((v, i) => v - u[i] * .01), h.map((v, i) => v + u[i] * .08), .042, .038, HIDE), cap(h.map((v, i) => v + u[i] * .07), h.map((v, i) => v + u[i] * .14 - (i === 1 ? .012 : 0)), .035, .022, HIDE));
  }
  body.push(cap([-.065, .95, 0], [.065, .95, 0], .12, .12, J, { f: .85 }), cap([0, 1.11, .005], [0, 1.36, -.008], .166, .188, vest, { f: .68, k: .02 }), cap([-.14, 1.41, -.014], [.14, 1.41, -.014], .083, .083, vest), cap([0, 1.44, -.005], [0, 1.56, .008], .058, .054, skin, { k: .03 }));
  const silver = '#d8dce0'; const b = blend(body, .0105, .045, (c, x, y, z) => c !== vest ? c : (y > 1.06 && y < 1.115) || (y > 1.19 && y < 1.24) || (y >= 1.24 && Math.abs(Math.abs(x) - .1) < .026) ? silver : c);
  const H = [cap([0, 1.63, .004], [0, 1.69, -.004], .084, .094, skin), cap([0, 1.585, .035], [0, 1.6, .03], .05, .06, skin), cap([0, 1.572, .062], [0, 1.58, .05], .024, .03, skin), cap([0, 1.668, .09], [0, 1.632, .113], .01, .0155, skin, { k: .012 }), cap([-.014, 1.628, .1], [.014, 1.628, .1], .01, .01, skin, { k: .012 }), cap([-.05, 1.694, .078], [.05, 1.694, .078], .015, .015, skin), cap([0, 1.5, .0], [0, 1.58, .01], .056, .052, skin),
    cap([-.017, 1.604, .0885], [.017, 1.604, .0885], .0048, .0048, '#a4685a', { k: .006 })];
  for (const s of [-1, 1]) H.push(cap([s * .09, 1.635, -.006], [s * .096, 1.668, -.012], .014, .017, skin, { k: .01 }), cap([s * .046, 1.628, .062], [s * .05, 1.64, .05], .026, .03, skin), cap([s * .018, 1.694, .095], [s * .052, 1.695, .083], .005, .005, hair, { k: .006 }));
  const h = blend(H, fine, .03, (c, x, y, z) => { if (c === hair) return c; if (c !== skin) return c; if (y > 1.69 && z < .07 || (z < -.01 && y > 1.6)) return hair; if (beard && y < 1.618 && y > 1.53 && z > -.01 && !(Math.abs(x) < .02 && y > 1.598 && y < 1.61)) return new T.Color(skin).lerp(new T.Color(hair), beard); return new T.Color(skin).lerp(new T.Color('#c4604e'), z > .1 || (Math.abs(x) > .035 && z > .06 && y < 1.66) ? .18 : 0); });
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78 }); for (const q of [b, h]) g.add(new T.Mesh(q, m));
  const add = (q, c, o, x, y, z, rx = 0) => { const e = new T.Mesh(q, new T.MeshStandardMaterial({ color: c, roughness: .35, ...o })); e.position.set(x, y, z); e.rotation.x = rx; g.add(e); return e; };
  for (const s of [-1, 1]) { add(new T.SphereGeometry(.0135, 20, 14), '#eeeae2', { roughness: .15 }, s * .034, 1.667, .078); add(new T.SphereGeometry(.0068, 16, 10), '#2a1b12', { roughness: .1 }, s * .034, 1.666, .0865); }
  const dome = new T.SphereGeometry(.13, 36, 20, 0, 6.2832, 0, 1.62).scale(.94, .88, 1.1); add(dome, hat, { side: T.DoubleSide }, 0, 1.702, 0); add(new T.CylinderGeometry(.136, .139, .012, 40).scale(.96, 1, 1.12), hat, {}, 0, 1.701, 0); add(new T.CylinderGeometry(.095, .1, .008, 36).scale(1, 1, .85), hat, {}, 0, 1.694, .085, .16); add(new T.TorusGeometry(.122, .011, 10, 40, Math.PI).scale(1, .9, 1), hat, {}, 0, 1.704, 0).rotation.y = Math.PI / 2;
  if (glasses) { for (const s of [-1, 1]) add(new T.SphereGeometry(.033, 24, 14, 0, 6.2832, 0, 1).rotateX(Math.PI / 2).scale(1, .72, .6), '#15181c', { roughness: .05, metalness: .5 }, s * .036, 1.667, .078); add(new T.CapsuleGeometry(.004, .16, 4, 10).rotateZ(Math.PI / 2), '#15181c', {}, 0, 1.682, .094); for (const s of [-1, 1]) add(new T.CapsuleGeometry(.003, .09, 4, 8).rotateX(Math.PI / 2), '#15181c', {}, s * .084, 1.68, .045); }
  g.traverse(o => { o.castShadow = o.receiveShadow = true; }); return g;
}
