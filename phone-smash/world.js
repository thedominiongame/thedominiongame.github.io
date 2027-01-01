// What you can stand on and hit: boxes, pipes and the ground, plus rigid bodies that fall against them.
import * as T from 'three';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const HARD = { concrete: 1, brick: .95, steel: 1.05, wood: .62, dirt: .3, water: .08, person: .3 };
export class World {
  constructor(ground, kindAt) { this.ground = ground; this.kindAt = kindAt; this.boxes = []; this.caps = []; }
  box(mesh, kind) { // from an upright or tilted BoxGeometry mesh
    const s = mesh.geometry.parameters, c = V(), q = new T.Quaternion(), k = V(); mesh.matrixWorld.decompose(c, q, k); const h = V(s.width * k.x / 2, s.height * k.y / 2, s.depth * k.z / 2), up = V(0, 1, 0).applyQuaternion(q);
    this.boxes.push({ c, q, i: q.clone().invert(), h, r: h.length(), kind, flat: up.y > .985, top: c.y + h.y });
  }
  cap(a, b, r, kind, who) { this.caps.push({ a, b, r, kind, who, c: a.clone().add(b).multiplyScalar(.5), R: a.distanceTo(b) / 2 + r }); }
  near(p, r) { return { b: this.boxes.filter(o => o.c.distanceTo(p) < o.r + r), c: this.caps.filter(o => o.c.distanceTo(p) < o.R + r) }; }
  hit(p, L, out) { // deepest overlap of a point; returns depth
    let d = 0; const g = this.ground(p.x, p.z); if (p.y < g) { d = g - p.y; out.n.set(this.ground(p.x - .03, p.z) - this.ground(p.x + .03, p.z), .06, this.ground(p.x, p.z - .03) - this.ground(p.x, p.z + .03)).normalize(); out.kind = this.kindAt(p.x, p.z); out.who = null; }
    for (const o of L.b) { t.copy(p).sub(o.c).applyQuaternion(o.i); const x = o.h.x - Math.abs(t.x), y = o.h.y - Math.abs(t.y), z = o.h.z - Math.abs(t.z); if (x <= 0 || y <= 0 || z <= 0) continue; const m = Math.min(x, y, z); if (m <= d && d) continue; d = m; (m === y ? out.n.set(0, Math.sign(t.y), 0) : m === x ? out.n.set(Math.sign(t.x), 0, 0) : out.n.set(0, 0, Math.sign(t.z))).applyQuaternion(o.q); out.kind = o.kind; out.who = null; }
    for (const o of L.c) { t.copy(o.b).sub(o.a); const k = T.MathUtils.clamp(u.copy(p).sub(o.a).dot(t) / t.lengthSq(), 0, 1); t.multiplyScalar(k).add(o.a); u.copy(p).sub(t); const l = u.length(), m = o.r - l; if (m <= d) continue; d = m; out.n.copy(u).divideScalar(l || 1); out.kind = o.kind; out.who = o.who; }
    return d;
  }
  floor(x, z, y) { let g = this.ground(x, z); for (const o of this.boxes) { if (!o.flat || o.top > y || o.top < g || Math.abs(x - o.c.x) > o.r || Math.abs(z - o.c.z) > o.r) continue; t.set(x - o.c.x, 0, z - o.c.z).applyQuaternion(o.i); if (Math.abs(t.x) < o.h.x && Math.abs(t.z) < o.h.z) g = o.top; } return g; }
  // Keeps a standing person out of walls
  shove(p, feet) {
    const L = this.near(V(p.x, feet + 1, p.z), 1.6); for (let k = 0; k < 2; k++) for (const h of [.76, 1.15, 1.6]) { const r = .27;
      for (const o of L.b) { t.set(p.x - o.c.x, feet + h - o.c.y, p.z - o.c.z).applyQuaternion(o.i); u.set(T.MathUtils.clamp(t.x, -o.h.x, o.h.x), T.MathUtils.clamp(t.y, -o.h.y, o.h.y), T.MathUtils.clamp(t.z, -o.h.z, o.h.z)); t.sub(u); let l = t.length(); if (l >= r) continue; if (l < 1e-5) { t.set(p.x - o.c.x, 0, p.z - o.c.z); l = 0; } else t.applyQuaternion(o.q); t.y = 0; const m = t.length(); if (m < 1e-4) continue; p.addScaledVector(t, (r - l) / m); }
      for (const o of L.c) { if (o.r < .012) continue; t.copy(o.b).sub(o.a); const P = V(p.x, feet + h, p.z), k = T.MathUtils.clamp(u.copy(P).sub(o.a).dot(t) / t.lengthSq(), 0, 1); t.multiplyScalar(k).add(o.a); u.copy(P).sub(t); const l = u.length(), R = r + o.r; if (l >= R) continue; u.y = 0; const m = u.length(); if (m > 1e-4) p.addScaledVector(u, (R - l) / m); } }
  }
  ray(o, d, max) { let s = 0, p = V(), h = { n: V(0, 1, 0) }; const L = this.near(o.clone().addScaledVector(d, max / 2), max / 2 + .2); while (s < max) { s += .025; p.copy(o).addScaledVector(d, s); if (this.hit(p, L, h) > 0) return { p: p.clone(), n: h.n.clone(), kind: h.kind, who: h.who, d: s }; } return null; }
}
const t = V(), u = V();
// A box with rounded corners. Sizes in metres, x = centre of mass.
export class Body {
  constructor(half, m, { e = .3, mu = .45, pts } = {}) {
    this.x = V(); this.q = new T.Quaternion(); this.v = V(); this.w = V(); this.half = half; this.m = m; this.e = e; this.mu = mu; this.still = 0; this.asleep = false; this.hits = [];
    const [a, b, c] = half; this.I = [b * b + c * c, a * a + c * c, a * a + b * b].map(v => 3 / (m * v)); this.pts = pts || [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => V(i * a, j * b, k * c)))); this.R = Math.hypot(a, b, c);
  }
  step(dt, world, fine = .0008) {
    const N = Math.max(1, Math.ceil(dt / fine)), h = dt / N, qi = new T.Quaternion(), r = V(), U = V(), T1 = V(), J = V(), P = V(), A = V(), B = V(), dq = new T.Quaternion(), out = { n: V(0, 1, 0), kind: 'concrete' }, L = world.near(this.x, this.R + this.v.length() * dt + .05); let touch = false, soft = 1;
    const inv = a => { a.applyQuaternion(qi); a.x *= this.I[0]; a.y *= this.I[1]; a.z *= this.I[2]; return a.applyQuaternion(this.q); };
    for (let s = 0; s < N; s++) {
      this.v.y -= 9.81 * h; this.x.addScaledVector(this.v, h); const wl = this.w.length(); if (wl > 1e-6) this.q.premultiply(dq.setFromAxisAngle(A.copy(this.w).divideScalar(wl), wl * h)).normalize(); qi.copy(this.q).invert(); let deep = 0; const dn = B.set(0, 1, 0).clone();
      if (this.x.y - this.R > world.ground(this.x.x, this.x.z) + .3 && !L.b.length && !L.c.length) continue;
      for (const c of this.pts) {
        r.copy(c).applyQuaternion(this.q); P.copy(this.x).add(r); const d = world.hit(P, L, out); if (d <= 0) continue; touch = true; if (d > deep) { deep = d; dn.copy(out.n); } soft = HARD[out.kind] ?? 1;
        U.crossVectors(this.w, r).add(this.v); const vn = -U.dot(out.n); if (vn <= 0) continue; const k = 1 / this.m + A.crossVectors(inv(B.crossVectors(r, out.n)), r).dot(out.n), e = vn > .35 ? this.e * Math.min(1, soft * 1.05) : 0, j = (1 + e) * vn / k;
        T1.copy(U).addScaledVector(out.n, vn).negate(); const sl = T1.length(); if (sl > 1e-5) T1.divideScalar(sl); J.copy(out.n).multiplyScalar(j).addScaledVector(T1, Math.min((this.mu + (1 - soft) * .3) * j, sl * this.m * .4)); this.v.addScaledVector(J, 1 / this.m); this.w.add(inv(B.crossVectors(r, J)));
        if (vn > .5) this.hits.push({ c, vn, sl, at: P.clone(), n: out.n.clone(), kind: out.kind, who: out.who });
      }
      if (deep > .0004) this.x.addScaledVector(dn, Math.min(deep * .3, .004)); if (deep > 0) { const f = 1 + (1 - soft) * 2; this.w.multiplyScalar(1 - 3.5 * h * f); this.v.x *= 1 - 2 * h * f; this.v.z *= 1 - 2 * h * f; }
    }
    this.still = touch && this.v.length() < .09 && this.w.length() < .7 ? this.still + dt : 0; if (this.still > .3) this.asleep = true;
  }
}
