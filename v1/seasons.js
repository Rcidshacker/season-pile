// Season settings and art. Everything repeated is drawn once to an off-screen image.
(function () {
  const TAU = Math.PI * 2;
  // fixed sequence, so the art looks the same on every load
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function image(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }
  function dot(g, x, y, r, color) {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // shape drawn around 0,0 pointing right, roughly -1..1
  const SHAPES = {
    flake(g) { g.arc(0, 0, 0.8, 0, TAU); },
    grain(g) { g.rect(-0.6, -0.6, 1.2, 1.2); },
    petal(g) { g.moveTo(-1, 0); g.bezierCurveTo(-0.4, -0.9, 0.9, -0.8, 0.8, -0.15); g.lineTo(0.6, 0); g.lineTo(0.8, 0.15); g.bezierCurveTo(0.9, 0.8, -0.4, 0.9, -1, 0); },
    leaf(g) { g.moveTo(-1, 0); g.quadraticCurveTo(-0.2, -0.85, 1, 0); g.quadraticCurveTo(-0.2, 0.85, -1, 0); },
  };
  // 4 colours x 8 angles, so drawing a piece never rotates the canvas
  function pieces(shape, colors, size) {
    const out = [];
    for (let a = 0; a < 8; a++) for (const color of colors) {
      out.push(image(size * 2 + 4, size * 2 + 4, g => {
        g.translate(size + 2, size + 2); g.rotate(a / 8 * TAU); g.scale(size, size);
        g.fillStyle = color; g.beginPath(); SHAPES[shape](g); g.fill();
        if (shape === 'leaf') { g.strokeStyle = '#00000040'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(-0.9, 0); g.lineTo(0.8, 0); g.stroke(); }
      }));
    }
    return out;
  }
  function ball(fill, shade, speckle, sprites, count) {
    return image(128, 128, g => {
      const grad = g.createRadialGradient(50, 44, 8, 64, 64, 62);
      grad.addColorStop(0, fill); grad.addColorStop(1, shade);
      dot(g, 64, 64, sprites ? 54 : 62, grad);
      for (let i = 0; i < 90; i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * 56;
        dot(g, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0.8 + rnd() * 1.6, speckle);
      }
      for (let i = 0; i < (count || 0); i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * 50, s = sprites[Math.floor(rnd() * sprites.length)];
        g.drawImage(s, 64 + Math.cos(a) * r - s.width / 2, 64 + Math.sin(a) * r - s.height / 2);
      }
    });
  }
  // sand bucket shape with battlements
  function bucket(fill, shade, speckle) {
    return image(128, 128, g => {
      const grad = g.createLinearGradient(20, 0, 108, 0);
      grad.addColorStop(0, fill); grad.addColorStop(1, shade);
      g.fillStyle = grad; g.beginPath();
      g.moveTo(8, 126); g.lineTo(20, 10); g.lineTo(38, 10); g.lineTo(38, 24); g.lineTo(55, 24); g.lineTo(55, 10);
      g.lineTo(73, 10); g.lineTo(73, 24); g.lineTo(90, 24); g.lineTo(90, 10); g.lineTo(108, 10); g.lineTo(120, 126);
      g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 260; i++) dot(g, rnd() * 128, rnd() * 128, 0.6 + rnd(), speckle);
    });
  }

  function eyes(g, r, color) {
    dot(g, -0.3 * r, -0.12 * r, r * 0.09, color); dot(g, 0.3 * r, -0.12 * r, r * 0.09, color);
  }
  function blinkEyes(g, r, color, blink) {
    if (!blink) return eyes(g, r, color);
    g.fillStyle = color;
    g.fillRect(-0.4 * r, -0.14 * r, 0.2 * r, r * 0.05); g.fillRect(0.2 * r, -0.14 * r, 0.2 * r, r * 0.05);
  }
  function tri(g, color, a, b, c, d, e, f) {
    g.fillStyle = color; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.fill();
  }
  function line(g, color, width, points) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.stroke();
  }

  // Each character part is drawn around the clump centre. base = bottom clump, head = the one on it,
  // top = third clump. `t(n)` is the pop-in scale of the n-th part.
  const winter = {
    name: 'Winter', title: 'Snowed in', bg: '#14171d', panel: '#262b34',
    pile: '#e9eef5', edge: '#ffffff', slope: 2.6, fall: 260, sway: 18, depth: 26, fallSize: 3,
    piece: ['flake', ['#ffffff', '#e6eefa', '#cfddf0', '#f4f8ff']],
    clump: () => ball('#ffffff', '#c3d0e2', '#ffffff90'),
    base(g, r, t) {
      const k = t(2);
      line(g, '#8a6446', 3, [-r * 0.8, -r * 0.1, -r * (0.8 + 0.8 * k), -r * 0.7 * k]);
      line(g, '#8a6446', 3, [r * 0.8, -r * 0.1, r * (0.8 + 0.8 * k), -r * 0.7 * k]);
      for (let i = 0; i < 3; i++) dot(g, 0, -r * 0.35 + i * r * 0.32, r * 0.08 * t(3), '#2b2f38');
    },
    head(g, r, t, blink) {
      g.save(); g.scale(t(0), t(0)); blinkEyes(g, r, '#22262e', blink); g.restore();
      tri(g, '#f08a35', 0, -r * 0.02, r * 0.75 * t(1), r * 0.12, 0, r * 0.2);
      const k = t(3);
      line(g, '#d9534a', r * 0.3 * k, [-r * 0.7, r * 0.78, 0, r * 0.92, r * 0.7, r * 0.78]);
      line(g, '#d9534a', r * 0.26 * k, [r * 0.35, r * 0.9, r * 0.5, r * 1.55]);
    },
    top(g, r, t) {
      g.scale(t(4), t(4)); g.fillStyle = '#2b2f38';
      g.fillRect(-r * 0.9, -r * 1.02, r * 1.8, r * 0.22); g.fillRect(-r * 0.55, -r * 1.85, r * 1.1, r * 0.9);
      g.fillStyle = '#d9534a'; g.fillRect(-r * 0.55, -r * 1.22, r * 1.1, r * 0.2);
    },
  };

  const spring = {
    name: 'Spring', title: 'Petal weather', bg: '#1b1720', panel: '#302936',
    pile: '#c9819c', edge: '#f0b6c9', slope: 1.5, fall: 110, sway: 46, depth: 24, fallSize: 5, loose: true,
    piece: ['petal', ['#ffc9da', '#ffb0c8', '#fde2ea', '#f49bb8']],
    clump: p => ball('#ffd9e6', '#d9809f', '#ffffff60', p, 46),
    base(g, r, t) { for (const s of [-1, 1]) dot(g, s * r * 0.55, r * 0.72, r * 0.28 * t(2), '#fde2ea'); },
    head(g, r, t, blink) {
      const k = t(1);
      for (const s of [-1, 1]) {
        g.save(); g.translate(s * r * 0.45, -r * 0.7); g.rotate(s * 0.25); g.scale(k, k);
        g.fillStyle = '#ffc9da'; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.27, r * 0.8, 0, 0, TAU); g.fill();
        g.fillStyle = '#f48fb0'; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.12, r * 0.55, 0, 0, TAU); g.fill();
        g.restore();
      }
      blinkEyes(g, r * t(0), '#3a2530', blink);
      dot(g, 0, r * 0.14, r * 0.1 * t(3), '#e0637f');
      line(g, '#3a2530', 1.2, [-r * 0.18, r * 0.3, 0, r * 0.4, r * 0.18, r * 0.3]);
    },
    top(g, r, t) {
      const colors = ['#ffe27a', '#ffffff', '#b59cf0', '#ffffff', '#ffe27a'];
      for (let i = 0; i < 5; i++) dot(g, (i - 2) * r * 0.36, -r * 0.85 + Math.abs(i - 2) * r * 0.1, r * 0.22 * t(4), colors[i]);
    },
  };

  const summer = {
    name: 'Summer', title: 'Low tide', bg: '#16191b', panel: '#2a2a27',
    pile: '#d9b77c', edge: '#efd49c', slope: 1.0, fall: 90, sway: 10, depth: 22, fallSize: 2, block: true,
    piece: ['grain', ['#efd49c', '#d9b77c', '#c39a5c', '#f6e3b8']],
    clump: () => bucket('#ecd098', '#b58f55', '#8a693660'),
    base(g, r, t) {
      g.fillStyle = '#6b4f28'; g.beginPath(); g.arc(0, r * 0.5, r * 0.26 * t(2), Math.PI, 0);
      g.fillRect(-r * 0.26 * t(2), r * 0.5, r * 0.52 * t(2), r * 0.45 * t(2)); g.fill();
    },
    head(g, r, t) {
      for (const s of [-1, 1]) { g.fillStyle = '#6b4f28'; g.fillRect(s * r * 0.32 - r * 0.09, -r * 0.05, r * 0.18 * t(0), r * 0.34 * t(0)); }
      if (this.covered) return;
      const k = t(3), wave = Math.sin(this.time * 6) * r * 0.1;
      line(g, '#8a6446', 2, [0, -r * 0.55, 0, -r * (0.55 + 1.1 * k)]);
      tri(g, '#e8604c', 0, -r * 1.65 * k, r * 0.85 * k, -r * 1.4 * k + wave, 0, -r * 1.15 * k);
    },
    top(g, r, t) {
      const k = t(4), wave = Math.sin(this.time * 6) * r * 0.1;
      g.fillStyle = '#6b4f28'; g.fillRect(-r * 0.09, -r * 0.05, r * 0.18, r * 0.3);
      line(g, '#8a6446', 2, [0, -r * 0.55, 0, -r * (0.55 + 1.3 * k)]);
      tri(g, '#4aa8d8', 0, -r * 1.85 * k, r * k, -r * 1.55 * k + wave, 0, -r * 1.25 * k);
    },
  };

  const autumn = {
    name: 'Autumn', title: 'Leaf fall', bg: '#1a1613', panel: '#2e2721',
    pile: '#7a3f1f', edge: '#a85a26', slope: 1.3, fall: 90, sway: 60, depth: 26, fallSize: 7, loose: true,
    piece: ['leaf', ['#e8822f', '#c8462a', '#e0ad34', '#9c5a22']],
    clump: p => ball('#c96f2b', '#6d3418', '#e0ad3460', p, 40),
    base(g, r, t) {
      const k = t(1);
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.95 + i * 0.11), x = Math.cos(a), y = Math.sin(a);
        tri(g, '#5b3a22', x * r * 0.9 - y * 4, y * r * 0.9 + x * 4, x * r * (0.9 + 0.5 * k), y * r * (0.9 + 0.5 * k), x * r * 0.9 + y * 4, y * r * 0.9 - x * 4);
      }
      for (const s of [-1, 1]) dot(g, s * r * 0.45, r * 0.8, r * 0.2 * t(2), '#d9a876');
    },
    head(g, r, t, blink) {
      const k = t(0);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.0 + i * 0.125), x = Math.cos(a), y = Math.sin(a);
        tri(g, '#5b3a22', x * r * 0.8 - y * 4, y * r * 0.8 + x * 4, x * r * (0.8 + 0.55 * k), y * r * (0.8 + 0.55 * k), x * r * 0.8 + y * 4, y * r * 0.8 - x * 4);
      }
      for (const s of [-1, 1]) dot(g, s * r * 0.55, -r * 0.4, r * 0.13 * k, '#8a5a34');
      dot(g, 0, r * 0.16, r * 0.64 * k, '#e2bb8c');
      blinkEyes(g, r, '#2a1a10', blink);
      // pointed snout
      tri(g, '#d9a876', -r * 0.3, r * 0.2, r * 0.3, r * 0.2, 0, r * (0.2 + 0.75 * t(1)));
      dot(g, 0, r * 0.92, r * 0.13 * t(3), '#2a1a10');
    },
    top(g, r, t) {
      const k = t(4);
      dot(g, 0, -r - r * 0.35 * k, r * 0.45 * k, '#d8382f');
      line(g, '#5b3a22', 2, [0, -r - r * 0.7 * k, r * 0.12, -r - r * k]);
    },
  };

  // rain falls as slanted streaks and pools; paper boats instead of clumps
  const monsoon = {
    name: 'Monsoon', title: 'Rain day', bg: '#10171a', panel: '#1f2b30',
    pile: '#3d7f9ecc', edge: '#a9d8ea', slope: 1, fall: 260, sway: 4, depth: 24, fallSize: 3,
    water: true, speed: 9, lean: 0.18,
    piece: ['flake', ['#a9d8ea', '#7fbcd8', '#cbe9f5', '#5fa3c4']],
    clump: () => null,
    streak: () => image(12, 26, g => line(g, '#b8def0', 1.3, [3, 2, 8, 23])),
    boat(g) {
      tri(g, '#e9e4d6', -30, -13, 30, -13, 14, 2);
      tri(g, '#e9e4d6', -30, -13, -14, 2, 14, 2);
      tri(g, '#fbf8ee', -15, -13, 0, -38, 0, -13);
      tri(g, '#d5cebc', 0, -38, 15, -13, 0, -13);
      line(g, '#b9b19d', 1, [-30, -13, 30, -13]);
      line(g, '#b9b19d', 1, [-14, 2, 0, -13, 14, 2]);
    },
  };

  window.SEASONS = [winter, spring, summer, monsoon, autumn].map(s => {
    s.build = () => {
      if (s.sprites) return;
      s.sprites = pieces(s.piece[0], s.piece[1], s.fallSize);
      s.clumpImage = s.clump(s.sprites);
      if (s.streak) s.fallImage = s.streak();
    };
    return s;
  });
})();
