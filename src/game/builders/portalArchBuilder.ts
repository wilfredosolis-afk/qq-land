import * as THREE from 'three';

export interface CrystalPortalRig {
  root: THREE.Group;
  vortexMat: THREE.ShaderMaterial;
  outerHalo: THREE.Mesh;
  animate: (timeSec: number) => void;
}

/**
 * Reusable swirling crystalline Waterfall Portal Archway used both behind the Overworld
 * Rainbow Waterfall curtain (entrance) and at the southern end of Prism Grotto (return exit).
 * Zero PointLights (pure custom GLSL vortex + emissive crystal runes) to stay 60fps on iPad!
 */
export function buildCrystalPortalArch(
  name: string,
  primaryHex: number,
  secondaryHex: number,
): CrystalPortalRig {
  const root = new THREE.Group();
  root.name = name;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#251e3e',
    roughness: 0.78,
    metalness: 0.18,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: primaryHex,
    emissiveIntensity: 0.85,
    roughness: 0.16,
    metalness: 0.3,
    flatShading: true,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    emissive: secondaryHex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  // Carved obsidian-slate flanking pillars & curved arch crown
  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 3.1, 8), stoneMat);
    pillar.position.set(side * 1.55, 1.55, 0);
    root.add(pillar);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), crystalMat);
    gem.scale.set(0.85, 1.55, 0.85);
    gem.position.set(side * 1.58, 3.25, 0);
    gem.rotation.z = side * -0.18;
    root.add(gem);

    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), runeMat);
    rune.position.set(side * 1.48, 1.7, 0.34);
    root.add(rune);
  });

  const archRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.24, 8, 28, Math.PI),
    stoneMat,
  );
  archRing.position.set(0, 2.85, 0);
  root.add(archRing);

  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), runeMat);
  keystone.scale.set(0.8, 1.35, 0.7);
  keystone.position.set(0, 4.48, 0.08);
  root.add(keystone);

  // Animated swirling amethyst-aqua portal vortex ShaderMaterial
  const cPrimary = new THREE.Color(primaryHex);
  const cSecondary = new THREE.Color(secondaryHex);
  const vortexMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: cPrimary },
      uColorB: { value: cSecondary },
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
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        p.x *= 1.12;
        float r = length(p);
        if (r >= 1.0) discard;

        float angle = atan(p.y, p.x);
        float spiral1 = 0.5 + 0.5 * sin(angle * 4.0 - r * 11.0 + uTime * 3.4);
        float spiral2 = 0.5 + 0.5 * cos(angle * 6.0 + r * 8.0 - uTime * 2.3);
        float swirl = spiral1 * 0.62 + spiral2 * 0.38;

        float core = exp(-r * r * 3.2);
        float rim = smoothstep(0.62, 0.88, r) * (1.0 - smoothstep(0.88, 1.0, r));
        float outerMask = 1.0 - smoothstep(0.82, 1.0, r);

        vec3 col = mix(uColorA, uColorB, clamp(swirl * 0.85 + core * 0.45, 0.0, 1.0));
        col += vec3(0.88, 0.96, 1.0) * (core * 0.55 + rim * 0.65);

        float alpha = clamp((0.36 + swirl * 0.44 + core * 0.3 + rim * 0.55) * outerMask, 0.0, 0.94);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });

  const vortexDisc = new THREE.Mesh(new THREE.CircleGeometry(1.52, 32), vortexMat);
  vortexDisc.scale.set(0.95, 1.38, 1);
  vortexDisc.position.set(0, 2.15, 0);
  vortexDisc.renderOrder = 4;
  root.add(vortexDisc);

  const outerHalo = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.72, 32),
    new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  outerHalo.scale.set(0.96, 1.36, 1);
  outerHalo.position.set(0, 2.15, 0.06);
  outerHalo.renderOrder = 4;
  root.add(outerHalo);

  const animate = (timeSec: number) => {
    vortexMat.uniforms.uTime.value = timeSec;
    const pulse = 0.96 + Math.sin(timeSec * 3.2) * 0.06;
    outerHalo.scale.set(0.96 * pulse, 1.36 * pulse, 1);
    (outerHalo.material as THREE.MeshBasicMaterial).opacity =
      0.32 + Math.sin(timeSec * 2.6) * 0.14;
  };

  return { root, vortexMat, outerHalo, animate };
}
