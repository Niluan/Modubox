import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Check,
  ClipboardList,
  Download,
  FolderHeart,
  FolderOpen,
  Globe,
  Grid3X3,
  PlayCircle,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  BODY_TYPE_META,
  FOOTPRINT_LIST,
  FOOTPRINTS,
  getBodyTypeMeta,
  getFilamentDryboxMaxSpools,
  getFootprintMeta,
  getModuleMaxBinU,
  getSplitDrawerCols,
  moduleSupportsGridfinity,
} from './data/specs';
import {
  PRESET_CATALOG,
  PRESET_DESIGNS,
  generateTemplateBins,
  getLocalizedPresets,
  makeId,
} from './data/presets';
import { buildBom, formatDurationDa } from './engine/bomEngine';
import { useI18n } from './i18n';
import {
  loadPublicCadLibrary,
  loadUserCadFile,
  type VerifiedCadEntry,
} from './engine/cadLibrary';
import { Viewport3D } from './components/Viewport3D';
import { StackSidebar } from './components/StackSidebar';
import { InteriorDesigner } from './components/InteriorDesigner';
import { PrintPlanView } from './components/PrintPlanView';
import { PresetGalleryModal } from './components/PresetGalleryModal';
import { NameplateStudioModal } from './components/NameplateStudioModal';
import { VIDEO_CLIPS, VideoClipsView } from './components/VideoClipsView';
import { GuideView } from './components/GuideView';
import { GridfinityStudioView } from './components/GridfinityStudioView';
import type {
  BaseType,
  BodyModule,
  BodyType,
  FootprintId,
  GridfinityBin,
  ModuBoxDesign,
  RoofType,
} from './types/modubox';

const STORAGE_DESIGN_KEY = 'modubox-studio-design-v1';
const STORAGE_SAVED_LIST_KEY = 'modubox-studio-saved-designs-v1';
const STORAGE_CHECKED_KEY = 'modubox-studio-checked-v1';
const STORAGE_CAD_KEY = 'modubox-studio-cad-verified-v1';

interface LocalSavedDesign {
  id: string;
  savedAt: string;
  design: ModuBoxDesign;
}

function encodeDesignForUrl(d: ModuBoxDesign): string {
  const bytes = new TextEncoder().encode(JSON.stringify(d));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeDesignFromUrl(encoded: string): ModuBoxDesign | null {
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as ModuBoxDesign;
    if (parsed && parsed.footprint && Array.isArray(parsed.modules)) {
      return parsed;
    }
  } catch {
    // ignore malformed shared URL
  }
  return null;
}

function loadSavedDesignsList(): LocalSavedDesign[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_LIST_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as LocalSavedDesign[];
      if (Array.isArray(arr)) return arr;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialDesign(): { design: ModuBoxDesign; fromShare: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const sharedParam = params.get('design');
    if (sharedParam) {
      const decoded = decodeDesignFromUrl(sharedParam);
      if (decoded) {
        return { design: decoded, fromShare: true };
      }
    }
  } catch {
    // ignore
  }
  try {
    const raw = localStorage.getItem(STORAGE_DESIGN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ModuBoxDesign;
      if (parsed && parsed.footprint && Array.isArray(parsed.modules)) {
        return { design: parsed, fromShare: false };
      }
    }
  } catch {
    // fallback to preset
  }
  return { design: structuredClone(PRESET_DESIGNS[0]), fromShare: false };
}

function loadRecord(key: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function clampBinsToGrid(
  bins: GridfinityBin[],
  cols: number,
  rows: number,
): GridfinityBin[] {
  const result: GridfinityBin[] = [];
  for (const bin of bins) {
    if (bin.x >= cols || bin.y >= rows) continue;
    const w = Math.min(bin.w, cols - bin.x);
    const d = Math.min(bin.d, rows - bin.y);
    if (w >= 1 && d >= 1) {
      result.push({ ...bin, w, d });
    }
  }
  return result;
}

type AppPage =
  | 'designer'
  | 'gridfinity'
  | 'printplan'
  | 'eksempler'
  | 'navneskilte'
  | 'videoer'
  | 'vejledning';

function parseHashRoute(): { page: AppPage; clipId: string } {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pagePart, subPart] = raw.split('/');
  const validPages: AppPage[] = [
    'designer',
    'gridfinity',
    'printplan',
    'eksempler',
    'navneskilte',
    'videoer',
    'vejledning',
  ];
  const page = validPages.includes(pagePart as AppPage)
    ? (pagePart as AppPage)
    : 'designer';
  const clipValid = VIDEO_CLIPS.some((c) => c.id === subPart);
  return {
    page,
    clipId: clipValid ? subPart : VIDEO_CLIPS[0].id,
  };
}

export function App() {
  const { lang, setLang, tr } = useI18n();
  const initialRoute = useMemo(parseHashRoute, []);
  const initialLoad = useMemo(loadInitialDesign, []);
  const [history, setHistory] = useState<{
    past: ModuBoxDesign[];
    present: ModuBoxDesign;
    future: ModuBoxDesign[];
  }>(() => ({
    past: [],
    present: initialLoad.design,
    future: [],
  }));
  const design = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const setDesign = (
    updater: ModuBoxDesign | ((prev: ModuBoxDesign) => ModuBoxDesign),
  ) => {
    setHistory((h) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: ModuBoxDesign) => ModuBoxDesign)(h.present)
          : updater;
      if (next === h.present) return h;
      return {
        past: [...h.past.slice(-39), h.present],
        present: next,
        future: [],
      };
    });
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future.slice(0, 39)],
      };
    });
  };

  const handleRedo = () => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past.slice(-39), h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  };

  const [savedDesigns, setSavedDesigns] = useState<LocalSavedDesign[]>(loadSavedDesignsList);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(
    initialLoad.fromShare
      ? tr('Delt ModuBox-design indlæst fra link!', 'Shared ModuBox design loaded from link!')
      : null,
  );
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(
    () => initialLoad.design.modules[0]?.id || null,
  );
  const [activePage, setActivePage] = useState<AppPage>(initialRoute.page);
  const [activeClipId, setActiveClipId] = useState<string>(initialRoute.clipId);
  const [gridfinityTargetKey, setGridfinityTargetKey] = useState<string | null>(null);
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>(() =>
    loadRecord(STORAGE_CHECKED_KEY),
  );
  const [verifiedCadKeys, setVerifiedCadKeys] = useState<Record<string, boolean>>(
    () => loadRecord(STORAGE_CAD_KEY),
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Keyboard shortcuts: Ctrl+Z (Undo) / Ctrl+Y or Ctrl+Shift+Z (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist local saved designs list strictly on user's own PC (localStorage)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_LIST_KEY, JSON.stringify(savedDesigns));
    } catch {
      // ignore quota errors
    }
  }, [savedDesigns]);

  const handleSaveToLocalLibrary = () => {
    const entry: LocalSavedDesign = {
      id: design.id || makeId('local'),
      savedAt: new Date().toLocaleString(lang === 'en' ? 'en-GB' : 'da-DK', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      design: structuredClone(design),
    };
    setSavedDesigns((prev) => {
      const filtered = prev.filter((item) => item.id !== entry.id);
      return [entry, ...filtered];
    });
    showToast(
      tr(
        `Gemt lokalt på din PC: "${design.name}"`,
        `Saved locally on your PC: "${design.name}"`,
      ),
    );
  };

  const handleSaveAsNewLocal = () => {
    const newId = makeId('local');
    const copy: ModuBoxDesign = { ...structuredClone(design), id: newId };
    setDesign(copy);
    const entry: LocalSavedDesign = {
      id: newId,
      savedAt: new Date().toLocaleString(lang === 'en' ? 'en-GB' : 'da-DK', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      design: copy,
    };
    setSavedDesigns((prev) => [entry, ...prev]);
    showToast(
      tr(
        `Gemt som nyt lokalt projekt: "${copy.name}"`,
        `Saved as new local project: "${copy.name}"`,
      ),
    );
  };

  const handleLoadLocalDesign = (entry: LocalSavedDesign) => {
    const clone = structuredClone(entry.design);
    setDesign(clone);
    setSelectedModuleId(clone.modules[0]?.id || null);
    setSavedDrawerOpen(false);
    setActivePage('designer');
    showToast(
      tr(
        `Indlæste "${clone.name}" fra din PC`,
        `Loaded "${clone.name}" from your PC`,
      ),
    );
  };

  const handleDeleteLocalDesign = (id: string) => {
    setSavedDesigns((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCopyShareLink = async () => {
    try {
      const encoded = encodeDesignForUrl(design);
      const base = `${window.location.origin}${window.location.pathname}`;
      const shareUrl = `${base}?design=${encoded}#designer`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(
          tr(
            'Delings-link kopieret! Send det til en ven eller gem som bogmærke.',
            'Share link copied! Send it to a friend or save as a bookmark.',
          ),
        );
      } else {
        window.prompt(
          tr('Kopiér dette link for at dele dit design:', 'Copy this link to share your design:'),
          shareUrl,
        );
      }
    } catch {
      showToast(
        tr(
          'Kunne ikke kopiere link til udklipsholderen.',
          'Could not copy link to clipboard.',
        ),
      );
    }
  };

  // Sync URL hash for effortless Back/Forward navigation & bookmarking each page/clip
  useEffect(() => {
    const targetHash =
      activePage === 'videoer' ? `#videoer/${activeClipId}` : `#${activePage}`;
    if (window.location.search.includes('design=')) {
      // Remove one-time ?design= query param after loading so future local edits persist cleanly
      window.history.replaceState(null, '', `${window.location.pathname}${targetHash}`);
    } else if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [activePage, activeClipId]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActivePage(parsed.page);
      setActiveClipId(parsed.clipId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const [cadLibrary, setCadLibrary] = useState<Record<string, VerifiedCadEntry>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load any verified FreeCAD STLs configured in /cad/manifest.json on startup
  useEffect(() => {
    let active = true;
    void loadPublicCadLibrary().then((loaded) => {
      if (active && Object.keys(loaded).length > 0) {
        setCadLibrary((prev) => ({ ...loaded, ...prev }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleUploadCadFiles = async (
    files: FileList,
    targetFilename?: string,
  ) => {
    const updates: Record<string, VerifiedCadEntry> = {};
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.name.toLowerCase().endsWith('.stl')) continue;
      try {
        const entry = await loadUserCadFile(
          f,
          files.length === 1 && targetFilename ? targetFilename : f.name,
        );
        updates[entry.filename] = entry;
      } catch {
        alert(
          tr(
            `Kunne ikke læse STL-filen "${f.name}". Tjek at den er en gyldig binær eller ASCII STL.`,
            `Could not read STL file "${f.name}". Check that it is a valid binary or ASCII STL.`,
          ),
        );
      }
    }
    if (Object.keys(updates).length > 0) {
      setCadLibrary((prev) => ({ ...prev, ...updates }));
    }
  };

  const handleRemoveCadEntry = (filename: string) => {
    setCadLibrary((prev) => {
      const next = { ...prev };
      const old = next[filename];
      if (old) {
        old.viewportGeometry.dispose();
        delete next[filename];
      }
      return next;
    });
  };

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DESIGN_KEY, JSON.stringify(design));
    } catch {
      // ignore quota errors
    }
  }, [design]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKED_KEY, JSON.stringify(checkedKeys));
    } catch {
      // ignore
    }
  }, [checkedKeys]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CAD_KEY, JSON.stringify(verifiedCadKeys));
    } catch {
      // ignore
    }
  }, [verifiedCadKeys]);

  const bom = useMemo(() => buildBom(design, lang), [design, lang]);

  const selectedModule = useMemo(
    () => design.modules.find((m) => m.id === selectedModuleId) || design.modules[0] || null,
    [design.modules, selectedModuleId],
  );

  const hasFilamentDrybox = design.modules.some((m) => m.type === 'filament-drybox');

  // Handlers
  const handleFootprintChange = (nextFp: FootprintId) => {
    const nextDryMax = getFilamentDryboxMaxSpools(nextFp);
    if (nextDryMax === 0 && design.modules.some((m) => m.type === 'filament-drybox')) {
      return; // Standard 1 kg filament spools (Ø200×67 mm) require L (2×) or XL (3×)!
    }
    const fp = FOOTPRINTS[nextFp];
    const [splitL, splitR] = getSplitDrawerCols(nextFp);
    setDesign((prev) => ({
      ...prev,
      footprint: nextFp,
      modules: prev.modules.map((m) => {
        if (m.type === 'filament-drybox') {
          return {
            ...m,
            subCount: nextDryMax,
          };
        }
        if (m.type === 'split-drawer') {
          return {
            ...m,
            bins: clampBinsToGrid(m.bins, splitL, fp.gridRows),
            secondaryBins: m.secondaryBins
              ? clampBinsToGrid(m.secondaryBins, splitR, fp.gridRows)
              : undefined,
          };
        }
        return {
          ...m,
          bins: clampBinsToGrid(m.bins, fp.gridCols, fp.gridRows),
          secondaryBins: m.secondaryBins
            ? clampBinsToGrid(m.secondaryBins, fp.gridCols, fp.gridRows)
            : undefined,
          tertiaryBins: m.tertiaryBins
            ? clampBinsToGrid(m.tertiaryBins, fp.gridCols, fp.gridRows)
            : undefined,
        };
      }),
    }));
  };

  const handleAddModule = (type: BodyType) => {
    const dryMax = type === 'filament-drybox' ? getFilamentDryboxMaxSpools(design.footprint) : 0;
    if (type === 'filament-drybox' && dryMax === 0) {
      return; // Physically cannot fit Ø200 mm 1 kg spool in S/M
    }
    const meta = getBodyTypeMeta(type, lang);
    const fp = FOOTPRINTS[design.footprint];
    const defaultH = meta.defaultHeightU;
    const maxU = getModuleMaxBinU(type, defaultH);
    const [splitL, splitR] = getSplitDrawerCols(design.footprint);

    const starterBins = !moduleSupportsGridfinity(type)
      ? []
      : type === 'split-drawer'
        ? generateTemplateBins('small-parts', splitL, fp.gridRows, Math.min(maxU, 6))
        : generateTemplateBins(
            type === 'sustainer' || type === 'tool-caddy'
              ? 'tools-and-screws'
              : 'small-parts',
            fp.gridCols,
            fp.gridRows,
            Math.min(maxU, type === 'triple-drawer' ? 3 : defaultH === 1 ? 4 : 6),
          );

    const newMod: BodyModule = {
      id: makeId('mod'),
      type,
      heightU: defaultH,
      label: `${meta.shortName.toUpperCase()} #${design.modules.length + 1}`,
      bins: starterBins,
      secondaryBins:
        type === 'double-drawer'
          ? generateTemplateBins('uniform-1x1', fp.gridCols, fp.gridRows, 4)
          : type === 'split-drawer'
            ? generateTemplateBins('uniform-1x1', splitR, fp.gridRows, Math.min(maxU, 6))
            : type === 'triple-drawer'
              ? generateTemplateBins('uniform-1x1', fp.gridCols, fp.gridRows, 3)
              : undefined,
      tertiaryBins:
        type === 'triple-drawer'
          ? generateTemplateBins('small-parts', fp.gridCols, fp.gridRows, 3)
          : undefined,
      subCount:
        type === 'filament-drybox'
          ? dryMax
          : type === 'tilt-bin' || type === 'cable-spool'
            ? 3
            : undefined,
      filamentFitting: type === 'filament-drybox' ? 'pc4-m10' : undefined,
      filamentRoller: type === 'filament-drybox' ? '608zz-rollers' : undefined,
      filamentHygrometer: type === 'filament-drybox' ? true : undefined,
    };

    setDesign((prev) => ({
      ...prev,
      modules: [newMod, ...prev.modules],
    }));
    setSelectedModuleId(newMod.id);
  };

  const handleUpdateModule = (updated: BodyModule) => {
    setDesign((prev) => ({
      ...prev,
      modules: prev.modules.map((m) => (m.id === updated.id ? updated : m)),
    }));
  };

  const handleMoveModule = (id: string, direction: 'up' | 'down') => {
    setDesign((prev) => {
      const idx = prev.modules.findIndex((m) => m.id === id);
      if (idx < 0) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.modules.length) return prev;
      const next = [...prev.modules];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, modules: next };
    });
  };

  const handleDuplicateModule = (id: string) => {
    const orig = design.modules.find((m) => m.id === id);
    if (!orig) return;
    const copy: BodyModule = {
      ...structuredClone(orig),
      id: makeId('mod'),
      label: `${orig.label || getBodyTypeMeta(orig.type, lang).shortName} (${tr('Kopi', 'Copy')})`,
      bins: orig.bins.map((b) => ({ ...b, id: makeId('bin') })),
      secondaryBins: orig.secondaryBins?.map((b) => ({ ...b, id: makeId('bin') })),
      tertiaryBins: orig.tertiaryBins?.map((b) => ({ ...b, id: makeId('bin') })),
    };
    setDesign((prev) => {
      const idx = prev.modules.findIndex((m) => m.id === id);
      const next = [...prev.modules];
      next.splice(idx + 1, 0, copy);
      return { ...prev, modules: next };
    });
    setSelectedModuleId(copy.id);
  };

  const handleDeleteModule = (id: string) => {
    if (design.modules.length <= 1) return;
    setDesign((prev) => {
      const next = prev.modules.filter((m) => m.id !== id);
      if (selectedModuleId === id) {
        setSelectedModuleId(next[0]?.id || null);
      }
      return { ...prev, modules: next };
    });
  };

  const handleChangeRoof = (roof: RoofType) => {
    setDesign((prev) => ({ ...prev, roof }));
  };

  const handleChangeBase = (base: BaseType) => {
    setDesign((prev) => ({ ...prev, base }));
  };

  const handleChangeColors = (patch: {
    bodyColor?: string;
    drawerColor?: string;
    accentColor?: string;
  }) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const handleLoadPreset = (presetId: string) => {
    const localized = getLocalizedPresets(lang).find((e) => e.design.id === presetId)?.design;
    const found = localized || PRESET_DESIGNS.find((p) => p.id === presetId);
    if (!found) return;
    const cloned = structuredClone(found);
    setDesign(cloned);
    setSelectedModuleId(cloned.modules[0]?.id || null);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(design, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${design.name.toLowerCase().replace(/[^a-z0-9æøå]+/gi, '-') || 'modubox'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ModuBoxDesign;
        if (parsed && parsed.footprint && Array.isArray(parsed.modules)) {
          setDesign(parsed);
          setSelectedModuleId(parsed.modules[0]?.id || null);
        }
      } catch {
        alert(
          tr(
            'Kunne ikke indlæse designfilen (ugyldig JSON).',
            'Could not load design file (invalid JSON).',
          ),
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-stone-100 text-stone-900">
      {/* Top Workbench Header */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 shadow-2xs">
        {/* Left: Brand & Design Name */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-orange-500 shadow-xs">
              <Box className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-stone-900">
                  ModuBox Studio
                </span>
                <span className="hidden rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline-block">
                  {tr('Gratis · Open CAD', 'Free · Open CAD')}
                </span>
              </div>
              <input
                type="text"
                value={design.name}
                onChange={(e) =>
                  setDesign((prev) => ({ ...prev, name: e.target.value }))
                }
                aria-label={tr('Designnavn', 'Design name')}
                className="w-40 bg-transparent text-[11px] font-medium text-stone-500 focus:text-stone-900 focus:outline-none sm:w-52"
              />
            </div>
          </div>

          <div className="hidden h-6 w-px bg-stone-200 md:block" />

          {/* Footprint Selector (always visible on both desktop & mobile!) */}
          <div className="flex items-center gap-0.5 rounded-lg bg-stone-100 p-0.5 sm:gap-1 sm:p-1">
            {FOOTPRINT_LIST.map((rawFp) => {
              const fp = getFootprintMeta(rawFp.id, lang);
              const active = design.footprint === fp.id;
              const lockedForDrybox =
                hasFilamentDrybox && getFilamentDryboxMaxSpools(fp.id) === 0;
              return (
                <button
                  key={fp.id}
                  disabled={lockedForDrybox}
                  onClick={() => handleFootprintChange(fp.id)}
                  title={
                    lockedForDrybox
                      ? tr(
                          `Ingen plads til standard 1 kg spole (Ø200×67 mm) i ${fp.id} (${fp.outerWidthMm}×${fp.outerDepthMm} mm) — brug L (2× 1 kg) eller XL (3× 1 kg)`,
                          `No room for standard 1 kg spool (Ø200×67 mm) in ${fp.id} (${fp.outerWidthMm}×${fp.outerDepthMm} mm) — use L (2× 1 kg) or XL (3× 1 kg)`,
                        )
                      : `${fp.label} — ${fp.description} (${fp.outerWidthMm}×${fp.outerDepthMm} mm)`
                  }
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-white text-stone-900 shadow-xs ring-1 ring-stone-200'
                      : lockedForDrybox
                        ? 'cursor-not-allowed text-stone-300'
                        : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {fp.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Undo/Redo + Local Saved Designs + Share Link + Unified Page Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto sm:gap-2">
          {/* Undo / Redo + Share Link + Local Projects + Language Switcher */}
          <div className="flex items-center gap-1">
            {/* DA / EN Language Switcher (auto-detected from browser language) */}
            <div
              className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100 p-0.5"
              title={tr(
                'Sprog (starter automatisk efter dit browsersprog)',
                'Language (auto-detected from your browser language)',
              )}
            >
              <Globe className="mx-1 hidden h-3.5 w-3.5 text-stone-500 sm:block" />
              <button
                type="button"
                onClick={() => setLang('da')}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                  lang === 'da'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                DA
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                  lang === 'en'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                EN
              </button>
            </div>

            <button
              onClick={handleUndo}
              disabled={!canUndo}
              className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-35"
              title={tr('Fortryd (Ctrl+Z)', 'Undo (Ctrl+Z)')}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleRedo}
              disabled={!canRedo}
              className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-35"
              title={tr('Gentag (Ctrl+Y)', 'Redo (Ctrl+Y)')}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-800"
              title={tr(
                'Kopiér delings-link til dette design (virker på GitHub Pages)',
                'Copy share link for this design (works on GitHub Pages)',
              )}
            >
              <Share2 className="h-3.5 w-3.5 text-orange-600" />
              <span className="hidden 2xl:inline">{tr('Del link', 'Share')}</span>
            </button>
            <button
              onClick={() => setSavedDrawerOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:bg-stone-100 hover:text-stone-900"
              title={tr(
                'Mine designs (gemmes kun lokalt på din egen PC)',
                'My designs (stored locally on your own PC only)',
              )}
            >
              <FolderHeart className="h-3.5 w-3.5 text-stone-600" />
              <span className="hidden xl:inline">
                {tr(`Mine (${savedDesigns.length})`, `Saved (${savedDesigns.length})`)}
              </span>
            </button>
            <button
              onClick={() => handleLoadPreset(PRESET_DESIGNS[0].id)}
              className="hidden rounded-lg border border-stone-200 bg-white p-1.5 text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 2xl:inline-flex"
              title={tr('Nulstil til standard værkstedskasse', 'Reset to default workshop case')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>

          <div className="hidden h-6 w-px bg-stone-200 sm:block" />

          {/* Dedicated Page Tabs — Every feature & video clip on its own clean page! */}
          <nav
            aria-label={tr('Hovednavigation', 'Main navigation')}
            className="flex items-center gap-1 rounded-xl bg-stone-100 p-1"
          >
            <button
              onClick={() => setActivePage('designer')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'designer'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <Box className="h-3.5 w-3.5 text-orange-600" />
              <span>3D Designer</span>
            </button>

            <button
              onClick={() => setActivePage('gridfinity')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'gridfinity'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5 text-orange-600" />
              <span>Gridfinity</span>
            </button>

            <button
              onClick={() => setActivePage('eksempler')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'eksempler'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-orange-600" />
              <span>
                {tr(`Eksempler (${PRESET_CATALOG.length})`, `Presets (${PRESET_CATALOG.length})`)}
              </span>
            </button>

            <button
              onClick={() => setActivePage('navneskilte')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'navneskilte'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <Tag className="h-3.5 w-3.5 text-orange-600" />
              <span>{tr('Navneskilte', 'Labels')}</span>
            </button>

            <button
              onClick={() => setActivePage('videoer')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'videoer'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5 text-orange-600" />
              <span>
                {tr(`Videoer (${VIDEO_CLIPS.length})`, `Videos (${VIDEO_CLIPS.length})`)}
              </span>
            </button>

            <button
              onClick={() => setActivePage('vejledning')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activePage === 'vejledning'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:bg-white/60 hover:text-stone-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-orange-600" />
              <span>{tr('Vejledning', 'Guide')}</span>
            </button>

            <button
              onClick={() => setActivePage('printplan')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activePage === 'printplan'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-stone-900 text-white hover:bg-orange-600'
              }`}
            >
              {activePage === 'printplan' ? (
                <ClipboardList className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{tr('Printplan & STL', 'Print Plan & STL')}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  activePage === 'printplan'
                    ? 'bg-white/20 text-white'
                    : 'bg-white/15 text-orange-200'
                }`}
              >
                {bom.uniqueFiles} {tr('filer', 'files')}
              </span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area — Dedicated Page Per Feature */}
      <main className="relative flex-1 overflow-hidden">
        {activePage === 'designer' && (
          <div className="grid h-full w-full grid-cols-1 lg:grid-cols-[308px_1fr_284px]">
            {/* Left: Stack Builder Sidebar */}
            <div className="hidden h-full overflow-hidden lg:block">
              <StackSidebar
                design={design}
                selectedModuleId={selectedModule?.id || null}
                onSelectModule={setSelectedModuleId}
                onAddModule={handleAddModule}
                onMoveModule={handleMoveModule}
                onDuplicateModule={handleDuplicateModule}
                onDeleteModule={handleDeleteModule}
                onChangeRoof={handleChangeRoof}
                onChangeBase={handleChangeBase}
                onChangeColors={handleChangeColors}
              />
            </div>

            {/* Center: Interactive 3D Viewport */}
            <div className="relative h-full min-h-[380px] overflow-hidden">
              <Viewport3D
                design={design}
                selectedModuleId={selectedModule?.id || null}
                onSelectModule={setSelectedModuleId}
                totalHeightMm={bom.stackHeightMm}
                totalWidthMm={bom.stackWidthMm}
                totalDepthMm={bom.stackDepthMm}
                totalGrams={bom.totalGrams}
                totalMinutesLabel={formatDurationDa(bom.totalMinutes, lang)}
                cadLibrary={cadLibrary}
              />
            </div>

            {/* Right: Selected Body Settings & Quick Jump to Gridfinity / Nameplates */}
            <div className="h-full overflow-hidden">
              <InteriorDesigner
                footprint={design.footprint}
                module={selectedModule}
                onUpdateModule={handleUpdateModule}
                onOpenGridfinity={(moduleId, tray = 'primary') => {
                  setGridfinityTargetKey(`${moduleId}:${tray}`);
                  setActivePage('gridfinity');
                }}
                onOpenNameplates={() => setActivePage('navneskilte')}
              />
            </div>
          </div>
        )}

        {activePage === 'gridfinity' && (
          <GridfinityStudioView
            key={gridfinityTargetKey || 'default'}
            design={design}
            initialTargetKey={gridfinityTargetKey}
            onUpdateModule={handleUpdateModule}
            onChangeFootprint={handleFootprintChange}
          />
        )}

        {activePage === 'printplan' && (
          <PrintPlanView
            design={design}
            bom={bom}
            checkedKeys={checkedKeys}
            verifiedCadKeys={verifiedCadKeys}
            cadLibrary={cadLibrary}
            onUploadCadFiles={handleUploadCadFiles}
            onRemoveCadEntry={handleRemoveCadEntry}
            onToggleChecked={(key) =>
              setCheckedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onToggleVerifiedCad={(key) =>
              setVerifiedCadKeys((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onResetChecklist={() => setCheckedKeys({})}
          />
        )}

        {activePage === 'eksempler' && (
          <PresetGalleryModal
            open
            embedded
            activeDesignId={design.id}
            onClose={() => setActivePage('designer')}
            onSelectPreset={(id) => {
              handleLoadPreset(id);
              setActivePage('designer');
            }}
          />
        )}

        {activePage === 'navneskilte' && (
          <NameplateStudioModal
            open
            embedded
            design={design}
            onClose={() => setActivePage('designer')}
          />
        )}

        {activePage === 'videoer' && (
          <VideoClipsView
            activeClipId={activeClipId}
            onSelectClip={setActiveClipId}
          />
        )}

        {activePage === 'vejledning' && <GuideView />}
      </main>

      {/* Local-Only Saved Designs Modal (strictly stored on user's own PC via localStorage + .JSON) */}
      {savedDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSavedDrawerOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  {tr(
                    'Mine gemte designs (kun lokalt på din PC)',
                    'My Saved Designs (Local on Your PC Only)',
                  )}
                </h2>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  {tr(
                    'Intet uploades til GitHub eller servere — dine projekter gemmes kun lokalt i din egen browser og som .JSON på din PC.',
                    'Nothing is uploaded to GitHub or any server — your projects are saved locally in your browser and as .JSON on your PC.',
                  )}
                </p>
              </div>
              <button
                onClick={() => setSavedDrawerOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-stone-200 bg-stone-50 px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleSaveToLocalLibrary}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-orange-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{tr('Gem nuværende lokalt', 'Save Current Locally')}</span>
                </button>
                <button
                  onClick={handleSaveAsNewLocal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <span>{tr('Gem som ny kopi', 'Save as New Copy')}</span>
                </button>
                <button
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  title={tr('Download JSON-fil til din harddisk', 'Download JSON file to your PC')}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{tr('.JSON til PC', '.JSON to PC')}</span>
                </button>
                <button
                  onClick={() => {
                    setSavedDrawerOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  title={tr('Åbn JSON-fil fra din harddisk', 'Open JSON file from your PC')}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>{tr('Åbn .JSON', 'Open .JSON')}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {savedDesigns.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-xs text-stone-500">
                  {lang === 'en' ? (
                    <>
                      No locally saved designs yet. Click <strong>Save Current Locally</strong> above to save <em>{design.name}</em> on your PC.
                    </>
                  ) : (
                    <>
                      Ingen lokalt gemte designs endnu. Klik på <strong>Gem nuværende lokalt</strong> ovenfor for at gemme <em>{design.name}</em> på din PC.
                    </>
                  )}
                </div>
              ) : (
                savedDesigns.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      entry.id === design.id
                        ? 'border-orange-300 bg-orange-50/50'
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {entry.design.footprint}
                        </span>
                        <span className="truncate text-xs font-bold text-stone-900">
                          {entry.design.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-500">
                        {entry.design.modules.length} {tr('moduler', 'modules')} · {tr('Gemt', 'Saved')} {entry.savedAt}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={() => handleLoadLocalDesign(entry)}
                        className="rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-600"
                      >
                        {tr('Åbn', 'Open')}
                      </button>
                      <button
                        onClick={() => handleDeleteLocalDesign(entry.id)}
                        className="rounded-lg border border-stone-200 p-1.5 text-stone-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        title={tr('Slet fra denne PC', 'Delete from this PC')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Floating Toast */}
      {toastMsg && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
