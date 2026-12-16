import * as THREE from 'three';
import {
  BANDIT_HIDEOUT_RADIUS,
  BANDIT_JAIL_COORDS,
  FROSTGLEN_COORDS,
  FROSTGLEN_RADIUS,
  SUNSPIRE_COORDS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_RADIUS,
} from '../game/terrain';

const MEADOW_TEX_URL = '/src/assets/images/tex_meadow_moss_1796491521179.jpg';
const STONE_TEX_URL = '/src/assets/images/tex_sanctuary_stone_1796491520738.jpg';
const BARK_TEX_URL = '/src/assets/images/tex_woodland_bark_1796491521343.jpg';

export interface WorldMaterials {
  meadowTerrain: THREE.MeshStandardMaterial;
  stoneMasonry: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  woodBark: THREE.MeshStandardMaterial;
  birchBark: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  foliageCanopy: THREE.MeshStandardMaterial;
  foliageInstanced: THREE.MeshStandardMaterial;
  foliageShaded: THREE.MeshStandardMaterial;
  mushroomCap: THREE.MeshStandardMaterial;
  mushroomCapShaded: THREE.MeshStandardMaterial;
  mushroomGills: THREE.MeshStandardMaterial;
  mushroomStem: THREE.MeshStandardMaterial;
  mushroomGillMap: THREE.CanvasTexture;
  mushroomGillNormal: THREE.CanvasTexture;
  mossyBoulder: THREE.MeshStandardMaterial;
  mossyBoulderInstanced: THREE.MeshStandardMaterial;
  crystalWater: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  glowPaper: THREE.MeshStandardMaterial;
  brassMetal: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  shingleRoof: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  spookyStone: THREE.MeshStandardMaterial;
  crystalShard: THREE.MeshStandardMaterial;
  furBump: THREE.CanvasTexture;
  featherBump: THREE.CanvasTexture;
  scaleBump: THREE.CanvasTexture;
  shellBump: THREE.CanvasTexture;
  furNormal: THREE.CanvasTexture;
  featherNormal: THREE.CanvasTexture;
  scaleNormal: THREE.CanvasTexture;
  shellNormal: THREE.CanvasTexture;
  bellyRibNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  cliffRockNormal: THREE.CanvasTexture;
  caveRockMap: THREE.CanvasTexture;
  caveRockNormal: THREE.CanvasTexture;
  caveRockRoughnessMap: THREE.CanvasTexture;
  caveVeinEmissiveMap: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  organicNormal: THREE.CanvasTexture;
  qqVelvetFurMap: THREE.CanvasTexture;
  qqVelvetRoughnessMap: THREE.CanvasTexture;
  qqCatStarMap: THREE.CanvasTexture;
  qqCatStarEmissiveMap: THREE.CanvasTexture;
  qqCrocScaleMap: THREE.CanvasTexture;
  qqCrocScaleRoughnessMap: THREE.CanvasTexture;
  qqCrocBellyMap: THREE.CanvasTexture;
  qqShellPatternMap: THREE.CanvasTexture;
  qqOctopusSkinMap: THREE.CanvasTexture;
  qqOctopusEmissiveMap: THREE.CanvasTexture;
  qqOctopusNormal: THREE.CanvasTexture;
  qqKoalaFurMap: THREE.CanvasTexture;
  qqKoalaRoughnessMap: THREE.CanvasTexture;
  qqKoalaNormal: THREE.CanvasTexture;
  qqBatWingMap: THREE.CanvasTexture;
  qqBatWingEmissiveMap: THREE.CanvasTexture;
  qqBatWingNormal: THREE.CanvasTexture;
  qqGeckoSkinMap: THREE.CanvasTexture;
  qqGeckoEmissiveMap: THREE.CanvasTexture;
  qqGeckoNormal: THREE.CanvasTexture;
  qqPangolinCrystalMap: THREE.CanvasTexture;
  qqPangolinCrystalRoughnessMap: THREE.CanvasTexture;
  qqPangolinCrystalNormal: THREE.CanvasTexture;
  qqCalicoCatMap: THREE.CanvasTexture;
  qqRedPandaTailMap: THREE.CanvasTexture;
  qqIrisRoundMap: THREE.CanvasTexture;
  qqIrisSlitMap: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  softSmokeMap: THREE.CanvasTexture;
  glowHaloMap: THREE.CanvasTexture;
  lightweightPbr: boolean;
  disposables: { dispose: () => void }[];
}

/**
 * Converts a tileable grayscale height canvas into a true tangent-space RGB NormalMap
 * using a wrapping 3x3 Sobel filter. One normal-map texture fetch replaces three
 * screen-space bump-map taps (sharper specular micro-relief AND faster on iPad GPUs).
 */
function heightCanvasToNormalMap(
  sourceCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Organic fractured cliff-slate & mossy boulder height-derived normal map
 * (horizontal geological rock strata + jagged fractures + mineral pitting, ZERO masonry brick grids!).
 */
function createCliffRockNormalMap(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Layered wavy geological strata bands (no rectilinear brick seams!)
  for (let y = 0; y < size; y += 3) {
    const strata =
      128 +
      Math.sin(y * 0.14) * 26 +
      Math.sin(y * 0.37 + 1.2) * 14 +
      Math.cos(y * 0.06) * 18;
    const v = Math.max(40, Math.min(220, Math.round(strata)));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 3);
  }

  // Organic angular rock facet planes & weathering pits
  for (let i = 0; i < 240; i++) {
    const x = (i * 73 + (i % 13) * 17) % size;
    const y = (i * 119 + (i % 17) * 11) % size;
    const rx = 8 + (i % 9) * 4;
    const ry = 5 + (i % 7) * 3;
    const v = i % 3 === 0 ? 178 : i % 2 === 0 ? 104 : 142;
    ctx.fillStyle = `rgba(${v},${v},${v},0.38)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ((i * 23) % 100) * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal natural fissure veins
  ctx.strokeStyle = 'rgba(34,34,34,0.52)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 26; i++) {
    const x0 = (i * 59) % size;
    const y0 = (i * 43) % size;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 18 + (i % 5) * 6, y0 + 12 + (i % 4) * 7);
    ctx.lineTo(x0 + 28 + (i % 7) * 5, y0 + 28 + (i % 5) * 6);
    ctx.stroke();
  }

  return heightCanvasToNormalMap(canvas, 2.5, 1.8, 1.8);
}

/**
 * Seamless procedural subterranean cave-rock PBR set for Prism Grotto:
 * - `map`: layered wet blue-slate & cool limestone strata with crevice AO and damp mineral seepage streaks
 * - `normalMap`: wrapping 3x3 Sobel normal map carved from strata ridges, angular cleavage & fractures
 * - `roughnessMap`: glossy wet seepage bands (0.24..0.44) contrasting matte dry slate ledges (0.78..0.95)
 * - `veinEmissiveMap`: delicate branching mineral fissure veins (tinted cyan/amethyst by material emissive)
 */
function createCaveRockStrataTextures(size = 512): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  veinEmissiveMap: THREE.CanvasTexture;
} {
  const albedoCanvas = document.createElement('canvas');
  const heightCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const veinCanvas = document.createElement('canvas');
  albedoCanvas.width = heightCanvas.width = roughCanvas.width = veinCanvas.width = size;
  albedoCanvas.height = heightCanvas.height = roughCanvas.height = veinCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const hCtx = heightCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const vCtx = veinCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const ad = aImg.data;
  const hd = hImg.data;
  const rd = rImg.data;

  const TAU = Math.PI * 2;
  const invSize = 1 / size;

  // Deterministic tileable periodic strata + wet seepage + mineral speckle field
  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      // Gently folded sedimentary limestone/slate bedding planes (strictly periodic in u, v)
      const warp =
        Math.sin(u * TAU * 2 + Math.cos(v * TAU) * 0.8) * 0.055 +
        Math.sin(u * TAU * 5 - v * TAU * 2) * 0.02 +
        Math.cos(u * TAU * 3 + v * TAU * 3) * 0.015;
      const sv = (v + warp) * TAU;

      const bandA = Math.sin(sv * 6) * 0.42;
      const bandB = Math.sin(sv * 14 + 1.3) * 0.28;
      const bandC = Math.cos(sv * 27 - 0.7) * 0.14;
      const fine =
        Math.sin((u * 19 + v * 11) * TAU) * Math.cos((u * 13 - v * 23) * TAU) * 0.16;

      // Subtle terraced ledge height (0..1) with crisp horizontal bedding crevices
      let elev = 0.52 + (bandA + bandB + bandC + fine) * 0.34;
      const terrace = Math.sin(sv * 12);
      if (terrace < -0.76) {
        elev -= (-0.76 - terrace) * 0.78;
      }
      elev = Math.max(0.05, Math.min(0.96, elev));

      // Hash micro-grain for authentic limestone sparkle & mineral pitting
      const hash = (((Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1) + 1) % 1;
      const grit = (hash - 0.5) * 0.08;
      const hFinal = Math.max(0.03, Math.min(0.98, elev + grit));

      // Damp vertical water-seepage sheen streaks
      const seepWave =
        Math.sin(u * TAU * 4 + Math.sin(v * TAU * 2) * 0.6) * 0.5 +
        Math.sin(u * TAU * 9 + 2.1) * 0.32 +
        Math.cos(u * TAU * 15 - v * TAU) * 0.18;
      const wetness = Math.max(0, Math.min(1, (seepWave - 0.2) * 1.48 + (1 - hFinal) * 0.28));

      // Neutral-light cool slate-limestone albedo (vertex colors tint it cleanly per chamber!)
      const tone = 0.64 + hFinal * 0.38 - wetness * 0.14 + grit * 0.45;
      const mica = hash > 0.985 ? 30 : 0; // Tiny wet quartz/mica glint specks
      const idx = (y * size + x) * 4;
      ad[idx] = Math.max(0, Math.min(255, Math.round(tone * 196 + mica * 0.8)));
      ad[idx + 1] = Math.max(0, Math.min(255, Math.round(tone * 206 + mica * 0.95)));
      ad[idx + 2] = Math.max(0, Math.min(255, Math.round(tone * 232 + mica)));
      ad[idx + 3] = 255;

      const hv = Math.round(hFinal * 255);
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
      hd[idx + 3] = 255;

      // Roughness: wet streaks 0.22..0.44, dry rough slate 0.78..0.95
      const rough = Math.max(0.22, Math.min(0.95, 0.88 - wetness * 0.6 + (hash - 0.5) * 0.1));
      const rv = Math.round(rough * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Carve seamless wrapped angular rock fracture seams + delicate branching glowing mineral veins
  vCtx.fillStyle = '#000000';
  vCtx.fillRect(0, 0, size, size);
  const scale = size / 512;

  const strokePolyline = (
    ctx: CanvasRenderingContext2D,
    pts: readonly [number, number][],
    ox: number,
    oy: number,
  ): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    for (let s = 1; s < pts.length; s++) {
      ctx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
    }
    ctx.stroke();
  };

  for (let i = 0; i < 28; i++) {
    const startX = ((i * 97 + (i % 7) * 31) % 512) * scale;
    const startY = ((i * 61 + (i % 5) * 47) % 512) * scale;
    const isGlowingVein = i % 3 === 0;
    const pts: Array<[number, number]> = [[startX, startY]];
    let cx = startX;
    let cy = startY;
    for (let s = 1; s <= 5; s++) {
      cx += (26 + ((i * 19 + s * 37) % 34) - 10) * scale;
      cy += (18 + ((i * 23 + s * 41) % 32) - 8) * scale;
      pts.push([cx, cy]);
    }

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        // Deep height & albedo cleavage crack
        hCtx.strokeStyle = 'rgba(20,20,20,0.62)';
        hCtx.lineWidth = (2.3 + (i % 3) * 0.9) * scale;
        strokePolyline(hCtx, pts, ox, oy);

        aCtx.strokeStyle = 'rgba(24,28,48,0.48)';
        aCtx.lineWidth = (2.1 + (i % 2) * 0.8) * scale;
        strokePolyline(aCtx, pts, ox, oy);

        // Crisp bevel highlight right along one edge of the rock cleavage
        hCtx.strokeStyle = 'rgba(240,240,240,0.24)';
        hCtx.lineWidth = 1.15 * scale;
        strokePolyline(hCtx, pts, ox + 1.4 * scale, oy + 1.4 * scale);

        if (isGlowingVein) {
          // Soft outer mineral glow + razor-sharp crystal core inside the crack
          vCtx.lineCap = 'round';
          vCtx.lineJoin = 'round';
          vCtx.strokeStyle = 'rgba(130,195,255,0.38)';
          vCtx.lineWidth = 5.4 * scale;
          strokePolyline(vCtx, pts, ox, oy);

          vCtx.strokeStyle = 'rgba(255,255,255,0.95)';
          vCtx.lineWidth = 1.75 * scale;
          strokePolyline(vCtx, pts, ox, oy);

          // Wet glossy crystal sheen right on the mineral vein
          rCtx.strokeStyle = 'rgb(36,36,36)';
          rCtx.lineWidth = 3.2 * scale;
          strokePolyline(rCtx, pts, ox, oy);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const normalMap = heightCanvasToNormalMap(heightCanvas, 3.1, 1, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const veinEmissiveMap = new THREE.CanvasTexture(veinCanvas);
  veinEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  veinEmissiveMap.wrapS = veinEmissiveMap.wrapT = THREE.RepeatWrapping;

  return { map, normalMap, roughnessMap, veinEmissiveMap };
}

function createProceduralBumpMap(
  mode: 'organic' | 'stone' | 'bark',
  size = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (mode === 'organic') {
    for (let i = 0; i < 1400; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const r = 2 + (i % 6);
      const shade = 100 + ((i * 29) % 75);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'stone') {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#363636';
    ctx.lineWidth = 4;
    const step = size / 4;
    for (let r = 0; r < 4; r++) {
      const y = r * step;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const offset = (r % 2) * (step * 0.5);
      for (let c = 0; c < 4; c++) {
        const x = (c * step + offset) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + step);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 600; i++) {
      const x = (i * 59) % size;
      const y = (i * 97) % size;
      const shade = 120 + ((i * 19) % 60);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
      ctx.fillRect(x, y, 3, 3);
    }
  } else {
    // bark vertical grooves
    for (let x = 0; x < size; x += 4) {
      const wave = Math.sin(x * 0.25) * 28 + 128;
      ctx.fillStyle = `rgb(${wave | 0},${wave | 0},${wave | 0})`;
      ctx.fillRect(x, 0, 3, size);
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const x = (i * 17) % size;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 8, size * 0.33, x - 8, size * 0.66, x, size);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(14, 18, 14, 0.92)');
  grad.addColorStop(0.38, 'rgba(14, 18, 14, 0.62)');
  grad.addColorStop(0.72, 'rgba(14, 18, 14, 0.2)');
  grad.addColorStop(1, 'rgba(14, 18, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painterly dappled brushstroke texture (near-neutral high-key value variation) so
 * round tree canopies & berry bushes harmonize with the illustrated clover-and-grass ground
 * while letting per-instance colors and top-to-bottom vertex gradients shine cleanly.
 */
function createPainterlyFoliageTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5e7df';
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping painterly leaf-cluster daubs (tileable wrap)
  for (let i = 0; i < 340; i++) {
    const x = (i * 73 + (i % 13) * 19) % size;
    const y = (i * 109 + (i % 11) * 17) % size;
    const rx = 10 + (i % 7) * 3.5;
    const ry = 6 + (i % 5) * 2.6;
    const rot = ((i * 37) % 180) * (Math.PI / 180);
    const bright = i % 3 === 0;
    const cool = i % 5 === 0;
    ctx.fillStyle = bright
      ? 'rgba(255, 252, 232, 0.24)'
      : cool
        ? 'rgba(162, 186, 178, 0.22)'
        : 'rgba(182, 198, 168, 0.22)';

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = x + ox * size;
        const py = y + oy * size;
        if (px < -rx * 2 || px > size + rx * 2 || py < -ry * 2 || py > size + ry * 2) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Crisp subtle fine brushstroke flecks matching the clover meadow grain
  for (let i = 0; i < 240; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const len = 5 + (i % 5) * 2;
    const ang = ((i * 29) % 360) * (Math.PI / 180);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 250, 224, 0.18)' : 'rgba(128, 146, 134, 0.18)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Painterly storybook mushroom cap texture with subtle radial brushstrokes
 * and soft cream speckles that tint cleanly with per-instance & vertex colors.
 */
function createPainterlyMushroomTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e8e2dc';
  ctx.fillRect(0, 0, size, size);

  // Painterly vertical/radial cap striations
  for (let i = 0; i < 160; i++) {
    const x = (i * 19) % size;
    const w = 3 + (i % 4) * 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 236, 0.16)' : 'rgba(155, 138, 152, 0.16)';
    ctx.fillRect(x, 0, w, size);
  }

  // Soft storybook cream spots scattered on upper cap region
  for (let i = 0; i < 26; i++) {
    const sx = (i * 67 + 19) % size;
    const sy = 18 + ((i * 43) % (size * 0.68));
    const sr = 6 + (i % 5) * 3.2;
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
    g.addColorStop(0, 'rgba(255, 250, 235, 0.56)');
    g.addColorStop(0.65, 'rgba(255, 246, 224, 0.25)');
    g.addColorStop(1, 'rgba(255, 246, 224, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Warm mossy slate / earthy grey-brown stone grain texture so low-poly boulders
 * read crisply as weathered stone clearly distinct from green berry bushes and foliage.
 */
function createMossyBoulderTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#867e73');
  grad.addColorStop(0.5, '#726b62');
  grad.addColorStop(1, '#666058');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle fractured stone facet patches (earthy slate & warm sandstone tones)
  for (let i = 0; i < 120; i++) {
    const x = (i * 71) % size;
    const y = (i * 113) % size;
    const w = 14 + (i % 6) * 7;
    const h = 10 + (i % 5) * 6;
    const palette = [
      'rgba(154, 144, 130, 0.28)',
      'rgba(92, 86, 80, 0.3)',
      'rgba(130, 121, 108, 0.24)',
      'rgba(74, 72, 68, 0.26)',
    ];
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(x, y, w, h);
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 47) % size;
    const y = (i * 89) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(218, 206, 188, 0.22)' : 'rgba(54, 50, 46, 0.24)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle weathered crevice lines
  ctx.strokeStyle = 'rgba(48, 44, 40, 0.34)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    const x0 = (i * 59) % size;
    const y0 = (i * 37) % size;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + ((i % 3) - 1) * 24 + 14, y0 + 18 + (i % 4) * 8);
    ctx.stroke();
  }

  // Very subtle muted lichen/moss patina flecks (earthy olive, never neon bush-green)
  for (let i = 0; i < 18; i++) {
    const mx = (i * 83 + 17) % size;
    const my = (i * 61 + 11) % size;
    const mr = 8 + (i % 4) * 5;
    const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
    mg.addColorStop(0, 'rgba(116, 126, 94, 0.28)');
    mg.addColorStop(1, 'rgba(116, 126, 94, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Soft radial-faded translucent wispy smoke texture fading completely to 0% alpha
 * before the edges — replaces hard-edged grey spheres above the Sanctuary chimney.
 */
function createSoftSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes: [number, number, number, number][] = [
    [64, 64, 46, 0.68],
    [48, 58, 32, 0.48],
    [80, 62, 30, 0.45],
    [62, 48, 28, 0.42],
    [66, 78, 26, 0.36],
  ];
  for (const [cx, cy, r, a] of lobes) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(246, 240, 232, ${a})`);
    grad.addColorStop(0.55, `rgba(232, 224, 214, ${a * 0.45})`);
    grad.addColorStop(1, 'rgba(220, 214, 206, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared smooth exponential radial glow sprite texture for additive light halos
 * around the Campfire, Arch hanging lanterns, player crown sparks, and rising embers.
 */
function createGlowHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 250, 235, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 232, 195, 0.26)');
  grad.addColorStop(0.76, 'rgba(255, 214, 165, 0.06)');
  grad.addColorStop(1, 'rgba(255, 200, 140, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterCausticsTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#277f99');
  bg.addColorStop(0.5, '#359bb5');
  bg.addColorStop(1, '#267994');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft layered caustic shimmer ribbons
  for (let i = 0; i < 65; i++) {
    const x = (i * 79) % size;
    const y = (i * 131) % size;
    const r = 18 + (i % 7) * 10;
    const grad = ctx.createRadialGradient(x, y, r * 0.45, x, y, r);
    grad.addColorStop(0, 'rgba(205, 250, 255, 0)');
    grad.addColorStop(0.75, 'rgba(198, 248, 255, 0.24)');
    grad.addColorStop(1, 'rgba(205, 250, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(225, 252, 255, 0.28)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) {
    const y0 = (i / 24) * size;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(size * 0.33, y0 + 18, size * 0.66, y0 - 18, size, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

function createParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 247, 214, 0.78)');
  grad.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCreatureSurfaceBump(
  mode: 'fur' | 'feather' | 'scale' | 'shell',
  size = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (mode === 'fur') {
    // Soft multi-pass silky guard hairs + undercoat tufts (fast startup on mobile/tablet)
    for (let pass = 0; pass < 2; pass++) {
      const count = pass === 0 ? 1500 : 1000;
      for (let i = 0; i < count; i++) {
        const x = (i * (pass === 0 ? 71 : 103) + pass * 37) % size;
        const y = (i * (pass === 0 ? 139 : 191)) % size;
        const len = pass === 0 ? 9 + (i % 9) : 6 + (i % 7);
        const sway = Math.sin(x * 0.06 + y * 0.04) * 2.2;
        const shade = pass === 0 ? 78 + ((i * 29) % 86) : 128 + ((i * 31) % 92);
        ctx.strokeStyle = `rgba(${shade},${shade},${shade},${pass === 0 ? 0.65 : 0.5})`;
        ctx.lineWidth = pass === 0 ? 2.1 : 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
        ctx.stroke();
      }
    }
  } else if (mode === 'feather') {
    const rows = 14;
    const cols = 10;
    const rw = size / cols;
    const rh = size / rows;
    for (let r = -1; r < rows + 2; r++) {
      for (let c = -1; c < cols + 2; c++) {
        const cx = c * rw + (r % 2) * (rw * 0.5);
        const cy = r * rh;
        const grad = ctx.createRadialGradient(cx, cy - rh * 0.25, 2, cx, cy, rw * 0.72);
        grad.addColorStop(0, '#dcdcdc');
        grad.addColorStop(0.65, '#9e9e9e');
        grad.addColorStop(0.92, '#5a5a5a');
        grad.addColorStop(1, '#323232');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw * 0.56, rh * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fine central feather shaft + barb lines
        ctx.strokeStyle = 'rgba(235,235,235,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rh * 0.65);
        ctx.lineTo(cx, cy + rh * 0.68);
        ctx.stroke();
      }
    }
  } else if (mode === 'scale') {
    const step = size / 14;
    for (let r = -1; r < 18; r++) {
      for (let c = -1; c < 16; c++) {
        const cx = c * step + (r % 2) * (step * 0.5);
        const cy = r * (step * 0.72);
        const grad = ctx.createRadialGradient(cx, cy - step * 0.12, 2, cx, cy, step * 0.58);
        grad.addColorStop(0, '#e2e2e2');
        grad.addColorStop(0.7, '#9a9a9a');
        grad.addColorStop(1, '#383838');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(42,42,42,0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  } else {
    // Organic domed tortoise scute plates with concentric growth rings
    const rad = Math.round(size * 0.09);
    const dx = rad * 1.68;
    const dy = rad * 1.46;
    for (let r = -1; r < 10; r++) {
      for (let c = -1; c < 10; c++) {
        const cx = c * dx + (r % 2) * (dx * 0.5);
        const cy = r * dy;
        for (let ring = 0; ring < 3; ring++) {
          const scale = 0.86 - ring * 0.22;
          const shade = 152 + ring * 26;
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.strokeStyle = ring === 0 ? '#2b2b2b' : 'rgba(72,72,72,0.5)';
          ctx.lineWidth = ring === 0 ? 5 : 2;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            const px = cx + Math.cos(a) * rad * scale;
            const py = cy + Math.sin(a) * rad * scale;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

/**
 * Velvety hand-drawn fur/feather diffuse + roughness textures with subtle noise flecks
 * so furred and feathered QQs feel soft and painterly instead of flat-shaded plastic.
 */
function createQQVelvetFurTextures(size = 256): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = '#e5e3df';
  ctx.fillRect(0, 0, size, size);

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Soft multi-pass combed silky fur + delicate velvety undercoat
  const strokeCount = Math.round((size / 256) * 2400);
  for (let i = 0; i < strokeCount; i++) {
    const x = (i * 79 + (i % 13) * 11) % size;
    const y = (i * 137 + (i % 17) * 7) % size;
    const len = 7 + (i % 9);
    const sway = Math.sin(x * 0.045 + y * 0.03) * 2.4;
    const bright = i % 3 === 0;
    const shadow = i % 5 === 0;
    ctx.strokeStyle = bright
      ? 'rgba(255, 253, 248, 0.36)'
      : shadow
        ? 'rgba(164, 158, 174, 0.28)'
        : 'rgba(208, 204, 200, 0.28)';
    ctx.lineWidth = i % 4 === 0 ? 1.85 : 1.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    ctx.stroke();

    const rShade = bright ? 156 : shadow ? 232 : 204;
    rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    rCtx.fillRect(x, y, 2, Math.max(2, len * 0.65));
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { map, roughnessMap };
}

/**
 * QQ Cat mystical lavender-speckled coat with glowing golden stars and crescent moons.
 */
function createQQCatStarTextures(size = 256): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  // Rich velvety lavender-violet gradient base so golden stars & crescents pop vividly
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#b594f2');
  bg.addColorStop(0.5, '#9d79e6');
  bg.addColorStop(1, '#845fd6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const cEm = document.createElement('canvas');
  cEm.width = size;
  cEm.height = size;
  const eCtx = cEm.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Soft velvety periwinkle-lavender brushed fur strokes (matching illustrated concept art)
  const furStrokes = Math.round((size / 256) * 1500);
  for (let i = 0; i < furStrokes; i++) {
    const x = (i * 67 + (i % 19) * 9) % size;
    const y = (i * 113 + (i % 11) * 13) % size;
    const len = 6 + (i % 8);
    const sway = Math.sin(x * 0.05 + y * 0.03) * 2.0;
    ctx.strokeStyle =
      i % 3 === 0
        ? 'rgba(246, 238, 255, 0.44)'
        : i % 4 === 0
          ? 'rgba(92, 62, 172, 0.36)'
          : 'rgba(214, 192, 255, 0.32)';
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.5, y + len * 0.5, x + sway, y + len);
    ctx.stroke();
  }

  const drawFourPointStar = (
    target: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rOuter: number,
    fill: string,
  ) => {
    const rInner = rOuter * 0.36;
    target.fillStyle = fill;
    target.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = k % 2 === 0 ? rOuter : rInner;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (k === 0) target.moveTo(px, py);
      else target.lineTo(px, py);
    }
    target.closePath();
    target.fill();
  };

  const drawCrescent = (
    target: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    rot: number,
    fill: string,
    cutFill: string,
  ) => {
    target.save();
    target.translate(cx, cy);
    target.rotate(rot);
    target.fillStyle = fill;
    target.beginPath();
    target.arc(0, 0, r, 0, Math.PI * 2);
    target.fill();
    target.fillStyle = cutFill;
    target.beginPath();
    target.arc(r * 0.46, -r * 0.16, r * 0.84, 0, Math.PI * 2);
    target.fill();
    target.restore();
  };

  // Glowing golden crescent moons & 4-point stars scaled proportionally to texture resolution
  const sc = size / 256;
  const motifs: [number, number, 'star' | 'moon', number][] = [
    [36, 46, 'moon', 15],
    [104, 36, 'star', 13],
    [178, 52, 'moon', 14],
    [228, 36, 'star', 11],
    [62, 118, 'star', 14],
    [136, 108, 'moon', 16],
    [206, 128, 'star', 13],
    [32, 184, 'star', 12],
    [96, 198, 'moon', 14],
    [164, 186, 'star', 15],
    [228, 206, 'moon', 13],
    [126, 238, 'star', 11],
  ];

  for (let i = 0; i < motifs.length; i++) {
    const mx = motifs[i][0] * sc;
    const my = motifs[i][1] * sc;
    const kind = motifs[i][2];
    const rad = motifs[i][3] * sc;
    // Soft aura glow around motif on both albedo and emissive
    const halo = eCtx.createRadialGradient(mx, my, 1, mx, my, rad * 2.1);
    halo.addColorStop(0, 'rgba(255, 244, 178, 1.0)');
    halo.addColorStop(0.5, 'rgba(250, 204, 21, 0.45)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    eCtx.fillStyle = halo;
    eCtx.beginPath();
    eCtx.arc(mx, my, rad * 2.1, 0, Math.PI * 2);
    eCtx.fill();

    if (kind === 'star') {
      drawFourPointStar(ctx, mx, my, rad, '#fef08a');
      drawFourPointStar(eCtx, mx, my, rad, '#fef08a');
    } else {
      const rot = (i % 3) * 0.45 - 0.35;
      drawCrescent(ctx, mx, my, rad, rot, '#fef08a', '#9d79e6');
      drawCrescent(eCtx, mx, my, rad, rot, '#fef08a', '#000000');
    }
  }

  // Tiny shimmering stardust pinpoints
  for (let i = 0; i < 64; i++) {
    const sx = (i * 53 + 17) % size;
    const sy = (i * 89 + 29) % size;
    ctx.fillStyle = 'rgba(255, 250, 212, 0.92)';
    ctx.beginPath();
    ctx.arc(sx, sy, (1.6 + (i % 2)) * sc, 0, Math.PI * 2);
    ctx.fill();
    eCtx.fillStyle = 'rgba(254, 240, 138, 0.92)';
    eCtx.beginPath();
    eCtx.arc(sx, sy, 2.0 * sc, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.25, 1.25);

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(1.25, 1.25);

  return { map, emissiveMap };
}

/**
 * QQ Crocodile emerald-and-gold iridescent scale albedo + specular/roughness map
 * so individual diamond scales catch sunlight and firelight with a rich wet sheen.
 */
function createQQCrocScaleTextures(size = 256): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = '#0d4029';
  ctx.fillRect(0, 0, size, size);

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = '#d6d6d6'; // matte dark crevices
  rCtx.fillRect(0, 0, size, size);

  const cols = 10;
  const rows = 12;
  const sw = size / cols;
  const sh = size / rows;

  for (let r = -1; r < rows + 2; r++) {
    for (let c = -1; c < cols + 2; c++) {
      const cx = c * sw + (r % 2) * (sw * 0.5);
      const cy = r * sh;
      const isGoldFleck = ((r * 7 + c * 11) & 7) === 0;

      // Emerald scale body with luminous jade highlight
      const g = ctx.createRadialGradient(cx, cy - sh * 0.16, 1, cx, cy, sw * 0.65);
      g.addColorStop(0, isGoldFleck ? '#facc15' : '#34d399');
      g.addColorStop(0.55, isGoldFleck ? '#10b981' : '#15803d');
      g.addColorStop(0.92, '#0f5132');
      g.addColorStop(1, '#082f1e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - sh * 0.66);
      ctx.quadraticCurveTo(cx + sw * 0.54, cy, cx, cy + sh * 0.68);
      ctx.quadraticCurveTo(cx - sw * 0.54, cy, cx, cy - sh * 0.66);
      ctx.closePath();
      ctx.fill();

      // Glinting antique-gold scale rim highlight
      ctx.strokeStyle = isGoldFleck ? 'rgba(254, 240, 138, 0.85)' : 'rgba(234, 179, 8, 0.44)';
      ctx.lineWidth = isGoldFleck ? 1.8 : 1.15;
      ctx.stroke();

      // Glossy low-roughness center on each scale for wet iridescent glint
      const rg = rCtx.createRadialGradient(cx, cy - sh * 0.14, 1, cx, cy, sw * 0.52);
      rg.addColorStop(0, '#2e2e2e'); // super glossy glint
      rg.addColorStop(0.65, '#646464');
      rg.addColorStop(1, '#d2d2d2');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, sw * 0.44, sh * 0.54, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 2.2);

  return { map, roughnessMap };
}

/**
 * Ornate damp tortoise scute pattern for Moss Turtle's carved woodland shell.
 */
function createQQShellPatternTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c6b52';
  ctx.fillRect(0, 0, size, size);

  const rad = Math.round(size * 0.11);
  const dx = rad * 1.72;
  const dy = rad * 1.48;
  for (let r = -1; r < 9; r++) {
    for (let c = -1; c < 9; c++) {
      const cx = c * dx + (r % 2) * (dx * 0.5);
      const cy = r * dy;
      const g = ctx.createRadialGradient(cx, cy - 3, 2, cx, cy, rad);
      g.addColorStop(0, '#c7d9a7');
      g.addColorStop(0.6, '#849f6c');
      g.addColorStop(1, '#4a5c3d');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#3b4a30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(a) * rad * 0.92;
        const py = cy + Math.sin(a) * rad * 0.92;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Warm butter-cream segmented crocodile belly plates + matching height-derived normal map
 * so the reptile chest, chin, and underbelly have tactile ribbed ventral scutes.
 */
function createQQCrocBellyTextures(size = 256): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = '#c8be8b';
  ctx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#282828';
  hCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const g = ctx.createLinearGradient(x, y, x, y + rh);
      g.addColorStop(0, '#f3e9b8');
      g.addColorStop(0.45, '#fbf4cf');
      g.addColorStop(0.86, '#dfd39c');
      g.addColorStop(1, '#9c9868');
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);

      const hg = hCtx.createLinearGradient(x, y, x, y + rh);
      hg.addColorStop(0, '#555555');
      hg.addColorStop(0.32, '#e8e8e8');
      hg.addColorStop(0.75, '#d0d0d0');
      hg.addColorStop(1, '#262626');
      hCtx.fillStyle = hg;
      hCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 2.2);

  const normalMap = heightCanvasToNormalMap(cHeight, 2.4, 1.5, 2.2);
  return { map, normalMap };
}

/**
 * Subtle woven linen/felt normal map for the QQ Keeper tunic and Hero Otter's explorer cape.
 */
function createWovenFabricNormalMap(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const step = 4;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const over = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = over ? '#b4b4b4' : '#646464';
      ctx.fillRect(x, y, step - 1, step - 1);
    }
  }
  return heightCanvasToNormalMap(canvas, 1.35, 5, 5);
}

/**
 * Bespoke QQ Octopus chromatophore skin albedo + bioluminescent turquoise-ring emissive +
 * wet marine papillae tangent-space normal map. Shared across all octopus parts!
 */
function createQQOctopusTextures(size = 256): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = size;
  cEm.height = size;
  const eCtx = cEm.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, size, size);

  // Rich sunset-coral to royal-indigo reef-octopus gradient
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#7c3ab8');
  bg.addColorStop(0.45, '#b8428c');
  bg.addColorStop(0.82, '#e05f74');
  bg.addColorStop(1.0, '#f49a80');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // Mottled marine chromatophore dapple patches + subtle organic wet-skin papillae relief
  const speckleCount = Math.round(780 * sc);
  for (let i = 0; i < speckleCount; i++) {
    const x = (i * 73 + (i % 19) * 13) % size;
    const y = (i * 127 + (i % 17) * 9) % size;
    const rad = (2.2 + (i % 5) * 1.45) * sc;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(255, 210, 196, 0.28)'
        : i % 3 === 0
          ? 'rgba(72, 22, 118, 0.34)'
          : 'rgba(232, 92, 138, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Subtle organic skin papilla bump in height map
    const hg = hCtx.createRadialGradient(x, y, 0.5, x, y, rad * 1.25);
    const peak = i % 5 === 0 ? 198 : 156;
    hg.addColorStop(0, `rgba(${peak},${peak},${peak},0.65)`);
    hg.addColorStop(1, 'rgba(120,120,120,0)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.arc(x, y, rad * 1.25, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Luminous bioluminescent reef ocelli rings (iridescent turquoise-aqua rings with dark plum halo!)
  const rings: [number, number, number][] = [
    [38, 42, 14],
    [118, 34, 12],
    [194, 52, 15],
    [76, 108, 16],
    [164, 118, 13],
    [232, 124, 11],
    [44, 178, 13],
    [128, 186, 15],
    [208, 196, 12],
    [88, 234, 11],
  ];

  for (const [rx0, ry0, rr0] of rings) {
    const rx = rx0 * sc;
    const ry = ry0 * sc;
    const rr = rr0 * sc;

    // Dark violet chromatophore aura framing the glowing ring
    const darkHalo = ctx.createRadialGradient(rx, ry, rr * 0.4, rx, ry, rr * 1.55);
    darkHalo.addColorStop(0, 'rgba(54, 16, 92, 0.62)');
    darkHalo.addColorStop(0.75, 'rgba(54, 16, 92, 0.25)');
    darkHalo.addColorStop(1, 'rgba(54, 16, 92, 0)');
    ctx.fillStyle = darkHalo;
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Glowing aqua-turquoise ring stroke
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2.6 * sc;
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Golden-cyan center jewel dot
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Emissive ring + soft bioluminescent halo
    const emGlow = eCtx.createRadialGradient(rx, ry, rr * 0.1, rx, ry, rr * 1.6);
    emGlow.addColorStop(0, 'rgba(165, 243, 252, 0.95)');
    emGlow.addColorStop(0.45, 'rgba(45, 212, 191, 0.68)');
    emGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    eCtx.fillStyle = emGlow;
    eCtx.beginPath();
    eCtx.arc(rx, ry, rr * 1.6, 0, Math.PI * 2);
    eCtx.fill();

    // Raised dome in normal height canvas
    const rhg = hCtx.createRadialGradient(rx, ry, rr * 0.2, rx, ry, rr * 1.15);
    rhg.addColorStop(0, '#dcdcdc');
    rhg.addColorStop(0.65, '#f0f0f0');
    rhg.addColorStop(1, '#787878');
    hCtx.fillStyle = rhg;
    hCtx.beginPath();
    hCtx.arc(rx, ry, rr * 1.15, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Tiny shimmering bioluminescent sea-star dust specks
  for (let i = 0; i < 48; i++) {
    const sx = (i * 59 + 21) % size;
    const sy = (i * 97 + 13) % size;
    ctx.fillStyle = 'rgba(207, 250, 254, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    eCtx.fillStyle = 'rgba(103, 232, 249, 0.82)';
    eCtx.beginPath();
    eCtx.arc(sx, sy, 2.0 * sc, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.3, 1.3);

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(1.3, 1.3);

  const normalMap = heightCanvasToNormalMap(cHeight, 2.5, 1.3, 1.3);
  return { map, emissiveMap, normalMap };
}

/**
 * Bespoke QQ Koala dense woolly silver-ash & frost-tipped Australian marsupial fur
 * albedo + plush roughness + curled downy-tuft tangent-space normal map.
 */
function createQQKoalaFurTextures(size = 256): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#7c7c7c';
  hCtx.fillRect(0, 0, size, size);

  // Rich smoky Australian silver-slate to dove-charcoal plush wool base so snowy ear fringes & cream tummy pop!
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#78808c');
  bg.addColorStop(0.5, '#646c78');
  bg.addColorStop(1.0, '#555c67');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // Pass 1: Soft billowing undercoat wool tufts (gives genuine thick teddy-koala depth!)
  const tuftCount = Math.round(620 * sc);
  for (let i = 0; i < tuftCount; i++) {
    const x = (i * 83 + (i % 13) * 17) % size;
    const y = (i * 131 + (i % 11) * 19) % size;
    const rx = (5.5 + (i % 5) * 2.1) * sc;
    const ry = (7.2 + (i % 4) * 2.4) * sc;
    const warmFrost = i % 3 === 0;
    const deepShadow = i % 4 === 0;
    ctx.fillStyle = warmFrost
      ? 'rgba(182, 188, 196, 0.34)'
      : deepShadow
        ? 'rgba(48, 52, 62, 0.36)'
        : 'rgba(128, 134, 144, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ((i * 29) % 40 - 20) * 0.02, 0, Math.PI * 2);
    ctx.fill();

    const hGrad = hCtx.createRadialGradient(x, y - ry * 0.2, 1, x, y, Math.max(rx, ry));
    hGrad.addColorStop(0, warmFrost ? 'rgba(235,235,235,0.68)' : 'rgba(182,182,182,0.52)');
    hGrad.addColorStop(1, 'rgba(90,90,90,0)');
    hCtx.fillStyle = hGrad;
    hCtx.beginPath();
    hCtx.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
    hCtx.fill();
  }

  // Pass 2: Fine silver-frost downy fur hairs for touchable realism
  const hairCount = Math.round(2400 * sc);
  for (let i = 0; i < hairCount; i++) {
    const x = (i * 67 + (i % 23) * 7) % size;
    const y = (i * 113 + (i % 19) * 11) % size;
    const len = (5 + (i % 7)) * sc;
    const curl = Math.sin(x * 0.06 + y * 0.05) * 2.8 * sc;
    const frostTip = i % 3 === 0;
    ctx.strokeStyle = frostTip
      ? 'rgba(246, 245, 240, 0.44)'
      : i % 5 === 0
        ? 'rgba(72, 76, 86, 0.34)'
        : 'rgba(196, 200, 206, 0.32)';
    ctx.lineWidth = (frostTip ? 1.55 : 1.1) * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + curl * 0.5, y + len * 0.5, x + curl, y + len);
    ctx.stroke();

    const hCol = frostTip ? 228 : 112;
    hCtx.strokeStyle = `rgba(${hCol},${hCol},${hCol},0.55)`;
    hCtx.lineWidth = 1.4 * sc;
    hCtx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + curl * 0.5, y + len * 0.5, x + curl, y + len);
    hCtx.stroke();

    const rCol = frostTip ? 174 : 236;
    rCtx.fillStyle = `rgb(${rCol},${rCol},${rCol})`;
    rCtx.fillRect(x, y, Math.max(2, 2 * sc), Math.max(2, len * 0.6));
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 2.2);

  const normalMap = heightCanvasToNormalMap(cHeight, 2.75, 2.2, 2.2);
  return { map, roughnessMap, normalMap };
}

/**
 * Bespoke Crystal Bat translucent amethyst-to-cyan patagium wing membrane PBR suite:
 * - Albedo: rich twilight violet-indigo inner membrane fading to prismatic cyan along scalloped edges
 * - Emissive: glowing bioluminescent crystal venation capillaries & star-spores
 * - Sobel Normal: delicate chiropteran elastin cross-fibers & raised crystal veins
 */
function createQQBatWingTextures(size = 256): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = size;
  cEm.height = size;
  const eCtx = cEm.getContext('2d')!;
  eCtx.fillStyle = '#070312';
  eCtx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#4c1d95');
  grad.addColorStop(0.42, '#7e22ce');
  grad.addColorStop(0.76, '#a855f7');
  grad.addColorStop(1.0, '#38bdf8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // Fine organic chiropteran elastin membrane cross-fibers
  for (let i = 0; i < 240; i++) {
    const x0 = ((i * 53) % size);
    const y0 = ((i * 89) % size);
    const dx = (18 + (i % 5) * 7) * sc;
    const dy = ((i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 5)) * sc;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(216, 180, 254, 0.16)' : 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1.0 * sc;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + dx * 0.5, y0 + dy * 0.25, x0 + dx, y0 + dy);
    ctx.stroke();

    hCtx.strokeStyle = 'rgba(154,154,154,0.36)';
    hCtx.lineWidth = 1.1 * sc;
    hCtx.beginPath();
    hCtx.moveTo(x0, y0);
    hCtx.quadraticCurveTo(x0 + dx * 0.5, y0 + dy * 0.25, x0 + dx, y0 + dy);
    hCtx.stroke();
  }

  // Branching luminous cyan-orchid crystal venation ribs across the wing membrane
  for (let v = 0; v < 14; v++) {
    const startX = ((v * 37) % size);
    const startY = ((v * 19) % (size * 0.35));
    const midX = startX + ((v % 3) - 1) * 34 * sc;
    const midY = startY + 88 * sc;
    const endX = midX + ((v % 2 === 0 ? 1 : -1) * 38) * sc;
    const endY = Math.min(size, startY + 185 * sc);

    ctx.strokeStyle = v % 2 === 0 ? 'rgba(165, 243, 252, 0.52)' : 'rgba(240, 171, 252, 0.48)';
    ctx.lineWidth = 2.0 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    eCtx.strokeStyle = v % 2 === 0 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(217, 70, 239, 0.65)';
    eCtx.lineWidth = 2.6 * sc;
    eCtx.beginPath();
    eCtx.moveTo(startX, startY);
    eCtx.quadraticCurveTo(midX, midY, endX, endY);
    eCtx.stroke();

    hCtx.strokeStyle = 'rgba(222,222,222,0.72)';
    hCtx.lineWidth = 2.4 * sc;
    hCtx.beginPath();
    hCtx.moveTo(startX, startY);
    hCtx.quadraticCurveTo(midX, midY, endX, endY);
    hCtx.stroke();
  }

  // Tiny glowing crystalline stardust motes embedded in the membrane
  for (let s = 0; s < 56; s++) {
    const sx = (s * 71 + 17) % size;
    const sy = (s * 113 + 29) % size;
    const r = (1.2 + (s % 3) * 0.8) * sc;
    eCtx.fillStyle = s % 2 === 0 ? 'rgba(165, 243, 252, 0.88)' : 'rgba(245, 208, 254, 0.85)';
    eCtx.beginPath();
    eCtx.arc(sx, sy, r * 1.4, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightCanvasToNormalMap(cHeight, 2.2, 1, 1);
  return { map, emissiveMap, normalMap };
}

/**
 * Bespoke Glow Gecko pebbled amphibian skin + bioluminescent constellation rosette PBR suite:
 * - ~1,200 beaded dermal micro-tubercles (authentic leopard/crested-gecko pebbled skin relief!)
 * - Deep cavern emerald-teal & midnight-indigo camouflage dapple
 * - Glowing neon-mint & aqua bioluminescent ocelli spots in the emissive channel
 */
function createQQGeckoSkinTextures(size = 256): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cEm = document.createElement('canvas');
  cEm.width = size;
  cEm.height = size;
  const eCtx = cEm.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#6c6c6c';
  hCtx.fillRect(0, 0, size, size);

  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#0d9488');
  bg.addColorStop(0.45, '#10b981');
  bg.addColorStop(0.8, '#0f766e');
  bg.addColorStop(1.0, '#1e3a5f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // Soft cavern indigo & moss camouflage bands
  for (let b = 0; b < 18; b++) {
    const bx = ((b * 83 + 19) % size);
    const by = ((b * 137 + 31) % size);
    const br = (22 + (b % 4) * 10) * sc;
    const g = ctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
    g.addColorStop(0, b % 2 === 0 ? 'rgba(17, 36, 68, 0.45)' : 'rgba(52, 211, 153, 0.34)');
    g.addColorStop(1, 'rgba(15, 118, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense beaded gecko dermal granular tubercles (gives authentic pebbled wet gecko skin speculars!)
  const beadCols = 34;
  const cell = size / beadCols;
  for (let gy = 0; gy < beadCols; gy++) {
    for (let gx = 0; gx < beadCols; gx++) {
      const jitterX = (((gx * 17 + gy * 31) % 7) - 3) * 0.08 * cell;
      const jitterY = (((gx * 29 + gy * 13) % 7) - 3) * 0.08 * cell;
      const cx = ((gx + (gy % 2) * 0.5) * cell + jitterX + size) % size;
      const cy = (gy * cell + jitterY + size) % size;
      const rad = cell * (0.42 + ((gx + gy) % 3) * 0.05);

      const hg = hCtx.createRadialGradient(cx - rad * 0.15, cy - rad * 0.15, rad * 0.08, cx, cy, rad);
      hg.addColorStop(0, '#f0f0f0');
      hg.addColorStop(0.65, '#bdbdbd');
      hg.addColorStop(1, '#585858');
      hCtx.fillStyle = hg;
      hCtx.beginPath();
      hCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      hCtx.fill();

      ctx.fillStyle = (gx + gy) % 5 === 0 ? 'rgba(167, 243, 208, 0.15)' : 'rgba(6, 78, 59, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bioluminescent neon-mint & cyan cave-constellation ocelli rosettes!
  const rosettes: Array<[number, number, number, boolean]> = [
    [36, 38, 12, true],
    [114, 28, 10, false],
    [198, 44, 13, true],
    [68, 102, 14, false],
    [156, 112, 11, true],
    [226, 118, 9, false],
    [42, 174, 12, true],
    [124, 184, 14, false],
    [204, 192, 11, true],
    [92, 232, 10, true],
  ];
  for (const [rx0, ry0, rr0, isMint] of rosettes) {
    const rx = rx0 * sc;
    const ry = ry0 * sc;
    const rr = rr0 * sc;

    // Dark midnight rim around bioluminescent spot (authentic gecko ocellus contrast!)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isMint ? '#6ee7b7' : '#67e8f9';
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.28, 0, Math.PI * 2);
    ctx.fill();

    const em = eCtx.createRadialGradient(rx, ry, rr * 0.1, rx, ry, rr * 1.45);
    em.addColorStop(0, 'rgba(236, 254, 255, 0.96)');
    em.addColorStop(0.45, isMint ? 'rgba(52, 211, 153, 0.82)' : 'rgba(34, 211, 238, 0.82)');
    em.addColorStop(1, 'rgba(0, 0, 0, 0)');
    eCtx.fillStyle = em;
    eCtx.beginPath();
    eCtx.arc(rx, ry, rr * 1.45, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.6, 1.6);

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(1.6, 1.6);

  const normalMap = heightCanvasToNormalMap(cHeight, 2.85, 1.6, 1.6);
  return { map, emissiveMap, normalMap };
}

/**
 * Bespoke Legendary Amethyst Pangolin crystal-keratin armor scale PBR suite:
 * - Natural amethyst & rose-quartz chevron crystal growth bands
 * - Fine longitudinal pangolin scale striations & central keel highlight in Sobel normal map
 * - Pearlescent specular roughness map (mirror-glossy crystal ridges + satin growth rings)
 */
function createQQPangolinCrystalTextures(size = 256): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);

  const cHeight = document.createElement('canvas');
  cHeight.width = size;
  cHeight.height = size;
  const hCtx = cHeight.getContext('2d')!;
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Rich natural amethyst-to-rose-quartz mineral gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#6b21a8');
  grad.addColorStop(0.38, '#9333ea');
  grad.addColorStop(0.72, '#c084fc');
  grad.addColorStop(0.9, '#f0abfc');
  grad.addColorStop(1.0, '#fdf4ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // Natural crystal chevron phantom growth bands across each scale
  for (let b = 0; b < 14; b++) {
    const y = (b / 14) * size;
    ctx.strokeStyle =
      b % 2 === 0 ? 'rgba(250, 232, 255, 0.28)' : 'rgba(88, 28, 135, 0.26)';
    ctx.lineWidth = (3.2 + (b % 3) * 1.4) * sc;
    ctx.beginPath();
    ctx.moveTo(0, y + 18 * sc);
    ctx.quadraticCurveTo(size * 0.5, y - 16 * sc, size, y + 18 * sc);
    ctx.stroke();

    hCtx.strokeStyle = b % 2 === 0 ? 'rgba(176,176,176,0.45)' : 'rgba(96,96,96,0.45)';
    hCtx.lineWidth = 2.8 * sc;
    hCtx.beginPath();
    hCtx.moveTo(0, y + 18 * sc);
    hCtx.quadraticCurveTo(size * 0.5, y - 16 * sc, size, y + 18 * sc);
    hCtx.stroke();
  }

  // Fine longitudinal keratin-crystal striations (authentic real-world pangolin scale ridges!)
  const ridgeCount = 44;
  for (let r = 0; r < ridgeCount; r++) {
    const x = (r / ridgeCount) * size;
    const isBright = r % 2 === 0;
    ctx.strokeStyle = isBright ? 'rgba(253, 244, 255, 0.18)' : 'rgba(76, 29, 149, 0.16)';
    ctx.lineWidth = 1.6 * sc;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (size * 0.5 - x) * 0.12, size);
    ctx.stroke();

    hCtx.strokeStyle = isBright ? 'rgba(218,218,218,0.62)' : 'rgba(72,72,72,0.58)';
    hCtx.lineWidth = 1.8 * sc;
    hCtx.beginPath();
    hCtx.moveTo(x, 0);
    hCtx.lineTo(x + (size * 0.5 - x) * 0.12, size);
    hCtx.stroke();

    rCtx.strokeStyle = isBright ? '#222222' : '#7a7a7a';
    rCtx.lineWidth = 1.8 * sc;
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x + (size * 0.5 - x) * 0.12, size);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightCanvasToNormalMap(cHeight, 2.6, 1, 1);
  return { map, roughnessMap, normalMap };
}

/**
 * Seamless painted Calico Cat fur albedo texture (warm ivory-cream coat with soft ginger-orange
 * & espresso-chocolate forehead/crown patches + velvety fur brushstrokes) for Mochi inside
 * the Cat Tea Conservatory — eliminates protruding forehead patch spheres cleanly!
 */
function createQQCalicoCatTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft warm ivory-cream base coat
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#fbf3e4');
  bg.addColorStop(0.55, '#f6ead6');
  bg.addColorStop(1.0, '#ead9bf');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;

  // On Three.js SphereGeometry, +Z front face sits around u = 0.25 (x = 64 in 256px canvas),
  // top pole is y = 0, equator (eyes) is y = 128. Paint clean calico forehead/temple patches
  // framing the upper left/right brow cleanly while keeping the muzzle & eyes crisp cream!
  const drawSoftPatch = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rot: number,
    colorCore: string,
    colorEdge: string,
  ) => {
    ctx.save();
    ctx.translate(cx * sc, cy * sc);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, Math.min(rx, ry) * 0.2 * sc, 0, 0, Math.max(rx, ry) * sc);
    g.addColorStop(0, colorCore);
    g.addColorStop(0.76, colorCore);
    g.addColorStop(1, colorEdge);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * sc, ry * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Left-brow warm ginger-apricot calico patch (upper left of +Z face -> u < 0.25)
  drawSoftPatch(44, 62, 26, 36, -0.18, 'rgba(224, 128, 58, 0.96)', 'rgba(224, 128, 58, 0)');
  drawSoftPatch(28, 86, 22, 26, 0.2, 'rgba(216, 118, 48, 0.92)', 'rgba(216, 118, 48, 0)');
  // Right-brow rich espresso-chocolate calico patch (upper right of +Z face -> u > 0.25)
  drawSoftPatch(86, 58, 25, 34, 0.2, 'rgba(64, 46, 38, 0.95)', 'rgba(64, 46, 38, 0)');
  drawSoftPatch(102, 82, 20, 24, -0.15, 'rgba(56, 40, 32, 0.9)', 'rgba(56, 40, 32, 0)');
  // Back-of-head warm ginger & espresso calico saddle spots
  drawSoftPatch(172, 74, 38, 42, 0.1, 'rgba(224, 128, 58, 0.94)', 'rgba(224, 128, 58, 0)');
  drawSoftPatch(218, 96, 34, 36, -0.22, 'rgba(64, 46, 38, 0.92)', 'rgba(64, 46, 38, 0)');

  // Delicate silky brushed fur strokes over the whole calico coat
  const strokes = Math.round(1100 * sc);
  for (let i = 0; i < strokes; i++) {
    const x = (i * 71 + (i % 17) * 9) % size;
    const y = (i * 113 + (i % 13) * 11) % size;
    const len = (5 + (i % 6)) * sc;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 252, 244, 0.22)' : 'rgba(130, 102, 82, 0.14)';
    ctx.lineWidth = 1.2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(y * 0.05) * 1.4 * sc, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Lush seamless brushed-fur Red Panda striped tail texture (6 alternating warm russet-cinnamon
 * and golden-cream rings tapering into a rich espresso tip along u in [0, 1]).
 */
function createQQRedPandaTailTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Along X (u = 0 at rump base -> u = 1 at tip), paint soft feathered alternating fur bands
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#c85524');
  grad.addColorStop(0.11, '#c85524');
  grad.addColorStop(0.16, '#f6d6a8');
  grad.addColorStop(0.24, '#f6d6a8');
  grad.addColorStop(0.29, '#bf4c1e');
  grad.addColorStop(0.39, '#bf4c1e');
  grad.addColorStop(0.44, '#f5d2a0');
  grad.addColorStop(0.52, '#f5d2a0');
  grad.addColorStop(0.57, '#b5451b');
  grad.addColorStop(0.67, '#b5451b');
  grad.addColorStop(0.72, '#f3cc96');
  grad.addColorStop(0.79, '#f3cc96');
  grad.addColorStop(0.84, '#472518');
  grad.addColorStop(1.0, '#26140d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const sc = size / 256;
  // Soft longitudinal brushed fur hairs across band boundaries so rings blend like real plush fur!
  const strokes = Math.round(1400 * sc);
  for (let i = 0; i < strokes; i++) {
    const x = (i * 67 + (i % 19) * 11) % size;
    const y = (i * 113 + (i % 13) * 7) % size;
    const len = (10 + (i % 12)) * sc;
    const bright = i % 3 === 0;
    ctx.strokeStyle = bright
      ? 'rgba(255, 240, 212, 0.26)'
      : i % 4 === 0
        ? 'rgba(54, 24, 12, 0.26)'
        : 'rgba(180, 78, 36, 0.22)';
    ctx.lineWidth = (1.3 + (i % 2) * 0.6) * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + Math.sin(x * 0.06) * 1.8 * sc);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Shared painterly radial iris texture (dark limbal outer rim, glowing fibrous iris striations,
 * warm bottom bounce-light crescent, and deep dark round or vertical-slit pupil).
 * Designed in neutral high-key value so per-QQ `color`/`emissive` tints cleanly to any iris hue!
 */
function createSoulfulIrisTexture(style: 'round' | 'slit', size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.48;

  // Fill background with deep dark limbal ring color
  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, size, size);

  // Base luminous iris gradient (bright inner halo -> rich mid -> crisp dark limbal ring)
  const baseGrad = ctx.createRadialGradient(cx, cy, R * 0.14, cx, cy, R);
  baseGrad.addColorStop(0.0, '#ffffff');
  baseGrad.addColorStop(0.42, '#f2f2f2');
  baseGrad.addColorStop(0.76, '#a6a6b2');
  baseGrad.addColorStop(0.91, '#323240');
  baseGrad.addColorStop(1.0, '#0d0d14');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // Delicate radial iris stroma fibers for genuine living-eye depth
  for (let i = 0; i < 96; i++) {
    const ang = (i / 96) * Math.PI * 2;
    const r0 = R * (0.26 + ((i * 17) % 10) * 0.015);
    const r1 = R * (0.82 + ((i * 23) % 7) * 0.015);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(24,24,38,0.28)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Soft sunlit lower crescent bounce reflection inside the iris (classic Pixar eye warmth!)
  const bounceGrad = ctx.createRadialGradient(cx, cy + R * 0.42, R * 0.04, cx, cy + R * 0.36, R * 0.56);
  bounceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  bounceGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.24)');
  bounceGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = bounceGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Subtle upper eyelid cast shadow across top 26% of the iris for grounded depth
  const lidShadow = ctx.createLinearGradient(0, cy - R, 0, cy - R * 0.15);
  lidShadow.addColorStop(0, 'rgba(10, 10, 18, 0.65)');
  lidShadow.addColorStop(1, 'rgba(10, 10, 18, 0)');
  ctx.fillStyle = lidShadow;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // Deep glossy dark pupil center (expressive round or sleek feline/reptile vertical slit)
  ctx.fillStyle = '#06070c';
  ctx.beginPath();
  if (style === 'slit') {
    ctx.ellipse(cx, cy, R * 0.23, R * 0.66, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2);
  }
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchitecturalTexture(
  kind: 'thatch' | 'shingle' | 'plaster' | 'spooky_stone' | 'birch',
  size = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'thatch') {
    ctx.fillStyle = '#a8834a';
    ctx.fillRect(0, 0, size, size);
    const tones = ['#c8a364', '#946f3b', '#b89252', '#7d5b2e', '#d9ba7b'];
    for (let i = 0; i < 1800; i++) {
      const x = (i * 61) % size;
      const y = (i * 107) % size;
      const len = 18 + (i % 24);
      ctx.strokeStyle = tones[i % tones.length];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 2.5, y + len);
      ctx.stroke();
    }
    // Horizontal reed binding rows
    ctx.strokeStyle = 'rgba(74, 52, 24, 0.35)';
    ctx.lineWidth = 4;
    for (let y = 32; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (kind === 'shingle') {
    ctx.fillStyle = '#6c422c';
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const cols = 6;
    const rw = size / cols;
    const rh = size / rows;
    const shades = ['#7d4e34', '#633c28', '#875639', '#5a3624'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols + 1; c++) {
        const x = c * rw - (r % 2) * (rw * 0.5);
        const y = r * rh;
        ctx.fillStyle = shades[(r * 3 + c) % shades.length];
        ctx.fillRect(x + 1, y + 1, rw - 2, rh - 2);
        ctx.fillStyle = 'rgba(28, 16, 10, 0.4)';
        ctx.fillRect(x, y + rh - 3, rw, 3);
      }
    }
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#e7dcc5';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const x = (i * 83) % size;
      const y = (i * 149) % size;
      const r = 6 + (i % 14);
      const warm = i % 2 === 0 ? 'rgba(218, 202, 174, 0.25)' : 'rgba(248, 242, 226, 0.22)';
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'spooky_stone') {
    ctx.fillStyle = '#252932';
    ctx.fillRect(0, 0, size, size);
    const step = size / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * step + (r % 2) * (step * 0.45) - 16;
        const y = r * step;
        const v = 34 + ((r * 7 + c * 11) % 24);
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 10})`;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    // Creeping eerie moss & dark cracks
    ctx.strokeStyle = '#0f1218';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const x = (i * 47) % size;
      const y = (i * 83) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18, y + 24);
      ctx.lineTo(x + 8, y + 48);
      ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(54, 108, 66, 0.34)' : 'rgba(42, 58, 72, 0.25)';
      ctx.beginPath();
      ctx.arc((i * 71) % size, (i * 113) % size, 4 + (i % 8), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Pale speckled birch bark
    ctx.fillStyle = '#e8e0cf';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = (i * 67) % size;
      const y = (i * 97) % size;
      const w = 12 + (i % 28);
      const h = 2 + (i % 4);
      ctx.fillStyle = i % 3 === 0 ? '#4d463c' : '#7a7060';
      ctx.fillRect(x, y, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates shared polar radial mushroom lamellae (gill blades) color + Sobel normal maps
 * so the undersides of giant woodland, bouncy, and hiding-prop mushrooms show rich organic
 * radiating gills with warm ambient-occluded crevices instead of hollow empty air.
 */
function createMushroomGillTextures(size = 512): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const cData = cImg.data;
  const hData = hImg.data;
  const half = size * 0.5;
  const invHalf = 1 / half;

  for (let py = 0; py < size; py++) {
    const dy = (py + 0.5 - half) * invHalf;
    for (let px = 0; px < size; px++) {
      const dx = (px + 0.5 - half) * invHalf;
      const r = Math.min(1.0, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);

      // Gentle organic waviness along the radial gill blades so they feel grown, not mechanical
      const wave =
        Math.sin(r * 7.5 + ang * 3.0) * 0.018 +
        Math.cos(r * 13.0 - ang * 5.0) * 0.009;
      const a = ang + wave;

      // Primary full-length gills (44 blades), secondary half-length lamellulae, and outer margin blades
      const p1 = Math.pow(0.5 + 0.5 * Math.cos(a * 44.0), 1.75);
      const secWeight = Math.max(0, Math.min(1, (r - 0.36) / 0.16));
      const p2 = Math.pow(0.5 + 0.5 * Math.cos(a * 44.0 + Math.PI), 1.95) * secWeight * 0.88;
      const tertWeight = Math.max(0, Math.min(1, (r - 0.68) / 0.14));
      const p3 = Math.pow(0.5 + 0.5 * Math.cos(a * 88.0 + Math.PI * 0.5), 2.2) * tertWeight * 0.68;

      const bladeHeight = Math.max(p1, p2, p3);

      // Soft warm shadow tucked near the central stalk collar + subtle outer cap rim lip darkening
      const innerShadow = Math.max(0, Math.min(1, (r - 0.12) / 0.28));
      const outerRimShade = 1.0 - Math.max(0, Math.min(1, (r - 0.88) / 0.12)) * 0.24;
      const radialShade = (0.56 + 0.44 * innerShadow) * outerRimShade;

      // Warm toasted-ochre troughs transitioning to bright creamy-ivory gill blade crests
      const troughR = 132;
      const troughG = 98;
      const troughB = 72;
      const crestR = 254;
      const crestG = 243;
      const crestB = 216;

      const mix = Math.max(0, Math.min(1, bladeHeight));
      const cr = Math.round((troughR + (crestR - troughR) * mix) * radialShade);
      const cg = Math.round((troughG + (crestG - troughG) * mix) * radialShade);
      const cb = Math.round((troughB + (crestB - troughB) * mix) * radialShade);

      const idx = (py * size + px) * 4;
      cData[idx] = Math.max(0, Math.min(255, cr));
      cData[idx + 1] = Math.max(0, Math.min(255, cg));
      cData[idx + 2] = Math.max(0, Math.min(255, cb));
      cData[idx + 3] = 255;

      const hVal = Math.round(Math.max(0, Math.min(1, 0.16 + mix * 0.84)) * 255);
      hData[idx] = hVal;
      hData[idx + 1] = hVal;
      hData[idx + 2] = hVal;
      hData[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const normalMap = heightCanvasToNormalMap(heightCanvas, 3.0, 1, 1);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, normalMap };
}

/**
 * Generates shared vertical fibrous mushroom stalk color + Sobel normal textures so
 * tall mushroom stems show subtle botanical striations, mossy root warmth at the base,
 * and soft under-cap occlusion near the upper neck instead of flat untextured cylinders.
 */
function createMushroomStemTextures(size = 256): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  // Base vertical gradient (canvas y=0 is UV v=1 under cap; canvas y=size is UV v=0 at grassy ground)
  const bg = cCtx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#c8b698'); // warm under-cap collar shadow
  bg.addColorStop(0.18, '#eee2c9'); // bright creamy upper stalk & veil skirt
  bg.addColorStop(0.76, '#e2d3b5'); // warm ivory mid stalk
  bg.addColorStop(0.92, '#c5b493'); // earthy lower stalk
  bg.addColorStop(1.0, '#9a8e72'); // mossy ground-anchored volva base
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Subtle vertical botanical stem fibers & gentle longitudinal flutes
  for (let i = 0; i < 96; i++) {
    const x = (i / 96) * size;
    const w = 1.5 + (i % 3);
    const bright = i % 2 === 0;
    cCtx.fillStyle = bright ? 'rgba(255, 250, 236, 0.22)' : 'rgba(130, 108, 82, 0.16)';
    cCtx.fillRect(x, 0, w, size);

    hCtx.fillStyle = bright ? 'rgba(218, 218, 218, 0.42)' : 'rgba(64, 64, 64, 0.38)';
    hCtx.fillRect(x, 0, w, size);
  }

  // Soft horizontal mycelium flecks near the base & subtle annulus skirt line
  for (let i = 0; i < 42; i++) {
    const x = (i * 59) % size;
    const y = size * 0.72 + ((i * 37) % Math.round(size * 0.26));
    cCtx.fillStyle = i % 3 === 0 ? 'rgba(116, 134, 88, 0.22)' : 'rgba(122, 98, 74, 0.18)';
    cCtx.beginPath();
    cCtx.ellipse(x, y, 4 + (i % 6), 2 + (i % 3), 0, 0, Math.PI * 2);
    cCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const normalMap = heightCanvasToNormalMap(heightCanvas, 1.5, 1, 1);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, normalMap };
}

export interface MaterialBuildOptions {
  maxAnisotropy?: number;
  lightweightPbr?: boolean;
  creatureBumpSize?: number;
}

export function createWorldMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  options?: MaterialBuildOptions,
): WorldMaterials {
  const disposables: { dispose: () => void }[] = [];
  const lightweightPbr = Boolean(options?.lightweightPbr);
  const bumpSize = options?.creatureBumpSize ?? 256;
  // Crisp 512px shared creature PBR textures on desktop, lean 256px on iPad/mobile!
  const creatureTexSize = lightweightPbr ? bumpSize : Math.max(bumpSize, 512);
  const maxAniso = Math.min(
    renderer.capabilities.getMaxAnisotropy(),
    options?.maxAnisotropy ?? (isSoftwareGl ? 1 : 8),
  );
  const loader = new THREE.TextureLoader();

  const loadTile = (url: string, repeatX: number, repeatY: number): THREE.Texture => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAniso;
    disposables.push(tex);
    return tex;
  };

  const meadowMap = loadTile(MEADOW_TEX_URL, 46, 46);
  const stoneMap = loadTile(STONE_TEX_URL, 2, 2);
  const barkMap = loadTile(BARK_TEX_URL, 1.5, 2);

  const organicBump = createProceduralBumpMap('organic');
  organicBump.repeat.set(46, 46);
  const stoneBump = createProceduralBumpMap('stone');
  stoneBump.repeat.set(2, 2);
  const barkBump = createProceduralBumpMap('bark');
  barkBump.repeat.set(1.5, 2);
  const organicNormal = heightCanvasToNormalMap(organicBump.image as HTMLCanvasElement, 1.8, 46, 46);
  const stoneNormal = heightCanvasToNormalMap(stoneBump.image as HTMLCanvasElement, 2.4, 2, 2);
  const cliffRockNormal = createCliffRockNormalMap(256);
  const barkNormal = heightCanvasToNormalMap(barkBump.image as HTMLCanvasElement, 2.2, 1.5, 2);
  const shadowTex = createContactShadowTexture();
  const waterTex = createWaterCausticsTexture();
  waterTex.anisotropy = maxAniso;
  const particleSprite = createParticleSpriteTexture();
  const furBump = createCreatureSurfaceBump('fur', creatureTexSize);
  const featherBump = createCreatureSurfaceBump('feather', creatureTexSize);
  const scaleBump = createCreatureSurfaceBump('scale', creatureTexSize);
  const shellBump = createCreatureSurfaceBump('shell', creatureTexSize);
  const furNormal = heightCanvasToNormalMap(furBump.image as HTMLCanvasElement, 2.35, 2.5, 2.5);
  const featherNormal = heightCanvasToNormalMap(featherBump.image as HTMLCanvasElement, 2.6, 2.5, 2.5);
  const scaleNormal = heightCanvasToNormalMap(scaleBump.image as HTMLCanvasElement, 3.1, 2.5, 2.5);
  const shellNormal = heightCanvasToNormalMap(shellBump.image as HTMLCanvasElement, 3.0, 2.2, 2.2);
  const velvetFur = createQQVelvetFurTextures(creatureTexSize);
  const catStar = createQQCatStarTextures(creatureTexSize);
  const crocScale = createQQCrocScaleTextures(creatureTexSize);
  const crocBelly = createQQCrocBellyTextures(bumpSize);
  const fabricNormal = createWovenFabricNormalMap(128);
  const qqShellPatternMap = createQQShellPatternTexture(bumpSize);
  const octopusTex = createQQOctopusTextures(creatureTexSize);
  const koalaTex = createQQKoalaFurTextures(creatureTexSize);
  const batWingTex = createQQBatWingTextures(creatureTexSize);
  const geckoTex = createQQGeckoSkinTextures(creatureTexSize);
  const pangolinTex = createQQPangolinCrystalTextures(creatureTexSize);
  const qqCalicoCatMap = createQQCalicoCatTexture(bumpSize);
  const qqRedPandaTailMap = createQQRedPandaTailTexture(bumpSize);
  const qqIrisRoundMap = createSoulfulIrisTexture('round', 256);
  const qqIrisSlitMap = createSoulfulIrisTexture('slit', 256);
  const thatchTex = createArchitecturalTexture('thatch');
  thatchTex.repeat.set(2.5, 2.5);
  thatchTex.anisotropy = maxAniso;
  const shingleTex = createArchitecturalTexture('shingle');
  shingleTex.repeat.set(3, 2);
  shingleTex.anisotropy = maxAniso;
  const plasterTex = createArchitecturalTexture('plaster');
  plasterTex.repeat.set(2, 2);
  const spookyStoneTex = createArchitecturalTexture('spooky_stone');
  spookyStoneTex.repeat.set(2, 2);
  const birchTex = createArchitecturalTexture('birch');
  birchTex.repeat.set(1.5, 2.5);
  const painterlyFoliageTex = createPainterlyFoliageTexture();
  painterlyFoliageTex.anisotropy = maxAniso;
  const painterlyMushroomTex = createPainterlyMushroomTexture();
  painterlyMushroomTex.anisotropy = maxAniso;
  const mushroomGillTex = createMushroomGillTextures(lightweightPbr ? 256 : 512);
  mushroomGillTex.map.anisotropy = maxAniso;
  const mushroomStemTex = createMushroomStemTextures(lightweightPbr ? 128 : 256);
  mushroomStemTex.map.anisotropy = maxAniso;
  const mossyBoulderTex = createMossyBoulderTexture();
  mossyBoulderTex.anisotropy = maxAniso;
  const caveRockTex = createCaveRockStrataTextures(lightweightPbr ? 256 : 512);
  caveRockTex.map.anisotropy = maxAniso;
  caveRockTex.normalMap.anisotropy = maxAniso;
  const softSmokeMap = createSoftSmokeTexture();
  const glowHaloMap = createGlowHaloTexture();

  disposables.push(
    organicBump,
    stoneBump,
    barkBump,
    organicNormal,
    stoneNormal,
    cliffRockNormal,
    caveRockTex.map,
    caveRockTex.normalMap,
    caveRockTex.roughnessMap,
    caveRockTex.veinEmissiveMap,
    barkNormal,
    shadowTex,
    waterTex,
    particleSprite,
    furBump,
    featherBump,
    scaleBump,
    shellBump,
    furNormal,
    featherNormal,
    scaleNormal,
    shellNormal,
    velvetFur.map,
    velvetFur.roughnessMap,
    catStar.map,
    catStar.emissiveMap,
    crocScale.map,
    crocScale.roughnessMap,
    crocBelly.map,
    crocBelly.normalMap,
    fabricNormal,
    qqShellPatternMap,
    octopusTex.map,
    octopusTex.emissiveMap,
    octopusTex.normalMap,
    koalaTex.map,
    koalaTex.roughnessMap,
    koalaTex.normalMap,
    batWingTex.map,
    batWingTex.emissiveMap,
    batWingTex.normalMap,
    geckoTex.map,
    geckoTex.emissiveMap,
    geckoTex.normalMap,
    pangolinTex.map,
    pangolinTex.roughnessMap,
    pangolinTex.normalMap,
    qqCalicoCatMap,
    qqRedPandaTailMap,
    qqIrisRoundMap,
    qqIrisSlitMap,
    thatchTex,
    shingleTex,
    plasterTex,
    spookyStoneTex,
    birchTex,
    painterlyFoliageTex,
    painterlyMushroomTex,
    mushroomGillTex.map,
    mushroomGillTex.normalMap,
    mushroomStemTex.map,
    mushroomStemTex.normalMap,
    mossyBoulderTex,
    softSmokeMap,
    glowHaloMap,
  );

  const meadowTerrain = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: meadowMap,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true,
  });
  // Blend crisp powdery Frostglen winter snow, golden Sunspire desert sand, AND the dark
  // trodden dirt-and-ash Bandit Hideout clearing directly per-pixel on the single terrain mesh!
  meadowTerrain.customProgramCacheKey = () => 'meadow-terrain-frostglen-desert-hideout-v5';
  meadowTerrain.onBeforeCompile = (shader) => {
    const fgX = FROSTGLEN_COORDS.x.toFixed(1);
    const fgZ = FROSTGLEN_COORDS.z.toFixed(1);
    const fgIn = (FROSTGLEN_RADIUS - 13).toFixed(1);
    const fgOut = (FROSTGLEN_RADIUS + 3).toFixed(1);
    const fgRejectSq = Math.pow(FROSTGLEN_RADIUS + 8, 2).toFixed(1);

    const dsX = SUNSPIRE_COORDS.x.toFixed(1);
    const dsZ = SUNSPIRE_COORDS.z.toFixed(1);
    const dsIn = (SUNSPIRE_RADIUS - 12).toFixed(1);
    const dsOut = (SUNSPIRE_RADIUS + 3).toFixed(1);
    const dsRejectSq = Math.pow(SUNSPIRE_RADIUS + 8, 2).toFixed(1);
    const oaX = SUNSPIRE_OASIS_COORDS.x.toFixed(1);
    const oaZ = SUNSPIRE_OASIS_COORDS.z.toFixed(1);

    const bhX = BANDIT_JAIL_COORDS.x.toFixed(1);
    const bhZ = BANDIT_JAIL_COORDS.z.toFixed(1);
    const bhIn = (BANDIT_HIDEOUT_RADIUS - 3.6).toFixed(1);
    const bhOut = (BANDIT_HIDEOUT_RADIUS + 2.4).toFixed(1);
    const bhRejectSq = Math.pow(BANDIT_HIDEOUT_RADIUS + 8, 2).toFixed(1);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vTerrainWorldXZ;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vTerrainWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vTerrainWorldXZ;
float frostglenSnowMask(vec2 wxz) {
  vec2 d = wxz - vec2(${fgX}, ${fgZ});
  float distSq = dot(d, d);
  if (distSq > ${fgRejectSq}) return 0.0;
  float dist = sqrt(distSq);
  float ang = atan(d.y, d.x);
  float scallop = sin(ang * 5.0 + 0.4) * 2.4 + cos(ang * 3.0 - 0.7) * 1.8;
  return 1.0 - smoothstep(${fgIn}, ${fgOut}, dist + scallop);
}
float sunspireSandMask(vec2 wxz) {
  vec2 d = wxz - vec2(${dsX}, ${dsZ});
  float distSq = dot(d, d);
  if (distSq > ${dsRejectSq}) return 0.0;
  float dist = sqrt(distSq);
  float ang = atan(d.y, d.x);
  float scallop = sin(ang * 4.0 - 0.6) * 2.3 + cos(ang * 3.0 + 0.9) * 1.6;
  return 1.0 - smoothstep(${dsIn}, ${dsOut}, dist + scallop);
}
float banditHideoutDirtMask(vec2 wxz) {
  vec2 d = wxz - vec2(${bhX}, ${bhZ});
  float distSq = dot(d, d);
  if (distSq > ${bhRejectSq}) return 0.0;
  float dist = sqrt(distSq);
  float ang = atan(d.y, d.x);
  float scallop = sin(ang * 5.0 - 0.5) * 1.35 + cos(ang * 3.0 + 0.8) * 1.05;
  float w = 1.0 - smoothstep(${bhIn}, ${bhOut}, dist + scallop);
  if (d.y > 5.0 && d.y < 19.5) {
    float trailW = (1.0 - smoothstep(2.1, 4.4, abs(d.x))) * (1.0 - smoothstep(13.0, 19.5, d.y));
    w = max(w, trailW);
  }
  return w;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float fgSnowW = frostglenSnowMask(vTerrainWorldXZ);
if (fgSnowW > 0.001) {
  float drift = 0.5
    + 0.26 * sin(vTerrainWorldXZ.x * 0.14 + vTerrainWorldXZ.y * 0.09)
    + 0.24 * cos(vTerrainWorldXZ.x * 0.08 - vTerrainWorldXZ.y * 0.16);
  vec3 snowCol = mix(vec3(0.87, 0.92, 0.98), vec3(0.97, 0.99, 1.0), clamp(drift, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, smoothstep(0.02, 0.78, fgSnowW));
}
float dsSandW = sunspireSandMask(vTerrainWorldXZ);
if (dsSandW > 0.001) {
  float ripple = 0.5
    + 0.30 * sin(vTerrainWorldXZ.x * 0.52 + vTerrainWorldXZ.y * 0.31 + sin(vTerrainWorldXZ.y * 0.12) * 1.8)
    + 0.20 * cos(vTerrainWorldXZ.x * 0.14 - vTerrainWorldXZ.y * 0.19);
  vec3 sandWarm = mix(vec3(0.84, 0.65, 0.36), vec3(0.96, 0.84, 0.56), clamp(ripple, 0.0, 1.0));
  // Lush damp oasis rim right around the Sunspire palm pool
  float oasisD = length(vTerrainWorldXZ - vec2(${oaX}, ${oaZ}));
  float oasisWet = 1.0 - smoothstep(5.5, 11.2, oasisD);
  vec3 oasisTone = mix(sandWarm, vec3(0.56, 0.66, 0.39), oasisWet * 0.52);
  diffuseColor.rgb = mix(diffuseColor.rgb, oasisTone, smoothstep(0.02, 0.74, dsSandW));
}
float bhDirtW = banditHideoutDirtMask(vTerrainWorldXZ);
if (bhDirtW > 0.001) {
  vec2 bhd = vTerrainWorldXZ - vec2(${bhX}, ${bhZ});
  float bhR = length(bhd);
  float grain = 0.5
    + 0.25 * sin(vTerrainWorldXZ.x * 1.15 + vTerrainWorldXZ.y * 0.85)
    + 0.25 * cos(vTerrainWorldXZ.x * 0.62 - vTerrainWorldXZ.y * 1.32);
  vec3 troddenDirt = mix(vec3(0.14, 0.11, 0.09), vec3(0.22, 0.17, 0.13), clamp(grain, 0.0, 1.0));
  // Darker charred soot & ash ring right around the dungeon cage and smoldering braziers
  float sootRing = (1.0 - smoothstep(3.2, 7.6, bhR)) * 0.65;
  vec3 hideoutCol = mix(troddenDirt, vec3(0.08, 0.07, 0.10), sootRing);
  diffuseColor.rgb = mix(diffuseColor.rgb, hideoutCol, smoothstep(0.04, 0.72, bhDirtW));
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 fgBaseNormal = normal;
#include <normal_fragment_maps>
if (fgSnowW > 0.001) {
  normal = normalize(mix(normal, fgBaseNormal, smoothstep(0.05, 0.75, fgSnowW) * 0.94));
}
if (dsSandW > 0.001) {
  normal = normalize(mix(normal, fgBaseNormal, smoothstep(0.05, 0.75, dsSandW) * 0.88));
}
if (bhDirtW > 0.001) {
  normal = normalize(mix(normal, fgBaseNormal, smoothstep(0.05, 0.75, bhDirtW) * 0.65));
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
if (fgSnowW > 0.001) {
  roughnessFactor = mix(roughnessFactor, 0.64, fgSnowW);
}
if (dsSandW > 0.001) {
  roughnessFactor = mix(roughnessFactor, 0.84, dsSandW);
}
if (bhDirtW > 0.001) {
  roughnessFactor = mix(roughnessFactor, 0.94, bhDirtW);
}`,
      );
  };

  const stoneMasonry = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneMap,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.82,
    metalness: 0.06,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: 0xc2b399,
    map: stoneMap,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughness: 0.76,
    metalness: 0.08,
  });

  const woodBark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkMap,
    normalMap: barkNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    metalness: 0.02,
  });

  const birchBark = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: birchTex,
    normalMap: barkNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 0.78,
    metalness: 0.02,
  });

  const woodTrim = new THREE.MeshStandardMaterial({
    color: 0x8a5b36,
    normalMap: barkNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.68,
    metalness: 0.06,
  });

  const foliageCanopy = new THREE.MeshStandardMaterial({
    color: 0x569a5c,
    map: painterlyFoliageTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.84,
    metalness: 0.02,
  });

  const foliageInstanced = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: painterlyFoliageTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.83,
    metalness: 0.02,
  });

  const foliageShaded = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: painterlyFoliageTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.84,
    metalness: 0.02,
    vertexColors: true,
  });

  const mushroomCap = new THREE.MeshStandardMaterial({
    color: 0xc2546a,
    map: painterlyMushroomTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.54,
    metalness: 0.03,
  });

  const mushroomCapShaded = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: painterlyMushroomTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.54,
    metalness: 0.03,
    vertexColors: true,
  });

  const mushroomGills = new THREE.MeshStandardMaterial({
    color: 0xfff6e6,
    map: mushroomGillTex.map,
    normalMap: mushroomGillTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    emissive: 0xffdfad,
    emissiveIntensity: 0.16,
    roughness: 0.74,
    metalness: 0.02,
  });

  const mushroomStem = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mushroomStemTex.map,
    normalMap: mushroomStemTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.8,
    metalness: 0.02,
  });

  const mossyBoulder = new THREE.MeshStandardMaterial({
    color: 0xddd6c9,
    map: mossyBoulderTex,
    normalMap: cliffRockNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.04,
  });

  const mossyBoulderInstanced = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mossyBoulderTex,
    normalMap: cliffRockNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.04,
  });

  const crystalWater: THREE.MeshStandardMaterial = lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x5ab8cf,
        map: waterTex,
        roughness: 0.14,
        metalness: 0.14,
        transparent: true,
        opacity: 0.64,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x5ab8cf,
        map: waterTex,
        roughness: 0.14,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: isSoftwareGl ? 0.62 : 0.64,
      });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.38,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const glowPaper = new THREE.MeshStandardMaterial({
    color: 0xffd782,
    emissive: 0xd97b24,
    emissiveIntensity: 0.82,
    roughness: 0.52,
    metalness: 0.0,
  });

  const brassMetal = new THREE.MeshStandardMaterial({
    color: 0xd6ae5c,
    roughness: 0.28,
    metalness: 0.85,
  });

  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.42,
    metalness: 0.84,
  });

  const thatchRoof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: thatchTex,
    normalMap: furNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.9,
    metalness: 0.02,
  });

  const shingleRoof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shingleTex,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.78,
    metalness: 0.05,
  });

  const plasterWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plasterTex,
    normalMap: organicNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.88,
    metalness: 0.01,
  });

  const spookyStone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: spookyStoneTex,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.86,
    metalness: 0.12,
  });

  const crystalShard: THREE.MeshStandardMaterial = lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x8be9fd,
        emissive: 0x2a7a99,
        emissiveIntensity: 0.58,
        roughness: 0.16,
        metalness: 0.22,
        transparent: true,
        opacity: 0.92,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x8be9fd,
        emissive: 0x2a7a99,
        emissiveIntensity: 0.55,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: isSoftwareGl ? 0.85 : 0.92,
      });

  disposables.push(
    meadowTerrain,
    stoneMasonry,
    stoneTrim,
    woodBark,
    birchBark,
    woodTrim,
    foliageCanopy,
    foliageInstanced,
    foliageShaded,
    mushroomCap,
    mushroomCapShaded,
    mushroomGills,
    mushroomStem,
    mossyBoulder,
    mossyBoulderInstanced,
    crystalWater,
    contactShadow,
    glowPaper,
    brassMetal,
    darkIron,
    thatchRoof,
    shingleRoof,
    plasterWall,
    spookyStone,
    crystalShard,
  );

  return {
    meadowTerrain,
    stoneMasonry,
    stoneTrim,
    woodBark,
    birchBark,
    woodTrim,
    foliageCanopy,
    foliageInstanced,
    foliageShaded,
    mushroomCap,
    mushroomCapShaded,
    mushroomGills,
    mushroomStem,
    mushroomGillMap: mushroomGillTex.map,
    mushroomGillNormal: mushroomGillTex.normalMap,
    mossyBoulder,
    mossyBoulderInstanced,
    crystalWater,
    contactShadow,
    glowPaper,
    brassMetal,
    darkIron,
    thatchRoof,
    shingleRoof,
    plasterWall,
    spookyStone,
    crystalShard,
    furBump,
    featherBump,
    scaleBump,
    shellBump,
    furNormal,
    featherNormal,
    scaleNormal,
    shellNormal,
    bellyRibNormal: crocBelly.normalMap,
    fabricNormal,
    stoneNormal,
    cliffRockNormal,
    caveRockMap: caveRockTex.map,
    caveRockNormal: caveRockTex.normalMap,
    caveRockRoughnessMap: caveRockTex.roughnessMap,
    caveVeinEmissiveMap: caveRockTex.veinEmissiveMap,
    barkNormal,
    organicNormal,
    qqVelvetFurMap: velvetFur.map,
    qqVelvetRoughnessMap: velvetFur.roughnessMap,
    qqCatStarMap: catStar.map,
    qqCatStarEmissiveMap: catStar.emissiveMap,
    qqCrocScaleMap: crocScale.map,
    qqCrocScaleRoughnessMap: crocScale.roughnessMap,
    qqCrocBellyMap: crocBelly.map,
    qqShellPatternMap,
    qqOctopusSkinMap: octopusTex.map,
    qqOctopusEmissiveMap: octopusTex.emissiveMap,
    qqOctopusNormal: octopusTex.normalMap,
    qqKoalaFurMap: koalaTex.map,
    qqKoalaRoughnessMap: koalaTex.roughnessMap,
    qqKoalaNormal: koalaTex.normalMap,
    qqBatWingMap: batWingTex.map,
    qqBatWingEmissiveMap: batWingTex.emissiveMap,
    qqBatWingNormal: batWingTex.normalMap,
    qqGeckoSkinMap: geckoTex.map,
    qqGeckoEmissiveMap: geckoTex.emissiveMap,
    qqGeckoNormal: geckoTex.normalMap,
    qqPangolinCrystalMap: pangolinTex.map,
    qqPangolinCrystalRoughnessMap: pangolinTex.roughnessMap,
    qqPangolinCrystalNormal: pangolinTex.normalMap,
    qqCalicoCatMap,
    qqRedPandaTailMap,
    qqIrisRoundMap,
    qqIrisSlitMap,
    particleSprite,
    softSmokeMap,
    glowHaloMap,
    lightweightPbr,
    disposables,
  };
}
