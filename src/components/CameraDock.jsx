import { Check, ChevronDown, ChevronUp, Play, RotateCcw, User } from 'lucide-react';
import { CAMPUS_LOCATIONS, getLocationById } from '../data/campusLocations';
import { useStore } from '../store/useStore';

export default function CameraDock() {
  const started = useStore((s) => s.started);
  const profile = useStore((s) => s.profile);
  const activeLocation = useStore((s) => s.activeLocation);
  const activeLevel = useStore((s) => s.activeLevel);
  const completedLevels = useStore((s) => s.completedLevels);
  const dockCollapsed = useStore((s) => s.dockCollapsed);
  const flyTo = useStore((s) => s.flyTo);
  const enterLevel = useStore((s) => s.enterLevel);
  const resetCamera = useStore((s) => s.resetCamera);
  const toggleDock = useStore((s) => s.toggleDock);
  const reopenIntro = useStore((s) => s.reopenIntro);

  if (!started || activeLevel) return null;

  const current = getLocationById(activeLocation);
  const attendanceDone = completedLevels.includes('attendance');
  const canteenDone = completedLevels.includes('canteen');
  const commuteDone = completedLevels.includes('commute');
  const showAttendancePrompt = activeLocation === 'library' || activeLocation === 'academic';
  const showCanteenPrompt = activeLocation === 'canteen';
  const showCommutePrompt = activeLocation === 'gate1' || activeLocation === 'gate2';

  return (
    <>
      {/* Minimal unboxed top-left campus orientation header + student badge */}
      <div className="pointer-events-none fixed top-4 left-6 z-10 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-display text-lg font-bold tracking-tight text-[#f7f2e8] whitespace-nowrap">
          BugVersity
        </span>
        <span className="text-xs text-[#8f99bf]" aria-hidden="true">·</span>
        <span className="text-xs font-medium text-[#e4e8f5] whitespace-nowrap">
          {current.label}
        </span>
        <span className="hidden text-xs text-[#9ca6c9] md:inline whitespace-nowrap">
          {profile.name || 'Student'} · {profile.year} {profile.branch}
        </span>
        <button
          type="button"
          data-rage-ignore="true"
          onClick={reopenIntro}
          title="Edit name, branch & year"
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/12 px-2 py-0.5 text-[10px] font-medium text-[#cfd5eb] transition-colors hover:bg-white/10 hover:text-[#f8f4ec] whitespace-nowrap"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.8)' }}
        >
          <User className="h-3 w-3" aria-hidden="true" />
          <span>Edit</span>
        </button>
      </div>

      {/* Collapsible bottom-center camera viewpoint dock */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-20 flex w-full max-w-[min(1120px,95vw)] -translate-x-1/2 flex-col items-center">
        {showAttendancePrompt && (
          <button
            type="button"
            data-rage-ignore="true"
            onClick={() => enterLevel('attendance')}
            className="pointer-events-auto mb-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#f5c062]/45 px-4 py-2 text-xs font-semibold text-[#fff3d6] shadow-lg transition-colors hover:bg-[#e89d43]/30 whitespace-nowrap"
            style={{ backgroundColor: 'rgba(28, 22, 16, 0.92)' }}
          >
            {attendanceDone ? (
              <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#f5c062]" aria-hidden="true" />
            )}
            <span>
              {attendanceDone ? 'Replay Level 1: The 75% Portal' : 'Play Level 1: The 75% Portal'}
            </span>
          </button>
        )}

        {showCanteenPrompt && (
          <button
            type="button"
            data-rage-ignore="true"
            onClick={() => enterLevel('canteen')}
            className="pointer-events-auto mb-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#f5c062]/45 px-4 py-2 text-xs font-semibold text-[#fff3d6] shadow-lg transition-colors hover:bg-[#e89d43]/30 whitespace-nowrap"
            style={{ backgroundColor: 'rgba(28, 22, 16, 0.92)' }}
          >
            {canteenDone ? (
              <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#f5c062]" aria-hidden="true" />
            )}
            <span>
              {canteenDone ? 'Replay Level 2: Canteen Seat Hunt' : 'Play Level 2: Canteen Seat Hunt'}
            </span>
          </button>
        )}

        {showCommutePrompt && (
          <button
            type="button"
            data-rage-ignore="true"
            onClick={() => enterLevel('commute')}
            className="pointer-events-auto mb-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#f5c062]/45 px-4 py-2 text-xs font-semibold text-[#fff3d6] shadow-lg transition-colors hover:bg-[#e89d43]/30 whitespace-nowrap"
            style={{ backgroundColor: 'rgba(28, 22, 16, 0.92)' }}
          >
            {commuteDone ? (
              <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#f5c062]" aria-hidden="true" />
            )}
            <span>
              {commuteDone ? 'Replay Level 3: The Alandi Commute' : 'Play Level 3: The Alandi Commute'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleDock}
          className="pointer-events-auto mb-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/12 px-3 py-1.5 text-xs font-medium text-[#cfd5eb] transition-colors hover:text-[#f8f4ec] whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.86)' }}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show Locations</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide Locations</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <nav
            aria-label="MIT AOE campus camera viewpoints"
            className="pointer-events-auto flex w-auto max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/12 p-1.5"
            style={{ backgroundColor: 'rgba(13, 18, 36, 0.88)' }}
          >
            {CAMPUS_LOCATIONS.map((loc) => {
              const isActive = activeLocation === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => flyTo(loc.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white/16 text-[#f8f4ec]'
                      : 'text-[#cfd5eb] hover:bg-white/8 hover:text-[#f8f4ec]'
                  }`}
                >
                  <span className={`mr-1 font-mono text-[10px] ${isActive ? 'text-[#f5c062]' : 'text-[#7f89ad]'}`}>
                    {loc.key}
                  </span>
                  {loc.label}
                </button>
              );
            })}

            <div className="ml-1 flex items-center gap-1 border-l border-white/10 pl-1.5">
              <button
                type="button"
                data-rage-ignore="true"
                onClick={() => enterLevel('attendance')}
                title="Play Level 1: The 75% Attendance Portal"
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  attendanceDone
                    ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#a7f3d0] hover:bg-[#34d399]/20'
                    : 'border-[#f5c062]/40 bg-[#e89d43]/16 text-[#ffd990] hover:bg-[#e89d43]/26'
                }`}
              >
                {attendanceDone ? (
                  <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                ) : (
                  <Play className="h-3 w-3 text-[#f5c062]" aria-hidden="true" />
                )}
                <span className="font-mono text-[10px]">L1</span>
                <span className="hidden sm:inline">75% Portal</span>
              </button>

              <button
                type="button"
                data-rage-ignore="true"
                onClick={() => enterLevel('canteen')}
                title="Play Level 2: Canteen Seat Hunt"
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  canteenDone
                    ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#a7f3d0] hover:bg-[#34d399]/20'
                    : 'border-[#f5c062]/40 bg-[#e89d43]/16 text-[#ffd990] hover:bg-[#e89d43]/26'
                }`}
              >
                {canteenDone ? (
                  <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                ) : (
                  <Play className="h-3 w-3 text-[#f5c062]" aria-hidden="true" />
                )}
                <span className="font-mono text-[10px]">L2</span>
                <span className="hidden sm:inline">Canteen</span>
              </button>

              <button
                type="button"
                data-rage-ignore="true"
                onClick={() => enterLevel('commute')}
                title="Play Level 3: The Alandi Commute"
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  commuteDone
                    ? 'border-[#34d399]/35 bg-[#34d399]/12 text-[#a7f3d0] hover:bg-[#34d399]/20'
                    : 'border-[#f5c062]/40 bg-[#e89d43]/16 text-[#ffd990] hover:bg-[#e89d43]/26'
                }`}
              >
                {commuteDone ? (
                  <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                ) : (
                  <Play className="h-3 w-3 text-[#f5c062]" aria-hidden="true" />
                )}
                <span className="font-mono text-[10px]">L3</span>
                <span className="hidden sm:inline">Commute</span>
              </button>

              <button
                type="button"
                onClick={resetCamera}
                title="Reset overview (R)"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-[#cfd5eb] transition-colors hover:bg-white/8 hover:text-[#f8f4ec] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </nav>
        )}
      </div>
    </>
  );
}
