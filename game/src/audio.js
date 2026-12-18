// Gilded Tide — every sound is synthesised with WebAudio at runtime:
// paper flips, wooden thunks, harbour bells. No audio files, no network.

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensure(); if (!ac || muted) return;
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
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.12, gain = 0.08, freq = 1800, delay = 0 } = {}) {
  const ac = ensure(); if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.05 }); },
  flip() { noise({ dur: 0.14, gain: 0.07, freq: 2600 }); tone(880, { type: 'triangle', dur: 0.08, gain: 0.03, delay: 0.03 }); },
  place() { noise({ dur: 0.09, gain: 0.1, freq: 700 }); tone(196, { type: 'sine', dur: 0.16, gain: 0.14, slide: -60 }); },
  foePlace() { noise({ dur: 0.09, gain: 0.08, freq: 520 }); tone(147, { type: 'sine', dur: 0.16, gain: 0.11, slide: -40 }); },
  pass() { tone(392, { type: 'triangle', dur: 0.14, gain: 0.06, slide: -80 }); },
  bell() { tone(1175, { dur: 0.5, gain: 0.07 }); tone(1760, { dur: 0.35, gain: 0.035 }); },
  winPier() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, gain: 0.09, delay: i * 0.09 })); },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.25, gain: 0.06, slide: -110 }); noise({ dur: 0.16, gain: 0.05, freq: 400 }); },
  heal() { [440, 554, 659].forEach((f, i) => tone(f, { dur: 0.2, gain: 0.05, delay: i * 0.07 })); },
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.34, gain: 0.1, delay: i * 0.14 })); },
  defeat() { [392, 370, 330, 262].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.4, gain: 0.09, delay: i * 0.18 })); },
  error() { tone(185, { type: 'square', dur: 0.09, gain: 0.035 }); },
};
