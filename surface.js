// Surfaces for the landscapes: relief, wear, reflections, haze and rooms behind windows.
// Everything here is worked out once and kept, except `live`, which draws the few parts that move.
(function () {
  const { TAU, random, image, dot, oval, poly, line, curve, glow } = Art;
  const N = 256, kept = {};
  const keep = (key, make) => kept[key] || (kept[key] = make());
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, q) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * q))})`; };
  function pixels(w, h, paint) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), d = g.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const p = paint(x, y); d.data[i] = p[0]; d.data[i + 1] = p[1]; d.data[i + 2] = p[2]; d.data[i + 3] = p[3]; }
    g.putImageData(d, 0, 0);
    return c;
  }

  // ---- procedural texture: an N by N map of noise that repeats without a seam ----
  function noise(px, py, octaves, seed) {
    const out = new Float32Array(N * N), left = new Uint16Array(N), right = new Uint16Array(N), ease = new Float32Array(N);
    let all = 0;
    for (let o = 0, a = 1; o < octaves; o++, a *= 0.55, px *= 2, py *= 2) {
      const r = random(seed * 7919 + o * 104729 + 1); for (let i = 0; i < 4; i++) r();
      const v = Float32Array.from({ length: px * py }, r);
      all += a;
      for (let x = 0; x < N; x++) { const p = x / N * px, f = p % 1; left[x] = p; right[x] = (left[x] + 1) % px; ease[x] = f * f * (3 - 2 * f); }
      for (let y = 0, i = 0; y < N; y++) {
        const q = y / N * py, f = q % 1, k = f * f * (3 - 2 * f), j0 = Math.floor(q) * px, j1 = (Math.floor(q) + 1) % py * px;
        for (let x = 0; x < N; x++, i++) { const l = left[x], m = right[x], top = v[j0 + l] + (v[j0 + m] - v[j0 + l]) * ease[x], low = v[j1 + l] + (v[j1 + m] - v[j1 + l]) * ease[x]; out[i] += a * (top + (low - top) * k); }
      }
    }
    return out.map(h => h / all);
  }
  // height maps; rough and shine are the material the light meets
  const KINDS = {
    snow: { rough: 0.62, deep: 5, make: () => noise(3, 3, 6, 4) },
    rock: { rough: 0.8, deep: 9, make() { const a = noise(4, 3, 5, 9), b = noise(9, 7, 3, 12); return a.map((h, i) => 1 - Math.abs(h * 2 - 1) * 1.3 + b[i] * 0.2); } },
    grass: { rough: 0.7, deep: 2.6, make() { const a = noise(64, 32, 2, 5), b = noise(4, 4, 3, 6); return a.map((h, i) => h * 0.55 + b[i] * 0.45); } },
    sand: { rough: 0.85, deep: 5, make() { const a = noise(3, 3, 4, 8), b = noise(64, 64, 2, 3); return a.map((h, i) => { const x = i % N, y = (i - x) / N; return 0.5 + 0.3 * Math.sin(TAU * (9 * y / N + h * 1.6)) * (0.4 + a[x * N + y]) + (b[i] - 0.5) * 0.3; }); } },
    wood: { rough: 0.6, deep: 5, make() { const a = noise(2, 40, 3, 15), b = noise(5, 6, 2, 2); return a.map((h, i) => h * 0.8 + b[i] * 0.2); } },
    bark: { rough: 0.85, deep: 9, make: () => noise(22, 4, 4, 21).map(h => 1 - Math.abs(h * 2 - 1)) },
    soil: { rough: 0.9, deep: 7, make: () => noise(10, 10, 4, 13) },
    mask: { make: () => noise(3, 4, 4, 4) }, // where patches lie; each user reads it from another corner
  };
  const heights = kind => keep('h' + kind, KINDS[kind].make);
  const from = (map, x, y) => map[(y & N - 1) * N + (x & N - 1)];

  // ---- physically based light: a rough microfacet surface with Fresnel, light and eye given as unit vectors ----
  function lit(nx, ny, nz, l, rough, f0) {
    const nl = Math.max(0, nx * l[0] + ny * l[1] + nz * l[2]), nv = Math.max(0.05, nz);
    const hx = l[0], hy = l[1], hz = l[2] + 1, hl = Math.hypot(hx, hy, hz), nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), a2 = rough ** 4, k = (rough + 1) ** 2 / 8;
    const D = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2), V = 1 / (4 * (nl * (1 - k) + k) * (nv * (1 - k) + k)), F = f0 + (1 - f0) * (1 - hz / hl) ** 5;
    return [nl, D * V * F * nl * Math.PI];
  }
  // a height map under a low light, as lights and darks to lay over any colour
  const relief = (kind, sun) => keep('r' + kind + sun, () => {
    const h = heights(kind), { rough, deep } = KINDS[kind], l = [0.62 * sun, -0.42, 0.66], flat = lit(0, 0, 1, l, rough, 0.04), base = flat[0] + flat[1];
    return pixels(N, N, (x, y) => {
      const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * deep, dy = (h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x]) * deep, n = Math.hypot(dx, dy, 1);
      const [d, s] = lit(-dx / n, -dy / n, 1 / n, l, rough, 0.04), v = d + s - base + (h[y * N + x] - 0.5) * 0.25;
      return v > 0 ? [255, 250, 235, Math.min(255, v * 420)] : [18, 20, 48, Math.min(255, -v * 330)];
    });
  });
  // lays the relief of `kind` over the current path; squash leans it away from the viewer
  function coat(g, kind, sun, scale, alpha, squash = 0.42) {
    const p = g.createPattern(relief(kind, sun), 'repeat');
    p.setTransform(new DOMMatrix([scale, 0, 0, scale * squash, 0, 0]));
    g.save(); g.globalAlpha *= alpha; g.fillStyle = p; g.fill(); g.restore();
  }
  // texture splatting: a second ground showing through where a mask and its own height agree
  function splat(g, kind, a, b, cover, scale, alpha, seed) {
    const c = keep('s' + kind + a + b + cover + seed, () => {
      const h = heights(kind), m = heights('mask'), x0 = rgb(a), x1 = rgb(b);
      return pixels(N, N, (x, y) => { const q = h[y * N + x], s = step(1 - cover, 1 - cover + 0.13, from(m, x + seed * 53, y + seed * 91) + (q - 0.5) * 0.3 + 0.08); return [x0[0] + (x1[0] - x0[0]) * q, x0[1] + (x1[1] - x0[1]) * q, x0[2] + (x1[2] - x0[2]) * q, s * 255]; });
    });
    const p = g.createPattern(c, 'repeat');
    p.setTransform(new DOMMatrix([scale, 0, 0, scale * 0.3, seed * 37, 0]));
    g.save(); g.globalAlpha *= alpha; g.fillStyle = p; g.fill(); g.restore();
  }

  // ---- alpha mask: clusters of cut-out leaves or blossoms ----
  function cluster(color, shape, turn) {
    return keep('l' + color + shape + turn, () => image(32, 32, g => {
      const r = random(turn * 977 + color.charCodeAt(2) * 31 + 5); r(); r();
      for (let i = 0; i < 17; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 10.5, s = 3 + r() * 2.2;
        g.save(); g.translate(16 + Math.cos(a) * d, 16 + Math.sin(a) * d); g.rotate(r() * TAU);
        const c = mix(color, r() < 0.5 ? '#ffffff' : '#201028', r() * 0.17);
        if (shape === 'blossom') { for (let p = 0; p < 5; p++) oval(g, Math.cos(p * TAU / 5) * s * 0.55, Math.sin(p * TAU / 5) * s * 0.55, s * 0.52, s * 0.4, p * TAU / 5, c); dot(g, 0, 0, s * 0.2, mix(color, '#b8265c', 0.5)); }
        else if (shape === 'maple') { g.fillStyle = c; g.beginPath(); for (let p = 0; p < 10; p++) { const q = p * TAU / 10, k = p % 2 ? s * 0.5 : s * 1.12; g.lineTo(Math.cos(q) * k, Math.sin(q) * k); } g.fill(); }
        else { g.fillStyle = c; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.85, s, 0); g.quadraticCurveTo(0, s * 0.85, -s, 0); g.fill(); }
        g.restore();
      }
    }));
  }

  // ---- soft shadows: long, and softer with distance from the foot ----
  function cast(g, x, y, w, h, away, color) {
    for (let i = 0; i < 4; i++) {
      const q = i / 3, rx = w * (0.55 + q * 0.6);
      g.save(); g.translate(x + away * h * q * 0.75, y + h * q * 0.12); g.scale(1, 0.2); glow(g, 0, 0, rx, color + ['78', '5a', '40', '28'][i], color + '00'); g.restore();
    }
  }

  // ---- peeling paint: a coat of paint with patches gone, most of them low down where the wet gets in ----
  function peel(w, h, paint, under, wear, seed) {
    const s = 3, m = heights('mask'), f = heights('wood'), a = rgb(paint), b = rgb(under), n = Math.ceil(h * s), dx = seed * 41, dy = seed * 67, zoom = Math.max(1.5, 330 / (w * s)); // small pieces read a wider part of the map, so each gets its patches
    return pixels(Math.ceil(w * s), n, (x, y) => {
      const v = from(m, x * zoom + dx, y * zoom + dy) + (y / n - 0.5) * 0.12 - (0.97 - wear), grain = (from(f, x + dx, y + dy) - 0.5) * 34;
      if (v > 0) { const lip = grain * 1.5 - step(0.028, 0, v) * 62; return [b[0] + lip, b[1] + lip, b[2] + lip, 255]; } // the edge of the paint shades the wood
      const curl = grain * 0.5 + step(-0.026, 0, v) * 46 + (from(m, y + dy, x + dx) - 0.5) * 26;
      return [a[0] + curl, a[1] + curl, a[2] + curl, 255];
    });
  }

  // ---- planar reflection: what stands above the line at y, turned over and broken into ripples ----
  function reflect(g, x, y, w, h, depth, alpha, wave) {
    const k = g.getTransform().a, c = document.createElement('canvas'), rowH = Math.max(1, Math.round(2 * k)), rows = Math.max(4, Math.round(depth * k / rowH)), top = Math.round(y * k);
    c.width = Math.max(1, w * k / 2); c.height = Math.max(1, h * k / 2);
    const m = c.getContext('2d'); m.drawImage(g.canvas, x * k, (y - h) * k, w * k, h * k, 0, 0, c.width, c.height);
    // the picture fades out at its sides, unless they lie outside the page
    const f = m.createLinearGradient(0, 0, c.width, 0), page = g.canvas.width / k;
    f.addColorStop(0, x > 0 ? '#0000' : '#000'); f.addColorStop(0.2, '#000'); f.addColorStop(0.65, '#000'); f.addColorStop(1, x + w < page ? '#0000' : '#000');
    m.globalCompositeOperation = 'destination-in'; m.fillStyle = f; m.fillRect(0, 0, c.width, c.height);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < rows; i++) {
      const q = i / rows, shift = (Math.sin(i * 1.7) + Math.sin(i * 0.61 + 2)) * wave * (0.25 + q);
      g.globalAlpha = alpha * (1 - q * 0.75);
      g.drawImage(c, 0, c.height * (1 - (i + 1) / rows), c.width, c.height / rows, (x + shift) * k, top + i * rowH, w * k, rowH);
    }
    g.restore();
  }

  // ---- atmospheric scattering: blue scattered by air, a warm halo by haze, both thickest at the horizon ----
  function scatter(g, W, H, sx, sy, horizon, alpha, haze, light) {
    const w = 120, h = 72, air = [0.175, 0.41, 1], near = 0.76;
    const c = pixels(w, h, (px, py) => {
      const x = px / w, y = py / h, up = Math.max(0, horizon - y), path = 1 / (up * 2.4 + 0.16), cos = Math.cos(Math.min(3.1, Math.hypot((x - sx) * W / H, y - sy) * 1.5));
      const phaseAir = 0.06 * (1 + cos * cos), phaseHaze = 0.08 * (1 - near * near) / (1 + near * near - 2 * near * cos) ** 1.5;
      const out = air.map((b, i) => { const lost = b * 0.22 + haze * 0.1, sum = (b * phaseAir * 1.7 + haze * phaseHaze) * (1 - Math.exp(-lost * path)) / lost; return 255 * (1 - Math.exp(-sum * light[i] * 1.5)); });
      return out.concat(255 * step(horizon + 0.17, horizon - 0.02, y));
    });
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = alpha; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H); g.restore();
  }

  // ---- caustics: light gathered into a net by small waves ----
  const net = () => keep('net', () => pixels(160, 160, (px, py) => {
    const x = px / 160 * TAU - 250, y = py / 160 * TAU - 250; let a = x, b = y, c = 1;
    for (let n = 1; n < 6; n++) { const t = 3.1 * (1 - 3.5 / n), p = x + Math.cos(t - a) + Math.sin(t + b); b = y + Math.sin(t - b) + Math.cos(t + a); a = p; c += 1 / Math.hypot(x / (Math.sin(a + t) / 0.005), y / (Math.cos(b + t) / 0.005)); }
    return [255, 255, 240, 255 * clamp(Math.abs(1.17 - (c / 5) ** 1.4) ** 8, 0, 1)];
  }));
  const nets = new WeakMap();
  // two nets sliding across each other over the current path
  function caustics(g, t, scale, squash, alpha) {
    let p = nets.get(g);
    if (!p) nets.set(g, p = g.createPattern(net(), 'repeat'));
    g.save(); g.fillStyle = p; g.globalAlpha *= alpha;
    for (const [s, vx, vy] of [[1, 9, 3], [1.37, -7, 4]]) { p.setTransform(new DOMMatrix([scale * s, 0, 0, scale * s * squash, t * vx, t * vy * squash])); g.fill(); }
    g.restore();
  }

  // ---- a small house: peeling walls, a roof with no two tiles alike, windows for the rooms, weather lying on top ----
  function house(g, x, y, s, o) {
    const r = random(o.seed * 613 + 3); r(); r();
    g.save(); g.translate(x, y);
    cast(g, 0, 2 * s, 62 * s, 60 * s, o.away, o.shade);
    g.scale(s, s);
    if (o.stilts) { for (const px of [-40, -14, 14, 40]) line(g, '#2c2a26', 3.4, px, 4, px, -14); g.translate(0, -12); }
    if (o.night) glow(g, 0, -26, 120, '#ffbf6a5c', '#ffbf6a00');
    const board = (px, py, w, h, paint, under, wear, rows) => {
      g.drawImage(peel(w, h, paint, under, wear, o.seed + w), px, py, w, h);
      for (let i = 0; i < rows; i++) { const q = r(); g.fillStyle = q < 0.5 ? '#00000022' : '#ffffff1c'; g.fillRect(px, py + i * h / rows, w, h / rows - 1); g.fillStyle = '#1a101855'; g.fillRect(px, py + (i + 1) * h / rows - 1, w, 1); }
    };
    board(-46, -50, 92, 50, o.wall, o.under, 0.46, 8);
    g.beginPath(); g.rect(-46, -50, 92, 50); coat(g, 'wood', -o.away, 0.4, 0.35, 1);
    // rain streaks and a damp foot, thrown onto the wall
    for (let i = 0; i < 9; i++) { const px = -44 + r() * 88, l = 8 + r() * 22, f = g.createLinearGradient(0, -48, 0, -48 + l); f.addColorStop(0, '#20182844'); f.addColorStop(1, '#20182800'); g.fillStyle = f; g.fillRect(px, -48, 1 + r() * 2, l); }
    let f = g.createLinearGradient(0, -12, 0, 0); f.addColorStop(0, '#1c202800'); f.addColorStop(1, '#1c202866'); g.fillStyle = f; g.fillRect(-46, -12, 92, 12);
    const rooms = [];
    for (const px of [-39, 15]) { g.fillStyle = o.trim; g.fillRect(px - 2.5, -40.5, 29, 26); g.fillStyle = o.night ? '#ffcf7a' : '#54483f'; g.fillRect(px, -38, 24, 20); g.fillStyle = '#00000040'; g.fillRect(px - 3.5, -15.5, 31, 1.6); rooms.push({ x: x + px * s, y: y + (-38 - (o.stilts ? 12 : 0)) * s, w: 24 * s, h: 20 * s, night: o.night, trim: o.trim, seed: o.seed + px }); }
    g.fillStyle = o.trim; g.fillRect(-11, -36, 21, 36); board(-9, -34, 17, 34, o.door, o.under, 0.44, 1); dot(g, 5, -16, 1.3, '#f0d49a');
    if (o.night) { g.save(); g.scale(1, 0.24); for (const px of [-27, 27]) glow(g, px, 26, 44, '#ffc46a88', '#ffc46a00'); g.restore(); }
    // the eaves shade the wall softly
    f = g.createLinearGradient(0, -50, 0, -33); f.addColorStop(0, '#120c20a0'); f.addColorStop(1, '#120c2000'); g.fillStyle = f; g.fillRect(-46, -50, 92, 17);
    if (o.chimney) for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { g.fillStyle = mix('#8a5a4c', r() < 0.5 ? '#4b3040' : '#c08a70', r() * 0.6); g.fillRect(20 + k * 6.6, -104 + i * 5, 6.1, 4.5); }
    const half = q => 60 - q * 15, top = q => -46 - q * 42;
    if (o.thatch) {
      poly(g, o.roof[0], -62, -44, -44, -90, 44, -90, 62, -44);
      for (let i = 0; i < 260; i++) { const q = r(), a = (r() * 2 - 1), l = 0.16 + r() * 0.14, q2 = Math.max(-0.06, q - l); line(g, mix(o.roof[i % o.roof.length], r() < 0.5 ? '#ffffff' : '#000000', r() * 0.22), 1.1, a * half(q), top(q), a * half(q2), top(q2)); }
    } else {
      poly(g, mix(o.roof[0], '#000000', 0.45), -61, -45, -45, -88, 45, -88, 61, -45);
      for (let row = 0, rows = 8; row < rows; row++) {
        const q = row / rows, hw = half(q), n = 15, w = hw * 2 / n, h = 42 / rows;
        for (let i = 0; i <= n; i++) {
          const px = clamp(-hw + (i - (row % 2) * 0.5) * w, -hw, hw), pw = Math.min(w, hw - px); if (pw < 1) continue;
          const c = mix(o.roof[Math.floor(r() * o.roof.length)], r() < 0.5 ? '#ffffff' : '#0c0818', r() * r() * 0.42), slip = r() < 0.05 ? 1.6 : 0;
          g.fillStyle = '#0c081866'; g.beginPath(); g.ellipse(px + pw / 2, top(q) - h * 0.32 + slip + 1.1, pw / 2, h * 0.75, 0, 0, Math.PI); g.fill();
          g.fillStyle = c; g.fillRect(px + 0.25, top(q) - h - 0.4, pw - 0.5, h * 0.72 + slip); g.beginPath(); g.ellipse(px + pw / 2, top(q) - h * 0.38 + slip, pw / 2 - 0.25, h * 0.72, 0, 0, Math.PI); g.fill();
        }
      }
      line(g, mix(o.roof[1], '#000000', 0.25), 3, -45, -88, 45, -88);
    }
    // the side away from the light
    f = g.createLinearGradient(-60, 0, 60, 0); f.addColorStop(o.away < 0 ? 0 : 1, '#120c2866'); f.addColorStop(0.6, '#120c2800'); g.fillStyle = f; g.beginPath(); g.moveTo(-61, -45); g.lineTo(-45, -88); g.lineTo(45, -88); g.lineTo(61, -45); g.fill();
    if (o.snow) {
      g.fillStyle = '#eef3ff'; g.beginPath(); g.moveTo(-47, -86); g.quadraticCurveTo(0, -99, 47, -86);
      for (let i = 0; i <= 60; i++) { const q = i / 60, d = 0.5 + 0.09 * Math.sin(q * 17) + 0.05 * Math.sin(q * 41 + 1), px = half(1 - d) * (1 - q * 2); g.lineTo(px, -46 - 42 * (1 - d)); }
      g.closePath(); g.fill(); coat(g, 'snow', -o.away, 0.3, 0.5, 0.6);
      line(g, '#eef3ff', 4, -60, -45, 60, -45); g.fillStyle = '#eef3ff'; g.fillRect(18, -108, 17, 5);
    }
    for (let i = 0; i < (o.litter ? 70 : 0); i++) { const q = r() * r(), a = r() * 2 - 1; oval(g, a * half(q), top(q) - 1, 1.6 + r() * 1.5, 0.8 + r() * 0.6, r() * 3, o.litter[i % o.litter.length]); }
    g.restore();
    return { rooms, chimney: [x + 26 * s, y - 106 * s] };
  }

  // ---- interior mapping: a room behind the glass that turns as the view moves ----
  function room(g, b, x, y, look, t) {
    const { w, h, night } = b, d = 0.27, mx = x + w / 2 - look * w * 0.62, my = y + h * 0.46, l = mx - w * d, r = mx + w * d, u = my - h * d, o = my + h * d, X = x + w, Y = y + h;
    const c = night ? ['#ffd48a', '#e79c4c', '#c4722f', '#f6bd6c', '#8f4f28'] : ['#a99580', '#85725f', '#6d5c4c', '#978370', '#54453a'];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    poly(g, c[3], x, y, X, y, r, u, l, u); poly(g, c[4], x, Y, X, Y, r, o, l, o); poly(g, c[1], x, y, l, u, l, o, x, Y); poly(g, c[2], X, y, r, u, r, o, X, Y);
    g.fillStyle = c[0]; g.fillRect(l, u, r - l, o - u);
    // a picture on the far wall, a table halfway in, a lamp above it
    g.fillStyle = c[2]; g.fillRect(l + w * 0.1, u + h * 0.1, w * 0.17, h * 0.15); g.fillStyle = night ? '#fff0c4' : '#b9c8c4'; g.fillRect(l + w * 0.12, u + h * 0.13, w * 0.13, h * 0.09);
    const near = x + w / 2 - look * w * 0.34, table = y + h * 0.80; g.fillStyle = c[4]; g.fillRect(near - w * 0.21, table - h * 0.10, w * 0.42, h * 0.05); g.fillRect(near - w * 0.17, table - h * 0.06, w * 0.04, h * 0.2); g.fillRect(near + w * 0.13, table - h * 0.06, w * 0.04, h * 0.2);
    line(g, c[4], w * 0.02, near, y, near, y + h * 0.2);
    if (night) glow(g, near, y + h * 0.28, w * 0.5, '#fffbe0d8', '#fffbe000');
    poly(g, night ? '#fff4c8' : '#d8b878', near - w * 0.10, y + h * 0.30, near - w * 0.045, y + h * 0.19, near + w * 0.045, y + h * 0.19, near + w * 0.10, y + h * 0.30);
    // a pot plant on the sill stays put, being next to the glass
    const px = x + w * (b.seed % 2 ? 0.8 : 0.2); poly(g, night ? '#6a3322' : '#8f4a34', px - w * 0.07, Y - h * 0.17, px + w * 0.07, Y - h * 0.17, px + w * 0.05, Y, px - w * 0.05, Y);
    for (let i = -2; i < 3; i++) curve(g, night ? '#3a4a2a' : '#5d7d48', w * 0.035, px, Y - h * 0.16, px + i * w * 0.03, Y - h * 0.32, px + i * w * 0.06, Y - h * (0.42 - Math.abs(i) * 0.05));
    // glass: more sky towards the top corner
    const f = g.createLinearGradient(x, y, X, Y); f.addColorStop(0, night ? '#cfe0ff30' : '#e8f4ff80'); f.addColorStop(0.5, '#e8f4ff00'); g.fillStyle = f; g.fillRect(x, y, w, h);
    line(g, b.trim, w * 0.055, x + w / 2, y, x + w / 2, Y); line(g, b.trim, w * 0.055, x, y + h * 0.48, X, y + h * 0.48);
    g.restore();
    if (night) { g.save(); g.globalAlpha *= 0.8 + 0.12 * Math.sin(t * 5.3 + b.seed) * Math.sin(t * 2.1); glow(g, x + w / 2, y + h / 2, w * 1.5, '#ffc86a40', '#ffc86a00'); g.restore(); }
  }
  // the parts of a landscape that move; the painted layers start 24, 12 outside the page and slide with the pointer
  function live(g, spots, look, t, calm, alpha) {
    if (!spots) return;
    g.save(); g.globalAlpha = alpha;
    const dx = -24 - look * 34, dy = -12;
    if (calm) t = 3;
    for (const b of spots.rooms || []) room(g, b, b.x + dx, b.y + dy, clamp(look * 1.7, -0.5, 0.5), t);
    if (spots.lamp) { const [x, y, r] = spots.lamp; g.save(); g.globalAlpha *= 0.8 + 0.2 * Math.sin(t * 2.2); glow(g, x + dx, y + dy, r, '#fff0b8d0', '#ffd98000'); g.restore(); }
    for (const [i, area] of (spots.shoals || []).entries()) { g.beginPath(); for (const [x, y] of area) g.lineTo(x + dx, y + dy); g.closePath(); caustics(g, t, spots.u * 1.1, 0.34, spots.net / (spots.shoals.length > 1 ? 1 + i * 0.4 : 1)); }
    g.restore();
  }

  // slow things, one at a time, for a moment when nothing else is happening
  const ahead = [net, ...Object.keys(KINDS).map(k => () => heights(k)), ...['snow', 'rock', 'grass', 'sand', 'wood', 'bark', 'soil'].flatMap(k => [1, -1].map(sun => () => relief(k, sun)))];
  window.Surface = { ahead, heights, lit, relief, coat, splat, cluster, cast, peel, reflect, scatter, caustics, house, live, mix, N, KINDS };
})();
