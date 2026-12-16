import * as THREE from 'three';
import { syncQQAtmosphereUniforms } from './qqShaders';
import {
  FIELD_SHRINE_META,
  RARITY_META,
  type ActivePeekCottageHud,
  type ActivePrompt,
  type DivineForagerState,
  type DivineForagerStatus,
  type FieldShrineKind,
  type GameMode,
  type GamePhase,
  type HudSnapshot,
  type MinimapBlip,
  type NarrativeChoice,
  type NarrativeEvent,
  type ProximitySignal,
  type QQCreature,
  type ResourceKind,
  type ThiefStatus,
  type TimeOfDay,
  type WorldLayout,
  type ZoneId,
} from '../game/types';
import { SeededRNG } from '../game/rng';
import {
  loadTrophyAlmanac,
  persistTrophyAlmanac,
  recordQQDiscoveryInAlmanac,
  recordRunCompletionInAlmanac,
  recordSeedVisitedInAlmanac,
  toggleFavoriteSeedInAlmanac,
  type TrophyAlmanacData,
} from '../game/trophyAlmanac';
import {
  CREEK_BRIDGE,
  constrainToBridgeRails,
  distanceToTrail,
  FROSTGLEN_BERRY_SPOTS,
  FROSTGLEN_COORDS,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POLAR_BEAR_COORDS,
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_RADIUS,
  frostglenSnowWeightAt,
  getSpawnPoint,
  getWaterBodyAt,
  getZoneAt,
  GIANT_MUSHROOM_GROVE_COORDS,
  groundHeightAt,
  isInsideSafeHaven,
  isOnCreekBridge,
  isOnFrozenSkatingPond,
  MOONLIT_SHRINE_COORDS,
  PLAYABLE_RADIUS,
  RAINBOW_WATERFALL_COVE_COORDS,
  SAFE_HAVEN_RADIUS,
  stepIceSkatingVelocity,
  SUNSPIRE_BAZAAR_COORDS,
  SUNSPIRE_COORDS,
  SUNSPIRE_DATE_SPOTS,
  walkableHeightAt,
  WATER_LEVEL,
  WORLD_RADIUS,
} from '../game/terrain';
import { selectMusicMood } from '../game/qqMusicScore';
import {
  getLocalizedArtDecoName,
  getLocalizedCottageCopy,
  getLocalizedDanceLabel,
  getLocalizedDivinePassive,
  getLocalizedEmoteLabel,
  getLocalizedFieldShrine,
  getLocalizedFieldShrineBanner,
  getLocalizedIceCreamFlavor,
  getLocalizedNarrativeRewardBanner,
  getLocalizedPropLabel,
  getLocalizedPropPromptName,
  getLocalizedQQAbility,
  getLocalizedRarityLabel,
  getLocalizedShopItemCopy,
  getLocalizedWaystoneName,
  getLocalizedWildflowerName,
  getLocalizedZoneLabel,
  getUi,
  type Language,
} from '../game/i18n';
import { generateWorldLayout } from '../game/qqGenerator';
import { findWildSpawnCoordinates, spawnProceduralQQ } from '../game/qqSpawner';
import { buildAdaptiveNarrativeEvent } from '../game/narrative';
import {
  BANDIT_AMBUSH_TRIGGER_RADIUS,
  BANDIT_BURY_DURATION_SEC,
  BANDIT_JAIL_DEPOSIT_RADIUS,
  DIVINE_ATTACK_RADIUS,
  canBanditDetectDivine,
  computeCreatureForwardYaw,
  computeFlankingEscapeTarget,
  computeInterceptTarget,
  findNearestCoverSpot,
  findResourceForDivine,
  findResourceToBury,
  getBanditHideoutExitTarget,
  getBanditJailApproachTarget,
  isInsideBanditHideout,
  lerpAngle,
  resolveDivineBanditAttack,
  steerBanditAroundObstacles,
} from '../game/banditAI';
import {
  acceptOasisDatesQuestInState,
  acceptPippinQuestInState,
  activateSlotAbility,
  applyFieldShrineBlessing,
  applyHazardDamage,
  applyNarrativeChoice,
  applyPenguinIceCreamTreat,
  banditGrabDroppedQQ,
  buyShopItemInState,
  catchSilverSalmonInState,
  claimDailyBountyInState,
  collectFrostberryInState,
  collectQQInState,
  collectResourceInState,
  collectSunfireDateInState,
  completeOasisDatesQuestInState,
  completeOtterSalmonFeastInState,
  craftPolarBearScoopInState,
  createEndRunSnapshot,
  createInitialRulesState,
  deliverPolarBearScoopInState,
  depositStolenQQInJail,
  equipGuardianCosmeticInState,
  equipQQAccessoryInState,
  equipQQToSlot,
  equipSanctuaryThemeInState,
  gatherAllQQsForParty,
  getSanctuarySlotSummary,
  getSanctuaryTier,
  HERO_OTTER_STUN_SEC,
  MAX_FIRE_FUEL,
  pickupDroppedQQ,
  reclaimStolenQQ,
  recordDailyBountyEventInState,
  rescueAllJailedQQs,
  secureCarriedQQsAtCampfire,
  stealQQsFromTarget,
  stokeCampfireWithWood,
  tickCampfireFuel,
  toggleParadeWhistleInState,
  upgradeSanctuaryWithStone,
  useShopTreatInState,
  type GameRulesState,
} from '../game/rules';
import {
  awardCurrency,
  cloneShopInventoryState,
  getShopItemById,
} from '../game/shopCatalog';
import {
  evaluateEmoteMotion,
  getGuardianEmote,
  sanitizeGuardianStyle,
  type GuardianEmoteId,
  type GuardianPlayerSlot,
  type GuardianStyleSelection,
} from '../game/cosmetics';
import { syncLegacyCottageQuestsIntoState } from '../game/questState';
import { getQQAccessoryPreset, sanitizeQQAccessories } from '../game/qqAccessories';
import {
  cloneDailyBountyBoard,
  getLocalDayKey,
  loadDailyBountyBoard,
  parseDailyBountyBoard,
  refreshDailyBountyBoardForDay,
  saveDailyBountyBoard,
  type DailyBountyKind,
} from '../game/dailyBounties';
import { applyQQAccessoryToRig } from '../game/builders/qqAccessoryBuilder';
import {
  exportObjectToGlb,
  GLB_EXPORT_TARGETS,
  type GlbExportResult,
  type GlbExportTargetId,
} from './gltfExporterTool';
import {
  sampleParadeLineTarget,
  sampleSilverSalmonPose,
  type ParadeTrailPoint,
} from '../game/creekFish';
import {
  MINI_CELEBRATION_DURATION_SEC,
  computePartyDanceSpots,
  getDanceBeat,
  getQQDanceMove,
  sampleDancePose,
} from '../game/partyDance';
import {
  MUSHROOM_SQUASH_DURATION_SEC,
  checkMushroomTrampolineBounce,
  checkSummitMushroomPlatform,
  evaluateWayfindingAssist,
  sampleMushroomSquash,
  type BouncyMushroomDef,
} from '../game/valleyFeatures';
import { combineMovementInput, computePinchZoomDelta } from '../game/touchInput';
import {
  normalizeRoomCode,
  type CoopConnectionStatus,
  type CoopEvent,
  type CoopIntent,
  type CoopMessage,
  type CoopPlayerPose,
  type CoopRole,
  type CoopWorldSnapshot,
} from '../game/coopProtocol';
import {
  buildCoopWorldSnapshotPayload,
  cloneRulesStateForCoop,
  stepCoopNetworkBroadcast,
  stepGuestWorldEntitiesInterpolation,
  stepRemotePlayerRigInterpolation,
} from '../game/coopController';
import {
  computeEmberSparkState,
  computeSmokePuffState,
  computeTitleCameraPose,
} from '../game/visualPolish';
import {
  computeOtterStunDroplet,
  evaluateCreatureIdleMotion,
  evaluateEyeExpression,
  evaluateFlameEmberCycle,
  evaluateFlameTailFlicker,
  resolveQQBehaviorMode,
  selectQQParticleProfile,
  type QQBehaviorMode,
  type QQParticleShape,
} from '../game/qqPersonality';
import { CoopNetworkManager } from './coopNetwork';
import { SpatialAudioEngine } from './audio';
import { createWorldMaterials, type WorldMaterials } from './textures';
import { createWeatherSkyRig, type WeatherSkyRig } from './weatherSkyRig';
import { getSharedQQModelResources } from './qqModels';
import { getSharedWorldPropResources } from '../game/builders/worldPropBuilders';
import {
  batchStaticMeshesByMaterial,
  collectProtectedResources,
  disposeObjectSubtree,
  freezeStaticSubtree,
  precompileSceneShaders,
  type MatrixFreezeStats,
  type SubtreeDisposeStats,
} from './scenePerfUtils';
import {
  loadWeatherAccentsEnabled,
  saveWeatherAccentsEnabled,
} from '../game/weatherAccents';
import {
  clearSavedRun,
  loadPreferredGameMode,
  loadSavedRun,
  persistSavedRun,
  savePreferredGameMode,
  type SavedRunData,
} from '../game/saveRun';
import {
  buildCarriedResourceVisual,
  buildHazardRig,
  buildHidingProp,
  buildPlayerRig,
  buildQQCreatureRig,
  buildResourceNodeRig,
  buildSanctuaryLandmark,
  buildThiefQQRig,
  buildWoodlandHutRig,
  type FieldShrineRig,
  type HazardVisualRig,
  type PlayerRig,
  type PropVisualRig,
  type QQVisualRig,
  type ThiefQQRig,
} from './models';
import { buildCrystalCreekBiome } from '../game/biomes/crystalCreekBiome';
import { buildFrostglenBiome } from '../game/biomes/frostglenBiome';
import {
  animateSunspireDunesRig,
  buildSunspireDunesBiome,
  type SunspireDunesRig,
} from '../game/biomes/sunspireDunesBiome';
import {
  animatePrismGrottoRig,
  buildPrismGrottoBiome,
  type PrismGrottoRig,
} from '../game/biomes/prismGrottoBiome';
import {
  CAVERN_PLAYABLE_RADIUS,
  CAVERN_PORTAL_PROMPT_RADIUS,
  CAVERN_PORTAL_TRIGGER_RADIUS,
  CAVERN_RETURN_PORTAL_COORDS,
  CAVERN_SPAWN_POINT,
  WATERFALL_PORTAL_PROMPT_RADIUS,
  WATERFALL_PORTAL_TRIGGER_RADIUS,
  cavernFloorHeightAt,
  getCavernCeilingHeightAt,
  getCavernChamberAt,
  getCavernWaterAt,
  getWaterfallPortalWorldCoords,
} from '../game/cavernLayout';
import { buildMushroomGroveBiome } from '../game/biomes/mushroomGroveBiome';
import {
  animateBanditHideoutRig,
  buildFieldShrinesGroup,
  buildSunkenRuinsLandmarks,
  type BanditJailRig,
} from '../game/biomes/sunkenRuinsBiome';
import {
  buildSanctuaryRimAndTrails,
  buildValleyFoliageBiome,
} from '../game/biomes/valleyFoliageBiome';
import {
  animateCottageChimneySmoke,
  animateOtterFamilyCottage,
  buildOtterFamilyCottageRig,
  type OtterCottageRig,
} from './otterCottage';
import {
  clampPeekLookOffset,
  computeWindowViewGeometry,
  isPlayerNearCottageWindow,
  type CottageTransform,
  type WindowPeekGeometry,
} from '../game/cottageView';
import {
  ART_DECO_REWARDS,
  WILDFLOWER_META,
  evaluateCompleteCottageQuest,
  getCottageQuest,
  isCottageQuestReady,
  type CottageId,
  type WildflowerKind,
} from '../game/cottageQuests';
import {
  type SpecialtyWildflowerRig,
  type VisibleInteriorCottageRig,
} from './riversideCottages';
import { buildSanctuaryArtDecoRig, type SanctuaryArtDecoRig } from './sanctuaryArtDeco';
import { buildSanctuaryPartyRig, type SanctuaryPartyRig } from './sanctuaryParty';
import {
  type BouncyMushroomRuntime,
  type CreekFishSchoolRig,
  type RainbowWaterfallCoveRig,
  type SilverSalmonRig,
} from './valleyLandmarks';
import {
  animateFrostglenRig,
  type FrostglenWinterRig,
} from './frostglenLandmark';

import {
  AdaptivePerfController,
  computeSnappedShadowOrigin,
  selectNearestLandmarkLight,
  selectPerformanceBudget,
  type LandmarkLightAnchor,
  type PerformanceBudget,
} from '../game/perfProfile';

// Pre-allocated scratch objects outside the render loop (Zero-GC discipline)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export interface PerfMetricsSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  dpr: number;
  tier: string;
  frozenMatrices: number;
  geometries: number;
  textures: number;
}

interface PooledParticle {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

interface QQMagicParticle {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
  r: number;
  g: number;
  b: number;
  shape: QQParticleShape;
}

interface ActiveQQRuntime {
  def: QQCreature;
  propRig: PropVisualRig;
  qqRig: QQVisualRig;
  revealed: boolean;
  collected: boolean;
  propOpened: boolean;
  openProgress: number;
  chirpCooldown: number;
  hopPhase: number;
  beckonedDown: boolean;
  baseRootY: number;
  reactTimer: number;
  particleTimer: number;
  greetedOnce: boolean;
}

interface ActiveHazardRuntime {
  def: WorldLayout['hazards'][number];
  rig: HazardVisualRig;
  wasTelegraph: boolean;
  wasActive: boolean;
  calmTimer: number;
}

interface AtmospherePreset {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
}

const ATMOSPHERES: Record<TimeOfDay, AtmospherePreset> = {
  golden_hour: {
    skyTop: 0x264c78,
    skyMid: 0x82a0b8,
    skyHorizon: 0xf6c07c,
    fogColor: 0xdfb684,
    fogDensity: 0.0038,
    sunColor: 0xffcf82,
    sunIntensity: 2.35,
    sunPos: [56, 44, -48],
    hemiSky: 0x8fb8e2,
    hemiGround: 0x3b4d2e,
    hemiIntensity: 0.72,
    exposure: 1.04,
  },
  sunlit_noon: {
    skyTop: 0x2068b0,
    skyMid: 0x7cbde4,
    skyHorizon: 0xdcf0f6,
    fogColor: 0xc2e2eb,
    fogDensity: 0.0034,
    sunColor: 0xfff3d8,
    sunIntensity: 2.32,
    sunPos: [38, 72, -32],
    hemiSky: 0xaad8f7,
    hemiGround: 0x456335,
    hemiIntensity: 0.82,
    exposure: 1.0,
  },
  starlit_dusk: {
    skyTop: 0x0c1328,
    skyMid: 0x1e2c4f,
    skyHorizon: 0x5d416a,
    fogColor: 0x252a45,
    fogDensity: 0.0052,
    sunColor: 0xc9bdfc,
    sunIntensity: 1.62,
    sunPos: [-48, 42, -42],
    hemiSky: 0x5d76b2,
    hemiGround: 0x1c272c,
    hemiIntensity: 0.72,
    exposure: 1.1,
  },
};

export class QQWorldEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private onQQsChanged?: (qqs: QQCreature[]) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private perfBudget: PerformanceBudget;
  private adaptivePerf: AdaptivePerfController;
  private frameCounter = 0;
  private audio = new SpatialAudioEngine();
  private mats: WorldMaterials;
  private protectedWorldResources: ReadonlySet<unknown>;
  private lastFreezeStats: MatrixFreezeStats = { frozenCount: 0, dynamicCount: 0 };
  private lastDisposeStats: SubtreeDisposeStats = {
    geometriesDisposed: 0,
    materialsDisposed: 0,
    texturesDisposed: 0,
  };

  // Lights & Atmosphere
  private sunLight!: THREE.DirectionalLight;
  private sunBaseOffset = new THREE.Vector3(42, 34, -36);
  private hemiLight!: THREE.HemisphereLight;
  private accentLight!: THREE.PointLight;
  private landmarkLightAnchors: LandmarkLightAnchor[] = [];
  private skyMat!: THREE.ShaderMaterial;
  private skyDome!: THREE.Mesh;
  private pmremGenerator: THREE.PMREMGenerator;
  private envMaps: Partial<Record<TimeOfDay, THREE.WebGLRenderTarget>> = {};
  private timeOfDay: TimeOfDay = 'golden_hour';
  private cachedObstacleList: { x: number; z: number; radius: number }[] = [];
  private staticCullProps: { obj: THREE.Object3D; x: number; z: number; radiusSq: number }[] = [];

  // World groups
  private worldGroup = new THREE.Group();
  private cavernGroup = new THREE.Group();
  private prismGrottoRig: PrismGrottoRig | null = null;
  private cavernBouncyMushrooms: BouncyMushroomRuntime[] = [];
  private cavernBouncyMushroomDefs: BouncyMushroomDef[] = [];
  private cavernColliders: { x: number; z: number; r: number; topY?: number; maxY?: number }[] = [];
  private cavernQQRuntimes: ActiveQQRuntime[] = [];
  private inCavern = false;
  private cavernVisited = false;
  private portalCooldownSec = 0;
  private layout!: WorldLayout;
  private rules!: GameRulesState;
  private trophyAlmanac: TrophyAlmanacData = loadTrophyAlmanac();
  private phase: GamePhase = 'title';
  private satchelOpen = false;
  private oasisShopOpen = false;
  private pippinShopOpen = false;
  private styleModalOpen = false;
  private bountiesModalOpen = false;
  private localEmoteId: GuardianEmoteId | null = null;
  private localEmoteElapsedSec = 0;
  private localEmoteCooldownSec = 0;
  private lastEmoteSparkleSec = -1;
  private activeNarrative: NarrativeEvent | null = null;
  private endRun: HudSnapshot['endRun'] = null;

  // Entities
  private playerRig!: PlayerRig;
  private companionRig: QQVisualRig | null = null;
  private companionId: string | null = null;
  private campfireFlameGroup!: THREE.Group;
  private campfireSafeRing!: THREE.Mesh;
  private campfireLight!: THREE.PointLight;
  private campfireEmberBed!: THREE.Mesh;
  private campfireUpgradePillars: THREE.Object3D[] = [];
  private campfireSmokePuffs: THREE.Sprite[] = [];
  private campfireEmberSparks: THREE.Sprite[] = [];
  private campfireGlowSprites: THREE.Sprite[] = [];
  private archLanternGlowSprites: THREE.Sprite[] = [];
  private campfireEmberTimer = 0;
  private frostglenRig: FrostglenWinterRig | null = null;
  private sunspireRig: SunspireDunesRig | null = null;
  private penguinKioskCooldown = 0;
  private penguinFlavorIndex = 0;
  private campSecuredRigs: {
    id: string;
    qq: QQCreature;
    rig: QQVisualRig;
    phase: number;
    homeX: number;
    homeY: number;
    homeZ: number;
    homeYaw: number;
    curX: number;
    curY: number;
    curZ: number;
    curYaw: number;
    foragerState: DivineForagerState;
    passiveCooldown: number;
    targetResourceId: string | null;
    carryingKind: ResourceKind | null;
    carriedMesh: THREE.Group | null;
  }[] = [];
  private droppedQQRigs: { id: string; rig: QQVisualRig; phase: number }[] = [];
  private jailedQQRigs: { id: string; rig: QQVisualRig; phase: number }[] = [];
  private banditJailRig!: BanditJailRig;
  private jailGateOpenTimer = 0;
  private otterCottageRig: OtterCottageRig | null = null;
  private otterCottageTransform: CottageTransform | null = null;
  private otterCottageWindowGeom: WindowPeekGeometry | null = null;
  private visibleCottages: {
    id: CottageId;
    name: string;
    residentName: string;
    residentSubtitle: string;
    transform: CottageTransform;
    windowGeom: WindowPeekGeometry;
    interiorGroup: THREE.Group;
    interiorLight: THREE.PointLight;
    celebrateTimer: number;
    otterRig?: OtterCottageRig;
    riversideRig?: VisibleInteriorCottageRig;
  }[] = [];
  private activePeekCottageId: CottageId | null = null;
  private language: Language = 'en';
  private windowPeekActive = false;
  private peekYawOffset = 0;
  private peekPitchOffset = 0;
  private wildflowerRuntimes: {
    id: string;
    kind: WildflowerKind;
    x: number;
    y: number;
    z: number;
    rig: SpecialtyWildflowerRig;
    collected: boolean;
  }[] = [];
  private sanctuaryArtDecoRig: SanctuaryArtDecoRig | null = null;
  private sanctuaryPartyRig: SanctuaryPartyRig | null = null;
  private rainbowWaterfallCoveRig: RainbowWaterfallCoveRig | null = null;
  private creekFishRig: CreekFishSchoolRig | null = null;
  private silverSalmonRig: SilverSalmonRig | null = null;
  private silverSalmonLeapTimer = -1;
  private silverSalmonLeapPose = { x: 0, y: WATER_LEVEL - 0.14, z: 82, yaw: 0, bankRoll: 0 };
  private paradeTrail: ParadeTrailPoint[] = [];
  private fieldShrines: {
    id: string;
    index: number;
    kind: FieldShrineKind;
    x: number;
    y: number;
    z: number;
    rig: FieldShrineRig;
    cooldownRemaining: number;
    ringBoost: number;
  }[] = [];
  private bouncyMushrooms: BouncyMushroomRuntime[] = [];
  private bouncyMushroomDefs: BouncyMushroomDef[] = [];
  private worldDisposables: { dispose(): void }[] = [];
  private lastPromptEvalMs = 0;
  private mushroomBounceCooldown = 0;
  private wasInWater = false;
  private waterSplashCooldown = 0;
  private playerIdleSec = 0;
  private wayfindingSparkleTimer = 0;
  private playerSomersaultTimer = 0;
  private partyActive = false;
  private partyElapsedSec = 0;
  private partyFireworkTimer = 0;
  private partySpotlightIndex = 0;
  private partySpotlightTimer = 0;
  private miniCelebrationTimer = 0;
  private miniCelebrationElapsed = 0;
  private miniCelebrationQQIds: string[] = [];
  private miniCelebrationLeadId: string | null = null;
  private miniCelebrationSparkleTimer = 0;
  private resourceRuntimes: {
    def: WorldLayout['resources'][number];
    root: THREE.Group;
    glowRing: THREE.Mesh;
    intactGroup: THREE.Group;
    buriedMound: THREE.Group;
    collected: boolean;
    buried: boolean;
    respawnTimer: number;
  }[] = [];
  private droppedResources: {
    id: string;
    kind: ResourceKind;
    x: number;
    y: number;
    z: number;
    root: THREE.Group;
    glowRing: THREE.Mesh;
  }[] = [];
  private droppedResourceSeq = 0;
  private thiefRig!: ThiefQQRig;
  private thiefX = 28;
  private thiefZ = -24;
  private thiefYaw = 0;
  private thiefState: ThiefStatus['state'] = 'prowling';
  private thiefStateTimer = 0;
  private thiefStealGrace = 0;
  private thiefStolenQQ: QQCreature | null = null;
  private thiefPatrolAngle = 0.65;
  private thiefWarningCooldown = 0;
  private thiefAmbushArmed = true;
  private thiefAmbushCooldown = 0;
  private thiefStridePhase = 0;
  private thiefCoverSpot: { x: number; z: number } | null = null;
  private thiefHideTimer = 0;
  private thiefBuryTargetId: string | null = null;
  private thiefBuryProgress = 0;
  private thiefBuryCooldown = 11;
  private thiefCoverCooldown = 7;
  private thiefShortcutDashTimer = 0;
  private thiefShortcutCooldown = 0;
  private thiefHuntDivineId: string | null = null;
  private thiefDivineAttackCooldown = 0;
  private thiefDigParticleTimer = 0;
  private thiefStuckTimer = 0;
  private thiefUnstuckTimer = 0;
  private thiefUnstuckSide: 1 | -1 = 1;
  private thiefProgressAnchorX = 28;
  private thiefProgressAnchorZ = -24;
  private creekWaterMesh: THREE.Mesh | null = null;
  private qqRuntimes: ActiveQQRuntime[] = [];
  private hazardRuntimes: ActiveHazardRuntime[] = [];
  private waystoneGlyphs: { def: WorldLayout['waystones'][number]; glyph: THREE.Mesh; visited: boolean }[] = [];
  private solidColliders: { x: number; z: number; r: number; topY?: number; maxY?: number }[] = [];

  // Particle pools (Zero-GC)
  private ambientPoints!: THREE.Points;
  private ambientBasePos!: Float32Array;
  private weatherSkyRig: WeatherSkyRig | null = null;
  private weatherAccentsEnabled: boolean = loadWeatherAccentsEnabled();
  private gameMode: GameMode = loadPreferredGameMode();
  private autoSaveAccumSec = 0;
  private lastAutoSaveMs = 0;
  // Opt-in ?perf=1 HUD reporter (zero allocations & zero renderer.info reads when disabled)
  private perfReporter: ((metrics: PerfMetricsSnapshot) => void) | null = null;
  private perfEmaMs = 16.67;
  private perfReportAccumMs = 0;
  private perfFramesInWindow = 0;
  private readonly perfSnapshotScratch: PerfMetricsSnapshot = {
    fps: 60,
    frameMs: 16.7,
    drawCalls: 0,
    triangles: 0,
    dpr: 1,
    tier: 'desktop',
    frozenMatrices: 0,
    geometries: 0,
    textures: 0,
  };
  private burstPool: PooledParticle[] = [];
  private burstMesh!: THREE.InstancedMesh;
  private readonly MAX_BURST = 160;
  private burstCursor = 0;

  // Single shared GPU THREE.Points particle system for ALL 12 QQ species (stardust, spores, bubbles, wet droplets)
  private readonly MAX_QQ_MAGIC = 280;
  private qqMagicPool: QQMagicParticle[] = [];
  private qqMagicCursor = 0;
  private qqMagicPoints!: THREE.Points;
  private qqMagicPositions!: Float32Array;
  private qqMagicColors!: Float32Array;
  private qqMagicSizes!: Float32Array;
  private qqMagicAlphas!: Float32Array;
  private qqMagicShapes!: Float32Array;
  private companionParticleTimer = 0;
  private campParticleTimer = 0;

  // Player kinematics & controls
  private px = 0;
  private py = 0;
  private pz = 8.5;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private playerYaw = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private walkDistance = 0;
  private lastStepDist = 0;
  private squashX = 1;
  private squashY = 1;
  private stamina = 100;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private elapsedSec = 0;
  private titleOrbitAngle = 0;
  private seekerTargetId: string | null = null;
  private seekerTrailTimer = 0;
  private wildSpawnRng = new SeededRNG(991);
  private airJumpsRemaining = 0;
  private waterSkimSprayTimer = 0;
  private iceSprayTimer = 0;
  private iceCarveSfxCooldown = 0;
  private iceBankLean = 0;
  private activePotency = {
    gale: 1.0,
    swift: 1.0,
    ward: 1.0,
    sight: 1.0,
    harmony: 1.0,
    seeker: 1.0,
  };

  // Camera rig
  private camYaw = 0;
  private camPitch = 0.34;
  private camDist = 9.2;
  private devInspectFocus: { pos: THREE.Vector3; lookAt: THREE.Vector3; fov: number } | null = null;
  private activeCanvasPointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchSprinting = false;
  private resizeObserver: ResizeObserver | null = null;

  // HUD throttling & ephemeral feedback
  private lastHudPushMs = 0;
  private hudDirty = true;
  private recentCapture: HudSnapshot['recentCapture'] = null;
  private statusBanner: HudSnapshot['statusBanner'] = null;
  private activePrompt: ActivePrompt | null = null;

  // Loop handles
  private frameId = 0;
  private lastTickMs = 0;
  private disposed = false;

  // Optional 2-Player Room-Code Co-op (Host-Authoritative via PeerJS; untouched in Solo)
  private coopNet = new CoopNetworkManager();
  private coopRole: CoopRole = 'solo';
  private coopStatus: CoopConnectionStatus = 'idle';
  private coopRoomCode: string | null = null;
  private coopPeerConnected = false;
  private coopError: string | null = null;
  private coopSyncTimer = 0;
  private coopSeq = 0;
  private coopLastAppliedSeq = -1;
  private remotePlayerRig: PlayerRig | null = null;
  private remotePose: CoopPlayerPose = { x: 1.9, y: 0, z: 8.8, yaw: 0, speed: 0, jumping: false };
  private remoteTargetPose: CoopPlayerPose = { x: 1.9, y: 0, z: 8.8, yaw: 0, speed: 0, jumping: false };
  private remoteWalkDist = 0;
  private guestThiefTarget: { x: number; y: number; z: number; yaw: number } | null = null;
  private guestDivineTargets = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  private coopPreviewMode = false;

  constructor(
    container: HTMLElement,
    initialSeed: string,
    onSnapshot: (snap: HudSnapshot) => void,
    autostart: boolean,
    onQQsChanged?: (qqs: QQCreature[]) => void,
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onQQsChanged = onQQsChanged;

    // Detect software WebGL strictly by GPU renderer string (never UA)
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(container.clientWidth, window.innerWidth || 1280);
    const height = Math.max(container.clientHeight, window.innerHeight || 720);
    const isTouchDevice =
      typeof window !== 'undefined' &&
      ((navigator.maxTouchPoints ?? 0) > 0 ||
        Boolean(window.matchMedia?.('(pointer: coarse)').matches));

    this.perfBudget = selectPerformanceBudget({
      isSoftwareGl: this.isSoftwareGl,
      isTouchDevice,
      devicePixelRatio: window.devicePixelRatio || 1,
      hardwareConcurrency: navigator.hardwareConcurrency,
      viewportWidth: width,
    });
    this.adaptivePerf = new AdaptivePerfController(this.perfBudget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.perfBudget.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.adaptivePerf.getDpr());
    this.renderer.shadowMap.enabled = this.perfBudget.shadowMapSize > 0;
    this.renderer.shadowMap.type = this.perfBudget.useSoftShadows
      ? THREE.PCFSoftShadowMap
      : THREE.PCFShadowMap;
    if (this.perfBudget.shadowUpdateInterval > 1) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('data-testid', 'qq-land-canvas');
    container.appendChild(this.renderer.domElement);

    const aspect = width / height;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 64 : 56, aspect, 0.15, 380);

    // Procedural natural outdoor Sanctuary PMREM environment (warm sun disc, sky gradient,
    // emerald meadow bounce, and warm hearth fill — cached per TimeOfDay for rich PBR speculars!)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.mats = createWorldMaterials(this.renderer, this.isSoftwareGl, {
      maxAnisotropy: this.perfBudget.maxAnisotropy,
      lightweightPbr: this.perfBudget.lightweightPbr,
      creatureBumpSize: this.perfBudget.creatureBumpSize,
    });
    this.protectedWorldResources = collectProtectedResources(
      this.mats as unknown as Record<string, unknown>,
      [...getSharedQQModelResources(), ...getSharedWorldPropResources()],
    );

    this.setupAtmosphere();
    this.setupParticles();
    this.scene.add(this.worldGroup);
    this.cavernGroup.name = 'PrismGrotto_Root';
    this.cavernGroup.visible = false;
    this.scene.add(this.cavernGroup);

    this.buildWorld(initialSeed);

    this.bindEvents();
    // Unlock audio immediately so browsers permitting autoplay play the Main Menu theme on load;
    // strict browsers & iPad Safari seamlessly unlock on the first pointer/key gesture via onGlobalUserGesture.
    this.audio.unlock();

    if (autostart) {
      this.startGame();
    } else {
      this.syncBodyState('title');
      this.pushHudSnapshot(true);
    }

    this.lastTickMs = performance.now();
    this.tick();
  }

  public getWorldLayout(): WorldLayout {
    return this.layout;
  }

  public getAllQQs(): QQCreature[] {
    return [...this.layout.qqs, ...this.layout.cavernQQs];
  }

  private getActiveQQRuntimes(): ActiveQQRuntime[] {
    return this.inCavern ? this.cavernQQRuntimes : this.qqRuntimes;
  }

  private getAllQQRuntimes(): ActiveQQRuntime[] {
    return [...this.qqRuntimes, ...this.cavernQQRuntimes];
  }

  private findQQById(id: string): QQCreature | undefined {
    return (
      this.layout.qqs.find((q) => q.id === id) ??
      this.layout.cavernQQs.find((q) => q.id === id)
    );
  }

  private findQQRuntimeById(id: string): ActiveQQRuntime | undefined {
    return (
      this.qqRuntimes.find((r) => r.def.id === id) ??
      this.cavernQQRuntimes.find((r) => r.def.id === id)
    );
  }

  private activeWalkableHeightAt(x: number, z: number): number {
    return this.inCavern
      ? cavernFloorHeightAt(x, z)
      : walkableHeightAt(x, z, this.layout.seedNumber);
  }

  private applyCavernAtmosphere(): void {
    this.scene.fog = new THREE.FogExp2(0x110c24, 0.0145);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(0x0d091c);
    } else {
      this.scene.background = new THREE.Color(0x0d091c);
    }
    this.sunLight.color.setHex(0xa5d8ff);
    this.sunLight.intensity = 0.88;
    this.sunBaseOffset.set(8, 28, 18);
    this.sunLight.position.copy(this.sunBaseOffset);
    this.hemiLight.color.setHex(0xb8a6ff);
    this.hemiLight.groundColor.setHex(0x162538);
    this.hemiLight.intensity = 1.14;
    this.renderer.toneMappingExposure = 1.18;
  }

  private syncRemoteRigRealmVisibility(): void {
    if (!this.remotePlayerRig) return;
    const remoteInCavern = Boolean(this.remotePose.inCavern);
    const targetParent = remoteInCavern ? this.cavernGroup : this.worldGroup;
    if (this.remotePlayerRig.root.parent !== targetParent) {
      targetParent.add(this.remotePlayerRig.root);
    }
    this.remotePlayerRig.root.visible = this.coopPeerConnected && remoteInCavern === this.inCavern;
  }

  public enterPrismGrotto(silent = false): void {
    if (this.inCavern) return;
    this.windowPeekActive = false;
    this.activePeekCottageId = null;
    this.inCavern = true;
    this.cavernVisited = true;
    this.portalCooldownSec = 1.6;
    this.worldGroup.visible = false;
    this.cavernGroup.visible = true;
    if (this.skyDome) this.skyDome.visible = false;
    if (this.ambientPoints) this.ambientPoints.visible = false;
    if (this.weatherSkyRig) this.weatherSkyRig.root.visible = false;

    this.cavernGroup.add(this.playerRig.root);
    if (this.companionRig) {
      this.cavernGroup.add(this.companionRig.root);
    }
    this.syncRemoteRigRealmVisibility();
    this.applyCavernAtmosphere();
    this.audio.setCavernMode(true);

    this.px = CAVERN_SPAWN_POINT.x;
    this.pz = CAVERN_SPAWN_POINT.z;
    this.py = cavernFloorHeightAt(this.px, this.pz);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.playerYaw = CAVERN_SPAWN_POINT.yaw;
    this.camYaw = CAVERN_SPAWN_POINT.yaw;
    this.camPitch = 0.2;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    if (this.companionRig) {
      this.companionRig.root.position.set(this.px + 1.1, this.py + 0.55, this.pz + 0.5);
    }
    this.wasInWater = getCavernWaterAt(this.px, this.py, this.pz).inWater;
    this.waterSplashCooldown = 0.4;

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;
    this.camera.position.set(
      this.px + Math.sin(this.camYaw) * horizDist,
      this.py + vertOffset,
      this.pz + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.px, this.py + 1.4, this.pz);

    if (!silent) {
      this.audio.playPortalWarp(true);
      this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xc084fc, 24, 4.6, 0.95, 1.15);
      this.spawnBurst(this.px, this.py + 1.4, this.pz, 0x38bdf8, 14, 3.6, 0.8, 0.95);
      this.setStatusBanner(getUi(this.language).bannerEnteredCavern, 'azure');
      if (this.coopRole === 'guest') {
        this.sendCoopIntent({ kind: 'visitCavern' });
      } else {
        this.recordBounty('visit_cavern', 1);
      }
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
    }
  }

  public exitPrismGrotto(silent = false): void {
    if (!this.inCavern) return;
    this.inCavern = false;
    this.portalCooldownSec = 1.6;
    this.cavernGroup.visible = false;
    this.worldGroup.visible = true;
    if (this.skyDome) this.skyDome.visible = true;
    if (this.ambientPoints) this.ambientPoints.visible = true;
    if (this.weatherSkyRig) this.weatherSkyRig.root.visible = true;

    this.worldGroup.add(this.playerRig.root);
    if (this.companionRig) {
      this.worldGroup.add(this.companionRig.root);
    }
    this.syncRemoteRigRealmVisibility();
    this.applyAtmosphere(this.timeOfDay);
    this.audio.setCavernMode(false);

    const wfPortal = getWaterfallPortalWorldCoords();
    this.px = wfPortal.exitX;
    this.pz = wfPortal.exitZ;
    this.py = walkableHeightAt(this.px, this.pz, this.layout.seedNumber);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.playerYaw = wfPortal.exitYaw + Math.PI;
    this.camYaw = wfPortal.exitYaw;
    this.camPitch = 0.28;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    if (this.companionRig) {
      this.companionRig.root.position.set(this.px + 1.1, this.py + 0.55, this.pz + 0.5);
    }
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0.5;

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;
    this.camera.position.set(
      this.px + Math.sin(this.camYaw) * horizDist,
      this.py + vertOffset,
      this.pz + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.px, this.py + 1.4, this.pz);

    if (!silent) {
      this.audio.playPortalWarp(false);
      this.spawnBurst(this.px, this.py + 1.2, this.pz, 0x38bdf8, 22, 4.4, 0.9, 1.1);
      this.spawnBurst(this.px, this.py + 1.35, this.pz, 0xc084fc, 12, 3.4, 0.8, 0.9);
      this.setStatusBanner(getUi(this.language).bannerExitedCavern, 'emerald');
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
    }
  }

  private syncBodyState(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    this.audio.setPaused(phase === 'paused');
    this.hudDirty = true;
  }

  private setupAtmosphere(): void {
    // Custom gradient atmospheric sky dome centered on camera (true infinity, never clips at valley edges!)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(ATMOSPHERES.golden_hour.skyTop) },
        uMid: { value: new THREE.Color(ATMOSPHERES.golden_hour.skyMid) },
        uHorizon: { value: new THREE.Color(ATMOSPHERES.golden_hour.skyHorizon) },
        uSunDir: { value: new THREE.Vector3(56, 44, -48).normalize() },
        uTime: { value: 0 },
        uStarStrength: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform float uTime;
        uniform float uStarStrength;
        varying vec3 vDir;

        float starHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
          col = mix(col, uTop, smoothstep(0.28, 0.88, h));
          // Soft warm horizon atmospheric mist band & Mie sun scattering
          float horizonBand = exp(-abs(dir.y) * 7.5);
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += uHorizon * horizonBand * (0.14 + 0.16 * pow(sunDot, 3.0));
          col += vec3(1.0, 0.9, 0.72) * pow(sunDot, 16.0) * 0.48;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.997, 0.9992, sunDot) * 0.78;
          // Crisp twinkling starfield in the upper dome during Starlit Dusk (zero extra draw calls!)
          if (uStarStrength > 0.01 && dir.y > 0.10) {
            vec2 skyUv = dir.xz / (dir.y + 0.32) * 34.0;
            vec2 cell = floor(skyUv);
            vec2 f = fract(skyUv) - 0.5;
            float rnd = starHash(cell);
            if (rnd > 0.84) {
              vec2 jitter = (vec2(starHash(cell + 17.3), starHash(cell + 53.7)) - 0.5) * 0.62;
              float d = length(f - jitter);
              float starCore = smoothstep(0.11, 0.015, d);
              float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + rnd * 3.4) + rnd * 42.0);
              float skyMask = smoothstep(0.10, 0.34, dir.y);
              vec3 starTint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.95, 0.82), fract(rnd * 13.7));
              col += starTint * starCore * twinkle * skyMask * uStarStrength * 0.92;
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(340, 24, 16), this.skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -1000;
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0x9ec8e6, 0x4b5c3d, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe0a8, 2.35);
    this.sunLight.position.set(42, 34, -36);
    this.scene.add(this.sunLight.target);
    if (this.perfBudget.shadowMapSize > 0) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(
        this.perfBudget.shadowMapSize,
        this.perfBudget.shadowMapSize,
      );
      const d = this.perfBudget.shadowFrustumHalf;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 4;
      this.sunLight.shadow.camera.far = 128;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);

    // Single roving landmark accent PointLight (keeps total active scene PointLights <= 3!)
    // Smoothly glides to whichever landmark (Arch, Mushroom Grove, Moonlit Shrine, Ruins, or Bandit Jail) is nearest.
    this.accentLight = new THREE.PointLight(0xffcb77, 5.2, 26, 1.5);
    this.accentLight.position.set(0, 5.2, -5.6);
    this.scene.add(this.accentLight);

    this.applyAtmosphere(this.timeOfDay);
  }

  public setTimeOfDay(preset: TimeOfDay): void {
    this.timeOfDay = preset;
    this.applyAtmosphere(preset);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setLanguage(lang: Language): void {
    if (this.language === lang) return;
    this.language = lang;
    this.activePrompt = null;
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private getOrBuildSanctuaryEnvMap(preset: TimeOfDay): THREE.Texture {
    const cached = this.envMaps[preset];
    if (cached) return cached.texture;

    const cfg = ATMOSPHERES[preset];
    const envScene = new THREE.Scene();

    // Rich outdoor sky-to-meadow spherical environment dome
    const domeGeo = new THREE.SphereGeometry(24, 24, 16);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(cfg.skyTop) },
        uMid: { value: new THREE.Color(cfg.skyMid) },
        uHorizon: { value: new THREE.Color(cfg.skyHorizon) },
        uGround: { value: new THREE.Color(cfg.hemiGround).multiplyScalar(1.35) },
      },
      vertexShader: `
        varying vec3 vP;
        void main() {
          vP = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vP;
        void main() {
          float y = vP.y;
          vec3 col = y >= 0.0
            ? mix(mix(uHorizon, uMid, smoothstep(0.0, 0.35, y)), uTop, smoothstep(0.3, 0.88, y))
            : mix(uHorizon * 0.78, uGround, smoothstep(0.0, 0.42, -y));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));

    // Bright key Sun / Moon reflector orb so glossy eyes, scales, brass, and water catch crisp specular highlights
    const sunDir = new THREE.Vector3(...cfg.sunPos).normalize();
    const sunOrbGeo = new THREE.SphereGeometry(3.8, 12, 10);
    const sunOrbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.sunColor).multiplyScalar(preset === 'starlit_dusk' ? 2.4 : 4.2),
    });
    const sunOrb = new THREE.Mesh(sunOrbGeo, sunOrbMat);
    sunOrb.position.copy(sunDir).multiplyScalar(16);
    envScene.add(sunOrb);

    // Opposite soft cool-sky fill card + warm meadow hearth bounce panel for balanced studio-quality creature shading
    const fillGeo = new THREE.PlaneGeometry(18, 10);
    const fillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.hemiSky).multiplyScalar(1.15),
      side: THREE.DoubleSide,
    });
    const fillPanel = new THREE.Mesh(fillGeo, fillMat);
    fillPanel.position.set(-sunDir.x * 14, 7, -sunDir.z * 14);
    fillPanel.lookAt(0, 0, 0);
    envScene.add(fillPanel);

    const hearthGeo = new THREE.CircleGeometry(7, 16);
    const hearthMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(preset === 'starlit_dusk' ? 0xff9b42 : 0xffcc78).multiplyScalar(0.95),
      side: THREE.DoubleSide,
    });
    const hearthPanel = new THREE.Mesh(hearthGeo, hearthMat);
    hearthPanel.position.set(0, -10, 6);
    hearthPanel.lookAt(0, 0, 0);
    envScene.add(hearthPanel);

    const rt = this.pmremGenerator.fromScene(envScene, 0.035);
    this.envMaps[preset] = rt;

    // Dispose temporary envScene geometries & materials immediately
    domeGeo.dispose();
    domeMat.dispose();
    sunOrbGeo.dispose();
    sunOrbMat.dispose();
    fillGeo.dispose();
    fillMat.dispose();
    hearthGeo.dispose();
    hearthMat.dispose();

    return rt.texture;
  }

  private applyAtmosphere(preset: TimeOfDay): void {
    const cfg = ATMOSPHERES[preset];
    this.skyMat.uniforms.uTop.value.setHex(cfg.skyTop);
    this.skyMat.uniforms.uMid.value.setHex(cfg.skyMid);
    this.skyMat.uniforms.uHorizon.value.setHex(cfg.skyHorizon);
    this.skyMat.uniforms.uSunDir.value.set(...cfg.sunPos).normalize();
    this.scene.environment = this.getOrBuildSanctuaryEnvMap(preset);
    this.scene.environmentIntensity = preset === 'starlit_dusk' ? 0.88 : 1.08;
    syncQQAtmosphereUniforms(preset, cfg.sunPos);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(cfg.fogColor);
    } else {
      this.scene.background = new THREE.Color(cfg.fogColor);
    }
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunBaseOffset.set(...cfg.sunPos);
    this.sunLight.position.copy(this.sunBaseOffset);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  private setupParticles(): void {
    // 1. Ambient drifting golden pollen / fireflies (count scaled by device performance budget)
    const count = this.perfBudget.ambientParticleCount;
    const positions = new Float32Array(count * 3);
    this.ambientBasePos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const rng = new SeededRNG(9901);

    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * (PLAYABLE_RADIUS - 4);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = rng.range(0.8, 7.5);
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.ambientBasePos[i * 3] = x;
      this.ambientBasePos[i * 3 + 1] = y;
      this.ambientBasePos[i * 3 + 2] = z;

      const c = i % 3 === 0 ? 0xffe49e : i % 3 === 1 ? 0xa5f3fc : 0xd8f8c4;
      _color.setHex(c);
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.mats.particleSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.ambientPoints.frustumCulled = false;
    this.scene.add(this.ambientPoints);

    // 1b. Dynamic Weather & Sky Accents (Meadow petals, Dusk fireflies, Frostglen Aurora Borealis)
    this.weatherSkyRig = createWeatherSkyRig(this.mats.lightweightPbr);
    this.scene.add(this.weatherSkyRig.root);

    // 2. Pooled InstancedMesh burst particles (zero allocations during play)
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.burstMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_BURST);
    this.burstMesh.frustumCulled = false;

    for (let i = 0; i < this.MAX_BURST; i++) {
      this.burstPool.push({
        active: false,
        age: 0,
        maxAge: 1,
        px: 0,
        py: -50,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.001,
        r: 1,
        g: 1,
        b: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.burstMesh.setMatrixAt(i, _mat4);
      this.burstMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.burstMesh);

    // 3. Single shared GPU THREE.Points system for all 12 QQ mystical effects
    //    (shape 0 = shimmering stardust star, 1 = glowing forest spore, 2 = aquatic bubble, 3 = wet droplet)
    this.qqMagicPositions = new Float32Array(this.MAX_QQ_MAGIC * 3);
    this.qqMagicColors = new Float32Array(this.MAX_QQ_MAGIC * 3);
    this.qqMagicSizes = new Float32Array(this.MAX_QQ_MAGIC);
    this.qqMagicAlphas = new Float32Array(this.MAX_QQ_MAGIC);
    this.qqMagicShapes = new Float32Array(this.MAX_QQ_MAGIC);

    for (let i = 0; i < this.MAX_QQ_MAGIC; i++) {
      this.qqMagicPositions[i * 3 + 1] = -80;
      this.qqMagicAlphas[i] = 0;
      this.qqMagicSizes[i] = 0.001;
      this.qqMagicPool.push({
        active: false,
        age: 0,
        maxAge: 1,
        px: 0,
        py: -80,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        size: 0.28,
        r: 1,
        g: 1,
        b: 1,
        shape: 0,
      });
    }

    const magicGeo = new THREE.BufferGeometry();
    magicGeo.setAttribute('position', new THREE.BufferAttribute(this.qqMagicPositions, 3));
    magicGeo.setAttribute('aColor', new THREE.BufferAttribute(this.qqMagicColors, 3));
    magicGeo.setAttribute('aSize', new THREE.BufferAttribute(this.qqMagicSizes, 1));
    magicGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.qqMagicAlphas, 1));
    magicGeo.setAttribute('aShape', new THREE.BufferAttribute(this.qqMagicShapes, 1));

    const magicMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aShape;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vShape;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vShape = aShape;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.2, -mvPos.z);
          gl_PointSize = clamp((aSize * 390.0 * uPixelRatio) / dist, 2.0, 56.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vShape;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r = length(uv);
          if (r > 0.5) discard;

          float alpha = 0.0;
          vec3 col = vColor;

          if (vShape < 0.5) {
            // 0: 4-point shimmering stardust star
            float ax = abs(uv.x);
            float ay = abs(uv.y);
            float starCross = exp(-ax * 12.0) * exp(-ay * 3.6) + exp(-ay * 12.0) * exp(-ax * 3.6);
            float core = smoothstep(0.36, 0.0, r);
            alpha = clamp(starCross * 0.95 + core * 0.95, 0.0, 1.0);
            col = mix(vColor, vec3(1.0, 0.99, 0.88), core * 0.8);
          } else if (vShape < 1.5) {
            // 1: soft glowing green forest spore / woodland pollen
            float glow = smoothstep(0.5, 0.02, r);
            float core = smoothstep(0.28, 0.0, r);
            alpha = clamp(glow * 0.95, 0.0, 1.0);
            col = mix(vColor, vec3(0.95, 1.0, 0.84), core * 0.72);
          } else if (vShape < 2.5) {
            // 2: glossy hollow aquatic bubble with specular glint
            float rim = smoothstep(0.5, 0.34, r) * smoothstep(0.22, 0.38, r);
            float fill = smoothstep(0.46, 0.0, r) * 0.3;
            float spec = smoothstep(0.15, 0.0, length(uv - vec2(-0.15, -0.15)));
            alpha = clamp(rim * 1.0 + fill + spec * 1.0, 0.0, 1.0);
            col = mix(vColor, vec3(1.0), clamp(spec * 0.95 + rim * 0.55, 0.0, 1.0));
          } else {
            // 3: aquatic wet-droplet ripple sparkle
            float drop = smoothstep(0.49, 0.12, r);
            float ring = smoothstep(0.49, 0.36, r) * smoothstep(0.24, 0.38, r);
            float spec = smoothstep(0.16, 0.0, length(uv - vec2(-0.12, -0.14)));
            alpha = clamp(drop * 0.65 + ring * 0.9 + spec * 0.95, 0.0, 1.0);
            col = mix(vColor, vec3(0.96, 1.0, 1.0), clamp(spec + ring * 0.5, 0.0, 1.0));
          }

          gl_FragColor = vec4(col, alpha * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.qqMagicPoints = new THREE.Points(magicGeo, magicMat);
    this.qqMagicPoints.frustumCulled = false;
    this.scene.add(this.qqMagicPoints);
  }

  private spawnQQMagicParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    hexColor: number,
    size: number,
    maxAge: number,
    shape: QQParticleShape,
    gravity = 0,
  ): void {
    _color.setHex(hexColor);
    const p = this.qqMagicPool[this.qqMagicCursor];
    this.qqMagicCursor = (this.qqMagicCursor + 1) % this.MAX_QQ_MAGIC;
    p.active = true;
    p.age = 0;
    p.maxAge = maxAge;
    p.px = x;
    p.py = y;
    p.pz = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.size = size;
    p.r = _color.r;
    p.g = _color.g;
    p.b = _color.b;
    p.shape = shape;
  }

  private spawnOtterDropletSwirl(cx: number, cy: number, cz: number, count = 16): void {
    const total = this.mats.lightweightPbr ? Math.max(10, Math.round(count * 0.65)) : count;
    for (let i = 0; i < total; i++) {
      const spec = computeOtterStunDroplet(i, total, 0.54);
      this.spawnQQMagicParticle(
        cx + spec.offsetX,
        cy + spec.offsetY,
        cz + spec.offsetZ,
        spec.vx,
        spec.vy,
        spec.vz,
        i % 2 === 0 ? 0x38bdf8 : 0x99f6e4,
        0.34 + (i % 3) * 0.06,
        0.85 + (i % 4) * 0.1,
        3,
        -2.2,
      );
    }
  }

  private emitSpeciesAmbientParticle(
    qq: QQCreature,
    worldX: number,
    worldY: number,
    worldZ: number,
    movingBoost = false,
  ): void {
    const profile = selectQQParticleProfile(qq.dna.archetype, qq.rarity, qq.dna.divineFinish);
    const angle = Math.random() * Math.PI * 2;
    const rad = qq.dna.archetype === 'qq_puffer' ? 0.18 + Math.random() * 0.24 : 0.2 + Math.random() * 0.36;
    const px = worldX + Math.cos(angle) * rad;
    const py =
      worldY +
      (qq.dna.archetype === 'qq_puffer'
        ? 0.56 + Math.random() * 0.24
        : 0.32 + Math.random() * 0.45);
    const pz = worldZ + Math.sin(angle) * rad;
    const vx = (Math.random() - 0.5) * profile.driftSpeed * (movingBoost ? 1.4 : 1);
    const vy = profile.riseSpeed * (0.78 + Math.random() * 0.44);
    const vz = (Math.random() - 0.5) * profile.driftSpeed * (movingBoost ? 1.4 : 1);
    const col = Math.random() > 0.38 ? profile.primaryHex : profile.accentHex;
    const size = profile.baseSize * (0.8 + Math.random() * 0.45);
    this.spawnQQMagicParticle(
      px,
      py,
      pz,
      vx,
      vy,
      vz,
      col,
      size,
      profile.maxAgeSec * (0.8 + Math.random() * 0.4),
      profile.shape,
      profile.shape === 3 ? -0.45 : 0,
    );
  }

  private updateQQMagicParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.MAX_QQ_MAGIC; i++) {
      const p = this.qqMagicPool[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.qqMagicAlphas[i] = 0;
        this.qqMagicPositions[i * 3 + 1] = -80;
        continue;
      }
      p.vy += p.gravity * dt;
      // Gentle sinusoidal sway for rising bubbles & forest spores
      const sway = p.shape === 2 ? Math.sin(p.age * 5.2 + i) * 0.24 : p.shape === 1 ? Math.cos(p.age * 3.1 + i) * 0.16 : 0;
      p.px += (p.vx + sway) * dt;
      p.py += p.vy * dt;
      p.pz += (p.vz + sway * 0.6) * dt;

      const t = p.age / p.maxAge;
      const fadeIn = Math.min(1, t * 5.0);
      const fadeOut = 1 - t * t;
      const alpha = fadeIn * fadeOut * (p.shape === 2 ? 0.88 : 0.92);

      this.qqMagicPositions[i * 3] = p.px;
      this.qqMagicPositions[i * 3 + 1] = p.py;
      this.qqMagicPositions[i * 3 + 2] = p.pz;
      this.qqMagicColors[i * 3] = p.r;
      this.qqMagicColors[i * 3 + 1] = p.g;
      this.qqMagicColors[i * 3 + 2] = p.b;
      this.qqMagicSizes[i] = p.size * (p.shape === 2 ? 0.72 + t * 0.48 : 0.85 + Math.sin(t * Math.PI) * 0.35);
      this.qqMagicAlphas[i] = alpha;
      this.qqMagicShapes[i] = p.shape;
    }

    if (anyActive) {
      (this.qqMagicPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.qqMagicPoints.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (this.qqMagicPoints.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.qqMagicPoints.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (this.qqMagicPoints.geometry.attributes.aShape as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    hexColor: number,
    count: number,
    speed = 3.5,
    maxAge = 0.85,
    size = 1.0,
  ): void {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const p = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % this.MAX_BURST;
      p.active = true;
      p.age = 0;
      p.maxAge = maxAge * (0.7 + Math.random() * 0.55);
      p.px = x + (Math.random() - 0.5) * 0.35;
      p.py = y + (Math.random() - 0.5) * 0.25;
      p.pz = z + (Math.random() - 0.5) * 0.35;
      const a = Math.random() * Math.PI * 2;
      const elev = Math.random() * 1.1 + 0.25;
      const spd = speed * (0.45 + Math.random() * 0.7);
      p.vx = Math.cos(a) * spd;
      p.vy = elev * spd;
      p.vz = Math.sin(a) * spd;
      p.size = size * (0.75 + Math.random() * 0.6);
      p.r = _color.r;
      p.g = _color.g;
      p.b = _color.b;
    }
  }

  private clearWorld(): void {
    // Thoroughly dispose every non-shared per-world BufferGeometry, Material, and CanvasTexture
    // across all 6 overworld biomes + Prism Grotto cavern before tearing down so repeated seed resets never leak GPU memory.
    const worldDisposed = disposeObjectSubtree(this.worldGroup, this.protectedWorldResources);
    const cavernDisposed = disposeObjectSubtree(this.cavernGroup, this.protectedWorldResources);
    this.lastDisposeStats = {
      geometriesDisposed: worldDisposed.geometriesDisposed + cavernDisposed.geometriesDisposed,
      materialsDisposed: worldDisposed.materialsDisposed + cavernDisposed.materialsDisposed,
      texturesDisposed: worldDisposed.texturesDisposed + cavernDisposed.texturesDisposed,
    };
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
    }
    while (this.cavernGroup.children.length > 0) {
      const child = this.cavernGroup.children[0];
      this.cavernGroup.remove(child);
    }
    for (let i = 0; i < this.worldDisposables.length; i++) {
      this.worldDisposables[i].dispose();
    }
    this.worldDisposables = [];
    this.renderer.renderLists.dispose();
    this.worldGroup.matrixAutoUpdate = true;
    this.worldGroup.visible = true;
    this.cavernGroup.matrixAutoUpdate = true;
    this.cavernGroup.visible = false;
    if (this.skyDome) this.skyDome.visible = true;
    if (this.ambientPoints) this.ambientPoints.visible = true;
    if (this.weatherSkyRig) this.weatherSkyRig.root.visible = true;
    this.inCavern = false;
    this.audio.setCavernMode(false);
    this.cavernVisited = false;
    this.portalCooldownSec = 0;
    this.devInspectFocus = null;
    this.prismGrottoRig = null;
    this.cavernBouncyMushrooms = [];
    this.cavernBouncyMushroomDefs = [];
    this.cavernColliders = [];
    this.cavernQQRuntimes = [];
    this.qqRuntimes = [];
    this.hazardRuntimes = [];
    this.waystoneGlyphs = [];
    this.solidColliders = [];
    this.campSecuredRigs = [];
    this.droppedQQRigs = [];
    this.jailedQQRigs = [];
    this.resourceRuntimes = [];
    this.droppedResources = [];
    this.droppedResourceSeq = 0;
    this.campfireUpgradePillars = [];
    this.staticCullProps = [];
    this.visibleCottages = [];
    this.wildflowerRuntimes = [];
    this.rainbowWaterfallCoveRig = null;
    this.frostglenRig = null;
    this.sunspireRig = null;
    this.sanctuaryArtDecoRig = null;
    this.sanctuaryPartyRig = null;
    this.otterCottageRig = null;
    this.remotePlayerRig = null;
    this.creekFishRig = null;
    this.silverSalmonRig = null;
    this.silverSalmonLeapTimer = -1;
    this.paradeTrail = [];
    this.fieldShrines = [];
    this.bouncyMushrooms = [];
    this.bouncyMushroomDefs = [];
    this.companionRig = null;
    this.companionId = null;
  }

  private buildWorld(seed: string): void {
    this.clearWorld();
    this.layout = generateWorldLayout(seed);
    this.rules = createInitialRulesState(this.layout.qqs);
    this.rules.dailyBounties = loadDailyBountyBoard();
    this.activeNarrative = null;
    this.endRun = null;
    this.partyActive = false;
    this.partyElapsedSec = 0;
    this.partyFireworkTimer = 0;
    this.partySpotlightIndex = 0;
    this.partySpotlightTimer = 0;
    this.miniCelebrationTimer = 0;
    this.miniCelebrationElapsed = 0;
    this.miniCelebrationQQIds = [];
    this.miniCelebrationLeadId = null;
    this.miniCelebrationSparkleTimer = 0;
    this.mushroomBounceCooldown = 0;
    this.playerIdleSec = 0;
    this.wayfindingSparkleTimer = 0;
    this.playerSomersaultTimer = 0;
    this.recentCapture = null;
    this.statusBanner = null;
    this.activePrompt = null;
    this.seekerTargetId = null;
    this.elapsedSec = 0;
    this.stamina = 100;
    this.invulnTimer = 0;
    this.airJumpsRemaining = 0;
    this.waterSkimSprayTimer = 0;
    this.iceSprayTimer = 0;
    this.iceCarveSfxCooldown = 0;
    this.iceBankLean = 0;
    this.activePotency = { gale: 1.0, swift: 1.0, ward: 1.0, sight: 1.0, harmony: 1.0, seeker: 1.0 };

    const seedNum = this.layout.seedNumber;
    this.wildSpawnRng = new SeededRNG(seedNum + 991);
    const rng = new SeededRNG(seedNum + 77);

    // 1. Sculpted procedural terrain across the expanded 230m valley (segment count scaled for device tier)
    const segs = this.perfBudget.terrainSegments;
    const terrainGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 2, WORLD_RADIUS * 2, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colArr = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = groundHeightAt(vx, vz, seedNum);
      posAttr.setY(i, vy);

      const zone = getZoneAt(vx, vz);
      const r = Math.hypot(vx, vz);
      const trailD = distanceToTrail(vx, vz);

      // Base natural tint blended with the high-fidelity meadow texture
      if (r > PLAYABLE_RADIUS - 3) {
        _color.setHex(0x88948a); // misty rocky ridge perimeter
      } else if (trailD < 2.6 && r > 10.5) {
        _color.setHex(0xdfd3b8); // warm sandy limestone trail
      } else if (zone === 'frostglen_hollow') {
        _color.setHex(0xd8ecfa); // cool frosty base beneath sparkling snow blanket
      } else if (zone === 'sunspire_dunes') {
        _color.setHex(0xf2d399); // warm sunlit golden desert sand base
      } else if (zone === 'mushroom_grove') {
        _color.setHex(0x88bfa4); // cool sage-emerald grove floor
      } else if (zone === 'sunken_ruins') {
        _color.setHex(0xc8c29e); // sunlit limestone meadow
      } else if (zone === 'crystal_creek') {
        _color.setHex(vy < WATER_LEVEL + 0.35 ? 0x93c5c9 : 0x99d1b6);
      } else {
        _color.setHex(0xb4d99c); // lush warm sanctuary meadow
      }

      colArr[i * 3] = _color.r;
      colArr[i * 3 + 1] = _color.g;
      colArr[i * 3 + 2] = _color.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    terrainGeo.computeVertexNormals();
    this.worldDisposables.push(terrainGeo);
    const terrainMesh = new THREE.Mesh(terrainGeo, this.mats.meadowTerrain);
    terrainMesh.receiveShadow = true;
    this.worldGroup.add(terrainMesh);

    // 2. Crystal Creek & Rainbow Waterfall Cove Biome (Water Ribbon, Footbridge, Waterfall, Fish, Salmon, 3 Riverside Cottages, 2 Wildflowers)
    this.otterCottageRig = null;
    this.otterCottageTransform = null;
    this.otterCottageWindowGeom = null;
    this.visibleCottages = [];
    this.activePeekCottageId = null;
    this.windowPeekActive = false;
    this.peekYawOffset = 0;
    this.peekPitchOffset = 0;
    this.wildflowerRuntimes = [];

    const creekBiome = buildCrystalCreekBiome({
      seedNum,
      mats: this.mats,
      isTabletOrMobile: this.perfBudget.tier === 'tablet_mobile',
      propCullRadius: this.perfBudget.propCullRadius,
    });
    this.creekWaterMesh = creekBiome.creekWaterMesh;
    this.rainbowWaterfallCoveRig = creekBiome.rainbowWaterfallCoveRig;
    this.creekFishRig = creekBiome.creekFishRig;
    this.silverSalmonRig = creekBiome.silverSalmonRig;
    this.worldDisposables.push(...creekBiome.disposables);
    this.worldGroup.add(creekBiome.group);

    // 3. Central Sanctuary Campfire Safe Haven & Grand Lantern Arch Landmark
    const sanctuary = buildSanctuaryLandmark(this.mats);
    sanctuary.group.position.set(0, groundHeightAt(0, 0, seedNum), 0);
    this.campfireFlameGroup = sanctuary.flameGroup;
    this.campfireSafeRing = sanctuary.safeRing;
    this.campfireLight = sanctuary.fireLight;
    this.campfireEmberBed = sanctuary.emberBed;
    this.campfireUpgradePillars = sanctuary.upgradePillars;
    this.campfireSmokePuffs = sanctuary.smokePuffs;
    this.campfireEmberSparks = sanctuary.emberSparks;
    this.campfireGlowSprites = sanctuary.campfireGlowSprites;
    this.archLanternGlowSprites = sanctuary.lanternGlowSprites;
    this.worldGroup.add(sanctuary.group);
    this.solidColliders.push({ x: 0, z: 0, r: 2.15 }); // Campfire stone hearth ring collision
    this.syncSanctuaryUpgradePillars();

    // 3a. Soften Sanctuary Stone Rim Boundary & Deep-Skirted Stepping Stone Trails (Meadow + Frostglen Slate)
    const rimAndTrails = buildSanctuaryRimAndTrails({
      seedNum,
      rng,
      mats: this.mats,
      terrainPosAttr: posAttr,
      terrainSegs: segs,
    });
    this.worldDisposables.push(...rimAndTrails.disposables);
    this.worldGroup.add(rimAndTrails.group);

    // 3b. Auto-Installed Art Deco Sanctuary Reward Pieces (hidden until earned from Riverside Cottage requests!)
    const artDeco = buildSanctuaryArtDecoRig(this.mats);
    artDeco.root.position.set(0, groundHeightAt(0, 0, seedNum), 0);
    artDeco.setInstalled(this.rules.installedArtDecoIds);
    artDeco.setOasisLanternInstalled(this.rules.oasisLanternInstalled);
    artDeco.setIceFountainInstalled(this.rules.iceFountainInstalled);
    artDeco.setSanctuaryTheme(this.rules.shopInventory.equippedSanctuaryThemeId);
    this.sanctuaryArtDecoRig = artDeco;
    this.worldGroup.add(artDeco.root);

    // 3c. End-Game Grand Sanctuary Party Spectacle (hidden until all QQs are collected!)
    const partyRig = buildSanctuaryPartyRig(this.mats);
    partyRig.root.position.set(0, groundHeightAt(0, 0, seedNum), 0);
    partyRig.setActive(false);
    this.sanctuaryPartyRig = partyRig;
    this.worldGroup.add(partyRig.root);

    // 4a. Whispering Mushroom Grove (Bouncy Trampoline Course & Red Panda Summit)
    const mushroomBiome = buildMushroomGroveBiome({
      seedNum,
      mats: this.mats,
      isSoftwareGl: this.isSoftwareGl,
      propCullRadius: this.perfBudget.propCullRadius,
    });
    this.bouncyMushrooms = mushroomBiome.runtimes;
    this.bouncyMushroomDefs = mushroomBiome.defs;
    this.staticCullProps.push(...mushroomBiome.cullEntries);
    this.worldGroup.add(mushroomBiome.group);

    // 4a-ii. North-West Frostglen Snowfields + Frozen Skating Pond + Chef Pippin's Penguin Ice Cream Kiosk
    const frostglenBiome = buildFrostglenBiome(seedNum, this.mats);
    this.frostglenRig = frostglenBiome.rig;
    this.frostglenRig.setCollectedBerries(this.rules.collectedFrostberryIds);
    this.penguinKioskCooldown = 0;
    this.worldGroup.add(frostglenBiome.group);
    this.solidColliders.push(...frostglenBiome.colliders);

    // 4a-iii. Far-East Sunspire Dunes & Oasis + Merchant Scorch's Scorpion Bazaar + 3 Sunfire Dates
    const sunspireBiome = buildSunspireDunesBiome(seedNum, this.mats);
    this.sunspireRig = sunspireBiome.rig;
    this.sunspireRig.setCollectedDates(this.rules.collectedSunfireDateIds);
    this.worldGroup.add(sunspireBiome.group);
    this.solidColliders.push(...sunspireBiome.colliders);

    // Helper ensuring huts, shrines, and trees stay clear of trails, Campfire plaza, landmarks, QQs, hazards, waystones, & Bandit Jail
    const placedStructures: { x: number; z: number; r: number }[] = [
      { x: 0, z: 0, r: 16.5 },
      { x: this.layout.banditJail.x, z: this.layout.banditJail.z, r: 15.8 },
      ...creekBiome.exclusions,
      ...mushroomBiome.exclusions,
      ...frostglenBiome.exclusions,
      ...sunspireBiome.exclusions,
    ];
    this.solidColliders.push(...mushroomBiome.colliders, ...creekBiome.colliders);
    this.staticCullProps.push(...creekBiome.cullEntries);
    this.visibleCottages.push(...creekBiome.cottages);
    this.wildflowerRuntimes.push(...creekBiome.wildflowerRuntimes);

    const isSpotClear = (x: number, z: number, pad: number, trailPad = 5.0): boolean => {
      if (distanceToTrail(x, z) < trailPad) return false;
      if (placedStructures.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + pad)) return false;
      if (this.layout.qqs.some((q) => Math.hypot(q.propPosition.x - x, q.propPosition.z - z) < pad + 3.8)) return false;
      if (this.layout.hazards.some((h) => Math.hypot(h.x - x, h.z - z) < pad + h.radius + 1.8)) return false;
      if (this.layout.waystones.some((w) => Math.hypot(w.x - x, w.z - z) < pad + 4.5)) return false;
      if (this.layout.resources.some((rn) => Math.hypot(rn.x - x, rn.z - z) < pad + 2.8)) return false;
      return true;
    };

    // 4b. Cozy Woodland Keeper Huts (Cottage #0 is the hero Otter Family Cottage with visible dinner interior!)
    const hutAnchors: [number, number][] = [
      [-18.5, -14.0],
      [25, -18],
      [-34, 18],
      [34, 24],
      [-58, -22],
      [54, -42],
      [-22, 48],
    ];
    hutAnchors.forEach(([baseX, baseZ], hIdx) => {
      let hx = baseX;
      let hz = baseZ;
      let ok = false;
      for (let attempt = 0; attempt < 26; attempt++) {
        const spread = hIdx === 0 ? 7.5 : 12;
        const cx = baseX + (attempt === 0 ? 0 : rng.range(-spread, spread));
        const cz = baseZ + (attempt === 0 ? 0 : rng.range(-spread, spread));
        if (Math.hypot(cx, cz) > PLAYABLE_RADIUS - 14) continue;
        const cy = groundHeightAt(cx, cz, seedNum);
        if (cy < WATER_LEVEL + 0.55) continue;
        if (isSpotClear(cx, cz, hIdx === 0 ? 4.2 : 4.4, hIdx === 0 ? 5.0 : 6.2)) {
          hx = cx;
          hz = cz;
          ok = true;
          break;
        }
      }
      if (!ok && hIdx === 0) {
        hx = baseX;
        hz = baseZ;
        ok = true;
      }
      if (!ok) return;
      const hy = groundHeightAt(hx, hz, seedNum);
      if (hIdx === 0) {
        const otterCottage = buildOtterFamilyCottageRig(this.mats);
        const yaw = Math.atan2(-hx, -hz);
        otterCottage.root.position.set(hx, hy, hz);
        otterCottage.root.rotation.y = yaw;
        otterCottage.interiorLight.visible = false;
        this.worldGroup.add(otterCottage.root);
        const otterCull = this.perfBudget.propCullRadius + 32;
        this.staticCullProps.push({ obj: otterCottage.root, x: hx, z: hz, radiusSq: otterCull * otterCull });
        this.otterCottageRig = otterCottage;
        this.otterCottageTransform = { x: hx, y: hy, z: hz, yaw };
        this.otterCottageWindowGeom = computeWindowViewGeometry(this.otterCottageTransform);
        this.visibleCottages.unshift({
          id: 'otter_family',
          name: 'Otter Family Cottage',
          residentName: 'The Otter Family',
          residentSubtitle: 'Sharing roasted river trout & warm stew inside',
          transform: this.otterCottageTransform,
          windowGeom: this.otterCottageWindowGeom,
          interiorGroup: otterCottage.interiorGroup,
          interiorLight: otterCottage.interiorLight,
          celebrateTimer: 0,
          otterRig: otterCottage,
        });
        placedStructures.push({ x: hx, z: hz, r: 7.4 });
        this.solidColliders.push({ x: hx, z: hz, r: 2.85 });
      } else {
        const hut = buildWoodlandHutRig(this.mats, hIdx);
        hut.position.set(hx, hy, hz);
        hut.rotation.y = Math.atan2(-hx, -hz) + rng.range(-0.55, 0.55);
        this.worldGroup.add(hut);
        const hutCull = this.perfBudget.propCullRadius + 18;
        this.staticCullProps.push({ obj: hut, x: hx, z: hz, radiusSq: hutCull * hutCull });
        placedStructures.push({ x: hx, z: hz, r: 7.0 });
        this.solidColliders.push({ x: hx, z: hz, r: 2.75 });
      }
    });

    // 4c. Interactive Woodland Field Shrines (14 landmarks across Sunken Ruin Steps & outer valley)
    const fieldShrinesResult = buildFieldShrinesGroup({
      seedNum,
      rng,
      mats: this.mats,
      propCullRadius: this.perfBudget.propCullRadius,
      isSpotClear,
      onReserveSpot: (x, z, r) => placedStructures.push({ x, z, r }),
    });
    this.worldGroup.add(fieldShrinesResult.group);
    this.staticCullProps.push(...fieldShrinesResult.cullEntries);
    this.fieldShrines.push(...fieldShrinesResult.shrines);
    this.solidColliders.push(...fieldShrinesResult.colliders);

    // 5 & 6. Varied 4-Species Woodland Forest, Shrubs, Boulders, Blob Contact Shadows, Wildflowers, Grass & Horizon Boulders
    const foliageBiome = buildValleyFoliageBiome({
      seedNum,
      rng,
      mats: this.mats,
      isSoftwareGl: this.isSoftwareGl,
      isSpotClear,
      onReserveTree: (x, z, r) => placedStructures.push({ x, z, r }),
    });
    this.worldGroup.add(foliageBiome.group);
    this.solidColliders.push(...foliageBiome.colliders);
    this.worldDisposables.push(...foliageBiome.disposables);

    // 7. Build all Procedural QQs + their Hiding Props (Underneath / Behind / On Top Of)
    for (const qq of this.layout.qqs) {
      this.mountQQRuntime(qq, rng);
    }

    // 8. Build Interactive Hazards
    const hazCull = this.perfBudget.propCullRadius + 6;
    for (const hDef of this.layout.hazards) {
      const rig = buildHazardRig(hDef, this.mats);
      rig.root.position.set(hDef.x, hDef.y, hDef.z);
      this.worldGroup.add(rig.root);
      this.staticCullProps.push({ obj: rig.root, x: hDef.x, z: hDef.z, radiusSq: hazCull * hazCull });
      this.hazardRuntimes.push({
        def: hDef,
        rig,
        wasTelegraph: false,
        wasActive: false,
        calmTimer: 0,
      });
    }

    // 9 & 9c. Sunken Ruins Landmarks: Ancient Narrative Waystones & Spooky Bandit Dungeon Jail
    const ruinsLandmarks = buildSunkenRuinsLandmarks({
      waystones: this.layout.waystones,
      banditJail: this.layout.banditJail,
      mats: this.mats,
      propCullRadius: this.perfBudget.propCullRadius,
    });
    this.worldGroup.add(ruinsLandmarks.group);
    this.waystoneGlyphs.push(...ruinsLandmarks.waystoneMounts);
    this.banditJailRig = ruinsLandmarks.banditJailRig;
    this.jailGateOpenTimer = 0;
    this.staticCullProps.push(...ruinsLandmarks.cullEntries);
    this.solidColliders.push(...ruinsLandmarks.colliders);
    this.audio.setJailPosition(
      this.layout.banditJail.x,
      this.layout.banditJail.y,
      this.layout.banditJail.z,
    );

    // 9b. Build Collectible Wood (Campfire Fuel) & Stone (Sanctuary Expansion) Resource Nodes
    for (const resNode of this.layout.resources) {
      const { root, glowRing, intactGroup, buriedMound } = buildResourceNodeRig(resNode.kind, this.mats);
      root.position.set(resNode.x, resNode.y, resNode.z);
      root.rotation.y = resNode.rotationY;
      this.worldGroup.add(root);
      this.resourceRuntimes.push({
        def: resNode,
        root,
        glowRing,
        intactGroup,
        buriedMound,
        collected: false,
        buried: false,
        respawnTimer: 0,
      });
    }

    // 10. Spawn the Prowling Bandit Thief QQ ("Umbra Snatch") outside the Safe Haven
    this.thiefRig = buildThiefQQRig(this.mats);
    this.thiefX = 28;
    this.thiefZ = -24;
    this.thiefYaw = 0;
    this.thiefState = 'prowling';
    this.thiefStateTimer = 0;
    this.thiefStealGrace = 0;
    this.thiefStolenQQ = null;
    this.thiefPatrolAngle = 0.65;
    this.thiefWarningCooldown = 0;
    this.thiefCoverSpot = null;
    this.thiefHideTimer = 0;
    this.thiefBuryTargetId = null;
    this.thiefBuryProgress = 0;
    this.thiefBuryCooldown = 10;
    this.thiefCoverCooldown = 6;
    this.thiefShortcutDashTimer = 0;
    this.thiefShortcutCooldown = 0;
    this.thiefHuntDivineId = null;
    this.thiefDivineAttackCooldown = 0;
    this.thiefDigParticleTimer = 0;
    this.thiefStuckTimer = 0;
    this.thiefUnstuckTimer = 0;
    this.thiefUnstuckSide = 1;
    this.thiefProgressAnchorX = this.thiefX;
    this.thiefProgressAnchorZ = this.thiefZ;
    this.thiefRig.root.position.set(
      this.thiefX,
      walkableHeightAt(this.thiefX, this.thiefZ, seedNum),
      this.thiefZ,
    );
    this.thiefRig.root.visible = this.gameMode !== 'cozy';
    this.worldGroup.add(this.thiefRig.root);

    // 11. Spawn Player Keeper cleanly in Sanctuary Meadow facing the Glowing Campfire & Grand Lantern Arch
    const localVariant = this.coopRole === 'guest' ? 'p2' : 'p1';
    this.playerRig = buildPlayerRig(this.mats, localVariant, this.coopRole !== 'solo');
    const spawn = getSpawnPoint(seedNum);
    this.px = this.coopRole === 'guest' ? spawn.x + 1.9 : spawn.x;
    this.pz = this.coopRole === 'guest' ? spawn.z + 0.3 : spawn.z;
    this.py = walkableHeightAt(this.px, this.pz, seedNum);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = spawn.yaw;
    this.camYaw = 0;
    this.camPitch = 0.32;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0;
    this.worldGroup.add(this.playerRig.root);

    // Optional Player 2 / Host remote rig (zero extra PointLights; only mounted in Co-op mode!)
    this.remotePlayerRig = null;
    if (this.coopRole !== 'solo') {
      const remoteVariant = this.coopRole === 'guest' ? 'p1' : 'p2';
      this.remotePlayerRig = buildPlayerRig(this.mats, remoteVariant, true);
      const rx = this.coopRole === 'guest' ? spawn.x : spawn.x + 1.9;
      const rz = this.coopRole === 'guest' ? spawn.z : spawn.z + 0.3;
      const ry = walkableHeightAt(rx, rz, seedNum);
      this.remotePose = { x: rx, y: ry, z: rz, yaw: spawn.yaw, speed: 0, jumping: false };
      this.remoteTargetPose = { ...this.remotePose };
      this.remotePlayerRig.root.position.set(rx, ry, rz);
      this.remotePlayerRig.root.rotation.y = spawn.yaw;
      this.remotePlayerRig.root.visible = this.coopPeerConnected;
      this.worldGroup.add(this.remotePlayerRig.root);
    }
    this.syncGuardianStylesToRigs();

    // Pre-cache ground-level static obstacle list for zero-allocation Bandit cover & avoidance steering
    this.cachedObstacleList = this.solidColliders
      .filter((c) => c.topY === undefined)
      .map((c) => ({ x: c.x, z: c.z, radius: c.r }));
    this.landmarkLightAnchors = [
      { id: 'arch', x: 0, y: 5.2, z: -5.6, color: 0xffcb77, intensity: 5.5, distance: 24 },
      {
        id: 'mushroom',
        x: GIANT_MUSHROOM_GROVE_COORDS.x,
        y: groundHeightAt(GIANT_MUSHROOM_GROVE_COORDS.x, GIANT_MUSHROOM_GROVE_COORDS.z, seedNum) + 5.2,
        z: GIANT_MUSHROOM_GROVE_COORDS.z,
        color: 0xf472b6,
        intensity: 4.8,
        distance: 32,
      },
      {
        id: 'frostglen',
        x: FROSTGLEN_KIOSK_COORDS.x,
        y: groundHeightAt(FROSTGLEN_KIOSK_COORDS.x, FROSTGLEN_KIOSK_COORDS.z, seedNum) + 4.4,
        z: FROSTGLEN_KIOSK_COORDS.z,
        color: 0x9cecff,
        intensity: 4.8,
        distance: 34,
      },
      {
        id: 'sunspire',
        x: SUNSPIRE_BAZAAR_COORDS.x,
        y: groundHeightAt(SUNSPIRE_BAZAAR_COORDS.x, SUNSPIRE_BAZAAR_COORDS.z, seedNum) + 4.6,
        z: SUNSPIRE_BAZAAR_COORDS.z,
        color: 0xffc978,
        intensity: 4.8,
        distance: 34,
      },
      {
        id: 'waterfall',
        x: RAINBOW_WATERFALL_COVE_COORDS.x,
        y: WATER_LEVEL + 4.8,
        z: RAINBOW_WATERFALL_COVE_COORDS.z,
        color: 0x67e8f9,
        intensity: 5.0,
        distance: 30,
      },
      {
        id: 'shrine',
        x: MOONLIT_SHRINE_COORDS.x,
        y: groundHeightAt(MOONLIT_SHRINE_COORDS.x, MOONLIT_SHRINE_COORDS.z, seedNum) + 4.8,
        z: MOONLIT_SHRINE_COORDS.z,
        color: 0x7ee8fa,
        intensity: 5.2,
        distance: 28,
      },
      { id: 'ruins', x: 46, y: 5.2, z: -26, color: 0xffb46b, intensity: 4.0, distance: 26 },
      {
        id: 'jail',
        x: this.layout.banditJail.x,
        y: this.layout.banditJail.y + 4.2,
        z: this.layout.banditJail.z + 2.0,
        color: 0x9333ea,
        intensity: 6.6,
        distance: 32,
      },
    ];
    // Freeze static world matrices across all 6 biomes once while preserving matrixAutoUpdate
    // on every genuinely animated or interactive rig, prop, critter, and particle system.
    const dynamicRoots = new Set<THREE.Object3D>([
      this.playerRig.root,
      this.thiefRig.root,
      this.campfireFlameGroup,
      this.campfireSafeRing,
      this.campfireEmberBed,
      ...this.campfireGlowSprites,
      ...this.archLanternGlowSprites,
      ...this.campfireSmokePuffs,
      ...this.campfireEmberSparks,
      ...this.campfireUpgradePillars,
    ]);
    if (this.remotePlayerRig) dynamicRoots.add(this.remotePlayerRig.root);
    if (this.sanctuaryPartyRig) dynamicRoots.add(this.sanctuaryPartyRig.root);
    if (this.sanctuaryArtDecoRig) {
      for (const dg of this.sanctuaryArtDecoRig.dynamicGroups) dynamicRoots.add(dg);
    }
    if (this.creekFishRig) dynamicRoots.add(this.creekFishRig.mesh);
    if (this.silverSalmonRig) dynamicRoots.add(this.silverSalmonRig.root);
    if (this.rainbowWaterfallCoveRig) dynamicRoots.add(this.rainbowWaterfallCoveRig.root);
    if (this.frostglenRig) {
      dynamicRoots.add(this.frostglenRig.roofConeSign);
      dynamicRoots.add(this.frostglenRig.penguin.root);
      dynamicRoots.add(this.frostglenRig.snowPoints);
      for (const b of this.frostglenRig.berryRuntimes) dynamicRoots.add(b.group);
    }
    if (this.sunspireRig) {
      dynamicRoots.add(this.sunspireRig.merchant.root);
      dynamicRoots.add(this.sunspireRig.oasisRippleRing);
      dynamicRoots.add(this.sunspireRig.dustPoints);
      for (const pc of this.sunspireRig.palmCrowns) dynamicRoots.add(pc.crown);
      for (const sp of this.sunspireRig.bazaarLanternGlows) dynamicRoots.add(sp);
      for (const d of this.sunspireRig.dateRuntimes) dynamicRoots.add(d.group);
    }
    if (this.banditJailRig) {
      for (const dr of this.banditJailRig.dynamicRoots) dynamicRoots.add(dr);
    }
    for (const c of this.visibleCottages) {
      dynamicRoots.add(c.interiorGroup);
      // Keep exterior soft chimney smoke sprites unfrozen so they drift skyward like the Sanctuary Campfire!
      const smoke = c.otterRig?.chimneySmoke ?? c.riversideRig?.chimneySmoke;
      if (smoke) {
        for (const puff of smoke) dynamicRoots.add(puff);
      }
    }
    for (const rt of this.qqRuntimes) {
      dynamicRoots.add(rt.qqRig.root);
      dynamicRoots.add(rt.propRig.root);
    }
    for (const h of this.hazardRuntimes) dynamicRoots.add(h.rig.root);
    for (const r of this.resourceRuntimes) dynamicRoots.add(r.root);
    for (const wf of this.wildflowerRuntimes) dynamicRoots.add(wf.rig.root);
    for (const bm of this.bouncyMushrooms) dynamicRoots.add(bm.group);
    for (const sh of this.fieldShrines) dynamicRoots.add(sh.rig.root);
    for (const ws of this.waystoneGlyphs) dynamicRoots.add(ws.glyph);

    // Merge repeated static opaque meshes by material inside each cullable landmark/biome unit
    // before freezing matrices (preserves frustum/distance culling, GLB group names, and animated parts).
    const protectedRes = this.protectedWorldResources;
    batchStaticMeshesByMaterial(sanctuary.group, {
      excludeRoots: dynamicRoots,
      protectedResources: protectedRes,
      namePrefix: 'Sanctuary',
    });
    if (this.frostglenRig) {
      const fg = this.frostglenRig;
      const fgExcludes = new Set<THREE.Object3D>([
        fg.kioskDetailGroup,
        fg.roofConeSign,
        fg.penguin.root,
        fg.snowPoints,
        ...fg.berryRuntimes.map((b) => b.group),
      ]);
      batchStaticMeshesByMaterial(fg.root, {
        excludeRoots: fgExcludes,
        protectedResources: protectedRes,
        namePrefix: 'Frostglen',
      });
      batchStaticMeshesByMaterial(fg.kioskDetailGroup, {
        excludeRoots: new Set<THREE.Object3D>([fg.penguin.root, fg.roofConeSign]),
        protectedResources: protectedRes,
        namePrefix: 'FrostglenKiosk',
      });
    }
    if (this.sunspireRig) {
      const ss = this.sunspireRig;
      const ssExcludes = new Set<THREE.Object3D>([
        ss.bazaarGroup,
        ss.merchant.root,
        ss.oasisRippleRing,
        ss.dustPoints,
        ...ss.palmCrowns.map((pc) => pc.crown),
        ...ss.bazaarLanternGlows,
        ...ss.dateRuntimes.map((d) => d.group),
      ]);
      batchStaticMeshesByMaterial(ss.root, {
        excludeRoots: ssExcludes,
        protectedResources: protectedRes,
        namePrefix: 'Sunspire',
      });
      batchStaticMeshesByMaterial(ss.bazaarGroup, {
        excludeRoots: new Set<THREE.Object3D>([ss.merchant.root, ...ss.bazaarLanternGlows]),
        protectedResources: protectedRes,
        namePrefix: 'SunspireBazaar',
      });
      for (let i = 0; i < ss.palmCrowns.length; i++) {
        batchStaticMeshesByMaterial(ss.palmCrowns[i].crown, {
          protectedResources: protectedRes,
          namePrefix: `SunspirePalm_${i}`,
        });
      }
    }
    if (this.banditJailRig) {
      const bjExcludes = new Set<THREE.Object3D>([
        ...this.banditJailRig.dynamicRoots,
        this.banditJailRig.gatePivot,
        this.banditJailRig.lockMesh,
      ]);
      batchStaticMeshesByMaterial(this.banditJailRig.root, {
        excludeRoots: bjExcludes,
        protectedResources: protectedRes,
        namePrefix: 'BanditHideout',
      });
    }
    for (const c of this.visibleCottages) {
      const cRoot = c.otterRig?.root ?? c.riversideRig?.root;
      if (!cRoot) continue;
      const smoke = c.otterRig?.chimneySmoke ?? c.riversideRig?.chimneySmoke ?? [];
      batchStaticMeshesByMaterial(cRoot, {
        excludeRoots: new Set<THREE.Object3D>([c.interiorGroup, c.interiorLight, ...smoke]),
        protectedResources: protectedRes,
        namePrefix: `CottageExt_${c.id}`,
      });
    }
    if (this.otterCottageRig) {
      const oc = this.otterCottageRig;
      const ocIntExcludes = new Set<THREE.Object3D>([
        oc.candleFlame,
        oc.hearthFlame,
        oc.interiorLight,
        ...oc.diners.map((d) => d.root),
        ...oc.feastSteamSprites,
      ]);
      batchStaticMeshesByMaterial(oc.interiorGroup, {
        excludeRoots: ocIntExcludes,
        protectedResources: protectedRes,
        includeHiddenRoot: true,
        namePrefix: 'OtterCottageInt',
      });
    }

    this.lastFreezeStats = freezeStaticSubtree(this.worldGroup, dynamicRoots);

    // Build the Secret Underground Crystal Cavern ("Prism Grotto") sub-level inside sibling cavernGroup
    // (kept hidden while exploring the surface so overworld draw calls stay completely unaffected!)
    const prismGrotto = buildPrismGrottoBiome(seedNum, this.mats, this.isSoftwareGl);
    this.cavernGroup.add(prismGrotto.group);
    this.prismGrottoRig = prismGrotto.rig;
    this.cavernBouncyMushrooms = prismGrotto.bouncyMushrooms;
    this.cavernBouncyMushroomDefs = prismGrotto.bouncyMushroomDefs;
    this.cavernColliders = [...prismGrotto.colliders];

    const cavernDynamicRoots = new Set<THREE.Object3D>(prismGrotto.dynamicRoots);
    for (const cqq of this.layout.cavernQQs) {
      const crt = this.mountQQRuntime(cqq, rng, true);
      cavernDynamicRoots.add(crt.qqRig.root);
      cavernDynamicRoots.add(crt.propRig.root);
    }
    const cavernFreeze = freezeStaticSubtree(this.cavernGroup, cavernDynamicRoots);
    this.lastFreezeStats = {
      frozenCount: this.lastFreezeStats.frozenCount + cavernFreeze.frozenCount,
      dynamicCount: this.lastFreezeStats.dynamicCount + cavernFreeze.dynamicCount,
    };
    this.cavernGroup.visible = false;

    // Pre-compile all custom biome & sky shaders upfront (Sunspire sand, Oasis water, Frostglen snow/aurora,
    // Rainbow Waterfall Cove, Sanctuary Party, and Prism Grotto) so first camera pan or portal warp never stutters.
    precompileSceneShaders(this.renderer, this.scene, this.camera, [
      this.sanctuaryPartyRig?.root,
      this.frostglenRig?.root,
      this.sunspireRig?.root,
      this.weatherSkyRig?.root,
      this.cavernGroup,
    ]);

    // Apply initial distance-cull visibility immediately so frame 1 skips out-of-range props & outer biomes
    for (let i = 0; i < this.staticCullProps.length; i++) {
      const sp = this.staticCullProps[i];
      const sdx = sp.x - this.px;
      const sdz = sp.z - this.pz;
      sp.obj.visible = sdx * sdx + sdz * sdz <= sp.radiusSq;
    }
    const biomeCullRadius = this.perfBudget.propCullRadius + 30;
    if (this.frostglenRig) {
      animateFrostglenRig(this.frostglenRig, 0, 0, this.px, this.pz, biomeCullRadius);
    }
    if (this.sunspireRig) {
      animateSunspireDunesRig(
        this.sunspireRig,
        0,
        0,
        Math.hypot(SUNSPIRE_BAZAAR_COORDS.x - this.px, SUNSPIRE_BAZAAR_COORDS.z - this.pz),
        Math.hypot(SUNSPIRE_COORDS.x - this.px, SUNSPIRE_COORDS.z - this.pz),
        biomeCullRadius,
      );
    }
    if (this.rainbowWaterfallCoveRig) {
      this.rainbowWaterfallCoveRig.animate(0, this.px, this.pz);
    }

    if (this.perfBudget.shadowMapSize > 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.onQQsChanged?.(this.getAllQQs());
  }

  public getScenePerfDiagnostics(): {
    frozenMatrices: number;
    dynamicMatrices: number;
    lastSeedResetDisposed: SubtreeDisposeStats;
    rendererGeometries: number;
    rendererTextures: number;
  } {
    return {
      frozenMatrices: this.lastFreezeStats.frozenCount,
      dynamicMatrices: this.lastFreezeStats.dynamicCount,
      lastSeedResetDisposed: { ...this.lastDisposeStats },
      rendererGeometries: this.renderer.info.memory.geometries,
      rendererTextures: this.renderer.info.memory.textures,
    };
  }

  private syncSanctuaryUpgradePillars(): void {
    const visibleCount = Math.min(
      this.campfireUpgradePillars.length,
      Math.max(0, (this.rules.sanctuaryLevel - 1) * 2),
    );
    this.campfireUpgradePillars.forEach((pillar, idx) => {
      pillar.visible = idx < visibleCount;
    });
  }

  private syncCampfireSecuredQQs(): void {
    const securedSet = new Set(this.rules.securedIds);

    // Remove any QQ rigs that were stolen during an unlit Sanctuary raid
    for (let i = this.campSecuredRigs.length - 1; i >= 0; i--) {
      if (!securedSet.has(this.campSecuredRigs[i].id)) {
        this.worldGroup.remove(this.campSecuredRigs[i].rig.root);
        this.campSecuredRigs.splice(i, 1);
      }
    }

    const existingIds = new Set(this.campSecuredRigs.map((c) => c.id));
    for (const id of this.rules.securedIds) {
      if (existingIds.has(id)) continue;
      if (this.campSecuredRigs.length >= 24) break;
      const qq = this.findQQById(id);
      if (!qq) continue;

      const idx = this.campSecuredRigs.length;
      const angle = (idx / 14) * Math.PI * 1.75 - Math.PI * 0.85;
      const ringRadius = idx < 8 ? 4.4 : 6.15;
      const cx = Math.sin(angle) * ringRadius;
      const cz = -Math.cos(angle) * ringRadius;
      const cy = groundHeightAt(cx, cz, this.layout.seedNumber) + 0.22;

      const rig = buildQQCreatureRig(qq, this.mats);
      applyQQAccessoryToRig(rig, qq.dna.archetype, this.rules.equippedQQAccessories?.[id] ?? null);
      const homeYaw = computeCreatureForwardYaw(-cx, -cz);
      rig.root.position.set(cx, cy, cz);
      // Face warmly inward toward the central Campfire!
      rig.root.rotation.y = homeYaw;
      rig.beaconBeam.visible = false;
      rig.auraRing.visible = false;
      this.worldGroup.add(rig.root);
      this.campSecuredRigs.push({
        id,
        qq,
        rig,
        phase: idx * 0.9,
        homeX: cx,
        homeY: cy,
        homeZ: cz,
        homeYaw,
        curX: cx,
        curY: cy,
        curZ: cz,
        curYaw: homeYaw,
        foragerState: 'resting',
        passiveCooldown: qq.divinePassive ? Math.round(qq.divinePassive.cooldownSec * 0.4) : 0,
        targetResourceId: null,
        carryingKind: null,
        carriedMesh: null,
      });
    }
  }

  private syncDroppedQQs(): void {
    const dropMap = new Map(this.rules.droppedQQs.map((d) => [d.qqId, d]));

    for (let i = this.droppedQQRigs.length - 1; i >= 0; i--) {
      if (!dropMap.has(this.droppedQQRigs[i].id)) {
        this.worldGroup.remove(this.droppedQQRigs[i].rig.root);
        this.droppedQQRigs.splice(i, 1);
      }
    }

    const existing = new Set(this.droppedQQRigs.map((d) => d.id));
    for (const rec of this.rules.droppedQQs) {
      if (existing.has(rec.qqId)) continue;
      const qq = this.findQQById(rec.qqId);
      if (!qq) continue;
      const rig = buildQQCreatureRig(qq, this.mats);
      applyQQAccessoryToRig(rig, qq.dna.archetype, this.rules.equippedQQAccessories?.[rec.qqId] ?? null);
      const gy = Math.max(walkableHeightAt(rec.x, rec.z, this.layout.seedNumber), WATER_LEVEL + 0.08);
      rig.root.position.set(rec.x, gy + 0.08, rec.z);
      rig.beaconBeam.visible = true;
      rig.auraRing.visible = true;
      this.worldGroup.add(rig.root);
      this.droppedQQRigs.push({ id: rec.qqId, rig, phase: Math.random() * Math.PI * 2 });
    }
  }

  private syncJailedQQs(): void {
    const jailedSet = new Set(this.rules.jailedIds);

    for (let i = this.jailedQQRigs.length - 1; i >= 0; i--) {
      if (!jailedSet.has(this.jailedQQRigs[i].id)) {
        this.worldGroup.remove(this.jailedQQRigs[i].rig.root);
        this.jailedQQRigs.splice(i, 1);
      }
    }

    const existing = new Set(this.jailedQQRigs.map((j) => j.id));
    for (const id of this.rules.jailedIds) {
      if (existing.has(id)) continue;
      const qq = this.findQQById(id);
      if (!qq) continue;
      const idx = this.jailedQQRigs.length;
      const a = (idx / 6) * Math.PI * 2 + 0.4;
      const rad = idx === 0 ? 0.35 : Math.min(1.45, 0.8 + (idx % 3) * 0.25);
      const jx = this.layout.banditJail.x + Math.cos(a) * rad;
      const jz = this.layout.banditJail.z + Math.sin(a) * rad;
      const jy = this.layout.banditJail.y + 0.38;

      const rig = buildQQCreatureRig(qq, this.mats);
      applyQQAccessoryToRig(rig, qq.dna.archetype, this.rules.equippedQQAccessories?.[id] ?? null);
      rig.root.position.set(jx, jy, jz);
      rig.root.rotation.y = 0; // Face south toward the jail bars
      rig.beaconBeam.visible = false;
      rig.auraRing.visible = true;
      this.worldGroup.add(rig.root);
      this.jailedQQRigs.push({ id, rig, phase: idx * 1.1 });
    }
  }

  public stokeCampfire(): void {
    if (this.phase !== 'playing' || this.activeNarrative) return;
    if (this.coopRole === 'guest') {
      if (!isInsideSafeHaven(this.px, this.pz)) {
        this.setStatusBanner(getUi(this.language).bannerReturnCampWood, 'gold');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
      this.audio.unlock();
      this.sendCoopIntent({ kind: 'stokeFire' });
      return;
    }
    this.performStokeCampfire(isInsideSafeHaven(this.px, this.pz));
  }

  private performStokeCampfire(inHaven: boolean): void {
    const ui = getUi(this.language);
    if (!inHaven) {
      this.setStatusBanner(ui.bannerReturnCampWood, 'gold');
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    this.audio.unlock();
    const res = stokeCampfireWithWood(this.rules);
    if (!res.stoked) {
      this.setStatusBanner(
        this.rules.woodCount <= 0
          ? ui.bannerNoWood
          : ui.bannerFireAlreadyFull,
        'gold',
      );
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    this.rules = res.state;
    this.audio.playHeal();
    this.spawnBurst(0, 1.5, 0, 0xff9b38, 22, 4.2, 0.95, 1.15);
    const msg = res.relit
      ? ui.bannerFireRelit
      : ui.bannerFireAdded(Math.round(this.rules.fireFuel));
    const tone = res.relit ? 'emerald' : 'gold';
    if (res.relit && this.thiefState === 'raiding_sanctuary') {
      this.thiefState = 'prowling';
    }
    this.setStatusBanner(msg, tone);
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'stoke' });
    this.broadcastCoopSnapshotNow();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public upgradeSanctuary(): void {
    if (this.phase !== 'playing' || this.activeNarrative) return;
    if (this.coopRole === 'guest') {
      if (!isInsideSafeHaven(this.px, this.pz)) {
        this.setStatusBanner(getUi(this.language).bannerReturnCampStone, 'gold');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
      this.audio.unlock();
      this.sendCoopIntent({ kind: 'upgradeSanctuary' });
      return;
    }
    this.performUpgradeSanctuary(isInsideSafeHaven(this.px, this.pz));
  }

  private performUpgradeSanctuary(inHaven: boolean): void {
    const ui = getUi(this.language);
    if (!inHaven) {
      this.setStatusBanner(ui.bannerReturnCampStone, 'gold');
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    this.audio.unlock();
    const tier = getSanctuaryTier(this.rules.sanctuaryLevel);
    const res = upgradeSanctuaryWithStone(this.rules);
    if (!res.upgraded) {
      this.setStatusBanner(
        tier.upgradeStoneCost === null
          ? ui.bannerCampMax
          : ui.bannerNeedStone(tier.upgradeStoneCost, this.rules.stoneCount),
        'azure',
      );
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    this.rules = res.state;
    this.syncSanctuaryUpgradePillars();
    this.audio.playCaptureFanfare('legendary');
    this.spawnBurst(0, 2.0, 0, 0x93c5fd, 30, 5.2, 1.15, 1.3);
    const msg = ui.bannerCampExpanded(this.rules.sanctuaryLevel, this.rules.sanctuaryCapacity);
    this.setStatusBanner(msg, 'emerald');
    // Automatically secure any carried QQs that now fit!
    if (this.rules.carryingIds.length > 0) {
      const sec = secureCarriedQQsAtCampfire(this.rules, this.getAllQQs());
      this.rules = sec.state;
      this.syncCampfireSecuredQQs();
      if (sec.victory) {
        this.startSanctuaryParty();
        return;
      }
      if (sec.newlySecuredCount > 0) {
        this.recordBounty('secure_qqs', sec.newlySecuredCount);
        this.startMiniCelebration(sec.newlySecuredIds);
      }
    }
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'emerald' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'upgrade' });
    this.broadcastCoopSnapshotNow();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private startMiniCelebration(qqIds: string[], leadId?: string | null, fromRemote = false): void {
    if (this.partyActive || qqIds.length === 0) return;
    this.miniCelebrationTimer = MINI_CELEBRATION_DURATION_SEC;
    this.miniCelebrationElapsed = 0;
    this.miniCelebrationQQIds = [...qqIds];
    this.miniCelebrationLeadId = leadId ?? qqIds[0] ?? null;
    this.miniCelebrationSparkleTimer = 0;
    this.audio.playMiniCelebrationChime();

    // Cheerful campfire confetti burst for the 5-second mini-celebration dance!
    const groundY = groundHeightAt(0, 0, this.layout.seedNumber);
    const confettiPalette = [0xfde047, 0xf9a8d4, 0x67e8f9, 0x86efac];
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      this.spawnBurst(
        Math.cos(ang) * 3.1,
        groundY + 1.8,
        Math.sin(ang) * 3.1,
        confettiPalette[i % confettiPalette.length],
        12,
        3.6,
        1.1,
        0.95,
      );
    }

    if (this.coopRole === 'host' && !fromRemote) {
      this.broadcastCoopEvent({
        kind: 'mini_celebration',
        qqIds: [...qqIds],
        leadQQId: this.miniCelebrationLeadId ?? qqIds[0],
      });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'celebrate' });
    }
    this.hudDirty = true;
  }

  private triggerMushroomBounceEffect(mushroomId: string, fromRemote = false): void {
    const inCavernList = this.cavernBouncyMushrooms.find((m) => m.def.id === mushroomId);
    const bm = inCavernList ?? this.bouncyMushrooms.find((m) => m.def.id === mushroomId);
    if (!bm) return;
    const siblingList = inCavernList ? this.cavernBouncyMushrooms : this.bouncyMushrooms;
    bm.squashElapsed = 0;
    this.audio.playMushroomBounce();
    if (!fromRemote && this.coopRole !== 'guest') {
      this.recordBounty('bounce_mushrooms', 1);
    }

    const sporeHex = bm.def.color === 'pink' ? 0xf9a8d4 : 0x67e8f9;
    const altHex = bm.def.color === 'pink' ? 0xfde047 : 0xa5f3fc;
    this.spawnBurst(bm.def.x, bm.def.domeCrownY + 0.12, bm.def.z, sporeHex, 16, 4.2, 0.95, 0.95);
    const count = this.mats.lightweightPbr ? 10 : 16;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 2.4;
      this.spawnQQMagicParticle(
        bm.def.x + Math.cos(ang) * bm.def.capRadius * 0.45,
        bm.def.domeCrownY + 0.08,
        bm.def.z + Math.sin(ang) * bm.def.capRadius * 0.45,
        Math.cos(ang) * spd,
        2.2 + Math.random() * 2.2,
        Math.sin(ang) * spd,
        i % 2 === 0 ? sporeHex : altHex,
        0.38 + Math.random() * 0.22,
        1.05 + Math.random() * 0.45,
        1,
        -1.2,
      );
    }

    // Summit Bounce Mini-Game: stream golden guide sparkles arcing cleanly toward the NEXT staircase cap!
    if (bm.def.courseStep && bm.def.courseStep >= 1 && bm.def.courseStep <= 4) {
      const nextBm =
        siblingList.find((m) => m.def.courseStep === bm.def.courseStep! + 1) ??
        siblingList.find((m) => (m.def.courseStep ?? 0) > bm.def.courseStep!);
      if (nextBm) {
        const gdx = nextBm.def.x - bm.def.x;
        const gdz = nextBm.def.z - bm.def.z;
        const gDist = Math.max(0.1, Math.hypot(gdx, gdz));
        for (let g = 0; g < 7; g++) {
          const frac = (g + 1) / 8;
          const arcY =
            THREE.MathUtils.lerp(bm.def.domeCrownY, nextBm.def.domeCrownY, frac) +
            Math.sin(frac * Math.PI) * 3.8;
          this.spawnQQMagicParticle(
            bm.def.x + gdx * frac,
            arcY,
            bm.def.z + gdz * frac,
            (gdx / gDist) * 1.4,
            0.55,
            (gdz / gDist) * 1.4,
            0xfde047,
            0.42,
            1.15,
            0,
            -0.3,
          );
        }
        if (bm.def.courseStep === 1 && !fromRemote) {
          const redPandaStillWild = this.qqRuntimes.some(
            (q) => !q.collected && q.def.dna.archetype === 'qq_red_panda',
          );
          if (redPandaStillWild) {
            this.setStatusBanner(getUi(this.language).bannerMushroomChallenge, 'gold');
          }
        }
      }
    }

    if (this.coopRole === 'host' && !fromRemote) {
      this.broadcastCoopEvent({ kind: 'mushroom_bounce', mushroomId });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'bounce' });
    }
  }

  private secureAtCampfire(fromAutoStep = false): void {
    const allQQs = this.getAllQQs();
    const res = secureCarriedQQsAtCampfire(this.rules, allQQs);
    this.rules = res.state;
    this.syncCampfireSecuredQQs();

    const slotSummary = getSanctuarySlotSummary(this.rules, allQQs);
    const ui = getUi(this.language);
    const tier = getSanctuaryTier(this.rules.sanctuaryLevel);
    if (res.newlySecuredCount > 0) {
      this.audio.playCaptureFanfare('rare');
      this.spawnBurst(0, 1.5, 0, 0xffb347, 26, 4.4, 1.1, 1.25);
      this.setStatusBanner(
        ui.bannerSecuredQQs(
          res.newlySecuredCount,
          slotSummary.securedSurfaceCount,
          slotSummary.effectiveCapacity,
          res.remainingCarriedCount > 0 ? (tier.upgradeStoneCost ?? 3) : null,
          this.rules.fireFuel <= 0,
        ),
        res.remainingCarriedCount > 0 || this.rules.fireFuel <= 0 ? 'crimson' : 'gold',
      );
      this.recordBounty('secure_qqs', res.newlySecuredCount);
      if (!res.victory) {
        this.startMiniCelebration(res.newlySecuredIds);
      }
    } else if (res.remainingCarriedCount > 0 && !fromAutoStep) {
      // Capacity is full! If player has enough Stone, offer instant upgrade on E; else explain
      if (tier.upgradeStoneCost !== null && this.rules.stoneCount >= tier.upgradeStoneCost) {
        this.upgradeSanctuary();
        return;
      }
      this.setStatusBanner(
        ui.bannerCampFull(
          slotSummary.securedSurfaceCount,
          slotSummary.effectiveCapacity,
          tier.upgradeStoneCost ?? 3,
        ),
        'crimson',
      );
    } else if (!fromAutoStep && this.rules.fireFuel < 85 && this.rules.woodCount > 0) {
      this.stokeCampfire();
      return;
    } else if (!fromAutoStep && tier.upgradeStoneCost !== null && this.rules.stoneCount >= tier.upgradeStoneCost) {
      this.upgradeSanctuary();
      return;
    } else if (res.healed) {
      this.audio.playHeal();
      this.spawnBurst(0, 1.4, 0, 0xffc86b, 18, 3.6, 0.9, 1.1);
      this.setStatusBanner(ui.bannerCampHealed, 'gold');
    } else if (!fromAutoStep) {
      this.audio.playHeal();
      this.setStatusBanner(
        this.rules.fireFuel <= 0
          ? ui.bannerCampFireOutWarn
          : ui.bannerCampStatus(
              slotSummary.securedSurfaceCount,
              slotSummary.effectiveCapacity,
              Math.round(this.rules.fireFuel),
            ),
        this.rules.fireFuel <= 0 ? 'crimson' : 'gold',
      );
    }

    if (res.victory) {
      this.startSanctuaryParty();
      return;
    }
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private reclaimFromThief(): void {
    if (!this.thiefStolenQQ) return;
    const recovered = this.thiefStolenQQ;
    this.rules = reclaimStolenQQ(this.rules, recovered);
    this.thiefStolenQQ = null;
    this.thiefState = 'stunned';
    this.thiefStateTimer = 5.5;
    this.thiefRig.stolenOrb.visible = false;
    this.thiefRig.lootSack.scale.set(1.05, 1.15, 0.95);

    this.syncCompanionFollower();
    this.audio.playCaptureFanfare(recovered.rarity);
    this.hitstopTimer = 0.045;
    this.spawnBurst(
      this.thiefX,
      walkableHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber) + 1.0,
      this.thiefZ,
      _color.set(RARITY_META[recovered.rarity].color).getHex(),
      26,
      4.8,
      1.05,
      1.25,
    );
    this.setStatusBanner(
      getUi(this.language).bannerReclaimedBandit(recovered.name),
      'emerald',
    );
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private mountQQRuntime(
    qq: QQCreature,
    rng: SeededRNG,
    inCavernGroup = false,
  ): ActiveQQRuntime {
    const isSummitPerch =
      (qq.dna.archetype === 'qq_red_panda' || qq.dna.archetype === 'qq_crystal_bat') &&
      qq.hidePlacement === 'on_top';
    const propRig = buildHidingProp(qq, this.mats);
    propRig.root.position.set(qq.propPosition.x, qq.propPosition.y, qq.propPosition.z);
    propRig.root.rotation.y = qq.propRotationY;
    if (isSummitPerch) {
      // Summit-perched QQs (Red Panda & Cavern Crystal Bat) sit directly atop the tallest bouncy mushroom — hide duplicate prop mesh!
      propRig.root.visible = false;
    }
    const targetParent = inCavernGroup ? this.cavernGroup : this.worldGroup;
    targetParent.add(propRig.root);

    const qqRig = buildQQCreatureRig(qq, this.mats);
    qqRig.root.position.set(qq.qqPosition.x, qq.qqPosition.y, qq.qqPosition.z);
    if (qq.dna.archetype === 'qq_glow_gecko') {
      // Face out from behind the NE crystal boulder into the open cavern alcove clearing!
      qqRig.root.rotation.y = computeCreatureForwardYaw(-0.42, 0.91);
    } else if (inCavernGroup) {
      // Face warmly inward toward the central Crystal Pool & entrance hall rather than the cave wall
      qqRig.root.rotation.y = computeCreatureForwardYaw(
        -qq.qqPosition.x,
        6.0 - qq.qqPosition.z,
      );
    } else {
      qqRig.root.rotation.y = Math.atan2(-qq.qqPosition.x, -qq.qqPosition.z);
    }

    const startsVisible = qq.hidePlacement !== 'underneath';
    qqRig.bodyGroup.visible = startsVisible;
    qqRig.auraRing.visible = startsVisible;
    qqRig.shadowDisc.visible = startsVisible;

    targetParent.add(qqRig.root);

    if (qq.hidePlacement === 'on_top' && !isSummitPerch) {
      const targetColliders = inCavernGroup ? this.cavernColliders : this.solidColliders;
      targetColliders.push({
        x: qq.propPosition.x,
        z: qq.propPosition.z,
        r: qq.rarity === 'divine' ? 1.85 : 1.35,
        topY: qq.propPosition.y + (qq.propKind === 'stone_arch' ? 2.25 : 1.75),
      });
    }

    const rt: ActiveQQRuntime = {
      def: qq,
      propRig,
      qqRig,
      revealed: qq.hidePlacement === 'on_top',
      collected: false,
      propOpened: isSummitPerch,
      openProgress: isSummitPerch ? 1 : 0,
      chirpCooldown: rng.range(1.5, 4.5),
      hopPhase: rng.range(0, Math.PI * 2),
      beckonedDown: false,
      baseRootY: qq.qqPosition.y,
      reactTimer: 0,
      particleTimer: rng.range(0.05, 0.35),
      greetedOnce: false,
    };
    if (inCavernGroup) {
      this.cavernQQRuntimes.push(rt);
    } else {
      this.qqRuntimes.push(rt);
    }
    return rt;
  }

  /**
   * Procedurally synthesizes & spawns a fresh wild QQ into the live 3D valley,
   * using player resonance luck to weight rarity, appearance DNA, and ability potency.
   */
  public spawnWildQQ(): QQCreature {
    this.audio.unlock();
    const occupied: { x: number; z: number }[] = [
      ...this.layout.qqs.map((q) => ({ x: q.propPosition.x, z: q.propPosition.z })),
      ...this.layout.hazards.map((h) => ({ x: h.x, z: h.z })),
      ...this.layout.waystones.map((w) => ({ x: w.x, z: w.z })),
    ];
    const usedNames = new Set(this.getAllQQs().map((q) => q.name));
    const usedArchetypes = new Set(this.getAllQQs().map((q) => q.dna.archetype));
    const coords = findWildSpawnCoordinates(this.wildSpawnRng, occupied, {
      x: this.px,
      z: this.pz,
    });
    const luckBonus =
      this.rules.resonance.harmony + this.rules.resonance.curiosity + this.rules.resonance.valor;

    const qq = spawnProceduralQQ({
      rng: this.wildSpawnRng,
      seedNumber: this.layout.seedNumber,
      spawnIndex: this.layout.qqs.length,
      x: coords.x,
      z: coords.z,
      usedNames,
      excludeArchetypes: usedArchetypes,
      luckBonus,
      isWildSpawn: true,
    });

    this.layout.qqs.push(qq);
    if (!this.rules.unlockedRiddleIds.includes(qq.id)) {
      this.rules = {
        ...this.rules,
        unlockedRiddleIds: [...this.rules.unlockedRiddleIds, qq.id],
      };
    }

    const rt = this.mountQQRuntime(qq, this.wildSpawnRng);
    this.seekerTargetId = qq.id;
    this.spawnBurst(
      qq.propPosition.x,
      qq.propPosition.y + 1.2,
      qq.propPosition.z,
      _color.set(RARITY_META[qq.rarity].color).getHex(),
      24,
      4.2,
      1.1,
      1.25,
    );
    this.audio.playAbilityCast();
    this.audio.playSpatialQQChirp(
      rt.def.qqPosition.x,
      rt.def.qqPosition.y,
      rt.def.qqPosition.z,
      rt.def.rarity,
    );
    this.setStatusBanner(
      getUi(this.language).bannerWildQQSpawned(
        getLocalizedRarityLabel(qq.rarity, this.language),
        qq.name,
        getLocalizedQQAbility(qq, this.language).name,
      ),
      'gold',
    );
    this.onQQsChanged?.(this.getAllQQs());
    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return qq;
  }

  private syncCompanionFollower(): void {
    const slot0 = this.rules.equippedSlots[0];
    if (slot0 === this.companionId) return;
    if (this.companionRig) {
      this.companionRig.root.parent?.remove(this.companionRig.root);
      this.companionRig = null;
    }
    this.companionId = slot0;
    if (!slot0) return;

    const qq = this.findQQById(slot0);
    if (!qq) return;
    const rig = buildQQCreatureRig(qq, this.mats);
    applyQQAccessoryToRig(rig, qq.dna.archetype, this.rules.equippedQQAccessories?.[slot0] ?? null);
    rig.root.scale.setScalar(0.76);
    rig.auraRing.visible = false;
    rig.beaconBeam.visible = false;
    rig.root.position.set(this.px + 1.1, this.py + 0.5, this.pz + 0.6);
    (this.inCavern ? this.cavernGroup : this.worldGroup).add(rig.root);
    this.companionRig = rig;
  }

  // --- Public Game Lifecycle Controls ---

  private clearTransientInputs(): void {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchSprinting = false;
    this.activeCanvasPointers.clear();
    this.lastPinchDist = null;
  }

  public setTouchMove(x: number, z: number): void {
    if (
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative
    ) {
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
      return;
    }
    this.audio.unlock();
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveZ = Math.max(-1, Math.min(1, z));
    if (this.windowPeekActive && Math.hypot(this.touchMoveX, this.touchMoveZ) > 0.2) {
      this.setWindowPeek(false);
    }
  }

  public setTouchSprint(active: boolean): void {
    if (active) this.audio.unlock();
    this.touchSprinting =
      active &&
      this.phase === 'playing' &&
      !this.satchelOpen &&
      !this.oasisShopOpen &&
      !this.pippinShopOpen &&
      !this.styleModalOpen &&
      !this.bountiesModalOpen &&
      !this.activeNarrative;
  }

  public triggerJump(): void {
    if (
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative
    )
      return;
    if (this.windowPeekActive) this.setWindowPeek(false);
    this.audio.unlock();
    this.jumpBufferTimer = 0.14;
  }

  public releaseJump(): void {
    if (this.vy > 2.2) {
      this.vy *= 0.48;
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.clearTransientInputs();
    this.satchelOpen = false;
    this.oasisShopOpen = false;
    this.pippinShopOpen = false;
    this.styleModalOpen = false;
    this.bountiesModalOpen = false;
    this.localEmoteId = null;
    this.activeNarrative = null;
    if (this.phase === 'gameover') {
      this.buildWorld(this.layout.seed);
    }
    // Snap camera immediately behind player facing the Sanctuary Campfire & Lantern Arch
    this.camYaw = 0;
    this.camPitch = 0.32;
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;
    this.camera.position.set(
      this.px + Math.sin(this.camYaw) * horizDist,
      this.py + vertOffset,
      this.pz + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.px, this.py + 1.4, this.pz - 1.5);
    this.syncBodyState('playing');
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0;
    this.trophyAlmanac = recordSeedVisitedInAlmanac(
      this.trophyAlmanac,
      this.layout.seed,
      this.layout.qqs.length,
    );
    persistTrophyAlmanac(this.trophyAlmanac);
    this.autoSaveAccumSec = 0;
    this.saveCurrentRun();
    this.pushHudSnapshot(true);
  }

  public getTrophyAlmanac(): TrophyAlmanacData {
    return this.trophyAlmanac;
  }

  public toggleFavoriteSeed(seed: string): TrophyAlmanacData {
    this.trophyAlmanac = toggleFavoriteSeedInAlmanac(
      this.trophyAlmanac,
      seed,
      this.layout?.qqs.length ?? 17,
    );
    persistTrophyAlmanac(this.trophyAlmanac);
    return this.trophyAlmanac;
  }

  public playSeedFromHistory(seed: string, autoEnter = true): void {
    if (this.coopRole !== 'solo') {
      this.coopNet.close();
      this.coopRole = 'solo';
      this.coopPreviewMode = false;
      this.coopStatus = 'idle';
      this.coopRoomCode = '';
    }
    this.regenerateSeed(seed, autoEnter);
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    savePreferredGameMode(mode);
    if (mode === 'cozy') {
      this.rules = { ...this.rules, fireFuel: MAX_FIRE_FUEL };
      if (this.thiefRig) this.thiefRig.root.visible = false;
    } else if (this.thiefRig) {
      this.thiefRig.root.visible = true;
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public getGameMode(): GameMode {
    return this.gameMode;
  }

  public saveCurrentRun(): boolean {
    if (
      this.coopRole === 'guest' ||
      this.coopPreviewMode ||
      this.phase === 'title' ||
      this.rules.hearts <= 0 ||
      !this.layout
    ) {
      return false;
    }
    const openedPropIds: string[] = [];
    const beckonedQQIds: string[] = [];
    for (const rt of this.getAllQQRuntimes()) {
      if (rt.propOpened) openedPropIds.push(rt.def.id);
      if (rt.beckonedDown) beckonedQQIds.push(rt.def.id);
    }
    const data: SavedRunData = {
      version: 1,
      savedAtMs: Date.now(),
      seed: this.layout.seed,
      gameMode: this.gameMode,
      timeOfDay: this.timeOfDay,
      elapsedSec: this.elapsedSec,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.playerYaw,
      rules: {
        ...this.rules,
        collectedIds: [...this.rules.collectedIds],
        carryingIds: [...this.rules.carryingIds],
        securedIds: [...this.rules.securedIds],
        jailedIds: [...this.rules.jailedIds],
        droppedQQs: this.rules.droppedQQs.map((d) => ({ ...d })),
        revealedIds: [...this.rules.revealedIds],
        equippedSlots: [...this.rules.equippedSlots],
        slotCooldowns: [...this.rules.slotCooldowns],
        activeBuffs: { ...this.rules.activeBuffs },
        resonance: { ...this.rules.resonance },
        unlockedRiddleIds: [...this.rules.unlockedRiddleIds],
        triggeredEvents: [...this.rules.triggeredEvents],
        chosenChoices: [...this.rules.chosenChoices],
        collectedWildflowers: [...this.rules.collectedWildflowers],
        completedCottageQuests: [...this.rules.completedCottageQuests],
        installedArtDecoIds: [...this.rules.installedArtDecoIds],
        shopInventory: cloneShopInventoryState(this.rules.shopInventory),
        sideQuests: {
          quests: Object.fromEntries(
            Object.entries(this.rules.sideQuests.quests).map(([id, q]) => [
              id,
              { ...q, counts: { ...q.counts } },
            ]),
          ),
        },
        collectedSunfireDateIds: [...this.rules.collectedSunfireDateIds],
        oasisLanternInstalled: Boolean(this.rules.oasisLanternInstalled),
        collectedFrostberryIds: [...this.rules.collectedFrostberryIds],
        hasPolarBearScoop: Boolean(this.rules.hasPolarBearScoop),
        iceFountainInstalled: Boolean(this.rules.iceFountainInstalled),
        guardianStyle: { ...this.rules.guardianStyle },
        p2GuardianStyle: { ...this.rules.p2GuardianStyle },
      },
      openedPropIds,
      beckonedQQIds,
      resources: this.resourceRuntimes.map((r) => ({
        id: r.def.id,
        collected: r.collected,
        buried: r.buried,
      })),
      fieldShrineCooldowns: this.fieldShrines.map((s) => Math.max(0, s.cooldownRemaining)),
      partyActive: this.partyActive,
      totalQQs: this.layout.qqs.length,
      inCavern: this.inCavern,
      cavernVisited: this.cavernVisited,
    };
    this.lastAutoSaveMs = performance.now();
    return persistSavedRun(data);
  }

  public resumeSavedRun(): boolean {
    const save = loadSavedRun();
    if (!save) return false;

    this.audio.unlock();
    this.clearTransientInputs();
    this.satchelOpen = false;
    this.oasisShopOpen = false;
    this.pippinShopOpen = false;
    this.styleModalOpen = false;
    this.bountiesModalOpen = false;
    this.localEmoteId = null;
    this.activeNarrative = null;
    this.cancelCoopSetup();

    this.gameMode = save.gameMode;
    savePreferredGameMode(save.gameMode);
    this.timeOfDay = save.timeOfDay;
    this.applyAtmosphere(save.timeOfDay);

    this.buildWorld(save.seed);

    // Merge saved rules cleanly over fresh defaults & filter IDs against this seed's layout (surface + Prism Grotto!)
    const baseRules = createInitialRulesState(this.layout.qqs);
    const validQQIds = new Set(this.getAllQQs().map((q) => q.id));
    const clampIds = (ids: readonly string[] | undefined) =>
      Array.isArray(ids) ? ids.filter((id) => validQQIds.has(id)) : [];
    const savedR = save.rules;

    this.rules = {
      ...baseRules,
      ...savedR,
      hearts: Math.max(1, Math.min(baseRules.maxHearts, savedR.hearts ?? baseRules.hearts)),
      fireFuel:
        this.gameMode === 'cozy'
          ? MAX_FIRE_FUEL
          : Math.max(0, Math.min(MAX_FIRE_FUEL, savedR.fireFuel ?? MAX_FIRE_FUEL)),
      collectedIds: clampIds(savedR.collectedIds),
      carryingIds: clampIds(savedR.carryingIds),
      securedIds: clampIds(savedR.securedIds),
      jailedIds: this.gameMode === 'cozy' ? [] : clampIds(savedR.jailedIds),
      droppedQQs:
        this.gameMode === 'cozy' || !Array.isArray(savedR.droppedQQs)
          ? []
          : savedR.droppedQQs.filter((d) => validQQIds.has(d.qqId)).map((d) => ({ ...d })),
      revealedIds: clampIds(savedR.revealedIds),
      equippedSlots: [
        savedR.equippedSlots?.[0] && validQQIds.has(savedR.equippedSlots[0])
          ? savedR.equippedSlots[0]
          : null,
        savedR.equippedSlots?.[1] && validQQIds.has(savedR.equippedSlots[1])
          ? savedR.equippedSlots[1]
          : null,
        savedR.equippedSlots?.[2] && validQQIds.has(savedR.equippedSlots[2])
          ? savedR.equippedSlots[2]
          : null,
      ],
      slotCooldowns: [
        Math.max(0, savedR.slotCooldowns?.[0] ?? 0),
        Math.max(0, savedR.slotCooldowns?.[1] ?? 0),
        Math.max(0, savedR.slotCooldowns?.[2] ?? 0),
      ],
      activeBuffs: { ...baseRules.activeBuffs, ...(savedR.activeBuffs ?? {}) },
      resonance: { ...baseRules.resonance, ...(savedR.resonance ?? {}) },
      unlockedRiddleIds:
        Array.isArray(savedR.unlockedRiddleIds) && savedR.unlockedRiddleIds.length > 0
          ? clampIds(savedR.unlockedRiddleIds)
          : baseRules.unlockedRiddleIds,
      triggeredEvents: Array.isArray(savedR.triggeredEvents) ? [...savedR.triggeredEvents] : [],
      chosenChoices: Array.isArray(savedR.chosenChoices) ? [...savedR.chosenChoices] : [],
      collectedWildflowers: Array.isArray(savedR.collectedWildflowers)
        ? [...savedR.collectedWildflowers]
        : [],
      completedCottageQuests: Array.isArray(savedR.completedCottageQuests)
        ? [...savedR.completedCottageQuests]
        : [],
      installedArtDecoIds: Array.isArray(savedR.installedArtDecoIds)
        ? [...savedR.installedArtDecoIds]
        : [],
      shopInventory: savedR.shopInventory
        ? cloneShopInventoryState(savedR.shopInventory)
        : baseRules.shopInventory,
      sideQuests:
        savedR.sideQuests && savedR.sideQuests.quests
          ? {
              quests: {
                ...baseRules.sideQuests.quests,
                ...Object.fromEntries(
                  Object.entries(savedR.sideQuests.quests).map(([id, q]) => [
                    id,
                    { ...q, counts: { ...(q.counts ?? {}) } },
                  ]),
                ),
              },
            }
          : baseRules.sideQuests,
      collectedSunfireDateIds: Array.isArray(savedR.collectedSunfireDateIds)
        ? [...savedR.collectedSunfireDateIds]
        : [],
      oasisLanternInstalled: Boolean(savedR.oasisLanternInstalled),
      collectedFrostberryIds: Array.isArray(savedR.collectedFrostberryIds)
        ? [...savedR.collectedFrostberryIds]
        : [],
      hasPolarBearScoop: Boolean(savedR.hasPolarBearScoop),
      iceFountainInstalled: Boolean(savedR.iceFountainInstalled),
      guardianStyle: sanitizeGuardianStyle(
        savedR.guardianStyle,
        savedR.shopInventory?.ownedItemIds ?? [],
        'p1',
      ),
      p2GuardianStyle: sanitizeGuardianStyle(
        savedR.p2GuardianStyle,
        savedR.shopInventory?.ownedItemIds ?? [],
        'p2',
      ),
      equippedQQAccessories: sanitizeQQAccessories(
        savedR.equippedQQAccessories,
        savedR.shopInventory?.ownedItemIds ?? [],
      ),
      dailyBounties: (() => {
        const todayKey = getLocalDayKey();
        const stored = loadDailyBountyBoard(todayKey);
        if (!savedR.dailyBounties) return stored;
        const fromSave = parseDailyBountyBoard(savedR.dailyBounties, todayKey);
        if (fromSave.dayKey !== stored.dayKey) return stored;
        const mergedBounties = stored.bounties.map((b) => {
          const match = fromSave.bounties.find((s) => s.id === b.id);
          if (!match) return b;
          return {
            ...b,
            progress: Math.max(b.progress, match.progress),
            claimed: b.claimed || match.claimed,
          };
        });
        return {
          ...stored,
          bounties: mergedBounties,
          streakCount: Math.max(stored.streakCount, fromSave.streakCount),
          lastCompletedDayKey: stored.lastCompletedDayKey ?? fromSave.lastCompletedDayKey,
          allThreeBonusClaimed: stored.allThreeBonusClaimed || fromSave.allThreeBonusClaimed,
        };
      })(),
    };
    this.elapsedSec = save.elapsedSec;

    // Restore wild QQs, props, resources, wildflowers, field shrines, and Sanctuary props
    const collectedSet = new Set(this.rules.collectedIds);
    const openedSet = new Set(save.openedPropIds);
    const revealedSet = new Set(this.rules.revealedIds);
    const beckonedSet = new Set(save.beckonedQQIds);
    for (const rt of this.getAllQQRuntimes()) {
      const isCol = collectedSet.has(rt.def.id);
      rt.collected = isCol;
      rt.qqRig.root.visible = !isCol;
      if (openedSet.has(rt.def.id)) rt.propOpened = true;
      if (beckonedSet.has(rt.def.id)) rt.beckonedDown = true;
      if (revealedSet.has(rt.def.id) || rt.propOpened) {
        rt.revealed = true;
        if (!isCol) {
          rt.qqRig.bodyGroup.visible = true;
          rt.qqRig.auraRing.visible = true;
          rt.qqRig.shadowDisc.visible = true;
        }
      }
    }

    const resMap = new Map(save.resources.map((r) => [r.id, r]));
    for (const node of this.resourceRuntimes) {
      const s = resMap.get(node.def.id);
      if (!s) continue;
      node.collected = s.collected;
      node.buried = this.gameMode === 'cozy' ? false : s.buried;
      node.root.visible = !s.collected;
      node.intactGroup.visible = !node.buried;
      node.buriedMound.visible = node.buried;
    }

    const wfSet = new Set(this.rules.collectedWildflowers);
    const completedSet = new Set(this.rules.completedCottageQuests);
    for (const wf of this.wildflowerRuntimes) {
      const usedOrHeld =
        wfSet.has(wf.kind) ||
        (wf.kind === 'moonpetal_lily' && completedSet.has('puffer_apothecary')) ||
        (wf.kind === 'sunbell_blossom' && completedSet.has('cat_conservatory'));
      wf.collected = usedOrHeld;
      wf.rig.root.visible = !usedOrHeld;
    }

    for (let i = 0; i < this.fieldShrines.length && i < save.fieldShrineCooldowns.length; i++) {
      const sh = this.fieldShrines[i];
      const cd = Math.max(0, save.fieldShrineCooldowns[i] ?? 0);
      sh.cooldownRemaining = cd;
      sh.rig.setCharged(cd <= 0);
    }

    if (this.otterCottageRig && this.rules.otterFeastCompleted) {
      this.otterCottageRig.setSalmonFeastServed(true);
    }
    this.syncSanctuaryUpgradePillars();
    this.sanctuaryArtDecoRig?.setInstalled(this.rules.installedArtDecoIds);
    this.sanctuaryArtDecoRig?.setOasisLanternInstalled(this.rules.oasisLanternInstalled);
    this.sanctuaryArtDecoRig?.setIceFountainInstalled(this.rules.iceFountainInstalled);
    this.sanctuaryArtDecoRig?.setSanctuaryTheme(this.rules.shopInventory.equippedSanctuaryThemeId);
    this.sunspireRig?.setCollectedDates(this.rules.collectedSunfireDateIds);
    this.frostglenRig?.setCollectedBerries(this.rules.collectedFrostberryIds);
    this.syncGuardianStylesToRigs();
    this.syncDroppedQQs();
    this.syncJailedQQs();
    this.syncCampfireSecuredQQs();
    this.syncCompanionFollower();
    this.syncQQAccessoriesToRigs();

    // Restore player pose safely inside playable bounds (overworld or Prism Grotto cavern!)
    this.cavernVisited = Boolean(save.cavernVisited || save.inCavern);
    if (save.inCavern && !save.partyActive) {
      this.enterPrismGrotto(true);
      const maxCavernR = CAVERN_PLAYABLE_RADIUS - 1.5;
      const distR = Math.hypot(save.playerX, save.playerZ);
      const clampScale = distR > maxCavernR && distR > 0 ? maxCavernR / distR : 1;
      this.px = save.playerX * clampScale;
      this.pz = save.playerZ * clampScale;
      this.py = cavernFloorHeightAt(this.px, this.pz);
      this.playerYaw = save.playerYaw;
      this.camYaw = save.playerYaw;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.wasInWater = getCavernWaterAt(this.px, this.py, this.pz).inWater;
    } else {
      const maxR = PLAYABLE_RADIUS - 3;
      const distR = Math.hypot(save.playerX, save.playerZ);
      const clampScale = distR > maxR && distR > 0 ? maxR / distR : 1;
      this.px = save.playerX * clampScale;
      this.pz = save.playerZ * clampScale;
      this.py = walkableHeightAt(this.px, this.pz, this.layout.seedNumber);
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.playerYaw = save.playerYaw;
      this.camYaw = save.playerYaw;
      this.camPitch = 0.32;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    }
    this.waterSplashCooldown = 0;

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;
    this.camera.position.set(
      this.px + Math.sin(this.camYaw) * horizDist,
      this.py + vertOffset,
      this.pz + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.px, this.py + 1.4, this.pz);

    this.trophyAlmanac = recordSeedVisitedInAlmanac(
      this.trophyAlmanac,
      this.layout.seed,
      this.layout.qqs.length,
    );
    persistTrophyAlmanac(this.trophyAlmanac);

    const savedSlots = getSanctuarySlotSummary(this.rules, this.getAllQQs());
    if (save.partyActive || savedSlots.allSurfaceSecured) {
      this.startSanctuaryParty(false);
    } else {
      this.syncBodyState('playing');
      this.evaluateProximityPrompts();
      this.pushHudSnapshot(true);
    }
    this.autoSaveAccumSec = 0;
    return true;
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.saveCurrentRun();
    this.clearTransientInputs();
    this.syncBodyState('paused');
    this.pushHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.clearTransientInputs();
    this.syncBodyState('playing');
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.saveCurrentRun();
    }
    if (this.coopRole !== 'solo') {
      this.coopNet.close();
      this.coopRole = 'solo';
      this.coopStatus = 'idle';
      this.coopRoomCode = null;
      this.coopPeerConnected = false;
      this.coopError = null;
      this.coopPreviewMode = false;
    }
    this.clearTransientInputs();
    this.satchelOpen = false;
    this.oasisShopOpen = false;
    this.pippinShopOpen = false;
    this.styleModalOpen = false;
    this.bountiesModalOpen = false;
    this.localEmoteId = null;
    this.activeNarrative = null;
    this.buildWorld(this.layout.seed);
    this.syncBodyState('title');
    this.pushHudSnapshot(true);
  }

  public regenerateSeed(newSeed: string, autoEnter = false): void {
    this.clearTransientInputs();
    this.satchelOpen = false;
    this.oasisShopOpen = false;
    this.pippinShopOpen = false;
    this.styleModalOpen = false;
    this.bountiesModalOpen = false;
    this.localEmoteId = null;
    this.activeNarrative = null;
    this.buildWorld(newSeed);
    if (autoEnter) {
      this.startGame();
    } else {
      this.syncBodyState(this.phase === 'title' ? 'title' : 'playing');
      this.pushHudSnapshot(true);
    }
  }

  public setSatchelOpen(open: boolean): void {
    this.satchelOpen = open;
    if (open) {
      this.oasisShopOpen = false;
      this.pippinShopOpen = false;
      this.styleModalOpen = false;
      this.bountiesModalOpen = false;
      this.clearTransientInputs();
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setOasisShopOpen(open: boolean): void {
    this.oasisShopOpen = open;
    if (open) {
      this.satchelOpen = false;
      this.pippinShopOpen = false;
      this.styleModalOpen = false;
      this.bountiesModalOpen = false;
      if (this.windowPeekActive) this.setWindowPeek(false);
      this.clearTransientInputs();
      if (this.sunspireRig) {
        this.sunspireRig.merchant.celebrateTimer = 2.2;
      }
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setPippinShopOpen(open: boolean): void {
    this.pippinShopOpen = open;
    if (open) {
      this.satchelOpen = false;
      this.oasisShopOpen = false;
      this.styleModalOpen = false;
      this.bountiesModalOpen = false;
      if (this.windowPeekActive) this.setWindowPeek(false);
      this.clearTransientInputs();
      if (this.frostglenRig) {
        this.frostglenRig.penguin.celebrateTimer = 2.2;
      }
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setStyleModalOpen(open: boolean): void {
    this.styleModalOpen = open;
    if (open) {
      this.satchelOpen = false;
      this.oasisShopOpen = false;
      this.pippinShopOpen = false;
      this.bountiesModalOpen = false;
      if (this.windowPeekActive) this.setWindowPeek(false);
      this.clearTransientInputs();
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setBountiesModalOpen(open: boolean): void {
    this.bountiesModalOpen = open;
    if (open) {
      if (this.coopRole !== 'guest') {
        const refreshed = refreshDailyBountyBoardForDay(this.rules.dailyBounties, getLocalDayKey());
        if (refreshed !== this.rules.dailyBounties) {
          this.rules = { ...this.rules, dailyBounties: refreshed };
          saveDailyBountyBoard(refreshed);
        }
      }
      this.satchelOpen = false;
      this.oasisShopOpen = false;
      this.pippinShopOpen = false;
      this.styleModalOpen = false;
      if (this.windowPeekActive) this.setWindowPeek(false);
      this.clearTransientInputs();
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private syncQQAccessoriesToRigs(): void {
    const equipped = this.rules.equippedQQAccessories ?? {};
    if (this.companionRig && this.companionId) {
      const qq = this.findQQById(this.companionId);
      if (qq) {
        applyQQAccessoryToRig(this.companionRig, qq.dna.archetype, equipped[this.companionId] ?? null);
      }
    }
    for (let i = 0; i < this.campSecuredRigs.length; i++) {
      const c = this.campSecuredRigs[i];
      applyQQAccessoryToRig(c.rig, c.qq.dna.archetype, equipped[c.id] ?? null);
    }
    for (let i = 0; i < this.droppedQQRigs.length; i++) {
      const d = this.droppedQQRigs[i];
      const qq = this.findQQById(d.id);
      if (qq) {
        applyQQAccessoryToRig(d.rig, qq.dna.archetype, equipped[d.id] ?? null);
      }
    }
    for (let i = 0; i < this.jailedQQRigs.length; i++) {
      const j = this.jailedQQRigs[i];
      const qq = this.findQQById(j.id);
      if (qq) {
        applyQQAccessoryToRig(j.rig, qq.dna.archetype, equipped[j.id] ?? null);
      }
    }
  }

  public equipQQAccessory(qqId: string, accessoryId: string | null): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'equipQQAccessory', qqId, accessoryId });
      return;
    }
    const res = equipQQAccessoryInState(this.rules, qqId, accessoryId);
    if (!res.changed) return;
    this.rules = res.state;
    this.syncQQAccessoriesToRigs();
    this.audio.playAbilityCast();
    const qq = this.findQQById(qqId);
    const preset = getQQAccessoryPreset(accessoryId);
    if (qq && this.companionId === qqId && this.companionRig) {
      const p = this.companionRig.root.position;
      this.spawnBurst(p.x, p.y + 0.9, p.z, preset?.primaryHex ?? 0xfde047, 16, 3.6, 0.85, 0.95);
    } else {
      this.spawnBurst(this.px, this.py + 1.4, this.pz, preset?.primaryHex ?? 0xfde047, 14, 3.4, 0.8, 0.95);
    }
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private recordBounty(kind: DailyBountyKind, amount = 1): void {
    if (this.coopRole === 'guest') return;
    const todayKey = getLocalDayKey();
    let board = this.rules.dailyBounties;
    const refreshed = refreshDailyBountyBoardForDay(board, todayKey);
    if (refreshed !== board) {
      board = refreshed;
      this.rules = { ...this.rules, dailyBounties: board };
    }
    const res = recordDailyBountyEventInState(this.rules, kind, amount);
    if (!res.changed) return;
    this.rules = res.state;
    saveDailyBountyBoard(this.rules.dailyBounties);
    if (res.newlyCompletedIds.length > 0) {
      const msg = getUi(this.language).bannerBountyReady;
      this.setStatusBanner(msg, 'gold');
      this.audio.playAbilityCast();
      if (this.coopRole === 'host' && this.coopPeerConnected) {
        this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
      }
    }
  }

  public claimDailyBounty(bountyId: string): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'claimDailyBounty', bountyId });
      return;
    }
    const res = claimDailyBountyInState(this.rules, bountyId);
    if (!res.claimed) return;
    this.rules = res.state;
    saveDailyBountyBoard(this.rules.dailyBounties);
    this.audio.playCaptureFanfare(res.allThreeBonusTriggered ? 'legendary' : 'rare');
    this.spawnBurst(this.px, this.py + 1.6, this.pz, 0x67e8f9, 20, 4.4, 0.95, 1.1);
    this.spawnBurst(this.px, this.py + 1.8, this.pz, 0xfde047, 16, 4.0, 0.9, 1.05);
    const ui = getUi(this.language);
    const msg = res.allThreeBonusTriggered
      ? ui.bannerBountyAllClaimed(
          res.pearlsAwarded,
          res.tokensAwarded,
          this.rules.dailyBounties.streakCount,
        )
      : ui.bannerBountyClaimed(res.pearlsAwarded, res.tokensAwarded);
    this.setStatusBanner(msg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'collect' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public async exportGlbAsset(targetId: GlbExportTargetId): Promise<GlbExportResult> {
    const def = GLB_EXPORT_TARGETS.find((t) => t.id === targetId);
    const filename = def?.filename ?? `${targetId}.glb`;
    let target: THREE.Object3D | THREE.Object3D[] | null = null;
    switch (targetId) {
      case 'guardian_p1':
        target = this.playerRig?.root ?? null;
        break;
      case 'bandit_qq':
        target = this.thiefRig?.root ?? null;
        break;
      case 'sanctuary_rewards':
        target = this.sanctuaryArtDecoRig?.root ?? null;
        break;
      case 'bandit_hideout':
        target = this.banditJailRig?.root ?? null;
        break;
      case 'prism_grotto':
        target = this.prismGrottoRig?.root ?? null;
        break;
      case 'secret_cavern_qqs':
        target = this.cavernQQRuntimes.map((r) => r.qqRig.root);
        break;
      case 'otter_cottage':
        target = this.otterCottageRig?.root ?? null;
        break;
      case 'waterfall_cove':
        target = this.rainbowWaterfallCoveRig?.root ?? null;
        break;
      case 'frostglen_biome':
        target = this.frostglenRig?.root ?? null;
        break;
      case 'sunspire_biome':
        target = this.sunspireRig?.root ?? null;
        break;
    }
    if (!target || (Array.isArray(target) && target.length === 0)) {
      return { ok: false, filename, bytes: 0, error: 'Asset not mounted in scene.' };
    }
    return exportObjectToGlb(target, filename);
  }

  private syncGuardianStylesToRigs(): void {
    if (!this.playerRig) return;
    if (this.coopRole === 'guest') {
      this.playerRig.applyStyle(this.rules.p2GuardianStyle);
      this.remotePlayerRig?.applyStyle(this.rules.guardianStyle);
    } else {
      this.playerRig.applyStyle(this.rules.guardianStyle);
      this.remotePlayerRig?.applyStyle(this.rules.p2GuardianStyle);
    }
  }

  public triggerEmote(emoteId: GuardianEmoteId): void {
    if (
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative
    ) {
      return;
    }
    this.audio.unlock();
    const def = getGuardianEmote(emoteId);
    // Tapping a loopable emote like Dance again stops it cleanly
    if (this.localEmoteId === emoteId && def.loopable) {
      this.localEmoteId = null;
      this.localEmoteElapsedSec = 0;
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    if (this.localEmoteCooldownSec > 0) return;

    this.localEmoteId = emoteId;
    this.localEmoteElapsedSec = 0;
    this.localEmoteCooldownSec = def.cooldownSec;
    this.lastEmoteSparkleSec = -1;

    this.spawnBurst(this.px, this.py + 1.55, this.pz, def.sparkleHex, 14, 3.6, 0.85, 1.05);
    this.audio.playAbilityCast();

    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'triggerEmote', emoteId });
    } else {
      this.recordBounty('perform_emote', 1);
      if (this.coopRole === 'host' && this.coopPeerConnected) {
        this.broadcastCoopEvent({ kind: 'emote', playerSlot: 'p1', emoteId });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'emote' });
        this.broadcastCoopSnapshotNow();
      }
    }

    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public claimFreePippinScoop(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'claimFreePippinScoop' });
      return;
    }
    const ui = getUi(this.language);
    if (this.penguinKioskCooldown > 0) {
      const secs = Math.ceil(this.penguinKioskCooldown);
      this.setStatusBanner(ui.bannerPenguinChilling(secs), 'azure');
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    const flavorIdx = this.penguinFlavorIndex++;
    const res = applyPenguinIceCreamTreat(this.rules, flavorIdx);
    this.rules = res.state;
    this.stamina = 100;
    this.activePotency.swift = Math.max(this.activePotency.swift, 1.25);
    this.penguinKioskCooldown = 25;
    if (this.frostglenRig) {
      this.frostglenRig.penguin.celebrateTimer = 2.6;
      const sp = this.frostglenRig.kioskServePoint;
      this.spawnBurst(sp.x, sp.y + 1.5, sp.z, 0x7fe5d8, 16, 4.2, 0.9, 1.1);
      this.spawnBurst(sp.x, sp.y + 1.65, sp.z, 0xff99b8, 12, 3.6, 0.85, 1.0);
    }
    this.audio.playAbilityCast();
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.setStatusBanner(
      ui.bannerPenguinServed(
        getLocalizedIceCreamFlavor(flavorIdx, this.language),
        res.healed,
      ),
      'azure',
    );
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public acceptPippinQuest(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'acceptPippinQuest' });
      return;
    }
    const next = acceptPippinQuestInState(this.rules, this.elapsedSec);
    if (next === this.rules) return;
    this.rules = next;
    if (this.frostglenRig) this.frostglenRig.penguin.celebrateTimer = 2.4;
    this.audio.playAbilityCast();
    const msg = getUi(this.language).bannerPippinQuestAccepted;
    this.setStatusBanner(msg, 'azure');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'azure' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public craftPolarBearScoop(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'craftPolarBearScoop' });
      return;
    }
    const res = craftPolarBearScoopInState(this.rules);
    if (!res.crafted) return;
    this.rules = res.state;
    if (this.frostglenRig) {
      this.frostglenRig.penguin.celebrateTimer = 3.2;
      const sp = this.frostglenRig.kioskServePoint;
      this.spawnBurst(sp.x, sp.y + 1.6, sp.z, 0x67e8f9, 20, 4.4, 0.95, 1.15);
      this.spawnBurst(sp.x, sp.y + 1.8, sp.z, 0xf9a8d4, 16, 3.8, 0.9, 1.1);
    }
    this.audio.playCaptureFanfare('rare');
    const msg = getUi(this.language).bannerPippinScoopCrafted;
    this.setStatusBanner(msg, 'azure');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'azure' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public deliverPolarBearScoop(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'deliverPolarBearScoop' });
      return;
    }
    const res = deliverPolarBearScoopInState(this.rules, this.elapsedSec);
    if (!res.completed) return;
    this.rules = res.state;
    this.sanctuaryArtDecoRig?.setIceFountainInstalled(true);
    this.spawnBurst(this.px, this.py + 1.8, this.pz, 0x67e8f9, 24, 4.8, 1.1, 1.25);
    this.spawnBurst(this.px, this.py + 2.0, this.pz, 0xf9a8d4, 18, 4.2, 1.0, 1.15);
    const sanctuaryY = groundHeightAt(0, 0, this.layout.seedNumber);
    this.spawnBurst(4.85, sanctuaryY + 3.2, -4.55, 0x7fe5f8, 28, 5.4, 1.3, 1.4);
    this.audio.playCaptureFanfare('legendary');
    const msg = getUi(this.language).bannerPippinQuestCompleted(
      res.sunTokensAwarded,
      res.starPearlsAwarded,
    );
    this.setStatusBanner(msg, 'azure');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'azure' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'celebrate' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private performCollectFrostberry(berryId: string, actorPrefix = ''): boolean {
    const res = collectFrostberryInState(this.rules, berryId);
    if (!res.collected) return false;
    this.rules = res.state;
    this.frostglenRig?.setCollectedBerries(this.rules.collectedFrostberryIds);
    const spot = FROSTGLEN_BERRY_SPOTS.find((s) => s.id === berryId);
    if (spot) {
      const by = groundHeightAt(spot.x, spot.z, this.layout.seedNumber);
      this.spawnBurst(spot.x, by + 1.1, spot.z, 0x67e8f9, 22, 4.2, 0.95, 1.15);
    }
    this.audio.playCaptureFanfare(res.allBerriesGathered ? 'rare' : 'uncommon');
    const baseMsg = getUi(this.language).bannerFrostberryFound(
      res.totalCollected,
      FROSTGLEN_BERRY_SPOTS.length,
    );
    const msg = actorPrefix ? `${actorPrefix}: ${baseMsg}` : baseMsg;
    this.setStatusBanner(msg, 'azure');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'azure' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'resource' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return true;
  }

  public acceptOasisQuest(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'acceptOasisQuest' });
      return;
    }
    const next = acceptOasisDatesQuestInState(this.rules, this.elapsedSec);
    if (next === this.rules) return;
    this.rules = next;
    if (this.sunspireRig) this.sunspireRig.merchant.celebrateTimer = 2.4;
    this.audio.playAbilityCast();
    const msg = getUi(this.language).bannerOasisQuestAccepted;
    this.setStatusBanner(msg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public completeOasisQuest(): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'completeOasisQuest' });
      return;
    }
    const res = completeOasisDatesQuestInState(this.rules, this.elapsedSec);
    if (!res.completed) return;
    this.rules = res.state;
    this.sanctuaryArtDecoRig?.setOasisLanternInstalled(true);
    if (this.sunspireRig) {
      this.sunspireRig.merchant.celebrateTimer = 4.2;
      const sp = this.sunspireRig.bazaarServePoint;
      this.spawnBurst(sp.x, sp.y + 1.8, sp.z, 0xfbbf24, 24, 4.8, 1.1, 1.25);
      this.spawnBurst(sp.x, sp.y + 2.1, sp.z, 0x2dd4bf, 18, 4.2, 1.0, 1.15);
    }
    const sanctuaryY = groundHeightAt(0, 0, this.layout.seedNumber);
    this.spawnBurst(7.6, sanctuaryY + 3.4, 1.8, 0xfde047, 24, 5.4, 1.25, 1.35);
    this.audio.playCaptureFanfare('legendary');
    const msg = getUi(this.language).bannerOasisQuestCompleted(
      res.sunTokensAwarded,
      res.starPearlsAwarded,
    );
    this.setStatusBanner(msg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'celebrate' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public purchaseShopItem(itemId: string, buyerSlotOverride?: GuardianPlayerSlot): void {
    this.audio.unlock();
    const targetSlot: GuardianPlayerSlot =
      buyerSlotOverride ?? (this.coopRole === 'guest' ? 'p2' : 'p1');
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'purchaseShopItem', itemId, slot: 'p2' });
      return;
    }
    const ui = getUi(this.language);
    const res = buyShopItemInState(this.rules, itemId, targetSlot);
    if (!res.purchased || !res.item) {
      if (res.reason === 'insufficient_funds' && res.missingAmount) {
        const def = getShopItemById(itemId);
        const curLabel =
          def?.currency === 'star_pearls' ? ui.starPearlsLabel : ui.sunTokensLabel;
        this.setStatusBanner(ui.bannerShopNotEnough(res.missingAmount, curLabel), 'crimson');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }
    this.rules = res.state;
    this.syncGuardianStylesToRigs();
    this.syncQQAccessoriesToRigs();
    this.sanctuaryArtDecoRig?.setSanctuaryTheme(this.rules.shopInventory.equippedSanctuaryThemeId);
    if (res.item.vendor === 'pippin_frost_scoops' && this.frostglenRig) {
      this.frostglenRig.penguin.celebrateTimer = 3.0;
      const sp = this.frostglenRig.kioskServePoint;
      this.spawnBurst(sp.x, sp.y + 1.6, sp.z, 0x7fe5d8, 20, 4.4, 0.95, 1.15);
    } else if (res.item.vendor === 'sanctuary_trader') {
      this.spawnBurst(this.px, this.py + 1.55, this.pz, 0xc084fc, 22, 4.4, 0.95, 1.15);
    } else if (this.sunspireRig) {
      this.sunspireRig.merchant.celebrateTimer = 3.0;
      const sp = this.sunspireRig.bazaarServePoint;
      this.spawnBurst(sp.x, sp.y + 1.6, sp.z, 0xfde047, 20, 4.4, 0.95, 1.15);
    }
    this.audio.playCaptureFanfare('rare');
    const copy = getLocalizedShopItemCopy(
      res.item.id,
      res.item.name,
      res.item.description,
      this.language,
    );
    const msg = ui.bannerShopBought(copy.name, res.item.vendor);
    this.setStatusBanner(msg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public equipGuardianStyle(
    partial: Partial<GuardianStyleSelection>,
    slotOverride?: GuardianPlayerSlot,
  ): void {
    this.audio.unlock();
    const targetSlot: GuardianPlayerSlot =
      slotOverride ?? (this.coopRole === 'guest' ? 'p2' : 'p1');
    if (this.coopRole === 'guest') {
      this.rules = equipGuardianCosmeticInState(this.rules, partial, 'p2');
      this.syncGuardianStylesToRigs();
      this.audio.playAbilityCast();
      this.sendCoopIntent({ kind: 'equipGuardianStyle', partial, slot: 'p2' });
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    this.rules = equipGuardianCosmeticInState(this.rules, partial, targetSlot);
    this.syncGuardianStylesToRigs();
    this.audio.playAbilityCast();
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public equipSanctuaryTheme(themeId: string | null): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'equipSanctuaryTheme', themeId });
      return;
    }
    this.rules = equipSanctuaryThemeInState(this.rules, themeId);
    this.sanctuaryArtDecoRig?.setSanctuaryTheme(this.rules.shopInventory.equippedSanctuaryThemeId);
    this.audio.playAbilityCast();
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public useShopTreat(itemId: string): void {
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'useShopTreat', itemId });
      return;
    }
    const ui = getUi(this.language);
    const def = getShopItemById(itemId);
    const res = useShopTreatInState(this.rules, itemId);
    if (!res.consumed || !def) return;
    this.rules = res.state;
    this.stamina = 100;
    if (res.effect?.kind === 'prismatic_luck' || res.effect?.kind === 'swift_paws') {
      this.activePotency.swift = Math.max(this.activePotency.swift, res.effect.potency);
    }
    if (res.effect?.kind === 'gale_leap') {
      this.activePotency.gale = Math.max(this.activePotency.gale, res.effect.potency);
    }
    if (res.launchFireworks > 0) {
      const colors = [0xfde047, 0x2dd4bf, 0xfb7185, 0xfbbf24];
      for (let i = 0; i < res.launchFireworks; i++) {
        const fx = this.px + (i - 1) * 4.2 + (Math.random() - 0.5) * 2.0;
        const fy = this.py + 7.4 + Math.random() * 2.8;
        const fz = this.pz + (Math.random() - 0.5) * 4.0;
        this.spawnBurst(fx, fy, fz, colors[i % colors.length], 28, 6.2, 1.35, 1.45);
        if (i === 0) this.audio.playFireworkPop(fx, fy, fz);
      }
      this.setStatusBanner(ui.bannerShopFireworks, 'gold');
      this.broadcastCoopEvent({ kind: 'banner', text: ui.bannerShopFireworks, tone: 'gold' });
      this.broadcastCoopEvent({ kind: 'fireworks' });
    } else {
      const copy = getLocalizedShopItemCopy(def.id, def.name, def.description, this.language);
      const msg = ui.bannerShopTreatUsed(copy.name);
      this.spawnBurst(this.px, this.py + 1.4, this.pz, 0xfde047, 20, 4.4, 0.95, 1.15);
      this.audio.playAbilityCast();
      this.setStatusBanner(msg, 'gold');
      this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    }
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private performCollectSunfireDate(dateId: string, actorPrefix = ''): boolean {
    const res = collectSunfireDateInState(this.rules, dateId);
    if (!res.collected) return false;
    this.rules = res.state;
    this.sunspireRig?.setCollectedDates(this.rules.collectedSunfireDateIds);
    const spot = SUNSPIRE_DATE_SPOTS.find((s) => s.id === dateId);
    if (spot) {
      const dy = groundHeightAt(spot.x, spot.z, this.layout.seedNumber);
      this.spawnBurst(spot.x, dy + 1.1, spot.z, 0xfbbf24, 22, 4.2, 0.95, 1.15);
    }
    this.audio.playCaptureFanfare(res.readyToTurnIn ? 'rare' : 'uncommon');
    const baseMsg = getUi(this.language).bannerSunfireDateFound(
      res.totalCollected,
      SUNSPIRE_DATE_SPOTS.length,
    );
    const msg = actorPrefix ? `${actorPrefix}: ${baseMsg}` : baseMsg;
    this.setStatusBanner(msg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'resource' });
    this.broadcastCoopSnapshotNow();
    this.saveCurrentRun();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return true;
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public toggleMusic(): void {
    this.audio.unlock();
    this.audio.setMusicEnabled(!this.audio.isMusicEnabled());
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public toggleWeatherAccents(): void {
    this.weatherAccentsEnabled = !this.weatherAccentsEnabled;
    saveWeatherAccentsEnabled(this.weatherAccentsEnabled);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public getMusicDebugState(): { enabled: boolean; mood: string; step: number; active: boolean } {
    return this.audio.getMusicState();
  }

  public getOtterCottageDebugInfo(): {
    transform: CottageTransform | null;
    windowGeom: WindowPeekGeometry | null;
    windowPeekActive: boolean;
    dinerCount: number;
    interiorVisible: boolean;
  } {
    return {
      transform: this.otterCottageTransform,
      windowGeom: this.otterCottageWindowGeom,
      windowPeekActive: this.windowPeekActive && this.activePeekCottageId === 'otter_family',
      dinerCount: this.otterCottageRig?.diners.length ?? 0,
      interiorVisible: this.otterCottageRig?.interiorGroup.visible ?? false,
    };
  }

  public getCottagesDebugInfo(): {
    cottages: {
      id: CottageId;
      name: string;
      transform: CottageTransform;
      windowGeom: WindowPeekGeometry;
      interiorVisible: boolean;
      lightVisible: boolean;
      completed: boolean;
      ready: boolean;
    }[];
    wildflowers: { id: string; kind: WildflowerKind; x: number; y: number; z: number; collected: boolean }[];
    installedArtDecoIds: string[];
    activePeekCottageId: CottageId | null;
    windowPeekActive: boolean;
  } {
    return {
      cottages: this.visibleCottages.map((c) => {
        const quest = getCottageQuest(c.id);
        return {
          id: c.id,
          name: c.name,
          transform: c.transform,
          windowGeom: c.windowGeom,
          interiorVisible: c.interiorGroup.visible,
          lightVisible: c.interiorLight.visible,
          completed: this.rules.completedCottageQuests.includes(c.id),
          ready: quest
            ? isCottageQuestReady(quest, {
                collectedWildflowers: this.rules.collectedWildflowers,
                collectedIds: this.rules.collectedIds,
                allQQs: this.getAllQQs(),
                completedCottageQuests: this.rules.completedCottageQuests,
              })
            : false,
        };
      }),
      wildflowers: this.wildflowerRuntimes.map((w) => ({
        id: w.id,
        kind: w.kind,
        x: w.x,
        y: w.y,
        z: w.z,
        collected: w.collected,
      })),
      installedArtDecoIds: [...this.rules.installedArtDecoIds],
      activePeekCottageId: this.activePeekCottageId,
      windowPeekActive: this.windowPeekActive,
    };
  }

  public getPerformanceDebugInfo(): {
    tier: PerformanceBudget['tier'];
    dpr: number;
    drawCalls: number;
    triangles: number;
    pointLightCount: number;
    shadowMapSize: number;
    visibleWildQQs: number;
    emaFrameMs: number;
  } {
    let pointLightCount = 0;
    this.scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight && obj.visible) {
        pointLightCount++;
      }
    });
    const visibleWildQQs = this.qqRuntimes.filter((rt) => !rt.collected && rt.qqRig.bodyGroup.visible).length;
    return {
      tier: this.perfBudget.tier,
      dpr: this.renderer.getPixelRatio(),
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      pointLightCount,
      shadowMapSize: this.perfBudget.shadowMapSize,
      visibleWildQQs,
      emaFrameMs: Math.round(this.adaptivePerf.getEmaFrameMs() * 10) / 10,
    };
  }

  private getActivePeekCottage() {
    if (!this.windowPeekActive || !this.activePeekCottageId) return null;
    return this.visibleCottages.find((c) => c.id === this.activePeekCottageId) ?? null;
  }

  private findNearbyWindowCottage() {
    for (const c of this.visibleCottages) {
      if (isPlayerNearCottageWindow(this.px, this.pz, c.windowGeom)) {
        return c;
      }
    }
    return null;
  }

  public setWindowPeek(active: boolean, cottageId?: CottageId): void {
    if (!active) {
      if (!this.windowPeekActive) return;
      this.windowPeekActive = false;
      this.activePeekCottageId = null;
      this.peekYawOffset = 0;
      this.peekPitchOffset = 0;
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }

    if (this.phase !== 'playing') return;
    const target =
      (cottageId ? this.visibleCottages.find((c) => c.id === cottageId) : null) ??
      this.findNearbyWindowCottage() ??
      this.visibleCottages[0] ??
      null;
    if (!target) return;

    this.windowPeekActive = true;
    this.activePeekCottageId = target.id;
    this.peekYawOffset = 0;
    this.peekPitchOffset = 0;

    this.clearTransientInputs();
    const geom = target.windowGeom;
    const standY = walkableHeightAt(geom.standPoint.x, geom.standPoint.z, this.layout.seedNumber);
    this.px = geom.standPoint.x;
    this.pz = geom.standPoint.z;
    this.py = standY;
    this.vx = 0;
    this.vz = 0;
    this.playerYaw = Math.atan2(
      -(geom.windowCenter.x - this.px),
      -(geom.windowCenter.z - this.pz),
    );
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0;
    this.audio.playOtterFamilyChatter(
      geom.tableTarget.x,
      geom.tableTarget.y,
      geom.tableTarget.z,
    );

    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public fulfillActiveCottageQuest(): boolean {
    if (this.phase !== 'playing') return false;
    const cottage = this.getActivePeekCottage() ?? this.findNearbyWindowCottage();
    if (!cottage) return false;
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'cottageInteract', cottageId: cottage.id });
      return true;
    }
    return this.performFulfillCottageQuest(cottage.id);
  }

  private performFulfillCottageQuest(cottageId: CottageId): boolean {
    const cottage = this.visibleCottages.find((c) => c.id === cottageId);
    if (!cottage) return false;

    // Special Otter Family Silver King Salmon Dinner Feast!
    if (cottage.id === 'otter_family') {
      const feast = completeOtterSalmonFeastInState(this.rules);
      if (!feast.completed) return false;
      this.rules = feast.state;
      cottage.celebrateTimer = 7.0;
      cottage.residentSubtitle = 'Feasting happily on your steaming Silver Salmon platter!';
      this.otterCottageRig?.setSalmonFeastServed(true);
      this.audio.playCaptureFanfare('legendary');
      this.audio.playOtterFamilyChatter(
        cottage.windowGeom.tableTarget.x,
        cottage.windowGeom.tableTarget.y,
        cottage.windowGeom.tableTarget.z,
      );
      this.spawnBurst(
        cottage.windowGeom.tableTarget.x,
        cottage.windowGeom.tableTarget.y + 0.35,
        cottage.windowGeom.tableTarget.z,
        0xfde047,
        28,
        4.2,
        1.0,
        1.2,
      );
      const feastMsg = getLocalizedCottageCopy('otter_family', this.language).completedMessage;
      this.setStatusBanner(feastMsg, 'gold');
      this.broadcastCoopEvent({ kind: 'banner', text: feastMsg, tone: 'gold' });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
      this.broadcastCoopSnapshotNow();
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return true;
    }

    const result = evaluateCompleteCottageQuest(cottage.id, {
      collectedWildflowers: this.rules.collectedWildflowers,
      collectedIds: this.rules.collectedIds,
      allQQs: this.getAllQQs(),
      completedCottageQuests: this.rules.completedCottageQuests,
      installedArtDecoIds: this.rules.installedArtDecoIds,
    });
    if (!result.completed || !result.quest || !result.rewardId) {
      return false;
    }

    const nextShop = awardCurrency(this.rules.shopInventory, 'sun_tokens', 25);
    const nextSideQuests = syncLegacyCottageQuestsIntoState(
      this.rules.sideQuests,
      result.nextCompletedQuests,
      this.rules.otterFeastCompleted,
    );
    this.rules = {
      ...this.rules,
      collectedWildflowers: result.nextWildflowers,
      completedCottageQuests: result.nextCompletedQuests,
      installedArtDecoIds: result.nextInstalledArtDecoIds,
      shopInventory: nextShop,
      sideQuests: nextSideQuests,
      score: this.rules.score + result.scoreDelta,
    };

    cottage.celebrateTimer = 4.5;
    this.sanctuaryArtDecoRig?.setInstalled(this.rules.installedArtDecoIds);
    this.audio.playCaptureFanfare('legendary');
    this.spawnBurst(
      cottage.windowGeom.tableTarget.x,
      cottage.windowGeom.tableTarget.y + 0.3,
      cottage.windowGeom.tableTarget.z,
      0xfbbf24,
      24,
      3.8,
      0.95,
      1.15,
    );
    const sanctuaryY = groundHeightAt(0, 0, this.layout.seedNumber);
    this.spawnBurst(0, sanctuaryY + 3.2, -3.5, 0xfde047, 28, 6.5, 1.35, 1.4);
    const completedMsg = getLocalizedCottageCopy(cottage.id, this.language).completedMessage;
    this.setStatusBanner(completedMsg, 'gold');
    this.broadcastCoopEvent({ kind: 'banner', text: completedMsg, tone: 'gold' });
    this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
    this.broadcastCoopSnapshotNow();
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return true;
  }

  public equipQQ(qqId: string, slotIndex: 0 | 1 | 2): void {
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'equipSlot', qqId, slotIndex });
      return;
    }
    this.rules = equipQQToSlot(this.rules, qqId, slotIndex);
    this.syncCompanionFollower();
    this.audio.playAbilityCast();
    this.broadcastCoopSnapshotNow();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public toggleParadeWhistle(): void {
    if (
      this.phase !== 'playing' ||
      this.activeNarrative ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen
    )
      return;
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'toggleParadeWhistle' });
      return;
    }
    this.performToggleParadeWhistle('');
  }

  private performToggleParadeWhistle(actorPrefix = ''): void {
    const ui = getUi(this.language);
    const res = toggleParadeWhistleInState(this.rules);
    if (!res.changed) {
      if (res.reason === 'no_secured_qqs' && !actorPrefix) {
        this.setStatusBanner(ui.bannerNeedSecureForParade, 'azure');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    this.rules = res.state;
    this.audio.playParadeWhistle(res.paradeActive);
    const activeParadeCount = this.getActiveParadeRigIds().length;
    if (res.paradeActive) {
      this.paradeTrail = [{ x: this.px, z: this.pz }];
      this.spawnBurst(this.px, this.py + 1.15, this.pz, 0xfde047, 18, 3.8, 0.85, 1.0);
    }
    const isP2 = Boolean(actorPrefix);
    const msg = res.paradeActive
      ? isP2
        ? ui.bannerP2ParadeCalled(activeParadeCount)
        : ui.bannerParadeCalled(activeParadeCount)
      : isP2
        ? ui.bannerP2ParadeHome
        : ui.bannerParadeHome;
    this.setStatusBanner(msg, res.paradeActive ? 'gold' : 'emerald');
    if (this.coopRole === 'host' && this.coopPeerConnected) {
      this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: res.paradeActive ? 'gold' : 'emerald' });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'whistle' });
      this.broadcastCoopSnapshotNow();
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private getActiveParadeRigIds(): string[] {
    if (!this.rules.paradeActive || this.partyActive) return [];
    const resting = this.campSecuredRigs.filter((c) => c.foragerState === 'resting');
    return resting.slice(0, 3).map((c) => c.id);
  }

  private performCatchSilverSalmon(actorPrefix = ''): boolean {
    const res = catchSilverSalmonInState(this.rules);
    if (!res.caught) return false;
    this.rules = res.state;
    this.recordBounty('catch_salmon', 1);
    const pose = sampleSilverSalmonPose(this.layout.seedNumber, this.elapsedSec);
    this.silverSalmonLeapPose = { ...pose };
    this.silverSalmonLeapTimer = 0;

    this.audio.playWaterSplash();
    this.spawnBurst(pose.x, WATER_LEVEL + 0.35, pose.z, 0x7dd3fc, 24, 4.6, 0.95, 1.1);
    this.spawnBurst(pose.x, WATER_LEVEL + 0.55, pose.z, 0xff8da6, 12, 3.8, 0.85, 0.95);
    const msg = getUi(this.language).bannerCaughtSalmon(Boolean(actorPrefix));
    this.setStatusBanner(msg, 'azure');
    if (this.coopRole === 'host' && this.coopPeerConnected) {
      this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'azure' });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'splash' });
      this.broadcastCoopSnapshotNow();
    }
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return true;
  }

  private startSanctuaryParty(recordVictory = true): void {
    if (this.partyActive) return;
    if (this.inCavern) {
      this.exitPrismGrotto(true);
    }
    this.partyActive = true;
    this.partyElapsedSec = 0;
    this.partyFireworkTimer = 0.4;
    this.partySpotlightIndex = 0;
    this.partySpotlightTimer = 3.2;
    this.activeNarrative = null;
    this.windowPeekActive = false;
    this.activePeekCottageId = null;

    // Reunite all surface QQs (+ any discovered Prism Grotto VIP guests!) safely at the Sanctuary dance floor!
    this.rules = gatherAllQQsForParty(this.rules, this.getAllQQs());
    if (recordVictory) {
      this.trophyAlmanac = recordRunCompletionInAlmanac(this.trophyAlmanac, {
        seed: this.layout.seed,
        elapsedSec: this.elapsedSec,
        score: this.rules.score,
        collectedCount: this.rules.collectedIds.length,
        totalQQs: this.layout.qqs.length,
      });
      persistTrophyAlmanac(this.trophyAlmanac);
    }
    for (const rt of this.qqRuntimes) {
      rt.collected = true;
      rt.qqRig.root.visible = false;
    }
    this.thiefStolenQQ = null;
    this.thiefRig.stolenOrb.visible = false;
    this.thiefState = 'prowling';
    this.thiefX = -26;
    this.thiefZ = -22;
    this.thiefRig.root.position.set(
      this.thiefX,
      groundHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber),
      this.thiefZ,
    );

    this.syncSanctuaryUpgradePillars();
    this.syncDroppedQQs();
    this.syncJailedQQs();
    this.syncCampfireSecuredQQs();
    this.syncCompanionFollower();
    this.syncQQAccessoriesToRigs();

    // Arrange all reunited QQs cleanly on the illuminated concentric dance floor rings!
    const danceSpots = computePartyDanceSpots(this.campSecuredRigs.length);
    const seedNum = this.layout.seedNumber;
    this.campSecuredRigs.forEach((c, idx) => {
      const spot = danceSpots[idx] ?? danceSpots[idx % danceSpots.length];
      if (!spot) return;
      if (c.carriedMesh) {
        c.rig.bodyGroup.remove(c.carriedMesh);
        c.carriedMesh = null;
      }
      c.foragerState = 'resting';
      c.targetResourceId = null;
      c.carryingKind = null;
      c.homeX = spot.x;
      c.homeZ = spot.z;
      c.homeY = groundHeightAt(spot.x, spot.z, seedNum) + 0.2;
      c.homeYaw = spot.facingYaw;
      c.curX = c.homeX;
      c.curY = c.homeY;
      c.curZ = c.homeZ;
      c.curYaw = c.homeYaw;
      c.rig.root.position.set(c.homeX, c.homeY, c.homeZ);
      c.rig.root.rotation.set(0, c.homeYaw, 0);
      c.rig.bodyGroup.rotation.set(0, 0, 0);
      c.rig.bodyGroup.scale.setScalar(c.rig.baseScale);
      c.rig.auraRing.visible = true;
      c.rig.beaconBeam.visible = false;
    });

    // Activate festive 3D Sanctuary Party lights, bunting, dance floor & celebration cake!
    this.sanctuaryPartyRig?.setActive(true);

    // Whisk player(s) right to the welcoming southern Sanctuary plaza facing the Grand Party!
    if (this.coopRole === 'host') {
      this.px = -1.45;
      this.pz = 11.2;
      if (this.remotePlayerRig && this.coopPeerConnected) {
        const p2y = groundHeightAt(1.45, 11.2, seedNum);
        this.remotePose = { x: 1.45, y: p2y, z: 11.2, yaw: 0, speed: 0, jumping: false };
        this.remoteTargetPose = { ...this.remotePose };
        this.remotePlayerRig.root.position.set(1.45, p2y, 11.2);
        this.remotePlayerRig.root.rotation.y = 0;
      }
    } else if (this.coopRole === 'guest') {
      this.px = 1.45;
      this.pz = 11.2;
    } else {
      this.px = 0;
      this.pz = 11.2;
    }
    this.py = groundHeightAt(this.px, this.pz, seedNum);
    this.vy = 0;
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camDist = this.coopRole !== 'solo' ? 10.2 : 9.0;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0;

    this.endRun = createEndRunSnapshot(
      'victory',
      this.rules,
      this.layout.qqs,
      this.elapsedSec,
      this.layout.seed,
    );
    this.recentCapture = null;
    this.syncBodyState('playing');
    this.audio.playCaptureFanfare('divine');
    this.launchPartyFireworks();
    this.setStatusBanner(
      getUi(this.language).bannerGrandParty(this.layout.qqs.length),
      'gold',
    );
    if (this.coopRole === 'host') {
      this.broadcastCoopEvent({ kind: 'party_start' });
      this.broadcastCoopSnapshotNow();
    }
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public launchPartyFireworks(fromRemote = false): void {
    if (this.coopRole === 'guest' && !fromRemote) {
      this.sendCoopIntent({ kind: 'launchFireworks' });
    }
    const fireworkColors = [0xfde047, 0xfb7185, 0x38bdf8, 0xe879f9, 0x34d399, 0xfbbf24];
    const groundY = groundHeightAt(0, 0, this.layout.seedNumber);
    for (let i = 0; i < 3; i++) {
      const fx = (i - 1) * 5.2 + (Math.random() - 0.5) * 2.4;
      const fy = groundY + 7.2 + Math.random() * 3.4;
      const fz = -4.8 + (Math.random() - 0.5) * 4.5;
      const col = fireworkColors[Math.floor(Math.random() * fireworkColors.length)];
      this.spawnBurst(fx, fy, fz, col, 26, 6.2, 1.35, 1.45);
      if (i === 1) {
        this.audio.playFireworkPop(fx, fy, fz);
      }
    }
    // Confetti sparkle shower right over the Sanctuary dance floor!
    const confettiCol = fireworkColors[Math.floor(Math.random() * fireworkColors.length)];
    this.spawnBurst(0, groundY + 4.4, -0.5, confettiCol, 22, 4.8, 1.4, 1.15);
    if (this.coopRole === 'host' && !fromRemote) {
      this.broadcastCoopEvent({ kind: 'fireworks' });
    }
  }

  public triggerEncoreDance(fromRemote = false): void {
    if (!this.partyActive) return;
    if (this.coopRole === 'guest' && !fromRemote) {
      this.sendCoopIntent({ kind: 'encoreDance' });
    }
    this.partyElapsedSec = 0;
    this.partySpotlightTimer = 3.6;
    if (this.campSecuredRigs.length > 0) {
      this.partySpotlightIndex = (this.partySpotlightIndex + 1) % this.campSecuredRigs.length;
    }
    this.audio.resetMusicStep();
    this.audio.playEncoreFanfare();
    this.launchPartyFireworks(true);

    const groundY = groundHeightAt(0, 0, this.layout.seedNumber);
    const encoreColors = [0xfde047, 0xf9a8d4, 0x38bdf8, 0x34d399];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      this.spawnBurst(
        Math.cos(ang) * 4.8,
        groundY + 2.6,
        Math.sin(ang) * 4.8,
        encoreColors[i],
        18,
        5.2,
        1.35,
        1.25,
      );
    }
    this.setStatusBanner(
      getUi(this.language).bannerEncoreDance(this.layout.qqs.length),
      'gold',
    );
    if (this.coopRole === 'host' && !fromRemote) {
      this.broadcastCoopEvent({ kind: 'encore_dance' });
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public teleportPlayerDebug(x: number, z: number, camYaw?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const y = walkableHeightAt(x, z, this.layout.seedNumber);
    this.px = x;
    this.py = y;
    this.pz = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    if (camYaw !== undefined) {
      this.camYaw = camYaw;
      this.playerYaw = camYaw;
    }
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    this.waterSplashCooldown = 0;
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public triggerMiniCelebrationDebug(): void {
    if (this.phase === 'title') {
      this.startGame();
    }
    if (this.rules.securedIds.length === 0 && this.layout.qqs.length > 0) {
      const firstQQ = this.layout.qqs[0];
      this.rules = collectQQInState(this.rules, firstQQ, this.layout.qqs).state;
      const sec = secureCarriedQQsAtCampfire(this.rules, this.layout.qqs);
      this.rules = sec.state;
      this.syncCampfireSecuredQQs();
      this.startMiniCelebration(sec.newlySecuredIds);
    } else if (this.rules.securedIds.length > 0) {
      this.startMiniCelebration([this.rules.securedIds[0]]);
    }
    this.teleportPlayerDebug(0, 9.2, 0);
  }

  public openVictorySummary(): void {
    if (!this.endRun) {
      this.endRun = createEndRunSnapshot(
        'victory',
        this.rules,
        this.layout.qqs,
        this.elapsedSec,
        this.layout.seed,
      );
    }
    this.syncBodyState('gameover');
    this.pushHudSnapshot(true);
  }

  public resumePartyFromSummary(): void {
    if (!this.partyActive) return;
    this.syncBodyState('playing');
    this.launchPartyFireworks();
    this.pushHudSnapshot(true);
  }

  public triggerSanctuaryPartyDebug(installAllArtDeco = true): void {
    if (this.phase === 'title') {
      this.startGame();
    }
    if (installAllArtDeco) {
      this.rules = {
        ...this.rules,
        completedCottageQuests: ['puffer_apothecary', 'croc_workshop', 'cat_conservatory'],
        installedArtDecoIds: ['deco_sunburst_arch', 'deco_obelisk_lanterns', 'deco_ziggurat_brazier'],
      };
      this.sanctuaryArtDecoRig?.setInstalled(this.rules.installedArtDecoIds);
    }
    this.startSanctuaryParty(false);
  }

  public getPartyDebugInfo(): {
    partyActive: boolean;
    musicMood: string;
    totalQQs: number;
    dancingQQCount: number;
    danceStyles: string[];
    artDecoInstalled: number;
    pointLightCount: number;
    spotlight: { qqName: string; danceLabel: string } | null;
  } {
    let pointLightCount = 0;
    this.scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight && obj.visible) {
        pointLightCount++;
      }
    });
    const activeRig =
      this.partyActive && this.campSecuredRigs.length > 0
        ? this.campSecuredRigs[this.partySpotlightIndex % this.campSecuredRigs.length]
        : null;
    const spotlight = activeRig
      ? { qqName: activeRig.qq.name, danceLabel: getQQDanceMove(activeRig.qq).label }
      : null;
    return {
      partyActive: this.partyActive,
      musicMood: selectMusicMood(this.timeOfDay, this.thiefState, this.partyActive),
      totalQQs: this.layout.qqs.length,
      dancingQQCount: this.campSecuredRigs.length,
      danceStyles: Array.from(new Set(this.campSecuredRigs.map((c) => getQQDanceMove(c.qq).style))),
      artDecoInstalled: this.rules.installedArtDecoIds.length,
      pointLightCount,
      spotlight,
    };
  }

  public activateSlot(slotIndex: 0 | 1 | 2): void {
    if (this.phase !== 'playing' || this.activeNarrative) return;
    this.audio.unlock();
    if (this.coopRole === 'guest') {
      this.sendCoopIntent({ kind: 'useCompanionAbility', slotIndex });
      return;
    }
    const res = activateSlotAbility(this.rules, slotIndex, this.getAllQQs());
    if (!res.activatedQQ) return;

    this.rules = res.state;
    this.recordBounty('use_abilities', 1);
    const qq = res.activatedQQ;
    const potency = qq.ability.potency;
    this.audio.playAbilityCast();
    this.spawnBurst(this.px, this.py + 1.1, this.pz, _color.set(qq.dna.accentColor).getHex(), 18, 4.4, 0.9, 1.15);
    if (qq.ability.type === 'bandit_stun') {
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'stun' });
    }
    this.broadcastCoopSnapshotNow();

    const ui = getUi(this.language);
    if (qq.ability.type === 'swift_paws') {
      this.stamina = 100;
      this.activePotency.swift = potency;
      this.setStatusBanner(ui.bannerSwiftPaws(qq.name, potency.toFixed(2)), 'emerald');
    } else if (qq.ability.type === 'seeker_pulse') {
      this.activePotency.seeker = potency;
      const target = this.findNearestUncollectedQQ();
      if (target) {
        this.seekerTargetId = target.def.id;
        this.seekerTrailTimer = 0;
        this.spawnSeekerFireflyTrail(target.def.qqPosition);
        this.setStatusBanner(ui.bannerSensesNear(qq.name, target.def.name), 'gold');
      } else {
        this.setStatusBanner(ui.bannerAllFound, 'emerald');
      }
    } else if (qq.ability.type === 'true_sight') {
      const isLegendarySolarStag =
        qq.dna.archetype === 'star_fawn' && qq.rarity === 'legendary';
      this.activePotency.sight = potency;
      const uncoverRadius = (isLegendarySolarStag ? 18 : 13) * potency;
      let uncovered = 0;
      for (const rt of this.getActiveQQRuntimes()) {
        if (rt.collected || rt.revealed) continue;
        const d = Math.hypot(rt.def.propPosition.x - this.px, rt.def.propPosition.z - this.pz);
        if (d < uncoverRadius) {
          rt.revealed = true;
          rt.propOpened = true;
          rt.propRig.rustlePhase = 1.0;
          rt.qqRig.bodyGroup.visible = true;
          rt.qqRig.auraRing.visible = true;
          rt.qqRig.shadowDisc.visible = true;
          uncovered++;
        }
      }
      if (isLegendarySolarStag) {
        this.stamina = 100;
        this.activePotency.swift = Math.max(this.activePotency.swift, potency);
        this.spawnBurst(this.px, this.py + 1.15, this.pz, 0xff7b00, 22, 5.2, 0.95, 1.3);
        this.setStatusBanner(ui.bannerSolarBlaze(qq.name, uncovered), 'gold');
      } else {
        this.setStatusBanner(ui.bannerLanternSight(qq.name, uncovered), 'azure');
      }
    } else if (qq.ability.type === 'gale_leap') {
      this.activePotency.gale = potency;
      this.airJumpsRemaining = 1;
      const gustRadius = 9.5 * potency;
      let gusted = 0;
      for (const rt of this.getActiveQQRuntimes()) {
        if (rt.collected || rt.revealed) continue;
        const d = Math.hypot(rt.def.propPosition.x - this.px, rt.def.propPosition.z - this.pz);
        if (d < gustRadius) {
          rt.revealed = true;
          rt.propOpened = true;
          rt.propRig.rustlePhase = 1.0;
          rt.qqRig.bodyGroup.visible = true;
          rt.qqRig.auraRing.visible = true;
          rt.qqRig.shadowDisc.visible = true;
          gusted++;
        }
      }
      this.setStatusBanner(ui.bannerUpdraftLeap(qq.name, potency.toFixed(2), gusted), 'emerald');
    } else if (qq.ability.type === 'hazard_ward') {
      this.activePotency.ward = potency;
      const calmRadius = 14 * potency;
      let calmed = 0;
      for (const h of this.hazardRuntimes) {
        const d = Math.hypot(h.def.x - this.px, h.def.z - this.pz);
        if (d < calmRadius) {
          h.calmTimer = Math.max(h.calmTimer, 8.5 * potency);
          calmed++;
        }
      }
      this.setStatusBanner(ui.bannerAegisCast(qq.name, potency.toFixed(2), calmed), 'azure');
    } else if (qq.ability.type === 'harmony_call') {
      this.activePotency.harmony = potency;
      const callRadius = 16 * potency + this.rules.seekerRangeBonus * 0.5;
      let coaxed = 0;
      for (const rt of this.getActiveQQRuntimes()) {
        if (rt.collected) continue;
        const d = Math.hypot(rt.def.propPosition.x - this.px, rt.def.propPosition.z - this.pz);
        if (d < callRadius) {
          rt.revealed = true;
          rt.propOpened = true;
          rt.qqRig.bodyGroup.visible = true;
          rt.qqRig.auraRing.visible = true;
          rt.qqRig.shadowDisc.visible = true;
          if (rt.def.hidePlacement === 'on_top') {
            rt.beckonedDown = true;
          }
          rt.reactTimer = 1.1;
          coaxed++;
        }
      }
      this.setStatusBanner(ui.bannerHarmonyCast(qq.name, coaxed), 'gold');
    } else if (qq.ability.type === 'bandit_stun') {
      // Hero Otter's signature power: stuns Bandit QQ for an exact 3.0 seconds + swirling wet-droplet ripple burst!
      this.thiefState = 'stunned';
      this.thiefStateTimer = HERO_OTTER_STUN_SEC;
      this.thiefRig.stunStarsGroup.visible = true;
      const ty = Math.max(
        walkableHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber),
        WATER_LEVEL + 0.08,
      );
      this.spawnBurst(this.thiefX, ty + 1.1, this.thiefZ, 0x38bdf8, 24, 4.6, 0.95, 1.2);
      const otterOrigin = this.companionRig ? this.companionRig.root.position : _v1.set(this.px, this.py + 0.6, this.pz);
      this.spawnOtterDropletSwirl(otterOrigin.x, otterOrigin.y, otterOrigin.z, 18);
      this.spawnOtterDropletSwirl(this.thiefX, ty + 0.45, this.thiefZ, 16);
      this.setStatusBanner(ui.bannerBanditStunCast(qq.name), 'azure');
    } else if (qq.ability.type === 'ribbon_swim') {
      this.stamina = 100;
      this.activePotency.swift = potency;
      this.spawnOtterDropletSwirl(this.px, this.py + 0.65, this.pz, 14);
      this.setStatusBanner(ui.bannerRibbonSwim(qq.name, potency.toFixed(2)), 'azure');
    } else if (qq.ability.type === 'somersault_dash') {
      this.stamina = 100;
      this.activePotency.swift = potency;
      this.playerSomersaultTimer = 0.68;
      this.vx -= Math.sin(this.playerYaw) * 9.5;
      this.vz -= Math.cos(this.playerYaw) * 9.5;
      this.spawnBurst(this.px, this.py + 0.7, this.pz, 0xfb923c, 18, 4.6, 0.85, 1.1);
      this.setStatusBanner(ui.bannerSomersaultDash(qq.name, potency.toFixed(2)), 'gold');
    } else {
      this.setStatusBanner(
        ui.bannerAbilityGeneric(qq.name, getLocalizedQQAbility(qq, this.language).name),
        'emerald',
      );
    }

    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public selectNarrativeChoice(choice: NarrativeChoice): void {
    if (!this.activeNarrative) return;
    const evId = this.activeNarrative.id;
    const prevRiddleCount = this.rules.unlockedRiddleIds.length;
    const res = applyNarrativeChoice(this.rules, evId, choice, this.layout.qqs);
    const newlyUnlocked = Math.max(0, res.state.unlockedRiddleIds.length - prevRiddleCount);
    this.rules = res.state;
    this.activeNarrative = null;
    this.audio.playHeal();
    this.spawnBurst(this.px, this.py + 1.3, this.pz, 0xffe082, 22, 4.2, 1.0, 1.2);
    this.setStatusBanner(
      getLocalizedNarrativeRewardBanner(choice.effect, newlyUnlocked, this.language),
      'gold',
    );

    // If seeker pulse granted, fire a trail immediately
    if (choice.effect === 'boost_ability_range') {
      const target = this.findNearestUncollectedQQ();
      if (target) {
        this.seekerTargetId = target.def.id;
        this.spawnSeekerFireflyTrail(target.def.qqPosition);
      }
    }

    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public triggerInteract(): void {
    if (
      this.phase !== 'playing' ||
      this.activeNarrative ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen
    )
      return;
    this.audio.unlock();
    this.evaluateProximityPrompts();
    const prompt = this.activePrompt;
    if (!prompt) return;

    // Secret Waterfall Portal transitions work seamlessly & locally for Solo, Host, AND Guest players!
    if (prompt.kind === 'waterfall_portal') {
      this.enterPrismGrotto();
      return;
    }
    if (prompt.kind === 'cavern_exit_portal') {
      this.exitPrismGrotto();
      return;
    }

    // Guest sends discrete action intents to Host for authoritative execution (cottage window peek & Shop modals stay local!)
    if (this.coopRole === 'guest') {
      if (prompt.kind === 'oasis_bazaar') {
        this.setOasisShopOpen(true);
        return;
      }
      if (prompt.kind === 'penguin_kiosk') {
        this.setPippinShopOpen(true);
        return;
      }
      if (prompt.kind === 'deliver_polar_scoop') {
        this.sendCoopIntent({ kind: 'deliverPolarBearScoop' });
        return;
      }
      if (prompt.kind === 'cottage_window') {
        if (this.windowPeekActive) {
          this.setWindowPeek(false);
        } else {
          const targetId = prompt.id.replace('cottage-window:', '') as CottageId;
          this.setWindowPeek(true, targetId);
        }
        return;
      }
      if (prompt.kind === 'prop_hide') {
        this.sendCoopIntent({ kind: 'liftProp', qqId: prompt.id });
        return;
      }
      if (prompt.kind === 'qq_collect') {
        this.sendCoopIntent({ kind: 'befriendQQ', qqId: prompt.id });
        return;
      }
      if (prompt.kind === 'campfire') {
        this.sendCoopIntent({ kind: 'depositCampfire' });
        return;
      }
      this.sendCoopIntent({ kind: 'interact', x: this.px, y: this.py, z: this.pz });
      return;
    }

    if (prompt.kind === 'reclaim_thief') {
      this.reclaimFromThief();
      return;
    }

    if (prompt.kind === 'dropped_qq') {
      const qq = this.findQQById(prompt.id);
      if (qq) {
        this.rules = pickupDroppedQQ(this.rules, qq);
        this.syncDroppedQQs();
        this.syncCompanionFollower();
        this.audio.playCaptureFanfare(qq.rarity);
        this.spawnBurst(
          this.px,
          this.py + 0.9,
          this.pz,
          _color.set(RARITY_META[qq.rarity].color).getHex(),
          20,
          4.2,
          0.95,
          1.15,
        );
        this.setStatusBanner(
          getUi(this.language).bannerPickedDroppedQQ(qq.name),
          'emerald',
        );
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'bandit_jail') {
      const res = rescueAllJailedQQs(this.rules, this.getAllQQs());
      if (res.rescuedQQs.length > 0) {
        this.rules = res.state;
        this.jailGateOpenTimer = 4.2;
        this.syncJailedQQs();
        this.syncCompanionFollower();
        this.audio.playJailGateUnlock();
        this.audio.playCaptureFanfare('legendary');
        this.spawnBurst(
          this.layout.banditJail.x,
          this.layout.banditJail.y + 1.5,
          this.layout.banditJail.z,
          0xfbbf24,
          30,
          5.0,
          1.15,
          1.3,
        );
        this.setStatusBanner(
          getUi(this.language).bannerRescuedJail(res.rescuedQQs.length),
          'emerald',
        );
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'dropped_resource') {
      const idx = this.droppedResources.findIndex((r) => r.id === prompt.id);
      if (idx >= 0) {
        const drop = this.droppedResources[idx];
        this.worldGroup.remove(drop.root);
        this.droppedResources.splice(idx, 1);
        this.rules = collectResourceInState(this.rules, drop.kind, 1);
        this.recordBounty('gather_supplies', 1);
        this.audio.playPropRustle();
        this.spawnBurst(
          drop.x,
          drop.y + 0.6,
          drop.z,
          drop.kind === 'wood' ? 0xf59e0b : 0x93c5fd,
          16,
          3.6,
          0.75,
          0.95,
        );
        this.setStatusBanner(
          getUi(this.language).bannerRecoveredDrop(
            drop.kind === 'wood',
            drop.kind === 'wood' ? this.rules.woodCount : this.rules.stoneCount,
          ),
          drop.kind === 'wood' ? 'gold' : 'azure',
        );
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'resource_node') {
      const node = this.resourceRuntimes.find((r) => r.def.id === prompt.id && !r.collected);
      if (node) {
        const wasBuried = node.buried;
        node.collected = true;
        node.buried = false;
        node.intactGroup.visible = true;
        node.buriedMound.visible = false;
        node.respawnTimer = node.def.kind === 'wood' ? 95 : 125;
        node.root.visible = false;
        this.rules = collectResourceInState(this.rules, node.def.kind, 1);
        this.recordBounty('gather_supplies', 1);
        this.audio.playPropRustle();
        if (wasBuried) {
          this.spawnBurst(node.def.x, node.def.y + 0.5, node.def.z, 0x6b4c30, 14, 3.8, 0.7, 1.0);
        }
        this.spawnBurst(
          node.def.x,
          node.def.y + 0.6,
          node.def.z,
          node.def.kind === 'wood' ? 0xf59e0b : 0x93c5fd,
          14,
          3.4,
          0.75,
          0.95,
        );
        this.setStatusBanner(
          getUi(this.language).bannerGatheredResource(
            node.def.kind === 'wood',
            wasBuried,
            node.def.kind === 'wood' ? this.rules.woodCount : this.rules.stoneCount,
          ),
          node.def.kind === 'wood' ? 'gold' : 'azure',
        );
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'campfire') {
      this.secureAtCampfire(false);
      return;
    }

    if (prompt.kind === 'wildflower') {
      const wf = this.wildflowerRuntimes.find((w) => w.id === prompt.id && !w.collected);
      if (wf) {
        wf.collected = true;
        wf.rig.root.visible = false;
        if (!this.rules.collectedWildflowers.includes(wf.kind)) {
          this.rules = {
            ...this.rules,
            collectedWildflowers: [...this.rules.collectedWildflowers, wf.kind],
            score: this.rules.score + 50,
          };
        }
        this.audio.playAbilityCast();
        this.spawnBurst(wf.x, wf.y + 0.75, wf.z, wf.kind === 'moonpetal_lily' ? 0x67e8f9 : 0xfde047, 18, 3.4, 0.85, 1.0);
        this.setStatusBanner(
          getUi(this.language).bannerPickedWildflower(
            getLocalizedWildflowerName(wf.kind, this.language),
          ),
          wf.kind === 'moonpetal_lily' ? 'azure' : 'gold',
        );
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'cottage_window') {
      if (this.windowPeekActive) {
        this.setWindowPeek(false);
      } else {
        const targetId = prompt.id.replace('cottage-window:', '') as CottageId;
        this.setWindowPeek(true, targetId);
      }
      return;
    }

    if (prompt.kind === 'waystone') {
      const ws = this.waystoneGlyphs.find((w) => w.def.id === prompt.id);
      if (ws) {
        ws.visited = true;
        const ev = buildAdaptiveNarrativeEvent(
          ws.def.eventId,
          this.rules.resonance,
          this.rules.collectedIds.length,
          this.rules.chosenChoices,
        );
        if (ev) {
          this.clearTransientInputs();
          this.activeNarrative = ev;
          this.audio.playAbilityCast();
          this.evaluateProximityPrompts();
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        }
      }
      return;
    }

    if (prompt.kind === 'prop_hide') {
      const rt = this.findQQRuntimeById(prompt.id);
      if (rt && !rt.collected) {
        const isSummitBounceQQ =
          rt.def.dna.archetype === 'qq_red_panda' || rt.def.dna.archetype === 'qq_crystal_bat';
        if (isSummitBounceQQ && Math.abs(rt.def.qqPosition.y - this.py) >= 2.6) {
          // Point players straight toward Step 1 of the glowing mushroom staircase!
          const mList = this.inCavern ? this.cavernBouncyMushrooms : this.bouncyMushrooms;
          const step1 = mList.find((m) => m.def.courseStep === 1);
          if (step1) {
            this.spawnSeekerFireflyTrail({ x: step1.def.x, y: step1.def.domeCrownY, z: step1.def.z });
          }
          this.audio.playSpatialQQChirp(
            rt.def.qqPosition.x,
            rt.def.qqPosition.y,
            rt.def.qqPosition.z,
            rt.def.rarity,
          );
          this.setStatusBanner(
            rt.def.dna.archetype === 'qq_crystal_bat'
              ? getUi(this.language).cavernCrystalBatHint
              : getUi(this.language).bannerRedPandaBounceTip(rt.def.name),
            'gold',
          );
          this.hudDirty = true;
          this.pushHudSnapshot(true);
          return;
        }
        rt.propOpened = true;
        rt.revealed = true;
        rt.reactTimer = 1.15;
        rt.propRig.rustlePhase = 1.0;
        rt.qqRig.bodyGroup.visible = true;
        rt.qqRig.auraRing.visible = true;
        rt.qqRig.shadowDisc.visible = true;
        this.audio.playPropRustle();
        this.audio.playSpatialQQChirp(
          rt.def.qqPosition.x,
          rt.def.qqPosition.y,
          rt.def.qqPosition.z,
          rt.def.rarity,
        );
        this.spawnBurst(
          rt.def.propPosition.x,
          rt.def.propPosition.y + 0.9,
          rt.def.propPosition.z,
          _color.set(rt.def.dna.accentColor).getHex(),
          14,
          3.4,
          0.75,
          0.95,
        );
        this.setStatusBanner(getUi(this.language).bannerFoundHiding(rt.def.name), 'emerald');
        this.evaluateProximityPrompts();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return;
    }

    if (prompt.kind === 'silver_salmon') {
      this.performCatchSilverSalmon('');
      return;
    }

    if (prompt.kind === 'penguin_kiosk') {
      this.setPippinShopOpen(true);
      return;
    }

    if (prompt.kind === 'frostberry') {
      this.performCollectFrostberry(prompt.id);
      return;
    }

    if (prompt.kind === 'deliver_polar_scoop') {
      this.deliverPolarBearScoop();
      return;
    }

    if (prompt.kind === 'sunfire_date') {
      this.performCollectSunfireDate(prompt.id);
      return;
    }

    if (prompt.kind === 'oasis_bazaar') {
      this.setOasisShopOpen(true);
      return;
    }

    if (prompt.kind === 'field_shrine') {
      const shrine = this.fieldShrines.find((s) => s.id === prompt.id);
      if (shrine) {
        this.activateFieldShrine(shrine);
        this.evaluateProximityPrompts();
      }
      return;
    }

    if (prompt.kind === 'qq_collect') {
      const rt = this.findQQRuntimeById(prompt.id);
      if (rt && !rt.collected) {
        this.collectQQ(rt);
        this.evaluateProximityPrompts();
      }
    }
  }

  private activateFieldShrine(
    shrine: (typeof this.fieldShrines)[number],
    actorPrefix = '',
  ): boolean {
    const meta = FIELD_SHRINE_META[shrine.kind];
    const localizedShrine = getLocalizedFieldShrine(shrine.kind, this.language);
    if (shrine.cooldownRemaining > 0) {
      const secs = Math.ceil(shrine.cooldownRemaining);
      if (!actorPrefix) {
        this.setStatusBanner(
          getUi(this.language).bannerShrineWait(localizedShrine.name, secs),
          'azure',
        );
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
      return false;
    }

    const prevHearts = this.rules.hearts;
    const res = applyFieldShrineBlessing(this.rules, shrine.kind, undefined, actorPrefix);
    const healed = res.state.hearts > prevHearts;
    this.rules = res.state;
    if (res.refillStamina && !actorPrefix) {
      this.stamina = 100;
    }
    shrine.cooldownRemaining = meta.cooldownSec;
    shrine.ringBoost = 1.0;
    shrine.rig.setCharged(false);

    if (res.triggerSeeker) {
      const target = this.findNearestUncollectedQQ();
      if (target) {
        this.seekerTargetId = target.def.id;
        this.seekerTrailTimer = 0;
        this.spawnSeekerFireflyTrail(target.def.qqPosition);
      }
    }

    const burstHex =
      shrine.kind === 'healing_spring'
        ? 0x38bdf8
        : shrine.kind === 'chime_arch'
          ? 0xfde047
          : res.grantedResource === 'stone'
            ? 0x93c5fd
            : 0xf59e0b;
    this.spawnBurst(shrine.x, shrine.y + 1.85, shrine.z, burstHex, 24, 4.4, 0.95, 1.15);
    this.audio.playAbilityCast();
    const localizedBanner = getLocalizedFieldShrineBanner(
      shrine.kind,
      res.grantedResource ?? null,
      healed,
      this.language,
    );
    this.setStatusBanner(localizedBanner, res.bannerTone);

    if (this.coopRole === 'host' && this.coopPeerConnected) {
      this.broadcastCoopEvent({ kind: 'banner', text: localizedBanner, tone: res.bannerTone });
      this.broadcastCoopEvent({ kind: 'sfx', sound: shrine.kind === 'supply_hearth' ? 'resource' : 'cottage' });
      this.broadcastCoopSnapshotNow();
    }

    this.hudDirty = true;
    this.pushHudSnapshot(true);
    return true;
  }

  private collectQQ(rt: ActiveQQRuntime): void {
    const allQQs = this.getAllQQs();
    const res = collectQQInState(this.rules, rt.def, allQQs);
    if (!res.isNew) return;
    this.rules = res.state;
    this.recordBounty('befriend_qqs', 1);
    const surfaceCollectedCount = this.layout.qqs.filter((q) =>
      this.rules.collectedIds.includes(q.id),
    ).length;
    this.trophyAlmanac = recordQQDiscoveryInAlmanac(
      this.trophyAlmanac,
      rt.def,
      this.layout.seed,
      surfaceCollectedCount,
      this.layout.qqs.length,
      this.rules.score,
    );
    persistTrophyAlmanac(this.trophyAlmanac);
    rt.collected = true;
    rt.qqRig.root.visible = false;
    if (this.seekerTargetId === rt.def.id) {
      this.seekerTargetId = null;
    }

    this.syncCompanionFollower();
    this.audio.playCaptureFanfare(rt.def.rarity);
    this.hitstopTimer = rt.def.rarity === 'divine' || rt.def.rarity === 'legendary' ? 0.065 : 0.032;
    this.spawnBurst(
      rt.def.qqPosition.x,
      rt.def.qqPosition.y + 0.6,
      rt.def.qqPosition.z,
      _color.set(RARITY_META[rt.def.rarity].color).getHex(),
      rt.def.rarity === 'divine' ? 32 : 20,
      4.6,
      1.05,
      1.25,
    );

    this.recentCapture = { qq: rt.def, timestamp: performance.now() };
    if (rt.def.isCavernSecret) {
      const bonusPearls = rt.def.rarity === 'legendary' ? 20 : 10;
      this.setStatusBanner(
        getUi(this.language).bannerCavernSecretFound(rt.def.name, bonusPearls),
        'gold',
      );
    }

    if (res.victory) {
      this.startSanctuaryParty();
      return;
    }

    // Check adaptive milestone narrative triggers
    const count = this.rules.collectedIds.length;
    let milestoneId: string | null = null;
    if (count === 1 && !this.rules.triggeredEvents.includes('milestone_first_qq')) {
      milestoneId = 'milestone_first_qq';
    } else if (count === 4 && !this.rules.triggeredEvents.includes('milestone_four_qq')) {
      milestoneId = 'milestone_four_qq';
    } else if (count === 8 && !this.rules.triggeredEvents.includes('milestone_eight_qq')) {
      milestoneId = 'milestone_eight_qq';
    }

    if (milestoneId) {
      const ev = buildAdaptiveNarrativeEvent(
        milestoneId,
        this.rules.resonance,
        count,
        this.rules.chosenChoices,
      );
      if (ev) {
        this.clearTransientInputs();
        this.activeNarrative = ev;
      }
    }

    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private setStatusBanner(text: string, tone: 'gold' | 'emerald' | 'crimson' | 'azure'): void {
    this.statusBanner = { text, tone, timestamp: performance.now() };
  }

  private findNearestUncollectedQQ(): ActiveQQRuntime | null {
    let best: ActiveQQRuntime | null = null;
    let bestDist = Infinity;
    for (const rt of this.getActiveQQRuntimes()) {
      if (rt.collected) continue;
      const d = Math.hypot(rt.def.qqPosition.x - this.px, rt.def.qqPosition.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = rt;
      }
    }
    return best;
  }

  private spawnSeekerFireflyTrail(target: { x: number; y: number; z: number }): void {
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = THREE.MathUtils.lerp(this.px, target.x, t);
      const z = THREE.MathUtils.lerp(this.pz, target.z, t);
      const y =
        THREE.MathUtils.lerp(this.py + 1.2, target.y + 0.8, t) + Math.sin(t * Math.PI) * 2.4;
      const p = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % this.MAX_BURST;
      p.active = true;
      p.age = 0;
      p.maxAge = 1.65 + t * 0.4;
      p.px = x;
      p.py = y;
      p.pz = z;
      p.vx = (Math.random() - 0.5) * 0.25;
      p.vy = 0.28;
      p.vz = (Math.random() - 0.5) * 0.25;
      p.size = 1.25;
      p.r = 1.0;
      p.g = 0.88;
      p.b = 0.35;
    }
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.disposed) return;
    const code = e.code;

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.windowPeekActive) {
        this.setWindowPeek(false);
        return;
      }
      if (this.bountiesModalOpen) {
        this.setBountiesModalOpen(false);
        return;
      }
      if (this.styleModalOpen) {
        this.setStyleModalOpen(false);
        return;
      }
      if (this.pippinShopOpen) {
        this.setPippinShopOpen(false);
        return;
      }
      if (this.oasisShopOpen) {
        this.setOasisShopOpen(false);
        return;
      }
      if (this.satchelOpen) {
        this.setSatchelOpen(false);
        return;
      }
      if (this.phase === 'playing' && !this.activeNarrative) {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing' || this.activeNarrative) return;

    if (code === 'KeyI' || code === 'Tab') {
      e.preventDefault();
      if (this.windowPeekActive) this.setWindowPeek(false);
      this.setSatchelOpen(!this.satchelOpen);
      return;
    }

    if (
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen
    )
      return;

    // Moving or jumping smoothly steps back from peeking in the cottage window
    if (
      this.windowPeekActive &&
      (code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space')
    ) {
      this.setWindowPeek(false);
    }

    // Edge-triggered one-shot actions
    if (!e.repeat) {
      if (code === 'Space') {
        e.preventDefault();
        this.jumpBufferTimer = 0.13;
      } else if (code === 'KeyE') {
        e.preventDefault();
        this.triggerInteract();
      } else if (code === 'KeyF') {
        e.preventDefault();
        if (this.fulfillActiveCottageQuest()) {
          // Fulfilled riverside cottage request!
        } else if (isInsideSafeHaven(this.px, this.pz)) {
          this.stokeCampfire();
        } else {
          this.triggerInteract();
        }
      } else if (code === 'KeyU') {
        e.preventDefault();
        this.upgradeSanctuary();
      } else if (code === 'KeyG') {
        e.preventDefault();
        if (this.rules.paradeWhistleUnlocked) {
          this.toggleParadeWhistle();
        }
      } else if (code === 'Digit1' || code === 'KeyQ') {
        this.activateSlot(0);
      } else if (code === 'Digit2') {
        this.activateSlot(1);
      } else if (code === 'Digit3') {
        this.activateSlot(2);
      } else if (code === 'KeyZ') {
        e.preventDefault();
        this.triggerEmote('wave');
      } else if (code === 'KeyX') {
        e.preventDefault();
        this.triggerEmote('cheer');
      } else if (code === 'KeyC') {
        e.preventDefault();
        this.triggerEmote('dance');
      }
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    // Variable jump height cut when Space released early while ascending
    if (e.code === 'Space' && this.vy > 2.2) {
      this.vy *= 0.48;
    }
  };

  private onBlur = (): void => {
    this.clearTransientInputs();
  };

  private computeActivePinchDist(): number | null {
    if (this.activeCanvasPointers.size !== 2) return null;
    const pts = Array.from(this.activeCanvasPointers.values());
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative
    )
      return;
    this.audio.unlock();
    this.activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.lastPinchDist = this.computeActivePinchDist();
  };

  private onPointerMove = (e: PointerEvent): void => {
    const prev = this.activeCanvasPointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (this.activeCanvasPointers.size === 1) {
      if (this.windowPeekActive) {
        const clamped = clampPeekLookOffset(
          this.peekYawOffset - dx * 0.0042,
          this.peekPitchOffset - dy * 0.0032,
        );
        this.peekYawOffset = clamped.yaw;
        this.peekPitchOffset = clamped.pitch;
      } else {
        const yawSens = e.pointerType === 'touch' ? 0.0076 : 0.0065;
        const pitchSens = e.pointerType === 'touch' ? 0.0052 : 0.0045;
        this.camYaw -= dx * yawSens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * pitchSens, 0.12, 0.92);
      }
    } else if (this.activeCanvasPointers.size === 2) {
      const nextDist = this.computeActivePinchDist();
      if (nextDist !== null && this.lastPinchDist !== null) {
        const delta = computePinchZoomDelta(this.lastPinchDist, nextDist);
        this.camDist = THREE.MathUtils.clamp(this.camDist + delta, 5.5, 14.5);
      }
      this.lastPinchDist = nextDist;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.activeCanvasPointers.has(e.pointerId)) return;
    this.activeCanvasPointers.delete(e.pointerId);
    this.lastPinchDist = this.computeActivePinchDist();
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.onPointerUp(e);
  };

  private onWheel = (e: WheelEvent): void => {
    if (
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative
    )
      return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 5.5, 14.5);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    const aspect = w / h;
    this.camera.fov = aspect < 0.85 ? 64 : 56;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.adaptivePerf.resetToMax(window.devicePixelRatio || 1));
    this.renderer.setSize(w, h);
    if (!this.isSoftwareGl) {
      if (this.skyDome) this.skyDome.position.copy(this.camera.position);
      this.renderer.render(this.scene, this.camera);
    }
  };

  private onGlobalUserGesture = (): void => {
    this.audio.unlock();
  };

  private onPageHideSave = (): void => {
    this.saveCurrentRun();
  };

  private onVisibilitySave = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this.saveCurrentRun();
    }
  };

  private bindEvents(): void {
    window.addEventListener('pointerdown', this.onGlobalUserGesture, { passive: true });
    window.addEventListener('keydown', this.onGlobalUserGesture);
    window.addEventListener('pagehide', this.onPageHideSave);
    document.addEventListener('visibilitychange', this.onVisibilitySave);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  // --- Main Simulation & Rendering Loop ---

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public setPerfReporter(cb: ((metrics: PerfMetricsSnapshot) => void) | null): void {
    this.perfReporter = cb;
    this.perfReportAccumMs = 0;
    this.perfFramesInWindow = 0;
  }

  public getPerfMetrics(): PerfMetricsSnapshot {
    return {
      fps: this.perfEmaMs > 0.1 ? Math.round(1000 / this.perfEmaMs) : 0,
      frameMs: Math.round(this.perfEmaMs * 10) / 10,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      dpr: this.renderer.getPixelRatio(),
      tier: this.perfBudget.tier,
      frozenMatrices: this.lastFreezeStats.frozenCount,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  /** Dev-only biome & creature close-up teleport helper used exclusively when `?perf=1&zone=...` is supplied. */
  public teleportForPerfInspect(
    zone: 'frostglen' | 'sunspire' | 'waterfall' | 'cavern' | 'vault' | 'jail' | 'bat' | 'gecko' | 'pangolin',
  ): void {
    this.devInspectFocus = null;
    if (zone === 'bat' || zone === 'gecko' || zone === 'pangolin') {
      if (!this.inCavern) {
        this.enterPrismGrotto(true);
      }
      const targetArch =
        zone === 'bat'
          ? 'qq_crystal_bat'
          : zone === 'gecko'
            ? 'qq_glow_gecko'
            : 'qq_amethyst_pangolin';
      const rt = this.cavernQQRuntimes.find((r) => r.def.dna.archetype === targetArch);
      if (rt) {
        rt.revealed = true;
        rt.propOpened = true;
        rt.openProgress = 1;
        rt.qqRig.bodyGroup.visible = true;
        rt.qqRig.shadowDisc.visible = true;
        rt.qqRig.auraRing.visible = true;
        if (rt.def.hidePlacement === 'underneath') {
          // Lift and swing the ancient prism slab cleanly off to the side/back so the Legendary Pangolin is 100% unobstructed
          rt.propRig.interactivePart.position.y = rt.propRig.baseY + 0.62;
          rt.propRig.interactivePart.position.x = -0.62;
          rt.propRig.interactivePart.rotation.z = rt.propRig.baseRotZ + 0.74;
        }
        const qx = rt.qqRig.root.position.x;
        const qy = rt.qqRig.root.position.y;
        const qz = rt.qqRig.root.position.z;
        const fwdAngle = rt.qqRig.root.rotation.y + Math.PI;
        const camAngle = fwdAngle + (zone === 'pangolin' ? 0.78 : zone === 'gecko' ? 0.48 : 0.44);
        const closeDist = zone === 'pangolin' ? 2.75 : zone === 'bat' ? 1.85 : 1.65;
        const camY = qy + (zone === 'bat' ? 0.98 : zone === 'pangolin' ? 1.16 : 0.74);
        const lookY = qy + (zone === 'bat' ? 0.62 : zone === 'pangolin' ? 0.62 : 0.34);

        // Stand Keeper right behind the studio camera so curious head-tracking & cavern lighting engage naturally
        this.px = qx + Math.sin(camAngle) * 3.1;
        this.pz = qz + Math.cos(camAngle) * 3.1;
        this.py =
          zone === 'bat' ? qy : cavernFloorHeightAt(this.px, this.pz);
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.playerYaw = camAngle + Math.PI;
        this.camYaw = camAngle;
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = this.playerYaw;

        const camPos = new THREE.Vector3(
          qx + Math.sin(camAngle) * closeDist,
          camY,
          qz + Math.cos(camAngle) * closeDist,
        );
        const lookAt = new THREE.Vector3(qx, lookY, qz);
        this.devInspectFocus = { pos: camPos, lookAt, fov: 40 };
        this.camera.position.copy(camPos);
        this.camera.fov = 40;
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(lookAt);
      }
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    if (zone === 'cavern' || zone === 'vault') {
      if (!this.inCavern) {
        this.enterPrismGrotto(true);
      }
      if (zone === 'vault') {
        this.px = 0;
        this.pz = -6.8;
        this.py = cavernFloorHeightAt(this.px, this.pz);
        this.playerYaw = 0;
        this.camYaw = 0;
        this.camPitch = 0.2;
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = this.playerYaw;
        const hd = Math.cos(this.camPitch) * this.camDist;
        const vo = Math.sin(this.camPitch) * this.camDist + 1.85;
        this.camera.position.set(this.px, this.py + vo, this.pz + hd);
        this.camera.lookAt(0, 2.6, -18.5);
      }
      this.evaluateProximityPrompts();
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    if (this.inCavern) {
      this.exitPrismGrotto(true);
    }
    const wfPortal = getWaterfallPortalWorldCoords();
    const target =
      zone === 'frostglen'
        ? { x: FROSTGLEN_KIOSK_COORDS.x + 8, z: FROSTGLEN_KIOSK_COORDS.z + 10, yaw: 0.65 }
        : zone === 'waterfall'
          ? {
              x: wfPortal.exitX + Math.sin(wfPortal.yaw) * 4.5,
              z: wfPortal.exitZ + Math.cos(wfPortal.yaw) * 4.5,
              yaw: wfPortal.yaw,
            }
          : zone === 'jail'
            ? {
                x: this.layout.banditJail.x - 1.8,
                z: this.layout.banditJail.z + 18.2,
                yaw: -0.1,
              }
            : { x: SUNSPIRE_BAZAAR_COORDS.x - 2, z: SUNSPIRE_BAZAAR_COORDS.z + 11, yaw: -0.45 };
    this.px = target.x;
    this.pz = target.z;
    this.py = walkableHeightAt(this.px, this.pz, this.layout.seedNumber);
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = target.yaw;
    this.camYaw = target.yaw;
    this.camPitch = zone === 'jail' ? 0.18 : 0.28;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.wasInWater = getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber).inWater;
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;
    this.camera.position.set(
      this.px + Math.sin(this.camYaw) * horizDist,
      this.py + vertOffset,
      this.pz + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.px, this.py + 1.4, this.pz);
    this.evaluateProximityPrompts();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawMs = now - this.lastTickMs;
    const rawDt = Math.max(0.001, rawMs / 1000);
    this.lastTickMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.frameCounter++;

    if (this.phase === 'playing') {
      const nextDpr = this.adaptivePerf.sampleFrame(rawMs);
      if (nextDpr !== null) {
        this.renderer.setPixelRatio(nextDpr);
      }
    }

    this.stepScene(dt, now);

    // Paced shadow map updates (30Hz shadows while main view stays silky 60fps; skip while paused)
    if (
      this.phase !== 'paused' &&
      this.perfBudget.shadowMapSize > 0 &&
      this.perfBudget.shadowUpdateInterval > 1 &&
      this.frameCounter % this.perfBudget.shadowUpdateInterval === 0
    ) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.skyDome) this.skyDome.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);

    // Opt-in ?perf=1 frame-time & draw-call HUD reporter (zero overhead when disabled)
    if (this.perfReporter) {
      const clampedMs = Math.min(250, Math.max(0.5, rawMs));
      this.perfEmaMs = this.perfEmaMs * 0.9 + clampedMs * 0.1;
      this.perfReportAccumMs += clampedMs;
      this.perfFramesInWindow++;
      if (this.perfReportAccumMs >= 250) {
        const s = this.perfSnapshotScratch;
        s.fps = Math.round((this.perfFramesInWindow * 1000) / this.perfReportAccumMs);
        s.frameMs = Math.round(this.perfEmaMs * 10) / 10;
        s.drawCalls = this.renderer.info.render.calls;
        s.triangles = this.renderer.info.render.triangles;
        s.dpr = this.renderer.getPixelRatio();
        s.tier = this.perfBudget.tier;
        s.frozenMatrices = this.lastFreezeStats.frozenCount;
        s.geometries = this.renderer.info.memory.geometries;
        s.textures = this.renderer.info.memory.textures;
        this.perfReportAccumMs = 0;
        this.perfFramesInWindow = 0;
        this.perfReporter(s);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepScene(dt: number, nowMs: number): void {
    const timeSec = nowMs * 0.001;

    // Hitstop pauses gameplay physics briefly while visual particles/shake continue
    const simPaused =
      this.phase !== 'playing' ||
      this.satchelOpen ||
      this.oasisShopOpen ||
      this.pippinShopOpen ||
      this.styleModalOpen ||
      this.bountiesModalOpen ||
      this.activeNarrative !== null;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }
    const simDt = simPaused || this.hitstopTimer > 0 ? 0 : dt;

    // Decay trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 1.8);

    // Animate Sanctuary Campfire Safe Haven & overworld biomes (skipped while underground inside Prism Grotto!)
    const fuelRatio = Math.max(0, Math.min(1, this.rules.fireFuel / MAX_FIRE_FUEL));
    const fireLit = this.rules.fireFuel > 0;
    const flicker = 1 + Math.sin(timeSec * 11.5) * 0.1 + Math.cos(timeSec * 17.3) * 0.06;

    if (!this.inCavern) {
    this.campfireFlameGroup.visible = fireLit;
    if (fireLit) {
      const fScale = 0.32 + fuelRatio * 0.78;
      this.campfireFlameGroup.scale.set(
        fScale * (1 + Math.sin(timeSec * 8.4) * 0.07),
        fScale * flicker,
        fScale * (1 + Math.cos(timeSec * 9.2) * 0.07),
      );
      this.campfireFlameGroup.rotation.y = Math.sin(timeSec * 2.2) * 0.18;
      this.campfireLight.intensity = (1.6 + fuelRatio * 4.4) + Math.sin(timeSec * 12.2) * (0.35 + fuelRatio * 0.6);
      const emberMat = this.campfireEmberBed.material as THREE.MeshStandardMaterial;
      emberMat.emissiveIntensity = 0.4 + fuelRatio * 1.1;
      const ringMat = this.campfireSafeRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(fuelRatio < 0.22 ? 0xf97316 : 0xf5b352);
      ringMat.opacity = 0.22 + fuelRatio * 0.22 + Math.sin(timeSec * (fuelRatio < 0.22 ? 6.0 : 2.1)) * 0.1;

      this.campfireEmberTimer += dt;
      if (this.campfireEmberTimer > 0.26 + (1 - fuelRatio) * 0.35) {
        this.campfireEmberTimer = 0;
        const p = this.burstPool[this.burstCursor];
        this.burstCursor = (this.burstCursor + 1) % this.MAX_BURST;
        p.active = true;
        p.age = 0;
        p.maxAge = 1.6;
        p.px = (Math.random() - 0.5) * 1.1;
        p.py = 1.4;
        p.pz = (Math.random() - 0.5) * 1.1;
        p.vx = (Math.random() - 0.5) * 0.45;
        p.vy = 2.1 + fuelRatio * 1.4 + Math.random() * 0.8;
        p.vz = (Math.random() - 0.5) * 0.45;
        p.size = 0.5 + fuelRatio * 0.25;
        p.r = 1.0;
        p.g = 0.64;
        p.b = 0.18;
      }
    } else {
      this.campfireLight.intensity = 0.15;
      const emberMat = this.campfireEmberBed.material as THREE.MeshStandardMaterial;
      emberMat.emissiveIntensity = 0.05;
      const ringMat = this.campfireSafeRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(0xdc2626);
      ringMat.opacity = 0.25 + Math.sin(timeSec * 5.2) * 0.15;
    }

    // Animate soft radial-faded chimney smoke puffs & rising additive ember sparks above the Campfire
    const glowBoost =
      this.timeOfDay === 'starlit_dusk'
        ? 1.42
        : this.timeOfDay === 'golden_hour'
          ? 1.12
          : 0.86;
    this.campfireGlowSprites.forEach((sprite, idx) => {
      sprite.visible = fireLit;
      if (fireLit) {
        const mat = sprite.material as THREE.SpriteMaterial;
        const baseOp = idx === 0 ? 0.42 : 0.52;
        mat.opacity = Math.min(0.88, baseOp * glowBoost * (0.65 + fuelRatio * 0.45) * flicker);
      }
    });
    this.archLanternGlowSprites.forEach((sprite, idx) => {
      const mat = sprite.material as THREE.SpriteMaterial;
      const baseOp = (sprite.userData.baseOpacity as number) ?? 0.46;
      const baseScale = (sprite.userData.baseScale as number) ?? 2.0;
      const pulse = 1 + Math.sin(timeSec * 2.4 + idx * 1.35) * 0.07;
      mat.opacity = Math.min(0.85, baseOp * glowBoost * pulse);
      sprite.scale.setScalar(baseScale * (0.96 + 0.08 * glowBoost) * pulse);
    });

    this.campfireSmokePuffs.forEach((puff, idx) => {
      puff.visible = fireLit;
      if (fireLit) {
        const cycle = (timeSec * 0.24 + idx / this.campfireSmokePuffs.length) % 1;
        const st = computeSmokePuffState(cycle, idx, timeSec, fuelRatio);
        puff.position.set(st.x, st.y, st.z);
        puff.scale.setScalar(st.scale);
        const mat = puff.material as THREE.SpriteMaterial;
        mat.opacity = st.opacity;
      }
    });

    this.campfireEmberSparks.forEach((ember, idx) => {
      ember.visible = fireLit;
      if (fireLit) {
        const cycle = (timeSec * (0.48 + (idx % 3) * 0.09) + idx / this.campfireEmberSparks.length) % 1;
        const em = computeEmberSparkState(cycle, idx, timeSec, fuelRatio);
        ember.position.set(em.x, em.y, em.z);
        ember.scale.setScalar(em.scale);
        const mat = ember.material as THREE.SpriteMaterial;
        mat.opacity = Math.min(0.95, em.opacity * glowBoost);
      }
    });

    // Animate interactive Woodland Field Shrines (lantern/bell sway, healing crystals & recharge timers)
    for (let i = 0; i < this.fieldShrines.length; i++) {
      const sh = this.fieldShrines[i];
      if (this.coopRole !== 'guest' && sh.cooldownRemaining > 0) {
        const wasRecharging = sh.cooldownRemaining > 0;
        sh.cooldownRemaining = Math.max(0, sh.cooldownRemaining - dt);
        if (wasRecharging && sh.cooldownRemaining <= 0) {
          sh.rig.setCharged(true);
        }
      }
      if (sh.ringBoost > 0) {
        sh.ringBoost = Math.max(0, sh.ringBoost - dt * 0.45);
      }
      if (sh.rig.root.visible) {
        sh.rig.animate(timeSec, sh.ringBoost);
      }
    }

    // Animate Bandit Hideout & Dungeon Jail gate, banners, hanging chains, lanterns, braziers & mist
    if (this.banditJailRig) {
      if (this.jailGateOpenTimer > 0) {
        this.jailGateOpenTimer = Math.max(0, this.jailGateOpenTimer - dt);
      }
      const hasPrisoners = this.rules.jailedIds.length > 0;
      this.audio.setJailPresence(hasPrisoners);
      if (this.banditJailRig.root.visible) {
        animateBanditHideoutRig(
          this.banditJailRig,
          timeSec,
          dt,
          hasPrisoners,
          this.thiefStolenQQ !== null,
          this.jailGateOpenTimer > 0,
        );
      }
    }

    if (this.mats.crystalWater.map) {
      this.mats.crystalWater.map.offset.x = (timeSec * 0.03) % 1;
      this.mats.crystalWater.map.offset.y = (timeSec * 0.022) % 1;
    }

    // Animate Ambient Fireflies / Golden Pollen (frame-paced on tablets, paused during interior peek)
    if (
      !this.windowPeekActive &&
      this.frameCounter % this.perfBudget.ambientUpdateInterval === 0
    ) {
      const posAttr = this.ambientPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.ambientBasePos[i] + Math.sin(timeSec * 0.6 + i) * 0.85;
        arr[i + 1] = this.ambientBasePos[i + 1] + Math.sin(timeSec * 0.9 + i * 0.3) * 0.55;
        arr[i + 2] = this.ambientBasePos[i + 2] + Math.cos(timeSec * 0.55 + i) * 0.85;
      }
      posAttr.needsUpdate = true;
    }

    // Update Dynamic Weather & Sky Accents (Meadow falling petals, Dusk fireflies, Frostglen Aurora, & starry sky)
    if (this.weatherSkyRig) {
      const anchorX = this.phase === 'title' ? 0 : this.px;
      const anchorY = this.phase === 'title' ? 0.5 : this.py;
      const anchorZ = this.phase === 'title' ? 4 : this.pz;
      const weights = this.weatherSkyRig.update(
        dt,
        timeSec,
        this.timeOfDay,
        anchorX,
        anchorY,
        anchorZ,
        this.weatherAccentsEnabled && !this.windowPeekActive,
      );
      this.skyMat.uniforms.uTime.value = timeSec;
      this.skyMat.uniforms.uStarStrength.value = weights.starWeight;
    }

    // Update Pooled Burst & Mystical QQ GPU Particles
    this.updateBurstParticles(dt);
    this.updateQQMagicParticles(dt);

    // Animate Waystones & Resource Node Glow Rings (distance-culled outside fog horizon!)
    const propCullSq = this.perfBudget.propCullRadius * this.perfBudget.propCullRadius;
    for (const ws of this.waystoneGlyphs) {
      const dx = ws.def.x - this.px;
      const dz = ws.def.z - this.pz;
      if (dx * dx + dz * dz > propCullSq) continue;
      ws.glyph.rotation.y += dt * 1.1;
      ws.glyph.position.y = 3.25 + Math.sin(timeSec * 2.2 + ws.def.x) * 0.16;
    }
    for (const res of this.resourceRuntimes) {
      if (res.collected) {
        if (simDt > 0) {
          res.respawnTimer -= simDt;
          if (res.respawnTimer <= 0) {
            res.collected = false;
            res.buried = false;
            res.intactGroup.visible = true;
            res.buriedMound.visible = false;
            res.root.visible = true;
          }
        }
      } else {
        const dx = res.def.x - this.px;
        const dz = res.def.z - this.pz;
        const inRange = dx * dx + dz * dz <= propCullSq;
        res.root.visible = inRange;
        if (inRange) {
          const gMat = res.glowRing.material as THREE.MeshBasicMaterial;
          gMat.opacity = res.buried
            ? 0.1 + Math.sin(timeSec * 1.8 + res.def.x) * 0.04
            : 0.24 + Math.sin(timeSec * 2.6 + res.def.x) * 0.1;
        }
      }
    }
    for (const drop of this.droppedResources) {
      const gMat = drop.glowRing.material as THREE.MeshBasicMaterial;
      gMat.opacity = 0.52 + Math.sin(timeSec * 4.5 + drop.x) * 0.24;
      drop.root.rotation.y += dt * 0.6;
    }

    // Distance-cull distant static huts, ruins & hazards well outside fog horizon (every 4th frame)
    if (this.frameCounter % 4 === 0) {
      for (const sp of this.staticCullProps) {
        const sdx = sp.x - this.px;
        const sdz = sp.z - this.pz;
        sp.obj.visible = sdx * sdx + sdz * sdz <= sp.radiusSq;
      }
    }

    // Animate & distance-cull ALL visible-interior cottages while keeping AT MOST ONE interior PointLight active (<= 3 total!)
    const cullR = this.perfBudget.cottageInteriorCullRadius;
    const cullRSq = cullR * cullR;
    let activeLightCottageId: CottageId | null = this.windowPeekActive ? this.activePeekCottageId : null;
    if (!activeLightCottageId) {
      let bestDistSq = cullRSq;
      for (const c of this.visibleCottages) {
        const cdx = c.transform.x - this.px;
        const cdz = c.transform.z - this.pz;
        const dSq = cdx * cdx + cdz * cdz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          activeLightCottageId = c.id;
        }
      }
    }

    const smokeCullRSq = 68 * 68;
    for (let ci = 0; ci < this.visibleCottages.length; ci++) {
      const c = this.visibleCottages[ci];
      if (c.celebrateTimer > 0) {
        c.celebrateTimer = Math.max(0, c.celebrateTimer - dt);
      }
      const cdx = c.transform.x - this.px;
      const cdz = c.transform.z - this.pz;
      const dSq = cdx * cdx + cdz * cdz;
      const isPeeked = this.windowPeekActive && this.activePeekCottageId === c.id;
      const nearCottage = isPeeked || dSq <= cullRSq;
      c.interiorGroup.visible = nearCottage;
      c.interiorLight.visible = nearCottage && c.id === activeLightCottageId;
      if (nearCottage) {
        if (c.otterRig) {
          animateOtterFamilyCottage(c.otterRig, dt, timeSec, c.celebrateTimer);
        } else if (c.riversideRig) {
          c.riversideRig.animate(dt, timeSec, Math.min(1, c.celebrateTimer / 1.2));
        }
      } else {
        // Keep soft chimney smoke drifting visibly from across the meadow while interior meshes stay culled
        const smoke = c.otterRig?.chimneySmoke ?? c.riversideRig?.chimneySmoke;
        if (smoke) {
          if (dSq <= smokeCullRSq) {
            animateCottageChimneySmoke(smoke, timeSec, ci * 0.27, 0.76, c.otterRig ? 6.08 : 6.06, -1.35);
          } else {
            for (let si = 0; si < smoke.length; si++) smoke[si].visible = false;
          }
        }
      }
    }

    // Animate collectible specialty wildflowers & installed Art Deco Sanctuary decorations
    for (const wf of this.wildflowerRuntimes) {
      if (wf.collected) continue;
      wf.rig.blossomGroup.rotation.y = Math.sin(timeSec * 0.9 + wf.x) * 0.14;
      wf.rig.haloRing.scale.setScalar(1 + Math.sin(timeSec * 3.1 + wf.z) * 0.1);
    }
    if (this.rainbowWaterfallCoveRig) {
      this.rainbowWaterfallCoveRig.animate(timeSec, this.px, this.pz);
    }
    if (this.penguinKioskCooldown > 0) {
      this.penguinKioskCooldown = Math.max(0, this.penguinKioskCooldown - dt);
    }
    const outerBiomeCullRadius = this.perfBudget.propCullRadius + 30;
    if (this.frostglenRig) {
      animateFrostglenRig(this.frostglenRig, dt, timeSec, this.px, this.pz, outerBiomeCullRadius);
    }
    if (this.sunspireRig) {
      const distToBazaar = Math.hypot(
        SUNSPIRE_BAZAAR_COORDS.x - this.px,
        SUNSPIRE_BAZAAR_COORDS.z - this.pz,
      );
      const distToCenter = Math.hypot(
        SUNSPIRE_COORDS.x - this.px,
        SUNSPIRE_COORDS.z - this.pz,
      );
      animateSunspireDunesRig(
        this.sunspireRig,
        timeSec,
        dt,
        distToBazaar,
        distToCenter,
        outerBiomeCullRadius,
      );
    }
    if (this.creekFishRig) {
      // Crystal Creek lives strictly in the southern half (z > 8) — pause & hide completely in the northern half!
      const nearCrystalCreek = this.pz > 8;
      this.creekFishRig.mesh.visible = nearCrystalCreek;
      if (nearCrystalCreek) {
        this.creekFishRig.animate(timeSec);
      }
    }
    if (this.silverSalmonRig) {
      if (this.silverSalmonLeapTimer >= 0) {
        this.silverSalmonLeapTimer += dt;
        const progress = Math.min(1, this.silverSalmonLeapTimer / 0.58);
        this.silverSalmonRig.root.visible = true;
        this.silverSalmonRig.animate(timeSec, this.silverSalmonLeapPose, progress);
        if (progress >= 1) {
          this.silverSalmonLeapTimer = -1;
          this.silverSalmonRig.root.visible = false;
        }
      } else if (!this.rules.hasSilverSalmon && !this.rules.otterFeastCompleted) {
        const nearCrystalCreek = this.pz > 8;
        this.silverSalmonRig.root.visible = nearCrystalCreek;
        if (nearCrystalCreek) {
          const pose = sampleSilverSalmonPose(this.layout.seedNumber, timeSec);
          this.silverSalmonRig.animate(timeSec, pose, 0);
        }
      } else {
        this.silverSalmonRig.root.visible = false;
      }
    }
    for (let i = 0; i < this.bouncyMushrooms.length; i++) {
      const bm = this.bouncyMushrooms[i];
      if (bm.squashElapsed >= 0) {
        bm.squashElapsed += dt;
        const sq = sampleMushroomSquash(bm.squashElapsed);
        bm.group.scale.set(
          bm.def.scale * sq.scaleXZ,
          bm.def.scale * sq.scaleY,
          bm.def.scale * sq.scaleXZ,
        );
        if (bm.squashElapsed >= MUSHROOM_SQUASH_DURATION_SEC) {
          bm.squashElapsed = -1;
          bm.group.scale.setScalar(bm.def.scale);
        }
      }
    }
    if (this.sanctuaryArtDecoRig) {
      this.sanctuaryArtDecoRig.animate(dt, timeSec);
    }
    if (this.sanctuaryPartyRig && this.partyActive) {
      const partyBeat = getDanceBeat(this.partyElapsedSec);
      this.sanctuaryPartyRig.animate(dt, timeSec, partyBeat);
    }
    } else {
      // Underground Secret Crystal Cavern ("Prism Grotto"): animate portal, crystal pool, orbiting gems, spores & bouncy cave-shrooms!
      this.updateBurstParticles(dt);
      this.updateQQMagicParticles(dt);
      if (this.prismGrottoRig) {
        animatePrismGrottoRig(this.prismGrottoRig, timeSec);
      }
      for (let i = 0; i < this.cavernBouncyMushrooms.length; i++) {
        const bm = this.cavernBouncyMushrooms[i];
        if (bm.squashElapsed >= 0) {
          bm.squashElapsed += dt;
          const sq = sampleMushroomSquash(bm.squashElapsed);
          bm.group.scale.set(
            bm.def.scale * sq.scaleXZ,
            bm.def.scale * sq.scaleY,
            bm.def.scale * sq.scaleXZ,
          );
          if (bm.squashElapsed >= MUSHROOM_SQUASH_DURATION_SEC) {
            bm.squashElapsed = -1;
            bm.group.scale.setScalar(bm.def.scale);
          }
        }
      }
    }

    // Smoothly glide the single roving landmark accent PointLight across the 3 subterranean chambers (0 extra lights!)
    if (this.inCavern) {
      const lt = 1 - Math.exp(-3.8 * dt);
      const chamber = getCavernChamberAt(this.px, this.pz);
      let targetX = this.px * 0.35;
      let targetY = 6.2;
      let targetZ = this.pz * 0.45 + 1.0;
      let targetHex = 0x38bdf8;
      let targetInt = 6.8;
      let targetDist = 34;
      if (chamber === 'entry_grotto') {
        targetX = this.px * 0.28;
        targetY = 6.8;
        targetZ = 19.6;
        targetHex = 0x67e8f9;
        targetInt = 7.0;
        targetDist = 32;
      } else if (chamber === 'amethyst_vault') {
        targetX = this.px * 0.22;
        targetY = 6.4;
        targetZ = -21.5;
        targetHex = 0xc084fc;
        targetInt = 7.6;
        targetDist = 34;
      }
      this.accentLight.position.x = THREE.MathUtils.lerp(this.accentLight.position.x, targetX, lt);
      this.accentLight.position.y = THREE.MathUtils.lerp(this.accentLight.position.y, targetY, lt);
      this.accentLight.position.z = THREE.MathUtils.lerp(this.accentLight.position.z, targetZ, lt);
      _color.setHex(targetHex);
      this.accentLight.color.lerp(_color, lt);
      this.accentLight.intensity = THREE.MathUtils.lerp(this.accentLight.intensity, targetInt, lt);
      this.accentLight.distance = THREE.MathUtils.lerp(this.accentLight.distance, targetDist, lt);
    } else if (this.partyActive) {
      const lt = 1 - Math.exp(-5.0 * dt);
      const groundY = groundHeightAt(0, 0, this.layout.seedNumber);
      this.accentLight.position.x = THREE.MathUtils.lerp(this.accentLight.position.x, Math.sin(timeSec * 1.4) * 2.2, lt);
      this.accentLight.position.y = THREE.MathUtils.lerp(this.accentLight.position.y, groundY + 4.8, lt);
      this.accentLight.position.z = THREE.MathUtils.lerp(this.accentLight.position.z, -0.8 + Math.cos(timeSec * 1.4) * 1.8, lt);
      _color.setHSL((timeSec * 0.18) % 1, 0.82, 0.65);
      this.accentLight.color.lerp(_color, lt);
      const beatPulse = 0.5 + 0.5 * Math.sin(getDanceBeat(this.partyElapsedSec) * Math.PI * 2);
      this.accentLight.intensity = THREE.MathUtils.lerp(this.accentLight.intensity, 6.4 + beatPulse * 2.4, lt);
      this.accentLight.distance = THREE.MathUtils.lerp(this.accentLight.distance, 26, lt);
    } else {
      const nearestLight = selectNearestLandmarkLight(this.px, this.pz, this.landmarkLightAnchors);
      if (nearestLight) {
        const lt = 1 - Math.exp(-3.5 * dt);
        this.accentLight.position.x = THREE.MathUtils.lerp(this.accentLight.position.x, nearestLight.x, lt);
        this.accentLight.position.y = THREE.MathUtils.lerp(this.accentLight.position.y, nearestLight.y, lt);
        this.accentLight.position.z = THREE.MathUtils.lerp(this.accentLight.position.z, nearestLight.z, lt);
        _color.setHex(nearestLight.color);
        this.accentLight.color.lerp(_color, lt);
        this.accentLight.intensity = THREE.MathUtils.lerp(this.accentLight.intensity, nearestLight.intensity, lt);
        this.accentLight.distance = THREE.MathUtils.lerp(this.accentLight.distance, nearestLight.distance, lt);
      }
    }

    // Keep directional sun shadow frustum tightly centered on the player (snapped to texels for zero shimmer!)
    if (this.perfBudget.shadowMapSize > 0) {
      const snapped = computeSnappedShadowOrigin(
        this.px,
        this.pz,
        this.perfBudget.shadowFrustumHalf,
        this.perfBudget.shadowMapSize,
      );
      this.sunLight.target.position.set(snapped.x, 0, snapped.z);
      this.sunLight.position.set(
        snapped.x + this.sunBaseOffset.x,
        this.sunBaseOffset.y,
        snapped.z + this.sunBaseOffset.z,
      );
    }

    if (this.phase === 'title') {
      // Gentle front-three-quarter sway (never clips behind Grand Lantern Arch!) framing
      // Campfire, Player Keeper, and two nearby meadow QQs cleanly in the center-right.
      this.titleOrbitAngle += dt;
      const titlePose = computeTitleCameraPose(this.titleOrbitAngle);
      this.camera.position.set(titlePose.pos.x, titlePose.pos.y, titlePose.pos.z);
      this.camera.lookAt(titlePose.lookAt.x, titlePose.lookAt.y, titlePose.lookAt.z);
      // Shimmer player crown sparks & gentle cheerful idle sway on title screen
      this.animatePlayerCrownAndIdle(timeSec, 0, dt);
      this.animateQQs(dt, timeSec, false);
      this.audio.tickMusic(selectMusicMood(this.timeOfDay, null, false), true);
      return;
    }

    if (simDt > 0) {
      if (this.localEmoteCooldownSec > 0) {
        this.localEmoteCooldownSec = Math.max(0, this.localEmoteCooldownSec - simDt);
      }
      if (this.localEmoteId) {
        this.localEmoteElapsedSec += simDt;
      }
      if (this.coopRole !== 'guest') {
        this.elapsedSec += simDt;
        if (this.partyActive) {
          this.partyElapsedSec += simDt;
          this.rules.fireFuel = MAX_FIRE_FUEL;
          this.partyFireworkTimer -= simDt;
          if (this.partyFireworkTimer <= 0) {
            this.partyFireworkTimer = 2.35;
            this.launchPartyFireworks();
          }
          this.partySpotlightTimer -= simDt;
          if (this.partySpotlightTimer <= 0 && this.campSecuredRigs.length > 0) {
            this.partySpotlightTimer = 3.4;
            this.partySpotlightIndex = (this.partySpotlightIndex + 1) % this.campSecuredRigs.length;
            this.hudDirty = true;
          }
        } else {
          const fuelTick = tickCampfireFuel(this.rules, simDt, this.gameMode);
          this.rules = fuelTick.state;
          if (fuelTick.justExtinguished) {
            this.audio.playDamage();
            const msg = getUi(this.language).bannerFireWentOut;
            this.setStatusBanner(msg, 'crimson');
            this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'crimson' });
            this.hudDirty = true;
          }
        }
        this.updateBuffsAndCooldowns(simDt);
        this.updatePlayerPhysics(simDt);
        if (!this.partyActive && !this.inCavern) {
          // Auto-secure carried QQs when stepping close to the Sanctuary Campfire hearth
          // (works in BOTH Classic and Cozy modes and treats secret cavern QQs as VIP guests!)
          if (this.rules.carryingIds.length > 0 && Math.hypot(this.px, this.pz) < 4.6) {
            const slotSummary = getSanctuarySlotSummary(this.rules, this.getAllQQs());
            if (slotSummary.canSecureAny) {
              this.secureAtCampfire(true);
            }
          }
          if (!this.partyActive) {
            this.updateHazards(simDt, timeSec);
            this.updateDivineForagers(simDt, timeSec);
            if (this.gameMode !== 'cozy') {
              this.updateThiefAI(simDt, timeSec);
            } else if (this.thiefRig) {
              this.thiefRig.root.visible = false;
            }
          }
        }
        // Periodic lightweight auto-save heartbeat for solo/host progress
        this.autoSaveAccumSec += simDt;
        if (this.autoSaveAccumSec >= 12) {
          this.autoSaveAccumSec = 0;
          this.saveCurrentRun();
        }
      } else {
        // Guest: responsive local movement + smooth Host-Authoritative interpolation (no independent Bandit/Divine AI)
        this.elapsedSec += simDt;
        if (this.partyActive) {
          this.partyElapsedSec += simDt;
        }
        this.updatePlayerPhysics(simDt);
        this.interpolateGuestWorldEntities(simDt, timeSec);
      }

      if (this.miniCelebrationTimer > 0 && !this.partyActive) {
        this.miniCelebrationTimer = Math.max(0, this.miniCelebrationTimer - simDt);
        this.miniCelebrationElapsed += simDt;
        this.miniCelebrationSparkleTimer -= simDt;
        if (this.miniCelebrationSparkleTimer <= 0) {
          this.miniCelebrationSparkleTimer = this.mats.lightweightPbr ? 0.28 : 0.18;
          const groundY = groundHeightAt(0, 0, this.layout.seedNumber);
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.6 + Math.random() * 2.8;
          const cols = [0xfde047, 0xf9a8d4, 0x67e8f9, 0x86efac];
          this.spawnQQMagicParticle(
            Math.cos(ang) * rad,
            groundY + 0.9 + Math.random() * 1.2,
            Math.sin(ang) * rad,
            (Math.random() - 0.5) * 0.6,
            1.25 + Math.random() * 0.9,
            (Math.random() - 0.5) * 0.6,
            cols[Math.floor(Math.random() * cols.length)],
            0.34,
            1.15,
            0,
            -0.25,
          );
        }
        if (this.miniCelebrationTimer <= 0) {
          this.miniCelebrationQQIds = [];
          this.miniCelebrationLeadId = null;
          this.hudDirty = true;
        }
      }

      if (this.coopRole !== 'solo') {
        this.updateCoopSyncAndRemoteRig(simDt, timeSec);
      }
      this.updateCompanionFollower(simDt, timeSec);
      // Throttle passive prompt proximity scans to ~12Hz (discrete actions still evaluate synchronously!)
      if (nowMs - this.lastPromptEvalMs >= 85) {
        this.lastPromptEvalMs = nowMs;
        this.evaluateProximityPrompts();
      }
    }

    this.animateQQs(dt, timeSec, simDt > 0);
    this.updateGameplayCamera(dt);

    // Sync 3D Spatial Audio Listener, woodland/cavern atmosphere, & adaptive QQ Land music
    this.camera.getWorldDirection(_v1);
    this.audio.updateListener(this.px, this.py + 1.4, this.pz, _v1.x, _v1.y, _v1.z);
    if (this.inCavern) {
      // Echoing subterranean acoustics inside Prism Grotto (ducks outdoor music, silences surface wind/water/wildlife!)
      this.audio.tickAtmosphere(dt, 'starlit_dusk', this.px, this.pz, 0, true);
      this.audio.tickMusic(selectMusicMood('starlit_dusk', null, false), false, Number.POSITIVE_INFINITY);
    } else {
      this.audio.tickAtmosphere(dt, this.timeOfDay, this.px, this.pz, fuelRatio);
      const banditDist =
        this.gameMode === 'cozy'
          ? Number.POSITIVE_INFINITY
          : Math.hypot(this.px - this.thiefX, this.pz - this.thiefZ);
      this.audio.tickMusic(
        selectMusicMood(
          this.timeOfDay,
          this.gameMode === 'cozy' ? null : this.thiefState,
          this.partyActive,
        ),
        false,
        banditDist,
      );
    }

    // Throttled HUD snapshot push (cadence scaled per device tier unless dirty)
    if (this.hudDirty || nowMs - this.lastHudPushMs >= this.perfBudget.hudPushIntervalMs) {
      this.pushHudSnapshot(false, nowMs);
    }
  }

  private updateBuffsAndCooldowns(dt: number): void {
    const cd = this.rules.slotCooldowns;
    cd[0] = Math.max(0, cd[0] - dt);
    cd[1] = Math.max(0, cd[1] - dt);
    cd[2] = Math.max(0, cd[2] - dt);

    const b = this.rules.activeBuffs;
    b.trueSightSec = Math.max(0, b.trueSightSec - dt);
    b.galeLeapSec = Math.max(0, b.galeLeapSec - dt);
    b.hazardWardSec = Math.max(0, b.hazardWardSec - dt);
    b.harmonyCallSec = Math.max(0, b.harmonyCallSec - dt);
    b.swiftPawsSec = Math.max(0, b.swiftPawsSec - dt);
    b.seekerPulseSec = Math.max(0, b.seekerPulseSec - dt);
    b.banditStunSec = Math.max(0, b.banditStunSec - dt);
    b.ribbonSwimSec = Math.max(0, b.ribbonSwimSec - dt);
    b.somersaultDashSec = Math.max(0, b.somersaultDashSec - dt);

    this.playerRig.wardDome.visible = b.hazardWardSec > 0;
    if (b.hazardWardSec > 0) {
      this.playerRig.wardDome.rotation.y += dt * 1.4;
    }

    if (b.seekerPulseSec > 0 && this.seekerTargetId) {
      this.seekerTrailTimer += dt;
      if (this.seekerTrailTimer > 1.35) {
        this.seekerTrailTimer = 0;
        const target = this.getActiveQQRuntimes().find(
          (r) => r.def.id === this.seekerTargetId && !r.collected,
        );
        if (target) {
          this.spawnSeekerFireflyTrail(target.def.qqPosition);
        }
      }
    }
  }

  private updatePlayerPhysics(dt: number): void {
    // Keyboard camera yaw assist ([ / ])
    if (this.keys.has('BracketLeft')) this.camYaw += dt * 1.8;
    if (this.keys.has('BracketRight')) this.camYaw -= dt * 1.8;

    let kbX = 0;
    let kbZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;

    const combined = combineMovementInput(
      { x: kbX, z: kbZ },
      { x: this.touchMoveX, z: this.touchMoveZ },
    );
    const moving = combined.magnitude > 0.01;
    const sprinting =
      moving &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprinting) &&
      this.stamina > 2;

    const freeStamina =
      this.rules.activeBuffs.swiftPawsSec > 0 ||
      this.rules.activeBuffs.ribbonSwimSec > 0 ||
      this.rules.activeBuffs.somersaultDashSec > 0;
    if (sprinting && !freeStamina) {
      this.stamina = Math.max(0, this.stamina - dt * 24);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (freeStamina ? 45 : 22));
    }

    const baseSpeed = 8.6;
    const sprintMult = sprinting ? 1.46 : 1.0;
    const swiftMult =
      this.rules.activeBuffs.swiftPawsSec > 0
        ? 1.28 + (this.activePotency.swift - 1) * 0.28
        : 1.0;
    const ribbonMult =
      this.rules.activeBuffs.ribbonSwimSec > 0
        ? 1.24 + (this.activePotency.swift - 1) * 0.24
        : 1.0;
    const somersaultMult =
      this.rules.activeBuffs.somersaultDashSec > 0
        ? 1.34 + (this.activePotency.swift - 1) * 0.28
        : 1.0;
    const maxSpeed = baseSpeed * sprintMult * Math.max(swiftMult, ribbonMult, somersaultMult);

    this.portalCooldownSec = Math.max(0, this.portalCooldownSec - dt);
    const onIceNow = !this.inCavern && this.grounded && isOnFrozenSkatingPond(this.px, this.pz);

    let targetVx = 0;
    let targetVz = 0;
    if (moving) {
      const nx = combined.x / combined.magnitude;
      const nz = combined.z / combined.magnitude;
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      // Camera-relative world XZ movement (scaled by analog stick magnitude)
      const wx = nx * cosY + nz * sinY;
      const wz = -nx * sinY + nz * cosY;
      const analogSpeed = maxSpeed * combined.magnitude;
      targetVx = wx * analogSpeed;
      targetVz = wz * analogSpeed;

      // Smoothly turn player toward movement vector (slightly silkier turn feel while skating on ice)
      const desiredYaw = Math.atan2(-wx, -wz);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-(onIceNow ? 8.0 : 14) * dt));
    }

    let iceCarveSlip = 0;
    let targetBankLean = 0;
    if (onIceNow) {
      const skate = stepIceSkatingVelocity({
        vx: this.vx,
        vz: this.vz,
        targetVx,
        targetVz,
        moving,
        maxGroundSpeed: maxSpeed,
        dt,
      });
      this.vx = skate.vx;
      this.vz = skate.vz;
      iceCarveSlip = skate.carveSlip;
      targetBankLean = skate.bankLean;

      // Gently align facing along glide vector while coasting freely on the ice pond
      if (!moving && skate.speed > 0.75) {
        const glideYaw = Math.atan2(-this.vx, -this.vz);
        let diff = glideYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-5.0 * dt));
      }
    } else {
      const accel = this.grounded ? 16 : 6.5;
      const dampT = 1 - Math.exp(-accel * dt);
      this.vx = THREE.MathUtils.lerp(this.vx, targetVx, dampT);
      this.vz = THREE.MathUtils.lerp(this.vz, targetVz, dampT);
    }
    this.iceBankLean = THREE.MathUtils.lerp(this.iceBankLean, targetBankLean, 1 - Math.exp(-9 * dt));

    // Coyote time, jump buffer, & Gale Leap mid-air double-jump
    if (this.grounded) {
      this.coyoteTimer = 0.11;
      this.airJumpsRemaining = this.rules.activeBuffs.galeLeapSec > 0 ? 1 : 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      const boosted = this.rules.activeBuffs.galeLeapSec > 0;
      this.vy = boosted ? 12.2 + (this.activePotency.gale - 1) * 2.6 : 8.8;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 0.84;
      this.squashY = 1.2;
      this.audio.playJump(boosted);
      this.spawnBurst(this.px, this.py + 0.12, this.pz, boosted ? 0x99f6e4 : 0xe9e2cc, boosted ? 10 : 5, 2.2, 0.45, 0.75);
    } else if (
      this.jumpBufferTimer > 0 &&
      this.rules.activeBuffs.galeLeapSec > 0 &&
      this.airJumpsRemaining > 0
    ) {
      // Mid-air wind double-jump powered by Gale Leap
      this.airJumpsRemaining -= 1;
      this.vy = 10.8 + (this.activePotency.gale - 1) * 2.2;
      this.jumpBufferTimer = 0;
      this.squashX = 0.8;
      this.squashY = 1.24;
      this.audio.playJump(true);
      this.spawnBurst(this.px, this.py + 0.15, this.pz, 0x6ee7b7, 14, 3.0, 0.55, 0.9);
    }

    // Gravity
    this.vy -= 23.5 * dt;

    // Integrate XZ & apply circular playable boundary + solid colliders
    let nextX = this.px + this.vx * dt;
    let nextZ = this.pz + this.vz * dt;

    // Keep inside natural valley perimeter (or enclosed Prism Grotto cavern rim!)
    const radial = Math.hypot(nextX, nextZ);
    const maxR = this.inCavern ? CAVERN_PLAYABLE_RADIUS - 1.2 : PLAYABLE_RADIUS - 2.0;
    if (radial > maxR) {
      const s = maxR / radial;
      nextX *= s;
      nextZ *= s;
    }

    // Resolve horizontal colliders & check standable perched platform topY (squared-distance fast reject!)
    let platformY = -999;
    const playerRadius = 0.45;
    const activeColliders = this.inCavern ? this.cavernColliders : this.solidColliders;
    for (let i = 0; i < activeColliders.length; i++) {
      const col = activeColliders[i];
      if (col.maxY !== undefined && this.py >= col.maxY) continue;
      const dx = nextX - col.x;
      const dz = nextZ - col.z;
      const maxCheckR = col.r + playerRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq >= maxCheckR * maxCheckR) continue;
      const dist = Math.sqrt(dSq);

      if (col.topY !== undefined && dist < col.r + 0.35 && this.py >= col.topY - 0.55) {
        platformY = Math.max(platformY, col.topY);
      } else if (dist < maxCheckR && dist > 0.0001) {
        const push = (maxCheckR - dist) / dist;
        nextX += dx * push;
        nextZ += dz * push;
      }
    }

    // Keep player neatly inside the wooden railings while crossing the Crystal Creek Footbridge
    if (!this.inCavern) {
      const bridgeClamp = constrainToBridgeRails(nextX, nextZ, this.py, playerRadius);
      nextX = bridgeClamp.x;
      nextZ = bridgeClamp.z;
    }

    this.px = nextX;
    this.pz = nextZ;
    this.py += this.vy * dt;

    // Seamless walk-through portal transition behind the Rainbow Waterfall & at Prism Grotto's Return Arch!
    if (this.portalCooldownSec <= 0) {
      if (!this.inCavern) {
        const wfPortal = getWaterfallPortalWorldCoords();
        if (Math.hypot(this.px - wfPortal.x, this.pz - wfPortal.z) < WATERFALL_PORTAL_TRIGGER_RADIUS) {
          this.enterPrismGrotto();
          return;
        }
      } else {
        if (
          Math.hypot(this.px - CAVERN_RETURN_PORTAL_COORDS.x, this.pz - CAVERN_RETURN_PORTAL_COORDS.z) <
          CAVERN_PORTAL_TRIGGER_RADIUS
        ) {
          this.exitPrismGrotto();
          return;
        }
      }
    }

    const terrainY = this.activeWalkableHeightAt(this.px, this.pz);
    const activeMushroomDefs = this.inCavern ? this.cavernBouncyMushroomDefs : this.bouncyMushroomDefs;
    const activeMushrooms = this.inCavern ? this.cavernBouncyMushrooms : this.bouncyMushrooms;
    // Cushioned standable summit dome atop the tallest Red Panda / Crystal Bat Giant Mushroom!
    const summitCheck = checkSummitMushroomPlatform(
      this.px,
      this.py,
      this.pz,
      this.vy,
      activeMushroomDefs,
    );
    if (summitCheck.onSummit) {
      platformY = Math.max(platformY, summitCheck.surfaceY);
    }
    // Swift Paws & QQ Axolotl's Ribbon-Swim allow skimming smoothly across Crystal Creek & Rainbow Waterfall Cove!
    const ribbonActive = !this.inCavern && this.rules.activeBuffs.ribbonSwimSec > 0;
    const skimmingWater =
      !this.inCavern &&
      ((ribbonActive && terrainY < WATER_LEVEL + 0.08) ||
        (this.rules.activeBuffs.swiftPawsSec > 0 && this.pz > 14 && terrainY < WATER_LEVEL + 0.05));
    const waterSurfaceY = skimmingWater ? WATER_LEVEL + 0.06 : -999;
    const floorY = Math.max(terrainY, platformY, waterSurfaceY);

    if (skimmingWater && Math.hypot(this.vx, this.vz) > 1.5) {
      this.waterSkimSprayTimer += dt;
      if (this.waterSkimSprayTimer > 0.11) {
        this.waterSkimSprayTimer = 0;
        this.spawnBurst(
          this.px,
          WATER_LEVEL + 0.12,
          this.pz,
          ribbonActive ? 0xf9a8d4 : 0x7dd3fc,
          3,
          1.8,
          0.35,
          0.65,
        );
      }
    }

    // Giant pink & cyan bouncy mushroom trampolines across the valley & Prism Grotto!
    this.mushroomBounceCooldown = Math.max(0, this.mushroomBounceCooldown - dt);
    const mushroomBounce = checkMushroomTrampolineBounce({
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerVy: this.vy,
      mushrooms: activeMushroomDefs,
      cooldownSec: this.mushroomBounceCooldown,
    });
    if (mushroomBounce.bounced && mushroomBounce.mushroom) {
      this.py = mushroomBounce.landingY;
      this.vy = mushroomBounce.launchVy;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 0.78;
      this.squashY = 1.28;
      this.mushroomBounceCooldown = 0.28;
      this.playerIdleSec = 0;
      this.triggerMushroomBounceEffect(mushroomBounce.mushroom.id, false);
      if (this.coopRole === 'guest') {
        this.sendCoopIntent({ kind: 'mushroomBounce', mushroomId: mushroomBounce.mushroom.id });
      }
    }

    const wasGrounded = this.grounded;
    const impactVy = this.vy;
    const nextWaterCheck = this.inCavern
      ? getCavernWaterAt(this.px, Math.min(this.py, floorY), this.pz)
      : getWaterBodyAt(
          this.px,
          Math.min(this.py, floorY),
          this.pz,
          this.layout.seedNumber,
        );
    if (this.py <= floorY) {
      this.py = floorY;
      if (!wasGrounded && impactVy < -3.5) {
        this.squashX = 1.22;
        this.squashY = 0.78;
        if (summitCheck.onSummit && summitCheck.mushroom) {
          const summitBm = activeMushrooms.find((m) => m.def.id === summitCheck.mushroom!.id);
          if (summitBm) summitBm.squashElapsed = 0.14;
          this.audio.playAbilityCast();
          this.spawnBurst(this.px, this.py + 0.15, this.pz, 0xfde047, 14, 3.6, 0.75, 0.95);
        } else if (!this.inCavern && isOnFrozenSkatingPond(this.px, this.pz)) {
          this.audio.playIceSkateGlide?.(0.95, true);
          this.spawnBurst(this.px, this.py + 0.08, this.pz, 0xbae6fd, 8, 2.3, 0.45, 0.75);
        } else if (!nextWaterCheck.inWater) {
          this.audio.playFootstep(
            this.inCavern || isOnCreekBridge(this.px, this.pz) || distanceToTrail(this.px, this.pz) < 2.6,
            this.inCavern ? 'cavern_rock' : 'default',
          );
          this.spawnBurst(this.px, this.py + 0.08, this.pz, this.inCavern ? 0xc4b5fd : 0xded4bc, 4, 1.6, 0.35, 0.65);
        }
      }
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Real CC0 water splash SFX & droplet burst whenever entering Crystal Creek, Rainbow Waterfall Cove, Sunspire Oasis, or Prism Grotto Crystal Pool!
    this.waterSplashCooldown = Math.max(0, this.waterSplashCooldown - dt);
    const waterContact = this.inCavern
      ? getCavernWaterAt(this.px, this.py, this.pz)
      : getWaterBodyAt(this.px, this.py, this.pz, this.layout.seedNumber);
    if (!this.wasInWater && waterContact.inWater && this.waterSplashCooldown <= 0) {
      const entrySpeed = Math.max(Math.abs(impactVy), Math.hypot(this.vx, this.vz) * 0.65);
      const splashIntensity = Math.max(0.45, Math.min(1.0, 0.42 + entrySpeed * 0.075));
      this.audio.playWaterEntrySplash(splashIntensity);
      const dropletCount = Math.round(8 + splashIntensity * 10);
      const dropletColor = this.inCavern
        ? 0x67e8f9
        : waterContact.body === 'desert_oasis'
          ? 0x5eead4
          : 0x7dd3fc;
      this.spawnBurst(
        this.px,
        waterContact.surfaceY + 0.1,
        this.pz,
        dropletColor,
        dropletCount,
        2.6 + splashIntensity * 1.9,
        0.55,
        0.85,
      );
      this.spawnBurst(
        this.px,
        waterContact.surfaceY + 0.16,
        this.pz,
        0xe0f2fe,
        Math.max(4, Math.floor(dropletCount * 0.5)),
        2.0 + splashIntensity * 1.4,
        0.45,
        0.7,
      );
      this.waterSplashCooldown = 0.42;
    }
    this.wasInWater = waterContact.inWater;

    // Invulnerability flicker decay
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.playerRig.bodyPivot.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.playerRig.bodyPivot.visible = true;
    }

    // Distance-synced walk gait / ice-skating glide audio & icy skate-spray particles
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const skatingOnIce = !this.inCavern && this.grounded && isOnFrozenSkatingPond(this.px, this.pz);
    this.iceCarveSfxCooldown = Math.max(0, this.iceCarveSfxCooldown - dt);

    if (this.grounded && horizSpeed > 0.35) {
      this.walkDistance += horizSpeed * dt;
      const stepSpacing = skatingOnIce ? 2.85 : 2.05;
      if (this.walkDistance - this.lastStepDist > stepSpacing) {
        this.lastStepDist = this.walkDistance;
        if (skatingOnIce) {
          this.audio.playIceSkateGlide?.(Math.min(1, horizSpeed / 8.5), false);
        } else {
          this.audio.playFootstep(
            this.inCavern ||
              isOnCreekBridge(this.px, this.pz) ||
              distanceToTrail(this.px, this.pz) < 2.6 ||
              Math.hypot(this.px, this.pz) < 9,
            waterContact.inWater ? 'puddle' : this.inCavern ? 'cavern_rock' : 'default',
          );
        }
      }
    }

    if (skatingOnIce && horizSpeed > 1.35) {
      this.iceSprayTimer += dt;
      const carvingHard = iceCarveSlip > 0.42 && horizSpeed > 3.0;
      const sprayInterval = carvingHard
        ? this.mats.lightweightPbr
          ? 0.08
          : 0.055
        : this.mats.lightweightPbr
          ? 0.13
          : 0.085;
      if (this.iceSprayTimer >= sprayInterval) {
        this.iceSprayTimer = 0;
        this.spawnBurst(
          this.px,
          this.py + 0.07,
          this.pz,
          carvingHard ? 0xf0f9ff : 0xbae6fd,
          carvingHard ? 4 : 2,
          carvingHard ? 2.2 : 1.15,
          carvingHard ? 0.42 : 0.3,
          carvingHard ? 0.68 : 0.48,
        );
      }
      if (carvingHard && this.iceCarveSfxCooldown <= 0) {
        this.iceCarveSfxCooldown = 0.34;
        this.audio.playIceSkateGlide?.(Math.min(1.1, 0.55 + iceCarveSlip * 0.6), true);
      }
    }

    // Gentle Wayfinding Assist: standing still >= 2.5s emits glowing golden sparkles drifting toward nearest unfound QQ
    if (!moving && this.grounded && horizSpeed < 0.25 && !this.windowPeekActive && !this.partyActive) {
      this.playerIdleSec += dt;
      const assist = evaluateWayfindingAssist(
        this.px,
        this.pz,
        this.playerIdleSec,
        this.inCavern ? this.layout.cavernQQs : this.layout.qqs,
        this.rules.collectedIds,
      );
      if (assist.active) {
        this.wayfindingSparkleTimer -= dt;
        if (this.wayfindingSparkleTimer <= 0) {
          this.wayfindingSparkleTimer = this.mats.lightweightPbr ? 0.24 : 0.16;
          for (let i = 0; i < 2; i++) {
            const perpX = -assist.dirZ;
            const perpZ = assist.dirX;
            const lateral = (Math.random() - 0.5) * 0.55;
            const lead = 0.55 + i * 0.45;
            this.spawnQQMagicParticle(
              this.px + assist.dirX * lead + perpX * lateral,
              this.py + 1.05 + Math.random() * 0.45,
              this.pz + assist.dirZ * lead + perpZ * lateral,
              assist.dirX * (2.6 + Math.random() * 1.1) + perpX * lateral * 0.4,
              0.38 + Math.random() * 0.35,
              assist.dirZ * (2.6 + Math.random() * 1.1) + perpZ * lateral * 0.4,
              i === 0 ? 0xfde047 : 0xffd166,
              0.32 + Math.random() * 0.12,
              1.35 + Math.random() * 0.35,
              0,
              0.08,
            );
          }
        }
      }
    } else {
      this.playerIdleSec = 0;
      this.wayfindingSparkleTimer = 0;
    }

    const gait = Math.sin(this.walkDistance * (skatingOnIce ? 1.45 : 3.1));
    const swing = this.grounded ? Math.min(1, horizSpeed / 6.5) * 0.65 : 0.25;
    if (skatingOnIce && horizSpeed > 0.65) {
      if (moving) {
        // Long sweeping skate pushes across the ice
        this.playerRig.leftLeg.rotation.x = gait * swing * 0.85;
        this.playerRig.rightLeg.rotation.x = -gait * swing * 0.85;
        this.playerRig.leftArm.rotation.x = -gait * swing * 0.42;
        this.playerRig.rightArm.rotation.x = gait * swing * 0.42;
      } else {
        // Graceful one-foot coasting glide pose when sliding freely
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftLeg.rotation.x, -0.34, 1 - Math.exp(-10 * dt));
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightLeg.rotation.x, 0.24, 1 - Math.exp(-10 * dt));
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftArm.rotation.x, -0.12, 1 - Math.exp(-10 * dt));
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightArm.rotation.x, 0.12, 1 - Math.exp(-10 * dt));
      }
    } else {
      this.playerRig.leftLeg.rotation.x = gait * swing;
      this.playerRig.rightLeg.rotation.x = -gait * swing;
      this.playerRig.leftArm.rotation.x = -gait * swing * 0.65;
      this.playerRig.rightArm.rotation.x = gait * swing * 0.65;
    }
    this.animatePlayerCrownAndIdle(this.elapsedSec, horizSpeed, dt);
    if (skatingOnIce && horizSpeed > 0.65) {
      const glideWeight = Math.min(1, (horizSpeed - 0.65) / 3.5);
      this.playerRig.bodyPivot.rotation.z = this.iceBankLean * 0.28;
      this.playerRig.leftArm.rotation.z = 0.52 * glideWeight;
      this.playerRig.rightArm.rotation.z = -0.52 * glideWeight;
    }
    if (this.playerSomersaultTimer > 0) {
      this.playerSomersaultTimer = Math.max(0, this.playerSomersaultTimer - dt);
      const t = 1 - this.playerSomersaultTimer / 0.68;
      this.playerRig.bodyPivot.rotation.x = -t * Math.PI * 2;
    } else {
      this.playerRig.bodyPivot.rotation.x = THREE.MathUtils.lerp(
        this.playerRig.bodyPivot.rotation.x,
        0,
        1 - Math.exp(-16 * dt),
      );
    }
    this.playerRig.scarfTail.rotation.x = 0.25 + Math.min(0.6, horizSpeed * 0.05) + Math.sin(this.elapsedSec * 6) * 0.08;

    const sqDamp = 1 - Math.exp(-12 * dt);
    this.squashX = THREE.MathUtils.lerp(this.squashX, 1, sqDamp);
    this.squashY = THREE.MathUtils.lerp(this.squashY, 1, sqDamp);
    this.playerRig.bodyPivot.scale.set(this.squashX, this.squashY, this.squashX);

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    // Keep contact shadow flush with ground below player even while jumping
    const heightAboveFloor = Math.max(0, this.py - floorY);
    this.playerRig.shadowDisc.position.y = -heightAboveFloor + 0.03;
    const shadowScale = Math.max(0.45, 1 - heightAboveFloor * 0.14);
    this.playerRig.shadowDisc.scale.setScalar(shadowScale);
  }

  private animatePlayerCrownAndIdle(timeSec: number, horizSpeed: number, dt: number): void {
    // Cancel active emote cleanly if the player starts running or jumping
    if (this.localEmoteId && (horizSpeed > 0.85 || !this.grounded)) {
      this.localEmoteId = null;
      this.localEmoteElapsedSec = 0;
      this.hudDirty = true;
    }

    const miniDancing =
      !this.partyActive &&
      this.miniCelebrationTimer > 0 &&
      isInsideSafeHaven(this.px, this.pz) &&
      horizSpeed < 0.45;
    if (this.localEmoteId && horizSpeed <= 0.85) {
      const sample = evaluateEmoteMotion(this.localEmoteId, this.localEmoteElapsedSec);
      if (sample.finished) {
        this.localEmoteId = null;
        this.localEmoteElapsedSec = 0;
        this.hudDirty = true;
      } else {
        this.playerRig.bodyPivot.position.y = sample.bodyHopY;
        this.playerRig.bodyPivot.rotation.z = Math.sin(timeSec * 4.5) * 0.08;
        this.playerRig.root.rotation.y = this.playerYaw + sample.bodySpinY;
        this.playerRig.leftArm.rotation.z = sample.leftArmZ;
        this.playerRig.rightArm.rotation.z = sample.rightArmZ;
        if (sample.sparkleBurst && this.localEmoteElapsedSec - this.lastEmoteSparkleSec > 0.45) {
          this.lastEmoteSparkleSec = this.localEmoteElapsedSec;
          const def = getGuardianEmote(this.localEmoteId);
          this.spawnBurst(this.px, this.py + 1.55, this.pz, def.sparkleHex, 8, 2.8, 0.7, 0.85);
        }
      }
    } else if ((this.partyActive && horizSpeed < 0.45) || miniDancing) {
      const beat = getDanceBeat(this.partyActive ? this.partyElapsedSec : this.miniCelebrationElapsed);
      const bounce = Math.abs(Math.sin(beat * Math.PI)) * (this.partyActive ? 0.16 : 0.12);
      const sway = Math.sin(beat * Math.PI) * (this.partyActive ? 0.14 : 0.1);
      this.playerRig.bodyPivot.position.y = bounce;
      this.playerRig.bodyPivot.rotation.z = sway;
      this.playerRig.leftArm.rotation.z = 0.45 + Math.sin(beat * Math.PI * 2) * 0.45;
      this.playerRig.rightArm.rotation.z = -0.45 + Math.sin(beat * Math.PI * 2) * 0.45;
    } else {
      const cheerBob = Math.sin(timeSec * 3.6) * (horizSpeed < 0.4 ? 0.12 : 0.05);
      const idleDamp = 1 - Math.exp(-13 * dt);
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.lerp(this.playerRig.bodyPivot.position.y, 0, idleDamp);
      this.playerRig.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.playerRig.bodyPivot.rotation.z, 0, idleDamp);
      this.playerRig.leftArm.rotation.z = cheerBob;
      this.playerRig.rightArm.rotation.z = -cheerBob;
    }
    for (let i = 0; i < this.playerRig.crownSparks.length; i++) {
      const spark = this.playerRig.crownSparks[i];
      const baseY = (spark.userData.baseY as number) ?? spark.position.y;
      const phase = timeSec * (this.partyActive ? 6.5 : 4.2) + i * 1.15;
      spark.position.y = baseY + Math.sin(phase) * (this.partyActive ? 0.06 : 0.032);
      const pulse = 0.88 + Math.sin(phase * 1.4) * (this.partyActive ? 0.34 : 0.2);
      spark.scale.x = 0.55 * pulse;
      spark.scale.z = 0.55 * pulse;
    }
  }

  private updateCompanionFollower(dt: number, timeSec: number): void {
    if (!this.companionRig) return;
    // Hover gently beside player's right shoulder
    const sideAngle = this.playerYaw + Math.PI * 0.35;
    const targetX = this.px + Math.cos(sideAngle) * 1.15;
    const targetZ = this.pz - Math.sin(sideAngle) * 1.15;
    const floorUnderCompanion = this.activeWalkableHeightAt(targetX, targetZ);
    const targetY =
      Math.max(this.py + 0.55, floorUnderCompanion + 0.48) + Math.sin(timeSec * 3.4) * 0.14;

    const d = 1 - Math.exp(-6.5 * dt);
    this.companionRig.root.position.x = THREE.MathUtils.lerp(this.companionRig.root.position.x, targetX, d);
    const lerpedY = THREE.MathUtils.lerp(this.companionRig.root.position.y, targetY, d);
    const liveFloor = this.activeWalkableHeightAt(
      this.companionRig.root.position.x,
      this.companionRig.root.position.z,
    );
    this.companionRig.root.position.y = Math.max(lerpedY, liveFloor + 0.35);
    this.companionRig.root.position.z = THREE.MathUtils.lerp(this.companionRig.root.position.z, targetZ, d);
    this.companionRig.root.rotation.y = this.playerYaw;
    if (this.companionRig.haloMesh) {
      this.companionRig.haloMesh.rotation.y += dt * 1.8;
    }

    const compQQ = this.companionId ? this.findQQById(this.companionId) ?? null : null;
    if (compQQ) {
      const playerSpeed = Math.hypot(this.vx, this.vz);
      const isPreparingStun =
        compQQ.dna.archetype === 'hero_otter' &&
        (this.rules.activeBuffs.banditStunSec > 0 || this.thiefState === 'stunned');
      this.applyQQRigPersonality(
        this.companionRig,
        compQQ,
        dt,
        timeSec,
        0.5,
        isPreparingStun ? 'scramble_react' : 'happy_camp',
        1.8,
        0,
        isPreparingStun ? 0.65 : 0,
      );
      if (this.companionRig.capeMesh) {
        this.companionRig.capeMesh.rotation.x =
          0.12 + Math.min(0.45, playerSpeed * 0.06) + Math.sin(timeSec * 8.5) * (0.06 + playerSpeed * 0.015);
      }

      const profile = selectQQParticleProfile(compQQ.dna.archetype, compQQ.rarity, compQQ.dna.divineFinish);
      const perfMult = this.mats.lightweightPbr ? 1.45 : 1.0;
      const speedFactor = playerSpeed > 0.8 || isPreparingStun ? 1 / profile.trailBoost : 1.0;
      this.companionParticleTimer -= dt;
      if (this.companionParticleTimer <= 0) {
        this.companionParticleTimer = profile.emitIntervalSec * perfMult * speedFactor;
        this.emitSpeciesAmbientParticle(
          compQQ,
          this.companionRig.root.position.x,
          this.companionRig.root.position.y,
          this.companionRig.root.position.z,
          playerSpeed > 0.8,
        );
      }
    }
    this.animateDivineFinishRig(this.companionRig, timeSec, 0.5);
  }

  /**
   * Drives expressive eyes (blinks, "^ ^" happy squints, curious darting pupils),
   * gentle breathing scale pulses, asymmetric ear twitches, Pufferfish internal
   * bioluminescence, and Hero Otter explorer cape flutter on any QQ rig.
   */
  private applyQQRigPersonality(
    rig: QQVisualRig,
    qq: QQCreature,
    dt: number,
    timeSec: number,
    phaseOffset: number,
    behavior: QQBehaviorMode,
    playerDist: number,
    relativeYaw: number,
    reactTimer: number,
    skipBodyScale = false,
  ): ReturnType<typeof evaluateCreatureIdleMotion> {
    const motion = evaluateCreatureIdleMotion({
      timeSec,
      phaseOffset,
      behavior,
      reactTimer,
      archetype: qq.dna.archetype,
    });

    if (!skipBodyScale) {
      const s = rig.baseScale;
      rig.bodyGroup.scale.set(
        s * motion.breathScaleXZ,
        s * motion.breathScaleY,
        s * motion.breathScaleXZ,
      );
    }

    // Asymmetric natural ear twitches
    if (rig.ears.length >= 2) {
      const baseL = (rig.ears[0].userData.baseRotZ as number | undefined) ?? 0;
      const baseR = (rig.ears[1].userData.baseRotZ as number | undefined) ?? 0;
      rig.ears[0].rotation.z = baseL + motion.earTwitchL;
      rig.ears[1].rotation.z = baseR + motion.earTwitchR;
    }

    // Hero Otter weathered cape gentle upward breeze flutter (never dips through torso)
    if (rig.capeMesh) {
      const flutter = Math.abs(Math.sin(timeSec * 3.8 + phaseOffset)) * 0.085;
      rig.capeMesh.rotation.x = -(flutter + (behavior === 'scramble_react' ? 0.18 : 0));
    }

    // Pufferfish soft pulsing internal bioluminescent core
    if (rig.innerGlowCore) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.1 + phaseOffset * 1.4);
      rig.innerGlowCore.scale.setScalar(0.94 + pulse * 0.12);
      const coreMat = rig.innerGlowCore.material as THREE.MeshStandardMaterial;
      coreMat.emissiveIntensity = 0.85 + pulse * 0.55;
    }

    // Orbiting translucent water bubbles / floating ambient orbs (zero per-frame allocations!)
    if (rig.ambientOrbs) {
      for (let i = 0; i < rig.ambientOrbs.length; i++) {
        const orb = rig.ambientOrbs[i];
        const baseAngle = (orb.userData.baseAngle as number) ?? i * 1.05;
        const orbitRadius = (orb.userData.orbitRadius as number) ?? 0.55;
        const baseY = (orb.userData.baseY as number) ?? 0.7;
        const bobSpeed = (orb.userData.bobSpeed as number) ?? 2.0;
        const ang = baseAngle + timeSec * 0.42 + phaseOffset * 0.5;
        orb.position.set(
          Math.cos(ang) * orbitRadius,
          baseY + Math.sin(timeSec * bobSpeed + i * 1.3 + phaseOffset) * 0.075,
          Math.sin(ang) * orbitRadius,
        );
      }
    }

    // Living Bioluminescent Skin / Crystal-Vein Shimmer (Glow Gecko rosettes, Crystal Bat patagium, Pangolin rose-quartz!)
    if (rig.emissivePulseMat && !rig.divineFinish) {
      const bioFreq =
        qq.dna.archetype === 'qq_glow_gecko'
          ? behavior === 'scramble_react' || behavior === 'party_dance'
            ? 5.8
            : 2.9
          : 2.4;
      const bioWave = 0.5 + 0.5 * Math.sin(timeSec * bioFreq + phaseOffset * 1.7);
      const baseEm = qq.dna.archetype === 'qq_amethyst_pangolin' ? 0.36 : 0.66;
      const boostEm = qq.dna.archetype === 'qq_glow_gecko' ? 0.56 : 0.42;
      rig.emissivePulseMat.emissiveIntensity = baseEm + bioWave * boostEm;
    }

    // Glow Gecko pulsing gular throat pouch (authentic amphibian/gecko breathing!)
    if (rig.throatSac) {
      const gularRate = behavior === 'scramble_react' || behavior === 'party_dance' ? 8.2 : 4.4;
      const gularPulse = 0.5 + 0.5 * Math.sin(timeSec * gularRate + phaseOffset * 2.1);
      rig.throatSac.scale.set(
        1.12 + gularPulse * 0.14,
        0.48 + gularPulse * 0.24,
        1.18 + gularPulse * 0.08,
      );
    }

    // Two-Stage Articulated Chiropteran Figure-8 Wingbeat for Crystal Bat (`wings` shoulder + `wingWrists` hand-fan!)
    if (rig.wingWrists && rig.wings.length >= 2 && rig.wingWrists.length >= 2) {
      const flapExcited =
        behavior === 'party_dance' || behavior === 'scramble_react'
          ? 1.35
          : behavior === 'sleeping_curled'
            ? 0.22
            : 1.0;
      const flapSpeed = behavior === 'party_dance' ? 10.5 : behavior === 'scramble_react' ? 12.0 : 7.8;
      const flapPhase = timeSec * flapSpeed + phaseOffset * 2.2;
      for (let i = 0; i < 2; i++) {
        const wing = rig.wings[i];
        const wrist = rig.wingWrists[i];
        const side = (wrist.userData.side as number | undefined) ?? (i === 0 ? -1 : 1);
        // Inner shoulder power stroke: dihedral lift + forward/back figure-8 rowing sweep
        const shoulderFlap = -0.14 + Math.sin(flapPhase) * 0.42 * flapExcited;
        const shoulderSweep = Math.cos(flapPhase) * 0.22 * flapExcited;
        wing.rotation.z = -side * shoulderFlap;
        wing.rotation.y = -side * shoulderSweep;
        wing.rotation.x = Math.sin(flapPhase) * 0.12 * flapExcited;

        // Delayed 2nd-joint wrist & finger-fan articulation (folds softly on upstroke, snaps open on downstroke!)
        const wristFlap = -0.06 + Math.sin(flapPhase - 0.92) * 0.44 * flapExcited;
        const wristTwist = Math.cos(flapPhase - 0.55) * 0.18 * flapExcited;
        wrist.rotation.z = -side * wristFlap;
        wrist.rotation.y = -side * wristTwist;
      }
    }

    // Two-Stage Travelling S-Wave Tail Articulation (`tail` + `tailTip`) for Glow Gecko, Amethyst Pangolin & Crystal Bat!
    if (rig.tailTip) {
      const isBat = qq.dna.archetype === 'qq_crystal_bat';
      const isPango = qq.dna.archetype === 'qq_amethyst_pangolin';
      if (behavior === 'sleeping_curled' && isPango) {
        // Curl armored lotus tail protectively around the side when sleeping!
        rig.tailTip.rotation.y = 0.68;
        rig.tailTip.rotation.x = 0.32;
      } else if (isBat) {
        // Gentle pendulum lantern lag behind hovering motion
        rig.tailTip.rotation.x = Math.sin(timeSec * 3.8 + phaseOffset) * 0.22;
        rig.tailTip.rotation.z = Math.cos(timeSec * 2.9 + phaseOffset) * 0.18;
      } else {
        const waveRate = behavior === 'party_dance' ? 6.2 : isPango ? 2.8 : 3.4;
        const waveAmp = behavior === 'party_dance' ? 0.52 : behavior === 'scramble_react' ? 0.48 : 0.34;
        rig.tailTip.rotation.y = Math.sin(timeSec * waveRate + phaseOffset * 1.6 - 1.15) * waveAmp;
        rig.tailTip.rotation.x = Math.cos(timeSec * waveRate * 0.65 + phaseOffset) * 0.11;
      }
    }

    // Curious mammalian/reptilian head-pitch sniffing & nodding for Amethyst Pangolin & Glow Gecko
    if (
      (qq.dna.archetype === 'qq_amethyst_pangolin' || qq.dna.archetype === 'qq_glow_gecko') &&
      behavior !== 'party_dance'
    ) {
      const sniffWave =
        behavior === 'sleeping_curled'
          ? 0.28
          : qq.dna.archetype === 'qq_amethyst_pangolin'
            ? 0.08 + Math.sin(timeSec * 2.3 + phaseOffset) * 0.075 + Math.sin(timeSec * 6.8 + phaseOffset) * 0.025
            : -0.04 + Math.sin(timeSec * 1.9 + phaseOffset) * 0.055;
      rig.headGroup.rotation.x = sniffWave;
    }

    // Hypnotic 8-arm ocean-wave undulation for QQ Octopus tentacles (zero allocations!)
    if (rig.tentacles) {
      const excited =
        behavior === 'party_dance' || behavior === 'scramble_react'
          ? 1.85
          : behavior === 'happy_camp'
            ? 1.3
            : behavior === 'sleeping_curled'
              ? 0.35
              : 1.0;
      const waveFreq = 2.65 * (behavior === 'party_dance' ? 1.5 : 1.0);
      for (let i = 0; i < rig.tentacles.length; i++) {
        const arm = rig.tentacles[i];
        const armPhase = timeSec * waveFreq + i * 0.785 + phaseOffset * 1.4;
        arm.rotation.x = Math.sin(armPhase) * 0.14 * excited;
        arm.rotation.z = Math.cos(armPhase * 0.82 + i * 0.5) * 0.09 * excited;
      }
    }

    // Living solar-fire animation for Legendary Star Fawn's Tail of Fire (plumes + rising embers!)
    if (rig.flamePlumes || rig.flameEmbers) {
      const flameExcited =
        behavior === 'party_dance' || behavior === 'scramble_react'
          ? 1.65
          : behavior === 'happy_camp'
            ? 1.15
            : behavior === 'sleeping_curled'
              ? 0.62
              : 1.0;
      if (rig.flamePlumes) {
        for (let i = 0; i < rig.flamePlumes.length; i++) {
          const plume = rig.flamePlumes[i];
          const flick = evaluateFlameTailFlicker(timeSec, i, phaseOffset, flameExcited);
          plume.rotation.set(flick.rotX, flick.rotY, flick.rotZ);
          plume.scale.set(flick.scaleX, flick.scaleY, flick.scaleZ);
        }
      }
      if (rig.flameEmbers) {
        for (let i = 0; i < rig.flameEmbers.length; i++) {
          const ember = rig.flameEmbers[i];
          const pose = evaluateFlameEmberCycle(
            timeSec,
            (ember.userData.phase as number | undefined) ?? i / 6,
            (ember.userData.speed as number | undefined) ?? 0.75,
            (ember.userData.spreadX as number | undefined) ?? 0.06,
            (ember.userData.baseZ as number | undefined) ?? 0.24,
            (ember.userData.riseH as number | undefined) ?? 0.68,
            flameExcited,
          );
          ember.position.set(pose.x, pose.y, pose.z);
          ember.scale.set(0.85 * pose.scale, 1.35 * pose.scale, 0.85 * pose.scale);
          ember.rotation.y = timeSec * 2.8 + i;
        }
      }
    }

    // Expressive animated eyes (blinks, "^ ^" happy squints, concentric spherical gaze tracking)
    if (rig.eyes) {
      const eyeExpr = evaluateEyeExpression({
        timeSec,
        phaseOffset,
        behavior,
        playerDist,
        relativeYaw,
        reactTimer,
      });

      const showHappy = eyeExpr.isHappySquint;
      rig.eyes.leftOpenGroup.visible = !showHappy;
      rig.eyes.rightOpenGroup.visible = !showHappy;
      rig.eyes.leftHappyArc.visible = showHappy;
      rig.eyes.rightHappyArc.visible = showHappy;

      if (!showHappy) {
        // Eyelid stays completely hidden when open and sweeps smoothly from +0.48*PI (top-back)
        // down across +Y to -0.48*PI (front -Z) during blinks or peaceful sleep!
        const showLid = eyeExpr.blinkAmount > 0.03;
        rig.eyes.leftLid.visible = showLid;
        rig.eyes.rightLid.visible = showLid;
        if (showLid) {
          const lidRotX = THREE.MathUtils.lerp(Math.PI * 0.48, -Math.PI * 0.48, eyeExpr.blinkAmount);
          rig.eyes.leftLid.rotation.x = lidRotX;
          rig.eyes.rightLid.rotation.x = lidRotX;
        }

        // Rotate pupilGroup concentrically around eyeball center so iris/pupil/glints
        // glide flush across the sphere with zero clipping or edge distortion
        const targetRotY = -eyeExpr.pupilOffsetX * 0.24;
        const targetRotX = eyeExpr.pupilOffsetY * 0.2;
        const lerpF = 1 - Math.exp(-10 * dt);
        rig.eyes.leftPupilGroup.rotation.y = THREE.MathUtils.lerp(rig.eyes.leftPupilGroup.rotation.y, targetRotY, lerpF);
        rig.eyes.leftPupilGroup.rotation.x = THREE.MathUtils.lerp(rig.eyes.leftPupilGroup.rotation.x, targetRotX, lerpF);
        rig.eyes.rightPupilGroup.rotation.y = THREE.MathUtils.lerp(rig.eyes.rightPupilGroup.rotation.y, targetRotY, lerpF);
        rig.eyes.rightPupilGroup.rotation.x = THREE.MathUtils.lerp(rig.eyes.rightPupilGroup.rotation.x, targetRotX, lerpF);
      }
    }

    return motion;
  }

  private animateDivineFinishRig(rig: QQVisualRig, timeSec: number, phaseOffset: number): void {
    if (rig.divineFinish === 'rainbow' && rig.animatedCoatMat) {
      const hue = ((timeSec * 0.22 + phaseOffset * 0.13) % 1 + 1) % 1;
      rig.animatedCoatMat.color.setHSL(hue, 0.84, 0.62);
      rig.animatedCoatMat.emissive.setHSL(hue, 0.9, 0.45);
      if (rig.animatedBellyMat) {
        const bellyHue = (hue + 0.33) % 1;
        rig.animatedBellyMat.color.setHSL(bellyHue, 0.78, 0.78);
        rig.animatedBellyMat.emissive.setHSL(bellyHue, 0.85, 0.48);
      }
      if (rig.animatedAccentMat) {
        const accentHue = (hue + 0.66) % 1;
        rig.animatedAccentMat.color.setHSL(accentHue, 0.95, 0.6);
        rig.animatedAccentMat.emissive.setHSL(accentHue, 0.98, 0.52);
      }
      const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.color.setHSL(hue, 0.92, 0.64);
    } else if (rig.divineFinish === 'fire' && rig.animatedCoatMat) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 5.2 + phaseOffset);
      rig.animatedCoatMat.emissiveIntensity = 0.58 + pulse * 0.42;
      if (rig.animatedBellyMat) {
        rig.animatedBellyMat.emissiveIntensity = 0.42 + pulse * 0.32;
      }
      if (rig.animatedAccentMat) {
        rig.animatedAccentMat.emissiveIntensity = 0.95 + pulse * 0.55;
      }
    }
  }

  private updateHazards(dt: number, timeSec: number): void {
    for (const h of this.hazardRuntimes) {
      h.calmTimer = Math.max(0, h.calmTimer - dt);
      const isCalmed = h.calmTimer > 0;

      const cyclePos = (timeSec + h.def.phaseOffset) % h.def.cycleSec;
      const norm = cyclePos / h.def.cycleSec;

      // Clear telegraph phase (0.55..0.76) -> Active burst phase (0.76..0.94)
      const isTelegraph = !isCalmed && norm >= 0.55 && norm < 0.76;
      const isActive = !isCalmed && norm >= 0.76 && norm < 0.94;
      const playerDist = Math.hypot(this.px - h.def.x, this.pz - h.def.z);

      if (isTelegraph && !h.wasTelegraph && playerDist < 24) {
        this.audio.playSpatialHazard(h.def.x, h.def.y + 0.8, h.def.z, h.def.kind, true);
      }
      if (isActive && !h.wasActive && playerDist < 26) {
        this.audio.playSpatialHazard(h.def.x, h.def.y + 1.0, h.def.z, h.def.kind, false);
        const burstCol =
          h.def.kind === 'steam_geyser' ? 0xe0f2fe : h.def.kind === 'spore_bloom' ? 0xc084fc : 0x38bdf8;
        this.spawnBurst(h.def.x, h.def.y + 1.0, h.def.z, burstCol, 10, 3.2, 0.7, 0.95);
      }
      h.wasTelegraph = isTelegraph;
      h.wasActive = isActive;

      // Visual telegraph feedback (dimmed calmly when suppressed by Aegis Dew)
      const ringMat = h.rig.telegraphRing.material as THREE.MeshBasicMaterial;
      if (isCalmed) {
        ringMat.opacity = 0.08;
        h.rig.telegraphRing.scale.setScalar(0.75);
        h.rig.coreMesh.scale.setScalar(0.85);
      } else if (isTelegraph) {
        const pulse = (norm - 0.55) / 0.21;
        ringMat.opacity = 0.35 + pulse * 0.55;
        h.rig.telegraphRing.scale.setScalar(0.85 + pulse * 0.22);
        h.rig.coreMesh.scale.setScalar(1 + pulse * 0.32);
      } else if (isActive) {
        ringMat.opacity = 0.85;
        h.rig.telegraphRing.scale.setScalar(1.06);
        h.rig.coreMesh.scale.setScalar(1.2);
      } else {
        ringMat.opacity = 0.16;
        h.rig.telegraphRing.scale.setScalar(0.85);
        h.rig.coreMesh.scale.setScalar(1.0);
      }

      h.rig.activeMesh.visible = isActive;
      if (isActive) {
        const activeT = (norm - 0.76) / 0.18;
        if (h.def.kind === 'arc_crystal') {
          h.rig.activeMesh.scale.setScalar(0.4 + activeT * 0.85);
        } else {
          h.rig.activeMesh.rotation.y += dt * 4.5;
        }

        // Player damage & knockback check (jump over arc_crystal rings!)
        const canJumpOver = h.def.kind === 'arc_crystal' && this.py > h.def.y + 1.05;
        if (playerDist < h.def.radius * 0.92 && !canJumpOver && this.invulnTimer <= 0) {
          const dmgRes = applyHazardDamage(this.rules, 1, this.gameMode);
          if (dmgRes.protectedByCozy) {
            this.invulnTimer = 0.9;
            this.spawnBurst(this.px, this.py + 0.85, this.pz, 0x99f6e4, 8, 2.4, 0.5, 0.8);
          } else if (dmgRes.blockedByWard) {
            this.invulnTimer = 0.9;
            this.audio.playAbilityCast();
            this.spawnBurst(this.px, this.py + 0.9, this.pz, 0x80f0e6, 12, 3.4, 0.6, 0.9);
            this.setStatusBanner(getUi(this.language).bannerAegisAbsorbed, 'azure');
          } else {
            this.rules = dmgRes.state;
            this.invulnTimer = 1.65;
            this.hitstopTimer = 0.055;
            this.trauma = 0.65;
            this.audio.playDamage();
            // Directional knockback away from hazard
            const kx = this.px - h.def.x;
            const kz = this.pz - h.def.z;
            const kLen = Math.hypot(kx, kz) || 1;
            this.vx = (kx / kLen) * 10.5;
            this.vz = (kz / kLen) * 10.5;
            this.vy = 5.4;
            this.grounded = false;
            this.spawnBurst(this.px, this.py + 0.9, this.pz, 0xf87171, 16, 4.2, 0.7, 1.0);
            const ui = getUi(this.language);
            this.setStatusBanner(
              dmgRes.defeated ? ui.bannerHeartsFaded : ui.bannerHazardOuch,
              'crimson',
            );

            if (dmgRes.defeated) {
              clearSavedRun();
              this.endRun = createEndRunSnapshot(
                'defeat',
                this.rules,
                this.layout.qqs,
                this.elapsedSec,
                this.layout.seed,
              );
              this.syncBodyState('gameover');
            }
          }
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        }
      }
    }
  }

  private spawnDroppedResource(kind: ResourceKind, x: number, z: number): void {
    const id = `drop-res-${++this.droppedResourceSeq}-${kind}`;
    const y = Math.max(walkableHeightAt(x, z, this.layout.seedNumber), WATER_LEVEL + 0.08);
    const { root, glowRing } = buildResourceNodeRig(kind, this.mats);
    root.position.set(x, y, z);
    this.worldGroup.add(root);
    this.droppedResources.push({ id, kind, x, y, z, root, glowRing });
  }

  /**
   * Autonomous Sanctuary Passive Abilities for secured Divine QQs:
   * - Timber Whisper leaves Sanctuary on cooldown to collect Wood on its own.
   * - Quarry Astral leaves Sanctuary on cooldown to collect Stone on its own.
   */
  private updateDivineForagers(dt: number, timeSec: number): void {
    // Fast zero-allocation exit when no secured Divine QQ has a foraging passive
    let hasAnyDivine = false;
    for (let i = 0; i < this.campSecuredRigs.length; i++) {
      if (this.campSecuredRigs[i].qq.divinePassive) {
        hasAnyDivine = true;
        break;
      }
    }
    if (!hasAnyDivine) return;

    let resourceCandidates:
      | { id: string; kind: ResourceKind; x: number; z: number; collected: boolean; buried: boolean }[]
      | null = null;
    const getResourceCandidates = () => {
      if (!resourceCandidates) {
        resourceCandidates = this.resourceRuntimes.map((r) => ({
          id: r.def.id,
          kind: r.def.kind,
          x: r.def.x,
          z: r.def.z,
          collected: r.collected,
          buried: r.buried,
        }));
      }
      return resourceCandidates;
    };

    for (const c of this.campSecuredRigs) {
      const passive = c.qq.divinePassive;
      if (!passive) continue;

      if (c.foragerState === 'resting') {
        c.passiveCooldown = Math.max(0, c.passiveCooldown - dt);
        if (c.passiveCooldown <= 0) {
          const target = findResourceForDivine(
            passive.kind,
            { x: c.homeX, z: c.homeZ },
            getResourceCandidates(),
          );
          if (target) {
            c.foragerState = 'foraging';
            c.targetResourceId = target.id;
            c.rig.root.visible = true;
            c.rig.auraRing.visible = true;
            this.audio.playAbilityCast();
            this.spawnBurst(c.curX, c.curY + 0.7, c.curZ, 0xfef08a, 10, 2.8, 0.6, 0.85);
            const ui = getUi(this.language);
            const label = passive.kind === 'gather_wood' ? ui.woodShort : ui.stoneShort;
            this.setStatusBanner(
              ui.bannerDivineOut(
                c.qq.name,
                getLocalizedDivinePassive(passive.kind, this.language).name,
                label,
              ),
              'gold',
            );
            this.hudDirty = true;
          } else {
            // All nodes of this kind are currently collected or buried by the Bandit
            c.passiveCooldown = 5.5;
          }
        }
        continue;
      }

      if (c.foragerState === 'foraging') {
        let targetNode = this.resourceRuntimes.find(
          (r) => r.def.id === c.targetResourceId && !r.collected && !r.buried,
        );
        if (!targetNode) {
          const fallback = findResourceForDivine(
            passive.kind,
            { x: c.curX, z: c.curZ },
            getResourceCandidates(),
          );
          if (fallback) {
            c.targetResourceId = fallback.id;
            targetNode = this.resourceRuntimes.find((r) => r.def.id === fallback.id);
          } else {
            c.targetResourceId = null;
            c.foragerState = 'returning';
            continue;
          }
        }
        if (!targetNode) continue;

        const dx = targetNode.def.x - c.curX;
        const dz = targetNode.def.z - c.curZ;
        const dist = Math.hypot(dx, dz) || 1;
        const speed = 7.4;
        const step = Math.min(dist, speed * dt);
        c.curX += (dx / dist) * step;
        c.curZ += (dz / dist) * step;
        const groundY = Math.max(
          walkableHeightAt(c.curX, c.curZ, this.layout.seedNumber),
          WATER_LEVEL + 0.25,
        );
        c.curY = groundY + 1.05 + Math.sin(timeSec * 4.2 + c.phase) * 0.16;
        const desiredYaw = computeCreatureForwardYaw(dx, dz);
        c.curYaw = lerpAngle(c.curYaw, desiredYaw, 1 - Math.exp(-10 * dt));

        c.rig.root.position.set(c.curX, c.curY, c.curZ);
        c.rig.root.rotation.y = c.curYaw;
        c.rig.bodyGroup.position.y = 0;
        c.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(
          c.rig.bodyGroup.rotation.x,
          -0.14,
          1 - Math.exp(-8 * dt),
        );
        c.rig.wings.forEach((w, idx) => {
          const dir = idx === 0 ? 1 : -1;
          w.rotation.z = dir * (0.35 + Math.sin(timeSec * 8.5 + c.phase) * 0.34);
        });
        c.rig.legs.forEach((leg) => {
          leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0.58, 1 - Math.exp(-8 * dt));
        });
        if (c.rig.tail) c.rig.tail.rotation.y = Math.sin(timeSec * 7.2 + c.phase) * 0.3;
        if (c.rig.haloMesh) c.rig.haloMesh.rotation.y += dt * 2.2;
        this.animateDivineFinishRig(c.rig, timeSec, c.phase);

        if (dist < 1.85) {
          targetNode.collected = true;
          targetNode.respawnTimer = targetNode.def.kind === 'wood' ? 95 : 125;
          targetNode.root.visible = false;
          c.carryingKind = targetNode.def.kind;
          c.targetResourceId = null;
          c.foragerState = 'returning';

          if (c.carriedMesh) {
            c.rig.root.remove(c.carriedMesh);
          }
          c.carriedMesh = buildCarriedResourceVisual(targetNode.def.kind, this.mats);
          // Carry cleanly underneath front chest/claws along -Z forward direction
          c.carriedMesh.position.set(0, -0.26, -0.34);
          c.rig.root.add(c.carriedMesh);

          this.spawnBurst(
            targetNode.def.x,
            targetNode.def.y + 0.7,
            targetNode.def.z,
            targetNode.def.kind === 'wood' ? 0xf59e0b : 0x93c5fd,
            12,
            3.0,
            0.7,
            0.9,
          );
          this.hudDirty = true;
        }
        continue;
      }

      // 'returning' or 'fleeing_home'
      const dxH = c.homeX - c.curX;
      const dzH = c.homeZ - c.curZ;
      const distH = Math.hypot(dxH, dzH) || 1;
      const retSpeed = c.foragerState === 'fleeing_home' ? 11.4 : 7.6;
      const stepH = Math.min(distH, retSpeed * dt);
      c.curX += (dxH / distH) * stepH;
      c.curZ += (dzH / distH) * stepH;
      const groundY = Math.max(
        walkableHeightAt(c.curX, c.curZ, this.layout.seedNumber),
        WATER_LEVEL + 0.25,
      );
      c.curY = groundY + 1.05 + Math.sin(timeSec * 5.0 + c.phase) * 0.16;
      const desiredHomeYaw = computeCreatureForwardYaw(dxH, dzH);
      c.curYaw = lerpAngle(c.curYaw, desiredHomeYaw, 1 - Math.exp(-10 * dt));

      c.rig.root.position.set(c.curX, c.curY, c.curZ);
      c.rig.root.rotation.y = c.curYaw;
      c.rig.bodyGroup.position.y = 0;
      c.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(
        c.rig.bodyGroup.rotation.x,
        -0.16,
        1 - Math.exp(-8 * dt),
      );
      c.rig.wings.forEach((w, idx) => {
        const dir = idx === 0 ? 1 : -1;
        const flapFreq = c.foragerState === 'fleeing_home' ? 13.0 : 8.5;
        w.rotation.z = dir * (0.38 + Math.sin(timeSec * flapFreq + c.phase) * 0.38);
      });
      c.rig.legs.forEach((leg) => {
        leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0.58, 1 - Math.exp(-8 * dt));
      });
      if (c.rig.tail) c.rig.tail.rotation.y = Math.sin(timeSec * 8.2 + c.phase) * 0.34;
      if (c.rig.haloMesh) c.rig.haloMesh.rotation.y += dt * 2.5;
      this.animateDivineFinishRig(c.rig, timeSec, c.phase);

      if (distH < 1.6) {
        c.curX = c.homeX;
        c.curY = c.homeY;
        c.curZ = c.homeZ;
        c.curYaw = c.homeYaw;
        c.rig.root.position.set(c.homeX, c.homeY, c.homeZ);
        c.rig.root.rotation.y = c.homeYaw;
        c.rig.bodyGroup.rotation.x = 0;
        c.rig.legs.forEach((leg) => {
          leg.rotation.x = 0;
        });
        c.rig.auraRing.visible = false;

        if (c.carryingKind) {
          const deliveredKind = c.carryingKind;
          this.rules = collectResourceInState(this.rules, deliveredKind, 1);
          this.recordBounty('gather_supplies', 1);
          if (c.carriedMesh) {
            c.rig.root.remove(c.carriedMesh);
            c.carriedMesh = null;
          }
          c.carryingKind = null;
          this.audio.playCaptureFanfare('uncommon');
          this.spawnBurst(
            c.homeX,
            c.homeY + 0.8,
            c.homeZ,
            deliveredKind === 'wood' ? 0xf59e0b : 0x93c5fd,
            16,
            3.5,
            0.85,
            1.0,
          );
          const ui = getUi(this.language);
          this.setStatusBanner(
            ui.bannerDivineReturned(
              c.qq.name,
              deliveredKind === 'wood' ? ui.woodShort : ui.stoneShort,
            ),
            deliveredKind === 'wood' ? 'gold' : 'azure',
          );
        }

        c.foragerState = 'resting';
        c.targetResourceId = null;
        c.passiveCooldown = passive.cooldownSec;
        this.hudDirty = true;
      }
    }
  }

  private updateThiefAI(dt: number, timeSec: number): void {
    const playerInSafeHaven = isInsideSafeHaven(this.px, this.pz);
    const fireLit = this.rules.fireFuel > 0;
    const tyNow = Math.max(
      walkableHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber),
      WATER_LEVEL + 0.05,
    );

    this.thiefStealGrace = Math.max(0, this.thiefStealGrace - dt);
    this.thiefWarningCooldown = Math.max(0, this.thiefWarningCooldown - dt);
    this.thiefAmbushCooldown = Math.max(0, this.thiefAmbushCooldown - dt);
    this.thiefBuryCooldown = Math.max(0, this.thiefBuryCooldown - dt);
    this.thiefCoverCooldown = Math.max(0, this.thiefCoverCooldown - dt);
    this.thiefShortcutDashTimer = Math.max(0, this.thiefShortcutDashTimer - dt);
    this.thiefShortcutCooldown = Math.max(0, this.thiefShortcutCooldown - dt);
    this.thiefDivineAttackCooldown = Math.max(0, this.thiefDivineAttackCooldown - dt);

    // Reset default upright posture (overridden below while crouched in hiding or digging)
    this.thiefRig.bodyGroup.scale.set(1, 1, 1);

    // Close-range Divine detection check: Bandit detects a foraging Divine ONLY if outside Sanctuary & very close!
    if (
      this.thiefState !== 'stunned' &&
      this.thiefState !== 'fleeing' &&
      !this.thiefStolenQQ &&
      this.thiefDivineAttackCooldown <= 0
    ) {
      for (const c of this.campSecuredRigs) {
        if (c.foragerState !== 'foraging' && c.foragerState !== 'returning') continue;
        const divineSafe = isInsideSafeHaven(c.curX, c.curZ);
        if (
          canBanditDetectDivine(
            { x: this.thiefX, z: this.thiefZ },
            { x: c.curX, z: c.curZ },
            divineSafe,
          )
        ) {
          if (this.thiefHuntDivineId !== c.id) {
            this.thiefHuntDivineId = c.id;
            this.thiefState = 'hunting_divine';
            this.thiefBuryTargetId = null;
            this.thiefCoverSpot = null;
            this.audio.playBanditAmbushStinger(this.thiefX, tyNow, this.thiefZ);
            this.setStatusBanner(
              getUi(this.language).bannerBanditSpottedDivine(c.qq.name),
              'crimson',
            );
            this.hudDirty = true;
          }
          break;
        }
      }
    }

    let speed = 6.4;
    let moveX = 0;
    let moveZ = 0;
    let goalX = Number.NaN;
    let goalZ = Number.NaN;
    let stationaryPose = false;

    if (this.thiefState === 'stunned') {
      this.thiefStateTimer -= dt;
      this.thiefRig.stunStarsGroup.visible = true;
      this.thiefRig.stunStarsGroup.rotation.y += dt * 5.2;
      this.thiefRig.bodyGroup.rotation.y = Math.sin(timeSec * 14) * 0.28;

      // Easy reclaim while Bandit is stunned!
      if (this.thiefStolenQQ) {
        const distPlayer = Math.hypot(this.thiefX - this.px, this.thiefZ - this.pz);
        if (distPlayer < 2.65) {
          this.reclaimFromThief();
          return;
        }
      }

      if (this.thiefStateTimer <= 0) {
        this.thiefRig.bodyGroup.rotation.y = 0;
        this.thiefRig.stunStarsGroup.visible = false;
        this.thiefState = this.thiefStolenQQ ? 'fleeing' : 'prowling';
      }
    } else if (this.thiefState === 'fleeing' && this.thiefStolenQQ) {
      this.thiefRig.stunStarsGroup.visible = false;
      // Route smoothly around the Hideout's rear palisade & enter through its open South gateway arch!
      // Once close to or inside the compound, commit straight through the doorway instead of flanking into the wall.
      const jail = this.layout.banditJail;
      const approachGoal = getBanditJailApproachTarget({ x: this.thiefX, z: this.thiefZ }, jail);
      const distJailNow = Math.hypot(jail.x - this.thiefX, jail.z - this.thiefZ);
      const flank =
        distJailNow <= 13.5
          ? { target: approachGoal, isFlanking: false }
          : computeFlankingEscapeTarget(
              { x: this.thiefX, z: this.thiefZ },
              approachGoal,
              { x: this.px, z: this.pz },
            );
      if (flank.isFlanking && this.thiefShortcutCooldown <= 0) {
        this.thiefShortcutDashTimer = 1.4;
        this.thiefShortcutCooldown = 5.5;
      }
      speed = this.thiefShortcutDashTimer > 0 ? 9.5 : 8.5;
      const dxJ = flank.target.x - this.thiefX;
      const dzJ = flank.target.z - this.thiefZ;
      const distGoal = Math.hypot(dxJ, dzJ) || 1;
      moveX = dxJ / distGoal;
      moveZ = dzJ / distGoal;

      const distJail = Math.hypot(jail.x - this.thiefX, jail.z - this.thiefZ);

      // Spin glowing stolen orb above its loot sack
      this.thiefRig.stolenOrb.visible = true;
      this.thiefRig.stolenOrb.rotation.y += dt * 4.2;
      this.thiefRig.stolenOrb.position.y = 1.05 + Math.sin(timeSec * 6.5) * 0.1;

      // Auto-tag reclaim if player catches up after steal grace period!
      const distPlayer = Math.hypot(this.thiefX - this.px, this.thiefZ - this.pz);
      if (this.thiefStealGrace <= 0 && distPlayer < 2.4) {
        this.reclaimFromThief();
        return;
      }

      // Arrived at Bandit Jail gate: deposit the stolen QQ inside!
      // (Uses BANDIT_JAIL_DEPOSIT_RADIUS = 4.2m, comfortably outside the Jail's 2.75m + 0.48m outer wall collider!)
      if (distJail < BANDIT_JAIL_DEPOSIT_RADIUS) {
        const deposited = this.thiefStolenQQ;
        this.rules = depositStolenQQInJail(this.rules, deposited.id);
        this.thiefStolenQQ = null;
        this.thiefRig.stolenOrb.visible = false;
        this.thiefRig.lootSack.scale.set(1.05, 1.15, 0.95);
        this.thiefState = 'prowling';
        // Reset cover/bury/stall timers so the Bandit decisively exits through the South gateway right after jailing a QQ
        this.thiefCoverSpot = null;
        this.thiefCoverCooldown = Math.max(this.thiefCoverCooldown, 6.0);
        this.thiefBuryTargetId = null;
        this.thiefBuryCooldown = Math.max(this.thiefBuryCooldown, 4.0);
        this.thiefStuckTimer = 0;
        this.thiefUnstuckTimer = 0;
        this.syncJailedQQs();
        this.audio.playDamage();
        this.spawnBurst(jail.x, jail.y + 1.4, jail.z, 0xef4444, 18, 3.8, 0.9, 1.1);
        this.setStatusBanner(
          getUi(this.language).bannerBanditJailed(deposited.name),
          'crimson',
        );
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      }
    } else if (this.thiefState === 'hunting_divine' && this.thiefHuntDivineId) {
      this.thiefRig.stunStarsGroup.visible = false;
      const targetDivine = this.campSecuredRigs.find(
        (c) =>
          c.id === this.thiefHuntDivineId &&
          (c.foragerState === 'foraging' || c.foragerState === 'returning'),
      );
      if (!targetDivine || isInsideSafeHaven(targetDivine.curX, targetDivine.curZ)) {
        this.thiefHuntDivineId = null;
        this.thiefState = 'prowling';
      } else {
        const dxD = targetDivine.curX - this.thiefX;
        const dzD = targetDivine.curZ - this.thiefZ;
        const distD = Math.hypot(dxD, dzD) || 1;
        if (distD > 16.5) {
          // Lost track of the fast-gliding Divine
          this.thiefHuntDivineId = null;
          this.thiefState = 'prowling';
        } else {
          speed = 9.3;
          moveX = dxD / distD;
          moveZ = dzD / distD;
          goalX = targetDivine.curX;
          goalZ = targetDivine.curZ;

          if (distD <= DIVINE_ATTACK_RADIUS) {
            const outcome = resolveDivineBanditAttack(
              targetDivine.carryingKind,
              targetDivine.qq.divinePassive?.cooldownSec ?? 26,
            );
            if (outcome.droppedKind) {
              this.spawnDroppedResource(outcome.droppedKind, targetDivine.curX, targetDivine.curZ);
              if (targetDivine.carriedMesh) {
                targetDivine.rig.root.remove(targetDivine.carriedMesh);
                targetDivine.carriedMesh = null;
              }
              targetDivine.carryingKind = null;
            }
            targetDivine.foragerState = outcome.nextState;
            targetDivine.passiveCooldown = outcome.nextCooldown;
            targetDivine.targetResourceId = null;

            this.thiefHuntDivineId = null;
            this.thiefDivineAttackCooldown = 7.5;
            this.thiefState = 'prowling';
            this.audio.playDamage();
            this.spawnBurst(targetDivine.curX, targetDivine.curY, targetDivine.curZ, 0xf87171, 18, 4.4, 0.8, 1.05);
            const ui = getUi(this.language);
            const droppedRes = outcome.droppedKind
              ? outcome.droppedKind === 'wood'
                ? ui.woodShort
                : ui.stoneShort
              : null;
            this.setStatusBanner(
              ui.bannerBanditAttackedDivine(targetDivine.qq.name, droppedRes),
              'crimson',
            );
            this.hudDirty = true;
            this.pushHudSnapshot(true);
          }
        }
      }
    } else if (!fireLit && this.rules.securedIds.length > 0 && !this.thiefStolenQQ) {
      // Campfire is OUT! Bandit raids the unprotected Sanctuary to steal secured QQs!
      this.thiefRig.stunStarsGroup.visible = false;
      if (this.thiefState !== 'raiding_sanctuary') {
        this.thiefState = 'raiding_sanctuary';
        if (this.thiefWarningCooldown <= 0) {
          this.thiefWarningCooldown = 12;
          this.audio.playSpatialHazard(this.thiefX, 1.0, this.thiefZ, 'spore_bloom', true);
          this.setStatusBanner(getUi(this.language).bannerBanditFireOutRaid, 'crimson');
          this.hudDirty = true;
        }
      }

      speed = 7.8;
      // Aim toward the secured QQ ring (~3.6m from hearth center) rather than inside the stone firepit (0,0)!
      const dxC = -this.thiefX;
      const dzC = -this.thiefZ;
      const distC = Math.hypot(dxC, dzC) || 1;
      moveX = dxC / distC;
      moveZ = dzC / distC;
      goalX = 0;
      goalZ = 0;

      if (distC < 4.1) {
        const res = stealQQsFromTarget(this.rules, this.getAllQQs(), {
          source: 'sanctuary',
          inSafeHaven: false,
          dropPosition: { x: this.thiefX, y: tyNow, z: this.thiefZ },
          maxSteal: 2,
        });
        if (res.carriedByBandit) {
          this.rules = res.state;
          this.thiefStolenQQ = res.carriedByBandit;
          this.thiefState = 'fleeing';
          this.thiefStealGrace = 1.1;
          this.trauma = 0.5;
          this.audio.playDamage();
          this.syncCampfireSecuredQQs();
          this.syncDroppedQQs();
          this.syncCompanionFollower();

          const orbMat = this.thiefRig.stolenOrb.material as THREE.MeshBasicMaterial;
          orbMat.color.set(RARITY_META[res.carriedByBandit.rarity].color);
          this.thiefRig.stolenOrb.visible = true;
          this.thiefRig.lootSack.scale.set(1.38, 1.48, 1.25);

          this.spawnBurst(0, 1.2, 0, 0xf87171, 22, 4.6, 0.9, 1.15);
          const droppedNames =
            res.droppedHere.length > 0
              ? res.droppedHere.map((q) => q.name).join(', ')
              : null;
          this.setStatusBanner(
            getUi(this.language).bannerBanditRaided(res.carriedByBandit.name, droppedNames),
            'crimson',
          );
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        } else {
          // Safety fallback: never linger or get stuck at the campfire if nothing could be stolen!
          this.thiefState = 'prowling';
          this.thiefPatrolAngle = Math.atan2(this.thiefZ, this.thiefX) + 0.6;
        }
      }
    } else if (this.rules.droppedQQs.length > 0 && !this.thiefStolenQQ) {
      // Bandit goes back to scoop up any dropped stolen QQ still sitting on the ground!
      this.thiefRig.stunStarsGroup.visible = false;
      this.thiefState = 'retrieving_drop';
      const drop = this.rules.droppedQQs[0];
      speed = 7.6;
      const dxD = drop.x - this.thiefX;
      const dzD = drop.z - this.thiefZ;
      const distD = Math.hypot(dxD, dzD) || 1;
      moveX = dxD / distD;
      moveZ = dzD / distD;
      goalX = drop.x;
      goalZ = drop.z;

      if (distD < 2.0) {
        const qq = this.findQQById(drop.qqId) ?? null;
        this.rules = banditGrabDroppedQQ(this.rules, drop.qqId);
        this.syncDroppedQQs();
        if (qq) {
          this.thiefStolenQQ = qq;
          this.thiefState = 'fleeing';
          this.thiefStealGrace = 0.8;
          const orbMat = this.thiefRig.stolenOrb.material as THREE.MeshBasicMaterial;
          orbMat.color.set(RARITY_META[qq.rarity].color);
          this.thiefRig.stolenOrb.visible = true;
          this.thiefRig.lootSack.scale.set(1.38, 1.48, 1.25);
          this.setStatusBanner(
            getUi(this.language).bannerBanditScoopedDrop(qq.name),
            'crimson',
          );
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        }
      }
    } else if (
      !(playerInSafeHaven && fireLit) &&
      this.rules.carryingIds.length > 0 &&
      !this.thiefStolenQQ
    ) {
      this.thiefRig.stunStarsGroup.visible = false;
      const distPlayer = Math.hypot(this.px - this.thiefX, this.pz - this.thiefZ);

      // If Bandit was crouched in cover, spring out only when player enters ambush range!
      if (this.thiefState === 'hiding' && this.thiefCoverSpot && distPlayer > BANDIT_AMBUSH_TRIGGER_RADIUS && this.thiefHideTimer > 0) {
        this.thiefHideTimer -= dt;
        const dxC = this.thiefCoverSpot.x - this.thiefX;
        const dzC = this.thiefCoverSpot.z - this.thiefZ;
        const distC = Math.hypot(dxC, dzC);
        if (distC > 0.75) {
          speed = 8.0;
          moveX = dxC / distC;
          moveZ = dzC / distC;
        } else {
          stationaryPose = true;
          this.thiefRig.bodyGroup.scale.set(1.06, 0.72, 1.06);
          this.thiefRig.bodyGroup.position.y = -0.14;
          this.thiefRig.headGroup.rotation.y = Math.sin(timeSec * 2.1) * 0.42;
        }
      } else {
        const wasHiding = this.thiefState === 'hiding';
        if (this.thiefState !== 'stalking') {
          this.thiefState = 'stalking';
          this.thiefCoverSpot = null;
          this.thiefBuryTargetId = null;
          if (wasHiding) {
            // Explosive ambush sprint from cover!
            this.thiefShortcutDashTimer = 1.65;
            this.trauma = Math.max(this.trauma, 0.32);
            this.audio.playBanditAmbushStinger(this.thiefX, tyNow, this.thiefZ);
            this.setStatusBanner(getUi(this.language).bannerBanditAmbush, 'crimson');
            this.hudDirty = true;
          } else if (this.thiefWarningCooldown <= 0) {
            this.thiefWarningCooldown = 14;
            this.audio.playSpatialHazard(this.thiefX, 1.0, this.thiefZ, 'spore_bloom', true);
            this.setStatusBanner(getUi(this.language).bannerBanditSpottedYou, 'crimson');
            this.hudDirty = true;
          }
        }

        // Predictive intercept & Campfire cut-off shortcut steering!
        const intercept = computeInterceptTarget(
          { x: this.thiefX, z: this.thiefZ },
          { x: this.px, z: this.pz },
          { x: this.vx, z: this.vz },
          { x: 0, z: 0 },
        );
        const isCreekShortcut =
          walkableHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber) < WATER_LEVEL + 0.05;
        if (
          (isCreekShortcut || (distPlayer > 11 && distPlayer < 26)) &&
          this.thiefShortcutCooldown <= 0
        ) {
          this.thiefShortcutDashTimer = 1.45;
          this.thiefShortcutCooldown = 6.5;
        }

        speed = this.thiefShortcutDashTimer > 0 ? 9.7 : 8.6;
        const dx = intercept.x - this.thiefX;
        const dz = intercept.z - this.thiefZ;
        const dist = Math.hypot(dx, dz) || 1;
        moveX = dx / dist;
        moveZ = dz / dist;
        goalX = this.px;
        goalZ = this.pz;

        // Surprise jump-scare ambush stinger when darting out from trees/huts within 13.5m!
        if (distPlayer > 22) {
          this.thiefAmbushArmed = true;
        } else if (distPlayer < BANDIT_AMBUSH_TRIGGER_RADIUS && this.thiefAmbushArmed && this.thiefAmbushCooldown <= 0) {
          this.thiefAmbushArmed = false;
          this.thiefAmbushCooldown = 16;
          this.trauma = Math.max(this.trauma, 0.28);
          this.audio.playBanditAmbushStinger(this.thiefX, tyNow, this.thiefZ);
          this.setStatusBanner(getUi(this.language).bannerBanditAmbush, 'crimson');
          this.hudDirty = true;
        }

        // Multi-QQ theft on contact: Bandit carries 1 to Jail & leaves additional stolen QQs dropped here!
        if (distPlayer < 2.15) {
          const res = stealQQsFromTarget(this.rules, this.getAllQQs(), {
            source: 'player',
            inSafeHaven: playerInSafeHaven,
            dropPosition: { x: this.px, y: this.py, z: this.pz },
            maxSteal: 2,
          });
          if (res.blockedByWard) {
            this.thiefState = 'stunned';
            this.thiefStateTimer = 5.5;
            this.thiefRig.stunStarsGroup.visible = true;
            this.audio.playAbilityCast();
            this.spawnBurst(this.px, this.py + 1.0, this.pz, 0x80f0e6, 18, 4.0, 0.75, 1.0);
            this.setStatusBanner(getUi(this.language).bannerBanditRepelled, 'azure');
            this.hudDirty = true;
            this.pushHudSnapshot(true);
          } else if (res.carriedByBandit) {
            this.rules = res.state;
            this.thiefStolenQQ = res.carriedByBandit;
            this.thiefState = 'fleeing';
            this.thiefStealGrace = 1.4;
            this.hitstopTimer = 0.055;
            this.trauma = 0.55;
            this.audio.playDamage();
            this.syncDroppedQQs();
            this.syncCompanionFollower();

            const orbMat = this.thiefRig.stolenOrb.material as THREE.MeshBasicMaterial;
            orbMat.color.set(RARITY_META[res.carriedByBandit.rarity].color);
            this.thiefRig.stolenOrb.visible = true;
            this.thiefRig.lootSack.scale.set(1.38, 1.48, 1.25);

            this.spawnBurst(this.px, this.py + 0.9, this.pz, 0xf87171, 20, 4.6, 0.85, 1.15);
            const droppedNames =
              res.droppedHere.length > 0
                ? res.droppedHere.map((q) => q.name).join(' & ')
                : null;
            this.setStatusBanner(
              getUi(this.language).bannerBanditStole(res.carriedByBandit.name, droppedNames),
              'crimson',
            );
            this.hudDirty = true;
            this.pushHudSnapshot(true);
          }
        }
      }
    } else if (this.thiefState === 'burying' && this.thiefBuryTargetId) {
      // Bandit slyly runs to an unburied Wood/Stone node and buries it in a dirt mound!
      this.thiefRig.stunStarsGroup.visible = false;
      const targetNode = this.resourceRuntimes.find(
        (r) => r.def.id === this.thiefBuryTargetId && !r.collected && !r.buried,
      );
      if (!targetNode) {
        this.thiefBuryTargetId = null;
        this.thiefBuryProgress = 0;
        this.thiefState = 'prowling';
      } else {
        const dxB = targetNode.def.x - this.thiefX;
        const dzB = targetNode.def.z - this.thiefZ;
        const distB = Math.hypot(dxB, dzB);

        if (distB > 1.75) {
          speed = 7.6;
          moveX = dxB / distB;
          moveZ = dzB / distB;
          goalX = targetNode.def.x;
          goalZ = targetNode.def.z;
        } else {
          // Digging / burying animation + flying soil particles
          stationaryPose = true;
          this.thiefBuryProgress += dt;
          this.thiefDigParticleTimer -= dt;
          this.thiefRig.bodyGroup.scale.set(1.04, 0.84, 1.04);
          this.thiefRig.bodyGroup.position.y = -0.06 + Math.abs(Math.sin(timeSec * 16)) * 0.08;
          this.thiefRig.legs.forEach((leg, i) => {
            leg.rotation.x = i < 2 ? Math.sin(timeSec * 22 + i * Math.PI) * 0.85 : 0;
          });
          if (this.thiefDigParticleTimer <= 0) {
            this.thiefDigParticleTimer = 0.24;
            this.spawnBurst(targetNode.def.x, targetNode.def.y + 0.35, targetNode.def.z, 0x5c3e24, 5, 2.6, 0.45, 0.8);
          }

          if (this.thiefBuryProgress >= BANDIT_BURY_DURATION_SEC) {
            targetNode.buried = true;
            targetNode.intactGroup.visible = false;
            targetNode.buriedMound.visible = true;
            this.thiefBuryTargetId = null;
            this.thiefBuryProgress = 0;
            this.thiefBuryCooldown = 16;
            this.thiefState = 'prowling';
            this.audio.playPropRustle();
            this.spawnBurst(targetNode.def.x, targetNode.def.y + 0.45, targetNode.def.z, 0x6b4c30, 14, 3.4, 0.65, 0.95);
            const distPlayer = Math.hypot(targetNode.def.x - this.px, targetNode.def.z - this.pz);
            if (distPlayer < 52) {
              const ui = getUi(this.language);
              this.setStatusBanner(
                ui.bannerBanditBuried(targetNode.def.kind === 'wood' ? ui.woodShort : ui.stoneShort),
                'gold',
              );
            }
            this.hudDirty = true;
          }
        }
      }
    } else if (this.thiefState === 'hiding' && this.thiefCoverSpot) {
      // Bandit sneaks behind huts, ruins, or boulders and crouches out of sight!
      this.thiefRig.stunStarsGroup.visible = false;
      this.thiefHideTimer -= dt;
      const dxC = this.thiefCoverSpot.x - this.thiefX;
      const dzC = this.thiefCoverSpot.z - this.thiefZ;
      const distC = Math.hypot(dxC, dzC);
      if (distC > 0.75) {
        speed = 7.8;
        moveX = dxC / distC;
        moveZ = dzC / distC;
        goalX = this.thiefCoverSpot.x;
        goalZ = this.thiefCoverSpot.z;
      } else {
        stationaryPose = true;
        this.thiefRig.bodyGroup.scale.set(1.06, 0.72, 1.06);
        this.thiefRig.bodyGroup.position.y = -0.14;
        this.thiefRig.headGroup.rotation.y = Math.sin(timeSec * 2.0) * 0.45;
      }
      if (this.thiefHideTimer <= 0) {
        this.thiefCoverSpot = null;
        this.thiefCoverCooldown = 11;
        this.thiefState = 'prowling';
      }
    } else {
      this.thiefRig.stunStarsGroup.visible = false;
      // If player retreated inside a lit Campfire Safe Haven while stalked, drive Bandit away!
      if (this.thiefState === 'stalking' && playerInSafeHaven && fireLit) {
        this.thiefState = 'prowling';
        this.setStatusBanner(getUi(this.language).bannerCampLightProtected, 'gold');
        this.hudDirty = true;
      }

      // Smart tactical decision: bury Wood/Stone OR hide behind cover!
      if (this.thiefBuryCooldown <= 0) {
        const buryCandidate = findResourceToBury(
          { x: this.thiefX, z: this.thiefZ },
          { x: this.px, z: this.pz },
          this.resourceRuntimes.map((r) => ({
            id: r.def.id,
            kind: r.def.kind,
            x: r.def.x,
            z: r.def.z,
            collected: r.collected,
            buried: r.buried,
          })),
        );
        if (buryCandidate) {
          this.thiefBuryTargetId = buryCandidate.id;
          this.thiefBuryProgress = 0;
          this.thiefState = 'burying';
        } else {
          this.thiefBuryCooldown = 8;
        }
      } else if (this.thiefCoverCooldown <= 0) {
        const cover = findNearestCoverSpot(
          { x: this.thiefX, z: this.thiefZ },
          { x: this.px, z: this.pz },
          this.cachedObstacleList,
        );
        if (cover && !isInsideBanditHideout(cover.spot, this.layout.banditJail, 1.8)) {
          this.thiefCoverSpot = cover.spot;
          this.thiefHideTimer = 7.5;
          this.thiefState = 'hiding';
        } else {
          this.thiefCoverCooldown = 5;
        }
      }

      // Prowl sweeping outer ring smoothly across the valley
      this.thiefPatrolAngle += dt * 0.24;
      const dynamicRadius = 32 + Math.sin(this.thiefPatrolAngle * 2.1) * 14;
      const targetX = Math.cos(this.thiefPatrolAngle) * dynamicRadius;
      const targetZ = Math.sin(this.thiefPatrolAngle) * dynamicRadius;
      const dx = targetX - this.thiefX;
      const dz = targetZ - this.thiefZ;
      const dist = Math.hypot(dx, dz) || 1;
      moveX = dx / dist;
      moveZ = dz / dist;
      goalX = targetX;
      goalZ = targetZ;
      speed = 6.5;
    }

    if (this.thiefState !== 'stunned' && !stationaryPose) {
      // Whenever leaving the walled Bandit Hideout courtyard (e.g. right after jailing a QQ),
      // funnel cleanly around the flanking braziers and out through the open South gateway arch
      // instead of slicing SW into the wooden palisade, gatepost, or brazier pocket!
      let exitingHideout = false;
      const jail = this.layout.banditJail;
      const nearHideout =
        Math.abs(this.thiefX - jail.x) <= 16 && Math.abs(this.thiefZ - jail.z) <= 16;
      if (this.thiefState !== 'fleeing' && nearHideout) {
        const exitGoal = getBanditHideoutExitTarget(
          { x: this.thiefX, z: this.thiefZ },
          jail,
          Number.isFinite(goalX) ? { x: goalX, z: goalZ } : null,
        );
        if (exitGoal) {
          exitingHideout = true;
          moveX = exitGoal.x - this.thiefX;
          moveZ = exitGoal.z - this.thiefZ;
        }
      }

      const mLen = Math.hypot(moveX, moveZ) || 1;
      let nx = moveX / mLen;
      let nz = moveZ / mLen;

      // Steer smoothly around solid huts, boulders, shrines, and the Campfire Safe Haven perimeter
      // so the Bandit never stalls head-on while delivering stolen QQs to Jail or patrolling!
      const minThiefR = fireLit ? SAFE_HAVEN_RADIUS + 2.6 : 2.8;
      const insideHideout =
        exitingHideout ||
        (nearHideout && isInsideBanditHideout({ x: this.thiefX, z: this.thiefZ }, jail));
      const steered = steerBanditAroundObstacles(
        { x: this.thiefX, z: this.thiefZ },
        { x: nx, z: nz },
        this.cachedObstacleList,
        {
          banditRadius: 0.48,
          lookAhead: insideHideout ? 2.2 : this.thiefState === 'fleeing' ? 4.4 : 3.4,
          clearance: insideHideout ? 0.2 : 0.55,
          ignoreGoalCenter:
            this.thiefState === 'fleeing' ? this.layout.banditJail : null,
          ignoreGoalRadius: 2.2,
          avoidCircle:
            this.thiefState === 'raiding_sanctuary'
              ? { x: 0, z: 0, radius: 2.8 }
              : { x: 0, z: 0, radius: minThiefR },
          preferredSide: this.thiefUnstuckSide,
        },
      );
      nx = steered.x;
      nz = steered.z;

      // Anti-stall sidestep watchdog: if wedged between overlapping props, briefly sidestep cleanly!
      // While following the hideout exit corridor, decay the timer without pushing back into the palisade wall.
      if (this.thiefUnstuckTimer > 0) {
        this.thiefUnstuckTimer = Math.max(0, this.thiefUnstuckTimer - dt);
        if (!exitingHideout) {
          const sideX = -nz * this.thiefUnstuckSide;
          const sideZ = nx * this.thiefUnstuckSide;
          const uLen = Math.hypot(nx * 0.35 + sideX * 0.94, nz * 0.35 + sideZ * 0.94) || 1;
          nx = (nx * 0.35 + sideX * 0.94) / uLen;
          nz = (nz * 0.35 + sideZ * 0.94) / uLen;
        }
      }

      let nextX = this.thiefX + nx * speed * dt;
      let nextZ = this.thiefZ + nz * speed * dt;

      // Campfire Safe Haven repels the Bandit while lit, and the physical stone firepit (r = 2.8m) ALWAYS blocks entry!
      const nextR = Math.hypot(nextX, nextZ);
      if (nextR < minThiefR) {
        const pushX = nextR > 0.01 ? nextX / nextR : 1;
        const pushZ = nextR > 0.01 ? nextZ / nextR : 0;
        nextX = pushX * minThiefR;
        nextZ = pushZ * minThiefR;
      }
      // Also slide Bandit smoothly around solid ground obstacles (stone hearth, cottages, shrines, boulders)
      const banditRadius = 0.48;
      for (let i = 0; i < this.solidColliders.length; i++) {
        const col = this.solidColliders[i];
        if (col.topY !== undefined) continue;
        const cdx = nextX - col.x;
        const cdz = nextZ - col.z;
        const minColDist = col.r + banditRadius;
        const dSq = cdx * cdx + cdz * cdz;
        if (dSq < minColDist * minColDist) {
          const d = Math.sqrt(dSq);
          if (d > 0.001) {
            const push = (minColDist - d) / d;
            nextX += cdx * push;
            nextZ += cdz * push;
          } else {
            nextX = col.x + minColDist;
          }
        }
      }
      const clampedR = Math.hypot(nextX, nextZ);
      const maxThiefR = PLAYABLE_RADIUS - 5;
      if (clampedR > maxThiefR) {
        nextX = (nextX / clampedR) * maxThiefR;
        nextZ = (nextZ / clampedR) * maxThiefR;
      }

      // Keep Bandit cleanly inside bridge railings when sprinting across the Crystal Creek Footbridge
      const thiefBridge = constrainToBridgeRails(nextX, nextZ, tyNow, 0.48);
      nextX = thiefBridge.x;
      nextZ = thiefBridge.z;

      this.thiefX = nextX;
      this.thiefZ = nextZ;

      // Track real spatial progress; if stalled < 0.4m over 0.65s while trying to move, trigger brief sidestep!
      this.thiefStuckTimer += dt;
      if (this.thiefStuckTimer >= 0.65) {
        const moved = Math.hypot(
          this.thiefX - this.thiefProgressAnchorX,
          this.thiefZ - this.thiefProgressAnchorZ,
        );
        if (moved < 0.45 && speed > 1.5) {
          this.thiefUnstuckSide = this.thiefUnstuckSide === 1 ? -1 : 1;
          this.thiefUnstuckTimer = 0.78;
        }
        this.thiefStuckTimer = 0;
        this.thiefProgressAnchorX = this.thiefX;
        this.thiefProgressAnchorZ = this.thiefZ;
      }

      const desiredYaw = Math.atan2(-nx, -nz);
      let diff = desiredYaw - this.thiefYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.thiefYaw += diff * (1 - Math.exp(-10 * dt));

      // Animate bandit gallop stride (+ shadow-dust puffs during shortcut dashes)
      this.thiefStridePhase += dt * speed * 1.9;
      this.thiefRig.legs.forEach((leg, i) => {
        const phase = i < 2 ? this.thiefStridePhase : this.thiefStridePhase + Math.PI;
        leg.rotation.x = Math.sin(phase) * 0.65;
      });
      this.thiefRig.bodyGroup.position.y = Math.abs(Math.sin(this.thiefStridePhase)) * 0.14;
      this.thiefRig.tail.rotation.y = Math.sin(this.thiefStridePhase * 0.8) * 0.42;

      if (this.thiefShortcutDashTimer > 0 && Math.random() < dt * 12) {
        this.spawnBurst(this.thiefX, tyNow + 0.3, this.thiefZ, 0x3b2852, 2, 1.8, 0.38, 0.65);
      }
    }

    const ty = Math.max(walkableHeightAt(this.thiefX, this.thiefZ, this.layout.seedNumber), WATER_LEVEL + 0.05);
    this.thiefRig.root.position.set(this.thiefX, ty, this.thiefZ);
    this.thiefRig.root.rotation.y = this.thiefYaw;
  }

  private animateQQs(dt: number, timeSec: number, allowSpatialChirp: boolean): void {
    const trueSightOn = this.rules.activeBuffs.trueSightSec > 0;

    // Animate QQs around the Sanctuary Campfire — cozy breathing, 5s mini-celebration dances, OR full 0.90x beat-synced party dances!
    const partyBeat = getDanceBeat(this.partyElapsedSec);
    const miniBeat = getDanceBeat(this.miniCelebrationElapsed);
    const perfIntervalMult = this.mats.lightweightPbr ? 1.55 : 1.0;
    if (!this.inCavern) {
    this.campParticleTimer -= dt;
    const emitCampNow = this.campParticleTimer <= 0;
    if (emitCampNow) {
      this.campParticleTimer = 0.24 * perfIntervalMult;
    }

    // Record lightweight breadcrumb trail behind the Keeper for the QQ Parade Whistle line
    if (this.rules.paradeActive && !this.partyActive) {
      const head = this.paradeTrail[0];
      if (!head || Math.hypot(this.px - head.x, this.pz - head.z) >= 0.35) {
        this.paradeTrail.unshift({ x: this.px, z: this.pz });
        if (this.paradeTrail.length > 64) {
          this.paradeTrail.length = 64;
        }
      }
    }
    const activeParadeIds = this.getActiveParadeRigIds();

    for (let idx = 0; idx < this.campSecuredRigs.length; idx++) {
      const c = this.campSecuredRigs[idx];
      if (c.foragerState !== 'resting') continue;

      const paradeSlot = activeParadeIds.indexOf(c.id);
      if (paradeSlot >= 0) {
        c.rig.root.visible = true;
        // Wiggling single-file QQ Parade follower trailing smoothly behind the Keeper!
        const followDist = 1.9 + paradeSlot * 1.55;
        const target = sampleParadeLineTarget(
          this.paradeTrail,
          followDist,
          this.px,
          this.pz,
          this.playerYaw,
        );
        const dxToTarget = target.x - c.curX;
        const dzToTarget = target.z - c.curZ;
        const distToTarget = Math.hypot(dxToTarget, dzToTarget);
        const moveAlpha = 1 - Math.exp(-(distToTarget > 6 ? 7.5 : 5.4) * dt);
        c.curX += dxToTarget * moveAlpha;
        c.curZ += dzToTarget * moveAlpha;
        const floorY = Math.max(
          walkableHeightAt(c.curX, c.curZ, this.layout.seedNumber),
          WATER_LEVEL + 0.06,
        );
        c.curY = floorY + 0.08;

        const desiredYaw =
          distToTarget > 0.14
            ? computeCreatureForwardYaw(dxToTarget, dzToTarget)
            : computeCreatureForwardYaw(target.dx, target.dz);
        c.curYaw = lerpAngle(c.curYaw, desiredYaw, 1 - Math.exp(-9.0 * dt));

        const movingFactor = Math.min(1, distToTarget * 1.6);
        c.phase += dt * (4.2 + movingFactor * 5.8);
        const wiggleHop = Math.abs(Math.sin(c.phase)) * (0.09 + movingFactor * 0.14);
        const wiggleSway = Math.sin(c.phase + paradeSlot * 1.1) * (0.06 + movingFactor * 0.14);

        c.rig.root.position.set(c.curX, c.curY, c.curZ);
        c.rig.root.rotation.set(0, c.curYaw, 0);
        c.rig.bodyGroup.position.set(0, wiggleHop, 0);
        c.rig.bodyGroup.rotation.set(movingFactor * 0.08, 0, wiggleSway);
        c.rig.bodyGroup.scale.setScalar(c.rig.baseScale);
        c.rig.headGroup.rotation.z = wiggleSway * 1.15;
        if (c.rig.tail) {
          c.rig.tail.rotation.y = Math.sin(c.phase * 1.4) * (0.35 + movingFactor * 0.3);
        }
        if (c.rig.haloMesh) c.rig.haloMesh.rotation.y += dt * 1.8;
        if (!c.rig.wingWrists) {
          c.rig.wings.forEach((w, wIdx) => {
            const dir = wIdx === 0 ? 1 : -1;
            w.rotation.z = dir * (0.28 + Math.sin(c.phase * 1.6) * (0.22 + movingFactor * 0.2));
          });
        }
        c.rig.legs.forEach((leg, lIdx) => {
          leg.rotation.x = Math.sin(c.phase * 1.8 + lIdx * Math.PI) * (0.18 + movingFactor * 0.48);
        });
        this.applyQQRigPersonality(c.rig, c.qq, dt, timeSec, c.phase * 0.4, 'happy_camp', distToTarget, 0, movingFactor, true);
        this.animateDivineFinishRig(c.rig, timeSec, c.phase);
        if (emitCampNow && (idx + this.frameCounter) % 3 === 0) {
          this.emitSpeciesAmbientParticle(c.qq, c.curX, c.curY, c.curZ, false);
        }
        continue;
      }

      const dCampPlayer = Math.hypot(c.homeX - this.px, c.homeZ - this.pz);
      // Distance-cull resting Sanctuary QQs when the Keeper is far across the valley (saves up to 16 full QQ rigs!)
      const campVisible = this.partyActive || dCampPlayer <= this.perfBudget.qqCullRadius;
      c.rig.root.visible = campVisible;
      if (!campVisible) continue;

      const relCampYaw =
        Math.atan2(this.px - c.homeX, this.pz - c.homeZ) - c.rig.root.rotation.y + Math.PI;

      const isMiniLead =
        !this.partyActive &&
        this.miniCelebrationTimer > 0 &&
        this.miniCelebrationQQIds.includes(c.id);
      const isMiniBouncer =
        !this.partyActive && this.miniCelebrationTimer > 0 && !isMiniLead;

      if (this.partyActive || isMiniLead) {
        const activeBeat = this.partyActive ? partyBeat : miniBeat;
        const move = getQQDanceMove(c.qq);
        const pose = sampleDancePose(move.style, activeBeat * move.beatSpeed, idx * 0.65);
        const baseScale = c.rig.baseScale;

        const cosH = Math.cos(c.homeYaw);
        const sinH = Math.sin(c.homeYaw);
        const worldOffX = pose.offsetX * cosH + pose.offsetZ * sinH;
        const worldOffZ = -pose.offsetX * sinH + pose.offsetZ * cosH;

        c.rig.root.position.set(c.homeX + worldOffX, c.homeY + pose.offsetY, c.homeZ + worldOffZ);
        c.rig.root.rotation.set(0, c.homeYaw + pose.rotY, 0);
        c.rig.bodyGroup.position.set(0, 0, 0);
        c.rig.bodyGroup.rotation.set(pose.rotX, 0, pose.rotZ);
        c.rig.bodyGroup.scale.set(
          baseScale * pose.scaleX,
          baseScale * pose.scaleY,
          baseScale * pose.scaleZ,
        );
        c.rig.headGroup.rotation.z = Math.sin(activeBeat * Math.PI * 2 + idx) * 0.22;
        if (c.rig.tail) {
          c.rig.tail.rotation.y = Math.sin(activeBeat * Math.PI * 4 + idx) * 0.55;
        }
        if (c.rig.haloMesh) {
          c.rig.haloMesh.rotation.y += dt * 3.0;
        }
        if (! c.rig.wingWrists) {
          c.rig.wings.forEach((w, wIdx) => {
            const dir = wIdx === 0 ? 1 : -1;
            w.rotation.z = dir * (0.28 + Math.sin(activeBeat * Math.PI * 4 + idx) * 0.34 * pose.flapAmp);
          });
        }
        c.rig.legs.forEach((leg, lIdx) => {
          leg.rotation.x = Math.sin(activeBeat * Math.PI * 4 + lIdx * Math.PI + idx) * 0.45;
        });
        this.applyQQRigPersonality(c.rig, c.qq, dt, timeSec, idx * 0.9, 'party_dance', dCampPlayer, relCampYaw, 0, true);
        this.animateDivineFinishRig(c.rig, timeSec, idx * 0.9);
      } else if (isMiniBouncer) {
        // Nearby secured camp QQs bounce enthusiastically along to the 0.90x celebration rhythm!
        const hop = Math.abs(Math.sin(miniBeat * Math.PI * 2 + idx * 0.7)) * 0.22;
        const sway = Math.sin(miniBeat * Math.PI + idx * 0.5) * 0.14;
        c.rig.root.position.set(c.homeX, c.homeY, c.homeZ);
        c.rig.root.rotation.set(0, c.homeYaw + sway * 0.8, 0);
        c.rig.bodyGroup.position.set(0, hop, 0);
        c.rig.bodyGroup.rotation.set(0, 0, sway);
        c.rig.bodyGroup.scale.setScalar(c.rig.baseScale);
        c.rig.headGroup.rotation.z = sway * 1.1;
        if (c.rig.tail) c.rig.tail.rotation.y = Math.sin(miniBeat * Math.PI * 4 + idx) * 0.45;
        if (c.rig.haloMesh) c.rig.haloMesh.rotation.y += dt * 2.1;
        if (!c.rig.wingWrists) {
          c.rig.wings.forEach((w, wIdx) => {
            const dir = wIdx === 0 ? 1 : -1;
            w.rotation.z = dir * (0.28 + Math.sin(miniBeat * Math.PI * 4 + idx) * 0.28);
          });
        }
        this.applyQQRigPersonality(c.rig, c.qq, dt, timeSec, idx * 0.8, 'party_dance', dCampPlayer, relCampYaw, 0, true);
        this.animateDivineFinishRig(c.rig, timeSec, idx * 0.8);
      } else {
        c.phase += dt * 2.4;
        // Smoothly bound back to Campfire Sanctuary spot if returning from a QQ Parade!
        const distHome = Math.hypot(c.homeX - c.curX, c.homeZ - c.curZ);
        if (distHome > 0.12) {
          const retAlpha = 1 - Math.exp(-5.2 * dt);
          c.curX += (c.homeX - c.curX) * retAlpha;
          c.curZ += (c.homeZ - c.curZ) * retAlpha;
          c.curY = walkableHeightAt(c.curX, c.curZ, this.layout.seedNumber) + 0.12;
          c.curYaw = lerpAngle(c.curYaw, computeCreatureForwardYaw(c.homeX - c.curX, c.homeZ - c.curZ), 1 - Math.exp(-8 * dt));
        } else {
          c.curX = c.homeX;
          c.curY = c.homeY;
          c.curZ = c.homeZ;
          c.curYaw = c.homeYaw;
        }
        const motion = this.applyQQRigPersonality(
          c.rig,
          c.qq,
          dt,
          timeSec,
          c.phase * 0.35 + idx * 1.1,
          'happy_camp',
          dCampPlayer,
          relCampYaw,
          0,
        );
        const campHoverY =
          c.qq.dna.archetype === 'qq_crystal_bat'
            ? 0.18 + Math.sin(c.phase * 1.3) * 0.09
            : Math.abs(Math.sin(c.phase)) * (distHome > 0.3 ? 0.16 : 0.07);
        c.rig.root.position.set(c.curX, c.curY, c.curZ);
        c.rig.root.rotation.set(0, c.curYaw, 0);
        c.rig.bodyGroup.position.set(0, campHoverY, 0);
        c.rig.bodyGroup.rotation.set(0, 0, 0);
        c.rig.bodyGroup.scale.setScalar(c.rig.baseScale);
        c.rig.headGroup.rotation.z = motion.headTiltZ;
        if (c.rig.tail) c.rig.tail.rotation.y = motion.tailWag;
        if (c.rig.haloMesh) c.rig.haloMesh.rotation.y += dt * 1.2;
        if (!c.rig.wingWrists) {
          c.rig.wings.forEach((w, wIdx) => {
            const dir = wIdx === 0 ? 1 : -1;
            w.rotation.z = dir * (0.28 + Math.sin(timeSec * 4.8 + c.phase) * 0.16);
          });
        }
        this.animateDivineFinishRig(c.rig, timeSec, c.phase);
      }

      if (emitCampNow && dCampPlayer < 26 && (idx + this.frameCounter) % Math.max(1, this.campSecuredRigs.length) === 0) {
        this.emitSpeciesAmbientParticle(c.qq, c.rig.root.position.x, c.rig.root.position.y, c.rig.root.position.z, this.partyActive || isMiniLead);
      }
    }

    // Animate dropped QQs hopping eagerly where they fell
    for (const d of this.droppedQQRigs) {
      d.phase += dt * 4.4;
      d.rig.bodyGroup.position.y = Math.abs(Math.sin(d.phase)) * 0.16;
      d.rig.headGroup.rotation.y = Math.sin(timeSec * 3.5 + d.phase) * 0.35;
      if (d.rig.tail) d.rig.tail.rotation.y = Math.sin(timeSec * 6.0 + d.phase) * 0.4;
      const dQQ = this.findQQById(d.id);
      if (dQQ) this.applyQQRigPersonality(d.rig, dQQ, dt, timeSec, d.phase, 'scramble_react', 4, 0, 0.5);
      this.animateDivineFinishRig(d.rig, timeSec, d.phase);
    }

    // Animate jailed QQs peering through the Bandit Jail bars
    for (const j of this.jailedQQRigs) {
      j.phase += dt * 3.1;
      j.rig.bodyGroup.position.y = Math.abs(Math.sin(j.phase)) * 0.09;
      j.rig.headGroup.rotation.y = Math.sin(timeSec * 2.4 + j.phase) * 0.28;
      if (j.rig.tail) j.rig.tail.rotation.y = Math.sin(timeSec * 4.8 + j.phase) * 0.3;
      const jQQ = this.findQQById(j.id);
      if (jQQ) this.applyQQRigPersonality(j.rig, jQQ, dt, timeSec, j.phase, 'peeking_shy', 6, 0, 0);
      this.animateDivineFinishRig(j.rig, timeSec, j.phase);
    }
    }

    for (const rt of this.getActiveQQRuntimes()) {
      if (rt.collected) continue;

      if (rt.reactTimer > 0) {
        rt.reactTimer = Math.max(0, rt.reactTimer - dt);
      }

      // Animate hiding prop open/tilt/rustle smoothly
      if (rt.propOpened && rt.openProgress < 1) {
        rt.openProgress = Math.min(1, rt.openProgress + dt * 3.8);
        const ease = 1 - Math.pow(1 - rt.openProgress, 3);
        if (rt.def.hidePlacement === 'underneath') {
          rt.propRig.interactivePart.position.y = rt.propRig.baseY + ease * 0.58;
          rt.propRig.interactivePart.position.x = -ease * 0.56;
          rt.propRig.interactivePart.rotation.z = rt.propRig.baseRotZ + ease * 0.72;
        }
      }
      if (rt.propRig.rustlePhase > 0) {
        rt.propRig.rustlePhase = Math.max(0, rt.propRig.rustlePhase - dt * 2.8);
        rt.propRig.interactivePart.rotation.x =
          rt.propRig.baseRotX + Math.sin(rt.propRig.rustlePhase * 22) * 0.12 * rt.propRig.rustlePhase;
      }

      // True Sight beacon visibility
      const isSeekerTarget = this.seekerTargetId === rt.def.id && this.rules.activeBuffs.seekerPulseSec > 0;
      const showBeacon = trueSightOn || isSeekerTarget || rt.def.rarity === 'divine';
      rt.qqRig.beaconBeam.visible = showBeacon;

      // Distance & occlusion culling for wild QQs & their hiding props (huge draw-call savings on iPad/tablets!)
      const dPlayer = Math.hypot(rt.def.qqPosition.x - this.px, rt.def.qqPosition.z - this.pz);
      const isSummitPerch =
        (rt.def.dna.archetype === 'qq_red_panda' || rt.def.dna.archetype === 'qq_crystal_bat') &&
        rt.def.hidePlacement === 'on_top';
      rt.propRig.root.visible = !isSummitPerch && dPlayer <= this.perfBudget.propCullRadius;
      // Let curled-up sleeping QQs beneath logs/mushrooms peek faintly when player is within 7m so their sleeping curl is discoverable!
      const hiddenUnderProp =
        !rt.revealed && rt.def.hidePlacement === 'underneath' && !rt.propOpened && dPlayer > 7.5;
      // Inside the enclosed, multi-chambered Prism Grotto, cull far-chamber secret QQs (including the
      // summit-perched Crystal Bat, which starts `revealed: true` as an `on_top` placement) across the
      // opposite side of the rock archways & fog so draw calls stay well under the ~220 iPad budget!
      const effectiveQqCull =
        this.inCavern && !trueSightOn
          ? rt.def.hidePlacement === 'behind' && !rt.revealed
            ? 18
            : 28
          : this.perfBudget.qqCullRadius;
      const bodyVisible = !hiddenUnderProp && dPlayer <= effectiveQqCull;
      rt.qqRig.bodyGroup.visible = bodyVisible;
      rt.qqRig.shadowDisc.visible = bodyVisible;
      rt.qqRig.auraRing.visible = bodyVisible && rt.revealed;

      // Harmony Call gently beckons high-perched QQs down to ground reach
      if (rt.beckonedDown && rt.def.hidePlacement === 'on_top') {
        const targetY = rt.def.propPosition.y + 0.32;
        rt.qqRig.root.position.y = THREE.MathUtils.lerp(
          rt.qqRig.root.position.y,
          targetY,
          1 - Math.exp(-3.6 * dt),
        );
        rt.def.qqPosition.y = rt.qqRig.root.position.y;
      }

      if (!bodyVisible) {
        if (allowSpatialChirp && dPlayer < 24) {
          rt.chirpCooldown -= dt;
          if (rt.chirpCooldown <= 0) {
            rt.chirpCooldown = 3.2 + Math.random() * 2.8;
            this.audio.playSpatialQQChirp(
              rt.def.qqPosition.x,
              rt.def.qqPosition.y,
              rt.def.qqPosition.z,
              rt.def.rarity,
            );
          }
        }
        continue;
      }

      // Playful greeting hop when player walks close to a revealed QQ for the first time
      if (rt.revealed && !rt.greetedOnce && dPlayer < 3.6) {
        rt.greetedOnce = true;
        rt.reactTimer = Math.max(rt.reactTimer, 0.85);
      }

      const behavior = resolveQQBehaviorMode({
        revealed: rt.revealed,
        hidePlacement: rt.def.hidePlacement,
        reactTimer: rt.reactTimer,
      });

      const arch = rt.def.dna.archetype;
      const isWyrm = arch === 'celestial_wyrm' || arch === 'divine_phoenix';
      const isCrystalBat = arch === 'qq_crystal_bat';
      const isTurtle =
        arch === 'moss_turtle' || arch === 'qq_koala' || arch === 'qq_amethyst_pangolin';
      const isPuffer = arch === 'qq_puffer';
      const isOctopus = arch === 'qq_octopus';
      const isCroc = arch === 'qq_crocodile' || arch === 'qq_glow_gecko';

      rt.hopPhase +=
        dt *
        (isCrystalBat
          ? 3.1
          : isWyrm
            ? 2.2
            : isPuffer || isOctopus
              ? 2.5
              : isTurtle || isCroc
                ? 1.85
                : 2.9);

      const lookAngle =
        Math.atan2(this.px - rt.def.qqPosition.x, this.pz - rt.def.qqPosition.z) -
        rt.qqRig.root.rotation.y +
        Math.PI;

      const motion = this.applyQQRigPersonality(
        rt.qqRig,
        rt.def,
        dt,
        timeSec,
        rt.hopPhase * 0.4,
        behavior,
        dPlayer,
        lookAngle,
        rt.reactTimer,
      );

      // Species-authentic vertical bobbing + mid-air bat hovering + sleeping curl + cautious peeking lean + scramble bounce
      const baseHoverY =
        behavior === 'sleeping_curled'
          ? motion.bodyCurlDropY
          : isCrystalBat
            ? 0.2 + Math.sin(rt.hopPhase * 1.25) * 0.11
            : isWyrm
              ? 0.14 + Math.sin(rt.hopPhase) * 0.14
              : isPuffer || isOctopus
                ? 0.14 + Math.sin(rt.hopPhase) * 0.11
                : isTurtle || isCroc
                  ? Math.sin(rt.hopPhase) * 0.025
                  : Math.abs(Math.sin(rt.hopPhase)) * 0.09;

      rt.qqRig.bodyGroup.position.set(
        motion.peekLeanX,
        baseHoverY + motion.scrambleHopY,
        0,
      );
      rt.qqRig.bodyGroup.rotation.x = motion.bodyCurlPitch;
      rt.qqRig.bodyGroup.rotation.z = motion.scrambleRollZ;

      // Subtle curious head yaw tracking toward nearby player
      if (dPlayer < 12.5 && behavior !== 'sleeping_curled' && !isPuffer) {
        const clampedYaw = THREE.MathUtils.clamp(Math.sin(lookAngle) * 0.52, -0.52, 0.52);
        rt.qqRig.headGroup.rotation.y = THREE.MathUtils.lerp(
          rt.qqRig.headGroup.rotation.y,
          clampedYaw,
          1 - Math.exp(-5.5 * dt),
        );
      } else if (!isPuffer) {
        rt.qqRig.headGroup.rotation.y =
          behavior === 'sleeping_curled'
            ? 0.22
            : Math.sin(timeSec * 1.4 + rt.hopPhase) * 0.18;
      }
      rt.qqRig.headGroup.rotation.z = motion.headTiltZ;

      if (rt.qqRig.haloMesh) {
        rt.qqRig.haloMesh.rotation.y += dt * 1.35;
      }
      if (rt.qqRig.tail) {
        rt.qqRig.tail.rotation.y = motion.tailWag;
      }
      if (!rt.qqRig.wingWrists) {
        rt.qqRig.wings.forEach((w, idx) => {
          const dir = idx === 0 ? 1 : -1;
          w.rotation.z =
            dir * (0.24 + Math.sin(timeSec * (isPuffer ? 12.5 : 7.5) + rt.hopPhase) * (isPuffer ? 0.42 : 0.34));
        });
      }
      rt.qqRig.legs.forEach((leg, idx) => {
        if (isCrystalBat) {
          // Hovering bat tucks & flexes its crystal talons gently in counter-rhythm with its wingbeats!
          leg.rotation.x = 0.18 + Math.sin(timeSec * 7.8 + rt.hopPhase * 0.88) * 0.16;
        } else if (arch === 'qq_glow_gecko' && behavior !== 'sleeping_curled') {
          // Subtle alternating lizard climbing-foot weight shift
          leg.rotation.z = Math.sin(rt.hopPhase * 1.4 + idx * 1.57) * 0.065;
        } else if (arch === 'qq_amethyst_pangolin' && behavior !== 'sleeping_curled') {
          // Curious gentle front-claw digging tap on left/right front paws!
          if (idx < 2) {
            leg.rotation.x = Math.max(0, Math.sin(rt.hopPhase * 2.1 + idx * Math.PI)) * 0.22;
          }
        } else if (!isTurtle && !isCroc && behavior !== 'sleeping_curled') {
          leg.rotation.x =
            Math.sin(rt.hopPhase + (idx % 2) * Math.PI) * (behavior === 'scramble_react' ? 0.34 : 0.13);
        }
      });
      this.animateDivineFinishRig(rt.qqRig, timeSec, rt.hopPhase);

      // Species-distinct mystical GPU particles (stardust for Cat, spores for Croc, bubbles for Puffer, droplets for Otter)
      if (dPlayer < 24) {
        const profile = selectQQParticleProfile(arch, rt.def.rarity, rt.def.dna.divineFinish);
        rt.particleTimer -= dt;
        if (rt.particleTimer <= 0) {
          const boost = behavior === 'scramble_react' ? 0.5 : 1.0;
          rt.particleTimer = profile.emitIntervalSec * perfIntervalMult * boost;
          this.emitSpeciesAmbientParticle(
            rt.def,
            rt.qqRig.root.position.x + motion.peekLeanX,
            rt.qqRig.root.position.y + baseHoverY,
            rt.qqRig.root.position.z,
            behavior === 'scramble_react',
          );
        }
      }

      // Proximity spatial 3D audio chirp so player can hunt QQs by ear!
      if (allowSpatialChirp) {
        if (!rt.revealed && rt.def.hidePlacement === 'behind' && dPlayer < 2.4) {
          rt.revealed = true;
          rt.reactTimer = 1.05;
          this.audio.playSpatialQQChirp(
            rt.def.qqPosition.x,
            rt.def.qqPosition.y,
            rt.def.qqPosition.z,
            rt.def.rarity,
          );
        }

        rt.chirpCooldown -= dt;
        if (rt.chirpCooldown <= 0 && dPlayer < 24) {
          rt.chirpCooldown = 3.2 + Math.random() * 2.8;
          this.audio.playSpatialQQChirp(
            rt.def.qqPosition.x,
            rt.def.qqPosition.y,
            rt.def.qqPosition.z,
            rt.def.rarity,
          );
        }
      }
    }
  }

  private evaluateProximityPrompts(): void {
    const ui = getUi(this.language);
    let bestPrompt: ActivePrompt | null = null;
    let bestDist = Infinity;

    // Underground Secret Crystal Cavern ("Prism Grotto"): check secret cavern QQs & Return Waterfall Portal!
    if (this.inCavern) {
      for (const rt of this.cavernQQRuntimes) {
        if (rt.collected) continue;
        const distProp = Math.hypot(rt.def.propPosition.x - this.px, rt.def.propPosition.z - this.pz);
        const distQQ = Math.hypot(rt.def.qqPosition.x - this.px, rt.def.qqPosition.z - this.pz);
        const dy = Math.abs(rt.def.qqPosition.y - this.py);

        if (!rt.revealed && distProp < 4.4 && distProp < bestDist) {
          bestDist = distProp;
          const verb =
            rt.def.hidePlacement === 'underneath'
              ? ui.promptPeekUnder
              : rt.def.hidePlacement === 'behind'
                ? ui.promptLookBehind
                : ui.promptCheckTop;
          bestPrompt = {
            id: rt.def.id,
            actionLabel: verb,
            subjectLabel: getLocalizedPropPromptName(rt.def.propKind, this.language),
            kind: 'prop_hide',
            hint: ui.promptHideHint,
          };
        } else if (
          rt.revealed &&
          distQQ < (rt.def.dna.archetype === 'qq_crystal_bat' ? 5.8 : 4.1) &&
          distQQ < bestDist
        ) {
          const isBatChallenge = rt.def.dna.archetype === 'qq_crystal_bat';
          const reachable = isBatChallenge
            ? dy < 2.6 || this.rules.activeBuffs.harmonyCallSec > 0
            : rt.def.hidePlacement !== 'on_top' || dy < 1.85 || this.rules.activeBuffs.harmonyCallSec > 0;
          if (reachable) {
            bestDist = distQQ;
            bestPrompt = {
              id: rt.def.id,
              actionLabel: ui.promptBefriend,
              subjectLabel: rt.def.name,
              kind: 'qq_collect',
              rarity: rt.def.rarity,
              hint: `${getLocalizedRarityLabel(rt.def.rarity, this.language)} · ${getLocalizedQQAbility(rt.def, this.language).name}`,
            };
          } else if (distProp < 6.8 && distProp < bestDist) {
            bestDist = distProp;
            bestPrompt = {
              id: rt.def.id,
              actionLabel: ui.promptBounceUp,
              subjectLabel: ui.cavernCrystalBatSummit,
              kind: 'prop_hide',
              rarity: rt.def.rarity,
              hint: ui.cavernCrystalBatHint,
            };
          }
        }
      }

      if (!bestPrompt) {
        const dExit = Math.hypot(
          CAVERN_RETURN_PORTAL_COORDS.x - this.px,
          CAVERN_RETURN_PORTAL_COORDS.z - this.pz,
        );
        if (dExit < CAVERN_PORTAL_PROMPT_RADIUS) {
          bestPrompt = {
            id: 'cavern-exit-portal',
            actionLabel: ui.promptExitCavern,
            subjectLabel: ui.promptReturnPortalSubject,
            kind: 'cavern_exit_portal',
            hint: ui.promptReturnPortalHint,
          };
        }
      }

      const prevKey = this.activePrompt
        ? `${this.activePrompt.id}:${this.activePrompt.kind}:${this.activePrompt.actionLabel}:${this.activePrompt.subjectLabel}:${this.activePrompt.hint ?? ''}`
        : '';
      const nextKey = bestPrompt
        ? `${bestPrompt.id}:${bestPrompt.kind}:${bestPrompt.actionLabel}:${bestPrompt.subjectLabel}:${bestPrompt.hint ?? ''}`
        : '';
      if (prevKey !== nextKey) {
        this.activePrompt = bestPrompt;
        this.hudDirty = true;
      }
      return;
    }

    // 0a. Secret Waterfall Portal tucked directly behind Rainbow Waterfall Cove!
    const wfPortal = getWaterfallPortalWorldCoords();
    const dWfPortal = Math.hypot(wfPortal.x - this.px, wfPortal.z - this.pz);
    if (dWfPortal < WATERFALL_PORTAL_PROMPT_RADIUS) {
      bestDist = dWfPortal;
      bestPrompt = {
        id: 'waterfall-secret-portal',
        actionLabel: ui.promptEnterCavern,
        subjectLabel: ui.promptWaterfallPortalSubject,
        kind: 'waterfall_portal',
        hint: ui.promptWaterfallPortalHint,
      };
    }

    // 0. Highest priority: Reclaim a stolen QQ from the Bandit Thief!
    if (!bestPrompt && this.thiefStolenQQ) {
      const distThief = Math.hypot(this.thiefX - this.px, this.thiefZ - this.pz);
      if (distThief < 4.8) {
        bestDist = distThief;
        bestPrompt = {
          id: 'thief-reclaim',
          actionLabel: ui.promptReclaim,
          subjectLabel: ui.promptFromBandit(this.thiefStolenQQ.name),
          kind: 'reclaim_thief',
          rarity: this.thiefStolenQQ.rarity,
          hint: ui.promptReclaimHint,
        };
      }
    }

    // 0b. Pick up any dropped stolen QQ right where it fell!
    if (!bestPrompt && this.rules.droppedQQs.length > 0) {
      for (const drop of this.rules.droppedQQs) {
        const dDrop = Math.hypot(drop.x - this.px, drop.z - this.pz);
        if (dDrop < 4.0 && dDrop < bestDist) {
          const qq = this.findQQById(drop.qqId);
          if (qq) {
            bestDist = dDrop;
            bestPrompt = {
              id: qq.id,
              actionLabel: ui.promptPickUp,
              subjectLabel: ui.promptDroppedQQ(qq.name),
              kind: 'dropped_qq',
              rarity: qq.rarity,
              hint: ui.promptDroppedHint,
            };
          }
        }
      }
    }

    // 0c. Unlock the Bandit Jail gate to rescue ALL jailed QQs at once!
    if (!bestPrompt && this.rules.jailedIds.length > 0) {
      const dJail = Math.hypot(
        this.layout.banditJail.x - this.px,
        this.layout.banditJail.z - this.pz,
      );
      if (dJail < 5.2) {
        bestDist = dJail;
        bestPrompt = {
          id: 'bandit-jail',
          actionLabel: ui.promptUnlock,
          subjectLabel: ui.promptBanditJail(this.rules.jailedIds.length),
          kind: 'bandit_jail',
          hint: ui.promptUnlockJailHint,
        };
      }
    }

    // 1. Check QQs & Hiding Props
    if (!bestPrompt) {
      for (const rt of this.qqRuntimes) {
        if (rt.collected) continue;
        const distProp = Math.hypot(rt.def.propPosition.x - this.px, rt.def.propPosition.z - this.pz);
        const distQQ = Math.hypot(rt.def.qqPosition.x - this.px, rt.def.qqPosition.z - this.pz);
        const dy = Math.abs(rt.def.qqPosition.y - this.py);

        if (!rt.revealed && distProp < 4.2 && distProp < bestDist) {
          bestDist = distProp;
          const verb =
            rt.def.hidePlacement === 'underneath'
              ? ui.promptPeekUnder
              : rt.def.hidePlacement === 'behind'
                ? ui.promptLookBehind
                : ui.promptCheckTop;
          bestPrompt = {
            id: rt.def.id,
            actionLabel: verb,
            subjectLabel: getLocalizedPropPromptName(rt.def.propKind, this.language),
            kind: 'prop_hide',
            hint: ui.promptHideHint,
          };
        } else if (
          rt.revealed &&
          distQQ < (rt.def.dna.archetype === 'qq_red_panda' ? 6.2 : 3.9) &&
          distQQ < bestDist
        ) {
          const isRedPandaChallenge = rt.def.dna.archetype === 'qq_red_panda';
          const reachable = isRedPandaChallenge
            ? dy < 2.6
            : rt.def.hidePlacement !== 'on_top' ||
              dy < 1.85 ||
              this.rules.activeBuffs.harmonyCallSec > 0;
          if (reachable) {
            bestDist = distQQ;
            bestPrompt = {
              id: rt.def.id,
              actionLabel: ui.promptBefriend,
              subjectLabel: rt.def.name,
              kind: 'qq_collect',
              rarity: rt.def.rarity,
              hint: `${getLocalizedRarityLabel(rt.def.rarity, this.language)} · ${getLocalizedQQAbility(rt.def, this.language).name}`,
            };
          } else if (distProp < (isRedPandaChallenge ? 7.2 : 4.2) && distProp < bestDist) {
            bestDist = distProp;
            bestPrompt = {
              id: rt.def.id,
              actionLabel: isRedPandaChallenge ? ui.promptBounceUp : ui.promptJumpUp,
              subjectLabel: isRedPandaChallenge
                ? ui.promptRedPandaSummit
                : rt.def.name,
              kind: 'prop_hide',
              rarity: rt.def.rarity,
              hint: isRedPandaChallenge
                ? ui.promptRedPandaHint
                : ui.promptJumpHighHint,
            };
          }
        }
      }
    }

    // 1a. Pick up Wood/Stone dropped by an attacked foraging Divine QQ
    if (!bestPrompt) {
      for (const drop of this.droppedResources) {
        const dDrop = Math.hypot(drop.x - this.px, drop.z - this.pz);
        if (dDrop < 3.6 && dDrop < bestDist) {
          bestDist = dDrop;
          bestPrompt = {
            id: drop.id,
            actionLabel: ui.promptPickUp,
            subjectLabel: drop.kind === 'wood' ? ui.promptDroppedWood : ui.promptDroppedStone,
            kind: 'dropped_resource',
            hint: drop.kind === 'wood' ? ui.promptWoodHint : ui.promptStoneHint,
          };
        }
      }
    }

    // 1b. Gather Wood or Stone Resource Nodes (or excavate Bandit-buried mounds!)
    if (!bestPrompt) {
      for (const res of this.resourceRuntimes) {
        if (res.collected) continue;
        const dRes = Math.hypot(res.def.x - this.px, res.def.z - this.pz);
        if (dRes < 3.5 && dRes < bestDist) {
          bestDist = dRes;
          bestPrompt = {
            id: res.def.id,
            actionLabel: res.buried ? ui.promptDigUp : ui.promptGather,
            subjectLabel: res.buried
              ? res.def.kind === 'wood'
                ? ui.promptBuriedWood
                : ui.promptBuriedStone
              : res.def.kind === 'wood'
                ? ui.promptWoodLogs
                : ui.promptStoneCrystals,
            kind: 'resource_node',
            hint: res.def.kind === 'wood' ? ui.promptWoodHint : ui.promptStoneHint,
          };
        }
      }
    }

    // 2. Check Ancient Narrative Waystones
    if (!bestPrompt) {
      for (const ws of this.waystoneGlyphs) {
        if (ws.visited) continue;
        const d = Math.hypot(ws.def.x - this.px, ws.def.z - this.pz);
        if (d < 3.4 && d < bestDist) {
          bestDist = d;
          bestPrompt = {
            id: ws.def.id,
            actionLabel: ui.promptCommune,
            subjectLabel: getLocalizedWaystoneName(ws.def.eventId, this.language),
            kind: 'waystone',
            hint: ui.promptWaystoneHint,
          };
        }
      }
    }

    // 3. Check Central Sanctuary Campfire Safe Haven prompt
    if (!bestPrompt) {
      const fDist = Math.hypot(this.px, this.pz);
      if (fDist < 6.4) {
        const tier = getSanctuaryTier(this.rules.sanctuaryLevel);
        const canUpgrade =
          tier.upgradeStoneCost !== null && this.rules.stoneCount >= tier.upgradeStoneCost;
        const needsFire = this.rules.fireFuel <= 0;
        const slotSummary = getSanctuarySlotSummary(this.rules, this.getAllQQs());
        const canSecure = slotSummary.canSecureAny;
        const canStoke = this.rules.fireFuel < 85 && this.rules.woodCount > 0;

        if (canSecure) {
          const toSecure = slotSummary.securableCount;
          const leftover = this.rules.carryingIds.length - toSecure;
          bestPrompt = {
            id: 'sanctuary-campfire',
            actionLabel: ui.promptSecureQQs(toSecure),
            subjectLabel: ui.promptCampfire,
            kind: 'campfire',
            hint: leftover > 0 ? ui.promptCampfireFullHint(leftover) : ui.promptCampfireSafeHint,
          };
        } else if (needsFire) {
          bestPrompt = {
            id: 'sanctuary-campfire',
            actionLabel: this.rules.woodCount > 0 ? ui.promptRelight : ui.promptFireOutGatherWood,
            subjectLabel: ui.promptCampfire,
            kind: 'campfire',
            hint: this.rules.woodCount > 0 ? ui.promptRelightHint : ui.promptNeedWoodHint,
          };
        } else if (canUpgrade && tier.upgradeStoneCost !== null) {
          bestPrompt = {
            id: 'sanctuary-campfire',
            actionLabel: ui.promptExpandRing(tier.upgradeStoneCost),
            subjectLabel: ui.promptSanctuaryRing,
            kind: 'campfire',
            hint: ui.promptExpandHint(getSanctuaryTier(this.rules.sanctuaryLevel + 1).capacity),
          };
        } else if (canStoke || this.rules.hearts < this.rules.maxHearts) {
          bestPrompt = {
            id: 'sanctuary-campfire',
            actionLabel: canStoke ? ui.promptStokeFire : ui.promptRestBy,
            subjectLabel: ui.promptCampfire,
            kind: 'campfire',
            hint: canStoke ? ui.promptStokeHint : ui.promptRestHint,
          };
        }
      }
    }

    // 3a. Check Hero Silver King Salmon splash-scoop capture along Crystal Creek (works wading, bank, or footbridge!)
    if (
      !bestPrompt &&
      !this.windowPeekActive &&
      !this.rules.hasSilverSalmon &&
      !this.rules.otterFeastCompleted
    ) {
      const salmonPose = sampleSilverSalmonPose(this.layout.seedNumber, this.elapsedSec);
      const sd = Math.hypot(salmonPose.x - this.px, salmonPose.z - this.pz);
      if (sd <= 5.4) {
        bestPrompt = {
          id: 'silver-king-salmon',
          actionLabel: ui.promptCatch,
          subjectLabel: ui.promptSilverSalmon,
          kind: 'silver_salmon',
          rarity: 'rare',
          hint: ui.promptSalmonHint,
        };
      }
    }

    // 3b. Check collectible specialty wildflowers (Moonpetal Lily & Sunbell Blossom)
    if (!bestPrompt && !this.windowPeekActive) {
      for (const wf of this.wildflowerRuntimes) {
        if (wf.collected) continue;
        const wd = Math.hypot(wf.x - this.px, wf.z - this.pz);
        if (wd <= 3.0) {
          bestPrompt = {
            id: wf.id,
            actionLabel: ui.promptPick,
            subjectLabel: getLocalizedWildflowerName(wf.kind, this.language),
            kind: 'wildflower',
            hint: ui.promptWildflowerHint,
          };
          break;
        }
      }
    }

    // 3b-i. Check Delivering Fresh Frostberry Scoop to the Polar Bear QQ (wild in Frostglen OR secured at Camp!)
    if (!bestPrompt && !this.windowPeekActive && this.rules.hasPolarBearScoop && !this.rules.iceFountainInstalled) {
      const wildBear = this.qqRuntimes.find((q) => q.def.dna.archetype === 'qq_polar_bear');
      const securedBear = this.campSecuredRigs.find((c) => c.qq.dna.archetype === 'qq_polar_bear');
      const bearTargets: { x: number; z: number; name: string }[] = [];
      if (wildBear && !wildBear.collected) {
        bearTargets.push({ x: wildBear.def.qqPosition.x, z: wildBear.def.qqPosition.z, name: wildBear.def.name });
      }
      if (securedBear) {
        bearTargets.push({ x: securedBear.curX, z: securedBear.curZ, name: securedBear.qq.name });
      }
      if (bearTargets.length === 0) {
        bearTargets.push({
          x: FROSTGLEN_POLAR_BEAR_COORDS.x,
          z: FROSTGLEN_POLAR_BEAR_COORDS.z,
          name: wildBear?.def.name ?? 'Polar Bear',
        });
      }
      for (const bt of bearTargets) {
        if (Math.hypot(bt.x - this.px, bt.z - this.pz) <= 4.5) {
          bestPrompt = {
            id: 'deliver-polar-scoop',
            actionLabel: ui.promptDeliverPolarScoop,
            subjectLabel: bt.name,
            kind: 'deliver_polar_scoop',
            hint: ui.promptDeliverPolarScoopHint,
          };
          break;
        }
      }
    }

    // 3b-i-b. Check Collectible Glowing Frostberries in Frostglen Snowfields
    if (!bestPrompt && !this.windowPeekActive && this.frostglenRig) {
      for (const berry of this.frostglenRig.berryRuntimes) {
        if (berry.collected) continue;
        const bd = Math.hypot(berry.x - this.px, berry.z - this.pz);
        if (bd <= 3.6) {
          bestPrompt = {
            id: berry.id,
            actionLabel: ui.promptGatherFrostberry,
            subjectLabel: ui.promptFrostberrySubject,
            kind: 'frostberry',
            hint: ui.promptFrostberryHint(
              this.rules.collectedFrostberryIds.length,
              FROSTGLEN_BERRY_SPOTS.length,
            ),
          };
          break;
        }
      }
    }

    // 3b-ii. Check Chef Pippin's Penguin Ice Cream Kiosk counter in Frostglen Snowfields
    if (!bestPrompt && !this.windowPeekActive && this.frostglenRig) {
      const sp = this.frostglenRig.kioskServePoint;
      const kd = Math.hypot(sp.x - this.px, sp.z - this.pz);
      if (kd <= 4.1) {
        bestPrompt = {
          id: 'frostglen-penguin-kiosk',
          actionLabel: ui.promptVisitPippin,
          subjectLabel: ui.promptPenguinKiosk,
          kind: 'penguin_kiosk',
          hint: ui.promptPippinShopHint,
        };
      }
    }

    // 3b-iii. Check Collectible Golden Sunfire Dates in Sunspire Dunes
    if (!bestPrompt && !this.windowPeekActive && this.sunspireRig) {
      for (const dateSpot of this.sunspireRig.dateRuntimes) {
        if (dateSpot.collected) continue;
        const dd = Math.hypot(dateSpot.x - this.px, dateSpot.z - this.pz);
        if (dd <= 3.6) {
          bestPrompt = {
            id: dateSpot.id,
            actionLabel: ui.promptGatherSunfireDate,
            subjectLabel: ui.promptSunfireDateSubject,
            kind: 'sunfire_date',
            hint: ui.promptSunfireDateHint(
              this.rules.collectedSunfireDateIds.length,
              SUNSPIRE_DATE_SPOTS.length,
            ),
          };
          break;
        }
      }
    }

    // 3b-iv. Check Merchant Scorch's Oasis Bazaar in Sunspire Dunes
    if (!bestPrompt && !this.windowPeekActive && this.sunspireRig) {
      const sp = this.sunspireRig.bazaarServePoint;
      const bd = Math.hypot(sp.x - this.px, sp.z - this.pz);
      if (bd <= 4.3) {
        bestPrompt = {
          id: 'sunspire-oasis-bazaar',
          actionLabel: ui.promptVisitBazaar,
          subjectLabel: ui.promptOasisBazaarSubject,
          kind: 'oasis_bazaar',
          hint: ui.promptOasisBazaarHint,
        };
      }
    }

    // 3c. Check interactive Woodland Field Shrines (Supply Hearth, Whispering Chime Arch, Healing Spring)
    if (!bestPrompt && !this.windowPeekActive) {
      let bestShrineDist = 4.65;
      for (const sh of this.fieldShrines) {
        const sd = Math.hypot(sh.x - this.px, sh.z - this.pz);
        if (sd < bestShrineDist) {
          bestShrineDist = sd;
          const localizedShrine = getLocalizedFieldShrine(sh.kind, this.language);
          const ready = sh.cooldownRemaining <= 0;
          bestPrompt = {
            id: sh.id,
            actionLabel: ready ? localizedShrine.actionLabel : ui.promptRecharging,
            subjectLabel: localizedShrine.name,
            kind: 'field_shrine',
            hint: ready
              ? localizedShrine.readyHint
              : ui.promptShrineWaitHint(Math.ceil(sh.cooldownRemaining)),
          };
        }
      }
    }

    // 4. Visible-Interior Cottage Picture Window Peek prompts (Otter Family + 3 Riverside Request Cottages)
    const activePeek = this.getActivePeekCottage();
    if (activePeek) {
      const isOtterCottage = activePeek.id === 'otter_family';
      const copy = getLocalizedCottageCopy(activePeek.id, this.language);
      const quest = getCottageQuest(activePeek.id);
      const completed = isOtterCottage
        ? this.rules.otterFeastCompleted
        : this.rules.completedCottageQuests.includes(activePeek.id);
      const ready = isOtterCottage
        ? this.rules.hasSilverSalmon && !this.rules.otterFeastCompleted
        : quest
          ? isCottageQuestReady(quest, {
              collectedWildflowers: this.rules.collectedWildflowers,
              collectedIds: this.rules.collectedIds,
              allQQs: this.getAllQQs(),
              completedCottageQuests: this.rules.completedCottageQuests,
            })
          : false;
      bestPrompt = {
        id: `cottage-peek-active:${activePeek.id}`,
        actionLabel: ui.promptStepBack,
        subjectLabel: copy.cottageName,
        kind: 'cottage_window',
        hint:
          isOtterCottage && ready
            ? ui.cottageOtterReadyHint
            : isOtterCottage && completed
              ? ui.cottageOtterDoneHint
              : ready && quest
                ? ui.cottageActiveReadyHint(copy.readyActionLabel)
                : completed
                  ? ui.cottageActiveDoneHint
                  : ui.promptPeekStepHint,
      };
    } else if (!bestPrompt) {
      const nearCottage = this.findNearbyWindowCottage();
      if (nearCottage) {
        const isOtterCottage = nearCottage.id === 'otter_family';
        const copy = getLocalizedCottageCopy(nearCottage.id, this.language);
        const quest = getCottageQuest(nearCottage.id);
        const completed = isOtterCottage
          ? this.rules.otterFeastCompleted
          : this.rules.completedCottageQuests.includes(nearCottage.id);
        const ready = isOtterCottage
          ? this.rules.hasSilverSalmon && !this.rules.otterFeastCompleted
          : quest
            ? isCottageQuestReady(quest, {
                collectedWildflowers: this.rules.collectedWildflowers,
                collectedIds: this.rules.collectedIds,
                allQQs: this.layout.qqs,
                completedCottageQuests: this.rules.completedCottageQuests,
              })
            : false;
        const rewardName = quest ? getLocalizedArtDecoName(quest.rewardId, this.language) : 'Art Deco';
        bestPrompt = {
          id: `cottage-window:${nearCottage.id}`,
          actionLabel: ui.promptPeekWindow,
          subjectLabel: copy.cottageName,
          kind: 'cottage_window',
          hint: isOtterCottage
            ? completed
              ? copy.otterDonePrompt
              : ready
                ? copy.otterReadyPrompt
                : copy.otterWaitingPrompt
            : !quest
              ? ui.promptPeekWindowHint
              : completed
                ? ui.cottageNearDoneHint(rewardName)
                : ready
                  ? ui.cottageNearReadyHint(copy.readyActionLabel, rewardName)
                  : ui.cottageNearAskHint(copy.requestPrompt),
        };
      }
    }

    const prevKey = this.activePrompt
      ? `${this.activePrompt.id}:${this.activePrompt.kind}:${this.activePrompt.actionLabel}:${this.activePrompt.subjectLabel}:${this.activePrompt.hint ?? ''}`
      : '';
    const nextKey = bestPrompt
      ? `${bestPrompt.id}:${bestPrompt.kind}:${bestPrompt.actionLabel}:${bestPrompt.subjectLabel}:${bestPrompt.hint ?? ''}`
      : '';
    if (prevKey !== nextKey) {
      this.activePrompt = bestPrompt;
      this.hudDirty = true;
    }
  }

  private updateBurstParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.MAX_BURST; i++) {
      const p = this.burstPool[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.burstMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 2.8 * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      const life = 1 - p.age / p.maxAge;
      const s = p.size * life;
      _euler.set(p.age * 4, p.age * 3, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat4.compose(_v2.set(p.px, p.py, p.pz), _quat, _scale);
      this.burstMesh.setMatrixAt(i, _mat4);
      this.burstMesh.setColorAt(i, _color.setRGB(p.r, p.g, p.b));
    }
    if (dirty) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
      if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateGameplayCamera(dt: number): void {
    if (this.devInspectFocus) {
      if (
        this.activeCanvasPointers.size > 0 ||
        Math.hypot(this.vx, this.vz) > 0.15 ||
        Math.abs(this.vy) > 0.15
      ) {
        this.devInspectFocus = null;
      } else {
        this.camera.position.copy(this.devInspectFocus.pos);
        if (Math.abs(this.camera.fov - this.devInspectFocus.fov) > 0.05) {
          this.camera.fov = this.devInspectFocus.fov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.lookAt(this.devInspectFocus.lookAt);
        return;
      }
    }

    // Cozy Window Peek Mode: glide camera cleanly right outside the active cottage glass!
    const peekCottage = this.getActivePeekCottage();
    if (peekCottage) {
      const geom = peekCottage.windowGeom;
      const followT = 1 - Math.exp(-15.0 * dt);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, geom.peekCamPos.x, followT);
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, geom.peekCamPos.y, followT);
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, geom.peekCamPos.z, followT);

      const targetFov = 48;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-12 * dt));
        this.camera.updateProjectionMatrix();
      }

      // Compute gently panned look target inside the dining room
      const baseDx = geom.tableTarget.x - geom.peekCamPos.x;
      const baseDy = geom.tableTarget.y - geom.peekCamPos.y;
      const baseDz = geom.tableTarget.z - geom.peekCamPos.z;
      const cosY = Math.cos(this.peekYawOffset);
      const sinY = Math.sin(this.peekYawOffset);
      const rotDx = baseDx * cosY + baseDz * sinY;
      const rotDz = -baseDx * sinY + baseDz * cosY;
      const horizDist = Math.hypot(rotDx, rotDz);
      _v3.set(
        geom.peekCamPos.x + rotDx,
        geom.peekCamPos.y + baseDy + Math.sin(this.peekPitchOffset) * horizDist,
        geom.peekCamPos.z + rotDz,
      );
      this.camera.lookAt(_v3);
      return;
    }

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertOffset = Math.sin(this.camPitch) * this.camDist + 1.85;

    let desiredX = this.px + Math.sin(this.camYaw) * horizDist;
    let desiredZ = this.pz + Math.cos(this.camYaw) * horizDist;
    let desiredY = this.py + vertOffset;

    // Terrain & bridge clearance so camera never dips below hills, bridge planks, or cavern slate floor
    const camGround = this.activeWalkableHeightAt(desiredX, desiredZ) + 1.15;
    if (desiredY < camGround) desiredY = camGround;
    if (this.inCavern) {
      const camCeil = getCavernCeilingHeightAt(desiredX, desiredZ) - 1.35;
      if (desiredY > camCeil) desiredY = Math.max(camGround, camCeil);
    }

    // Decaying trauma^2 camera shake
    const shakeAmt = this.trauma * this.trauma * 0.45;
    if (shakeAmt > 0.001) {
      desiredX += (Math.random() - 0.5) * shakeAmt;
      desiredY += (Math.random() - 0.5) * shakeAmt;
      desiredZ += (Math.random() - 0.5) * shakeAmt;
    }

    const followT = 1 - Math.exp(-10 * dt);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredX, followT);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredY, followT);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, desiredZ, followT);

    // Subtle FOV kick while Swift Paws or sprinting
    const targetFov = this.rules.activeBuffs.swiftPawsSec > 0 ? 63 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }

    _v3.set(this.px, this.py + 1.35, this.pz);
    this.camera.lookAt(_v3);
  }

  private pushHudSnapshot(force: boolean, nowMs = performance.now()): void {
    if (!force && !this.hudDirty && nowMs - this.lastHudPushMs < this.perfBudget.hudPushIntervalMs) {
      return;
    }
    this.lastHudPushMs = nowMs;
    this.hudDirty = false;
    if (
      force &&
      this.phase === 'playing' &&
      this.coopRole !== 'guest' &&
      nowMs - this.lastAutoSaveMs >= 800
    ) {
      this.saveCurrentRun();
    }

    // Expire ephemeral banners automatically
    if (this.recentCapture && nowMs - this.recentCapture.timestamp > 4200) {
      this.recentCapture = null;
    }
    if (this.statusBanner && nowMs - this.statusBanner.timestamp > 3400) {
      this.statusBanner = null;
    }

    const zone: ZoneId = this.inCavern ? 'prism_grotto' : getZoneAt(this.px, this.pz);
    const blips: MinimapBlip[] = [];
    const divineForagers: DivineForagerStatus[] = [];
    let thiefStatus: ThiefStatus | null = null;
    if (this.inCavern) {
      blips.push({
        x: CAVERN_RETURN_PORTAL_COORDS.x,
        z: CAVERN_RETURN_PORTAL_COORDS.z,
        kind: 'cavern_exit_portal',
        colorHex: '#38bdf8',
      });
      for (const rt of this.cavernQQRuntimes) {
        if (rt.collected) continue;
        if (
          (this.seekerTargetId === rt.def.id && this.rules.activeBuffs.seekerPulseSec > 0) ||
          this.rules.activeBuffs.trueSightSec > 0
        ) {
          blips.push({
            x: rt.def.qqPosition.x,
            z: rt.def.qqPosition.z,
            kind: 'seeker_target',
            rarity: rt.def.rarity,
          });
        } else if (rt.revealed) {
          blips.push({
            x: rt.def.qqPosition.x,
            z: rt.def.qqPosition.z,
            kind: 'revealed_qq',
            rarity: rt.def.rarity,
          });
        }
      }
      if (
        this.coopRole !== 'solo' &&
        this.coopPeerConnected &&
        Boolean(this.remotePose.inCavern)
      ) {
        blips.push({
          x: this.remotePose.x,
          z: this.remotePose.z,
          kind: 'coop_partner',
          colorHex: this.coopRole === 'host' ? '#38bdf8' : '#fbbf24',
        });
      }
    } else {
      blips.push(
        { x: 0, z: 0, kind: 'campfire' },
        { x: this.layout.banditJail.x, z: this.layout.banditJail.z, kind: 'bandit_jail' },
        { x: RAINBOW_WATERFALL_COVE_COORDS.x, z: RAINBOW_WATERFALL_COVE_COORDS.z, kind: 'waterfall_cove' },
        { x: GIANT_MUSHROOM_GROVE_COORDS.x, z: GIANT_MUSHROOM_GROVE_COORDS.z, kind: 'mushroom_landmark' },
        { x: FROSTGLEN_KIOSK_COORDS.x, z: FROSTGLEN_KIOSK_COORDS.z, kind: 'frostglen_kiosk' },
        { x: SUNSPIRE_BAZAAR_COORDS.x, z: SUNSPIRE_BAZAAR_COORDS.z, kind: 'oasis_bazaar' },
      );
      if (this.cavernVisited) {
        const wfPortal = getWaterfallPortalWorldCoords();
        blips.push({
          x: wfPortal.x,
          z: wfPortal.z,
          kind: 'waterfall_portal',
          colorHex: '#c084fc',
        });
      }
    if (this.frostglenRig) {
      for (const fb of this.frostglenRig.berryRuntimes) {
        if (fb.collected) continue;
        blips.push({
          x: fb.x,
          z: fb.z,
          kind: 'frostberry',
          colorHex: '#67e8f9',
        });
      }
    }
    if (this.sunspireRig) {
      for (const ds of this.sunspireRig.dateRuntimes) {
        if (ds.collected) continue;
        blips.push({
          x: ds.x,
          z: ds.z,
          kind: 'sunfire_date',
          colorHex: '#fbbf24',
        });
      }
    }
    for (const c of this.visibleCottages) {
      blips.push({
        x: c.transform.x,
        z: c.transform.z,
        kind: c.id === 'otter_family' ? 'otter_cottage' : 'riverside_cottage',
        completed: this.rules.completedCottageQuests.includes(c.id),
      });
    }
    for (const wf of this.wildflowerRuntimes) {
      if (wf.collected) continue;
      blips.push({
        x: wf.x,
        z: wf.z,
        kind: 'wildflower',
        colorHex: WILDFLOWER_META[wf.kind].colorHex,
      });
    }
    if (!this.rules.hasSilverSalmon && !this.rules.otterFeastCompleted) {
      const sp = sampleSilverSalmonPose(this.layout.seedNumber, this.elapsedSec);
      blips.push({
        x: sp.x,
        z: sp.z,
        kind: 'silver_salmon',
        colorHex: '#ff7fa0',
      });
    }

    // Show dropped stolen QQs prominently on the minimap
    for (const drop of this.rules.droppedQQs) {
      const qq = this.findQQById(drop.qqId);
      blips.push({
        x: drop.x,
        z: drop.z,
        kind: 'dropped_qq',
        rarity: qq?.rarity,
      });
    }

    // Show dropped Wood/Stone left behind when Bandit attacks a Divine QQ
    for (const dropRes of this.droppedResources) {
      blips.push({
        x: dropRes.x,
        z: dropRes.z,
        kind: 'dropped_resource',
      });
    }

    // Show foraging Divine QQs gliding outside the Sanctuary
    for (const c of this.campSecuredRigs) {
      if (!c.qq.divinePassive) continue;
      divineForagers.push({
        qqId: c.id,
        name: c.qq.name,
        passiveKind: c.qq.divinePassive.kind,
        passiveName: c.qq.divinePassive.name,
        state: c.foragerState,
        cooldownRemaining: Math.ceil(c.passiveCooldown),
        cooldownTotal: c.qq.divinePassive.cooldownSec,
        carrying: c.carryingKind !== null,
      });
      if (!this.inCavern && c.foragerState !== 'resting') {
        blips.push({
          x: c.curX,
          z: c.curZ,
          kind: 'divine_forager',
          rarity: 'divine',
        });
      }
    }

    // Show Bandit Thief QQ on minimap (stealth-hidden while crouched in 'hiding' unless very close or True Sight is active!)
    const thiefDist = Math.hypot(this.thiefX - this.px, this.thiefZ - this.pz);
    const thiefHiddenInCover =
      this.thiefState === 'hiding' &&
      thiefDist > 11 &&
      this.rules.activeBuffs.trueSightSec <= 0;
    const thiefActive =
      this.thiefState === 'stalking' ||
      this.thiefState === 'fleeing' ||
      this.thiefState === 'hunting_divine' ||
      this.thiefState === 'raiding_sanctuary' ||
      this.thiefState === 'retrieving_drop' ||
      this.thiefState === 'stunned';
    if (this.gameMode !== 'cozy' && !thiefHiddenInCover && (thiefActive || thiefDist < 45)) {
      blips.push({
        x: this.thiefX,
        z: this.thiefZ,
        kind: 'thief',
        rarity: this.thiefStolenQQ?.rarity,
      });
    }
    if (this.gameMode !== 'cozy' && !thiefHiddenInCover && (thiefActive || thiefDist < 36)) {
      thiefStatus = {
        state: this.thiefState,
        distanceMeters: Math.max(1, Math.round(thiefDist)),
        stolenQQId: this.thiefStolenQQ?.id ?? null,
        stolenQQName: this.thiefStolenQQ?.name ?? null,
        stolenQQRarity: this.thiefStolenQQ?.rarity ?? null,
        stunRemainingSec: this.thiefState === 'stunned' ? Math.max(0, this.thiefStateTimer) : 0,
      };
    }

    for (const ws of this.waystoneGlyphs) {
      if (!ws.visited) {
        blips.push({ x: ws.def.x, z: ws.def.z, kind: 'waystone' });
      }
    }
    for (const rt of this.qqRuntimes) {
      if (rt.collected) continue;
      if (
        (this.seekerTargetId === rt.def.id && this.rules.activeBuffs.seekerPulseSec > 0) ||
        this.rules.activeBuffs.trueSightSec > 0
      ) {
        blips.push({
          x: rt.def.qqPosition.x,
          z: rt.def.qqPosition.z,
          kind: 'seeker_target',
          rarity: rt.def.rarity,
        });
      } else if (rt.revealed) {
        blips.push({
          x: rt.def.qqPosition.x,
          z: rt.def.qqPosition.z,
          kind: 'revealed_qq',
          rarity: rt.def.rarity,
        });
      }
    }

    if (
      this.coopRole !== 'solo' &&
      this.coopPeerConnected &&
      this.remotePlayerRig?.root.visible &&
      !this.remotePose.inCavern
    ) {
      blips.push({
        x: this.remotePose.x,
        z: this.remotePose.z,
        kind: 'coop_partner',
        colorHex: this.coopRole === 'host' ? '#38bdf8' : '#fbbf24',
      });
    }
    } // end overworld minimap blips

    const slotDurations: [number, number, number] = [0, 0, 0];
    this.rules.equippedSlots.forEach((id, idx) => {
      if (id) {
        const qq = this.findQQById(id);
        if (qq) slotDurations[idx] = qq.ability.cooldownSec;
      }
    });

    const tier = getSanctuaryTier(this.rules.sanctuaryLevel);
    const buriedResourceCount = this.resourceRuntimes.filter((r) => !r.collected && r.buried).length;
    const secretFoundCount = this.layout.cavernQQs.filter((q) =>
      this.rules.collectedIds.includes(q.id),
    ).length;

    this.onSnapshot({
      phase: this.phase,
      seed: this.layout.seed,
      gameMode: this.gameMode,
      timeOfDay: this.timeOfDay,
      hearts: this.rules.hearts,
      maxHearts: this.rules.maxHearts,
      stamina: Math.round(this.stamina),
      score: this.rules.score,
      elapsedSec: this.elapsedSec,
      zone,
      zoneLabel: getLocalizedZoneLabel(zone, this.language),
      inCavern: this.inCavern,
      cavernVisited: this.cavernVisited,
      secretFoundCount,
      secretTotalCount: this.layout.cavernQQs.length,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.playerYaw,
      collectedIds: [...this.rules.collectedIds],
      carryingIds: [...this.rules.carryingIds],
      securedIds: [...this.rules.securedIds],
      jailedIds: [...this.rules.jailedIds],
      droppedQQs: this.rules.droppedQQs.map((d) => ({ ...d })),
      woodCount: this.rules.woodCount,
      stoneCount: this.rules.stoneCount,
      fireFuel: this.rules.fireFuel,
      maxFireFuel: MAX_FIRE_FUEL,
      sanctuaryLevel: this.rules.sanctuaryLevel,
      sanctuaryCapacity: this.rules.sanctuaryCapacity,
      nextUpgradeStoneCost: tier.upgradeStoneCost,
      fireLit: this.rules.fireFuel > 0,
      inSafeHaven: !this.inCavern && isInsideSafeHaven(this.px, this.pz),
      thiefStatus,
      buriedResourceCount,
      divineForagers,
      revealedIds: this.getAllQQRuntimes()
        .filter((r) => r.revealed && !r.collected)
        .map((r) => r.def.id),
      totalQQs: this.layout.qqs.length,
      equippedSlots: [...this.rules.equippedSlots],
      slotCooldowns: [...this.rules.slotCooldowns],
      slotDurations,
      activeBuffs: { ...this.rules.activeBuffs },
      resonance: { ...this.rules.resonance },
      proximitySignal: this.computeProximitySignal(),
      prompt: this.activePrompt,
      recentCapture: this.recentCapture,
      statusBanner: this.statusBanner,
      minimapBlips: blips,
      muted: this.audio.isMuted(),
      musicEnabled: this.audio.isMusicEnabled(),
      weatherAccentsEnabled: this.weatherAccentsEnabled,
      activeNarrative: this.activeNarrative,
      unlockedRiddleIds: [...this.rules.unlockedRiddleIds],
      collectedWildflowers: [...this.rules.collectedWildflowers],
      hasSilverSalmon: this.rules.hasSilverSalmon,
      otterFeastCompleted: this.rules.otterFeastCompleted,
      paradeWhistleUnlocked: this.rules.paradeWhistleUnlocked,
      paradeActive: this.rules.paradeActive,
      paradeCount: this.getActiveParadeRigIds().length,
      completedCottageQuests: [...this.rules.completedCottageQuests],
      installedArtDecoIds: [...this.rules.installedArtDecoIds],
      shopInventory: cloneShopInventoryState(this.rules.shopInventory),
      oasisQuestStatus:
        this.rules.sideQuests.quests.oasis_sunfire_dates?.status ?? 'available',
      sunfireDatesCollected: this.rules.collectedSunfireDateIds.length,
      sunfireDatesTarget: SUNSPIRE_DATE_SPOTS.length,
      oasisLanternInstalled: this.rules.oasisLanternInstalled,
      guardianStyle: { ...this.rules.guardianStyle },
      p2GuardianStyle: { ...this.rules.p2GuardianStyle },
      equippedQQAccessories: { ...(this.rules.equippedQQAccessories ?? {}) },
      dailyBounties: cloneDailyBountyBoard(this.rules.dailyBounties),
      activeEmote: this.localEmoteId,
      styleModalOpen: this.styleModalOpen,
      bountiesModalOpen: this.bountiesModalOpen,
      oasisShopOpen: this.oasisShopOpen,
      pippinShopOpen: this.pippinShopOpen,
      pippinQuestStatus:
        this.rules.sideQuests.quests.pippin_frostberry_scoop?.status ?? 'available',
      frostberriesCollected: this.rules.collectedFrostberryIds.length,
      frostberriesTarget: FROSTGLEN_BERRY_SPOTS.length,
      hasPolarBearScoop: this.rules.hasPolarBearScoop,
      iceFountainInstalled: this.rules.iceFountainInstalled,
      penguinDailyTreatCooldown: this.penguinKioskCooldown,
      activePeekCottage: (() => {
        const c = this.getActivePeekCottage();
        if (!c) return null;
        const copy = getLocalizedCottageCopy(c.id, this.language);
        const ui = getUi(this.language);
        if (c.id === 'otter_family') {
          const completed = this.rules.otterFeastCompleted;
          const ready = this.rules.hasSilverSalmon && !completed;
          const snap: ActivePeekCottageHud = {
            cottageId: c.id,
            cottageName: copy.cottageName,
            residentName: copy.residentName,
            residentSubtitle: completed ? copy.otterDonePrompt : copy.residentSubtitle,
            requestPrompt: completed
              ? copy.otterDonePrompt
              : ready
                ? copy.otterReadyPrompt
                : copy.otterWaitingPrompt,
            requestReady: ready,
            requestCompleted: completed,
            readyActionLabel: ready ? copy.readyActionLabel : null,
            rewardName: ui.paradeWhistleReward,
          };
          return snap;
        }
        const q = getCottageQuest(c.id);
        const completed = this.rules.completedCottageQuests.includes(c.id);
        const ready = q
          ? isCottageQuestReady(q, {
              collectedWildflowers: this.rules.collectedWildflowers,
              collectedIds: this.rules.collectedIds,
              allQQs: this.layout.qqs,
              completedCottageQuests: this.rules.completedCottageQuests,
            })
          : false;
        const snap: ActivePeekCottageHud = {
          cottageId: c.id,
          cottageName: copy.cottageName,
          residentName: copy.residentName,
          residentSubtitle: copy.residentSubtitle,
          requestPrompt: q ? copy.requestPrompt : null,
          requestReady: ready,
          requestCompleted: completed,
          readyActionLabel: q ? copy.readyActionLabel : null,
          rewardName: q ? getLocalizedArtDecoName(q.rewardId, this.language) : null,
        };
        return snap;
      })(),
      partyActive: this.partyActive,
      partySpotlight: (() => {
        if (!this.partyActive || this.campSecuredRigs.length === 0) return null;
        const activeRig = this.campSecuredRigs[this.partySpotlightIndex % this.campSecuredRigs.length];
        if (!activeRig) return null;
        return {
          qqName: activeRig.qq.name,
          danceLabel: getLocalizedDanceLabel(
            getQQDanceMove(activeRig.qq).style,
            activeRig.qq.dna.archetype,
            this.language,
          ),
        };
      })(),
      miniCelebration: (() => {
        if (this.partyActive || this.miniCelebrationTimer <= 0 || !this.miniCelebrationLeadId) {
          return null;
        }
        const leadQQ = this.findQQById(this.miniCelebrationLeadId);
        if (!leadQQ) return null;
        return {
          qqName: leadQQ.name,
          danceLabel: getLocalizedDanceLabel(
            getQQDanceMove(leadQQ).style,
            leadQQ.dna.archetype,
            this.language,
          ),
          remainingSec: this.miniCelebrationTimer,
        };
      })(),
      coop: {
        role: this.coopRole,
        roomCode: this.coopRoomCode,
        status: this.coopStatus,
        peerConnected: this.coopPeerConnected,
        error: this.coopError,
      },
      endRun: this.endRun,
    });
  }

  private computeProximitySignal(): ProximitySignal | null {
    let closest: ActiveQQRuntime | null = null;
    let closestDist = Infinity;
    for (const rt of this.getActiveQQRuntimes()) {
      if (rt.collected) continue;
      const d = Math.hypot(rt.def.qqPosition.x - this.px, rt.def.qqPosition.z - this.pz);
      if (d < closestDist) {
        closestDist = d;
        closest = rt;
      }
    }
    if (!closest || closestDist > 19) return null;

    const intensity: ProximitySignal['intensity'] =
      closestDist <= 6 ? 'close' : closestDist <= 12 ? 'warm' : 'faint';
    const ui = getUi(this.language);
    const propWord = getLocalizedPropLabel(closest.def.propKind, this.language);
    const hideCue =
      closest.def.hidePlacement === 'underneath'
        ? ui.proximityUnderHint(propWord)
        : closest.def.hidePlacement === 'behind'
          ? ui.proximityBehindHint(propWord)
          : ui.proximityTopHint(propWord);

    return {
      intensity,
      distanceMeters: Math.max(1, Math.round(closestDist)),
      hint: closest.revealed ? ui.proximityReadyHint(closest.def.name) : hideCue,
      rarity: closest.def.rarity,
    };
  }

  // ============================================================================
  // Optional 2-Player Room-Code Co-op (Host-Authoritative via PeerJS WebRTC)
  // ============================================================================

  public hostCoopRoom(): void {
    this.coopNet.close();
    this.coopPreviewMode = false;
    this.coopRole = 'host';
    this.coopStatus = 'connecting';
    this.coopRoomCode = null;
    this.coopPeerConnected = false;
    this.coopError = null;
    this.coopSeq = 0;
    this.coopLastAppliedSeq = -1;

    this.ensureCoopRigsMounted();
    this.pushHudSnapshot(true);

    this.coopNet.setCallbacks({
      onRoomReady: (code) => {
        this.coopRoomCode = code;
        this.coopStatus = 'hosting_waiting';
        this.coopError = null;
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
      onPeerConnected: () => {
        this.coopPeerConnected = true;
        this.coopStatus = 'connected';
        this.coopError = null;
        this.ensureCoopRigsMounted();
        if (this.remotePlayerRig) {
          const rx = this.px + 1.9;
          const rz = this.pz + 0.25;
          const ry = walkableHeightAt(rx, rz, this.layout.seedNumber);
          this.remotePose = { x: rx, y: ry, z: rz, yaw: this.playerYaw, speed: 0, jumping: false };
          this.remoteTargetPose = { ...this.remotePose };
          this.remotePlayerRig.root.position.set(rx, ry, rz);
          this.remotePlayerRig.root.rotation.y = this.playerYaw;
          this.remotePlayerRig.root.visible = true;
        }
        this.coopNet.send({
          type: 'coop:welcome',
          seed: this.layout.seed,
          gameMode: this.gameMode,
          timeOfDay: this.timeOfDay,
          snapshot: this.buildCoopWorldSnapshot(),
        });
        this.audio.playAbilityCast();
        this.setStatusBanner(getUi(this.language).bannerP2Joined, 'azure');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
      onMessage: (msg) => this.handleHostCoopMessage(msg),
      onPeerDisconnected: () => {
        if (this.coopRole !== 'host') return;
        this.coopPeerConnected = false;
        this.coopStatus = 'hosting_waiting';
        if (this.remotePlayerRig) {
          this.remotePlayerRig.root.visible = false;
        }
        this.setStatusBanner(getUi(this.language).bannerP2Disconnected, 'azure');
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
      onError: (message) => {
        this.coopStatus = 'error';
        this.coopError = message;
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
    });

    this.coopNet.hostRoom();
  }

  public startHostedCoopGame(): void {
    if (this.coopRole !== 'host') return;
    this.ensureCoopRigsMounted();
    this.startGame();
    if (this.coopPeerConnected) {
      this.broadcastCoopSnapshotNow();
    }
  }

  public joinCoopRoom(rawCode: string): void {
    const normalized = normalizeRoomCode(rawCode);
    this.coopNet.close();
    this.coopPreviewMode = false;
    this.coopRole = 'guest';
    this.coopStatus = 'connecting';
    this.coopRoomCode = normalized || null;
    this.coopPeerConnected = false;
    this.coopError = null;
    this.coopLastAppliedSeq = -1;
    this.hudDirty = true;
    this.pushHudSnapshot(true);

    this.coopNet.setCallbacks({
      onPeerConnected: () => {
        this.coopPeerConnected = true;
        this.coopStatus = 'connected';
        this.coopError = null;
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
      onMessage: (msg) => this.handleGuestCoopMessage(msg),
      onPeerDisconnected: () => {
        if (this.coopRole !== 'guest') return;
        this.coopPeerConnected = false;
        this.coopStatus = 'host_disconnected';
        this.clearTransientInputs();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
      onError: (message) => {
        this.coopStatus = 'error';
        this.coopError = message;
        this.hudDirty = true;
        this.pushHudSnapshot(true);
      },
    });

    this.coopNet.joinRoom(normalized);
  }

  public cancelCoopSetup(): void {
    this.coopNet.close();
    this.coopPreviewMode = false;
    this.coopRole = 'solo';
    this.coopStatus = 'idle';
    this.coopRoomCode = null;
    this.coopPeerConnected = false;
    this.coopError = null;
    this.coopLastAppliedSeq = -1;
    this.guestThiefTarget = null;
    this.guestDivineTargets.clear();
    if (this.remotePlayerRig) {
      this.worldGroup.remove(this.remotePlayerRig.root);
      this.remotePlayerRig = null;
    }
    this.playerRig.badgeSprite.visible = false;
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public leaveCoopToTitle(): void {
    this.returnToTitle();
  }

  /**
   * Local preview helper for deterministic visual verification of P1 + P2 Co-op visuals,
   * badges, minimap partner blip, and Grand Sanctuary Party without external WebRTC servers.
   */
  public enableCoopPreviewDebug(role: 'host' | 'guest' = 'host', roomCode = 'KRTW'): void {
    this.coopNet.close();
    this.coopPreviewMode = true;
    this.coopRole = role;
    this.coopRoomCode = normalizeRoomCode(roomCode) || 'KRTW';
    this.coopStatus = 'connected';
    this.coopPeerConnected = true;
    this.coopError = null;
    this.buildWorld(this.layout.seed);
    this.startGame();
    if (this.remotePlayerRig) {
      const rx = role === 'host' ? this.px + 1.85 : this.px - 1.85;
      const rz = this.pz + 0.15;
      const ry = walkableHeightAt(rx, rz, this.layout.seedNumber);
      this.remotePose = { x: rx, y: ry, z: rz, yaw: this.playerYaw, speed: 0, jumping: false };
      this.remoteTargetPose = { ...this.remotePose };
      this.remotePlayerRig.root.position.set(rx, ry, rz);
      this.remotePlayerRig.root.rotation.y = this.playerYaw;
      this.remotePlayerRig.root.visible = true;
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public triggerHostDisconnectDebug(): void {
    this.coopRole = 'guest';
    this.coopRoomCode = this.coopRoomCode ?? 'KRTW';
    this.coopPeerConnected = false;
    this.coopStatus = 'host_disconnected';
    this.clearTransientInputs();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private ensureCoopRigsMounted(): void {
    if (this.coopRole === 'solo') return;
    this.playerRig.badgeSprite.visible = true;
    if (!this.remotePlayerRig) {
      const remoteVariant = this.coopRole === 'guest' ? 'p1' : 'p2';
      this.remotePlayerRig = buildPlayerRig(this.mats, remoteVariant, true);
      const rx = this.px + 1.9;
      const rz = this.pz + 0.25;
      const ry = walkableHeightAt(rx, rz, this.layout.seedNumber);
      this.remotePose = { x: rx, y: ry, z: rz, yaw: this.playerYaw, speed: 0, jumping: false };
      this.remoteTargetPose = { ...this.remotePose };
      this.remotePlayerRig.root.position.set(rx, ry, rz);
      this.remotePlayerRig.root.rotation.y = this.playerYaw;
      this.remotePlayerRig.root.visible = this.coopPeerConnected;
      this.worldGroup.add(this.remotePlayerRig.root);
    } else {
      this.remotePlayerRig.root.visible = this.coopPeerConnected;
    }
  }

  private sendCoopIntent(intent: CoopIntent): void {
    if (this.coopRole !== 'guest' || !this.coopPeerConnected) return;
    this.coopNet.send({ type: 'coop:intent', intent });
  }

  private broadcastCoopEvent(event: CoopEvent): void {
    if (this.coopRole !== 'host' || !this.coopPeerConnected || this.coopPreviewMode) return;
    this.coopNet.send({ type: 'coop:event', event });
  }

  private broadcastCoopSnapshotNow(): void {
    if (this.coopRole !== 'host' || !this.coopPeerConnected || this.coopPreviewMode) return;
    this.coopNet.send({ type: 'coop:state', snapshot: this.buildCoopWorldSnapshot() });
  }

  private buildCoopWorldSnapshot(): CoopWorldSnapshot {
    const activeRig =
      this.partyActive && this.campSecuredRigs.length > 0
        ? this.campSecuredRigs[this.partySpotlightIndex % this.campSecuredRigs.length]
        : null;
    const partySpotlight = activeRig
      ? {
          qqName: activeRig.qq.name,
          danceLabel: getLocalizedDanceLabel(
            getQQDanceMove(activeRig.qq).style,
            activeRig.qq.dna.archetype,
            this.language,
          ),
        }
      : null;

    return buildCoopWorldSnapshotPayload({
      seq: ++this.coopSeq,
      elapsedSec: this.elapsedSec,
      gameMode: this.gameMode,
      timeOfDay: this.timeOfDay,
      p1: {
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.playerYaw,
        speed: Math.hypot(this.vx, this.vz),
        jumping: !this.grounded,
        emoteId: this.localEmoteId,
        emoteElapsedSec: this.localEmoteElapsedSec,
        inCavern: this.inCavern,
      },
      p2: this.coopPeerConnected ? { ...this.remotePose } : null,
      thief: {
        x: this.thiefX,
        y: this.thiefRig.root.position.y,
        z: this.thiefZ,
        yaw: this.thiefYaw,
        state: this.thiefState,
        stolenQQId: this.thiefStolenQQ?.id ?? null,
        stunRemainingSec: this.thiefState === 'stunned' ? Math.max(0, this.thiefStateTimer) : 0,
        isHiding: this.thiefState === 'hiding',
      },
      rules: this.rules,
      openedPropIds: this.getAllQQRuntimes().filter((r) => r.propOpened).map((r) => r.def.id),
      revealedQQIds: this.getAllQQRuntimes()
        .filter((r) => r.revealed && !r.collected)
        .map((r) => r.def.id),
      beckonedQQIds: this.getAllQQRuntimes().filter((r) => r.beckonedDown).map((r) => r.def.id),
      resources: this.resourceRuntimes.map((r) => ({
        id: r.def.id,
        collected: r.collected,
        buried: r.buried,
      })),
      droppedResources: this.droppedResources.map((d) => ({
        id: d.id,
        kind: d.kind,
        x: d.x,
        y: d.y,
        z: d.z,
      })),
      divines: this.campSecuredRigs
        .filter((c) => Boolean(c.qq.divinePassive))
        .map((c) => ({
          qqId: c.id,
          state: c.foragerState,
          x: c.curX,
          y: c.curY,
          z: c.curZ,
          yaw: c.curYaw,
          carrying: c.carryingKind !== null,
          cooldownRemaining: c.passiveCooldown,
          cooldownTotal: c.qq.divinePassive?.cooldownSec ?? 30,
        })),
      fieldShrineCooldowns: this.fieldShrines.map((s) => Math.ceil(s.cooldownRemaining)),
      penguinKioskCooldown: this.penguinKioskCooldown,
      partyActive: this.partyActive,
      partySpotlight,
    });
  }

  private handleHostCoopMessage(msg: CoopMessage): void {
    if (this.coopRole !== 'host') return;
    if (msg.type === 'coop:guest_pose') {
      this.remoteTargetPose = { ...msg.pose };
      if (this.remotePlayerRig) {
        this.remotePlayerRig.root.visible = true;
      }
      return;
    }
    if (msg.type === 'coop:intent') {
      this.handleGuestIntent(msg.intent);
    }
  }

  private handleGuestIntent(intent: CoopIntent): void {
    if (this.coopRole !== 'host' || this.phase !== 'playing') return;

    switch (intent.kind) {
      case 'stokeFire': {
        this.performStokeCampfire(isInsideSafeHaven(this.remotePose.x, this.remotePose.z));
        return;
      }
      case 'upgradeSanctuary': {
        this.performUpgradeSanctuary(isInsideSafeHaven(this.remotePose.x, this.remotePose.z));
        return;
      }
      case 'depositCampfire': {
        if (isInsideSafeHaven(this.remotePose.x, this.remotePose.z)) {
          this.secureAtCampfire(false);
          this.broadcastCoopSnapshotNow();
        }
        return;
      }
      case 'useCompanionAbility': {
        this.activateSlot(intent.slotIndex);
        return;
      }
      case 'equipSlot': {
        this.equipQQ(intent.qqId, intent.slotIndex);
        return;
      }
      case 'cottageInteract': {
        this.performFulfillCottageQuest(intent.cottageId as CottageId);
        return;
      }
      case 'launchFireworks': {
        this.launchPartyFireworks(false);
        return;
      }
      case 'encoreDance': {
        this.triggerEncoreDance(false);
        return;
      }
      case 'mushroomBounce': {
        this.triggerMushroomBounceEffect(intent.mushroomId, false);
        return;
      }
      case 'toggleParadeWhistle': {
        this.performToggleParadeWhistle('Player 2');
        return;
      }
      case 'acceptOasisQuest': {
        this.acceptOasisQuest();
        return;
      }
      case 'completeOasisQuest': {
        this.completeOasisQuest();
        return;
      }
      case 'purchaseShopItem': {
        this.purchaseShopItem(intent.itemId, intent.slot ?? 'p2');
        return;
      }
      case 'useShopTreat': {
        this.useShopTreat(intent.itemId);
        return;
      }
      case 'equipGuardianStyle': {
        this.equipGuardianStyle(intent.partial, intent.slot ?? 'p2');
        return;
      }
      case 'equipSanctuaryTheme': {
        this.equipSanctuaryTheme(intent.themeId);
        return;
      }
      case 'equipQQAccessory': {
        this.equipQQAccessory(intent.qqId, intent.accessoryId);
        return;
      }
      case 'claimDailyBounty': {
        this.claimDailyBounty(intent.bountyId);
        return;
      }
      case 'visitCavern': {
        this.recordBounty('visit_cavern', 1);
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
      case 'acceptPippinQuest': {
        this.acceptPippinQuest();
        return;
      }
      case 'craftPolarBearScoop': {
        this.craftPolarBearScoop();
        return;
      }
      case 'deliverPolarBearScoop': {
        this.deliverPolarBearScoop();
        return;
      }
      case 'claimFreePippinScoop': {
        this.claimFreePippinScoop();
        return;
      }
      case 'triggerEmote': {
        const def = getGuardianEmote(intent.emoteId);
        this.spawnBurst(
          this.remotePose.x,
          this.remotePose.y + 1.55,
          this.remotePose.z,
          def.sparkleHex,
          14,
          3.6,
          0.85,
          1.05,
        );
        this.audio.playAbilityCast();
        const ui = getUi(this.language);
        const msg = ui.bannerPartnerEmote(
          ui.p2Short,
          getLocalizedEmoteLabel(intent.emoteId, this.language),
        );
        this.setStatusBanner(msg, 'azure');
        this.recordBounty('perform_emote', 1);
        this.broadcastCoopEvent({ kind: 'emote', playerSlot: 'p2', emoteId: intent.emoteId });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
      case 'liftProp': {
        const rt = this.findQQRuntimeById(intent.qqId);
        if (!rt || rt.collected) return;
        const dist = Math.hypot(
          rt.def.propPosition.x - this.remotePose.x,
          rt.def.propPosition.z - this.remotePose.z,
        );
        if (dist > 6.5) return;
        rt.propOpened = true;
        rt.revealed = true;
        rt.propRig.rustlePhase = 1.0;
        rt.qqRig.bodyGroup.visible = true;
        rt.qqRig.auraRing.visible = true;
        rt.qqRig.shadowDisc.visible = true;
        this.audio.playPropRustle();
        this.spawnBurst(
          rt.def.propPosition.x,
          rt.def.propPosition.y + 0.9,
          rt.def.propPosition.z,
          _color.set(rt.def.dna.accentColor).getHex(),
          14,
          3.4,
          0.75,
          0.95,
        );
        const msg = getUi(this.language).bannerP2Uncovered(rt.def.name);
        this.setStatusBanner(msg, 'emerald');
        this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'emerald' });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'prop' });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
      case 'befriendQQ': {
        const rt = this.findQQRuntimeById(intent.qqId);
        if (!rt || rt.collected) return;
        const dist = Math.hypot(
          rt.def.qqPosition.x - this.remotePose.x,
          rt.def.qqPosition.z - this.remotePose.z,
        );
        if (dist > 6.5) return;
        if (
          (rt.def.dna.archetype === 'qq_red_panda' || rt.def.dna.archetype === 'qq_crystal_bat') &&
          Math.abs(rt.def.qqPosition.y - this.remotePose.y) > 3.6
        ) {
          return;
        }
        this.collectQQ(rt);
        this.broadcastCoopEvent({ kind: 'capture', qqId: rt.def.id });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'collect' });
        this.broadcastCoopSnapshotNow();
        return;
      }
      case 'interact': {
        this.handleGuestProximityInteract(intent.x, intent.y, intent.z);
        return;
      }
    }
  }

  private handleGuestProximityInteract(gx: number, gy: number, gz: number): void {
    // 1. Reclaim stolen QQ directly from Bandit
    if (this.thiefStolenQQ && Math.hypot(this.thiefX - gx, this.thiefZ - gz) < 4.5) {
      const recovered = this.thiefStolenQQ;
      this.reclaimFromThief();
      this.broadcastCoopEvent({
        kind: 'banner',
        text: getUi(this.language).bannerP2Reclaimed(recovered.name),
        tone: 'emerald',
      });
      this.broadcastCoopEvent({ kind: 'sfx', sound: 'rescue' });
      this.broadcastCoopSnapshotNow();
      return;
    }

    // 2. Pick up dropped stolen QQ
    for (const drop of this.rules.droppedQQs) {
      if (Math.hypot(drop.x - gx, drop.z - gz) < 4.2) {
        const qq = this.findQQById(drop.qqId);
        if (qq) {
          this.rules = pickupDroppedQQ(this.rules, qq);
          this.syncDroppedQQs();
          this.syncCompanionFollower();
          this.audio.playCaptureFanfare(qq.rarity);
          const msg = getUi(this.language).bannerP2PickedDroppedQQ(qq.name);
          this.setStatusBanner(msg, 'emerald');
          this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'emerald' });
          this.broadcastCoopEvent({ kind: 'sfx', sound: 'rescue' });
          this.broadcastCoopSnapshotNow();
          this.hudDirty = true;
          this.pushHudSnapshot(true);
          return;
        }
      }
    }

    // 3. Unlock Bandit Jail
    if (
      this.rules.jailedIds.length > 0 &&
      Math.hypot(this.layout.banditJail.x - gx, this.layout.banditJail.z - gz) < 5.5
    ) {
      const res = rescueAllJailedQQs(this.rules, this.getAllQQs());
      if (res.rescuedQQs.length > 0) {
        this.rules = res.state;
        this.jailGateOpenTimer = 4.2;
        this.syncJailedQQs();
        this.syncCompanionFollower();
        this.audio.playJailGateUnlock();
        this.audio.playCaptureFanfare('legendary');
        const msg = getUi(this.language).bannerP2RescuedJail(res.rescuedQQs.length);
        this.setStatusBanner(msg, 'emerald');
        this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: 'emerald' });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'rescue' });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
    }

    // 4. Recover dropped Wood / Stone
    for (let i = 0; i < this.droppedResources.length; i++) {
      const drop = this.droppedResources[i];
      if (Math.hypot(drop.x - gx, drop.z - gz) < 4.2) {
        this.worldGroup.remove(drop.root);
        this.droppedResources.splice(i, 1);
        this.rules = collectResourceInState(this.rules, drop.kind, 1);
        this.recordBounty('gather_supplies', 1);
        this.audio.playPropRustle();
        const ui = getUi(this.language);
        const msg = ui.bannerP2RecoveredRes(
          drop.kind === 'wood' ? ui.woodShort : ui.stoneShort,
          drop.kind === 'wood' ? this.rules.woodCount : this.rules.stoneCount,
        );
        this.setStatusBanner(msg, drop.kind === 'wood' ? 'gold' : 'azure');
        this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: drop.kind === 'wood' ? 'gold' : 'azure' });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'resource' });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
    }

    // 5. Gather Wood / Stone node
    for (const node of this.resourceRuntimes) {
      if (node.collected) continue;
      if (Math.hypot(node.def.x - gx, node.def.z - gz) < 4.2) {
        const wasBuried = node.buried;
        node.collected = true;
        node.buried = false;
        node.intactGroup.visible = true;
        node.buriedMound.visible = false;
        node.respawnTimer = node.def.kind === 'wood' ? 95 : 125;
        node.root.visible = false;
        this.rules = collectResourceInState(this.rules, node.def.kind, 1);
        this.recordBounty('gather_supplies', 1);
        this.audio.playPropRustle();
        this.spawnBurst(
          node.def.x,
          node.def.y + 0.6,
          node.def.z,
          node.def.kind === 'wood' ? 0xf59e0b : 0x93c5fd,
          12,
          3.2,
          0.75,
          0.95,
        );
        const ui = getUi(this.language);
        const msg = ui.bannerP2GatheredRes(
          node.def.kind === 'wood' ? ui.woodShort : ui.stoneShort,
          wasBuried,
          node.def.kind === 'wood' ? this.rules.woodCount : this.rules.stoneCount,
        );
        this.setStatusBanner(msg, node.def.kind === 'wood' ? 'gold' : 'azure');
        this.broadcastCoopEvent({ kind: 'banner', text: msg, tone: node.def.kind === 'wood' ? 'gold' : 'azure' });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'resource' });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
    }

    // 6. Pick Specialty Wildflower
    for (const wf of this.wildflowerRuntimes) {
      if (wf.collected) continue;
      if (Math.hypot(wf.x - gx, wf.z - gz) < 4.5) {
        wf.collected = true;
        wf.rig.root.visible = false;
        if (!this.rules.collectedWildflowers.includes(wf.kind)) {
          this.rules = {
            ...this.rules,
            collectedWildflowers: [...this.rules.collectedWildflowers, wf.kind],
            score: this.rules.score + 50,
          };
        }
        this.audio.playAbilityCast();
        const msg = getUi(this.language).bannerP2PickedFlower(
          getLocalizedWildflowerName(wf.kind, this.language),
        );
        this.setStatusBanner(msg, wf.kind === 'moonpetal_lily' ? 'azure' : 'gold');
        this.broadcastCoopEvent({
          kind: 'banner',
          text: msg,
          tone: wf.kind === 'moonpetal_lily' ? 'azure' : 'gold',
        });
        this.broadcastCoopEvent({ kind: 'sfx', sound: 'cottage' });
        this.broadcastCoopSnapshotNow();
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        return;
      }
    }

    // 6a. Scoop Silver King Salmon along Crystal Creek
    if (!this.rules.hasSilverSalmon && !this.rules.otterFeastCompleted) {
      const sp = sampleSilverSalmonPose(this.layout.seedNumber, this.elapsedSec);
      if (Math.hypot(sp.x - gx, sp.z - gz) < 5.6) {
        if (this.performCatchSilverSalmon('Player 2')) {
          return;
        }
      }
    }

    // 6a-ii. Pick Golden Sunfire Date in Sunspire Dunes
    if (this.sunspireRig) {
      for (const dateSpot of this.sunspireRig.dateRuntimes) {
        if (dateSpot.collected) continue;
        if (Math.hypot(dateSpot.x - gx, dateSpot.z - gz) < 4.5) {
          if (this.performCollectSunfireDate(dateSpot.id, 'Player 2')) {
            return;
          }
        }
      }
    }

    // 6a-iii. Pick Glowing Frostberry in Frostglen Snowfields
    if (this.frostglenRig) {
      for (const berry of this.frostglenRig.berryRuntimes) {
        if (berry.collected) continue;
        if (Math.hypot(berry.x - gx, berry.z - gz) < 4.5) {
          if (this.performCollectFrostberry(berry.id, 'Player 2')) {
            return;
          }
        }
      }
    }

    // 6b. Activate nearby Woodland Field Shrine (Supply Hearth, Chime Arch, Healing Spring)
    for (const sh of this.fieldShrines) {
      if (sh.cooldownRemaining > 0) continue;
      if (Math.hypot(sh.x - gx, sh.z - gz) < 5.2) {
        if (this.activateFieldShrine(sh, 'Player 2')) {
          return;
        }
      }
    }

    // 7. Fallback Campfire deposit if within Safe Haven
    if (isInsideSafeHaven(gx, gz) && Math.abs(gy) < 12) {
      this.secureAtCampfire(false);
      this.broadcastCoopSnapshotNow();
    }
  }

  private handleGuestCoopMessage(msg: CoopMessage): void {
    if (this.coopRole !== 'guest') return;
    if (msg.type === 'coop:welcome') {
      this.coopPeerConnected = true;
      this.coopStatus = 'connected';
      this.coopLastAppliedSeq = -1;
      if (msg.gameMode) {
        this.gameMode = msg.gameMode;
      }
      this.buildWorld(msg.seed);
      this.setTimeOfDay(msg.timeOfDay);
      this.applyCoopWorldSnapshot(msg.snapshot, true);
      this.startGame();
      this.setStatusBanner(getUi(this.language).bannerJoinedRoom(this.coopRoomCode ?? ''), 'azure');
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }
    if (msg.type === 'coop:state') {
      this.applyCoopWorldSnapshot(msg.snapshot, false);
      return;
    }
    if (msg.type === 'coop:event') {
      this.handleGuestCoopEvent(msg.event);
    }
  }

  private handleGuestCoopEvent(event: CoopEvent): void {
    switch (event.kind) {
      case 'banner':
        this.setStatusBanner(event.text, event.tone);
        this.hudDirty = true;
        this.pushHudSnapshot(true);
        break;
      case 'capture': {
        const qq = this.findQQById(event.qqId);
        if (qq) {
          const surfaceCount = this.layout.qqs.filter((q) =>
            this.rules.collectedIds.includes(q.id),
          ).length;
          this.trophyAlmanac = recordQQDiscoveryInAlmanac(
            this.trophyAlmanac,
            qq,
            this.layout.seed,
            Math.max(surfaceCount, 1),
            this.layout.qqs.length,
            this.rules.score,
          );
          persistTrophyAlmanac(this.trophyAlmanac);
          this.recentCapture = { qq, timestamp: performance.now() };
          this.audio.playCaptureFanfare(qq.rarity);
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        }
        break;
      }
      case 'party_start':
        if (!this.partyActive) {
          this.startSanctuaryParty();
        }
        break;
      case 'fireworks':
        this.launchPartyFireworks(true);
        break;
      case 'encore_dance':
        this.triggerEncoreDance(true);
        break;
      case 'mini_celebration':
        this.startMiniCelebration(event.qqIds, event.leadQQId, true);
        break;
      case 'mushroom_bounce':
        this.triggerMushroomBounceEffect(event.mushroomId, true);
        break;
      case 'emote': {
        if (event.playerSlot === 'p1') {
          const def = getGuardianEmote(event.emoteId);
          this.spawnBurst(
            this.remotePose.x,
            this.remotePose.y + 1.55,
            this.remotePose.z,
            def.sparkleHex,
            14,
            3.6,
            0.85,
            1.05,
          );
          const ui = getUi(this.language);
          this.setStatusBanner(
            ui.bannerPartnerEmote(
              ui.p1Short,
              getLocalizedEmoteLabel(event.emoteId, this.language),
            ),
            'gold',
          );
          this.hudDirty = true;
          this.pushHudSnapshot(true);
        }
        break;
      }
      case 'sfx':
        if (event.sound === 'stoke') this.audio.playHeal();
        else if (event.sound === 'resource' || event.sound === 'prop') this.audio.playPropRustle();
        else if (event.sound === 'stun' || event.sound === 'emote') this.audio.playAbilityCast();
        else if (event.sound === 'bounce') this.audio.playMushroomBounce();
        else if (event.sound === 'celebrate') this.audio.playMiniCelebrationChime();
        else if (event.sound === 'splash') this.audio.playWaterSplash();
        else if (event.sound === 'whistle') this.audio.playParadeWhistle(this.rules.paradeActive);
        else if (event.sound === 'upgrade' || event.sound === 'cottage' || event.sound === 'rescue') {
          if (event.sound === 'rescue') this.audio.playJailGateUnlock();
          this.audio.playCaptureFanfare('legendary');
        } else if (event.sound === 'steal') this.audio.playDamage();
        break;
    }
  }

  private applyCoopWorldSnapshot(snapshot: CoopWorldSnapshot, snapImmediately: boolean): void {
    if (snapshot.seq <= this.coopLastAppliedSeq && !snapImmediately) return;
    this.coopLastAppliedSeq = snapshot.seq;

    if (snapshot.gameMode && this.gameMode !== snapshot.gameMode) {
      this.gameMode = snapshot.gameMode;
      if (this.thiefRig) {
        this.thiefRig.root.visible = this.gameMode !== 'cozy';
      }
    }
    if (this.timeOfDay !== snapshot.timeOfDay) {
      this.setTimeOfDay(snapshot.timeOfDay);
    }
    this.elapsedSec = snapshot.elapsedSec;

    // Update Host (P1) remote rig target pose
    this.remoteTargetPose = { ...snapshot.p1 };
    if (snapImmediately) {
      this.remotePose = { ...snapshot.p1 };
      if (this.remotePlayerRig) {
        this.remotePlayerRig.root.position.set(snapshot.p1.x, snapshot.p1.y, snapshot.p1.z);
        this.remotePlayerRig.root.rotation.y = snapshot.p1.yaw;
        this.remotePlayerRig.root.visible = true;
      }
    }

    const prevSecuredKey = this.rules.securedIds.join(',');
    const prevDroppedKey = this.rules.droppedQQs.map((d) => d.qqId).join(',');
    const prevJailedKey = this.rules.jailedIds.join(',');
    const prevDecoKey = this.rules.installedArtDecoIds.join(',');
    const prevLevel = this.rules.sanctuaryLevel;
    const prevSlot0 = this.rules.equippedSlots[0];
    const prevSwift = this.rules.activeBuffs.swiftPawsSec;
    const prevGale = this.rules.activeBuffs.galeLeapSec;

    this.rules = cloneRulesStateForCoop(snapshot.rules);
    if (this.rules.activeBuffs.swiftPawsSec > prevSwift + 1) {
      this.activePotency.swift = Math.max(this.activePotency.swift, 1.25);
    }
    if (this.rules.activeBuffs.galeLeapSec > prevGale + 1) {
      this.activePotency.gale = Math.max(this.activePotency.gale, 1.25);
    }
    if (typeof snapshot.penguinKioskCooldown === 'number') {
      this.penguinKioskCooldown = Math.max(0, snapshot.penguinKioskCooldown);
    }

    // Sync wild QQs
    const collectedSet = new Set(this.rules.collectedIds);
    const openedSet = new Set(snapshot.openedPropIds);
    const revealedSet = new Set(snapshot.revealedQQIds);
    const beckonedSet = new Set(snapshot.beckonedQQIds ?? []);
    for (const rt of this.getAllQQRuntimes()) {
      const isCol = collectedSet.has(rt.def.id);
      rt.collected = isCol;
      rt.qqRig.root.visible = !isCol;
      if (openedSet.has(rt.def.id)) rt.propOpened = true;
      if (beckonedSet.has(rt.def.id)) rt.beckonedDown = true;
      if (revealedSet.has(rt.def.id) || rt.propOpened) {
        rt.revealed = true;
        if (!isCol) {
          rt.qqRig.bodyGroup.visible = true;
          rt.qqRig.auraRing.visible = true;
          rt.qqRig.shadowDisc.visible = true;
        }
      }
    }

    // Sync resource nodes (collected & buried states)
    const resMap = new Map(snapshot.resources.map((r) => [r.id, r]));
    for (const node of this.resourceRuntimes) {
      const s = resMap.get(node.def.id);
      if (!s) continue;
      node.collected = s.collected;
      node.buried = s.buried;
      node.root.visible = !s.collected;
      node.intactGroup.visible = !s.buried;
      node.buriedMound.visible = s.buried;
    }

    // Sync dropped Wood/Stone visuals
    const curDropIds = this.droppedResources.map((d) => d.id).join(',');
    const nextDropIds = snapshot.droppedResources.map((d) => d.id).join(',');
    if (curDropIds !== nextDropIds) {
      for (const old of this.droppedResources) {
        this.worldGroup.remove(old.root);
      }
      this.droppedResources = [];
      for (const d of snapshot.droppedResources) {
        this.spawnDroppedResource(d.kind, d.x, d.z);
        const created = this.droppedResources[this.droppedResources.length - 1];
        if (created) created.id = d.id;
      }
    }

    // Sync wildflowers
    const wfSet = new Set(this.rules.collectedWildflowers);
    const completedSet = new Set(this.rules.completedCottageQuests);
    for (const wf of this.wildflowerRuntimes) {
      const usedOrHeld =
        wfSet.has(wf.kind) ||
        (wf.kind === 'moonpetal_lily' && completedSet.has('puffer_apothecary')) ||
        (wf.kind === 'sunbell_blossom' && completedSet.has('cat_conservatory'));
      wf.collected = usedOrHeld;
      wf.rig.root.visible = !usedOrHeld;
    }

    // Sync Woodland Field Shrine charge/recharge states
    if (snapshot.fieldShrineCooldowns) {
      for (let i = 0; i < this.fieldShrines.length && i < snapshot.fieldShrineCooldowns.length; i++) {
        const sh = this.fieldShrines[i];
        const nextCd = Math.max(0, snapshot.fieldShrineCooldowns[i] ?? 0);
        const justUsed = sh.cooldownRemaining <= 0 && nextCd > 0;
        sh.cooldownRemaining = nextCd;
        sh.rig.setCharged(nextCd <= 0);
        if (justUsed) sh.ringBoost = 1.0;
      }
    }

    // Sync Sanctuary upgrades, Art Deco, Otter Salmon Feast, Secured/Dropped/Jailed QQs
    if (this.otterCottageRig && this.otterCottageRig.feastServed !== this.rules.otterFeastCompleted) {
      this.otterCottageRig.setSalmonFeastServed(this.rules.otterFeastCompleted);
      if (this.rules.otterFeastCompleted) {
        const otterC = this.visibleCottages.find((c) => c.id === 'otter_family');
        if (otterC) otterC.celebrateTimer = 7.0;
      }
    }
    if (prevLevel !== this.rules.sanctuaryLevel || snapImmediately) {
      this.syncSanctuaryUpgradePillars();
    }
    if (prevDecoKey !== this.rules.installedArtDecoIds.join(',') || snapImmediately) {
      this.sanctuaryArtDecoRig?.setInstalled(this.rules.installedArtDecoIds);
    }
    this.sanctuaryArtDecoRig?.setOasisLanternInstalled(this.rules.oasisLanternInstalled);
    this.sanctuaryArtDecoRig?.setIceFountainInstalled(this.rules.iceFountainInstalled);
    this.sanctuaryArtDecoRig?.setSanctuaryTheme(this.rules.shopInventory.equippedSanctuaryThemeId);
    this.sunspireRig?.setCollectedDates(this.rules.collectedSunfireDateIds);
    this.frostglenRig?.setCollectedBerries(this.rules.collectedFrostberryIds);
    this.syncGuardianStylesToRigs();
    if (prevDroppedKey !== this.rules.droppedQQs.map((d) => d.qqId).join(',') || snapImmediately) {
      this.syncDroppedQQs();
    }
    if (prevJailedKey !== this.rules.jailedIds.join(',') || snapImmediately) {
      this.syncJailedQQs();
    }
    if (prevSecuredKey !== this.rules.securedIds.join(',') || snapImmediately) {
      this.syncCampfireSecuredQQs();
    }
    if (prevSlot0 !== this.rules.equippedSlots[0] || snapImmediately) {
      this.syncCompanionFollower();
    }
    this.syncQQAccessoriesToRigs();

    // Sync Bandit state & target position for smooth lerping
    this.thiefState = snapshot.thief.state;
    this.thiefStateTimer = snapshot.thief.stunRemainingSec;
    this.thiefStolenQQ = snapshot.thief.stolenQQId
      ? this.findQQById(snapshot.thief.stolenQQId) ?? null
      : null;
    this.thiefRig.stolenOrb.visible = Boolean(this.thiefStolenQQ);
    this.guestThiefTarget = {
      x: snapshot.thief.x,
      y: snapshot.thief.y,
      z: snapshot.thief.z,
      yaw: snapshot.thief.yaw,
    };
    if (snapImmediately) {
      this.thiefX = snapshot.thief.x;
      this.thiefZ = snapshot.thief.z;
      this.thiefYaw = snapshot.thief.yaw;
      this.thiefRig.root.position.set(snapshot.thief.x, snapshot.thief.y, snapshot.thief.z);
      this.thiefRig.root.rotation.y = snapshot.thief.yaw;
    }

    // Sync Divine forager target poses
    for (const d of snapshot.divines) {
      this.guestDivineTargets.set(d.qqId, { x: d.x, y: d.y, z: d.z, yaw: d.yaw });
      const rigEntry = this.campSecuredRigs.find((c) => c.id === d.qqId);
      if (rigEntry) {
        rigEntry.foragerState = d.state;
        rigEntry.passiveCooldown = d.cooldownRemaining;
        const kind: ResourceKind =
          rigEntry.qq.divinePassive?.kind === 'gather_stone' ? 'stone' : 'wood';
        if (d.carrying && !rigEntry.carriedMesh) {
          rigEntry.carryingKind = kind;
          rigEntry.carriedMesh = buildCarriedResourceVisual(kind, this.mats);
          rigEntry.carriedMesh.position.set(0, -0.32, -0.22);
          rigEntry.rig.bodyGroup.add(rigEntry.carriedMesh);
        } else if (!d.carrying && rigEntry.carriedMesh) {
          rigEntry.carryingKind = null;
          rigEntry.rig.bodyGroup.remove(rigEntry.carriedMesh);
          rigEntry.carriedMesh = null;
        }
      }
    }

    // Trigger Grand Sanctuary Party simultaneously on Guest if Host started it
    if (snapshot.partyActive && !this.partyActive) {
      this.startSanctuaryParty();
    }

    this.hudDirty = true;
  }

  private interpolateGuestWorldEntities(dt: number, timeSec: number): void {
    const next = stepGuestWorldEntitiesInterpolation({
      dt,
      timeSec,
      partyActive: this.partyActive,
      thiefX: this.thiefX,
      thiefZ: this.thiefZ,
      thiefYaw: this.thiefYaw,
      thiefState: this.thiefState,
      thiefStridePhase: this.thiefStridePhase,
      guestThiefTarget: this.guestThiefTarget,
      thiefRig: this.thiefRig,
      campSecuredRigs: this.campSecuredRigs,
      guestDivineTargets: this.guestDivineTargets,
      hazardWardSec: this.rules.activeBuffs.hazardWardSec,
      localWardDome: this.playerRig.wardDome,
    });
    this.thiefX = next.thiefX;
    this.thiefZ = next.thiefZ;
    this.thiefYaw = next.thiefYaw;
    this.thiefStridePhase = next.thiefStridePhase;
  }

  private updateCoopSyncAndRemoteRig(dt: number, timeSec: number): void {
    // 1. Throttled ~18 Hz network broadcast (Host -> world state; Guest -> pose)
    this.coopSyncTimer = stepCoopNetworkBroadcast({
      coopSyncTimer: this.coopSyncTimer,
      dt,
      coopRole: this.coopRole,
      coopPeerConnected: this.coopPeerConnected,
      coopPreviewMode: this.coopPreviewMode,
      localPose: {
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.playerYaw,
        speed: Math.hypot(this.vx, this.vz),
        jumping: !this.grounded,
        emoteId: this.localEmoteId,
        emoteElapsedSec: this.localEmoteElapsedSec,
        inCavern: this.inCavern,
      },
      buildSnapshot: () => this.buildCoopWorldSnapshot(),
      send: (msg) => this.coopNet.send(msg),
    });

    // 2. Smoothly interpolate & animate remote Player rig (P2 on Host, P1 on Guest)
    if (!this.remotePlayerRig || !this.coopPeerConnected) return;
    const remoteInCavern = Boolean(this.remoteTargetPose.inCavern);
    const nextRemote = stepRemotePlayerRigInterpolation({
      dt,
      timeSec,
      partyActive: this.partyActive,
      partyElapsedSec: this.partyElapsedSec,
      hazardWardSec: this.rules.activeBuffs.hazardWardSec,
      remotePose: this.remotePose,
      remoteTargetPose: this.remoteTargetPose,
      remoteWalkDist: this.remoteWalkDist,
      rig: this.remotePlayerRig,
      sampleFloorY: (x, z) =>
        remoteInCavern ? cavernFloorHeightAt(x, z) : walkableHeightAt(x, z, this.layout.seedNumber),
    });
    this.remotePose = nextRemote.remotePose;
    this.remoteWalkDist = nextRemote.remoteWalkDist;
    this.syncRemoteRigRealmVisibility();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('pointerdown', this.onGlobalUserGesture);
    window.removeEventListener('keydown', this.onGlobalUserGesture);
    window.removeEventListener('pagehide', this.onPageHideSave);
    document.removeEventListener('visibilitychange', this.onVisibilitySave);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.coopNet.close();
    this.audio.dispose();
    disposeObjectSubtree(this.worldGroup, this.protectedWorldResources);
    disposeObjectSubtree(this.cavernGroup, this.protectedWorldResources);
    for (let i = 0; i < this.worldDisposables.length; i++) {
      this.worldDisposables[i].dispose();
    }
    this.worldDisposables = [];
    if (this.ambientPoints) {
      this.ambientPoints.geometry.dispose();
      (this.ambientPoints.material as THREE.Material).dispose();
    }
    if (this.burstMesh) {
      this.burstMesh.geometry.dispose();
      (this.burstMesh.material as THREE.Material).dispose();
    }
    if (this.skyDome) {
      this.skyDome.geometry.dispose();
      this.skyMat.dispose();
    }
    if (this.weatherSkyRig) {
      this.weatherSkyRig.dispose();
      this.weatherSkyRig = null;
    }
    if (this.qqMagicPoints) {
      this.qqMagicPoints.geometry.dispose();
      (this.qqMagicPoints.material as THREE.Material).dispose();
    }
    this.mats.disposables.forEach((d) => d.dispose());
    for (const rt of Object.values(this.envMaps)) {
      rt?.dispose();
    }
    this.envMaps = {};
    this.pmremGenerator.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
