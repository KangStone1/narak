import { PixelRenderer } from './render.js'; import { Ronin } from './ronin.js'; import { MOVES } from './moves.js'; import { CLIPS } from './rig.js';
const c = document.querySelector('canvas'); const R = new PixelRenderer(c, 120, 120); const N = new Ronin(R);
Object.assign(window, { R, N, MOVES, CLIPS });
// 한 동작을 순서대로 찍어 한 장으로
window.sheet = (name, { from = 0, to, n = 8, yaw = .7, theme = 'night', W = 120, H = 120, px = .021, pitch = .5, warm = 0, cols = 8 } = {}) => {
  R.theme(theme); R.size(W, H); R.px = px; R.yaw = yaw; R.pitch = pitch; N.play(name); const rows = Math.ceil(n / cols), o = document.createElement('canvas'); o.width = W * cols; o.height = H * rows; const g = o.getContext('2d');
  to ??= N.mv.raw ? CLIPS[N.mv.raw].dur : N.mv.dur; const dt = 1 / 120; let T = 0; const go = x => { while (T < x - 1e-6) { N.step(dt); T += dt; } }; go(warm);
  for (let i = 0; i < n; i++) { go(warm + from + (to - from) * i / n); N.flush(); const h = N.pose.p[1]; R.target.set(h.x, .8, h.z); R.render(); g.drawImage(c, i % cols * W, Math.floor(i / cols) * H); } return o.toDataURL(); };
// 8방향 스프라이트: 같은 순간을 여덟 각도에서 찍는다
window.sprites = (name, { n, cell = 128, px = .021, pitch = .5, warm = 0 }) => { R.theme('sprite'); R.size(cell, cell); R.px = px; R.pitch = pitch; N.play(name); const o = document.createElement('canvas'); o.width = cell * n; o.height = cell * 8; const g = o.getContext('2d'), d = N.mv.dur, dt = 1 / 120; let T = 0; const go = x => { while (T < x - 1e-6) { N.step(dt); T += dt; } }; go(warm * d);
  for (let i = 0; i < n; i++) { go(warm * d + d * i / n); const h = N.pose.p[1]; R.target.set(h.x, .8, h.z); for (let k = 0; k < 8; k++) { R.yaw = k * Math.PI / 4; N.flush(); R.render(); g.drawImage(c, i * cell, k * cell); } } return o.toDataURL(); };
// 영상: 동작을 이어서 찍는다
window.film = null; window.filmStart = (list, o) => { R.theme(o.theme); R.size(o.W, o.H); R.px = o.px; R.yaw = o.yaw; R.pitch = o.pitch; N.play(list[0][0]); for (let i = 0; i < (o.warm || 0) * 120; i++) N.step(1 / 120); let i = 0, left = list[0][1] || N.mv.dur, acc = 0; const h = N.pose.p[1]; R.target.set(h.x, .8, h.z); let alive = true;
  window.film = (count, fps) => { const out = []; for (let f = 0; f < count && alive; f++) { acc += 120 / fps; while (acc >= 1) { acc--; N.step(1 / 120); left -= 1 / 120; if (left <= 1e-6) { i++; if (i >= list.length) { alive = false; break; } N.play(list[i][0], { blend: .22 }); left = list[i][1] || N.mv.dur; } } const h = N.pose.p[1]; const k = o.lock ? 1 : .2; R.target.x += (h.x - R.target.x) * k; R.target.z += (h.z - R.target.z) * k; if (o.spin) R.yaw += o.spin / fps; N.flush(); R.render(); out.push(c.toDataURL().split(',')[1]); } return out; }; };
window.ready = true;
