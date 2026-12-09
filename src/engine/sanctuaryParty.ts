import * as THREE from 'three';
import type { WorldMaterials } from './textures';
import { computePartyDanceSpots } from '../game/partyDance';

export interface SanctuaryPartyRig {
  root: THREE.Group;
  setActive: (active: boolean) => void;
  animate: (dt: number, timeSec: number, beatTime: number) => void;
}

const PARTY_HEX_COLORS = ['#fbbf24', '#fb7185', '#38bdf8', '#34d399', '#e879f9', '#fef08a'] as const;

/**
 * Builds the Grand Sanctuary Party 3D celebration overlay mounted at (0, groundY, 0):
 * - Illuminated beat-pulsing geometric dance floor rings & individual QQ dance-pad glows
 * - Sweeping catenary overhead pennant bunting garlands & glowing festival paper lanterns
 * - Multi-tiered QQ Celebration Cake & sparkler banquet table
 * - Buoyant festival balloon bouquets flanking the southern entrance
 *
 * Uses ZERO extra PointLights (pure emissive PBR materials) to keep iPad 60fps smooth
 * and cleanly frames the Campfire & installed Art Deco pieces with zero overlap.
 */
export function buildSanctuaryPartyRig(mats: WorldMaterials): SanctuaryPartyRig {
  const root = new THREE.Group();
  root.visible = false;

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#f2c75c',
    roughness: 0.25,
    metalness: 0.82,
    emissive: '#94620a',
    emissiveIntensity: 0.22,
  });

  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#c9a66b',
    roughness: 0.82,
  });

  const festiveMats = PARTY_HEX_COLORS.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.65,
        roughness: 0.28,
        side: THREE.DoubleSide,
      }),
  );

  const balloonMats = PARTY_HEX_COLORS.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.28,
        roughness: 0.16,
        metalness: 0.15,
      }),
  );

  // =========================================================================
  // 1. BEAT-PULSING DANCE FLOOR RING & 12 QQ DANCE-PAD SPOTLIGHTS
  // Placed outside Art Deco Ziggurat Mosaic (r = 2.75..4.54m) at r = 4.65..5.1m so they frame it!
  // =========================================================================
  const danceFloorRingMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const danceFloorRing = new THREE.Mesh(new THREE.RingGeometry(4.68, 5.08, 48), danceFloorRingMat);
  danceFloorRing.rotation.x = -Math.PI / 2;
  danceFloorRing.position.y = 0.248;
  root.add(danceFloorRing);

  const outerRingMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerFloorRing = new THREE.Mesh(new THREE.RingGeometry(6.65, 6.92, 48), outerRingMat);
  outerFloorRing.rotation.x = -Math.PI / 2;
  outerFloorRing.position.y = 0.246;
  root.add(outerFloorRing);

  // 14 individual glowing dance-pad medallions under each QQ dance spot (flush on top of y=0.22 cobblestone plaza!)
  const dancePads: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  const defaultSpots = computePartyDanceSpots(14);
  defaultSpots.forEach((spot, idx) => {
    const padMat = new THREE.MeshBasicMaterial({
      color: PARTY_HEX_COLORS[idx % PARTY_HEX_COLORS.length],
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.64, 20), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(spot.x, 0.252, spot.z);
    root.add(pad);
    dancePads.push({ mesh: pad, mat: padMat, phase: idx * 0.55 });
  });

  // =========================================================================
  // 2. PERIMETER FESTIVAL POLES + OVERHEAD PENNANT BUNTING & GLOWING LANTERNS
  // Placed at r = 8.4m outside Obelisks & Arch so nothing collides or blocks the southern entry
  // =========================================================================
  const poleAnchors: THREE.Vector3[] = [
    new THREE.Vector3(-4.5, 6.55, -7.2), // Left Grand Lantern Arch column tie-in
    new THREE.Vector3(4.5, 6.55, -7.2),  // Right Grand Lantern Arch column tie-in
    new THREE.Vector3(8.3, 4.95, -2.6),  // East-North festival pole
    new THREE.Vector3(7.9, 4.95, 4.2),   // East-South festival pole
    new THREE.Vector3(-7.9, 4.95, 4.2),  // West-South festival pole
    new THREE.Vector3(-8.3, 4.95, -2.6), // West-North festival pole
  ];

  // Erect the 4 wooden-and-gold perimeter festival poles (indices 2..5)
  for (let i = 2; i < poleAnchors.length; i++) {
    const a = poleAnchors[i];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, a.y + 0.15, 8), mats.woodTrim);
    pole.position.set(a.x, (a.y + 0.15) * 0.5, a.z);
    pole.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 8), goldTrimMat);
    base.position.set(a.x, 0.12, a.z);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldTrimMat);
    finial.position.set(a.x, a.y + 0.25, a.z);
    root.add(pole, base, finial);
  }

  // Connect garlands around the plaza perimeter + crisscrossing canopy arches overhead!
  const garlandPairs: [number, number][] = [
    [0, 1], // Across the Grand Lantern Arch
    [1, 2],
    [2, 3],
    [4, 5],
    [5, 0],
    [0, 3], // Diagonal canopy garland NW -> SE
    [1, 4], // Diagonal canopy garland NE -> SW
  ];

  const swayingLanterns: { mesh: THREE.Object3D; baseY: number; phase: number; colorIdx: number }[] = [];
  const flagGeo = new THREE.ConeGeometry(0.22, 0.44, 3);
  const lanternGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const ropeSegGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5);
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  garlandPairs.forEach(([iA, iB], gIdx) => {
    const pA = poleAnchors[iA];
    const pB = poleAnchors[iB];
    const segments = 9;
    const sag = iA === 0 && iB === 3 || iA === 1 && iB === 4 ? 1.55 : 0.95;

    for (let s = 0; s < segments; s++) {
      const t0 = s / segments;
      const t1 = (s + 1) / segments;
      tmpStart.lerpVectors(pA, pB, t0);
      tmpStart.y -= Math.sin(t0 * Math.PI) * sag;
      tmpEnd.lerpVectors(pA, pB, t1);
      tmpEnd.y -= Math.sin(t1 * Math.PI) * sag;

      tmpMid.addVectors(tmpStart, tmpEnd).multiplyScalar(0.5);
      tmpDir.subVectors(tmpEnd, tmpStart);
      const len = tmpDir.length();
      const segMesh = new THREE.Mesh(ropeSegGeo, ropeMat);
      segMesh.position.copy(tmpMid);
      segMesh.scale.set(1, len, 1);
      segMesh.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
      root.add(segMesh);

      // Hang alternating triangular festive pennant flags & glowing paper lanterns!
      if (s > 0 && s < segments) {
        const colorIdx = (gIdx * 3 + s) % festiveMats.length;
        if (s % 2 === 1) {
          const flag = new THREE.Mesh(flagGeo, festiveMats[colorIdx]);
          flag.position.set(tmpStart.x, tmpStart.y - 0.24, tmpStart.z);
          flag.rotation.x = Math.PI; // point downward
          flag.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
          root.add(flag);
        } else {
          const lanternGroup = new THREE.Group();
          lanternGroup.position.set(tmpStart.x, tmpStart.y - 0.28, tmpStart.z);
          const bulb = new THREE.Mesh(lanternGeo, festiveMats[colorIdx]);
          bulb.scale.set(1.0, 1.18, 1.0);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), goldTrimMat);
          cap.position.y = 0.24;
          lanternGroup.add(bulb, cap);
          root.add(lanternGroup);
          swayingLanterns.push({
            mesh: lanternGroup,
            baseY: lanternGroup.position.y,
            phase: gIdx * 1.1 + s * 0.6,
            colorIdx,
          });
        }
      }
    }
  });

  // =========================================================================
  // 3. GRAND QQ CELEBRATION CAKE & BANQUET TABLE (West-South Plaza at (-4.3, 0.22, 7.1))
  // =========================================================================
  const cakeTable = new THREE.Group();
  cakeTable.position.set(-4.3, 0.22, 7.1);

  const tableClothMat = new THREE.MeshStandardMaterial({
    color: '#fdf6e7',
    roughness: 0.72,
  });
  const frostingPinkMat = new THREE.MeshStandardMaterial({
    color: '#fda4af',
    roughness: 0.36,
  });
  const frostingCreamMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    roughness: 0.32,
  });
  const frostingBerryMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    roughness: 0.34,
  });
  const sparklerMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#fbbf24',
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.06, 0.86, 16), tableClothMat);
  tableBase.position.y = 0.43;
  tableBase.castShadow = true;
  const tableTrim = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.055, 8, 24), goldTrimMat);
  tableTrim.rotation.x = Math.PI / 2;
  tableTrim.position.y = 0.86;

  // 3-tier frosted QQ celebration cake
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.08, 16), goldTrimMat);
  platter.position.y = 0.9;
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.66, 0.34, 16), frostingCreamMat);
  tier1.position.y = 1.11;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.3, 16), frostingPinkMat);
  tier2.position.y = 1.43;
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.24, 16), frostingBerryMat);
  tier3.position.y = 1.7;

  // Ring of 6 glowing birthday sparkler candles around tier 2
  for (let c = 0; c < 6; c++) {
    const ca = (c / 6) * Math.PI * 2;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6), goldTrimMat);
    candle.position.set(Math.cos(ca) * 0.38, 1.66, Math.sin(ca) * 0.38);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), sparklerMat);
    flame.position.set(Math.cos(ca) * 0.38, 1.79, Math.sin(ca) * 0.38);
    cakeTable.add(candle, flame);
  }

  // Spinning golden star topper above the cake!
  const cakeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), sparklerMat);
  cakeStar.position.y = 2.04;
  cakeTable.add(tableBase, tableTrim, platter, tier1, tier2, tier3, cakeStar);
  root.add(cakeTable);

  // =========================================================================
  // 4. TWIN FESTIVAL BALLOON BOUQUETS FLANKING THE SOUTHERN ENTRY
  // =========================================================================
  const balloonClusters: { group: THREE.Group; baseY: number; phase: number }[] = [];
  const bouquetCoords: [number, number][] = [
    [-6.4, 6.7],
    [4.4, 7.6],
    [6.4, 6.4],
  ];
  const balloonGeo = new THREE.SphereGeometry(0.34, 12, 10);
  const stringGeo = new THREE.CylinderGeometry(0.012, 0.012, 2.2, 5);

  bouquetCoords.forEach(([bx, bz], bIdx) => {
    const anchor = new THREE.Group();
    anchor.position.set(bx, 0.22, bz);
    const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 8), goldTrimMat);
    weight.position.y = 0.11;
    anchor.add(weight);

    for (let k = 0; k < 3; k++) {
      const ka = (k / 3) * Math.PI * 2 + bIdx * 0.7;
      const offX = Math.cos(ka) * 0.32;
      const offZ = Math.sin(ka) * 0.32;
      const height = 2.35 + k * 0.38;

      const bHolder = new THREE.Group();
      bHolder.position.set(offX, height, offZ);

      const balloon = new THREE.Mesh(
        balloonGeo,
        balloonMats[(bIdx * 3 + k) % balloonMats.length],
      );
      balloon.scale.set(0.95, 1.15, 0.95);
      const string = new THREE.Mesh(stringGeo, ropeMat);
      string.scale.set(1, height / 2.2, 1);
      string.position.set(-offX * 0.45, -height * 0.5, -offZ * 0.45);
      string.rotation.z = offX * 0.25;
      string.rotation.x = -offZ * 0.25;

      bHolder.add(balloon, string);
      anchor.add(bHolder);
      balloonClusters.push({ group: bHolder, baseY: height, phase: bIdx * 1.4 + k * 0.9 });
    }
    root.add(anchor);
  });

  // Rise-in reveal animation state
  let revealProgress = 0;
  const _ringColor = new THREE.Color();

  const setActive = (active: boolean) => {
    if (active) {
      if (!root.visible) {
        root.visible = true;
        revealProgress = 0.02;
        root.position.y = -1.2;
      }
    } else {
      root.visible = false;
      revealProgress = 0;
      root.position.y = 0;
    }
  };

  const animate = (dt: number, timeSec: number, beatTime: number) => {
    if (!root.visible) return;

    if (revealProgress < 1) {
      revealProgress = Math.min(1, revealProgress + dt * 1.6);
      const eased = 1 - Math.pow(1 - revealProgress, 3);
      root.position.y = (1 - eased) * -1.2;
    } else {
      root.position.y = 0;
    }

    const beatPulse = Math.pow(0.5 + 0.5 * Math.cos(beatTime * Math.PI * 2), 2);

    // Cycle dance floor ring smoothly through joyful festival hues on the beat!
    const hue = (timeSec * 0.14) % 1;
    _ringColor.setHSL(hue, 0.92, 0.66);
    danceFloorRingMat.color.copy(_ringColor);
    danceFloorRingMat.opacity = 0.45 + beatPulse * 0.42;

    _ringColor.setHSL((hue + 0.45) % 1, 0.88, 0.64);
    outerRingMat.color.copy(_ringColor);
    outerRingMat.opacity = 0.28 + beatPulse * 0.34;

    // Pulse each individual QQ dance-pad glow ring
    for (let i = 0; i < dancePads.length; i++) {
      const p = dancePads[i];
      const padBeat = 0.5 + 0.5 * Math.sin(beatTime * Math.PI * 2 + p.phase);
      const s = 0.92 + padBeat * 0.24;
      p.mesh.scale.set(s, s, 1);
      p.mat.opacity = 0.28 + padBeat * 0.45;
    }

    // Pulse festive paper lantern materials on beat
    for (let i = 0; i < festiveMats.length; i++) {
      const glow = 0.55 + 0.65 * (0.5 + 0.5 * Math.sin(beatTime * Math.PI * 2 + i * 1.05));
      festiveMats[i].emissiveIntensity = glow;
    }

    // Gently sway hanging festival lanterns
    for (let i = 0; i < swayingLanterns.length; i++) {
      const l = swayingLanterns[i];
      l.mesh.rotation.z = Math.sin(timeSec * 2.2 + l.phase) * 0.12;
      l.mesh.position.y = l.baseY + Math.sin(beatTime * Math.PI * 2 + l.phase) * 0.04;
    }

    // Spin celebration cake star topper
    cakeStar.rotation.y = timeSec * 2.4;
    cakeStar.position.y = 2.04 + Math.sin(beatTime * Math.PI * 2) * 0.07;

    // Buoyant bobbing balloons
    for (let i = 0; i < balloonClusters.length; i++) {
      const b = balloonClusters[i];
      b.group.position.y = b.baseY + Math.sin(timeSec * 2.4 + b.phase) * 0.14;
      b.group.rotation.z = Math.sin(timeSec * 1.7 + b.phase) * 0.08;
    }
  };

  return { root, setActive, animate };
}
