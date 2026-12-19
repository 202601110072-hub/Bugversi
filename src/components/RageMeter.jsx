import { useEffect, useRef } from 'react';
import { Mic, MicOff, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../store/useStore';

function getRageMood(level) {
  if (level >= 80) return 'Grid Overload';
  if (level >= 55) return 'Exam Week';
  if (level >= 30) return 'Mild Panic';
  if (level >= 10) return 'Simmering';
  return 'Calm';
}

export default function RageMeter({ onEnableMic, onDisableMic }) {
  const started = useStore((s) => s.started);
  const rageLevel = useStore((s) => s.rageLevel);
  const totalRageEnergy = useStore((s) => s.totalRageEnergy);
  const litWindows = useStore((s) => s.litWindows);
  const totalWindows = useStore((s) => s.totalWindows);
  const micStatus = useStore((s) => s.micStatus);
  const debugOpen = useStore((s) => s.debugOpen);
  const toggleDebug = useStore((s) => s.toggleDebug);
  const activeLevel = useStore((s) => s.activeLevel);

  const needleRef = useRef(null);
  const containerRef = useRef(null);
  const rageRef = useRef(rageLevel);

  useEffect(() => {
    rageRef.current = rageLevel;
  }, [rageLevel]);

  // Smooth high-frequency needle jitter that intensifies with rageLevel
  useEffect(() => {
    if (!started) return undefined;
    let rafId = 0;

    const animate = () => {
      const level = rageRef.current;
      const baseAngle = -90 + (Math.min(100, Math.max(0, level)) / 100) * 180;
      const normalized = level / 100;
      const jitterAmp = level > 6 ? normalized * normalized * 11.5 + 0.6 : 0;
      const jitter = jitterAmp > 0 ? (Math.random() - 0.5) * 2 * jitterAmp : 0;

      if (needleRef.current) {
        needleRef.current.style.transform = `rotate(${(baseAngle + jitter).toFixed(2)}deg)`;
      }

      if (containerRef.current) {
        if (level > 62) {
          const shake = ((level - 62) / 38) * 2.2;
          const sx = (Math.random() - 0.5) * 2 * shake;
          const sy = (Math.random() - 0.5) * 2 * shake;
          containerRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        } else {
          containerRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [started]);

  if (!started) return null;

  const isActiveMic = micStatus === 'active';
  const isFallback = micStatus === 'fallback';
  const mood = getRageMood(rageLevel);
  const accentColor =
    rageLevel >= 75 ? '#ef5a4a' : rageLevel >= 40 ? '#f59e0b' : '#e8c47a';

  return (
    <aside
      ref={containerRef}
      aria-label="Rage-o-meter"
      className={`fixed top-4 right-5 z-40 w-[238px] rounded-xl border border-white/12 p-3.5 text-[#f3f0e8] ${
        activeLevel ? 'hidden md:block' : 'block'
      }`}
      style={{ backgroundColor: 'rgba(13, 18, 36, 0.88)' }}
    >
      {/* Dial header */}
      <div className="flex items-center justify-between text-[11px] text-[#b9c1de]">
        <span className="font-medium text-[#e4e8f5]">Rage-o-meter</span>
        <span>{mood}</span>
      </div>

      {/* Semicircular analog needle gauge */}
      <div className="relative mt-1 flex flex-col items-center">
        <svg viewBox="0 0 180 100" className="h-[92px] w-full overflow-visible" aria-hidden="true">
          {/* Background track */}
          <path
            d="M 18 88 A 72 72 0 0 1 162 88"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Zone 1: calm amber */}
          <path
            d="M 18 88 A 72 72 0 0 1 68 20"
            fill="none"
            stroke="#e8c47a"
            strokeWidth="10"
            strokeLinecap="round"
            opacity="0.32"
          />
          {/* Zone 2: building orange */}
          <path
            d="M 74 18 A 72 72 0 0 1 130 28"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="10"
            opacity="0.45"
          />
          {/* Zone 3: peak crimson */}
          <path
            d="M 135 33 A 72 72 0 0 1 162 88"
            fill="none"
            stroke="#ef5a4a"
            strokeWidth="10"
            strokeLinecap="round"
            opacity="0.62"
          />
          {/* Tick marks */}
          {[0, 25, 50, 75, 100].map((v) => {
            const rad = ((-180 + (v / 100) * 180) * Math.PI) / 180;
            const x1 = 90 + Math.cos(rad) * 58;
            const y1 = 88 + Math.sin(rad) * 58;
            const x2 = 90 + Math.cos(rad) * 65;
            const y2 = 88 + Math.sin(rad) * 65;
            return (
              <line
                key={v}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(243,240,232,0.45)"
                strokeWidth="2"
              />
            );
          })}
          {/* Rotating needle group */}
          <g
            ref={needleRef}
            style={{ transformOrigin: '90px 88px', transform: 'rotate(-90deg)' }}
          >
            <line x1="90" y1="88" x2="90" y2="26" stroke={accentColor} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="90" cy="88" r="7" fill="#182036" stroke={accentColor} strokeWidth="2.5" />
          </g>
        </svg>

        {/* Numeric readout */}
        <div className="-mt-1 flex w-full items-baseline justify-between px-1">
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-2xl font-medium tabular-nums" style={{ color: accentColor }}>
              {Math.round(rageLevel)}
            </span>
            <span className="font-mono text-[11px] text-[#9aa4c7]">/100</span>
          </div>
          <div className="text-right font-mono text-[11px] leading-tight text-[#b9c1de] tabular-nums">
            <div>{Math.floor(totalRageEnergy)} J</div>
            <div className="text-[#8e99bf]">
              {litWindows}/{totalWindows} lit
            </div>
          </div>
        </div>
      </div>

      {/* Controls: optional mic opt-in + debug toggle */}
      <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
        <button
          type="button"
          data-rage-ignore="true"
          onClick={isActiveMic ? onDisableMic : onEnableMic}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            isActiveMic
              ? 'bg-[#e89d43] text-[#111528]'
              : 'border border-white/10 text-[#d5daf0] hover:bg-white/8'
          }`}
        >
          {isActiveMic ? (
            <>
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mic on</span>
            </>
          ) : (
            <>
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isFallback ? 'Key mode' : 'Use mic'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          data-rage-ignore="true"
          onClick={toggleDebug}
          title="Toggle live signal debug panel (D)"
          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            debugOpen
              ? 'bg-white/18 text-[#f8f4ec]'
              : 'border border-white/10 text-[#b9c1de] hover:bg-white/8 hover:text-[#f8f4ec]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Debug</span>
        </button>
      </div>
    </aside>
  );
}
