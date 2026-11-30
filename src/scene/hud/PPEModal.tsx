import React, { useEffect } from 'react';
import { useSimStore } from '../../store/useSimStore';
import { APD_GUIDE_LIST } from '../../sim/apdGuides';
import { inductionAudio } from '../fx/InductionAudio';
import { useViewportProfile } from './useViewportProfile';

export const PPEModal: React.FC = () => {
  const isPpeModalOpen = useSimStore((s) => s.isPpeModalOpen);
  const setPpeModalOpen = useSimStore((s) => s.setPpeModalOpen);
  const apdItems = useSimStore((s) => s.apdItems);
  const toggleApdItem = useSimStore((s) => s.toggleApdItem);
  const { isMobile } = useViewportProfile();

  useEffect(() => {
    if (!isPpeModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPpeModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPpeModalOpen, setPpeModalOpen]);

  if (!isPpeModalOpen) return null;

  const countEquipped = Object.values(apdItems).filter(Boolean).length;
  const isAllEquipped = countEquipped === 5;

  const ppeList = APD_GUIDE_LIST.map((guide) => ({
    ...guide,
    equipped: apdItems[guide.category],
  }));

  const handleToggle = (key: keyof typeof apdItems) => {
    inductionAudio.resume();
    inductionAudio.playClick();
    inductionAudio.vibrate(30);
    toggleApdItem(key);
  };

  const handleFinish = () => {
    inductionAudio.resume();
    inductionAudio.playSuccess();
    inductionAudio.vibrate(50);
    setPpeModalOpen(false);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: isMobile ? '10px' : '16px',
        boxSizing: 'border-box',
        pointerEvents: 'auto',
      }}
      onClick={() => setPpeModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kelengkapan 5 APD Peleburan Logam"
        style={{
          backgroundColor: '#1e293b',
          border: '2px solid #334155',
          borderRadius: '12px',
          width: '100%',
          maxWidth: isMobile ? '460px' : '580px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          padding: isMobile ? '12px 14px' : '20px',
          boxSizing: 'border-box',
          color: '#f8fafc',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
          pointerEvents: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #334155',
            paddingBottom: isMobile ? '8px' : '12px',
            marginBottom: isMobile ? '10px' : '16px',
            gap: '8px',
          }}
        >
          <div>
            <div style={{ fontSize: isMobile ? '10px' : '11px', fontWeight: 700, color: '#38bdf8', letterSpacing: '0.06em' }}>
              LANGKAH 1 • KESELAMATAN &amp; KESEHATAN KERJA (K3)
            </div>
            <h2 style={{ fontSize: isMobile ? '14px' : '17px', fontWeight: 800, margin: '2px 0 0' }}>
              LOCKER APD PELEBURAN LOGAM SUHU TINGGI
            </h2>
          </div>
          <div
            style={{
              backgroundColor: isAllEquipped ? '#052e16' : '#451a03',
              border: `1px solid ${isAllEquipped ? '#22c55e' : '#f59e0b'}`,
              color: isAllEquipped ? '#4ade80' : '#fbbf24',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: isMobile ? '11px' : '12px',
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            STATUS: [{countEquipped}/5]
          </div>
        </div>

        <p style={{ fontSize: isMobile ? '11.5px' : '13px', color: '#cbd5e1', margin: isMobile ? '0 0 10px' : '0 0 16px', lineHeight: 1.4 }}>
          Sesuai standar K3 dan SOP PT. Coppal Utama Indomelt, operator wajib
          mengenakan seluruh 5 APD tahan panas sesuai cara dan ketentuan pakainya:
        </p>

        {/* 5 Interactive APD Items */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '7px' : '10px', marginBottom: isMobile ? '12px' : '20px' }}>
          {ppeList.map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() => handleToggle(item.category)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                padding: '12px 14px',
                backgroundColor: item.equipped ? 'rgba(34, 197, 94, 0.12)' : '#0f172a',
                border: `1.5px solid ${item.equipped ? '#22c55e' : '#334155'}`,
                borderRadius: '8px',
                color: '#f8fafc',
                cursor: 'pointer',
                textAlign: 'left',
                minHeight: '44px',
              }}
            >
              <span
                style={{
                  minWidth: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  backgroundColor: item.equipped ? '#22c55e' : '#1e293b',
                  border: `1px solid ${item.equipped ? '#22c55e' : '#475569'}`,
                  color: item.equipped ? '#0f172a' : '#f59e0b',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 800,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              >
                {item.orderNumber}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: item.equipped ? '#4ade80' : '#f8fafc' }}>
                  {item.title}
                </div>
                <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '3px', lineHeight: 1.4 }}>
                  <strong style={{ color: '#38bdf8' }}>Cara:</strong> {item.cara}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px', lineHeight: 1.4 }}>
                  {item.modalSummary}
                </div>
              </div>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '6px',
                  backgroundColor: item.equipped ? '#22c55e' : '#334155',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: '14px',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              >
                {item.equipped ? '✓' : ''}
              </div>
            </button>
          ))}
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ fontSize: isMobile ? '11px' : '12px', color: isAllEquipped ? '#4ade80' : '#f59e0b' }}>
            {isAllEquipped
              ? '5 APD lengkap terpasang. Siap memasuki area tanur.'
              : 'Pasang semua 5 APD untuk melanjutkan praktikum.'}
          </div>
          <button
            type="button"
            onClick={handleFinish}
            disabled={!isAllEquipped}
            style={{
              minHeight: '44px',
              padding: '0 20px',
              backgroundColor: isAllEquipped ? '#22c55e' : '#475569',
              border: 'none',
              borderRadius: '6px',
              color: isAllEquipped ? '#0f172a' : '#cbd5e1',
              fontSize: '13px',
              fontWeight: 800,
              cursor: isAllEquipped ? 'pointer' : 'not-allowed',
            }}
          >
            SELESAI &amp; PAKAI APD
          </button>
        </div>
      </div>
    </div>
  );
};
