import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BATTERY_SPECS,
  DRAWER_WALL,
  FOOTPRINTS,
  GRIDFINITY_BIN_CLEARANCE,
  GRIDFINITY_PITCH,
  GRIDFINITY_UNIT_H,
  HEIGHT_SPECS,
  ROOF_META,
  WALL_THICKNESS,
  getFilamentDryboxSpec,
  getModuleOuterHeightMm,
  getSkadisHookPositionsX,
  getSplitDrawerCols,
} from '../data/specs';
import type {
  BaseType,
  BatteryKind,
  BodyHeightU,
  FilamentRollerType,
  FootprintId,
  GridfinityModuleKind,
  PartGeometrySpec,
  RoofType,
} from '../types/modubox';

/**
 * Helper to create a centered 2D rounded rectangle Shape (in XY plane).
 */
function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const radius = Math.min(r, w / 2 - 0.1, d / 2 - 0.1);
  const x = -w / 2;
  const y = -d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + w - radius, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + radius);
  shape.lineTo(x + w, y + d - radius);
  shape.quadraticCurveTo(x + w, y + d, x + w - radius, y + d);
  shape.lineTo(x + radius, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

/**
 * Helper to create a rounded rectangle Path (for cutting holes in ExtrudeGeometry).
 */
function createRoundedRectHole(
  w: number,
  d: number,
  r: number,
  cx = 0,
  cy = 0,
): THREE.Path {
  const radius = Math.min(r, w / 2 - 0.1, d / 2 - 0.1);
  const x = cx - w / 2;
  const y = cy - d / 2;
  const path = new THREE.Path();
  path.moveTo(x + radius, y);
  path.lineTo(x + w - radius, y);
  path.quadraticCurveTo(x + w, y, x + w, y + radius);
  path.lineTo(x + w, y + d - radius);
  path.quadraticCurveTo(x + w, y + d, x + w - radius, y + d);
  path.lineTo(x + radius, y + d);
  path.quadraticCurveTo(x, y + d, x, y + d - radius);
  path.lineTo(x, y + radius);
  path.quadraticCurveTo(x, y, x + radius, y);
  return path;
}

/**
 * Extrudes a 2D XY shape vertically along +Y starting at yBottom.
 */
function extrudeVertical(
  shape: THREE.Shape,
  height: number,
  yBottom: number,
  bevelSize = 0,
  curveSegments = 8,
): THREE.BufferGeometry {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, height - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize: bevelSize,
    bevelSegments: bevelSize > 0 ? 2 : 1,
    curveSegments,
  });
  // ExtrudeGeometry extrudes along +Z from 0..depth.
  // Rotate -90 deg around X so +Z becomes +Y, and +Y becomes -Z.
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, yBottom + bevelSize, 0);
  return geom;
}

/**
 * Creates a clean BoxGeometry positioned by center (cx, cy, cz) with size (w, h, d).
 */
function box(
  w: number,
  h: number,
  d: number,
  cx: number,
  cy: number,
  cz: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Normalizes geometries to non-indexed position+normal only and merges into one BufferGeometry.
 */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (g.attributes.uv) {
      g.deleteAttribute('uv');
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error('Failed to merge parametric geometry parts');
  }
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

/**
 * Builds a real Gridfinity 42x42mm baseplate socket grid resting on yBase.
 * Creates the raised perimeter grid bars forming recessed 42x42mm pockets.
 */
function createGridfinityBaseplateParts(
  cols: number,
  rows: number,
  yBase: number,
  barHeight = 4.2,
  barThickness = 2.6,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const totalW = cols * GRIDFINITY_PITCH;
  const totalD = rows * GRIDFINITY_PITCH;

  // Bars along X (rows + 1 bars)
  for (let r = 0; r <= rows; r++) {
    const z = -totalD / 2 + r * GRIDFINITY_PITCH;
    const thick = r === 0 || r === rows ? barThickness * 0.75 : barThickness;
    const zOffset = r === 0 ? thick / 2 : r === rows ? -thick / 2 : 0;
    parts.push(
      box(totalW, barHeight, thick, 0, yBase + barHeight / 2, z + zOffset),
    );
  }

  // Bars along Z (cols + 1 bars)
  for (let c = 0; c <= cols; c++) {
    const x = -totalW / 2 + c * GRIDFINITY_PITCH;
    const thick = c === 0 || c === cols ? barThickness * 0.75 : barThickness;
    const xOffset = c === 0 ? thick / 2 : c === cols ? -thick / 2 : 0;
    parts.push(
      box(thick, barHeight, totalD, x + xOffset, yBase + barHeight / 2, 0),
    );
  }

  return parts;
}

/**
 * Shared layout for the Top-to-Bottom Drop-and-Slide 45° Dovetail Interlock + Flush Underside Click-Lock.
 * - S/M (W < 220): 1 locking zone (center X=0), 4 interlocking 45° dovetail cleats (2 cols x 2 rows)
 * - L/XL (W >= 220): 2 independent symmetrical half-zones (X = ±W*0.25), 8 interlocking 45° dovetail cleats
 *   so two small boxes slide-and-lock side-by-side onto one wide box!
 * - Zero exterior protrusions on front, back, left, or right walls!
 */
export function getSlideCleatLayout(outerW: number, outerD: number): {
  zoneCentersX: number[];
  cleatColsX: number[];
  cleatRowsZ: number[];
  catchLugZ: number;
  latchPocketDepth: number;
  latchPocketWidth: number;
} {
  const isWide = outerW >= 220;
  const zoneCentersX = isWide ? [-outerW * 0.25, outerW * 0.25] : [0];
  const cleatColsX = isWide
    ? [
        -outerW * 0.25 - 27,
        -outerW * 0.25 + 27,
        outerW * 0.25 - 27,
        outerW * 0.25 + 27,
      ]
    : [-outerW * 0.26, outerW * 0.26];
  const cleatRowsZ = [-outerD * 0.23, outerD * 0.19];
  return {
    zoneCentersX,
    cleatColsX,
    cleatRowsZ,
    catchLugZ: outerD / 2 - 15.8,
    latchPocketDepth: 22.0,
    latchPocketWidth: 24.0,
  };
}

/**
 * Helper: builds a 100% SUPPORT-FREE 45° pointed teardrop slot Path (in XY shape coords where y_2d = -z_world).
 * When a housing prints flat on its back wall (-Z on PEI bed, +Z up), the top (+Z) end closes at an exact 45° apex ->
 * ZERO horizontal bridges & ZERO supports even with OrcaSlicer Auto-Support turned ON!
 */
function createTeardropSlotHole(
  cx: number,
  czCenter: number,
  widthX: number,
  flatLenZ: number,
): THREE.Path {
  const hw = widthX / 2;
  const halfLen = flatLenZ / 2;
  const yBack = -(czCenter - halfLen); // closest to PEI bed
  const yFront = -(czCenter + halfLen); // straight side ends here
  const yApex = yFront - hw; // 45° pointed roof apex (zero overhang!)
  const path = new THREE.Path();
  path.moveTo(cx, yApex);
  path.lineTo(cx + hw, yFront);
  path.lineTo(cx + hw, yBack);
  path.lineTo(cx - hw, yBack);
  path.lineTo(cx - hw, yFront);
  path.closePath();
  return path;
}

/**
 * Helper: rounded rectangle with clean front underside latch pocket cutouts along y_2d = -D/2 (world front +Z).
 */
function createRoundedRectShapeWithFrontNotches(
  w: number,
  d: number,
  r: number,
  notchCentersX: number[],
  notchW: number,
  notchD: number,
): THREE.Shape {
  const radius = Math.min(r, w / 2 - 0.1, d / 2 - 0.1);
  const x = -w / 2;
  const y = -d / 2;
  const sorted = [...notchCentersX].sort((a, b) => a - b);
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  for (const nx of sorted) {
    shape.lineTo(nx - notchW / 2, y);
    shape.lineTo(nx - notchW / 2, y + notchD);
    shape.lineTo(nx + notchW / 2, y + notchD);
    shape.lineTo(nx + notchW / 2, y);
  }
  shape.lineTo(x + w - radius, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + radius);
  shape.lineTo(x + w, y + d - radius);
  shape.quadraticCurveTo(x + w, y + d, x + w - radius, y + d);
  shape.lineTo(x + radius, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

/**
 * Helper: builds a 100% SUPPORT-FREE 2D keyhole Path (in XY shape coords where y_2d = -z_world)
 * for one Drop-and-Slide underside 45° dovetail track:
 *  - Back wide drop-in well (world z = cz - 24.0 .. cz - 7.5, width = 20.4 mm)
 *  - 45° self-centering funnel transition into the narrow dovetail lock groove
 *  - 45° pointed teardrop arch tip at front (+Z) so even when a drawer housing prints
 *    lying flat on its back wall, the keyhole has MAX 45° overhang -> ZERO SUPPORTS!
 */
function createKeyholeSlotPath(
  cx: number,
  cz: number,
  grooveW: number,
  wellW = 20.4,
): THREE.Path {
  const hg = grooveW / 2;
  const hw = wellW / 2;
  const funnelDz = Math.max(0.5, hw - hg); // exact 45° transition from well -> groove!

  const yTip = -cz - 7.5 - hg; // 45° pointed arch apex (max 45° overhang when printed on back wall!)
  const yFront = -cz - 7.5; // world z = cz + 7.5 (cleat stop shoulders)
  const yMid = -cz + 7.5; // world z = cz - 7.5 (start of lock groove)
  const yWellStep = -cz + 7.5 + funnelDz; // 45° funnel back into wide drop-in well
  const yBack = -cz + 24.0; // world z = cz - 24.0 (back of entry well, closest to bed)

  const path = new THREE.Path();
  path.moveTo(cx, yTip);
  path.lineTo(cx + hg, yFront);
  path.lineTo(cx + hg, yMid);
  path.lineTo(cx + hw, yWellStep);
  path.lineTo(cx + hw, yBack);
  path.lineTo(cx - hw, yBack);
  path.lineTo(cx - hw, yWellStep);
  path.lineTo(cx - hg, yMid);
  path.lineTo(cx - hg, yFront);
  path.closePath();
  return path;
}

/**
 * Builds the TOP interlocking 45° Drop-and-Slide Dovetail Cleats + Front Ramped Catch Lugs.
 * - Cleat profile (100% support-free 45° flare):
 *     y = H .. H+1.2: 14.0mm vertical neck
 *     y = H+1.2 .. H+2.8: 45° flare from 14.0mm -> 17.2mm
 *     y = H+2.8 .. H+3.2: 17.2mm top head (length 14.0mm along Z)
 * - Drops straight into upper box's 20.4mm entry wells and slides 16mm back to lock flush!
 * - ZERO exterior lugs on front, back, left, or right walls!
 */
function createStackingRimParts(
  outerW: number,
  outerD: number,
  height: number,
  includeTopRim = true,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  if (!includeTopRim) return parts;

  const layout = getSlideCleatLayout(outerW, outerD);

  // 1. Upward-standing 45° flared dovetail cleats (4 on S/M, 8 on L/XL)
  for (const cx of layout.cleatColsX) {
    for (const cz of layout.cleatRowsZ) {
      const cleatShape = new THREE.Shape();
      cleatShape.moveTo(cx - 7.0, height);
      cleatShape.lineTo(cx + 7.0, height);
      cleatShape.lineTo(cx + 7.0, height + 1.2);
      cleatShape.lineTo(cx + 8.6, height + 2.8);
      cleatShape.lineTo(cx + 8.6, height + 3.2);
      cleatShape.lineTo(cx - 8.6, height + 3.2);
      cleatShape.lineTo(cx - 8.6, height + 2.8);
      cleatShape.lineTo(cx - 7.0, height + 1.2);
      cleatShape.closePath();
      parts.push(extrudeAlongZ(cleatShape, cz - 7.0, cz + 7.0));
      // 45° rear print-ramp (z = cz - 10.2 .. cz - 7.0) sitting cleanly inside the upper box's open entry well ->
      // lets every top cleat print 100% SUPPORT-FREE even when drawer housings lie flat on their back wall!
      const rampProfile = new THREE.Shape();
      rampProfile.moveTo(cz - 10.2, height);
      rampProfile.lineTo(cz - 7.0, height);
      rampProfile.lineTo(cz - 7.0, height + 3.2);
      rampProfile.closePath();
      const rampGeom = new THREE.ExtrudeGeometry(rampProfile, {
        depth: 14.0,
        bevelEnabled: false,
      });
      // ExtrudeGeometry builds in XY (here X=Z, Y=Y) and extrudes along +Z (here thickness along X)
      rampGeom.rotateY(-Math.PI / 2);
      rampGeom.translate(cx + 7.0, 0, 0);
      parts.push(rampGeom);
    }
  }

  // Note: Front click-lock engagement is now a 100% SUPPORT-FREE RECESSED 45° TEARDROP CATCH SLOT
  // cut directly into the top slab of drawer/tilt-bin housings & bases (ZERO external bumps -> ZERO supports in OrcaSlicer!).
  return parts;
}

/**
 * Builds the UNDERSIDE Drop-and-Slide 45° Dovetail Keyhole Channels + Recessed Front Click-Lock Pocket.
 * - 3 stepped undercut sub-layers (0..1.1mm @ 14.8mm, 1.1..2.0mm @ 16.6mm, 2.0..3.8mm @ 18.4mm)
 *   providing >= 0.40mm clearance per side at EVERY height + 0.60mm top clearance (3.2mm cleat inside 3.8mm pocket)
 *   + 1.20mm solid mechanical undercut retention per side!
 * - 100% support-free 3D printing (each upper layer sits strictly inside/above lower layer, 0° overhang!).
 * - Open flush front underside notch (24 x 22 x 3.8mm) houses the compliant underside click-lock clip with ZERO exterior protrusion!
 */
function createRecessedStackableBottom(
  W: number,
  D: number,
  cornerR: number,
  skirtH = 3.8,
  deckT = 2.0,
  extraDeckHoles: THREE.Path[] = [],
): THREE.BufferGeometry[] {
  const layout = getSlideCleatLayout(W, D);
  const parts: THREE.BufferGeometry[] = [];

  const subLayers: Array<{ y0: number; y1: number; grooveW: number }> = [
    { y0: 0, y1: Math.min(1.1, skirtH * 0.3), grooveW: 14.8 },
    { y0: Math.min(1.1, skirtH * 0.3), y1: Math.min(2.0, skirtH * 0.55), grooveW: 16.6 },
    { y0: Math.min(2.0, skirtH * 0.55), y1: skirtH, grooveW: 18.4 },
  ];

  for (const sl of subLayers) {
    const outer = createRoundedRectShapeWithFrontNotches(
      W,
      D,
      cornerR,
      layout.zoneCentersX,
      layout.latchPocketWidth,
      layout.latchPocketDepth,
    );
    for (const cx of layout.cleatColsX) {
      for (const cz of layout.cleatRowsZ) {
        outer.holes.push(createKeyholeSlotPath(cx, cz, sl.grooveW, 20.4));
      }
    }
    // Punches matching clearance holes through underside skirt too when roof has underside M3 handle screws!
    for (const eh of extraDeckHoles) {
      outer.holes.push(eh);
    }
    parts.push(extrudeVertical(outer, sl.y1 - sl.y0, sl.y0));
  }

  // Solid sealed inner floor deck closing the top of all keyhole tracks & latch pockets (0 bevel -> dead-flat back wall on PEI bed!)
  const deckShape = createRoundedRectShape(W, D, cornerR);
  for (const eh of extraDeckHoles) {
    deckShape.holes.push(eh);
  }
  parts.push(extrudeVertical(deckShape, deckT, skirtH, 0));
  return parts;
}

/**
 * Helper: extrudes an XY cross-section profile along Z from zStart to zEnd.
 * Used for true 45° chamfered V-rails and matching recessed V-groove drawer walls!
 */
function extrudeAlongZ(
  shape: THREE.Shape,
  zStart: number,
  zEnd: number,
): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, zEnd - zStart),
    bevelEnabled: false,
    curveSegments: 4,
  });
  g.translate(0, 0, zStart);
  return g;
}

/**
 * Builds a housing wall (left, right, or split center divider) with a RECESSED 45° DOVETAIL TRACK
 * cut directly into the wall thickness — houses the separate telescopic slide rail cleanly with zero dead voids!
 */
function createTrackHousingWall(
  outerX: number,
  inwardSign: 1 | -1,
  wallThick: number,
  wallBottomY: number,
  wallTopY: number,
  trackCentersY: number[],
  zStart: number,
  zEnd: number,
  grooveDepth = 1.9,
  grooveFlatH = 6.2,
): THREE.BufferGeometry {
  const innerX = outerX + inwardSign * wallThick;
  const grooveBottomX = innerX - inwardSign * grooveDepth;
  const halfOuter = grooveFlatH / 2 + grooveDepth;
  const halfInner = grooveFlatH / 2;
  const sorted = [...trackCentersY].sort((a, b) => a - b);

  const shape = new THREE.Shape();
  if (inwardSign === 1) {
    // Left wall: outerX on left, innerX on right (grooves cut leftward into innerX)
    shape.moveTo(outerX, wallBottomY);
    shape.lineTo(innerX, wallBottomY);
    for (const cy of sorted) {
      shape.lineTo(innerX, Math.max(wallBottomY + 0.5, cy - halfOuter));
      shape.lineTo(grooveBottomX, cy - halfInner);
      shape.lineTo(grooveBottomX, cy + halfInner);
      shape.lineTo(innerX, Math.min(wallTopY - 0.5, cy + halfOuter));
    }
    shape.lineTo(innerX, wallTopY);
    shape.lineTo(outerX, wallTopY);
  } else {
    // Right wall: outerX on right, innerX on left (grooves cut rightward into innerX)
    shape.moveTo(outerX, wallBottomY);
    shape.lineTo(outerX, wallTopY);
    shape.lineTo(innerX, wallTopY);
    for (const cy of [...sorted].reverse()) {
      shape.lineTo(innerX, Math.min(wallTopY - 0.5, cy + halfOuter));
      shape.lineTo(grooveBottomX, cy + halfInner);
      shape.lineTo(grooveBottomX, cy - halfInner);
      shape.lineTo(innerX, Math.max(wallBottomY + 0.5, cy - halfOuter));
    }
    shape.lineTo(innerX, wallBottomY);
  }
  shape.closePath();
  return extrudeAlongZ(shape, zStart, zEnd);
}

/**
 * Builds a slim drawer side wall with a RECESSED 45° DOVETAIL TRACK on its outer face,
 * matching the separate telescopic H-profile slide rail!
 */
function createVGrooveDrawerWall(
  innerFaceX: number,
  outwardSign: 1 | -1,
  wallBottomY: number,
  wallTopY: number,
  grooveCenterY: number,
  zStart: number,
  zEnd: number,
  fullWallThick = 3.9,
  grooveDepth = 1.9,
  grooveFlatH = 6.2,
): THREE.BufferGeometry {
  const outerX = innerFaceX + outwardSign * fullWallThick;
  const grooveBottomX = outerX - outwardSign * grooveDepth;
  const grooveOuterHalfH = grooveFlatH / 2 + grooveDepth;
  const grooveInnerHalfH = grooveFlatH / 2;

  const yBot = Math.max(wallBottomY + 0.5, grooveCenterY - grooveOuterHalfH);
  const yInnerBot = grooveCenterY - grooveInnerHalfH;
  const yInnerTop = grooveCenterY + grooveInnerHalfH;
  const yTop = Math.min(wallTopY - 0.5, grooveCenterY + grooveOuterHalfH);

  const shape = new THREE.Shape();
  if (outwardSign === 1) {
    shape.moveTo(innerFaceX, wallBottomY);
    shape.lineTo(outerX, wallBottomY);
    shape.lineTo(outerX, yBot);
    shape.lineTo(grooveBottomX, yInnerBot);
    shape.lineTo(grooveBottomX, yInnerTop);
    shape.lineTo(outerX, yTop);
    shape.lineTo(outerX, wallTopY);
    shape.lineTo(innerFaceX, wallTopY);
  } else {
    shape.moveTo(innerFaceX, wallBottomY);
    shape.lineTo(innerFaceX, wallTopY);
    shape.lineTo(outerX, wallTopY);
    shape.lineTo(outerX, yTop);
    shape.lineTo(grooveBottomX, yInnerTop);
    shape.lineTo(grooveBottomX, yInnerBot);
    shape.lineTo(outerX, yBot);
    shape.lineTo(outerX, wallBottomY);
  }
  shape.closePath();
  return extrudeAlongZ(shape, zStart, zEnd);
}

/**
 * 2-PART GUIDE RAIL: OUTER CHANNEL (White/Body color, mounts into housing wall)
 * Features a true recessed horizontal travel slot along its length where the orange sliding stopper rides!
 * Centered on X=0, Y=0, Z=0. Prints FLAT on its broad side (0 supports!).
 */
export function buildDrawerRailOuterGeometry(
  footprintId: FootprintId,
  isSlim = false,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const len = fp.outerDepthMm - 18;
  const railH = isSlim ? 11.4 : 14.8;
  const thick = 2.6;
  const slotLen = len * 0.56;
  const slotH = isSlim ? 3.4 : 4.4;

  // Build side profile in XY (X = Z-length along rail, Y = rail height), extrude along Z, then rotateY(PI/2) so length is along Z!
  const shape = createRoundedRectShape(len, railH, railH * 0.35);
  shape.holes.push(createRoundedRectHole(slotLen, slotH, slotH * 0.45, 0, 0));

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.35,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geom.translate(0, 0, -thick / 2);
  geom.rotateY(Math.PI / 2);
  return mergeParts([geom]);
}

/**
 * SEPARATE 3D-PRINTED TELESCOPIC DRAWER SLIDE RAIL (Inner dark charcoal slider bar — Butterfly / H-Dovetail profile!)
 * Centered on X=0, Y=0, Z=0.
 *  - Center web (1.6mm wide x slideH tall) sits cleanly in the 2.2mm gap between housing & drawer
 *  - Left & Right 45° wings protrude 1.6mm into BOTH the housing recessed track AND the drawer recessed track!
 *  - Prints FLAT on the build plate (0 supports, layer lines run along glide direction for ultra-smooth travel!)
 */
export function buildDrawerSlideGeometry(
  footprintId: FootprintId,
  isSlim = false,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  // Strictly shorter than housing interior so rail stays 9.1mm behind drawer facade when closed!
  const len = fp.outerDepthMm - 20;
  const webHalfW = 0.8; // 1.6mm center spine (fits 2.2mm gap with 0.30mm clearance each side)
  const wingProtrusion = 1.6; // engages cleanly into 1.9mm track with 0.30mm clearance!
  const halfWebH = isSlim ? 4.6 : 6.0;
  const halfWingBaseH = isSlim ? 3.8 : 4.7;
  const halfWingTipH = Math.max(1.4, halfWingBaseH - wingProtrusion);

  const shape = new THREE.Shape();
  shape.moveTo(-webHalfW, -halfWebH);
  shape.lineTo(webHalfW, -halfWebH);
  shape.lineTo(webHalfW, -halfWingBaseH);
  shape.lineTo(webHalfW + wingProtrusion, -halfWingTipH);
  shape.lineTo(webHalfW + wingProtrusion, halfWingTipH);
  shape.lineTo(webHalfW, halfWingBaseH);
  shape.lineTo(webHalfW, halfWebH);
  shape.lineTo(-webHalfW, halfWebH);
  shape.lineTo(-webHalfW, halfWingBaseH);
  shape.lineTo(-webHalfW - wingProtrusion, halfWingTipH);
  shape.lineTo(-webHalfW - wingProtrusion, -halfWingTipH);
  shape.lineTo(-webHalfW, -halfWingBaseH);
  shape.closePath();

  const parts: THREE.BufferGeometry[] = [];
  parts.push(extrudeAlongZ(shape, -len / 2, len / 2));

  // Flush end caps strictly within the 1.6mm center spine thickness (never protrude or bind!)
  parts.push(box(1.6, halfWebH * 1.9, 2.4, 0, 0, -len / 2 + 1.2));
  parts.push(box(1.6, halfWebH * 1.9, 2.4, 0, 0, len / 2 - 1.2));

  return mergeParts(parts);
}

/**
 * ORANGE PILL TRAVEL-STOPPER
 * Rides cleanly inside the Outer Guide Rail's horizontal slot (zero rail interference, flush tactile pill shape!).
 */
export function buildSlideStopperGeometry(): THREE.BufferGeometry {
  const shape = createRoundedRectShape(13.0, 4.0, 1.9);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.3,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geom.translate(0, 0, -1.1);
  geom.rotateY(Math.PI / 2);
  return mergeParts([geom]);
}

/**
 * 1. DRAWER HOUSING (Zero-collision audited!)
 *  - Recessed underside stacking skirt (0..3.4mm) + floor deck (3.4..6.0mm) -> clears lower box rim/cleats by 0.6mm!
 *  - Front upper catch bridge at z = D/2 - 6.6mm (spans D/2 - 8.2 .. D/2 - 5.0) -> clears faceplate (D/2 - 4.4) by 0.6mm & lock cam (D/2 - 8.8) by 0.6mm!
 */
export function buildDrawerHousingGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
  isDouble = false,
  isSplit = false,
  isTriple = false,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = isTriple
    ? getModuleOuterHeightMm('triple-drawer', 3)
    : isDouble
      ? getModuleOuterHeightMm('double-drawer', 2)
      : getModuleOuterHeightMm('drawer', heightU);
  const outerWall = 3.8;
  const backWall = 3.2;
  const floorTopY = 5.8; // 3.8mm underside drop-and-slide dovetail channels + 2.0mm solid floor deck!
  const roofT = 4.0; // Split into 2.2mm lower slab (recessed 45° cam lock slot) + 1.8mm upper slab (recessed 45° top catch slot) -> 0 SUPPORTS!
  const cornerR = 5;

  const trackZStart = -D / 2 + backWall;
  const trackZEnd = D / 2 - 1.0;

  const parts: THREE.BufferGeometry[] = [];
  const layout = getSlideCleatLayout(W, D);

  // Underside 45° drop-and-slide dovetail channels (100% dead-flat back face for zero-support back-down printing!)
  parts.push(...createRecessedStackableBottom(W, D, cornerR, 3.8, 2.0));

  // Determine cam lock slot X centers (1 center for standard/double/triple; 2 bay centers for split-drawer)
  let camCentersX: number[] = [0];
  let splitMeta: {
    dividerCenterX: number;
    dividerT: number;
    leftCenterX: number;
    rightCenterX: number;
  } | null = null;
  if (isSplit) {
    const [leftCols, rightCols] = getSplitDrawerCols(footprintId);
    const totalSplitCols = leftCols + rightCols;
    const innerSpan = W - outerWall * 2;
    const dividerT = 5.6;
    const leftBayW = ((innerSpan - dividerT) * leftCols) / totalSplitCols;
    const dividerCenterX = -innerSpan / 2 + leftBayW + dividerT / 2;
    const leftCenterX = (-W / 2 + outerWall + (dividerCenterX - dividerT / 2)) / 2;
    const rightCenterX = (dividerCenterX + dividerT / 2 + (W / 2 - outerWall)) / 2;
    camCentersX = [leftCenterX, rightCenterX];
    splitMeta = { dividerCenterX, dividerT, leftCenterX, rightCenterX };
  }

  // Top roof built as 2 support-free slabs:
  //  - Lower slab (H - 4.0 .. H - 1.8): punched with recessed 45° teardrop cam lock slot(s) at z = D/2 - 10.2! (NO hanging catch bridges!)
  //  - Upper slab (H - 1.8 .. H): punched with recessed 45° teardrop top catch slot(s) at z = catchLugZ! (NO protruding top catch bump!)
  const roofLowerShape = createRoundedRectShape(W, D, cornerR);
  for (const cx of camCentersX) {
    roofLowerShape.holes.push(createTeardropSlotHole(cx, D / 2 - 10.2, 9.6, 5.2));
  }
  parts.push(extrudeVertical(roofLowerShape, 2.2, H - roofT, 0));

  const roofUpperShape = createRoundedRectShape(W, D, cornerR);
  for (const zx of layout.zoneCentersX) {
    roofUpperShape.holes.push(createTeardropSlotHole(zx, layout.catchLugZ, 14.8, 4.6));
  }
  parts.push(extrudeVertical(roofUpperShape, 1.8, H - 1.8, 0));

  // Back wall (coplanar at z = -D/2 for 100% flat adhesion on PEI build plate!)
  const midH = H - floorTopY - roofT;
  parts.push(box(W - 4, midH, backWall, 0, floorTopY + midH / 2, -D / 2 + backWall / 2));

  // Rail track center heights (every drawer sits +2.4mm CLEAR above floorTopY / shelves!)
  const grooveFlatH = isTriple ? 4.8 : 6.2;
  const trackCentersY = isTriple
    ? [20.5, 56.5, 92.5]
    : isDouble
      ? [23.0, 64.2]
      : [heightU === 1 ? 23.0 : 28.0];

  // Left & Right outer side walls WITH RECESSED 45° DOVETAIL SLIDE TRACKS!
  parts.push(
    createTrackHousingWall(
      -W / 2,
      1,
      outerWall,
      floorTopY,
      H - roofT,
      trackCentersY,
      trackZStart,
      trackZEnd,
      1.9,
      grooveFlatH,
    ),
  );
  parts.push(
    createTrackHousingWall(
      W / 2,
      -1,
      outerWall,
      floorTopY,
      H - roofT,
      trackCentersY,
      trackZStart,
      trackZEnd,
      1.9,
      grooveFlatH,
    ),
  );

  // Helper: creates an internal horizontal shelf WITH a 100% support-free 45° teardrop cam lock slot punched cleanly into it!
  // ZERO hanging catch bridges -> ZERO internal supports in OrcaSlicer even with Auto-Supports ON!
  const addSlottedShelf = (shelfCenterY: number, shelfT: number) => {
    const shelfW = W - outerWall * 2;
    const shelfD = D - 4.5;
    const shelfCenterZ = 1.2;
    const sShape = new THREE.Shape();
    const x0 = -shelfW / 2;
    const x1 = shelfW / 2;
    // y_2d = -z_world -> shelf spans world z = shelfCenterZ - shelfD/2 .. shelfCenterZ + shelfD/2
    const yFront = -(shelfCenterZ + shelfD / 2);
    const yBack = -(shelfCenterZ - shelfD / 2);
    sShape.moveTo(x0, yFront);
    sShape.lineTo(x1, yFront);
    sShape.lineTo(x1, yBack);
    sShape.lineTo(x0, yBack);
    sShape.closePath();
    sShape.holes.push(createTeardropSlotHole(0, D / 2 - 10.2, 9.6, 5.2));
    parts.push(extrudeVertical(sShape, shelfT, shelfCenterY - shelfT / 2, 0));
  };

  if (isTriple) {
    addSlottedShelf(39.2, 2.4);
    addSlottedShelf(75.2, 2.4);
  } else if (isSplit && splitMeta) {
    parts.push(
      createTrackHousingWall(
        splitMeta.dividerCenterX,
        -1,
        splitMeta.dividerT / 2,
        floorTopY,
        H - roofT,
        trackCentersY,
        trackZStart,
        trackZEnd,
        1.9,
        grooveFlatH,
      ),
    );
    parts.push(
      createTrackHousingWall(
        splitMeta.dividerCenterX,
        1,
        splitMeta.dividerT / 2,
        floorTopY,
        H - roofT,
        trackCentersY,
        trackZStart,
        trackZEnd,
        1.9,
        grooveFlatH,
      ),
    );
  } else if (isDouble) {
    addSlottedShelf(45.2, 2.6);
  }

  parts.push(...createStackingRimParts(W, D, H, true));
  return mergeParts(parts);
}

/**
 * 2. DRAWER TRAY (Zero-collision audited! Suspended +2.6mm CLEAR above housing floor on telescopic slides!)
 */
export function buildDrawerTrayGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
  isDoubleHalf = false,
  isTripleSlice = false,
  splitSide?: 'left' | 'right',
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const outerWall = 3.8;

  let trayCols = fp.gridCols;
  let bayInnerW = W - outerWall * 2;

  if (splitSide) {
    const [leftCols, rightCols] = getSplitDrawerCols(footprintId);
    const totalSplitCols = leftCols + rightCols;
    const innerSpan = W - outerWall * 2;
    const dividerT = 5.6;
    const leftBayW = ((innerSpan - dividerT) * leftCols) / totalSplitCols;
    const rightBayW = innerSpan - dividerT - leftBayW;
    trayCols = splitSide === 'left' ? leftCols : rightCols;
    bayInnerW = splitSide === 'left' ? leftBayW : rightBayW;
  }

  const slideWebGap = 2.2;
  const trayOuterW = bayInnerW - slideWebGap * 2;
  const sideWallThick = 4.0;
  const trayInnerW = trayOuterW - sideWallThick * 2;

  const backWallT = 2.2;
  const binBayD = fp.gridRows * GRIDFINITY_PITCH + 1.0;

  // Audited Push-to-Turn Z stack-up (outerDepthMm = innerDepthMm + 21):
  // backZ = -D/2 + 4.0 (0.8mm clear of 3.2mm back wall)
  // binBay = backZ + 2.2 .. backZ + 2.2 + binBayD
  // partition (1.6mm) = D/2 - 14.8 .. D/2 - 13.2
  // push-in lock chamber (9.6mm) = D/2 - 13.2 .. D/2 - 3.6:
  //   - cam at rest (0mm) = D/2 - 9.8..-7.6; pushed IN (-2.8mm) = D/2 - 12.6..-10.4 (0.6mm clear of partition!)
  //   - housing catch bridge = D/2 - 7.0..-4.2 (0.6mm clear of cam at rest & 0.6mm clear of facade!)
  // facade (3.0mm) = D/2 - 3.6 .. D/2 - 0.6 (0.6mm crisp shadow reveal!)
  const backZ = -D / 2 + 4.0;
  const binCenterZ = backZ + backWallT + binBayD / 2;
  const partitionZ = backZ + backWallT + binBayD + 0.8;
  const frontFaceZ = D / 2 - 2.1;
  const trayFrontEndZ = frontFaceZ - 1.5; // D/2 - 3.6 -> sits 100% flush behind separate Facade back (0 overlap!)
  const trayTotalD = trayFrontEndZ - backZ;
  const trayCenterZ = (backZ + trayFrontEndZ) / 2;

  const fullFaceH = isTripleSlice
    ? 28.8
    : isDoubleHalf
      ? 35.0
      : HEIGHT_SPECS[heightU].outerHeightMm - 12.2;
  const sideWallH = Math.max(18, fullFaceH - 6.0);
  const floorT = 2.4;

  // Local Y of recessed 45° slide track matches housing track center minus drawerGroup.position.y (8.2 / 49.0 / 44.2 / 80.2)
  const grooveY = isTripleSlice
    ? 12.3 // drawer at 8.2/44.2/80.2 -> world 20.5/56.5/92.5!
    : isDoubleHalf
      ? 14.8 // lower at 8.2 -> 23.0; upper at 49.4 -> 64.2!
      : heightU === 1
        ? 14.8 // drawer at 8.2 -> 23.0!
        : 19.8; // drawer at 8.2 -> 28.0!
  const grooveFlatH = isTripleSlice ? 4.8 : 6.2;

  const parts: THREE.BufferGeometry[] = [];

  parts.push(box(trayOuterW, floorT, trayTotalD, 0, floorT / 2, trayCenterZ));

  parts.push(
    createVGrooveDrawerWall(
      -trayInnerW / 2,
      -1,
      floorT,
      floorT + sideWallH,
      grooveY,
      backZ,
      frontFaceZ - 1.6,
      sideWallThick,
      1.9,
      grooveFlatH,
    ),
  );
  parts.push(
    createVGrooveDrawerWall(
      trayInnerW / 2,
      1,
      floorT,
      floorT + sideWallH,
      grooveY,
      backZ,
      frontFaceZ - 1.6,
      sideWallThick,
      1.9,
      grooveFlatH,
    ),
  );

  parts.push(
    box(trayOuterW, sideWallH, backWallT, 0, floorT + sideWallH / 2, backZ + backWallT / 2),
  );
  parts.push(
    box(trayInnerW + 0.4, sideWallH, 1.6, 0, floorT + sideWallH / 2, partitionZ),
  );

  const gfParts = createGridfinityBaseplateParts(
    trayCols,
    fp.gridRows,
    floorT,
    3.8,
    2.2,
  );
  for (const g of gfParts) {
    g.translate(0, 0, binCenterZ);
    parts.push(g);
  }

  // Solid Left & Right front facade-mounting cheeks WITH VERTICAL DOVETAIL T-TONGUES (100% GLUE-FREE snap-slide mount!)
  // Facade drops onto the dovetail tongues and slides 6mm down; the center M3-locked knob prevents it from ever sliding back up!
  const centerClearHalfW = Math.min(19.0, trayInnerW * 0.34);
  const cheekW = Math.max(6.0, trayOuterW / 2 - centerClearHalfW);
  const frontWallT = 2.4;
  for (const sx of [-1, 1]) {
    const cheekCenterX = sx * (trayOuterW / 2 - cheekW / 2);
    // Solid front wall cheek joining side wall -> center bay
    parts.push(
      box(cheekW, sideWallH, frontWallT, cheekCenterX, floorT + sideWallH / 2, trayFrontEndZ - frontWallT / 2),
    );
    // Vertical T-dovetail tongue (neck 4.2mm x 0.6mm + flared head 5.6mm x 0.7mm -> prints straight UP with 0 supports!)
    const studX = sx * Math.max(centerClearHalfW + 3.5, trayOuterW / 2 - 11.0);
    const tongueH = Math.min(10.0, sideWallH - 7.0);
    const tongueY = floorT + sideWallH / 2;
    parts.push(box(4.2, tongueH, 0.7, studX, tongueY, trayFrontEndZ + 0.35));
    parts.push(box(5.6, tongueH, 0.7, studX, tongueY, trayFrontEndZ + 0.95));
  }
  // Solid bottom floor tie-bar across the front center bay for torsional rigidity
  parts.push(box(centerClearHalfW * 2, 2.0, frontWallT, 0, floorT + 1.0, trayFrontEndZ - frontWallT / 2));

  void DRAWER_WALL;
  return mergeParts(parts);
}

/**
 * 2B. SEPARATE SNAP-ON DRAWER FACADE (Zero-collision audited!)
 * Prints flat on its face in clean contrasting color (white/light gray) without AMS/MMU!
 *  - Rounded stadium front plate (z = D/2 - 4.4 .. D/2 - 1.2 -> 0.60mm clear of housing catch bridge!)
 *  - Recessed circular center socket for the integrated Turn-and-Pull Knob (no lower grab bar needed!)
 *  - Rear snap-on comb clips mating cleanly with the dark drawer tray's front wall!
 */
export function buildDrawerFacadeGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
  isDoubleHalf = false,
  isTripleSlice = false,
  splitSide?: 'left' | 'right',
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const outerWall = 3.8;

  let bayInnerW = W - outerWall * 2;
  if (splitSide) {
    const [leftCols, rightCols] = getSplitDrawerCols(footprintId);
    const totalSplitCols = leftCols + rightCols;
    const innerSpan = W - outerWall * 2;
    const dividerT = 5.6;
    const leftBayW = ((innerSpan - dividerT) * leftCols) / totalSplitCols;
    const rightBayW = innerSpan - dividerT - leftBayW;
    bayInnerW = splitSide === 'left' ? leftBayW : rightBayW;
  }

  const faceW = bayInnerW - 1.0;
  const fullFaceH = isTripleSlice
    ? 28.8
    : isDoubleHalf
      ? 35.0
      : HEIGHT_SPECS[heightU].outerHeightMm - 12.2;
  const faceBottomSkirt = 2.0;
  const totalFaceH = fullFaceH + faceBottomSkirt;
  const faceCenterY = (fullFaceH - faceBottomSkirt) / 2;
  const frontFaceZ = D / 2 - 2.1; // spans D/2 - 3.6 .. D/2 - 0.6 (exact 3.0mm thickness!)
  const lockY = isTripleSlice ? fullFaceH - 9.2 : fullFaceH - 11.0;
  const cornerR = Math.min(5.0, totalFaceH * 0.24);
  const recessR = isTripleSlice ? 7.6 : 9.8;

  const parts: THREE.BufferGeometry[] = [];

  // 1. Rear glue-free T-dovetail keyhole receiver layers (z = D/2 - 3.6 .. D/2 - 2.1 -> 100% DEAD-FLAT BACK FACE on PEI!)
  //    - Layer 1A (0.6mm on PEI bed): keyhole entry (6.2mm bottom drop-in + 4.6mm upper narrow lock neck!)
  //    - Layer 1B (0.9mm behind front face): full 6.2mm wide undercut channel -> 0° overhang when printed flat!
  const trayOuterWApprox = bayInnerW - 4.4;
  const studInsetX = Math.max(Math.min(19.0, (trayOuterWApprox - 8.0) * 0.34) + 3.5, trayOuterWApprox / 2 - 11.0);
  const hasDovetails = studInsetX + 4.2 < faceW / 2;
  const slotTotalH = Math.min(15.5, totalFaceH - 8.0);

  const backNeckShape = createRoundedRectShape(faceW, totalFaceH, cornerR);
  backNeckShape.holes.push(createCircleHole(0, lockY - faceCenterY, 4.2));
  if (hasDovetails) {
    for (const sx of [-1, 1]) {
      const cx = sx * studInsetX;
      // Keyhole path: lower 6.2mm wide entry opening transitioning into upper 4.6mm narrow dovetail lock neck!
      const p = new THREE.Path();
      const yBot = -slotTotalH / 2;
      const yMid = 0.0;
      const yTop = slotTotalH / 2;
      p.moveTo(cx - 3.1, yBot);
      p.lineTo(cx + 3.1, yBot);
      p.lineTo(cx + 3.1, yMid);
      p.lineTo(cx + 2.3, yMid + 0.8);
      p.lineTo(cx + 2.3, yTop);
      p.lineTo(cx - 2.3, yTop);
      p.lineTo(cx - 2.3, yMid + 0.8);
      p.lineTo(cx - 3.1, yMid);
      p.closePath();
      backNeckShape.holes.push(p);
    }
  }
  const backNeckGeom = new THREE.ExtrudeGeometry(backNeckShape, {
    depth: 0.65,
    bevelEnabled: false,
    curveSegments: 10,
  });
  backNeckGeom.translate(0, faceCenterY, frontFaceZ - 1.5);
  parts.push(backNeckGeom);

  const backPocketShape = createRoundedRectShape(faceW, totalFaceH, cornerR);
  backPocketShape.holes.push(createCircleHole(0, lockY - faceCenterY, 4.2));
  if (hasDovetails) {
    for (const sx of [-1, 1]) {
      backPocketShape.holes.push(createRoundedRectHole(6.2, slotTotalH, 0.8, sx * studInsetX, 0));
    }
  }
  const backPocketGeom = new THREE.ExtrudeGeometry(backPocketShape, {
    depth: 0.85,
    bevelEnabled: false,
    curveSegments: 10,
  });
  backPocketGeom.translate(0, faceCenterY, frontFaceZ - 0.85);
  parts.push(backPocketGeom);

  // 2. Front sculpted rounded facade plate (1.6mm thick: z = D/2 - 2.2 .. D/2 - 0.6)
  //    Inset by 0.3mm before 0.3mm bevel so outer perimeter is 100% flush with backGeom (0.0mm perimeter overhang!)
  const frontShape = createRoundedRectShape(faceW - 0.6, totalFaceH - 0.6, Math.max(2, cornerR - 0.3));
  frontShape.holes.push(createCircleHole(0, lockY - faceCenterY, recessR + 0.3));
  // Subtle lock/unlock indicator pips on the right of the center knob
  if (faceW > 95 && !isTripleSlice) {
    frontShape.holes.push(createCircleHole(recessR + 9.0, lockY - faceCenterY, 1.7));
    frontShape.holes.push(createCircleHole(recessR + 17.0, lockY - faceCenterY, 1.7));
  }
  const frontGeom = new THREE.ExtrudeGeometry(frontShape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.3,
    bevelSegments: 2,
    curveSegments: 10,
  });
  frontGeom.translate(0, faceCenterY, frontFaceZ + 0.2);
  parts.push(frontGeom);

  // 2B. Push-to-Turn anti-rotation safety dogs inside the pocket rim (top & bottom)!
  // Blocks knob from rotating until pressed 2.8mm inward!
  for (const sy of [-1, 1]) {
    parts.push(box(3.4, 2.2, 1.6, 0, lockY + sy * (recessR - 0.8), frontFaceZ + 0.5));
  }

  // 2C. UNIVERSAL TOP-LOAD NAMEPLATE U-SLISKE with TRUE 45° DOVETAIL RAILS (100% ZERO-SUPPORT even with OrcaSlicer Auto-Support ON!)
  // Closed Left, Right & Bottom + 45° inward-beveled retaining rails + twin 0.25mm snap bumps near top!
  const canSideSlot = faceW >= 120;
  const canBottomSlot = !canSideSlot && fullFaceH >= 48 && faceW >= 54;
  if (canSideSlot || canBottomSlot) {
    const innerW = 42.6; // holds 42.0mm universal nameplate (0.30mm clearance left & right!)
    const innerH = 12.4; // holds 12.0mm nameplate OR standard 12mm Dymo/Brother tape!
    const railT = 2.0;
    const slotDepth = 2.2;
    const slotX = canSideSlot ? -recessR - 6.0 - (innerW + railT * 2) / 2 : 0;
    const slotY = canSideSlot ? lockY : 20.0;
    const zBase = frontFaceZ + 1.5;

    // 45° stepped dovetail rails (0..1.2 @ 0mm, 1.2..1.7 @ +0.4mm, 1.7..2.2 @ +0.8mm -> max 45° overhang, 0 supports!)
    const botSteps: Array<{ z0: number; z1: number; lip: number }> = [
      { z0: 0.0, z1: 1.2, lip: 0.0 },
      { z0: 1.2, z1: 1.7, lip: 0.4 },
      { z0: 1.7, z1: slotDepth, lip: 0.8 },
    ];
    for (const st of botSteps) {
      const h = railT + st.lip;
      const d = st.z1 - st.z0;
      const cz = zBase + st.z0 + d / 2;
      // Bottom rail
      parts.push(
        box(innerW + railT * 2, h, d, slotX, slotY - innerH / 2 - railT + h / 2, cz),
      );
      // Left & Right vertical U-channel rails with matching 45° stepped dovetail lips!
      for (const sx of [-1, 1]) {
        parts.push(
          box(
            h,
            innerH + railT,
            d,
            slotX + sx * (innerW / 2 + railT - h / 2),
            slotY - railT / 2,
            cz,
          ),
        );
      }
    }
    // Subtle snap-detent bumps near top opening (grounded directly on zBase -> 0 overhang!)
    for (const sx of [-1, 1]) {
      parts.push(box(0.5, 1.4, 1.2, slotX + sx * (innerW / 2 - 0.12), slotY + innerH / 2 - 1.6, zBase + 0.6));
    }
  }

  return mergeParts(parts);
}

/**
 * 3. SUSTAINER BODY (Rugged open-top toolbox body with Gridfinity floor & stacking rim)
 */
export function buildSustainerBodyGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('sustainer', heightU);
  const floorTopY = 6.0;
  const cornerR = 6;

  const parts: THREE.BufferGeometry[] = [];
  parts.push(...createRecessedStackableBottom(W, D, cornerR, 3.8, 2.2));

  const wallShape = createRoundedRectShape(W, D, cornerR);
  const innerHole = createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5);
  wallShape.holes.push(innerHole);
  parts.push(extrudeVertical(wallShape, H - floorTopY, floorTopY));

  for (const offset of [-W * 0.28, W * 0.28]) {
    parts.push(box(5, H - 10, 2.5, offset, H / 2, D / 2 + 1.1));
    parts.push(box(5, H - 10, 2.5, offset, H / 2, -D / 2 - 1.1));
  }

  // 3-sided 45° top-load U-sliske for universal 42x12 mm nameplate (open at top -> 0 supports!)
  const labelY = H - 16;
  // Bottom retaining bar (45° chamfered underside -> 0 supports!)
  const botBar = new THREE.Shape();
  botBar.moveTo(0, labelY - 10.6);
  botBar.lineTo(2.4, labelY - 8.2);
  botBar.lineTo(2.4, labelY - 6.2);
  botBar.lineTo(0, labelY - 6.2);
  botBar.closePath();
  const botG = new THREE.ExtrudeGeometry(botBar, { depth: 47.2, bevelEnabled: false });
  botG.rotateY(-Math.PI / 2);
  botG.translate(23.6, 0, D / 2);
  parts.push(botG);
  // Left & right vertical guide rails + front stepped retaining lips holding the 42x12 mm plate
  for (const sx of [-1, 1]) {
    parts.push(box(2.2, 13.6, 2.4, sx * 22.5, labelY + 0.4, D / 2 + 1.2));
    parts.push(box(1.4, 12.6, 1.0, sx * 20.9, labelY + 0.2, D / 2 + 1.9));
  }
  // Bottom front retaining lip
  parts.push(box(44.0, 1.2, 1.0, 0, labelY - 5.6, D / 2 + 1.9));

  parts.push(
    ...createGridfinityBaseplateParts(fp.gridCols, fp.gridRows, floorTopY, 4.2, 2.6),
  );
  // Open-top box: flush flat perimeter top wall at y = H (ZERO floating mid-air cleats!)
  return mergeParts(parts);
}

/**
 * 4. OPEN TRAY (Low-profile open-top Gridfinity quick-access tray)
 */
export function buildOpenTrayGeometry(footprintId: FootprintId): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('open-tray', 1);
  const floorT = 5.8;
  const cornerR = 6;

  const parts: THREE.BufferGeometry[] = [];
  parts.push(...createRecessedStackableBottom(W, D, cornerR, 3.8, 2.0));

  const wallShape = createRoundedRectShape(W, D, cornerR);
  wallShape.holes.push(createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5));
  parts.push(extrudeVertical(wallShape, H - floorT, floorT));

  parts.push(
    ...createGridfinityBaseplateParts(fp.gridCols, fp.gridRows, floorT, 4.2, 2.6),
  );
  // Open-top tray: flush flat top rim at y = H (ZERO floating mid-air cleats!)
  return mergeParts(parts);
}

/**
 * 4B. ORGANIZER CASE (Spill-proof hinged organizer case with solid color-matched lid)
 * - Body height = modHeight - 5.0 mm; Clear Lid thickness = 5.0 mm -> exact flush modHeight!
 * - Front clasps latch onto recessed front catch ledges STRICTLY 0.6 mm BELOW modHeight (0 collision with roofs/boxes above!).
 * - All hinge ears have 45° underside chamfers -> 100% 0 supports!
 */
export function buildOrganizerCaseGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('organizer-case', heightU) - 5;
  const floorT = 5.8;
  const cornerR = 6;

  const parts: THREE.BufferGeometry[] = [];
  parts.push(...createRecessedStackableBottom(W, D, cornerR, 3.8, 2.0));

  const wallShape = createRoundedRectShape(W, D, cornerR);
  wallShape.holes.push(createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5));
  parts.push(extrudeVertical(wallShape, H - floorT, floorT));

  // Front twin hinge saddles (11.2mm clear gap for 10.6mm flip-clasp -> 0.30mm clearance/side)
  // + 45° underside support chamfers (0 supports!) + Rear hinge knuckles
  for (const sx of [-1, 1]) {
    const cx = sx * (W * 0.28);
    for (const ex of [-6.9, 6.9]) {
      const earShape = new THREE.Shape();
      // Built in YZ profile: x = z_protrusion (0..4.2), y = vertical (H-18.7..H-7.0)
      earShape.moveTo(0, H - 18.7);
      earShape.lineTo(4.2, H - 14.5);
      earShape.lineTo(4.2, H - 7.0);
      earShape.lineTo(0, H - 7.0);
      earShape.closePath();
      const earG = new THREE.ExtrudeGeometry(earShape, {
        depth: 2.6,
        bevelEnabled: false,
      });
      earG.rotateY(-Math.PI / 2);
      earG.translate(cx + ex + 1.3, 0, D / 2);
      parts.push(earG);
    }
    // Horizontal pivot axle between ears (y = H - 11.5, z = D/2 + 2.4)
    parts.push(box(11.6, 2.4, 2.4, cx, H - 11.5, D / 2 + 2.4));

    // Rear hinge knuckle with 45° underside chamfer & REAL Ø2.2 mm horizontal filament-pin bore!
    // Sits at y = H - 7.0 .. H, width 14.0 mm (between lid's twin outer hinge ears -> 0.30 mm clearance/side!)
    const rearShape = new THREE.Shape();
    rearShape.moveTo(0, H - 11.5);
    rearShape.lineTo(5.2, H - 6.3);
    rearShape.lineTo(5.2, H);
    rearShape.lineTo(0, H);
    rearShape.closePath();
    const pinHole = new THREE.Path();
    pinHole.absarc(2.6, H - 3.0, 1.1, 0, Math.PI * 2, true);
    rearShape.holes.push(pinHole);
    const rearG = new THREE.ExtrudeGeometry(rearShape, {
      depth: 14.0,
      bevelEnabled: false,
    });
    rearG.rotateY(Math.PI / 2);
    rearG.translate(cx - 7.0, 0, -D / 2);
    parts.push(rearG);
  }

  parts.push(
    ...createGridfinityBaseplateParts(fp.gridCols, fp.gridRows, floorT, 4.2, 2.6),
  );
  // Zero floating cleats on organizer body (cleats live solidly on top of the flush clear lid!)
  return mergeParts(parts);
}

export function buildOrganizerClearLidGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const cornerR = 6;
  const lidT = 5.0;
  const parts: THREE.BufferGeometry[] = [];

  // Full flush W x D lid (5.0 mm thick, y = 0..5.0 -> top is EXACT modHeight, zero step/gap!)
  // Bottom 2.6 mm solid plate + top 2.4 mm plate with 45° recessed front catch slots for stacking above!
  parts.push(extrudeVertical(createRoundedRectShape(W, D, cornerR), 2.6, 0, 0));

  const topLayerShape = createRoundedRectShape(W, D, cornerR);
  const layout = getSlideCleatLayout(W, D);
  for (const zx of layout.zoneCentersX) {
    topLayerShape.holes.push(createTeardropSlotHole(zx, layout.catchLugZ, 14.8, 4.6));
  }
  parts.push(extrudeVertical(topLayerShape, lidT - 2.6, 2.6, 0));

  // Front recessed catch ledges for the flip-over clasps: grounded at y = 0..2.2 mm (0 supports!)
  // Leaving y = 2.2..5.0 mm open above the ledge so the orange clasp hook terminates at y = 4.4 mm
  // (0.60 mm STRICTLY BELOW modHeight -> ZERO collision with ANY roof or upper box!)
  for (const sx of [-1, 1]) {
    parts.push(box(10.2, 2.2, 1.6, sx * (W * 0.28), 1.1, D / 2 + 0.8));
  }

  // Rear hinge strap ears straddling the case's 14.0 mm rear knuckle on the EXACT same horizontal pin axis!
  // Pin center = y = -3.0 (world H - 3.0), z = -D/2 - 2.6; 0.30 mm sideways clearance per ear!
  for (const sx of [-1, 1]) {
    const cx = sx * (W * 0.28);
    for (const ex of [-9.6, 9.6]) {
      const strapShape = new THREE.Shape();
      strapShape.moveTo(0, -6.0);
      strapShape.lineTo(5.2, -6.0);
      strapShape.lineTo(5.2, lidT);
      strapShape.lineTo(0, lidT);
      strapShape.closePath();
      const bore = new THREE.Path();
      bore.absarc(2.6, -3.0, 1.1, 0, Math.PI * 2, true);
      strapShape.holes.push(bore);
      const strapG = new THREE.ExtrudeGeometry(strapShape, {
        depth: 4.6,
        bevelEnabled: false,
      });
      strapG.rotateY(Math.PI / 2);
      strapG.translate(cx + ex - 2.3, 0, -D / 2);
      parts.push(strapG);
    }
  }

  // Solidly grounded top 45° dovetail cleats on top of the flush clear lid (y = 5.0..8.2)
  parts.push(...createStackingRimParts(W, D, lidT, true));
  return mergeParts(parts);
}

/**
 * 4B-CLASP. ORGANIZER CLEAR-LID FLIP CLASP (Recessed snap-over clasp hooking strictly BELOW modHeight!)
 * Local origin (0, 0, 0) = center of hinge pivot axle on housing front wall (y = modHeight - 16.5, z = D/2 + 2.4).
 * - Fits cleanly between the 11.2 mm housing hinge ears (10.6 mm wide -> 0.30 mm clearance/side).
 * - Upper hook lip sits at local y = +14.1..+15.9 -> world y = modHeight - 2.4 .. modHeight - 0.6 mm
 *   (STRICTLY 0.60 mm BELOW ANY roof or box stacked on top -> ZERO collision!).
 * - Prints flat on its side (0 supports, maximum layer strength!).
 */
export function buildOrganizerClaspGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Lower hinge knuckle wrapping front of pivot axle (axle spans y=-1.2..1.2, z=-1.2..1.2)
  parts.push(box(10.6, 3.6, 2.2, 0, 0, 1.4));
  // Main vertical clasp arm rising cleanly in front of housing wall & clear lid (y = -2.4..+15.9, z = +1.3..+3.3)
  parts.push(box(10.6, 18.3, 2.0, 0, 6.75, 2.3));
  // Upper hook lip gripping over clear lid catch ledge (local y = +14.1..+15.9 -> 0.60 mm BELOW modHeight!)
  // Reaches z = -2.1..+3.3 (0.30 mm clear of lid front wall at -2.4, 1.3 mm solid hook bite over -2.4..-0.8 ledge!)
  parts.push(box(10.6, 1.8, 5.4, 0, 15.0, 0.6));
  // Bottom thumb-lift tab angled outward (+Z) for easy opening
  parts.push(box(10.6, 2.4, 2.6, 0, -2.6, 3.4));
  // Tactile horizontal grip ribs on front face
  for (const gy of [3.8, 6.8, 9.8]) {
    parts.push(box(7.8, 1.1, 0.7, 0, gy, 3.65));
  }
  return mergeParts(parts);
}

/**
 * 4C. TILT-BIN HOUSING + PIVOTING HOPPER (42° tilt-out front bin on bottom hinges)
 */
export function buildTiltBinHousingGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('tilt-bin', 2);
  const wall = 5.5;
  const floorT = 5.8;
  const roofT = 4.0;
  const midH = H - floorT - roofT;

  const parts: THREE.BufferGeometry[] = [];
  parts.push(...createRecessedStackableBottom(W, D, 6, 3.8, 2.0));
  parts.push(extrudeVertical(createRoundedRectShape(W, D, 6), roofT, H - roofT, 0));
  parts.push(box(wall, midH, D - 2, -W / 2 + wall / 2, floorT + midH / 2, 0));
  parts.push(box(wall, midH, D - 2, W / 2 - wall / 2, floorT + midH / 2, 0));
  parts.push(box(W - 4, midH, 5.0, 0, floorT + midH / 2, -D / 2 + 2.5));

  for (const sx of [-1, 1]) {
    parts.push(box(6, 12, 12, sx * (W / 2 - wall - 3), floorT + 6, D / 2 - 14));
  }
  parts.push(box(W - wall * 2, 5, 5, 0, H - roofT - 2.5, D / 2 - 5));

  parts.push(...createStackingRimParts(W, D, H, true));
  return mergeParts(parts);
}

export function buildTiltBinHopperGeometry(
  footprintId: FootprintId,
  compartments: number,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const hopW = fp.outerWidthMm - 15;
  // Audited collision-free tilt geometry: max rear top corner during 27.5° tilt = 67mm < 75mm ceiling!
  const hopD = Math.min(82, fp.outerDepthMm - 32);
  const hopH = 66;
  const wallT = 2.6;
  const parts: THREE.BufferGeometry[] = [];

  parts.push(box(hopW, 3.0, hopD, 0, 1.5, -hopD / 2));
  parts.push(box(hopW + 2, hopH, 4.2, 0, hopH / 2, 2.1));
  const rearH = 26;
  parts.push(box(hopW, rearH, wallT, 0, rearH / 2, -hopD + wallT / 2));

  const sideShape = new THREE.Shape();
  sideShape.moveTo(0, 0);
  sideShape.lineTo(hopD, 0);
  sideShape.lineTo(hopD, rearH);
  sideShape.lineTo(hopD * 0.25, hopH);
  sideShape.lineTo(0, hopH);
  sideShape.closePath();

  for (const sx of [-1, 1]) {
    const sg = new THREE.ExtrudeGeometry(sideShape, {
      depth: wallT,
      bevelEnabled: false,
    });
    sg.rotateY(Math.PI / 2);
    sg.translate(sx === -1 ? -hopW / 2 : hopW / 2 - wallT, 0, 0);
    parts.push(sg);

    const pin = new THREE.CylinderGeometry(3.2, 3.2, 5.5, 16);
    pin.rotateZ(Math.PI / 2);
    pin.translate(sx * (hopW / 2 + 2.5), 6, -4);
    parts.push(pin);
  }

  const count = Math.max(1, Math.min(4, compartments));
  for (let i = 1; i < count; i++) {
    const xPos = -hopW / 2 + (hopW / count) * i;
    parts.push(box(2.0, rearH + 8, hopD - 4, xPos, (rearH + 8) / 2, -hopD / 2));
  }

  const pullW = Math.min(84, hopW * 0.55);
  parts.push(box(pullW, 6.5, 9.0, 0, hopH - 10, 7.5));

  return mergeParts(parts);
}

/**
 * 4D. TOOL CADDY (Portable open-top Gridfinity caddy with center carry bridge & perimeter tool slots)
 */
export function buildToolCaddyGeometry(
  footprintId: FootprintId,
  heightU: BodyHeightU,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('tool-caddy', heightU);
  const floorT = 5.8;
  const parts: THREE.BufferGeometry[] = [];

  parts.push(...createRecessedStackableBottom(W, D, 6, 3.8, 2.0));
  const wallShape = createRoundedRectShape(W, D, 6);
  wallShape.holes.push(createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5));
  parts.push(extrudeVertical(wallShape, H - floorT, floorT));

  const slots = Math.max(4, fp.gridRows + 1);
  for (const sx of [-1, 1]) {
    // 45° underside support gusset beneath side tool racks -> 0 supports!
    const rackProfile = new THREE.Shape();
    rackProfile.moveTo(0, H - 29);
    rackProfile.lineTo(11, H - 18);
    rackProfile.lineTo(11, H - 10);
    rackProfile.lineTo(0, H - 10);
    rackProfile.closePath();
    const rackG = new THREE.ExtrudeGeometry(rackProfile, {
      depth: D - 24,
      bevelEnabled: false,
    });
    if (sx < 0) rackG.scale(-1, 1, 1);
    rackG.translate(sx * (W / 2), 0, -(D - 24) / 2);
    parts.push(rackG);

    const rackX = sx * (W / 2 + 5.5);
    for (let i = 0; i < slots; i++) {
      const zPos = -(D - 44) / 2 + ((D - 44) / Math.max(1, slots - 1)) * i;
      parts.push(box(11, 2.4, 3.0, rackX, H - 9, zPos));
    }
  }

  const archSpan = fp.innerWidthMm;
  parts.push(box(10, H - floorT, 18, -archSpan / 2 + 5, floorT + (H - floorT) / 2, 0));
  parts.push(box(10, H - floorT, 18, archSpan / 2 - 5, floorT + (H - floorT) / 2, 0));
  parts.push(box(archSpan, 10, 18, 0, H - 5, 0));

  parts.push(
    ...createGridfinityBaseplateParts(fp.gridCols, fp.gridRows, floorT, 4.2, 2.6),
  );
  // Open-top caddy: flush flat rim at y = H (ZERO floating mid-air cleats!)
  return mergeParts(parts);
}

/**
 * 4E. CABLE & SPOOL DISPENSER BODY + REMOVABLE SPINDLE AXLE
 */
export function buildCableSpoolBodyGeometry(
  footprintId: FootprintId,
  spools: number,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = getModuleOuterHeightMm('cable-spool', 2);
  const floorT = 5.8;
  const count = Math.max(2, Math.min(4, spools));
  const parts: THREE.BufferGeometry[] = [];

  parts.push(...createRecessedStackableBottom(W, D, 6, 3.8, 2.0));
  const wallShape = createRoundedRectShape(W, D, 6);
  wallShape.holes.push(createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5));
  parts.push(extrudeVertical(wallShape, H - floorT, floorT));

  for (const sx of [-1, 1]) {
    parts.push(box(6, 26, 26, sx * (fp.innerWidthMm / 2 - 3), H * 0.45, -4));
  }

  const bayW = fp.innerWidthMm / count;
  for (let i = 1; i < count; i++) {
    const xPos = -fp.innerWidthMm / 2 + bayW * i;
    parts.push(box(2.4, H - 14, fp.innerDepthMm - 6, xPos, floorT + (H - 14) / 2, 0));
  }
  for (let i = 0; i < count; i++) {
    const xPos = -fp.innerWidthMm / 2 + bayW * (i + 0.5);
    const nozzle = new THREE.CylinderGeometry(6.5, 8.0, 5.5, 18);
    nozzle.rotateX(Math.PI / 2);
    nozzle.translate(xPos, H * 0.52, D / 2 + 2.2);
    parts.push(nozzle);
    parts.push(box(14, 4, 4, xPos, H * 0.30, D / 2 + 1.8));
  }

  // Open-top cable spool dispenser: flush flat rim at y = H (ZERO floating mid-air cleats!)
  return mergeParts(parts);
}

export function buildCableSpoolAxleGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const axleLen = fp.innerWidthMm - 6;
  const parts: THREE.BufferGeometry[] = [];

  const rod = new THREE.CylinderGeometry(8.5, 8.5, axleLen, 24);
  rod.rotateZ(Math.PI / 2);
  rod.translate(0, 8.5, 0);
  parts.push(rod);

  // Left base flange (sits flat on PEI bed when printed upright!)
  const leftFlange = new THREE.CylinderGeometry(13, 13, 4.0, 24);
  leftFlange.rotateZ(Math.PI / 2);
  leftFlange.translate(-axleLen / 2 + 2.0, 8.5, 0);
  parts.push(leftFlange);

  // Right flange with 45° conical self-supporting flare -> prints vertically with ZERO supports!
  const rightCone = new THREE.CylinderGeometry(13, 8.5, 4.5, 24);
  rightCone.rotateZ(-Math.PI / 2);
  rightCone.translate(axleLen / 2 - 6.25, 8.5, 0);
  parts.push(rightCone);
  const rightRim = new THREE.CylinderGeometry(13, 13, 4.0, 24);
  rightRim.rotateZ(Math.PI / 2);
  rightRim.translate(axleLen / 2 - 2.0, 8.5, 0);
  parts.push(rightRim);

  return mergeParts(parts);
}

/**
 * 4F. AIRTIGHT STANDING 3-SPOOL 3D-PRINT FILAMENT DRYBOX (XL = 231x232x214mm body + 8mm compression lid = 222mm!)
 * - Fits 3x full 1 kg Ø200 x 67 mm filament spools standing upright on a removable Ø28 mm axle (fits Bambu Lab P2S 256mm Z!)
 * - Continuous 3.6 x 2.0 mm perimeter gasket channel at top rim (accepts printable TPU 95A seal OR Ø3 mm silicone O-ring cord!)
 * - 3x front PC4-M10 pneumatic coupler bosses (Ø9.3 mm M10 self-tapping bore for Amazon B0CZLH5QZB) OR direct Ø4.2 mm PTFE ports
 * - Optional front Ø41.5 mm round mini-hygrometer seat + bottom silica-gel desiccant trough + 4x 45°-chamfered clamp saddles (0 supports!)
 */
export function buildFilamentDryboxBodyGeometry(
  footprintId: FootprintId,
  spools = 3,
  fitting: 'pc4-m10' | 'ptfe-direct' = 'pc4-m10',
  hygrometer = true,
  roller: FilamentRollerType = '608zz-rollers',
): THREE.BufferGeometry {
  const effectiveFp: FootprintId = footprintId === 'L' ? 'L' : 'XL';
  const fp = FOOTPRINTS[effectiveFp];
  const spec = getFilamentDryboxSpec(effectiveFp);
  const isSideways = spec.isSideways; // L (231x190): 2x 1kg spools turned 90° sideways (diameter along X, bays along Z!)
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const bodyH = spec.bodyH;
  const innerW = spec.innerW;
  const innerD = spec.innerD;
  const floorT = 5.8;
  const cornerR = 6;
  const maxSpools = spec.maxSpools || 3;
  const count = Math.max(1, Math.min(maxSpools, spools));
  const bayPitch = spec.bayPitchMm;
  const silicaY = floorT + spec.silicaBedH; // 17.8 mm
  const axleY = spec.axleY;
  const parts: THREE.BufferGeometry[] = [];

  // 1. Standard 45° stackable bottom (clicks onto any ModuBox base or module below!)
  parts.push(...createRecessedStackableBottom(W, D, cornerR, 3.8, 2.0));

  // 2. Airtight 3.6 mm lower perimeter walls (y = floorT .. bodyH - 8.0) -> maximizes interior for Ø200 mm 1 kg spools!
  const lowerWallTop = bodyH - 8.0;
  const wallShape = createRoundedRectShape(W, D, cornerR);
  wallShape.holes.push(createRoundedRectHole(innerW, innerD, 2.5));
  parts.push(extrudeVertical(wallShape, lowerWallTop - floorT, floorT));

  // 2b. 45° stepped upper rim widening smoothly from 3.6 mm to 6.6 mm (y = bodyH - 8.0 .. bodyH - 2.0 -> 0 supports!)
  for (let k = 0; k < 3; k++) {
    const stepT = spec.wallT + (6.6 - spec.wallT) * ((k + 1) / 3);
    const sh = createRoundedRectShape(W, D, cornerR);
    sh.holes.push(createRoundedRectHole(W - stepT * 2, D - stepT * 2, 2.5));
    parts.push(extrudeVertical(sh, 1.0, lowerWallTop + k * 1.0));
  }
  const upperRimShape = createRoundedRectShape(W, D, cornerR);
  upperRimShape.holes.push(createRoundedRectHole(W - 13.2, D - 13.2, 2.5));
  parts.push(extrudeVertical(upperRimShape, 3.0, bodyH - 5.0));

  // 3. Top 2.0 mm Perimeter Gasket Groove (y = bodyH - 2.0 .. bodyH):
  //    1.5 mm outer lip + 3.6 mm TPU gasket groove + 1.5 mm inner lip = exact 6.6 mm top rim!
  const outerRing = createRoundedRectShape(W, D, cornerR);
  outerRing.holes.push(createRoundedRectHole(W - 3.0, D - 3.0, Math.max(2.0, cornerR - 1.5)));
  parts.push(extrudeVertical(outerRing, 2.0, bodyH - 2.0));

  const innerRing = createRoundedRectShape(W - 10.2, D - 10.2, Math.max(2.0, cornerR - 4.2));
  innerRing.holes.push(createRoundedRectHole(W - 13.2, D - 13.2, 2.5));
  parts.push(extrudeVertical(innerRing, 2.0, bodyH - 2.0));

  if (isSideways) {
    // =========================================================================
    // L (231 x 190 mm): 2x STANDARD 1 KG SPOOLS (Ø200 x 67 mm) TURNED 90°!
    // Spool Ø200 spans X (inside 223.8 mm), 2 bays sit along Z!
    // =========================================================================
    const pitchL = roller === '608zz-rollers' ? 73.2 : bayPitch;
    const spoolCentersZ =
      roller === 'alu-16mm'
        ? count === 1
          ? [-bayPitch / 2]
          : [-bayPitch / 2, bayPitch / 2]
        : count === 1
          ? [0]
          : [-pitchL / 2, pitchL / 2];

    // 4L. 12 mm Silica-Gel Desiccant Chamber (oriented along Z, between X walls or between 608ZZ rollers!)
    const chamberHalfX = roller === '608zz-rollers' ? 34.0 : 66.0;
    const chamberSpanZ = roller === 'alu-16mm' ? bayPitch * 2 + 5.6 : innerD - 6.0;
    for (const sx of [-1, 1]) {
      parts.push(box(2.0, spec.silicaBedH, chamberSpanZ, sx * (chamberHalfX + 1.0), floorT + spec.silicaBedH / 2, 0));
      parts.push(box(1.8, spec.silicaBedH - 2.0, chamberSpanZ - 2.0, sx * (chamberHalfX - 0.9), floorT + (spec.silicaBedH - 2.0) / 2, 0));
      const nubZs = roller === 'alu-16mm' ? [-bayPitch / 2, bayPitch / 2] : [-chamberSpanZ * 0.28, chamberSpanZ * 0.28];
      for (const nz of nubZs) {
        parts.push(box(0.6, 1.0, 12.0, sx * (chamberHalfX - 0.2), silicaY - 0.6, nz));
      }
    }
    if (roller === 'alu-16mm') {
      // Divider walls at z = -75.14, 0, +75.14 enclosing the 2 per-bay silica compartments
      for (const zDiv of [-bayPitch, 0, bayPitch]) {
        parts.push(box(chamberHalfX * 2 + 2.0, spec.silicaBedH, 5.6, 0, floorT + spec.silicaBedH / 2, zDiv));
      }
    } else if (count === 2) {
      parts.push(box(chamberHalfX * 2 - 2.0, spec.silicaBedH - 2.2, 1.8, 0, floorT + (spec.silicaBedH - 2.2) / 2, 0));
    }

    // 5L. Roller / Axle Support System (rotated 90° for sideways L spools!)
    if (roller === '608zz-rollers') {
      // Bearings dead-center under 67 mm 1 kg spool flanges (sz ± 31.5 mm -> covers ±28.0..±35.0 mm!)
      // AMS-style tall outer spool-retention guide walls (y = 5.8 .. 48.0 mm) prevent spools from EVER walking off the bearings!
      const bY = spec.bearingY;
      const bX = spec.bearingZ; // ±52.0 mm along X
      const lowerH = bY - 4.1 - floorT;
      const innerJawH = 16.6; // y = 17.9 .. 34.5 mm (catches inner rim without touching Ø190 mm filament winding at y=37.4!)
      const outerGuideH = 48.0 - (bY - 4.1); // y = 17.9 .. 48.0 mm (16.3 mm above contact point -> locks spool on bearings!)
      const addBearingCheekZ = (bx: number, cz: number, thicknessZ: number, isOuterGuide: boolean) => {
        // Base under pin (y = floorT .. 17.9)
        parts.push(box(20.0, lowerH, thicknessZ, bx, floorT + lowerH / 2, cz));
        // Front & back U-slot jaws framing the Ø8.2 mm snap-in pin seat
        const jawH = isOuterGuide ? outerGuideH : innerJawH;
        for (const jx of [-7.05, 7.05]) {
          parts.push(box(5.9, jawH, thicknessZ, bx + jx, bY - 4.1 + jawH / 2, cz));
        }
        // Captive pin roof + continuous AMS flange guide rail (y = 26.1 .. 48.0 mm -> 8.2 mm bridge = 0 supports, locks pin vertically!)
        if (isOuterGuide) {
          parts.push(box(20.0, 21.9, thicknessZ, bx, 26.1 + 10.95, cz));
        }
      };
      for (const bx of [-bX, bX]) {
        // Shared tall AMS guide wall at z = 0 if 2 spools
        if (count === 2) addBearingCheekZ(bx, 0, 2.2, true);
        for (const sz of spoolCentersZ) {
          // Inner cheeks inside spool bay (sz ± 26.2 mm, y up to 34.5 mm -> prevents inward derailment!)
          addBearingCheekZ(bx, sz - 26.2, 2.4, false);
          addBearingCheekZ(bx, sz + 26.2, 2.4, false);
          // Tall outer AMS guide walls outside each bearing (y up to 48.0 mm -> locks spool squarely onto bearing!)
          if (Math.abs(sz - 36.6) > 1.0) addBearingCheekZ(bx, sz - 36.6, 2.2, true);
          if (Math.abs(sz + 36.6) > 1.0) addBearingCheekZ(bx, sz + 36.6, 2.2, true);
        }
      }
    } else if (roller === 'alu-16mm') {
      // 3 rigid 5.6 mm U-cradle towers at z = -75.14, 0, +75.14 -> 2 independent 69.5 mm bays, each with its OWN 72 mm alu tube!
      const cradleBottomY = axleY - 8.2;
      const cradleTopY = axleY + 8.0;
      const jawHalfX = 8.2 + 2.6;
      const pillarH = cradleBottomY - silicaY;
      const jawH = cradleTopY - cradleBottomY;
      for (const zTower of [-bayPitch, 0, bayPitch]) {
        parts.push(box(26.8, pillarH, 5.6, 0, silicaY + pillarH / 2, zTower));
        for (const jx of [-jawHalfX, jawHalfX]) {
          parts.push(box(5.2, jawH, 5.6, jx, cradleBottomY + jawH / 2, zTower));
        }
        // Center stop web separating the 2 short alu tubes (and outer stop on outer towers!)
        parts.push(box(16.4, jawH, 0.8, 0, cradleBottomY + jawH / 2, zTower));
      }
    } else {
      // Single 3D-printed Ø28 mm axle along Z supported on front & back inner walls
      const cradleR = 14.0;
      const cradleDepth = 36.0;
      const jawOffsetX = 16.5;
      const jawHeight = 22.0;
      for (const sz of [-1, 1]) {
        const cradleProfile = new THREE.Shape();
        cradleProfile.moveTo(0, axleY - cradleR - 14);
        cradleProfile.lineTo(9, axleY - cradleR - 5);
        cradleProfile.lineTo(9, axleY - cradleR);
        cradleProfile.lineTo(0, axleY - cradleR);
        cradleProfile.closePath();
        const cG = new THREE.ExtrudeGeometry(cradleProfile, { depth: cradleDepth, bevelEnabled: false });
        cG.rotateY(sz > 0 ? Math.PI / 2 : -Math.PI / 2);
        cG.translate(sz > 0 ? -cradleDepth / 2 : cradleDepth / 2, 0, sz * (innerD / 2));
        parts.push(cG);
        for (const cx of [-jawOffsetX, jawOffsetX]) {
          parts.push(
            box(4.5, jawHeight, 9, cx, axleY - cradleR + jawHeight / 2, sz * (innerD / 2 - 4.5)),
          );
        }
      }
    }

    // 6L. Side PC4-M10 / PTFE Ports on RIGHT wall (+X) tangent straight off each sideways spool!
    for (const pz of spoolCentersZ) {
      const bossR = fitting === 'pc4-m10' ? 9.0 : 5.5;
      const boreR = fitting === 'pc4-m10' ? 4.65 : 2.1;
      const bossShape = new THREE.Shape();
      bossShape.absarc(0, 0, bossR, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
      bossShape.holes.push(hole);
      const bossG = new THREE.ExtrudeGeometry(bossShape, {
        depth: 6.5,
        bevelEnabled: false,
        curveSegments: 24,
      });
      bossG.rotateY(Math.PI / 2);
      bossG.translate(W / 2 - 0.5, axleY, pz);
      parts.push(bossG);
    }
  } else {
    // =========================================================================
    // XL (231 x 232 mm): 3x STANDARD 1 KG SPOOLS (Ø200 x 67 mm)
    // =========================================================================
    const pitchXL = roller === '608zz-rollers' ? 73.2 : bayPitch;
    const spoolCentersX =
      roller === 'alu-16mm'
        ? count === 1
          ? [0]
          : count === 2
            ? [-bayPitch, bayPitch]
            : [-bayPitch, 0, bayPitch]
        : Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * pitchXL);

    // 4XL. Compact 12 mm Bottom Silica-Gel Desiccant Chamber (y = floorT .. floorT + 12) with 2.0 mm Recessed Ledge for Snap-In Perforated Lid!
    const chamberHalfZ = roller === '608zz-rollers' ? 34.0 : 66.0;
    for (const sz of [-1, 1]) {
      parts.push(box(innerW - 1.0, spec.silicaBedH, 2.0, 0, floorT + spec.silicaBedH / 2, sz * (chamberHalfZ + 1.0)));
      parts.push(box(innerW - 2.0, spec.silicaBedH - 2.0, 1.8, 0, floorT + (spec.silicaBedH - 2.0) / 2, sz * (chamberHalfZ - 0.9)));
      const nubXs = roller === 'alu-16mm' ? [-bayPitch, 0, bayPitch] : [-innerW * 0.28, innerW * 0.28];
      for (const nx of nubXs) {
        parts.push(box(12.0, 1.0, 0.6, nx, silicaY - 0.6, sz * (chamberHalfZ - 0.2)));
      }
    }
    const dividerXs = roller === 'alu-16mm' ? [-bayPitch / 2, bayPitch / 2] : spoolCentersX.slice(1).map((x, i) => (spoolCentersX[i] + x) / 2);
    for (const xDiv of dividerXs) {
      if (roller === 'alu-16mm') {
        parts.push(box(5.6, spec.silicaBedH, chamberHalfZ * 2 + 2.0, xDiv, floorT + spec.silicaBedH / 2, 0));
      } else {
        parts.push(box(1.8, spec.silicaBedH - 2.2, chamberHalfZ * 2 - 2.0, xDiv, floorT + (spec.silicaBedH - 2.2) / 2, 0));
      }
      // For 608zz-rollers, the shared bearing cradle walls at ±36.6 mm cleanly separate spools — no colliding outer divider blades!
      if (roller !== '608zz-rollers') {
        const outerStartZ = chamberHalfZ + 3.5;
        const outerEndZ = innerD / 2 - 4.0;
        const outerSpanZ = outerEndZ - outerStartZ;
        if (outerSpanZ > 6) {
          for (const sz of [-1, 1]) {
            parts.push(
              box(2.0, spec.silicaBedH + 8.0, outerSpanZ, xDiv, floorT + (spec.silicaBedH + 8.0) / 2, sz * (outerStartZ + outerSpanZ / 2)),
            );
          }
        }
      }
    }

    // 5XL. Roller / Axle Support System (100% 0 supports!)
    if (roller === '608zz-rollers') {
      // Bearings DEAD-CENTER under 67 mm 1 kg spool flanges (sx ± 31.5 mm -> 7 mm bearing covers ±28.0..±35.0 mm!)
      // AMS-style tall outer spool-retention guide walls (y = 5.8 .. 48.0 mm) + inner flange stops (y = 34.5 mm)
      // ensure spools can NEVER walk sideways off the 608ZZ bearings!
      const bY = spec.bearingY;
      const bZ = spec.bearingZ;
      const lowerH = bY - 4.1 - floorT;
      const innerJawH = 16.6; // y = 17.9 .. 34.5 mm (keeps inner rim centered, strictly below Ø190 mm winding at y=37.4!)
      const outerGuideH = 48.0 - (bY - 4.1); // y = 17.9 .. 48.0 mm (16.3 mm above contact point -> locks spool on bearings!)
      const addBearingCheekX = (cx: number, bz: number, thicknessX: number, isOuterGuide: boolean) => {
        parts.push(box(thicknessX, lowerH, 20.0, cx, floorT + lowerH / 2, bz));
        const jawH = isOuterGuide ? outerGuideH : innerJawH;
        for (const jz of [-7.05, 7.05]) {
          parts.push(box(thicknessX, jawH, 5.9, cx, bY - 4.1 + jawH / 2, bz + jz));
        }
        // Captive pin roof + continuous AMS flange guide rail (y = 26.1 .. 48.0 mm -> 8.2 mm bridge = 0 supports, locks pin vertically!)
        if (isOuterGuide) {
          parts.push(box(thicknessX, 21.9, 20.0, cx, 26.1 + 10.95, bz));
        }
      };
      // Collect deduplicated cheek positions so adjacent bays share ONE clean 2.2 mm AMS guide wall!
      const sharedDividerXs = spoolCentersX.slice(1).map((x, i) => (spoolCentersX[i] + x) / 2);
      for (const bz of [-bZ, bZ]) {
        for (const xDiv of sharedDividerXs) {
          addBearingCheekX(xDiv, bz, 2.2, true);
        }
        for (const sx of spoolCentersX) {
          // Inner cheeks inside each bay (sx ± 26.2 mm, y up to 34.5 mm -> prevents inward derailment!)
          addBearingCheekX(sx - 26.2, bz, 2.4, false);
          addBearingCheekX(sx + 26.2, bz, 2.4, false);
          // Tall outer AMS guide walls (y up to 48.0 mm -> merges solidly to outer wall if at box edge!)
          for (const side of [-1, 1]) {
            const outerCheekX = sx + side * 36.6;
            const isShared = sharedDividerXs.some((dx) => Math.abs(dx - outerCheekX) < 1.5);
            if (!isShared) {
              if (Math.abs(outerCheekX) > innerW / 2 - 4.0) {
                const wallEdge = side * (innerW / 2);
                const innerFace = sx + side * 35.6;
                const wThick = Math.abs(wallEdge - innerFace);
                addBearingCheekX((wallEdge + innerFace) / 2, bz, wThick, true);
              } else {
                addBearingCheekX(outerCheekX, bz, 2.2, true);
              }
            }
          }
        }
      }
    } else if (roller === 'alu-16mm') {
      const cradleBottomY = axleY - 8.2;
      const cradleTopY = axleY + 8.0;
      const jawHalfZ = 8.2 + 2.6;
      for (const xTower of [-bayPitch / 2, bayPitch / 2]) {
        const pillarH = cradleBottomY - silicaY;
        parts.push(box(5.6, pillarH, 26.8, xTower, silicaY + pillarH / 2, 0));
        const jawH = cradleTopY - cradleBottomY;
        for (const jz of [-jawHalfZ, jawHalfZ]) {
          parts.push(box(5.6, jawH, 5.2, xTower, cradleBottomY + jawH / 2, jz));
        }
        parts.push(box(0.8, jawH, 16.4, xTower, cradleBottomY + jawH / 2, 0));
      }
      for (const sx of [-1, 1]) {
        const cradleProfile = new THREE.Shape();
        cradleProfile.moveTo(0, cradleBottomY - 6.0);
        cradleProfile.lineTo(2.4, cradleBottomY - 3.6);
        cradleProfile.lineTo(2.4, cradleBottomY);
        cradleProfile.lineTo(0, cradleBottomY);
        cradleProfile.closePath();
        const cG = new THREE.ExtrudeGeometry(cradleProfile, { depth: 26.8, bevelEnabled: false });
        if (sx < 0) cG.scale(-1, 1, 1);
        cG.translate(sx * (innerW / 2), 0, -13.4);
        parts.push(cG);
        const jawH = cradleTopY - cradleBottomY;
        for (const jz of [-jawHalfZ, jawHalfZ]) {
          parts.push(box(2.4, jawH, 5.2, sx * (innerW / 2 - 1.2), cradleBottomY + jawH / 2, jz));
        }
      }
    } else {
      const cradleR = 14.0;
      const cradleDepth = 36.0;
      const jawOffsetZ = 16.5;
      const jawHeight = 22.0;
      for (const sx of [-1, 1]) {
        const cradleProfile = new THREE.Shape();
        cradleProfile.moveTo(0, axleY - cradleR - 14);
        cradleProfile.lineTo(9, axleY - cradleR - 5);
        cradleProfile.lineTo(9, axleY - cradleR);
        cradleProfile.lineTo(0, axleY - cradleR);
        cradleProfile.closePath();
        const cG = new THREE.ExtrudeGeometry(cradleProfile, { depth: cradleDepth, bevelEnabled: false });
        if (sx < 0) cG.scale(-1, 1, 1);
        cG.translate(sx * (innerW / 2), 0, -cradleDepth / 2);
        parts.push(cG);
        for (const cz of [-jawOffsetZ, jawOffsetZ]) {
          parts.push(
            box(9, jawHeight, 4.5, sx * (innerW / 2 - 4.5), axleY - cradleR + jawHeight / 2, cz),
          );
        }
      }
    }

    // 6XL. Front PC4-M10 Pneumatic Coupler Bosses (Amazon B0CZLH5QZB: Ø9.3 mm M10 bore) OR Direct Ø4.2 mm PTFE Ports!
    for (const px of spoolCentersX) {
      const bossR = fitting === 'pc4-m10' ? 9.0 : 5.5;
      const boreR = fitting === 'pc4-m10' ? 4.65 : 2.1;
      const bossShape = new THREE.Shape();
      bossShape.absarc(0, 0, bossR, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
      bossShape.holes.push(hole);
      const bossG = new THREE.ExtrudeGeometry(bossShape, {
        depth: 6.5,
        bevelEnabled: false,
        curveSegments: 24,
      });
      bossG.translate(px, axleY, D / 2 - 0.5);
      parts.push(bossG);
    }
  }

  // 7. Optional Front Round Mini-Hygrometer Bezel Seat (Ø41.5 mm standard mini hygrometer!)
  if (hygrometer) {
    const hygroY = 44;
    const bezelShape = new THREE.Shape();
    bezelShape.absarc(0, 0, 24.0, 0, Math.PI * 2, false);
    const innerCut = new THREE.Path();
    innerCut.absarc(0, 0, 20.75, 0, Math.PI * 2, true);
    bezelShape.holes.push(innerCut);
    const bezelG = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 4.5,
      bevelEnabled: false,
      curveSegments: 32,
    });
    bezelG.translate(0, hygroY, D / 2 - 0.5);
    parts.push(bezelG);
  }

  // 8. 4x Perimeter Compression Clamp Hinge Saddles (2 front, 2 back, 45° chamfered underneath -> 0 supports!)
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W * 0.30);
      for (const ex of [-6.9, 6.9]) {
        const earShape = new THREE.Shape();
        earShape.moveTo(0, bodyH - 18.5);
        earShape.lineTo(4.2, bodyH - 14.3);
        earShape.lineTo(4.2, bodyH - 6.5);
        earShape.lineTo(0, bodyH - 6.5);
        earShape.closePath();
        const earG = new THREE.ExtrudeGeometry(earShape, { depth: 2.6, bevelEnabled: false });
        if (sz > 0) {
          earG.rotateY(-Math.PI / 2);
          earG.translate(cx + ex + 1.3, 0, D / 2);
        } else {
          earG.rotateY(Math.PI / 2);
          earG.translate(cx + ex - 1.3, 0, -D / 2);
        }
        parts.push(earG);
      }
      parts.push(box(11.6, 2.4, 2.4, cx, bodyH - 11.0, sz * (D / 2 + 2.4)));
    }
  }

  return mergeParts(parts);
}

/**
 * 4F-ALU-CAP. PRESS-FIT END CAP FOR JEM & FIX Ø16 MM (1 MM WALL / Ø14 MM ID) ALU TUBE (0 supports, 0 glue!)
 */
export function buildFilamentDryboxAluCapGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Flat smooth end-cap face (Ø15.8 × 1.0 mm — fits right inside the 16.4 mm U-cradle saddle!)
  const flange = new THREE.CylinderGeometry(7.9, 7.9, 1.0, 28);
  flange.translate(0, 0.5, 0);
  parts.push(flange);
  // Press-fit plug (Ø13.7 mm inside Ø14.0 mm tube bore = 0.15 mm/side snug press fit!)
  const plug = new THREE.CylinderGeometry(6.85, 6.85, 11.5, 28);
  plug.translate(0, 1.0 + 5.75, 0);
  parts.push(plug);
  // 45° lead-in chamfer nose for effortless insertion
  const nose = new THREE.CylinderGeometry(5.2, 6.85, 2.0, 28);
  nose.translate(0, 12.5 + 1.0, 0);
  parts.push(nose);
  return mergeParts(parts);
}

/**
 * 4F-608-PIN. SNAP-IN AXLE PIN FOR 608ZZ (Ø22×Ø8×7 MM) ROLLER BEARINGS (standing upright, 0 supports, 0 glue!)
 * Exact 12.2 mm total span fits flush inside the 8.0 mm bearing bay + 2.2 mm shared cradle cheeks (never protrudes!)
 */
export function buildFilamentDrybox608PinGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Flat retention head (Ø9.4 × 1.2 mm) resting flat on print bed
  const head = new THREE.CylinderGeometry(4.7, 4.7, 1.2, 24);
  head.translate(0, 0.6, 0);
  parts.push(head);
  // Precision Ø7.8 mm round bearing shaft (0.10 mm/side clearance inside 608ZZ Ø8.0 mm bore!)
  const shaft = new THREE.CylinderGeometry(3.9, 3.9, 10.2, 24);
  shaft.translate(0, 1.2 + 5.1, 0);
  parts.push(shaft);
  // Chamfered tip for easy press through bearing
  const tip = new THREE.CylinderGeometry(2.8, 3.9, 1.0, 24);
  tip.translate(0, 11.4 + 0.5, 0);
  parts.push(tip);
  return mergeParts(parts);
}

/**
 * 4F-AXLE. HEAVY-DUTY REMOVABLE Ø28 MM FILAMENT SPOOL AXLE (0 supports standing upright!)
 */
export function buildFilamentDryboxAxleGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const spec = getFilamentDryboxSpec(footprintId);
  const axleLen = (spec.isSideways ? spec.innerD : spec.innerW) - 3.6;
  const parts: THREE.BufferGeometry[] = [];

  const rod = new THREE.CylinderGeometry(14.0, 14.0, axleLen, 28);
  rod.rotateZ(Math.PI / 2);
  rod.translate(0, 14.0, 0);
  parts.push(rod);

  const leftFlange = new THREE.CylinderGeometry(19.0, 19.0, 4.0, 28);
  leftFlange.rotateZ(Math.PI / 2);
  leftFlange.translate(-axleLen / 2 + 2.0, 14.0, 0);
  parts.push(leftFlange);

  const rightCone = new THREE.CylinderGeometry(19.0, 14.0, 5.0, 28);
  rightCone.rotateZ(-Math.PI / 2);
  rightCone.translate(axleLen / 2 - 6.5, 14.0, 0);
  parts.push(rightCone);

  const rightRim = new THREE.CylinderGeometry(19.0, 19.0, 4.0, 28);
  rightRim.rotateZ(Math.PI / 2);
  rightRim.translate(axleLen / 2 - 2.0, 14.0, 0);
  parts.push(rightRim);

  return mergeParts(parts);
}

/**
 * 4F-GASKET. 3D-PRINTABLE AIRTIGHT TPU 95A PERIMETER SEAL RING (centered in the 6.6 mm slim wall's 3.6 mm groove!)
 */
export function buildFilamentDryboxGasketGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const cornerR = 6;
  const parts: THREE.BufferGeometry[] = [];

  // Seated in 3.6 mm groove (W - 3.0 down to W - 10.2) -> 3.2 mm gasket (W - 3.4 down to W - 9.8, 0.20 mm/side clearance!)
  const gOuter = createRoundedRectShape(W - 3.4, D - 3.4, Math.max(2.0, cornerR - 1.7));
  gOuter.holes.push(createRoundedRectHole(W - 9.8, D - 9.8, Math.max(1.8, cornerR - 3.8)));
  parts.push(extrudeVertical(gOuter, 2.0, 0));

  // Raised central compression lip (+0.65 mm proud above groove -> compresses airtight against flat lid underside!)
  const rib = createRoundedRectShape(W - 5.2, D - 5.2, Math.max(2.0, cornerR - 2.4));
  rib.holes.push(createRoundedRectHole(W - 8.0, D - 8.0, Math.max(1.6, cornerR - 3.4)));
  parts.push(extrudeVertical(rib, 0.65, 2.0));

  return mergeParts(parts);
}

/**
 * 4F-LID. AIRTIGHT COMPRESSION DRYBOX LID (W x D x 8.0 mm, 100% flat underside on PEI -> 0 supports!)
 * Compresses the TPU 95A perimeter gasket when latched with 4x PETG DryboxKlemLaas clamps!
 */
export function buildFilamentDryboxLidGeometry(
  footprintId: FootprintId,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const cornerR = 6;
  const lidT = 8.0;
  const parts: THREE.BufferGeometry[] = [];

  // 1. 100% flat bottom plate (y = 0..5.6) + upper 2.4 mm slab punched with 45° teardrop front catch slots!
  parts.push(extrudeVertical(createRoundedRectShape(W, D, cornerR), 5.6, 0, 0));
  const topLayer = createRoundedRectShape(W, D, cornerR);
  const layout = getSlideCleatLayout(W, D);
  for (const zx of layout.zoneCentersX) {
    topLayer.holes.push(createTeardropSlotHole(zx, layout.catchLugZ, 14.8, 4.6));
  }
  parts.push(extrudeVertical(topLayer, lidT - 5.6, 5.6, 0));

  // 2. 4x recessed clamp catch ledges on front & back edges (y = 0..3.0 mm -> clamps stay strictly below top!)
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      parts.push(box(10.2, 3.0, 1.8, sx * (W * 0.30), 1.5, sz * (D / 2 + 0.9)));
    }
  }

  // 3. Top 45° dovetail cleats so a handle-lid or another ModuBox clicks straight onto the airtight drybox!
  parts.push(...createStackingRimParts(W, D, lidT, true));
  return mergeParts(parts);
}

/**
 * 4F-SILICA-LID. PERFORATED SNAP-IN SILICA-GEL CHAMBER LID (1.6 mm airflow slots < Ø2.5 mm beads -> 0 beads fall out! 0 supports!)
 * Sits flush at y = 15.8 .. 17.8 mm on the drybox's recessed silica ledge (2.2 mm clear below Ø200 mm 1 kg spools!).
 */
export function buildFilamentDryboxSilicaLidGeometry(
  footprintId: FootprintId,
  roller: FilamentRollerType = '608zz-rollers',
): THREE.BufferGeometry {
  const spec = getFilamentDryboxSpec(footprintId);
  // For alu-16mm: 1 individual snap-in bay lid per compartment (68.3 x 131.4 mm -> same lid works for L rotated 90° and XL!)
  // For 608zz-rollers / printed-28mm: single full-chamber snap-in lid
  const isPerBay = roller === 'alu-16mm';
  const rawW = isPerBay
    ? spec.clearBayWidthMm - 1.2
    : spec.isSideways
      ? (roller === '608zz-rollers' ? 34.0 : 66.0) * 2 - 0.6
      : spec.innerW - 1.2;
  const rawD = isPerBay
    ? 131.4
    : spec.isSideways
      ? spec.innerD - 7.2
      : (roller === '608zz-rollers' ? 34.0 : 66.0) * 2 - 0.6;
  const lidW = rawW;
  const lidD = rawD;
  const lidT = 2.0;
  const frameB = 4.8;

  const shape = createRoundedRectShape(lidW, lidD, 2.0);
  // Punch rows of crisp 1.6 mm wide ventilation slots (keeps Ø2.5-4.0 mm silica-gel beads 100% trapped inside!)
  const slotPitchZ = 3.8; // 1.6 mm open slot + 2.2 mm solid bar
  const slotW_Z = 1.6;
  const numCols = isPerBay || (spec.isSideways && roller === '608zz-rollers') ? 1 : 3;
  const ribW = 5.0;
  const baySpanX = (lidW - frameB * 2 - ribW * (numCols - 1)) / numCols;
  const zSpan = lidD - frameB * 2;
  const numRows = Math.max(4, Math.floor(zSpan / slotPitchZ));
  const actualStartZ = -((numRows - 1) * slotPitchZ) / 2;

  for (let col = 0; col < numCols; col++) {
    const cx = -lidW / 2 + frameB + col * (baySpanX + ribW) + baySpanX / 2;
    for (let r = 0; r < numRows; r++) {
      const cz = actualStartZ + r * slotPitchZ;
      if ((numCols === 1 || col === 1) && Math.abs(cz) < 4.5) continue;
      const hole = new THREE.Path();
      const hw = baySpanX / 2;
      const hd = slotW_Z / 2;
      hole.moveTo(cx - hw, cz - hd);
      hole.lineTo(cx - hw, cz + hd);
      hole.lineTo(cx + hw, cz + hd);
      hole.lineTo(cx + hw, cz - hd);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const parts: THREE.BufferGeometry[] = [extrudeVertical(shape, lidT, 0)];
  // Tiny low-profile finger pull ridge in the center (1.2 mm tall -> still 1.0 mm clear of Ø200 mm spool!)
  parts.push(box(14.0, 1.2, 3.0, 0, lidT + 0.6, 0));
  return mergeParts(parts);
}

/**
 * 4F-CLAMP. PETG COMPRESSION SNAP-LATCH FOR AIRTIGHT FILAMENT DRYBOX (4 stk., prints flat on side, 0 supports!)
 */
export function buildFilamentDryboxClampGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(box(10.6, 3.6, 2.2, 0, 0, 1.4));
  parts.push(box(10.6, 19.2, 2.2, 0, 7.2, 2.4));
  // Upper hook lip grips over lid catch ledge (local y = +14.6..+16.8 -> strictly 2.2 mm below lid top!)
  parts.push(box(10.6, 2.2, 5.6, 0, 15.7, 0.6));
  parts.push(box(10.6, 2.4, 2.8, 0, -2.6, 3.6));
  for (const gy of [4.0, 7.2, 10.4]) {
    parts.push(box(7.8, 1.1, 0.7, 0, gy, 3.85));
  }
  return mergeParts(parts);
}

/**
 * 5. ROOF / TOP MODULES (7 swappable tops sharing the exact same underside dovetail pocket & lock!)
 *  - handle-lid: Handle only
 *  - gridfinity-roof: Handle + Gridfinity
 *  - gridfinity-only-lid: Gridfinity only (low-profile, full top surface!)
 *  - catch-tray-lid: Deep ergonomic parts dish/bowl with sloped interior scoop walls for temporary storage!
 *  - worktop-lid, bit-organizer-lid, flat-lid
 */
export function buildRoofGeometry(
  footprintId: FootprintId,
  roofType: RoofType,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const H = ROOF_META[roofType].heightMm;
  const cornerR = 5;

  const parts: THREE.BufferGeometry[] = [];

  // Identical underside 45° drop-and-slide dovetail channels & recessed front click-lock pocket as every body!
  // For roofs with carry handles: punches 2x Ø3.4mm M3 through-holes centered at x = ±(handleW/2 - 11), z = 0 (0 glue!)
  const deckBaseH =
    roofType === 'gridfinity-roof' || roofType === 'gridfinity-only-lid'
      ? H - 5.5
      : roofType === 'catch-tray-lid'
        ? 8.5
        : H;
  const handleScrewHoles: THREE.Path[] = [];
  if (ROOF_META[roofType].hasHandle) {
    const handleW = Math.min(112, W * 0.56);
    const screwX = handleW / 2 - 11.0;
    handleScrewHoles.push(createCircleHole(-screwX, 0, 1.7));
    handleScrewHoles.push(createCircleHole(screwX, 0, 1.7));
  }
  parts.push(
    ...createRecessedStackableBottom(
      W,
      D,
      cornerR,
      3.8,
      Math.max(2.6, deckBaseH - 3.8),
      handleScrewHoles,
    ),
  );

  if (roofType === 'gridfinity-roof' || roofType === 'gridfinity-only-lid') {
    const borderShape = createRoundedRectShape(W - 1.5, D - 1.5, cornerR);
    borderShape.holes.push(
      createRoundedRectHole(fp.innerWidthMm, fp.innerDepthMm, 2.5),
    );
    parts.push(extrudeVertical(borderShape, 5.5, deckBaseH - 0.2));
    parts.push(
      ...createGridfinityBaseplateParts(
        fp.gridCols,
        fp.gridRows,
        deckBaseH - 0.2,
        4.4,
        2.6,
      ),
    );
  } else if (roofType === 'catch-tray-lid') {
    // Deep ergonomic temporary-storage bowl/dish with stepped 45° sloped inner walls for effortless screw pickup!
    const dishH = H - deckBaseH; // ~17.5mm deep bowl
    const wallT = 4.5;
    const outerDish = createRoundedRectShape(W, D, cornerR);
    outerDish.holes.push(
      createRoundedRectHole(W - wallT * 2, D - wallT * 2, 12),
    );
    parts.push(extrudeVertical(outerDish, dishH, deckBaseH, 0.6));

    // Stepped 45° internal bowl fillet rings along bottom perimeter so screws roll smoothly to your fingers!
    for (let step = 0; step < 3; step++) {
      const inset = wallT + (3 - step) * 3.2;
      const stepH = 2.6;
      const ring = createRoundedRectShape(W - wallT * 2 + 0.6, D - wallT * 2 + 0.6, 12);
      ring.holes.push(
        createRoundedRectHole(
          Math.max(24, W - inset * 2),
          Math.max(24, D - inset * 2),
          14,
        ),
      );
      parts.push(extrudeVertical(ring, stepH, deckBaseH + step * stepH));
    }

    // Subtle low divider rib creating a side pocket for small screws vs larger tools/bolts
    const divX = W * 0.20;
    parts.push(box(2.8, dishH * 0.62, D - wallT * 2 - 10, divX, deckBaseH + (dishH * 0.62) / 2, 0));
  } else if (roofType === 'worktop-lid') {
    const rimShape = createRoundedRectShape(W - 1, D - 1, cornerR);
    rimShape.holes.push(createRoundedRectHole(W - 14, D - 14, 3.5));
    parts.push(extrudeVertical(rimShape, 5.5, deckBaseH - 0.5));
    parts.push(box(W - 16, 4.5, 3.2, 0, deckBaseH + 2.0, D / 2 - 26));
    parts.push(box(W - 20, 5.0, 12.0, 0, deckBaseH + 2.2, -D / 2 + 16));
  } else if (roofType === 'bit-organizer-lid') {
    const rimShape = createRoundedRectShape(W - 1, D - 1, cornerR);
    rimShape.holes.push(createRoundedRectHole(W - 14, D - 14, 3.5));
    parts.push(extrudeVertical(rimShape, 5.0, deckBaseH - 0.5));
    const bitCols = fp.gridCols * 3;
    const spanW = W - 36;
    for (const bz of [-D / 2 + 22, D / 2 - 22]) {
      for (let i = 0; i < bitCols; i++) {
        const bx = -spanW / 2 + (spanW / Math.max(1, bitCols - 1)) * i;
        const sock = new THREE.CylinderGeometry(5.2, 5.8, 7.0, 6);
        sock.translate(bx, deckBaseH + 3.0, bz);
        parts.push(sock);
      }
    }
  }

  // Gridfinity-roof & bit-organizer-lid get a SOLIDLY GROUNDED centered mounting bridge (y = deckBaseH .. H)
  // WITH 2x Ø3.4 mm M3 through-holes punched straight through! handle-lid stays 100% dead-flat at y = H (10 mm slim!)
  if (ROOF_META[roofType].hasHandle && roofType !== 'handle-lid') {
    const handleW = Math.min(112, W * 0.56);
    const screwX = handleW / 2 - 11.0;
    const padH = Math.max(2.0, H - deckBaseH + 0.4);
    const padShape = createRoundedRectShape(handleW, 30, 3.0);
    padShape.holes.push(createCircleHole(-screwX, 0, 1.7));
    padShape.holes.push(createCircleHole(screwX, 0, 1.7));
    parts.push(extrudeVertical(padShape, padH, deckBaseH - 0.4, 0));
  }

  return mergeParts(parts);
}

/**
 * 6. BASE PLATE (Corner Feet, Gridfinity Dock, Wall/Pegboard Mount, or Caster Dolly)
 */
export function buildBaseGeometry(
  footprintId: FootprintId,
  baseType: BaseType,
): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const W = fp.outerWidthMm;
  const D = fp.outerDepthMm;
  const cornerR = 6;
  const parts: THREE.BufferGeometry[] = [];
  let topY = 10;

  if (baseType === 'standard-feet') {
    // 100% flat solid bottom baseplate with 45° bottom perimeter chamfer -> sits dead-flat on PEI bed with 0 supports!
    const layout = getSlideCleatLayout(W, D);
    parts.push(extrudeVertical(createRoundedRectShape(W - 2.4, D - 2.4, cornerR), 1.4, 0, 0));
    parts.push(extrudeVertical(createRoundedRectShape(W, D, cornerR), 6.8, 1.4, 0));
    // Upper 1.8mm slab punched with recessed 45° teardrop front catch slot (matching drawer housings -> 0 supports!)
    const baseTopShape = createRoundedRectShape(W, D, cornerR);
    for (const zx of layout.zoneCentersX) {
      baseTopShape.holes.push(createTeardropSlotHole(zx, layout.catchLugZ, 14.8, 4.6));
    }
    parts.push(extrudeVertical(baseTopShape, 1.8, 8.2, 0));
  } else if (baseType === 'gridfinity-dock') {
    const totalW = fp.gridCols * GRIDFINITY_PITCH;
    const totalD = fp.gridRows * GRIDFINITY_PITCH;
    for (let c = 0; c < fp.gridCols; c++) {
      for (let r = 0; r < fp.gridRows; r++) {
        const cx = -totalW / 2 + (c + 0.5) * GRIDFINITY_PITCH;
        const cz = -totalD / 2 + (r + 0.5) * GRIDFINITY_PITCH;
        parts.push(box(36, 2.2, 36, cx, 1.1, cz));
        parts.push(box(40.5, 2.6, 40.5, cx, 3.5, cz));
      }
    }
    parts.push(
      extrudeVertical(createRoundedRectShape(W, D, cornerR), 5.2, 4.8, 0.5),
    );
  } else if (baseType === 'pegboard-base' || baseType === 'skadis-base') {
    // GLUE-FREE, ZERO-SUPPORT WALL & IKEA SKÅDIS CLICK-MOUNT DOCK!
    // - Top deck (y = 0..12 mm) has identical 45° drop-and-slide cleats + recessed 45° teardrop catch slot
    //   so ANY ModuBox clicks straight on/off with one hand!
    // - Prints LYING FLAT ON ITS BACK WALL (z = -D/2 - 6.0 on PEI bed) -> 0 supports!
    topY = 12;
    const layout = getSlideCleatLayout(W, D);
    // Solid lower deck (y = 0..10.2) + upper 1.8 mm slab with recessed 45° teardrop front catch slot
    parts.push(extrudeVertical(createRoundedRectShape(W, D, cornerR), 10.2, 0, 0));
    const dockTopShape = createRoundedRectShape(W, D, cornerR);
    for (const zx of layout.zoneCentersX) {
      dockTopShape.holes.push(createTeardropSlotHole(zx, layout.catchLugZ, 14.8, 4.6));
    }
    parts.push(extrudeVertical(dockTopShape, 1.8, 10.2, 0));

    // Reinforced vertical rear mounting flange (y = 0..64 mm, z = -D/2 - 6.0 .. -D/2)
    const backW = W - 12;
    const backH = 64;
    if (baseType === 'pegboard-base') {
      // 45° French-Cleat hanging wedge integrated cleanly into the rear wall (drops onto ModuBox_VaegSkinne!)
      // Solid backplate (z = -D/2 - 5.2 .. -D/2, y = 0..64)
      parts.push(box(backW, backH, 5.2, 0, backH / 2, -D / 2 - 2.6));
      // 45° downward French-Cleat hook lip on the back face (z = -D/2 - 11.2 .. -D/2 - 5.2):
      // Slopes UP toward the wall (x=0 -> z=-D/2-5.2 at y=35.4; x=6.0 -> z=-D/2-11.2 at y=41.4)
      // mating with ModuBox_VaegSkinne's upward 45° cleat with exact 0.40 mm clearance!
      const cleatHook = new THREE.Shape();
      cleatHook.moveTo(0, 35.4);
      cleatHook.lineTo(6.0, 41.4);
      cleatHook.lineTo(6.0, 64.0);
      cleatHook.lineTo(0, 64.0);
      cleatHook.closePath();
      const chG = new THREE.ExtrudeGeometry(cleatHook, {
        depth: backW - 16,
        bevelEnabled: false,
      });
      chG.rotateY(Math.PI / 2);
      chG.translate(-(backW - 16) / 2, 0, -D / 2 - 5.2);
      parts.push(chG);
      // Bottom leveling spacer pad (z = -D/2 - 11.2 .. -D/2 - 5.2, y = 0..13.5) so box hangs 100% plumb against the wall!
      parts.push(box(backW - 16, 13.5, 6.0, 0, 6.75, -D / 2 - 8.2));
    } else {
      // IKEA SKÅDIS Click-Dock: exact 40.0 mm pitch recessed vertical T-dovetail hook sockets on rear flange!
      // Prints 100% FLAT on back face with 0 supports; separate PETG SKÅDIS hooks slide into T-sockets!
      const hookXs = getSkadisHookPositionsX(footprintId);
      // Inner solid backing skin (z = -D/2 - 2.2 .. -D/2)
      parts.push(box(backW, backH, 2.2, 0, backH / 2, -D / 2 - 1.1));
      // Outer T-socket wall built in X-strips around each 40.0 mm pitch hook socket (neck 5.0 mm, pocket 8.0 mm!)
      // Deep pocket layer (z = -D/2 - 4.4 .. -D/2 - 2.2): leaves 8.0 mm wide slots at each hookX
      // Outer neck layer (z = -D/2 - 6.0 .. -D/2 - 4.4): leaves 5.0 mm wide slots at each hookX
      const sortedX = [...hookXs].sort((a, b) => a - b);
      const addStripsWithSlots = (
        zCenter: number,
        zThick: number,
        slotHalfW: number,
      ) => {
        let cursor = -backW / 2;
        for (const hx of sortedX) {
          const leftEnd = hx - slotHalfW;
          if (leftEnd - cursor > 0.5) {
            parts.push(
              box(leftEnd - cursor, backH, zThick, (cursor + leftEnd) / 2, backH / 2, zCenter),
            );
          }
          // Bottom solid stop below each T-socket (y = 0..24) so the SKÅDIS hook rests on a solid floor!
          parts.push(box(slotHalfW * 2, 24, zThick, hx, 12, zCenter));
          cursor = hx + slotHalfW;
        }
        if (backW / 2 - cursor > 0.5) {
          parts.push(
            box(backW / 2 - cursor, backH, zThick, (cursor + backW / 2) / 2, backH / 2, zCenter),
          );
        }
      };
      addStripsWithSlots(-D / 2 - 3.3, 2.2, 4.0); // 8.0 mm T-head pocket
      addStripsWithSlots(-D / 2 - 5.2, 1.6, 2.5); // 5.0 mm T-neck channel
    }

    // Twin 45° triangular side reinforcement gussets connecting rear flange to bottom deck (0 supports!)
    for (const sx of [-1, 1]) {
      const gusset = new THREE.Shape();
      gusset.moveTo(0, 12);
      gusset.lineTo(28, 12);
      gusset.lineTo(0, 40);
      gusset.closePath();
      const gGeom = new THREE.ExtrudeGeometry(gusset, {
        depth: 4.5,
        bevelEnabled: false,
      });
      gGeom.rotateY(-Math.PI / 2);
      gGeom.translate(sx * (W / 2 - 2.25) + 2.25, 0, -D / 2);
      parts.push(gGeom);
    }
  } else {
    topY = 28;
    const deckBottom = 20.0;
    parts.push(
      extrudeVertical(createRoundedRectShape(W + 6, D + 6, cornerR + 1), 8.0, deckBottom, 0.6),
    );
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (W / 2 - 16);
        const cz = sz * (D / 2 - 16);
        parts.push(box(22, 6, 22, cx, deckBottom - 3, cz));
        parts.push(box(4, 12, 12, cx - 7, 11, cz));
        parts.push(box(4, 12, 12, cx + 7, 11, cz));
        const wheel = new THREE.CylinderGeometry(9.5, 9.5, 9.0, 20);
        wheel.rotateZ(Math.PI / 2);
        wheel.translate(cx, 9.5, cz);
        parts.push(wheel);
      }
    }
  }

  // Identical top 45° drop-and-slide dovetail cleats & front catch lugs so any box slides & locks directly onto the base!
  parts.push(...createStackingRimParts(W, D, topY, true));

  return mergeParts(parts);
}

/**
 * 6B. WALL FRENCH-CLEAT RAIL (ModuBox_<STR>_VaegSkinne.stl)
 * Screws to any wall (gypsum/wood/masonry) using standard 4 mm screws; ModuBox VaegKlikDock drops cleanly onto the 45° cleat!
 * Prints 100% FLAT ON ITS BACK WALL with 0 supports!
 */
export function buildWallCleatRailGeometry(footprintId: FootprintId): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const railW = fp.outerWidthMm - 28;
  const parts: THREE.BufferGeometry[] = [];
  const screwXs =
    railW >= 180 ? [-70, 0, 70] : railW >= 140 ? [-50, 50] : [-38, 38];

  // Local origin: z = 0 is the FLAT WALL BACK FACE; +z = 0..5.6 protrudes FORWARD toward the dock!
  // Lower solid mounting bar (y = 0..20.4, z = 0..5.6) punched with REAL Ø4.8 mm wall-screw through-holes!
  const lowerShape = createRoundedRectShape(railW, 20.4, 2.0);
  for (const sx of screwXs) {
    const hole = new THREE.Path();
    hole.absarc(sx, 0, 2.4, 0, Math.PI * 2, true); // Ø4.8 mm clearance hole for standard 4 mm wall screws!
    lowerShape.holes.push(hole);
  }
  const lowerG = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 5.6,
    bevelEnabled: false,
  });
  lowerG.translate(0, 10.2, 0); // sits cleanly at y = 0..20.4, z = 0..5.6
  parts.push(lowerG);

  // Upper 45° French-Cleat wedge bevel (y = 20.4..26.0, z = 0..5.6 -> slopes DOWN toward +z/box!)
  // Mates directly under VaegKlikDock's 45° downward hook with 0.40 mm clearance!
  const bevel = new THREE.Shape();
  bevel.moveTo(0, 20.4);
  bevel.lineTo(5.6, 20.4);
  bevel.lineTo(0, 26.0);
  bevel.closePath();
  const bevelG = new THREE.ExtrudeGeometry(bevel, {
    depth: railW - 2.0,
    bevelEnabled: false,
  });
  // rotateY(-Math.PI/2) maps 2D +x -> world +z (toward box!), extrusion depth -> -x
  bevelG.rotateY(-Math.PI / 2);
  bevelG.translate((railW - 2.0) / 2, 0, 0);
  parts.push(bevelG);

  return mergeParts(parts);
}

/**
 * 6C. IKEA SKÅDIS CLICK-IN HOOK (ModuBox_SkadisKlikKrog.stl)
 * Precision engineered to exact IKEA SKÅDIS board specs:
 *  - Board thickness: 5.0 mm -> 5.3 mm hook gap (0.30 mm clearance)
 *  - Slot width: 5.0 mm -> 4.6 mm hook width (0.20 mm clearance/side)
 *  - Slot height: 15.0 mm -> 10.5 mm neck pass-through + 8.0 mm rear drop latch
 *  - Front T-dovetail anchor foot (4.6 mm neck / 7.4 mm head) slides into SkadisKlikDock's 5.0 / 8.0 mm T-sockets (0 lim!)
 *  - Prints 100% FLAT ON ITS SIDE (4.6 mm tall in Z) -> 0 supports & maximum shear strength!
 */
export function buildSkadisHookGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Local origin: z = 0 is rear face of SkadisKlikDock; +z goes INTO T-socket; -z projects into SKÅDIS board
  // 1. Front T-dovetail anchor foot sliding into SkadisKlikDock (y = 0..22 mm)
  parts.push(box(4.6, 22.0, 1.8, 0, 11.0, 0.9)); // 4.6 mm neck inside 5.0 mm slot (0.20 mm/side)
  parts.push(box(7.4, 22.0, 1.8, 0, 11.0, 2.7)); // 7.4 mm head inside 8.0 mm pocket (0.30 mm/side)
  // 2. Shoulder flange resting flush against dock rear face (y = 0..22, z = -1.2..0)
  parts.push(box(4.6, 22.0, 1.2, 0, 11.0, -0.6));
  // 3. Horizontal SKÅDIS pass-through neck (4.6 mm wide × 9.5 mm tall, spans 5.3 mm board thickness: z = -6.5..-1.2)
  parts.push(box(4.6, 9.5, 5.3, 0, 15.0, -3.85));
  // 4. Downward rear SKÅDIS locking leg behind board (z = -10.1..-6.5, drops 8.0 mm below slot top: y = 3.0..19.75)
  parts.push(box(4.6, 16.75, 3.6, 0, 11.375, -8.3));
  return mergeParts(parts);
}

/**
 * 7. SCULPTED COMPACT CARRY HANDLE (Chunky ergonomic grip with 100% FLAT bottom seating flush on the lid!)
 * - Flat square-bottomed base (r_bot = 1.5 mm, r_top = 9.5 mm) -> ZERO floating corner gaps above the top lid!
 * - Prints LYING FLAT ON ITS SIDE FACE so the through-cutout finger opening prints straight UP (+Z) with 0 bridges & 0 supports!
 * - Glue-free mounting: 2x vertical M3x16mm self-tapping pilot bores entering straight UP from the flat bottom legs!
 */
export function buildHandleGeometry(footprintId: FootprintId): THREE.BufferGeometry {
  const fp = FOOTPRINTS[footprintId];
  const handleW = Math.min(112, fp.outerWidthMm * 0.56);
  const handleH = 34;
  const handleD = 30;
  const cutoutW = handleW - 26;
  const cutoutH = 14.5;
  const screwX = handleW / 2 - 11.0;
  const boreW = 2.9; // self-tapping M3x16mm screw bore!
  const cheekD = (handleD - boreW) / 2;

  const makeFlatBottomHandleShape = (withScrewNotches: boolean): THREE.Shape => {
    const hw = handleW / 2;
    const hh = handleH / 2;
    const rTop = 9.5;
    const rBot = 1.5;
    const s = new THREE.Shape();
    s.moveTo(-hw + rBot, -hh);
    if (withScrewNotches) {
      const halfBore = boreW / 2;
      for (const nx of [-screwX, screwX]) {
        s.lineTo(nx - halfBore, -hh);
        s.lineTo(nx - halfBore, -hh + 12.0);
        s.lineTo(nx + halfBore, -hh + 12.0);
        s.lineTo(nx + halfBore, -hh);
      }
    }
    s.lineTo(hw - rBot, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + rBot);
    s.lineTo(hw, hh - rTop);
    s.quadraticCurveTo(hw, hh, hw - rTop, hh);
    s.lineTo(-hw + rTop, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - rTop);
    s.lineTo(-hw, -hh + rBot);
    s.quadraticCurveTo(-hw, -hh, -hw + rBot, -hh);
    s.holes.push(createRoundedRectHole(cutoutW, cutoutH, cutoutH * 0.46, 0, -1.5));
    return s;
  };

  const parts: THREE.BufferGeometry[] = [];

  // Front & Rear solid handle cheeks (z = -15..-1.45 and +1.45..+15)
  const solidShape = makeFlatBottomHandleShape(false);
  const frontCheek = new THREE.ExtrudeGeometry(solidShape, {
    depth: cheekD,
    bevelEnabled: false,
    curveSegments: 16,
  });
  frontCheek.translate(0, handleH / 2, -handleD / 2);
  parts.push(frontCheek);

  const rearCheek = new THREE.ExtrudeGeometry(solidShape, {
    depth: cheekD,
    bevelEnabled: false,
    curveSegments: 16,
  });
  rearCheek.translate(0, handleH / 2, boreW / 2);
  parts.push(rearCheek);

  // Center slab (z = -1.45..+1.45) WITH 2x vertical M3x16mm self-tapping pilot bores entering straight UP from flat bottom!
  const midShape = makeFlatBottomHandleShape(true);
  const midSlab = new THREE.ExtrudeGeometry(midShape, {
    depth: boreW,
    bevelEnabled: false,
    curveSegments: 16,
  });
  midSlab.translate(0, handleH / 2, -boreW / 2);
  parts.push(midSlab);

  return mergeParts(parts);
}

/**
 * 8. FLUSH UNDERSIDE COMPLIANT CLICK-LOCK LATCH (22.0 x 3.4 x 21.0 mm)
 * Snaps cleanly INSIDE the recessed 24 x 22 x 3.8 mm underside front pocket of every box & top lid:
 *  - ZERO exterior protrusion on front, back, left, or right walls!
 *  - Compliant twin PLA/PETG leaf-spring arms ride over the lower box's top catch ramp and auto-lock behind it.
 *  - Press/lift the flush front thumb trigger inside the seam notch to release & slide the upper box 16mm forward!
 * Local origin (0, 0, 0) sits at pocket center (x = zx, y = 0 bottom face, z = D/2 - 11.0).
 */
export function buildLatchGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Rear snap-in anchor block WITH twin 0.5mm press-fit snap-retention barbs (clicks firmly into underside pocket — 0 glue!)
  parts.push(box(20.6, 3.2, 2.8, 0, 1.8, -9.0));
  for (const sx of [-1, 1]) {
    parts.push(box(1.2, 3.0, 1.4, sx * 10.7, 1.8, -9.2));
  }
  // Twin compliant side leaf-spring arms bypassing the 15mm lower catch lug with 0.9mm clearance per side
  for (const sx of [-1, 1]) {
    parts.push(box(2.0, 2.2, 18.0, sx * 9.4, 2.1, 0.2));
  }
  // Downward-facing locking catch tooth dropping 1.4mm into the lower box's recessed 45° teardrop top catch slot (0 protruding bumps!)
  parts.push(box(13.6, 3.0, 3.4, 0, 0.2, -4.8));
  // Front flush thumb-release trigger bar sitting strictly inside z <= D/2 (local z = +7.4 .. +10.6)
  parts.push(box(21.6, 3.0, 3.2, 0, 1.7, 9.0));
  // Subtle recessed grip grooves on the flush front release face (z = +10.7 <= +11.0 outer face!)
  for (const gx of [-6, -2, 2, 6]) {
    parts.push(box(1.4, 2.4, 0.5, gx, 1.7, 10.7));
  }
  return mergeParts(parts);
}

/**
 * 9. UNIVERSAL TOP-LOAD NAMEPLATE FOR FACADE U-SLISKE (42.0 x 12.0 x 1.8 mm)
 * Drops straight in from the TOP into the 3-sided closed U-sliske (0.30mm side clearance + top snap-detents!).
 * Gravity keeps it seated; top fingernail lip lets you pull it straight UP anytime (~4 min / 2g print!).
 */
export function buildLabelPlateGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Rear retention flange (42.0 x 12.0 x 1.0 mm) seated behind left, right & bottom retaining lips
  parts.push(box(42.0, 12.0, 1.0, 0, 0, 0.5));
  // Front text face (39.6 x 10.6 x 0.8 mm) clearing left, right & bottom front retaining lips cleanly
  parts.push(box(39.6, 10.6, 0.8, 0, 0.4, 1.4));
  // Subtle top-center fingernail lift tab for pulling straight UP out of the top-load sliske
  parts.push(box(10.0, 1.2, 0.5, 0, 5.4, 1.9));
  return mergeParts(parts);
}

/**
 * 9B. PUSH-TO-TURN SAFETY KNOB — PART 1: FRONT KNOB & KEYED SHAFT (100% connected, 0 supports!)
 * Inserts from the FRONT through the Facade's Ø8.4mm bore; Part 2 (Locking Cam + PETG Spring) snaps onto the rear keyed shaft!
 * Prints upside-down (flat front lever on PEI bed -> 45° stepped hub -> straight vertical shaft = 0 overhangs, 0 supports!).
 * Centered on rotation axis (X=0, Y=0), Z=0 is front face of drawer facade (D/2 - 0.6).
 */
export function buildDrawerLockGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Ergonomic stadium/pill turn-and-pull lever (flat outer face at z = +9.4 -> rests flat on PEI bed when flipped!)
  const leverShape = createRoundedRectShape(7.4, 24.0, 3.6);
  const leverGeom = new THREE.ExtrudeGeometry(leverShape, {
    depth: 7.4,
    bevelEnabled: false,
    curveSegments: 12,
  });
  leverGeom.translate(0, 0, 2.0);
  parts.push(leverGeom);

  // 1B. 45° self-supporting cone flare between 7.4mm lever & Ø15.6mm hub -> 0° overhang > 45° when printed lever-down (0 supports!)
  const flare = new THREE.CylinderGeometry(7.8, 3.7, 4.1, 28);
  flare.rotateX(Math.PI / 2);
  flare.translate(0, 0, 4.05);
  parts.push(flare);

  // 2. Stepped circular hub sitting inside Facade's Ø19.6mm pocket (z = -1.2..+2.0)
  const hub = new THREE.CylinderGeometry(7.8, 7.8, 3.2, 28);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, 0.4);
  parts.push(hub);

  // Top & bottom anti-rotation safety key lugs (z = +0.2..+2.0 -> mate with Facade's pocket dogs until pushed -2.8mm!)
  for (const sy of [-1, 1]) {
    parts.push(box(3.2, 2.2, 1.8, 0, sy * 8.4, 1.1));
  }

  // 3. Round bearing section inside Facade Ø8.4mm bore (z = -4.2..+0.4, Ø7.6mm -> 0.40mm radial clearance!)
  const bearing = new THREE.CylinderGeometry(3.8, 3.8, 4.6, 20);
  bearing.rotateX(Math.PI / 2);
  bearing.translate(0, 0, -1.9);
  parts.push(bearing);

  // 4. Square keyed rear shaft (5.4 x 5.4 mm, z = -9.4..-4.0) WITH central Ø2.8mm M3x8mm screw pilot hole (100% glue-free!)
  const shaftShape = createRoundedRectShape(5.4, 5.4, 0.35);
  shaftShape.holes.push(createCircleHole(0, 0, 1.42)); // self-tapping M3x8mm screw pilot bore!
  const shaftGeom = new THREE.ExtrudeGeometry(shaftShape, {
    depth: 5.6,
    bevelEnabled: false,
    curveSegments: 12,
  });
  shaftGeom.translate(0, 0, -9.4);
  parts.push(shaftGeom);

  return mergeParts(parts);
}

/**
 * 9C. PUSH-TO-TURN SAFETY KNOB — PART 2: REAR LOCKING CAM & CONNECTED PETG RETURN SPRING!
 * Snaps onto Part 1's square shaft from BEHIND the Facade and locks permanently with 1x M3x8mm screw (0 glue!).
 * Prints 100% FLAT on PEI plate (back face z = -9.2 on bed, spring contact pads pointing UP +Z -> 0 supports!).
 */
export function buildDrawerLockCamGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const zBack = -9.2; // flat back face of 2.2mm cam & spring plate (z = -9.2..-7.0)
  const plateT = 2.2;

  // 1A. Rear M3 screw-head retention washer plate (0.8mm thick with Ø3.4mm M3 through-hole -> locks Part 2 axially to Part 1!)
  const washerShape = createRoundedRectShape(11.6, 11.6, 3.0);
  washerShape.holes.push(createCircleHole(0, 0, 1.7)); // Ø3.4mm M3 screw clearance bore!
  const washerGeom = new THREE.ExtrudeGeometry(washerShape, {
    depth: 0.8,
    bevelEnabled: false,
    curveSegments: 12,
  });
  washerGeom.translate(0, 0, zBack);
  parts.push(washerGeom);

  // 1B. Keyed square drive socket (1.4mm thick with 5.6x5.6mm square socket -> zero rotational slip on 5.4mm shaft!)
  const collarShape = createRoundedRectShape(11.6, 11.6, 3.0);
  collarShape.holes.push(createRoundedRectHole(5.6, 5.6, 0.4, 0, 0));
  const collarGeom = new THREE.ExtrudeGeometry(collarShape, {
    depth: plateT - 0.8,
    bevelEnabled: false,
    curveSegments: 8,
  });
  collarGeom.translate(0, 0, zBack + 0.8);
  parts.push(collarGeom);

  // 2. Upward locking cam tongue (100% fused to top of center collar -> reaches +12.4mm UP into recessed ceiling 45° slot!)
  parts.push(box(6.6, 8.6, plateT, 0, 8.1, zBack + plateT / 2));

  // 3. Twin compliant PETG return-spring arms 100% FUSED directly into left & right sides of center collar (ZERO air gap!)
  //    Arms extend outward from x = ±5.0 .. ±17.5mm (flat on zBack..zBack+2.2) with forward contact pads pressing against Facade back!
  for (const sx of [-1, 1]) {
    // Horizontal flexible leaf-spring arm fused solidly into collar (starts at x = ±4.6 inside collar!)
    parts.push(box(13.4, 2.8, 1.4, sx * 11.3, -2.6, zBack + 0.7));
    // Forward-standing contact pad reaching +Z to press softly against rear of Facade (z = -9.2 .. -3.8 -> 0 overhang!)
    parts.push(box(2.6, 2.8, 5.4, sx * 16.8, -2.6, zBack + 2.7));
  }

  return mergeParts(parts);
}

/**
 * Helper: circular hole Path for ExtrudeGeometry (magnet holes, battery wells, driver holes).
 */
function createCircleHole(cx: number, cy: number, radius: number): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy, radius, 0, Math.PI * 2, true);
  return path;
}

/**
 * Helper: regular N-sided polygon hole Path (e.g. 6-sided 1/4" hex bit socket).
 */
function createPolygonHole(
  cx: number,
  cy: number,
  radius: number,
  sides = 6,
): THREE.Path {
  const path = new THREE.Path();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 6;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

/**
 * 10. REAL GRIDFINITY MODULES (7 types: bin, bit-holder, driver-rack, battery-holder,
 * sd-usb-holder, caliper-tray, parts-cup) + optional 6x2mm magnet holes & stacking lip!
 */
export function buildGridfinityBinGeometry(
  w: number,
  d: number,
  heightU: number,
  divX: number,
  divY: number,
  scoop: boolean,
  labelLip: boolean,
  moduleKind: GridfinityModuleKind = 'bin',
  batteryType: BatteryKind = 'AA',
  magnets = false,
  stackingLip = true,
): THREE.BufferGeometry {
  const binW = w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
  const binD = d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
  const totalH = Math.max(14, heightU * GRIDFINITY_UNIT_H);
  const footH = 4.75;
  const floorTopY = 7.0;
  const wallT = 1.6;
  const cornerR = 3.5;

  const parts: THREE.BufferGeometry[] = [];

  // 1. Individual 42x42mm Gridfinity interlocking feet underneath (0..4.75mm)
  // Optional 4x Ø6.2mm neodymium magnet holes at official +/-13mm corner coordinates!
  for (let cxIdx = 0; cxIdx < w; cxIdx++) {
    for (let cyIdx = 0; cyIdx < d; cyIdx++) {
      const cx = -(w * GRIDFINITY_PITCH) / 2 + (cxIdx + 0.5) * GRIDFINITY_PITCH;
      const cz = -(d * GRIDFINITY_PITCH) / 2 + (cyIdx + 0.5) * GRIDFINITY_PITCH;
      const lowerFoot = createRoundedRectShape(36.2, 36.2, 2.0);
      if (magnets) {
        for (const mx of [-13, 13]) {
          for (const my of [-13, 13]) {
            lowerFoot.holes.push(createCircleHole(mx, my, 3.1));
          }
        }
      }
      const lowerG = extrudeVertical(lowerFoot, 2.2, 0, 0, 6);
      lowerG.translate(cx, 0, cz);
      parts.push(lowerG);

      const upperFoot = createRoundedRectShape(40.8, 40.8, 3.0);
      const upperG = extrudeVertical(upperFoot, footH - 2.2, 2.2, 0, 6);
      upperG.translate(cx, 0, cz);
      parts.push(upperG);
    }
  }

  // 2. Solid bin base slab (4.75..7.0mm)
  parts.push(
    extrudeVertical(
      createRoundedRectShape(binW, binD, cornerR),
      floorTopY - footH,
      footH,
      0,
      8,
    ),
  );

  const wallH = totalH - floorTopY;

  // --- SPECIALIZED SOLID-BLOCK GRIDFINITY HOLDERS (with true perforated holes!) ---
  if (
    moduleKind === 'bit-holder' ||
    moduleKind === 'driver-rack' ||
    moduleKind === 'battery-holder' ||
    moduleKind === 'sd-usb-holder'
  ) {
    // Solid floor liner (7..9.5mm) so holes have a closed bottom
    const wellBottomY = Math.min(totalH - 5, floorTopY + 2.5);
    if (wellBottomY > floorTopY) {
      parts.push(
        extrudeVertical(
          createRoundedRectShape(binW, binD, cornerR),
          wellBottomY - floorTopY,
          floorTopY,
          0,
          8,
        ),
      );
    }

    const blockShape = createRoundedRectShape(binW, binD, cornerR);
    const usableW = binW - 7.0;
    const usableD = binD - 7.0;

    if (moduleKind === 'bit-holder') {
      // 1/4" Hex bit sockets (6.8mm across flats -> R = 3.95mm) on 10.5mm pitch
      const pitch = 10.5;
      const nX = Math.max(1, Math.floor(usableW / pitch));
      const nY = Math.max(1, Math.floor(usableD / pitch));
      for (let ix = 0; ix < nX; ix++) {
        for (let iy = 0; iy < nY; iy++) {
          const hx = -((nX - 1) * pitch) / 2 + ix * pitch;
          const hy = -((nY - 1) * pitch) / 2 + iy * pitch;
          blockShape.holes.push(createPolygonHole(hx, hy, 3.95, 6));
        }
      }
    } else if (moduleKind === 'driver-rack') {
      // Vertical Ø12.4mm screwdriver / hex key / file sockets on 17.5mm pitch
      const pitch = 17.5;
      const nX = Math.max(1, Math.floor(usableW / pitch));
      const nY = Math.max(1, Math.floor(usableD / pitch));
      for (let ix = 0; ix < nX; ix++) {
        for (let iy = 0; iy < nY; iy++) {
          const hx = -((nX - 1) * pitch) / 2 + ix * pitch;
          const hy = -((nY - 1) * pitch) / 2 + iy * pitch;
          blockShape.holes.push(createCircleHole(hx, hy, 6.2));
        }
      }
    } else if (moduleKind === 'battery-holder') {
      const spec = BATTERY_SPECS[batteryType];
      const r = spec.diameterMm / 2;
      const pitch = spec.spacingMm;
      const nX = Math.max(1, Math.floor((binW - 4.0) / pitch));
      const nY = Math.max(1, Math.floor((binD - 4.0) / pitch));
      for (let ix = 0; ix < nX; ix++) {
        for (let iy = 0; iy < nY; iy++) {
          const hx = -((nX - 1) * pitch) / 2 + ix * pitch;
          const hy = -((nY - 1) * pitch) / 2 + iy * pitch;
          blockShape.holes.push(createCircleHole(hx, hy, r));
        }
      }
    } else {
      // sd-usb-holder: rows of SD (25x3.2), MicroSD (12.5x2.2), and USB (13.5x6.2) slots
      const usbCols = Math.max(1, Math.floor(usableW / 17.5));
      const sdCols = Math.max(1, Math.floor(usableW / 29.0));
      const msdCols = Math.max(1, Math.floor(usableW / 15.5));
      const rowOffset = Math.min(11, usableD * 0.30);

      // Front row (negative Y in shape -> +Z in 3D): USB sticks
      for (let i = 0; i < usbCols; i++) {
        const hx = -((usbCols - 1) * 17.5) / 2 + i * 17.5;
        blockShape.holes.push(createRoundedRectHole(13.5, 6.2, 1.0, hx, -rowOffset));
      }
      // Center row: Full-size SD cards
      for (let i = 0; i < sdCols; i++) {
        const hx = -((sdCols - 1) * 29.0) / 2 + i * 29.0;
        blockShape.holes.push(createRoundedRectHole(25.0, 3.2, 0.7, hx, 0));
      }
      // Back row: MicroSD cards
      for (let i = 0; i < msdCols; i++) {
        const hx = -((msdCols - 1) * 15.5) / 2 + i * 15.5;
        blockShape.holes.push(createRoundedRectHole(12.5, 2.2, 0.5, hx, rowOffset));
      }
    }

    parts.push(
      extrudeVertical(
        blockShape,
        Math.max(4, totalH - wellBottomY),
        wellBottomY,
        0,
        8,
      ),
    );
    return mergeParts(parts);
  }

  // --- HOLLOW GRIDFINITY BINS (bin, caliper-tray, parts-cup) ---
  const innerW = binW - wallT * 2;
  const innerD = binD - wallT * 2;

  if (moduleKind === 'parts-cup') {
    // Parts cup: full side/back walls + lowered front scoop opening for fast finger pickup!
    const lowFrontH = Math.max(6, wallH * 0.42);
    // Lower full perimeter wall
    const lowerWall = createRoundedRectShape(binW, binD, cornerR);
    lowerWall.holes.push(
      createRoundedRectHole(innerW, innerD, Math.max(1.2, cornerR - 1.2)),
    );
    parts.push(extrudeVertical(lowerWall, lowFrontH, floorTopY, 0, 8));

    // Upper left, right & back walls (front center stays open!)
    const upperH = Math.max(2, wallH - lowFrontH);
    const upperY = floorTopY + lowFrontH + upperH / 2;
    parts.push(box(wallT, upperH, binD - 4, -binW / 2 + wallT / 2, upperY, 0));
    parts.push(box(wallT, upperH, binD - 4, binW / 2 - wallT / 2, upperY, 0));
    parts.push(box(binW - 2, upperH, wallT, 0, upperY, -binD / 2 + wallT / 2));
    // Short side wing tabs on front edges
    const wingW = Math.max(5, binW * 0.16);
    parts.push(box(wingW, upperH, wallT, -binW / 2 + wingW / 2, upperY, binD / 2 - wallT / 2));
    parts.push(box(wingW, upperH, wallT, binW / 2 - wingW / 2, upperY, binD / 2 - wallT / 2));
  } else {
    // Standard full perimeter wall (bin & caliper-tray)
    const outerWall = createRoundedRectShape(binW, binD, cornerR);
    outerWall.holes.push(
      createRoundedRectHole(innerW, innerD, Math.max(1.2, cornerR - 1.2)),
    );
    parts.push(extrudeVertical(outerWall, wallH, floorTopY, 0, 8));

    // Optional Gridfinity stacking lip (top 2.2mm step)
    if (stackingLip) {
      const lipOuter = createRoundedRectShape(binW, binD, cornerR);
      lipOuter.holes.push(
        createRoundedRectHole(
          binW - (wallT + 1.0) * 2,
          binD - (wallT + 1.0) * 2,
          Math.max(1.0, cornerR - 1.5),
        ),
      );
      parts.push(extrudeVertical(lipOuter, 2.2, totalH - 2.2, 0, 8));
    }
  }

  // Caliper / tool cradle ribs (transverse U-notched support walls)
  if (moduleKind === 'caliper-tray') {
    const ribCount = Math.max(2, w);
    const ribH = Math.max(8, wallH * 0.65);
    const notchW = Math.min(innerD * 0.45, 24);
    const sideLegD = Math.max(4, (innerD - notchW) / 2);
    for (let i = 0; i < ribCount; i++) {
      const rx = -innerW / 2 + ((i + 0.5) / ribCount) * innerW;
      // Base bridge under U-notch
      parts.push(box(2.2, ribH * 0.42, innerD - 0.6, rx, floorTopY + (ribH * 0.42) / 2, 0));
      // Left & right raised cradle shoulders
      parts.push(box(2.2, ribH, sideLegD, rx, floorTopY + ribH / 2, -innerD / 2 + sideLegD / 2));
      parts.push(box(2.2, ribH, sideLegD, rx, floorTopY + ribH / 2, innerD / 2 - sideLegD / 2));
    }
  } else {
    // Internal dividers for standard bin / parts-cup
    const divH = Math.max(4, wallH - 3.2);
    const divT = 1.2;
    if (divX > 1) {
      for (let i = 1; i < divX; i++) {
        const xPos = -innerW / 2 + (innerW / divX) * i;
        parts.push(box(divT, divH, innerD - 0.5, xPos, floorTopY + divH / 2, 0));
      }
    }
    if (divY > 1) {
      for (let j = 1; j < divY; j++) {
        const zPos = -innerD / 2 + (innerD / divY) * j;
        parts.push(box(innerW - 0.5, divH, divT, 0, floorTopY + divH / 2, zPos));
      }
    }
  }

  // Front finger scoop (always enabled on parts-cup, optional on bin)
  if ((scoop || moduleKind === 'parts-cup') && wallH >= 10) {
    const scoopDepth = Math.min(13, innerD * 0.30);
    const scoopH = Math.min(11, wallH * 0.44);
    const cleanScoop = new THREE.Shape();
    cleanScoop.moveTo(0, 0);
    cleanScoop.lineTo(0, scoopH);
    cleanScoop.quadraticCurveTo(-scoopDepth * 0.35, scoopH * 0.25, -scoopDepth, 0);
    cleanScoop.closePath();
    const g2 = new THREE.ExtrudeGeometry(cleanScoop, {
      depth: innerW - 1.2,
      bevelEnabled: false,
      curveSegments: 6,
    });
    g2.rotateY(-Math.PI / 2);
    g2.translate((innerW - 1.2) / 2, floorTopY, innerD / 2);
    parts.push(g2);
  }

  // Optional 45° support-free Gridfinity snap-in label shelf along rear wall (-Z)!
  // - 45° underside bevel -> prints with 0 supports in OrcaSlicer!
  // - Built-in 1.2 mm front retaining rim forms an exact (innerW - 0.8) x 10.2 mm snap-in pocket
  //   matching ModuBox's custom-width Gridfinity 3D nameplates (0.30 mm clearance/side, 0 lim!).
  if (labelLip && wallH >= 10 && moduleKind !== 'caliper-tray') {
    const lipD = Math.min(11.4, innerD * 0.34);
    const shelfTopY = totalH - 3.6;
    const shelfW = innerW - 0.8;
    const shelfProfile = new THREE.Shape();
    // YZ profile: x = +z from back inner wall (0..lipD), y = vertical
    shelfProfile.moveTo(0, Math.max(floorTopY, shelfTopY - lipD));
    shelfProfile.lineTo(lipD, shelfTopY - 1.4);
    shelfProfile.lineTo(lipD, shelfTopY + 1.2); // 1.2 mm front snap-in retaining lip!
    shelfProfile.lineTo(lipD - 1.2, shelfTopY + 1.2);
    shelfProfile.lineTo(lipD - 1.2, shelfTopY);
    shelfProfile.lineTo(0, shelfTopY);
    shelfProfile.closePath();
    const shelfG = new THREE.ExtrudeGeometry(shelfProfile, {
      depth: shelfW,
      bevelEnabled: false,
    });
    // rotateY(-Math.PI/2) maps 2D +x -> world +z, extrusion depth -> -x
    shelfG.rotateY(-Math.PI / 2);
    shelfG.translate(shelfW / 2, 0, -innerD / 2);
    parts.push(shelfG);
  }

  return mergeParts(parts);
}

/**
 * 11. STANDALONE GRIDFINITY BASEPLATE (42x42mm grid plate for desk / drawers)
 */
export function buildGridfinityBaseplateGeometry(
  cols: number,
  rows: number,
): THREE.BufferGeometry {
  const parts = createGridfinityBaseplateParts(cols, rows, 0, 4.65, 2.8);
  return mergeParts(parts);
}

/**
 * Dispatcher: builds any printable part geometry from its PartGeometrySpec.
 */
export function buildPartGeometry(spec: PartGeometrySpec): THREE.BufferGeometry {
  switch (spec.kind) {
    case 'drawer-housing':
      return buildDrawerHousingGeometry(
        spec.footprint,
        spec.heightU,
        Boolean(spec.isDouble),
        Boolean(spec.isSplit),
        Boolean(spec.isTriple),
      );
    case 'drawer-tray':
      return buildDrawerTrayGeometry(
        spec.footprint,
        spec.heightU,
        Boolean(spec.isDoubleHalf),
        Boolean(spec.isTripleSlice),
        spec.splitSide,
      );
    case 'drawer-facade':
      return buildDrawerFacadeGeometry(
        spec.footprint,
        spec.heightU,
        Boolean(spec.isDoubleHalf),
        Boolean(spec.isTripleSlice),
        spec.splitSide,
      );
    case 'sustainer-body':
      return buildSustainerBodyGeometry(spec.footprint, spec.heightU);
    case 'organizer-case':
      return buildOrganizerCaseGeometry(spec.footprint, spec.heightU);
    case 'organizer-clear-lid':
      return buildOrganizerClearLidGeometry(spec.footprint);
    case 'organizer-clasp':
      return buildOrganizerClaspGeometry();
    case 'tilt-bin-housing':
      return buildTiltBinHousingGeometry(spec.footprint);
    case 'tilt-bin-hopper':
      return buildTiltBinHopperGeometry(spec.footprint, spec.compartments);
    case 'tool-caddy':
      return buildToolCaddyGeometry(spec.footprint, spec.heightU);
    case 'cable-spool-body':
      return buildCableSpoolBodyGeometry(spec.footprint, spec.spools);
    case 'cable-spool-axle':
      return buildCableSpoolAxleGeometry(spec.footprint);
    case 'filament-drybox-body':
      return buildFilamentDryboxBodyGeometry(
        spec.footprint,
        spec.spools,
        spec.fitting || 'pc4-m10',
        spec.hygrometer !== false,
        spec.roller || '608zz-rollers',
      );
    case 'filament-drybox-axle':
      return buildFilamentDryboxAxleGeometry(spec.footprint);
    case 'filament-drybox-alu-cap':
      return buildFilamentDryboxAluCapGeometry();
    case 'filament-drybox-608-pin':
      return buildFilamentDrybox608PinGeometry();
    case 'filament-drybox-gasket':
      return buildFilamentDryboxGasketGeometry(spec.footprint);
    case 'filament-drybox-lid':
      return buildFilamentDryboxLidGeometry(spec.footprint);
    case 'filament-drybox-silica-lid':
      return buildFilamentDryboxSilicaLidGeometry(spec.footprint, spec.roller || '608zz-rollers');
    case 'filament-drybox-clamp':
      return buildFilamentDryboxClampGeometry();
    case 'open-tray':
      return buildOpenTrayGeometry(spec.footprint);
    case 'roof':
      return buildRoofGeometry(spec.footprint, spec.roofType);
    case 'base':
      return buildBaseGeometry(spec.footprint, spec.baseType);
    case 'wall-cleat-rail':
      return buildWallCleatRailGeometry(spec.footprint);
    case 'skadis-hook':
      return buildSkadisHookGeometry();
    case 'handle':
      return buildHandleGeometry(spec.footprint);
    case 'latch':
      return buildLatchGeometry();
    case 'label-plate':
      return buildLabelPlateGeometry();
    case 'drawer-lock':
      return buildDrawerLockGeometry();
    case 'drawer-lock-cam':
      return buildDrawerLockCamGeometry();
    case 'drawer-rail-outer':
      return buildDrawerRailOuterGeometry(spec.footprint, Boolean(spec.isSlim));
    case 'drawer-slide':
      return buildDrawerSlideGeometry(spec.footprint, Boolean(spec.isSlim));
    case 'slide-stopper':
      return buildSlideStopperGeometry();
    case 'gridfinity-bin':
      return buildGridfinityBinGeometry(
        spec.w,
        spec.d,
        spec.heightU,
        spec.divX,
        spec.divY,
        spec.scoop,
        spec.labelLip,
        spec.moduleKind || 'bin',
        spec.batteryType || 'AA',
        Boolean(spec.magnets),
        spec.stackingLip !== false,
      );
    case 'gridfinity-baseplate':
      return buildGridfinityBaseplateGeometry(spec.cols, spec.rows);
    case 'tolerance-test-plate':
      return buildToleranceTestPlateGeometry();
    case 'tolerance-test-plug':
      return buildToleranceTestPlugGeometry();
  }
}

/**
 * EXPANDED 15-MIN TOLERANCE & FIT CALIBRATION KIT (2-part: Test Plate + Mating Plug · 0 supports!)
 * Part A (84 x 56 x 14 mm): Tests ALL critical ModuBox joints in ~15 min / ~11 g before big prints:
 *  - 45° Stackable Dovetail female slot (14.8 -> 18.4 mm)
 *  - Facade T-Dovetail female pocket (4.6 mm neck / 6.2 mm head)
 *  - Top-load 3-sided Nameplate U-sliske (12.6 mm wide)
 *  - 608ZZ bearing cradle (8.2 mm gap) + Jem & Fix Ø16 mm Alu U-cradle (16.4 mm wide)
 *  - Real precision test bores: PC4-M10 (Ø9.3 mm), Direct PTFE (Ø4.2 mm), M3 pilot (Ø2.84 mm), M3 pass (Ø3.4 mm)
 */
export function buildToleranceTestPlateGeometry(): THREE.BufferGeometry {
  const W = 84;
  const D = 56;
  const parts: THREE.BufferGeometry[] = [];

  // Base plate with punched precision test holes (PC4-M10 Ø9.3, PTFE Ø4.2, M3 pilot Ø2.84, M3 pass Ø3.4)
  const base = createRoundedRectShape(W, D, 4.0);
  const punch = (cx: number, cy: number, r: number) => {
    const h = new THREE.Path();
    h.absarc(cx, cy, r, 0, Math.PI * 2, true);
    base.holes.push(h);
  };
  punch(-28, -14, 4.65); // PC4-M10 (Ø9.3 mm self-tapping M10!)
  punch(-11, -14, 2.1);  // Direct 4 mm PTFE tube (Ø4.2 mm!)
  punch(1, -14, 1.42);   // M3 self-tapping pilot bore (Ø2.84 mm!)
  punch(11, -14, 1.7);   // M3 clearance hole (Ø3.4 mm!)
  parts.push(extrudeVertical(base, 5.0, 0));

  // Rear left: 45° Stackable Dovetail female test channel (y = 5.0 .. 10.0, 14.8 -> 18.4 mm opening)
  parts.push(box(24, 5.0, 4.0, -24, 7.5, -24));
  parts.push(box(5.0, 5.0, 18.0, -34.0, 7.5, -13));
  parts.push(box(5.0, 5.0, 18.0, -14.0, 7.5, -13));
  parts.push(box(1.8, 2.0, 16.0, -30.6, 9.0, -13));
  parts.push(box(1.8, 2.0, 16.0, -17.4, 9.0, -13));

  // Center-right: Facade T-Dovetail female slot (4.6 mm neck, 6.2 mm head pocket)
  parts.push(box(14.0, 5.0, 18.0, 4, 7.5, -14));
  parts.push(box(3.5, 5.0, 3.0, 4 - 4.05, 7.5, -3.5));
  parts.push(box(3.5, 5.0, 3.0, 4 + 4.05, 7.5, -3.5));

  // Right rear: 3-sided Top-load Nameplate U-sliske (12.6 mm clear channel for 12.0 mm nameplate!)
  parts.push(box(18.0, 4.5, 2.2, 27, 7.25, -23.5));
  parts.push(box(2.2, 4.5, 16.0, 27 - 7.4, 7.25, -15));
  parts.push(box(2.2, 4.5, 16.0, 27 + 7.4, 7.25, -15));

  // Front-right: 608ZZ Bearing cradle test (8.2 mm inner gap!) + Jem & Fix Ø16 mm Alu U-cradle (16.4 mm!)
  parts.push(box(2.4, 9.0, 16.0, 14.0, 9.5, 14));
  parts.push(box(2.4, 9.0, 16.0, 24.6, 9.5, 14));
  parts.push(box(2.4, 9.0, 8.0, 30.0, 9.5, 14));
  parts.push(box(2.4, 9.0, 8.0, 48.8 - 10.0, 9.5, 14));
  // Front-left: raised rim guide bar
  parts.push(box(30, 1.5, 2.4, -22, 5.75, 24));
  return mergeParts(parts);
}

/**
 * Part B (46 x 30 x 14 mm): Mating test plug for the 15-min Tolerance Calibration Plate (0 supports!)
 * Tests: 45° stackable dovetail male (14.0 -> 17.2 mm), Facade T-dovetail male (4.2 / 5.6 mm),
 * 12.0 mm nameplate tongue, Ø7.8 mm 608ZZ bearing test pin, and Ø13.7 mm Jem & Fix Ø16 Alu inner plug!
 */
export function buildToleranceTestPlugGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(box(44, 5.0, 14, 0, 2.5, 0));
  // 45° Stackable Dovetail male cleat (14.0 mm base -> 17.2 mm top)
  parts.push(box(14.0, 1.6, 12.0, -14, 5.8, 0));
  parts.push(box(17.2, 1.6, 12.0, -14, 7.4, 0));
  // Facade T-dovetail male tongue (4.2 mm neck, 5.6 mm head)
  parts.push(box(4.2, 5.0, 2.6, 0, 2.5, 8.3));
  parts.push(box(5.6, 5.0, 2.4, 0, 2.5, 10.8));
  // 12.0 mm nameplate test tongue (2.0 mm thick)
  parts.push(box(12.0, 2.0, 10.0, 0, 1.0, -12.0));
  // Ø7.8 mm 608ZZ bearing pin test (0.10 mm/side clearance in Ø8.0 mm bore)
  const pin608 = new THREE.CylinderGeometry(3.9, 3.9, 9.0, 24);
  pin608.translate(6, 5.0 + 4.5, 0);
  parts.push(pin608);
  // Ø13.7 mm Jem & Fix Ø16x1 mm alu tube inner bore press-fit test!
  const aluPlug = new THREE.CylinderGeometry(6.85, 6.85, 8.0, 28);
  aluPlug.translate(16.5, 5.0 + 4.0, 0);
  parts.push(aluPlug);
  return mergeParts(parts);
}

/**
 * Prepares a Y-up Three.js geometry for 3D-printing STL export:
 * Rotates to Z-up (+90 deg around X) and grounds flat at Z = 0, centered on X/Y.
 */
export function orientForSlicerExport(
  source: THREE.BufferGeometry,
  spec?: PartGeometrySpec,
): THREE.BufferGeometry {
  const g = source.clone();

  // Complete Fleet-Audited Print Bed Orientations (every single part grounded flat at Z = 0 for ZERO-SUPPORT printing!):
  // 1. No X-rotation (Three.js -Z rests flat on PEI bed, +Z prints straight UP):
  //    - drawer-housing & tilt-bin-housing: BACK WALL down (open drawer bays & shelves grow 90° vertical -> 0 supports!)
  //    - handle: SIDE FACE down (big finger-cutout hole grows vertically -> 0 bridges, 0 supports, max arch strength!)
  //    - drawer-facade, label-plate, drawer-lock-cam: 100% flat back on PEI bed (sliske / text / spring pads face UP -> 0 supports!)
  if (
    spec &&
    (spec.kind === 'drawer-housing' ||
      spec.kind === 'tilt-bin-housing' ||
      spec.kind === 'handle' ||
      spec.kind === 'label-plate' ||
      spec.kind === 'drawer-lock-cam' ||
      spec.kind === 'drawer-facade' ||
      spec.kind === 'wall-cleat-rail' ||
      (spec.kind === 'base' &&
        (spec.baseType === 'pegboard-base' || spec.baseType === 'skadis-base')))
  ) {
    g.computeBoundingBox();
  } else if (spec && spec.kind === 'drawer-lock') {
    // 2. Flip 180° around X: flat front lever rests solidly on PEI bed, 45° cone flare & keyed shaft print straight UP (0 supports!)
    g.rotateX(Math.PI);
    g.computeBoundingBox();
  } else if (
    spec &&
    spec.kind === 'roof' &&
    (spec.roofType === 'flat-lid' || spec.roofType === 'handle-lid')
  ) {
    // 3. Flip flat-top roofs UPSIDE-DOWN (-90° around X): 100% flat top gets Textured PEI finish & underside keyhole channels face UP (0 bridges, 0 supports!)
    g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
  } else if (
    spec &&
    (spec.kind === 'drawer-slide' ||
      spec.kind === 'drawer-rail-outer' ||
      spec.kind === 'slide-stopper' ||
      spec.kind === 'organizer-clasp' ||
      spec.kind === 'filament-drybox-clamp' ||
      spec.kind === 'skadis-hook' ||
      spec.kind === 'cable-spool-axle' ||
      spec.kind === 'filament-drybox-axle')
  ) {
    // 4. Rotate 90° around Y: rails & pill stopper lie FLAT on their broad side; spool axle stands upright on its flat base flange!
    g.rotateY(Math.PI / 2);
    g.computeBoundingBox();
  } else {
    // 5. Standard upright (+90° around X -> Three.js +Y up maps to slicer +Z up):
    //    - latch (BundKlikLaas lies 100% flat 22x21x3.4mm!), drawer-tray, base, Gridfinity bins/baseplates, open-top trays/cases, & textured roofs (Gridfinity/Bowl/Worktop/Bit-lid)
    g.rotateX(Math.PI / 2);
    g.computeBoundingBox();
  }

  const bb = g.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  g.translate(-cx, -cy, -bb.min.z);
  g.computeBoundingBox();
  g.computeVertexNormals();
  return g;
}
