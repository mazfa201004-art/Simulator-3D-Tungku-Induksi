import React, { useState } from 'react';
import { SOP_PROVISION_GUIDES } from '../../sim/sopStepGuides';
import { inductionAudio } from '../fx/InductionAudio';

interface SopProvisionBannerProps {
  stepNumber: number;
  secondaryStepNumber?: number;
  theme?: 'dark' | 'paper';
  defaultOpen?: boolean;
  compact?: boolean;
}

/**
 * Collapsible SCADA / Paper provision drawer presenting GBPM Bagian 3 Cara & Ketentuan
 * inside operational modals and handheld control decks without obscuring primary controls.
 */
export const SopProvisionBanner: React.FC<SopProvisionBannerProps> = ({
  stepNumber,
  secondaryStepNumber,
  theme = 'dark',
  defaultOpen = false,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [activeStep, setActiveStep] = useState<number>(stepNumber);

  const guide = SOP_PROVISION_GUIDES[activeStep] || SOP_PROVISION_GUIDES[stepNumber];
  if (!guide) return null;

  const isPaper = theme === 'paper';

  return (
    <div
      style={{
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: compact ? '6px' : '8px',
        border: isPaper ? '1.5px solid #94a3b8' : '1px solid #334155',
        backgroundColor: isPaper ? '#f1f5f9' : '#0f172a',
        overflow: 'hidden',
        marginBottom: compact ? '6px' : '10px',
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          inductionAudio.resume();
          inductionAudio.playClick();
          setIsOpen((prev) => !prev);
        }}
        aria-expanded={isOpen}
        style={{
          width: '100%',
          minHeight: compact ? '38px' : '44px',
          padding: compact ? '6px 8px' : '8px 12px',
          backgroundColor: isPaper ? '#e2e8f0' : '#1e293b',
          border: 'none',
          borderBottom: isOpen ? (isPaper ? '1px solid #cbd5e1' : '1px solid #334155') : 'none',
          color: isPaper ? '#0f172a' : '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: 'pointer',
          textAlign: 'left',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
          <span
            style={{
              fontSize: compact ? '9px' : '10px',
              fontWeight: 900,
              padding: '2px 6px',
              borderRadius: '4px',
              backgroundColor: isPaper ? '#0f172a' : '#f59e0b',
              color: isPaper ? '#facc15' : '#0f172a',
              letterSpacing: '0.03em',
              flexShrink: 0,
            }}
          >
            {guide.tahapCode.toUpperCase()}
          </span>
          <span
            style={{
              fontSize: compact ? '10px' : '11.5px',
              fontWeight: 800,
              color: isPaper ? '#0f172a' : '#fbbf24',
            }}
          >
            Cara &amp; Ketentuan SOP
          </span>
        </div>
        <span
          style={{
            fontSize: compact ? '9.5px' : '10.5px',
            fontWeight: 800,
            color: isPaper ? '#334155' : '#38bdf8',
            flexShrink: 0,
          }}
        >
          {isOpen ? '▲ Tutup' : '▼ Buka'}
        </span>
      </button>

      {isOpen && (
        <div
          style={{
            padding: compact ? '7px 8px' : '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
            fontSize: compact ? '10px' : '11.5px',
            lineHeight: 1.45,
          }}
        >
          {secondaryStepNumber && SOP_PROVISION_GUIDES[secondaryStepNumber] && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {[stepNumber, secondaryStepNumber].map((sn) => {
                const g = SOP_PROVISION_GUIDES[sn];
                const isSelected = activeStep === sn;
                return (
                  <button
                    key={sn}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveStep(sn);
                    }}
                    style={{
                      minHeight: '34px',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: `1px solid ${isSelected ? '#38bdf8' : '#475569'}`,
                      backgroundColor: isSelected ? '#0369a1' : '#1e293b',
                      color: '#f8fafc',
                      fontSize: '10px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {g.tahapCode}
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              backgroundColor: isPaper ? '#ffffff' : '#1e293b',
              border: isPaper ? '1px solid #cbd5e1' : '1px solid #334155',
              borderRadius: '6px',
              padding: compact ? '6px 8px' : '7px 10px',
            }}
          >
            <div
              style={{
                fontSize: compact ? '9.5px' : '10px',
                fontWeight: 800,
                color: isPaper ? '#0369a1' : '#38bdf8',
                letterSpacing: '0.04em',
                marginBottom: '2px',
              }}
            >
              CARA PELAKSANAAN
            </div>
            <div style={{ color: isPaper ? '#0f172a' : '#f8fafc', fontWeight: 500 }}>{guide.cara}</div>
          </div>

          <div
            style={{
              backgroundColor: isPaper ? '#ffffff' : '#0b1220',
              border: isPaper ? '1px solid #cbd5e1' : '1px solid #334155',
              borderRadius: '6px',
              padding: compact ? '6px 8px' : '7px 10px',
            }}
          >
            <div
              style={{
                fontSize: compact ? '9.5px' : '10px',
                fontWeight: 800,
                color: isPaper ? '#b45309' : '#fbbf24',
                letterSpacing: '0.04em',
                marginBottom: '3px',
              }}
            >
              KETENTUAN WAJIB (TAATI KETENTUANNYA HARUS)
            </div>
            <ol
              style={{
                margin: 0,
                paddingLeft: '17px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                color: isPaper ? '#1e293b' : '#e2e8f0',
              }}
            >
              {guide.ketentuan.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
