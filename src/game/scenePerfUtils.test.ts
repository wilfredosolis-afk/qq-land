import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  batchStaticMeshesByMaterial,
  collectProtectedResources,
  disposeObjectSubtree,
  freezeStaticSubtree,
  precompileSceneShaders,
} from '../engine/scenePerfUtils';

test('freezeStaticSubtree bakes matrices and freezes static props while keeping dynamic subtrees active', () => {
  const world = new THREE.Group();
  const staticBiome = new THREE.Group();
  staticBiome.position.set(10, 0, -5);

  const staticArch = new THREE.Mesh(
    new THREE.BoxGeometry(2, 4, 1),
    new THREE.MeshBasicMaterial({ color: 0xd4a373 }),
  );
  staticArch.position.set(3, 2, 1);
  staticBiome.add(staticArch);

  const dynamicMerchant = new THREE.Group();
  dynamicMerchant.position.set(1, 0, 2);
  const pincer = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xc2410c }),
  );
  dynamicMerchant.add(pincer);
  staticBiome.add(dynamicMerchant);

  world.add(staticBiome);

  const stats = freezeStaticSubtree(world, new Set<THREE.Object3D>([dynamicMerchant]));

  // Static biome & arch are frozen with baked world matrices
  assert.equal(world.matrixAutoUpdate, false);
  assert.equal(staticBiome.matrixAutoUpdate, false);
  assert.equal(staticArch.matrixAutoUpdate, false);
  assert.equal(stats.frozenCount, 3);

  // Baked world position of staticArch matches parent + child offset
  const worldPos = new THREE.Vector3().setFromMatrixPosition(staticArch.matrixWorld);
  assert.equal(worldPos.x, 13);
  assert.equal(worldPos.y, 2);
  assert.equal(worldPos.z, -4);

  // Dynamic merchant and its child pincer stay unfrozen and update cleanly through frozen parent!
  assert.equal(dynamicMerchant.matrixAutoUpdate, true);
  assert.equal(pincer.matrixAutoUpdate, true);
  assert.equal(stats.dynamicCount, 2);

  dynamicMerchant.position.set(5, 1, 2);
  world.updateMatrixWorld(false);
  const movedPos = new THREE.Vector3().setFromMatrixPosition(pincer.matrixWorld);
  assert.equal(movedPos.x, 15);
  assert.equal(movedPos.y, 1);
  assert.equal(movedPos.z, -3);
});

test('disposeObjectSubtree frees per-world geometries, materials, and textures while protecting shared WorldMaterials', () => {
  const sharedTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const sharedMat = new THREE.MeshStandardMaterial({ map: sharedTex });
  const sharedGeo = new THREE.SphereGeometry(0.5, 8, 6);

  const privateTex = new THREE.DataTexture(new Uint8Array([0, 128, 255, 255]), 1, 1);
  const privateMat = new THREE.MeshStandardMaterial({ map: privateTex });
  const privateGeo = new THREE.BoxGeometry(1, 1, 1);

  let sharedMatDisposed = 0;
  let sharedGeoDisposed = 0;
  let sharedTexDisposed = 0;
  let privateMatDisposed = 0;
  let privateGeoDisposed = 0;
  let privateTexDisposed = 0;

  sharedMat.dispose = () => { sharedMatDisposed++; };
  sharedGeo.dispose = () => { sharedGeoDisposed++; };
  sharedTex.dispose = () => { sharedTexDisposed++; };
  privateMat.dispose = () => { privateMatDisposed++; };
  privateGeo.dispose = () => { privateGeoDisposed++; };
  privateTex.dispose = () => { privateTexDisposed++; };

  const protectedSet = collectProtectedResources({ bark: sharedMat }, [sharedGeo]);

  const world = new THREE.Group();
  world.add(new THREE.Mesh(sharedGeo, sharedMat));
  world.add(new THREE.Mesh(privateGeo, privateMat));
  // Duplicate reference to same private geometry/material should only dispose once
  world.add(new THREE.Mesh(privateGeo, privateMat));

  const res = disposeObjectSubtree(world, protectedSet);

  assert.equal(res.geometriesDisposed, 1);
  assert.equal(res.materialsDisposed, 1);
  assert.equal(res.texturesDisposed, 1);

  assert.equal(sharedMatDisposed, 0);
  assert.equal(sharedGeoDisposed, 0);
  assert.equal(sharedTexDisposed, 0);
  assert.equal(privateMatDisposed, 1);
  assert.equal(privateGeoDisposed, 1);
  assert.equal(privateTexDisposed, 1);
});

test('precompileSceneShaders temporarily reveals hidden shader groups during compile and restores visibility', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const hiddenParty = new THREE.Group();
  hiddenParty.visible = false;
  const hiddenAurora = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial(),
  );
  hiddenAurora.visible = false;
  hiddenParty.add(hiddenAurora);
  scene.add(hiddenParty);

  let visibleDuringCompile = false;
  let childVisibleDuringCompile = false;
  const mockRenderer = {
    compile() {
      visibleDuringCompile = hiddenParty.visible;
      childVisibleDuringCompile = hiddenAurora.visible;
    },
  } as unknown as THREE.WebGLRenderer;

  precompileSceneShaders(mockRenderer, scene, camera, [hiddenParty]);

  assert.equal(visibleDuringCompile, true);
  assert.equal(childVisibleDuringCompile, true);
  assert.equal(hiddenParty.visible, false);
  assert.equal(hiddenAurora.visible, false);
});

test('batchStaticMeshesByMaterial merges opaque matching meshes, skips excluded/special nodes, and protects shared geometries', () => {
  const root = new THREE.Group();
  root.name = 'TestLandmark';
  root.position.set(10, 2, -4);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x99eeff, transparent: true, opacity: 0.4 });
  const shaderMat = new THREE.ShaderMaterial();

  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  let sharedDisposed = 0;
  sharedGeo.dispose = () => { sharedDisposed++; };

  const privateGeo = new THREE.BoxGeometry(1, 2, 1);
  let privateDisposed = 0;
  privateGeo.dispose = () => { privateDisposed++; };

  // 3 opaque static stone meshes (1 nested + mirrored with negative scale) -> 1 batched mesh
  const m1 = new THREE.Mesh(sharedGeo, stoneMat);
  m1.castShadow = true;
  m1.position.set(1, 0, 0);
  const holder = new THREE.Group();
  holder.position.set(0, 3, 0);
  const m2 = new THREE.Mesh(privateGeo, stoneMat);
  m2.castShadow = true;
  m2.scale.set(-1, 1, 1);
  holder.add(m2);
  const m3 = new THREE.Mesh(sharedGeo, stoneMat);
  m3.castShadow = true;
  m3.position.set(-2, 0, 1);

  // Different shadow flag -> separate singleton (not merged into m1/m2/m3)
  const mNoShadow = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
  mNoShadow.castShadow = false;

  // Excluded animated child, noBatch child, hidden child, transparent, shader, InstancedMesh
  const animated = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
  animated.castShadow = true;
  const noBatch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
  noBatch.castShadow = true;
  noBatch.userData.noBatch = true;
  const hidden = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stoneMat);
  hidden.castShadow = true;
  hidden.visible = false;
  const glass1 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glassMat);
  const glass2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glassMat);
  const sh1 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaderMat);
  const sh2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaderMat);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), stoneMat, 4);
  inst.castShadow = true;

  root.add(m1, holder, m3, mNoShadow, animated, noBatch, hidden, glass1, glass2, sh1, sh2, inst);

  const stats = batchStaticMeshesByMaterial(root, {
    excludeRoots: new Set<THREE.Object3D>([animated]),
    protectedResources: new Set<unknown>([sharedGeo, stoneMat]),
    namePrefix: 'Unit',
  });

  assert.equal(stats.bucketsMerged, 1);
  assert.equal(stats.meshesRemoved, 3);
  assert.equal(stats.meshesCreated, 1);
  assert.equal(sharedDisposed, 0, 'Protected shared geometry must never be disposed');
  assert.equal(privateDisposed, 1, 'Replaced private geometry must be disposed once');

  // Empty unnamed holder group pruned, excluded/special nodes untouched
  assert.equal(holder.parent, null);
  assert.equal(animated.parent, root);
  assert.equal(noBatch.parent, root);
  assert.equal(hidden.parent, root);
  assert.equal(mNoShadow.parent, root);
  assert.equal(glass1.parent, root);
  assert.equal(glass2.parent, root);
  assert.equal(sh1.parent, root);
  assert.equal(sh2.parent, root);
  assert.equal(inst.parent, root);

  const batched = root.getObjectByName('Batched_Unit_0') as THREE.Mesh | undefined;
  assert.ok(batched && batched.isMesh);
  // 3 boxes * 12 triangles * 3 indices = 108 indices preserved
  assert.equal(batched.geometry.index?.count, 108);
  assert.equal(batched.castShadow, true);
});
