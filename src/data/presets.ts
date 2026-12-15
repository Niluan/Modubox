import { getCurrentLang, type Lang } from '../i18n';
import type { GridfinityBin, ModuBoxDesign } from '../types/modubox';

let uidCounter = 100;
export function makeId(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface PresetEntry {
  category: 'Værksted' | 'Elektronik' | '3D-Print' | 'Special' | 'Kompakt';
  tagline: string;
  highlights: string[];
  design: ModuBoxDesign;
}

export const PRESET_CATALOG: PresetEntry[] = [
  {
    category: 'Værksted',
    tagline: 'Klassisk 3-etagers modulær værkstedskasse med skruer, håndværktøj og el-værktøj.',
    highlights: ['M3–M6 skruer & bits', 'Skydelære, tænger & knive', 'Skruemaskine & batterier'],
    design: {
      id: 'preset-workshop-m',
      name: 'Værkstedskasse M (Standard)',
      footprint: 'M',
      roof: 'gridfinity-roof',
      base: 'standard-feet',
      bodyColor: '#d8dad7',
      drawerColor: '#f1f0ec',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'mod-m-1',
          type: 'double-drawer',
          heightU: 2,
          label: 'M3–M6 SKRUER & MØTRIKKER',
          bins: [
            { id: 'bin-1', x: 0, y: 0, w: 1, d: 1, heightU: 4, kind: 'parts-cup', magnets: true, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'M3×10' },
            { id: 'bin-2', x: 1, y: 0, w: 1, d: 1, heightU: 4, kind: 'parts-cup', magnets: true, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'M3×16' },
            { id: 'bin-3', x: 2, y: 0, w: 2, d: 1, heightU: 4, kind: 'bit-holder', magnets: true, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#525860', name: '1/4" Bits (24×)' },
            { id: 'bin-4', x: 0, y: 1, w: 2, d: 2, heightU: 4, kind: 'bin', divX: 2, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: 'M5 Skruer' },
            { id: 'bin-5', x: 2, y: 1, w: 2, d: 2, heightU: 4, kind: 'battery-holder', batteryType: 'AA', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#4d7c5f', name: 'AA Batterier' },
          ],
          secondaryBins: [
            { id: 'bin-s1', x: 0, y: 0, w: 2, d: 1, heightU: 4, kind: 'bit-holder', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#d97706', name: 'Torx Bits' },
            { id: 'bin-s2', x: 2, y: 0, w: 2, d: 1, heightU: 4, kind: 'sd-usb-holder', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#2563eb', name: 'SD & USB' },
            { id: 'bin-s3', x: 0, y: 1, w: 4, d: 2, heightU: 4, kind: 'caliper-tray', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#525860', name: 'Bor & Bitholdere' },
          ],
        },
        {
          id: 'mod-m-2',
          type: 'drawer',
          heightU: 2,
          label: 'HÅNDVÆRKTØJ & MÅLEGREJ',
          bins: [
            { id: 'bin-6', x: 0, y: 0, w: 4, d: 1, heightU: 6, kind: 'caliper-tray', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#525860', name: 'Skydelære & Vinkel' },
            { id: 'bin-7', x: 0, y: 1, w: 2, d: 2, heightU: 6, kind: 'driver-rack', divX: 1, divY: 1, scoop: false, labelLip: false, color: '#ea580c', name: 'Unbrako & Skruetr.' },
            { id: 'bin-8', x: 2, y: 1, w: 2, d: 2, heightU: 6, kind: 'bin', divX: 2, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: 'Knive & Tape' },
          ],
        },
        {
          id: 'mod-m-3',
          type: 'sustainer',
          heightU: 3,
          label: 'EL-VÆRKTØJ & BATTERIER',
          bins: [
            { id: 'bin-9', x: 0, y: 0, w: 3, d: 3, heightU: 10, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#23262a', name: 'Skruemaskine / Multiværktøj' },
            { id: 'bin-10', x: 3, y: 0, w: 1, d: 3, heightU: 8, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#ea580c', name: 'Batterier' },
          ],
        },
      ],
    },
  },
  {
    category: 'Værksted',
    tagline: 'Rullende værkstedsvogn der demonstrerer sortimentskasse, split-skuffe, vippe-rum, spole-boks og bit-låg.',
    highlights: ['Spildsikker skruesortiment', 'Split-skuffe (bits + tænger)', 'Vippe-rum & kabelspoler på hjul'],
    design: {
      id: 'preset-pro-cart-l',
      name: 'Komplet Værkstedsvogn L (Alle typer)',
      footprint: 'L',
      roof: 'bit-organizer-lid',
      base: 'caster-base',
      bodyColor: '#d8dad7',
      drawerColor: '#f1f0ec',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'mod-pro-1',
          type: 'organizer-case',
          heightU: 1,
          label: 'SORTIMENT · KLART LÅG',
          bins: [
            { id: 'p-1', x: 0, y: 0, w: 1, d: 2, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#ea580c', name: 'M3 Skruer' },
            { id: 'p-2', x: 1, y: 0, w: 1, d: 2, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#d97706', name: 'M4 Skruer' },
            { id: 'p-3', x: 2, y: 0, w: 1, d: 2, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#2563eb', name: 'M5 Skruer' },
            { id: 'p-4', x: 3, y: 0, w: 2, d: 2, heightU: 4, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#4d7c5f', name: 'Møtrikker' },
            { id: 'p-5', x: 0, y: 2, w: 5, d: 2, heightU: 4, divX: 4, divY: 1, scoop: true, labelLip: true, color: '#525860', name: 'Skiver & Inserts' },
          ],
        },
        {
          id: 'mod-pro-2',
          type: 'split-drawer',
          heightU: 2,
          label: 'SPLIT · BITS & TÆNGER',
          bins: [
            { id: 'p-s1', x: 0, y: 0, w: 2, d: 2, heightU: 6, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'Torx & Hex' },
            { id: 'p-s2', x: 0, y: 2, w: 2, d: 2, heightU: 6, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#525860', name: 'Topnøgler' },
          ],
          secondaryBins: [
            { id: 'p-s3', x: 0, y: 0, w: 2, d: 4, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#2563eb', name: 'Tænger & Bidetang' },
          ],
        },
        {
          id: 'mod-pro-3',
          type: 'tilt-bin',
          heightU: 2,
          label: 'VIPPE · RAWLPLUGS & STRIPS',
          subCount: 3,
          bins: [],
        },
        {
          id: 'mod-pro-4',
          type: 'cable-spool',
          heightU: 2,
          label: 'KABLER · TIN & KRYMPEFLEX',
          subCount: 3,
          bins: [],
        },
      ],
    },
  },
  {
    category: 'Elektronik',
    tagline: 'Komplet lodde- og elektronikstation med 3× micro-skuffer til komponenter og spole-dispenser til tin & ledning.',
    highlights: ['3× Micro-skuffer (SMD/IC/Stik)', '4 spoler (tin, ledning, krympeflex)', 'Loddekolbe, multimeter & arbejdsplade'],
    design: {
      id: 'preset-electronics-l',
      name: 'Elektronik & Loddestation L',
      footprint: 'L',
      roof: 'worktop-lid',
      base: 'standard-feet',
      bodyColor: '#f1f0ec',
      drawerColor: '#d8dad7',
      accentColor: '#2563eb',
      modules: [
        {
          id: 'mod-l-1',
          type: 'triple-drawer',
          heightU: 3,
          label: 'KOMPONENTER & STIK',
          bins: [
            { id: 'el-1', x: 0, y: 0, w: 1, d: 2, heightU: 3, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#2563eb', name: 'Modstande' },
            { id: 'el-2', x: 1, y: 0, w: 1, d: 2, heightU: 3, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#2563eb', name: 'Kondensatorer' },
            { id: 'el-3', x: 2, y: 0, w: 1, d: 2, heightU: 3, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#4d7c5f', name: 'LED & Dioder' },
            { id: 'el-4', x: 3, y: 0, w: 2, d: 2, heightU: 3, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#d97706', name: 'JST-XH Stik' },
            { id: 'el-5', x: 0, y: 2, w: 3, d: 2, heightU: 3, divX: 3, divY: 1, scoop: false, labelLip: true, color: '#525860', name: 'ESP32 / Pico / Arduino' },
            { id: 'el-6', x: 3, y: 2, w: 2, d: 2, heightU: 3, divX: 2, divY: 1, scoop: false, labelLip: true, color: '#ea580c', name: 'I2C Sensorer' },
          ],
          secondaryBins: [
            { id: 'el-m1', x: 0, y: 0, w: 2, d: 4, heightU: 3, divX: 2, divY: 3, scoop: true, labelLip: false, color: '#2563eb', name: 'Dupont & Headers' },
            { id: 'el-m2', x: 2, y: 0, w: 3, d: 4, heightU: 3, divX: 3, divY: 2, scoop: true, labelLip: false, color: '#525860', name: 'Kontakter, Sikringer & USB-C' },
          ],
          tertiaryBins: [
            { id: 'el-b1', x: 0, y: 0, w: 5, d: 4, heightU: 3, divX: 4, divY: 2, scoop: true, labelLip: false, color: '#4d7c5f', name: 'Afstandsstykker M2/M2.5/M3' },
          ],
        },
        {
          id: 'mod-l-2',
          type: 'cable-spool',
          heightU: 2,
          label: 'LODDETIN & 22AWG LEDNING',
          subCount: 4,
          bins: [],
        },
        {
          id: 'mod-l-3',
          type: 'drawer',
          heightU: 2,
          label: 'LODDEKOLBE & MULTIMETER',
          bins: [
            { id: 'el-7', x: 0, y: 0, w: 3, d: 2, heightU: 6, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#23262a', name: 'Pinecil / TS101 + Spidser' },
            { id: 'el-8', x: 3, y: 0, w: 2, d: 2, heightU: 6, divX: 2, divY: 1, scoop: false, labelLip: true, color: '#2563eb', name: 'Flux, Loddelidse & Pincet' },
            { id: 'el-9', x: 0, y: 2, w: 3, d: 2, heightU: 6, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#d97706', name: 'Multimeter & Prober' },
            { id: 'el-10', x: 3, y: 2, w: 2, d: 2, heightU: 6, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#525860', name: 'USB-C & Jumperkabler' },
          ],
        },
      ],
    },
  },
  {
    category: '3D-Print',
    tagline: 'Kompakt servicekit der kan printes 100 % på en Bambu A1 Mini (180×180 mm) og klikkes direkte på Gridfinity.',
    highlights: ['0.2/0.4/0.6 mm dyser i klart låg', 'Unbrako, skraber, fedt & PTFE', 'Heat-set inserts & M2–M4 bolte'],
    design: {
      id: 'preset-a1mini-s',
      name: 'A1 Mini 3D-Printer Servicekit S',
      footprint: 'S',
      roof: 'gridfinity-roof',
      base: 'gridfinity-dock',
      bodyColor: '#525860',
      drawerColor: '#d8dad7',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'mod-s-0',
          type: 'organizer-case',
          heightU: 1,
          label: 'DYSER & HOTEND DELE',
          bins: [
            { id: 's-01', x: 0, y: 0, w: 1, d: 1, heightU: 4, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: '0.4mm Dyser' },
            { id: 's-02', x: 1, y: 0, w: 1, d: 1, heightU: 4, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#d97706', name: '0.2mm Dyser' },
            { id: 's-03', x: 2, y: 0, w: 1, d: 1, heightU: 4, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: '0.6mm Hardened' },
            { id: 's-04', x: 0, y: 1, w: 2, d: 2, heightU: 4, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#23262a', name: 'Silikonesok & Klips' },
            { id: 's-05', x: 2, y: 1, w: 1, d: 2, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#4d7c5f', name: 'PTFE & Knive' },
          ],
        },
        {
          id: 'mod-s-1',
          type: 'drawer',
          heightU: 1,
          label: 'VÆRKTØJ & SMØRING',
          bins: [
            { id: 's-4', x: 0, y: 0, w: 3, d: 2, heightU: 4, divX: 2, divY: 1, scoop: false, labelLip: false, color: '#23262a', name: 'Unbrako, Bidetang & Skraber' },
            { id: 's-4b', x: 0, y: 2, w: 3, d: 1, heightU: 4, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'Smørefedt & Dyserenser' },
          ],
        },
        {
          id: 'mod-s-2',
          type: 'drawer',
          heightU: 2,
          label: 'INSERTS, MAGNETER & M3',
          bins: [
            { id: 's-5', x: 0, y: 0, w: 3, d: 1, heightU: 6, divX: 3, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: 'Heat-set Inserts M2–M5' },
            { id: 's-6', x: 0, y: 1, w: 2, d: 2, heightU: 6, divX: 2, divY: 2, scoop: true, labelLip: true, color: '#4d7c5f', name: 'M3 Skruer (6–20mm)' },
            { id: 's-7', x: 2, y: 1, w: 1, d: 2, heightU: 6, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#d97706', name: '6×3 Magneter' },
          ],
        },
      ],
    },
  },
  {
    category: 'Værksted',
    tagline: 'Pladsbesparende vægmonteret station til IKEA Skådis / væg med bærbar caddy øverst og 3× micro-skuffer.',
    highlights: ['Arbejdsplade-låg på toppen', 'Aftagelig værktøjs-caddy', '3× Micro-skuffer på vægbeslag'],
    design: {
      id: 'preset-maker-wall-m',
      name: 'Maker Vægstation M (Caddy + 3× Micro)',
      footprint: 'M',
      roof: 'worktop-lid',
      base: 'pegboard-base',
      bodyColor: '#525860',
      drawerColor: '#f1f0ec',
      accentColor: '#d97706',
      modules: [
        {
          id: 'mod-w-1',
          type: 'tool-caddy',
          heightU: 2,
          label: 'VÆRKTØJS-CADDY',
          bins: [
            { id: 'w-1', x: 0, y: 0, w: 2, d: 3, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: false, color: '#d97706', name: 'Skruetrækkere & File' },
            { id: 'w-2', x: 2, y: 0, w: 2, d: 3, heightU: 6, divX: 2, divY: 2, scoop: true, labelLip: true, color: '#23262a', name: 'Målegrej & Knive' },
          ],
        },
        {
          id: 'mod-w-2',
          type: 'triple-drawer',
          heightU: 3,
          label: '3× MICRO SMÅDELE',
          bins: [
            { id: 'w-3', x: 0, y: 0, w: 2, d: 3, heightU: 3, divX: 2, divY: 3, scoop: true, labelLip: false, color: '#2563eb', name: 'Modstande & Sikringer' },
            { id: 'w-4', x: 2, y: 0, w: 2, d: 3, heightU: 3, divX: 2, divY: 3, scoop: true, labelLip: false, color: '#4d7c5f', name: 'Skiver & Fjedre' },
          ],
          secondaryBins: [
            { id: 'w-5', x: 0, y: 0, w: 4, d: 3, heightU: 3, divX: 4, divY: 2, scoop: true, labelLip: false, color: '#ea580c', name: 'JST, DuPont & Krympe' },
          ],
          tertiaryBins: [
            { id: 'w-6', x: 0, y: 0, w: 4, d: 3, heightU: 3, divX: 4, divY: 2, scoop: true, labelLip: false, color: '#d97706', name: 'O-ringe, Klinger & Dyser' },
          ],
        },
      ],
    },
  },
  {
    category: 'Værksted',
    tagline: 'Stor XL-snedkervogn på hjul med stemmejern, træbor, fræsejern, sandpapir og overfræser.',
    highlights: ['Værktøjs-caddy til stemmejern', 'Split-skuffe til bor & fræsejern', 'Dyb 3U sustainer til maskiner'],
    design: {
      id: 'preset-woodshop-xl',
      name: 'Snedker & Træværksted XL',
      footprint: 'XL',
      roof: 'bit-organizer-lid',
      base: 'caster-base',
      bodyColor: '#f1f0ec',
      drawerColor: '#d8dad7',
      accentColor: '#4d7c5f',
      modules: [
        {
          id: 'wood-1',
          type: 'tool-caddy',
          heightU: 2,
          label: 'STEMMEJERN & OPMAERKNING',
          bins: [
            { id: 'wd-1', x: 0, y: 0, w: 3, d: 3, heightU: 6, divX: 3, divY: 1, scoop: false, labelLip: false, color: '#4d7c5f', name: 'Stemmejern 6–25 mm' },
            { id: 'wd-2', x: 3, y: 0, w: 2, d: 3, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#525860', name: 'Stregmål & Snedkervinkel' },
            { id: 'wd-3', x: 0, y: 3, w: 5, d: 2, heightU: 6, divX: 3, divY: 1, scoop: true, labelLip: true, color: '#d97706', name: 'Blyanter, Lim & Dyvler' },
          ],
        },
        {
          id: 'wood-2',
          type: 'split-drawer',
          heightU: 2,
          label: 'TRÆBOR & FRÆSEJERN',
          bins: [
            { id: 'wd-4', x: 0, y: 0, w: 2, d: 3, heightU: 6, divX: 2, divY: 2, scoop: false, labelLip: true, color: '#4d7c5f', name: 'Forstner- & Træbor' },
            { id: 'wd-5', x: 0, y: 3, w: 2, d: 2, heightU: 6, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'Forsænkere' },
          ],
          secondaryBins: [
            { id: 'wd-6', x: 0, y: 0, w: 2, d: 5, heightU: 6, divX: 2, divY: 3, scoop: false, labelLip: true, color: '#23262a', name: '8mm Fræsejern & Spændetænger' },
          ],
        },
        {
          id: 'wood-3',
          type: 'drawer',
          heightU: 2,
          label: 'SANDPAPIR & TRÆSKRUER',
          bins: [
            { id: 'wd-7', x: 0, y: 0, w: 3, d: 5, heightU: 6, divX: 1, divY: 3, scoop: false, labelLip: true, color: '#d97706', name: 'Korn 80 / 120 / 240 Sliberondeller' },
            { id: 'wd-8', x: 3, y: 0, w: 2, d: 5, heightU: 6, divX: 2, divY: 3, scoop: true, labelLip: true, color: '#525860', name: '4×30 – 5×70 Træskruer' },
          ],
        },
        {
          id: 'wood-4',
          type: 'sustainer',
          heightU: 3,
          label: 'OVERFRÆSER & SLIBER',
          bins: [
            { id: 'wd-9', x: 0, y: 0, w: 3, d: 5, heightU: 10, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#23262a', name: 'Kantfræser / Excentersliber' },
            { id: 'wd-10', x: 3, y: 0, w: 2, d: 5, heightU: 8, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#4d7c5f', name: '18V Batterier & Støvadapter' },
          ],
        },
      ],
    },
  },
  {
    category: 'Elektronik',
    tagline: 'Mobil el- & kabelmontørkasse med ledningsruller, vippe-rum til Wago/kabelsko og crimp-værktøj.',
    highlights: ['3 ledningsruller i spole-boks', '4 vippe-rum til Wago & kabelsko', 'Afisoleringstang, crimp & tester'],
    design: {
      id: 'preset-electrician-m',
      name: 'El- & Kabelmontør M',
      footprint: 'M',
      roof: 'handle-lid',
      base: 'standard-feet',
      bodyColor: '#23262a',
      drawerColor: '#d8dad7',
      accentColor: '#d97706',
      modules: [
        {
          id: 'elec-1',
          type: 'tilt-bin',
          heightU: 2,
          label: 'WAGO, KABELSKO & MUFFER',
          subCount: 4,
          bins: [],
        },
        {
          id: 'elec-2',
          type: 'cable-spool',
          heightU: 2,
          label: '3× INSTALLATIONSLEDNING',
          subCount: 3,
          bins: [],
        },
        {
          id: 'elec-3',
          type: 'split-drawer',
          heightU: 2,
          label: 'CRIMP & SPÆNDINGSTESTER',
          bins: [
            { id: 'em-1', x: 0, y: 0, w: 2, d: 3, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#dc2626', name: 'Afisolering & Crimptang' },
          ],
          secondaryBins: [
            { id: 'em-2', x: 0, y: 0, w: 1, d: 3, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#d97706', name: 'Polsøger & Isoleringstape' },
          ],
        },
      ],
    },
  },
  {
    category: 'Special',
    tagline: 'Komplet cykel- og MC-servicekasse med smådele under klart låg, momentnøgle, vippe-rum og plejeprodukter.',
    highlights: ['Kædelåse, ventiler & bremseklodser', 'Momentnøgle, unbrako & dækjern', 'Kædeolie, pumpe & handsker'],
    design: {
      id: 'preset-bike-l',
      name: 'Cykel- & MC-Værksted L',
      footprint: 'L',
      roof: 'worktop-lid',
      base: 'standard-feet',
      bodyColor: '#525860',
      drawerColor: '#f1f0ec',
      accentColor: '#dc2626',
      modules: [
        {
          id: 'bike-1',
          type: 'organizer-case',
          heightU: 1,
          label: 'RESERVEDELE · KÆDE & VENTIL',
          bins: [
            { id: 'bk-1', x: 0, y: 0, w: 2, d: 2, heightU: 4, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#dc2626', name: 'Quick-Links & Kædestifter' },
            { id: 'bk-2', x: 2, y: 0, w: 1, d: 2, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#23262a', name: 'Presta Ventiler' },
            { id: 'bk-3', x: 3, y: 0, w: 2, d: 2, heightU: 4, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#d97706', name: 'Bremseklodser & Bolte' },
            { id: 'bk-4', x: 0, y: 2, w: 3, d: 2, heightU: 4, divX: 3, divY: 1, scoop: true, labelLip: true, color: '#525860', name: 'Wire-ender & Kabelhætter' },
            { id: 'bk-5', x: 3, y: 2, w: 2, d: 2, heightU: 4, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: 'Tubeless Plugs' },
          ],
        },
        {
          id: 'bike-2',
          type: 'split-drawer',
          heightU: 2,
          label: 'MOMENTNØGLE & DÆKGREJ',
          bins: [
            { id: 'bk-6', x: 0, y: 0, w: 2, d: 4, heightU: 6, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#23262a', name: 'Momentnøgle & Hex-toppe' },
          ],
          secondaryBins: [
            { id: 'bk-7', x: 0, y: 0, w: 2, d: 2, heightU: 6, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#dc2626', name: 'Dækjern & Kædeadskiller' },
            { id: 'bk-8', x: 0, y: 2, w: 2, d: 2, heightU: 6, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#4d7c5f', name: 'Lappegrej & CO2' },
          ],
        },
        {
          id: 'bike-3',
          type: 'tilt-bin',
          heightU: 2,
          label: 'HANDSKER, KLUDE & STRIPS',
          subCount: 2,
          bins: [],
        },
        {
          id: 'bike-4',
          type: 'sustainer',
          heightU: 2,
          label: 'OLIE, AFFEDTER & PUMPE',
          bins: [
            { id: 'bk-9', x: 0, y: 0, w: 3, d: 4, heightU: 8, divX: 2, divY: 1, scoop: false, labelLip: true, color: '#23262a', name: 'Kædevoks, Fedt & Børster' },
            { id: 'bk-10', x: 3, y: 0, w: 2, d: 4, heightU: 8, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#dc2626', name: 'Minipumpe & Slanger' },
          ],
        },
      ],
    },
  },
  {
    category: 'Special',
    tagline: 'Feltkasse til drone, FPV & kameraudstyr med hurtig-bakke øverst, SD/ND-sortiment og batteriskuffe.',
    highlights: ['Åben felt-bakke til propellerskift', 'SD-kort, ND-filtre & antenner', 'LiPo-batterier & FPV/kamera-rum'],
    design: {
      id: 'preset-drone-l',
      name: 'Foto, Drone & FPV Feltkasse L',
      footprint: 'L',
      roof: 'flat-lid',
      base: 'standard-feet',
      bodyColor: '#23262a',
      drawerColor: '#525860',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'fpv-0',
          type: 'open-tray',
          heightU: 1,
          label: 'FELT-BAKKE · PROPELLER',
          bins: [
            { id: 'fp-1', x: 0, y: 0, w: 3, d: 4, heightU: 4, divX: 2, divY: 1, scoop: false, labelLip: false, color: '#ea580c', name: 'Reserve-propeller' },
            { id: 'fp-2', x: 3, y: 0, w: 2, d: 4, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: true, color: '#525860', name: 'M5 Møtrikker & Nøgle' },
          ],
        },
        {
          id: 'fpv-1',
          type: 'organizer-case',
          heightU: 1,
          label: 'SD-KORT, ND-FILTRE & ANTENNER',
          bins: [
            { id: 'fp-3', x: 0, y: 0, w: 2, d: 2, heightU: 4, kind: 'sd-usb-holder', magnets: true, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#ea580c', name: 'MicroSD & USB' },
            { id: 'fp-4', x: 2, y: 0, w: 3, d: 2, heightU: 4, divX: 3, divY: 1, scoop: false, labelLip: true, color: '#2563eb', name: 'ND8 / ND16 / ND32 Filtre' },
            { id: 'fp-5', x: 0, y: 2, w: 5, d: 2, heightU: 4, divX: 3, divY: 1, scoop: false, labelLip: true, color: '#525860', name: 'SMA Antenner, Remme & Skruer' },
          ],
        },
        {
          id: 'fpv-2',
          type: 'drawer',
          heightU: 2,
          label: 'LIPO BATTERIER & LADER',
          bins: [
            { id: 'fp-6', x: 0, y: 0, w: 3, d: 4, heightU: 8, divX: 3, divY: 2, scoop: false, labelLip: true, color: '#dc2626', name: '6× 6S LiPo Packs' },
            { id: 'fp-7', x: 3, y: 0, w: 2, d: 4, heightU: 8, divX: 1, divY: 2, scoop: false, labelLip: true, color: '#23262a', name: 'Feltlader & XT60 Kabler' },
          ],
        },
        {
          id: 'fpv-3',
          type: 'sustainer',
          heightU: 3,
          label: 'FPV BRILLER & RADIO',
          bins: [
            { id: 'fp-8', x: 0, y: 0, w: 3, d: 4, heightU: 10, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#525860', name: 'FPV Goggles / Kamera' },
            { id: 'fp-9', x: 3, y: 0, w: 2, d: 4, heightU: 10, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#23262a', name: 'ELRS Radio & Kabler' },
          ],
        },
      ],
    },
  },
  {
    category: 'Kompakt',
    tagline: 'Stilren skrivebords- og hobbyorganisering i S-størrelse (3×3) til modelbyg, syning eller skrivebord.',
    highlights: ['Åben bakke til skalpel, pincet & lim', '3× Micro-skuffer til smådele & klinger', 'Gridfinity-tag til kuglepenne/kop'],
    design: {
      id: 'preset-hobby-desk-s',
      name: 'Skrivebord & Hobby S (Kompakt)',
      footprint: 'S',
      roof: 'gridfinity-roof',
      base: 'gridfinity-dock',
      bodyColor: '#f1f0ec',
      drawerColor: '#d8dad7',
      accentColor: '#4d7c5f',
      modules: [
        {
          id: 'desk-1',
          type: 'open-tray',
          heightU: 1,
          label: 'HURTIG-BAKKE',
          bins: [
            { id: 'dk-1', x: 0, y: 0, w: 2, d: 3, heightU: 4, divX: 2, divY: 1, scoop: false, labelLip: false, color: '#4d7c5f', name: 'Skalpel, Pincet & Saks' },
            { id: 'dk-2', x: 2, y: 0, w: 1, d: 3, heightU: 4, divX: 1, divY: 2, scoop: true, labelLip: false, color: '#d97706', name: 'Sekundlim & Tape' },
          ],
        },
        {
          id: 'desk-2',
          type: 'triple-drawer',
          heightU: 3,
          label: 'HOBBY & SMÅTING',
          bins: [
            { id: 'dk-3', x: 0, y: 0, w: 3, d: 3, heightU: 3, divX: 3, divY: 2, scoop: true, labelLip: false, color: '#4d7c5f', name: 'Reserveklinger & Nål' },
          ],
          secondaryBins: [
            { id: 'dk-4', x: 0, y: 0, w: 3, d: 3, heightU: 3, divX: 3, divY: 2, scoop: true, labelLip: false, color: '#2563eb', name: 'Magneter, Klips & Elastik' },
          ],
          tertiaryBins: [
            { id: 'dk-5', x: 0, y: 0, w: 3, d: 3, heightU: 3, divX: 2, divY: 2, scoop: true, labelLip: false, color: '#ea580c', name: 'USB-Sticks, SD & Batterier' },
          ],
        },
      ],
    },
  },
  {
    category: '3D-Print',
    tagline: 'Lufttæt XL Filament-Drybox til 3× 1 kg Bambu Lab / standard Ø200 mm spoler med PC4-M10 koblinger, printbar TPU-pakning & hygrometer — passer på P2S!',
    highlights: [
      '3× standard 1 kg spoler (Ø200×67 mm) — vælg Jem & Fix Ø16 mm alurør, 608ZZ bund-kuglelejer eller 3D-printet aksel',
      '3× PC4-M10 udgange (Amazon B0CZLH5QZB) + Ø41,5 mm hygrometer & 12 mm silica-gel bund',
      'Printbar TPU-pakning + tæt kompressionslåg & 4 klemlåse (0 lim, 0 supports!)',
    ],
    design: {
      id: 'preset-filament-drybox-xl',
      name: '3D-Print Filament Drybox XL (3× 1 kg)',
      footprint: 'XL',
      roof: 'no-lid',
      base: 'standard-feet',
      bodyColor: '#23262a',
      drawerColor: '#d8dad7',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'fdb-1',
          type: 'filament-drybox',
          heightU: 2,
          label: 'PLA / PETG DRYBOX (3× 1 KG)',
          subCount: 3,
          filamentFitting: 'pc4-m10',
          filamentRoller: '608zz-rollers',
          filamentHygrometer: true,
          bins: [],
        },
      ],
    },
  },
  {
    category: '3D-Print',
    tagline:
      'Kompakt L-tårn til siden af Bambu Lab P2S: 2× 1 kg AMS-Drybox øverst + 2 skuffer til dyser, unbrakonøgler, limstift, PTFE & reservedele.',
    highlights: [
      'Øverst: Lufttæt L Drybox (2× 1 kg spoler på tværs · 8× 608ZZ bund-ruller · silica-låg · PC4-M10 på højre side)',
      'Nederst: Dobbelt-skuffe med Gridfinity til 0,4/0,6 mm dyser, 1/4" bits, unbrakonøgler & M3-skruer',
      'Passer 100 % på en Bambu Lab P2S (231×190×224 mm) med 0 supports og 0 lim!',
    ],
    design: {
      id: 'preset-3dprinter-kombi-l',
      name: '3D-Printer Kombi-Tårn L (2× 1 kg + Dyser)',
      footprint: 'L',
      roof: 'no-lid',
      base: 'standard-feet',
      bodyColor: '#23262a',
      drawerColor: '#d8dad7',
      accentColor: '#ea580c',
      modules: [
        {
          id: 'p2s-dry-l',
          type: 'filament-drybox',
          heightU: 2,
          label: 'DRYBOX L (2× 1 KG AMS)',
          subCount: 2,
          filamentFitting: 'pc4-m10',
          filamentRoller: '608zz-rollers',
          filamentHygrometer: true,
          bins: [],
        },
        {
          id: 'p2s-drw-l',
          type: 'double-drawer',
          heightU: 2,
          label: 'DYSER, VÆRKTØJ & RESERVEDELE',
          bins: [
            { id: 'p2s-b1', x: 0, y: 0, w: 2, d: 2, heightU: 4, kind: 'bit-holder', magnets: true, divX: 1, divY: 1, scoop: false, labelLip: true, color: '#ea580c', name: 'Dyser & Bits' },
            { id: 'p2s-b2', x: 2, y: 0, w: 3, d: 2, heightU: 4, kind: 'driver-rack', magnets: true, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#525860', name: 'Unbrako & Skraber' },
            { id: 'p2s-b3', x: 0, y: 2, w: 2, d: 2, heightU: 4, kind: 'parts-cup', magnets: true, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#2563eb', name: 'PTFE & Koblinger' },
            { id: 'p2s-b4', x: 2, y: 2, w: 3, d: 2, heightU: 4, kind: 'caliper-tray', magnets: false, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#4d7c5f', name: 'Limstift & Tang' },
          ],
          secondaryBins: [
            { id: 'p2s-s1', x: 0, y: 0, w: 2, d: 2, heightU: 4, kind: 'parts-cup', magnets: true, divX: 2, divY: 1, scoop: true, labelLip: true, color: '#ea580c', name: 'M3×8 / M3×16' },
            { id: 'p2s-s2', x: 2, y: 0, w: 1, d: 2, heightU: 4, kind: 'parts-cup', magnets: true, divX: 1, divY: 1, scoop: true, labelLip: true, color: '#525860', name: '608ZZ Lejer' },
            { id: 'p2s-s3', x: 3, y: 0, w: 2, d: 2, heightU: 4, kind: 'sd-usb-holder', magnets: true, divX: 1, divY: 1, scoop: false, labelLip: false, color: '#2563eb', name: 'SD & USB' },
            { id: 'p2s-s4', x: 0, y: 2, w: 5, d: 2, heightU: 4, kind: 'bin', magnets: false, divX: 3, divY: 1, scoop: true, labelLip: true, color: '#4d7c5f', name: 'Silikonesok & Ekstra' },
          ],
        },
      ],
    },
  },
];

export const PRESET_DESIGNS: ModuBoxDesign[] = PRESET_CATALOG.map((p) => p.design);

export function generateTemplateBins(
  template:
    | 'small-parts'
    | 'tools-and-screws'
    | 'uniform-1x1'
    | 'bits-and-power'
    | 'tech-and-sd',
  cols: number,
  rows: number,
  maxU: number,
): GridfinityBin[] {
  const h = Math.min(maxU, Math.max(3, maxU >= 6 ? 6 : 4));
  const bins: GridfinityBin[] = [];

  if (template === 'bits-and-power') {
    // Specialized Gridfinity workshop combo: Bit holder + Driver rack + Battery holder + Parts cups!
    const leftW = Math.max(1, Math.floor(cols / 2));
    const rightW = Math.max(1, cols - leftW);
    const topD = Math.max(1, Math.floor(rows / 2));
    const botD = Math.max(1, rows - topD);

    bins.push({
      id: makeId('bin'),
      x: 0,
      y: 0,
      w: leftW,
      d: topD,
      heightU: Math.min(maxU, 4),
      kind: 'bit-holder',
      magnets: true,
      divX: 1,
      divY: 1,
      scoop: false,
      labelLip: false,
      color: '#ea580c',
      name: '1/4" Bits',
    });
    if (cols > leftW) {
      bins.push({
        id: makeId('bin'),
        x: leftW,
        y: 0,
        w: rightW,
        d: topD,
        heightU: Math.min(maxU, 6),
        kind: 'battery-holder',
        batteryType: 'AA',
        magnets: true,
        divX: 1,
        divY: 1,
        scoop: false,
        labelLip: false,
        color: '#4d7c5f',
        name: 'AA Batterier',
      });
    }
    if (rows > topD) {
      bins.push({
        id: makeId('bin'),
        x: 0,
        y: topD,
        w: leftW,
        d: botD,
        heightU: h,
        kind: 'driver-rack',
        divX: 1,
        divY: 1,
        scoop: false,
        labelLip: false,
        color: '#525860',
        name: 'Skruetrækkere',
      });
      if (cols > leftW) {
        bins.push({
          id: makeId('bin'),
          x: leftW,
          y: topD,
          w: rightW,
          d: botD,
          heightU: h,
          kind: 'parts-cup',
          divX: Math.min(2, rightW),
          divY: 1,
          scoop: true,
          labelLip: true,
          color: '#2563eb',
          name: 'Plukke-skruer',
        });
      }
    }
    return bins;
  }

  if (template === 'tech-and-sd') {
    const leftW = Math.max(1, Math.min(2, cols));
    const rightW = cols - leftW;
    bins.push({
      id: makeId('bin'),
      x: 0,
      y: 0,
      w: leftW,
      d: Math.min(2, rows),
      heightU: Math.min(maxU, 4),
      kind: 'sd-usb-holder',
      magnets: true,
      divX: 1,
      divY: 1,
      scoop: false,
      labelLip: false,
      color: '#2563eb',
      name: 'SD / MicroSD / USB',
    });
    if (rightW > 0) {
      bins.push({
        id: makeId('bin'),
        x: leftW,
        y: 0,
        w: rightW,
        d: Math.min(2, rows),
        heightU: Math.min(maxU, 6),
        kind: 'battery-holder',
        batteryType: '18650',
        divX: 1,
        divY: 1,
        scoop: false,
        labelLip: false,
        color: '#d97706',
        name: '18650 Celler',
      });
    }
    if (rows > 2) {
      bins.push({
        id: makeId('bin'),
        x: 0,
        y: 2,
        w: cols,
        d: rows - 2,
        heightU: h,
        kind: 'caliper-tray',
        divX: 1,
        divY: 1,
        scoop: false,
        labelLip: false,
        color: '#525860',
        name: 'Kabler & Værktøj',
      });
    }
    return bins;
  }

  if (template === 'uniform-1x1') {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        bins.push({
          id: makeId('bin'),
          x,
          y,
          w: 1,
          d: 1,
          heightU: h,
          divX: 1,
          divY: 1,
          scoop: true,
          labelLip: true,
          color: (x + y) % 2 === 0 ? '#525860' : '#ea580c',
          name: `Rum ${x + 1}-${y + 1}`,
        });
      }
    }
    return bins;
  }

  if (template === 'small-parts') {
    for (let x = 0; x < cols; x++) {
      bins.push({
        id: makeId('bin'),
        x,
        y: 0,
        w: 1,
        d: 1,
        heightU: h,
        divX: 1,
        divY: 1,
        scoop: true,
        labelLip: true,
        color: '#ea580c',
        name: `Smådele ${x + 1}`,
      });
    }
    for (let y = 1; y < rows; y++) {
      let x = 0;
      while (x < cols) {
        const w = x + 2 <= cols ? 2 : 1;
        bins.push({
          id: makeId('bin'),
          x,
          y,
          w,
          d: 1,
          heightU: h,
          divX: w === 2 ? 2 : 1,
          divY: 1,
          scoop: true,
          labelLip: true,
          color: '#2563eb',
          name: `Boks ${x + 1},${y + 1}`,
        });
        x += w;
      }
    }
    return bins;
  }

  const toolW = Math.max(2, cols - 1);
  const toolD = Math.max(2, rows - 1);
  bins.push({
    id: makeId('bin'),
    x: 0,
    y: 0,
    w: toolW,
    d: toolD,
    heightU: h,
    divX: 1,
    divY: 1,
    scoop: false,
    labelLip: false,
    color: '#525860',
    name: 'Værktøjsrum',
  });
  for (let y = 0; y < toolD; y++) {
    bins.push({
      id: makeId('bin'),
      x: toolW,
      y,
      w: cols - toolW,
      d: 1,
      heightU: h,
      divX: 1,
      divY: 1,
      scoop: true,
      labelLip: true,
      color: '#ea580c',
      name: `Tilbehør ${y + 1}`,
    });
  }
  if (toolD < rows) {
    let x = 0;
    while (x < cols) {
      const w = x + 2 <= cols ? 2 : 1;
      bins.push({
        id: makeId('bin'),
        x,
        y: toolD,
        w,
        d: rows - toolD,
        heightU: h,
        divX: w,
        divY: 1,
        scoop: true,
        labelLip: true,
        color: '#4d7c5f',
        name: `Skruer`,
      });
      x += w;
    }
  }
  return bins;
}

export function translatePresetCategory(
  category: PresetEntry['category'] | 'Alle',
  lang?: Lang,
): string {
  if ((lang ?? getCurrentLang()) !== 'en') return category;
  const map: Record<string, string> = {
    Alle: 'All',
    Værksted: 'Workshop',
    Elektronik: 'Electronics',
    '3D-Print': '3D Printing',
    Special: 'Specialty',
    Kompakt: 'Compact',
  };
  return map[category] || category;
}

const PRESET_EN: Record<
  string,
  { name: string; tagline: string; highlights: string[] }
> = {
  'preset-workshop-m': {
    name: 'Workshop Case M (Standard)',
    tagline:
      'Classic 3-tier modular workshop case for screws, hand tools and power tools.',
    highlights: [
      'Double shallow drawer with 1/4" bits, parts cups & batteries',
      'Deep 2U tool drawer for calipers, drivers & tape',
      'Heavy-duty deep bottom tool case for power tools',
    ],
  },
  'preset-pro-cart-l': {
    name: 'Complete Workshop Cart L (All Types)',
    tagline:
      'Rolling workshop cart showcasing organizer case, split drawer, tilt-bins, spool dispenser and bit lid.',
    highlights: [
      'Spill-proof hinged organizer case on top',
      'Side-by-side split drawer + 42° tilt-bins',
      'Cable spool dispenser + reinforced rolling caster base',
    ],
  },
  'preset-electronics-l': {
    name: 'Electronics & Soldering Station L',
    tagline:
      'Complete soldering and electronics tower with 3× micro drawers for components and spool dispenser for wire & solder.',
    highlights: [
      '3× micro drawers for resistors, capacitors, ESP32 & sensors',
      'Spool dispenser for solder wire, hookup wire & tape',
      'Deep tool drawer for Pinecil/TS101, multimeter & flux',
    ],
  },
  'preset-a1mini-s': {
    name: 'A1 Mini 3D Printer Service Kit S',
    tagline:
      'Compact service kit printable 100% on a Bambu A1 Mini (180×180 mm) with Gridfinity base dock.',
    highlights: [
      '100% A1 Mini compatible (147×148 mm footprint)',
      'Dedicated bins for 0.2/0.4/0.6 mm nozzles, PTFE & hex keys',
      'Snaps directly onto any desktop Gridfinity grid',
    ],
  },
  'preset-maker-wall-m': {
    name: 'Maker Wall Station M (Caddy + 3× Micro)',
    tagline:
      'Space-saving wall-mounted station for IKEA SKÅDIS / wall rail with portable top caddy and 3× micro drawers.',
    highlights: [
      'Portable open tool caddy on top',
      '3× slim micro drawers for small electronics & fasteners',
      'Snap-on wall / SKÅDIS dock included',
    ],
  },
  'preset-woodshop-xl': {
    name: 'Woodworking & Joinery Cart XL',
    tagline:
      'Large rolling XL woodshop cart for chisels, Forstner bits, router bits, sanding discs and trim router.',
    highlights: [
      'Full 5×5 Gridfinity XL footprint on caster base',
      'Split drawer for drill bits, countersinks & 8 mm router bits',
      'Deep bottom tool case for trim router / orbital sander',
    ],
  },
  'preset-electrician-m': {
    name: 'Electrician & Cable Tech Case M',
    tagline:
      'Mobile electrical & cabling case with wire spool dispenser, tilt-bins for Wago/ferrules and crimpers.',
    highlights: [
      'Spool dispenser with front pass-throughs for wire & tape',
      'Tilt-bins for Wago connectors, ferrules & anchors',
      'Split drawer for wire strippers, crimpers & testers',
    ],
  },
  'preset-bike-l': {
    name: 'Bike & Motorcycle Workshop L',
    tagline:
      'Complete bike & moto maintenance case with hinged small-parts organizer, torque wrench, tilt-bins & care gear.',
    highlights: [
      'Hinged organizer for quick-links, Presta valves & tubeless plugs',
      'Split drawer for torque wrench, hex sockets & tire levers',
      'Deep bottom tool case for chain wax, brushes & mini pump',
    ],
  },
  'preset-drone-l': {
    name: 'Photo, Drone & FPV Field Case L',
    tagline:
      'Field case for drone, FPV & camera gear with quick-access prop tray, SD/ND organizer and LiPo drawer.',
    highlights: [
      'Top open tray for spare props & M5 nuts',
      'Hinged organizer for MicroSD/USB, ND filters & SMA antennas',
      'Deep drawers for 6S LiPo packs, FPV goggles & ELRS radio',
    ],
  },
  'preset-hobby-desk-s': {
    name: 'Desk & Hobby Organizer S (Compact)',
    tagline:
      'Clean desktop & hobby organizer in compact S size (3×3) for scale modeling, crafting or desk accessories.',
    highlights: [
      'Compact 3×3 footprint fits any desk or A1 Mini bed',
      '3× micro drawers + catch tray lid for active small parts',
      'Gridfinity dock base clicks into desktop grids',
    ],
  },
  'preset-filament-drybox-xl': {
    name: '3D-Print Filament Drybox XL (3× 1 kg)',
    tagline:
      'Airtight XL Filament Drybox for 3× standard 1 kg (Ø200×67 mm) spools with PC4-M10 fittings, printable TPU gasket & hygrometer — fits Bambu P2S!',
    highlights: [
      'Fits 3× standard 1 kg spools on AMS-style 608ZZ bottom rollers',
      'Perforated snap-in silica-gel lid + printable TPU 95A seal',
      'Fits 100% on Bambu Lab P2S (231×232×224 mm · 0 supports)',
    ],
  },
  'preset-3dprinter-kombi-l': {
    name: '3D Printer Combo Tower L (2× 1 kg + Nozzles)',
    tagline:
      'Compact L tower beside your Bambu Lab P2S: 2× 1 kg AMS Drybox on top + 2 drawers for nozzles, hex keys, glue stick, PTFE & spare parts.',
    highlights: [
      'Top: Airtight L Drybox (2× 1 kg spools sideways · 8× 608ZZ bottom rollers · silica lid · side PC4-M10)',
      'Bottom: Double drawer with Gridfinity for 0.4/0.6 mm nozzles, 1/4" bits, hex keys & M3 screws',
      'Fits 100% on a Bambu Lab P2S (231×190×224 mm) with 0 supports and 0 glue!',
    ],
  },
};

export function getLocalizedPresets(lang?: Lang): PresetEntry[] {
  const effectiveLang = lang ?? getCurrentLang();
  if (effectiveLang !== 'en') return PRESET_CATALOG;
  return PRESET_CATALOG.map((entry) => {
    const en = PRESET_EN[entry.design.id];
    if (!en) return entry;
    return {
      ...entry,
      tagline: en.tagline,
      highlights: en.highlights,
      design: {
        ...entry.design,
        name: en.name,
      },
    };
  });
}
