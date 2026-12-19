import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Search, Sparkles, Star } from 'lucide-react';
import * as THREE from 'three';
import LevelHUD from '../../components/LevelHUD';
import { useStore } from '../../store/useStore';

const MESS_ENERGY_REWARD = 160;

const WRONG_DISH_QUOTES = [
  'Just a cardamom pod. Probably.',
  'That is definitely a cumin seed… maybe.',
  'Suspiciously rubbery paneer cube. Keep looking.',
  'Burnt roti flake — standard Tuesday garnish.',
  'Only 92% water. Not the hair.',
];

// Three possible randomized spots for the hidden hair (in thali-local coords, cleanly above opaque food surfaces)
const HAIR_SPOTS = [
  { id: 'dal', label: 'Dal bowl', pos: [-1.12, 0.61, -0.78] },
  { id: 'sabzi', label: 'Mystery gravy', pos: [1.08, 0.61, -0.82] },
  { id: 'rice', label: 'Rice mound', pos: [0.15, 0.69, 1.05] },
];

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

function createRotiTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c49a68';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle toasted blister spots
  const spots = [
    [70, 90, 24], [160, 75, 19], [125, 145, 28], [185, 170, 20],
    [80, 175, 16], [115, 70, 14], [150, 120, 12],
  ];
  spots.forEach(([x, y, r]) => {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(62, 34, 18, 0.85)');
    grad.addColorStop(1, 'rgba(196, 154, 104, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function SpinningThaliScene({
  hairSpot,
  slowMode,
  foundHair,
  onWrongDish,
  onFindHair,
  onHairHoverChange,
  isSoftwareGl,
}) {
  const thaliRef = useRef(null);
  const rotiTex = useMemo(() => createRotiTexture(), []);

  // Curved 3D strand representing the infamous mess hair
  const hairGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.01, -0.1),
      new THREE.Vector3(-0.14, 0.035, 0.13),
      new THREE.Vector3(0.08, 0.025, -0.07),
      new THREE.Vector3(0.24, 0.045, 0.17),
      new THREE.Vector3(0.38, 0.02, 0.02),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.025, 6, false);
  }, []);

  useEffect(() => {
    return () => {
      rotiTex.dispose();
      hairGeo.dispose();
    };
  }, [rotiTex, hairGeo]);

  useFrame((_, delta) => {
    if (!thaliRef.current || foundHair) return;
    const speed = slowMode ? 0.14 : 0.62;
    thaliRef.current.rotation.y += Math.min(delta, 0.05) * speed;
  });

  return (
    <>
      <color attach="background" args={['#171320']} />
      <fog attach="fog" args={['#191422', 12, 28]} />

      {/* Studio lightformers so the stainless-steel thali gleams authentically */}
      <Environment resolution={128} frames={1} environmentIntensity={0.75}>
        <Lightformer intensity={2.0} color="#fff1d6" position={[0, 8, 2]} scale={[12, 6, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer intensity={1.2} color="#9bb8ff" position={[-8, 4, -6]} scale={[8, 6, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={1.0} color="#ffb380" position={[8, 3, 6]} scale={[8, 5, 1]} target={[0, 0, 0]} />
      </Environment>

      <hemisphereLight args={['#ffdcb8', '#2a1d26', 0.88]} />
      <directionalLight position={[4, 9, 5]} intensity={1.5} color="#ffdfb8" castShadow={!isSoftwareGl} />
      <pointLight position={[-4, 5, -3]} color="#ffd099" intensity={10} distance={14} decay={2} />

      {/* Scuffed mess hall stainless/wood dining table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#3c2f30" roughness={0.82} metalness={0.06} />
      </mesh>

      {/* The Spinning Steel Thali */}
      <group ref={thaliRef} position={[0, 0.06, 0]}>
        {/* Outer brushed stainless plate */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow onClick={() => onWrongDish('plate')}>
          <cylinderGeometry args={[2.65, 2.38, 0.24, 40]} />
          <meshStandardMaterial color="#b9c2cf" roughness={0.22} metalness={0.92} />
        </mesh>
        {/* Inner slightly recessed rim */}
        <mesh position={[0, 0.27, 0]}>
          <torusGeometry args={[2.56, 0.085, 10, 44]} />
          <meshStandardMaterial color="#cfd7e3" roughness={0.18} metalness={0.95} />
        </mesh>
        {/* Inner flat eating base */}
        <mesh position={[0, 0.265, 0]} receiveShadow>
          <cylinderGeometry args={[2.46, 2.46, 0.02, 40]} />
          <meshStandardMaterial color="#9ea8b8" roughness={0.26} metalness={0.88} />
        </mesh>

        {/* Bowl 1: Watery Yellow Dal (top-left) */}
        <group position={[-1.12, 0.27, -0.78]} onClick={(e) => { e.stopPropagation(); onWrongDish('dal'); }}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.76, 0.62, 0.36, 24]} />
            <meshStandardMaterial color="#c4ccd9" roughness={0.2} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.04, 24]} />
            <meshStandardMaterial color="#d9a12e" roughness={0.16} metalness={0.12} />
          </mesh>
          {/* Floating oil droplet */}
          <mesh position={[0.18, 0.305, 0.12]}>
            <cylinderGeometry args={[0.09, 0.09, 0.01, 10]} />
            <meshStandardMaterial color="#b85a1c" roughness={0.15} />
          </mesh>
        </group>

        {/* Bowl 2: Mystery "Paneer" Gravy (top-right) */}
        <group position={[1.08, 0.27, -0.82]} onClick={(e) => { e.stopPropagation(); onWrongDish('sabzi'); }}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.76, 0.62, 0.36, 24]} />
            <meshStandardMaterial color="#c4ccd9" roughness={0.2} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.04, 24]} />
            <meshStandardMaterial color="#b84a2a" roughness={0.28} metalness={0.05} />
          </mesh>
          {/* Two lonely tiny cubes of paneer */}
          <mesh position={[-0.18, 0.32, 0.08]} rotation={[0.1, 0.4, 0]}>
            <boxGeometry args={[0.18, 0.12, 0.18]} />
            <meshStandardMaterial color="#f5f0e1" roughness={0.7} />
          </mesh>
          <mesh position={[0.22, 0.31, -0.14]} rotation={[0, -0.3, 0.1]}>
            <boxGeometry args={[0.15, 0.11, 0.16]} />
            <meshStandardMaterial color="#f5f0e1" roughness={0.7} />
          </mesh>
        </group>

        {/* Bowl 3: Raita / Pickle (left edge) */}
        <group position={[-1.48, 0.27, 0.72]} onClick={(e) => { e.stopPropagation(); onWrongDish('raita'); }}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.42, 0.28, 20]} />
            <meshStandardMaterial color="#c4ccd9" roughness={0.2} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.04, 20]} />
            <meshStandardMaterial color="#e8ece6" roughness={0.25} />
          </mesh>
        </group>

        {/* Steamed Rice Mound (front-center) */}
        <group position={[0.15, 0.27, 1.05]} onClick={(e) => { e.stopPropagation(); onWrongDish('rice'); }}>
          <mesh position={[0, 0.06, 0]} scale={[1.25, 0.42, 1.0]} castShadow>
            <sphereGeometry args={[0.78, 18, 12]} />
            <meshStandardMaterial color="#f3f2ed" roughness={0.75} />
          </mesh>
        </group>

        {/* Stack of 2 toasted chapatis (right side) */}
        <group position={[1.38, 0.27, 0.78]} onClick={(e) => { e.stopPropagation(); onWrongDish('roti'); }}>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.72, 0.74, 0.06, 20]} />
            <meshStandardMaterial map={rotiTex} roughness={0.86} />
          </mesh>
          <mesh position={[0.08, 0.11, -0.05]} rotation={[0.03, 0.9, -0.04]} castShadow>
            <cylinderGeometry args={[0.7, 0.72, 0.05, 20]} />
            <meshStandardMaterial map={rotiTex} roughness={0.86} />
          </mesh>
        </group>

        {/* THE INFAMOUS HIDDEN HAIR (with fair click hit-sphere) */}
        <group position={hairSpot.pos}>
          <mesh geometry={hairGeo} castShadow>
            <meshStandardMaterial
              color={foundHair ? '#ffd27d' : '#09090d'}
              emissive={foundHair ? '#f59e0b' : '#000000'}
              emissiveIntensity={foundHair ? 1.8 : 0}
              roughness={0.35}
            />
          </mesh>
          {/* Generous invisible hitbox so clicking the moving hair feels fun, not frustrating */}
          <mesh
            onPointerOver={(e) => {
              e.stopPropagation();
              onHairHoverChange(true);
            }}
            onPointerOut={() => onHairHoverChange(false)}
            onClick={(e) => {
              e.stopPropagation();
              onFindHair();
            }}
          >
            <sphereGeometry args={[0.48, 10, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>

      <OrbitControls
        enablePan={false}
        enableDamping={!isSoftwareGl}
        minDistance={5.2}
        maxDistance={10.5}
        maxPolarAngle={Math.PI / 2 - 0.25}
        minPolarAngle={0.28}
        target={[0, 0.35, 0]}
      />
    </>
  );
}

export default function MessLevel({ onBoostRage }) {
  const completeLevel = useStore((s) => s.completeLevel);
  const exitLevel = useStore((s) => s.exitLevel);
  const triggerFirework = useStore((s) => s.triggerFirework);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const hairSpot = useMemo(
    () => HAIR_SPOTS[Math.floor(Math.random() * HAIR_SPOTS.length)],
    [],
  );

  const [cursor, setCursor] = useState({ x: -200, y: -200, inside: false });
  const [hoveringHair, setHoveringHair] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [statusNote, setStatusNote] = useState(
    'Sweep the magnifier over the spinning thali and click the hair.',
  );
  const [foundHair, setFoundHair] = useState(false);
  const [clickedStar, setClickedStar] = useState(null);
  const [feedbackLocked, setFeedbackLocked] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);

  const handleWrongDish = useCallback(() => {
    if (foundHair) return;
    setWrongCount((prev) => {
      const msg = WRONG_DISH_QUOTES[prev % WRONG_DISH_QUOTES.length];
      setStatusNote(msg);
      return prev + 1;
    });
    onBoostRage(14, 12);
  }, [foundHair, onBoostRage]);

  const handleFindHair = useCallback(() => {
    if (foundHair) return;
    setFoundHair(true);
    setHoveringHair(false);
    setStatusNote(`Found in the ${hairSpot.label}! Please rate tonight's dinner.`);
    onBoostRage(35, 45);
  }, [foundHair, hairSpot.label, onBoostRage]);

  const handleRate = (stars) => {
    setClickedStar(stars);
    setFeedbackLocked(true);
    completeLevel('mess');
    onBoostRage(42, MESS_ENERGY_REWARD);
    triggerFirework();
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#171320]">
      <div
        className="absolute inset-0"
        style={{ cursor: foundHair ? 'default' : 'none' }}
        onPointerMove={(e) => setCursor({ x: e.clientX, y: e.clientY, inside: true })}
        onPointerLeave={() => setCursor((c) => ({ ...c, inside: false }))}
      >
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ fov: 42, near: 0.2, far: 45, position: [0.2, 5.4, 5.3] }}
        >
          <SpinningThaliScene
            hairSpot={hairSpot}
            slowMode={slowMode}
            foundHair={foundHair}
            onWrongDish={handleWrongDish}
            onFindHair={handleFindHair}
            onHairHoverChange={setHoveringHair}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>
      </div>

      {/* Magnifier-like lens cursor over the spinning thali */}
      {!foundHair && cursor.inside && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 flex items-center justify-center rounded-full border-2 transition-colors duration-100"
          style={{
            width: 84,
            height: 84,
            left: cursor.x - 42,
            top: cursor.y - 42,
            borderColor: hoveringHair ? '#ffd27d' : 'rgba(245, 198, 120, 0.72)',
            backgroundColor: hoveringHair
              ? 'rgba(255, 210, 125, 0.14)'
              : 'rgba(255, 248, 232, 0.06)',
            boxShadow: '0 0 0 1px rgba(17, 21, 40, 0.55)',
          }}
        >
          <div className="h-4 w-px bg-[#ffd27d]/60" />
          <div className="absolute h-px w-4 bg-[#ffd27d]/60" />
          <span
            className="absolute -bottom-5 rounded px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(13, 18, 36, 0.9)',
              color: hoveringHair ? '#ffd27d' : '#cfd5eb',
            }}
          >
            {hoveringHair ? 'Hair spotted!' : 'Inspect'}
          </span>
        </div>
      )}

      <LevelHUD
        title="Level 4: Mess Roulette"
        subtitle="Evening Thali Inspection"
        progress={feedbackLocked ? 100 : foundHair ? 65 : Math.min(55, wrongCount * 14)}
        progressLabel={foundHair ? 'Rate dinner' : 'Evidence found'}
        hint="Click the hidden hair"
      />

      {/* Compact bottom status bar */}
      {!foundHair && (
        <div
          data-rage-ignore="true"
          style={{
            cursor: 'default',
            backgroundColor: 'rgba(13, 18, 36, 0.9)',
          }}
          className="fixed bottom-5 left-1/2 z-40 flex w-full max-w-[min(560px,92vw)] -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-white/14 px-4 py-3 text-xs text-[#e4e8f5]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-[#f5b656]" aria-hidden="true" />
            <span className="truncate">{statusNote}</span>
          </div>
          <button
            type="button"
            onClick={() => setSlowMode((s) => !s)}
            className="cursor-pointer rounded-lg border border-white/14 px-3 py-1.5 text-[11px] font-medium text-[#f3f0e8] hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            {slowMode ? 'Normal spin' : 'Slow down'}
          </button>
        </div>
      )}

      {/* Rigged 1-to-5 star mess rating modal */}
      {foundHair && (
        <div
          data-rage-ignore="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(11, 16, 33, 0.72)', cursor: 'default' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#f5c062]/45 p-7 text-center text-[#f8f4ec]"
            style={{ backgroundColor: 'rgba(16, 21, 38, 0.95)' }}
          >
            {!feedbackLocked ? (
              <>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Hair located in {hairSpot.label}.
                </h2>
                <p className="mt-2 text-sm text-[#cfd5eb]">
                  Your complaint has been noted with mild concern. Rate today&apos;s meal honestly (1–5 stars):
                </p>
                <div className="mt-6 flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleRate(star)}
                      aria-label={`Rate ${star} stars`}
                      className="group cursor-pointer rounded-lg border border-white/12 p-2.5 transition-colors hover:border-[#f5c062] hover:bg-[#e89d43]/15"
                    >
                      <Star className="h-7 w-7 text-[#8f99bf] transition-colors group-hover:fill-[#f5c062] group-hover:text-[#f5c062]" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e89d43]/20 text-[#ffd27d]">
                  <Sparkles className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="mb-3 flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="h-6 w-6 fill-[#f5c062] text-[#f5c062]" aria-hidden="true" />
                  ))}
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Thank you for your 5-star feedback.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#cfd5eb]">
                  {clickedStar && clickedStar < 5
                    ? `Your ${clickedStar}-star vote was automatically improved to 5 stars for the annual brochure.`
                    : 'Truly generous. Even the mess committee seemed startled.'}
                </p>
                <div className="mt-4 font-mono text-xs text-[#ffd27d] tabular-nums">
                  +{MESS_ENERGY_REWARD} J energy · Firework launched
                </div>
                <button
                  type="button"
                  onClick={exitLevel}
                  className="mt-6 w-full cursor-pointer rounded-lg bg-[#e89d43] px-5 py-3 text-sm font-semibold text-[#111528] transition-colors hover:bg-[#f2ad57]"
                >
                  Return to Campus
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
