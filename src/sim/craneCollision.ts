/**
 * Physical 3D AABB Collision Engine for Overhead Crane & Transfer Pouring Ladle.
 *
 * Ensures the suspended ladle, handwheel, bail stanchions, pulley block, and crane trolley
 * cannot penetrate any machinery, stairs, platform deck, control consoles, tool pegboard,
 * sand mold flasks, or boundary rails in the foundry workshop.
 */

export interface CraneObstacleAABB {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface CraneTravelBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Physical envelope of the PouringLadle assembly relative to `cranePosition = [cx, cy, cz]`:
 * - Left extent: Handwheel & gearbox protrude on `-X` out to `-0.66m`
 * - Right extent: Right bail stanchion & trunnion boss protrude on `+X` out to `+0.50m`
 * - Bottom extent: Refractory bottom plate rests at `cy + 0.00m`
 * - Top extent: Traveling 10T pulley block top reaches `cy + 1.80m`
 * - Rear extent: Cylindrical drum rear shell reaches `-0.40m`
 * - Front extent: Flared pouring spout beak reaches `+0.45m`
 */
export const LADLE_LOCAL_EXTENTS = {
  minX: -0.66,
  maxX: 0.50,
  minY: 0.0,
  maxY: 1.80,
  minZ: -0.40,
  maxZ: 0.45,
} as const;

/**
 * Exact 3D AABB obstacles matching the actual coordinates and dimensions of every physical
 * component in `MainScene.tsx`, `FurnaceMeltingPlatform.tsx`, `ToolWorkbenchStation.tsx`,
 * `TiltControlBox.tsx`, `CraneRemoteStation.tsx`, `PowerCabinet.tsx`, `SingleSandMold.tsx`,
 * and `RawMaterialDepot.tsx`.
 *
 * Verified clearances:
 * - Ladle Standby Parking `[4.0, 0.0, 0.0]` -> envelope `X:[3.34..4.50], Z:[-0.40..0.45]` (100% clear)
 * - Furnace Tapping Position `[0.0, 0.0, 1.16]` -> envelope `Z:[0.76..1.61]`, furnace spout ends at `Z=0.73` (100% clear)
 * - Sand Mold Pouring `[2.2, >=0.62, 4.8]` -> once hoisted to `Y >= 0.62m`, ladle passes cleanly above the `0.60m` tall mold flask!
 */
export const CRANE_OBSTACLES: readonly CraneObstacleAABB[] = [
  // 1. GW Tilting Induction Furnace Body & Concrete Plinths at [0, 0, 0]
  {
    id: 'induction-furnace',
    label: 'Bodi Tungku Induksi',
    minX: -1.12,
    maxX: 1.12,
    minY: 0.0,
    maxY: 2.05,
    minZ: -0.74,
    maxZ: 0.72,
  },
  // 2. Elevated Melting Platform Deck & Guardrails behind/left of Furnace
  {
    id: 'platform-main-deck',
    label: 'Dek Platform & Pagar Atas',
    minX: -1.66,
    maxX: 2.20,
    minY: 0.0,
    maxY: 3.15,
    minZ: -1.90,
    maxZ: -0.86,
  },
  {
    id: 'platform-left-wing',
    label: 'Sayap Kiri Platform Tanur',
    minX: -1.66,
    maxX: -0.82,
    minY: 0.0,
    maxY: 3.05,
    minZ: -0.90,
    maxZ: 0.24,
  },
  // 3. 9-Step Steel Access Stairway & Yellow Handrails (X: 1.43..2.17, Z: -0.90..0.64)
  {
    id: 'access-stairs',
    label: 'Tangga Akses Platform',
    minX: 1.42,
    maxX: 2.18,
    minY: 0.0,
    maxY: 2.98,
    minZ: -0.90,
    maxZ: 0.64,
  },
  // 4. Orange GW-IF Power Supply Cabinet at [-2.40, 0, 0.0] (1.25m x 1.90m x 0.85m)
  {
    id: 'power-cabinet',
    label: 'Kabinet Daya Oranye GW-IF',
    minX: -3.05,
    maxX: -1.75,
    minY: 0.0,
    maxY: 1.95,
    minZ: -0.46,
    maxZ: 0.46,
  },
  // 5. Water-Cooled Flexible Power Cables between Cabinet & Furnace
  {
    id: 'water-cables',
    label: 'Kabel Pendingin Air Tanur',
    minX: -1.78,
    maxX: -1.08,
    minY: 0.0,
    maxY: 1.45,
    minZ: -0.25,
    maxZ: 0.25,
  },
  // 6. White Hydraulic Tilt Control Box & Docked COB-61 Pendant at [2.40, 0, 0.80]
  {
    id: 'tilt-control-box',
    label: 'Box Putih Konsol Hidrolik',
    minX: 2.18,
    maxX: 2.74,
    minY: 0.0,
    maxY: 1.22,
    minZ: 0.66,
    maxZ: 0.96,
  },
  // 7. Wireless Crane Remote Docking Pedestal at [2.90, 1.15, 0.80]
  {
    id: 'crane-remote-stand',
    label: 'Tiang Holster Remot Crane',
    minX: 2.75,
    maxX: 3.06,
    minY: 0.0,
    maxY: 1.38,
    minZ: 0.66,
    maxZ: 0.96,
  },
  // 8. Tool Pegboard Stand at [2.65, 0, -0.22] rotated +90 deg Y (spans Z: -0.82..+0.38)
  {
    id: 'tool-pegboard',
    label: 'Panel Gantungan Perkakas',
    minX: 2.40,
    maxX: 2.90,
    minY: 0.0,
    maxY: 1.90,
    minZ: -0.82,
    maxZ: 0.38,
  },
  // 9. Blue Drosan Coagulant Bucket beside Pegboard (World ~[2.70, 0, -1.08])
  {
    id: 'coagulant-bucket',
    label: 'Ember Koagulan Drosan',
    minX: 2.48,
    maxX: 2.92,
    minY: 0.0,
    maxY: 0.56,
    minZ: -1.28,
    maxZ: -0.86,
  },
  // 10. Single Sand Mold Flask at [2.2, 0, 4.8] (1.80m x 0.58m x 1.60m -> hoist Y >= 0.62m to pass above!)
  {
    id: 'single-sand-mold',
    label: 'Cetakan Pasir Tunggal',
    minX: 1.28,
    maxX: 3.12,
    minY: 0.0,
    maxY: 0.60,
    minZ: 3.98,
    maxZ: 5.62,
  },
  // 11. Pig Mold (Cetakan Sisa Logam) beside Sand Mold at [3.7, 0, 4.8] (0.90m x 0.18m x 0.60m)
  {
    id: 'pig-mold',
    label: 'Cetakan Sisa Logam (Pig Mold)',
    minX: 3.24,
    maxX: 4.16,
    minY: 0.0,
    maxY: 0.22,
    minZ: 4.48,
    maxZ: 5.12,
  },
  // 12. Raw Material Depot Bunkers, Scale & Alloy Pallets on Left Aisle (X <= -8.65m)
  {
    id: 'raw-material-depot',
    label: 'Depo Bahan Baku & Timbangan',
    minX: -12.0,
    maxX: -8.65,
    minY: 0.0,
    maxY: 2.60,
    minZ: -8.0,
    maxZ: 9.4,
  },
  // 13. PPE Rack, Document Desk & Utility Switch Boxes along Back/Left Corner
  {
    id: 'ppe-corner-rack',
    label: 'Rak Pojok APD & Meja Dokumen',
    minX: -12.0,
    maxX: -9.85,
    minY: 0.0,
    maxY: 2.60,
    minZ: -12.0,
    maxZ: -8.85,
  },
  {
    id: 'wall-utility-boxes',
    label: 'Panel Saklar Utilitas Dinding',
    minX: -9.40,
    maxX: -6.30,
    minY: 0.0,
    maxY: 2.25,
    minZ: -12.0,
    maxZ: -11.35,
  },
];

/**
 * Returns allowed travel bounds for `cranePosition` based on runway rail geometry
 * so neither the trolley nor the suspended ladle ever leaves the overhead crane rails.
 */
export function getCraneTravelBounds(isLiteMode: boolean): CraneTravelBounds {
  if (isLiteMode) {
    // Lite mode rails: leftRailX = -4.2, rightRailX = 9.2, runwayLength = 14.0 (Z: -7.0..+7.0)
    return {
      minX: -3.45,
      maxX: 8.55,
      minY: 0.0,
      maxY: 3.75,
      minZ: -6.45,
      maxZ: 6.45,
    };
  }
  // Ultra mode rails: leftRailX = -11.0, rightRailX = 11.0, runwayLength = 23.0
  return {
    minX: -9.5,
    maxX: 9.5,
    minY: 0.0,
    maxY: 3.75,
    minZ: -9.5,
    maxZ: 9.5,
  };
}

function getOverlappingObstacle(
  cx: number,
  cy: number,
  cz: number,
  obstacles: readonly CraneObstacleAABB[],
  ignoreIds?: ReadonlySet<string>
): CraneObstacleAABB | null {
  const lMinX = cx + LADLE_LOCAL_EXTENTS.minX;
  const lMaxX = cx + LADLE_LOCAL_EXTENTS.maxX;
  const lMinY = cy + LADLE_LOCAL_EXTENTS.minY;
  const lMaxY = cy + LADLE_LOCAL_EXTENTS.maxY;
  const lMinZ = cz + LADLE_LOCAL_EXTENTS.minZ;
  const lMaxZ = cz + LADLE_LOCAL_EXTENTS.maxZ;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (ignoreIds && ignoreIds.has(obs.id)) continue;
    if (
      lMaxX > obs.minX &&
      lMinX < obs.maxX &&
      lMaxY > obs.minY &&
      lMinY < obs.maxY &&
      lMaxZ > obs.minZ &&
      lMinZ < obs.maxZ
    ) {
      return obs;
    }
  }
  return null;
}

export interface CraneCollisionResult {
  position: [number, number, number];
  blockedObstacle: CraneObstacleAABB | null;
  blockedAxis: 'x' | 'y' | 'z' | null;
  hitBoundary: boolean;
}

const EPS = 0.002;

/**
 * Resolves desired crane movement `[fromX, fromY, fromZ] -> [toX, toY, toZ]` axis-by-axis (`Y`, then `X`, then `Z`)
 * so the ladle slides smoothly along obstacle faces and lands cleanly on top of surfaces without clipping inside.
 */
export function resolveCraneMovement(
  fromPos: readonly [number, number, number],
  toPos: readonly [number, number, number],
  isLiteMode = false,
  obstacles: readonly CraneObstacleAABB[] = CRANE_OBSTACLES
): CraneCollisionResult {
  const bounds = getCraneTravelBounds(isLiteMode);

  // If starting position already overlaps an obstacle (e.g. legacy test teleport), ignore only that specific
  // obstacle until the ladle moves clear of it so it never gets permanently wedged.
  let initiallyOverlapping: Set<string> | undefined;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (
      fromPos[0] + LADLE_LOCAL_EXTENTS.maxX > obs.minX &&
      fromPos[0] + LADLE_LOCAL_EXTENTS.minX < obs.maxX &&
      fromPos[1] + LADLE_LOCAL_EXTENTS.maxY > obs.minY &&
      fromPos[1] + LADLE_LOCAL_EXTENTS.minY < obs.maxY &&
      fromPos[2] + LADLE_LOCAL_EXTENTS.maxZ > obs.minZ &&
      fromPos[2] + LADLE_LOCAL_EXTENTS.minZ < obs.maxZ
    ) {
      if (!initiallyOverlapping) initiallyOverlapping = new Set();
      initiallyOverlapping.add(obs.id);
    }
  }

  let rx = Math.max(bounds.minX, Math.min(bounds.maxX, fromPos[0]));
  let ry = Math.max(bounds.minY, Math.min(bounds.maxY, fromPos[1]));
  let rz = Math.max(bounds.minZ, Math.min(bounds.maxZ, fromPos[2]));

  const clampedX = Math.max(bounds.minX, Math.min(bounds.maxX, toPos[0]));
  const clampedY = Math.max(bounds.minY, Math.min(bounds.maxY, toPos[1]));
  const clampedZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, toPos[2]));

  const hitBoundary =
    (Math.abs(toPos[0] - clampedX) > 1e-4 && Math.abs(toPos[0] - fromPos[0]) > 1e-5) ||
    (Math.abs(toPos[2] - clampedZ) > 1e-4 && Math.abs(toPos[2] - fromPos[2]) > 1e-5);

  let blockedObstacle: CraneObstacleAABB | null = null;
  let blockedAxis: 'x' | 'y' | 'z' | null = null;

  // 1. Resolve Y (Hoist Up / Down) first so lifting immediately frees horizontal travel
  if (Math.abs(clampedY - ry) > 1e-6) {
    let targetY = clampedY;
    const movingUp = targetY > ry;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (initiallyOverlapping && initiallyOverlapping.has(obs.id)) continue;
      const xOverlap = rx + LADLE_LOCAL_EXTENTS.maxX > obs.minX && rx + LADLE_LOCAL_EXTENTS.minX < obs.maxX;
      const zOverlap = rz + LADLE_LOCAL_EXTENTS.maxZ > obs.minZ && rz + LADLE_LOCAL_EXTENTS.minZ < obs.maxZ;
      if (!xOverlap || !zOverlap) continue;

      if (movingUp) {
        const stopY = obs.minY - LADLE_LOCAL_EXTENTS.maxY - EPS;
        if (ry <= stopY + EPS * 2 && targetY > stopY) {
          targetY = Math.max(ry, stopY);
          blockedObstacle = obs;
          blockedAxis = 'y';
        }
      } else {
        const stopY = obs.maxY - LADLE_LOCAL_EXTENTS.minY + EPS;
        if (ry >= stopY - EPS * 2 && targetY < stopY) {
          targetY = Math.min(ry, stopY);
          blockedObstacle = obs;
          blockedAxis = 'y';
        }
      }
    }
    if (!getOverlappingObstacle(rx, targetY, rz, obstacles, initiallyOverlapping)) {
      ry = targetY;
    }
  }

  // 2. Resolve X (Trolley Left / Right) across ALL obstacles to stop at the NEAREST surface
  if (Math.abs(clampedX - rx) > 1e-6) {
    let targetX = clampedX;
    const movingRight = targetX > rx;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (initiallyOverlapping && initiallyOverlapping.has(obs.id)) continue;
      const yOverlap = ry + LADLE_LOCAL_EXTENTS.maxY > obs.minY && ry + LADLE_LOCAL_EXTENTS.minY < obs.maxY;
      const zOverlap = rz + LADLE_LOCAL_EXTENTS.maxZ > obs.minZ && rz + LADLE_LOCAL_EXTENTS.minZ < obs.maxZ;
      if (!yOverlap || !zOverlap) continue;

      if (movingRight) {
        const stopX = obs.minX - LADLE_LOCAL_EXTENTS.maxX - EPS;
        if (rx <= stopX + EPS * 2 && targetX > stopX) {
          targetX = Math.max(rx, stopX);
          blockedObstacle = obs;
          blockedAxis = 'x';
        }
      } else {
        const stopX = obs.maxX - LADLE_LOCAL_EXTENTS.minX + EPS;
        if (rx >= stopX - EPS * 2 && targetX < stopX) {
          targetX = Math.min(rx, stopX);
          blockedObstacle = obs;
          blockedAxis = 'x';
        }
      }
    }
    if (!getOverlappingObstacle(targetX, ry, rz, obstacles, initiallyOverlapping)) {
      rx = targetX;
    }
  }

  // 3. Resolve Z (Bridge Forward / Reverse) across ALL obstacles to stop at the NEAREST surface
  if (Math.abs(clampedZ - rz) > 1e-6) {
    let targetZ = clampedZ;
    const movingFwd = targetZ > rz;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (initiallyOverlapping && initiallyOverlapping.has(obs.id)) continue;
      const xOverlap = rx + LADLE_LOCAL_EXTENTS.maxX > obs.minX && rx + LADLE_LOCAL_EXTENTS.minX < obs.maxX;
      const yOverlap = ry + LADLE_LOCAL_EXTENTS.maxY > obs.minY && ry + LADLE_LOCAL_EXTENTS.minY < obs.maxY;
      if (!xOverlap || !yOverlap) continue;

      if (movingFwd) {
        const stopZ = obs.minZ - LADLE_LOCAL_EXTENTS.maxZ - EPS;
        if (rz <= stopZ + EPS * 2 && targetZ > stopZ) {
          targetZ = Math.max(rz, stopZ);
          blockedObstacle = obs;
          blockedAxis = 'z';
        }
      } else {
        const stopZ = obs.maxZ - LADLE_LOCAL_EXTENTS.minZ + EPS;
        if (rz >= stopZ - EPS * 2 && targetZ < stopZ) {
          targetZ = Math.min(rz, stopZ);
          blockedObstacle = obs;
          blockedAxis = 'z';
        }
      }
    }
    if (!getOverlappingObstacle(rx, ry, targetZ, obstacles, initiallyOverlapping)) {
      rz = targetZ;
    }
  }

  return {
    position: [rx, ry, rz],
    blockedObstacle,
    blockedAxis,
    hitBoundary,
  };
}
