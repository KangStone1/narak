// 망자: 해진 옷과 늘어진 머리카락의 적. 맞은 방향으로 휘청이고, 센 공격에는 날아가 눕는다.
import * as THREE from 'three';
import { Pose, BONES, B, MESH, CLIPS, euler, skin } from './rig.js';
import { Cloth } from './cloth.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const SRC = MESH.p.slice(); for (let i = 0; i < SRC.length; i += 3) { const x = Math.abs(SRC[i]), y = SRC[i + 1]; const f = y > 1.52 ? 0 : x > .2 ? -.008 : y > .9 ? -.016 : -.012; for (let a = 0; a < 3; a++) SRC[i + a] += MESH.n[i + a] * f; if (x > .8) SRC[i] += Math.sign(SRC[i]) * (x - .8) * .7; } // 마른 몸, 긴 손톱
const WALK = 1.35, scratch = new Pose(); const HIT = .86; // 할퀴기가 닿는 순간(초)
const claw = t => t < .4 ? t * 1.05 : t < .7 ? .42 + (t - .4) * .27 : .5 + (t - .7) * 1.1;
export class Foe {
  constructor(R) {
    this.R = R; this.pose = new Pose(); this.op = { value: 0 }; this.flash = { value: 0 }; const o = { op: this.op, flash: this.flash }; const np = SRC.length / 3; this.caps = {}; this.meshes = [];
    const g = new THREE.BufferGeometry(); this.bp = new THREE.BufferAttribute(new Float32Array(np * 3), 3); this.bn = new THREE.BufferAttribute(new Float32Array(np * 3), 3); g.setAttribute('position', this.bp); g.setAttribute('normal', this.bn); g.setAttribute('rest', new THREE.BufferAttribute(MESH.p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(np * 2), 2)); g.setIndex(new THREE.BufferAttribute(MESH.ix, 1)); this.meshes.push(R.mesh(g, 'foe', o));
    const rag = new Cloth({ rows: 9, cols: 20, closed: true, drag: .05, grav: 8, colliders: ['thighl', 'thighr', 'calfl', 'calfr', 'pel'], pad: .025, bend: .3, point: (u, t) => { const a = u * 2 * Math.PI, f = 1 + .09 * t * Math.cos(a * 6); return V(Math.sin(a) * mix(.15, .27, t) * f, mix(1.03, .3, t), Math.cos(a) * mix(.12, .25, t) * f - .015); }, bind: () => [[B.pelvis, 1]], stiff: t => t === 0 ? 1 : mix(.06, .004, Math.sqrt(t)) });
    const hair = new Cloth({ rows: 8, cols: 15, closed: false, drag: .05, grav: 8, colliders: ['head', 'spine'], pad: .012, bend: .15, point: (u, t) => { const a = mix(.42, 2 * Math.PI - .42, u), r = t < .3 ? Math.sin(t / .3 * Math.PI / 2) : 1; return V(Math.sin(a) * .118 * r, t < .3 ? 1.86 - .11 * (1 - Math.cos(t / .3 * Math.PI / 2)) : mix(1.75, 1.2, (t - .3) / .7), Math.cos(a) * .138 * r + .012); }, bind: () => [[B.Head, 1]], stiff: t => t < .32 ? 1 : mix(.03, .006, t) });
    this.cloth = [rag, hair]; this.meshes.push(R.mesh(rag.geo, 'rag', o), R.mesh(hair.geo, 'foeHair', o));
    { const q = new THREE.CylinderGeometry(.009, .009, .62, 5, 6); this.arrow = R.mesh(q, 'arrow', o); this.arrow.matrixAutoUpdate = false; this.meshes.push(this.arrow); this.aq = new THREE.Quaternion().setFromUnitVectors(Y, V((Math.random() - .5) * 1.2, .5, -.8).normalize()); this.hasArrow = Math.random() < .6; this.meshes.pop(); }
    this.pos = V(0, 0, 0); this.vel = V(0, 0, 0); this.lean = V(0, 0, 0); this.leanV = V(0, 0, 0); this.on = false; this.show(false);
  }
  show(v) { for (const m of this.meshes) m.visible = v; this.arrow.visible = v && this.hasArrow; }
  spawn(x, z, yaw) { this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.lean.set(0, 0, 0); this.leanV.set(0, 0, 0); this.yaw = yaw; this.hp = this.max = 60; this.on = true; this.dead = false; this.time = Math.random() * 9; this.cool = 1 + Math.random() * 1.5; this.hitSwing = -1; this.flash.value = 0; this.op.value = 0; this.bar = 0; this.jit = 0; this.prev = null; this.set('rise'); this.prev = null; this.eval(); this.capsules(); for (const c of this.cloth) c.reset(this.pose); this.show(true); this.flush(); }
  set(s) { this.prev = this.last ? new Pose().copy(this.last) : null; this.s = s; this.t = 0; this.done = false; }
  get down() { return this.s === 'fly' || this.s === 'rise' || this.dead; }
  get mid() { return this.pose.p[B.spine_02]; }
  hurt(dmg, dir, power) { this.hp -= dmg; this.bar = 2.5; this.flash.value = 1; this.flashT = .07; this.vel.addScaledVector(dir, power * (power > 3 ? 1.5 : 1.15)); this.leanV.addScaledVector(dir, 5 + power * 2); this.lean.addScaledVector(dir, .12); this.cool = Math.max(this.cool, .7);
    if (this.hp <= 0) { this.dead = true; this.fall(dir); } else if (power > 3) this.fall(dir); else if (this.s !== 'fly') { this.set('stag'); } }
  fall(dir) { this.yaw = Math.atan2(-dir.x, -dir.z); this.set('fly'); }
  eval() { const P = this.pose, t = this.t, k = this.prev ? sm(0, this.s === 'fly' ? .06 : .16, t) : 1;
    if (this.s === 'walk') { P.sample('Zombie_Walk_Fwd_Loop', this.time * WALK, true); if (this.slow > 0) P.blend(scratch.sample('Zombie_Idle_Loop', this.time, true), this.slow); }
    else if (this.s === 'claw') P.sample('Zombie_Scratch', claw(t));
    else if (this.s === 'fly') { const d = CLIPS.Hit_Knockback.dur; P.sample('Hit_Knockback', .04 + t * 1.05); if (t > d) this.floor = true; }
    else if (this.s === 'rise') P.sample('LayToIdle', t).blend(scratch.sample('Zombie_Idle_Loop', this.time, true), sm(.9, 1.5, t));
    else P.sample('Zombie_Idle_Loop', this.time, true);
    if (this.prev && k < 1) { scratch.copy(P); P.copy(this.prev).blend(scratch, k); }
    (this.last = this.last || new Pose()).copy(P);
    const q = euler(Y, this.yaw); P.fk().place(q, this.pos);
    const L = this.lean.length(); if (L > .003 && this.s !== 'fly') { const ax = V(this.lean.z, 0, -this.lean.x).normalize(), a = Math.min(L, .9); P.rotate(B.spine_01, euler(ax, a * .6)); P.rotate(B.spine_03, euler(ax, a * .4)); P.rotate(B.neck_01, euler(ax, a * .5)); P.fk(); } }
  capsules() { const p = this.pose.p, c = this.caps; for (const s of ['l', 'r']) { c['thigh' + s] = [p[B['thigh_' + s]], p[B['calf_' + s]], .075, .055]; c['calf' + s] = [p[B['calf_' + s]], p[B['foot_' + s]], .05, .045]; } c.pel = [p[B.thigh_l], p[B.thigh_r], .09, .09]; c.spine = [p[B.spine_01], p[B.spine_03], .11, .13]; c.head = [p[B.Head], this.pose.bonePoint(B.Head, V(0, 1.7, .02), this.hp3 = this.hp3 || V()), .075, .1]; }
  // 돌아오는 값: 'warn' 예고, 'hit' 할퀴는 순간
  step(dt, target, G) { if (!this.on) return; this.t += dt; this.time += dt; this.cool -= dt; this.bar -= dt; let ev = null;
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) this.flash.value = 0;
    this.leanV.addScaledVector(this.lean, -170 * dt).multiplyScalar(1 - 9 * dt); this.lean.addScaledVector(this.leanV, dt); this.vel.multiplyScalar(1 - (this.s === 'fly' ? 3.2 : 9) * dt); this.pos.addScaledVector(this.vel, dt);
    const d = target.clone().sub(this.pos).setY(0), D = d.length(), turn = r => { let a = Math.atan2(d.x, d.z) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += Math.max(-r * dt, Math.min(r * dt, a)); };
    if (this.s === 'rise') { this.op.value = Math.max(this.op.value, sm(0, .7, this.t)); if (this.t > 1.5) this.set('walk'); }
    else if (this.s === 'fly') { if (this.dead) { this.op.value = 1 - sm(1.0, 1.9, this.t); if (this.t > 1.9) { this.on = false; this.show(false); } } else if (this.t > 1.15) this.set('rise'); }
    else if (this.s === 'stag') { if (this.t > .42) this.set('walk'); }
    else if (this.s === 'claw') { if (this.t < .7) turn(3.5); const a = this.t - dt; if (a < .4 && this.t >= .4) ev = 'warn'; if (a < HIT && this.t >= HIT) ev = 'hit'; if (this.t > .62 && this.t < .84) this.pos.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 2.6 * dt); if (this.t > 1.75) { this.cool = 1.2 + Math.random() * 1.8; this.set('walk'); } }
    else { turn(4); const near = G.crowd(this) ? 2.3 : 1.15, go = D > near ? 1 : 0; this.slow = Math.min(1, Math.max(0, (this.slow ?? 1) + (go ? -4 : 4) * dt)); this.pos.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), .8 * WALK * (1 - this.slow) * dt); if (D < 1.6 && this.cool < 0 && G.mayAttack(this)) this.set('claw'); }
    if (this.s === 'walk' && !this.op.fixed) this.op.value = Math.min(1, this.op.value + dt);
    this.eval(); this.capsules(); const w = V(Math.sin(this.time) * .3 + .2, 0, .2); for (const c of this.cloth) c.step(dt, this.pose, this.caps, w, this.time); return ev; }
  flush() { if (!this.on) return; const P = this.pose; skin(P, SRC, MESH.n, this.bp.array, this.bn.array); this.bp.needsUpdate = this.bn.needsUpdate = true; for (const c of this.cloth) c.flush(); const q = P.D[B.spine_03].clone().multiply(this.aq); this.arrow.matrix.compose(P.bonePoint(B.spine_03, V(.05, 1.36, -.12), V()).add(V(0, .22, 0).applyQuaternion(q)), q, V(1, 1, 1)); if (this.jit) this.arrow.matrix.elements[12] += this.jit; for (const m of this.meshes) m.position.x = this.jit; }
}
