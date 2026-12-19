import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Bus, Clock, DoorClosed, DoorOpen, Footprints, RotateCcw, Sparkles } from 'lucide-react';
import LevelHUD from '../../components/LevelHUD';
import { GaslightToastStack } from '../../components/PopupChain';
import { fakeWin, gaslightToast, rageQuitTrap } from '../../lib/bait';
import {
  createBusSignTexture,
  createGate1SignTexture,
  createGate2SignTexture,
  createRoadTexture,
} from '../../lib/textures';
import { useStore } from '../../store/useStore';

/* -------------------------------------------------------------------------- */
/* Constants & reusable module-scope helpers                                  */
/* -------------------------------------------------------------------------- */
const ROUND_SECONDS = 55;
const RUN_TARGET_BUS_X = 14;
const GATES_X = 28;
const VICTORY_ENERGY_REWARD = 200;

const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const BUS_ESCAPE_LINES = [
  'Driver made eye contact in the mirror and shifted into 2nd gear.',
  'Almost! The bus leaves 0.4 seconds before every B.Tech student arrives.',
  'Auto rickshaw bhaiya just smiled and quoted ₹180 for 400 metres.',
];

function detectSoftwareWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

class CommuteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#121629] p-6 text-center text-[#f3f0e8]">
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#192038] p-6">
            <p className="text-sm font-semibold">3D Commute scene unavailable on this browser.</p>
            <p className="mt-2 text-xs text-[#b9c1de]">
              Try enabling hardware acceleration or return to the campus view.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* -------------------------------------------------------------------------- */
/* Composite Student Runner                                                   */
/* -------------------------------------------------------------------------- */
function StudentRunner({ runnerXRef, runnerZRef, runningRef, sprintSpeed }) {
  const groupRef = useRef(null);
  const leftLegRef = useRef(null);
  const rightLegRef = useRef(null);
  const leftArmRef = useRef(null);
  const rightArmRef = useRef(null);

  useFrame((state) => {
    const grp = groupRef.current;
    if (!grp) return;
    const t = state.clock.elapsedTime;
    const isMoving = runningRef.current || sprintSpeed > 0.2;
    const swing = isMoving ? Math.sin(t * 16) * 0.65 : 0;
    const bob = isMoving ? Math.abs(Math.sin(t * 16)) * 0.11 : Math.sin(t * 2.5) * 0.02;

    grp.position.set(runnerXRef.current, bob, runnerZRef.current);
    if (leftLegRef.current) leftLegRef.current.rotation.z = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.z = -swing;
    if (leftArmRef.current) leftArmRef.current.rotation.z = -swing * 0.85;
    if (rightArmRef.current) rightArmRef.current.rotation.z = swing * 0.85;
  });

  return (
    <group ref={groupRef} position={[-8, 0, 2.5]}>
      {/* Torso */}
      <mesh position={[0, 1.0, 0]} castShadow>
        <boxGeometry args={[0.38, 0.62, 0.44]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.62} />
      </mesh>
      {/* Heavy B.Tech Backpack */}
      <mesh position={[-0.28, 1.04, 0]}>
        <boxGeometry args={[0.24, 0.48, 0.36]} />
        <meshStandardMaterial color="#2563eb" roughness={0.58} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.54, 0]} castShadow>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color="#d8a582" roughness={0.68} />
      </mesh>
      {/* Legs */}
      <mesh ref={leftLegRef} position={[0, 0.36, 0.11]}>
        <boxGeometry args={[0.16, 0.72, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.78} />
      </mesh>
      <mesh ref={rightLegRef} position={[0, 0.36, -0.11]}>
        <boxGeometry args={[0.16, 0.72, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.78} />
      </mesh>
      {/* Arms */}
      <mesh ref={leftArmRef} position={[0, 1.0, 0.3]}>
        <boxGeometry args={[0.13, 0.52, 0.13]} />
        <meshStandardMaterial color="#d8a582" roughness={0.7} />
      </mesh>
      <mesh ref={rightArmRef} position={[0, 1.0, -0.3]}>
        <boxGeometry args={[0.13, 0.52, 0.13]} />
        <meshStandardMaterial color="#d8a582" roughness={0.7} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Composite PMPML-Style Commuter Bus                                         */
/* -------------------------------------------------------------------------- */
function CommuterBus({ busXRef, departing, isSoftwareGl }) {
  const groupRef = useRef(null);
  const wheelRefs = useRef([]);
  const signTex = useMemo(() => createBusSignTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);

  useEffect(() => () => signTex.dispose(), [signTex]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const dt = Math.min(delta, 0.05);
    grp.position.x = busXRef.current;
    const wheelSpeed = departing ? 11 : 0.4;
    wheelRefs.current.forEach((w) => {
      if (w) w.rotation.z -= dt * wheelSpeed;
    });
  });

  return (
    <group ref={groupRef} position={[16, 0, -0.6]}>
      {/* Main red lower hull */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <boxGeometry args={[7.4, 1.4, 2.5]} />
        <meshStandardMaterial color="#b9382e" roughness={0.44} metalness={0.18} />
      </mesh>
      {/* Cream upper cabin */}
      <mesh position={[0, 2.48, 0]} castShadow>
        <boxGeometry args={[7.32, 1.1, 2.44]} />
        <meshStandardMaterial color="#efe5d1" roughness={0.5} />
      </mesh>
      {/* Roof cap */}
      <mesh position={[0, 3.1, 0]}>
        <boxGeometry args={[7.0, 0.18, 2.28]} />
        <meshStandardMaterial color="#d49d56" roughness={0.45} metalness={0.2} />
      </mesh>
      {/* Side windows */}
      {[-2.4, -0.8, 0.8, 2.4].map((wx) => (
        <mesh key={wx} position={[wx, 2.48, 1.24]}>
          <boxGeometry args={[1.25, 0.72, 0.06]} />
          <meshStandardMaterial color="#1f2c47" metalness={0.75} roughness={0.18} />
        </mesh>
      ))}
      {/* Glowing route banner on side */}
      <mesh position={[0, 1.72, 1.27]}>
        <planeGeometry args={[4.4, 0.62]} />
        <meshStandardMaterial map={signTex} emissive="#ffb84d" emissiveMap={signTex} emissiveIntensity={0.45} />
      </mesh>
      {/* Headlights */}
      {[-0.82, 0.82].map((lz) => (
        <mesh key={lz} position={[3.72, 1.0, lz]}>
          <boxGeometry args={[0.08, 0.28, 0.34]} />
          <meshStandardMaterial color="#fff3c4" emissive="#ffd166" emissiveIntensity={2.2} />
        </mesh>
      ))}
      {/* Taillights */}
      {[-0.86, 0.86].map((lz) => (
        <mesh key={lz} position={[-3.72, 1.08, lz]}>
          <boxGeometry args={[0.08, 0.32, 0.28]} />
          <meshStandardMaterial color="#ff5c5c" emissive="#ef4444" emissiveIntensity={2.0} />
        </mesh>
      ))}
      {/* 4 spinning wheels */}
      {[
        [-2.2, 0.48, 1.18],
        [2.2, 0.48, 1.18],
        [-2.2, 0.48, -1.18],
        [2.2, 0.48, -1.18],
      ].map(([wx, wy, wz], idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            wheelRefs.current[idx] = el;
          }}
          position={[wx, wy, wz]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.48, 0.48, 0.32, 14]} />
          <meshStandardMaterial color="#181c26" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Instanced Roadside Trees along Alandi Road                                 */
/* -------------------------------------------------------------------------- */
function RoadsideTrees() {
  const trunkRef = useRef(null);
  const crownRef = useRef(null);
  const count = 20;

  useEffect(() => {
    const trunk = trunkRef.current;
    const crown = crownRef.current;
    if (!trunk || !crown) return;

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = -18 + Math.floor(i / 2) * 5.8;
      const z = side < 0 ? -6.2 : 6.2;
      const scale = 0.85 + ((i * 37) % 10) * 0.04;

      _dummy.position.set(x, 1.1 * scale, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      trunk.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 2.75 * scale, z);
      _dummy.rotation.set(0, i * 0.8, 0);
      _dummy.scale.set(scale, scale * 1.1, scale);
      _dummy.updateMatrix();
      crown.setMatrixAt(i, _dummy.matrix);
    }

    trunk.instanceMatrix.needsUpdate = true;
    crown.instanceMatrix.needsUpdate = true;
    trunk.computeBoundingSphere();
    crown.computeBoundingSphere();
  }, []);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.16, 0.24, 2.2, 7]} />
        <meshStandardMaterial color="#4a3728" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, count]}>
        <dodecahedronGeometry args={[1.25, 0]} />
        <meshStandardMaterial color="#234d42" roughness={0.82} />
      </instancedMesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Dual Gates Plaza (Gate 1 closed barrier vs Gate 2 open entry)              */
/* -------------------------------------------------------------------------- */
function DualGates({ phase, gate1Slammed, onPickGate1, onPickGate2, isSoftwareGl }) {
  const gate1Tex = useMemo(() => createGate1SignTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);
  const gate2Tex = useMemo(() => createGate2SignTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);
  const barRef = useRef(null);

  useEffect(() => () => {
    gate1Tex.dispose();
    gate2Tex.dispose();
  }, [gate1Tex, gate2Tex]);

  useFrame((_, delta) => {
    if (!barRef.current) return;
    const targetRotZ = gate1Slammed ? 0 : Math.PI / 2.2;
    barRef.current.rotation.z = THREE.MathUtils.damp(barRef.current.rotation.z, targetRotZ, 9, Math.min(delta, 0.05));
  });

  const interactive = phase === 'gate_choice' || phase === 'gate1_fake';

  return (
    <group position={[GATES_X, 0, 0]}>
      {/* GATE 1 (Nearest / Main Gate — slams shut!) */}
      <group
        position={[0, 0, 3.2]}
        onClick={(e) => {
          e.stopPropagation();
          if (interactive) onPickGate1();
        }}
        onPointerOver={() => { if (interactive) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'default'; }}
      >
        <mesh position={[0, 2.2, -1.9]} castShadow>
          <boxGeometry args={[0.75, 4.4, 0.75]} />
          <meshStandardMaterial color="#313954" roughness={0.78} />
        </mesh>
        <mesh position={[0, 2.2, 1.9]} castShadow>
          <boxGeometry args={[0.75, 4.4, 0.75]} />
          <meshStandardMaterial color="#313954" roughness={0.78} />
        </mesh>
        <mesh position={[0, 4.55, 0]}>
          <boxGeometry args={[0.92, 0.92, 4.8]} />
          <meshStandardMaterial color="#1f253c" roughness={0.62} />
        </mesh>
        <mesh position={[-0.48, 4.55, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, 0.96]} />
          <meshStandardMaterial map={gate1Tex} emissive="#d49d56" emissiveMap={gate1Tex} emissiveIntensity={0.35} />
        </mesh>
        {/* Drop Barricade */}
        <group ref={barRef} position={[-0.35, 1.15, -1.5]} rotation={[0, 0, 0]}>
          <mesh position={[0, 0, 1.5]}>
            <boxGeometry args={[0.14, 0.16, 3.2]} />
            <meshStandardMaterial
              color={gate1Slammed ? '#ef4444' : '#f59e0b'}
              emissive={gate1Slammed ? '#ef4444' : '#f59e0b'}
              emissiveIntensity={gate1Slammed ? 0.85 : 0.25}
            />
          </mesh>
        </group>
        {phase === 'gate_choice' && (
          <mesh position={[-1.4, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.8, 1.1, 24]} />
            <meshStandardMaterial color="#f5c062" emissive="#f59e0b" emissiveIntensity={1.2} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* GATE 2 (Alandi Side Entry — actually open!) */}
      <group
        position={[4.2, 0, -3.2]}
        onClick={(e) => {
          e.stopPropagation();
          if (interactive) onPickGate2();
        }}
        onPointerOver={() => { if (interactive) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'default'; }}
      >
        <mesh position={[0, 1.9, -1.7]} castShadow>
          <boxGeometry args={[0.65, 3.8, 0.65]} />
          <meshStandardMaterial color="#313954" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.9, 1.7]} castShadow>
          <boxGeometry args={[0.65, 3.8, 0.65]} />
          <meshStandardMaterial color="#313954" roughness={0.78} />
        </mesh>
        <mesh position={[0, 3.95, 0]}>
          <boxGeometry args={[0.82, 0.85, 4.3]} />
          <meshStandardMaterial color="#1f253c" roughness={0.62} />
        </mesh>
        <mesh position={[-0.44, 3.95, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[3.9, 0.88]} />
          <meshStandardMaterial map={gate2Tex} emissive="#34d399" emissiveMap={gate2Tex} emissiveIntensity={0.45} />
        </mesh>
        {phase === 'gate_choice' && (
          <mesh position={[-1.4, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.85, 1.15, 24]} />
            <meshStandardMaterial
              color={gate1Slammed ? '#34d399' : '#94a3b8'}
              emissive={gate1Slammed ? '#10b981' : '#64748b'}
              emissiveIntensity={gate1Slammed ? 1.8 : 0.4}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Follow Camera Rig + World Simulation                                       */
/* -------------------------------------------------------------------------- */
function CommuteWorld({
  phase,
  runnerXRef,
  runnerZRef,
  busXRef,
  runningRef,
  sprintSpeed,
  gate1Slammed,
  onPickGate1,
  onPickGate2,
  onAdvancePhysics,
  isSoftwareGl,
}) {
  const { camera } = useThree();
  const roadTex = useMemo(() => createRoadTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);

  useEffect(() => () => roadTex.dispose(), [roadTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    onAdvancePhysics(dt);

    if (phase === 'gate_choice' || phase === 'gate1_fake') {
      _camTarget.set(GATES_X - 9.5, 6.2, 10.5);
      _lookTarget.set(GATES_X + 1.5, 1.8, 0.0);
    } else {
      _camTarget.set(runnerXRef.current - 5.2, 5.2, 11.4);
      _lookTarget.set(runnerXRef.current + 5.8, 1.5, 0.2);
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 4.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 4.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 4.2, dt);
    camera.lookAt(_lookTarget);
  });

  return (
    <>
      <color attach="background" args={['#141932']} />
      <fog attach="fog" args={['#141932', 26, 68]} />

      <Environment resolution={128} frames={1}>
        <Lightformer intensity={1.4} position={[0, 10, 10]} scale={[20, 8, 1]} color="#ffd5a6" />
        <Lightformer intensity={0.8} position={[-10, 6, -8]} scale={[16, 6, 1]} color="#6f89cf" />
      </Environment>

      <hemisphereLight args={['#8aa0d8', '#3a2d24', 0.9]} />
      <directionalLight
        position={[18, 16, 14]}
        intensity={1.55}
        color="#ffdcb0"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={26}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />
      <directionalLight position={[-12, 8, -10]} intensity={0.5} color="#7f9cf5" />

      {/* Ground base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[12, -0.02, 0]} receiveShadow>
        <planeGeometry args={[120, 56]} />
        <meshStandardMaterial color="#1b2433" roughness={0.95} />
      </mesh>

      {/* Alandi Road asphalt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[12, 0, -0.8]} receiveShadow>
        <planeGeometry args={[96, 8.6]} />
        <meshStandardMaterial map={roadTex} roughness={0.82} />
      </mesh>

      {/* Sidewalk */}
      <mesh position={[12, 0.08, 4.4]} receiveShadow>
        <boxGeometry args={[96, 0.16, 2.2]} />
        <meshStandardMaterial color="#343c52" roughness={0.88} />
      </mesh>

      <RoadsideTrees />
      <StudentRunner
        runnerXRef={runnerXRef}
        runnerZRef={runnerZRef}
        runningRef={runningRef}
        sprintSpeed={sprintSpeed}
      />
      <CommuterBus busXRef={busXRef} departing={phase !== 'run_bus'} isSoftwareGl={isSoftwareGl} />
      <DualGates
        phase={phase}
        gate1Slammed={gate1Slammed}
        onPickGate1={onPickGate1}
        onPickGate2={onPickGate2}
        isSoftwareGl={isSoftwareGl}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Level 3 Component: The Alandi Commute                                      */
/* -------------------------------------------------------------------------- */
export default function CommuteLevel({ onBoostRage }) {
  const profile = useStore((s) => s.profile);
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const [phase, setPhase] = useState('run_bus'); // 'run_bus' | 'bus_left' | 'gate_choice' | 'gate1_fake' | 'won' | 'timeout'
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [distancePct, setDistancePct] = useState(0);
  const [gate1Slammed, setGate1Slammed] = useState(false);
  const [sprintSpeed, setSprintSpeed] = useState(0);
  const [toasts, setToasts] = useState([]);

  const runnerXRef = useRef(-8);
  const runnerZRef = useRef(2.5);
  const busXRef = useRef(15.5);
  const runningRef = useRef(false);
  const phaseRef = useRef('run_bus');
  const fakeWinCleanupRef = useRef(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => rageQuitTrap(phase !== 'won' && phase !== 'timeout'), [phase]);
  useEffect(() => () => {
    fakeWinCleanupRef.current?.();
    document.body.style.cursor = 'default';
  }, []);

  const pushToast = useCallback((text) => {
    const item = gaslightToast(text);
    setToasts((prev) => [...prev.slice(-2), item]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, 3500);
  }, []);

  // Countdown clock toward 9:00 AM lecture
  useEffect(() => {
    if (phase === 'won' || phase === 'timeout') return undefined;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Keyboard sprint controls (W, D, ArrowRight, Space)
  useEffect(() => {
    const down = (e) => {
      if (['ArrowRight', 'KeyD', 'KeyW', 'Space'].includes(e.code)) {
        if (e.code === 'Space') e.preventDefault();
        runningRef.current = true;
        setSprintSpeed(1);
      }
    };
    const up = (e) => {
      if (['ArrowRight', 'KeyD', 'KeyW', 'Space'].includes(e.code)) {
        runningRef.current = false;
        setSprintSpeed(0);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const triggerBusEscape = useCallback(() => {
    if (phaseRef.current !== 'run_bus') return;
    setPhase('bus_left');
    const line = BUS_ESCAPE_LINES[Math.floor(Math.random() * BUS_ESCAPE_LINES.length)];
    pushToast(line);
    onBoostRage(24, 22);
    window.setTimeout(() => {
      if (phaseRef.current === 'bus_left') {
        setPhase('gate_choice');
        pushToast('You reached campus on foot! Pick Gate 1 or Gate 2 before 9:00 AM!');
      }
    }, 1700);
  }, [onBoostRage, pushToast]);

  const handleAdvancePhysics = useCallback(
    (dt) => {
      const p = phaseRef.current;

      if (p === 'run_bus') {
        if (runningRef.current) {
          runnerXRef.current += dt * 9.5;
          const pct = Math.min(100, Math.max(0, ((runnerXRef.current + 8) / (RUN_TARGET_BUS_X + 8)) * 100));
          setDistancePct(Math.round(pct * 0.6));
          if (runnerXRef.current >= RUN_TARGET_BUS_X - 4.2) {
            triggerBusEscape();
          }
        }
      } else if (p === 'bus_left') {
        busXRef.current += dt * 16;
        runnerXRef.current = THREE.MathUtils.lerp(runnerXRef.current, GATES_X - 6.5, dt * 2.2);
        setDistancePct(70);
      } else if (p === 'gate_choice') {
        runnerXRef.current = THREE.MathUtils.lerp(runnerXRef.current, GATES_X - 5.2, dt * 3.0);
        runnerZRef.current = THREE.MathUtils.lerp(runnerZRef.current, 0.2, dt * 3.0);
      } else if (p === 'won') {
        runnerXRef.current += dt * 7.5;
        runnerZRef.current = THREE.MathUtils.lerp(runnerZRef.current, -3.2, dt * 4.0);
      }
    },
    [triggerBusEscape],
  );

  const handleSprintBurst = () => {
    if (phaseRef.current !== 'run_bus') return;
    runningRef.current = true;
    setSprintSpeed(1);
    runnerXRef.current += 2.6;
    onBoostRage(5, 4);
    const pct = Math.min(100, Math.max(0, ((runnerXRef.current + 8) / (RUN_TARGET_BUS_X + 8)) * 100));
    setDistancePct(Math.round(pct * 0.6));
    if (runnerXRef.current >= RUN_TARGET_BUS_X - 4.2) {
      triggerBusEscape();
    }
    window.setTimeout(() => {
      runningRef.current = false;
      setSprintSpeed(0);
    }, 220);
  };

  const handlePickGate1 = useCallback(() => {
    if (phaseRef.current !== 'gate_choice') return;
    if (gate1Slammed) {
      pushToast('Gate 1 is STILL closed. Try Gate 2!');
      onBoostRage(12, 10);
      return;
    }
    fakeWinCleanupRef.current?.();
    fakeWinCleanupRef.current = fakeWin({
      delayMs: 1450,
      onBoostRage,
      rageDelta: 26,
      energyDelta: 24,
      onWin: () => {
        setPhase('gate1_fake');
        pushToast('Gate 1 opening for you...');
      },
      onRevert: () => {
        setGate1Slammed(true);
        setPhase('gate_choice');
        pushToast('Gate 1 closed for VIP parking! Sprint to Gate 2!');
      },
    });
  }, [gate1Slammed, onBoostRage, pushToast]);

  const handlePickGate2 = useCallback(() => {
    if (phaseRef.current !== 'gate_choice') return;
    setDistancePct(100);
    setPhase('won');
    completeLevel('commute');
    onBoostRage(42, VICTORY_ENERGY_REWARD);
    triggerFirework();
  }, [completeLevel, onBoostRage, triggerFirework]);

  const handleRetry = () => {
    fakeWinCleanupRef.current?.();
    runnerXRef.current = -8;
    runnerZRef.current = 2.5;
    busXRef.current = 15.5;
    runningRef.current = false;
    setGate1Slammed(false);
    setDistancePct(0);
    setTimeLeft(ROUND_SECONDS);
    setPhase('run_bus');
  };

  const clockDisplay = `8:59:${String(Math.max(0, 60 - timeLeft)).padStart(2, '0')}`;
  const lectureRemaining = `${timeLeft}s`;

  return (
    <div className="fixed inset-0 z-30 bg-[#141932]">
      <CommuteErrorBoundary>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [-13.2, 5.2, 11.4], fov: 44, near: 0.2, far: 120 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          <CommuteWorld
            phase={phase}
            runnerXRef={runnerXRef}
            runnerZRef={runnerZRef}
            busXRef={busXRef}
            runningRef={runningRef}
            sprintSpeed={sprintSpeed}
            gate1Slammed={gate1Slammed}
            onPickGate1={handlePickGate1}
            onPickGate2={handlePickGate2}
            onAdvancePhysics={handleAdvancePhysics}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>
      </CommuteErrorBoundary>

      <LevelHUD
        title="Level 3: The Alandi Commute"
        subtitle={`Clock ${clockDisplay}`}
        progress={distancePct}
        progressLabel={`9:00 Lecture in ${lectureRemaining}`}
        hint={phase === 'run_bus' ? 'Hold Space / Click Sprint' : 'Choose Gate 1 or Gate 2'}
      />

      {/* Minimal Bottom Action Strip */}
      {phase !== 'won' && phase !== 'timeout' && (
        <div
          data-rage-ignore="true"
          className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-white/14 px-4 py-2.5"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.9)' }}
        >
          {phase === 'run_bus' && (
            <>
              <Bus className="h-4 w-4 text-[#f5c062]" aria-hidden="true" />
              <span className="hidden text-xs text-[#cfd5eb] sm:inline whitespace-nowrap">
                Hold <span className="font-mono text-[#ffd27d]">Space</span> or <span className="font-mono text-[#ffd27d]">D</span> to catch the bus
              </span>
              <button
                type="button"
                onClick={handleSprintBurst}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#e89d43] px-4 py-2 text-xs font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57] whitespace-nowrap"
              >
                <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sprint!</span>
              </button>
            </>
          )}

          {phase === 'bus_left' && (
            <span className="text-xs font-medium text-[#ffd27d] whitespace-nowrap">
              Bus escaped. Running to MIT AOE gates...
            </span>
          )}

          {phase === 'gate1_fake' && (
            <span className="text-xs font-semibold text-[#a7f3d0] whitespace-nowrap">
              Gate 1 opening... wait a second...
            </span>
          )}

          {phase === 'gate_choice' && (
            <>
              <button
                type="button"
                onClick={handlePickGate1}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  gate1Slammed
                    ? 'border-[#ef5a4a]/45 bg-[#ef5a4a]/15 text-[#ff9b8e]'
                    : 'border-[#f5c062]/45 bg-[#e89d43]/16 text-[#ffd990] hover:bg-[#e89d43]/28'
                }`}
              >
                <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{gate1Slammed ? 'Gate 1 (CLOSED)' : 'Gate 1 (Nearest)'}</span>
              </button>
              <button
                type="button"
                onClick={handlePickGate2}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#34d399]/50 bg-[#10b981]/20 px-3.5 py-2 text-xs font-semibold text-[#a7f3d0] transition-colors hover:bg-[#10b981]/32 whitespace-nowrap"
              >
                <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gate 2 (Side Entry)</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Victory Overlay */}
      {phase === 'won' && (
        <div
          data-rage-ignore="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(11, 16, 33, 0.74)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#f5c062]/45 p-7 text-center text-[#f8f4ec] shadow-2xl"
            style={{ backgroundColor: 'rgba(16, 21, 38, 0.95)' }}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#34d399]/18 text-[#34d399]">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Made it before 9:00, {profile.name || 'Student'}!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              Missed the bus, dodged a fake Gate 1 opening, and slid through Gate 2 with {timeLeft}s left. Your {profile.branch} attendance lives to fight another day.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 font-mono text-xs text-[#ffd27d] tabular-nums">
              <span>+{VICTORY_ENERGY_REWARD} J</span>
              <span aria-hidden="true">·</span>
              <span>Gate 2 cleared</span>
              <span aria-hidden="true">·</span>
              <span>Firework launched</span>
            </div>
            <button
              type="button"
              onClick={exitLevel}
              className="mt-6 w-full cursor-pointer rounded-lg bg-[#e89d43] px-5 py-3 text-sm font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57]"
            >
              Return to MIT AOE Campus
            </button>
          </div>
        </div>
      )}

      {/* 9:00 AM Timeout Overlay */}
      {phase === 'timeout' && (
        <div
          data-rage-ignore="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(11, 16, 33, 0.78)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#ef5a4a]/45 p-7 text-center text-[#f8f4ec] shadow-2xl"
            style={{ backgroundColor: 'rgba(16, 21, 38, 0.95)' }}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#ef5a4a]/20 text-[#ff9b8e]">
              <Clock className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              9:00:00 AM. Marked absent.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              The bus left, the clock won, and your attendance slipped back to 74.9%. Your sprint rage still lit the campus.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={exitLevel}
                className="flex-1 cursor-pointer rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-[#e4e8f5] transition-colors hover:bg-white/10"
              >
                Campus
              </button>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#e89d43] px-4 py-2.5 text-sm font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Dash</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <GaslightToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
