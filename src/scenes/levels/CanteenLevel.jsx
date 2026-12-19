import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Clock, RotateCcw, Sparkles, UtensilsCrossed } from 'lucide-react';
import LevelHUD from '../../components/LevelHUD';
import { GaslightToastStack } from '../../components/PopupChain';
import { fakeWin, gaslightToast, rageQuitTrap } from '../../lib/bait';
import {
  createCanteenMenuTexture,
  createCanteenTileTexture,
  createWoodTableTexture,
} from '../../lib/textures';
import { useStore } from '../../store/useStore';

/* -------------------------------------------------------------------------- */
/* Constants & reusable module-scope math helpers (zero GC in useFrame)       */
/* -------------------------------------------------------------------------- */
const TABLE_COLS = 6;
const TABLE_ROWS = 3;
const SEATS_PER_TABLE = 4;
const TOTAL_TABLES = TABLE_COLS * TABLE_ROWS; // 18 tables
const TOTAL_SEATS = TOTAL_TABLES * SEATS_PER_TABLE; // 72 seats
const CROWD_COUNT = 30;
const ROUND_SECONDS = 60;
const VICTORY_ENERGY_REWARD = 180;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const RESERVED_EXCUSE_LINES = [
  'Reserved for my friend who is still stuck at Alandi chowk.',
  'Occupied by a water bottle with 98% attendance.',
  'This backpack has been sitting here since the 11 AM lecture.',
  'Sorry, saving this for a group of 9. Only 1 of us is here.',
  'Seat reserved. Owner is "just coming" (ETA: next semester).',
  'My friend left this wet handkerchief here. Legally it is a deed.',
  'Do not touch the notebook. It is holding 4 chairs hostage.',
  'Bro I literally blinked at this chair first.',
];

const BAG_PALETTE = [
  '#c84b31',
  '#2d6a8e',
  '#6a4c93',
  '#3f7d58',
  '#d48836',
  '#7c3f58',
  '#4f5d75',
  '#b56576',
];

const SHIRT_PALETTE = [
  '#3b82f6',
  '#f59e0b',
  '#10b981',
  '#ec4899',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
  '#e2e8f0',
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

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* -------------------------------------------------------------------------- */
/* Deterministic MIT AOE Canteen layout (18 tables × 4 seats = 72 seats)      */
/* -------------------------------------------------------------------------- */
function buildCanteenLayout() {
  const rand = seededRandom(2026);
  const tables = [];
  const seats = [];

  const spacingX = 3.8;
  const spacingZ = 4.2;
  const startX = -((TABLE_COLS - 1) * spacingX) / 2;
  const startZ = -3.4;

  let seatId = 0;
  for (let row = 0; row < TABLE_ROWS; row++) {
    for (let col = 0; col < TABLE_COLS; col++) {
      const tx = startX + col * spacingX;
      const tz = startZ + row * spacingZ;
      tables.push({
        id: row * TABLE_COLS + col,
        x: tx,
        z: tz,
        hasPlate: rand() > 0.35,
        hasCup: rand() > 0.45,
        cupAngle: rand() * Math.PI * 2,
      });

      const offsets = [
        [0, -0.95, 0],
        [0, 0.95, Math.PI],
        [-0.95, 0, Math.PI / 2],
        [0.95, 0, -Math.PI / 2],
      ];

      offsets.forEach(([ox, oz, rotY]) => {
        seats.push({
          id: seatId++,
          tableId: row * TABLE_COLS + col,
          x: tx + ox,
          z: tz + oz,
          rotY,
          bagColor: BAG_PALETTE[Math.floor(rand() * BAG_PALETTE.length)],
          bagTilt: (rand() - 0.5) * 0.45,
          bagScale: 0.88 + rand() * 0.24,
        });
      });
    }
  }

  return { tables, seats };
}

function buildCrowdData() {
  const rand = seededRandom(884);
  const list = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const aisleRow = i % 4;
    const zBase = aisleRow === 0 ? -7.2 : aisleRow === 1 ? -1.3 : aisleRow === 2 ? 2.9 : 7.0;
    list.push({
      id: i,
      zBase: zBase + (rand() - 0.5) * 0.5,
      xRange: 10.6 + rand() * 1.4,
      speed: 0.22 + rand() * 0.28,
      phase: rand() * Math.PI * 2,
      dir: i % 2 === 0 ? 1 : -1,
      heightScale: 0.9 + rand() * 0.2,
      shirtColor: SHIRT_PALETTE[Math.floor(rand() * SHIRT_PALETTE.length)],
      bagColor: BAG_PALETTE[Math.floor(rand() * BAG_PALETTE.length)],
    });
  }
  return list;
}

/* -------------------------------------------------------------------------- */
/* Error Boundary so WebGL faults never blank the screen                      */
/* -------------------------------------------------------------------------- */
class CanteenErrorBoundary extends React.Component {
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
            <p className="text-sm font-semibold">3D Canteen view unavailable on this browser.</p>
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
/* Composite Ceiling Fan                                                      */
/* -------------------------------------------------------------------------- */
function CeilingFan({ position, speed = 2.6 }) {
  const bladeRef = useRef(null);
  useFrame((_, delta) => {
    if (bladeRef.current) {
      bladeRef.current.rotation.y += Math.min(delta, 0.05) * speed;
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.1, 8]} />
        <meshStandardMaterial color="#3c445c" metalness={0.75} roughness={0.3} />
      </mesh>
      <group ref={bladeRef}>
        <mesh>
          <cylinderGeometry args={[0.18, 0.22, 0.14, 12]} />
          <meshStandardMaterial color="#252c40" metalness={0.65} roughness={0.35} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
            <mesh position={[0.72, -0.02, 0]}>
              <boxGeometry args={[1.25, 0.03, 0.18]} />
              <meshStandardMaterial color="#58617a" metalness={0.55} roughness={0.42} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Warm Pendant Lamp Shade                                                    */
/* -------------------------------------------------------------------------- */
function PendantLamp({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 1.5, 6]} />
        <meshStandardMaterial color="#282d3d" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <coneGeometry args={[0.42, 0.28, 12, 1, true]} />
        <meshStandardMaterial color="#d49d56" metalness={0.82} roughness={0.28} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial color="#ffe4a3" emissive="#ffb84d" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Seat Snatcher NPC (sprints in and sits right before you on the bait seat)  */
/* -------------------------------------------------------------------------- */
function SeatSnatcher({ active, targetSeat, startPos }) {
  const groupRef = useRef(null);
  const progressRef = useRef(0);

  useEffect(() => {
    progressRef.current = 0;
  }, [active, targetSeat?.id]);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp || !active || !targetSeat) return;

    const dt = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + dt * 2.4);
    const t = 1 - Math.pow(1 - progressRef.current, 3);

    const x = THREE.MathUtils.lerp(startPos[0], targetSeat.x, t);
    const z = THREE.MathUtils.lerp(startPos[2], targetSeat.z, t);
    const hop = progressRef.current < 1 ? Math.abs(Math.sin(state.clock.elapsedTime * 16)) * 0.16 : 0;
    const sitDrop = progressRef.current > 0.85 ? THREE.MathUtils.lerp(0, -0.22, (progressRef.current - 0.85) / 0.15) : 0;

    grp.position.set(x, hop + sitDrop, z);
    grp.rotation.y = Math.atan2(targetSeat.x - startPos[0], targetSeat.z - startPos[2]);
  });

  if (!active || !targetSeat) return null;

  return (
    <group ref={groupRef} position={startPos}>
      {/* Torso */}
      <mesh position={[0, 0.92, 0]} castShadow>
        <boxGeometry args={[0.42, 0.56, 0.24]} />
        <meshStandardMaterial color="#ef5a4a" roughness={0.62} />
      </mesh>
      {/* Legs */}
      <mesh position={[-0.11, 0.34, 0]}>
        <boxGeometry args={[0.14, 0.68, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.78} />
      </mesh>
      <mesh position={[0.11, 0.34, 0]}>
        <boxGeometry args={[0.14, 0.68, 0.16]} />
        <meshStandardMaterial color="#1f2937" roughness={0.78} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.19, 12, 12]} />
        <meshStandardMaterial color="#d8a582" roughness={0.68} />
      </mesh>
      {/* Smug Backpack */}
      <mesh position={[0, 0.94, -0.2]}>
        <boxGeometry args={[0.32, 0.38, 0.18]} />
        <meshStandardMaterial color="#f5b656" roughness={0.55} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Instanced Bustling Lunch Crowd                                             */
/* -------------------------------------------------------------------------- */
function InstancedCrowd({ crowd }) {
  const torsoRef = useRef(null);
  const headRef = useRef(null);
  const bagRef = useRef(null);

  useEffect(() => {
    const torso = torsoRef.current;
    const bag = bagRef.current;
    if (!torso || !bag) return;
    crowd.forEach((p, i) => {
      _color.set(p.shirtColor);
      torso.setColorAt(i, _color);
      _color.set(p.bagColor);
      bag.setColorAt(i, _color);
    });
    if (torso.instanceColor) torso.instanceColor.needsUpdate = true;
    if (bag.instanceColor) bag.instanceColor.needsUpdate = true;
  }, [crowd]);

  useFrame((state) => {
    const torso = torsoRef.current;
    const head = headRef.current;
    const bag = bagRef.current;
    if (!torso || !head || !bag) return;

    const t = state.clock.elapsedTime;
    for (let i = 0; i < crowd.length; i++) {
      const p = crowd[i];
      const angle = t * p.speed + p.phase;
      const x = Math.sin(angle) * p.xRange * p.dir;
      const dx = Math.cos(angle) * p.xRange * p.dir * p.speed;
      const z = p.zBase + Math.cos(angle * 2) * 0.34;
      const bob = Math.abs(Math.sin(t * 7.2 + p.phase)) * 0.06;
      const rotY = dx >= 0 ? Math.PI / 2 : -Math.PI / 2;

      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(1, p.heightScale, 1);
      _dummy.position.set(x, 0.92 * p.heightScale + bob, z);
      _dummy.updateMatrix();
      torso.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.setScalar(1);
      _dummy.position.set(x, 1.38 * p.heightScale + bob, z);
      _dummy.updateMatrix();
      head.setMatrixAt(i, _dummy.matrix);

      const bx = x - Math.sin(rotY) * 0.22;
      const bz = z - Math.cos(rotY) * 0.22;
      _dummy.position.set(bx, 0.96 * p.heightScale + bob, bz);
      _dummy.updateMatrix();
      bag.setMatrixAt(i, _dummy.matrix);
    }

    torso.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    bag.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={torsoRef} args={[undefined, undefined, crowd.length]} frustumCulled={false}>
        <capsuleGeometry args={[0.19, 0.44, 4, 8]} />
        <meshStandardMaterial roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, crowd.length]} frustumCulled={false}>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color="#d8a582" roughness={0.72} />
      </instancedMesh>
      <instancedMesh ref={bagRef} args={[undefined, undefined, crowd.length]} frustumCulled={false}>
        <boxGeometry args={[0.26, 0.34, 0.14]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Full 3D MIT AOE Canteen Interior                                           */
/* -------------------------------------------------------------------------- */
function CanteenWorld({
  layout,
  crowd,
  baitSeatId,
  realSeatId,
  snatcherActive,
  snatcherTakenSeatId,
  hoveredSeatId,
  setHoveredSeatId,
  shakeSeatId,
  onSeatClick,
  won,
  isSoftwareGl,
}) {
  const tileTex = useMemo(() => createCanteenTileTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);
  const woodTex = useMemo(() => createWoodTableTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);
  const menuTex = useMemo(() => createCanteenMenuTexture(isSoftwareGl ? 1 : 4), [isSoftwareGl]);

  const stoolTopRef = useRef(null);
  const stoolLegRef = useRef(null);
  const bagBodyRef = useRef(null);
  const bagStrapRef = useRef(null);

  useEffect(() => {
    return () => {
      tileTex.dispose();
      woodTex.dispose();
      menuTex.dispose();
    };
  }, [tileTex, woodTex, menuTex]);

  // Populate static instanced stools and reserved backpacks
  useEffect(() => {
    const topMesh = stoolTopRef.current;
    const legMesh = stoolLegRef.current;
    const bagBody = bagBodyRef.current;
    const bagStrap = bagStrapRef.current;
    if (!topMesh || !legMesh || !bagBody || !bagStrap) return;

    layout.seats.forEach((seat, idx) => {
      // Stool cushion (y = 0.46)
      _dummy.position.set(seat.x, 0.46, seat.z);
      _dummy.rotation.set(0, seat.rotY, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      topMesh.setMatrixAt(idx, _dummy.matrix);

      // Highlight color for open seats vs regular stools
      if (seat.id === realSeatId && realSeatId !== null) {
        _color.set('#34d399');
      } else if (seat.id === baitSeatId && !snatcherTakenSeatId) {
        _color.set('#f5c062');
      } else if (seat.id === hoveredSeatId) {
        _color.set('#7b8db8');
      } else {
        _color.set('#46506e');
      }
      topMesh.setColorAt(idx, _color);

      // Stool pedestal/leg grounded at y = 0
      _dummy.position.set(seat.x, 0.22, seat.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      legMesh.setMatrixAt(idx, _dummy.matrix);

      // Hide bag on the currently open bait seat or real free seat
      const isFree =
        (seat.id === realSeatId && realSeatId !== null) ||
        (seat.id === baitSeatId && seat.id !== snatcherTakenSeatId);

      if (isFree) {
        _dummy.position.set(seat.x, -10, seat.z);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        bagBody.setMatrixAt(idx, _dummy.matrix);
        bagStrap.setMatrixAt(idx, _dummy.matrix);
      } else {
        const wobble = shakeSeatId === seat.id ? 0.14 : 0;
        _dummy.position.set(seat.x, 0.67 + wobble * 0.4, seat.z);
        _dummy.rotation.set(wobble, seat.rotY + seat.bagTilt, 0);
        _dummy.scale.setScalar(seat.bagScale);
        _dummy.updateMatrix();
        bagBody.setMatrixAt(idx, _dummy.matrix);
        _color.set(seat.bagColor);
        bagBody.setColorAt(idx, _color);

        _dummy.position.set(seat.x, 0.87 + wobble * 0.4, seat.z);
        _dummy.updateMatrix();
        bagStrap.setMatrixAt(idx, _dummy.matrix);
      }
    });

    topMesh.instanceMatrix.needsUpdate = true;
    if (topMesh.instanceColor) topMesh.instanceColor.needsUpdate = true;
    legMesh.instanceMatrix.needsUpdate = true;
    bagBody.instanceMatrix.needsUpdate = true;
    if (bagBody.instanceColor) bagBody.instanceColor.needsUpdate = true;
    bagStrap.instanceMatrix.needsUpdate = true;

    topMesh.computeBoundingSphere();
    legMesh.computeBoundingSphere();
    bagBody.computeBoundingSphere();
    bagStrap.computeBoundingSphere();
  }, [layout.seats, baitSeatId, realSeatId, snatcherTakenSeatId, hoveredSeatId, shakeSeatId]);

  const activeBeaconSeat = useMemo(() => {
    if (realSeatId !== null) return layout.seats[realSeatId];
    if (!snatcherTakenSeatId && baitSeatId !== null) return layout.seats[baitSeatId];
    return null;
  }, [layout.seats, realSeatId, baitSeatId, snatcherTakenSeatId]);

  const snatcherTarget = useMemo(
    () => (baitSeatId !== null ? layout.seats[baitSeatId] : null),
    [layout.seats, baitSeatId],
  );

  const handleSeatPointerDown = (event) => {
    event.stopPropagation();
    const idx = event.instanceId;
    if (typeof idx === 'number' && layout.seats[idx]) {
      onSeatClick(layout.seats[idx]);
    }
  };

  const handleSeatPointerMove = (event) => {
    event.stopPropagation();
    const idx = event.instanceId;
    if (typeof idx === 'number' && idx !== hoveredSeatId) {
      setHoveredSeatId(idx);
      document.body.style.cursor = 'pointer';
    }
  };

  const handleSeatPointerOut = () => {
    setHoveredSeatId(null);
    document.body.style.cursor = 'default';
  };

  return (
    <>
      <color attach="background" args={['#121629']} />
      <fog attach="fog" args={['#121629', 26, 56]} />

      {/* Zero-dependency procedural reflections for stainless steel & brass */}
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={1.8} position={[0, 10, 0]} scale={[22, 16, 1]} rotation={[Math.PI / 2, 0, 0]} color="#ffd89c" />
        <Lightformer intensity={0.9} position={[-14, 4, 0]} scale={[14, 6, 1]} rotation={[0, Math.PI / 2, 0]} color="#6f89cf" />
        <Lightformer intensity={0.9} position={[14, 4, 0]} scale={[14, 6, 1]} rotation={[0, -Math.PI / 2, 0]} color="#6f89cf" />
        <Lightformer intensity={1.1} position={[0, 5, -12]} scale={[18, 5, 1]} color="#f5b656" />
      </Environment>

      {/* Warm/cool balanced studio canteen lighting */}
      <hemisphereLight args={['#8aa0d8', '#332820', 0.85]} />
      <directionalLight
        position={[10, 14, 9]}
        intensity={1.55}
        color="#ffdcb0"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-12, 8, -8]} intensity={0.55} color="#7f9cf5" />
      <pointLight position={[0, 4.6, -7.8]} intensity={14} distance={22} decay={2} color="#ffb966" />
      <pointLight position={[-6, 4.2, 2.2]} intensity={8} distance={16} decay={2} color="#ffd08a" />
      <pointLight position={[6, 4.2, 2.2]} intensity={8} distance={16} decay={2} color="#ffd08a" />

      {/* Floor (terrazzo tiled canteen slab) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 26]} />
        <meshStandardMaterial map={tileTex} roughness={0.62} metalness={0.08} />
      </mesh>

      {/* Back Serving Counter wall */}
      <group position={[0, 0, -10.8]}>
        <mesh position={[0, 3.2, 0]}>
          <boxGeometry args={[28, 6.4, 0.6]} />
          <meshStandardMaterial color="#1f263c" roughness={0.85} />
        </mesh>
        {/* Glowing MIT AOE Canteen Menu Board */}
        <mesh position={[0, 4.0, 0.34]}>
          <planeGeometry args={[10.5, 3.8]} />
          <meshStandardMaterial
            map={menuTex}
            emissive="#f5c062"
            emissiveMap={menuTex}
            emissiveIntensity={0.42}
            roughness={0.35}
          />
        </mesh>
        {/* Stainless steel serving counter */}
        <mesh position={[0, 0.56, 1.45]} castShadow receiveShadow>
          <boxGeometry args={[18, 1.12, 1.25]} />
          <meshStandardMaterial color="#2c3550" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.15, 1.45]}>
          <boxGeometry args={[18.2, 0.08, 1.38]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* Sneeze guard rail */}
        <mesh position={[0, 1.62, 1.95]}>
          <boxGeometry args={[17.4, 0.72, 0.05]} />
          <meshStandardMaterial color="#d8e6f5" transparent opacity={0.24} roughness={0.12} depthWrite={false} />
        </mesh>
        {/* Hot food trays on counter */}
        {[-5, -2.5, 0, 2.5, 5].map((tx) => (
          <mesh key={tx} position={[tx, 1.24, 1.4]}>
            <boxGeometry args={[1.6, 0.14, 0.82]} />
            <meshStandardMaterial color="#b9c6d6" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* Open-air colonnade pillars along left/right edges */}
      {[-12.8, 12.8].map((px) =>
        [-8, -2.5, 3, 8.5].map((pz) => (
          <group key={`${px}-${pz}`} position={[px, 0, pz]}>
            <mesh position={[0, 3.2, 0]}>
              <boxGeometry args={[0.7, 6.4, 0.7]} />
              <meshStandardMaterial color="#272f47" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <boxGeometry args={[0.92, 0.3, 0.92]} />
              <meshStandardMaterial color="#d49d56" metalness={0.55} roughness={0.42} />
            </mesh>
          </group>
        )),
      )}

      {/* Overhead structural ceiling beams, fans, and warm pendant lamps */}
      {[-6, 0, 6].map((fx) => (
        <React.Fragment key={fx}>
          <CeilingFan position={[fx, 5.2, -0.5]} speed={2.2 + Math.abs(fx) * 0.08} />
          <PendantLamp position={[fx, 4.45, -4.6]} />
          <PendantLamp position={[fx, 4.45, 3.4]} />
        </React.Fragment>
      ))}
      <mesh position={[0, 5.85, -1]}>
        <boxGeometry args={[28, 0.35, 22]} />
        <meshStandardMaterial color="#181f33" roughness={0.9} />
      </mesh>

      {/* 18 Composite Tables */}
      {layout.tables.map((t) => (
        <group key={t.id} position={[t.x, 0, t.z]}>
          {/* Table top */}
          <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.78, 0.78, 0.08, 18]} />
            <meshStandardMaterial map={woodTex} roughness={0.58} metalness={0.05} />
          </mesh>
          {/* Steel central pedestal */}
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 0.72, 10]} />
            <meshStandardMaterial color="#2c3448" metalness={0.72} roughness={0.34} />
          </mesh>
          {/* Grounded base plate */}
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.42, 0.45, 0.05, 14]} />
            <meshStandardMaterial color="#1f2536" metalness={0.78} roughness={0.3} />
          </mesh>
          {/* Steel canteen plate & chai cup details */}
          {t.hasPlate && (
            <mesh position={[0.24, 0.82, 0.12]}>
              <cylinderGeometry args={[0.18, 0.14, 0.03, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
            </mesh>
          )}
          {t.hasCup && (
            <mesh position={[Math.cos(t.cupAngle) * 0.32, 0.86, Math.sin(t.cupAngle) * 0.32]}>
              <cylinderGeometry args={[0.055, 0.045, 0.11, 10]} />
              <meshStandardMaterial color="#e6dfd3" roughness={0.4} />
            </mesh>
          )}
        </group>
      ))}

      {/* 72 Interactive Instanced Stools (clickable proxy targets) */}
      <instancedMesh
        ref={stoolTopRef}
        args={[undefined, undefined, TOTAL_SEATS]}
        onPointerDown={handleSeatPointerDown}
        onPointerMove={handleSeatPointerMove}
        onPointerOut={handleSeatPointerOut}
      >
        <cylinderGeometry args={[0.26, 0.25, 0.09, 12]} />
        <meshStandardMaterial roughness={0.5} metalness={0.12} />
      </instancedMesh>
      <instancedMesh ref={stoolLegRef} args={[undefined, undefined, TOTAL_SEATS]}>
        <cylinderGeometry args={[0.06, 0.14, 0.44, 8]} />
        <meshStandardMaterial color="#2a3145" metalness={0.75} roughness={0.32} />
      </instancedMesh>

      {/* Reserved Backpacks (instanced across ~71 seats) */}
      <instancedMesh ref={bagBodyRef} args={[undefined, undefined, TOTAL_SEATS]}>
        <boxGeometry args={[0.34, 0.36, 0.24]} />
        <meshStandardMaterial roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={bagStrapRef} args={[undefined, undefined, TOTAL_SEATS]}>
        <torusGeometry args={[0.075, 0.018, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#1f2937" roughness={0.7} />
      </instancedMesh>

      {/* Crisp floor target ring under the currently open seat (bait or real) */}
      {activeBeaconSeat && !won && (
        <group position={[activeBeaconSeat.x, 0.025, activeBeaconSeat.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.38, 0.56, 24]} />
            <meshStandardMaterial
              color={realSeatId !== null ? '#34d399' : '#f5c062'}
              emissive={realSeatId !== null ? '#10b981' : '#f59e0b'}
              emissiveIntensity={1.35}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Animated Seat Snatcher NPC */}
      <SeatSnatcher
        active={snatcherActive}
        targetSeat={snatcherTarget}
        startPos={snatcherTarget ? [snatcherTarget.x - 3.6, 0, snatcherTarget.z + 2.6] : [0, 0, 0]}
      />

      {/* Bustling instanced low-poly crowd */}
      <InstancedCrowd crowd={crowd} />

      <OrbitControls
        makeDefault
        enableDamping={!isSoftwareGl}
        dampingFactor={0.07}
        minDistance={6}
        maxDistance={26}
        maxPolarAngle={Math.PI / 2.18}
        minPolarAngle={0.28}
        target={[0, 0.5, -0.5]}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Level 2 Component: Canteen Seat Hunt                                       */
/* -------------------------------------------------------------------------- */
export default function CanteenLevel({ onBoostRage }) {
  const profile = useStore((s) => s.profile);
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const layout = useMemo(() => buildCanteenLayout(), []);
  const crowd = useMemo(() => buildCrowdData(), []);

  const [baitSeatId, setBaitSeatId] = useState(54); // Far-right back row bait
  const [realSeatId, setRealSeatId] = useState(null); // Revealed after snatcher steals bait
  const [snatcherActive, setSnatcherActive] = useState(false);
  const [snatcherTakenSeatId, setSnatcherTakenSeatId] = useState(null);
  const [hoveredSeatId, setHoveredSeatId] = useState(null);
  const [shakeSeatId, setShakeSeatId] = useState(null);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [bagsArgueCount, setBagsArgueCount] = useState(0);
  const [status, setStatus] = useState('playing'); // 'playing' | 'fake_win' | 'won' | 'timeout'
  const [toasts, setToasts] = useState([]);

  const fakeWinCleanupRef = useRef(null);
  const statusRef = useRef('playing');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Friendly rage-quit trap during active level
  useEffect(() => rageQuitTrap(status === 'playing' || status === 'fake_win'), [status]);
  useEffect(() => () => {
    fakeWinCleanupRef.current?.();
    document.body.style.cursor = 'default';
  }, []);

  // Lunch bell countdown timer
  useEffect(() => {
    if (status === 'won' || status === 'timeout') return undefined;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setStatus('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const pushToast = useCallback((customText) => {
    const item = gaslightToast(customText);
    setToasts((prev) => [...prev.slice(-2), item]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, 3400);
  }, []);

  const handleSeatClick = useCallback(
    (seat) => {
      if (statusRef.current !== 'playing') return;

      // Real final seat -> genuine victory!
      if (realSeatId !== null && seat.id === realSeatId) {
        setStatus('won');
        completeLevel('canteen');
        onBoostRage(45, VICTORY_ENERGY_REWARD);
        triggerFirework();
        return;
      }

      // Bait free seat -> Seat Snatcher sprints in & triggers fakeWin() revert!
      if (baitSeatId !== null && seat.id === baitSeatId && snatcherTakenSeatId !== seat.id) {
        setSnatcherActive(true);
        fakeWinCleanupRef.current?.();
        fakeWinCleanupRef.current = fakeWin({
          delayMs: 1500,
          onBoostRage,
          rageDelta: 26,
          energyDelta: 24,
          onWin: () => {
            setStatus('fake_win');
            pushToast('Seat claimed! Dropping your plate now...');
          },
          onRevert: () => {
            setSnatcherTakenSeatId(seat.id);
            setRealSeatId(14); // Open a genuinely claimable golden/green seat on the left side
            setStatus('playing');
            pushToast('Too slow! Someone sat there for a group of 9. Check near the counter!');
          },
        });
        return;
      }

      // Reserved seat with a backpack
      setBagsArgueCount((c) => c + 1);
      setShakeSeatId(seat.id);
      window.setTimeout(() => setShakeSeatId((curr) => (curr === seat.id ? null : curr)), 260);
      const excuse = RESERVED_EXCUSE_LINES[seat.id % RESERVED_EXCUSE_LINES.length];
      pushToast(excuse);
      onBoostRage(12, 10);
    },
    [realSeatId, baitSeatId, snatcherTakenSeatId, completeLevel, onBoostRage, triggerFirework, pushToast],
  );

  const handleRetry = () => {
    fakeWinCleanupRef.current?.();
    setBaitSeatId(54);
    setRealSeatId(null);
    setSnatcherActive(false);
    setSnatcherTakenSeatId(null);
    setBagsArgueCount(0);
    setTimeLeft(ROUND_SECONDS);
    setStatus('playing');
  };

  const bellProgress = ((ROUND_SECONDS - timeLeft) / ROUND_SECONDS) * 100;
  const formattedTime = `0:${String(timeLeft).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-30 bg-[#121629]">
      {/* Isolated 3D WebGL viewport */}
      <CanteenErrorBoundary>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [0, 11.5, 16.5], fov: 44, near: 0.2, far: 90 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          <CanteenWorld
            layout={layout}
            crowd={crowd}
            baitSeatId={baitSeatId}
            realSeatId={realSeatId}
            snatcherActive={snatcherActive}
            snatcherTakenSeatId={snatcherTakenSeatId}
            hoveredSeatId={hoveredSeatId}
            setHoveredSeatId={setHoveredSeatId}
            shakeSeatId={shakeSeatId}
            onSeatClick={handleSeatClick}
            won={status === 'won'}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>
      </CanteenErrorBoundary>

      {/* Top LevelHUD */}
      <LevelHUD
        title="Level 2: Canteen Seat Hunt"
        subtitle={realSeatId !== null ? '1 real seat open!' : '72 seats · 71 bags'}
        progress={bellProgress}
        progressLabel={`Lunch bell (${formattedTime})`}
        hint="Orbit & click the open seat"
      />

      {/* Minimal bottom hint bar (zero viewport occlusion) */}
      {status !== 'won' && status !== 'timeout' && (
        <div
          data-rage-ignore="true"
          className="pointer-events-none fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/12 px-4 py-2 text-xs text-[#e4e8f5]"
          style={{ backgroundColor: 'rgba(13, 18, 36, 0.88)' }}
        >
          <UtensilsCrossed className="h-3.5 w-3.5 text-[#f5c062]" aria-hidden="true" />
          <span className="whitespace-nowrap">
            {status === 'fake_win'
              ? 'Grabbing seat...'
              : realSeatId !== null
                ? 'That seat got snatched! Claim the green seat before the bell!'
                : 'Drag to orbit · Find the golden free seat before the bell!'}
          </span>
          <span className="hidden font-mono text-[11px] text-[#f5b656] tabular-nums sm:inline">
            Bags fought: {bagsArgueCount}
          </span>
        </div>
      )}

      {/* Fake-win green banner flash (reverted after 1.5s by Seat Snatcher) */}
      {status === 'fake_win' && (
        <div
          data-rage-ignore="true"
          className="pointer-events-none fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-[#34d399]/60 px-5 py-2.5 text-sm font-semibold text-[#d1fae5] shadow-xl"
          style={{ backgroundColor: 'rgba(10, 46, 32, 0.94)' }}
        >
          Seat secured! Sitting down...
        </div>
      )}

      {/* Victory Overlay */}
      {status === 'won' && (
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
              Seat secured, {profile.name || 'Student'}!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              You outmaneuvered 71 hostage backpacks and a sprinting seat snatcher with {timeLeft}s to spare.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 font-mono text-xs text-[#ffd27d] tabular-nums">
              <span>+{VICTORY_ENERGY_REWARD} J</span>
              <span aria-hidden="true">·</span>
              <span>{bagsArgueCount} bags argued</span>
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

      {/* Lunch Bell Timeout Overlay */}
      {status === 'timeout' && (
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
              The lunch bell rang.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
              Back to the 2:00 PM {profile.branch} lab hungry. Good news: your {bagsArgueCount} backpack arguments still powered the campus.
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
                <span>Retry Rush</span>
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
