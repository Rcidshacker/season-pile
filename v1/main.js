(function () {
  const $ = id => document.getElementById(id);
  const canvas = $('scene'), g = canvas.getContext('2d'), text = $('text'), boxEl = $('box');
  const DT = 1 / 120, TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const many = n => calm ? Math.ceil(n * 0.4) : n;

  let W, H, world, season, now = 0, acc = 0, last = 0, grow = 1, drag = null, swipe = null, boxBottom = 0, lastPuff = 0;

  // falling pieces: fixed arrays, no objects made while running
  const MAX_FALL = 300;
  const fx = new Float32Array(MAX_FALL), fy = new Float32Array(MAX_FALL), fpy = new Float32Array(MAX_FALL),
    fspeed = new Float32Array(MAX_FALL), fphase = new Float32Array(MAX_FALL);
  // decorative bursts that carry no volume
  const puffs = [];
  const rings = [];
  // fixed offsets for the pieces lying on loose piles
  const jitter = Array.from({ length: 512 }, () => Math.random());

  function boxRect() {
    // offset values ignore transforms, so read the drawn rectangle
    const r = boxEl.getBoundingClientRect();
    boxBottom = r.bottom;
    return { left: r.left + 6, right: r.right - 6, top: r.top + 3 };
  }
  function prefill() {
    if (season.water) {
      for (const s of world.surfaces) s.pile.h.fill(season.depth * 0.8);
      const box = world.surfaces[0];
      Sim.addBoat(world, box.x0 + (box.x1 - box.x0) * 0.62, box.y - season.depth * 0.8 + Sim.DRAFT);
      Sim.addBoat(world, W * 0.22, H - 2 - season.depth * 0.8 + Sim.DRAFT);
      return;
    }
    for (const s of world.surfaces) {
      const h = s.pile.h, n = h.length;
      for (let i = 0; i < n; i++) {
        const edge = Math.min(1, Math.min(i, n - 1 - i) / 6 + 0.35);
        h[i] = season.depth * edge * (0.75 + 0.16 * Math.sin(i * 0.09) + 0.09 * Math.sin(i * 0.23 + 2));
      }
    }
  }
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (world) Sim.resize(world, W, H, boxRect());
  }
  function seedFlake(i, anywhere) {
    fx[i] = Math.random() * W;
    fy[i] = fpy[i] = anywhere ? Math.random() * H : -20 - Math.random() * 60;
    fspeed[i] = 0.6 + Math.random() * 0.8;
    fphase[i] = Math.random() * TAU;
  }
  function puff(x, y, vx, vy) {
    if (puffs.length < 400) puffs.push({ x, y, vx, vy, life: 1.2, sprite: Math.floor(Math.random() * 32) });
  }

  function setSeason(next) {
    const first = !season;
    if (next === season) return;
    if (!first) {
      // blow the old material away
      for (const s of world.surfaces) {
        for (let i = 0; i < s.pile.h.length; i += 4) {
          if (s.pile.h[i] > 4 && i % many(4) === 0) puff(s.x0 + i * Sim.CELL, s.y - s.pile.h[i], 250 + Math.random() * 500, -80 - Math.random() * 250);
        }
      }
      for (const p of puffs) p.old = season;
    }
    season = next;
    season.build();
    drag = swipe = null;
    // the heading changes the layout, so set it before measuring the box
    $('title').textContent = season.title;
    world = Sim.createWorld(W, H, boxRect(), { slope: season.slope, water: season.water, rim: season.depth });
    rings.length = 0;
    prefill();
    grow = first ? 1 : 0;
    for (let i = 0; i < MAX_FALL; i++) seedFlake(i, true);
    document.body.style.setProperty('--bg', season.bg);
    document.body.style.setProperty('--panel', season.panel);
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.textContent === season.name);
  }

  // ---- input ----
  function pileAt(x, y) {
    for (const s of world.surfaces) {
      if (x >= s.x0 && x <= s.x1 && y <= s.y + 4 && y >= Sim.groundY(s, x) - 12 && s.y - Sim.groundY(s, x) >= 3) return s;
    }
    return null;
  }
  const boatAt = (x, y) => world.boats.find(b => Math.abs(x - b.x) <= 34 && y >= b.y - 42 && y <= b.y + 8);
  addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button') || drag) return;
    const x = e.clientX, y = e.clientY;
    const onClump = world.clumps.some(c => Math.hypot(x - c.x, y - c.y) <= c.r + 6);
    const point = { id: e.pointerId, x, y, t: e.timeStamp, vx: 0, vy: 0 };
    const boat = boatAt(x, y);
    if (boat) {
      drag = Object.assign(point, { boat, dx: boat.x - x, dy: boat.y - y });
      boat.held = true;
      e.preventDefault();
      document.body.style.cursor = 'grabbing';
    } else if (season.water && pileAt(x, y)) {
      drag = Object.assign(point, { wake: true });
      e.preventDefault();
      document.body.style.cursor = 'grabbing';
    } else if (onClump || pileAt(x, y)) {
      // a clump is only made once the pointer moves, so a click does nothing
      drag = Object.assign(point, { c: onClump ? Sim.grab(world, x, y) : null, x0: x, y0: y });
      e.preventDefault();
      document.body.style.cursor = 'grabbing';
    } else if (e.target !== text) {
      swipe = point;
      e.preventDefault();
      text.blur();
    }
  });
  addEventListener('pointermove', e => {
    const p = drag || swipe;
    if (!p) {
      const over = e.target !== text && !e.target.closest('button') &&
        (boatAt(e.clientX, e.clientY) || pileAt(e.clientX, e.clientY) || world.clumps.some(c => Math.hypot(e.clientX - c.x, e.clientY - c.y) <= c.r + 6));
      document.body.style.cursor = over ? 'grab' : '';
      return;
    }
    if (e.pointerId !== p.id) return;
    const x = e.clientX, y = e.clientY, dt = Math.max(0.008, (e.timeStamp - p.t) / 1000);
    p.vx += ((x - p.x) / dt - p.vx) * 0.5;
    p.vy += ((y - p.y) / dt - p.vy) * 0.5;
    if (drag && drag.wake) {
      const s = pileAt(x, y);
      if (s) Sim.splash(s.pile, x - s.x0, Math.max(-1100, Math.min(1100, (x - p.x) * 70)), 250);
      if (Math.hypot(p.vx, p.vy) > 900) scatter(p.x, p.y, x, y, p.vx);
    } else if (drag && !drag.boat) {
      if (!drag.c) {
        if (Math.hypot(x - drag.x0, y - drag.y0) < 4) return;
        drag.c = Sim.grab(world, drag.x0, drag.y0);
        if (!drag.c) { drag = null; return; }
      }
      const c = drag.c;
      if (!world.clumps.includes(c)) { drag = null; return; }
      Sim.gather(world, c, p.x, x, y);
    } else if (!drag && Math.hypot(p.vx, p.vy) > 600) {
      scatter(p.x, p.y, x, y, p.vx);
    }
    p.x = x; p.y = y; p.t = e.timeStamp;
  });
  function endDrag(e) {
    if (swipe && e.pointerId === swipe.id) swipe = null;
    if (!drag || e.pointerId !== drag.id) return;
    // a pause before letting go means a gentle drop
    const stale = e.timeStamp - drag.t > 90;
    const thrown = stale ? 0 : 1, limit = v => Math.max(-2400, Math.min(2400, v)) * thrown;
    if (drag.boat) Object.assign(drag.boat, { held: false, vx: limit(drag.vx), vy: limit(drag.vy) });
    if (world.clumps.includes(drag.c)) Sim.release(world, drag.c, limit(drag.vx), limit(drag.vy));
    drag = null;
    document.body.style.cursor = '';
  }
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('blur', () => drag && endDrag({ pointerId: drag.id, timeStamp: Infinity }));

  function scatter(fromX, fromY, toX, toY, vx) {
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / 9));
    for (let i = 0; i <= steps; i++) {
      const x = fromX + (toX - fromX) * i / steps, s = pileAt(x, fromY + (toY - fromY) * i / steps);
      if (!s) continue;
      const got = Sim.take(s.pile, x - s.x0 - 5, x - s.x0 + 5, 2, 70);
      if (got > 0) Sim.addBit(world, x, Sim.groundY(s, x) - 4, vx * 0.2 + (Math.random() - 0.5) * 160, -150 - Math.random() * 280, got);
    }
  }
  text.addEventListener('input', () => {
    if (now - lastPuff < 0.09) return;
    lastPuff = now;
    const s = world.surfaces[0], x = s.x0 + Math.random() * (s.x1 - s.x0);
    const got = Sim.take(s.pile, x - s.x0 - 6, x - s.x0 + 6, 3, 50);
    for (let i = 0; got > 0 && i < 3; i++) Sim.addBit(world, x, Sim.groundY(s, x) - 3, (Math.random() - 0.5) * 120, -120 - Math.random() * 120, got / 3);
  });
  text.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (!text.value.trim()) return;
    text.value = '';
    const r = boxEl.getBoundingClientRect();
    for (let i = 0; i < many(90); i++) puff(r.left + Math.random() * r.width, r.top + Math.random() * r.height, (Math.random() - 0.5) * 700, -150 - Math.random() * 550);
  });
  addEventListener('keydown', e => {
    if (e.target !== text && SEASONS[e.key - 1]) setSeason(SEASONS[e.key - 1]);
  });

  // ---- update ----
  function update() {
    now += DT;
    grow = Math.min(1, grow + DT / 0.7);
    if (drag && world.clumps.includes(drag.c)) {
      const c = drag.c, s = Sim.surfaceBelow(world, drag.x, drag.y - 40), ground = Sim.groundY(s, drag.x);
      c.px = c.x; c.py = c.y;
      c.x = Math.max(c.r, Math.min(W - c.r, drag.x));
      // below or near the surface it rolls along the top, above it lifts
      c.y = Math.min(drag.y, ground - c.r + 2);
    }
    if (drag && drag.boat) {
      const b = drag.boat, box = world.surfaces[0];
      b.px = b.x; b.py = b.y;
      b.x = Math.max(22, Math.min(W - 22, drag.x + drag.dx));
      b.y = Math.min(drag.y + drag.dy, H - 2);
      // cannot be pushed down through the box
      if (b.x >= box.x0 && b.x <= box.x1 && b.py <= box.y + 8) b.y = Math.min(b.y, box.y);
    }
    Sim.step(world, DT);
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].age += DT) > 0.5) rings.splice(i, 1);
    for (const ev of world.events.splice(0)) {
      if (ev.type === 'splash') rings.push({ x: ev.x, y: ev.y, age: 0, size: 46 });
      for (let i = 0; i < many(18); i++) puff(ev.x, ev.y, (Math.random() - 0.5) * 500, -100 - Math.random() * 350);
    }

    const count = many(Math.min(MAX_FALL, season.fall)), wind = calm ? 0 : Math.sin(now * 0.23) * season.sway * 0.6;
    const [box, floor] = world.surfaces;
    // box drips never stop, so the floor drains whatever is above its limit
    if (season.water) {
      const h = floor.pile.h, over = Sim.volume(floor.pile) / (h.length * Sim.CELL) - season.depth * 1.3;
      if (over > 0) for (let i = 0; i < h.length; i++) h[i] = Math.max(0, h[i] - over * DT);
    }
    for (let i = 0; i < count; i++) {
      const near = i % 3 === 0;
      fpy[i] = fy[i];
      const fell = fspeed[i] * (near ? 75 : 40) * (season.speed || 1) * DT;
      fy[i] += fell;
      fx[i] += fell * (season.lean || 0);
      fx[i] += (wind + Math.sin(now * 1.4 + fphase[i]) * season.sway) * DT * (near ? 1 : 0.5);
      if (fx[i] < -10) fx[i] += W + 20; else if (fx[i] > W + 10) fx[i] -= W + 20;
      // only near pieces land; far ones pass behind
      if (near) {
        const s = fy[i] >= box.y - 60 && fpy[i] <= box.y && fx[i] >= box.x0 && fx[i] <= box.x1 ? box : floor;
        const ground = Sim.groundY(s, fx[i]);
        if (fy[i] >= ground) {
          // the box fills a little past its rim so that it drips
          if (s.y - ground < season.depth * (season.water && s === box ? 1.15 : 1.3)) Sim.deposit(s.pile, fx[i] - s.x0, season.fallSize * season.fallSize);
          if (season.water) {
            Sim.splash(s.pile, fx[i] - s.x0, 0, 26);
            if (rings.length < many(40)) rings.push({ x: fx[i], y: ground, age: 0, size: 12 });
          }
          seedFlake(i, false);
        }
      }
      if (fy[i] > H) seedFlake(i, false);
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= DT; p.vy += 900 * DT; p.vx *= 0.992;
      p.x += p.vx * DT; p.y += p.vy * DT;
      if (p.life <= 0 || p.y > H + 20) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); }
    }
  }

  // ---- drawing ----
  function sprite(set, i, x, y, scale, into) {
    const s = set[i % set.length], w = s.width * (scale || 1);
    (into || g).drawImage(s, x - w / 2, y - w / 2, w, w);
  }
  // paints columns from..to of a pile, with 0,0 of the context at (ox, oy) on screen
  function paintPile(g, s, from, to, ox, oy, k) {
    const h = s.pile.h, n = h.length;
    const x = i => Math.min(s.x1, s.x0 + (i + 0.5) * Sim.CELL) - ox;
    const y = v => s.y - v * k - oy;
    if (season.water) {
      const taper = i => h[i] * Math.min(1, 0.25 + Math.min(i, n - 1 - i) / 6);
      g.beginPath();
      g.moveTo(s.x0 - ox, y(taper(0)));
      for (let i = 0; i < n - 1; i++) g.quadraticCurveTo(x(i), y(taper(i)), (x(i) + x(i + 1)) / 2, y((taper(i) + taper(i + 1)) / 2));
      g.lineTo(s.x1 - ox, y(taper(n - 1)));
      g.strokeStyle = season.edge;
      g.lineWidth = 1.5;
      g.stroke();
      g.lineTo(s.x1 - ox, y(-2));
      g.lineTo(s.x0 - ox, y(-2));
      g.fillStyle = season.pile;
      g.fill();
      return;
    }
    g.beginPath();
    g.moveTo(from ? x(from) : s.x0 - ox, y(-2));
    g.lineTo(from ? x(from) : s.x0 - ox, y(h[from]));
    for (let i = from; i < to; i++) g.quadraticCurveTo(x(i), y(h[i]), (x(i) + x(i + 1)) / 2, y((h[i] + h[i + 1]) / 2));
    const end = to === n - 1 ? s.x1 - ox : x(to);
    g.lineTo(end, y(h[to]));
    g.lineTo(end, y(-2));
    g.closePath();
    g.fillStyle = season.pile;
    g.fill();
    g.strokeStyle = season.edge;
    g.lineWidth = 1.5;
    g.stroke();
  }

  // Loose piles are hundreds of images, so each surface keeps its own picture
  // and repaints only the strips whose height moved by more than a pixel.
  const caches = new WeakMap(), STRIP = 32, PAD = 12, ABOVE = 200, BELOW = 12;
  function cacheFor(s) {
    let c = caches.get(s.pile);
    if (!c) {
      const dpr = Math.min(2, devicePixelRatio || 1), canvas = document.createElement('canvas');
      const width = s.x1 - s.x0 + PAD * 2;
      canvas.width = Math.ceil(width * dpr); canvas.height = (ABOVE + BELOW) * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      c = { canvas, g: ctx, width, drawn: new Float32Array(s.pile.h.length).fill(-99) };
      caches.set(s.pile, c);
    }
    return c;
  }
  function repaint(c, s, a, b) {
    const h = s.pile.h, n = h.length, ox = s.x0 - PAD, oy = s.y - ABOVE, g = c.g;
    const left = a ? PAD + a * Sim.CELL : 0, right = b < n ? PAD + b * Sim.CELL : c.width;
    g.save();
    g.beginPath(); g.rect(left, 0, right - left, ABOVE + BELOW); g.clip();
    g.clearRect(left, 0, right - left, ABOVE + BELOW);
    paintPile(g, s, Math.max(0, a - 5), Math.min(n - 1, b + 5), ox, oy, 1);
    // every other column, counted from 0, so neighbouring strips line up
    for (let i = Math.max(1, (a - 5) | 1); i < Math.min(n, b + 5); i += 2) {
      const d = h[i];
      if (d < 2) continue;
      const j = jitter[i & 511], pick = Math.floor(j * 997), x = s.x0 + (i + 0.5) * Sim.CELL - ox;
      sprite(season.sprites, pick, x + j * 4 - 2, s.y - d + j * 3 - oy, 1, g);
      if (d > 10) sprite(season.sprites, pick + 11, x - j * 6, s.y - d * (0.25 + j * 0.5) - oy, 1, g);
    }
    g.restore();
    for (let i = a; i < b; i++) c.drawn[i] = h[i];
  }
  function drawPile(s) {
    const h = s.pile.h, n = h.length, k = grow * grow * (3 - 2 * grow);
    if (!season.loose) return paintPile(g, s, 0, n - 1, 0, 0, k);
    const c = cacheFor(s);
    for (let a = 0; a < n; a += STRIP) {
      const b = Math.min(n, a + STRIP);
      for (let i = a; i < b; i++) {
        if (Math.abs(h[i] - c.drawn[i]) > 1) { repaint(c, s, a, b); break; }
      }
    }
    g.drawImage(c.canvas, s.x0 - PAD, s.y - ABOVE * k, c.width, (ABOVE + BELOW) * k);
  }
  const back = c => { const t = Math.max(0, Math.min(1, c)); return t && 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); };
  function drawClumps(alpha) {
    const list = world.clumps, headed = new Set(), topped = new Set();
    for (const c of list) if (c.under && c.level === 1) headed.add(c.under);
    for (const c of list) if (c.under && c.level === 2) topped.add(c.under);
    for (const c of list) {
      // time since the clump became part of a figure drives the pop-in
      const part = c.level > 0 || headed.has(c);
      if (!part) c.since = undefined; else if (c.since === undefined) c.since = now;
    }
    for (const c of list.slice().sort((a, b) => a.level - b.level)) {
      const x = c.px + (c.x - c.px) * alpha, y = c.py + (c.y - c.py) * alpha;
      g.save();
      const squash = calm ? 0 : c.squash;
      g.translate(x, y + c.r * squash);
      g.scale(1 + squash, 1 - squash);
      const d = c.r * 2.08;
      if (!season.block && !c.level) g.rotate(c.x / c.r);
      g.drawImage(season.clumpImage, -d / 2, -d / 2, d, d);
      if (!season.block && !c.level) g.rotate(-c.x / c.r);
      if (c.since !== undefined) {
        const age = now - c.since, t = n => back((age - n * 0.18) * 3.5);
        const blink = (now + c.r) % 3.7 < 0.12;
        season.time = now;
        const covered = season.covered = topped.has(c);
        if (c.level === 0) season.base(g, c.r, t);
        // in a three-high figure the face moves to the top; castles keep every floor
        else if (c.level === 1) { if (!covered || season.block) season.head(g, c.r, t, blink); }
        else {
          if (!season.block) season.head(g, c.r, t, blink);
          season.top(g, c.r, () => back((age - 0.2) * 3.5));
        }
      }
      g.restore();
    }
  }
  // falling pieces pass behind the text box, so typed text stays readable
  const overBox = i => {
    const box = world.surfaces[0];
    return fx[i] > box.x0 - 8 && fx[i] < box.x1 + 8 && fy[i] > box.y && fy[i] < boxBottom;
  };
  function draw(alpha) {
    g.clearRect(0, 0, W, H);
    const set = season.sprites, count = many(Math.min(MAX_FALL, season.fall));
    // one falling piece: rain keeps a fixed slant, everything else turns
    const faller = (i, y, scale) => season.fallImage
      ? g.drawImage(season.fallImage, fx[i] - 6 * scale, y - 13 * scale, 12 * scale, 26 * scale)
      : sprite(set, i + Math.floor(now * 3 + fphase[i]) * (season.loose ? 4 : 0), fx[i], y, scale);
    g.globalAlpha = 0.45;
    for (let i = 0; i < count; i++) if (i % 3 && !overBox(i)) faller(i, fpy[i] + (fy[i] - fpy[i]) * alpha, 0.6);
    g.globalAlpha = 1;
    for (const b of world.boats) {
      g.save();
      g.translate(b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha);
      g.rotate(b.tilt);
      season.boat(g);
      g.restore();
    }
    drawPile(world.surfaces[1]);
    drawPile(world.surfaces[0]);
    drawClumps(alpha);
    g.strokeStyle = season.edge;
    g.lineWidth = 1;
    for (const r of rings) {
      const t = r.age / 0.5;
      g.globalAlpha = 1 - t;
      g.beginPath();
      g.ellipse(r.x, r.y, r.size * t + 1, r.size * t * 0.25 + 0.5, 0, 0, TAU);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const b of world.bits) sprite(set, Math.floor(b.spin * 4 + now * 12), b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha);
    for (const p of puffs) {
      g.globalAlpha = Math.min(1, p.life * 2);
      const from = p.old || season;
      sprite(from.sprites, p.sprite + Math.floor(now * 10), p.x, p.y);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < count; i += 3) if (!overBox(i)) faller(i, fpy[i] + (fy[i] - fpy[i]) * alpha, 1);
  }

  // ---- loop ----
  const meter = location.search.includes('fps') ? $('fps') : null;
  const frames = [], costs = [];
  if (meter) meter.hidden = false;
  function p95(list) { return list.slice().sort((a, b) => a - b)[Math.floor(list.length * 0.95)]; }
  function frame(time) {
    requestAnimationFrame(frame);
    const gap = last ? (time - last) / 1000 : DT;
    last = time;
    // a long pause (hidden tab) must not turn into a physics jump
    acc += Math.min(0.05, gap);
    const start = performance.now();
    while (acc >= DT) { update(); acc -= DT; }
    draw(acc / DT);
    if (meter) {
      frames.push(gap * 1000); costs.push(performance.now() - start);
      if (frames.length >= 120) {
        meter.textContent = `frame p95 ${p95(frames).toFixed(1)} ms | worst ${Math.max(...frames).toFixed(1)} | work p95 ${p95(costs).toFixed(1)} ms`;
        frames.length = costs.length = 0;
      }
    }
  }

  const nav = document.querySelector('nav');
  for (const s of SEASONS) {
    const b = document.createElement('button');
    b.textContent = s.name;
    b.onclick = () => setSeason(s);
    nav.append(b);
  }
  addEventListener('resize', resize);
  resize();
  setSeason(SEASONS[0]);
  // build the other seasons' art now, so the first switch does not stall
  setTimeout(() => SEASONS.forEach(s => s.build()), 300);
  requestAnimationFrame(frame);
  window.SP = { get world() { return world; }, get puffs() { return puffs; }, setSeason };
})();
