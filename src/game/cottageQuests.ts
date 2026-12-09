import {
  CREEK_BRIDGE,
  WATER_LEVEL,
  creekCenterRadius,
  groundHeightAt,
  isInsidePlayableBounds,
} from './terrain';
import { RARITY_ORDER, type QQCreature, type Rarity } from './types';

export type CottageId =
  | 'otter_family'
  | 'puffer_apothecary'
  | 'croc_workshop'
  | 'cat_conservatory';

export type WildflowerKind = 'moonpetal_lily' | 'sunbell_blossom';

export type ArtDecoRewardId =
  | 'deco_sunburst_arch'
  | 'deco_obelisk_lanterns'
  | 'deco_ziggurat_brazier';

export interface WildflowerMeta {
  kind: WildflowerKind;
  name: string;
  zoneHint: string;
  colorHex: string;
  accentHex: string;
}

export const WILDFLOWER_META: Record<WildflowerKind, WildflowerMeta> = {
  moonpetal_lily: {
    kind: 'moonpetal_lily',
    name: 'Moonpetal Lily',
    zoneHint: 'West creekside glade near Mushroom Grove',
    colorHex: '#a5f3fc',
    accentHex: '#c084fc',
  },
  sunbell_blossom: {
    kind: 'sunbell_blossom',
    name: 'Sunbell Blossom',
    zoneHint: 'Sunlit meadow bank near Sunken Ruins',
    colorHex: '#fde047',
    accentHex: '#fb7185',
  },
};

export interface ArtDecoRewardMeta {
  id: ArtDecoRewardId;
  name: string;
  shortLabel: string;
  description: string;
}

export const ART_DECO_REWARDS: Record<ArtDecoRewardId, ArtDecoRewardMeta> = {
  deco_sunburst_arch: {
    id: 'deco_sunburst_arch',
    name: 'Gilded Sunburst Arch Crown',
    shortLabel: 'Sunburst Crown',
    description:
      'Radiant 1920s brass sunburst rays & stepped obsidian chevron finials crowning the Sanctuary Lantern Arch.',
  },
  deco_obelisk_lanterns: {
    id: 'deco_obelisk_lanterns',
    name: 'Art Deco Obelisk Lanterns',
    shortLabel: 'Obelisk Lamps',
    description:
      'Four fluted black-marble & brushed-gold geometric obelisk streetlamps framing the Sanctuary plaza.',
  },
  deco_ziggurat_brazier: {
    id: 'deco_ziggurat_brazier',
    name: 'Ziggurat Mosaic & Brass Urns',
    shortLabel: 'Ziggurat Ring',
    description:
      'An inlaid gold-and-onyx sunburst mosaic ring & twin stepped Art Deco brass torchieres around the Campfire.',
  },
};

export interface CottageQuestDef {
  cottageId: Exclude<CottageId, 'otter_family'>;
  cottageName: string;
  residentName: string;
  residentSubtitle: string;
  requestKind: 'wildflower' | 'rare_qq';
  requiredWildflower?: WildflowerKind;
  requiredMinRarity?: Rarity;
  requestPrompt: string;
  requestShort: string;
  readyActionLabel: string;
  completedMessage: string;
  rewardId: ArtDecoRewardId;
  scoreBonus: number;
}

export const COTTAGE_QUESTS: readonly CottageQuestDef[] = [
  {
    cottageId: 'puffer_apothecary',
    cottageName: 'Pufferfish Apothecary',
    residentName: 'Dr. Pip the Pufferfish',
    residentSubtitle: 'Brewing luminous river tonics inside',
    requestKind: 'wildflower',
    requiredWildflower: 'moonpetal_lily',
    requestPrompt: 'Bring a glowing Moonpetal Lily from the western glade for my tonic brew!',
    requestShort: 'Bring a Moonpetal Lily',
    readyActionLabel: 'Give Moonpetal Lily',
    completedMessage: 'Dr. Pip brewed a sparkling elixir & installed the Gilded Sunburst Arch Crown in your Sanctuary!',
    rewardId: 'deco_sunburst_arch',
    scoreBonus: 350,
  },
  {
    cottageId: 'croc_workshop',
    cottageName: 'Crocodile Riverside Workshop',
    residentName: 'Master Crag the Crocodile',
    residentSubtitle: 'Carving brass & wood sculptures inside',
    requestKind: 'rare_qq',
    requiredMinRarity: 'rare',
    requestPrompt: 'Show off a Rare, Legendary, or Divine QQ at my window to inspire my next brass carving!',
    requestShort: 'Show off a Rare+ QQ',
    readyActionLabel: 'Show Off Rare+ QQ',
    completedMessage: 'Master Crag marveled at your QQ & installed Art Deco Obelisk Lanterns in your Sanctuary!',
    rewardId: 'deco_obelisk_lanterns',
    scoreBonus: 400,
  },
  {
    cottageId: 'cat_conservatory',
    cottageName: 'Cat Tea Conservatory',
    residentName: 'Mochi the Calico Cat',
    residentSubtitle: 'Steeping fragrant herbal tea inside',
    requestKind: 'wildflower',
    requiredWildflower: 'sunbell_blossom',
    requestPrompt: 'Bring a golden Sunbell Blossom from the eastern sunlit meadow for my evening tea!',
    requestShort: 'Bring a Sunbell Blossom',
    readyActionLabel: 'Give Sunbell Blossom',
    completedMessage: 'Mochi steeped golden tea & installed the Ziggurat Mosaic & Brass Urns in your Sanctuary!',
    rewardId: 'deco_ziggurat_brazier',
    scoreBonus: 350,
  },
];

export function getCottageQuest(cottageId: CottageId): CottageQuestDef | null {
  return COTTAGE_QUESTS.find((q) => q.cottageId === cottageId) ?? null;
}

export interface QuestEvalContext {
  collectedWildflowers: readonly WildflowerKind[];
  collectedIds: readonly string[];
  allQQs: readonly QQCreature[];
  completedCottageQuests: readonly string[];
}

export function hasRareOrHigherQQ(
  collectedIds: readonly string[],
  allQQs: readonly QQCreature[],
  minRarity: Rarity = 'rare',
): boolean {
  const minIdx = RARITY_ORDER.indexOf(minRarity);
  for (const id of collectedIds) {
    const qq = allQQs.find((q) => q.id === id);
    if (qq && RARITY_ORDER.indexOf(qq.rarity) >= minIdx) {
      return true;
    }
  }
  return false;
}

export function isCottageQuestReady(
  quest: CottageQuestDef,
  ctx: QuestEvalContext,
): boolean {
  if (ctx.completedCottageQuests.includes(quest.cottageId)) {
    return false;
  }
  if (quest.requestKind === 'wildflower' && quest.requiredWildflower) {
    return ctx.collectedWildflowers.includes(quest.requiredWildflower);
  }
  if (quest.requestKind === 'rare_qq') {
    return hasRareOrHigherQQ(ctx.collectedIds, ctx.allQQs, quest.requiredMinRarity ?? 'rare');
  }
  return false;
}

export interface QuestCompletionResult {
  completed: boolean;
  quest: CottageQuestDef | null;
  rewardId: ArtDecoRewardId | null;
  nextWildflowers: WildflowerKind[];
  nextCompletedQuests: string[];
  nextInstalledArtDecoIds: ArtDecoRewardId[];
  scoreDelta: number;
}

export function evaluateCompleteCottageQuest(
  cottageId: CottageId,
  ctx: QuestEvalContext & { installedArtDecoIds: readonly ArtDecoRewardId[] },
): QuestCompletionResult {
  const quest = getCottageQuest(cottageId);
  if (!quest || !isCottageQuestReady(quest, ctx)) {
    return {
      completed: false,
      quest,
      rewardId: null,
      nextWildflowers: [...ctx.collectedWildflowers],
      nextCompletedQuests: [...ctx.completedCottageQuests],
      nextInstalledArtDecoIds: [...ctx.installedArtDecoIds],
      scoreDelta: 0,
    };
  }

  let nextWildflowers = [...ctx.collectedWildflowers];
  if (quest.requestKind === 'wildflower' && quest.requiredWildflower) {
    const idx = nextWildflowers.indexOf(quest.requiredWildflower);
    if (idx !== -1) {
      nextWildflowers.splice(idx, 1);
    }
  }

  const nextCompletedQuests = ctx.completedCottageQuests.includes(quest.cottageId)
    ? [...ctx.completedCottageQuests]
    : [...ctx.completedCottageQuests, quest.cottageId];

  const nextInstalledArtDecoIds = ctx.installedArtDecoIds.includes(quest.rewardId)
    ? [...ctx.installedArtDecoIds]
    : [...ctx.installedArtDecoIds, quest.rewardId];

  return {
    completed: true,
    quest,
    rewardId: quest.rewardId,
    nextWildflowers,
    nextCompletedQuests,
    nextInstalledArtDecoIds,
    scoreDelta: quest.scoreBonus,
  };
}

export interface RiversideCottageSpot {
  cottageId: Exclude<CottageId, 'otter_family'>;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Computes scenic, guaranteed-dry riverbank spots along meandering Crystal Creek
 * for all 3 riverside visible-interior cottages:
 *  - Pufferfish Apothecary: SW inner creek bank overlooking the western bend
 *  - Crocodile Riverside Workshop: SE inner creek bank overlooking the eastern bend
 *  - Cat Tea Conservatory: South far bank across the footbridge overlooking Crystal Creek
 */
export function computeRiversideCottageSpots(seedNum: number): RiversideCottageSpot[] {
  const specs: Array<{
    cottageId: Exclude<CottageId, 'otter_family'>;
    angle: number;
    radialOffset: number; // negative = north/inner bank facing south toward water; positive = south/outer bank facing north toward water
    yawBias: number;
  }> = [
    // SW inner bank overlooking Crystal Creek (~49m from Sanctuary)
    { cottageId: 'puffer_apothecary', angle: 2.26, radialOffset: -12.6, yawBias: 0.14 },
    // SE inner bank overlooking Crystal Creek (~50m from Sanctuary)
    { cottageId: 'croc_workshop', angle: 0.88, radialOffset: -12.6, yawBias: -0.14 },
    // South-east outer bank across the bridge overlooking the glistening creek (~73m from Sanctuary)
    { cottageId: 'cat_conservatory', angle: 1.18, radialOffset: 13.0, yawBias: 0.12 },
  ];

  return specs.map((spec) => {
    const centerR = creekCenterRadius(spec.angle);
    const targetR = centerR + spec.radialOffset;
    const x = Math.cos(spec.angle) * targetR;
    const z = Math.sin(spec.angle) * targetR;

    // Point the cottage front window (+Z local) toward the scenic Crystal Creek channel
    const creekX = Math.cos(spec.angle) * centerR;
    const creekZ = Math.sin(spec.angle) * centerR;
    let yaw = Math.atan2(creekX - x, creekZ - z) + spec.yawBias;

    // Ensure dry bank footing cleanly above water level
    let finalX = x;
    let finalZ = z;
    let y = groundHeightAt(finalX, finalZ, seedNum);

    if (y < WATER_LEVEL + 0.32 || !isInsidePlayableBounds(finalX, finalZ)) {
      const nudgeDir = spec.radialOffset < 0 ? -1 : 1;
      for (let step = 1; step <= 6; step++) {
        const altR = targetR + nudgeDir * step * 1.4;
        const ax = Math.cos(spec.angle) * altR;
        const az = Math.sin(spec.angle) * altR;
        const ay = groundHeightAt(ax, az, seedNum);
        const bridgeDist = Math.hypot(ax - CREEK_BRIDGE.x, az - CREEK_BRIDGE.z);
        if (ay >= WATER_LEVEL + 0.35 && isInsidePlayableBounds(ax, az) && bridgeDist > 15) {
          finalX = ax;
          finalZ = az;
          y = ay;
          yaw = Math.atan2(creekX - finalX, creekZ - finalZ) + spec.yawBias;
          break;
        }
      }
    }

    return {
      cottageId: spec.cottageId,
      x: finalX,
      y,
      z: finalZ,
      yaw,
    };
  });
}

export interface SpecialtyWildflowerSpot {
  id: string;
  kind: WildflowerKind;
  x: number;
  y: number;
  z: number;
}

/**
 * Places the 2 distinct quest wildflowers in scenic dry spots:
 *  - Moonpetal Lily: West glade border between Mushroom Grove & Crystal Creek (~44m SW/W)
 *  - Sunbell Blossom: Sunlit eastern meadow overlook near Sunken Ruins (~48m E/SE)
 */
export function computeSpecialtyWildflowerSpots(seedNum: number): SpecialtyWildflowerSpot[] {
  const candidates: Array<{ id: string; kind: WildflowerKind; x: number; z: number }> = [
    { id: 'wf-moonpetal-lily', kind: 'moonpetal_lily', x: -38.5, z: 16.5 },
    { id: 'wf-sunbell-blossom', kind: 'sunbell_blossom', x: 43.0, z: 13.5 },
  ];

  return candidates.map((c) => {
    let x = c.x;
    let z = c.z;
    let y = groundHeightAt(x, z, seedNum);
    if (y < WATER_LEVEL + 0.35) {
      for (let k = 1; k <= 5; k++) {
        const ax = c.x * (1 - k * 0.06);
        const az = c.z * (1 - k * 0.06);
        const ay = groundHeightAt(ax, az, seedNum);
        if (ay >= WATER_LEVEL + 0.35) {
          x = ax;
          z = az;
          y = ay;
          break;
        }
      }
    }
    return { id: c.id, kind: c.kind, x, y, z };
  });
}
