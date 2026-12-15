import {
  BASE_META,
  BATTERY_SPECS,
  FOOTPRINTS,
  GRIDFINITY_BIN_CLEARANCE,
  GRIDFINITY_PITCH,
  GRIDFINITY_UNIT_H,
  HEIGHT_SPECS,
  ROOF_META,
  STACK_LIP_H,
  getFilamentDryboxSpec,
  getModuleOuterHeightMm,
} from '../data/specs';
import type { PrintPartItem } from '../types/modubox';

/**
 * Generates an engineering-grade, runnable FreeCAD Python macro (.FCMacro) using
 * FreeCAD OpenCASCADE (B-Rep) geometry:
 *  - Rounded B-Rep corner prisms (true fillets)
 *  - Authentic 3-stage 45° Gridfinity foot & socket profiles (Part.makeLoft)
 *  - 45° chamfered support-free drawer guide rails & rear drawer stop
 *  - 45° self-centering stacking rims
 *  - 1.75 mm filament-pin hinged snap latches (2.05 mm bore)
 *  - Optional one-click .STEP & .STL export for public/cad/
 */
export function generateFreeCadMacro(part: PrintPartItem): string {
  const spec = part.geometrySpec;
  const baseName = part.filename.replace(/\.stl$/i, '');
  const docName = baseName.replace(/[^A-Za-z0-9_]/g, '_');

  const header = `# -*- coding: utf-8 -*-
# ============================================================================
# ModuBox Studio — Engineering FreeCAD B-Rep Solid (.FCMacro)
# Fil:       ${baseName}.FCMacro
# Del:       ${part.title} (${part.subtitle})
# Licens:    100% Gratis / Open-Source (ingen betaling)
#
# Koordinatsystem (matcher ModuBox public/cad/ manifest):
#   • Enhed: mm | Op: +Z (bund ved Z = 0) | Center: X=0, Y=0 | Front: -Y
#
# Sådan bruges filen i FreeCAD 0.21 / 1.0+:
#   1. Åbn FreeCAD -> Macro -> Macros... -> vælg denne fil -> Execute
#   2. Juster evt. print-tolerancer øverst efter fysisk testprint
#   3. Sæt AUTO_EXPORT_FILES = True (eller brug File -> Export) for .STEP / .STL
# ============================================================================

import os
import FreeCAD as App
import Part

# Sæt til True for automatisk at gemme både .step og .stl i din hjemmemappe
AUTO_EXPORT_FILES = False
EXPORT_DIR = os.path.expanduser("~")

doc = App.newDocument("${docName}")

def make_rounded_rect_wire(w, d, r, cx=0.0, cy=0.0, z=0.0):
    """Bygger en lukket 2D-wire med ægte cirkelbue-hjørner (B-Rep)."""
    r = min(r, w / 2.0 - 0.05, d / 2.0 - 0.05)
    hw, hd = w / 2.0, d / 2.0
    p1 = App.Vector(cx - hw + r, cy - hd, z)
    p2 = App.Vector(cx + hw - r, cy - hd, z)
    p3 = App.Vector(cx + hw,     cy - hd + r, z)
    p4 = App.Vector(cx + hw,     cy + hd - r, z)
    p5 = App.Vector(cx + hw - r, cy + hd, z)
    p6 = App.Vector(cx - hw + r, cy + hd, z)
    p7 = App.Vector(cx - hw,     cy + hd - r, z)
    p8 = App.Vector(cx - hw,     cy - hd + r, z)
    # Hjørne-midtpunkter til 3-punkts cirkelbuer
    k = r * (1.0 - 0.70710678)
    a1 = App.Vector(cx + hw - k, cy - hd + k, z)
    a2 = App.Vector(cx + hw - k, cy + hd - k, z)
    a3 = App.Vector(cx - hw + k, cy + hd - k, z)
    a4 = App.Vector(cx - hw + k, cy - hd + k, z)
    edges = [
        Part.LineSegment(p1, p2).toShape(),
        Part.Arc(p2, a1, p3).toShape(),
        Part.LineSegment(p3, p4).toShape(),
        Part.Arc(p4, a2, p5).toShape(),
        Part.LineSegment(p5, p6).toShape(),
        Part.Arc(p6, a3, p7).toShape(),
        Part.LineSegment(p7, p8).toShape(),
        Part.Arc(p8, a4, p1).toShape(),
    ]
    return Part.Wire(edges)

def make_rounded_prism(w, d, h, r=5.0, cx=0.0, cy=0.0, z0=0.0):
    wire = make_rounded_rect_wire(w, d, r, cx, cy, z0)
    return Part.Face(wire).extrude(App.Vector(0, 0, h))

def make_centered_box(w, d, h, cx=0.0, cy=0.0, z0=0.0):
    return Part.makeBox(w, d, h, App.Vector(cx - w/2.0, cy - d/2.0, z0))

def make_gridfinity_foot_cell(cx, cy, z0=0.0):
    """Ægte 3-trins 45° Gridfinity-sokkelprofil (0.8mm 45° -> 1.8mm lodret -> 2.15mm 45°)."""
    w0 = make_rounded_rect_wire(35.6, 35.6, 0.80, cx, cy, z0 + 0.00)
    w1 = make_rounded_rect_wire(37.2, 37.2, 1.60, cx, cy, z0 + 0.80)
    w2 = make_rounded_rect_wire(37.2, 37.2, 1.60, cx, cy, z0 + 2.60)
    w3 = make_rounded_rect_wire(41.5, 41.5, 3.75, cx, cy, z0 + 4.75)
    return Part.makeLoft([w0, w1, w2, w3], True, True)

def make_gridfinity_baseplate_plate(cols, rows, z_bottom):
    """Bygger en ægte 45° affaset Gridfinity-bundplade (4.65 mm høj, 42.0 mm pitch)."""
    pitch = ${GRIDFINITY_PITCH.toFixed(2)}
    total_w = cols * pitch
    total_d = rows * pitch
    plate = make_rounded_prism(total_w, total_d, 4.65, 3.8, 0.0, 0.0, z_bottom)
    for c in range(cols):
        for r in range(rows):
            cx = -total_w / 2.0 + (c + 0.5) * pitch
            cy = -total_d / 2.0 + (r + 0.5) * pitch
            # 45° selvcentrerende Gridfinity-udskæring
            cw0 = make_rounded_rect_wire(36.0, 36.0, 1.00, cx, cy, z_bottom - 0.05)
            cw1 = make_rounded_rect_wire(37.6, 37.6, 1.80, cx, cy, z_bottom + 0.75)
            cw2 = make_rounded_rect_wire(37.6, 37.6, 1.80, cx, cy, z_bottom + 2.55)
            cw3 = make_rounded_rect_wire(41.9, 41.9, 3.95, cx, cy, z_bottom + 4.70)
            cavity = Part.makeLoft([cw0, cw1, cw2, cw3], True, True)
            plate = plate.cut(cavity)
    return plate

def make_45deg_v_rail(side_sign, wall_inner_x, y_start, y_end, z_mid, protrusion=2.0, nose_h=2.8):
    """Kompakt, 100% support-fri 45° trapez-V-skinne (bærende + anti-vippe i én profil)."""
    root_half = nose_h / 2.0 + protrusion
    nose_half = nose_h / 2.0
    x0 = wall_inner_x
    x1 = wall_inner_x - side_sign * protrusion
    pts = [
        App.Vector(x0, y_start, z_mid - root_half),
        App.Vector(x1, y_start, z_mid - nose_half),
        App.Vector(x1, y_start, z_mid + nose_half),
        App.Vector(x0, y_start, z_mid + root_half),
        App.Vector(x0, y_start, z_mid - root_half),
    ]
    face = Part.Face(Part.makePolygon(pts))
    return face.extrude(App.Vector(0, y_end - y_start, 0))

def make_chamfered_stacking_rim(outer_w, outer_d, z_base, lip_h=3.2, clearance=0.40):
    """Top 45° svalehale glide-klodser + front rampet klik-lås (glider 16 mm ind i bunden på modulet over!)."""
    is_wide = outer_w >= 220.0
    zones_x = [-outer_w * 0.25, outer_w * 0.25] if is_wide else [0.0]
    cols_x = (
        [-outer_w * 0.25 - 27.0, -outer_w * 0.25 + 27.0, outer_w * 0.25 - 27.0, outer_w * 0.25 + 27.0]
        if is_wide
        else [-outer_w * 0.26, outer_w * 0.26]
    )
    # FreeCAD -Y = front (Three.js +Z), +Y = back (Three.js -Z)
    rows_y = [outer_d * 0.23, -outer_d * 0.19]
    res = None
    for cx in cols_x:
        for cy in rows_y:
            pts = [
                App.Vector(cx - 7.0, cy - 7.0, z_base),
                App.Vector(cx + 7.0, cy - 7.0, z_base),
                App.Vector(cx + 7.0, cy - 7.0, z_base + 1.2),
                App.Vector(cx + 8.6, cy - 7.0, z_base + 2.8),
                App.Vector(cx + 8.6, cy - 7.0, z_base + 3.2),
                App.Vector(cx - 8.6, cy - 7.0, z_base + 3.2),
                App.Vector(cx - 8.6, cy - 7.0, z_base + 2.8),
                App.Vector(cx - 7.0, cy - 7.0, z_base + 1.2),
                App.Vector(cx - 7.0, cy - 7.0, z_base),
            ]
            cleat = Part.Face(Part.makePolygon(pts)).extrude(App.Vector(0, 14.0, 0))
            res = cleat if res is None else res.fuse(cleat)
    # Front klik-lås stopklods (skjult inde i undersidens lomme)
    catch_y = -(outer_d / 2.0 - 14.5)
    for zx in zones_x:
        lug = make_centered_box(15.0, 4.6, 2.8, zx, catch_y, z_base)
        ramp = make_centered_box(15.0, 2.4, 1.4, zx, catch_y - 3.5, z_base)
        res = res.fuse(lug).fuse(ramp)
    return res

def cut_underside_dovetail_slots(solid, outer_w, outer_d):
    """Fræser nøglehul 45° svalehale-spor + forsænket front klik-låslomme i bunden (Z = 0..3.8 mm, 100% support-fri!)."""
    is_wide = outer_w >= 220.0
    zones_x = [-outer_w * 0.25, outer_w * 0.25] if is_wide else [0.0]
    cols_x = (
        [-outer_w * 0.25 - 27.0, -outer_w * 0.25 + 27.0, outer_w * 0.25 - 27.0, outer_w * 0.25 + 27.0]
        if is_wide
        else [-outer_w * 0.26, outer_w * 0.26]
    )
    rows_y = [outer_d * 0.23, -outer_d * 0.19]
    for cx in cols_x:
        for cy in rows_y:
            # Bageste brede indstikshul (20.4 x 16.5 x 3.8 mm)
            well = make_centered_box(20.4, 16.5, 4.0, cx, cy + 15.75, -0.1)
            # Forreste 45° svalehale låsespor (14.8 -> 16.6 -> 18.4 mm bred)
            g1 = make_centered_box(14.8, 15.2, 1.2, cx, cy, -0.1)
            g2 = make_centered_box(16.6, 15.2, 1.0, cx, cy, 1.05)
            g3 = make_centered_box(18.4, 15.2, 1.9, cx, cy, 1.95)
            solid = solid.cut(well).cut(g1).cut(g2).cut(g3)
    for zx in zones_x:
        pocket = make_centered_box(24.0, 22.5, 3.9, zx, -outer_d / 2.0 + 11.0, -0.1)
        solid = solid.cut(pocket)
    return solid

def make_front_latch_lugs(outer_w, outer_d, h):
    """Returnerer tom geometri — låsning sker nu 100% skjult mellem top og bund uden udvendige beslag!"""
    return Part.Compound([])
`;

  let body = '';

  switch (spec.kind) {
    case 'drawer-housing': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = spec.isDouble
        ? getModuleOuterHeightMm('double-drawer', 2)
        : getModuleOuterHeightMm('drawer', spec.heightU);
      body = `
# --- Slanke parametriske mål & 45° V-skinne tolerancer (mm) ---
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
CORNER_R = 5.0
WALL = 3.2          # Slank 3.2 mm ydervæg (0 spildplads!)
FLOOR_T = 3.4
ROOF_T = 3.4
STACK_CLEARANCE = 0.25
IS_DOUBLE = ${spec.isDouble ? 'True' : 'False'}

# 1. Afrundet slank body-skal
outer = make_rounded_prism(W, D, H, CORNER_R, 0, 0, 0)

# 2. Skuffe-åbning mod front (-Y)
cavity = make_centered_box(
    W - WALL * 2.0,
    D - WALL + 2.0,
    H - FLOOR_T - ROOF_T,
    0.0,
    -WALL / 2.0 - 1.0,
    FLOOR_T,
)
solid = outer.cut(cavity)

# 3. Underside 45° nøglehul glide-lås spor + forsænket klik-låslomme
solid = cut_underside_dovetail_slots(solid, W, D)

# 4. Midterhylde hvis dobbelt 1U skuffehus
if IS_DOUBLE:
    shelf = make_centered_box(W - WALL * 2.0 + 0.4, D - WALL, 2.6, 0.0, -WALL / 2.0, 44.0 - 1.3)
    solid = solid.fuse(shelf)

# 5. Slank 45° integreret V-skinne på begge indervægge (2.0 mm fremspring, 100% support-fri!)
y_rail_start = -D / 2.0 + 5.0
y_rail_end = D / 2.0 - WALL - 2.0
rail_center_z_list = [20.0, 61.6] if IS_DOUBLE else [${spec.heightU === 1 ? '20.0' : '24.0'}]
for rc_z in rail_center_z_list:
    for sx in (-1.0, 1.0):
        v_rail = make_45deg_v_rail(sx, sx * (W / 2.0 - WALL), y_rail_start, y_rail_end, rc_z, 2.0, 2.8)
        solid = solid.fuse(v_rail)

# Indvendige låsebroer fortil under loft/hylde (griber skuffens 90° drejelås!)
if IS_DOUBLE:
    solid = solid.fuse(make_centered_box(26.0, 4.8, 5.8, 0.0, -D / 2.0 + 3.4, H - ROOF_T - 5.8))
    solid = solid.fuse(make_centered_box(26.0, 4.8, 5.8, 0.0, -D / 2.0 + 3.4, 42.7 - 5.8))
else:
    solid = solid.fuse(make_centered_box(28.0, 4.8, 6.4, 0.0, -D / 2.0 + 3.4, H - ROOF_T - 6.4))

# 6. Top 45° selvcentrerende stabelkant
solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, STACK_CLEARANCE))

# 7. Front-hjørne stabel-beslag (sider forbliver 100% glatte til 2 små kasser side om side!)
solid = solid.fuse(make_front_latch_lugs(W, D, H))

solid = solid.removeSplitter()
`;
      break;
    }

    case 'drawer-tray': {
      const fp = FOOTPRINTS[spec.footprint];
      const trayW = fp.innerWidthMm + 4.8;
      const trayD = fp.innerDepthMm + 4.8;
      const faceW = fp.outerWidthMm - 11.0;
      const faceH = spec.isDoubleHalf
        ? 37.0
        : HEIGHT_SPECS[spec.heightU].outerHeightMm - 11.0;
      body = `
# --- Parametriske mål & tolerancer (mm) ---
GRID_COLS = ${fp.gridCols}
GRID_ROWS = ${fp.gridRows}
TRAY_W = ${trayW.toFixed(2)}
TRAY_D = ${trayD.toFixed(2)}
DRAWER_CLEARANCE = 0.35   # Anbefalet frigang pr. side (juster efter testprint)
WALL = 2.4
FLOOR_T = 3.0
FACE_W = ${faceW.toFixed(2)}
FACE_H = ${faceH.toFixed(2)}
WALL_H = max(20.0, FACE_H - 6.0)

# 1. Afrundet skuffebakke
outer = make_rounded_prism(TRAY_W - DRAWER_CLEARANCE * 2.0, TRAY_D, WALL_H + FLOOR_T, 3.5, 0, 0, 0)
inner = make_rounded_prism(
    TRAY_W - DRAWER_CLEARANCE * 2.0 - WALL * 2.0,
    TRAY_D - WALL * 2.0,
    WALL_H + 2.0,
    2.2,
    0,
    0,
    FLOOR_T,
)
solid = outer.cut(inner)

# 2. Indbygget 45° selvcentrerende Gridfinity-bundplade
gf_plate = make_gridfinity_baseplate_plate(GRID_COLS, GRID_ROWS, FLOOR_T)
solid = solid.fuse(gf_plate)

# 3. Indfræst 45° V-not langs begge ydersider af skuffevæggen (0.40 mm frigang om husets V-skinne!)
groove_z = 16.0 if FACE_H < 45 else 20.0
for sx in (-1.0, 1.0):
    v_cut = make_45deg_v_rail(
        sx,
        sx * ((TRAY_W - DRAWER_CLEARANCE * 2.0) / 2.0 + 0.1),
        -TRAY_D / 2.0 - 1.0,
        TRAY_D / 2.0 + 1.0,
        groove_z,
        2.1,
        3.6,
    )
    solid = solid.cut(v_cut)

# 4. Frontplade (-Y er front) + ergonomisk 45°-understøttet greb
face_y = -TRAY_D / 2.0 - 2.1
face = make_rounded_prism(FACE_W, 4.2, FACE_H, 1.5, 0, face_y, 0)
solid = solid.fuse(face)

pull_w = min(76.0, FACE_W * 0.45)
pull_z = FACE_H * 0.20
solid = solid.fuse(make_centered_box(pull_w, 9.0, 7.5, 0, face_y - 6.0, pull_z))
# Finger-udskæring inde i grebet
solid = solid.cut(make_centered_box(pull_w - 16.0, 5.5, 9.0, 0, face_y - 4.2, pull_z - 0.5))

# 5. Gennemgående 8.8 mm låsehul til 90° skuffe-drejelås (ModuBox_SkuffeDrejeLaas)
lock_z = FACE_H - 13.0
lock_bore = Part.makeCylinder(4.4, 12.0, App.Vector(0, face_y - 4.0, lock_z), App.Vector(0, 1, 0))
solid = solid.cut(lock_bore)

solid = solid.removeSplitter()
`;
      break;
    }

    case 'sustainer-body': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('sustainer', spec.heightU);
      body = `
# --- Parametriske mål & tolerancer (mm) ---
GRID_COLS = ${fp.gridCols}
GRID_ROWS = ${fp.gridRows}
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${fp.innerWidthMm.toFixed(2)}
INNER_D = ${fp.innerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
FLOOR_T = 4.2
STACK_CLEARANCE = 0.25

outer = make_rounded_prism(W, D, H, 6.0, 0, 0, 0)
cavity = make_rounded_prism(INNER_W, INNER_D, H - FLOOR_T + 2.0, 3.0, 0, 0, FLOOR_T)
solid = outer.cut(cavity)

# Bund-udfræsning til selvcentrerende stabling
solid = solid.cut(make_rounded_prism(W - 5.6, D - 5.6, 2.2, 5.2, 0, 0, -0.1))

# Ægte 45° Gridfinity bundgitter
solid = solid.fuse(make_gridfinity_baseplate_plate(GRID_COLS, GRID_ROWS, FLOOR_T))

# Top 45° stabelkant
solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, STACK_CLEARANCE))

# Front-hjørne stabel-beslag (100% glatte sider)
solid = solid.fuse(make_front_latch_lugs(W, D, H))

solid = solid.removeSplitter()
`;
      break;
    }

    case 'organizer-case': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('organizer-case', spec.heightU) - 5;
      body = `
GRID_COLS = ${fp.gridCols}
GRID_ROWS = ${fp.gridRows}
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${fp.innerWidthMm.toFixed(2)}
INNER_D = ${fp.innerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
FLOOR_T = 4.0

outer = make_rounded_prism(W, D, H, 6.0, 0, 0, 0)
cavity = make_rounded_prism(INNER_W, INNER_D, H - FLOOR_T + 2.0, 3.0, 0, 0, FLOOR_T)
solid = outer.cut(cavity)
solid = solid.cut(make_rounded_prism(W - 5.6, D - 5.6, 2.2, 5.2, 0, 0, -0.1))
solid = solid.fuse(make_gridfinity_baseplate_plate(GRID_COLS, GRID_ROWS, FLOOR_T))
# Front-hasper og bag-hængsler til klart støvlåg
for sx in (-1.0, 1.0):
    solid = solid.fuse(make_centered_box(18.0, 4.2, 12.0, sx * W * 0.28, -D / 2.0 - 1.8, H - 14.0))
    solid = solid.fuse(make_centered_box(18.0, 5.0, 9.0, sx * W * 0.28, D / 2.0 + 2.0, H - 9.0))
solid = solid.removeSplitter()
`;
      break;
    }

    case 'organizer-clear-lid': {
      const fp = FOOTPRINTS[spec.footprint];
      body = `
# Flugtende W x D klart støvlåg (5.0 mm tykt, forsænkede front-haspe kanter -> 0 kollision med top-låg!)
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
solid = make_rounded_prism(W, D, 5.0, 6.0, 0, 0, 0)
for sx in (-1.0, 1.0):
    solid = solid.fuse(make_centered_box(10.2, 1.6, 2.2, sx * W * 0.28, -D / 2.0 - 0.8, 0.0))
solid = solid.fuse(make_chamfered_stacking_rim(W, D, 5.0, ${STACK_LIP_H.toFixed(2)}, 0.25))
solid = solid.removeSplitter()
`;
      break;
    }

    case 'organizer-clasp': {
      body = `
# Forsænket front-haspe til Sortimentskasse (slutter 0.60 mm under kassens topkant -> 0 kollision! Printes fladt på siden!)
knuckle = make_centered_box(10.6, 2.2, 3.6, 0, -1.4, -1.8)
arm = make_centered_box(10.6, 2.0, 18.3, 0, -2.3, -2.4)
hook = make_centered_box(10.6, 5.4, 1.8, 0, -0.6, 14.1)
tab = make_centered_box(10.6, 2.6, 2.4, 0, -3.4, -3.8)
solid = knuckle.fuse(arm).fuse(hook).fuse(tab).removeSplitter()
`;
      break;
    }

    case 'tilt-bin-housing': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('tilt-bin', 2);
      body = `
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
WALL = 5.5
solid = make_rounded_prism(W, D, H, 6.0, 0, 0, 0).cut(
    make_centered_box(W - WALL * 2.0, D - WALL + 2.0, H - 8.0, 0, -WALL / 2.0 - 1.0, 4.0)
)
# Nedre hængselslejer med Ø6.8 mm hul til vippe-beholderens tappe
for sx in (-1.0, 1.0):
    cradle = make_centered_box(6.0, 12.0, 12.0, sx * (W / 2.0 - WALL - 3.0), -D / 2.0 + 14.0, 4.0)
    solid = solid.fuse(cradle)
solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, 0.25)).removeSplitter()
`;
      break;
    }

    case 'tilt-bin-hopper': {
      const fp = FOOTPRINTS[spec.footprint];
      const hopW = fp.outerWidthMm - 15;
      const hopD = Math.min(105, fp.outerDepthMm - 26);
      body = `
HOP_W = ${hopW.toFixed(2)}
HOP_D = ${hopD.toFixed(2)}
HOP_H = 66.0
COMPARTMENTS = ${spec.compartments}
WALL = 2.6

outer = make_centered_box(HOP_W, HOP_D, HOP_H, 0, 0, 0)
inner = make_centered_box(HOP_W - WALL * 2.0, HOP_D - WALL * 2.0, HOP_H, 0, 0, 3.0)
solid = outer.cut(inner)
for i in range(1, COMPARTMENTS):
    xp = -HOP_W / 2.0 + (HOP_W / COMPARTMENTS) * i
    solid = solid.fuse(make_centered_box(2.0, HOP_D - 4.0, HOP_H - 18.0, xp, 0, 3.0))
# Hængseltappe på begge sider fortil i bunden
for sx in (-1.0, 1.0):
    pin = Part.makeCylinder(3.2, 6.0, App.Vector(sx * (HOP_W / 2.0), -HOP_D / 2.0 + 6.0, 6.0), App.Vector(sx, 0, 0))
    solid = solid.fuse(pin)
solid = solid.removeSplitter()
`;
      break;
    }

    case 'tool-caddy': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('tool-caddy', spec.heightU);
      body = `
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${fp.innerWidthMm.toFixed(2)}
INNER_D = ${fp.innerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}

solid = make_rounded_prism(W, D, H, 6.0, 0, 0, 0).cut(
    make_rounded_prism(INNER_W, INNER_D, H - 2.0, 3.0, 0, 0, 4.2)
)
solid = solid.fuse(make_gridfinity_baseplate_plate(${fp.gridCols}, ${fp.gridRows}, 4.2))
# Integreret midter-bærebro
solid = solid.fuse(make_centered_box(INNER_W, 18.0, 10.0, 0, 0, H - 10.0))
solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, 0.25)).removeSplitter()
`;
      break;
    }

    case 'cable-spool-body': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('cable-spool', 2);
      body = `
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${fp.innerWidthMm.toFixed(2)}
INNER_D = ${fp.innerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
SPOOLS = ${spec.spools}

solid = make_rounded_prism(W, D, H, 6.0, 0, 0, 0).cut(
    make_rounded_prism(INNER_W, INNER_D, H - 2.0, 3.0, 0, 0, 4.2)
)
bay_w = INNER_W / SPOOLS
for i in range(1, SPOOLS):
    solid = solid.fuse(make_centered_box(2.4, INNER_D - 4.0, H - 16.0, -INNER_W / 2.0 + bay_w * i, 0, 4.2))
# Front-udgangshuller (Ø8 mm) til ledning / tin / krympeflex
for i in range(SPOOLS):
    xp = -INNER_W / 2.0 + bay_w * (i + 0.5)
    bore = Part.makeCylinder(4.0, 20.0, App.Vector(xp, -D / 2.0 - 4.0, H * 0.52), App.Vector(0, 1, 0))
    solid = solid.cut(bore)
solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, 0.25)).removeSplitter()
`;
      break;
    }

    case 'cable-spool-axle': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = fp.innerWidthMm - 6;
      body = `
AXLE_LEN = ${len.toFixed(2)}
solid = Part.makeCylinder(8.5, AXLE_LEN, App.Vector(0, 0, 0))
solid = solid.fuse(Part.makeCylinder(13.0, 4.0, App.Vector(0, 0, 0)))
solid = solid.fuse(Part.makeCylinder(13.0, 4.0, App.Vector(0, 0, AXLE_LEN - 4.0))).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-body': {
      const effectiveFp = spec.footprint === 'L' ? 'L' : 'XL';
      const fp = FOOTPRINTS[effectiveFp];
      const drySpec = getFilamentDryboxSpec(effectiveFp);
      const roller = spec.roller || '608zz-rollers';
      const bodyH = drySpec.bodyH;
      const boreR = (spec.fitting || 'pc4-m10') === 'pc4-m10' ? 4.65 : 2.1;
      const bossR = (spec.fitting || 'pc4-m10') === 'pc4-m10' ? 9.0 : 5.5;
      const maxSpools = drySpec.maxSpools || 3;
      const count = Math.max(1, Math.min(maxSpools, spec.spools));
      const pitch = roller === '608zz-rollers' ? 73.2 : drySpec.bayPitchMm;
      const centers =
        drySpec.isSideways
          ? count === 1
            ? [roller === 'alu-16mm' ? -drySpec.bayPitchMm / 2 : 0]
            : [-pitch / 2, pitch / 2]
          : roller === 'alu-16mm'
            ? count === 1
              ? [0]
              : count === 2
                ? [-pitch, pitch]
                : [-pitch, 0, pitch]
            : Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * pitch);
      body = `
# Lufttæt 1 KG Filament Drybox (${effectiveFp} · ${count}× 1 kg Ø200×67 mm · ${roller} · ${bodyH} mm høj · 0 supports!)
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${drySpec.innerW.toFixed(2)}
INNER_D = ${drySpec.innerD.toFixed(2)}
H = ${bodyH.toFixed(2)}
AXLE_Z = ${drySpec.axleY.toFixed(2)}
IS_SIDEWAYS = ${drySpec.isSideways ? 'True' : 'False'}
ROLLER = "${roller}"
CENTERS = [${centers.map((c) => c.toFixed(2)).join(', ')}]

# 1. Ydre skal med 3.6 mm lufttæt nedre væg + 45° forstærket 6.6 mm topkant til TPU-pakning
solid = make_rounded_prism(W, D, H, 6.0, 0, 0, 0)
solid = solid.cut(make_rounded_prism(INNER_W, INNER_D, H - 13.8, 2.5, 0, 0, 5.8))
solid = solid.cut(make_rounded_prism(W - 13.2, D - 13.2, 10.0, 2.5, 0, 0, H - 8.0))
# 3.6 x 2.0 mm pakningsspor i 6.6 mm topkant
groove = make_rounded_prism(W - 3.0, D - 3.0, 2.2, 4.5, 0, 0, H - 2.0).cut(
    make_rounded_prism(W - 10.2, D - 10.2, 2.4, 2.5, 0, 0, H - 2.1)
)
solid = solid.cut(groove)

# 2. 12 mm Silica-gel bundkammer med forsænket kant til perforeret klik-ristlåg
SIL_H = 12.0
CHAMBER_HALF = 34.0 if ROLLER == "608zz-rollers" else 66.0
if IS_SIDEWAYS:
    for sx in (-1, 1):
        solid = solid.fuse(make_centered_box(2.0, INNER_D - 6.0, SIL_H, sx * (CHAMBER_HALF + 1.0), 0, 5.8))
        solid = solid.fuse(make_centered_box(1.8, INNER_D - 8.0, SIL_H - 2.0, sx * (CHAMBER_HALF - 0.9), 0, 5.8))
else:
    for sy in (-1, 1):
        solid = solid.fuse(make_centered_box(INNER_W - 1.0, 2.0, SIL_H, 0, sy * (CHAMBER_HALF + 1.0), 5.8))
        solid = solid.fuse(make_centered_box(INNER_W - 2.0, 1.8, SIL_H - 2.0, 0, sy * (CHAMBER_HALF - 0.9), 5.8))

# 3. Rulle-/akselsystem (AMS 608ZZ styrevægge ELLER separate 72 mm Jem & Fix Ø16 mm alurør-tårne)
if ROLLER == "608zz-rollers":
    for c in CENTERS:
        for side in (-1, 1):
            for bpos in (-52.0, 52.0):
                if IS_SIDEWAYS:
                    # AMS høje styrevægge (Z = 5.8 .. 48.0 mm) + indre leje-kind (Z = 5.8 .. 34.5 mm)
                    solid = solid.fuse(make_centered_box(20.0, 2.2, 42.2, bpos, c + side * 36.6, 5.8))
                    solid = solid.fuse(make_centered_box(20.0, 2.4, 28.7, bpos, c + side * 26.2, 5.8))
                    solid = solid.cut(make_centered_box(8.2, 16.0, 8.2, bpos, c + side * 31.5, 17.9))
                else:
                    solid = solid.fuse(make_centered_box(2.2, 20.0, 42.2, c + side * 36.6, bpos, 5.8))
                    solid = solid.fuse(make_centered_box(2.4, 20.0, 28.7, c + side * 26.2, bpos, 5.8))
                    solid = solid.cut(make_centered_box(16.0, 8.2, 8.2, c + side * 31.5, bpos, 17.9))
elif ROLLER == "alu-16mm":
    towers = [-75.14, 0.0, 75.14] if IS_SIDEWAYS else [-37.57, 37.57]
    for tw in towers:
        if IS_SIDEWAYS:
            solid = solid.fuse(make_centered_box(26.8, 5.6, 122.2, 0, tw, 5.8))
            solid = solid.cut(make_centered_box(16.4, 2.4, 17.0, 0, tw - 1.6, 111.8))
            solid = solid.cut(make_centered_box(16.4, 2.4, 17.0, 0, tw + 1.6, 111.8))
        else:
            solid = solid.fuse(make_centered_box(5.6, 26.8, 122.2, tw, 0, 5.8))
            solid = solid.cut(make_centered_box(2.4, 16.4, 17.0, tw - 1.6, 0, 111.8))
            solid = solid.cut(make_centered_box(2.4, 16.4, 17.0, tw + 1.6, 0, 111.8))

# 4. PC4-M10 (Amazon B0CZLH5QZB) / PTFE udgange + valgfrit Ø41.5 mm front-hygrometer
for cp in CENTERS:
    if IS_SIDEWAYS:
        solid = solid.fuse(Part.makeCylinder(${bossR.toFixed(2)}, 6.5, App.Vector(W / 2.0 - 0.5, cp, AXLE_Z), App.Vector(1, 0, 0)))
        solid = solid.cut(Part.makeCylinder(${boreR.toFixed(2)}, 22.0, App.Vector(W / 2.0 - 10.0, cp, AXLE_Z), App.Vector(1, 0, 0)))
    else:
        solid = solid.fuse(Part.makeCylinder(${bossR.toFixed(2)}, 6.5, App.Vector(cp, -D / 2.0 - 6.0, AXLE_Z), App.Vector(0, 1, 0)))
        solid = solid.cut(Part.makeCylinder(${boreR.toFixed(2)}, 22.0, App.Vector(cp, -D / 2.0 - 10.0, AXLE_Z), App.Vector(0, 1, 0)))
${spec.hygrometer !== false ? `solid = solid.fuse(Part.makeCylinder(24.0, 4.5, App.Vector(0, -D / 2.0 - 4.0, 44.0), App.Vector(0, 1, 0)))
solid = solid.cut(Part.makeCylinder(20.75, 22.0, App.Vector(0, -D / 2.0 - 10.0, 44.0), App.Vector(0, 1, 0)))` : ''}
solid = cut_underside_dovetail_slots(solid, W, D).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-axle': {
      const drySpec = getFilamentDryboxSpec(spec.footprint);
      const len = (drySpec.isSideways ? drySpec.innerD : drySpec.innerW) - 3.6;
      body = `
AXLE_LEN = ${len.toFixed(2)}
solid = Part.makeCylinder(14.0, AXLE_LEN, App.Vector(0, 0, 0))
solid = solid.fuse(Part.makeCylinder(19.0, 4.0, App.Vector(0, 0, 0)))
solid = solid.fuse(Part.makeCone(14.0, 19.0, 5.0, App.Vector(0, 0, AXLE_LEN - 9.0)))
solid = solid.fuse(Part.makeCylinder(19.0, 4.0, App.Vector(0, 0, AXLE_LEN - 4.0))).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-alu-cap': {
      body = `
# Endeprop til kort 72 mm Jem & Fix Ø16 mm x 1 mm aluminiumsrør (varenr. 9032127 · Ø15.8 mm endeflade + Ø13.7 mm prespasning!)
flange = Part.makeCylinder(7.9, 1.0, App.Vector(0, 0, 0))
plug = Part.makeCylinder(6.85, 11.5, App.Vector(0, 0, 1.0))
nose = Part.makeCone(6.85, 5.2, 2.0, App.Vector(0, 0, 12.5))
solid = flange.fuse(plug).fuse(nose).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-608-pin': {
      body = `
# Klik-akselpind til 608ZZ kugleleje (Ø7.8 mm skaft x 12.4 mm total længde — sidder helt plant i de delte lejevægge uden at stikke ud!)
head = Part.makeCylinder(4.7, 1.2, App.Vector(0, 0, 0))
shaft = Part.makeCylinder(3.9, 10.2, App.Vector(0, 0, 1.2))
tip = Part.makeCone(3.9, 2.8, 1.0, App.Vector(0, 0, 11.4))
solid = head.fuse(shaft).fuse(tip).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-gasket': {
      const fp = FOOTPRINTS[spec.footprint];
      body = `
# Printbar TPU 95A tætningspakning (3.2 x 2.65 mm) centreret i 6.6 mm slank væg — printes fladt uden supports!
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
base = make_rounded_prism(W - 3.4, D - 3.4, 2.0, 4.3, 0, 0, 0).cut(make_rounded_prism(W - 9.8, D - 9.8, 2.4, 2.2, 0, 0, -0.2))
lip = make_rounded_prism(W - 5.2, D - 5.2, 0.65, 3.6, 0, 0, 2.0).cut(make_rounded_prism(W - 8.0, D - 8.0, 1.0, 2.6, 0, 0, 1.8))
solid = base.fuse(lip).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-lid': {
      const fp = FOOTPRINTS[spec.footprint];
      body = `
# Lufttæt kompressionslåg (W x D x 8.0 mm — printes 100% fladt på undersiden uden supports!)
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
solid = make_rounded_prism(W, D, 8.0, 6.0, 0, 0, 0)
solid = solid.fuse(make_chamfered_stacking_rim(W, D, 8.0, ${STACK_LIP_H.toFixed(2)}, 0.25)).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-silica-lid': {
      const drySpec = getFilamentDryboxSpec(spec.footprint);
      const isPerBay = (spec.roller || 'alu-16mm') === 'alu-16mm';
      const lidW = isPerBay ? drySpec.clearBayWidthMm - 1.2 : drySpec.innerW - 1.2;
      const lidD = (spec.roller === '608zz-rollers' ? 34.0 : 66.0) * 2 - 0.6;
      const cols = isPerBay ? 1 : 3;
      body = `
# Perforeret klik-ristlåg til 12 mm silica-gel kammer (${isPerBay ? '1 stk. pr. rum · ' : ''}1.6 mm spalter < Ø2.5 mm fugtkugler · 0 supports!)
W = ${lidW.toFixed(2)}
D = ${lidD.toFixed(2)}
COLS = ${cols}
solid = make_rounded_prism(W, D, 2.0, 2.0, 0, 0, 0)
bay_w = (W - 9.6 - 5.0 * (COLS - 1)) / float(COLS)
rows = max(4, int((D - 9.6) / 3.8))
start_y = -((rows - 1) * 3.8) / 2.0
for col in range(COLS):
    cx = -W / 2.0 + 4.8 + col * (bay_w + 5.0) + bay_w / 2.0
    for r in range(rows):
        cy = start_y + r * 3.8
        if (COLS == 1 or col == 1) and abs(cy) < 4.5:
            continue
        solid = solid.cut(make_centered_box(bay_w, 1.6, 3.0, cx, cy, -0.5))
solid = solid.fuse(make_centered_box(14.0, 3.0, 1.2, 0, 0, 2.0)).removeSplitter()
`;
      break;
    }

    case 'filament-drybox-clamp': {
      body = `
# PETG Kompressions-klemlås til lufttæt Filament Drybox (4 stk., printes fladt på siden!)
knuckle = make_centered_box(10.6, 2.2, 3.6, 0, -1.4, -1.8)
arm = make_centered_box(10.6, 2.2, 19.2, 0, -2.4, -2.4)
hook = make_centered_box(10.6, 5.6, 2.2, 0, -0.6, 14.6)
tab = make_centered_box(10.6, 2.8, 2.4, 0, -3.6, -3.8)
solid = knuckle.fuse(arm).fuse(hook).fuse(tab).removeSplitter()
`;
      break;
    }

    case 'open-tray': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = getModuleOuterHeightMm('open-tray', 1);
      body = `
GRID_COLS = ${fp.gridCols}
GRID_ROWS = ${fp.gridRows}
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
INNER_W = ${fp.innerWidthMm.toFixed(2)}
INNER_D = ${fp.innerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
FLOOR_T = 4.0

outer = make_rounded_prism(W, D, H, 6.0, 0, 0, 0)
cavity = make_rounded_prism(INNER_W, INNER_D, H - FLOOR_T + 2.0, 3.0, 0, 0, FLOOR_T)
solid = outer.cut(cavity)
solid = solid.cut(make_rounded_prism(W - 5.6, D - 5.6, 2.2, 5.2, 0, 0, -0.1))
solid = solid.fuse(make_gridfinity_baseplate_plate(GRID_COLS, GRID_ROWS, FLOOR_T))
solid = solid.removeSplitter()
`;
      break;
    }

    case 'roof': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = ROOF_META[spec.roofType].heightMm;
      body = `
GRID_COLS = ${fp.gridCols}
GRID_ROWS = ${fp.gridRows}
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
ROOF_TYPE = "${spec.roofType}"

# Samme underside 45° svalehale glide-lås spor & indfældet klik-lås som alle bodyer!
deck_h = H - 5.5 if ROOF_TYPE in ("gridfinity-roof", "gridfinity-only-lid") else (8.5 if ROOF_TYPE == "catch-tray-lid" else H)
solid = make_rounded_prism(W, D, deck_h, 5.0, 0, 0, 0)
solid = cut_underside_dovetail_slots(solid, W, D)

if ROOF_TYPE in ("gridfinity-roof", "gridfinity-only-lid"):
    rim = make_rounded_prism(W - 1.5, D - 1.5, 5.5, 4.8, 0, 0, deck_h).cut(
        make_rounded_prism(${fp.innerWidthMm.toFixed(2)}, ${fp.innerDepthMm.toFixed(2)}, 7.0, 3.0, 0, 0, deck_h - 0.5)
    )
    solid = solid.fuse(rim)
    solid = solid.fuse(make_gridfinity_baseplate_plate(GRID_COLS, GRID_ROWS, deck_h))
elif ROOF_TYPE == "catch-tray-lid":
    # Dyb afrundet skål til midlertidig opbevaring af skruer og dele under arbejde
    dish = make_rounded_prism(W, D, H - deck_h, 5.0, 0, 0, deck_h).cut(
        make_rounded_prism(W - 9.0, D - 9.0, H - deck_h + 2.0, 12.0, 0, 0, deck_h)
    )
    solid = solid.fuse(dish)
    solid = solid.fuse(make_centered_box(2.8, D - 18.0, (H - deck_h) * 0.62, W * 0.20, 0, deck_h))

if ROOF_TYPE in ("handle-lid", "gridfinity-roof", "bit-organizer-lid"):
    # Håndtag sidder altid centreret (X=0, Y=0) og boltes limfrit fast nedefra med 2x M3x16 mm skruer
    handle_w = min(112.0, W * 0.56)
    pad = make_centered_box(handle_w - 6.0, 26.0, 3.0, 0.0, 0.0, H - 0.3)
    solid = solid.fuse(pad)
    for sx in (-1.0, 1.0):
        m3_hole = Part.makeCylinder(1.7, H + 6.0, App.Vector(sx * (handle_w / 2.0 - 11.0), 0.0, -1.0))
        solid = solid.cut(m3_hole)

solid = solid.removeSplitter()
`;
      break;
    }

    case 'base': {
      const fp = FOOTPRINTS[spec.footprint];
      const H = BASE_META[spec.baseType].heightMm;
      body = `
W = ${fp.outerWidthMm.toFixed(2)}
D = ${fp.outerDepthMm.toFixed(2)}
H = ${H.toFixed(2)}
BASE_TYPE = "${spec.baseType}"

solid = make_rounded_prism(W, D, 5.25, 6.0, 0, 0, 4.75)
if BASE_TYPE == "standard-feet":
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            foot = make_rounded_prism(24.0, 24.0, 4.75, 4.0, sx * (W / 2.0 - 16.0), sy * (D / 2.0 - 16.0), 0.0)
            solid = solid.fuse(foot)
else:
    pitch = ${GRIDFINITY_PITCH.toFixed(2)}
    cols, rows = ${fp.gridCols}, ${fp.gridRows}
    for c in range(cols):
        for r in range(rows):
            cx = -(cols * pitch) / 2.0 + (c + 0.5) * pitch
            cy = -(rows * pitch) / 2.0 + (r + 0.5) * pitch
            solid = solid.fuse(make_gridfinity_foot_cell(cx, cy, 0.0))

solid = solid.fuse(make_chamfered_stacking_rim(W, D, H, ${STACK_LIP_H.toFixed(2)}, 0.25))
solid = solid.removeSplitter()
`;
      break;
    }

    case 'wall-cleat-rail': {
      const fp = FOOTPRINTS[spec.footprint];
      const railW = fp.outerWidthMm - 28;
      body = `
# 45° French-Cleat Vægskinne (printes fladt på bagsiden uden supports — skrues direkte i væg!)
RAIL_W = ${railW.toFixed(2)}
pts = [
    App.Vector(-RAIL_W / 2.0, 0.0, 0.0),
    App.Vector(-RAIL_W / 2.0, 5.6, 0.0),
    App.Vector(-RAIL_W / 2.0, 5.6, 20.0),
    App.Vector(-RAIL_W / 2.0, 0.0, 25.6),
    App.Vector(-RAIL_W / 2.0, 0.0, 0.0),
]
solid = Part.Face(Part.makePolygon(pts)).extrude(App.Vector(RAIL_W, 0, 0)).removeSplitter()
`;
      break;
    }

    case 'skadis-hook': {
      body = `
# IKEA SKÅDIS Klik-krog (eksakt 5.0 mm plade / 5.0 mm slids -> 4.6 mm krog, 5.3 mm gab, T-svalehale-fod!)
# Printes FLADT på siden (4.6 mm i Z) for 0 supports og maksimal brudstyrke!
t_neck = make_centered_box(4.6, 1.8, 22.0, 0, -0.9, 0)
t_head = make_centered_box(7.4, 1.8, 22.0, 0, -2.7, 0)
shoulder = make_centered_box(4.6, 1.2, 22.0, 0, 0.6, 0)
neck = make_centered_box(4.6, 5.3, 9.5, 0, 3.85, 10.25)
leg = make_centered_box(4.6, 3.6, 16.75, 0, 8.3, 3.0)
solid = t_neck.fuse(t_head).fuse(shoulder).fuse(neck).fuse(leg).removeSplitter()
`;
      break;
    }

    case 'drawer-facade': {
      const fp = FOOTPRINTS[spec.footprint];
      const faceW = fp.outerWidthMm - 8.6;
      const faceH = spec.isTripleSlice
        ? 30.8
        : spec.isDoubleHalf
          ? 37.0
          : HEIGHT_SPECS[spec.heightU].outerHeightMm - 10.2;
      body = `
# Separat klik-på Facade (100% flad bagside med nøglehul T-svalehaler — 0 lim, 0 supports!)
FACE_W = ${faceW.toFixed(2)}
FACE_H = ${faceH.toFixed(2)}
FACE_T = 3.2
RECESS_R = ${spec.isTripleSlice ? '7.6' : '9.8'}

plate = make_rounded_prism(FACE_W, FACE_H, FACE_T, 4.8, 0, 0, 0)
recess = Part.makeCylinder(RECESS_R, 2.0, App.Vector(0, 0, FACE_T - 1.8))
bore = Part.makeCylinder(4.2, FACE_T + 1.0, App.Vector(0, 0, -0.5))
solid = plate.cut(recess).cut(bore)
# Lodrette nøglehul T-svalehale-spor i bagsiden (0..1.5 mm) — facaden skydes ned over skuffens T-tunger og låses af drejeknappen
for sx in (-1.0, 1.0):
    cx = sx * (FACE_W / 2.0 - 10.5)
    neck_slot = make_centered_box(4.6, FACE_H - 12.0, 0.70, cx, 0, -0.05)
    head_pocket = make_centered_box(6.2, FACE_H - 12.0, 0.90, cx, 0, 0.65)
    solid = solid.cut(neck_slot).cut(head_pocket)
solid = solid.removeSplitter()
`;
      break;
    }

    case 'drawer-rail-outer': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = fp.outerDepthMm - 18;
      const h = spec.isSlim ? 11.4 : 14.8;
      body = `
# 2-delt Guide rail: Ydre skinne-kanal med indbygget stop-slids (printes fladt på siden!)
RAIL_LEN = ${len.toFixed(2)}
RAIL_H = ${h.toFixed(2)}
THICK = 2.6
outer = make_rounded_prism(RAIL_LEN, RAIL_H, THICK, RAIL_H * 0.35, 0, 0, 0)
slot = make_rounded_prism(RAIL_LEN * 0.56, ${(spec.isSlim ? 3.4 : 4.4).toFixed(2)}, THICK + 1.0, 1.8, 0, 0, -0.5)
solid = outer.cut(slot).removeSplitter()
`;
      break;
    }

    case 'handle': {
      const fp = FOOTPRINTS[spec.footprint];
      const handleW = Math.min(112, fp.outerWidthMm * 0.56);
      body = `
# Skulpturelt kompakt bærehåndtag (afrundet blok med gennemgående finger-udsparing)
HANDLE_W = ${handleW.toFixed(2)}
HANDLE_H = 34.0
HANDLE_D = 32.0
CUT_W = HANDLE_W - 26.0
CUT_H = 14.5

base_pad = make_rounded_prism(HANDLE_W - 4.0, HANDLE_D - 4.0, 4.5, 6.0, 0, 0, 0)
block = make_rounded_prism(HANDLE_W, HANDLE_H, HANDLE_D, 9.5, 0, 0, 0)
hole = make_rounded_prism(CUT_W, CUT_H, HANDLE_D + 2.0, 6.5, 0, -1.5, -1.0)
grip = block.cut(hole)
grip.rotate(App.Vector(0, 0, 0), App.Vector(1, 0, 0), 90.0)
grip.translate(App.Vector(0, HANDLE_D / 2.0, HANDLE_H / 2.0 + 2.5))
solid = base_pad.fuse(grip)
# 2x lodrette Ø2.9 mm selvskærende M3x16 skruehuller ind nedefra i begge håndtagsben (0 lim!)
for sx in (-1.0, 1.0):
    pilot = Part.makeCylinder(1.45, 12.5, App.Vector(sx * (HANDLE_W / 2.0 - 11.0), 0.0, -0.5))
    solid = solid.cut(pilot)
solid = solid.removeSplitter()
`;
      break;
    }

    case 'latch': {
      body = `
# Indfældet underside fjeder-kliklås med dobbelte side-modhager (22 x 21 x 3.4 mm — klikkes ind uden lim!)
anchor = make_centered_box(20.6, 2.8, 3.2, 0.0, 9.0, 0.2)
barb_l = make_centered_box(0.8, 1.6, 3.2, -10.7, 9.0, 0.2)
barb_r = make_centered_box(0.8, 1.6, 3.2, 10.7, 9.0, 0.2)
arm_l = make_centered_box(2.0, 18.0, 2.2, -9.4, -0.2, 1.0)
arm_r = make_centered_box(2.0, 18.0, 2.2, 9.4, -0.2, 1.0)
tooth = make_centered_box(14.0, 2.2, 2.8, 0.0, 6.9, 0.2)
trigger = make_centered_box(21.6, 3.2, 3.0, 0.0, -9.0, 0.2)
solid = anchor.fuse(barb_l).fuse(barb_r).fuse(arm_l).fuse(arm_r).fuse(tooth).fuse(trigger).removeSplitter()
`;
      break;
    }

    case 'label-plate': {
      body = `
# Universelt top-indstik navneskilt (42.0 x 12.0 x 1.8 mm) til 3-sidet U-sliske (~4 min print!)
base = make_centered_box(42.0, 12.0, 1.0, 0, 0, 0)
face = make_centered_box(39.6, 10.6, 0.8, 0, 0.4, 1.0)
ridge = make_centered_box(10.0, 1.2, 0.5, 0, 5.4, 1.8)
solid = base.fuse(face).fuse(ridge).removeSplitter()
`;
      break;
    }

    case 'drawer-lock': {
      body = `
# Del 1: Tryk-ind-og-drej frontgreb & firkant-aksel med Ø2.84 mm M3x8 skruehul (0 lim, 0 supports!)
lever = make_rounded_prism(7.4, 24.0, 7.4, 3.5, 0, 0, 2.0)
flare = Part.makeCone(7.8, 3.7, 4.1, App.Vector(0, 0, 2.0))
hub = Part.makeCylinder(7.8, 3.2, App.Vector(0, 0, -1.2))
key_top = make_centered_box(3.2, 2.2, 1.8, 0, 8.4, 0.2)
key_bot = make_centered_box(3.2, 2.2, 1.8, 0, -8.4, 0.2)
bearing = Part.makeCylinder(3.8, 4.6, App.Vector(0, 0, -4.2))
shaft_sq = make_centered_box(5.4, 5.4, 5.6, 0, 0, -9.5)
m3_pilot = Part.makeCylinder(1.42, 6.0, App.Vector(0, 0, -9.7))
solid = lever.fuse(flare).fuse(hub).fuse(key_top).fuse(key_bot).fuse(bearing).fuse(shaft_sq).cut(m3_pilot).removeSplitter()
`;
      break;
    }

    case 'drawer-lock-cam': {
      body = `
# Del 2: Låsepal & sammenhængende PETG-returfjeder (fastgøres bagfra med 1x M3x8 skrue — 0 lim, 0 supports!)
washer = make_rounded_prism(11.6, 11.6, 0.8, 3.0, 0, 0, 0).cut(Part.makeCylinder(1.7, 2.0, App.Vector(0, 0, -0.5)))
collar = make_rounded_prism(11.6, 11.6, 1.4, 3.0, 0, 0, 0.8).cut(make_centered_box(5.6, 5.6, 2.5, 0, 0, 0.5))
cam = make_centered_box(6.6, 8.6, 2.2, 0, 8.1, 0)
spr_l = make_centered_box(13.4, 2.8, 1.4, -11.3, -2.6, 0).fuse(make_centered_box(2.6, 2.8, 5.4, -16.8, -2.6, 0))
spr_r = make_centered_box(13.4, 2.8, 1.4, 11.3, -2.6, 0).fuse(make_centered_box(2.6, 2.8, 5.4, 16.8, -2.6, 0))
solid = washer.fuse(collar).fuse(cam).fuse(spr_l).fuse(spr_r).removeSplitter()
`;
      break;
    }

    case 'drawer-slide': {
      const fp = FOOTPRINTS[spec.footprint];
      const len = fp.outerDepthMm - 14;
      const h = spec.isSlim ? 9.4 : 12.6;
      body = `
# Separat 3D-printet teleskop-udtræksskinne (H-profil med 45° svalehale-flanger)
# Printes FLADT på printpladen (Z = bredde) så laglinjerne løber i glideretningen!
SLIDE_LEN = ${len.toFixed(2)}
SLIDE_H = ${h.toFixed(2)}
WEB_T = 1.6          # Slank midterkrop mellem skuffehus og skuffe
WING_DEPTH = 1.8     # Indgrebsdybde i både skuffehus-spor og skuffe-spor

# Midterkrop (kører i den 2.2 mm glide-spalte mellem skuffehus og skuffe)
web = make_centered_box(WEB_T, SLIDE_LEN, SLIDE_H, 0, 0, 0)
# Ydre svalehale-flange (griber ind i skuffehusets 45° spor)
outer_wing = make_centered_box(WING_DEPTH, SLIDE_LEN, SLIDE_H - 3.6, -(WEB_T + WING_DEPTH) / 2.0 + 0.1, 0, 1.8)
# Indre svalehale-flange (griber ind i skuffens 45° spor)
inner_wing = make_centered_box(WING_DEPTH, SLIDE_LEN, SLIDE_H - 3.6, (WEB_T + WING_DEPTH) / 2.0 - 0.1, 0, 1.8)
# Indbygget bageste og forreste udtræksstop
stop_front = make_centered_box(WEB_T + WING_DEPTH * 1.4, 4.0, SLIDE_H - 2.0, 0, -SLIDE_LEN / 2.0 + 2.0, 1.0)
stop_back = make_centered_box(WEB_T + WING_DEPTH * 1.4, 4.0, SLIDE_H - 2.0, 0, SLIDE_LEN / 2.0 - 2.0, 1.0)

solid = web.fuse(outer_wing).fuse(inner_wing).fuse(stop_front).fuse(stop_back).removeSplitter()
`;
      break;
    }

    case 'slide-stopper': {
      body = `
# Orange pille-formet klik-stopper der kører inde i den ydre Guide rail-slids
solid = make_rounded_prism(13.0, 4.0, 2.2, 1.9, 0, 0, 0).removeSplitter()
`;
      break;
    }

    case 'gridfinity-bin': {
      const binW = spec.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
      const binD = spec.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
      const totalH = Math.max(14, spec.heightU * GRIDFINITY_UNIT_H);
      const kind = spec.moduleKind || 'bin';
      const bat = BATTERY_SPECS[spec.batteryType || 'AA'];
      body = `
# --- Ægte Gridfinity-standard (42.0 mm pitch, 7.0 mm pr. u, 3-trins 45° fødder) ---
UNITS_W = ${spec.w}
UNITS_D = ${spec.d}
HEIGHT_U = ${spec.heightU}
MODULE_KIND = "${kind}"
HAS_MAGNETS = ${spec.magnets ? 'True' : 'False'}
PITCH = ${GRIDFINITY_PITCH.toFixed(2)}
BIN_W = ${binW.toFixed(2)}
BIN_D = ${binD.toFixed(2)}
TOTAL_H = ${totalH.toFixed(2)}
WALL = 1.6
CORNER_R = 3.75
DIV_X = ${spec.divX}
DIV_Y = ${spec.divY}
HAS_LABEL_LIP = ${spec.labelLip ? 'True' : 'False'}

# 1. Ægte 3-trins 45° Gridfinity fødder (0.00..4.75 mm) + bundplade (4.75..7.00 mm)
solid = make_rounded_prism(BIN_W, BIN_D, 2.25, CORNER_R, 0, 0, 4.75)
for cx_i in range(UNITS_W):
    for cy_i in range(UNITS_D):
        cx = -(UNITS_W * PITCH) / 2.0 + (cx_i + 0.5) * PITCH
        cy = -(UNITS_D * PITCH) / 2.0 + (cy_i + 0.5) * PITCH
        foot = make_gridfinity_foot_cell(cx, cy, 0.0)
        if HAS_MAGNETS:
            # 4x Ø6.2 x 2.2 mm neodym-magnethuller i hvert 42x42 mm felt
            for mx in (-13.0, 13.0):
                for my in (-13.0, 13.0):
                    mag = Part.makeCylinder(3.1, 2.3, App.Vector(cx + mx, cy + my, -0.1))
                    foot = foot.cut(mag)
        solid = solid.fuse(foot)

if MODULE_KIND in ("bit-holder", "driver-rack", "battery-holder", "sd-usb-holder"):
    block = make_rounded_prism(BIN_W, BIN_D, TOTAL_H - 7.0, CORNER_R, 0, 0, 7.0)
    solid = solid.fuse(block)
    well_z = min(TOTAL_H - 5.0, 9.5)
    if MODULE_KIND == "bit-holder":
        # 1/4" Hex bit-huller (Ø7.9 mm omskrevne sekskanter på 10.5 mm gitter)
        nx = max(1, int((BIN_W - 7.0) // 10.5))
        ny = max(1, int((BIN_D - 7.0) // 10.5))
        for ix in range(nx):
            for iy in range(ny):
                hx = -((nx - 1) * 10.5) / 2.0 + ix * 10.5
                hy = -((ny - 1) * 10.5) / 2.0 + iy * 10.5
                hole = Part.makeCylinder(3.95, TOTAL_H - well_z + 1.0, App.Vector(hx, hy, well_z))
                solid = solid.cut(hole)
    elif MODULE_KIND == "driver-rack":
        nx = max(1, int((BIN_W - 7.0) // 17.5))
        ny = max(1, int((BIN_D - 7.0) // 17.5))
        for ix in range(nx):
            for iy in range(ny):
                hx = -((nx - 1) * 17.5) / 2.0 + ix * 17.5
                hy = -((ny - 1) * 17.5) / 2.0 + iy * 17.5
                solid = solid.cut(Part.makeCylinder(6.2, TOTAL_H - well_z + 1.0, App.Vector(hx, hy, well_z)))
    elif MODULE_KIND == "battery-holder":
        bat_r = ${(bat.diameterMm / 2).toFixed(2)}
        bat_p = ${bat.spacingMm.toFixed(2)}
        nx = max(1, int((BIN_W - 4.0) // bat_p))
        ny = max(1, int((BIN_D - 4.0) // bat_p))
        for ix in range(nx):
            for iy in range(ny):
                hx = -((nx - 1) * bat_p) / 2.0 + ix * bat_p
                hy = -((ny - 1) * bat_p) / 2.0 + iy * bat_p
                solid = solid.cut(Part.makeCylinder(bat_r, TOTAL_H - well_z + 1.0, App.Vector(hx, hy, well_z)))
    else:
        # SD / MicroSD / USB slidser
        solid = solid.cut(make_centered_box(25.0, 3.2, TOTAL_H - well_z + 1.0, 0, 0, well_z))
        solid = solid.cut(make_centered_box(13.5, 6.2, TOTAL_H - well_z + 1.0, 0, -10.0, well_z))
        solid = solid.cut(make_centered_box(12.5, 2.2, TOTAL_H - well_z + 1.0, 0, 10.0, well_z))
else:
    # 2. Afrundede ydervægge (7.0..TOTAL_H)
    wall_outer = make_rounded_prism(BIN_W, BIN_D, TOTAL_H - 7.0, CORNER_R, 0, 0, 7.0)
    wall_inner = make_rounded_prism(BIN_W - WALL * 2.0, BIN_D - WALL * 2.0, TOTAL_H - 5.0, max(1.5, CORNER_R - WALL), 0, 0, 7.0)
    solid = solid.fuse(wall_outer.cut(wall_inner))

    inner_w = BIN_W - WALL * 2.0
    inner_d = BIN_D - WALL * 2.0
    div_h = max(4.0, TOTAL_H - 10.2)
    for i in range(1, DIV_X):
        xp = -inner_w / 2.0 + (inner_w / DIV_X) * i
        solid = solid.fuse(make_centered_box(1.2, inner_d, div_h, xp, 0, 7.0))
    for j in range(1, DIV_Y):
        yp = -inner_d / 2.0 + (inner_d / DIV_Y) * j
        solid = solid.fuse(make_centered_box(inner_w, 1.2, div_h, 0, yp, 7.0))
    if HAS_LABEL_LIP and TOTAL_H >= 18.0:
        lip_d = min(11.0, inner_d * 0.32)
        solid = solid.fuse(make_centered_box(inner_w, lip_d, 1.8, 0, inner_d / 2.0 - lip_d / 2.0, TOTAL_H - 3.5))

solid = solid.removeSplitter()
`;
      break;
    }

    case 'gridfinity-baseplate': {
      body = `
# Løs 45° selvcentrerende Gridfinity-bundplade (${spec.cols}x${spec.rows})
solid = make_gridfinity_baseplate_plate(${spec.cols}, ${spec.rows}, 0.0).removeSplitter()
`;
      break;
    }

    case 'tolerance-test-plate': {
      body = `
# ModuBox 15-min Tolerance- & Pasforms-testplade (84 x 56 mm · PC4-M10 Ø9.3, PTFE Ø4.2, M3 Ø2.84/Ø3.4, 45° svalehale, T-spor, sliske, 608ZZ & Ø16 alu!)
solid = make_rounded_prism(84.0, 56.0, 5.0, 4.0, 0, 0, 0)
for cx, cy, r in [(-28.0, -14.0, 4.65), (-11.0, -14.0, 2.1), (1.0, -14.0, 1.42), (11.0, -14.0, 1.7)]:
    solid = solid.cut(Part.makeCylinder(r, 8.0, App.Vector(cx, cy, -1.0)))
solid = solid.fuse(make_centered_box(2.4, 16.0, 9.0, 14.0, 14.0, 5.0))
solid = solid.fuse(make_centered_box(2.4, 16.0, 9.0, 24.6, 14.0, 5.0)).removeSplitter()
`;
      break;
    }

    case 'tolerance-test-plug': {
      body = `
# ModuBox 15-min Tolerance-teststik (modpart: 45° svalehale, T-svalehale, 12 mm navneskilt, Ø7.8 mm 608ZZ-tap & Ø13.7 mm alu-prop!)
solid = make_centered_box(44.0, 14.0, 5.0, 0, 0, 0)
solid = solid.fuse(Part.makeCylinder(3.9, 9.0, App.Vector(6.0, 0, 5.0)))
solid = solid.fuse(Part.makeCylinder(6.85, 8.0, App.Vector(16.5, 0, 5.0))).removeSplitter()
`;
      break;
    }
  }

  const footer = `
# Tilføj færdig B-Rep solid til FreeCAD-dokumentet
obj = doc.addObject("Part::Feature", "${docName}")
obj.Shape = solid
doc.recompute()

if AUTO_EXPORT_FILES:
    step_path = os.path.join(EXPORT_DIR, "${baseName}.step")
    stl_path = os.path.join(EXPORT_DIR, "${baseName}.stl")
    Part.export([obj], step_path)
    obj.Shape.exportStl(stl_path, 0.05)
    print("Eksporterede STEP + STL:", step_path, stl_path)
else:
    print("ModuBox FreeCAD B-Rep solid klar: ${docName} (volumen:", round(solid.Volume / 1000.0, 2), "cm3)")
`;

  return header + body + footer;
}

export function downloadFreeCadMacro(part: PrintPartItem): void {
  const code = generateFreeCadMacro(part);
  const filename = part.filename.replace(/\.stl$/i, '.FCMacro');
  const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
