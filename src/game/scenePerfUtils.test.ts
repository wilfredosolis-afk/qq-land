import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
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
