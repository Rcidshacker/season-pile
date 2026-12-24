// Piles, clumps and flying pieces. No drawing here. Volume is area in px².
(function (root) {
  const CELL = 3, G = 1600, SMASH = 850, MAX_R = 36, MAX_BITS = 900, BIT_VOL = 40;

  function createPile(width) {
    return { h: new Float32Array(Math.max(1, Math.ceil(width / CELL))) };
  }
  function volume(p) {
    let v = 0;
    for (let i = 0; i < p.h.length; i++) v += p.h[i];
    return v * CELL;
  }
  // spreads the amount over five columns around x
  function deposit(p, x, amount) {
    const n = p.h.length, i = Math.min(n - 1, Math.max(0, Math.floor(x / CELL)));
    for (let k = -2; k <= 2; k++) {
      p.h[Math.min(n - 1, Math.max(0, i + k))] += amount * (3 - Math.abs(k)) / 9 / CELL;
    }
  }
  // removes up to `want` from every column between x0 and x1, keeping `keep` px behind
  function take(p, x0, x1, keep, want) {
    let a = Math.floor(Math.min(x0, x1) / CELL), b = Math.floor(Math.max(x0, x1) / CELL), got = 0;
    for (let i = Math.max(0, a); i <= Math.min(p.h.length - 1, b) && got < want; i++) {
      const d = Math.min(Math.max(0, p.h[i] - keep), (want - got) / CELL);
      p.h[i] -= d;
      got += d * CELL;
    }
    return got;
  }
  // slopes steeper than maxSlope (px per column) slide to the neighbour
  function relax(p, maxSlope, rate = 0.4) {
    const h = p.h, n = h.length;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < n - 1; k++) {
        const i = pass ? n - 2 - k : k, d = h[i] - h[i + 1];
        if (d > maxSlope) { const m = (d - maxSlope) * rate; h[i] -= m; h[i + 1] += m; }
        else if (d < -maxSlope) { const m = (-d - maxSlope) * rate; h[i] += m; h[i + 1] -= m; }
      }
    }
  }

  // water: a flow between neighbouring columns, so volume is exact and levels even out
  function waterStep(p, dt) {
    const h = p.h, n = h.length, f = p.f || (p.f = new Float32Array(n - 1));
    // every flow is worked out from the same heights first; updating as we go blows up
    for (let i = 0; i < n - 1; i++) f[i] = (f[i] + (h[i] - h[i + 1]) * 2000 * dt) * 0.994;
    // neighbouring flows share a little, which calms one-column spikes
    for (let i = 1, before = f[0]; i < n - 2; i++) {
      const own = f[i];
      f[i] = own * 0.8 + (before + f[i + 1]) * 0.1;
      before = own;
    }
    for (let i = 0; i < n - 1; i++) {
      let d = f[i] * dt;
      if (d > h[i]) f[i] = (d = h[i]) / dt;
      else if (-d > h[i + 1]) f[i] = (d = -h[i + 1]) / dt;
      h[i] -= d; h[i + 1] += d;
    }
  }
  // `along` drags the water sideways, `down` pushes it apart from x
  function splash(p, x, along, down) {
    const f = p.f || (p.f = new Float32Array(p.h.length - 1)), at = Math.floor(x / CELL);
    for (let k = -5; k <= 5; k++) {
      const i = at + k;
      if (i < 0 || i >= f.length) continue;
      const fall = 1 - Math.abs(k) / 6;
      f[i] += (along * 0.25 + Math.sign(k) * down * 0.5) * fall;
    }
  }
  // the box only holds so much; the rest drips off its two edges
  function spill(w, s, dt) {
    const h = s.pile.h, n = h.length;
    for (const i of [0, n - 1]) {
      if (h[i] <= w.rim) continue;
      const d = Math.min(h[i] - w.rim, 160 * dt);
      h[i] -= d;
      s.spill[i ? 1 : 0] += d * CELL;
    }
    for (let side = 0; side < 2; side++) {
      if (s.spill[side] < BIT_VOL) continue;
      addBit(w, side ? s.x1 + 2 : s.x0 - 2, s.y - 4, side ? 30 : -30, 0, s.spill[side]);
      s.spill[side] = 0;
    }
  }

  const DRAFT = 5, BOAT_HALF = 22;
  function addBoat(w, x, y) {
    const b = { x, y, px: x, py: y, vx: 0, vy: 0, held: false, tilt: 0, wet: false };
    w.boats.push(b);
    return b;
  }
  function boatStep(w, b, dt) {
    if (b.held) return;
    const wasY = b.y;
    b.px = b.x; b.py = b.y;
    const s = surfaceBelow(w, b.x, wasY - DRAFT - 6), line = groundY(s, b.x) + DRAFT;
    if (b.y < line - 1) {
      b.vy += G * dt;
      b.wet = false;
    } else {
      if (!b.wet && b.vy > 250) {
        splash(s.pile, b.x - s.x0, 0, b.vy);
        w.events.push({ type: 'splash', x: b.x, y: line - DRAFT });
        b.vy *= 0.35;
      }
      b.wet = true;
      b.vy += (line - b.y) * 220 * dt;
      b.vy *= 0.93;
      // slides towards lower water
      b.vx += (groundY(s, b.x + BOAT_HALF) - groundY(s, b.x - BOAT_HALF)) * 25 * dt;
      b.vx *= 0.985;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    wall(w, b, BOAT_HALF);
    if (b.y > s.y + DRAFT) { b.y = s.y + DRAFT; b.vy = 0; }
    const lean = b.wet ? Math.atan2(groundY(s, b.x + BOAT_HALF) - groundY(s, b.x - BOAT_HALF), BOAT_HALF * 2) : b.vx / 2000;
    b.tilt += (Math.max(-0.5, Math.min(0.5, lean)) - b.tilt) * 0.12;
  }

  function createWorld(W, H, box, opts) {
    return {
      W, H, slope: opts.slope, water: !!opts.water, rim: opts.rim, boats: [],
      surfaces: [
        { x0: box.left, x1: box.right, y: box.top, pile: createPile(box.right - box.left), spill: [0, 0] },
        { x0: 0, x1: W, y: H - 2, pile: createPile(W) },
      ],
      clumps: [],
      bits: [], // flying pieces that carry volume back to a pile
      events: [],
    };
  }
  function resample(p, width) {
    const out = createPile(width), a = p.h.length, b = out.h.length;
    for (let i = 0; i < b; i++) out.h[i] = p.h[Math.min(a - 1, Math.floor(i * a / b))];
    return out;
  }
  function resize(w, W, H, box) {
    const [top, floor] = w.surfaces;
    // clumps on the box move with the box, the rest with the floor
    for (const c of w.clumps) {
      const onBox = surfaceBelow(w, c.x, c.y + c.r) === top;
      const x = onBox ? box.left + (c.x - top.x0) * (box.right - box.left) / (top.x1 - top.x0) : c.x * W / w.W;
      const dy = onBox ? box.top - top.y : H - 2 - floor.y;
      c.x = c.px = x; c.y += dy; c.py = c.y;
    }
    for (const b of w.boats) {
      const onBox = surfaceBelow(w, b.x, b.y - DRAFT - 6) === top;
      b.x = b.px = onBox ? box.left + (b.x - top.x0) * (box.right - box.left) / (top.x1 - top.x0) : b.x * W / w.W;
      b.y += onBox ? box.top - top.y : H - 2 - floor.y;
      b.py = b.y;
    }
    w.W = W; w.H = H;
    Object.assign(top, { x0: box.left, x1: box.right, y: box.top, pile: resample(top.pile, box.right - box.left) });
    Object.assign(floor, { x0: 0, x1: W, y: H - 2, pile: resample(floor.pile, W) });
  }
  function groundY(s, x) {
    const i = Math.min(s.pile.h.length - 1, Math.max(0, Math.floor((x - s.x0) / CELL)));
    return s.y - s.pile.h[i];
  }
  // highest surface at x that is not above `from`
  function surfaceBelow(w, x, from) {
    const [top, floor] = w.surfaces;
    return x >= top.x0 && x <= top.x1 && from <= top.y + 4 ? top : floor;
  }
  function total(w) {
    let v = 0;
    for (const s of w.surfaces) v += volume(s.pile) + (s.spill ? s.spill[0] + s.spill[1] : 0);
    for (const c of w.clumps) v += c.vol;
    for (const b of w.bits) v += b.vol;
    return v;
  }

  // the drawing stops growing at MAX_R; the volume does not, so nothing is left behind
  const radius = vol => Math.min(MAX_R, 8 + 0.24 * Math.sqrt(vol));
  function addClump(w, x, y, vol) {
    const c = { x, y, px: x, py: y, vx: 0, vy: 0, vol, r: radius(vol), held: false, level: 0, under: null, age: 0, squash: 0 };
    w.clumps.push(c);
    return c;
  }
  // picks up the clump under the pointer, or starts one from the pile
  function grab(w, x, y) {
    for (let i = w.clumps.length - 1; i >= 0; i--) {
      const c = w.clumps[i];
      if (Math.hypot(x - c.x, y - c.y) <= c.r + 6) { c.held = true; c.under = null; return c; }
    }
    for (const s of w.surfaces) {
      if (x < s.x0 || x > s.x1) continue;
      const g = groundY(s, x);
      if (s.y - g < 3 || y < g - 12 || y > s.y + 4) continue;
      const got = take(s.pile, x - s.x0 - 9, x - s.x0 + 9, 2, 220);
      if (got <= 0) continue;
      const c = addClump(w, x, g - radius(got), got);
      c.held = true;
      return c;
    }
    return null;
  }
  // a clump dragged along a pile swallows what it passes over
  function gather(w, c, fromX, toX, pointerY) {
    const s = surfaceBelow(w, toX, pointerY - 40);
    if (pointerY < groundY(s, toX) - 2 * c.r - 14) return;
    const got = take(s.pile, fromX - s.x0, toX - s.x0, 2, Infinity);
    c.vol += got;
    c.r = radius(c.vol);
  }
  function release(w, c, vx, vy) {
    c.held = false;
    c.vx = Math.max(-2400, Math.min(2400, vx));
    c.vy = Math.max(-2400, Math.min(2400, vy));
  }
  function addBit(w, x, y, vx, vy, vol) {
    if (w.bits.length >= MAX_BITS) {
      const s = surfaceBelow(w, x, y);
      deposit(s.pile, x - s.x0, vol);
      return;
    }
    w.bits.push({ x, y, px: x, py: y, vx, vy, vol, spin: Math.random() * 8 });
  }
  function smash(w, c) {
    const i = w.clumps.indexOf(c);
    if (i < 0) return;
    w.clumps.splice(i, 1);
    const n = Math.max(1, Math.min(60, Math.ceil(c.vol / BIT_VOL)));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 300;
      addBit(w, c.x + Math.cos(a) * c.r * 0.6, c.y + Math.sin(a) * c.r * 0.6,
        Math.cos(a) * v + c.vx * 0.15, Math.sin(a) * v - 180, c.vol / n);
    }
    for (const o of w.clumps) if (o.under === c) o.under = null;
    w.events.push({ type: 'smash', x: c.x, y: c.y });
  }

  function wall(w, o, r) {
    if (o.x < r) { o.x = r; o.vx = Math.abs(o.vx) * 0.5; }
    if (o.x > w.W - r) { o.x = w.W - r; o.vx = -Math.abs(o.vx) * 0.5; }
  }
  function step(w, dt) {
    for (const s of w.surfaces) {
      if (w.water) waterStep(s.pile, dt);
      else relax(s.pile, w.slope);
    }
    if (w.water) spill(w, w.surfaces[0], dt);
    for (const b of w.boats) boatStep(w, b, dt);

    for (let i = w.bits.length - 1; i >= 0; i--) {
      const b = w.bits[i], wasY = b.y;
      b.px = b.x; b.py = b.y;
      b.vy += G * 0.6 * dt; b.vx *= 0.99;
      b.x += b.vx * dt; b.y += b.vy * dt;
      wall(w, b, 1);
      const s = surfaceBelow(w, b.x, wasY);
      if (b.vy > 0 && b.y >= groundY(s, b.x)) {
        deposit(s.pile, b.x - s.x0, b.vol);
        if (w.water) splash(s.pile, b.x - s.x0, b.vx * 0.3, b.vy * 0.25);
        w.bits[i] = w.bits[w.bits.length - 1];
        w.bits.pop();
      }
    }

    const smashed = new Set();
    // lowest first, so supports are settled before what rests on them
    const order = w.clumps.slice().sort((a, b) => b.y - a.y);
    for (const c of order) {
      c.age += dt;
      c.squash *= 0.9;
      if (c.held) { c.level = 0; continue; }
      const wasBottom = c.y + c.r;
      c.px = c.x; c.py = c.y;
      c.vy += G * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      wall(w, c, c.r);

      let support = groundY(surfaceBelow(w, c.x, wasBottom - 6), c.x) + 3, under = null;
      for (const o of w.clumps) {
        if (o === c || o.held || smashed.has(o)) continue;
        const dx = c.x - o.x, reach = (c.r + o.r) * 0.6;
        const speed = Math.hypot(c.vx - o.vx, c.vy - o.vy);
        if (speed > SMASH && Math.hypot(dx, c.y - o.y) < c.r + o.r) { smashed.add(c); smashed.add(o); break; }
        const restY = o.y - o.r * 0.75;
        if (Math.abs(dx) < reach && wasBottom <= o.y && restY < support) {
          if (o.level >= 2) { c.vx += (dx < 0 ? -1 : 1) * 40; continue; }
          support = restY; under = o;
        }
      }
      if (c.y + c.r >= support) {
        if (c.vy > SMASH) { smashed.add(c); if (under) smashed.add(under); }
        else if (c.vy > 120) c.squash = Math.min(0.25, c.vy / 2500);
        c.y = support - c.r;
        c.vy = 0;
        c.vx *= under ? 0.6 : 0.9;
        c.under = under;
      } else if (c.y + c.r < support - 2) {
        c.under = null;
      }
      c.level = c.under ? c.under.level + 1 : 0;
    }
    for (const c of smashed) smash(w, c);
  }

  const api = { CELL, MAX_R, DRAFT, splash, addBoat, createPile, volume, deposit, take, relax, createWorld, resize, groundY, surfaceBelow, total, addClump, grab, gather, release, addBit, smash, step };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Sim = api;
})(this);
