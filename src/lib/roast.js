import roastBank from '../data/roasts.json';

const ROAST_API_URL = import.meta.env.VITE_ROAST_API_URL || '';
const LLM_TIMEOUT_MS = 3000;

const lastPickedByTier = {
  calm: -1,
  rising: -1,
  furious: -1,
};

export function getRageTier(rageLevel = 0) {
  if (rageLevel >= 60) return 'furious';
  if (rageLevel >= 22) return 'rising';
  return 'calm';
}

function interpolateLine(template, profile) {
  const safeName = (profile?.name || 'Student').trim() || 'Student';
  const safeBranch = profile?.branch || 'Engineering';
  const safeYear = profile?.year || 'B.Tech';
  return template
    .replaceAll('{name}', safeName)
    .replaceAll('{branch}', safeBranch)
    .replaceAll('{year}', safeYear);
}

export function getLocalRoast(rageLevel, profile) {
  const tier = getRageTier(rageLevel);
  const pool = roastBank[tier] || roastBank.calm;
  if (!pool.length) {
    return interpolateLine('Hang in there, {name}. BugVersity runs on vibes and voltage.', profile);
  }

  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastPickedByTier[tier]) {
    idx = (idx + 1) % pool.length;
  }
  lastPickedByTier[tier] = idx;
  return interpolateLine(pool[idx], profile);
}

/**
 * Fetches a dynamic Prof. Bug roast from an optional serverless proxy
 * with a strict 3-second timeout, falling back seamlessly to the 60-line local bank.
 */
export async function getRoastLine({ rageLevel = 0, profile, lastSignal = 'Calm' }) {
  const tier = getRageTier(rageLevel);

  if (!ROAST_API_URL) {
    return {
      text: getLocalRoast(rageLevel, profile),
      tier,
      source: 'bank',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const res = await fetch(ROAST_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        name: profile?.name || 'Student',
        branch: profile?.branch || 'Engineering',
        year: profile?.year || 'B.Tech',
        rageLevel: Math.round(rageLevel),
        tier,
        lastSignal,
      }),
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Proxy error ${res.status}`);
    }
    const data = await res.json();
    const line = typeof data?.roast === 'string' ? data.roast.trim() : '';
    if (!line) throw new Error('Empty roast');

    return {
      text: line.slice(0, 180),
      tier,
      source: 'llm',
    };
  } catch {
    window.clearTimeout(timeoutId);
    return {
      text: getLocalRoast(rageLevel, profile),
      tier,
      source: 'bank',
    };
  }
}
