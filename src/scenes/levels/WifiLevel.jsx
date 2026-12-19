import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import * as THREE from 'three';
import LevelHUD from '../../components/LevelHUD';
import { createWifiAudio } from '../../lib/audio';
import { useStore } from '../../store/useStore';

const SWEET_SPOT = { x: 3.35, z: -0.35 };
const ROOM_BOUNDS = { minX: -3.1, maxX: 3.55, minZ: -2.4, maxZ: 2.55 };
const WIFI_ENERGY_REWARD = 145;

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

function computeSignal(x, z) {
  const dist = Math.hypot(x - SWEET_SPOT.x, z - SWEET_SPOT.z);
  const raw = 1 - dist / 6.8;
  return Math.max(0.06, Math.min(1, raw * raw * 1.15));
}

function HostelRoomScene({ playerPosRef, targetPosRef, signalRef, isLockedRef, onFloorClick, isSoftwareGl }) {
  const avatarRef = useRef(null);
  const armRef = useRef(null);
  const phoneGlowRef = useRef(null);
  const fanRef = useRef(null);
  const routerLedRef = useRef(null);
  const sillGlowRef = useRef(null);
  const spotRingMatRef = useRef(null);
  const keyStateRef = useRef({});

  // Tile floor texture generated procedurally in-memory
  const floorTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const step = 64;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? '#3b3f54' : '#313548';
        ctx.fillRect(x, y, step, step);
        ctx.strokeStyle = 'rgba(15, 18, 30, 0.45)';
        ctx.strokeRect(x, y, step, step);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }, []);

  useEffect(() => () => floorTex.dispose(), [floorTex]);

  useEffect(() => {
    const onDown = (e) => {
      keyStateRef.current[e.key.toLowerCase()] = true;
    };
    const onUp = (e) => {
      keyStateRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Ceiling fan slow wobbling spin
    if (fanRef.current) {
      fanRef.current.rotation.y += dt * 3.1;
    }

    // Router red/amber frustration blink
    if (routerLedRef.current) {
      const blink = Math.sin(t * 7.5) > 0.25 ? 1.8 : 0.2;
      routerLedRef.current.emissiveIntensity = isLockedRef.current ? 1.6 : blink;
      routerLedRef.current.color.set(isLockedRef.current ? '#52e3a4' : '#ff5c4d');
      routerLedRef.current.emissive.set(isLockedRef.current ? '#2dd4bf' : '#ef4444');
    }

    // Keyboard movement overrides click-target gently
    const k = keyStateRef.current;
    let mx = 0;
    let mz = 0;
    if (k.w || k.arrowup) mz -= 1;
    if (k.s || k.arrowdown) mz += 1;
    if (k.a || k.arrowleft) mx -= 1;
    if (k.d || k.arrowright) mx += 1;

    const speed = 3.2;
    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      playerPosRef.current.x = THREE.MathUtils.clamp(
        playerPosRef.current.x + (mx / len) * speed * dt,
        ROOM_BOUNDS.minX,
        ROOM_BOUNDS.maxX,
      );
      playerPosRef.current.z = THREE.MathUtils.clamp(
        playerPosRef.current.z + (mz / len) * speed * dt,
        ROOM_BOUNDS.minZ,
        ROOM_BOUNDS.maxZ,
      );
      targetPosRef.current = null;
    } else if (targetPosRef.current) {
      const dx = targetPosRef.current.x - playerPosRef.current.x;
      const dz = targetPosRef.current.z - playerPosRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.08) {
        const step = Math.min(dist, speed * 1.15 * dt);
        playerPosRef.current.x += (dx / dist) * step;
        playerPosRef.current.z += (dz / dist) * step;
      } else {
        targetPosRef.current = null;
      }
    }

    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;
    const sig = computeSignal(px, pz);
    signalRef.current = sig;

    if (avatarRef.current) {
      avatarRef.current.position.set(px, 0, pz);
    }

    if (armRef.current) {
      // Slight eager reach upward as signal rises!
      const stretch = 0.04 * Math.sin(t * 4) + sig * 0.14;
      armRef.current.position.y = 1.92 + stretch;
    }

    if (phoneGlowRef.current) {
      const col = sig > 0.8 ? '#58e3a6' : sig > 0.45 ? '#f5b851' : '#ef6054';
      phoneGlowRef.current.color.set(col);
      phoneGlowRef.current.emissive.set(col);
      phoneGlowRef.current.emissiveIntensity = 0.8 + sig * 1.6;
    }

    if (sillGlowRef.current) {
      // Subtle warm hint shimmer only when close to discovering the window sill
      const reveal = Math.max(0, (sig - 0.3) / 0.7);
      sillGlowRef.current.emissiveIntensity = 0.14 + reveal * 1.45 + Math.sin(t * 3.5) * 0.08 * reveal;
    }

    if (spotRingMatRef.current) {
      const reveal = Math.max(0, (sig - 0.25) / 0.75);
      spotRingMatRef.current.opacity = 0.12 + reveal * 0.6 + Math.sin(t * 3.2) * 0.05;
    }
  });

  return (
    <>
      <color attach="background" args={['#14182e']} />
      <fog attach="fog" args={['#181c36', 14, 34]} />

      <hemisphereLight args={['#7b8ed6', '#2a2236', 0.82]} />
      <directionalLight position={[6, 7, 4]} intensity={1.35} color="#ffd0a8" castShadow={!isSoftwareGl} />
      {/* Cool twilight moonlight pouring through the open right-side window */}
      <pointLight position={[5.2, 2.2, -0.35]} color="#9bb8ff" intensity={18} distance={13} decay={2} />
      {/* Warm desk lamp glow */}
      <pointLight position={[-0.6, 1.55, -2.2]} color="#ffbe6e" intensity={10} distance={7} decay={2} />

      {/* Floor (clickable to walk anywhere in the room) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onFloorClick(e.point.x, e.point.z);
        }}
      >
        <planeGeometry args={[8.4, 6.8]} />
        <meshStandardMaterial map={floorTex} roughness={0.82} />
      </mesh>

      {/* Subtle floor signal shimmer guide directly beneath the open window sill */}
      <mesh position={[SWEET_SPOT.x, 0.015, SWEET_SPOT.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.72, 28]} />
        <meshBasicMaterial
          ref={spotRingMatRef}
          color="#5eead4"
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </mesh>

      {/* Back wall (north) */}
      <mesh position={[0, 2.1, -3.4]} receiveShadow>
        <boxGeometry args={[8.6, 4.2, 0.2]} />
        <meshStandardMaterial color="#4c516b" roughness={0.9} />
      </mesh>

      {/* Left wall (west) */}
      <mesh position={[-4.2, 2.1, 0]} receiveShadow>
        <boxGeometry args={[0.2, 4.2, 6.8]} />
        <meshStandardMaterial color="#444963" roughness={0.9} />
      </mesh>

      {/* Right wall (east) built around a recessed open window */}
      <group position={[4.2, 0, 0]}>
        {/* Lower wall under window */}
        <mesh position={[0, 0.65, 0]} receiveShadow>
          <boxGeometry args={[0.24, 1.3, 6.8]} />
          <meshStandardMaterial color="#464b66" roughness={0.88} />
        </mesh>
        {/* Header wall above window */}
        <mesh position={[0, 3.55, 0]}>
          <boxGeometry args={[0.24, 1.3, 6.8]} />
          <meshStandardMaterial color="#464b66" roughness={0.88} />
        </mesh>
        {/* Side piers framing window */}
        <mesh position={[0, 2.1, -2.5]}>
          <boxGeometry args={[0.24, 1.65, 1.8]} />
          <meshStandardMaterial color="#464b66" roughness={0.88} />
        </mesh>
        <mesh position={[0, 2.1, 2.2]}>
          <boxGeometry args={[0.24, 1.65, 2.4]} />
          <meshStandardMaterial color="#464b66" roughness={0.88} />
        </mesh>

        {/* Window sill ledge — THE HIDDEN SWEET SPOT */}
        <mesh position={[-0.22, 1.32, -0.35]} castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.14, 2.75]} />
          <meshStandardMaterial
            ref={sillGlowRef}
            color="#6f7899"
            emissive="#5eead4"
            emissiveIntensity={0.08}
            roughness={0.55}
            metalness={0.18}
          />
        </mesh>

        {/* Hostel window steel grille bars */}
        {[-1.1, -0.6, -0.1, 0.4, 0.85].map((gz) => (
          <mesh key={gz} position={[0.05, 2.1, gz]}>
            <boxGeometry args={[0.04, 1.55, 0.04]} />
            <meshStandardMaterial color="#1f2536" roughness={0.45} metalness={0.8} />
          </mesh>
        ))}

        {/* Twilight sky backdrop outside window */}
        <mesh position={[2.8, 2.1, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[12, 8]} />
          <meshBasicMaterial color="#3c2b59" />
        </mesh>
        {/* Warm dusk glow strip outside */}
        <mesh position={[2.6, 1.25, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[12, 2.2]} />
          <meshBasicMaterial color="#b86b52" />
        </mesh>
      </group>

      {/* Ceiling fan overhead */}
      <group position={[0, 3.85, -0.2]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.6, 8]} />
          <meshStandardMaterial color="#2a2f45" roughness={0.4} metalness={0.8} />
        </mesh>
        <group ref={fanRef}>
          <mesh>
            <cylinderGeometry args={[0.22, 0.22, 0.14, 12]} />
            <meshStandardMaterial color="#32384f" roughness={0.45} metalness={0.7} />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a) => (
            <group key={a} rotation={[0, a, 0]}>
              <mesh position={[0.92, 0, 0]}>
                <boxGeometry args={[1.65, 0.03, 0.22]} />
                <meshStandardMaterial color="#585f7a" roughness={0.5} metalness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Classic hostel steel cot bed against left wall */}
      <group position={[-2.9, 0, 0.55]}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.85, 0.18, 3.6]} />
          <meshStandardMaterial color="#283047" roughness={0.42} metalness={0.75} />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <boxGeometry args={[1.76, 0.24, 3.46]} />
          <meshStandardMaterial color="#39527a" roughness={0.88} />
        </mesh>
        {/* Crumpled hostel blanket */}
        <mesh position={[0.02, 0.78, 0.6]} castShadow>
          <boxGeometry args={[1.68, 0.16, 1.9]} />
          <meshStandardMaterial color="#6e4b4f" roughness={0.94} />
        </mesh>
        {/* Pillow */}
        <mesh position={[0, 0.8, -1.25]} castShadow>
          <boxGeometry args={[1.15, 0.22, 0.62]} />
          <meshStandardMaterial color="#cfd5e6" roughness={0.9} />
        </mesh>
        {/* Frame legs */}
        {[
          [-0.82, -1.65],
          [0.82, -1.65],
          [-0.82, 1.65],
          [0.82, 1.65],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.22, lz]}>
            <cylinderGeometry args={[0.05, 0.05, 0.44, 6]} />
            <meshStandardMaterial color="#1d2336" roughness={0.45} metalness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Study desk + stalled laptop + mug against back wall */}
      <group position={[-0.35, 0, -2.55]}>
        <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 0.12, 1.2]} />
          <meshStandardMaterial color="#594036" roughness={0.72} />
        </mesh>
        {[-1.12, 1.12].map((lx) => (
          <mesh key={lx} position={[lx, 0.44, 0]}>
            <boxGeometry args={[0.1, 0.88, 1.05]} />
            <meshStandardMaterial color="#23283c" roughness={0.48} metalness={0.72} />
          </mesh>
        ))}
        {/* Open laptop showing stalled glow */}
        <group position={[-0.25, 0.96, 0.05]}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.68, 0.04, 0.46]} />
            <meshStandardMaterial color="#2c334a" roughness={0.35} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0.24, -0.22]} rotation={[-0.22, 0, 0]}>
            <boxGeometry args={[0.68, 0.46, 0.03]} />
            <meshStandardMaterial
              color="#78a6ff"
              emissive="#4a7be0"
              emissiveIntensity={0.95}
              roughness={0.2}
            />
          </mesh>
        </group>
        {/* Stack of thick textbooks */}
        <mesh position={[0.72, 1.02, -0.15]}>
          <boxGeometry args={[0.48, 0.14, 0.62]} />
          <meshStandardMaterial color="#7a4c4b" roughness={0.86} />
        </mesh>
        <mesh position={[0.7, 1.15, -0.12]} rotation={[0, 0.18, 0]}>
          <boxGeometry args={[0.44, 0.11, 0.56]} />
          <meshStandardMaterial color="#3c6078" roughness={0.86} />
        </mesh>
      </group>

      {/* Router mounted awkwardly high on left corner of back wall */}
      <group position={[-3.35, 3.05, -3.22]}>
        <mesh>
          <boxGeometry args={[0.68, 0.18, 0.34]} />
          <meshStandardMaterial color="#1f2436" roughness={0.42} metalness={0.62} />
        </mesh>
        <mesh position={[-0.2, 0.24, 0]} rotation={[0, 0, 0.18]}>
          <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
          <meshStandardMaterial color="#141826" roughness={0.4} metalness={0.7} />
        </mesh>
        <mesh position={[0.2, 0.24, 0]} rotation={[0, 0, -0.18]}>
          <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
          <meshStandardMaterial color="#141826" roughness={0.4} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.18]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial ref={routerLedRef} color="#ff5c4d" emissive="#ef4444" emissiveIntensity={1.5} />
        </mesh>
      </group>

      {/* Moveable 3D student avatar hunting for WiFi with phone raised */}
      <group ref={avatarRef} position={[-1.4, 0, 1.25]}>
        {/* Torso */}
        <mesh position={[0, 0.92, 0]} castShadow>
          <capsuleGeometry args={[0.28, 0.62, 6, 12]} />
          <meshStandardMaterial color="#e89d43" roughness={0.72} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.56, 0]} castShadow>
          <sphereGeometry args={[0.24, 14, 12]} />
          <meshStandardMaterial color="#f0c8a4" roughness={0.78} />
        </mesh>
        {/* Raised arm + glowing smartphone */}
        <group ref={armRef} position={[0.3, 1.92, 0]}>
          <mesh position={[0, -0.25, 0]}>
            <cylinderGeometry args={[0.06, 0.065, 0.52, 6]} />
            <meshStandardMaterial color="#e89d43" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.16, 0.28, 0.04]} />
            <meshStandardMaterial ref={phoneGlowRef} color="#ef6054" emissive="#ef6054" emissiveIntensity={1.2} />
          </mesh>
        </group>
      </group>

      <OrbitControls
        enablePan={false}
        enableDamping={!isSoftwareGl}
        minDistance={5.5}
        maxDistance={12.0}
        maxPolarAngle={Math.PI / 2 - 0.14}
        minPolarAngle={0.35}
        minAzimuthAngle={-0.82}
        maxAzimuthAngle={0.35}
        target={[0.2, 1.15, -0.2]}
      />
    </>
  );
}

export default function WifiLevel({ onBoostRage }) {
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const playerPosRef = useRef({ x: -1.4, z: 1.25 });
  const targetPosRef = useRef(null);
  const signalRef = useRef(0.14);
  const isLockedRef = useRef(false);
  const audioRef = useRef(null);
  const doneRef = useRef(false);

  const [signal, setSignal] = useState(0.14);
  const [holdProgress, setHoldProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioActive, setAudioActive] = useState(false);
  const [stalledText, setStalledText] = useState('99% · Stalled');

  useEffect(() => {
    const synth = createWifiAudio();
    audioRef.current = synth;
    return () => {
      synth.dispose();
      audioRef.current = null;
    };
  }, []);

  const unlockAudio = useCallback(() => {
    if (audioRef.current?.unlock()) {
      setAudioActive(true);
    }
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (!next) unlockAudio();
    audioRef.current?.setMuted(next);
  };

  const handleFloorClick = useCallback(
    (x, z) => {
      unlockAudio();
      targetPosRef.current = {
        x: THREE.MathUtils.clamp(x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX),
        z: THREE.MathUtils.clamp(z, ROOM_BOUNDS.minZ, ROOM_BOUNDS.maxZ),
      };
    },
    [unlockAudio],
  );

  const nudgePlayer = (dx, dz) => {
    unlockAudio();
    targetPosRef.current = null;
    playerPosRef.current.x = THREE.MathUtils.clamp(
      playerPosRef.current.x + dx,
      ROOM_BOUNDS.minX,
      ROOM_BOUNDS.maxX,
    );
    playerPosRef.current.z = THREE.MathUtils.clamp(
      playerPosRef.current.z + dz,
      ROOM_BOUNDS.minZ,
      ROOM_BOUNDS.maxZ,
    );
  };

  // Sample signal & drive audio + stalled 99% ring + victory lock timer
  useEffect(() => {
    let lastTime = performance.now();
    let timer = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const s = signalRef.current;
      setSignal((prev) => (Math.abs(prev - s) > 0.008 ? s : prev));
      audioRef.current?.setSignal(s);

      if (!doneRef.current) {
        if (s >= 0.84) {
          isLockedRef.current = true;
          setStalledText('99.9% · Hold steady at the window sill!');
          setHoldProgress((prev) => {
            const next = Math.min(100, prev + dt * 62);
            if (next >= 100) {
              doneRef.current = true;
              setCompleted(true);
              completeLevel('wifi');
              onBoostRage(48, WIFI_ENERGY_REWARD);
              triggerFirework();
              audioRef.current?.playSuccessChime();
            }
            return next;
          });
        } else {
          isLockedRef.current = false;
          setHoldProgress((prev) => Math.max(0, prev - dt * 28));
          const jitter = (Math.sin(now * 0.008) * 0.2).toFixed(1);
          setStalledText(s > 0.55 ? `99% · Getting warmer...` : `${(99 + Number(jitter)).toFixed(1)}% · Reconnecting`);
        }
      }

      timer = window.setTimeout(tick, 90);
    };

    timer = window.setTimeout(tick, 90);
    return () => window.clearTimeout(timer);
  }, [completeLevel, onBoostRage, triggerFirework]);

  const bars = Math.max(0, Math.min(5, Math.round(signal * 5)));

  return (
    <div
      className="fixed inset-0 z-30 bg-[#14182e]"
      onPointerDown={unlockAudio}
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ fov: 46, near: 0.2, far: 60, position: [0.2, 5.2, 8.2] }}
      >
        <HostelRoomScene
          playerPosRef={playerPosRef}
          targetPosRef={targetPosRef}
          signalRef={signalRef}
          isLockedRef={isLockedRef}
          onFloorClick={handleFloorClick}
          isSoftwareGl={isSoftwareGl}
        />
      </Canvas>

      <LevelHUD
        title="Level 2: Hostel WiFi"
        subtitle="Find the hidden signal spot"
        progress={completed ? 100 : Math.max(holdProgress, Math.round(signal * 78))}
        progressLabel={isLockedRef.current ? 'Locking 100%' : 'Signal lock'}
        hint="WASD, Arrows, or click floor"
      />

      {/* Signal Bars + Stalled 99% Ring HUD card (bottom-left so center room stays open) */}
      <div
        data-rage-ignore="true"
        className="fixed bottom-5 left-5 z-40 w-[268px] rounded-xl border border-white/14 p-4 text-[#f3f0e8]"
        style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#e4e8f5]">
            <Wifi className="h-4 w-4 text-[#f5b656]" aria-hidden="true" />
            <span>Hostel_WiFi_5G</span>
          </div>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute WiFi audio' : 'Mute WiFi audio'}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/12 px-2 py-1 text-[10px] text-[#cfd5eb] hover:bg-white/10"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : audioActive ? 'Audio on' : 'Sound'}</span>
          </button>
        </div>

        {/* 5 reactive WiFi signal bars */}
        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="flex items-end gap-1.5" aria-label={`Signal strength ${bars} of 5 bars`}>
            {[1, 2, 3, 4, 5].map((b) => {
              const active = b <= bars;
              const color = bars >= 4 ? '#4ade80' : bars >= 3 ? '#f5b656' : '#ef5a4a';
              return (
                <div
                  key={b}
                  className="w-3 rounded-sm transition-all duration-150"
                  style={{
                    height: `${8 + b * 6}px`,
                    backgroundColor: active ? color : 'rgba(255,255,255,0.12)',
                  }}
                />
              );
            })}
          </div>
          <span className="font-mono text-sm font-medium text-[#e4e8f5] tabular-nums">
            {Math.round(signal * 100)}%
          </span>
        </div>

        {/* Stalled 99% download ring */}
        <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-3">
          <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0 -rotate-90" aria-hidden="true">
            <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3.2" />
            <circle
              cx="18"
              cy="18"
              r="15"
              fill="none"
              stroke={completed ? '#4ade80' : isLockedRef.current ? '#5eead4' : '#f59e0b'}
              strokeWidth="3.2"
              strokeDasharray={`${(completed ? 100 : 99) * 0.942} 100`}
              strokeLinecap="round"
            />
          </svg>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[#f8f4ec]">
              {completed ? '100% · Download complete!' : 'Lecture_FINAL_v2.mp4'}
            </div>
            <div className="truncate text-[11px] text-[#9ea8ca]">
              {completed ? 'Window sill magic worked.' : stalledText}
            </div>
          </div>
        </div>
      </div>

      {/* Compact directional pad for mouse/touch convenience (bottom-right) */}
      {!completed && (
        <div
          data-rage-ignore="true"
          className="fixed right-5 bottom-5 z-40 grid grid-cols-3 gap-1 rounded-xl border border-white/12 p-2"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.86)' }}
        >
          <div />
          <button type="button" aria-label="Move up" onClick={() => nudgePlayer(0, -0.75)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-[#e4e8f5] hover:bg-white/16">
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
          <div />
          <button type="button" aria-label="Move left" onClick={() => nudgePlayer(-0.75, 0)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-[#e4e8f5] hover:bg-white/16">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Move down" onClick={() => nudgePlayer(0, 0.75)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-[#e4e8f5] hover:bg-white/16">
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Move right" onClick={() => nudgePlayer(0.75, 0)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-[#e4e8f5] hover:bg-white/16">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Victory overlay once window sill signal holds steady */}
      {completed && (
        <div
          data-rage-ignore="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(11, 16, 33, 0.68)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#5eead4]/45 p-7 text-center text-[#f8f4ec]"
            style={{ backgroundColor: 'rgba(16, 21, 38, 0.95)' }}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#5eead4]/20 text-[#5eead4]">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Sweet spot found: 100%!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              Balanced right on the hostel window sill like a true engineering legend. The static cleared and powered the campus.
            </p>
            <div className="mt-4 font-mono text-xs text-[#ffd27d] tabular-nums">
              +{WIFI_ENERGY_REWARD} J energy · Firework launched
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
