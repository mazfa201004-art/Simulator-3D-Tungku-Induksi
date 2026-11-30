import React, { useEffect, useState } from 'react';
import { useSimStore } from '../../store/useSimStore';
import { inductionAudio } from '../fx/InductionAudio';
import { useViewportProfile } from './useViewportProfile';

/**
 * HeldFireExtinguisherHUD: Operator Handheld Fire Extinguisher (APAR) Control Console.
 * Displayed when the operator picks up an APAR from the factory wall.
 * Isolates mobile touch/analog inputs so walking with VirtualJoystick never accidentally triggers spray.
 */
export const HeldFireExtinguisherHUD: React.FC = () => {
  const isAparHeld = useSimStore((s) => s.isAparHeld);
  const setIsAparHeld = useSimStore((s) => s.setIsAparHeld);
  const isAparSpraying = useSimStore((s) => s.isAparSpraying);
  const setIsAparSpraying = useSimStore((s) => s.setIsAparSpraying);
  const { isMobile, isShortLandscape } = useViewportProfile();

  const [isPressing, setIsPressing] = useState(false);

  // Desktop Left-Click (mouse pointer only, never touch/analog) or Spacebar to spray while holding APAR
  useEffect(() => {
    if (!isAparHeld) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, [role="slider"], [role="dialog"]')) return;

      setIsPressing(true);
      setIsAparSpraying(true);
      inductionAudio.startSpray();
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        setIsPressing(false);
        setIsAparSpraying(false);
        inductionAudio.stopSpray();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsPressing(true);
        setIsAparSpraying(true);
        inductionAudio.startSpray();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPressing(false);
        setIsAparSpraying(false);
        inductionAudio.stopSpray();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isAparHeld, setIsAparSpraying]);

  if (!isAparHeld) return null;

  const handleStartSpray = () => {
    setIsPressing(true);
    setIsAparSpraying(true);
    inductionAudio.startSpray();
  };

  const handleStopSpray = () => {
    setIsPressing(false);
    setIsAparSpraying(false);
    inductionAudio.stopSpray();
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        bottom: isMobile ? 'calc(14px + env(safe-area-inset-bottom, 0px))' : '24px',
        left: isMobile ? 'auto' : '50%',
        right: isMobile ? '8px' : 'auto',
        transform: isMobile ? 'none' : 'translateX(-50%)',
        maxWidth: isMobile ? 'calc(100vw - 115px)' : '460px',
        zIndex: 80,
        pointerEvents: 'auto',
        userSelect: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: isMobile ? '6px' : '8px',
        background: 'rgba(15, 23, 42, 0.94)',
        border: '2px solid #ef4444',
        borderRadius: isMobile ? '10px' : '14px',
        padding: isMobile ? '8px 10px' : '12px 20px',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
        backdropFilter: isMobile ? 'none' : 'blur(8px)',
        boxSizing: 'border-box',
      }}
    >
      {/* Title Header Tag */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
        <span style={{ fontSize: isMobile ? '9.5px' : '11px', fontWeight: 900, color: '#f87171', border: '1px solid rgba(248, 113, 113, 0.4)', padding: '2px 5px', borderRadius: '4px', flexShrink: 0 }}>APAR</span>
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ fontSize: isMobile ? '10.5px' : '12px', fontWeight: 900, color: '#f8fafc', letterSpacing: '0.03em' }}>
            APAR PORTABEL (DRY POWDER)
          </span>
          {!isShortLandscape && (
            <span style={{ fontSize: isMobile ? '9px' : '10px', color: '#94a3b8' }}>
              {isMobile ? 'TEKAN TOMBOL MERAH UNTUK SEMPROT' : 'KLIK KIRI / [SPASI] UNTUK MENYEMPROT'}
            </span>
          )}
        </div>
      </div>

      {/* Button Row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: isMobile ? '6px' : '12px', width: '100%' }}>
        {/* Spray Button (Hold to Spray) */}
        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            handleStartSpray();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            handleStopSpray();
          }}
          onPointerCancel={handleStopSpray}
          onPointerLeave={handleStopSpray}
          style={{
            flex: isMobile ? '1 1 auto' : '0 0 auto',
            minHeight: isShortLandscape ? '36px' : '44px',
            background: isPressing
              ? 'linear-gradient(180deg, #b91c1c 0%, #991b1b 100%)'
              : 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)',
            color: '#ffffff',
            border: '2px solid #fca5a5',
            borderRadius: '8px',
            padding: isMobile ? '6px 12px' : '10px 24px',
            fontSize: isMobile ? '10.5px' : '13px',
            fontWeight: 900,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            boxShadow: isPressing
              ? 'inset 0 3px 6px rgba(0,0,0,0.6)'
              : '0 4px 12px rgba(220, 38, 38, 0.5)',
            transform: isPressing ? 'scale(0.97)' : 'scale(1.0)',
            transition: 'all 0.08s ease',
          }}
        >
          <span>{isPressing ? 'MENYEMPROTKAN...' : 'TAHAN SEMPROT'}</span>
        </button>

        {/* Return Button */}
        <button
          onClick={() => {
            handleStopSpray();
            setIsAparHeld(false);
            inductionAudio.playClick();
          }}
          style={{
            minHeight: isShortLandscape ? '36px' : '44px',
            background: '#1e293b',
            color: '#cbd5e1',
            border: '1px solid #475569',
            borderRadius: '8px',
            padding: isMobile ? '6px 10px' : '10px 16px',
            fontSize: isMobile ? '10px' : '12px',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#334155')}
          onMouseLeave={(e) => (e.currentTarget.style.background = '#1e293b')}
        >
          SIMPAN APAR
        </button>
      </div>

      {isAparSpraying && (
        <div style={{ fontSize: '10px', color: '#f87171', fontWeight: 800, animation: 'pulse 1s infinite' }}>
          ⚠️ TEKANAN DISCHARGE AKTIF • MENYEMBURKAN SERBUK PEMADAM
        </div>
      )}
    </div>
  );
};
