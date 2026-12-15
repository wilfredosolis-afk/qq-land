import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getLocalizedAbilityTypeName,
  getLocalizedArtDecoName,
  getLocalizedAtmosphere,
  getLocalizedCottageCopy,
  getLocalizedDanceLabel,
  getLocalizedDivineFinishLabel,
  getLocalizedDivinePassive,
  getLocalizedFieldShrine,
  getLocalizedFieldShrineBanner,
  getLocalizedIceCreamFlavor,
  getLocalizedNarrativeRewardBanner,
  getLocalizedPropLabel,
  getLocalizedPropPromptName,
  getLocalizedQQAbility,
  getLocalizedQQRiddle,
  getLocalizedRarityLabel,
  getLocalizedResonanceLabel,
  getLocalizedShortZoneLabel,
  getLocalizedSpeciesLabel,
  getLocalizedWaystoneName,
  getLocalizedWildflowerName,
  getLocalizedZoneLabel,
  getUi,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
  localizeNarrativeEvent,
  type Language,
} from './i18n';
import { buildAdaptiveNarrativeEvent } from './narrative';
import { generateWorldLayout } from './qqGenerator';
import type {
  DivineFinish,
  FieldShrineKind,
  PropKind,
  QQAbilityType,
  QQArchetype,
  Rarity,
  ResonanceKey,
  TimeOfDay,
  ZoneId,
} from './types';
import type { ArtDecoRewardId, CottageId, WildflowerKind } from './cottageQuests';
import type { PartyDanceStyle } from './partyDance';

const LANGUAGES: readonly Language[] = ['en', 'es', 'de'];

test('supports English, Spanish, and German language options', () => {
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.id),
    ['en', 'es', 'de'],
  );
  assert.equal(isSupportedLanguage('en'), true);
  assert.equal(isSupportedLanguage('es'), true);
  assert.equal(isSupportedLanguage('de'), true);
  assert.equal(isSupportedLanguage('fr'), false);
  assert.equal(isSupportedLanguage(null), false);

  // Core UI labels should be translated distinctly per language
  assert.notEqual(getUi('en').enterGame, getUi('es').enterGame);
  assert.notEqual(getUi('en').enterGame, getUi('de').enterGame);
  assert.notEqual(getUi('es').enterGame, getUi('de').enterGame);
  assert.notEqual(getUi('en').almanacTitle, getUi('es').almanacTitle);
  assert.notEqual(getUi('en').almanacTitle, getUi('de').almanacTitle);
});

test('all species, zones, rarities, finishes, props, abilities, and landmarks translate in EN/ES/DE', () => {
  const archetypes: QQArchetype[] = [
    'fox_sprig',
    'cloud_puff',
    'crystal_owl',
    'moss_turtle',
    'star_fawn',
    'celestial_wyrm',
    'divine_phoenix',
    'hero_otter',
    'qq_cat',
    'qq_puffer',
    'qq_crocodile',
    'qq_axolotl',
    'qq_red_panda',
    'qq_octopus',
    'qq_koala',
    'qq_polar_bear',
    'qq_snake',
  ];
  const zones: ZoneId[] = [
    'sanctuary_meadow',
    'mushroom_grove',
    'sunken_ruins',
    'crystal_creek',
    'frostglen_hollow',
    'sunspire_dunes',
  ];
  const rarities: Rarity[] = ['common', 'uncommon', 'rare', 'legendary', 'divine'];
  const finishes: DivineFinish[] = ['gold', 'silver', 'bronze', 'fire', 'rainbow'];
  const props: PropKind[] = [
    'hollow_log',
    'moss_slab',
    'giant_mushroom',
    'sanctuary_crate',
    'berry_bush',
    'ruin_pillar',
    'spirit_totem',
    'stone_arch',
    'lantern_post',
    'crystal_boulder',
  ];
  const abilities: QQAbilityType[] = [
    'gale_leap',
    'swift_paws',
    'seeker_pulse',
    'true_sight',
    'hazard_ward',
    'harmony_call',
    'bandit_stun',
    'ribbon_swim',
    'somersault_dash',
  ];
  const cottages: CottageId[] = [
    'otter_family',
    'puffer_apothecary',
    'croc_workshop',
    'cat_conservatory',
  ];
  const shrines: FieldShrineKind[] = ['supply_hearth', 'chime_arch', 'healing_spring'];
  const wildflowers: WildflowerKind[] = ['moonpetal_lily', 'sunbell_blossom'];
  const artDecos: ArtDecoRewardId[] = [
    'deco_sunburst_arch',
    'deco_obelisk_lanterns',
    'deco_ziggurat_brazier',
  ];
  const resonances: ResonanceKey[] = ['harmony', 'curiosity', 'valor'];
  const atmospheres: TimeOfDay[] = ['golden_hour', 'sunlit_noon', 'starlit_dusk'];
  const danceStyles: PartyDanceStyle[] = [
    'backflip_spin',
    'puff_bounce',
    'tail_breakdance',
    'moonwalk_twirl',
    'celestial_spiral',
    'ribbon_twirl',
    'somersault_groove',
  ];
  const waystones = [
    'waystone_meadow',
    'waystone_mushroom',
    'waystone_ruins',
    'waystone_crystal',
  ];

  for (const lang of LANGUAGES) {
    for (const a of archetypes) assert.ok(getLocalizedSpeciesLabel(a, lang).length > 0);
    for (const z of zones) {
      assert.ok(getLocalizedZoneLabel(z, lang).length > 0);
      assert.ok(getLocalizedShortZoneLabel(z, lang).length > 0);
    }
    for (const r of rarities) assert.ok(getLocalizedRarityLabel(r, lang).length > 0);
    for (const f of finishes) assert.ok(getLocalizedDivineFinishLabel(f, lang).length > 0);
    for (const p of props) {
      assert.ok(getLocalizedPropLabel(p, lang).length > 0);
      assert.ok(getLocalizedPropPromptName(p, lang).length > 0);
    }
    for (const ab of abilities) assert.ok(getLocalizedAbilityTypeName(ab, lang).length > 0);
    for (const c of cottages) {
      const copy = getLocalizedCottageCopy(c, lang);
      assert.ok(copy.cottageName.length > 0);
      assert.ok(copy.residentName.length > 0);
      assert.ok(copy.requestPrompt.length > 0);
      assert.ok(copy.readyActionLabel.length > 0);
      assert.ok(copy.completedMessage.length > 0);
    }
    for (const s of shrines) {
      const sh = getLocalizedFieldShrine(s, lang);
      assert.ok(sh.name.length > 0 && sh.actionLabel.length > 0 && sh.readyHint.length > 0);
      assert.ok(getLocalizedFieldShrineBanner(s, 'wood', true, lang).length > 0);
    }
    for (const w of wildflowers) assert.ok(getLocalizedWildflowerName(w, lang).length > 0);
    for (const ad of artDecos) assert.ok(getLocalizedArtDecoName(ad, lang).length > 0);
    for (const res of resonances) assert.ok(getLocalizedResonanceLabel(res, lang).length > 0);
    for (const tod of atmospheres) {
      const at = getLocalizedAtmosphere(tod, lang);
      assert.ok(at.label.length > 0 && at.shortLabel.length > 0);
    }
    for (const d of danceStyles) assert.ok(getLocalizedDanceLabel(d, 'fox_sprig', lang).length > 0);
    for (let i = 0; i < 3; i++) assert.ok(getLocalizedIceCreamFlavor(i, lang).length > 0);
    for (const ws of waystones) assert.ok(getLocalizedWaystoneName(ws, lang).length > 0);
    for (const kind of ['gather_wood', 'gather_stone'] as const) {
      const dp = getLocalizedDivinePassive(kind, lang);
      assert.ok(dp.name.length > 0 && dp.description.length > 0);
    }
  }
});

test('dynamically localizes all 17 generated QQ clues and special powers across EN/ES/DE', () => {
  const layout = generateWorldLayout('AURORA-420');
  assert.equal(layout.qqs.length, 17);

  for (const qq of layout.qqs) {
    const enRiddle = getLocalizedQQRiddle(qq, 'en');
    const esRiddle = getLocalizedQQRiddle(qq, 'es');
    const deRiddle = getLocalizedQQRiddle(qq, 'de');

    assert.ok(enRiddle.length > 10);
    assert.ok(esRiddle.length > 10);
    assert.ok(deRiddle.length > 10);
    assert.notEqual(esRiddle, enRiddle, `Spanish clue should differ from English for ${qq.dna.archetype}`);
    assert.notEqual(deRiddle, enRiddle, `German clue should differ from English for ${qq.dna.archetype}`);
    assert.ok(esRiddle.includes(qq.name), `Spanish clue should preserve QQ name ${qq.name}`);
    assert.ok(deRiddle.includes(qq.name), `German clue should preserve QQ name ${qq.name}`);

    const enAb = getLocalizedQQAbility(qq, 'en');
    const esAb = getLocalizedQQAbility(qq, 'es');
    const deAb = getLocalizedQQAbility(qq, 'de');
    assert.notEqual(esAb.description, enAb.description);
    assert.notEqual(deAb.description, enAb.description);
  }

  // Verify special Legendary Fire Reindeer & Polar Bear ability overrides localize cleanly
  const fireReindeer = layout.qqs.find((q) => q.dna.archetype === 'star_fawn');
  const polarBear = layout.qqs.find((q) => q.dna.archetype === 'qq_polar_bear');
  assert.ok(fireReindeer && polarBear);
  assert.equal(getLocalizedQQAbility(fireReindeer, 'en').name, 'Solar Lantern Blaze');
  assert.equal(getLocalizedQQAbility(fireReindeer, 'es').name, 'Llamarada Solar');
  assert.equal(getLocalizedQQAbility(fireReindeer, 'de').name, 'Sonnen-Flamme');
  assert.equal(getLocalizedQQAbility(polarBear, 'en').name, 'Glacier Aegis');
  assert.equal(getLocalizedQQAbility(polarBear, 'es').name, 'Escudo Glaciar');
  assert.equal(getLocalizedQQAbility(polarBear, 'de').name, 'Gletscher-Schild');
  const snake = layout.qqs.find((q) => q.dna.archetype === 'qq_snake');
  assert.ok(snake);
  assert.equal(getLocalizedQQAbility(snake, 'en').name, 'Sun-Coil Glide');
  assert.equal(getLocalizedQQAbility(snake, 'es').name, 'Desliz Solar');
  assert.equal(getLocalizedQQAbility(snake, 'de').name, 'Sonnen-Schlängler');
});

test('localizes all adaptive narrative events and reward banners while preserving choice IDs', () => {
  const eventIds = [
    'milestone_first_qq',
    'milestone_four_qq',
    'milestone_eight_qq',
    'waystone_meadow',
    'waystone_mushroom',
    'waystone_ruins',
    'waystone_crystal',
  ];
  const baseResonance = { harmony: 1, curiosity: 1, valor: 1 };

  for (const id of eventIds) {
    const enEvent = buildAdaptiveNarrativeEvent(id, baseResonance, 4, []);
    assert.ok(enEvent, `Expected narrative event ${id}`);

    for (const lang of ['es', 'de'] as const) {
      const loc = localizeNarrativeEvent(enEvent, lang);
      assert.equal(loc.id, enEvent.id);
      assert.notEqual(loc.title, enEvent.title);
      assert.notEqual(loc.body, enEvent.body);
      assert.equal(loc.choices.length, enEvent.choices.length);
      loc.choices.forEach((c, idx) => {
        assert.equal(c.id, enEvent.choices[idx].id);
        assert.equal(c.effect, enEvent.choices[idx].effect);
        assert.notEqual(c.label, enEvent.choices[idx].label);
        assert.ok(getLocalizedNarrativeRewardBanner(c.effect, 2, lang).length > 5);
      });
    }
  }
});

test('localizes Music & Audio Credits button, title, subtitle, and back label across EN/ES/DE', () => {
  for (const lang of LANGUAGES) {
    const ui = getUi(lang);
    assert.ok(ui.creditsButton.trim().length > 0);
    assert.ok(ui.creditsTitle.trim().length > 0);
    assert.ok(ui.creditsSubtitle.trim().length > 0);
    assert.ok(ui.creditsBack.trim().length > 0);
  }
  assert.notEqual(getUi('en').creditsTitle, getUi('es').creditsTitle);
  assert.notEqual(getUi('en').creditsTitle, getUi('de').creditsTitle);
  assert.notEqual(getUi('es').creditsTitle, getUi('de').creditsTitle);
});
