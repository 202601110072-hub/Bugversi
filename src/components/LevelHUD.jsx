import { ArrowLeft } from 'lucide-react';
import { useStore } from '../store/useStore';

export default function LevelHUD({ title, subtitle, progress = 0, progressLabel = 'Crash charge', hint }) {
  const exitLevel = useStore((s) => s.exitLevel);
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div
      data-rage-ignore="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-4 px-5 pt-4 md:pr-[270px] md:pl-6"
    >
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          onClick={exitLevel}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 px-3 py-2 text-xs font-medium text-[#e4e8f5] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Campus</span>
        </button>

        <div className="hidden items-baseline gap-2.5 sm:flex">
          <span className="font-display text-base font-bold text-[#f8f4ec] whitespace-nowrap">
            {title}
          </span>
          {subtitle && (
            <>
              <span className="text-xs text-[#8f99bf]" aria-hidden="true">·</span>
              <span className="text-xs text-[#b9c1de] whitespace-nowrap">{subtitle}</span>
            </>
          )}
        </div>
      </div>

      {/* Crash / level progress bar tucked center-right */}
      <div
        className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/14 px-3.5 py-2"
        style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-4 text-[10px] text-[#b9c1de]">
            <span>{progressLabel}</span>
            <span className="font-mono text-[#f5b656] tabular-nums">{Math.round(clamped)}%</span>
          </div>
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/12 sm:w-44">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${clamped}%`,
                background:
                  clamped >= 80
                    ? 'linear-gradient(90deg, #f59e0b 0%, #ef5a4a 100%)'
                    : 'linear-gradient(90deg, #e8c47a 0%, #f59e0b 100%)',
              }}
            />
          </div>
        </div>
        {hint && (
          <span className="hidden max-w-[170px] truncate text-[11px] text-[#8f99bf] lg:inline">
            {hint}
          </span>
        )}
      </div>
    </div>
  );
}
