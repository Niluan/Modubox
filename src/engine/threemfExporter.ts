import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import JSZip from 'jszip';
import { getCurrentLang, type Lang } from '../i18n';
import type { ModuBoxDesign, PrintPartItem, PrinterProfile } from '../types/modubox';
import { buildPartGeometry, orientForSlicerExport } from './geometryBuilder';
import { buildBom } from './bomEngine';
import { triggerDownload } from './stlExporter';
import type { VerifiedCadEntry } from './cadLibrary';

export type MaterialTag = 'PLA' | 'PETG' | 'TPU 95A';
export type PlateSortMode = 'color' | 'type';

export interface PlacedPlateItem {
  part: PrintPartItem;
  /** Local placement on build plate (center X/Y in mm within [0..bedX, 0..bedY]) */
  cx: number;
  cy: number;
  widthMm: number;
  depthMm: number;
  rotated90: boolean;
}

export interface PlannedBuildPlate {
  plateIndex: number; // 1-based
  title: string;
  material: MaterialTag;
  colorName: string;
  colorHex: string;
  extruderIndex: number; // 1-based AMS slot index
  items: PlacedPlateItem[];
  totalGrams: number;
  totalMinutes: number;
}

const PETG_KINDS = new Set<PrintPartItem['geometrySpec']['kind']>([
  'drawer-lock-cam',
  'latch',
  'drawer-rail-outer',
  'drawer-slide',
  'slide-stopper',
  'organizer-clasp',
  'filament-drybox-clamp',
  'filament-drybox-608-pin',
  'skadis-hook',
  'handle',
]);

const SMALL_HARDWARE_KINDS = new Set<PrintPartItem['geometrySpec']['kind']>([
  'drawer-lock',
  'drawer-lock-cam',
  'latch',
  'drawer-rail-outer',
  'drawer-slide',
  'slide-stopper',
  'organizer-clasp',
  'filament-drybox-clamp',
  'filament-drybox-608-pin',
  'filament-drybox-alu-cap',
  'skadis-hook',
  'label-plate',
  'handle',
]);

const stlLoader = new STLLoader();

export function getPartMaterialTag(part: PrintPartItem): MaterialTag {
  if (part.geometrySpec.kind === 'filament-drybox-gasket') return 'TPU 95A';
  if (PETG_KINDS.has(part.geometrySpec.kind)) return 'PETG';
  return 'PLA';
}

function summarizePlateParts(items: PlacedPlateItem[]): string {
  const counts = new Map<string, number>();
  for (const it of items) {
    const short = it.part.title
      .replace(/\s+(S|M|L|XL)\s*\([^)]*\)/g, '')
      .replace(/\s+\([^)]*\)/g, '')
      .trim();
    counts.set(short, (counts.get(short) || 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name, qty]) => (qty > 1 ? `${qty}× ${name}` : name));
  const extra = counts.size > 2 ? ` +${counts.size - 2}` : '';
  return `${top.join(', ')}${extra}`;
}

/**
 * Deterministic 2D build-plate planner shared by both the PrintPlan UI and the .3MF exporter.
 * Supports two packing strategies:
 *  - 'color': Groups all parts with identical (material + color) onto the fewest possible monochrome plates (minimal AMS waste / color swaps).
 *  - 'type':  Groups parts logically by category (Kasser & top -> Skuffer -> Gridfinity -> Smådele/Hardware -> TPU Pakning).
 * Accepts optional measuredFootprints (exact X/Y bounding box from oriented 3D meshes) so zero parts ever overlap!
 */
export function planBuildPlates(
  parts: PrintPartItem[],
  printer: PrinterProfile,
  customTitles?: Record<number, string>,
  combineSmallParts = true,
  measuredFootprints?: Map<string, [number, number]>,
  sortMode: PlateSortMode = 'type',
  lang?: Lang,
): PlannedBuildPlate[] {
  const isEn = (lang ?? getCurrentLang()) === 'en';
  const margin = 10;
  const gap = 8;
  const usableW = Math.max(80, printer.bedX - margin * 2);
  const usableD = Math.max(80, printer.bedY - margin * 2);

  type GroupKey = string;
  const groupOrder: GroupKey[] = [];
  const groups = new Map<
    GroupKey,
    {
      material: MaterialTag;
      colorName: string;
      colorHex: string;
      slotKey: string;
      rank: number;
      typeLabel?: string;
      groupLabel?: string;
      totalGrams: number;
      instances: Array<{ part: PrintPartItem; w: number; d: number }>;
    }
  >();

  const extruderMap = new Map<string, number>();

  for (const part of parts) {
    const material = getPartMaterialTag(part);
    const slotKey = `${material}::${part.colorHex.toLowerCase()}`;
    if (!extruderMap.has(slotKey)) {
      extruderMap.set(slotKey, extruderMap.size + 1);
    }

    const isSmallHardware =
      SMALL_HARDWARE_KINDS.has(part.geometrySpec.kind) || part.category === 'hardware';
    const isGridfinity = part.category === 'gridfinity';
    const isDrawer = part.category === 'drawer';

    let key: string;
    let groupMaterial: MaterialTag = material;
    let groupColorName = part.colorName;
    let groupColorHex = part.colorHex;
    let groupTypeLabel: string | undefined;
    let groupLabel: string | undefined;
    let rank = 0;

    if (material === 'TPU 95A') {
      key = 'tpu::gasket';
      rank = 5;
      groupTypeLabel = isEn ? 'Gasket' : 'Pakning';
      groupLabel = isEn ? 'Drybox Gasket' : 'Drybox Pakning';
    } else if (sortMode === 'color') {
      // Pure color + material grouping: packs bodies, drawers, Gridfinity & small parts of the SAME color/material together
      // for 100% monochrome plates and zero color-change waste!
      key = `color::${slotKey}`;
      rank = material === 'PLA' ? 0 : 1;
    } else {
      // Logical grouping by part type: Shells & Roof -> Drawers -> Gridfinity -> Hardware/Small parts -> TPU
      if (isSmallHardware) {
        rank = 4;
        groupTypeLabel = isEn ? 'Small Parts & Hardware' : 'Smådele & Hardware';
        if (combineSmallParts) {
          key = 'type::hardware::all';
          groupMaterial = 'PETG';
          groupColorName = isEn ? 'Combined Hardware' : 'Samlet Hardware';
          groupColorHex = '#ea580c';
          groupLabel = isEn
            ? 'All small parts, locks & rails'
            : 'Alle smådele, låse & skinner';
        } else {
          key = `type::hardware::${slotKey}`;
        }
      } else if (isGridfinity) {
        rank = 3;
        groupTypeLabel = 'Gridfinity';
        if (combineSmallParts) {
          key = 'type::gridfinity::all';
          groupColorName = 'Gridfinity';
          groupColorHex = part.colorHex;
          groupLabel = isEn ? 'Gridfinity interior' : 'Gridfinity indmad';
        } else {
          key = `type::gridfinity::${slotKey}`;
        }
      } else if (isDrawer) {
        rank = 2;
        groupTypeLabel = isEn ? 'Drawers' : 'Skuffer';
        key = `type::drawer::${slotKey}`;
      } else {
        rank = 1;
        groupTypeLabel = isEn ? 'Shells & Top' : 'Kasser & top';
        key = `type::shell::${slotKey}`;
      }
    }

    if (!groups.has(key)) {
      groupOrder.push(key);
      groups.set(key, {
        material: groupMaterial,
        colorName: groupColorName,
        colorHex: groupColorHex,
        slotKey,
        rank,
        typeLabel: groupTypeLabel,
        groupLabel,
        totalGrams: 0,
        instances: [],
      });
    }
    const g = groups.get(key)!;
    g.totalGrams += part.weightGramsPerUnit * part.quantity;
    const measured = measuredFootprints?.get(part.key);
    const rawW = measured ? measured[0] : part.dimensionsMm[0];
    const rawD = measured ? measured[1] : part.dimensionsMm[1];
    const w = Math.min(usableW, Math.max(6, Math.ceil(rawW)));
    const d = Math.min(usableD, Math.max(6, Math.ceil(rawD)));
    for (let i = 0; i < part.quantity; i++) {
      g.instances.push({ part, w, d });
    }
  }

  // Sort groups deterministically: primary by rank (material or part type), secondary by total weight (heaviest first)
  groupOrder.sort((a, b) => {
    const ga = groups.get(a)!;
    const gb = groups.get(b)!;
    if (ga.rank !== gb.rank) return ga.rank - gb.rank;
    return gb.totalGrams - ga.totalGrams;
  });

  const planned: PlannedBuildPlate[] = [];
  let plateCounter = 1;

  for (const key of groupOrder) {
    const g = groups.get(key)!;
    const extruderIndex = extruderMap.get(g.slotKey) || 1;
    // Sort tallest (max side) first for optimal 2D shelf packing with zero overlap
    const sorted = [...g.instances].sort((a, b) => Math.max(b.w, b.d) - Math.max(a.w, a.d));

    interface Shelf {
      y0: number;
      h: number;
      usedX: number;
    }
    interface WorkingPlate {
      shelves: Shelf[];
      usedY: number;
      items: PlacedPlateItem[];
    }
    const plates: WorkingPlate[] = [];

    for (const inst of sorted) {
      let placed = false;
      for (const pl of plates) {
        for (const sh of pl.shelves) {
          const nextX = sh.usedX === 0 ? 0 : sh.usedX + gap;
          if (nextX + inst.w <= usableW && inst.d <= sh.h) {
            pl.items.push({
              part: inst.part,
              cx: margin + nextX + inst.w / 2,
              cy: margin + sh.y0 + inst.d / 2,
              widthMm: inst.w,
              depthMm: inst.d,
              rotated90: false,
            });
            sh.usedX = nextX + inst.w;
            placed = true;
            break;
          }
          if (nextX + inst.d <= usableW && inst.w <= sh.h) {
            pl.items.push({
              part: inst.part,
              cx: margin + nextX + inst.d / 2,
              cy: margin + sh.y0 + inst.w / 2,
              widthMm: inst.d,
              depthMm: inst.w,
              rotated90: true,
            });
            sh.usedX = nextX + inst.d;
            placed = true;
            break;
          }
        }
        if (placed) break;

        const nextY = pl.usedY === 0 ? 0 : pl.usedY + gap;
        if (nextY + inst.d <= usableD && inst.w <= usableW) {
          const sh: Shelf = { y0: nextY, h: inst.d, usedX: inst.w };
          pl.shelves.push(sh);
          pl.usedY = nextY + inst.d;
          pl.items.push({
            part: inst.part,
            cx: margin + inst.w / 2,
            cy: margin + nextY + inst.d / 2,
            widthMm: inst.w,
            depthMm: inst.d,
            rotated90: false,
          });
          placed = true;
          break;
        }
        if (nextY + inst.w <= usableD && inst.d <= usableW) {
          const sh: Shelf = { y0: nextY, h: inst.w, usedX: inst.d };
          pl.shelves.push(sh);
          pl.usedY = nextY + inst.w;
          pl.items.push({
            part: inst.part,
            cx: margin + inst.d / 2,
            cy: margin + nextY + inst.w / 2,
            widthMm: inst.d,
            depthMm: inst.w,
            rotated90: true,
          });
          placed = true;
          break;
        }
      }

      if (!placed) {
        const w = Math.min(usableW, inst.w);
        const d = Math.min(usableD, inst.d);
        plates.push({
          shelves: [{ y0: 0, h: d, usedX: w }],
          usedY: d,
          items: [
            {
              part: inst.part,
              cx: margin + w / 2,
              cy: margin + d / 2,
              widthMm: w,
              depthMm: d,
              rotated90: false,
            },
          ],
        });
      }
    }

    for (const pl of plates) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const it of pl.items) {
        minX = Math.min(minX, it.cx - it.widthMm / 2);
        maxX = Math.max(maxX, it.cx + it.widthMm / 2);
        minY = Math.min(minY, it.cy - it.depthMm / 2);
        maxY = Math.max(maxY, it.cy + it.depthMm / 2);
      }
      const shiftX = printer.bedX / 2 - (minX + maxX) / 2;
      const shiftY = printer.bedY / 2 - (minY + maxY) / 2;
      for (const it of pl.items) {
        it.cx = Number((it.cx + shiftX).toFixed(2));
        it.cy = Number((it.cy + shiftY).toFixed(2));
      }

      const idx = plateCounter++;
      const plateWord = isEn ? 'Plate' : 'Plade';
      const summary = summarizePlateParts(pl.items);
      const defaultTitle =
        sortMode === 'type' && g.typeLabel
          ? g.groupLabel
            ? `${plateWord} ${idx} · ${g.typeLabel} (${g.material}) — ${summary}`
            : `${plateWord} ${idx} · ${g.typeLabel} · ${g.colorName} (${g.material}) — ${summary}`
          : `${plateWord} ${idx} · ${g.colorName} (${g.material}) — ${summary}`;
      const totalGrams = pl.items.reduce((acc, it) => acc + it.part.weightGramsPerUnit, 0);
      const totalMinutes = pl.items.reduce((acc, it) => acc + it.part.printMinutesPerUnit, 0);

      planned.push({
        plateIndex: idx,
        title: customTitles?.[idx]?.trim() || defaultTitle,
        material: g.material,
        colorName: g.colorName,
        colorHex: g.colorHex,
        extruderIndex,
        items: pl.items,
        totalGrams,
        totalMinutes,
      });
    }
  }

  return planned;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function makeUuid(seed: number): string {
  const hex = (n: number, len: number) =>
    ((Math.abs(Math.imul(n, 2654435761)) >>> 0).toString(16).padStart(len, '0')).slice(0, len);
  return `${hex(seed + 11, 8)}-${hex(seed + 23, 4)}-4${hex(seed + 37, 3)}-a${hex(seed + 53, 3)}-${hex(seed + 71, 8)}${hex(seed + 89, 4)}`;
}

interface Serialized3mfMesh {
  verticesXml: string;
  trianglesXml: string;
  faceCount: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
}

/**
 * Serializes a Z-up BufferGeometry (grounded at minZ = 0, centered at X=0, Y=0) into compact 3MF XML mesh vertices/triangles.
 */
function serializeGeometryTo3mfMesh(geom: THREE.BufferGeometry): Serialized3mfMesh {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const centerX = (bb.min.x + bb.max.x) / 2;
  const centerY = (bb.min.y + bb.max.y) / 2;
  const minZ = bb.min.z;
  g.translate(-centerX, -centerY, -minZ);
  g.computeBoundingBox();
  const size = new THREE.Vector3();
  g.boundingBox!.getSize(size);

  const pos = g.getAttribute('position');
  const vertMap = new Map<string, number>();
  const vertLines: string[] = [];
  const triLines: string[] = [];

  const getVertIndex = (x: number, y: number, z: number): number => {
    const rx = Math.round(x * 1000) / 1000;
    const ry = Math.round(y * 1000) / 1000;
    const rz = Math.round(z * 1000) / 1000;
    const key = `${rx},${ry},${rz}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const id = vertLines.length;
    vertMap.set(key, id);
    vertLines.push(`     <vertex x="${rx}" y="${ry}" z="${rz}"/>`);
    return id;
  };

  let faceCount = 0;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const v1 = getVertIndex(pos.getX(i), pos.getY(i), pos.getZ(i));
    const v2 = getVertIndex(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1));
    const v3 = getVertIndex(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    if (v1 !== v2 && v2 !== v3 && v3 !== v1) {
      triLines.push(`     <triangle v1="${v1}" v2="${v2}" v3="${v3}"/>`);
      faceCount++;
    }
  }

  g.dispose();
  return {
    verticesXml: vertLines.join('\n'),
    trianglesXml: triLines.join('\n'),
    faceCount,
    sizeX: size.x,
    sizeY: size.y,
    sizeZ: size.z,
  };
}

/**
 * Generates a 100% standards-compliant Bambu Studio / OrcaSlicer multi-plate .3MF project Blob:
 *  - Every unique part mesh is stored INLINE in 3D/3dmodel.model with globally unique object IDs (1..N) -> ZERO duplicate-mesh collisions!
 *  - Plates are packed using each part's REAL oriented 3D bounding box (sizeX x sizeY) -> ZERO part overlap!
 *  - Metadata/project_settings.config writes exact printable_area for printer.bedX x printer.bedY (e.g. 256x256 P2S) -> exact plate alignment!
 *  - Metadata/model_settings.config sets plater_name on every plate -> real Danish plate titles instead of "Untitled"!
 */
export async function generateBambu3mfBlob(
  design: ModuBoxDesign,
  printer: PrinterProfile,
  customPlateTitles?: Record<number, string>,
  onProgress?: (current: number, total: number, label: string) => void,
  cadLibrary?: Record<string, VerifiedCadEntry>,
  combineSmallParts = true,
  sortMode: PlateSortMode = 'type',
  lang?: Lang,
): Promise<{ blob: Blob; filename: string; plateCount: number }> {
  const effectiveLang = lang ?? getCurrentLang();
  const isEn = effectiveLang === 'en';
  const bom = buildBom(design, effectiveLang);
  const zip = new JSZip();

  // Assign real per-color AMS extruder slots (1-based)
  const slotByColor = new Map<string, number>();
  const colorHexBySlot = new Map<number, string>();
  const getExtruderForPart = (part: PrintPartItem): number => {
    const key = `${getPartMaterialTag(part)}::${part.colorHex.toLowerCase()}`;
    let slot = slotByColor.get(key);
    if (!slot) {
      slot = slotByColor.size + 1;
      slotByColor.set(key, slot);
      colorHexBySlot.set(slot, part.colorHex.toUpperCase());
    }
    return slot;
  };

  // 1. Build ALL unique Z-up slicer meshes FIRST and measure their REAL (sizeX, sizeY) print-bed footprints!
  const totalUnique = bom.parts.length;
  const partToObjId = new Map<string, number>();
  const measuredFootprints = new Map<string, [number, number]>();
  const resourceObjectsXml: string[] = [];
  const configObjectsXml: string[] = [];

  for (let i = 0; i < totalUnique; i++) {
    const part = bom.parts[i];
    const objId = i + 1; // Globally unique 1..N!
    partToObjId.set(part.key, objId);
    onProgress?.(i + 1, totalUnique, part.filename);
    await new Promise((resolve) => setTimeout(resolve, 6));

    let slicerGeom: THREE.BufferGeometry;
    const verified = cadLibrary?.[part.filename];
    if (verified) {
      slicerGeom = stlLoader.parse(verified.rawBuffer.slice(0));
    } else {
      const raw = buildPartGeometry(part.geometrySpec);
      slicerGeom = orientForSlicerExport(raw, part.geometrySpec);
      raw.dispose();
    }

    const mesh = serializeGeometryTo3mfMesh(slicerGeom);
    slicerGeom.dispose();

    measuredFootprints.set(part.key, [mesh.sizeX, mesh.sizeY]);
    const extruder = getExtruderForPart(part);
    const cleanName = escapeXml(part.filename.replace(/\.stl$/i, ''));

    // Inline <object id="objId"> directly inside 3D/3dmodel.model (ZERO external ID collision!)
    resourceObjectsXml.push(`  <object id="${objId}" name="${cleanName}" p:UUID="${makeUuid(objId * 100 + 1)}" type="model">
   <mesh>
    <vertices>
${mesh.verticesXml}
    </vertices>
    <triangles>
${mesh.trianglesXml}
    </triangles>
   </mesh>
  </object>`);

    configObjectsXml.push(`  <object id="${objId}">
    <metadata key="name" value="${cleanName}"/>
    <metadata key="extruder" value="${extruder}"/>
    <metadata face_count="${mesh.faceCount}"/>
    <part id="${objId}" subtype="normal_part">
      <metadata key="name" value="${cleanName}"/>
      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
      <mesh_stat face_count="${mesh.faceCount}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>
    </part>
  </object>`);
  }

  // 2. Pack plates using the EXACT measured mesh footprints (sizeX x sizeY) -> ZERO overlapping parts!
  const plates = planBuildPlates(
    bom.parts,
    printer,
    customPlateTitles,
    combineSmallParts,
    measuredFootprints,
    sortMode,
    effectiveLang,
  );

  // 3. Place every instance onto OrcaSlicer / Bambu Studio's exact multi-plate grid:
  //    cols = ceil(sqrt(plateCount)), plateStrideX = bedX * 1.2, plateStrideY = bedY * 1.2
  const buildItemsXml: string[] = [];
  const configPlatesXml: string[] = [];
  const configAssembleXml: string[] = [];
  const instanceCounterByObj = new Map<number, number>();
  let identifyCounter = 1;

  const platesPerRow = Math.max(1, Math.ceil(Math.sqrt(plates.length)));
  const plateStrideX = printer.bedX * 1.2;
  const plateStrideY = printer.bedY * 1.2;

  for (const plate of plates) {
    const pZero = plate.plateIndex - 1;
    const gridCol = pZero % platesPerRow;
    const gridRow = Math.floor(pZero / platesPerRow);
    const plateOriginX = gridCol * plateStrideX;
    const plateOriginY = -gridRow * plateStrideY;

    const plateInstancesXml: string[] = [];

    for (const item of plate.items) {
      const objId = partToObjId.get(item.part.key)!;
      const instId = instanceCounterByObj.get(objId) || 0;
      instanceCounterByObj.set(objId, instId + 1);
      const identifyId = identifyCounter++;

      const gx = Number((plateOriginX + item.cx).toFixed(3));
      const gy = Number((plateOriginY + item.cy).toFixed(3));
      const rotMatrix = item.rotated90 ? '0 1 0 -1 0 0 0 0 1' : '1 0 0 0 1 0 0 0 1';
      const worldTransform = `${rotMatrix} ${gx} ${gy} 0`;

      buildItemsXml.push(
        `  <item objectid="${objId}" p:UUID="${makeUuid(identifyId * 1000 + objId)}" transform="${worldTransform}" printable="1"/>`,
      );
      plateInstancesXml.push(`    <model_instance>
      <metadata key="object_id" value="${objId}"/>
      <metadata key="instance_id" value="${instId}"/>
      <metadata key="identify_id" value="${identifyId}"/>
    </model_instance>`);
      configAssembleXml.push(
        `    <assemble_item object_id="${objId}" instance_id="${instId}" transform="${worldTransform}" offset="0 0 0"/>`,
      );
    }

    configPlatesXml.push(`  <plate>
    <metadata key="plater_id" value="${plate.plateIndex}"/>
    <metadata key="plater_name" value="${escapeXml(plate.title)}"/>
    <metadata key="locked" value="false"/>
${plateInstancesXml.join('\n')}
  </plate>`);
  }

  const rootModelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06">
 <metadata name="Application">BambuStudio-01.09.03.50</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">${escapeXml(design.name)}</metadata>
 <metadata name="Designer">ModuBox Studio</metadata>
 <resources>
${resourceObjectsXml.join('\n')}
 </resources>
 <build p:UUID="${makeUuid(99999)}">
${buildItemsXml.join('\n')}
 </build>
</model>
`;

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
${configObjectsXml.join('\n')}
${configPlatesXml.join('\n')}
  <assemble>
${configAssembleXml.join('\n')}
  </assemble>
</config>
`;

  const maxSlot = Math.max(1, ...colorHexBySlot.keys());
  const filamentColours = Array.from(
    { length: maxSlot },
    (_, i) => colorHexBySlot.get(i + 1) || '#D8DAD7',
  );
  const projectSettingsJson = JSON.stringify(
    {
      printable_area: [
        '0x0',
        `${printer.bedX}x0`,
        `${printer.bedX}x${printer.bedY}`,
        `0x${printer.bedY}`,
      ],
      printable_height: String(printer.bedZ),
      enable_support: '0',
      elefant_foot_compensation: '0.15',
      wall_generator: 'arachne',
      filament_colour: filamentColours,
    },
    null,
    2,
  );

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="config" ContentType="text/xml"/>
</Types>
`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', rootRelsXml);
  zip.file('3D/3dmodel.model', rootModelXml);
  zip.file('Metadata/model_settings.config', modelSettingsXml);
  zip.file('Metadata/project_settings.config', projectSettingsJson);

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const safeName = design.name
    .toLowerCase()
    .replace(/[^a-z0-9æøå]+/gi, '-')
    .replace(/(^-|-$)/g, '');
  const modeSuffix =
    sortMode === 'color'
      ? isEn
        ? 'BY-COLOR'
        : 'EFTER-FARVE'
      : isEn
        ? 'BY-TYPE'
        : 'EFTER-TYPE';
  const filename = `ModuBox_${design.footprint}_${safeName || 'project'}_${printer.id.toUpperCase()}_${modeSuffix}.3mf`;
  return { blob, filename, plateCount: plates.length };
}

/**
 * Generates and downloads a ready-to-slice Bambu Studio / OrcaSlicer multi-plate .3MF file
 * with named build plates (plater_name) and 0-support oriented parts!
 */
export async function downloadBambu3mfProject(
  design: ModuBoxDesign,
  printer: PrinterProfile,
  customPlateTitles?: Record<number, string>,
  onProgress?: (current: number, total: number, label: string) => void,
  cadLibrary?: Record<string, VerifiedCadEntry>,
  combineSmallParts = true,
  sortMode: PlateSortMode = 'type',
  lang?: Lang,
): Promise<void> {
  const { blob, filename } = await generateBambu3mfBlob(
    design,
    printer,
    customPlateTitles,
    onProgress,
    cadLibrary,
    combineSmallParts,
    sortMode,
    lang,
  );
  triggerDownload(blob, filename);
}

/**
 * Exports the 2-part 15-min Tolerance & Fit Calibration Kit (TestPlade + TestStik)
 * together on ONE named build plate in a ready-to-slice Bambu Studio / OrcaSlicer .3MF file!
 */
export async function downloadToleranceTest3mf(
  printer: PrinterProfile,
  parts: [PrintPartItem, PrintPartItem],
): Promise<void> {
  const zip = new JSZip();
  const resourceObjectsXml: string[] = [];
  const configObjectsXml: string[] = [];
  const buildItemsXml: string[] = [];
  const plateInstancesXml: string[] = [];
  const configAssembleXml: string[] = [];

  const positions: Array<[number, number]> = [
    [printer.bedX / 2, printer.bedY / 2 + 24],
    [printer.bedX / 2, printer.bedY / 2 - 34],
  ];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const objId = i + 1;
    const raw = buildPartGeometry(part.geometrySpec);
    const slicerGeom = orientForSlicerExport(raw, part.geometrySpec);
    raw.dispose();
    const mesh = serializeGeometryTo3mfMesh(slicerGeom);
    slicerGeom.dispose();

    const cleanName = escapeXml(part.filename.replace(/\.stl$/i, ''));
    resourceObjectsXml.push(`  <object id="${objId}" name="${cleanName}" p:UUID="${makeUuid(objId * 300 + 1)}" type="model">
   <mesh>
    <vertices>
${mesh.verticesXml}
    </vertices>
    <triangles>
${mesh.trianglesXml}
    </triangles>
   </mesh>
  </object>`);

    configObjectsXml.push(`  <object id="${objId}">
    <metadata key="name" value="${cleanName}"/>
    <metadata key="extruder" value="1"/>
    <metadata face_count="${mesh.faceCount}"/>
    <part id="${objId}" subtype="normal_part">
      <metadata key="name" value="${cleanName}"/>
      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
      <mesh_stat face_count="${mesh.faceCount}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>
    </part>
  </object>`);

    const [px, py] = positions[i];
    const tf = `1 0 0 0 1 0 0 0 1 ${px.toFixed(3)} ${py.toFixed(3)} 0`;
    buildItemsXml.push(
      `  <item objectid="${objId}" p:UUID="${makeUuid(objId * 777)}" transform="${tf}" printable="1"/>`,
    );
    plateInstancesXml.push(`    <model_instance>
      <metadata key="object_id" value="${objId}"/>
      <metadata key="instance_id" value="0"/>
      <metadata key="identify_id" value="${objId}"/>
    </model_instance>`);
    configAssembleXml.push(
      `    <assemble_item object_id="${objId}" instance_id="0" transform="${tf}" offset="0 0 0"/>`,
    );
  }

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="config" ContentType="text/xml"/>
</Types>
`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`,
  );
  zip.file(
    '3D/3dmodel.model',
    `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06">
 <metadata name="Application">BambuStudio-01.09.03.50</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">ModuBox Tolerance- &amp; Pasforms-testbrik (15 min)</metadata>
 <resources>
${resourceObjectsXml.join('\n')}
 </resources>
 <build p:UUID="${makeUuid(55555)}">
${buildItemsXml.join('\n')}
 </build>
</model>
`,
  );
  zip.file(
    'Metadata/model_settings.config',
    `<?xml version="1.0" encoding="UTF-8"?>
<config>
${configObjectsXml.join('\n')}
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value="Plade 1 · Tolerance- &amp; Pasforms-testbrik (15 min kalibrering)"/>
    <metadata key="locked" value="false"/>
${plateInstancesXml.join('\n')}
  </plate>
  <assemble>
${configAssembleXml.join('\n')}
  </assemble>
</config>
`,
  );
  zip.file(
    'Metadata/project_settings.config',
    JSON.stringify(
      {
        printable_area: [
          '0x0',
          `${printer.bedX}x0`,
          `${printer.bedX}x${printer.bedY}`,
          `0x${printer.bedY}`,
        ],
        printable_height: String(printer.bedZ),
        enable_support: '0',
        elefant_foot_compensation: '0.15',
        wall_generator: 'arachne',
        filament_colour: ['#EA580C'],
      },
      null,
      2,
    ),
  );

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerDownload(blob, `ModuBox_ToleranceTestSaet_${printer.id.toUpperCase()}.3mf`);
}
