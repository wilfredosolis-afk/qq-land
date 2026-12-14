import * as THREE from 'three';

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'aoMap',
  'lightMap',
  'envMap',
] as const;

export interface MatrixFreezeStats {
  frozenCount: number;
  dynamicCount: number;
}

export interface SubtreeDisposeStats {
  geometriesDisposed: number;
  materialsDisposed: number;
  texturesDisposed: number;
}

/**
 * Bakes world matrices once across a static world/biome subtree and disables per-frame
 * matrix recomputation (`matrixAutoUpdate = false`) on every static Object3D/Mesh,
 * while preserving `matrixAutoUpdate = true` on explicitly marked animated/interactive
 * subtrees (`dynamicRoots` and all their descendants).
 *
 * Note: Three.js `Object3D.updateMatrixWorld()` still traverses children of a frozen parent,
 * so dynamic objects nested inside a frozen biome group continue animating smoothly!
 */
export function freezeStaticSubtree(
  root: THREE.Object3D,
  dynamicRoots?: ReadonlySet<THREE.Object3D>,
): MatrixFreezeStats {
  root.updateMatrixWorld(true);

  let frozenCount = 0;
  let dynamicCount = 0;

  const visit = (node: THREE.Object3D): void => {
    if (dynamicRoots?.has(node)) {
      node.traverse((child) => {
        child.matrixAutoUpdate = true;
        dynamicCount++;
      });
      return;
    }

    node.matrixAutoUpdate = false;
    frozenCount++;

    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };

  visit(root);
  return { frozenCount, dynamicCount };
}

/**
 * Collects every persistent shared Material, Texture, Geometry, and disposable owned by
 * `WorldMaterials` plus any module-level shared creature resources so seed-reset disposal
 * never frees shared assets reused across world rebuilds.
 */
export function collectProtectedResources(
  mats: Record<string, unknown>,
  extraResources?: Iterable<unknown>,
): Set<unknown> {
  const protectedSet = new Set<unknown>();

  const registerMaterial = (mat: unknown): void => {
    if (!mat || typeof mat !== 'object') return;
    protectedSet.add(mat);
    const matRec = mat as Record<string, unknown>;
    for (let i = 0; i < MATERIAL_TEXTURE_SLOTS.length; i++) {
      const tex = matRec[MATERIAL_TEXTURE_SLOTS[i]];
      if (tex) protectedSet.add(tex);
    }
    const uniforms = matRec.uniforms as Record<string, { value?: unknown }> | undefined;
    if (uniforms && typeof uniforms === 'object') {
      for (const key in uniforms) {
        const val = uniforms[key]?.value;
        if (val && typeof val === 'object' && 'isTexture' in val) {
          protectedSet.add(val);
        }
      }
    }
  };

  for (const key in mats) {
    const val = mats[key];
    if (!val) continue;
    if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) {
        protectedSet.add(val[i]);
        registerMaterial(val[i]);
      }
    } else if (typeof val === 'object') {
      protectedSet.add(val);
      registerMaterial(val);
    }
  }

  if (extraResources) {
    for (const res of extraResources) {
      if (!res) continue;
      protectedSet.add(res);
      registerMaterial(res);
    }
  }

  return protectedSet;
}

/**
 * Walks an Object3D subtree (e.g. `worldGroup` before a "New World" seed reset) and
 * disposes every non-protected BufferGeometry, Material, and private Texture (such as
 * per-world CanvasTextures) cleanly once without touching shared `WorldMaterials` or
 * module-cached creature geometry/materials.
 */
export function disposeObjectSubtree(
  root: THREE.Object3D,
  protectedResources: ReadonlySet<unknown>,
): SubtreeDisposeStats {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const seenTexs = new Set<THREE.Texture>();

  const inspectMaterial = (mat: THREE.Material): void => {
    if (protectedResources.has(mat) || seenMats.has(mat)) return;
    seenMats.add(mat);
    const rec = mat as unknown as Record<string, unknown>;
    for (let i = 0; i < MATERIAL_TEXTURE_SLOTS.length; i++) {
      const tex = rec[MATERIAL_TEXTURE_SLOTS[i]] as THREE.Texture | undefined;
      if (tex && tex.isTexture && !protectedResources.has(tex)) {
        seenTexs.add(tex);
      }
    }
    const uniforms = rec.uniforms as Record<string, { value?: unknown }> | undefined;
    if (uniforms && typeof uniforms === 'object') {
      for (const key in uniforms) {
        const val = uniforms[key]?.value as THREE.Texture | undefined;
        if (val && val.isTexture && !protectedResources.has(val)) {
          seenTexs.add(val);
        }
      }
    }
  };

  root.traverse((obj) => {
    const anyObj = obj as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (anyObj.geometry && !protectedResources.has(anyObj.geometry)) {
      seenGeos.add(anyObj.geometry);
    }
    if (Array.isArray(anyObj.material)) {
      for (let i = 0; i < anyObj.material.length; i++) {
        if (anyObj.material[i]) inspectMaterial(anyObj.material[i]);
      }
    } else if (anyObj.material) {
      inspectMaterial(anyObj.material);
    }
  });

  seenTexs.forEach((tex) => tex.dispose());
  seenMats.forEach((mat) => mat.dispose());
  seenGeos.forEach((geo) => geo.dispose());

  return {
    geometriesDisposed: seenGeos.size,
    materialsDisposed: seenMats.size,
    texturesDisposed: seenTexs.size,
  };
}

/**
 * Pre-compiles WebGL shader programs upfront while the Title screen / load transition is
 * showing so custom biome shaders (Sunspire Dunes sand, Oasis water, Frostglen snow/aurora,
 * Rainbow Waterfall Cove, Sanctuary Party) never stall the first time the player pans toward them.
 */
export function precompileSceneShaders(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  tempVisibleObjects: readonly (THREE.Object3D | null | undefined)[] = [],
): void {
  const restore: Array<{ obj: THREE.Object3D; visible: boolean }> = [];
  const revealSubtree = (root: THREE.Object3D): void => {
    root.traverse((node) => {
      if (!node.visible) {
        restore.push({ obj: node, visible: false });
        node.visible = true;
      }
    });
  };
  for (let i = 0; i < tempVisibleObjects.length; i++) {
    const obj = tempVisibleObjects[i];
    if (obj) revealSubtree(obj);
  }
  try {
    scene.updateMatrixWorld(false);
    renderer.compile(scene, camera);
  } catch {
    // Graceful no-op in restricted/headless contexts
  } finally {
    for (let i = restore.length - 1; i >= 0; i--) {
      restore[i].obj.visible = restore[i].visible;
    }
  }
}
