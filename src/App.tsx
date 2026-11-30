import React, { Suspense, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { MainScene } from './scene/MainScene';
import { CanvasLoader } from './scene/CanvasLoader';
import { SimulationHUD } from './scene/hud/SimulationHUD';
import { LauncherScreen } from './scene/hud/LauncherScreen';
import { TutorialGuideModal } from './scene/hud/TutorialGuideModal';
import { AboutUsModal } from './scene/hud/AboutUsModal';
import { useViewportProfile } from './scene/hud/useViewportProfile';
import { inductionAudio } from './scene/fx/InductionAudio';
import { useSimStore } from './store/useSimStore';

if (typeof window !== 'undefined') {
  (window as any).useSimStore = useSimStore;
}

export const App: React.FC = () => {
  const isAppLaunched = useSimStore((s) => s.isAppLaunched);
  const performanceProfile = useSimStore((s) => s.performanceProfile);
  const isLite = performanceProfile === 'lite';
  const { isMobile } = useViewportProfile();
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  // Resume Web Audio upon first canvas interaction
  const handleCanvasInteraction = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    inductionAudio.resume();
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleCanvasPointerMissed = useCallback((e: MouseEvent) => {
    const down = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) {
      return;
    }
    const state = useSimStore.getState();
    if (state.selectedApdPreview) {
      state.clearApdPreview();
    }
    if (state.selectedObjectGuide) {
      state.clearObjectGuide();
    }
  }, []);

  const bgColor = isLite ? '#0b0f19' : '#070b14';

  // Adaptive device pixel ratio:
  // On mobile devices, cap DPR to 0.75 to keep frame pacing smooth during crane movement
  const targetDpr = isMobile ? 0.75 : (isLite ? 1.0 : [1.0, 1.5] as [number, number]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: bgColor,
        userSelect: 'none',
        touchAction: 'none',
      }}
      onPointerDown={handleCanvasInteraction}
    >
      <Canvas
        camera={{ position: [0.0, 1.68, 5.2], fov: 46 }}
        dpr={targetDpr}
        onPointerMissed={handleCanvasPointerMissed}
        gl={{
          antialias: !isMobile && !isLite,
          powerPreference: 'high-performance',
          stencil: false,
          depth: true,
          alpha: false,
        }}
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        <color attach="background" args={[bgColor]} />

        <Suspense fallback={<CanvasLoader />}>
          <MainScene enableBloom={!isLite && !isMobile} />
        </Suspense>
      </Canvas>

      {/* Initial Welcome Overlay vs Active In-Simulation HUD */}
      {!isAppLaunched ? <LauncherScreen /> : <SimulationHUD />}

      {/* Illustrated Tutorial Popups & Developer Info Modal */}
      <TutorialGuideModal />
      <AboutUsModal />
    </div>
  );
};

export default App;
