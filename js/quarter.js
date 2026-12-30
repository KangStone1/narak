/*! 나락 © 2026 KangStone1. 무단 복제·재배포 금지 https://kangstone1.github.io/narak/ */
"use strict";
/* 고밀도 쿼터뷰 캐릭터.
   예전 캐릭터(128×84)보다 두 배 촘촘한 256×168 판에 그리고, 게임에는 같은 크기로 띄운다.
   몸은 땅 위의 좌표(앞, 오른쪽, 위)로 잡아 비스듬히 내려다본 화면으로 옮긴다.
   화면은 늘 오른쪽을 보고 그리며, 왼쪽은 game.js가 뒤집는다. */
{
  const W = yt.W * 2, H = yt.H * 2, CX = yt.CX * 2, GY = yt.FY * 2 - 2;
  const { sin, cos, PI, abs, max, min, round, floor, hypot, atan2 } = Math;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => max(a, min(b, v));

  /* ── 게임에 끼우기 ── */
  let fresh = false;                       // 방금 그린 것이 고밀도 판인가
  const out = new Uint32Array(W * H), outBytes = new Uint8Array(out.buffer);
  Object.defineProperty(g, "S", { get: () => 2, set() {}, configurable: true });   // 화면 버퍼 두 배
  const ROOM = H + 2, uvLow = g.UV.BXR; let uvHigh = null;
  const grow = () => {                     // 도트 묶음 그림 아래에 새 자리를 낸다
    const k = ATLAS_H / (ATLAS_H + ROOM), c = document.createElement("canvas");
    c.width = ATLAS_W; c.height = ATLAS_H + ROOM; c.getContext("2d").drawImage(g.acv, 0, 0);
    const gl = g.gl; gl.bindTexture(gl.TEXTURE_2D, g.tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const uv of new Set(Object.values(g.UV))) { uv[1] *= k; uv[3] *= k; }
    uvHigh = [1 / ATLAS_W, (ATLAS_H + 1) / c.height, (1 + W) / ATLAS_W, (ATLAS_H + 1 + H) / c.height];
  };
  if (g.acv) { grow(); typeof wt === "object" && wt && ss(); }
  else { const set = g.setAtlas; g.setAtlas = function (img) { set.call(this, img); grow(); }; }
  const raw = g.patchRaw;
  g.patchRaw = function (name, w, h, bytes) {
    if (name !== "BXR") return raw.call(this, name, w, h, bytes);
    if (!fresh || !uvHigh) { this.UV.BXR = uvLow; return raw.call(this, name, w, h, bytes); }
    this.UV.BXR = uvHigh;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tA);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 1, ATLAS_H + 1, W, H, gl.RGBA, gl.UNSIGNED_BYTE, outBytes);
  };
  const draw = yt.draw;
  yt.draw = o => { fresh = false; return draw(o); };
  // 작은 그림(초상, 잔상)용: 2×2 칸마다 가장 뚜렷한 색 하나를 고른다
  const low = new Uint32Array(yt.bytes.buffer);
  const shrink = () => {
    for (let y = 0; y < yt.H; y++) for (let x = 0; x < yt.W; x++) {
      const i = y * 2 * W + x * 2, q = [out[i], out[i + 1], out[i + W], out[i + W + 1]].filter(c => c);
      if (q.length < 2) { low[y * yt.W + x] = 0; continue; }
      let r = 0, gg = 0, b = 0; for (const c of q) { r += c & 255; gg += c >> 8 & 255; b += c >> 16 & 255; }
      const n = q.length; low[y * yt.W + x] = (255 << 24 | b / n << 16 | gg / n << 8 | r / n) >>> 0;
    }
  };
  yt.hi = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(outBytes), W, H), 0, 0); return c; };

  /* ── 색 ── */
  const hex = s => { const n = parseInt(s.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
  const mix = (a, b, k) => (255 << 24 | lerp(a >> 16 & 255, b >> 16 & 255, k) << 16 | lerp(a >> 8 & 255, b >> 8 & 255, k) << 8 | lerp(a & 255, b & 255, k)) >>> 0;
  const INK = hex("#1b0f22"), DUSK = hex("#2a1440"), GLOW = hex("#fff2d8");
  const ramp = (hi, mid, lo) => [mix(hi, GLOW, .28), hi, mid, lo, mix(lo, DUSK, .5)];   // 빛 → 그늘 다섯 단계

  /* ── 붓 ── */
  const lay = new Uint32Array(W * H); let x0, y0, x1, y1;
  const open = () => { lay.fill(0); x0 = W; y0 = H; x1 = y1 = 0; };
  const dot = (x, y, c) => {
    x = round(x); y = round(y); if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
    lay[y * W + x] = c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  };
  const over = (x, y, c) => { x = round(x); y = round(y); lay[y * W + x] && (lay[y * W + x] = c); };  // 이미 칠한 곳만
  const close = (dim = 0, ink = INK) => {
    for (let y = max(0, y0 - 1); y <= y1 + 1; y++) for (let x = max(0, x0 - 1); x <= x1 + 1; x++) {
      const i = y * W + x;
      if (lay[i]) out[i] = dim ? mix(lay[i], DUSK, dim) : lay[i];
      else if (lay[i - 1] || lay[i + 1] || lay[i - W] || lay[i + W]) out[i] = ink;
    }
  };
  const poly = (p, c, put = dot) => {
    let a = 1e9, b = -1e9; for (const q of p) { a = min(a, q[1]); b = max(b, q[1]); }
    for (let y = floor(a); y <= b; y++) {
      const xs = [], Y = y + .01;
      for (let i = 0; i < p.length; i++) { const m = p[i], n = p[(i + 1) % p.length]; if (m[1] <= Y !== n[1] <= Y) xs.push(m[0] + (Y - m[1]) / (n[1] - m[1]) * (n[0] - m[0])); }
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = round(xs[i]); x <= round(xs[i + 1]); x++) put(x, y, typeof c === "function" ? c(x, y) : c);
    }
  };
  const line = (a, b, c, put = dot) => { const n = max(1, round(max(abs(b[0] - a[0]), abs(b[1] - a[1])))); for (let i = 0; i <= n; i++) put(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), c); };
  const limb = (a, b, r0, r1, C, put = dot) => {       // 왼쪽 위에서 빛을 받는 둥근 막대
    const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, R = max(r0, r1) + 1;
    for (let y = floor(min(a[1], b[1]) - R); y <= max(a[1], b[1]) + R; y++) for (let x = floor(min(a[0], b[0]) - R); x <= max(a[0], b[0]) + R; x++) {
      const k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / q, 0, 1), ex = x - a[0] - k * dx, ey = y - a[1] - k * dy, r = lerp(r0, r1, k);
      if (ex * ex + ey * ey > r * r) continue;
      const l = (.8 * ex + .75 * ey) / r;
      put(x, y, l < -.72 ? C[0] : l < -.2 ? C[1] : l < .38 ? C[2] : l < .78 ? C[3] : C[4]);
    }
  };
  const stamp = (rows, x, y, pal) => rows.forEach((row, j) => [...row].forEach((c, i) => pal[c] && dot(x + i, y + j, pal[c])));
  const at = (o, pts, sx = 1) => pts.map(p => [o[0] + p[0] * sx, o[1] + p[1]]);
  const bend = (a, b, len, side) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1, k = d < 2 * len ? Math.sqrt(len * len - d * d / 4) * side : 0;
    return [(a[0] + b[0]) / 2 - dy / d * k, (a[1] + b[1]) / 2 + dx / d * k];
  };

  /* ── 시점 ── */
  const TILT = .5;
  const ground = th => { const c = cos(th), s = sin(th); return (f, r, u) => [CX + f * c - r * s, GY + (f * s + r * c) * TILT - u]; };
  const facing = o => o.V === "f" ? .85 : o.V === "b" ? -.8 : o.mv && o.vy < -.25 ? -.62 : o.mv && o.vy > .25 ? .7 : .36;
  const speed = o => min(1.4, hypot(o.vx || 0, o.vy || 0) + (o.dash ? .8 : 0));
  // 흐르는 천이나 머리채
  const ribbon = (p, o, len, w0, w1, C, phase, spread = 0, tip = null) => {
    const v = speed(o), a = atan2(1.2 - .8 * v - (o.vy || 0) * .7, -.3 - 1.6 * v) + spread; let [x, y] = p;
    for (let i = 0; i < len; i++) {
      const s = a + sin(o.t * (4 + 5 * v) - i * .55 + phase) * (.12 + .2 * v) * min(1, i / 3), nx = x + 2.2 * cos(s), ny = y + 2.2 * sin(s), w = lerp(w0, w1, i / len);
const fold = sin(i * .9 + phase - o.t * 6 * v) > .55 ? 1 : 0;            // 납작한 천: 결을 가로질러 세 톤
      for (let q = 0; q <= 1; q += .25) for (let m = -w; m <= w; m += .5) {
        if (tip && i > len - 3 && abs(m) < (i - len + 3) * .7) continue;       // 갈라진 끝
        const e = m / w, X = lerp(x, nx, q) - sin(s) * m, Y = lerp(y, ny, q) + cos(s) * m;
        dot(X, Y, tip && i === len - 5 ? tip[e > 0 ? 1 : 2] : C[min(4, (e > .45 ? 1 : e > -.35 ? 2 : 3) + fold)]);
      }
      x = nx; y = ny;
    }
  };

  /* ───────── 방랑가 ───────── */
  const ronin = o => {
    out.fill(0);
    const P = yt.x.P, V = o.V, th = facing(o), back = th < 0, look = back ? "b" : V === "f" || th > .6 ? "f" : "s";
    const G = ground(th), t = o.t, air = o.rise || o.leap, act = o.act, w = o.w, v = speed(o), glow = [];
    const COAT = ramp(P.H, P.h, P.d), PANT = ramp(P.l1, P.l2, P.l3), SASH = ramp(P.T1, P.t, P.T), STRAW = ramp(P[1], P[2], P[3]);
    const SCARF = P.sc ? ramp(P.sc[0], P.sc[1], P.sc[2]) : SASH, GOLD = [P.G, P.G, P.g, mix(P.g, DUSK, .35), mix(P.g, DUSK, .55)];
    const HAIR = [hex("#a4aede"), hex("#6670a8"), hex("#3a3c6c"), hex("#241f42"), hex("#191430")];
    const SKIN = [hex("#ffe2c0"), hex("#f8c79c"), hex("#f0b288"), hex("#c47d68"), hex("#8a4c50")], BONE = [P.w, P.w, mix(P.w, P.W, .4), P.W, mix(P.W, DUSK, .4)];
    const crouch = (o.dash ? 6 : 0) + (o.stance ? 4 : 0) + (act ? 2 : 0);
    const bob = o.mv && !air ? 3 * abs(sin(w)) - 1 : .9 * sin(3.4 * t);
    const swing = act ? 1 - (1 - clamp(1.5 * act.k, 0, 1)) ** 3 : 0;
    const lean = (o.dash ? 9 : o.mv ? 3.5 : o.stance ? 3 : 0) + (act ? 4 * sin(clamp(act.k, 0, 1) * PI) : 0);
    const hipU = 21 - crouch + bob, waist = G(lean * .4, 0, hipU), chest = G(lean * .8, 0, hipU + 9), neck = G(lean, 0, hipU + 17);

    const foot = side => {
      if (o.dash) return G(side > 0 ? 9 : -16, side * 4, side > 0 ? 1 : 5);
      if (air) return G(side > 0 ? -5 : 6, side * 4, side > 0 ? 3 : 11);
      if (o.mv) { const p = side > 0 ? w : w + PI; return G(10 * sin(p), side * 4, 6.5 * max(0, cos(p))); }
      return G(-side * (o.stance || act || o.guard ? 9 : 4.5), side * 6, 0);
    };
    const leg = side => {
      const dim = side > 0 ? 0 : .3, a = G(lean * .3, side * 3.6, hipU - 1), f = foot(side), c = cos(th), s = sin(th) * TILT;
      const hem = [f[0] - 1, f[1] - 6], k = [lerp(a[0], hem[0], .5) + 2.4 * c, lerp(a[1], hem[1], .5)];
      open();                                                     // 버선과 짚신
      limb([f[0] - 1, f[1] - 5], [f[0], f[1] - 2], 2, 2.2, BONE); limb([f[0] - 2 * c, f[1] - 1.4 - 2 * s], [f[0] + 4.5 * c, f[1] - 1.2 + 4.5 * s], 2, 1.7, BONE);
      for (let n = -4; n <= 6; n++) dot(f[0] + n * c, f[1] + 1 + n * s, n > 3 ? STRAW[2] : STRAW[3]);
      dot(f[0] + 2 * c, f[1] - 2 + 2 * s, SASH[2]); dot(f[0] + 1 * c, f[1] - 1 + s, SASH[2]); dot(f[0] + 3 * c, f[1] - 1 + 3 * s, SASH[3]);
      close(dim);
      open();                                                     // 넓은 바지: 주름과 밑단
      limb(a, k, 5, 5.4, PANT); limb(k, hem, 5.4, 6, PANT);
      for (const [d, c2] of [[-2.6, 0], [1, 3], [3, 4]]) for (let q = .15; q < 1; q += .05) { const e = q < .5 ? [lerp(a[0], k[0], q * 2), lerp(a[1], k[1], q * 2)] : [lerp(k[0], hem[0], q * 2 - 1), lerp(k[1], hem[1], q * 2 - 1)]; over(e[0] + d * (.6 + .5 * q), e[1] + 2, PANT[c2 ? c2 : q > .5 ? 1 : 2]); }
      for (let n = -7; n < 8; n++) { over(hem[0] + n, hem[1] + 5 - abs(n) * .3, PANT[4]); over(hem[0] + n, hem[1] + 4 - abs(n) * .3, n < -1 ? PANT[1] : PANT[3]); }
      close(dim);
    };
    const coat = () => {                                          // 겉옷 자락, 금색 끝단
      const n = 17, h = [waist[0] - 1, waist[1] - 2]; open();
      for (let j = 0; j < n; j++) {
        const q = j / n, half = 8.5 + 3.4 * q, dx = -q * (1.5 + 10 * v) + sin(t * (3 + 7 * v) - 3 * q) * q * (.9 + 1.8 * v), dy = -q * v * 5 - (o.vy || 0) * q * 5;
        for (let i = -half; i <= half; i += .8) {
          const e = i / half, notch = abs(i - .5) < 1.8 * (q - .35), jag = j > n - 3 && (floor(i + 40) % 7 < 2);
          if (notch || jag) continue;
          const fold = sin(i * .85 + 1 + q);
          dot(h[0] + i + dx, h[1] + j + dy, j > n - 5 && j < n - 2 ? GOLD[e > .3 ? 3 : 2] : j >= n - 2 ? COAT[4] : e < -.75 ? COAT[1] : e > .6 ? COAT[4] : fold > .72 ? COAT[1] : fold < -.45 ? COAT[3] : COAT[2]);
        }
      }
      close(back ? 0 : .22);
    };
    const torso = () => {
      const c = chest, L = round(lean * .25 * cos(th)), s = look === "s" ? .86 : 1; open();
      const body = at(c, [[-7 + L, -8], [-3 + L, -10], [4 + L, -10], [8 + L, -7], [9, -1], [7, 6], [7, 10], [-7, 10], [-7, 6], [-9, -1]], s);
      poly(body, (x, y) => { const e = (x - c[0]) / 9, k = e * .9 + (y - c[1]) * .035; return k < -.62 ? COAT[1] : k < .2 ? COAT[2] : k < .62 ? COAT[3] : COAT[4]; });
      if (back) {                                                 // 등의 금색 달 문양
        line([c[0] + 2 + L, c[1] - 9], [c[0] + 1, c[1] + 4], COAT[3], over);
        for (let a = .7; a < 5.6; a += .18) { over(c[0] + 1 + 4.2 * cos(a), c[1] - 2 + 4.2 * sin(a), P.g); a > 1.4 && a < 4.9 && over(c[0] + 1.6 + 3.2 * cos(a), c[1] - 2 + 3.2 * sin(a), P.G); }
      } else {                                                    // 겹친 깃: 흰 속깃 + 금선
        const m = [c[0] + (look === "s" ? 5 : 3), c[1] + 5], a = [c[0] - 2 + L, c[1] - 10], b = [c[0] + 7 + L, c[1] - 9];
        poly([a, b, m], SKIN[3], over);
        for (const [d, col] of [[0, BONE[1]], [-1, BONE[2]], [-2, COAT[4]], [-3, P.g]]) line([a[0] + d, a[1]], [m[0] + d, m[1]], col, over);
        for (const [d, col] of [[0, BONE[2]], [1, COAT[4]]]) line([b[0] + d, b[1]], [m[0] + d, m[1]], col, over);
        for (const [x, y] of [[-6, 0], [-5, 1], [-6, 2], [-5, -3]]) over(c[0] + x, c[1] + y, COAT[y > 0 ? 3 : 1]);
      }
      // 허리띠
      for (let x = -9; x <= 9; x++) for (let y = 5; y < 11; y++) { const e = x / 9; over(c[0] + x, c[1] + y - round(abs(e) * -.0 + e * (back ? -.6 : .6)), y === 5 ? SASH[4] : y === 6 ? SASH[e < 0 ? 0 : 1] : y === 9 ? P.g : y === 10 ? SASH[4] : SASH[e < -.3 ? 1 : e < .4 ? 2 : 3]); }
      close();
      if (!back) { open(); const k = [c[0] + (look === "s" ? 5 : 3), c[1] + 8]; stamp([".GGg.", "GgkgD", "GkkkD", "ggkgD", ".DDD."], k[0] - 2, k[1] - 3, { G: P.G, g: P.g, D: GOLD[4], k: P.am || SASH[3] }); close(); }
    };
    const collar = () => {                                        // 목도리
      open(); const n = neck;
      limb([n[0] - 6, n[1] + 1.5], [n[0] + 6, n[1] + 2], 3.1, 2.8, SCARF);
      if (!back) { limb([n[0] - 4, n[1] + 3], [n[0] + 4, n[1] + 3.6], 2, 2, SCARF); line([n[0] - 6, n[1] + 3], [n[0] + 3, n[1] + 4], SCARF[4], over); line([n[0] + 1, n[1]], [n[0] + 5, n[1] + 2], SCARF[4], over); }
      close();
    };
    const shoulder = side => G(lean * .85 + (act && side > 0 ? 3 : 0), side * 9.4, hipU + 13);
    const arm = (side, hand, flip = side) => {
      const s = shoulder(side), e = bend(s, hand, 9, act && !back ? (hand[0] > s[0] ? 1 : -1) * .7 : flip * (back ? -.7 : .8)), a = atan2(hand[1] - e[1], hand[0] - e[0]), c = cos(a), n = sin(a), dim = side > 0 ? 0 : .22;
      const cuff = [hand[0] - 4.4 * c, hand[1] - 4.4 * n], fall = [cuff[0] - 1.5 * c, cuff[1] - 1.5 * n + 3.4];
      open(); limb([hand[0] - 4 * c, hand[1] - 4 * n], hand, 1.8, 2.3, SKIN);
      const kn = [hand[0] + 1.6 * c, hand[1] + 1.6 * n]; dot(kn[0], kn[1], SKIN[3]); dot(hand[0] - 1, hand[1] - 1, SKIN[0]);
      close(dim);
      open(); limb(e, cuff, 4, 4.2, COAT); limb(e, fall, 3.2, 3.4, COAT);       // 넓은 소매
      for (let k = -4.4; k <= 4.6; k += .5) { over(cuff[0] - n * k + 1.6 * c, cuff[1] + c * k + 1.6 * n, P.cf ? P.cf[1] : P.g); over(cuff[0] - n * k + 2.6 * c, cuff[1] + c * k + 2.6 * n, P.cf ? P.cf[0] : P.G); }
      line([e[0] + 1, e[1] + 2], [cuff[0], cuff[1] + 2], COAT[4], over);
      close(dim);
      open(); limb(s, e, 4.4, 4, COAT); over(s[0] - 2, s[1] - 3, COAT[0]); line([e[0] - 1, e[1] - 1], [e[0] + 2, e[1] + 1], COAT[4], over); if (P.st) line([s[0] - 3, s[1] + 2], [s[0] + 3, s[1] + 2], P.st, over);
      close(dim);
    };
    const head = () => {
      const h = [round(neck[0] + (back ? 0 : 1)), round(neck[1] + 1)], q = p => at(h, p), blink = t % 3.6 < .11;
      const lock = (p, tone = 2) => { poly(q(p), HAIR[tone]); const a = p[0], b = p[1], tip = p[floor(p.length / 2)]; line(q([[lerp(a[0], b[0], .3), a[1]]])[0], q([[lerp(a[0], tip[0], .55), lerp(a[1], tip[1], .55)]])[0], HAIR[tone - 1], over); line(q([[b[0], b[1]]])[0], q([[tip[0], tip[1]]])[0], HAIR[4], over); };
      if (back) {
        open(); poly(q([[8, -14], [12, -14], [12, -7], [9, -3], [6, -2]]), SKIN[2]); line(q([[11, -9]])[0], q([[9, -3]])[0], SKIN[3]); close();
        open();
        lock([[-13, -19], [-6, -19], [-7, -8], [-10, -1], [-14, -9]]); lock([[8, -19], [12, -19], [11, -11], [8, -4], [7, -10]]);
        lock([[-9, -19], [-1, -19], [-2, -5], [-5, 2], [-9, -4]]); lock([[2, -19], [10, -19], [9, -8], [6, 1], [2, -5]]); lock([[-4, -19], [5, -19], [4, -4], [0, 3], [-4, -4]]);
        close();
      } else {
        const S = look === "s", X = S ? 2 : 0;
        open(); lock([[-14, -19], [-4, -19], [-5, -6], [-9, 1], [-14, -8]], 3); poly(q([[-11, -18], [4, -18], [2, -2], [-7, -1]]), HAIR[4]); close();
        open();                                                   // 얼굴
        poly(q(S ? [[-4, -17], [12, -17], [12, -10], [13, -8], [12, -6], [11, -2], [8, 0], [3, 0], [-3, -5]] : [[-7, -17], [12, -17], [12, -7], [10, -3], [5, 0], [1, 0], [-5, -4]]), (x, y) => { const e = x - h[0], u = y - h[1]; return u < -12 ? SKIN[3] : e < -4 + X * 2 ? SKIN[3] : u > -2 ? SKIN[3] : e > 9 + X ? SKIN[1] : SKIN[2]; });
        const E = blink ? { K: 0, k: INK, w: SKIN[2], e: INK, E: SKIN[2], y: SKIN[3] } : { K: INK, k: INK, w: P.w, e: mix(P.e, DUSK, .5), E: P.e, y: SKIN[3] };
        stamp([".KKKK.", "KwKKeK", ".wKEe.", ".wEEe.", "..EE.."], h[0] - 1 + X, h[1] - 11, E);
        stamp(S ? ["KKK", "KeK", "KE.", "EE.", "E.."] : ["KKKK", "KKeK", "KEe.", "EEe.", "EE.."], h[0] + (S ? 10 : 8), h[1] - 11, E);
        dot(h[0] + 7 + X, h[1] - 5, SKIN[1]); dot(h[0] + 8 + X, h[1] - 4, SKIN[3]); dot(h[0] + 6 + X, h[1] - 2, SKIN[4]); dot(h[0] + 7 + X, h[1] - 2, SKIN[3]);
        dot(h[0] + X, h[1] - 5, hex("#ee9a80")); dot(h[0] + 1 + X, h[1] - 5, hex("#ee9a80"));
        close();
        open();                                                   // 앞머리 갈래
        lock([[-12, -20], [-3, -20], [-4 + X, -11], [-6, 1], [-9, -4], [-11, -10]]);
        lock([[-5, -20], [3, -20], [1 + X, -14], [-1 + X, -10], [-4, -13]]);
        lock([[8, -20], [13, -20], [14 + X * .5, -12], [13, -6], [12, -12]]);
        lock([[1, -20], [9, -20], [8 + X, -14], [6 + X, -10], [4, -13]]);
        close();
      }
      // 삿갓
      const c = [h[0] + (back ? 0 : -1), h[1] - 21], RX = 20, RY = 8, HT = 12, tip = back ? 2 : -2; open();
      for (let y = -HT; y <= RY; y++) for (let x = -RX; x <= RX; x++) {
        const rim = x * x / (RX * RX) + y * y / (RY * RY), k = (y + HT) / HT, ax = tip * (1 - k), cone = y <= 0 && abs(x - ax) <= 1.3 + (RX - 2.3) * k ** 1.12;
        if (rim > 1 && !cone) continue;
        const a = atan2(x - tip, y + HT + 2), d = hypot(x - tip, (y + HT) * 1.25), edge = y > 0 && x * x / (RX * RX) + (y + 2) ** 2 / (RY * RY) > 1;
        let z = a < -.75 ? 1 : a < .1 ? 1 : a < .62 ? 2 : 3;
        if (floor((a + 3) * 7.5) % 3 === 0 && d > 5) z++;                        // 살
        if (abs(d - 10) < .6 || abs(d - 17) < .6) z++;                           // 테
        if (a > -.65 && a < -.3 && d > 3 && d < 20) z = max(0, z - 1);           // 빛
        dot(c[0] + x, c[1] + y, edge ? STRAW[x < 2 ? 3 : 4] : STRAW[min(4, z)]);
      }
      for (let a = .25; a < PI - .2; a += .04) over(c[0] + (RX - .4) * cos(a), c[1] + (RY - 1.6) * sin(a), a > 1.7 ? STRAW[0] : STRAW[2]);
      limb([c[0] + tip, c[1] - HT], [c[0] + tip, c[1] - HT + 1], 1.2, 1.7, SASH);  // 꼭지 매듭
      close();
      if (!back) { open(); line([h[0] - 8, h[1] - 12], [h[0] - 7, h[1] + 1], SASH[2]); line([h[0] - 7, h[1] + 1], [h[0] - 8, h[1] + 5], SASH[1]); close(); }
      if (P.hn) for (const s of [-1, 1]) { open(); limb([c[0] + s * 11, c[1] - 4], [c[0] + s * 15, c[1] - 14], 2.2, .8, [P.hn, P.hn, P.hn, mix(P.hn, DUSK, .4), mix(P.hn, DUSK, .6)]); close(); }
    };
    const tails = () => {
      open(); const h = G(lean - 6, 0, hipU + 24); ribbon(h, o, 13, 3.2, 1, HAIR, 0); close();
      open(); ribbon(G(lean - 5, 2, hipU + 17), o, 13, 2.2, 2.8, SCARF, .8, .12, GOLD); close();
      open(); ribbon(G(lean - 5, 0, hipU + 16), o, 9, 2, 2.4, SCARF, 2.4, .5, GOLD); close(.12);
    };
    const katana = (p, a, side) => {
      const c = cos(a), s = sin(a), L = round(43 * P.wx[0]), T = 2 + P.wx[1] * .9, q = (n, m) => [p[0] + c * n - s * m, p[1] + s * n + c * m];
      open(); for (let n = -11; n <= -1; n += .5) for (let m = -1; m <= 1; m += .5) dot(...q(n, m), floor(n / 2) % 2 ? P.k1 : m > 0 ? P.z : P.k3 || P.z); close();
      open();
      for (let n = 2; n <= L; n += .5) {
        const cur = -side * (n / 40) ** 2 * 4.4, tipW = min(T, (L - n) * .55 + .5);
        for (let m = 0; m <= tipW; m += .5) dot(...q(n, cur + side * (m - 1)), m >= tipW - .8 ? P.w : m > T * .45 ? P.bl[0] : P.bl[1]);
        P.wx[2] && floor(n) % 5 === 0 && dot(...q(n, cur - side * 2), P.w);
      }
      close();
      open(); for (let m = -3.4; m <= 3.4; m += .5) { dot(...q(0, m), P.G); dot(...q(1, m), P.g); } close();
    };
    const sheath = (p, a, hilt) => {
      const c = cos(a), s = sin(a), q = (n, m) => [p[0] + c * n - s * m, p[1] + s * n + c * m], K = [P.k2, mix(P.k2, GLOW, .3), P.k2, P.k3, P.k3];
      open(); for (let n = 0; n <= 32; n += .5) for (let m = -1.5; m <= 1.5; m += .5) dot(...q(n, m - (n / 32) ** 2 * 2), n > 28 ? (m < 0 ? P.G : P.g) : n > 5 && n < 8 ? P.g : m > 1 ? K[1] : m > -.5 ? K[2] : K[3]); close();
      if (!hilt) return;
      open(); for (let n = -13; n <= -1; n += .5) for (let m = -1; m <= 1; m += .5) dot(...q(n, m), n < -12 ? P.g : floor(n / 2) % 2 ? P.k1 : P.z); close();
      open(); for (let m = -3; m <= 3; m += .5) { dot(...q(-1, m), P.G); dot(...q(0, m), P.g); } close();
    };

    /* 손과 칼 */
    const hip = G(lean * .4 + 3, 7, hipU + 4);
    let near, far, blade = null, behind = false;
    if (act || o.guard) {
      const hs = act ? act.h : 1, a = act ? act.a : back ? -1.5 : V === "s" ? -.35 : .1;
      const hd = act ? a + hs * lerp(-1.3, 1, swing) : a, r = act ? a + hs * lerp(-2.3, 1.7, swing) : a - 1.15, c = G(lean * .8 + 4, 1, hipU + 10), len = act ? 18 : 11;
      near = [c[0] + cos(hd) * len, c[1] + sin(hd) * len * .8]; far = [near[0] - 6 * cos(r), near[1] - 6 * sin(r)];
      blade = () => katana(near, r, hs); behind = back ? sin(hd) < .45 : sin(hd) < -.55;
      glow.push([near[0] + 28 * cos(r), near[1] + 28 * sin(r)]);
    } else if (o.out) {
      const a = back ? .75 : 2.35 + (o.mv ? .1 * sin(2 * w) : 0);
      near = G(lean * .5 + (o.mv ? -4 - 4 * sin(w) : 0), 13.5, hipU + 1); far = G(lean * .5 + (o.mv ? 6 * sin(w) : 2), -12.5, hipU + 1);
      blade = () => katana(near, a, -1); glow.push([near[0] + 24 * cos(a), near[1] + 24 * sin(a)]);
    } else {
      near = [hip[0] + (back ? 4 : 8), hip[1] - 3];
      far = o.stance ? [hip[0] + 1, hip[1]] : G(lean * .5 + (o.mv ? 9 * sin(w) : 2), -12, hipU + (o.mv ? 2 * abs(sin(w)) : 0));
      glow.push(near);
    }
    const scabbard = () => sheath(hip, 2.72 + (o.mv ? .07 * sin(2 * w) : 0) + (o.dash ? .3 : 0), !blade);
    const both = act || o.guard || o.stance, sword = () => blade && blade();

    if (behind) { arm(-1, far); sword(); arm(1, near); }
    if (!back) { tails(); coat(); }
    if (!behind && !both) arm(-1, far);
    leg(-1); leg(1);
    if (back) coat();
    torso(); scabbard();
    if (back) { collar(); head(); tails(); }
    else { if (!behind) arm(both ? -1 : 1, both ? far : near); collar(); head(); }
    if (!behind) { if (both) { back && arm(-1, far, 1); sword(); arm(1, near); } else { sword(); back && arm(1, near); } }
    shrink(); fresh = true;
    return glow.map(p => [(p[0] - CX) / 2, p[1] / 2 - yt.FY]);
  };
  yt.KIT.ron.full = ronin;
}
