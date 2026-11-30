import React, { useEffect } from 'react';
import { useSimStore } from '../../store/useSimStore';
import { useViewportProfile } from './useViewportProfile';
import { inductionAudio } from '../fx/InductionAudio';
import { SopProvisionBanner } from './SopProvisionBanner';

/**
 * TiltControlModal: Layar Mengambang (Floating Control Panel) yang mereplikasi
 * konsol hidrolik kemiringan tungku (Box Putih / TiltControlBox) dengan pola interaksi
 * dan settingan kontainer identik seperti CabinetControlModal (Box Oranye):
 * - Atas: Rectangular Analog TILT ANGLE METER (skala busur 0 - 45 - 90 derajat, jarum merah dinamis, angka digital)
 * - Tengah (Grid 2x2 komponen 22mm persis pintu Box Putih):
 *   1. START (Pushbutton Hijau): Menyalakan daya unit hidrolik kemiringan (HPU)
 *   2. RUN (Lampu Indikator Kuning/Amber): Menyala saat konsol aktif (non-tombol)
 *   3. STOP (Pushbutton Merah): Mematikan daya unit hidrolik kemiringan
 *   4. TILT (Saklar Putar Hitam): Mengaktifkan/mengunci izin miring (LOCK <-> ARMED)
 * - Bawah: Status & Tombol Ambil / Gantung Kembali Remot Gantung Oranye COB-61
 */
export const TiltControlModal: React.FC = () => {
  const isTiltControlModalOpen = useSimStore((s) => s.isTiltControlModalOpen);
  const setTiltControlModalOpen = useSimStore((s) => s.setTiltControlModalOpen);

  const transformerBreakerOn = useSimStore((s) => s.transformerBreakerOn);
  const masterPowerOn = useSimStore((s) => s.masterPowerOn);
  const emergencyTripped = useSimStore((s) => s.emergencyTripped);
  const potensioKw = useSimStore((s) => s.potensioKw);

  const tiltAngle = useSimStore((s) => s.tiltAngle);
  const tiltPowerOn = useSimStore((s) => s.tiltPowerOn);
  const tiltPermit = useSimStore((s) => s.tiltPermit);
  const startTiltSystem = useSimStore((s) => s.startTiltSystem);
  const stopTiltSystem = useSimStore((s) => s.stopTiltSystem);
  const toggleTiltPermit = useSimStore((s) => s.toggleTiltPermit);

  const isRemoteHeld = useSimStore((s) => s.isRemoteHeld);
  const setIsRemoteHeld = useSimStore((s) => s.setIsRemoteHeld);
  const clearObjectGuide = useSimStore((s) => s.clearObjectGuide);
  const interlockFaultReason = useSimStore((s) => s.interlockFaultReason);

  const { isMobile, isShortLandscape, isCompactPortrait } = useViewportProfile();

  useEffect(() => {
    if (!isTiltControlModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        inductionAudio.resume();
        inductionAudio.playClick();
        setTiltControlModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTiltControlModalOpen, setTiltControlModalOpen]);

  if (!isTiltControlModalOpen) return null;

  const isMainSupplyReady = transformerBreakerOn && masterPowerOn && !emergencyTripped;
  const isConsolePowered = isMainSupplyReady && tiltPowerOn;
  const isTiltReady = isConsolePowered && tiltPermit && potensioKw <= 40;

  const clampedAngle = Math.max(0, Math.min(90, tiltAngle));
  // Needle rotates from -45 deg (0 deg tilt) to +45 deg (90 deg tilt)
  const needleRotationDeg = -45 + (clampedAngle / 90) * 90;

  const tiltStatusBadge = !transformerBreakerOn || !masterPowerOn
    ? { text: 'NO PWR', color: '#cbd5e1', bg: '#1e293b', border: '#64748b' }
    : emergencyTripped
    ? { text: 'E-STOP', color: '#fecaca', bg: '#7f1d1d', border: '#f87171' }
    : tiltPermit
    ? { text: 'ARMED', color: '#bbf7d0', bg: '#14532d', border: '#4ade80' }
    : { text: 'LOCK', color: '#fecaca', bg: '#7f1d1d', border: '#f87171' };

  const handleStartClick = () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    startTiltSystem();
  };

  const handleStopClick = () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    stopTiltSystem();
  };

  const handleToggleTiltSwitch = () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    toggleTiltPermit();
  };

  const handleTogglePendant = () => {
    inductionAudio.resume();
    inductionAudio.playClick();
    clearObjectGuide();
    const nextHeld = !isRemoteHeld;
    setIsRemoteHeld(nextHeld);
    if (nextHeld && useSimStore.getState().isRemoteHeld) {
      setTiltControlModalOpen(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel Kontrol Hidrolik Kemiringan Tungku"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isMobile ? '6px' : '16px',
        pointerEvents: 'auto',
        userSelect: 'none',
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          setTiltControlModalOpen(false);
        }
      }}
    >
      {/* Main Outer RAL 7035 Industrial White/Light-Grey Enclosure Frame */}
      <div
        style={{
          width: '100%',
          maxWidth: isShortLandscape ? '480px' : isCompactPortrait ? '400px' : '540px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          background: 'linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%)',
          border: '3px solid #94a3b8',
          borderRadius: '14px',
          padding: isMobile ? '8px 10px' : '16px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), inset 0 2px 4px rgba(255, 255, 255, 0.65)',
          color: '#0f172a',
          boxSizing: 'border-box',
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header Bar (Identical SCADA Header Pattern to CabinetControlModal) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '8px',
            padding: isMobile ? '6px 10px' : '8px 14px',
            marginBottom: isMobile ? '8px' : '12px',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: isConsolePowered ? '#22c55e' : isMainSupplyReady ? '#facc15' : '#ef4444',
                boxShadow: isConsolePowered ? '0 0 8px #22c55e' : 'none',
                flexShrink: 0,
              }}
            />
            <div>
              <div
                style={{
                  fontSize: isMobile ? '11px' : '13px',
                  fontWeight: 800,
                  color: '#f8fafc',
                  letterSpacing: '0.04em',
                }}
              >
                PANEL KONSOL HIDROLIK TANUR (TILT CONTROL BOX)
              </div>
              <div style={{ fontSize: '10px', color: '#cbd5e1' }}>
                Aktifkan START &amp; saklar TILT sebelum mengoperasikan remot tuang COB-61
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              inductionAudio.resume();
              inductionAudio.playClick();
              setTiltControlModalOpen(false);
            }}
            style={{
              minHeight: '44px',
              minWidth: '88px',
              padding: '6px 14px',
              borderRadius: '6px',
              background: '#1e293b',
              border: '1.5px solid #64748b',
              color: '#f8fafc',
              fontSize: '11px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            ✕ TUTUP
          </button>
        </div>

        {/* Contextual SOP Provision Drawer for Tapping Stage (Adegan 17 / Tahap 5.3) */}
        <SopProvisionBanner stepNumber={17} defaultOpen={false} />

        {/* Interlock Warning Banner when Power Supply or Holding Power is Not Ready */}
        {(!isMainSupplyReady || potensioKw > 40 || interlockFaultReason) && (
          <div
            style={{
              background: '#0f172a',
              border: `1.5px solid ${!isMainSupplyReady || potensioKw > 40 ? '#f59e0b' : '#ef4444'}`,
              borderRadius: '8px',
              padding: '8px 12px',
              marginBottom: isMobile ? '8px' : '12px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#fef08a',
              lineHeight: 1.4,
            }}
          >
            {!transformerBreakerOn || !masterPowerOn
              ? 'Suplai Control Power kabinet utama belum aktif (0V). Nyalakan Panel Breaker & Control Power di Box Oranye terlebih dahulu.'
              : emergencyTripped
              ? 'Emergency Stop sedang aktif terkunci! Buka kunci tombol jamur merah di Box Oranye terlebih dahulu.'
              : potensioKw > 40
              ? `Daya tanur saat ini ${potensioKw} kW (> 40 kW). Turunkan potensiometer ke Holding Power (~35 kW) sebelum menuang logam cair.`
              : interlockFaultReason}
          </div>
        )}

        {/* ===================================================================== */}
        {/* AUTHENTIC WHITE DOOR FACEPLATE REPLICA (GAMBAR 4 MANUFACTURER PANEL)   */}
        {/* ===================================================================== */}
        <div
          style={{
            background: 'linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%)',
            border: '3px solid #64748b',
            borderRadius: '10px',
            padding: isMobile ? '12px' : '18px 20px',
            boxShadow: 'inset 0 2px 6px rgba(15, 23, 42, 0.18), 0 6px 16px rgba(15, 23, 42, 0.25)',
            position: 'relative',
            marginBottom: isMobile ? '10px' : '14px',
          }}
        >
          {/* Top Analog Rectangular Pointer Meter (TILT ANGLE METER) */}
          <div
            style={{
              maxWidth: '300px',
              margin: '0 auto 14px auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                background: '#0f172a',
                border: '4px solid #1e293b',
                borderRadius: '8px',
                padding: '8px',
                boxShadow: '0 6px 14px rgba(15, 23, 42, 0.45)',
                boxSizing: 'border-box',
              }}
            >
              {/* White Graduated Dial Window */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #94a3b8',
                  borderRadius: '4px',
                  height: isMobile ? '104px' : '118px',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px 6px',
                  boxSizing: 'border-box',
                }}
              >
                {/* SVG Graduated Scale Arc (0° - 45° - 90°) + Dynamic Red Needle */}
                <svg
                  viewBox="0 0 220 105"
                  style={{
                    width: '100%',
                    height: '100%',
                    overflow: 'visible',
                  }}
                >
                  {/* Main Scale Arc centered at (110, 92) radius 68 */}
                  <path
                    d="M 61.9 43.9 A 68 68 0 0 1 158.1 43.9"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Minor & Major Ticks */}
                  {[0, 15, 30, 45, 60, 75, 90].map((deg) => {
                    const rad = ((-135 + (deg / 90) * 90) * Math.PI) / 180;
                    const cx = 110;
                    const cy = 92;
                    const rInner = deg % 45 === 0 ? 58 : 62;
                    const rOuter = 69;
                    const x1 = cx + Math.cos(rad) * rInner;
                    const y1 = cy + Math.sin(rad) * rInner;
                    const x2 = cx + Math.cos(rad) * rOuter;
                    const y2 = cy + Math.sin(rad) * rOuter;
                    return (
                      <line
                        key={deg}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#0f172a"
                        strokeWidth={deg % 45 === 0 ? 2.5 : 1.5}
                      />
                    );
                  })}
                  {/* Scale Labels */}
                  <text x="50" y="38" fill="#0f172a" fontSize="12" fontWeight="800" textAnchor="middle">
                    0°
                  </text>
                  <text x="110" y="18" fill="#0f172a" fontSize="12" fontWeight="800" textAnchor="middle">
                    45°
                  </text>
                  <text x="170" y="38" fill="#0f172a" fontSize="12" fontWeight="800" textAnchor="middle">
                    90°
                  </text>

                  {/* Digital Readout Box inside Dial */}
                  <rect x="82" y="54" width="56" height="22" rx="4" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
                  <text x="110" y="69" fill="#0f172a" fontSize="13" fontWeight="900" textAnchor="middle">
                    {clampedAngle.toFixed(1)}°
                  </text>

                  {/* Dynamic Red Pointer Needle Pivoted at (110, 92) */}
                  <g transform={`translate(110, 92) rotate(${needleRotationDeg})`}>
                    <line x1="0" y1="4" x2="0" y2="-62" stroke="#dc2626" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="6" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Engraved Black Nametag Underneath Meter */}
            <div
              style={{
                marginTop: '6px',
                background: '#0f172a',
                color: '#f8fafc',
                padding: '3px 12px',
                borderRadius: '4px',
                fontSize: '10.5px',
                fontWeight: 900,
                letterSpacing: '0.06em',
                border: '1px solid #334155',
              }}
            >
              TILT ANGLE METER
            </div>
          </div>

          {/* 2x2 Industrial 22mm Controls Grid ("2 ATAS, 2 BAWAH") + Decorative Door Latch */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: isMobile ? '12px' : '16px',
              maxWidth: '380px',
              margin: '0 auto',
            }}
          >
            {/* 1. ROW 1 LEFT: GREEN PUSHBUTTON (START) */}
            <button
              onClick={handleStartClick}
              title="Nyalakan Unit Hidrolik Kemiringan Tanur (START)"
              style={{
                minHeight: '96px',
                background: '#0f172a',
                border: `2px solid ${isConsolePowered ? '#22c55e' : '#334155'}`,
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: isConsolePowered
                  ? '0 0 14px rgba(34, 197, 94, 0.35), 0 4px 10px rgba(15, 23, 42, 0.35)'
                  : '0 4px 10px rgba(15, 23, 42, 0.35)',
              }}
            >
              {/* Chrome Bezel + Green Pushbutton Cap */}
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #e2e8f0 0%, #64748b 100%)',
                  padding: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: isConsolePowered ? '0 0 12px #22c55e' : '0 2px 5px rgba(0,0,0,0.75)',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: isConsolePowered
                      ? 'radial-gradient(circle, #22c55e 0%, #15803d 100%)'
                      : 'radial-gradient(circle, #16a34a 0%, #14532d 100%)',
                    boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.35)',
                  }}
                />
              </div>
              <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
                <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#f8fafc', letterSpacing: '0.05em' }}>
                  START
                </div>
                <div style={{ fontSize: '9.5px', fontWeight: 700, color: isConsolePowered ? '#86efac' : '#cbd5e1' }}>
                  {isConsolePowered ? 'HPU AKTIF' : 'Nyalakan HPU'}
                </div>
              </div>
            </button>

            {/* 2. ROW 1 RIGHT: AMBER PILOT INDICATOR LAMP (RUN - NON-BUTTON) */}
            <div
              role="status"
              aria-label={`Lampu Indikator RUN: ${isConsolePowered ? 'Menyala' : 'Mati'}`}
              style={{
                minHeight: '96px',
                background: '#0f172a',
                border: `2px solid ${isConsolePowered ? '#f59e0b' : '#334155'}`,
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 10px rgba(15, 23, 42, 0.35)',
              }}
            >
              {/* Chrome Bezel + Faceted Amber Jewel Dome */}
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #e2e8f0 0%, #64748b 100%)',
                  padding: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: isConsolePowered
                      ? 'radial-gradient(circle, #fde047 0%, #f59e0b 65%, #b45309 100%)'
                      : 'radial-gradient(circle, #78350f 0%, #451a03 100%)',
                    boxShadow: isConsolePowered
                      ? '0 0 16px #f59e0b, inset 0 2px 4px rgba(255,255,255,0.65)'
                      : 'inset 0 2px 5px rgba(0,0,0,0.75)',
                    transition: 'all 0.2s ease',
                  }}
                />
              </div>
              <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
                <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#f8fafc', letterSpacing: '0.05em' }}>
                  RUN
                </div>
                <div style={{ fontSize: '9.5px', fontWeight: 700, color: isConsolePowered ? '#fde047' : '#cbd5e1' }}>
                  {isConsolePowered ? 'LAMPU MENYALA' : 'STANDBY MATI'}
                </div>
              </div>
            </div>

            {/* 3. ROW 2 LEFT: RED PUSHBUTTON (STOP) */}
            <button
              onClick={handleStopClick}
              title="Matikan Unit Hidrolik Kemiringan Tanur (STOP)"
              style={{
                minHeight: '96px',
                background: '#0f172a',
                border: `2px solid ${!tiltPowerOn ? '#ef4444' : '#334155'}`,
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(15, 23, 42, 0.35)',
              }}
            >
              {/* Chrome Bezel + Red Pushbutton Cap */}
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #e2e8f0 0%, #64748b 100%)',
                  padding: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: !tiltPowerOn ? '0 0 10px rgba(239, 68, 68, 0.45)' : '0 2px 5px rgba(0,0,0,0.75)',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: !tiltPowerOn
                      ? 'radial-gradient(circle, #ef4444 0%, #991b1b 100%)'
                      : 'radial-gradient(circle, #dc2626 0%, #7f1d1d 100%)',
                    boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.3)',
                  }}
                />
              </div>
              <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
                <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#f8fafc', letterSpacing: '0.05em' }}>
                  STOP
                </div>
                <div style={{ fontSize: '9.5px', fontWeight: 700, color: !tiltPowerOn ? '#fca5a5' : '#cbd5e1' }}>
                  {!tiltPowerOn ? 'HPU BERHENTI' : 'Matikan HPU'}
                </div>
              </div>
            </button>

            {/* 4. ROW 2 RIGHT: BLACK ROTARY SELECTOR SWITCH (TILT MODE: LOCK / ARMED) */}
            <button
              onClick={handleToggleTiltSwitch}
              title="Putar Saklar Izin Kemiringan Tanur (LOCK / ARMED)"
              style={{
                minHeight: '96px',
                background: '#0f172a',
                border: `2px solid ${tiltStatusBadge.border}`,
                borderRadius: '10px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(15, 23, 42, 0.35)',
              }}
            >
              {/* Chrome Bezel + Rotating Black Selector Switch */}
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #e2e8f0 0%, #64748b 100%)',
                  padding: '5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, #1e293b 0%, #020617 100%)',
                    border: '1.5px solid #475569',
                    transform: `rotate(${tiltPermit ? '0deg' : '-45deg'})`,
                    transition: 'transform 0.18s ease-out',
                    display: 'flex',
                    justifyContent: 'center',
                  }}
                >
                  {/* White Pointer Bar */}
                  <div
                    style={{
                      width: '4px',
                      height: '16px',
                      background: '#ffffff',
                      borderRadius: '2px',
                      marginTop: '3px',
                    }}
                  />
                </div>
              </div>

              <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
                <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#f8fafc', letterSpacing: '0.05em' }}>
                  TILT
                </div>
                <span
                  style={{
                    display: 'inline-block',
                    marginTop: '2px',
                    padding: '1px 7px',
                    borderRadius: '4px',
                    fontSize: '9.5px',
                    fontWeight: 900,
                    background: tiltStatusBadge.bg,
                    color: tiltStatusBadge.color,
                    border: `1px solid ${tiltStatusBadge.border}`,
                  }}
                >
                  {tiltStatusBadge.text}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* DOCKED ORANGE REMOTE PENDANT COB-61 STATUS & PICKUP / RETURN BAR      */}
        {/* ===================================================================== */}
        <div
          style={{
            background: '#0f172a',
            border: `1.5px solid ${isRemoteHeld ? '#38bdf8' : '#ea580c'}`,
            borderRadius: '10px',
            padding: isMobile ? '10px' : '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: '1 1 210px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span
                style={{
                  background: '#9a3412',
                  color: '#ffedd5',
                  border: '1px solid #fb923c',
                  borderRadius: '4px',
                  padding: '1px 6px',
                  fontSize: '9.5px',
                  fontWeight: 900,
                }}
              >
                COB-61 PENDANT
              </span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  color: isTiltReady ? '#4ade80' : '#cbd5e1',
                }}
              >
                {isTiltReady ? 'Siap Tapping Hidrolik' : 'Menunggu START + TILT ARMED'}
              </span>
            </div>
            <div style={{ fontSize: '10.5px', color: '#cbd5e1', lineHeight: 1.35 }}>
              {isRemoteHeld
                ? 'Remot gantung oranye sedang dipegang operator di kanan layar untuk menekan TUANG / TEGAK.'
                : 'Remot gantung oranye tergantung pada holster kanan Box Putih. Ambil remot untuk memiringkan tanur.'}
            </div>
          </div>

          <button
            onClick={handleTogglePendant}
            style={{
              minHeight: '44px',
              padding: '8px 14px',
              borderRadius: '8px',
              background: isRemoteHeld ? '#1e293b' : '#c2410c',
              border: `1.5px solid ${isRemoteHeld ? '#38bdf8' : '#fb923c'}`,
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 900,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flex: isMobile ? '1 1 100%' : '0 0 auto',
            }}
          >
            {isRemoteHeld ? 'GANTUNG KEMBALI REMOT KE BOX' : 'AMBIL REMOT ORANYE COB-61'}
          </button>
        </div>
      </div>
    </div>
  );
};
