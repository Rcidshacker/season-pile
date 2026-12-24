// node test.js
const assert = require('assert');
const S = require('./sim.js');

const near = (a, b, msg) => assert(Math.abs(a - b) <= Math.max(1, b) * 1e-3, `${msg}: ${a} vs ${b}`);
const nonNegative = w => w.surfaces.forEach(s => s.pile.h.forEach(v => assert(v >= 0, 'negative height')));
const run = (w, seconds) => { for (let i = 0; i < seconds * 120; i++) S.step(w, 1 / 120); };

function world() {
  const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 2 });
  w.surfaces.forEach(s => s.pile.h.fill(20));
  return w;
}

// sliding keeps material
{
  const p = S.createPile(300);
  S.deposit(p, 150, 3000);
  const before = S.volume(p);
  for (let i = 0; i < 500; i++) S.relax(p, 1);
  near(S.volume(p), before, 'relax');
  for (let i = 0; i + 1 < p.h.length; i++) assert(Math.abs(p.h[i] - p.h[i + 1]) < 1.3, 'slope not settled');
}

// gather takes from the pile exactly what the clump gains, with no gaps on a fast drag
{
  const w = world();
  const total = S.total(w);
  const c = S.grab(w, 250, 282);
  assert(c, 'grab on a pile makes a clump');
  S.gather(w, c, 250, 500, 282);
  near(S.total(w), total, 'gather');
  const h = w.surfaces[0].pile.h;
  for (let x = 260; x < 490; x += 3) assert(h[Math.floor((x - 200) / 3)] < 20, 'gap at ' + x);
  nonNegative(w);
}

// one drag clears the whole box
{
  const w = world();
  const total = S.total(w);
  const c = S.grab(w, 205, 282);
  S.gather(w, c, 205, 600, 282);
  w.surfaces[0].pile.h.forEach((v, i) => assert(v <= 2.01, 'left at column ' + i));
  near(S.total(w), total, 'full drag');
}

// a smash gives everything back
{
  const w = world();
  const total = S.total(w);
  const c = S.grab(w, 300, 282);
  S.gather(w, c, 300, 450, 282);
  S.smash(w, c);
  near(S.total(w), total, 'smash in flight');
  run(w, 5);
  assert.strictEqual(w.clumps.length, 0);
  near(S.total(w), total, 'smash landed');
  nonNegative(w);
}

// slow drop stacks, fast throw smashes
{
  const w = world();
  const a = S.addClump(w, 400, 250, 9000);
  run(w, 2);
  const b = S.addClump(w, 402, a.y - a.r - 40, 3000);
  run(w, 2);
  assert.strictEqual(b.level, 1, 'stacked');
  assert.strictEqual(w.clumps.length, 2);
  const c = S.addClump(w, 400, 20, 3000);
  c.vy = 1500;
  run(w, 1);
  assert(!w.clumps.includes(c), 'fast clump smashed');
}

// clumps stay on screen
{
  const w = world();
  const c = S.addClump(w, 780, 100, 3000);
  c.vx = 3000;
  run(w, 3);
  w.clumps.forEach(k => assert(k.x >= 0 && k.x <= 800 && k.y <= 600, 'off screen'));
}

// resize keeps the shape of the pile
{
  const w = world();
  S.resize(w, 1000, 700, { left: 250, right: 750, top: 350 });
  assert(Math.abs(w.surfaces[0].pile.h[50] - 20) < 0.01);
  assert.strictEqual(w.surfaces[1].y, 698);
}

// resize carries box figures with the box and floor clumps with the floor
{
  const w = world();
  const a = S.addClump(w, 300, 250, 3000), b = S.addClump(w, 700, 560, 3000);
  S.resize(w, 800, 500, { left: 200, right: 600, top: 200 });
  assert.strictEqual(a.y, 150);
  assert.strictEqual(b.y, 460);
}

// water keeps its volume, never goes negative and settles level
{
  const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 });
  const [top, floor] = w.surfaces;
  floor.pile.h.fill(10);
  S.deposit(floor.pile, 400, 4000);
  const total = S.total(w);
  S.splash(floor.pile, 100, 0, 600);
  S.splash(floor.pile, 500, 900, 0);
  run(w, 30);
  near(S.total(w), total, 'water');
  nonNegative(w);
  const h = floor.pile.h;
  assert(Math.max(...h) - Math.min(...h) < 1, 'not level');
}

// an overfull box spills to the floor without losing water
{
  const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 });
  w.surfaces[0].pile.h.fill(45);
  const total = S.total(w);
  run(w, 30);
  near(S.total(w), total, 'spill');
  assert(Math.max(...w.surfaces[0].pile.h) < 32, 'box still overfull');
  assert(S.volume(w.surfaces[1].pile) > 1000, 'nothing reached the floor');
}

// a boat floats, even after a hard drop, and lands on the floor if it leaves the box
{
  const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 });
  w.surfaces.forEach(s => s.pile.h.fill(20));
  const b = S.addBoat(w, 400, 100), c = S.addBoat(w, 100, 100);
  b.vy = 1800;
  run(w, 8);
  assert(Math.abs(b.y - (S.groundY(w.surfaces[0], b.x) + S.DRAFT)) < 3, 'box boat not floating');
  assert(Math.abs(c.y - (S.groundY(w.surfaces[1], c.x) + S.DRAFT)) < 3, 'floor boat not floating');
}

function stack(w, n) {
  const list = [];
  for (let i = 0, y = 260; i < n; i++) {
    list.push(S.addClump(w, 400, y, 5000 - i * 1200));
    run(w, 1.2);
    y = list[i].y - list[i].r - 34;
  }
  return list;
}
const levels = list => list.map(c => c.level).join();

// a figure picked up by its base travels whole and survives a gentle drop
{
  const w = world(), f = stack(w, 3);
  assert.strictEqual(levels(f), '0,1,2');
  const c = S.grab(w, f[0].x, f[0].y);
  assert.strictEqual(c, f[0]);
  for (let i = 0; i < 240; i++) { c.x -= 0.5; if (i < 60) c.y -= 0.5; S.step(w, 1 / 120); }
  assert.strictEqual(levels(f), '0,1,2', 'carried');
  S.release(w, c, 0, 0);
  run(w, 2);
  assert.strictEqual(levels(f), '0,1,2', 'after the drop');
  assert(Math.abs(f[2].x - f[0].x) < 6, 'still stacked');
}

// yanked away, the riders fall off; taken by the head, the body stays
{
  const w = world(), f = stack(w, 3);
  const c = S.grab(w, f[0].x, f[0].y);
  for (let i = 0; i < 12; i++) { c.x += 22; S.step(w, 1 / 120); }
  assert.strictEqual(f[1].under, null, 'fell off');
  const v = world(), g = stack(v, 3);
  assert.strictEqual(S.grab(v, g[2].x, g[2].y - 5), g[2]);
  run(v, 0.5);
  assert.strictEqual(g[1].level, 1);
  assert.strictEqual(g[0].held, false);
}

// a thrown figure smashes and loses nothing
{
  const w = world(), f = stack(w, 3), total = S.total(w);
  S.release(w, S.grab(w, f[0].x, f[0].y), 300, 0);
  f[0].y -= 20; f.forEach(c => { c.vy = 1600; });
  run(w, 5);
  assert(w.clumps.length < 3, 'nothing smashed');
  near(S.total(w), total, 'thrown figure');
}

// letters land, add no volume, and go away
{
  const w = world(), total = S.total(w);
  for (let i = 0; i < 200; i++) S.addLetter(w, 'a', 300 + i, 250, 40, -300);
  assert(w.letters.length <= 140, 'letters are capped');
  // as many as fit on the box: they settle side by side, in the order they were written
  w.letters.length = 0;
  for (let i = 0; i < 20; i++) S.addLetter(w, 'a', 330 + i * 4, 250, 40, -300);
  run(w, 6);
  assert(w.letters.every(l => l.rest && l.y < 300), 'letters rest on the box');
  for (let i = 1; i < 20; i++) assert(w.letters[i].x - w.letters[i - 1].x > 9, 'letters overlap or swapped');
  near(S.total(w), total, 'letters');
  run(w, S.LETTER_LIFE);
  assert.strictEqual(w.letters.length, 0);
}

// boats are capped and drift apart
{
  const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 });
  w.surfaces.forEach(s => s.pile.h.fill(20));
  for (let i = 0; i < 12; i++) S.addBoat(w, 400, 250);
  assert.strictEqual(w.boats.length, 6);
  run(w, 12);
  // some went over the edge; one that landed on another rides along with it
  for (const s of w.surfaces) {
    const xs = w.boats.filter(b => !b.under && S.surfaceBelow(w, b.x, b.y - S.DRAFT - 6) === s).map(b => b.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) assert(xs[i] - xs[i - 1] > 40, 'boats overlap: ' + xs.map(Math.round));
  }
}

// saving and loading keeps figures and material, also into another window size
{
  const w = world(), f = stack(w, 2);
  S.smash(w, S.addClump(w, 100, 300, 3000));
  const opts = { slope: 2 }, copy = S.unpack(JSON.parse(JSON.stringify(S.pack(w))), 800, 600, { left: 200, right: 600, top: 300 }, opts);
  near(S.total(copy), S.total(w), 'saved');
  assert.strictEqual(copy.clumps[1].under, copy.clumps[0]);
  const other = S.unpack(S.pack(w), 1200, 900, { left: 300, right: 900, top: 500 }, opts);
  run(other, 2);
  assert.strictEqual(levels(other.clumps), '0,1', 'figure survives a new size');
}

// a damaged save is refused, or loads with sane numbers; it never poisons the pile
{
  const box = { left: 200, right: 600, top: 300 }, opts = { slope: 2 }, w = world();
  stack(w, 2);
  const good = () => JSON.parse(JSON.stringify(S.pack(w)));
  const damage = {
    'not a save': () => ({ v: 9 }), 'null': () => null, 'no box': () => { const d = good(); delete d.box; return d; },
    'null height': () => { const d = good(); d.heights[0][3] = null; return d; }, 'text height': () => { const d = good(); d.heights[0][3] = 'x'; return d; },
    'short heights': () => { const d = good(); d.heights[1].length = 5; return d; }, 'no clump place': () => { const d = good(); delete d.clumps[0].x; return d; },
    'no volume': () => { const d = good(); delete d.clumps[0].vol; return d; }, 'no boats': () => { const d = good(); delete d.boats; return d; },
  };
  for (const name in damage) {
    let back = null;
    try { back = S.unpack(damage[name](), 800, 600, box, opts); } catch { continue; }
    run(back, 1);
    assert(Number.isFinite(S.total(back)) && back.clumps.every(c => Number.isFinite(c.x + c.y + c.r)), 'bad save got in: ' + name);
  }
}

// materials differ: how fast they fall, how easily they break, how long the pieces hang
{
  const make = feel => { const w = S.createWorld(800, 900, { left: 200, right: 600, top: 500 }, { slope: 2, feel }); w.surfaces.forEach(s => s.pile.h.fill(20)); return w; };
  const fall = feel => { const w = make(feel), c = S.addClump(w, 400, 200, 4000); run(w, 0.3); return c.y; };
  assert(fall({ gravity: 1.45 }) > fall({}) + 20 && fall({}) > fall({ gravity: 0.42, air: 1.3 }) + 20, 'same fall');
  const hang = feel => { const w = make(feel); S.smash(w, S.addClump(w, 400, 440, 4000)); let t = 0; while (w.bits.length && t < 20) { run(w, 0.1); t += 0.1; } return t; };
  assert(hang({ drop: 0.13, drag: 0.968, flutter: 260 }) > hang({}) * 1.8, 'petals should hang');
}

// sideways contact: rest apart, push gently, knock a figure over, break it with a fast ram
{
  const w = world(), a = S.addClump(w, 300, 250, 4000), b = S.addClump(w, 312, 262, 4000);
  run(w, 3);
  assert(Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.9 || b.under || a.under, 'balls rest inside each other');
  const ram = speed => {
    const v = world(), f = stack(v, 3), total = S.total(v), hand = S.addClump(v, 250, f[0].y, 4000);
    S.hold(hand, 250, f[0].y);
    for (let i = 0; i < 300 / speed * 120; i++) { hand.px = hand.x; hand.py = hand.y; hand.x += speed / 120; S.step(v, 1 / 120); }
    near(S.total(v), total + 4000, 'ram keeps material');
    assert(v.clumps.includes(hand), 'the held ball survives');
    return { f, v };
  };
  const push = ram(120);
  assert(push.f.every(c => push.v.clumps.includes(c)) && push.f[0].x > 415, 'a slow push should move it whole');
  const knock = ram(500);
  assert(knock.f.every(c => knock.v.clumps.includes(c)) && knock.f[1].under !== knock.f[0], 'a firm knock should topple it, not break it');
  const hard = ram(1600);
  assert(!hard.v.clumps.includes(hard.f[0]), 'a fast ram should break it');
}

// lifting a held ball diagonally up and over a neighbour stacks it; the neighbour is not shoved away
{
  const w = world(), a = S.addClump(w, 400, 250, 4000); run(w, 2);
  const x = a.x, b = S.addClump(w, a.x - a.r * 2.1, a.y, 3000);
  S.hold(b, b.x, b.y);
  const to = { x: a.x, y: a.y - a.r - b.r }, from = { x: b.x, y: b.y };
  for (let i = 1; i <= 60; i++) { b.px = b.x; b.py = b.y; b.x = from.x + (to.x - from.x) * i / 60; b.y = from.y + (to.y - from.y) * i / 60; S.step(w, 1 / 120); }
  S.release(w, b, 0, 0); run(w, 1.5);
  assert.strictEqual(b.under, a, 'lifted ball did not stack');
  assert(Math.abs(a.x - x) < 6, 'neighbour shoved: ' + (a.x - x));
}

// a ball let go gently over another finds its place, also when the aim is a little off
for (const off of [-0.95, -0.7, 0, 0.7, 0.95]) for (const up of [4, 60]) {
  const w = world(), a = S.addClump(w, 400, 250, 4000); run(w, 3);
  const b = S.addClump(w, a.x, a.y, 3000);
  S.hold(b, b.x, b.y);
  b.x = b.px = a.x + (a.r + b.r) * off; b.y = b.py = a.y - a.r - b.r - up;
  S.release(w, b, 0, 0); run(w, 2);
  assert.strictEqual(b.under, a, `let go at ${off}, ${up} up: did not stack`);
}
// clear of it, the ball lands beside it; thrown, it flies on
for (const [off, vx] of [[1.2, 0], [0.8, 500]]) {
  const w = world(), a = S.addClump(w, 400, 250, 4000); run(w, 3);
  const b = S.addClump(w, a.x + (a.r + 20) * off, a.y - a.r - 60, 3000);
  S.release(w, b, vx, 0); run(w, 0.6);
  assert(w.clumps.includes(b) && !b.under, `let go at ${off} with speed ${vx}: should not stack`);
}
// a slow roll comes to rest, so there is something still to aim at
{
  const w = world(), a = S.addClump(w, 400, 250, 4000); run(w, 3);
  w.feel = { ...w.feel, grip: 0.988 };
  const x = a.x; a.vx = 87; run(w, 1.2);
  assert(Math.abs(a.vx) < 1 && Math.abs(a.x - x) < 40, `still rolling at ${a.vx}, moved ${a.x - x}`);
}

// boats: stack, carry, capsize
{
  const pond = () => { const w = S.createWorld(800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 }); w.surfaces.forEach(s => s.pile.h.fill(20)); return w; };
  const w = pond(), a = S.addBoat(w, 400, 285); run(w, 1);
  const b = S.addBoat(w, 402, 240); run(w, 1.5);
  assert.strictEqual(b.under, a, 'boat did not stack');
  const back = S.unpack(JSON.parse(JSON.stringify(S.pack(w))), 800, 600, { left: 200, right: 600, top: 300 }, { slope: 1, water: true, rim: 30 });
  assert.strictEqual(back.boats[1].under, back.boats[0], 'boat stack saved');
  const v = pond(), still = S.addBoat(v, 450, 285), fast = S.addBoat(v, 330, 285);
  run(v, 0.5); fast.vx = 1500; run(v, 0.15);
  assert(still.sunk > 0 && !fast.sunk, 'the boat that was hit should capsize');
  run(v, 2);
  assert.deepStrictEqual(v.boats, [fast]);
}

// a letter thrown out of the box flies its whole arc instead of landing at the rim on the way up
{
  const w = world(), l = S.addLetter(w, 'a', 250, 325, 200, -600);
  run(w, 3);
  assert(l.rest && l.y < 300 && l.x > 370 && l.x < 480, 'letter landed off target: ' + l.x);
}

console.log('all passed');
