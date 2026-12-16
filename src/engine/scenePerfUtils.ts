import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

export interface StaticBatchStats {
  bucketsMerged: number;
  meshesRemoved: number;
  meshesCreated: number;
  geometriesDisposed: number;
}

export interface StaticBatchOptions {
  /** Subtrees (nodes and all descendants) excluded from merging (animated/toggled parts). */
  excludeRoots?: ReadonlySet<THREE.Object3D>;
  /** Shared geometries/materials that must never be disposed when replaced. */
  protectedResources?: ReadonlySet<unknown>;
  /**
   * When true, batches inside `root` even if `root.visible === false` (still skips hidden
   * descendant subtrees so toggled sub-groups like `interiorGroup` or `buriedMound` stay separate).
   */
  includeHiddenRoot?: boolean;
  /** Optional prefix used when naming generated merged meshes for GLB export clarity. */
  namePrefix?: string;
}

const BATCH_CORE_ATTRS = ['position', 'normal', 'uv', 'color'] as const;

function flipNonIndexedWinding(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  if (!pos) return;
  for (const attrName of Object.keys(geo.attributes)) {
    const attr = geo.attributes[attrName] as THREE.BufferAttribute;
    const itemSize = attr.itemSize;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      for (let k = 0; k < itemSize; k++) {
        const idx1 = (i + 1) * itemSize + k;
        const idx2 = (i + 2) * itemSize + k;
        const tmp = attr.array[idx1];
        (attr.array as Float32Array)[idx1] = attr.array[idx2];
        (attr.array as Float32Array)[idx2] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

function flipIndexedWinding(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const arr = index.array as Uint16Array | Uint32Array;
  for (let i = 0; i + 2 < index.count; i += 3) {
    const tmp = arr[i + 1];
    arr[i + 1] = arr[i + 2];
    arr[i + 2] = tmp;
  }
  index.needsUpdate = true;
}

/**
 * Safely merges static, opaque, single-material leaf `THREE.Mesh` descendants sharing identical
 * `(material, shadow flags, renderOrder, layers, core vertex attributes)` inside `root` into
 * one batched mesh per bucket. Preserves frustum/distance culling boundaries, `GLTFExporter`
 * parent group names, animated `excludeRoots`, `InstancedMesh`/`Sprite`/`Points`/`ShaderMaterial`
 * nodes, mirrored winding, and shared `protectedResources`.
 */
export function batchStaticMeshesByMaterial(
  root: THREE.Object3D,
  options: StaticBatchOptions = {},
): StaticBatchStats {
  const stats: StaticBatchStats = {
    bucketsMerged: 0,
    meshesRemoved: 0,
    meshesCreated: 0,
    geometriesDisposed: 0,
  };
  if (!root || (!root.visible && !options.includeHiddenRoot)) {
    return stats;
  }

  const excludeRoots = options.excludeRoots;
  const protectedResources = options.protectedResources;

  root.updateMatrixWorld(true);
  const invRootWorld = new THREE.Matrix4().copy(root.matrixWorld).invert();

  // Track total geometry references inside `root` (including excluded/unmerged meshes)
  // so an unmerged geometry is only disposed if zero references remain anywhere under `root`.
  const geoRefCounts = new Map<THREE.BufferGeometry, number>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      geoRefCounts.set(m.geometry, (geoRefCounts.get(m.geometry) ?? 0) + 1);
    }
  });

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    layersMask: number;
    hasIndexed: boolean;
    hasNonIndexed: boolean;
    meshes: THREE.Mesh[];
  }
  const buckets = new Map<string, Bucket>();

  const collect = (node: THREE.Object3D, isRoot: boolean): void => {
    if (!isRoot) {
      if (!node.visible) return;
      if (excludeRoots?.has(node)) return;
      if (node.userData?.noBatch === true || node.userData?.dynamic === true) return;
    }

    const mesh = node as THREE.Mesh;
    if (
      !isRoot &&
      mesh.isMesh &&
      !(mesh as unknown as THREE.InstancedMesh).isInstancedMesh &&
      !(mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh &&
      mesh.children.length === 0 &&
      mesh.geometry &&
      mesh.geometry.attributes?.position &&
      !mesh.morphTargetInfluences &&
      Object.keys(mesh.geometry.morphAttributes ?? {}).length === 0 &&
      !Array.isArray(mesh.material)
    ) {
      const mat = mesh.material as THREE.Material & {
        isShaderMaterial?: boolean;
        isRawShaderMaterial?: boolean;
      };
      if (mat && !mat.transparent && !mat.isShaderMaterial && !mat.isRawShaderMaterial) {
        const attrs = mesh.geometry.attributes;
        const hasNormal = Boolean(attrs.normal) ? 1 : 0;
        const hasUv = Boolean(attrs.uv) ? 1 : 0;
        const hasColor = Boolean(attrs.color) ? 1 : 0;
        const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}|${mesh.layers.mask}|${hasNormal}${hasUv}${hasColor}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            material: mat,
            castShadow: mesh.castShadow,
            receiveShadow: mesh.receiveShadow,
            renderOrder: mesh.renderOrder,
            layersMask: mesh.layers.mask,
            hasIndexed: false,
            hasNonIndexed: false,
            meshes: [],
          };
          buckets.set(key, bucket);
        }
        if (mesh.geometry.index) bucket.hasIndexed = true;
        else bucket.hasNonIndexed = true;
        bucket.meshes.push(mesh);
      }
      return;
    }

    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i], false);
    }
  };

  collect(root, true);

  const relMat = new THREE.Matrix4();
  const prefix = options.namePrefix || root.name || 'Static';
  let bucketIdx = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const forceNonIndexed = bucket.hasIndexed && bucket.hasNonIndexed;
    const prepared: THREE.BufferGeometry[] = [];
    let ok = true;

    for (let i = 0; i < bucket.meshes.length; i++) {
      const mesh = bucket.meshes[i];
      const src = mesh.geometry;
      // Skip interleaved buffer attributes cleanly
      const hasInterleaved = BATCH_CORE_ATTRS.some(
        (a) => src.attributes[a] && (src.attributes[a] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute,
      );
      if (hasInterleaved) {
        ok = false;
        break;
      }

      const clone = forceNonIndexed && src.index ? src.toNonIndexed() : src.clone();
      // Keep only core normalized attributes so extra mismatched attributes (e.g. uv1/tangent) never block merge
      for (const attrName of Object.keys(clone.attributes)) {
        if (
          attrName !== 'position' &&
          attrName !== 'normal' &&
          attrName !== 'uv' &&
          attrName !== 'color'
        ) {
          clone.deleteAttribute(attrName);
        }
      }
      clone.clearGroups();

      relMat.multiplyMatrices(invRootWorld, mesh.matrixWorld);
      const det = relMat.determinant();
      if (!Number.isFinite(det) || Math.abs(det) < 1e-10) {
        clone.dispose();
        ok = false;
        break;
      }
      clone.applyMatrix4(relMat);
      if (det < 0) {
        if (clone.index) flipIndexedWinding(clone);
        else flipNonIndexedWinding(clone);
      }
      prepared.push(clone);
    }

    if (!ok || prepared.length < 2) {
      for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
    if (!merged) continue;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.name = `Batched_${prefix}_${bucketIdx++}`;
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    mergedMesh.layers.mask = bucket.layersMask;
    root.add(mergedMesh);

    for (let i = 0; i < bucket.meshes.length; i++) {
      const orig = bucket.meshes[i];
      orig.parent?.remove(orig);
      const prev = geoRefCounts.get(orig.geometry) ?? 0;
      const next = prev - 1;
      geoRefCounts.set(orig.geometry, next);
      if (next === 0 && !protectedResources?.has(orig.geometry)) {
        orig.geometry.dispose();
        stats.geometriesDisposed++;
      }
      stats.meshesRemoved++;
    }
    stats.meshesCreated++;
    stats.bucketsMerged++;
  }

  // Prune any now-empty unnamed container Groups left behind so updateMatrixWorld traverses fewer nodes
  const pruneEmpty = (node: THREE.Object3D, isRoot: boolean): boolean => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      if (pruneEmpty(node.children[i], false)) {
        node.remove(node.children[i]);
      }
    }
    if (isRoot) return false;
    if (excludeRoots?.has(node)) return false;
    if (node.userData?.noBatch === true || node.userData?.dynamic === true) return false;
    if (node.name) return false;
    const isPlainGroup = node.type === 'Group' || node.type === 'Object3D';
    return isPlainGroup && node.children.length === 0;
  };
  pruneEmpty(root, true);

  return stats;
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
