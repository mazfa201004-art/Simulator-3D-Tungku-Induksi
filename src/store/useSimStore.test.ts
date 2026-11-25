import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useSimStore, JOB_ORDER_PRESETS, getMaterialKeyForJob, calculateStudentScore } from './useSimStore';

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
      ? { sim: { ...s.sim, temperatureC: minTargetTemp + 10, meltFraction: 1.0, phase: 'Liquid' } }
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
    useSimStore.setState({ cranePosition: [7.8, 0, 0] });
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

  it('checks off SOP 11 synchronously upon verifying formula at step 11 without tying scrap sorting', () => {
    seedPrerequisitesThrough(10);
    const store = useSimStore.getState();
    store.toggleSopMode(); // Activate SOP tracking mode
    store.setSopStepIndex(10); // Step 11 (0-indexed 10)
    const activeOrder = useSimStore.getState().jobOrder;

    // Attempting scrap sorting BEFORE SOP 11 is verified must trigger DANGER SOP alert and block Step 12
    store.setScrapSortedDry(true);
    expect(useSimStore.getState().scrapSortedDry).toBe(false);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(11);
    expect(useSimStore.getState().sopStepCompletedMap[11]).toBeUndefined();

    // Selecting matching formula & calling verifyAlloyDose at step 11 checks off SOP 11 and clears alert
    store.setSelectedFormula(activeOrder);
    store.verifyAlloyDose();

    const next = useSimStore.getState();
    expect(next.isAlloyVerified).toBe(true);
    expect(next.sopStepCompletedMap[11]).toBe(true);
    expect(next.sopViolationAlert).toBeNull();
    expect(next.currentSopStepIndex).toBe(11);
  });

  it('requires manual 150 kW before triggerQuickMelt60s can run, then heats FCD_450 and FCD_500 past Job Order minimum pyrometer target', () => {
    for (const order of ['FCD_450', 'FCD_500'] as const) {
      useSimStore.getState().resetSimulation();
      useSimStore.getState().setMaterial(getMaterialKeyForJob(order));
      useSimStore.setState({ jobOrder: order });
      seedPrerequisitesThrough(13);

      // Must be blocked when potensio has not been raised to 150 kW manually
      useSimStore.getState().triggerQuickMelt60s();
      expect(useSimStore.getState().isMeltingFastForward).toBe(false);

      const store = useSimStore.getState();
      store.setPotensioKw(100);
      store.triggerQuickMelt60s();
      expect(useSimStore.getState().isMeltingFastForward).toBe(false);

      // Once raised manually to 150 kW with coil active, quick melt 60s activates
      store.setPotensioKw(150);
      store.triggerQuickMelt60s();
      expect(useSimStore.getState().isMeltingFastForward).toBe(true);

      useSimStore.getState().tick(30);
      useSimStore.getState().tick(30);

      const s = useSimStore.getState();
      const preset = JOB_ORDER_PRESETS[order];
      const minTargetTemp = preset.targetTempC - preset.targetToleranceC;
      expect(s.sim.temperatureC).toBeGreaterThanOrEqual(preset.targetTempC + 10);
      expect(s.sim.temperatureC).toBeGreaterThanOrEqual(minTargetTemp);
      expect(s.isMeltingFastForward).toBe(false);
    }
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

    // Complete preheat (10), try jumping straight to Charging Step 3 without Formula/Sorting (11)
    seedPrerequisitesThrough(10);
    useSimStore.getState().advanceChargingStep(1);
    expect(useSimStore.getState().chargingStep).toBe(0);
    expect(useSimStore.getState().sopViolationAlert?.missedStepNumber).toBe(11);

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
      cranePosition: [7.8, 0, 0],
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
});
