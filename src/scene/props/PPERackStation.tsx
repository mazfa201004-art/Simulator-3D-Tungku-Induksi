import React, { useState, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useSimStore } from '../../store/useSimStore';
import { ApdCategory, APD_GUIDES } from '../../sim/apdGuides';
import { inductionAudio } from '../fx/InductionAudio';
import { FireExtinguisher } from './FireExtinguisher';

interface PPERackStationProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
}

const APD_SLOT_LOCAL_ANCHORS: Record<ApdCategory, Array<[number, number, number]>> = {
  helmet: [
    [-0.42, 1.82, 0.08],
    [-0.08, 1.82, 0.08],
  ],
  mask: [[0.36, 1.84, 0.08]],
  apron: [
    [-0.38, 1.24, 0.02],
    [0.04, 1.24, 0.02],
    [0.42, 1.24, 0.02],
  ],
  gloves: [
    [-0.36, 0.80, 0.08],
    [0.04, 0.80, 0.08],
    [0.40, 0.80, 0.08],
  ],
  boots: [
    [-0.38, 0.39, 0.06],
    [0.02, 0.39, 0.06],
    [0.40, 0.39, 0.06],
  ],
};

const RACK_LOCAL_CENTER = new THREE.Vector3(0, 1.15, 0);
const MAX_PREVIEW_DISTANCE_METERS = 4.8;

/**
 * PPERackStation: Authentic Foundry PPE Corner Station (Pojok APD & APAR Bengkel).
 * - Placed directly in the actual corner of the workshop walls (Back Wall Z=-12m & Left Wall X=-12m).
 * - Back of the steel rack sits 100% flush against the Back Wall.
 * - APAR (apar-dock-1) mounts 100% flush against the adjacent Left Wall in the corner (zero floating).
 * - Features independent individual slots aligned with GBPM Bagian 3 & Storyboard Scene 1.1:
 *   1. Helm Keselamatan & Pelindung Wajah Polikarbonat (2 slot: Slot 0 Kiri, Slot 1 Tengah)
 *   2. Masker Respirator Filter Ganda & Kacamata Keselamatan (mask)
 *   3. Pakaian Kerja Tahan Panas & Apron Kulit Aluminized (3 slot: Slot 0 Kiri, Slot 1 Tengah, Slot 2 Kanan)
 *   4. Sarung Tangan Kerja Tahan Panas Tinggi (3 slot: Slot 0 Kiri, Slot 1 Tengah, Slot 2 Kanan)
 *   5. Sepatu Boot Keselamatan Pengecoran & Pelindung Betis (3 slot: Slot 0 Kiri, Slot 1 Tengah, Slot 2 Kanan)
 */
export const PPERackStation: React.FC<PPERackStationProps> = ({
  position = [-10.9, 0, -11.78],
  rotation = [0, 0, 0],
}) => {
  const { camera, size } = useThree();
  const rackGroupRef = useRef<THREE.Group>(null);
  const anchorWorldVecRef = useRef(new THREE.Vector3());
  const anchorProjVecRef = useRef(new THREE.Vector3());
  const rackCenterWorldRef = useRef(new THREE.Vector3());
  const cameraForwardRef = useRef(new THREE.Vector3());
  const toAnchorRef = useRef(new THREE.Vector3());
  const lastSyncedAnchorRef = useRef<{ x: number; y: number; visible: boolean } | null>(null);

  const setActiveHoverObject = useSimStore((s) => s.setActiveHoverObject);
  const apdItems = useSimStore((s) => s.apdItems);
  const equippedApdSlots = useSimStore((s) => s.equippedApdSlots);
  const selectedApdPreview = useSimStore((s) => s.selectedApdPreview);
  const selectApdPreview = useSimStore((s) => s.selectApdPreview);
  const clearApdPreview = useSimStore((s) => s.clearApdPreview);
  const setApdPreviewAnchor = useSimStore((s) => s.setApdPreviewAnchor);
  const interactApdSlot = useSimStore((s) => s.interactApdSlot);
  const isJobOrderModalOpen = useSimStore((s) => s.isJobOrderModalOpen);
  const setJobOrderModalOpen = useSimStore((s) => s.setJobOrderModalOpen);
  const isJobOrderPinned = useSimStore((s) => s.isJobOrderPinned);
  const isInspectionModalOpen = useSimStore((s) => s.isInspectionModalOpen);
  const setInspectionModalOpen = useSimStore((s) => s.setInspectionModalOpen);
  const inspection = useSimStore((s) => s.inspection);

  const inspectionVerifiedCount =
    (inspection.bottom ? 1 : 0) +
    (inspection.wall ? 1 : 0) +
    (inspection.lip ? 1 : 0) +
    (inspection.mold ? 1 : 0);

  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const computeSlotScreenAnchor = useCallback(
    (category: ApdCategory, slotIndex: number): { x: number; y: number; visible: boolean } | null => {
      const rack = rackGroupRef.current;
      if (!rack) return null;
      const localCoords = APD_SLOT_LOCAL_ANCHORS[category]?.[slotIndex] || APD_SLOT_LOCAL_ANCHORS[category][0];
      anchorWorldVecRef.current.set(localCoords[0], localCoords[1], localCoords[2]);
      rack.localToWorld(anchorWorldVecRef.current);

      cameraForwardRef.current.set(0, 0, -1).applyQuaternion(camera.quaternion);
      toAnchorRef.current.subVectors(anchorWorldVecRef.current, camera.position);
      const inFront = toAnchorRef.current.dot(cameraForwardRef.current) > 0.1;

      anchorProjVecRef.current.copy(anchorWorldVecRef.current).project(camera);
      const x = (anchorProjVecRef.current.x * 0.5 + 0.5) * size.width;
      const y = (-anchorProjVecRef.current.y * 0.5 + 0.5) * size.height;
      const visible =
        inFront &&
        anchorProjVecRef.current.z >= -1 &&
        anchorProjVecRef.current.z <= 1 &&
        x >= -40 &&
        x <= size.width + 40 &&
        y >= -40 &&
        y <= size.height + 40;

      return { x, y, visible };
    },
    [camera, size]
  );

  useFrame(() => {
    const preview = useSimStore.getState().selectedApdPreview;
    const rack = rackGroupRef.current;
    if (!preview || !rack) {
      lastSyncedAnchorRef.current = null;
      return;
    }

    rackCenterWorldRef.current.copy(RACK_LOCAL_CENTER);
    rack.localToWorld(rackCenterWorldRef.current);
    if (camera.position.distanceTo(rackCenterWorldRef.current) > MAX_PREVIEW_DISTANCE_METERS) {
      clearApdPreview();
      lastSyncedAnchorRef.current = null;
      return;
    }

    const nextAnchor = computeSlotScreenAnchor(preview.category, preview.slotIndex);
    if (!nextAnchor) return;

    const prev = lastSyncedAnchorRef.current;
    if (
      !prev ||
      prev.visible !== nextAnchor.visible ||
      Math.abs(prev.x - nextAnchor.x) >= 1.5 ||
      Math.abs(prev.y - nextAnchor.y) >= 1.5
    ) {
      lastSyncedAnchorRef.current = nextAnchor;
      setApdPreviewAnchor(nextAnchor);
    }
  });

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setFeedbackToast(null);
    }, 2800);
  };

  const equippedCount =
    (apdItems.helmet ? 1 : 0) +
    (apdItems.mask ? 1 : 0) +
    (apdItems.apron ? 1 : 0) +
    (apdItems.gloves ? 1 : 0) +
    (apdItems.boots ? 1 : 0);

  const allEquipped = equippedCount === 5;

  const handleSlotClick = (
    e: any,
    category: ApdCategory,
    slotIndex: number
  ) => {
    // Abaikan geseran kamera (swipe-to-look) pada layar sentuh agar tidak memicu tap APD secara tidak sengaja
    if (typeof e.delta === 'number' && e.delta > 8) return;
    e.stopPropagation();
    inductionAudio.resume();
    inductionAudio.playClick();

    const isSlotEquipped =
      category === 'mask' ? equippedApdSlots.mask : equippedApdSlots[category] === slotIndex;
    const isSlotLocked =
      category !== 'mask' && equippedApdSlots[category] !== null && equippedApdSlots[category] !== slotIndex;

    if (isSlotEquipped || isSlotLocked) {
      const result = interactApdSlot(category, slotIndex);
      if (result.message) {
        showToast(result.message);
        setActiveHoverObject(result.message);
      }
      return;
    }

    const isAlreadyPreviewed =
      selectedApdPreview?.category === category && selectedApdPreview?.slotIndex === slotIndex;

    if (!isAlreadyPreviewed) {
      setFeedbackToast(null);
      inductionAudio.vibrate(15);
      selectApdPreview(category, slotIndex);
      const initialAnchor = computeSlotScreenAnchor(category, slotIndex);
      if (initialAnchor) {
        lastSyncedAnchorRef.current = initialAnchor;
        setApdPreviewAnchor(initialAnchor);
      }
      setActiveHoverObject(`${APD_GUIDES[category].shortLabel} (Ketuk/Klik Sekali Lagi untuk Memakai)`);
      return;
    }

    const result = interactApdSlot(category, slotIndex);
    inductionAudio.playSuccess();
    inductionAudio.vibrate(35);
    if (result.message) {
      showToast(result.message);
      setActiveHoverObject(result.message);
    }
  };

  const getSlotHoverText = (
    category: ApdCategory,
    slotIndex: number,
    slotName: string
  ) => {
    const isPreviewingThis =
      selectedApdPreview?.category === category && selectedApdPreview?.slotIndex === slotIndex;

    if (category === 'mask') {
      if (equippedApdSlots.mask) {
        return `Dudukan ${slotName} (Klik untuk Menyimpan Kembali)`;
      }
      return isPreviewingThis
        ? `${slotName} (Ketuk/Klik Sekali Lagi untuk Memakai)`
        : `${slotName} (Ketuk/Klik 1x untuk Cara & Ketentuan Pakai)`;
    }

    const currentSlot = equippedApdSlots[category];
    if (currentSlot === slotIndex) {
      return `Dudukan Kosong ${slotName} (Klik untuk Menyimpan Kembali)`;
    }
    if (currentSlot === null) {
      return isPreviewingThis
        ? `${slotName} (Ketuk/Klik Sekali Lagi untuk Memakai)`
        : `${slotName} (Ketuk/Klik 1x untuk Cara & Ketentuan Pakai)`;
    }
    return `${slotName} (Terkunci: Anda sedang memakai APD ini dari slot lain)`;
  };

  const setHover = (e: any, name: string | null) => {
    e.stopPropagation();
    setHoveredItem(name);
    setActiveHoverObject(name);
    if (typeof document !== 'undefined') {
      document.body.style.cursor = name ? 'pointer' : 'auto';
    }
  };

  const clearHover = (e: any) => {
    e.stopPropagation();
    setHoveredItem(null);
    setActiveHoverObject(null);
    if (typeof document !== 'undefined') {
      document.body.style.cursor = 'auto';
    }
  };

  const steelRackMat = { color: '#0f172a', roughness: 0.6, metalness: 0.5 };
  const shelfMat = { color: '#1e293b', roughness: 0.65, metalness: 0.6 };

  return (
    <group ref={rackGroupRef} position={position} rotation={rotation} name="Prop_PPERackStation_WorkshopCorner">
      {/* ========================================================================= */}
      {/* 1. WORKSHOP CORNER FLOOR DEMARCATION PAD & OVERHEAD LUMINAIRE             */}
      {/* ========================================================================= */}
      <group name="Corner_Safety_Floor_Zone">
        {/* Dark Industrial Floor Mat in the Workshop Corner (Extended to cover Document Desk beside APAR) */}
        <mesh position={[-0.05, 0.003, 1.32]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.1, 3.15]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
        {/* Front Yellow Hazard Line */}
        <mesh position={[-0.05, 0.005, 2.88]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.1, 0.09]} />
          <meshBasicMaterial color="#eab308" />
        </mesh>
        {/* Right Side Yellow Hazard Line */}
        <mesh position={[0.98, 0.005, 1.32]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[3.15, 0.09]} />
          <meshBasicMaterial color="#eab308" />
        </mesh>
        <Text
          position={[0.0, 0.008, 2.70]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.055}
          color="#facc15"
          fontWeight="bold"
          anchorX="center"
          anchorY="middle"
        >
          AREA POJOK APD, APAR &amp; DOKUMEN KERJA
        </Text>

        {/* Overhead Fluorescent Luminaire Mounted Flush on Back Wall */}
        <group position={[0.0, 2.48, -0.14]}>
          <mesh>
            <boxGeometry args={[1.5, 0.06, 0.12]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.035, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 1.4, 10]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        </group>
      </group>

      {/* ========================================================================= */}
      {/* 2. WALL-MOUNTED APAR ON LEFT WORKSHOP WALL (X = -12.0m, 100% Flush)       */}
      {/* Local x = -1.095 -> World X = -10.9 - 1.095 = -11.995m (Right on Left Wall) */}
      {/* ========================================================================= */}
      <group position={[-1.095, 0, 0.92]}>
        {/* Floor Demarcation Box Below APAR */}
        <mesh position={[0.32, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.56, 0.56]} />
          <meshBasicMaterial color="#dc2626" />
        </mesh>
        <mesh position={[0.32, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.48, 0.48]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
        <Text
          position={[0.32, 0.009, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          fontSize={0.038}
          color="#facc15"
          fontWeight="bold"
        >
          APAR K3
        </Text>

        {/* FireExtinguisher mounted directly at x=0 (flush against Left Wall X=-12.0m) */}
        <FireExtinguisher
          id="apar-dock-1"
          position={[0, 1.35, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </group>

      {/* ========================================================================= */}
      {/* 2B. OPERATOR DOCUMENT DESK BESIDE APAR ON LEFT WALL (JOB ORDER & INSPEKSI) */}
      {/* Placed at local [-0.74, 0, 2.08] facing +X into the workshop room         */}
      {/* ========================================================================= */}
      <group
        position={[-0.74, 0, 2.08]}
        rotation={[0, Math.PI / 2, 0]}
        name="Operator_Document_Desk_Beside_APAR"
      >
        {/* Wall Signboard Above Document Desk (Flush against Left Wall) */}
        <group position={[0, 1.30, -0.34]}>
          <mesh>
            <boxGeometry args={[1.18, 0.22, 0.025]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.002]}>
            <boxGeometry args={[1.22, 0.25, 0.015]} />
            <meshStandardMaterial color="#eab308" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.014]}>
            <planeGeometry args={[1.14, 0.19]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <Text
            position={[0, 0.035, 0.018]}
            fontSize={0.042}
            color="#f8fafc"
            fontWeight="bold"
            anchorX="center"
            anchorY="middle"
          >
            MEJA DOKUMEN KERJA OPERATOR
          </Text>
          <Text
            position={[0, -0.038, 0.018]}
            fontSize={0.029}
            color="#38bdf8"
            fontWeight="bold"
            anchorX="center"
            anchorY="middle"
          >
            KLIK KERTAS JOB ORDER ATAU LAPORAN INSPEKSI UNTUK MEMEGANG
          </Text>
        </group>

        {/* Industrial Steel Workbench Frame & Tabletop */}
        {/* Tabletop Surface (1.24m wide x 0.68m deep, at height 0.80m) */}
        <mesh position={[0, 0.80, 0]}>
          <boxGeometry args={[1.24, 0.045, 0.68]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Safety Yellow Front Trim Edge */}
        <mesh position={[0, 0.80, 0.342]}>
          <boxGeometry args={[1.24, 0.046, 0.012]} />
          <meshStandardMaterial color="#eab308" roughness={0.35} />
        </mesh>
        {/* Back Splash Lip against Left Wall */}
        <mesh position={[0, 0.86, -0.325]}>
          <boxGeometry args={[1.24, 0.08, 0.025]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Lower Storage Shelf */}
        <mesh position={[0, 0.26, 0]}>
          <boxGeometry args={[1.14, 0.025, 0.58]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* 4 Square Steel Legs */}
        {[-0.56, 0.56].map((lx, li) =>
          [-0.29, 0.29].map((lz, lzi) => (
            <mesh key={`doc-desk-leg-${li}-${lzi}`} position={[lx, 0.40, lz]}>
              <boxGeometry args={[0.045, 0.78, 0.045]} />
              <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} />
            </mesh>
          ))
        )}

        {/* =================================================================== */}
        {/* DOCUMENT 1 (LEFT SLOT ON DESK): KERTAS JOB ORDER (SPK CUSTOMER)     */}
        {/* =================================================================== */}
        <group
          position={[-0.30, 0.826, 0.02]}
          onClick={(e) => {
            e.stopPropagation();
            inductionAudio.resume();
            inductionAudio.playClick();
            const nextState = !isJobOrderModalOpen;
            setJobOrderModalOpen(nextState);
            showToast(
              nextState
                ? 'Kertas Job Order diambil (Tampil di sebelah kanan layar)'
                : 'Kertas Job Order diletakkan kembali di meja'
            );
          }}
          onPointerOver={(e) =>
            setHover(
              e,
              isJobOrderModalOpen
                ? 'Slot Kertas Job Order (Klik untuk Meletakkan Kembali ke Meja)'
                : 'Kertas Job Order / SPK Customer (Klik untuk Mengambil & Membaca di Kanan Layar)'
            )
          }
          onPointerOut={clearHover}
        >
          {!isJobOrderModalOpen ? (
            <group rotation={[0, 0.05, 0]}>
              {/* Wooden Clipboard Backing */}
              <mesh position={[0, 0.006, 0]}>
                <boxGeometry args={[0.36, 0.012, 0.46]} />
                <meshStandardMaterial
                  color={hoveredItem?.includes('Kertas Job Order') ? '#b45309' : '#78350f'}
                  roughness={0.65}
                />
              </mesh>
              {/* Metallic Spring Clip at Top of Clipboard */}
              <mesh position={[0, 0.018, -0.19]}>
                <boxGeometry args={[0.14, 0.018, 0.045]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
              {/* Crisp White Job Order Paper Sheet */}
              <mesh position={[0, 0.014, 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.31, 0.40]} />
                <meshStandardMaterial color="#fcfaf2" roughness={0.5} />
              </mesh>
              {/* Blue Header Strip on Paper */}
              <mesh position={[0, 0.015, -0.14]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.28, 0.06]} />
                <meshBasicMaterial color="#0284c7" />
              </mesh>
              <Text
                position={[0, 0.017, -0.14]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.022}
                color="#ffffff"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                KERTAS JOB ORDER
              </Text>
              <Text
                position={[0, 0.017, -0.06]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.017}
                color="#0f172a"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                SPESIFIKASI &amp; KOMPOSISI 250 KG
              </Text>
              {/* Simulated Table Lines on Paper */}
              {[-0.01, 0.03, 0.07, 0.11].map((pz, pi) => (
                <mesh key={`jo-line-${pi}`} position={[0, 0.015, pz]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.26, 0.008]} />
                  <meshBasicMaterial color="#94a3b8" />
                </mesh>
              ))}
              <Text
                position={[0, 0.017, 0.165]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.018}
                color={isJobOrderPinned ? '#15803d' : '#b45309'}
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                {isJobOrderPinned ? '✓ SUDAH DISEMATKAN' : 'KLIK UNTUK AMBIL'}
              </Text>
            </group>
          ) : (
            /* Empty Slot Outline when Paper is Held on Right Side of Screen */
            <group position={[0, 0.003, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.36, 0.46]} />
                <meshBasicMaterial color="#0284c7" transparent opacity={0.28} />
              </mesh>
              <Text
                position={[0, 0.005, -0.03]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.021}
                color="#38bdf8"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                JOB ORDER DIPEGANG
              </Text>
              <Text
                position={[0, 0.005, 0.04]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.017}
                color="#facc15"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                KLIK UNTUK LETAKKAN
              </Text>
            </group>
          )}
        </group>

        {/* =================================================================== */}
        {/* DOCUMENT 2 (RIGHT SLOT ON DESK): KERTAS LAPORAN INSPEKSI            */}
        {/* =================================================================== */}
        <group
          position={[0.30, 0.826, 0.02]}
          onClick={(e) => {
            e.stopPropagation();
            inductionAudio.resume();
            inductionAudio.playClick();
            const nextState = !isInspectionModalOpen;
            setInspectionModalOpen(nextState);
            showToast(
              nextState
                ? 'Kertas Laporan Inspeksi diambil (Tampil di sebelah kanan layar)'
                : 'Kertas Laporan Inspeksi diletakkan kembali di meja'
            );
          }}
          onPointerOver={(e) =>
            setHover(
              e,
              isInspectionModalOpen
                ? 'Slot Kertas Laporan Inspeksi (Klik untuk Meletakkan Kembali ke Meja)'
                : 'Kertas Laporan Inspeksi Krusibel & Cetakan (Klik untuk Mengambil & Memegang di Kanan Layar)'
            )
          }
          onPointerOut={clearHover}
        >
          {!isInspectionModalOpen ? (
            <group rotation={[0, -0.05, 0]}>
              {/* Wooden Clipboard Backing */}
              <mesh position={[0, 0.006, 0]}>
                <boxGeometry args={[0.36, 0.012, 0.46]} />
                <meshStandardMaterial
                  color={hoveredItem?.includes('Kertas Laporan Inspeksi') ? '#b45309' : '#78350f'}
                  roughness={0.65}
                />
              </mesh>
              {/* Metallic Spring Clip at Top of Clipboard */}
              <mesh position={[0, 0.018, -0.19]}>
                <boxGeometry args={[0.14, 0.018, 0.045]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
              {/* Crisp White Inspection Report Paper Sheet */}
              <mesh position={[0, 0.014, 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.31, 0.40]} />
                <meshStandardMaterial color="#fcfaf2" roughness={0.5} />
              </mesh>
              {/* Amber/Emerald Header Strip on Paper */}
              <mesh position={[0, 0.015, -0.14]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.28, 0.06]} />
                <meshBasicMaterial color={inspectionVerifiedCount === 4 ? '#15803d' : '#d97706'} />
              </mesh>
              <Text
                position={[0, 0.017, -0.14]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.020}
                color="#ffffff"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                LAPORAN INSPEKSI
              </Text>
              <Text
                position={[0, 0.017, -0.06]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.016}
                color="#0f172a"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                KRUSIBEL, SPOUT &amp; CETAKAN
              </Text>
              {/* Simulated Checklist Rows on Paper */}
              {[-0.01, 0.03, 0.07, 0.11].map((pz, pi) => (
                <mesh key={`insp-line-${pi}`} position={[0, 0.015, pz]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.26, 0.008]} />
                  <meshBasicMaterial color="#94a3b8" />
                </mesh>
              ))}
              <Text
                position={[0, 0.017, 0.165]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.018}
                color={inspectionVerifiedCount === 4 ? '#15803d' : '#b45309'}
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                {inspectionVerifiedCount === 4
                  ? '✓ LULUS [4/4]'
                  : `KLIK AMBIL [${inspectionVerifiedCount}/4]`}
              </Text>
            </group>
          ) : (
            /* Empty Slot Outline when Inspection Paper is Held on Right Side of Screen */
            <group position={[0, 0.003, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.36, 0.46]} />
                <meshBasicMaterial color="#10b981" transparent opacity={0.28} />
              </mesh>
              <Text
                position={[0, 0.005, -0.03]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.020}
                color="#34d399"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                LAPORAN DIPEGANG
              </Text>
              <Text
                position={[0, 0.005, 0.04]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.017}
                color="#facc15"
                fontWeight="bold"
                anchorX="center"
                anchorY="middle"
              >
                KLIK UNTUK LETAKKAN
              </Text>
            </group>
          )}
        </group>
      </group>

      {/* ========================================================================= */}
      {/* 3. STEEL PPE RACK MOUNTED FLUSH AGAINST BACK WORKSHOP WALL (Z = -12.0m)   */}
      {/* Local z = -0.20 -> World Z = -11.78 - 0.20 = -11.98m (Flush on Back Wall)  */}
      {/* ========================================================================= */}
      <group position={[0.0, 0, 0]} name="Steel_PPE_Rack_Assembly">
        {/* Heavy Base Footing Skid */}
        <mesh position={[0, 0.04, -0.02]}>
          <boxGeometry args={[1.52, 0.08, 0.42]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} metalness={0.6} />
        </mesh>

        {/* Main Structural Backing Board (Flush against Back Wall) */}
        <mesh position={[0, 1.12, -0.20]}>
          <boxGeometry args={[1.46, 2.12, 0.03]} />
          <meshStandardMaterial {...steelRackMat} />
        </mesh>

        {/* Safety Yellow Outer Frame Posts */}
        <mesh position={[0, 2.20, -0.19]}>
          <boxGeometry args={[1.50, 0.06, 0.04]} />
          <meshStandardMaterial color="#eab308" roughness={0.3} />
        </mesh>
        <mesh position={[-0.73, 1.12, -0.19]}>
          <boxGeometry args={[0.06, 2.12, 0.04]} />
          <meshStandardMaterial color="#eab308" roughness={0.3} />
        </mesh>
        <mesh position={[0.73, 1.12, -0.19]}>
          <boxGeometry args={[0.06, 2.12, 0.04]} />
          <meshStandardMaterial color="#eab308" roughness={0.3} />
        </mesh>

        {/* Top Header Signboard with 5/5 K3 Readiness Status */}
        <group position={[0, 2.04, -0.17]}>
          <mesh>
            <planeGeometry args={[1.38, 0.22]} />
            <meshStandardMaterial
              color={allEquipped ? '#065f46' : '#1e3a8a'}
              roughness={0.4}
            />
          </mesh>
          <Text
            position={[0, 0.042, 0.005]}
            fontSize={0.05}
            color="#f8fafc"
            fontWeight="bold"
            anchorX="center"
            anchorY="middle"
          >
            POJOK PENYIMPANAN APD BENGKEL
          </Text>
          <Text
            position={[0, -0.048, 0.005]}
            fontSize={0.031}
            color={allEquipped ? '#34d399' : '#fde047'}
            fontWeight="bold"
            anchorX="center"
            anchorY="middle"
          >
            {allEquipped
              ? 'STATUS: 5/5 APD LENGKAP • SIAP OPERASI TANUR'
              : `STATUS: ${equippedCount}/5 APD TERPAKAI • KLIK ITEM DI RAK`}
          </Text>
        </group>

        {/* Top shelf: polycarbonate visor helmets and dual-filter respirator with goggles */}
        <mesh position={[0, 1.70, -0.02]}>
          <boxGeometry args={[1.40, 0.03, 0.36]} />
          <meshStandardMaterial {...shelfMat} />
        </mesh>

        {[
          { slotIdx: 0, x: -0.42, label: 'Kiri' },
          { slotIdx: 1, x: -0.08, label: 'Tengah' },
        ].map(({ slotIdx, x, label }) => {
          const slotName = `Helm & Visor Polikarbonat #${slotIdx + 1} (${label})`;
          const isSelected =
            selectedApdPreview?.category === 'helmet' && selectedApdPreview?.slotIndex === slotIdx;
          const isHighlighted = isSelected || hoveredItem?.includes(`#${slotIdx + 1}`);
          const domeColor = isSelected ? '#fef08a' : isHighlighted ? '#fde047' : '#eab308';

          return (
            <group
              key={`helmet-slot-${slotIdx}`}
              position={[x, 1.73, 0.0]}
              onClick={(e) => handleSlotClick(e, 'helmet', slotIdx)}
              onPointerOver={(e) => setHover(e, getSlotHoverText('helmet', slotIdx, slotName))}
              onPointerOut={clearHover}
            >
              {equippedApdSlots.helmet !== slotIdx ? (
                <group>
                  {isSelected && (
                    <mesh position={[0, -0.008, 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[0.115, 0.142, 24]} />
                      <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
                    </mesh>
                  )}
                  {/* Yellow Hard Hat Dome */}
                  <mesh position={[0, 0.02, 0]}>
                    <sphereGeometry args={[0.112, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
                    <meshStandardMaterial color={domeColor} roughness={0.25} metalness={0.1} />
                  </mesh>
                  {/* Raised Top Crown Reinforcement Ridge */}
                  <mesh position={[0, 0.123, 0]}>
                    <boxGeometry args={[0.03, 0.02, 0.185]} />
                    <meshStandardMaterial color="#ca8a04" roughness={0.3} />
                  </mesh>
                  {/* Front Hard Hat Visor Brim */}
                  <mesh position={[0, 0.022, 0.095]} rotation={[0.15, 0, 0]}>
                    <boxGeometry args={[0.175, 0.01, 0.06]} />
                    <meshStandardMaterial color={domeColor} roughness={0.25} />
                  </mesh>
                  {/* Rear Ratchet Headband Adjustment Knob */}
                  <mesh position={[0, 0.018, -0.108]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.022, 0.022, 0.018, 12]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.5} />
                  </mesh>
                  {/* Dark Chin Strap */}
                  <mesh position={[0, 0.008, 0.01]}>
                    <torusGeometry args={[0.084, 0.006, 6, 14, Math.PI]} />
                    <meshStandardMaterial color="#0f172a" roughness={0.8} />
                  </mesh>
                  {/* Heat-resistant clear polycarbonate face shield visor */}
                  <mesh position={[0, 0.026, 0.122]}>
                    <boxGeometry args={[0.185, 0.014, 0.012]} />
                    <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
                  </mesh>
                  <mesh position={[0, -0.025, 0.038]}>
                    <cylinderGeometry
                      args={[0.112, 0.112, 0.095, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68]}
                    />
                    <meshStandardMaterial
                      color="#e0f2fe"
                      transparent
                      opacity={0.58}
                      roughness={0.12}
                      metalness={0.25}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                </group>
              ) : (
                <group position={[0, 0.005, 0]}>
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.068, 0.095, 18]} />
                    <meshBasicMaterial color="#10b981" side={THREE.DoubleSide} />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}

        {/* ITEM 2: MASKER RESPIRATOR FILTER GANDA & KACAMATA KESELAMATAN (Interactive) */}
        {(() => {
          const isSelected =
            selectedApdPreview?.category === 'mask' && selectedApdPreview?.slotIndex === 0;
          const isHighlighted = isSelected || Boolean(hoveredItem?.includes('Respirator'));
          const bodyColor = isSelected ? '#64748b' : isHighlighted ? '#475569' : '#334155';

          return (
            <group
              position={[0.36, 1.80, 0.0]}
              onClick={(e) => handleSlotClick(e, 'mask', 0)}
              onPointerOver={(e) =>
                setHover(e, getSlotHoverText('mask', 0, 'Respirator Filter Ganda & Safety Goggles'))
              }
              onPointerOut={clearHover}
            >
              {/* Small Stand Pedestal */}
              <mesh position={[0, -0.05, -0.02]}>
                <cylinderGeometry args={[0.02, 0.04, 0.06, 10]} />
                <meshStandardMaterial color="#475569" metalness={0.6} />
              </mesh>

              {!equippedApdSlots.mask ? (
                <group>
                  {isSelected && (
                    <mesh position={[0, -0.088, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[0.085, 0.112, 24]} />
                      <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
                    </mesh>
                  )}

                  {/* Anti-Fog Safety Goggles (Top) */}
                  <group position={[0, 0.062, 0.02]}>
                    <mesh position={[0, 0.018, 0]}>
                      <boxGeometry args={[0.155, 0.014, 0.026]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.5} />
                    </mesh>
                    <mesh position={[0, -0.004, 0.006]}>
                      <boxGeometry args={[0.146, 0.044, 0.012]} />
                      <meshStandardMaterial
                        color="#e0f2fe"
                        transparent
                        opacity={0.68}
                        roughness={0.12}
                        metalness={0.3}
                      />
                    </mesh>
                    <mesh position={[0, 0.005, -0.035]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.068, 0.006, 6, 14]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.8} />
                    </mesh>
                  </group>

                  {/* Half-Face Dual-Cartridge Respirator Mask (Bottom) */}
                  <group position={[0, -0.015, 0.02]}>
                    {/* Facepiece Molded Cup */}
                    <mesh scale={[0.96, 1.05, 1.0]}>
                      <sphereGeometry args={[0.056, 12, 10]} />
                      <meshStandardMaterial color={bodyColor} roughness={0.6} />
                    </mesh>
                    {/* Center Exhalation Valve Cap */}
                    <mesh position={[0, -0.008, 0.055]} rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.02, 0.022, 0.016, 12]} />
                      <meshStandardMaterial color="#475569" roughness={0.45} />
                    </mesh>
                    {/* Dual Side Filter Cartridges (Filter Ganda Kiri & Kanan) */}
                    {[-1, 1].map((side) => (
                      <group
                        key={`cartridge-${side}`}
                        position={[side * 0.054, -0.01, 0.032]}
                        rotation={[0, side * 0.52, 0]}
                      >
                        <mesh rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[0.032, 0.034, 0.028, 14]} />
                          <meshStandardMaterial color="#cbd5e1" roughness={0.35} />
                        </mesh>
                        <mesh position={[0, 0, 0.016]} rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[0.024, 0.024, 0.006, 12]} />
                          <meshStandardMaterial color="#0f172a" roughness={0.7} />
                        </mesh>
                        {/* Pink/Magenta P100 Particulate Accent Band */}
                        <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[0.0345, 0.0345, 0.007, 14]} />
                          <meshStandardMaterial color="#db2777" roughness={0.45} />
                        </mesh>
                      </group>
                    ))}
                    {/* Head & Neck Harness Strap */}
                    <mesh position={[0, 0.01, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.055, 0.005, 6, 14]} />
                      <meshStandardMaterial color="#0f172a" roughness={0.85} />
                    </mesh>
                  </group>
                </group>
              ) : (
                <mesh position={[0, -0.075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.05, 0.075, 16]} />
                  <meshBasicMaterial color="#10b981" side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          );
        })()}

        {/* --------------------------------------------------------------------- */}
        {/* TIER 2 (HANGING RAIL): WEARPACK TAHAN PANAS & APRON KULIT ALUMINIZED  */}
        {/* --------------------------------------------------------------------- */}
        <mesh position={[0, 1.50, -0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 1.34, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>

        {[
          { slotIdx: 0, x: -0.38, label: 'Kiri' },
          { slotIdx: 1, x: 0.04, label: 'Tengah' },
          { slotIdx: 2, x: 0.42, label: 'Kanan' },
        ].map(({ slotIdx, x, label }) => {
          const slotName = `Wearpack Tahan Panas & Apron Kulit #${slotIdx + 1} (${label})`;
          const isSelected =
            selectedApdPreview?.category === 'apron' && selectedApdPreview?.slotIndex === slotIdx;
          const isHighlighted = isSelected || hoveredItem?.includes(`#${slotIdx + 1}`);
          // Foundry flame-retardant reddish-brown wearpack + warm orange-brown leather apron (Foto Referensi 3)
          const suitColor = isSelected ? '#b45309' : isHighlighted ? '#9a3412' : '#7c2d12';
          const suitPantsColor = isSelected ? '#9a3412' : isHighlighted ? '#852d10' : '#6c240c';
          const shoulderYokeColor = isSelected ? '#fef3c7' : isHighlighted ? '#fde68a' : '#e2d6c1';
          const apronBodyColor = isSelected ? '#fb923c' : isHighlighted ? '#ea580c' : '#c2410c';
          const apronHemColor = isSelected ? '#fdba74' : isHighlighted ? '#f97316' : '#d95b16';

          return (
            <group
              key={`wearpack-apron-slot-${slotIdx}`}
              position={[x, 1.15, -0.10]}
              onClick={(e) => handleSlotClick(e, 'apron', slotIdx)}
              onPointerOver={(e) => setHover(e, getSlotHoverText('apron', slotIdx, slotName))}
              onPointerOut={clearHover}
            >
              {/* Metal Hanger Hook & Wooden/Steel Shoulder Bar */}
              <mesh position={[0, 0.33, -0.012]}>
                <torusGeometry args={[0.028, 0.005, 6, 12, Math.PI]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} />
              </mesh>
              <mesh position={[0, 0.232, -0.012]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.007, 0.007, 0.25, 8]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
              </mesh>

              {equippedApdSlots.apron !== slotIdx ? (
                <group>
                  {isSelected && (
                    <mesh position={[0, 0.27, 0.048]}>
                      <boxGeometry args={[0.31, 0.02, 0.02]} />
                      <meshBasicMaterial color="#f59e0b" />
                    </mesh>
                  )}

                  {/* =========================================================== */}
                  {/* BACK LAYER (Z = -0.032 to +0.010): FLAME-RETARDANT WEARPACK  */}
                  {/* Strictly behind Z = +0.012 so ZERO clipping into front apron */}
                  {/* =========================================================== */}
                  {/* Dark Stand-Up Neck Collar */}
                  <mesh position={[0, 0.222, -0.012]}>
                    <boxGeometry args={[0.096, 0.038, 0.036]} />
                    <meshStandardMaterial color="#1c1917" roughness={0.8} />
                  </mesh>
                  {/* Protective Light Cream/Tan Shoulder Cape Yokes (Matching Photo 3 shoulders) */}
                  <mesh position={[-0.082, 0.194, -0.010]} rotation={[0, 0, 0.18]}>
                    <boxGeometry args={[0.108, 0.034, 0.042]} />
                    <meshStandardMaterial color={shoulderYokeColor} roughness={0.6} />
                  </mesh>
                  <mesh position={[0.082, 0.194, -0.010]} rotation={[0, 0, -0.18]}>
                    <boxGeometry args={[0.108, 0.034, 0.042]} />
                    <meshStandardMaterial color={shoulderYokeColor} roughness={0.6} />
                  </mesh>

                  {/* Wearpack Jacket Torso (Z: -0.032 to +0.008) */}
                  <mesh position={[0, 0.055, -0.012]}>
                    <boxGeometry args={[0.225, 0.28, 0.040]} />
                    <meshStandardMaterial color={suitColor} roughness={0.78} />
                  </mesh>

                  {/* Long Tailored Sleeves Draping Down Naturally (Z centered at -0.008, max Z = +0.018 outside apron width) */}
                  <group position={[-0.138, 0.045, -0.008]} rotation={[0, 0, 0.12]}>
                    <mesh>
                      <boxGeometry args={[0.054, 0.27, 0.036]} />
                      <meshStandardMaterial color={suitColor} roughness={0.78} />
                    </mesh>
                    {/* Dark Ribbed Wrist Cuff */}
                    <mesh position={[0, -0.142, 0]}>
                      <boxGeometry args={[0.048, 0.024, 0.034]} />
                      <meshStandardMaterial color="#1c1917" roughness={0.85} />
                    </mesh>
                  </group>
                  <group position={[0.138, 0.045, -0.008]} rotation={[0, 0, -0.12]}>
                    <mesh>
                      <boxGeometry args={[0.054, 0.27, 0.036]} />
                      <meshStandardMaterial color={suitColor} roughness={0.78} />
                    </mesh>
                    {/* Dark Ribbed Wrist Cuff */}
                    <mesh position={[0, -0.142, 0]}>
                      <boxGeometry args={[0.048, 0.024, 0.034]} />
                      <meshStandardMaterial color="#1c1917" roughness={0.85} />
                    </mesh>
                  </group>

                  {/* Flat Hung Wearpack Trouser Legs (Z: -0.030 to +0.006 -> 20mm clear behind Apron!) */}
                  <mesh position={[-0.058, -0.195, -0.012]}>
                    <boxGeometry args={[0.082, 0.25, 0.036]} />
                    <meshStandardMaterial color={suitPantsColor} roughness={0.8} />
                  </mesh>
                  <mesh position={[0.058, -0.195, -0.012]}>
                    <boxGeometry args={[0.082, 0.25, 0.036]} />
                    <meshStandardMaterial color={suitPantsColor} roughness={0.8} />
                  </mesh>

                  {/* =========================================================== */}
                  {/* FRONT LAYER (Z = +0.024 to +0.040): FOUNDRY LEATHER APRON    */}
                  {/* Matches Photo 3: V-neck straps, chest pocket, knee-length hem */}
                  {/* =========================================================== */}
                  {/* Left & Right V-Neck Suspenders Straps */}
                  <mesh position={[-0.052, 0.176, 0.022]} rotation={[0, 0, -0.24]}>
                    <boxGeometry args={[0.018, 0.095, 0.008]} />
                    <meshStandardMaterial color={shoulderYokeColor} roughness={0.65} />
                  </mesh>
                  <mesh position={[0.052, 0.176, 0.022]} rotation={[0, 0, 0.24]}>
                    <boxGeometry args={[0.018, 0.095, 0.008]} />
                    <meshStandardMaterial color={shoulderYokeColor} roughness={0.65} />
                  </mesh>

                  {/* Upper Bib Chest Panel */}
                  <mesh position={[0, 0.095, 0.026]}>
                    <boxGeometry args={[0.155, 0.13, 0.010]} />
                    <meshStandardMaterial color={apronBodyColor} roughness={0.58} metalness={0.08} />
                  </mesh>

                  {/* Main Apron Skirt Torso-to-Thigh Panel */}
                  <mesh position={[0, -0.045, 0.026]}>
                    <boxGeometry args={[0.196, 0.17, 0.010]} />
                    <meshStandardMaterial color={apronBodyColor} roughness={0.58} metalness={0.08} />
                  </mesh>

                  {/* Reinforced Lower Knee Hem Panel (Distinct stitched band at bottom as in Photo 3) */}
                  <mesh position={[0, -0.168, 0.027]}>
                    <boxGeometry args={[0.198, 0.078, 0.011]} />
                    <meshStandardMaterial color={apronHemColor} roughness={0.52} metalness={0.1} />
                  </mesh>
                  {/* Clean Bottom Seam Trim */}
                  <mesh position={[0, -0.208, 0.028]}>
                    <boxGeometry args={[0.200, 0.006, 0.012]} />
                    <meshStandardMaterial color="#431407" roughness={0.7} />
                  </mesh>

                  {/* Front Rectangular Bib Chest Pocket + Brand Label Patch (Matches Photo 3) */}
                  <group position={[0, 0.092, 0.034]}>
                    <mesh>
                      <boxGeometry args={[0.104, 0.068, 0.007]} />
                      <meshStandardMaterial color={apronHemColor} roughness={0.55} />
                    </mesh>
                    {/* Pocket Top Flap Seam */}
                    <mesh position={[0, 0.026, 0.004]}>
                      <boxGeometry args={[0.106, 0.012, 0.004]} />
                      <meshStandardMaterial color="#9a3412" roughness={0.65} />
                    </mesh>
                    {/* Dark Stitched Label Strip on Chest Pocket */}
                    <mesh position={[0, 0.012, 0.005]}>
                      <boxGeometry args={[0.046, 0.010, 0.003]} />
                      <meshStandardMaterial color="#1c1917" roughness={0.8} />
                    </mesh>
                  </group>

                  {/* Side Waist Tie Tabs (Tucked cleanly at sides, Rear-tied per K3 rule) */}
                  <mesh position={[-0.104, 0.01, 0.014]}>
                    <boxGeometry args={[0.016, 0.016, 0.032]} />
                    <meshStandardMaterial color="#431407" roughness={0.75} />
                  </mesh>
                  <mesh position={[0.104, 0.01, 0.014]}>
                    <boxGeometry args={[0.016, 0.016, 0.032]} />
                    <meshStandardMaterial color="#431407" roughness={0.75} />
                  </mesh>
                </group>
              ) : (
                <mesh position={[0, 0.26, -0.012]}>
                  <cylinderGeometry args={[0.006, 0.006, 0.10, 8]} />
                  <meshBasicMaterial color="#10b981" />
                </mesh>
              )}
            </group>
          );
        })}

        {/* --------------------------------------------------------------------- */}
        {/* TIER 3 (MIDDLE SHELF): SARUNG TANGAN KERJA TAHAN PANAS (GAUNTLET)     */}
        {/* --------------------------------------------------------------------- */}
        <mesh position={[0, 0.72, -0.02]}>
          <boxGeometry args={[1.40, 0.03, 0.36]} />
          <meshStandardMaterial {...shelfMat} />
        </mesh>

        {[
          { slotIdx: 0, x: -0.36, label: 'Kiri' },
          { slotIdx: 1, x: 0.04, label: 'Tengah' },
          { slotIdx: 2, x: 0.40, label: 'Kanan' },
        ].map(({ slotIdx, x, label }) => {
          const slotName = `Sarung Tangan Tahan Panas Gauntlet #${slotIdx + 1} (${label})`;
          const isSelected =
            selectedApdPreview?.category === 'gloves' && selectedApdPreview?.slotIndex === slotIdx;
          const isHighlighted = isSelected || hoveredItem?.includes(`#${slotIdx + 1}`);
          const palmColor = isSelected ? '#f59e0b' : isHighlighted ? '#d97706' : '#b45309';
          const gauntletColor = isSelected ? '#e2e8f0' : '#94a3b8';

          return (
            <group
              key={`gloves-slot-${slotIdx}`}
              position={[x, 0.76, 0.0]}
              onClick={(e) => handleSlotClick(e, 'gloves', slotIdx)}
              onPointerOver={(e) => setHover(e, getSlotHoverText('gloves', slotIdx, slotName))}
              onPointerOut={clearHover}
            >
              {equippedApdSlots.gloves !== slotIdx ? (
                <group>
                  {isSelected && (
                    <mesh position={[0, -0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[0.11, 0.135, 24]} />
                      <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
                    </mesh>
                  )}
                  {[-0.056, 0.056].map((gx, gi) => (
                    <group key={`glove-hand-${slotIdx}-${gi}`} position={[gx, 0, 0]}>
                      {/* Extended Heat-Shielded Aluminized Gauntlet Cuff (15-20 cm) */}
                      <mesh position={[0, 0, -0.078]} rotation={[Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.031, 0.038, 0.075, 10]} />
                        <meshStandardMaterial color={gauntletColor} metalness={0.55} roughness={0.35} />
                      </mesh>
                      {/* Thick Kevlar / Heat-Resistant Leather Palm */}
                      <mesh position={[0, 0, -0.005]}>
                        <boxGeometry args={[0.066, 0.024, 0.082]} />
                        <meshStandardMaterial color={palmColor} roughness={0.75} />
                      </mesh>
                      {/* 4 Protective Fingers */}
                      {[-0.022, -0.007, 0.007, 0.022].map((fx, fi) => (
                        <mesh key={`f-${fi}`} position={[fx, 0, 0.056]} rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[0.007, 0.006, 0.05, 6]} />
                          <meshStandardMaterial color={palmColor} roughness={0.75} />
                        </mesh>
                      ))}
                      {/* Thumb */}
                      <mesh
                        position={[gi === 0 ? 0.04 : -0.04, 0, 0.012]}
                        rotation={[Math.PI / 2, 0, gi === 0 ? -0.45 : 0.45]}
                      >
                        <cylinderGeometry args={[0.008, 0.007, 0.042, 6]} />
                        <meshStandardMaterial color={palmColor} roughness={0.75} />
                      </mesh>
                    </group>
                  ))}
                </group>
              ) : (
                <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.20, 0.20]} />
                  <meshBasicMaterial color="#10b981" transparent opacity={0.65} side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          );
        })}

        {/* --------------------------------------------------------------------- */}
        {/* TIER 4 (BOTTOM SHELF): SEPATU BOOT FOUNDRY & PELINDUNG BETIS (SPATS)  */}
        {/* --------------------------------------------------------------------- */}
        <mesh position={[0, 0.26, -0.02]}>
          <boxGeometry args={[1.40, 0.03, 0.36]} />
          <meshStandardMaterial {...shelfMat} />
        </mesh>

        {[
          { slotIdx: 0, x: -0.38, label: 'Kiri' },
          { slotIdx: 1, x: 0.02, label: 'Tengah' },
          { slotIdx: 2, x: 0.40, label: 'Kanan' },
        ].map(({ slotIdx, x, label }) => {
          const slotName = `Sepatu Boot Keselamatan Hitam #${slotIdx + 1} (${label})`;
          const isSelected =
            selectedApdPreview?.category === 'boots' && selectedApdPreview?.slotIndex === slotIdx;
          const isHighlighted = isSelected || hoveredItem?.includes(`#${slotIdx + 1}`);
          // Clean plain black foundry safety boots (#18181b / #27272a on hover)
          const bootUpperColor = isSelected ? '#3f3f46' : isHighlighted ? '#27272a' : '#18181b';
          const bootSoleColor = '#09090b';

          return (
            <group
              key={`boots-slot-${slotIdx}`}
              position={[x, 0.28, -0.01]}
              onClick={(e) => handleSlotClick(e, 'boots', slotIdx)}
              onPointerOver={(e) => setHover(e, getSlotHoverText('boots', slotIdx, slotName))}
              onPointerOut={clearHover}
            >
              {equippedApdSlots.boots !== slotIdx ? (
                <group>
                  {isSelected && (
                    <mesh position={[0, 0.004, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
                      <ringGeometry args={[0.125, 0.155, 24]} />
                      <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} />
                    </mesh>
                  )}
                  {[-0.06, 0.06].map((bx, bi) => (
                    <group key={`boot-pair-${slotIdx}-${bi}`} position={[bx, 0, 0]}>
                      {/* Plain Black Slip-On Safety Boot Shaft */}
                      <mesh position={[0, 0.118, -0.015]}>
                        <cylinderGeometry args={[0.041, 0.036, 0.19, 14]} />
                        <meshStandardMaterial color={bootUpperColor} roughness={0.62} metalness={0.08} />
                      </mesh>
                      {/* Clean Black Collar Rim */}
                      <mesh position={[0, 0.212, -0.015]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.040, 0.0045, 8, 16]} />
                        <meshStandardMaterial color={bootSoleColor} roughness={0.75} />
                      </mesh>
                      {/* Plain Black Instep & Rounded Steel-Toe Vamp */}
                      <mesh position={[0, 0.038, 0.028]} rotation={[Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.034, 0.038, 0.125, 12]} />
                        <meshStandardMaterial color={bootUpperColor} roughness={0.62} metalness={0.08} />
                      </mesh>
                      <mesh position={[0, 0.036, 0.086]}>
                        <sphereGeometry args={[0.035, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
                        <meshStandardMaterial color={bootUpperColor} roughness={0.58} metalness={0.1} />
                      </mesh>
                      {/* Heavy Black Anti-Slip Nitrile Outsole */}
                      <mesh position={[0, 0.012, 0.022]}>
                        <boxGeometry args={[0.080, 0.024, 0.185]} />
                        <meshStandardMaterial color={bootSoleColor} roughness={0.88} />
                      </mesh>
                    </group>
                  ))}
                </group>
              ) : (
                <mesh position={[0, 0.005, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.20, 0.20]} />
                  <meshBasicMaterial color="#10b981" transparent opacity={0.65} side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          );
        })}

        {/* Floating 3D Feedback Toast Banner (Warning / Confirmation) */}
        {feedbackToast && (
          <group position={[0, 2.58, 0]}>
            <mesh>
              <planeGeometry args={[1.40, 0.18]} />
              <meshBasicMaterial color={feedbackToast.includes('sudah memakai') ? '#b91c1c' : '#059669'} />
            </mesh>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.032}
              color="#ffffff"
              fontWeight="bold"
              anchorX="center"
              anchorY="middle"
              maxWidth={1.35}
            >
              {feedbackToast}
            </Text>
          </group>
        )}

        {/* Floating 3D Tooltip Over Active Hovered Item */}
        {hoveredItem && !feedbackToast && (
          <group position={[0, 2.38, 0]}>
            <mesh>
              <planeGeometry args={[1.28, 0.16]} />
              <meshBasicMaterial color="#0284c7" />
            </mesh>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.031}
              color="#ffffff"
              fontWeight="bold"
              anchorX="center"
              anchorY="middle"
              maxWidth={1.22}
            >
              {hoveredItem}
            </Text>
          </group>
        )}
      </group>
    </group>
  );
};
