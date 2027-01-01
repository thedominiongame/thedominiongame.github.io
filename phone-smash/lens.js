// The picture after the scene is drawn: soft corner shading, motion blur and film grain. Also the phone's own camera.
import * as T from 'three';
const quadV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', half = { type: T.HalfFloatType };
const pass = (fs, un, o) => new T.ShaderMaterial({ uniforms: un, vertexShader: quadV, fragmentShader: fs, depthTest: false, depthWrite: false, ...o });
export class Lens {
  constructor(R) {
    this.R = R; this.s = new T.Scene(); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q); this.c = new T.OrthographicCamera(); this.ao = 1; this.add = null;
    this.mAO = pass(`varying vec2 u;uniform sampler2D d;uniform mat4 P,I;uniform vec2 px;
      vec3 at(vec2 q){vec4 v=I*vec4(q*2.-1.,texture2D(d,q).r*2.-1.,1.);return v.xyz/v.w;}
      void main(){float z=texture2D(d,u).r;if(z>.99999){gl_FragColor=vec4(1.);return;}vec3 p=at(u),a=at(u+vec2(px.x,0.))-p,b=p-at(u-vec2(px.x,0.)),c=at(u+vec2(0.,px.y))-p,e=p-at(u-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));float R=clamp(-p.z*.12,.05,.55),g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
      float r=min(R*P[1][1]*.5/-p.z,.16);for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,t=g+float(i)*2.4;vec2 s=u+vec2(cos(t)*px.x/px.y,sin(t))*r*k;vec3 v=at(s)-p;float l=dot(v,v);o+=max(0.,dot(v,n)-.004*-p.z-.002)/(sqrt(l)+1e-4)*smoothstep(1.,.2,l/(R*R));}
      gl_FragColor=vec4(vec3(clamp(1.-o/12.*1.9,0.,1.)),1.);}`, { d: { value: null }, P: { value: new T.Matrix4() }, I: { value: new T.Matrix4() }, px: { value: new T.Vector2() } });
    this.mAdd = pass('varying vec2 u;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(30.))*k,1.);}', { t: { value: null }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, toneMapped: false });
    this.mOut = pass(`varying vec2 u;uniform sampler2D t,o,d;uniform vec2 px;uniform float ao,seed;
      void main(){vec2 c=u-.5;vec3 k=texture2D(t,u).rgb;k.r=texture2D(t,u-c*.0011*dot(c,c)*4.).r;k.b=texture2D(t,u+c*.0011*dot(c,c)*4.).b;float a=0.;if(ao>0.){for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture2D(o,u+(vec2(i,j)-1.5)*px).r;a=mix(1.,a/16.,ao);k*=mix(vec3(a),vec3(1.),vec3(.06,.03,0.)*(1.-a));}
      gl_FragColor=vec4(k,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float g=fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453);gl_FragColor.rgb+=(g-.5)*.022;}`, { t: { value: null }, o: { value: null }, d: { value: null }, px: { value: new T.Vector2() }, ao: { value: 1 }, seed: { value: 0 } });
    // What the phone's own camera sees, as a finished picture
    this.mCam = pass(`varying vec2 u;uniform sampler2D t,k;uniform float seed,soft,broke,asp;
      void main(){vec2 q=u;float c=0.;if(broke>0.){vec4 w=texture2D(k,u);c=w.b*min(broke,1.);q+=(w.rg-.502)*.12*min(broke,1.);}
      vec3 s=texture2D(t,q).rgb;if(soft>0.||broke>1.){float r=soft*.004+max(0.,broke-1.)*.01;for(int i=0;i<8;i++){float a=float(i)*.785;s+=texture2D(t,q+vec2(cos(a),sin(a)*asp)*r).rgb;}s/=9.;}
      s*=.95;s=clamp((s*(2.51*s+.03))/(s*(2.43*s+.59)+.14),0.,1.);s=pow(s,vec3(1./2.2));s=mix(vec3(dot(s,vec3(.3,.6,.1))),s,1.12);vec2 v=u-.5;s*=1.-dot(v,v)*.35;s=mix(s,vec3(.8,.84,.86),c*.55);
      s+=(fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5)*(.02+soft*.05);gl_FragColor=vec4(s,1.);}`, { t: { value: null }, k: { value: null }, seed: { value: 0 }, soft: { value: 0 }, broke: { value: 0 }, asp: { value: .75 } }, { toneMapped: false });
  }
  size(w, h, samples) {
    for (const k of ['A', 'B', 'O']) this[k]?.dispose(); this.w = w; this.h = h; const z = new T.DepthTexture(w, h, T.UnsignedIntType); this.A = new T.WebGLRenderTarget(w, h, { ...half, samples, depthTexture: z }); this.B = new T.WebGLRenderTarget(w, h, { ...half, depthBuffer: false });
    const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.O = new T.WebGLRenderTarget(a, b, { depthBuffer: false }); this.mAO.uniforms.px.value.set(1 / a, 1 / b); this.mOut.uniforms.px.value.set(1 / a, 1 / b);
  }
  quad(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.s, this.c); }
  draw(S, cam, n = 1, pose) {
    const R = this.R; let src = this.A;
    if (n < 2) { R.setRenderTarget(this.A); R.render(S, cam); }
    else { const ac = R.autoClear; R.setRenderTarget(this.B); R.setClearColor(0, 1); R.clear(); for (let i = 0; i < n; i++) { pose((i + .5) / n); R.autoClear = true; R.setRenderTarget(this.A); R.render(S, cam); R.autoClear = false; this.mAdd.uniforms.t.value = this.A.texture; this.mAdd.uniforms.k.value = 1 / n; this.quad(this.mAdd, this.B); } R.autoClear = ac; src = this.B; }
    const o = this.mOut.uniforms; if (this.ao > 0) { const a = this.mAO.uniforms; a.d.value = this.A.depthTexture; a.P.value.copy(cam.projectionMatrix); a.I.value.copy(cam.projectionMatrixInverse); this.quad(this.mAO, this.O); }
    o.t.value = src.texture; o.o.value = this.O.texture; o.ao.value = this.ao; o.seed.value = Math.random() * 99; this.quad(this.mOut, null);
  }
  // Renders the phone camera's view into target `to`
  shoot(S, cam, to, { soft = 0, broke = 0, crack } = {}) {
    const k = to.width + 'x' + to.height; this.raw ||= {}; const A = this.raw[k] ||= new T.WebGLRenderTarget(to.width, to.height, { ...half, samples: 4 }); this.R.setRenderTarget(A); this.R.render(S, cam);
    const u = this.mCam.uniforms; u.t.value = A.texture; u.k.value = crack; u.soft.value = soft; u.broke.value = broke; u.seed.value = Math.random() * 99; u.asp.value = to.width / to.height; this.quad(this.mCam, to); this.R.setRenderTarget(null);
  }
}
