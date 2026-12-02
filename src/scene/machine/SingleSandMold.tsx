import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useSimStore } from '../../store/useSimStore';
import { JOB_ORDER_PRESETS } from '../../sim/storyboardData';
import { inductionAudio } from '../fx/InductionAudio';

/**
 * Creates a flat top sand plate geometry for the upper cope flask
 * with two genuine circular cutouts punched through for the Pouring Basin (x = -0.45)
 * and Riser (x = +0.45), allowing real recessed 3D cavities to descend into the sand.
 */
function createPerforatedCopeSandGeometry(): THREE.ShapeGeometry {
  const halfW = 0.84;
  const halfD = 0.74;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, -halfD);
  shape.lineTo(halfW, -halfD);
  shape.lineTo(halfW, halfD);
  shape.lineTo(-halfW, halfD);
  shape.closePath();

  const pouringHole = new THREE.Path();
  pouringHole.absarc(-0.45, 0, 0.20, 0, Math.PI * 2, true);
  shape.holes.push(pouringHole);

  const riserHole = new THREE.Path();
  riserHole.absarc(0.45, 0, 0.15, 0, Math.PI * 2, true);
  shape.holes.push(riserHole);

  return new THREE.ShapeGeometry(shape, 32);
}

interface SingleSandMoldProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
}

/**
 * 1 Unit Single Sand Mold (Optimasi Grafis Ringan Smartphone)
 * Sesuai Dokumen Storyboard:
 * - Order A: Cetakan Impeller Pompa - FC 250 (Besi Cor Kelabu)
 * - Order B: Cetakan Roda Gigi - FCD 500 (Besi Cor Nodular)
 * - 1 Cetakan Pasir Sampel Produksi + 1 Pig Mold Kecil untuk Sisa Tuang
 */
export const SingleSandMold: React.FC<SingleSandMoldProps> = ({
  position = [2.2, 0, 4.8],
  rotation = [0, Math.PI, 0],
}) => {
  const jobOrder = useSimStore((s) => s.jobOrder);
  const isReadyToSolidify = useSimStore((s) => s.singleMoldFillLevel >= 0.98);
  const isSingleMoldSolid = useSimStore((s) => s.isSingleMoldSolid);
  const isSingleMoldCooling = useSimStore((s) => s.isSingleMoldCooling);
  const setSingleMoldState = useSimStore((s) => s.setSingleMoldState);
  const trigger3DInspectionScan = useSimStore((s) => s.trigger3DInspectionScan);
  const activeInspectionScanPoint = useSimStore((s) => s.activeInspectionScanPoint);
  const isInspectionMoldDone = useSimStore((s) => s.inspection.mold);

  const copeRef = useRef<THREE.Group>(null);
  const moltenPoolRef = useRef<THREE.Mesh>(null);
  const riserPoolRef = useRef<THREE.Mesh>(null);
  const pigMoltenPoolRef = useRef<THREE.Mesh>(null);
  const moldLightRef = useRef<THREE.PointLight>(null);
  const solidObjectRef = useRef<THREE.Group>(null);
  const moldScanRingRef = useRef<THREE.Mesh>(null);

  const currentOrder = JOB_ORDER_PRESETS[jobOrder];
  const isFC = jobOrder.startsWith('FC');
  const moldTitle = currentOrder ? currentOrder.moldLabel : 'CETAKAN TUNGGAL PRODUKSI 3D';
  const productTitle = currentOrder ? `${currentOrder.productName} (${currentOrder.id})` : 'Produk Pengecoran';

  const copeSandGeo = useMemo(() => createPerforatedCopeSandGeometry(), []);
  useEffect(() => {
    return () => {
      copeSandGeo.dispose();
    };
  }, [copeSandGeo]);

  useEffect(() => {
    if (isReadyToSolidify && !isSingleMoldCooling && !isSingleMoldSolid) {
      setSingleMoldState({ isCooling: true });
      inductionAudio.playSuccess();
      const timer = setTimeout(() => {
        setSingleMoldState({ isCooling: false, isSolid: true });
        inductionAudio.playFanfare();
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [isReadyToSolidify, isSingleMoldCooling, isSingleMoldSolid, setSingleMoldState]);

  useFrame((_, delta) => {
    const { singleMoldFillLevel, pigMoldFillLevel, isLadlePouringToMold } = useSimStore.getState();
    // Animate Cope (Top flask) lifting up when solid
    if (copeRef.current) {
      const targetY = isSingleMoldSolid ? 2.5 : 0.44;
      copeRef.current.position.y = THREE.MathUtils.lerp(copeRef.current.position.y, targetY, delta * 2.0);
    }

    // Dynamic molten pool fill inside recessed pouring basin cavity (rises from sprue bottom to funnel rim)
    if (moltenPoolRef.current) {
      if ((singleMoldFillLevel > 0.005 || isLadlePouringToMold) && !isSingleMoldSolid) {
        const fill = Math.max(0.02, Math.min(1.0, singleMoldFillLevel));
        moltenPoolRef.current.visible = true;
        // Cavity goes from y = -0.24 (bottom) to y = 0.0 (sand surface); stop slightly below rim at -0.022
        moltenPoolRef.current.position.y = -0.21 + fill * 0.188;
        // Narrow inside sprue (fill < 0.65), widens smoothly inside upper bevel funnel (fill >= 0.65)
        const sc = fill < 0.65 ? 0.44 + (fill / 0.65) * 0.11 : 0.55 + ((fill - 0.65) / 0.35) * 0.38;
        moltenPoolRef.current.scale.set(sc, sc, 1);
      } else {
        moltenPoolRef.current.visible = false;
      }
    }

    // Dynamic molten pool fill inside recessed riser cavity
    if (riserPoolRef.current) {
      if (singleMoldFillLevel > 0.15 && !isSingleMoldSolid) {
        const riserFill = Math.max(0.0, Math.min(1.0, (singleMoldFillLevel - 0.15) / 0.85));
        riserPoolRef.current.visible = true;
        riserPoolRef.current.position.y = -0.21 + riserFill * 0.185;
        const sc = riserFill < 0.72 ? 0.68 + (riserFill / 0.72) * 0.04 : 0.72 + ((riserFill - 0.72) / 0.28) * 0.22;
        riserPoolRef.current.scale.set(sc, sc, 1);
      } else {
        riserPoolRef.current.visible = false;
      }
    }

    // Dynamic molten pool inside recessed pig mold trough
    if (pigMoltenPoolRef.current) {
      if (pigMoldFillLevel > 0.01) {
        const pigFill = Math.min(1.0, pigMoldFillLevel);
        pigMoltenPoolRef.current.visible = true;
        pigMoltenPoolRef.current.scale.y = Math.max(0.05, pigFill);
        pigMoltenPoolRef.current.position.y = 0.052 + pigFill * 0.042;
      } else {
        pigMoltenPoolRef.current.visible = false;
      }
    }

    // Incandescent glow light
    if (moldLightRef.current) {
      if (singleMoldFillLevel > 0.01 && !isSingleMoldSolid) {
        moldLightRef.current.visible = true;
        moldLightRef.current.intensity = 0.5 + singleMoldFillLevel * 1.8 + (isLadlePouringToMold ? 1.0 : 0);
      } else {
        moldLightRef.current.visible = false;
      }
    }

    // Finished casting metal emissive cool-down
    if (solidObjectRef.current) {
      if (isSingleMoldSolid) {
        solidObjectRef.current.visible = true;
        solidObjectRef.current.traverse((child) => {
          if ((child as THREE.Mesh).isMesh && (child as THREE.Mesh).material) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.emissive && mat.emissiveIntensity !== undefined) {
              mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.02, delta * 0.35);
            }
          }
        });
      } else {
        solidObjectRef.current.visible = false;
      }
    }

    if (moldScanRingRef.current) {
      const t = performance.now() * 0.001;
      const isScanning = activeInspectionScanPoint === 'mold';
      const s = isScanning ? 0.65 + ((t * 1.8) % 0.7) : 1.0 + Math.sin(t * 5.0) * 0.1;
      moldScanRingRef.current.scale.set(s, s, 1);
    }
  });

  const flaskIronMat = { color: '#27272a', metalness: 0.75, roughness: 0.35 };
  const sandMat = { color: '#453a2e', roughness: 0.95, metalness: 0.05 };
  const pigIronMat = { color: '#3f3f46', metalness: 0.6, roughness: 0.5 };
  const castSteelMat = { color: isFC ? '#64748b' : '#475569', metalness: 0.85, roughness: 0.3 };

  return (
    <group name="ENV_SingleSandMold" position={position} rotation={rotation}>
      {/* 1. Floor Marking & Demarcation Line */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.6, 2.2]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} />
      </mesh>
      {[-1.1, 1.1].map((sx, i) => (
        <mesh key={`yellow-x-${i}`} position={[sx, 0.008, 0]}>
          <boxGeometry args={[0.08, 0.005, 2.2]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} />
        </mesh>
      ))}
      {[-1.1, 1.1].map((sz, i) => (
        <mesh key={`yellow-z-${i}`} position={[0, 0.008, sz]}>
          <boxGeometry args={[2.2, 0.005, 0.08]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} />
        </mesh>
      ))}

      {/* 2. Main Single Sand Mold Box (Drag / Lower Flask) */}
      <group
        position={[0, 0.15, 0]}
        onClick={(e) => {
          e.stopPropagation();
          trigger3DInspectionScan('mold');
        }}
      >
        <mesh>
          <boxGeometry args={[1.80, 0.28, 1.60]} />
          <meshStandardMaterial {...flaskIronMat} />
        </mesh>
        {/* Sand core surface */}
        <mesh position={[0, 0.141, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.68, 1.48]} />
          <meshStandardMaterial {...sandMat} />
        </mesh>

        {/* Clamping lugs and alignment pins */}
        {[-0.85, 0.85].map((px, pi) =>
          [-0.70, 0.70].map((pz, pj) => (
            <mesh key={`pin-${pi}-${pj}`} position={[px, 0.08, pz]}>
              <cylinderGeometry args={[0.035, 0.035, 0.24, 16]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
            </mesh>
          ))
        )}

        {/* 3D Title Plate on Front Face of Mold */}
        <group position={[0, 0, 0.81]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[1.40, 0.12, 0.02]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>
          <Text
            position={[0, 0.015, 0.015]}
            fontSize={0.045}
            color={isInspectionMoldDone ? '#22c55e' : '#f59e0b'}
            fontWeight="bold"
            anchorX="center"
            anchorY="middle"
          >
            {moldTitle}
          </Text>
          <Text
            position={[0, -0.03, 0.015]}
            fontSize={0.03}
            color="#cbd5e1"
            anchorX="center"
            anchorY="middle"
          >
            {isInspectionMoldDone ? '[ TERVERIFIKASI SIAP TUANG ]' : '[ KLIK UNTUK INSPEKSI KESIAPAN ]'}
          </Text>
        </group>
      </group>

      {/* 3. Lifting Cope (Hollow Upper Iron Flask with Genuine Recessed Pouring Basin & Riser Holes) */}
      <group ref={copeRef} position={[0, 0.44, 0]}>
        {/* 4 Hollow Perimeter Iron Flask Walls (leaves interior open for real recessed cavities) */}
        <mesh position={[-0.87, 0, 0]}>
          <boxGeometry args={[0.06, 0.28, 1.60]} />
          <meshStandardMaterial {...flaskIronMat} />
        </mesh>
        <mesh position={[0.87, 0, 0]}>
          <boxGeometry args={[0.06, 0.28, 1.60]} />
          <meshStandardMaterial {...flaskIronMat} />
        </mesh>
        <mesh position={[0, 0, 0.77]}>
          <boxGeometry args={[1.68, 0.28, 0.06]} />
          <meshStandardMaterial {...flaskIronMat} />
        </mesh>
        <mesh position={[0, 0, -0.77]}>
          <boxGeometry args={[1.68, 0.28, 0.06]} />
          <meshStandardMaterial {...flaskIronMat} />
        </mesh>

        {/* Flat Compacted Top Sand Surface with Punched Pouring Basin & Riser Cutouts */}
        <mesh geometry={copeSandGeo} position={[0, 0.136, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial {...sandMat} side={THREE.DoubleSide} />
        </mesh>

        {/* Recessed Pouring Basin (Cawan Tuang: Beveled Funnel + Deep Sprue Shaft) */}
        <group position={[-0.45, 0.136, 0]}>
          {/* Crisp Cut Sand Edge Shadow Ring around Hole Rim */}
          <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.197, 0.214, 32]} />
            <meshStandardMaterial color="#332a21" roughness={0.98} metalness={0.02} />
          </mesh>
          {/* Upper Beveled Pouring Funnel Inner Wall (Slopes down into compacted sand) */}
          <mesh position={[0, -0.0375, 0]}>
            <cylinderGeometry args={[0.20, 0.105, 0.075, 32, 1, true]} />
            <meshStandardMaterial color="#322920" roughness={0.96} metalness={0.03} side={THREE.BackSide} />
          </mesh>
          {/* Inner Transition Shadow Lip between Funnel and Sprue */}
          <mesh position={[0, -0.075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.098, 0.108, 28]} />
            <meshStandardMaterial color="#1f1914" roughness={0.98} side={THREE.DoubleSide} />
          </mesh>
          {/* Deep Vertical Sprue Shaft Inner Wall */}
          <mesh position={[0, -0.1625, 0]}>
            <cylinderGeometry args={[0.105, 0.076, 0.175, 28, 1, true]} />
            <meshStandardMaterial color="#191511" roughness={0.98} metalness={0.02} side={THREE.BackSide} />
          </mesh>
          {/* Dark Cavity Bottom Floor */}
          <mesh position={[0, -0.248, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.078, 24]} />
            <meshBasicMaterial color="#090807" />
          </mesh>
          {/* Molten Liquid Level Rising Inside Pouring Basin */}
          <mesh ref={moltenPoolRef} visible={false} position={[0, -0.20, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.19, 28]} />
            <meshStandardMaterial
              color="#fb923c"
              emissive="#ea580c"
              emissiveIntensity={3.2}
              roughness={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
          <Text position={[0, 0.045, -0.27]} fontSize={0.04} color="#f8fafc" fontWeight="bold" anchorX="center">
            CAWAN TUANG
          </Text>
        </group>

        {/* Recessed Riser / Feeder Cavity (Lubang Penambah) */}
        <group position={[0.45, 0.136, 0]}>
          {/* Crisp Cut Sand Edge Shadow Ring around Hole Rim */}
          <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.147, 0.163, 28]} />
            <meshStandardMaterial color="#332a21" roughness={0.98} metalness={0.02} />
          </mesh>
          {/* Upper Beveled Riser Rim Inner Wall */}
          <mesh position={[0, -0.0275, 0]}>
            <cylinderGeometry args={[0.15, 0.105, 0.055, 28, 1, true]} />
            <meshStandardMaterial color="#322920" roughness={0.96} metalness={0.03} side={THREE.BackSide} />
          </mesh>
          {/* Deep Cylindrical Riser Vent Shaft Inner Wall */}
          <mesh position={[0, -0.1525, 0]}>
            <cylinderGeometry args={[0.105, 0.094, 0.195, 28, 1, true]} />
            <meshStandardMaterial color="#181410" roughness={0.98} metalness={0.02} side={THREE.BackSide} />
          </mesh>
          {/* Dark Cavity Bottom Floor */}
          <mesh position={[0, -0.248, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.096, 24]} />
            <meshBasicMaterial color="#090807" />
          </mesh>
          {/* Molten Liquid Level Rising Inside Riser */}
          <mesh ref={riserPoolRef} visible={false} position={[0, -0.20, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.142, 24]} />
            <meshStandardMaterial
              color="#fb923c"
              emissive="#ea580c"
              emissiveIntensity={2.8}
              roughness={0.2}
              side={THREE.DoubleSide}
            />
          </mesh>
          <Text position={[0, 0.045, -0.22]} fontSize={0.04} color="#f8fafc" fontWeight="bold" anchorX="center">
            RISER
          </Text>
        </group>

        {/* Interactive 3D Inspection Reticle Hotspot on Top of Sand Mold (Titik 4) */}
        {(!isInspectionMoldDone || activeInspectionScanPoint === 'mold') && !isSingleMoldSolid && (
          <group
            position={[0, 0.24, 0]}
            onClick={(e) => {
              e.stopPropagation();
              trigger3DInspectionScan('mold');
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
              useSimStore
                .getState()
                .setActiveHoverObject('Titik 4: Kesiapan Cetakan Pasir Tunggal (Klik Pindai)');
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
              useSimStore.getState().setActiveHoverObject(null);
            }}
          >
            <mesh ref={moldScanRingRef} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.16, 0.21, 28]} />
              <meshBasicMaterial
                color={
                  isInspectionMoldDone
                    ? '#22c55e'
                    : activeInspectionScanPoint === 'mold'
                    ? '#38bdf8'
                    : '#facc15'
                }
                side={THREE.DoubleSide}
              />
            </mesh>
            {activeInspectionScanPoint === 'mold' && (
              <mesh position={[0, 0.20, 0]}>
                <cylinderGeometry args={[0.04, 0.24, 0.40, 20, 1, true]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.4} side={THREE.DoubleSide} />
              </mesh>
            )}
            <Text
              position={[0, 0.16, 0]}
              fontSize={0.042}
              color={isInspectionMoldDone ? '#4ade80' : '#fef08a'}
              anchorX="center"
              fontWeight="bold"
            >
              {isInspectionMoldDone
                ? '✓ 4. CETAKAN PASIR: SIAP TUANG'
                : activeInspectionScanPoint === 'mold'
                ? 'MEMINDAI RONGGA & CAWAN TUANG...'
                : '[4] KLIK PINDAI CETAKAN PASIR'}
            </Text>
          </group>
        )}
      </group>

      {/* 4. Finished Solid Cast Product (Visible when solid after cope lifts) */}
      <group ref={solidObjectRef} visible={false} position={[0, 0.22, 0]}>
        {isFC ? (
          /* PRODUK CORAN A: IMPELLER POMPA SENTRIFUGAL (FC 250) */
          <group>
            {/* Center Boss / Hub */}
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.12, 0.14, 0.24, 32]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
            {/* Shaft Bore */}
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.26, 24]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {/* Back Shroud Disc */}
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.55, 0.55, 0.04, 36]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
            {/* 6 Curved Impeller Vanes */}
            {[...Array(6)].map((_, vi) => {
              const ang = (vi * Math.PI) / 3;
              return (
                <group key={`vane-${vi}`} rotation={[0, ang, 0]}>
                  <mesh position={[0.30, 0.09, 0.05]} rotation={[0, 0.35, 0]}>
                    <boxGeometry args={[0.35, 0.14, 0.025]} />
                    <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
                  </mesh>
                </group>
              );
            })}
            {/* Front Shroud Ring */}
            <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.42, 0.035, 16, 36]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
          </group>
        ) : (
          /* PRODUK CORAN B: RODA GIGI TRANSMISI (FCD 500) */
          <group>
            {/* Gear Hub */}
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.24, 32]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
            {/* Keyway center hole */}
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.26, 24]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {/* Gear Web Disc */}
            <mesh position={[0, 0.10, 0]}>
              <cylinderGeometry args={[0.50, 0.50, 0.08, 36]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
            {/* Outer Rim */}
            <mesh position={[0, 0.10, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.54, 0.05, 16, 40]} />
              <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
            {/* 16 External Gear Teeth */}
            {[...Array(16)].map((_, ti) => {
              const ang = (ti * Math.PI) / 8;
              return (
                <mesh
                  key={`gear-tooth-${ti}`}
                  position={[Math.cos(ang) * 0.58, 0.10, Math.sin(ang) * 0.58]}
                  rotation={[0, -ang, 0]}
                >
                  <boxGeometry args={[0.07, 0.18, 0.045]} />
                  <meshStandardMaterial {...castSteelMat} emissive="#f97316" emissiveIntensity={0.5} />
                </mesh>
              );
            })}
          </group>
        )}

        {/* Product Inspection Label */}
        <Text
          position={[0, 0.45, 0]}
          fontSize={0.06}
          color="#38bdf8"
          fontWeight="bold"
          anchorX="center"
          anchorY="middle"
        >
          {productTitle}
        </Text>
      </group>

      {/* 5. Incandescent Molten Light */}
      <pointLight
        ref={moldLightRef}
        position={[0, 0.45, 0]}
        color="#fb923c"
        distance={2.5}
        decay={2}
        intensity={0}
      />

      {/* 6. Pig Mold (Cetakan Sisa Tuang Logam dengan Rongga Bak Cekung Asli) */}
      <group position={[-1.5, 0, 0]}>
        {/* Solid Cast-Iron Base Plate */}
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[0.90, 0.05, 0.60]} />
          <meshStandardMaterial {...pigIronMat} />
        </mesh>
        {/* 4 Cast-Iron Perimeter Trough Walls forming a real open-top recessed cavity */}
        <mesh position={[0, 0.105, 0.26]}>
          <boxGeometry args={[0.90, 0.11, 0.08]} />
          <meshStandardMaterial {...pigIronMat} />
        </mesh>
        <mesh position={[0, 0.105, -0.26]}>
          <boxGeometry args={[0.90, 0.11, 0.08]} />
          <meshStandardMaterial {...pigIronMat} />
        </mesh>
        <mesh position={[-0.41, 0.105, 0]}>
          <boxGeometry args={[0.08, 0.11, 0.44]} />
          <meshStandardMaterial {...pigIronMat} />
        </mesh>
        <mesh position={[0.41, 0.105, 0]}>
          <boxGeometry args={[0.08, 0.11, 0.44]} />
          <meshStandardMaterial {...pigIronMat} />
        </mesh>
        {/* Dark Shadowed Inner Trough Floor & Inner Wall Shading */}
        <mesh position={[0, 0.051, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.74, 0.44]} />
          <meshStandardMaterial color="#111114" roughness={0.9} metalness={0.3} />
        </mesh>
        {/* Pig Mold Liquid Rising Inside Recessed Trough */}
        <mesh
          ref={pigMoltenPoolRef}
          visible={false}
          position={[0, 0.055, 0]}
          scale={[1, 0.05, 1]}
        >
          <boxGeometry args={[0.72, 0.084, 0.42]} />
          <meshStandardMaterial
            color="#fb923c"
            emissive="#ea580c"
            emissiveIntensity={1.8}
            roughness={0.3}
          />
        </mesh>
        <Text
          position={[0, 0.22, -0.26]}
          fontSize={0.035}
          color="#cbd5e1"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          PIG MOLD (SISA LOGAM)
        </Text>
      </group>
    </group>
  );
};
