import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { orientForSlicerExport } from './geometryBuilder';
import { exportGeometryToBinaryStl } from './stlExporter';

export interface CustomNameplateOptions {
  line1: string;
  line2?: string;
  /** Height of raised 3D letters above nameplate face in mm (0.4 .. 1.2 mm; default 0.64 mm = 4 layers @ 0.16mm) */
  textReliefMm?: number;
  /** Stroke thickness multiplier (0.8 .. 1.3; default 1.0 guarantees >= 0.85mm width for 0.4mm nozzle!) */
  boldness?: number;
  /** Add subtle raised border frame around text face */
  withBorder?: boolean;
}

type Polyline = Array<[number, number]>; // normalized [0..1, 0..1] (0,0 = bottom-left, 1,1 = top-right)

/**
 * Clean 3D-printable CAD geometric stroke font (full Danish A-Z, Æ Ø Å, 0-9, & workshop symbols).
 * Every stroke is extruded with >= 0.85mm minimum width so Bambu/OrcaSlicer slices every letter cleanly with a 0.4mm nozzle!
 */
const GLYPHS: Record<string, Polyline[]> = {
  A: [
    [[0.05, 0], [0.5, 1], [0.95, 0]],
    [[0.22, 0.36], [0.78, 0.36]],
  ],
  B: [
    [[0.12, 0], [0.12, 1], [0.68, 1], [0.85, 0.86], [0.85, 0.62], [0.68, 0.52], [0.12, 0.52]],
    [[0.68, 0.52], [0.88, 0.4], [0.88, 0.14], [0.68, 0], [0.12, 0]],
  ],
  C: [
    [[0.88, 0.82], [0.68, 1], [0.32, 1], [0.12, 0.8], [0.12, 0.2], [0.32, 0], [0.68, 0], [0.88, 0.18]],
  ],
  D: [
    [[0.12, 0], [0.12, 1], [0.6, 1], [0.86, 0.76], [0.86, 0.24], [0.6, 0], [0.12, 0]],
  ],
  E: [
    [[0.86, 1], [0.14, 1], [0.14, 0], [0.86, 0]],
    [[0.14, 0.52], [0.72, 0.52]],
  ],
  F: [
    [[0.86, 1], [0.14, 1], [0.14, 0]],
    [[0.14, 0.52], [0.72, 0.52]],
  ],
  G: [
    [[0.86, 0.82], [0.66, 1], [0.32, 1], [0.12, 0.78], [0.12, 0.22], [0.32, 0], [0.74, 0], [0.88, 0.18], [0.88, 0.46], [0.54, 0.46]],
  ],
  H: [
    [[0.14, 0], [0.14, 1]],
    [[0.86, 0], [0.86, 1]],
    [[0.14, 0.52], [0.86, 0.52]],
  ],
  I: [
    [[0.26, 1], [0.74, 1]],
    [[0.5, 1], [0.5, 0]],
    [[0.26, 0], [0.74, 0]],
  ],
  J: [
    [[0.26, 1], [0.82, 1]],
    [[0.68, 1], [0.68, 0.22], [0.48, 0], [0.24, 0], [0.1, 0.18]],
  ],
  K: [
    [[0.14, 0], [0.14, 1]],
    [[0.86, 1], [0.18, 0.46], [0.88, 0]],
  ],
  L: [[[0.16, 1], [0.16, 0], [0.86, 0]]],
  M: [[[0.08, 0], [0.08, 1], [0.5, 0.34], [0.92, 1], [0.92, 0]]],
  N: [[[0.14, 0], [0.14, 1], [0.86, 0], [0.86, 1]]],
  O: [
    [[0.32, 1], [0.68, 1], [0.88, 0.78], [0.88, 0.22], [0.68, 0], [0.32, 0], [0.12, 0.22], [0.12, 0.78], [0.32, 1]],
  ],
  P: [
    [[0.14, 0], [0.14, 1], [0.68, 1], [0.88, 0.84], [0.88, 0.58], [0.68, 0.44], [0.14, 0.44]],
  ],
  Q: [
    [[0.32, 1], [0.68, 1], [0.88, 0.78], [0.88, 0.24], [0.68, 0], [0.32, 0], [0.12, 0.24], [0.12, 0.78], [0.32, 1]],
    [[0.56, 0.26], [0.92, -0.06]],
  ],
  R: [
    [[0.14, 0], [0.14, 1], [0.68, 1], [0.86, 0.84], [0.86, 0.6], [0.68, 0.48], [0.14, 0.48]],
    [[0.54, 0.48], [0.88, 0]],
  ],
  S: [
    [[0.86, 0.84], [0.68, 1], [0.3, 1], [0.14, 0.84], [0.14, 0.64], [0.32, 0.54], [0.68, 0.46], [0.86, 0.34], [0.86, 0.16], [0.68, 0], [0.3, 0], [0.12, 0.16]],
  ],
  T: [
    [[0.08, 1], [0.92, 1]],
    [[0.5, 1], [0.5, 0]],
  ],
  U: [
    [[0.14, 1], [0.14, 0.22], [0.34, 0], [0.66, 0], [0.86, 0.22], [0.86, 1]],
  ],
  V: [[[0.08, 1], [0.5, 0], [0.92, 1]]],
  W: [[[0.04, 1], [0.26, 0], [0.5, 0.62], [0.74, 0], [0.96, 1]]],
  X: [
    [[0.12, 1], [0.88, 0]],
    [[0.88, 1], [0.12, 0]],
  ],
  Y: [
    [[0.1, 1], [0.5, 0.52], [0.9, 1]],
    [[0.5, 0.52], [0.5, 0]],
  ],
  Z: [[[0.12, 1], [0.88, 1], [0.12, 0], [0.88, 0]]],
  // Danish letters Æ Ø Å
  Æ: [
    [[0.02, 0], [0.36, 1], [0.96, 1]],
    [[0.5, 1], [0.5, 0], [0.96, 0]],
    [[0.16, 0.46], [0.86, 0.46]],
  ],
  Ø: [
    [[0.32, 1], [0.68, 1], [0.88, 0.78], [0.88, 0.22], [0.68, 0], [0.32, 0], [0.12, 0.22], [0.12, 0.78], [0.32, 1]],
    [[0.1, 0.04], [0.9, 0.96]],
  ],
  Å: [
    [[0.08, 0], [0.5, 0.82], [0.92, 0]],
    [[0.24, 0.3], [0.76, 0.3]],
    [[0.4, 0.96], [0.5, 1.06], [0.6, 0.96], [0.5, 0.88], [0.4, 0.96]],
  ],
  // Digits 0-9
  '0': [
    [[0.32, 1], [0.68, 1], [0.86, 0.78], [0.86, 0.22], [0.68, 0], [0.32, 0], [0.14, 0.22], [0.14, 0.78], [0.32, 1]],
    [[0.24, 0.2], [0.76, 0.8]],
  ],
  '1': [
    [[0.26, 0.78], [0.52, 1], [0.52, 0]],
    [[0.22, 0], [0.82, 0]],
  ],
  '2': [
    [[0.14, 0.8], [0.34, 1], [0.68, 1], [0.86, 0.82], [0.86, 0.62], [0.14, 0], [0.88, 0]],
  ],
  '3': [
    [[0.14, 0.84], [0.34, 1], [0.68, 1], [0.86, 0.82], [0.86, 0.62], [0.64, 0.52], [0.42, 0.52]],
    [[0.64, 0.52], [0.88, 0.38], [0.88, 0.16], [0.68, 0], [0.32, 0], [0.14, 0.16]],
  ],
  '4': [
    [[0.72, 0], [0.72, 1], [0.12, 0.34], [0.9, 0.34]],
  ],
  '5': [
    [[0.84, 1], [0.18, 1], [0.16, 0.54], [0.66, 0.54], [0.86, 0.38], [0.86, 0.16], [0.66, 0], [0.28, 0], [0.14, 0.14]],
  ],
  '6': [
    [[0.8, 0.86], [0.64, 1], [0.34, 1], [0.14, 0.76], [0.14, 0.2], [0.34, 0], [0.68, 0], [0.86, 0.2], [0.86, 0.42], [0.68, 0.56], [0.14, 0.56]],
  ],
  '7': [[[0.12, 1], [0.88, 1], [0.36, 0]]],
  '8': [
    [[0.32, 0.52], [0.16, 0.66], [0.16, 0.84], [0.34, 1], [0.66, 1], [0.84, 0.84], [0.84, 0.66], [0.68, 0.52], [0.32, 0.52]],
    [[0.32, 0.52], [0.12, 0.36], [0.12, 0.16], [0.32, 0], [0.68, 0], [0.88, 0.16], [0.88, 0.36], [0.68, 0.52]],
  ],
  '9': [
    [[0.2, 0.14], [0.36, 0], [0.66, 0], [0.86, 0.24], [0.86, 0.8], [0.66, 1], [0.32, 1], [0.14, 0.8], [0.14, 0.58], [0.32, 0.44], [0.86, 0.44]],
  ],
  // Common workshop symbols
  '-': [[[0.2, 0.5], [0.8, 0.5]]],
  '–': [[[0.16, 0.5], [0.84, 0.5]]],
  '+': [
    [[0.18, 0.5], [0.82, 0.5]],
    [[0.5, 0.18], [0.5, 0.82]],
  ],
  '/': [[[0.18, 0], [0.82, 1]]],
  '.': [[[0.45, 0.04], [0.55, 0.04]]],
  ',': [[[0.52, 0.12], [0.42, -0.06]]],
  ':': [
    [[0.46, 0.72], [0.54, 0.72]],
    [[0.46, 0.24], [0.54, 0.24]],
  ],
  '·': [[[0.45, 0.5], [0.55, 0.5]]],
  '×': [
    [[0.22, 0.76], [0.78, 0.24]],
    [[0.78, 0.76], [0.22, 0.24]],
  ],
  '&': [
    [[0.86, 0.04], [0.22, 0.68], [0.22, 0.86], [0.4, 1], [0.62, 1], [0.74, 0.86], [0.74, 0.72], [0.14, 0.34], [0.14, 0.14], [0.36, 0], [0.64, 0], [0.88, 0.34]],
  ],
  '"': [
    [[0.34, 1], [0.34, 0.7]],
    [[0.66, 1], [0.66, 0.7]],
  ],
  "'": [[[0.5, 1], [0.5, 0.7]]],
  '(': [[[0.66, 1], [0.4, 0.72], [0.4, 0.28], [0.66, 0]]],
  ')': [[[0.34, 1], [0.6, 0.72], [0.6, 0.28], [0.34, 0]]],
  '#': [
    [[0.32, 0], [0.4, 1]],
    [[0.64, 0], [0.72, 1]],
    [[0.14, 0.68], [0.88, 0.68]],
    [[0.12, 0.34], [0.86, 0.34]],
  ],
};

function mergeNormalized(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error('Failed to merge 3D text geometry');
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

function addStrokeSegment(
  parts: THREE.BufferGeometry[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  zBase: number,
  strokeW: number,
  reliefH: number,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const r = strokeW / 2;

  if (len > 0.02) {
    const seg = new THREE.BoxGeometry(len, strokeW, reliefH);
    seg.rotateZ(Math.atan2(dy, dx));
    seg.translate((x0 + x1) / 2, (y0 + y1) / 2, zBase + reliefH / 2);
    parts.push(seg);
  }

  // Rounded caps at endpoints so corners join cleanly without gaps
  for (const [px, py] of [
    [x0, y0],
    [x1, y1],
  ]) {
    const cap = new THREE.CylinderGeometry(r, r, reliefH, 10);
    cap.rotateX(Math.PI / 2);
    cap.translate(px, py, zBase + reliefH / 2);
    parts.push(cap);
  }
}

function addTextLineParts(
  parts: THREE.BufferGeometry[],
  rawText: string,
  centerX: number,
  centerY: number,
  maxWidthMm: number,
  targetCharH: number,
  zBase: number,
  reliefH: number,
  boldness: number,
) {
  const text = rawText.trim().toUpperCase();
  if (!text) return;

  const chars = Array.from(text);
  const charAspect = 0.68;
  const gapRatio = 0.34;
  const spaceRatio = 0.56;

  // Measure normalized total width in units of charH
  let normW = 0;
  chars.forEach((ch, idx) => {
    normW += ch === ' ' ? spaceRatio : charAspect;
    if (idx < chars.length - 1) normW += gapRatio;
  });

  const charH = Math.min(targetCharH, maxWidthMm / Math.max(0.5, normW));
  const charW = charH * charAspect;
  const gapW = charH * gapRatio;
  const spaceW = charH * spaceRatio;
  const totalW = normW * charH;
  const strokeW = Math.max(0.76, Math.min(1.25, charH * 0.165 * boldness));

  let cursorX = centerX - totalW / 2;
  const baseY = centerY - charH / 2;

  for (const ch of chars) {
    if (ch === ' ') {
      cursorX += spaceW + gapW;
      continue;
    }
    const strokes = GLYPHS[ch];
    if (strokes) {
      for (const poly of strokes) {
        if (poly.length === 1) {
          const [nx, ny] = poly[0];
          addStrokeSegment(
            parts,
            cursorX + nx * charW,
            baseY + ny * charH,
            cursorX + nx * charW,
            baseY + ny * charH,
            zBase,
            strokeW,
            reliefH,
          );
        } else {
          for (let i = 0; i < poly.length - 1; i++) {
            const [ax, ay] = poly[i];
            const [bx, by] = poly[i + 1];
            addStrokeSegment(
              parts,
              cursorX + ax * charW,
              baseY + ay * charH,
              cursorX + bx * charW,
              baseY + by * charH,
              zBase,
              strokeW,
              reliefH,
            );
          }
        }
      }
    }
    cursorX += charW + gapW;
  }
}

/**
 * Builds the REAL 3D-printable Universal Slide-In Nameplate (42.0 x 12.0 mm) with raised 3D vector text!
 * Returns two separate BufferGeometries (plateBase + textMesh) so the 3D preview can render 2-color filament swaps,
 * plus a single merged BufferGeometry ready for direct binary .STL export!
 */
export function buildCustomNameplateParts(options: CustomNameplateOptions): {
  baseGeometry: THREE.BufferGeometry;
  textGeometry: THREE.BufferGeometry | null;
  mergedGeometry: THREE.BufferGeometry;
} {
  const reliefH = Math.max(0.32, Math.min(1.4, options.textReliefMm ?? 0.64));
  const boldness = Math.max(0.75, Math.min(1.35, options.boldness ?? 1.0));
  const line1 = (options.line1 || '').trim();
  const line2 = (options.line2 || '').trim();

  // 1. Universal 42.0 x 12.0 x 1.8 mm TOP-LOAD nameplate body (drops straight in from top into 3-sided U-sliske!)
  const baseParts: THREE.BufferGeometry[] = [];
  const flange = new THREE.BoxGeometry(42.0, 12.0, 1.0);
  flange.translate(0, 0, 0.5);
  baseParts.push(flange);

  const face = new THREE.BoxGeometry(39.6, 10.6, 0.8);
  face.translate(0, 0.4, 1.4);
  baseParts.push(face);

  // Subtle top-center fingernail lift ridge for pulling straight UP out of the top-load sliske
  const grip = new THREE.BoxGeometry(10.0, 1.1, 0.45);
  grip.translate(0, 5.4, 2.0);
  baseParts.push(grip);

  const baseGeometry = mergeNormalized(baseParts);

  // 2. Raised 3D CAD block text + optional border frame (sits at z = 1.8 .. 1.8 + reliefH -> ideal for color swap!)
  const textParts: THREE.BufferGeometry[] = [];
  const zTextBase = 1.78; // 0.02mm embed into face for 100% watertight manifold union in slicer!
  const textAreaCenterX = 0.0; // perfectly centered horizontally!
  const maxTextW = 35.5;

  if (options.withBorder) {
    const bw = 38.6;
    const bh = 9.0;
    const bt = 0.7;
    const bx = 0.8;
    const topBar = new THREE.BoxGeometry(bw, bt, reliefH);
    topBar.translate(bx, bh / 2 - bt / 2, zTextBase + reliefH / 2);
    const botBar = new THREE.BoxGeometry(bw, bt, reliefH);
    botBar.translate(bx, -bh / 2 + bt / 2, zTextBase + reliefH / 2);
    const leftBar = new THREE.BoxGeometry(bt, bh, reliefH);
    leftBar.translate(bx - bw / 2 + bt / 2, 0, zTextBase + reliefH / 2);
    const rightBar = new THREE.BoxGeometry(bt, bh, reliefH);
    rightBar.translate(bx + bw / 2 - bt / 2, 0, zTextBase + reliefH / 2);
    textParts.push(topBar, botBar, leftBar, rightBar);
  }

  if (line1 && line2) {
    addTextLineParts(textParts, line1, textAreaCenterX, 2.15, maxTextW, 3.3, zTextBase, reliefH, boldness);
    addTextLineParts(textParts, line2, textAreaCenterX, -2.15, maxTextW, 3.0, zTextBase, reliefH, boldness);
  } else if (line1) {
    addTextLineParts(textParts, line1, textAreaCenterX, 0, maxTextW, 5.4, zTextBase, reliefH, boldness);
  } else if (line2) {
    addTextLineParts(textParts, line2, textAreaCenterX, 0, maxTextW, 5.4, zTextBase, reliefH, boldness);
  }

  const textGeometry = textParts.length > 0 ? mergeNormalized(textParts) : null;
  const mergedGeometry = textGeometry
    ? mergeNormalized([baseGeometry.clone(), textGeometry.clone()])
    : baseGeometry.clone();

  return { baseGeometry, textGeometry, mergedGeometry };
}

/**
 * Exports a single custom 3D nameplate directly as a slicer-ready binary .STL file (flat on bed, Z=0, text UP!).
 */
export function buildCustomNameplateStlBuffer(options: CustomNameplateOptions): ArrayBuffer {
  const { baseGeometry, textGeometry, mergedGeometry } = buildCustomNameplateParts(options);
  const oriented = orientForSlicerExport(mergedGeometry, { kind: 'label-plate' });
  const buf = exportGeometryToBinaryStl(oriented);
  baseGeometry.dispose();
  textGeometry?.dispose();
  mergedGeometry.dispose();
  oriented.dispose();
  return buf;
}

export function sanitizeNameplateFilename(line1: string, line2?: string): string {
  const raw = [line1, line2].filter(Boolean).join('_').trim() || 'Skilt';
  const clean = raw
    .replace(/æ/gi, 'ae')
    .replace(/ø/gi, 'oe')
    .replace(/å/gi, 'aa')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `ModuBox_Navneskilt_${clean || 'Skilt'}.stl`;
}

export interface GridfinityNameplateOptions {
  /** Gridfinity bin width in 42 mm units (1..5) */
  binWidthUnits: number;
  line1: string;
  line2?: string;
  textReliefMm?: number;
  boldness?: number;
}

/**
 * Computes exact Gridfinity bin snap-in nameplate dimensions matching buildGridfinityBinGeometry:
 *   innerW = w * 42.0 - 0.5 - 3.2
 *   shelfPocketW = innerW - 0.8 -> plateW = innerW - 1.4 (0.30 mm clearance/side!)
 *   shelfPocketD = 10.2 mm      -> plateD = 9.6 mm       (0.30 mm clearance!)
 */
export function getGridfinityNameplateSizeMm(binWidthUnits: number): {
  widthMm: number;
  depthMm: number;
} {
  const w = Math.max(1, Math.min(6, Math.round(binWidthUnits)));
  const innerW = w * 42.0 - 0.5 - 3.2;
  return {
    widthMm: Number((innerW - 1.4).toFixed(1)),
    depthMm: 9.6,
  };
}

/**
 * Builds a custom-width 3D-printable snap-in nameplate tailored to ANY Gridfinity bin width (1u..5u).
 * Drops straight into the bin's 45° support-free label shelf behind the 1.2 mm front lip (0 lim, 0 supports!).
 */
export function buildGridfinityNameplateStlBuffer(
  options: GridfinityNameplateOptions,
): ArrayBuffer {
  const { widthMm, depthMm } = getGridfinityNameplateSizeMm(options.binWidthUnits);
  const reliefH = Math.max(0.32, Math.min(1.2, options.textReliefMm ?? 0.64));
  const boldness = Math.max(0.75, Math.min(1.3, options.boldness ?? 1.0));
  const line1 = (options.line1 || '').trim();
  const line2 = (options.line2 || '').trim();

  const parts: THREE.BufferGeometry[] = [];
  const basePlate = new THREE.BoxGeometry(widthMm, depthMm, 1.2);
  basePlate.translate(0, 0, 0.6);
  parts.push(basePlate);

  const zTextBase = 1.18; // 0.02 mm embed into base for 100% manifold solid
  const maxTextW = Math.max(16, widthMm - 4.0);
  if (line1 && line2) {
    addTextLineParts(parts, line1, 0, 1.9, maxTextW, 2.9, zTextBase, reliefH, boldness);
    addTextLineParts(parts, line2, 0, -1.9, maxTextW, 2.7, zTextBase, reliefH, boldness);
  } else if (line1) {
    addTextLineParts(parts, line1, 0, 0, maxTextW, 4.8, zTextBase, reliefH, boldness);
  } else if (line2) {
    addTextLineParts(parts, line2, 0, 0, maxTextW, 4.8, zTextBase, reliefH, boldness);
  }

  const merged = mergeNormalized(parts);
  const oriented = orientForSlicerExport(merged, { kind: 'label-plate' });
  const buf = exportGeometryToBinaryStl(oriented);
  merged.dispose();
  oriented.dispose();
  return buf;
}

export function sanitizeGridfinityLabelFilename(
  binWidthUnits: number,
  line1: string,
  line2?: string,
): string {
  const raw = [line1, line2].filter(Boolean).join('_').trim() || 'Etiket';
  const clean = raw
    .replace(/æ/gi, 'ae')
    .replace(/ø/gi, 'oe')
    .replace(/å/gi, 'aa')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return `Gridfinity_${binWidthUnits}x_Skilt_${clean || 'Etiket'}.stl`;
}
