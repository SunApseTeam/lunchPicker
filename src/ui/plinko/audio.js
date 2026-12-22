const PENTATONIC = [0, 2, 4, 7, 9];
const MIN_GAP = { peg: 0.018, bumper: 0.05, divider: 0.04, floor: 0.05, wall: 0.06, ball: 0.04, slotBounce: 0.1 };

function noteFreq(step) {
  const octave = Math.floor(step / PENTATONIC.length);
  const semis = PENTATONIC[step % PENTATONIC.length] + 12 * octave;
  return 392 * 2 ** (semis / 12);
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;
  const lastAt = {};

  function ensure() {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  function voice(type, freq, gain, decay, at = ctx.currentTime, pan = 0, sweepTo = null) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const panner = ctx.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, at + decay);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    panner.pan.value = pan;
    osc.connect(amp).connect(panner).connect(master);
    osc.start(at);
    osc.stop(at + decay + 0.02);
  }

  // A spring: a falling pitch that wobbles as it dies away.
  function boing(at, pan) {
    const osc = ctx.createOscillator();
    const wobble = ctx.createOscillator();
    const depth = ctx.createGain();
    const amp = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const decay = 0.5;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, at);
    osc.frequency.exponentialRampToValueAtTime(240, at + decay);
    wobble.frequency.setValueAtTime(15, at);
    depth.gain.setValueAtTime(140, at);
    depth.gain.exponentialRampToValueAtTime(4, at + decay);
    wobble.connect(depth).connect(osc.frequency);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(0.38, at + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    panner.pan.value = pan;
    osc.connect(amp).connect(panner).connect(master);
    for (const o of [osc, wobble]) {
      o.start(at);
      o.stop(at + decay + 0.02);
    }
  }

  function thump(freq, gain, decay, pan) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    const panner = ctx.createStereoPanner();
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;
    const at = ctx.currentTime;
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    panner.pan.value = pan;
    src.connect(filter).connect(amp).connect(panner).connect(master);
    src.start(at);
    src.stop(at + decay + 0.02);
  }

  return {
    unlock() {
      ensure();
      if (ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
    },
    get muted() {
      return muted;
    },
    hit(kind, strength, x, boardWidth) {
      if (muted || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (now - (lastAt[kind] ?? 0) < MIN_GAP[kind]) return;
      lastAt[kind] = now;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      const loud = Math.min(1, strength / 1400);
      if (kind === 'peg') {
        const step = Math.round((1 - x / boardWidth) * 9);
        voice('triangle', noteFreq(step), 0.05 + 0.18 * loud, 0.16, now, pan);
      } else if (kind === 'bumper') {
        boing(now, pan);
        voice('square', 180, 0.06, 0.12, now, pan);
      } else if (kind === 'slotBounce') {
        voice('sine', 260, 0.4, 0.4, now, pan, 900);
        voice('triangle', 130, 0.12, 0.25, now, pan, 300);
      } else if (kind === 'ball') {
        voice('sine', 1700 + Math.random() * 300, 0.08 + 0.12 * loud, 0.05, now, pan);
      } else if (kind === 'wall') {
        thump(900, 0.12 * loud, 0.06, pan);
      } else {
        thump(kind === 'floor' ? 260 : 520, 0.1 + 0.3 * loud, 0.09, pan);
      }
    },
    settle(x, boardWidth) {
      if (muted || !ctx) return;
      voice('sine', 160, 0.25, 0.18, ctx.currentTime, (x / boardWidth) * 1.6 - 0.8, 90);
    },
    // A stepped slider landing on its next step: one short wooden click.
    tick() {
      if (muted || !ctx) return;
      voice('triangle', 1400, 0.1, 0.03, ctx.currentTime, 0, 900);
      thump(2200, 0.08, 0.02, 0);
    },
    // The slots mixed up: a quick rattle of wooden clacks.
    shuffle() {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 5; i++) voice('triangle', 300 + Math.random() * 500, 0.12, 0.06, now + i * 0.06, (Math.random() - 0.5) * 1.2);
    },
    redrop() {
      if (muted || !ctx) return;
      voice('sawtooth', 900, 0.08, 0.35, ctx.currentTime, 0, 140);
    },
    // A ball knocked out of a winning slot: a sharp crack over a deep boom.
    pop(x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      thump(3200, 0.6, 0.08, pan);
      voice('sine', 140, 0.6, 0.4, now, pan, 40);
      voice('square', 700, 0.1, 0.12, now, pan, 1400);
    },
    // Spikes going off: a hard bang with a boom under it, and a spray of metal after.
    burst(x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      thump(1100, 0.9, 0.16, pan);
      voice('sine', 170, 0.7, 0.45, now, pan, 38);
      for (let i = 0; i < 5; i++) voice('triangle', 2200 + i * 420, 0.07, 0.12, now + 0.04 + i * 0.025, pan + (i - 2) * 0.1);
    },
    // The trigger slot's cover popping off: a low metal clank and a scrape.
    open() {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      voice('square', 110, 0.12, 0.25, now, 0, 70);
      thump(700, 0.3, 0.12, 0);
    },
    // The trigger slot's button: a heavy click as it goes down.
    trigger(x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      thump(2400, 0.5, 0.05, pan);
      voice('square', 900, 0.12, 0.07, now, pan);
    },
    // The springs letting go: a deep boing from every slot at once and a thud.
    spring() {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      for (const [i, pan] of [-0.6, 0, 0.6].entries()) boing(now + i * 0.03, pan);
      voice('sine', 90, 0.6, 0.45, now, 0, 45);
      thump(180, 0.5, 0.2, 0);
    },
    // A vine caught: a rising whoosh. Let go: a falling one, a little brighter.
    vine(action, x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      if (action !== 'release') {
        thump(700, 0.25, 0.18, pan);
        voice('sine', 300, 0.22, 0.35, now, pan, 720);
      } else {
        thump(1500, 0.2, 0.12, pan);
        voice('triangle', 900, 0.16, 0.3, now, pan, 420);
      }
    },
    // The pool bubbling before a geyser: blips popping up faster and higher over its second.
    bubble(x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      for (let i = 0; i < 9; i++) voice('sine', 180 + i * 28, 0.16, 0.09, now + 1 - (1 - i / 9) ** 1.5, pan, 420 + i * 60);
    },
    // The geyser shooting up: a rush of water over a rising boom.
    geyser(x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      thump(900, 0.8, 0.28, pan);
      thump(2600, 0.4, 0.28, pan);
      voice('sine', 70, 0.6, 0.6, now, pan, 260);
    },
    // A gimmick set off (by the kind of thing touched) or doing its work (by what happened).
    gimmick(kind, x, boardWidth) {
      if (muted || !ctx) return;
      const now = ctx.currentTime;
      const pan = (x / boardWidth) * 1.6 - 0.8;
      // The gull: hoarse falling cries.
      const cry = (n) => {
        for (let i = 0; i < n; i++) voice('sawtooth', 1500 - i * 80, 0.13, 0.2, now + i * 0.17, pan, 780);
      };
      const play = {
        nest: () => cry(3),
        gull: () => cry(1),
        // A mushroom's chime, then a slide up for one and down for the other as they trade.
        swap: () => {
          for (let i = 0; i < 6; i++) voice('sine', 660 * 1.19 ** i, 0.12, 0.16, now + i * 0.06, pan);
          voice('triangle', 300, 0.14, 0.4, now, -0.5, 1200);
          voice('triangle', 1200, 0.14, 0.4, now, 0.5, 300);
        },
        drift: () => thump(420, 0.5, 0.22, pan),
        snowburst: () => {
          thump(500, 0.9, 0.2, pan);
          thump(2600, 0.3, 0.25, pan);
        },
        moon: () => [0, 4, 7, 11].forEach((s, i) => voice('sine', 440 * 2 ** (s / 12), 0.14, 0.8, now + i * 0.12, pan)),
        float: () => voice('sine', 180, 0.3, 1.6, now, 0, 640),
        bell: () => {
          voice('sine', 2090, 0.32, 1.1, now, pan);
          voice('sine', 4180, 0.12, 0.7, now, pan);
        },
        sticks: () => {
          thump(2400, 0.5, 0.04, pan);
          voice('triangle', 1500, 0.16, 0.05, now, pan);
        },
        toss: () => {
          thump(5200, 0.4, 0.28, pan);
          voice('triangle', 240, 0.24, 0.3, now, pan, 900);
        },
        cannon: () => {
          for (let i = 0; i < 6; i++) voice('square', 1300 + i * 90, 0.05, 0.05, now + i * 0.11, pan);
        },
        fire: () => {
          thump(300, 1, 0.28, pan);
          voice('sine', 130, 0.8, 0.5, now, pan, 34);
        },
        aboard: () => [0, 4, 7].forEach((s, i) => voice('triangle', 523 * 2 ** (s / 12), 0.13, 0.18, now + i * 0.09, pan)),
        lever: () => {
          for (let i = 0; i < 4; i++) voice('square', i % 2 ? 620 : 880, 0.09, 0.17, now + i * 0.17, 0);
        },
        reverse: () => {
          thump(260, 0.7, 0.2, 0);
          voice('sawtooth', 90, 0.16, 0.5, now, 0, 220);
        },
      };
      play[kind]?.();
    },
    win(count) {
      if (muted || !ctx) return;
      const at = ctx.currentTime + 0.05;
      [0, 2, 4, 5, 7].forEach((step, i) => {
        voice('triangle', noteFreq(step + 5), 0.18, 0.5, at + i * 0.09);
        voice('sine', noteFreq(step + 10), 0.07, 0.4, at + i * 0.09);
      });
      voice('triangle', noteFreq(15), 0.22, 1.1, at + 0.5);
      if (count > 1) voice('triangle', noteFreq(17), 0.16, 1.1, at + 0.62);
    },
  };
}
