// 낭인: 몸·삿갓·하카마·흰 자락·소매·칼, 그리고 매 순간의 물리
import * as THREE from 'three';
import { Pose, BONES, B, MESH, NB, basisQ, euler } from './rig.js';
import { Cloth } from './cloth.js';
import { MOVES } from './moves.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
export const BLADE = .78, HILT = .27; const curve = z => -.07 * (z / BLADE) * Math.abs(z / BLADE);
function tube(z0, z1, n, seg, rx, ry) { const p = [], uv = [], ix = [], N = []; for (let i = 0; i <= n; i++) { const t = i / n, z = mix(z0, z1, t); for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * Math.PI; p.push(Math.cos(a) * rx(t), Math.sin(a) * ry(t) + curve(z), z); N.push(Math.cos(a), Math.sin(a), 0); uv.push(j / seg, t); } } for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j; ix.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; }
function hatGeo() { const p = [], uv = [], ix = [], n = 40, R = [[0, .2], [.065, .183], [.15, .125], [.245, .05], [.335, -.025]]; R.forEach(([r, y], i) => { for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI; p.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push(j / n, i / 4); } }); for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const ell = (rx, rz, a) => V(Math.sin(a) * rx, 0, Math.cos(a) * rz);
export class Ronin {
  constructor(R) {
    this.R = R; this.pose = new Pose(); this.tmp = [new Pose(), new Pose()]; this.root = V(0, 0, 0); this.yaw = 0; this.time = 0; this.caps = {}; this.trail = []; this.dust = []; this.sayaV = V(0, 0, 0); this.sayaO = V(0, 0, 0);
    // 몸: 몸통은 옷 두께만큼 부풀린다
    const np = MESH.p.length / 3, rest = MESH.p.slice(); this.src = new Float32Array(MESH.p.length); const headIx = [], bodyIx = [], tn = this.srcN = MESH.n.slice(), nv = V(0, 0, 0);
    for (let i = 0; i < np; i++) { const o = i * 3, x = Math.abs(rest[o]), y = rest[o + 1]; let f = 0; if (y > .9 && y < 1.5 && x < .56) f = x < .2 ? .028 * sm(1.52, 1.42, y) : .008; for (let a = 0; a < 3; a++) this.src[o + a] = rest[o + a] + MESH.n[o + a] * f; if (y > .9 && y < 1.54 && x < .22) { nv.set(rest[o] / .17, .25, (rest[o + 2] + .02) / .12).normalize().multiplyScalar(.8).add(V(tn[o], tn[o + 1], tn[o + 2]).multiplyScalar(.2)).normalize().toArray(tn, o); } }
    for (let i = 0; i < MESH.ix.length; i += 3) (rest[MESH.ix[i] * 3 + 1] > 1.53 ? headIx : bodyIx).push(MESH.ix[i], MESH.ix[i + 1], MESH.ix[i + 2]);
    this.bp = new THREE.BufferAttribute(new Float32Array(np * 3), 3); this.bn = new THREE.BufferAttribute(new Float32Array(np * 3), 3); const ra = new THREE.BufferAttribute(rest, 3), uv0 = new THREE.BufferAttribute(new Float32Array(np * 2), 2);
    for (const [ix, id] of [[bodyIx, 'body'], [headIx, 'head']]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', this.bp); g.setAttribute('normal', this.bn); g.setAttribute('rest', ra); g.setAttribute('uv', uv0); g.setIndex(ix); R.mesh(g, id); }
    this.hat = R.mesh(hatGeo(), 'hat'); this.hat.matrixAutoUpdate = false;
    const leg = s => { const sg = s === 'l' ? 1 : -1, TH = B['thigh_' + s], CA = B['calf_' + s], hip = BONES[TH].t, an = BONES[B['foot_' + s]].t;
      return new Cloth({ rows: 13, cols: 18, closed: true, drag: .035, grav: 8, colliders: [`thigh${s}`, `calf${s}`], pad: .012,
        point: (u, t) => { const a = u * 2 * Math.PI, c = V(mix(hip.x * 1.0, an.x * 1.25, t), mix(1.0, .09, t), mix(-.02, -.02, t)); const f = 1 + .12 * t * Math.cos(a * 7); return c.add(ell(mix(.115, .185, t) * f, mix(.145, .215, t) * f, a)); },
        bind: (u, t) => { const k = sm(0, .3, t), c = sm(.45, .62, t); return [[B.pelvis, 1 - k], [TH, k * (1 - c)], [CA, k * c]]; }, stiff: t => t === 0 ? 1 : mix(.16, .008, Math.pow(t, .5)) }); };
    const coat = new Cloth({ rows: 14, cols: 25, closed: false, drag: .05, grav: 7.5, colliders: ['pel', 'thighl', 'thighr', 'calfl', 'calfr'], pad: .075, bend: .35,
      point: (u, t) => { const a = mix(.95, 2 * Math.PI - .95, u); const f = 1 + .1 * t * Math.cos(u * 11 * Math.PI * 2); return V(0, mix(1.06, .2, t), -.015).add(ell(mix(.165, .36, t) * f, mix(.135, .36, t) * f, a)); },
      bind: () => [[B.pelvis, 1]], stiff: t => t === 0 ? 1 : t < .12 ? .3 : mix(.02, .0022, sm(.1, .8, t)) });
    const sleeve = s => { const sg = s === 'l' ? 1 : -1, U = B['upperarm_' + s], F = B['lowerarm_' + s], a0 = BONES[U].t, a1 = BONES[F].t, a2 = BONES[B['hand_' + s]].t;
      return new Cloth({ rows: 10, cols: 12, closed: true, drag: .05, grav: 9, colliders: ['spine', 'pel'], pad: .01, bend: .2,
        point: (u, t) => { const a = u * 2 * Math.PI, c = t < .55 ? a0.clone().lerp(a1, t / .55) : a1.clone().lerp(a2, (t - .55) / .45 * .72); c.x -= sg * .035 * (1 - t); const top = mix(.078, .062, t), low = mix(.085, .34, sm(.05, .85, t)), y = Math.cos(a); return V(c.x, c.y + (y > 0 ? y * top : y * low), c.z - sg * Math.sin(a) * mix(.085, .07, t)); },
        bind: (u, t) => { const k = sm(.45, .65, t), c = sm(.2, 0, t); return [[B['clavicle_' + s], c * .5], [U, (1 - k) * (1 - c * .5)], [F, k]]; }, stiff: (t, u) => t === 0 ? 1 : (Math.cos(u * 2 * Math.PI) > .4 ? .5 : Math.cos(u * 2 * Math.PI) > -.2 ? .1 : mix(.09, .004, t)) }); };
    const strand = (u0, len, w) => new Cloth({ rows: 8, cols: 2, closed: false, drag: .04, grav: 7, colliders: ['spine'], pad: .05, bend: .1, point: (u, t) => V(u0 + (u - .5) * w, 1.63 - t * len, -.1 - .04 * t), bind: () => [[B.Head, 1]], stiff: t => t === 0 ? 1 : .01 * (1 - t) });
    this.cloth = { hakamaL: leg('l'), hakamaR: leg('r'), coat, sleeveL: sleeve('l'), sleeveR: sleeve('r'), h1: strand(-.03, .3, .06), h2: strand(.04, .22, .05) };
    for (const [k, c] of Object.entries(this.cloth)) R.mesh(c.geo, k[0] === 'h' && k.length === 2 ? 'hair' : k);
    // 허리띠
    { const p = [], uv = [], ix = []; for (let r = 0; r < 3; r++) for (let j = 0; j <= 24; j++) { const a = j / 24 * 2 * Math.PI, q = ell(.172, .142, a); p.push(q.x, .985 + r * .055, q.z - .015); uv.push(j / 24, r / 2); } for (let r = 0; r < 2; r++) for (let j = 0; j < 24; j++) { const a = r * 25 + j; ix.push(a, a + 1, a + 25, a + 1, a + 26, a + 25); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); this.belt = R.mesh(g, 'belt'); this.belt.matrixAutoUpdate = false; }
    this.saya = R.mesh(tube(.015, BLADE + .03, 12, 8, () => .019, () => .027), 'saya'); this.blade = R.mesh(tube(0, BLADE, 14, 6, t => .007, t => t > .93 ? .021 * (1 - t) / .07 + .002 : .021), 'blade', { shadow: true, bias: .01 }); this.hilt = R.mesh(tube(-HILT, 0, 8, 8, () => .019, () => .024), 'hilt');
    { const g = tube(-.008, .008, 1, 12, () => .045, () => .045), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 2); this.guard = R.mesh(g, 'hilt'); }
    for (const k of ['saya', 'blade', 'hilt', 'guard']) this[k].matrixAutoUpdate = false;
    this.TN = 64; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TN * 5 * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.TN * 5 * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.TN * 5 * 2), 2)); const ix = []; for (let i = 0; i < this.TN - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } g.setIndex(ix); this.trailM = R.mesh(g, 'trail'); }
    { const g = new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2); this.ground = R.mesh(g, 'ground'); }
    this.dm = []; for (let i = 0; i < 40; i++) { const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(12), 3)); const m = R.mesh(g, 'dust'); m.visible = false; this.dm.push(m); }
    this.play('idle');
  }
  // blend>0 이면 지금 자세·위치·옷의 움직임을 그대로 이어받는다
  play(name, { blend = 0 } = {}) { const hz = -.05; this.mv = name[0] === '@' ? { raw: name.slice(1), dur: 1e9, loop: true } : MOVES[name]; this.name = name; this.t = 0; this.done = false; this.prev = null; this.blendT = blend;
    if (blend && this.last) { this.prev = new Pose().copy(this.last); const h = this.pose.p[B.pelvis], o = V(0, 0, hz).applyQuaternion(euler(Y, this.yaw)); this.base = V(h.x - o.x, 0, h.z - o.z); this.prev.hip.x = 0; this.prev.hip.z = hz; } else { this.base = V(0, 0, 0); this.root.set(0, 0, 0); }
    this.evalPose(0); if (!blend) this.reset(); }
  reset() { this.trail.length = 0; this.dust.length = 0; this.sayaV.set(0, 0, 0); this.sayaO.set(0, 0, 0); this.lastHip = this.lastTip = null; this.tipV = 0; for (const c of Object.values(this.cloth)) c.reset(this.pose); const T = this.time, t = this.t; for (let i = 0; i < 90; i++) { this.capsules(); for (const c of Object.values(this.cloth)) c.step(1 / 120, this.pose, this.caps, V(0, 0, 0), T); } this.t = t; }
  // 동작 → 자세. 칼과 손의 관계도 여기서 정해진다.
  evalPose(t) {
    const P = this.pose, m = this.mv, st = this.state = { draw: 0, slide: 0, two: 0, lhand: 0, rgrip: 0, tilt: .45, move: V(0, 0, 0), wind: 0, trail: 0, hat: .12, hatSide: 0, dust: 0, yaw: 0, ...(m.state || {}) };
    if (m.raw) { P.sample(m.raw, t, true); st.draw = 1; } else m.pose(P, t, st, this.tmp);
    if (this.prev && t < this.blendT) { const k = sm(0, this.blendT, t); this.tmp[0].copy(P); P.copy(this.prev).blend(this.tmp[0], k); }
    this.last = this.last || new Pose(); this.last.copy(P);
    P.fk(); const q = euler(Y, this.yaw + st.yaw); this.root.copy(this.base).add(st.move.clone().applyQuaternion(euler(Y, this.yaw))); P.place(q, this.root);
    // 칼집 위치(허리 왼쪽), 관성으로 살짝 흔들린다
    const pel = P.D[B.pelvis], so = this.sayaO, mouth = P.bonePoint(B.pelvis, V(.17, 1.06, .13), V()), sd = V(.2 + so.x, -.4 + so.y, -.88 + so.z).normalize().applyQuaternion(pel), se = Y.clone().applyQuaternion(pel); se.addScaledVector(sd, -se.dot(sd)).normalize();
    this.sayaF = this.frame(mouth, sd, se);
    // 손에 쥔 칼과 칼집 속 칼을 이어 준다: draw 0 칼집 → 1 손
    const H = B.hand_r, d0 = V(-Math.sin(st.tilt), 0, Math.cos(st.tilt)).applyQuaternion(P.D[H]), e0 = V(-Math.cos(st.tilt), 0, -Math.sin(st.tilt)).applyQuaternion(P.D[H]), gd = this.grip('r', V()).addScaledVector(d0, .075);
    let sw; if (st.draw >= 1) sw = this.frame(gd, d0, e0); else { const o = mouth.clone().addScaledVector(sd, -st.slide); if (st.draw <= 0) sw = this.frame(o, sd, se); else { const qa = this.handQ('l', sd, se), qb = this.handQ('l', d0, e0), q = qa.slerp(qb, st.draw); sw = this.frame(o.lerp(gd, st.draw), Z.clone().applyQuaternion(q), X.clone().applyQuaternion(q)); }
      if (st.rgrip > 0) { const hq = this.handQ('r', sw.d, sw.e).multiply(euler(Y, 0)); P.ik('r', this.wristFor('r', sw.o.clone().addScaledVector(sw.d, -.075), hq), st.rgrip, hq, V(-.6, -.5, -.6).applyQuaternion(pel).normalize()); } }
    this.sword = sw; this.swordIn = st.draw <= 0 && st.slide <= 0;
    if (st.two > 0 && st.draw >= 1) { const tg = sw.o.clone().addScaledVector(sw.d, -.2), q2 = this.handQ('l', sw.d, sw.e), w = this.wristFor('l', tg, q2); const reach = w.distanceTo(P.p[B.upperarm_l]); P.ik('l', w, st.two * sm(.85, .62, reach), q2, V(.5, -.7, -.1).applyQuaternion(P.D[B.spine_03]).normalize()); }
    if (st.lhand > 0) { const e2 = V(-.5, .8, .2).applyQuaternion(pel), dd = sd.clone().negate(); e2.addScaledVector(dd, -e2.dot(dd)).normalize(); const q2 = this.handQ('l', dd, e2); P.ik('l', this.wristFor('l', mouth.clone().addScaledVector(sd, .05), q2), st.lhand, q2, V(.75, -.1, -.65).applyQuaternion(pel).normalize()); }
  }
  frame(o, d, e) { return { o, d, e, m: new THREE.Matrix4().makeBasis(e.clone().cross(d), e, d).setPosition(o) }; }
  grip(s, out) { return this.pose.bonePoint(B['hand_' + s], BONES[B['middle_01_' + s]].t.clone().add(V(0, -.03, 0)), out); }
  handQ(s, d, e) { const x = s === 'l' ? e.clone() : e.clone().negate(); return basisQ(x, d.clone().cross(x), d); }
  wristFor(s, grip, q) { return grip.clone().sub(BONES[B['middle_01_' + s]].t.clone().add(V(0, -.03, 0)).sub(BONES[B['hand_' + s]].t).applyQuaternion(q)); }
  capsules() { const p = this.pose.p, c = this.caps; for (const s of ['l', 'r']) { c['thigh' + s] = [p[B['thigh_' + s]], p[B['calf_' + s]], .085, .065]; c['calf' + s] = [p[B['calf_' + s]], p[B['foot_' + s]], .065, .05]; } c.pel = [p[B.thigh_l], p[B.thigh_r], .1, .1]; c.spine = [p[B.spine_01], p[B.spine_03], .12, .12]; }
  step(dt) {
    const m = this.mv; this.t += dt; this.time += dt; if (this.t >= m.dur) { if (m.loop || this.repeat) { this.t -= m.dur; this.base.add((m.travel || V(0, 0, 0)).clone().applyQuaternion(euler(Y, this.yaw))); } else { this.t = m.dur; this.done = true; } }
    if (m.speed) this.base.add(V(0, 0, m.speed * dt).applyQuaternion(euler(Y, this.yaw)));
    this.evalPose(this.t); this.capsules(); const st = this.state;
    const hip = this.pose.p[B.pelvis]; if (this.lastHip) { const v = hip.clone().sub(this.lastHip).divideScalar(dt), a = v.clone().sub(this.lastV || v).divideScalar(dt); this.lastV = v; a.clampLength(0, 60).applyQuaternion(this.pose.D[B.pelvis].clone().invert()); this.sayaV.addScaledVector(a, -.02 * 1).addScaledVector(this.sayaO, -160 * dt).multiplyScalar(1 - 7 * dt); this.sayaO.addScaledVector(this.sayaV, dt).clampLength(0, .3); } this.lastHip = hip.clone();
    const wind = V(0, 0, -st.wind).applyQuaternion(euler(Y, this.yaw)); wind.x += .35 * Math.sin(this.time * .9) + .25; wind.z += .2 * Math.sin(this.time * 1.7);
    for (const c of Object.values(this.cloth)) c.step(dt, this.pose, this.caps, wind, this.time);
    // 검기
    for (const s of this.trail) s.age += dt; while (this.trail.length && this.trail[this.trail.length - 1].age > .17) this.trail.pop();
    const tip = this.sword.o.clone().addScaledVector(this.sword.d, BLADE), ts = this.lastTip ? tip.distanceTo(this.lastTip) / dt : 0; this.lastTip = tip; this.tipV = mix(this.tipV || 0, ts, .3); if (this.tipV > 12 && st.draw >= 1) { const s = this.sword, pt = z => s.o.clone().addScaledVector(s.d, z).addScaledVector(s.e, curve(z) + .02); this.trail.unshift({ a: pt(BLADE * .3), b: pt(BLADE * 1.04), age: 0, on: 1 }); } else if (this.trail.length && this.trail[0].on) this.trail[0].on = 0; 
    // 발밑 먼지
    if (st.dust > 0 && Math.random() < st.dust * dt * 60) { const f = this.pose.p[Math.random() < .5 ? B.foot_l : B.foot_r]; if (f.y < .2) this.dust.push({ p: V(f.x, .05, f.z), v: V((Math.random() - .5) * .8, .4 + Math.random() * .5, (Math.random() - .5) * .8).add(wind.clone().multiplyScalar(.25)), age: 0, s: .05 + Math.random() * .07 }); if (this.dust.length > 40) this.dust.shift(); }
    for (const d of this.dust) { d.age += dt; d.p.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 3 * dt); } this.dust = this.dust.filter(d => d.age < .45);
  }
  flush() {
    const P = this.pose, { si, sw } = MESH, n = this.srcN, src = this.src, bp = this.bp.array, bn = this.bn.array, np = src.length / 3, M = new Float32Array(NB * 12), m4 = new THREE.Matrix4();
    for (let b = 0; b < NB; b++) { const e = m4.makeRotationFromQuaternion(P.D[b]).elements, t = BONES[b].t, p = P.p[b], o = b * 12; M[o] = e[0]; M[o + 1] = e[4]; M[o + 2] = e[8]; M[o + 4] = e[1]; M[o + 5] = e[5]; M[o + 6] = e[9]; M[o + 8] = e[2]; M[o + 9] = e[6]; M[o + 10] = e[10]; for (let r = 0; r < 3; r++) M[o + r * 4 + 3] = [p.x, p.y, p.z][r] - (M[o + r * 4] * t.x + M[o + r * 4 + 1] * t.y + M[o + r * 4 + 2] * t.z); }
    for (let i = 0; i < np; i++) { const o = i * 3; for (let r = 0; r < 3; r++) { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (!w) continue; const q = si[i * 4 + k] * 12 + r * 4; a += w * (M[q] * src[o] + M[q + 1] * src[o + 1] + M[q + 2] * src[o + 2] + M[q + 3]); b += w * (M[q] * n[o] + M[q + 1] * n[o + 1] + M[q + 2] * n[o + 2]); } bp[o + r] = a; bn[o + r] = b; } }
    this.bp.needsUpdate = this.bn.needsUpdate = true; for (const c of Object.values(this.cloth)) c.flush();
    const st = this.state, hq = P.D[B.Head].clone().multiply(euler(X, st.hat)).multiply(euler(Z, st.hatSide)), hp = P.bonePoint(B.Head, V(0, 1.755, .02), V()); this.hat.matrix.compose(hp, hq, V(1, 1, 1));
    this.belt.matrix.compose(P.bonePoint(B.pelvis, V(0, 0, 0), V()), P.D[B.pelvis], V(1, 1, 1));
    this.saya.matrix.copy(this.sayaF.m); this.blade.visible = !this.swordIn; for (const k of ['blade', 'hilt', 'guard']) this[k].matrix.copy(this.sword.m);
    const T = this.trail, tm = this.trailM, tp = tm.geometry.attributes.position, tu = tm.geometry.attributes.uv; tm.visible = T.length > 3; if (tm.visible) { for (let i = 0; i < this.TN; i++) { const s = T[Math.round(i / (this.TN - 1) * (T.length - 1))]; for (let j = 0; j < 5; j++) { const k = i * 5 + j, u = j / 4; tp.setXYZ(k, mix(s.a.x, s.b.x, u), mix(s.a.y, s.b.y, u), mix(s.a.z, s.b.z, u)); tu.setXY(k, s.age / .17, u); } } tp.needsUpdate = tu.needsUpdate = true; }
    this.dm.forEach((m, i) => { const d = this.dust[i]; m.visible = !!d; if (d) { const k = d.age / .45; m.position.copy(d.p); m.scale.setScalar(d.s * (1 + k) * (1 - k * k)); m.quaternion.copy(this.R.cam.quaternion); const r = m.geometry.attributes.rest; for (let j = 0; j < 4; j++) r.setX(j, k < .35 ? 4 : k < .7 ? 3 : 2); r.needsUpdate = true; } });
    this.ground.position.set(Math.round(this.root.x), 0, Math.round(this.root.z));
  }
}
