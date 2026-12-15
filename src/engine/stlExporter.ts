import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import JSZip from 'jszip';
import type { ModuBoxDesign, PrintPartItem } from '../types/modubox';
import { buildPartGeometry, orientForSlicerExport } from './geometryBuilder';
import { buildBom, formatDurationDa } from './bomEngine';
import { generateFreeCadMacro } from './freecadExporter';
import type { VerifiedCadEntry } from './cadLibrary';
import { getCurrentLang, type Lang } from '../i18n';
import { FOOTPRINTS, getFootprintMeta } from '../data/specs';

const exporter = new STLExporter();

/**
 * Converts an already slicer-oriented BufferGeometry directly into a binary STL ArrayBuffer.
 */
export function exportGeometryToBinaryStl(slicerGeom: THREE.BufferGeometry): ArrayBuffer {
  const mesh = new THREE.Mesh(slicerGeom);
  const dataView = exporter.parse(mesh, { binary: true }) as DataView;
  const out = new Uint8Array(dataView.byteLength);
  out.set(new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength));
  return out.buffer;
}

/**
 * Generates a binary STL ArrayBuffer for a single PrintPartItem (Z-up, grounded at Z=0).
 * If a verified FreeCAD STL exists in cadLibrary for this filename, returns its exact untouched bytes!
 */
export function generatePartStlBuffer(
  part: PrintPartItem,
  cadLibrary?: Record<string, VerifiedCadEntry>,
): ArrayBuffer {
  const verified = cadLibrary?.[part.filename];
  if (verified) {
    return verified.rawBuffer.slice(0);
  }

  const rawGeom = buildPartGeometry(part.geometrySpec);
  const slicerGeom = orientForSlicerExport(rawGeom, part.geometrySpec);
  rawGeom.dispose();

  const out = exportGeometryToBinaryStl(slicerGeom);
  slicerGeom.dispose();
  return out;
}

/**
 * Triggers a browser file download from a Blob.
 */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads a single STL file directly to the user's computer.
 */
export function downloadSinglePartStl(
  part: PrintPartItem,
  cadLibrary?: Record<string, VerifiedCadEntry>,
): void {
  const buffer = generatePartStlBuffer(part, cadLibrary);
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  triggerDownload(blob, part.filename);
}

/**
 * Generates a Danish plain-text PRINTPLAN.txt manifest to include inside the exported ZIP.
 */
function generatePrintPlanText(
  design: ModuBoxDesign,
  cadLibrary?: Record<string, VerifiedCadEntry>,
  lang?: Lang,
): string {
  const effectiveLang = lang ?? getCurrentLang();
  const isEn = effectiveLang === 'en';
  const bom = buildBom(design, effectiveLang);
  const fp = getFootprintMeta(design.footprint, effectiveLang);

  const lines: string[] = isEn
    ? [
        '====================================================================',
        'MODUBOX STUDIO — PRINT PLAN, BOM & FREECAD SOURCE (100% FREE)',
        '====================================================================',
        `Design Name:      ${design.name}`,
        `Size:             ${fp.label} (${fp.outerWidthMm} × ${fp.outerDepthMm} mm)`,
        `Total Height:     approx. ${bom.stackHeightMm} mm`,
        `Unique STL Files: ${bom.uniqueFiles} (+ ${bom.uniqueFiles} FreeCAD .FCMacro files)`,
        `Total Parts:      ${bom.totalParts} printed parts`,
        `Est. Filament:    ${bom.totalGrams} g (${(bom.totalGrams / 1000).toFixed(2)} × 1 kg spools)`,
        `Est. Print Time:  ${formatDurationDa(bom.totalMinutes, effectiveLang)}`,
        'License:          100% free and open (no paywalls)',
        '',
        '--------------------------------------------------------------------',
        'FILAMENT USAGE BY COLOR',
        '--------------------------------------------------------------------',
      ]
    : [
        '====================================================================',
        'MODUBOX STUDIO — PRINTPLAN, STYKLISTE & FREECAD KILDE (100% GRATIS)',
        '====================================================================',
        `Designnavn:       ${design.name}`,
        `Størrelse:        ${fp.label} (${fp.outerWidthMm} × ${fp.outerDepthMm} mm)`,
        `Samlet højde:     ca. ${bom.stackHeightMm} mm`,
        `Unikke STL-filer: ${bom.uniqueFiles} stk. (+ ${bom.uniqueFiles} FreeCAD .FCMacro filer)`,
        `Totalt antal:     ${bom.totalParts} printede dele`,
        `Est. filament:    ${bom.totalGrams} g (${(bom.totalGrams / 1000).toFixed(2)} ruller à 1 kg)`,
        `Est. printtid:    ${formatDurationDa(bom.totalMinutes, effectiveLang)}`,
        'Licens:           100% gratis og åben (ingen betaling)',
        '',
        '--------------------------------------------------------------------',
        'FILAMENTFORBRUG PR. FARVE',
        '--------------------------------------------------------------------',
      ];

  for (const f of bom.filamentByColor) {
    lines.push(
      `  • ${f.colorName.padEnd(18)} ${String(f.totalGrams).padStart(5)} g   (${f.partCount} ${isEn ? 'parts' : 'dele'})`,
    );
  }

  lines.push(
    '',
    '--------------------------------------------------------------------',
    isEn
      ? 'RECOMMENDED SLICER SETTINGS (Bambu Studio / PrusaSlicer / OrcaSlicer)'
      : 'ANBEFALEDE SLICER-INDSTILLINGER (Bambu Studio / PrusaSlicer / Orca)',
    '--------------------------------------------------------------------',
    ...(isEn
      ? [
          '  • All STL files are pre-oriented flat on the build plate (Z-up).',
          '  • Zero supports required on any part.',
          '  • Material: PLA / PLA+ / PETG (PETG recommended for locks, rails & handle).',
          '  • Layer height: 0.20 mm (0.16 mm for locks & nameplates).',
          '  • Walls: 3 walls for housings/drawers, 4 walls for handle & locks.',
          '  • Infill: 15% Gyroid (35–100% for handle and locking clips).',
          '',
          '--------------------------------------------------------------------',
          'COMPLETE FILE LIST (BILL OF MATERIALS)',
          '--------------------------------------------------------------------',
        ]
      : [
          '  • Alle STL-filer er allerede orienteret fladt på printpladen (Z-op).',
          '  • Ingen supports er nødvendige på nogen af delene.',
          '  • Materiale: PLA / PLA+ / PETG (PETG anbefales til låse og håndtag).',
          '  • Laghøjde: 0.20 mm (0.16 mm på låse og etiketplader).',
          '  • Vægge: 3 vægge på bodyer/skuffer, 4 vægge på håndtag og låse.',
          '  • Infill: 15% Gyroid (35-100% på håndtag og sidelåse).',
          '',
          '--------------------------------------------------------------------',
          'KOMPLET FILOVERSIGT (STYKLISTE)',
          '--------------------------------------------------------------------',
        ]),
  );

  for (const part of bom.parts) {
    const dims = `${part.dimensionsMm[0]}×${part.dimensionsMm[1]}×${part.dimensionsMm[2]} mm`;
    const cadEntry = cadLibrary?.[part.filename];
    const cadTag = cadEntry
      ? isEn
        ? `[VERIFIED FREECAD STL · ${cadEntry.version || 'v1'}]`
        : `[VERIFICERET FREECAD STL · ${cadEntry.version || 'v1'}]`
      : isEn
        ? '[Parametric preview + FreeCAD .FCMacro included]'
        : '[Parametrisk preview + FreeCAD .FCMacro medfølger]';
    lines.push(
      `[ ] ${String(part.quantity).padStart(2)}x  ${part.folder}/${part.filename}`,
      `         CAD:      ${cadTag}`,
      `         ${isEn ? 'Title:   ' : 'Titel:   '}${part.title} — ${part.subtitle}`,
      `         ${isEn ? 'Color:   ' : 'Farve:   '}${part.colorName} | ${isEn ? 'Dims: ' : 'Mål: '}${dims}`,
      `         ${isEn ? 'Estimate:' : 'Estimat: '} ${part.weightGramsPerUnit * part.quantity} g total (${part.weightGramsPerUnit} g/${isEn ? 'pc' : 'stk'}) · ${formatDurationDa(part.printMinutesPerUnit * part.quantity, effectiveLang)}`,
      `         ${isEn ? 'Used in: ' : 'Bruges:  '}${part.usedIn.join(', ')}`,
      `         Slicer:   ${part.recommendedSettings}`,
      '',
    );
  }

  lines.push(
    '--------------------------------------------------------------------',
    isEn
      ? 'DISCLAIMER (PRINT & USE AT YOUR OWN RISK)'
      : 'ANSVARSFRASKRIVELSE (PRINT & BRUG PÅ EGET ANSVAR)',
    '--------------------------------------------------------------------',
    ...(isEn
      ? [
          '  All STL, 3MF and FreeCAD files are provided "AS IS" under the MIT License',
          '  without warranty of any kind. Always verify layer previews in your slicer',
          '  before printing. The author assumes no liability for failed prints,',
          '  filament usage, printer damage, load capacity, or any other damages.',
        ]
      : [
          '  Alle STL-, 3MF- og FreeCAD-filer leveres "som de er" (MIT-licens) uden',
          '  garanti. Kontroller altid lag-preview i din slicer inden print. Der',
          '  patages intet ansvar for fejlprint, spildt filament, printerskader,',
          '  baereevne eller ovrige skader pa udstyr, personer eller ejendom.',
        ]),
    '',
  );

  return lines.join('\n');
}

/**
 * Exports all unique STL files + PRINTPLAN.txt into one organized .zip archive and triggers download.
 */
export async function downloadCompleteZip(
  design: ModuBoxDesign,
  onProgress?: (current: number, total: number, currentFile: string) => void,
  cadLibrary?: Record<string, VerifiedCadEntry>,
): Promise<void> {
  const bom = buildBom(design);
  const zip = new JSZip();

  zip.file('PRINTPLAN.txt', generatePrintPlanText(design, cadLibrary));
  zip.file('design-backup.json', JSON.stringify(design, null, 2));

  const total = bom.parts.length;
  for (let i = 0; i < total; i++) {
    const part = bom.parts[i];
    onProgress?.(i + 1, total, part.filename);
    // Yield to browser paint loop so progress bar updates smoothly
    await new Promise((resolve) => setTimeout(resolve, 10));
    const stlBuffer = generatePartStlBuffer(part, cadLibrary);
    zip.file(`${part.folder}/${part.filename}`, stlBuffer);
    const fcMacro = generateFreeCadMacro(part);
    const fcName = part.filename.replace(/\.stl$/i, '.FCMacro');
    zip.file(`04_FreeCAD_CAD/${fcName}`, fcMacro);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const safeName = design.name
    .toLowerCase()
    .replace(/[^a-z0-9æøå]+/gi, '-')
    .replace(/(^-|-$)/g, '');
  triggerDownload(zipBlob, `ModuBox_${design.footprint}_${safeName || 'design'}_STL.zip`);
}
