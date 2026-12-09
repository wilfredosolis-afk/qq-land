import * as THREE from 'three';
import { computeAtmosphereRimUniforms, type QQMaterialRealismProfile } from '../game/qqRealism';
import type { TimeOfDay } from '../game/types';

/**
 * Shared global lighting uniforms referenced by every QQ realism material.
 * Updating these on TimeOfDay changes updates every creature, Keeper, and Bandit
 * simultaneously in O(1) with zero material recompilation or per-frame allocations.
 */
export const QQ_SHARED_ATMOSPHERE_UNIFORMS = {
  uQqSunDir: { value: new THREE.Vector3(56, 44, -48).normalize() },
  uQqRimColor: { value: new THREE.Color(0xffe2a8).multiplyScalar(1.08) },
  uQqBounceColor: { value: new THREE.Color(0x6ea85c).multiplyScalar(0.24) },
};

export function syncQQAtmosphereUniforms(
  preset: TimeOfDay,
  sunPos: readonly [number, number, number],
): void {
  const rim = computeAtmosphereRimUniforms(preset);
  QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqSunDir.value
    .set(sunPos[0], sunPos[1], sunPos[2])
    .normalize();
  QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqRimColor.value
    .setHex(rim.rimColorHex)
    .multiplyScalar(rim.rimIntensity);
  QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqBounceColor.value
    .setHex(rim.bounceColorHex)
    .multiplyScalar(rim.bounceIntensity);
}

const VERTEX_DECL = /* glsl */ `
#include <common>
varying vec3 vQqWorldNormal;
`;

const VERTEX_BODY = /* glsl */ `
#include <worldpos_vertex>
vQqWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );
`;

const FRAGMENT_DECL = /* glsl */ `
#include <common>
uniform vec3 uQqSunDir;
uniform vec3 uQqRimColor;
uniform vec3 uQqBounceColor;
uniform vec2 uQqRimParams;   // x: rimStrength, y: rimPower
uniform vec3 uQqSssColor;    // subsurface / pearl tint
uniform vec3 uQqSssParams;   // x: sssStrength, y: verticalShadeStrength, z: pearlGlowStrength
varying vec3 vQqWorldNormal;
`;

const FRAGMENT_BODY = /* glsl */ `
{
  vec3 qqSunView = normalize( ( viewMatrix * vec4( uQqSunDir, 0.0 ) ).xyz );
  float qqNdotV = clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 );
  float qqFresnel = pow( 1.0 - qqNdotV, uQqRimParams.y );
  float qqNdotL = dot( geometryNormal, qqSunView );

  // 1. Sun-coupled backlit fur / feather / scale rim halo
  float qqSunWrap = smoothstep( -0.5, 0.85, qqNdotL ) * 0.65 + 0.35;
  vec3 qqRimTint = mix( diffuseColor.rgb, vec3( 1.0 ), 0.56 );
  outgoingLight += uQqRimColor * qqRimTint * ( qqFresnel * uQqRimParams.x * qqSunWrap );

  // 2. Soft wrapped subsurface warmth across the shadow terminator (prevents muddy grey shadows)
  float qqTerminator = pow( clamp( 1.0 - abs( qqNdotL + 0.14 ), 0.0, 1.0 ), 2.0 );
  float qqSss = qqTerminator * ( 0.45 + 0.55 * qqFresnel ) * uQqSssParams.x;
  outgoingLight += diffuseColor.rgb * uQqSssColor * qqSss;

  // 3. Sculptural vertical micro-AO & sunlit meadow bounce light
  float qqUpY = clamp( normalize( vQqWorldNormal ).y, -1.0, 1.0 );
  float qqDown = clamp( -qqUpY, 0.0, 1.0 );
  float qqUp = clamp( qqUpY, 0.0, 1.0 );
  outgoingLight *= ( 1.0 - qqDown * uQqSssParams.y * 0.24 + qqUp * 0.05 );
  outgoingLight += diffuseColor.rgb * uQqBounceColor * ( qqDown * uQqSssParams.y );

  // 4. Iridescent pearlescent Fresnel rim glow (translucent Pufferfish & luminous spirits)
  if ( uQqSssParams.z > 0.01 ) {
    float qqPearlRim = pow( 1.0 - qqNdotV, 1.7 );
    vec3 qqPearlCol = mix( uQqSssColor, vec3( 0.95, 0.98, 1.0 ), qqPearlRim * 0.72 );
    outgoingLight += qqPearlCol * ( qqPearlRim * uQqSssParams.z * 0.9 );
    if ( diffuseColor.a < 0.99 ) {
      diffuseColor.a = clamp( mix( diffuseColor.a * 0.55, min( 1.0, diffuseColor.a + 0.22 ), qqPearlRim ), 0.26, 0.98 );
    }
  }
}
#include <opaque_fragment>
`;

/**
 * Enhances a MeshStandardMaterial or MeshPhysicalMaterial with lightweight,
 * stylized-realistic backlit rim lighting, subsurface terminator wrap, vertical
 * sculptural shading, and optional pearlescent Fresnel translucency.
 *
 * Uses a single fixed customProgramCacheKey so Three.js compiles and reuses
 * just one cached shader program across all QQs on both desktop and iPad.
 */
export function applyQQRealismShader<T extends THREE.MeshStandardMaterial>(
  mat: T,
  profile: Pick<
    QQMaterialRealismProfile,
    'rimStrength' | 'rimPower' | 'sssStrength' | 'sssColorHex' | 'verticalShadeStrength' | 'pearlGlowStrength'
  >,
): T {
  const rimParams = new THREE.Vector2(profile.rimStrength, profile.rimPower);
  const sssColor = new THREE.Color(profile.sssColorHex);
  const sssParams = new THREE.Vector3(
    profile.sssStrength,
    profile.verticalShadeStrength,
    profile.pearlGlowStrength,
  );

  mat.customProgramCacheKey = () => 'qq-realism-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uQqSunDir = QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqSunDir;
    shader.uniforms.uQqRimColor = QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqRimColor;
    shader.uniforms.uQqBounceColor = QQ_SHARED_ATMOSPHERE_UNIFORMS.uQqBounceColor;
    shader.uniforms.uQqRimParams = { value: rimParams };
    shader.uniforms.uQqSssColor = { value: sssColor };
    shader.uniforms.uQqSssParams = { value: sssParams };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_DECL)
      .replace('#include <worldpos_vertex>', VERTEX_BODY);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_DECL)
      .replace('#include <opaque_fragment>', FRAGMENT_BODY);
  };

  return mat;
}
