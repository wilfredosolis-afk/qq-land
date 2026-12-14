import * as THREE from 'three';
import { computeVerticalGradientWeight } from '../visualPolish';

/**
 * Bakes a smooth top-to-bottom vertex color gradient (warm sunlit top highlight ->
 * deeper cool-toned underside shading) onto foliage canopies and mushroom caps
 * so they harmonize with the illustrated clover-and-grass ground.
 */
export function applyVerticalColorGradient(
  geo: THREE.BufferGeometry,
  topHex: number,
  bottomHex: number,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const topC = new THREE.Color(topHex);
  const botC = new THREE.Color(bottomHex);
  const cur = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const w = computeVerticalGradientWeight(pos.getY(i), minY, maxY);
    cur.copy(botC).lerp(topC, w);
    colors[i * 3] = cur.r;
    colors[i * 3 + 1] = cur.g;
    colors[i * 3 + 2] = cur.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds a solid, downward-facing 3D pleated radial mushroom gill vault (lamellae)
 * that seals the underside of giant woodland, bouncy, and hiding-prop mushroom caps
 * so looking up beneath tall toadstools reveals rich radiating fungal gills instead of empty air.
 * Triangle winding is strictly outward-downward (`normal.y < 0`) for single-sided FrontSide speed.
 */
export function createMushroomGillUndersideGeometry(
  outerRadius: number,
  innerRadius: number,
  rimY: number,
  vaultArchHeight: number,
  radialSegs = 64,
  ringSegs = 5,
): THREE.BufferGeometry {
  const segs = radialSegs % 2 === 0 ? radialSegs : radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= ringSegs; j++) {
    const t = j / ringSegs; // 0 = inner stem collar, 1 = outer cap rim
    const r = innerRadius + (outerRadius - innerRadius) * t;
    // Concave adnate gill arch: hugs the stem collar, vaults smoothly into the dome, lands flush at cap rim
    const archY =
      rimY +
      Math.sin(t * Math.PI) * vaultArchHeight +
      (1 - t) * (1 - t) * vaultArchHeight * 0.36;
    // Physical 3D radial gill pleating peaking smoothly in the broad mid-underside and tapering to 0 at edges
    const pleatAmp = outerRadius * 0.03 * Math.sin(t * Math.PI);

    for (let i = 0; i <= segs; i++) {
      const wrapI = i % segs;
      const ang = (wrapI / segs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const isBladeCrest = wrapI % 2 === 0;
      const yOffset = isBladeCrest ? -pleatAmp : pleatAmp * 0.65;

      positions.push(cosA * r, archY + yOffset, sinA * r);
      const rNorm = r / outerRadius;
      uvs.push(0.5 + 0.5 * rNorm * cosA, 0.5 + 0.5 * rNorm * sinA);
    }
  }

  const stride = segs + 1;
  for (let j = 0; j < ringSegs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      const c = (j + 1) * stride + (i + 1);
      const d = j * stride + (i + 1);
      // Downward-facing normals ((b-a) x (d-a) points along -Y)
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
 * Builds an organic tapered fairytale mushroom stem (`LatheGeometry`) with a grounded
 * bulbous volva base, a gently ruffled veil collar (annulus skirt), and a flared upper neck
 * that joins seamlessly into the radial underside gills.
 */
export function createSculptedMushroomStemGeometry(
  height: number,
  baseRadius: number,
  neckRadius: number,
  collarHeightFrac = 0.76,
  radialSegs = 16,
  rootDepth = -0.35,
): THREE.BufferGeometry {
  const collarY = height * collarHeightFrac;
  const collarR = neckRadius + (baseRadius - neckRadius) * (1 - collarHeightFrac);
  const topY = height + Math.max(0.18, height * 0.08);

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(Math.max(0.04, baseRadius * 0.94), rootDepth),
    new THREE.Vector2(baseRadius * 1.08, height * 0.04),
    new THREE.Vector2(baseRadius * 1.0, height * 0.14),
    new THREE.Vector2(baseRadius * 0.84, height * 0.32),
    new THREE.Vector2(baseRadius * 0.72, height * 0.52),
    new THREE.Vector2(collarR * 1.02, collarY - height * 0.07),
    // Soft bell-shaped ruffled veil skirt (annulus)
    new THREE.Vector2(collarR * 1.38, collarY - height * 0.025),
    new THREE.Vector2(collarR * 1.24, collarY + height * 0.025),
    new THREE.Vector2(collarR * 0.96, collarY + height * 0.06),
    // Fluted upper neck flaring softly into the radial gill vault
    new THREE.Vector2(neckRadius * 1.02, height * 0.92),
    new THREE.Vector2(neckRadius * 1.18, height * 0.99),
    new THREE.Vector2(neckRadius * 0.82, topY),
    new THREE.Vector2(0.01, topY + 0.02),
  ];

  const geo = new THREE.LatheGeometry(profile, radialSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const ang = Math.atan2(z, x);
    // Delicate organic 9-lobe ruffle on the annulus veil collar
    const collarDist = Math.abs(y - collarY) / (height * 0.075);
    if (collarDist < 1.0) {
      const ruffleWeight = (1.0 - collarDist) * (1.0 - collarDist);
      const radialWave = 1.0 + Math.sin(ang * 9.0) * 0.085 * ruffleWeight;
      const yWave = Math.cos(ang * 9.0) * height * 0.014 * ruffleWeight;
      pos.setXYZ(i, x * radialWave, y + yWave, z * radialWave);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
