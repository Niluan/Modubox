import React from 'react';
import { ArrowRight, Grid3X3, Layers, Tag } from 'lucide-react';
import {
  GRIDFINITY_UNIT_H,
  getAllowedHeights,
  getBodyTypeMeta,
  getFilamentDryboxSpec,
  getFootprintMeta,
  getModuleMaxBinU,
  getSplitDrawerCols,
  moduleSupportsGridfinity,
} from '../data/specs';
import { useI18n } from '../i18n';
import type {
  BodyHeightU,
  BodyModule,
  FootprintId,
} from '../types/modubox';

interface InteriorDesignerProps {
  footprint: FootprintId;
  module: BodyModule | null;
  onUpdateModule: (updated: BodyModule) => void;
  onOpenGridfinity: (moduleId: string, tray?: 'primary' | 'secondary' | 'tertiary') => void;
  onOpenNameplates: () => void;
}

export const InteriorDesigner: React.FC<InteriorDesignerProps> = ({
  footprint,
  module,
  onUpdateModule,
  onOpenGridfinity,
  onOpenNameplates,
}) => {
  const { lang, tr } = useI18n();

  if (!module) {
    return (
      <aside className="flex h-full w-full flex-col items-center justify-center border-l border-stone-200 bg-white p-6 text-center">
        <Layers className="h-8 w-8 text-stone-300" />
        <p className="mt-2 text-xs font-semibold text-stone-700">
          {tr('Vælg et modul i tårnet', 'Select a module in the stack')}
        </p>
        <p className="mt-1 text-[11px] text-stone-500">
          {tr(
            'Klik på en kasse i 3D-visningen eller i venstre panel for at tilpasse højde, etiket og indmad.',
            'Click a module in the 3D view or left panel to customize its height, label, and interior.',
          )}
        </p>
      </aside>
    );
  }

  const fp = getFootprintMeta(footprint, lang);
  const isDouble = module.type === 'double-drawer';
  const isSplit = module.type === 'split-drawer';
  const isTriple = module.type === 'triple-drawer';
  const hasGridfinity = moduleSupportsGridfinity(module.type);
  const allowedHeights = getAllowedHeights(module.type);
  const maxBinU = getModuleMaxBinU(module.type, module.heightU);
  const [splitLeftCols, splitRightCols] = getSplitDrawerCols(footprint);

  const handleHeightChange = (nextH: BodyHeightU) => {
    const nextMaxU = getModuleMaxBinU(module.type, nextH);
    const clampList = (list?: typeof module.bins) =>
      list?.map((b) => ({ ...b, heightU: Math.min(b.heightU, nextMaxU) }));
    onUpdateModule({
      ...module,
      heightU: nextH,
      bins: clampList(module.bins) || [],
      secondaryBins: clampList(module.secondaryBins),
      tertiaryBins: clampList(module.tertiaryBins),
    });
  };

  const trays: Array<{
    id: 'primary' | 'secondary' | 'tertiary';
    label: string;
    cols: number;
    bins: typeof module.bins;
  }> = isDouble
    ? [
        { id: 'primary', label: tr('Øvre skuffe', 'Upper drawer'), cols: fp.gridCols, bins: module.bins },
        {
          id: 'secondary',
          label: tr('Nedre skuffe', 'Lower drawer'),
          cols: fp.gridCols,
          bins: module.secondaryBins || [],
        },
      ]
    : isSplit
      ? [
          {
            id: 'primary',
            label: `${tr('Venstre', 'Left')} (${splitLeftCols}×${fp.gridRows})`,
            cols: splitLeftCols,
            bins: module.bins,
          },
          {
            id: 'secondary',
            label: `${tr('Højre', 'Right')} (${splitRightCols}×${fp.gridRows})`,
            cols: splitRightCols,
            bins: module.secondaryBins || [],
          },
        ]
      : isTriple
        ? [
            { id: 'primary', label: tr('Skuffe 1', 'Drawer 1'), cols: fp.gridCols, bins: module.bins },
            {
              id: 'secondary',
              label: tr('Skuffe 2', 'Drawer 2'),
              cols: fp.gridCols,
              bins: module.secondaryBins || [],
            },
            {
              id: 'tertiary',
              label: tr('Skuffe 3', 'Drawer 3'),
              cols: fp.gridCols,
              bins: module.tertiaryBins || [],
            },
          ]
        : [
            {
              id: 'primary',
              label: `${fp.gridCols}×${fp.gridRows} Gridfinity`,
              cols: fp.gridCols,
              bins: module.bins,
            },
          ];

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-stone-200 bg-white">
      {/* Selected Body Header & Settings */}
      <div className="space-y-3 border-b border-stone-200 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-orange-600">
              {tr('Valgt body', 'Selected module')}
            </span>
            <h2 className="text-sm font-bold text-stone-900">
              {getBodyTypeMeta(module.type, lang).name}
            </h2>
          </div>
          {hasGridfinity && (
            <span className="rounded-md bg-stone-100 px-2 py-1 font-mono text-[11px] font-semibold text-stone-600">
              {fp.gridCols}×{fp.gridRows}
            </span>
          )}
        </div>

        {/* Front Label input */}
        <div>
          <label className="mb-1 block text-[11px] font-medium text-stone-500">
            {tr('Front-etiket (vises på kassen og i Navneskilte)', 'Front label (shown on module & in Nameplates)')}
          </label>
          <input
            type="text"
            value={module.label}
            onChange={(e) => onUpdateModule({ ...module, label: e.target.value })}
            placeholder={tr('F.eks. M3–M6 SKRUER', 'e.g. M3–M6 SCREWS')}
            className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-900 focus:border-orange-500 focus:bg-white focus:outline-none"
          />
          <button
            onClick={onOpenNameplates}
            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-orange-700 hover:text-orange-800"
          >
            <Tag className="h-3 w-3" />
            <span>{tr('Lav 3D-navneskilt (.STL) →', 'Create 3D nameplate (.STL) →')}</span>
          </button>
        </div>

        {/* Body height selector */}
        {allowedHeights.length > 1 && (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-stone-500">
              {tr(
                `Body-højde (maks. ${maxBinU}u / ${maxBinU * GRIDFINITY_UNIT_H} mm indmad)`,
                `Module height (max ${maxBinU}u / ${maxBinU * GRIDFINITY_UNIT_H} mm interior)`,
              )}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {allowedHeights.map((u) => (
                <button
                  key={u}
                  onClick={() => handleHeightChange(u)}
                  className={`rounded-md py-1.5 font-mono text-xs font-semibold transition ${
                    module.heightU === u
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {u}U
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mechanical Interior Panel for Tilt-Bin, Cable Spool & Filament Drybox OR Clean Gridfinity Studio Launcher */}
      {!hasGridfinity ? (
        module.type === 'filament-drybox' ? (() => {
          const drySpec = getFilamentDryboxSpec(footprint);
          const maxSpools = Math.max(1, drySpec.maxSpools || 3);
          const roller = module.filamentRoller || '608zz-rollers';
          const spools = Math.max(1, Math.min(maxSpools, module.subCount || maxSpools));
          const allowedSpools = Array.from({ length: maxSpools }, (_, idx) => idx + 1);
          return (
          <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                {tr(
                  `1 KG Filament Drybox · ${footprint} (Maks. ${maxSpools}× 1 kg)`,
                  `1 kg Filament Drybox · ${footprint} (Max ${maxSpools}× 1 kg)`,
                )}
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-900/85">
                {drySpec.isSideways
                  ? tr(
                      `L (${fp.outerWidthMm}×${fp.outerDepthMm}×${drySpec.totalH} mm) vender spolerne 90° på tværs for op til 2× standard 1 kg spoler (Ø200×67 mm) med PC4-M10 på højre side & hygrometer i fronten!`,
                      `L (${fp.outerWidthMm}×${fp.outerDepthMm}×${drySpec.totalH} mm) rotates spools 90° sideways for up to 2× standard 1 kg spools (Ø200×67 mm) with PC4-M10 on the right side & front hygrometer!`,
                    )
                  : tr(
                      `XL (${fp.outerWidthMm}×${fp.outerDepthMm}×${drySpec.totalH} mm) passer tæt til op til 3× standard 1 kg spoler (Ø200×67 mm), 12 mm silica-bund m. låg & 224 mm hus (32 mm margin på Bambu Lab P2S!).`,
                      `XL (${fp.outerWidthMm}×${fp.outerDepthMm}×${drySpec.totalH} mm) tightly fits up to 3× standard 1 kg spools (Ø200×67 mm), 12 mm silica bed w/ lid & 224 mm body (32 mm clearance on Bambu Lab P2S!).`,
                    )}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
                <div className="rounded-lg bg-white/80 px-1.5 py-1 text-emerald-950">
                  <div className="text-[9px] text-emerald-700">{tr('Standard spole', 'Standard spool')}</div>
                  <div className="font-bold">1 kg · Ø200</div>
                </div>
                <div className="rounded-lg bg-white/80 px-1.5 py-1 text-emerald-950">
                  <div className="text-[9px] text-emerald-700">{tr('Silica-bund', 'Silica bed')}</div>
                  <div className="font-bold">{drySpec.silicaBedH} mm</div>
                </div>
                <div className="rounded-lg bg-white/80 px-1.5 py-1 text-emerald-950">
                  <div className="text-[9px] text-emerald-700">{tr('Total højde', 'Total height')}</div>
                  <div className="font-bold">{drySpec.totalH} mm</div>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                {tr('Rulle- / Akselsystem (Hardware)', 'Roller / Axle System (Hardware)')}
              </label>
              <div className="space-y-1.5">
                <button
                  onClick={() =>
                    onUpdateModule({ ...module, filamentRoller: '608zz-rollers' })
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    roller === '608zz-rollers'
                      ? 'border-orange-500 bg-orange-50 text-orange-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span>{tr('AMS Bund-ruller (608ZZ kuglelejer)', 'AMS Bottom Rollers (608ZZ bearings)')}</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[9px] text-emerald-800">
                      {tr('Anbefalet', 'Recommended')}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {lang === 'en' ? (
                      <>
                        Spools <strong>rest on 4× 608ZZ bottom rollers</strong> just like a Bambu Lab AMS ({spools * 4} pcs total) — lift 1 kg spools straight out with no axle! Includes printable snap-in pins.
                      </>
                    ) : (
                      <>
                        Spolerne <strong>står på 4× 608ZZ bund-ruller</strong> ligesom i en Bambu Lab AMS ({spools * 4} stk. i alt) — løft 1 kg spoler lige op uden aksel! Inkl. printbare klik-pinde.
                      </>
                    )}
                  </div>
                </button>
                <button
                  onClick={() =>
                    onUpdateModule({ ...module, filamentRoller: 'alu-16mm' })
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    roller === 'alu-16mm'
                      ? 'border-orange-500 bg-orange-50 text-orange-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <div className="text-xs font-bold">
                    {tr('Jem & Fix Ø16 mm Alurør (1 separat rør pr. rum)', 'Ø16 mm Alu Tube (1 separate tube per bay)')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {lang === 'en' ? (
                      <>
                        Each spool gets its <strong>own {drySpec.alu16CutLengthMm} mm Ø16 alu tube</strong> in center cradles between bays — swap 1 spool without disturbing the others! (100 cm tube → <strong>13 tubes</strong>).
                      </>
                    ) : (
                      <>
                        Hver spole får sit <strong>eget {drySpec.alu16CutLengthMm} mm alurør</strong> i midter-holdere mellem rummene — skift 1 spole uden at røre de andre! (varenr. 9032127 → <strong>13 rør</strong> pr. 100 cm).
                      </>
                    )}
                  </div>
                </button>
                <button
                  onClick={() =>
                    onUpdateModule({ ...module, filamentRoller: 'printed-28mm' })
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    roller === 'printed-28mm'
                      ? 'border-orange-500 bg-orange-50 text-orange-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <div className="text-xs font-bold">
                    {tr('100 % 3D-printet Ø28 mm aksel', '100% 3D-printed Ø28 mm axle')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {tr(
                      'Ingen ekstra metaldele eller kuglelejer påkrævet (printes stående uden supports).',
                      'No extra metal hardware or bearings required (prints upright with 0 supports).',
                    )}
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                {tr(
                  `Antal 1 kg spoler i ${footprint} (maks. ${maxSpools})`,
                  `Number of 1 kg spools in ${footprint} (max ${maxSpools})`,
                )}
              </label>
              <div className={`grid gap-2 ${maxSpools === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {allowedSpools.map((n) => (
                  <button
                    key={n}
                    onClick={() => onUpdateModule({ ...module, subCount: n })}
                    className={`rounded-lg py-2 font-mono text-xs font-bold transition ${
                      spools === n
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {n} {n === 1 ? tr('spole', 'spool') : tr('spoler', 'spools')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                {tr('Front-kobling til filament (PTFE)', 'Filament Outlet Fitting (PTFE)')}
              </label>
              <div className="space-y-1.5">
                <button
                  onClick={() =>
                    onUpdateModule({ ...module, filamentFitting: 'pc4-m10' })
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    (module.filamentFitting || 'pc4-m10') === 'pc4-m10'
                      ? 'border-orange-500 bg-orange-50 text-orange-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <div className="text-xs font-bold">
                    {tr('PC4-M10 Kobling (Amazon B0CZLH5QZB)', 'PC4-M10 Pneumatic Coupler')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {tr(
                      'Forstærket Ø18 mm studs med Ø9,3 mm selvskærende M10-hul til PC4-M10 lynkobling.',
                      'Reinforced Ø18 mm boss with Ø9.3 mm self-tapping M10 hole for PC4-M10 coupler.',
                    )}
                  </div>
                </button>
                <button
                  onClick={() =>
                    onUpdateModule({ ...module, filamentFitting: 'ptfe-direct' })
                  }
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    module.filamentFitting === 'ptfe-direct'
                      ? 'border-orange-500 bg-orange-50 text-orange-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <div className="text-xs font-bold">
                    {tr('Direkte Ø4 mm PTFE-slange (uden kobling)', 'Direct Ø4 mm PTFE tube (no fitting)')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">
                    {tr(
                      'Præcist Ø4,2 mm prespasnings-hul direkte til 4 mm Bowden-slange.',
                      'Precision Ø4.2 mm press-fit hole directly for 4 mm Bowden tubing.',
                    )}
                  </div>
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-semibold text-stone-800">
              <span>{tr('Udskæring til rundt mini-hygrometer (Ø41,5 mm)', 'Cutout for round mini hygrometer (Ø41.5 mm)')}</span>
              <input
                type="checkbox"
                checked={module.filamentHygrometer !== false}
                onChange={(e) =>
                  onUpdateModule({ ...module, filamentHygrometer: e.target.checked })
                }
              />
            </label>

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-[11px] text-stone-600 space-y-1">
              <div className="font-bold text-stone-800">
                {tr('Inkluderet lufttæt sæt (0 supports · 0 lim):', 'Included airtight kit (0 supports · 0 glue):')}
              </div>
              <div>• {tr('Drybox-hus m. 3,6×2 mm pakningsspor & 12 mm silica-gel bundkammer', 'Drybox housing w/ 3.6×2 mm gasket groove & 12 mm silica-gel bottom chamber')}</div>
              <div>• {tr('Perforeret klik-ristlåg over fugtkuglerne (1,6 mm spalter · falder aldrig ud!)', 'Perforated snap-in desiccant grate lid (1.6 mm slots · beads stay locked in!)')}</div>
              <div>• {tr('Printbar TPU 95A pakning (el. Ø3 mm silikonesnor)', 'Printable TPU 95A perimeter gasket (or Ø3 mm silicone cord)')}</div>
              <div>• {tr('Tæt kompressionslåg + 4× PETG klemlåse', 'Airtight compression lid + 4× PETG clamp latches')}</div>
              <div>
                • {tr('Valgt rulle-/akselsystem', 'Selected roller/axle system')} (
                {roller === 'alu-16mm'
                  ? tr(
                      `${spools}× separate 72 mm Ø16 alurør + ${spools * 2}× endepropper`,
                      `${spools}× separate 72 mm Ø16 alu tubes + ${spools * 2}× end caps`,
                    )
                  : roller === '608zz-rollers'
                    ? tr(
                        `${spools * 4}× 608ZZ bund-ruller + klik-pinde`,
                        `${spools * 4}× 608ZZ bottom rollers + snap pins`,
                      )
                    : tr('Ø28 mm printet aksel', 'Ø28 mm printed axle')}
                )
              </div>
            </div>
          </div>
          );
        })() : (
        <div className="flex-1 space-y-4 p-4">
          <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-orange-800">
              {module.type === 'tilt-bin'
                ? tr('Vippe-skuffe konfiguration', 'Tilt-Bin Configuration')
                : tr('Spole- & kabel-dispenser', 'Spool & Cable Dispenser')}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              {module.type === 'tilt-bin'
                ? tr(
                    'Indstil hvor mange faste rum vippe-beholderen skal opdeles i. Brug "Skuffer"-slideren i 3D-visningen for at vippe rummet ud.',
                    'Choose how many fixed compartments the tilt hopper is divided into. Use the "Drawers" slider in the 3D view to tilt it open.',
                  )
                : tr(
                    'Indstil antal spole-rum og front-udgangshuller til ledning, loddetin, krympeflex eller tape. Leveres inkl. aftagelig Ø17 mm spole-aksel.',
                    'Choose the number of spool bays and front outlet holes for wire, solder, heat-shrink or tape. Includes removable Ø17 mm spool axle.',
                  )}
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              {module.type === 'tilt-bin'
                ? tr('Antal rum i vippe-beholder', 'Number of tilt-bin compartments')
                : tr('Antal spoler / front-udgange', 'Number of spools / front outlets')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  onClick={() => onUpdateModule({ ...module, subCount: n })}
                  className={`rounded-lg py-2.5 font-mono text-sm font-bold transition ${
                    (module.subCount || 3) === n
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {n} {module.type === 'tilt-bin' ? tr('rum', 'bays') : tr('spoler', 'spools')}
                </button>
              ))}
            </div>
          </div>
        </div>
        )
      ) : (
        <div className="flex-1 space-y-3 p-4">
          <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-orange-900">
              <Grid3X3 className="h-4 w-4 text-orange-600" />
              <span>{tr('Gridfinity-indmad', 'Gridfinity Interior')}</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
              {lang === 'en' ? (
                <>
                  Design the full layout, heights (2u–{maxBinU}u), labels and compatibility in the dedicated <strong>Gridfinity</strong> workspace.
                </>
              ) : (
                <>
                  Design hele layoutet, højder (2u–{maxBinU}u), navneskilte og kompatibilitet på den dedikerede <strong>Gridfinity</strong>-side.
                </>
              )}
            </p>
            <button
              onClick={() => onOpenGridfinity(module.id, 'primary')}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-orange-700"
            >
              <span>{tr('Åbn i Gridfinity Studio', 'Open in Gridfinity Studio')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Compact overview of current bins in each tray of this module */}
          <div className="space-y-2">
            {trays.map((t) => {
              const used = t.bins.reduce((acc, b) => acc + b.w * b.d, 0);
              const total = t.cols * fp.gridRows;
              return (
                <button
                  key={t.id}
                  onClick={() => onOpenGridfinity(module.id, t.id)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-left transition hover:border-orange-400 hover:bg-orange-50/40"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-800">
                    <span>{t.label}</span>
                    <span className="font-mono text-[11px] text-stone-500">
                      {used}/{total} {tr('felter', 'units')} · {t.bins.length}{' '}
                      {t.bins.length === 1 ? tr('boks', 'bin') : tr('bokse', 'bins')}
                    </span>
                  </div>
                  {t.bins.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {t.bins.slice(0, 6).map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-700 ring-1 ring-stone-200"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: b.color }}
                          />
                          {b.name || `${b.w}×${b.d}`} ({b.heightU}u)
                        </span>
                      ))}
                      {t.bins.length > 6 && (
                        <span className="text-[10px] text-stone-400">
                          +{t.bins.length - 6} {tr('mere', 'more')}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 text-[11px] text-stone-400">
                      {tr('Tom — klik for at designe indmad', 'Empty — click to design interior')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
