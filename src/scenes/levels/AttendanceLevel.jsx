import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Sparkles, Upload } from 'lucide-react';
import LevelHUD from '../../components/LevelHUD';
import { GaslightToastStack, PopupChainModal } from '../../components/PopupChain';
import {
  almostThere,
  dodgeButton,
  fakeWin,
  gaslightToast,
  popupChain,
  rageQuitTrap,
} from '../../lib/bait';
import { useStore } from '../../store/useStore';

const CAPTCHA_POOL = ['7Q9xL', '4b8K2', 'R2t9P', 'm6V3z', '9H4wN', '2p7Xc'];
const CAPTCHA_ERRORS = [
  'Incorrect. Letter #3 looked slightly sarcastic.',
  'Captcha expired 0.2 seconds before you clicked.',
  'Validation failed: insufficient biometric enthusiasm.',
  'Mismatch detected. Please type with more regret.',
  'Server says you are 0.1% robot.',
];

const DODGE_LABELS = [
  'Submit medical certificate',
  'Needs HOD counter-sign',
  'Blue ink only, try again',
  'Come after lunch (2–2:05 PM)',
  'Attach xerox of original',
  'Okay fine, submit now',
];

const SUBJECTS = [
  { code: 'CS301', name: 'Operating Systems', held: 48, attended: 36, pct: '75.0%' },
  { code: 'CS302', name: 'Theory of Computation', held: 44, attended: 32, pct: '72.7%' },
  { code: 'CS303', name: 'Database Systems', held: 52, attended: 39, pct: '75.0%' },
  { code: 'CS304', name: 'Computer Networks', held: 46, attended: 35, pct: '76.1%' },
];

const CRASH_ENERGY_REWARD = 150;
const MAX_DODGE_ESCAPES = 5;

function CaptchaGraphic({ code }) {
  return (
    <svg
      viewBox="0 0 180 54"
      className="h-12 w-40 rounded border border-[#b9c2cf] bg-[#e9edf2]"
      aria-label={`Captcha code ${code}`}
    >
      <path d="M 0 14 Q 45 4, 90 22 T 180 18" stroke="#9aa8bd" strokeWidth="1.4" fill="none" />
      <path d="M 0 38 Q 60 50, 120 26 T 180 40" stroke="#a89fb5" strokeWidth="1.2" fill="none" />
      <line x1="12" y1="6" x2="168" y2="48" stroke="#b3bac7" strokeWidth="1" />
      {code.split('').map((ch, idx) => {
        const x = 22 + idx * 28;
        const y = 33 + (idx % 2 === 0 ? -3 : 4);
        const rot = (idx % 2 === 0 ? -1 : 1) * (10 + ((idx * 7) % 14));
        return (
          <text
            key={`${code}-${idx}`}
            x={x}
            y={y}
            transform={`rotate(${rot} ${x} ${y})`}
            fill="#273247"
            fontSize="24"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {ch}
          </text>
        );
      })}
      {[18, 44, 71, 96, 124, 150, 165].map((dx, i) => (
        <circle key={dx} cx={dx} cy={10 + ((i * 17) % 34)} r="1.4" fill="#64748b" opacity="0.6" />
      ))}
    </svg>
  );
}

function GoldenCrackOverlay({ studentName, onReturn }) {
  const crackPaths = useMemo(
    () => [
      'M 50 50 L 38 35 L 22 28 L 4 12',
      'M 50 50 L 63 32 L 78 24 L 98 8',
      'M 50 50 L 67 56 L 84 68 L 99 88',
      'M 50 50 L 33 62 L 18 76 L 3 94',
      'M 50 50 L 52 24 L 46 6 L 54 0',
      'M 50 50 L 26 49 L 12 44 L 0 51',
      'M 50 50 L 76 47 L 91 53 L 100 48',
      'M 50 50 L 47 74 L 56 89 L 49 100',
    ],
    [],
  );

  return (
    <div
      data-rage-ignore="true"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(11, 16, 33, 0.76)' }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="goldCoreMit" cx="50%" cy="50%" r="45%">
            <stop offset="0%" stopColor="#ffd97d" stopOpacity="0.45" />
            <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="100" height="100" fill="url(#goldCoreMit)" />
        {crackPaths.map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="#ffaa3b" strokeWidth="0.95" strokeLinecap="round" opacity="0.55" />
            <path d={d} fill="none" stroke="#fff3cc" strokeWidth="0.35" strokeLinecap="round" />
          </g>
        ))}
      </svg>

      <div
        className="relative z-10 w-full max-w-md rounded-2xl border border-[#f5c062]/45 p-7 text-center text-[#f8f4ec]"
        style={{ backgroundColor: 'rgba(16, 21, 38, 0.94)' }}
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e89d43]/20 text-[#ffd27d]">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          Portal cracked, {studentName}.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
          Your rage broke the 74.9% loop. Golden seams poured straight into Takshashila&apos;s generator tower.
        </p>
        <div className="mt-4 flex items-center justify-center gap-3 font-mono text-xs text-[#ffd27d] tabular-nums">
          <span>+{CRASH_ENERGY_REWARD} J</span>
          <span aria-hidden="true">·</span>
          <span>Windows lit</span>
          <span aria-hidden="true">·</span>
          <span>Firework launched</span>
        </div>
        <button
          type="button"
          onClick={onReturn}
          className="mt-6 w-full cursor-pointer rounded-lg bg-[#e89d43] px-5 py-3 text-sm font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57]"
        >
          Watch MIT AOE glow
        </button>
      </div>
    </div>
  );
}

export default function AttendanceLevel({ onBoostRage }) {
  const profile = useStore((s) => s.profile);
  const globalRage = useStore((s) => s.rageLevel);
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const [displayAttendance, setDisplayAttendance] = useState(74.9);
  const [barNote, setBarNote] = useState('');
  const [dodgeOffset, setDodgeOffset] = useState({ x: 0, y: 0 });
  const [dodgeCount, setDodgeCount] = useState(0);
  const [dodgeSurrendered, setDodgeSurrendered] = useState(false);
  const [fakeWinState, setFakeWinState] = useState('idle'); // 'idle' | 'won' | 'reverted'
  const [captchaIdx, setCaptchaIdx] = useState(0);
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [syncPct, setSyncPct] = useState(92);
  const [popupQueue, setPopupQueue] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [crashCharge, setCrashCharge] = useState(10);
  const [crashed, setCrashed] = useState(false);
  const [shakeClass, setShakeClass] = useState(false);

  const crashHandledRef = useRef(false);
  const lastHoverTickRef = useRef(0);
  const lastDodgeTickRef = useRef(0);
  const interactionsRef = useRef(0);
  const chainTriggeredRef = useRef(false);
  const fakeWinCleanupRef = useRef(null);
  const dodgeLaneRef = useRef(null);
  const dodgeBtnRef = useRef(null);

  // Friendly rage-quit trap while inside the portal
  useEffect(() => rageQuitTrap(!crashed), [crashed]);
  useEffect(() => () => { fakeWinCleanupRef.current?.(); }, []);

  // Gentle stalled biometric sync bar hovering around 99%
  useEffect(() => {
    if (crashed) return undefined;
    const id = window.setInterval(() => {
      setSyncPct((prev) => almostThere(prev, { stallAt: 99, jitter: 0.2 }));
    }, 900);
    return () => window.clearInterval(id);
  }, [crashed]);

  const pushToast = useCallback((customText) => {
    const item = gaslightToast(customText);
    setToasts((prev) => [...prev.slice(-2), item]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, 3600);
  }, []);

  const triggerCrash = useCallback(() => {
    if (crashHandledRef.current) return;
    crashHandledRef.current = true;
    fakeWinCleanupRef.current?.();
    setCrashed(true);
    completeLevel('attendance');
    onBoostRage(58, CRASH_ENERGY_REWARD);
    triggerFirework();
  }, [completeLevel, onBoostRage, triggerFirework]);

  const bumpFrustration = useCallback(
    (localDelta, rageDelta, energyDelta) => {
      if (crashHandledRef.current) return;
      onBoostRage(rageDelta, energyDelta);
      setShakeClass(true);
      window.setTimeout(() => setShakeClass(false), 180);

      interactionsRef.current += 1;
      if (interactionsRef.current === 4 && !chainTriggeredRef.current) {
        chainTriggeredRef.current = true;
        setPopupQueue(popupChain(3));
      }

      setCrashCharge((prev) => {
        const next = Math.min(100, prev + localDelta);
        if (next >= 100) window.setTimeout(() => triggerCrash(), 180);
        return next;
      });
    },
    [onBoostRage, triggerCrash],
  );

  // Real global rage signals also drive the portal crash charge
  useEffect(() => {
    if (crashed || globalRage < 30) return;
    setCrashCharge((prev) => {
      const next = Math.min(100, prev + (globalRage - 28) * 0.08);
      if (next >= 100) window.setTimeout(() => triggerCrash(), 120);
      return next;
    });
  }, [globalRage, crashed, triggerCrash]);

  const handleBarHover = () => {
    const now = performance.now();
    if (now - lastHoverTickRef.current < 280) return;
    lastHoverTickRef.current = now;
    setDisplayAttendance((prev) => Math.max(61.4, Number((prev - (0.6 + Math.random() * 0.8)).toFixed(1))));
    setBarNote('Recalculating biometric grace period...');
    bumpFrustration(11, 14, 10);
  };

  const handleMedicalInteraction = () => {
    if (dodgeSurrendered) {
      // Button surrendered after MAX_DODGE_ESCAPES -> trigger fakeWin()!
      if (fakeWinState === 'won') return;
      fakeWinCleanupRef.current?.();
      fakeWinCleanupRef.current = fakeWin({
        delayMs: 1500,
        onBoostRage,
        onWin: () => {
          setFakeWinState('won');
          setDisplayAttendance(75.2);
          setBarNote('Medical certificate accepted! You are eligible!');
        },
        onRevert: () => {
          setFakeWinState('reverted');
          setDisplayAttendance(74.9);
          setBarNote('Approval reverted: stamp #4 looked 3° tilted.');
          pushToast('You never uploaded a medical certificate.');
          bumpFrustration(28, 30, 22);
        },
      });
      return;
    }

    const now = performance.now();
    if (now - lastDodgeTickRef.current < 160) return;
    lastDodgeTickRef.current = now;

    const result = dodgeButton({
      currentCount: dodgeCount,
      maxEscapes: MAX_DODGE_ESCAPES,
      laneHeight: dodgeLaneRef.current?.clientHeight || 96,
      buttonHeight: dodgeBtnRef.current?.offsetHeight || 34,
      maxHorizontal: 72,
    });
    setDodgeOffset({ x: result.x, y: result.y });
    setDodgeCount(result.nextCount);
    if (result.surrendered) {
      setDodgeSurrendered(true);
      pushToast('Okay, the button got tired. Try clicking it now.');
    } else {
      bumpFrustration(13, 16, 11);
    }
  };

  const handleSubmitCaptcha = (event) => {
    event.preventDefault();
    const err = CAPTCHA_ERRORS[interactionsRef.current % CAPTCHA_ERRORS.length];
    setCaptchaError(err);
    setCaptchaInput('');
    setCaptchaIdx((prev) => (prev + 1) % CAPTCHA_POOL.length);
    pushToast();
    bumpFrustration(18, 22, 16);
  };

  const handleAdvancePopup = () => {
    setPopupQueue((prev) => prev.slice(1));
    pushToast('Popup never happened. Carry on.');
    bumpFrustration(12, 15, 11);
  };

  if (crashed) {
    return <GoldenCrackOverlay studentName={profile.name || 'Student'} onReturn={exitLevel} />;
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-16 pb-6">
      <LevelHUD
        title="Level 1: The 75% Portal"
        subtitle="MIT AOE Academic ERP"
        progress={crashCharge}
        progressLabel="Portal crash charge"
        hint="Raise rage to shatter it"
      />

      <div
        className={`relative w-full max-w-2xl overflow-hidden rounded-lg border border-[#2b3446] bg-[#f4f6f9] text-[#1f2937] shadow-2xl transition-transform duration-100 ${
          shakeClass ? 'translate-x-1 -translate-y-0.5' : ''
        }`}
      >
        {/* Institutional ERP Banner */}
        <header className="flex flex-wrap items-center justify-between gap-2 bg-[#1e2d4a] px-5 py-3 text-white">
          <div>
            <div className="text-sm font-semibold tracking-tight">
              MIT AOE · BugVersity Academic ERP
            </div>
            <div className="text-[11px] text-[#b7c4db]">
              {profile.name || 'Student'} · {profile.year} {profile.branch} · Sync {syncPct}%
            </div>
          </div>
          <div className="font-mono text-[11px] text-[#f4c678] tabular-nums">
            Required: 75.0%
          </div>
        </header>

        <div className="max-h-[calc(100vh-145px)] space-y-3.5 overflow-y-auto p-5">
          {/* Cursed 74.9% bar (or brief fakeWin green flash!) */}
          <div
            onMouseEnter={fakeWinState === 'won' ? undefined : handleBarHover}
            onMouseMove={fakeWinState === 'won' ? undefined : handleBarHover}
            className={`rounded-md border p-4 transition-colors ${
              fakeWinState === 'won'
                ? 'border-[#16a34a] bg-[#f0fdf4]'
                : 'cursor-not-allowed border-[#d6dce6] bg-white'
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#374151]">
                  {fakeWinState === 'won' && <CheckCircle2 className="h-4 w-4 text-[#16a34a]" aria-hidden="true" />}
                  <span>{fakeWinState === 'won' ? 'Eligibility Verified!' : 'Aggregate Attendance Status'}</span>
                </div>
                <div className={`mt-0.5 text-[11px] ${fakeWinState === 'won' ? 'text-[#15803d]' : 'text-[#9b2c2c]'}`}>
                  {barNote || 'Hover bar to verify biometric sync (0.1% short of eligibility).'}
                </div>
              </div>
              <div className="text-right">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    fakeWinState === 'won' ? 'text-[#15803d]' : 'text-[#b91c1c]'
                  }`}
                >
                  {displayAttendance.toFixed(1)}%
                </span>
                <div className="font-mono text-[10px] text-[#6b7280] tabular-nums">Target 75.0%</div>
              </div>
            </div>

            <div className="relative mt-3 h-4 w-full overflow-hidden rounded bg-[#e5e9f0]">
              <div className="absolute top-0 bottom-0 z-10 w-0.5 bg-[#1e2d4a]" style={{ left: '75%' }} />
              <div
                className={`h-full transition-all duration-200 ${fakeWinState === 'won' ? 'bg-[#16a34a]' : 'bg-[#c53030]'}`}
                style={{ width: `${displayAttendance}%` }}
              />
            </div>
          </div>

          {/* Subject Table */}
          <div className="overflow-x-auto rounded-md border border-[#d6dce6] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e8f0] bg-[#eef2f6] text-[#475569]">
                <tr>
                  <th className="px-3 py-2 font-medium">Subject</th>
                  <th className="px-3 py-2 text-right font-medium">Held</th>
                  <th className="px-3 py-2 text-right font-medium">Present</th>
                  <th className="px-3 py-2 text-right font-medium">Percent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1f7] font-mono text-[11px] tabular-nums">
                {SUBJECTS.map((subj) => (
                  <tr key={subj.code}>
                    <td className="px-3 py-1.5 font-sans text-[#1f2937]">{subj.code} · {subj.name}</td>
                    <td className="px-3 py-1.5 text-right text-[#475569]">{subj.held}</td>
                    <td className="px-3 py-1.5 text-right text-[#475569]">{subj.attended}</td>
                    <td className="px-3 py-1.5 text-right font-medium text-[#b91c1c]">{subj.pct}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Beatable Dodge Button lane */}
          <div
            ref={dodgeLaneRef}
            className="relative flex h-24 items-center justify-between gap-4 overflow-hidden rounded-md border border-[#d6dce6] bg-white px-4"
          >
            <div className="max-w-[46%]">
              <div className="text-xs font-semibold text-[#1f2937]">Medical Exemption Form</div>
              <div className="mt-0.5 text-[11px] text-[#64748b]">
                {dodgeSurrendered
                  ? 'Button exhausted. Submit it now!'
                  : `Escapes left: ${Math.max(0, MAX_DODGE_ESCAPES - dodgeCount)} / ${MAX_DODGE_ESCAPES}`}
              </div>
            </div>
            <button
              ref={dodgeBtnRef}
              type="button"
              onMouseEnter={dodgeSurrendered ? undefined : handleMedicalInteraction}
              onClick={handleMedicalInteraction}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3.5 py-2 text-xs font-medium text-white shadow-sm transition-transform duration-150 whitespace-nowrap ${
                dodgeSurrendered ? 'bg-[#15803d] hover:bg-[#166534]' : 'bg-[#1e2d4a]'
              }`}
              style={{ transform: `translate(${dodgeOffset.x}px, ${dodgeOffset.y}px)` }}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dodgeSurrendered ? DODGE_LABELS[5] : DODGE_LABELS[dodgeCount % 5]}</span>
            </button>
          </div>

          {/* Unpassable Captcha */}
          <form onSubmit={handleSubmitCaptcha} className="rounded-md border border-[#d6dce6] bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <CaptchaGraphic code={CAPTCHA_POOL[captchaIdx]} />
              <button
                type="button"
                onClick={() => { setCaptchaIdx((i) => (i + 1) % CAPTCHA_POOL.length); setCaptchaError(''); }}
                aria-label="Refresh captcha"
                className="inline-flex cursor-pointer items-center justify-center rounded border border-[#cbd5e1] p-2 text-[#475569] hover:bg-[#f1f5f9]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                type="text"
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value)}
                placeholder="Type characters exactly"
                className="min-w-[150px] flex-1 rounded border border-[#cbd5e1] bg-[#f8fafc] px-3 py-2 font-mono text-xs text-[#1f2937] focus:border-[#1e2d4a] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer rounded bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991b1b] whitespace-nowrap"
              >
                Verify &amp; Submit
              </button>
            </div>
            {captchaError && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#b91c1c]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{captchaError}</span>
              </p>
            )}
          </form>
        </div>
      </div>

      <PopupChainModal stepItem={popupQueue[0]} onAdvance={handleAdvancePopup} />
      <GaslightToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
