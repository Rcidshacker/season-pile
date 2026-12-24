// Small drawing helpers shared by the figures and the landscapes.
(function () {
  const TAU = Math.PI * 2;
  // seeded, so the art looks the same on every load
  function random(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  // images are drawn at twice their size to stay sharp on dense screens
  function image(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    draw(g, w, h);
    return c;
  }
  function dot(g, x, y, r, color) {
    if (r <= 0) return;
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function oval(g, x, y, rx, ry, a, color) {
    if (rx <= 0 || ry <= 0) return;
    g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill();
  }
  function poly(g, color, ...p) {
    g.fillStyle = color; g.beginPath(); g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath(); g.fill();
  }
  function line(g, color, width, ...p) {
    if (width <= 0) return;
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
  function curve(g, color, width, x0, y0, cx, cy, x1, y1) {
    if (width <= 0) return;
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
  }
  function glow(g, x, y, r, color, clear) {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, color); f.addColorStop(1, clear);
    // a middle stop well under half keeps the rim invisible
    if (color.length === 9) f.addColorStop(0.45, color.slice(0, 7) + Math.round(parseInt(color.slice(7), 16) * 0.28).toString(16).padStart(2, '0'));
    g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  window.Art = { TAU, random, image, dot, oval, poly, line, curve, glow };
})();
