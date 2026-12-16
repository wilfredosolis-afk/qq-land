import type { GuardianEmoteId } from './cosmetics';
import type { DailyBountyKind } from './dailyBounties';
import type { TrophyBadgeId } from './trophyAlmanac';
import type {
  ArtDecoRewardId,
  CottageId,
  WildflowerKind,
} from './cottageQuests';
import type { PartyDanceStyle } from './partyDance';
import type {
  DivineFinish,
  DivinePassiveKind,
  FieldShrineKind,
  HidePlacement,
  NarrativeEvent,
  PropKind,
  QQAbilityType,
  QQArchetype,
  QQCreature,
  Rarity,
  ResonanceKey,
  TimeOfDay,
  ZoneId,
} from './types';

export type Language = 'en' | 'es' | 'de';

export const LANGUAGE_STORAGE_KEY = 'qq-land-language';

export const LANGUAGE_OPTIONS: readonly {
  id: Language;
  nativeLabel: string;
  shortCode: string;
}[] = [
  { id: 'en', nativeLabel: 'English', shortCode: 'EN' },
  { id: 'es', nativeLabel: 'Español', shortCode: 'ES' },
  { id: 'de', nativeLabel: 'Deutsch', shortCode: 'DE' },
];

export function isSupportedLanguage(val: unknown): val is Language {
  return val === 'en' || val === 'es' || val === 'de';
}

export function loadSavedLanguage(): Language {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(saved)) return saved;
    }
  } catch {
    // ignore restricted storage
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
  } catch {
    // ignore restricted storage
  }
}

// =============================================================================
// Core Metadata Tables (Species, Zones, Rarities, Finishes, Props, Wildflowers)
// =============================================================================

const SPECIES_LABELS: Record<Language, Record<QQArchetype, string>> = {
  en: {
    fox_sprig: 'Fox',
    cloud_puff: 'Cloud Puff',
    crystal_owl: 'Crystal Owl',
    moss_turtle: 'Moss Turtle',
    star_fawn: 'Fire Reindeer',
    celestial_wyrm: 'Sky Dragon',
    divine_phoenix: 'Phoenix',
    hero_otter: 'Hero Otter',
    qq_cat: 'Cat',
    qq_puffer: 'Pufferfish',
    qq_crocodile: 'Crocodile',
    qq_axolotl: 'Axolotl',
    qq_red_panda: 'Red Panda',
    qq_octopus: 'Octopus',
    qq_koala: 'Koala',
    qq_polar_bear: 'Polar Bear',
    qq_snake: 'Snake',
    qq_crystal_bat: 'Crystal Bat',
    qq_glow_gecko: 'Glow Gecko',
    qq_amethyst_pangolin: 'Amethyst Pangolin',
  },
  es: {
    fox_sprig: 'Zorro',
    cloud_puff: 'Nubecita',
    crystal_owl: 'Búho de Cristal',
    moss_turtle: 'Tortuga Musgo',
    star_fawn: 'Reno de Fuego',
    celestial_wyrm: 'Dragón del Cielo',
    divine_phoenix: 'Fénix',
    hero_otter: 'Nutria Héroe',
    qq_cat: 'Gato',
    qq_puffer: 'Pez Globo',
    qq_crocodile: 'Cocodrilo',
    qq_axolotl: 'Ajolote',
    qq_red_panda: 'Panda Rojo',
    qq_octopus: 'Pulpo',
    qq_koala: 'Koala',
    qq_polar_bear: 'Oso Polar',
    qq_snake: 'Serpiente',
    qq_crystal_bat: 'Murciélago Cristal',
    qq_glow_gecko: 'Geco Luminoso',
    qq_amethyst_pangolin: 'Pangolín Amatista',
  },
  de: {
    fox_sprig: 'Fuchs',
    cloud_puff: 'Wölkchen',
    crystal_owl: 'Kristalleule',
    moss_turtle: 'Moosschildkröte',
    star_fawn: 'Feuer-Rentier',
    celestial_wyrm: 'Himmelsdrache',
    divine_phoenix: 'Phönix',
    hero_otter: 'Helden-Otter',
    qq_cat: 'Katze',
    qq_puffer: 'Kugelfisch',
    qq_crocodile: 'Krokodil',
    qq_axolotl: 'Axolotl',
    qq_red_panda: 'Roter Panda',
    qq_octopus: 'Oktopus',
    qq_koala: 'Koala',
    qq_polar_bear: 'Eisbär',
    qq_snake: 'Schlange',
    qq_crystal_bat: 'Kristall-Fledermaus',
    qq_glow_gecko: 'Leucht-Gecko',
    qq_amethyst_pangolin: 'Amethyst-Schuppentier',
  },
};

const ZONE_FULL_LABELS: Record<Language, Record<ZoneId, string>> = {
  en: {
    sanctuary_meadow: 'Sunlit Sanctuary Meadow',
    mushroom_grove: 'Whispering Mushroom Grove',
    sunken_ruins: 'Sunken Ruin Steps',
    crystal_creek: 'Crystal Creek & Moonlit Shrine',
    frostglen_hollow: 'Frostglen Snowfields',
    sunspire_dunes: 'Sunspire Dunes & Oasis',
    prism_grotto: 'Prism Grotto (Secret Cavern)',
  },
  es: {
    sanctuary_meadow: 'Pradera del Santuario',
    mushroom_grove: 'Bosque de Hongos',
    sunken_ruins: 'Ruinas Antiguas',
    crystal_creek: 'Arroyo Cristal y Santuario Lunar',
    frostglen_hollow: 'Campos Nevados de Frostglen',
    sunspire_dunes: 'Dunas Solares y Oasis',
    prism_grotto: 'Gruta Prisma (Cueva Secreta)',
  },
  de: {
    sanctuary_meadow: 'Sonnige Lagerwiese',
    mushroom_grove: 'Flüsternder Pilzwald',
    sunken_ruins: 'Versunkene Ruinenstufen',
    crystal_creek: 'Kristallbach & Mondschrein',
    frostglen_hollow: 'Frostglen-Schneefelder',
    sunspire_dunes: 'Sonnenspitzen-Dünen & Oase',
    prism_grotto: 'Prismagrotte (Geheimhöhle)',
  },
};

const ZONE_SHORT_LABELS: Record<Language, Record<ZoneId, string>> = {
  en: {
    sanctuary_meadow: 'Sanctuary Camp',
    mushroom_grove: 'Mushroom Grove',
    sunken_ruins: 'Sunken Ruins',
    crystal_creek: 'Crystal Creek',
    frostglen_hollow: 'Frostglen Snow',
    sunspire_dunes: 'Sunspire Dunes',
    prism_grotto: 'Prism Grotto',
  },
  es: {
    sanctuary_meadow: 'Campamento',
    mushroom_grove: 'Bosque de Hongos',
    sunken_ruins: 'Ruinas Antiguas',
    crystal_creek: 'Arroyo Cristal',
    frostglen_hollow: 'Nieve Frostglen',
    sunspire_dunes: 'Dunas Solares',
    prism_grotto: 'Gruta Prisma',
  },
  de: {
    sanctuary_meadow: 'Lagerplatz',
    mushroom_grove: 'Pilzwald',
    sunken_ruins: 'Ruinenstufen',
    crystal_creek: 'Kristallbach',
    frostglen_hollow: 'Frostglen-Schnee',
    sunspire_dunes: 'Sonnendünen',
    prism_grotto: 'Prismagrotte',
  },
};

const RARITY_LABELS: Record<Language, Record<Rarity, string>> = {
  en: {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    legendary: 'Legendary',
    divine: 'Divine',
  },
  es: {
    common: 'Común',
    uncommon: 'Poco Común',
    rare: 'Raro',
    legendary: 'Legendario',
    divine: 'Divino',
  },
  de: {
    common: 'Gewöhnlich',
    uncommon: 'Besonders',
    rare: 'Selten',
    legendary: 'Legendär',
    divine: 'Göttlich',
  },
};

const DIVINE_FINISH_LABELS: Record<Language, Record<DivineFinish, string>> = {
  en: {
    gold: 'Solar Gold',
    silver: 'Lunar Silver',
    bronze: 'Royal Bronze',
    fire: 'Ember Fire',
    rainbow: 'Prismatic Rainbow',
  },
  es: {
    gold: 'Oro Solar',
    silver: 'Plata Lunar',
    bronze: 'Bronce Real',
    fire: 'Fuego Vivo',
    rainbow: 'Arcoíris',
  },
  de: {
    gold: 'Sonnengold',
    silver: 'Mondsilber',
    bronze: 'Königsbronze',
    fire: 'Glutfunken',
    rainbow: 'Regenbogen',
  },
};

const PROP_LABELS: Record<Language, Record<PropKind, string>> = {
  en: {
    hollow_log: 'hollow log',
    moss_slab: 'flat stone',
    giant_mushroom: 'big mushroom',
    sanctuary_crate: 'wooden crate',
    berry_bush: 'berry bush',
    ruin_pillar: 'tall stone pillar',
    spirit_totem: 'wooden totem',
    stone_arch: 'stone arch',
    lantern_post: 'lantern post',
    crystal_boulder: 'glowing crystal rock',
  },
  es: {
    hollow_log: 'tronco hueco',
    moss_slab: 'piedra plana',
    giant_mushroom: 'hongo gigante',
    sanctuary_crate: 'caja de madera',
    berry_bush: 'arbusto de bayas',
    ruin_pillar: 'pilar de piedra',
    spirit_totem: 'tótem de madera',
    stone_arch: 'arco de piedra',
    lantern_post: 'farol',
    crystal_boulder: 'roca de cristal',
  },
  de: {
    hollow_log: 'hohlen Baumstamm',
    moss_slab: 'flachen Stein',
    giant_mushroom: 'großen Pilz',
    sanctuary_crate: 'Holzkiste',
    berry_bush: 'Beerenbusch',
    ruin_pillar: 'hohe Steinsäule',
    spirit_totem: 'Holztotem',
    stone_arch: 'Steinbogen',
    lantern_post: 'Laternenpfahl',
    crystal_boulder: 'leuchtenden Kristallfelsen',
  },
};

const PROP_PROMPT_NAMES: Record<Language, Record<PropKind, string>> = {
  en: {
    hollow_log: 'Hollow Log',
    moss_slab: 'Flat Stone',
    giant_mushroom: 'Big Mushroom',
    sanctuary_crate: 'Wooden Crate',
    berry_bush: 'Berry Bush',
    ruin_pillar: 'Stone Pillar',
    spirit_totem: 'Spirit Totem',
    stone_arch: 'Stone Arch',
    lantern_post: 'Lantern Post',
    crystal_boulder: 'Crystal Rock',
  },
  es: {
    hollow_log: 'Tronco Hueco',
    moss_slab: 'Piedra Plana',
    giant_mushroom: 'Hongo Gigante',
    sanctuary_crate: 'Caja de Madera',
    berry_bush: 'Arbusto de Bayas',
    ruin_pillar: 'Pilar de Piedra',
    spirit_totem: 'Tótem',
    stone_arch: 'Arco de Piedra',
    lantern_post: 'Farol',
    crystal_boulder: 'Roca de Cristal',
  },
  de: {
    hollow_log: 'Hohler Stamm',
    moss_slab: 'Flacher Stein',
    giant_mushroom: 'Großer Pilz',
    sanctuary_crate: 'Holzkiste',
    berry_bush: 'Beerenbusch',
    ruin_pillar: 'Steinsäule',
    spirit_totem: 'Holztotem',
    stone_arch: 'Steinbogen',
    lantern_post: 'Laternenpfahl',
    crystal_boulder: 'Kristallfelsen',
  },
};

const WILDFLOWER_NAMES: Record<Language, Record<WildflowerKind, string>> = {
  en: {
    moonpetal_lily: 'Moonpetal Lily',
    sunbell_blossom: 'Sunbell Blossom',
  },
  es: {
    moonpetal_lily: 'Lirio Lunar',
    sunbell_blossom: 'Flor Campana Solar',
  },
  de: {
    moonpetal_lily: 'Mondblüten-Lilie',
    sunbell_blossom: 'Sonnenglocken-Blüte',
  },
};

const ART_DECO_NAMES: Record<Language, Record<ArtDecoRewardId, string>> = {
  en: {
    deco_sunburst_arch: 'Gilded Sunburst Arch Crown',
    deco_obelisk_lanterns: 'Art Deco Obelisk Lanterns',
    deco_ziggurat_brazier: 'Ziggurat Mosaic & Brass Urns',
  },
  es: {
    deco_sunburst_arch: 'Corona Solar Dorada del Arco',
    deco_obelisk_lanterns: 'Faroles Obelisco Art Déco',
    deco_ziggurat_brazier: 'Mosaico Dorado y Urnas de Bronce',
  },
  de: {
    deco_sunburst_arch: 'Goldene Sonnenkrone für den Bogen',
    deco_obelisk_lanterns: 'Art-Déco-Obelisk-Laternen',
    deco_ziggurat_brazier: 'Goldenes Mosaik & Messingurnen',
  },
};

const RESONANCE_LABELS: Record<Language, Record<ResonanceKey, string>> = {
  en: { harmony: 'Harmony', curiosity: 'Curiosity', valor: 'Valor' },
  es: { harmony: 'Armonía', curiosity: 'Curiosidad', valor: 'Valor' },
  de: { harmony: 'Harmonie', curiosity: 'Neugier', valor: 'Mut' },
};

const ATMOSPHERE_LABELS: Record<
  Language,
  Record<TimeOfDay, { label: string; shortLabel: string }>
> = {
  en: {
    golden_hour: { label: 'Golden Hour', shortLabel: 'Golden' },
    sunlit_noon: { label: 'Sunlit Noon', shortLabel: 'Noon' },
    starlit_dusk: { label: 'Starlit Dusk', shortLabel: 'Dusk' },
  },
  es: {
    golden_hour: { label: 'Hora Dorada', shortLabel: 'Dorada' },
    sunlit_noon: { label: 'Mediodía', shortLabel: 'Sol' },
    starlit_dusk: { label: 'Atardecer', shortLabel: 'Noche' },
  },
  de: {
    golden_hour: { label: 'Goldene Stunde', shortLabel: 'Golden' },
    sunlit_noon: { label: 'Mittagssonne', shortLabel: 'Mittag' },
    starlit_dusk: { label: 'Sternendämmerung', shortLabel: 'Abend' },
  },
};

const ABILITY_TRANSLATIONS: Record<
  Language,
  Record<QQAbilityType, { name: string; shortRole: string; description: string }>
> = {
  en: {
    gale_leap: {
      name: 'Updraft Leap',
      shortRole: 'Super high jump + air double jump',
      description: 'Jump super high and do a second jump right in mid-air!',
    },
    swift_paws: {
      name: 'Creek-Skim Sprint',
      shortRole: 'Run super fast & skate over water',
      description: 'Run super fast, refill your energy, and glide right across water!',
    },
    seeker_pulse: {
      name: 'Compass Chime',
      shortRole: 'Fireflies guide you to a hidden QQ',
      description: 'Sends glowing fireflies to lead you to the closest hidden QQ!',
    },
    true_sight: {
      name: 'Lantern Sight',
      shortRole: 'Makes hidden QQs glow bright',
      description: 'Lights up tall beams over hidden QQs and pops open nearby hiding spots!',
    },
    hazard_ward: {
      name: 'Aegis Dew',
      shortRole: 'Magic shield against traps & Bandit',
      description: 'Makes a glowing shield that blocks traps and stops the Bandit from stealing!',
    },
    harmony_call: {
      name: 'Harmony Call',
      shortRole: 'Calls shy & high-up QQs to you',
      description: 'Sings a gentle song that brings shy and perched QQs down to you!',
    },
    bandit_stun: {
      name: 'Tidebreaker Stun',
      shortRole: 'Freezes the Bandit for 3s',
      description: 'Freezes the Bandit QQ for 3 seconds so you can catch it!',
    },
    ribbon_swim: {
      name: 'Ribbon-Swim',
      shortRole: 'Zoom smoothly over water',
      description: 'Lets you zoom fast across Crystal Creek and refills your energy!',
    },
    somersault_dash: {
      name: 'Somersault Dash',
      shortRole: 'Fast flip dash + bouncy jump',
      description: 'Zoom forward with a playful flip dash and an extra-bouncy jump!',
    },
  },
  es: {
    gale_leap: {
      name: 'Salto de Viento',
      shortRole: 'Salto súper alto y doble salto',
      description: '¡Salta súper alto y haz un segundo salto en el aire!',
    },
    swift_paws: {
      name: 'Carrera Veloz',
      shortRole: 'Corre rápido y patina sobre el agua',
      description: '¡Corre muy rápido, llena tu energía y deslízate sobre el agua!',
    },
    seeker_pulse: {
      name: 'Campana Guía',
      shortRole: 'Luciérnagas muestran el QQ más cercano',
      description: '¡Envía luciérnagas brillantes para guiarte al QQ escondido más cercano!',
    },
    true_sight: {
      name: 'Vista Linterna',
      shortRole: 'Hace brillar a los QQs escondidos',
      description: '¡Enciende rayos de luz sobre QQs escondidos y abre escondites cercanos!',
    },
    hazard_ward: {
      name: 'Escudo Rocío',
      shortRole: 'Escudo mágico contra trampas y Bandido',
      description: '¡Crea un escudo mágico que bloquea trampas y frena al Bandido!',
    },
    harmony_call: {
      name: 'Canto Armónico',
      shortRole: 'Llama a QQs tímidos y en lugares altos',
      description: '¡Canta una dulce canción que acerca a QQs tímidos y de lugares altos!',
    },
    bandit_stun: {
      name: 'Onda Congelante',
      shortRole: 'Congela al Bandido 3 segundos',
      description: '¡Congela al QQ Bandido durante 3 segundos para atraparlo!',
    },
    ribbon_swim: {
      name: 'Nado de Cintas',
      shortRole: 'Deslízate rápido sobre el arroyo',
      description: '¡Te deja cruzar el Arroyo Cristal súper rápido y llena tu energía!',
    },
    somersault_dash: {
      name: 'Voltereta Veloz',
      shortRole: 'Impulso con giro y salto saltarín',
      description: '¡Avanza con una voltereta rápida y un salto súper saltarín!',
    },
  },
  de: {
    gale_leap: {
      name: 'Aufwind-Sprung',
      shortRole: 'Superhoher Sprung + Doppelsprung',
      description: 'Springe superhoch und mach einen zweiten Sprung mitten in der Luft!',
    },
    swift_paws: {
      name: 'Fluss-Sprint',
      shortRole: 'Super schnell laufen & über Wasser gleiten',
      description: 'Laufe superschnell, fülle Energie auf und gleite übers Wasser!',
    },
    seeker_pulse: {
      name: 'Kompass-Klang',
      shortRole: 'Glühwürmchen zeigen das nächste QQ',
      description: 'Schickt leuchtende Glühwürmchen zum nächsten versteckten QQ!',
    },
    true_sight: {
      name: 'Laternenblick',
      shortRole: 'Macht versteckte QQs leuchtend sichtbar',
      description: 'Lässt Lichtstrahlen über versteckten QQs leuchten und öffnet Verstecke!',
    },
    hazard_ward: {
      name: 'Schutztau',
      shortRole: 'Zauberschild gegen Fallen & Bandit',
      description: 'Bildet einen Zauberschild gegen Fallen und stoppt den QQ-Banditen!',
    },
    harmony_call: {
      name: 'Harmonie-Ruf',
      shortRole: 'Lockt scheue & hohe QQs herbei',
      description: 'Singt ein sanftes Lied, das scheue und hohe QQs zu dir lockt!',
    },
    bandit_stun: {
      name: 'Wellen-Stopp',
      shortRole: 'Friert den Banditen 3s lang ein',
      description: 'Friert den QQ-Banditen 3 Sekunden lang ein, damit du ihn fangen kannst!',
    },
    ribbon_swim: {
      name: 'Band-Schwimmen',
      shortRole: 'Schnell über den Bach gleiten',
      description: 'Lässt dich flink über den Kristallbach sausen und füllt Energie auf!',
    },
    somersault_dash: {
      name: 'Purzel-Sprint',
      shortRole: 'Schneller Dreh-Sprint + Hüpfsprung',
      description: 'Sause mit einer flotten Rolle nach vorn und springe extra hoch!',
    },
  },
};

const SPECIAL_ABILITY_OVERRIDES: Record<
  Language,
  {
    solarBlaze: { name: string; shortRole: string; description: string };
    glacierAegis: { name: string; shortRole: string; description: string };
    sunCoilGlide: { name: string; shortRole: string; description: string };
  }
> = {
  en: {
    solarBlaze: {
      name: 'Solar Lantern Blaze',
      shortRole: 'Beacons + fast fire speed & shield',
      description: 'Lights up hidden QQs, boosts your running speed, and shields you with fire!',
    },
    glacierAegis: {
      name: 'Glacier Aegis',
      shortRole: 'Icy shield against traps & Bandit',
      description: 'Makes an icy shield that blocks traps and stops the Bandit from stealing!',
    },
    sunCoilGlide: {
      name: 'Sun-Coil Glide',
      shortRole: 'Fast golden dune sprint',
      description: 'Glides smoothly over warm sands and fills up all your running energy!',
    },
  },
  es: {
    solarBlaze: {
      name: 'Llamarada Solar',
      shortRole: 'Rayos de luz + velocidad y escudo de fuego',
      description: '¡Ilumina QQs escondidos, te hace correr más rápido y te protege con fuego!',
    },
    glacierAegis: {
      name: 'Escudo Glaciar',
      shortRole: 'Escudo de hielo contra trampas y Bandido',
      description: '¡Crea un escudo de hielo que bloquea trampas y detiene al Bandido!',
    },
    sunCoilGlide: {
      name: 'Desliz Solar',
      shortRole: 'Velocidad dorada en las dunas',
      description: '¡Deslízate súper rápido sobre la arena y llena toda tu energía para correr!',
    },
  },
  de: {
    solarBlaze: {
      name: 'Sonnen-Flamme',
      shortRole: 'Lichtstrahlen + Feuertempo & Schild',
      description: 'Macht versteckte QQs sichtbar, macht dich superschnell und schützt mit Feuer!',
    },
    glacierAegis: {
      name: 'Gletscher-Schild',
      shortRole: 'Eisschild gegen Fallen & Bandit',
      description: 'Bildet einen Eisschild gegen Fallen und stoppt den QQ-Banditen!',
    },
    sunCoilGlide: {
      name: 'Sonnen-Schlängler',
      shortRole: 'Flotter goldener Dünensprint',
      description: 'Sause blitzschnell über die warmen Dünen und fülle deine ganze Laufenergie auf!',
    },
  },
};

const DIVINE_PASSIVE_LABELS: Record<
  Language,
  Record<DivinePassiveKind, { name: string; description: string }>
> = {
  en: {
    gather_wood: {
      name: 'Wood Helper',
      description: 'Flies out on its own to bring Wood back to your Campfire!',
    },
    gather_stone: {
      name: 'Stone Helper',
      description: 'Flies out on its own to bring Stone back to grow your Camp!',
    },
  },
  es: {
    gather_wood: {
      name: 'Ayudante de Madera',
      description: '¡Vuela solo para traer Madera a tu Fogata!',
    },
    gather_stone: {
      name: 'Ayudante de Piedra',
      description: '¡Vuela solo para traer Piedra y agrandar tu Campamento!',
    },
  },
  de: {
    gather_wood: {
      name: 'Holz-Helfer',
      description: 'Fliegt von selbst los und bringt Holz zu deinem Lagerfeuer!',
    },
    gather_stone: {
      name: 'Stein-Helfer',
      description: 'Fliegt von selbst los und bringt Stein für ein größeres Lager!',
    },
  },
};

const DANCE_LABELS: Record<
  Language,
  Record<
    | PartyDanceStyle
    | 'octopus'
    | 'koala'
    | 'polar_bear'
    | 'snake'
    | 'crystal_bat'
    | 'glow_gecko'
    | 'amethyst_pangolin',
    string
  >
> = {
  en: {
    backflip_spin: 'Backflip Spin',
    puff_bounce: 'Disco Puff-Pop',
    tail_breakdance: 'Tail Breakdance',
    moonwalk_twirl: 'Moonwalk Pirouette',
    celestial_spiral: 'Celestial Ribbon Spiral',
    ribbon_twirl: 'Ribbon-Swim Twirl',
    somersault_groove: 'Somersault Shuffle',
    octopus: 'Tentacle Wave Twirl',
    koala: 'Eucalyptus Tumble Groove',
    polar_bear: 'Arctic Paw Slide',
    snake: 'Desert Coil Charm',
    crystal_bat: 'Echo Wing Waltz',
    glow_gecko: 'Neon Gecko Shimmy',
    amethyst_pangolin: 'Amethyst Roll Spin',
  },
  es: {
    backflip_spin: 'Giro Mortal',
    puff_bounce: 'Salto Disco',
    tail_breakdance: 'Breakdance de Cola',
    moonwalk_twirl: 'Giro Lunar',
    celestial_spiral: 'Espiral Celestial',
    ribbon_twirl: 'Giro de Cintas',
    somersault_groove: 'Baile de Volteretas',
    octopus: 'Baile de Tentáculos',
    koala: 'Giro de Eucalipto',
    polar_bear: 'Desliz Polar',
    snake: 'Baile de la Cobra',
    crystal_bat: 'Vals de Alas de Cristal',
    glow_gecko: 'Baile Neón del Geco',
    amethyst_pangolin: 'Giro Bola Amatista',
  },
  de: {
    backflip_spin: 'Rückwärts-Salto',
    puff_bounce: 'Disco-Hüpfer',
    tail_breakdance: 'Schweif-Breakdance',
    moonwalk_twirl: 'Mond-Pirouette',
    celestial_spiral: 'Sternen-Spirale',
    ribbon_twirl: 'Bänder-Wirbel',
    somersault_groove: 'Purzelbaum-Tanz',
    octopus: 'Tentakel-Welle',
    koala: 'Eukalyptus-Rolle',
    polar_bear: 'Eisbären-Rutscher',
    snake: 'Wüstenschlangen-Tanz',
    crystal_bat: 'Echoflügel-Walzer',
    glow_gecko: 'Neon-Gecko-Wackler',
    amethyst_pangolin: 'Amethyst-Kugelwirbel',
  },
};

const ICE_CREAM_FLAVORS: Record<Language, readonly [string, string, string]> = {
  en: ['Aurora Mint Cone', 'Glacier Berry Swirl', 'Solar Vanilla Sundae'],
  es: ['Cono Menta Aurora', 'Helado de Bayas Glaciar', 'Copa Vainilla Solar'],
  de: ['Polar-Minz-Hörnchen', 'Gletscher-Beeren-Eis', 'Sonnen-Vanille-Becher'],
};

const FIELD_SHRINE_TRANSLATIONS: Record<
  Language,
  Record<
    FieldShrineKind,
    { name: string; actionLabel: string; readyHint: string }
  >
> = {
  en: {
    supply_hearth: {
      name: "Keeper's Supply Shrine",
      actionLabel: 'Gather Blessing',
      readyHint: '+1 Wood/Stone · Full Energy · 10s Speed',
    },
    chime_arch: {
      name: 'Whispering Chime Arch',
      actionLabel: 'Ring Chime',
      readyHint: 'Shows nearest QQ · 12s Fireflies & Sight',
    },
    healing_spring: {
      name: 'Mossy Healing Spring',
      actionLabel: 'Drink Spring',
      readyHint: '+1 Heart · Full Energy · 12s Magic Shield',
    },
  },
  es: {
    supply_hearth: {
      name: 'Altar de Provisiones',
      actionLabel: 'Recibir Regalo',
      readyHint: '+1 Madera/Piedra · Energía al 100% · 10s Velocidad',
    },
    chime_arch: {
      name: 'Arco de Campanas',
      actionLabel: 'Tocar Campana',
      readyHint: 'Muestra el QQ más cercano · 12s Luz y Guía',
    },
    healing_spring: {
      name: 'Fuente Curativa',
      actionLabel: 'Beber Agua',
      readyHint: '+1 Corazón · Energía al 100% · 12s Escudo',
    },
  },
  de: {
    supply_hearth: {
      name: 'Vorrats-Schrein',
      actionLabel: 'Segen holen',
      readyHint: '+1 Holz/Stein · Volle Energie · 10s Tempo',
    },
    chime_arch: {
      name: 'Flüster-Klangbogen',
      actionLabel: 'Glocke läuten',
      readyHint: 'Zeigt nächstes QQ · 12s Licht & Glühwürmchen',
    },
    healing_spring: {
      name: 'Moos-Heilquelle',
      actionLabel: 'Quelle trinken',
      readyHint: '+1 Herz · Volle Energie · 12s Zauberschild',
    },
  },
};

export interface LocalizedCottageCopy {
  cottageName: string;
  residentName: string;
  residentSubtitle: string;
  requestPrompt: string;
  readyActionLabel: string;
  completedMessage: string;
  otterWaitingPrompt: string;
  otterReadyPrompt: string;
  otterDonePrompt: string;
  otterReadyButton: string;
}

const COTTAGE_TRANSLATIONS: Record<
  Language,
  Record<CottageId, LocalizedCottageCopy>
> = {
  en: {
    otter_family: {
      cottageName: 'Otter Family Cottage',
      residentName: 'The Otter Family',
      residentSubtitle: 'Having warm river soup at their table',
      requestPrompt: 'Catch the Silver Salmon in Crystal Creek for their feast!',
      readyActionLabel: 'Offer Salmon to Otter Family',
      completedMessage: 'The Otter Family loved the Silver Salmon! You unlocked the Parade Whistle!',
      otterWaitingPrompt: 'Catch the Silver Salmon in Crystal Creek and bring it here for a feast!',
      otterReadyPrompt: 'The Otters smell the fresh Silver Salmon! Serve it for their dinner feast!',
      otterDonePrompt: 'The Otters are happily sharing the Salmon Feast! Your Parade Whistle is ready!',
      otterReadyButton: 'Serve Silver Salmon',
    },
    puffer_apothecary: {
      cottageName: 'Pufferfish Apothecary',
      residentName: 'Dr. Pip the Pufferfish',
      residentSubtitle: 'Making glowing river potions inside',
      requestPrompt: 'Bring a glowing Moonpetal Lily from the west meadow for my potion!',
      readyActionLabel: 'Give Moonpetal Lily',
      completedMessage: 'Dr. Pip made a glowing potion and added the Sunburst Crown to your Camp!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    croc_workshop: {
      cottageName: 'Crocodile Workshop',
      residentName: 'Master Crag the Crocodile',
      residentSubtitle: 'Carving gold & wood art inside',
      requestPrompt: 'Show me a Rare, Legendary, or Divine QQ at my window!',
      readyActionLabel: 'Show Off Rare+ QQ',
      completedMessage: 'Master Crag loved your QQ and added Obelisk Lanterns to your Camp!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    cat_conservatory: {
      cottageName: 'Cat Tea House',
      residentName: 'Mochi the Calico Cat',
      residentSubtitle: 'Making warm flower tea inside',
      requestPrompt: 'Bring a golden Sunbell Blossom from the east meadow for my tea!',
      readyActionLabel: 'Give Sunbell Blossom',
      completedMessage: 'Mochi brewed golden tea and added the Ziggurat Mosaic to your Camp!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
  },
  es: {
    otter_family: {
      cottageName: 'Casita de las Nutrias',
      residentName: 'La Familia Nutria',
      residentSubtitle: 'Compartiendo sopa calentita en su mesa',
      requestPrompt: '¡Atrapa el Salmón Plateado en el Arroyo Cristal para su cena!',
      readyActionLabel: 'Dar Salmón a las Nutrias',
      completedMessage: '¡A las Nutrias les encantó el Salmón! ¡Desbloqueaste el Silbato de Desfile!',
      otterWaitingPrompt: '¡Atrapa el Salmón Plateado en el Arroyo Cristal y tráelo para su cena!',
      otterReadyPrompt: '¡Las Nutrias huelen el Salmón Plateado! ¡Sírvelo en su mesa!',
      otterDonePrompt: '¡Las Nutrias disfrutan su festín de Salmón! ¡Ya puedes usar el Silbato!',
      otterReadyButton: 'Servir Salmón Plateado',
    },
    puffer_apothecary: {
      cottageName: 'Botica del Pez Globo',
      residentName: 'Dr. Pip el Pez Globo',
      residentSubtitle: 'Preparando pociones brillantes adentro',
      requestPrompt: '¡Tráeme un Lirio Lunar del prado oeste para mi poción!',
      readyActionLabel: 'Dar Lirio Lunar',
      completedMessage: '¡Dr. Pip preparó su poción y puso la Corona Solar en tu Campamento!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    croc_workshop: {
      cottageName: 'Taller del Cocodrilo',
      residentName: 'Maestro Crag el Cocodrilo',
      residentSubtitle: 'Tallando esculturas de oro y madera',
      requestPrompt: '¡Muéstrame un QQ Raro, Legendario o Divino en mi ventana!',
      readyActionLabel: 'Mostrar QQ Raro+',
      completedMessage: '¡Al Maestro Crag le encantó tu QQ y puso Faroles Obelisco en tu Campamento!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    cat_conservatory: {
      cottageName: 'Casa de Té de la Gata',
      residentName: 'Mochi la Gata Calicó',
      residentSubtitle: 'Preparando té dulce de flores',
      requestPrompt: '¡Tráeme una Flor Campana Solar del prado este para mi té!',
      readyActionLabel: 'Dar Flor Campana Solar',
      completedMessage: '¡Mochi preparó té dorado y puso el Mosaico Dorado en tu Campamento!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
  },
  de: {
    otter_family: {
      cottageName: 'Otter-Familienhaus',
      residentName: 'Die Otter-Familie',
      residentSubtitle: 'Sitzt gemütlich bei warmer Suppe am Tisch',
      requestPrompt: 'Fang den Silberlachs im Kristallbach für ihr Festessen!',
      readyActionLabel: 'Lachs der Otter-Familie geben',
      completedMessage: 'Die Otter-Familie liebt den Silberlachs! Du hast die Paraden-Pfeife freigeschaltet!',
      otterWaitingPrompt: 'Fang den Silberlachs im Kristallbach und bring ihn zum Festessen!',
      otterReadyPrompt: 'Die Otter riechen den frischen Silberlachs! Serviere ihr Festessen!',
      otterDonePrompt: 'Die Otter genießen ihr Lachs-Fest! Deine Paraden-Pfeife ist bereit!',
      otterReadyButton: 'Silberlachs servieren',
    },
    puffer_apothecary: {
      cottageName: 'Kugelfisch-Apotheke',
      residentName: 'Dr. Pip der Kugelfisch',
      residentSubtitle: 'Braut drinnen leuchtende Zaubertränke',
      requestPrompt: 'Bring mir eine leuchtende Mondblüten-Lilie aus dem Westen!',
      readyActionLabel: 'Mondblüten-Lilie geben',
      completedMessage: 'Dr. Pip hat die Goldene Sonnenkrone in deinem Lager aufgestellt!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    croc_workshop: {
      cottageName: 'Krokodil-Werkstatt',
      residentName: 'Meister Crag das Krokodil',
      residentSubtitle: 'Schnitzt drinnen Gold- und Holzkunst',
      requestPrompt: 'Zeig mir ein Seltenes, Legendäres oder Göttliches QQ am Fenster!',
      readyActionLabel: 'Seltenes+ QQ zeigen',
      completedMessage: 'Meister Crag staunte über dein QQ und schenkte dir Obelisk-Laternen!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
    cat_conservatory: {
      cottageName: 'Katzen-Teehaus',
      residentName: 'Mochi die Glückskatze',
      residentSubtitle: 'Kocht drinnen duftenden Blütentee',
      requestPrompt: 'Bring mir eine goldene Sonnenglocken-Blüte aus dem Osten für meinen Tee!',
      readyActionLabel: 'Sonnenglocken-Blüte geben',
      completedMessage: 'Mochi kochte goldenen Tee und schenkte dir das Goldene Mosaik!',
      otterWaitingPrompt: '',
      otterReadyPrompt: '',
      otterDonePrompt: '',
      otterReadyButton: '',
    },
  },
};

// =============================================================================
// Full UI Dictionary (Menus, HUD, Modals, Co-op, Touch Controls)
// =============================================================================

export interface UiStrings {
  languageLabel: string;
  // Title screen
  titleTagline: string;
  enterGame: string;
  resumeSavedRun: string;
  newAdventure: string;
  savedProgressMeta: (collected: number, total: number, modeLabel: string) => string;
  autoSavedBadge: string;
  gameModeLabel: string;
  classicModeLabel: string;
  classicModeHint: string;
  cozyModeLabel: string;
  cozyModeHint: string;
  cozyFireLabel: string;
  onboardingEyebrow: (step: number, total: number) => string;
  onboardingFindOtter: (touchMode: boolean) => string;
  onboardingBankCampfire: string;
  onboardingFollowFireflies: string;
  onboardingDismiss: string;
  coopButton: string;
  worldSeed: string;
  newWorld: string;
  lightingAtmosphere: string;
  controlsHintTouch: string;
  controlsHintDesktop: string;
  // Pause & End-run
  sanctuaryPaused: string;
  musicTitle: string;
  musicSubtitle: string;
  musicOn: string;
  musicOff: string;
  weatherTitle: string;
  weatherSubtitle: string;
  weatherOn: string;
  weatherOff: string;
  partyMusicCreditLabel: string;
  menuMusicCreditLabel: string;
  waterAmbienceCreditLabel: string;
  winterWindCreditLabel: string;
  banditMusicCreditLabel: string;
  waterSplashCreditLabel: string;
  creditsButton: string;
  creditsTitle: string;
  creditsSubtitle: string;
  creditsBack: string;
  // V.2.7 Daily Bounties, Sanctuary Boutique (QQ Dress-Up & Themes) & Dev GLB Exporter
  hudBountiesTitle: string;
  bountiesEyebrow: string;
  bountiesTitle: string;
  bountiesSubtitle: string;
  bountiesStreak: (days: number) => string;
  bountiesAllBonusLabel: (claimed: number, total: number, bonusPearls: number) => string;
  bountiesAllBonusDone: string;
  bountiesClaim: string;
  bountiesClaimed: string;
  bountiesInProgress: string;
  bountiesVisitBoutique: string;
  bannerBountyReady: string;
  bannerBountyClaimed: (pearls: number, tokens: number) => string;
  bannerBountyAllClaimed: (pearls: number, tokens: number, streak: number) => string;
  wardrobeTabGuardian: string;
  wardrobeTabQQDressUp: string;
  wardrobeTabCampThemes: string;
  wardrobePickQQ: string;
  wardrobeNoQQsYet: string;
  wardrobeAccessoriesSection: string;
  wardrobeNoneAccessory: string;
  wardrobeSlotHead: string;
  wardrobeSlotNeck: string;
  wardrobeBuy: string;
  wardrobeEquip: string;
  wardrobeEquipped: string;
  wardrobeFree: string;
  wardrobeNeedMore: (missing: number, currency: string) => string;
  wardrobeThemesSubtitle: string;
  wardrobeVendorOasis: string;
  wardrobeVendorPippin: string;
  wardrobeVendorBoutique: string;
  wardrobeVendorDefault: string;
  glbExportButton: string;
  glbExportTitle: string;
  glbExportSubtitle: string;
  glbExportDownload: string;
  glbExportExporting: string;
  glbExportSuccess: (filename: string, size: string) => string;
  glbExportError: (reason: string) => string;
  resumeExploration: string;
  generateNewSeed: string;
  returnToTitle: string;
  victoryEyebrow: string;
  defeatEyebrow: string;
  victoryTitle: string;
  defeatTitle: string;
  victoryBody: string;
  defeatBody: string;
  qqsFoundLabel: string;
  scoreLabel: string;
  timeLabel: string;
  highestRarity: string;
  noneLabel: string;
  pathLabel: string;
  returnToParty: string;
  exploreNewSeed: string;
  tryAgain: string;
  // Host disconnected
  hostLeftTitle: string;
  hostLeftBody: string;
  // Co-op lobby
  coopTitle: string;
  coopSubtitle: string;
  hostRoom: string;
  joinRoom: string;
  roomCode: string;
  copy: string;
  copied: string;
  retryRoomCode: string;
  generatingCode: string;
  p2Ready: string;
  waitingForP2: string;
  connectingDirectory: string;
  p1Host: string;
  p1Desc: string;
  p2Guest: string;
  p2Desc: string;
  startCoopAdventure: string;
  enterWhileWaiting: string;
  enterHostCode: string;
  connectingToRoom: (code: string) => string;
  joining: string;
  coopJoinFooter: string;
  // Satchel & Almanac
  almanacTitle: string;
  summonWildQQ: string;
  summonShort: string;
  foundCount: (found: number, total: number) => string;
  safeAtCampCount: (safe: number, cap: number) => string;
  withYouCount: (n: number) => string;
  jailedCount: (n: number) => string;
  woodShort: string;
  stoneShort: string;
  collectedTab: (n: number) => string;
  cluesTab: (n: number) => string;
  allFilter: string;
  noQQsYet: string;
  noRarityYet: (rarityLabel: string) => string;
  emptySatchelTip: string;
  safeAtCampBadge: string;
  inJailBadge: string;
  withYouBadge: string;
  inSlot: (n: number) => string;
  pickSlot: string;
  slotLabel: (n: number) => string;
  clueOpen: string;
  locked: string;
  lockedClueText: string;
  // HUD
  vitality: string;
  sanctuary: string;
  firePct: (pct: number) => string;
  fireOut: string;
  fireOutShort: string;
  safeShort: (secured: number, cap: number) => string;
  heldShort: (n: number) => string;
  supplies: string;
  safeHaven: string;
  fireOutUnprotected: string;
  bringToFire: (n: number) => string;
  inNeJail: (n: number) => string;
  droppedQQ: (n: number) => string;
  buriedCount: (n: number) => string;
  salmonToOtter: string;
  grandParty: string;
  encoreDance: string;
  fireworks: string;
  summary: string;
  whistle: string;
  parade: (n: number) => string;
  addWood: string;
  relightFire: string;
  expandBtn: (have: number, cost: number) => string;
  emptySlot: string;
  emptyShort: string;
  befriendAQQ: string;
  moveShort: string;
  worldShort: string;
  stun3sShort: string;
  // Divine Forager HUD
  foragingRes: (res: string) => string;
  bringingRes: (res: string) => string;
  returning: string;
  // Bandit HUD
  banditStunned: (sec: string) => string;
  banditHuntingDivine: string;
  banditBurying: string;
  banditRaid: string;
  banditRetrievingDrop: string;
  banditFleeing: string;
  banditStalking: string;
  banditStunReclaim: (name: string) => string;
  banditStunFrozen: string;
  banditSpottedDivine: string;
  banditWatchMounds: string;
  banditRelightNow: string;
  banditGrabDrop: string;
  banditStopFlee: (name: string) => string;
  banditRetreatTip: string;
  // Proximity Chime
  strongChime: string;
  warmChime: string;
  faintChime: string;
  // Capture Banner
  qqBefriended: (rarity: string) => string;
  autoWood: string;
  autoStone: string;
  cottageThankYou: (rewardName: string) => string;
  // Touch buttons
  touchAct: string;
  touchDash: string;
  touchRun: string;
  touchJump: string;
  touchLeap: string;
  // Utility tooltips
  tooltipSatchel: string;
  tooltipAudio: string;
  tooltipTouchOn: string;
  tooltipTouchOff: string;
  tooltipPause: string;
  // Engine dynamic prompts & banners
  promptReclaim: string;
  promptFromBandit: (name: string) => string;
  promptReclaimHint: string;
  promptPickUp: string;
  promptDroppedQQ: (name: string) => string;
  promptDroppedHint: string;
  promptUnlock: string;
  promptBanditJail: (n: number) => string;
  promptUnlockJailHint: string;
  promptPeekUnder: string;
  promptLookBehind: string;
  promptCheckTop: string;
  promptHideHint: string;
  promptBefriend: string;
  promptBefriendHint: string;
  promptBounceUp: string;
  promptJumpUp: string;
  promptRedPandaSummit: string;
  promptRedPandaHint: string;
  promptJumpHighHint: string;
  promptDroppedWood: string;
  promptDroppedStone: string;
  promptDigUp: string;
  promptGather: string;
  promptBuriedWood: string;
  promptBuriedStone: string;
  promptWoodLogs: string;
  promptStoneCrystals: string;
  promptWoodHint: string;
  promptStoneHint: string;
  promptCommune: string;
  promptWaystoneHint: string;
  promptSecureQQs: (n: number) => string;
  promptCampfire: string;
  promptCampfireFullHint: (n: number) => string;
  promptCampfireSafeHint: string;
  promptRelight: string;
  promptFireOutGatherWood: string;
  promptRelightHint: string;
  promptNeedWoodHint: string;
  promptExpandRing: (cost: number) => string;
  promptSanctuaryRing: string;
  promptExpandHint: (nextCap: number) => string;
  promptStokeFire: string;
  promptRestBy: string;
  promptStokeHint: string;
  promptRestHint: string;
  promptCatch: string;
  promptSilverSalmon: string;
  promptSalmonHint: string;
  promptPick: string;
  promptWildflowerHint: string;
  promptOrderScoop: string;
  promptChillingBatch: string;
  promptPenguinKiosk: string;
  promptPenguinReadyHint: string;
  promptPenguinWaitHint: (sec: number) => string;
  promptVisitBazaar: string;
  promptOasisBazaarSubject: string;
  promptOasisBazaarHint: string;
  promptGatherSunfireDate: string;
  promptSunfireDateSubject: string;
  promptSunfireDateHint: (collected: number, target: number) => string;
  promptGatherFrostberry: string;
  promptFrostberrySubject: string;
  promptFrostberryHint: (collected: number, target: number) => string;
  promptDeliverPolarScoop: string;
  promptDeliverPolarScoopHint: string;
  promptVisitPippin: string;
  promptPippinShopHint: string;
  promptRecharging: string;
  promptShrineWaitHint: (sec: number) => string;
  promptStepBack: string;
  promptPeekWindow: string;
  promptPeekStepHint: string;
  promptPeekWindowHint: string;
  proximityUnderHint: (prop: string) => string;
  proximityBehindHint: (prop: string) => string;
  proximityTopHint: (prop: string) => string;
  proximityReadyHint: (name: string) => string;
  // Common Banners
  bannerReturnCampWood: string;
  bannerReturnCampStone: string;
  bannerCampHealed: string;
  bannerFoundHiding: (name: string) => string;
  bannerPenguinChilling: (sec: number) => string;
  bannerPenguinServed: (flavor: string, healed: boolean) => string;
  bannerSunfireDateFound: (collected: number, target: number) => string;
  bannerOasisQuestAccepted: string;
  bannerOasisQuestCompleted: (tokens: number, pearls: number) => string;
  bannerShopBought: (
    name: string,
    vendor?: 'oasis_bazaar' | 'pippin_frost_scoops' | 'sanctuary_trader',
  ) => string;
  bannerShopNotEnough: (missing: number, currencyLabel: string) => string;
  bannerShopEquipped: (name: string) => string;
  bannerShopTreatUsed: (name: string) => string;
  bannerShopFireworks: string;
  sunTokensLabel: string;
  starPearlsLabel: string;
  oasisShopTitle: string;
  oasisShopSubtitle: string;
  oasisQuestTitle: string;
  oasisQuestSummary: string;
  oasisQuestAcceptBtn: string;
  oasisQuestTurnInBtn: string;
  oasisQuestProgress: (collected: number, target: number) => string;
  oasisQuestDoneBadge: string;
  oasisQuestRewardLine: string;
  shopBuyBtn: string;
  shopOwnedLabel: string;
  shopEquippedLabel: string;
  shopEquipBtn: string;
  shopClassicThemeBtn: string;
  shopUseBtn: (charges: number) => string;
  shopNeedMore: (missing: number) => string;
  shopSectionWares: string;
  shopCloseBtn: string;
  pippinShopTitle: string;
  pippinShopSubtitle: string;
  pippinQuestTitle: string;
  pippinQuestSummary: string;
  pippinQuestAcceptBtn: string;
  pippinQuestCraftBtn: string;
  pippinQuestDeliverHint: string;
  pippinQuestDeliverNowBtn: string;
  pippinQuestProgress: (collected: number, target: number) => string;
  pippinQuestDoneBadge: string;
  pippinQuestRewardLine: string;
  pippinFreeTreatBtn: string;
  pippinFreeTreatWait: (sec: number) => string;
  pippinSectionWares: string;
  pippinCloseBtn: string;
  bannerFrostberryFound: (collected: number, target: number) => string;
  bannerPippinQuestAccepted: string;
  bannerPippinScoopCrafted: string;
  bannerPippinQuestCompleted: (tokens: number, pearls: number) => string;
  emotesLabel: string;
  emoteWave: string;
  emoteCheer: string;
  emoteDance: string;
  wardrobeLabel: string;
  wardrobeTitle: string;
  wardrobeSubtitle: (playerShort: string) => string;
  wardrobeCloaks: string;
  wardrobeHats: string;
  wardrobeAuras: string;
  wardrobeLockedOasis: string;
  wardrobeLockedPippin: string;
  wardrobeCloseBtn: string;
  bannerPartnerEmote: (playerShort: string, emoteLabel: string) => string;
  bannerShrineWait: (name: string, sec: number) => string;
  bannerAegisAbsorbed: string;
  bannerEncoreDance: (total: number) => string;
  bannerAllFound: string;
  bannerSensesNear: (qqName: string, targetName: string) => string;
  bannerSolarBlaze: (name: string, uncovered: number) => string;
  bannerLanternSight: (name: string, uncovered: number) => string;
  bannerNeedSecureForParade: string;
  bannerParadeCalled: (n: number) => string;
  bannerParadeHome: string;
  bannerP2Joined: string;
  bannerJoinedRoom: (code: string) => string;
  // Additional HUD & Engine localization keys
  fleeingHome: string;
  woodTooltip: string;
  stoneTooltip: string;
  copyRoomTooltip: string;
  p1Short: string;
  p2Short: string;
  paradeWhistleReward: string;
  cottageActiveReadyHint: (action: string) => string;
  cottageActiveDoneHint: string;
  cottageOtterReadyHint: string;
  cottageOtterDoneHint: string;
  cottageNearDoneHint: (reward: string) => string;
  cottageNearReadyHint: (action: string, reward: string) => string;
  cottageNearAskHint: (prompt: string) => string;
  bannerNoWood: string;
  bannerFireAlreadyFull: string;
  bannerFireRelit: string;
  bannerFireAdded: (pct: number) => string;
  bannerFireWentOut: string;
  bannerCampMax: string;
  bannerNeedStone: (need: number, have: number) => string;
  bannerCampExpanded: (level: number, cap: number) => string;
  bannerMushroomChallenge: string;
  bannerRedPandaBounceTip: (name: string) => string;
  bannerSecuredQQs: (n: number, safe: number, cap: number, capFullCost: number | null, fireOut: boolean) => string;
  bannerCampFull: (safe: number, cap: number, cost: number) => string;
  bannerCampStatus: (safe: number, cap: number, pct: number) => string;
  bannerCampFireOutWarn: string;
  bannerReclaimedBandit: (name: string) => string;
  bannerWildQQSpawned: (rarity: string, name: string, ability: string) => string;
  bannerCaughtSalmon: (byP2: boolean) => string;
  bannerGrandParty: (total: number) => string;
  bannerSwiftPaws: (name: string, potency: string) => string;
  bannerUpdraftLeap: (name: string, potency: string, gusted: number) => string;
  bannerAegisCast: (name: string, potency: string, calmed: number) => string;
  bannerHarmonyCast: (name: string, coaxed: number) => string;
  bannerBanditStunCast: (name: string) => string;
  bannerRibbonSwim: (name: string, potency: string) => string;
  bannerSomersaultDash: (name: string, potency: string) => string;
  bannerAbilityGeneric: (name: string, ability: string) => string;
  bannerPickedDroppedQQ: (name: string) => string;
  bannerRescuedJail: (n: number) => string;
  bannerRecoveredDrop: (isWood: boolean, count: number) => string;
  bannerGatheredResource: (isWood: boolean, wasBuried: boolean, count: number) => string;
  bannerPickedWildflower: (flowerName: string) => string;
  bannerHeartsFaded: string;
  bannerHazardOuch: string;
  bannerDivineOut: (name: string, passiveName: string, resName: string) => string;
  bannerDivineReturned: (name: string, resName: string) => string;
  bannerBanditSpottedDivine: (name: string) => string;
  bannerBanditJailed: (name: string) => string;
  bannerBanditAttackedDivine: (name: string, droppedRes: string | null) => string;
  bannerBanditFireOutRaid: string;
  bannerBanditRaided: (stolenName: string, droppedNames: string | null) => string;
  bannerBanditScoopedDrop: (name: string) => string;
  bannerBanditAmbush: string;
  bannerBanditSpottedYou: string;
  bannerBanditRepelled: string;
  bannerBanditStole: (name: string, droppedNames: string | null) => string;
  bannerBanditBuried: (resName: string) => string;
  bannerCampLightProtected: string;
  bannerP2Disconnected: string;
  bannerP2Uncovered: (name: string) => string;
  bannerP2Reclaimed: (name: string) => string;
  bannerP2PickedDroppedQQ: (name: string) => string;
  bannerP2RescuedJail: (n: number) => string;
  bannerP2RecoveredRes: (resName: string, count: number) => string;
  bannerP2GatheredRes: (resName: string, wasBuried: boolean, count: number) => string;
  bannerP2PickedFlower: (flowerName: string) => string;
  bannerP2ParadeCalled: (n: number) => string;
  bannerP2ParadeHome: string;
  // Lifetime Trophy Almanac & Seed History
  trophiesTab: (earned: number, total: number) => string;
  trophiesModalTitle: string;
  trophiesModalSubtitle: string;
  trophyOpenTitleBtn: string;
  trophySpeciesLabel: string;
  trophyFinishesLabel: string;
  trophyVictoriesLabel: string;
  trophyBestTimeLabel: string;
  trophyBestScoreLabel: string;
  trophyFinishesHeading: string;
  trophyFinishFound: string;
  trophyFinishHidden: string;
  trophyBadgesHeading: string;
  trophyBadgeEarned: string;
  trophyBadgeLocked: string;
  trophySeedsHeading: string;
  trophyNoSeedsYet: string;
  trophySeedActiveBadge: string;
  trophySeedDoneBadge: string;
  trophyPlaySeedBtn: string;
  trophyStarSeedLabel: string;
  trophyUnstarSeedLabel: string;
  trophySeedBestMeta: (collected: number, total: number, score: number) => string;
  // Prism Grotto Secret Waterfall Cavern
  promptEnterCavern: string;
  promptWaterfallPortalSubject: string;
  promptWaterfallPortalHint: string;
  promptExitCavern: string;
  promptReturnPortalSubject: string;
  promptReturnPortalHint: string;
  bannerEnteredCavern: string;
  bannerExitedCavern: string;
  bannerCavernSecretFound: (name: string, pearls: number) => string;
  secretGrottoBadge: string;
  cavernCrystalBatSummit: string;
  cavernCrystalBatHint: string;
  cavernSafeZoneTag: string;
}

const UI_STRINGS: Record<Language, UiStrings> = {
  en: {
    languageLabel: 'Language',
    titleTagline:
      'Find 17 unique QQs—from the Polar Bear and Sunspire Snake to the Octopus, Koala, Hero Otter, and Red Panda! Keep your Campfire lit, explore snow & dunes, and throw a Grand Sanctuary Party.',
    enterGame: 'Enter QQ Land',
    resumeSavedRun: 'Continue Saved Game',
    newAdventure: 'Start New Game',
    savedProgressMeta: (collected, total, modeLabel) =>
      `${collected}/${total} QQs · ${modeLabel}`,
    autoSavedBadge: 'Auto-Saved',
    gameModeLabel: 'Game Mode',
    classicModeLabel: 'Classic',
    classicModeHint: 'Bandit & campfire',
    cozyModeLabel: 'Cozy Mode',
    cozyModeHint: 'No Bandit · Ever-warm fire',
    cozyFireLabel: 'Cozy · Warm',
    onboardingEyebrow: (step, total) => `Quick Guide · ${step}/${total}`,
    onboardingFindOtter: (touchMode) =>
      touchMode
        ? 'Find Rippletide the Otter nearby and tap Act!'
        : 'Find Rippletide the Otter nearby and press E!',
    onboardingBankCampfire: 'Walk back to the glowing Campfire to keep your QQ safe!',
    onboardingFollowFireflies:
      'Stand still 3s to follow golden fireflies, or open your Bag for riddles!',
    onboardingDismiss: 'Hide guide',
    coopButton: '2-Player Co-op',
    worldSeed: 'World Seed',
    newWorld: 'New World',
    lightingAtmosphere: 'Lighting Atmosphere',
    controlsHintTouch:
      'Left Stick Move · Drag Screen Look · Pinch Zoom · Jump, Dash & Act · Tap Companion Powers',
    controlsHintDesktop:
      'WASD Move · Mouse Drag Look · Space Jump · E Interact · F Wood · U Expand · 1–3 Powers · I Almanac · Esc Pause',
    sanctuaryPaused: 'Game Paused',
    musicTitle: 'QQ Land Music',
    musicSubtitle: 'Meadow, dusk, bandit & party music',
    musicOn: 'Music On',
    musicOff: 'Music Off',
    weatherTitle: 'Weather & Sky Accents',
    weatherSubtitle: 'Meadow petals, dusk fireflies & Frostglen aurora',
    weatherOn: 'On',
    weatherOff: 'Off',
    partyMusicCreditLabel: 'Celebration Music',
    menuMusicCreditLabel: 'Menu Music',
    waterAmbienceCreditLabel: 'Water Ambience',
    winterWindCreditLabel: 'Winter Winds',
    banditMusicCreditLabel: 'Bandit Chase Music',
    waterSplashCreditLabel: 'Water Splash',
    creditsButton: 'Credits',
    creditsTitle: 'Music & Audio Credits',
    creditsSubtitle: 'Music and sound effects used in QQ Land',
    creditsBack: 'Back',
    hudBountiesTitle: 'Daily Bounties',
    bountiesEyebrow: 'Daily Star Board',
    bountiesTitle: 'Daily Bounties',
    bountiesSubtitle: 'Finish today’s 3 fun goals to earn Star Pearls for QQ hats and Deluxe Camp Themes!',
    bountiesStreak: (days) => (days === 1 ? '1-Day Streak' : `${days}-Day Streak`),
    bountiesAllBonusLabel: (claimed, total, bonusPearls) =>
      `Finish all 3 (${claimed}/${total}) for +${bonusPearls} bonus Star Pearls`,
    bountiesAllBonusDone: 'All 3 Daily Bounties claimed! Bonus Star Pearls earned!',
    bountiesClaim: 'Claim',
    bountiesClaimed: 'Claimed',
    bountiesInProgress: 'Keep Going',
    bountiesVisitBoutique: 'Dress Up QQs',
    bannerBountyReady: 'Daily Bounty complete! Open the Bounties board to claim your reward!',
    bannerBountyClaimed: (pearls, tokens) =>
      `Bounty claimed! +${pearls} Star Pearls · +${tokens} Sun Tokens!`,
    bannerBountyAllClaimed: (pearls, tokens, streak) =>
      `All 3 Bounties done! +${pearls} Star Pearls · +${tokens} Sun Tokens · ${streak}-day streak!`,
    wardrobeTabGuardian: 'Guardian',
    wardrobeTabQQDressUp: 'QQ Dress-Up',
    wardrobeTabCampThemes: 'Camp Themes',
    wardrobePickQQ: 'Choose a Befriended QQ',
    wardrobeNoQQsYet: 'Befriend any QQ in the valley first to dress them up in cute hats and scarves!',
    wardrobeAccessoriesSection: 'Companion Accessories',
    wardrobeNoneAccessory: 'No Accessory',
    wardrobeSlotHead: 'Hat',
    wardrobeSlotNeck: 'Neck',
    wardrobeBuy: 'Buy',
    wardrobeEquip: 'Equip',
    wardrobeEquipped: 'Wearing',
    wardrobeFree: 'Free',
    wardrobeNeedMore: (missing, currency) => `Need ${missing} more ${currency}`,
    wardrobeThemesSubtitle: 'Transform your Sanctuary Campfire ring into a new magical look!',
    wardrobeVendorOasis: 'Oasis Bazaar',
    wardrobeVendorPippin: 'Frost Scoops',
    wardrobeVendorBoutique: 'Boutique',
    wardrobeVendorDefault: 'Starter',
    glbExportButton: 'Roblox .glb Export',
    glbExportTitle: 'Export 3D Assets (.glb)',
    glbExportSubtitle: 'Download clean binary GLB meshes for Roblox Studio or Blender.',
    glbExportDownload: 'Export .glb',
    glbExportExporting: 'Exporting...',
    glbExportSuccess: (filename, size) => `Saved ${filename} (${size})`,
    glbExportError: (reason) => `Export failed: ${reason}`,
    resumeExploration: 'Keep Playing',
    generateNewSeed: 'Start a New World',
    returnToTitle: 'Back to Title',
    victoryEyebrow: 'All QQs Found!',
    defeatEyebrow: 'Out of Hearts',
    victoryTitle: 'Keeper of QQ Land',
    defeatTitle: 'Rest at the Campfire',
    victoryBody: 'Every QQ across the valley is now safe and dancing together at your Camp!',
    defeatBody: 'The traps got you this time, but the QQs are still waiting for you!',
    qqsFoundLabel: 'QQs Found',
    scoreLabel: 'Score',
    timeLabel: 'Time',
    highestRarity: 'Best Rarity',
    noneLabel: 'None',
    pathLabel: 'Style',
    returnToParty: 'Back to the Party!',
    exploreNewSeed: 'Play a New World',
    tryAgain: 'Try Again',
    hostLeftTitle: 'Player 1 Left the World',
    hostLeftBody:
      'The Host ended the Co-op game or lost connection. Go back to the title screen to play Solo or join a new room.',
    coopTitle: '2-Player Co-op',
    coopSubtitle: 'Play QQ Land together with a 4-letter Room Code',
    hostRoom: 'Host Room',
    joinRoom: 'Join Room',
    roomCode: 'Room Code',
    copy: 'Copy',
    copied: 'Copied',
    retryRoomCode: 'Try Again',
    generatingCode: 'Making room code…',
    p2Ready: 'Player 2 joined and is ready!',
    waitingForP2: 'Waiting for Player 2 — or start now and let them join anytime!',
    connectingDirectory: 'Connecting…',
    p1Host: 'P1 · Host',
    p1Desc: 'Gold crown & cape trim',
    p2Guest: 'P2 · Guest',
    p2Desc: 'Blue crown & cape trim',
    startCoopAdventure: 'Start Co-op Adventure',
    enterWhileWaiting: 'Start While Waiting',
    enterHostCode: 'Enter 4-Letter Room Code',
    connectingToRoom: (code) => `Joining room ${code}…`,
    joining: 'Joining…',
    coopJoinFooter: 'You will join Player 1 in the same world and share Wood, Stone, and QQs!',
    almanacTitle: 'QQ Satchel & Almanac',
    summonWildQQ: 'Summon Wild QQ',
    summonShort: 'Summon QQ',
    foundCount: (found, total) => `${found}/${total} Found`,
    safeAtCampCount: (safe, cap) => `${safe}/${cap} Safe at Camp`,
    withYouCount: (n) => `${n} With You`,
    jailedCount: (n) => `${n} Jailed`,
    woodShort: 'Wood',
    stoneShort: 'Stone',
    collectedTab: (n) => `Collected (${n})`,
    cluesTab: (n) => `Clues (${n})`,
    allFilter: 'All',
    noQQsYet: 'No QQs found yet!',
    noRarityYet: (r) => `No ${r} QQs found yet`,
    emptySatchelTip:
      'Listen for chimes, peek behind bushes and logs, and bring QQs back to the Campfire to keep them safe!',
    safeAtCampBadge: 'Safe at Camp',
    inJailBadge: 'In Jail',
    withYouBadge: 'With You',
    inSlot: (n) => `In Slot ${n}`,
    pickSlot: 'Pick a Slot',
    slotLabel: (n) => `Slot ${n}`,
    clueOpen: 'Clue Open',
    locked: 'Locked',
    lockedClueText: 'Find more QQs or touch a glowing Waystone to unlock this clue!',
    vitality: 'Hearts',
    sanctuary: 'Camp',
    firePct: (pct) => `Fire ${pct}%`,
    fireOut: 'FIRE OUT',
    fireOutShort: 'OUT',
    safeShort: (s, c) => `${s}/${c} Safe`,
    heldShort: (n) => `${n} Held`,
    supplies: 'Supplies',
    safeHaven: 'Safe Camp',
    fireOutUnprotected: 'Fire Out — Add Wood!',
    bringToFire: (n) => `Bring ${n} QQ${n > 1 ? 's' : ''} to Fire`,
    inNeJail: (n) => `${n} in NE Jail`,
    droppedQQ: (n) => `${n} Dropped QQ${n > 1 ? 's' : ''}`,
    buriedCount: (n) => `${n} Buried`,
    salmonToOtter: 'Silver Salmon → Otter Cottage',
    grandParty: 'Grand Sanctuary Party',
    encoreDance: 'Encore Dance!',
    fireworks: 'Fireworks',
    summary: 'Summary',
    whistle: 'Whistle',
    parade: (n) => `Parade (${n})`,
    addWood: 'Add Wood',
    relightFire: 'Relight Fire',
    expandBtn: (have, cost) => `Expand (${have}/${cost})`,
    emptySlot: 'Empty Slot',
    emptyShort: 'Empty',
    befriendAQQ: 'Find a QQ',
    moveShort: 'Move',
    worldShort: 'Power',
    stun3sShort: 'Stun 3s',
    foragingRes: (res) => `Finding ${res}`,
    bringingRes: (res) => `Bringing +1 ${res}`,
    returning: 'Coming Back',
    banditStunned: (sec) => `Bandit Frozen ${sec}s`,
    banditHuntingDivine: 'Bandit Chasing Helper!',
    banditBurying: 'Bandit Burying Supplies',
    banditRaid: 'Camp Raid!',
    banditRetrievingDrop: 'Bandit Taking Dropped QQ!',
    banditFleeing: 'Running to Jail!',
    banditStalking: 'Bandit Nearby!',
    banditStunReclaim: (name) => `Run up to rescue ${name}!`,
    banditStunFrozen: 'The Bandit is frozen in place!',
    banditSpottedDivine: 'The Bandit spotted a Divine Helper!',
    banditWatchMounds: 'Look for dirt mounds to dig up!',
    banditRelightNow: 'Relight your Campfire with Wood right away!',
    banditGrabDrop: 'Grab your dropped QQ before the Bandit!',
    banditStopFlee: (name) => `Stop the Bandit before it jails ${name}!`,
    banditRetreatTip: 'Run to a lit Campfire or freeze it with Rippletide!',
    strongChime: 'Strong Chime',
    warmChime: 'Warm Chime',
    faintChime: 'Faint Chime',
    qqBefriended: (r) => `${r} QQ Found!`,
    autoWood: 'Brings Wood automatically',
    autoStone: 'Brings Stone automatically',
    cottageThankYou: (reward) => `Thank you! ${reward} is now at your Camp!`,
    touchAct: 'Act',
    touchDash: 'Dash',
    touchRun: 'Run',
    touchJump: 'Jump',
    touchLeap: 'Leap',
    tooltipSatchel: 'QQ Almanac',
    tooltipAudio: 'Toggle Sound',
    tooltipTouchOn: 'Switch to Keyboard/Mouse',
    tooltipTouchOff: 'Show Touch Controls',
    tooltipPause: 'Pause',
    promptReclaim: 'Rescue',
    promptFromBandit: (name) => `${name} from Bandit`,
    promptReclaimHint: 'Catch the Bandit to get your QQ back!',
    promptPickUp: 'Pick Up',
    promptDroppedQQ: (name) => name,
    promptDroppedHint: 'Grab your dropped QQ before the Bandit does!',
    promptUnlock: 'Open',
    promptBanditJail: (n) => `Bandit Jail (${n} QQ${n > 1 ? 's' : ''})`,
    promptUnlockJailHint: 'Free every jailed QQ!',
    promptPeekUnder: 'Peek under',
    promptLookBehind: 'Look behind',
    promptCheckTop: 'Check on top of',
    promptHideHint: 'A QQ is hiding right here!',
    promptBefriend: 'Befriend',
    promptBefriendHint: 'Make friends with this QQ!',
    promptBounceUp: 'Bounce Up',
    promptJumpUp: 'Jump Up',
    promptRedPandaSummit: 'Giant Pink Mushrooms',
    promptRedPandaHint: 'Bounce up the glowing mushrooms to reach the Red Panda!',
    promptJumpHighHint: 'Jump up high to reach this QQ!',
    promptDroppedWood: 'Dropped Wood',
    promptDroppedStone: 'Dropped Stone',
    promptDigUp: 'Dig Up',
    promptGather: 'Gather',
    promptBuriedWood: 'Buried Wood',
    promptBuriedStone: 'Buried Stone',
    promptWoodLogs: 'Wood Logs',
    promptStoneCrystals: 'Stone Crystals',
    promptWoodHint: 'Used to keep the Campfire burning',
    promptStoneHint: 'Used to grow your Camp space',
    promptCommune: 'Touch',
    promptWaystoneHint: 'Ancient glowing stone with a gift & clue',
    promptSecureQQs: (n) => `Keep ${n} QQ${n > 1 ? 's' : ''} Safe at`,
    promptCampfire: 'Campfire',
    promptCampfireFullHint: (n) => `Camp is full! Gather Stone to make room for ${n} more.`,
    promptCampfireSafeHint: 'Keep your QQs safe & refill your Hearts!',
    promptRelight: 'Relight',
    promptFireOutGatherWood: 'Need Wood for',
    promptRelightHint: 'Use 1 Wood to relight the Campfire!',
    promptNeedWoodHint: 'Find Wood logs nearby to relight the Campfire!',
    promptExpandRing: (cost) => `Grow Camp (${cost} Stone)`,
    promptSanctuaryRing: 'Campfire Ring',
    promptExpandHint: (nextCap) => `Makes room for ${nextCap} safe QQs!`,
    promptStokeFire: 'Add Wood to',
    promptRestBy: 'Warm up by',
    promptStokeHint: 'Adds +35% fire fuel!',
    promptRestHint: 'Your QQs are cozy and safe here!',
    promptCatch: 'Catch',
    promptSilverSalmon: 'Silver Salmon',
    promptSalmonHint: 'Bring it to the Otter Family Cottage for a feast!',
    promptPick: 'Pick',
    promptWildflowerHint: 'A neighbor by the river is looking for this flower!',
    promptOrderScoop: 'Get Free Ice Cream',
    promptChillingBatch: 'Making Ice Cream',
    promptPenguinKiosk: "Chef Pippin's Ice Cream Stand",
    promptPenguinReadyHint: 'Free treat! +1 Heart · Full Energy · 12s Speed & Shield',
    promptPenguinWaitHint: (sec) => `Fresh scoop ready in ${sec}s!`,
    promptVisitBazaar: 'Browse Bazaar',
    promptOasisBazaarSubject: "Merchant Scorch's Oasis Bazaar",
    promptOasisBazaarHint: 'Trade Sun Tokens & Star Pearls · Desert Quest',
    promptGatherSunfireDate: 'Pick Golden Date',
    promptSunfireDateSubject: 'Sunfire Date Cluster',
    promptSunfireDateHint: (collected, target) => `Desert Quest (${collected}/${target}) · +5 Sun Tokens`,
    promptGatherFrostberry: 'Pick Frostberry',
    promptFrostberrySubject: 'Glowing Frostberry Bush',
    promptFrostberryHint: (collected, target) => `Winter Quest (${collected}/${target}) · +5 Sun Tokens`,
    promptDeliverPolarScoop: 'Give Frostberry Scoop',
    promptDeliverPolarScoopHint: 'Complete Chef Pippin’s Winter Quest · Unlock Ice Fountain!',
    promptVisitPippin: 'Visit Frost Scoops',
    promptPippinShopHint: 'Free Treat · Winter Shop · Frostberry Quest',
    promptRecharging: 'Recharging',
    promptShrineWaitHint: (sec) => `Ready again in ${sec}s`,
    promptStepBack: 'Step Back from',
    promptPeekWindow: 'Peek Inside',
    promptPeekStepHint: 'Drag to look around · Press F if you have their gift',
    promptPeekWindowHint: 'Look through the window to say hi!',
    proximityUnderHint: (p) => `Check under a ${p} nearby`,
    proximityBehindHint: (p) => `Look behind a ${p} nearby`,
    proximityTopHint: (p) => `Look on top of a ${p} nearby`,
    proximityReadyHint: (name) => `${name} is ready to be friends!`,
    bannerReturnCampWood: 'Go back to the Campfire to add Wood!',
    bannerReturnCampStone: 'Go back to the Campfire to grow your Camp with Stone!',
    bannerCampHealed: 'The warm Campfire refilled all your Hearts!',
    bannerFoundHiding: (name) => `You found ${name}! Press E again to be friends!`,
    bannerPenguinChilling: (sec) => `Chef Pippin is mixing a fresh batch (${sec}s left)!`,
    bannerPenguinServed: (flavor, healed) =>
      `Chef Pippin gave you a ${flavor}! ${healed ? '+1 Heart · ' : ''}Full Energy · 12s Speed & Shield!`,
    bannerSunfireDateFound: (collected, target) =>
      collected >= target
        ? `Picked all ${target} Sunfire Dates! Bring them to Merchant Scorch at the Oasis Bazaar!`
        : `Picked a Sunfire Date (${collected}/${target})! +5 Sun Tokens`,
    bannerOasisQuestAccepted: 'Desert Quest started! Find 3 golden Sunfire Dates in Sunspire Dunes!',
    bannerOasisQuestCompleted: (tokens, pearls) =>
      `Merchant Scorch cheered! +${tokens} Sun Tokens · +${pearls} Star Pearls · Oasis Lanterns installed at Camp!`,
    bannerShopBought: (name, vendor) =>
      vendor === 'pippin_frost_scoops'
        ? `Bought ${name} from Chef Pippin!`
        : vendor === 'sanctuary_trader'
          ? `Unlocked ${name} at the Sanctuary Boutique!`
          : `Bought ${name} from Merchant Scorch!`,
    bannerShopNotEnough: (missing, currencyLabel) => `Need ${missing} more ${currencyLabel}!`,
    bannerShopEquipped: (name) => `Equipped ${name}!`,
    bannerShopTreatUsed: (name) => `Used ${name}! Golden boost active!`,
    bannerShopFireworks: 'Oasis Festival Fireworks launched into the desert sky!',
    sunTokensLabel: 'Sun Tokens',
    starPearlsLabel: 'Star Pearls',
    oasisShopTitle: "Merchant Scorch's Oasis Bazaar",
    oasisShopSubtitle: 'Friendly Scorpion Trader · Sunspire Dunes',
    oasisQuestTitle: 'Sunfire Dates for the Bazaar',
    oasisQuestSummary: 'Find 3 golden Sunfire Dates glowing in Sunspire Dunes and bring them to Scorch!',
    oasisQuestAcceptBtn: 'Accept Desert Quest',
    oasisQuestTurnInBtn: 'Deliver 3 Dates & Claim!',
    oasisQuestProgress: (collected, target) => `${collected} / ${target} Sunfire Dates Found`,
    oasisQuestDoneBadge: 'Oasis Lanterns Installed at Camp!',
    oasisQuestRewardLine: 'Reward: +50 Sun Tokens · +15 Star Pearls · Sanctuary Oasis Lanterns',
    shopBuyBtn: 'Buy',
    shopOwnedLabel: 'Owned',
    shopEquippedLabel: 'Equipped',
    shopEquipBtn: 'Equip',
    shopClassicThemeBtn: 'Classic Camp',
    shopUseBtn: (charges) => `Use (${charges})`,
    shopNeedMore: (missing) => `Need ${missing} more`,
    shopSectionWares: 'Desert Cloaks, Hats & Treats',
    shopCloseBtn: 'Back to Dunes',
    pippinShopTitle: "Chef Pippin's Frost Scoops",
    pippinShopSubtitle: 'Friendly Penguin Chef · Frostglen Snowfields',
    pippinQuestTitle: "Chef Pippin's Frostberry Special",
    pippinQuestSummary: 'Pick 3 glowing Frostberries in Frostglen, whip up a fresh scoop, and bring it to the Polar Bear!',
    pippinQuestAcceptBtn: 'Accept Winter Quest',
    pippinQuestCraftBtn: 'Whip Up Polar Bear Scoop!',
    pippinQuestDeliverHint: 'Scoop ready! Bring it to the Polar Bear QQ!',
    pippinQuestDeliverNowBtn: 'Give Scoop to Polar Bear!',
    pippinQuestProgress: (collected, target) => `${collected} / ${target} Frostberries Found`,
    pippinQuestDoneBadge: 'Winter Ice Fountain Installed at Camp!',
    pippinQuestRewardLine: 'Reward: +45 Sun Tokens · +15 Star Pearls · Winter Ice-Lantern Fountain',
    pippinFreeTreatBtn: 'Free Refreshing Scoop (+1 Heart · Speed & Shield)',
    pippinFreeTreatWait: (sec) => `Fresh free batch ready in ${sec}s`,
    pippinSectionWares: 'Winter Coats, Hats & Magic Scoops',
    pippinCloseBtn: 'Back to Snowfields',
    bannerFrostberryFound: (collected, target) =>
      collected >= target
        ? `Picked all ${target} Frostberries! Visit Chef Pippin to whip up a Polar Bear scoop!`
        : `Picked a glowing Frostberry (${collected}/${target})! +5 Sun Tokens`,
    bannerPippinQuestAccepted: 'Winter Quest started! Find 3 glowing Frostberries in Frostglen!',
    bannerPippinScoopCrafted: 'Chef Pippin whipped up a Frostberry Scoop! Bring it to the Polar Bear QQ!',
    bannerPippinQuestCompleted: (tokens, pearls) =>
      `The Polar Bear loved the scoop! +${tokens} Sun Tokens · +${pearls} Star Pearls · Ice Fountain installed at Camp!`,
    emotesLabel: 'Emotes',
    emoteWave: 'Wave',
    emoteCheer: 'Cheer',
    emoteDance: 'Dance',
    wardrobeLabel: 'Style',
    wardrobeTitle: 'Guardian Wardrobe',
    wardrobeSubtitle: (playerShort) => `Customize ${playerShort} Cloaks, Hats & Crown Glow`,
    wardrobeCloaks: 'Cloaks',
    wardrobeHats: 'Hats & Crowns',
    wardrobeAuras: 'Crown Glow',
    wardrobeLockedOasis: 'Unlock at Oasis Bazaar',
    wardrobeLockedPippin: 'Unlock at Chef Pippin',
    wardrobeCloseBtn: 'Done',
    bannerPartnerEmote: (playerShort, emoteLabel) => `${playerShort} did a happy ${emoteLabel}!`,
    bannerShrineWait: (name, sec) => `${name} is recharging (${sec}s left).`,
    bannerAegisAbsorbed: 'Your magic shield blocked the trap!',
    bannerEncoreDance: (total) => `ENCORE DANCE! All ${total} QQs are dancing together!`,
    bannerAllFound: 'You found every single QQ in the valley!',
    bannerSensesNear: (qq, target) => `${qq} spotted ${target} nearby!`,
    bannerSolarBlaze: (name, uncovered) =>
      uncovered > 0
        ? `Solar Blaze! ${name} uncovered ${uncovered} spot${uncovered > 1 ? 's' : ''}, lit beacons, boosted speed & added a fire shield!`
        : `Solar Blaze! ${name} lit all beacons, boosted speed & added a fire shield!`,
    bannerLanternSight: (name, uncovered) =>
      uncovered > 0
        ? `${name}'s Lantern Sight revealed ${uncovered} hiding spot${uncovered > 1 ? 's' : ''} & lit all beacons!`
        : `${name}'s Lantern Sight lit all hidden QQ beacons!`,
    bannerNeedSecureForParade: 'Bring at least 1 QQ to the Campfire first to start a Parade!',
    bannerParadeCalled: (n) => `Parade Whistle! ${n} QQ${n > 1 ? 's are' : ' is'} following behind you!`,
    bannerParadeHome: 'Your parade QQs trotted happily back to Camp!',
    bannerP2Joined: 'Player 2 joined your world! Explore QQ Land together!',
    bannerJoinedRoom: (code) => `Joined Room ${code}! Playing with Player 1!`,
    fleeingHome: 'Fleeing Home!',
    woodTooltip: 'Wood for Campfire',
    stoneTooltip: 'Stone to grow Camp',
    copyRoomTooltip: 'Tap to copy 4-letter Room Code',
    p1Short: 'P1',
    p2Short: 'P2',
    paradeWhistleReward: 'QQ Parade Whistle',
    cottageActiveReadyHint: (action) => `Press F to ${action} · Drag to look · E/Esc to step back`,
    cottageActiveDoneHint: 'Art Deco gift is at your Camp · Drag to look · E/Esc to step back',
    cottageOtterReadyHint: 'Press F to offer the Silver Salmon · Unlocks Parade Whistle!',
    cottageOtterDoneHint: 'Salmon Feast served! Press G or Whistle for a 3-QQ parade!',
    cottageNearDoneHint: (reward) => `Done! ${reward} is now at your Camp`,
    cottageNearReadyHint: (action, reward) => `Ready! Peek & press F to ${action} (${reward})`,
    cottageNearAskHint: (prompt) => prompt,
    bannerNoWood: 'No Wood yet — gather Wood logs around the valley!',
    bannerFireAlreadyFull: 'Your Campfire is already burning at full brightness!',
    bannerFireRelit: 'Campfire relit! Your Camp is safe again!',
    bannerFireAdded: (pct) => `Added Wood! Campfire is at ${pct}%!`,
    bannerFireWentOut: 'Your Campfire went OUT! Add Wood (F) fast before the Bandit raids!',
    bannerCampMax: 'Your Camp is already at maximum size!',
    bannerNeedStone: (need, have) => `You need ${need} Stone to grow your Camp (you have ${have}).`,
    bannerCampExpanded: (level, cap) => `Camp grew to Level ${level}! Room for ${cap} safe QQs!`,
    bannerMushroomChallenge: 'Mushroom Bounce Challenge! Bounce up the golden mushrooms to the Red Panda!',
    bannerRedPandaBounceTip: (name) => `Bounce up the glowing pink mushrooms to reach ${name} at the top!`,
    bannerSecuredQQs: (n, safe, cap, capFullCost, fireOut) =>
      `Kept ${n} QQ${n > 1 ? 's' : ''} safe (${safe}/${cap}) — Celebration Dance!${
        capFullCost !== null ? ` Camp full — collect ${capFullCost} Stone to expand!` : ''
      }${fireOut ? ' Fire is OUT — add Wood!' : ''}`,
    bannerCampFull: (safe, cap, cost) => `Camp is full (${safe}/${cap})! Collect ${cost} Stone to grow it.`,
    bannerCampStatus: (safe, cap, pct) => `Camp holds ${safe}/${cap} safe QQs · Fire ${pct}%.`,
    bannerCampFireOutWarn: 'Campfire is OUT! Gather Wood & press F to protect your Camp!',
    bannerReclaimedBandit: (name) => `You rescued ${name} from the Bandit! Hurry back to Camp!`,
    bannerWildQQSpawned: (rarity, name, ability) =>
      `A wild ${rarity} QQ appeared: ${name} (${ability}) — new clue in your Almanac!`,
    bannerCaughtSalmon: (byP2) =>
      `${byP2 ? 'Player 2 caught' : 'You caught'} the Silver Salmon! Bring it to the Otter Family Cottage!`,
    bannerGrandParty: (total) => `GRAND SANCTUARY PARTY! All ${total} QQs are dancing around the Campfire!`,
    bannerSwiftPaws: (name, potency) => `${name}'s Creek-Skim Sprint (${potency}×) — run super fast & glide over water!`,
    bannerUpdraftLeap: (name, potency, gusted) =>
      gusted > 0
        ? `${name}'s Updraft Leap (${potency}×) — double-jump ready & uncovered ${gusted} spot${gusted > 1 ? 's' : ''}!`
        : `${name}'s Updraft Leap (${potency}×) — super high jump + air hop ready!`,
    bannerAegisCast: (name, potency, calmed) =>
      calmed > 0
        ? `${name}'s magic shield protects you & calmed ${calmed} trap${calmed > 1 ? 's' : ''}!`
        : `${name} wrapped you in a glowing magic shield (${potency}×)!`,
    bannerHarmonyCast: (name, coaxed) =>
      coaxed > 0
        ? `${name}'s Harmony Call brought ${coaxed} QQ${coaxed > 1 ? 's' : ''} closer!`
        : `${name} sang a gentle song across the valley!`,
    bannerBanditStunCast: (name) => `${name} froze the Bandit for 3 seconds!`,
    bannerRibbonSwim: (name, potency) => `${name}'s Ribbon-Swim (${potency}×) — zoom swiftly across water!`,
    bannerSomersaultDash: (name, potency) => `${name}'s Somersault Dash (${potency}×) — flip fast through the woods!`,
    bannerAbilityGeneric: (name, ability) => `${name} used ${ability}!`,
    bannerPickedDroppedQQ: (name) => `Picked up ${name}! Bring it back to the Campfire!`,
    bannerRescuedJail: (n) => `Opened the Bandit Jail & rescued ${n} QQ${n > 1 ? 's' : ''}! Bring them to Camp!`,
    bannerRecoveredDrop: (isWood, count) =>
      isWood ? `Picked up Wood (${count} in satchel)!` : `Picked up Stone (${count} in satchel)!`,
    bannerGatheredResource: (isWood, wasBuried, count) => {
      const verb = wasBuried ? 'Dug up' : 'Gathered';
      return isWood
        ? `${verb} Wood (${count}) — press F at Campfire to feed the fire!`
        : `${verb} Stone (${count}) — press U at Campfire to grow your Camp!`;
    },
    bannerPickedWildflower: (flower) => `Picked ${flower}! Bring it to a neighbor by the river!`,
    bannerHeartsFaded: 'You ran out of Hearts...',
    bannerHazardOuch: 'Ouch! Warm up at the Campfire or use a magic shield!',
    bannerDivineOut: (name, passiveName, resName) => `${name} (${passiveName}) flew out to find ${resName}!`,
    bannerDivineReturned: (name, resName) => `${name} brought +1 ${resName} back to Camp!`,
    bannerBanditSpottedDivine: (name) => `Watch out! The Bandit spotted ${name} outside Camp!`,
    bannerBanditJailed: (name) => `The Bandit locked ${name} in the NE Jail! Go rescue it with E!`,
    bannerBanditAttackedDivine: (name, droppedRes) =>
      droppedRes
        ? `The Bandit scared ${name}! It dropped ${droppedRes} and flew home!`
        : `The Bandit scared ${name}, and it flew safely back to Camp!`,
    bannerBanditFireOutRaid: 'Fire is OUT! The Bandit is raiding your Camp — add Wood (F)!',
    bannerBanditRaided: (stolenName, droppedNames) =>
      droppedNames
        ? `The Bandit raided your dark Camp! Took ${stolenName} & dropped ${droppedNames}!`
        : `The Bandit raided your dark Camp and took ${stolenName} toward Jail!`,
    bannerBanditScoopedDrop: (name) => `The Bandit grabbed dropped ${name} and is running to Jail!`,
    bannerBanditAmbush: 'Watch out! The Bandit jumped out — run or freeze it with Rippletide!',
    bannerBanditSpottedYou: 'The Bandit spotted your QQs! Run to the lit Campfire!',
    bannerBanditRepelled: 'Your magic shield bounced the Bandit away!',
    bannerBanditStole: (name, droppedNames) =>
      droppedNames
        ? `The Bandit took ${name}! ${droppedNames} fell right here — grab with E!`
        : `The Bandit took ${name}! Chase it or freeze it with Rippletide!`,
    bannerBanditBuried: (resName) => `The Bandit buried ${resName}! Look for a dirt mound and press E to dig!`,
    bannerCampLightProtected: 'Your bright Campfire kept the Bandit away!',
    bannerP2Disconnected: 'Player 2 left — you can keep playing or wait for them to rejoin.',
    bannerP2Uncovered: (name) => `Player 2 found ${name}!`,
    bannerP2Reclaimed: (name) => `Player 2 rescued ${name} from the Bandit!`,
    bannerP2PickedDroppedQQ: (name) => `Player 2 picked up ${name}! Bring it back to Camp!`,
    bannerP2RescuedJail: (n) => `Player 2 opened the Bandit Jail & rescued ${n} QQ${n > 1 ? 's' : ''}!`,
    bannerP2RecoveredRes: (resName, count) => `Player 2 picked up ${resName} (${count} shared)!`,
    bannerP2GatheredRes: (resName, wasBuried, count) =>
      `Player 2 ${wasBuried ? 'dug up' : 'gathered'} ${resName} (${count} shared)!`,
    bannerP2PickedFlower: (flower) => `Player 2 picked ${flower}!`,
    bannerP2ParadeCalled: (n) => `Player 2 blew the Whistle! ${n} QQ${n > 1 ? 's are' : ' is'} marching along!`,
    bannerP2ParadeHome: 'Player 2 sent the parade QQs happily back to Camp!',
    trophiesTab: (earned, total) => `Trophies (${earned}/${total})`,
    trophiesModalTitle: 'Lifetime Trophy Almanac',
    trophiesModalSubtitle: 'Saved across every world seed — track rare shiny finishes, badges, and favorite valleys.',
    trophyOpenTitleBtn: 'Trophies & Seeds',
    trophySpeciesLabel: 'Species',
    trophyFinishesLabel: 'Shiny Finishes',
    trophyVictoriesLabel: 'Victories',
    trophyBestTimeLabel: 'Best Time',
    trophyBestScoreLabel: 'Best Score',
    trophyFinishesHeading: 'Divine Shiny Finishes',
    trophyFinishFound: 'Found',
    trophyFinishHidden: 'Undiscovered',
    trophyBadgesHeading: 'Collector Badges',
    trophyBadgeEarned: 'Earned',
    trophyBadgeLocked: 'Locked',
    trophySeedsHeading: 'World Seed History & Favorites',
    trophyNoSeedsYet: 'Start exploring to record your valley seeds and star your favorites!',
    trophySeedActiveBadge: 'Current',
    trophySeedDoneBadge: 'Cleared',
    trophyPlaySeedBtn: 'Play Seed',
    trophyStarSeedLabel: 'Star favorite seed',
    trophyUnstarSeedLabel: 'Remove favorite star',
    trophySeedBestMeta: (collected, total, score) =>
      `Best ${collected}/${total} QQs · ${score.toLocaleString()} pts`,
    promptEnterCavern: 'Enter',
    promptWaterfallPortalSubject: 'Hidden Waterfall Portal',
    promptWaterfallPortalHint: 'Step through to explore the secret Prism Grotto underground!',
    promptExitCavern: 'Return to',
    promptReturnPortalSubject: 'Rainbow Waterfall Cove',
    promptReturnPortalHint: 'Step through the crystal arch to surface back at the waterfall!',
    bannerEnteredCavern: 'You discovered Prism Grotto! 3 secret Rare & Legendary QQs hide in these crystal depths!',
    bannerExitedCavern: 'Returned through the Rainbow Waterfall to the sunlit valley!',
    bannerCavernSecretFound: (name, pearls) =>
      `Secret Cavern QQ! ${name} joined as a VIP bonus friend (+${pearls} Star Pearls)!`,
    secretGrottoBadge: 'Secret Grotto',
    cavernCrystalBatSummit: 'Crystal Bat Summit',
    cavernCrystalBatHint: 'Bounce up the 3 glowing cave-shrooms to reach the summit!',
    cavernSafeZoneTag: 'Secret Underground · Bandit-Free',
  },

  es: {
    languageLabel: 'Idioma',
    titleTagline:
      '¡Encuentra 17 QQs únicos — desde el Oso Polar y la Serpiente del Oasis hasta el Pulpo, Koala, Nutria Héroe y Panda Rojo! Cuida tu Fogata, explora nieve y dunas, y celebra una Gran Fiesta.',
    enterGame: 'Entrar a QQ Land',
    resumeSavedRun: 'Continuar Partida',
    newAdventure: 'Nueva Partida',
    savedProgressMeta: (collected, total, modeLabel) =>
      `${collected}/${total} QQs · ${modeLabel}`,
    autoSavedBadge: 'Guardado',
    gameModeLabel: 'Modo de Juego',
    classicModeLabel: 'Clásico',
    classicModeHint: 'Bandido y fogata',
    cozyModeLabel: 'Modo Relajado',
    cozyModeHint: 'Sin Bandido · Fuego eterno',
    cozyFireLabel: 'Relajado · Cálido',
    onboardingEyebrow: (step, total) => `Guía Rápida · ${step}/${total}`,
    onboardingFindOtter: (touchMode) =>
      touchMode
        ? '¡Encuentra a Rippletide la Nutria cerca y toca Actuar!'
        : '¡Encuentra a Rippletide la Nutria cerca y pulsa E!',
    onboardingBankCampfire: '¡Vuelve a la Fogata brillante para poner a salvo a tu QQ!',
    onboardingFollowFireflies:
      '¡Quédate quieto 3s para seguir luciérnagas doradas o abre tu Mochila!',
    onboardingDismiss: 'Ocultar guía',
    coopButton: 'Cooperativo 2P',
    worldSeed: 'Mundo',
    newWorld: 'Nuevo Mundo',
    lightingAtmosphere: 'Luz del Día',
    controlsHintTouch:
      'Joystick Mover · Arrastra Mirar · Pellizca Zoom · Saltar, Correr y Actuar · Toca Poderes',
    controlsHintDesktop:
      'WASD Mover · Ratón Mirar · Espacio Saltar · E Interactuar · F Madera · U Agrandar · 1–3 Poderes · I Álbum · Esc Pausa',
    sanctuaryPaused: 'Juego en Pausa',
    musicTitle: 'Música de QQ Land',
    musicSubtitle: 'Música de pradera, noche, bandido y fiesta',
    musicOn: 'Música Sí',
    musicOff: 'Música No',
    weatherTitle: 'Clima y Cielo',
    weatherSubtitle: 'Pétalos, luciérnagas al anochecer y aurora en Frostglen',
    weatherOn: 'Activado',
    weatherOff: 'Desactivado',
    partyMusicCreditLabel: 'Música de Celebración',
    menuMusicCreditLabel: 'Música del Menú',
    waterAmbienceCreditLabel: 'Sonido del Agua',
    winterWindCreditLabel: 'Viento Invernal',
    banditMusicCreditLabel: 'Música del Bandido',
    waterSplashCreditLabel: 'Chapoteo en Agua',
    creditsButton: 'Créditos',
    creditsTitle: 'Créditos de Música y Audio',
    creditsSubtitle: 'Música y efectos de sonido usados en QQ Land',
    creditsBack: 'Volver',
    hudBountiesTitle: 'Retos Diarios',
    bountiesEyebrow: 'Tablón Estelar',
    bountiesTitle: 'Retos Diarios',
    bountiesSubtitle: '¡Completa los 3 retos de hoy para ganar Perlas Estelares, gorritos QQ y temas de campamento!',
    bountiesStreak: (days) => (days === 1 ? 'Racha de 1 día' : `Racha de ${days} días`),
    bountiesAllBonusLabel: (claimed, total, bonusPearls) =>
      `Completa los 3 (${claimed}/${total}) por +${bonusPearls} Perlas extra`,
    bountiesAllBonusDone: '¡Todos los retos reclamados! ¡Bono de Perlas ganado!',
    bountiesClaim: 'Reclamar',
    bountiesClaimed: 'Reclamado',
    bountiesInProgress: 'En curso',
    bountiesVisitBoutique: 'Vestir QQs',
    bannerBountyReady: '¡Reto diario listo! ¡Abre el tablón para reclamar tu premio!',
    bannerBountyClaimed: (pearls, tokens) =>
      `¡Reto reclamado! +${pearls} Perlas Estelares · +${tokens} Monedas Solares!`,
    bannerBountyAllClaimed: (pearls, tokens, streak) =>
      `¡3 retos completados! +${pearls} Perlas · +${tokens} Monedas · ¡Racha de ${streak} días!`,
    wardrobeTabGuardian: 'Guardián',
    wardrobeTabQQDressUp: 'Vestir QQs',
    wardrobeTabCampThemes: 'Temas',
    wardrobePickQQ: 'Elige un QQ amigo',
    wardrobeNoQQsYet: '¡Hazte amigo de un QQ en el valle para ponerle gorritos y bufandas!',
    wardrobeAccessoriesSection: 'Accesorios para QQs',
    wardrobeNoneAccessory: 'Sin accesorio',
    wardrobeSlotHead: 'Gorro',
    wardrobeSlotNeck: 'Cuello',
    wardrobeBuy: 'Comprar',
    wardrobeEquip: 'Poner',
    wardrobeEquipped: 'Puesto',
    wardrobeFree: 'Gratis',
    wardrobeNeedMore: (missing, currency) => `Faltan ${missing} ${currency}`,
    wardrobeThemesSubtitle: '¡Dale un estilo mágico nuevo a tu Campamento Santuario!',
    wardrobeVendorOasis: 'Bazar Oasis',
    wardrobeVendorPippin: 'Heladería',
    wardrobeVendorBoutique: 'Boutique',
    wardrobeVendorDefault: 'Inicial',
    glbExportButton: 'Exportar .glb (Roblox)',
    glbExportTitle: 'Exportar Modelos 3D (.glb)',
    glbExportSubtitle: 'Descarga mallas GLB limpias para Roblox Studio o Blender.',
    glbExportDownload: 'Exportar',
    glbExportExporting: 'Exportando...',
    glbExportSuccess: (filename, size) => `Guardado ${filename} (${size})`,
    glbExportError: (reason) => `Error al exportar: ${reason}`,
    resumeExploration: 'Seguir Jugando',
    generateNewSeed: 'Crear Nuevo Mundo',
    returnToTitle: 'Volver al Inicio',
    victoryEyebrow: '¡Todos los QQs Encontrados!',
    defeatEyebrow: 'Sin Corazones',
    victoryTitle: 'Guardián de QQ Land',
    defeatTitle: 'Descansa en la Fogata',
    victoryBody: '¡Todos los QQs del valle están a salvo y bailando juntos en tu Campamento!',
    defeatBody: 'Las trampas te atraparon esta vez, ¡pero los QQs todavía te esperan!',
    qqsFoundLabel: 'QQs Encontrados',
    scoreLabel: 'Puntos',
    timeLabel: 'Tiempo',
    highestRarity: 'Mejor Rareza',
    noneLabel: 'Ninguna',
    pathLabel: 'Estilo',
    returnToParty: '¡Volver a la Fiesta!',
    exploreNewSeed: 'Jugar Otro Mundo',
    tryAgain: 'Intentar de Nuevo',
    hostLeftTitle: 'El Jugador 1 Salió',
    hostLeftBody:
      'El anfitrión terminó la partida cooperativa o perdió conexión. Vuelve al inicio para jugar solo o entrar a otra sala.',
    coopTitle: 'Cooperativo 2 Jugadores',
    coopSubtitle: 'Juega QQ Land con un código de 4 letras',
    hostRoom: 'Crear Sala',
    joinRoom: 'Unirse a Sala',
    roomCode: 'Código de Sala',
    copy: 'Copiar',
    copied: 'Copiado',
    retryRoomCode: 'Reintentar',
    generatingCode: 'Creando código…',
    p2Ready: '¡Jugador 2 conectado y listo!',
    waitingForP2: 'Esperando al Jugador 2 — ¡o entra ya y se unirá en cualquier momento!',
    connectingDirectory: 'Conectando…',
    p1Host: 'J1 · Anfitrión',
    p1Desc: 'Corona y capa doradas',
    p2Guest: 'J2 · Invitado',
    p2Desc: 'Corona y capa azules',
    startCoopAdventure: 'Iniciar Aventura Coop',
    enterWhileWaiting: 'Entrar Mientras Esperas',
    enterHostCode: 'Escribe el Código de 4 Letras',
    connectingToRoom: (code) => `Entrando a la sala ${code}…`,
    joining: 'Entrando…',
    coopJoinFooter: '¡Te unirás al Jugador 1 en el mismo mundo compartiendo Madera, Piedra y QQs!',
    almanacTitle: 'Mochila y Álbum QQ',
    summonWildQQ: 'Invocar QQ Salvaje',
    summonShort: 'Invocar QQ',
    foundCount: (found, total) => `${found}/${total} Encontrados`,
    safeAtCampCount: (safe, cap) => `${safe}/${cap} a Salvo`,
    withYouCount: (n) => `${n} Contigo`,
    jailedCount: (n) => `${n} en Cárcel`,
    woodShort: 'Madera',
    stoneShort: 'Piedra',
    collectedTab: (n) => `Colección (${n})`,
    cluesTab: (n) => `Pistas (${n})`,
    allFilter: 'Todos',
    noQQsYet: '¡Aún no encontraste QQs!',
    noRarityYet: (r) => `Aún no tienes QQs de rareza ${r}`,
    emptySatchelTip:
      '¡Escucha las campanitas, mira detrás de arbustos y troncos, y lleva los QQs a la Fogata para cuidarlos!',
    safeAtCampBadge: 'A Salvo',
    inJailBadge: 'En Cárcel',
    withYouBadge: 'Contigo',
    inSlot: (n) => `En Ranura ${n}`,
    pickSlot: 'Elegir Ranura',
    slotLabel: (n) => `Ranura ${n}`,
    clueOpen: 'Pista Abierta',
    locked: 'Bloqueada',
    lockedClueText: '¡Encuentra más QQs o toca una Piedra Brillante para abrir esta pista!',
    vitality: 'Corazones',
    sanctuary: 'Fogata',
    firePct: (pct) => `Fuego ${pct}%`,
    fireOut: 'APAGADO',
    fireOutShort: 'SIN',
    safeShort: (s, c) => `${s}/${c} a Salvo`,
    heldShort: (n) => `${n} Contigo`,
    supplies: 'Recursos',
    safeHaven: 'Zona Segura',
    fireOutUnprotected: '¡Fuego Apagado — Pon Madera!',
    bringToFire: (n) => `Lleva ${n} QQ${n > 1 ? 's' : ''} a la Fogata`,
    inNeJail: (n) => `${n} en Cárcel NE`,
    droppedQQ: (n) => `${n} QQ${n > 1 ? 's' : ''} Caído${n > 1 ? 's' : ''}`,
    buriedCount: (n) => `${n} Enterrado${n > 1 ? 's' : ''}`,
    salmonToOtter: 'Salmón Plateado → Casita Nutrias',
    grandParty: 'Gran Fiesta del Campamento',
    encoreDance: '¡Otro Baile!',
    fireworks: 'Fuegos',
    summary: 'Resumen',
    whistle: 'Silbato',
    parade: (n) => `Desfile (${n})`,
    addWood: 'Poner Madera',
    relightFire: 'Encender Fuego',
    expandBtn: (have, cost) => `Agrandar (${have}/${cost})`,
    emptySlot: 'Ranura Vacía',
    emptyShort: 'Vacía',
    befriendAQQ: 'Encuentra un QQ',
    moveShort: 'Mover',
    worldShort: 'Poder',
    stun3sShort: 'Congelar 3s',
    foragingRes: (res) => `Buscando ${res}`,
    bringingRes: (res) => `Trayendo +1 ${res}`,
    returning: 'Volviendo',
    banditStunned: (sec) => `Bandido Congelado ${sec}s`,
    banditHuntingDivine: '¡Bandido Persiguiendo Ayudante!',
    banditBurying: 'Bandido Enterrando Recursos',
    banditRaid: '¡Ataque al Campamento!',
    banditRetrievingDrop: '¡El Bandido Va por tu QQ!',
    banditFleeing: '¡Huyendo a la Cárcel!',
    banditStalking: '¡Bandido Cerca!',
    banditStunReclaim: (name) => `¡Corre a rescatar a ${name}!`,
    banditStunFrozen: '¡El Bandido está congelado!',
    banditSpottedDivine: '¡El Bandido vio a un Ayudante Divino!',
    banditWatchMounds: '¡Busca montículos de tierra para cavar!',
    banditRelightNow: '¡Enciende tu Fogata con Madera ya!',
    banditGrabDrop: '¡Recoge tu QQ antes que el Bandido!',
    banditStopFlee: (name) => `¡Detén al Bandido antes de que encierre a ${name}!`,
    banditRetreatTip: '¡Corre a la Fogata encendida o congélalo con Rippletide!',
    strongChime: 'Sonido Fuerte',
    warmChime: 'Sonido Cerca',
    faintChime: 'Sonido Lejano',
    qqBefriended: (r) => `¡QQ ${r} Encontrado!`,
    autoWood: 'Trae Madera solo',
    autoStone: 'Trae Piedra solo',
    cottageThankYou: (reward) => `¡Gracias! ¡${reward} ya está en tu Campamento!`,
    touchAct: 'Usar',
    touchDash: 'Correr',
    touchRun: 'Fijo',
    touchJump: 'Saltar',
    touchLeap: 'Volar',
    tooltipSatchel: 'Álbum QQ',
    tooltipAudio: 'Sonido',
    tooltipTouchOn: 'Usar Teclado y Ratón',
    tooltipTouchOff: 'Mostrar Controles Táctiles',
    tooltipPause: 'Pausa',
    promptReclaim: 'Rescatar a',
    promptFromBandit: (name) => `${name} del Bandido`,
    promptReclaimHint: '¡Atrapa al Bandido para recuperar tu QQ!',
    promptPickUp: 'Recoger',
    promptDroppedQQ: (name) => name,
    promptDroppedHint: '¡Recoge tu QQ antes de que vuelva el Bandido!',
    promptUnlock: 'Abrir',
    promptBanditJail: (n) => `Cárcel del Bandido (${n} QQ${n > 1 ? 's' : ''})`,
    promptUnlockJailHint: '¡Libera a todos los QQs encerrados!',
    promptPeekUnder: 'Mirar debajo de',
    promptLookBehind: 'Mirar detrás de',
    promptCheckTop: 'Mirar arriba de',
    promptHideHint: '¡Aquí se esconde un QQ!',
    promptBefriend: 'Hacerte amigo de',
    promptBefriendHint: '¡Hazte amigo de este QQ!',
    promptBounceUp: 'Rebotar en',
    promptJumpUp: 'Saltar arriba',
    promptRedPandaSummit: 'Hongos Rosas Gigantes',
    promptRedPandaHint: '¡Rebota en los hongos brillantes para llegar al Panda Rojo!',
    promptJumpHighHint: '¡Salta bien alto para alcanzar este QQ!',
    promptDroppedWood: 'Madera Caída',
    promptDroppedStone: 'Piedra Caída',
    promptDigUp: 'Desenterrar',
    promptGather: 'Recoger',
    promptBuriedWood: 'Madera Enterrada',
    promptBuriedStone: 'Piedra Enterrada',
    promptWoodLogs: 'Troncos de Madera',
    promptStoneCrystals: 'Cristales de Piedra',
    promptWoodHint: 'Sirve para mantener la Fogata encendida',
    promptStoneHint: 'Sirve para agrandar tu Campamento',
    promptCommune: 'Tocar',
    promptWaystoneHint: 'Piedra mágica con un regalo y una pista',
    promptSecureQQs: (n) => `Guardar ${n} QQ${n > 1 ? 's' : ''} en`,
    promptCampfire: 'la Fogata',
    promptCampfireFullHint: (n) => `¡Campamento lleno! Junta Piedra para guardar ${n} más.`,
    promptCampfireSafeHint: '¡Guarda tus QQs a salvo y recupera tus Corazones!',
    promptRelight: 'Encender',
    promptFireOutGatherWood: 'Falta Madera para',
    promptRelightHint: '¡Usa 1 Madera para encender la Fogata!',
    promptNeedWoodHint: '¡Busca troncos de Madera cerca para encenderla!',
    promptExpandRing: (cost) => `Agrandar (${cost} Piedra)`,
    promptSanctuaryRing: 'Campamento',
    promptExpandHint: (nextCap) => `¡Te da espacio para ${nextCap} QQs a salvo!`,
    promptStokeFire: 'Poner Madera en',
    promptRestBy: 'Descansar en',
    promptStokeHint: '¡Añade +35% de fuego!',
    promptRestHint: '¡Tus QQs están felices y seguros aquí!',
    promptCatch: 'Atrapar',
    promptSilverSalmon: 'Salmón Plateado',
    promptSalmonHint: '¡Llévalo a la Casita de las Nutrias para su festín!',
    promptPick: 'Recoger',
    promptWildflowerHint: '¡Un vecino del río está buscando esta flor!',
    promptOrderScoop: 'Pedir Helado Gratis',
    promptChillingBatch: 'Preparando Helado',
    promptPenguinKiosk: 'Heladería del Chef Pippin',
    promptPenguinReadyHint: '¡Gratis! +1 Corazón · Energía al 100% · 12s Velocidad y Escudo',
    promptPenguinWaitHint: (sec) => `¡Nuevo helado listo en ${sec}s!`,
    promptVisitBazaar: 'Entrar al Bazar',
    promptOasisBazaarSubject: 'Bazar del Oasis de Scorch',
    promptOasisBazaarHint: 'Usa Monedas Solares y Perlas · Misión del Desierto',
    promptGatherSunfireDate: 'Recoger Dátil Solar',
    promptSunfireDateSubject: 'Racimo de Dátiles Solares',
    promptSunfireDateHint: (collected, target) => `Misión del Desierto (${collected}/${target}) · +5 Monedas Solares`,
    promptGatherFrostberry: 'Recoger Baya Helada',
    promptFrostberrySubject: 'Arbusto de Bayas Heladas',
    promptFrostberryHint: (collected, target) => `Misión de Invierno (${collected}/${target}) · +5 Monedas Solares`,
    promptDeliverPolarScoop: 'Dar Helado de Baya',
    promptDeliverPolarScoopHint: '¡Completa la misión de Chef Pippin · Fuente de Hielo!',
    promptVisitPippin: 'Entrar a la Heladería',
    promptPippinShopHint: 'Helado Gratis · Tienda de Invierno · Misión',
    promptRecharging: 'Recargando',
    promptShrineWaitHint: (sec) => `Listo de nuevo en ${sec}s`,
    promptStepBack: 'Salir de',
    promptPeekWindow: 'Asomarse a',
    promptPeekStepHint: 'Arrastra para mirar · Pulsa F si tienes su regalo',
    promptPeekWindowHint: '¡Asómate por la ventana para saludar!',
    proximityUnderHint: (p) => `Mira debajo de un ${p} cerca`,
    proximityBehindHint: (p) => `Mira detrás de un ${p} cerca`,
    proximityTopHint: (p) => `Mira arriba de un ${p} cerca`,
    proximityReadyHint: (name) => `¡${name} quiere ser tu amigo!`,
    bannerReturnCampWood: '¡Vuelve a la Fogata para poner Madera!',
    bannerReturnCampStone: '¡Vuelve a la Fogata para agrandar el Campamento con Piedra!',
    bannerCampHealed: '¡El calor de la Fogata llenó todos tus Corazones!',
    bannerFoundHiding: (name) => `¡Encontraste a ${name}! ¡Pulsa E otra vez para hacerte amigo!`,
    bannerPenguinChilling: (sec) => `¡Chef Pippin está haciendo más helado (faltan ${sec}s)!`,
    bannerPenguinServed: (flavor, healed) =>
      `¡Chef Pippin te dio un ${flavor}! ${healed ? '+1 Corazón · ' : ''}Energía al 100% · 12s Velocidad y Escudo`,
    bannerSunfireDateFound: (collected, target) =>
      collected >= target
        ? `¡Encontraste los ${target} Dátiles Solares! ¡Llévaselos a Scorch en el Bazar del Oasis!`
        : `¡Recogiste un Dátil Solar (${collected}/${target})! +5 Monedas Solares`,
    bannerOasisQuestAccepted: '¡Misión del Desierto activa! ¡Busca 3 Dátiles Solares en las Dunas!',
    bannerOasisQuestCompleted: (tokens, pearls) =>
      `¡Scorch está feliz! +${tokens} Monedas Solares · +${pearls} Perlas · ¡Faroles del Oasis puestos en tu Campamento!`,
    bannerShopBought: (name, vendor) =>
      vendor === 'pippin_frost_scoops'
        ? `¡Compraste ${name} en la Heladería de Pippin!`
        : vendor === 'sanctuary_trader'
          ? `¡Desbloqueaste ${name} en la Boutique del Santuario!`
          : `¡Compraste ${name} en el Bazar de Scorch!`,
    bannerShopNotEnough: (missing, currencyLabel) => `¡Te faltan ${missing} ${currencyLabel}!`,
    bannerShopEquipped: (name) => `¡Te pusiste ${name}!`,
    bannerShopTreatUsed: (name) => `¡Usaste ${name}! ¡Impulso dorado activo!`,
    bannerShopFireworks: '¡Fuegos artificiales dorados del Oasis lanzados al cielo!',
    sunTokensLabel: 'Monedas Solares',
    starPearlsLabel: 'Perlas Estelares',
    oasisShopTitle: 'Bazar del Oasis de Scorch',
    oasisShopSubtitle: 'Escorpión Mercader · Dunas Solares',
    oasisQuestTitle: 'Dátiles Solares para el Bazar',
    oasisQuestSummary: '¡Encuentra 3 Dátiles Solares brillantes en las Dunas Solares y tráeselos a Scorch!',
    oasisQuestAcceptBtn: 'Aceptar Misión',
    oasisQuestTurnInBtn: '¡Entregar 3 Dátiles y Cobrar!',
    oasisQuestProgress: (collected, target) => `${collected} / ${target} Dátiles Solares`,
    oasisQuestDoneBadge: '¡Faroles del Oasis en tu Campamento!',
    oasisQuestRewardLine: 'Premio: +50 Monedas Solares · +15 Perlas · Faroles del Oasis',
    shopBuyBtn: 'Comprar',
    shopOwnedLabel: 'Tuyo',
    shopEquippedLabel: 'Puesto',
    shopEquipBtn: 'Usar',
    shopClassicThemeBtn: 'Estilo Clásico',
    shopUseBtn: (charges) => `Activar (${charges})`,
    shopNeedMore: (missing) => `Faltan ${missing}`,
    shopSectionWares: 'Capas, Sombreros y Dulces',
    shopCloseBtn: 'Volver a las Dunas',
    pippinShopTitle: 'Heladería Frost Scoops de Pippin',
    pippinShopSubtitle: 'Pingüino Chef · Campos Nevados de Frostglen',
    pippinQuestTitle: 'Especial de Bayas de Chef Pippin',
    pippinQuestSummary: '¡Recoge 3 Bayas Heladas en Frostglen, prepara un helado fresco y llévaselo al Oso Polar!',
    pippinQuestAcceptBtn: 'Aceptar Misión de Invierno',
    pippinQuestCraftBtn: '¡Preparar Helado del Oso Polar!',
    pippinQuestDeliverHint: '¡Helado listo! ¡Llévaselo al QQ Oso Polar!',
    pippinQuestDeliverNowBtn: '¡Dar Helado al Oso Polar!',
    pippinQuestProgress: (collected, target) => `${collected} / ${target} Bayas Heladas`,
    pippinQuestDoneBadge: '¡Fuente de Hielo puesta en tu Campamento!',
    pippinQuestRewardLine: 'Premio: +45 Monedas Solares · +15 Perlas · Fuente de Hielo',
    pippinFreeTreatBtn: 'Helado Gratis (+1 Corazón · Velocidad y Escudo)',
    pippinFreeTreatWait: (sec) => `Nuevo helado gratis en ${sec}s`,
    pippinSectionWares: 'Abrigos, Gorros y Helados Mágicos',
    pippinCloseBtn: 'Volver a la Nieve',
    bannerFrostberryFound: (collected, target) =>
      collected >= target
        ? `¡Tienes las ${target} Bayas Heladas! ¡Visita a Chef Pippin para hacer el helado!`
        : `¡Recogiste una Baya Helada (${collected}/${target})! +5 Monedas Solares`,
    bannerPippinQuestAccepted: '¡Misión de Invierno activa! ¡Busca 3 Bayas Heladas en Frostglen!',
    bannerPippinScoopCrafted: '¡Chef Pippin preparó el Helado de Bayas! ¡Llévaselo al Oso Polar!',
    bannerPippinQuestCompleted: (tokens, pearls) =>
      `¡Al Oso Polar le encantó! +${tokens} Monedas Solares · +${pearls} Perlas · ¡Fuente de Hielo en tu Campamento!`,
    emotesLabel: 'Gestos',
    emoteWave: 'Saludar',
    emoteCheer: 'Celebrar',
    emoteDance: 'Bailar',
    wardrobeLabel: 'Estilo',
    wardrobeTitle: 'Vestuario del Guardián',
    wardrobeSubtitle: (playerShort) => `Personaliza capas, gorros y brillo de ${playerShort}`,
    wardrobeCloaks: 'Capas',
    wardrobeHats: 'Gorros y Coronas',
    wardrobeAuras: 'Brillo de Corona',
    wardrobeLockedOasis: 'En el Bazar del Oasis',
    wardrobeLockedPippin: 'En Heladería de Pippin',
    wardrobeCloseBtn: 'Listo',
    bannerPartnerEmote: (playerShort, emoteLabel) => `¡${playerShort} empezó a ${emoteLabel}!`,
    bannerShrineWait: (name, sec) => `${name} se está recargando (faltan ${sec}s).`,
    bannerAegisAbsorbed: '¡Tu escudo mágico bloqueó la trampa!',
    bannerEncoreDance: (total) => `¡OTRO BAILE! ¡Los ${total} QQs bailan juntos!`,
    bannerAllFound: '¡Encontraste a todos los QQs del valle!',
    bannerSensesNear: (qq, target) => `¡${qq} encontró a ${target} muy cerca!`,
    bannerSolarBlaze: (name, uncovered) =>
      uncovered > 0
        ? `¡Llamarada Solar! ${name} descubrió ${uncovered} escondite${uncovered > 1 ? 's' : ''}, encendió luces y te dio velocidad y escudo de fuego!`
        : `¡Llamarada Solar! ${name} encendió las luces y te dio velocidad y escudo de fuego!`,
    bannerLanternSight: (name, uncovered) =>
      uncovered > 0
        ? `¡${name} reveló ${uncovered} escondite${uncovered > 1 ? 's' : ''} y encendió todas las luces!`
        : `¡${name} encendió las luces de los QQs escondidos!`,
    bannerNeedSecureForParade: '¡Guarda al menos 1 QQ en la Fogata para empezar un Desfile!',
    bannerParadeCalled: (n) => `¡Silbato de Desfile! ¡${n} QQ${n > 1 ? 's te siguen' : ' te sigue'} en fila!`,
    bannerParadeHome: '¡Tus QQs del desfile volvieron felices a la Fogata!',
    bannerP2Joined: '¡El Jugador 2 entró a tu mundo! ¡Exploren juntos!',
    bannerJoinedRoom: (code) => `¡Entraste a la Sala ${code}! ¡Jugando con el Jugador 1!`,
    fleeingHome: '¡Volviendo Rápido!',
    woodTooltip: 'Madera para la Fogata',
    stoneTooltip: 'Piedra para agrandar el Campamento',
    copyRoomTooltip: 'Toca para copiar el Código de Sala',
    p1Short: 'J1',
    p2Short: 'J2',
    paradeWhistleReward: 'Silbato de Desfile',
    cottageActiveReadyHint: (action) => `Pulsa F para ${action} · Arrastra para mirar · E/Esc para salir`,
    cottageActiveDoneHint: 'Regalo Art Déco puesto en tu Campamento · E/Esc para salir',
    cottageOtterReadyHint: '¡Pulsa F para dar el Salmón a las Nutrias y ganar el Silbato!',
    cottageOtterDoneHint: '¡Festín servido! Pulsa G o Silbato para hacer un desfile QQ!',
    cottageNearDoneHint: (reward) => `¡Listo! ${reward} ya está en tu Campamento`,
    cottageNearReadyHint: (action, reward) => `¡Listo! Asómate y pulsa F: ${action} (${reward})`,
    cottageNearAskHint: (prompt) => prompt,
    bannerNoWood: '¡No tienes Madera! Recoge troncos de Madera por el valle.',
    bannerFireAlreadyFull: '¡Tu Fogata ya brilla al máximo!',
    bannerFireRelit: '¡Fogata encendida! ¡Tu Campamento vuelve a estar seguro!',
    bannerFireAdded: (pct) => `¡Madera añadida! ¡Fogata al ${pct}%!`,
    bannerFireWentOut: '¡La Fogata se APAGÓ! ¡Pon Madera (F) rápido antes de que venga el Bandido!',
    bannerCampMax: '¡Tu Campamento ya tiene el tamaño máximo!',
    bannerNeedStone: (need, have) => `Necesitas ${need} Piedra para agrandar tu Campamento (tienes ${have}).`,
    bannerCampExpanded: (level, cap) => `¡Campamento Nivel ${level}! ¡Espacio para ${cap} QQs a salvo!`,
    bannerMushroomChallenge: '¡Reto de los Hongos! ¡Rebota por los hongos dorados hasta el Panda Rojo!',
    bannerRedPandaBounceTip: (name) => `¡Rebota por los hongos rosas gigantes para llegar hasta ${name}!`,
    bannerSecuredQQs: (n, safe, cap, capFullCost, fireOut) =>
      `¡${n} QQ${n > 1 ? 's guardados' : ' guardado'} (${safe}/${cap}) — Baile de Celebración!${
        capFullCost !== null ? ` Campamento lleno — ¡junta ${capFullCost} Piedra para agrandarlo!` : ''
      }${fireOut ? ' ¡Fuego apagado — pon Madera!' : ''}`,
    bannerCampFull: (safe, cap, cost) => `¡Campamento lleno (${safe}/${cap})! Junta ${cost} Piedra para agrandarlo.`,
    bannerCampStatus: (safe, cap, pct) => `Campamento: ${safe}/${cap} QQs a salvo · Fuego ${pct}%.`,
    bannerCampFireOutWarn: '¡La Fogata está APAGADA! ¡Busca Madera y pulsa F para proteger tu Campamento!',
    bannerReclaimedBandit: (name) => `¡Rescataste a ${name} del Bandido! ¡Corre de vuelta a la Fogata!`,
    bannerWildQQSpawned: (rarity, name, ability) =>
      `¡Apareció un QQ ${rarity} salvaje: ${name} (${ability}) — nueva pista en tu Álbum!`,
    bannerCaughtSalmon: (byP2) =>
      `¡${byP2 ? 'El Jugador 2 atrapó' : 'Atrapaste'} el Salmón Plateado! ¡Llévalo a la Casita de las Nutrias!`,
    bannerGrandParty: (total) => `¡GRAN FIESTA! ¡Los ${total} QQs están bailando junto a la Fogata!`,
    bannerSwiftPaws: (name, potency) => `¡${name} usó Carrera Veloz (${potency}×) — corre súper rápido sobre el agua!`,
    bannerUpdraftLeap: (name, potency, gusted) =>
      gusted > 0
        ? `¡${name} usó Salto de Viento (${potency}×) — doble salto listo y abrió ${gusted} escondite${gusted > 1 ? 's' : ''}!`
        : `¡${name} usó Salto de Viento (${potency}×) — salto alto y doble salto en el aire!`,
    bannerAegisCast: (name, potency, calmed) =>
      calmed > 0
        ? `¡El escudo mágico de ${name} te protege y calmó ${calmed} trampa${calmed > 1 ? 's' : ''}!`
        : `¡${name} te rodea con un escudo mágico brillante (${potency}×)!`,
    bannerHarmonyCast: (name, coaxed) =>
      coaxed > 0
        ? `¡El Canto Armónico de ${name} acercó a ${coaxed} QQ${coaxed > 1 ? 's' : ''}!`
        : `¡${name} cantó una dulce canción por todo el valle!`,
    bannerBanditStunCast: (name) => `¡${name} congeló al Bandido durante 3 segundos!`,
    bannerRibbonSwim: (name, potency) => `¡${name} usó Nado de Cintas (${potency}×) — deslízate rápido por el río!`,
    bannerSomersaultDash: (name, potency) => `¡${name} usó Voltereta Veloz (${potency}×) — corre girando por el bosque!`,
    bannerAbilityGeneric: (name, ability) => `¡${name} usó ${ability}!`,
    bannerPickedDroppedQQ: (name) => `¡Recogiste a ${name}! ¡Llévalo a la Fogata!`,
    bannerRescuedJail: (n) => `¡Abriste la Cárcel y rescataste a ${n} QQ${n > 1 ? 's' : ''}! ¡Llévalos a la Fogata!`,
    bannerRecoveredDrop: (isWood, count) =>
      isWood ? `¡Recogiste Madera (${count} en tu mochila)!` : `¡Recogiste Piedra (${count} en tu mochila)!`,
    bannerGatheredResource: (isWood, wasBuried, count) => {
      const verb = wasBuried ? 'Desenterraste' : 'Recogiste';
      return isWood
        ? `¡${verb} Madera (${count}) — pulsa F en la Fogata para alimentar el fuego!`
        : `¡${verb} Piedra (${count}) — pulsa U en la Fogata para agrandar el Campamento!`;
    },
    bannerPickedWildflower: (flower) => `¡Recogiste ${flower}! ¡Llévala a una casita del río!`,
    bannerHeartsFaded: 'Te quedaste sin Corazones...',
    bannerHazardOuch: '¡Ay! ¡Cúrate en la Fogata o usa un escudo mágico!',
    bannerDivineOut: (name, passiveName, resName) => `¡${name} (${passiveName}) salió volando a buscar ${resName}!`,
    bannerDivineReturned: (name, resName) => `¡${name} trajo +1 ${resName} al Campamento!`,
    bannerBanditSpottedDivine: (name) => `¡Cuidado! ¡El Bandido vio a ${name} fuera del Campamento!`,
    bannerBanditJailed: (name) => `¡El Bandido encerró a ${name} en la Cárcel NE! ¡Ve a rescatarlo con E!`,
    bannerBanditAttackedDivine: (name, droppedRes) =>
      droppedRes
        ? `¡El Bandido asustó a ${name}! ¡Soltó su ${droppedRes} y voló a casa!`
        : `¡El Bandido asustó a ${name}, pero voló a salvo al Campamento!`,
    bannerBanditFireOutRaid: '¡El fuego se apagó! ¡El Bandido ataca el Campamento — pon Madera (F)!',
    bannerBanditRaided: (stolenName, droppedNames) =>
      droppedNames
        ? `¡El Bandido atacó el Campamento! Se llevó a ${stolenName} y dejó caer a ${droppedNames}!`
        : `¡El Bandido atacó el Campamento y se llevó a ${stolenName} hacia la Cárcel!`,
    bannerBanditScoopedDrop: (name) => `¡El Bandido recogió a ${name} y corre hacia la Cárcel!`,
    bannerBanditAmbush: '¡Cuidado! ¡El Bandido saltó de su escondite — corre o congélalo con Rippletide!',
    bannerBanditSpottedYou: '¡El Bandido vio tus QQs! ¡Corre a la Fogata encendida!',
    bannerBanditRepelled: '¡Tu escudo mágico empujó lejos al Bandido!',
    bannerBanditStole: (name, droppedNames) =>
      droppedNames
        ? `¡El Bandido se llevó a ${name}! ${droppedNames} cayó aquí — ¡recógelo con E!`
        : `¡El Bandido se llevó a ${name}! ¡Persíguelo o congélalo con Rippletide!`,
    bannerBanditBuried: (resName) => `¡El Bandido enterró ${resName}! Busca el montículo de tierra y pulsa E para cavar.`,
    bannerCampLightProtected: '¡La luz de tu Fogata mantuvo lejos al Bandido!',
    bannerP2Disconnected: 'El Jugador 2 se desconectó — puedes seguir jugando o esperar a que vuelva.',
    bannerP2Uncovered: (name) => `¡El Jugador 2 encontró a ${name}!`,
    bannerP2Reclaimed: (name) => `¡El Jugador 2 rescató a ${name} del Bandido!`,
    bannerP2PickedDroppedQQ: (name) => `¡El Jugador 2 recogió a ${name}! ¡Llévenlo a la Fogata!`,
    bannerP2RescuedJail: (n) => `¡El Jugador 2 abrió la Cárcel y rescató a ${n} QQ${n > 1 ? 's' : ''}!`,
    bannerP2RecoveredRes: (resName, count) => `¡El Jugador 2 recogió ${resName} (${count} en común)!`,
    bannerP2GatheredRes: (resName, wasBuried, count) =>
      `¡El Jugador 2 ${wasBuried ? 'desenterró' : 'recogió'} ${resName} (${count} en común)!`,
    bannerP2PickedFlower: (flower) => `¡El Jugador 2 recogió ${flower}!`,
    bannerP2ParadeCalled: (n) => `¡El Jugador 2 tocó el Silbato! ¡${n} QQ${n > 1 ? 's marchan' : ' marcha'} en desfile!`,
    bannerP2ParadeHome: '¡El Jugador 2 mandó los QQs del desfile de vuelta a la Fogata!',
    trophiesTab: (earned, total) => `Trofeos (${earned}/${total})`,
    trophiesModalTitle: 'Álbum de Trofeos',
    trophiesModalSubtitle: 'Se guarda en todos tus mundos — colecciona brillos divinos, medallas y semillas favoritas.',
    trophyOpenTitleBtn: 'Trofeos y Mundos',
    trophySpeciesLabel: 'Especies',
    trophyFinishesLabel: 'Brillos Divinos',
    trophyVictoriesLabel: 'Victorias',
    trophyBestTimeLabel: 'Mejor Tiempo',
    trophyBestScoreLabel: 'Récord',
    trophyFinishesHeading: 'Brillos Divinos Brillantes',
    trophyFinishFound: 'Encontrado',
    trophyFinishHidden: 'Sin descubrir',
    trophyBadgesHeading: 'Medallas de Coleccionista',
    trophyBadgeEarned: 'Ganada',
    trophyBadgeLocked: 'Bloqueada',
    trophySeedsHeading: 'Historial de Mundos y Favoritos',
    trophyNoSeedsYet: '¡Empieza a explorar para guardar tus mundos y marcar tus favoritos con estrella!',
    trophySeedActiveBadge: 'Actual',
    trophySeedDoneBadge: 'Completado',
    trophyPlaySeedBtn: 'Jugar Mundo',
    trophyStarSeedLabel: 'Marcar mundo favorito',
    trophyUnstarSeedLabel: 'Quitar de favoritos',
    trophySeedBestMeta: (collected, total, score) =>
      `Mejor ${collected}/${total} QQs · ${score.toLocaleString()} pts`,
    promptEnterCavern: 'Entrar a',
    promptWaterfallPortalSubject: 'Portal Secreto de la Cascada',
    promptWaterfallPortalHint: '¡Cruza para descubrir la Gruta Prisma subterránea!',
    promptExitCavern: 'Volver a',
    promptReturnPortalSubject: 'Cascada del Arcoíris',
    promptReturnPortalHint: '¡Cruza el arco de cristal para regresar a la cascada!',
    bannerEnteredCavern: '¡Descubriste la Gruta Prisma! ¡3 QQs secretos Raros y Legendarios se esconden aquí abajo!',
    bannerExitedCavern: '¡Regresaste por la Cascada del Arcoíris al valle soleado!',
    bannerCavernSecretFound: (name, pearls) =>
      `¡QQ Secreto de la Cueva! ¡${name} se unió como amigo VIP (+${pearls} Perlas Estelares)!`,
    secretGrottoBadge: 'Gruta Secreta',
    cavernCrystalBatSummit: 'Cima del Murciélago Cristal',
    cavernCrystalBatHint: '¡Salta por los 3 hongos brillantes de la cueva hasta la cima!',
    cavernSafeZoneTag: 'Cueva Secreta · Sin Bandido',
  },

  de: {
    languageLabel: 'Sprache',
    titleTagline:
      'Finde 17 einzigartige QQs — vom Eisbären und der Oasen-Schlange bis zu Oktopus, Koala, Helden-Otter und Rotem Panda! Halte dein Feuer an, entdecke Schnee & Dünen und feiere ein Großes Fest.',
    enterGame: 'QQ Land starten',
    resumeSavedRun: 'Spiel fortsetzen',
    newAdventure: 'Neues Spiel',
    savedProgressMeta: (collected, total, modeLabel) =>
      `${collected}/${total} QQs · ${modeLabel}`,
    autoSavedBadge: 'Gespeichert',
    gameModeLabel: 'Spielmodus',
    classicModeLabel: 'Klassisch',
    classicModeHint: 'Bandit & Lagerfeuer',
    cozyModeLabel: 'Gemütlich',
    cozyModeHint: 'Kein Bandit · Ewiges Feuer',
    cozyFireLabel: 'Gemütlich · Warm',
    onboardingEyebrow: (step, total) => `Kurztipp · ${step}/${total}`,
    onboardingFindOtter: (touchMode) =>
      touchMode
        ? 'Finde Rippletide den Otter in der Nähe und tippe Aktion!'
        : 'Finde Rippletide den Otter in der Nähe und drücke E!',
    onboardingBankCampfire: 'Geh zurück zum leuchtenden Lagerfeuer, um dein QQ zu sichern!',
    onboardingFollowFireflies:
      'Bleib 3s stehen für goldene Glühwürmchen oder öffne den Beutel für Rätsel!',
    onboardingDismiss: 'Tipps ausblenden',
    coopButton: '2-Spieler-Koop',
    worldSeed: 'Welt-Code',
    newWorld: 'Neue Welt',
    lightingAtmosphere: 'Tageszeit',
    controlsHintTouch:
      'Linker Stick Laufen · Wischen Umsehen · Zoomen · Springen, Sprint & Aktion · Kräfte tippen',
    controlsHintDesktop:
      'WASD Laufen · Maus Umsehen · Leertaste Springen · E Aktion · F Holz · U Erweitern · 1–3 Kräfte · I Buch · Esc Pause',
    sanctuaryPaused: 'Spiel pausiert',
    musicTitle: 'QQ Land Musik',
    musicSubtitle: 'Wiesen-, Abend-, Banditen- & Partymusik',
    musicOn: 'Musik An',
    musicOff: 'Musik Aus',
    weatherTitle: 'Wetter & Himmel',
    weatherSubtitle: 'Blütenblätter, Glühwürmchen & Frostglen-Polarlicht',
    weatherOn: 'An',
    weatherOff: 'Aus',
    partyMusicCreditLabel: 'Abschlussmusik',
    menuMusicCreditLabel: 'Menümusik',
    waterAmbienceCreditLabel: 'Wasserklang',
    winterWindCreditLabel: 'Winterwind',
    banditMusicCreditLabel: 'Banditen-Musik',
    waterSplashCreditLabel: 'Wasserplatscher',
    creditsButton: 'Credits',
    creditsTitle: 'Musik- & Audio-Credits',
    creditsSubtitle: 'Musik und Soundeffekte in QQ Land',
    creditsBack: 'Zurück',
    hudBountiesTitle: 'Tagesaufgaben',
    bountiesEyebrow: 'Sternentafel',
    bountiesTitle: 'Tagesaufgaben',
    bountiesSubtitle: 'Schaffe heute alle 3 Aufgaben für Sternperlen, QQ-Hüte und Lager-Stile!',
    bountiesStreak: (days) => (days === 1 ? '1 Tag Serie' : `${days} Tage Serie`),
    bountiesAllBonusLabel: (claimed, total, bonusPearls) =>
      `Alle 3 schaffen (${claimed}/${total}) für +${bonusPearls} Bonus-Sternperlen`,
    bountiesAllBonusDone: 'Alle 3 Tagesaufgaben abgeholt! Bonus-Sternperlen erhalten!',
    bountiesClaim: 'Abholen',
    bountiesClaimed: 'Abgeholt',
    bountiesInProgress: 'Weiter so',
    bountiesVisitBoutique: 'QQs anziehen',
    bannerBountyReady: 'Tagesaufgabe fertig! Öffne die Tafel zum Abholen!',
    bannerBountyClaimed: (pearls, tokens) =>
      `Belohnung abgeholt! +${pearls} Sternperlen · +${tokens} Sonnenmünzen!`,
    bannerBountyAllClaimed: (pearls, tokens, streak) =>
      `Alle 3 geschafft! +${pearls} Sternperlen · +${tokens} Sonnenmünzen · ${streak} Tage Serie!`,
    wardrobeTabGuardian: 'Wächter',
    wardrobeTabQQDressUp: 'QQ-Mode',
    wardrobeTabCampThemes: 'Lager-Stile',
    wardrobePickQQ: 'Wähle ein befreundetes QQ',
    wardrobeNoQQsYet: 'Freunde dich zuerst mit einem QQ an, um ihm Hüte und Schals anzuziehen!',
    wardrobeAccessoriesSection: 'QQ-Accessoires',
    wardrobeNoneAccessory: 'Kein Accessoire',
    wardrobeSlotHead: 'Hut',
    wardrobeSlotNeck: 'Hals',
    wardrobeBuy: 'Kaufen',
    wardrobeEquip: 'Anlegen',
    wardrobeEquipped: 'Getragen',
    wardrobeFree: 'Gratis',
    wardrobeNeedMore: (missing, currency) => `Noch ${missing} ${currency} nötig`,
    wardrobeThemesSubtitle: 'Verwandle dein Lagerfeuer in einen zauberhaften neuen Stil!',
    wardrobeVendorOasis: 'Oasen-Basar',
    wardrobeVendorPippin: 'Eisstand',
    wardrobeVendorBoutique: 'Boutique',
    wardrobeVendorDefault: 'Standard',
    glbExportButton: 'Roblox .glb-Export',
    glbExportTitle: '3D-Modelle exportieren (.glb)',
    glbExportSubtitle: 'Saubere binäre GLB-Dateien für Roblox Studio oder Blender laden.',
    glbExportDownload: 'Exportieren',
    glbExportExporting: 'Exportiere...',
    glbExportSuccess: (filename, size) => `${filename} gespeichert (${size})`,
    glbExportError: (reason) => `Export fehlgeschlagen: ${reason}`,
    resumeExploration: 'Weiterspielen',
    generateNewSeed: 'Neue Welt starten',
    returnToTitle: 'Zum Hauptmenü',
    victoryEyebrow: 'Alle QQs gefunden!',
    defeatEyebrow: 'Keine Herzen mehr',
    victoryTitle: 'Hüter von QQ Land',
    defeatTitle: 'Ausruhen am Lagerfeuer',
    victoryBody: 'Alle QQs im Tal sind jetzt sicher und tanzen fröhlich in deinem Lager!',
    defeatBody: 'Die Fallen waren diesmal zu stark, aber die QQs warten noch auf dich!',
    qqsFoundLabel: 'QQs gefunden',
    scoreLabel: 'Punkte',
    timeLabel: 'Zeit',
    highestRarity: 'Beste Seltenheit',
    noneLabel: 'Keine',
    pathLabel: 'Stil',
    returnToParty: 'Zurück zur Party!',
    exploreNewSeed: 'Neue Welt spielen',
    tryAgain: 'Nochmal versuchen',
    hostLeftTitle: 'Spieler 1 hat das Spiel verlassen',
    hostLeftBody:
      'Der Host hat die Koop-Runde beendet oder die Verbindung verloren. Kehre zum Hauptmenü zurück.',
    coopTitle: '2-Spieler-Koop',
    coopSubtitle: 'Spiele QQ Land gemeinsam mit einem 4-Buchstaben-Code',
    hostRoom: 'Raum erstellen',
    joinRoom: 'Raum beitreten',
    roomCode: 'Raum-Code',
    copy: 'Kopieren',
    copied: 'Kopiert',
    retryRoomCode: 'Nochmal',
    generatingCode: 'Erstelle Raum-Code…',
    p2Ready: 'Spieler 2 ist verbunden und bereit!',
    waitingForP2: 'Warte auf Spieler 2 — oder starte schon jetzt, er kann jederzeit dazukommen!',
    connectingDirectory: 'Verbinde…',
    p1Host: 'S1 · Host',
    p1Desc: 'Goldene Krone & Umhang',
    p2Guest: 'S2 · Gast',
    p2Desc: 'Blaue Krone & Umhang',
    startCoopAdventure: 'Koop-Abenteuer starten',
    enterWhileWaiting: 'Schon mal starten',
    enterHostCode: '4-Buchstaben-Code eingeben',
    connectingToRoom: (code) => `Verbinde mit Raum ${code}…`,
    joining: 'Beitreten…',
    coopJoinFooter: 'Du spielst als Spieler 2 in derselben Welt und teilst Holz, Stein und QQs!',
    almanacTitle: 'QQ-Rucksack & Buch',
    summonWildQQ: 'Wildes QQ rufen',
    summonShort: 'QQ rufen',
    foundCount: (found, total) => `${found}/${total} gefunden`,
    safeAtCampCount: (safe, cap) => `${safe}/${cap} sicher im Lager`,
    withYouCount: (n) => `${n} bei dir`,
    jailedCount: (n) => `${n} im Gefängnis`,
    woodShort: 'Holz',
    stoneShort: 'Stein',
    collectedTab: (n) => `Gesammelt (${n})`,
    cluesTab: (n) => `Hinweise (${n})`,
    allFilter: 'Alle',
    noQQsYet: 'Noch keine QQs gefunden!',
    noRarityYet: (r) => `Noch keine ${r} QQs gefunden`,
    emptySatchelTip:
      'Achte auf leises Klingeln, schau hinter Büsche und Baumstämme und bring QQs sicher zum Lagerfeuer!',
    safeAtCampBadge: 'Sicher im Lager',
    inJailBadge: 'Im Gefängnis',
    withYouBadge: 'Bei dir',
    inSlot: (n) => `In Platz ${n}`,
    pickSlot: 'Platz wählen',
    slotLabel: (n) => `Platz ${n}`,
    clueOpen: 'Hinweis offen',
    locked: 'Gesperrt',
    lockedClueText: 'Finde mehr QQs oder berühre einen leuchtenden Wegstein für diesen Hinweis!',
    vitality: 'Herzen',
    sanctuary: 'Lager',
    firePct: (pct) => `Feuer ${pct}%`,
    fireOut: 'FEUER AUS',
    fireOutShort: 'AUS',
    safeShort: (s, c) => `${s}/${c} sicher`,
    heldShort: (n) => `${n} bei dir`,
    supplies: 'Vorräte',
    safeHaven: 'Sicheres Lager',
    fireOutUnprotected: 'Feuer aus — Holz nachlegen!',
    bringToFire: (n) => `Bring ${n} QQ${n > 1 ? 's' : ''} ans Feuer`,
    inNeJail: (n) => `${n} im NO-Gefängnis`,
    droppedQQ: (n) => `${n} verlorene${n > 1 ? ' QQs' : 's QQ'}`,
    buriedCount: (n) => `${n} vergraben`,
    salmonToOtter: 'Silberlachs → Otter-Haus',
    grandParty: 'Große Lager-Party',
    encoreDance: 'Zugabe!',
    fireworks: 'Feuerwerk',
    summary: 'Übersicht',
    whistle: 'Pfeife',
    parade: (n) => `Parade (${n})`,
    addWood: 'Holz nachlegen',
    relightFire: 'Feuer anzünden',
    expandBtn: (have, cost) => `Erweitern (${have}/${cost})`,
    emptySlot: 'Freier Platz',
    emptyShort: 'Frei',
    befriendAQQ: 'Finde ein QQ',
    moveShort: 'Tempo',
    worldShort: 'Kraft',
    stun3sShort: 'Stopp 3s',
    foragingRes: (res) => `Sucht ${res}`,
    bringingRes: (res) => `Bringt +1 ${res}`,
    returning: 'Kommt zurück',
    banditStunned: (sec) => `Bandit gestoppt ${sec}s`,
    banditHuntingDivine: 'Bandit jagt Helfer!',
    banditBurying: 'Bandit vergräbt Vorräte',
    banditRaid: 'Lager-Überfall!',
    banditRetrievingDrop: 'Bandit schnappt verlorenes QQ!',
    banditFleeing: 'Flieht zum Gefängnis!',
    banditStalking: 'Bandit in der Nähe!',
    banditStunReclaim: (name) => `Lauf hin und rette ${name}!`,
    banditStunFrozen: 'Der Bandit ist eingefroren!',
    banditSpottedDivine: 'Der Bandit hat einen Göttlichen Helfer entdeckt!',
    banditWatchMounds: 'Achte auf frische Erdhügel zum Ausgraben!',
    banditRelightNow: 'Zünde sofort dein Lagerfeuer mit Holz wieder an!',
    banditGrabDrop: 'Schnapp dir dein QQ vor dem Banditen!',
    banditStopFlee: (name) => `Stoppe den Banditen, bevor er ${name} einsperrt!`,
    banditRetreatTip: 'Lauf zum brennenden Lagerfeuer oder frier ihn mit Rippletide ein!',
    strongChime: 'Lautes Klingeln',
    warmChime: 'Nahes Klingeln',
    faintChime: 'Leises Klingeln',
    qqBefriended: (r) => `${r} QQ gefunden!`,
    autoWood: 'Holt automatisch Holz',
    autoStone: 'Holt automatisch Stein',
    cottageThankYou: (reward) => `Danke! ${reward} steht jetzt in deinem Lager!`,
    touchAct: 'Aktion',
    touchDash: 'Sprint',
    touchRun: 'Dauer',
    touchJump: 'Hüpfen',
    touchLeap: 'Hoch',
    tooltipSatchel: 'QQ-Buch',
    tooltipAudio: 'Ton an/aus',
    tooltipTouchOn: 'Zu Tastatur/Maus wechseln',
    tooltipTouchOff: 'Touch-Steuerung zeigen',
    tooltipPause: 'Pause',
    promptReclaim: 'Rette',
    promptFromBandit: (name) => `${name} vom Banditen`,
    promptReclaimHint: 'Fang den Banditen und hol dir dein QQ zurück!',
    promptPickUp: 'Aufheben:',
    promptDroppedQQ: (name) => name,
    promptDroppedHint: 'Schnapp dir dein QQ, bevor der Bandit kommt!',
    promptUnlock: 'Öffnen:',
    promptBanditJail: (n) => `Banditen-Gefängnis (${n} QQ${n > 1 ? 's' : ''})`,
    promptUnlockJailHint: 'Befreie alle eingesperrten QQs!',
    promptPeekUnder: 'Schau unter',
    promptLookBehind: 'Schau hinter',
    promptCheckTop: 'Schau oben auf',
    promptHideHint: 'Hier versteckt sich ein QQ!',
    promptBefriend: 'Anfreunden mit',
    promptBefriendHint: 'Werde Freunde mit diesem QQ!',
    promptBounceUp: 'Hochhüpfen:',
    promptJumpUp: 'Hochspringen',
    promptRedPandaSummit: 'Riesige rosa Pilze',
    promptRedPandaHint: 'Hüpfe die leuchtenden Pilze hoch bis zum Roten Panda!',
    promptJumpHighHint: 'Spring hoch hinauf, um dieses QQ zu erreichen!',
    promptDroppedWood: 'Verlorenes Holz',
    promptDroppedStone: 'Verlorener Stein',
    promptDigUp: 'Ausgraben:',
    promptGather: 'Sammeln:',
    promptBuriedWood: 'Vergrabenes Holz',
    promptBuriedStone: 'Vergrabener Stein',
    promptWoodLogs: 'Holzscheite',
    promptStoneCrystals: 'Steinkristalle',
    promptWoodHint: 'Hält dein Lagerfeuer warm und hell',
    promptStoneHint: 'Vergrößert den Platz in deinem Lager',
    promptCommune: 'Berühren:',
    promptWaystoneHint: 'Leuchtender Stein mit Geschenk & Hinweis',
    promptSecureQQs: (n) => `${n} QQ${n > 1 ? 's' : ''} sichern am`,
    promptCampfire: 'Lagerfeuer',
    promptCampfireFullHint: (n) => `Lager voll! Sammle Stein für Platz für ${n} weitere.`,
    promptCampfireSafeHint: 'Sichert deine QQs & füllt alle Herzen auf!',
    promptRelight: 'Anzünden:',
    promptFireOutGatherWood: 'Holz nötig für',
    promptRelightHint: 'Nutze 1 Holz, um das Feuer wieder anzuzünden!',
    promptNeedWoodHint: 'Sammle Holzscheite, um das Lagerfeuer anzuzünden!',
    promptExpandRing: (cost) => `Lager vergrößern (${cost} Stein)`,
    promptSanctuaryRing: 'Lagerring',
    promptExpandHint: (nextCap) => `Schafft Platz für ${nextCap} sichere QQs!`,
    promptStokeFire: 'Holz nachlegen am',
    promptRestBy: 'Aufwärmen am',
    promptStokeHint: 'Gibt +35% Feuerkraft!',
    promptRestHint: 'Deine QQs sind hier sicher und gemütlich!',
    promptCatch: 'Fangen:',
    promptSilverSalmon: 'Silberlachs',
    promptSalmonHint: 'Bring ihn zum Otter-Haus für ein Festessen!',
    promptPick: 'Pflücken:',
    promptWildflowerHint: 'Ein Nachbar am Fluss sucht diese Blume!',
    promptOrderScoop: 'Gratis-Eis holen',
    promptChillingBatch: 'Eis wird gekühlt',
    promptPenguinKiosk: 'Chef Pippins Eisstand',
    promptPenguinReadyHint: 'Gratis! +1 Herz · Volle Energie · 12s Tempo & Schild',
    promptPenguinWaitHint: (sec) => `Neue Kugel fertig in ${sec}s!`,
    promptVisitBazaar: 'Basar besuchen',
    promptOasisBazaarSubject: 'Händler Scorchs Oasen-Basar',
    promptOasisBazaarHint: 'Tausche Sonnenmünzen & Sternperlen · Wüsten-Quest',
    promptGatherSunfireDate: 'Golddattel pflücken',
    promptSunfireDateSubject: 'Sonnenfeuer-Datteln',
    promptSunfireDateHint: (collected, target) => `Wüsten-Quest (${collected}/${target}) · +5 Sonnenmünzen`,
    promptGatherFrostberry: 'Frostbeere pflücken',
    promptFrostberrySubject: 'Leuchtender Frostbeeren-Busch',
    promptFrostberryHint: (collected, target) => `Winter-Quest (${collected}/${target}) · +5 Sonnenmünzen`,
    promptDeliverPolarScoop: 'Eiskugel geben',
    promptDeliverPolarScoopHint: 'Chef Pippins Winter-Quest abschließen · Eisbrunnen!',
    promptVisitPippin: 'Eisstand besuchen',
    promptPippinShopHint: 'Gratis-Eis · Winter-Shop · Frostbeeren-Quest',
    promptRecharging: 'Lädt auf',
    promptShrineWaitHint: (sec) => `Wieder bereit in ${sec}s`,
    promptStepBack: 'Zurücktreten von',
    promptPeekWindow: 'Ins Fenster schauen:',
    promptPeekStepHint: 'Ziehen zum Umsehen · Taste F für das Geschenk',
    promptPeekWindowHint: 'Schau durch das Fenster und sag Hallo!',
    proximityUnderHint: (p) => `Schau unter einen ${p} in der Nähe`,
    proximityBehindHint: (p) => `Schau hinter einen ${p} in der Nähe`,
    proximityTopHint: (p) => `Schau oben auf einen ${p} in der Nähe`,
    proximityReadyHint: (name) => `${name} möchte dein Freund sein!`,
    bannerReturnCampWood: 'Geh zurück zum Lagerfeuer, um Holz nachzulegen!',
    bannerReturnCampStone: 'Geh zurück zum Lagerfeuer, um das Lager mit Stein zu vergrößern!',
    bannerCampHealed: 'Das warme Lagerfeuer hat alle deine Herzen geheilt!',
    bannerFoundHiding: (name) => `Du hast ${name} gefunden! Drücke nochmal E zum Anfreunden!`,
    bannerPenguinChilling: (sec) => `Chef Pippin rührt frisches Eis an (noch ${sec}s)!`,
    bannerPenguinServed: (flavor, healed) =>
      `Chef Pippin gab dir ein ${flavor}! ${healed ? '+1 Herz · ' : ''}Volle Energie · 12s Tempo & Schild!`,
    bannerSunfireDateFound: (collected, target) =>
      collected >= target
        ? `Alle ${target} Sonnenfeuer-Datteln gefunden! Bring sie zu Händler Scorch am Oasen-Basar!`
        : `Sonnenfeuer-Dattel gepflückt (${collected}/${target})! +5 Sonnenmünzen`,
    bannerOasisQuestAccepted: 'Wüsten-Quest gestartet! Finde 3 goldene Sonnenfeuer-Datteln in den Dünen!',
    bannerOasisQuestCompleted: (tokens, pearls) =>
      `Händler Scorch jubelt! +${tokens} Sonnenmünzen · +${pearls} Sternperlen · Oasen-Laternen im Lager aufgestellt!`,
    bannerShopBought: (name, vendor) =>
      vendor === 'pippin_frost_scoops'
        ? `${name} bei Chef Pippin gekauft!`
        : vendor === 'sanctuary_trader'
          ? `${name} in der Heiligtum-Boutique freigeschaltet!`
          : `${name} bei Händler Scorch gekauft!`,
    bannerShopNotEnough: (missing, currencyLabel) => `Noch ${missing} ${currencyLabel} nötig!`,
    bannerShopEquipped: (name) => `${name} angelegt!`,
    bannerShopTreatUsed: (name) => `${name} benutzt! Goldener Schub aktiv!`,
    bannerShopFireworks: 'Oasen-Feuerwerk in den Wüstenhimmel gezündet!',
    sunTokensLabel: 'Sonnenmünzen',
    starPearlsLabel: 'Sternperlen',
    oasisShopTitle: 'Händler Scorchs Oasen-Basar',
    oasisShopSubtitle: 'Freundlicher Skorpion-Händler · Sonnendünen',
    oasisQuestTitle: 'Sonnenfeuer-Datteln für den Basar',
    oasisQuestSummary: 'Finde 3 goldene Sonnenfeuer-Datteln in den Sonnenspitzen-Dünen und bring sie Scorch!',
    oasisQuestAcceptBtn: 'Wüsten-Quest annehmen',
    oasisQuestTurnInBtn: '3 Datteln abgeben & Belohnung!',
    oasisQuestProgress: (collected, target) => `${collected} / ${target} Sonnenfeuer-Datteln`,
    oasisQuestDoneBadge: 'Oasen-Laternen stehen im Lager!',
    oasisQuestRewardLine: 'Belohnung: +50 Sonnenmünzen · +15 Sternperlen · Oasen-Laternen',
    shopBuyBtn: 'Kaufen',
    shopOwnedLabel: 'Im Besitz',
    shopEquippedLabel: 'Angelegt',
    shopEquipBtn: 'Anlegen',
    shopClassicThemeBtn: 'Klassik-Lager',
    shopUseBtn: (charges) => `Nutzen (${charges})`,
    shopNeedMore: (missing) => `Noch ${missing} nötig`,
    shopSectionWares: 'Wüsten-Umhänge, Hüte & Leckereien',
    shopCloseBtn: 'Zurück in die Dünen',
    pippinShopTitle: 'Chef Pippins Frost-Eisstand',
    pippinShopSubtitle: 'Freundlicher Pinguin-Koch · Frostglen',
    pippinQuestTitle: 'Chef Pippins Frostbeeren-Spezial',
    pippinQuestSummary: 'Pflücke 3 leuchtende Frostbeeren in Frostglen, zaubere eine Kugel Eis und bring sie dem Eisbären!',
    pippinQuestAcceptBtn: 'Winter-Quest annehmen',
    pippinQuestCraftBtn: 'Eisbären-Kugel zubereiten!',
    pippinQuestDeliverHint: 'Eis bereit! Bring es zum Eisbär-QQ!',
    pippinQuestDeliverNowBtn: 'Eis an Eisbären geben!',
    pippinQuestProgress: (collected, target) => `${collected} / ${target} Frostbeeren`,
    pippinQuestDoneBadge: 'Winter-Eisbrunnen steht im Lager!',
    pippinQuestRewardLine: 'Belohnung: +45 Sonnenmünzen · +15 Sternperlen · Winter-Eisbrunnen',
    pippinFreeTreatBtn: 'Gratis-Erfrischungseis (+1 Herz · Tempo & Schild)',
    pippinFreeTreatWait: (sec) => `Nächstes Gratis-Eis in ${sec}s`,
    pippinSectionWares: 'Wintermäntel, Mützen & Zauber-Eis',
    pippinCloseBtn: 'Zurück in den Schnee',
    bannerFrostberryFound: (collected, target) =>
      collected >= target
        ? `Alle ${target} Frostbeeren gefunden! Besuche Chef Pippin für das Eisbären-Eis!`
        : `Leuchtende Frostbeere gepflückt (${collected}/${target})! +5 Sonnenmünzen`,
    bannerPippinQuestAccepted: 'Winter-Quest gestartet! Finde 3 Frostbeeren in Frostglen!',
    bannerPippinScoopCrafted: 'Chef Pippin hat das Frostbeeren-Eis fertig! Bring es dem Eisbär-QQ!',
    bannerPippinQuestCompleted: (tokens, pearls) =>
      `Der Eisbär jubelt! +${tokens} Sonnenmünzen · +${pearls} Sternperlen · Eisbrunnen im Lager aufgestellt!`,
    emotesLabel: 'Emotes',
    emoteWave: 'Winken',
    emoteCheer: 'Jubeln',
    emoteDance: 'Tanzen',
    wardrobeLabel: 'Stil',
    wardrobeTitle: 'Wächter-Garderobe',
    wardrobeSubtitle: (playerShort) => `Wähle Umhänge, Hüte & Kronenglanz für ${playerShort}`,
    wardrobeCloaks: 'Umhänge',
    wardrobeHats: 'Hüte & Kronen',
    wardrobeAuras: 'Kronenglanz',
    wardrobeLockedOasis: 'Im Oasen-Basar erhältlich',
    wardrobeLockedPippin: 'Bei Chef Pippin erhältlich',
    wardrobeCloseBtn: 'Fertig',
    bannerPartnerEmote: (playerShort, emoteLabel) => `${playerShort} macht: ${emoteLabel}!`,
    bannerShrineWait: (name, sec) => `${name} lädt noch auf (noch ${sec}s).`,
    bannerAegisAbsorbed: 'Dein Zauberschild hat die Falle abgewehrt!',
    bannerEncoreDance: (total) => `ZUGABE! Alle ${total} QQs tanzen zusammen!`,
    bannerAllFound: 'Du hast jedes einzelne QQ im Tal gefunden!',
    bannerSensesNear: (qq, target) => `${qq} hat ${target} ganz in der Nähe erspürt!`,
    bannerSolarBlaze: (name, uncovered) =>
      uncovered > 0
        ? `Sonnen-Flamme! ${name} deckte ${uncovered} Versteck${uncovered > 1 ? 'e' : ''} auf, entzündete Lichtstrahlen und gab Tempo & Feuerschild!`
        : `Sonnen-Flamme! ${name} entzündete alle Lichtstrahlen und gab Tempo & Feuerschild!`,
    bannerLanternSight: (name, uncovered) =>
      uncovered > 0
        ? `${name}s Laternenblick deckte ${uncovered} Versteck${uncovered > 1 ? 'e' : ''} auf & entzündete alle Lichtstrahlen!`
        : `${name}s Laternenblick lässt alle versteckten QQs aufleuchten!`,
    bannerNeedSecureForParade: 'Bring zuerst mindestens 1 QQ ans Lagerfeuer für eine Parade!',
    bannerParadeCalled: (n) => `Paraden-Pfeife! ${n} QQ${n > 1 ? 's watscheln' : ' watschelt'} hinter dir her!`,
    bannerParadeHome: 'Deine Paraden-QQs sind fröhlich zurück ins Lager getrippelt!',
    bannerP2Joined: 'Spieler 2 ist deiner Welt beigetreten! Erkundet zusammen!',
    bannerJoinedRoom: (code) => `Raum ${code} beigetreten! Du spielst mit Spieler 1!`,
    fleeingHome: 'Flieht ins Lager!',
    woodTooltip: 'Holz fürs Lagerfeuer',
    stoneTooltip: 'Stein zum Erweitern',
    copyRoomTooltip: 'Tippen zum Kopieren des Raum-Codes',
    p1Short: 'S1',
    p2Short: 'S2',
    paradeWhistleReward: 'Paraden-Pfeife',
    cottageActiveReadyHint: (action) => `Drücke F für: ${action} · Ziehen zum Umsehen · E/Esc zurück`,
    cottageActiveDoneHint: 'Art-Déco-Geschenk steht im Lager · Ziehen zum Umsehen · E/Esc zurück',
    cottageOtterReadyHint: 'Drücke F, um den Silberlachs zu servieren · Schaltet die Pfeife frei!',
    cottageOtterDoneHint: 'Lachs-Fest serviert! Drücke G oder Pfeife für eine 3-QQ-Parade!',
    cottageNearDoneHint: (reward) => `Erledigt! ${reward} steht jetzt im Lager`,
    cottageNearReadyHint: (action, reward) => `Bereit! Reinschauen & F drücken: ${action} (${reward})`,
    cottageNearAskHint: (prompt) => prompt,
    bannerNoWood: 'Kein Holz dabei — sammle Holzscheite im Tal!',
    bannerFireAlreadyFull: 'Dein Lagerfeuer brennt schon auf voller Kraft!',
    bannerFireRelit: 'Lagerfeuer wieder an! Dein Lager ist wieder sicher!',
    bannerFireAdded: (pct) => `Holz nachgelegt! Lagerfeuer bei ${pct}%!`,
    bannerFireWentOut: 'Das Lagerfeuer ist AUS! Leg schnell Holz nach (F), sonst kommt der Bandit!',
    bannerCampMax: 'Dein Lager hat bereits die maximale Größe!',
    bannerNeedStone: (need, have) => `Du brauchst ${need} Stein zum Erweitern (du hast ${have}).`,
    bannerCampExpanded: (level, cap) => `Lager auf Stufe ${level} erweitert! Platz für ${cap} sichere QQs!`,
    bannerMushroomChallenge: 'Pilz-Hüpf-Challenge! Hüpfe die goldenen Pilze hoch bis zum Roten Panda!',
    bannerRedPandaBounceTip: (name) => `Hüpfe über die riesigen rosa Pilze hoch zu ${name}!`,
    bannerSecuredQQs: (n, safe, cap, capFullCost, fireOut) =>
      `${n} QQ${n > 1 ? 's' : ''} gesichert (${safe}/${cap}) — Freudentanz!${
        capFullCost !== null ? ` Lager voll — sammle ${capFullCost} Stein zum Erweitern!` : ''
      }${fireOut ? ' Feuer ist AUS — Holz nachlegen!' : ''}`,
    bannerCampFull: (safe, cap, cost) => `Lager voll (${safe}/${cap})! Sammle ${cost} Stein zum Erweitern.`,
    bannerCampStatus: (safe, cap, pct) => `Lager: ${safe}/${cap} sichere QQs · Feuer ${pct}%.`,
    bannerCampFireOutWarn: 'Lagerfeuer ist AUS! Sammle Holz & drücke F zum Schutz deines Lagers!',
    bannerReclaimedBandit: (name) => `Du hast ${name} vom Banditen gerettet! Schnell zurück ins Lager!`,
    bannerWildQQSpawned: (rarity, name, ability) =>
      `Ein wildes ${rarity} QQ ist erschienen: ${name} (${ability}) — neuer Hinweis im Buch!`,
    bannerCaughtSalmon: (byP2) =>
      `${byP2 ? 'Spieler 2 hat' : 'Du hast'} den Silberlachs gefangen! Bring ihn zum Otter-Haus!`,
    bannerGrandParty: (total) => `GROSSE LAGER-PARTY! Alle ${total} QQs tanzen rund ums Lagerfeuer!`,
    bannerSwiftPaws: (name, potency) => `${name}s Fluss-Sprint (${potency}×) — superschnell laufen & übers Wasser gleiten!`,
    bannerUpdraftLeap: (name, potency, gusted) =>
      gusted > 0
        ? `${name}s Aufwind-Sprung (${potency}×) — Doppelsprung bereit & ${gusted} Versteck${gusted > 1 ? 'e' : ''} aufgedeckt!`
        : `${name}s Aufwind-Sprung (${potency}×) — Super-Sprung + Luft-Hüpfer bereit!`,
    bannerAegisCast: (name, potency, calmed) =>
      calmed > 0
        ? `${name}s Zauberschild schützt dich & beruhigte ${calmed} Falle${calmed > 1 ? 'n' : ''}!`
        : `${name} umgibt dich mit einem leuchtenden Zauberschild (${potency}×)!`,
    bannerHarmonyCast: (name, coaxed) =>
      coaxed > 0
        ? `${name}s Harmonie-Ruf lockte ${coaxed} QQ${coaxed > 1 ? 's' : ''} ganz nah heran!`
        : `${name} singt ein sanftes Lied über das ganze Tal!`,
    bannerBanditStunCast: (name) => `${name} hat den Banditen 3 Sekunden lang eingefroren!`,
    bannerRibbonSwim: (name, potency) => `${name}s Band-Schwimmen (${potency}×) — flink übers Wasser sausen!`,
    bannerSomersaultDash: (name, potency) => `${name}s Purzel-Sprint (${potency}×) — flott durch den Wald rollen!`,
    bannerAbilityGeneric: (name, ability) => `${name} nutzt ${ability}!`,
    bannerPickedDroppedQQ: (name) => `${name} aufgehoben! Bring es sicher zum Lagerfeuer!`,
    bannerRescuedJail: (n) => `Banditen-Gefängnis geöffnet & ${n} QQ${n > 1 ? 's' : ''} gerettet! Ab ins Lager!`,
    bannerRecoveredDrop: (isWood, count) =>
      isWood ? `Holz aufgehoben (${count} im Rucksack)!` : `Stein aufgehoben (${count} im Rucksack)!`,
    bannerGatheredResource: (isWood, wasBuried, count) => {
      const verb = wasBuried ? 'Ausgegraben:' : 'Gesammelt:';
      return isWood
        ? `${verb} Holz (${count}) — drücke F am Lagerfeuer fürs Feuer!`
        : `${verb} Stein (${count}) — drücke U am Lagerfeuer zum Erweitern!`;
    },
    bannerPickedWildflower: (flower) => `${flower} gepflückt! Bring sie zu einem Nachbarhaus am Fluss!`,
    bannerHeartsFaded: 'Du hast keine Herzen mehr...',
    bannerHazardOuch: 'Autsch! Wärme dich am Lagerfeuer auf oder nutze einen Zauberschild!',
    bannerDivineOut: (name, passiveName, resName) => `${name} (${passiveName}) fliegt los, um ${resName} zu suchen!`,
    bannerDivineReturned: (name, resName) => `${name} brachte +1 ${resName} zurück ins Lager!`,
    bannerBanditSpottedDivine: (name) => `Achtung! Der Bandit hat ${name} außerhalb des Lagers entdeckt!`,
    bannerBanditJailed: (name) => `Der Bandit hat ${name} im NO-Gefängnis eingesperrt! Rette es mit E!`,
    bannerBanditAttackedDivine: (name, droppedRes) =>
      droppedRes
        ? `Der Bandit erschreckte ${name}! Es ließ ${droppedRes} fallen und flog heim!`
        : `Der Bandit erschreckte ${name}, aber es flog sicher ins Lager zurück!`,
    bannerBanditFireOutRaid: 'Feuer ist AUS! Der Bandit überfällt dein Lager — leg Holz nach (F)!',
    bannerBanditRaided: (stolenName, droppedNames) =>
      droppedNames
        ? `Der Bandit überfiel dein dunkles Lager! Nahm ${stolenName} & ließ ${droppedNames} fallen!`
        : `Der Bandit überfiel dein dunkles Lager und rennt mit ${stolenName} zum Gefängnis!`,
    bannerBanditScoopedDrop: (name) => `Der Bandit schnappte sich ${name} und rennt zum Gefängnis!`,
    bannerBanditAmbush: 'Achtung! Der Bandit sprang aus dem Versteck — lauf oder frier ihn mit Rippletide ein!',
    bannerBanditSpottedYou: 'Der Bandit hat deine QQs gesehen! Lauf zum brennenden Lagerfeuer!',
    bannerBanditRepelled: 'Dein Zauberschild hat den Banditen abgewehrt!',
    bannerBanditStole: (name, droppedNames) =>
      droppedNames
        ? `Der Bandit schnappte ${name}! ${droppedNames} fiel hier herunter — mit E aufheben!`
        : `Der Bandit schnappte ${name}! Fang ihn oder frier ihn mit Rippletide ein!`,
    bannerBanditBuried: (resName) => `Der Bandit hat ${resName} vergraben! Suche den Erdhügel und drücke E zum Graben.`,
    bannerCampLightProtected: 'Dein helles Lagerfeuer hielt den Banditen fern!',
    bannerP2Disconnected: 'Spieler 2 hat die Verbindung getrennt — du kannst weiterspielen oder warten.',
    bannerP2Uncovered: (name) => `Spieler 2 hat ${name} entdeckt!`,
    bannerP2Reclaimed: (name) => `Spieler 2 hat ${name} vom Banditen gerettet!`,
    bannerP2PickedDroppedQQ: (name) => `Spieler 2 hat ${name} aufgehoben! Bringt es ans Lagerfeuer!`,
    bannerP2RescuedJail: (n) => `Spieler 2 öffnete das Gefängnis & rettete ${n} QQ${n > 1 ? 's' : ''}!`,
    bannerP2RecoveredRes: (resName, count) => `Spieler 2 hob ${resName} auf (${count} gemeinsam)!`,
    bannerP2GatheredRes: (resName, wasBuried, count) =>
      `Spieler 2 hat ${resName} ${wasBuried ? 'ausgegraben' : 'gesammelt'} (${count} gemeinsam)!`,
    bannerP2PickedFlower: (flower) => `Spieler 2 pflückte ${flower}!`,
    bannerP2ParadeCalled: (n) => `Spieler 2 blies die Pfeife! ${n} QQ${n > 1 ? 's marschieren' : ' marschiert'} mit!`,
    bannerP2ParadeHome: 'Spieler 2 schickte die Paraden-QQs fröhlich zurück ins Lager!',
    trophiesTab: (earned, total) => `Trophäen (${earned}/${total})`,
    trophiesModalTitle: 'Lebenszeit-Trophäenbuch',
    trophiesModalSubtitle: 'Über alle Welten gespeichert — sammle seltene Glanzfarben, Abzeichen und Lieblingswelten.',
    trophyOpenTitleBtn: 'Trophäen & Welten',
    trophySpeciesLabel: 'Arten',
    trophyFinishesLabel: 'Glanzfarben',
    trophyVictoriesLabel: 'Siege',
    trophyBestTimeLabel: 'Bestzeit',
    trophyBestScoreLabel: 'Bestpunktzahl',
    trophyFinishesHeading: 'Göttliche Glanzfarben',
    trophyFinishFound: 'Entdeckt',
    trophyFinishHidden: 'Unentdeckt',
    trophyBadgesHeading: 'Sammler-Abzeichen',
    trophyBadgeEarned: 'Verdient',
    trophyBadgeLocked: 'Gesperrt',
    trophySeedsHeading: 'Welten-Verlauf & Favoriten',
    trophyNoSeedsYet: 'Starte ein Abenteuer, um deine Welten zu speichern und Favoriten mit einem Stern zu merken!',
    trophySeedActiveBadge: 'Aktiv',
    trophySeedDoneBadge: 'Geschafft',
    trophyPlaySeedBtn: 'Welt spielen',
    trophyStarSeedLabel: 'Als Lieblingswelt merken',
    trophyUnstarSeedLabel: 'Aus Favoriten entfernen',
    trophySeedBestMeta: (collected, total, score) =>
      `Bestwert ${collected}/${total} QQs · ${score.toLocaleString()} Pkt.`,
    promptEnterCavern: 'Betreten',
    promptWaterfallPortalSubject: 'Geheimes Wasserfall-Portal',
    promptWaterfallPortalHint: 'Tritt hindurch und entdecke die geheime Prismagrotte unter der Erde!',
    promptExitCavern: 'Zurück zur',
    promptReturnPortalSubject: 'Regenbogen-Wasserfallbucht',
    promptReturnPortalHint: 'Tritt durch den Kristallbogen zurück ans Tageslicht!',
    bannerEnteredCavern: 'Du hast die Prismagrotte entdeckt! 3 geheime Seltene & Legendäre QQs verstecken sich hier!',
    bannerExitedCavern: 'Durch den Regenbogen-Wasserfall zurück ins sonnige Tal gekehrt!',
    bannerCavernSecretFound: (name, pearls) =>
      `Geheimes Höhlen-QQ! ${name} schließt sich als VIP-Bonusfreund an (+${pearls} Sternperlen)!`,
    secretGrottoBadge: 'Geheimgrotte',
    cavernCrystalBatSummit: 'Kristall-Fledermaus-Gipfel',
    cavernCrystalBatHint: 'Hüpfe über die 3 leuchtenden Höhlenpilze bis ganz nach oben!',
    cavernSafeZoneTag: 'Geheimhöhle · Banditenfrei',
  },
};

// =============================================================================
// Public Lookup & Dynamic Localization Helpers
// =============================================================================

export function getUi(lang: Language): UiStrings {
  return UI_STRINGS[lang];
}

export function getLocalizedSpeciesLabel(archetype: QQArchetype, lang: Language): string {
  return SPECIES_LABELS[lang][archetype];
}

export function getLocalizedZoneLabel(zone: ZoneId, lang: Language): string {
  return ZONE_FULL_LABELS[lang][zone];
}

export function getLocalizedShortZoneLabel(zone: ZoneId, lang: Language): string {
  return ZONE_SHORT_LABELS[lang][zone];
}

export function getLocalizedRarityLabel(rarity: Rarity, lang: Language): string {
  return RARITY_LABELS[lang][rarity];
}

export function getLocalizedDivineFinishLabel(finish: DivineFinish, lang: Language): string {
  return DIVINE_FINISH_LABELS[lang][finish];
}

export function getLocalizedPropLabel(prop: PropKind, lang: Language): string {
  return PROP_LABELS[lang][prop];
}

export function getLocalizedPropPromptName(prop: PropKind, lang: Language): string {
  return PROP_PROMPT_NAMES[lang][prop];
}

export function getLocalizedWildflowerName(kind: WildflowerKind, lang: Language): string {
  return WILDFLOWER_NAMES[lang][kind];
}

export function getLocalizedArtDecoName(id: ArtDecoRewardId, lang: Language): string {
  return ART_DECO_NAMES[lang][id];
}

export function getLocalizedResonanceLabel(key: ResonanceKey, lang: Language): string {
  return RESONANCE_LABELS[lang][key];
}

export function getLocalizedAtmosphere(
  tod: TimeOfDay,
  lang: Language,
): { label: string; shortLabel: string } {
  return ATMOSPHERE_LABELS[lang][tod];
}

export function getLocalizedAbilityTypeName(type: QQAbilityType, lang: Language): string {
  return ABILITY_TRANSLATIONS[lang][type].name;
}

export function getLocalizedQQAbility(
  qq: Pick<QQCreature, 'rarity' | 'dna' | 'ability'>,
  lang: Language,
): { name: string; shortRole: string; description: string } {
  if (qq.dna.archetype === 'star_fawn' && qq.rarity === 'legendary') {
    return SPECIAL_ABILITY_OVERRIDES[lang].solarBlaze;
  }
  if (qq.dna.archetype === 'qq_polar_bear' && qq.ability.type === 'hazard_ward') {
    return SPECIAL_ABILITY_OVERRIDES[lang].glacierAegis;
  }
  if (qq.dna.archetype === 'qq_snake' && qq.ability.type === 'swift_paws') {
    return SPECIAL_ABILITY_OVERRIDES[lang].sunCoilGlide;
  }
  return ABILITY_TRANSLATIONS[lang][qq.ability.type];
}

const SHOP_ITEM_TRANSLATIONS: Record<
  Language,
  Record<string, { name: string; description: string }>
> = {
  en: {
    oasis_cloak_sunspire: {
      name: 'Sunspire Amber Cloak',
      description: 'Warm desert-gold cloak with turquoise oasis trim.',
    },
    oasis_cloak_twilight: {
      name: 'Royal Twilight Cloak',
      description: 'Starlit plum cape stitched with golden stars.',
    },
    oasis_hat_sun_turban: {
      name: 'Oasis Sun Turban',
      description: 'Golden desert wrap with a glowing teal gem.',
    },
    oasis_hat_explorer: {
      name: 'Canyon Explorer Hood',
      description: 'Sand-proof traveler hat made for dune adventures.',
    },
    oasis_aura_solar_prism: {
      name: 'Solar Prism Crown Glow',
      description: 'Rose-and-gold sparkles dancing over your crown.',
    },
    oasis_theme_sanctuary: {
      name: 'Sunspire Oasis Camp Theme',
      description: 'Dresses your Sanctuary in golden sandstone & crimson silk!',
    },
    oasis_treat_sun_compass: {
      name: 'Honey-Date Sun Tonic',
      description: 'Super speed, Lantern Sight & +1 Heart for 45 seconds!',
    },
    oasis_firework_pack: {
      name: 'Oasis Firework Pack',
      description: 'Launches 3 dazzling desert-gold firework volleys right now!',
    },
    pippin_cloak_glacier: {
      name: 'Frostglen Glacier Coat',
      description: 'Cozy glacier-blue winter cloak trimmed with snowy fleece.',
    },
    pippin_hat_frost_beanie: {
      name: 'Frostglen Pom Beanie',
      description: 'Fluffy knit winter hat topped with an icy snowflake pom-pom.',
    },
    pippin_aura_aurora: {
      name: 'Aurora Mint Shimmer',
      description: 'Northern Lights emerald-mint wisps around your crown.',
    },
    pippin_theme_ice_palace: {
      name: 'Frostglen Ice-Lantern Theme',
      description: 'Dresses your Sanctuary in glowing crystal ice lanterns!',
    },
    pippin_scoop_frostberry: {
      name: 'Frostberry Zoom Scoop',
      description: 'Chilly triple-berry cone for a fast 25s sprint burst!',
    },
    pippin_scoop_cloud_mint: {
      name: 'Cloud-Mint Bounce Cone',
      description: 'Whipped snowflake cone for 25s of super springy jumps!',
    },
    boutique_acc_tiny_crown: {
      name: 'Tiny Sun Crown',
      description: 'A shiny mini golden crown with a sky-blue gem for any QQ!',
    },
    boutique_acc_wizard_hat: {
      name: 'Starlight Wizard Hat',
      description: 'A pointy starry hat with a golden sparkle band!',
    },
    boutique_acc_leaf_beret: {
      name: 'Sprout Leaf Beret',
      description: 'A cute green beret topped with a happy little sprout!',
    },
    boutique_acc_winter_scarf: {
      name: 'Cozy Berry Scarf',
      description: 'A snug red-and-cream scarf with fluttering knit tails!',
    },
    boutique_acc_prism_charm: {
      name: 'Prism Star Charm',
      description: 'A glowing crystal collar charm from the secret Prism Grotto!',
    },
    sanctuary_theme_observatory: {
      name: 'Art Deco Observatory',
      description: 'Midnight-blue star ring, brass bollards, and a spinning golden astrolabe!',
    },
    sanctuary_theme_prism_geode: {
      name: 'Prism Geode Sanctuary',
      description: 'Glowing purple-and-cyan crystal pillars and floating prism shards!',
    },
  },
  es: {
    oasis_cloak_sunspire: {
      name: 'Capa Ámbar Solar',
      description: 'Capa dorada del desierto con bordes turquesa.',
    },
    oasis_cloak_twilight: {
      name: 'Capa Real Crepúsculo',
      description: 'Capa morada brillante cosida con estrellas de oro.',
    },
    oasis_hat_sun_turban: {
      name: 'Turbante Solar del Oasis',
      description: 'Turbante dorado con una joya turquesa luminosa.',
    },
    oasis_hat_explorer: {
      name: 'Gorro Explorador de Dunas',
      description: 'Sombrero viajero perfecto para cruzar la arena.',
    },
    oasis_aura_solar_prism: {
      name: 'Brillo Prisma Solar',
      description: 'Chispas rosas y doradas bailando sobre tu corona.',
    },
    oasis_theme_sanctuary: {
      name: 'Campamento Oasis Solar',
      description: '¡Decora tu Campamento con arenisca dorada y banderines rojos!',
    },
    oasis_treat_sun_compass: {
      name: 'Tónico Miel y Dátil',
      description: '¡Súper velocidad, Vista Linterna y +1 Corazón por 45s!',
    },
    oasis_firework_pack: {
      name: 'Fuegos del Festival Oasis',
      description: '¡Lanza 3 ráfagas de fuegos artificiales dorados al cielo!',
    },
    pippin_cloak_glacier: {
      name: 'Abrigo Glaciar Frostglen',
      description: 'Abrigo azul glacial muy calientito con bordes de nieve.',
    },
    pippin_hat_frost_beanie: {
      name: 'Gorro Pompón de Nieve',
      description: 'Gorro suave de invierno con pompón brillante de hielo.',
    },
    pippin_aura_aurora: {
      name: 'Brillo Aurora Menta',
      description: 'Chispas verde menta de aurora boreal sobre tu corona.',
    },
    pippin_theme_ice_palace: {
      name: 'Campamento Faroles de Hielo',
      description: '¡Decora tu Campamento con cristales y faroles helados!',
    },
    pippin_scoop_frostberry: {
      name: 'Helado Turbo de Bayas',
      description: '¡Cono triple de bayas para correr súper rápido 25s!',
    },
    pippin_scoop_cloud_mint: {
      name: 'Cono Salto Nube-Menta',
      description: '¡Cono de menta esponjosa para dar saltos gigantes 25s!',
    },
    boutique_acc_tiny_crown: {
      name: 'Mini Corona Solar',
      description: '¡Una coronita dorada con una gema azul para cualquier QQ!',
    },
    boutique_acc_wizard_hat: {
      name: 'Sombrero Mago Estelar',
      description: '¡Un sombrero puntiagudo con cinta dorada brillante!',
    },
    boutique_acc_leaf_beret: {
      name: 'Boina de Brote Verde',
      description: '¡Una linda boina verde con dos hojitas felices arriba!',
    },
    boutique_acc_winter_scarf: {
      name: 'Bufanda de Baya',
      description: '¡Una bufanda suave roja y crema con puntas alegres!',
    },
    boutique_acc_prism_charm: {
      name: 'Collar Estrella Prisma',
      description: '¡Un colgante brillante de cristal traído de la Gruta Prisma!',
    },
    sanctuary_theme_observatory: {
      name: 'Observatorio Art Déco',
      description: '¡Anillo azul noche, postes dorados y un astrolabio giratorio!',
    },
    sanctuary_theme_prism_geode: {
      name: 'Santuario Geoda Prisma',
      description: '¡Pilares de cristal morado y cian con fragmentos flotantes!',
    },
  },
  de: {
    oasis_cloak_sunspire: {
      name: 'Sonnenspitzen-Umhang',
      description: 'Warmer goldener Wüstenumhang mit Türkis-Rand.',
    },
    oasis_cloak_twilight: {
      name: 'Königlicher Sternen-Umhang',
      description: 'Funkelnder lila Umhang mit goldenen Sternen.',
    },
    oasis_hat_sun_turban: {
      name: 'Oasen-Sonnenturban',
      description: 'Goldener Wüstenturban mit leuchtendem Türkis-Juwel.',
    },
    oasis_hat_explorer: {
      name: 'Dünen-Entdeckerhut',
      description: 'Abenteurerhut gemacht für windige Sanddünen.',
    },
    oasis_aura_solar_prism: {
      name: 'Sonnenprisma-Kronenglanz',
      description: 'Rosa-goldene Funken tanzen rund um deine Krone.',
    },
    oasis_theme_sanctuary: {
      name: 'Sonnenoasen-Lagerstil',
      description: 'Schmückt dein Lager mit Sandstein & roten Wimpeln!',
    },
    oasis_treat_sun_compass: {
      name: 'Honigdattel-Sonnentrank',
      description: 'Super-Tempo, Laternenblick & +1 Herz für 45 Sekunden!',
    },
    oasis_firework_pack: {
      name: 'Oasen-Feuerwerkspaket',
      description: 'Zündet sofort 3 goldene Wüsten-Feuerwerke am Himmel!',
    },
    pippin_cloak_glacier: {
      name: 'Frostglen-Gletschermantel',
      description: 'Kuscheliger eisblauer Winterumhang mit Schneesaum.',
    },
    pippin_hat_frost_beanie: {
      name: 'Frostglen-Bommelmütze',
      description: 'Fluffige Wintermütze mit glitzerndem Schneebommel.',
    },
    pippin_aura_aurora: {
      name: 'Polarlicht-Minzglanz',
      description: 'Smagdgrüne Nordlicht-Funken schweben um deine Krone.',
    },
    pippin_theme_ice_palace: {
      name: 'Eislaternen-Lagerstil',
      description: 'Schmückt dein Lager mit glitzernden Kristall-Laternen!',
    },
    pippin_scoop_frostberry: {
      name: 'Frostbeeren-Turbo-Eis',
      description: 'Kühles Beeren-Hörnchen für 25s extra schnellen Sprint!',
    },
    pippin_scoop_cloud_mint: {
      name: 'Wolkenminz-Sprunghörnchen',
      description: 'Luftiges Schneeflocken-Eis für 25s federleichte Riesensprünge!',
    },
    boutique_acc_tiny_crown: {
      name: 'Kleine Sonnenkrone',
      description: 'Eine glänzende goldene Mini-Krone mit blauem Edelstein!',
    },
    boutique_acc_wizard_hat: {
      name: 'Sternen-Zauberhut',
      description: 'Ein spitzer Zauberhut mit funkelndem Goldband!',
    },
    boutique_acc_leaf_beret: {
      name: 'Blatt-Baskenmütze',
      description: 'Eine süße grüne Mütze mit kleinem fröhlichem Spross!',
    },
    boutique_acc_winter_scarf: {
      name: 'Kuschel-Beerenschal',
      description: 'Ein warmer rot-cremefarbener Schal mit niedlichen Enden!',
    },
    boutique_acc_prism_charm: {
      name: 'Prisma-Sternanhänger',
      description: 'Ein leuchtender Kristall-Anhänger aus der Prismengrotte!',
    },
    sanctuary_theme_observatory: {
      name: 'Art-Déco-Sternwarte',
      description: 'Nachtblauer Sternenring, Messingpfosten und drehbares Astrolabium!',
    },
    sanctuary_theme_prism_geode: {
      name: 'Prisma-Geoden-Lager',
      description: 'Leuchtende lila-türkise Kristallsäulen und schwebende Splitter!',
    },
  },
};

export function getLocalizedShopItemCopy(
  itemId: string,
  fallbackName: string,
  fallbackDescription: string,
  lang: Language,
): { name: string; description: string } {
  return (
    SHOP_ITEM_TRANSLATIONS[lang][itemId] ??
    SHOP_ITEM_TRANSLATIONS.en[itemId] ?? {
      name: fallbackName,
      description: fallbackDescription,
    }
  );
}

const COSMETIC_NAME_TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    cloak_meadow_sage: 'Meadow Sage',
    cloak_azure_starlight: 'Azure Starlight',
    cloak_sunspire_amber: 'Sunspire Amber',
    cloak_frostglen_glacier: 'Frostglen Glacier',
    cloak_royal_twilight: 'Royal Twilight',
    hat_lantern_crown: 'Lantern Crown',
    hat_starlight_crown: 'Starlight Crown',
    hat_sun_turban: 'Oasis Sun Turban',
    hat_frost_beanie: 'Frostglen Pom Beanie',
    hat_explorer_hood: 'Canyon Explorer Hood',
    aura_golden_hearth: 'Golden Hearth',
    aura_starlight_cyan: 'Starlight Cyan',
    aura_aurora_mint: 'Aurora Mint',
    aura_solar_prism: 'Solar Prism',
    acc_meadow_ribbon: 'Meadow Daisy Bow',
    acc_tiny_crown: 'Tiny Sun Crown',
    acc_wizard_hat: 'Starlight Wizard Hat',
    acc_leaf_beret: 'Sprout Leaf Beret',
    acc_winter_scarf: 'Cozy Berry Scarf',
    acc_prism_charm: 'Prism Star Charm',
  },
  es: {
    cloak_meadow_sage: 'Verde Pradera',
    cloak_azure_starlight: 'Azul Estelar',
    cloak_sunspire_amber: 'Ámbar Solar',
    cloak_frostglen_glacier: 'Glaciar Frostglen',
    cloak_royal_twilight: 'Crepúsculo Real',
    hat_lantern_crown: 'Corona Farol',
    hat_starlight_crown: 'Corona Estelar',
    hat_sun_turban: 'Turbante Solar',
    hat_frost_beanie: 'Gorro Pompón',
    hat_explorer_hood: 'Gorro Explorador',
    aura_golden_hearth: 'Hogar Dorado',
    aura_starlight_cyan: 'Cian Estelar',
    aura_aurora_mint: 'Aurora Menta',
    aura_solar_prism: 'Prisma Solar',
    acc_meadow_ribbon: 'Lazo Margarita',
    acc_tiny_crown: 'Mini Corona Solar',
    acc_wizard_hat: 'Sombrero Mago Estelar',
    acc_leaf_beret: 'Boina de Brote Verde',
    acc_winter_scarf: 'Bufanda de Baya',
    acc_prism_charm: 'Collar Estrella Prisma',
  },
  de: {
    cloak_meadow_sage: 'Wiesen-Salbei',
    cloak_azure_starlight: 'Sternen-Azur',
    cloak_sunspire_amber: 'Sonnen-Bernstein',
    cloak_frostglen_glacier: 'Gletscher-Blau',
    cloak_royal_twilight: 'Sternen-Purpur',
    hat_lantern_crown: 'Laternenkrone',
    hat_starlight_crown: 'Sternenkrone',
    hat_sun_turban: 'Sonnenturban',
    hat_frost_beanie: 'Bommelmütze',
    hat_explorer_hood: 'Entdeckerhut',
    aura_golden_hearth: 'Goldene Glut',
    aura_starlight_cyan: 'Sternen-Cyan',
    aura_aurora_mint: 'Polarlicht-Minze',
    aura_solar_prism: 'Sonnenprisma',
    acc_meadow_ribbon: 'Gänseblümchen-Schleife',
    acc_tiny_crown: 'Kleine Sonnenkrone',
    acc_wizard_hat: 'Sternen-Zauberhut',
    acc_leaf_beret: 'Blatt-Baskenmütze',
    acc_winter_scarf: 'Kuschel-Beerenschal',
    acc_prism_charm: 'Prisma-Sternanhänger',
  },
};

export function getLocalizedCosmeticName(
  cosmeticId: string,
  fallbackName: string,
  lang: Language,
): string {
  return (
    COSMETIC_NAME_TRANSLATIONS[lang][cosmeticId] ??
    COSMETIC_NAME_TRANSLATIONS.en[cosmeticId] ??
    fallbackName
  );
}

const SANCTUARY_THEME_TRANSLATIONS: Record<
  Language,
  Record<string, { name: string; description: string }>
> = {
  en: {
    default: {
      name: 'Classic Meadow Hearth',
      description: 'Warm lantern stones surrounded by sunlit valley clover.',
    },
    sunspire_oasis: {
      name: 'Sunspire Oasis Camp',
      description: 'Golden sandstone ring and glowing turquoise oasis lanterns.',
    },
    frostglen_ice: {
      name: 'Frostglen Ice-Lantern Camp',
      description: 'Glacier-cyan mosaic ring, frost bollards, and icicle trim.',
    },
    art_deco_observatory: {
      name: 'Art Deco Observatory',
      description: 'Midnight-blue star ring, brass bollards, and a spinning golden astrolabe.',
    },
    prism_geode: {
      name: 'Prism Geode Sanctuary',
      description: 'Glowing amethyst-cyan crystal pillars and floating prism shards.',
    },
  },
  es: {
    default: {
      name: 'Hogar de la Pradera',
      description: 'Piedras cálidas de farol rodeadas de tréboles soleados.',
    },
    sunspire_oasis: {
      name: 'Campamento Oasis Solar',
      description: 'Anillo dorado de arenisca y faroles turquesa del oasis.',
    },
    frostglen_ice: {
      name: 'Campamento Faroles de Hielo',
      description: 'Anillo cian glaciar, postes de escarcha y carámbanos.',
    },
    art_deco_observatory: {
      name: 'Observatorio Art Déco',
      description: 'Anillo azul noche, postes dorados y un astrolabio giratorio.',
    },
    prism_geode: {
      name: 'Santuario Geoda Prisma',
      description: 'Pilares de cristal morado y cian con fragmentos flotantes.',
    },
  },
  de: {
    default: {
      name: 'Klassische Wiesen-Glut',
      description: 'Warme Laternensteine inmitten von sonnigem Talklee.',
    },
    sunspire_oasis: {
      name: 'Sonnen-Oasen-Lager',
      description: 'Goldener Sandsteinring und leuchtende türkise Oasen-Laternen.',
    },
    frostglen_ice: {
      name: 'Eislaternen-Lager',
      description: 'Eisblauer Mosaikring, Frostpfosten und glitzernde Eiszapfen.',
    },
    art_deco_observatory: {
      name: 'Art-Déco-Sternwarte',
      description: 'Nachtblauer Sternenring, Messingpfosten und drehbares Astrolabium.',
    },
    prism_geode: {
      name: 'Prisma-Geoden-Lager',
      description: 'Leuchtende lila-türkise Kristallsäulen und schwebende Splitter.',
    },
  },
};

export function getLocalizedSanctuaryThemeCopy(
  themeId: string | null,
  fallbackName: string,
  fallbackDescription: string,
  lang: Language,
): { name: string; description: string } {
  const key = themeId ?? 'default';
  return (
    SANCTUARY_THEME_TRANSLATIONS[lang][key] ??
    SANCTUARY_THEME_TRANSLATIONS.en[key] ?? {
      name: fallbackName,
      description: fallbackDescription,
    }
  );
}

const DAILY_BOUNTY_TRANSLATIONS: Record<
  Language,
  Record<DailyBountyKind, { title: string; hint: (target: number) => string }>
> = {
  en: {
    perform_emote: {
      title: 'Say Hello!',
      hint: () => 'Wave, cheer, or dance anywhere in QQ Land (Z / X / C).',
    },
    gather_supplies: {
      title: 'Helpful Gatherer',
      hint: (n) => `Pick up ${n} Wood or Stone bundles around the valley.`,
    },
    befriend_qqs: {
      title: 'New Best Friends',
      hint: (n) => `Find and befriend ${n} QQs on your adventure.`,
    },
    secure_qqs: {
      title: 'Cozy Campfire',
      hint: (n) => `Bring ${n} QQs safely home to the Sanctuary Campfire.`,
    },
    use_abilities: {
      title: 'QQ Teamwork',
      hint: (n) => `Use your QQ companion powers ${n} times (1 / 2 / 3).`,
    },
    bounce_mushrooms: {
      title: 'Mushroom Hopper',
      hint: (n) => `Bounce on giant springy mushrooms ${n} times.`,
    },
    visit_cavern: {
      title: 'Secret Explorer',
      hint: () => 'Step through the glowing waterfall portal into Prism Grotto.',
    },
    catch_salmon: {
      title: 'River Fisher',
      hint: () => 'Scoop up the Silver King Salmon swimming in Crystal Creek.',
    },
  },
  es: {
    perform_emote: {
      title: '¡Di Hola!',
      hint: () => 'Saluda, celebra o baila en QQ Land (Z / X / C).',
    },
    gather_supplies: {
      title: 'Buen Recolector',
      hint: (n) => `Recoge ${n} piezas de Madera o Piedra por el valle.`,
    },
    befriend_qqs: {
      title: 'Nuevos Amigos',
      hint: (n) => `Encuentra y hazte amigo de ${n} QQs en tu aventura.`,
    },
    secure_qqs: {
      title: 'Fogata Segura',
      hint: (n) => `Lleva ${n} QQs a salvo hasta la fogata del Santuario.`,
    },
    use_abilities: {
      title: 'Equipo QQ',
      hint: (n) => `Usa los poderes de tus QQs ${n} veces (1 / 2 / 3).`,
    },
    bounce_mushrooms: {
      title: 'Saltarín de Hongos',
      hint: (n) => `Rebota en hongos gigantes saltarines ${n} veces.`,
    },
    visit_cavern: {
      title: 'Explorador Secreto',
      hint: () => 'Entra por el portal brillante de la cascada a la Gruta Prisma.',
    },
    catch_salmon: {
      title: 'Pescador del Río',
      hint: () => 'Atrapa el Salmón Rey Plateado en el Arroyo Cristal.',
    },
  },
  de: {
    perform_emote: {
      title: 'Sag Hallo!',
      hint: () => 'Winke, juble oder tanze irgendwo in QQ Land (Z / X / C).',
    },
    gather_supplies: {
      title: 'Fleißiger Sammler',
      hint: (n) => `Sammle ${n} Holz oder Steine im ganzen Tal ein.`,
    },
    befriend_qqs: {
      title: 'Neue Freunde',
      hint: (n) => `Finde und befreunde dich mit ${n} QQs.`,
    },
    secure_qqs: {
      title: 'Sicheres Lager',
      hint: (n) => `Bringe ${n} QQs sicher zum Lagerfeuer im Heiligtum.`,
    },
    use_abilities: {
      title: 'QQ-Teamwork',
      hint: (n) => `Nutze die Kräfte deiner QQs ${n}-mal (1 / 2 / 3).`,
    },
    bounce_mushrooms: {
      title: 'Pilz-Hüpfer',
      hint: (n) => `Hüpfe ${n}-mal auf den riesigen Hüpfpilzen.`,
    },
    visit_cavern: {
      title: 'Geheim-Entdecker',
      hint: () => 'Geh durch das Wasserfall-Portal in die Prismengrotte.',
    },
    catch_salmon: {
      title: 'Fluss-Angler',
      hint: () => 'Fange den Silber-Königslachs im Kristallbach.',
    },
  },
};

export function getLocalizedBountyCopy(
  kind: DailyBountyKind,
  target: number,
  lang: Language,
): { title: string; hint: string } {
  const entry = DAILY_BOUNTY_TRANSLATIONS[lang][kind] ?? DAILY_BOUNTY_TRANSLATIONS.en[kind];
  return { title: entry.title, hint: entry.hint(target) };
}

const GLB_TARGET_LABELS: Record<Language, Record<string, string>> = {
  en: {
    guardian_p1: 'Guardian (Player 1)',
    bandit_qq: 'Bandit Thief QQ',
    sanctuary_rewards: 'Sanctuary & Themes',
    bandit_hideout: 'Bandit Hideout & Jail',
    prism_grotto: 'Prism Grotto Cavern',
    secret_cavern_qqs: 'Secret Cavern QQs (3)',
    otter_cottage: 'Otter Family Cottage',
    waterfall_cove: 'Rainbow Waterfall Cove',
    frostglen_biome: 'Frostglen Snowfields',
    sunspire_biome: 'Sunspire Dunes & Oasis',
  },
  es: {
    guardian_p1: 'Guardián (Jugador 1)',
    bandit_qq: 'QQ Bandido Ladrón',
    sanctuary_rewards: 'Santuario y Temas',
    bandit_hideout: 'Guarida del Bandido',
    prism_grotto: 'Cueva Gruta Prisma',
    secret_cavern_qqs: 'QQs Secretos de Cueva (3)',
    otter_cottage: 'Cabaña de las Nutrias',
    waterfall_cove: 'Cascada Arcoíris',
    frostglen_biome: 'Campos Nevados Frostglen',
    sunspire_biome: 'Dunas Sunspire y Oasis',
  },
  de: {
    guardian_p1: 'Wächter (Spieler 1)',
    bandit_qq: 'Banditen-QQ',
    sanctuary_rewards: 'Heiligtum & Stile',
    bandit_hideout: 'Banditenversteck & Käfig',
    prism_grotto: 'Prismengrotte (Höhle)',
    secret_cavern_qqs: 'Geheime Höhlen-QQs (3)',
    otter_cottage: 'Otter-Häuschen',
    waterfall_cove: 'Regenbogen-Wasserfall',
    frostglen_biome: 'Frostglen-Schneefelder',
    sunspire_biome: 'Sunspire-Dünen & Oase',
  },
};

export function getLocalizedGlbTargetLabel(
  targetId: string,
  fallback: string,
  lang: Language,
): string {
  return GLB_TARGET_LABELS[lang][targetId] ?? GLB_TARGET_LABELS.en[targetId] ?? fallback;
}

export function getLocalizedEmoteLabel(emoteId: GuardianEmoteId, lang: Language): string {
  const ui = UI_STRINGS[lang];
  if (emoteId === 'wave') return ui.emoteWave;
  if (emoteId === 'cheer') return ui.emoteCheer;
  return ui.emoteDance;
}

export function getLocalizedDivinePassive(
  kind: DivinePassiveKind,
  lang: Language,
): { name: string; description: string } {
  return DIVINE_PASSIVE_LABELS[lang][kind];
}

export function getLocalizedDanceLabel(
  style: PartyDanceStyle,
  archetype: QQArchetype,
  lang: Language,
): string {
  if (archetype === 'qq_octopus') return DANCE_LABELS[lang].octopus;
  if (archetype === 'qq_koala') return DANCE_LABELS[lang].koala;
  if (archetype === 'qq_polar_bear') return DANCE_LABELS[lang].polar_bear;
  if (archetype === 'qq_snake') return DANCE_LABELS[lang].snake;
  if (archetype === 'qq_crystal_bat') return DANCE_LABELS[lang].crystal_bat;
  if (archetype === 'qq_glow_gecko') return DANCE_LABELS[lang].glow_gecko;
  if (archetype === 'qq_amethyst_pangolin') return DANCE_LABELS[lang].amethyst_pangolin;
  return DANCE_LABELS[lang][style];
}

export function getLocalizedIceCreamFlavor(flavorIndex: number, lang: Language): string {
  const list = ICE_CREAM_FLAVORS[lang];
  const idx = ((Math.floor(flavorIndex) % list.length) + list.length) % list.length;
  return list[idx];
}

export function getLocalizedFieldShrine(
  kind: FieldShrineKind,
  lang: Language,
): { name: string; actionLabel: string; readyHint: string } {
  return FIELD_SHRINE_TRANSLATIONS[lang][kind];
}

export function getLocalizedFieldShrineBanner(
  kind: FieldShrineKind,
  grantedResource: 'wood' | 'stone' | null,
  healed: boolean,
  lang: Language,
): string {
  const resWord =
    grantedResource === 'stone'
      ? UI_STRINGS[lang].stoneShort
      : UI_STRINGS[lang].woodShort;
  if (lang === 'es') {
    if (kind === 'supply_hearth')
      return `¡Altar de Provisiones! +1 ${resWord} · Energía al 100% · 10s Velocidad`;
    if (kind === 'chime_arch')
      return '¡Arco de Campanas! Luciérnagas guían al QQ más cercano · 12s Luz';
    return healed
      ? '¡Fuente Curativa! +1 Corazón · Energía al 100% · 12s Escudo Mágico'
      : '¡Fuente Curativa! Energía al 100% · 12s Escudo Mágico';
  }
  if (lang === 'de') {
    if (kind === 'supply_hearth')
      return `Vorrats-Schrein! +1 ${resWord} · Volle Energie · 10s Tempo`;
    if (kind === 'chime_arch')
      return 'Flüster-Klangbogen! Glühwürmchen zeigen das nächste QQ · 12s Licht';
    return healed
      ? 'Moos-Heilquelle! +1 Herz · Volle Energie · 12s Zauberschild'
      : 'Moos-Heilquelle! Volle Energie · 12s Zauberschild';
  }
  if (kind === 'supply_hearth')
    return `Keeper's Supply Shrine! +1 ${resWord} · Full Energy · 10s Speed`;
  if (kind === 'chime_arch')
    return 'Whispering Chime Arch! Fireflies point to the nearest QQ · 12s Sight';
  return healed
    ? 'Mossy Healing Spring! +1 Heart · Full Energy · 12s Magic Shield'
    : 'Mossy Healing Spring! Full Energy · 12s Magic Shield';
}

export function getLocalizedCottageCopy(
  cottageId: CottageId,
  lang: Language,
): LocalizedCottageCopy {
  return COTTAGE_TRANSLATIONS[lang][cottageId];
}

export function getLocalizedWaystoneName(eventId: string, lang: Language): string {
  const map: Record<Language, Record<string, string>> = {
    en: {
      waystone_meadow: 'Waystone of First Echoes',
      waystone_mushroom: 'Sporekeeper Monolith',
      waystone_ruins: 'Sun-Dial Obelisk',
      waystone_crystal: 'Moonlit Shrine Tablet',
    },
    es: {
      waystone_meadow: 'Piedra de los Primeros Ecos',
      waystone_mushroom: 'Monolito de los Hongos',
      waystone_ruins: 'Obelisco Solar',
      waystone_crystal: 'Tabla del Santuario Lunar',
    },
    de: {
      waystone_meadow: 'Wegstein der Ersten Echos',
      waystone_mushroom: 'Pilzhüter-Monolith',
      waystone_ruins: 'Sonnenuhr-Obelisk',
      waystone_crystal: 'Mondschrein-Tafel',
    },
  };
  return map[lang][eventId] ?? map.en[eventId] ?? eventId;
}

/**
 * Computes a short, kid-friendly hiding clue for any QQ dynamically in the chosen language
 * so switching language mid-game updates EVERY clue in the Almanac immediately!
 */
export function getLocalizedQQRiddle(qq: QQCreature, lang: Language): string {
  const name = qq.name;
  const arch = qq.dna.archetype;

  if (lang === 'en') {
    return qq.riddle;
  }

  if (lang === 'es') {
    if (arch === 'hero_otter') {
      return `¡${name} la Nutria Héroe se esconde detrás de un arbusto de bayas al sur del Campamento! Puede congelar al Bandido.`;
    }
    if (arch === 'qq_red_panda') {
      return `¡Rebota por los hongos rosas gigantes del oeste para encontrar a ${name} el Panda Rojo arriba del todo!`;
    }
    if (arch === 'qq_puffer') {
      return `¡Mira detrás de un arbusto de bayas en la orilla este del Arroyo Cristal para encontrar a ${name} el Pez Globo!`;
    }
    if (arch === 'qq_crocodile') {
      return `¡Cruza el Arroyo Cristal hacia la orilla suroeste! ${name} el Cocodrilo se esconde detrás de un arbusto junto al agua.`;
    }
    if (arch === 'qq_octopus') {
      return `¡Sigue el Arroyo Cristal hacia la Cascada Arcoíris al oeste! ${name} el Pulpo se esconde detrás de un arbusto.`;
    }
    if (arch === 'qq_axolotl') {
      return `¡Visita la Cascada Arcoíris al oeste! ${name} el Ajolote se esconde detrás de un arbusto junto al agua.`;
    }
    if (arch === 'qq_koala') {
      return `¡Ve al oeste hacia el Bosque de Hongos! ${name} el Koala duerme detrás de un arbusto cerca de los primeros árboles.`;
    }
    if (arch === 'qq_cat') {
      return `¡Ve al este a la entrada de las Ruinas Antiguas! ${name} el Gato se asoma detrás de un pilar de piedra.`;
    }
    if (arch === 'qq_polar_bear') {
      return `¡Ve al noroeste a la nieve de Frostglen! Busca a ${name} el Oso Polar cerca del lago helado y la Heladería del Pingüino.`;
    }
    if (arch === 'qq_snake') {
      return `¡Viaja al lejano este a las Dunas Solares! ${name} la Serpiente espera junto a un pilar antiguo cerca del Oasis y el Bazar del Escorpión.`;
    }
    if (arch === 'star_fawn' && qq.rarity === 'legendary') {
      return `¡Mira bien alto al este de las Ruinas Antiguas para encontrar a ${name}, el Reno con cola de fuego!`;
    }
    const prep =
      qq.hidePlacement === 'underneath'
        ? 'debajo de un'
        : qq.hidePlacement === 'behind'
          ? 'detrás de un'
          : 'arriba de un';
    const prop = PROP_LABELS.es[qq.propKind];
    const zone = ZONE_SHORT_LABELS.es[qq.zone];
    if (qq.rarity === 'divine') {
      return `¡Un QQ Divino brillante espera ${prep} ${prop} en ${zone}! Escucha la campanita de ${name}.`;
    }
    return `¡Mira ${prep} ${prop} en ${zone}! Escucha la campanita de ${name}.`;
  }

  // German ('de')
  if (arch === 'hero_otter') {
    return `${name} der Helden-Otter versteckt sich hinter einem Beerenbusch am Südrand des Lagers! Er kann den Banditen einfrieren.`;
  }
  if (arch === 'qq_red_panda') {
    return `Hüpfe über die riesigen rosa Pilze im Westen, um ${name} den Roten Panda ganz oben zu finden!`;
  }
  if (arch === 'qq_puffer') {
    return `Schau hinter einen Beerenbusch am sonnigen Ostufer des Kristallbachs für ${name} den Kugelfisch!`;
  }
  if (arch === 'qq_crocodile') {
    return `Überquere den Kristallbach ans Südwestufer! ${name} das Krokodil versteckt sich hinter einem Busch am Wasser.`;
  }
  if (arch === 'qq_octopus') {
    return `Folge dem Kristallbach nach Westen zum Regenbogen-Wasserfall! ${name} der Oktopus versteckt sich hinter einem Busch.`;
  }
  if (arch === 'qq_axolotl') {
    return `Besuche den Regenbogen-Wasserfall im Westen! ${name} der Axolotl versteckt sich hinter einem Busch am Becken.`;
  }
  if (arch === 'qq_koala') {
    return `Geh nach Westen in den Pilzwald! ${name} der Koala schläft hinter einem Beerenbusch am Waldrand.`;
  }
  if (arch === 'qq_cat') {
    return `Geh nach Osten zum Eingang der Ruinenstufen! ${name} die Katze lugt hinter einer hohen Steinsäule hervor.`;
  }
  if (arch === 'qq_polar_bear') {
    return `Geh nach Nordwesten ins verschneite Frostglen! Suche ${name} den Eisbären beim Eissee und dem Pinguin-Eisstand.`;
  }
  if (arch === 'qq_snake') {
    return `Wandere weit nach Osten in die Sonnenspitzen-Dünen! ${name} die Schlange wartet an einer Säule nahe der Oase und dem Skorpion-Basar.`;
  }
  if (arch === 'star_fawn' && qq.rarity === 'legendary') {
    return `Schau weit im Osten der Ruinenstufen nach oben für ${name} — das Rentier mit dem Feuerschweif!`;
  }
  const prep =
    qq.hidePlacement === 'underneath'
      ? 'unter einem'
      : qq.hidePlacement === 'behind'
        ? 'hinter einem'
        : 'oben auf einem';
  const prop = PROP_LABELS.de[qq.propKind];
  const zone = ZONE_SHORT_LABELS.de[qq.zone];
  if (qq.rarity === 'divine') {
    return `Ein leuchtendes Göttliches QQ wartet ${prep} ${prop} bei ${zone}! Hör auf ${name}s helles Klingeln.`;
  }
  return `Schau ${prep} ${prop} bei ${zone}! Hör auf ${name}s Klingeln.`;
}

/**
 * Translates any active NarrativeEvent (milestone or waystone modal) on the fly
 * while preserving exact choice IDs, resonance keys, gains, and effects!
 */
export function localizeNarrativeEvent(event: NarrativeEvent, lang: Language): NarrativeEvent {
  if (lang === 'en') return event;

  const choiceMap: Record<Language, Record<string, { label: string; detail: string }>> = {
    en: {},
    es: {
      first_harmony: { label: 'Escuchar en silencio a la pradera', detail: '+2 Armonía · Abre una pista de QQ Raro' },
      first_curiosity: { label: 'Mirar las runas antiguas', detail: '+2 Curiosidad · Mayor alcance de búsqueda' },
      first_valor: { label: 'Avanzar con valentía hacia el bosque', detail: '+2 Valor · Te da velocidad extra' },
      four_coax: { label: 'Cantar una canción suave a las colinas', detail: '+2 Armonía · Acerca a QQs tímidos' },
      four_clue: { label: 'Anotar escondites en tu álbum', detail: '+2 Curiosidad · Abre dos pistas nuevas' },
      four_ward: { label: 'Pedir un escudo de rocío mágico', detail: '+2 Valor · Cura Corazones y da Escudo' },
      eight_heal: { label: 'Descansar junto al agua', detail: '+2 Armonía · Todos los Corazones y aura' },
      eight_sense: { label: 'Escuchar el sonido del QQ Divino', detail: '+2 Curiosidad · Abre pistas Legendarias y Divinas' },
      eight_blessing: { label: 'Activar la Bendición del Campamento', detail: 'Velocidad + Escudo + Vista Linterna' },
      ws_meadow_1: { label: 'Limpiar el musgo suavemente', detail: '+1 Armonía · Cura tus Corazones' },
      ws_meadow_2: { label: 'Copiar el mapa en tu mochila', detail: '+1 Curiosidad · Abre una pista de QQ' },
      ws_mush_1: { label: 'Tararear una melodía tranquila', detail: '+2 Armonía · Calma a los QQs cercanos' },
      ws_mush_2: { label: 'Juntar rocío protector', detail: '+2 Valor · Te da Escudo Mágico' },
      ws_ruins_1: { label: 'Observar el ritmo del vapor', detail: '+2 Curiosidad · Mayor alcance de pistas' },
      ws_ruins_2: { label: 'Tomar el viento en tus botas', detail: '+2 Valor · Velocidad y escudo' },
      ws_crys_1: { label: 'Aceptar la Bendición Lunar', detail: '+2 Resonancia · Corazones, Escudo y Luz' },
      ws_crys_2: { label: 'Mirar las pistas que faltan', detail: '+2 Curiosidad · Abre las pistas restantes' },
    },
    de: {
      first_harmony: { label: 'Leise der Wiese lauschen', detail: '+2 Harmonie · Öffnet einen Hinweis für ein Seltenes QQ' },
      first_curiosity: { label: 'Die alten Steinrunen ansehen', detail: '+2 Neugier · Größere Such-Reichweite' },
      first_valor: { label: 'Mutig in Richtung Wald losziehen', detail: '+2 Mut · Gibt dir extra Tempo' },
      four_coax: { label: 'Ein sanftes Lied für die Hügel singen', detail: '+2 Harmonie · Lockt scheue QQs an' },
      four_clue: { label: 'Verstecke in deinem Buch markieren', detail: '+2 Neugier · Öffnet zwei neue Hinweise' },
      four_ward: { label: 'Um einen magischen Tauschild bitten', detail: '+2 Mut · Heilt Herzen & gibt Schild' },
      eight_heal: { label: 'Am Wasser kurz ausruhen', detail: '+2 Harmonie · Volle Herzen & sanfte Aura' },
      eight_sense: { label: 'Auf den Klang des Göttlichen QQ hören', detail: '+2 Neugier · Öffnet Legendäre & Göttliche Hinweise' },
      eight_blessing: { label: 'Lager-Segen erwecken', detail: 'Tempo + Schild + Laternenblick' },
      ws_meadow_1: { label: 'Das Moos vorsichtig abwischen', detail: '+1 Harmonie · Heilt alle Herzen' },
      ws_meadow_2: { label: 'Die Karte ins Buch abzeichnen', detail: '+1 Neugier · Öffnet einen QQ-Hinweis' },
      ws_mush_1: { label: 'Eine ruhige Melodie summen', detail: '+2 Harmonie · Beruhigt scheue QQs' },
      ws_mush_2: { label: 'Schutztau gegen Sporen sammeln', detail: '+2 Mut · Gibt dir einen Zauberschild' },
      ws_ruins_1: { label: 'Den Dampf genau beobachten', detail: '+2 Neugier · Größere Such-Reichweite' },
      ws_ruins_2: { label: 'Den Wind in deine Stiefel lenken', detail: '+2 Mut · Tempo und Schild' },
      ws_crys_1: { label: 'Den Mondschrein-Segen annehmen', detail: '+2 Resonanz · Volle Herzen, Schild & Licht' },
      ws_crys_2: { label: 'Die letzten Hinweise ansehen', detail: '+2 Neugier · Öffnet die übrigen Hinweise' },
    },
  };

  const eventMap: Record<Language, Record<string, { title: string; speaker: string; body: string }>> = {
    en: {},
    es: {
      milestone_first_qq: {
        title: 'El Campamento Despierta',
        speaker: 'Eco del Arco de Faroles',
        body: '¡Tu primer QQ ya es tu amigo! Polvo dorado cae del Arco de Faroles y te pregunta cómo quieres explorar QQ Land.',
      },
      milestone_four_qq: {
        title: 'Susurros del Valle',
        speaker: 'Polilla de Luz',
        body: 'Una brillante polilla se posa en tu hombro. ¡Ya encontraste varios QQs! ¿Cómo buscarás a los más raros?',
      },
      milestone_eight_qq: {
        title: 'La Canción del Arroyo Cristal',
        speaker: 'Voz del Santuario Lunar',
        body: 'El valle entero brilla contigo. ¡Un QQ Divino ha despertado sobre el altar de cristal al sur!',
      },
      waystone_meadow: {
        title: 'Piedra de los Primeros Ecos',
        speaker: 'Grabado en el Musgo',
        body: 'Un mensaje tallado en la piedra dice: "Mira debajo de troncos, detrás de arbustos y arriba de los arcos. ¡Cada QQ te ayuda a encontrar otro!"',
      },
      waystone_mushroom: {
        title: 'Monolito de los Hongos',
        speaker: 'Hongo Brillante',
        body: 'Chispas suaves flotan junto a esta piedra. Debajo de los hongos gigantes se esconden QQs curiosos.',
      },
      waystone_ruins: {
        title: 'Obelisco Solar',
        speaker: 'Recuerdo de las Ruinas',
        body: 'Sale vapor tibio entre las piedras antiguas. Arriba de los arcos, los QQs más ágiles miran el valle.',
      },
      waystone_crystal: {
        title: 'Tabla del Santuario Lunar',
        speaker: 'Guardián Estelar',
        body: 'Los cristales suenan como campanitas. Más allá del río descansa el brillante QQ Divino.',
      },
    },
    de: {
      milestone_first_qq: {
        title: 'Das Lager erwacht',
        speaker: 'Echo des Laternenbogens',
        body: 'Dein erstes QQ ist jetzt dein Freund! Goldener Staub rieselt vom Bogen und fragt, wie du QQ Land erkunden willst.',
      },
      milestone_four_qq: {
        title: 'Flüstern aus dem Tal',
        speaker: 'Laternen-Falter',
        body: 'Ein silberner Falter landet auf deiner Schulter. Du hast schon tolle QQs gefunden! Wie suchst du die seltensten?',
      },
      milestone_eight_qq: {
        title: 'Das Lied vom Kristallbach',
        speaker: 'Stimme des Mondschreins',
        body: 'Das ganze Tal leuchtet für dich! Ein Göttliches QQ erwacht auf dem Kristallaltar weit im Süden.',
      },
      waystone_meadow: {
        title: 'Wegstein der Ersten Echos',
        speaker: 'Moos-Inschrift',
        body: 'Auf dem Stein steht: „Schau unter hohle Stämme, hinter Beerenbüsche und auf Steinbögen. Jedes QQ hilft dir beim Suchen!“',
      },
      waystone_mushroom: {
        title: 'Pilzhüter-Monolith',
        speaker: 'Leucht-Myzel',
        body: 'Leuchtende Sporen schweben um diesen Stein. Unter den riesigen Pilzen blinzeln kleine, scheue QQs.',
      },
      waystone_ruins: {
        title: 'Sonnenuhr-Obelisk',
        speaker: 'Ruinen-Erinnerung',
        body: 'Warmer Dampf zischt zwischen den alten Stufen. Hoch oben auf den Bögen beobachten seltene QQs das Tal.',
      },
      waystone_crystal: {
        title: 'Mondschrein-Tafel',
        speaker: 'Sternen-Hüter',
        body: 'Die Kristalle klingen wie kleine Glocken. Hinter dem Bach wartet das strahlende Göttliche QQ.',
      },
    },
  };

  const evTrans = eventMap[lang][event.id];
  return {
    ...event,
    title: evTrans?.title ?? event.title,
    speaker: evTrans?.speaker ?? event.speaker,
    body: evTrans?.body ?? event.body,
    choices: event.choices.map((c) => {
      const ct = choiceMap[lang][c.id];
      return ct ? { ...c, label: ct.label, detail: ct.detail } : c;
    }),
  };
}

export function getLocalizedNarrativeRewardBanner(
  effect: NarrativeEvent['choices'][number]['effect'],
  unlockedCount: number,
  lang: Language,
): string {
  if (lang === 'es') {
    switch (effect) {
      case 'reveal_rare_clue':
        return unlockedCount > 0
          ? `¡Abriste ${unlockedCount} pista${unlockedCount > 1 ? 's' : ''} nueva${unlockedCount > 1 ? 's' : ''} en tu Álbum!`
          : '¡Tu Álbum ya tiene todas las pistas abiertas!';
      case 'heal_full':
        return '¡Todos tus Corazones están llenos otra vez!';
      case 'boost_ability_range':
        return '¡Tu alcance de búsqueda aumentó para siempre!';
      case 'grant_shield':
        return '¡Escudo Mágico activado (+1 Corazón)!';
      case 'speed_blessing':
        return '¡La brisa del prado te hace correr súper rápido!';
      case 'coax_legendary':
        return '¡Tu canto calma a los QQs Raros y Legendarios!';
      case 'divine_blessing':
        return '¡Bendición del Campamento: Corazones llenos, Escudo, Luz y Velocidad!';
      default:
        return 'Tu elección brilla por todo QQ Land.';
    }
  }
  if (lang === 'de') {
    switch (effect) {
      case 'reveal_rare_clue':
        return unlockedCount > 0
          ? `${unlockedCount} neue${unlockedCount > 1 ? ' Hinweise' : 'n Hinweis'} in deinem Buch geöffnet!`
          : 'Alle übrigen Hinweise sind schon in deinem Buch!';
      case 'heal_full':
        return 'Alle deine Herzen sind wieder voll!';
      case 'boost_ability_range':
        return 'Deine Such-Reichweite wurde dauerhaft vergrößert!';
      case 'grant_shield':
        return 'Zauberschild aktiv (+1 Herz)!';
      case 'speed_blessing':
        return 'Der Wiesenwind macht dich superschnell!';
      case 'coax_legendary':
        return 'Deine Harmonie beruhigt scheue Seltene & Legendäre QQs!';
      case 'divine_blessing':
        return 'Lager-Segen aktiv: Volle Herzen, Schild, Licht & Tempo!';
      default:
        return 'Deine Wahl hallt sanft durch QQ Land.';
    }
  }
  switch (effect) {
    case 'reveal_rare_clue':
      return unlockedCount > 0
        ? `Unlocked ${unlockedCount} new clue${unlockedCount > 1 ? 's' : ''} in your Almanac!`
        : 'Your Almanac already has every remaining clue open!';
    case 'heal_full':
      return 'All your Hearts are refilled!';
    case 'boost_ability_range':
      return 'Your QQ search range got bigger forever!';
    case 'grant_shield':
      return 'Magic Shield active (+1 Heart)!';
    case 'speed_blessing':
      return 'Meadow breeze makes you run super fast!';
    case 'coax_legendary':
      return 'Harmony aura calms shy Rare & Legendary QQs!';
    case 'divine_blessing':
      return 'Camp Blessing active: Full Hearts, Shield, Sight & Speed!';
    default:
      return 'Your choice shines softly across QQ Land.';
  }
}

export function getLocalizedTrophyBadge(
  badgeId: TrophyBadgeId,
  lang: Language,
): { name: string; description: string } {
  const map: Record<Language, Record<TrophyBadgeId, { name: string; description: string }>> = {
    en: {
      first_friend: {
        name: 'First QQ Friend',
        description: 'Befriend your very first wild QQ in any valley.',
      },
      shiny_spotter: {
        name: 'Shiny Spotter',
        description: 'Find a Divine QQ gleaming with a rare shiny finish.',
      },
      prism_master: {
        name: 'Prism Master',
        description: 'Collect all 5 shiny Divine finishes across your runs.',
      },
      species_master: {
        name: 'Species Master',
        description: 'Discover all 20 unique QQ species across QQ Land & Prism Grotto.',
      },
      grotto_explorer: {
        name: 'Prism Grotto Explorer',
        description: 'Find all 3 secret Rare & Legendary QQs behind the Rainbow Waterfall.',
      },
      valley_champion: {
        name: 'Valley Champion',
        description: 'Reunite every QQ and launch a Grand Sanctuary Party.',
      },
      speed_keeper: {
        name: 'Speed Keeper',
        description: 'Complete a valley run in 8 minutes or less.',
      },
    },
    es: {
      first_friend: {
        name: 'Primer Amigo QQ',
        description: 'Hazte amigo de tu primer QQ salvaje en cualquier mundo.',
      },
      shiny_spotter: {
        name: 'Cazador de Brillos',
        description: 'Encuentra un QQ Divino con un acabado brillante especial.',
      },
      prism_master: {
        name: 'Maestro del Prisma',
        description: 'Descubre los 5 brillos Divinos en tus aventuras.',
      },
      species_master: {
        name: 'Maestro de Especies',
        description: 'Descubre las 20 especies únicas de QQ en QQ Land y la Gruta Prisma.',
      },
      grotto_explorer: {
        name: 'Explorador de la Gruta',
        description: 'Encuentra los 3 QQs secretos detrás de la Cascada del Arcoíris.',
      },
      valley_champion: {
        name: 'Campeón del Valle',
        description: 'Reúne a todos los QQs y celebra la Gran Fiesta.',
      },
      speed_keeper: {
        name: 'Guardián Veloz',
        description: 'Completa una aventura en 8 minutos o menos.',
      },
    },
    de: {
      first_friend: {
        name: 'Erster QQ-Freund',
        description: 'Freunde dich mit deinem allerersten wilden QQ an.',
      },
      shiny_spotter: {
        name: 'Glanz-Entdecker',
        description: 'Finde ein Göttliches QQ mit seltener Glanzfarbe.',
      },
      prism_master: {
        name: 'Prisma-Meister',
        description: 'Sammle alle 5 göttlichen Glanzfarben über deine Welten.',
      },
      species_master: {
        name: 'Arten-Meister',
        description: 'Entdecke alle 20 einzigartigen QQ-Arten in QQ Land & der Prismagrotte.',
      },
      grotto_explorer: {
        name: 'Grotten-Entdecker',
        description: 'Finde alle 3 geheimen QQs hinter dem Regenbogen-Wasserfall.',
      },
      valley_champion: {
        name: 'Tal-Champion',
        description: 'Bringe alle QQs zusammen und starte die Große Party.',
      },
      speed_keeper: {
        name: 'Blitz-Hüter',
        description: 'Schaffe ein komplettes Abenteuer in höchstens 8 Minuten.',
      },
    },
  };
  return map[lang][badgeId];
}
