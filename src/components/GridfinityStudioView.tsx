import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CheckCircle2,
  Copy,
  Download,
  Grid3X3,
  Layers,
  Plus,
  Tag,
  Trash2,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  BATTERY_SPECS,
  FOOTPRINT_LIST,
  FOOTPRINTS,
  GRIDFINITY_BIN_CLEARANCE,
  GRIDFINITY_PITCH,
  GRIDFINITY_UNIT_H,
  getBodyTypeMeta,
  getFilamentColors,
  getFootprintMeta,
  getGridfinityKindMeta,
  getModuleMaxBinU,
  getSplitDrawerCols,
  moduleSupportsGridfinity,
} from '../data/specs';
import { useI18n, type Lang } from '../i18n';
import { generateTemplateBins, makeId } from '../data/presets';
import { getCanonicalPartFilename } from '../engine/bomEngine';
import { buildPartGeometry, orientForSlicerExport } from '../engine/geometryBuilder';
import { exportGeometryToBinaryStl, triggerDownload } from '../engine/stlExporter';
import {
  buildGridfinityNameplateStlBuffer,
  getGridfinityNameplateSizeMm,
  sanitizeGridfinityLabelFilename,
} from '../engine/text3dBuilder';
import {
  GridfinityBoardPreview3D,
  GridfinityMiniPreview3D,
  GridfinityTileGraphic,
  GridfinityTypeIcon,
  getGridfinityCapacityLabel,
} from './GridfinityTypeVisuals';
import type {
  BatteryKind,
  BodyModule,
  FootprintId,
  GridfinityBin,
  GridfinityModuleKind,
  ModuBoxDesign,
  PartGeometrySpec,
} from '../types/modubox';

const GRIDFINITY_KIND_LIST: GridfinityModuleKind[] = [
  'bin',
  'bit-holder',
  'driver-rack',
  'battery-holder',
  'sd-usb-holder',
  'caliper-tray',
  'parts-cup',
];

interface StartPageSlot {
  key: string;
  moduleId: string;
  tray: 'primary' | 'secondary' | 'tertiary';
  label: string;
  cols: number;
  rows: number;
  maxBinU: number;
  footprint: FootprintId;
  bins: GridfinityBin[];
}

interface BinCompatibilityDetail {
  slot: StartPageSlot;
  fits: boolean;
  reasons: string[];
}

interface BinCompatibilitySummary {
  details: BinCompatibilityDetail[];
  compatibleCount: number;
  totalSlots: number;
  status: 'all' | 'some' | 'none' | 'no-slots';
  maxAllowedAcrossStack: number;
}

function rectsOverlap(
  a: { x: number; y: number; w: number; d: number },
  b: { x: number; y: number; w: number; d: number },
): boolean {
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.d <= b.y ||
    b.y + b.d <= a.y
  );
}

function findFirstEmptySlot(
  bins: GridfinityBin[],
  cols: number,
  rows: number,
  w: number,
  d: number,
): { x: number; y: number } | null {
  for (let y = 0; y <= rows - d; y++) {
    for (let x = 0; x <= cols - w; x++) {
      const candidate = { x, y, w, d };
      if (!bins.some((b) => rectsOverlap(candidate, b))) {
        return { x, y };
      }
    }
  }
  return null;
}

function evaluateBinCompatibility(
  bin: GridfinityBin,
  activeFootprint: FootprintId,
  startSlots: StartPageSlot[],
  lang: Lang,
): BinCompatibilitySummary {
  const isEn = lang === 'en';
  if (startSlots.length === 0) {
    return {
      details: [],
      compatibleCount: 0,
      totalSlots: 0,
      status: 'no-slots',
      maxAllowedAcrossStack: 0,
    };
  }

  const details: BinCompatibilityDetail[] = startSlots.map((slot) => {
    const reasons: string[] = [];
    if (bin.heightU > slot.maxBinU) {
      reasons.push(
        isEn
          ? `Too tall (${bin.heightU}u = ${bin.heightU * GRIDFINITY_UNIT_H} mm > max ${slot.maxBinU}u = ${slot.maxBinU * GRIDFINITY_UNIT_H} mm)`
          : `For høj (${bin.heightU}u = ${bin.heightU * GRIDFINITY_UNIT_H} mm > maks ${slot.maxBinU}u = ${slot.maxBinU * GRIDFINITY_UNIT_H} mm)`,
      );
    }
    const fitsNormal = bin.w <= slot.cols && bin.d <= slot.rows;
    const fitsRotated = bin.d <= slot.cols && bin.w <= slot.rows;
    if (!fitsNormal && !fitsRotated) {
      reasons.push(
        isEn
          ? `Too large for grid (${bin.w}×${bin.d} > ${slot.cols}×${slot.rows})`
          : `For stor til gitter (${bin.w}×${bin.d} > ${slot.cols}×${slot.rows})`,
      );
    }
    if (activeFootprint !== slot.footprint && !fitsNormal && !fitsRotated) {
      reasons.push(
        isEn
          ? `Start page uses size ${slot.footprint}`
          : `Startside bruger str. ${slot.footprint}`,
      );
    }
    return {
      slot,
      fits: reasons.length === 0,
      reasons,
    };
  });

  const compatibleCount = details.filter((d) => d.fits).length;
  const maxAllowedAcrossStack = Math.max(...startSlots.map((s) => s.maxBinU));
  const status: BinCompatibilitySummary['status'] =
    compatibleCount === startSlots.length
      ? 'all'
      : compatibleCount > 0
        ? 'some'
        : 'none';

  return {
    details,
    compatibleCount,
    totalSlots: startSlots.length,
    status,
    maxAllowedAcrossStack,
  };
}

interface GridfinityStudioViewProps {
  design: ModuBoxDesign;
  initialTargetKey?: string | null;
  onUpdateModule: (updated: BodyModule) => void;
  onChangeFootprint: (footprint: FootprintId) => void;
}

export const GridfinityStudioView: React.FC<GridfinityStudioViewProps> = ({
  design,
  initialTargetKey,
  onUpdateModule,
  onChangeFootprint,
}) => {
  const { lang, tr } = useI18n();
  const filamentColors = useMemo(() => getFilamentColors(lang), [lang]);

  // Build list of every Gridfinity-compatible drawer/box on the Start Page ("3D Designer")
  const startSlots: StartPageSlot[] = useMemo(() => {
    const fp = getFootprintMeta(design.footprint, lang);
    const [leftCols, rightCols] = getSplitDrawerCols(design.footprint);
    const list: StartPageSlot[] = [];

    design.modules.forEach((mod, idx) => {
      if (!moduleSupportsGridfinity(mod.type)) return;
      const maxBinU = getModuleMaxBinU(mod.type, mod.heightU);
      const baseTitle = `#${idx + 1} ${mod.label || getBodyTypeMeta(mod.type, lang).shortName}`;

      if (mod.type === 'double-drawer') {
        list.push({
          key: `${mod.id}:primary`,
          moduleId: mod.id,
          tray: 'primary',
          label: tr(`${baseTitle} (Øvre)`, `${baseTitle} (Upper)`),
          cols: fp.gridCols,
          rows: fp.gridRows,
          maxBinU,
          footprint: design.footprint,
          bins: mod.bins,
        });
        list.push({
          key: `${mod.id}:secondary`,
          moduleId: mod.id,
          tray: 'secondary',
          label: tr(`${baseTitle} (Nedre)`, `${baseTitle} (Lower)`),
          cols: fp.gridCols,
          rows: fp.gridRows,
          maxBinU,
          footprint: design.footprint,
          bins: mod.secondaryBins || [],
        });
      } else if (mod.type === 'split-drawer') {
        list.push({
          key: `${mod.id}:primary`,
          moduleId: mod.id,
          tray: 'primary',
          label: tr(
            `${baseTitle} (Venstre ${leftCols}×${fp.gridRows})`,
            `${baseTitle} (Left ${leftCols}×${fp.gridRows})`,
          ),
          cols: leftCols,
          rows: fp.gridRows,
          maxBinU,
          footprint: design.footprint,
          bins: mod.bins,
        });
        list.push({
          key: `${mod.id}:secondary`,
          moduleId: mod.id,
          tray: 'secondary',
          label: tr(
            `${baseTitle} (Højre ${rightCols}×${fp.gridRows})`,
            `${baseTitle} (Right ${rightCols}×${fp.gridRows})`,
          ),
          cols: rightCols,
          rows: fp.gridRows,
          maxBinU,
          footprint: design.footprint,
          bins: mod.secondaryBins || [],
        });
      } else if (mod.type === 'triple-drawer') {
        list.push(
          {
            key: `${mod.id}:primary`,
            moduleId: mod.id,
            tray: 'primary',
            label: tr(`${baseTitle} (Skuffe 1)`, `${baseTitle} (Drawer 1)`),
            cols: fp.gridCols,
            rows: fp.gridRows,
            maxBinU,
            footprint: design.footprint,
            bins: mod.bins,
          },
          {
            key: `${mod.id}:secondary`,
            moduleId: mod.id,
            tray: 'secondary',
            label: tr(`${baseTitle} (Skuffe 2)`, `${baseTitle} (Drawer 2)`),
            cols: fp.gridCols,
            rows: fp.gridRows,
            maxBinU,
            footprint: design.footprint,
            bins: mod.secondaryBins || [],
          },
          {
            key: `${mod.id}:tertiary`,
            moduleId: mod.id,
            tray: 'tertiary',
            label: tr(`${baseTitle} (Skuffe 3)`, `${baseTitle} (Drawer 3)`),
            cols: fp.gridCols,
            rows: fp.gridRows,
            maxBinU,
            footprint: design.footprint,
            bins: mod.tertiaryBins || [],
          },
        );
      } else {
        list.push({
          key: `${mod.id}:primary`,
          moduleId: mod.id,
          tray: 'primary',
          label: `${baseTitle} (${mod.heightU}U)`,
          cols: fp.gridCols,
          rows: fp.gridRows,
          maxBinU,
          footprint: design.footprint,
          bins: mod.bins,
        });
      }
    });

    return list;
  }, [design, lang, tr]);

  // Target mode: either live-editing a specific start-page slot OR free custom sandbox layout
  const [selectedTargetKey, setSelectedTargetKey] = useState<string>(
    () => initialTargetKey || startSlots[0]?.key || 'sandbox',
  );
  const [sandboxFootprint, setSandboxFootprint] = useState<FootprintId>(design.footprint);
  const [sandboxBins, setSandboxBins] = useState<GridfinityBin[]>(() =>
    generateTemplateBins('tools-and-screws', FOOTPRINTS[design.footprint].gridCols, FOOTPRINTS[design.footprint].gridRows, 6),
  );
  const [selectedBinId, setSelectedBinId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragEnd, setDragEnd] = useState<{ x: number; y: number } | null>(null);
  const [labelLine2ByBinId, setLabelLine2ByBinId] = useState<Record<string, string>>({});
  const [labelReliefMm, setLabelReliefMm] = useState<number>(0.64);
  const [zipLabelsBusy, setZipLabelsBusy] = useState(false);
  const [boardViewMode, setBoardViewMode] = useState<'2d' | '3d'>('2d');

  const activeSlot = useMemo(
    () => startSlots.find((s) => s.key === selectedTargetKey) || null,
    [startSlots, selectedTargetKey],
  );
  const isSandbox = !activeSlot;

  const activeFootprint: FootprintId = activeSlot ? activeSlot.footprint : sandboxFootprint;
  const cols = activeSlot ? activeSlot.cols : FOOTPRINTS[sandboxFootprint].gridCols;
  const rows = activeSlot ? activeSlot.rows : FOOTPRINTS[sandboxFootprint].gridRows;
  const bins = activeSlot ? activeSlot.bins : sandboxBins;

  const selectedBin = useMemo(
    () => bins.find((b) => b.id === selectedBinId) || bins[0] || null,
    [bins, selectedBinId],
  );

  // Commit updated bins either live to the start-page module OR to sandbox state
  const commitBins = (nextBins: GridfinityBin[]) => {
    if (!activeSlot) {
      setSandboxBins(nextBins);
      return;
    }
    const mod = design.modules.find((m) => m.id === activeSlot.moduleId);
    if (!mod) return;
    if (activeSlot.tray === 'tertiary') {
      onUpdateModule({ ...mod, tertiaryBins: nextBins });
    } else if (activeSlot.tray === 'secondary') {
      onUpdateModule({ ...mod, secondaryBins: nextBins });
    } else {
      onUpdateModule({ ...mod, bins: nextBins });
    }
  };

  const handleSelectFootprint = (fpId: FootprintId) => {
    if (!isSandbox) {
      onChangeFootprint(fpId);
    } else {
      setSandboxFootprint(fpId);
      const nextFp = FOOTPRINTS[fpId];
      // Clamp sandbox bins to fit inside newly selected footprint
      setSandboxBins((prev) =>
        prev
          .filter((b) => b.x < nextFp.gridCols && b.y < nextFp.gridRows)
          .map((b) => ({
            ...b,
            w: Math.min(b.w, nextFp.gridCols - b.x),
            d: Math.min(b.d, nextFp.gridRows - b.y),
          })),
      );
    }
  };

  const updateSelectedBin = (patch: Partial<GridfinityBin>) => {
    if (!selectedBin) return;
    const candidate = { ...selectedBin, ...patch };
    if (
      candidate.x < 0 ||
      candidate.y < 0 ||
      candidate.w < 1 ||
      candidate.d < 1 ||
      candidate.x + candidate.w > cols ||
      candidate.y + candidate.d > rows
    ) {
      return;
    }
    const others = bins.filter((b) => b.id !== selectedBin.id);
    if (others.some((o) => rectsOverlap(candidate, o))) {
      return;
    }
    commitBins(bins.map((b) => (b.id === selectedBin.id ? candidate : b)));
  };

  const handleAddBin = (
    w = 1,
    d = 1,
    kind: GridfinityModuleKind = 'bin',
    pos?: { x: number; y: number },
  ) => {
    const slot = pos || findFirstEmptySlot(bins, cols, rows, w, d);
    if (!slot) return;
    const defaultH = activeSlot
      ? Math.min(6, activeSlot.maxBinU)
      : startSlots.length > 0
        ? Math.min(6, Math.max(...startSlots.map((s) => s.maxBinU)))
        : 6;
    const newBin: GridfinityBin = {
      id: makeId('gf'),
      x: slot.x,
      y: slot.y,
      w,
      d,
      heightU: Math.max(2, defaultH),
      kind,
      batteryType: kind === 'battery-holder' ? 'AA' : undefined,
      magnets: false,
      stackingLip: true,
      divX: 1,
      divY: 1,
      scoop: kind === 'bin',
      labelLip: kind === 'bin',
      color: '#475569',
      name:
        kind === 'bin'
          ? tr(`Boks ${w}×${d}`, `Bin ${w}×${d}`)
          : getGridfinityKindMeta(kind, lang).shortName,
    };
    commitBins([...bins, newBin]);
    setSelectedBinId(newBin.id);
  };

  const handleDuplicateBin = () => {
    if (!selectedBin) return;
    const slot = findFirstEmptySlot(bins, cols, rows, selectedBin.w, selectedBin.d);
    if (!slot) return;
    const copy: GridfinityBin = {
      ...selectedBin,
      id: makeId('gf'),
      x: slot.x,
      y: slot.y,
    };
    commitBins([...bins, copy]);
    setSelectedBinId(copy.id);
  };

  const handleDeleteBin = (id: string) => {
    const next = bins.filter((b) => b.id !== id);
    commitBins(next);
    if (selectedBinId === id) {
      setSelectedBinId(next[0]?.id || null);
    }
  };

  const handleDownloadBinStl = (bin: GridfinityBin) => {
    const spec: PartGeometrySpec = {
      kind: 'gridfinity-bin',
      moduleKind: bin.kind || 'bin',
      batteryType: bin.batteryType,
      magnets: bin.magnets,
      stackingLip: bin.stackingLip,
      w: bin.w,
      d: bin.d,
      heightU: bin.heightU,
      divX: bin.divX,
      divY: bin.divY,
      scoop: bin.scoop,
      labelLip: bin.labelLip,
    };
    const geom = orientForSlicerExport(buildPartGeometry(spec), spec);
    const stl = exportGeometryToBinaryStl(geom);
    geom.dispose();
    triggerDownload(
      new Blob([stl], { type: 'application/octet-stream' }),
      getCanonicalPartFilename(spec),
    );
  };

  const handleDownloadGridfinityLabelStl = (bin: GridfinityBin) => {
    const line1 = (bin.name || `${bin.w}x${bin.d}`).trim();
    const line2 = (labelLine2ByBinId[bin.id] || '').trim();
    const buf = buildGridfinityNameplateStlBuffer({
      binWidthUnits: bin.w,
      line1,
      line2,
      textReliefMm: labelReliefMm,
    });
    triggerDownload(
      new Blob([buf], { type: 'application/octet-stream' }),
      sanitizeGridfinityLabelFilename(bin.w, line1, line2),
    );
  };

  const handleDownloadAllGridfinityLabelsZip = async () => {
    const labeledBins = bins.filter((b) => b.labelLip || (b.kind || 'bin') === 'bin');
    if (labeledBins.length === 0) return;
    setZipLabelsBusy(true);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      labeledBins.forEach((bin, idx) => {
        const line1 = (bin.name || tr(`Boks ${idx + 1}`, `Bin ${idx + 1}`)).trim();
        const line2 = (labelLine2ByBinId[bin.id] || '').trim();
        let fname = sanitizeGridfinityLabelFilename(bin.w, line1, line2);
        if (usedNames.has(fname)) {
          fname = fname.replace(/\.stl$/i, `_${idx + 1}.stl`);
        }
        usedNames.add(fname);
        const buf = buildGridfinityNameplateStlBuffer({
          binWidthUnits: bin.w,
          line1,
          line2,
          textReliefMm: labelReliefMm,
        });
        zip.file(fname, buf);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(
        blob,
        tr(
          `ModuBox_Gridfinity_Navneskilte_${activeFootprint}.zip`,
          `ModuBox_Gridfinity_Labels_${activeFootprint}.zip`,
        ),
      );
    } finally {
      setZipLabelsBusy(false);
    }
  };

  const handleFinishDrag = () => {
    if (!dragStart || !dragEnd) {
      setDragStart(null);
      setDragEnd(null);
      return;
    }
    const x0 = Math.min(dragStart.x, dragEnd.x);
    const y0 = Math.min(dragStart.y, dragEnd.y);
    const w = Math.abs(dragEnd.x - dragStart.x) + 1;
    const d = Math.abs(dragEnd.y - dragStart.y) + 1;
    const rect = { x: x0, y: y0, w, d };
    if (!bins.some((b) => rectsOverlap(rect, b))) {
      handleAddBin(w, d, 'bin', { x: x0, y: y0 });
    }
    setDragStart(null);
    setDragEnd(null);
  };

  // Compatibility map for every bin in the current layout
  const compatByBinId = useMemo(() => {
    const map = new Map<string, BinCompatibilitySummary>();
    for (const bin of bins) {
      map.set(bin.id, evaluateBinCompatibility(bin, activeFootprint, startSlots, lang));
    }
    return map;
  }, [bins, activeFootprint, startSlots, lang]);

  const selectedCompat = selectedBin ? compatByBinId.get(selectedBin.id) || null : null;

  const occupiedCells = useMemo(
    () => bins.reduce((sum, b) => sum + b.w * b.d, 0),
    [bins],
  );
  const totalCells = cols * rows;
  const incompatibleBinsCount = useMemo(
    () =>
      bins.filter((b) => {
        const c = compatByBinId.get(b.id);
        return c && c.status === 'none';
      }).length,
    [bins, compatByBinId],
  );

  // Preview rectangle while dragging across empty cells
  const dragRect =
    dragStart && dragEnd
      ? {
          x: Math.min(dragStart.x, dragEnd.x),
          y: Math.min(dragStart.y, dragEnd.y),
          w: Math.abs(dragEnd.x - dragStart.x) + 1,
          d: Math.abs(dragEnd.y - dragStart.y) + 1,
        }
      : null;

  return (
    <div
      className="h-full overflow-y-auto bg-stone-50 p-4 sm:p-6"
      onMouseUp={handleFinishDrag}
    >
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Top Bar: Size selector + Start-Page Box Picker */}
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-xs">
                <Grid3X3 className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-stone-900">
                  {tr(
                    'Gridfinity Layout Studio · Fleksibel indmad & kompatibilitetstjek',
                    'Gridfinity Layout Studio · Flexible Interior & Compatibility Check',
                  )}
                </h1>
                <p className="text-xs text-stone-500">
                  {lang === 'en' ? (
                    <>
                      Choose a case size and drag on the grid to create bins of any size &amp; height — every bin is checked live against your cases on the <strong>3D Designer</strong> start page!
                    </>
                  ) : (
                    <>
                      Vælg kasse-størrelse, træk på gitteret for at oprette bokse i valgfri størrelse &amp; højde — hver boks tjekkes live mod dine kasser på <strong>3D Designer</strong>-startsiden!
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Footprint size selector */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                {tr('Print-størrelse:', 'Print Size:')}
              </span>
              <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
                {FOOTPRINT_LIST.map((fp) => {
                  const fpMeta = getFootprintMeta(fp.id, lang);
                  const active = activeFootprint === fp.id;
                  const isStartFp = design.footprint === fp.id;
                  return (
                    <button
                      key={fp.id}
                      onClick={() => handleSelectFootprint(fp.id)}
                      className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold transition ${
                        active
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'text-stone-600 hover:bg-white hover:text-stone-900'
                      }`}
                      title={`${fpMeta.label} (${fpMeta.gridCols}×${fpMeta.gridRows} Gridfinity · ${fpMeta.outerWidthMm}×${fpMeta.outerDepthMm} mm)`}
                    >
                      {fp.id} {fp.gridCols}×{fp.gridRows}
                      {isStartFp ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Start-Page Module / Drawer Selector Pills */}
          <div className="mt-3.5 border-t border-stone-100 pt-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                {tr(
                  'Redigér layout for en kasse fra startsiden (eller brug frit layout):',
                  'Edit layout for a start-page case (or use free layout):',
                )}
              </span>
              <span className="font-mono text-[11px] text-stone-500">
                {tr('Startside-størrelse:', 'Start page size:')} <strong>{design.footprint}</strong> ({FOOTPRINTS[design.footprint].gridCols}×{FOOTPRINTS[design.footprint].gridRows}) · {startSlots.length}{' '}
                {tr(
                  'Gridfinity-rum',
                  startSlots.length === 1 ? 'Gridfinity slot' : 'Gridfinity slots',
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {startSlots.map((slot) => {
                const active = selectedTargetKey === slot.key;
                return (
                  <button
                    key={slot.key}
                    onClick={() => {
                      setSelectedTargetKey(slot.key);
                      setSelectedBinId(slot.bins[0]?.id || null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-orange-500 bg-orange-50 text-orange-900 shadow-xs'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5 text-orange-600" />
                    <span>{slot.label}</span>
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-600">
                      {tr(
                        `maks ${slot.maxBinU}u (${slot.maxBinU * GRIDFINITY_UNIT_H} mm)`,
                        `max ${slot.maxBinU}u (${slot.maxBinU * GRIDFINITY_UNIT_H} mm)`,
                      )}
                    </span>
                  </button>
                );
              })}

              <button
                onClick={() => {
                  setSelectedTargetKey('sandbox');
                  setSelectedBinId(sandboxBins[0]?.id || null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  isSandbox
                    ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                    : 'border-dashed border-stone-300 bg-stone-50 text-stone-600 hover:border-stone-500 hover:text-stone-900'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tr('Frit layout (sandkasse)', 'Free Layout (Sandbox)')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main 2-Column Workspace: Interactive Grid Planner + Detailed Bin & Compatibility Inspector */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr]">
          {/* LEFT: Spacious Visual Gridfinity Layout Canvas */}
          <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  {activeSlot
                    ? tr(`Gitter: ${activeSlot.label}`, `Grid: ${activeSlot.label}`)
                    : tr(
                        `Frit Gridfinity-gitter (${activeFootprint})`,
                        `Free Gridfinity Grid (${activeFootprint})`,
                      )}
                </h2>
                <p className="text-xs text-stone-500">
                  {lang === 'en' ? (
                    <>
                      {cols}×{rows} cells ({cols * GRIDFINITY_PITCH}×{rows * GRIDFINITY_PITCH} mm) ·{' '}
                      <strong>
                        {occupiedCells}/{totalCells}
                      </strong>{' '}
                      cells used · Drag across empty cells to draw a new bin!
                    </>
                  ) : (
                    <>
                      {cols}×{rows} felter ({cols * GRIDFINITY_PITCH}×{rows * GRIDFINITY_PITCH} mm) ·{' '}
                      <strong>
                        {occupiedCells}/{totalCells}
                      </strong>{' '}
                      felter brugt · Træk hen over tomme felter for at tegne en ny boks!
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* 2D Grid vs Full 3D Layout Board Switcher */}
                <div className="flex items-center gap-0.5 rounded-lg bg-stone-100 p-0.5">
                  <button
                    onClick={() => setBoardViewMode('2d')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                      boardViewMode === '2d'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Grid3X3 className="h-3.5 w-3.5 text-orange-600" />
                    <span>{tr('2D Gitter', '2D Grid')}</span>
                  </button>
                  <button
                    onClick={() => setBoardViewMode('3d')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                      boardViewMode === '3d'
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5 text-orange-500" />
                    <span>3D Layout</span>
                  </button>
                </div>

                <button
                  onClick={() => handleAddBin(1, 1, 'bin')}
                  className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-orange-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{tr('+ 1×1 Boks', '+ 1×1 Bin')}</span>
                </button>
                <button
                  onClick={() =>
                    commitBins(
                      generateTemplateBins(
                        'tools-and-screws',
                        cols,
                        rows,
                        activeSlot ? activeSlot.maxBinU : 6,
                      ),
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-orange-400 hover:bg-orange-50"
                  title={tr(
                    'Auto-udfyld med skruer/bolte layout',
                    'Auto-fill with screws/bolts layout',
                  )}
                >
                  <Wand2 className="h-3.5 w-3.5 text-orange-600" />
                  <span>{tr('Auto-fyld', 'Auto-Fill')}</span>
                </button>
                {bins.length > 0 && (
                  <button
                    onClick={() => {
                      commitBins([]);
                      setSelectedBinId(null);
                    }}
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                  >
                    {tr('Ryd', 'Clear')}
                  </button>
                )}
              </div>
            </div>

            {/* Sandbox Apply-to-Start-Page Banner */}
            {isSandbox && startSlots.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                <span className="text-stone-600">
                  {lang === 'en' ? (
                    <>
                      You are in <strong>Free Layout</strong>. Click a start-page case above for live editing, or copy this layout into:
                    </>
                  ) : (
                    <>
                      Du er i <strong>Frit layout</strong>. Klik på en startside-kasse ovenfor for live-redigering, eller kopiér dette layout ind i:
                    </>
                  )}
                </span>
                <select
                  defaultValue=""
                  aria-label={tr('Anvend layout på startside-kasse', 'Apply layout to start-page case')}
                  onChange={(e) => {
                    const slot = startSlots.find((s) => s.key === e.target.value);
                    if (!slot) return;
                    const mod = design.modules.find((m) => m.id === slot.moduleId);
                    if (!mod) return;
                    const fitted = bins
                      .filter((b) => b.x < slot.cols && b.y < slot.rows)
                      .map((b) => ({
                        ...b,
                        id: makeId('gf'),
                        w: Math.min(b.w, slot.cols - b.x),
                        d: Math.min(b.d, slot.rows - b.y),
                        heightU: Math.min(b.heightU, slot.maxBinU),
                      }));
                    if (slot.tray === 'tertiary') {
                      onUpdateModule({ ...mod, tertiaryBins: fitted });
                    } else if (slot.tray === 'secondary') {
                      onUpdateModule({ ...mod, secondaryBins: fitted });
                    } else {
                      onUpdateModule({ ...mod, bins: fitted });
                    }
                    setSelectedTargetKey(slot.key);
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-800"
                >
                  <option value="" disabled>
                    {tr('Anvend på startside-kasse…', 'Apply to start-page case…')}
                  </option>
                  {startSlots.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label} ({s.cols}×{s.rows} · {tr('maks', 'max')} {s.maxBinU}u)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Visual Interactive Grid Board OR Full 3D Layout Preview */}
            {boardViewMode === '3d' ? (
              <div className="relative flex flex-1 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 min-h-[420px]">
                <GridfinityBoardPreview3D
                  cols={cols}
                  rows={rows}
                  bins={bins}
                  selectedBinId={selectedBin?.id || null}
                  maxBinU={activeSlot ? activeSlot.maxBinU : undefined}
                  onSelectBin={setSelectedBinId}
                />
                <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-stone-800 shadow-xs backdrop-blur-xs">
                    {tr(
                      `3D Layout · ${cols}×${rows} Gridfinity (${bins.length} bokse)`,
                      `3D Layout · ${cols}×${rows} Gridfinity (${bins.length} ${bins.length === 1 ? 'bin' : 'bins'})`,
                    )}
                  </span>
                  {activeSlot && (
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50/95 px-2 py-1 font-mono text-[10px] font-bold text-emerald-800">
                      {tr(
                        `Grøn ramme = maks højde (${activeSlot.maxBinU}u / ${activeSlot.maxBinU * GRIDFINITY_UNIT_H} mm)`,
                        `Green frame = max height (${activeSlot.maxBinU}u / ${activeSlot.maxBinU * GRIDFINITY_UNIT_H} mm)`,
                      )}
                    </span>
                  )}
                </div>
                <div className="pointer-events-none absolute right-3 bottom-3 rounded-lg bg-white/85 px-2.5 py-1 text-[11px] font-medium text-stone-600 shadow-xs">
                  {tr(
                    'Klik på en boks i 3D for at vælge · Træk for at rotere',
                    'Click a bin in 3D to select · Drag to orbit',
                  )}
                </div>
              </div>
            ) : (
            <div className="relative flex flex-1 items-center justify-center rounded-xl border border-stone-200 bg-stone-100/70 p-4 select-none">
              <div
                className="relative w-full max-w-[540px] rounded-xl border-2 border-stone-300 bg-stone-200/70 p-2 shadow-inner"
                style={{
                  aspectRatio: `${cols} / ${rows}`,
                }}
              >
                {/* Layer 1: Background empty clickable/draggable cells */}
                <div
                  className="grid h-full w-full gap-1.5"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: cols * rows }).map((_, i) => {
                    const gx = i % cols;
                    const gy = Math.floor(i / cols);
                    const inDrag =
                      dragRect &&
                      gx >= dragRect.x &&
                      gx < dragRect.x + dragRect.w &&
                      gy >= dragRect.y &&
                      gy < dragRect.y + dragRect.d;
                    return (
                      <div
                        key={`${gx}-${gy}`}
                        onMouseDown={() => {
                          setDragStart({ x: gx, y: gy });
                          setDragEnd({ x: gx, y: gy });
                        }}
                        onMouseEnter={() => {
                          if (dragStart) setDragEnd({ x: gx, y: gy });
                        }}
                        className={`flex cursor-crosshair items-center justify-center rounded-lg border border-dashed text-[10px] font-mono transition ${
                          inDrag
                            ? 'border-orange-500 bg-orange-200/70 text-orange-900'
                            : 'border-stone-300 bg-white/80 text-stone-400 hover:border-orange-400 hover:bg-orange-50/50'
                        }`}
                      >
                        {gx + 1},{gy + 1}
                      </div>
                    );
                  })}
                </div>

                {/* Layer 2: Pixel-perfect Grid Overlay for Placed Gridfinity Bins */}
                <div
                  className="pointer-events-none absolute inset-2 grid gap-1.5"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                  }}
                >
                  {bins.map((bin) => {
                    const active = selectedBin?.id === bin.id;
                    const compat = compatByBinId.get(bin.id);
                    const capLabel = getGridfinityCapacityLabel(bin, lang);
                    const statusColor =
                      !compat || compat.status === 'all'
                        ? 'bg-emerald-500 text-white'
                        : compat.status === 'some'
                          ? 'bg-amber-500 text-white'
                          : 'bg-red-600 text-white';

                    return (
                      <button
                        key={bin.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBinId(bin.id);
                        }}
                        style={{
                          gridColumn: `${bin.x + 1} / span ${bin.w}`,
                          gridRow: `${bin.y + 1} / span ${bin.d}`,
                          backgroundColor: bin.color,
                        }}
                        className={`pointer-events-auto relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl p-2 text-left text-white shadow-sm transition ${
                          active
                            ? 'ring-3 ring-orange-500 ring-offset-2'
                            : 'opacity-95 hover:opacity-100 hover:ring-2 hover:ring-white/80'
                        }`}
                      >
                        {/* Live Top-Down CAD Illustration of the Gridfinity Type! */}
                        <GridfinityTileGraphic bin={bin} />

                        <div className="relative z-10 flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold drop-shadow-xs">
                              {bin.name || `${bin.w}×${bin.d}`}
                            </div>
                            <div className="truncate text-[10px] font-semibold text-white/85 drop-shadow-xs">
                              {getGridfinityKindMeta(bin.kind || 'bin', lang).shortName}
                              {capLabel ? ` · ${capLabel}` : ''}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold shadow-xs ${statusColor}`}
                            title={
                              compat
                                ? tr(
                                    `Passer i ${compat.compatibleCount}/${compat.totalSlots} kasser på startsiden`,
                                    `Fits ${compat.compatibleCount}/${compat.totalSlots} start-page cases`,
                                  )
                                : ''
                            }
                          >
                            {compat?.status === 'all'
                              ? '✓ OK'
                              : compat?.status === 'some'
                                ? `${compat.compatibleCount}/${compat.totalSlots}`
                                : compat?.status === 'none'
                                  ? '✕'
                                  : '—'}
                          </span>
                        </div>

                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-white/95">
                          <span className="rounded bg-black/35 px-1.5 py-0.5 font-bold backdrop-blur-[1px]">
                            {bin.w}×{bin.d} · {bin.heightU}u ({bin.heightU * GRIDFINITY_UNIT_H}mm)
                          </span>
                          {bin.labelLip && (bin.kind || 'bin') === 'bin' && (
                            <span className="rounded bg-orange-600/85 px-1.5 py-0.5 font-sans text-[9px] font-bold">
                              {tr('Skilt', 'Label')}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            )}

            {/* Compatibility Summary Strip */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                {incompatibleBinsCount === 0 ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="font-semibold text-emerald-800">
                      {tr(
                        `Alle ${bins.length} Gridfinity-bokse passer i mindst én kasse fra din startside!`,
                        `All ${bins.length} Gridfinity ${bins.length === 1 ? 'bin fits' : 'bins fit'} at least one case on your start page!`,
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    <span className="font-semibold text-red-800">
                      {tr(
                        `${incompatibleBinsCount} boks(e) passer ikke i nogen af dine valgte kasser på startsiden — se detaljer til højre!`,
                        `${incompatibleBinsCount} ${incompatibleBinsCount === 1 ? 'bin does' : 'bins do'} not fit any of your start-page cases — see details on the right!`,
                      )}
                    </span>
                  </>
                )}
              </div>
              <span className="font-mono text-[11px] text-stone-500">
                {tr(
                  '42 mm standard Gridfinity-gitter · 7 mm pr. højde-enhed (u)',
                  '42 mm standard Gridfinity grid · 7 mm per height unit (u)',
                )}
              </span>
            </div>
          </div>

          {/* RIGHT: Selected Bin Editor + Live Per-Box Start-Page Compatibility Check */}
          <div className="flex flex-col gap-4">
            {selectedBin ? (
              <>
                {/* Bin Dimensions, Height & Type Controls */}
                <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={selectedBin.name}
                        onChange={(e) => updateSelectedBin({ name: e.target.value })}
                        className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-sm font-bold text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                        placeholder={tr('Navn på boks...', 'Bin name...')}
                        aria-label={tr('Navn på boks', 'Bin name')}
                      />
                      <div className="mt-1 font-mono text-[11px] text-stone-500">
                        {tr('Ydermål:', 'Outer dims:')}{' '}
                        <strong>
                          {(selectedBin.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE).toFixed(1)} ×{' '}
                          {(selectedBin.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE).toFixed(1)} ×{' '}
                          {selectedBin.heightU * GRIDFINITY_UNIT_H} mm
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={handleDuplicateBin}
                        className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                        title={tr('Duplikér boks', 'Duplicate bin')}
                        aria-label={tr('Duplikér boks', 'Duplicate bin')}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDownloadBinStl(selectedBin)}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
                        title={tr(
                          'Download denne boks direkte som .STL',
                          'Download this bin directly as .STL',
                        )}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.STL</span>
                      </button>
                      <button
                        onClick={() => handleDeleteBin(selectedBin.id)}
                        className="rounded-lg border border-stone-200 p-1.5 text-stone-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        title={tr('Slet boks', 'Delete bin')}
                        aria-label={tr('Slet boks', 'Delete bin')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live Interactive 3D Preview of Selected Gridfinity Bin! */}
                  <div className="relative mt-3 h-44 w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                    <GridfinityMiniPreview3D bin={selectedBin} />
                    <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1">
                      <span className="rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-bold text-stone-800 shadow-xs backdrop-blur-xs">
                        {getGridfinityKindMeta(selectedBin.kind || 'bin', lang).name}
                      </span>
                      {getGridfinityCapacityLabel(selectedBin, lang) && (
                        <span className="rounded-md bg-orange-600/90 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-xs">
                          {getGridfinityCapacityLabel(selectedBin, lang)}
                        </span>
                      )}
                    </div>
                    <div className="pointer-events-none absolute right-2 bottom-2 rounded bg-white/85 px-2 py-0.5 text-[10px] font-medium text-stone-500">
                      {tr('Træk for at rotere 3D', 'Drag to rotate 3D')}
                    </div>
                  </div>

                  {/* Width, Depth & Position */}
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-stone-200 bg-stone-50 p-2">
                      <div className="text-[10px] font-bold uppercase text-stone-400">
                        {tr('Bredde (X)', 'Width (X)')}
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <button
                          onClick={() => updateSelectedBin({ w: selectedBin.w - 1 })}
                          aria-label={tr('Mindsk bredde', 'Decrease width')}
                          className="h-6 w-6 rounded bg-white font-bold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          −
                        </button>
                        <span className="font-mono text-sm font-bold text-stone-900">
                          {selectedBin.w}
                        </span>
                        <button
                          onClick={() => updateSelectedBin({ w: selectedBin.w + 1 })}
                          aria-label={tr('Øg bredde', 'Increase width')}
                          className="h-6 w-6 rounded bg-white font-bold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-stone-50 p-2">
                      <div className="text-[10px] font-bold uppercase text-stone-400">
                        {tr('Dybde (Y)', 'Depth (Y)')}
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <button
                          onClick={() => updateSelectedBin({ d: selectedBin.d - 1 })}
                          aria-label={tr('Mindsk dybde', 'Decrease depth')}
                          className="h-6 w-6 rounded bg-white font-bold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          −
                        </button>
                        <span className="font-mono text-sm font-bold text-stone-900">
                          {selectedBin.d}
                        </span>
                        <button
                          onClick={() => updateSelectedBin({ d: selectedBin.d + 1 })}
                          aria-label={tr('Øg dybde', 'Increase depth')}
                          className="h-6 w-6 rounded bg-white font-bold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-stone-50 p-2">
                      <div className="text-[10px] font-bold uppercase text-stone-400">
                        {tr('Flyt boks', 'Move Bin')}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-0.5">
                        <button
                          onClick={() => updateSelectedBin({ x: selectedBin.x - 1 })}
                          aria-label={tr('Flyt til venstre', 'Move left')}
                          className="rounded bg-white p-1 text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedBin({ y: selectedBin.y - 1 })}
                          aria-label={tr('Flyt op', 'Move up')}
                          className="rounded bg-white p-1 text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedBin({ y: selectedBin.y + 1 })}
                          aria-label={tr('Flyt ned', 'Move down')}
                          className="rounded bg-white p-1 text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedBin({ x: selectedBin.x + 1 })}
                          aria-label={tr('Flyt til højre', 'Move right')}
                          className="rounded bg-white p-1 text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Height Selector (2u..16u with exact mm + quick presets) */}
                  <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-700">
                        {tr('Højde (frit valg 2u–16u):', 'Height (free range 2u–16u):')}
                      </span>
                      <span className="font-mono font-bold text-orange-700">
                        {selectedBin.heightU}u = {selectedBin.heightU * GRIDFINITY_UNIT_H} mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={16}
                      step={1}
                      value={selectedBin.heightU}
                      aria-label={tr('Bokshøjde i Gridfinity-enheder', 'Bin height in Gridfinity units')}
                      onChange={(e) =>
                        updateSelectedBin({ heightU: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-orange-600"
                    />
                    <div className="mt-2 flex flex-wrap gap-1">
                      {[
                        { u: 3, lbl: '3u (21mm)' },
                        { u: 4, lbl: '4u (28mm)' },
                        { u: 6, lbl: '6u (42mm)' },
                        { u: 8, lbl: '8u (56mm)' },
                        { u: 12, lbl: '12u (84mm)' },
                        { u: 16, lbl: '16u (112mm)' },
                      ].map((p) => (
                        <button
                          key={p.u}
                          onClick={() => updateSelectedBin({ heightU: p.u })}
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold transition ${
                            selectedBin.heightU === p.u
                              ? 'bg-orange-600 text-white'
                              : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-orange-50'
                          }`}
                        >
                          {p.lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Type & Options */}
                  <div className="mt-3 space-y-2.5">
                    <div>
                      <div className="mb-1.5 text-[10px] font-bold uppercase text-stone-400">
                        {tr(
                          'Vælg Gridfinity-type (viser ægte 3D-model ovenfor)',
                          'Choose Gridfinity Type (shows real 3D model above)',
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {GRIDFINITY_KIND_LIST.map((kind) => {
                          const isCurrent = (selectedBin.kind || 'bin') === kind;
                          const kindMeta = getGridfinityKindMeta(kind, lang);
                          return (
                            <button
                              key={kind}
                              onClick={() =>
                                updateSelectedBin({
                                  kind,
                                  batteryType:
                                    kind === 'battery-holder'
                                      ? selectedBin.batteryType || 'AA'
                                      : undefined,
                                })
                              }
                              title={kindMeta.description}
                              className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                                isCurrent
                                  ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-orange-400 hover:bg-orange-50/50'
                              }`}
                            >
                              <GridfinityTypeIcon kind={kind} active={isCurrent} />
                              <div className="min-w-0 leading-tight">
                                <div className="truncate text-[11px] font-bold">
                                  {kindMeta.shortName}
                                </div>
                                <div
                                  className={`mt-0.5 truncate text-[9px] ${
                                    isCurrent ? 'text-stone-300' : 'text-stone-400'
                                  }`}
                                >
                                  {kind === 'bin'
                                    ? tr('Rum & etiket', 'Dividers & label')
                                    : kind === 'bit-holder'
                                      ? '1/4" Hex'
                                      : kind === 'driver-rack'
                                        ? tr('Ø12 mm huller', 'Ø12 mm holes')
                                        : kind === 'battery-holder'
                                          ? 'AA/AAA/18650'
                                          : kind === 'sd-usb-holder'
                                            ? tr('Kort & USB', 'Cards & USB')
                                            : kind === 'caliper-tray'
                                              ? tr('U-vugge', 'U-cradle')
                                              : tr('Åben front', 'Open front')}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {(selectedBin.kind || 'bin') === 'battery-holder' && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-stone-500">
                          {tr('Batteri:', 'Battery:')}
                        </span>
                        {(['AA', 'AAA', '18650'] as BatteryKind[]).map((bt) => (
                          <button
                            key={bt}
                            onClick={() => updateSelectedBin({ batteryType: bt })}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              (selectedBin.batteryType || 'AA') === bt
                                ? 'bg-orange-600 text-white'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {lang === 'en'
                              ? BATTERY_SPECS[bt].label.replace(',', '.')
                              : BATTERY_SPECS[bt].label}
                          </button>
                        ))}
                      </div>
                    )}

                    {(selectedBin.kind || 'bin') === 'bin' && (
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5 font-medium text-stone-700">
                          <span>{tr('Rum X:', 'Div X:')}</span>
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={selectedBin.divX}
                            onChange={(e) =>
                              updateSelectedBin({
                                divX: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-12 rounded border border-stone-200 px-1.5 py-0.5 font-mono text-xs"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 font-medium text-stone-700">
                          <span>{tr('Rum Y:', 'Div Y:')}</span>
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={selectedBin.divY}
                            onChange={(e) =>
                              updateSelectedBin({
                                divY: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-12 rounded border border-stone-200 px-1.5 py-0.5 font-mono text-xs"
                          />
                        </label>
                        <label className="flex items-center gap-1 text-stone-700">
                          <input
                            type="checkbox"
                            checked={selectedBin.scoop}
                            onChange={(e) => updateSelectedBin({ scoop: e.target.checked })}
                          />
                          <span>{tr('Fingerskål', 'Finger scoop')}</span>
                        </label>
                        <label className="flex items-center gap-1 text-stone-700">
                          <input
                            type="checkbox"
                            checked={selectedBin.labelLip}
                            onChange={(e) => updateSelectedBin({ labelLip: e.target.checked })}
                          />
                          <span>{tr('Etiketkant (navneskilt)', 'Label lip (nameplate)')}</span>
                        </label>
                        <label className="flex items-center gap-1 text-stone-700">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedBin.magnets)}
                            onChange={(e) => updateSelectedBin({ magnets: e.target.checked })}
                          />
                          <span>{tr('6×2 magneter', '6×2 magnets')}</span>
                        </label>
                      </div>
                    )}

                    {/* Colors */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {filamentColors.slice(0, 8).map((c) => (
                        <button
                          key={c.hex}
                          onClick={() => updateSelectedBin({ color: c.hex })}
                          title={c.name}
                          aria-label={c.name}
                          style={{ backgroundColor: c.hex }}
                          className={`h-5 w-5 rounded-full border transition ${
                            selectedBin.color === c.hex
                              ? 'scale-110 border-stone-900 ring-2 ring-orange-500'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Gridfinity 3D Snap-In Nameplate Generator (for hollow bin & parts-cup with 45° label shelf!) */}
                    {((selectedBin.kind || 'bin') === 'bin' ||
                      (selectedBin.kind || 'bin') === 'parts-cup') && (
                      <div className="mt-2 rounded-xl border border-orange-200 bg-orange-50/60 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-900">
                            <Tag className="h-3.5 w-3.5 text-orange-600" />
                            <span>
                              {tr(
                                '3D Navneskilt til denne Gridfinity-boks',
                                '3D Nameplate for This Gridfinity Bin',
                              )}
                            </span>
                          </div>
                          <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-800 ring-1 ring-orange-200">
                            {getGridfinityNameplateSizeMm(selectedBin.w).widthMm} ×{' '}
                            {getGridfinityNameplateSizeMm(selectedBin.w).depthMm} mm ({selectedBin.w}×)
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-orange-900/80">
                          {lang === 'en' ? (
                            <>
                              Snaps directly into the bin&apos;s 45° support-free label lip (0.30 mm clearance · 0 glue). Enable <em>Label lip</em> above!
                            </>
                          ) : (
                            <>
                              Passer direkte ned i boksens 45° support-fri etiketkant (0,30 mm frigang · 0 lim). Slå <em>Etiketkant</em> til ovenfor!
                            </>
                          )}
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          <input
                            type="text"
                            value={selectedBin.name}
                            onChange={(e) => updateSelectedBin({ name: e.target.value })}
                            placeholder={tr('Linje 1 (f.eks. M3 SKRUER)', 'Line 1 (e.g. M3 SCREWS)')}
                            aria-label={tr('Navneskilt linje 1', 'Nameplate line 1')}
                            className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-900 focus:border-orange-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={labelLine2ByBinId[selectedBin.id] || ''}
                            onChange={(e) =>
                              setLabelLine2ByBinId((prev) => ({
                                ...prev,
                                [selectedBin.id]: e.target.value,
                              }))
                            }
                            placeholder={tr(
                              'Linje 2 (valgfri, f.eks. 8-20 MM)',
                              'Line 2 (optional, e.g. 8-20 MM)',
                            )}
                            aria-label={tr('Navneskilt linje 2', 'Nameplate line 2')}
                            className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-xs text-stone-800 focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 text-[11px] font-medium text-stone-700">
                            <span>{tr('Teksthøjde:', 'Text relief:')}</span>
                            <select
                              value={labelReliefMm}
                              onChange={(e) => setLabelReliefMm(Number(e.target.value))}
                              className="rounded border border-orange-200 bg-white px-1.5 py-0.5 font-mono text-[11px]"
                            >
                              <option value={0.48}>
                                {tr('0,48 mm (3 lag)', '0.48 mm (3 layers)')}
                              </option>
                              <option value={0.64}>
                                {tr('0,64 mm (4 lag · anb.)', '0.64 mm (4 layers · rec.)')}
                              </option>
                              <option value={0.8}>
                                {tr('0,80 mm (5 lag)', '0.80 mm (5 layers)')}
                              </option>
                            </select>
                          </label>
                          <button
                            onClick={() => {
                              if (!selectedBin.labelLip) {
                                updateSelectedBin({ labelLip: true });
                              }
                              handleDownloadGridfinityLabelStl(selectedBin);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-orange-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              {tr('Hent boks-navneskilt (.STL)', 'Download Bin Nameplate (.STL)')}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* LIVE START-PAGE COMPATIBILITY CHECK PANEL */}
                <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-stone-800">
                      {tr(
                        'Kompatibilitet med dine kasser på startsiden',
                        'Compatibility with Your Start-Page Cases',
                      )}
                    </h3>
                    {selectedCompat && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          selectedCompat.status === 'all'
                            ? 'bg-emerald-100 text-emerald-800'
                            : selectedCompat.status === 'some'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {tr(
                          `Passer i ${selectedCompat.compatibleCount}/${selectedCompat.totalSlots}`,
                          `Fits ${selectedCompat.compatibleCount}/${selectedCompat.totalSlots}`,
                        )}
                      </span>
                    )}
                  </div>

                  {startSlots.length === 0 ? (
                    <p className="mt-2 text-xs text-stone-500">
                      {tr(
                        'Du har ingen Gridfinity-kasser på startsiden endnu (kun Vippe-skuffer / Spole-bokse).',
                        'You have no Gridfinity cases on the start page yet (only Tilt-Bins / Spool Boxes).',
                      )}
                    </p>
                  ) : (
                    <div className="mt-2.5 space-y-1.5">
                      {selectedCompat?.details.map((d) => (
                        <div
                          key={d.slot.key}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                            d.fits
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                              : 'border-red-200 bg-red-50/60 text-red-900'
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            {d.fits ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{d.slot.label}</div>
                              <div className="text-[11px] opacity-85">
                                {d.fits
                                  ? tr(
                                      `Kompatibel! (${selectedBin.w}×${selectedBin.d} · ${selectedBin.heightU}u ≤ maks ${d.slot.maxBinU}u)`,
                                      `Compatible! (${selectedBin.w}×${selectedBin.d} · ${selectedBin.heightU}u ≤ max ${d.slot.maxBinU}u)`,
                                    )
                                  : d.reasons.join(' · ')}
                              </div>
                            </div>
                          </div>

                          {!d.fits && selectedBin.heightU > d.slot.maxBinU && (
                            <button
                              onClick={() =>
                                updateSelectedBin({ heightU: d.slot.maxBinU })
                              }
                              className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-red-800 ring-1 ring-red-300 hover:bg-red-100"
                            >
                              {tr(`Sæt til ${d.slot.maxBinU}u`, `Set to ${d.slot.maxBinU}u`)}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
                <Grid3X3 className="h-8 w-8 text-stone-300" />
                <p className="mt-2 text-sm font-semibold text-stone-700">
                  {tr('Ingen boks valgt endnu', 'No bin selected yet')}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {lang === 'en' ? (
                    <>
                      Drag across cells on the grid to the left or click <strong>+ 1×1 Bin</strong> to design your first Gridfinity bin.
                    </>
                  ) : (
                    <>
                      Træk hen over felterne på gitteret til venstre eller klik <strong>+ 1×1 Boks</strong> for at designe din første Gridfinity-boks.
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM TABLE: All Gridfinity Bins in Current Layout + Live Start-Page Compatibility Status */}
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800">
              {tr(
                `Alle Gridfinity-kasser i dette layout (${bins.length} stk.) — Live kompatibilitet med startsiden`,
                `All Gridfinity Bins in This Layout (${bins.length}) — Live Start-Page Compatibility`,
              )}
            </h2>
            <div className="flex items-center gap-2">
              {bins.length > 0 && (
                <button
                  onClick={handleDownloadAllGridfinityLabelsZip}
                  disabled={zipLabelsBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800 transition hover:border-orange-400 hover:bg-orange-100 disabled:opacity-50"
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>
                    {zipLabelsBusy
                      ? tr('Pakker skilte…', 'Packing labels…')
                      : tr(
                          'Hent ALLE Gridfinity-navneskilte (.ZIP)',
                          'Download ALL Gridfinity Labels (.ZIP)',
                        )}
                  </span>
                </button>
              )}
            </div>
          </div>

          {bins.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-stone-400">
              {tr(
                'Gitteret er tomt — tilføj en boks ovenfor.',
                'Grid is empty — add a bin above.',
              )}
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {bins.map((bin) => {
                const compat = compatByBinId.get(bin.id);
                const active = selectedBin?.id === bin.id;
                const compatibleLabels =
                  compat?.details.filter((d) => d.fits).map((d) => d.slot.label) || [];
                const incompatibleLabels =
                  compat?.details
                    .filter((d) => !d.fits)
                    .map((d) => `${d.slot.label}: ${d.reasons[0]}`) || [];

                return (
                  <div
                    key={bin.id}
                    onClick={() => setSelectedBinId(bin.id)}
                    className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs transition cursor-pointer ${
                      active ? 'bg-orange-50/70' : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-stone-300"
                        style={{ backgroundColor: bin.color }}
                      />
                      <span className="font-bold text-stone-900">{bin.name}</span>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-stone-700">
                        {bin.w}×{bin.d} · {bin.heightU}u ({bin.heightU * GRIDFINITY_UNIT_H} mm)
                      </span>
                      <span className="text-[11px] text-stone-500">
                        {getGridfinityKindMeta(bin.kind || 'bin', lang).shortName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {compat && compat.status === 'all' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {tr(
                              `Kompatibel med alle ${compat.totalSlots} startside-kasser`,
                              `Compatible with all ${compat.totalSlots} start-page ${compat.totalSlots === 1 ? 'case' : 'cases'}`,
                            )}
                          </span>
                        </span>
                      )}
                      {compat && compat.status === 'some' && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900"
                          title={incompatibleLabels.join('\n')}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>
                            {tr(
                              `Passer i ${compatibleLabels.slice(0, 2).join(', ')}${compatibleLabels.length > 2 ? ` +${compatibleLabels.length - 2}` : ''} (for høj/stor til ${compat.totalSlots - compat.compatibleCount})`,
                              `Fits ${compatibleLabels.slice(0, 2).join(', ')}${compatibleLabels.length > 2 ? ` +${compatibleLabels.length - 2}` : ''} (too tall/large for ${compat.totalSlots - compat.compatibleCount})`,
                            )}
                          </span>
                        </span>
                      )}
                      {compat && compat.status === 'none' && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800"
                          title={incompatibleLabels.join('\n')}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>
                            {tr(
                              `Ikke kompatibel med startsiden (${incompatibleLabels[0]})`,
                              `Incompatible with start page (${incompatibleLabels[0]})`,
                            )}
                          </span>
                        </span>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadGridfinityLabelStl(bin);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-semibold text-orange-800 hover:border-orange-400 hover:bg-orange-100"
                        title={tr(
                          `Hent tilpasset ${getGridfinityNameplateSizeMm(bin.w).widthMm}×9,6 mm navneskilt (.STL)`,
                          `Download custom ${getGridfinityNameplateSizeMm(bin.w).widthMm}×9.6 mm nameplate (.STL)`,
                        )}
                      >
                        <Tag className="h-3 w-3" />
                        <span>{tr('Skilt .STL', 'Label .STL')}</span>
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadBinStl(bin);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-orange-400 hover:text-orange-700"
                      >
                        <Download className="h-3 w-3" />
                        <span>{tr('Boks .STL', 'Bin .STL')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
