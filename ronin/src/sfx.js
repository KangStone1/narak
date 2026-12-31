// 효과음: 전부 그 자리에서 만든다. 첫 터치 이후에만 소리가 난다.
let C = null, out, noise; export const sfx = { mute: false };
export function wake() { if (C) { if (C.state === 'suspended') C.resume(); return; } try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = C.createDynamicsCompressor(); const g = C.createGain(); g.gain.value = .7; out.connect(g).connect(C.destination); noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
const nz = (t, dur, f0, f1, q, v, type = 'bandpass') => { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .15); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5, dur + .05); };
const tn = (t, dur, f0, f1, v, type = 'sine') => { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
const S = {
  swing: t => { const k = .9 + Math.random() * .3; nz(t, .18, 900 * k, 3800 * k, 1.2, .35); },
  hit: t => { tn(t, .13, 190, 48, .8); nz(t, .07, 2600, 700, .8, .8); nz(t + .015, .22, 5200, 1800, 2.5, .3); },
  heavy: t => { tn(t, .28, 150, 34, 1.1); nz(t, .1, 1900, 380, .7, 1); nz(t + .02, .4, 6000, 1500, 2, .4); },
  parry: t => { for (const [f, v] of [[2130, .3], [3170, .22], [4710, .14], [6230, .08]]) tn(t, .7, f, f * .985, v, 'triangle'); nz(t, .05, 7000, 4000, 1, .7); },
  hurt: t => { tn(t, .22, 110, 45, 1); nz(t, .14, 700, 250, .8, .8); }, warn: t => tn(t, .16, 1500, 1900, .07, 'triangle'),
  noto: t => { nz(t, .12, 3500, 6500, 4, .12); nz(t + .16, .03, 2400, 1800, 3, .4); }, draw: t => nz(t, .22, 3000, 8000, 6, .22),
};
export const play = n => { if (C && !sfx.mute && C.state === 'running') S[n](C.currentTime); };
