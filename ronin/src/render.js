// 도트 렌더러: 4배로 그린 뒤, 한 도트 안에서 가장 많은 부위의 색을 고르고(번짐 없음) 외곽선을 얹는다.
import * as THREE from 'three';
export const SS = 4;
export const ID = { none: 0, shadow: 1, ground: 2, body: 3, hakamaL: 4, hakamaR: 5, coat: 6, sleeveL: 7, sleeveR: 8, hat: 9, blade: 10, saya: 11, hilt: 12, trail: 13, hair: 14, dust: 15, head: 16, belt: 17, foe: 20, rag: 21, foeHair: 22, arrow: 23, fx: 24 };
const FRAG = /* glsl */`
precision highp float; uniform int uId; uniform vec3 uL; uniform float uShadow; uniform float uNight; uniform float uOp; uniform float uFlash;
varying vec3 vN; varying vec3 vR; varying vec2 vUv; varying float vZ; varying vec3 vW;
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){
  int id=uId; vec3 n=normalize(vN); bool back=!gl_FrontFacing; if(back)n=-n;
  if(uOp<.999){ vec2 g=floor(gl_FragCoord.xy/4.); if(h2(g)>uOp) discard; }
  if(uShadow>.5){ gl_FragColor=vec4(0.,1.,vZ,1.); return; }
  float l=dot(n,uL), tone=0.;               // 0 검정 1 먹 2 짙은회색 3 회색 4 밝은회색 5 흰색
  float s1=smoothstep(-.01,.01,l-.32), s2=smoothstep(-.01,.01,l+.12);
  float white=3.+s2+s1, dark=0.+s1*1.+step(.8,l);
  if(uId==3){                                // 몸: T포즈 좌표로 부위 구분
    float ax=abs(vR.x);
    if(vR.y<.105){ tone = vR.y<.035? 1. : 3.+s1*2.; }                          // 짚신·버선
    else if(vR.y<1.05) tone=dark;
    else if(ax>.56) tone=2.+s2+s1;                                             // 손
    else if(ax>.4) tone=dark; else if(ax>.2) tone=white;
    else if((vR.y>1.525&&ax<.1)||(vR.z>.02&&vR.y>1.44&&ax<(vR.y-1.44)*.75)) tone=1.+s1*2.;    // 목
    else { float v=ax-(vR.y-1.02)*.16; bool front=vR.z>-.02; tone = (front&&v<.0)?dark : (front&&v<.022)? 1. : white; if(front&&abs(v-.034)<.0035) tone=2.; }
  } else if(uId==16){ tone = vR.y<1.6&&vR.z>.03 ? 1.+s1*2. : dark; if(vR.z>.05&&vR.y>1.6) tone=0.; }
  else if(uId==4||uId==5){                   // 하카마: 먹색 + 주름
    float k=vUv.x*7.; float f=abs(fract(k)-.5); tone=dark; float e=h1(floor(k)*3.+float(uId))*.35;
    if(f<.06&&vUv.y>.12+e) tone=2.+s1; if(back) tone=0.; }
  else if(uId==6){                           // 뒤로 흐르는 흰 자락: 붓으로 그은 세로줄
    float k=vUv.x*11.; float c=floor(k), f=fract(k)-.5; float a=.1+h1(c)*.45, b=.62+h1(c+9.)*.5, wd=(.09+.2*h1(c+3.))*smoothstep(a-.12,a+.25,vUv.y)*(.75+.5*ns(vec2(c*7.,vUv.y*14.)));
    tone=white; if(vUv.y>a&&vUv.y<b&&abs(f)<wd) tone=0.; if(vUv.y>.965) tone=1.; if(back) tone=0.+s1; }
  else if(uId==7||uId==8){                   // 소매
    float k=vUv.y*6.+ns(vec2(vUv.x*6.,3.))*1.3; tone=white; float low=abs(vUv.x-.5); // .5 = 아래쪽
    if(abs(fract(k)-.5)<.1&&low<.33&&h1(floor(k)+float(uId))>.3) tone=1.; if(low<.09+.05*ns(vec2(vUv.y*9.,1.))) tone=1.; if(vUv.y>.95) tone=1.; if(back) tone=0.; }
  else if(uId==9){                           // 삿갓: 엮은 살
    float a=vUv.x*12., r=vUv.y*4.; tone=2.+s2+s1*2.; float chk=mod(floor(a)+floor(r),2.); tone-=chk*(tone>3.5?1.:0.); if(fract(r)<.13) tone=min(tone,2.); if(vUv.y>.95) tone=1.; if(vUv.y<.09) tone=2.; if(back) tone=0.; }
  else if(uId==10){ tone=5.; if(vUv.y<.3) tone=4.; }
  else if(uId==11){ tone=0.; if(l>.45) tone=3.; }
  else if(uId==12){ float a=vUv.y*7.; tone = abs(fract(a)-.5)<.22 ? 1. : 5.; if(vUv.y>1.5) tone=2.+s1*2.; }
  else if(uId==17){ tone=fract(vUv.y*3.)<.3?2.:0.+s1; }
  else if(uId==14){ tone=s1*2.; }
  else if(uId==13){                          // 검기: x 나이(0 새것), y 날 안쪽→끝
    float age=vUv.x; float g=ns(vec2(vUv.y*22.,age*2.5)); float edge=vUv.y; float keep=edge*1.15-age*1.15+.12*(g-.5)*4.*age; if(keep<.12) discard; tone = keep>.42?5.:keep>.24?4.:3.; }
  else if(uId==15){ tone=vR.x; if(length(vUv-.5)>.5) discard; }
  else if(uId==24){ tone=vR.x; if(abs(vUv.x-.5)+abs(vUv.y-.5)>vR.y) discard; }
  else if(uId==20){                          // 망자: 마른 몸, 갈비뼈, 해진 옷
    float ax=abs(vR.x); tone=2.+s2+s1;
    if(vR.y>1.53){ tone=s1+s2+1.; if(vR.z>.06){ vec2 e=vec2(ax-.034,vR.y-1.655); if(length(e*vec2(1.,1.3))<.03) tone=0.; if(length(e)<.019) tone=9.; if(vR.y<1.6&&ax<.035&&vR.y>1.565) tone=0.; } }
    else if(ax<.2&&vR.y>.95){ float sash=vR.x*.8+(vR.y-1.25); if(vR.z>.0&&vR.y>1.08&&vR.y<1.38&&fract(vR.y*17.)<.3) tone=0.; if(sash>.02+.03*ns(vR.xy*30.)) tone=1.+s1; if(vR.y<1.05) tone=0.; }
    else if(ax>.74) tone=0.;
    else if(ax>.48&&ax<.6) tone=fract(ax*34.)<.4?1.:3.+s1;
    else if(vR.y<.12) tone=1.; }
  else if(uId==21){ float t=ns(vec2(vUv.x*17.,2.))*.5+ns(vec2(vUv.x*41.,7.))*.2; if(vUv.y>.55+t*.65) discard; if(ns(vec2(vUv.x*19.,vUv.y*9.))>.83) discard; tone=back?0.:1.+s1+step(.8,ns(vec2(vUv.x*30.,vUv.y*3.))); }
  else if(uId==22){ float t=h1(floor(vUv.x*13.)); if(vUv.y>.6+t*.4||(vUv.y>.35&&fract(vUv.x*13.)<.22)) discard; tone=back?0.:s1*1.; }
  else if(uId==23){ tone=vUv.y>.78?5.:2.; }
  else if(uId==2){ vec2 p=vW.xz; float m=ns(p*1.1)*.6+ns(p*2.7+9.)*.4; tone = m>.62?2.:m>.38?1.:0.; vec2 c=floor(p*24.); float r=h2(c); if(r>.985)tone+=1.; if(r<.012)tone=max(tone-1.,0.); vec2 q=floor(p*vec2(30.,9.)); if(h2(q+3.)>.965&&m>.45)tone+=1.; }
  if(uFlash>.5) tone=5.;
  gl_FragColor=vec4(tone,float(id),vZ,1.);
}`;
const VERT = /* glsl */`
attribute vec3 rest; varying vec3 vN; varying vec3 vR; varying vec2 vUv; varying float vZ; varying vec3 vW; uniform float uShadow; uniform vec3 uSun; uniform float uBias;
void main(){ vec4 w=modelMatrix*vec4(position,1.); if(uShadow>.5){ w.xyz-=uSun*(w.y/uSun.y); w.y=.004; } vW=w.xyz; vN=mat3(modelMatrix)*normal; vR=rest; vUv=uv; vec4 m=viewMatrix*w; vZ=-m.z-uBias; m.z+=uBias; gl_Position=projectionMatrix*m; }`;
const PICK = /* glsl */`
precision highp float; uniform sampler2D t;
// 한 도트의 (색, 부위, 깊이)
vec4 cell(ivec2 c){ ivec2 o=c*${SS}; vec4 s[${SS * SS}]; int k=0; for(int y=0;y<${SS};y++)for(int x=0;x<${SS};x++){ s[k]=texelFetch(t,o+ivec2(x,y),0); k++; }
  float bs=-1.; vec4 r=vec4(0.); for(int i=0;i<${SS * SS};i++){ float c1=0.; for(int j=0;j<${SS * SS};j++){ if(s[j].y==s[i].y) c1+= s[j].x==s[i].x?1.35:1.; } float id=s[i].y; if(id==10.)c1*=5.; if(s[i].x>8.5)c1*=3.; if(id==24.)c1*=2.; if(id==11.||id==12.)c1*=2.; if(id==13.)c1*=1.4; if(c1>bs){bs=c1;r=s[i];} } return r; }
void main(){ gl_FragColor=cell(ivec2(gl_FragCoord.xy)); }`;
const POST = /* glsl */`
precision highp float; uniform sampler2D t; uniform vec2 px; uniform vec3 pal[12]; uniform vec3 uLine; uniform vec3 uLine2; uniform float uOut; uniform float uBg; uniform vec3 uBgC; uniform float uNight; varying vec2 vUv;
vec4 cell(ivec2 c){ return texelFetch(t,c,0); }
bool solid(float id){ return id>2.5&&id!=13.&&id!=15.&&id!=24.; }
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 m=cell(c); vec4 nb[4]; nb[0]=cell(c+ivec2(1,0)); nb[1]=cell(c+ivec2(-1,0)); nb[2]=cell(c+ivec2(0,1)); nb[3]=cell(c+ivec2(0,-1));
  vec3 col; float a=1.;
  if(solid(m.y)||m.y==13.||m.y==15.||m.y==24.){ float tone=m.x;
    if(solid(m.y)&&m.y!=10.) for(int i=0;i<4;i++) if(solid(nb[i].y)&&nb[i].y!=10.&&nb[i].z<m.z-.035&&(nb[i].y!=m.y||nb[i].z<m.z-.1)) tone=min(tone,tone>2.?1.:0.);
    col=m.x>8.5?pal[11]:pal[int(clamp(tone,0.,5.)+.5)]; }
  else { bool e=false,f=false; for(int i=0;i<4;i++) if(solid(nb[i].y)&&nb[i].y!=10.){ if(nb[i].y>19.5) f=true; else e=true; }
    if(e&&uOut>.5) col=uLine; else if(f&&uOut>.5) col=uLine2; else if(m.y==2.) col=pal[6+int(clamp(m.x,0.,3.)+.5)]; else if(m.y==1.) col=pal[10]; else { col=uBgC; a=uBg; } }
  gl_FragColor=vec4(col*a,a); }`;
export const THEMES = {
  night: { pal: ['#0a0b12', '#1c1e2b', '#454858', '#878b99', '#c5c8cc', '#f6f4ec', '#13242b', '#183034', '#1f3d3b', '#2f5650', '#080e15', '#ff4a36'], line2: '#8e4a48', line: '#dfe9f2', bg: '#13242b', ground: true, shadow: true },
  ink: { pal: ['#0c0b0d', '#201f23', '#4b4a4f', '#8d8b8a', '#cbc8c0', '#fbf9f2', '#e9e4d6', '#e9e4d6', '#e9e4d6', '#e9e4d6', '#0c0b0d', '#d0281a'], line2: '#0c0b0d', line: '#0c0b0d', bg: '#e9e4d6', ground: false, shadow: true },
  sprite: { pal: ['#0a0b12', '#1c1e2b', '#454858', '#878b99', '#c5c8cc', '#f6f4ec', '#000', '#000', '#000', '#000', '#000', '#ff4a36'], line2: '#0a0b12', line: '#0a0b12', bg: '#000', ground: false, shadow: false, clear: true },
};
export class PixelRenderer {
  constructor(canvas, W, H) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true }); this.r.autoClear = false; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.setPixelRatio(1);
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40); this.yaw = 0; this.pitch = .5; this.px = .021; this.target = new THREE.Vector3(0, .85, 0); this.outline = true; this.shake = [0, 0];
    this.uL = { value: new THREE.Vector3() }; this.uSun = { value: new THREE.Vector3(-.75, 1, -.1).normalize() }; this.uShadow = { value: 0 }; this.uNight = { value: 1 };
    this.fs = new THREE.Scene(); this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.post = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: POST, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, pal: { value: [] }, uLine: { value: null }, uLine2: { value: null }, uOut: { value: 1 }, uBg: { value: 1 }, uBgC: { value: null }, uNight: { value: 1 } } });
    this.pick = new THREE.ShaderMaterial({ vertexShader: this.post.vertexShader, fragmentShader: PICK, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null } } }); this.ps = new THREE.Scene(); const pq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pick); pq.frustumCulled = false; this.ps.add(pq);
    this.fs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post)); this.size(W, H); this.theme('night');
  }
  size(W, H) { this.W = W; this.H = H; this.r.setSize(W, H, false); this.rt?.dispose(); this.lo?.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.rt = new THREE.WebGLRenderTarget(W * SS, H * SS, o); this.lo = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: false }); this.pick.uniforms.t.value = this.rt.texture; this.post.uniforms.t.value = this.lo.texture; }
  theme(n) { const T = this.T = THEMES[n], c = h => { const v = parseInt(h.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); return new THREE.Vector3((v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255); }; const u = this.post.uniforms; u.pal.value = T.pal.map(c); u.uLine.value = c(T.line); u.uLine2.value = c(T.line2); u.uBgC.value = c(T.bg); u.uBg.value = T.clear ? 0 : 1; }
  mat(id, o = {}) { return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: { uId: { value: ID[id] }, uL: this.uL, uSun: this.uSun, uShadow: this.uShadow, uNight: this.uNight, uOp: o.op || { value: 1 }, uFlash: o.flash || { value: 0 }, uBias: { value: o.bias || 0 } } }); }
  mesh(geo, id, o = {}) { if (!geo.attributes.rest) geo.setAttribute('rest', o.rest || new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)); const m = new THREE.Mesh(geo, this.mat(id, o)); m.frustumCulled = false; m.userData = { id, shadow: o.shadow !== false && id !== 'ground' && id !== 'trail' && id !== 'fx' && id !== 'dust' }; this.scene.add(m); return m; }
  camera() { const { cam, yaw, pitch, px, W, H } = this; const f = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = f.clone().cross(rt);
    const t = this.target, a = (Math.round(t.dot(rt) / px) + Math.round(this.shake[0])) * px, b = (Math.round(t.dot(up) / px) + Math.round(this.shake[1])) * px; const c = rt.clone().multiplyScalar(a).addScaledVector(up, b).addScaledVector(f, t.dot(f)); // 도트 격자에 맞춰 떨림 방지
    cam.position.copy(c).addScaledVector(f, 15); cam.up.set(0, 1, 0); cam.lookAt(c); cam.left = -W / 2 * px; cam.right = W / 2 * px; cam.top = H / 2 * px; cam.bottom = -H / 2 * px; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    this.uL.value.copy(rt).multiplyScalar(-.55).addScaledVector(up, .62).addScaledVector(f, .56).normalize(); this.uSun.value.set(0, 0, 0).addScaledVector(rt, .85).addScaledVector(new THREE.Vector3(f.x, 0, f.z).normalize(), .25).setY(.95).normalize(); }
  render() { this.camera(); const { r, scene, cam } = this, ch = scene.children; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear();
    const vis = ch.map(m => m.visible); ch.forEach(m => { if (m.userData.id === 'ground') m.visible = this.T.ground; }); this.uShadow.value = 0; r.render(scene, cam);
    if (this.T.shadow) { ch.forEach((m, i) => m.visible = vis[i] && m.userData.shadow); this.uShadow.value = 1; r.render(scene, cam); this.uShadow.value = 0; } ch.forEach((m, i) => m.visible = vis[i]);
    r.setRenderTarget(this.lo); r.render(this.ps, this.fc);
    r.setRenderTarget(null); this.post.uniforms.uOut.value = this.outline ? 1 : 0; r.render(this.fs, this.fc); }
  project(v) { const p = v.clone().project(this.cam); return [(p.x + 1) / 2, (1 - p.y) / 2]; }
}
