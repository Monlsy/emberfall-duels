// Tiny WebAudio synth: every sound in Emberfall Duels is generated, no audio files.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, delay = 0, low = 400 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  pick()    { tone(660, 0.07, { type: 'triangle', gain: 0.05 }); },
  play()    { noise(0.12, { gain: 0.05, low: 1800 }); tone(392, 0.14, { type: 'triangle', gain: 0.08 }); tone(587, 0.18, { type: 'triangle', gain: 0.07, delay: 0.06 }); },
  foePlay() { noise(0.12, { gain: 0.04, low: 1200 }); tone(330, 0.16, { type: 'triangle', gain: 0.07 }); tone(262, 0.2, { type: 'triangle', gain: 0.06, delay: 0.07 }); },
  strike()  { noise(0.16, { gain: 0.14, low: 900 }); tone(140, 0.18, { type: 'square', gain: 0.05, slide: -70 }); },
  heroHit() { noise(0.25, { gain: 0.16, low: 600 }); tone(98, 0.35, { type: 'sine', gain: 0.16, slide: -40 }); },
  death()   { tone(440, 0.4, { type: 'sawtooth', gain: 0.05, slide: -320 }); noise(0.3, { gain: 0.06, low: 500, delay: 0.03 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'sine', gain: 0.06, delay: i * 0.07 })); },
  burn()    { noise(0.3, { gain: 0.1, low: 2400 }); tone(880, 0.25, { type: 'sawtooth', gain: 0.03, slide: -500 }); },
  frost()   { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, { type: 'sine', gain: 0.045, delay: i * 0.05 })); },
  draw()    { noise(0.09, { gain: 0.035, low: 3000 }); },
  ember()   { tone(988, 0.12, { type: 'triangle', gain: 0.07 }); tone(1319, 0.16, { type: 'triangle', gain: 0.06, delay: 0.05 }); },
  denied()  { tone(196, 0.14, { type: 'square', gain: 0.05 }); tone(185, 0.18, { type: 'square', gain: 0.05, delay: 0.1 }); },
  turn()    { tone(523, 0.12, { type: 'triangle', gain: 0.06 }); tone(784, 0.16, { type: 'triangle', gain: 0.06, delay: 0.08 }); },
  win()     { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.09, delay: i * 0.13 })); },
  lose()    { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.09, delay: i * 0.18 })); },
};
