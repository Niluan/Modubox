import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  Maximize2,
  Scissors,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { PrintPartItem, PrinterProfile } from '../types/modubox';
import type { VerifiedCadEntry } from '../engine/cadLibrary';
import { buildPartGeometry, orientForSlicerExport } from '../engine/geometryBuilder';
import { formatDurationDa } from '../engine/bomEngine';
import { downloadSinglePartStl } from '../engine/stlExporter';
import { downloadFreeCadMacro } from '../engine/freecadExporter';
import { getColorName } from '../data/specs';
import { useI18n } from '../i18n';

interface PartInspectorModalProps {
  parts: PrintPartItem[];
  activeIndex: number | null;
  printer: PrinterProfile;
  cadLibrary: Record<string, VerifiedCadEntry>;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

type RenderMode = 'solid-edges' | 'solid' | 'wireframe' | 'xray';
type ViewAngle = 'iso' | 'front' | 'side' | 'top' | 'bottom';
type SectionAxis = 'x' | 'z' | 'y';

export const PartInspectorModal: React.FC<PartInspectorModalProps> = ({
  parts,
  activeIndex,
  printer,
  cadLibrary,
  onClose,
  onChangeIndex,
}) => {
  const { lang, tr } = useI18n();
  const hostRef = useRef<HTMLDivElement>(null);
  const [renderMode, setRenderMode] = useState<RenderMode>('solid-edges');
  const [sectionEnabled, setSectionEnabled] = useState(false);
  const [sectionAxis, setSectionAxis] = useState<SectionAxis>('x');
  const [sectionRatio, setSectionRatio] = useState(0.5);
  const [sectionFlip, setSectionFlip] = useState(false);
  const [meshStats, setMeshStats] = useState<{
    sizeX: number;
    sizeY: number;
    sizeZ: number;
    triangles: number;
  } | null>(null);

  const part =
    activeIndex !== null && activeIndex >= 0 && activeIndex < parts.length
      ? parts[activeIndex]
      : null;

  const cadEntry = part ? cadLibrary[part.filename] : undefined;

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    partGroup: THREE.Group;
    bedGroup: THREE.Group;
    clipPlane: THREE.Plane;
    sectionGuide: THREE.Group;
    disposables: Array<{ dispose: () => void }>;
    bedDisposables: Array<{ dispose: () => void }>;
    size: THREE.Vector3;
  } | null>(null);

  const sectionBounds = useMemo(() => {
    const sx = meshStats?.sizeX || part?.dimensionsMm[0] || 100;
    const sy = meshStats?.sizeY || part?.dimensionsMm[1] || 100;
    const sz = meshStats?.sizeZ || part?.dimensionsMm[2] || 50;
    if (sectionAxis === 'x') {
      const h = Math.ceil(sx / 2 + 4);
      return { min: -h, max: h, label: tr('Venstre ↔ Højre (X)', 'Left ↔ Right (X)') };
    }
    if (sectionAxis === 'z') {
      const h = Math.ceil(sy / 2 + 4);
      return { min: -h, max: h, label: tr('Bag ↔ Front (Z)', 'Back ↔ Front (Z)') };
    }
    return { min: 0, max: Math.ceil(sz + 4), label: tr('Bund ↔ Top (Y)', 'Bottom ↔ Top (Y)') };
  }, [sectionAxis, meshStats, part, tr]);

  const sectionPosMm = Math.round(
    sectionBounds.min + sectionRatio * (sectionBounds.max - sectionBounds.min),
  );

  const animRef = useRef({
    sectionEnabled,
    sectionAxis,
    sectionPosMm,
    sectionFlip,
  });

  useEffect(() => {
    animRef.current = { sectionEnabled, sectionAxis, sectionPosMm, sectionFlip };
  }, [sectionEnabled, sectionAxis, sectionPosMm, sectionFlip]);

  // Keyboard Escape + Left/Right navigation
  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
      if (e.key === 'ArrowRight' && activeIndex < parts.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, parts.length, onClose, onChangeIndex]);

  // 1. Initialize WebGL canvas once while modal is open
  useEffect(() => {
    if (!part) return;
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#efeee9');

    const w = container.clientWidth || 760;
    const h = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.5, 4000);
    camera.position.set(220, 180, 240);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 20;
    controls.maxDistance = 1200;

    // Crisp CAD studio lighting (including underside fill light so Bottom view is bright!)
    scene.add(new THREE.HemisphereLight('#ffffff', '#d6d3cd', 1.25));
    const key = new THREE.DirectionalLight('#fffbf5', 1.5);
    key.position.set(200, 360, 260);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const fill = new THREE.DirectionalLight('#dbeafe', 0.7);
    fill.position.set(-220, 180, -180);
    scene.add(fill);

    const under = new THREE.DirectionalLight('#ffffff', 0.55);
    under.position.set(0, -250, 80);
    scene.add(under);

    const bedGroup = new THREE.Group();
    scene.add(bedGroup);

    const partGroup = new THREE.Group();
    scene.add(partGroup);

    const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10000);

    // Translucent orange section-plane visual guide
    const sectionGuide = new THREE.Group();
    const gpGeom = new THREE.PlaneGeometry(260, 260);
    const gpMat = new THREE.MeshBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const gbGeom = new THREE.EdgesGeometry(gpGeom);
    const gbMat = new THREE.LineBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.7,
    });
    sectionGuide.add(new THREE.Mesh(gpGeom, gpMat));
    sectionGuide.add(new THREE.LineSegments(gbGeom, gbMat));
    sectionGuide.visible = false;
    scene.add(sectionGuide);

    sceneRef.current = {
      scene,
      camera,
      controls,
      partGroup,
      bedGroup,
      clipPlane,
      sectionGuide,
      disposables: [],
      bedDisposables: [],
      size: new THREE.Vector3(100, 50, 100),
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw === 0 || ch === 0) return;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const st = sceneRef.current;
      if (st) {
        const a = animRef.current;
        if (a.sectionEnabled) {
          const sign = a.sectionFlip ? 1 : -1;
          const pos = a.sectionPosMm;
          const midY = st.size.y / 2;
          if (a.sectionAxis === 'x') {
            st.clipPlane.normal.set(sign, 0, 0);
            st.clipPlane.constant = -sign * pos;
            st.sectionGuide.rotation.set(0, Math.PI / 2, 0);
            st.sectionGuide.position.set(pos, midY, 0);
          } else if (a.sectionAxis === 'z') {
            st.clipPlane.normal.set(0, 0, sign);
            st.clipPlane.constant = -sign * pos;
            st.sectionGuide.rotation.set(0, 0, 0);
            st.sectionGuide.position.set(0, midY, pos);
          } else {
            st.clipPlane.normal.set(0, sign, 0);
            st.clipPlane.constant = -sign * pos;
            st.sectionGuide.rotation.set(Math.PI / 2, 0, 0);
            st.sectionGuide.position.set(0, pos, 0);
          }
          st.sectionGuide.visible = true;
        } else {
          st.clipPlane.normal.set(0, -1, 0);
          st.clipPlane.constant = 10000;
          st.sectionGuide.visible = false;
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (sceneRef.current) {
        for (const d of sceneRef.current.disposables) d.dispose();
        for (const d of sceneRef.current.bedDisposables) d.dispose();
      }
      gpGeom.dispose();
      gpMat.dispose();
      gbGeom.dispose();
      gbMat.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, [Boolean(part)]);

  // 2. Build scaled printer build plate matching selected printer profile
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    while (st.bedGroup.children.length > 0) {
      st.bedGroup.remove(st.bedGroup.children[0]);
    }
    for (const d of st.bedDisposables) d.dispose();
    st.bedDisposables = [];

    const track = <T extends { dispose: () => void }>(item: T): T => {
      st.bedDisposables.push(item);
      return item;
    };

    const bedSize = Math.max(printer.bedX, printer.bedY);
    const divisions = Math.max(10, Math.round(bedSize / 10));
    const grid = new THREE.GridHelper(bedSize, divisions, '#a8a29e', '#dcd9d2');
    grid.position.y = -0.05;
    st.bedGroup.add(grid);

    // Subtle build-plate perimeter outline (orange-tinted border showing exact bedX x bedY)
    const plateGeom = track(new THREE.PlaneGeometry(printer.bedX, printer.bedY));
    const plateMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const plate = new THREE.Mesh(plateGeom, plateMat);
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = -0.15;
    st.bedGroup.add(plate);

    const borderGeom = track(new THREE.EdgesGeometry(plateGeom));
    const borderMat = track(
      new THREE.LineBasicMaterial({ color: '#ea580c', transparent: true, opacity: 0.55 }),
    );
    const border = new THREE.LineSegments(borderGeom, borderMat);
    border.rotation.x = -Math.PI / 2;
    border.position.y = 0.02;
    st.bedGroup.add(border);
  }, [printer, Boolean(part)]);

  // 3. Build & frame the exact slicer-oriented STL geometry whenever part or renderMode changes
  useEffect(() => {
    const st = sceneRef.current;
    if (!st || !part) return;

    while (st.partGroup.children.length > 0) {
      st.partGroup.remove(st.partGroup.children[0]);
    }
    for (const d of st.disposables) d.dispose();
    st.disposables = [];

    const track = <T extends { dispose: () => void }>(item: T): T => {
      st.disposables.push(item);
      return item;
    };

    // Use verified FreeCAD STL if loaded; otherwise build the EXACT slicer-oriented STL geometry
    let geom: THREE.BufferGeometry;
    if (cadEntry) {
      geom = track(cadEntry.viewportGeometry.clone());
    } else {
      const raw = buildPartGeometry(part.geometrySpec);
      const slicerOriented = orientForSlicerExport(raw, part.geometrySpec);
      raw.dispose();
      // Convert Z-up slicer geometry back to Three.js Y-up so it sits flat on the build plate (Y=0)!
      slicerOriented.rotateX(-Math.PI / 2);
      slicerOriented.computeBoundingBox();
      const bb = slicerOriented.boundingBox!;
      slicerOriented.translate(
        -(bb.min.x + bb.max.x) / 2,
        -bb.min.y,
        -(bb.min.z + bb.max.z) / 2,
      );
      slicerOriented.computeBoundingBox();
      slicerOriented.computeVertexNormals();
      geom = track(slicerOriented);
    }

    const bb = geom.boundingBox!;
    const size = new THREE.Vector3();
    bb.getSize(size);
    st.size.copy(size);

    const triCount = geom.index
      ? Math.round(geom.index.count / 3)
      : Math.round(geom.attributes.position.count / 3);
    setMeshStats({
      sizeX: Math.round(size.x * 10) / 10,
      sizeY: Math.round(size.z * 10) / 10, // Slicer Y (depth on bed)
      sizeZ: Math.round(size.y * 10) / 10, // Slicer Z (print height)
      triangles: triCount,
    });

    const clipPlanes = [st.clipPlane];

    if (renderMode === 'wireframe') {
      const wireMat = track(
        new THREE.MeshBasicMaterial({
          color: '#1c1917',
          wireframe: true,
          clippingPlanes: clipPlanes,
        }),
      );
      st.partGroup.add(new THREE.Mesh(geom, wireMat));
    } else {
      const isXray = renderMode === 'xray';
      const mat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(part.colorHex),
          roughness: 0.46,
          metalness: 0.08,
          side: THREE.DoubleSide,
          transparent: isXray,
          opacity: isXray ? 0.38 : 1,
          depthWrite: !isXray,
          clippingPlanes: clipPlanes,
          clipShadows: true,
        }),
      );
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = !isXray;
      mesh.receiveShadow = true;
      st.partGroup.add(mesh);

      if (renderMode === 'solid-edges' || isXray) {
        const edgesGeom = track(new THREE.EdgesGeometry(geom, 24));
        const edgesMat = track(
          new THREE.LineBasicMaterial({
            color: '#1c1917',
            transparent: true,
            opacity: isXray ? 0.55 : 0.28,
            clippingPlanes: clipPlanes,
          }),
        );
        st.partGroup.add(new THREE.LineSegments(edgesGeom, edgesMat));
      }
    }

    // Auto-frame camera neatly to this part's exact size
    const maxDim = Math.max(size.x, size.y, size.z, 25);
    const dist = maxDim * 1.95 + 30;
    st.controls.target.set(0, size.y * 0.45, 0);
    st.camera.position.set(dist * 0.72, size.y * 0.5 + dist * 0.58, dist * 0.78);
    st.controls.update();
  }, [part, cadEntry, renderMode]);

  const setViewAngle = (angle: ViewAngle) => {
    const st = sceneRef.current;
    if (!st) return;
    const { x, y, z } = st.size;
    const dist = Math.max(x, y, z, 25) * 1.9 + 30;
    const midY = y * 0.45;
    st.controls.target.set(0, midY, 0);
    switch (angle) {
      case 'iso':
        st.camera.position.set(dist * 0.72, midY + dist * 0.55, dist * 0.78);
        break;
      case 'front':
        st.camera.position.set(0, midY + dist * 0.08, dist);
        break;
      case 'side':
        st.camera.position.set(dist, midY + dist * 0.08, 0);
        break;
      case 'top':
        st.camera.position.set(0, midY + dist * 1.15, 0.01);
        break;
      case 'bottom':
        st.camera.position.set(0, -dist * 1.05, dist * 0.15);
        break;
    }
    st.controls.update();
  };

  if (!part || activeIndex === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="h-8 w-8 shrink-0 rounded-lg border border-stone-300 shadow-2xs"
              style={{ backgroundColor: part.colorHex }}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-sm font-bold text-stone-900">
                  {part.title}
                </h2>
                <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {part.quantity}×
                </span>
                {cadEntry ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" />
                    {tr('Verificeret FreeCAD STL', 'Verified FreeCAD STL')}
                  </span>
                ) : (
                  <span className="rounded bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700 ring-1 ring-orange-200">
                    {tr('Printorienteret Z-op STL', 'Print-oriented Z-up STL')}
                  </span>
                )}
              </div>
              <div className="truncate font-mono text-xs text-orange-700">
                {part.folder}/{part.filename}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Prev / Next Part Stepper */}
            <div className="mr-1 flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-0.5">
              <button
                onClick={() => onChangeIndex(activeIndex - 1)}
                disabled={activeIndex <= 0}
                className="rounded-md p-1 text-stone-600 hover:bg-white hover:text-stone-900 disabled:opacity-30"
                title={tr('Forrige STL-fil (←)', 'Previous STL file (←)')}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1.5 font-mono text-[11px] font-semibold text-stone-600">
                {activeIndex + 1} / {parts.length}
              </span>
              <button
                onClick={() => onChangeIndex(activeIndex + 1)}
                disabled={activeIndex >= parts.length - 1}
                className="rounded-md p-1 text-stone-600 hover:bg-white hover:text-stone-900 disabled:opacity-30"
                title={tr('Næste STL-fil (→)', 'Next STL file (→)')}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={() => downloadFreeCadMacro(part)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>.FCMacro</span>
            </button>

            <button
              onClick={() => downloadSinglePartStl(part, cadLibrary)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .STL</span>
            </button>

            <button
              onClick={onClose}
              className="ml-1 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-800"
              title={tr('Luk (Esc)', 'Close (Esc)')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Body: 3D Single-Part Viewport + Technical Info Bar */}
        <div className="relative flex-1 overflow-hidden bg-[#efeee9]">
          <div
            ref={hostRef}
            className="h-full w-full cursor-grab active:cursor-grabbing"
          />

          {/* Top-Left Measured STL Specs */}
          <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap items-center gap-2">
            {meshStats && (
              <div className="flex items-center gap-2 rounded-lg border border-stone-300/80 bg-white/95 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur-md">
                <Maximize2 className="h-3.5 w-3.5 text-orange-600" />
                <span className="font-mono font-bold text-stone-900">
                  {meshStats.sizeX} × {meshStats.sizeY} × {meshStats.sizeZ} mm
                </span>
                <span className="text-stone-300">·</span>
                <span className="font-mono text-[11px] text-stone-500">
                  {meshStats.triangles.toLocaleString(lang === 'en' ? 'en-US' : 'da-DK')}{' '}
                  {tr('trekanter', 'triangles')}
                </span>
              </div>
            )}
            <div className="rounded-lg border border-stone-300/80 bg-white/90 px-2.5 py-1.5 font-mono text-[11px] text-stone-600 shadow-sm backdrop-blur-md">
              {tr('Printplade', 'Build plate')}: {printer.bedX}×{printer.bedY} mm ({tr('10 mm gitter', '10 mm grid')})
            </div>
          </div>

          {/* Top-Right Camera Angles & Section Toggle */}
          <div className="absolute right-4 top-4 flex items-center gap-1 rounded-lg border border-stone-300/80 bg-white/95 p-1 shadow-sm backdrop-blur-md">
            {(
              [
                ['iso', '3D'],
                ['front', tr('Front', 'Front')],
                ['side', tr('Side', 'Side')],
                ['top', tr('Top', 'Top')],
                ['bottom', tr('Bund', 'Bottom')],
              ] as Array<[ViewAngle, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setViewAngle(id)}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              >
                {label}
              </button>
            ))}
            <div className="mx-0.5 h-4 w-px bg-stone-200" />
            <button
              onClick={() => setSectionEnabled((v) => !v)}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                sectionEnabled
                  ? 'bg-orange-600 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>{tr('Snit', 'Section')}</span>
            </button>
          </div>

          {/* Single-Part Section Cut Controls */}
          {sectionEnabled && (
            <div className="absolute right-4 top-16 z-20 w-68 rounded-xl border border-orange-300 bg-white/95 p-3 shadow-lg backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900">
                  {tr('Tværsnit på denne STL', 'Cross-section of this STL')}
                </span>
                <button
                  onClick={() => setSectionFlip((f) => !f)}
                  className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:border-orange-400"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>{tr('Vend', 'Flip')}</span>
                </button>
              </div>
              <div className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1">
                {(
                  [
                    ['x', tr('X · Side', 'X · Side')],
                    ['z', tr('Z · Frem', 'Z · Front')],
                    ['y', tr('Y · Op', 'Y · Up')],
                  ] as Array<[SectionAxis, string]>
                ).map(([ax, lbl]) => (
                  <button
                    key={ax}
                    onClick={() => {
                      setSectionAxis(ax);
                      setSectionRatio(0.5);
                    }}
                    className={`rounded-md py-1 text-[11px] font-semibold ${
                      sectionAxis === ax
                        ? 'bg-orange-600 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-stone-500">{sectionBounds.label}</span>
                <span className="font-mono font-bold text-orange-700">
                  {sectionPosMm} mm
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={sectionRatio}
                onChange={(e) => setSectionRatio(parseFloat(e.target.value))}
                className="mt-1 h-2 w-full cursor-pointer accent-orange-600"
              />
            </div>
          )}

          {/* Bottom-Center CAD Render Mode Switcher */}
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-stone-300/90 bg-white/95 p-1 shadow-md backdrop-blur-md">
            {(
              [
                ['solid-edges', tr('CAD-kanter', 'CAD Edges')],
                ['solid', tr('Solid', 'Solid')],
                ['xray', tr('Røntgen', 'X-Ray')],
                ['wireframe', tr('Wireframe', 'Wireframe')],
              ] as Array<[RenderMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setRenderMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  renderMode === mode
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Technical Specs Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-5 py-3 text-xs text-stone-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              <strong>{tr('Beskrivelse:', 'Description:')}</strong> {part.subtitle}
            </span>
            <span>
              <strong>{tr('Farve:', 'Color:')}</strong> {getColorName(part.colorHex, lang)}
            </span>
            <span>
              <strong>{tr('Estimat:', 'Estimate:')}</strong> {part.weightGramsPerUnit}{' '}
              {tr('g/stk', 'g/ea')} · {formatDurationDa(part.printMinutesPerUnit, lang)}
            </span>
          </div>
          <div className="font-mono text-[11px] text-stone-500">
            {part.recommendedSettings}
          </div>
        </div>
      </div>
    </div>
  );
};
