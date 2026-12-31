// 전투: 판정, 타격 멈춤, 흔들림, 적의 순서. 화면과 입력은 모른다.
import { Vector3 } from 'three';
import { Ronin, BLADE } from './ronin.js'; import { Foe } from './foe.js'; import { Fx } from './fx.js'; import { MOVES } from './moves.js'; import { B } from './rig.js'; import { play } from './sfx.js';
const V = (x, y, z) => new Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), H = 1 / 120;
const POW = { iai: [70, 5.5], combo: [17, 2], combo3: [30, 5], cleave: [42, 4.6], dash: [32, 4.2] };
// 선분과 선분 사이 거리
function segDist(p1, q1, p2, q2, at) { const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), dn = a * e - b * b, cl = x => Math.min(1, Math.max(0, x)); let s = dn > 1e-9 ? cl((b * f - c * e) / dn) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); } const A = p1.clone().addScaledVector(d1, s), Q = p2.clone().addScaledVector(d2, t); at.copy(Q); return A.distanceTo(Q); }
export class Game {
  constructor(R, { foes = 4 } = {}) { this.R = R; this.N = new Ronin(R); this.fx = new Fx(R); this.foes = Array.from({ length: foes }, () => new Foe(R)); this.combat = true; this.max = 3; this.auto = false; this.in = { x: 0, y: 0, l: 0, walk: false }; this.queue = null; this.hold = null; this.stop = 0; this.slow = 0; this.acc = 0; this.shakeT = 0; this.shakeA = 0; this.kick = V(0, 0, 0); this.nums = []; this.kills = 0; this.combo = 0; this.comboT = 0; this.hp = 100; this.inv = 0; this.press = 0; this.spawnT = .3; this.red = 0; this.time = 0; }
  get P() { return this.N.pose.p[B.pelvis]; }
  alive() { return this.foes.filter(f => f.on && !f.dead); }
  crowd(f) { const p = this.P; const L = this.alive().filter(o => !o.down).sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p)); return L.indexOf(f) > 1; }
  mayAttack(f) { return this.hp > 0 && !this.foes.some(o => o !== f && o.on && o.s === 'claw' && o.t < 1); }
  nearest(max = 9, ang = 9) { const p = this.P; let best = null, bd = 1e9; for (const f of this.alive()) { if (f.s === 'rise' && f.op.value < .6) continue; const d = f.pos.clone().sub(p).setY(0), l = d.length(); if (l > max) continue; const a = Math.abs(wrap(Math.atan2(d.x, d.z) - this.N.yaw)); if (a > ang) continue; const s = l + a * .6; if (s < bd) { bd = s; best = f; } } return best; }
  act(n) { if (this.hp <= 0) return; this.press = n === 'combo' ? this.press + 1 : 0; this.queue = n; this.queueT = .5; }
  can() { const N = this.N, m = N.mv; return !!(m.speed || N.name === 'idle' || N.done || N.t >= (m.free ?? m.dur)); }
  go(n, blend) { const N = this.N; const big = !MOVES[n].loop; if (big && !MOVES[n].hidden && n !== 'hurt' && n !== 'death') { const f = this.nearest(n === 'dash' || n === 'iai' ? 6 : 3.6); this.aim = f; this.aimT = n === 'iai' ? 1.05 : .32; this.stage = 1; this.press = 0; if (n !== 'block' && !(N.state.draw >= .9)) play('draw'); this.sw = N.swing; } N.play(n, { blend }); }
  start(p) { const a = Math.random() * 6.28; for (const f of this.foes) if (!f.on) { const d = 3.2 + Math.random() * 1.6; f.spawn(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, a + Math.PI); return; } }
  think() { // 시연용 자동 조종
    const N = this.N, f = this.nearest(9), I = this.in; I.l = 0; if (!f) return; const d = f.pos.clone().sub(this.P).setY(0), D = d.length(); const threat = this.foes.find(o => o.on && !o.dead && o.s === 'claw' && o.t > .45 && o.t < .7 && o.pos.distanceTo(this.P) < 2.2);
    if (threat && this.can() && Math.random() < .5) { this.act('block'); return; }
    if (!this.can()) { if (N.name === 'combo' && this.stage < 3 && this.press === 0) this.press = 1; return; } if (this.queue) return;
    if (D > 3.4) { I.l = 1; I.a = Math.atan2(d.x, d.z); if (D < 4.6 && this.last !== 'dash') { this.last = 'dash'; this.act('dash'); } }
    else if (D > 1.9) { const o = this.last !== 'iai' && D > 2.3 ? 'iai' : 'combo'; this.last = o; this.act(o); } else { this.last = this.last === 'combo' ? 'cleave' : 'combo'; this.act(this.last); } }
  drive(dt) { const N = this.N, I = this.in; if (this.auto && this.hp > 0) this.think(); this.queueT -= dt; if (this.queue && this.queueT < 0 && !this.auto) this.queue = null;
    if (this.hp <= 0) { if (N.done && N.name === 'death' && (this.deadT += dt) > .8) { this.hp = 100; this.inv = 2; for (const f of this.foes) if (f.on && !f.dead) { f.dead = true; f.fall(f.pos.clone().sub(this.P).setY(0).normalize()); } N.play('idle', { blend: .7 }); } return; }
    // 공격 중에는 겨눈 적을 향해 돈다
    if (this.aim && this.aimT > 0) { this.aimT -= dt; if (!this.aim.dead) { const d = this.aim.pos.clone().sub(this.P), a = wrap(Math.atan2(d.x, d.z) - N.yaw); N.yaw += Math.max(-13 * dt, Math.min(13 * dt, a)); } }
    // 연속 베기: 다시 눌러야 다음 타가 이어진다
    if (N.name === 'combo') { if (this.stage === 1 && N.t > .12 + .47) { if (this.press > 0 || !this.combat) { this.stage = 2; this.press = Math.max(0, this.press - 1); this.reaim(); } else { this.go('outA', .06); return; } } else if (this.stage === 2 && N.t > .12 + .98) { if (this.press > 0 || !this.combat) { this.stage = 3; this.press = 0; this.reaim(); } else { this.go('outB', .06); return; } } }
    if (this.queue && this.can() && !(N.name === 'combo' && this.stage < 3 && this.queue === 'combo')) { const q = this.queue; this.queue = null; this.go(q, .1); return; } if (N.name === 'combo' && this.queue === 'combo' && this.stage < 3) this.queue = null;
    if (I.l > .15 && this.can()) { this.hold = null; N.yaw += Math.max(-10 * dt, Math.min(10 * dt, wrap(I.a - N.yaw) * 13 * dt)); const w = I.walk ? 'walk' : 'run'; if (N.name !== w) N.play(w, { blend: .16 }); }
    else if (I.l <= .15) { if (this.hold && this.can()) { if (N.name !== this.hold) N.play(this.hold, { blend: .2 }); } else if (N.mv.speed || (N.done && N.name !== 'idle' && N.name !== 'death')) N.play('idle', { blend: N.mv.speed ? .26 : .15 }); } }
  reaim() { this.aim = this.nearest(3.8); this.aimT = .3; }
  shake(a, t) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); this.shakeD = this.shakeT; }
  strike() { const N = this.N, S = N.sword; if (!N.live || N.mv.loop) return; if (this.swung !== N.swing) { this.swung = N.swing; play('swing'); } const p2 = S.o, q2 = S.o.clone().addScaledVector(S.d, BLADE * 1.3), at = V();
    for (const f of this.foes) { if (!f.on || f.dead || f.hitSwing === N.swing || f.op.value < .5) continue; const lo = f.pose.p[B.calf_l].clone().lerp(f.pose.p[B.calf_r], .5), hi = f.pose.p[B.Head]; const flat = f.pos.clone().sub(this.P).setY(0); const near = segDist(p2, q2, lo, hi, at) <= .42, off = Math.abs(wrap(Math.atan2(flat.x, flat.z) - N.yaw)), wide = N.name === 'dash' ? 2.4 : 1.15; if (N.mv.hidden || flat.length() > 2.5 || !(near || (flat.length() < 1.9 && off < wide))) continue; if (!near) at.copy(f.mid); // 칼이 스쳤거나, 바로 앞 부채꼴 안
      f.hitSwing = N.swing;
      const key = N.name === 'combo' && this.stage === 3 ? 'combo3' : N.name, [dm, pw] = POW[key] || [15, 2]; const dmg = Math.round(dm * (.9 + Math.random() * .25)), dir = flat.lengthSq() > .02 ? flat.normalize() : V(Math.sin(N.yaw), 0, Math.cos(N.yaw)); const heavy = pw > 3; f.hurt(dmg, dir, pw); const kill = f.dead;
      this.fx.slash(at.clone().setY(Math.max(.7, Math.min(1.3, at.y))), dir, pw, kill); this.stop = Math.max(this.stop, kill ? .15 : heavy ? .115 : .06); this.shake(kill ? 4.5 : heavy ? 3.6 : 1.8, kill ? .28 : heavy ? .24 : .14); this.kick.addScaledVector(dir, heavy ? .22 : .1); this.nums.push({ p: hi.clone().add(V(0, .35, 0)), n: dmg, age: 0, big: heavy, x: (Math.random() - .5) * .3 }); this.combo++; this.comboT = 2.2; play(heavy ? 'heavy' : 'hit'); if (heavy && navigator.vibrate) try { navigator.vibrate(18); } catch {}
      if (kill) { this.kills++; if (N.name === 'iai' || !this.alive().length) this.slow = .55; } } }
  bitten(f) { const N = this.N, d = this.P.clone().sub(f.pos).setY(0), D = d.length(), ahead = Math.abs(wrap(Math.atan2(d.x, d.z) - f.yaw)) < 1; if (D > 1.75 || !ahead || this.hp <= 0) return; const face = Math.abs(wrap(Math.atan2(-d.x, -d.z) - N.yaw)) < 1.9; d.normalize();
    if (N.name === 'block' && N.t < 1.25 && N.t > .05 && face) { const at = N.sword.o.clone().addScaledVector(N.sword.d, .35); this.fx.spark(at, d.clone().negate()); f.hurt(4, d.clone().negate(), 3); f.cool = 2.2; this.stop = .13; this.shake(3, .2); this.nums.push({ p: at.add(V(0, .7, 0)), t: '막음', age: 0, big: 1, x: 0 }); play('parry'); N.t = Math.max(N.t, .95); return; }
    if (this.inv > 0 || (N.name === 'dash' && N.t > .15 && N.t < .75)) return; this.hp = Math.max(0, this.hp - 12); this.red = 1; this.inv = .9; this.combo = 0; this.stop = .08; this.shake(4, .25); play('hurt'); this.fx.slash(this.P.clone().setY(1.1), d, 1.5, false); this.nums.push({ p: this.P.clone().setY(2), n: 12, age: 0, hurt: 1, x: 0 }); this.queue = null;
    if (this.hp <= 0) { this.deadT = 0; this.slow = .8; N.play('death', { blend: .1 }); } else if (this.can() || N.name === 'block') { N.yaw = Math.atan2(-d.x, -d.z); N.play('hurt', { blend: .05 }); } }
  // 실제 흐른 시간만큼 전진. 멈춤과 느려짐은 여기서 건다.
  step(real) { this.time += real; this.shakeT -= real; if (this.shakeT <= 0) this.shakeA = 0; this.red = Math.max(0, this.red - real * 2.5); this.kick.multiplyScalar(Math.exp(-9 * real)); for (const n of this.nums) n.age += real; this.nums = this.nums.filter(n => n.age < .9); if ((this.comboT -= real) < 0) this.combo = 0;
    const k = this.shakeA * Math.max(0, this.shakeT / (this.shakeD || 1)); this.R.shake[0] = k * Math.sin(this.time * 95); this.R.shake[1] = k * .7 * Math.cos(this.time * 77);
    if (this.stop > 0) { this.stop -= real; for (const f of this.foes) f.jit = f.flash.value ? (Math.floor(this.time * 40) % 2 ? .03 : -.03) : 0; this.fx.step(real * .25); return; } for (const f of this.foes) f.jit = 0;
    let dt = real; if (this.slow > 0) { this.slow -= real; dt *= .3; } this.acc += dt; while (this.acc >= H && this.stop <= 0) { this.acc -= H; this.sub(H); } if (this.stop > 0) this.acc = 0; }
  sub(dt) { const N = this.N; this.inv -= dt; this.drive(dt); const nb = N.state.slide > .1 && N.state.draw < .1; if (nb) this.nt = 1; else if (this.nt && N.state.slide <= .02) { this.nt = 0; play('noto'); } N.step(dt); this.strike(); const p = this.P;
    for (const f of this.foes) { if (!f.on) continue; const ev = f.step(dt, p, this); if (ev === 'warn') { this.fx.glint(f.pose.bonePoint(B.Head, V(0, 1.66, .1), V())); play('warn'); } else if (ev === 'hit') this.bitten(f); if (f.dead && !f.gone && f.t > 1.1) { f.gone = 1; this.fx.soul(f.mid); } if (!f.dead) f.gone = 0; }
    // 서로 겹치지 않게
    for (const f of this.foes) { if (!f.on || f.down) continue; for (const o of this.foes) if (o !== f && o.on && !o.down) { const d = f.pos.clone().sub(o.pos), l = d.length(); if (l < .85 && l > .01) f.pos.addScaledVector(d, (.85 - l) / l * .12); } const d = f.pos.clone().sub(p).setY(0), l = d.length(), min = f.s === 'claw' ? .6 : .72; if (l < min && l > .01) f.pos.addScaledVector(d, (min - l) / l * .25); }
    if (this.aim && this.aim.on && !this.aim.dead && !N.mv.loop && !N.mv.hidden && !(N.t >= (N.mv.free ?? 9))) { const f = this.aim, d = f.pos.clone().sub(this.P).setY(0), l = d.length(), want = 1.02; if (l < want && l > .01) { const e = Math.min(want - l, 7 * dt); N.base.addScaledVector(d, -e / l); } }
    if (this.combat && this.hp > 0 && (this.spawnT -= dt) < 0) { if (this.alive().length < this.max) { this.start(p); this.spawnT = .7; } else this.spawnT = .9; }
    for (const f of this.foes) if (f.on && !f.dead && f.pos.distanceTo(p) > 11) { f.on = false; f.show(false); }
    this.fx.step(dt); }
  setCombat(v) { this.combat = v; if (!v) for (const f of this.foes) { f.on = false; f.show(false); } this.hp = 100; }
  flush() { this.N.flush(); for (const f of this.foes) f.flush(); this.fx.flush(); }
}
