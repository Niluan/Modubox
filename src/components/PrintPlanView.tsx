import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  Eye,
  FileBox,
  Layers,
  Palette,
  Printer,
  Scale,
  ShieldCheck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { ROOF_META, getFootprintMeta, getPrinterProfiles } from '../data/specs';
import { useI18n } from '../i18n';
import {
  fitsOnPrinter,
  formatDurationDa,
  type BomSummary,
} from '../engine/bomEngine';
import type { VerifiedCadEntry } from '../engine/cadLibrary';
import { downloadCompleteZip, downloadSinglePartStl } from '../engine/stlExporter';
import {
  downloadBambu3mfProject,
  downloadToleranceTest3mf,
  planBuildPlates,
  type PlateSortMode,
} from '../engine/threemfExporter';
import { downloadFreeCadMacro } from '../engine/freecadExporter';
import { PartInspectorModal } from './PartInspectorModal';
import type { ModuBoxDesign, PartCategory, PrintPartItem } from '../types/modubox';

interface PrintPlanViewProps {
  design: ModuBoxDesign;
  bom: BomSummary;
  checkedKeys: Record<string, boolean>;
  verifiedCadKeys: Record<string, boolean>;
  cadLibrary: Record<string, VerifiedCadEntry>;
  onUploadCadFiles: (files: FileList, targetFilename?: string) => Promise<void>;
  onRemoveCadEntry: (filename: string) => void;
  onToggleChecked: (key: string) => void;
  onToggleVerifiedCad: (key: string) => void;
  onResetChecklist: () => void;
}

type CategoryFilter = 'all' | 'bodies' | 'hardware' | 'gridfinity';

export const PrintPlanView: React.FC<PrintPlanViewProps> = ({
  design,
  bom,
  checkedKeys,
  verifiedCadKeys,
  cadLibrary,
  onUploadCadFiles,
  onRemoveCadEntry,
  onToggleChecked,
  onToggleVerifiedCad,
  onResetChecklist,
}) => {
  const { lang, tr } = useI18n();
  const [printerId, setPrinterId] = useState<string>('bambu-p2s');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [uploadTargetFilename, setUploadTargetFilename] = useState<string | undefined>(
    undefined,
  );
  const [isDragOver, setIsDragOver] = useState(false);
  const [inspectorIndex, setInspectorIndex] = useState<number | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement>(null);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);
  const [plateSortMode, setPlateSortMode] = useState<PlateSortMode>('color');
  const [combineSmallParts, setCombineSmallParts] = useState(true);
  const [customPlateTitlesByMode, setCustomPlateTitlesByMode] = useState<
    Record<PlateSortMode, Record<number, string>>
  >({ color: {}, type: {} });
  const [threeMfProgress, setThreeMfProgress] = useState<{
    active: boolean;
    mode?: PlateSortMode;
    current: number;
    total: number;
    file: string;
  }>({ active: false, current: 0, total: 0, file: '' });
  const [zipProgress, setZipProgress] = useState<{
    active: boolean;
    current: number;
    total: number;
    file: string;
  }>({ active: false, current: 0, total: 0, file: '' });

  const categoryLabels: Record<PartCategory, string> = useMemo(
    () => ({
      body: tr('Body', 'Body'),
      drawer: tr('Skuffe', 'Drawer'),
      roof: tr('Top-låg', 'Top Lid'),
      base: tr('Bund', 'Base'),
      hardware: tr('Lås / Hardware', 'Lock / Hardware'),
      gridfinity: 'Gridfinity',
    }),
    [tr],
  );

  const printerProfiles = useMemo(() => getPrinterProfiles(lang), [lang]);
  const printer =
    printerProfiles.find((p) => p.id === printerId) || printerProfiles[2];
  const fp = getFootprintMeta(design.footprint, lang);

  const standaloneBaseplatePart: PrintPartItem = useMemo(
    () => ({
      key: `standalone-baseplate-${fp.gridCols}x${fp.gridRows}`,
      filename: `Gridfinity_Bundplade_${fp.gridCols}x${fp.gridRows}.stl`,
      folder: '03_Gridfinity_Indmad',
      title: tr(
        `Løs Gridfinity-bundplade (${fp.gridCols}×${fp.gridRows})`,
        `Standalone Gridfinity Baseplate (${fp.gridCols}×${fp.gridRows})`,
      ),
      subtitle: tr(
        `${fp.gridCols * 42}×${fp.gridRows * 42} mm til skrivebord eller værkstedsskuffe`,
        `${fp.gridCols * 42}×${fp.gridRows * 42} mm for desk or workshop drawer`,
      ),
      category: 'gridfinity',
      quantity: 1,
      colorHex: design.bodyColor,
      colorName: tr('Valgfri', 'Any'),
      dimensionsMm: [fp.gridCols * 42, fp.gridRows * 42, 5],
      weightGramsPerUnit: Math.round(fp.gridCols * fp.gridRows * 4.8),
      printMinutesPerUnit: Math.round(fp.gridCols * fp.gridRows * 9),
      usedIn: [tr('Ekstra skrivebordsplade', 'Extra desktop baseplate')],
      noSupports: true,
      recommendedSettings: tr(
        '0.20 mm lag · 3 vægge · Ingen supports',
        '0.20 mm layer · 3 walls · No supports',
      ),
      geometrySpec: {
        kind: 'gridfinity-baseplate',
        cols: fp.gridCols,
        rows: fp.gridRows,
      },
    }),
    [fp.gridCols, fp.gridRows, design.bodyColor, tr],
  );

  const toleranceTestParts: [PrintPartItem, PrintPartItem] = useMemo(
    () => [
      {
        key: 'tolerance-test-plate',
        filename: 'ModuBox_ToleranceTestPlade.stl',
        folder: '02_Top_og_Hardware',
        title: tr(
          'Tolerance-testplade (Del 1 · 84×56 mm)',
          'Tolerance Test Plate (Part 1 · 84×56 mm)',
        ),
        subtitle: tr(
          'Tester 45° stabel-svalehale, facade T-svalehale, navneskilt-sliske, 608ZZ-leje, Ø16 alurør, PC4-M10 (Ø9,3), PTFE (Ø4,2) & M3 (Ø2,84/Ø3,4)',
          'Tests 45° stack dovetail, front T-dovetail, label slot, 608ZZ bearing, Ø16 alu tube, PC4-M10 (Ø9.3), PTFE (Ø4.2) & M3 (Ø2.84/Ø3.4)',
        ),
        category: 'hardware',
        quantity: 1,
        colorHex: design.accentColor,
        colorName: tr('Valgfri', 'Any'),
        dimensionsMm: [84, 56, 14],
        weightGramsPerUnit: 11,
        printMinutesPerUnit: 16,
        usedIn: [
          tr(
            '15-min printerkalibrering før stort print',
            '15-min printer calibration before full print',
          ),
        ],
        noSupports: true,
        recommendedSettings: tr(
          'Print FLADT · 0.20 mm lag · 3 vægge · 0 supports',
          'Print FLAT · 0.20 mm layer · 3 walls · 0 supports',
        ),
        geometrySpec: { kind: 'tolerance-test-plate' },
      },
      {
        key: 'tolerance-test-plug',
        filename: 'ModuBox_ToleranceTestStik.stl',
        folder: '02_Top_og_Hardware',
        title: tr(
          'Tolerance-teststik (Del 2 · Modpart)',
          'Tolerance Test Plug (Part 2 · Mating Piece)',
        ),
        subtitle: tr(
          'Han-stik til 45° svalehale, T-svalehale, 12 mm navneskilt, Ø7,8 mm 608ZZ-tap & Ø13,7 mm jem & fix Ø16 alurør-prop',
          'Male plug for 45° dovetail, T-dovetail, 12 mm label plate, Ø7.8 mm 608ZZ pin & Ø13.7 mm Ø16 alu tube plug',
        ),
        category: 'hardware',
        quantity: 1,
        colorHex: design.bodyColor,
        colorName: tr('Valgfri', 'Any'),
        dimensionsMm: [46, 30, 14],
        weightGramsPerUnit: 5,
        printMinutesPerUnit: 9,
        usedIn: [
          tr('Modpart til Tolerance-testpladen', 'Mating piece for Tolerance Test Plate'),
        ],
        noSupports: true,
        recommendedSettings: tr(
          'Print FLADT · 0.20 mm lag · 3 vægge · 0 supports',
          'Print FLAT · 0.20 mm layer · 3 walls · 0 supports',
        ),
        geometrySpec: { kind: 'tolerance-test-plug' },
      },
    ],
    [design.accentColor, design.bodyColor, tr],
  );

  // Combined inspectable list: all BOM parts + standalone Gridfinity baseplate + 2-part Tolerance Calibration Kit
  const inspectableParts = useMemo(
    () => [...bom.parts, standaloneBaseplatePart, ...toleranceTestParts],
    [bom.parts, standaloneBaseplatePart, toleranceTestParts],
  );

  const openInspectorForPart = (partToOpen: PrintPartItem) => {
    const idx = inspectableParts.findIndex((p) => p.key === partToOpen.key);
    if (idx >= 0) setInspectorIndex(idx);
  };

  const filteredParts = useMemo(() => {
    return bom.parts.filter((part) => {
      if (filter === 'all') return true;
      if (filter === 'bodies') {
        return part.category === 'body' || part.category === 'drawer';
      }
      if (filter === 'hardware') {
        return (
          part.category === 'roof' ||
          part.category === 'base' ||
          part.category === 'hardware'
        );
      }
      return part.category === 'gridfinity';
    });
  }, [bom.parts, filter]);

  const oversizedCount = useMemo(
    () => bom.parts.filter((p) => !fitsOnPrinter(p, printer)).length,
    [bom.parts, printer],
  );

  const hardwareSummary = useMemo(() => {
    const m3x8Count = bom.parts
      .filter((p) => p.geometrySpec.kind === 'drawer-lock')
      .reduce((acc, p) => acc + p.quantity, 0);
    const m3x16Count = ROOF_META[design.roof].hasHandle ? 2 : 0;
    const totalScrews = m3x8Count + m3x16Count;
    const dryboxMods = design.modules.filter((m) => m.type === 'filament-drybox');
    const maxDrySpools = design.footprint === 'L' ? 2 : 3;
    const alu16PipesCount = dryboxMods
      .filter((m) => (m.filamentRoller || '608zz-rollers') === 'alu-16mm')
      .reduce((acc, m) => acc + Math.max(1, Math.min(maxDrySpools, m.subCount || maxDrySpools)), 0);
    const bearings608Count = dryboxMods
      .filter((m) => (m.filamentRoller || '608zz-rollers') === '608zz-rollers')
      .reduce((acc, m) => acc + Math.max(1, Math.min(maxDrySpools, m.subCount || maxDrySpools)) * 4, 0);
    const pc4M10Count = dryboxMods
      .filter((m) => (m.filamentFitting || 'pc4-m10') === 'pc4-m10')
      .reduce((acc, m) => acc + Math.max(1, Math.min(maxDrySpools, m.subCount || maxDrySpools)), 0);
    const hygroCount = dryboxMods.filter((m) => m.filamentHygrometer !== false).length;
    return {
      m3x8Count,
      m3x16Count,
      totalScrews,
      alu16PipesCount,
      bearings608Count,
      pc4M10Count,
      hygroCount,
    };
  }, [bom.parts, design.roof, design.modules]);

  const plannedPlatesByColor = useMemo(
    () =>
      planBuildPlates(
        bom.parts,
        printer,
        customPlateTitlesByMode.color,
        false,
        undefined,
        'color',
        lang,
      ),
    [bom.parts, printer, customPlateTitlesByMode.color, lang],
  );

  const plannedPlatesByType = useMemo(
    () =>
      planBuildPlates(
        bom.parts,
        printer,
        customPlateTitlesByMode.type,
        combineSmallParts,
        undefined,
        'type',
        lang,
      ),
    [bom.parts, printer, customPlateTitlesByMode.type, combineSmallParts, lang],
  );

  const plannedPlates =
    plateSortMode === 'color' ? plannedPlatesByColor : plannedPlatesByType;
  const activeCustomPlateTitles = customPlateTitlesByMode[plateSortMode];

  const plateSummaryByGroup = useMemo(() => {
    const map = new Map<string, { label: string; colorHex: string; plates: number; count: number }>();
    for (const pl of plannedPlates) {
      const label = `${pl.colorName} (${pl.material})`;
      const existing = map.get(label);
      if (existing) {
        existing.plates += 1;
        existing.count += pl.items.length;
      } else {
        map.set(label, {
          label,
          colorHex: pl.colorHex,
          plates: 1,
          count: pl.items.length,
        });
      }
    }
    return [...map.values()];
  }, [plannedPlates]);

  const completedUnits = useMemo(() => {
    let done = 0;
    for (const part of bom.parts) {
      if (checkedKeys[part.key]) done += part.quantity;
    }
    return done;
  }, [bom.parts, checkedKeys]);

  const verifiedBodiesCount = useMemo(() => {
    return bom.parts.filter(
      (p) => verifiedCadKeys[p.key] || Boolean(cadLibrary[p.filename]),
    ).length;
  }, [bom.parts, verifiedCadKeys, cadLibrary]);

  const activeFreeCadStlCount = useMemo(() => {
    return bom.parts.filter((p) => Boolean(cadLibrary[p.filename])).length;
  }, [bom.parts, cadLibrary]);

  const progressPct =
    bom.totalParts > 0 ? Math.round((completedUnits / bom.totalParts) * 100) : 0;

  const handleDownload3mf = async (mode: PlateSortMode) => {
    if (threeMfProgress.active) return;
    setThreeMfProgress({ active: true, mode, current: 0, total: bom.parts.length, file: '' });
    try {
      await downloadBambu3mfProject(
        design,
        printer,
        customPlateTitlesByMode[mode],
        (current, total, file) => {
          setThreeMfProgress({ active: true, mode, current, total, file });
        },
        cadLibrary,
        mode === 'type' ? combineSmallParts : false,
        mode,
        lang,
      );
    } finally {
      setThreeMfProgress({ active: false, current: 0, total: 0, file: '' });
    }
  };

  const handleDownloadZip = async () => {
    if (zipProgress.active) return;
    setZipProgress({ active: true, current: 0, total: bom.parts.length, file: '' });
    try {
      await downloadCompleteZip(
        design,
        (current, total, file) => {
          setZipProgress({ active: true, current, total, file });
        },
        cadLibrary,
      );
    } finally {
      setZipProgress({ active: false, current: 0, total: 0, file: '' });
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-stone-100">
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        {/* Header + Primary ZIP Download CTA */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs lg:flex-row lg:items-center">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                {tr('100% Gratis · Ingen betaling', '100% Free · No paywalls')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-200">
                <Code2 className="h-3.5 w-3.5" />
                {tr(
                  'Inkl. FreeCAD (.FCMacro) + Printklare .STL',
                  'Incl. FreeCAD (.FCMacro) + Print-ready .STL',
                )}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900">
              {tr('Printplan & Stykliste', 'Print Plan & BOM')} — {design.name}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              {lang === 'en' ? (
                <>
                  Automatically generated file overview from your 3D configuration. Identical parts are grouped automatically, and every part can be downloaded both as print-ready{' '}
                  <code className="font-mono text-xs text-stone-700">.STL</code> and parametric{' '}
                  <code className="font-mono text-xs text-stone-700">FreeCAD .FCMacro</code> for CAD verification and test printing.
                </>
              ) : (
                <>
                  Automatisk genereret filoversigt ud fra din 3D-konfiguration. Identiske dele samles automatisk, og hver del kan hentes både som printklar{' '}
                  <code className="font-mono text-xs text-stone-700">.STL</code> og som parametrisk{' '}
                  <code className="font-mono text-xs text-stone-700">FreeCAD .FCMacro</code> til CAD-verifikation og testprint.
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => handleDownload3mf('color')}
                disabled={threeMfProgress.active || zipProgress.active}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-60"
                title={tr(
                  'Sorterer alle dele efter farve & materiale — 1 farve pr. plade og færrest filamentskift',
                  'Sorts all parts by color & material — 1 color per plate and fewest filament changes',
                )}
              >
                <Palette className="h-4 w-4" />
                <span>
                  {threeMfProgress.active && threeMfProgress.mode === 'color'
                    ? tr(
                        `Bygger .3MF ${threeMfProgress.current}/${threeMfProgress.total}...`,
                        `Building .3MF ${threeMfProgress.current}/${threeMfProgress.total}...`,
                      )
                    : tr(
                        `.3MF · Efter farve (${plannedPlatesByColor.length} ${plannedPlatesByColor.length === 1 ? 'plade' : 'plader'})`,
                        `.3MF · By Color (${plannedPlatesByColor.length} ${plannedPlatesByColor.length === 1 ? 'plate' : 'plates'})`,
                      )}
                </span>
              </button>
              <button
                onClick={() => handleDownload3mf('type')}
                disabled={threeMfProgress.active || zipProgress.active}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-60"
                title={tr(
                  'Sorterer logisk efter deltype: Kasser & top -> Skuffer -> Gridfinity -> Smådele',
                  'Sorts logically by part type: Cases & top -> Drawers -> Gridfinity -> Small parts',
                )}
              >
                <Layers className="h-4 w-4" />
                <span>
                  {threeMfProgress.active && threeMfProgress.mode === 'type'
                    ? tr(
                        `Bygger .3MF ${threeMfProgress.current}/${threeMfProgress.total}...`,
                        `Building .3MF ${threeMfProgress.current}/${threeMfProgress.total}...`,
                      )
                    : tr(
                        `.3MF · Efter type (${plannedPlatesByType.length} ${plannedPlatesByType.length === 1 ? 'plade' : 'plader'})`,
                        `.3MF · By Type (${plannedPlatesByType.length} ${plannedPlatesByType.length === 1 ? 'plate' : 'plates'})`,
                      )}
                </span>
              </button>
              <button
                onClick={handleDownloadZip}
                disabled={zipProgress.active || threeMfProgress.active}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-800 shadow-xs transition hover:border-stone-400 hover:bg-stone-50 disabled:opacity-60"
              >
                <Archive className="h-4 w-4 text-stone-600" />
                <span>
                  {zipProgress.active
                    ? tr(
                        `Pakker ${zipProgress.current}/${zipProgress.total}...`,
                        `Packing ${zipProgress.current}/${zipProgress.total}...`,
                      )
                    : `.ZIP (${bom.uniqueFiles} STL)`}
                </span>
              </button>
            </div>
            {(threeMfProgress.active || zipProgress.active) && (
              <span className="max-w-xs truncate font-mono text-[11px] text-stone-500">
                {tr('Genererer', 'Generating')} {threeMfProgress.active ? threeMfProgress.file : zipProgress.file}
              </span>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
              <FileBox className="h-4 w-4 text-orange-600" />
              <span>{tr('Filer & Dele', 'Files & Parts')}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-stone-900">
              {bom.uniqueFiles} <span className="text-sm font-medium text-stone-400">STL</span>
            </div>
            <div className="mt-0.5 text-xs text-stone-500">
              {tr(
                `${bom.totalParts} dele i alt at printe`,
                `${bom.totalParts} total parts to print`,
              )}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
              <Scale className="h-4 w-4 text-orange-600" />
              <span>{tr('Est. Filament', 'Est. Filament')}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-stone-900">
              {bom.totalGrams >= 1000
                ? `${(bom.totalGrams / 1000).toFixed(2)} kg`
                : `${bom.totalGrams} g`}
            </div>
            <div className="mt-0.5 text-xs text-stone-500">
              {tr(
                `${bom.filamentByColor.length} farver · PLA/PETG (15% infill)`,
                `${bom.filamentByColor.length} ${bom.filamentByColor.length === 1 ? 'color' : 'colors'} · PLA/PETG (15% infill)`,
              )}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
              <Clock className="h-4 w-4 text-orange-600" />
              <span>{tr('Est. Printtid', 'Est. Print Time')}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-stone-900">
              {formatDurationDa(bom.totalMinutes, lang)}
            </div>
            <div className="mt-0.5 text-xs text-stone-500">
              {tr('0.20 mm lag · Ingen supports', '0.20 mm layer · No supports')}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {tr('Print-status', 'Print Status')}
              </span>
              <span className="font-mono font-semibold text-stone-800">{progressPct}%</span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
              <span>
                {tr(
                  `${completedUnits}/${bom.totalParts} printet · ${verifiedBodiesCount}/${bom.uniqueFiles} CAD-testet`,
                  `${completedUnits}/${bom.totalParts} printed · ${verifiedBodiesCount}/${bom.uniqueFiles} CAD-verified`,
                )}
              </span>
              {completedUnits > 0 && (
                <button
                  onClick={onResetChecklist}
                  className="text-[11px] font-medium text-stone-400 hover:text-stone-700"
                >
                  {tr('Nulstil', 'Reset')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Printer Bed Fit + Filament Breakdown Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Printer Profile Check */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-stone-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  {tr('Printplade-tjek', 'Build Plate Check')}
                </h2>
              </div>
              <select
                value={printerId}
                onChange={(e) => setPrinterId(e.target.value)}
                aria-label={tr('Vælg printerprofil', 'Select printer profile')}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-800 focus:border-orange-500 focus:outline-none"
              >
                {printerProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {oversizedCount === 0 ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  {lang === 'en' ? (
                    <>
                      All <strong>{bom.uniqueFiles} unique parts</strong> fit on{' '}
                      <strong>{printer.name}</strong> ({printer.bedX}×{printer.bedY}×
                      {printer.bedZ} mm).
                    </>
                  ) : (
                    <>
                      Alle <strong>{bom.uniqueFiles} unikke dele</strong> passer på{' '}
                      <strong>{printer.name}</strong> ({printer.bedX}×{printer.bedY}×
                      {printer.bedZ} mm).
                    </>
                  )}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {lang === 'en' ? (
                    <>
                      <strong>
                        {oversizedCount} {oversizedCount === 1 ? 'file' : 'files'}
                      </strong>{' '}
                      {oversizedCount === 1 ? 'exceeds' : 'exceed'} {printer.bedX}×
                      {printer.bedY} mm. Switch to a smaller case size (e.g.{' '}
                      <strong>S</strong> for A1 Mini) or choose a larger printer.
                    </>
                  ) : (
                    <>
                      <strong>{oversizedCount} filer</strong> er større end{' '}
                      {printer.bedX}×{printer.bedY} mm. Skift til en mindre kasse-størrelse (f.eks.{' '}
                      <strong>S</strong> til A1 Mini) eller vælg en større printer.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Standalone Gridfinity Baseplate Quick Export */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
              <div className="text-xs text-stone-600">
                <span className="font-semibold text-stone-800">
                  {tr(
                    `Ekstra Gridfinity-bundplade (${fp.gridCols}×${fp.gridRows}):`,
                    `Extra Gridfinity Baseplate (${fp.gridCols}×${fp.gridRows}):`,
                  )}
                </span>{' '}
                <span className="font-mono text-[11px] text-stone-500">
                  {fp.gridCols * 42}×{fp.gridRows * 42} mm
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openInspectorForPart(standaloneBaseplatePart)}
                  className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-semibold text-orange-800 hover:border-orange-400 hover:bg-orange-100"
                >
                  <Eye className="h-3 w-3" />
                  <span>{tr('Åbn 3D', 'View 3D')}</span>
                </button>
                <button
                  onClick={() => downloadFreeCadMacro(standaloneBaseplatePart)}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-blue-400 hover:text-blue-700"
                >
                  <Code2 className="h-3 w-3" />
                  <span>.FCMacro</span>
                </button>
                <button
                  onClick={() => downloadSinglePartStl(standaloneBaseplatePart, cadLibrary)}
                  className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-orange-600"
                >
                  <Download className="h-3 w-3" />
                  <span>{tr('Bundplade .STL', 'Baseplate .STL')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filament by Color */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-stone-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  {tr('Filament pr. farve', 'Filament by Color')}
                </h2>
              </div>
              <span className="font-mono text-xs text-stone-400">
                Total {bom.totalGrams} g
              </span>
            </div>

            {/* Stacked color bar */}
            <div className="mb-3 flex h-3 w-full overflow-hidden rounded-full bg-stone-100">
              {bom.filamentByColor.map((item) => (
                <div
                  key={item.colorHex}
                  style={{
                    width: `${(item.totalGrams / Math.max(1, bom.totalGrams)) * 100}%`,
                    backgroundColor: item.colorHex,
                  }}
                  title={`${item.colorName}: ${item.totalGrams} g`}
                  className="h-full border-r border-white/40 last:border-r-0"
                />
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {bom.filamentByColor.map((item) => (
                <div
                  key={item.colorHex}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-stone-300"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <span className="font-medium text-stone-700">{item.colorName}</span>
                  <span className="font-mono font-semibold text-stone-900">
                    {item.totalGrams}g
                  </span>
                </div>
              ))}
            </div>

            {/* Automatic Build-Plate Estimator for selected printer (e.g., Bambu Lab P2S 256×256) */}
            <div className="mt-3 rounded-lg border border-stone-200 bg-stone-50/80 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-stone-700">
                  {tr('Printplader i .3MF', 'Build Plates in .3MF')} ({printer.name} · {printer.bedX}×{printer.bedY} mm):
                </span>
                <span className="rounded-full bg-stone-900 px-2 py-0.5 font-mono font-bold text-white">
                  {tr(
                    `${plannedPlates.length} ${plannedPlates.length === 1 ? 'plade' : 'plader'} i alt`,
                    `${plannedPlates.length} ${plannedPlates.length === 1 ? 'plate' : 'plates'} total`,
                  )}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {plateSummaryByGroup.map((grp) => (
                  <span
                    key={grp.label}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[10px] text-stone-700"
                  >
                    <span
                      className="h-2 w-2 rounded-full border border-stone-300"
                      style={{ backgroundColor: grp.colorHex }}
                    />
                    <span className="font-medium">{grp.label}:</span>
                    <span className="font-mono font-bold text-stone-900">
                      {tr(
                        `${grp.plates} ${grp.plates === 1 ? 'plade' : 'plader'}`,
                        `${grp.plates} ${grp.plates === 1 ? 'plate' : 'plates'}`,
                      )}
                    </span>
                    <span className="text-stone-400">
                      {tr(
                        `(${grp.count} ${grp.count === 1 ? 'del' : 'dele'})`,
                        `(${grp.count} ${grp.count === 1 ? 'part' : 'parts'})`,
                      )}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Named Build Plates Overview for Bambu Studio / OrcaSlicer .3MF Export */}
        <div className="rounded-xl border border-orange-200/80 bg-gradient-to-r from-orange-50/60 via-white to-stone-50 p-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                {tr(
                  'Printplader med titler til Bambu Studio / OrcaSlicer (.3MF)',
                  'Named Build Plates for Bambu Studio / OrcaSlicer (.3MF)',
                )}
              </h2>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {lang === 'en' ? (
                  <>
                    Choose between <strong>By Color</strong> (1 color per plate · minimal filament waste &amp; fewest spool swaps) or <strong>By Type</strong> (logical order: cases → drawers → Gridfinity → small parts). Every plate gets its own <code className="font-mono">plater_name</code> and 0 supports.
                  </>
                ) : (
                  <>
                    Vælg mellem <strong>Efter farve</strong> (1 farve pr. plade · mindst filament-spild &amp; færrest rulle-skift) eller <strong>Efter type</strong> (logisk rækkefølge: kasser → skuffer → Gridfinity → smådele). Alle plader får egen <code className="font-mono">plater_name</code> og 0 supports.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleDownload3mf('color')}
                disabled={threeMfProgress.active}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-60"
              >
                <Palette className="h-3.5 w-3.5" />
                <span>
                  {tr(
                    `Hent .3MF · Efter farve (${plannedPlatesByColor.length})`,
                    `Download .3MF · By Color (${plannedPlatesByColor.length})`,
                  )}
                </span>
              </button>
              <button
                onClick={() => handleDownload3mf('type')}
                disabled={threeMfProgress.active}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-stone-800 disabled:opacity-60"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>
                  {tr(
                    `Hent .3MF · Efter type (${plannedPlatesByType.length})`,
                    `Download .3MF · By Type (${plannedPlatesByType.length})`,
                  )}
                </span>
              </button>
            </div>
          </div>

          {/* Sort Mode Toggle & Sub-options */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-white/90 p-2">
            <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setPlateSortMode('color')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  plateSortMode === 'color'
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>{tr('Efter farve · Mindst spild', 'By Color · Least Waste')}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                    plateSortMode === 'color'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {plannedPlatesByColor.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPlateSortMode('type')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  plateSortMode === 'type'
                    ? 'bg-stone-900 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{tr('Efter type · Logisk', 'By Type · Logical')}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                    plateSortMode === 'type'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {plannedPlatesByType.length}
                </span>
              </button>
            </div>

            {plateSortMode === 'color' ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {tr(
                    '100 % ensfarvede plader — kasser, skuffer & smådele i samme farve pakkes tæt sammen (0 spildt purge).',
                    '100% monochrome plates — cases, drawers & small parts in the same color are packed tightly together (0 purge waste).',
                  )}
                </span>
              </span>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-orange-200 bg-orange-50/50 px-2.5 py-1 text-[11px] font-semibold text-stone-700">
                <input
                  type="checkbox"
                  checked={combineSmallParts}
                  onChange={(e) => setCombineSmallParts(e.target.checked)}
                />
                <span>
                  {tr(
                    'Saml smådele & Gridfinity på fælles plader',
                    'Combine small parts & Gridfinity onto shared plates',
                  )}
                </span>
              </label>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
            {plannedPlates.map((pl) => {
              const partCounts = new Map<string, number>();
              for (const it of pl.items) {
                partCounts.set(it.part.title, (partCounts.get(it.part.title) || 0) + 1);
              }
              const previewList = [...partCounts.entries()]
                .map(([name, qty]) => (qty > 1 ? `${qty}× ${name}` : name))
                .join(' · ');
              return (
                <div
                  key={`${plateSortMode}-${pl.plateIndex}`}
                  className="flex flex-col gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {tr(`Plade ${pl.plateIndex}`, `Plate ${pl.plateIndex}`)}
                      </span>
                      <span
                        className="h-3 w-3 rounded-full border border-stone-300"
                        style={{ backgroundColor: pl.colorHex }}
                      />
                      <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-800">
                        {pl.material}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-stone-500">
                      {tr(
                        `${pl.items.length} ${pl.items.length === 1 ? 'del' : 'dele'}`,
                        `${pl.items.length} ${pl.items.length === 1 ? 'part' : 'parts'}`,
                      )}{' '}
                      · {pl.totalGrams} g · {formatDurationDa(pl.totalMinutes, lang)}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={activeCustomPlateTitles[pl.plateIndex] ?? pl.title}
                    onChange={(e) =>
                      setCustomPlateTitlesByMode((prev) => ({
                        ...prev,
                        [plateSortMode]: {
                          ...prev[plateSortMode],
                          [pl.plateIndex]: e.target.value,
                        },
                      }))
                    }
                    aria-label={tr(
                      `Titel på Plade ${pl.plateIndex}`,
                      `Title for Plate ${pl.plateIndex}`,
                    )}
                    className="w-full rounded-md border border-stone-200 bg-stone-50/70 px-2.5 py-1 text-xs font-semibold text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                  <div className="truncate text-[10px] text-stone-500" title={previewList}>
                    {tr('Indhold:', 'Contents:')} {previewList}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expanded 15-Min Tolerance & Fit Calibration Kit (2-part: Plate + Mating Plug!) */}
        <div className="rounded-xl border border-blue-200/80 bg-gradient-to-r from-blue-50/60 via-white to-stone-50 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  15–20 MIN · ~16 G
                </span>
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  {tr(
                    'Udbygget Tolerance- & Pasforms-testbrik (Kalibreringssæt · 0 supports)',
                    'Expanded Tolerance & Fit Test Kit (Calibration Set · 0 supports)',
                  )}
                </h2>
              </div>
              <p className="mt-1 text-[11px] text-stone-600">
                {lang === 'en' ? (
                  <>
                    Print this small 2-part test kit using <strong>~16 g of filament</strong> before your first large case print to verify all critical clearances on your {printer.name}:
                  </>
                ) : (
                  <>
                    Print dette lille 2-delte testsæt på <strong>~16 g filament</strong> før dit første store kasseprint for at tjekke alle kritiske pasformer på din {printer.name}:
                  </>
                )}
              </p>
            </div>
            <button
              onClick={() => void downloadToleranceTest3mf(printer, toleranceTestParts)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {tr(
                  'Hent samlet Test-sæt (.3MF · 1 plade)',
                  'Download Combined Test Kit (.3MF · 1 plate)',
                )}
              </span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] text-stone-700 sm:grid-cols-3 lg:grid-cols-6">
            {[
              [
                tr('45° Stabel-svalehale', '45° Stack Dovetail'),
                tr('Han + Hun (0,40 mm)', 'Male + Female (0.40 mm)'),
              ],
              [
                tr('Facade T-svalehale', 'Front T-Dovetail'),
                tr('Han + Hun (0,20 mm)', 'Male + Female (0.20 mm)'),
              ],
              [
                tr('Navneskilt-sliske', 'Nameplate Slot'),
                tr('12,6 mm U-sliske + skilt', '12.6 mm U-slot + tag'),
              ],
              [
                tr('608ZZ Kugleleje', '608ZZ Ball Bearing'),
                tr('8,2 mm gab + Ø7,8 tap', '8.2 mm gap + Ø7.8 pin'),
              ],
              [
                tr('Ø16 mm Alurør', 'Ø16 mm Alu Tube'),
                tr('16,4 mm vugge + Ø13,7 prop', '16.4 mm cradle + Ø13.7 plug'),
              ],
              [
                'PC4-M10 / PTFE / M3',
                tr('Ø9,3 · Ø4,2 · Ø2,84 / Ø3,4', 'Ø9.3 · Ø4.2 · Ø2.84 / Ø3.4'),
              ],
            ].map(([title, sub]) => (
              <div
                key={title}
                className="rounded-lg border border-blue-100 bg-white px-2.5 py-1.5"
              >
                <div className="font-semibold text-stone-900">{title}</div>
                <div className="font-mono text-[10px] text-stone-500">{sub}</div>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {toleranceTestParts.map((tp) => (
              <div
                key={tp.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900">{tp.title}</div>
                  <div className="font-mono text-[10px] text-stone-500">
                    {tp.dimensionsMm.join('×')} mm · {tp.weightGramsPerUnit} g · ~{tp.printMinutesPerUnit} min
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openInspectorForPart(tp)}
                    className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-semibold text-orange-800 hover:border-orange-400 hover:bg-orange-100"
                  >
                    <Eye className="h-3 w-3" />
                    <span>{tr('Åbn 3D', 'View 3D')}</span>
                  </button>
                  <button
                    onClick={() => downloadFreeCadMacro(tp)}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-blue-400 hover:text-blue-700"
                  >
                    <Code2 className="h-3 w-3" />
                    <span>.FCMacro</span>
                  </button>
                  <button
                    onClick={() => downloadSinglePartStl(tp)}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-orange-600"
                  >
                    <Download className="h-3 w-3" />
                    <span>.STL</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Glue-Free Hardware & M3 Screw List */}
        <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/70 via-white to-stone-50 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Wrench className="h-3.5 w-3.5" />
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  {tr(
                    'Hardware & Skrueliste · 100 % limfri samling',
                    'Hardware & Screw List · 100% Glue-Free Assembly',
                  )}
                </h2>
                <p className="text-[11px] text-stone-500">
                  {tr(
                    'Intet skal limes — alle øvrige dele klikkes eller skydes sammen på T-svalehaler og klik-modhager.',
                    'No glue required — all other parts snap or slide together via T-dovetails and snap barbs.',
                  )}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/80 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800">
              {hardwareSummary.totalScrews === 0
                ? tr('0 skruer · 100 % klik-samling', '0 screws · 100% snap-fit assembly')
                : tr(
                    `${hardwareSummary.totalScrews} stk. M3-skruer i alt · 0 dråber lim`,
                    `${hardwareSummary.totalScrews} M3 screws total · 0 drops of glue`,
                  )}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800">
                  {tr('M3 × 8 mm skruer', 'M3 × 8 mm Screws')}
                </span>
                <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {tr(`${hardwareSummary.m3x8Count} stk.`, `${hardwareSummary.m3x8Count} pcs`)}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-stone-500">
                {lang === 'en' ? (
                  <>
                    1 pc per drawer lock — fastens the <strong>Lock Cam</strong> behind the{' '}
                    <strong>Rotary Knob</strong> (self-tapping into Ø2.84 mm hole).
                  </>
                ) : (
                  <>
                    1 stk. pr. skuffelås — skruer <strong>SkuffeLaasePal</strong> fast bag på{' '}
                    <strong>SkuffeDrejeLaas</strong> (selvskærende i Ø2,84 mm hul).
                  </>
                )}
              </p>
            </div>

            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800">
                  {tr('M3 × 16 mm skruer', 'M3 × 16 mm Screws')}
                </span>
                <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {tr(`${hardwareSummary.m3x16Count} stk.`, `${hardwareSummary.m3x16Count} pcs`)}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-stone-500">
                {hardwareSummary.m3x16Count > 0
                  ? tr(
                      'Skrues op nedefra gennem top-lågets Ø3,4 mm huller ind i bærehåndtagets 2 ben.',
                      'Screwed up from underneath through the top lid Ø3.4 mm holes into the 2 carry-handle legs.',
                    )
                  : tr(
                      'Valgte top-låg har intet bærehåndtag — 0 skruer påkrævet.',
                      'Selected top lid has no carry handle — 0 screws required.',
                    )}
              </p>
            </div>

            <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/40 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900">
                  {tr('Klik- & Svalehale-samling', 'Snap & Dovetail Assembly')}
                </span>
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {tr('0 lim', '0 glue')}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-emerald-800/90">
                {tr(
                  'Facade skydes på lodrette T-svalehaler og låses af drejeknappen · BundKlikLaas klikker ind med dobbelte modhager · 2-delte Guide rails klikkes i.',
                  'Front slides onto vertical T-dovetails and locks via the rotary knob · Bottom snap latches click in with dual barbs · 2-part guide rails snap right in.',
                )}
              </p>
            </div>
          </div>

          {(hardwareSummary.alu16PipesCount > 0 ||
            hardwareSummary.bearings608Count > 0 ||
            hardwareSummary.pc4M10Count > 0 ||
            hardwareSummary.hygroCount > 0) && (
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {hardwareSummary.alu16PipesCount > 0 && (
                <div className="rounded-lg border border-orange-200 bg-orange-50/50 px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-orange-950">
                      {tr('Jem & Fix Ø16 mm Alurør', 'Ø16 mm Aluminum Tube')}
                    </span>
                    <span className="rounded bg-orange-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {hardwareSummary.alu16PipesCount}× 72 mm
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-orange-900/80">
                    {lang === 'en' ? (
                      <>
                        Standard <strong>Ø16×1 mm</strong> tube (100 cm length) — 1 short 72 mm tube per spool bay. Buy{' '}
                        <strong>
                          {Math.ceil(hardwareSummary.alu16PipesCount / 13)}{' '}
                          {Math.ceil(hardwareSummary.alu16PipesCount / 13) === 1 ? 'tube' : 'tubes'}
                        </strong>{' '}
                        (1× 100 cm = 13 pcs of 72 mm)!
                      </>
                    ) : (
                      <>
                        Varenr. <strong>9032127</strong> (Ø16×1 mm, 100 cm) — 1 kort 72 mm rør pr. spole-rum. Køb{' '}
                        <strong>{Math.ceil(hardwareSummary.alu16PipesCount / 13)} rør</strong> (1 rør = 13 stk. á 72 mm)!
                      </>
                    )}
                  </p>
                </div>
              )}
              {hardwareSummary.bearings608Count > 0 && (
                <div className="rounded-lg border border-orange-200 bg-orange-50/50 px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-orange-950">
                      {tr('608ZZ Kuglelejer', '608ZZ Ball Bearings')}
                    </span>
                    <span className="rounded bg-orange-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {tr(
                        `${hardwareSummary.bearings608Count} stk.`,
                        `${hardwareSummary.bearings608Count} pcs`,
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-orange-900/80">
                    {lang === 'en' ? (
                      <>
                        Standard <strong>608ZZ / 608-2RS</strong> (Ø22×Ø8×7 mm) — 4 pcs per 1 kg spool. Snaps in with the printable axle pins!
                      </>
                    ) : (
                      <>
                        Standard <strong>608ZZ / 608-2RS</strong> (Ø22×Ø8×7 mm) — 4 stk. pr. 1 kg spole. Klikkes i med de printbare akselpinde!
                      </>
                    )}
                  </p>
                </div>
              )}
              {hardwareSummary.pc4M10Count > 0 && (
                <div className="rounded-lg border border-stone-200 bg-white px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">
                      {tr('PC4-M10 Koblinger', 'PC4-M10 Fittings')}
                    </span>
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {tr(
                        `${hardwareSummary.pc4M10Count} stk.`,
                        `${hardwareSummary.pc4M10Count} pcs`,
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-500">
                    {lang === 'en' ? (
                      <>
                        Standard PC4-M10 (e.g. Amazon <strong>B0CZLH5QZB</strong>) — threads directly into the reinforced Ø9.3 mm M10 ports.
                      </>
                    ) : (
                      <>
                        Amazon <strong>B0CZLH5QZB</strong> — skrues direkte i frontens forstærkede Ø9,3 mm M10-studse.
                      </>
                    )}
                  </p>
                </div>
              )}
              {hardwareSummary.hygroCount > 0 && (
                <div className="rounded-lg border border-stone-200 bg-white px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">
                      {tr('Mini Hygrometer', 'Mini Hygrometer')}
                    </span>
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                      {tr(
                        `${hardwareSummary.hygroCount} stk.`,
                        `${hardwareSummary.hygroCount} pcs`,
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-500">
                    {lang === 'en' ? (
                      <>
                        Standard round digital hygrometer (<strong>Ø41.5 mm</strong> cutout / Ø45 mm bezel) + silica-gel beads.
                      </>
                    ) : (
                      <>
                        Standard rundt digitalt hygrometer (<strong>Ø41,5 mm</strong> udskæring / Ø45 mm front) + silica-gel kugler.
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Verified FreeCAD STL Library Dropzone & Status */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files?.length) {
              void onUploadCadFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col justify-between gap-4 rounded-2xl border-2 border-dashed p-5 transition sm:flex-row sm:items-center ${
            isDragOver
              ? 'border-orange-500 bg-orange-50/70'
              : activeFreeCadStlCount > 0
                ? 'border-emerald-300 bg-emerald-50/50'
                : 'border-stone-300 bg-white'
          }`}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck
                className={`h-4 w-4 ${
                  activeFreeCadStlCount > 0 ? 'text-emerald-600' : 'text-stone-500'
                }`}
              />
              <h2 className="text-sm font-bold text-stone-900">
                {tr('Verificeret FreeCAD STL-bibliotek', 'Verified FreeCAD STL Library')}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  activeFreeCadStlCount > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {tr(
                  `${activeFreeCadStlCount} / ${bom.uniqueFiles} FreeCAD-STL aktive`,
                  `${activeFreeCadStlCount} / ${bom.uniqueFiles} FreeCAD STLs active`,
                )}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              {lang === 'en' ? (
                <>
                  Drag your verified <strong>FreeCAD .STL files</strong> here (or store them permanently in{' '}
                  <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] text-stone-800">
                    public/cad/manifest.json
                  </code>
                  ). Your real FreeCAD bodies will render directly in the 3D configurator and export <strong>100% untouched</strong> in downloads/ZIP.
                </>
              ) : (
                <>
                  Træk dine færdigtestede <strong>FreeCAD .STL-filer</strong> hertil (eller læg dem permanent i{' '}
                  <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] text-stone-800">
                    public/cad/manifest.json
                  </code>
                  ). Så vises dine rigtige FreeCAD-bodyer direkte i 3D-konfiguratoren og udleveres <strong>100 % uændret</strong> i download/ZIP.
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => bulkFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-orange-500 hover:text-orange-700"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{tr('Indlæs FreeCAD .STL-filer', 'Load FreeCAD .STL Files')}</span>
            </button>
            <input
              ref={bulkFileInputRef}
              type="file"
              accept=".stl"
              multiple
              onChange={(e) => {
                if (e.target.files?.length) {
                  void onUploadCadFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={singleFileInputRef}
              type="file"
              accept=".stl"
              onChange={(e) => {
                if (e.target.files?.length && uploadTargetFilename) {
                  void onUploadCadFiles(e.target.files, uploadTargetFilename);
                }
                setUploadTargetFilename(undefined);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>
        </div>

        {/* Filter Bar + File Table */}
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-3.5">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', tr(`Alle filer (${bom.parts.length})`, `All Files (${bom.parts.length})`)],
                  [
                    'bodies',
                    tr(
                      `Bodyer & Skuffer (${bom.parts.filter((p) => p.category === 'body' || p.category === 'drawer').length})`,
                      `Bodies & Drawers (${bom.parts.filter((p) => p.category === 'body' || p.category === 'drawer').length})`,
                    ),
                  ],
                  [
                    'hardware',
                    tr(
                      `Top, Bund & Låse (${bom.parts.filter((p) => p.category === 'roof' || p.category === 'base' || p.category === 'hardware').length})`,
                      `Top, Base & Locks (${bom.parts.filter((p) => p.category === 'roof' || p.category === 'base' || p.category === 'hardware').length})`,
                    ),
                  ],
                  [
                    'gridfinity',
                    tr(
                      `Gridfinity Indmad (${bom.parts.filter((p) => p.category === 'gridfinity').length})`,
                      `Gridfinity Interior (${bom.parts.filter((p) => p.category === 'gridfinity').length})`,
                    ),
                  ],
                ] as Array<[CategoryFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setFilter(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filter === id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="text-xs text-stone-400">
              {tr(
                'Klik på .STL for direkte print eller .FCMacro for at åbne & verificere i FreeCAD',
                'Click .STL for direct printing or .FCMacro to open & verify in FreeCAD',
              )}
            </span>
          </div>

          <div className="divide-y divide-stone-100">
            {filteredParts.map((part: PrintPartItem) => {
              const isChecked = Boolean(checkedKeys[part.key]);
              const cadEntry = cadLibrary[part.filename];
              const isCadVerified =
                Boolean(verifiedCadKeys[part.key]) || Boolean(cadEntry);
              const fits = fitsOnPrinter(part, printer);
              const totalPartGrams = part.weightGramsPerUnit * part.quantity;
              const totalPartMins = part.printMinutesPerUnit * part.quantity;

              return (
                <div
                  key={part.key}
                  className={`flex flex-col gap-3 px-5 py-4 transition sm:flex-row sm:items-center sm:justify-between ${
                    isChecked ? 'bg-emerald-50/35' : 'hover:bg-stone-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    {/* Print Checklist Checkbox */}
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleChecked(part.key)}
                      title={tr('Markér som printet', 'Mark as printed')}
                      aria-label={tr(`Markér ${part.title} som printet`, `Mark ${part.title} as printed`)}
                      className="mt-1 h-4 w-4 cursor-pointer rounded accent-emerald-600"
                    />

                    {/* Color Swatch + Quantity Badge */}
                    <div className="flex flex-col items-center gap-1">
                      <span className="flex h-8 w-10 items-center justify-center rounded-lg bg-stone-900 font-mono text-xs font-bold text-white">
                        {part.quantity}×
                      </span>
                      <span
                        className="h-2.5 w-10 rounded-full border border-stone-300"
                        style={{ backgroundColor: part.colorHex }}
                        title={part.colorName}
                      />
                    </div>

                    {/* Part Info */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-bold ${
                            isChecked
                              ? 'text-stone-500 line-through'
                              : 'text-stone-900'
                          }`}
                        >
                          {part.title}
                        </span>
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-600">
                          {categoryLabels[part.category]}
                        </span>
                        {cadEntry && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            <ShieldCheck className="h-3 w-3" />
                            {tr('FreeCAD STL Aktiv', 'FreeCAD STL Active')} ({Math.round(cadEntry.sizeBytes / 1024)} KB)
                            {cadEntry.source === 'user-upload' && (
                              <button
                                onClick={() => onRemoveCadEntry(part.filename)}
                                className="ml-0.5 rounded hover:bg-emerald-200"
                                title={tr(
                                  'Fjern lokal FreeCAD STL og brug parametrisk preview',
                                  'Remove local FreeCAD STL and use parametric preview',
                                )}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        )}
                        {!fits && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <AlertTriangle className="h-3 w-3" />
                            {tr('For stor til plade', 'Too large for bed')}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openInspectorForPart(part)}
                        className="mt-0.5 block text-left font-mono text-xs text-orange-700 hover:underline"
                        title={tr(
                          'Klik for at åbne og inspicere denne STL i 3D',
                          'Click to open and inspect this STL in 3D',
                        )}
                      >
                        {part.folder}/{part.filename}
                      </button>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                        <span>{part.subtitle}</span>
                        <span>·</span>
                        <span className="font-mono text-stone-600">
                          {part.dimensionsMm[0]}×{part.dimensionsMm[1]}×
                          {part.dimensionsMm[2]} mm
                        </span>
                        <span>·</span>
                        <span>{part.colorName}</span>
                        <span>·</span>
                        <span className="font-medium text-stone-700">
                          {totalPartGrams} g · {formatDurationDa(totalPartMins, lang)}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                        <span>
                          {tr('Bruges i:', 'Used in:')} {part.usedIn.join(', ')}
                        </span>
                        <span>·</span>
                        <span>{part.recommendedSettings}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Actions: Inspect 3D + Upload FreeCAD STL + FreeCAD Verified Toggle + .FCMacro + .STL */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 sm:pl-0">
                    <button
                      onClick={() => openInspectorForPart(part)}
                      className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 transition hover:border-orange-400 hover:bg-orange-100"
                      title={tr(
                        'Åbn og inspicér netop denne STL-fil i 3D (med printplade, snit, CAD-kanter og bund-visning)',
                        'Open and inspect this exact STL in 3D (with build plate, cutaway, CAD edges & bottom view)',
                      )}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{tr('Åbn 3D', 'View 3D')}</span>
                    </button>

                    <button
                      onClick={() => {
                        setUploadTargetFilename(part.filename);
                        singleFileInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
                      title={tr(
                        'Tilknyt din egen testede FreeCAD .STL-fil til netop denne del',
                        'Attach your own verified FreeCAD .STL file to this part',
                      )}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {cadEntry
                          ? tr('Udskift STL', 'Replace STL')
                          : tr('Tilknyt STL', 'Attach STL')}
                      </span>
                    </button>

                    {!cadEntry && (
                      <button
                        onClick={() => onToggleVerifiedCad(part.key)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                          isCadVerified
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-stone-200 bg-white text-stone-500 hover:border-stone-300 hover:text-stone-800'
                        }`}
                        title={tr(
                          'Markér om denne body er gennemtestet i FreeCAD og på printer',
                          'Mark whether this body has been verified in FreeCAD and test-printed',
                        )}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {isCadVerified
                            ? tr('CAD-testet', 'CAD-Verified')
                            : tr('Markér testet', 'Mark Verified')}
                        </span>
                      </button>
                    )}

                    <button
                      onClick={() => downloadFreeCadMacro(part)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                      title={tr(
                        'Download parametrisk FreeCAD Python-makro (.FCMacro)',
                        'Download parametric FreeCAD Python macro (.FCMacro)',
                      )}
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>.FCMacro</span>
                    </button>

                    <button
                      onClick={() => downloadSinglePartStl(part, cadLibrary)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${
                        cadEntry
                          ? 'bg-emerald-700 hover:bg-emerald-800'
                          : 'bg-stone-900 hover:bg-orange-600'
                      }`}
                      title={
                        cadEntry
                          ? tr(
                              'Download verificeret FreeCAD .STL (uændret)',
                              'Download verified FreeCAD .STL (untouched)',
                            )
                          : tr(
                              'Download printklar 3D-fil (.STL)',
                              'Download print-ready 3D file (.STL)',
                            )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>.STL</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Print-at-Your-Own-Risk Disclaimer */}
        <div className="rounded-xl border border-stone-200 bg-white/80 px-4 py-3 text-[11px] leading-relaxed text-stone-500">
          <strong className="text-stone-700">
            {tr('Ansvarsfraskrivelse (Print på eget ansvar):', 'Disclaimer (Print at Your Own Risk):')}
          </strong>{' '}
          {tr(
            'Alle .STL-, .3MF- og FreeCAD-filer genereres og udleveres "som de er" (MIT-licens) uden garanti. Kontrollér altid slicer-preview og lag før print, og brug gerne Tolerance-testbrikken. Al 3D-printning, montering og brug sker på eget ansvar — intet ansvar påtages for fejlprint, filamentforbrug, printerskader, bæreevne eller øvrige skader.',
            'All .STL, .3MF and FreeCAD files are provided "AS IS" (MIT License) without warranty. Always inspect your slicer preview before printing and test-print the Tolerance Kit first. All 3D printing, assembly and use are at your own risk — no liability is assumed for failed prints, wasted filament, printer damage, load capacity or any other damages.',
          )}
        </div>
      </div>

      {/* Individual 3D STL Part Inspector Modal */}
      <PartInspectorModal
        parts={inspectableParts}
        activeIndex={inspectorIndex}
        printer={printer}
        cadLibrary={cadLibrary}
        onClose={() => setInspectorIndex(null)}
        onChangeIndex={setInspectorIndex}
      />
    </div>
  );
};
