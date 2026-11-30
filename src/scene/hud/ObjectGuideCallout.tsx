import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSimStore } from '../../store/useSimStore';
import { DIRECT_OBJECT_GUIDES } from '../../sim/sopStepGuides';
import { inductionAudio } from '../fx/InductionAudio';
import { useViewportProfile } from './useViewportProfile';

const clamp = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

type PlacementSide = 'right' | 'left' | 'below' | 'above';

/**
 * ObjectGuideCallout: Non-blocking SCADA callout card anchored to 2D screen coordinates
 * of direct-actuation 3D workshop equipment (utility switches, cabinet E-Stop, pegboard tools,
 * tilt pendant, and crane remote). 1st tap reveals GBPM Bagian 3 Cara & Ketentuan; 2nd tap on
 * the 3D object (or action button) executes the interaction.
 */
export const ObjectGuideCallout: React.FC = () => {
  const selectedObjectGuide = useSimStore((s) => s.selectedObjectGuide);
  const objectGuideAnchor = useSimStore((s) => s.objectGuideAnchor);
  const clearObjectGuide = useSimStore((s) => s.clearObjectGuide);
  const verifyEmergencyStopOnly = useSimStore((s) => s.verifyEmergencyStopOnly);
  const emergencyVerified = useSimStore((s) => s.emergencyVerified);
  const emergencyTripped = useSimStore((s) => s.emergencyTripped);
  const apdItems = useSimStore((s) => s.apdItems);

  const isJobOrderModalOpen = useSimStore((s) => s.isJobOrderModalOpen);
  const isInspectionModalOpen = useSimStore((s) => s.isInspectionModalOpen);
  const isAparModalOpen = useSimStore((s) => s.isAparModalOpen);
  const isPpeModalOpen = useSimStore((s) => s.isPpeModalOpen);
  const isCabinetPanelModalOpen = useSimStore((s) => s.isCabinetPanelModalOpen);
  const isAboutModalOpen = useSimStore((s) => s.isAboutModalOpen);
  const isTutorialGuideOpen = useSimStore((s) => s.isTutorialGuideOpen);

  const { width, height, isMobile, isShortLandscape, isCompactPortrait } = useViewportProfile();
  const cardRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(290);

  const isAllApdEquipped =
    apdItems.helmet && apdItems.mask && apdItems.apron && apdItems.gloves && apdItems.boots;

  useEffect(() => {
    if (!selectedObjectGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        inductionAudio.resume();
        inductionAudio.playClick();
        clearObjectGuide();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjectGuide, clearObjectGuide]);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const h = cardRef.current.getBoundingClientRect().height;
      if (h > 0 && Math.abs(h - measuredHeight) > 2) {
        setMeasuredHeight(h);
      }
    }
  }, [selectedObjectGuide, width, height, measuredHeight]);

  if (
    !selectedObjectGuide ||
    !objectGuideAnchor ||
    !objectGuideAnchor.visible ||
    isJobOrderModalOpen ||
    isInspectionModalOpen ||
    isAparModalOpen ||
    isPpeModalOpen ||
    isCabinetPanelModalOpen ||
    isAboutModalOpen ||
    isTutorialGuideOpen
  ) {
    return null;
  }

  const guide = DIRECT_OBJECT_GUIDES[selectedObjectGuide];
  if (!guide) return null;

  const safeTop = isShortLandscape
    ? isAllApdEquipped
      ? 46
      : 80
    : isCompactPortrait
      ? isAllApdEquipped
        ? 86
        : 142
      : isAllApdEquipped
        ? 68
        : 132;
  const safeBottom = isShortLandscape ? 16 : isMobile ? 24 : 56;
  const sideMargin = isMobile ? 10 : 16;

  const cardWidth = isShortLandscape
    ? Math.min(340, Math.max(250, Math.floor(width * 0.46)))
    : isCompactPortrait
      ? Math.min(330, Math.max(240, width - sideMargin * 2))
      : 365;

  const maxCardHeight = Math.max(160, height - safeTop - safeBottom);
  const effectiveHeight = Math.min(measuredHeight, maxCardHeight);

  let placement: PlacementSide = 'right';
  let left = sideMargin;
  let top = safeTop;

  if (isCompactPortrait) {
    const gapFromItem = 54;
    if (objectGuideAnchor.y < height * 0.52) {
      placement = 'below';
      top = clamp(objectGuideAnchor.y + gapFromItem, safeTop, Math.max(safeTop, height - safeBottom - effectiveHeight));
    } else {
      placement = 'above';
      top = clamp(
        objectGuideAnchor.y - effectiveHeight - gapFromItem,
        safeTop,
        Math.max(safeTop, height - safeBottom - effectiveHeight)
      );
    }
    left = clamp(
      objectGuideAnchor.x - cardWidth / 2,
      sideMargin,
      Math.max(sideMargin, width - sideMargin - cardWidth)
    );
  } else {
    const gapFromItem = isShortLandscape ? 42 : 52;
    const canPlaceRight = objectGuideAnchor.x + gapFromItem + cardWidth <= width - sideMargin;
    const canPlaceLeft = objectGuideAnchor.x - gapFromItem - cardWidth >= sideMargin;

    if (canPlaceRight || (!canPlaceLeft && objectGuideAnchor.x <= width * 0.5)) {
      placement = 'right';
      left = clamp(
        objectGuideAnchor.x + gapFromItem,
        sideMargin,
        Math.max(sideMargin, width - sideMargin - cardWidth)
      );
    } else {
      placement = 'left';
      left = clamp(
        objectGuideAnchor.x - gapFromItem - cardWidth,
        sideMargin,
        Math.max(sideMargin, width - sideMargin - cardWidth)
      );
    }

    top = clamp(
      objectGuideAnchor.y - effectiveHeight * 0.45,
      safeTop,
      Math.max(safeTop, height - safeBottom - effectiveHeight)
    );
  }

  const arrowTop = clamp(objectGuideAnchor.y - top - 7, 16, Math.max(16, effectiveHeight - 24));
  const arrowLeft = clamp(objectGuideAnchor.x - left - 7, 16, Math.max(16, cardWidth - 24));

  return (
    <div
      ref={cardRef}
      role="region"
      aria-live="polite"
      aria-label={`Cara dan ketentuan ${guide.title}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        width: `${cardWidth}px`,
        maxHeight: `${maxCardHeight}px`,
        zIndex: 95,
        pointerEvents: 'auto',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#0f172a',
        border: '2px solid #f59e0b',
        borderRadius: '10px',
        boxShadow: '0 14px 32px rgba(0, 0, 0, 0.78)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: 'border-box',
      }}
    >
      {placement === 'right' && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-9px',
            top: `${Math.round(arrowTop)}px`,
            width: 0,
            height: 0,
            borderTop: '7px solid transparent',
            borderBottom: '7px solid transparent',
            borderRight: '8px solid #f59e0b',
          }}
        />
      )}
      {placement === 'left' && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: '-9px',
            top: `${Math.round(arrowTop)}px`,
            width: 0,
            height: 0,
            borderTop: '7px solid transparent',
            borderBottom: '7px solid transparent',
            borderLeft: '8px solid #f59e0b',
          }}
        />
      )}
      {placement === 'below' && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '-9px',
            left: `${Math.round(arrowLeft)}px`,
            width: 0,
            height: 0,
            borderLeft: '7px solid transparent',
            borderRight: '7px solid transparent',
            borderBottom: '8px solid #f59e0b',
          }}
        />
      )}
      {placement === 'above' && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: '-9px',
            left: `${Math.round(arrowLeft)}px`,
            width: 0,
            height: 0,
            borderLeft: '7px solid transparent',
            borderRight: '7px solid transparent',
            borderTop: '8px solid #f59e0b',
          }}
        />
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '8px',
          padding: isMobile ? '8px 10px' : '10px 12px',
          backgroundColor: '#1e293b',
          borderBottom: '1px solid #334155',
          borderRadius: '8px 8px 0 0',
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 800,
                color: '#0f172a',
                backgroundColor: '#f59e0b',
                padding: '1px 6px',
                borderRadius: '4px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              {guide.badgeText}
            </span>
            <span style={{ fontSize: '10px', fontWeight: 700, color: '#cbd5e1' }}>
              KETENTUAN SOP
            </span>
          </div>
          <h3
            style={{
              margin: '4px 0 0',
              fontSize: isMobile ? '12.5px' : '13.5px',
              fontWeight: 800,
              color: '#f8fafc',
              lineHeight: 1.3,
            }}
          >
            {guide.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => {
            inductionAudio.resume();
            inductionAudio.playClick();
            clearObjectGuide();
          }}
          aria-label="Tutup panduan cara dan ketentuan alat"
          title="Tutup (ESC)"
          style={{
            minWidth: '44px',
            minHeight: '44px',
            backgroundColor: '#0f172a',
            border: '1px solid #475569',
            borderRadius: '8px',
            color: '#f8fafc',
            fontSize: '14px',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          padding: isMobile ? '8px 10px' : '10px 12px',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flex: '1 1 auto',
          minHeight: 0,
        }}
      >
        <div
          style={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '6px',
            padding: isMobile ? '7px 9px' : '8px 10px',
          }}
        >
          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 800,
              color: '#38bdf8',
              letterSpacing: '0.05em',
              marginBottom: '3px',
            }}
          >
            CARA PELAKSANAAN
          </div>
          <p
            style={{
              margin: 0,
              fontSize: isMobile ? '11.5px' : '12px',
              color: '#f8fafc',
              lineHeight: 1.45,
              fontWeight: 500,
            }}
          >
            {guide.cara}
          </p>
        </div>

        <div
          style={{
            backgroundColor: '#0b1220',
            border: '1px solid #334155',
            borderRadius: '6px',
            padding: isMobile ? '7px 9px' : '8px 10px',
          }}
        >
          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 800,
              color: '#fbbf24',
              letterSpacing: '0.05em',
              marginBottom: '4px',
            }}
          >
            KETENTUAN WAJIB (TAATI KETENTUANNYA HARUS)
          </div>
          <ol
            style={{
              margin: 0,
              paddingLeft: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              fontSize: isMobile ? '11px' : '11.5px',
              color: '#e2e8f0',
              lineHeight: 1.45,
            }}
          >
            {guide.ketentuan.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ol>
        </div>

        {selectedObjectGuide === 'estop-cabinet' && !emergencyTripped && (
          <button
            type="button"
            onClick={() => {
              inductionAudio.resume();
              inductionAudio.playClick();
              verifyEmergencyStopOnly();
              inductionAudio.playSuccess();
            }}
            style={{
              minHeight: '44px',
              width: '100%',
              padding: '8px 12px',
              borderRadius: '8px',
              backgroundColor: emergencyVerified ? '#14532d' : '#f59e0b',
              border: `1.5px solid ${emergencyVerified ? '#4ade80' : '#fbbf24'}`,
              color: emergencyVerified ? '#4ade80' : '#0f172a',
              fontSize: '11.5px',
              fontWeight: 900,
              cursor: 'pointer',
            }}
          >
            {emergencyVerified
              ? '✓ Tombol E-Stop Sudah Terverifikasi Bebas (Unlatched)'
              : '✓ Verifikasi Tombol E-Stop Posisi Bebas (Unlatched)'}
          </button>
        )}
      </div>

      {/* Footer 2nd-Tap Action Prompt */}
      <div
        style={{
          padding: isMobile ? '6px 10px' : '8px 12px',
          backgroundColor: '#451a03',
          borderTop: '1px solid #f59e0b',
          borderRadius: '0 0 8px 8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontSize: isMobile ? '10.5px' : '11.5px',
            fontWeight: 700,
            color: '#fef3c7',
            lineHeight: 1.3,
          }}
        >
          {guide.confirmHint}
        </span>
      </div>
    </div>
  );
};
