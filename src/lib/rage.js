/**
 * BugVersity Rage Engine
 * Measures real browser frustration signals and smoothly integrates them
 * into live rageLevel (0..100) and cumulative totalRageEnergy.
 */

const RAGE_CLICK_WINDOW_MS = 1000;
const RAGE_CLICK_RADIUS_PX = 64;
const RAGE_CLICK_MIN_COUNT = 4;

const KEY_MASH_WINDOW_MS = 950;
const KEY_MASH_MIN_COUNT = 5;

const SHAKE_WINDOW_MS = 900;
const SHAKE_MIN_FLIPS = 5;

const IGNORED_SHORTCUT_KEYS = new Set(['d', '`', 'h', 'r', '1', '2', '3', '4', '5', '6', 'Shift', 'Control', 'Alt', 'Meta']);

export function createRageEngine({ onUpdate, onFirework }) {
  let rafId = 0;
  let lastFrameTime = performance.now();
  let running = false;

  // Smoothed state
  let rageLevel = 0;
  let targetImpulse = 0;
  let totalRageEnergy = 0;
  let lastSignal = 'Calm';
  let lastSignalAt = 0;

  // Cumulative counters
  const counters = {
    rageClicks: 0,
    cursorShakes: 0,
    keyMashes: 0,
    tabBlurs: 0,
    rapidMoves: 0,
  };

  // Rolling signal buffers
  let clickHistory = [];
  let keyHistory = [];
  let shakeFlips = [];
  let lastMouse = { x: 0, y: 0, dx: 0, dy: 0, t: 0 };
  let lastClickCooldown = 0;
  let lastShakeCooldown = 0;
  let lastKeyCooldown = 0;
  let lastMoveBonusCooldown = 0;
  let rapidMoveDistance = 0;

  // Optional microphone state (Web Audio API AnalyserNode)
  let audioCtx = null;
  let analyser = null;
  let micStream = null;
  let micData = null;
  let micLevel = 0;
  let micStatus = 'idle'; // 'idle' | 'active' | 'fallback'

  // Firework energy thresholds
  let nextFireworkAt = 90;
  let fireworksTriggered = 0;

  // Throttled store emission (~16 Hz keeps React snappy without spamming renders)
  let emitAccumulator = 0;

  const markSignal = (label) => {
    lastSignal = label;
    lastSignalAt = performance.now();
  };

  const addImpulse = (amount, label) => {
    targetImpulse = Math.min(100, targetImpulse + amount);
    if (label) markSignal(label);
  };

  const handleClick = (event) => {
    // Ignore clicks inside the debug panel buttons so testing stays clean
    if (event.target?.closest?.('[data-rage-ignore="true"]')) return;

    const now = performance.now();
    const x = event.clientX;
    const y = event.clientY;

    clickHistory = clickHistory.filter((c) => now - c.t <= RAGE_CLICK_WINDOW_MS);
    clickHistory.push({ x, y, t: now });

    // Count clicks clustered inside RAGE_CLICK_RADIUS_PX
    const nearby = clickHistory.filter((c) => Math.hypot(c.x - x, c.y - y) <= RAGE_CLICK_RADIUS_PX);
    if (nearby.length >= RAGE_CLICK_MIN_COUNT && now - lastClickCooldown > 420) {
      lastClickCooldown = now;
      counters.rageClicks += 1;
      addImpulse(24, 'Rage click burst');
      totalRageEnergy += 14;
      clickHistory = [];
    } else if (nearby.length >= 2) {
      // Subtle build-up for rapid tapping
      addImpulse(2.5, 'Rapid clicking');
    }
  };

  const handleMouseMove = (event) => {
    const now = performance.now();
    if (lastMouse.t === 0) {
      lastMouse = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, t: now };
      return;
    }

    const dt = now - lastMouse.t;
    if (dt < 12) return;

    const dx = event.clientX - lastMouse.x;
    const dy = event.clientY - lastMouse.y;
    const dist = Math.hypot(dx, dy);

    // Direction reversal check for cursor shake
    const flippedX = Math.abs(dx) > 10 && Math.abs(lastMouse.dx) > 10 && Math.sign(dx) !== Math.sign(lastMouse.dx);
    const flippedY = Math.abs(dy) > 10 && Math.abs(lastMouse.dy) > 10 && Math.sign(dy) !== Math.sign(lastMouse.dy);

    if (flippedX || flippedY) {
      shakeFlips.push(now);
      shakeFlips = shakeFlips.filter((t) => now - t <= SHAKE_WINDOW_MS);
      if (shakeFlips.length >= SHAKE_MIN_FLIPS && now - lastShakeCooldown > 480) {
        lastShakeCooldown = now;
        counters.cursorShakes += 1;
        addImpulse(20, 'Cursor shake');
        totalRageEnergy += 11;
        shakeFlips = shakeFlips.slice(-2);
      }
    }

    // Small bonus for sustained frantic back-and-forth cursor movement
    rapidMoveDistance = rapidMoveDistance * 0.92 + dist;
    if (rapidMoveDistance > 1600 && now - lastMoveBonusCooldown > 750) {
      lastMoveBonusCooldown = now;
      counters.rapidMoves += 1;
      addImpulse(7, 'Frantic movement');
      rapidMoveDistance *= 0.4;
    }

    lastMouse = { x: event.clientX, y: event.clientY, dx, dy, t: now };
  };

  const handleKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (IGNORED_SHORTCUT_KEYS.has(event.key) && !event.repeat) return;

    const now = performance.now();
    keyHistory = keyHistory.filter((t) => now - t <= KEY_MASH_WINDOW_MS);
    keyHistory.push(now);

    if (keyHistory.length >= KEY_MASH_MIN_COUNT && now - lastKeyCooldown > 280) {
      lastKeyCooldown = now;
      counters.keyMashes += 1;
      const bonus = micStatus === 'fallback' ? 18 : 14;
      addImpulse(bonus, micStatus === 'fallback' ? 'Key mash boost' : 'Key mashing');
      totalRageEnergy += micStatus === 'fallback' ? 10 : 7;
      keyHistory = keyHistory.slice(-2);
    } else if (event.repeat) {
      addImpulse(1.8, 'Held key');
    }
  };

  const handleBlur = () => {
    counters.tabBlurs += 1;
    addImpulse(9, 'Tab rage-switch');
    totalRageEnergy += 5;
  };

  const readMicrophone = () => {
    if (micStatus !== 'active' || !analyser || !micData) {
      micLevel = 0;
      return;
    }
    analyser.getByteFrequencyData(micData);
    let sum = 0;
    for (let i = 0; i < micData.length; i++) {
      sum += micData[i];
    }
    const normalized = Math.min(1, sum / (micData.length * 140));
    micLevel = micLevel * 0.72 + normalized * 0.28;

    if (micLevel > 0.34) {
      const impulse = (micLevel - 0.32) * 30;
      addImpulse(impulse * 0.28, 'Mic spike');
    }
  };

  const checkFireworkThresholds = () => {
    if (totalRageEnergy >= nextFireworkAt) {
      fireworksTriggered += 1;
      const burstIndex = fireworksTriggered;
      nextFireworkAt = Math.round(nextFireworkAt + 140 + burstIndex * 18);
      if (typeof onFirework === 'function') {
        onFirework(burstIndex);
      }
    }
  };

  const emitSnapshot = () => {
    if (typeof onUpdate !== 'function') return;
    const activeSignal =
      performance.now() - lastSignalAt > 2400 && rageLevel < 3 ? 'Calm' : lastSignal;

    onUpdate({
      rageLevel: Math.round(rageLevel * 10) / 10,
      totalRageEnergy: Math.round(totalRageEnergy * 10) / 10,
      micLevel: Math.round(micLevel * 100) / 100,
      micStatus,
      lastSignal: activeSignal,
      fireworksTriggered,
      nextFireworkAt,
      signals: { ...counters },
    });
  };

  const tick = (now) => {
    if (!running) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    readMicrophone();

    // Smooth impulse decay (exponential calm-down curve)
    const decayRate = targetImpulse > 55 ? 0.55 : 0.38;
    targetImpulse = Math.max(0, targetImpulse - (targetImpulse * decayRate + 2.2) * dt);

    // Smooth physical needle interpolation toward target impulse
    const followSpeed = targetImpulse > rageLevel ? 7.5 : 2.6;
    rageLevel += (targetImpulse - rageLevel) * (1 - Math.exp(-followSpeed * dt));
    if (rageLevel < 0.08) rageLevel = 0;

    // Accumulate lasting campus energy whenever frustration is present
    if (rageLevel > 2.5) {
      totalRageEnergy += (rageLevel * 0.42 + (micLevel > 0.3 ? micLevel * 8 : 0)) * dt;
      checkFireworkThresholds();
    }

    emitAccumulator += dt;
    if (emitAccumulator >= 0.06) {
      emitAccumulator = 0;
      emitSnapshot();
    }

    rafId = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running) return;
    running = true;
    lastFrameTime = performance.now();
    window.addEventListener('pointerdown', handleClick, { passive: true });
    window.addEventListener('pointermove', handleMouseMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    rafId = requestAnimationFrame(tick);
  };

  const stop = () => {
    running = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointerdown', handleClick);
    window.removeEventListener('pointermove', handleMouseMove);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('blur', handleBlur);
    disableMic();
  };

  const enableMic = async () => {
    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        micStatus = 'fallback';
        markSignal('Keyboard mode');
        emitSnapshot();
        return 'fallback';
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) {
        stream.getTracks().forEach((t) => t.stop());
        micStatus = 'fallback';
        emitSnapshot();
        return 'fallback';
      }
      audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      micStream = stream;
      micData = new Uint8Array(analyser.frequencyBinCount);
      micStatus = 'active';
      markSignal('Mic listening');
      emitSnapshot();
      return 'active';
    } catch {
      // Explicit, graceful zero-error fallback to keyboard-mash mode
      micStatus = 'fallback';
      micLevel = 0;
      markSignal('Keyboard mode');
      emitSnapshot();
      return 'fallback';
    }
  };

  const disableMic = () => {
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
    micData = null;
    micLevel = 0;
    if (micStatus === 'active') {
      micStatus = 'idle';
      emitSnapshot();
    }
  };

  const boostRage = (rageDelta = 28, energyDelta = 30) => {
    addImpulse(rageDelta, 'Debug spike');
    totalRageEnergy += energyDelta;
    checkFireworkThresholds();
    emitSnapshot();
  };

  const reset = () => {
    rageLevel = 0;
    targetImpulse = 0;
    totalRageEnergy = 0;
    nextFireworkAt = 90;
    fireworksTriggered = 0;
    counters.rageClicks = 0;
    counters.cursorShakes = 0;
    counters.keyMashes = 0;
    counters.tabBlurs = 0;
    counters.rapidMoves = 0;
    clickHistory = [];
    keyHistory = [];
    shakeFlips = [];
    lastSignal = 'Calm';
    emitSnapshot();
  };

  return {
    start,
    stop,
    enableMic,
    disableMic,
    boostRage,
    reset,
  };
}
