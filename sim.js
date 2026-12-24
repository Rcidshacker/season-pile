// Piles, clumps and flying pieces. No drawing here. Volume is area in px².
(function (root) {
  const CELL = 3, G = 1600, MAX_R = 38, MAX_BITS = 900, BIT_VOL = 40, MAX_BOATS = 6, MAX_LETTERS = 140;

  // How a material behaves; each season overrides some of it.
  // gravity, air: how a clump falls. bounce, grip: how it lands and rolls. smash: the speed that breaks it.
  // burst, lift, inherit, chunks: how it breaks. drop, drag, flutter: how the pieces come down.
  const FEEL = { gravity: 1, air: 0, bounce: 0, grip: 0.9, smash: 850, burst: 360, lift: 180, inherit: 0.4, chunks: 0, drop: 0.6, drag: 0.99, flutter: 0 };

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
    const b = { x, y, px: x, py: y, vx: 0, vy: 0, held: false, tilt: 0, wet: false, under: null, sunk: 0 };
    w.boats.push(b);
    // the oldest free boat makes room; pads stay
    const free = w.boats.filter(o => !o.pad && !o.held && o !== b);
    if (free.length >= MAX_BOATS) w.boats.splice(w.boats.indexOf(free[0]), 1);
    return b;
  }
  // a boat with words on it is larger, so they can be read
  const boatSize = b => b.label ? 1.4 : 1.1;
  const DECK = 19;
  const cargoOf = (w, b) => w.boats.find(o => o.under === b);
  const boatLevel = b => b.under ? 1 + boatLevel(b.under) : 0;
  // boats bump each other apart; a hard ram capsizes the one that was hit
  function boatContacts(w, dt) {
    const speed = b => b.held ? (b.x - b.px) / dt : b.vx;
    for (let i = 0; i < w.boats.length; i++) for (let j = i + 1; j < w.boats.length; j++) {
      const a = w.boats[i], b = w.boats[j];
      if (a.under || b.under || a.sunk || b.sunk || Math.abs(a.y - b.y) > 26) continue;
      const dx = b.x - a.x, side = dx < 0 ? -1 : 1, gap = 34 * (boatSize(a) + boatSize(b)) - Math.abs(dx), va = speed(a), vb = speed(b), k = (va - vb) * side;
      if (gap <= 0) continue;
      const above = a.held && a.y < b.y - 8 || b.held && b.y < a.y - 8;
      if (above && k < 620) continue;
      if (k > 620 && !a.pad && !b.pad) {
        const hit = a.held || (!b.held && Math.abs(va) > Math.abs(vb)) ? b : a, by = hit === a ? b : a;
        hit.sunk = dt; hit.vx = speed(by) * 0.4;
        by.vx *= 0.4;
        const cargo = cargoOf(w, hit);
        if (cargo) { cargo.under = null; cargo.vy = -260; }
        w.events.push({ type: 'splash', x: hit.x, y: hit.y - DRAFT });
        continue;
      }
      for (const [c, dir, other] of [[a, -side, b], [b, side, a]]) {
        if (c.held) continue;
        c.vx += dir * (gap * 14 * dt + Math.max(0, k) * (other.held ? 0.8 : 0.5));
      }
    }
  }

  // letters carry no volume: they fall, lie on the pile for a while, then sink
  const LETTER_LIFE = 16;
  function addLetter(w, ch, x, y, vx, vy) {
    if (w.letters.length >= MAX_LETTERS) w.letters.shift();
    const l = { ch, x, y, px: x, py: y, vx, vy, a: 0, va: vx / 90, age: 0, rest: false };
    w.letters.push(l);
    return l;
  }
  function letterStep(w, dt) {
    for (let i = w.letters.length - 1; i >= 0; i--) {
      const l = w.letters[i], wasY = l.y;
      l.px = l.x; l.py = l.y;
      l.age += dt;
      if (l.age > LETTER_LIFE) { w.letters.splice(i, 1); continue; }
      l.vy += G * 0.7 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.va * dt;
      // a resting letter keeps clear of its neighbours, so a line of text stays a line
      if (l.rest) for (const o of w.letters) {
        const gap = l.x - o.x;
        const room = 13 + ((gap > 0 ? l : o).lead || 0);
        if (o === l || !o.rest || Math.abs(gap) > room || Math.abs(l.y - o.y) > 20) continue;
        l.x += (gap > 0 || (gap === 0 && i > w.letters.indexOf(o)) ? 1 : -1) * (room - Math.abs(gap)) * 0.06;
      }
      wall(w, l, 6);
      const s = surfaceBelow(w, l.x, wasY - 6), line = groundY(s, l.x) - 4;
      // a letter nudged sideways stays down when the pile dips by a pixel or two
      l.rest = (l.y >= line && l.vy >= 0) || (l.rest && l.vy >= 0 && l.y > line - 4);
      if (!l.rest) continue;
      const slope = groundY(s, l.x + 6) - groundY(s, l.x - 6);
      l.y = line;
      // the bounce goes up, not on, so a thrown row lands where it was aimed
      if (l.vy > 160) l.vx *= 0.1;
      l.vy = l.vy > 160 ? l.vy * -0.28 : 0;
      // grips anything but a steep slope
      l.vx = l.vx * 0.9 + (Math.abs(slope) > 9 ? slope * 0.6 : 0);
      // settles upright along the slope, so words can still be read
      const lean = Math.atan2(slope, 12), turn = Math.round((l.a - lean) / (Math.PI * 2)) * Math.PI * 2 + lean;
      l.va *= 0.8;
      l.a += (turn - l.a) * 0.08;
    }
  }
  function nudge(w, x, y, vx, vy, reach) {
    for (const l of w.letters) {
      if (Math.hypot(l.x - x, l.y - y) > reach) continue;
      l.vx += vx * 0.3; l.vy -= 60 + Math.min(260, Math.hypot(vx, vy) * 0.25); l.va = vx / 40;
    }
  }
  function boatStep(w, b, dt) {
    if (b.held) return;
    const wasY = b.y;
    b.px = b.x; b.py = b.y;
    if (b.sunk) {
      // rolls over and goes down
      b.sunk += dt;
      b.vx *= 0.97; b.x += b.vx * dt; b.y += 6 * dt;
      b.tilt += (1.8 * Math.sign(b.vx || 1) - b.tilt) * 0.035;
      return;
    }
    if (b.under) {
      const u = b.under;
      if (!w.boats.includes(u) || u.sunk || (Math.abs(u.tilt) > 0.42 && !u.held)) { b.under = null; b.vy = -80; }
      else {
        b.x += (u.x - b.x) * 0.4; b.y = u.y - DECK * boatSize(u);
        b.vx = u.vx; b.vy = 0; b.wet = true;
        b.tilt += (u.tilt - b.tilt) * 0.2;
        return;
      }
    }
    // set down gently on another boat, it rides along, up to three high
    if (b.vy > 0 && b.vy < 700 && !b.pad) for (const o of w.boats) {
      const deck = o.y - DECK * boatSize(o);
      if (o === b || o.pad || o.sunk || cargoOf(w, o) || boatLevel(o) + (cargoOf(w, b) ? 1 : 0) > 1 || rootOf(o) === b) continue;
      if (Math.abs(b.x - o.x) < 22 * boatSize(o) && b.y > deck - 6 && b.y < deck + 9) {
        b.under = o; o.vy += 60;
        w.events.push({ type: 'stack', x: b.x, y: deck, r: 14, speed: 200 });
        return;
      }
    }
    let load = 0;
    for (let o = cargoOf(w, b); o; o = cargoOf(w, o)) load += 3;
    const s = surfaceBelow(w, b.x, wasY - DRAFT - 6), line = groundY(s, b.x) + DRAFT + load;
    // a drifting boat turns back at the rim; only a push sends it over
    if (s === w.surfaces[0] && b.wet && Math.abs(b.vx) < 130) {
      if (b.x < s.x0 + 48) b.vx += 90 * dt; else if (b.x > s.x1 - 48) b.vx -= 90 * dt;
    }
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
    if (b.y > s.y + DRAFT + load) { b.y = s.y + DRAFT + load; b.vy = 0; }
    const lean = b.wet ? Math.atan2(groundY(s, b.x + BOAT_HALF) - groundY(s, b.x - BOAT_HALF), BOAT_HALF * 2) : b.vx / 2000;
    b.tilt += (Math.max(-0.5, Math.min(0.5, lean)) - b.tilt) * 0.12;
  }

  function createWorld(W, H, box, opts) {
    return {
      W, H, slope: opts.slope, water: !!opts.water, rim: opts.rim, feel: Object.assign({}, FEEL, opts.feel), maxR: opts.maxR || MAX_R, boats: [], letters: [],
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
    for (const l of w.letters) {
      const onBox = surfaceBelow(w, l.x, l.y - 6) === top;
      l.x = l.px = onBox ? box.left + (l.x - top.x0) * (box.right - box.left) / (top.x1 - top.x0) : l.x * W / w.W;
      l.y += onBox ? box.top - top.y : H - 2 - floor.y;
      l.py = l.y;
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

  // the drawing stops growing at maxR; the volume does not, so nothing is left behind
  const radius = (w, vol) => Math.min(w.maxR, 8 + 0.24 * Math.sqrt(vol));
  function addClump(w, x, y, vol) {
    const c = { x, y, px: x, py: y, vx: 0, vy: 0, vol, r: radius(w, vol), held: false, level: 0, under: null, age: 0, squash: 0, ang: 0, rolling: true, dx: 0, dy: 0 };
    w.clumps.push(c);
    return c;
  }
  const clumpAt = (w, x, y) => {
    for (let i = w.clumps.length - 1; i >= 0; i--) {
      const c = w.clumps[i];
      if (Math.hypot(x - c.x, y - c.y) <= c.r + 6) return c;
    }
    return null;
  };
  const riderOf = (w, c) => w.clumps.find(o => o.under === c);
  function carried(c) {
    while (c.under) c = c.under;
    return c.held;
  }
  const rootOf = c => { while (c.under) c = c.under; return c; };
  function hold(c, x, y) {
    return Object.assign(c, { held: true, under: null, dx: c.x - x, dy: c.y - y, px: c.x, py: c.y });
  }
  // picks up the clump under the pointer with everything on it, or starts one from the pile
  function grab(w, x, y) {
    const hit = clumpAt(w, x, y);
    if (hit) return hold(hit, x, y);
    for (const s of w.surfaces) {
      if (x < s.x0 || x > s.x1) continue;
      const g = groundY(s, x);
      if (s.y - g < 3 || y < g - 12 || y > s.y + 4) continue;
      const got = take(s.pile, x - s.x0 - 9, x - s.x0 + 9, 2, 220);
      if (got <= 0) continue;
      const c = addClump(w, x, g - radius(w, got), got);
      c.held = true;
      return c;
    }
    return null;
  }
  // a clump dragged along a pile swallows what it passes over
  function gather(w, c, fromX, toX, pointerY) {
    if (riderOf(w, c)) return;
    const s = surfaceBelow(w, toX, pointerY - 40);
    if (pointerY < groundY(s, toX) - 2 * c.r - 14) return;
    const got = take(s.pile, fromX - s.x0, toX - s.x0, 2, Infinity);
    c.vol += got;
    c.r = radius(w, c.vol);
  }
  function release(w, c, vx, vy) {
    c.held = false;
    c.vx = Math.max(-2400, Math.min(2400, vx));
    c.vy = Math.max(-2400, Math.min(2400, vy));
    for (let o = riderOf(w, c); o; o = riderOf(w, o)) { o.vx = c.vx; o.vy = c.vy; }
    // let go gently above another clump, it is meant to land on it
    c.aim = null;
    if (Math.hypot(c.vx, c.vy) > 250) return;
    for (const o of w.clumps) if (canCatch(w, c, o) && (!c.aim || Math.abs(o.x - c.x) < Math.abs(c.aim.x - c.x))) c.aim = o;
  }
  const canCatch = (w, c, o) => rootOf(o) !== rootOf(c) && !carried(o) && o.level < 2 && !riderOf(w, o) && Math.abs(o.x - c.x) < c.r + o.r && c.y + c.r <= o.y && o.y - c.y < (c.r + o.r) * 3;
  function addBit(w, x, y, vx, vy, vol, big = 0) {
    if (w.bits.length >= MAX_BITS) {
      const s = surfaceBelow(w, x, y);
      deposit(s.pile, x - s.x0, vol);
      return;
    }
    w.bits.push({ x, y, px: x, py: y, vx, vy, vol, big, age: 0, spin: Math.random() * 8 });
  }
  function smash(w, c) {
    const i = w.clumps.indexOf(c);
    if (i < 0) return;
    w.clumps.splice(i, 1);
    const f = w.feel, n = Math.max(1, Math.min(60, Math.ceil(c.vol / BIT_VOL)));
    for (let k = 0; k < n; k++) {
      // pieces start all over the disc and keep part of the speed, so a throw bursts forwards
      const a = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()), v = f.burst * (0.15 + 0.85 * out * Math.random()), big = k < f.chunks ? c.r * (0.24 + Math.random() * 0.16) : 0;
      addBit(w, c.x + Math.cos(a) * c.r * out * 0.9, c.y + Math.sin(a) * c.r * out * 0.9,
        Math.cos(a) * v + c.vx * f.inherit, Math.sin(a) * v - f.lift * Math.random() * 1.6 + Math.min(0, c.vy) * f.inherit, c.vol / n, big);
    }
    for (const o of w.clumps) if (o.under === c) o.under = null;
    w.events.push({ type: 'smash', x: c.x, y: c.y, r: c.r, vx: c.vx });
  }

  function wall(w, o, r) {
    if (o.x < r) { o.x = r; o.vx = Math.abs(o.vx) * 0.5; }
    if (o.x > w.W - r) { o.x = w.W - r; o.vx = -Math.abs(o.vx) * 0.5; }
  }
  function step(w, dt) {
    const feel = w.feel;
    for (const s of w.surfaces) {
      if (w.water) waterStep(s.pile, dt);
      else {
        // a fresh heap slumps quickly; a gentle slope costs one pass
        const h = s.pile.h;
        let steep = 0;
        for (let i = 1; i < h.length; i++) steep = Math.max(steep, Math.abs(h[i] - h[i - 1]));
        for (let k = steep > w.slope * 1.6 ? 5 : 1; k > 0; k--) relax(s.pile, w.slope);
      }
    }
    if (w.water) spill(w, w.surfaces[0], dt);
    for (const b of w.boats) boatStep(w, b, dt);
    if (w.water) { boatContacts(w, dt); w.boats = w.boats.filter(b => b.sunk < 1.5); }
    letterStep(w, dt);

    for (let i = w.bits.length - 1; i >= 0; i--) {
      const b = w.bits[i], wasY = b.y;
      b.px = b.x; b.py = b.y;
      b.age += dt;
      b.vy += G * feel.drop * dt; b.vx *= feel.drag;
      // leaves and petals sail down from side to side
      if (feel.flutter) { b.vy *= feel.drag; b.vx += Math.cos(b.age * 3.2 + b.spin * 5) * feel.flutter * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      wall(w, b, 1);
      const s = surfaceBelow(w, b.x, wasY);
      if (b.vy > 0 && b.y >= groundY(s, b.x)) {
        // spread over a hand's width, so a smash leaves a mound and not a spike
        for (const k of [-24, -12, 0, 12, 24]) deposit(s.pile, b.x - s.x0 + (w.water ? 0 : k), b.vol / 5);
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
      if (c.held) { c.level = 0; c.vy = 0; continue; }
      if (c.under && carried(c)) {
        // rides on the clump below with a little lag; pulled too far, it falls off
        const u = c.under;
        c.px = c.x; c.py = c.y;
        c.x += (u.x - c.x) * 0.35;
        c.y = u.y - u.r * 0.75 - c.r;
        c.vx = (c.x - c.px) / dt; c.vy = 0;
        c.level = u.level + 1;
        if (Math.abs(c.x - u.x) > (c.r + u.r) * 0.6) c.under = null;
        continue;
      }
      const wasBottom = c.y + c.r;
      if (c.aim && !(w.clumps.includes(c.aim) && canCatch(w, c, c.aim))) c.aim = null;
      c.px = c.x; c.py = c.y;
      c.vy += G * feel.gravity * dt;
      c.vx *= 1 - feel.air * dt; c.vy *= 1 - feel.air * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.aim) { c.vx *= 0.9; c.x += (c.aim.x - c.x) * 0.08; }
      if ((c.x < c.r || c.x > w.W - c.r) && Math.abs(c.vx) > feel.smash) smashed.add(c);
      wall(w, c, c.r);

      let support = groundY(surfaceBelow(w, c.x, wasBottom - 6), c.x) + 3, under = null;
      for (const o of w.clumps) {
        if (o === c || smashed.has(o) || carried(o)) continue;
        const dx = c.x - o.x, reach = (c.r + o.r) * 0.6;
        const speed = Math.hypot(c.vx - o.vx, c.vy - o.vy);
        if (speed > feel.smash && Math.hypot(dx, c.y - o.y) < c.r + o.r) { smashed.add(c); smashed.add(o); break; }
        const restY = o.y - o.r * 0.75;
        if (Math.abs(dx) < reach && wasBottom <= o.y && restY < support) {
          if (o.level >= 2) { c.vx += (dx < 0 ? -1 : 1) * 40; continue; }
          support = restY; under = o;
        }
      }
      if (c.y + c.r >= support) {
        const hit = c.vy - (under ? under.vy : 0);
        if (hit > feel.smash) { smashed.add(c); if (under) smashed.add(under); }
        else if (hit > 120) {
          c.squash = Math.min(0.25, hit / 2500);
          w.events.push({ type: under && c.under !== under ? 'stack' : 'land', x: c.x, y: support, r: c.r, speed: hit });
        }
        c.y = support - c.r;
        c.vy = under ? under.vy : hit > 160 && !riderOf(w, c) ? -hit * feel.bounce : 0;
        if (under) {
          // friction keeps a figure together, and it settles straight
          c.vx = under.vx + (c.vx - under.vx) * 0.6;
          if (c.under === under) c.x += (under.x - c.x) * 0.02;
        } else {
          c.vx *= riderOf(w, c) ? 0.9 : feel.grip;
          // a slow roll stops instead of creeping on
          c.vx -= Math.sign(c.vx) * Math.min(Math.abs(c.vx), 60 * dt);
        }
        c.under = under;
      } else if (c.y + c.r < support - 2) {
        c.under = null;
      }
      c.level = c.under ? c.under.level + 1 : 0;
      if (!c.level) c.ang += (c.x - c.px) / c.r;
    }
    contacts(w, dt, smashed);
    for (const c of smashed) smash(w, c);
  }
  // sideways meetings: push apart, knock over, or break
  function contacts(w, dt, smashed) {
    const list = w.clumps, limit = w.feel.smash;
    const speed = c => c.held ? [(c.x - c.px) / dt, (c.y - c.py) / dt] : [c.vx, c.vy];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, room = (a.r + b.r) * 0.97, d = Math.hypot(dx, dy);
      if (d >= room || smashed.has(a) || smashed.has(b) || rootOf(a) === rootOf(b) || a.aim === b || b.aim === a) continue;
      const handA = carried(a), handB = carried(b), upper = dy > 0 ? a : b, lower = upper === a ? b : a;
      // being set down on top is not a collision
      if (Math.abs(dx) < (a.r + b.r) * 0.6 && upper.y < lower.y - lower.r * 0.5) continue;
      const [ax, ay] = speed(a), [bx, by] = speed(b), closing = ((ax - bx) * dx + (ay - by) * dy) / (d || 1), side = dx < 0 ? -1 : 1;
      // a held clump on its way up and over is about to be stacked, so it does not shove
      if ((handA || handB) && upper === (handA ? a : b) && upper.y + upper.r < lower.y + lower.r * 0.7 && closing < limit * 0.4) continue;
      if (closing > limit) {
        // what is in the hand survives the blow
        for (const [c, safe, v] of [[a, handA, bx], [b, handB, ax]]) if (!safe) { c.vx = c.vx * 0.5 + v * 0.7; smashed.add(c); }
        continue;
      }
      const over = room - d, k = Math.max(0, (ax - bx) * side);
      for (const [c, safe, dir, other] of [[a, handA, -side, handB], [b, handB, side, handA]]) {
        if (safe) continue;
        c.x += dir * over * (other ? 0.5 : 0.2);
        c.vx = Math.max(-700, Math.min(700, c.vx + dir * k * (other ? 0.9 : 0.6)));
        if (k < limit * 0.4) continue;
        // a firm knock takes the figure apart without breaking it
        const loose = c.under ? c : riderOf(w, c);
        if (loose) { loose.under = null; loose.vy = -190; loose.vx += loose === c ? 0 : -dir * 70; }
      }
    }
  }

  // plain data for storage: flying pieces are landed first, supports become indexes
  function pack(w) {
    const heights = w.surfaces.map(s => Array.from(s.pile.h));
    const flat = w.surfaces.map((s, i) => ({ h: heights[i] }));
    for (const b of w.bits) {
      const i = w.surfaces.indexOf(surfaceBelow(w, b.x, b.y));
      deposit(flat[i], b.x - w.surfaces[i].x0, b.vol);
    }
    const [top] = w.surfaces;
    return {
      W: w.W, H: w.H, box: { left: top.x0, right: top.x1, top: top.y },
      heights: heights.map(h => h.map(v => Math.round(v * 100) / 100)),
      clumps: w.clumps.map(c => ({ x: c.x, y: c.y, vol: c.vol, ang: c.ang, level: c.level, under: w.clumps.indexOf(c.under) })),
      boats: w.boats.map(b => ({ x: b.x, y: b.y, pad: b.pad, label: b.label, under: w.boats.indexOf(b.under) })),
    };
  }
  function unpack(d, W, H, box, opts) {
    const w = createWorld(d.W, d.H, d.box, opts);
    w.surfaces.forEach((s, i) => {
      if (d.heights[i].length !== s.pile.h.length) throw new Error('saved pile does not fit');
      s.pile.h.set(d.heights[i].map(v => (v >= 0 ? v : 0)));
    });
    for (const c of d.clumps) Object.assign(addClump(w, c.x, c.y, c.vol), { ang: c.ang, level: c.level });
    d.clumps.forEach((c, i) => { w.clumps[i].under = w.clumps[c.under] || null; });
    for (const b of d.boats) Object.assign(addBoat(w, b.x, b.y), { pad: b.pad, label: b.label });
    d.boats.forEach((b, i) => { if (w.boats[i]) w.boats[i].under = w.boats[b.under] || null; });
    resize(w, W, H, box);
    // one bad number would spread through the whole pile
    const numbers = w.clumps.flatMap(c => [c.x, c.y, c.r, c.vol, c.ang, c.level]).concat(w.boats.flatMap(b => [b.x, b.y]));
    if (!numbers.every(Number.isFinite) || w.surfaces.some(s => !s.pile.h.every(Number.isFinite))) throw new Error('saved pile is damaged');
    return w;
  }

  const api = { G, boatSize, LETTER_LIFE, addLetter, nudge, clumpAt, riderOf, rootOf, hold, cargoOf, pack, unpack, CELL, MAX_R, DRAFT, splash, addBoat, createPile, volume, deposit, take, relax, createWorld, resize, groundY, surfaceBelow, total, addClump, grab, gather, release, addBit, smash, step };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Sim = api;
})(this);
