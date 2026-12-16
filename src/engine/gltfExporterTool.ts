/**
 * Lazy-loaded dev-only GLB exporter utility for Phase 5 Roblox Studio / Blender import.
 * Uses a dynamic `import()` of `GLTFExporter` so 0 KB are added to the initial game bundle.
 */

import type * as THREE from 'three';

export type GlbExportTargetId =
  | 'sanctuary_rewards'
  | 'bandit_hideout'
  | 'prism_grotto'
  | 'guardian_p1'
  | 'bandit_qq'
  | 'frostglen_biome'
  | 'sunspire_biome'
  | 'otter_cottage'
  | 'waterfall_cove'
  | 'secret_cavern_qqs';

export interface GlbExportTargetDef {
  readonly id: GlbExportTargetId;
  readonly filename: string;
  readonly defaultLabel: string;
}

export interface GlbExportResult {
  readonly ok: boolean;
  readonly filename: string;
  readonly bytes: number;
  readonly error?: string;
}

export const GLB_EXPORT_TARGETS: readonly GlbExportTargetDef[] = [
  { id: 'guardian_p1', filename: 'qq_land_guardian_p1.glb', defaultLabel: 'Guardian (Player 1)' },
  { id: 'bandit_qq', filename: 'qq_land_bandit_qq.glb', defaultLabel: 'Bandit Thief QQ' },
  { id: 'sanctuary_rewards', filename: 'qq_land_sanctuary_themes.glb', defaultLabel: 'Sanctuary & Themes' },
  { id: 'bandit_hideout', filename: 'qq_land_bandit_hideout.glb', defaultLabel: 'Bandit Hideout & Jail' },
  { id: 'prism_grotto', filename: 'qq_land_prism_grotto.glb', defaultLabel: 'Prism Grotto Cavern' },
  { id: 'secret_cavern_qqs', filename: 'qq_land_secret_cavern_qqs.glb', defaultLabel: 'Secret Cavern QQs (3)' },
  { id: 'otter_cottage', filename: 'qq_land_otter_cottage.glb', defaultLabel: 'Otter Family Cottage' },
  { id: 'waterfall_cove', filename: 'qq_land_waterfall_cove.glb', defaultLabel: 'Rainbow Waterfall Cove' },
  { id: 'frostglen_biome', filename: 'qq_land_frostglen.glb', defaultLabel: 'Frostglen Snowfields' },
  { id: 'sunspire_biome', filename: 'qq_land_sunspire_dunes.glb', defaultLabel: 'Sunspire Dunes & Oasis' },
] as const;

export function formatGlbByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Exports a Three.js Object3D (or list of objects) to a binary `.glb` and triggers download.
 */
export async function exportObjectToGlb(
  target: THREE.Object3D | THREE.Object3D[],
  filename: string,
): Promise<GlbExportResult> {
  try {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const exporter = new GLTFExporter();
    const safeFilename = filename.endsWith('.glb') ? filename : `${filename}.glb`;

    const binary = await exporter.parseAsync(target, {
      binary: true,
      onlyVisible: false,
    });

    const buffer =
      binary instanceof ArrayBuffer
        ? binary
        : new TextEncoder().encode(JSON.stringify(binary)).buffer;

    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = safeFilename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    return { ok: true, filename: safeFilename, bytes: buffer.byteLength };
  } catch (err) {
    return {
      ok: false,
      filename,
      bytes: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
