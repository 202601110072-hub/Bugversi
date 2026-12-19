import { RotateCcw, Sparkles, X, Zap } from 'lucide-react';
import { useStore } from '../store/useStore';

export default function DebugPanel({ onBoostRage, onResetRage }) {
  const started = useStore((s) => s.started);
  const debugOpen = useStore((s) => s.debugOpen);
  const toggleDebug = useStore((s) => s.toggleDebug);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const rageLevel = useStore((s) => s.rageLevel);
  const totalRageEnergy = useStore((s) => s.totalRageEnergy);
  const powerProgress = useStore((s) => s.powerProgress);
  const litWindows = useStore((s) => s.litWindows);
  const totalWindows = useStore((s) => s.totalWindows);
  const micLevel = useStore((s) => s.micLevel);
  const micStatus = useStore((s) => s.micStatus);
  const lastSignal = useStore((s) => s.lastSignal);
  const signals = useStore((s) => s.signals);
  const fireworksTriggered = useStore((s) => s.fireworksTriggered);
  const nextFireworkAt = useStore((s) => s.nextFireworkAt);

  if (!started || !debugOpen) return null;

  const rows = [
    ['Last signal', lastSignal],
    ['Live rage', `${rageLevel.toFixed(1)} / 100`],
    ['Total energy', `${totalRageEnergy.toFixed(1)} J`],
    ['Campus power', `${Math.round(powerProgress * 100)}% (${litWindows}/${totalWindows})`],
    ['Rage clicks', signals.rageClicks],
    ['Cursor shakes', signals.cursorShakes],
    ['Key mashes', signals.keyMashes],
    ['Rapid moves', signals.rapidMoves],
    ['Tab blurs', signals.tabBlurs],
    ['Mic status', micStatus === 'fallback' ? 'keyboard fallback' : micStatus],
    ['Mic volume', `${Math.round(micLevel * 100)}%`],
    ['Fireworks', `${fireworksTriggered} (next @ ${nextFireworkAt} J)`],
  ];

  return (
    <section
      data-rage-ignore="true"
      aria-label="Rage engine debug panel"
      className="fixed bottom-24 left-5 z-30 w-[274px] rounded-xl border border-white/14 p-3.5 text-xs text-[#e4e8f5]"
      style={{ backgroundColor: 'rgba(11, 16, 33, 0.92)' }}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#f8f4ec]">Signal Monitor</span>
          <span className="font-mono text-[10px] text-[#8f99bf]">D</span>
        </div>
        <button
          type="button"
          onClick={toggleDebug}
          aria-label="Close debug panel"
          className="cursor-pointer rounded p-1 text-[#9ca6c9] transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <dl className="mt-2.5 space-y-1.5 font-mono text-[11px] tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="text-[#8e98bd]">{label}</dt>
            <dd className="truncate text-right text-[#f3f0e8]">{String(value)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2.5">
        <button
          type="button"
          onClick={() => onBoostRage(30, 35)}
          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#e89d43] px-2 py-1.5 text-[11px] font-medium text-[#111528] transition-colors hover:bg-[#f2ad57]"
        >
          <Zap className="h-3 w-3" aria-hidden="true" />
          <span>+30 Rage</span>
        </button>
        <button
          type="button"
          onClick={() => onBoostRage(42, 160)}
          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/14 px-2 py-1.5 text-[11px] font-medium text-[#f3f0e8] transition-colors hover:bg-white/10"
        >
          <Zap className="h-3 w-3 text-[#f59e0b]" aria-hidden="true" />
          <span>+160 J</span>
        </button>
        <button
          type="button"
          onClick={triggerFirework}
          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/14 px-2 py-1.5 text-[11px] font-medium text-[#f3f0e8] transition-colors hover:bg-white/10"
        >
          <Sparkles className="h-3 w-3 text-[#ffd479]" aria-hidden="true" />
          <span>Firework</span>
        </button>
        <button
          type="button"
          onClick={onResetRage}
          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/14 px-2 py-1.5 text-[11px] font-medium text-[#cfd5eb] transition-colors hover:bg-white/10"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </section>
  );
}
