import { formatDurationI18n, getCurrentLang, type Lang } from '../i18n';
import {
  BASE_META,
  BATTERY_SPECS,
  BODY_TYPE_META,
  FOOTPRINTS,
  GRIDFINITY_BIN_CLEARANCE,
  GRIDFINITY_KIND_META,
  GRIDFINITY_PITCH,
  GRIDFINITY_UNIT_H,
  ROOF_META,
  getColorName,
  getFilamentDryboxSpec,
  getModuleOuterHeightMm,
  getSkadisHookPositionsX,
  getSplitDrawerCols,
} from '../data/specs';
import type {
  ModuBoxDesign,
  PartGeometrySpec,
  PrinterProfile,
  PrintPartItem,
} from '../types/modubox';

export interface FilamentSummary {
  colorHex: string;
  colorName: string;
  totalGrams: number;
  partCount: number;
}

export interface BomSummary {
  parts: PrintPartItem[];
  uniqueFiles: number;
  totalParts: number;
  totalGrams: number;
  totalMinutes: number;
  stackHeightMm: number;
  stackWidthMm: number;
  stackDepthMm: number;
  filamentByColor: FilamentSummary[];
}

/**
 * Estimates realistic PLA filament weight (g), print time (min), and slicer-oriented bounding box [X, Y, Z]
 * for any ModuBox part at 0.20mm layer height, 3 walls, 15% gyroid infill (modern printer ~25-30 g/h).
 */
function estimatePartMetrics(spec: PartGeometrySpec): {
  dimensionsMm: [number, number, number];
  weightGrams: number;
  printMinutes: number;
  recommendedSettings: string;
} {
  const PLA_G_PER_CM3 = 1.24;

  switch (spec.kind) {
    case 'drawer-housing': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = spec.isTriple
        ? getModuleOuterHeightMm('triple-drawer', 3)
        : spec.isDouble
          ? getModuleOuterHeightMm('double-drawer', 2)
          : getModuleOuterHeightMm('drawer', spec.heightU);
      const extraInternal = spec.isTriple
        ? W * D * 1.6
        : spec.isDouble
          ? W * D * 0.8
          : spec.isSplit
            ? D * H * 0.9
            : 0;
      const shellAreaMm2 = W * D * 2 + 2 * D * H + W * H + extraInternal;
      const effectiveThickMm = 2.75; // Slim 3.2mm walls + 45° V-rails (~25% lighter than old C-channels!)
      const cm3 = (shellAreaMm2 * effectiveThickMm) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.95 + H * 0.45);
      return {
        dimensionsMm: [Math.round(W), Math.round(H + 3), Math.round(D)],
        weightGrams,
        printMinutes,
        recommendedSettings:
          'Print LIGGENDE PÅ BAGSIDEN (åbning opad) · 0.20 mm lag · 3 vægge · 15% gyroid · 0 supports!',
      };
    }

    case 'drawer-tray': {
      const fp = FOOTPRINTS[spec.footprint];
      const [leftCols, rightCols] = getSplitDrawerCols(spec.footprint);
      const frac = spec.splitSide
        ? (spec.splitSide === 'left' ? leftCols : rightCols) / (leftCols + rightCols)
        : 1;
      const W = Math.round((fp.outerWidthMm - 12) * frac);
      const D = fp.innerDepthMm + 16;
      const H = spec.isTripleSlice
        ? 31
        : spec.isDoubleHalf
          ? 37
          : getModuleOuterHeightMm('drawer', spec.heightU) - 9;
      const areaMm2 = W * D * 1.35 + 2 * (W + D) * H;
      const cm3 = (areaMm2 * 2.15) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.85 + H * 0.35);
      return {
        dimensionsMm: [W, Math.round(D), Math.round(H)],
        weightGrams,
        printMinutes,
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% infill · Ingen supports',
      };
    }

    case 'drawer-facade': {
      const fp = FOOTPRINTS[spec.footprint];
      const [leftCols, rightCols] = getSplitDrawerCols(spec.footprint);
      const frac = spec.splitSide
        ? (spec.splitSide === 'left' ? leftCols : rightCols) / (leftCols + rightCols)
        : 1;
      const W = Math.round((fp.outerWidthMm - 8.6) * frac);
      const H = spec.isTripleSlice
        ? 31
        : spec.isDoubleHalf
          ? 37
          : getModuleOuterHeightMm('drawer', spec.heightU) - 10;
      const cm3 = (W * H * 3.4) / 1000;
      const weightGrams = Math.max(8, Math.round(cm3 * PLA_G_PER_CM3));
      const printMinutes = Math.round(weightGrams * 1.9 + 10);
      return {
        dimensionsMm: [W, H, 6],
        weightGrams,
        printMinutes,
        recommendedSettings: 'Print FLADT med bagsiden nedad · 0.16 mm lag · 3 vægge · Limfri T-svalehale klik-samling · 0 supports',
      };
    }

    case 'drawer-rail-outer': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = Math.round(fp.outerDepthMm - 18);
      const h = spec.isSlim ? 12 : 15;
      const weightGrams = Math.max(6, Math.round(len * 0.06));
      return {
        dimensionsMm: [len, h, 4],
        weightGrams,
        printMinutes: Math.round(weightGrams * 2.0 + 6),
        recommendedSettings: 'Print FLADT på siden · 0.16 mm lag · 4 vægge · PETG/PLA · Ingen supports',
      };
    }

    case 'organizer-case': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('organizer-case', spec.heightU) - 5;
      const areaMm2 = W * D * 1.35 + 2 * (W + D) * H;
      const cm3 = (areaMm2 * 3.0) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.9 + H * 0.35);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H)],
        weightGrams,
        printMinutes,
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% gyroid · Ingen supports',
      };
    }

    case 'organizer-clear-lid': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const cm3 = (W * D * 5.0) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), 8],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 15),
        recommendedSettings: 'Print fladt på bunden · Samme materiale & farve som kassen (PLA/PLA+) · 0 supports!',
      };
    }

    case 'organizer-clasp': {
      return {
        dimensionsMm: [19, 8, 11],
        weightGrams: 3,
        printMinutes: 7,
        recommendedSettings: 'Print FLADT på siden (maks. styrke) · 0.16 mm lag · 4 vægge · PETG · 0 supports!',
      };
    }

    case 'tilt-bin-housing': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('tilt-bin', 2);
      const areaMm2 = W * D * 2 + 2 * D * H + W * H;
      const weightGrams = Math.round(((areaMm2 * 3.6) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H + 4)],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 35),
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% gyroid · Ingen supports',
      };
    }

    case 'tilt-bin-hopper': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm - 15;
      const D = Math.min(105, fp.outerDepthMm - 26);
      const H = 66;
      const areaMm2 = W * D + W * H * 1.6 + D * H * (1 + spec.compartments * 0.5);
      const weightGrams = Math.round(((areaMm2 * 2.1) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), H],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.85 + 22),
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% infill · Ingen supports',
      };
    }

    case 'tool-caddy': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm + 11;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('tool-caddy', spec.heightU);
      const areaMm2 = W * D * 1.4 + 2 * (W + D) * H + W * 28;
      const weightGrams = Math.round(((areaMm2 * 3.3) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H + 4)],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.95 + 40),
        recommendedSettings: '0.20 mm lag · 4 vægge ved bærebro · 20% infill',
      };
    }

    case 'cable-spool-body': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('cable-spool', 2);
      const areaMm2 = W * D * 1.3 + 2 * (W + D) * H + D * H * (spec.spools - 1);
      const weightGrams = Math.round(((areaMm2 * 3.1) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D + 6), Math.round(H + 4)],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 30),
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% gyroid · Ingen supports',
      };
    }

    case 'cable-spool-axle': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = Math.round(fp.innerWidthMm - 6);
      const weightGrams = Math.round(len * 0.22);
      return {
        dimensionsMm: [len, 26, 26],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.8 + 12),
        recommendedSettings: '0.20 mm lag · 4 vægge · 25% infill (print stående eller med brim)',
      };
    }

    case 'filament-drybox-body': {
      const fp = FOOTPRINTS[spec.footprint];
      const drySpec = getFilamentDryboxSpec(spec.footprint);
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = drySpec.bodyH;
      const areaMm2 = W * D * 1.25 + 2 * (W + D) * H;
      const weightGrams = Math.round(((areaMm2 * 3.1) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D + 7), Math.round(H)],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.75 + 40),
        recommendedSettings:
          'Opretstående på bunden · 0.20 mm lag · 4 vægge (fugttæt, 6,6 mm slank væg) · 15% gyroid · 0 supports!',
      };
    }

    case 'filament-drybox-axle': {
      const drySpec = getFilamentDryboxSpec(spec.footprint);
      const len = Math.round((drySpec.isSideways ? drySpec.innerD : drySpec.innerW) - 3.6);
      const weightGrams = Math.round(len * 0.42);
      return {
        dimensionsMm: [38, 38, len],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.8 + 15),
        recommendedSettings:
          'Print STÅENDE på bund-flangen (45° konisk top) · 0.20 mm lag · 4 vægge · 25% infill · 0 supports!',
      };
    }

    case 'filament-drybox-alu-cap': {
      return {
        dimensionsMm: [16, 16, 15],
        weightGrams: 2,
        printMinutes: 5,
        recommendedSettings:
          'Print STÅENDE på endefladen · 0.16 mm lag · 4 vægge · Prespasning i Ø14 mm hul på 72 mm Jem & Fix Ø16 mm alurør (2 pr. rør) · 0 supports!',
      };
    }

    case 'filament-drybox-608-pin': {
      return {
        dimensionsMm: [10, 10, 18],
        weightGrams: 1,
        printMinutes: 4,
        recommendedSettings:
          'Print STÅENDE på hovedet (100% rund Ø7,8 mm aksel!) · PETG/PLA · 0.16 mm lag · 100% infill · 0 supports!',
      };
    }

    case 'filament-drybox-gasket': {
      const fp = FOOTPRINTS[spec.footprint];
      const perim = 2 * (fp.outerWidthMm + fp.outerDepthMm - 13.2);
      const weightGrams = Math.max(5, Math.round((perim * 3.2 * 2.5) / 1000 * 1.21));
      return {
        dimensionsMm: [Math.round(fp.outerWidthMm - 3.4), Math.round(fp.outerDepthMm - 3.4), 3],
        weightGrams,
        printMinutes: Math.round(weightGrams * 2.1 + 6),
        recommendedSettings:
          'Print FLADT i TPU 95A (100% infill · 0.16 mm lag · 0 supports!) — eller brug Ø3 mm silikonesnor!',
      };
    }

    case 'filament-drybox-lid': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const weightGrams = Math.round(((W * D * 5.2) / 1000) * PLA_G_PER_CM3);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), 12],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.85 + 18),
        recommendedSettings:
          'Print FLADT på den plane underside · 0.20 mm lag · 4 vægge (lufttæt!) · 0 supports!',
      };
    }

    case 'filament-drybox-silica-lid': {
      const drySpec = getFilamentDryboxSpec(spec.footprint);
      const roller = spec.roller || '608zz-rollers';
      const isPerBay = roller === 'alu-16mm';
      const lidW = Math.round(
        isPerBay
          ? drySpec.clearBayWidthMm - 1.2
          : drySpec.isSideways
            ? (roller === '608zz-rollers' ? 34 : 66) * 2 - 0.6
            : drySpec.innerW - 1.2,
      );
      const lidD = Math.round(
        isPerBay
          ? 131
          : drySpec.isSideways
            ? drySpec.innerD - 7
            : roller === '608zz-rollers'
              ? 67
              : 131,
      );
      const weightGrams = Math.max(5, Math.round(((lidW * lidD * 1.25) / 1000) * PLA_G_PER_CM3));
      return {
        dimensionsMm: [lidW, lidD, 3],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 8),
        recommendedSettings:
          'Print FLADT på bunden · 0.20 mm lag · 1,6 mm luftspalter (holder Ø2,5–4 mm silica-kugler 100 % inde!) · 0 supports!',
      };
    }

    case 'filament-drybox-clamp': {
      return {
        dimensionsMm: [20, 9, 11],
        weightGrams: 3,
        printMinutes: 7,
        recommendedSettings:
          'Print FLADT på siden (maks. klemmestyrke!) · PETG · 0.16 mm lag · 4 vægge · 100% infill · 0 supports!',
      };
    }

    case 'sustainer-body': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('sustainer', spec.heightU);
      const areaMm2 = W * D * 1.35 + 2 * (W + D) * H;
      const cm3 = (areaMm2 * 3.2) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.9 + H * 0.4);
      return {
        dimensionsMm: [Math.round(W), Math.round(H + 3), Math.round(D)],
        weightGrams,
        printMinutes,
        recommendedSettings:
          'Print LIGGENDE PÅ BAGSIDEN (åbning opad) · 0.20 mm lag · 3 vægge · 15% gyroid · 0 supports!',
      };
    }

    case 'open-tray': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H = getModuleOuterHeightMm('open-tray', 1);
      const areaMm2 = W * D * 1.35 + 2 * (W + D) * H;
      const cm3 = (areaMm2 * 2.8) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.8 + 18);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H + 4)],
        weightGrams,
        printMinutes,
        recommendedSettings: '0.20 mm lag · 3 vægge · 15% infill · Ingen supports',
      };
    }

    case 'roof': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm;
      const D = fp.outerDepthMm;
      const H =
        ROOF_META[spec.roofType].heightMm +
        (ROOF_META[spec.roofType].hasHandle ? 7 : 0);
      const thicknessFactor =
        spec.roofType === 'gridfinity-roof' || spec.roofType === 'bit-organizer-lid'
          ? 6.4
          : spec.roofType === 'catch-tray-lid'
            ? 6.6
            : spec.roofType === 'worktop-lid'
              ? 5.8
              : spec.roofType === 'gridfinity-only-lid'
                ? 5.0
                : spec.roofType === 'handle-lid'
                  ? 5.2
                  : 3.8;
      const cm3 = (W * D * thicknessFactor) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.85 + 20);
      const isTopDownRoof =
        spec.roofType === 'flat-lid' || spec.roofType === 'handle-lid';
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H)],
        weightGrams,
        printMinutes,
        recommendedSettings: isTopDownRoof
          ? 'Print PÅ HOVEDET (topfladen ned mod PEI-pladen) · 0.20 mm lag · 3 vægge · 0 supports!'
          : '0.20 mm lag · 3 vægge · 20% infill · Ingen supports',
      };
    }

    case 'base': {
      const fp = FOOTPRINTS[spec.footprint];
      const W = fp.outerWidthMm + (spec.baseType === 'caster-base' ? 6 : 0);
      const D =
        fp.outerDepthMm +
        (spec.baseType === 'caster-base'
          ? 6
          : spec.baseType === 'pegboard-base' || spec.baseType === 'skadis-base'
            ? 12
            : 0);
      const H =
        BASE_META[spec.baseType].heightMm +
        (spec.baseType === 'pegboard-base' || spec.baseType === 'skadis-base' ? 52 : 4);
      const thicknessFactor =
        spec.baseType === 'caster-base'
          ? 7.8
          : spec.baseType === 'pegboard-base' || spec.baseType === 'skadis-base'
            ? 6.4
            : spec.baseType === 'gridfinity-dock'
              ? 4.8
              : 4.2;
      const cm3 = (W * D * thicknessFactor) / 1000;
      const weightGrams = Math.round(cm3 * PLA_G_PER_CM3);
      const printMinutes = Math.round(weightGrams * 1.85 + 20);
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H)],
        weightGrams,
        printMinutes,
        recommendedSettings:
          spec.baseType === 'caster-base'
            ? '0.20 mm lag · 4 vægge · 30% gyroid (PETG anbefales)'
            : spec.baseType === 'pegboard-base' || spec.baseType === 'skadis-base'
              ? 'Print LIGGENDE PÅ BAGSIDEN · 0.20 mm lag · 4 vægge · 25% gyroid (PETG/PLA+) · 0 supports!'
              : '0.20 mm lag · 3 vægge · 20% infill · Ingen supports',
      };
    }

    case 'wall-cleat-rail': {
      const fp = FOOTPRINTS[spec.footprint];
      const railW = Math.round(fp.outerWidthMm - 28);
      const weightGrams = Math.max(18, Math.round(railW * 0.24));
      return {
        dimensionsMm: [railW, 26, 8],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 12),
        recommendedSettings:
          'Print FLADT på bagsiden · 0.20 mm lag · 4 vægge · 30% infill (PETG/PLA+) · 0 supports!',
      };
    }

    case 'skadis-hook': {
      return {
        dimensionsMm: [22, 14, 5],
        weightGrams: 3,
        printMinutes: 7,
        recommendedSettings:
          'Print FLADT på siden (maks. styrke i krogen!) · 0.16 mm lag · 4 vægge · 100% infill (PETG) · 0 supports!',
      };
    }

    case 'handle': {
      const fp = FOOTPRINTS[spec.footprint];
      const span = Math.round(Math.min(112, fp.outerWidthMm * 0.56));
      const weightGrams = Math.round(span * 0.52);
      const printMinutes = Math.round(weightGrams * 1.95 + 16);
      return {
        dimensionsMm: [span, 34, 30],
        weightGrams,
        printMinutes,
        recommendedSettings:
          'Print LIGGENDE PÅ SIDEN (maks. styrke) · 2× M3×16 mm skruer nedefra gennem låget · 4 vægge · 30% gyroid · 0 supports!',
      };
    }

    case 'latch': {
      return {
        dimensionsMm: [22, 21, 4],
        weightGrams: 3,
        printMinutes: 9,
        recommendedSettings: '0.16 mm lag · 4 vægge · 100% infill (PETG) · Limfri klik-montering med dobbelte side-modhager',
      };
    }

    case 'label-plate': {
      return {
        dimensionsMm: [42, 12, 2],
        weightGrams: 2,
        printMinutes: 4,
        recommendedSettings: '0.16 mm lag · 100% infill · Print fladt (skydes ind i skuffens sliske · ~4 min/stk)',
      };
    }

    case 'drawer-lock': {
      return {
        dimensionsMm: [18, 24, 19],
        weightGrams: 3,
        printMinutes: 10,
        recommendedSettings: 'Print med greb nedad · 1× M3×8 mm skrue bagfra · 0.16 mm lag · 4 vægge · 100% infill · 0 supports!',
      };
    }

    case 'drawer-lock-cam': {
      return {
        dimensionsMm: [36, 20, 6],
        weightGrams: 2,
        printMinutes: 8,
        recommendedSettings: 'Print FLADT i PETG (integreret returfjeder + Ø3,4 mm M3-hul) · 0.16 mm lag · 100% infill · 0 supports!',
      };
    }

    case 'drawer-slide': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = Math.round(fp.outerDepthMm - 14);
      const h = spec.isSlim ? 10 : 13;
      const weightGrams = Math.max(7, Math.round(len * 0.085));
      return {
        dimensionsMm: [len, h, 5],
        weightGrams,
        printMinutes: Math.round(weightGrams * 2.0 + 6),
        recommendedSettings:
          'Print FLADT på langs (laglinjer i glideretning) · PETG · 4 vægge · 0.16 mm lag',
      };
    }

    case 'slide-stopper': {
      return {
        dimensionsMm: [13, 4, 3],
        weightGrams: 2,
        printMinutes: 5,
        recommendedSettings: 'Print FLADT · 0.16 mm lag · 100% infill (PETG) · 0 supports!',
      };
    }

    case 'gridfinity-bin': {
      const W = spec.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
      const D = spec.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
      const H = spec.heightU * GRIDFINITY_UNIT_H;
      const kind = spec.moduleKind || 'bin';
      const isSolidHolder =
        kind === 'bit-holder' ||
        kind === 'driver-rack' ||
        kind === 'battery-holder' ||
        kind === 'sd-usb-holder';

      let cm3 = 0;
      if (isSolidHolder) {
        // Solid perforated Gridfinity holder block (~30% solid equivalent with 15% infill + hole walls)
        cm3 = (W * D * H * 0.34) / 1000;
      } else {
        const baseVol = W * D * 4.4;
        const wallVol = 2 * (W + D) * (H - 7) * 1.7;
        const divVol =
          ((spec.divX - 1) * D + (spec.divY - 1) * W) * Math.max(0, H - 10) * 1.2;
        const extrasVol = (spec.scoop ? W * 55 : 0) + (spec.labelLip ? W * 20 : 0);
        cm3 = (baseVol + wallVol + divVol + extrasVol) / 1000;
      }
      const weightGrams = Math.max(8, Math.round(cm3 * PLA_G_PER_CM3 * 0.88));
      const printMinutes = Math.max(18, Math.round(weightGrams * 1.85 + 8));
      return {
        dimensionsMm: [Math.round(W), Math.round(D), Math.round(H)],
        weightGrams,
        printMinutes,
        recommendedSettings: spec.magnets
          ? '0.20 mm lag · 2-3 vægge · 15% infill · Klar til 6×2 mm magneter'
          : '0.20 mm lag · 2-3 vægge · 10-15% infill · Ingen supports',
      };
    }

    case 'gridfinity-baseplate': {
      const W = spec.cols * GRIDFINITY_PITCH;
      const D = spec.rows * GRIDFINITY_PITCH;
      const weightGrams = Math.max(12, Math.round(spec.cols * spec.rows * 4.8));
      return {
        dimensionsMm: [W, D, 5],
        weightGrams,
        printMinutes: Math.round(weightGrams * 1.9 + 10),
        recommendedSettings: '0.20 mm lag · 3 vægge · 100% vægfyld · Ingen supports',
      };
    }

    case 'tolerance-test-plate':
      return {
        dimensionsMm: [84, 56, 14],
        weightGrams: 11,
        printMinutes: 16,
        recommendedSettings:
          'Print FLADT på bunden · 0.20 mm lag · 3 vægge · 0 supports — tester svalehaler, T-spor, sliske, 608ZZ, Ø16 alurør, PC4-M10 & M3!',
      };

    case 'tolerance-test-plug':
      return {
        dimensionsMm: [46, 30, 14],
        weightGrams: 5,
        printMinutes: 9,
        recommendedSettings:
          'Print FLADT på bunden · 0.20 mm lag · 3 vægge · 0 supports — modpart til Tolerance-testpladen + Ø7,8 mm 608ZZ-tap & Ø13,7 mm alu-prop!',
      };
  }
}

export function getCanonicalPartFilename(spec: PartGeometrySpec): string {
  switch (spec.kind) {
    case 'drawer-housing':
      if (spec.isTriple) return `ModuBox_${spec.footprint}_TripleMicroHus.stl`;
      if (spec.isSplit) return `ModuBox_${spec.footprint}_${spec.heightU}U_SplitSkuffeHus.stl`;
      return spec.isDouble
        ? `ModuBox_${spec.footprint}_DobbeltSkuffeHus.stl`
        : `ModuBox_${spec.footprint}_${spec.heightU}U_SkuffeHus.stl`;
    case 'drawer-tray':
      if (spec.isTripleSlice) return `ModuBox_${spec.footprint}_MicroSkuffeBakke.stl`;
      if (spec.splitSide) {
        const tag = spec.splitSide === 'left' ? 'Venstre' : 'Hoejre';
        return `ModuBox_${spec.footprint}_${spec.heightU}U_SplitSkuffe_${tag}.stl`;
      }
      return spec.isDoubleHalf
        ? `ModuBox_${spec.footprint}_LavSkuffeBakke_1U.stl`
        : `ModuBox_${spec.footprint}_${spec.heightU}U_SkuffeBakke.stl`;
    case 'drawer-facade':
      if (spec.isTripleSlice) return `ModuBox_${spec.footprint}_MicroSkuffeFacade.stl`;
      if (spec.splitSide) {
        const tag = spec.splitSide === 'left' ? 'Venstre' : 'Hoejre';
        return `ModuBox_${spec.footprint}_${spec.heightU}U_SplitFacade_${tag}.stl`;
      }
      return spec.isDoubleHalf
        ? `ModuBox_${spec.footprint}_LavSkuffeFacade_1U.stl`
        : `ModuBox_${spec.footprint}_${spec.heightU}U_SkuffeFacade.stl`;
    case 'sustainer-body':
      return `ModuBox_${spec.footprint}_${spec.heightU}U_Vaerktoejskasse.stl`;
    case 'organizer-case':
      return `ModuBox_${spec.footprint}_${spec.heightU}U_SortimentsKasse.stl`;
    case 'organizer-clear-lid':
      return `ModuBox_${spec.footprint}_SortimentKlartLaag.stl`;
    case 'organizer-clasp':
      return `ModuBox_SortimentHaspe.stl`;
    case 'tilt-bin-housing':
      return `ModuBox_${spec.footprint}_VippeSkuffeHus.stl`;
    case 'tilt-bin-hopper':
      return `ModuBox_${spec.footprint}_VippeBeholder_${spec.compartments}Rum.stl`;
    case 'tool-caddy':
      return `ModuBox_${spec.footprint}_${spec.heightU}U_VaerktoejsCaddy.stl`;
    case 'cable-spool-body':
      return `ModuBox_${spec.footprint}_SpoleDispenser_${spec.spools}Rum.stl`;
    case 'cable-spool-axle':
      return `ModuBox_${spec.footprint}_SpoleAksel.stl`;
    case 'filament-drybox-body': {
      const fitTag = (spec.fitting || 'pc4-m10') === 'pc4-m10' ? 'PC4M10' : 'PTFE';
      const roll = spec.roller || '608zz-rollers';
      const rollTag =
        roll === '608zz-rollers'
          ? 'AMS608ZZ'
          : roll === 'printed-28mm'
            ? 'Print28mm'
            : 'Alu16mm';
      return `ModuBox_${spec.footprint}_FilamentDrybox_${spec.spools}Spole_${rollTag}_${fitTag}.stl`;
    }
    case 'filament-drybox-axle':
      return `ModuBox_${spec.footprint}_FilamentAksel_28mm.stl`;
    case 'filament-drybox-alu-cap':
      return `ModuBox_Drybox_Alu16Prop.stl`;
    case 'filament-drybox-608-pin':
      return `ModuBox_Drybox_608ZZ_Pin.stl`;
    case 'filament-drybox-gasket':
      return `ModuBox_${spec.footprint}_FilamentPakning_TPU.stl`;
    case 'filament-drybox-lid':
      return `ModuBox_${spec.footprint}_FilamentTaetLaag.stl`;
    case 'filament-drybox-silica-lid':
      return `ModuBox_${spec.footprint}_DryboxSilicaRistLaag${(spec.roller || '608zz-rollers') === '608zz-rollers' ? '_AMS608ZZ' : (spec.roller || '608zz-rollers') === 'alu-16mm' ? '_PerRum' : ''}.stl`;
    case 'filament-drybox-clamp':
      return `ModuBox_DryboxKlemLaas.stl`;
    case 'open-tray':
      return `ModuBox_${spec.footprint}_AabenBakke.stl`;
    case 'roof': {
      const roofTagMap: Record<typeof spec.roofType, string> = {
        'handle-lid': 'KunHaandtag',
        'gridfinity-roof': 'HaandtagOgGridfinity',
        'gridfinity-only-lid': 'KunGridfinity',
        'catch-tray-lid': 'SkaalOpbevaring',
        'worktop-lid': 'ArbejdspladeLaag',
        'bit-organizer-lid': 'BitOrganizerLaag',
        'flat-lid': 'FladtLaag',
        'no-lid': 'IngenTop',
      };
      return `ModuBox_${spec.footprint}_Top_${roofTagMap[spec.roofType]}.stl`;
    }
    case 'base': {
      const baseTagMap: Record<typeof spec.baseType, string> = {
        'standard-feet': 'StandardFoedder',
        'gridfinity-dock': 'GridfinityDock',
        'pegboard-base': 'VaegKlikDock',
        'skadis-base': 'SkadisKlikDock',
        'caster-base': 'RullevognHjulbase',
      };
      return `ModuBox_${spec.footprint}_Bund_${baseTagMap[spec.baseType]}.stl`;
    }
    case 'wall-cleat-rail':
      return `ModuBox_${spec.footprint}_VaegSkinne.stl`;
    case 'skadis-hook':
      return `ModuBox_SkadisKlikKrog.stl`;
    case 'handle':
      return `ModuBox_${spec.footprint}_Baerehaandtag.stl`;
    case 'latch':
      return `ModuBox_BundKlikLaas.stl`;
    case 'label-plate':
      return `ModuBox_EtiketPlade.stl`;
    case 'drawer-lock':
      return `ModuBox_SkuffeDrejeLaas.stl`;
    case 'drawer-lock-cam':
      return `ModuBox_SkuffeLaasePal.stl`;
    case 'drawer-rail-outer':
      return `ModuBox_${spec.footprint}_YdreSkinneKanal${spec.isSlim ? '_Micro' : ''}.stl`;
    case 'drawer-slide':
      return `ModuBox_${spec.footprint}_TeleskopSkinne${spec.isSlim ? '_Micro' : ''}.stl`;
    case 'slide-stopper':
      return `ModuBox_SkinneKlikStop.stl`;
    case 'gridfinity-bin': {
      const kind = spec.moduleKind || 'bin';
      const kindTagMap: Record<typeof kind, string> = {
        bin: 'Boks',
        'bit-holder': 'BitHolder',
        'driver-rack': 'VaerktoejHolder',
        'battery-holder': `Batteri_${spec.batteryType || 'AA'}`,
        'sd-usb-holder': 'SD_USB_Holder',
        'caliper-tray': 'VaerktoejsVugge',
        'parts-cup': 'PlukkeSkaal',
      };
      const divTag =
        kind === 'bin' && (spec.divX > 1 || spec.divY > 1)
          ? `_Div${spec.divX}x${spec.divY}`
          : '';
      const scoopTag = kind === 'bin' && spec.scoop ? '_Scoop' : '';
      const lipTag = kind === 'bin' && spec.labelLip ? '_Etiket' : '';
      const magTag = spec.magnets ? '_Mag6x2' : '';
      return `Gridfinity_${kindTagMap[kind]}_${spec.w}x${spec.d}_${spec.heightU}u${divTag}${scoopTag}${lipTag}${magTag}.stl`;
    }
    case 'gridfinity-baseplate':
      return `Gridfinity_Bundplade_${spec.cols}x${spec.rows}.stl`;
    case 'tolerance-test-plate':
      return `ModuBox_ToleranceTestPlade.stl`;
    case 'tolerance-test-plug':
      return `ModuBox_ToleranceTestStik.stl`;
  }
}

/**
 * Generates the complete deduplicated BOM / Print Plan from a ModuBoxDesign.
 */
export function buildBom(design: ModuBoxDesign, lang?: Lang): BomSummary {
  const effectiveLang = lang ?? getCurrentLang();
  const map = new Map<string, PrintPartItem>();
  const fp = FOOTPRINTS[design.footprint];

  function addPart(
    key: string,
    filename: string,
    folder: PrintPartItem['folder'],
    title: string,
    subtitle: string,
    category: PrintPartItem['category'],
    colorHex: string,
    qty: number,
    usedInLabel: string,
    geometrySpec: PartGeometrySpec,
  ) {
    const existing = map.get(key);
    if (existing) {
      existing.quantity += qty;
      if (!existing.usedIn.includes(usedInLabel)) {
        existing.usedIn.push(usedInLabel);
      }
      return;
    }
    const est = estimatePartMetrics(geometrySpec);
    map.set(key, {
      key,
      filename,
      folder,
      title,
      subtitle,
      category,
      quantity: qty,
      colorHex,
      colorName: getColorName(colorHex, effectiveLang),
      dimensionsMm: est.dimensionsMm,
      weightGramsPerUnit: est.weightGrams,
      printMinutesPerUnit: est.printMinutes,
      usedIn: [usedInLabel],
      noSupports: true,
      recommendedSettings: est.recommendedSettings,
      geometrySpec,
    });
  }

  // 1. Base plate
  const baseSpec: PartGeometrySpec = {
    kind: 'base',
    footprint: design.footprint,
    baseType: design.base,
  };
  addPart(
    `base-${design.footprint}-${design.base}-${design.bodyColor}`,
    getCanonicalPartFilename(baseSpec),
    '02_Top_og_Hardware',
    `Bundmodul (${BASE_META[design.base].name})`,
    `Størrelse ${design.footprint} (${fp.gridCols}×${fp.gridRows} Gridfinity)`,
    'base',
    design.bodyColor,
    1,
    'Bund',
    baseSpec,
  );

  // 1B. Companion wall rail or IKEA SKÅDIS click-in PETG hooks (0 lim, 0 supports!)
  if (design.base === 'pegboard-base') {
    const railSpec: PartGeometrySpec = {
      kind: 'wall-cleat-rail',
      footprint: design.footprint,
    };
    addPart(
      `wall-rail-${design.footprint}-${design.accentColor}`,
      getCanonicalPartFilename(railSpec),
      '02_Top_og_Hardware',
      `45° French-Cleat Vægskinne (${design.footprint})`,
      'Skrues direkte på væggen med 4 mm vægskruer — ModuBox klik-docken hænges lige ned over kanten (0 lim!)',
      'hardware',
      design.accentColor,
      1,
      'Vægmontering',
      railSpec,
    );
  } else if (design.base === 'skadis-base') {
    const hookCount = getSkadisHookPositionsX(design.footprint).length;
    addPart(
      `skadis-hook-${design.accentColor}`,
      getCanonicalPartFilename({ kind: 'skadis-hook' }),
      '02_Top_og_Hardware',
      `IKEA SKÅDIS Klik-kroge (40 mm raster)`,
      `Skydes ind i T-svalehale-sporene på SkadisKlikDock (4,6 mm i 5,0 mm slids · printes fladt i PETG · 0 supports!)`,
      'hardware',
      design.accentColor,
      hookCount,
      'IKEA SKÅDIS-montering',
      { kind: 'skadis-hook' },
    );
  }

  // 2. Roof + optional handle (skipped cleanly when user chooses 'no-lid')
  if (design.roof !== 'no-lid') {
    const roofSpec: PartGeometrySpec = {
      kind: 'roof',
      footprint: design.footprint,
      roofType: design.roof,
    };
    addPart(
      `roof-${design.footprint}-${design.roof}-${design.bodyColor}`,
      getCanonicalPartFilename(roofSpec),
      '02_Top_og_Hardware',
      `Topmodul (${ROOF_META[design.roof].name})`,
      `Størrelse ${design.footprint}`,
      'roof',
      design.bodyColor,
      1,
      'Top-låg',
      roofSpec,
    );

    if (ROOF_META[design.roof].hasHandle) {
      addPart(
        `handle-${design.footprint}-charcoal`,
        `ModuBox_${design.footprint}_Baerehaandtag.stl`,
        '02_Top_og_Hardware',
        'Kompakt bærehåndtag',
        `Skulpturelt mørkt topgreb til ${design.footprint} — skrues limfrit fast nedefra med 2× M3×16 mm skruer`,
        'hardware',
        '#23262a',
        1,
        'Top-låg',
        { kind: 'handle', footprint: design.footprint },
      );
    }
  }

  // 3. Body modules + drawers + telescopic slides + labels + drawer locks + latches + Gridfinity bins
  let totalStackModulesH = 0;
  let totalLabelPlates = 0;
  let totalDrawerLocks = 0;
  let totalStandardSlides = 0;
  let totalSlimSlides = 0;

  design.modules.forEach((mod, idx) => {
    const modColor = mod.bodyColor || design.bodyColor;
    const modRef = `#${idx + 1} ${mod.label || BODY_TYPE_META[mod.type].shortName}`;
    totalStackModulesH += getModuleOuterHeightMm(mod.type, mod.heightU, design.footprint);

    if (mod.type === 'drawer') {
      addPart(
        `housing-${design.footprint}-${mod.heightU}U-${modColor}`,
        `ModuBox_${design.footprint}_${mod.heightU}U_SkuffeHus.stl`,
        '01_Bodyer',
        `Skuffehus ${design.footprint} (${mod.heightU}U)`,
        `Ydre body-skal med skinner og stabelkant`,
        'body',
        modColor,
        1,
        modRef,
        { kind: 'drawer-housing', footprint: design.footprint, heightU: mod.heightU },
      );

      addPart(
        `tray-${design.footprint}-${mod.heightU}U-charcoal`,
        `ModuBox_${design.footprint}_${mod.heightU}U_SkuffeBakke.stl`,
        '01_Bodyer',
        `Skuffekasse ${design.footprint} (${mod.heightU}U)`,
        `Mørk skuffekasse med ${fp.gridCols}×${fp.gridRows} Gridfinity-bund & lodrette T-svalehaler til limfri facade`,
        'drawer',
        '#23262a',
        1,
        modRef,
        { kind: 'drawer-tray', footprint: design.footprint, heightU: mod.heightU },
      );
      const fSpec: PartGeometrySpec = {
        kind: 'drawer-facade',
        footprint: design.footprint,
        heightU: mod.heightU,
      };
      addPart(
        `facade-${design.footprint}-${mod.heightU}U-${design.drawerColor}`,
        getCanonicalPartFilename(fSpec),
        '01_Bodyer',
        `Klik-på Facade ${design.footprint} (${mod.heightU}U)`,
        'Separat afrundet frontplade (skydes på T-svalehaler, låses af drejeknappen — 0 lim!) med 3-sidet top-sliske',
        'drawer',
        design.drawerColor,
        1,
        modRef,
        fSpec,
      );
      totalDrawerLocks += 1;
      totalStandardSlides += 2;
      totalLabelPlates += 1;
    } else if (mod.type === 'double-drawer') {
      addPart(
        `housing-double-${design.footprint}-${modColor}`,
        `ModuBox_${design.footprint}_DobbeltSkuffeHus.stl`,
        '01_Bodyer',
        `Dobbelt skuffehus ${design.footprint} (2×1U)`,
        `Hus med midterhylde til to lave 1U-skuffer`,
        'body',
        modColor,
        1,
        modRef,
        {
          kind: 'drawer-housing',
          footprint: design.footprint,
          heightU: 2,
          isDouble: true,
        },
      );

      addPart(
        `tray-doublehalf-${design.footprint}-charcoal`,
        `ModuBox_${design.footprint}_LavSkuffeBakke_1U.stl`,
        '01_Bodyer',
        `Lav skuffekasse ${design.footprint} (til dobbelt hus)`,
        `Mørk slank skuffekasse med ${fp.gridCols}×${fp.gridRows} Gridfinity-bund`,
        'drawer',
        '#23262a',
        2,
        modRef,
        {
          kind: 'drawer-tray',
          footprint: design.footprint,
          heightU: 1,
          isDoubleHalf: true,
        },
      );
      const dfSpec: PartGeometrySpec = {
        kind: 'drawer-facade',
        footprint: design.footprint,
        heightU: 1,
        isDoubleHalf: true,
      };
      addPart(
        `facade-doublehalf-${design.footprint}-${design.drawerColor}`,
        getCanonicalPartFilename(dfSpec),
        '01_Bodyer',
        `Klik-på Facade ${design.footprint} (til dobbelt hus)`,
        'Separat lav afrundet frontplade med forsænket dreje-greb',
        'drawer',
        design.drawerColor,
        2,
        modRef,
        dfSpec,
      );
      totalDrawerLocks += 2;
      totalStandardSlides += 4;
      totalLabelPlates += 2;
    } else if (mod.type === 'split-drawer') {
      const [lc, rc] = getSplitDrawerCols(design.footprint);
      const hSpec: PartGeometrySpec = {
        kind: 'drawer-housing',
        footprint: design.footprint,
        heightU: mod.heightU,
        isSplit: true,
      };
      addPart(
        `housing-split-${design.footprint}-${mod.heightU}U-${modColor}`,
        getCanonicalPartFilename(hSpec),
        '01_Bodyer',
        `Split-skuffehus ${design.footprint} (${mod.heightU}U)`,
        `Hus med lodret midtervæg til 2 side-om-side skuffer (${lc}+${rc} kol.)`,
        'body',
        modColor,
        1,
        modRef,
        hSpec,
      );
      const leftSpec: PartGeometrySpec = {
        kind: 'drawer-tray',
        footprint: design.footprint,
        heightU: mod.heightU,
        splitSide: 'left',
      };
      const rightSpec: PartGeometrySpec = {
        kind: 'drawer-tray',
        footprint: design.footprint,
        heightU: mod.heightU,
        splitSide: 'right',
      };
      const leftFSpec: PartGeometrySpec = {
        kind: 'drawer-facade',
        footprint: design.footprint,
        heightU: mod.heightU,
        splitSide: 'left',
      };
      const rightFSpec: PartGeometrySpec = {
        kind: 'drawer-facade',
        footprint: design.footprint,
        heightU: mod.heightU,
        splitSide: 'right',
      };
      addPart(
        `tray-split-l-${design.footprint}-${mod.heightU}U-charcoal`,
        getCanonicalPartFilename(leftSpec),
        '01_Bodyer',
        `Split-skuffekasse Venstre ${design.footprint} (${mod.heightU}U)`,
        `Mørk halv skuffekasse (${lc}×${fp.gridRows} Gridfinity) til klik-på facade`,
        'drawer',
        '#23262a',
        1,
        modRef,
        leftSpec,
      );
      addPart(
        `tray-split-r-${design.footprint}-${mod.heightU}U-charcoal`,
        getCanonicalPartFilename(rightSpec),
        '01_Bodyer',
        `Split-skuffekasse Højre ${design.footprint} (${mod.heightU}U)`,
        `Mørk halv skuffekasse (${rc}×${fp.gridRows} Gridfinity) til klik-på facade`,
        'drawer',
        '#23262a',
        1,
        modRef,
        rightSpec,
      );
      addPart(
        `facade-split-l-${design.footprint}-${mod.heightU}U-${design.drawerColor}`,
        getCanonicalPartFilename(leftFSpec),
        '01_Bodyer',
        `Split Klik-på Facade Venstre ${design.footprint} (${mod.heightU}U)`,
        'Separat afrundet frontplade med forsænket dreje-greb',
        'drawer',
        design.drawerColor,
        1,
        modRef,
        leftFSpec,
      );
      addPart(
        `facade-split-r-${design.footprint}-${mod.heightU}U-${design.drawerColor}`,
        getCanonicalPartFilename(rightFSpec),
        '01_Bodyer',
        `Split Klik-på Facade Højre ${design.footprint} (${mod.heightU}U)`,
        'Separat afrundet frontplade med forsænket dreje-greb',
        'drawer',
        design.drawerColor,
        1,
        modRef,
        rightFSpec,
      );
      totalDrawerLocks += 2;
      totalStandardSlides += 4;
      if (mod.heightU >= 2) totalLabelPlates += 2;
    } else if (mod.type === 'triple-drawer') {
      const hSpec: PartGeometrySpec = {
        kind: 'drawer-housing',
        footprint: design.footprint,
        heightU: 3,
        isTriple: true,
      };
      addPart(
        `housing-triple-${design.footprint}-${modColor}`,
        getCanonicalPartFilename(hSpec),
        '01_Bodyer',
        `3× Micro-skuffehus ${design.footprint}`,
        `Stift 3-etagers hus til 3 ekstra-lave sortimentsskuffer`,
        'body',
        modColor,
        1,
        modRef,
        hSpec,
      );
      const tSpec: PartGeometrySpec = {
        kind: 'drawer-tray',
        footprint: design.footprint,
        heightU: 1,
        isTripleSlice: true,
      };
      const tfSpec: PartGeometrySpec = {
        kind: 'drawer-facade',
        footprint: design.footprint,
        heightU: 1,
        isTripleSlice: true,
      };
      addPart(
        `tray-triple-${design.footprint}-charcoal`,
        getCanonicalPartFilename(tSpec),
        '01_Bodyer',
        `Micro-skuffekasse ${design.footprint} (3u høj)`,
        `Mørk ekstra-lav sortimentsskuffe med ${fp.gridCols}×${fp.gridRows} Gridfinity-bund`,
        'drawer',
        '#23262a',
        3,
        modRef,
        tSpec,
      );
      addPart(
        `facade-triple-${design.footprint}-${design.drawerColor}`,
        getCanonicalPartFilename(tfSpec),
        '01_Bodyer',
        `Micro Klik-på Facade ${design.footprint}`,
        'Separat lav frontplade til 3× Micro-skuffer med integreret dreje-greb',
        'drawer',
        design.drawerColor,
        3,
        modRef,
        tfSpec,
      );
      totalDrawerLocks += 3;
      totalSlimSlides += 6;
      totalLabelPlates += 3;
    } else if (mod.type === 'sustainer') {
      addPart(
        `sustainer-${design.footprint}-${mod.heightU}U-${modColor}`,
        `ModuBox_${design.footprint}_${mod.heightU}U_Vaerktoejskasse.stl`,
        '01_Bodyer',
        `Dyb værktøjskasse ${design.footprint} (${mod.heightU}U)`,
        `Åben stabelbar kasse med ${fp.gridCols}×${fp.gridRows} Gridfinity-bund`,
        'body',
        modColor,
        1,
        modRef,
        { kind: 'sustainer-body', footprint: design.footprint, heightU: mod.heightU },
      );
      totalLabelPlates += 1;
    } else if (mod.type === 'organizer-case') {
      const cSpec: PartGeometrySpec = {
        kind: 'organizer-case',
        footprint: design.footprint,
        heightU: mod.heightU,
      };
      addPart(
        `org-case-${design.footprint}-${mod.heightU}U-${modColor}`,
        getCanonicalPartFilename(cSpec),
        '01_Bodyer',
        `Sortimentskasse ${design.footprint} (${mod.heightU}U)`,
        `Spildsikker kasse med hængsler, front-hasper & ${fp.gridCols}×${fp.gridRows} Gridfinity-bund`,
        'body',
        modColor,
        1,
        modRef,
        cSpec,
      );
      const lidSpec: PartGeometrySpec = {
        kind: 'organizer-clear-lid',
        footprint: design.footprint,
      };
      addPart(
        `org-lid-${design.footprint}-${modColor}`,
        getCanonicalPartFilename(lidSpec),
        '02_Top_og_Hardware',
        `Hængslet støvlåg til sortimentskasse ${design.footprint}`,
        `Flugtende solidt låg (W×D×5 mm) i samme farve som kassen med forsænkede haspe-kanter og 45° top-svalehaler`,
        'roof',
        modColor,
        1,
        modRef,
        lidSpec,
      );
      addPart(
        `org-clasp-${design.accentColor}`,
        getCanonicalPartFilename({ kind: 'organizer-clasp' }),
        '02_Top_og_Hardware',
        'Front-haspe til sortimentskasse',
        'Forsænket vippe-haspe (0,60 mm under kassens topkant — 0 kollision med låg/kasse ovenpå!)',
        'hardware',
        design.accentColor,
        2,
        modRef,
        { kind: 'organizer-clasp' },
      );
    } else if (mod.type === 'tilt-bin') {
      const comps = mod.subCount || 3;
      const hSpec: PartGeometrySpec = {
        kind: 'tilt-bin-housing',
        footprint: design.footprint,
      };
      addPart(
        `tilt-housing-${design.footprint}-${modColor}`,
        getCanonicalPartFilename(hSpec),
        '01_Bodyer',
        `Vippe-skuffehus ${design.footprint}`,
        `Hus med indbyggede bund-hængselslejer og topstop`,
        'body',
        modColor,
        1,
        modRef,
        hSpec,
      );
      const hopSpec: PartGeometrySpec = {
        kind: 'tilt-bin-hopper',
        footprint: design.footprint,
        compartments: comps,
      };
      addPart(
        `tilt-hopper-${design.footprint}-${comps}-${design.drawerColor}`,
        getCanonicalPartFilename(hopSpec),
        '01_Bodyer',
        `Vippe-beholder ${design.footprint} (${comps} rum)`,
        `42° vippende front-rum med integrerede hængseltappe og skillerum`,
        'drawer',
        design.drawerColor,
        1,
        modRef,
        hopSpec,
      );
      totalLabelPlates += 1;
    } else if (mod.type === 'tool-caddy') {
      const cSpec: PartGeometrySpec = {
        kind: 'tool-caddy',
        footprint: design.footprint,
        heightU: mod.heightU,
      };
      addPart(
        `caddy-${design.footprint}-${mod.heightU}U-${modColor}`,
        getCanonicalPartFilename(cSpec),
        '01_Bodyer',
        `Værktøjs-Caddy ${design.footprint} (${mod.heightU}U)`,
        `Bærbar caddy med midtergreb, side-værktøjsholdere og Gridfinity-bund`,
        'body',
        modColor,
        1,
        modRef,
        cSpec,
      );
    } else if (mod.type === 'cable-spool') {
      const spools = mod.subCount || 3;
      const bSpec: PartGeometrySpec = {
        kind: 'cable-spool-body',
        footprint: design.footprint,
        spools,
      };
      addPart(
        `spool-body-${design.footprint}-${spools}-${modColor}`,
        getCanonicalPartFilename(bSpec),
        '01_Bodyer',
        `Kabel- & Spole-dispenser ${design.footprint} (${spools} rum)`,
        `Dispenser med spole-skillerum og ${spools} front-udgange til ledning/tin/tape`,
        'body',
        modColor,
        1,
        modRef,
        bSpec,
      );
      const aSpec: PartGeometrySpec = {
        kind: 'cable-spool-axle',
        footprint: design.footprint,
      };
      addPart(
        `spool-axle-${design.footprint}-${design.accentColor}`,
        getCanonicalPartFilename(aSpec),
        '02_Top_og_Hardware',
        `Aftagelig spole-aksel ${design.footprint}`,
        `Ø17 mm spindel til ruller (loddetin, krympeflex, ledning, tape)`,
        'hardware',
        design.accentColor,
        1,
        modRef,
        aSpec,
      );
    } else if (mod.type === 'filament-drybox') {
      const drySpec = getFilamentDryboxSpec(design.footprint);
      const maxSpools = Math.max(1, drySpec.maxSpools || 3);
      const spools = Math.max(1, Math.min(maxSpools, mod.subCount || maxSpools));
      const fitting = mod.filamentFitting || 'pc4-m10';
      const roller = mod.filamentRoller || '608zz-rollers';
      const hasHygro = mod.filamentHygrometer !== false;
      const bayLidCount = roller === 'alu-16mm' ? maxSpools : 1;
      const rollerLabel =
        roller === '608zz-rollers'
          ? 'AMS 608ZZ bund-ruller'
          : roller === 'printed-28mm'
            ? 'Ø28 mm printet aksel'
            : `Jem & Fix Ø16 mm alurør (${spools}× 72 mm)`;
      const bodySpec: PartGeometrySpec = {
        kind: 'filament-drybox-body',
        footprint: design.footprint,
        spools,
        fitting,
        roller,
        hygrometer: hasHygro,
      };
      addPart(
        `fil-body-${design.footprint}-${spools}-${roller}-${fitting}-${hasHygro}-${modColor}`,
        getCanonicalPartFilename(bodySpec),
        '01_Bodyer',
        `3D-Print Filament Drybox ${design.footprint} (${spools}× 1 kg · Ø200×67 mm)`,
        `Pladsoptimeret 1 kg boks (${drySpec.totalH} mm høj · ${rollerLabel} · 12 mm silica-bund m. låg · ${spools}× ${fitting === 'pc4-m10' ? 'PC4-M10 B0CZLH5QZB' : 'Ø4,2 mm PTFE'}${hasHygro ? ' · Ø41,5 mm hygrometer' : ''})`,
        'body',
        modColor,
        1,
        modRef,
        bodySpec,
      );
      if (roller === 'alu-16mm') {
        addPart(
          `fil-alucap-${design.accentColor}`,
          getCanonicalPartFilename({ kind: 'filament-drybox-alu-cap' }),
          '02_Top_og_Hardware',
          `Endepropper til separate 72 mm Jem & Fix Ø16 mm Alurør`,
          `${spools * 2}× prespasnings-endepropper (2 pr. kort 72 mm alurør · Ø13,7 mm prespasning i varenr. 9032127 · 0 lim, 0 supports)`,
          'hardware',
          design.accentColor,
          spools * 2,
          modRef,
          { kind: 'filament-drybox-alu-cap' },
        );
      } else if (roller === '608zz-rollers') {
        addPart(
          `fil-608pin-${design.accentColor}`,
          getCanonicalPartFilename({ kind: 'filament-drybox-608-pin' }),
          '02_Top_og_Hardware',
          `Klik-akselpinde til 608ZZ kuglelejer`,
          `${spools * 4}× Ø7,8 mm akselpinde (4 pr. 1 kg spole) til standard 608ZZ / 608-2RS kuglelejer (0 skruer, 0 supports)`,
          'hardware',
          design.accentColor,
          spools * 4,
          modRef,
          { kind: 'filament-drybox-608-pin' },
        );
      } else {
        const axleSpec: PartGeometrySpec = {
          kind: 'filament-drybox-axle',
          footprint: design.footprint,
        };
        addPart(
          `fil-axle-${design.footprint}-charcoal`,
          getCanonicalPartFilename(axleSpec),
          '02_Top_og_Hardware',
          `Kraftig Ø28 mm Filament-aksel ${design.footprint}`,
          `Aftagelig 3D-printet spole-aksel til op til ${spools}× standard 1 kg (Ø200×67 mm) spoler (0 supports)`,
          'hardware',
          '#23262a',
          1,
          modRef,
          axleSpec,
        );
      }
      const gasketSpec: PartGeometrySpec = {
        kind: 'filament-drybox-gasket',
        footprint: design.footprint,
      };
      addPart(
        `fil-gasket-${design.footprint}-tpu`,
        getCanonicalPartFilename(gasketSpec),
        '02_Top_og_Hardware',
        `Printbar TPU-pakning til Filament Drybox ${design.footprint}`,
        `TPU 95A tætningsring (3,2×2,65 mm) der gør beholderen fugttæt (eller brug Ø3 mm silikonesnor)`,
        'hardware',
        '#ea580c',
        1,
        modRef,
        gasketSpec,
      );
      const lidSpec: PartGeometrySpec = {
        kind: 'filament-drybox-lid',
        footprint: design.footprint,
      };
      addPart(
        `fil-lid-${design.footprint}-${modColor}`,
        getCanonicalPartFilename(lidSpec),
        '02_Top_og_Hardware',
        `Lufttæt kompressionslåg til Filament Drybox ${design.footprint}`,
        `Solidt låg (W×D×8 mm) der klemmer TPU-pakningen tæt + 45° top-svalehaler til stabling`,
        'roof',
        modColor,
        1,
        modRef,
        lidSpec,
      );
      const silicaLidSpec: PartGeometrySpec = {
        kind: 'filament-drybox-silica-lid',
        footprint: design.footprint,
        roller,
      };
      addPart(
        `fil-silicalid-${design.footprint}-${roller}-charcoal`,
        getCanonicalPartFilename(silicaLidSpec),
        '02_Top_og_Hardware',
        roller === 'alu-16mm'
          ? `Klik-ristlåg til silica-gel pr. rum (${bayLidCount} stk.)`
          : `Klik-ristlåg til silica-gel fugtkugler ${design.footprint}`,
        roller === 'alu-16mm'
          ? `${bayLidCount}× individuelle perforerede 2 mm rum-låg (68×131 mm · 1,6 mm spalter) — klikkes i mellem hver spole-holder så fugtkugler aldrig falder ud!`
          : `Perforeret 2 mm bundlåg m. 1,6 mm spalter og klik-lås — holder fugtkuglerne 100 % på plads selv hvis boksen vendes (0 supports)`,
        'hardware',
        '#23262a',
        bayLidCount,
        modRef,
        silicaLidSpec,
      );
      addPart(
        `fil-clamp-${design.accentColor}`,
        getCanonicalPartFilename({ kind: 'filament-drybox-clamp' }),
        '02_Top_og_Hardware',
        `Kompressions-klemlåse til Filament Drybox`,
        `4× PETG klemlåse (2 foran + 2 bagpå) der presser kompressionslåget tæt mod TPU-pakningen (0 lim!)`,
        'hardware',
        design.accentColor,
        4,
        modRef,
        { kind: 'filament-drybox-clamp' },
      );
    } else {
      addPart(
        `opentray-${design.footprint}-${modColor}`,
        `ModuBox_${design.footprint}_AabenBakke.stl`,
        '01_Bodyer',
        `Åben værktøjsbakke ${design.footprint}`,
        `Lav top/mellembakke med ${fp.gridCols}×${fp.gridRows} Gridfinity-bund`,
        'body',
        modColor,
        1,
        modRef,
        { kind: 'open-tray', footprint: design.footprint },
      );
    }

    // Collect all Gridfinity bins inside this module (supports 1, 2, or 3 drawers!)
    const allBinSets: Array<{ list: typeof mod.bins; suffix: string }> = [
      {
        list: mod.bins,
        suffix:
          mod.type === 'double-drawer'
            ? ' (Øvre)'
            : mod.type === 'split-drawer'
              ? ' (Venstre)'
              : mod.type === 'triple-drawer'
                ? ' (Skuffe 1)'
                : '',
      },
    ];
    if (
      (mod.type === 'double-drawer' ||
        mod.type === 'split-drawer' ||
        mod.type === 'triple-drawer') &&
      mod.secondaryBins
    ) {
      allBinSets.push({
        list: mod.secondaryBins,
        suffix:
          mod.type === 'split-drawer'
            ? ' (Højre)'
            : mod.type === 'triple-drawer'
              ? ' (Skuffe 2)'
              : ' (Nedre)',
      });
    }
    if (mod.type === 'triple-drawer' && mod.tertiaryBins) {
      allBinSets.push({ list: mod.tertiaryBins, suffix: ' (Skuffe 3)' });
    }

    for (const set of allBinSets) {
      for (const bin of set.list) {
        const kind = bin.kind || 'bin';
        const binSpec: PartGeometrySpec = {
          kind: 'gridfinity-bin',
          moduleKind: kind,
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
        const filename = getCanonicalPartFilename(binSpec);
        const key = `${filename}-${bin.color}`;

        const featureNotes: string[] = [];
        if (kind === 'battery-holder') {
          featureNotes.push(BATTERY_SPECS[bin.batteryType || 'AA'].label);
        } else if (kind === 'bin') {
          if (bin.divX > 1 || bin.divY > 1) {
            featureNotes.push(`${bin.divX}×${bin.divY} rum`);
          }
          if (bin.scoop) featureNotes.push('fingerskål');
          if (bin.labelLip) featureNotes.push('etiketkant');
        } else {
          featureNotes.push(GRIDFINITY_KIND_META[kind].description);
        }
        if (bin.magnets) featureNotes.push('6×2 mm magnethuller');

        addPart(
          key,
          filename,
          '03_Gridfinity_Indmad',
          `Gridfinity ${GRIDFINITY_KIND_META[kind].shortName} ${bin.w}×${bin.d} (${bin.heightU}u)`,
          featureNotes.length > 0
            ? featureNotes.join(' · ')
            : 'Standard åben boks',
          'gridfinity',
          bin.color,
          1,
          `${modRef}${set.suffix}`,
          binSpec,
        );
      }
    }
  });

  // 4. Flush underside compliant click-lock latches (1 per module+top on S/M, 2 per module+top on L/XL)
  const zonesPerLayer = fp.outerWidthMm >= 220 ? 2 : 1;
  const roofLayerCount = design.roof === 'no-lid' ? 0 : 1;
  const latchCount = (design.modules.length + roofLayerCount) * zonesPerLayer;
  addPart(
    `latch-${design.accentColor}`,
    `ModuBox_BundKlikLaas.stl`,
    '02_Top_og_Hardware',
    'Bund klik-låse (indfældet glide-lås)',
    'Indfældet fjederlås under bunden med dobbelte side-modhager (klikker fast uden lim!) — låser automatisk på 45° top-klodserne',
    'hardware',
    design.accentColor,
    latchCount,
    'Alle kasser & top-låg (underside)',
    { kind: 'latch' },
  );

  // 5. Universal slide-in nameplates for built-in facade label slisker (42 x 12 mm, ~4 min print!)
  if (totalLabelPlates > 0) {
    addPart(
      `label-plate-${design.accentColor}`,
      `ModuBox_EtiketPlade.stl`,
      '02_Top_og_Hardware',
      'Udskiftelige navneskilte (top-sliske)',
      '42×12 mm navneskilt der sættes ned ovenfra i 3-sidet U-sliske med klik-knopper — falder aldrig ud!',
      'hardware',
      design.accentColor,
      totalLabelPlates,
      'Alle skuffer & sustainers',
      { kind: 'label-plate' },
    );
  }

  // 5B. Turn-and-Pull Knob Locks + 2-Part Guide Rails (Outer Slotted Channel + Dark Inner Slider + Orange Pill Stopper!)
  if (totalDrawerLocks > 0) {
    addPart(
      `drawer-lock-charcoal`,
      `ModuBox_SkuffeDrejeLaas.stl`,
      '02_Top_og_Hardware',
      'Tryk-ind-og-drej greb · Del 1 (forside)',
      'Stikkes ind forfra med Ø2,84 mm M3×8 skruehul i firkant-akslen (0 lim · 0 supports!)',
      'hardware',
      '#23262a',
      totalDrawerLocks,
      'Alle skuffer',
      { kind: 'drawer-lock' },
    );
    addPart(
      `drawer-lock-cam-${design.accentColor}`,
      `ModuBox_SkuffeLaasePal.stl`,
      '02_Top_og_Hardware',
      'Låsepal & PETG-fjeder · Del 2 (bagside)',
      'Sættes på firkant-akslen bagfra og låses limfrit med 1× M3×8 mm skrue (0 supports!)',
      'hardware',
      design.accentColor,
      totalDrawerLocks,
      'Alle skuffer',
      { kind: 'drawer-lock-cam' },
    );
  }

  if (totalStandardSlides > 0) {
    const outerRailSpec: PartGeometrySpec = {
      kind: 'drawer-rail-outer',
      footprint: design.footprint,
      isSlim: false,
    };
    addPart(
      `drawer-rail-outer-${design.footprint}-std`,
      getCanonicalPartFilename(outerRailSpec),
      '02_Top_og_Hardware',
      `Guide rail · Ydre skinne-kanal ${design.footprint}`,
      'Hvid ydre skinne med indbygget stop-slids (monteres i skuffehuset)',
      'hardware',
      design.drawerColor,
      totalStandardSlides,
      'Alle standard-, dobbelt- & split-skuffer',
      outerRailSpec,
    );
    const slideSpec: PartGeometrySpec = {
      kind: 'drawer-slide',
      footprint: design.footprint,
      isSlim: false,
    };
    addPart(
      `drawer-slide-${design.footprint}-std`,
      getCanonicalPartFilename(slideSpec),
      '02_Top_og_Hardware',
      `Guide rail · Indre teleskop-stang ${design.footprint}`,
      'Mørk indre teleskop-glidestang (printes fladt i PETG for glat gang)',
      'hardware',
      '#23262a',
      totalStandardSlides,
      'Alle standard-, dobbelt- & split-skuffer',
      slideSpec,
    );
  }

  if (totalSlimSlides > 0) {
    const slimOuterSpec: PartGeometrySpec = {
      kind: 'drawer-rail-outer',
      footprint: design.footprint,
      isSlim: true,
    };
    addPart(
      `drawer-rail-outer-${design.footprint}-slim`,
      getCanonicalPartFilename(slimOuterSpec),
      '02_Top_og_Hardware',
      `Guide rail · Ydre Micro-skinne ${design.footprint}`,
      'Slank hvid ydre skinne-kanal med stop-slids til 3× Micro-skuffer',
      'hardware',
      design.drawerColor,
      totalSlimSlides,
      '3× Micro-skuffer',
      slimOuterSpec,
    );
    const slimSlideSpec: PartGeometrySpec = {
      kind: 'drawer-slide',
      footprint: design.footprint,
      isSlim: true,
    };
    addPart(
      `drawer-slide-${design.footprint}-slim`,
      getCanonicalPartFilename(slimSlideSpec),
      '02_Top_og_Hardware',
      `Guide rail · Indre Micro-stang ${design.footprint}`,
      'Slank mørk teleskop-stang til 3× Micro-skuffer (printes fladt i PETG)',
      'hardware',
      '#23262a',
      totalSlimSlides,
      '3× Micro-skuffer',
      slimSlideSpec,
    );
  }

  const totalSlides = totalStandardSlides + totalSlimSlides;
  if (totalSlides > 0) {
    addPart(
      `slide-stopper-${design.accentColor}`,
      `ModuBox_SkinneKlikStop.stl`,
      '02_Top_og_Hardware',
      'Slids-stopper til Guide rail',
      'Orange pille-formet klik-stopper der kører inde i den ydre skinne-slids',
      'hardware',
      design.accentColor,
      totalSlides,
      'Alle Guide rails',
      { kind: 'slide-stopper' },
    );
  }

  // Sort parts logically: Bodyer -> Skuffer -> Top/Bund -> Hardware -> Gridfinity
  const order: Record<PrintPartItem['category'], number> = {
    body: 1,
    drawer: 2,
    roof: 3,
    base: 4,
    hardware: 5,
    gridfinity: 6,
  };
  const parts = Array.from(map.values()).sort((a, b) => {
    if (order[a.category] !== order[b.category]) {
      return order[a.category] - order[b.category];
    }
    return a.filename.localeCompare(b.filename);
  });

  // Aggregate totals & filament breakdown
  if (effectiveLang === 'en') {
    const replacements: Array<[RegExp, string]> = [
      [/Bundmodul/g, 'Base Module'],
      [/Topmodul/g, 'Top Module'],
      [/Standard bund med fødder/g, 'Standard Base with Feet'],
      [/Gridfinity bund-dock/g, 'Gridfinity Base Dock'],
      [/Vægbeslag \(Klik-vægskinne\)/g, 'Wall Mount (Snap Cleat Rail)'],
      [/IKEA SKÅDIS \(Klik-beslag\)/g, 'IKEA SKÅDIS (Snap Bracket)'],
      [/Rullevogn-bund \(Hjul\)/g, 'Caster Base (Wheels)'],
      [/Kun håndtag \(Top-låg\)/g, 'Handle Only (Top Lid)'],
      [/Håndtag \+ Gridfinity-tag/g, 'Handle + Gridfinity Roof'],
      [/Kun Gridfinity-tag/g, 'Gridfinity Roof Only'],
      [/Skål \(Midlertidig opbevaring\)/g, 'Catch Tray (Temp Storage)'],
      [/Arbejdsplade-låg/g, 'Worktop Lid'],
      [/Bit- & Værktøjs-låg/g, 'Bit & Tool Lid'],
      [/Fladt stabel-låg/g, 'Flat Stack Lid'],
      [/45° French-Cleat Vægskinne/g, '45° French-Cleat Wall Rail'],
      [/IKEA SKÅDIS Klik-kroge \(40 mm raster\)/g, 'IKEA SKÅDIS Snap Hooks (40 mm pitch)'],
      [/Kompakt bærehåndtag/g, 'Compact Carry Handle'],
      [/Dobbelt skuffehus/g, 'Double Drawer Housing'],
      [/Split-skuffehus/g, 'Split Drawer Housing'],
      [/Micro-skuffehus/g, 'Micro Drawer Housing'],
      [/Skuffehus/g, 'Drawer Housing'],
      [/Lav skuffekasse/g, 'Shallow Drawer Box'],
      [/Split-skuffekasse Venstre/g, 'Split Drawer Box Left'],
      [/Split-skuffekasse Højre/g, 'Split Drawer Box Right'],
      [/Micro-skuffekasse/g, 'Micro Drawer Box'],
      [/Skuffekasse/g, 'Drawer Box'],
      [/Klik-på Facade/g, 'Snap-On Faceplate'],
      [/Dyb værktøjskasse/g, 'Deep Tool Case'],
      [/Sortimentskasse/g, 'Organizer Case'],
      [/Hængslet låg/g, 'Hinged Lid'],
      [/Front-hasper/g, 'Front Clasps'],
      [/Åben værktøjsbakke/g, 'Open Tool Tray'],
      [/Vippe-skuffe/g, 'Tilt-Bin'],
      [/Vippe-beholder/g, 'Tilt-Bin Hopper'],
      [/Værktøjs-Caddy/g, 'Tool Caddy'],
      [/Kabel- & Spole-dispenser/g, 'Cable & Spool Dispenser'],
      [/Spoleaksel/g, 'Spool Axle'],
      [/Filament Drybox-kasse/g, 'Filament Drybox Housing'],
      [/Lufttæt kompressionslåg til Filament Drybox/g, 'Airtight Compression Lid for Filament Drybox'],
      [/Klik-ristlåg til silica-gel pr\. rum/g, 'Perforated Silica-Gel Lid per Bay'],
      [/Klik-ristlåg til silica-gel fugtkugler/g, 'Perforated Silica-Gel Bead Lid'],
      [/Kompressions-klemlåse til Filament Drybox/g, 'Filament Drybox Compression Clamps'],
      [/Drybox Silikone\/TPU-pakning/g, 'Drybox TPU 95A Gasket'],
      [/608ZZ Leje-tapper/g, '608ZZ Bearing Pins'],
      [/Alurør Ø16 mm endepropper/g, 'Ø16 mm Alu Tube End Caps'],
      [/Bund klik-låse \(indfældet glide-lås\)/g, 'Bottom Stack Clips (Recessed Slide Latch)'],
      [/Udskiftelige navneskilte \(top-sliske\)/g, 'Swappable Nameplates (Top Slot)'],
      [/Tryk-ind-og-drej greb · Del 1 \(forside\)/g, 'Push-and-Turn Lock Knob · Part 1 (Front)'],
      [/Låsepal & PETG-fjeder · Del 2 \(bagside\)/g, 'Lock Cam & PETG Spring · Part 2 (Rear)'],
      [/Guide rail · Ydre skinne-kanal/g, 'Guide Rail · Outer Track'],
      [/Guide rail · Indre teleskop-stang/g, 'Guide Rail · Inner Telescopic Bar'],
      [/Guide rail · Ydre Micro-skinne/g, 'Guide Rail · Outer Micro Track'],
      [/Guide rail · Indre Micro-stang/g, 'Guide Rail · Inner Micro Bar'],
      [/Slids-stopper til Guide rail/g, 'Guide Rail Stopper'],
      [/Gridfinity Boks/g, 'Gridfinity Bin'],
      [/Gridfinity Plukkeskål/g, 'Gridfinity Parts Cup'],
      [/Gridfinity Vugge/g, 'Gridfinity Cradle'],
      [/Gridfinity Bit-holder/g, 'Gridfinity Bit Holder'],
      [/Gridfinity Bor\/Skruetr\./g, 'Gridfinity Driver/Drill Rack'],
      [/Gridfinity Batterier/g, 'Gridfinity Battery Holder'],
      [/til dobbelt hus/g, 'for double housing'],
      [/Størrelse /g, 'Size '],
      [/Ingen supports/g, '0 supports'],
      [/ingen supports/g, '0 supports'],
      [/vægge/g, 'walls'],
      [/lag/g, 'layers'],
      [/Print FLADT/g, 'Print FLAT'],
      [/Print på bagsiden/g, 'Print on back face'],
      [/Skuffer/g, 'Drawers'],
      [/Skuffe/g, 'Drawer'],
      [/Etage /g, 'Tier '],
      [/stk\./g, 'pcs'],
    ];
    const translateStr = (s: string) => {
      let out = s;
      for (const [re, rep] of replacements) out = out.replace(re, rep);
      return out;
    };
    for (const part of parts) {
      part.title = translateStr(part.title);
      part.subtitle = translateStr(part.subtitle);
      part.recommendedSettings = translateStr(part.recommendedSettings);
      part.usedIn = part.usedIn.map(translateStr);
    }
  }

  let totalParts = 0;
  let totalGrams = 0;
  let totalMinutes = 0;
  const colorMap = new Map<string, FilamentSummary>();

  for (const part of parts) {
    totalParts += part.quantity;
    const partGrams = part.weightGramsPerUnit * part.quantity;
    totalGrams += partGrams;
    totalMinutes += part.printMinutesPerUnit * part.quantity;

    const existingColor = colorMap.get(part.colorHex);
    if (existingColor) {
      existingColor.totalGrams += partGrams;
      existingColor.partCount += part.quantity;
    } else {
      colorMap.set(part.colorHex, {
        colorHex: part.colorHex,
        colorName: part.colorName,
        totalGrams: partGrams,
        partCount: part.quantity,
      });
    }
  }

  const filamentByColor = Array.from(colorMap.values()).sort(
    (a, b) => b.totalGrams - a.totalGrams,
  );

  const stackHeightMm =
    BASE_META[design.base].heightMm +
    totalStackModulesH +
    ROOF_META[design.roof].heightMm +
    (ROOF_META[design.roof].hasHandle ? 28 : 0);

  return {
    parts,
    uniqueFiles: parts.length,
    totalParts,
    totalGrams,
    totalMinutes,
    stackHeightMm,
    stackWidthMm: fp.outerWidthMm,
    stackDepthMm: fp.outerDepthMm,
    filamentByColor,
  };
}

export function fitsOnPrinter(
  part: PrintPartItem,
  printer: PrinterProfile,
): boolean {
  const [x, y, z] = part.dimensionsMm;
  const fitsNormal = x <= printer.bedX && y <= printer.bedY && z <= printer.bedZ;
  const fitsRotated = y <= printer.bedX && x <= printer.bedY && z <= printer.bedZ;
  return fitsNormal || fitsRotated;
}

export function formatDurationDa(totalMinutes: number, lang?: Lang): string {
  return formatDurationI18n(totalMinutes, lang);
}
