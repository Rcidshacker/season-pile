// Input, memory, animation and drawing.
(function () {
  const { TAU, dot, oval, line } = Art;
  const $ = id => document.getElementById(id);
  const back = $('back').getContext('2d'), front = $('front').getContext('2d'), text = $('text'), boxEl = $('box');
  const DT = 1 / 120, STORE = 'season-pile-2', FONT = '600 19px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const many = n => calm ? Math.ceil(n * 0.35) : n;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  let W, H, dpr, sharp = 2, world, season, scene, boxBottom = 0, titleBox = null, taught = false, freeze = 0, bare = 0, lonely = 0;
  let now = 0, acc = 0, last = 0, grow = 1, shake = 0, wind = 0, gust = 0, nextGust = 6, lastPuff = 0;
  let drag = null;
  const worlds = {}, ptr = { x: -999, y: -999, vx: 0, vy: 0, t: 0, moved: -99 };

  // falling pieces live in fixed arrays: nothing is created while they fall
  const MAX_FALL = 260, NEAR = 3;
  const fx = new Float32Array(MAX_FALL), fy = new Float32Array(MAX_FALL), fpy = new Float32Array(MAX_FALL), fvx = new Float32Array(MAX_FALL),
    fvy = new Float32Array(MAX_FALL), fspeed = new Float32Array(MAX_FALL), fphase = new Float32Array(MAX_FALL);
  const puffs = [], rings = [], jitter = Array.from({ length: 512 }, () => Math.random());

  const say = (kind, strength) => window.Sound && Sound.play(kind, season.name, strength);

  // ---- layout and scenes ----
  function boxRect() {
    const r = boxEl.getBoundingClientRect();
    boxBottom = r.bottom;
    const t = document.createRange();
    t.selectNodeContents($('title'));
    titleBox = t.getBoundingClientRect();
    return { left: r.left + 4, right: r.right - 4, top: r.top + 3 };
  }
  function paintScene(s, only) {
    const art = Scenery[s.key], w = innerWidth + 48, h = innerHeight + 24;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h)));
    let el = s.scene;
    if (!el) {
      el = s.scene = document.createElement('div');
      el.className = 'scene';
      el.append(document.createElement('canvas'), document.createElement('canvas'));
      $('scenes').append(el);
    }
    ['far', 'near'].forEach((layer, i) => {
      if (only !== undefined && only !== i) return;
      const c = el.children[i];
      c.width = w * scale; c.height = h * scale;
      const g = c.getContext('2d');
      g.scale(scale, scale);
      const spots = art[layer](g, w, h, clamp(Math.min(w / 1500, h / 850), 0.55, 1.6));
      if (spots) s.spots = spots;
    });
    if (only !== 0) s.painted = innerWidth + 'x' + innerHeight;
  }
  const fresh = s => s.painted === innerWidth + 'x' + innerHeight;
  // the other scenes are painted one by one while nothing else is happening
  let idle = 0;
  function paintRest(wait = 350) {
    clearTimeout(idle);
    idle = setTimeout(() => {
      const s = SEASONS.find(o => !fresh(o));
      if (!s) return;
      if (drag) return paintRest();
      // in small steps, so no frame waits long: the maps first, then one layer at a time
      const size = innerWidth + 'x' + innerHeight;
      if (Surface.ahead.length) { Surface.ahead.shift()(); return paintRest(30); }
      if (!s.sprites) { s.build(); return paintRest(60); }
      if (s.begun !== size) { paintScene(s, 0); s.begun = size; return paintRest(120); }
      paintScene(s, 1);
      // shown for a moment, all but invisible, so its first real showing has nothing left to load
      s.scene.classList.add('warm');
      setTimeout(() => s.scene.classList.remove('warm'), 200);
      paintRest();
    }, wait);
  }
  let repaint = 0;
  function resize() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(sharp, devicePixelRatio || 1);
    for (const g of [back, front]) { g.canvas.width = W * dpr; g.canvas.height = H * dpr; }
    if (!season) return;
    Sim.resize(world, W, H, boxRect());
    clearTimeout(repaint);
    repaint = setTimeout(() => { if (!fresh(season)) paintScene(season); paintRest(); }, 160);
  }

  // ---- worlds ----
  const options = s => ({ slope: s.slope, water: s.water, rim: s.depth, feel: s.feel, maxR: clamp(Math.min(W, H) * 0.06, 34, 62) });
  function newWorld(s) {
    const w = Sim.createWorld(W, H, boxRect(), options(s));
    if (s.water) {
      for (const f of w.surfaces) f.pile.h.fill(s.depth * 0.85);
      const [box] = w.surfaces, up = Sim.DRAFT - s.depth * 0.85;
      Sim.addBoat(w, box.x0 + (box.x1 - box.x0) * 0.62, box.y + up);
      Sim.addBoat(w, W * 0.72, H - 2 + up);
      Sim.addBoat(w, W * 0.3, H - 2 + up).pad = true;
      return w;
    }
    for (const f of w.surfaces) {
      const h = f.pile.h, seed = Math.random() * 9;
      for (let i = 0; i < h.length; i++) h[i] = s.depth * (0.78 + 0.16 * Math.sin(i * 0.07 + seed) + 0.09 * Math.sin(i * 0.19 + seed * 2) + 0.05 * Math.sin(i * 0.43));
    }
    return w;
  }
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* storage blocked or damaged: start fresh */ }
  function openWorld(s) {
    if (worlds[s.key]) { Sim.resize(worlds[s.key], W, H, boxRect()); return worlds[s.key]; }
    try {
      if (saved.worlds && saved.worlds[s.key]) return Sim.unpack(saved.worlds[s.key], W, H, boxRect(), options(s));
    } catch { /* an unreadable save is replaced by a new pile */ }
    return newWorld(s);
  }
  function save() {
    const all = Object.assign({}, saved.worlds);
    for (const key in worlds) all[key] = Sim.pack(worlds[key]);
    try { localStorage.setItem(STORE, JSON.stringify({ season: season.key, worlds: all })); } catch { /* full or blocked: play on unsaved */ }
  }

  function setSeason(next) {
    if (next === season) return;
    const first = !season;
    letGo(0, 0);
    if (!first) {
      // the old material blows away
      for (const s of world.surfaces) for (let i = 0; i < s.pile.h.length; i += calm ? 24 : 7) {
        if (s.pile.h[i] > 4) puff(s.x0 + i * Sim.CELL, s.y - s.pile.h[i], rand(200, 700), rand(-330, -60), season);
      }
      season.scene.classList.remove('on');
    }
    season = next;
    season.build();
    if (!fresh(season)) paintScene(season);
    season.scene.getBoundingClientRect(); // settle the starting opacity so it fades in
    season.scene.classList.add('on');
    scene = season.scene;
    for (const k in season.css) document.documentElement.style.setProperty('--' + k, season.css[k]);
    // the heading changes the layout, so set it before measuring the box
    $('title').textContent = season.title;
    text.placeholder = season.hint;
    world = worlds[season.key] = openWorld(season);
    world.events.length = rings.length = 0;
    grow = first || calm ? 1 : 0;
    for (let i = 0; i < MAX_FALL; i++) seedFaller(i, true);
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.textContent === season.name);
    if (window.Sound) Sound.season(season.name);
    paintRest();
  }

  // ---- loose decoration ----
  function seedFaller(i, anywhere) {
    const [box] = world.surfaces;
    // the emptier the box, the more of the near pieces head for it
    fx[i] = !anywhere && i % NEAR === 0 && Math.random() < bare * 0.6 ? rand(box.x0, box.x1) : Math.random() * (W + 100) - 50;
    fy[i] = fpy[i] = anywhere ? Math.random() * H : rand(-80, -20);
    fvx[i] = fvy[i] = 0;
    fspeed[i] = rand(0.6, 1.4);
    fphase[i] = Math.random() * TAU;
  }
  function puff(x, y, vx, vy, from, soft) {
    if (puffs.length < 420) puffs.push({ x, y, vx, vy, life: 1.2, from: from || season, soft: soft || 0, i: Math.floor(Math.random() * 64) });
  }
  function dust(x, y, r, n) {
    for (let i = 0; i < many(n); i++) puff(x + rand(-r, r), y + rand(-r, r) * 0.5, rand(-150, 150), rand(-110, 10), season, rand(0.5, 1.2) * r);
  }

  // ---- input ----
  function pileAt(x, y) {
    for (const s of world.surfaces) {
      const g = Sim.groundY(s, x);
      if (x >= s.x0 && x <= s.x1 && y <= s.y + 4 && y >= g - 12 && s.y - g >= 3) return s;
    }
    return null;
  }
  // in a stack, the hull nearest the pointer wins
  const boatAt = (x, y) => world.boats.filter(b => { const k = Sim.boatSize(b); return !b.sunk && Math.abs(x - b.x) <= 33 * k && y >= b.y - (b.pad ? 26 : 44 * k) && y <= b.y + 10; })
    .sort((a, b) => Math.abs(a.y - 12 - y) - Math.abs(b.y - 12 - y))[0];
  const touchable = (x, y) => boatAt(x, y) || Sim.clumpAt(world, x, y) || pileAt(x, y);

  addEventListener('pointerdown', e => {
    if (e.button || drag || e.target.closest('button')) return;
    const x = e.clientX, y = e.clientY, d = { id: e.pointerId, x, y, x0: x, y0: y, t: e.timeStamp, vx: 0, vy: 0 };
    const boat = boatAt(x, y), clump = Sim.clumpAt(world, x, y);
    if (boat) Object.assign(d, { kind: 'boat', boat, dx: boat.x - x, dy: boat.y - y });
    else if (clump) {
      Object.assign(d, { kind: 'clump', waiting: clump });
      // a moving ball is caught at once; one at rest waits, because a click is a poke
      if (!clump.under && Math.hypot(clump.vx, clump.vy) > 90) { d.c = Sim.hold(clump, x, y); d.rows = !!Sim.riderOf(world, clump); }
    }
    else if (pileAt(x, y)) d.kind = season.water ? 'wake' : 'clump';
    else if (e.target === text) return;
    else { d.kind = 'swipe'; text.blur(); }
    // keeps the press from moving the text cursor or starting a selection
    e.preventDefault();
    drag = d;
    if (d.kind !== 'swipe') document.body.style.cursor = 'grabbing';
  });
  addEventListener('pointermove', e => {
    const x = e.clientX, y = e.clientY, dt = Math.max(0.008, (e.timeStamp - ptr.t) / 1000);
    if (dt < 0.2) { ptr.vx += ((x - ptr.x) / dt - ptr.vx) * 0.4; ptr.vy += ((y - ptr.y) / dt - ptr.vy) * 0.4; } else ptr.vx = ptr.vy = 0;
    ptr.x = x; ptr.y = y; ptr.t = e.timeStamp; ptr.moved = now;
    const d = drag;
    if (!d) {
      document.body.style.cursor = e.target !== text && !e.target.closest('button') && touchable(x, y) ? 'grab' : '';
      if (season.loose && Math.abs(ptr.vx) > 900) breeze(x, y);
      Sim.nudge(world, x, y, ptr.vx * 0.2, 0, Math.abs(ptr.vx) > 700 ? 22 : 0);
      return;
    }
    if (e.pointerId !== d.id) return;
    const step = Math.max(0.008, (e.timeStamp - d.t) / 1000);
    d.vx += ((x - d.x) / step - d.vx) * 0.5;
    d.vy += ((y - d.y) / step - d.vy) * 0.5;
    if (d.kind === 'clump') {
      if (!d.c) {
        // a clump is only taken once the pointer really moves; a click is a poke
        if (Math.hypot(x - d.x0, y - d.y0) < 4) return;
        d.c = d.waiting ? world.clumps.includes(d.waiting) && Sim.hold(d.waiting, d.x0, d.y0) : Sim.grab(world, d.x0, d.y0);
        if (!d.c) { drag = null; return; }
        d.rows = !!Sim.riderOf(world, d.c);
      }
      if (!world.clumps.includes(d.c)) { drag = null; return; }
      const before = d.c.vol;
      Sim.gather(world, d.c, d.x, x, y);
      const got = d.c.vol - before;
      if (got > 12) {
        say('gather', Math.min(1, got / 400));
        if (Math.random() < 0.6) puff(x, d.c.y + d.c.r, -Math.sign(x - d.x) * rand(20, 140), rand(-150, -40));
      }
      Sim.nudge(world, d.c.x, d.c.y + d.c.r * 0.5, d.vx, d.vy, d.c.r + 14);
    } else if (d.kind === 'boat') {
      if (Math.hypot(x - d.x0, y - d.y0) >= 4 && !d.boat.sunk) Object.assign(d.boat, { held: true, under: null });
    } else if (d.kind === 'wake') {
      const s = pileAt(x, y);
      if (s) { Sim.splash(s.pile, x - s.x0, clamp((x - d.x) * 70, -1100, 1100), 250); if (Math.abs(d.vx) > 250) say('splash', 0.1); }
      if (Math.hypot(d.vx, d.vy) > 900) scatter(d.x, d.y, x, y, d.vx);
    } else if (Math.hypot(d.vx, d.vy) > 600) {
      scatter(d.x, d.y, x, y, d.vx);
      Sim.nudge(world, x, y, d.vx, d.vy, 26);
      // a fast swipe goes through figures too
      if (Math.hypot(d.vx, d.vy) > 1100) for (let i = 0; i <= 8; i++) {
        const hit = Sim.clumpAt(world, d.x + (x - d.x) * i / 8, d.y + (y - d.y) * i / 8);
        if (hit) { hit.vx = clamp(d.vx, -1600, 1600) * 0.7; hit.vy = clamp(d.vy, -1200, 0) * 0.5; Sim.smash(world, hit); }
      }
    }
    d.x = x; d.y = y; d.t = e.timeStamp;
  });
  function letGo(vx, vy) {
    const d = drag;
    if (!d) return;
    drag = null;
    document.body.style.cursor = '';
    if (d.boat && d.boat.held && !d.boat.sunk) Object.assign(d.boat, { held: false, vx: clamp(vx, -2400, 2400), vy: clamp(vy, -2400, 2400) });
    if (d.c && world.clumps.includes(d.c)) Sim.release(world, d.c, vx, vy);
  }
  function pointerEnd(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, stale = e.timeStamp - d.t > 90 || e.type === 'pointercancel';
    letGo(stale ? 0 : d.vx, stale ? 0 : d.vy);
    if (Math.hypot(d.x - d.x0, d.y - d.y0) < 4 && e.type === 'pointerup') {
      if (d.kind === 'clump' && d.waiting && !d.c) poke(d.waiting);
      if (d.kind === 'boat') { d.boat.vy -= 260; d.boat.wet = false; ripple(d.boat.x, d.boat.y, 40); say('splash', 0.2); if (d.boat.pad) frogHop(); }
      if (d.kind === 'wake') { const s = pileAt(d.x, d.y); if (s) { Sim.splash(s.pile, d.x - s.x0, 0, 420); ripple(d.x, Sim.groundY(s, d.x), 34); say('splash', 0.2); } }
    }
    if (e.pointerType === 'touch') ptr.x = ptr.y = -999;
  }
  addEventListener('pointerup', pointerEnd);
  addEventListener('pointercancel', pointerEnd);
  addEventListener('blur', () => letGo(0, 0));

  const rootOf = Sim.rootOf;
  const isFigure = c => c.level > 0 || !!Sim.riderOf(world, c);
  function poke(c) {
    rootOf(c).poked = now;
    say(isFigure(c) ? 'poke' : 'land', 0.3);
  }
  function scatter(fromX, fromY, toX, toY, vx) {
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / 9));
    let any = 0;
    for (let i = 0; i <= steps; i++) {
      const x = fromX + (toX - fromX) * i / steps, s = pileAt(x, fromY + (toY - fromY) * i / steps);
      if (!s) continue;
      const got = Sim.take(s.pile, x - s.x0 - 5, x - s.x0 + 5, 2, 70);
      if (got <= 0) continue;
      any++;
      Sim.addBit(world, x, Sim.groundY(s, x) - 4, vx * 0.2 + rand(-80, 80), rand(-430, -150), got);
    }
    if (any) say(season.water ? 'splash' : 'gather', 0.6);
  }
  // waving over a loose pile lifts a piece or two
  function breeze(x, y) {
    if (now - lastPuff < 0.03) return;
    const s = pileAt(x, y + 34) || pileAt(x, y);
    if (!s) return;
    lastPuff = now;
    const got = Sim.take(s.pile, x - s.x0 - 3, x - s.x0 + 3, 4, 26);
    if (got > 0) Sim.addBit(world, x, Sim.groundY(s, x) - 4, ptr.vx * 0.16, rand(-320, -120), got);
  }
  function ripple(x, y, size) { if (rings.length < 60) rings.push({ x, y, age: 0, size }); }

  // ---- words ----
  text.addEventListener('input', () => {
    if (now - lastPuff < 0.08) return;
    lastPuff = now;
    const s = world.surfaces[0], x = rand(s.x0 + 10, s.x1 - 10), got = Sim.take(s.pile, x - s.x0 - 6, x - s.x0 + 6, 3, 50);
    for (let i = 0; got > 0 && i < 3; i++) Sim.addBit(world, x, Sim.groundY(s, x) - 3, rand(-60, 60), rand(-240, -120), got / 3);
    say('puff');
  });
  // whole characters, so joined scripts and emoji are not cut apart
  const letters = s => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].map(p => p.segment) : Array.from(s);
  function send() {
    if (season.water) { launchBoat(text.value.trim()); return clearText(text.value.length); }
    const [box] = world.surfaces, fits = Math.floor((box.x1 - box.x0 - 40) / 13.5), all = letters(text.value.slice(0, 1500));
    // one row lands at a time, whole words where possible; the rest waits in the box for the next Enter
    let end = 0, used = 0, cut = 0;
    for (; end < all.length; end++) {
      const blank = !all[end].trim();
      if (blank && used) cut = end + 1;
      if (!blank && ++used + 0.7 * all.slice(0, end).filter(ch => !ch.trim()).length > fits) break;
    }
    if (end < all.length) end = cut || Math.max(1, end);
    text.scrollTop = 0;
    // a hidden copy of the text tells where every character is
    const mirror = $('mirror'), view = text.getBoundingClientRect(), nodes = all.slice(0, end).map(ch => { const n = document.createElement('span'); n.textContent = ch; return n; });
    mirror.replaceChildren(...nodes);
    const row = [];
    let at = 0;
    nodes.forEach((n, i) => {
      if (!all[i].trim()) return;
      const r = n.getBoundingClientRect(), lead = i && !all[i - 1].trim() && row.length ? 9 : 0;
      at += row.length ? 13 + lead : 0;
      row.push([all[i], r.left + r.width / 2, Math.min(r.top + r.height / 2, view.bottom), lead, at]);
    });
    mirror.replaceChildren();
    // the previous message makes way
    for (const l of world.letters) l.age = Math.max(l.age, Sim.LETTER_LIFE - 0.5);
    // each letter is thrown to its own place in the row
    for (const [ch, x, y, lead, place] of row) {
      const goal = (box.x0 + box.x1) / 2 - at / 2 + place, rise = Math.max(20, y - Sim.groundY(box, goal)) + rand(70, 95), g = Sim.G * 0.7;
      const vy = -Math.sqrt(2 * g * rise), time = -vy / g + Math.sqrt(2 * Math.max(0, rise - (y - Sim.groundY(box, goal))) / g);
      Sim.addLetter(world, ch, x, y, (goal - x) / time, vy).lead = lead;
    }
    say('enter');
    clearText(all.slice(0, end).join('').length);
  }
  // removed the way typing would, so Ctrl+Z brings it back
  function clearText(length) {
    const rest = text.value.slice(length);
    text.focus(); text.setSelectionRange(0, length);
    if (!document.execCommand('delete') || text.value !== rest) text.value = rest;
    text.setSelectionRange(rest.length, rest.length);
  }
  function launchBoat(words) {
    const [s] = world.surfaces, b = Sim.addBoat(world, (s.x0 + s.x1) / 2 + rand(-60, 60), s.y - 30);
    Object.assign(b, { vx: rand(-150, 150), vy: -820, born: now, label: letters(words).slice(0, 13).join('') + (letters(words).length > 13 ? '…' : '') });
    ripple(b.x, s.y - 20, 60);
    say('fold');
  }
  text.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (text.value.trim()) send();
  });
  addEventListener('keydown', e => {
    if (e.target !== text && !e.ctrlKey && !e.metaKey && !e.altKey && SEASONS[e.key - 1]) setSeason(SEASONS[e.key - 1]);
  });

  // ---- the frog ----
  function frogHop() {
    const f = world.frog;
    if (!f || f.t < 1) return;
    const near = world.boats.filter(b => b !== f.on && b.wet && !b.sunk && !Sim.cargoOf(world, b) && Math.abs(b.y - f.on.y) < 60 && Math.abs(b.x - f.on.x) < 460);
    f.from = { x: f.on.x, y: f.on.y };
    f.on = near.length && Math.random() < 0.75 ? near[Math.floor(Math.random() * near.length)] : f.on;
    f.t = 0; f.next = now + rand(5, 11);
    say('croak');
  }
  function stepFrog() {
    const pad = world.boats.find(b => b.pad);
    if (!pad) return;
    const f = world.frog || (world.frog = { on: pad, from: pad, t: 1, next: now + 4 });
    if (!world.boats.includes(f.on) || f.on.sunk || Sim.cargoOf(world, f.on)) { if (f.t >= 1) { f.from = { x: f.on.x, y: f.on.y }; f.t = 0; } f.on = pad; }
    if (f.t < 1) {
      f.t = Math.min(1, f.t + DT / 0.6);
      if (f.t === 1) { f.on.vy += 130; ripple(f.on.x, f.on.y - 4, 34); }
    } else if (now > f.next) frogHop();
  }

  // the box is never left without a boat for long
  function refloat() {
    const [box] = world.surfaces;
    lonely = drag || world.boats.some(b => !b.pad && !b.sunk && b.y < box.y + 20 && b.x > box.x0 && b.x < box.x1) ? 0 : lonely + DT;
    if (lonely > 4) { lonely = 0; launchBoat(''); }
  }

  // ---- update ----
  function holdThings() {
    const d = drag;
    if (!d) return;
    const [box] = world.surfaces;
    if (d.kind === 'clump' && d.c) {
      const c = d.c, tx = clamp(d.x + (d.rows ? c.dx : 0), c.r, W - c.r), py = d.y + (d.rows ? c.dy : 0);
      const ground = Sim.groundY(Sim.surfaceBelow(world, tx, py - 40), tx) - c.r + 2;
      c.px = c.x; c.py = c.y;
      // a little lag gives it weight and hides uneven pointer events
      c.x += (tx - c.x) * 0.32;
      const ty = Math.min(py, ground);
      c.y += (ty - c.y) * 0.32;
      if (c.y > ground - 2 && !d.rows) c.ang += (c.x - c.px) / c.r;
    } else if (d.kind === 'boat' && d.boat.held) {
      const b = d.boat;
      b.px = b.x; b.py = b.y;
      b.x += (clamp(d.x + d.dx, 22, W - 22) - b.x) * 0.32;
      let ty = Math.min(d.y + d.dy, H - 2);
      // cannot be pushed down through the box
      if (b.x >= box.x0 && b.x <= box.x1 && b.py <= box.y + 8) ty = Math.min(ty, box.y);
      b.y += (ty - b.y) * 0.32;
      b.tilt += (clamp((b.x - b.px) / DT / 2600, -0.6, 0.6) - b.tilt) * 0.1;
    }
  }
  // a swept surface fills again in about a minute on any screen, and a full one stops growing
  function settle(s, x, ground, count, speed) {
    const lack = clamp(1 - (s.y - ground) / season.depth, 0, 1);
    if (!lack) return;
    const each = season.depth * (W + 100) * (H + 50) / (34 * count / NEAR * 72 * speed) * lack;
    for (let k = -3; k <= 3; k++) Sim.deposit(s.pile, x - s.x0 + k * 14, Math.min(260, each) / 7);
  }
  function stepFallers() {
    const [box, floor] = world.surfaces, count = many(season.fall), push = wind * season.sway * 2.2, speed = season.speed || 1;
    const blowing = !calm && now - ptr.moved < 0.1 && Math.hypot(ptr.vx, ptr.vy) > 250;
    for (let i = 0; i < count; i++) {
      const near = i % NEAR === 0, fell = fspeed[i] * (near ? 72 : 36) * speed * DT;
      fpy[i] = fy[i];
      if (blowing && near) {
        const dx = fx[i] - ptr.x, dy = fy[i] - ptr.y, q = dx * dx + dy * dy;
        if (q < 16900) { const k = (1 - q / 16900) * 0.05; fvx[i] += ptr.vx * k; fvy[i] += ptr.vy * k; }
      }
      fvx[i] *= 0.975; fvy[i] *= 0.975;
      fy[i] += fell + fvy[i] * DT;
      fx[i] += (push * (near ? 1 : 0.5) + Math.sin(now * 1.3 * fspeed[i] + fphase[i]) * season.sway + fvx[i]) * DT + fell * (season.lean || 0);
      if (fx[i] < -60) fx[i] += W + 120; else if (fx[i] > W + 60) fx[i] -= W + 120;
      if (near) {
        const s = fpy[i] <= box.y && fy[i] >= box.y - 70 && fx[i] >= box.x0 && fx[i] <= box.x1 ? box : floor, ground = Sim.groundY(s, fx[i]);
        if (fy[i] >= ground) {
          // the box fills a little past its rim in the rain, so that it drips
          if (!season.water) settle(s, fx[i], ground, count, speed);
          else if (s.y - ground < season.depth * (s === box ? 1.15 : 1.3)) Sim.deposit(s.pile, fx[i] - s.x0, season.fallSize * season.fallSize);
          if (season.water) { Sim.splash(s.pile, fx[i] - s.x0, 0, 26); if (rings.length < many(40)) ripple(fx[i], ground, 12); }
          seedFaller(i, false);
        }
      }
      if (fy[i] > H + 20 || fy[i] < -200) seedFaller(i, false);
    }
    // box drips never stop, so the floor drains whatever is above its limit
    if (season.water) {
      const h = floor.pile.h, over = Sim.volume(floor.pile) / (h.length * Sim.CELL) - season.depth * 1.3;
      if (over > 0) for (let i = 0; i < h.length; i++) h[i] = Math.max(0, h[i] - over * DT);
    }
  }
  function update() {
    now += DT;
    grow = Math.min(1, grow + DT / 0.8);
    shake *= 0.93;
    if (!calm) {
      if (now > nextGust) { gust = rand(-1, 1) < -0.4 ? -1 : 1; nextGust = now + rand(7, 15); }
      gust *= 0.9925;
      wind += (Math.sin(now * 0.23) * 0.3 + gust - wind) * 0.02;
    }
    holdThings();
    Sim.step(world, DT);
    if (season.water) { stepFrog(); refloat(); }
    bare = season.water ? 0 : clamp(1 - Sim.volume(world.surfaces[0].pile) / ((world.surfaces[0].x1 - world.surfaces[0].x0) * season.depth * 0.7), 0, 1);
    for (const ev of world.events.splice(0)) {
      if (ev.type === 'smash') {
        dust(ev.x, ev.y, ev.r, 12);
        const { burst, lift, inherit } = world.feel;
        for (let i = 0; i < many(18); i++) puff(ev.x + rand(-0.6, 0.6) * ev.r, ev.y + rand(-0.6, 0.6) * ev.r, rand(-0.7, 0.7) * burst + ev.vx * inherit, rand(-0.7, 0.2) * burst - lift);
        // a held breath at the moment of impact
        if (!calm) { shake = Math.min(9, shake + ev.r * 0.2); if (ev.r > 16) freeze = 0.05; }
        say('smash', ev.r / 40);
      } else if (ev.type === 'splash') {
        ripple(ev.x, ev.y, 60);
        for (let i = 0; i < many(22); i++) puff(ev.x + rand(-14, 14), ev.y, rand(-260, 260), rand(-460, -140));
        say('splash', 0.7);
      } else {
        dust(ev.x, ev.y, ev.r * 0.6, 4);
        for (let i = 0; i < many(5); i++) puff(ev.x + rand(-ev.r, ev.r), ev.y, rand(-150, 150), rand(-160, -40));
        say(ev.type, Math.min(1, ev.speed / 800));
        if (ev.type === 'stack' && !season.water && !taught) { taught = true; text.placeholder = 'Now throw something at it.'; }
      }
    }
    stepFallers();
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].age += DT) > 0.6) { rings[i] = rings[rings.length - 1]; rings.pop(); }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= DT * (p.soft ? 1.8 : 1);
      if (p.soft) { p.vx *= 0.96; p.vy *= 0.96; } else { const f = p.from.water ? world.feel : Object.assign({ drop: 0.6, drag: 0.99 }, p.from.feel); p.vy += 1500 * f.drop * DT; p.vx *= f.drag; if (f.flutter) p.vy *= f.drag; }
      p.x += p.vx * DT; p.y += p.vy * DT;
      if (p.life <= 0 || p.y > H + 30) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); }
    }
  }

  // ---- drawing: piles ----
  function stamp(g, img, x, y, scale) {
    const w = img.width / 2 * scale, h = img.height / 2 * scale;
    g.drawImage(img, x - w / 2, y - h / 2, w, h);
  }
  // outline of a pile: `top` is height above the surface, `low` how far it hangs over the edge of the box
  const shapes = new WeakMap();
  function outline(s, k) {
    const h = s.pile.h, n = h.length, onBox = s === world.surfaces[0];
    let o = shapes.get(s.pile);
    if (!o) shapes.set(s.pile, o = { top: new Float32Array(n), low: new Float32Array(n) });
    const at = i => h[i < 0 ? 0 : i >= n ? n - 1 : i];
    let run = 0;
    for (let i = -8; i < 8; i++) run += at(i);
    for (let i = 0; i < n; i++) {
      run += at(i + 8) - at(i - 9 < -8 ? -8 : i - 9);
      const e = Math.min(i, n - 1 - i), round = onBox && e < 7 ? Math.sqrt((e + 0.4) / 7.4) : 1;
      const v = season.water ? h[i] : (at(i - 2) + at(i - 1) * 2 + h[i] * 3 + at(i + 1) * 2 + at(i + 2)) / 9;
      o.top[i] = v * round * k;
      o.low[i] = onBox && !season.water ? Math.min(13, run / 17 * 0.52) * (0.42 + 0.3 * Math.sin(i * 0.115 + 1) + 0.28 * Math.sin(i * 0.31)) * round * k + 1 : 2;
    }
    return o;
  }
  function trace(g, s, o, ox, oy, inset, close) {
    const n = o.top.length, x = i => Math.min(s.x1, s.x0 + (i + 0.5) * Sim.CELL) - ox, y = i => s.y - Math.max(0, o.top[i] - inset) - oy;
    g.beginPath();
    g.moveTo(x(0), y(0));
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    g.lineTo(x(n - 1), y(n - 1));
    if (!close) return;
    for (let i = n - 1; i >= 0; i -= 2) g.lineTo(x(i), s.y + o.low[i] - oy);
    g.lineTo(x(0), s.y + o.low[0] - oy);
    g.closePath();
  }
  function hangShadow(g, s, o, ox, oy) {
    g.beginPath();
    for (let i = 0; i < o.low.length; i += 2) g.lineTo(s.x0 + (i + 0.5) * Sim.CELL - ox, s.y + o.low[i] + 1.5 - oy);
    g.strokeStyle = season.shadow; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
  }
  function solidPile(g, s, o, ox, oy) {
    if (s === world.surfaces[0]) hangShadow(g, s, o, ox, oy);
    const f = g.createLinearGradient(0, s.y - 46 - oy, 0, s.y + 13 - oy), [a, b, c] = season.pile;
    f.addColorStop(0, a); f.addColorStop(0.45, b); f.addColorStop(1, c);
    trace(g, s, o, ox, oy, 0, true);
    g.fillStyle = f; g.fill();
    if (season.speckle) {
      season.pattern = season.pattern || g.createPattern(season.speckle, 'repeat');
      season.pattern.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
      g.fillStyle = season.pattern; g.fill();
    }
    // everything below the lit crust sits in light shade
    trace(g, s, o, ox, oy, 6, true);
    g.fillStyle = season.shade; g.fill();
    trace(g, s, o, ox, oy, 0.8, false);
    g.strokeStyle = season.edge; g.lineWidth = 1.8; g.stroke();
  }
  function waterPile(g, s, o) {
    const f = g.createLinearGradient(0, s.y - season.depth, 0, s.y), [a, b, c] = season.pile;
    f.addColorStop(0, a); f.addColorStop(0.35, b); f.addColorStop(1, c);
    trace(g, s, o, 0, 0, 0, true);
    g.fillStyle = f; g.fill();
    Surface.caustics(g, calm ? 3 : now, 0.55, 0.5, 0.3 * grow);
    g.strokeStyle = season.shade; g.lineWidth = 2;
    for (const inset of [6, 13]) { trace(g, s, o, 0, 0, inset, false); g.stroke(); }
    trace(g, s, o, 0, 0, 0, false);
    g.strokeStyle = season.edge; g.lineWidth = 1.8; g.stroke();
  }

  // Loose piles are hundreds of images, so each surface keeps its own picture
  // and repaints only the strips whose height moved by more than a pixel.
  const caches = new WeakMap(), STRIP = 32, PAD = 16, ABOVE = 220, BELOW = 30;
  function cacheFor(s) {
    let c = caches.get(s.pile);
    if (!c || c.dpr !== dpr) {
      const canvas = document.createElement('canvas'), width = s.x1 - s.x0 + PAD * 2;
      canvas.width = Math.ceil(width * dpr); canvas.height = (ABOVE + BELOW) * dpr;
      const g = canvas.getContext('2d');
      g.scale(dpr, dpr);
      c = { canvas, g, dpr, width, drawn: new Float32Array(s.pile.h.length).fill(-99), low: new Float32Array(s.pile.h.length) };
      caches.set(s.pile, c);
    }
    return c;
  }
  function repaintStrip(c, s, o, a, b) {
    const h = s.pile.h, n = h.length, ox = s.x0 - PAD, oy = s.y - ABOVE, g = c.g, onBox = s === world.surfaces[0];
    const left = a ? PAD + a * Sim.CELL : 0, right = b < n ? PAD + b * Sim.CELL : c.width;
    g.save();
    g.beginPath(); g.rect(left, 0, right - left, ABOVE + BELOW); g.clip();
    g.clearRect(left, 0, right - left, ABOVE + BELOW);
    solidPile(g, s, o, ox, oy);
    // every other column, counted from 0, so neighbouring strips line up
    for (let i = Math.max(1, (a - 7) | 1); i < Math.min(n, b + 7); i += 2) {
      const d = o.top[i];
      if (d < 2.5) continue;
      const j = jitter[i & 511], q = jitter[(i * 7) & 511], pick = Math.floor(j * 997), x = s.x0 + (i + 0.5) * Sim.CELL - ox, set = season.sprites, y = s.y - oy;
      for (let row = 0, deep = d + (onBox ? o.low[i] : 0); row < deep - 8; row += 11) stamp(g, set[(pick + row) % set.length], x - q * 8 + 4, y + (onBox ? o.low[i] : 0) - 3 - row - j * 6, 1);
      stamp(g, set[pick % set.length], x + j * 5 - 2.5, y - d + q * 4, 1);
    }
    // the heap darkens towards the bottom
    g.globalCompositeOperation = 'source-atop';
    const f = g.createLinearGradient(0, s.y - 26 - oy, 0, s.y + 12 - oy);
    f.addColorStop(0, season.deep + '00'); f.addColorStop(1, season.deep + '88');
    g.fillStyle = f; g.fillRect(left, 0, right - left, ABOVE + BELOW);
    g.restore();
    for (let i = a; i < b; i++) { c.drawn[i] = h[i]; c.low[i] = o.low[i]; }
  }
  function drawPile(g, s) {
    const k = grow * grow * (3 - 2 * grow), n = s.pile.h.length;
    if (!season.loose) { const o = outline(s, k); return season.water ? waterPile(g, s, o) : solidPile(g, s, o, 0, 0); }
    const o = outline(s, 1), c = cacheFor(s);
    // at most 12 strips a frame, taking turns, so a whole new floor never lands in one frame
    const strips = Math.ceil(n / STRIP);
    for (let k = 0, left = 12, from = c.next || 0; k < strips && left; k++) {
      const a = (from + k) % strips * STRIP, b = Math.min(n, a + STRIP);
      for (let i = a; i < b; i++) if (Math.abs(s.pile.h[i] - c.drawn[i]) > 1 || Math.abs(o.low[i] - c.low[i]) > 0.7) { repaintStrip(c, s, o, a, b); left--; c.next = a / STRIP + 1; break; }
    }
    g.drawImage(c.canvas, s.x0 - PAD, s.y - ABOVE * k, c.width, (ABOVE + BELOW) * k);
  }

  // ---- drawing: figures ----
  const pop = c => { const t = clamp(c, 0, 1); return t && 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); };
  const face = { time: 0, wind: 0, blink: false, happy: false, gx: 0, gy: 0, covered: false, t: null };
  function lookFrom(c, x, y, root, poked, covered) {
    const age = now - c.since, idle = now - ptr.moved > 4;
    face.t = n => pop((age - n * 0.16) * 3.2);
    face.happy = poked < 1.3 || age < 1.5 && age > 0.8;
    face.blink = (now + root.r * 1.7) % 3.9 < 0.13;
    const tx = idle ? Math.sin(now * 0.5 + root.r) : clamp((ptr.x - x) / 220, -1, 1), ty = idle ? 0 : clamp((ptr.y - y) / 220, -1, 1);
    c.gx = (c.gx || 0) + (tx - (c.gx || 0)) * 0.12; c.gy = (c.gy || 0) + (ty - (c.gy || 0)) * 0.12;
    face.gx = c.gx; face.gy = c.gy; face.covered = covered;
  }
  const sunAngle = (x, y) => Math.atan2(season.sun[1] * H - y, season.sun[0] * W - x);
  function shine(g, d, angle, alpha) {
    g.save(); g.rotate(angle); g.globalAlpha *= alpha; g.drawImage(season.shine, -d / 2, -d / 2, d, d); g.restore();
  }
  function drawClumps(g, alpha) {
    const list = world.clumps, on = new Map();
    for (const c of list) if (c.under) on.set(c.under, c);
    for (const c of list) {
      const part = c.level > 0 || on.has(c);
      if (!part) c.since = undefined;
      else if (c.since === undefined) {
        c.since = now;
        if (c.level) for (let i = 0; i < 4; i++) say('pop', i); }
    }
    face.time = now; face.wind = wind;
    for (const c of list.slice().sort((a, b) => a.level - b.level || a.y - b.y)) {
      const x = c.px + (c.x - c.px) * alpha, y = c.py + (c.y - c.py) * alpha, root = rootOf(c), rider = on.get(c);
      const poked = root.poked === undefined ? 9 : now - root.poked, squash = calm ? 0 : c.squash;
      // the shadow stays on the ground and fades as the clump leaves it
      if (!c.level) {
        const ground = Sim.groundY(Sim.surfaceBelow(world, x, y), x), near = clamp(1 - (ground - y - c.r) / 150, 0, 1);
        if (near) {
          // it falls away from the sun or the moon and ends where the surface ends
          const s = Sim.surfaceBelow(world, x, y), away = -Math.cos(sunAngle(x, y)), a = clamp(x - c.r * (0.9 - Math.min(0, away) * 1.5), s.x0, s.x1), b = clamp(x + c.r * (0.9 + Math.max(0, away) * 1.5), s.x0, s.x1);
          // and follows the shape of the pile
          // three sizes on top of each other give it a soft edge, softer the higher the clump
          g.fillStyle = season.shadow;
          for (let k = -1; k < 2; k++) {
            const spread = k * (4 + (1 - near) * 9), a1 = clamp(a - spread, s.x0, s.x1), b1 = clamp(b + spread, s.x0, s.x1);
            g.globalAlpha = near * grow * 0.45; g.beginPath();
            for (let i = 0; i <= 16; i++) { const q = a1 + (b1 - a1) * i / 16; g.lineTo(q, Sim.groundY(s, q) + 1); }
            for (let i = 15; i > 0; i--) { const q = a1 + (b1 - a1) * i / 16; g.lineTo(q, Sim.groundY(s, q) + 1 + (9 + k * 3) * Math.sin(Math.PI * i / 16)); }
            g.fill();
          }
          g.globalAlpha = 1;
        }
      }
      g.save();
      if (grow < 1) { g.globalAlpha = grow; g.translate(0, (1 - grow) * season.depth); }
      if (poked < 1 && !calm) {
        // the whole figure sways around its foot and hops
        const fade = (1 - poked) * (1 - poked), fx0 = root.x, fy0 = root.y + root.r;
        g.translate(fx0, fy0 - Math.abs(Math.sin(poked * 9)) * 16 * fade); g.rotate(Math.sin(poked * 17) * 0.13 * fade); g.translate(-fx0, -fy0);
      }
      g.translate(x, y + c.r * squash);
      g.scale(1 + squash, 1 - squash);
      if (c.since !== undefined) lookFrom(c, x, y, root, poked, !!rider);
      // ears and spines grow from behind the body
      if (c.since !== undefined && season.behind) season.behind(g, c.r, face, c.level, !!rider);
      if (season.drawBody) season.drawBody(g, c, !!rider);
      else {
        const d = c.r * 2.28;
        g.save(); g.rotate(c.ang); g.drawImage(season.texture, -d / 2, -d / 2, d, d); g.restore();
        shine(g, d, sunAngle(x, y), 1);
      }
      if (c.since !== undefined) {
        // in a three-high figure the face belongs to the top; towers keep every floor
        if (c.level === 0) season.base(g, c.r, face);
        else if (c.level === 1) { if (!rider || season.drawBody) season.head(g, c.r, face); }
        else {
          if (!season.drawBody) season.head(g, c.r, face);
          face.t = () => pop((now - c.since - 0.35) * 3);
          season.top(g, c.r, face);
        }
        // faces sit in the same light as the body
        if (season.shine && c.level) shine(g, c.r * 2.28, sunAngle(x, y), 0.4);
      }
      g.restore();
    }
  }
  function drawLetters(g, alpha) {
    g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = season.letter;
    for (const l of world.letters) {
      const left = Sim.LETTER_LIFE - l.age;
      g.globalAlpha = Math.min(1, left / 2.5);
      g.save();
      g.translate(l.px + (l.x - l.px) * alpha, l.py + (l.y - l.py) * alpha + Math.max(0, 2.5 - left) * 5);
      g.rotate(l.a);
      g.fillText(l.ch, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function drawBoats(g, alpha) {
    const k = grow;
    for (const b of world.boats) {
      const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha + (1 - k) * season.depth, age = b.born === undefined ? 9 : now - b.born;
      g.save();
      g.globalAlpha = k * clamp(1.5 - b.sunk, 0, 1);
      g.translate(x, y); g.rotate(b.tilt);
      if (b.pad) season.pad(g);
      else if (age < 0.45) season.sheet(g, age / 0.45);
      else { const p = 0.6 + 0.4 * pop((age - 0.45) * 3.4); const size = p * Sim.boatSize(b); g.scale(size, size); season.boat(g, b.label); }
      g.restore();
    }
    const f = world.frog;
    if (f) {
      const e = f.t, x = f.from.x + (f.on.x - f.from.x) * e, seat = f.on.pad ? 5 : 17 * Sim.boatSize(f.on);
      const y = f.from.y + (f.on.y - f.from.y) * e - seat - Math.sin(e * Math.PI) * 74 + (1 - k) * season.depth;
      season.frog(g, x, y, e < 1 ? e : 0, now, clamp((ptr.x - x) / 200, -1, 1));
    }
  }

  // ---- drawing: everything ----
  function drawFaller(g, i, alpha, scale) {
    const y = fpy[i] + (fy[i] - fpy[i]) * alpha, set = season.sprites;
    if (season.streak) { const s = scale; g.drawImage(season.streak, fx[i] - 7 * s, y - 16 * s, 14 * s, 32 * s); return; }
    const img = set[i % set.length];
    if (!season.loose) return stamp(g, img, fx[i], y, scale * (0.7 + fspeed[i] * 0.35));
    // leaves and petals turn over as they fall
    const t = now * fspeed[i] * 1.7 + fphase[i], w = img.width / 2 * scale;
    g.save(); g.translate(fx[i], y); g.rotate(Math.sin(t * 0.7) * 1.1 + fvx[i] * 0.004); g.scale(0.25 + 0.75 * Math.abs(Math.cos(t)), 1);
    g.drawImage(img, -w / 2, -w / 2, w, w);
    g.restore();
  }
  function draw(alpha) {
    const count = many(season.fall), [box, floor] = world.surfaces;
    back.setTransform(dpr, 0, 0, dpr, 0, 0);
    back.clearRect(0, 0, W, H);
    const sx = clamp((ptr.x - W / 2) / W, -0.5, 0.5);
    if (Scenery[season.key].life) Scenery[season.key].life(back, W, H, now, season.spots, wind, calm);
    Surface.live(back, season.spots, parallax, now, calm, grow * grow);
    back.globalAlpha = season.farAlpha || 0.6;
    for (let i = 0; i < count; i++) if (i % NEAR) drawFaller(back, i, alpha, 0.55);
    back.globalAlpha = 1;
    if (!calm && ptr.x > -900) {
      parallax += (sx - parallax) * 0.06;
      scene.children[0].style.transform = `translate3d(${(-parallax * 12).toFixed(2)}px,0,0)`;
      scene.children[1].style.transform = `translate3d(${(-parallax * 34).toFixed(2)}px,0,0)`;
    }

    const g = front;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (shake > 0.2) g.translate(Math.sin(now * 91) * shake, Math.cos(now * 77) * shake * 0.6);
    if (season.water) drawBoats(g, alpha);
    drawPile(g, floor);
    drawPile(g, box);
    drawClumps(g, alpha);
    drawLetters(g, alpha);
    // the heading steps back when something stands in front of it
    const hides = o => o.x + 30 > titleBox.left && o.x - 30 < titleBox.right && o.y - (o.r || 40) < titleBox.bottom && o.y + (o.r || 0) > titleBox.top;
    const dim = world.clumps.some(hides) || world.boats.some(hides) ? '0.22' : '';
    if ($('title').style.opacity !== dim) $('title').style.opacity = dim;
    for (const b of world.bits) stamp(g, season.sprites[Math.floor(b.spin * 4 + (season.loose ? now * 12 : 0)) % season.sprites.length], b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, season.bitScale || 1.2);
    if (season.feel && season.feel.chunks) for (const b of world.bits) if (b.big) g.drawImage(season.texture, b.x - b.big, b.y - b.big, b.big * 2, b.big * 2);
    for (const p of puffs) {
      if (p.soft) { g.globalAlpha = clamp(p.life, 0, 1) * 0.6; stamp(g, p.from.puff, p.x, p.y, p.soft * (2 - p.life) / 18); continue; }
      g.globalAlpha = Math.min(1, p.life * 2);
      stamp(g, p.from.sprites[(p.i + (p.from.loose ? Math.floor(now * 10) : 0)) % p.from.sprites.length], p.x, p.y, 1);
    }
    g.strokeStyle = season.edge; g.lineWidth = 1.2;
    for (const r of rings) {
      const t = r.age / 0.6;
      g.globalAlpha = 1 - t;
      g.beginPath(); g.ellipse(r.x, r.y, r.size * t + 1, r.size * t * 0.22 + 0.5, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    // near pieces stay out of the text box, so words are easy to read
    for (let i = 0; i < count; i += NEAR) if (!(fx[i] > box.x0 - 12 && fx[i] < box.x1 + 12 && fy[i] > box.y - 2 && fy[i] < boxBottom + 8)) drawFaller(g, i, alpha, 1);
  }
  let parallax = 0;

  // ---- loop ----
  const meter = location.search.includes('fps') ? $('fps') : null, frames = [], costs = [];
  if (meter) meter.hidden = false;
  const p95 = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length * 0.95)];
  let slow = 0, slowFrames = 0, counted = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    const gap = last ? (time - last) / 1000 : DT;
    last = time;
    // a long pause (hidden tab) must not turn into a physics jump
    if (freeze > 0) freeze -= gap; else acc += Math.min(0.05, gap);
    const start = performance.now();
    while (acc >= DT) { update(); acc -= DT; }
    draw(acc / DT);
    // a screen too dense for this machine gets fewer pixels rather than fewer frames
    if (gap < 0.2) { counted++; if (gap > 0.022) slowFrames++; }
    if (counted === 120) {
      slow = slowFrames > 50 ? slow + 1 : 0;
      counted = slowFrames = 0;
      if (slow >= 3 && dpr > 1) { sharp = Math.max(1, dpr - 0.5); slow = 0; resize(); }
    }
    if (!meter) return;
    frames.push(gap * 1000); costs.push(performance.now() - start);
    if (frames.length < 120) return;
    meter.textContent = `frame p95 ${p95(frames).toFixed(1)} ms | worst ${Math.max(...frames).toFixed(1)} | work p95 ${p95(costs).toFixed(1)} ms`;
    frames.length = costs.length = 0;
  }

  // ---- start ----
  for (const s of SEASONS) {
    s.key = s.name.toLowerCase();
    const b = document.createElement('button');
    b.textContent = s.name;
    b.onclick = () => setSeason(s);
    document.querySelector('nav').append(b);
  }
  $('sound').onclick = () => {
    const on = Sound.toggle();
    $('sound').textContent = on ? 'Sound on' : 'Sound off';
    $('sound').setAttribute('aria-pressed', on);
  };
  addEventListener('resize', resize);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  resize();
  const byKey = k => SEASONS.find(s => s.key === k);
  setSeason(byKey(location.hash.slice(1)) || byKey(saved.season) || SEASONS[0]);
  requestAnimationFrame(frame);
  window.SP = { get world() { return world; }, get puffs() { return puffs; }, setSeason, save, send };
})();
