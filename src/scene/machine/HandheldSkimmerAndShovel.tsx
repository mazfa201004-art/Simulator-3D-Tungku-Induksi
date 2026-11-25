import React, { useRef, useState, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useSimStore } from '../../store/useSimStore';
import { inductionAudio } from '../fx/InductionAudio';

/**
 * Handheld Viewmodel for Coagulant Shovel & Deslagging Skimmer.
 * Follows the operator camera in First-Person POV mode with ergonomic forward grip.
 * - Shovel holds the scoop upright (+Y open pocket) and executes a natural human wrist-scatter motion.
 * - Skimmer scoops coagulated slag directly onto its blade tip and swings over the Slag Pot to dump it.
 */
const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => null;

export const HandheldSkimmerAndShovel: React.FC = () => {
  const heldTool = useSimStore((s) => s.heldTool);
  const setHeldTool = useSimStore((s) => s.setHeldTool);
  const isShovelFilled = useSimStore((s) => s.isShovelFilled);
  const coagulantDoseKg = useSimStore((s) => s.coagulantDoseKg);
  const throwCoagulantFromShovel = useSimStore((s) => s.throwCoagulantFromShovel);
  const skimSlagWithRake = useSimStore((s) => s.skimSlagWithRake);
  const isSlagSequenceActive = useSimStore((s) => s.isSlagSequenceActive);
  const slagSequenceStep = useSimStore((s) => s.slagSequenceStep);

  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const powderHeapRef = useRef<THREE.Mesh>(null);
  const bladeSlagRef = useRef<THREE.Group>(null);
  const [isDumping, setIsDumping] = useState(false);
  const dumpTimerRef = useRef(0);

  // Pre-allocated scratch math objects (zero GC allocations per frame on mobile)
  const scratch = useMemo(
    () => ({
      offset: new THREE.Vector3(),
      targetPos: new THREE.Vector3(),
      euler: new THREE.Euler(0, 0, 0, 'YXZ'),
      localQuat: new THREE.Quaternion(),
      targetQuat: new THREE.Quaternion(),
    }),
    []
  );

  // Trigger viewmodel motion automatically whenever store enters 'powder' or 'skimming'
  useEffect(() => {
    if (
      (heldTool === 'shovel' && slagSequenceStep === 'powder') ||
      (heldTool === 'skimmer' && slagSequenceStep === 'skimming')
    ) {
      setIsDumping(true);
      dumpTimerRef.current = 0;
    }
  }, [heldTool, slagSequenceStep]);

  // Keep held foreground tool click-through so Hook 2/3, Crucible, and Bucket remain unobstructed
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    grp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.raycast = NOOP_RAYCAST;
      }
    });
  }, [heldTool]);

  // White granular powder particles emitted forward from the upright shovel front lip
  const scoopParticlesPos = useMemo(() => {
    const count = 36;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 0.22;
      arr[i * 3 + 1] = -Math.random() * 0.30;
      arr[i * 3 + 2] = -0.05 - Math.random() * 0.28;
    }
    return arr;
  }, []);

  // Global keydown: ESC to drop tool
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (heldTool === 'shovel' || heldTool === 'skimmer')) {
        inductionAudio.resume();
        inductionAudio.playClick();
        setHeldTool('none');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [heldTool, setHeldTool]);

  useFrame((_, delta) => {
    if (!groupRef.current || (heldTool !== 'shovel' && heldTool !== 'skimmer')) return;
    const safeDelta = Math.min(delta, 0.05);

    const activeDuration = heldTool === 'skimmer' ? 1.65 : 1.25;
    if (isDumping) {
      dumpTimerRef.current += safeDelta;
      if (dumpTimerRef.current >= activeDuration) {
        setIsDumping(false);
        dumpTimerRef.current = 0;
      }
    }

    const p = isDumping ? Math.min(1.0, dumpTimerRef.current / activeDuration) : 0;

    if (heldTool === 'shovel') {
      // Natural human 3-phase coagulant powder scattering in POV (blade upright +Y, reach forward -Z)
      let offX = 0.25;
      let offY = -0.22;
      let offZ = -0.44;
      let pitch = 0.04;
      let yaw = 0.10;
      let roll = -0.05;

      if (isDumping) {
        if (p < 0.20) {
          const u = p / 0.20;
          const ease = Math.sin((u * Math.PI) / 2);
          offZ = THREE.MathUtils.lerp(-0.44, -0.35, ease);
          offY = THREE.MathUtils.lerp(-0.22, -0.18, ease);
          pitch = THREE.MathUtils.lerp(0.04, 0.16, ease); // Cock wrist slightly upward before cast
        } else if (p < 0.80) {
          const u = (p - 0.20) / 0.60;
          const reachWave = Math.sin(u * Math.PI);
          const sweepOsc = Math.sin(u * Math.PI * 2.25);
          offX = 0.25 - reachWave * 0.20 + sweepOsc * 0.12;
          offY = -0.22 - reachWave * 0.04;
          offZ = -0.35 - reachWave * 0.42;
          pitch = -0.16 - 0.14 * reachWave; // Gentle forward spill angle while upright
          yaw = 0.10 + sweepOsc * 0.26;
          roll = -0.05 + sweepOsc * 0.34;
        } else {
          const u = (p - 0.80) / 0.20;
          offX = THREE.MathUtils.lerp(0.18, 0.25, u);
          offY = THREE.MathUtils.lerp(-0.22, -0.22, u);
          offZ = THREE.MathUtils.lerp(-0.46, -0.44, u);
          pitch = THREE.MathUtils.lerp(-0.08, 0.04, u);
          yaw = 0.10;
          roll = -0.05;
        }
      }

      if (powderHeapRef.current) {
        if (isDumping) {
          const rem = Math.max(0.02, 1.0 - p * 1.15);
          powderHeapRef.current.scale.set(1.0, rem, 1.0);
        } else {
          powderHeapRef.current.scale.set(1.0, 1.0, 1.0);
        }
      }

      scratch.offset.set(offX, offY, offZ).applyQuaternion(camera.quaternion);
      scratch.targetPos.copy(camera.position).add(scratch.offset);
      scratch.euler.set(pitch, yaw, roll, 'YXZ');
      scratch.localQuat.setFromEuler(scratch.euler);
      scratch.targetQuat.copy(camera.quaternion).multiply(scratch.localQuat);

      const alpha = Math.min(1, safeDelta * 22);
      groupRef.current.position.lerp(scratch.targetPos, alpha);
      groupRef.current.quaternion.slerp(scratch.targetQuat, alpha);
    } else {
      // Natural 3-phase operator POV slag skimming -> lifting to Slag Pot -> dumping into pot
      let offX = 0.26;
      let offY = -0.20;
      let offZ = -0.44;
      let pitch = 0.02;
      let yaw = 0.08;
      let roll = 0.0;

      if (isDumping) {
        if (p < 0.38) {
          // Phase 1: Reach rake forward into crucible & sweep horizontally across crust
          const u = p / 0.38;
          const dipWave = Math.sin(u * Math.PI);
          offX = THREE.MathUtils.lerp(0.24, -0.04, u);
          offY = -0.20 - dipWave * 0.11;
          offZ = -0.44 - Math.sin((u * Math.PI) / 2) * 0.34;
          pitch = -0.08 + u * 0.18;
          yaw = THREE.MathUtils.lerp(0.18, -0.05, u);
          roll = -0.08 * dipWave;
        } else if (p < 0.78) {
          // Phase 2: Lift collected slag crust up & swing right over Pot Terak, then tilt blade to drop slag in
          const u = (p - 0.38) / 0.40;
          const dumpFlip = u > 0.60 ? (u - 0.60) / 0.40 : 0;
          const arcY = Math.sin(u * Math.PI) * 0.14;
          offX = THREE.MathUtils.lerp(-0.04, 0.42, u);
          offY = -0.20 + arcY - dumpFlip * 0.08;
          offZ = THREE.MathUtils.lerp(-0.78, -0.58, u);
          pitch = THREE.MathUtils.lerp(0.12, -0.45 * dumpFlip, Math.min(1, u * 1.4));
          yaw = THREE.MathUtils.lerp(-0.05, -0.46, u);
          roll = dumpFlip * 0.55;
        } else {
          // Phase 3: Recover cleanly to operator ready stance
          const u = (p - 0.78) / 0.22;
          offX = THREE.MathUtils.lerp(0.42, 0.26, u);
          offY = THREE.MathUtils.lerp(-0.22, -0.20, u);
          offZ = THREE.MathUtils.lerp(-0.58, -0.44, u);
          pitch = THREE.MathUtils.lerp(-0.32, 0.02, u);
          yaw = THREE.MathUtils.lerp(-0.46, 0.08, u);
          roll = THREE.MathUtils.lerp(0.45, 0.0, u);
        }
      }

      if (bladeSlagRef.current) {
        // Slag adheres directly to operator's blade between scoop contact (0.28) and dump into pot (0.72)
        const carryActive = isDumping && p >= 0.28 && p <= 0.72;
        bladeSlagRef.current.visible = carryActive;
        if (carryActive) {
          const dropFrac = p > 0.64 ? (p - 0.64) / 0.08 : 0;
          bladeSlagRef.current.position.set(0, -0.11 - dropFrac * 0.14, -0.68);
        }
      }

      scratch.offset.set(offX, offY, offZ).applyQuaternion(camera.quaternion);
      scratch.targetPos.copy(camera.position).add(scratch.offset);
      scratch.euler.set(pitch, yaw, roll, 'YXZ');
      scratch.localQuat.setFromEuler(scratch.euler);
      scratch.targetQuat.copy(camera.quaternion).multiply(scratch.localQuat);

      const alpha = Math.min(1, safeDelta * 22);
      groupRef.current.position.lerp(scratch.targetPos, alpha);
      groupRef.current.quaternion.slerp(scratch.targetQuat, alpha);
    }
  });

  if (heldTool !== 'shovel' && heldTool !== 'skimmer') return null;

  return (
    <group ref={groupRef} name="Handheld_Foundry_Tool_Viewmodel">
      {/* ===================================================================== */}
      {/* 1. SHOVEL VIEWMODEL (Ergonomic upright forward hold: +Y up, -Z scoop) */}
      {/* ===================================================================== */}
      {heldTool === 'shovel' && (
        <group
          position={[0, 0, 0]}
          onClick={(e) => {
            e.stopPropagation();
            if (!isDumping && isShovelFilled) {
              setIsDumping(true);
              dumpTimerRef.current = 0;
              throwCoagulantFromShovel();
            }
          }}
        >
          {/* 1. D-Handle Grip near operator right hand (+Z side) */}
          <group position={[0, 0.16, 0.28]} rotation={[1.24, 0, 0]}>
            <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.013, 0.013, 0.12, 12]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
            <mesh position={[-0.045, -0.045, 0]} rotation={[0, 0, -Math.PI / 8]}>
              <cylinderGeometry args={[0.010, 0.010, 0.09, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
            <mesh position={[0.045, -0.045, 0]} rotation={[0, 0, Math.PI / 8]}>
              <cylinderGeometry args={[0.010, 0.010, 0.09, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.09, 0]}>
              <cylinderGeometry args={[0.017, 0.015, 0.04, 12]} />
              <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.4} />
            </mesh>
          </group>

          {/* 2. Angled Forward Wooden Shaft extending from hands (+0.11, +0.20) to blade ferrule (-0.09, -0.38) */}
          <mesh position={[0, 0.01, -0.09]} rotation={[1.24, 0, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.62, 12]} />
            <meshStandardMaterial color="#b4793b" roughness={0.7} metalness={0.05} />
          </mesh>

          {/* 3. KAMAL KML Brand Sticker Label visible on top face of shaft */}
          <group position={[0, 0.055, -0.02]} rotation={[-0.33, 0, 0]}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.032, 0.003, 0.075]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.002, 0]}>
              <boxGeometry args={[0.026, 0.002, 0.038]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
          </group>

          {/* 4. Steel Ferrule / Socket Collar */}
          <mesh position={[0, -0.09, -0.39]} rotation={[1.30, 0, 0]}>
            <cylinderGeometry args={[0.017, 0.022, 0.12, 12]} />
            <meshStandardMaterial color="#1e242d" metalness={0.85} roughness={0.35} />
          </mesh>

          {/* 5. Upright Square-Nosed Pressed Steel Scoop Blade (Open pocket +Y UP, Open lip -Z FORWARD) */}
          <group position={[0, -0.115, -0.52]} rotation={[0.14, 0, 0]}>
            {/* Flat Base Plate */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.18, 0.006, 0.22]} />
              <meshStandardMaterial color="#1e242d" metalness={0.85} roughness={0.35} />
            </mesh>

            {/* Left Flanged Up-Turned Lip */}
            <mesh position={[-0.092, 0.016, 0]} rotation={[0, 0, -Math.PI / 14]}>
              <boxGeometry args={[0.006, 0.036, 0.22]} />
              <meshStandardMaterial color="#1e242d" metalness={0.85} roughness={0.35} />
            </mesh>

            {/* Right Flanged Up-Turned Lip */}
            <mesh position={[0.092, 0.016, 0]} rotation={[0, 0, Math.PI / 14]}>
              <boxGeometry args={[0.006, 0.036, 0.22]} />
              <meshStandardMaterial color="#1e242d" metalness={0.85} roughness={0.35} />
            </mesh>

            {/* Rear Backstop Wall (+Z toward operator, leaving front mouth -Z open toward furnace) */}
            <mesh position={[0, 0.017, 0.108]}>
              <boxGeometry args={[0.18, 0.036, 0.006]} />
              <meshStandardMaterial color="#1e242d" metalness={0.85} roughness={0.35} />
            </mesh>

            {/* Center Strengthening Spine */}
            <mesh position={[0, 0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.007, 0.005, 0.18, 8]} />
              <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.3} />
            </mesh>

            {/* White Granular Drosan Powder visibly resting inside the upright scoop */}
            {(isShovelFilled || isDumping || slagSequenceStep === 'powder') && (
              <mesh ref={powderHeapRef} position={[0, 0.016, -0.01]}>
                <boxGeometry args={[0.15, 0.022, 0.18]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.95} />
              </mesh>
            )}

            {/* Scattering White Powder Stream spraying forward out the open lip */}
            {(isDumping || slagSequenceStep === 'powder') && (
              <points position={[0, 0.01, -0.10]}>
                <bufferGeometry>
                  <bufferAttribute attach="attributes-position" args={[scoopParticlesPos, 3]} />
                </bufferGeometry>
                <pointsMaterial color="#ffffff" size={0.016} transparent opacity={0.92} />
              </points>
            )}
          </group>

          {/* Status Label Display */}
          <Text
            position={[0, 0.08, -0.32]}
            fontSize={0.022}
            color={isShovelFilled ? '#facc15' : '#94a3b8'}
            anchorX="center"
            fontWeight="bold"
          >
            {isShovelFilled ? `${coagulantDoseKg.toFixed(1)} KG DROSAN` : 'SKOP KOSONG (KLIK EMBER)'}
          </Text>
        </group>
      )}

      {/* ===================================================================== */}
      {/* 2. SKIMMER RAKE VIEWMODEL (Operator hand carries slag directly)       */}
      {/* ===================================================================== */}
      {heldTool === 'skimmer' && (
        <group
          position={[0, 0, 0]}
          onClick={(e) => {
            e.stopPropagation();
            if (!isSlagSequenceActive) {
              setIsDumping(true);
              dumpTimerRef.current = 0;
              skimSlagWithRake();
            }
          }}
        >
          {/* Rubberized Rear Grip near operator hand */}
          <mesh position={[0, 0.14, 0.34]} rotation={[1.30, 0, 0]}>
            <cylinderGeometry args={[0.017, 0.017, 0.22, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} />
          </mesh>

          {/* Long Heavy Steel Shaft extending straight ahead to crucible */}
          <mesh position={[0, 0.0, -0.17]} rotation={[1.30, 0, 0]}>
            <cylinderGeometry args={[0.013, 0.013, 1.08, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
          </mesh>

          {/* Heavy Slag Skimming & Cradling Blade at Tip */}
          <group position={[0, -0.15, -0.71]}>
            <mesh position={[0, 0.015, 0]}>
              <boxGeometry args={[0.24, 0.048, 0.016]} />
              <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.008, 0.045]}>
              <boxGeometry args={[0.23, 0.008, 0.10]} />
              <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.38} />
            </mesh>
          </group>

          {/* Coagulated Slag Clinker carried directly on operator's handheld blade to Pot Terak */}
          <group ref={bladeSlagRef} visible={false} position={[0, -0.11, -0.68]}>
            <mesh>
              <cylinderGeometry args={[0.075, 0.065, 0.032, 10]} />
              <meshStandardMaterial
                color="#27272a"
                roughness={0.95}
                emissive="#ea580c"
                emissiveIntensity={0.65}
              />
            </mesh>
            <mesh position={[0.04, 0.015, -0.01]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshStandardMaterial color="#18181b" roughness={0.98} />
            </mesh>
            <mesh position={[-0.035, 0.018, 0.01]}>
              <sphereGeometry args={[0.030, 8, 8]} />
              <meshStandardMaterial color="#27272a" roughness={0.95} />
            </mesh>
          </group>

          <Text
            position={[0, 0.06, -0.35]}
            fontSize={0.022}
            color="#4ade80"
            anchorX="center"
            fontWeight="bold"
          >
            SEROKAN TERAK
          </Text>
        </group>
      )}
    </group>
  );
};
