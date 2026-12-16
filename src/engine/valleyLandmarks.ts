import * as THREE from 'three';
import type { WorldMaterials } from './textures';
import {
  createMushroomGillUndersideGeometry,
  createSculptedMushroomStemGeometry,
} from './models';
import {
  RAINBOW_WATERFALL_CLIFF_COORDS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  groundHeightAt,
} from '../game/terrain';
import type { BouncyMushroomDef } from '../game/valleyFeatures';
import {
  generateCreekFishSchool,
  sampleCreekFishPose,
  type CreekFishDef,
} from '../game/creekFish';
import { WATERFALL_PORTAL_LOCAL_Z } from '../game/cavernLayout';
import { buildCrystalPortalArch } from '../game/builders/portalArchBuilder';

export interface CreekFishSchoolRig {
  mesh: THREE.InstancedMesh;
  fishCount: number;
  animate: (timeSec: number) => void;
}

export interface SilverSalmonRig {
  root: THREE.Group;
  animate: (
    timeSec: number,
    pose: { x: number; y: number; z: number; yaw: number; bankRoll: number },
    leapProgress?: number,
  ) => void;
}

export interface RainbowWaterfallCoveRig {
  root: THREE.Group;
  animate: (timeSec: number, playerX?: number, playerZ?: number) => void;
}

export interface BouncyMushroomRuntime {
  def: BouncyMushroomDef;
  group: THREE.Group;
  capMesh: THREE.Mesh;
  squashElapsed: number; // -1 when idle, 0..MUSHROOM_SQUASH_DURATION_SEC while bouncing
}

function applyCapVerticalTint(
  geo: THREE.BufferGeometry,
  topHex: number,
  bottomHex: number,
): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const topC = new THREE.Color(topHex);
  const botC = new THREE.Color(bottomHex);
  const c = new THREE.Color();
  const span = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - bb.min.y) / span));
    c.copy(botC).lerp(topC, t);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Builds an organic, angular, terraced slate cliff-rock geometry (ZERO round soccer-balls!)
 * with flattened bases and vertex-colored mossy crowns -> weathered slate -> wet dark basalt.
 */
function createStratifiedCliffRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Natural geological strata steps + angular faceted crag displacement (deterministic)
    const strata = Math.sin(v.y * 5.6 + v.x * 1.4) * 0.085;
    const crag =
      Math.sin(v.x * 3.2 + v.z * 2.5) * 0.14 +
      Math.cos(v.z * 3.7 - v.y * 2.1) * 0.11;
    let nx = v.x * (1 + crag + strata * 0.5);
    let ny = v.y * (1 + crag * 0.6);
    let nz = v.z * (1 + crag - strata * 0.4);

    // Flatten the underside so cliff rocks sit solidly rooted into the valley floor
    if (ny < -0.35) {
      ny = -0.35 + (ny + 0.35) * 0.35;
    }
    // Slight terraced plateau shoulder on top for moss cushions to rest naturally
    if (ny > 0.62) {
      ny = 0.62 + (ny - 0.62) * 0.55;
    }
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();

  // Bake lush natural vertex shading: mossy emerald top -> weathered grey-taupe slate -> wet dark base
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const mossTop = new THREE.Color(0x6e9858);
  const slateMid = new THREE.Color(0x9b968d);
  const wetBase = new THREE.Color(0x4a5557);
  const cur = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i);
    const baseBlend = Math.max(0, Math.min(1, (y + 0.45) / 0.85));
    cur.copy(wetBase).lerp(slateMid, baseBlend);
    const mossFactor = Math.max(0, Math.min(1, (ny - 0.42) / 0.48)) * Math.max(0, Math.min(1, (y + 0.1) / 0.65));
    cur.lerp(mossTop, mossFactor * 0.78);
    colors[i * 3] = cur.r;
    colors[i * 3 + 1] = cur.g;
    colors[i * 3 + 2] = cur.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds one seamless, continuous curved waterfall mesh flowing from the upper mossy cliff
 * spillway (z = -12.1, y = 7.88), curving smoothly over the rounded cliff lip (z = -9.85, y = 7.80),
 * and plunging in a parabolic gravity arc straight into the deep cove basin (z = -6.30, y = -0.35)
 * with zero seams, zero rock clipping, and zero terrain clipping.
 */
function createWaterfallCurtainGeometry(
  topHalfWidth = 1.92,
  bottomHalfWidth = 2.48,
  wSegs = 16,
  hSegs = 30,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const lipV = 0.22;

  for (let row = 0; row <= hSegs; row++) {
    const v = row / hSegs; // 0 = upper spillway back, lipV = cliff crest, 1 = plunge pool base
    let y: number;
    let z: number;
    let halfW: number;
    let bowScale: number;

    if (v <= lipV) {
      const s = v / lipV;
      y = 7.88 - 0.08 * s * s;
      z = -12.1 + 2.25 * s;
      halfW = (topHalfWidth - 0.2) + 0.2 * s;
      bowScale = 0.12 + 0.16 * s;
    } else {
      const t = (v - lipV) / (1 - lipV);
      y = 7.8 - 8.15 * t * t;
      z = -9.85 + 3.55 * Math.pow(t, 0.85);
      halfW = topHalfWidth + (bottomHalfWidth - topHalfWidth) * Math.pow(t, 1.15);
      bowScale = 0.28 + t * 0.22;
    }

    for (let col = 0; col <= wSegs; col++) {
      const u = col / wSegs;
      const xNorm = u * 2 - 1;
      // Gentle natural outward bow in the middle of the rushing water sheet
      const bowZ = (1 - xNorm * xNorm) * bowScale;
      positions.push(xNorm * halfW, y, z + bowZ);
      uvs.push(u, v);
    }
  }

  const stride = wSegs + 1;
  for (let row = 0; row < hSegs; row++) {
    for (let col = 0; col < wSegs; col++) {
      const a = row * stride + col;
      const b = (row + 1) * stride + col;
      const c = (row + 1) * stride + (col + 1);
      const d = row * stride + (col + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single smooth arched ribbon band for our continuous spectral prism Rainbow
 * (1 single draw call instead of 6 overlapping Tori, with feathered UV coordinates!).
 */
function createRainbowArcGeometry(
  innerR: number,
  outerR: number,
  arcSegs = 56,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const ang = u * Math.PI; // 0 (right) -> PI (left)
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    // Slight graceful forward billow near the apex
    const zCurve = Math.sin(ang) * 0.35;
    positions.push(cosA * innerR, sinA * innerR, zCurve);
    uvs.push(u, 0);

    positions.push(cosA * outerR, sinA * outerR, zCurve);
    uvs.push(u, 1);
  }

  for (let i = 0; i < arcSegs; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2 + 1;
    const d = (i + 1) * 2;
    indices.push(a, b, d);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Sparkling Rainbow Waterfall Cove landmark at the upper-west headwaters of Crystal Creek:
 * - Sculpted angular stratified slate & moss cliff amphitheater (zero brick-ball boulders, zero clipping!)
 * - Curved parabolic rushing waterfall cascade shader plunging cleanly into the deep cove basin
 * - Expanding frothy plunge-pool water ripples + soft feathery mist sprites (zero popping sphere balls!)
 * - Single-mesh continuous 7-color spectral Rainbow Prism Arch dissolving softly into cove mist
 *
 * Uses ZERO dynamic PointLights and shared geometries/materials for rock-solid iPad 60 FPS!
 */
export function buildRainbowWaterfallCoveRig(
  mats: WorldMaterials,
  seedNum: number,
): RainbowWaterfallCoveRig {
  const root = new THREE.Group();
  const cx = RAINBOW_WATERFALL_COVE_COORDS.x;
  const cz = RAINBOW_WATERFALL_COVE_COORDS.z;
  const fx = RAINBOW_WATERFALL_CLIFF_COORDS.x;
  const fz = RAINBOW_WATERFALL_CLIFF_COORDS.z;

  // Direction pointing from cliff wall toward cove plunge pool
  const yaw = Math.atan2(cx - fx, cz - fz);

  const coveGroup = new THREE.Group();
  coveGroup.position.set(cx, WATER_LEVEL, cz);
  coveGroup.rotation.y = yaw;
  root.add(coveGroup);

  // 1. Smoothly Shore-Feathered Cove Plunge Pool with animated scrolling water caustics
  const poolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWaterMap: { value: mats.crystalWater.map },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uWaterMap;
      varying vec2 vUv;
      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float ang = atan(centered.y, centered.x);
        // Subtle organic shoreline waviness so outer edge dissolves naturally into grass banks
        float shoreWave = 0.032 * sin(ang * 5.0 + 0.6) + 0.02 * cos(ang * 9.0 - 1.1);
        float dist = length(centered) + shoreWave;
        float shoreFade = 1.0 - smoothstep(0.64, 0.96, dist);
        if (shoreFade <= 0.005) discard;

        vec2 uv1 = vUv * 2.8 + vec2(uTime * 0.03, -uTime * 0.065);
        vec2 uv2 = vUv * 3.6 + vec2(-uTime * 0.025, -uTime * 0.045);
        vec3 c1 = texture2D(uWaterMap, uv1).rgb;
        vec3 c2 = texture2D(uWaterMap, uv2).rgb;
        vec3 waterCol = mix(c1, c2, 0.45);
        // Deep luminous turquoise center transitioning softly to clear aqua near the mossy banks
        vec3 shallowTint = vec3(0.40, 0.82, 0.90);
        vec3 deepTint = vec3(0.17, 0.61, 0.78);
        vec3 base = mix(deepTint, shallowTint, smoothstep(0.22, 0.82, dist));
        vec3 col = mix(base, waterCol * 1.16, 0.55);
        // Very gentle translucent shimmer near the inner rim (no hard pale polygon crescent!)
        float foamEdge = smoothstep(0.62, 0.76, dist) * (1.0 - smoothstep(0.76, 0.92, dist));
        col += vec3(0.84, 0.96, 1.0) * foamEdge * 0.11;
        gl_FragColor = vec4(col, shoreFade * 0.88);
      }
    `,
  });
  const poolDisc = new THREE.Mesh(new THREE.CircleGeometry(10.8, 48), poolMat);
  poolDisc.rotation.x = -Math.PI / 2;
  poolDisc.position.set(0, 0.02, -1.25);
  coveGroup.add(poolDisc);

  // 2. Sculpted Stratified Craggy Cliff Amphitheater (ZERO brick grids, ZERO waterfall clipping!)
  const cliffRockGeo = createStratifiedCliffRockGeometry();
  const cliffRockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mats.mossyBoulder.map,
    normalMap: mats.cliffRockNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
  });

  // All rocks stay STRICTLY outside the waterfall chute (|x| >= 3.2 OR z <= -10.8) so water NEVER clips rock!
  const cliffRocks: Array<[number, number, number, number, number, number, number]> = [
    // Upper spillway cliff shelf (top crest at y ~ 7.75, front edge stops cleanly at z = -9.9!)
    [0.0, 5.2, -13.6, 4.4, 3.0, 3.5, 0.1],
    [-2.8, 5.6, -13.2, 3.2, 2.7, 3.0, 0.8],
    [2.8, 5.5, -13.2, 3.2, 2.6, 3.0, -0.7],
    // Dark recessed grotto wall strictly behind the falling water (z <= -11.2), seated deep into carved alcove bed
    [0.0, 1.75, -13.4, 4.4, 3.3, 2.5, 0.4],
    [-2.5, 1.25, -12.6, 3.0, 2.9, 2.2, 1.2],
    [2.5, 1.15, -12.6, 3.0, 2.8, 2.2, -1.1],
    [-3.2, 2.55, -11.4, 2.2, 2.9, 1.8, 0.65],
    [3.2, 2.45, -11.4, 2.2, 2.8, 1.8, -0.6],
    // Left & Right towering flanking waterfall canyon walls
    [-5.8, 4.2, -10.4, 3.5, 5.2, 3.3, 0.5],
    [5.8, 4.1, -10.4, 3.5, 5.0, 3.3, -0.4],
    [-4.8, 1.55, -9.2, 2.5, 3.0, 2.5, 1.1],
    [4.8, 1.45, -9.2, 2.5, 2.9, 2.5, -0.9],
    // Tiered rocky shoulders curving gracefully down into the cove banks
    [-8.6, 2.4, -7.2, 3.2, 2.7, 3.0, 0.3],
    [8.6, 2.2, -7.2, 3.1, 2.6, 3.0, -0.6],
    [-9.8, 1.0, -3.2, 2.6, 1.6, 2.5, 1.4],
    [9.8, 0.9, -3.0, 2.5, 1.5, 2.4, -1.3],
    // Low natural mossy shoreline boulders framing the cove banks (front center kept wide open!)
    [-9.2, 0.35, 1.4, 2.1, 1.05, 1.9, 0.7],
    [9.1, 0.35, 1.6, 2.0, 1.0, 1.8, -0.8],
    [-7.4, 0.2, 5.4, 1.7, 0.82, 1.6, 1.9],
    [7.6, 0.22, 5.2, 1.65, 0.78, 1.5, -1.7],
    [-4.8, 0.14, 6.8, 1.5, 0.58, 1.25, 0.4],
    [5.4, 0.14, 6.7, 1.6, 0.6, 1.3, -0.5],
  ];
  const cliffRockInst = new THREE.InstancedMesh(cliffRockGeo, cliffRockMat, cliffRocks.length);
  cliffRockInst.castShadow = !mats.lightweightPbr;
  cliffRockInst.receiveShadow = true;
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    cliffRocks.forEach(([rx, ry, rz, sx, sy, sz, rotY], idx) => {
      e.set(rx * 0.03, rotY, rz * 0.02);
      q.setFromEuler(e);
      m4.compose(pos.set(rx, ry, rz), q, scl.set(sx, sy, sz));
      cliffRockInst.setMatrixAt(idx, m4);
    });
    cliffRockInst.computeBoundingSphere();
  }
  coveGroup.add(cliffRockInst);

  // Lush mossy fern cushions tucked naturally on the cliff ledges, spillway banks & rocky shoreline (1 InstancedMesh!)
  const mossBushGeo = new THREE.IcosahedronGeometry(1, 1);
  const mossTufts: Array<[number, number, number, number, number, number]> = [
    [-5.6, 7.6, -10.2, 1.8, 0.72, 1.6],
    [5.6, 7.5, -10.2, 1.75, 0.7, 1.55],
    [-2.45, 7.82, -10.4, 0.95, 0.45, 1.05],
    [2.45, 7.78, -10.4, 0.95, 0.45, 1.05],
    [-3.1, 7.4, -12.4, 1.5, 0.65, 1.4],
    [3.1, 7.3, -12.4, 1.5, 0.65, 1.4],
    [-8.4, 4.1, -7.2, 1.6, 0.72, 1.5],
    [8.4, 3.9, -7.2, 1.55, 0.7, 1.45],
    [-9.3, 1.7, -3.1, 1.35, 0.62, 1.3],
    [9.3, 1.6, -2.9, 1.3, 0.58, 1.25],
  ];
  const mossInst = new THREE.InstancedMesh(mossBushGeo, mats.foliageCanopy, mossTufts.length);
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    mossTufts.forEach(([mx, my, mz, sx, sy, sz], idx) => {
      q.setFromAxisAngle(up, mx * 0.5);
      m4.compose(pos.set(mx, my, mz), q, scl.set(sx, sy, sz));
      mossInst.setMatrixAt(idx, m4);
    });
    mossInst.computeBoundingSphere();
  }
  coveGroup.add(mossInst);

  // 3. Curved Parabolic Flowing Waterfall Cascade + Upper Spillway Brook (ShaderMaterial!)
  const waterfallShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      float waveRibbon(float x, float y, float freq, float speed, float phase) {
        float w = sin(x * freq + sin(y * 3.5 - uTime * speed + phase) * 0.75 + phase);
        return smoothstep(0.25, 0.95, w * 0.5 + 0.5);
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        // Soft feathery left, right, upper-spillway-back, and plunge-base edges (zero crisp quad borders!)
        float sideFade = smoothstep(0.0, 0.17, u) * smoothstep(1.0, 0.83, u);
        float topFade = smoothstep(0.0, 0.10, v);
        float bottomFade = 1.0 - smoothstep(0.84, 1.0, v);
        float edgeFade = sideFade * topFade * bottomFade;
        if (edgeFade <= 0.005) discard;

        // Continuous multi-layered downward flowing aqua water + silky white foam streaks
        float flow1 = waveRibbon(u * 6.2831, v * 6.2 - uTime * 2.3, 3.0, 2.3, 0.4);
        float flow2 = waveRibbon(u * 6.2831, v * 10.5 - uTime * 3.3, 5.0, 3.3, 2.1);
        float fineSparkle = pow(
          0.5 + 0.5 * sin(u * 38.0 + sin(v * 16.0 - uTime * 4.5)) * cos(v * 30.0 - uTime * 5.4),
          3.0
        );

        // Frothy aerated white tumbling crest over cliff lip (v ~ 0.22) & bubbly plunge mist at pool base
        float crestDist = (v - 0.22) * 8.0;
        float topCrest = exp(-crestDist * crestDist) * 0.62;
        float plungeFoam = smoothstep(0.68, 0.90, v) * 0.85;
        float foam = clamp(flow1 * 0.42 + flow2 * 0.34 + fineSparkle * 0.25 + topCrest + plungeFoam, 0.0, 1.0);

        vec3 deepAqua = vec3(0.22, 0.72, 0.92);
        vec3 brightCyan = vec3(0.56, 0.9, 0.98);
        vec3 snowFoam = vec3(0.95, 0.99, 1.0);

        vec3 col = mix(deepAqua, brightCyan, 0.35 + 0.45 * flow1);
        col = mix(col, snowFoam, foam * 0.84);

        float alpha = edgeFade * clamp(0.58 + foam * 0.36, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mainFall = new THREE.Mesh(createWaterfallCurtainGeometry(1.92, 2.48, 16, 30), waterfallShaderMat);
  mainFall.renderOrder = 2;
  coveGroup.add(mainFall);

  // 4. Expanding Frothy Plunge Pool Ripples + Feathery Mist Sprites (ZERO hard-edged sphere balls!)
  const plungeRippleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Slightly oval plunge footprint matching waterfall width
        p.x *= 0.82;
        float r = length(p);
        if (r >= 1.0) discard;

        // Expanding concentric shimmering white water ripples radiating smoothly outward
        float ripple1 = smoothstep(0.48, 0.96, 0.5 + 0.5 * sin(r * 20.0 - uTime * 4.8));
        float ripple2 = smoothstep(0.55, 0.96, 0.5 + 0.5 * sin(r * 13.0 - uTime * 3.1 + 1.4));
        float coreFoam = exp(-r * r * 3.8);
        float outerFade = (1.0 - smoothstep(0.42, 1.0, r));
        float intensity = clamp(coreFoam * 0.95 + (ripple1 * 0.48 + ripple2 * 0.32) * outerFade, 0.0, 1.0);

        vec3 col = mix(vec3(0.76, 0.96, 1.0), vec3(0.98, 0.996, 1.0), coreFoam);
        gl_FragColor = vec4(col, intensity * outerFade * 0.92);
      }
    `,
  });
  const plungeRipple = new THREE.Mesh(new THREE.CircleGeometry(5.0, 36), plungeRippleMat);
  plungeRipple.rotation.x = -Math.PI / 2;
  plungeRipple.position.set(0, 0.055, -6.25);
  plungeRipple.renderOrder = 3;
  coveGroup.add(plungeRipple);

  // Soft feathery translucent mist wisps (using softSmokeMap with smooth per-sprite sine fade 0 -> peak -> 0!)
  const mistSprites: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    baseX: number;
    baseZ: number;
    phase: number;
    driftDir: number;
  }> = [];
  for (let i = 0; i < 7; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: mats.softSmokeMap,
      color: '#e8f8ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(sMat);
    const baseX = (i - 3) * 0.95;
    const baseZ = -6.1 + (i % 2) * 0.45;
    sprite.position.set(baseX, 0.7, baseZ);
    sprite.scale.setScalar(2.6);
    sprite.renderOrder = 4;
    coveGroup.add(sprite);
    mistSprites.push({
      sprite,
      mat: sMat,
      baseX,
      baseZ,
      phase: i / 7,
      driftDir: (i - 3) * 0.32,
    });
  }

  // 5. Ethereal Single-Mesh Continuous 7-Color Spectral Rainbow Prism Arch (ShaderMaterial!)
  const rainbowShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      // Smooth continuous 7-band physical rainbow spectrum (violet -> indigo -> cyan -> emerald -> gold -> orange -> coral-red)
      vec3 rainbowSpectrum(float t) {
        vec3 c0 = vec3(0.68, 0.44, 0.98); // soft violet (inner)
        vec3 c1 = vec3(0.32, 0.62, 0.98); // sky sapphire
        vec3 c2 = vec3(0.24, 0.88, 0.86); // luminous cyan
        vec3 c3 = vec3(0.36, 0.92, 0.56); // sunlit mint-emerald
        vec3 c4 = vec3(0.99, 0.88, 0.34); // warm golden yellow
        vec3 c5 = vec3(0.99, 0.60, 0.28); // amber-tangerine
        vec3 c6 = vec3(0.98, 0.42, 0.52); // soft rose-red (outer)

        float s = clamp(t, 0.0, 1.0) * 6.0;
        if (s < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, s));
        if (s < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, s - 1.0));
        if (s < 3.0) return mix(c2, c3, smoothstep(0.0, 1.0, s - 2.0));
        if (s < 4.0) return mix(c3, c4, smoothstep(0.0, 1.0, s - 3.0));
        if (s < 5.0) return mix(c4, c5, smoothstep(0.0, 1.0, s - 4.0));
        return mix(c5, c6, smoothstep(0.0, 1.0, s - 5.0));
      }

      void main() {
        float u = vUv.x; // along arch 0..1
        float v = vUv.y; // across band 0 (inner) .. 1 (outer)

        // Smooth Gaussian cross-section feathering (zero hard ribbon edges or dark lines!)
        float bandProfile = pow(sin(v * 3.14159265), 1.15);

        // Graceful atmospheric end-fade so both rainbow ends dissolve softly into sunlit cove mist!
        float endFade = smoothstep(0.02, 0.23, u) * smoothstep(0.98, 0.77, u);
        float shimmer = 0.88 + 0.12 * sin(u * 10.0 - uTime * 1.45 + v * 3.0);

        vec3 spectrum = rainbowSpectrum(v);
        float alpha = bandProfile * endFade * shimmer * 0.68;
        if (alpha <= 0.004) discard;

        gl_FragColor = vec4(spectrum * alpha, alpha);
      }
    `,
  });

  const rainbowMesh = new THREE.Mesh(createRainbowArcGeometry(8.5, 11.4, 64), rainbowShaderMat);
  rainbowMesh.position.set(0, 0.25, -3.8);
  rainbowMesh.rotation.y = 0.24;
  rainbowMesh.renderOrder = 5;
  coveGroup.add(rainbowMesh);

  // Dark wet stone threshold plinth & recessed grotto bed grounding the secret portal cleanly in the carved cove
  const portalPlinthMat = new THREE.MeshStandardMaterial({
    color: '#1f293b',
    map: mats.caveRockMap,
    normalMap: mats.cliffRockNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.58,
    metalness: 0.14,
  });
  const portalPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.55, 3.15, 0.78, 12),
    portalPlinthMat,
  );
  portalPlinth.name = 'RainbowWaterfall_PortalPlinth';
  portalPlinth.position.set(0, -0.37, WATERFALL_PORTAL_LOCAL_Z);
  portalPlinth.receiveShadow = true;
  coveGroup.add(portalPlinth);

  const grottoBed = new THREE.Mesh(
    new THREE.CircleGeometry(6.8, 24),
    portalPlinthMat,
  );
  grottoBed.rotation.x = -Math.PI / 2;
  grottoBed.position.set(0, -0.26, WATERFALL_PORTAL_LOCAL_Z - 1.1);
  coveGroup.add(grottoBed);

  // 5b. Secret Amethyst-Aqua Waterfall Portal tucked directly behind the falling water curtain!
  //     Its swirling additive vortex peeks enticingly through the waterfall shimmer, inviting explorers inside.
  const secretPortal = buildCrystalPortalArch('RainbowWaterfall_SecretPortal', 0xa855f7, 0x38bdf8);
  secretPortal.root.position.set(0, 0.02, WATERFALL_PORTAL_LOCAL_Z);
  coveGroup.add(secretPortal.root);

  // 6. Luminous cove crystal clusters flanking the dry shore
  const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
  [
    [cx + 9.5, cz - 5.2],
    [cx + 12.2, cz - 2.0],
    [cx + 6.5, cz + 8.6],
  ].forEach(([px, pz], idx) => {
    const py = groundHeightAt(px, pz, seedNum);
    const crys = new THREE.Mesh(crystalGeo, mats.crystalShard);
    crys.scale.set(0.75, 1.9 + idx * 0.3, 0.75);
    crys.position.set(px, py + 0.65, pz);
    crys.rotation.set(0.15, idx * 1.1, -0.18);
    root.add(crys);
  });

  const animate = (timeSec: number, playerX?: number, playerZ?: number) => {
    // Distance-cull Rainbow Waterfall Cove outside fog horizon (saves GPU shader overdraw & mist CPU across map!)
    if (playerX !== undefined && playerZ !== undefined) {
      const dx = playerX - cx;
      const dz = playerZ - cz;
      const distSq = dx * dx + dz * dz;
      const visible = distSq < 126 * 126;
      root.visible = visible;
      if (!visible) return;
      if (distSq > 105 * 105) {
        poolMat.uniforms.uTime.value = timeSec;
        waterfallShaderMat.uniforms.uTime.value = timeSec;
        rainbowShaderMat.uniforms.uTime.value = timeSec;
        return;
      }
    }

    // Smooth GPU shader time uniforms (zero geometry/material allocations!)
    poolMat.uniforms.uTime.value = timeSec;
    waterfallShaderMat.uniforms.uTime.value = timeSec;
    plungeRippleMat.uniforms.uTime.value = timeSec;
    rainbowShaderMat.uniforms.uTime.value = timeSec;
    secretPortal.animate(timeSec);

    // Smooth feathery waterfall mist sprites fading gently 0 -> peak -> 0 (zero popping!)
    for (let i = 0; i < mistSprites.length; i++) {
      const m = mistSprites[i];
      const cycle = ((timeSec * 0.26 + m.phase) % 1 + 1) % 1;
      const env = Math.pow(Math.sin(cycle * Math.PI), 1.55);
      m.sprite.position.set(
        m.baseX + m.driftDir * cycle + Math.sin(timeSec * 0.85 + i * 1.7) * 0.32,
        0.35 + cycle * 2.35,
        m.baseZ + cycle * 1.35,
      );
      m.sprite.scale.setScalar(2.6 + cycle * 2.3);
      m.mat.opacity = env * 0.42;
    }
  };

  return { root, animate };
}

/**
 * Builds all giant bouncy pink & cyan mushrooms across the valley and the western
 * Giant Mushroom Grove landmark using shared geometries and materials for 60 FPS iPad speed.
 */
export function buildBouncyMushroomsField(
  mushrooms: readonly BouncyMushroomDef[],
  mats: WorldMaterials,
  isSoftwareGl: boolean,
): { root: THREE.Group; runtimes: BouncyMushroomRuntime[] } {
  const root = new THREE.Group();
  const runtimes: BouncyMushroomRuntime[] = [];

  // Shared geometries reused by ALL bouncy mushrooms (minimal GPU memory!)
  const stemGeo = createSculptedMushroomStemGeometry(1.94, 0.54, 0.34, 0.72, 16, -0.18);

  // Sculpted 3D radial pleated gill vault spanning flush from stem collar out to the cap rim!
  const gillGeo = createMushroomGillUndersideGeometry(1.66, 0.28, 1.745, 0.3, 64, 5);

  const pinkCapGeo = applyCapVerticalTint(
    new THREE.SphereGeometry(1.68, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    0xffe6f2,
    0x9b2d65,
  );
  pinkCapGeo.scale(1.0, 0.58, 1.0);
  pinkCapGeo.translate(0, 1.88, 0);

  const cyanCapGeo = applyCapVerticalTint(
    new THREE.SphereGeometry(1.68, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    0xe6fffd,
    0x1d7a8a,
  );
  cyanCapGeo.scale(1.0, 0.58, 1.0);
  cyanCapGeo.translate(0, 1.88, 0);

  const ringGeo = new THREE.RingGeometry(1.12, 1.44, 20);
  const shadowGeo = new THREE.CircleGeometry(1.45, 14);

  const pinkCapMat = new THREE.MeshStandardMaterial({
    color: '#ff6ca8',
    emissive: '#b82569',
    emissiveIntensity: 0.24,
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.04,
  });
  const cyanCapMat = new THREE.MeshStandardMaterial({
    color: '#34e0d8',
    emissive: '#0e7c86',
    emissiveIntensity: 0.24,
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.04,
  });
  const pinkGillMat = new THREE.MeshStandardMaterial({
    color: '#fff1f4',
    map: mats.mushroomGillMap,
    normalMap: mats.mushroomGillNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    emissive: '#ffb8d4',
    emissiveIntensity: 0.22,
    roughness: 0.72,
  });
  const cyanGillMat = new THREE.MeshStandardMaterial({
    color: '#ecfffd',
    map: mats.mushroomGillMap,
    normalMap: mats.mushroomGillNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    emissive: '#93f5ee',
    emissiveIntensity: 0.22,
    roughness: 0.72,
  });
  const spotPinkMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#fde047',
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  const spotCyanMat = new THREE.MeshStandardMaterial({
    color: '#e0faff',
    emissive: '#67e8f9',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const pinkBounceRingMat = new THREE.MeshBasicMaterial({
    color: '#f9a8d4',
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cyanBounceRingMat = new THREE.MeshBasicMaterial({
    color: '#67e8f9',
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const courseGoldRingMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const summitNestGeo = new THREE.TorusGeometry(0.42, 0.085, 8, 18);

  const spotCoords: Array<[number, number, number, number]> = [
    [0.0, 2.74, 0.0, 1.15],
    [0.74, 2.48, 0.42, 0.85],
    [-0.78, 2.45, 0.36, 0.88],
    [0.24, 2.5, -0.82, 0.82],
    [-0.42, 2.42, -0.68, 0.78],
  ];

  // Merge all 5 glowing cap spots into ONE shared BufferGeometry (cuts 4 draw calls per bouncy mushroom!)
  const mergedSpotsGeo = (() => {
    const base = new THREE.SphereGeometry(0.2, 8, 6);
    const bPos = base.attributes.position as THREE.BufferAttribute;
    const bNorm = base.attributes.normal as THREE.BufferAttribute;
    const bIdx = base.index!;
    const vCount = bPos.count;
    const iCount = bIdx.count;
    const totalV = vCount * spotCoords.length;
    const positions = new Float32Array(totalV * 3);
    const normals = new Float32Array(totalV * 3);
    const indices = new Uint16Array(iCount * spotCoords.length);

    spotCoords.forEach(([sx, sy, sz, ss], cIdx) => {
      const vOff = cIdx * vCount;
      const iOff = cIdx * iCount;
      for (let v = 0; v < vCount; v++) {
        positions[(vOff + v) * 3] = bPos.getX(v) * ss + sx;
        positions[(vOff + v) * 3 + 1] = bPos.getY(v) * (ss * 0.36) + sy;
        positions[(vOff + v) * 3 + 2] = bPos.getZ(v) * ss + sz;
        normals[(vOff + v) * 3] = bNorm.getX(v);
        normals[(vOff + v) * 3 + 1] = bNorm.getY(v);
        normals[(vOff + v) * 3 + 2] = bNorm.getZ(v);
      }
      for (let k = 0; k < iCount; k++) {
        indices[iOff + k] = bIdx.getX(k) + vOff;
      }
    });
    base.dispose();
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setIndex(new THREE.BufferAttribute(indices, 1));
    merged.computeBoundingSphere();
    return merged;
  })();

  for (let i = 0; i < mushrooms.length; i++) {
    const def = mushrooms[i];
    const isPink = def.color === 'pink';
    const holder = new THREE.Group();
    holder.position.set(def.x, def.y, def.z);
    holder.scale.setScalar(def.scale);

    const stem = new THREE.Mesh(stemGeo, mats.mushroomStem);
    stem.castShadow = !isSoftwareGl && def.inGroveLandmark && !mats.lightweightPbr;
    stem.receiveShadow = true;

    const gills = new THREE.Mesh(gillGeo, isPink ? pinkGillMat : cyanGillMat);
    const cap = new THREE.Mesh(isPink ? pinkCapGeo : cyanCapGeo, isPink ? pinkCapMat : cyanCapMat);
    cap.castShadow = !isSoftwareGl && def.inGroveLandmark;
    cap.receiveShadow = true;

    // Single merged glowing cap-spot mesh (1 draw call instead of 5!)
    const spotsMesh = new THREE.Mesh(mergedSpotsGeo, isPink ? spotPinkMat : spotCyanMat);

    holder.add(stem, gills, cap, spotsMesh);

    // Subtle glowing trampoline target ring on top of the cap so players immediately intuit "jump on me!"
    // (Staircase mushrooms Steps 1-4 & Summit wear a bright golden guide ring marking the Red Panda bounce course!)
    const ringMat = def.courseStep
      ? courseGoldRingMat
      : isPink
        ? pinkBounceRingMat
        : cyanBounceRingMat;
    const targetRing = new THREE.Mesh(ringGeo, ringMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = def.isRedPandaSummit ? 2.52 : 2.48;
    holder.add(targetRing);

    // Cozy woven emerald-moss treetop nest crown atop the tallest Red Panda Summit mushroom!
    if (def.isRedPandaSummit) {
      const nestRing = new THREE.Mesh(summitNestGeo, mats.foliageCanopy);
      nestRing.rotation.x = Math.PI / 2;
      nestRing.position.y = 2.83;
      holder.add(nestRing);
    }

    // Lightweight radial blob contact shadow at stem base
    const shadow = new THREE.Mesh(shadowGeo, mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    holder.add(shadow);

    root.add(holder);
    runtimes.push({
      def,
      group: holder,
      capMesh: cap,
      squashElapsed: -1,
    });
  }

  return { root, runtimes };
}

/**
 * Builds one ultra-lean, vertex-colored merged 3D river fish geometry (nose at +Z,
 * forked caudal tail at -Z, dorsal crest, flared pectoral fins, and tiny dark eyes)
 * so an entire colorful school renders in ONE single GPU InstancedMesh draw call.
 */
function createCreekFishGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; shade: (x: number, y: number, z: number) => [number, number, number] }> = [];

  // 1. Sleek fusiform koi/minnow body (Lathe rotated so nose sits at +Z = +0.36, tail peduncle at -Z = -0.30)
  const bodyProfile = [
    new THREE.Vector2(0.012, -0.30),
    new THREE.Vector2(0.042, -0.22),
    new THREE.Vector2(0.088, -0.09),
    new THREE.Vector2(0.122, 0.06),
    new THREE.Vector2(0.112, 0.19),
    new THREE.Vector2(0.072, 0.30),
    new THREE.Vector2(0.008, 0.36),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 10);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.68, 0.94, 1.0);
  parts.push({
    geo: bodyGeo,
    shade: (_x, y, z) => {
      // Silvery-bright belly, vivid rich dorsal stripe, subtle bright nose shimmer
      if (y < -0.025) return [1.22, 1.2, 1.16];
      if (z > 0.24) return [1.06, 1.05, 1.04];
      return [0.98, 0.98, 0.98];
    },
  });

  // 2. Twin forked caudal (tail) fin lobes swept cleanly behind the peduncle (-Z = -0.28..-0.56)
  [-1, 1].forEach((vSign) => {
    const lobe = new THREE.OctahedronGeometry(0.12, 0);
    lobe.scale(0.18, 0.56, 1.35);
    lobe.rotateX(vSign * -0.44);
    lobe.translate(0, vSign * 0.068, -0.41);
    parts.push({ geo: lobe, shade: () => [1.18, 1.15, 1.12] });
  });

  // 3. Swept dorsal fin crest along the upper spine (reads crisply from third-person camera!)
  const dorsal = new THREE.OctahedronGeometry(0.11, 0);
  dorsal.scale(0.16, 0.85, 1.38);
  dorsal.rotateX(-0.34);
  dorsal.translate(0, 0.13, -0.02);
  parts.push({ geo: dorsal, shade: () => [1.14, 1.12, 1.1] });

  // 4. Flared pectoral side fins (major top-down silhouette readability through creek water!)
  [-1, 1].forEach((side) => {
    const pec = new THREE.OctahedronGeometry(0.105, 0);
    pec.scale(1.25, 0.16, 0.72);
    pec.rotateY(side * -0.48);
    pec.rotateZ(side * -0.14);
    pec.translate(side * 0.135, -0.02, 0.07);
    parts.push({ geo: pec, shade: () => [1.2, 1.16, 1.12] });
  });

  // 5. Tiny glossy dark eyes flanking the nose
  [-1, 1].forEach((side) => {
    const eye = new THREE.OctahedronGeometry(0.024, 0);
    eye.translate(side * 0.064, 0.032, 0.235);
    parts.push({ geo: eye, shade: () => [0.09, 0.09, 0.13] });
  });

  // Merge all sub-parts cleanly into one non-indexed BufferGeometry with position, normal & color
  let totalVerts = 0;
  const nonIndexedParts = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    totalVerts += g.attributes.position.count;
    return { g, shade: p.shade };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const { g, shade } of nonIndexedParts) {
    const posAttr = g.attributes.position as THREE.BufferAttribute;
    const normAttr = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const o3 = (offset + i) * 3;
      positions[o3] = x;
      positions[o3 + 1] = y;
      positions[o3 + 2] = z;
      normals[o3] = normAttr.getX(i);
      normals[o3 + 1] = normAttr.getY(i);
      normals[o3 + 2] = normAttr.getZ(i);
      const [cr, cg, cb] = shade(x, y, z);
      colors[o3] = cr;
      colors[o3 + 1] = cg;
      colors[o3 + 2] = cb;
    }
    offset += posAttr.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

/**
 * Builds an ultra-lightweight, single-draw-call InstancedMesh school of small colorful
 * fish swimming naturally along Crystal Creek with GPU vertex-shader tail undulation,
 * zero shadow pass overhead, and zero per-frame heap allocations for rock-solid iPad 60 FPS.
 */
export function buildCreekFishSchoolRig(
  seedNum: number,
  fishCount: number,
): CreekFishSchoolRig {
  const defs: CreekFishDef[] = generateCreekFishSchool(seedNum, fishCount);
  const fishGeo = createCreekFishGeometry();
  const timeUniform = { value: 0 };

  const fishMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.1,
  });
  fishMat.customProgramCacheKey = () => 'creek-fish-swim-v1';
  fishMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFishTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uFishTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
float fishPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.41;
#else
float fishPhase = 0.0;
#endif
float tailW = clamp((0.18 - transformed.z) / 0.72, 0.0, 1.0);
transformed.x += sin(uFishTime * 9.0 + fishPhase - transformed.z * 7.5) * 0.15 * tailW * tailW;`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * 0.72;`,
    );
  };

  const mesh = new THREE.InstancedMesh(fishGeo, fishMat, defs.length);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  const scratchColor = new THREE.Color();
  const scratchMat = new THREE.Matrix4();
  const scratchPos = new THREE.Vector3();
  const scratchQuat = new THREE.Quaternion();
  const scratchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const scratchScale = new THREE.Vector3();

  for (let i = 0; i < defs.length; i++) {
    scratchColor.setHex(defs[i].colorHex);
    mesh.setColorAt(i, scratchColor);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const animate = (timeSec: number) => {
    timeUniform.value = timeSec;
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const pose = sampleCreekFishPose(def, timeSec);
      scratchPos.set(pose.x, pose.y, pose.z);
      scratchEuler.set(0, pose.yaw, pose.bankRoll);
      scratchQuat.setFromEuler(scratchEuler);
      scratchScale.setScalar(def.scale);
      scratchMat.compose(scratchPos, scratchQuat, scratchScale);
      mesh.setMatrixAt(i, scratchMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Seed initial transforms immediately so frame 0 is already cleanly positioned
  animate(0);

  return { mesh, fishCount: defs.length, animate };
}

/**
 * Builds the dedicated Hero Silver King Salmon (~1.6x size of ambient creek fish):
 * shimmering silver-blue dorsal back, vivid rosy-coral lateral stripe, pearl belly,
 * hooked king-salmon snout, sweeping articulated tail fin, and a subtle water-surface
 * ripple ring & sunlit glint so Keepers can easily spot and scoop it along Crystal Creek!
 */
export function buildSilverSalmonRig(mats: WorldMaterials): SilverSalmonRig {
  const root = new THREE.Group();
  const fishGroup = new THREE.Group();
  fishGroup.scale.setScalar(1.62);
  root.add(fishGroup);

  // 1. Sculpted King Salmon body with vertex-colored silver-blue back, rosy lateral stripe & pearl belly
  const bodyPts = [
    new THREE.Vector2(0.016, -0.34),
    new THREE.Vector2(0.048, -0.25),
    new THREE.Vector2(0.095, -0.11),
    new THREE.Vector2(0.132, 0.05),
    new THREE.Vector2(0.124, 0.2),
    new THREE.Vector2(0.082, 0.33),
    new THREE.Vector2(0.032, 0.41),
    new THREE.Vector2(0.008, 0.44),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyPts, 16);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.64, 0.96, 1.0);

  const posAttr = bodyGeo.attributes.position as THREE.BufferAttribute;
  const colArr = new Float32Array(posAttr.count * 3);
  const dorsalCol = new THREE.Color('#6db4de'); // Shimmering silver-blue dorsal back
  const upperFlank = new THREE.Color('#d2ecfa'); // Gleaming polished silver upper flank
  const rosyStripe = new THREE.Color('#ff5e82'); // Vivid rosy-coral King Salmon lateral stripe!
  const pearlBelly = new THREE.Color('#f7fcff'); // Pearlescent white-silver belly
  const curCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (y > 0.045) {
      const t = Math.min(1, (y - 0.045) / 0.075);
      curCol.copy(upperFlank).lerp(dorsalCol, t);
      // Subtle dark silver-slate salmon speckles along dorsal ridge
      if (Math.sin(z * 48 + x * 62) > 0.72 && z < 0.22) {
        curCol.multiplyScalar(0.76);
      }
    } else if (y > -0.025 && z > -0.26 && z < 0.28) {
      // Crisp rosy spawning stripe running horizontally down both sides!
      const stripeWeight = 1 - Math.abs(y - 0.01) / 0.038;
      curCol.copy(upperFlank).lerp(rosyStripe, Math.max(0, Math.min(1, stripeWeight * 1.15)));
    } else {
      curCol.copy(pearlBelly);
    }
    colArr[i * 3] = curCol.r;
    colArr[i * 3 + 1] = curCol.g;
    colArr[i * 3 + 2] = curCol.b;
  }
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

  const salmonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.16,
    metalness: 0.34,
    emissive: 0x3b6078,
    emissiveIntensity: 0.45,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: '#e8f6ff',
    emissive: '#ff8da6',
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.22,
  });
  const eyeDarkMat = new THREE.MeshStandardMaterial({
    color: '#101824',
    roughness: 0.08,
    metalness: 0.18,
  });
  const eyeRingMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#bae6fd',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const bodyMesh = new THREE.Mesh(bodyGeo, salmonMat);
  fishGroup.add(bodyMesh);

  // Sculpted dorsal fin crest + salmon adipose fin + twin swept pectoral & pelvic fins
  const dorsal = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), finMat);
  dorsal.scale.set(0.16, 0.92, 1.48);
  dorsal.rotation.x = -0.34;
  dorsal.position.set(0, 0.135, -0.02);

  const adipose = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), finMat);
  adipose.scale.set(0.22, 0.72, 1.15);
  adipose.rotation.x = -0.3;
  adipose.position.set(0, 0.088, -0.22);
  fishGroup.add(dorsal, adipose);

  [-1, 1].forEach((side) => {
    const pec = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), finMat);
    pec.scale.set(1.38, 0.16, 0.78);
    pec.rotation.set(0, side * -0.45, side * -0.18);
    pec.position.set(side * 0.138, -0.032, 0.09);

    const pelvic = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), finMat);
    pelvic.scale.set(0.9, 0.18, 0.85);
    pelvic.rotation.set(0, side * -0.3, side * -0.35);
    pelvic.position.set(side * 0.075, -0.085, -0.08);

    const eyeRing = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeRingMat);
    eyeRing.position.set(side * 0.056, 0.036, 0.295);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeDarkMat);
    pupil.position.set(side * 0.064, 0.038, 0.305);

    fishGroup.add(pec, pelvic, eyeRing, pupil);
  });

  // Articulated forked tail fin pivot for smooth lifelike swimming swish!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.31);
  [-1, 1].forEach((vSign) => {
    const lobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), finMat);
    lobe.scale.set(0.18, 0.58, 1.42);
    lobe.rotation.x = vSign * -0.46;
    lobe.position.set(0, vSign * 0.078, -0.15);
    tailPivot.add(lobe);
  });
  fishGroup.add(tailPivot);

  // 2. Subtle Shimmering Water-Surface Ripple Ring & Sunlit Glint directly above the Salmon!
  const rippleUniforms = { uTime: { value: 0 }, uFade: { value: 1 } };
  const surfaceRippleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: rippleUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFade;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        if (r >= 1.0) discard;
        float ring1 = smoothstep(0.58, 0.96, 0.5 + 0.5 * sin(r * 16.0 - uTime * 4.6));
        float ring2 = smoothstep(0.68, 0.98, 0.5 + 0.5 * sin(r * 10.0 - uTime * 3.0 + 1.5));
        float edge = (1.0 - smoothstep(0.45, 1.0, r)) * smoothstep(0.08, 0.25, r);
        float alpha = (ring1 * 0.52 + ring2 * 0.34) * edge * 0.65 * uFade;
        if (alpha <= 0.01) discard;
        vec3 col = mix(vec3(0.78, 0.96, 1.0), vec3(1.0, 0.86, 0.9), ring2 * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const surfaceRipple = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), surfaceRippleMat);
  surfaceRipple.rotation.x = -Math.PI / 2;
  surfaceRipple.renderOrder = 3;
  root.add(surfaceRipple);

  const glintMat = new THREE.SpriteMaterial({
    map: mats.glowHaloMap,
    color: '#e0f7ff',
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glintSprite = new THREE.Sprite(glintMat);
  glintSprite.scale.setScalar(0.95);
  glintSprite.renderOrder = 4;
  root.add(glintSprite);

  const animate = (
    timeSec: number,
    pose: { x: number; y: number; z: number; yaw: number; bankRoll: number },
    leapProgress = 0,
  ) => {
    rippleUniforms.uTime.value = timeSec;
    const isLeaping = leapProgress > 0;
    const leapArc = isLeaping ? Math.sin(leapProgress * Math.PI) * 1.35 : 0;
    const fadeOut = isLeaping ? Math.max(0, 1 - Math.max(0, (leapProgress - 0.65) / 0.35)) : 1;

    fishGroup.position.set(pose.x, pose.y + leapArc, pose.z);
    fishGroup.rotation.set(
      isLeaping ? -Math.cos(leapProgress * Math.PI) * 0.95 : 0,
      pose.yaw + (isLeaping ? leapProgress * Math.PI * 1.5 : 0),
      pose.bankRoll + Math.sin(timeSec * 5.2) * 0.06,
    );
    fishGroup.scale.setScalar(1.62 * (0.35 + 0.65 * fadeOut));

    // Fluid sinusoidal tail swish (faster during joyful catch leap!)
    tailPivot.rotation.y = Math.sin(timeSec * (isLeaping ? 24 : 8.5)) * (isLeaping ? 0.52 : 0.32);

    // Keep surface ripple & glint right at WATER_LEVEL directly above the salmon
    surfaceRipple.position.set(pose.x, WATER_LEVEL + 0.032, pose.z);
    rippleUniforms.uFade.value = isLeaping ? Math.max(0, 1 - leapProgress * 1.2) : 1;

    const glintPulse = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
    glintSprite.position.set(pose.x, WATER_LEVEL + 0.14 + leapArc * 0.8, pose.z);
    glintSprite.scale.setScalar(0.82 + glintPulse * 0.38);
    glintMat.opacity = (0.3 + glintPulse * 0.28) * fadeOut;
  };

  return { root, animate };
}
