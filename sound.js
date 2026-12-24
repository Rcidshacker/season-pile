// Every sound is made here from filtered noise and short tones. Silent until switched on.
(function () {
  let ctx = null, on = false, out, noise, bed = null, wanted = null;
  const last = {};

  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0.5;
    const limit = ctx.createDynamicsCompressor();
    out.connect(limit); limit.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function hiss(type, freq, q, peak, attack, decay, sweep) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + attack + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 2); s.stop(t + attack + decay + 0.05);
  }
  function tone(freq, peak, decay, to, delay = 0, type = 'sine') {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + decay + 0.05);
  }

  // how each material answers: [filter, frequency, q]
  const GRIT = { Winter: ['bandpass', 1500, 0.8], Spring: ['highpass', 3200, 0.4], Summer: ['bandpass', 2600, 0.5], Monsoon: ['bandpass', 700, 1.2], Autumn: ['highpass', 2100, 0.7] };
  const NOTES = [523, 659, 784, 988, 1175];
  const GAP = { gather: 0.055, land: 0.07, smash: 0.08, splash: 0.09, letter: 0.045, puff: 0.06 };
  const PLAY = {
    gather(s, v) { const [f, hz, q] = GRIT[s]; hiss(f, hz * (0.8 + Math.random() * 0.5), q, 0.05 + v * 0.12, 0.008, 0.07); },
    land(s, v) { tone(130, 0.12 + v * 0.3, 0.16, 55); const [f, hz, q] = GRIT[s]; hiss(f, hz, q, 0.05 + v * 0.1, 0.004, 0.09); },
    stack(s, v) { PLAY.land(s, v); },
    pop(s, i) { tone(NOTES[i % 5], 0.09, 0.5, 0, i * 0.12); tone(NOTES[i % 5] * 2, 0.025, 0.3, 0, i * 0.12); },
    poke() { tone(620, 0.09, 0.14, 940); tone(780, 0.07, 0.2, 1180, 0.1); },
    smash(s, v) { const [f, hz, q] = GRIT[s]; hiss(f, hz * 1.2, q * 0.6, 0.35 + v * 0.3, 0.005, 0.4, hz * 0.35); tone(110, 0.35, 0.22, 42); },
    splash(s, v) { hiss('bandpass', 1500, 0.7, 0.12 + v * 0.3, 0.012, 0.35, 420); tone(300, 0.06, 0.16, 700, 0.05); },
    letter(s, v) { tone(NOTES[Math.floor(Math.random() * 5)] / 2, 0.03 + v * 0.04, 0.22); },
    enter() { hiss('highpass', 1800, 0.5, 0.12, 0.05, 0.3, 4200); },
    fold() { for (let i = 0; i < 3; i++) setTimeout(() => ctx && hiss('highpass', 2600 + i * 500, 0.6, 0.1, 0.02, 0.09), i * 110); },
    croak() { for (let i = 0; i < 2; i++) tone(190, 0.1, 0.12, 120, i * 0.16, 'triangle'); },
    puff(s) { const [f, hz, q] = GRIT[s]; hiss(f, hz * 1.3, q, 0.035, 0.01, 0.07); },
  };

  // background beds: looped noise through a filter that breathes
  const BEDS = {
    Winter: { type: 'bandpass', freq: 380, q: 1.1, level: 0.09, swing: 170, rate: 0.09 },
    Spring: { type: 'bandpass', freq: 900, q: 0.4, level: 0.022, swing: 250, rate: 0.13, birds: true },
    Summer: { type: 'lowpass', freq: 620, q: 0.2, level: 0.15, swing: 330, rate: 0.11, waves: true },
    Monsoon: { type: 'highpass', freq: 900, q: 0.2, level: 0.075, swing: 120, rate: 0.07 },
    Autumn: { type: 'bandpass', freq: 1500, q: 0.5, level: 0.032, swing: 700, rate: 0.16 },
  };
  function ambience(name) {
    if (bed) {
      const old = bed;
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      setTimeout(() => { old.source.stop(); old.lfo.stop(); }, 2500);
      clearInterval(old.timer);
    }
    const b = BEDS[name], source = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gain = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    source.buffer = noise; source.loop = true;
    f.type = b.type; f.frequency.value = b.freq; f.Q.value = b.q;
    lfo.frequency.value = b.rate; depth.gain.value = b.swing;
    lfo.connect(depth); depth.connect(f.frequency);
    if (b.waves) { const d = ctx.createGain(); d.gain.value = b.level * 0.6; lfo.connect(d); d.connect(gain.gain); }
    gain.gain.value = 0; gain.gain.setTargetAtTime(b.level, ctx.currentTime, 0.8);
    source.connect(f); f.connect(gain); gain.connect(out);
    source.start(); lfo.start();
    const timer = b.birds ? setInterval(() => {
      if (ctx.state !== 'running' || Math.random() < 0.5) return;
      const hz = 2300 + Math.random() * 1200;
      for (let i = 0, n = 2 + Math.random() * 3; i < n; i++) tone(hz * (1 + Math.random() * 0.2), 0.018, 0.09, hz * 1.35, i * 0.13);
    }, 1900) : 0;
    bed = { source, lfo, gain, timer };
  }

  window.Sound = {
    get on() { return on; },
    get context() { return ctx; },
    toggle() {
      if (!ctx) start();
      on = !on;
      if (on) { ctx.resume(); if (wanted) ambience(wanted); } else ctx.suspend();
      return on;
    },
    season(name) { wanted = name; if (on) ambience(name); },
    play(kind, season, strength = 0.5) {
      if (!on || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      if (t - (last[kind] ?? -1) < (GAP[kind] || 0)) return;
      last[kind] = t;
      PLAY[kind](season, strength);
    },
  };
  document.addEventListener('visibilitychange', () => { if (on) document.hidden ? ctx.suspend() : ctx.resume(); });
})();
