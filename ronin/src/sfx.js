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
  heavySwing: t => { nz(t, .34, 320, 1400, 1, .7); tn(t, .3, 90, 60, .25); },
  slam: t => { tn(t, .55, 120, 26, 1.4); nz(t, .3, 900, 120, .6, 1.2); nz(t + .05, .5, 3000, 500, .8, .35); },
  rumble: t => { tn(t, .9, 60, 28, .9); nz(t, 1, 260, 90, .7, .8); }, leap: t => nz(t, .4, 250, 900, .8, .5),
  roar: t => { for (const [f, v] of [[92, .5], [138, .35], [71, .5]]) { tn(t, 1.4, f * 1.25, f * .7, v, 'sawtooth'); } nz(t, 1.4, 900, 350, .8, .7); },
  fall: t => { tn(t, 1.2, 180, 30, 1); nz(t, .8, 2500, 200, .7, .7); }, roll: t => nz(t, .3, 500, 1100, .8, .28), clear: t => { [220, 261.6, 329.6, 440].forEach((f, i) => tn(t + i * .16, 1.4, f, f, .16, 'triangle')); },
  drum: t => tn(t, .4, 105, 42, .55), rim: t => nz(t, .05, 1700, 900, 2, .16),
  noto: t => { nz(t, .12, 3500, 6500, 4, .12); nz(t + .16, .03, 2400, 1800, 3, .4); }, draw: t => nz(t, .22, 3000, 8000, 6, .22),
};
export const play = n => { if (C && !sfx.mute && C.state === 'running') S[n](C.currentTime); };
// 보스전 북소리
let dt = 0, step = 0; export function drums(now, phase) { if (!C || sfx.mute || !phase) { dt = now; return; } const L = phase > 1 ? .2 : .27; while (dt < now) { dt += L; const i = step++ % 16; if ([0, 3, 6, 8, 11].includes(i) || (phase > 1 && [13, 14].includes(i))) play('drum'); else if (i % 2 === 0) play('rim'); } }
