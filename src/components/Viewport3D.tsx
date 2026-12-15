import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowLeftRight,
  Box,
  Camera,
  Eye,
  EyeOff,
  Layers,
  Lock,
  LockOpen,
  Maximize2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import type { ModuBoxDesign, PartGeometrySpec } from '../types/modubox';
import { useI18n } from '../i18n';
import { getCanonicalPartFilename } from '../engine/bomEngine';
import type { VerifiedCadEntry } from '../engine/cadLibrary';
import {
  BASE_META,
  FOOTPRINTS,
  GRIDFINITY_PITCH,
  ROOF_META,
  getFilamentDryboxSpec,
  getModuleOuterHeightMm,
  getSkadisHookPositionsX,
  getSplitDrawerCols,
} from '../data/specs';
import {
  buildPartGeometry,
  buildDrawerLockCamGeometry,
  buildDrawerLockGeometry,
  buildDrawerRailOuterGeometry,
  buildDrawerSlideGeometry,
  buildLabelPlateGeometry,
  buildLatchGeometry,
  buildOrganizerClaspGeometry,
  buildSlideStopperGeometry,
  getSlideCleatLayout,
} from '../engine/geometryBuilder';

interface Viewport3DProps {
  design: ModuBoxDesign;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
  totalHeightMm: number;
  totalWidthMm: number;
  totalDepthMm: number;
  totalGrams: number;
  totalMinutesLabel: string;
  cadLibrary: Record<string, VerifiedCadEntry>;
}

type CameraPreset = 'iso' | 'front' | 'top' | 'side';
type SectionAxis = 'x' | 'z' | 'y';

function createLabelTexture(text: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle inner plate
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(10, 10, canvas.width - 20, canvas.height - 20);

  // Crisp text
  ctx.fillStyle = '#1c1917';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cleanText = (text || 'MODUBOX').trim().toUpperCase().slice(0, 22);
  ctx.fillText(cleanText, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMaterial(
  colorHex: string,
  isSelected = false,
  roughness = 0.52,
  clippingPlanes: THREE.Plane[] = [],
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness,
    metalness: 0.06,
    emissive: isSelected ? new THREE.Color('#ea580c') : new THREE.Color('#000000'),
    emissiveIntensity: isSelected ? 0.12 : 0,
    side: THREE.DoubleSide,
    clippingPlanes,
    clipShadows: true,
  });
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  design,
  selectedModuleId,
  onSelectModule,
  totalHeightMm,
  totalWidthMm,
  totalDepthMm,
  totalGrams,
  totalMinutesLabel,
  cadLibrary,
}) => {
  const { lang, tr } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(0.55);
  const [explode, setExplode] = useState(0);
  const [explodeDrawer, setExplodeDrawer] = useState(false);
  const [hideRoof, setHideRoof] = useState(false);

  // Interactive 3D CAD Section Cut (Snit) state
  const [sectionEnabled, setSectionEnabled] = useState(false);
  const [sectionAxis, setSectionAxis] = useState<SectionAxis>('x');
  const [sectionRatio, setSectionRatio] = useState(0.5); // 0..1 across axis span
  const [sectionFlip, setSectionFlip] = useState(false);

  // Compute physical mm bounds for the chosen section axis
  const sectionBounds = (() => {
    if (sectionAxis === 'x') {
      const half = Math.round(totalWidthMm / 2 + 18);
      return { min: -half, max: half, label: tr('Venstre ↔ Højre (X)', 'Left ↔ Right (X)') };
    }
    if (sectionAxis === 'z') {
      const back = -Math.round(totalDepthMm / 2 + 18);
      const front = Math.round(totalDepthMm * 1.15 + 24);
      return { min: back, max: front, label: tr('Bag ↔ Front (Z)', 'Back ↔ Front (Z)') };
    }
    return {
      min: 0,
      max: Math.round(totalHeightMm + 30),
      label: tr('Bund ↔ Top (Y)', 'Bottom ↔ Top (Y)'),
    };
  })();

  const sectionPosMm = Math.round(
    sectionBounds.min + sectionRatio * (sectionBounds.max - sectionBounds.min),
  );

  // Mutable animation refs so sliders animate smoothly at 60fps without rebuilding geometry
  const animRef = useRef({
    targetDrawerOpen: drawerOpen,
    currentDrawerOpen: drawerOpen,
    targetExplode: explode,
    currentExplode: explode,
    targetExplodeDrawer: explodeDrawer ? 1 : 0,
    currentExplodeDrawer: explodeDrawer ? 1 : 0,
    hideRoof,
    selectedModuleId,
    sectionEnabled,
    sectionAxis,
    sectionPosMm,
    sectionFlip,
  });

  useEffect(() => {
    animRef.current.targetDrawerOpen = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    animRef.current.targetExplode = explode;
  }, [explode]);

  useEffect(() => {
    animRef.current.targetExplodeDrawer = explodeDrawer ? 1 : 0;
  }, [explodeDrawer]);

  useEffect(() => {
    animRef.current.hideRoof = hideRoof;
  }, [hideRoof]);

  useEffect(() => {
    animRef.current.selectedModuleId = selectedModuleId;
  }, [selectedModuleId]);

  useEffect(() => {
    animRef.current.sectionEnabled = sectionEnabled;
    animRef.current.sectionAxis = sectionAxis;
    animRef.current.sectionPosMm = sectionPosMm;
    animRef.current.sectionFlip = sectionFlip;
  }, [sectionEnabled, sectionAxis, sectionPosMm, sectionFlip]);

  // Refs to scene internals
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    stackGroup: THREE.Group;
    clipPlane: THREE.Plane;
    sectionGuideGroup: THREE.Group;
    animatedDrawers: Array<{
      group: THREE.Group;
      facadeGroup?: THREE.Group;
      leftRailAssembly?: THREE.Group;
      rightRailAssembly?: THREE.Group;
      leftInnerSlide?: THREE.Mesh;
      rightInnerSlide?: THREE.Mesh;
      slideGroup?: THREE.Group;
      lockMesh: THREE.Mesh;
      lockBaseZ: number;
      maxSlideZ: number;
      moduleId: string;
      isSecondary?: boolean;
    }>;
    animatedTilts: Array<{
      group: THREE.Group;
      maxAngleRad: number;
      moduleId: string;
    }>;
    animatedLayers: Array<{
      group: THREE.Group;
      baseY: number;
      layerIndex: number;
    }>;
    roofGroup: THREE.Group | null;
    clickableMeshes: THREE.Object3D[];
    disposables: Array<{ dispose: () => void }>;
  } | null>(null);

  const onSelectRef = useRef(onSelectModule);
  useEffect(() => {
    onSelectRef.current = onSelectModule;
  }, [onSelectModule]);

  // 1. Initialize Three.js Renderer, Scene, Lights & Controls ONCE
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#ecebe7');

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(35, width / height, 2, 4000);
    camera.position.set(520, 420, 620);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 140;
    controls.maxDistance = 1400;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 120, 0);
    controls.update();

    // Studio lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#d6d3cd', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fffbf5', 1.65);
    keyLight.position.set(280, 520, 360);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 50;
    keyLight.shadow.camera.far = 1400;
    const d = 320;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.65);
    fillLight.position.set(-320, 240, -180);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#ffedd5', 0.45);
    rimLight.position.set(0, 220, -400);
    scene.add(rimLight);

    // Subtle workbench floor + architectural grid
    const floorGeom = new THREE.PlaneGeometry(1800, 1800);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.14 });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(600, 30, '#c8c4bc', '#dcd9d2');
    grid.position.y = 0.1;
    scene.add(grid);

    const stackGroup = new THREE.Group();
    scene.add(stackGroup);

    // CAD Section Cut Plane + Translucent Visual Frame Guide
    const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10000);
    const sectionGuideGroup = new THREE.Group();
    const guidePlaneGeom = new THREE.PlaneGeometry(420, 420);
    const guidePlaneMat = new THREE.MeshBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const guidePlaneMesh = new THREE.Mesh(guidePlaneGeom, guidePlaneMat);
    const guideBorderGeom = new THREE.EdgesGeometry(guidePlaneGeom);
    const guideBorderMat = new THREE.LineBasicMaterial({
      color: '#ea580c',
      transparent: true,
      opacity: 0.65,
    });
    const guideBorder = new THREE.LineSegments(guideBorderGeom, guideBorderMat);
    sectionGuideGroup.add(guidePlaneMesh);
    sectionGuideGroup.add(guideBorder);
    sectionGuideGroup.visible = false;
    scene.add(sectionGuideGroup);

    sceneRef.current = {
      scene,
      camera,
      renderer,
      controls,
      stackGroup,
      clipPlane,
      sectionGuideGroup,
      animatedDrawers: [],
      animatedTilts: [],
      animatedLayers: [],
      roofGroup: null,
      clickableMeshes: [],
      disposables: [],
    };

    // Click-to-select module raycasting (distinguish click from orbit drag)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (dist > 6 || !sceneRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(sceneRef.current.clickableMeshes, false);
      if (hits.length > 0) {
        const hitModuleId = hits[0].object.userData?.moduleId as string | undefined;
        if (hitModuleId) {
          onSelectRef.current(hitModuleId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver for crisp responsive canvas
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Render loop
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const state = sceneRef.current;
      if (state) {
        // Smooth interpolation for drawer slide, stack explode, & drawer assembly explode
        animRef.current.currentDrawerOpen +=
          (animRef.current.targetDrawerOpen - animRef.current.currentDrawerOpen) * 0.14;
        animRef.current.currentExplode +=
          (animRef.current.targetExplode - animRef.current.currentExplode) * 0.14;
        animRef.current.currentExplodeDrawer +=
          (animRef.current.targetExplodeDrawer - animRef.current.currentExplodeDrawer) * 0.14;

        const expD = animRef.current.currentExplodeDrawer;
        const firstDrawerModId = state.animatedDrawers[0]?.moduleId;
        const activeDrawerModId = state.animatedDrawers.some(
          (d) => d.moduleId === animRef.current.selectedModuleId,
        )
          ? animRef.current.selectedModuleId
          : firstDrawerModId;

        for (const dItem of state.animatedDrawers) {
          const isSel = dItem.moduleId === animRef.current.selectedModuleId;
          const isExpTarget = dItem.moduleId === activeDrawerModId && !dItem.isSecondary;
          const localExp = isExpTarget ? expD : expD * 0.35;

          // Push-to-Turn 3-stage safety lock animation:
          //  Stage 1 (0.00..0.08): PRESS knob 2.8mm inward (-Z) to clear anti-rotation safety dogs
          //  Stage 2 (0.07..0.18): ROTATE 90° (0 -> PI/2) while pressed in
          //  Stage 3 (0.18..0.24): SPRING pops knob back forward (+2.8mm) & drawer glides smoothly out!
          const rawOpen = Math.max(animRef.current.currentDrawerOpen, localExp);
          const pushIn = Math.min(1, rawOpen / 0.08);
          const popOut = Math.max(0, Math.min(1, (rawOpen - 0.18) / 0.06));
          const pushDepthMm = (pushIn - popOut) * 2.8;
          dItem.lockMesh.position.z = dItem.lockBaseZ - pushDepthMm;

          const rotProgress = Math.max(0, Math.min(1, (rawOpen - 0.07) / 0.11));
          dItem.lockMesh.rotation.z = rotProgress * (Math.PI / 2);

          // Drawer slides smoothly outward after Push-to-Turn lock clears the housing catch
          const slideRaw = Math.max(0, (rawOpen - 0.16) / 0.84);
          const factor = isSel
            ? Math.min(1, slideRaw * 1.15)
            : slideRaw * (dItem.isSecondary ? 0.55 : 0.72);
          const slideZ = Math.max(dItem.maxSlideZ * factor, localExp * (dItem.maxSlideZ * 0.95));
          dItem.group.position.z = slideZ;

          // Separate Snap-On Facade floats cleanly forward in Exploded Drawer mode!
          if (dItem.facadeGroup) {
            dItem.facadeGroup.position.z = localExp * 54;
          }

          // 2-part Guide Rails: inner dark slider bar extends at 0.5x; in Exploded mode both rails fan cleanly outward!
          if (dItem.leftInnerSlide && dItem.rightInnerSlide) {
            const innerZ = -3.5 + slideZ * 0.5;
            dItem.leftInnerSlide.position.z = innerZ;
            dItem.rightInnerSlide.position.z = innerZ;
          } else if (dItem.slideGroup) {
            dItem.slideGroup.position.z = slideZ * 0.5;
          }
          if (dItem.leftRailAssembly && dItem.rightRailAssembly) {
            dItem.leftRailAssembly.position.set(-localExp * 46, 0, localExp * 42);
            dItem.rightRailAssembly.position.set(localExp * 46, 0, localExp * 42);
          }
        }

        // Smoothly tilt open any tilt-bin hoppers along with the drawer slider!
        for (const tItem of state.animatedTilts) {
          const factor = Math.min(1, animRef.current.currentDrawerOpen * 1.15);
          tItem.group.rotation.x = tItem.maxAngleRad * factor;
        }

        // Update 3D CAD Section Cut Plane & Visual Frame Guide
        if (animRef.current.sectionEnabled) {
          const sign = animRef.current.sectionFlip ? 1 : -1;
          const pos = animRef.current.sectionPosMm;
          const axis = animRef.current.sectionAxis;
          const midY = state.controls.target.y || 140;

          if (axis === 'x') {
            state.clipPlane.normal.set(sign, 0, 0);
            state.clipPlane.constant = -sign * pos;
            state.sectionGuideGroup.rotation.set(0, Math.PI / 2, 0);
            state.sectionGuideGroup.position.set(pos, midY, 20);
          } else if (axis === 'z') {
            state.clipPlane.normal.set(0, 0, sign);
            state.clipPlane.constant = -sign * pos;
            state.sectionGuideGroup.rotation.set(0, 0, 0);
            state.sectionGuideGroup.position.set(0, midY, pos);
          } else {
            state.clipPlane.normal.set(0, sign, 0);
            state.clipPlane.constant = -sign * pos;
            state.sectionGuideGroup.rotation.set(Math.PI / 2, 0, 0);
            state.sectionGuideGroup.position.set(0, pos, 20);
          }
          state.sectionGuideGroup.visible = true;
        } else {
          // Move clipping plane far outside scene when disabled
          state.clipPlane.normal.set(0, -1, 0);
          state.clipPlane.constant = 10000;
          state.sectionGuideGroup.visible = false;
        }

        const expGap = animRef.current.currentExplode * 46;
        for (const layer of state.animatedLayers) {
          layer.group.position.y = layer.baseY + layer.layerIndex * expGap;
        }

        if (state.roofGroup) {
          state.roofGroup.visible = !animRef.current.hideRoof;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      if (sceneRef.current) {
        for (const dObj of sceneRef.current.disposables) dObj.dispose();
      }
      floorGeom.dispose();
      floorMat.dispose();
      guidePlaneGeom.dispose();
      guidePlaneMat.dispose();
      guideBorderGeom.dispose();
      guideBorderMat.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // 2. Rebuild 3D stack meshes whenever design or selectedModuleId changes
  useEffect(() => {
    const state = sceneRef.current;
    if (!state) return;

    // Clean up previous meshes
    while (state.stackGroup.children.length > 0) {
      state.stackGroup.remove(state.stackGroup.children[0]);
    }
    for (const dObj of state.disposables) dObj.dispose();
    state.disposables = [];
    state.animatedDrawers = [];
    state.animatedTilts = [];
    state.animatedLayers = [];
    state.clickableMeshes = [];
    state.roofGroup = null;

    const track = <T extends { dispose: () => void }>(item: T): T => {
      state.disposables.push(item);
      return item;
    };

    // Resolves a part's BufferGeometry: uses the verified FreeCAD STL from cadLibrary if loaded,
    // otherwise falls back seamlessly to the procedural parametric preview geometry!
    const resolveGeometry = (spec: PartGeometrySpec): THREE.BufferGeometry => {
      const filename = getCanonicalPartFilename(spec);
      const verified = cadLibrary[filename];
      if (verified) {
        return track(verified.viewportGeometry.clone());
      }
      return track(buildPartGeometry(spec));
    };

    const clipPlanes = [state.clipPlane];
    const fp = FOOTPRINTS[design.footprint];
    const accentMat = track(makeMaterial(design.accentColor, false, 0.38, clipPlanes));
    const slideRailMat = track(makeMaterial('#1f2328', false, 0.32, clipPlanes));
    const charcoalDarkMat = track(makeMaterial('#26292e', false, 0.42, clipPlanes));
    const baseBodyMat = track(makeMaterial(design.bodyColor, false, 0.52, clipPlanes));
    const latchGeom = cadLibrary['ModuBox_BundKlikLaas.stl']
      ? track(cadLibrary['ModuBox_BundKlikLaas.stl'].viewportGeometry.clone())
      : track(buildLatchGeometry());
    const labelPlateGeom = cadLibrary['ModuBox_EtiketPlade.stl']
      ? track(cadLibrary['ModuBox_EtiketPlade.stl'].viewportGeometry.clone())
      : track(buildLabelPlateGeometry());
    const drawerLockGeom = cadLibrary['ModuBox_SkuffeDrejeLaas.stl']
      ? track(cadLibrary['ModuBox_SkuffeDrejeLaas.stl'].viewportGeometry.clone())
      : track(buildDrawerLockGeometry());
    const drawerLockCamGeom = cadLibrary['ModuBox_SkuffeLaasePal.stl']
      ? track(cadLibrary['ModuBox_SkuffeLaasePal.stl'].viewportGeometry.clone())
      : track(buildDrawerLockCamGeometry());
    const createCompleteLockMesh = (moduleId: string, scale = 1) => {
      const knob = new THREE.Mesh(drawerLockGeom, charcoalDarkMat);
      knob.castShadow = true;
      knob.userData.moduleId = moduleId;
      const cam = new THREE.Mesh(drawerLockCamGeom, accentMat);
      cam.castShadow = true;
      cam.userData.moduleId = moduleId;
      knob.add(cam);
      if (scale !== 1) knob.scale.setScalar(scale);
      return knob;
    };
    const stdOuterRailGeom = track(buildDrawerRailOuterGeometry(design.footprint, false));
    const slimOuterRailGeom = track(buildDrawerRailOuterGeometry(design.footprint, true));
    const stdSlideGeom = track(buildDrawerSlideGeometry(design.footprint, false));
    const slimSlideGeom = track(buildDrawerSlideGeometry(design.footprint, true));
    const stopperGeom = track(buildSlideStopperGeometry());
    const organizerClaspGeom = track(buildOrganizerClaspGeometry());

    // Helper: creates a pair of 2-PART GUIDE RAILS (White slotted outer channel + Orange pill stopper + Dark inner slider bar!)
    // Fans cleanly outward left/right when "Skil skuffe" exploded assembly mode is active!
    const createTelescopicSlides = (
      parentHousing: THREE.Group,
      leftRailX: number,
      rightRailX: number,
      railY: number,
      isSlim: boolean,
      moduleId: string,
      railOuterMat: THREE.Material,
    ) => {
      const innerGeom = isSlim ? slimSlideGeom : stdSlideGeom;
      const outerGeom = isSlim ? slimOuterRailGeom : stdOuterRailGeom;

      const buildOneSide = (rx: number, sideSign: -1 | 1) => {
        const railGroup = new THREE.Group();
        // 1. White outer slotted Guide Rail channel seated inside housing wall
        const outerMesh = new THREE.Mesh(outerGeom, railOuterMat);
        outerMesh.position.set(rx + sideSign * 2.1, railY, -3.5);
        outerMesh.castShadow = true;
        outerMesh.receiveShadow = true;
        outerMesh.userData.moduleId = moduleId;
        railGroup.add(outerMesh);

        // 2. Orange pill travel-stopper riding cleanly inside the outer rail's horizontal slot!
        const stopMesh = new THREE.Mesh(stopperGeom, accentMat);
        stopMesh.position.set(rx + sideSign * 2.3, railY, fp.outerDepthMm * 0.12);
        stopMesh.castShadow = true;
        stopMesh.userData.moduleId = moduleId;
        railGroup.add(stopMesh);

        // 3. Dark charcoal inner telescopic slider bar gliding inside the rail at 0.5x extension!
        const innerMesh = new THREE.Mesh(innerGeom, slideRailMat);
        innerMesh.position.set(rx, railY, -3.5);
        innerMesh.castShadow = true;
        innerMesh.receiveShadow = true;
        innerMesh.userData.moduleId = moduleId;
        railGroup.add(innerMesh);

        parentHousing.add(railGroup);
        return { railGroup, innerMesh };
      };

      const left = buildOneSide(leftRailX, -1);
      const right = buildOneSide(rightRailX, 1);
      return {
        leftRailAssembly: left.railGroup,
        rightRailAssembly: right.railGroup,
        leftInnerSlide: left.innerMesh,
        rightInnerSlide: right.innerMesh,
      };
    };

    // Helper: mounts the removable 42x12mm 3D slide-in nameplate cleanly INSIDE the facade's built-in sliske!
    const addFacadeLabel = (
      parent: THREE.Group,
      text: string,
      xPos: number,
      yPos: number,
      zPos: number,
      moduleId: string,
      _widthMm = 42,
    ) => {
      const plateGroup = new THREE.Group();
      plateGroup.position.set(xPos, yPos, zPos);

      // Actual 3D slide-in nameplate seated inside the facade sliske (accent orange or dark charcoal!)
      const plateMesh = new THREE.Mesh(labelPlateGeom, charcoalDarkMat);
      plateMesh.castShadow = true;
      plateMesh.receiveShadow = true;
      plateMesh.userData.moduleId = moduleId;
      plateGroup.add(plateMesh);

      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 512;
      labelCanvas.height = 128;
      const ctx = labelCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 512, 128);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 54px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((text || 'MODUBOX').toUpperCase().slice(0, 14), 266, 66);
      }
      const tex = track(new THREE.CanvasTexture(labelCanvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      const stickerGeom = track(new THREE.PlaneGeometry(39.0, 9.8));
      const stickerMat = track(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          clippingPlanes: clipPlanes,
        }),
      );
      const sticker = new THREE.Mesh(stickerGeom, stickerMat);
      sticker.position.set(0.5, 0, 1.88);
      sticker.userData.moduleId = moduleId;
      plateGroup.add(sticker);
      parent.add(plateGroup);
    };

    // Helper: adds subtle accent alignment strips along the solid bottom front tie-bar of the drawer tray
    const addOrangeDrawerComb = (
      parent: THREE.Group,
      combW: number,
      _sideWallH: number,
      combZ: number,
      moduleId: string,
    ) => {
      const stripGeom = track(new THREE.BoxGeometry(combW, 2.0, 2.2));
      const m = new THREE.Mesh(stripGeom, accentMat);
      m.position.set(0, 3.4, combZ);
      m.userData.moduleId = moduleId;
      parent.add(m);
    };

    // Helper to add a Gridfinity bin group inside a tray/sustainer floor at floorY
    const populateBins = (
      parent: THREE.Group,
      bins: typeof design.modules[number]['bins'],
      floorY: number,
      moduleId: string,
      binCenterOffsetZ = 0,
      colsOverride?: number,
    ) => {
      const cols = colsOverride ?? fp.gridCols;
      const totalGridW = cols * GRIDFINITY_PITCH;
      const totalGridD = fp.gridRows * GRIDFINITY_PITCH;

      for (const bin of bins) {
        const binSpec: PartGeometrySpec = {
          kind: 'gridfinity-bin',
          moduleKind: bin.kind || 'bin',
          batteryType: bin.batteryType || 'AA',
          magnets: Boolean(bin.magnets),
          stackingLip: bin.stackingLip !== false,
          w: bin.w,
          d: bin.d,
          heightU: bin.heightU,
          divX: bin.divX,
          divY: bin.divY,
          scoop: bin.scoop,
          labelLip: bin.labelLip,
        };
        const binGeom = resolveGeometry(binSpec);
        const binMat = track(makeMaterial(bin.color, false, 0.45, clipPlanes));
        const binMesh = new THREE.Mesh(binGeom, binMat);
        binMesh.castShadow = true;
        binMesh.receiveShadow = true;

        const cx = -totalGridW / 2 + (bin.x + bin.w / 2) * GRIDFINITY_PITCH;
        const cz =
          binCenterOffsetZ -
          totalGridD / 2 +
          (bin.y + bin.d / 2) * GRIDFINITY_PITCH;
        binMesh.position.set(cx, floorY, cz);
        binMesh.userData.moduleId = moduleId;
        parent.add(binMesh);
        state.clickableMeshes.push(binMesh);
      }
    };

    // Helper to mount a labeled snap-in front nameplate
    const addFrontLabelPlate = (
      parent: THREE.Group,
      text: string,
      yPos: number,
      zPos: number,
      moduleId: string,
      xPos = 0,
      scaleX = 1,
    ) => {
      const plateMesh = new THREE.Mesh(labelPlateGeom, accentMat);
      plateMesh.scale.set(scaleX, 1, 1);
      // labelPlateGeom is centered at Y = 0 (42.0 x 12.0 mm, front face 39.6 x 10.6 mm at z = 1.8)
      plateMesh.position.set(xPos, yPos, zPos);
      plateMesh.castShadow = true;
      plateMesh.userData.moduleId = moduleId;
      parent.add(plateMesh);

      // Printed text sticker fitted cleanly INSIDE the 39.6 x 10.6 mm front face (below top fingernail ridge!)
      const tex = track(createLabelTexture(text, design.accentColor));
      const stickerGeom = track(new THREE.PlaneGeometry(38.0 * scaleX, 8.2));
      const stickerMat = track(
        new THREE.MeshBasicMaterial({
          map: tex,
          toneMapped: false,
          side: THREE.DoubleSide,
          clippingPlanes: clipPlanes,
        }),
      );
      const sticker = new THREE.Mesh(stickerGeom, stickerMat);
      sticker.position.set(xPos, yPos - 0.1, zPos + 1.88);
      sticker.userData.moduleId = moduleId;
      parent.add(sticker);
    };

    // Helper to mount FLUSH UNDERSIDE compliant slide-lock latches inside the bottom front pocket (0mm exterior protrusion!)
    // Locks every box and every swappable top lid onto the 45° dovetail cleats below it.
    const addUndersideSlideLatches = (parent: THREE.Group) => {
      const layout = getSlideCleatLayout(fp.outerWidthMm, fp.outerDepthMm);
      for (const lx of layout.zoneCentersX) {
        const latch = new THREE.Mesh(latchGeom, accentMat);
        latch.position.set(lx, 0, fp.outerDepthMm / 2 - layout.latchPocketDepth / 2);
        latch.castShadow = true;
        parent.add(latch);
      }
    };

    let currentY = 0;
    let layerIdx = 0;

    // A. BASE MODULE (bottom)
    const baseGroup = new THREE.Group();
    const baseGeom = resolveGeometry({
      kind: 'base',
      footprint: design.footprint,
      baseType: design.base,
    });
    const baseMesh = new THREE.Mesh(baseGeom, baseBodyMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    baseGroup.add(baseMesh);

    // Companion wall hardware rendered directly in 3D when wall-mount or IKEA SKÅDIS base is active!
    if (design.base === 'pegboard-base') {
      const railGeom = resolveGeometry({
        kind: 'wall-cleat-rail',
        footprint: design.footprint,
      });
      const railMesh = new THREE.Mesh(railGeom, accentMat);
      railMesh.castShadow = true;
      railMesh.receiveShadow = true;
      // Seated snugly inside the rear 45° French-Cleat hook pocket behind the dock
      const wallZ = -fp.outerDepthMm / 2 - 11.2;
      railMesh.position.set(0, 14.5, wallZ);
      baseGroup.add(railMesh);

      // Realistic metallic steel wall screws seated inside the punched Ø4.8 mm rail holes
      const railW = fp.outerWidthMm - 28;
      const screwXs =
        railW >= 180 ? [-70, 0, 70] : railW >= 140 ? [-50, 50] : [-38, 38];
      const steelMat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#94a3b8'),
          roughness: 0.28,
          metalness: 0.85,
          clippingPlanes: clipPlanes,
        }),
      );
      const screwHeadGeom = track(new THREE.CylinderGeometry(4.2, 4.2, 2.0, 18));
      screwHeadGeom.rotateX(Math.PI / 2);
      const screwShaftGeom = track(new THREE.CylinderGeometry(2.0, 2.0, 18.0, 14));
      screwShaftGeom.rotateX(Math.PI / 2);
      for (const sx of screwXs) {
        const head = new THREE.Mesh(screwHeadGeom, steelMat);
        head.position.set(sx, 24.7, wallZ + 5.8);
        baseGroup.add(head);
        const shaft = new THREE.Mesh(screwShaftGeom, steelMat);
        shaft.position.set(sx, 24.7, wallZ - 3.5);
        baseGroup.add(shaft);
      }

      // Subtle translucent wall reference plane right behind the rail so the wall mount is crystal clear
      const wallGhostGeom = track(new THREE.BoxGeometry(fp.outerWidthMm + 40, 110, 2.0));
      const wallGhostMat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#cbd5e1'),
          transparent: true,
          opacity: 0.22,
          roughness: 0.8,
          clippingPlanes: clipPlanes,
          depthWrite: false,
        }),
      );
      const wallGhost = new THREE.Mesh(wallGhostGeom, wallGhostMat);
      wallGhost.position.set(0, 55, wallZ - 1.2);
      baseGroup.add(wallGhost);
    } else if (design.base === 'skadis-base') {
      const hookGeom = resolveGeometry({ kind: 'skadis-hook' });
      const hookXs = getSkadisHookPositionsX(design.footprint);
      for (const hx of hookXs) {
        const hookMesh = new THREE.Mesh(hookGeom, accentMat);
        hookMesh.castShadow = true;
        hookMesh.receiveShadow = true;
        // Slides cleanly into the 40.0 mm pitch T-dovetail sockets on the back of SkadisKlikDock
        hookMesh.position.set(hx, 24.5, -fp.outerDepthMm / 2 - 6.0);
        baseGroup.add(hookMesh);
      }

      // Subtle translucent IKEA SKÅDIS 5.0 mm pegboard reference panel with REAL 5x15 mm slots at 40 mm pitch!
      const boardW = fp.outerWidthMm + 44;
      const boardH = 120;
      const skadisShape = new THREE.Shape();
      skadisShape.moveTo(-boardW / 2, 0);
      skadisShape.lineTo(boardW / 2, 0);
      skadisShape.lineTo(boardW / 2, boardH);
      skadisShape.lineTo(-boardW / 2, boardH);
      skadisShape.closePath();
      for (const rowY of [18, 38, 58, 78, 98]) {
        const rowShift = rowY === 38 || rowY === 78 ? 0 : 20;
        for (const hx of hookXs) {
          const sx = hx + rowShift;
          if (Math.abs(sx) > boardW / 2 - 12) continue;
          const slot = new THREE.Path();
          slot.moveTo(sx - 2.5, rowY - 7.5);
          slot.lineTo(sx + 2.5, rowY - 7.5);
          slot.lineTo(sx + 2.5, rowY + 7.5);
          slot.lineTo(sx - 2.5, rowY + 7.5);
          slot.closePath();
          skadisShape.holes.push(slot);
        }
      }
      const boardGeom = track(
        new THREE.ExtrudeGeometry(skadisShape, { depth: 5.0, bevelEnabled: false }),
      );
      const boardMat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#e7e2d8'),
          transparent: true,
          opacity: 0.42,
          roughness: 0.75,
          clippingPlanes: clipPlanes,
          depthWrite: false,
        }),
      );
      const boardMesh = new THREE.Mesh(boardGeom, boardMat);
      boardMesh.position.set(0, 0, -fp.outerDepthMm / 2 - 12.3);
      baseGroup.add(boardMesh);
    }

    state.stackGroup.add(baseGroup);
    state.animatedLayers.push({ group: baseGroup, baseY: 0, layerIndex: layerIdx++ });
    currentY += BASE_META[design.base].heightMm;

    // B. BODY MODULES (ordered bottom-to-top from design.modules reversed!)
    const bottomToTop = [...design.modules].reverse();
    for (const mod of bottomToTop) {
      const modGroup = new THREE.Group();
      const isSelected = mod.id === selectedModuleId;
      const modHeight = getModuleOuterHeightMm(mod.type, mod.heightU, design.footprint);
      const bodyMat = track(
        makeMaterial(mod.bodyColor || design.bodyColor, isSelected, 0.52, clipPlanes),
      );
      const drawerMat = track(
        makeMaterial(design.drawerColor, isSelected, 0.48, clipPlanes),
      );

      if (mod.type === 'drawer') {
        const housingGeom = resolveGeometry({
          kind: 'drawer-housing',
          footprint: design.footprint,
          heightU: mod.heightU,
        });
        const housingMesh = new THREE.Mesh(housingGeom, bodyMat);
        housingMesh.castShadow = true;
        housingMesh.receiveShadow = true;
        housingMesh.userData.moduleId = mod.id;
        modGroup.add(housingMesh);
        state.clickableMeshes.push(housingMesh);

        // Dark charcoal drawer body + orange front comb + separate snap-on Facade!
        const drawerGroup = new THREE.Group();
        drawerGroup.position.set(0, 8.2, 0);
        const trayGeom = resolveGeometry({
          kind: 'drawer-tray',
          footprint: design.footprint,
          heightU: mod.heightU,
        });
        const trayMesh = new THREE.Mesh(trayGeom, charcoalDarkMat);
        trayMesh.castShadow = true;
        trayMesh.receiveShadow = true;
        trayMesh.userData.moduleId = mod.id;
        drawerGroup.add(trayMesh);
        state.clickableMeshes.push(trayMesh);

        const slideRailX = fp.outerWidthMm / 2 - 4.9;
        const slideRailY = mod.heightU === 1 ? 23.0 : 28.0;
        const rails = createTelescopicSlides(
          modGroup,
          -slideRailX,
          slideRailX,
          slideRailY,
          false,
          mod.id,
          drawerMat,
        );

        const faceH = modHeight - 12.2;
        const sideWallH = Math.max(18, faceH - 6.0);
        const frontFaceZ = fp.outerDepthMm / 2 - 2.1;
        const lockBaseZ = frontFaceZ + 1.5;
        const binCenterOffsetZ =
          -fp.outerDepthMm / 2 + 4.0 + 2.2 + (fp.gridRows * GRIDFINITY_PITCH + 1.0) / 2;
        const lockY = faceH - 11.0;

        addOrangeDrawerComb(drawerGroup, Math.min(46, fp.innerWidthMm * 0.42), sideWallH, frontFaceZ - 2.6, mod.id);

        // Separate Snap-On Facade + Integrated Push-to-Turn Safety Knob!
        const facadeGroup = new THREE.Group();
        const facadeGeom = resolveGeometry({
          kind: 'drawer-facade',
          footprint: design.footprint,
          heightU: mod.heightU,
        });
        const facadeMesh = new THREE.Mesh(facadeGeom, drawerMat);
        facadeMesh.castShadow = true;
        facadeMesh.receiveShadow = true;
        facadeMesh.userData.moduleId = mod.id;
        facadeGroup.add(facadeMesh);
        state.clickableMeshes.push(facadeMesh);

        addFacadeLabel(
          facadeGroup,
          mod.label,
          -9.8 - 6.0 - 23.3,
          lockY,
          lockBaseZ,
          mod.id,
          42,
        );

        const lockMesh = createCompleteLockMesh(mod.id);
        lockMesh.position.set(0, lockY, lockBaseZ);
        facadeGroup.add(lockMesh);
        state.clickableMeshes.push(lockMesh);
        drawerGroup.add(facadeGroup);

        populateBins(drawerGroup, mod.bins, 2.8, mod.id, binCenterOffsetZ);

        modGroup.add(drawerGroup);
        state.animatedDrawers.push({
          group: drawerGroup,
          facadeGroup,
          ...rails,
          lockMesh,
          lockBaseZ,
          maxSlideZ: fp.outerDepthMm * 0.72,
          moduleId: mod.id,
        });
      } else if (mod.type === 'double-drawer') {
        const housingGeom = resolveGeometry({
          kind: 'drawer-housing',
          footprint: design.footprint,
          heightU: 2,
          isDouble: true,
        });
        const housingMesh = new THREE.Mesh(housingGeom, bodyMat);
        housingMesh.castShadow = true;
        housingMesh.receiveShadow = true;
        housingMesh.userData.moduleId = mod.id;
        modGroup.add(housingMesh);
        state.clickableMeshes.push(housingMesh);

        const trayGeom = resolveGeometry({
          kind: 'drawer-tray',
          footprint: design.footprint,
          heightU: 1,
          isDoubleHalf: true,
        });
        const facadeGeom = resolveGeometry({
          kind: 'drawer-facade',
          footprint: design.footprint,
          heightU: 1,
          isDoubleHalf: true,
        });
        const frontFaceZ = fp.outerDepthMm / 2 - 2.1;
        const lockBaseZ = frontFaceZ + 1.5;
        const binCenterOffsetZ =
          -fp.outerDepthMm / 2 + 4.0 + 2.2 + (fp.gridRows * GRIDFINITY_PITCH + 1.0) / 2;
        const slideRailX = fp.outerWidthMm / 2 - 4.9;

        const doubleTiers = [
          { y: 49.4, railY: 64.2, bins: mod.bins, tag: '1', slide: 0.76, sec: false },
          { y: 8.2, railY: 23.0, bins: mod.secondaryBins || [], tag: '2', slide: 0.56, sec: true },
        ];
        for (const t of doubleTiers) {
          const rails = createTelescopicSlides(modGroup, -slideRailX, slideRailX, t.railY, false, mod.id, drawerMat);
          const g = new THREE.Group();
          g.position.set(0, t.y, 0);
          const m = new THREE.Mesh(trayGeom, charcoalDarkMat);
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.moduleId = mod.id;
          g.add(m);
          state.clickableMeshes.push(m);
          addOrangeDrawerComb(g, Math.min(46, fp.innerWidthMm * 0.42), 29.0, frontFaceZ - 2.6, mod.id);

          const fg = new THREE.Group();
          const fm = new THREE.Mesh(facadeGeom, drawerMat);
          fm.castShadow = true;
          fm.receiveShadow = true;
          fm.userData.moduleId = mod.id;
          fg.add(fm);
          state.clickableMeshes.push(fm);
          addFacadeLabel(
            fg,
            mod.label ? `${mod.label} · ${t.tag}` : tr(`SKUFFE ${t.tag}`, `DRAWER ${t.tag}`),
            -9.8 - 6.0 - 23.3,
            24.0,
            lockBaseZ,
            mod.id,
            42,
          );
          const lck = createCompleteLockMesh(mod.id);
          lck.position.set(0, 24.0, lockBaseZ);
          fg.add(lck);
          state.clickableMeshes.push(lck);
          g.add(fg);

          populateBins(g, t.bins, 2.8, mod.id, binCenterOffsetZ);
          modGroup.add(g);
          state.animatedDrawers.push({
            group: g,
            facadeGroup: fg,
            ...rails,
            lockMesh: lck,
            lockBaseZ,
            maxSlideZ: fp.outerDepthMm * t.slide,
            moduleId: mod.id,
            isSecondary: t.sec,
          });
        }
      } else if (mod.type === 'split-drawer') {
        const housingGeom = resolveGeometry({
          kind: 'drawer-housing',
          footprint: design.footprint,
          heightU: mod.heightU,
          isSplit: true,
        });
        const housingMesh = new THREE.Mesh(housingGeom, bodyMat);
        housingMesh.castShadow = true;
        housingMesh.receiveShadow = true;
        housingMesh.userData.moduleId = mod.id;
        modGroup.add(housingMesh);
        state.clickableMeshes.push(housingMesh);

        const [leftCols, rightCols] = getSplitDrawerCols(design.footprint);
        const totalSplitCols = leftCols + rightCols;
        const innerSpan = fp.outerWidthMm - 7.6;
        const dividerT = 5.6;
        const leftBayW = ((innerSpan - dividerT) * leftCols) / totalSplitCols;
        const dividerCenterX = -innerSpan / 2 + leftBayW + dividerT / 2;
        const leftInnerLeft = -innerSpan / 2;
        const leftInnerRight = dividerCenterX - dividerT / 2;
        const rightInnerLeft = dividerCenterX + dividerT / 2;
        const rightInnerRight = innerSpan / 2;
        const leftCenterX = (leftInnerLeft + leftInnerRight) / 2;
        const rightCenterX = (rightInnerLeft + rightInnerRight) / 2;
        const frontFaceZ = fp.outerDepthMm / 2 - 2.1;
        const lockBaseZ = frontFaceZ + 1.5;
        const binCenterOffsetZ =
          -fp.outerDepthMm / 2 + 4.0 + 2.2 + (fp.gridRows * GRIDFINITY_PITCH + 1.0) / 2;
        const faceH = modHeight - 12.2;
        const sideWallH = Math.max(18, faceH - 6.0);
        const railY = mod.heightU === 1 ? 23.0 : 28.0;

        const splitSides: Array<{
          side: 'left' | 'right';
          cx: number;
          rL: number;
          rR: number;
          cols: number;
          bins: typeof mod.bins;
          slide: number;
          sec: boolean;
        }> = [
          { side: 'left', cx: leftCenterX, rL: leftInnerLeft + 1.1, rR: leftInnerRight - 1.1, cols: leftCols, bins: mod.bins, slide: 0.72, sec: false },
          { side: 'right', cx: rightCenterX, rL: rightInnerLeft + 1.1, rR: rightInnerRight - 1.1, cols: rightCols, bins: mod.secondaryBins || [], slide: 0.56, sec: true },
        ];
        for (const sp of splitSides) {
          const rails = createTelescopicSlides(modGroup, sp.rL, sp.rR, railY, false, mod.id, drawerMat);
          const g = new THREE.Group();
          g.position.set(sp.cx, 8.2, 0);
          const m = new THREE.Mesh(
            resolveGeometry({
              kind: 'drawer-tray',
              footprint: design.footprint,
              heightU: mod.heightU,
              splitSide: sp.side,
            }),
            charcoalDarkMat,
          );
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.moduleId = mod.id;
          g.add(m);
          state.clickableMeshes.push(m);
          addOrangeDrawerComb(g, Math.min(30, (sp.rR - sp.rL) * 0.4), sideWallH, frontFaceZ - 2.6, mod.id);

          const fg = new THREE.Group();
          const fm = new THREE.Mesh(
            resolveGeometry({
              kind: 'drawer-facade',
              footprint: design.footprint,
              heightU: mod.heightU,
              splitSide: sp.side,
            }),
            drawerMat,
          );
          fm.castShadow = true;
          fm.receiveShadow = true;
          fm.userData.moduleId = mod.id;
          fg.add(fm);
          state.clickableMeshes.push(fm);

          const lck = createCompleteLockMesh(mod.id);
          lck.position.set(0, faceH - 11.0, lockBaseZ);
          fg.add(lck);
          state.clickableMeshes.push(lck);
          if (faceH >= 48) {
            addFacadeLabel(
              fg,
              `${mod.label || (sp.side === 'left' ? tr('VENSTRE', 'LEFT') : tr('HØJRE', 'RIGHT'))} · ${sp.side === 'left' ? tr('V', 'L') : tr('H', 'R')}`,
              0,
              20.0,
              lockBaseZ,
              mod.id,
              42,
            );
          }
          g.add(fg);

          populateBins(g, sp.bins, 2.8, mod.id, binCenterOffsetZ, sp.cols);
          modGroup.add(g);
          state.animatedDrawers.push({
            group: g,
            facadeGroup: fg,
            ...rails,
            lockMesh: lck,
            lockBaseZ,
            maxSlideZ: fp.outerDepthMm * sp.slide,
            moduleId: mod.id,
            isSecondary: sp.sec,
          });
        }
      } else if (mod.type === 'triple-drawer') {
        const housingGeom = resolveGeometry({
          kind: 'drawer-housing',
          footprint: design.footprint,
          heightU: 3,
          isTriple: true,
        });
        const housingMesh = new THREE.Mesh(housingGeom, bodyMat);
        housingMesh.castShadow = true;
        housingMesh.receiveShadow = true;
        housingMesh.userData.moduleId = mod.id;
        modGroup.add(housingMesh);
        state.clickableMeshes.push(housingMesh);

        const trayGeom = resolveGeometry({
          kind: 'drawer-tray',
          footprint: design.footprint,
          heightU: 1,
          isTripleSlice: true,
        });
        const facadeGeom = resolveGeometry({
          kind: 'drawer-facade',
          footprint: design.footprint,
          heightU: 1,
          isTripleSlice: true,
        });
        const frontFaceZ = fp.outerDepthMm / 2 - 2.1;
        const lockBaseZ = frontFaceZ + 1.5;
        const binCenterOffsetZ =
          -fp.outerDepthMm / 2 + 4.0 + 2.2 + (fp.gridRows * GRIDFINITY_PITCH + 1.0) / 2;
        const slideRailX = fp.outerWidthMm / 2 - 4.9;

        const tiers = [
          { y: 80.2, railY: 92.5, bins: mod.bins, tag: '1', slide: 0.78, sec: false },
          { y: 44.2, railY: 56.5, bins: mod.secondaryBins || [], tag: '2', slide: 0.62, sec: true },
          { y: 8.2, railY: 20.5, bins: mod.tertiaryBins || [], tag: '3', slide: 0.46, sec: true },
        ];
        for (const t of tiers) {
          const rails = createTelescopicSlides(modGroup, -slideRailX, slideRailX, t.railY, true, mod.id, drawerMat);
          const g = new THREE.Group();
          g.position.set(0, t.y, 0);
          const m = new THREE.Mesh(trayGeom, charcoalDarkMat);
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.moduleId = mod.id;
          g.add(m);
          state.clickableMeshes.push(m);
          addOrangeDrawerComb(g, Math.min(44, fp.innerWidthMm * 0.4), 22.8, frontFaceZ - 2.6, mod.id);

          const fg = new THREE.Group();
          const fm = new THREE.Mesh(facadeGeom, drawerMat);
          fm.castShadow = true;
          fm.receiveShadow = true;
          fm.userData.moduleId = mod.id;
          fg.add(fm);
          state.clickableMeshes.push(fm);
          addFacadeLabel(
            fg,
            `${mod.label || 'MICRO'} · ${t.tag}`,
            -7.6 - 6.0 - 23.3,
            19.6,
            lockBaseZ,
            mod.id,
            42,
          );
          const lck = createCompleteLockMesh(mod.id, 0.82);
          lck.position.set(0, 19.6, lockBaseZ);
          fg.add(lck);
          state.clickableMeshes.push(lck);
          g.add(fg);

          populateBins(g, t.bins, 2.8, mod.id, binCenterOffsetZ);
          modGroup.add(g);
          state.animatedDrawers.push({
            group: g,
            facadeGroup: fg,
            ...rails,
            lockMesh: lck,
            lockBaseZ,
            maxSlideZ: fp.outerDepthMm * t.slide,
            moduleId: mod.id,
            isSecondary: t.sec,
          });
        }
      } else if (mod.type === 'organizer-case') {
        const caseGeom = resolveGeometry({
          kind: 'organizer-case',
          footprint: design.footprint,
          heightU: mod.heightU,
        });
        const caseMesh = new THREE.Mesh(caseGeom, bodyMat);
        caseMesh.castShadow = true;
        caseMesh.receiveShadow = true;
        caseMesh.userData.moduleId = mod.id;
        modGroup.add(caseMesh);
        state.clickableMeshes.push(caseMesh);
        populateBins(modGroup, mod.bins, 6.0, mod.id);

        // Solid flush dust lid in the EXACT same color as the organizer case body!
        const clearLidGeom = resolveGeometry({
          kind: 'organizer-clear-lid',
          footprint: design.footprint,
        });
        const clearLidMesh = new THREE.Mesh(clearLidGeom, bodyMat);
        clearLidMesh.castShadow = true;
        clearLidMesh.receiveShadow = true;
        clearLidMesh.position.y = modHeight - 5;
        clearLidMesh.userData.moduleId = mod.id;
        modGroup.add(clearLidMesh);
        state.clickableMeshes.push(clearLidMesh);

        // Two front orange flip-over snap-clasps mounted symmetrically on the housing hinge axles
        // (upper hook terminates strictly 0.60 mm BELOW modHeight -> 0 collision with any roof/box above!)
        const rearPinGeom = track(new THREE.CylinderGeometry(0.9, 0.9, 25.0, 12));
        rearPinGeom.rotateZ(Math.PI / 2);
        for (const sx of [-1, 1]) {
          const clasp = new THREE.Mesh(organizerClaspGeom, accentMat);
          clasp.castShadow = true;
          clasp.receiveShadow = true;
          clasp.position.set(
            sx * (fp.outerWidthMm * 0.28),
            modHeight - 16.5,
            fp.outerDepthMm / 2 + 2.4,
          );
          clasp.userData.moduleId = mod.id;
          modGroup.add(clasp);
          state.clickableMeshes.push(clasp);

          // Visible 1.75 mm filament hinge pin passing straight through case knuckle & lid ears!
          const rearPin = new THREE.Mesh(rearPinGeom, accentMat);
          rearPin.position.set(
            sx * (fp.outerWidthMm * 0.28),
            modHeight - 8.0,
            -fp.outerDepthMm / 2 - 2.6,
          );
          rearPin.userData.moduleId = mod.id;
          modGroup.add(rearPin);
        }
      } else if (mod.type === 'tilt-bin') {
        const housingMesh = new THREE.Mesh(
          resolveGeometry({ kind: 'tilt-bin-housing', footprint: design.footprint }),
          bodyMat,
        );
        housingMesh.castShadow = true;
        housingMesh.receiveShadow = true;
        housingMesh.userData.moduleId = mod.id;
        modGroup.add(housingMesh);
        state.clickableMeshes.push(housingMesh);

        // Pivoting hopper anchored at bottom front hinge axis!
        const hopGroup = new THREE.Group();
        hopGroup.position.set(0, 6.0, fp.outerDepthMm / 2 - 8.5);
        const hopMesh = new THREE.Mesh(
          resolveGeometry({
            kind: 'tilt-bin-hopper',
            footprint: design.footprint,
            compartments: mod.subCount || 3,
          }),
          drawerMat,
        );
        hopMesh.castShadow = true;
        hopMesh.receiveShadow = true;
        hopMesh.userData.moduleId = mod.id;
        hopGroup.add(hopMesh);
        state.clickableMeshes.push(hopMesh);
        addFrontLabelPlate(hopGroup, mod.label || tr('VIPPE-RUM', 'TILT-BIN'), 34, 4.4, mod.id);
        modGroup.add(hopGroup);
        state.animatedTilts.push({
          group: hopGroup,
          maxAngleRad: 0.48, // Audited 27.5° collision-free tilt arc (max rear Y = 67mm < 75mm ceiling!)
          moduleId: mod.id,
        });
      } else if (mod.type === 'tool-caddy') {
        const caddyMesh = new THREE.Mesh(
          resolveGeometry({
            kind: 'tool-caddy',
            footprint: design.footprint,
            heightU: mod.heightU,
          }),
          bodyMat,
        );
        caddyMesh.castShadow = true;
        caddyMesh.receiveShadow = true;
        caddyMesh.userData.moduleId = mod.id;
        modGroup.add(caddyMesh);
        state.clickableMeshes.push(caddyMesh);
        populateBins(modGroup, mod.bins, 6.2, mod.id);
      } else if (mod.type === 'cable-spool') {
        const spools = mod.subCount || 3;
        const bodyMesh = new THREE.Mesh(
          resolveGeometry({
            kind: 'cable-spool-body',
            footprint: design.footprint,
            spools,
          }),
          bodyMat,
        );
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.userData.moduleId = mod.id;
        modGroup.add(bodyMesh);
        state.clickableMeshes.push(bodyMesh);

        // Removable spindle axle + visual colored spools seated inside each bay
        const axleMesh = new THREE.Mesh(
          resolveGeometry({ kind: 'cable-spool-axle', footprint: design.footprint }),
          accentMat,
        );
        axleMesh.position.set(0, modHeight * 0.45 - 8.5, -4);
        axleMesh.castShadow = true;
        modGroup.add(axleMesh);

        const spoolColors = ['#ea580c', '#2563eb', '#4d7c5f', '#d97706'];
        const bayW = fp.innerWidthMm / spools;
        for (let i = 0; i < spools; i++) {
          const sx = -fp.innerWidthMm / 2 + bayW * (i + 0.5);
          const reelGeom = track(new THREE.CylinderGeometry(28, 28, Math.max(18, bayW - 14), 24));
          reelGeom.rotateZ(Math.PI / 2);
          const reelMat = track(makeMaterial(spoolColors[i % spoolColors.length], false, 0.5, clipPlanes));
          const reel = new THREE.Mesh(reelGeom, reelMat);
          reel.position.set(sx, modHeight * 0.45, -4);
          reel.castShadow = true;
          reel.userData.moduleId = mod.id;
          modGroup.add(reel);
        }
      } else if (mod.type === 'filament-drybox') {
        const drySpec = getFilamentDryboxSpec(design.footprint);
        const maxSpools = Math.max(1, drySpec.maxSpools || 3);
        const spools = Math.max(1, Math.min(maxSpools, mod.subCount || maxSpools));
        const fitting = mod.filamentFitting || 'pc4-m10';
        const roller = mod.filamentRoller || '608zz-rollers';
        const hasHygro = mod.filamentHygrometer !== false;
        const isSideways = drySpec.isSideways;
        const bodyH = drySpec.bodyH;
        const axleY = drySpec.axleY;
        const hygroY = 44;

        // 1. Drybox main housing body (slim airtight 3.6->6.6 mm walls, 12 mm silica-gel bottom, L=2x sideways or XL=3x 1kg!)
        const bodyMesh = new THREE.Mesh(
          resolveGeometry({
            kind: 'filament-drybox-body',
            footprint: design.footprint,
            spools,
            fitting,
            roller,
            hygrometer: hasHygro,
          }),
          bodyMat,
        );
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.userData.moduleId = mod.id;
        modGroup.add(bodyMesh);
        state.clickableMeshes.push(bodyMesh);

        // 1b. Visual orange indicating silica-gel desiccant beads seated neatly inside the 12 mm bottom chamber!
        const beadGeom = track(new THREE.IcosahedronGeometry(2.1, 1));
        const beadMat = track(
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#f59e0b'),
            emissive: new THREE.Color('#b45309'),
            emissiveIntensity: 0.14,
            roughness: 0.28,
            metalness: 0.05,
            clippingPlanes: clipPlanes,
          }),
        );
        const bedXSpan = isSideways
          ? roller === '608zz-rollers'
            ? 60
            : 122
          : drySpec.innerW - 10;
        const bedZSpan = isSideways
          ? roller === 'alu-16mm'
            ? 140
            : drySpec.innerD - 16
          : roller === '608zz-rollers'
            ? 60
            : 122;
        const colsX = Math.max(4, Math.floor(bedXSpan / 7.5));
        const rowsZ = Math.max(4, Math.floor(bedZSpan / 7.5));
        const beadPositions: Array<[number, number, number]> = [];
        for (let layer = 0; layer < 2; layer++) {
          for (let ix = 0; ix < colsX; ix++) {
            for (let iz = 0; iz < rowsZ; iz++) {
              const jx = (((ix * 37 + iz * 17 + layer * 13) % 11) - 5) * 0.28;
              const jz = (((ix * 19 + iz * 43 + layer * 29) % 11) - 5) * 0.28;
              const bx = -bedXSpan / 2 + ((ix + 0.5) / colsX) * bedXSpan + jx;
              const bz = -bedZSpan / 2 + ((iz + 0.5) / rowsZ) * bedZSpan + jz;
              const by = 8.0 + layer * 3.4 + (((ix + iz) % 3) * 0.35);
              beadPositions.push([bx, by, bz]);
            }
          }
        }
        const beadInst = new THREE.InstancedMesh(beadGeom, beadMat, beadPositions.length);
        const dummy = new THREE.Object3D();
        beadPositions.forEach(([bx, by, bz], idx) => {
          dummy.position.set(bx, by, bz);
          const sc = 0.85 + ((idx * 17) % 5) * 0.08;
          dummy.scale.set(sc, sc * 0.92, sc);
          dummy.updateMatrix();
          beadInst.setMatrixAt(idx, dummy.matrix);
        });
        beadInst.instanceMatrix.needsUpdate = true;
        beadInst.userData.moduleId = mod.id;
        modGroup.add(beadInst);

        // 1c. Perforated snap-in silica-gel retention lid(s) (y = 15.8 .. 17.8 mm) locking all desiccant beads safely inside!
        const silicaLidGeom = resolveGeometry({
          kind: 'filament-drybox-silica-lid',
          footprint: design.footprint,
          roller,
        });
        if (isSideways && roller === 'alu-16mm') {
          for (const lz of [-drySpec.bayPitchMm / 2, drySpec.bayPitchMm / 2]) {
            const silicaLidMesh = new THREE.Mesh(silicaLidGeom, charcoalDarkMat);
            silicaLidMesh.rotation.y = Math.PI / 2;
            silicaLidMesh.position.set(0, 15.8, lz);
            silicaLidMesh.castShadow = true;
            silicaLidMesh.receiveShadow = true;
            silicaLidMesh.userData.moduleId = mod.id;
            modGroup.add(silicaLidMesh);
          }
        } else if (!isSideways && roller === 'alu-16mm') {
          for (const lx of [-drySpec.bayPitchMm, 0, drySpec.bayPitchMm]) {
            const silicaLidMesh = new THREE.Mesh(silicaLidGeom, charcoalDarkMat);
            silicaLidMesh.position.set(lx, 15.8, 0);
            silicaLidMesh.castShadow = true;
            silicaLidMesh.receiveShadow = true;
            silicaLidMesh.userData.moduleId = mod.id;
            modGroup.add(silicaLidMesh);
          }
        } else {
          const silicaLidMesh = new THREE.Mesh(silicaLidGeom, charcoalDarkMat);
          silicaLidMesh.position.set(0, 15.8, 0);
          silicaLidMesh.castShadow = true;
          silicaLidMesh.receiveShadow = true;
          silicaLidMesh.userData.moduleId = mod.id;
          modGroup.add(silicaLidMesh);
        }

        // 2. Printable TPU 95A perimeter gasket seal seated inside top groove (bright orange-amber rubber!)
        const tpuMat = track(
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#f97316'),
            roughness: 0.78,
            metalness: 0.02,
            clippingPlanes: clipPlanes,
          }),
        );
        const gasketMesh = new THREE.Mesh(
          resolveGeometry({ kind: 'filament-drybox-gasket', footprint: design.footprint }),
          tpuMat,
        );
        gasketMesh.position.y = bodyH - 2.0;
        gasketMesh.userData.moduleId = mod.id;
        modGroup.add(gasketMesh);

        // 3. Airtight compression lid in the exact same solid color as the drybox!
        const lidMesh = new THREE.Mesh(
          resolveGeometry({ kind: 'filament-drybox-lid', footprint: design.footprint }),
          bodyMat,
        );
        lidMesh.castShadow = true;
        lidMesh.receiveShadow = true;
        lidMesh.position.y = bodyH;
        lidMesh.userData.moduleId = mod.id;
        modGroup.add(lidMesh);
        state.clickableMeshes.push(lidMesh);

        // 4. 4x PETG Compression Snap-Latches (2 front, 2 back) clamping the lid down onto the TPU gasket!
        const clampGeom = resolveGeometry({ kind: 'filament-drybox-clamp' });
        for (const sz of [-1, 1]) {
          for (const sx of [-1, 1]) {
            const clamp = new THREE.Mesh(clampGeom, accentMat);
            clamp.castShadow = true;
            clamp.position.set(
              sx * (fp.outerWidthMm * 0.30),
              bodyH - 11.0,
              sz * (fp.outerDepthMm / 2 + 2.4),
            );
            if (sz < 0) clamp.rotation.y = Math.PI;
            clamp.userData.moduleId = mod.id;
            modGroup.add(clamp);
            state.clickableMeshes.push(clamp);
          }
        }

        // 5. Roller / Axle Hardware + ALWAYS Standard 1 kg Filament Spools (Ø200 × 67 mm)!
        const metalMat = track(
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#cbd5e1'),
            roughness: 0.25,
            metalness: 0.88,
            clippingPlanes: clipPlanes,
          }),
        );
        const aluMat = track(
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#d4d8de'),
            roughness: 0.28,
            metalness: 0.86,
            clippingPlanes: clipPlanes,
          }),
        );
        const bearingShieldMat = track(
          new THREE.MeshStandardMaterial({
            color: new THREE.Color('#525866'),
            roughness: 0.35,
            metalness: 0.72,
            clippingPlanes: clipPlanes,
          }),
        );
        const capMat = track(makeMaterial('#18181b', false, 0.4, clipPlanes));
        const flangeMat = track(makeMaterial('#1f2328', false, 0.55, clipPlanes));

        const spoolR = drySpec.maxSpoolDiameterMm / 2; // Always 100 mm (Ø200 mm 1 kg spool!)
        const spoolThick = drySpec.spoolWidthMm; // Always 67 mm (1 kg spool!)
        const bayPitch = drySpec.bayPitchMm;
        const filColors = ['#ea580c', '#2563eb', '#16a34a'];

        if (isSideways) {
          // L (231×190 mm): 2x 1 kg spools rotated 90° sideways (diameter along X, stacked along Z!)
          const pitchL = roller === '608zz-rollers' ? 73.2 : bayPitch;
          const spoolCentersZ =
            roller === 'alu-16mm'
              ? spools === 1
                ? [-bayPitch / 2]
                : [-bayPitch / 2, bayPitch / 2]
              : spools === 1
                ? [0]
                : [-pitchL / 2, pitchL / 2];

          if (roller === 'alu-16mm') {
            const aluTubeG = track(new THREE.CylinderGeometry(8.0, 8.0, drySpec.alu16CutLengthMm, 28));
            aluTubeG.rotateX(Math.PI / 2);
            const capG = resolveGeometry({ kind: 'filament-drybox-alu-cap' });
            for (const sz of spoolCentersZ) {
              const aluTube = new THREE.Mesh(aluTubeG, aluMat);
              aluTube.position.set(0, axleY, sz);
              aluTube.castShadow = true;
              modGroup.add(aluTube);
              for (const side of [-1, 1]) {
                const cap = new THREE.Mesh(capG, accentMat);
                cap.rotation.x = side > 0 ? -Math.PI / 2 : Math.PI / 2;
                cap.position.set(0, axleY, sz + side * (drySpec.alu16CutLengthMm / 2 + 1.0));
                modGroup.add(cap);
              }
            }
          } else if (roller === '608zz-rollers') {
            const outerRaceG = track(new THREE.CylinderGeometry(11.0, 11.0, 7.0, 24));
            outerRaceG.rotateX(Math.PI / 2);
            const shieldG = track(new THREE.CylinderGeometry(9.2, 9.2, 7.2, 24));
            shieldG.rotateX(Math.PI / 2);
            const pinG = track(new THREE.CylinderGeometry(3.9, 3.9, 11.4, 16));
            pinG.rotateX(Math.PI / 2);
            for (const sz of spoolCentersZ) {
              for (const sideZ of [-31.5, 31.5]) {
                for (const bx of [-drySpec.bearingZ, drySpec.bearingZ]) {
                  const bOuter = new THREE.Mesh(outerRaceG, metalMat);
                  bOuter.position.set(bx, drySpec.bearingY, sz + sideZ);
                  modGroup.add(bOuter);
                  const bShield = new THREE.Mesh(shieldG, bearingShieldMat);
                  bShield.position.set(bx, drySpec.bearingY, sz + sideZ);
                  modGroup.add(bShield);
                  const bPin = new THREE.Mesh(pinG, accentMat);
                  bPin.position.set(bx, drySpec.bearingY, sz + sideZ);
                  modGroup.add(bPin);
                }
              }
            }
          } else {
            const axleMesh = new THREE.Mesh(
              resolveGeometry({ kind: 'filament-drybox-axle', footprint: design.footprint }),
              charcoalDarkMat,
            );
            axleMesh.rotation.y = Math.PI / 2;
            axleMesh.position.set(0, axleY - 14.0, 0);
            axleMesh.castShadow = true;
            modGroup.add(axleMesh);
          }

          for (let i = 0; i < spools; i++) {
            const sz = spoolCentersZ[i];
            const coilG = track(new THREE.CylinderGeometry(spoolR - 5, spoolR - 5, spoolThick - 6, 32));
            coilG.rotateX(Math.PI / 2);
            const coilM = track(makeMaterial(filColors[i % filColors.length], false, 0.42, clipPlanes));
            const coil = new THREE.Mesh(coilG, coilM);
            coil.position.set(0, axleY, sz);
            modGroup.add(coil);
            const rimG = track(new THREE.CylinderGeometry(spoolR, spoolR, 2.5, 32));
            rimG.rotateX(Math.PI / 2);
            for (const side of [-1, 1]) {
              const rim = new THREE.Mesh(rimG, flangeMat);
              rim.position.set(0, axleY, sz + side * (spoolThick / 2 - 1.25));
              modGroup.add(rim);
            }
            if (fitting === 'pc4-m10') {
              const hexG = track(new THREE.CylinderGeometry(6.8, 6.8, 7.0, 6));
              hexG.rotateZ(Math.PI / 2);
              const hexMesh = new THREE.Mesh(hexG, metalMat);
              hexMesh.position.set(fp.outerWidthMm / 2 + 8.5, axleY, sz);
              modGroup.add(hexMesh);
              const colletG = track(new THREE.CylinderGeometry(4.8, 4.8, 4.5, 16));
              colletG.rotateZ(Math.PI / 2);
              const colletMesh = new THREE.Mesh(colletG, capMat);
              colletMesh.position.set(fp.outerWidthMm / 2 + 13.8, axleY, sz);
              modGroup.add(colletMesh);
            }
          }
        } else {
          // XL (231×232 mm): up to 3x 1 kg spools side-by-side along X!
          const pitchXL = roller === '608zz-rollers' ? 73.2 : bayPitch;
          const spoolCentersX =
            roller === 'alu-16mm'
              ? spools === 1
                ? [0]
                : spools === 2
                  ? [-bayPitch, bayPitch]
                  : [-bayPitch, 0, bayPitch]
              : Array.from({ length: spools }, (_, i) => (i - (spools - 1) / 2) * pitchXL);

          if (roller === 'alu-16mm') {
            const aluTubeG = track(new THREE.CylinderGeometry(8.0, 8.0, drySpec.alu16CutLengthMm, 28));
            aluTubeG.rotateZ(Math.PI / 2);
            const capG = resolveGeometry({ kind: 'filament-drybox-alu-cap' });
            for (const sx of spoolCentersX) {
              const aluTube = new THREE.Mesh(aluTubeG, aluMat);
              aluTube.position.set(sx, axleY, 0);
              aluTube.castShadow = true;
              modGroup.add(aluTube);
              for (const side of [-1, 1]) {
                const cap = new THREE.Mesh(capG, accentMat);
                cap.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
                cap.position.set(sx + side * (drySpec.alu16CutLengthMm / 2 + 1.0), axleY, 0);
                modGroup.add(cap);
              }
            }
          } else if (roller === '608zz-rollers') {
            const outerRaceG = track(new THREE.CylinderGeometry(11.0, 11.0, 7.0, 24));
            outerRaceG.rotateZ(Math.PI / 2);
            const shieldG = track(new THREE.CylinderGeometry(9.2, 9.2, 7.2, 24));
            shieldG.rotateZ(Math.PI / 2);
            const pinG = track(new THREE.CylinderGeometry(3.9, 3.9, 11.4, 16));
            pinG.rotateZ(Math.PI / 2);
            for (const sx of spoolCentersX) {
              for (const sideX of [-31.5, 31.5]) {
                for (const bz of [-drySpec.bearingZ, drySpec.bearingZ]) {
                  const bOuter = new THREE.Mesh(outerRaceG, metalMat);
                  bOuter.position.set(sx + sideX, drySpec.bearingY, bz);
                  modGroup.add(bOuter);
                  const bShield = new THREE.Mesh(shieldG, bearingShieldMat);
                  bShield.position.set(sx + sideX, drySpec.bearingY, bz);
                  modGroup.add(bShield);
                  const bPin = new THREE.Mesh(pinG, accentMat);
                  bPin.position.set(sx + sideX, drySpec.bearingY, bz);
                  modGroup.add(bPin);
                }
              }
            }
          } else {
            const axleMesh = new THREE.Mesh(
              resolveGeometry({ kind: 'filament-drybox-axle', footprint: design.footprint }),
              charcoalDarkMat,
            );
            axleMesh.position.set(0, axleY - 14.0, 0);
            axleMesh.castShadow = true;
            modGroup.add(axleMesh);
          }

          for (let i = 0; i < spools; i++) {
            const sx = spoolCentersX[i];
            const coilG = track(new THREE.CylinderGeometry(spoolR - 5, spoolR - 5, spoolThick - 6, 32));
            coilG.rotateZ(Math.PI / 2);
            const coilM = track(makeMaterial(filColors[i % filColors.length], false, 0.42, clipPlanes));
            const coil = new THREE.Mesh(coilG, coilM);
            coil.position.set(sx, axleY, 0);
            modGroup.add(coil);
            const rimG = track(new THREE.CylinderGeometry(spoolR, spoolR, 2.5, 32));
            rimG.rotateZ(Math.PI / 2);
            for (const side of [-1, 1]) {
              const rim = new THREE.Mesh(rimG, flangeMat);
              rim.position.set(sx + side * (spoolThick / 2 - 1.25), axleY, 0);
              modGroup.add(rim);
            }
            if (fitting === 'pc4-m10') {
              const hexG = track(new THREE.CylinderGeometry(6.8, 6.8, 7.0, 6));
              hexG.rotateX(Math.PI / 2);
              const hexMesh = new THREE.Mesh(hexG, metalMat);
              hexMesh.position.set(sx, axleY, fp.outerDepthMm / 2 + 8.5);
              modGroup.add(hexMesh);
              const colletG = track(new THREE.CylinderGeometry(4.8, 4.8, 4.5, 16));
              colletG.rotateX(Math.PI / 2);
              const colletMesh = new THREE.Mesh(colletG, capMat);
              colletMesh.position.set(sx, axleY, fp.outerDepthMm / 2 + 13.8);
              modGroup.add(colletMesh);
            }
          }
        }

        // 6. Visual round mini digital hygrometer seated in front Ø41.5 mm cutout
        if (hasHygro) {
          const hBezelG = track(new THREE.CylinderGeometry(22.5, 22.5, 3.0, 28));
          hBezelG.rotateX(Math.PI / 2);
          const hBezel = new THREE.Mesh(hBezelG, capMat);
          hBezel.position.set(0, hygroY, fp.outerDepthMm / 2 + 4.5);
          modGroup.add(hBezel);
          const lcdG = track(new THREE.CylinderGeometry(18.5, 18.5, 0.8, 28));
          lcdG.rotateX(Math.PI / 2);
          const lcdMat = track(makeMaterial('#cbd5e1', false, 0.2, clipPlanes));
          const lcd = new THREE.Mesh(lcdG, lcdMat);
          lcd.position.set(0, hygroY, fp.outerDepthMm / 2 + 6.1);
          modGroup.add(lcd);
        }
      } else if (mod.type === 'sustainer') {
        const bodyGeom = resolveGeometry({
          kind: 'sustainer-body',
          footprint: design.footprint,
          heightU: mod.heightU,
        });
        const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.userData.moduleId = mod.id;
        modGroup.add(bodyMesh);
        state.clickableMeshes.push(bodyMesh);

        addFrontLabelPlate(
          modGroup,
          mod.label,
          modHeight - 16,
          fp.outerDepthMm / 2 + 0.15,
          mod.id,
        );
        populateBins(modGroup, mod.bins, 6.2, mod.id);
      } else {
        // open-tray
        const trayGeom = resolveGeometry({
          kind: 'open-tray',
          footprint: design.footprint,
        });
        const trayMesh = new THREE.Mesh(trayGeom, bodyMat);
        trayMesh.castShadow = true;
        trayMesh.receiveShadow = true;
        trayMesh.userData.moduleId = mod.id;
        modGroup.add(trayMesh);
        state.clickableMeshes.push(trayMesh);
        populateBins(modGroup, mod.bins, 6.0, mod.id);
      }

      // Flush underside compliant click-lock latch recessed inside bottom pocket (zero exterior protrusion!)
      addUndersideSlideLatches(modGroup);

      // Subtle orange selection wireframe frame around the selected module
      if (isSelected) {
        const selBox = track(
          new THREE.EdgesGeometry(
            new THREE.BoxGeometry(
              fp.outerWidthMm + 6,
              modHeight + 2,
              fp.outerDepthMm + 6,
            ),
          ),
        );
        const selMat = track(
          new THREE.LineBasicMaterial({ color: '#ea580c', transparent: true, opacity: 0.75 }),
        );
        const selLines = new THREE.LineSegments(selBox, selMat);
        selLines.position.y = modHeight / 2;
        modGroup.add(selLines);
      }

      state.stackGroup.add(modGroup);
      state.animatedLayers.push({
        group: modGroup,
        baseY: currentY,
        layerIndex: layerIdx++,
      });
      currentY += modHeight;
    }

    // C. ROOF / LID + OPTIONAL HANDLE (skipped cleanly when design.roof === 'no-lid')
    const roofGroup = new THREE.Group();
    if (design.roof !== 'no-lid') {
      const roofGeom = resolveGeometry({
        kind: 'roof',
        footprint: design.footprint,
        roofType: design.roof,
      });
      const roofMesh = new THREE.Mesh(roofGeom, baseBodyMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      roofGroup.add(roofMesh);
      // Identical flush underside compliant click-lock latch recessed inside top lid's bottom pocket!
      addUndersideSlideLatches(roofGroup);

      if (ROOF_META[design.roof].hasHandle) {
        const handleGeom = resolveGeometry({
          kind: 'handle',
          footprint: design.footprint,
        });
        // Sculpted dark charcoal carry handle ALWAYS centered on the roof (X=0, Z=0)!
        const handleMesh = new THREE.Mesh(handleGeom, charcoalDarkMat);
        handleMesh.castShadow = true;
        handleMesh.receiveShadow = true;
        handleMesh.position.set(0, ROOF_META[design.roof].heightMm, 0);
        roofGroup.add(handleMesh);
      }
    }

    roofGroup.visible = design.roof !== 'no-lid' && !animRef.current.hideRoof;
    state.stackGroup.add(roofGroup);
    state.roofGroup = roofGroup;
    state.animatedLayers.push({
      group: roofGroup,
      baseY: currentY,
      layerIndex: layerIdx++,
    });

    // Update orbit target smoothly to vertical center of stack
    const midY = Math.max(80, currentY * 0.5);
    state.controls.target.set(0, midY, 0);
  }, [design, selectedModuleId, cadLibrary, lang, tr]);

  const setCameraPreset = (preset: CameraPreset) => {
    const state = sceneRef.current;
    if (!state) return;
    const midY = Math.max(80, totalHeightMm * 0.48);
    const dist = Math.max(totalHeightMm, totalWidthMm, totalDepthMm) * 1.75 + 140;
    state.controls.target.set(0, midY, 0);

    switch (preset) {
      case 'iso':
        state.camera.position.set(dist * 0.68, midY + dist * 0.45, dist * 0.78);
        break;
      case 'front':
        state.camera.position.set(0, midY + 25, dist * 1.05);
        break;
      case 'top':
        state.camera.position.set(0, midY + dist * 1.15, dist * 0.25);
        break;
      case 'side':
        state.camera.position.set(dist * 1.05, midY + 30, 0);
        break;
    }
    state.controls.update();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#ecebe7]">
      {/* WebGL Canvas Host */}
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Top-Left Live Dimensions & Estimate Pills */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-stone-300/80 bg-white/90 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur-md">
          <Maximize2 className="h-3.5 w-3.5 text-orange-600" />
          <span className="font-mono font-semibold text-stone-900">
            {totalWidthMm} × {totalDepthMm} × {totalHeightMm} mm
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-stone-300/80 bg-white/90 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur-md">
          <span className="font-mono font-semibold text-stone-900">
            {totalGrams >= 1000
              ? `${(totalGrams / 1000).toFixed(2)} kg`
              : `${totalGrams} g`}
          </span>
          <span className="text-stone-300">·</span>
          <span className="font-mono text-stone-600">{totalMinutesLabel}</span>
        </div>
        <div className="hidden items-center gap-1.5 rounded-lg border border-stone-300/80 bg-white/85 px-2.5 py-1.5 text-[11px] text-stone-500 shadow-sm backdrop-blur-md 2xl:flex">
          <Box className="h-3.5 w-3.5 text-stone-400" />
          <span>{tr('Klik på en body for at designe indmad', 'Click a module to design its interior')}</span>
        </div>
      </div>

      {/* Top-Right Camera Presets + Section Cut Toggle */}
      <div className="absolute right-4 top-4 flex items-center gap-1 rounded-lg border border-stone-300/80 bg-white/90 p-1 shadow-sm backdrop-blur-md">
        {(
          [
            ['iso', '3D'],
            ['front', tr('Front', 'Front')],
            ['side', tr('Side', 'Side')],
            ['top', tr('Top', 'Top')],
          ] as Array<[CameraPreset, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setCameraPreset(id)}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            title={tr(`Kamera: ${label}`, `Camera: ${label}`)}
          >
            {label}
          </button>
        ))}
        <div className="mx-0.5 h-4 w-px bg-stone-200" />
        <button
          onClick={() => setHideRoof((v) => !v)}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
            hideRoof
              ? 'bg-orange-100 text-orange-800'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
          title={tr('Vis eller skjul top-låg', 'Show or hide top lid')}
        >
          {hideRoof ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{tr('Låg', 'Lid')}</span>
        </button>
        <button
          onClick={() => setSectionEnabled((v) => !v)}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
            sectionEnabled
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
          }`}
          title={tr('Lav tværsnit (Section Cut) for at se ind i skuffer, låse og skinner', 'Toggle section cut to inspect drawers, locks and rails')}
        >
          <Scissors className="h-3.5 w-3.5" />
          <span>{tr('Snit', 'Section')}</span>
        </button>
      </div>

      {/* Floating CAD Section Cut Control Panel (when Snit is enabled) */}
      {sectionEnabled && (
        <div className="absolute right-4 top-16 z-20 w-72 rounded-xl border border-orange-300 bg-white/95 p-3 shadow-lg backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
              <Scissors className="h-3.5 w-3.5 text-orange-600" />
              <span>{tr('3D Tværsnit (Section Cut)', '3D Section Cut')}</span>
            </div>
            <button
              onClick={() => setSectionFlip((f) => !f)}
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700 transition hover:border-orange-400 hover:text-orange-700"
              title={tr('Vend hvilken halvdel af modellen der skæres væk', 'Flip which half of the model is cut away')}
            >
              <ArrowLeftRight className="h-3 w-3" />
              <span>{tr('Vend', 'Flip')}</span>
            </button>
          </div>

          {/* Axis selector: X (Side-til-side), Z (Frem/Tilbage), Y (Op/Ned) */}
          <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1">
            {(
              [
                ['x', tr('X · Side', 'X · Side')],
                ['z', tr('Z · Frem/Bag', 'Z · Front/Back')],
                ['y', tr('Y · Op/Ned', 'Y · Up/Down')],
              ] as Array<[SectionAxis, string]>
            ).map(([axis, label]) => (
              <button
                key={axis}
                onClick={() => {
                  setSectionAxis(axis);
                  setSectionRatio(0.5);
                }}
                className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition ${
                  sectionAxis === axis
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Smooth Position Slider with live mm readout */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-stone-500">{sectionBounds.label}</span>
              <span className="font-mono font-bold text-orange-700">
                {sectionPosMm} mm
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={sectionRatio}
              onChange={(e) => setSectionRatio(parseFloat(e.target.value))}
              className="h-2 w-full cursor-pointer accent-orange-600"
            />
            <div className="flex justify-between font-mono text-[10px] text-stone-400">
              <span>{sectionBounds.min} mm</span>
              <button
                onClick={() => setSectionRatio(0.5)}
                className="text-orange-600 hover:underline"
              >
                {tr('Midt', 'Center')}
              </button>
              <span>{sectionBounds.max} mm</span>
            </div>
          </div>

          {/* 1-click mechanical inspection presets */}
          <div className="mt-2.5 flex items-center gap-1 border-t border-stone-100 pt-2">
            <span className="text-[10px] font-medium text-stone-400">{tr('Vis:', 'View:')}</span>
            <button
              onClick={() => {
                setSectionAxis('x');
                setSectionRatio(0.5);
                setSectionFlip(false);
              }}
              className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-orange-100 hover:text-orange-800"
            >
              {tr('Lås (Midt)', 'Lock (Center)')}
            </button>
            <button
              onClick={() => {
                setSectionAxis('z');
                setSectionRatio(0.36);
                setSectionFlip(false);
                setCameraPreset('front');
              }}
              className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-orange-100 hover:text-orange-800"
            >
              {tr('Skuffeskinner', 'Drawer Rails')}
            </button>
            <button
              onClick={() => {
                setSectionAxis('y');
                setSectionRatio(0.62);
                setSectionFlip(false);
                setCameraPreset('iso');
              }}
              className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-orange-100 hover:text-orange-800"
            >
              {tr('Vandret snit', 'Horizontal Cut')}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Inspection Controls */}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3.5 rounded-xl border border-stone-300/90 bg-white/95 px-4 py-2.5 shadow-md backdrop-blur-md">
        <button
          onClick={() => setDrawerOpen((v) => (v > 0.02 ? 0 : 0.65))}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
            drawerOpen <= 0.02
              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300'
              : 'bg-orange-50 text-orange-800 ring-1 ring-orange-300'
          }`}
          title={tr('Lås skufferne (0%) eller lås op og træk ud', 'Lock drawers (0%) or unlock and slide open')}
        >
          {drawerOpen <= 0.02 ? (
            <>
              <Lock className="h-3.5 w-3.5" />
              <span>{tr('Låst', 'Locked')}</span>
            </>
          ) : (
            <>
              <LockOpen className="h-3.5 w-3.5" />
              <span>{tr('Ulåst', 'Unlocked')}</span>
            </>
          )}
        </button>

        <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
          <SlidersHorizontal className="h-3.5 w-3.5 text-orange-600" />
          <span className="whitespace-nowrap">{tr('Skuffer', 'Drawers')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={drawerOpen}
            onChange={(e) => setDrawerOpen(parseFloat(e.target.value))}
            className="h-1.5 w-24 cursor-pointer accent-orange-600"
          />
          <span className="w-8 text-right font-mono text-[11px] text-stone-500">
            {Math.round(drawerOpen * 100)}%
          </span>
        </label>

        <div className="h-4 w-px bg-stone-200" />

        <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
          <Layers className="h-3.5 w-3.5 text-orange-600" />
          <span className="whitespace-nowrap">{tr('Eksploder', 'Explode')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explode}
            onChange={(e) => setExplode(parseFloat(e.target.value))}
            className="h-1.5 w-20 cursor-pointer accent-orange-600"
          />
          <span className="w-8 text-right font-mono text-[11px] text-stone-500">
            {Math.round(explode * 100)}%
          </span>
        </label>

        <div className="h-4 w-px bg-stone-200" />

        <button
          onClick={() => setExplodeDrawer((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
            explodeDrawer
              ? 'bg-orange-600 text-white shadow-xs'
              : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
          }`}
          title={tr('Skil skuffen ad i 3D (Hus · 2-delte Guide rails · Skuffekasse · Klik-på Facade & Dreje-greb)', 'Explode drawer assembly in 3D (Housing · 2-part Guide Rails · Drawer Tray · Snap-on Facade & Rotary Knob)')}
        >
          <Box className="h-3.5 w-3.5" />
          <span>{tr('Skil skuffe', 'Explode Drawer')}</span>
        </button>

        <div className="h-4 w-px bg-stone-200" />
        <button
          onClick={() => {
            const st = sceneRef.current;
            if (!st) return;
            st.renderer.render(st.scene, st.camera);
            const dataUrl = st.renderer.domElement.toDataURL('image/png');
            const a = document.createElement('a');
            const slug = design.name
              .toLowerCase()
              .replace(/[^a-z0-9æøå]+/gi, '-')
              .replace(/(^-|-$)/g, '');
            a.href = dataUrl;
            a.download = `ModuBox_${design.footprint}_${slug || 'snapshot'}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
          title={tr('Gem skarpt PNG-billede af nuværende 3D-visning / 3D-snit', 'Save crisp PNG snapshot of current 3D view / section cut')}
        >
          <Camera className="h-3.5 w-3.5 text-orange-600" />
          <span className="hidden sm:inline">{tr('Gem billede', 'Save Image')}</span>
        </button>

        {(drawerOpen !== 0 || explode !== 0 || explodeDrawer || hideRoof || sectionEnabled) && (
          <>
            <div className="h-4 w-px bg-stone-200" />
            <button
              onClick={() => {
                setDrawerOpen(0);
                setExplode(0);
                setExplodeDrawer(false);
                setHideRoof(false);
                setSectionEnabled(false);
              }}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
              title={tr('Lås skuffer, saml stakken og nulstil snit', 'Lock drawers, collapse stack and reset section cut')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{tr('Nulstil', 'Reset')}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
