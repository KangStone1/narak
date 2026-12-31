// 동작표: 모션 클립을 섞고 시간을 비틀어 낭인의 동작을 만든다. 모두 칼을 꽂은 자세에서 시작해 꽂은 자세로 끝난다.
import { Vector3 } from 'three';
import { CLIPS, Pose, B, euler } from './rig.js';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const bump = (a, b, c, d, t) => sm(a, b, t) * (1 - sm(c, d, t));
const X = new Vector3(1, 0, 0);
const scratch = new Pose();
// 디딘 발이 미끄러지지 않는 이동 속도를 클립에서 잰다
function speed(name, pose = (P, t) => P.sample(name, t)) { const c = CLIPS[name], h = 1 / 60, P = new Pose(); let s = 0, n = 0; for (let t = 0; t < c.dur - h; t += h) { pose(P, t); P.fk(); const f = P.p[B.ball_l].y < P.p[B.ball_r].y ? B.ball_l : B.ball_r, y = P.p[f].y, z = P.p[f].z; pose(P, t + h); P.fk(); if (y < .045) { s += (z - P.p[f].z) / h; n++; } } return n ? s / n : 1; }
const end = name => { const c = CLIPS[name], o = (c.n - 1) * 3, i = CLIPS.Idle_Loop.p; return new Vector3(c.p[o] - i[0], 0, c.p[o + 2] - i[2]); };
function stand(P, t) { P.sample('Idle_Loop', t, true); P.rotate(B.spine_01, euler(X, .035 * Math.sin(t / 2.5 * 2 * Math.PI))); P.rotate(B.neck_01, euler(X, .06)); return P; }
// 납도: a 시점부터 1.15초
export function noto(s, t, a) { if (t < a) return; const k = t - a; s.draw = 1 - sm(0, .42, k); s.slide = k < .5 ? .36 : .36 * (1 - sm(.5, .86, k)); s.rgrip = Math.max(s.rgrip, sm(0, .3, k) * (1 - sm(.92, 1.2, k))); s.lhand = Math.max(s.lhand, sm(.05, .4, k)); }
function draw(s, t, a) { if (t < a) { s.draw = 0; s.slide = 0; return; } const k = t - a; s.slide = .4 * sm(0, .05, k); s.draw = sm(.03, .1, k); s.rgrip = Math.max(s.rgrip, 1 - sm(.08, .14, k)); }
const loco = (name, spd, st) => { const v = speed(name) * spd, d = CLIPS[name].dur / spd; return { dur: d, loop: true, speed: v, pose(P, t, s) { P.sample(name, t * spd, true); Object.assign(s, st); } }; };
// 가볍게 뛰기: 뛰는 동작에 선 자세를 섞어 보폭을 줄인다. 이동 속도는 줄어든 보폭에서 다시 잰다
const jog = (spd, calm) => { const c = 'Jog_Fwd_Loop', f = (P, t) => P.sample(c, t, true).blend(scratch.sample('Idle_Loop', 0), calm); return { dur: CLIPS[c].dur / spd, loop: true, speed: speed(c, f) * spd, pose(P, t, s) { f(P, t * spd); Object.assign(s, { lhand: 1, hat: .04, dust: .12 }); } }; };
const rec = (clip, free) => ({ hidden: true, hot: 0, free, dur: 2.2, get travel() { return end(clip).sub(end(clip.slice(0, -4))); }, pose(P, t, s) { const a = end(clip.slice(0, -4)); P.sample(clip, t); P.hip.sub(a); s.draw = 1; if (t > .7) { scratch.copy(P); stand(P, t); P.hip.add(this.travel); scratch.blend(P, sm(.7, 1.2, t)); P.copy(scratch); } if (t > .7) noto(s, t, .85); } });
export const MOVES = {
  idle: { ko: '대기', dur: 5, loop: true, pose(P, t, s) { stand(P, t); s.lhand = 1; s.hat = .14 + .03 * Math.sin(t / 5 * 2 * Math.PI); } },
  walk: { ko: '걷기', ...loco('Walk_Loop', .92, { lhand: 1, hat: .14 }) },
  run: { ko: '달리기', ...jog(.88, .2) },
  iai: { ko: '발도', hot: 1.2, free: 1.42, dur: 3.7, travel: end('Sword_Regular_A_Rec'), pose(P, t, s) {
    stand(P, t); const low = sm(0, .4, t); scratch.sample('Crouch_Idle_Loop', t * .5, true); P.blend(scratch, low * .8); P.rotate(B.spine_01, euler(X, low * .12)); s.rgrip = sm(.05, .32, t); s.lhand = 1 - sm(1.0, 1.1, t); s.hat = .12 + .1 * low;
    const g = t - .95; if (g > 0) { scratch.sample('Sword_Regular_A', .05 + g * 1.05); if (g > .36) { const h = g - .36; if (h > .42) scratch.sample('Sword_Regular_A_Rec', h - .42); s.hat = .1; } P.blend(scratch, sm(0, .1, g)); s.dust = g < .45 ? 1 : 0; }
    draw(s, t, 1.08); if (t > 1.3) noto(s, t, 2.3); if (t > 2.65) { scratch.copy(P); stand(P, t); P.hip.add(this.travel); scratch.blend(P, sm(2.65, 3.2, t)); P.copy(scratch); } } },
  combo: { ko: '연속 베기', hot: 0.32, free: 1.85, dur: 4.1, travel: end('Sword_Regular_Combo'), pose(P, t, s) {
    stand(P, t); s.rgrip = sm(0, .16, t); s.lhand = 1 - sm(.1, .25, t); const c = t - .12; if (c > 0) { scratch.sample('Sword_Regular_Combo', c); P.blend(scratch, sm(0, .12, c)); } s.dust = bump(.2, .25, 1.7, 1.8, t) * .5;
    draw(s, t, .2); if (t > 1) noto(s, t, 2.75); if (t > 2.6) { scratch.copy(P); stand(P, t); P.hip.add(this.travel); scratch.blend(P, sm(2.6, 3.2, t)); P.copy(scratch); } } },
  cleave: { ko: '내려베기', hot: 0.5, free: 1.45, dur: 3.4, travel: new Vector3(0, 0, 0), pose(P, t, s) {
    stand(P, t); s.rgrip = sm(.05, .3, t); s.lhand = 1 - sm(.3, .45, t); const c = t - .3; let u = c < .45 ? c * .8 : c < .8 ? .36 + (c - .45) * 1.25 : c < 1.1 ? .7975 + (c - .8) * .25 : .8725 + (c - 1.1); if (c > 0) { scratch.sample('Sword_Attack', u); P.blend(scratch, sm(0, .25, c)); } s.dust = bump(1.0, 1.05, 1.2, 1.25, t);
    draw(s, t, .38); s.two = bump(.5, .75, 1.7, 2.0, t); if (t > 1) noto(s, t, 2.0); const e = sm(1.7, 2.25, t); if (e > 0) { scratch.copy(P); stand(P, t); scratch.blend(P, e); P.copy(scratch); } } },
  dash: { ko: '돌진 베기', hot: 0.32, free: 1.0, dur: 3.1, travel: end('Sword_Dash_RM'), pose(P, t, s) {
    stand(P, t); s.rgrip = sm(0, .18, t); s.lhand = 1 - sm(.1, .25, t); const c = t - .12; if (c > 0) { scratch.sample('Sword_Dash_RM', c); P.blend(scratch, sm(0, .12, c)); } s.dust = bump(.2, .25, .8, .9, t);
    draw(s, t, .2); if (t > .9) noto(s, t, 1.6); if (t > 1.45) { scratch.copy(P); stand(P, t); P.hip.add(this.travel); scratch.blend(P, sm(1.45, 1.95, t)); P.copy(scratch); } } },
  block: { ko: '막기', hot: 0.28, free: 0.55, dur: 3.0, travel: new Vector3(0, 0, 0), pose(P, t, s) {
    stand(P, t); s.rgrip = sm(0, .15, t); s.lhand = 1 - sm(.1, .3, t); const c = t - .1; if (c > 0) { scratch.sample('Sword_Block', c < .5 ? c : c < 1.1 ? .5 + (c - .5) * .5 : .8 + (c - 1.1)); P.blend(scratch, bump(0, .15, 1.35, 1.7, c)); }
    draw(s, t, .16); s.two = bump(.25, .4, 1.4, 1.6, t); if (t > .9) noto(s, t, 1.6); } },
  // 연속 베기를 1타·2타에서 멈췄을 때의 마무리
  outA: rec('Sword_Regular_A_Rec', .14), outB: rec('Sword_Regular_B_Rec', .16),
  roll: { ko: '구르기', dur: .74, free: .56, travel: new Vector3(0, 0, 2.9), pose(P, t, s) { const k = t / .74; P.sample('Roll', .06 + k * 1.2); P.hip.x = 0; P.hip.z = -.05; s.move.set(0, 0, 2.9 * (1 - (1 - k) ** 1.7)); s.dust = k > .15 && k < .7 ? .7 : 0; s.hat = 0; } },
  down: { hidden: true, dur: 2.0, free: 1.75, travel: new Vector3(0, 0, -1.6), pose(P, t, s) { if (t < .72) P.sample('Hit_Knockback', .05 + t * 1.08); else P.sample('LayToIdle', (t - .72) * 1.3); s.move.set(0, 0, -1.6 * sm(0, .7, t)); s.dust = t > .3 && t < .5 ? 1 : 0; } },
  hurt: { ko: '피격', free: .28, dur: 1.0, travel: new Vector3(0, 0, 0), pose(P, t, s) { stand(P, t); s.lhand = 1 - .8 * bump(0, .06, .3, .6, t); scratch.sample('Hit_Head', Math.min(t * 1.1, .43)); P.blend(scratch, bump(0, .04, .25, .6, t)); const k = bump(0, .07, .2, .75, t); P.rotate(B.spine_01, euler(X, -.28 * k)); P.hip.z -= .07 * k; s.hat = .14 - .25 * k; } },
  death: { ko: '쓰러짐', dur: 3.4, travel: new Vector3(0, 0, 0), pose(P, t, s) { stand(P, t); scratch.sample('Death01', t); P.blend(scratch, sm(0, .2, t)); s.lhand = 1 - sm(0, .3, t); s.dust = bump(1.1, 1.15, 1.3, 1.35, t); } },
};
