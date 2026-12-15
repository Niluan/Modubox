export type FootprintId = 'S' | 'M' | 'L' | 'XL';

export type BodyType =
  | 'drawer'
  | 'double-drawer'
  | 'split-drawer'
  | 'triple-drawer'
  | 'sustainer'
  | 'organizer-case'
  | 'tilt-bin'
  | 'tool-caddy'
  | 'cable-spool'
  | 'filament-drybox'
  | 'open-tray';

export type BodyHeightU = 1 | 2 | 3 | 4;

export type RoofType =
  | 'handle-lid'
  | 'gridfinity-roof'
  | 'gridfinity-only-lid'
  | 'catch-tray-lid'
  | 'worktop-lid'
  | 'bit-organizer-lid'
  | 'flat-lid'
  | 'no-lid';

export type BaseType =
  | 'standard-feet'
  | 'gridfinity-dock'
  | 'pegboard-base'
  | 'skadis-base'
  | 'caster-base';

export interface FootprintSpec {
  id: FootprintId;
  label: string;
  shortLabel: string;
  description: string;
  gridCols: number;
  gridRows: number;
  outerWidthMm: number;
  outerDepthMm: number;
  innerWidthMm: number;
  innerDepthMm: number;
}

export interface FilamentColor {
  id: string;
  name: string;
  hex: string;
}

export type GridfinityModuleKind =
  | 'bin'
  | 'bit-holder'
  | 'driver-rack'
  | 'battery-holder'
  | 'sd-usb-holder'
  | 'caliper-tray'
  | 'parts-cup';

export type BatteryKind = 'AA' | 'AAA' | '18650';

export interface GridfinityBin {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  heightU: number; // 1u = 7mm (standard Gridfinity height units)
  kind?: GridfinityModuleKind; // defaults to 'bin'
  batteryType?: BatteryKind; // for battery-holder
  magnets?: boolean; // 6x2mm magnet holes in each 42x42mm foot
  stackingLip?: boolean; // top Gridfinity stacking lip (default true)
  divX: number; // subdivisions along width
  divY: number; // subdivisions along depth
  scoop: boolean;
  labelLip: boolean;
  color: string;
  name: string;
}

export type FilamentRollerType = 'alu-16mm' | '608zz-rollers' | 'printed-28mm';

export interface BodyModule {
  id: string;
  type: BodyType;
  heightU: BodyHeightU;
  label: string;
  bodyColor?: string;
  bins: GridfinityBin[];
  /** Lower drawer (double-drawer), Right drawer (split-drawer), or Middle drawer (triple-drawer) */
  secondaryBins?: GridfinityBin[];
  /** Bottom drawer for triple-drawer */
  tertiaryBins?: GridfinityBin[];
  /** Extra compartment count for tilt-bin (2..4) or spool count for cable-spool / filament-drybox (1..3/4) */
  subCount?: number;
  /** Filament drybox front exit fitting type: PC4-M10 pneumatic coupler (Amazon B0CZLH5QZB) or direct 4mm PTFE */
  filamentFitting?: 'pc4-m10' | 'ptfe-direct';
  /** Filament drybox roller/axle system: Jem & Fix Ø16mm alu tube, 608ZZ bottom bearings, or 3D-printed Ø28mm axle */
  filamentRoller?: FilamentRollerType;
  /** Filament drybox optional front round mini-hygrometer cutout (Ø41.5 mm) */
  filamentHygrometer?: boolean;
}

export interface ModuBoxDesign {
  id: string;
  name: string;
  footprint: FootprintId;
  roof: RoofType;
  base: BaseType;
  bodyColor: string;
  drawerColor: string;
  accentColor: string;
  /** Ordered from TOP (index 0, directly below roof) to BOTTOM (resting on base) */
  modules: BodyModule[];
}

export interface PrinterProfile {
  id: string;
  name: string;
  bedX: number;
  bedY: number;
  bedZ: number;
}

export type PartCategory =
  | 'body'
  | 'drawer'
  | 'roof'
  | 'base'
  | 'hardware'
  | 'gridfinity';

export type PartGeometrySpec =
  | {
      kind: 'drawer-housing';
      footprint: FootprintId;
      heightU: BodyHeightU;
      isDouble?: boolean;
      isSplit?: boolean;
      isTriple?: boolean;
    }
  | {
      kind: 'drawer-tray';
      footprint: FootprintId;
      heightU: BodyHeightU;
      isDoubleHalf?: boolean;
      isTripleSlice?: boolean;
      splitSide?: 'left' | 'right';
    }
  | {
      kind: 'drawer-facade';
      footprint: FootprintId;
      heightU: BodyHeightU;
      isDoubleHalf?: boolean;
      isTripleSlice?: boolean;
      splitSide?: 'left' | 'right';
    }
  | {
      kind: 'sustainer-body';
      footprint: FootprintId;
      heightU: BodyHeightU;
    }
  | {
      kind: 'organizer-case';
      footprint: FootprintId;
      heightU: BodyHeightU;
    }
  | {
      kind: 'organizer-clear-lid';
      footprint: FootprintId;
    }
  | {
      kind: 'organizer-clasp';
    }
  | {
      kind: 'tilt-bin-housing';
      footprint: FootprintId;
    }
  | {
      kind: 'tilt-bin-hopper';
      footprint: FootprintId;
      compartments: number;
    }
  | {
      kind: 'tool-caddy';
      footprint: FootprintId;
      heightU: BodyHeightU;
    }
  | {
      kind: 'cable-spool-body';
      footprint: FootprintId;
      spools: number;
    }
  | {
      kind: 'cable-spool-axle';
      footprint: FootprintId;
    }
  | {
      kind: 'filament-drybox-body';
      footprint: FootprintId;
      spools: number;
      fitting?: 'pc4-m10' | 'ptfe-direct';
      roller?: FilamentRollerType;
      hygrometer?: boolean;
    }
  | {
      kind: 'filament-drybox-axle';
      footprint: FootprintId;
    }
  | {
      kind: 'filament-drybox-alu-cap';
    }
  | {
      kind: 'filament-drybox-608-pin';
    }
  | {
      kind: 'filament-drybox-gasket';
      footprint: FootprintId;
    }
  | {
      kind: 'filament-drybox-lid';
      footprint: FootprintId;
    }
  | {
      kind: 'filament-drybox-silica-lid';
      footprint: FootprintId;
      roller?: FilamentRollerType;
    }
  | {
      kind: 'filament-drybox-clamp';
    }
  | {
      kind: 'open-tray';
      footprint: FootprintId;
    }
  | {
      kind: 'roof';
      footprint: FootprintId;
      roofType: RoofType;
    }
  | {
      kind: 'base';
      footprint: FootprintId;
      baseType: BaseType;
    }
  | {
      kind: 'wall-cleat-rail';
      footprint: FootprintId;
    }
  | {
      kind: 'skadis-hook';
    }
  | {
      kind: 'handle';
      footprint: FootprintId;
    }
  | {
      kind: 'latch';
    }
  | {
      kind: 'label-plate';
    }
  | {
      kind: 'drawer-lock';
    }
  | {
      kind: 'drawer-lock-cam';
    }
  | {
      kind: 'drawer-rail-outer';
      footprint: FootprintId;
      isSlim?: boolean;
    }
  | {
      kind: 'drawer-slide';
      footprint: FootprintId;
      isSlim?: boolean;
    }
  | {
      kind: 'slide-stopper';
    }
  | {
      kind: 'gridfinity-bin';
      moduleKind?: GridfinityModuleKind;
      batteryType?: BatteryKind;
      magnets?: boolean;
      stackingLip?: boolean;
      w: number;
      d: number;
      heightU: number;
      divX: number;
      divY: number;
      scoop: boolean;
      labelLip: boolean;
    }
  | {
      kind: 'gridfinity-baseplate';
      cols: number;
      rows: number;
    }
  | {
      kind: 'tolerance-test-plate';
    }
  | {
      kind: 'tolerance-test-plug';
    };

export interface PrintPartItem {
  key: string;
  filename: string;
  folder: '01_Bodyer' | '02_Top_og_Hardware' | '03_Gridfinity_Indmad';
  title: string;
  subtitle: string;
  category: PartCategory;
  quantity: number;
  colorHex: string;
  colorName: string;
  dimensionsMm: [number, number, number]; // [X, Y, Z] in print orientation
  weightGramsPerUnit: number;
  printMinutesPerUnit: number;
  usedIn: string[];
  noSupports: boolean;
  recommendedSettings: string;
  geometrySpec: PartGeometrySpec;
}
