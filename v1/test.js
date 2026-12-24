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

console.log('all passed');
