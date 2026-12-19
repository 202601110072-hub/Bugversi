/**
 * Zero-dependency Web Audio synthesizer for BugVersity.
 * Stage 4 implements the crackling dial-up WiFi static loop that clears into
 * a warm harmonic chime as the player reaches the window sill sweet spot.
 */

export function createWifiAudio() {
  let ctx = null;
  let noiseGain = null;
  let noiseFilter = null;
  let toneGain = null;
  let oscA = null;
  let oscB = null;
  let lfo = null;
  let lfoGain = null;
  let masterGain = null;
  let muted = false;
  let started = false;

  const ensureContext = () => {
    if (started) return true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      ctx = new AudioCtor();

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.22;
      masterGain.connect(ctx.destination);

      // Filtered white noise buffer for dial-up static / line crackle
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const spike = Math.random() > 0.992 ? (Math.random() - 0.5) * 2.2 : 0;
        output[i] = (Math.random() * 2 - 1) * 0.45 + spike;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1800;
      noiseFilter.Q.value = 2.4;

      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.25;

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noiseSource.start();

      // Dual oscillator dial-up chirp -> clears into warm consonant fifth at sweet spot
      oscA = ctx.createOscillator();
      oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = 390;
      oscB.frequency.value = 785;

      lfo = ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 8.5;
      lfoGain = ctx.createGain();
      lfoGain.gain.value = 48;
      lfo.connect(lfoGain);
      lfoGain.connect(oscA.frequency);

      toneGain = ctx.createGain();
      toneGain.gain.value = 0.06;

      oscA.connect(toneGain);
      oscB.connect(toneGain);
      toneGain.connect(masterGain);

      oscA.start();
      oscB.start();
      lfo.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  };

  const unlock = () => {
    if (!ensureContext()) return false;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  };

  const setSignal = (signal) => {
    if (!started || !ctx || muted) return;
    const now = ctx.currentTime;
    const s = Math.max(0, Math.min(1, signal));

    // Crackle fades completely away at sweet spot (s -> 1)
    noiseGain.gain.setTargetAtTime(Math.max(0.002, (1 - s) * 0.28), now, 0.08);
    noiseFilter.frequency.setTargetAtTime(1400 + s * 1600, now, 0.1);

    // Modulated dial-up wobble flattens into a pure warm chord (C5 + G5)
    lfoGain.gain.setTargetAtTime(Math.max(0, (1 - s) * 58), now, 0.08);
    lfo.frequency.setTargetAtTime(3 + (1 - s) * 9, now, 0.1);
    oscA.frequency.setTargetAtTime(390 + s * 133.25, now, 0.12); // -> ~523 Hz (C5)
    oscB.frequency.setTargetAtTime(785 - s * 1.01, now, 0.12); // -> ~784 Hz (G5)
    toneGain.gain.setTargetAtTime(0.04 + s * 0.11, now, 0.1);
  };

  const playSuccessChime = () => {
    if (!unlock() || !ctx || muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.09 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.65);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + i * 0.09);
      o.stop(now + i * 0.09 + 0.7);
    });
  };

  const setMuted = (value) => {
    muted = Boolean(value);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.22, ctx.currentTime, 0.06);
    }
  };

  const dispose = () => {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    started = false;
  };

  return {
    unlock,
    setSignal,
    playSuccessChime,
    setMuted,
    dispose,
  };
}
