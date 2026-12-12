import * as THREE from 'three';
import { SeededRNG } from '../game/rng';
import { FROSTGLEN_COORDS } from '../game/terrain';
import {
  computeWeatherAccentWeights,
  selectWeatherParticleCounts,
  type WeatherAccentWeights,
} from '../game/weatherAccents';
import type { TimeOfDay } from '../game/types';

export interface WeatherSkyRig {
  root: THREE.Group;
  update: (
    dt: number,
    timeSec: number,
    timeOfDay: TimeOfDay,
    playerX: number,
    playerY: number,
    playerZ: number,
    enabled: boolean,
  ) => WeatherAccentWeights;
  dispose: () => void;
}

interface PetalState {
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  driftPhase: number;
  swayAmp: number;
  swayFreq: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scale: number;
}

const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

/**
 * Builds a delicate 6-triangle curved blossom petal mesh (14 bytes of index overhead)
 * so falling Sanctuary Meadow petals flutter realistically instead of looking like square dust.
 */
function createBlossomPetalGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    0.0, 0.0, -0.11, // 0: base stem tip
    -0.068, 0.014, -0.02, // 1: left mid
    0.068, 0.014, -0.02, // 2: right mid
    0.0, 0.022, 0.01, // 3: cupped center
    -0.052, 0.006, 0.075, // 4: left upper lobe
    0.052, 0.006, 0.075, // 5: right upper lobe
    0.0, -0.006, 0.115, // 6: rounded petal tip
  ]);
  const indices = [
    0, 1, 3,
    0, 3, 2,
    1, 4, 3,
    3, 5, 2,
    4, 6, 3,
    3, 6, 5,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gracefully curved sky-high ribbon curtain strip for the Frostglen Northern Lights.
 */
function createAuroraRibbonGeometry(
  controlPoints: THREE.Vector3[],
  height: number,
  xSegments: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const ySegments = 4;
  const cols = xSegments + 1;
  const rows = ySegments + 1;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let ix = 0; ix < cols; ix++) {
    const u = ix / xSegments;
    const pt = curve.getPoint(u);
    const tangent = curve.getTangent(u);
    // Outward lean slightly backward as curtain rises into the upper sky
    const perpX = -tangent.z;
    const perpZ = tangent.x;
    const plen = Math.hypot(perpX, perpZ) || 1;
    const nx = perpX / plen;
    const nz = perpZ / plen;

    for (let iy = 0; iy < rows; iy++) {
      const v = iy / ySegments;
      const idx = iy * cols + ix;
      const slant = v * v * 4.5;
      positions[idx * 3] = pt.x + nx * slant;
      positions[idx * 3 + 1] = pt.y + v * height;
      positions[idx * 3 + 2] = pt.z + nz * slant;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < ySegments; iy++) {
    for (let ix = 0; ix < xSegments; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Creates QQ Land's Dynamic Weather & Sky Accents rig:
 * 1. Falling pastel blossom petals in Sunlit Sanctuary Meadow (1 InstancedMesh draw call)
 * 2. Gentle GPU-animated bioluminescent dusk fireflies wrapping around the player (1 Points draw call)
 * 3. Layered Northern Lights Aurora Borealis ribbons arching over Frostglen Snowfields at Starlit Dusk (2 ribbon draw calls)
 *
 * Designed for 60fps on iPad Safari: zero shadow casters, zero extra point lights, zero per-frame allocations,
 * and automatic visibility culling whenever a layer's weight is near zero.
 */
export function createWeatherSkyRig(lightweightPbr: boolean): WeatherSkyRig {
  const counts = selectWeatherParticleCounts(lightweightPbr);
  const rng = new SeededRNG(42077);
  const root = new THREE.Group();
  root.name = 'WeatherSkyAccents';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // ---------------------------------------------------------------------------
  // 1. Falling Blossom Petals in Sunlit Sanctuary Meadow (InstancedMesh)
  // ---------------------------------------------------------------------------
  const petalGeo = createBlossomPetalGeometry();
  geometries.push(petalGeo);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  materials.push(petalMat);

  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, counts.petalCount);
  petalMesh.frustumCulled = false;
  petalMesh.castShadow = false;
  petalMesh.receiveShadow = false;

  const petalPalette = [0xffb7d5, 0xfff5e4, 0xfde68a, 0xffcad4, 0xe9d5ff];
  const petals: PetalState[] = [];
  for (let i = 0; i < counts.petalCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const radius = 2.5 + Math.sqrt(rng.next()) * 39.5;
    petals.push({
      x: Math.cos(angle) * radius,
      y: rng.range(0.5, 14.5),
      z: Math.sin(angle) * radius,
      fallSpeed: rng.range(0.48, 0.95),
      driftPhase: rng.range(0, Math.PI * 2),
      swayAmp: rng.range(0.45, 1.35),
      swayFreq: rng.range(0.75, 1.45),
      rotX: rng.range(0, Math.PI * 2),
      rotY: rng.range(0, Math.PI * 2),
      rotZ: rng.range(0, Math.PI * 2),
      spinX: rng.range(-1.9, 1.9),
      spinY: rng.range(-1.6, 1.6),
      spinZ: rng.range(-1.8, 1.8),
      scale: rng.range(0.85, 1.45),
    });
    _color.setHex(petalPalette[i % petalPalette.length]);
    petalMesh.setColorAt(i, _color);
  }
  if (petalMesh.instanceColor) {
    petalMesh.instanceColor.needsUpdate = true;
  }
  root.add(petalMesh);

  // ---------------------------------------------------------------------------
  // 2. Gentle Firefly Dusk (100% GPU-animated ShaderMaterial Points)
  // ---------------------------------------------------------------------------
  const ffCount = counts.fireflyCount;
  const ffPositions = new Float32Array(ffCount * 3);
  const ffColors = new Float32Array(ffCount * 3);
  const ffPhases = new Float32Array(ffCount);
  const ffSpeeds = new Float32Array(ffCount);
  const ffSizes = new Float32Array(ffCount);
  const fireflyPalette = [0xfef08a, 0xd9f99d, 0xfde047, 0xfef9c3];

  for (let i = 0; i < ffCount; i++) {
    ffPositions[i * 3] = rng.range(-26, 26);
    ffPositions[i * 3 + 1] = rng.range(0.55, 4.6);
    ffPositions[i * 3 + 2] = rng.range(-26, 26);
    ffPhases[i] = rng.range(0, Math.PI * 2);
    ffSpeeds[i] = rng.range(0.55, 1.35);
    ffSizes[i] = rng.range(0.85, 1.5);
    _color.setHex(fireflyPalette[i % fireflyPalette.length]);
    ffColors[i * 3] = _color.r;
    ffColors[i * 3 + 1] = _color.g;
    ffColors[i * 3 + 2] = _color.b;
  }

  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
  fireflyGeo.setAttribute('aColor', new THREE.BufferAttribute(ffColors, 3));
  fireflyGeo.setAttribute('aPhase', new THREE.BufferAttribute(ffPhases, 1));
  fireflyGeo.setAttribute('aSpeed', new THREE.BufferAttribute(ffSpeeds, 1));
  fireflyGeo.setAttribute('aSize', new THREE.BufferAttribute(ffSizes, 1));
  geometries.push(fireflyGeo);

  const fireflyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAnchor: { value: new THREE.Vector3(0, 0, 0) },
      uIntensity: { value: 0 },
      uPointScale: { value: lightweightPbr ? 210.0 : 250.0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      uniform float uTime;
      uniform vec3 uAnchor;
      uniform float uIntensity;
      uniform float uPointScale;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // Wrap smoothly inside a 52m local volume centered on the player so fireflies float everywhere at dusk
        vec2 rel = mod(position.xz - uAnchor.xz + 26.0, 52.0) - 26.0;
        float t = uTime * aSpeed + aPhase;
        vec2 drift = vec2(
          sin(t * 0.9 + aPhase) * 1.15 + cos(t * 0.45) * 0.45,
          cos(t * 0.78 - aPhase) * 1.15 + sin(t * 0.52) * 0.45
        );
        vec2 worldXZ = uAnchor.xz + rel + drift;
        float bobY = sin(t * 1.25 + aPhase * 1.7) * 0.55;
        float worldY = max(0.35, uAnchor.y + position.y + bobY);

        // Organic warm lantern pulse per firefly + gentle radial fade near volume boundary
        float pulse = 0.22 + 0.78 * pow(0.5 + 0.5 * sin(uTime * (1.2 + aSpeed * 0.65) + aPhase * 3.7), 2.2);
        float edgeFade = 1.0 - smoothstep(18.0, 25.5, length(rel));
        vAlpha = uIntensity * pulse * edgeFade;
        vColor = aColor;

        vec4 mvPosition = modelViewMatrix * vec4(worldXZ.x, worldY, worldXZ.y, 1.0);
        float dist = max(2.0, -mvPosition.z);
        gl_PointSize = clamp((uPointScale * aSize * (0.72 + 0.28 * pulse)) / dist, 3.0, 26.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 7.5);
        float halo = pow(1.0 - d, 2.2) * 0.68;
        vec3 col = mix(vColor, vec3(1.0, 0.99, 0.9), core * 0.72);
        gl_FragColor = vec4(col, (core + halo) * vAlpha);
      }
    `,
  });
  materials.push(fireflyMat);

  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  fireflyPoints.frustumCulled = false;
  fireflyPoints.visible = false;
  root.add(fireflyPoints);

  // ---------------------------------------------------------------------------
  // 3. Aurora Borealis Shimmering Curtains over Frostglen Snowfields (Starlit Dusk)
  // ---------------------------------------------------------------------------
  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'FrostglenAurora';
  auroraGroup.visible = false;

  const fx = FROSTGLEN_COORDS.x;
  const fz = FROSTGLEN_COORDS.z;

  const ribbonGeoA = createAuroraRibbonGeometry(
    [
      new THREE.Vector3(fx - 64, 29, fz + 24),
      new THREE.Vector3(fx - 34, 33, fz - 12),
      new THREE.Vector3(fx - 2, 35, fz - 28),
      new THREE.Vector3(fx + 32, 32, fz - 22),
      new THREE.Vector3(fx + 66, 28, fz - 36),
    ],
    31,
    counts.auroraSegments,
  );
  const ribbonGeoB = createAuroraRibbonGeometry(
    [
      new THREE.Vector3(fx - 46, 37, fz - 18),
      new THREE.Vector3(fx - 14, 41, fz - 40),
      new THREE.Vector3(fx + 18, 42, fz - 34),
      new THREE.Vector3(fx + 52, 38, fz - 46),
    ],
    28,
    Math.max(24, Math.floor(counts.auroraSegments * 0.85)),
  );
  geometries.push(ribbonGeoA, ribbonGeoB);

  const createAuroraMat = (phaseOffset: number, speedScale: number, opacityScale: number) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uPhase: { value: phaseOffset },
        uSpeed: { value: speedScale },
        uOpacityScale: { value: opacityScale },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPhase;
        uniform float uSpeed;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec3 p = position;
          float wave1 = sin(uv.x * 10.5 - uTime * 0.42 * uSpeed + uPhase) * 4.4;
          float wave2 = cos(uv.x * 18.0 + uTime * 0.28 * uSpeed - uPhase * 1.4) * 2.1;
          float heightInfluence = 0.35 + 0.65 * uv.y;
          p.x += (wave1 + wave2) * 0.55 * heightInfluence;
          p.z += (wave1 - wave2) * 0.65 * heightInfluence;
          p.y += sin(uv.x * 6.5 + uTime * 0.25 + uPhase) * 1.6;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        uniform float uSpeed;
        uniform float uOpacityScale;
        varying vec2 vUv;

        void main() {
          // Soft fade on all 4 curtain edges so ribbons float naturally in the night sky
          float horizFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float bottomEdge = smoothstep(0.0, 0.18, vUv.y);
          float topFade = pow(1.0 - vUv.y, 1.65);

          // Shimmering vertical solar-wind curtain striations
          float t = uTime * uSpeed;
          float s1 = 0.5 + 0.5 * sin(vUv.x * 34.0 + t * 0.65 + uPhase + sin(vUv.x * 8.0 - t * 0.3) * 2.2);
          float s2 = 0.5 + 0.5 * sin(vUv.x * 62.0 - t * 0.92 + uPhase * 2.1);
          float s3 = 0.5 + 0.5 * sin(vUv.x * 15.0 + t * 0.24 - vUv.y * 2.0 + uPhase);
          float rays = (0.34 + 0.66 * pow(s1 * 0.62 + s2 * 0.38, 1.35)) * (0.68 + 0.32 * s3);

          // Authentic vertical Arctic palette: vivid emerald hem -> glacial cyan -> polar violet top
          vec3 emerald = vec3(0.18, 0.98, 0.64);
          vec3 cyan = vec3(0.22, 0.88, 1.0);
          vec3 violet = vec3(0.76, 0.44, 0.98);
          vec3 col = mix(emerald, cyan, smoothstep(0.08, 0.52, vUv.y));
          col = mix(col, violet, smoothstep(0.48, 0.92, vUv.y));

          // Extra bright glowing curtain base ridge
          float lowerRim = exp(-pow((vUv.y - 0.14) * 6.0, 2.0)) * 0.55;
          col += emerald * lowerRim * s1;

          float alpha = horizFade * bottomEdge * topFade * rays * uIntensity * uOpacityScale;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    materials.push(mat);
    return mat;
  };

  const auroraMatA = createAuroraMat(0.0, 1.0, 0.58);
  const auroraMatB = createAuroraMat(2.35, 0.78, 0.42);
  const auroraMeshA = new THREE.Mesh(ribbonGeoA, auroraMatA);
  const auroraMeshB = new THREE.Mesh(ribbonGeoB, auroraMatB);
  auroraMeshA.frustumCulled = false;
  auroraMeshB.frustumCulled = false;
  auroraMeshA.renderOrder = -20;
  auroraMeshB.renderOrder = -21;
  auroraGroup.add(auroraMeshA, auroraMeshB);
  root.add(auroraGroup);

  const update = (
    dt: number,
    timeSec: number,
    timeOfDay: TimeOfDay,
    playerX: number,
    playerY: number,
    playerZ: number,
    enabled: boolean,
  ): WeatherAccentWeights => {
    const weights = computeWeatherAccentWeights(timeOfDay, playerX, playerZ, enabled);

    // 1. Update Meadow Blossom Petals only when visible near Sanctuary Meadow
    const showPetals = weights.petalWeight > 0.015;
    petalMesh.visible = showPetals;
    if (showPetals) {
      petalMat.opacity = 0.88 * weights.petalWeight;
      const stepDt = Math.min(dt, 0.05);
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.y -= p.fallSpeed * stepDt;
        p.rotX += p.spinX * stepDt;
        p.rotY += p.spinY * stepDt;
        p.rotZ += p.spinZ * stepDt;
        if (p.y < 0.25) {
          p.y = 12.0 + ((i * 1.37) % 3.5);
        }
        const swayX = Math.sin(timeSec * p.swayFreq + p.driftPhase) * p.swayAmp;
        const swayZ = Math.cos(timeSec * p.swayFreq * 0.82 + p.driftPhase * 1.3) * p.swayAmp;
        // Softly shrink petals right near the ground so they settle & dissolve gracefully
        const groundFade = Math.min(1, Math.max(0.15, (p.y - 0.2) * 1.25));
        const s = p.scale * groundFade;

        _pos.set(p.x + swayX, p.y, p.z + swayZ);
        _euler.set(p.rotX, p.rotY, p.rotZ);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        petalMesh.setMatrixAt(i, _mat4);
      }
      petalMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update GPU Fireflies (zero CPU vertex loop!)
    const showFireflies = weights.fireflyWeight > 0.01;
    fireflyPoints.visible = showFireflies;
    if (showFireflies) {
      fireflyMat.uniforms.uTime.value = timeSec;
      fireflyMat.uniforms.uAnchor.value.set(playerX, playerY, playerZ);
      fireflyMat.uniforms.uIntensity.value = weights.fireflyWeight;
    }

    // 3. Update Frostglen Aurora Borealis Ribbons
    const showAurora = weights.auroraWeight > 0.01;
    auroraGroup.visible = showAurora;
    if (showAurora) {
      auroraMatA.uniforms.uTime.value = timeSec;
      auroraMatA.uniforms.uIntensity.value = weights.auroraWeight;
      auroraMatB.uniforms.uTime.value = timeSec;
      auroraMatB.uniforms.uIntensity.value = weights.auroraWeight;
    }

    return weights;
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { root, update, dispose };
}
