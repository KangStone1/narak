// 폐사당: 벽·기둥·화로·제단. 카메라 쪽 벽은 걷어 내고, 앞을 가리는 기둥은 흐려진다.
import * as THREE from 'three';
export const HX = 7.5, HZ = 7; const V = (x, y, z) => new THREE.Vector3(x, y, z);
class Build { // 상자와 원기둥을 한 메시로 모은다. k: 재질 번호
  constructor() { this.p = []; this.n = []; this.u = []; this.r = []; this.i = []; }
  add(g, k, m, metric) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.r.push(k, 0, 0); if (metric) { const ax = Math.abs(N.getX(i)) > .7; this.u.push(ax ? P.getZ(i) : P.getX(i), Math.abs(N.getY(i)) > .7 ? P.getZ(i) : P.getY(i)); } else this.u.push(U.getX(i), 1 - U.getY(i)); } return this; }
  box(k, x, y, z, w, h, d, ry = 0, rz = 0, metric = true) { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), V(1, 1, 1)); return this.add(new THREE.BoxGeometry(w, h, d), k, m, metric); }
  cyl(k, x, y, z, r0, r1, h, s = 12) { const m = new THREE.Matrix4().makeTranslation(x, y, z); return this.add(new THREE.CylinderGeometry(r1, r0, h, s), k, m, false); }
  geo() { const g = new THREE.BufferGeometry(); for (const [n, a, c] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['rest', this.r, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, c)); return g; }
}
export class Room {
  constructor(R) {
    this.R = R; this.ms = []; const mk = (b, o) => { const m = R.mesh(b.geo(), 'room', o); this.ms.push(m); return m; };
    // 벽 네 면: [바깥 방향, 메시, 낮은 턱]
    const wall = (nx, nz) => { const L = nx ? HZ * 2 + .8 : HX * 2 + .8, b = new Build(), x = nx * (HX + .2), z = nz * (HZ + .2), box = (w, h, y, k = 0, d = .4, off = 0) => b.box(k, x - nx * off, y, z - nz * off, nx ? d : w, h, nx ? w : d); box(L, 3.6, 1.8); box(L, .3, .15, 0, .4, .12); const n = nx ? 4 : 5; for (let i = 0; i <= n; i++) { const t = (i / n - .5) * (L - .8); b.box(1, nx ? x - nx * .22 : t, 1.8, nz ? z - nz * .22 : t, .3, 3.6, .3); }
      if (nz === -1) { for (const s of [-1, 1]) { b.box(5, s * 3, 1.75, z + .33, 1.15, 2.3, .02, 0, 0, false); } }
      else if (nx) for (const t of [-3.4, 3.4]) b.box(5, x - nx * .33, 1.8, t * .98 + 1.7, 1.05, 2.2, .02, Math.PI / 2, 0, false);
      const low = new Build(); low.box(0, x, .13, z, nx ? .4 : L, .26, nx ? L : .4); return { n: V(nx, 0, nz), hi: mk(b), lo: mk(low) }; };
    this.walls = [wall(0, -1), wall(-1, 0), wall(0, 1), wall(1, 0)];
    // 제단과 붉은 문, 금줄
    const b = new Build(); b.box(0, 0, .11, -6.1, 5.2, .22, 1.7); b.box(0, 0, .3, -6.4, 4.2, .2, 1.1); for (const s of [-1, 1]) { b.cyl(4, s * 1.55, 1.65, -6.35, .15, .12, 2.9, 10); b.box(1, s * 1.55, .32, -6.35, .42, .28, .42); } b.box(4, 0, 3.05, -6.35, 4.3, .2, .26); b.box(4, 0, 2.6, -6.35, 3.5, .14, .16); b.box(2, 0, 3.2, -6.35, 4.7, .12, .34);
    for (let i = 0; i < 9; i++) { const t = i / 8 * 2 - 1; b.box(6, t * 1.4, 2.42 + t * t * .16, -6.27, .37, .09, .09, 0, t * .22); if (i % 2) b.box(3, t * 1.4, 2.12 + t * t * .16, -6.24, .15, .48, .015, 0, 0, false); }
    // 화로
    this.lamps = [[-2.6, -5.3, 1], [2.6, -5.3, 1], [-6.6, 1.2, .85], [6.6, 1.2, .85], [-5.6, 6.2, .7], [5.6, 6.2, .7]]; this.lamps.forEach(([x, z, w], i) => { b.cyl(2, x, .08, z, .24, .2, .16, 8); b.cyl(2, x, .5, z, .05, .05, .75, 6); b.cyl(2, x, .95, z, .13, .27, .2, 10); });
    // 꽂힌 칼과 비석, 잔해: 앞서 쓰러진 이들의 무덤
    let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (const [x, z] of [[-6.5, -3.9], [-5.7, -4.7], [-6.8, -5.1], [6.3, -4.4], [5.5, -5.2], [6.8, -3.2], [-6.9, 3.8], [6.9, 4.1], [-4.4, 6.5], [3.6, 6.6]]) { const a = rnd() * 3, t = (rnd() - .5) * .5; b.box(6, x, .38, z, .045, .8, .016, a, t); b.box(2, x + Math.sin(-t) * .42, .8, z, .13, .03, .07, a, t); b.box(1, x + Math.sin(-t) * .53, .92, z, .035, .22, .035, a, t); if (rnd() < .5) b.box(0, x + .4, .22, z - .2, .3, .5, .12, a * .3, t * .4); } for (let i = 0; i < 26; i++) { const e = rnd() < .5, x = e ? (rnd() < .5 ? -1 : 1) * (HX - .2 - rnd() * .7) : (rnd() * 2 - 1) * HX, z = e ? (rnd() * 2 - 1) * HZ : (rnd() < .5 ? -1 : 1) * (HZ - .2 - rnd() * .5), q = .08 + rnd() * .2; b.box(0, x, q * .35, z, q * 1.5, q * .8, q, rnd() * 3, rnd() * .4); }
    this.decor = mk(b);
    this.pillars = [[-3.9, -2.4], [3.9, -2.4], [-3.9, 2.8], [3.9, 2.8]].map(([x, z]) => { const c = new Build(); c.cyl(0, 0, .1, 0, .56, .5, .2, 10); c.cyl(1, 0, 1.55, 0, .36, .33, 2.9, 14); c.box(3, 0, 1.2, .37, .16, .46, .015, 0, 0, false); c.box(3, .37, 1.25, 0, .16, .46, .015, Math.PI / 2, 0, false); const op = { value: 1 }, m = mk(c, { op, shadow: 1 }); m.position.set(x, 0, z); const d = new Build(); d.cyl(0, 0, .1, 0, .56, .5, .2, 10); d.cyl(1, 0, .36, 0, .36, .34, .5, 12); for (let i = 0; i < 9; i++) { const a = i * .7, r = .5 + rnd() * .7; d.box(1, Math.cos(a) * r, .09, Math.sin(a) * r, .14 + rnd() * .4, .14, .13, a * 2, .2); } const st = mk(d); st.position.set(x, 0, z); st.visible = false; return { x, z, m, st, op, alive: true }; });
    this.on = false; this.show(false);
  }
  show(v) { this.on = v; for (const m of this.ms) m.visible = v; this.R.uRoom.value = v ? 1 : 0; if (v) this.reset(); this.lamps.forEach(([x, z, w], i) => this.R.uLamp.value[i].set(x, 1.05, z, v ? w : 0)); }
  reset() { for (const p of this.pillars) { p.alive = true; p.m.visible = true; p.st.visible = false; } }
  smash(p) { p.alive = false; p.m.visible = false; p.st.visible = true; }
  update(yaw, at, dt) { this.R.uTime.value += dt; if (!this.on) return; const f = V(Math.sin(yaw), 0, Math.cos(yaw)), r = V(f.z, 0, -f.x); for (const w of this.walls) { const hide = w.n.dot(f) > -.12; w.hi.visible = !hide; w.lo.visible = hide; } for (const p of this.pillars) { const d = V(p.x - at.x, 0, p.z - at.z), a = d.dot(f), b = Math.abs(d.dot(r)), t = a > .1 && a < 4.5 && b < .95 ? .08 : 1; p.op.value += (t - p.op.value) * Math.min(1, dt * 9); if (p.op.value > .99) p.op.value = 1; } }
  // 벽·기둥에 막힌 만큼 밀어낼 양
  push(pos, r) { const o = V(0, 0, 0); if (!this.on) return o; const x = Math.max(-HX + r, Math.min(HX - r, pos.x)), z = Math.max((Math.abs(pos.x) < 2.7 ? -5.15 : -HZ) + r, Math.min(HZ - r, pos.z)); o.set(x - pos.x, 0, z - pos.z); for (const p of this.pillars) { const dx = pos.x - p.x, dz = pos.z - p.z, l = Math.hypot(dx, dz), m = (p.alive ? .42 : .36) + r; if (l < m && l > 1e-4) { o.x += dx / l * (m - l); o.z += dz / l * (m - l); } } return o; }
  hitPillar(pos, r) { return this.pillars.find(p => p.alive && Math.hypot(pos.x - p.x, pos.z - p.z) < r + .45); }
}
// 바닥 예고와 충격파
export class Marks {
  constructor(R) { this.pool = Array.from({ length: 14 }, () => { const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rest = new THREE.BufferAttribute(new Float32Array(12), 3); g.setAttribute('rest', rest); const m = R.mesh(g, 'mark', { bias: .03 }); m.visible = false; return { m, rest, on: false }; }); }
  // kind 0 원 1 길 2 충격파 3 갈라짐
  add(kind, x, z, w, h, life, o = {}) { const q = this.pool.find(q => !q.on) || this.pool[13]; Object.assign(q, { on: true, kind, life, age: 0, red: 0, grow: true, cb: null, ...o }); q.m.position.set(x, kind === 3 ? .006 : .01, z); q.m.scale.set(w, 1, h); q.m.rotation.y = o.yaw || 0; q.m.visible = true; return q; }
  clear() { for (const q of this.pool) { q.on = false; q.m.visible = false; } }
  step(dt) { for (const q of this.pool) if (q.on && (q.age += dt) >= q.life) { q.on = false; q.m.visible = false; } }
  flush() { for (const q of this.pool) if (q.on) { const k = q.age / q.life; for (let i = 0; i < 4; i++) q.rest.setXYZ(i, q.kind === 2 ? 1 - (1 - k) ** 2 : k, q.kind, q.red); q.rest.needsUpdate = true; if (q.kind === 3 && k > .85) q.m.visible = Math.floor(q.age * 20) % 2 === 0; } }
}
