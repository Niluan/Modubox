import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BATTERY_SPECS,
  GRIDFINITY_BIN_CLEARANCE,
  GRIDFINITY_PITCH,
  GRIDFINITY_UNIT_H,
} from '../data/specs';
import {
  buildGridfinityBaseplateGeometry,
  buildGridfinityBinGeometry,
} from '../engine/geometryBuilder';
import { getCurrentLang, type Lang } from '../i18n';
import type { GridfinityBin, GridfinityModuleKind } from '../types/modubox';

/**
 * Computes exact real-world capacity / hole count matching buildGridfinityBinGeometry.
 */
export function getGridfinityCapacityLabel(bin: GridfinityBin, lang?: Lang): string | null {
  const isEn = (lang ?? getCurrentLang()) === 'en';
  const kind = bin.kind || 'bin';
  const binW = bin.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
  const binD = bin.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
  const usableW = binW - 7.0;
  const usableD = binD - 7.0;

  if (kind === 'bit-holder') {
    const nx = Math.max(1, Math.floor(usableW / 10.5));
    const ny = Math.max(1, Math.floor(usableD / 10.5));
    return isEn
      ? `${nx * ny}× 1/4" hex bits (${nx}×${ny})`
      : `${nx * ny} stk. 1/4" hex bits (${nx}×${ny})`;
  }
  if (kind === 'driver-rack') {
    const nx = Math.max(1, Math.floor(usableW / 17.5));
    const ny = Math.max(1, Math.floor(usableD / 17.5));
    return isEn
      ? `${nx * ny}× Ø12 mm drills/drivers (${nx}×${ny})`
      : `${nx * ny} stk. Ø12 mm bor/skruetrækkere (${nx}×${ny})`;
  }
  if (kind === 'battery-holder') {
    const bat = BATTERY_SPECS[bin.batteryType || 'AA'];
    const nx = Math.max(1, Math.floor((binW - 4.0) / bat.spacingMm));
    const ny = Math.max(1, Math.floor((binD - 4.0) / bat.spacingMm));
    const batLabel = isEn ? bat.label.replace(',', '.') : bat.label;
    return isEn
      ? `${nx * ny}× ${batLabel} batteries (${nx}×${ny})`
      : `${nx * ny} stk. ${bat.label} batterier (${nx}×${ny})`;
  }
  if (kind === 'sd-usb-holder') {
    return isEn ? 'SD + MicroSD + USB-A slots' : 'SD + MicroSD + USB-A slidser';
  }
  if (kind === 'caliper-tray') {
    return isEn
      ? `${Math.max(2, bin.w)} U-cradle support ribs`
      : `${Math.max(2, bin.w)} U-vugge støtte-ribber`;
  }
  if (kind === 'parts-cup') {
    return isEn ? 'Open scoop front + finger scoop' : 'Åben plukke-front + fingerskål';
  }
  if (bin.divX > 1 || bin.divY > 1) {
    return isEn
      ? `${bin.divX * bin.divY} compartments (${bin.divX}×${bin.divY})`
      : `${bin.divX * bin.divY} rum (${bin.divX}×${bin.divY})`;
  }
  return null;
}

/**
 * Crisp 32x32 CAD schematic icon for each of the 7 Gridfinity module types in the selector cards.
 */
export const GridfinityTypeIcon: React.FC<{
  kind: GridfinityModuleKind;
  active?: boolean;
}> = ({ kind, active }) => {
  const stroke = active ? '#ffffff' : '#44403c';
  const fillSoft = active ? 'rgba(255,255,255,0.22)' : 'rgba(234,88,12,0.12)';
  const accent = active ? '#fed7aa' : '#ea580c';

  return (
    <svg viewBox="0 0 36 36" className="h-7 w-7 shrink-0" fill="none">
      <rect
        x="3"
        y="3"
        width="30"
        height="30"
        rx="5"
        stroke={stroke}
        strokeWidth="2"
        fill={fillSoft}
      />
      {kind === 'bin' && (
        <>
          <rect x="7" y="7" width="22" height="22" rx="2.5" stroke={stroke} strokeWidth="1.5" />
          <line x1="18" y1="7" x2="18" y2="29" stroke={accent} strokeWidth="1.6" />
          <path d="M7 24 Q18 27 29 24" stroke={stroke} strokeWidth="1.2" opacity="0.7" />
        </>
      )}
      {kind === 'bit-holder' &&
        [11, 18, 25].flatMap((cx) =>
          [11, 18, 25].map((cy) => (
            <polygon
              key={`${cx}-${cy}`}
              points={`${cx},${cy - 2.6} ${cx + 2.3},${cy - 1.3} ${cx + 2.3},${cy + 1.3} ${cx},${cy + 2.6} ${cx - 2.3},${cy + 1.3} ${cx - 2.3},${cy - 1.3}`}
              fill={accent}
              stroke={stroke}
              strokeWidth="0.8"
            />
          )),
        )}
      {kind === 'driver-rack' &&
        [12, 24].flatMap((cx) =>
          [12, 24].map((cy) => (
            <circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r="3.8"
              fill={accent}
              stroke={stroke}
              strokeWidth="1.3"
            />
          )),
        )}
      {kind === 'battery-holder' &&
        [11.5, 18, 24.5].flatMap((cx) =>
          [13, 23].map((cy) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r="2.7" stroke={stroke} strokeWidth="1.3" fill={accent} />
              <circle cx={cx} cy={cy} r="0.9" fill={stroke} />
            </g>
          )),
        )}
      {kind === 'sd-usb-holder' && (
        <>
          <rect x="8" y="8" width="20" height="4.5" rx="1.5" fill={accent} stroke={stroke} strokeWidth="1.1" />
          <rect x="10" y="16" width="16" height="3.2" rx="1" fill={stroke} />
          <rect x="12" y="23" width="12" height="4.5" rx="1.2" fill={accent} stroke={stroke} strokeWidth="1.1" />
        </>
      )}
      {kind === 'caliper-tray' && (
        <>
          <line x1="11" y1="6" x2="11" y2="30" stroke={accent} strokeWidth="2.4" />
          <line x1="25" y1="6" x2="25" y2="30" stroke={accent} strokeWidth="2.4" />
          <rect x="9" y="14" width="18" height="8" rx="2" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
        </>
      )}
      {kind === 'parts-cup' && (
        <>
          <path d="M7 9 V27 H29 V9" stroke={stroke} strokeWidth="1.8" />
          <path d="M7 22 Q18 30 29 22" fill={accent} opacity="0.5" />
          <path d="M7 10 H12 M24 10 H29" stroke={accent} strokeWidth="2.2" />
        </>
      )}
    </svg>
  );
};

/**
 * Top-down CAD pattern rendered INSIDE every placed Gridfinity tile on the 2D layout board,
 * so you immediately see hex sockets, battery holes, dividers, SD slots, U-ribs, scoop & label shelf!
 */
export const GridfinityTileGraphic: React.FC<{ bin: GridfinityBin }> = ({ bin }) => {
  const kind = bin.kind || 'bin';
  const vbW = bin.w * 100;
  const vbH = bin.d * 100;
  const binW = bin.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
  const binD = bin.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
      fill="none"
    >
      {/* Inner rim outline */}
      <rect
        x="8"
        y="8"
        width={vbW - 16}
        height={vbH - 16}
        rx="10"
        stroke="white"
        strokeWidth="2.5"
      />

      {/* 1. Standard Bin: dividers, top label shelf & bottom scoop */}
      {kind === 'bin' && (
        <>
          {bin.labelLip && (
            <rect
              x="12"
              y="12"
              width={vbW - 24}
              height={Math.min(26, vbH * 0.24)}
              rx="4"
              fill="white"
              fillOpacity="0.35"
              stroke="white"
              strokeWidth="1.6"
            />
          )}
          {Array.from({ length: Math.max(0, bin.divX - 1) }).map((_, i) => {
            const x = 8 + ((vbW - 16) / bin.divX) * (i + 1);
            return (
              <line
                key={`dx-${i}`}
                x1={x}
                y1="10"
                x2={x}
                y2={vbH - 10}
                stroke="white"
                strokeWidth="3"
              />
            );
          })}
          {Array.from({ length: Math.max(0, bin.divY - 1) }).map((_, j) => {
            const y = 8 + ((vbH - 16) / bin.divY) * (j + 1);
            return (
              <line
                key={`dy-${j}`}
                x1="10"
                y1={y}
                x2={vbW - 10}
                y2={y}
                stroke="white"
                strokeWidth="3"
              />
            );
          })}
          {bin.scoop && (
            <path
              d={`M 12 ${vbH - 12} Q ${vbW / 2} ${vbH - 34} ${vbW - 12} ${vbH - 12}`}
              fill="white"
              fillOpacity="0.28"
            />
          )}
        </>
      )}

      {/* 2. Bit-holder: authentic hexagonal socket grid */}
      {kind === 'bit-holder' &&
        (() => {
          const nx = Math.max(1, Math.min(8, Math.floor((binW - 7) / 10.5)));
          const ny = Math.max(1, Math.min(8, Math.floor((binD - 7) / 10.5)));
          const padX = 18;
          const padY = 22;
          const stepX = nx > 1 ? (vbW - padX * 2) / (nx - 1) : 0;
          const stepY = ny > 1 ? (vbH - padY * 2) / (ny - 1) : 0;
          const r = Math.min(11, Math.max(5.5, Math.min(vbW / (nx * 3.1), vbH / (ny * 3.1))));
          const els: React.ReactNode[] = [];
          for (let ix = 0; ix < nx; ix++) {
            for (let iy = 0; iy < ny; iy++) {
              const cx = nx > 1 ? padX + ix * stepX : vbW / 2;
              const cy = ny > 1 ? padY + iy * stepY : vbH / 2;
              const pts = Array.from({ length: 6 })
                .map((_, k) => {
                  const a = (Math.PI / 3) * k - Math.PI / 6;
                  return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
                })
                .join(' ');
              els.push(
                <polygon
                  key={`${ix}-${iy}`}
                  points={pts}
                  fill="black"
                  fillOpacity="0.45"
                  stroke="white"
                  strokeWidth="1.6"
                />,
              );
            }
          }
          return els;
        })()}

      {/* 3. Driver / Drill rack: larger circular bores */}
      {kind === 'driver-rack' &&
        (() => {
          const nx = Math.max(1, Math.min(6, Math.floor((binW - 7) / 17.5)));
          const ny = Math.max(1, Math.min(6, Math.floor((binD - 7) / 17.5)));
          const padX = 24;
          const padY = 26;
          const stepX = nx > 1 ? (vbW - padX * 2) / (nx - 1) : 0;
          const stepY = ny > 1 ? (vbH - padY * 2) / (ny - 1) : 0;
          const r = Math.min(16, Math.max(8, Math.min(vbW / (nx * 3.2), vbH / (ny * 3.2))));
          const els: React.ReactNode[] = [];
          for (let ix = 0; ix < nx; ix++) {
            for (let iy = 0; iy < ny; iy++) {
              const cx = nx > 1 ? padX + ix * stepX : vbW / 2;
              const cy = ny > 1 ? padY + iy * stepY : vbH / 2;
              els.push(
                <circle
                  key={`${ix}-${iy}`}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="black"
                  fillOpacity="0.45"
                  stroke="white"
                  strokeWidth="2"
                />,
              );
            }
          }
          return els;
        })()}

      {/* 4. Battery holder: circular cells with center (+) cap dot */}
      {kind === 'battery-holder' &&
        (() => {
          const bat = BATTERY_SPECS[bin.batteryType || 'AA'];
          const nx = Math.max(1, Math.min(7, Math.floor((binW - 4) / bat.spacingMm)));
          const ny = Math.max(1, Math.min(7, Math.floor((binD - 4) / bat.spacingMm)));
          const padX = 20;
          const padY = 24;
          const stepX = nx > 1 ? (vbW - padX * 2) / (nx - 1) : 0;
          const stepY = ny > 1 ? (vbH - padY * 2) / (ny - 1) : 0;
          const r = Math.min(15, Math.max(7, Math.min(vbW / (nx * 3.0), vbH / (ny * 3.0))));
          const els: React.ReactNode[] = [];
          for (let ix = 0; ix < nx; ix++) {
            for (let iy = 0; iy < ny; iy++) {
              const cx = nx > 1 ? padX + ix * stepX : vbW / 2;
              const cy = ny > 1 ? padY + iy * stepY : vbH / 2;
              els.push(
                <g key={`${ix}-${iy}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="black"
                    fillOpacity="0.4"
                    stroke="white"
                    strokeWidth="2"
                  />
                  <circle cx={cx} cy={cy} r={r * 0.28} fill="white" />
                </g>,
              );
            }
          }
          return els;
        })()}

      {/* 5. SD / MicroSD / USB slots */}
      {kind === 'sd-usb-holder' && (
        <>
          <rect x={vbW * 0.16} y={vbH * 0.24} width={vbW * 0.68} height={14} rx="4" fill="black" fillOpacity="0.5" stroke="white" strokeWidth="1.8" />
          <rect x={vbW * 0.22} y={vbH * 0.46} width={vbW * 0.56} height={9} rx="3" fill="black" fillOpacity="0.5" stroke="white" strokeWidth="1.6" />
          <rect x={vbW * 0.26} y={vbH * 0.64} width={vbW * 0.48} height={15} rx="4" fill="black" fillOpacity="0.5" stroke="white" strokeWidth="1.8" />
        </>
      )}

      {/* 6. Caliper / Tool cradle ribs */}
      {kind === 'caliper-tray' &&
        Array.from({ length: Math.max(2, bin.w) }).map((_, i) => {
          const x = 14 + ((vbW - 28) / Math.max(2, bin.w)) * (i + 0.5);
          return (
            <g key={i}>
              <line x1={x} y1="12" x2={x} y2={vbH - 12} stroke="white" strokeWidth="4" />
              <rect
                x={x - 6}
                y={vbH * 0.34}
                width="12"
                height={vbH * 0.32}
                rx="3"
                fill="black"
                fillOpacity="0.35"
                stroke="white"
                strokeWidth="1.6"
              />
            </g>
          );
        })}

      {/* 7. Parts cup: open front cut-away + curved scoop */}
      {kind === 'parts-cup' && (
        <>
          <path
            d={`M 16 ${vbH - 10} Q ${vbW / 2} ${vbH - 46} ${vbW - 16} ${vbH - 10}`}
            fill="white"
            fillOpacity="0.35"
            stroke="white"
            strokeWidth="2"
          />
          <rect
            x={vbW * 0.22}
            y={vbH - 14}
            width={vbW * 0.56}
            height="10"
            rx="3"
            fill="black"
            fillOpacity="0.4"
          />
        </>
      )}
    </svg>
  );
};

/**
 * Live interactive Three.js 3D preview of the currently selected Gridfinity bin
 * using the EXACT buildGridfinityBinGeometry() exported to STL!
 */
export const GridfinityMiniPreview3D: React.FC<{ bin: GridfinityBin }> = ({ bin }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(200, host.clientWidth);
    const height = Math.max(150, host.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f5f5f4');

    const camera = new THREE.PerspectiveCamera(34, width / height, 1, 1200);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;

    scene.add(new THREE.HemisphereLight('#ffffff', '#d6d3d1', 1.15));
    const dir1 = new THREE.DirectionalLight('#ffffff', 1.15);
    dir1.position.set(110, 180, 140);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight('#fed7aa', 0.45);
    dir2.position.set(-100, 90, -110);
    scene.add(dir2);

    const geom = buildGridfinityBinGeometry(
      bin.w,
      bin.d,
      bin.heightU,
      bin.divX,
      bin.divY,
      bin.scoop,
      bin.labelLip,
      bin.kind || 'bin',
      bin.batteryType || 'AA',
      Boolean(bin.magnets),
      bin.stackingLip !== false,
    );
    geom.computeBoundingBox();
    const bb = geom.boundingBox!;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bb.getSize(size);
    bb.getCenter(center);

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bin.color || '#475569'),
      roughness: 0.48,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(-center.x, -bb.min.y, -center.z);
    scene.add(mesh);

    const grid = new THREE.GridHelper(260, 13, '#d6d3d1', '#e7e5e4');
    scene.add(grid);

    const maxDim = Math.max(size.x, size.y, size.z, 42);
    camera.position.set(maxDim * 1.15, maxDim * 1.08, maxDim * 1.32);
    controls.target.set(0, size.y * 0.42, 0);
    controls.update();

    const ro = new ResizeObserver(() => {
      const nw = host.clientWidth;
      const nh = host.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    ro.observe(host);

    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      geom.dispose();
      mat.dispose();
      grid.geometry.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [
    bin.w,
    bin.d,
    bin.heightU,
    bin.divX,
    bin.divY,
    bin.scoop,
    bin.labelLip,
    bin.kind,
    bin.batteryType,
    bin.magnets,
    bin.stackingLip,
    bin.color,
  ]);

  return <div ref={hostRef} className="h-full w-full" />;
};

/**
 * Full interactive 3D preview of the ENTIRE Gridfinity layout board (baseplate + all bins + optional max-height ceiling guide!).
 * Click any bin in 3D to select it, and orbit freely to inspect heights, hex sockets, battery holes, dividers & label shelves!
 */
export const GridfinityBoardPreview3D: React.FC<{
  cols: number;
  rows: number;
  bins: GridfinityBin[];
  selectedBinId: string | null;
  maxBinU?: number;
  onSelectBin: (binId: string) => void;
}> = ({ cols, rows, bins, selectedBinId, maxBinU, onSelectBin }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelectBin);
  onSelectRef.current = onSelectBin;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const width = Math.max(280, host.clientWidth);
    const height = Math.max(300, host.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f5f4f0');

    const camera = new THREE.PerspectiveCamera(35, width / height, 1, 2000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new THREE.HemisphereLight('#ffffff', '#d6d3d1', 1.15));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
    keyLight.position.set(160, 260, 180);
    keyLight.castShadow = true;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#fed7aa', 0.45);
    rimLight.position.set(-140, 120, -160);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const clickableMeshes: THREE.Mesh[] = [];

    const totalW = cols * GRIDFINITY_PITCH;
    const totalD = rows * GRIDFINITY_PITCH;

    // 1. Real 45° Gridfinity Baseplate underneath all bins
    const baseplateGeom = buildGridfinityBaseplateGeometry(cols, rows);
    const baseplateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27272a'),
      roughness: 0.6,
      metalness: 0.08,
    });
    const baseplateMesh = new THREE.Mesh(baseplateGeom, baseplateMat);
    baseplateMesh.receiveShadow = true;
    scene.add(baseplateMesh);
    disposables.push(baseplateGeom, baseplateMat);

    // 2. All placed Gridfinity bins in real 3D (hex holes, battery holes, dividers, 45° label shelf, scoop!)
    let maxH = 28;
    for (const bin of bins) {
      const geom = buildGridfinityBinGeometry(
        bin.w,
        bin.d,
        bin.heightU,
        bin.divX,
        bin.divY,
        bin.scoop,
        bin.labelLip,
        bin.kind || 'bin',
        bin.batteryType || 'AA',
        Boolean(bin.magnets),
        bin.stackingLip !== false,
      );
      const isSelected = bin.id === selectedBinId;
      const isTooTall = typeof maxBinU === 'number' && maxBinU > 0 && bin.heightU > maxBinU;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(bin.color || '#475569'),
        roughness: 0.45,
        metalness: 0.05,
        emissive: new THREE.Color(isTooTall ? '#991b1b' : isSelected ? '#ea580c' : '#000000'),
        emissiveIntensity: isTooTall ? 0.22 : isSelected ? 0.16 : 0,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cx = -totalW / 2 + (bin.x + bin.w / 2) * GRIDFINITY_PITCH;
      const cz = -totalD / 2 + (bin.y + bin.d / 2) * GRIDFINITY_PITCH;
      mesh.position.set(cx, 0.2, cz);
      mesh.userData.binId = bin.id;
      scene.add(mesh);
      clickableMeshes.push(mesh);
      disposables.push(geom, mat);
      maxH = Math.max(maxH, bin.heightU * GRIDFINITY_UNIT_H);

      if (isSelected) {
        const binW = bin.w * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
        const binD = bin.d * GRIDFINITY_PITCH - GRIDFINITY_BIN_CLEARANCE;
        const binH = bin.heightU * GRIDFINITY_UNIT_H;
        const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(binW + 1.2, binH + 1.2, binD + 1.2));
        const lineMat = new THREE.LineBasicMaterial({ color: '#ea580c' });
        const wire = new THREE.LineSegments(edges, lineMat);
        wire.position.set(cx, binH / 2 + 0.2, cz);
        scene.add(wire);
        disposables.push(edges, lineMat);
      }
    }

    // 3. Optional subtle ceiling plane showing start-page drawer max height limit!
    if (typeof maxBinU === 'number' && maxBinU > 0) {
      const maxMm = maxBinU * GRIDFINITY_UNIT_H;
      const ceilEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(totalW + 2, 0.4, totalD + 2));
      const ceilMat = new THREE.LineBasicMaterial({
        color: '#16a34a',
        transparent: true,
        opacity: 0.6,
      });
      const ceilWire = new THREE.LineSegments(ceilEdges, ceilMat);
      ceilWire.position.set(0, maxMm + 0.5, 0);
      scene.add(ceilWire);
      disposables.push(ceilEdges, ceilMat);
    }

    const grid = new THREE.GridHelper(Math.max(totalW, totalD) * 2.2, 16, '#d6d3d1', '#e7e5e4');
    grid.position.y = -0.2;
    scene.add(grid);
    disposables.push(grid.geometry);

    const span = Math.max(totalW, totalD, maxH + 30);
    camera.position.set(span * 1.05, span * 0.95, span * 1.15);
    controls.target.set(0, maxH * 0.35, 0);
    controls.update();

    // Raycast click to select any bin directly in 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.binId as string | undefined;
        if (hitId) onSelectRef.current(hitId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      const nw = host.clientWidth;
      const nh = host.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    ro.observe(host);

    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      ro.disconnect();
      for (const d of disposables) d.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [cols, rows, bins, selectedBinId, maxBinU]);

  return <div ref={hostRef} className="h-full w-full min-h-[380px]" />;
};
