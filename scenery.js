// Painted landscapes. Each scene has a far and a near layer, painted once per window size.
(function () {
  const { TAU, random, dot, oval, poly, line, curve, glow } = Art;
  const { heights, coat, splat, cluster, cast, peel, reflect, scatter, house, mix } = Surface;

  function sky(g, W, H, ...stops) {
    const f = g.createLinearGradient(0, 0, 0, H);
    for (const [at, color] of stops) f.addColorStop(at, color);
    g.fillStyle = f; g.fillRect(0, 0, W, H);
  }
  // rolling or jagged horizon; returns its height at x
  // skin: { kind, sun, scale, alpha, push, over }. The same height map that is lit on the surface also pushes the outline up and down
  function ridge(g, W, H, base, amp, seed, wave, rough, top, bottom, skin) {
    const r = random(seed), parts = [];
    for (let i = 0, a = 1, f = 1; i < 6; i++, a *= rough, f *= 2.1) parts.push([a, f, r() * TAU]);
    const norm = parts.reduce((s, p) => s + p[0], 0);
    const map = skin && skin.push && heights(skin.kind), bump = x => { const p = Math.abs(x / skin.scale) + 61 * seed, i = Math.floor(p), at = k => map[90 * 256 + k % 256]; return (at(i) + (at(i + 1) - at(i)) * (p - i) - 0.5) * skin.push; };
    const at = x => base - amp * parts.reduce((s, [a, f, p]) => s + a * Math.sin(x / wave * f + p), 0) / norm - (map ? bump(x) : 0);
    const fill = g.createLinearGradient(0, base - amp, 0, Math.min(H, base + amp * 2.4));
    fill.addColorStop(0, top); fill.addColorStop(1, bottom);
    g.fillStyle = fill; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 3; x += 3) g.lineTo(x, at(x));
    g.lineTo(W, H); g.fill();
    if (skin) { for (const o of skin.over || []) splat(g, ...o); coat(g, skin.kind, skin.sun, skin.scale, skin.alpha, skin.squash); }
    return at;
  }
  function caps(g, W, H, at, low, jag, lit, dim, r) {
    g.save(); g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 3) g.lineTo(x, at(x));
    g.lineTo(W, H); g.clip();
    for (const [color, drop] of [[dim, 1], [lit, 0]]) {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, 0);
      let x = 0, up = false;
      while (x < W + 40) { x += jag * (0.35 + r() * 0.6); up = !up; g.lineTo(x, low + (up ? jag * (0.4 + r() * 0.9) : -jag * r() * 0.7) - (drop ? 0 : jag * 0.75)); }
      g.lineTo(W, 0); g.fill();
    }
    g.restore();
  }
  function mist(g, W, y, h, color, clear) {
    const f = g.createLinearGradient(0, y - h, 0, y + h);
    f.addColorStop(0, clear); f.addColorStop(0.5, color); f.addColorStop(1, clear);
    g.fillStyle = f; g.fillRect(0, y - h, W, h * 2);
  }
  // the landscape grows quieter and deeper with distance from the sun or the moon
  function fall(g, W, H, x, y, color) {
    const size = Math.hypot(W, H), f = g.createRadialGradient(W * x, H * y, size * 0.105, W * x, H * y, size * 0.74);
    f.addColorStop(0, color.slice(0, 7) + '00'); f.addColorStop(1, color);
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, W, H); g.restore();
  }
  // a veil over everything below `from` takes the edge off loud colours
  function veil(g, W, H, color, from = 0) {
    const f = g.createLinearGradient(0, H * from, 0, H * (from + 0.04));
    f.addColorStop(0, color.slice(0, 7) + '00'); f.addColorStop(1, color);
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, W, H); g.restore();
  }
  // fine paper grain keeps large gradients from banding
  function grain(g, W, H, strength) {
    const c = document.createElement('canvas'), r = random(11);
    c.width = c.height = 160;
    const t = c.getContext('2d'), d = t.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = r() < 0.5 ? 0 : 255;
      d.data[i + 3] = r() * strength;
    }
    t.putImageData(d, 0, 0);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, W, H);
    g.restore();
  }

  // ---- winter: blue dusk over a pine valley ----
  function pine(g, x, y, h, dark, lit, snow, r) {
    const tiers = 5 + Math.floor(r() * 3), w = h * (0.2 + r() * 0.06);
    line(g, dark, h * 0.035, x, y + 2, x, y - h * 0.3);
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers, half = w * (1 - k * 0.86), base = y - h * (0.09 + k * 0.8), tip = base - h * 0.27, sag = h * 0.025;
      g.fillStyle = dark; g.beginPath(); g.moveTo(x, tip);
      g.quadraticCurveTo(x - half * 0.35, base - h * 0.06, x - half, base + sag * r());
      g.quadraticCurveTo(x - half * 0.5, base - sag, x - half * 0.3, base + sag);
      g.quadraticCurveTo(x, base - sag, x + half * 0.3, base + sag);
      g.quadraticCurveTo(x + half * 0.5, base - sag, x + half, base + sag * r());
      g.quadraticCurveTo(x + half * 0.35, base - h * 0.06, x, tip);
      g.fill();
      if (!snow) continue;
      // moonlight comes from the right
      g.fillStyle = lit; g.beginPath(); g.moveTo(x, tip);
      g.quadraticCurveTo(x + half * 0.35, base - h * 0.06, x + half, base + sag * 0.4);
      g.quadraticCurveTo(x + half * 0.55, base - h * 0.045, x + half * 0.3, base - h * 0.03);
      g.quadraticCurveTo(x + half * 0.05, base - h * 0.09, x, tip);
      g.fill();
    }
  }
  const winter = {
    far(g, W, H, u) {
      sky(g, W, H, [0, '#152448'], [0.3, '#2b467c'], [0.52, '#5673a8'], [0.68, '#a9a5c4'], [0.78, '#e3b9b4']);
      const r = random(5);
      for (let i = 0; i < 150; i++) {
        const y = Math.pow(r(), 1.7) * H * 0.5;
        g.globalAlpha = (0.25 + r() * 0.75) * (1 - y / (H * 0.55));
        dot(g, r() * W, y, 0.5 + r() * r() * 1.2, '#f4f7ff');
      }
      g.globalAlpha = 1;
      const mx = W * 0.84, my = H * 0.17, mr = 34 * u;
      glow(g, mx, my, mr * 7, '#dfe8ff55', '#dfe8ff00');
      dot(g, mx, my, mr, '#f6f3e6');
      g.save(); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.clip();
      oval(g, mx - mr * 0.35, my - mr * 0.2, mr * 0.34, mr * 0.26, 0.4, '#dcd9cf');
      oval(g, mx + mr * 0.25, my + mr * 0.35, mr * 0.28, mr * 0.2, 0, '#e2dfd5');
      oval(g, mx + mr * 0.3, my - mr * 0.45, mr * 0.16, mr * 0.12, 0, '#e2dfd5');
      g.restore();
      // mountains with snow above a ragged line, lit from the right
      const m = ridge(g, W, H, H * 0.62, H * 0.13, 21, W * 0.13, 0.52, '#8794c4', '#b8b4d2', { kind: 'rock', sun: 1, scale: 0.9 * u, alpha: 0.32, push: 14 * u, squash: 0.9 });
      caps(g, W, H, m, H * 0.545, H * 0.03, '#e6e6f5', '#b9c0e0', r);
      mist(g, W, H * 0.71, H * 0.09, '#e8c9cbb0', '#e8c9cb00');
      const far = ridge(g, W, H, H * 0.73, H * 0.035, 8, W * 0.2, 0.4, '#7d8dbd', '#a7aed2');
      for (let x = 0; x < W; x += 5 * u + r() * 9 * u) pine(g, x, far(x) + 3, (16 + r() * 18) * u, '#6476a8', '', false, r);
      mist(g, W, H * 0.77, H * 0.05, '#cfc6dc90', '#cfc6dc00');
      scatter(g, W, H, 0.84, 0.17, 0.72, 0.34, 0.5, [0.55, 0.68, 1]);
      fall(g, W, H, 0.84, 0.17, '#0e1a3c80');
      grain(g, W, H, 9);
    },
    near(g, W, H, u) {
      const r = random(31);
      const mid = ridge(g, W, H, H * 0.81, H * 0.035, 14, W * 0.24, 0.35, '#93a5d3', '#6f84b8', { kind: 'snow', sun: 1, scale: 1.1 * u, alpha: 0.5, push: 5 * u, over: [['soil', '#5f73a8', '#7f93c6', 0.42, 1.5 * u, 0.6, 3]] });
      // groves with gaps between them, thinning out towards the cabin
      for (let x = -20; x < W + 20; x += (5 + r() * 15) * u) {
        const thick = Math.sin(x / (W * 0.045)) + Math.sin(x / (W * 0.017) + 2) * 0.6 + 0.35, away = Math.abs(x - W * 0.2) / (118 * u);
        if (r() * 1.3 > thick || away < 1) continue;
        pine(g, x, mid(x) + (3 + r() * 9) * u, (26 + thick * 22 + r() * 26) * u, '#33487a', '#a9bbe4', true, r);
      }
      const home = house(g, W * 0.2, mid(W * 0.2) + 12 * u, 1.3 * u, { seed: 3, away: -1, shade: '#16214a', wall: '#8a4f4a', under: '#6d5a62', door: '#4f7f86', trim: '#3c2f45', roof: ['#5b5672', '#6b6480', '#4c4964', '#7a6f86'], night: true, chimney: true, snow: true });
      // a frozen pond that holds the last light, then drifts in front
      const px = W * 0.66, py = H * 0.865;
      const ice = g.createLinearGradient(0, py - 20 * u, 0, py + 20 * u);
      ice.addColorStop(0, '#c9bfd8'); ice.addColorStop(1, '#8fa3d4');
      oval(g, px, py, 190 * u, 21 * u, 0, '#8396cb'); oval(g, px, py + 2 * u, 184 * u, 18 * u, 0, ice);
      for (const [dx, dy, w] of [[-70, -4, 60], [40, 3, 80], [-10, 8, 40], [100, -5, 30]]) oval(g, px + dx * u, py + dy * u, w * u, 1.3 * u, 0, '#eef1ff70');
      // the ice mirrors the trees behind it, under scratches and a dusting of snow
      g.save(); g.beginPath(); g.ellipse(px, py + 2 * u, 184 * u, 18 * u, 0, 0, TAU); g.clip();
      reflect(g, px - 190 * u, py - 14 * u, 380 * u, 78 * u, 34 * u, 0.6, 1.5 * u);
      for (let i = 0; i < 16; i++) { const x = px + (r() - 0.5) * 340 * u, y = py + (r() - 0.5) * 30 * u, l = (14 + r() * 40) * u; curve(g, '#f4f7ff66', 0.7 * u, x, y, x + l * 0.5, y - 3 * u, x + l, y + (r() - 0.3) * 4 * u); }
      g.beginPath(); g.rect(px - 190 * u, py - 20 * u, 380 * u, 42 * u); splat(g, 'snow', '#c9d5f2', '#eef3ff', 0.4, 0.8 * u, 0.7, 5); g.restore();
      const front = ridge(g, W, H, H * 0.915, H * 0.028, 3, W * 0.3, 0.3, '#c0cdee', '#90a4d6', { kind: 'snow', sun: 1, scale: 1.7 * u, alpha: 0.6, push: 7 * u, over: [['snow', '#a3b4e0', '#c8d5f4', 0.45, 2 * u, 0.6, 7]] });
      // footprints from the door
      for (let i = 0; i < 26; i++) {
        const q = i / 25, k = 0.5 + q * 1.1, y = mid(W * 0.2) + 18 * u + q * q * H * 0.165;
        oval(g, W * (0.2 + 0.07 * Math.sin(q * 3.4)) + (i % 2 ? 4 : -4) * u * k - 1.2 * u * k, y + 1 * u * k, 3.5 * u * k, 1.8 * u * k, 0, '#e6edff90');
        oval(g, W * (0.2 + 0.07 * Math.sin(q * 3.4)) + (i % 2 ? 4 : -4) * u * k, y, 3 * u * k, 1.5 * u * k, 0, '#5a70ab90');
      }
      for (const side of [0, 1]) {
        for (let i = 0; i < 7; i++) {
          const x = side ? W - (i * 34 + r() * 26) * u : (i * 30 + r() * 26) * u;
          if (!side && i > 3) continue;
          cast(g, x, front(x) + 9 * u, 34 * u, 90 * u, -1, '#1d2c60');
          pine(g, x, front(x) + 8 * u, (130 - i * 13 + r() * 46) * u, '#1d2f5c', '#c4d3f4', true, r);
        }
      }
      ridge(g, W, H, H * 0.965, H * 0.014, 44, W * 0.25, 0.3, '#d5def5', '#aab9e2', { kind: 'snow', sun: 1, scale: 2.2 * u, alpha: 0.6, push: 5 * u });
      fall(g, W, H, 0.84, 0.17, '#16244c70');
      grain(g, W, H, 7);
      return { smoke: home.chimney, rooms: home.rooms, u };
    },
  };
  // chimney smoke and, now and then, a shooting star
  winter.life = (g, W, H, t, spots, wind, calm) => {
    if (spots && spots.smoke) {
      const [x, y] = spots.smoke, u = spots.u;
      for (let i = 0; i < 9; i++) {
        const q = calm ? i / 9 : (t * 0.09 + i / 9) % 1;
        g.globalAlpha = 0.3 * Math.sin(Math.PI * Math.min(1, q * 1.15));
        dot(g, x - 24 + Math.sin(q * 5 + i) * 5 * u + (10 + wind * 34) * q * q * u, y - 12 - q * 74 * u, (3 + q * 11) * u, '#dfe5f7');
      }
      g.globalAlpha = 1;
    }
    const s = t % 17;
    if (!calm && t > 5 && s < 0.9) {
      const n = Math.floor(t / 17), x = W * (0.12 + (n * 0.37) % 0.5) + s * 420, y = H * 0.07 + s * 130, a = Math.sin(s / 0.9 * Math.PI);
      const f = g.createLinearGradient(x, y, x - 130, y - 40);
      f.addColorStop(0, `rgba(255,255,255,${a * 0.9})`); f.addColorStop(1, 'rgba(255,255,255,0)');
      line(g, f, 2, x, y, x - 130, y - 40);
    }
  };

  // ---- shared: leafy crowns and clouds ----
  // colours run from the shaded underside to the lit side; `side` is where the light is
  function crown(g, x, y, rx, ry, colors, r, side, n = 34, leaf = 0.22, shape = 'leaf') {
    colors.forEach((color, k) => {
      const q = k / (colors.length - 1);
      for (let i = 0; i < n * (1 - q * 0.45); i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * (1 - q * 0.3);
        const px = x + (Math.cos(a) * d + side * q * 0.24) * rx, py = y + (Math.sin(a) * d - q * 0.26) * ry, s = (leaf - q * leaf * 0.35) * Math.min(rx, ry) * (0.7 + r() * 0.6);
        // close enough to tell leaves apart: cut-out clusters instead of dots
        if (s > 4.5) { const w = s * 3.1; g.drawImage(cluster(color, shape, i % 5), px - w / 2, py - w / 2, w, w); } else dot(g, px, py, s, color);
      }
    });
  }
  function trunk(g, x, y, h, w, color, lit) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x - w * 0.9, y);
    g.quadraticCurveTo(x - w * 0.4, y - h * 0.3, x - w * 0.35, y - h); g.lineTo(x + w * 0.35, y - h);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.3, x + w * 0.9, y); g.fill();
    coat(g, 'bark', 1, Math.max(0.12, w / 90), 0.75, 1.5);
    if (lit) curve(g, lit, w * 0.18, x + w * 0.45, y - h * 0.08, x + w * 0.2, y - h * 0.4, x + w * 0.18, y - h * 0.9);
  }
  function cloud(g, x, y, s, color, under, r) {
    g.save(); g.beginPath(); g.rect(x - 200 * s, y - 160 * s, 400 * s, 160 * s); g.clip();
    const puffs = [];
    for (let i = 0; i < 9; i++) { const q = i / 8 * 2 - 1; puffs.push([x + q * 78 * s, y - (1 - q * q) * 20 * s, (14 + (1 - q * q) * 21 + r() * 8) * s]); }
    for (const p of puffs) dot(g, p[0], p[1], p[2], under);
    for (const p of puffs) dot(g, p[0] + 3 * s, p[1] - 5 * s, p[2] * 0.93, color);
    g.restore();
  }
  function bird(g, x, y, s, flap, color) {
    g.strokeStyle = color; g.lineWidth = s * 0.17; g.lineCap = 'round'; g.beginPath();
    g.moveTo(x - s, y - flap * s * 0.5); g.quadraticCurveTo(x - s * 0.4, y - s * 0.35 - flap * s * 0.2, x, y);
    g.quadraticCurveTo(x + s * 0.4, y - s * 0.35 - flap * s * 0.2, x + s, y - flap * s * 0.5); g.stroke();
  }

  // a painted footbridge, its boards all different, over its own reflection
  function bridge(g, x, y, s, stream, r) {
    const arch = (q, lift) => [x + (q - 0.5) * 128 * s, y - Math.sin(q * Math.PI) * 17 * s - lift * s];
    cast(g, x, y + 5 * s, 66 * s, 20 * s, 1, '#2c4a30');
    const rail = peel(128, 46, '#c9473c', '#b08a68', 0.45, 31), band = (lift, thick) => {
      g.save(); g.beginPath(); for (let i = 0; i <= 20; i++) g.lineTo(...arch(i / 20, lift + thick)); for (let i = 20; i >= 0; i--) g.lineTo(...arch(i / 20, lift)); g.clip();
      g.drawImage(rail, x - 64 * s, y - 44 * s, 128 * s, 46 * s); g.restore();
    };
    for (let i = 0; i < 22; i++) { const a = arch(i / 22, 0), b = arch((i + 1) / 22, 0); poly(g, mix(['#a5785a', '#8d6349', '#b98d6a'][i % 3], r() < 0.5 ? '#ffffff' : '#2a1820', r() * 0.3), a[0] + 0.5 * s, a[1] - 5 * s, b[0], b[1] - 5 * s, b[0] + 3 * s, b[1] + 4 * s, a[0] + 3.5 * s, a[1] + 4 * s); }
    band(-6, 6); band(15, 3.5);
    for (const q of [0.02, 0.26, 0.5, 0.74, 0.98]) { const p = arch(q, 0); line(g, '#a5372f', 3 * s, p[0], p[1], p[0], p[1] - 19 * s); dot(g, p[0], p[1] - 20.5 * s, 2.4 * s, '#e0a85a'); }
    g.save(); g.beginPath(); for (const p of stream) g.lineTo(...p); g.clip(); reflect(g, x - 70 * s, y + 6 * s, 140 * s, 46 * s, 34 * s, 0.55, 2 * s); g.restore();
  }

  // ---- spring: misty morning, cherry trees by a stream ----
  const BLOSSOM = ['#d9789b', '#f0a0ba', '#fbc6d5', '#fff0f3'];
  const spring = {
    far(g, W, H, u) {
      sky(g, W, H, [0, '#8fc3dc'], [0.35, '#b9dce4'], [0.62, '#f3f0de'], [1, '#fdf3e2']);
      const r = random(17);
      glow(g, W * 0.2, H * 0.42, 330 * u, '#fff6d8ff', '#fff6d800');
      dot(g, W * 0.2, H * 0.42, 40 * u, '#fffbe8');
      for (const [x, y, s] of [[0.68, 0.17, 1.1], [0.88, 0.3, 0.7], [0.38, 0.12, 0.6]]) cloud(g, W * x, H * y, s * u, '#ffffff', '#d5e6ec', r);
      ridge(g, W, H, H * 0.6, H * 0.1, 71, W * 0.17, 0.42, '#b4c3d8', '#dfe3e2', { kind: 'rock', sun: -1, scale: 1.4 * u, alpha: 0.1, push: 9 * u, squash: 0.8 });
      mist(g, W, H * 0.66, H * 0.08, '#fff3eac0', '#fff3ea00');
      ridge(g, W, H, H * 0.68, H * 0.06, 12, W * 0.2, 0.38, '#a9bccb', '#d3dcd4', { kind: 'grass', sun: -1, scale: 1 * u, alpha: 0.09 });
      mist(g, W, H * 0.73, H * 0.06, '#fff5e8c0', '#fff5e800');
      const m = ridge(g, W, H, H * 0.76, H * 0.035, 9, W * 0.22, 0.35, '#a9c0a4', '#cddbb4', { kind: 'grass', sun: -1, scale: 1 * u, alpha: 0.15 });
      for (let x = 0; x < W; x += (16 + r() * 60) * u) { const s = (9 + r() * 12) * u, pink = r() < 0.4; crown(g, x, m(x) - s * 0.5, s, s * 0.8, pink ? ['#dc9db4', '#f0bccb', '#fbdbe2'] : ['#7f9f86', '#9cb894', '#bccfa4'], r, -1, 10, 0.42); }
      mist(g, W, H * 0.8, H * 0.04, '#fff8e680', '#fff8e600');
      scatter(g, W, H, 0.2, 0.42, 0.74, 0.3, 0.8, [1, 0.94, 0.8]);
      fall(g, W, H, 0.2, 0.42, '#3f7ba070');
      grain(g, W, H, 7);
    },
    near(g, W, H, u) {
      const r = random(23);
      const mid = ridge(g, W, H, H * 0.835, H * 0.03, 52, W * 0.26, 0.3, '#a3c47e', '#86b069', { kind: 'grass', sun: -1, scale: 1.1 * u, alpha: 0.3, push: 3 * u, over: [['grass', '#6f9a55', '#b9d58a', 0.5, 1.6 * u, 0.55, 4], ['soil', '#94835a', '#b5a676', 0.2, 1.3 * u, 0.4, 9]] });
      // a stream wandering towards the viewer
      const water = g.createLinearGradient(0, H * 0.82, 0, H);
      water.addColorStop(0, '#f7e3dc'); water.addColorStop(1, '#a9cfd0');
      let stream;
      for (const [grow, color] of [[9, '#739b5a'], [0, water]]) {
        g.fillStyle = color; g.beginPath();
        const edge = [];
        for (let i = 0; i <= 30; i++) { const q = i / 30, x = W * (0.63 - 0.13 * Math.sin(q * 4.2) * (0.4 + q)), w = (4 + q * q * 105 + grow * (0.25 + q)) * u; edge.push([x, mid(W * 0.63) + 2 + q * H * 0.17, w]); }
        stream = edge.map(([x, y, w]) => [x - w, y]).concat(edge.reverse().map(([x, y, w]) => [x + w, y]));
        for (const p of stream) g.lineTo(...p);
        g.fill();
      }
      for (let i = 0; i < 16; i++) { const q = 0.35 + r() * 0.6, x = W * (0.63 - 0.13 * Math.sin(q * 4.2) * (0.4 + q)); oval(g, x + (r() - 0.5) * q * q * 130 * u, mid(W * 0.63) + q * H * 0.17, (5 + r() * 12) * q * u, 0.9 * u, 0, '#ffffffa0'); }
      const home = house(g, W * 0.17, mid(W * 0.17) + 20 * u, 1.3 * u, { seed: 8, away: 1, shade: '#2c4a30', wall: '#efe4cf', under: '#a07c5c', door: '#b8483f', trim: '#6b4a44', roof: ['#5f7686', '#6f8797', '#54697a', '#8398a3', '#6a7a80'], chimney: true, litter: ['#fbc6d5', '#f0a0ba', '#fff0f3', '#7fa05a'] });
      bridge(g, W * 0.527, mid(W * 0.63) + H * 0.076, 1 * u, stream, r);
      const tree = (x, y, h, rx) => {
        cast(g, x, y, rx * 1.1, h * 0.8, x < W * 0.2 ? -1 : 1, '#2c4a30');
        trunk(g, x, y, h, h * 0.085, '#6d4650', '#a57a7c');
        for (const s of [-1, 1]) curve(g, '#6d4650', h * 0.05, x, y - h * 0.6, x + s * h * 0.12, y - h * 0.8, x + s * h * 0.34, y - h * 0.95);
        crown(g, x - rx * 0.5, y - h * 0.98, rx * 0.72, rx * 0.5, BLOSSOM, r, -1, 60, 0.17, 'blossom');
        crown(g, x + rx * 0.52, y - h, rx * 0.7, rx * 0.5, BLOSSOM, r, -1, 60, 0.17, 'blossom');
        crown(g, x, y - h * 1.18, rx * 0.85, rx * 0.58, BLOSSOM, r, -1, 80, 0.16, 'blossom');
        for (let i = 0; i < 60; i++) oval(g, x + (r() - 0.5) * rx * 2.4, y + r() * h * 0.12, 2.4 * u, 1.1 * u, 0, r() < 0.5 ? '#fbc6d5' : '#f0a0ba');
      };
      tree(W * 0.36, mid(W * 0.36) + 8 * u, 62 * u, 46 * u); tree(W * 0.77, mid(W * 0.77) + 10 * u, 78 * u, 58 * u);
      ridge(g, W, H, H * 0.955, H * 0.02, 6, W * 0.3, 0.3, '#8dba68', '#6fa055', { kind: 'grass', sun: -1, scale: 1.6 * u, alpha: 0.32, push: 4 * u, over: [['grass', '#5d8f49', '#b5d583', 0.5, 2 * u, 0.55, 11], ['soil', '#8a7850', '#ad9d6c', 0.2, 1.7 * u, 0.4, 14]] });
      tree(W * 0.915, H * 0.965, 190 * u, 135 * u);
      // meadow flowers, larger towards the viewer
      const petals = ['#ffffff', '#ffd45e', '#f59ab8', '#b59ce8'];
      for (let i = 0; i < 230; i++) {
        const q = r(), y = H * (0.875 + q * 0.12), x = r() * W, s = (1.1 + q * 2.4) * u;
        if (Math.abs(x - W * 0.56) < (60 + q * 150) * u) continue;
        line(g, '#5d8f49', s * 0.4, x, y, x, y + s * 3);
        const c = petals[Math.floor(r() * 4)];
        for (let p = 0; p < 5; p++) dot(g, x + Math.cos(p * 1.257) * s * 0.75, y + Math.sin(p * 1.257) * s * 0.6, s * 0.55, c);
        dot(g, x, y, s * 0.42, c === '#ffd45e' ? '#d98f2a' : '#ffd45e');
      }
      // a branch reaching in from the top left
      const branch = (x, y, a, len, w, depth) => {
        const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
        curve(g, '#5d3b45', w, x, y, (x + x1) / 2, (y + y1) / 2 - len * 0.1, x1, y1);
        if (depth) for (const t of [-0.55, 0.12, 0.5]) branch(x + (x1 - x) * (0.55 + r() * 0.4), y + (y1 - y) * (0.55 + r() * 0.4), a + t + r() * 0.2, len * (0.5 + r() * 0.2), w * 0.55, depth - 1);
        for (let i = 0; i < (depth > 1 ? 3 : 7); i++) {
          const q = 0.25 + r() * 0.85, s = (5 + r() * 5) * u, bx = x + (x1 - x) * q + (r() - 0.5) * 16 * u, by = y + (y1 - y) * q + (r() - 0.5) * 16 * u, tint = r(), turn = r() * TAU;
          for (let p = 0; p < 5; p++) dot(g, bx + Math.cos(turn + p * 1.257) * s * 0.62, by + Math.sin(turn + p * 1.257) * s * 0.62, s * 0.5, tint < 0.4 ? '#fff0f4' : tint < 0.75 ? '#fbc6d5' : '#f3a5be');
          dot(g, bx, by, s * 0.24, '#c94f7c');
        }
      };
      branch(-20 * u, H * 0.05, 0.12, 220 * u, 13 * u, 3);
      branch(-20 * u, H * 0.2, -0.05, 130 * u, 8 * u, 2);
      veil(g, W, H, '#9a9aa848');
      fall(g, W, H, 0.2, 0.42, '#3f587870');
      grain(g, W, H, 7);
      return { u, rooms: home.rooms, shoals: [stream.filter(p => p[1] > mid(W * 0.63) + H * 0.076 + 5 * u)], net: 0.42 };
    },
    life(g, W, H, t, spots, wind, calm) {
      const u = spots ? spots.u : 1;
      [['#f7a13d', 0.2, 0.8], ['#8d7be0', 0.5, 0.86], ['#ffffff', 0.72, 0.76]].forEach(([color, bx, by], i) => {
        const q = calm ? i : t, x = W * bx + Math.sin(q * 0.31 + i * 2) * 130 * u + Math.sin(q * 1.3 + i) * 22 * u, y = H * by + Math.sin(q * 0.47 + i) * 40 * u + Math.sin(q * 2.1) * 8 * u;
        const f = 0.25 + 0.75 * Math.abs(Math.sin(q * 9 + i));
        g.save(); g.translate(x, y); g.rotate(Math.cos(q * 0.31 + i * 2) * 0.5);
        for (const s of [-1, 1]) { oval(g, s * 5 * f * u, -3 * u, 5.5 * f * u, 5 * u, s * 0.5, color); oval(g, s * 4 * f * u, 3 * u, 4 * f * u, 3.6 * u, -s * 0.5, color); }
        line(g, '#4a2838', 1.5 * u, 0, -4 * u, 0, 4 * u);
        g.restore();
      });
    },
  };

  // ---- summer: a wide bay at noon ----
  const summer = {
    far(g, W, H, u) {
      sky(g, W, H, [0, '#4fb0d2'], [0.35, '#8fd3e0'], [0.62, '#d9f0e4'], [0.68, '#f7efcf']);
      const r = random(29), sea = H * 0.665;
      glow(g, W * 0.8, H * 0.16, 360 * u, '#fff8d6f0', '#fff8d600');
      dot(g, W * 0.8, H * 0.16, 42 * u, '#fffdf0');
      for (const [x, y, s] of [[0.14, 0.25, 1.35], [0.36, 0.13, 0.7], [0.61, 0.25, 0.8], [0.95, 0.42, 1.1], [0.05, 0.5, 0.8]]) cloud(g, W * x, H * y, s * u, '#ffffff', '#cfe9ee', r);
      // headland with a lighthouse
      const land = x => { const q = x / (W * 0.33); return q > 1 ? sea + 2 : sea - Math.pow(1 - q, 0.7) * H * 0.085 * (1 + 0.12 * Math.sin(x * 0.03) + 0.06 * Math.sin(x * 0.09)) - (heights('rock')[70 * 256 + Math.floor(x / u) % 256] - 0.5) * 7 * u * Math.min(1, (1 - q) * 5); };
      const f = g.createLinearGradient(0, H * 0.57, 0, sea);
      f.addColorStop(0, '#7fb98a'); f.addColorStop(0.55, '#5f9f86'); f.addColorStop(1, '#c9b48c');
      g.fillStyle = f; g.beginPath(); g.moveTo(0, sea + 2); for (let x = 0; x <= W * 0.34; x += 4) g.lineTo(x, land(x)); g.lineTo(W * 0.34, sea + 2); g.fill(); coat(g, 'rock', 1, 0.6 * u, 0.4, 1);
      for (let i = 0; i < 16; i++) { const x = r() * W * 0.2; crown(g, x, land(x) - 1 * u, 9 * u, 7 * u, ['#3f7d6c', '#5c9a74', '#8cc08a'], r, 1, 9, 0.45); }
      const lx = W * 0.225, ly = land(lx) + 4 * u, k = 1.55 * u;
      // lighthouse: whitewash and red bands, both flaking off the brick
      g.save(); g.beginPath(); g.moveTo(lx - 8 * k, ly); g.lineTo(lx - 5 * k, ly - 58 * k); g.lineTo(lx + 5 * k, ly - 58 * k); g.lineTo(lx + 8 * k, ly); g.closePath(); g.clip();
      g.drawImage(peel(32, 58, '#fdfaf2', '#b98468', 0.42, 41), lx - 8 * k, ly - 58 * k, 16 * k, 58 * k);
      const red = peel(32, 12, '#c8513f', '#b98468', 0.47, 43); for (const q of [0.12, 0.52]) g.drawImage(red, lx - 8 * k, ly - 58 * (q + 0.2) * k, 16 * k, 11.6 * k);
      const round = g.createLinearGradient(lx - 8 * k, 0, lx + 8 * k, 0); round.addColorStop(0, '#24344c78'); round.addColorStop(0.55, '#24344c00'); g.fillStyle = round; g.fillRect(lx - 8 * k, ly - 58 * k, 16 * k, 58 * k); g.restore();
      g.fillStyle = '#35525c'; g.fillRect(lx - 7 * k, ly - 61 * k, 14 * k, 3 * k); g.fillStyle = '#fff0b0'; g.fillRect(lx - 4 * k, ly - 69 * k, 8 * k, 8 * k); line(g, '#35525c', 0.8 * k, lx, ly - 69 * k, lx, ly - 61 * k);
      poly(g, '#c94632', lx - 6 * k, ly - 69 * k, lx, ly - 77 * k, lx + 6 * k, ly - 69 * k);
      glow(g, lx, ly - 65 * k, 40 * k, '#fff4c088', '#fff4c000');
      const w = g.createLinearGradient(0, sea, 0, H * 0.9);
      w.addColorStop(0, '#4b8ba0'); w.addColorStop(0.45, '#74adb2'); w.addColorStop(1, '#b0d3c8');
      g.fillStyle = w; g.fillRect(0, sea, W, H - sea);
      g.save(); g.beginPath(); g.rect(0, sea, W, H); g.clip(); reflect(g, 0, sea, W * 0.36, 150 * u, 92 * u, 0.55, 4 * u); g.restore();
      g.fillStyle = '#ffffff50'; g.fillRect(0, sea, W, 1.5);
      for (let i = 0; i < 190; i++) { const q = Math.pow(r(), 1.3); oval(g, r() * W, sea + 4 + q * H * 0.2, (5 + q * 40) * (0.4 + r()) * u, (0.5 + q * 1.3) * u, 0, r() < 0.65 ? '#ffffff40' : '#1f7f9c30'); }
      scatter(g, W, H, 0.8, 0.16, 0.665, 0.3, 0.6, [1, 0.97, 0.9]);
      fall(g, W, H, 0.8, 0.16, '#3d7088a0');
      grain(g, W, H, 7);
      return { u, sea };
    },
    near(g, W, H, u) {
      const r = random(41), shore = (x, k) => H * (0.868 + k) + Math.sin(x / W * 7) * 9 * u + Math.sin(x / W * 17 + 1) * 4 * u;
      for (const [k, color] of [[-0.03, '#ffffff66'], [-0.022, '#8fd6cf'], [-0.008, '#ffffff'], [0.002, '#c9a670'], [0.026, '#eed29a']]) {
        g.fillStyle = color; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, shore(x, k) + Math.sin(x * 0.05 / u + k * 200) * 1.6 * u); g.lineTo(W, H); g.fill();
      }
      const sand = g.createLinearGradient(0, H * 0.89, 0, H); sand.addColorStop(0, '#f1d8a2'); sand.addColorStop(1, '#f9e6b9');
      g.fillStyle = sand; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, shore(x, 0.036)); g.lineTo(W, H); g.fill();
      splat(g, 'sand', '#d2ab70', '#f0d49c', 0.45, 1.6 * u, 0.7, 6); splat(g, 'soil', '#c9a470', '#fff3d6', 0.3, 0.9 * u, 0.35, 12); coat(g, 'sand', 1, 1.25 * u, 0.26, 0.3);
      // gull tracks pressed into the sand
      for (let i = 0; i < 15; i++) { const x = W * 0.36 + i * 25 * u, y = H * (0.957 - 0.012 * Math.sin(i * 0.5)) + (i % 2) * 6 * u; for (const a of [-0.55, 0, 0.55]) { line(g, '#fff3d0b0', 1.5 * u, x + 1 * u, y + 1 * u, x + (1 + 7 * Math.cos(a)) * u, y + (1 + 4 * Math.sin(a)) * u); line(g, '#8f6a3cb0', 1.3 * u, x, y, x + 7 * Math.cos(a) * u, y + 4 * Math.sin(a) * u); } }
      const home = house(g, W * 0.235, H * 0.958, 1.02 * u, { seed: 12, away: -1, shade: '#6a4a24', wall: '#58a5ad', under: '#c7a883', door: '#e07a4f', trim: '#f4ead6', roof: ['#c9774f', '#d98c60', '#b7633f', '#e0a077', '#a9583a'] });
      for (let i = 0; i < 700; i++) { const y = H * (0.925 + r() * 0.075); dot(g, r() * W, y, 0.5 + r() * 0.8, r() < 0.5 ? '#c89f61' : '#fff6da'); }
      for (let i = 0; i < 9; i++) { const x = r() * W, y = H * (0.93 + r() * 0.03); dot(g, x, y, 3.4 * u, i % 2 ? '#f2a08a' : '#fff'); for (let k = -1; k < 2; k++) line(g, '#b0705c70', 0.8 * u, x, y + 3 * u, x + k * 2 * u, y - 2.6 * u); }
      // parasol and towel
      const x = W * 0.83, y = H * 0.945;
      cast(g, x + 14 * u, y + 5 * u, 92 * u, 56 * u, -1, '#6a4a24');
      poly(g, '#7199a0', x + 8 * u, y - 4 * u, x + 92 * u, y - 4 * u, x + 112 * u, y + 11 * u, x + 16 * u, y + 11 * u);
      for (let i = 0; i < 4; i++) poly(g, '#ffffff', x + (20 + i * 22) * u, y - 4 * u, x + (26 + i * 22) * u, y - 4 * u, x + (33 + i * 25) * u, y + 11 * u, x + (26 + i * 25) * u, y + 11 * u);
      g.save(); g.translate(x, y + 5 * u); g.rotate(0.17);
      line(g, '#f6f1e2', 4 * u, 0, 0, 0, -150 * u);
      g.translate(0, -142 * u);
      const R = 86 * u, cols = ['#c27f6c', '#f3eadb', '#c27f6c', '#f3eadb', '#c27f6c', '#f3eadb'];
      cols.forEach((c, i) => {
        const at = k => Math.sin((k / 6 - 0.5) * Math.PI) * R, a = at(i), b = at(i + 1);
        g.fillStyle = c; g.beginPath(); g.moveTo(0, -52 * u); g.quadraticCurveTo(a * 0.95, -46 * u, a, 0); g.quadraticCurveTo((a + b) / 2, 9 * u, b, 0); g.quadraticCurveTo(b * 0.95, -46 * u, 0, -52 * u); g.fill();
      });
      const sh = g.createLinearGradient(-R, 0, R, 0); sh.addColorStop(0, '#7a1f1040'); sh.addColorStop(0.6, '#7a1f1000');
      g.fillStyle = sh; g.beginPath(); g.moveTo(-R, 0); g.quadraticCurveTo(-R * 0.9, -46 * u, 0, -52 * u); g.quadraticCurveTo(R * 0.9, -46 * u, R, 0); g.fill();
      dot(g, 0, -54 * u, 4 * u, '#f6f1e2');
      g.restore();
      // dune grass
      for (const [cx, n, s] of [[0.04, 60, 1.25], [0.12, 34, 0.9], [0.975, 40, 1.1]]) for (let i = 0; i < n; i++) {
        const gx = W * cx + (r() - 0.5) * 130 * u * s, h = (26 + r() * 52) * u * s, lean = (r() - 0.35) * 44 * u;
        curve(g, ['#7da35a', '#a3bd6c', '#5f8a4c'][i % 3], 1.9 * u, gx, H * 0.985, gx + lean * 0.2, H * 0.985 - h * 0.7, gx + lean, H * 0.985 - h);
      }
      fall(g, W, H, 0.8, 0.16, '#5a605c70');
      grain(g, W, H, 7);
      // the net of light lies in the shallows and tapers off before the parasol
      const shoals = [0, 0.016].map(d => { const a = [], end = W * 0.76, low = x => shore(x, -0.016); for (let x = 0; x <= end; x += 24) { const q = Math.max(0, (x / end - 0.5) * 2), top = H * (0.8 + d) + Math.sin(x / W * 9) * 7 * u; a.push([x, top + (low(x) - top) * q * q * (3 - 2 * q)]); } for (let x = end; x > -24; x -= 24) a.push([x, low(x)]); return a; });
      return { u, rooms: home.rooms, shoals, net: 0.28 };
    },
    life(g, W, H, t, spots, wind, calm) {
      const u = spots ? spots.u : 1, sea = H * 0.672, q = calm ? 3 : t;
      for (let i = 0; i < 44; i++) {
        const a = Math.sin(q * (1.1 + i % 5 * 0.3) + i * 2.4); if (a < 0.2) continue;
        const k = (i * 0.618) % 1, d = (i * 0.7549) % 1;
        g.globalAlpha = a * 0.8; oval(g, W * 0.8 + (k - 0.5) * (90 + d * 420) * u, sea + d * H * 0.15, (4 + d * 12) * a * u, (0.7 + d) * u, 0, '#ffffff');
      }
      g.globalAlpha = 1;
      for (const [bx, s, c, v] of [[0.45, 0.8, '#ffffff', 4], [0.62, 0.5, '#ffd9a0', -2.6]]) {
        const x = ((W * bx + q * v) % (W * 0.6) + W * 0.6) % (W * 0.6) + W * 0.36, y = sea + 8 * s * u + Math.sin(q * 1.2 + bx * 9) * 1.3 * u;
        g.save(); g.translate(x, y); g.scale(s * u, s * u); g.rotate(Math.sin(q * 0.9 + bx) * 0.05);
        poly(g, c, 1, -44, 1, -5, 24, -5); poly(g, '#e7eef0', -2, -36, -2, -5, -15, -5); poly(g, '#a4452f', -20, -2, 26, -2, 18, 6, -13, 6);
        g.restore();
      }
      for (let i = 0; i < 4; i++) {
        const x = (W * 0.2 * i + q * (16 + i * 3)) % (W + 80) - 40, y = H * (0.36 + 0.05 * Math.sin(i * 4)) + Math.sin(q * 0.6 + i) * 14 * u;
        bird(g, x, y, (8 + i * 1.3) * u, Math.sin(q * 5 + i * 2) * Math.max(0, Math.sin(q * 0.7 + i)), '#ffffff');
      }
    },
  };

  // ---- monsoon: rice terraces under heavy cloud ----
  function palm(g, x, y, h, lean, dark, lit, r) {
    const tx = x + lean, ty = y - h;
    curve(g, dark, h * 0.045, x, y, x + lean * 0.15, y - h * 0.6, tx, ty);
    for (let i = 0; i < 10; i++) {
      // the wind pushes the fronds to the right
      const a = -Math.PI * (0.02 + i / 9 * 0.98), len = h * (0.36 + r() * 0.1), ex = tx + Math.cos(a) * len * 0.85 + len * 0.42, ey = ty + Math.sin(a) * len * 0.45 + len * 0.32, cx = tx + Math.cos(a) * len * 0.5 + len * 0.12, cy = ty + Math.sin(a) * len * 0.8 - len * 0.1;
      curve(g, i % 3 ? dark : lit, h * 0.014, tx, ty, cx, cy, ex, ey);
      for (let k = 2; k < 13; k++) {
        const q = k / 13, bx = (1 - q) * (1 - q) * tx + 2 * q * (1 - q) * cx + q * q * ex, by = (1 - q) * (1 - q) * ty + 2 * q * (1 - q) * cy + q * q * ey;
        line(g, i % 3 ? dark : lit, h * 0.012, bx, by, bx + len * 0.07, by + len * 0.2 * (1.1 - q * 0.7));
      }
    }
    for (let i = 0; i < 3; i++) dot(g, tx + (i - 1) * h * 0.03, ty + h * 0.03, h * 0.022, '#3d3a26');
  }
  const monsoon = {
    far(g, W, H, u) {
      sky(g, W, H, [0, '#2f4b55'], [0.3, '#4d6f78'], [0.55, '#7f9f9f'], [0.72, '#b3c6bb']);
      const r = random(37);
      for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * r() * H * 0.26, s = (70 + r() * 150) * u; g.save(); g.translate(x, y); g.scale(1, 0.3); glow(g, 0, 0, s * 1.5, r() < 0.55 ? '#26404a70' : '#7f9da04c', r() < 2 && i % 2 ? '#26404a00' : '#4d6f7800'); g.restore(); }
      // a break in the clouds, with the light falling towards the box
      g.save(); g.translate(W * 0.3, H * 0.05); g.scale(1, 0.42); glow(g, 0, 0, 330 * u, '#eef6e8e0', '#eef6e800'); g.restore();
      for (const [a, b, c, color] of [[0.25, 0.3, 0.2, '#eef6e808'], [0.29, 0.44, 0.13, '#eef6e807'], [0.33, 0.56, 0.08, '#eef6e804']]) {
        const f = g.createLinearGradient(0, 0, 0, H * 0.62);
        f.addColorStop(0, color.slice(0, 7) + '00'); f.addColorStop(0.18, color); f.addColorStop(1, color.slice(0, 7) + '00');
        // thin slices of growing width give each shaft a soft edge
        for (let i = 0; i < 8; i++) { const q = i / 16; poly(g, f, W * (a + 0.045 * q), 0, W * (a + 0.045 * (1 - q)), 0, W * (b + c * (1 - q)), H * 0.62, W * (b + c * q), H * 0.62); }
      }
      ridge(g, W, H, H * 0.57, H * 0.13, 63, W * 0.15, 0.45, '#6d9095', '#a8bfb7', { kind: 'rock', sun: -1, scale: 1.1 * u, alpha: 0.22, push: 10 * u, squash: 0.9 });
      mist(g, W, H * 0.6, H * 0.08, '#c6d5cb90', '#c6d5cb00');
      ridge(g, W, H, H * 0.67, H * 0.085, 18, W * 0.18, 0.42, '#557f80', '#94b1a5', { kind: 'rock', sun: -1, scale: 0.9 * u, alpha: 0.26, push: 8 * u, squash: 0.8 });
      mist(g, W, H * 0.7, H * 0.06, '#c9d8cba0', '#c9d8cb00');
      const m = ridge(g, W, H, H * 0.75, H * 0.045, 27, W * 0.2, 0.4, '#42706a', '#6f9a80', { kind: 'grass', sun: -1, scale: 1 * u, alpha: 0.35 });
      for (let x = 0; x < W; x += (7 + r() * 26) * u) { const s = (7 + r() * 11) * u; crown(g, x, m(x) - s * 0.3, s, s * 0.8, ['#2f5c58', '#427367', '#5c8f76'], r, 1, 7, 0.45); }
      for (let i = 0; i < 8; i++) { const x = r() * W; palm(g, x, m(x) + 4, (40 + r() * 26) * u, (6 + r() * 8) * u, '#2f5c58', '#4c8070', r); }
      mist(g, W, H * 0.79, H * 0.045, '#cddccd90', '#cddccd00');
      scatter(g, W, H, 0.3, 0.04, 0.72, 0.09, 1.3, [0.8, 0.9, 0.86]);
      fall(g, W, H, 0.3, 0.04, '#1d343c70');
      grain(g, W, H, 8);
    },
    near(g, W, H, u) {
      const r = random(53);
      // terraces: a strip of standing water, a bright lip and a planted bank for each step
      let hut = 0;
      for (let k = 0; k < 6; k++) {
        const q = k / 5, y0 = H * (0.79 + 0.19 * Math.pow(q, 1.15)), amp = (6 + q * 10) * u, at = x => y0 + Math.sin(x / W * (4.2 - q) + k * 1.9) * amp + Math.sin(x / W * 11 + k) * amp * 0.25, bank = (8 + q * 17) * u;
        if (k === 1) hut = at(W * 0.17);
        const water = g.createLinearGradient(0, y0 - amp, 0, y0 + H * 0.05);
        water.addColorStop(0, '#c2d6cc'); water.addColorStop(1, '#6f9a9a');
        g.fillStyle = ['#3f7355', '#457b57', '#4d8558'][k % 3]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, at(x) - 2 * u); g.lineTo(W, H); g.fill();
        splat(g, 'soil', '#4a3c2a', '#7a6242', 0.36, (0.6 + q) * u, 0.5, 20 + k); coat(g, 'grass', -1, (0.6 + q * 0.6) * u, 0.4);
        g.fillStyle = water; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, at(x) + bank); g.lineTo(W, H); g.fill();
        for (let x = -4; x < W; x += (3.4 + q * 3) * u) { const h = (5 + q * 11) * u * (0.7 + r() * 0.6), y = at(x) + bank * r() * 0.6; line(g, ['#7db06a', '#5c9a5e', '#9cc67c'][Math.floor(r() * 3)], (0.9 + q * 0.7) * u, x, y + h * 0.4, x + h * 0.35, y - h * 0.6); }
        // seedlings standing in the water
        for (let row = 1; row < 3; row++) for (let x = r() * 20; x < W; x += (17 + q * 20) * u) { const y = at(x) + bank + row * (5 + q * 9) * u, h = (4 + q * 7) * u; for (const s of [-0.3, 0.15, 0.6]) line(g, '#5f9a62', (0.8 + q * 0.5) * u, x, y, x + s * h, y - h); }
      }
      // a stilt hut under thatch, standing over its reflection in the paddy
      const hx = W * 0.17, hy = hut + 16 * u;
      const home = house(g, hx, hy, 1.3 * u, { seed: 17, away: 1, shade: '#0f2622', wall: '#4f8583', under: '#6b5540', door: '#b5683a', trim: '#3a3026', roof: ['#6f5b3c', '#8a7450', '#54452e', '#7d6a44'], night: true, thatch: true, stilts: true });
      reflect(g, hx - 80 * u, hy + 5 * u, 160 * u, 118 * u, 60 * u, 0.42, 3 * u);
      palm(g, W * 0.055, H * 0.97, 330 * u, 58 * u, '#17363a', '#2c5a55', r);
      palm(g, W * 0.245, hut + 16 * u, 150 * u, 30 * u, '#24494a', '#3d6d64', r);
      palm(g, W * 0.9, H * 0.95, 270 * u, 46 * u, '#17363a', '#2c5a55', r);
      palm(g, W * 0.965, H * 0.99, 350 * u, 62 * u, '#122d31', '#26524f', r);
      // broad leaves in the corner
      for (const [bx, side] of [[0, 1], [1, -1]]) for (let i = 0; i < 7; i++) {
        const a = -0.25 - i * 0.2, len = (110 + r() * 50) * u, x = W * bx, y = H * 1.0, ex = x + side * Math.cos(a) * len, ey = y + Math.sin(a) * len;
        g.fillStyle = i % 2 ? '#1c4a42' : '#245a4c'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + side * Math.cos(a - 0.4) * len * 0.6, y + Math.sin(a - 0.4) * len * 0.75, ex, ey); g.quadraticCurveTo(x + side * Math.cos(a + 0.35) * len * 0.6, y + Math.sin(a + 0.35) * len * 0.6, x, y); g.fill();
        line(g, '#4d8a6c', 1.4 * u, x, y, ex, ey);
        // wet leaves catch the sky
        curve(g, '#cfeee055', 3 * u, x + (ex - x) * 0.35, y + (ey - y) * 0.35 - 7 * u, x + (ex - x) * 0.6, y + (ey - y) * 0.62 - 9 * u, x + (ex - x) * 0.85, y + (ey - y) * 0.86 - 2 * u);
      }
      fall(g, W, H, 0.3, 0.04, '#16292f60');
      grain(g, W, H, 7);
      return { rooms: home.rooms, u };
    },
    life(g, W, H, t, spots, wind, calm) {
      const u = spots ? spots.u : 1;
      // rain drops opening on the paddies
      if (calm) return;
      g.strokeStyle = '#eef8f2'; g.lineWidth = 0.9;
      for (let i = 0; i < 26; i++) {
        const q = (t * 0.9 + i * 0.37) % 1, n = Math.floor(t * 0.9 + i * 0.37), a = (Math.sin(n * 12.9 + i * 78.2) * 43758.5) % 1, b = (Math.sin(n * 39.3 + i * 11.1) * 24634.6) % 1, k = Math.abs(b);
        g.globalAlpha = (1 - q) * 0.5; g.beginPath(); g.ellipse(Math.abs(a) * W, H * (0.84 + k * 0.14), (4 + k * 14) * q * u, (1 + k * 3) * q * u, 0, 0, TAU); g.stroke();
      }
      g.globalAlpha = 1;
    },
  };

  // ---- autumn: low sun over a wooded lake ----
  const FIRE = [['#8c2f1c', '#c2472a', '#e8753a', '#f9b264'], ['#9c5a1c', '#d08a2c', '#efb545', '#fbdc86'], ['#6f2a1c', '#a63a26', '#d0552f', '#f08a4c'], ['#7a4a1e', '#b06a26', '#d99238', '#f2bf66']];
  const autumn = {
    far(g, W, H, u) {
      sky(g, W, H, [0, '#eeb27a'], [0.3, '#f7cd92'], [0.55, '#fce3b0'], [0.72, '#fdeac4']);
      const r = random(43);
      glow(g, W * 0.8, H * 0.36, 420 * u, '#fff6d0ff', '#fff6d000');
      dot(g, W * 0.8, H * 0.36, 46 * u, '#fffae6');
      for (let i = 0; i < 9; i++) { const y = H * (0.1 + r() * 0.3); oval(g, r() * W, y, (120 + r() * 190) * u, (3 + r() * 6) * u, -0.02, '#fff0cc70'); }
      ridge(g, W, H, H * 0.6, H * 0.1, 77, W * 0.16, 0.42, '#dba382', '#f2cfa2', { kind: 'rock', sun: 1, scale: 1.1 * u, alpha: 0.2, push: 10 * u, squash: 0.8 });
      mist(g, W, H * 0.64, H * 0.06, '#fdeac4b0', '#fdeac400');
      const back = ridge(g, W, H, H * 0.685, H * 0.055, 33, W * 0.19, 0.4, '#cf8558', '#e8b27c');
      for (let x = 0; x < W; x += (4 + r() * 9) * u) { const s = (6 + r() * 7) * u; oval(g, x, back(x) - s * 0.3, s * 0.75, s, 0, ['#c9784c', '#d68f58', '#bd6b48'][Math.floor(r() * 3)]); }
      mist(g, W, H * 0.72, H * 0.05, '#fde7bcb0', '#fde7bc00');
      const m = ridge(g, W, H, H * 0.765, H * 0.03, 19, W * 0.24, 0.35, '#a85a34', '#b86f3c');
      for (let pass = 0; pass < 2; pass++) for (let x = -10; x < W + 20; x += (10 + r() * 13) * u) { const s = (13 + r() * 13) * u, y = m(x) - s * 0.5 + pass * 14 * u; crown(g, x, y, s * 0.85, s, FIRE[Math.floor(r() * 4)], r, x < W * 0.7 ? 1 : -1, 9, 0.42); }
      // the lake holds the sky and the far shore
      const y0 = H * 0.8, lake = g.createLinearGradient(0, y0, 0, H * 0.95);
      const mirror = () => { g.save(); g.beginPath(); g.rect(0, y0, W, H); g.clip(); reflect(g, 0, y0, W, H * 0.16, H * 0.12, 0.8, 3 * u); g.restore(); };
      lake.addColorStop(0, '#d98e56'); lake.addColorStop(0.3, '#f0bd80'); lake.addColorStop(1, '#fbe0ae');
      g.fillStyle = lake; g.fillRect(0, y0, W, H - y0); mirror();
      for (let i = 0; i < 260; i++) { const q = r(), x = r() * W; oval(g, x, y0 + q * H * 0.13, (8 + q * 34) * (0.4 + r()) * u, (0.6 + q) * u, 0, r() < 0.5 ? '#fff1ca55' : '#b8582c30'); }
      for (let i = 0; i < 60; i++) { const q = r(); oval(g, W * 0.8 + (r() - 0.5) * (50 + q * 60) * u, y0 + q * H * 0.13, (8 + q * 20) * u, (0.8 + q) * u, 0, '#fffbe690'); }
      scatter(g, W, H, 0.8, 0.36, 0.72, 0.26, 1.2, [1, 0.78, 0.5]);
      veil(g, W, H, '#b0846a5c', 0.68);
      fall(g, W, H, 0.8, 0.36, '#7a5a5c90');
      grain(g, W, H, 7);
    },
    near(g, W, H, u) {
      const r = random(61), bank = ridge(g, W, H, H * 0.905, H * 0.022, 88, W * 0.28, 0.3, '#b98a3e', '#8f5f2c', { kind: 'grass', sun: 1, scale: 1.2 * u, alpha: 0.5, push: 6 * u, over: [['soil', '#6b4524', '#a87a44', 0.45, 1.4 * u, 0.7, 8], ['soil', '#b8482a', '#e8953a', 0.34, 1 * u, 0.7, 15]] });
      // reeds at the water
      for (let i = 0; i < 170; i++) { const x = r() < 0.5 ? r() * W * 0.34 : W * (0.62 + r() * 0.38), y = bank(x) + 4 * u, h = (14 + r() * 26) * u; curve(g, ['#a6752f', '#7f5a28', '#cf9f4c'][i % 3], 1.5 * u, x, y, x + 1, y - h * 0.6, x + (2 + r() * 8) * u, y - h); if (i % 6 === 0) line(g, '#5a2f16', 3.4 * u, x + 4 * u, y - h, x + 3 * u, y - h + 8 * u); }
      const home = house(g, W * 0.645, bank(W * 0.645) + 15 * u, 1.25 * u, { seed: 23, away: -1, shade: '#3a1c14', wall: '#a8432f', under: '#a98a6a', door: '#3f6660', trim: '#f0dcb8', roof: ['#6b4a42', '#7d574a', '#5a3d3a', '#94695a', '#75604c'], night: true, chimney: true, litter: ['#dc5a2c', '#eeb23c', '#c43324', '#a9642c'] });
      const tree = (x, y, h, rx, c) => {
        cast(g, x, y, rx * 1.1, h * 0.8, x < W * 0.8 ? -1 : 1, '#3a1c14');
        trunk(g, x, y, h, h * 0.075, '#4a2a1c', '#a3673c');
        for (const [s, q] of [[-1, 0.62], [1, 0.7], [-1, 0.85], [1, 0.92]]) curve(g, '#4a2a1c', h * 0.035, x, y - h * q, x + s * h * 0.13, y - h * (q + 0.14), x + s * h * 0.34, y - h * (q + 0.24));
        for (const [dx, dy, s] of [[-0.6, 0.98, 0.62], [0.6, 1.02, 0.62], [-0.28, 1.28, 0.68], [0.36, 1.32, 0.6], [0, 1.1, 0.75]]) crown(g, x + dx * rx, y - h * dy, rx * s, rx * s * 0.8, c, r, x < W * 0.7 ? 1 : -1, 60, 0.15, 'maple');
        for (let i = 0; i < 90; i++) oval(g, x + (r() - 0.5) * rx * 2.6, y + (r() - 0.2) * h * 0.09, 3 * u, 1.4 * u, r(), c[1 + Math.floor(r() * 3)]);
      };
      tree(W * 0.27, bank(W * 0.27) + 10 * u, 84 * u, 48 * u, FIRE[1]);
      tree(W * 0.86, bank(W * 0.86) + 8 * u, 96 * u, 54 * u, FIRE[2]);
      // jetty and rowing boat
      const jx = W * 0.44, jy = bank(jx) - 1 * u;
      for (let i = 0; i < 4; i++) line(g, '#4f2f1c', 3.5 * u, jx + i * 34 * u, jy - (3 + i * 5) * u, jx + i * 34 * u, jy + (10 - i * 6) * u);
      poly(g, '#4f2f1c', jx - 14 * u, jy, jx + 106 * u, jy - 21 * u, jx + 116 * u, jy - 17 * u, jx + 8 * u, jy + 8 * u);
      // no two boards alike, with wet leaves stuck to them
      const plank = q => [jx + (-14 + 120 * q) * u, jy - 21 * q * u, jx + (8 + 108 * q) * u, jy + (8 - 25 * q) * u];
      for (let i = 0; i < 17; i++) { const a = plank(i / 17), b = plank((i + 0.88) / 17); poly(g, mix(['#80502d', '#96643c', '#6f4427', '#a67a50'][Math.floor(r() * 4)], r() < 0.5 ? '#ffffff' : '#1a0c10', r() * 0.25), a[0], a[1], b[0], b[1], b[2], b[3], a[2], a[3]); }
      for (let i = 0; i < 13; i++) { const p = plank(r()), k = r(); oval(g, p[0] + (p[2] - p[0]) * k, p[1] + (p[3] - p[1]) * k, 3 * u, 1.3 * u, r() * 3, ['#dc5a2c', '#eeb23c', '#c43324'][i % 3]); }
      // a lantern at the end of the jetty
      const ly = jy - 19 * u, lx = jx + 104 * u; line(g, '#3a2018', 2.6 * u, lx, ly, lx, ly - 34 * u); line(g, '#3a2018', 2 * u, lx, ly - 33 * u, lx + 9 * u, ly - 33 * u);
      g.fillStyle = '#3a2018'; g.fillRect(lx + 4.5 * u, ly - 32 * u, 9 * u, 12 * u); g.fillStyle = '#ffdf90'; g.fillRect(lx + 6 * u, ly - 30 * u, 6 * u, 8 * u);
      g.save(); g.translate(jx + 176 * u, jy - 27 * u); g.scale(u, u);
      oval(g, 0, 7, 44, 4, 0, '#8a451f50');
      g.fillStyle = '#9c3324'; g.beginPath(); g.moveTo(-42, -9); g.quadraticCurveTo(0, 1, 42, -10); g.quadraticCurveTo(32, 9, 16, 9); g.lineTo(-20, 9); g.quadraticCurveTo(-34, 8, -42, -9); g.fill();
      g.save(); g.clip(); g.drawImage(peel(84, 20, '#b23a28', '#b58d64', 0.48, 51), -42, -10, 84, 20); g.fillStyle = '#2a101866'; g.fillRect(-42, 4, 84, 6); g.restore();
      curve(g, '#f3ddb4', 2.4, -42, -9, 0, 1, 42, -10); line(g, '#c98f55', 2, -10, -16, 26, 4);
      g.restore();
      // boat and jetty in the water, behind whatever is already there
      g.save(); g.globalCompositeOperation = 'destination-over'; reflect(g, jx + 60 * u, jy - 17 * u, 170 * u, 44 * u, 26 * u, 0.6, 2 * u); g.restore();
      ridge(g, W, H, H * 0.965, H * 0.014, 91, W * 0.3, 0.3, '#c07a35', '#8f4f24', { kind: 'soil', sun: 1, scale: 1.4 * u, alpha: 0.5, push: 5 * u });
      tree(W * 0.075, H * 0.975, 235 * u, 142 * u, FIRE[0]);
      for (let i = 0; i < 260; i++) { const c = FIRE[i % 4]; oval(g, r() * W, H * (0.955 + r() * 0.045), (2.5 + r() * 3) * u, (1.2 + r() * 1.4) * u, r() * 3, c[1 + i % 3]); }
      veil(g, W, H, '#8a685650');
      fall(g, W, H, 0.8, 0.36, '#3f2a3078');
      grain(g, W, H, 7);
      // on a narrow screen the house stands in front of the lantern
      return { u, rooms: home.rooms, smoke: home.chimney, lamp: lx + 40 * u < W * 0.645 - 75 * u && [lx + 9 * u, ly - 26 * u, 46 * u] };
    },
    life(g, W, H, t, spots, wind, calm) {
      const u = spots ? spots.u : 1, q = calm ? 30 : t, x = (q * 26) % (W + 500) - 120, y = H * 0.2 + Math.sin(q * 0.2) * 16;
      for (let i = 0; i < 9; i++) { const row = Math.ceil(i / 2), s = i % 2 ? -1 : 1; bird(g, x - row * 23 * u, y + s * row * 11 * u + Math.sin(q + i) * 2, 8 * u, Math.sin(q * 6.5 + i * 0.8), '#7a4128'); }
    },
  };

  window.Scenery = { winter, spring, summer, monsoon, autumn };
})();
