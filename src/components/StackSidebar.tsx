import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Columns2,
  Copy,
  Disc,
  Grid3X3,
  Inbox,
  Layers,
  LayoutGrid,
  Package,
  Plus,
  Rows2,
  Rows3,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  BODY_TYPE_META,
  getBaseMeta,
  getBodyTypeMeta,
  getFilamentColors,
  getFilamentDryboxMaxSpools,
  getModuleOuterHeightMm,
  getRoofMeta,
  type BodyGroup,
} from '../data/specs';
import { useI18n } from '../i18n';
import type {
  BaseType,
  BodyType,
  ModuBoxDesign,
  RoofType,
} from '../types/modubox';

interface StackSidebarProps {
  design: ModuBoxDesign;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
  onAddModule: (type: BodyType) => void;
  onMoveModule: (id: string, direction: 'up' | 'down') => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onChangeRoof: (roof: RoofType) => void;
  onChangeBase: (base: BaseType) => void;
  onChangeColors: (patch: {
    bodyColor?: string;
    drawerColor?: string;
    accentColor?: string;
  }) => void;
}

const BODY_ICONS: Record<BodyType, React.ReactNode> = {
  drawer: <Box className="h-4 w-4" />,
  'double-drawer': <Rows2 className="h-4 w-4" />,
  'split-drawer': <Columns2 className="h-4 w-4" />,
  'triple-drawer': <Rows3 className="h-4 w-4" />,
  sustainer: <Package className="h-4 w-4" />,
  'organizer-case': <LayoutGrid className="h-4 w-4" />,
  'open-tray': <Layers className="h-4 w-4" />,
  'tilt-bin': <Inbox className="h-4 w-4" />,
  'tool-caddy': <Wrench className="h-4 w-4" />,
  'cable-spool': <Disc className="h-4 w-4" />,
  'filament-drybox': <Disc className="h-4 w-4" />,
};

const ALL_BODY_TYPES: BodyType[] = [
  'drawer',
  'double-drawer',
  'split-drawer',
  'triple-drawer',
  'sustainer',
  'organizer-case',
  'open-tray',
  'tilt-bin',
  'tool-caddy',
  'cable-spool',
  'filament-drybox',
];

const ROOF_LIST: RoofType[] = [
  'handle-lid',
  'gridfinity-roof',
  'gridfinity-only-lid',
  'catch-tray-lid',
  'worktop-lid',
  'bit-organizer-lid',
  'flat-lid',
  'no-lid',
];

const BASE_LIST: BaseType[] = [
  'standard-feet',
  'gridfinity-dock',
  'pegboard-base',
  'skadis-base',
  'caster-base',
];

export const StackSidebar: React.FC<StackSidebarProps> = ({
  design,
  selectedModuleId,
  onSelectModule,
  onAddModule,
  onMoveModule,
  onDuplicateModule,
  onDeleteModule,
  onChangeRoof,
  onChangeBase,
  onChangeColors,
}) => {
  const { lang, tr } = useI18n();
  const [catalogGroup, setCatalogGroup] = useState<BodyGroup>('drawers');
  const filamentColors = getFilamentColors(lang);

  const visibleTypes = ALL_BODY_TYPES.filter(
    (t) => BODY_TYPE_META[t].group === catalogGroup,
  );

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-r border-stone-200 bg-white">
      {/* Add Body Palette (11 categorized models!) */}
      <div className="border-b border-stone-200 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            {tr('Tilføj body (11 modeller)', 'Add Module (11 types)')}
          </h2>
          <span className="font-mono text-[11px] text-stone-400">
            {design.modules.length} {tr('i stak', 'in stack')}
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1">
          {(
            [
              ['drawers', tr('Skuffer (4)', 'Drawers (4)')],
              ['cases', tr('Kasser (3)', 'Cases (3)')],
              ['specialty', tr('Special (4)', 'Specialty (4)')],
            ] as Array<[BodyGroup, string]>
          ).map(([grp, label]) => (
            <button
              key={grp}
              onClick={() => setCatalogGroup(grp)}
              className={`rounded-md py-1 text-[11px] font-semibold transition ${
                catalogGroup === grp
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {visibleTypes.map((type) => {
            const meta = getBodyTypeMeta(type, lang);
            const dryMaxSpools =
              type === 'filament-drybox'
                ? getFilamentDryboxMaxSpools(design.footprint)
                : -1;
            const disabled = type === 'filament-drybox' && dryMaxSpools === 0;
            const dynamicSub =
              type === 'filament-drybox'
                ? disabled
                  ? tr('Kræver L (2×) / XL (3×)', 'Requires L (2×) / XL (3×)')
                  : `${dryMaxSpools}× 1 kg · ${tr('AMS-ruller', 'AMS rollers')}`
                : meta.subLabel;
            return (
              <button
                key={type}
                disabled={disabled}
                onClick={() => onAddModule(type)}
                title={
                  disabled
                    ? tr(
                        `Ingen plads til standard 1 kg spole (Ø200×67 mm) i ${design.footprint}. Skift til L (2× 1 kg) eller XL (3× 1 kg) øverst.`,
                        `No room for standard 1 kg spools (Ø200×67 mm) in ${design.footprint}. Switch to L (2× 1 kg) or XL (3× 1 kg) at the top.`,
                      )
                    : meta.description
                }
                className={`group flex items-center gap-2 rounded-lg border px-2 py-2 text-left transition ${
                  disabled
                    ? 'cursor-not-allowed border-stone-200 bg-stone-100/70 opacity-55'
                    : 'border-stone-200 bg-stone-50/80 hover:border-orange-400 hover:bg-orange-50/50'
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md shadow-xs ring-1 transition ${
                    disabled
                      ? 'bg-stone-100 text-stone-400 ring-stone-200'
                      : 'bg-white text-stone-600 ring-stone-200 group-hover:bg-orange-600 group-hover:text-white group-hover:ring-orange-600'
                  }`}
                >
                  {BODY_ICONS[type]}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-0.5 text-xs font-semibold text-stone-800">
                    {!disabled && <Plus className="h-3 w-3 shrink-0 text-orange-600" />}
                    <span className="truncate">{meta.shortName}</span>
                  </div>
                  <div className="truncate text-[10px] text-stone-500">
                    {dynamicSub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stack Layers (Top -> Bottom) */}
      <div className="flex-1 space-y-2.5 p-3.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          {tr('Stak-opbygning (Top → Bund)', 'Stack Order (Top → Base)')}
        </h2>

        {/* Roof selector */}
        <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
              {tr('Top-modul (8 valg)', 'Top Lid (8 options)')}
            </span>
            <span className="font-mono text-[10px] text-stone-400">
              {getRoofMeta(design.roof, lang).heightMm} mm
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {ROOF_LIST.map((id) => {
              const rMeta = getRoofMeta(id, lang);
              return (
                <button
                  key={id}
                  onClick={() => onChangeRoof(id)}
                  title={rMeta.description}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    design.roof === id
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {rMeta.shortName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body modules list */}
        <div className="space-y-1.5">
          {design.modules.length === 0 ? (
            <div className="rounded-lg border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500">
              {tr('Ingen bodyer endnu. Tilføj en body ovenfor.', 'No modules yet. Add a module above.')}
            </div>
          ) : (
            design.modules.map((mod, idx) => {
              const isSelected = mod.id === selectedModuleId;
              const hMm = getModuleOuterHeightMm(mod.type, mod.heightU, design.footprint);
              const mMeta = getBodyTypeMeta(mod.type, lang);
              const binCount =
                mod.bins.length +
                (mod.secondaryBins?.length || 0) +
                (mod.tertiaryBins?.length || 0);
              const isSpecial =
                mod.type === 'tilt-bin' || mod.type === 'cable-spool';

              return (
                <div
                  key={mod.id}
                  onClick={() => onSelectModule(mod.id)}
                  className={`group cursor-pointer rounded-xl border p-2.5 transition ${
                    isSelected
                      ? 'border-orange-500 bg-orange-50/60 shadow-xs ring-1 ring-orange-500/30'
                      : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                          isSelected
                            ? 'bg-orange-600 text-white'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-stone-900">
                          {mod.label || mMeta.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 font-medium text-stone-700">
                            {mMeta.shortName}
                          </span>
                          <span className="font-mono">{hMm}mm</span>
                          {mod.type === 'filament-drybox' ? (
                            <span className="font-medium text-orange-700">
                              {mod.subCount || getFilamentDryboxMaxSpools(design.footprint)}× 1 kg
                            </span>
                          ) : isSpecial ? (
                            <span className="font-medium text-orange-700">
                              {mod.subCount || 3} {tr('rum', 'bays')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-orange-700">
                              <Grid3X3 className="h-3 w-3" />
                              {binCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onMoveModule(mod.id, 'up')}
                        disabled={idx === 0}
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-25"
                        title={tr('Flyt op', 'Move up')}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onMoveModule(mod.id, 'down')}
                        disabled={idx === design.modules.length - 1}
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-25"
                        title={tr('Flyt ned', 'Move down')}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDuplicateModule(mod.id)}
                        className="rounded p-1 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
                        title={tr('Dupliker body', 'Duplicate module')}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteModule(mod.id)}
                        disabled={design.modules.length <= 1}
                        className="rounded p-1 text-stone-400 hover:bg-red-100 hover:text-red-600 disabled:opacity-25"
                        title={tr('Slet body', 'Delete module')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Base selector */}
        <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
              {tr('Bund-modul (5 typer)', 'Base Module (5 types)')}
            </span>
            <span className="font-mono text-[10px] text-stone-400">
              {getBaseMeta(design.base, lang).heightMm} mm
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {BASE_LIST.map((id) => {
              const bMeta = getBaseMeta(id, lang);
              return (
                <button
                  key={id}
                  onClick={() => onChangeBase(id)}
                  title={bMeta.description}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition ${
                    design.base === id
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {bMeta.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Global Stack Filament Colors */}
      <div className="space-y-2.5 border-t border-stone-200 bg-stone-50/60 p-3.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          {tr('Filamentfarver (Stak)', 'Filament Colors (Stack)')}
        </h2>

        {(
          [
            [tr('Krop & Låg', 'Body & Lid'), design.bodyColor, 'bodyColor'],
            [tr('Skuffer', 'Drawers'), design.drawerColor, 'drawerColor'],
            [tr('Låse & Håndtag', 'Locks & Handle'), design.accentColor, 'accentColor'],
          ] as Array<[string, string, 'bodyColor' | 'drawerColor' | 'accentColor']>
        ).map(([label, activeHex, field]) => (
          <div key={field} className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-600">{label}</span>
            <div className="flex items-center gap-1">
              {filamentColors.slice(0, 7).map((c) => {
                const active = c.hex.toLowerCase() === activeHex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    onClick={() => onChangeColors({ [field]: c.hex })}
                    title={c.name}
                    className={`h-5 w-5 rounded-full border transition ${
                      active
                        ? 'scale-110 border-stone-900 ring-2 ring-orange-500/60'
                        : 'border-stone-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
