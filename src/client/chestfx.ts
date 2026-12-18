// 0.9.9.9.9.9 (round 14): what shines in the chest's scene (chest3d.ts): the picture's last step (bloom, rays of light, the film's
// colours), candle flames, lightning, cracks, sparks and the light that stands out of the open chest. Shaders only, no pictures.
import * as THREE from 'three';

export const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n2(p)*.5+n2(p*2.03+7.)*.25+n2(p*4.01+3.)*.125+n2(p*8.+1.)*.0625; }`;
const FULL = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;
export const u = <T>(value: T) => ({ value });

// ── the last step of the picture ──
export class Post {
  readonly scene: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private last: THREE.ShaderMaterial;
  readonly at: Record<string, { value: any }>;
  constructor(private r: THREE.WebGLRenderer, lite: boolean) {
    const rt = (samples = 0, depth = false) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, generateMipmaps: false });
    this.scene = rt(4, true);
    for (let i = 0; i < (lite ? 5 : 6); i++) this.mips.push(rt());
    const mat = (fragmentShader: string, uniforms: Record<string, { value: any }>, o: object = {}) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    // (thirteen looks at the picture above: Jimenez' filter, steady when something small and bright moves)
    this.down = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(float x,float y){ return min(texture2D(t,v+vec2(x,y)*px).rgb,vec3(40.)); }
      void main(){ vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.),j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
        vec3 o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
        if(first>.5){ float l=max(o.r,max(o.g,o.b)); o*=smoothstep(.75,2.4,l)/(1.+l*.045); } // (only what shines: the shadows stay deep)
        gl_FragColor=vec4(o,1.); }`, { t: u(null), px: u(new THREE.Vector2()), first: u(0) });
    this.up = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 px;
      vec3 s(float x,float y){ return texture2D(t,v+vec2(x,y)*px).rgb; }
      void main(){ gl_FragColor=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.,1.); }`, { t: u(null), px: u(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.at = { a: u(null), b: u(null), c: u(null), bloom: u(0.5), shaft: u(0), from: u(new THREE.Vector2(0.5, 0.5)), flash: u(new THREE.Color(0, 0, 0)), dark: u(0), split: u(0), time: u(0), ratio: u(1) };
    this.last = mat(`varying vec2 v; uniform sampler2D a,b,c; uniform float bloom,shaft,dark,split,time,ratio; uniform vec2 from; uniform vec3 flash;
      ${NOISE}
      void main(){
        vec2 q=v-.5; vec3 o;
        if(split>.0005){ vec2 d=q*dot(q,q)*split; o=vec3(texture2D(a,v+d).r,texture2D(a,v).g,texture2D(a,v-d).b); } else o=texture2D(a,v).rgb;
        vec3 g=texture2D(b,v).rgb/${lite ? '5.' : '6.'}; o+=g*bloom;
        if(shaft>.001){ vec2 p=v, st=(from-v)/${lite ? '14.' : '24.'}; float w=1.; vec3 s=vec3(0.); p+=st*h21(gl_FragCoord.xy+fract(time)*61.); for(int i=0;i<${lite ? 14 : 24};i++){ s+=max(texture2D(c,p).rgb-.55,0.)*w; w*=${lite ? '.86' : '.915'}; p+=st; } o+=s*shaft*${lite ? '.05' : '.032'}; }
        o+=flash;
        o*=1.-dot(q*vec2(1.,.9),q)*(.62+dark*.8); o*=1.-dark*.35;
        gl_FragColor=vec4(o,1.);
        #include <tonemapping_fragment>
        { vec3 z=gl_FragColor.rgb; gl_FragColor.rgb=max(vec3(0.),mix(vec3(dot(z,vec3(.2126,.7152,.0722))),z,1.26)); } // (AgX pales what is bright: the prize's colour must stay)
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h21(gl_FragCoord.xy+fract(time)*37.)-.5)/200.;
      }`, this.at, { toneMapped: true });
    this.quad.frustumCulled = false;
  }
  size(w: number, h: number) {
    this.scene.setSize(w, h); this.at.ratio.value = w / h;
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam); }
  render(sc: THREE.Scene, cam: THREE.Camera) {
    const r = this.r, auto = r.autoClear;
    r.autoClear = true; r.setRenderTarget(this.scene); r.render(sc, cam);
    let from = this.scene;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = from.texture; this.down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, m); from = m; });
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.mips[i - 1]); }
    r.autoClear = true;
    this.at.a.value = this.scene.texture; this.at.b.value = this.mips[0].texture; this.at.c.value = this.mips[1].texture;
    this.pass(this.last, null);
    r.autoClear = auto;
  }
  dispose() { this.scene.dispose(); this.mips.forEach((m) => m.dispose()); this.down.dispose(); this.up.dispose(); this.last.dispose(); this.quad.geometry.dispose(); }
}

/** quads that always face the eye, one for each place */
function many(places: number[][], extra?: number[][]): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2);
  g.index = p.index; g.setAttribute('position', p.attributes.position);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4));
  if (extra) g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(extra.flat()), 3));
  g.instanceCount = places.length;
  return g;
}

// ── candle flames ──
export function flames(places: number[][]): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { t: u(0), k: u(1), wind: u(0) },
    vertexShader: `attribute vec4 aP; uniform float t,wind; varying vec2 q; varying float s; void main(){ q=position.xy; s=fract(dot(aP.xyz,vec3(12.9,78.2,37.7)));
      vec4 c=viewMatrix*vec4(aP.xyz,1.); float up=position.y*.5+.5; float away=sign(aP.x)*wind;
      c.xy+=vec2(position.x*.034+up*up*(sin(t*(5.+s*3.)+s*40.)*.006+away*.05), up*.098*(1.+sin(t*(7.+s*5.)+s*9.)*.09)*(1.-abs(wind)*.45)-.006)*aP.w; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float t,k; varying vec2 q; varying float s; ${NOISE}
      void main(){ float y=q.y*.5+.5; y=clamp(y,0.,1.); float w=.62*pow(y+.02,.42)*pow(1.-y,.62)*1.9; w*=1.+.16*(n2(vec2(s*30.,y*2.4-t*3.4))-.5);
        float d=abs(q.x)/max(w,.001); float f=smoothstep(1.,.35,d)*smoothstep(0.,.10,y); float core=smoothstep(.75,.0,d)*smoothstep(.95,.25,y);
        vec3 c=mix(vec3(1.,.30,.05),vec3(1.,.66,.22),core)*f*3.2+vec3(1.,.86,.55)*core*5.; c=mix(c,vec3(.10,.22,1.)*f*1.6,smoothstep(.20,.02,y)*.85); gl_FragColor=vec4(c*k,1.); }` });
  const x = new THREE.Mesh(many(places), m); x.frustumCulled = false; x.renderOrder = 4; return x;
}
/** soft balls of light: round the lanterns, the cauldron, the crystal */
export function glows(places: number[][], colours: number[][]): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { t: u(0), k: u(1) },
    vertexShader: 'attribute vec4 aP; attribute vec3 aC; varying vec2 q; varying vec3 c; varying float s; void main(){ q=position.xy; c=aC; s=aP.x*7.; vec4 e=viewMatrix*vec4(aP.xyz,1.); e.xyz+=normalize(-e.xyz)*aP.w*.5; e.xy+=position.xy*aP.w*1.5; gl_Position=projectionMatrix*e; }',
    fragmentShader: 'uniform float t,k; varying vec2 q; varying vec3 c; varying float s; void main(){ float d=length(q); float a=max(0.,exp(-d*d*5.5)-.0041)*.16*(1.+.07*sin(t*6.+s)+.05*sin(t*11.3+s*2.)); gl_FragColor=vec4(c*a*k,1.); }' });
  const x = new THREE.Mesh(many(places, colours), m); x.frustumCulled = false; x.renderOrder = 3; return x;
}

// ── dust in the air: hardly moving, lit by the moon or the candles ──
export function motes(n: number): THREE.Points {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 4.6, 0.15 + Math.random() * 2.9, -1.9 + Math.random() * 5], i * 3); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { t: u(0), k: u(1), px: u(1), pull: u(0), tint: u(new THREE.Color(1, 0.8, 0.55)) },
    vertexShader: `attribute float s; uniform float t,px,pull; varying float a; varying float b;
      void main(){ vec3 p=position; p+=vec3(sin(t*.21+s*50.),sin(t*.17+s*90.)*.8,cos(t*.19+s*70.))*.16; p.y=mod(p.y+t*.02*(.4+s),3.2);
        vec3 c=vec3(0.,.62,0.); p=mix(p,c+(p-c)*.35,pull*smoothstep(2.4,.3,distance(p,c)));
        float shaft=smoothstep(.95,.45,length(vec2(p.x,(p.y-(2.30-(p.z+2.35)*.7535))*.8))); b=shaft; a=(.16+shaft*.75)*(.55+.45*sin(t*(.6+s)+s*44.));
        vec4 e=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; gl_PointSize=px*(.0055+.007*s*s)/max(.4,-e.z); a*=smoothstep(.5,1.2,-e.z); }`,
    fragmentShader: 'uniform float k; uniform vec3 tint; varying float a,b; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=pow(max(0.,1.-d),1.6); gl_FragColor=vec4(mix(tint,vec3(.62,.76,1.),b)*f*a*k*1.5,1.); }' });
  const x = new THREE.Points(g, m); x.frustumCulled = false; x.renderOrder = 5; return x;
}

/** the night in the window: clouds going by, stars, the moon (it covers the one in the painted light, which is coarse) */
export function sky(): THREE.Mesh {
  const x = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.4), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { t: u(0), k: u(1) }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t,k; ${NOISE} void main(){ vec2 m=v-vec2(.36,.42); float d=length(m); float c=fbm(v*vec2(1.5,2.6)+vec2(t*.014,0.)); float c2=fbm(v*vec2(3.,5.)+vec2(t*.022,4.));
      vec3 o=mix(vec3(.004,.007,.034),vec3(.016,.030,.115),smoothstep(-1.1,1.1,-v.y)); vec2 g=v*13.; vec2 i=floor(g); float s=h21(i); vec2 p=fract(g)-.5-(vec2(h21(i+3.),h21(i+8.))-.5)*.7; o+=step(.80,s)*smoothstep(.07,.0,length(p))*(.5+.5*sin(t*(1.+s*3.)+s*80.))*vec3(.9,1.,1.4)*(s-.72)*2.6;
      float cloud=smoothstep(.40,.78,c*.7+c2*.4); o=mix(o,vec3(.035,.052,.14)*(.5+3.2*exp(-d*2.4)),cloud*.75); o+=vec3(.30,.40,.85)*exp(-d*4.2)*.20;
      float disc=smoothstep(.272,.262,d); vec3 mo=vec3(1.,.97,.90)*(1.15-.50*fbm(m*7.+2.)-.25*smoothstep(.1,.27,d)); o=mix(o,mo*3.0,disc*(1.-cloud*.55)); gl_FragColor=vec4(o*k,1.); }` }));
  x.position.set(0, 2.5, -3.2); return x;
}

/** the moonlight through the round window, down across the chest */
export function moonShaft(): THREE.Mesh {
  const R = 0.86, N = 40, L = 3.3, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const rings = 7, nor: number[] = [];
  for (let j = 0; j < rings; j++) { // (shells, one in the other, each thinnest at its edge: soft from any side)
    const r = R * (1.06 - j * 0.14), b = pos.length / 3;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; for (const k of [0, 1]) { pos.push(Math.cos(a) * r, 2.30 + Math.sin(a) * r - k * L * 0.7535, -2.22 + k * L); uv.push(i / N, k); nor.push(Math.cos(a), Math.sin(a), Math.sin(a) * 0.7535); } }
    for (let i = 0; i < N; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { t: u(0), k: u(1) }, vertexShader: 'varying vec2 v; varying vec3 n,e; void main(){ v=uv; n=normal; e=cameraPosition-position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; varying vec3 n,e; uniform float t,k; ${NOISE} void main(){ float a=v.x*6.2832; float s=.45+.8*n2(vec2(cos(a)*2.1+t*.03,sin(a)*2.1)); float f=smoothstep(0.,.10,v.y)*pow(max(0.,1.-v.y),1.35); float q=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(.42,.58,1.)*s*f*q*q*.030*k,1.); }` });
  const x = new THREE.Mesh(g, m); x.renderOrder = 3; return x;
}

// ── lightning ──
/** one strike: a bolt with its branches, drawn anew many times a second while it lives */
export class Bolt {
  private static SEG = 420;
  readonly mesh: THREE.Mesh;
  private pos: Float32Array; private side: Float32Array; private n = 0; private at: Record<string, { value: any }>;
  constructor() {
    const S = Bolt.SEG, g = new THREE.BufferGeometry(), idx: number[] = [];
    this.pos = new Float32Array(S * 12); this.side = new Float32Array(S * 8);
    for (let i = 0; i < S; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('q', new THREE.BufferAttribute(this.side, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.at = { k: u(0), c: u(new THREE.Color()) };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: this.at, vertexShader: 'attribute vec2 q; varying vec2 v; void main(){ v=q; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float x=abs(v.x); float core=smoothstep(.13,.03,x), h=exp(-x*x*8.)*(1.-smoothstep(.7,1.,x)); gl_FragColor=vec4((mix(c,vec3(1.),.6)*core*11.+c*h*3.0)*k*v.y,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
  set(k: number, c: THREE.Color) { this.mesh.visible = k > 0.01; this.at.k.value = k; this.at.c.value.copy(c); }
  private quad(a: THREE.Vector3, b: THREE.Vector3, w0: number, w1: number, l: number, eye: THREE.Vector3) {
    if (this.n >= Bolt.SEG) return;
    const d = T1.subVectors(b, a), s = T2.subVectors(eye, a).cross(d).normalize(), i = this.n++;
    this.pos.set([a.x - s.x * w0, a.y - s.y * w0, a.z - s.z * w0, a.x + s.x * w0, a.y + s.y * w0, a.z + s.z * w0, b.x - s.x * w1, b.y - s.y * w1, b.z - s.z * w1, b.x + s.x * w1, b.y + s.y * w1, b.z + s.z * w1], i * 12);
    this.side.set([-1, l, 1, l, -1, l, 1, l], i * 8);
  }
  private line(a: THREE.Vector3, b: THREE.Vector3, rough: number, w: number, l: number, eye: THREE.Vector3, deep: number) {
    let pts = [a.clone(), b.clone()], r = a.distanceTo(b) * rough;
    const times = deep === 0 ? 6 : deep === 1 ? 5 : 4;
    for (let k = 0; k < times; k++) {
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) { const m = pts[i - 1].clone().lerp(pts[i], 0.42 + Math.random() * 0.16); m.x += (Math.random() - 0.5) * r; m.y += (Math.random() - 0.5) * r; m.z += (Math.random() - 0.5) * r * 0.7; out.push(m, pts[i]); }
      pts = out; r *= 0.54;
    }
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n, t = deep ? 1 : 0.35; this.quad(pts[i], pts[i + 1], w * (1 - f * t), w * (1 - g * t), l * (deep ? 1 - f * 0.75 : 1), eye); }
    if (deep < 2) for (let i = 0, k = deep ? 1 : 5; i < k; i++) {
      const at = Math.floor(n * (0.12 + Math.random() * 0.72)), p = pts[at], len = a.distanceTo(b) * (0.22 + Math.random() * 0.26), d = b.clone().sub(a).normalize();
      d.x += (Math.random() - 0.5) * 1.7; d.y += (Math.random() - 0.4) * 1.1; d.z += (Math.random() - 0.5) * 1.1;
      this.line(p, p.clone().addScaledVector(d.normalize(), len), 0.24, w * 0.46, l * 0.55, eye, deep + 1);
    }
  }
  /** drawn anew: from → to, w wide */
  strike(from: THREE.Vector3, to: THREE.Vector3, w: number, eye: THREE.Vector3) {
    this.n = 0; this.line(from, to, 0.17, w, 1, eye, 0);
    const g = this.mesh.geometry; g.setDrawRange(0, this.n * 6); g.attributes.position.needsUpdate = true; g.attributes.q.needsUpdate = true;
  }
}
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3();

// ── a crack the light comes through ──
let crackMap: THREE.Texture | null = null;
/** the cracks: the picture's red is how far from the middle they start to glow, green the line itself */
export function crackTexture(): THREE.Texture {
  if (crackMap) return crackMap;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.lineJoin = 'round';
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const go = (x: number, y: number, a: number, len: number, w: number) => {
    let l = 0;
    while (l < len && w > 0.5) {
      const st = 12 + rnd() * 24, b = a + (rnd() - 0.5) * 1.15, x1 = x + Math.cos(b) * st, y1 = y + Math.sin(b) * st;
      const f = Math.min(1, Math.hypot(x1 - S / 2, y1 - S / 2) / (S * 0.48));
      g.strokeStyle = `rgb(${Math.round(f * 255)},255,0)`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
      if (rnd() < 0.34) go(x1, y1, b + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), (len - l) * 0.5, w * 0.6);
      x = x1; y = y1; l += st; w *= 0.93;
    }
  };
  for (let i = 0; i < 9; i++) go(S / 2, S / 2, (i / 9) * Math.PI * 2 + rnd() * 0.4, S * (0.26 + rnd() * 0.22), 8 + rnd() * 4);
  crackMap = new THREE.CanvasTexture(c); crackMap.anisotropy = 4;
  return crackMap;
}
export function crackMaterial() {
  return new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { map: u(crackTexture()), k: u(0), open: u(0), c: u(new THREE.Color()) }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float k,open; uniform vec3 c; void main(){ vec4 a=texture2D(map,v); float r=length(v-.5)*2.; float on=smoothstep(open,open-.12,r); float l=smoothstep(.35,.9,a.g)*on; float h=exp(-r*r*7.)*.5*open; gl_FragColor=vec4((mix(c,vec3(1.),.45)*l*9.+c*h)*k,1.); }' });
}

/** a ray of light that stands in the air where the chest broke (a ribbon that turns to the eye, along its own axis) */
export class Beam {
  readonly mesh: THREE.Mesh; private at: Record<string, { value: any }>;
  constructor() {
    const g = new THREE.PlaneGeometry(2, 1, 1, 1); g.translate(0, 0.5, 0);
    this.at = { a: u(new THREE.Vector3()), d: u(new THREE.Vector3(0, 1, 0)), w: u(new THREE.Vector2(0.03, 0.3)), len: u(3), k: u(0), t: u(0), c: u(new THREE.Color()) };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: this.at,
      vertexShader: 'uniform vec3 a,d; uniform vec2 w; uniform float len; varying vec2 v; void main(){ v=vec2(position.x,uv.y); vec3 p=a+d*len*uv.y; vec3 s=normalize(cross(d,cameraPosition-p)); p+=s*position.x*mix(w.x,w.y,uv.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `varying vec2 v; uniform float k,t; uniform vec3 c; ${NOISE} void main(){ float x=abs(v.x); float f=pow(max(0.,1.-x),1.7); float st=.55+.75*n2(vec2(v.x*5.+3.,t*.8)); float z=max(0.,1.-v.y); float l=pow(z,1.5)*smoothstep(0.,.02,v.y); float core=exp(-x*x*34.)*pow(z,3.)*2.4; gl_FragColor=vec4((c*f*st*l*.62+mix(c,vec3(1.),.35)*core)*k,1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  set(k: number, c: THREE.Color, from: THREE.Vector3, dir: THREE.Vector3, t: number, w0 = 0.03, w1 = 0.36, len = 3.1) { this.mesh.visible = k > 0.004; const a = this.at; a.k.value = k; a.c.value.copy(c); a.a.value.copy(from); a.d.value.copy(dir); a.t.value = t; a.w.value.set(w0, w1); a.len.value = len; }
}

// ── sparks: thrown once, they fall, bounce off the floor and go out ──
export class Sparks {
  readonly mesh: THREE.Points; private at: Record<string, { value: any }>;
  constructor(n: number, up: number, wide: number, life: number, size: number) {
    const g = new THREE.BufferGeometry(), v = new Float32Array(n * 3), s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * wide, sp = 0.35 + Math.random() ** 1.6; v.set([Math.cos(a) * r * sp, (0.5 + Math.random() * 0.75) * up * sp, Math.sin(a) * r * sp], i * 3); s.set([Math.random(), life * (0.4 + Math.random() * 0.6)], i * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2));
    this.at = { t: u(-1), px: u(1), o: u(new THREE.Vector3()), box: u(new THREE.Vector3(0.02, 0.02, 0.02)), dir: u(new THREE.Vector3(0, 0, 0)), c: u(new THREE.Color()), size: u(size), fall: u(2.6) };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: this.at,
      vertexShader: `attribute vec2 s; uniform float t,px,size,fall; uniform vec3 o,box,dir; varying float a,h;
        void main(){ float q=t-s.x*.16; float l=clamp(q/s.y,0.,1.); vec3 v=position+dir*(.5+s.x); float e=(1.-exp(-q*1.5))/1.5; vec3 p=o+box*(fract(vec3(s.x*91.7,s.x*47.3,s.x*13.1))-.5)*2.+v*e; p.y-=fall*q*q*.5; float f=.125; if(p.y<f) p.y=f+abs(f-p.y)*.18*(1.-l);
          p+=vec3(sin(q*7.+s.x*60.),0.,cos(q*6.+s.x*80.))*.02*q; vec4 c=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*c; a=q<0.||l>=1.?0.:pow(1.-l,1.3)*(.6+.4*sin(q*40.+s.x*90.)); h=1.-l; gl_PointSize=a<=0.?0.:px*size*(.4+s.x*s.x)*(.45+.55*h)/max(.35,-c.z); }`,
      fragmentShader: 'uniform vec3 c; varying float a,h; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=exp(-d*d*5.)-.0067; gl_FragColor=vec4(mix(c,vec3(1.,.97,.9),h*h*smoothstep(.6,.0,d))*max(f,0.)*a*7.,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }
  px(v: number) { this.at.px.value = v; }
  /** the time since it was thrown (under 0: not yet) */
  set(t: number, life: number) { this.mesh.visible = t >= 0 && t < life + 0.2; this.at.t.value = t; }
  throw(o: THREE.Vector3, box: THREE.Vector3, dir: THREE.Vector3, c: THREE.Color, fall: number) { const a = this.at; a.o.value.copy(o); a.box.value.copy(box); a.dir.value.copy(dir); a.c.value.copy(c); a.fall.value = fall; }
}

// ── the open chest's light ──
/** the light standing out of its mouth: soft sheets, one behind the other (the eye is always before them), streaks rising in them */
export function column(w: number, d: number, y: number, high: number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], N = 7;
  for (let j = 0; j < N; j++) {
    const f = j / (N - 1), z = d * (f - 0.5) * 0.92, W = w * 0.62, b = pos.length / 3, wide = 1.45 + 0.35 * Math.sin(f * 3.14);
    pos.push(-W, y, z, W, y, z, -W * wide, y + high, z * 1.3 + 0.12, W * wide, y + high, z * 1.3 + 0.12); uv.push(-1, j, 1, j, -1, j + 0.999, 1, j + 0.999); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const x = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { t: u(0), k: u(0), dim: u(1), c: u(new THREE.Color()) }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t,k,dim; uniform vec3 c; ${NOISE} void main(){ float j=floor(v.y+.0005), y=clamp(v.y-j,0.,1.), x=v.x; float s=n2(vec2(x*3.6+j*7.,t*.45-y*.5)); float s2=n2(vec2(x*11.+j*3.,t*.8-y*1.2)); float e=pow(max(0.,1.-x*x),1.6); float z=1.-y; float a=(.15+s*s*1.6+s2*s2*.55)*e*pow(z,1.7)*(1.-smoothstep(k*.65,k*1.25+.001,y*.9)); gl_FragColor=vec4((c*a*.40+mix(c,vec3(1.),.4)*pow(z,10.)*e*.16)*min(1.,k)*dim,1.); }` }));
  x.renderOrder = 6; x.visible = false; return x;
}
/** the light itself, level with the rim: nobody sees what is under it yet */
export function pool(w: number, d: number): THREE.Mesh {
  const x = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { t: u(0), k: u(0), c: u(new THREE.Color()) }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t,k; uniform vec3 c; ${NOISE} void main(){ vec2 q=(v-.5)*2.; float e=1.-max(abs(q.x),abs(q.y)); float n=fbm(v*vec2(5.,3.2)+vec2(t*.5,-t*.35)); vec3 o=mix(c*1.6,mix(c,vec3(1.),.55)*4.2,smoothstep(.0,.75,e)*(.45+n)); gl_FragColor=vec4(o*k,1.); }` }));
  x.visible = false; return x;
}
/** light through the seam between the lid and the body */
export function seam(w: number, d: number, y: number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], H = 0.075, o = 0.012;
  const c = [[-w / 2 - o, d / 2 + o], [w / 2 + o, d / 2 + o], [w / 2 + o, -d / 2 - o], [-w / 2 - o, -d / 2 - o]];
  for (const i of [3, 0, 1]) { const a = c[i], e = c[(i + 1) % 4], b = pos.length / 3; pos.push(a[0], y - H, a[1], e[0], y - H, e[1], a[0], y + H, a[1], e[0], y + H, e[1]); uv.push(i * 3, 0, i * 3 + Math.hypot(a[0] - e[0], a[1] - e[1]), 0, i * 3, 1, i * 3 + Math.hypot(a[0] - e[0], a[1] - e[1]), 1); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const x = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { t: u(0), k: u(0), c: u(new THREE.Color()) }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t,k; uniform vec3 c; ${NOISE} void main(){ float y=abs(v.y-.5)*2.; float n=n2(vec2(v.x*16.,t*3.)); float l=exp(-y*y*190.)*(.5+n)*7.; float h=exp(-y*y*9.)*(.4+.6*n)*.55*(1.-smoothstep(.75,1.,y)); gl_FragColor=vec4((mix(c,vec3(1.),.5)*l+c*h)*k,1.); }` }));
  x.renderOrder = 6; x.visible = false; return x;
}
/** a ring of light running out over the dais, and the rays that turn behind the light */
export function ring(): THREE.Mesh {
  const x = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...add, uniforms: { q: u(0), k: u(0), c: u(new THREE.Color()) }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform float q,k; uniform vec3 c; void main(){ float r=length(v-.5)*2.; float d=(r-q)/.07; float a=exp(-d*d)*(1.-smoothstep(.6,1.,r)); float in_=smoothstep(q,q-.35,r)*step(r,q)*.12; gl_FragColor=vec4((c*a*1.8+vec3(1.)*exp(-d*d*9.)*.8*(1.-r)+c*in_)*k,1.); }' }));
  x.renderOrder = 3; x.visible = false; return x;
}
export function rays(): THREE.Mesh {
  const x = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, uniforms: { t: u(0), k: u(0), c: u(new THREE.Color()), o: u(new THREE.Vector3()), s: u(2) },
    vertexShader: 'uniform vec3 o; uniform float s; varying vec2 v; void main(){ v=position.xy; vec4 c=viewMatrix*vec4(o,1.); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }',
    fragmentShader: `varying vec2 v; uniform float t,k; uniform vec3 c; ${NOISE} void main(){ float r=length(v), a=atan(v.y,v.x); vec2 d=vec2(cos(a),sin(a)); float s=n2(d*4.2+t*.22)*n2(d*9.+5.-t*.3); float f=pow(max(0.,1.-r),2.); gl_FragColor=vec4((c*s*f*3.4+mix(c,vec3(1.),.6)*exp(-r*r*26.)*1.5)*k,1.); }` }));
  x.frustumCulled = false; x.renderOrder = 2; x.visible = false; return x;
}
