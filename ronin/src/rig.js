// 뼈대: 모든 회전은 "T포즈 기준 월드 회전 변화량(D)"으로 다룬다. 스키닝은 D*(v-t)+p 로 끝난다.
import { Vector3, Quaternion, Matrix4 } from 'three';
import raw from './motion.json';
const bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
export const BONES = raw.bones.map(b => ({ n: b.n, parent: b.p, t: new Vector3(...b.t), q: new Quaternion(...b.q) }));
export const NB = BONES.length;
export const B = Object.fromEntries(BONES.map((b, i) => [b.n, i]));
const KIDS = BONES.map((_, i) => { const r = []; for (let j = i; j < NB; j++) { let k = j; while (k > i) k = BONES[k].parent; if (k === i) r.push(j); } return r; });
export const MESH = { p: new Float32Array(bin(raw.mesh.p)), n: new Float32Array(bin(raw.mesh.n)), si: new Uint8Array(bin(raw.mesh.si)), sw: new Float32Array(bin(raw.mesh.sw)), ix: new Uint32Array(bin(raw.mesh.ix)) };
export const CLIPS = {};
{ const q = new Quaternion(), inv = BONES.map(b => b.q.clone().invert());
  for (const [name, c] of Object.entries(raw.clips)) {
    const src = new Int16Array(bin(c.q)), D = new Float32Array(src.length);
    for (let f = 0; f < c.n; f++) for (let b = 0; b < NB; b++) { const o = (f * NB + b) * 4; q.set(src[o], src[o + 1], src[o + 2], src[o + 3]).normalize().multiply(inv[b]).toArray(D, o); }
    CLIPS[name] = { n: c.n, dur: (c.n - 1) / raw.fps, D, p: new Float32Array(bin(c.p)) };
  } }
const Q1 = new Quaternion(), Q2 = new Quaternion(), V1 = new Vector3(), V2 = new Vector3();
export class Pose {
  constructor() { this.D = BONES.map(() => new Quaternion()); this.p = BONES.map(b => b.t.clone()); this.hip = new Vector3(); this.S = 1; }
  sample(name, t, loop) {
    const c = CLIPS[name]; if (!c) throw new Error('clip ' + name);
    if (loop) t = ((t % c.dur) + c.dur) % c.dur; else t = Math.min(Math.max(t, 0), c.dur);
    const f = t * raw.fps, a = Math.min(Math.floor(f), c.n - 1), b = Math.min(a + 1, c.n - 1), k = f - a;
    for (let i = 0; i < NB; i++) { Q1.fromArray(c.D, (a * NB + i) * 4); Q2.fromArray(c.D, (b * NB + i) * 4); this.D[i].copy(Q1).slerp(Q2, k); }
    this.hip.fromArray(c.p, a * 3).lerp(V1.fromArray(c.p, b * 3), k); return this;
  }
  copy(o) { for (let i = 0; i < NB; i++) this.D[i].copy(o.D[i]); this.hip.copy(o.hip); return this; }
  blend(o, k, from) { if (k <= 0) return this; const list = from === undefined ? null : KIDS[from]; if (list) for (const i of list) this.D[i].slerp(o.D[i], k); else { for (let i = 0; i < NB; i++) this.D[i].slerp(o.D[i], k); this.hip.lerp(o.hip, k); } return this; }
  rotate(bone, q) { for (const i of KIDS[bone]) this.D[i].premultiply(q); return this; }
  fk() { this.p[0].set(0, 0, 0);
    for (let i = 1; i < NB; i++) { const b = BONES[i]; if (i === B.pelvis) this.p[i].copy(this.hip); else this.p[i].copy(b.t).sub(BONES[b.parent].t).multiplyScalar(this.S).applyQuaternion(this.D[b.parent]).add(this.p[b.parent]); } return this; }
  place(q, pos) { this.hip.multiplyScalar(this.S).applyQuaternion(q).add(pos); for (let i = 0; i < NB; i++) { this.D[i].premultiply(q); } return this.fk(); }
  // 두 마디 역운동학. hint: 팔꿈치가 향할 방향(월드)
  ik(side, target, w, handQ, hint) {
    if (w <= 0) return; const u = B['upperarm_' + side], l = B['lowerarm_' + side], h = B['hand_' + side];
    const S = this.p[u], E = this.p[l], W = this.p[h], a = S.distanceTo(E), b = E.distanceTo(W);
    const T = W.clone().lerp(target, w), d3 = T.clone().sub(S), d = Math.min(Math.max(d3.length(), Math.abs(a - b) + .02), (a + b) * .995); d3.normalize();
    const pole = E.clone().sub(S); if (hint) pole.normalize().lerp(hint, w * .7); pole.addScaledVector(d3, -pole.dot(d3)).normalize();
    const x = (a * a + d * d - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x));
    const E2 = S.clone().addScaledVector(d3, x).addScaledVector(pole, y), T2 = S.clone().addScaledVector(d3, d);
    this.rotate(u, Q1.setFromUnitVectors(V1.copy(E).sub(S).normalize(), V2.copy(E2).sub(S).normalize())); this.fk();
    this.rotate(l, Q1.setFromUnitVectors(V1.copy(W).sub(E).normalize(), V2.copy(T2).sub(E).normalize())); this.fk();
    if (handQ) { const dq = this.D[h].clone().slerp(handQ, w).multiply(this.D[h].clone().invert()); this.rotate(h, dq); this.fk(); }
  }
  bonePoint(b, rest, out) { return out.copy(rest).sub(BONES[b].t).multiplyScalar(this.S).applyQuaternion(this.D[b]).add(this.p[b]); }
}
export const euler = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
const M = new Matrix4();
export const basisQ = (x, y, z, out = new Quaternion()) => out.setFromRotationMatrix(M.makeBasis(x, y, z));

// 자세대로 몸 표면을 옮긴다(낭인과 망자가 함께 쓴다)
const SM = new Float32Array(NB * 12);
export function skin(P, src, nrm, bp, bn) {
  const { si, sw } = MESH, np = src.length / 3;
  for (let b = 0; b < NB; b++) { const e = M.makeRotationFromQuaternion(P.D[b]).elements, t = BONES[b].t, p = P.p[b], o = b * 12; SM[o] = e[0]; SM[o + 1] = e[4]; SM[o + 2] = e[8]; SM[o + 4] = e[1]; SM[o + 5] = e[5]; SM[o + 6] = e[9]; SM[o + 8] = e[2]; SM[o + 9] = e[6]; SM[o + 10] = e[10]; if (P.S !== 1) for (const c of [0, 1, 2, 4, 5, 6, 8, 9, 10]) SM[o + c] *= P.S; for (let r = 0; r < 3; r++) SM[o + r * 4 + 3] = (r === 0 ? p.x : r === 1 ? p.y : p.z) - (SM[o + r * 4] * t.x + SM[o + r * 4 + 1] * t.y + SM[o + r * 4 + 2] * t.z); }
  for (let i = 0; i < np; i++) { const o = i * 3; for (let r = 0; r < 3; r++) { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (!w) continue; const q = si[i * 4 + k] * 12 + r * 4; a += w * (SM[q] * src[o] + SM[q + 1] * src[o + 1] + SM[q + 2] * src[o + 2] + SM[q + 3]); b += w * (SM[q] * nrm[o] + SM[q + 1] * nrm[o + 1] + SM[q + 2] * nrm[o + 2]); } bp[o + r] = a; bn[o + r] = b; } }
}
