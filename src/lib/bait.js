/**
 * Reusable rage-bait mechanics library for BugVersity: MIT AOE Edition.
 * Every mechanic is deliberately funny, adds rage energy, and is guaranteed
 * to be beatable so players stay engaged instead of getting soft-locked.
 */

const GASLIGHT_LINES = [
  'You definitely did not click that button.',
  'No medical certificate was ever uploaded. Check your imagination.',
  'We already fixed that 5 minutes ago. Must be your WiFi.',
  'Attendance was 74.9% yesterday too. Nothing went backwards.',
  'Your session never expired. You just blinked too loudly.',
];

const POPUP_CHAIN_COPY = [
  {
    title: 'Your session expired. Your attendance did not.',
    body: 'Error ERP-404: Please close this popup to confirm you are still enrolled.',
    cta: 'Okay, close',
  },
  {
    title: 'Are you sure you want to close the previous popup?',
    body: 'Closing popups without an HOD counter-signature reduces your aura by 2%.',
    cta: 'Yes, close anyway',
  },
  {
    title: 'Final Notice: Re-confirming your confirmation.',
    body: 'Just checking if you actually meant it. Also your biometric scan timed out.',
    cta: 'Fine, let me in',
  },
  {
    title: 'Bonus Form: Confirm you saw the Final Notice.',
    body: 'Submit blue-ink screenshot by 2:01 PM (counter closes at 2:00 PM).',
    cta: 'Acknowledge pain',
  },
];

/**
 * Shows a celebratory win state, then cruelly reverts it after delayMs
 * with a deadpan explanation while rewarding rage energy.
 */
export function fakeWin({ onWin, onRevert, delayMs = 1500, onBoostRage, rageDelta = 24, energyDelta = 20 }) {
  if (typeof onWin === 'function') onWin();
  if (typeof onBoostRage === 'function') onBoostRage(Math.round(rageDelta * 0.4), Math.round(energyDelta * 0.4));

  const timerId = window.setTimeout(() => {
    if (typeof onRevert === 'function') onRevert();
    if (typeof onBoostRage === 'function') onBoostRage(rageDelta, energyDelta);
  }, delayMs);

  return () => window.clearTimeout(timerId);
}

/**
 * Creates a timestamped gaslighting toast object denying an action that just happened.
 */
export function gaslightToast(customMessage) {
  const text =
    customMessage || GASLIGHT_LINES[Math.floor(Math.random() * GASLIGHT_LINES.length)];
  return {
    id: `gl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    text,
    createdAt: Date.now(),
  };
}

/**
 * Builds a finite sequence of escalating popups (guaranteed beatable).
 */
export function popupChain(count = 3) {
  const total = Math.max(1, Math.min(count, POPUP_CHAIN_COPY.length));
  return POPUP_CHAIN_COPY.slice(0, total).map((item, idx) => ({
    ...item,
    step: idx + 1,
    total,
  }));
}

/**
 * Progress helper that approaches `stallAt` smoothly and refuses to cross 100%.
 */
export function almostThere(current = 0, { stallAt = 99, jitter = 0.25 } = {}) {
  const next = current < stallAt - 1 ? current + (stallAt - current) * 0.35 : stallAt + (Math.random() - 0.5) * jitter;
  return Number(Math.max(0, Math.min(stallAt, next)).toFixed(1));
}

/**
 * Bounded dodge offset calculator. After `maxEscapes`, the button gives up
 * and returns to { x: 0, y: 0, escaped: false } so the user can always win.
 */
export function dodgeButton({
  currentCount = 0,
  maxEscapes = 5,
  laneHeight = 96,
  buttonHeight = 36,
  maxHorizontal = 78,
} = {}) {
  if (currentCount >= maxEscapes) {
    return { x: 0, y: 0, surrendered: true, nextCount: currentCount };
  }
  const maxY = Math.max(10, Math.floor((laneHeight - buttonHeight) / 2) - 8);
  const x = Math.round((Math.random() - 0.72) * maxHorizontal * 2);
  const y = Math.round((Math.random() - 0.5) * maxY * 2);
  return {
    x: Math.max(-maxHorizontal, Math.min(16, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
    surrendered: false,
    nextCount: currentCount + 1,
  };
}

/**
 * Attaches a friendly beforeunload prompt during active levels.
 * Returns a cleanup disposer.
 */
export function rageQuitTrap(active = true) {
  if (!active) return () => {};
  const handler = (event) => {
    event.preventDefault();
    event.returnValue = 'Leaving now drops your attendance to 74.8%. Stay to convert rage into light!';
    return event.returnValue;
  };
  window.addEventListener('beforeunload', handler);
  return () => window.removeEventListener('beforeunload', handler);
}
