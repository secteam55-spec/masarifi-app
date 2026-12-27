/* The window: a canvas scene that follows the clock, the season and the occasion.
   Logical size 400 x 320. Three cached layers (sky, land, room) with moving things drawn between them. */
const Scene = (() => {
  const W = 400, H = 320, WIN = { x: 64, y: 30, w: 272, h: 232 }, SILL = 262;
  const TAU = Math.PI * 2;
  const PH = {
    dawn: { sky: ['#5d6aa8', '#c493b8', '#ffc9a3'], land: ['#8a86b0', '#6d7f8f', '#58756f'], tint: '#efe4ff', wood: '#a87a62', curtain: '#f3e3f2', lit: .7 },
    day: { sky: ['#6fbbe4', '#a9dcf0', '#e4f6ee'], land: ['#a8cfae', '#7db77d', '#559a5f'], tint: '#ffffff', wood: '#c08a5c', curtain: '#ffffff', lit: 0 },
    sunset: { sky: ['#6b5b9a', '#ee8468', '#ffd07a'], land: ['#a8697f', '#7d5a63', '#5a4a4c'], tint: '#ffe2cc', wood: '#a9683f', curtain: '#ffe9d6', lit: .8 },
    night: { sky: ['#0d1335', '#1f2a63', '#43508f'], land: ['#29356a', '#1d2852', '#141d3f'], tint: '#a9aee0', wood: '#5c4350', curtain: '#6d75ad', lit: 1 }
  };
  let cv, g, dpr = 1, scale = 1, layers = null, P = PH.day, env = null, wall = '#fff', raf = 0, last = 0, still = false;
  let grow = 0, growTo = 0, happy = 0, hearts = [], flock = 0, lampOn = true, moving = true, t0 = performance.now();
  const rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) };
  const stars = Array.from({ length: 46 }, (_, i) => ({ x: rnd(i), y: rnd(i, 2) * .62, r: .5 + rnd(i, 3) * 1.1, p: rnd(i, 4) * TAU }));

  const memo = new Map();
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const T = h => { // object colour under the current light
    const k = h + P.tint;
    if (!memo.has(k)) { const a = hex(h), b = hex(P.tint); memo.set(k, `rgb(${a.map((v, i) => Math.round(v * b[i] / 255)).join()})`) }
    return memo.get(k);
  };
  const shade = (h, d) => '#' + hex(h).map(v => Math.max(0, Math.min(255, Math.round(v + d))).toString(16).padStart(2, '0')).join('');

  const path = (c, f) => { c.beginPath(); f(c) };
  const fill = (c, col, f) => { path(c, f); c.fillStyle = col; c.fill() };
  const line = (c, col, w, f) => { path(c, f); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke() };
  const disc = (c, col, x, y, r, r2 = r, a = 0) => fill(c, col, c => c.ellipse(x, y, r, r2, a, 0, TAU));
  const glow = (c, x, y, r, rgb, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2) };
  const winPath = c => { const { x, y, w, h } = WIN, r = 96; c.moveTo(x, y + h); c.lineTo(x, y + r); c.bezierCurveTo(x, y + 26, x + 50, y, x + w / 2, y); c.bezierCurveTo(x + w - 50, y, x + w, y + 26, x + w, y + r); c.lineTo(x + w, y + h); c.closePath() };

  function layer(draw) {
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const x = c.getContext('2d'); x.scale(scale * dpr, scale * dpr); draw(x); return c;
  }

  /* ---------- still layers ---------- */
  function sky(c) {
    const q = c.createLinearGradient(0, WIN.y, 0, 236); P.sky.forEach((s, i) => q.addColorStop(i / 2, s));
    c.fillStyle = q; c.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  }
  function palm(c, x, y, s, col) {
    line(c, col, 3.2 * s, c => { c.moveTo(x, y); c.quadraticCurveTo(x + 4 * s, y - 22 * s, x + 1 * s, y - 42 * s) });
    for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6, ex = x + s + Math.cos(a) * 19 * s, ey = y - 42 * s + Math.sin(a) * 10 * s + 7 * s; line(c, col, 2.4 * s, c => { c.moveTo(x + s, y - 42 * s); c.quadraticCurveTo(x + s + Math.cos(a) * 11 * s, y - 42 * s + Math.sin(a) * 15 * s - 3 * s, ex, ey) }) }
  }
  function house(c, x, y, w, h, col) {
    c.fillStyle = col; c.fillRect(x, y - h, w, h + 6); c.fillRect(x - 1, y - h - 2, w + 2, 3);
    const n = Math.floor(w / 9);
    for (let i = 0; i < n; i++) for (let j = 0; j < Math.floor(h / 11); j++) {
      const on = P.lit && rnd(x + i * 7, y + j * 3) < P.lit * .75;
      c.fillStyle = on ? '#ffd98a' : 'rgba(0,0,0,.16)'; c.fillRect(x + 4 + i * 9, y - h + 5 + j * 11, 4, 5);
    }
  }
  function tower(c, x, y, col) { // pigeon tower
    fill(c, col, c => { c.moveTo(x - 9, y + 4); c.quadraticCurveTo(x - 8, y - 26, x, y - 40); c.quadraticCurveTo(x + 8, y - 26, x + 9, y + 4) });
    c.fillStyle = 'rgba(0,0,0,.22)'; for (let r = 0; r < 4; r++) for (let i = -1; i <= 1; i++) if (r || !i) c.fillRect(x + i * (2.4 + r * .8) - .8, y - 30 + r * 7, 1.7, 2);
  }
  function mosque(c, x, y, col) {
    c.fillStyle = col; c.fillRect(x - 20, y - 18, 40, 22);
    fill(c, col, c => { c.moveTo(x - 13, y - 18); c.bezierCurveTo(x - 17, y - 32, x - 4, y - 34, x, y - 42); c.bezierCurveTo(x + 4, y - 34, x + 17, y - 32, x + 13, y - 18) });
    c.fillRect(x + 25, y - 58, 7, 62); c.fillRect(x + 23, y - 44, 11, 2.6); c.fillRect(x + 23, y - 58, 11, 2.6);
    fill(c, col, c => { c.moveTo(x + 24.5, y - 58); c.quadraticCurveTo(x + 25, y - 67, x + 28.5, y - 73); c.quadraticCurveTo(x + 32, y - 67, x + 32.5, y - 58) });
    if (P.lit) {
      const col2 = env.occ === 'ramadan' ? '#8dffc4' : '#ffe09a';
      for (let i = -1; i <= 1; i++) fill(c, '#ffd98a', c => { c.moveTo(x + i * 11 - 2.6, y - 1); c.lineTo(x + i * 11 - 2.6, y - 9); c.quadraticCurveTo(x + i * 11, y - 14, x + i * 11 + 2.6, y - 9); c.lineTo(x + i * 11 + 2.6, y - 1) });
      c.fillStyle = col2; c.fillRect(x + 23, y - 46, 11, 1.8); c.fillRect(x + 23, y - 60, 11, 1.8);
      if (P.lit > .9) glow(c, x + 28, y - 52, 24, env.occ === 'ramadan' ? '120,255,190' : '255,220,150', .3);
    }
  }
  function land(c) {
    const [a, b, d] = P.land;
    fill(c, a, c => { c.moveTo(60, 200); c.bezierCurveTo(130, 186, 190, 204, 250, 192); c.bezierCurveTo(290, 186, 320, 198, 340, 192); c.lineTo(340, 270); c.lineTo(60, 270) });
    const h = shade(a, -14);
    house(c, 206, 200, 20, 26, h); house(c, 228, 200, 27, 17, shade(a, -22)); house(c, 257, 200, 18, 31, h);
    mosque(c, 160, 200, shade(a, -20)); tower(c, 112, 204, shade(a, -26)); tower(c, 95, 206, shade(a, -18));
    fill(c, b, c => { c.moveTo(60, 214); c.bezierCurveTo(120, 200, 180, 216, 240, 206); c.bezierCurveTo(290, 200, 320, 212, 340, 208); c.lineTo(340, 270); c.lineTo(60, 270) });
    palm(c, 296, 212, 1.05, shade(b, -26)); palm(c, 316, 216, .8, shade(b, -34)); palm(c, 78, 216, .85, shade(b, -30));
    // canal
    fill(c, P.sky[1], c => { c.moveTo(60, 236); c.bezierCurveTo(140, 224, 230, 236, 340, 224); c.lineTo(340, 234); c.bezierCurveTo(230, 248, 140, 236, 60, 248) });
    fill(c, d, c => { c.moveTo(60, 246); c.bezierCurveTo(140, 236, 230, 248, 340, 234); c.lineTo(340, 270); c.lineTo(60, 270) });
    for (let i = 0; i < 26; i++) { const x = 64 + rnd(i, 7) * 272, y = 249 + rnd(i, 8) * 12; line(c, shade(d, 20), 1.1, c => { c.moveTo(x, y); c.lineTo(x - 1.5, y - 5); c.moveTo(x, y); c.lineTo(x + 2, y - 4) }) }
    if (env.season === 'spring') for (let i = 0; i < 22; i++) disc(c, ['#ff9dbd', '#fff2b0', '#ffffff'][i % 3], 64 + rnd(i, 17) * 272, 247 + rnd(i, 18) * 12, 1.5);
  }
  function room(c) {
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    // wallpaper
    const m = P.lit > .9 ? shade(wall, 15) : shade(wall, 15);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) {
      const x = i * 36 + (j % 2 ? 18 : 0), y = j * 38 + 14;
      if (env.occ === 'ramadan') star8(c, m, x, y, 5); else if (env.party) { disc(c, m, x, y, 2.6); disc(c, m, x + 9, y + 6, 1.5) }
      else for (let k = 0; k < 3; k++) disc(c, m, x + Math.cos(k * 2.1 - 1.57) * 3.2, y + Math.sin(k * 2.1 - 1.57) * 3.2, 1.7, 2.8, k * 2.1);
    }
    c.save(); c.globalCompositeOperation = 'destination-out'; path(c, winPath); c.fill(); c.restore();
    // frame
    const w = P.wood;
    line(c, shade(w, -26), 13, winPath); line(c, w, 9, winPath); line(c, shade(w, 24), 1.6, winPath);
    c.fillStyle = w; c.fillRect(197, 32, 6, 230); c.fillRect(66, 132, 268, 6);
    c.fillStyle = shade(w, 24); c.fillRect(197, 32, 1.5, 230); c.fillRect(66, 132, 268, 1.5);
    // sill
    c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(38, SILL + 14, 324, 8);
    fill(c, shade(w, 12), c => c.roundRect(28, SILL - 3, 344, 17, 5));
    c.fillStyle = shade(w, 34); c.fillRect(32, SILL - 3, 336, 3);
    c.fillStyle = shade(w, -20); c.fillRect(32, SILL + 10, 336, 3);
    // rod
    line(c, shade(w, -34), 4.5, c => { c.moveTo(22, 18); c.lineTo(378, 18) }); disc(c, shade(w, -34), 20, 18, 5); disc(c, shade(w, -34), 380, 18, 5);
  }
  function star8(c, col, x, y, r) { for (let k = 0; k < 2; k++) fill(c, col, c => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k * Math.PI / 4; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r) } c.closePath() }) }

  /* ---------- moving things ---------- */
  function moon(c, x, y, r, day) {
    glow(c, x, y, r * 4, '220,225,255', .32);
    const p = ((day - .5) / 29.5) % 1, k = Math.cos(p * TAU), wax = p < .5;
    disc(c, 'rgba(210,215,250,.13)', x, y, r);
    fill(c, '#fdf6dc', c => { c.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !wax); c.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? k > 0 : k < 0) });
  }
  function cloud(c, x, y, s, a) { c.globalAlpha = a; const col = env.phase === 'night' ? '#5b68ac' : env.phase === 'sunset' ? '#ffc0a0' : env.phase === 'dawn' ? '#ffe0e4' : '#ffffff'; fill(c, col, c => { c.ellipse(x, y, 24 * s, 8 * s, 0, 0, TAU); c.moveTo(x, y - 6 * s); c.arc(x - 5 * s, y - 6 * s, 10 * s, 0, TAU); c.arc(x + 9 * s, y - 4 * s, 8 * s, 0, TAU) }); c.globalAlpha = 1 }
  function outside(c, t) {
    const { phase, season, occ } = env;
    if (P.lit > .6) for (const s of stars) { c.globalAlpha = (phase === 'night' ? 1 : .35) * (.45 + .55 * Math.sin(t * 1.6 + s.p) ** 2); disc(c, '#fffbe6', WIN.x + s.x * WIN.w, WIN.y + s.y * 210, s.r) } c.globalAlpha = 1;
    if (phase === 'night') moon(c, 250, 78, 17, env.hday);
    else { const [x, y, r] = phase === 'day' ? [262, 76, 17] : phase === 'dawn' ? [236, 184, 16] : [120, 180, 19]; glow(c, x, y, r * 4.6 + Math.sin(t) * 3, phase === 'day' ? '255,246,200' : '255,214,150', .75); disc(c, phase === 'sunset' ? '#ffe3a0' : '#fff6cf', x, y, r) }
    for (let i = 0; i < 4; i++) { const sp = 3 + i * 1.3; cloud(c, 30 + ((rnd(i, 5) * 340 + t * sp) % 350), 62 + i * 24, .7 + rnd(i, 6) * .7, phase === 'night' ? .4 : .85) }
    // pigeons round their tower; a tap on the sky sends up more
    if (phase !== 'night') { const n = 7 + Math.round(flock * 14); for (let i = 0; i < n; i++) { const a = t * .55 + i * .23 + (i > 6 ? i : 0), x = 150 + Math.cos(a) * (58 + i % 5 * 4), y = 118 + Math.sin(a) * 16 + (i % 4) * 5, f = Math.sin(t * 11 + i) * 2.6; line(c, phase === 'day' ? '#5a7180' : '#5a4163', 1.3, c => { c.moveTo(x - 4, y - f); c.quadraticCurveTo(x - 1.5, y - 1, x, y); c.quadraticCurveTo(x + 1.5, y - 1, x + 4, y - f) }) } }
    if (occ === 'newyear' && P.lit > .6) for (let i = 0; i < 3; i++) { const k = (t * .45 + i / 3) % 1, n = Math.floor(t * .45 + i / 3) + i * 9, x = 100 + rnd(n) * 200, y = 60 + rnd(n, 2) * 70, col = ['#ffd36b', '#ff8fb0', '#8fe0ff'][n % 3]; c.globalAlpha = 1 - k; for (let j = 0; j < 16; j++) { const a = j / 16 * TAU, r = 34 * (1 - (1 - k) ** 3); disc(c, col, x + Math.cos(a) * r, y + Math.sin(a) * r + k * k * 12, 1.7) } c.globalAlpha = 1 }
  }
  function sheep(c, x, y, t, s) {
    const step = Math.sin(t * 6) * 2.5, k = T('#4a3c3c');
    line(c, k, 2.2, c => { [[-7, step], [-3, -step], [5, step], [9, -step]].forEach(([d, q]) => { c.moveTo(x + d * s, y - 6 * s); c.lineTo(x + d * s + q * .6, y) }) });
    const w = T('#fffaf0'); [[-8, -11, 6], [-1, -14, 7], [7, -12, 6.5], [0, -8, 8], [-6, -7, 6], [7, -7, 5]].forEach(([a, b, r]) => disc(c, w, x + a * s, y + b * s, r * s));
    disc(c, k, x + 15 * s, y - 13 * s, 4 * s, 5 * s, -.5); disc(c, k, x + 11.5 * s, y - 15.5 * s, 3 * s, 1.5 * s, .5); disc(c, '#fff', x + 16 * s, y - 14 * s, 1);
  }
  function front(c, t) {
    const { season, occ, phase } = env;
    line(c, 'rgba(255,255,255,.4)', 1.2, c => { for (let i = 0; i < 5; i++) { const x = 70 + ((i * 60 + t * 5) % 250); c.moveTo(x, 236 - i % 3); c.lineTo(x + 13, 235 - i % 3) } });
    if (occ === 'adha') for (let i = 0; i < 3; i++) sheep(c, 40 + ((t * 9 + i * 66 + 40) % 330), 243 + i % 2 * 5, t + i, 1.25);
    if (occ === 'fitr' || occ === 'mine') for (let i = 0; i < 7; i++) { const k = (t * .05 + i / 7) % 1, x = 90 + i * 37 + Math.sin(t + i) * 5, y = 280 - k * 270; line(c, 'rgba(255,255,255,.6)', .8, c => { c.moveTo(x, y + 11); c.quadraticCurveTo(x + 4, y + 22, x, y + 32) }); disc(c, ['#f2708a', '#ffc34d', '#5cc3b0', '#8d86e8'][i % 4], x, y, 9, 11); disc(c, 'rgba(255,255,255,.45)', x - 3, y - 4, 2, 3, .4) }
    if (season === 'spring' || season === 'autumn') for (let i = 0; i < 13; i++) { const k = (t * (.05 + rnd(i) * .03) + rnd(i, 2)) % 1, x = 60 + (rnd(i, 3) * 280 + t * 7) % 290, y = 26 + k * 240; c.save(); c.translate(x + Math.sin(t * 1.4 + i) * 9, y); c.rotate(t * .9 + i); disc(c, T(season === 'spring' ? ['#ffc2d6', '#ffe3ec'][i % 2] : ['#d9793a', '#c9a13a'][i % 2]), 0, 0, 3.6, 2); c.restore() }
    if (season === 'winter') { for (let i = 0; i < 3; i++) for (let j = 1; j < 6; j++) { c.globalAlpha = .045; disc(c, '#ffffff', 40 + (i * 130 + t * 6) % 390, 212 + i * 9, 16 * j, 2.4 * j) } c.globalAlpha = 1 }
    if (season === 'summer' && phase === 'night') for (let i = 0; i < 12; i++) { const x = 74 + rnd(i) * 250 + Math.sin(t * .6 + i) * 12, y = 214 + rnd(i, 2) * 40 + Math.cos(t * .8 + i) * 5; glow(c, x, y, 7, '240,255,140', .8 * Math.sin(t * 1.3 + i * 2) ** 2) }
    if (season === 'summer' && phase !== 'night') { const x = 118 + Math.sin(t * .5) * 14, y = 84 + Math.cos(t * .8) * 8; line(c, 'rgba(255,255,255,.7)', .8, c => { c.moveTo(x, y + 12); c.quadraticCurveTo(x + 24, 160, 90, 226) }); fill(c, '#ef6f5e', c => { c.moveTo(x, y - 13); c.lineTo(x + 9, y); c.lineTo(x, y + 13); c.lineTo(x - 9, y) }); fill(c, '#ffd05c', c => { c.moveTo(x, y - 13); c.lineTo(x + 9, y); c.lineTo(x, y) }) }
  }
  function curtains(c, t) {
    const col = P.curtain;
    for (const d of [-1, 1]) {
      const e = d < 0 ? 30 : 370, s = Math.sin(t * .8 + d) * 5;
      for (let i = 0; i < 4; i++) {
        const o = i * 13, w = 15;
        fill(c, shade(col, -i % 2 * 11 - 6), c => {
          c.moveTo(e - d * o, 20); c.lineTo(e - d * (o + w), 20);
          c.bezierCurveTo(e - d * (o + w - 2), 90, e - d * (o * .62 + 9 + s * .3), 130, e - d * (o * .4 + 8), 158);
          c.bezierCurveTo(e - d * (o * .55 + 12) + s * .4, 190, e - d * (o * .8 + 14) + s, 225, e - d * (o * .8 + 13) + s, 250);
          c.lineTo(e - d * (o * .8 - 1) + s, 250); c.bezierCurveTo(e - d * o * .7 + s, 210, e - d * (o * .4 - 4), 180, e - d * (o * .4 - 3), 158); c.bezierCurveTo(e - d * (o * .6), 120, e - d * o, 80, e - d * o, 20);
        });
      }
      line(c, T(env.occ === 'ramadan' ? '#e5b64e' : '#d9907a'), 5, c => { c.moveTo(e + d * 5, 158); c.quadraticCurveTo(e - d * 10, 164, e - d * 26, 156) });
    }
  }
  function mug(c, t) {
    const x = 196, y = SILL - 3;
    for (let i = 0; i < 3; i++) line(c, `rgba(255,255,255,${.34 - i * .07})`, 2.4, c => { const b = x - 6 + i * 6; for (let k = 0; k <= 10; k++) { const yy = y - 25 - k * 2.6; c[k ? 'lineTo' : 'moveTo'](b + Math.sin(k * .62 - t * 2.1 + i) * (1 + k * .3), yy) } });
    const m = T(env.occ === 'ramadan' ? '#2d8f86' : '#e27d60');
    line(c, m, 4, c => c.arc(x + 14, y - 11, 6, -1.4, 1.5));
    fill(c, m, c => c.roundRect(x - 13, y - 22, 26, 22, [2, 2, 8, 8])); disc(c, T('#fff3e0'), x, y - 22, 13, 3); disc(c, T('#7a4326'), x, y - 21.6, 10.5, 2);
    fill(c, T('#fff3e0'), c => { c.moveTo(x, y - 7); c.bezierCurveTo(x - 8, y - 12, x - 4, y - 17, x, y - 13); c.bezierCurveTo(x + 4, y - 17, x + 8, y - 12, x, y - 7) });
  }
  function plate(c) { // kahk
    const x = 238, y = SILL - 3; disc(c, T('#f4f0ff'), x, y - 3, 21, 4); disc(c, T('#d8d0ea'), x, y - 1.6, 13, 2);
    [[-11, -8], [0, -8], [11, -8], [-5.5, -14], [5.5, -14]].forEach(([a, b]) => { disc(c, T('#dba765'), x + a, y + b, 6.6, 4.6); disc(c, T('#fffaf2'), x + a, y + b - 1.4, 5.2, 2.8) });
  }
  function plant(c, t, k) { // grows with what got done today
    const x = 112, y = SILL - 3, h = 16 + k * 58, sw = Math.sin(t * 1.1) * (1 + k * 2.4), top = [x + sw, y - 25 - h];
    line(c, T('#4d8a4f'), 2.6, c => { c.moveTo(x, y - 24); c.quadraticCurveTo(x - 3, y - 25 - h * .5, ...top) });
    const n = 2 + Math.round(k * 6);
    for (let i = 0; i < n; i++) { const q = (i + 1) / (n + .4), px = x + sw * q * q - 2 * Math.sin(q * 3), py = y - 25 - h * q, d = i % 2 ? 1 : -1, s = 7 + k * 5 - q * 3; c.save(); c.translate(px, py); c.rotate(d * (.55 + Math.sin(t * 1.3 + i) * .05)); disc(c, T(i % 3 ? '#66ab5e' : '#4f9650'), d * s, -s * .35, s, s * .46); c.restore() }
    if (k > .97) { const [a, b] = top; for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.sin(t) * .06; disc(c, T('#ff9fb8'), a + Math.cos(q) * 7, b + Math.sin(q) * 7, 5.4, 4, q) } disc(c, T('#ffd35c'), a, b, 4.6) }
    else if (k > .6) disc(c, T('#ff9fb8'), top[0], top[1], 3.6, 5);
    fill(c, T('#d57a56'), c => { c.moveTo(x - 15, y - 24); c.lineTo(x + 15, y - 24); c.lineTo(x + 11, y); c.lineTo(x - 11, y) }); fill(c, T('#e59069'), c => c.roundRect(x - 17, y - 28, 34, 7, 2));
  }
  function cat(c, t) {
    const x = 296, y = SILL - 3, sleep = env.phase === 'night' && happy < .05, br = Math.sin(t * (sleep ? 1.3 : 2)) * 1.1, o = T('#eda65d'), d = T('#cf7f3a'), w = T('#fff1dd'), k = T('#4a2f28');
    const tl = Math.sin(t * (sleep ? .7 : 1.8)) * (sleep ? 3 : 8);
    line(c, o, 8, c => { c.moveTo(x + 32, y - 6); c.bezierCurveTo(x + 50, y - 4, x + 46, y + 14, x + 44 + tl * .5, y + 24); c.quadraticCurveTo(x + 43 + tl, y + 34, x + 36 + tl, y + 33) });
    line(c, d, 8, c => { c.moveTo(x + 41 + tl * .9, y + 34); c.lineTo(x + 36 + tl, y + 33) });
    fill(c, o, c => { c.moveTo(x - 34, y); c.bezierCurveTo(x - 38, y - 26, x - 14, y - 33 - br, x + 8, y - 32 - br); c.bezierCurveTo(x + 34, y - 30 - br, x + 42, y - 14, x + 38, y); c.closePath() });
    for (let i = 0; i < 3; i++) line(c, d, 3.4, c => { c.moveTo(x + 8 + i * 9, y - 31 - br + i * 2.4); c.quadraticCurveTo(x + 11 + i * 9, y - 24, x + 9 + i * 9, y - 18) });
    disc(c, w, x - 20, y - 3.5, 7, 3.8); disc(c, w, x - 4, y - 3.5, 7, 3.8);
    const hy = y - (sleep ? 19 : 31 + br * .6 + happy * 3), hx = x - 17;
    for (const s of [-1, 1]) { const tw = !sleep && Math.sin(t * .9 + s) > .985 ? 2 : 0; fill(c, o, c => { c.moveTo(hx + s * 16, hy - 5); c.lineTo(hx + s * (15 + tw), hy - 23); c.lineTo(hx + s * 3, hy - 13) }); fill(c, T('#f7b9a4'), c => { c.moveTo(hx + s * 13, hy - 9); c.lineTo(hx + s * (13 + tw), hy - 18); c.lineTo(hx + s * 6, hy - 12) }) }
    disc(c, o, hx, hy, 19, 15.5); disc(c, w, hx, hy + 6.5, 9, 6);
    for (let i = -1; i <= 1; i++) line(c, d, 2.6, c => { c.moveTo(hx + i * 5, hy - 14.5 + Math.abs(i)); c.lineTo(hx + i * 4, hy - 9) });
    const bl = Math.sin(t * .7) > .992;
    for (const s of [-1, 1]) {
      if (happy > .05) line(c, k, 2, c => c.arc(hx + s * 8, hy, 3.6, Math.PI, TAU));
      else if (sleep || bl) line(c, k, 1.8, c => c.arc(hx + s * 8, hy - 1.5, 3.6, .2, Math.PI - .2));
      else { disc(c, k, hx + s * 8, hy - 1, 3, 3.8); disc(c, '#fff', hx + s * 8 + 1, hy - 2.4, 1.1) }
      line(c, 'rgba(255,255,255,.55)', .9, c => { c.moveTo(hx + s * 11, hy + 5); c.lineTo(hx + s * 23, hy + 3); c.moveTo(hx + s * 11, hy + 7); c.lineTo(hx + s * 22, hy + 8.5) });
      disc(c, 'rgba(255,120,110,.28)', hx + s * 13, hy + 4, 3.4, 2.2);
    }
    fill(c, T('#e8786f'), c => { c.moveTo(hx - 2.2, hy + 3.4); c.lineTo(hx + 2.2, hy + 3.4); c.lineTo(hx, hy + 5.8) });
    line(c, k, 1.1, c => { c.arc(hx - 2, hy + 6, 2, 0, 2.6); c.moveTo(hx + 4, hy + 6); c.arc(hx + 2, hy + 6, 2, 0, 2.6) });
    if (env.season === 'winter') { const s = T(env.occ === 'ramadan' ? '#2d8f86' : '#c8475a'); line(c, s, 6.5, c => { c.moveTo(hx - 14, hy + 13); c.quadraticCurveTo(hx, hy + 20, hx + 15, hy + 12) }); line(c, s, 6, c => { c.moveTo(hx + 11, hy + 14); c.lineTo(hx + 14, Math.min(y - 3, hy + 25)) }) }
    if (env.party) { fill(c, '#ffd05c', c => { c.moveTo(hx - 8, hy - 14); c.lineTo(hx + 8, hy - 14); c.lineTo(hx + 1, hy - 33) }); disc(c, '#ef5f7a', hx + 1, hy - 33, 3.2) }
    if (sleep) for (let i = 0; i < 3; i++) { const q = (t * .28 + i / 3) % 1; c.globalAlpha = Math.sin(q * Math.PI) * .9; c.fillStyle = '#fff'; c.font = `700 ${8 + q * 8}px sans-serif`; c.fillText('z', hx - 18 - q * 16 + Math.sin(q * 6) * 3, hy - 14 - q * 30) } c.globalAlpha = 1;
  }
  function lantern(c, t) { // fanous
    const a = Math.sin(t * 1.15) * .07, x = 148; c.save(); c.translate(x, 36); c.rotate(a);
    const go = T('#f0be55'), dk = T('#b27d22'); line(c, dk, 1.6, c => { c.moveTo(0, -16); c.lineTo(0, 20) });
    if (lampOn) glow(c, 0, 52, 62, '255,205,110', .62 + Math.sin(t * 7) * .04);
    line(c, dk, 2, c => c.arc(0, 21, 4, 0, TAU)); fill(c, go, c => { c.moveTo(-12, 36); c.quadraticCurveTo(-9, 27, 0, 24); c.quadraticCurveTo(9, 27, 12, 36) });
    fill(c, go, c => c.roundRect(-14, 35, 28, 4, 2));
    const pane = lampOn ? ['#ff6b5e', '#ffd766', '#3fc6a8'] : ['#8a4a48', '#8f7d4a', '#35695f'];
    [[-12, -4, -15, -5], [-4, 4, -5, 5], [4, 12, 5, 15]].forEach(([p, q, r, s], i) => fill(c, pane[i], c => { c.moveTo(p, 39); c.lineTo(q, 39); c.lineTo(s, 54); c.lineTo(q, 68); c.lineTo(p, 68); c.lineTo(r, 54) }));
    line(c, dk, 1.5, c => { c.moveTo(-12, 39); c.lineTo(-15, 54); c.lineTo(-12, 68); c.moveTo(12, 39); c.lineTo(15, 54); c.lineTo(12, 68); c.moveTo(-4, 39); c.lineTo(-5, 54); c.lineTo(-4, 68); c.moveTo(4, 39); c.lineTo(5, 54); c.lineTo(4, 68); c.moveTo(-15, 54); c.lineTo(15, 54) });
    fill(c, go, c => c.roundRect(-15, 67, 30, 5, 2)); line(c, dk, 1.6, c => { c.moveTo(0, 72); c.lineTo(0, 80) }); disc(c, go, 0, 82, 2.6); c.restore();
  }
  function string(c, t, flags) { // lights or bunting along the top
    const y = x => 24 + 17 * (1 - ((((x - 20) % 90) - 45) / 45) ** 2);
    line(c, 'rgba(60,45,60,.6)', 1.2, c => { for (let x = 20; x <= 380; x += 5) c[x > 20 ? 'lineTo' : 'moveTo'](x, y(x)) });
    const col = ['#ffcf5c', '#ff7d8f', '#58cdb4', '#9c93f2'];
    for (let i = 0; i < 20; i++) { const x = 29 + i * 18, b = y(x); if (flags) { const s = Math.sin(t * 2 + i) * 1.6; fill(c, col[i % 4], c => { c.moveTo(x - 6, b); c.lineTo(x + 6, b); c.lineTo(x + s, b + 14) }) } else { const a = .45 + .55 * Math.sin(t * 1.9 + i * 1.7) ** 2; glow(c, x, b + 4, 11, '255,214,120', a * .7); disc(c, `rgba(255,232,170,${.55 + a * .45})`, x, b + 4, 2.6, 3.4) } }
  }

  function draw(now) {
    if (!layers) return;
    const t = still ? 8 : (now - t0) / 1000 + 8;
    grow += (growTo - grow) * (still ? 1 : .06); happy = Math.max(0, happy - .008); flock = Math.max(0, flock - .003);
    const k = scale * dpr, put = l => { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l, 0, 0); g.setTransform(k, 0, 0, k, 0, 0) };
    put(layers[0]); g.save(); path(g, winPath); g.clip(); outside(g, t); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layers[1], 0, 0); g.setTransform(k, 0, 0, k, 0, 0);
    g.save(); path(g, winPath); g.clip(); front(g, t); g.restore(); put(layers[2]);
    if (env.occ === 'ramadan') { lantern(g, t); }
    curtains(g, t);
    if (env.occ === 'ramadan') string(g, t); else if (env.party) string(g, t, true);
    if (env.phase === 'night') glow(g, 215, 250, 150, '255,190,110', .16);
    plant(g, t, grow); mug(g, t); if (env.occ === 'fitr') plate(g); cat(g, t);
    hearts = hearts.filter(h => (h.k += .016) < 1); for (const h of hearts) { g.globalAlpha = 1 - h.k; const s = 1 + h.k, x = h.x + Math.sin(h.k * 7 + h.p) * 6, y = h.y - h.k * 62; fill(g, h.c, c => { c.moveTo(x, y + 5 * s); c.bezierCurveTo(x - 9 * s, y - 2 * s, x - 4 * s, y - 8 * s, x, y - 3 * s); c.bezierCurveTo(x + 4 * s, y - 8 * s, x + 9 * s, y - 2 * s, x, y + 5 * s) }) } g.globalAlpha = 1;
  }
  function loop(now) { raf = 0; if (now - last > 31) { last = now; draw(now) } kick() }
  function kick() { if (!raf && !still && moving && !document.hidden) raf = requestAnimationFrame(loop) }
  function build() { layers = [layer(sky), layer(c => { path(c, winPath); c.clip(); land(c) }), layer(room)] }

  function size() {
    const w = Math.min(cv.parentElement.clientWidth, 560); if (!w) return;
    dpr = Math.min(devicePixelRatio || 1, 2); scale = w / W; cv.style.width = w + 'px'; cv.style.height = H * scale + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(H * scale * dpr); if (env) { build(); draw(performance.now()) }
  }
  const love = (x, y, n = 6) => { for (let i = 0; i < n; i++) hearts.push({ x: x + (rnd(i, performance.now() % 97) - .5) * 40, y, k: -i * .07, p: i, c: ['#ff7f96', '#ffb3c1', '#ffd05c'][i % 3] }) };

  return {
    H, WIN,
    init(el) {
      cv = el; g = cv.getContext('2d'); size();
      addEventListener('resize', size); document.addEventListener('visibilitychange', () => { kick() });
      cv.addEventListener('click', e => {
        const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
        if (x > 250 && x < 345 && y > 195) { happy = 1.6; love(280, 205) }
        else if (env.occ === 'ramadan' && x > 120 && x < 176 && y < 125) lampOn = !lampOn;
        else if (x > WIN.x && x < 336 && y > 30 && y < 250) flock = 1;
        if (still) draw(0);
      });
    },
    /* env: {phase, season, occ, party, hday}; w: wall colour */
    set(e, w) {
      const same = env && JSON.stringify(e) === JSON.stringify(env) && w === wall; if (same) return;
      if (env && !still) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.getContext('2d').drawImage(cv, 0, 0); o.className = 'fade'; o.style.cssText = `width:${cv.style.width};height:${cv.style.height}`; cv.after(o); requestAnimationFrame(() => requestAnimationFrame(() => o.style.opacity = 0)); setTimeout(() => o.remove(), 1500) }
      env = e; wall = w; P = PH[e.phase]; build(); draw(performance.now()); kick();
    },
    progress(k, cheer) { if (cheer) { happy = 2; love(280, 205, 9) } growTo = k; if (still) draw(0) },
    still(v) { still = v; if (still) { grow = growTo; draw(0) } else kick() },
    show(v) { moving = v; kick() }
  };
})();
