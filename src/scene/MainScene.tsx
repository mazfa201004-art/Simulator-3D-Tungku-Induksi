import React, { useState, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { SimulationDriver } from './SimulationDriver';
import { EnvironmentScene } from './EnvironmentScene';
import { PowerCabinet } from './machine/PowerCabinet';
import { IndustrialFurnace } from './machine/IndustrialFurnace';
import { PouringLadle } from './machine/PouringLadle';
import { IngotCastingMold } from './machine/IngotCastingMold';
import { SingleSandMold } from './machine/SingleSandMold';
import { OverheadFactoryCrane } from './machine/OverheadFactoryCrane';
import { TiltControlBox } from './machine/TiltControlBox';
import { ConnectedWaterCables } from './machine/ConnectedWaterCables';
import { FurnaceMeltingPlatform } from './machine/FurnaceMeltingPlatform';
import { ThermocoupleLance } from './machine/ThermocoupleLance';
import { ToolWorkbenchStation } from './machine/ToolWorkbenchStation';
import { HandheldSkimmerAndShovel } from './machine/HandheldSkimmerAndShovel';
import { HandheldFireExtinguisher } from './props/HandheldFireExtinguisher';
import { CraneRemoteStation } from './props/CraneRemoteStation';
import { HeatHaze } from './fx/HeatHaze';
import { CameraRig } from './camera/CameraRig';
import { Effects } from './fx/Effects';
import { inductionAudio } from './fx/InductionAudio';
import { useSimStore } from '../store/useSimStore';
import { getBlackbodyColor } from '../sim/blackbody';
import { resolveCraneMovement } from '../sim/craneCollision';

interface MainSceneProps {
  enableBloom?: boolean;
}

const MemoEnvironmentScene = React.memo(EnvironmentScene);
const MemoPowerCabinet = React.memo(PowerCabinet);
const MemoIndustrialFurnace = React.memo(IndustrialFurnace);
const MemoPouringLadle = React.memo(PouringLadle);
const MemoSingleSandMold = React.memo(SingleSandMold);
const MemoOverheadFactoryCrane = React.memo(OverheadFactoryCrane);
const MemoTiltControlBox = React.memo(TiltControlBox);
const MemoConnectedWaterCables = React.memo(ConnectedWaterCables);
const MemoFurnaceMeltingPlatform = React.memo(FurnaceMeltingPlatform);
const MemoThermocoupleLance = React.memo(ThermocoupleLance);
const MemoToolWorkbenchStation = React.memo(ToolWorkbenchStation);
const MemoHandheldSkimmerAndShovel = React.memo(HandheldSkimmerAndShovel);
const MemoHandheldFireExtinguisher = React.memo(HandheldFireExtinguisher);
const MemoCraneRemoteStation = React.memo(CraneRemoteStation);

const LadleStandbyParkingZone: React.FC = React.memo(() => {
  const isLadleAtStandby = useSimStore(
    (s) => Math.hypot(s.cranePosition[0] - 4.0, s.cranePosition[2] - 0.0) <= 1.25
  );
  const isMoldFull = useSimStore((s) => s.singleMoldFillLevel >= 0.90);

  return (
    <group position={[4.0, 0.003, 0.0]} name="ENV_LadleStandbyParkingZone">
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshStandardMaterial
          color={isLadleAtStandby ? '#064e3b' : isMoldFull ? '#422006' : '#0f172a'}
          roughness={0.9}
        />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.76, 0.84, 4]} />
        <meshBasicMaterial
          color={isLadleAtStandby ? '#22c55e' : isMoldFull ? '#facc15' : '#eab308'}
        />
      </mesh>
      <Text
        position={[0, 0.005, 0.62]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.075}
        color={isLadleAtStandby ? '#4ade80' : '#fde047'}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {isLadleAtStandby
          ? '✓ POSISI SEMULA LADEL (STANDBY)'
          : 'POSISI SEMULA LADEL (STANDBY [X: 4.0m, Z: 0.0m])'}
      </Text>
    </group>
  );
});

/**
 * Main 3D scene containing the induction furnace, platform, crane, and molds.
 */
export const MainScene: React.FC<MainSceneProps> = ({ enableBloom = true }) => {
  const [isDraggingKnob, setIsDraggingKnob] = useState(false);
  const pouringTarget = useSimStore((s) => s.pouringTarget);
  const performanceProfile = useSimStore((s) => s.performanceProfile);
  const isLiteMode = performanceProfile === 'lite';

  const currentCranePos = useRef(new THREE.Vector3(...useSimStore.getState().cranePosition));
  const lastCraneSyncTimeRef = useRef(0);
  const wasCraneMovingRef = useRef(false);
  const lastCollisionClankMsRef = useRef(0);

  const moltenLightRef = useRef<THREE.PointLight>(null);
  const floorLightRef = useRef<THREE.PointLight>(null);

  useFrame((rootState, delta) => {
    const safeDelta = Math.min(delta, 0.05);
    const state = useSimStore.getState();
    const { craneDestination, craneTargetPosition, craneMoveDirs, sim, isPouringStreamActive } = state;
    const liteActive = state.performanceProfile === 'lite';

    let isMoving = false;
    const fromTuple: [number, number, number] = [
      currentCranePos.current.x,
      currentCranePos.current.y,
      currentCranePos.current.z,
    ];

    if (craneDestination === 'manual') {
      const horizontalSpeed = 1.5; // m/s (preserved per user preference)
      const hoistSpeed = 1.0; // m/s
      const isTryingToMove = craneMoveDirs.x !== 0 || craneMoveDirs.y !== 0 || craneMoveDirs.z !== 0;

      if (isTryingToMove) {
        const desiredPos: [number, number, number] = [
          fromTuple[0] + craneMoveDirs.x * horizontalSpeed * safeDelta,
          fromTuple[1] + craneMoveDirs.y * hoistSpeed * safeDelta,
          fromTuple[2] + craneMoveDirs.z * horizontalSpeed * safeDelta,
        ];

        const resolved = resolveCraneMovement(fromTuple, desiredPos, liteActive);
        const [rx, ry, rz] = resolved.position;

        if (
          Math.abs(rx - fromTuple[0]) > 1e-5 ||
          Math.abs(ry - fromTuple[1]) > 1e-5 ||
          Math.abs(rz - fromTuple[2]) > 1e-5
        ) {
          isMoving = true;
          currentCranePos.current.set(rx, ry, rz);
        }

        state.craneTargetPosition = [rx, ry, rz];

        if (resolved.blockedObstacle) {
          const obs = resolved.blockedObstacle;
          const hint =
            resolved.blockedAxis === 'y'
              ? 'Batas atas objek tercapai (Geser arah mendatar)'
              : currentCranePos.current.y + 0.02 < obs.maxY && obs.maxY <= 3.65
              ? `Angkat HOIST UP (Y >= ${(obs.maxY + 0.02).toFixed(2)}m) atau putari objek`
              : 'Putari objek menggunakan TROLLEY / BRIDGE';
          state.setCraneCollisionWarning(`TERTAHAN: ${obs.label} (${hint})`);

          const nowMs = performance.now();
          if (nowMs - lastCollisionClankMsRef.current >= 480) {
            lastCollisionClankMsRef.current = nowMs;
            inductionAudio.playClank();
            inductionAudio.vibrate(25);
          }
        } else if (resolved.hitBoundary) {
          state.setCraneCollisionWarning('BATAS REL CRANE TERCAPAI');
          const nowMs = performance.now();
          if (nowMs - lastCollisionClankMsRef.current >= 480) {
            lastCollisionClankMsRef.current = nowMs;
            inductionAudio.playClank();
          }
        } else if (state.craneCollisionWarning !== null) {
          state.setCraneCollisionWarning(null);
        }
      } else if (state.craneCollisionWarning !== null) {
        state.setCraneCollisionWarning(null);
      }
    } else {
      const craneLerpAlpha = Math.min(1, safeDelta * 3.5);
      const desiredPos: [number, number, number] = [
        THREE.MathUtils.lerp(fromTuple[0], craneTargetPosition[0], craneLerpAlpha),
        THREE.MathUtils.lerp(fromTuple[1], craneTargetPosition[1], craneLerpAlpha),
        THREE.MathUtils.lerp(fromTuple[2], craneTargetPosition[2], craneLerpAlpha),
      ];
      const resolved = resolveCraneMovement(fromTuple, desiredPos, liteActive);
      const [nx, ny, nz] = resolved.position;
      if (
        Math.abs(nx - fromTuple[0]) > 0.001 ||
        Math.abs(ny - fromTuple[1]) > 0.001 ||
        Math.abs(nz - fromTuple[2]) > 0.001
      ) {
        isMoving = true;
        currentCranePos.current.set(nx, ny, nz);
      }
      if (state.craneCollisionWarning !== null && !resolved.blockedObstacle) {
        state.setCraneCollisionWarning(null);
      }
    }

    // Throttle React store cranePosition sync (~5-6 Hz or on release) while 3D crane/ladle read ref at full 60 FPS
    const nowSec = rootState.clock.elapsedTime;
    const currStorePos = state.cranePosition;
    const movedDistSq =
      (currStorePos[0] - currentCranePos.current.x) ** 2 +
      (currStorePos[1] - currentCranePos.current.y) ** 2 +
      (currStorePos[2] - currentCranePos.current.z) ** 2;
    const justStopped = wasCraneMovingRef.current && !isMoving && movedDistSq > 0.0004;
    wasCraneMovingRef.current = isMoving;

    if (justStopped || (movedDistSq >= 0.06 && nowSec - lastCraneSyncTimeRef.current >= 0.16)) {
      lastCraneSyncTimeRef.current = nowSec;
      state.setCranePosition([currentCranePos.current.x, currentCranePos.current.y, currentCranePos.current.z]);
    }

    const glow = getBlackbodyColor(sim.temperatureC);

    if (moltenLightRef.current) {
      if (sim.temperatureC >= 450) {
        moltenLightRef.current.visible = true;
        moltenLightRef.current.color.setRGB(glow.r, glow.g, glow.b);
        moltenLightRef.current.intensity = Math.min(1.4, glow.emissiveIntensity * 0.8);
      } else {
        moltenLightRef.current.visible = false;
      }
    }

    if (floorLightRef.current) {
      const isLadleReceiving =
        Math.hypot(currentCranePos.current.x - 0.0, currentCranePos.current.z - 1.16) <= 1.85 &&
        currentCranePos.current.y <= 2.8;

      // Only illuminate the floor when metal actually pours onto the floor (i.e. ladle is not catching it)
      if (isPouringStreamActive && !isLadleReceiving && sim.temperatureC >= 450) {
        floorLightRef.current.visible = true;
        floorLightRef.current.color.setRGB(glow.r, glow.g, glow.b);
        floorLightRef.current.intensity = Math.min(1.1, glow.emissiveIntensity * 0.65);
      } else {
        floorLightRef.current.visible = false;
      }
    }
  });

  return (
    <>
      {/* Simulation Physics Driver */}
      <SimulationDriver />

      {/* Free Pan & Orbit Camera Rig */}
      <CameraRig isDraggingKnob={isDraggingKnob} />

      {/* Factory Environment */}
      <MemoEnvironmentScene isLiteMode={isLiteMode} />

      {/* Incandescent Dynamic Light inside Furnace Crucible */}
      <pointLight
        ref={moltenLightRef}
        position={[0, 1.20, 0]}
        distance={2.2}
        decay={2}
        intensity={0}
      />

      {/* Incandescent Dynamic Light on Pouring Floor Impact */}
      <pointLight
        ref={floorLightRef}
        position={[0, 0.40, 0.88]}
        distance={1.8}
        decay={2}
        intensity={0}
      />


      {/* 2. ELEVATED FURNACE MELTING PLATFORM DECK & OBSERVATION VIEW */}
      <MemoFurnaceMeltingPlatform position={[0, 0, 0]} />

      {/* 3. MELT SHOP IMMERSION THERMOCOUPLE LANCE */}
      <MemoThermocoupleLance position={[0, 0, 0]} />

      {/* 3A. TOOL WORKBENCH STATION & COAGULANT BUCKET (Beside stairs, behind crane remote stand, outside platform deck) */}
      <MemoToolWorkbenchStation position={[2.65, 0, -0.22]} rotation={[0, Math.PI / 2, 0]} />

      {/* 3B. HANDHELD OPERATOR FIRE EXTINGUISHER (APAR) VIEWMODEL */}
      <MemoHandheldFireExtinguisher />

      {/* 3C. HANDHELD FOUNDRY TOOL VIEWMODELS (Coagulant Shovel & Deslagging Skimmer) */}
      <MemoHandheldSkimmerAndShovel />

      {/* 6. INTERMEDIATE FREQUENCY POWER CABINET (Orange Doors, Left Side - Squared to Grid) */}
      <MemoPowerCabinet
        position={[-2.40, 0, 0.0]}
        rotation={[0, 0, 0]}
        onDragStateChange={setIsDraggingKnob}
      />

      {/* 7. REALISTIC WATER-COOLED CABLES (Directly emerging through yellow plate holes) */}
      <MemoConnectedWaterCables
        gland1Pos={[-1.767, 0.58, 0.055]}
        gland2Pos={[-1.767, 0.58, -0.055]}
        furnacePivotPos={[0.0, 1.39, 0.0]}
      />

      {/* 8. CENTERPIECE: GW TILTING INDUCTION SMELTING FURNACE WITH GREEN MOTOR */}
      <MemoIndustrialFurnace position={[0, 0, 0]} />

      {/* 9. OVERHEAD FACTORY TRAVELING CRANE */}
      <MemoOverheadFactoryCrane cranePosRef={currentCranePos} isLiteMode={isLiteMode} />

      {/* 10. HEAVY CRANE TRANSFER POURING LADLE */}
      <MemoPouringLadle
        ladlePosRef={currentCranePos}
        onDragStateChange={setIsDraggingKnob}
      />

      {/* 10B. LADLE ORIGINAL STANDBY FLOOR PARKING ZONE AT [4.0, 0.003, 0.0] */}
      <LadleStandbyParkingZone />

      {/* 11. SINGLE SAND MOLD (Dipindah ke kanan-depan tungku [X: 2.2m, Z: 4.8m] agar crane efektif 2 sumbu tanpa terlalu dekat) */}
      <group position={[2.8, 0.002, 4.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.2, 2.6]} />
          <meshStandardMaterial color="#1a202c" roughness={0.95} />
        </mesh>
        {[-1.3, 1.3].map((lz, li) => (
          <mesh key={`cast-lane-z-${li}`} position={[0, 0.004, lz]}>
            <boxGeometry args={[4.2, 0.003, 0.08]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </mesh>
        ))}
        {[-2.1, 2.1].map((lx, li) => (
          <mesh key={`cast-lane-x-${li}`} position={[lx, 0.004, 0]}>
            <boxGeometry args={[0.08, 0.003, 2.6]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </mesh>
        ))}
      </group>
      <MemoSingleSandMold position={[2.2, 0, 4.8]} rotation={[0, Math.PI, 0]} />

      {pouringTarget === 'mold' && <IngotCastingMold position={[0, 0, 0.96]} />}

      {/* Thermal Shimmer Heat Haze */}
      {!isLiteMode && <HeatHaze position={[0, 1.70, 0]} />}

      {/* 12. TILT CONTROL BOX */}
      <MemoTiltControlBox position={[2.40, 0, 0.80]} rotation={[0, 0, 0]} />

      {/* 13. PHYSICAL WIRELESS CRANE REMOTE DOCKING STATION */}
      <MemoCraneRemoteStation position={[2.90, 1.15, 0.80]} rotation={[0, 0, 0]} />

      {/* Selective HDR Bloom Postprocessing */}
      <Effects enableBloom={enableBloom} />
    </>
  );
};
