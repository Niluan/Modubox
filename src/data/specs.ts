import { getCurrentLang, type Lang } from '../i18n';
import type {
  BaseType,
  BatteryKind,
  BodyHeightU,
  BodyType,
  FilamentColor,
  FootprintId,
  FootprintSpec,
  GridfinityModuleKind,
  PrinterProfile,
  RoofType,
} from '../types/modubox';

export const GRIDFINITY_KIND_META: Record<
  GridfinityModuleKind,
  { name: string; shortName: string; badge: string; description: string }
> = {
  bin: {
    name: 'Standard Boks',
    shortName: 'Boks',
    badge: 'Boks',
    description: 'Klassisk Gridfinity-boks med skillerum, scoop og etiketkant',
  },
  'bit-holder': {
    name: '1/4" Hex Bit-holder',
    shortName: 'Bit-holder',
    badge: '1/4" Bits',
    description: 'Sekskantede 6,7 mm bit-huller (op til 16 bits pr. 1×1 felt)',
  },
  'driver-rack': {
    name: 'Værktøjs- & Borholder',
    shortName: 'Bor/Skruetr.',
    badge: 'Værktøj',
    description: 'Vertikale Ø12 mm huller til unbrako, skruetrækkere, file & bor',
  },
  'battery-holder': {
    name: 'Batteri-holder',
    shortName: 'Batterier',
    badge: 'Batteri',
    description: 'Præcise brønde til AA, AAA eller 18650 batterier',
  },
  'sd-usb-holder': {
    name: 'SD / MicroSD / USB-holder',
    shortName: 'SD & USB',
    badge: 'SD/USB',
    description: 'Slidser til SD-kort, MicroSD-kort og USB-A/USB-C sticks',
  },
  'caliper-tray': {
    name: 'Værktøjsvugge (U-ribber)',
    shortName: 'Vugge',
    badge: 'Vugge',
    description: 'Tværgående U-holdere til skydelære, knive, tænger & loddekolbe',
  },
  'parts-cup': {
    name: 'Plukke-skål (Front-åben)',
    shortName: 'Plukkeskål',
    badge: 'Pluk',
    description: 'Sænket front + dyb scoop til hurtig adgang til M3-skruer & inserts',
  },
};

export const BATTERY_SPECS: Record<
  BatteryKind,
  { label: string; diameterMm: number; spacingMm: number }
> = {
  AA: { label: 'AA (Ø14,8 mm)', diameterMm: 14.8, spacingMm: 17.5 },
  AAA: { label: 'AAA (Ø10,8 mm)', diameterMm: 10.8, spacingMm: 13.0 },
  '18650': { label: '18650 (Ø18,8 mm)', diameterMm: 18.8, spacingMm: 21.0 },
};

export const GRIDFINITY_PITCH = 42; // mm per Gridfinity unit
export const GRIDFINITY_BIN_CLEARANCE = 0.5; // mm standard bin tolerance
export const GRIDFINITY_UNIT_H = 7; // mm per vertical 'u'
export const WALL_THICKNESS = 4; // mm sturdy housing wall
export const DRAWER_WALL = 2.4; // mm drawer wall
export const STACK_LIP_H = 4; // mm interlocking stacking rim height

function makeFootprint(
  id: FootprintId,
  label: string,
  shortLabel: string,
  description: string,
  gridCols: number,
  gridRows: number,
): FootprintSpec {
  const innerWidthMm = gridCols * GRIDFINITY_PITCH + 1; // 0.5mm clearance each side
  const innerDepthMm = gridRows * GRIDFINITY_PITCH + 1;
  // Compact 3-part telescopic H-dovetail rail + zero-collision lock chamber architecture:
  // Width per side: 3.8mm housing wall (1.9mm track) + 2.2mm slide gap + 4.0mm drawer wall (1.9mm track) = +20mm total
  // Depth: 3.2mm back + 0.8mm gap + 2.2mm drawer back + 1.8mm partition + 8.6mm lock chamber (cam + catch) + 3.2mm face + 1.2mm reveal = +21mm total
  const outerWidthMm = innerWidthMm + 20;
  const outerDepthMm = innerDepthMm + 21;
  return {
    id,
    label,
    shortLabel,
    description,
    gridCols,
    gridRows,
    outerWidthMm,
    outerDepthMm,
    innerWidthMm,
    innerDepthMm,
  };
}

export const FOOTPRINTS: Record<FootprintId, FootprintSpec> = {
  S: makeFootprint(
    'S',
    'S — Kompakt (3×3)',
    'S · 3×3',
    'Passer på A1 Mini (180×180 mm)',
    3,
    3,
  ),
  M: makeFootprint(
    'M',
    'M — Medium (4×3)',
    'M · 4×3',
    'Alsidig værkstedskasse (220 mm+)',
    4,
    3,
  ),
  L: makeFootprint(
    'L',
    'L — Standard (5×4)',
    'L · 5×4',
    'Fuld 256×256 mm kasse (P1S/X1C/A1)',
    5,
    4,
  ),
  XL: makeFootprint(
    'XL',
    'XL — Bred (5×5)',
    'XL · 5×5',
    'Maksimal kapacitet på 256×256 mm',
    5,
    5,
  ),
};

export const FOOTPRINT_LIST: FootprintSpec[] = [
  FOOTPRINTS.S,
  FOOTPRINTS.M,
  FOOTPRINTS.L,
  FOOTPRINTS.XL,
];

/**
 * Column split for side-by-side split drawers (subtracting center divider allowance).
 * Returns [leftGridCols, rightGridCols] fitting cleanly inside the footprint!
 */
export function getSplitDrawerCols(footprint: FootprintId): [number, number] {
  switch (footprint) {
    case 'S':
      return [1, 1]; // 1+1 Gridfinity + center divider inside 3-col width
    case 'M':
      return [2, 1]; // 2+1 Gridfinity inside 4-col width
    case 'L':
    case 'XL':
      return [2, 2]; // 2+2 symmetrical Gridfinity inside 5-col width
  }
}

export function getSkadisHookPositionsX(footprint: FootprintId): number[] {
  // Exact 40.0 mm IKEA SKÅDIS horizontal slot pitch!
  switch (footprint) {
    case 'S':
      return [-40, 0, 40]; // 3 hooks (80 mm span inside 147 mm width)
    case 'M':
      return [-60, -20, 20, 60]; // 4 hooks (120 mm span inside 189 mm width)
    case 'L':
    case 'XL':
      return [-80, -40, 0, 40, 80]; // 5 hooks (160 mm span inside 231 mm width)
  }
}

export interface HeightSpec {
  u: BodyHeightU;
  label: string;
  outerHeightMm: number;
  innerClearanceMm: number;
  maxGridfinityU: number;
}

export const HEIGHT_SPECS: Record<BodyHeightU, HeightSpec> = {
  1: {
    u: 1,
    label: '1U Lav (48 mm)',
    outerHeightMm: 48,
    innerClearanceMm: 34,
    maxGridfinityU: 4,
  },
  2: {
    u: 2,
    label: '2U Standard (76 mm)',
    outerHeightMm: 76,
    innerClearanceMm: 62,
    maxGridfinityU: 8,
  },
  3: {
    u: 3,
    label: '3U Dyb (111 mm)',
    outerHeightMm: 111,
    innerClearanceMm: 97,
    maxGridfinityU: 12,
  },
  4: {
    u: 4,
    label: '4U Ekstra dyb (146 mm)',
    outerHeightMm: 146,
    innerClearanceMm: 132,
    maxGridfinityU: 16,
  },
};

export interface FilamentDryboxLayoutSpec {
  wallT: number;
  innerW: number;
  innerD: number;
  /** Maximum number of standard 1 kg (Ø200 × 67 mm) spools that physically fit: S=0, M=0, L=2 (sideways), XL=3 */
  maxSpools: number;
  /** True on L (231×190 mm) where Ø200 mm spools stand sideways (along X) with 2 bays front/back along Z */
  isSideways: boolean;
  /** Always standard 1 kg filament spool diameter (Ø200 mm — Bambu Lab, Prusament, Sunlu, eSUN, etc.) */
  maxSpoolDiameterMm: number;
  /** Standard 1 kg filament spool width (67 mm) */
  spoolWidthMm: number;
  /** Fixed 1 kg bay pitch */
  bayWidthMm: number;
  /** Exact cut length for EACH per-spool Jem & Fix Ø16 mm alu tube (varenr. 9032127 -> 72 mm pr. spole, 13 rør pr. 100 cm!) */
  alu16CutLengthMm: number;
  /** Center-to-center bay pitch for standardized 1 kg bays (75.14 mm) */
  bayPitchMm: number;
  /** Clear bay width between 5.6 mm intermediate U-cradle towers (69.5 mm -> fits 67-68 mm 1 kg spools!) */
  clearBayWidthMm: number;
  silicaBedH: number;
  axleY: number;
  /** 608ZZ bottom roller bearing center Y (22 mm) & offset (±52 mm) so Ø200 mm spool sits at exact y=120.07 mm! */
  bearingY: number;
  bearingZ: number;
  bodyH: number;
  lidH: number;
  totalH: number;
  recommendedSpools: number;
}

/**
 * Exact physical capacity for standard 1 kg filament spools (Ø200 × 67 mm):
 *  - S (147×148 mm): 0 spools (both sides < 200 mm)
 *  - M (189×148 mm): 0 spools (both sides < 200 mm)
 *  - L (231×190 mm): 2 spools (sideways: Ø200 mm fits inside 223.8 mm width, 2×67 mm fits inside 182.8 mm depth!)
 *  - XL (231×232 mm): 3 spools (Ø200 mm fits inside 224.8 mm depth, 3×67 mm fits inside 223.8 mm width!)
 */
export function getFilamentDryboxMaxSpools(footprint: FootprintId): number {
  if (footprint === 'XL') return 3;
  if (footprint === 'L') return 2;
  return 0;
}

/**
 * Tight, zero-waste internal dimensions for the Airtight Filament Drybox —
 * ALWAYS sized strictly for standard 1 kg filament spools (Ø200 × 67 mm) on L (2×) or XL (3×):
 *  - Airtight 3.6 mm lower walls + 45° stepped 6.6 mm top TPU gasket rim (0 supports!)
 *  - Default AMS-style 608ZZ bottom roller bearings (lift spools straight out!) OR per-bay 72 mm Jem & Fix Ø16 mm alu tubes!
 *  - Dedicated 12 mm bottom silica-gel desiccant chamber with perforated snap-in lids (1.6 mm slots -> 0 beads fall out!)
 */
export function getFilamentDryboxSpec(
  footprint: FootprintId = 'XL',
): FilamentDryboxLayoutSpec {
  const effectiveFp: FootprintId = footprint === 'L' ? 'L' : 'XL';
  const fp = FOOTPRINTS[effectiveFp];
  const isSideways = effectiveFp === 'L';
  const maxSpools = getFilamentDryboxMaxSpools(footprint);
  const wallT = 3.6; // Airtight 3.6 mm lower wall -> 45° widens to 6.6 mm top TPU gasket rim!
  const innerW = Number((fp.outerWidthMm - wallT * 2).toFixed(1)); // 223.8 mm on both L & XL
  const innerD = Number((fp.outerDepthMm - wallT * 2).toFixed(1)); // 182.8 mm on L, 224.8 mm on XL
  const maxSpoolDiameterMm = 200; // Always standard 1 kg spool (Ø200 mm)
  const spoolWidthMm = 67; // Always standard 1 kg spool (67 mm wide)
  const bayPitchMm = 75.14; // Standardized 1 kg bay pitch (clear bay = 69.5 mm)
  const clearBayWidthMm = 69.5;
  const bayWidthMm = bayPitchMm;
  const floorT = 5.8;
  const silicaBedH = 12.0; // Dedicated bottom desiccant bead chamber
  const bottomClear = 2.2;
  const topClear = 4.0;
  const axleY = Math.round(floorT + silicaBedH + bottomClear + maxSpoolDiameterMm / 2); // 120 mm
  const bodyH = Math.round(axleY + maxSpoolDiameterMm / 2 + topClear); // 224 mm (< 256 mm P2S Z!)
  const lidH = 8;
  return {
    wallT,
    innerW,
    innerD,
    maxSpools,
    isSideways,
    maxSpoolDiameterMm,
    spoolWidthMm,
    bayWidthMm,
    bayPitchMm,
    clearBayWidthMm,
    silicaBedH,
    axleY,
    bearingY: 22.0,
    bearingZ: 52.0,
    alu16CutLengthMm: 72,
    bodyH,
    lidH,
    totalH: bodyH + lidH, // 232 mm
    recommendedSpools: maxSpools || 3,
  };
}

export function getModuleOuterHeightMm(
  type: BodyType,
  heightU: BodyHeightU,
  footprint: FootprintId = 'XL',
): number {
  switch (type) {
    case 'double-drawer':
      return 88;
    case 'triple-drawer':
      return 112; // Three ultra-slim 30mm micro-drawers inside one rigid housing
    case 'tilt-bin':
      return 84;
    case 'cable-spool':
      return 86;
    case 'filament-drybox':
      return getFilamentDryboxSpec(footprint).totalH;
    case 'open-tray':
      return 32;
    case 'organizer-case':
      return heightU === 1 ? 52 : 80;
    default:
      return HEIGHT_SPECS[heightU].outerHeightMm;
  }
}

export function getModuleMaxBinU(type: BodyType, heightU: BodyHeightU): number {
  switch (type) {
    case 'double-drawer':
      return 4;
    case 'triple-drawer':
      return 3; // 3u = 21 mm micro bins
    case 'open-tray':
      return 6;
    case 'organizer-case':
      return heightU === 1 ? 5 : 9;
    case 'tool-caddy':
      return heightU === 2 ? 8 : 12;
    case 'tilt-bin':
    case 'cable-spool':
    case 'filament-drybox':
      return 0; // Uses built-in mechanical interior instead of Gridfinity bins
    default:
      return HEIGHT_SPECS[heightU].maxGridfinityU;
  }
}

export function moduleSupportsGridfinity(type: BodyType): boolean {
  return type !== 'tilt-bin' && type !== 'cable-spool' && type !== 'filament-drybox';
}

export function getAllowedHeights(type: BodyType): BodyHeightU[] {
  switch (type) {
    case 'drawer':
      return [1, 2, 3];
    case 'split-drawer':
      return [1, 2];
    case 'sustainer':
      return [1, 2, 3, 4];
    case 'organizer-case':
      return [1, 2];
    case 'tool-caddy':
      return [2, 3];
    case 'double-drawer':
    case 'tilt-bin':
    case 'cable-spool':
    case 'filament-drybox':
      return [2];
    case 'triple-drawer':
      return [3];
    case 'open-tray':
      return [1];
  }
}

export type BodyGroup = 'drawers' | 'cases' | 'specialty';

export const BODY_TYPE_META: Record<
  BodyType,
  {
    name: string;
    shortName: string;
    subLabel: string;
    description: string;
    defaultHeightU: BodyHeightU;
    group: BodyGroup;
  }
> = {
  drawer: {
    name: 'Skuffe-body',
    shortName: 'Skuffe',
    subLabel: '1U–3U · 1 skuffe',
    description: 'Klassisk udtræksskuffe med C-skinner, 90° drejelås og Gridfinity-bund',
    defaultHeightU: 2,
    group: 'drawers',
  },
  'double-drawer': {
    name: 'Dobbelt lav skuffe',
    shortName: '2× Skuffe',
    subLabel: '2×1U ovenpå',
    description: 'To lave 1U-skuffer over hinanden med hver sin drejelås og indmad',
    defaultHeightU: 2,
    group: 'drawers',
  },
  'split-drawer': {
    name: 'Side-om-side skuffe',
    shortName: 'Split-skuffe',
    subLabel: 'Venstre + Højre',
    description: 'To uafhængige skuffer ved siden af hinanden med midtervæg og 2 drejelåse',
    defaultHeightU: 2,
    group: 'drawers',
  },
  'triple-drawer': {
    name: '3× Micro-skuffer',
    shortName: '3× Micro',
    subLabel: '3× 21mm skuffer',
    description: 'Tre slanke smådels-skuffer i ét hus til bor, SMD, O-ringe og skruer',
    defaultHeightU: 3,
    group: 'drawers',
  },
  sustainer: {
    name: 'Dyb værktøjskasse',
    shortName: 'Værktøjskasse',
    subLabel: '1U–4U dyb kasse',
    description: 'Åben værktøjskasse med Gridfinity-bund til el-værktøj og større dele',
    defaultHeightU: 2,
    group: 'cases',
  },
  'organizer-case': {
    name: 'Sortimentskasse (Hængslet låg)',
    shortName: 'Sortiment',
    subLabel: 'Spildsikker m. låg',
    description: 'Kasse med solidt hængslet låg i kassens farve & front-hasper, så skruer aldrig blander sig',
    defaultHeightU: 1,
    group: 'cases',
  },
  'open-tray': {
    name: 'Åben værktøjsbakke',
    shortName: 'Bakke',
    subLabel: 'Lav hurtig-bakke',
    description: 'Lav stabelbar bakke med Gridfinity-bund til dele under samling',
    defaultHeightU: 1,
    group: 'cases',
  },
  'tilt-bin': {
    name: 'Vippe-skuffe (Tilt-Bin)',
    shortName: 'Vippe-rum',
    subLabel: '42° vippefront',
    description: 'Vippende front-beholder på bundhængsler til rawlplugs, kabelsko & bolte',
    defaultHeightU: 2,
    group: 'specialty',
  },
  'tool-caddy': {
    name: 'Værktøjs-Caddy',
    shortName: 'Caddy',
    subLabel: 'Greb + sidestativer',
    description: 'Bærbar åben caddy med midtergreb, værktøjshuller i kanten og Gridfinity-bund',
    defaultHeightU: 2,
    group: 'specialty',
  },
  'cable-spool': {
    name: 'Kabel- & Spole-dispenser',
    shortName: 'Spole-boks',
    subLabel: 'Aksel + udgange',
    description: 'Dispenser med aftagelig spoleaksel og front-udgange til ledning, tin & tape',
    defaultHeightU: 2,
    group: 'specialty',
  },
  'filament-drybox': {
    name: '3D-Print Filament Drybox (3× 1 kg)',
    shortName: 'Filament-boks',
    subLabel: 'Tæt + PC4-M10',
    description: 'Lufttæt stående boks til 3× 1 kg filamentruller (XL) m. TPU-pakning, PC4-M10 koblinger, Ø28 mm aksel & hygrometer',
    defaultHeightU: 2,
    group: 'specialty',
  },
};

export const ROOF_META: Record<
  RoofType,
  { name: string; shortName: string; description: string; heightMm: number; hasHandle: boolean }
> = {
  'handle-lid': {
    name: 'Kun håndtag (Top-låg)',
    shortName: 'Kun håndtag',
    description: 'Slankt 10 mm top-låg med centreret bærehåndtag (2× M3×16 skruer) — klikkes på med samme låsesystem',
    heightMm: 10,
    hasHandle: true,
  },
  'gridfinity-roof': {
    name: 'Håndtag + Gridfinity-tag',
    shortName: 'Håndtag + GF',
    description: 'Slankt 14 mm top-låg med centreret bærehåndtag og integreret Gridfinity-gitter',
    heightMm: 14,
    hasHandle: true,
  },
  'gridfinity-only-lid': {
    name: 'Kun Gridfinity-tag',
    shortName: 'Kun Gridfinity',
    description: 'Lavprofil 14 mm Gridfinity-top uden håndtag — hele topfladen klar til bokse',
    heightMm: 14,
    hasHandle: false,
  },
  'catch-tray-lid': {
    name: 'Skål (Midlertidig opbevaring)',
    shortName: 'Skål',
    description: 'Dyb, skråt afrundet arbejdsskål til skruer, møtrikker og dele mens du arbejder',
    heightMm: 24,
    hasHandle: false,
  },
  'worktop-lid': {
    name: 'Arbejdsplade-låg',
    shortName: 'Arb.plade',
    description: 'Slankt forsænket arbejds-/skæreflade med rille til smådele & lineal',
    heightMm: 14,
    hasHandle: false,
  },
  'bit-organizer-lid': {
    name: 'Bit- & Værktøjs-låg',
    shortName: 'Bit-låg',
    description: 'Integrerede 1/4" hex bit-holdere + delebakke + centreret bærehåndtag',
    heightMm: 14,
    hasHandle: true,
  },
  'flat-lid': {
    name: 'Fladt stabel-låg',
    shortName: 'Fladt låg',
    description: 'Slankt 10 mm låg uden håndtag til reoler og værkstedsvogne',
    heightMm: 10,
    hasHandle: false,
  },
  'no-lid': {
    name: 'Intet ekstra top-låg',
    shortName: 'Ingen top',
    description: 'Ingen ekstra top — ideel når øverste kasse er Sortimentskasse (eget klart låg), Caddy eller Åben bakke',
    heightMm: 0,
    hasHandle: false,
  },
};

export const BASE_META: Record<
  BaseType,
  { name: string; shortName: string; description: string; heightMm: number }
> = {
  'standard-feet': {
    name: 'Standard bund med fødder',
    shortName: 'Fødder',
    description: 'Stabil bundplade med 4 kraftige hjørnefødder',
    heightMm: 10,
  },
  'gridfinity-dock': {
    name: 'Gridfinity bund-dock',
    shortName: 'GF-Dock',
    description: 'Klikkes direkte ned i en Gridfinity-bordplade',
    heightMm: 10,
  },
  'pegboard-base': {
    name: 'Vægbeslag (Klik-vægskinne)',
    shortName: 'Vægbeslag',
    description: 'Klik-på væg-dock + 45° French-Cleat vægskinne — klik kasser direkte af/på væggen!',
    heightMm: 12,
  },
  'skadis-base': {
    name: 'IKEA SKÅDIS (Klik-beslag)',
    shortName: 'IKEA SKÅDIS',
    description: 'Klik-på SKÅDIS-dock med eksakt 40 mm raster og løse PETG klik-kroge (0 supports, 0 lim!)',
    heightMm: 12,
  },
  'caster-base': {
    name: 'Rullevogn-bund (Hjul)',
    shortName: 'Hjulbase',
    description: 'Forstærket rullebase med 4 hjul/ruller til tunge værkstedstakke',
    heightMm: 28,
  },
};

export const FILAMENT_COLORS: FilamentColor[] = [
  { id: 'light-grey', name: 'Lysegrå', hex: '#d8dad7' },
  { id: 'warm-white', name: 'Hvid', hex: '#f1f0ec' },
  { id: 'slate-grey', name: 'Grå', hex: '#525860' },
  { id: 'matte-black', name: 'Sort', hex: '#23262a' },
  { id: 'signal-orange', name: 'Orange', hex: '#ea580c' },
  { id: 'cobalt-blue', name: 'Blå', hex: '#2563eb' },
  { id: 'sage-green', name: 'Grøn', hex: '#4d7c5f' },
  { id: 'mustard', name: 'Gul', hex: '#d97706' },
  { id: 'crimson', name: 'Rød', hex: '#dc2626' },
];

export function getColorName(hex: string, lang?: Lang): string {
  const isEn = (lang ?? getCurrentLang()) === 'en';
  const clean = hex.trim().toLowerCase();

  const enById: Record<string, string> = {
    'light-grey': 'Light Grey',
    'warm-white': 'White',
    'slate-grey': 'Grey',
    'matte-black': 'Black',
    'signal-orange': 'Orange',
    'cobalt-blue': 'Blue',
    'sage-green': 'Green',
    mustard: 'Yellow',
    crimson: 'Red',
  };

  const match = FILAMENT_COLORS.find((c) => c.hex.toLowerCase() === clean);
  if (match) return isEn ? enById[match.id] || match.name : match.name;

  // Parse hex -> HSL so any arbitrary color always gets a clean standard name (never raw HEX)
  const m = /^#?([0-9a-f]{6})$/i.exec(clean);
  if (!m) return isEn ? 'Grey' : 'Grå';
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (s < 0.14) {
    if (l < 0.22) return isEn ? 'Black' : 'Sort';
    if (l < 0.42) return isEn ? 'Grey' : 'Grå';
    if (l < 0.88) return isEn ? 'Light Grey' : 'Lysegrå';
    return isEn ? 'White' : 'Hvid';
  }

  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;

  if (h < 15 || h >= 345) return l > 0.72 ? 'Pink' : isEn ? 'Red' : 'Rød';
  if (h < 42) return l < 0.34 ? (isEn ? 'Brown' : 'Brun') : 'Orange';
  if (h < 68) return isEn ? 'Yellow' : 'Gul';
  if (h < 162) return isEn ? 'Green' : 'Grøn';
  if (h < 198) return isEn ? 'Teal' : 'Turkis';
  if (h < 258) return isEn ? 'Blue' : 'Blå';
  if (h < 305) return isEn ? 'Purple' : 'Lilla';
  return 'Pink';
}

export function getFilamentColors(lang?: Lang): FilamentColor[] {
  const effectiveLang = lang ?? getCurrentLang();
  return FILAMENT_COLORS.map((c) => ({
    ...c,
    name: getColorName(c.hex, effectiveLang),
  }));
}

export function getFootprintMeta(fpId: FootprintId, lang?: Lang): FootprintSpec {
  const base = FOOTPRINTS[fpId];
  if ((lang ?? getCurrentLang()) !== 'en') return base;
  const enMap: Record<FootprintId, { label: string; description: string }> = {
    S: { label: 'S — Compact (3×3)', description: 'Fits A1 Mini (180×180 mm)' },
    M: { label: 'M — Medium (4×3)', description: 'Versatile workshop case (220 mm+)' },
    L: { label: 'L — Standard (5×4)', description: 'Full 256×256 mm case (P2S/P1S/X1C/A1)' },
    XL: { label: 'XL — Wide (5×5)', description: 'Maximum 256×256 mm capacity (5×5 Gridfinity)' },
  };
  return { ...base, ...enMap[fpId] };
}

export function getGridfinityKindMeta(kind: GridfinityModuleKind, lang?: Lang) {
  const base = GRIDFINITY_KIND_META[kind];
  if ((lang ?? getCurrentLang()) !== 'en') return base;
  const enMap: Record<
    GridfinityModuleKind,
    { name: string; shortName: string; badge: string; description: string }
  > = {
    bin: {
      name: 'Standard Bin',
      shortName: 'Bin',
      badge: 'Bin',
      description: 'Classic Gridfinity bin with dividers, finger scoop & label lip',
    },
    'bit-holder': {
      name: '1/4" Hex Bit Holder',
      shortName: 'Bit Holder',
      badge: '1/4" Bits',
      description: 'Hexagonal 6.7 mm bit sockets (up to 16 bits per 1×1 unit)',
    },
    'driver-rack': {
      name: 'Tool & Drill Holder',
      shortName: 'Drivers/Drills',
      badge: 'Tools',
      description: 'Vertical Ø12 mm holes for hex keys, screwdrivers, files & drill bits',
    },
    'battery-holder': {
      name: 'Battery Holder',
      shortName: 'Batteries',
      badge: 'Battery',
      description: 'Precision wells for AA, AAA or 18650 batteries',
    },
    'sd-usb-holder': {
      name: 'SD / MicroSD / USB Holder',
      shortName: 'SD & USB',
      badge: 'SD/USB',
      description: 'Dedicated slots for SD cards, MicroSD cards and USB-A/USB-C drives',
    },
    'caliper-tray': {
      name: 'Tool Cradle (U-Ribs)',
      shortName: 'Cradle',
      badge: 'Cradle',
      description: 'Cross U-ribs for calipers, knives, pliers & soldering irons',
    },
    'parts-cup': {
      name: 'Parts Scoop Cup (Open Front)',
      shortName: 'Parts Cup',
      badge: 'Scoop',
      description: 'Lowered front + deep scoop for fast access to M3 screws & inserts',
    },
  };
  return enMap[kind];
}

export function getBodyTypeMeta(type: BodyType, lang?: Lang) {
  const base = BODY_TYPE_META[type];
  if ((lang ?? getCurrentLang()) !== 'en') return base;
  const enMap: Record<
    BodyType,
    { name: string; shortName: string; subLabel: string; description: string }
  > = {
    drawer: {
      name: 'Drawer Module',
      shortName: 'Drawer',
      subLabel: '1U–3U · 1 drawer',
      description: 'Classic slide-out drawer with telescopic rails, 90° push-turn lock & Gridfinity base',
    },
    'double-drawer': {
      name: 'Double Shallow Drawer',
      shortName: '2× Drawer',
      subLabel: '2×1U stacked',
      description: 'Two shallow 1U drawers stacked vertically, each with its own lock & interior',
    },
    'split-drawer': {
      name: 'Side-by-Side Drawer',
      shortName: 'Split Drawer',
      subLabel: 'Left + Right',
      description: 'Two independent drawers side-by-side with center divider and 2 rotary locks',
    },
    'triple-drawer': {
      name: '3× Micro Drawers',
      shortName: '3× Micro',
      subLabel: '3× 21mm drawers',
      description: 'Three slim small-parts drawers in one housing for drills, SMD, O-rings & screws',
    },
    sustainer: {
      name: 'Deep Tool Case',
      shortName: 'Tool Case',
      subLabel: '1U–4U deep box',
      description: 'Open tool case with Gridfinity floor for power tools and bulky gear',
    },
    'organizer-case': {
      name: 'Organizer Case (Hinged Lid)',
      shortName: 'Organizer',
      subLabel: 'Spill-proof lid',
      description: 'Case with solid color-matched hinged lid & front clasps so screws never mix',
    },
    'open-tray': {
      name: 'Open Tool Tray',
      shortName: 'Tray',
      subLabel: 'Low quick-tray',
      description: 'Low stackable tray with Gridfinity floor for parts during assembly',
    },
    'tilt-bin': {
      name: 'Tilt-Bin Drawer',
      shortName: 'Tilt-Bin',
      subLabel: '42° tilt front',
      description: 'Front-tilting dispenser bin on bottom hinges for anchors, terminals & bolts',
    },
    'tool-caddy': {
      name: 'Tool Caddy',
      shortName: 'Caddy',
      subLabel: 'Handle + side racks',
      description: 'Portable open caddy with center handle, rim tool holes & Gridfinity floor',
    },
    'cable-spool': {
      name: 'Cable & Spool Dispenser',
      shortName: 'Spool Box',
      subLabel: 'Axle + outlets',
      description: 'Dispenser with removable spool axle and front pass-throughs for wire, solder & tape',
    },
    'filament-drybox': {
      name: '3D-Print Filament Drybox (1 kg)',
      shortName: 'Filament Box',
      subLabel: 'Airtight + PC4-M10',
      description: 'Airtight drybox for standard 1 kg spools (2× in L / 3× in XL) with TPU gasket, PC4-M10, 608ZZ/Ø16 alu & hygrometer',
    },
  };
  return { ...base, ...enMap[type] };
}

export function getRoofMeta(roof: RoofType, lang?: Lang) {
  const base = ROOF_META[roof];
  if ((lang ?? getCurrentLang()) !== 'en') return base;
  const enMap: Record<RoofType, { name: string; shortName: string; description: string }> = {
    'handle-lid': {
      name: 'Handle Only (Top Lid)',
      shortName: 'Handle Only',
      description: 'Slim 10 mm top lid with centered carry handle (2× M3×16 screws) — snaps onto the same lock system',
    },
    'gridfinity-roof': {
      name: 'Handle + Gridfinity Roof',
      shortName: 'Handle + GF',
      description: 'Slim 14 mm top lid with centered carry handle and integrated Gridfinity grid',
    },
    'gridfinity-only-lid': {
      name: 'Gridfinity Roof Only',
      shortName: 'Gridfinity Only',
      description: 'Low-profile 14 mm Gridfinity top without handle — full top area ready for bins',
    },
    'catch-tray-lid': {
      name: 'Catch Tray (Temp Storage)',
      shortName: 'Catch Tray',
      description: 'Deep, beveled work tray for screws, nuts and parts while working',
    },
    'worktop-lid': {
      name: 'Worktop Lid',
      shortName: 'Worktop',
      description: 'Slim recessed work/cutting surface with groove for small parts & ruler',
    },
    'bit-organizer-lid': {
      name: 'Bit & Tool Lid',
      shortName: 'Bit Lid',
      description: 'Integrated 1/4" hex bit holders + parts tray + centered carry handle',
    },
    'flat-lid': {
      name: 'Flat Stack Lid',
      shortName: 'Flat Lid',
      description: 'Slim 10 mm flat lid without handle for shelves and tool carts',
    },
    'no-lid': {
      name: 'No Extra Top Lid',
      shortName: 'No Lid',
      description: 'No extra top — ideal when the top module is an Organizer Case, Caddy or Open Tray',
    },
  };
  return { ...base, ...enMap[roof] };
}

export function getBaseMeta(baseType: BaseType, lang?: Lang) {
  const base = BASE_META[baseType];
  if ((lang ?? getCurrentLang()) !== 'en') return base;
  const enMap: Record<BaseType, { name: string; shortName: string; description: string }> = {
    'standard-feet': {
      name: 'Standard Base with Feet',
      shortName: 'Feet',
      description: 'Stable baseplate with 4 sturdy corner feet',
    },
    'gridfinity-dock': {
      name: 'Gridfinity Base Dock',
      shortName: 'GF Dock',
      description: 'Snaps directly into a desktop Gridfinity baseplate',
    },
    'pegboard-base': {
      name: 'Wall Mount (Snap Cleat Rail)',
      shortName: 'Wall Mount',
      description: 'Snap-on wall dock + 45° French-Cleat wall rail — click boxes on/off the wall!',
    },
    'skadis-base': {
      name: 'IKEA SKÅDIS (Snap Bracket)',
      shortName: 'IKEA SKÅDIS',
      description: 'Snap-on SKÅDIS dock with exact 40 mm pitch & separate PETG hooks (0 supports, 0 glue!)',
    },
    'caster-base': {
      name: 'Caster Base (Wheels)',
      shortName: 'Casters',
      description: 'Reinforced rolling base with 4 wheels/casters for heavy workshop stacks',
    },
  };
  return { ...base, ...enMap[baseType] };
}

export function getPrinterProfiles(lang?: Lang): PrinterProfile[] {
  if ((lang ?? getCurrentLang()) !== 'en') return PRINTER_PROFILES;
  return PRINTER_PROFILES.map((p) =>
    p.id === 'large-300' ? { ...p, name: 'Voron / Large Format (300×300)' } : p,
  );
}

export const PRINTER_PROFILES: PrinterProfile[] = [
  { id: 'bambu-p2s', name: 'Bambu Lab P2S (256×256)', bedX: 256, bedY: 256, bedZ: 256 },
  { id: 'bambu-256', name: 'Bambu P1S / X1C / A1 (256×256)', bedX: 256, bedY: 256, bedZ: 256 },
  { id: 'a1-mini', name: 'Bambu A1 Mini (180×180)', bedX: 180, bedY: 180, bedZ: 180 },
  { id: 'standard-220', name: 'Prusa / Ender (220×220)', bedX: 220, bedY: 220, bedZ: 250 },
  { id: 'large-300', name: 'Voron / Storformat (300×300)', bedX: 300, bedY: 300, bedZ: 300 },
  { id: 'bambu-h2d', name: 'Bambu Lab H2D (350×320)', bedX: 350, bedY: 320, bedZ: 325 },
];
