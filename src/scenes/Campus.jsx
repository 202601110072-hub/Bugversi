import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import gsap from 'gsap';
import * as THREE from 'three';
import {
  createCanteenSignTexture,
  createClockTexture,
  createGate1SignTexture,
  createGate2SignTexture,
  createGroundTexture,
  createLawnPlaqueTexture,
  createLawnTexture,
  createPathTexture,
  createPlasterTexture,
} from '../lib/textures';
import { getLocationById, INTRO_CAMERA } from '../data/campusLocations';
import { useStore } from '../store/useStore';

/* -------------------------------------------------------------------------- */
/* Software WebGL detection (strictly for rendering cost optimization)        */
/* -------------------------------------------------------------------------- */
const detectSoftwareWebGL = () => {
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
};

const CHROMATIC_OFFSET = new THREE.Vector2(0.00065, 0.00042);

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* -------------------------------------------------------------------------- */
/* Twilight Sky Dome (custom gradient shader + warm low sunset band)          */
/* -------------------------------------------------------------------------- */
function TwilightSky() {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#090d24') },
        uMid: { value: new THREE.Color('#1f1e4c') },
        uHorizon: { value: new THREE.Color('#6f3d5c') },
        uGlow: { value: new THREE.Color('#d87b52') },
        uGround: { value: new THREE.Color('#13172b') },
        uSunDir: { value: new THREE.Vector3(-0.62, 0.1, -0.78).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGlow;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.34, max(h, 0.0)));
          sky = mix(sky, uZenith, smoothstep(0.28, 0.85, max(h, 0.0)));

          float sunDot = max(dot(normalize(vec3(dir.x, dir.y * 1.4, dir.z)), uSunDir), 0.0);
          float horizonBand = exp(-abs(h - 0.04) * 10.5);
          sky += uGlow * horizonBand * (0.3 + 0.56 * pow(sunDot, 3.0));

          float sunHalo = pow(max(dot(dir, uSunDir), 0.0), 40.0);
          sky += vec3(1.0, 0.78, 0.54) * sunHalo * 0.65;

          sky = mix(uGround, sky, smoothstep(-0.08, 0.02, h));
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
  }, []);

  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);

  return (
    <mesh material={skyMaterial} scale={180} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 24]} />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/* Reusable Emissive Window (ALL OFF in Stage 1; ready for Stage 2 power)     */
/* -------------------------------------------------------------------------- */
function CampusWindow({ position, rotation = [0, 0, 0], size = [1.05, 1.35], windowIndex, frameColor = '#20263b' }) {
  const isLit = useStore((s) => s.litWindows > windowIndex);
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[size[0] + 0.16, size[1] + 0.16, 0.1]} />
        <meshStandardMaterial color={frameColor} roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={size} />
        <meshStandardMaterial
          color={isLit ? '#ffcf7d' : '#182138'}
          emissive={isLit ? '#ffad42' : '#000000'}
          emissiveIntensity={isLit ? 2.1 : 0}
          roughness={isLit ? 0.3 : 0.14}
          metalness={isLit ? 0.1 : 0.85}
        />
      </mesh>
      <mesh position={[0, -size[1] / 2 - 0.08, 0.09]}>
        <boxGeometry args={[size[0] + 0.28, 0.08, 0.22]} />
        <meshStandardMaterial color="#3b415a" roughness={0.78} metalness={0.12} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Grounded Low-Poly Trees & Campus Props                                     */
/* -------------------------------------------------------------------------- */
function LowPolyTree({ position, scale = 1, variant = 'pine', tint = '#1e3836' }) {
  return (
    <group position={[position[0], 0, position[1]]} scale={scale}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.26, 1.8, 6]} />
        <meshStandardMaterial color="#3d2c28" roughness={0.92} />
      </mesh>
      {variant === 'pine' ? (
        <>
          <mesh position={[0, 2.2, 0]} castShadow>
            <coneGeometry args={[1.45, 2.4, 7]} />
            <meshStandardMaterial color={tint} roughness={0.86} flatShading />
          </mesh>
          <mesh position={[0, 3.45, 0]} castShadow>
            <coneGeometry args={[1.1, 2.05, 7]} />
            <meshStandardMaterial color={tint} roughness={0.82} flatShading />
          </mesh>
          <mesh position={[0, 4.5, 0]} castShadow>
            <coneGeometry args={[0.72, 1.55, 6]} />
            <meshStandardMaterial color={tint} roughness={0.8} flatShading />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 2.45, 0]} castShadow>
            <dodecahedronGeometry args={[1.25, 0]} />
            <meshStandardMaterial color={tint} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0.68, 2.95, 0.35]} scale={0.72} castShadow>
            <dodecahedronGeometry args={[1.05, 0]} />
            <meshStandardMaterial color={tint} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[-0.6, 2.8, -0.25]} scale={0.65} castShadow>
            <dodecahedronGeometry args={[1.0, 0]} />
            <meshStandardMaterial color={tint} roughness={0.86} flatShading />
          </mesh>
        </>
      )}
    </group>
  );
}

function LampPost({ position, rotationY = 0, castLight = false }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.32, 6]} />
        <meshStandardMaterial color="#383e54" roughness={0.82} metalness={0.18} />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.1, 4.0, 8]} />
        <meshStandardMaterial color="#1f2536" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[0.38, 4.18, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 0.85, 6]} />
        <meshStandardMaterial color="#1f2536" roughness={0.42} metalness={0.78} />
      </mesh>
      <mesh position={[0.72, 4.24, 0]}>
        <coneGeometry args={[0.26, 0.22, 6]} />
        <meshStandardMaterial color="#252c40" roughness={0.45} metalness={0.75} />
      </mesh>
      <mesh position={[0.72, 4.08, 0]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial
          color="#ffd79e"
          emissive="#ffac46"
          emissiveIntensity={1.65}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
      {castLight && (
        <pointLight position={[0.72, 3.85, 0]} color="#ffbe73" intensity={8.5} distance={15} decay={2} />
      )}
    </group>
  );
}

function CampusBench({ position, rotationY = 0 }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, rotationY, 0]}>
      <mesh position={[-0.78, 0.24, 0]} castShadow>
        <boxGeometry args={[0.14, 0.48, 0.48]} />
        <meshStandardMaterial color="#3c4257" roughness={0.82} />
      </mesh>
      <mesh position={[0.78, 0.24, 0]} castShadow>
        <boxGeometry args={[0.14, 0.48, 0.48]} />
        <meshStandardMaterial color="#3c4257" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.09, 0.56]} />
        <meshStandardMaterial color="#6e4b3a" roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.82, -0.22]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[1.95, 0.34, 0.07]} />
        <meshStandardMaterial color="#6e4b3a" roughness={0.74} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Gate 1 — Main Alandi Road Entrance                                         */
/* -------------------------------------------------------------------------- */
function Gate1({ plasterTex, signTex, onSelect }) {
  return (
    <group
      position={[0, 0, 22]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('gate1');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {[-4.8, 4.8].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.75, 0.7, 1.75]} />
            <meshStandardMaterial color="#2a2f45" roughness={0.85} />
          </mesh>
          <mesh position={[0, 3.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.35, 5.2, 1.35]} />
            <meshStandardMaterial map={plasterTex} color="#585269" roughness={0.78} />
          </mesh>
          <mesh position={[0, 4.95, 0]}>
            <boxGeometry args={[1.48, 0.35, 1.48]} />
            <meshStandardMaterial color="#8c5448" roughness={0.72} />
          </mesh>
          <mesh position={[0, 6.0, 0]} castShadow>
            <boxGeometry args={[1.65, 0.32, 1.65]} />
            <meshStandardMaterial color="#2a2f45" roughness={0.68} />
          </mesh>
          <mesh position={[0, 6.38, 0]}>
            <boxGeometry args={[0.42, 0.44, 0.42]} />
            <meshStandardMaterial
              color="#ffd696"
              emissive="#ffa940"
              emissiveIntensity={1.4}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      <mesh position={[0, 5.2, 0]} castShadow>
        <boxGeometry args={[10.4, 0.28, 0.45]} />
        <meshStandardMaterial color="#1f2538" roughness={0.38} metalness={0.82} />
      </mesh>
      <mesh position={[0, 6.05, 0]} castShadow>
        <boxGeometry args={[10.8, 0.22, 0.5]} />
        <meshStandardMaterial color="#1f2538" roughness={0.38} metalness={0.82} />
      </mesh>
      {[-3.6, -1.8, 0, 1.8, 3.6].map((x) => (
        <mesh key={x} position={[x, 5.62, 0]}>
          <boxGeometry args={[0.14, 0.78, 0.2]} />
          <meshStandardMaterial color="#2c334a" roughness={0.4} metalness={0.8} />
        </mesh>
      ))}

      <group position={[0, 5.68, 0.3]}>
        <mesh>
          <boxGeometry args={[7.8, 1.72, 0.16]} />
          <meshStandardMaterial color="#171b2d" roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.085]}>
          <planeGeometry args={[7.55, 1.54]} />
          <meshStandardMaterial
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffdda6"
            emissiveIntensity={0.48}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0, -0.085]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[7.55, 1.54]} />
          <meshStandardMaterial
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffdda6"
            emissiveIntensity={0.36}
            roughness={0.4}
          />
        </mesh>
      </group>

      {/* Guard cabin */}
      <group position={[7.4, 0, -0.9]}>
        <mesh position={[0, 0.15, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.3, 2.8]} />
          <meshStandardMaterial color="#2c3147" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 2.3, 2.3]} />
          <meshStandardMaterial map={plasterTex} color="#4d4b63" roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.75, 0.25]} castShadow>
          <boxGeometry args={[2.85, 0.2, 3.0]} />
          <meshStandardMaterial color="#704847" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.65, 1.16]}>
          <planeGeometry args={[1.4, 0.85]} />
          <meshStandardMaterial color="#182138" roughness={0.14} metalness={0.85} />
        </mesh>
      </group>

      {/* Flanking perimeter stone walls & iron rails */}
      {[-13.0, 13.0].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[14.8, 1.3, 0.52]} />
            <meshStandardMaterial map={plasterTex} color="#3a3d52" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.36, 0]}>
            <boxGeometry args={[15.0, 0.14, 0.68]} />
            <meshStandardMaterial color="#282d42" roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.05, 0]}>
            <boxGeometry args={[14.8, 0.08, 0.08]} />
            <meshStandardMaterial color="#1a2030" roughness={0.4} metalness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Gate 2 — West Side / Alandi Back Entry                                     */
/* -------------------------------------------------------------------------- */
function Gate2({ plasterTex, signTex, onSelect }) {
  return (
    <group
      position={[-21, 0, 2]}
      rotation={[0, -Math.PI / 2, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('gate2');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.3, 0.5, 1.3]} />
            <meshStandardMaterial color="#2a2f45" roughness={0.86} />
          </mesh>
          <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 3.9, 0.96]} />
            <meshStandardMaterial map={plasterTex} color="#534f67" roughness={0.78} />
          </mesh>
          <mesh position={[0, 3.85, 0]}>
            <boxGeometry args={[1.1, 0.28, 1.1]} />
            <meshStandardMaterial color="#8c5448" roughness={0.72} />
          </mesh>
          <mesh position={[0, 4.55, 0]}>
            <boxGeometry args={[0.32, 0.34, 0.32]} />
            <meshStandardMaterial
              color="#ffd696"
              emissive="#ffa940"
              emissiveIntensity={1.25}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Overhead bar + Gate 2 sign */}
      <mesh position={[0, 4.15, 0]} castShadow>
        <boxGeometry args={[7.4, 0.22, 0.36]} />
        <meshStandardMaterial color="#1f2538" roughness={0.4} metalness={0.82} />
      </mesh>
      <group position={[0, 4.65, 0.14]}>
        <mesh>
          <boxGeometry args={[4.4, 1.18, 0.12]} />
          <meshStandardMaterial color="#171b2d" roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.068]}>
          <planeGeometry args={[4.2, 1.04]} />
          <meshStandardMaterial
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffdda6"
            emissiveIntensity={0.42}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0, -0.068]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.2, 1.04]} />
          <meshStandardMaterial
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffdda6"
            emissiveIntensity={0.32}
            roughness={0.4}
          />
        </mesh>
      </group>

      {/* Half-open iron swing gates */}
      <mesh position={[-2.1, 1.25, 0.5]} rotation={[0, 0.35, 0]}>
        <boxGeometry args={[2.3, 1.9, 0.08]} />
        <meshStandardMaterial color="#232a3e" roughness={0.48} metalness={0.78} />
      </mesh>
      <mesh position={[2.1, 1.25, 0.5]} rotation={[0, -0.35, 0]}>
        <boxGeometry args={[2.3, 1.9, 0.08]} />
        <meshStandardMaterial color="#232a3e" roughness={0.48} metalness={0.78} />
      </mesh>

      {/* Side security post */}
      <group position={[-5.4, 0, -0.8]}>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 2.3, 1.9]} />
          <meshStandardMaterial map={plasterTex} color="#4d4b63" roughness={0.82} />
        </mesh>
        <mesh position={[0, 2.4, 0.15]} castShadow>
          <boxGeometry args={[2.3, 0.18, 2.3]} />
          <meshStandardMaterial color="#704847" roughness={0.62} />
        </mesh>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Takshashila Lawn (central green heart of MIT AOE)                          */
/* -------------------------------------------------------------------------- */
function TakshashilaLawn({ lawnTex, pathTex, plaqueTex, onSelect }) {
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect('takshashila');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {/* Main north-south avenue from Gate 1 to Library */}
      <mesh position={[0, 0.035, 1.5]} receiveShadow>
        <boxGeometry args={[4.4, 0.07, 43.0]} />
        <meshStandardMaterial map={pathTex} roughness={0.88} />
      </mesh>
      {/* East-west path linking Gate 2 across Takshashila to Canteen */}
      <mesh position={[-1.5, 0.035, 2.0]} receiveShadow>
        <boxGeometry args={[40.0, 0.07, 3.8]} />
        <meshStandardMaterial map={pathTex} roughness={0.88} />
      </mesh>

      {/* Lush mowed twilight turf pad (Takshashila Lawn) */}
      <mesh position={[0, 0.08, 2.0]} receiveShadow>
        <boxGeometry args={[18.8, 0.14, 15.6]} />
        <meshStandardMaterial map={lawnTex} roughness={0.94} />
      </mesh>
      {/* Stone curb border around Takshashila */}
      <mesh position={[0, 0.06, 2.0]} receiveShadow>
        <boxGeometry args={[19.4, 0.12, 16.2]} />
        <meshStandardMaterial color="#394058" roughness={0.85} />
      </mesh>

      {/* Low-poly curved amphitheater seating steps on the north edge */}
      {[0, 1, 2].map((step) => (
        <mesh
          key={step}
          position={[0, 0.22 + step * 0.22, -4.6 + step * -0.58]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[10.5 + step * 1.4, 0.22, 0.62]} />
          <meshStandardMaterial color={step % 2 === 0 ? '#424963' : '#353c52'} roughness={0.8} />
        </mesh>
      ))}

      {/* Subtle Takshashila monument stone plaque facing Gate 1 */}
      <group position={[0, 0, 10.35]}>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 1.1, 0.48]} />
          <meshStandardMaterial color="#353b54" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.62, 0.25]}>
          <planeGeometry args={[2.9, 0.82]} />
          <meshStandardMaterial
            map={plaqueTex}
            emissiveMap={plaqueTex}
            emissive="#ffdda6"
            emissiveIntensity={0.28}
            roughness={0.45}
          />
        </mesh>
      </group>

      {/* Copper/amber power conduits inlaid from Takshashila tower to campus buildings */}
      <PowerConduits />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Reactive Power Conduits (glow brighter as totalRageEnergy climbs)          */
/* -------------------------------------------------------------------------- */
function PowerConduits() {
  const matRefs = useRef([]);

  useFrame(() => {
    const { powerProgress } = useStore.getState();
    const active = powerProgress > 0.015;
    const intensity = active ? 0.1 + powerProgress * 2.15 : 0;
    for (let i = 0; i < matRefs.current.length; i++) {
      const m = matRefs.current[i];
      if (!m) continue;
      m.emissiveIntensity = intensity;
      m.color.set(active ? '#ffc266' : '#3a3952');
    }
  });

  const runs = [
    { pos: [0, 0.11, 12.2], rot: Math.PI / 2, len: 18.5 }, // to Gate 1
    { pos: [-10.2, 0.11, 2.0], rot: 0, len: 18.0 }, // to Gate 2
    { pos: [8.4, 0.11, 3.8], rot: -0.24, len: 14.5 }, // to Canteen
    { pos: [-2.4, 0.11, -5.8], rot: 0.34, len: 14.5 }, // to Library
    { pos: [6.4, 0.11, -5.2], rot: -0.78, len: 14.5 }, // to Academic Block
  ];

  return (
    <>
      {runs.map((c, i) => (
        <mesh key={i} position={c.pos} rotation={[0, c.rot, 0]}>
          <boxGeometry args={[c.len, 0.045, 0.22]} />
          <meshStandardMaterial
            ref={(el) => { matRefs.current[i] = el; }}
            color="#3a3952"
            emissive="#ff9f38"
            emissiveIntensity={0}
            roughness={0.42}
            metalness={0.65}
          />
        </mesh>
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Growing Generator Tower (glowing core, spinning rings, spark vortex)       */
/* -------------------------------------------------------------------------- */
const SPARK_COUNT = 72;

function GeneratorTower() {
  const towerRef = useRef(null);
  const coreRef = useRef(null);
  const innerCoreMatRef = useRef(null);
  const ringARef = useRef(null);
  const ringBRef = useRef(null);
  const lightRef = useRef(null);
  const sparksRef = useRef(null);
  const growthRef = useRef(0.08);

  const { sparkGeo, sparkData } = useMemo(() => {
    const positions = new Float32Array(SPARK_COUNT * 3);
    const data = [];
    const rand = seeded(5150);
    for (let i = 0; i < SPARK_COUNT; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 0.8 + rand() * 1.9;
      const height = rand();
      const speed = 0.32 + rand() * 0.55;
      data.push({ angle, radius, height, speed });
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = height * 4.0;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { sparkGeo: geo, sparkData: data };
  }, []);

  useEffect(() => () => sparkGeo.dispose(), [sparkGeo]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const { powerProgress, rageLevel } = useStore.getState();

    const targetGrowth = 0.1 + powerProgress * 0.9;
    growthRef.current = THREE.MathUtils.damp(growthRef.current, targetGrowth, 3.2, dt);
    const g = growthRef.current;
    const height = 1.4 + g * 9.8;

    if (towerRef.current) {
      towerRef.current.scale.set(0.82 + g * 0.28, g, 0.82 + g * 0.28);
    }

    const spinRate = 0.4 + g * 1.25 + (rageLevel / 100) * 3.4;

    if (coreRef.current) {
      coreRef.current.position.y = height * 0.82 + Math.sin(t * 2.4) * 0.18;
      coreRef.current.rotation.y += dt * (0.9 + (rageLevel / 100) * 2.6);
      coreRef.current.rotation.x = Math.sin(t * 1.1) * 0.22;
      const coreScale = 0.58 + g * 0.88 + Math.sin(t * (3 + rageLevel * 0.06)) * 0.06;
      coreRef.current.scale.setScalar(coreScale);
    }

    if (innerCoreMatRef.current) {
      innerCoreMatRef.current.emissiveIntensity =
        0.18 + g * 1.9 + (rageLevel / 100) * 1.4 + Math.sin(t * 5.0) * 0.12;
    }

    if (ringARef.current) {
      ringARef.current.position.y = height * 0.82;
      ringARef.current.rotation.y += dt * spinRate;
      ringARef.current.rotation.z = Math.PI / 5 + Math.sin(t * 0.9) * 0.22;
      ringARef.current.scale.setScalar(0.55 + g * 0.72);
    }

    if (ringBRef.current) {
      ringBRef.current.position.y = height * 0.82;
      ringBRef.current.rotation.x += dt * (spinRate * 0.82);
      ringBRef.current.rotation.y -= dt * (spinRate * 0.65);
      ringBRef.current.scale.setScalar(0.45 + g * 0.62);
    }

    if (lightRef.current) {
      lightRef.current.position.y = height * 0.82 + 0.5;
      lightRef.current.intensity = 1.6 + g * 28 + (rageLevel / 100) * 14;
      lightRef.current.distance = 14 + g * 26;
    }

    if (sparksRef.current) {
      const posAttr = sparkGeo.getAttribute('position');
      const arr = posAttr.array;
      const speedMult = 0.5 + g * 1.1 + (rageLevel / 100) * 2.2;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const d = sparkData[i];
        d.height = (d.height + d.speed * speedMult * dt * 0.28) % 1;
        d.angle += dt * (0.45 + d.speed * speedMult * 0.55);
        const taper = 1 - d.height * 0.45;
        const r = d.radius * (0.65 + g * 0.65) * taper;
        arr[i * 3] = Math.cos(d.angle) * r;
        arr[i * 3 + 1] = 0.8 + d.height * (height * 1.05);
        arr[i * 3 + 2] = Math.sin(d.angle) * r;
      }
      posAttr.needsUpdate = true;
      sparksRef.current.visible = powerProgress > 0.015 || rageLevel > 4;
    }
  });

  return (
    <group position={[0, 0.24, 2.0]}>
      <mesh receiveShadow castShadow>
        <cylinderGeometry args={[2.0, 2.35, 0.36, 8]} />
        <meshStandardMaterial color="#23283d" roughness={0.55} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[1.22, 1.44, 0.3, 8]} />
        <meshStandardMaterial color="#1a1f32" roughness={0.38} metalness={0.78} />
      </mesh>

      <group ref={towerRef}>
        <mesh position={[0, 4.4, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.78, 8.8, 8]} />
          <meshStandardMaterial color="#293047" roughness={0.42} metalness={0.75} />
        </mesh>
        {[1.8, 3.8, 5.8, 7.6].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.88 - y * 0.04, 0.88 - y * 0.04, 0.24, 8]} />
            <meshStandardMaterial color="#c9954d" emissive="#ff9f38" emissiveIntensity={0.3} roughness={0.32} metalness={0.85} />
          </mesh>
        ))}
        {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((rot, idx) => (
          <group key={idx} rotation={[0, rot, 0]}>
            <mesh position={[0.78, 2.6, 0]} rotation={[0, 0, -0.14]} castShadow>
              <boxGeometry args={[0.24, 4.8, 0.14]} />
              <meshStandardMaterial color="#3c435c" roughness={0.44} metalness={0.78} />
            </mesh>
          </group>
        ))}
      </group>

      <mesh ref={coreRef} position={[0, 1.8, 0]}>
        <octahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial
          ref={innerCoreMatRef}
          color="#ffe2a3"
          emissive="#ffa838"
          emissiveIntensity={0.22}
          roughness={0.18}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={ringARef} position={[0, 1.8, 0]}>
        <torusGeometry args={[1.38, 0.07, 8, 32]} />
        <meshStandardMaterial color="#ffd080" emissive="#ff9e36" emissiveIntensity={0.95} roughness={0.28} metalness={0.85} toneMapped={false} />
      </mesh>
      <mesh ref={ringBRef} position={[0, 1.8, 0]}>
        <torusGeometry args={[1.05, 0.055, 8, 28]} />
        <meshStandardMaterial color="#9dd8ff" emissive="#5cb8ff" emissiveIntensity={0.85} roughness={0.28} metalness={0.85} toneMapped={false} />
      </mesh>

      <points ref={sparksRef} geometry={sparkGeo} frustumCulled={false}>
        <pointsMaterial
          color="#ffd27d"
          size={0.22}
          transparent
          opacity={0.92}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>

      <pointLight ref={lightRef} position={[0, 2.2, 0]} color="#ffb966" intensity={1.6} distance={14} decay={2} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Floating 3D Prof. Bug Character (glasses, fluttering wings, glowing tips)  */
/* -------------------------------------------------------------------------- */
function ProfBug3D() {
  const groupRef = useRef(null);
  const leftWingRef = useRef(null);
  const rightWingRef = useRef(null);
  const antennaMatRef = useRef(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { rageLevel } = useStore.getState();
    const excited = rageLevel / 100;

    if (groupRef.current) {
      const orbitR = 3.9;
      groupRef.current.position.x = Math.cos(t * 0.42) * orbitR;
      groupRef.current.position.z = 2.0 + Math.sin(t * 0.42) * orbitR;
      groupRef.current.position.y = 4.6 + Math.sin(t * (2.6 + excited * 4.5)) * 0.35;
      groupRef.current.rotation.y = -t * 0.42 + Math.PI;
    }

    const flap = Math.sin(t * (18 + excited * 24)) * 0.55;
    if (leftWingRef.current) leftWingRef.current.rotation.z = 0.25 + flap;
    if (rightWingRef.current) rightWingRef.current.rotation.z = -0.25 - flap;

    if (antennaMatRef.current) {
      const col = rageLevel >= 60 ? '#ff5c4d' : rageLevel >= 22 ? '#f59e0b' : '#5eead4';
      antennaMatRef.current.color.set(col);
      antennaMatRef.current.emissive.set(col);
      antennaMatRef.current.emissiveIntensity = 1.0 + excited * 1.4;
    }
  });

  return (
    <group ref={groupRef} position={[3.9, 4.6, 2.0]} scale={1.15}>
      {/* Rounded beetle body */}
      <mesh castShadow>
        <sphereGeometry args={[0.52, 16, 14]} />
        <meshStandardMaterial color="#2a3556" roughness={0.32} metalness={0.55} />
      </mesh>
      {/* Amber professor bowtie */}
      <mesh position={[0, -0.22, 0.48]}>
        <boxGeometry args={[0.36, 0.12, 0.08]} />
        <meshStandardMaterial color="#e89d43" roughness={0.4} metalness={0.4} />
      </mesh>
      {/* Head dome */}
      <mesh position={[0, 0.36, 0.24]}>
        <sphereGeometry args={[0.34, 14, 12]} />
        <meshStandardMaterial color="#1f2740" roughness={0.38} metalness={0.4} />
      </mesh>
      {/* Iconic round gold spectacles */}
      {[-0.14, 0.14].map((ex) => (
        <group key={ex} position={[ex, 0.38, 0.54]}>
          <mesh>
            <torusGeometry args={[0.11, 0.022, 8, 18]} />
            <meshStandardMaterial color="#f5c062" roughness={0.22} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0, -0.01]}>
            <circleGeometry args={[0.095, 16]} />
            <meshStandardMaterial color="#9fd8ff" emissive="#6cb8ff" emissiveIntensity={0.45} roughness={0.1} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.38, 0.55]}>
        <boxGeometry args={[0.1, 0.022, 0.02]} />
        <meshStandardMaterial color="#f5c062" roughness={0.22} metalness={0.92} />
      </mesh>
      {/* Antennae with mood-reactive glowing tips */}
      {[-0.16, 0.16].map((ax, i) => (
        <group key={ax} position={[ax, 0.65, 0.26]} rotation={[0.25, 0, i === 0 ? 0.32 : -0.32]}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.016, 0.02, 0.36, 6]} />
            <meshStandardMaterial color="#c7d0eb" roughness={0.35} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial ref={i === 0 ? antennaMatRef : undefined} color="#5eead4" emissive="#5eead4" emissiveIntensity={1.2} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Fluttering translucent wings */}
      <mesh ref={leftWingRef} position={[-0.48, 0.22, -0.18]} rotation={[0.3, -0.25, 0.25]}>
        <planeGeometry args={[0.85, 0.42]} />
        <meshStandardMaterial color="#c9e2ff" emissive="#7fb8ff" emissiveIntensity={0.35} transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={rightWingRef} position={[0.48, 0.22, -0.18]} rotation={[0.3, 0.25, -0.25]}>
        <planeGeometry args={[0.85, 0.42]} />
        <meshStandardMaterial color="#c9e2ff" emissive="#7fb8ff" emissiveIntensity={0.35} transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Pooled Ambient Fireworks System (fires at rage energy thresholds & debug)  */
/* -------------------------------------------------------------------------- */
const SHELL_COUNT = 5;
const PARTICLES_PER_SHELL = 64;
const FIREWORK_PALETTE = ['#ffd06b', '#ff7b6b', '#7ad0ff', '#c99eff', '#ffaa55'];

function FireworksSystem() {
  const fireworkQueueId = useStore((s) => s.fireworkQueueId);
  const lastQueueRef = useRef(0);

  const shells = useMemo(() => {
    const arr = [];
    for (let s = 0; s < SHELL_COUNT; s++) {
      const positions = new Float32Array(PARTICLES_PER_SHELL * 3);
      const velocities = new Float32Array(PARTICLES_PER_SHELL * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: FIREWORK_PALETTE[s % FIREWORK_PALETTE.length],
        size: 0.65,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      arr.push({ geo, mat, positions, velocities, age: 99, life: 2.2, active: false });
    }
    return arr;
  }, []);

  useEffect(() => () => {
    shells.forEach((s) => {
      s.geo.dispose();
      s.mat.dispose();
    });
  }, [shells]);

  useEffect(() => {
    if (fireworkQueueId === 0 || fireworkQueueId === lastQueueRef.current) return;
    lastQueueRef.current = fireworkQueueId;

    const launchCount = Math.min(2, shells.length);
    for (let n = 0; n < launchCount; n++) {
      const shell = shells.find((s) => !s.active) || shells[fireworkQueueId % shells.length];
      shell.active = true;
      shell.age = 0;
      shell.life = 1.9 + Math.random() * 0.7;

      const ox = (Math.random() - 0.5) * 34;
      const oy = 18 + Math.random() * 10;
      const oz = -12 + (Math.random() - 0.5) * 18;
      shell.mat.color.set(FIREWORK_PALETTE[(fireworkQueueId + n) % FIREWORK_PALETTE.length]);

      for (let i = 0; i < PARTICLES_PER_SHELL; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 5.2 + Math.random() * 6.8;
        shell.positions[i * 3] = ox;
        shell.positions[i * 3 + 1] = oy;
        shell.positions[i * 3 + 2] = oz;
        shell.velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        shell.velocities[i * 3 + 1] = Math.cos(phi) * speed + 2.2;
        shell.velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
      }
      shell.geo.attributes.position.needsUpdate = true;
    }
  }, [fireworkQueueId, shells]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (let s = 0; s < shells.length; s++) {
      const shell = shells[s];
      if (!shell.active) continue;
      shell.age += dt;
      if (shell.age >= shell.life) {
        shell.active = false;
        shell.mat.opacity = 0;
        continue;
      }
      const drag = Math.exp(-1.45 * dt);
      const pos = shell.positions;
      const vel = shell.velocities;
      for (let i = 0; i < PARTICLES_PER_SHELL; i++) {
        const idx = i * 3;
        vel[idx] *= drag;
        vel[idx + 1] = vel[idx + 1] * drag - 4.8 * dt;
        vel[idx + 2] *= drag;
        pos[idx] += vel[idx] * dt;
        pos[idx + 1] += vel[idx + 1] * dt;
        pos[idx + 2] += vel[idx + 2] * dt;
      }
      shell.geo.attributes.position.needsUpdate = true;
      const progress = shell.age / shell.life;
      shell.mat.opacity = Math.max(0, 1 - progress * progress);
    }
  });

  return (
    <group>
      {shells.map((shell, idx) => (
        <points key={idx} geometry={shell.geo} material={shell.mat} frustumCulled={false} />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Small Canteen (MIT AOE veranda, counter, awning, outdoor benches)          */
/* -------------------------------------------------------------------------- */
function Canteen({ plasterTex, signTex, startIndex, onSelect }) {
  const windows = useMemo(() => {
    const list = [];
    let idx = startIndex;
    for (let col = -1; col <= 1; col++) {
      list.push({ pos: [-3.93, 2.05, col * 2.75], rot: [0, -Math.PI / 2, 0], size: [1.85, 1.45], index: idx++ });
    }
    for (let col = -1; col <= 1; col++) {
      list.push({ pos: [col * 2.2, 2.05, 5.43], rot: [0, 0, 0], size: [1.5, 1.4], index: idx++ });
    }
    list.push({ pos: [3.93, 2.05, -1.6], rot: [0, Math.PI / 2, 0], size: [1.6, 1.35], index: idx++ });
    list.push({ pos: [3.93, 2.05, 1.6], rot: [0, Math.PI / 2, 0], size: [1.6, 1.35], index: idx++ });
    return list;
  }, [startIndex]);

  return (
    <group
      position={[17, 0, 6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('canteen');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {/* Plinth terrace */}
      <mesh position={[-0.75, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[10.8, 0.44, 12.6]} />
        <meshStandardMaterial color="#2a2f44" roughness={0.86} />
      </mesh>
      {/* Main body */}
      <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.8, 3.8, 10.8]} />
        <meshStandardMaterial map={plasterTex} color="#635461" roughness={0.79} />
      </mesh>
      {/* Veranda awning facing Takshashila */}
      <mesh position={[-4.85, 3.55, 0]} castShadow>
        <boxGeometry args={[2.1, 0.24, 11.4]} />
        <meshStandardMaterial color="#874e44" roughness={0.68} />
      </mesh>
      {[-4.6, -1.5, 1.5, 4.6].map((z) => (
        <mesh key={z} position={[-5.4, 1.9, z]} castShadow>
          <cylinderGeometry args={[0.14, 0.17, 3.2, 8]} />
          <meshStandardMaterial color="#3c3f54" roughness={0.7} />
        </mesh>
      ))}
      {/* Canteen fascia sign */}
      <mesh position={[-5.95, 3.65, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.4, 1.1]} />
        <meshStandardMaterial
          map={signTex}
          emissiveMap={signTex}
          emissive="#ffdda6"
          emissiveIntensity={0.38}
          roughness={0.42}
        />
      </mesh>
      {/* Pitched roof */}
      <mesh position={[0, 4.85, 0]} rotation={[Math.PI / 2, Math.PI / 4, 0]} scale={[1.15, 1, 0.72]} castShadow>
        <cylinderGeometry args={[3.7, 3.7, 11.6, 4]} />
        <meshStandardMaterial color="#3a3247" roughness={0.65} metalness={0.28} />
      </mesh>
      {/* Kitchen chimney */}
      <mesh position={[2.8, 5.4, -3.2]} castShadow>
        <cylinderGeometry args={[0.38, 0.48, 3.2, 10]} />
        <meshStandardMaterial color="#7f879d" roughness={0.34} metalness={0.82} />
      </mesh>

      {/* Outdoor canteen tea tables */}
      {[-2.8, 0, 2.8].map((tz) => (
        <group key={tz} position={[-4.8, 0.44, tz]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 0.84, 6]} />
            <meshStandardMaterial color="#272c40" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.86, 0]} castShadow>
            <cylinderGeometry args={[0.68, 0.68, 0.08, 8]} />
            <meshStandardMaterial color="#6f4d3d" roughness={0.76} />
          </mesh>
        </group>
      ))}

      {windows.map((w) => (
        <CampusWindow key={w.index} position={w.pos} rotation={w.rot} size={w.size} windowIndex={w.index} />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Central Library (stepped colonnade, skylight roof, stuck 8:59 clock)       */
/* -------------------------------------------------------------------------- */
function Library({ plasterTex, clockTex, startIndex, onSelect }) {
  const windows = useMemo(() => {
    const list = [];
    let idx = startIndex;
    for (let col = -2; col <= 2; col++) {
      list.push({ pos: [col * 2.55, 3.9, 4.92], rot: [0, 0, 0], size: [1.55, 4.1], index: idx++ });
    }
    for (let col = -1; col <= 1; col++) {
      list.push({ pos: [col * 2.8, 7.6, 4.22], rot: [0, 0, 0], size: [1.9, 1.15], index: idx++ });
    }
    list.push({ pos: [-7.53, 3.9, 0], rot: [0, -Math.PI / 2, 0], size: [2.2, 3.4], index: idx++ });
    list.push({ pos: [7.53, 3.9, 0], rot: [0, Math.PI / 2, 0], size: [2.2, 3.4], index: idx++ });
    return list;
  }, [startIndex]);

  return (
    <group
      position={[-5, 0, -15]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('library');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.22, 0.8]} castShadow receiveShadow>
        <boxGeometry args={[17.6, 0.44, 12.2]} />
        <meshStandardMaterial color="#2c3147" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.56, 0.35]} castShadow receiveShadow>
        <boxGeometry args={[16.6, 0.28, 11.1]} />
        <meshStandardMaterial color="#343a52" roughness={0.84} />
      </mesh>
      <mesh position={[0, 3.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[15.0, 6.0, 9.7]} />
        <meshStandardMaterial map={plasterTex} color="#585a73" roughness={0.76} />
      </mesh>
      {[-6.8, -4.1, -1.4, 1.4, 4.1, 6.8].map((x) => (
        <mesh key={x} position={[x, 3.7, 5.45]} castShadow>
          <boxGeometry args={[0.58, 6.1, 0.72]} />
          <meshStandardMaterial color="#3c4159" roughness={0.74} />
        </mesh>
      ))}
      <mesh position={[0, 6.75, 0.65]} castShadow>
        <boxGeometry args={[16.4, 0.48, 11.4]} />
        <meshStandardMaterial color="#2f354b" roughness={0.7} />
      </mesh>
      <mesh position={[0, 7.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[11.8, 1.9, 8.3]} />
        <meshStandardMaterial map={plasterTex} color="#4b4e68" roughness={0.78} />
      </mesh>
      <mesh position={[0, 9.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[7.4, 1.65, 4]} />
        <meshStandardMaterial color="#242a40" roughness={0.35} metalness={0.62} />
      </mesh>
      {/* Stuck 8:59 clock */}
      <group position={[0, 6.75, 6.4]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.15, 1.22, 0.28, 20]} />
          <meshStandardMaterial color="#282e45" roughness={0.45} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.15]}>
          <circleGeometry args={[1.02, 24]} />
          <meshStandardMaterial
            map={clockTex}
            emissiveMap={clockTex}
            emissive="#c4a678"
            emissiveIntensity={0.26}
            roughness={0.38}
          />
        </mesh>
      </group>
      {windows.map((w) => (
        <CampusWindow key={w.index} position={w.pos} rotation={w.rot} size={w.size} windowIndex={w.index} />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Academic Block (4-story main lecture building)                             */
/* -------------------------------------------------------------------------- */
function AcademicBlock({ plasterTex, startIndex, onSelect }) {
  const windows = useMemo(() => {
    const list = [];
    let idx = startIndex;
    for (let floor = 0; floor < 4; floor++) {
      const y = 2.0 + floor * 2.55;
      for (let col = -2; col <= 2; col++) {
        list.push({ pos: [col * 2.35, y, 4.13], rot: [0, 0, 0], size: [1.35, 1.35], index: idx++ });
      }
    }
    for (let floor = 0; floor < 4; floor++) {
      const y = 2.0 + floor * 2.55;
      for (let col = -1; col <= 1; col++) {
        if (col === 0 && floor < 2) continue;
        list.push({ pos: [-6.43, y, col * 2.25], rot: [0, -Math.PI / 2, 0], size: [1.3, 1.35], index: idx++ });
      }
    }
    return list;
  }, [startIndex]);

  return (
    <group
      position={[14, 0, -13]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('academic');
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[13.6, 0.7, 9.0]} />
        <meshStandardMaterial color="#272c40" roughness={0.88} />
      </mesh>
      <mesh position={[0, 5.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[12.8, 10.6, 8.2]} />
        <meshStandardMaterial map={plasterTex} color="#4b506b" roughness={0.78} />
      </mesh>
      <mesh position={[0, 10.65, 0]} castShadow>
        <boxGeometry args={[13.1, 0.52, 8.5]} />
        <meshStandardMaterial color="#7a4c4b" roughness={0.74} />
      </mesh>
      <mesh position={[0, 11.35, 0]}>
        <boxGeometry args={[13.2, 0.7, 8.6]} />
        <meshStandardMaterial color="#34384e" roughness={0.84} />
      </mesh>
      {[0, 1, 2, 3].map((floor) => (
        <mesh key={floor} position={[0, 1.25 + floor * 2.55, 4.38]} castShadow>
          <boxGeometry args={[12.2, 0.16, 0.65]} />
          <meshStandardMaterial color="#383e56" roughness={0.74} />
        </mesh>
      ))}
      {/* Rooftop water tanks + antenna */}
      <mesh position={[3.2, 12.25, -1.6]} castShadow>
        <cylinderGeometry args={[0.85, 0.85, 1.6, 12]} />
        <meshStandardMaterial color="#264352" roughness={0.48} metalness={0.2} />
      </mesh>
      <mesh position={[-3.4, 12.9, -1.8]}>
        <cylinderGeometry args={[0.06, 0.09, 2.8, 6]} />
        <meshStandardMaterial color="#252b3f" roughness={0.4} metalness={0.82} />
      </mesh>
      {windows.map((w) => (
        <CampusWindow key={w.index} position={w.pos} rotation={w.rot} size={w.size} windowIndex={w.index} />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Innovation / Admin Wing (west of Takshashila near Gate 2)                  */
/* -------------------------------------------------------------------------- */
function InnovationWing({ plasterTex, startIndex }) {
  const windows = useMemo(() => {
    const list = [];
    let idx = startIndex;
    for (let floor = 0; floor < 2; floor++) {
      const y = 2.1 + floor * 2.6;
      for (let col = -2; col <= 2; col++) {
        list.push({ pos: [3.63, y, col * 2.25], rot: [0, Math.PI / 2, 0], size: [1.3, 1.4], index: idx++ });
      }
    }
    list.push({ pos: [-1.2, 2.1, 6.23], rot: [0, 0, 0], size: [1.4, 1.4], index: idx++ });
    list.push({ pos: [1.2, 2.1, 6.23], rot: [0, 0, 0], size: [1.4, 1.4], index: idx++ });
    return list;
  }, [startIndex]);

  return (
    <group position={[-17, 0, -9]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.0, 0.6, 13.2]} />
        <meshStandardMaterial color="#272c40" roughness={0.88} />
      </mesh>
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 6.2, 12.4]} />
        <meshStandardMaterial map={plasterTex} color="#4d516c" roughness={0.78} />
      </mesh>
      <mesh position={[0, 6.85, 0]}>
        <boxGeometry args={[7.5, 0.52, 12.7]} />
        <meshStandardMaterial color="#34384e" roughness={0.82} />
      </mesh>
      {windows.map((w) => (
        <CampusWindow key={w.index} position={w.pos} rotation={w.rot} size={w.size} windowIndex={w.index} />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Distant Low-Poly Horizon Hills                                             */
/* -------------------------------------------------------------------------- */
function DistantHills() {
  const hills = useMemo(() => {
    const rand = seeded(777);
    const items = [];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const dist = 62 + rand() * 18;
      items.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist,
        radius: 14 + rand() * 12,
        height: 8 + rand() * 11,
        rot: rand() * Math.PI,
        color: i % 2 === 0 ? '#181c33' : '#1f203b',
      });
    }
    return items;
  }, []);

  return (
    <group>
      {hills.map((h, i) => (
        <mesh
          key={i}
          position={[h.x, h.height * 0.28 - 1.5, h.z]}
          rotation={[0, h.rot, 0]}
          scale={[1.4, 1, 1.0]}
        >
          <coneGeometry args={[h.radius, h.height, 6]} />
          <meshStandardMaterial color={h.color} roughness={0.96} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Camera Rig: Smooth GSAP Fly-To + Gentle Idle Orbit                         */
/* -------------------------------------------------------------------------- */
function CameraRig({ controlsRef, isSoftwareGl }) {
  const { camera } = useThree();
  const started = useStore((s) => s.started);
  const activeLocation = useStore((s) => s.activeLocation);
  const cameraCommandId = useStore((s) => s.cameraCommandId);
  const setIsFlying = useStore((s) => s.setIsFlying);
  const tweenRef = useRef([]);
  const idleRef = useRef(true);

  useEffect(() => {
    const killTweens = () => {
      tweenRef.current.forEach((t) => t?.kill());
      tweenRef.current = [];
    };

    if (!started) {
      camera.position.set(...INTRO_CAMERA.position);
      if (controlsRef.current) {
        controlsRef.current.target.set(...INTRO_CAMERA.target);
        controlsRef.current.update();
      }
      idleRef.current = true;
      return killTweens;
    }

    const loc = getLocationById(activeLocation);
    idleRef.current = Boolean(loc.idleOrbit);

    if (!controlsRef.current) return killTweens;

    killTweens();
    setIsFlying(true);

    const posTween = gsap.to(camera.position, {
      x: loc.position[0],
      y: loc.position[1],
      z: loc.position[2],
      duration: 1.4,
      ease: 'power3.inOut',
      onComplete: () => {
        tweenRef.current = [];
        setIsFlying(false);
      },
    });

    const targetTween = gsap.to(controlsRef.current.target, {
      x: loc.target[0],
      y: loc.target[1],
      z: loc.target[2],
      duration: 1.4,
      ease: 'power3.inOut',
      onUpdate: () => controlsRef.current?.update(),
    });

    tweenRef.current = [posTween, targetTween];
    return killTweens;
  }, [started, activeLocation, cameraCommandId, camera, controlsRef, setIsFlying]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return undefined;
    const handleStart = () => {
      tweenRef.current.forEach((t) => t?.kill());
      tweenRef.current = [];
      idleRef.current = false;
      setIsFlying(false);
    };
    controls.addEventListener('start', handleStart);
    return () => controls.removeEventListener('start', handleStart);
  }, [controlsRef, setIsFlying]);

  useFrame((_, delta) => {
    if (isSoftwareGl || !idleRef.current || !controlsRef.current) return;
    if (tweenRef.current.length > 0 && started) return;
    const controls = controlsRef.current;
    const target = controls.target;
    const speed = started ? 0.045 : 0.07;
    const angle = speed * Math.min(delta, 0.05);
    const dx = camera.position.x - target.x;
    const dz = camera.position.z - target.z;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    camera.position.x = target.x + dx * cos - dz * sin;
    camera.position.z = target.z + dx * sin + dz * cos;
    controls.update();
  });

  return null;
}

/* -------------------------------------------------------------------------- */
/* Error Boundaries                                                           */
/* -------------------------------------------------------------------------- */
class CanvasErrorBoundary extends React.Component {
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
        <div className="flex h-full w-full items-center justify-center bg-[#0b1021] px-6 text-center text-[#f3f0e8]">
          <div className="max-w-md space-y-2">
            <h2 className="font-display text-2xl font-bold">Campus preview paused</h2>
            <p className="text-sm text-[#a6adc7]">
              WebGL rendering could not initialize on this browser session. Reload or enable hardware acceleration to explore MIT AOE.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

class PostFXErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

/* -------------------------------------------------------------------------- */
/* Full MIT AOE Campus Composition                                            */
/* -------------------------------------------------------------------------- */
function CampusWorld({ isSoftwareGl }) {
  const { gl } = useThree();
  const controlsRef = useRef(null);
  const flyTo = useStore((s) => s.flyTo);
  const setTotalWindows = useStore((s) => s.setTotalWindows);

  const handleSelectLocation = useMemo(
    () => (locationId) => {
      if (!useStore.getState().started) return;
      flyTo(locationId);
    },
    [flyTo],
  );

  useEffect(() => {
    setTotalWindows(60);
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [setTotalWindows]);

  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const textures = useMemo(() => ({
    ground: createGroundTexture(maxAniso),
    lawn: createLawnTexture(maxAniso),
    path: createPathTexture(maxAniso),
    plaster: createPlasterTexture('#4a4f6b', maxAniso, 11),
    gate1Sign: createGate1SignTexture(maxAniso),
    gate2Sign: createGate2SignTexture(maxAniso),
    lawnPlaque: createLawnPlaqueTexture(maxAniso),
    canteenSign: createCanteenSignTexture(maxAniso),
    clock: createClockTexture(maxAniso),
  }), [maxAniso]);

  useEffect(() => () => {
    Object.values(textures).forEach((t) => t?.dispose());
  }, [textures]);

  const trees = useMemo(() => {
    const rand = seeded(2026);
    const placed = [];
    const fixedClusters = [
      [-11, 12], [-10.5, 16.5], [-14, 18], [-23, 14], [-24, -4], [-22, -14],
      [-16, -18], [-11, -24], [-2, -26], [6, -24], [15, -23], [23, -18],
      [25, -8], [26, 2], [27, 13], [22, 18], [13, 18.5], [10.5, 14],
      [-11, 6.2], [10.8, -5.2], [10.8, 10.6], [-11, -5.8],
    ];
    const tints = ['#1c3638', '#22403f', '#28453a', '#1b2f38', '#2d4b43'];
    fixedClusters.forEach(([x, z], i) => {
      placed.push({ pos: [x, z], scale: 0.85 + rand() * 0.48, variant: i % 3 === 0 ? 'canopy' : 'pine', tint: tints[i % tints.length] });
    });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + rand() * 0.12;
      const r = 34 + rand() * 14;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > 20 && Math.abs(x) < 11) continue;
      if (x < -19 && Math.abs(z - 2) < 8) continue;
      placed.push({ pos: [x, z], scale: 1.0 + rand() * 0.7, variant: i % 2 === 0 ? 'pine' : 'canopy', tint: tints[(i + 2) % tints.length] });
    }
    return placed;
  }, []);

  const lamps = useMemo(
    () => [
      { pos: [-3.2, 15.8], rot: 0, light: true },
      { pos: [3.2, 15.8], rot: Math.PI, light: false },
      { pos: [-3.2, 10.2], rot: 0, light: false },
      { pos: [3.2, 10.2], rot: Math.PI, light: true },
      { pos: [-10.8, 4.4], rot: Math.PI / 2, light: false },
      { pos: [10.4, 4.4], rot: -Math.PI / 2, light: true },
      { pos: [-3.4, -7.2], rot: 0, light: true },
      { pos: [3.6, -7.2], rot: Math.PI, light: false },
    ],
    [],
  );

  return (
    <>
      <color attach="background" args={['#14152d']} />
      <fogExp2 attach="fog" args={['#1c1b39', 0.011]} />

      <TwilightSky />
      <Stars radius={95} depth={45} count={isSoftwareGl ? 700 : 1800} factor={3.2} saturation={0.25} fade speed={0.45} />

      <Environment resolution={128} frames={1} environmentIntensity={0.42}>
        <Lightformer intensity={1.6} color="#ffbc8a" position={[-10, 4, -10]} scale={[14, 6, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={1.2} color="#6b80d1" position={[10, 12, 10]} scale={[16, 10, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={0.7} color="#2d2d52" position={[0, -5, 0]} scale={[20, 20, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      </Environment>

      <hemisphereLight args={['#6e80cc', '#251c33', 0.92]} />
      <directionalLight
        position={[-30, 24, -22]}
        intensity={1.55}
        color="#ffbe8f"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-near={2}
        shadow-camera-far={95}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[28, 20, 32]} intensity={0.62} color="#8ba7ff" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[120, 48]} />
        <meshStandardMaterial map={textures.ground} roughness={0.95} metalness={0.02} />
      </mesh>

      <TakshashilaLawn
        lawnTex={textures.lawn}
        pathTex={textures.path}
        plaqueTex={textures.lawnPlaque}
        onSelect={handleSelectLocation}
      />
      <GeneratorTower />
      <ProfBug3D />
      <FireworksSystem />
      <Gate1 plasterTex={textures.plaster} signTex={textures.gate1Sign} onSelect={handleSelectLocation} />
      <Gate2 plasterTex={textures.plaster} signTex={textures.gate2Sign} onSelect={handleSelectLocation} />
      <Canteen plasterTex={textures.plaster} signTex={textures.canteenSign} startIndex={0} onSelect={handleSelectLocation} />
      <Library plasterTex={textures.plaster} clockTex={textures.clock} startIndex={8} onSelect={handleSelectLocation} />
      <AcademicBlock plasterTex={textures.plaster} startIndex={18} onSelect={handleSelectLocation} />
      <InnovationWing plasterTex={textures.plaster} startIndex={48} />

      {trees.map((t, i) => (
        <LowPolyTree key={i} position={t.pos} scale={t.scale} variant={t.variant} tint={t.tint} />
      ))}

      {lamps.map((l, i) => (
        <LampPost key={i} position={l.pos} rotationY={l.rot} castLight={l.light} />
      ))}

      <CampusBench position={[-6.8, 7.2]} rotationY={0.4} />
      <CampusBench position={[6.8, 7.2]} rotationY={-0.4} />
      <CampusBench position={[-7.6, -2.5]} rotationY={Math.PI / 2} />
      <CampusBench position={[7.6, -2.5]} rotationY={-Math.PI / 2} />

      <DistantHills />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping={!isSoftwareGl}
        dampingFactor={0.06}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minPolarAngle={0.18}
        minDistance={8}
        maxDistance={72}
      />

      <CameraRig controlsRef={controlsRef} isSoftwareGl={isSoftwareGl} />

      {!isSoftwareGl && (
        <PostFXErrorBoundary>
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.55} radius={0.62} />
            <Vignette offset={0.28} darkness={0.52} blendFunction={BlendFunction.NORMAL} />
            <ChromaticAberration offset={CHROMATIC_OFFSET} radialModulation modulationOffset={0.4} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        </PostFXErrorBoundary>
      )}
    </>
  );
}

export default function Campus() {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [contextLost, setContextLost] = useState(false);
  const cleanupRef = useRef(null);

  useEffect(() => () => {
    cleanupRef.current?.();
  }, []);

  return (
    <div className="absolute inset-0 h-full w-full bg-[#0b1021]">
      <CanvasErrorBoundary>
        {contextLost ? (
          <div className="flex h-full w-full items-center justify-center text-sm text-[#b9c0db]">
            Restoring MIT AOE campus context...
          </div>
        ) : (
          <Canvas
            shadows={!isSoftwareGl}
            dpr={isSoftwareGl ? 1 : [1, 2]}
            camera={{
              fov: 44,
              near: 0.4,
              far: 260,
              position: INTRO_CAMERA.position,
            }}
            gl={{
              antialias: !isSoftwareGl,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              cleanupRef.current?.();
              const canvas = gl.domElement;
              const onLost = (e) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => setContextLost(false);
              canvas.addEventListener('webglcontextlost', onLost, false);
              canvas.addEventListener('webglcontextrestored', onRestored, false);
              cleanupRef.current = () => {
                canvas.removeEventListener('webglcontextlost', onLost, false);
                canvas.removeEventListener('webglcontextrestored', onRestored, false);
              };
            }}
          >
            <CampusWorld isSoftwareGl={isSoftwareGl} />
          </Canvas>
        )}
      </CanvasErrorBoundary>
    </div>
  );
}
