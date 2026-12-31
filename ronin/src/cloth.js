// 천: 뼈에 붙는 목표점 + 거리 제약 + 캡슐 충돌. 아래로 갈수록 느슨해서 옷자락이 반 박자 늦게 따라온다.
import { BufferGeometry, BufferAttribute, Vector3 } from 'three';
const v = new Vector3(), w = new Vector3();
export class Cloth {
  constructor({ rows, cols, closed, point, bind, stiff, colliders, drag = .02, grav = 9.8, pad = 0, bend = .25, groundPad = .015, scale = 1 }) {
    Object.assign(this, { rows, cols, closed, colliders, drag, grav, pad: pad * scale, groundPad }); const n = this.n = rows * cols;
    this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.tg = new Float32Array(n * 3); this.k = new Float32Array(n); this.bind = []; this.rest = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, u = closed ? c / cols : c / (cols - 1), t = r / (rows - 1), p = point(u, t); this.rest.push(p); this.bind.push(bind(u, t, p)); this.k[i] = stiff(t, u); p.toArray(this.x, i * 3); }
    this.o.set(this.x); const C = []; const add = (a, b, s) => C.push([a, b, this.rest[a].distanceTo(this.rest[b]) * scale, s]);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, right = closed ? r * cols + (c + 1) % cols : (c + 1 < cols ? i + 1 : -1);
      if (right >= 0) add(i, right, .8); if (r + 1 < rows) { add(i, i + cols, 1); if (right >= 0) { add(i, right + cols, .3); add(right, i + cols, .3); } } if (r + 2 < rows) add(i, i + 2 * cols, bend); }
    this.C = C; this.ca = Int32Array.from(C.flatMap(c => [c[0] * 3, c[1] * 3])); this.cl = Float32Array.from(C.flatMap(c => { const a = this.k[c[0]] >= 1 ? 0 : 1, b = this.k[c[1]] >= 1 ? 0 : 1; return [c[2], a + b ? c[3] * a / (a + b) : 0, a + b ? c[3] * b / (a + b) : 0]; }));
    const g = this.geo = new BufferGeometry(), sc = closed ? cols + 1 : cols; this.sc = sc; const uv = [], ix = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < sc; c++) uv.push(c / (closed ? cols : cols - 1), r / (rows - 1));
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < sc - 1; c++) { const a = r * sc + c, b = a + 1, d = a + sc, e = d + 1; ix.push(a, d, b, b, d, e); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows * sc * 3), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(rows * sc * 3), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix);
  }
  targets(pose) { for (let i = 0; i < this.n; i++) { v.set(0, 0, 0); for (const [b, k] of this.bind[i]) v.addScaledVector(pose.bonePoint(b, this.rest[i], w), k); v.toArray(this.tg, i * 3); } }
  reset(pose) { this.targets(pose); this.x.set(this.tg); this.o.set(this.tg); }
  step(dt, pose, caps, wind, time) {
    this.targets(pose); const { x, o, tg, k, n } = this, g = this.grav * dt * dt, dr = this.drag;
    for (let i = 0; i < n; i++) { const j = i * 3, s = k[i]; if (s >= 1) { for (let a = 0; a < 3; a++) { o[j + a] = x[j + a]; x[j + a] = tg[j + a]; } continue; }
      const f = 1 + .5 * Math.sin(time * 9 + i * .7) + .3 * Math.sin(time * 23 + i * 1.9);
      for (let a = 0; a < 3; a++) { const vel = x[j + a] - o[j + a]; o[j + a] = x[j + a]; const wa = (a === 0 ? wind.x : a === 1 ? wind.y : wind.z) * dt * f; x[j + a] += vel + (wa - vel) * dr - (a === 1 ? g : 0); x[j + a] += (tg[j + a] - x[j + a]) * s; } }
    for (let it = 0; it < 4; it++) {
      const { ca, cl } = this; for (let q = 0, m = ca.length / 2; q < m; q++) { const wa = cl[q * 3 + 1], wb = cl[q * 3 + 2]; if (wa + wb === 0) continue; const A = ca[q * 2], D = ca[q * 2 + 1], L = cl[q * 3], dx = x[D] - x[A], dy = x[D + 1] - x[A + 1], dz = x[D + 2] - x[A + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - L) / d * (d < L ? .4 : 1);
        x[A] += dx * f * wa; x[A + 1] += dy * f * wa; x[A + 2] += dz * f * wa; x[D] -= dx * f * wb; x[D + 1] -= dy * f * wb; x[D + 2] -= dz * f * wb; }
      if (it % 2) this.collide(caps);
    }
  }
  collide(caps) { const { x, k, n } = this;
    for (const name of this.colliders) { const [a, b, ra, rb] = caps[name], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L2 = ex * ex + ey * ey + ez * ez || 1e-6;
      for (let i = 0; i < n; i++) { if (k[i] >= 1) continue; const j = i * 3; let t = ((x[j] - a.x) * ex + (x[j + 1] - a.y) * ey + (x[j + 2] - a.z) * ez) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = x[j] - a.x - ex * t, py = x[j + 1] - a.y - ey * t, pz = x[j + 2] - a.z - ez * t, r = ra + (rb - ra) * t + this.pad, d2 = px * px + py * py + pz * pz; if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-6, f = r / d - 1; x[j] += px * f; x[j + 1] += py * f; x[j + 2] += pz * f; } } }
    for (let i = 0; i < n; i++) if (x[i * 3 + 1] < this.groundPad) { x[i * 3 + 1] = this.groundPad; this.o[i * 3] += (x[i * 3] - this.o[i * 3]) * .3; this.o[i * 3 + 2] += (x[i * 3 + 2] - this.o[i * 3 + 2]) * .3; }
  }
  flush() { const P = this.geo.attributes.position.array, { rows, cols, sc, x } = this; for (let r = 0; r < rows; r++) for (let c = 0; c < sc; c++) { const s = (r * cols + c % cols) * 3, d = (r * sc + c) * 3; P[d] = x[s]; P[d + 1] = x[s + 1]; P[d + 2] = x[s + 2]; } this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    if (this.closed) { const N = this.geo.attributes.normal; for (let r = 0; r < rows; r++) { const a = r * sc, b = a + cols; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } }
}
