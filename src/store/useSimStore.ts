import { create } from 'zustand';
import {
  SimState,
  SimInputs,
  createInitialSimState,
  stepSimulation,
  mixAlloyBatch,
} from '../sim/engine';
import { ALUMINUM_PROPERTIES, METAL_PRESETS, MetalProperties } from '../sim/materials';
import { SimulationPhase } from '../sim/phase';
import { inductionAudio } from '../scene/fx/InductionAudio';
import {
  JobOrderType,
  JOB_ORDER_PRESETS,
  STORYBOARD_SCENES,
  StoryboardScene,
  calculateStudentScore,
} from '../sim/storyboardData';
import { ApdCategory, APD_GUIDES } from '../sim/apdGuides';
import { DirectObjectGuideId } from '../sim/sopStepGuides';

/**
 * Non-interlock administrative / visual inspection / quality verification steps.
 * If skipped, the user receives a DANGER SOP warning without blocking downstream action,
 * while the skipped step loses its SOP points and prevents 100% SOP graduation until completed.
 */
const SOFT_SKIPPABLE_SOP_STEPS = new Set<number>([2, 3, 4, 11, 15, 16]);

const isHoldingPowerKw = (kw: number): boolean => kw >= 30 && kw <= 40;
const INTERLOCK_TAPPING_PREFIX = 'INTERLOCK TAPPING:';

export type SopStep = StoryboardScene;
export const SOP_STEPS = STORYBOARD_SCENES;
export { JOB_ORDER_PRESETS, calculateStudentScore };

export const ALL_JOB_ORDERS: JobOrderType[] = ['FC_150', 'FC_250', 'FC_300', 'FCD_450', 'FCD_500'];

export const getRandomJobOrder = (): JobOrderType => {
  const idx = Math.floor(Math.random() * ALL_JOB_ORDERS.length);
  return ALL_JOB_ORDERS[idx];
};

export const getMaterialKeyForJob = (job: JobOrderType): string => {
  switch (job) {
    case 'FC_150': return 'fc150';
    case 'FC_250': return 'fc250';
    case 'FC_300': return 'fc300';
    case 'FCD_450': return 'fcd450';
    case 'FCD_500': return 'fcd500';
    default: return 'fc250';
  }
};

export interface HistoryPoint {
  timeSec: number;
  tempC: number;
  meltFraction: number;
  powerFraction: number;
  phase: SimulationPhase;
}

export interface SopViolationAlert {
  id: number;
  missedStepNumber: number;
  missedStepTitle: string;
  attemptedAction: string;
  message: string;
  targetPreset: CameraPreset;
  timestamp: number;
}

export type CameraPreset =
  | 'overview'
  | 'cabinet'
  | 'cabinet-niche'
  | 'furnace'
  | 'ladle'
  | 'control-box'
  | 'mold-gear'
  | 'mold-propeller'
  | 'mold-ingot'
  | 'mold-valve'
  | 'depot'
  | 'ppe-rack'
  | 'utility-panels'
  | 'platform'
  | 'lance';

export type CameraMode = 'orbit' | 'pov';

export type CraneDestination =
  | 'furnace'
  | 'mold-gear'
  | 'mold-propeller'
  | 'mold-ingot'
  | 'mold-valve'
  | 'standby'
  | 'manual';

export const CRANE_PRESET_POSITIONS: Record<Exclude<CraneDestination, 'manual'>, [number, number, number]> = {
  furnace: [0.0, 0, 1.16],
  'mold-ingot': [2.2, 0, 4.8],
  'mold-valve': [2.2, 0, 4.8],
  'mold-gear': [2.2, 0, 4.8],
  'mold-propeller': [2.2, 0, 4.8],
  standby: [4.0, 0, 0.0],
};

export interface HeatRecipe {
  heatNumber: string;        // e.g. "25 E 103"
  targetGrade: string;       // e.g. "SUS 310"
  baseReturnKg: number;      // e.g. 70 kg (Rt)
  baseScrapKg: number;       // e.g. 80 kg (Scrap SUS 310)
  alloyFeCrKg: number;       // e.g. 7.0 kg (FeCr LC)
  alloyNiKg: number;         // e.g. 1.42 kg (Ni)
  fluxCaSiKg: number;        // e.g. 0.6 kg (CaSi)
  alloyFeSiKg?: number;      // e.g. 0.5 kg (FeSi 75)
  carbonKg?: number;         // e.g. 0.15 kg (Recarburizer)
  slagCoagulantKg?: number;  // e.g. 0.5 kg (Slag Remover)
  totalWeightKg?: number;
}

export type PerformanceProfile = 'ultra' | 'lite';

export const DEFAULT_HEAT_RECIPE: HeatRecipe = {
  heatNumber: '25 E 103',
  targetGrade: 'SUS 310',
  baseReturnKg: 70,
  baseScrapKg: 80,
  alloyFeCrKg: 7.0,
  alloyNiKg: 1.42,
  fluxCaSiKg: 0.6,
  totalWeightKg: 159.02,
};

export type OperatorDipZoneReason = 'ready' | 'not_on_platform' | 'not_facing_furnace';

export interface SimStoreState {
  // --- 20-STEP SOP PRACTICUM STATE ---
  // 1. Job Order System
  jobOrder: JobOrderType;
  isJobOrderModalOpen: boolean;
  isJobOrderPinned: boolean;
  setJobOrderModalOpen: (open: boolean) => void;
  pinJobOrderToHud: () => void;
  randomizeJobOrder: () => void;

  // 2. K3 APD System
  isPpeModalOpen: boolean;
  setPpeModalOpen: (open: boolean) => void;
  apdItems: { helmet: boolean; mask: boolean; apron: boolean; gloves: boolean; boots: boolean };
  equippedApdSlots: {
    helmet: number | null;
    mask: boolean;
    apron: number | null;
    gloves: number | null;
    boots: number | null;
  };
  selectedApdPreview: { category: ApdCategory; slotIndex: number } | null;
  apdPreviewAnchor: { x: number; y: number; visible: boolean } | null;
  selectApdPreview: (category: ApdCategory, slotIndex: number) => void;
  clearApdPreview: () => void;
  setApdPreviewAnchor: (anchor: { x: number; y: number; visible: boolean } | null) => void;
  selectedObjectGuide: DirectObjectGuideId | null;
  objectGuideAnchor: { x: number; y: number; visible: boolean } | null;
  selectObjectGuide: (id: DirectObjectGuideId) => void;
  clearObjectGuide: () => void;
  setObjectGuideAnchor: (anchor: { x: number; y: number; visible: boolean } | null) => void;
  interactApdSlot: (
    category: 'helmet' | 'mask' | 'apron' | 'gloves' | 'boots',
    slotIndex: number
  ) => { success: boolean; message?: string; action?: 'equipped' | 'unequipped' | 'blocked' };
  toggleApdItem: (key: 'helmet' | 'mask' | 'apron' | 'gloves' | 'boots') => void;

  // 3. Inspection System
  isInspectionModalOpen: boolean;
  setInspectionModalOpen: (open: boolean) => void;
  inspection: { bottom: boolean; wall: boolean; lip: boolean; mold: boolean };
  verifyInspectionPoint: (point: 'bottom' | 'wall' | 'lip' | 'mold') => void;
  activeInspectionScanPoint: 'bottom' | 'wall' | 'lip' | 'mold' | null;
  trigger3DInspectionScan: (point: 'bottom' | 'wall' | 'lip' | 'mold') => void;
  emergencyVerified: boolean;
  aparVerified: boolean;
  verifyEstopAndApar: () => void;
  isAparModalOpen: boolean;
  activeAparDockId: string | null;
  setAparModalOpen: (open: boolean, dockId?: string) => void;
  verifyEmergencyStopOnly: () => void;
  verifyAparOnly: () => void;

  // 4. Utility & Power Controls
  panelBreakerOn: boolean;
  setPanelBreaker: (on: boolean) => void;
  coolingTowerSwitchOn: boolean;
  setCoolingTowerSwitch: (on: boolean) => void;
  coolingPumpSwitchOn: boolean;
  setCoolingPumpSwitch: (on: boolean) => void;
  waterPressureBar: number;

  bushbar1On: boolean;
  bushbar2On: boolean;
  setBushbar1: (on: boolean) => void;
  setBushbar2: (on: boolean) => void;
  controlPowerKeyOn: boolean;
  setControlPowerKey: (on: boolean) => void;
  ac1On: boolean;
  setAc1: (on: boolean) => void;
  ac2Pressed: boolean;
  pressAc2: () => void;
  potensioKw: number;
  setPotensioKw: (kw: number) => void;
  preheatTimerRemaining: number;
  isPreheatDone: boolean;

  // 5. Formula, Scrap & Charging
  isMeltingJobSheetOpen: boolean;
  setMeltingJobSheetOpen: (open: boolean) => void;
  isScrapSortingModalOpen: boolean;
  setScrapSortingModalOpen: (open: boolean) => void;
  isSequentialChargingModalOpen: boolean;
  setSequentialChargingModalOpen: (open: boolean) => void;
  selectedFormula: JobOrderType | null;
  setSelectedFormula: (formula: JobOrderType) => void;
  isAlloyVerified: boolean;
  verifyAlloyDose: () => void;
  scrapSortedDry: boolean;
  setScrapSortedDry: (dry: boolean) => void;
  chargingStep: number;
  advanceChargingStep: (step: number) => void;

  // 6. Quality & Tapping & Single Sand Mold
  slagCoagulantAdded: boolean;
  addSlagCoagulant: () => void;
  chemSampleVerified: boolean;
  verifyChemSample: () => void;
  ladlePreheatedVerified: boolean;
  verifyLadlePreheated: () => void;
  holdingPowerVerified: boolean;
  fcdReactionActive: boolean;

  singleMoldFillLevel: number;
  pigMoldFillLevel: number;
  isSingleMoldCooling: boolean;
  isSingleMoldSolid: boolean;
  setSingleMoldState: (updates: { isCooling?: boolean; isSolid?: boolean; fillLevel?: number }) => void;
  pourToSingleSandMold: (amount: number) => void;
  pourToPigMold: (amount: number) => void;

  // 7. Shutdown & Time-Lapse & Evaluation
  shutdownPotensioZero: boolean;
  shutdownAc2Off: boolean;
  shutdownBushbarOff: boolean;
  shutdownCoolingTowerOff: boolean;
  shutdownPanelBreakerOff: boolean;
  shutdownCoolingPumpOff: boolean;
  timeLapse5HoursActive: boolean;
  timeLapse5HoursDone: boolean;
  startTimeLapse5Hours: () => void;

  isReportCardOpen: boolean;
  setReportCardOpen: (open: boolean) => void;
  // Performance and Launcher Management
  isAppLaunched: boolean;
  isAboutModalOpen: boolean;
  setAboutModalOpen: (open: boolean) => void;
  isTutorialGuideOpen: boolean;
  setTutorialGuideOpen: (open: boolean) => void;
  performanceProfile: PerformanceProfile;
  setPerformanceProfile: (profile: PerformanceProfile) => void;
  launchSimulation: (profile?: PerformanceProfile) => void;
  setIsAppLaunched: (launched: boolean) => void;

  // Facility Master & Safety Circuit Logic
  transformerBreakerOn: boolean;
  masterPowerOn: boolean;
  emergencyTripped: boolean;

  // Material & Capacity Selection
  materialKey: string;
  selectedMaterial: MetalProperties;

  // User Inputs
  coilOn: boolean;
  powerSetpoint: number;
  timeScale: number;

  // Mechanical Tilting & Pouring State
  tiltAngle: number;
  isTiltingForward: boolean;
  isTiltingBackward: boolean;
  ladleFilledFraction: number;
  isPouringStreamActive: boolean;
  pouringTarget: 'ladle' | 'mold';
  tiltPowerOn: boolean;
  tiltPermit: boolean;
  xrayMode: boolean;

  // Real-time Physics State
  sim: SimState;

  // Mass & Metallurgy Management
  furnaceMetalMassKg: number;
  isColdChargeLoaded: boolean;
  isAlloysAdded: boolean;
  slagMassKg: number;
  isDeslagged: boolean;
  interlockFaultReason: string | null;

  // Temperature & Power History Ring Buffer for 3D Graph
  history: HistoryPoint[];
  lastHistorySampleTime: number;

  // Camera and Audio Diegetic Interaction State
  cameraPreset: CameraPreset;
  cameraMode: CameraMode;
  joystickVector: { x: number; y: number };
  setJoystickVector: (vec: { x: number; y: number }) => void;
  isRemoteHeld: boolean;
  audioEnabled: boolean;
  activeHoverObject: string | null;
  isDragging3DControl: boolean;

  // Actions
  setIsDragging3DControl: (dragging: boolean) => void;
  setTransformerBreaker: (on: boolean) => void;
  toggleTransformerBreaker: () => void;
  setMasterPower: (on: boolean) => void;
  triggerEmergencyStop: () => void;
  resetEmergencyStop: () => void;
  setMaterial: (key: string) => void;
  setPouringTarget: (target: 'ladle' | 'mold') => void;
  toggleXrayMode: () => void;
  setPowerSetpoint: (val: number) => void;
  startFurnace: () => void;
  stopFurnace: () => void;
  toggleFurnace: () => void;
  setTimeScale: (val: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setCameraMode: (mode: CameraMode) => void;
  setIsRemoteHeld: (held: boolean) => void;
  enableAudio: () => void;
  setActiveHoverObject: (name: string | null) => void;
  resetSimulation: () => void;

  // Tilting Control Actions
  startTiltSystem: () => void;
  stopTiltSystem: () => void;
  toggleTiltPermit: () => void;
  startTiltingForward: () => void;
  stopTiltingForward: () => void;
  startTiltingBackward: () => void;
  stopTiltingBackward: () => void;
  setTiltAngle: (angle: number) => void;
  resetLadle: () => void;

  // Ladle Handwheel & Mobile Camera Lock State
  ladleTiltDeg: number;
  isLadleCameraLocked: boolean;
  isLadleControlOpen: boolean;
  setLadleTiltDeg: (deg: number) => void;
  setIsLadleCameraLocked: (locked: boolean) => void;
  setIsLadleControlOpen: (open: boolean) => void;

  // Overhead Crane & Mobile Transfer Ladle System
  craneDestination: CraneDestination;
  cranePosition: [number, number, number];
  craneTargetPosition: [number, number, number];
  craneMoveDirs: { x: number; y: number; z: number };
  craneCollisionWarning: string | null;
  setCraneCollisionWarning: (warning: string | null) => void;
  moldFilledFraction: number;

  molds: {
    gear: { fillLevel: number; isCooling: boolean; isSolid: boolean };
    propeller: { fillLevel: number; isCooling: boolean; isSolid: boolean };
    ingot: { fillLevel: number; isCooling: boolean; isSolid: boolean };
    valve: { fillLevel: number; isCooling: boolean; isSolid: boolean };
  };

  isLadlePouringToMold: boolean;

  setCraneDestination: (dest: CraneDestination) => void;
  setCranePosition: (pos: [number, number, number]) => void;
  setCraneMoveDir: (axis: 'x' | 'y' | 'z', dir: number) => void;
  pourFromLadleToMold: (amount: number, moldType?: 'gear' | 'propeller' | 'ingot' | 'valve') => void;
  setMoldState: (moldType: 'gear' | 'propeller' | 'ingot' | 'valve', updates: any) => void;
  resetMold: () => void;

  // Foundry Heat & Charge Form Management
  furnaceChargedFraction: number;
  activeHeat: HeatRecipe | null;
  heatNumberCounter: number;
  isHeatModalOpen: boolean;
  setHeatModalOpen: (open: boolean) => void;
  chargeHeatBatch: (recipe: HeatRecipe) => void;
  removeSlag: () => void;
  startNewHeatCycle: () => void;

  // Auxiliaries
  isWaterPumpRunning: boolean;
  isHpuRunning: boolean;
  isLadlePreheaterActive: boolean;
  toggleWaterPump: () => void;
  toggleHpu: () => void;
  toggleLadlePreheater: () => void;
  factoryLightsOn: boolean;
  toggleFactoryLights: () => void;
  exhaustFansOn: boolean;
  toggleExhaustFans: () => void;
  isAparHeld: boolean;
  heldAparDockId: string | null;
  setIsAparHeld: (held: boolean, dockId?: string) => void;
  isAparSpraying: boolean;
  setIsAparSpraying: (spraying: boolean) => void;
  isCraneRemoteHeld: boolean;
  setIsCraneRemoteHeld: (held: boolean) => void;
  toggleCraneRemote: () => void;

  // SOP Mode & Interactive Mission Task System
  isSopMode: boolean;
  toggleSopMode: () => void;
  currentSopStepIndex: number;
  sopStepCompletedMap: Record<number, boolean>;
  setSopStepIndex: (index: number) => void;
  nextSopStep: () => void;
  prevSopStep: () => void;
  activeClue: string | null;
  setActiveClue: (clue: string | null) => void;
  isSopPanelOpen: boolean;
  setIsSopPanelOpen: (open: boolean) => void;
  sopViolationAlert: SopViolationAlert | null;
  sopViolationCount: number;
  skippedSopSteps: Record<number, boolean>;
  reportSopViolation: (missedStepNumber: number, attemptedAction: string, customMessage?: string) => void;
  clearSopViolation: () => void;

  // Immersion Pyrometer Lance Measurement System
  isLanceHeld: boolean;
  setIsLanceHeld: (held: boolean) => void;
  isLanceDipping: boolean;
  isHoldingLanceDip: boolean;
  setIsHoldingLanceDip: (holding: boolean) => void;
  isOperatorAtFurnaceDipZone: boolean;
  operatorDipZoneReason: OperatorDipZoneReason;
  setOperatorDipZoneStatus: (isReady: boolean, reason: OperatorDipZoneReason) => void;
  lanceManualDepth: number;
  setLanceManualDepth: (depth: number) => void;
  recordImmersionReading: (tempC: number) => void;
  immersionTempC: number | null;
  lastImmersionReading: { tempC: number; timeSec: number } | null;
  triggerLanceDip: () => void;
  resetImmersionTemp: () => void;

  // Stored Lance Floor Position (Under User Feet or On Pegboard Stand)
  storedLancePos: [number, number, number];
  storeLanceAtPos: (pos: [number, number, number]) => void;
  isLanceOnRack: boolean;
  returnLanceToRack: () => void;

  // Handheld Foundry Tools System (Exclusive: Lance / Shovel / Skimmer)
  heldTool: 'none' | 'lance' | 'shovel' | 'skimmer';
  setHeldTool: (tool: 'none' | 'lance' | 'shovel' | 'skimmer') => void;
  isCoagulantModalOpen: boolean;
  setCoagulantModalOpen: (open: boolean) => void;
  coagulantDoseKg: number;
  setCoagulantDoseKg: (kg: number) => void;
  isShovelFilled: boolean;
  setIsShovelFilled: (filled: boolean) => void;
  setPotensioHolding35Kw: () => void;

  // Automatic 60s Pull-Power Melting Time-Lapse (Step 14)
  isMeltingFastForward: boolean;
  meltingCountdown: number;
  isMeltingDone: boolean;
  triggerQuickMelt60s: () => void;

  // Slag Coagulant & Deslagging 3D Sequence
  isSlagSequenceActive: boolean;
  slagSequenceStep: 'idle' | 'powder' | 'crusting' | 'skimming' | 'sampling' | 'done';
  throwCoagulantFromShovel: () => void;
  skimSlagWithRake: () => void;
  startSlagCoagulantSequence: () => void;

  // Floating Cabinet Control Panel Modal & White Tilt Console Modal
  isCabinetPanelModalOpen: boolean;
  setCabinetPanelModalOpen: (open: boolean) => void;
  isTiltControlModalOpen: boolean;
  setTiltControlModalOpen: (open: boolean) => void;

  // Loop Step
  tick: (dtRealSeconds: number) => void;
}

const getInitialPerformanceProfile = (): PerformanceProfile => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = window.localStorage.getItem('tungku_perf_profile');
    if (saved === 'lite' || saved === 'ultra') {
      return saved;
    }
  }
  // Default to 'lite' for universal smooth performance on all laptops
  return 'lite';
};

const MAX_HISTORY_POINTS = 120;
const HISTORY_SAMPLE_INTERVAL_SEC = 0.5;
let lastUiSyncTimestamp = 0;
let sopViolationSeqId = 0;

export function isSopStepSatisfied(state: SimStoreState, stepNumber: number): boolean {
  if (state.sopStepCompletedMap[stepNumber]) return true;
  switch (stepNumber) {
    case 1:
      return (
        state.apdItems.helmet &&
        state.apdItems.mask &&
        state.apdItems.apron &&
        state.apdItems.gloves &&
        state.apdItems.boots
      );
    case 2:
      return state.isJobOrderPinned;
    case 3:
      return (
        state.inspection.bottom &&
        state.inspection.wall &&
        state.inspection.lip &&
        state.inspection.mold
      );
    case 4:
      return !state.emergencyTripped && state.emergencyVerified && state.aparVerified;
    case 5:
      return state.panelBreakerOn && state.transformerBreakerOn;
    case 6:
      return state.coolingTowerSwitchOn;
    case 7:
      return state.coolingPumpSwitchOn && state.waterPressureBar >= 2.5;
    case 8:
      return state.controlPowerKeyOn && state.masterPowerOn;
    case 9:
      return state.ac1On || state.coilOn;
    case 10:
      return state.isPreheatDone;
    case 11:
      return state.selectedFormula === state.jobOrder && state.isAlloyVerified;
    case 12:
      return state.scrapSortedDry;
    case 13:
      return state.chargingStep >= 3 && state.furnaceChargedFraction >= 0.85;
    case 14:
      return (
        state.chargingStep >= 3 &&
        (state.sim.meltFraction >= 0.85 ||
          state.sim.temperatureC >= 1150 ||
          state.slagCoagulantAdded ||
          state.isDeslagged ||
          state.ladleFilledFraction >= 0.60)
      );
    case 15:
      return state.slagCoagulantAdded && state.isDeslagged && state.chemSampleVerified;
    case 16: {
      const preset = JOB_ORDER_PRESETS[state.jobOrder];
      const minTargetTemp = preset ? preset.targetTempC - preset.targetToleranceC : 1370;
      const isHoldingReady =
        (state.holdingPowerVerified || (state.coilOn && isHoldingPowerKw(state.potensioKw))) &&
        state.potensioKw <= 40;
      return isHoldingReady && state.immersionTempC !== null && state.immersionTempC >= minTargetTemp;
    }
    case 17:
      return (
        state.ladleFilledFraction >= 0.60 ||
        state.singleMoldFillLevel > 0 ||
        (state.ladlePreheatedVerified && state.sim.ladleMetalMassKg >= 120)
      );
    case 18: {
      const [cx, , cz] = state.cranePosition;
      const isReturnedToStandby =
        Math.hypot(cx - 4.0, cz - 0.0) <= 1.25 && !state.isLadlePouringToMold && state.ladleTiltDeg <= 10;
      return state.singleMoldFillLevel >= 0.90 && isReturnedToStandby;
    }
    case 19:
      return (
        state.shutdownPotensioZero &&
        state.shutdownAc2Off &&
        state.shutdownCoolingTowerOff &&
        state.shutdownPanelBreakerOff
      );
    case 20:
      return state.timeLapse5HoursDone && state.shutdownCoolingPumpOff && !state.coolingPumpSwitchOn;
    default:
      return true;
  }
}

export function findFirstSkippedSopStep(
  state: SimStoreState,
  maxPrerequisiteStep: number
): SopStep | null {
  for (let stepNum = 1; stepNum <= maxPrerequisiteStep; stepNum++) {
    if (!isSopStepSatisfied(state, stepNum)) {
      return SOP_STEPS[stepNum - 1] || null;
    }
  }
  return null;
}

export function canTriggerQuickMelt60s(
  state: Pick<
    SimStoreState,
    | 'controlPowerKeyOn'
    | 'masterPowerOn'
    | 'ac1On'
    | 'coilOn'
    | 'emergencyTripped'
    | 'potensioKw'
    | 'powerSetpoint'
  > & { chargingStep?: number }
): boolean {
  const isCharged = state.chargingStep === undefined ? true : state.chargingStep >= 3;
  return (
    isCharged &&
    state.controlPowerKeyOn &&
    state.masterPowerOn &&
    state.ac1On &&
    state.coilOn &&
    !state.emergencyTripped &&
    (state.potensioKw >= 150 || state.powerSetpoint >= 0.999)
  );
}

export const useSimStore = create<SimStoreState>((set, get) => {
  let lanceDipBeepTimer: ReturnType<typeof setTimeout> | null = null;
  let lanceDipEndTimer: ReturnType<typeof setTimeout> | null = null;
  const clearLanceDipTimers = () => {
    if (lanceDipBeepTimer !== null) {
      clearTimeout(lanceDipBeepTimer);
      lanceDipBeepTimer = null;
    }
    if (lanceDipEndTimer !== null) {
      clearTimeout(lanceDipEndTimer);
      lanceDipEndTimer = null;
    }
  };

  const reportSopViolation = (
    missedStepNumber: number,
    attemptedAction: string,
    customMessage?: string,
    options?: { isSoftWarning?: boolean }
  ) => {
    const stepInfo = SOP_STEPS[missedStepNumber - 1] || SOP_STEPS[0];
    sopViolationSeqId += 1;
    inductionAudio.resume();
    inductionAudio.playBeep();
    inductionAudio.vibrate([70, 40, 70]);
    set((prev) => {
      const isSameActiveStep = prev.sopViolationAlert?.missedStepNumber === stepInfo.number;
      const shouldIncrementPenalty = !options?.isSoftWarning && !isSameActiveStep;
      return {
        sopViolationCount: shouldIncrementPenalty
          ? prev.sopViolationCount + 1
          : prev.sopViolationCount,
        ...(options?.isSoftWarning
          ? { skippedSopSteps: { ...prev.skippedSopSteps, [stepInfo.number]: true } }
          : {}),
        sopViolationAlert: {
          id: sopViolationSeqId,
          missedStepNumber: stepInfo.number,
          missedStepTitle: stepInfo.title,
          attemptedAction,
          message:
            customMessage ||
            `Langkah ${stepInfo.number}/${SOP_STEPS.length} (${stepInfo.title}) terlewat! ${stepInfo.clue}`,
          targetPreset: stepInfo.targetPreset,
          timestamp: Date.now(),
        },
      };
    });
  };

  const checkSopPrerequisites = (
    maxStep: number,
    attemptedAction: string,
    customMessage?: string
  ): boolean => {
    const state = get();
    let firstHardMissed: SopStep | null = null;
    let firstSoftMissed: SopStep | null = null;

    for (let stepNum = 1; stepNum <= maxStep; stepNum++) {
      if (!isSopStepSatisfied(state, stepNum)) {
        const stepObj = SOP_STEPS[stepNum - 1] || null;
        if (SOFT_SKIPPABLE_SOP_STEPS.has(stepNum)) {
          if (!firstSoftMissed) firstSoftMissed = stepObj;
        } else {
          if (!firstHardMissed) firstHardMissed = stepObj;
        }
      }
    }

    // Physical / critical K3 interlock steps remain strictly blocked and accrue sequence penalty
    if (firstHardMissed) {
      reportSopViolation(
        firstHardMissed.number,
        attemptedAction,
        customMessage ||
          `Langkah ${firstHardMissed.number}/${SOP_STEPS.length} (${firstHardMissed.title}) wajib diselesaikan terlebih dahulu! ${firstHardMissed.clue}`,
        { isSoftWarning: false }
      );
      return false;
    }

    // Non-interlock inspection/admin/verification steps allow manual progression while warning of score loss
    if (firstSoftMissed) {
      if (!state.skippedSopSteps[firstSoftMissed.number]) {
        reportSopViolation(
          firstSoftMissed.number,
          attemptedAction,
          customMessage ||
            `PERINGATAN SOP: Langkah ${firstSoftMissed.number}/${SOP_STEPS.length} (${firstSoftMissed.title}) dilewati! Nilai rapor berkurang (-${firstSoftMissed.points} poin) hingga langkah tersebut diselesaikan manual.`,
          { isSoftWarning: true }
        );
      }
      return true;
    }

    return true;
  };

  const clearResolvedSopViolation = () => {
    const s = get();
    let nextAlert = s.sopViolationAlert;
    if (nextAlert && isSopStepSatisfied(s, nextAlert.missedStepNumber)) {
      nextAlert = null;
    }
    let nextSkipped = s.skippedSopSteps;
    let skippedChanged = false;
    for (const key of Object.keys(s.skippedSopSteps)) {
      const num = Number(key);
      if (s.skippedSopSteps[num] && isSopStepSatisfied(s, num)) {
        if (!skippedChanged) {
          nextSkipped = { ...s.skippedSopSteps };
          skippedChanged = true;
        }
        delete nextSkipped[num];
      }
    }
    if (nextAlert !== s.sopViolationAlert || skippedChanged) {
      set({
        sopViolationAlert: nextAlert,
        ...(skippedChanged ? { skippedSopSteps: nextSkipped } : {}),
      });
    }
  };

  return ({
  isAppLaunched: false,
  isAboutModalOpen: false,
  isTutorialGuideOpen: false,
  performanceProfile: getInitialPerformanceProfile(),

  // 1. Job Order System (FC 150 / FC 250 / FC 300 / FCD 450 / FCD 500)
  jobOrder: getRandomJobOrder(),
  isJobOrderModalOpen: false,
  isJobOrderPinned: false,
  setJobOrderModalOpen: (open: boolean) =>
    set((s) => ({
      isJobOrderModalOpen: open,
      isInspectionModalOpen: open ? false : s.isInspectionModalOpen,
    })),
  pinJobOrderToHud: () => {
    if (!checkSopPrerequisites(1, 'Sematkan Tiket Job Order')) return;
    const { jobOrder } = get();
    const matKey = getMaterialKeyForJob(jobOrder);
    const mat = METAL_PRESETS[matKey] || METAL_PRESETS.castIron;
    set({
      isJobOrderPinned: true,
      materialKey: matKey,
      selectedMaterial: mat,
      sim: createInitialSimState(mat),
    });
    clearResolvedSopViolation();
  },
  randomizeJobOrder: () => {
    const randomOrder = getRandomJobOrder();
    const matKey = getMaterialKeyForJob(randomOrder);
    const mat = METAL_PRESETS[matKey] || METAL_PRESETS.castIron;
    set({
      jobOrder: randomOrder,
      materialKey: matKey,
      selectedMaterial: mat,
      sim: createInitialSimState(mat),
    });
  },

  // 2. K3 APD System
  isPpeModalOpen: false,
  setPpeModalOpen: (open: boolean) => set({ isPpeModalOpen: open }),
  apdItems: { helmet: false, mask: false, apron: false, gloves: false, boots: false },
  equippedApdSlots: {
    helmet: null,
    mask: false,
    apron: null,
    gloves: null,
    boots: null,
  },
  selectedApdPreview: null,
  apdPreviewAnchor: null,
  selectApdPreview: (category, slotIndex) =>
    set({
      selectedApdPreview: { category, slotIndex },
      selectedObjectGuide: null,
      objectGuideAnchor: null,
    }),
  clearApdPreview: () => set({ selectedApdPreview: null, apdPreviewAnchor: null }),
  setApdPreviewAnchor: (anchor) => set({ apdPreviewAnchor: anchor }),
  selectedObjectGuide: null,
  objectGuideAnchor: null,
  selectObjectGuide: (id) =>
    set({
      selectedObjectGuide: id,
      selectedApdPreview: null,
      apdPreviewAnchor: null,
    }),
  clearObjectGuide: () => set({ selectedObjectGuide: null, objectGuideAnchor: null }),
  setObjectGuideAnchor: (anchor) => set({ objectGuideAnchor: anchor }),
  interactApdSlot: (category, slotIndex) => {
    let result: { success: boolean; message?: string; action?: 'equipped' | 'unequipped' | 'blocked' } = {
      success: true,
    };

    set((s) => {
      const catName = APD_GUIDES[category].shortLabel;

      if (category === 'mask') {
        const nextMask = !s.equippedApdSlots.mask;
        result = {
          success: true,
          action: nextMask ? 'equipped' : 'unequipped',
          message: nextMask
            ? `${catName} Dipakai`
            : `${catName} Dilepas dan Disimpan ke Rak`,
        };
        return {
          equippedApdSlots: { ...s.equippedApdSlots, mask: nextMask },
          apdItems: { ...s.apdItems, mask: nextMask },
          selectedApdPreview: null,
          apdPreviewAnchor: null,
        };
      }

      const currentSlot = s.equippedApdSlots[category];

      // Kasus 1: Klik slot yang sedang dipakai -> LEPAS APD ke rak
      if (currentSlot === slotIndex) {
        result = {
          success: true,
          action: 'unequipped',
          message: `${catName} dilepas dan disimpan kembali ke rak`,
        };
        return {
          equippedApdSlots: { ...s.equippedApdSlots, [category]: null },
          apdItems: { ...s.apdItems, [category]: false },
          selectedApdPreview: null,
          apdPreviewAnchor: null,
        };
      }

      // Kasus 2: Belum memakai APD kategori ini -> PAKAI APD dari slot ini
      if (currentSlot === null) {
        result = {
          success: true,
          action: 'equipped',
          message: `${catName} (Slot #${slotIndex + 1}) berhasil dipakai`,
        };
        return {
          equippedApdSlots: { ...s.equippedApdSlots, [category]: slotIndex },
          apdItems: { ...s.apdItems, [category]: true },
          selectedApdPreview: null,
          apdPreviewAnchor: null,
        };
      }

      // Kasus 3: Sudah memakai APD dari slot lain -> BLOKIR
      result = {
        success: false,
        action: 'blocked',
        message: `Anda sudah memakai ${catName}! Simpan kembali ke dudukannya terlebih dahulu sebelum mengambil ${catName} lain.`,
      };
      return {
        ...s,
        selectedApdPreview: null,
        apdPreviewAnchor: null,
      };
    });

    clearResolvedSopViolation();
    return result;
  },
  toggleApdItem: (key) => {
    set((s) => {
      if (key === 'mask') {
        const next = !s.equippedApdSlots.mask;
        return {
          equippedApdSlots: { ...s.equippedApdSlots, mask: next },
          apdItems: { ...s.apdItems, mask: next },
        };
      }
      const isEquipped = s.equippedApdSlots[key] !== null;
      if (isEquipped) {
        return {
          equippedApdSlots: { ...s.equippedApdSlots, [key]: null },
          apdItems: { ...s.apdItems, [key]: false },
        };
      } else {
        return {
          equippedApdSlots: { ...s.equippedApdSlots, [key]: 0 },
          apdItems: { ...s.apdItems, [key]: true },
        };
      }
    });
    clearResolvedSopViolation();
  },

  // 3. Inspection System
  isInspectionModalOpen: false,
  setInspectionModalOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(2, 'Membuka Inspeksi Tanur')) return;
    set((s) => ({
      isInspectionModalOpen: open,
      isJobOrderModalOpen: open ? false : s.isJobOrderModalOpen,
    }));
  },
  inspection: { bottom: false, wall: false, lip: false, mold: false },
  verifyInspectionPoint: (point) => {
    if (!checkSopPrerequisites(2, 'Verifikasi Inspeksi Krusibel/Cetakan')) return;
    set((s) => ({
      inspection: { ...s.inspection, [point]: true },
    }));
    clearResolvedSopViolation();
  },
  activeInspectionScanPoint: null,
  trigger3DInspectionScan: (point) => {
    if (!checkSopPrerequisites(2, 'Pemindaian 3D Inspeksi')) return;
    inductionAudio.resume();
    inductionAudio.playBeep();
    inductionAudio.vibrate(35);
    set({ activeInspectionScanPoint: point });
    setTimeout(() => {
      inductionAudio.playSuccess();
      set((s) => ({
        inspection: { ...s.inspection, [point]: true },
        activeInspectionScanPoint: s.activeInspectionScanPoint === point ? null : s.activeInspectionScanPoint,
      }));
      clearResolvedSopViolation();
    }, 1150);
  },
  emergencyVerified: false,
  aparVerified: false,
  verifyEstopAndApar: () => {
    if (!checkSopPrerequisites(3, 'Verifikasi E-Stop & APAR')) return;
    set({ emergencyVerified: true, aparVerified: true });
    clearResolvedSopViolation();
  },
  isAparModalOpen: false,
  activeAparDockId: null,
  setAparModalOpen: (open: boolean, dockId?: string) => {
    if (open && !get().emergencyTripped && !get().sim.waterTripFault && !get().interlockFaultReason) {
      if (!checkSopPrerequisites(3, 'Pemeriksaan Manometer APAR')) return;
    }
    set((s) => ({
      isAparModalOpen: open,
      activeAparDockId: open ? (dockId ?? s.activeAparDockId ?? 'apar-dock-1') : null,
    }));
  },
  verifyEmergencyStopOnly: () => {
    if (!checkSopPrerequisites(3, 'Verifikasi Tombol Emergency Stop')) return;
    set({
      emergencyVerified: true,
      selectedObjectGuide: get().selectedObjectGuide === 'estop-cabinet' ? null : get().selectedObjectGuide,
      objectGuideAnchor: get().selectedObjectGuide === 'estop-cabinet' ? null : get().objectGuideAnchor,
    });
    clearResolvedSopViolation();
  },
  verifyAparOnly: () => {
    if (!get().emergencyTripped && !checkSopPrerequisites(3, 'Verifikasi Tekanan APAR')) return;
    // Checking APAR only verifies APAR readiness; Emergency Stop must be verified separately by the user!
    set({ aparVerified: true });
    clearResolvedSopViolation();
  },

  // 4. Utility & Power Controls
  panelBreakerOn: false,
  setPanelBreaker: (on: boolean) => {
    const prevState = get();
    if (on) {
      if (!checkSopPrerequisites(4, 'Menyalakan Panel Breaker Listrik Utama')) return;
    } else if (prevState.panelBreakerOn) {
      const hasMeltedOrTapped =
        isSopStepSatisfied(prevState, 14) ||
        prevState.ladleFilledFraction > 0.05 ||
        prevState.singleMoldFillLevel > 0;
      if (hasMeltedOrTapped && !checkSopPrerequisites(18, 'Mematikan Panel Breaker Utama')) return;
      if (prevState.potensioKw > 0 || prevState.ac1On || prevState.coilOn || prevState.coolingTowerSwitchOn) {
        reportSopViolation(
          19,
          'Mematikan Panel Breaker Utama',
          'Langkah 19/20 salah urutan! Turunkan potensio ke 0 kW, tekan AC OFF, dan matikan Cooling Tower terlebih dahulu sebelum mematikan Panel Breaker Utama.'
        );
        return;
      }
    }
    const prev = prevState.panelBreakerOn;
    const updates: Partial<SimStoreState> = {
      panelBreakerOn: on,
      transformerBreakerOn: on,
      ...(on ? { shutdownPanelBreakerOff: false } : {}),
    };
    if (!on && prev) {
      updates.shutdownPanelBreakerOff = true;
    }
    set(updates);
    inductionAudio.playContactor();
    clearResolvedSopViolation();
  },
  coolingTowerSwitchOn: false,
  setCoolingTowerSwitch: (on: boolean) => {
    const prevState = get();
    if (on) {
      if (!checkSopPrerequisites(5, 'Menyalakan Saklar Cooling Tower')) return;
    } else if (prevState.coolingTowerSwitchOn) {
      const hasMeltedOrTapped =
        isSopStepSatisfied(prevState, 14) ||
        prevState.ladleFilledFraction > 0.05 ||
        prevState.singleMoldFillLevel > 0;
      if (hasMeltedOrTapped && !checkSopPrerequisites(18, 'Mematikan Saklar Cooling Tower')) return;
      if (prevState.potensioKw > 0 || prevState.ac1On || prevState.coilOn) {
        reportSopViolation(
          19,
          'Mematikan Saklar Cooling Tower',
          'Langkah 19/20 salah urutan! Turunkan potensio ke 0 kW dan tekan AC OFF terlebih dahulu sebelum mematikan Cooling Tower.'
        );
        return;
      }
    }
    const prev = prevState.coolingTowerSwitchOn;
    const updates: Partial<SimStoreState> = {
      coolingTowerSwitchOn: on,
      ...(on ? { shutdownCoolingTowerOff: false } : {}),
    };
    if (!on && prev) {
      updates.shutdownCoolingTowerOff = true;
    }
    set(updates);
    inductionAudio.playClick();
    clearResolvedSopViolation();
  },
  coolingPumpSwitchOn: false,
  setCoolingPumpSwitch: (on: boolean) => {
    const prevState = get();
    if (on) {
      if (!checkSopPrerequisites(6, 'Menyalakan Pompa Sistem Cooling')) return;
    } else if (prevState.coolingPumpSwitchOn) {
      if (
        prevState.potensioKw > 0 ||
        prevState.ac1On ||
        prevState.coilOn ||
        prevState.coolingTowerSwitchOn ||
        prevState.panelBreakerOn
      ) {
        reportSopViolation(
          19,
          'Mematikan Pompa Cooling Terlalu Awal',
          'DANGER KOIL! Jangan matikan Pompa Cooling sebelum Langkah 19 selesai (Potensio 0 kW -> AC OFF -> Cooling Tower OFF -> Panel Breaker Utama OFF)!'
        );
        return;
      }
      const needsCoolingCooldown =
        isSopStepSatisfied(prevState, 14) ||
        prevState.sim.temperatureC > 100 ||
        prevState.sim.coilWaterTempC > 45;
      if (needsCoolingCooldown && !prevState.timeLapse5HoursDone) {
        reportSopViolation(
          20,
          'Mematikan Pompa Cooling Sebelum Pendinginan 5 Jam',
          'Langkah 20/20 BAHAYA KOIL MELELEH! Jalankan Time-Lapse Pendinginan ± 5 Jam pada panel panduan hingga selesai sebelum mematikan Pompa Cooling.'
        );
        return;
      }
    }
    const prev = prevState.coolingPumpSwitchOn;
    const updates: Partial<SimStoreState> = {
      coolingPumpSwitchOn: on,
      isWaterPumpRunning: on,
      waterPressureBar: on ? 3.2 : 0.0,
      ...(on ? { shutdownCoolingPumpOff: false } : {}),
    };
    if (!on && (prev || prevState.timeLapse5HoursDone)) {
      updates.shutdownCoolingPumpOff = true;
    }
    set(updates);
    inductionAudio.playClick();
    clearResolvedSopViolation();
  },
  waterPressureBar: 0.0,

  bushbar1On: false,
  bushbar2On: false,
  setBushbar1: (on: boolean) => {
    const prev = get().bushbar1On;
    const updates: Partial<SimStoreState> = {
      bushbar1On: on,
      ...(on ? { shutdownBushbarOff: false } : {}),
    };
    if (!on) {
      updates.bushbar2On = false;
      if (prev) {
        updates.shutdownBushbarOff = true;
      }
    }
    set(updates);
    inductionAudio.playContactor();
  },
  setBushbar2: (on: boolean) => {
    const { bushbar1On, bushbar2On } = get();
    if (on && !bushbar1On) return; // Sekuensial saat menghidupkan
    const updates: Partial<SimStoreState> = {
      bushbar2On: on,
      ...(on ? { shutdownBushbarOff: false } : {}),
    };
    if (!on && bushbar2On) {
      updates.shutdownBushbarOff = true;
    }
    set(updates);
    inductionAudio.playContactor();
  },
  controlPowerKeyOn: false,
  setControlPowerKey: (on: boolean) => {
    if (on && !checkSopPrerequisites(7, 'Memutar Saklar Control Power ke ON')) return;
    set({
      controlPowerKeyOn: on,
      masterPowerOn: on,
      ...(on ? { tiltPowerOn: true } : { coilOn: false, powerSetpoint: 0, potensioKw: 0, tiltPowerOn: false }),
    });
    inductionAudio.playClick();
    clearResolvedSopViolation();
  },
  ac1On: false,
  setAc1: (on: boolean) => {
    if (on && !checkSopPrerequisites(8, 'Menekan Tombol Hijau AC ON')) return;
    const { controlPowerKeyOn, potensioKw } = get();
    if (!controlPowerKeyOn) return;
    const currentKw = potensioKw ?? 0;
    const syncedPowerSetpoint = on ? Math.max(0, Math.min(1.0, currentKw / 150)) : 0;
    set({
      ac1On: on,
      coilOn: on,
      powerSetpoint: syncedPowerSetpoint,
      ac2Pressed: false,
      ...(on ? { shutdownAc2Off: false, shutdownBushbarOff: false } : {}),
      ...(on && isHoldingPowerKw(currentKw) ? { holdingPowerVerified: true } : {}),
      bushbar1On: true,
      bushbar2On: true,
    });
    inductionAudio.playClick();
    clearResolvedSopViolation();
  },
  ac2Pressed: false,
  pressAc2: () => {
    const s = get();
    const hasMeltedOrTapped =
      isSopStepSatisfied(s, 14) || s.ladleFilledFraction > 0.05 || s.singleMoldFillLevel > 0;
    if (hasMeltedOrTapped && !checkSopPrerequisites(18, 'Menekan Tombol AC OFF')) return;
    if (s.potensioKw > 0) {
      reportSopViolation(
        19,
        'Menekan AC OFF Saat Daya Belum 0 kW',
        'Langkah 19/20 salah urutan! Turunkan potensio daya kabinet ke 0 kW terlebih dahulu sebelum menekan AC OFF agar inverter tidak terkena lonjakan transien.'
      );
      return;
    }
    set({ ac1On: false, coilOn: false, ac2Pressed: true, shutdownAc2Off: true, shutdownBushbarOff: true });
    inductionAudio.playClick();
    clearResolvedSopViolation();
  },
  potensioKw: 0,
  setPotensioKw: (kw: number) => {
    const clampedKw = Math.max(0, Math.min(150, kw));
    const curState = get();
    if (clampedKw > curState.potensioKw && clampedKw > 0) {
      if (!checkSopPrerequisites(9, 'Menaikkan Daya Potensio')) return;
      if (clampedKw > 15 && !curState.isPreheatDone) {
        reportSopViolation(
          10,
          `Menaikkan Potensio ke ${Math.round(clampedKw)} kW Sebelum Pre-heating Selesai`,
          'DANGER THERMAL SHOCK! Selesaikan Langkah 10/20 (tahan daya tepat di 10 kW selama 15 detik hingga selesai) sebelum menaikkan potensio ke langkah berikutnya.'
        );
        return;
      }
      if (clampedKw > 15 && !checkSopPrerequisites(13, `Menaikkan Daya ke ${Math.round(clampedKw)} kW`)) {
        return;
      }
    }
    const powerFrac = clampedKw / 150;
    set((state) => {
      const updates: Partial<SimStoreState> = {
        potensioKw: clampedKw,
        powerSetpoint: powerFrac,
        shutdownPotensioZero: clampedKw <= 0,
      };
      if (state.coilOn && isHoldingPowerKw(clampedKw)) {
        updates.holdingPowerVerified = true;
      } else if (clampedKw > 40) {
        updates.holdingPowerVerified = false;
      }
      if (clampedKw <= 40 && state.interlockFaultReason?.startsWith(INTERLOCK_TAPPING_PREFIX)) {
        updates.interlockFaultReason = null;
      }
      const jobTargetTemp = JOB_ORDER_PRESETS[state.jobOrder]?.targetTempC ?? 1450;
      const isAlreadyMelted =
        state.isMeltingDone ||
        (state.sim.meltFraction >= 0.99 && state.sim.temperatureC >= Math.max(1420, jobTargetTemp));
      if (!isAlreadyMelted) {
        const shouldAutoMelt = canTriggerQuickMelt60s({
          controlPowerKeyOn: state.controlPowerKeyOn,
          masterPowerOn: state.masterPowerOn,
          ac1On: state.ac1On,
          coilOn: state.coilOn,
          emergencyTripped: state.emergencyTripped,
          potensioKw: clampedKw,
          powerSetpoint: powerFrac,
          chargingStep: state.chargingStep,
        });
        updates.isMeltingFastForward = shouldAutoMelt;
      } else {
        updates.isMeltingFastForward = false;
      }
      return updates;
    });
    clearResolvedSopViolation();
  },
  preheatTimerRemaining: 15,
  isPreheatDone: false,

  // 5. Formula, Scrap & Charging
  isMeltingJobSheetOpen: false,
  setMeltingJobSheetOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(10, 'Membuka Lembar Formulasi Bahan')) return;
    set({ isMeltingJobSheetOpen: open });
  },
  isScrapSortingModalOpen: false,
  setScrapSortingModalOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(11, 'Membuka Meja Sortir Skrap')) return;
    set({ isScrapSortingModalOpen: open });
  },
  isSequentialChargingModalOpen: false,
  setSequentialChargingModalOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(12, 'Membuka Simulasi Pemuatan Krusibel')) return;
    set({ isSequentialChargingModalOpen: open });
  },
  selectedFormula: null,
  setSelectedFormula: (formula: JobOrderType) => {
    if (!checkSopPrerequisites(10, 'Memilih Formula Bahan')) return;
    set({ selectedFormula: formula });
  },
  isAlloyVerified: false,
  verifyAlloyDose: () => {
    if (!checkSopPrerequisites(10, 'Verifikasi Formula Muatan')) return;
    inductionAudio.resume();
    inductionAudio.playClick();
    inductionAudio.playSuccess();
    const s = get();
    const shouldCheckStep11 =
      s.isSopMode &&
      s.currentSopStepIndex === 10 &&
      s.selectedFormula === s.jobOrder &&
      !s.sopStepCompletedMap[11];

    set({
      isAlloyVerified: true,
      ...(shouldCheckStep11
        ? {
            sopStepCompletedMap: { ...s.sopStepCompletedMap, 11: true },
            currentSopStepIndex: Math.min(SOP_STEPS.length - 1, 11),
          }
        : {}),
    });
    clearResolvedSopViolation();
  },
  scrapSortedDry: false,
  setScrapSortedDry: (dry: boolean) => {
    if (dry && !checkSopPrerequisites(11, 'Verifikasi Sortir Skrap Kering')) return;
    set({ scrapSortedDry: dry });
    clearResolvedSopViolation();
  },
  chargingStep: 0,
  advanceChargingStep: (step: number) => {
    if (!checkSopPrerequisites(12, `Pemuatan Muatan Lapis ${step}`)) return;
    const prevStep = get().chargingStep;
    if (step > prevStep + 1) {
      reportSopViolation(
        13,
        `Melompati Lapis Pemuatan ${prevStep + 1} ke ${step}`,
        `Langkah 13/20 salah urutan pemuatan! Muat lapisan ${prevStep + 1} terlebih dahulu (1: Pig Iron -> 2: Skrap -> 3: Imbuh) untuk mencegah Bridging.`
      );
      return;
    }
    const fraction = step === 1 ? 0.55 : step === 2 ? 0.95 : 1.0;
    const mass = step === 1 ? 138 : step === 2 ? 238 : 250;
    inductionAudio.resume();
    inductionAudio.playClank();
    if (step >= 3) {
      inductionAudio.playSuccess();
    } else {
      inductionAudio.playBeep();
    }
    set({
      chargingStep: Math.max(prevStep, step),
      furnaceChargedFraction: fraction,
      furnaceMetalMassKg: mass,
      isColdChargeLoaded: true,
      isAlloysAdded: step >= 3,
      slagMassKg: step >= 3 ? Math.max(get().slagMassKg, 1.2) : Math.max(get().slagMassKg, 0.4),
      isDeslagged: false,
    });
    clearResolvedSopViolation();
  },

  // 6. Quality & Tapping & Single Sand Mold
  slagCoagulantAdded: false,
  addSlagCoagulant: () => set({ slagCoagulantAdded: true }),
  isSlagSequenceActive: false,
  slagSequenceStep: 'idle',
  throwCoagulantFromShovel: () => {
    const s = get();
    if (s.isSlagSequenceActive) return;
    if (!checkSopPrerequisites(14, 'Menaburkan Bubuk Koagulan')) return;
    set({
      isSlagSequenceActive: true,
      slagSequenceStep: 'powder',
      isShovelFilled: false,
    });
    inductionAudio.resume();
    inductionAudio.playClick();

    setTimeout(() => {
      set({
        isSlagSequenceActive: false,
        slagSequenceStep: 'crusting',
        slagCoagulantAdded: true,
      });
      inductionAudio.playSuccess();
      clearResolvedSopViolation();
    }, 1250);
  },
  skimSlagWithRake: () => {
    const s = get();
    if (s.isSlagSequenceActive) return;
    if (!checkSopPrerequisites(14, 'Menyerok Terak')) return;
    if (!s.slagCoagulantAdded) {
      reportSopViolation(
        15,
        'Menyerok Terak Sebelum Penaburan Koagulan',
        'Langkah 15/20 salah urutan! Gunakan Skop Koagulan untuk menaburkan bubuk Drosan ke tanur terlebih dahulu hingga terak menggumpal sebelum menyerok terak.'
      );
      return;
    }
    set({
      isSlagSequenceActive: true,
      slagSequenceStep: 'skimming',
      slagCoagulantAdded: true,
    });
    inductionAudio.resume();
    inductionAudio.playClank();

    setTimeout(() => {
      set({
        isSlagSequenceActive: false,
        slagSequenceStep: 'done',
        isDeslagged: true,
        chemSampleVerified: true,
      });
      inductionAudio.playSuccess();
      clearResolvedSopViolation();
    }, 1650);
  },
  startSlagCoagulantSequence: () => {
    const s = get();
    if (s.isSlagSequenceActive) return;
    // Stepwise dispatch based on currently held tool
    if (s.heldTool === 'shovel') {
      get().throwCoagulantFromShovel();
      return;
    }
    if (s.heldTool === 'skimmer') {
      get().skimSlagWithRake();
      return;
    }
    // Fallback if triggered from SOP Guide button without a tool in hand:
    if (!s.slagCoagulantAdded) {
      set({ heldTool: 'shovel', isShovelFilled: true });
      get().throwCoagulantFromShovel();
    } else {
      set({ heldTool: 'skimmer' });
      get().skimSlagWithRake();
    }
  },
  chemSampleVerified: false,
  verifyChemSample: () => set({ chemSampleVerified: true }),
  ladlePreheatedVerified: false,
  verifyLadlePreheated: () => set({ ladlePreheatedVerified: true, isLadlePreheaterActive: true }),
  holdingPowerVerified: false,
  fcdReactionActive: false,

  singleMoldFillLevel: 0.0,
  pigMoldFillLevel: 0.0,
  isSingleMoldCooling: false,
  isSingleMoldSolid: false,
  setSingleMoldState: (updates) =>
    set((s) => ({
      isSingleMoldCooling: updates.isCooling !== undefined ? updates.isCooling : s.isSingleMoldCooling,
      isSingleMoldSolid: updates.isSolid !== undefined ? updates.isSolid : s.isSingleMoldSolid,
      singleMoldFillLevel: updates.fillLevel !== undefined ? updates.fillLevel : s.singleMoldFillLevel,
    })),
  pourToSingleSandMold: (amount: number) => {
    set((s) => {
      if (s.ladleFilledFraction <= 0.005) {
        return { isLadlePouringToMold: false };
      }
      const effectiveMass = Math.max(s.sim.ladleMetalMassKg, s.ladleFilledFraction * 200.0);
      const transferKg = Math.min(effectiveMass, amount * 95.0);
      const newLadleMass = Math.max(0, effectiveMass - transferKg);
      const newLadleFrac = Math.max(0, newLadleMass / 200.0);
      const newFill = Math.min(1.0, s.singleMoldFillLevel + transferKg / 90.0);
      return {
        singleMoldFillLevel: newFill,
        moldFilledFraction: newFill,
        ladleFilledFraction: newLadleFrac,
        isLadlePouringToMold: true,
        sim: {
          ...s.sim,
          ladleMetalMassKg: newLadleMass,
        },
      };
    });
  },
  pourToPigMold: (amount: number) => {
    set((s) => {
      if (s.ladleFilledFraction <= 0.005) {
        return { isLadlePouringToMold: false };
      }
      const effectiveMass = Math.max(s.sim.ladleMetalMassKg, s.ladleFilledFraction * 200.0);
      const transferKg = Math.min(effectiveMass, amount * 95.0);
      const newLadleMass = Math.max(0, effectiveMass - transferKg);
      const newLadleFrac = Math.max(0, newLadleMass / 200.0);
      const newPig = Math.min(1.0, s.pigMoldFillLevel + transferKg / 45.0);
      return {
        pigMoldFillLevel: newPig,
        ladleFilledFraction: newLadleFrac,
        isLadlePouringToMold: true,
        sim: {
          ...s.sim,
          ladleMetalMassKg: newLadleMass,
        },
      };
    });
  },

  // 7. Shutdown & Time-Lapse & Evaluation
  shutdownPotensioZero: false,
  shutdownAc2Off: false,
  shutdownBushbarOff: false,
  shutdownCoolingTowerOff: false,
  shutdownPanelBreakerOff: false,
  shutdownCoolingPumpOff: false,
  timeLapse5HoursActive: false,
  timeLapse5HoursDone: false,
  startTimeLapse5Hours: () => {
    if (!checkSopPrerequisites(19, 'Menjalankan Time-Lapse Pendinginan 5 Jam')) return;
    set({ timeLapse5HoursActive: true });
    setTimeout(() => {
      set({ timeLapse5HoursActive: false, timeLapse5HoursDone: true });
      inductionAudio.playSuccess();
      clearResolvedSopViolation();
    }, 3500);
  },

  isReportCardOpen: false,
  setReportCardOpen: (open: boolean) => set({ isReportCardOpen: open }),

  transformerBreakerOn: false,
  masterPowerOn: false,
  emergencyTripped: false,
  materialKey: 'fc250',
  selectedMaterial: METAL_PRESETS.fc250 || METAL_PRESETS.castIron,

  coilOn: false,
  powerSetpoint: 0.0,
  timeScale: 10.0,

  tiltAngle: 0.0,
  isTiltingForward: false,
  isTiltingBackward: false,
  ladleFilledFraction: 0.0,
  ladleTiltDeg: 0.0,
  isLadleCameraLocked: false,
  isLadleControlOpen: false,
  isPouringStreamActive: false,
  pouringTarget: 'ladle',
  tiltPowerOn: false,
  tiltPermit: false,
  xrayMode: false,

  craneDestination: 'standby',
  cranePosition: [4.0, 0.0, 0.0],
  craneTargetPosition: [4.0, 0.0, 0.0],
  craneMoveDirs: { x: 0, y: 0, z: 0 },
  craneCollisionWarning: null,
  setCraneCollisionWarning: (warning: string | null) => {
    if (get().craneCollisionWarning === warning) return;
    set({ craneCollisionWarning: warning });
  },
  moldFilledFraction: 0.0,
  molds: {
    gear: { fillLevel: 0, isCooling: false, isSolid: false },
    propeller: { fillLevel: 0, isCooling: false, isSolid: false },
    ingot: { fillLevel: 0, isCooling: false, isSolid: false },
    valve: { fillLevel: 0, isCooling: false, isSolid: false },
  },
  isLadlePouringToMold: false,

  furnaceMetalMassKg: 0.0,
  isColdChargeLoaded: false,
  isAlloysAdded: false,
  slagMassKg: 0.0,
  isDeslagged: false,
  interlockFaultReason: null,

  furnaceChargedFraction: 0.0,
  activeHeat: DEFAULT_HEAT_RECIPE,
  heatNumberCounter: 103,
  isHeatModalOpen: false,
  isWaterPumpRunning: true,
  isHpuRunning: true,
  isLadlePreheaterActive: true,
  factoryLightsOn: true,
  exhaustFansOn: true,
  isAparHeld: false,
  heldAparDockId: null as string | null,
  isAparSpraying: false,
  isCraneRemoteHeld: false,

  sim: createInitialSimState(METAL_PRESETS.sus310 || ALUMINUM_PROPERTIES),

  history: [
    {
      timeSec: 0,
      tempC: 25.0,
      meltFraction: 0.0,
      powerFraction: 0.0,
      phase: 'Idle',
    },
  ],
  lastHistorySampleTime: 0,

  cameraPreset: 'overview',
  cameraMode: 'pov',
  joystickVector: { x: 0, y: 0 },
  isRemoteHeld: false,
  audioEnabled: false,
  activeHoverObject: null,
  isDragging3DControl: false,

  setTransformerBreaker: (on: boolean) => {
    set((state) => {
      if (!on) {
        return {
          transformerBreakerOn: false,
          coilOn: false,
          powerSetpoint: 0,
          isTiltingForward: false,
          isTiltingBackward: false,
          tiltPowerOn: false,
        };
      }
      return {
        transformerBreakerOn: true,
        tiltPowerOn: state.masterPowerOn,
      };
    });
  },

  toggleTransformerBreaker: () => {
    const { transformerBreakerOn, setTransformerBreaker } = get();
    setTransformerBreaker(!transformerBreakerOn);
  },

  setMasterPower: (on: boolean) => {
    if (on && !checkSopPrerequisites(7, 'Mengaktifkan Control Power Kabinet')) return;
    const { transformerBreakerOn } = get();
    if (on && !transformerBreakerOn) {
      set({ masterPowerOn: false, controlPowerKeyOn: false });
      return;
    }
    set({
      masterPowerOn: on,
      controlPowerKeyOn: on,
      ...(on
        ? { tiltPowerOn: true }
        : {
            coilOn: false,
            powerSetpoint: 0,
            potensioKw: 0,
            isTiltingForward: false,
            isTiltingBackward: false,
            tiltPowerOn: false,
          }),
    });
    clearResolvedSopViolation();
  },

  triggerEmergencyStop: () => {
    set({
      emergencyTripped: true,
      coilOn: false,
      powerSetpoint: 0,
      potensioKw: 0,
      isTiltingForward: false,
      isTiltingBackward: false,
    });
  },

  resetEmergencyStop: () => {
    set((state) => ({
      emergencyTripped: false,
      emergencyVerified: true,
      interlockFaultReason: null,
      sim: state.coolingPumpSwitchOn
        ? {
            ...state.sim,
            waterTripFault: false,
            coilWaterTempC: Math.min(state.sim.coilWaterTempC, 32.0),
          }
        : state.sim,
    }));
  },

  setMaterial: (key: string) => {
    const mat = METAL_PRESETS[key] || METAL_PRESETS.sus310;
    set({
      materialKey: key,
      selectedMaterial: mat,
      furnaceMetalMassKg: mat.massKg,
      sim: createInitialSimState(mat),
      history: [
        {
          timeSec: 0,
          tempC: mat.ambientTempC,
          meltFraction: 0.0,
          powerFraction: 0.0,
          phase: 'Idle',
        },
      ],
      lastHistorySampleTime: 0,
      ladleFilledFraction: 0.0,
      isPouringStreamActive: false,
    });
  },

  setPowerSetpoint: (val: number) => {
    const clamped = Math.max(0, Math.min(val, 1));
    const kw = Math.round(clamped * 150);
    const curState = get();
    if (kw > curState.potensioKw && kw > 0) {
      if (!checkSopPrerequisites(9, 'Menaikkan Setpoint Daya Tanur')) return;
      if (kw > 15 && !curState.isPreheatDone) {
        reportSopViolation(
          10,
          `Menaikkan Daya ke ${kw} kW Sebelum Pre-heating Selesai`,
          'DANGER THERMAL SHOCK! Selesaikan Langkah 10/20 (tahan daya tepat di 10 kW selama 15 detik hingga selesai) sebelum menaikkan potensio.'
        );
        return;
      }
      if (kw > 15 && !checkSopPrerequisites(13, `Menaikkan Daya ke ${kw} kW`)) {
        return;
      }
    }
    set((state) => {
      const updates: Partial<SimStoreState> = {
        powerSetpoint: clamped,
        potensioKw: kw,
        shutdownPotensioZero: kw <= 0,
      };
      if (clamped <= 0.001 && state.coilOn) {
        updates.coilOn = false;
      }
      if ((updates.coilOn ?? state.coilOn) && isHoldingPowerKw(kw)) {
        updates.holdingPowerVerified = true;
      } else if (kw > 40) {
        updates.holdingPowerVerified = false;
      }
      if (kw <= 40 && state.interlockFaultReason?.startsWith(INTERLOCK_TAPPING_PREFIX)) {
        updates.interlockFaultReason = null;
      }
      const effectiveCoilOn = updates.coilOn ?? state.coilOn;
      const jobTargetTemp = JOB_ORDER_PRESETS[state.jobOrder]?.targetTempC ?? 1450;
      const isAlreadyMelted =
        state.isMeltingDone ||
        (state.sim.meltFraction >= 0.99 && state.sim.temperatureC >= Math.max(1420, jobTargetTemp));
      if (!isAlreadyMelted) {
        const shouldAutoMelt = canTriggerQuickMelt60s({
          controlPowerKeyOn: state.controlPowerKeyOn,
          masterPowerOn: state.masterPowerOn,
          ac1On: state.ac1On,
          coilOn: effectiveCoilOn,
          emergencyTripped: state.emergencyTripped,
          potensioKw: kw,
          powerSetpoint: clamped,
          chargingStep: state.chargingStep,
        });
        updates.isMeltingFastForward = shouldAutoMelt;
      } else {
        updates.isMeltingFastForward = false;
      }
      return updates;
    });
    clearResolvedSopViolation();
  },

  setPerformanceProfile: (profile: PerformanceProfile) => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('tungku_perf_profile', profile);
      } catch (e) {
        console.warn('Could not save performance profile to localStorage', e);
      }
    }
    set({ performanceProfile: profile });
  },

  launchSimulation: (profile?: PerformanceProfile) => {
    const selectedProfile = profile || get().performanceProfile;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('tungku_perf_profile', selectedProfile);
      } catch (e) {
        console.warn('Could not save performance profile to localStorage', e);
      }
    }
    set({
      isAppLaunched: true,
      isAboutModalOpen: false,
      isTutorialGuideOpen: false,
      performanceProfile: selectedProfile,
      cameraPreset: 'ppe-rack',
      cameraMode: 'pov',
    });
  },

  setIsAppLaunched: (launched: boolean) => set({ isAppLaunched: launched }),
  setAboutModalOpen: (open: boolean) => set({ isAboutModalOpen: open }),
  setTutorialGuideOpen: (open: boolean) => set({ isTutorialGuideOpen: open }),

  setHeatModalOpen: (open: boolean) => set({ isHeatModalOpen: open }),

  chargeHeatBatch: (recipe: HeatRecipe) => {
    inductionAudio.resume();
    inductionAudio.playClank();
    const state = get();
    const susMat = state.selectedMaterial || METAL_PRESETS.sus310;

    const baseMass = recipe.baseReturnKg + recipe.baseScrapKg;
    const alloyMass = recipe.alloyFeCrKg + recipe.alloyNiKg + recipe.fluxCaSiKg;
    const totalBatchWeight = baseMass + alloyMass;

    // Detect if this is an Alloy Addition to an existing hot melt
    if (state.furnaceMetalMassKg > 20 && state.sim.temperatureC > 300) {
      // HOT ALLOYING ADDITION (Conserves melt temperature!)
      const { newMassKg, newEnthalpyJ, newTempC, newMeltFraction } = mixAlloyBatch(
        state.sim.enthalpyJ,
        state.furnaceMetalMassKg,
        alloyMass > 0 ? alloyMass : 8.42,
        susMat
      );

      set({
        furnaceMetalMassKg: newMassKg,
        furnaceChargedFraction: Math.min(1.0, newMassKg / 250.0),
        isAlloysAdded: true,
        slagMassKg: state.slagMassKg + 1.2,
        isDeslagged: false,
        isHeatModalOpen: false,
        sim: {
          ...state.sim,
          enthalpyJ: newEnthalpyJ,
          temperatureC: newTempC,
          meltFraction: newMeltFraction,
        },
      });
    } else {
      // COLD BASE CHARGE (Initial furnace loading at ambient temperature)
      set({
        activeHeat: { ...recipe, totalWeightKg: totalBatchWeight },
        furnaceMetalMassKg: baseMass > 0 ? baseMass : 150.0,
        furnaceChargedFraction: Math.min(1.0, Math.max(0.1, totalBatchWeight / 250.0)),
        isColdChargeLoaded: true,
        isAlloysAdded: false,
        slagMassKg: 0.2,
        isDeslagged: false,
        isHeatModalOpen: false,
        ladleFilledFraction: 0.0,
        moldFilledFraction: 0.0,
        sim: createInitialSimState(susMat),
      });
    }
  },

  removeSlag: () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    set({
      slagMassKg: 0.0,
      isDeslagged: true,
    });
  },

  startNewHeatCycle: () => {
    const nextCounter = get().heatNumberCounter + 1;
    set({
      heatNumberCounter: nextCounter,
      furnaceChargedFraction: 0.0,
      furnaceMetalMassKg: 0.0,
      isColdChargeLoaded: false,
      isAlloysAdded: false,
      slagMassKg: 0.0,
      isDeslagged: false,
      activeHeat: null,
      ladleFilledFraction: 0.0,
      moldFilledFraction: 0.0,
      isHeatModalOpen: true,
      coilOn: false,
      powerSetpoint: 0.0,
      tiltAngle: 0.0,
      isTiltingForward: false,
      isTiltingBackward: false,
      isPouringStreamActive: false,
      isLadlePouringToMold: false,
    });
  },

  startFurnace: () => {
    if (!checkSopPrerequisites(8, 'Menekan Tombol START Inverter')) return;
    const {
      masterPowerOn,
      emergencyTripped,
      potensioKw,
      tiltAngle,
    } = get();

    if (!masterPowerOn) {
      set({ interlockFaultReason: 'INTERLOCK: Daya Utama Kabinet Belum Aktif!' });
      return;
    }
    if (emergencyTripped) {
      set({ interlockFaultReason: 'INTERLOCK: Tombol E-Stop Masih Terkunci!' });
      return;
    }

    if (tiltAngle > 30) {
      set({ interlockFaultReason: 'INTERLOCK: Kemiringan Tanur > 30°! Tegakkan tanur terlebih dahulu.' });
      return;
    }

    const currentKw = potensioKw ?? 0;
    const syncedPowerSetpoint = Math.max(0, Math.min(1.0, currentKw / 150));

    set({
      coilOn: true,
      ac1On: true,
      powerSetpoint: syncedPowerSetpoint,
      ...(isHoldingPowerKw(currentKw) ? { holdingPowerVerified: true } : {}),
      interlockFaultReason: null,
    });
    clearResolvedSopViolation();
  },

  stopFurnace: () => {
    set({ coilOn: false });
  },

  toggleFurnace: () => {
    const { coilOn, startFurnace, stopFurnace } = get();
    if (coilOn) {
      stopFurnace();
    } else {
      startFurnace();
    }
  },

  setPouringTarget: (target: 'ladle' | 'mold') => {
    set({ pouringTarget: target });
  },

  toggleXrayMode: () => {
    set((state) => ({ xrayMode: !state.xrayMode }));
  },

  setTimeScale: (val: number) => {
    set({ timeScale: Math.max(1, Math.min(val, 50)) });
  },

  setCameraPreset: (preset: CameraPreset) => {
    set({
      cameraPreset: preset,
      ...(preset !== 'ppe-rack' ? { selectedApdPreview: null, apdPreviewAnchor: null } : {}),
      selectedObjectGuide: null,
      objectGuideAnchor: null,
    });
  },

  setCameraMode: (mode: CameraMode) => {
    set({ cameraMode: mode });
  },

  setJoystickVector: (vec: { x: number; y: number }) => {
    // Analog joystick strictly drives POV walking, never moves overhead crane
    const prev = get().joystickVector;
    if (prev.x === vec.x && prev.y === vec.y) return;
    set({ joystickVector: { x: vec.x, y: vec.y } });
  },

  setIsRemoteHeld: (held: boolean) => {
    if (held && !checkSopPrerequisites(16, 'Mengambil Remot Kemiringan Tanur')) return;
    set({
      isRemoteHeld: held,
      ...(held
        ? {
            isCraneRemoteHeld: false,
            craneMoveDirs: { x: 0, y: 0, z: 0 },
            heldTool: 'none' as const,
            isLanceHeld: false,
            isHoldingLanceDip: false,
            isLanceDipping: false,
          }
        : {
            isTiltingForward: false,
            isTiltingBackward: false,
          }),
    });
  },

  enableAudio: () => {
    set({ audioEnabled: true });
  },

  setActiveHoverObject: (name: string | null) => {
    set({ activeHoverObject: name });
  },

  setIsDragging3DControl: (dragging: boolean) => {
    set({ isDragging3DControl: dragging });
  },

  startTiltSystem: () => {
    if (!checkSopPrerequisites(16, 'Menyalakan Sistem Hidrolik Tanur')) return;
    const { masterPowerOn, emergencyTripped } = get();
    if (!masterPowerOn || emergencyTripped) return;
    set({ tiltPowerOn: true, interlockFaultReason: null });
    clearResolvedSopViolation();
  },

  stopTiltSystem: () => {
    set({ tiltPowerOn: false, isTiltingForward: false, isTiltingBackward: false });
  },

  toggleTiltPermit: () => {
    const { masterPowerOn, emergencyTripped, tiltPermit } = get();
    if (!tiltPermit && !checkSopPrerequisites(16, 'Mengaktifkan Izin Miring (Tilt Permit)')) return;
    if (!masterPowerOn || emergencyTripped) return;
    set((state) => ({
      tiltPermit: !state.tiltPermit,
      ...(state.tiltPermit ? { isTiltingForward: false, isTiltingBackward: false } : {}),
    }));
  },

  toggleWaterPump: () => {
    set((s) => ({ isWaterPumpRunning: !s.isWaterPumpRunning }));
  },

  toggleHpu: () => {
    set((s) => ({ isHpuRunning: !s.isHpuRunning }));
  },

  toggleLadlePreheater: () => {
    set((s) => ({ isLadlePreheaterActive: !s.isLadlePreheaterActive }));
  },

  toggleFactoryLights: () => {
    set((s) => ({ factoryLightsOn: !s.factoryLightsOn }));
  },

  toggleExhaustFans: () => {
    set((s) => ({ exhaustFansOn: !s.exhaustFansOn }));
  },

  setIsAparHeld: (held: boolean, dockId?: string) => {
    const cur = get();
    if (held && !cur.emergencyTripped && !cur.sim.waterTripFault && !cur.interlockFaultReason) {
      if (!checkSopPrerequisites(3, 'Mengambil Tabung APAR')) return;
    }
    set({
      isAparHeld: held,
      heldAparDockId: held ? (dockId || 'apar-dock-1') : null,
      ...(held ? {} : { isAparSpraying: false }),
    });
  },

  setIsAparSpraying: (spraying: boolean) => {
    const state = get();
    if (spraying) {
      const updates: Partial<SimStoreState> = { isAparSpraying: true };
      // Real APAR logic: extinguishes fire & clears emergency circuit fault
      if (state.emergencyTripped || state.interlockFaultReason) {
        updates.emergencyTripped = false;
        updates.interlockFaultReason = null;
      }
      if (state.sim.waterTripFault) {
        updates.sim = { ...state.sim, waterTripFault: false };
      }
      // If crucible metal is severely overheated (>1680°C), foam helps knock down temperature slightly
      if (state.sim.temperatureC > 1650) {
        updates.sim = {
          ...(updates.sim || state.sim),
          temperatureC: Math.max(1600, state.sim.temperatureC - 15),
        };
      }
      set(updates);
    } else {
      set({ isAparSpraying: false });
    }
  },

  setIsCraneRemoteHeld: (held: boolean) => {
    if (held && !checkSopPrerequisites(16, 'Mengambil Remot Overhead Crane')) return;
    set({
      isCraneRemoteHeld: held,
      ...(held
        ? {
            isRemoteHeld: false,
            isTiltingForward: false,
            isTiltingBackward: false,
            heldTool: 'none' as const,
            isLanceHeld: false,
            isHoldingLanceDip: false,
            isLanceDipping: false,
          }
        : {
            craneMoveDirs: { x: 0, y: 0, z: 0 },
            isLadleControlOpen: false,
            isLadleCameraLocked: false,
          }),
    });
  },

  toggleCraneRemote: () => {
    const cur = get();
    if (!cur.isCraneRemoteHeld && !checkSopPrerequisites(16, 'Mengambil Remot Overhead Crane')) return;
    set((s) => {
      const next = !s.isCraneRemoteHeld;
      return {
        isCraneRemoteHeld: next,
        ...(next
          ? {
              isRemoteHeld: false,
              isTiltingForward: false,
              isTiltingBackward: false,
              heldTool: 'none' as const,
              isLanceHeld: false,
              isHoldingLanceDip: false,
              isLanceDipping: false,
            }
          : {
              craneMoveDirs: { x: 0, y: 0, z: 0 },
              isLadleControlOpen: false,
              isLadleCameraLocked: false,
            }),
      };
    });
  },

  startTiltingForward: () => {
    const st = get();
    const { masterPowerOn, emergencyTripped, tiltPowerOn, tiltPermit, potensioKw, cranePosition } = st;
    if (!checkSopPrerequisites(16, 'Memiringkan Tanur untuk Tapping')) return;
    if (potensioKw > 40) {
      reportSopViolation(
        16,
        'Memiringkan Tanur Saat Daya Masih Tinggi',
        `${INTERLOCK_TAPPING_PREFIX} Daya masih ${potensioKw} kW (> 40 kW)! Turunkan potensio kabinet ke 35 kW (Holding Power) terlebih dahulu sebelum memiringkan tungku.`
      );
      set({
        isTiltingForward: false,
        interlockFaultReason: `${INTERLOCK_TAPPING_PREFIX} Daya masih ${potensioKw} kW (> 40 kW)! Turunkan potensio kabinet ke 35 kW (Holding Power) terlebih dahulu sebelum memiringkan tungku.`,
      });
      return;
    }
    const isLadleUnderSpout =
      Math.hypot(cranePosition[0] - 0.0, cranePosition[2] - 1.16) <= 1.85 && cranePosition[1] <= 2.8;
    if (!isLadleUnderSpout) {
      reportSopViolation(
        17,
        'Memiringkan Tanur Tanpa Ladel di Bawah Moncong',
        'Langkah 17/20 BAHAYA TUMPAHAN LOGAM CAIR! Posisikan ladel tepat di depan moncong tanur [X: 0.0m, Z: 1.16m] menggunakan Remot Crane terlebih dahulu.'
      );
      return;
    }
    if (!masterPowerOn || emergencyTripped || !tiltPowerOn || !tiltPermit) return;
    set((state) => ({
      isTiltingForward: true,
      isTiltingBackward: false,
      ...(state.interlockFaultReason?.startsWith(INTERLOCK_TAPPING_PREFIX)
        ? { interlockFaultReason: null }
        : {}),
    }));
    clearResolvedSopViolation();
  },

  stopTiltingForward: () => {
    set({ isTiltingForward: false });
  },

  startTiltingBackward: () => {
    const { masterPowerOn, emergencyTripped, tiltPowerOn, tiltPermit } = get();
    if (!masterPowerOn || emergencyTripped || !tiltPowerOn || !tiltPermit) return;
    set({ isTiltingBackward: true, isTiltingForward: false });
  },

  stopTiltingBackward: () => {
    set({ isTiltingBackward: false });
  },

  setTiltAngle: (angle: number) => {
    const safeAngle = Number.isFinite(angle) ? angle : 0;
    set({ tiltAngle: Math.max(0, Math.min(90, safeAngle)) });
  },

  setLadleTiltDeg: (deg: number) => {
    const clamped = Math.max(0, Math.min(90, Number.isFinite(deg) ? deg : 0));
    const cur = get();
    if (clamped > cur.ladleTiltDeg) {
      if (clamped > 10 && !checkSopPrerequisites(17, 'Memiringkan Roda Kemudi Ladel')) return;
      if (clamped >= 24) {
        const [cx, , cz] = cur.cranePosition;
        const isAtSingleMold = Math.hypot(cx - 2.2, cz - 4.8) <= 2.0 || Math.hypot(cx - 3.7, cz - 4.8) <= 1.1;
        const isAtIngotMold = cur.pouringTarget === 'mold' && Math.hypot(cx - 0.0, cz - 0.96) <= 1.4;
        if (!isAtSingleMold && !isAtIngotMold) {
          reportSopViolation(
            18,
            'Menuang Ladel di Luar Area Cetakan',
            'Langkah 18/20 BAHAYA TUANG! Pindahkan ladel menggunakan Remot Crane ke atas Cetakan Pasir Tunggal [X: 2.2m, Z: 4.8m] terlebih dahulu sebelum membuka sudut tuang >= 26°.'
          );
          return;
        }
      }
    }
    set({ ladleTiltDeg: clamped });
  },

  setIsLadleCameraLocked: (locked: boolean) => {
    set({ isLadleCameraLocked: locked });
  },

  setIsLadleControlOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(17, 'Membuka Pengaturan Kemiringan Ladel')) return;
    set({ isLadleControlOpen: open });
  },

  resetLadle: () => {
    set((s) => ({
      ladleFilledFraction: 0.0,
      ladleTiltDeg: 0.0,
      isLadlePouringToMold: false,
      sim: {
        ...s.sim,
        ladleMetalMassKg: 0.0,
        ladleMetalTempC: s.selectedMaterial.ambientTempC,
        ladleIsSkulled: false,
      },
    }));
  },

  setCraneDestination: (dest: CraneDestination) => {
    if (dest !== 'manual' && !checkSopPrerequisites(16, 'Menggerakkan Crane Ladel')) return;
    if (dest !== 'manual') {
      const pos = CRANE_PRESET_POSITIONS[dest];
      set({ craneDestination: dest, craneTargetPosition: [...pos] });
    } else {
      set({ craneDestination: 'manual' });
    }
  },

  setCranePosition: (pos: [number, number, number]) => {
    set({ cranePosition: pos });
  },

  setCraneMoveDir: (axis: 'x' | 'y' | 'z', dir: number) => {
    if (dir !== 0 && !checkSopPrerequisites(16, 'Menggerakkan Crane Ladel')) return;
    set((state) => ({
      craneDestination: 'manual',
      craneMoveDirs: { ...state.craneMoveDirs, [axis]: dir },
    }));
  },

  setMoldState: (moldType: 'gear' | 'propeller' | 'ingot' | 'valve', updates: any) => {
    set((state) => ({
      molds: {
        ...state.molds,
        [moldType]: { ...state.molds[moldType], ...updates },
      },
    }));
  },

  pourFromLadleToMold: (amount: number, moldType: 'gear' | 'propeller' | 'ingot' | 'valve' = 'ingot') => {
    set((state) => {
      if (state.sim.ladleIsSkulled || state.ladleFilledFraction <= 0.005) {
        return { isLadlePouringToMold: false };
      }

      const effectiveMass = Math.max(state.sim.ladleMetalMassKg, state.ladleFilledFraction * 200.0);
      if (effectiveMass <= 0.2) {
        return { isLadlePouringToMold: false };
      }

      // Convert fractional pour amount to mass kg
      const transferKg = Math.min(effectiveMass, amount * 95.0);
      const newLadleMass = Math.max(0, effectiveMass - transferKg);
      const newLadleFraction = Math.max(0, newLadleMass / 200.0);

      const mold = state.molds[moldType] || { fillLevel: 0, isCooling: false, isSolid: false };
      const newFill = Math.min(1.0, mold.fillLevel + transferKg / 90.0);
      const newSingleFill = Math.min(1.0, state.singleMoldFillLevel + transferKg / 90.0);

      return {
        ladleFilledFraction: newLadleFraction,
        singleMoldFillLevel: newSingleFill,
        molds: {
          ...state.molds,
          [moldType]: {
            ...mold,
            fillLevel: newFill,
          },
        },
        moldFilledFraction: newFill,
        isLadlePouringToMold: transferKg > 0.01,
        sim: {
          ...state.sim,
          ladleMetalMassKg: newLadleMass,
        },
      };
    });
  },

  resetMold: () => {
    set({
      moldFilledFraction: 0.0,
      molds: {
        gear: { fillLevel: 0, isCooling: false, isSolid: false },
        propeller: { fillLevel: 0, isCooling: false, isSolid: false },
        ingot: { fillLevel: 0, isCooling: false, isSolid: false },
        valve: { fillLevel: 0, isCooling: false, isSolid: false },
      },
      isLadlePouringToMold: false,
    });
  },

  resetSimulation: () => {
    clearLanceDipTimers();
    const randomOrder = getRandomJobOrder();
    const matKey = getMaterialKeyForJob(randomOrder);
    const mat = METAL_PRESETS[matKey] || METAL_PRESETS.castIron;
    set({
      jobOrder: randomOrder,
      isJobOrderPinned: false,
      isJobOrderModalOpen: false,
      materialKey: matKey,
      selectedMaterial: mat,
      selectedFormula: null,
      isAlloyVerified: false,
      apdItems: { helmet: false, mask: false, apron: false, gloves: false, boots: false },
      equippedApdSlots: { helmet: null, mask: false, apron: null, gloves: null, boots: null },
      selectedApdPreview: null,
      apdPreviewAnchor: null,
      selectedObjectGuide: null,
      objectGuideAnchor: null,
      inspection: { bottom: false, wall: false, lip: false, mold: false },
      emergencyVerified: false,
      aparVerified: false,
      panelBreakerOn: false,
      coolingTowerSwitchOn: false,
      coolingPumpSwitchOn: false,
      waterPressureBar: 0.0,
      bushbar1On: false,
      bushbar2On: false,
      controlPowerKeyOn: false,
      ac1On: false,
      ac2Pressed: false,
      potensioKw: 0,
      preheatTimerRemaining: 15,
      isPreheatDone: false,
      scrapSortedDry: false,
      chargingStep: 0,
      slagCoagulantAdded: false,
      chemSampleVerified: false,
      ladlePreheatedVerified: false,
      holdingPowerVerified: false,
      fcdReactionActive: false,
      singleMoldFillLevel: 0.0,
      pigMoldFillLevel: 0.0,
      isSingleMoldCooling: false,
      isSingleMoldSolid: false,
      shutdownPotensioZero: false,
      shutdownAc2Off: false,
      shutdownBushbarOff: false,
      shutdownCoolingTowerOff: false,
      shutdownPanelBreakerOff: false,
      shutdownCoolingPumpOff: false,
      timeLapse5HoursActive: false,
      timeLapse5HoursDone: false,
      isReportCardOpen: false,
      coilOn: false,
      powerSetpoint: 0.0,
      transformerBreakerOn: false,
      masterPowerOn: false,
      emergencyTripped: false,
      tiltAngle: 0.0,
      furnaceChargedFraction: 0.0,
      furnaceMetalMassKg: 0.0,
      isColdChargeLoaded: false,
      isAlloysAdded: false,
      slagMassKg: 0.0,
      isDeslagged: false,
      interlockFaultReason: null,
      isTiltingForward: false,
      isTiltingBackward: false,
      ladleFilledFraction: 0.0,
      ladleTiltDeg: 0.0,
      isLadleCameraLocked: false,
      isLadleControlOpen: false,
      moldFilledFraction: 0.0,
      molds: {
        gear: { fillLevel: 0, isCooling: false, isSolid: false },
        propeller: { fillLevel: 0, isCooling: false, isSolid: false },
        ingot: { fillLevel: 0, isCooling: false, isSolid: false },
        valve: { fillLevel: 0, isCooling: false, isSolid: false },
      },
      isLadlePouringToMold: false,
      isPouringStreamActive: false,
      craneDestination: 'standby',
      cranePosition: [4.0, 0.0, 0.0],
      craneTargetPosition: [4.0, 0.0, 0.0],
      craneMoveDirs: { x: 0, y: 0, z: 0 },
      craneCollisionWarning: null,
      tiltPowerOn: false,
      tiltPermit: false,
      currentSopStepIndex: 0,
      sopStepCompletedMap: {},
      sopViolationAlert: null,
      sopViolationCount: 0,
      skippedSopSteps: {},
      cameraPreset: 'ppe-rack',
      cameraMode: 'pov',
      joystickVector: { x: 0, y: 0 },
      isRemoteHeld: false,
      isCraneRemoteHeld: false,
      activeHeat: DEFAULT_HEAT_RECIPE,
      isHeatModalOpen: false,
      isMeltingJobSheetOpen: false,
      isAparModalOpen: false,
      activeAparDockId: null,
      isScrapSortingModalOpen: false,
      isSequentialChargingModalOpen: false,
      isAparHeld: false,
      heldAparDockId: null,
      isAparSpraying: false,
      isLanceHeld: false,
      heldTool: 'none',
      isLanceOnRack: true,
      storedLancePos: [2.70, 1.42, 0.152],
      isLanceDipping: false,
      isHoldingLanceDip: false,
      isOperatorAtFurnaceDipZone: false,
      operatorDipZoneReason: 'not_on_platform',
      isMeltingFastForward: false,
      meltingCountdown: 60,
      isMeltingDone: false,
      isCabinetPanelModalOpen: false,
      isTiltControlModalOpen: false,
      isAboutModalOpen: false,
      isTutorialGuideOpen: false,
      lanceManualDepth: 0.0,
      immersionTempC: null,
      lastImmersionReading: null,
      sim: createInitialSimState(mat),
      history: [
        {
          timeSec: 0,
          tempC: mat.ambientTempC,
          meltFraction: 0.0,
          powerFraction: 0.0,
          phase: 'Idle',
        },
      ],
      lastHistorySampleTime: 0,
    });
  },

  // SOP Mode Actions
  isSopMode: false,
  toggleSopMode: () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    set((s) => ({
      isSopMode: !s.isSopMode,
      isSopPanelOpen: !s.isSopMode ? true : s.isSopPanelOpen,
    }));
  },
  currentSopStepIndex: 0,
  sopStepCompletedMap: {},
  setSopStepIndex: (index: number) => {
    inductionAudio.resume();
    inductionAudio.playClick();
    set({ currentSopStepIndex: Math.max(0, Math.min(SOP_STEPS.length - 1, index)) });
  },
  nextSopStep: () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    set((s) => ({ currentSopStepIndex: Math.min(SOP_STEPS.length - 1, s.currentSopStepIndex + 1) }));
  },
  prevSopStep: () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    set((s) => ({ currentSopStepIndex: Math.max(0, s.currentSopStepIndex - 1) }));
  },
  activeClue: null,
  setActiveClue: (clue: string | null) => set({ activeClue: clue }),
  isSopPanelOpen: false,
  setIsSopPanelOpen: (open: boolean) => set({ isSopPanelOpen: open }),
  sopViolationAlert: null,
  sopViolationCount: 0,
  skippedSopSteps: {},
  reportSopViolation,
  clearSopViolation: () => set({ sopViolationAlert: null }),

  // Pyrometer Lance
  isLanceHeld: false,
  setIsLanceHeld: (held: boolean) => {
    if (held && !checkSopPrerequisites(15, 'Mengambil Pirometer Celup')) return;
    if (!held) clearLanceDipTimers();
    set({
      isLanceHeld: held,
      heldTool: held ? 'lance' : 'none',
      ...(held
        ? {
            isLanceOnRack: false,
            isRemoteHeld: false,
            isTiltingForward: false,
            isTiltingBackward: false,
            isCraneRemoteHeld: false,
            craneMoveDirs: { x: 0, y: 0, z: 0 },
          }
        : {}),
      ...(!held ? { lanceManualDepth: 0.0, isHoldingLanceDip: false, isLanceDipping: false } : {}),
    });
  },
  isLanceDipping: false,
  isHoldingLanceDip: false,
  isOperatorAtFurnaceDipZone: false,
  operatorDipZoneReason: 'not_on_platform',
  setOperatorDipZoneStatus: (isReady: boolean, reason: OperatorDipZoneReason) => {
    const cur = get();
    if (cur.isOperatorAtFurnaceDipZone === isReady && cur.operatorDipZoneReason === reason) return;
    if (!isReady && (cur.isHoldingLanceDip || cur.isLanceDipping || cur.lanceManualDepth > 0)) {
      clearLanceDipTimers();
      set({
        isOperatorAtFurnaceDipZone: isReady,
        operatorDipZoneReason: reason,
        isHoldingLanceDip: false,
        isLanceDipping: false,
        lanceManualDepth: 0.0,
      });
      return;
    }
    set({ isOperatorAtFurnaceDipZone: isReady, operatorDipZoneReason: reason });
  },
  setIsHoldingLanceDip: (holding: boolean) => {
    if (holding) {
      if (!checkSopPrerequisites(15, 'Mencelupkan Sensor Pirometer')) return;
      const cur = get();
      if (cur.potensioKw > 40 || !cur.coilOn || !isHoldingPowerKw(cur.potensioKw)) {
        reportSopViolation(
          16,
          'Mencelupkan Pirometer Sebelum Daya Holding 35 kW',
          `Langkah 16/20 salah urutan! Turunkan daya kabinet inverter ke 35 kW (Holding 30-40 kW, saat ini ${Math.round(cur.potensioKw)} kW) sebelum mencelupkan pirometer.`
        );
        return;
      }
      if (!cur.isOperatorAtFurnaceDipZone) {
        const posMsg =
          cur.operatorDipZoneReason === 'not_facing_furnace'
            ? 'Arahkan pandangan Anda menghadap langsung ke mulut krusibel tungku induksi di depan pagar panggung sebelum mencelupkan pirometer.'
            : 'Posisi operator belum sesuai prosedur! Naik tangga ke atas panggung dan berdiri di depan pagar pengaman tungku induksi sebelum mencelupkan pirometer.';
        reportSopViolation(
          16,
          'Mencelupkan Pirometer di Luar Panggung Depan Tungku',
          posMsg,
          { isSoftWarning: true }
        );
        return;
      }
    }
    set({ isHoldingLanceDip: holding });
  },
  lanceManualDepth: 0.0,
  setLanceManualDepth: (depth: number) => {
    set({ lanceManualDepth: Math.max(0.0, Math.min(1.0, depth)) });
  },
  recordImmersionReading: (tempC: number) => {
    const s = get();
    if (!checkSopPrerequisites(15, 'Merekam Suhu Pirometer')) return;
    if (s.potensioKw > 40 || !s.coilOn || !isHoldingPowerKw(s.potensioKw)) {
      reportSopViolation(
        16,
        'Mengukur Suhu Saat Daya Bukan 35 kW Holding',
        `Langkah 16/20 salah urutan! Turunkan daya ke 35 kW Holding terlebih dahulu (saat ini ${Math.round(s.potensioKw)} kW).`
      );
      return;
    }
    if (!s.isOperatorAtFurnaceDipZone) return;
    inductionAudio.playBeep();
    set({
      immersionTempC: tempC,
      lastImmersionReading: { tempC, timeSec: s.sim.simTimeSeconds },
    });
    clearResolvedSopViolation();
  },
  immersionTempC: null,
  lastImmersionReading: null,
  triggerLanceDip: () => {
    const s = get();
    if (s.isLanceDipping) return;
    if (!checkSopPrerequisites(15, 'Mencelupkan Sensor Pirometer')) return;
    if (s.potensioKw > 40 || !s.coilOn || !isHoldingPowerKw(s.potensioKw)) {
      reportSopViolation(
        16,
        'Mencelupkan Pirometer Sebelum Daya Holding 35 kW',
        `Langkah 16/20 salah urutan! Turunkan daya kabinet inverter ke 35 kW (Holding 30-40 kW, saat ini ${Math.round(s.potensioKw)} kW) terlebih dahulu.`
      );
      return;
    }
    if (!s.isOperatorAtFurnaceDipZone) {
      const posMsg =
        s.operatorDipZoneReason === 'not_facing_furnace'
          ? 'Arahkan pandangan Anda menghadap langsung ke mulut krusibel tungku induksi di depan pagar panggung sebelum mencelupkan pirometer.'
          : 'Posisi operator belum sesuai prosedur! Naik tangga ke atas panggung dan berdiri di depan pagar pengaman tungku induksi sebelum mencelupkan pirometer.';
      reportSopViolation(
        16,
        'Mencelupkan Pirometer di Luar Panggung Depan Tungku',
        posMsg,
        { isSoftWarning: true }
      );
      return;
    }
    clearLanceDipTimers();
    inductionAudio.resume();
    inductionAudio.playClick();
    // Keep operator POV camera untouched on the platform; only dip the handheld lance into the melt bath
    set({ isLanceHeld: true, isLanceDipping: true, lanceManualDepth: 1.0 });

    lanceDipBeepTimer = setTimeout(() => {
      lanceDipBeepTimer = null;
      const cur = get();
      if (!cur.isLanceHeld || !cur.isOperatorAtFurnaceDipZone) return;
      const currentSim = cur.sim;
      const measured = Math.round(currentSim.temperatureC * 10) / 10;
      inductionAudio.playBeep();
      set({
        immersionTempC: measured,
        lastImmersionReading: { tempC: measured, timeSec: currentSim.simTimeSeconds },
      });
      clearResolvedSopViolation();
    }, 2000);

    lanceDipEndTimer = setTimeout(() => {
      lanceDipEndTimer = null;
      set({ isLanceDipping: false, lanceManualDepth: 0.0 });
    }, 3600);
  },
  resetImmersionTemp: () => set({ immersionTempC: null, lastImmersionReading: null }),

  // Stored Lance Floor Position (Under User Feet or On Pegboard Stand)
  storedLancePos: [2.70, 1.42, 0.152],
  isLanceOnRack: true,
  storeLanceAtPos: (pos: [number, number, number]) => {
    set({ storedLancePos: pos });
  },
  returnLanceToRack: () => {
    clearLanceDipTimers();
    set({
      isLanceHeld: false,
      heldTool: 'none',
      isLanceOnRack: true,
      storedLancePos: [2.70, 1.42, 0.152],
      lanceManualDepth: 0.0,
      isHoldingLanceDip: false,
      isLanceDipping: false,
    });
  },

  // Handheld Foundry Tools System (Exclusive: Lance / Shovel / Skimmer)
  heldTool: 'none',
  setHeldTool: (tool: 'none' | 'lance' | 'shovel' | 'skimmer') => {
    if (tool === 'lance' && !checkSopPrerequisites(15, 'Mengambil Pirometer Celup')) return;
    if ((tool === 'shovel' || tool === 'skimmer') && !checkSopPrerequisites(14, `Mengambil ${tool === 'shovel' ? 'Skop Koagulan' : 'Serokan Terak'}`)) {
      return;
    }
    if (tool === 'skimmer' && !get().slagCoagulantAdded) {
      reportSopViolation(
        15,
        'Mengambil Serokan Terak Sebelum Penaburan Koagulan',
        'Langkah 15/20 salah urutan! Gunakan Skop Koagulan untuk menaburkan bubuk pengikat terak terlebih dahulu sebelum mengambil Serokan Terak.'
      );
      return;
    }
    if (tool !== 'lance') clearLanceDipTimers();
    set({
      heldTool: tool,
      isLanceHeld: tool === 'lance',
      ...(tool !== 'none'
        ? {
            isRemoteHeld: false,
            isTiltingForward: false,
            isTiltingBackward: false,
            isCraneRemoteHeld: false,
            craneMoveDirs: { x: 0, y: 0, z: 0 },
          }
        : {}),
      ...(tool === 'lance' ? { isLanceOnRack: false } : {}),
      ...(tool !== 'lance' ? { lanceManualDepth: 0.0, isHoldingLanceDip: false, isLanceDipping: false } : {}),
    });
  },
  isCoagulantModalOpen: false,
  setCoagulantModalOpen: (open: boolean) => {
    if (open && !checkSopPrerequisites(14, 'Mengambil Bubuk Koagulan')) return;
    set({ isCoagulantModalOpen: open });
  },
  coagulantDoseKg: 1.0,
  setCoagulantDoseKg: (kg: number) => set({ coagulantDoseKg: kg }),
  isShovelFilled: false,
  setIsShovelFilled: (filled: boolean) => set({ isShovelFilled: filled }),
  setPotensioHolding35Kw: () => {
    if (!checkSopPrerequisites(15, 'Menurunkan Daya ke 35 kW Holding')) return;
    inductionAudio.resume();
    inductionAudio.playClick();
    set((state) => ({
      potensioKw: 35,
      powerSetpoint: 35 / 150,
      shutdownPotensioZero: false,
      holdingPowerVerified: true,
      coilOn: true,
      ac1On: true,
      masterPowerOn: true,
      controlPowerKeyOn: true,
      ...(state.interlockFaultReason?.startsWith(INTERLOCK_TAPPING_PREFIX)
        ? { interlockFaultReason: null }
        : {}),
    }));
    clearResolvedSopViolation();
  },

  // Automatic 60s Pull-Power Melting Time-Lapse (Step 14)
  isMeltingFastForward: false,
  meltingCountdown: 60,
  isMeltingDone: false,
  triggerQuickMelt60s: () => {
    const state = get();
    if (state.isMeltingDone || !canTriggerQuickMelt60s(state)) return;
    inductionAudio.resume();
    inductionAudio.playClick();
    set({
      isMeltingFastForward: true,
      panelBreakerOn: true,
      transformerBreakerOn: true,
      coolingTowerSwitchOn: true,
      coolingPumpSwitchOn: true,
      isWaterPumpRunning: true,
      waterPressureBar: Math.max(state.waterPressureBar, 3.2),
      chargingStep: Math.max(state.chargingStep, 3),
      furnaceChargedFraction: Math.max(state.furnaceChargedFraction, 1.0),
      furnaceMetalMassKg: Math.max(state.furnaceMetalMassKg, 250),
      isColdChargeLoaded: true,
      isAlloysAdded: true,
      interlockFaultReason: null,
    });
  },

  // Floating Cabinet Control Panel Modal & White Tilt Console Modal
  isCabinetPanelModalOpen: false,
  setCabinetPanelModalOpen: (open: boolean) =>
    set({
      isCabinetPanelModalOpen: open,
      ...(open ? { isTiltControlModalOpen: false } : {}),
    }),
  isTiltControlModalOpen: false,
  setTiltControlModalOpen: (open: boolean) =>
    set({
      isTiltControlModalOpen: open,
      ...(open ? { isCabinetPanelModalOpen: false } : {}),
    }),

  // Transient Simulation Step with Throttled React UI Sync
  tick: (dtRealSeconds: number) => {
    const state = get();

    // 1. Rigorous Safety & Interlock Validation
    const isTiltSafe = state.tiltAngle <= 30.0;
    const isEffectiveCoilOn =
      state.masterPowerOn &&
      !state.emergencyTripped &&
      state.coilOn &&
      isTiltSafe;

    const canTilt =
      state.masterPowerOn &&
      !state.emergencyTripped &&
      state.tiltPowerOn &&
      state.tiltPermit;

    // 2. Advance Physics Subsystems
    const inputs: SimInputs = {
      coilOn: isEffectiveCoilOn,
      powerSetpoint: isEffectiveCoilOn ? state.powerSetpoint : 0,
      timeScale: state.timeScale,
      isWaterPumpRunning: state.coolingPumpSwitchOn,
      isHpuRunning: true,
      isLadlePreheaterActive: true,
      tiltAngleDeg: state.tiltAngle,
      currentMetalMassKg: state.furnaceMetalMassKg,
    };

    const newSim = stepSimulation(state.sim, dtRealSeconds, inputs, state.selectedMaterial);

    // 2b. Automatic 60-second Pull-Power Melting Time-Lapse (Step 14, mirrors Step 10 Pre-heating)
    // Auto-starts once Step 13 charging is done and potensio is raised to 150 kW; pauses cleanly if power drops.
    let newCountdown = state.meltingCountdown;
    let newIsMeltingDone = state.isMeltingDone;
    const jobTargetTemp = JOB_ORDER_PRESETS[state.jobOrder]?.targetTempC ?? 1450;
    const isAlreadyFullLiquid =
      state.sim.meltFraction >= 0.99 && state.sim.temperatureC >= Math.max(1420, jobTargetTemp);
    if (isAlreadyFullLiquid && !newIsMeltingDone && state.chargingStep >= 3 && !state.isMeltingFastForward) {
      newIsMeltingDone = true;
      newCountdown = 0;
    }

    const canAutoMeltNow = !newIsMeltingDone && canTriggerQuickMelt60s(state);
    let newFastForward = canAutoMeltNow;

    if (newFastForward) {
      newCountdown = Math.max(0, newCountdown - dtRealSeconds);
      const progress = Math.min(1.0, (60 - newCountdown) / 60);

      const targetMeltTemp = Math.max(1450, jobTargetTemp + 10);
      const baseTemp = 25;
      const targetTemp = baseTemp + progress * (targetMeltTemp - baseTemp);

      if (newSim.temperatureC < targetTemp) {
        newSim.temperatureC = targetTemp;
      }
      if (newSim.meltFraction < progress) {
        newSim.meltFraction = progress;
      }

      const m = state.furnaceMetalMassKg || 250;
      const mat = state.selectedMaterial;
      const H_s = m * mat.specificHeatSolid * (mat.meltingPointC - mat.ambientTempC);
      const H_l = H_s + m * mat.latentHeatFusion;

      if (progress >= 1.0) {
        newSim.phase = 'Liquid';
        newSim.temperatureC = Math.max(newSim.temperatureC, targetMeltTemp);
        newSim.meltFraction = 1.0;
        newSim.enthalpyJ = H_l + m * mat.specificHeatLiquid * Math.max(0, newSim.temperatureC - mat.meltingPointC);
        newFastForward = false;
        newIsMeltingDone = true;
        inductionAudio.playSuccess();
      } else {
        if (progress > 0.05 && progress < 0.95) {
          newSim.phase = 'Melting';
        }
        if (targetTemp < mat.meltingPointC) {
          newSim.enthalpyJ = m * mat.specificHeatSolid * (targetTemp - mat.ambientTempC);
        } else {
          newSim.enthalpyJ = H_l + m * mat.specificHeatLiquid * Math.max(0, targetTemp - mat.meltingPointC);
        }
      }
    }

    // 2c. Molten Metal Superheat Holding Continuity
    // Prevents artificial re-freezing between melting, deslagging, pyrometer dipping, and tapping
    if (!newFastForward && state.chargingStep >= 3 && (state.sim.meltFraction >= 0.90 || state.sim.temperatureC >= 1200)) {
      if (state.potensioKw >= 20 || state.coilOn || state.tiltAngle >= 20.0) {
        const minHoldTemp = Math.max(1380, jobTargetTemp - 10);
        const holdTargetTemp = Math.max(1420, jobTargetTemp + 5);
        if (newSim.temperatureC < minHoldTemp) {
          newSim.temperatureC = Math.max(newSim.temperatureC, holdTargetTemp);
          newSim.meltFraction = 1.0;
          newSim.phase = 'Liquid';
          const m = state.furnaceMetalMassKg || 250;
          const mat = state.selectedMaterial;
          const H_s = m * mat.specificHeatSolid * (mat.meltingPointC - mat.ambientTempC);
          const H_l = H_s + m * mat.latentHeatFusion;
          newSim.enthalpyJ = H_l + m * mat.specificHeatLiquid * Math.max(0, newSim.temperatureC - mat.meltingPointC);
        }
      }
    }

    // 3. Tilting Mechanical Motion
    const safeDt = Number.isFinite(dtRealSeconds) ? Math.max(0, Math.min(dtRealSeconds, 0.1)) : 0;
    let currentTilt = Number.isFinite(state.tiltAngle) ? Math.max(0, Math.min(90, state.tiltAngle)) : 0;
    const tiltSpeedDegPerSec = 16.0;
    if (canTilt && state.isTiltingForward && state.potensioKw <= 40) {
      currentTilt = Math.min(90.0, currentTilt + tiltSpeedDegPerSec * safeDt);
    } else if (canTilt && state.isTiltingBackward) {
      currentTilt = Math.max(0.0, currentTilt - tiltSpeedDegPerSec * safeDt);
    }

    // 4. Physical Pouring Mechanics & Mass Conservation
    const remainingFraction = Math.min(1.0, Math.max(0, state.furnaceMetalMassKg / 250.0));
    const reqTiltDeg = 30.0 + (1.0 - Math.pow(Math.max(0, remainingFraction), 0.6)) * 45.0;
    const canPour =
      currentTilt >= reqTiltDeg &&
      state.furnaceMetalMassKg > 0.5 &&
      newSim.meltFraction > 0.05;

    let newFurnaceMassKg = state.furnaceMetalMassKg;
    let newLadleMassKg = newSim.ladleMetalMassKg;
    let newLadleMetalTempC = newSim.ladleMetalTempC;
    let newLadlePreheatedVerified = state.ladlePreheatedVerified;

    if (canPour) {
      const overflowDeg = Math.max(0.5, currentTilt - reqTiltDeg);
      const pourRateKgPerSec = 48.0 * Math.min(1.0, overflowDeg / 5.0) * newSim.meltFraction;
      const pouredKg = Math.min(newFurnaceMassKg, pourRateKgPerSec * dtRealSeconds);

      const cranePos = state.cranePosition;
      const isLadleUnderSpout =
        state.pouringTarget === 'ladle' &&
        (state.craneDestination === 'furnace' ||
          (Math.hypot(cranePos[0] - 0.0, cranePos[2] - 1.16) <= 1.85 && cranePos[1] <= 2.8));

      newFurnaceMassKg = Math.max(0, newFurnaceMassKg - pouredKg);
      if (newFurnaceMassKg <= 0.8) {
        newFurnaceMassKg = 0;
      }

      if (isLadleUnderSpout) {
        newLadlePreheatedVerified = true;
        const prevMass = newLadleMassKg;
        newLadleMassKg = Math.min(250.0, newLadleMassKg + pouredKg);

        // When ladle reaches full capacity during tapping, finish emptying the crucible cleanly
        if (newLadleMassKg >= 200.0 && newFurnaceMassKg <= 35.0) {
          newFurnaceMassKg = 0;
        }

        const isPreheated = newSim.ladleRefractoryTempC >= 500.0;
        const entryTempDrop = isPreheated ? 30.0 : 120.0;
        const streamTemp = Math.max(newSim.temperatureC - entryTempDrop, state.selectedMaterial.ambientTempC);

        if (prevMass < 0.5) {
          newLadleMetalTempC = streamTemp;
        } else {
          newLadleMetalTempC = (newLadleMetalTempC * prevMass + streamTemp * pouredKg) / (prevMass + pouredKg);
        }
      }
    }

    const newLadleFraction = Math.min(1.0, newLadleMassKg / 200.0);
    const newFurnaceChargedFraction = Math.min(1.0, newFurnaceMassKg / 250.0);
    newSim.ladleMetalMassKg = newLadleMassKg;
    newSim.ladleMetalTempC = newLadleMetalTempC;

    // 5. Update history ring buffer periodically
    let newHistory = state.history;
    let newLastSampleTime = state.lastHistorySampleTime;

    let newPreheatTimer = state.preheatTimerRemaining;
    let newIsPreheatDone = state.isPreheatDone;
    if (state.coilOn && state.potensioKw >= 10 && !state.isPreheatDone) {
      newPreheatTimer = Math.max(0, state.preheatTimerRemaining - dtRealSeconds);
      if (newPreheatTimer <= 0) {
        newIsPreheatDone = true;
        inductionAudio.playBeep();
      }
    }

    if (newSim.simTimeSeconds - state.lastHistorySampleTime >= HISTORY_SAMPLE_INTERVAL_SEC) {
      newLastSampleTime = newSim.simTimeSeconds;
      const point: HistoryPoint = {
        timeSec: Math.round(newSim.simTimeSeconds),
        tempC: Math.round(newSim.temperatureC * 10) / 10,
        meltFraction: Math.round(newSim.meltFraction * 1000) / 1000,
        powerFraction: Math.round(newSim.powerFraction * 100) / 100,
        phase: newSim.phase,
      };

      newHistory = [...state.history, point];
      if (newHistory.length > MAX_HISTORY_POINTS) {
        newHistory = newHistory.slice(newHistory.length - MAX_HISTORY_POINTS);
      }
    }

    // 6. Validate SOP criteria across all 20 Scenes (supports soft-skipped steps & retroactive completion)
    let updatedStepIndex = state.currentSopStepIndex;
    let updatedCompletedMap = state.sopStepCompletedMap;
    let shouldOpenReportCard = false;
    let shouldPlayFanfare = false;

    const evalStepPassed = (stepNum: number): boolean => {
      switch (stepNum) {
        case 1:
          return (
            state.apdItems.helmet &&
            state.apdItems.mask &&
            state.apdItems.apron &&
            state.apdItems.gloves &&
            state.apdItems.boots
          );
        case 2:
          return state.isJobOrderPinned;
        case 3:
          return (
            state.inspection.bottom &&
            state.inspection.wall &&
            state.inspection.lip &&
            state.inspection.mold
          );
        case 4:
          return !state.emergencyTripped && state.emergencyVerified && state.aparVerified;
        case 5:
          return state.panelBreakerOn && state.transformerBreakerOn;
        case 6:
          return state.coolingTowerSwitchOn;
        case 7:
          return state.coolingPumpSwitchOn && state.waterPressureBar >= 2.5;
        case 8:
          return state.controlPowerKeyOn && state.masterPowerOn;
        case 9:
          return state.ac1On || state.coilOn;
        case 10:
          return state.potensioKw >= 10 && newIsPreheatDone;
        case 11:
          return state.selectedFormula === state.jobOrder && state.isAlloyVerified;
        case 12:
          return state.scrapSortedDry;
        case 13:
          return state.chargingStep >= 3 && newFurnaceChargedFraction >= 0.85;
        case 14:
          return (
            state.potensioKw >= 140 &&
            (newIsMeltingDone || (!newFastForward && (newSim.meltFraction >= 0.85 || newSim.temperatureC >= 1150)))
          );
        case 15:
          return state.slagCoagulantAdded && state.isDeslagged && state.chemSampleVerified;
        case 16: {
          const currentOrderDetails = JOB_ORDER_PRESETS[state.jobOrder];
          const minTargetTemp = currentOrderDetails
            ? currentOrderDetails.targetTempC - currentOrderDetails.targetToleranceC
            : 1370;
          const isHoldingReady =
            (state.holdingPowerVerified || (state.coilOn && isHoldingPowerKw(state.potensioKw))) &&
            state.potensioKw <= 40;
          return isHoldingReady && state.immersionTempC !== null && state.immersionTempC >= minTargetTemp;
        }
        case 17:
          if (
            state.potensioKw <= 40 &&
            (newLadlePreheatedVerified || state.isLadlePreheaterActive) &&
            newLadleFraction >= 0.60
          ) {
            newLadlePreheatedVerified = true;
            return true;
          }
          return false;
        case 18: {
          const [cx, , cz] = state.cranePosition;
          const isReturnedToStandby =
            Math.hypot(cx - 4.0, cz - 0.0) <= 1.25 && !state.isLadlePouringToMold && state.ladleTiltDeg <= 10;
          return state.singleMoldFillLevel >= 0.90 && isReturnedToStandby;
        }
        case 19:
          return (
            state.shutdownPotensioZero &&
            state.shutdownAc2Off &&
            state.shutdownCoolingTowerOff &&
            state.shutdownPanelBreakerOff
          );
        case 20:
          return state.timeLapse5HoursDone && state.shutdownCoolingPumpOff && !state.coolingPumpSwitchOn;
        default:
          return false;
      }
    };

    if (state.isSopMode) {
      let anyStepNewlyCompleted = false;
      let highestNewlyCompletedStep = 0;

      for (let stepNum = 1; stepNum <= SOP_STEPS.length; stepNum++) {
        if (!updatedCompletedMap[stepNum] && evalStepPassed(stepNum)) {
          if (!anyStepNewlyCompleted) {
            updatedCompletedMap = { ...state.sopStepCompletedMap };
            anyStepNewlyCompleted = true;
          }
          updatedCompletedMap[stepNum] = true;
          highestNewlyCompletedStep = Math.max(highestNewlyCompletedStep, stepNum);

          if (stepNum === 20) {
            shouldOpenReportCard = true;
            shouldPlayFanfare = true;
          }
        }
      }

      if (anyStepNewlyCompleted) {
        inductionAudio.playSuccess();
        // Advance focused step when the currently viewed step (or a downstream step after a soft skip) passes
        if (updatedCompletedMap[state.currentSopStepIndex + 1] || highestNewlyCompletedStep > state.currentSopStepIndex + 1) {
          updatedStepIndex = Math.min(SOP_STEPS.length - 1, highestNewlyCompletedStep);
        }
      }
    } else {
      // Even when SOP panel isn't toggled open, silently record completed SOP milestones for accurate Rapor grading
      let silentChanged = false;
      for (let stepNum = 1; stepNum <= SOP_STEPS.length; stepNum++) {
        if (!updatedCompletedMap[stepNum] && evalStepPassed(stepNum)) {
          if (!silentChanged) {
            updatedCompletedMap = { ...state.sopStepCompletedMap };
            silentChanged = true;
          }
          updatedCompletedMap[stepNum] = true;
          if (stepNum === 20) {
            shouldOpenReportCard = true;
            shouldPlayFanfare = true;
          }
        }
      }
    }

    const triggeredWaterFault = newSim.waterTripFault && !state.sim.waterTripFault;
    const isCompletedMapChanged = updatedCompletedMap !== state.sopStepCompletedMap;

    // 7. Throttled UI State Commit (10 Hz / every 125ms or discrete state changes)
    const now = performance.now();
    const isStateChanged =
      canPour !== state.isPouringStreamActive ||
      stepIdxChanged(state.currentSopStepIndex, updatedStepIndex) ||
      isCompletedMapChanged ||
      shouldOpenReportCard ||
      (newSim.waterTripFault !== state.sim.waterTripFault) ||
      (newFastForward !== state.isMeltingFastForward) ||
      (newIsMeltingDone !== state.isMeltingDone);

    if (now - lastUiSyncTimestamp >= 125 || isStateChanged) {
      lastUiSyncTimestamp = now;
      set({
        sim: newSim,
        tiltAngle: currentTilt,
        furnaceMetalMassKg: newFurnaceMassKg,
        furnaceChargedFraction: newFurnaceChargedFraction,
        ladleFilledFraction: newLadleFraction,
        ladlePreheatedVerified: newLadlePreheatedVerified,
        isPouringStreamActive: canPour,
        history: newHistory,
        lastHistorySampleTime: newLastSampleTime,
        sopStepCompletedMap: updatedCompletedMap,
        currentSopStepIndex: updatedStepIndex,
        preheatTimerRemaining: newPreheatTimer,
        isPreheatDone: newIsPreheatDone,
        isMeltingFastForward: newFastForward,
        meltingCountdown: newCountdown,
        isMeltingDone: newIsMeltingDone,
        ...(triggeredWaterFault
          ? {
              coilOn: false,
              interlockFaultReason:
                'PROTEKSI AIR PENDINGIN: Pompa Air Pendingin mati atau suhu air > 55°C! Nyalakan Pompa Sistem Cooling di dinding lalu tekan RESET.',
            }
          : {}),
        ...(shouldOpenReportCard ? { isReportCardOpen: true } : {}),
      });
      if (shouldPlayFanfare) {
        inductionAudio.playFanfare();
      }
      clearResolvedSopViolation();
    } else {
      // Keep store state in sync for direct 3D access via getState() without re-rendering React
      state.sim = newSim;
      state.tiltAngle = currentTilt;
      state.furnaceMetalMassKg = newFurnaceMassKg;
      state.furnaceChargedFraction = newFurnaceChargedFraction;
      state.ladleFilledFraction = newLadleFraction;
      state.ladlePreheatedVerified = newLadlePreheatedVerified;
      state.isPouringStreamActive = canPour;
      state.preheatTimerRemaining = newPreheatTimer;
      state.isPreheatDone = newIsPreheatDone;
      state.isMeltingFastForward = newFastForward;
      state.meltingCountdown = newCountdown;
      state.isMeltingDone = newIsMeltingDone;
    }
  },
  });
});

function stepIdxChanged(a: number, b: number) {
  return a !== b;
}
