import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  FileBox,
  Layers,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PRESET_CATALOG,
  getLocalizedPresets,
  translatePresetCategory,
  type PresetEntry,
} from '../data/presets';
import {
  FOOTPRINTS,
  getBaseMeta,
  getBodyTypeMeta,
  getRoofMeta,
} from '../data/specs';
import { buildBom, formatDurationDa } from '../engine/bomEngine';
import { useI18n } from '../i18n';

interface PresetGalleryModalProps {
  open: boolean;
  activeDesignId: string;
  onClose: () => void;
  onSelectPreset: (presetId: string) => void;
  embedded?: boolean;
}

type CategoryTab = 'Alle' | PresetEntry['category'];

const CATEGORY_TABS: CategoryTab[] = [
  'Alle',
  'Værksted',
  'Elektronik',
  '3D-Print',
  'Special',
  'Kompakt',
];

export const PresetGalleryModal: React.FC<PresetGalleryModalProps> = ({
  open,
  activeDesignId,
  onClose,
  onSelectPreset,
  embedded = false,
}) => {
  const { lang, tr } = useI18n();
  const [category, setCategory] = useState<CategoryTab>('Alle');

  const localizedCatalog = useMemo(() => getLocalizedPresets(lang), [lang]);

  const entriesWithStats = useMemo(
    () =>
      localizedCatalog.map((entry) => ({
        entry,
        bom: buildBom(entry.design, lang),
      })),
    [localizedCatalog, lang],
  );

  if (!open) return null;

  const filtered = entriesWithStats.filter(
    ({ entry }) => category === 'Alle' || entry.category === category,
  );

  const outerClass = embedded
    ? 'h-full w-full overflow-y-auto bg-stone-50 p-4 sm:p-6'
    : 'fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs';
  const cardClass = embedded
    ? 'mx-auto flex w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 shadow-xs'
    : 'flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 shadow-2xl';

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
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-orange-600" />
              <h2 className="text-base font-bold text-stone-900">
                {tr(
                  `Eksempler på sammensætninger & indhold (${PRESET_CATALOG.length})`,
                  `Example Stacks & Layouts (${PRESET_CATALOG.length})`,
                )}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {tr(
                'Vælg et færdigt eksempel for at se hvordan bodyer, låg, bunde og Gridfinity-indmad kan kombineres — og tilpas det frit videre bagefter.',
                'Choose a ready-made example to see how housings, lids, bases and Gridfinity interiors combine — then customize everything freely.',
              )}
            </p>
          </div>
          {!embedded && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-800"
              title={tr('Luk', 'Close')}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-200 bg-white/80 px-6 py-2.5">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab === 'Alle'
                ? PRESET_CATALOG.length
                : PRESET_CATALOG.filter((p) => p.category === tab).length;
            const active = category === tab;
            return (
              <button
                key={tab}
                onClick={() => setCategory(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {translatePresetCategory(tab, lang)} ({count})
              </button>
            );
          })}
        </div>

        {/* Preset Cards Grid */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 md:grid-cols-2">
          {filtered.map(({ entry, bom }) => {
            const d = entry.design;
            const fp = FOOTPRINTS[d.footprint];
            const isCurrent = d.id === activeDesignId;

            return (
              <div
                key={d.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-2xs transition hover:border-orange-400 hover:shadow-md ${
                  isCurrent ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-stone-200'
                }`}
              >
                <div>
                  {/* Top meta badges */}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-700">
                        {translatePresetCategory(entry.category, lang)}
                      </span>
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-bold text-stone-700">
                        {fp.shortLabel} · {fp.outerWidthMm}×{fp.outerDepthMm} mm
                      </span>
                    </div>

                    {/* Color palette dots */}
                    <div className="flex items-center gap-1" title={tr('Krop / Skuffe / Accent', 'Body / Drawer / Accent')}>
                      {[d.bodyColor, d.drawerColor, d.accentColor].map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border border-stone-300"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="text-sm font-bold text-stone-900">{d.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500">
                    {entry.tagline}
                  </p>

                  {/* Stack Architecture Pills */}
                  <div className="mt-3 rounded-lg border border-stone-100 bg-stone-50 p-2.5">
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      <Layers className="h-3 w-3" />
                      <span>
                        {tr(
                          `Opbygning (${d.modules.length} bodyer + top & bund)`,
                          `Stack (${d.modules.length} modules + top & base)`,
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600 ring-1 ring-stone-200">
                        {tr('Top:', 'Top:')} {getRoofMeta(d.roof, lang).shortName}
                      </span>
                      {d.modules.map((m) => (
                        <span
                          key={m.id}
                          className="rounded bg-stone-900 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                        >
                          {getBodyTypeMeta(m.type, lang).shortName}
                        </span>
                      ))}
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600 ring-1 ring-stone-200">
                        {tr('Bund:', 'Base:')} {getBaseMeta(d.base, lang).shortName}
                      </span>
                    </div>
                  </div>

                  {/* Interior Highlights */}
                  <ul className="mt-2.5 space-y-1 text-xs text-stone-600">
                    {entry.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Footer Stats + Load CTA */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <FileBox className="h-3.5 w-3.5 text-stone-400" />
                      {bom.uniqueFiles} STL
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Scale className="h-3.5 w-3.5 text-stone-400" />
                      {bom.totalGrams >= 1000
                        ? `${(bom.totalGrams / 1000).toFixed(2)} kg`
                        : `${bom.totalGrams} g`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-stone-400" />
                      {formatDurationDa(bom.totalMinutes, lang)}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      onSelectPreset(d.id);
                      onClose();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-orange-600 text-white hover:bg-orange-700'
                    }`}
                  >
                    {isCurrent ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{tr('Genindlæs', 'Reload')}</span>
                      </>
                    ) : (
                      <>
                        <span>{tr('Indlæs', 'Load')}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
