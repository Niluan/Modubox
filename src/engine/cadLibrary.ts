import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

export interface VerifiedCadEntry {
  filename: string;
  source: 'public-library' | 'user-upload';
  /** Exact untouched binary/ASCII STL bytes from FreeCAD for zero-loss export */
  rawBuffer: ArrayBuffer;
  /** Parsed & Y-up oriented BufferGeometry ready for Three.js viewport rendering */
  viewportGeometry: THREE.BufferGeometry;
  version?: string;
  testedOn?: string;
  notes?: string;
  sizeBytes: number;
}

interface CadManifestFileMeta {
  path: string;
  freecadSource?: string;
  version?: string;
  testedOn?: string;
  notes?: string;
}

interface CadManifest {
  version: string;
  files: Record<string, CadManifestFileMeta>;
}

const stlLoader = new STLLoader();

/**
 * Parses raw FreeCAD STL bytes (Z-up, front = -Y) into a Three.js BufferGeometry
 * oriented cleanly in Three.js Y-up space (bottom at Y=0, centered on X/Z, front = +Z).
 */
export function parseFreeCadStlForViewport(buffer: ArrayBuffer): THREE.BufferGeometry {
  const geom = stlLoader.parse(buffer);
  // Rotate -90 deg around X: FreeCAD +Z (up) -> Three.js +Y (up), FreeCAD -Y (front) -> Three.js +Z (front)!
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  // Ground bottom cleanly on Y = 0 and center X/Z
  geom.translate(-cx, -bb.min.y, -cz);
  geom.computeBoundingBox();
  geom.computeVertexNormals();
  return geom;
}

/**
 * Loads any pre-bundled verified FreeCAD STL files listed in /cad/manifest.json.
 */
export async function loadPublicCadLibrary(): Promise<Record<string, VerifiedCadEntry>> {
  const result: Record<string, VerifiedCadEntry> = {};
  try {
    const res = await fetch('./cad/manifest.json', { cache: 'no-store' });
    if (!res.ok) return result;
    const manifest = (await res.json()) as CadManifest;
    if (!manifest || !manifest.files) return result;

    const entries = Object.entries(manifest.files);
    await Promise.all(
      entries.map(async ([filename, meta]) => {
        try {
          const stlRes = await fetch(meta.path);
          if (!stlRes.ok) return;
          const rawBuffer = await stlRes.arrayBuffer();
          const viewportGeometry = parseFreeCadStlForViewport(rawBuffer);
          result[filename] = {
            filename,
            source: 'public-library',
            rawBuffer,
            viewportGeometry,
            version: meta.version || 'v1.0',
            testedOn: meta.testedOn || 'FreeCAD verificeret',
            notes: meta.notes,
            sizeBytes: rawBuffer.byteLength,
          };
        } catch {
          // Skip missing/invalid individual CAD files gracefully
        }
      }),
    );
  } catch {
    // No manifest available — fine, fallback to parametric geometry
  }
  return result;
}

/**
 * Loads a user-selected/dropped FreeCAD .STL file in the browser for immediate
 * 3D viewport preview and untouched export in the print plan / ZIP.
 */
export async function loadUserCadFile(
  file: File,
  targetFilename?: string,
): Promise<VerifiedCadEntry> {
  const rawBuffer = await file.arrayBuffer();
  const viewportGeometry = parseFreeCadStlForViewport(rawBuffer);
  return {
    filename: targetFilename || file.name,
    source: 'user-upload',
    rawBuffer,
    viewportGeometry,
    version: 'Lokal FreeCAD STL',
    testedOn: `Indlæst: ${file.name}`,
    sizeBytes: rawBuffer.byteLength,
  };
}
