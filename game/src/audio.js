// RING OF FIRE GP — generated sound.
// One job: every sound the game makes, synthesised with WebAudio from
// nothing but oscillators and a noise buffer. No audio files, no network.
// The engine hum follows the player's speed, a filtered noise loop
// whooshes while drifting, and the countdown, overtake and finish cues
// are short beeps and arpeggios. Silent until the first user gesture.

/** Fresh audio state; the context is created lazily on first gesture. */
export function createAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    driftSrc: null,
    driftGain: null,
    driftFilter: null,
    muted: false,
    started: false,
  };
}

/** Build the context and the always-on nodes. Call from a user gesture. */
export function startAudio(audio) {
  if (audio.started) return;
  let Ctx = null;
  if (typeof window !== 'undefined') Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  audio.ctx = ctx;
  audio.engineGain = ctx.createGain();
  audio.engineGain.gain.value = 0;
  audio.engineGain.connect(ctx.destination);
  audio.engineOsc = ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 60;
  audio.engineOsc.connect(audio.engineGain);
  audio.engineOsc.start();
  audio.engineOsc2 = ctx.createOscillator();
  audio.engineOsc2.type = 'square';
  audio.engineOsc2.frequency.value = 30;
  const g2 = ctx.createGain();
  g2.gain.value = 0.4;
  audio.engineOsc2.connect(g2);
  g2.connect(audio.engineGain);
  audio.engineOsc2.start();
  // Drift noise: a looping white-noise buffer through a bandpass.
  // Seeded, so the buffer is the same every run (no Math.random here).
  const len = ctx.sampleRate * 1;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 123456789;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  audio.driftSrc = ctx.createBufferSource();
  audio.driftSrc.buffer = buffer;
  audio.driftSrc.loop = true;
  audio.driftFilter = ctx.createBiquadFilter();
  audio.driftFilter.type = 'bandpass';
  audio.driftFilter.frequency.value = 900;
  audio.driftFilter.Q.value = 0.8;
  audio.driftGain = ctx.createGain();
  audio.driftGain.gain.value = 0;
  audio.driftSrc.connect(audio.driftFilter);
  audio.driftFilter.connect(audio.driftGain);
  audio.driftGain.connect(ctx.destination);
  audio.driftSrc.start();
  audio.started = true;
}

/** One frame of sound: engine pitch from speed, drift whoosh on/off. */
export function updateAudio(audio, speedKmh, drifting, racing) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const target = racing && !audio.muted ? 0.05 + Math.min(0.09, speedKmh / 2400) : 0;
  audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
  const freq = 55 + speedKmh * 0.85;
  audio.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  audio.engineOsc2.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
  const driftTarget = drifting && racing && !audio.muted ? 0.12 : 0;
  audio.driftGain.gain.setTargetAtTime(driftTarget, t, 0.05);
}

/** Short beep at `freq` Hz for `dur` seconds. */
export function beep(audio, freq, dur, type, volume) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume || 0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

/** Countdown tick (low) and GO (high + long). */
export function countdownBeep(audio, go) {
  beep(audio, go ? 880 : 440, go ? 0.5 : 0.16, 'square', 0.14);
}

/** Little rising arpeggio when the player finishes. */
export function finishFanfare(audio) {
  if (!audio.started) return;
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => beep(audio, f, 0.28, 'triangle', 0.2), i * 130);
  });
}
