// Season settings, materials and figures.
(function () {
  const { TAU, random, image, dot, oval, poly, line, curve, glow } = Art;
  const rnd = random(7);

  // ---- falling pieces: drawn around 0,0 pointing right, roughly -1..1 ----
  const SHAPES = {
    flake(g, c) { dot(g, 0, 0, 0.8, c[0]); },
    grain(g, c) { g.fillStyle = c[0]; g.rotate(0.6); g.fillRect(-0.55, -0.55, 1.1, 1.1); },
    petal(g, c) {
      g.fillStyle = c[0]; g.beginPath(); g.moveTo(-1, 0);
      g.bezierCurveTo(-0.4, -0.9, 0.9, -0.85, 0.85, -0.18); g.lineTo(0.62, 0); g.lineTo(0.85, 0.18);
      g.bezierCurveTo(0.9, 0.85, -0.4, 0.9, -1, 0); g.fill();
      g.fillStyle = c[1]; g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(-0.2, -0.35, 0.3, 0); g.quadraticCurveTo(-0.2, 0.35, -1, 0); g.fill();
    },
    oval(g, c) {
      for (const s of [-1, 1]) { g.fillStyle = c[s < 0 ? 0 : 1]; g.beginPath(); g.moveTo(-0.85, 0); g.quadraticCurveTo(-0.1, s * 0.85, 1, 0); g.fill(); }
      line(g, c[2], 0.09, -1.05, 0, 0.7, 0);
    },
    maple(g, c) {
      for (const s of [-1, 1]) {
        g.fillStyle = c[s < 0 ? 0 : 1]; g.beginPath(); g.moveTo(-0.62, 0);
        for (const [x, y] of [[-0.42, 0.18], [-0.55, 0.72], [0.02, 0.45], [0.45, 0.95], [0.55, 0.32], [1, 0]]) g.lineTo(x, y * s);
        g.closePath(); g.fill();
      }
      line(g, c[2], 0.08, -1.1, 0, 0.75, 0);
      for (const s of [-1, 1]) line(g, c[2], 0.06, -0.4, 0, 0.32, s * 0.62);
    },
    oak(g, c) {
      for (const s of [-1, 1]) {
        g.fillStyle = c[s < 0 ? 0 : 1]; g.beginPath(); g.moveTo(-0.9, 0);
        g.quadraticCurveTo(-0.75, s * 0.42, -0.4, s * 0.28); g.quadraticCurveTo(-0.3, s * 0.7, 0.05, s * 0.4);
        g.quadraticCurveTo(0.3, s * 0.72, 0.5, s * 0.34); g.quadraticCurveTo(0.95, s * 0.3, 0.95, 0); g.fill();
      }
      line(g, c[2], 0.08, -1.1, 0, 0.7, 0);
    },
  };
  // every colour and shape at 8 angles, so piles can be stamped without rotating
  function pieces(kinds, colors, size) {
    const out = [];
    for (let a = 0; a < 8; a++) colors.forEach((c, i) => out.push(image(size * 2.4, size * 2.4, g => {
      g.translate(size * 1.2, size * 1.2); g.rotate((a + i * 0.37) / 8 * TAU); g.scale(size, size);
      SHAPES[kinds[i % kinds.length]](g, c);
    })));
    return out;
  }

  // ---- clumps: a texture that rolls, under a light that stays put ----
  function snowball() {
    return image(108, 108, g => {
      g.translate(54, 54);
      g.fillStyle = '#eef3fd'; g.beginPath();
      for (let a = 0; a < TAU; a += 0.1) { const r = 46.5 + Math.sin(a * 3 + 1) * 1.1 + Math.sin(a * 7) * 0.8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.fill();
      for (let i = 0; i < 46; i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * 40, s = 2 + rnd() * 6;
        oval(g, Math.cos(a) * r, Math.sin(a) * r, s, s * 0.6, a, rnd() < 0.5 ? '#dbe5f799' : '#ffffffcc');
      }
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.drawImage(Surface.relief('snow', 1), 0, 0, 150, 150); g.restore();
      for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 42; dot(g, Math.cos(a) * r, Math.sin(a) * r, 0.5 + rnd() * 0.5, '#ffffff'); }
    });
  }
  function bundle(under, sprites, count) {
    return image(108, 108, g => {
      dot(g, 54, 54, 42, under);
      for (let i = 0; i < count; i++) {
        // outside first, so the edge is ragged and the middle covers it
        const r = 44 * Math.sqrt(1 - i / count), a = i * 2.399, s = sprites[Math.floor(rnd() * sprites.length)], w = s.width / 2 * 1.15;
        g.drawImage(s, 54 + Math.cos(a) * r - w / 2, 54 + Math.sin(a) * r - w / 2, w, w);
      }
    });
  }
  // light from the right; the page turns it towards the sun or the moon.
  // rough: how far the highlight spreads. soak: how far light creeps round into the shade, as it does in snow and petals
  function light(dark, bright, rough, soak) {
    const hex = c => [1, 3, 5, 7].map(i => parseInt(c.slice(i, i + 2), 16)), [d, b] = [hex(dark), hex(bright)], c = document.createElement('canvas'), n = c.width = c.height = 216, g = c.getContext('2d'), out = g.createImageData(n, n);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const u = (x + 0.5 - n / 2) / 95, v = (y + 0.5 - n / 2) / 95, q = u * u + v * v;
      if (q > 1) continue;
      const z = Math.sqrt(1 - q), [, shine] = Surface.lit(u, v, z, [0.8, 0, 0.6], rough, 0.05), day = Math.max(0, (u * 0.8 + z * 0.6 + soak) / (1 + soak)), rim = (1 - z) ** 4 * Math.max(0, u);
      const shade = Math.max(0, 1 - day * 1.45 - 0.12), gain = Math.min(1, shine * 0.9 + rim * 1.1 + Math.max(0, day - 0.72) * 1.1), dim = shade > gain, edge = Math.min(1, (1 - Math.sqrt(q)) * 95);
      out.data.set(dim ? [d[0], d[1], d[2], d[3] * shade * edge] : [b[0], b[1], b[2], Math.min(255, b[3] * 1.5) * (gain - shade) * edge], i);
    }
    g.putImageData(out, 0, 0);
    return c;
  }

  // a turned-out bucket of sand; the plain one carries another floor
  function tower(open) {
    return image(96, 96, g => {
      const f = g.createLinearGradient(8, 0, 88, 0);
      f.addColorStop(0, '#8f6038'); f.addColorStop(0.3, '#b98548'); f.addColorStop(0.62, '#ecc988'); f.addColorStop(0.9, '#fff0c4'); f.addColorStop(1, '#fff8dc');
      g.fillStyle = f; g.beginPath(); g.moveTo(5, 95); g.lineTo(13, 22);
      if (open) for (const x of [11, 30.8, 50.6, 70.4]) { g.lineTo(x, 22); g.lineTo(x, 8); g.lineTo(x + 14.6, 8); g.lineTo(x + 14.6, 18); g.lineTo(x + 19.8, 18); }
      else { g.lineTo(11, 22); g.lineTo(11, 3); g.lineTo(85, 3); }
      g.lineTo(85, 22); g.lineTo(83, 22); g.lineTo(91, 95); g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.26; g.drawImage(Surface.relief('soil', 1), 0, 0, 110, 110); g.globalAlpha = 1;
      g.fillStyle = '#9a6c3055'; g.fillRect(0, 22, 96, 3); g.fillRect(0, 88, 96, 8);
      for (let i = 0; i < 420; i++) dot(g, rnd() * 96, rnd() * 96, 0.4 + rnd() * 0.6, rnd() < 0.5 ? '#8c622c55' : '#fff2cc88');
    });
  }
  function bucket() {
    return image(96, 96, g => {
      g.strokeStyle = '#f2f2ea'; g.lineWidth = 3.5; g.beginPath(); g.arc(48, 32, 33, Math.PI, 0); g.stroke();
      oval(g, 48, 26, 34, 15, 0, '#e6c07e'); oval(g, 54, 22, 22, 9, 0, '#f9e3ae');
      const f = g.createLinearGradient(10, 0, 86, 0);
      f.addColorStop(0, '#b52f22'); f.addColorStop(0.65, '#ef6048'); f.addColorStop(1, '#d9442f');
      poly(g, f, 10, 32, 86, 32, 76, 94, 20, 94);
      g.fillStyle = '#c23726'; g.fillRect(7, 29, 82, 8);
      g.fillStyle = '#fff4e6'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; g.lineTo(48 + Math.cos(a) * r, 65 + Math.sin(a) * r); }
      g.fill();
    });
  }

  // ---- faces ----
  // f.t(n) is the pop-in scale of part n; f.gx, f.gy is where it looks, -1..1
  function eyes(g, r, f, color, size, gap) {
    const k = f.t(0), y = -0.14 * r;
    for (const s of [-1, 1]) {
      const x = s * gap * r;
      if (f.happy) curve(g, color, r * 0.075 * k, x - r * 0.12, y + r * 0.04, x, y - r * 0.16, x + r * 0.12, y + r * 0.04);
      else if (f.blink) line(g, color, r * 0.06 * k, x - r * 0.1, y, x + r * 0.1, y);
      else {
        const ex = x + f.gx * r * 0.06, ey = y + f.gy * r * 0.05;
        oval(g, ex, ey, r * size * k, r * size * 1.15 * k, 0, color);
        dot(g, ex + r * size * 0.35, ey - r * size * 0.4, r * size * 0.32 * k, '#ffffff');
      }
    }
  }
  function cheeks(g, r, f, color) {
    for (const s of [-1, 1]) oval(g, s * r * 0.56, r * 0.14, r * 0.15 * f.t(1), r * 0.09 * f.t(1), 0, color);
  }

  const winter = {
    name: 'Winter', title: 'Snowed in', hint: 'Roll the snow, stack it, smash it. Or write something and press Enter',
    feel: { grip: 0.984, inherit: 0.5, chunks: 7, burst: 430 },
    css: { bg: '#24385f', ink: '#f4f7ff', 'on-ink': '#1c2c4d', panel: '#1a2a4ce6', soft: '#bccae8', line: '#ffffff2e', accent: '#ff9a6b' },
    letter: '#e2532f', shadow: '#1a2a5568',
    pile: ['#ffffff', '#dce6fa', '#a9bce4'], edge: '#ffffff', shade: '#8ea6d833', relief: 'snow', speck: ['#ffffff', '#b5c6ea'],
    slope: 2.6, fall: 230, sway: 16, depth: 27, fallSize: 3, soft: '#ffffff',
    kinds: ['flake'], colors: [['#ffffff'], ['#f1f5ff'], ['#e2ebff'], ['#ffffff']],
    body: snowball, lit: () => light('#34509cff', '#fffbeaa0', 0.6, 0.35), sun: [0.84, 0.17],
    base(g, r, f) {
      for (const s of [-1, 1]) {
        const k = f.t(2), w = Math.sin(f.time * 1.6 + s) * 0.05 + (f.happy ? 0.35 : 0), x = s * r * (0.85 + 0.8 * k), y = -r * (0.45 + w) * k;
        line(g, '#6b4a34', r * 0.085 * k, s * r * 0.82, -r * 0.12, x, y);
        line(g, '#6b4a34', r * 0.06 * k, x - s * r * 0.24, y + r * 0.12, x - s * r * 0.08, y - r * 0.2);
        line(g, '#6b4a34', r * 0.06 * k, x - s * r * 0.16, y + r * 0.08, x + s * r * 0.12, y + r * 0.1);
      }
      for (let i = 0; i < 3; i++) { const y = -r * 0.32 + i * r * 0.33; dot(g, r * 0.04, y, r * 0.085 * f.t(3), '#2a3147'); dot(g, r * 0.065, y - r * 0.03, r * 0.025 * f.t(3), '#9fb0d8'); }
    },
    head(g, r, f) {
      cheeks(g, r, f, '#ff9c9c66');
      eyes(g, r, f, '#232a3f', 0.095, 0.3);
      for (let i = -2; i <= 2; i++) dot(g, i * r * 0.13, r * (0.42 - i * i * 0.03), r * 0.038 * f.t(1), '#2a3147');
      const k = f.t(1), nx = r * (0.62 + f.gx * 0.2) * k;
      poly(g, '#f58a34', -r * 0.05, 0, nx, r * 0.14, -r * 0.03, r * 0.22);
      poly(g, '#d96d1e', -r * 0.04, r * 0.13, nx, r * 0.14, -r * 0.03, r * 0.22);
      // scarf, with a tail that moves in the wind
      const s = f.t(3), w = f.wind * 0.5 + Math.sin(f.time * 2.6) * 0.1;
      curve(g, '#c23f3a', r * 0.34 * s, -r * 0.68, r * 0.72, 0, r * 1.02, r * 0.68, r * 0.72);
      curve(g, '#e2564c', r * 0.2 * s, -r * 0.66, r * 0.67, 0, r * 0.95, r * 0.66, r * 0.67);
      const tx = r * (0.52 + w), ty = r * 1.62;
      curve(g, '#c23f3a', r * 0.27 * s, r * 0.36, r * 0.86, r * 0.5, r * 1.2, tx, ty);
      for (let i = 1; i < 3; i++) { const q = i / 3; line(g, '#ffd9c9', r * 0.05 * s, r * 0.26 + (tx - r * 0.36) * q, r * (0.98 + 0.58 * q), r * 0.54 + (tx - r * 0.36) * q, r * (0.94 + 0.58 * q)); }
    },
    top(g, r, f) {
      const k = f.t(4);
      g.save(); g.translate(0, -r * 0.72); g.rotate(-0.1); g.scale(k, k);
      oval(g, 0, 0, r * 1.02, r * 0.2, 0, '#1f2640');
      g.fillStyle = '#2b3454'; g.beginPath(); g.moveTo(-r * 0.6, -r * 0.02); g.lineTo(-r * 0.66, -r * 1.05); g.quadraticCurveTo(0, -r * 1.2, r * 0.66, -r * 1.05); g.lineTo(r * 0.6, -r * 0.02); g.quadraticCurveTo(0, r * 0.12, -r * 0.6, -r * 0.02); g.fill();
      g.fillStyle = '#c23f3a'; g.beginPath(); g.moveTo(-r * 0.605, -r * 0.08); g.lineTo(-r * 0.62, -r * 0.32); g.quadraticCurveTo(0, -r * 0.2, r * 0.62, -r * 0.32); g.lineTo(r * 0.605, -r * 0.08); g.quadraticCurveTo(0, r * 0.06, -r * 0.605, -r * 0.08); g.fill();
      oval(g, 0, -r * 1.08, r * 0.6, r * 0.11, 0, '#eef3fd');
      g.restore();
    },
  };

  const spring = {
    name: 'Spring', title: 'Petal weather', hint: 'Gather petals, stack a bunny, blow it apart. Or write something and press Enter',
    // floats down, falls apart at a touch, and hangs in the air as a cloud
    feel: { gravity: 0.42, air: 1.3, bounce: 0.2, grip: 0.975, smash: 520, burst: 760, lift: 380, inherit: 0.55, drop: 0.13, drag: 0.968, flutter: 260 },
    css: { bg: '#b9dce4', ink: '#4a2838', 'on-ink': '#fff6f3', panel: '#fffaf6f0', soft: '#855c6c', line: '#4a283826', accent: '#b83a69' },
    letter: '#8e1f4f', shadow: '#6a2a5058', deep: '#a83f68',
    pile: ['#f5b0c6', '#e88eab', '#c9668a'], edge: '#ffd3e0', shade: '#c9668a22',
    slope: 1.5, fall: 120, sway: 46, depth: 25, fallSize: 6, loose: true, soft: '#ffd9e5', farAlpha: 0.75,
    kinds: ['petal'], colors: [['#ffc4d6', '#f59ab8'], ['#f9a3bf', '#e87a9f'], ['#fff0f4', '#ffc9d8'], ['#ef87a8', '#d9628a']],
    body: s => bundle('#f0a0ba', s.sprites, 130), lit: () => light('#7c2f66f0', '#fff6dc90', 0.55, 0.3), sun: [0.2, 0.42],
    behind(g, r, f, level, covered) {
      if (level === 0) { dot(g, -r * 0.92, r * 0.42, r * 0.3 * f.t(2), '#fff3f5'); return; }
      if (covered) return;
      for (const s of [-1, 1]) {
        const k = f.t(1), flop = s * 0.2 + f.wind * 0.22 + Math.sin(f.time * 1.9 + s) * 0.05 + (f.happy ? s * 0.16 : 0);
        g.save(); g.translate(s * r * 0.4, -r * 0.62); g.rotate(flop); g.scale(k, k);
        oval(g, 0, -r * 0.72, r * 0.27, r * 0.86, 0, '#f3a3bc'); oval(g, 0, -r * 0.72, r * 0.23, r * 0.81, 0, '#ffdde7');
        oval(g, 0, -r * 0.64, r * 0.12, r * 0.6, 0, '#ee8daa');
        g.restore();
      }
    },
    base(g, r, f) {
      const k = f.t(2), up = f.happy ? r * 0.25 : 0;
      for (const s of [-1, 1]) { oval(g, s * r * 0.5, r * 0.82, r * 0.36 * k, r * 0.2 * k, 0, '#fff3f5'); oval(g, s * r * 0.36, -r * 0.18 - up, r * 0.16 * k, r * 0.24 * k, s * 0.5, '#fff3f5'); }
    },
    head(g, r, f) {
      oval(g, 0, r * 0.08, r * 0.74 * f.t(0), r * 0.62 * f.t(0), 0, '#fff3f5');
      cheeks(g, r, f, '#ff8fae88');
      eyes(g, r, f, '#43202f', 0.1, 0.32);
      oval(g, 0, r * 0.12, r * 0.09 * f.t(1), r * 0.065 * f.t(1), 0, '#d9517b');
      for (const s of [-1, 1]) curve(g, '#43202f', r * 0.05 * f.t(1), 0, r * 0.2, s * r * 0.08, r * 0.36, s * r * 0.19, r * 0.25);
    },
    top(g, r, f) {
      const k = f.t(4), c = ['#ffd45e', '#ffffff', '#a48be8', '#ffffff', '#ffd45e'];
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * r * 0.34, y = -r * 0.72 + Math.abs(i - 2) * r * 0.11, q = r * 0.13 * k;
        oval(g, x + r * 0.17, y + r * 0.08, q * 1.2, q * 0.55, 0.6, '#6fa05a');
        for (let p = 0; p < 5; p++) dot(g, x + Math.cos(p * 1.257) * q, y + Math.sin(p * 1.257) * q, q * 0.72, c[i]);
        dot(g, x, y, q * 0.6, i % 2 ? '#f5b73c' : '#fff6e0');
      }
    },
  };

  const WOOD = '#8a5b36', DARK = '#7a5227';
  function flag(g, r, f, color, foot, height, size) {
    const k = f.t(3), top = foot - height * r * k, w = Math.sin(f.time * (4 + Math.abs(f.wind) * 5)), dir = f.wind < -0.25 ? -1 : 1;
    line(g, WOOD, r * 0.07, 0, foot, 0, top);
    g.fillStyle = color; g.beginPath(); g.moveTo(0, top);
    g.quadraticCurveTo(dir * r * size * 0.5, top + r * (0.02 + 0.13 * w), dir * r * size * k, top + r * (0.22 - 0.1 * w));
    g.quadraticCurveTo(dir * r * size * 0.5, top + r * (0.36 + 0.1 * w), 0, top + r * 0.48); g.fill();
  }
  const summer = {
    name: 'Summer', title: 'Low tide', hint: 'Scoop the sand, build a castle, knock it down. Or write something and press Enter',
    // heavy and dead: it stops where it lands and slumps into a mound
    feel: { gravity: 1.45, grip: 0.8, smash: 780, burst: 330, lift: 40, inherit: 0.3, drop: 1.1, drag: 0.985 },
    css: { bg: '#a9dfe0', ink: '#10394a', 'on-ink': '#f6fcfb', panel: '#fffaf0f0', soft: '#4b6f7b', line: '#10394a26', accent: '#c93f28' },
    letter: '#0d6780', shadow: '#5a421868',
    pile: ['#fbe7b8', '#eccb8d', '#cfa262'], edge: '#fff3cf', shade: '#b0803a30', relief: 'soil', speck: ['#fff6da', '#b98b4c', '#d9b173'],
    slope: 1.0, fall: 70, sway: 10, depth: 23, fallSize: 2, bitScale: 1.6, soft: '#f3dcaa', farAlpha: 0.5,
    kinds: ['grain'], colors: [['#fbe7b8'], ['#e2b975'], ['#c99a58'], ['#fff3d2']],
    sun: [0.8, 0.16],
    extra(s) { s.open = tower(true); s.plain = tower(false); s.bucket = bucket(); },
    // a scoop is carried in its bucket and turned out where it is dropped
    drawBody(g, c, covered) {
      const d = c.r * 2.2, img = c.held && !covered && !c.level ? this.bucket : covered ? this.plain : this.open;
      g.drawImage(img, -d / 2, c.r - d * 0.99, d, d);
    },
    base(g, r, f) {
      const k = f.t(1);
      g.fillStyle = DARK; g.beginPath(); g.moveTo(-r * 0.27 * k, r * 0.98); g.lineTo(-r * 0.27 * k, r * 0.5); g.arc(0, r * 0.5, r * 0.27 * k, Math.PI, 0); g.lineTo(r * 0.27 * k, r * 0.98); g.fill();
      for (let i = -1; i < 2; i++) line(g, WOOD, r * 0.07 * k, i * r * 0.13, r * 0.94, i * r * 0.13, r * (i ? 0.46 : 0.36));
      // shells beside the door
      for (const s of [-1, 1]) { dot(g, s * r * 0.6, r * 0.82, r * 0.12 * f.t(3), s < 0 ? '#f39c86' : '#fff4e6'); for (let i = -1; i < 2; i++) line(g, '#a05a4a66', r * 0.025, s * r * 0.6, r * 0.92, s * r * 0.6 + i * r * 0.06, r * 0.74); }
    },
    head(g, r, f) {
      eyes(g, r * 0.95, f, '#5a3a17', 0.11, 0.32);
      curve(g, '#5a3a17', r * 0.06 * f.t(1), -r * 0.16, r * 0.14, 0, r * 0.32, r * 0.16, r * 0.14);
      cheeks(g, r * 0.9, f, '#ee7a5a55');
      if (!f.covered) flag(g, r, f, '#e4523b', -r * 0.8, 1.15, 0.95);
    },
    top(g, r, f) {
      const k = f.t(0);
      for (const s of [-1, 1]) { g.fillStyle = DARK; g.beginPath(); g.arc(s * r * 0.3, -r * 0.05, r * 0.11 * k, Math.PI, 0); g.fillRect(s * r * 0.3 - r * 0.11 * k, -r * 0.06, r * 0.22 * k, r * 0.34 * k); g.fill(); }
      flag(g, r, f, '#1f8fb0', -r * 0.8, 1.35, 1.15);
    },
  };

  const autumn = {
    name: 'Autumn', title: 'Leaf fall', hint: 'Rake up leaves, stack a hedgehog, scatter it. Or write something and press Enter',
    // light and springy: bounces along, then bursts wide and flutters down
    feel: { gravity: 0.7, air: 0.45, bounce: 0.5, grip: 0.988, smash: 700, burst: 1150, lift: 420, inherit: 0.5, drop: 0.4, drag: 0.974, flutter: 420 },
    css: { bg: '#f2c78f', ink: '#40200f', 'on-ink': '#fff4e2', panel: '#fff5e5f0', soft: '#80583a', line: '#40200f26', accent: '#b23c17' },
    letter: '#38140a', shadow: '#3a160868', deep: '#5e2411',
    pile: ['#d98a3a', '#b8562a', '#7d3418'], edge: '#eba94e', shade: '#7d341833',
    slope: 1.3, fall: 90, sway: 60, depth: 27, fallSize: 8, loose: true, soft: '#f0c58a', farAlpha: 0.8,
    kinds: ['maple', 'oval', 'oak', 'maple', 'oval'],
    colors: [['#dc5a2c', '#c0421f', '#7d2410'], ['#eeb23c', '#d8942a', '#94601a'], ['#a9642c', '#8c4d20', '#5a2e12'], ['#c43324', '#a3241c', '#6b1410'], ['#e98a33', '#cf6f24', '#8c4414']],
    body: s => bundle('#a34f24', s.sprites, 80), lit: () => light('#35101cd0', '#ffe6a098', 0.42, 0.1), sun: [0.8, 0.36],
    behind(g, r, f, level) {
      // two rows of spines, bristling when poked
      const k = f.t(level ? 0 : 1), long = f.happy ? 1.5 : 1.38;
      for (const [row, color] of [[0, '#4a2a18'], [1, '#77482a']]) for (let i = 0; i < 19; i++) {
        const a = Math.PI * (0.93 + (i + row * 0.5) * 0.06) + f.wind * 0.04, x = Math.cos(a), y = Math.sin(a), q = r * (0.9 + (long - 0.9 - row * 0.14) * k), n = r * 0.12;
        poly(g, color, x * r * 0.8 - y * n, y * r * 0.8 + x * n, x * q, y * q, x * r * 0.8 + y * n, y * r * 0.8 - x * n);
      }
    },
    base(g, r, f) {
      const k = f.t(2), up = f.happy ? r * 0.2 : 0;
      oval(g, 0, r * 0.3, r * 0.52 * k, r * 0.56 * k, 0, '#f0d3a6');
      for (const s of [-1, 1]) { oval(g, s * r * 0.44, r * 0.88, r * 0.27 * k, r * 0.14 * k, 0, '#a8713f'); oval(g, s * r * 0.5, -up, r * 0.13 * k, r * 0.24 * k, s * 0.7, '#a8713f'); }
    },
    head(g, r, f) {
      const k = f.t(0);
      for (const s of [-1, 1]) { dot(g, s * r * 0.6, -r * 0.42, r * 0.2 * k, '#8a5a34'); dot(g, s * r * 0.6, -r * 0.4, r * 0.11 * k, '#e6a886'); }
      oval(g, 0, r * 0.14, r * 0.74 * k, r * 0.66 * k, 0, '#f3d9ae');
      cheeks(g, r, f, '#ee8a5a70');
      eyes(g, r, f, '#2c160b', 0.1, 0.3);
      const q = f.t(1), nx = f.gx * r * 0.1, ny = f.gy * r * 0.05;
      oval(g, nx * 0.6, r * 0.24 + ny, r * 0.25 * q, r * 0.18 * q, 0, '#e2ba84');
      oval(g, nx, r * 0.15 + ny, r * 0.12 * q, r * 0.095 * q, 0, '#2c160b');
      dot(g, nx + r * 0.04, r * 0.12 + ny, r * 0.03 * q, '#ffffff');
      curve(g, '#2c160b', r * 0.045 * q, -r * 0.13, r * 0.38, 0, r * 0.5, r * 0.13, r * 0.38);
    },
    top(g, r, f) {
      const k = f.t(4);
      g.save(); g.translate(0, -r * 1.12); g.rotate(f.wind * 0.08); g.scale(k, k);
      dot(g, -r * 0.16, 0, r * 0.36, '#c92f22'); dot(g, r * 0.16, 0, r * 0.36, '#dc4430'); oval(g, r * 0.24, -r * 0.12, r * 0.09, r * 0.13, 0.5, '#ffb09a');
      curve(g, '#5b3a22', r * 0.08, 0, -r * 0.26, r * 0.02, -r * 0.42, r * 0.12, -r * 0.54);
      oval(g, r * 0.32, -r * 0.46, r * 0.2, r * 0.09, -0.35, '#7f9b3a');
      g.restore();
    },
  };

  // rain falls as slanted streaks and pools; paper boats instead of clumps
  const monsoon = {
    name: 'Monsoon', title: 'Rain day', hint: 'Stack the boats, ram them, stir the water. Or write and press Enter to fold one',
    css: { bg: '#4e7078', ink: '#f0f8f5', 'on-ink': '#17323a', panel: '#19323aea', soft: '#b5cfcc', line: '#ffffff2c', accent: '#ffc062' },
    letter: '#f0f8f5', shadow: '#0c242a40', sun: [0.3, 0.05],
    pile: ['#b9ded9cc', '#5fa3a8d8', '#2c6a78ee'], edge: '#e6f7f2', shade: '#d9f2ec38',
    slope: 1, fall: 260, sway: 4, depth: 25, fallSize: 3, water: true, speed: 9, lean: 0.18, soft: '#d9f0ec', farAlpha: 0.4,
    kinds: ['flake'], colors: [['#d9f2ec'], ['#a4d2cf'], ['#ecfaf6'], ['#83bcbe']],
    extra(s) {
      s.streak = image(14, 32, g => { const f = g.createLinearGradient(0, 2, 0, 30); f.addColorStop(0, '#e6f7f200'); f.addColorStop(1, '#e6f7f2d0'); line(g, f, 1.2, 4.5, 3, 9.5, 29); });
    },
    boat(g, label) {
      poly(g, '#b8391f', -21, -17, 0, -54, 21, -17);
      poly(g, '#ff6a3a', -21, -17, 0, -54, 3, -17);
      poly(g, '#e2912a', -34, -20, 0, -15, 34, -20, 18, 3, -18, 3);
      poly(g, '#ffc53d', -34, -20, 0, -15, 0, 3, -18, 3);
      line(g, '#fff0c0', 1, -34, -20, 0, -15, 34, -20);
      if (!label) return;
      g.font = '600 10px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a1c08';
      g.fillText(label, 0, -9.5, 45);
    },
    sheet(g, q) {
      const w = 36 - 6 * q, h = 25 * (1 - q * 0.45), c = q * 24;
      g.rotate(Math.sin(q * 5) * 0.3);
      poly(g, '#ffc53d', -w, -h - 14 + c * 0.6, -w + c, -h - 14, w - c, -h - 14, w, -h - 14 + c * 0.6, w, h - 14, -w, h - 14);
      poly(g, '#e2912a', -w, -h - 14 + c * 0.6, -w + c, -h - 14, -w + c, -h - 14 + c * 0.6);
      poly(g, '#e2912a', w, -h - 14 + c * 0.6, w - c, -h - 14, w - c, -h - 14 + c * 0.6);
      for (let i = 0; i < 3; i++) line(g, '#3a1c0866', 1.3, -w * 0.5, -20 + i * 7, w * (0.5 - i * 0.15), -20 + i * 7);
    },
    pad(g) {
      oval(g, 0, -3, 30, 6.5, 0, '#2f6b45');
      g.fillStyle = '#5a9c57'; g.beginPath(); g.moveTo(0, -5); g.ellipse(0, -5, 29, 6, 0, 0.35, TAU - 0.12); g.fill();
      for (let i = 0; i < 6; i++) { const a = 0.9 + i * 0.95; line(g, '#8cc47c', 0.7, 0, -5, Math.cos(a) * 24, -5 + Math.sin(a) * 4.6); }
      for (const [x, y, a] of [[-20, -9, -0.9], [-12, -9, 0.9], [-18, -11, -0.45], [-14, -11, 0.45], [-16, -12, 0]]) oval(g, x, y, 2.6, 6.5, a, a ? '#f6a9c4' : '#ffd6e2');
    },
    frog(g, x, y, jump, t, look) {
      const air = Math.sin(jump * Math.PI), breathe = Math.sin(t * 2.4) * 0.3;
      g.save(); g.translate(x, y - 5);
      for (const s of [-1, 1]) {
        if (air > 0.1) line(g, '#4f8f3e', 3, s * 6, 2, s * 11, 6 + air * 5, s * 8, 10 + air * 8);
        else oval(g, s * 8.5, 2.5, 5, 3.4, s * 0.4, '#4f8f3e');
      }
      oval(g, 0, 0, 9.5 - air * 1.5, 7 + air * 2 + breathe, 0, '#74b552'); oval(g, 0, 3, 6.5, 3.8 + breathe, 0, '#dcebb0');
      for (const s of [-1, 1]) {
        dot(g, s * 5, -6.5, 3.8, '#74b552');
        if (t % 4.3 < 0.13) line(g, '#1c3018', 1, s * 5 - 2.2, -6.5, s * 5 + 2.2, -6.5);
        else { dot(g, s * 5, -6.8, 2.7, '#fffbe6'); dot(g, s * 5 + look, -6.7, 1.5, '#1c3018'); }
      }
      curve(g, '#2f5a28', 1, -4.5, -0.8, 0, 2, 4.5, -0.8);
      g.restore();
    },
  };

  window.SEASONS = [winter, spring, summer, monsoon, autumn].map(s => {
    s.build = () => {
      if (s.sprites) return;
      s.sprites = pieces(s.kinds, s.colors, s.fallSize);
      s.texture = s.body && s.body(s);
      s.shine = s.lit && s.lit();
      s.speckle = s.speck && image(128, 128, g => { g.globalAlpha = s.relief === 'soil' ? 0.25 : 0.45; g.drawImage(Surface.relief(s.relief, 1), 0, 0, 128, 128); g.globalAlpha = 1; for (let i = 0; i < 440; i++) dot(g, rnd() * 128, rnd() * 128, 0.35 + rnd() * 0.6, s.speck[i % s.speck.length]); });
      s.puff = image(40, 40, g => glow(g, 20, 20, 20, s.soft + 'cc', s.soft + '00'));
      if (s.extra) s.extra(s);
    };
    return s;
  });
})();
