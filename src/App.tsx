import { useCallback, useEffect, useRef } from 'react';
import Campus from './scenes/Campus.jsx';
import Intro from './components/Intro.jsx';
import CameraDock from './components/CameraDock.jsx';
import RageMeter from './components/RageMeter.jsx';
import ProfBug from './components/ProfBug.jsx';
import DebugPanel from './components/DebugPanel.jsx';
import AttendanceLevel from './scenes/levels/AttendanceLevel.jsx';
import CanteenLevel from './scenes/levels/CanteenLevel.jsx';
import CommuteLevel from './scenes/levels/CommuteLevel.jsx';
import { createRageEngine } from './lib/rage.js';
import { CAMPUS_LOCATIONS } from './data/campusLocations.js';
import { useStore } from './store/useStore.js';

export default function App() {
  const started = useStore((s) => s.started);
  const activeLevel = useStore((s) => s.activeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const flyTo = useStore((s) => s.flyTo);
  const resetCamera = useStore((s) => s.resetCamera);
  const toggleDock = useStore((s) => s.toggleDock);
  const toggleDebug = useStore((s) => s.toggleDebug);
  const updateRageMetrics = useStore((s) => s.updateRageMetrics);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const rageEngineRef = useRef<ReturnType<typeof createRageEngine> | null>(null);

  // Start the real-time Rage Engine once the user enters campus
  useEffect(() => {
    if (!started) return undefined;

    const engine = createRageEngine({
      onUpdate: updateRageMetrics,
      onFirework: () => triggerFirework(),
    });
    rageEngineRef.current = engine;
    engine.start();

    return () => {
      engine.stop();
      rageEngineRef.current = null;
    };
  }, [started, updateRageMetrics, triggerFirework]);

  const handleEnableMic = useCallback(() => {
    rageEngineRef.current?.enableMic();
  }, []);

  const handleDisableMic = useCallback(() => {
    rageEngineRef.current?.disableMic();
  }, []);

  const handleBoostRage = useCallback((rageDelta: number, energyDelta: number) => {
    rageEngineRef.current?.boostRage(rageDelta, energyDelta);
  }, []);

  const handleResetRage = useCallback(() => {
    rageEngineRef.current?.reset();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (!started) return;

      const key = event.key.toLowerCase();
      if (event.key === '`' || (!activeLevel && key === 'd')) {
        toggleDebug();
        return;
      }
      if (activeLevel) {
        if (event.key === 'Escape') {
          exitLevel();
        }
        return;
      }
      if (key === 'h') {
        toggleDock();
        return;
      }
      if (key === 'r') {
        resetCamera();
        return;
      }
      const match = CAMPUS_LOCATIONS.find((loc) => loc.key === event.key);
      if (match) {
        flyTo(match.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started, activeLevel, exitLevel, flyTo, resetCamera, toggleDock, toggleDebug]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0b1021] no-select">
      <Campus />
      <Intro />
      <CameraDock />
      <RageMeter onEnableMic={handleEnableMic} onDisableMic={handleDisableMic} />
      <ProfBug />
      {activeLevel === 'attendance' && (
        <AttendanceLevel onBoostRage={handleBoostRage} />
      )}
      {activeLevel === 'canteen' && (
        <CanteenLevel onBoostRage={handleBoostRage} />
      )}
      {activeLevel === 'commute' && (
        <CommuteLevel onBoostRage={handleBoostRage} />
      )}
      <DebugPanel onBoostRage={handleBoostRage} onResetRage={handleResetRage} />
    </main>
  );
}
