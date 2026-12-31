import { Vector3, Quaternion } from 'three';
import { PixelRenderer } from './render.js'; import { Ronin } from './ronin.js'; import { MOVES } from './moves.js'; import { B } from './rig.js';
const $ = s => document.querySelector(s), cv = $('#pix'), ov = $('#bones'), og = ov.getContext('2d');
const R = new PixelRenderer(cv, 200, 200), N = new Ronin(R); R.yaw = .85; R.pitch = .42;
let scale = 4, bones = false, demo = !matchMedia('(prefers-reduced-motion: reduce)').matches, demoI = 0, idleT = 0;
const DEMO = [['idle', 1.6], ['iai'], ['walk', 3], ['run', 2.4], ['dash'], ['combo'], ['idle', 1.2], ['cleave'], ['block'], ['run', 1.8]];
const THEME = [['night', '밤'], ['ink', '먹']]; let th = 0;
function fit() { const w = innerWidth, h = $('#stage').clientHeight; const W = Math.ceil(w / scale / 2) * 2, H = Math.ceil(h / scale / 2) * 2; R.size(W, H); cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px'; const d = Math.min(devicePixelRatio, 2); ov.width = w * d; ov.height = h * d; ov.style.width = w + 'px'; ov.style.height = h + 'px'; og.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', fit);
const keys = {}, stick = { x: 0, y: 0 }; const act = n => { demo = false; if (N.mv.speed || N.mv.loop || N.done || N.t > N.mv.dur * .62) { N.play(n, { blend: .1 }); mark(); } else queued = n; }; let queued = null;
const list = $('#moves'); for (const [k, m] of Object.entries(MOVES)) { const b = document.createElement('button'); b.textContent = m.ko; b.dataset.k = k; b.onclick = () => { hold = m.speed ? (hold === k ? null : k) : null; if (!m.speed) act(k); demo = false; }; list.append(b); } let hold = null;
const mark = () => { for (const b of list.children) b.setAttribute('aria-pressed', b.dataset.k === N.name); };
const KEY = { KeyJ: 'iai', KeyK: 'combo', KeyL: 'cleave', KeyU: 'dash', KeyI: 'block' };
addEventListener('keydown', e => { if (e.repeat && KEY[e.code]) return; keys[e.code] = 1; if (KEY[e.code]) act(KEY[e.code]); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => delete keys[e.code]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('pointerdown', e => { e.preventDefault(); act(b.dataset.act); });
$('#tb').onclick = e => { bones = !bones; e.currentTarget.setAttribute('aria-pressed', bones); };
$('#tt').onclick = e => { th = (th + 1) % THEME.length; R.theme(THEME[th][0]); document.body.dataset.t = THEME[th][0]; e.currentTarget.textContent = '배경: ' + THEME[th][1]; };
$('#ts').oninput = e => { scale = +e.target.value; R.px = .021 * scale / 4; fit(); };
$('#td').onclick = () => { demo = true; demoI = -1; hold = null; next(); };
function next() { demoI = (demoI + 1) % DEMO.length; const [n, d] = DEMO[demoI]; N.play(n, { blend: .22 }); demoLeft = d || MOVES[n].dur; mark(); } let demoLeft = DEMO[0][1];
// 끌어서 돌리기, 왼쪽 아래 조이스틱
{ const st = $('#stage'); let id = null, x0 = 0; st.addEventListener('pointerdown', e => { if (e.target.closest('button,#joy')) return; id = e.pointerId; x0 = e.clientX; st.setPointerCapture(id); }); st.addEventListener('pointermove', e => { if (e.pointerId !== id) return; R.yaw -= (e.clientX - x0) * .008; x0 = e.clientX; }); const up = e => { if (e.pointerId === id) id = null; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); }
{ const j = $('#joy'), k = j.firstElementChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; k.style.transform = `translate(${x * 36}px,${y * 36}px)`; }; j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const up = () => { id = null; stick.x = stick.y = 0; k.style.transform = ''; }; j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up); }
function control(dt) {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x, y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y; let l = Math.min(1, Math.hypot(x, y)); if (l > .15) { if (demo) { demo = false; N.play('idle', { blend: .12 }); } hold = null; } else l = 0;
  if (demo) { demoLeft -= dt; if (demoLeft <= 0) next(); return; }
  const free = N.mv.speed || N.name === 'idle', canMove = free || N.done || (N.t > N.mv.dur * .8);
  if (queued && (N.done || N.t > N.mv.dur * .62)) { N.play(queued, { blend: .12 }); queued = null; mark(); return; }
  if (l && canMove) { const a = Math.atan2(x, y) + R.yaw; let d = a - N.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); N.yaw += Math.max(-9 * dt, Math.min(9 * dt, d * 12 * dt)); const w = (keys.ShiftLeft || l < .6) ? 'walk' : 'run'; if (N.name !== w) { N.play(w, { blend: .16 }); mark(); } }
  else if (hold && canMove) { if (N.name !== hold) { N.play(hold, { blend: .2 }); mark(); } }
  else if (N.mv.speed || N.done && N.name !== 'death' && N.name !== 'idle') { N.play('idle', { blend: N.mv.speed ? .28 : .15 }); mark(); }
}
const CH = [['#f4f1e6', ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']], ['#7ce8d8', ['spine_03', 'upperarm_l', 'lowerarm_l', 'hand_l']], ['#f0b45c', ['spine_03', 'upperarm_r', 'lowerarm_r', 'hand_r']], ['#7ce8d8', ['pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l']], ['#f0b45c', ['pelvis', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']]];
function overlay() { og.clearRect(0, 0, ov.width, ov.height); if (!bones) return; const w = R.W * scale, h = R.H * scale; for (const [c, L] of CH) { const p = L.map(n => { const q = R.project(N.pose.p[B[n]]); return [q[0] * w, q[1] * h]; }); for (const [col, lw] of [['#0b0c12', 6], [c, 3]]) { og.strokeStyle = col; og.lineWidth = lw; og.lineJoin = 'round'; og.beginPath(); p.forEach((q, i) => i ? og.lineTo(...q) : og.moveTo(...q)); og.stroke(); } for (const q of p) { og.beginPath(); og.arc(q[0], q[1], 4.5, 0, 7); og.fillStyle = '#0b0c12'; og.fill(); og.lineWidth = 2; og.strokeStyle = c; og.stroke(); } } }
let last = performance.now(), acc = 0, fr = 0; const H = 1 / 120;
function tick(now) { requestAnimationFrame(tick); let dt = Math.min(.05, (now - last) / 1000); last = now; fr += dt; acc += dt; if (fr < 1 / 31) return; // 30장: 참고 영상과 같은 간격
  const f = fr; fr = 0; control(f); while (acc >= H) { acc -= H; N.step(H); } const h = N.pose.p[1], k = 1 - Math.exp(-7 * f); R.target.x += (h.x - R.target.x) * k; R.target.z += (h.z - R.target.z) * k; R.target.y = innerHeight > innerWidth ? .35 : .85; N.flush(); R.render(); overlay(); }
fit(); mark(); Object.assign(window, { N, R }); requestAnimationFrame(tick);
