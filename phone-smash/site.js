// The building site. It is modelled once, then photographed into a soft-focus panorama that also lights the phone.
import * as T from 'three';
import { World } from './world.js';
import { person } from './shapes.js';
const R = (() => { let s = 7; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; }; })();

export function noiseTexture(size, paint, repeat = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); paint(g, size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const speckle = (base, dots, n, r0, r1, a = .25) => (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    const x = R(0, s), y = R(0, s), r = R(r0, r1) ** 1.0; g.globalAlpha = R(.04, a); g.fillStyle = dots[i % dots.length];
    for (const dx of [0, -s, s]) if (x + dx > -r && x + dx < s + r) { g.beginPath(); g.ellipse(x + dx, y, r, r * R(.5, 1), R(0, 3), 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
};
export const concreteTexture = rep => noiseTexture(1024, (g, s) => {
  speckle('#a3a099', ['#8d8a83', '#b4b1a9', '#7d7a74', '#c2bfb7'], 2600, 2, 46, .09)(g, s);
  for (let i = 0; i < 9000; i++) { g.globalAlpha = R(.1, .5); g.fillStyle = i % 3 ? '#6f6c67' : '#d0cdc5'; g.fillRect(R(0, s), R(0, s), R(.6, 2), R(.6, 2)); }
  g.globalAlpha = .35; g.strokeStyle = '#6b6863';
  for (let i = 0; i < 5; i++) { let x = R(0, s), y = R(0, s), a = R(0, 6); g.lineWidth = R(.6, 1.4); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 40; k++) { a += R(-.5, .5); x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
}, rep);

// Stops big surfaces looking tiled: the same picture again at two other sizes, in world metres
const varied = (m, fine, wet) => { m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 a=texture2D(map,vMapUv*.137+.31).rgb, b=texture2D(map,vMapUv*.031+.7).rgb; float k=dot(a,vec3(.333)), q=dot(b,vec3(.333)); diffuseColor.rgb*=mix(.72,1.28,smoothstep(.2,.5,k))*mix(.8,1.2,smoothstep(.2,.5,q));
      ${fine ? 'vec3 c=texture2D(map,vMapUv*7.3).rgb; diffuseColor.rgb*=mix(1.,smoothstep(.06,.42,dot(c,vec3(.333)))*.9+.55,1.-smoothstep(2.,12.,length(vViewPosition)));' : ''} }`);
  }; m.customProgramCacheKey = () => 'varied' + !!fine; return m; };

export function buildSite() {
  const V = (x, y, z) => new T.Vector3(x, y, z); const S = new T.Scene(), sun = new T.Vector3(-.55, .62, .42).normalize();
  // Sky with fair-weather clouds
  S.add(new T.Mesh(new T.SphereGeometry(400, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { sun: { value: sun } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
      vec3 c=mix(vec3(.78,.84,.9),vec3(.17,.36,.68),pow(y,.55));
      float s=max(dot(v,sun),0.);
      vec2 p=v.xz/(y+.12)*1.15;float k=smoothstep(.46,.78,fbm(p+3.));float sh=fbm(p*1.0+sun.xz*.25+3.);
      vec3 cl=mix(vec3(1.25,1.22,1.18),vec3(.62,.67,.75),smoothstep(.45,.85,sh));
      c=mix(c,cl,k*smoothstep(.02,.2,v.y)*.92);
      c+=vec3(1.,.82,.55)*(pow(s,8.)*.18+pow(s,90.)*.6)+vec3(60.,52.,40.)*smoothstep(.9992,.9997,s);
      gl_FragColor=vec4(c*1.15,1.);}` })));
  const L = new T.DirectionalLight('#ffe9c9', 3.6); L.position.copy(sun).multiplyScalar(90); L.castShadow = true;
  L.shadow.mapSize.set(4096, 4096); Object.assign(L.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 220 }); L.shadow.bias = -.0006; L.shadow.normalBias = .05;
  const hemi = new T.HemisphereLight('#bcd3f0', '#8a6f52', 1.25); S.add(L, hemi); S.fog = new T.Fog('#c3cedb', 45, 330);

  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .85, ...o });
  const dirtT = noiseTexture(1024, speckle('#94785a', ['#7a6148', '#a98d6c', '#6a533d', '#bba182', '#8a6d4e'], 5200, 1, 34, .2), 26);
  const conT = concreteTexture(1), con = varied(mat('#ffffff', { map: conT, bumpMap: conT, bumpScale: 2 }), 0), steel = mat('#8b9096', { metalness: .7, roughness: .45 }), rust = mat('#7c4a2c'), yellow = mat('#e8a313', { roughness: .5 }), dark = mat('#26282b'), wood = mat('#b98d58'), brick = mat('#ffffff', {
    map: noiseTexture(512, (g, s) => { g.fillStyle = '#b9b0a4'; g.fillRect(0, 0, s, s); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { g.fillStyle = `hsl(${R(10, 20)} ${R(38, 52)}% ${R(36, 48)}%)`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(40,20,10,.16)' : 'rgba(255,230,200,.12)'; g.fillRect(R(0, s), R(0, s), R(1, 3), R(1, 3)); } }, 1) });
  con.userData.scale = 1 / 1.5; brick.userData.scale = 1 / 1.84;
  const B = (w, h, d, x, y, z, m, ry = 0, parent = S) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
  const P = (a, b, r, m, parent = S) => { const v = new T.Vector3().subVectors(b, a), q = new T.Mesh(new T.CylinderGeometry(r, r, v.length(), 10), m); q.position.copy(a).addScaledVector(v, .5); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); q.castShadow = q.receiveShadow = true; q.userData.pipe = [a, b, r]; parent.add(q); return q; };


  // Churned ground with real hollows where the puddles sit, and the slab
  const PUD = [[-5.6, -9, 1.5], [3.3, -13, 1.9], [9.5, -8, 1.2], [-7.4, 1.6, 1.3]], HEAP = [[-2.5, -21, 3, 2.1, '#d6b48e'], [17, -14, 3.6, 2.5, '#d8d2c8'], [-22, -20, 5, 3.2, '#c79e74'], [-9.5, 6.5, 2.2, 1.3, '#a07d58']], SLAB = [-5, 5, -4.2, 4.6];
  const dirtY = (x, z) => { const r = Math.hypot(x, z); let y = (Math.sin(x * .9) * Math.cos(z * .7) * .06 + Math.sin(x * .21 + z * .17) * .16 + Math.sin(x * 3.1 + z * 1.3) * Math.sin(z * 2.7 - x) * .018) * Math.min(1, r / 14 + .12) - .03; for (const [a, b, c] of PUD) { const d = ((x - a) ** 2 + (z - b) ** 2) / c / c; if (d < 4) y = y * Math.min(1, d) - .1 * Math.exp(-d * 1.4); } for (const [x0, w] of [[-3.2, .25], [-1.4, .25], [5.9, .22], [7.7, .22]]) { const q = x - x0 - z * -.06; if (z < -4.5 && Math.abs(q) < w * 1.6) y -= .035 * Math.exp(-((q / w) ** 2)) * (1 + .4 * Math.sin(z * 18)); } return y; };
  const ground = (x, z) => { if (x > SLAB[0] && x < SLAB[1] && z > SLAB[2] && z < SLAB[3]) return .1; let y = dirtY(x, z); for (const [a, b, c, h] of HEAP) { const d = Math.hypot(x - a, z - b) / c; if (d < 1) y = Math.max(y, h * (1 - d) - .1); } return y; };
  const W0 = new World(ground, (x, z) => x > SLAB[0] && x < SLAB[1] && z > SLAB[2] && z < SLAB[3] ? 'concrete' : PUD.some(([a, b, c]) => Math.hypot((x - a), (z - b)) < c * .72) ? 'water' : 'dirt');
  const warp = t => Math.sign(t) * 130 * (.16 * Math.abs(t) + .84 * Math.abs(t) ** 3), gg = new T.PlaneGeometry(2, 2, 300, 300).rotateX(-Math.PI / 2), gp = gg.attributes.position, gu = gg.attributes.uv;
  for (let i = 0; i < gp.count; i++) { const x = warp(gp.getX(i)), z = warp(gp.getZ(i)); gp.setXYZ(i, x, dirtY(x, z) - (x > SLAB[0] + .1 && x < SLAB[1] - .1 && z > SLAB[2] + .1 && z < SLAB[3] - .1 ? .3 : 0), z); gu.setXY(i, x / 4, z / 4); }
  dirtT.repeat.set(1, 1); gg.computeVertexNormals(); const gm = new T.Mesh(gg, varied(mat('#ffffff', { map: dirtT, bumpMap: dirtT, bumpScale: 5 }), 1)); gm.receiveShadow = true; S.add(gm);
  for (const [x, z, r] of PUD) { const q = new T.Mesh(new T.CircleGeometry(r * 1.25, 48).rotateX(-Math.PI / 2), mat('#4a4036', { roughness: .03, metalness: .25, transparent: true, opacity: .86 })); q.position.set(x, -.062, z); q.receiveShadow = true; S.add(q); }
  { const X = (SLAB[0] + SLAB[1]) / 2, Z = (SLAB[2] + SLAB[3]) / 2, w = SLAB[1] - SLAB[0], d = SLAB[3] - SLAB[2], q = B(w, .5, d, X, -.15, Z, con); q.userData.free = 1; for (const x of [-1.7, 1.7]) B(.012, .004, d, x, .1005, Z, mat('#5d5a55'), 0).userData.free = 1; for (const z of [-1.4, 1.6]) B(w, .004, .012, X, .1005, z, mat('#5d5a55'), 0).userData.free = 1; for (const s of [0, 1]) { B(.045, .2, d + .1, SLAB[s] + (s ? .025 : -.025), .005, Z, wood).userData.free = 1; B(w + .1, .2, .045, X, .005, SLAB[2 + s] + (s ? .025 : -.025), wood).userData.free = 1; } }
  // Loose stones underfoot
  { const n = 2600, st = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat('#8d8271', { roughness: .95 }), n), M = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(); for (let i = 0; i < n; i++) { const r = 5 + 24 * R() ** 1.5, a = R(0, 6.283), x = Math.cos(a) * r, z = Math.sin(a) * r, k = R(.006, .034) * (R() < .06 ? 2.2 : 1); q.set(R(-1), R(-1), R(-1), R(-1)).normalize(); M.compose(V(x, x > SLAB[0] && x < SLAB[1] && z > SLAB[2] && z < SLAB[3] ? -1 : ground(x, z) + k * .25, z), q, V(k, k * R(.5, .9), k * R(.7, 1.2))); st.setMatrixAt(i, M); st.setColorAt(i, c.setHSL(R(.06, .1), R(.08, .25), R(.35, .68))); } st.castShadow = st.receiveShadow = true; S.add(st); }

  // Concrete frame going up, with scaffold, mesh, props and starter bars
  const F = new T.Group(); F.position.set(7, 0, -34); F.rotation.y = -.22; S.add(F);
  const W = 24, D = 13, H = 3.5;
  for (let f = 0; f <= 5; f++) {
    B(W + 1, .32, D + 1, 0, f * H, 0, con, 0, F);
    if (f < 5) for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) B(.5, H, .5, -W / 2 + x * W / 5, f * H + H / 2, -D / 2 + z * D / 2, con, 0, F);
    if (f > 2 && f < 5) for (let k = 0; k < 26; k++) { const x = R(-W / 2, W / 2), z = R(-D / 2, D / 2); P(V(x, f * H, z), V(x, f * H + H, z), .04, k % 2 ? rust : steel, F); }
  }
  for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) for (let k = 0; k < 4; k++) { const a = -W / 2 + x * W / 5 + (k % 2 ? .16 : -.16), b = -D / 2 + z * D / 2 + (k > 1 ? .16 : -.16); P(V(a, 5 * H, b), V(a + R(-.04, .04), 5 * H + 1.3, b), .02, rust, F); }
  B(5, 5 * H + 3, 4, -6, (5 * H + 3) / 2, -2.5, con, 0, F);
  for (const [f, x, w] of [[0, -9.6, 4.2], [0, -4.8, 4.2], [1, -9.6, 4.2], [1, 4.8, 4.2], [0, 9.6, 4.2]]) { const q = B(w, H - .4, .22, x, f * H + H / 2, D / 2, brick, 0, F); }
  const mesh = new T.MeshStandardMaterial({ color: '#2f7a5a', transparent: true, opacity: .62, side: T.DoubleSide, roughness: 1 });
  for (let l = 0; l < 7; l++) {
    const y = l * 2.4; B(W * .62, .06, 1.1, W * .19, y + .1, D / 2 + 1.6, wood, 0, F);
    P(V(-W * .12, y + 1.1, D / 2 + 2.15), V(W * .5, y + 1.1, D / 2 + 2.15), .03, steel, F);
    if (l > 0 && l < 5) { const m = new T.Mesh(new T.PlaneGeometry(W * .3, 2.3, 30, 1), mesh); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 + l) * .1); m.position.set(W * .34, y + 1.2, D / 2 + 2.3); m.geometry.computeVertexNormals(); F.add(m); }
  }
  for (let k = 0; k < 9; k++) for (const z of [1, 2.15]) P(V(-W * .12 + k * W * .62 / 8, 0, D / 2 + z), V(-W * .12 + k * W * .62 / 8, 17.5, D / 2 + z), .035, steel, F);
  for (let k = 0; k < 8; k++) P(V(-W * .12 + k * W * .62 / 8, 0, D / 2 + 2.15), V(-W * .12 + (k + 1) * W * .62 / 8, 4.8, D / 2 + 2.15), .025, steel, F);

  // Tower crane
  const C = new T.Group(); C.position.set(-15, 0, -44); C.rotation.y = .55; S.add(C);
  const lattice = (a, b, w, n) => { const ax = V().subVectors(b, a), u = Math.abs(ax.y) > Math.abs(ax.x) ? [V(1, 0, 0), V(0, 0, 1)] : [V(0, 1, 0), V(0, 0, 1)], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => u[0].clone().multiplyScalar(i * w).addScaledVector(u[1], j * w));
    c.forEach(o => P(a.clone().add(o), b.clone().add(o), .085, yellow, C)); for (let i = 0; i < n; i++) c.forEach((o, k) => P(a.clone().addScaledVector(ax, i / n).add(o), a.clone().addScaledVector(ax, (i + 1) / n).add(c[(k + 1) % 4]), .045, yellow, C)); };
  lattice(V(0, 0, 0), V(0, 34, 0), .9, 17); lattice(V(-11, 34.8, 0), V(36, 34.8, 0), .65, 26); B(3, 2.4, 1.8, -10, 33, 0, con, 0, C); B(1.6, 2, 1.7, 1.7, 32.6, 0, mat('#dfe6ea', { roughness: .2 }), 0, C);
  P(V(0, 34, 0), V(0, 41, 0), .3, yellow, C); P(V(0, 41, 0), V(26, 35.4, 0), .05, dark, C); P(V(0, 41, 0), V(-10, 35.4, 0), .05, dark, C); P(V(20, 34, 0), V(20, 17, 0), .04, dark, C); B(3, .3, 1, 20, 16.8, 0, rust, 0, C);

  // Excavator
  const E = new T.Group(); E.position.set(-8.2, 0, -17); E.rotation.y = -.5; S.add(E);
  for (const z of [-1.15, 1.15]) { B(3.8, .75, .55, 0, .45, z, dark, 0, E); for (let k = 0; k < 5; k++) { const w = new T.Mesh(new T.CylinderGeometry(.3, .3, .58, 20).rotateX(Math.PI / 2), steel); w.position.set(-1.4 + k * .7, .4, z); E.add(w); } }
  B(3.4, 1.15, 2.4, -.35, 1.5, 0, yellow, 0, E); B(1.1, .75, 2.2, -1.7, 2.1, 0, dark, 0, E); B(1.4, 1.65, 1.05, .75, 2.75, -.6, mat('#22313b', { roughness: .08 }), 0, E); B(1.5, .12, 1.15, .75, 3.62, -.6, yellow, 0, E);
  const boom = (a, b, w) => { const v = V().subVectors(b, a), q = B(v.length() + .3, w, .42, 0, 0, 0, yellow, 0, E); q.position.copy(a).addScaledVector(v, .5); q.rotation.z = Math.atan2(v.y, v.x); };
  boom(V(1.2, 1.9, .35), V(3.3, 4.6, .35), .62); boom(V(3.3, 4.6, .35), V(5.4, 4.3, .35), .5); boom(V(5.4, 4.3, .35), V(6.1, 1.9, .35), .38); P(V(2, 1.8, .35), V(3.4, 3.9, .35), .09, steel, E); P(V(3.6, 5.1, .35), V(5.4, 4.9, .35), .08, steel, E);
  const bk = new T.Mesh(new T.CylinderGeometry(.62, .62, 1.15, 20, 1, true, 0, Math.PI * 1.15).rotateX(Math.PI / 2), mat('#4a4640', { side: T.DoubleSide, metalness: .5 })); bk.position.set(5.9, 1.35, .35); bk.castShadow = true; E.add(bk);
  const heap = (x, z, r, h, c) => { const g = new T.ConeGeometry(r, h, 40, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * R(.88, 1.1), p.getY(i) + R(-.1, .1), p.getZ(i) * R(.88, 1.1)); g.computeVertexNormals(); const k = varied(mat(c, { map: dirtT, bumpMap: dirtT, bumpScale: 5 }), 1); k.userData.scale = .3; const m = new T.Mesh(g, k); m.position.set(x, h / 2 - .1, z); m.castShadow = m.receiveShadow = true; S.add(m); };
  HEAP.forEach(h => heap(...h));

  // Stacks, cones, barrier, cabin and fence
  for (let i = 0; i < 3; i++) { const x = 3.4 + i * 1.5; B(1.15, .12, 1.15, x, .1, -10.5, wood); B(1, .95, 1, x, .65, -10.5, brick, .03 * i); }
  for (let i = 0; i < 14; i++) P(V(-5.6 + R(-.4, .4), .06 + (i % 3) * .045, -6.5 - R(0, .6)), V(-.6, .06 + (i % 3) * .045, -8.5 - R(0, .6)), .018, rust);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const q = new T.Mesh(new T.CylinderGeometry(.34, .34, 4, 28, 1, true).rotateZ(Math.PI / 2), mat('#a9a59c', { side: T.DoubleSide })); q.position.set(11.5, .38 + r * .6, -10 - i * .7 - r * .35); q.castShadow = q.receiveShadow = true; S.add(q); }
  const orange = mat('#ff5a12', { roughness: .55 }), white = mat('#f3f3ee', { roughness: .4 });
  for (const [x, z] of [[-2, -4.4], [1.9, -5.2], [2.9, -7.6], [-3.6, -6.2], [.4, -9.5], [5.8, -6]]) { const g = new T.Group(); B(.38, .04, .38, 0, .02, 0, dark, 0, g); const cone = (a, b, y0, y1, m) => { const q = new T.Mesh(new T.CylinderGeometry(b, a, y1 - y0, 28), m); q.position.y = (y0 + y1) / 2; q.castShadow = true; g.add(q); }; cone(.145, .1, .04, .28, orange); cone(.1, .074, .28, .42, white); cone(.074, .055, .42, .52, orange); cone(.055, .04, .52, .6, white); cone(.04, .022, .6, .72, orange); g.position.set(x, ground(x, z), z); g.rotation.y = R(0, 3); g.updateMatrixWorld(true); S.add(g); W0.cap(V(x, .1, z), V(x, .75, z), .085, 'wood'); }
  B(6.2, 2.6, 2.6, -13, 1.6, -9, mat('#e9e7e0'), .7); B(6.4, .16, 2.8, -13, 2.95, -9, mat('#23559f'), .7); { const w = B(1.3, .85, 2.66, -13.6, 1.9, -8.5, mat('#2b3b48', { roughness: .08 }), .7); w.castShadow = false; }
  for (let i = 0; i < 26; i++) { const a = -2.7 + i * .19, r = 52; const q = B(9.4, 2.3, .06, Math.sin(a) * r, 1.2, -Math.cos(a) * r, i % 4 == 1 ? mat('#23559f') : mat('#c7ccd0', { metalness: .3 }), -a); }

  // People in hi-vis
  const people = [], man = (x, z, ry, o) => { const g = person(o); g.userData.person = 1; g.position.set(x, ground(x, z) - .005, z); g.rotation.y = ry; g.userData.ry = ry; S.add(g); people.push(g); W0.cap(V(x, .2, z), V(x, 1.72, z), .2, 'person', g); };
  const YL = '#d2ea1e', OR = '#ff6a13'; man(-3, -11, 1.1, { vest: YL, pose: 1, skin: '#a8714e', beard: .55 }); man(-1.9, -11.5, -.9, { vest: OR, pose: 3, skin: '#c99371', hat: '#2459a8' }); man(4.6, -14.5, 2.6, { vest: YL, pose: 1, skin: '#8a5a3c', hair: '#15100d' }); man(2.1, -8.6, -.35, { vest: OR, pose: 2, skin: '#bd8764', beard: .4 }); man(-6.6, -2.2, .9, { vest: OR, pose: 0, skin: '#c48c68', hair: '#5a3a20', beard: .35, hat: '#f2c21b' });

  // Stair tower beside the slab, for dropping things from a height
  const deck = mat('#9aa0a5', { metalness: .55, roughness: .55 }), rail = (x0, z0, x1, z1, y) => { for (const h of [.55, 1.06]) { const q = B(Math.abs(x1 - x0) + .045, .045, Math.abs(z1 - z0) + .045, (x0 + x1) / 2, y + h, (z0 + z1) / 2, yellow); } B(Math.abs(x1 - x0) + .02, .15, Math.abs(z1 - z0) + .02, (x0 + x1) / 2, y + .075, (z0 + z1) / 2, yellow); const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.3)); for (let i = 0; i <= n; i++) B(.045, 1.08, .045, x0 + (x1 - x0) * i / n, y + .54, z0 + (z1 - z0) * i / n, yellow); };
  for (let i = 1; i <= 15; i++) { B(.95, .045, .29, 6.65, .2 * i - .0225 + .0, 2 - .267 * i + .13, deck); B(.95, .045, .29, 8.35, 3 + .2 * i - .0225, -2 + .267 * i - .13, deck); }
  const slope = (x, y, z, s) => { const q = B(.05, .22, 5.02, x, y, z, yellow); q.rotation.x = s * Math.atan2(3, 4); const h = B(.045, .045, 5.02, x, y + 1.0, z, yellow); h.rotation.x = q.rotation.x; for (let i = -2; i <= 2; i++) B(.04, 1.05, .04, x, y + .5 - s * i * .68, z + i * .91, yellow); }; for (const x of [6.14, 7.16]) slope(x, 1.45, 0, 1); for (const x of [7.84, 8.86]) slope(x, 4.45, 0, -1);
  B(4.5, .06, 1.6, 6.65, 2.97, -2.8, deck); B(4.2, .06, 1.5, 6.8, 5.97, 2.75, deck); rail(4.42, -3.58, 8.88, -3.58, 3); rail(4.42, -3.58, 4.42, -2.02, 3); rail(4.42, -2.02, 6.1, -2.02, 3); rail(8.88, -3.58, 8.88, -2.02, 3); rail(7.2, -2.02, 7.8, -2.02, 3); rail(4.72, 3.48, 8.88, 3.48, 6); rail(4.72, 2.02, 4.72, 3.48, 6); rail(4.72, 2.02, 7.8, 2.02, 6); rail(8.88, 2.02, 8.88, 3.48, 6);
  for (const [x, z, h] of [[4.5, -3.5, 3], [8.8, -3.5, 3], [8.8, -2.1, 6], [4.5, -2.1, 3], [4.8, 3.4, 6], [8.8, 3.4, 6], [8.8, 2.1, 6], [4.8, 2.1, 6], [7.5, -2.1, 3], [7.5, 2.1, 6]]) P(V(x, -.1, z), V(x, h, z), .045, steel); P(V(4.8, .2, 3.4), V(8.8, 5.6, 3.4), .025, steel); P(V(4.5, .2, -3.5), V(8.8, 2.8, -3.5), .025, steel); P(V(8.8, .3, 2.1), V(8.8, 5.7, -2.1), .025, steel);

  // Workbench, drums, a steel plate and bricks to hit
  { const x = -3.1, z = 1.6; B(1.9, .045, .75, x, .965, z, wood); for (const a of [-.8, .8]) { for (const b of [-.28, .28]) B(.08, .86, .08, x + a, .52, z + b, wood); B(.06, .08, .6, x + a, .36, z, wood); } B(1.6, .09, .04, x, .88, z + .3, wood); B(.22, .09, .14, x - .72, 1.03, z - .12, steel); B(.05, .12, .2, x - .72, 1.13, z - .02, mat('#2459a8', { metalness: .4, roughness: .45 })); B(.05, .12, .2, x - .64, 1.13, z - .02, mat('#2459a8', { metalness: .4, roughness: .45 })); B(.34, .17, .2, x + .68, 1.07, z + .16, mat('#c8331f', { roughness: .45, metalness: .3 })); B(.3, .02, .03, x + .68, 1.18, z + .16, steel);
    const ex = mat('#7f8489', { metalness: .9, roughness: .4 }); B(1.2, .014, .9, 3.2, .107, 1.9, ex, .25).userData.kind = 'steel';
    for (const [a, b, c] of [[3.9, 3.9, '#2459a8'], [3.2, 4.15, '#2459a8'], [4.4, 3.2, '#b5271c']]) { const q = new T.Mesh(new T.LatheGeometry([[0, 0], [.285, 0], [.295, .02], [.285, .03], [.285, .29], [.3, .3], [.285, .31], [.285, .58], [.3, .59], [.285, .6], [.285, .85], [.295, .87], [.285, .885], [.27, .87], [0, .865]].map(v => new T.Vector2(...v)), 40), mat(c, { roughness: .4, metalness: .35 })); q.position.set(a, .1, b); q.castShadow = q.receiveShadow = true; S.add(q); W0.cap(V(a, .38, b), V(a, .7, b), .29, 'steel'); W0.boxes.push({ c: V(a, .54, b), q: new T.Quaternion(), i: new T.Quaternion(), h: V(.2, .44, .2), r: .55, kind: 'steel', flat: true, top: .98 }); }
    for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) for (let k = 0; k < 2; k++) B(.23, .076, .11, -4.2 + i * .245 + l * .12 + R(-.01, .01), .138 + l * .078, -1.9 + k * .125, mat('#a5543a', { map: null, roughness: .9 }), R(-.05, .05)).userData.kind = 'brick'; }

  // Town and trees beyond the fence, all the way round
  const win = noiseTexture(512, (g, s) => { g.fillStyle = '#dcdcd8'; g.fillRect(0, 0, s, s); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = R(28, 66); g.fillStyle = `hsl(${R(200, 216)} ${R(12, 30)}% ${k}%)`; g.fillRect(x * 64 + 10, y * 64 + 12, 44, 38); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x * 64 + 10, y * 64 + 12, 44, 5); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x * 64, y * 64 + 58, 64, 3); } }), town = ['#b7b2a8', '#9a9fa6', '#c9bba4', '#8c8f96', '#a48873'].map(c => { const m = mat(c, { map: win }); m.userData.scale = 1 / 26; return m; });
  for (let i = 0; i < 90; i++) { const a = R(0, 6.283), r = R(95, 210), h = R(6, 34) * (r > 130 ? 1.4 : .7); const b = B(R(9, 22), h, R(9, 22), Math.sin(a) * r, h / 2, -Math.cos(a) * r, town[i % 5], R(0, 3)); b.castShadow = false; b.userData.free = 1; }
  const leafT = noiseTexture(512, (g, s) => { g.fillStyle = '#3c4a2a'; g.fillRect(0, 0, s, s); for (let i = 0; i < 5200; i++) { const k = i / 5200; g.fillStyle = `hsl(${R(72, 98)} ${R(25, 42)}% ${14 + k * 34 + R(-5, 8)}%)`; g.save(); g.translate(R(0, s), R(0, s)); g.rotate(R(0, 6.3)); g.beginPath(); g.ellipse(0, 0, R(5, 11), R(2, 4), 0, 0, 7); g.fill(); g.restore(); } }), leaf = ['#dfe6c8', '#ffffff', '#c4cfae'].map(c => { const m = mat(c, { roughness: 1, map: leafT, bumpMap: leafT, bumpScale: 12 }); m.userData.scale = .42; return m; }), bark = mat('#5f4c3b', { roughness: 1 });
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + R(-.05, .05), r = R(57, 78), k = R(.85, 1.5), x = Math.sin(a) * r, z = -Math.cos(a) * r; P(V(x, -.3, z), V(x + R(-.4, .4), 4.4 * k, z), .17 * k, bark); for (let j = 0; j < 9; j++) { const g = new T.IcosahedronGeometry(R(.8, 1.75) * k, 4), p = g.attributes.position, o = R(0, 99); for (let v = 0; v < p.count; v++) { const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v), q = 1 + .16 * Math.sin(X * 3.1 + o) * Math.cos(Z * 2.7 + Y * 2) + .12 * Math.sin(Y * 7 + X * 6 + o) * Math.cos(Z * 7.7) + .06 * Math.sin(X * 17 + Z * 13) * Math.sin(Y * 15); p.setXYZ(v, X * q, Y * q * .8, Z * q); } g.computeVertexNormals(); const q = new T.Mesh(g, leaf[(i + j) % 3]), t = R(0, 6.28), d = R(.2, 2) * k; q.position.set(x + Math.cos(t) * d, R(3.6, 6.6) * k, z + Math.sin(t) * d); q.receiveShadow = true; S.add(q); } }
  // Behind you: a finished wall and timber, so reflections are not empty
  B(22, 3.2, .3, 2, 1.6, 12, brick, .1); for (let i = 0; i < 8; i++) B(3.6, .1, .9, -3, .12 + i * .13, 7.4, wood, .3 + R(-.03, .03));
  S.updateMatrixWorld(true); S.traverse(o => { if (!o.isMesh || o.userData.free || o.parent.userData.person || o.isInstancedMesh) return; const k = o.userData.kind || (o.material === con ? 'concrete' : o.material === wood ? 'wood' : o.material === brick ? 'brick' : 'steel'); if (o.userData.pipe) { const [a, b, r] = o.userData.pipe; W0.cap(a.clone().applyMatrix4(o.parent.matrixWorld), b.clone().applyMatrix4(o.parent.matrixWorld), r, 'steel'); } else if (o.geometry.type === 'BoxGeometry' && Math.hypot(o.matrixWorld.elements[12], o.matrixWorld.elements[14]) < 62) W0.box(o, k); });
  // Join everything that shares a material, so the panorama is quick to take
  S.updateMatrixWorld(true); const by = new Map(); S.traverse(o => { if (o.isMesh && !o.parent.userData.person && !o.isInstancedMesh && !o.material.vertexColors && !o.material.isShaderMaterial && !o.material.transparent && o !== gm) { const k = o.material.uuid + o.castShadow; (by.get(k) || by.set(k, []).get(k)).push(o); } });
  for (const l of by.values()) { const sc = l[0].material.userData.scale; if (l.length < 2 && !sc) continue; const gs = l.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld)), g = new T.BufferGeometry();
    if (sc) for (const x of gs) { const p = x.attributes.position, n = x.attributes.normal, u = x.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); b > a && b > c ? u.setXY(i, p.getX(i) * sc, p.getZ(i) * sc) : a > c ? u.setXY(i, p.getZ(i) * sc, p.getY(i) * sc) : u.setXY(i, p.getX(i) * sc, p.getY(i) * sc); } }
    for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(gs.reduce((s, x) => s + x.attributes[n].array.length, 0)); let i = 0; for (const x of gs) { a.set(x.attributes[n].array, i); i += x.attributes[n].array.length; } g.setAttribute(n, new T.BufferAttribute(a, k)); }
    const m = new T.Mesh(g, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = true; l.forEach(o => { o.removeFromParent(); o.geometry.dispose(); }); S.add(m); }
  return { scene: S, sun, world: W0, people, hemi, light: L };
}

// Averages many slightly turned views, which gives real lens blur, into one cube.
export async function photograph(renderer, scene, eye, size = 1024, shots = 28, blur = .0135, onFace = async () => {}) {
  const opt = { type: T.HalfFloatType, generateMipmaps: false };
  const tmp = new T.WebGLRenderTarget(size, size, { ...opt, samples: 4 }), sum = new T.WebGLRenderTarget(size, size, opt), out = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const cube = new T.CubeCamera(.1, 600, out); cube.coordinateSystem = renderer.coordinateSystem; cube.updateCoordinateSystem();
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(40.))*k,1.);}', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, toneMapped: false }));
  q.frustumCulled = false; const qs = new T.Scene(); qs.add(q); const oc = new T.OrthographicCamera(), ac = renderer.autoClear;
  scene.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
  for (let f = 0; f < 6; f++) {
    const c = cube.children[f], base = c.quaternion.clone(); c.position.copy(eye); renderer.setRenderTarget(sum); renderer.setClearColor(0, 1); renderer.clear();
    for (let i = 0; i < shots; i++) {
      const r = blur * Math.sqrt((i + .5) / shots), a = i * 2.39996; c.quaternion.copy(base).multiply(new T.Quaternion().setFromEuler(new T.Euler(r * Math.cos(a), r * Math.sin(a), 0))); c.updateMatrixWorld(true);
      renderer.autoClear = true; renderer.setRenderTarget(tmp); renderer.render(scene, c); renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = false; q.material.uniforms.t.value = tmp.texture; q.material.uniforms.k.value = 1 / shots; renderer.setRenderTarget(sum); renderer.render(qs, oc);
    }
    renderer.setRenderTarget(null); await onFace(f);
    out.texture.generateMipmaps = f === 5; q.material.uniforms.t.value = sum.texture; q.material.uniforms.k.value = 1; renderer.setRenderTarget(out, f); renderer.clear(); renderer.render(qs, oc);
  }
  renderer.setRenderTarget(null); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = true; tmp.dispose(); sum.dispose();
  return out;
}
