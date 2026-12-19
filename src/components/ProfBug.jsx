import { useCallback, useEffect, useRef, useState } from 'react';
import { Bug, MessageSquareQuote, RefreshCw } from 'lucide-react';
import { getRageTier, getRoastLine } from '../lib/roast';
import { useStore } from '../store/useStore';

/**
 * Prof. Bug speech bubble HUD paired with the floating 3D Prof. Bug
 * character hovering above Takshashila Lawn.
 * Adapts tone (calm, rising, furious) to live rageLevel and student profile.
 */
export default function ProfBug() {
  const started = useStore((s) => s.started);
  const activeLevel = useStore((s) => s.activeLevel);
  const profile = useStore((s) => s.profile);
  const rageLevel = useStore((s) => s.rageLevel);
  const lastSignal = useStore((s) => s.lastSignal);

  const [bubble, setBubble] = useState('');
  const [tier, setTier] = useState('calm');
  const [minimized, setMinimized] = useState(false);
  const lastTierRef = useRef('calm');
  const lastFetchAtRef = useRef(0);

  const fetchRoast = useCallback(
    async (levelOverride) => {
      const currentLevel = typeof levelOverride === 'number' ? levelOverride : rageLevel;
      lastFetchAtRef.current = performance.now();
      const result = await getRoastLine({
        rageLevel: currentLevel,
        profile,
        lastSignal,
      });
      setBubble(result.text);
      setTier(result.tier);
    },
    [rageLevel, profile, lastSignal],
  );

  // Initial welcome roast on entering campus or editing profile
  useEffect(() => {
    if (!started) return;
    fetchRoast(0);
    lastTierRef.current = 'calm';
  }, [started, profile.name, profile.branch, profile.year]); // eslint-disable-line react-hooks/exhaustive-deps

  // Swap roast automatically when rage crosses a tier boundary (calm -> rising -> furious)
  useEffect(() => {
    if (!started) return;
    const nextTier = getRageTier(rageLevel);
    const elapsed = performance.now() - lastFetchAtRef.current;

    if (nextTier !== lastTierRef.current && elapsed > 2600) {
      lastTierRef.current = nextTier;
      fetchRoast(rageLevel);
    }
  }, [started, rageLevel, fetchRoast]);

  if (!started || activeLevel) return null;

  const borderTone =
    tier === 'furious'
      ? 'border-[#ef5a4a]/50'
      : tier === 'rising'
        ? 'border-[#f59e0b]/45'
        : 'border-white/14';

  const accentText =
    tier === 'furious'
      ? 'text-[#ff9b8e]'
      : tier === 'rising'
        ? 'text-[#ffd27d]'
        : 'text-[#cfd5eb]';

  if (minimized) {
    return (
      <button
        type="button"
        data-rage-ignore="true"
        onClick={() => setMinimized(false)}
        className="pointer-events-auto fixed top-16 left-6 z-20 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/14 px-3 py-1.5 text-xs font-medium text-[#f3f0e8] transition-colors hover:bg-white/10"
        style={{ backgroundColor: 'rgba(13, 18, 36, 0.88)' }}
      >
        <Bug className="h-3.5 w-3.5 text-[#f5b656]" aria-hidden="true" />
        <span>Prof. Bug</span>
      </button>
    );
  }

  return (
    <aside
      data-rage-ignore="true"
      aria-label="Prof. Bug commentary"
      className={`pointer-events-auto fixed top-16 left-6 z-20 w-[min(320px,calc(100vw-48px))] rounded-2xl border p-3.5 text-[#f3f0e8] shadow-xl ${borderTone}`}
      style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e89d43]/20 text-[#ffd27d]">
            <Bug className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <span className="text-xs font-semibold text-[#f8f4ec]">Prof. Bug</span>
          <span className={`font-mono text-[10px] capitalize ${accentText}`}>{tier}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fetchRoast(rageLevel)}
            title="New roast"
            aria-label="Get another roast from Prof. Bug"
            className="cursor-pointer rounded p-1 text-[#9ea8ca] transition-colors hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            title="Hide speech bubble"
            aria-label="Minimize Prof. Bug speech bubble"
            className="cursor-pointer rounded p-1 text-[#9ea8ca] transition-colors hover:bg-white/10 hover:text-white"
          >
            <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[#e4e8f5]">
        &ldquo;{bubble || `Scanning ${profile.branch} energy levels...`}&rdquo;
      </p>
    </aside>
  );
}
