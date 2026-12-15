import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import JSZip from 'jszip';
import {
  Archive,
  Check,
  Download,
  Layers,
  Tag,
  Type,
  X,
} from 'lucide-react';
import type { ModuBoxDesign } from '../types/modubox';
import { getFilamentColors } from '../data/specs';
import { useI18n } from '../i18n';
import {
  buildCustomNameplateParts,
  buildCustomNameplateStlBuffer,
  sanitizeNameplateFilename,
} from '../engine/text3dBuilder';
import { triggerDownload } from '../engine/stlExporter';

interface NameplateStudioModalProps {
  open: boolean;
  design: ModuBoxDesign;
  onClose: () => void;
  embedded?: boolean;
}

interface DrawerLabelEntry {
  id: string;
  line1: string;
  line2?: string;
}

const QUICK_WORKSHOP_EXAMPLES_DA: Array<{ line1: string; line2?: string }> = [
  { line1: 'M6 BOLTE', line2: '20-50 MM' },
  { line1: 'TORX BITS', line2: 'T10-T40' },
  { line1: 'RAWLPLUGS', line2: '6 & 8 MM' },
  { line1: 'SKRUETRÆKKER' },
  { line1: 'AA & AAA', line2: 'BATTERIER' },
  { line1: 'KABELSKO' },
];

const QUICK_WORKSHOP_EXAMPLES_EN: Array<{ line1: string; line2?: string }> = [
  { line1: 'M6 BOLTS', line2: '20-50 MM' },
  { line1: 'TORX BITS', line2: 'T10-T40' },
  { line1: 'WALL PLUGS', line2: '6 & 8 MM' },
  { line1: 'SCREWDRIVERS' },
  { line1: 'AA & AAA', line2: 'BATTERIES' },
  { line1: 'CRIMP LUGS' },
];

export const NameplateStudioModal: React.FC<NameplateStudioModalProps> = ({
  open,
  design,
  onClose,
  embedded = false,
}) => {
  const { lang, tr } = useI18n();
  const filamentColors = useMemo(() => getFilamentColors(lang), [lang]);
  const quickExamples = lang === 'en' ? QUICK_WORKSHOP_EXAMPLES_EN : QUICK_WORKSHOP_EXAMPLES_DA;

  const [line1, setLine1] = useState(() => tr('M6 BOLTE', 'M6 BOLTS'));
  const [line2, setLine2] = useState('20-50 MM');
  const [textReliefMm, setTextReliefMm] = useState(0.64);
  const [boldness, setBoldness] = useState(1.0);
  const [withBorder, setWithBorder] = useState(false);
  const [plateColor, setPlateColor] = useState('#23262a');
  const [textColor, setTextColor] = useState('#f1f0ec');
  const [justDownloaded, setJustDownloaded] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    plateGroup: THREE.Group;
    disposables: Array<{ dispose: () => void }>;
  } | null>(null);

  // Extract all drawer/sustainer labels from the current stack design
  const stackLabels = useMemo<DrawerLabelEntry[]>(() => {
    const out: DrawerLabelEntry[] = [];
    design.modules.forEach((mod, idx) => {
      const base = (mod.label || tr(`SKUFFE ${idx + 1}`, `DRAWER ${idx + 1}`)).toUpperCase();
      if (mod.type === 'double-drawer') {
        out.push({ id: `${mod.id}-1`, line1: base, line2: tr('ØVRE', 'UPPER') });
        out.push({ id: `${mod.id}-2`, line1: base, line2: tr('NEDRE', 'LOWER') });
      } else if (mod.type === 'split-drawer') {
        out.push({ id: `${mod.id}-v`, line1: base, line2: tr('VENSTRE', 'LEFT') });
        out.push({ id: `${mod.id}-h`, line1: base, line2: tr('HØJRE', 'RIGHT') });
      } else if (mod.type === 'triple-drawer') {
        out.push({ id: `${mod.id}-1`, line1: base, line2: tr('SKUFFE 1', 'DRAWER 1') });
        out.push({ id: `${mod.id}-2`, line1: base, line2: tr('SKUFFE 2', 'DRAWER 2') });
        out.push({ id: `${mod.id}-3`, line1: base, line2: tr('SKUFFE 3', 'DRAWER 3') });
      } else if (mod.type === 'drawer' || mod.type === 'sustainer' || mod.type === 'tilt-bin') {
        out.push({ id: mod.id, line1: base });
      }
    });
    return out;
  }, [design.modules, tr]);

  // Pre-fill from first drawer when opening
  useEffect(() => {
    if (open && stackLabels.length > 0) {
      setLine1(stackLabels[0].line1);
      setLine2(stackLabels[0].line2 || '');
    }
  }, [open]);

  // 1. Initialize Three.js interactive preview scene when modal opens
  useEffect(() => {
    if (!open) return;
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#ecebe7');

    const w = host.clientWidth || 560;
    const h = host.clientHeight || 320;
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.5, 500);
    camera.position.set(14, -28, 42);
    camera.up.set(0, 0, 1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 1.2);
    controls.minDistance = 18;
    controls.maxDistance = 130;

    scene.add(new THREE.HemisphereLight('#ffffff', '#d6d3cd', 1.15));
    const dir = new THREE.DirectionalLight('#fffaf2', 1.4);
    dir.position.set(35, -45, 70);
    dir.castShadow = true;
    scene.add(dir);
    const fill = new THREE.DirectionalLight('#dbeafe', 0.5);
    fill.position.set(-40, 35, 30);
    scene.add(fill);

    // Subtle 10mm build plate grid under nameplate (Z = 0)
    const grid = new THREE.GridHelper(80, 16, '#c7c3ba', '#dedad2');
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -0.05;
    scene.add(grid);

    const plateGroup = new THREE.Group();
    scene.add(plateGroup);

    sceneRef.current = {
      scene,
      camera,
      controls,
      renderer,
      plateGroup,
      disposables: [],
    };

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const nw = host.clientWidth;
      const nh = host.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    ro.observe(host);

    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (sceneRef.current) {
        for (const d of sceneRef.current.disposables) d.dispose();
      }
      grid.geometry.dispose();
      controls.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [open]);

  // 2. Rebuild live 3D nameplate mesh whenever text/style changes
  useEffect(() => {
    const state = sceneRef.current;
    if (!open || !state) return;

    while (state.plateGroup.children.length > 0) {
      state.plateGroup.remove(state.plateGroup.children[0]);
    }
    for (const d of state.disposables) d.dispose();
    state.disposables = [];

    const { baseGeometry, textGeometry, mergedGeometry } = buildCustomNameplateParts({
      line1,
      line2,
      textReliefMm,
      boldness,
      withBorder,
    });
    mergedGeometry.dispose();

    const baseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(plateColor),
      roughness: 0.48,
      metalness: 0.05,
    });
    const baseMesh = new THREE.Mesh(baseGeometry, baseMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    state.plateGroup.add(baseMesh);
    state.disposables.push(baseGeometry, baseMat);

    if (textGeometry) {
      const txtMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(textColor),
        roughness: 0.36,
        metalness: 0.04,
      });
      const txtMesh = new THREE.Mesh(textGeometry, txtMat);
      txtMesh.castShadow = true;
      txtMesh.receiveShadow = true;
      state.plateGroup.add(txtMesh);
      state.disposables.push(textGeometry, txtMat);
    }
  }, [open, line1, line2, textReliefMm, boldness, withBorder, plateColor, textColor]);

  if (!open) return null;

  const handleDownloadSingleStl = () => {
    const buf = buildCustomNameplateStlBuffer({
      line1,
      line2,
      textReliefMm,
      boldness,
      withBorder,
    });
    const filename = sanitizeNameplateFilename(line1, line2);
    triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), filename);
    setJustDownloaded(true);
    setTimeout(() => setJustDownloaded(false), 1800);
  };

  const handleDownloadAllStackNameplatesZip = async () => {
    if (stackLabels.length === 0) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      const usedNames = new Map<string, number>();
      for (const item of stackLabels) {
        const buf = buildCustomNameplateStlBuffer({
          line1: item.line1,
          line2: item.line2,
          textReliefMm,
          boldness,
          withBorder,
        });
        let fname = sanitizeNameplateFilename(item.line1, item.line2);
        const count = (usedNames.get(fname) || 0) + 1;
        usedNames.set(fname, count);
        if (count > 1) {
          fname = fname.replace(/\.stl$/, `_${count}.stl`);
        }
        zip.file(fname, buf);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(
        blob,
        tr(
          `ModuBox_Alle_Navneskilte_${design.footprint}.zip`,
          `ModuBox_All_Nameplates_${design.footprint}.zip`,
        ),
      );
    } finally {
      setZipBusy(false);
    }
  };

  const totalZMm = (1.8 + textReliefMm).toFixed(2);
  const swapLayerAt016 = Math.round(1.8 / 0.16) + 1; // Layer 12 at 0.16mm

  const outerClass = embedded
    ? 'h-full w-full overflow-y-auto bg-stone-50 p-4 sm:p-6'
    : 'fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs';
  const cardClass = embedded
    ? 'mx-auto flex h-full min-h-[580px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs'
    : 'flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl';

  return (
    <div
      className={outerClass}
      onClick={embedded ? undefined : onClose}
    >
      <div
        className={cardClass}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-xs">
              <Tag className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                {tr(
                  '3D Navneskilt-værktøj · Udskiftelige skuffeskilte (42 × 12 mm)',
                  '3D Nameplate Studio · Swappable Drawer Labels (42 × 12 mm)',
                )}
              </h2>
              <p className="text-xs text-stone-500">
                {tr(
                  'Skriv valgfri tekst (inkl. Æ Ø Å) og hent klar 3D-printbar .STL der skydes direkte ind i skuffens sliske på ~4 min!',
                  'Enter any custom text (incl. Æ Ø Å) and download a ready-to-print .STL that slides straight into the drawer slot in ~4 min!',
                )}
              </p>
            </div>
          </div>
          {!embedded && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
              aria-label={tr('Luk navneskilt-værktøj', 'Close nameplate studio')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Main 2-column content */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1.2fr_1fr]">
          {/* Left: Interactive 3D Preview + Quick Pickers */}
          <div className="flex flex-col border-b border-stone-200 bg-stone-50 lg:border-r lg:border-b-0">
            <div className="relative h-72 w-full sm:h-80 lg:flex-1">
              <div ref={canvasHostRef} className="h-full w-full" />
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg border border-stone-200 bg-white/90 px-2.5 py-1 font-mono text-[11px] font-bold text-stone-800 shadow-xs backdrop-blur-xs">
                  {lang === 'en'
                    ? `42.0 × 12.0 × ${totalZMm} mm`
                    : `42,0 × 12,0 × ${totalZMm.replace('.', ',')} mm`}
                </span>
                <span className="rounded-lg border border-emerald-200 bg-emerald-50/95 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  ~2 g · ~4 min · 0 supports
                </span>
              </div>
              <div className="pointer-events-none absolute right-3 bottom-3 rounded-lg bg-white/85 px-2.5 py-1 text-[11px] font-medium text-stone-600 shadow-xs">
                {tr('Træk for at rotere 3D-skiltet', 'Drag to rotate 3D nameplate')}
              </div>
            </div>

            {/* 1-click populate from your stack's drawers */}
            <div className="border-t border-stone-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  {tr(
                    `Skuffer i dit nuværende design (${stackLabels.length})`,
                    `Drawers in your current design (${stackLabels.length})`,
                  )}
                </span>
                {stackLabels.length > 0 && (
                  <button
                    onClick={handleDownloadAllStackNameplatesZip}
                    disabled={zipBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800 transition hover:border-orange-400 hover:bg-orange-100 disabled:opacity-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>
                      {zipBusy
                        ? tr('Pakker ZIP…', 'Packing ZIP…')
                        : tr(
                            `Hent alle ${stackLabels.length} skilte (.ZIP)`,
                            `Download all ${stackLabels.length} labels (.ZIP)`,
                          )}
                    </span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stackLabels.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setLine1(item.line1);
                      setLine2(item.line2 || '');
                    }}
                    className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:border-orange-400 hover:bg-orange-50 hover:text-orange-900"
                  >
                    {item.line1}
                    {item.line2 ? ` · ${item.line2}` : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Text & Print Style Editor */}
          <div className="flex flex-col justify-between gap-4 p-5">
            <div className="space-y-4">
              {/* Line 1 & Line 2 Inputs */}
              <div className="space-y-2.5">
                <label className="block">
                  <span className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                    <Type className="h-3.5 w-3.5 text-orange-600" />
                    {tr('Tekst · Linje 1 (primær)', 'Text · Line 1 (primary)')}
                  </span>
                  <input
                    type="text"
                    value={line1}
                    maxLength={18}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder={tr('F.eks. M6 BOLTE eller TORX', 'e.g. M6 BOLTS or TORX')}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-900 uppercase outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-stone-600">
                    {tr(
                      'Linje 2 (valgfri — lad stå tom for ekstra stor 1-linjes tekst)',
                      'Line 2 (optional — leave blank for extra-large single-line text)',
                    )}
                  </span>
                  <input
                    type="text"
                    value={line2}
                    maxLength={18}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder={tr('F.eks. 20-50 MM eller T10-T40', 'e.g. 20-50 MM or T10-T40')}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm font-medium text-stone-800 uppercase outline-none transition focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20"
                  />
                </label>
              </div>

              {/* Quick workshop examples */}
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold text-stone-500">
                  {tr('Hurtige værkstedseksempler:', 'Quick workshop examples:')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickExamples.map((ex) => (
                    <button
                      key={ex.line1}
                      onClick={() => {
                        setLine1(ex.line1);
                        setLine2(ex.line2 || '');
                      }}
                      className="rounded-md bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-700 transition hover:bg-orange-100 hover:text-orange-900"
                    >
                      {ex.line1}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D Text Relief & Boldness */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
                <div>
                  <span className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-stone-700">
                    <Layers className="h-3 w-3 text-orange-600" />
                    {tr('Tekst-højde (relief)', 'Text height (relief)')}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { val: 0.48, lbl: lang === 'en' ? '0.48' : '0,48' },
                      { val: 0.64, lbl: lang === 'en' ? '0.64' : '0,64' },
                      { val: 0.96, lbl: lang === 'en' ? '0.96' : '0,96' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        onClick={() => setTextReliefMm(opt.val)}
                        className={`rounded-lg py-1 font-mono text-[11px] font-semibold transition ${
                          textReliefMm === opt.val
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {opt.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[11px] font-bold text-stone-700">
                    {tr('Stregtykkelse', 'Stroke weight')}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { val: 0.85, lbl: tr('Slank', 'Slim') },
                      { val: 1.0, lbl: tr('Std.', 'Std.') },
                      { val: 1.2, lbl: tr('Fed', 'Bold') },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        onClick={() => setBoldness(opt.val)}
                        className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                          boldness === opt.val
                            ? 'bg-stone-900 text-white shadow-xs'
                            : 'bg-white text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {opt.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="col-span-2 flex cursor-pointer items-center justify-between border-t border-stone-200 pt-2 text-xs font-medium text-stone-700">
                  <span>{tr('Tilføj ophøjet 3D-ramme langs kanten', 'Add raised 3D border around the edge')}</span>
                  <input
                    type="checkbox"
                    checked={withBorder}
                    onChange={(e) => setWithBorder(e.target.checked)}
                    className="h-4 w-4 accent-orange-600"
                  />
                </label>
              </div>

              {/* Preview color pickers (plate + text) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-[11px] font-semibold text-stone-500">
                    {tr('Skilt-farve (forhåndsvisning)', 'Plate color (preview)')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {filamentColors.slice(0, 6).map((c) => (
                      <button
                        key={`p-${c.id}`}
                        onClick={() => setPlateColor(c.hex)}
                        title={c.name}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          plateColor === c.hex ? 'scale-110 border-orange-600' : 'border-stone-300'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-[11px] font-semibold text-stone-500">
                    {tr('Tekst-farve (AMS / lagskift)', 'Text color (AMS / layer swap)')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {filamentColors.slice(0, 6).map((c) => (
                      <button
                        key={`t-${c.id}`}
                        onClick={() => setTextColor(c.hex)}
                        title={c.name}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          textColor === c.hex ? 'scale-110 border-orange-600' : 'border-stone-300'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Bambu P2S slicer color-swap tip */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                {lang === 'en' ? (
                  <>
                    <strong>P2S color-swap tip:</strong> Print flat at <strong>0.16 mm layer height</strong> (0 supports). Add a color swap / AMS change at <strong>layer #{swapLayerAt016} (Z = 1.80 mm)</strong> — for razor-sharp high-contrast text!
                  </>
                ) : (
                  <>
                    <strong>P2S farveskift-tip:</strong> Print fladt med <strong>0,16 mm lag</strong> (0 supports). Sæt et farveskift / AMS-lag ved <strong>lag #{swapLayerAt016} (Z = 1,80 mm)</strong> — så bliver selve teksten knivskarp i kontrastfarve!
                  </>
                )}
              </div>
            </div>

            {/* Download CTA */}
            <button
              onClick={handleDownloadSingleStl}
              disabled={!line1.trim() && !line2.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-50"
            >
              {justDownloaded ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>
                    {tr('Downloadet', 'Downloaded')}: {sanitizeNameplateFilename(line1, line2)}
                  </span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>{tr('Download 3D Navneskilt (.STL)', 'Download 3D Nameplate (.STL)')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
