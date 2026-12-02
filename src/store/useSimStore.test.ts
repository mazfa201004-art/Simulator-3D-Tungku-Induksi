import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useSimStore, JOB_ORDER_PRESETS, getMaterialKeyForJob, calculateStudentScore, SOP_STEPS } from './useSimStore';
import { APD_GUIDES, APD_GUIDE_LIST } from '../sim/apdGuides';
import { SOP_PROVISION_GUIDES, DIRECT_OBJECT_GUIDES } from '../sim/sopStepGuides';
import { resolveCraneMovement } from '../sim/craneCollision';
import { computeViewportProfile } from '../scene/hud/useViewportProfile';
import { evaluateFurnaceDipZone } from '../scene/camera/CameraRig';

const INITIAL_LAUNCHED_STATE = useSimStore.getState().isAppLaunched;
const INITIAL_CAMERA_PRESET = useSimStore.getState().cameraPreset;

function seedPrerequisitesThrough(stepInclusive: number) {
  const s = useSimStore.getState();
  const preset = JOB_ORDER_PRESETS[s.jobOrder];
  const minTargetTemp = preset ? preset.targetTempC : 1450;
  const completed: Record<number, boolean> = {};
  for (let i = 1; i <= stepInclusive; i++) {
    completed[i] = true;
  }
  useSimStore.setState({
    sopStepCompletedMap: completed,
    ...(stepInclusive >= 1
      ? {
          apdItems: { helmet: true, mask: true, apron: true, gloves: true, boots: true },
          equippedApdSlots: { helmet: 0, mask: true, apron: 0, gloves: 0, boots: 0 },
        }
      : {}),
    ...(stepInclusive >= 2 ? { isJobOrderPinned: true } : {}),
    ...(stepInclusive >= 3 ? { inspection: { bottom: true, wall: true, lip: true, mold: true } } : {}),
    ...(stepInclusive >= 4 ? { emergencyVerified: true, aparVerified: true, emergencyTripped: false } : {}),
    ...(stepInclusive >= 5 ? { panelBreakerOn: true, transformerBreakerOn: true } : {}),
    ...(stepInclusive >= 6 ? { coolingTowerSwitchOn: true } : {}),
    ...(stepInclusive >= 7 ? { coolingPumpSwitchOn: true, isWaterPumpRunning: true, waterPressureBar: 3.2 } : {}),
    ...(stepInclusive >= 8 ? { controlPowerKeyOn: true, masterPowerOn: true } : {}),
    ...(stepInclusive >= 9 ? { ac1On: true, coilOn: true, bushbar1On: true, bushbar2On: true } : {}),
    ...(stepInclusive >= 10 ? { isPreheatDone: true, preheatTimerRemaining: 0 } : {}),
    ...(stepInclusive >= 11 ? { selectedFormula: s.jobOrder, isAlloyVerified: true } : {}),
    ...(stepInclusive >= 12 ? { scrapSortedDry: true } : {}),
    ...(stepInclusive >= 13
      ? { chargingStep: 3, furnaceChargedFraction: 1.0, furnaceMetalMassKg: 250, isColdChargeLoaded: true }
      : {}),
    ...(stepInclusive >= 14
      ? {
          isMeltingDone: true,
          meltingCountdown: 0,
          isMeltingFastForward: false,
          sim: { ...s.sim, temperatureC: minTargetTemp + 10, meltFraction: 1.0, phase: 'Liquid' },
        }
      : {}),
    ...(stepInclusive >= 15 ? { slagCoagulantAdded: true, isDeslagged: true, chemSampleVerified: true } : {}),
    ...(stepInclusive >= 16
      ? {
          potensioKw: 35,
          powerSetpoint: 35 / 150,
          holdingPowerVerified: true,
          immersionTempC: minTargetTemp,
        }
      : {}),
    ...(stepInclusive >= 17
      ? {
          ladleFilledFraction: 0.80,
          ladlePreheatedVerified: true,
          sim: {
            ...useSimStore.getState().sim,
            ladleMetalMassKg: 160,
            temperatureC: minTargetTemp,
            meltFraction: 1.0,
            phase: 'Liquid',
          },
        }
      : {}),
    ...(stepInclusive >= 18 ? { singleMoldFillLevel: 1.0, ladleTiltDeg: 0, cranePosition: [4.0, 0, 0] } : {}),
    ...(stepInclusive >= 19
      ? {
          potensioKw: 0,
          powerSetpoint: 0,
          ac1On: false,
          coilOn: false,
          coolingTowerSwitchOn: false,
          panelBreakerOn: false,
          transformerBreakerOn: false,
          shutdownPotensioZero: true,
          shutdownAc2Off: true,
          shutdownCoolingTowerOff: true,
          shutdownPanelBreakerOff: true,
        }
      : {}),
  });
}

describe('Mobile Controls, Crane Isolation & Ladle Steering State', () => {
  beforeEach(() => {
    useSimStore.getState().resetSimulation();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts unlaunched in overview camera before facing APD rack, then launches cleanly to ppe-rack', () => {
    expect(INITIAL_LAUNCHED_STATE).toBe(false);
    expect(INITIAL_CAMERA_PRESET).toBe('overview');

    const store = useSimStore.getState();
    store.setAboutModalOpen(true);
    expect(useSimStore.getState().isAboutModalOpen).toBe(true);

    store.setTutorialGuideOpen(true);
    expect(useSimStore.getState().isTutorialGuideOpen).toBe(true);

    store.launchSimulation('lite');
    const launched = useSimStore.getState();
    expect(launched.isAppLaunched).toBe(true);
    expect(launched.performanceProfile).toBe('lite');
    expect(launched.cameraPreset).toBe('ppe-rack');
    expect(launched.isAboutModalOpen).toBe(false);
    expect(launched.isTutorialGuideOpen).toBe(false);
  });

  it('keeps analog joystick strictly decoupled from crane movement even while holding crane remote', () => {
    seedPrerequisitesThrough(16);
    const store = useSimStore.getState();
    store.setIsCraneRemoteHeld(true);
    expect(useSimStore.getState().isCraneRemoteHeld).toBe(true);

    // Move analog joystick fully forward and right
    useSimStore.getState().setJoystickVector({ x: 0.95, y: 0.85 });

    const next = useSimStore.getState();
    expect(next.joystickVector).toEqual({ x: 0.95, y: 0.85 });
    // Crane directions must remain completely unaffected by analog input
    expect(next.craneMoveDirs).toEqual({ x: 0, y: 0, z: 0 });
    expect(next.craneDestination).toBe('standby');

    // Only explicit remote buttons may move crane
    next.setCraneMoveDir('x', 1);
    expect(useSimStore.getState().craneDestination).toBe('manual');
    expect(useSimStore.getState().craneMoveDirs).toEqual({ x: 1, y: 0, z: 0 });
  });

  it('clamps ladle tilt degrees strictly within [0, 90] and resets cleanly', () => {
    seedPrerequisitesThrough(17);
    useSimStore.setState({ cranePosition: [2.2, 0, 4.8] });
    const store = useSimStore.getState();

    store.setLadleTiltDeg(45);
    expect(useSimStore.getState().ladleTiltDeg).toBe(45);

    store.setLadleTiltDeg(180);
    expect(useSimStore.getState().ladleTiltDeg).toBe(90);

    store.setLadleTiltDeg(-30);
    expect(useSimStore.getState().ladleTiltDeg).toBe(0);

    store.setLadleTiltDeg(Number.NaN);
    expect(useSimStore.getState().ladleTiltDeg).toBe(0);

    store.setLadleTiltDeg(62);
    store.resetLadle();
    expect(useSimStore.getState().ladleTiltDeg).toBe(0);
  });

  it('clears camera lock, ladle panel, and crane directions when returning crane remote', () => {
    seedPrerequisitesThrough(17);
    const store = useSimStore.getState();
    store.setIsCraneRemoteHeld(true);
    store.setIsLadleControlOpen(true);
    store.setIsLadleCameraLocked(true);
    store.setCraneMoveDir('y', 1);

    useSimStore.getState().setIsCraneRemoteHeld(false);

    const next = useSimStore.getState();
    expect(next.isCraneRemoteHeld).toBe(false);
    expect(next.isLadleControlOpen).toBe(false);
    expect(next.isLadleCameraLocked).toBe(false);
    expect(next.craneMoveDirs).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('allows opening ladle control popup without holding crane remote with camera lock off by default', () => {
    seedPrerequisitesThrough(17);
    const store = useSimStore.getState();
    expect(store.isCraneRemoteHeld).toBe(false);
    store.setIsLadleControlOpen(true);

    const next = useSimStore.getState();
    expect(next.isLadleControlOpen).toBe(true);
    expect(next.isLadleCameraLocked).toBe(false);
  });

  it('checks off SOP 11 synchronously upon verifying formula at step 11 while warning if soft-skipped', () => {
    seedPrerequisitesThrough(10);
    const store = useSimStore.getState();
    store.toggleSopMode(); // Activate SOP tracking mode
    store.setSopStepIndex(10); // Step 11 (0-indexed 10)
    const activeOrder = useSimStore.getState().jobOrder;

    // Attempting scrap sorting BEFORE SOP 11 is verified allows manual sorting (soft skip) while raising DANGER SOP warning & marking Step 11 skipped
    store.setScrapSortedDry(true);
    expect(useSimStore.getState().scrapSortedDry).toBe(true);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(11);
    expect(useSimStore.getState().skippedSopSteps[11]).toBe(true);
    expect(useSimStore.getState().sopStepCompletedMap[11]).toBeUndefined();

    // Reset scrapSortedDry and verify matching formula at step 11: checks off SOP 11 and clears alert & skipped flag
    useSimStore.setState({ scrapSortedDry: false, currentSopStepIndex: 10 });
    store.setSelectedFormula(activeOrder);
    store.verifyAlloyDose();

    const next = useSimStore.getState();
    expect(next.isAlloyVerified).toBe(true);
    expect(next.sopStepCompletedMap[11]).toBe(true);
    expect(next.skippedSopSteps[11]).toBeUndefined();
    expect(next.sopViolationAlert).toBeNull();
    expect(next.currentSopStepIndex).toBe(11);
  });

  it('auto-starts 60s melting time-lapse at 150 kW without clicking, pauses when lowered, and heats FCD_450/FCD_500 past target', () => {
    for (const order of ['FCD_450', 'FCD_500'] as const) {
      useSimStore.getState().resetSimulation();
      useSimStore.getState().setMaterial(getMaterialKeyForJob(order));
      useSimStore.setState({ jobOrder: order });
      seedPrerequisitesThrough(13);

      // Must NOT auto-start below 150 kW
      const store = useSimStore.getState();
      store.setPotensioKw(100);
      useSimStore.getState().tick(5);
      expect(useSimStore.getState().isMeltingFastForward).toBe(false);
      expect(useSimStore.getState().meltingCountdown).toBe(60);

      // Once raised manually to 150 kW with coil active, auto 60s time-lapse starts immediately (no button click)
      store.setPotensioKw(150);
      expect(useSimStore.getState().isMeltingFastForward).toBe(true);

      useSimStore.getState().tick(20);
      expect(useSimStore.getState().meltingCountdown).toBeCloseTo(40, 1);

      // Lowering potensio below 150 kW pauses countdown without resetting remaining seconds
      store.setPotensioKw(100);
      expect(useSimStore.getState().isMeltingFastForward).toBe(false);
      useSimStore.getState().tick(10);
      expect(useSimStore.getState().meltingCountdown).toBeCloseTo(40, 1);

      // Returning potensio to 150 kW resumes seamlessly until completion
      store.setPotensioKw(150);
      expect(useSimStore.getState().isMeltingFastForward).toBe(true);
      useSimStore.getState().tick(20);
      useSimStore.getState().tick(20);

      const s = useSimStore.getState();
      const preset = JOB_ORDER_PRESETS[order];
      const minTargetTemp = preset.targetTempC - preset.targetToleranceC;
      expect(s.sim.temperatureC).toBeGreaterThanOrEqual(preset.targetTempC + 10);
      expect(s.sim.temperatureC).toBeGreaterThanOrEqual(minTargetTemp);
      expect(s.isMeltingDone).toBe(true);
      expect(s.isMeltingFastForward).toBe(false);
      expect(s.sopStepCompletedMap[14]).toBe(true);

      // Staying at 150 kW after completion must NOT restart the countdown
      useSimStore.getState().tick(5);
      expect(useSimStore.getState().isMeltingFastForward).toBe(false);
      expect(useSimStore.getState().isMeltingDone).toBe(true);
    }
  });

  it('enforces standing on the elevated furnace platform facing the crucible before dipping pyrometer and never snaps camera into furnace', () => {
    // 1. Verify pure dip-zone spatial evaluator
    expect(evaluateFurnaceDipZone(0, 1.68, 2.45, 0)).toEqual({
      isReady: false,
      reason: 'not_on_platform',
    });
    expect(evaluateFurnaceDipZone(1.8, 2.4, -0.2, Math.PI)).toEqual({
      isReady: false,
      reason: 'not_on_platform',
    });
    // On elevated platform behind furnace, yaw = 0 faces -Z (away from crucible at (0,0))
    expect(evaluateFurnaceDipZone(0.2, 3.36, -1.35, 0)).toEqual({
      isReady: false,
      reason: 'not_facing_furnace',
    });
    // On elevated platform behind furnace, yaw = PI faces +Z (directly toward crucible at (0,0))
    expect(evaluateFurnaceDipZone(0.2, 3.36, -1.35, Math.PI)).toEqual({
      isReady: true,
      reason: 'ready',
    });

    // 2. Verify store blocks dipping when off-platform and keeps cameraPreset untouched
    useSimStore.getState().resetSimulation();
    seedPrerequisitesThrough(15);
    useSimStore.setState({
      potensioKw: 35,
      powerSetpoint: 35 / 150,
      holdingPowerVerified: true,
      cameraPreset: 'furnace',
      isLanceHeld: true,
      heldTool: 'lance',
    });
    useSimStore.getState().setOperatorDipZoneStatus(false, 'not_on_platform');

    const prevViolations = useSimStore.getState().sopViolationCount;
    useSimStore.getState().triggerLanceDip();
    expect(useSimStore.getState().isLanceDipping).toBe(false);
    expect(useSimStore.getState().cameraPreset).toBe('furnace');
    expect(useSimStore.getState().sopViolationAlert).not.toBeNull();
    // Soft guidance warning must not penalize score
    expect(useSimStore.getState().sopViolationCount).toBe(prevViolations);

    useSimStore.getState().setIsHoldingLanceDip(true);
    expect(useSimStore.getState().isHoldingLanceDip).toBe(false);

    // 3. Once standing on platform facing crucible, dip activates WITHOUT jumping cameraPreset
    useSimStore.getState().setOperatorDipZoneStatus(true, 'ready');
    useSimStore.getState().triggerLanceDip();
    expect(useSimStore.getState().isLanceDipping).toBe(true);
    expect(useSimStore.getState().cameraPreset).toBe('furnace');

    // 4. Walking off platform mid-dip cancels dipping cleanly
    useSimStore.getState().setOperatorDipZoneStatus(false, 'not_on_platform');
    expect(useSimStore.getState().isLanceDipping).toBe(false);
    expect(useSimStore.getState().lanceManualDepth).toBe(0);
  });

  it('tracks APAR dock ID from modal (apar-dock-2) and returns pyrometer cleanly to Hook 1 rack', () => {
    seedPrerequisitesThrough(3);
    const store = useSimStore.getState();

    store.setAparModalOpen(true, 'apar-dock-2');
    expect(useSimStore.getState().isAparModalOpen).toBe(true);
    expect(useSimStore.getState().activeAparDockId).toBe('apar-dock-2');

    store.setIsAparHeld(true, useSimStore.getState().activeAparDockId || 'apar-dock-1');
    expect(useSimStore.getState().isAparHeld).toBe(true);
    expect(useSimStore.getState().heldAparDockId).toBe('apar-dock-2');

    seedPrerequisitesThrough(15);
    useSimStore.getState().setHeldTool('lance');
    expect(useSimStore.getState().isLanceHeld).toBe(true);
    expect(useSimStore.getState().isLanceOnRack).toBe(false);

    useSimStore.getState().returnLanceToRack();
    expect(useSimStore.getState().isLanceHeld).toBe(false);
    expect(useSimStore.getState().heldTool).toBe('none');
    expect(useSimStore.getState().isLanceOnRack).toBe(true);
  });

  it('clears shutdown flags when switches are turned back ON and enforces ladleTiltDeg <= 10 at SOP 18', () => {
    seedPrerequisitesThrough(18);
    useSimStore.setState({
      coolingPumpSwitchOn: true,
      isWaterPumpRunning: true,
      waterPressureBar: 3.2,
      coolingTowerSwitchOn: true,
      panelBreakerOn: true,
      transformerBreakerOn: true,
      controlPowerKeyOn: true,
      masterPowerOn: true,
      ac1On: true,
      coilOn: true,
      potensioKw: 35,
      timeLapse5HoursDone: true,
    });
    const store = useSimStore.getState();

    // Trigger sequential shutdown sequence
    store.setPotensioKw(0);
    store.pressAc2();
    store.setCoolingTowerSwitch(false);
    store.setPanelBreaker(false);
    store.setCoolingPumpSwitch(false);

    let s = useSimStore.getState();
    expect(s.shutdownPotensioZero).toBe(true);
    expect(s.shutdownAc2Off).toBe(true);
    expect(s.shutdownCoolingTowerOff).toBe(true);
    expect(s.shutdownPanelBreakerOff).toBe(true);
    expect(s.shutdownCoolingPumpOff).toBe(true);

    // Turning systems back ON must reset every shutdown flag
    s.setPanelBreaker(true);
    s.setCoolingTowerSwitch(true);
    s.setCoolingPumpSwitch(true);
    s.setControlPowerKey(true);
    s.setAc1(true);
    s.setPotensioKw(25);

    s = useSimStore.getState();
    expect(s.shutdownPotensioZero).toBe(false);
    expect(s.shutdownAc2Off).toBe(false);
    expect(s.shutdownCoolingTowerOff).toBe(false);
    expect(s.shutdownPanelBreakerOff).toBe(false);
    expect(s.shutdownCoolingPumpOff).toBe(false);

    // SOP 18 requires ladle standby pose AND ladleTiltDeg <= 10
    useSimStore.setState((prev) => {
      const nextMap = { ...prev.sopStepCompletedMap };
      delete nextMap[18];
      return {
        sopStepCompletedMap: nextMap,
        isSopMode: true,
        currentSopStepIndex: 17,
        singleMoldFillLevel: 0.95,
        cranePosition: [4.0, 0, 0],
        isLadlePouringToMold: false,
        ladleTiltDeg: 42,
      };
    });
    useSimStore.getState().tick(0.2);
    expect(useSimStore.getState().sopStepCompletedMap[18]).toBeUndefined();

    useSimStore.getState().setLadleTiltDeg(8);
    useSimStore.getState().tick(0.2);
    expect(useSimStore.getState().sopStepCompletedMap[18]).toBe(true);
    expect(useSimStore.getState().currentSopStepIndex).toBe(18);
  });

  it('completes SOP 20 cleanly once without looping or re-opening ReportCard on subsequent ticks', () => {
    seedPrerequisitesThrough(19);
    useSimStore.setState({
      isSopMode: true,
      currentSopStepIndex: 19,
      timeLapse5HoursDone: true,
      shutdownCoolingPumpOff: true,
      coolingPumpSwitchOn: false,
      isReportCardOpen: false,
    });

    useSimStore.getState().tick(0.2);
    let s = useSimStore.getState();
    expect(s.sopStepCompletedMap[20]).toBe(true);
    expect(s.isReportCardOpen).toBe(true);

    // Closing report card must not re-open on further ticks
    s.setReportCardOpen(false);
    useSimStore.getState().tick(0.2);
    useSimStore.getState().tick(0.2);
    expect(useSimStore.getState().isReportCardOpen).toBe(false);
  });

  it('triggers waterTripFault and interlockFaultReason without cooling pump, and clears on reset once pump is ON', () => {
    seedPrerequisitesThrough(6);
    useSimStore.setState({
      controlPowerKeyOn: true,
      masterPowerOn: true,
      ac1On: true,
      coilOn: true,
      potensioKw: 150,
      powerSetpoint: 1.0,
      coolingPumpSwitchOn: false,
    });
    // Keep coolingPumpSwitchOn false intentionally
    expect(useSimStore.getState().coolingPumpSwitchOn).toBe(false);

    for (let i = 0; i < 60 && !useSimStore.getState().sim.waterTripFault; i++) {
      useSimStore.getState().tick(1.0);
    }

    let s = useSimStore.getState();
    expect(s.sim.waterTripFault).toBe(true);
    expect(s.coilOn).toBe(false);
    expect(s.interlockFaultReason).toContain('PROTEKSI AIR PENDINGIN');

    // Reset while pump is still OFF must NOT clear waterTripFault
    s.resetEmergencyStop();
    expect(useSimStore.getState().sim.waterTripFault).toBe(true);

    // Turning pump ON then pressing RESET clears fault cleanly
    useSimStore.getState().setCoolingPumpSwitch(true);
    useSimStore.getState().resetEmergencyStop();
    s = useSimStore.getState();
    expect(s.sim.waterTripFault).toBe(false);
    expect(s.interlockFaultReason).toBeNull();
  });

  it('requires 35 kW holding power (30-40 kW) before completing SOP 16 pyrometer step', () => {
    seedPrerequisitesThrough(15);
    const store = useSimStore.getState();
    store.setMaterial(getMaterialKeyForJob('FC_250'));
    useSimStore.setState({
      holdingPowerVerified: false,
      isSopMode: true,
      currentSopStepIndex: 15, // Step 16
      jobOrder: 'FC_250',
      masterPowerOn: true,
      controlPowerKeyOn: true,
      ac1On: true,
      coilOn: true,
      potensioKw: 150,
      powerSetpoint: 1.0,
      immersionTempC: 1450,
    });

    // At 150 kW, SOP 16 must NOT pass even with valid pyrometer reading
    useSimStore.getState().tick(0.2);
    expect(useSimStore.getState().sopStepCompletedMap[16]).toBeUndefined();

    // Turning directly to 0 kW does not satisfy 35 kW holding power either
    useSimStore.getState().setPotensioKw(0);
    useSimStore.getState().tick(0.2);
    expect(useSimStore.getState().sopStepCompletedMap[16]).toBeUndefined();

    // Stepping to 35 kW holding passes SOP 16 cleanly
    useSimStore.getState().setPotensioHolding35Kw();
    expect(useSimStore.getState().potensioKw).toBe(35);
    expect(useSimStore.getState().holdingPowerVerified).toBe(true);
    useSimStore.getState().tick(0.2);

    const next = useSimStore.getState();
    expect(next.sopStepCompletedMap[16]).toBe(true);
    expect(next.currentSopStepIndex).toBe(16);
  });

  it('blocks tapping tilt when potensioKw > 40 and clears warning once lowered to 35 kW', () => {
    seedPrerequisitesThrough(15);
    const minTarget = JOB_ORDER_PRESETS[useSimStore.getState().jobOrder].targetTempC;
    useSimStore.setState({
      masterPowerOn: true,
      emergencyTripped: false,
      tiltPowerOn: true,
      tiltPermit: true,
      potensioKw: 150,
      powerSetpoint: 1.0,
      immersionTempC: minTarget,
      cranePosition: [0.0, 0, 1.16],
    });

    useSimStore.getState().startTiltingForward();
    let s = useSimStore.getState();
    expect(s.isTiltingForward).toBe(false);
    expect(s.sopViolationAlert?.missedStepNumber).toBe(16);

    // Lowering to 35 kW clears INTERLOCK TAPPING and allows safe forward tilt
    useSimStore.getState().setPotensioKw(35);
    s = useSimStore.getState();
    expect(s.interlockFaultReason).toBeNull();
    expect(s.sopViolationAlert).toBeNull();

    s.startTiltingForward();
    expect(useSimStore.getState().isTiltingForward).toBe(true);
  });

  it('clamps furnace tiltAngle within [0, 90] across NaN inputs and large delta spikes', () => {
    seedPrerequisitesThrough(16);
    const store = useSimStore.getState();
    store.setTiltAngle(Number.NaN);
    expect(useSimStore.getState().tiltAngle).toBe(0);

    store.setTiltAngle(220);
    expect(useSimStore.getState().tiltAngle).toBe(90);

    store.setTiltAngle(-15);
    expect(useSimStore.getState().tiltAngle).toBe(0);

    useSimStore.setState({
      masterPowerOn: true,
      emergencyTripped: false,
      tiltPowerOn: true,
      tiltPermit: true,
      potensioKw: 35,
      cranePosition: [0.0, 0, 1.16],
    });
    useSimStore.getState().startTiltingForward();
    for (let i = 0; i < 80; i++) {
      useSimStore.getState().tick(2.5); // Large spikes clamped internally
      const angle = useSimStore.getState().tiltAngle;
      expect(Number.isFinite(angle)).toBe(true);
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThanOrEqual(90);
    }
    expect(useSimStore.getState().tiltAngle).toBe(90);
  });

  it('blocks skipped SOP actions across steps 1-20, surfaces DANGER SOP alert, and auto-clears when resolved', () => {
    const store = useSimStore.getState();

    // Skipping Step 1 (APD) -> trying Panel Breaker (Step 5)
    store.setPanelBreaker(true);
    expect(useSimStore.getState().panelBreakerOn).toBe(false);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(1);

    // Complete Step 1..9, then try cranking >10 kW before preheat done (Step 10)
    seedPrerequisitesThrough(9);
    useSimStore.getState().setPotensioKw(100);
    expect(useSimStore.getState().potensioKw).toBe(0);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(10);

    // Complete preheat (10), try jumping straight to Charging Step 1 without Scrap Sorting (Step 12 hard interlock)
    seedPrerequisitesThrough(10);
    useSimStore.getState().advanceChargingStep(1);
    expect(useSimStore.getState().chargingStep).toBe(0);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(12);

    // Melted (Step 14), try skimming BEFORE sprinkling coagulant (Step 15)
    seedPrerequisitesThrough(14);
    useSimStore.getState().skimSlagWithRake();
    expect(useSimStore.getState().isSlagSequenceActive).toBe(false);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(15);

    // Complete Step 15, try pouring ladle away from sand mold (Step 18)
    seedPrerequisitesThrough(17);
    useSimStore.setState({ cranePosition: [0.0, 0, 1.16] });
    useSimStore.getState().setLadleTiltDeg(40);
    expect(useSimStore.getState().ladleTiltDeg).toBe(0);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(18);

    // Trying to kill Cooling Pump before 5-hour timelapse (Step 20)
    seedPrerequisitesThrough(19);
    useSimStore.setState({ coolingPumpSwitchOn: true, timeLapse5HoursDone: false });
    useSimStore.getState().setCoolingPumpSwitch(false);
    expect(useSimStore.getState().coolingPumpSwitchOn).toBe(true);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(20);
  });

  it('fills Single Sand Mold within ~3.5s from minimum 60% ladle tap and finishes deslagging without sampling spoon', () => {
    vi.useFakeTimers();
    seedPrerequisitesThrough(16);
    useSimStore.setState({
      ladleFilledFraction: 0.60,
      sim: { ...useSimStore.getState().sim, ladleMetalMassKg: 120 },
      cranePosition: [2.2, 0, 4.8],
    });

    // Simulate ~3.6 seconds of moderate pouring (pourAmount ~ 0.28/s)
    for (let i = 0; i < 36; i++) {
      useSimStore.getState().pourToSingleSandMold(0.1 * 0.28);
    }
    expect(useSimStore.getState().singleMoldFillLevel).toBeGreaterThanOrEqual(0.95);

    // Test skimSlagWithRake skips 'sampling' step and lands directly on 'done'
    seedPrerequisitesThrough(14);
    useSimStore.setState({ slagCoagulantAdded: true });
    useSimStore.getState().skimSlagWithRake();
    expect(useSimStore.getState().slagSequenceStep).toBe('skimming');

    vi.advanceTimersByTime(1700);
    const doneState = useSimStore.getState();
    expect(doneState.slagSequenceStep).toBe('done');
    expect(doneState.isDeslagged).toBe(true);
    expect(doneState.chemSampleVerified).toBe(true);
    expect(doneState.isSlagSequenceActive).toBe(false);
  });

  it('enforces cumulative pass gate: 100% of 20 SOP steps, zero K3 violation, and totalScore >= 75', () => {
    const nineteenSteps: Record<number, boolean> = {};
    for (let i = 1; i <= 19; i++) nineteenSteps[i] = true;

    // 19/20 steps yields 93 points (>= 75), yet MUST fail because 1 SOP step was missed
    const missedOne = calculateStudentScore(nineteenSteps);
    expect(missedOne.totalScore).toBe(93);
    expect(missedOne.completedSopCount).toBe(19);
    expect(missedOne.isAllSopCompleted).toBe(false);
    expect(missedOne.isPassed).toBe(false);

    // 20/20 steps with minor quality penalties still passes when >= 75 and no K3 violation
    const allTwenty = { ...nineteenSteps, 20: true };
    const passedWithPenalties = calculateStudentScore(allTwenty, {
      formulaMismatch: true,
      thermalShock: true,
      coldShut: true,
    });
    expect(passedWithPenalties.isAllSopCompleted).toBe(true);
    expect(passedWithPenalties.totalScore).toBe(85);
    expect(passedWithPenalties.isPassed).toBe(true);

    // Critical K3 violation forces score to 0 and fails even with 20/20 steps
    const k3Fail = calculateStudentScore(allTwenty, { criticalK3Violation: true });
    expect(k3Fail.totalScore).toBe(0);
    expect(k3Fail.hasCriticalK3Violation).toBe(true);
    expect(k3Fail.isPassed).toBe(false);
  });

  it('provides complete SOP Cara & Ketentuan Pakai for all 5 APD items without em dashes', () => {
    expect(APD_GUIDE_LIST).toHaveLength(5);
    expect(APD_GUIDES.helmet.ketentuan).toHaveLength(3);
    expect(APD_GUIDES.mask.ketentuan).toHaveLength(4);
    expect(APD_GUIDES.apron.ketentuan).toHaveLength(4);
    expect(APD_GUIDES.gloves.ketentuan).toHaveLength(3);
    expect(APD_GUIDES.boots.ketentuan).toHaveLength(3);

    for (const item of APD_GUIDE_LIST) {
      expect(item.title.length).toBeGreaterThan(5);
      expect(item.cara.length).toBeGreaterThan(10);
      expect(item.title).not.toContain('\u2014');
      expect(item.cara).not.toContain('\u2014');
      for (const rule of item.ketentuan) {
        expect(rule).not.toContain('\u2014');
      }
    }
  });

  it('tracks selectedApdPreview lifecycle and clears on equip, slot lock, camera switch, and reset', () => {
    const store = useSimStore.getState();
    store.launchSimulation('lite');
    expect(useSimStore.getState().cameraPreset).toBe('ppe-rack');
    expect(useSimStore.getState().selectedApdPreview).toBeNull();

    // 1st tap selects preview & sets projected anchor
    store.selectApdPreview('helmet', 1);
    store.setApdPreviewAnchor({ x: 320, y: 180, visible: true });
    expect(useSimStore.getState().selectedApdPreview).toEqual({ category: 'helmet', slotIndex: 1 });
    expect(useSimStore.getState().apdPreviewAnchor).toEqual({ x: 320, y: 180, visible: true });

    // Switching camera preset back to ppe-rack preserves preview, moving elsewhere clears it
    store.setCameraPreset('ppe-rack');
    expect(useSimStore.getState().selectedApdPreview).toEqual({ category: 'helmet', slotIndex: 1 });

    store.setCameraPreset('furnace');
    expect(useSimStore.getState().selectedApdPreview).toBeNull();
    expect(useSimStore.getState().apdPreviewAnchor).toBeNull();

    // 2nd tap equips the slot and clears preview
    store.setCameraPreset('ppe-rack');
    store.selectApdPreview('helmet', 1);
    store.setApdPreviewAnchor({ x: 320, y: 180, visible: true });
    const equipRes = store.interactApdSlot('helmet', 1);
    expect(equipRes.action).toBe('equipped');
    expect(useSimStore.getState().apdItems.helmet).toBe(true);
    expect(useSimStore.getState().equippedApdSlots.helmet).toBe(1);
    expect(useSimStore.getState().selectedApdPreview).toBeNull();

    // Tapping a different slot in same category stays blocked
    const blockedRes = store.interactApdSlot('helmet', 0);
    expect(blockedRes.success).toBe(false);
    expect(blockedRes.action).toBe('blocked');
    expect(useSimStore.getState().equippedApdSlots.helmet).toBe(1);

    // Unequipping active slot returns it cleanly
    const unequipRes = store.interactApdSlot('helmet', 1);
    expect(unequipRes.action).toBe('unequipped');
    expect(useSimStore.getState().apdItems.helmet).toBe(false);
    expect(useSimStore.getState().equippedApdSlots.helmet).toBeNull();

    // Resetting simulation clears any active preview
    store.selectApdPreview('boots', 0);
    store.setApdPreviewAnchor({ x: 200, y: 400, visible: true });
    store.resetSimulation();
    expect(useSimStore.getState().selectedApdPreview).toBeNull();
    expect(useSimStore.getState().apdPreviewAnchor).toBeNull();
  });

  it('requires independent verification of BOTH APAR and Emergency Stop before Step 4 completes', () => {
    seedPrerequisitesThrough(3);
    useSimStore.setState({
      isSopMode: true,
      currentSopStepIndex: 3, // Step 4
      aparVerified: false,
      emergencyVerified: false,
      emergencyTripped: false,
    });

    // Checking APAR alone must NOT auto-verify Emergency Stop or complete Step 4
    useSimStore.getState().verifyAparOnly();
    useSimStore.getState().tick(0.2);
    let s = useSimStore.getState();
    expect(s.aparVerified).toBe(true);
    expect(s.emergencyVerified).toBe(false);
    expect(s.sopStepCompletedMap[4]).toBeUndefined();

    // Explicitly checking Emergency Stop on the cabinet completes Step 4
    useSimStore.getState().verifyEmergencyStopOnly();
    useSimStore.getState().tick(0.2);
    s = useSimStore.getState();
    expect(s.emergencyVerified).toBe(true);
    expect(s.sopStepCompletedMap[4]).toBe(true);
    expect(s.currentSopStepIndex).toBe(4);
  });

  it('allows soft-skipping non-interlock steps with score loss while penalizing hard interlock sequence violations', () => {
    // Complete APD (Step 1), skip Steps 2-4, and turn on Panel Breaker (Step 5)
    seedPrerequisitesThrough(1);
    useSimStore.setState({ isSopMode: true, currentSopStepIndex: 1 });

    useSimStore.getState().setPanelBreaker(true);
    let s = useSimStore.getState();
    // Soft skip: Panel Breaker turns ON, surfaces warning for skipped Step 2, without adding hard interlock penalty
    expect(s.panelBreakerOn).toBe(true);
    expect(s.skippedSopSteps[2]).toBe(true);
    expect(s.sopViolationAlert?.missedStepNumber).toBe(2);
    expect(s.sopViolationCount).toBe(0);

    // Hard interlock skip: try turning on Control Power (Step 8) while Cooling Tower (6) & Pump (7) are still OFF
    useSimStore.getState().setControlPowerKey(true);
    s = useSimStore.getState();
    expect(s.controlPowerKeyOn).toBe(false);
    expect(s.sopViolationAlert?.missedStepNumber).toBe(6);
    expect(s.sopViolationCount).toBe(1);

    // Verify Report Card score calculation reflects both missed SOP points and sequence violation penalty (-2 per violation)
    const partialCompleted: Record<number, boolean> = {};
    for (let i = 1; i <= 20; i++) {
      if (i !== 2 && i !== 4) partialCompleted[i] = true; // Missed Step 2 (4 pts) and Step 4 (3 pts) = -7 pts
    }
    const report = calculateStudentScore(partialCompleted, { sopSequenceViolations: 2 }); // -4 pts penalty
    expect(report.missedSopCount).toBe(2);
    expect(report.missedSopPointsLost).toBe(7);
    expect(report.sopSequencePenaltyPoints).toBe(4);
    expect(report.totalScore).toBe(89); // 100 - 7 missed - 4 sequence penalty = 89
    expect(report.isAllSopCompleted).toBe(false);
    expect(report.isPassed).toBe(false); // Fails graduation gate because < 20/20 SOP
  });

  it('equips and hangs back coagulant shovel cleanly and provides SOP guides for all 20 steps without em dashes', () => {
    seedPrerequisitesThrough(14);
    const store = useSimStore.getState();

    // 1st tap selects hook-shovel guide, 2nd action equips shovel, setting none hangs it back
    store.selectObjectGuide('hook-shovel');
    expect(useSimStore.getState().selectedObjectGuide).toBe('hook-shovel');
    store.clearObjectGuide();
    store.setHeldTool('shovel');
    expect(useSimStore.getState().heldTool).toBe('shovel');
    store.setHeldTool('none');
    expect(useSimStore.getState().heldTool).toBe('none');

    // Verify all 20 SOP provision guides & direct object guides exist and contain zero em dashes
    expect(Object.keys(SOP_PROVISION_GUIDES)).toHaveLength(20);
    for (let step = 1; step <= 20; step++) {
      const g = SOP_PROVISION_GUIDES[step];
      expect(g).toBeDefined();
      expect(g.cara.length).toBeGreaterThan(15);
      expect(g.ketentuan.length).toBeGreaterThanOrEqual(2);
      expect(g.title).not.toContain('\u2014');
      expect(g.cara).not.toContain('\u2014');
      for (const k of g.ketentuan) {
        expect(k).not.toContain('\u2014');
      }
    }

    for (const objGuide of Object.values(DIRECT_OBJECT_GUIDES)) {
      expect(objGuide.title).not.toContain('\u2014');
      expect(objGuide.cara).not.toContain('\u2014');
      expect(objGuide.confirmHint).not.toContain('\u2014');
      for (const k of objGuide.ketentuan) {
        expect(k).not.toContain('\u2014');
      }
    }
  });

  it('toggles White TiltControlModal mutually exclusively with Orange CabinetControlModal and validates relocated Sand Mold [2.2, 4.8]', () => {
    seedPrerequisitesThrough(17);
    const store = useSimStore.getState();

    expect(store.isTiltControlModalOpen).toBe(false);
    store.setTiltControlModalOpen(true);
    expect(useSimStore.getState().isTiltControlModalOpen).toBe(true);
    expect(useSimStore.getState().isCabinetPanelModalOpen).toBe(false);

    // Opening Orange Cabinet modal closes White Tilt modal and vice versa
    store.setCabinetPanelModalOpen(true);
    expect(useSimStore.getState().isCabinetPanelModalOpen).toBe(true);
    expect(useSimStore.getState().isTiltControlModalOpen).toBe(false);

    store.setTiltControlModalOpen(true);
    expect(useSimStore.getState().isTiltControlModalOpen).toBe(true);
    expect(useSimStore.getState().isCabinetPanelModalOpen).toBe(false);

    // Old mold location [7.8, 0, 0] is rejected, relocated front-right mold [2.2, 0, 4.8] & pig mold [3.7, 0, 4.8] are accepted
    useSimStore.setState({ cranePosition: [7.8, 0, 0], ladleTiltDeg: 0 });
    useSimStore.getState().setLadleTiltDeg(40);
    expect(useSimStore.getState().ladleTiltDeg).toBe(0);

    useSimStore.setState({ cranePosition: [2.2, 0, 4.8], ladleTiltDeg: 0 });
    useSimStore.getState().setLadleTiltDeg(45);
    expect(useSimStore.getState().ladleTiltDeg).toBe(45);

    useSimStore.setState({ cranePosition: [3.7, 0, 4.8], ladleTiltDeg: 0 });
    useSimStore.getState().setLadleTiltDeg(35);
    expect(useSimStore.getState().ladleTiltDeg).toBe(35);

    store.resetSimulation();
    expect(useSimStore.getState().isTiltControlModalOpen).toBe(false);
  });

  it('prevents crane & ladle from clipping through foundry machinery, stairs, tool stand, and sand mold while allowing hoisted clearance', () => {
    // 1. Standby [4.0, 0, 0] and Furnace Tapping [0.0, 0, 1.16] are 100% obstacle-free
    const standbyCheck = resolveCraneMovement([4.0, 0, 0.0], [4.0, 0, 0.0], true);
    expect(standbyCheck.blockedObstacle).toBeNull();

    const tappingCheck = resolveCraneMovement([0.0, 0, 1.30], [0.0, 0, 1.16], true);
    expect(tappingCheck.blockedObstacle).toBeNull();
    expect(tappingCheck.position).toEqual([0.0, 0, 1.16]);

    // 2. Pushing ladle backward into Induction Furnace body from tapping zone at Y = 0 stops cleanly in front of spout
    const hitFurnace = resolveCraneMovement([0.0, 0, 1.16], [0.0, 0, 0.20], true);
    expect(hitFurnace.blockedObstacle?.id).toBe('induction-furnace');
    expect(hitFurnace.blockedAxis).toBe('z');
    expect(hitFurnace.position[2]).toBeGreaterThan(1.10);

    // 3. Pushing ladle left from Standby [4.0, 0, 0] straight into Tool Pegboard Stand [2.65, 0, -0.22] blocks on X
    const hitPegboard = resolveCraneMovement([4.0, 0, 0.0], [2.80, 0, 0.0], true);
    expect(hitPegboard.blockedObstacle?.id).toBe('tool-pegboard');
    expect(hitPegboard.blockedAxis).toBe('x');
    expect(hitPegboard.position[0]).toBeGreaterThanOrEqual(3.55);

    // 4. Approaching Single Sand Mold [2.2, 0, 4.8] at floor level Y = 0 is blocked by flask side wall
    const hitMoldFloor = resolveCraneMovement([2.2, 0.0, 3.3], [2.2, 0.0, 4.8], true);
    expect(hitMoldFloor.blockedObstacle?.id).toBe('single-sand-mold');
    expect(hitMoldFloor.position[2]).toBeLessThan(3.60);

    // 5. Hoisting ladle up to Y = 0.72m (> 0.60m mold flask height) allows moving smoothly right above pouring basin [2.2, 0.72, 4.8]!
    const clearAboveMold = resolveCraneMovement([2.2, 0.72, 3.3], [2.2, 0.72, 4.8], true);
    expect(clearAboveMold.blockedObstacle).toBeNull();
    expect(clearAboveMold.position).toEqual([2.2, 0.72, 4.8]);

    // 6. Lowering ladle while directly above Single Sand Mold lands cleanly on top surface (~0.60m) without sinking inside
    const landOnMold = resolveCraneMovement([2.2, 0.72, 4.8], [2.2, 0.10, 4.8], true);
    expect(landOnMold.blockedObstacle?.id).toBe('single-sand-mold');
    expect(landOnMold.blockedAxis).toBe('y');
    expect(landOnMold.position[1]).toBeGreaterThanOrEqual(0.60);
  });

  it('uses unified SOP Langkah 1-20 terminology without GBPM, Storyboard, ACT, Babak, Scene, Adegan, or decimal step codes while preserving Taati ketentuannya harus', () => {
    const bannedPattern = /\b(gbpm|storyboard|babak|adegan)\b|\b(act|scene|tahap)\s+\d+(\.\d+)?\b/i;

    expect(SOP_STEPS).toHaveLength(20);
    for (const step of SOP_STEPS) {
      expect(step.sceneCode).toBe(`LANGKAH ${step.number}`);
      const fields = [
        step.actTitle,
        step.title,
        step.sopReference,
        step.instruction,
        step.objective,
        step.clue,
        step.metallurgyNote,
      ];
      for (const field of fields) {
        expect(field).not.toMatch(bannedPattern);
        expect(field).not.toContain('\u2014');
      }
    }

    for (let n = 1; n <= 20; n++) {
      const prov = SOP_PROVISION_GUIDES[n];
      expect(prov.tahapCode).toBe(`Langkah ${n}`);
      const fields = [prov.tahapCode, prov.title, prov.cara, ...prov.ketentuan];
      for (const field of fields) {
        expect(field).not.toMatch(bannedPattern);
        expect(field).not.toContain('\u2014');
      }
    }

    for (const objGuide of Object.values(DIRECT_OBJECT_GUIDES)) {
      expect(objGuide.badgeText).toMatch(/^LANGKAH \d+/);
      const fields = [objGuide.badgeText, objGuide.title, objGuide.cara, objGuide.confirmHint, ...objGuide.ketentuan];
      for (const field of fields) {
        expect(field).not.toMatch(bannedPattern);
        expect(field).not.toContain('\u2014');
      }
    }

    for (const apd of APD_GUIDE_LIST) {
      expect(apd.ketentuanLead).toContain('Taati ketentuannya harus');
    }
  });

  it('classifies ultrawide mobile landscape (e.g. 1048x478), standard mobile landscape, portrait, and desktop viewports cleanly', () => {
    const ultrawidePhone = computeViewportProfile({ width: 1048, height: 478, isCoarsePointer: true });
    expect(ultrawidePhone.isShortLandscape).toBe(true);
    expect(ultrawidePhone.isCompactPortrait).toBe(false);
    expect(ultrawidePhone.isMobile).toBe(true);

    const stdLandscape = computeViewportProfile({ width: 844, height: 390, isCoarsePointer: true });
    expect(stdLandscape.isShortLandscape).toBe(true);
    expect(stdLandscape.isCompactPortrait).toBe(false);
    expect(stdLandscape.isMobile).toBe(true);

    const portraitPhone = computeViewportProfile({ width: 390, height: 844, isCoarsePointer: true });
    expect(portraitPhone.isShortLandscape).toBe(false);
    expect(portraitPhone.isCompactPortrait).toBe(true);
    expect(portraitPhone.isMobile).toBe(true);

    const desktop = computeViewportProfile({ width: 1280, height: 720, isCoarsePointer: false });
    expect(desktop.isShortLandscape).toBe(false);
    expect(desktop.isCompactPortrait).toBe(false);
    expect(desktop.isMobile).toBe(false);
  });
});
