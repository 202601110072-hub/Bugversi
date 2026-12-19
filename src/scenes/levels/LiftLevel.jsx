import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Footprints, Hand, Sparkles } from 'lucide-react';
import * as THREE from 'three';
import LevelHUD from '../../components/LevelHUD';
import { useStore } from '../../store/useStore';

const FAKE_FLOOR_SEQUENCE = ['12', '9', '11', '6', '4', '4.5', 'B1', '7', '3', '2', '8', '1.5', '1', 'G'];
const LIFT_FULL_REWARD = 150;
const STAIRS_REWARD = 85;
const MASHES_TO_ARRIVE = 10;

const detectSoftwareWebGL = () => {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
};

function drawLedDisplay(ctx, text, status) {
  ctx.fillStyle = '#0d0f17';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#31384f';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  const isFull = status === 'full';
  ctx.fillStyle = isFull ? '#ff6252' : '#f59e0b';
  ctx.font = '700 48px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isFull ? 'FULL' : `↓ ${text}`, 128, 50);
}

function LiftLobbyScene({
  floorLabel,
  liftState,
  onCallPress,
  onStairsClick,
  isSoftwareGl,
}) {
  const leftDoorRef = useRef(null);
  const rightDoorRef = useRef(null);
  const crowdGroupRef = useRef(null);
  const tubeLightRef = useRef(null);
  const buttonMatRef = useRef(null);
  const doorOpenAmountRef = useRef(0);

  // Dynamic LED floor panel CanvasTexture
  const { ledCanvas, ledTex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    drawLedDisplay(ctx, '12', 'waiting');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { ledCanvas: canvas, ledTex: tex };
  }, []);

  const stairsSignTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 76;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, 256, 76);
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 68);
    ctx.fillStyle = '#dcfce7';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAIRS →', 128, 39);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    const ctx = ledCanvas.getContext('2d');
    drawLedDisplay(ctx, floorLabel, liftState);
    ledTex.needsUpdate = true;
  }, [floorLabel, liftState, ledCanvas, ledTex]);

  useEffect(() => () => {
    ledTex.dispose();
    stairsSignTex.dispose();
  }, [ledTex, stairsSignTex]);

  // Packed 3D crowd silhouette inside the elevator cab (15 bodies crammed together)
  const crowdPositions = useMemo(() => {
    const arr = [];
    for (let row = 0; row < 3; row++) {
      for (let col = -2; col <= 2; col++) {
        arr.push({
          x: col * 0.44 + (row % 2) * 0.1,
          z: -1.65 - row * 0.42,
          scaleY: 0.88 + ((Math.abs(col) + row) % 3) * 0.08,
          phase: row * 1.4 + col * 0.9,
        });
      }
    }
    return arr;
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    const targetOpen = liftState === 'full' ? 1 : 0;
    doorOpenAmountRef.current = THREE.MathUtils.damp(doorOpenAmountRef.current, targetOpen, 5.2, dt);
    const slide = doorOpenAmountRef.current * 1.18;

    if (leftDoorRef.current) leftDoorRef.current.position.x = -0.62 - slide;
    if (rightDoorRef.current) rightDoorRef.current.position.x = 0.62 + slide;

    // Slight exasperated shoulder shuffle inside the overstuffed lift
    if (crowdGroupRef.current && liftState === 'full') {
      crowdGroupRef.current.position.y = Math.sin(t * 9.0) * 0.018;
    }

    // Flickering hostel corridor tube light
    if (tubeLightRef.current) {
      const flicker = Math.sin(t * 23) * Math.sin(t * 7.3) > 0.84 ? 0.45 : 1.5;
      tubeLightRef.current.emissiveIntensity = flicker;
    }

    if (buttonMatRef.current) {
      buttonMatRef.current.emissiveIntensity = liftState === 'arriving' ? 2.2 : 1.0 + Math.sin(t * 4) * 0.25;
    }
  });

  return (
    <>
      <color attach="background" args={['#131729']} />
      <fog attach="fog" args={['#161a2e', 12, 32]} />

      <hemisphereLight args={['#7686b8', '#252130', 0.78]} />
      <directionalLight position={[4, 7, 6]} intensity={1.15} color="#ffd9b3" castShadow={!isSoftwareGl} />
      {/* Warm cab light shining out when FULL lift opens */}
      <pointLight
        position={[0, 2.35, -1.8]}
        color={liftState === 'full' ? '#ff9d6e' : '#7ea2ff'}
        intensity={liftState === 'full' ? 24 : 5}
        distance={9}
        decay={2}
      />
      {/* Cool green stairwell exit sign glow */}
      <pointLight position={[3.35, 2.7, -0.25]} color="#4ade80" intensity={11} distance={8} decay={2} />

      {/* Lobby tile floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 9]} />
        <meshStandardMaterial color="#34384b" roughness={0.78} metalness={0.08} />
      </mesh>

      {/* Main lobby wall behind elevator and stairs */}
      <mesh position={[-3.4, 2.5, -1.0]} receiveShadow>
        <boxGeometry args={[4.4, 5.0, 0.4]} />
        <meshStandardMaterial color="#464b63" roughness={0.88} />
      </mesh>
      <mesh position={[3.6, 2.5, -1.0]} receiveShadow>
        <boxGeometry args={[4.6, 5.0, 0.4]} />
        <meshStandardMaterial color="#464b63" roughness={0.88} />
      </mesh>
      {/* Header wall above lift doors */}
      <mesh position={[0, 4.1, -1.0]} receiveShadow>
        <boxGeometry args={[2.8, 1.8, 0.4]} />
        <meshStandardMaterial color="#464b63" roughness={0.88} />
      </mesh>

      {/* Side wall framing lobby */}
      <mesh position={[-5.4, 2.5, 2.0]}>
        <boxGeometry args={[0.3, 5.0, 6.2]} />
        <meshStandardMaterial color="#3d4259" roughness={0.9} />
      </mesh>

      {/* Brushed steel lift arch frame */}
      <group position={[0, 0, -0.82]}>
        <mesh position={[-1.38, 1.62, 0]}>
          <boxGeometry args={[0.26, 3.24, 0.36]} />
          <meshStandardMaterial color="#252b3f" roughness={0.35} metalness={0.82} />
        </mesh>
        <mesh position={[1.38, 1.62, 0]}>
          <boxGeometry args={[0.26, 3.24, 0.36]} />
          <meshStandardMaterial color="#252b3f" roughness={0.35} metalness={0.82} />
        </mesh>
        <mesh position={[0, 3.24, 0]}>
          <boxGeometry args={[3.02, 0.24, 0.4]} />
          <meshStandardMaterial color="#252b3f" roughness={0.35} metalness={0.82} />
        </mesh>

        {/* Overhead LED fake floor indicator */}
        <mesh position={[0, 3.82, 0.06]}>
          <planeGeometry args={[1.95, 0.72]} />
          <meshBasicMaterial map={ledTex} />
        </mesh>
      </group>

      {/* Sliding brushed stainless-steel doors */}
      <mesh ref={leftDoorRef} position={[-0.62, 1.56, -0.92]}>
        <boxGeometry args={[1.22, 3.12, 0.08]} />
        <meshStandardMaterial color="#8790a8" roughness={0.28} metalness={0.86} />
      </mesh>
      <mesh ref={rightDoorRef} position={[0.62, 1.56, -0.92]}>
        <boxGeometry args={[1.22, 3.12, 0.08]} />
        <meshStandardMaterial color="#8790a8" roughness={0.28} metalness={0.86} />
      </mesh>

      {/* Dark lift cab interior & packed 3D crowd silhouette */}
      <group>
        <mesh position={[0, 1.65, -3.25]}>
          <boxGeometry args={[3.2, 3.4, 0.2]} />
          <meshStandardMaterial color="#20253a" roughness={0.72} />
        </mesh>
        <mesh position={[-1.55, 1.65, -2.1]}>
          <boxGeometry args={[0.2, 3.4, 2.4]} />
          <meshStandardMaterial color="#262c45" roughness={0.7} />
        </mesh>
        <mesh position={[1.55, 1.65, -2.1]}>
          <boxGeometry args={[0.2, 3.4, 2.4]} />
          <meshStandardMaterial color="#262c45" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.04, -2.1]}>
          <boxGeometry args={[3.0, 0.08, 2.4]} />
          <meshStandardMaterial color="#1a1f33" roughness={0.8} />
        </mesh>

        {/* Packed crowd silhouettes */}
        <group ref={crowdGroupRef}>
          {crowdPositions.map((p, idx) => (
            <group key={idx} position={[p.x, 0, p.z]} scale={[1, p.scaleY, 1]}>
              <mesh position={[0, 0.85, 0]}>
                <capsuleGeometry args={[0.19, 0.86, 4, 8]} />
                <meshStandardMaterial color="#0b0e18" roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.62, 0]}>
                <sphereGeometry args={[0.17, 10, 8]} />
                <meshStandardMaterial color="#090c14" roughness={0.9} />
              </mesh>
              {/* Subtle white rim highlight on front-row backpacks/heads so silhouettes read clearly */}
              {idx < 5 && (
                <mesh position={[0, 1.62, -0.06]}>
                  <torusGeometry args={[0.16, 0.015, 6, 12]} />
                  <meshBasicMaterial color="#ffb06b" />
                </mesh>
              )}
            </group>
          ))}
        </group>
      </group>

      {/* Interactive wall call button right beside lift doors */}
      <group
        position={[-1.88, 1.38, -0.78]}
        onClick={(e) => {
          e.stopPropagation();
          onCallPress();
        }}
      >
        <mesh>
          <boxGeometry args={[0.34, 0.56, 0.08]} />
          <meshStandardMaterial color="#1f2538" roughness={0.35} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.05, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.05, 16]} />
          <meshStandardMaterial
            ref={buttonMatRef}
            color="#ffcf78"
            emissive="#f59e0b"
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Alternative STAIRS Exit Door on the right side */}
      <group
        position={[3.45, 0, -0.78]}
        onClick={(e) => {
          e.stopPropagation();
          onStairsClick();
        }}
      >
        {/* Door frame */}
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[1.65, 2.75, 0.16]} />
          <meshStandardMaterial color="#233834" roughness={0.5} metalness={0.5} />
        </mesh>
        {/* Door panel */}
        <mesh position={[0, 1.32, 0.06]}>
          <boxGeometry args={[1.42, 2.55, 0.08]} />
          <meshStandardMaterial color="#2c4e47" roughness={0.62} metalness={0.25} />
        </mesh>
        {/* Glowing green STAIRS exit sign */}
        <mesh position={[0, 2.98, 0.1]}>
          <boxGeometry args={[1.18, 0.36, 0.08]} />
          <meshStandardMaterial
            color="#bbf7d0"
            emissive="#22c55e"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 2.98, 0.145]}>
          <planeGeometry args={[1.12, 0.32]} />
          <meshBasicMaterial map={stairsSignTex} />
        </mesh>
        {/* Push bar handle */}
        <mesh position={[0, 1.15, 0.13]}>
          <boxGeometry args={[1.05, 0.07, 0.05]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.85} />
        </mesh>
      </group>

      {/* Flickering overhead hostel fluorescent tube */}
      <mesh position={[0, 4.35, 1.1]}>
        <boxGeometry args={[2.8, 0.08, 0.18]} />
        <meshStandardMaterial
          ref={tubeLightRef}
          color="#edf2ff"
          emissive="#d5e2ff"
          emissiveIntensity={1.45}
          toneMapped={false}
        />
      </mesh>

      <OrbitControls
        enablePan={false}
        enableDamping={!isSoftwareGl}
        minDistance={5.2}
        maxDistance={10.5}
        maxPolarAngle={Math.PI / 2 - 0.1}
        minPolarAngle={0.45}
        minAzimuthAngle={-0.65}
        maxAzimuthAngle={0.75}
        target={[0.45, 1.65, -0.6]}
      />
    </>
  );
}

export default function LiftLevel({ onBoostRage }) {
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [mashCount, setMashCount] = useState(0);
  const [floorIdx, setFloorIdx] = useState(0);
  const [liftState, setLiftState] = useState('waiting'); // 'waiting' | 'arriving' | 'full'
  const [fullArrivals, setFullArrivals] = useState(0);
  const [statusMessage, setStatusMessage] = useState(
    'Press Call Lift to wait… or admit defeat and take the stairs.',
  );
  const [outcome, setOutcome] = useState(null); // null | 'stairs' | 'endured'
  const doorTimerRef = useRef(0);
  const arriveTimerRef = useRef(0);
  const fullArrivalsRef = useRef(0);
  const outcomeRef = useRef(null);

  // Erratic fake floor countdown that moves downward incorrectly
  useEffect(() => {
    if (outcome || liftState === 'full') return undefined;
    const interval = window.setInterval(
      () => {
        setFloorIdx((prev) => (prev + 1) % FAKE_FLOOR_SEQUENCE.length);
      },
      liftState === 'arriving' ? 280 : 1200,
    );
    return () => window.clearInterval(interval);
  }, [outcome, liftState]);

  useEffect(() => () => {
    window.clearTimeout(doorTimerRef.current);
    window.clearTimeout(arriveTimerRef.current);
  }, []);

  const triggerFullLiftArrival = useCallback(() => {
    if (outcomeRef.current) return;
    setLiftState('full');
    const nextArrivals = fullArrivalsRef.current + 1;
    fullArrivalsRef.current = nextArrivals;
    setFullArrivals(nextArrivals);
    onBoostRage(38, 45);
    setStatusMessage(
      nextArrivals === 1
        ? 'Ding! Lift arrived… completely packed with 16 students and 9 backpacks.'
        : 'Still full. Someone inside waved happily before hitting Close Door.',
    );

    window.clearTimeout(doorTimerRef.current);
    doorTimerRef.current = window.setTimeout(() => {
      if (outcomeRef.current) return;
      if (nextArrivals >= 2) {
        outcomeRef.current = 'endured';
        completeLevel('lift');
        onBoostRage(45, LIFT_FULL_REWARD);
        triggerFirework();
        setOutcome('endured');
      } else {
        setLiftState('waiting');
        setMashCount(0);
      }
    }, 2400);
  }, [onBoostRage, completeLevel, triggerFirework]);

  const handleCallPress = useCallback(() => {
    if (outcomeRef.current || liftState === 'full' || liftState === 'arriving') return;
    onBoostRage(12, 8);
    setFloorIdx((prev) => (prev + 1) % FAKE_FLOOR_SEQUENCE.length);
    setMashCount((prev) => {
      const next = prev + 1;
      if (next >= MASHES_TO_ARRIVE) {
        setLiftState('arriving');
        setStatusMessage('Lift approaching… hold your breath.');
        window.clearTimeout(arriveTimerRef.current);
        arriveTimerRef.current = window.setTimeout(() => triggerFullLiftArrival(), 650);
        return MASHES_TO_ARRIVE;
      }
      if (next === 4) setStatusMessage('Pressing harder does not rewrite elevator physics.');
      else if (next === 7) setStatusMessage('Indicator went from floor 4 to 7. Good sign.');
      return next;
    });
  }, [liftState, onBoostRage, triggerFullLiftArrival]);

  const handleTakeStairs = useCallback(() => {
    if (outcomeRef.current) return;
    outcomeRef.current = 'stairs';
    window.clearTimeout(doorTimerRef.current);
    window.clearTimeout(arriveTimerRef.current);
    completeLevel('lift');
    onBoostRage(18, STAIRS_REWARD);
    triggerFirework();
    setOutcome('stairs');
  }, [completeLevel, onBoostRage, triggerFirework]);

  // Allow Space key to mash the lift button rapidly
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        if (document.activeElement instanceof HTMLButtonElement) return;
        e.preventDefault();
        handleCallPress();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCallPress]);

  const progressPct = outcome
    ? 100
    : Math.min(100, Math.round((fullArrivals * 50) + (mashCount / MASHES_TO_ARRIVE) * 50));

  return (
    <div className="fixed inset-0 z-30 bg-[#131729]">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ fov: 44, near: 0.2, far: 50, position: [0.65, 2.25, 6.2] }}
      >
        <LiftLobbyScene
          floorLabel={FAKE_FLOOR_SEQUENCE[floorIdx]}
          liftState={liftState}
          onCallPress={handleCallPress}
          onStairsClick={handleTakeStairs}
          isSoftwareGl={isSoftwareGl}
        />
      </Canvas>

      <LevelHUD
        title="Level 3: The Lift"
        subtitle="Academic Block Shaft"
        progress={progressPct}
        progressLabel="Patience burned"
        hint="Mash Call Lift or take Stairs"
      />

      {/* Action dock anchored bottom-center keeping the lift & stairs completely open */}
      {!outcome && (
        <div
          data-rage-ignore="true"
          className="fixed bottom-5 left-1/2 z-40 flex w-full max-w-[min(640px,94vw)] -translate-x-1/2 flex-col items-center gap-2.5"
        >
          <div
            className="w-full rounded-xl border border-white/14 px-4 py-3 text-center text-xs text-[#e4e8f5]"
            style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 text-[11px] text-[#9ea8ca]">
              <span className="font-mono text-[#f5b656] tabular-nums">
                Floor readout: {liftState === 'full' ? 'FULL (16/8)' : FAKE_FLOOR_SEQUENCE[floorIdx]}
              </span>
              <span className="font-mono tabular-nums">
                Mashes: {mashCount}/{MASHES_TO_ARRIVE} · Full arrivals: {fullArrivals}/2
              </span>
            </div>
            <p className="mt-2 text-[#f3f0e8]">{statusMessage}</p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleCallPress}
                disabled={liftState === 'full'}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#e89d43] px-5 py-2.5 text-xs font-semibold text-[#111528] transition-transform active:scale-95 hover:bg-[#f2ad57] disabled:opacity-50"
              >
                <Hand className="h-4 w-4" aria-hidden="true" />
                <span>{liftState === 'full' ? 'Doors Closing…' : 'Mash Call Lift (Space)'}</span>
              </button>

              <button
                type="button"
                onClick={handleTakeStairs}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#4ade80]/45 bg-[#22c55e]/12 px-4 py-2.5 text-xs font-semibold text-[#86efac] transition-colors hover:bg-[#22c55e]/22"
              >
                <Footprints className="h-4 w-4" aria-hidden="true" />
                <span>Take the stairs (+{STAIRS_REWARD} J)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payoff modal */}
      {outcome && (
        <div
          data-rage-ignore="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(11, 16, 33, 0.7)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#f5c062]/45 p-7 text-center text-[#f8f4ec]"
            style={{ backgroundColor: 'rgba(16, 21, 38, 0.95)' }}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e89d43]/20 text-[#ffd27d]">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {outcome === 'stairs' ? 'Smart move. Legs hurt, dignity intact.' : 'Still full. Pure campus energy.'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              {outcome === 'stairs'
                ? 'You bypassed the eternally full lift and earned a quiet cardio reward for the campus grid.'
                : 'You endured two full-lift doors slamming in your face and converted that heartbreak straight into electricity.'}
            </p>
            <div className="mt-4 font-mono text-xs text-[#ffd27d] tabular-nums">
              +{outcome === 'stairs' ? STAIRS_REWARD : LIFT_FULL_REWARD} J energy · Firework launched
            </div>
            <button
              type="button"
              onClick={exitLevel}
              className="mt-6 w-full cursor-pointer rounded-lg bg-[#e89d43] px-5 py-3 text-sm font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57]"
            >
              Return to Campus
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
