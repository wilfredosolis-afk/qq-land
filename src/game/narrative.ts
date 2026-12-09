import type { NarrativeChoice, NarrativeEvent, ResonanceKey, ResonanceStats } from './types';

export function getDominantResonance(r: ResonanceStats): ResonanceKey {
  if (r.curiosity >= r.harmony && r.curiosity >= r.valor && r.curiosity > 0) return 'curiosity';
  if (r.valor >= r.harmony && r.valor >= r.curiosity && r.valor > 0) return 'valor';
  return 'harmony';
}

export function getKeeperTitle(r: ResonanceStats): string {
  const dom = getDominantResonance(r);
  const total = r.harmony + r.curiosity + r.valor;
  if (total === 0) return 'Wandering Seeker';
  if (dom === 'harmony') return 'Whisperer of Harmony';
  if (dom === 'curiosity') return 'Archivist of Wonders';
  return 'Guardian of Valor';
}

export function buildAdaptiveNarrativeEvent(
  eventId: string,
  resonance: ResonanceStats,
  collectedCount: number,
  chosenHistory: readonly string[],
): NarrativeEvent | null {
  const dom = getDominantResonance(resonance);

  if (eventId === 'milestone_first_qq') {
    return {
      id: eventId,
      title: 'The Sanctuary Awakens',
      speaker: 'Echo of the Lantern Arch',
      triggerSource: 'milestone',
      body: 'As your first QQ nestles warmly beside you, golden dust drifts from the central Lantern Arch. Its lantern-flame murmurs a question to every new Keeper who walks QQ Land.',
      choices: [
        {
          id: 'first_harmony',
          label: 'Listen quietly to the meadow',
          detail: '+2 Harmony · Unlocks a Rare QQ riddle clue',
          resonance: 'harmony',
          resonanceGain: 2,
          effect: 'reveal_rare_clue',
        },
        {
          id: 'first_curiosity',
          label: 'Trace the ancient stone runes',
          detail: '+2 Curiosity · Boosts Companion Seeker range',
          resonance: 'curiosity',
          resonanceGain: 2,
          effect: 'boost_ability_range',
        },
        {
          id: 'first_valor',
          label: 'Stride boldly toward the wild groves',
          detail: '+2 Valor · Grants a Swift Paws blessing',
          resonance: 'valor',
          resonanceGain: 2,
          effect: 'speed_blessing',
        },
      ],
    };
  }

  if (eventId === 'milestone_four_qq') {
    const intro =
      dom === 'harmony'
        ? 'Your gentle pace has calmed the shy creatures of the valley. A silvery moth lands on your shoulder, carrying a message from the Whispering Grove.'
        : dom === 'curiosity'
          ? 'Your keen eye for hidden patterns has stirred the forgotten shrines. Faint lantern-lines shimmer briefly across the hillsides.'
          : 'Your fearless steps through steam and spore have earned the respect of the elder creatures watching from the high stone arches.';

    return {
      id: eventId,
      title: 'Whispers Beyond the Clearing',
      speaker: 'Elder Lantern Moth',
      triggerSource: 'milestone',
      body: `${intro} With ${collectedCount} QQs in your satchel, how will you pursue the rarer spirits?`,
      choices: [
        {
          id: 'four_coax',
          label: 'Sing a soft lullaby to the hills',
          detail: '+2 Harmony · Coaxes shy Rare & Legendary QQs',
          resonance: 'harmony',
          resonanceGain: 2,
          effect: 'coax_legendary',
        },
        {
          id: 'four_clue',
          label: 'Chart the hidden perches in your journal',
          detail: '+2 Curiosity · Reveals two unfound QQ riddles',
          resonance: 'curiosity',
          resonanceGain: 2,
          effect: 'reveal_rare_clue',
        },
        {
          id: 'four_ward',
          label: 'Call upon the dew to armor your stride',
          detail: '+2 Valor · Restores Hearts & grants Aegis Dew',
          resonance: 'valor',
          resonanceGain: 2,
          effect: 'grant_shield',
        },
      ],
    };
  }

  if (eventId === 'milestone_eight_qq') {
    const remembered = chosenHistory.includes('first_harmony')
      ? 'Remembering how gently you listened at the Arch, the Moonlit Shrine opens its inner song to you.'
      : chosenHistory.includes('first_curiosity')
        ? 'Because you studied the Arch runes earlier, the hidden constellations above Crystal Creek align clearly.'
        : 'Your bold stride from the very first moment sends warm ripples across Crystal Creek.';

    const choices: NarrativeChoice[] = [
      {
        id: 'eight_heal',
        label: 'Rest beside the spring and share nectar',
        detail: '+2 Harmony · Full Vitality restore & Harmony aura',
        resonance: 'harmony',
        resonanceGain: 2,
        effect: 'heal_full',
      },
      {
        id: 'eight_sense',
        label: 'Attune your companions to the Divine chime',
        detail: '+2 Curiosity · Reveals Divine & Legendary clues',
        resonance: 'curiosity',
        resonanceGain: 2,
        effect: 'reveal_rare_clue',
      },
    ];

    if (resonance.valor >= 2 || resonance.harmony >= 2 || resonance.curiosity >= 2) {
      choices.push({
        id: 'eight_blessing',
        label: `Invoke ${dom === 'harmony' ? 'Harmony' : dom === 'curiosity' ? 'Curiosity' : 'Valor'} Resonance`,
        detail: 'Unlocks Sanctuary Blessing (Speed + Shield + Sight)',
        resonance: dom,
        resonanceGain: 3,
        effect: 'divine_blessing',
      });
    }

    return {
      id: eventId,
      title: 'The Song of Crystal Creek',
      speaker: 'Voice of the Moonlit Shrine',
      triggerSource: 'milestone',
      body: `${remembered} The Divine QQ now stirs atop the southern crystal altar.`,
      choices,
    };
  }

  // Ancient Waystone Encounters
  if (eventId === 'waystone_meadow') {
    return {
      id: eventId,
      title: 'Waystone of First Echoes',
      speaker: 'Moss-Bound Carving',
      triggerSource: 'waystone',
      body: 'Warm sunlight pools on an etched limestone pillar: "Look beneath hollow logs, peek behind flowering brush, and leap atop carved arches. Every QQ lends its gift to find another."',
      choices: [
        {
          id: 'ws_meadow_1',
          label: 'Brush the moss softly from the inscription',
          detail: '+1 Harmony · Restores Hearts',
          resonance: 'harmony',
          resonanceGain: 1,
          effect: 'heal_full',
        },
        {
          id: 'ws_meadow_2',
          label: 'Sketch the map markings into your satchel',
          detail: '+1 Curiosity · Reveals a hidden QQ clue',
          resonance: 'curiosity',
          resonanceGain: 1,
          effect: 'reveal_rare_clue',
        },
      ],
    };
  }

  if (eventId === 'waystone_mushroom') {
    return {
      id: eventId,
      title: 'Sporekeeper Monolith',
      speaker: 'Luminous Mycelium',
      triggerSource: 'waystone',
      body: 'Bioluminescent spores drift around this leaning stone. Beneath the giant caps, small eyes blink whenever the spore blooms fall silent.',
      choices: [
        {
          id: 'ws_mush_1',
          label: 'Offer a calming hum to the grove',
          detail: '+2 Harmony · Coaxes nearby shy QQs',
          resonance: 'harmony',
          resonanceGain: 2,
          effect: 'coax_legendary',
        },
        {
          id: 'ws_mush_2',
          label: 'Gather dew to ward against spore clouds',
          detail: '+2 Valor · Grants Aegis Dew shield',
          resonance: 'valor',
          resonanceGain: 2,
          effect: 'grant_shield',
        },
      ],
    };
  }

  if (eventId === 'waystone_ruins') {
    return {
      id: eventId,
      title: 'Sun-Dial Obelisk',
      speaker: 'Sunken Ruin Memory',
      triggerSource: 'waystone',
      body: 'Steam hisses from ancient fissures between the terraces. High atop the weathered arches, winged and antlered QQs watch travelers test their footing.',
      choices: [
        {
          id: 'ws_ruins_1',
          label: 'Time the geyser rhythm carefully',
          detail: '+2 Curiosity · Boosts companion pulse range',
          resonance: 'curiosity',
          resonanceGain: 2,
          effect: 'boost_ability_range',
        },
        {
          id: 'ws_ruins_2',
          label: 'Channel the canyon wind into your boots',
          detail: '+2 Valor · Grants swift stride & shield',
          resonance: 'valor',
          resonanceGain: 2,
          effect: 'speed_blessing',
        },
      ],
    };
  }

  if (eventId === 'waystone_crystal') {
    return {
      id: eventId,
      title: 'Moonlit Shrine Tablet',
      speaker: 'Astral Keeper',
      triggerSource: 'waystone',
      body:
        dom === 'harmony'
          ? 'The crystal rings softly in tune with your gentle spirit. Beyond the resonant arcs rests the Divine QQ.'
          : dom === 'curiosity'
            ? 'Your gathered riddles glow across the tablet face, illuminating the final ascent to the Divine QQ.'
            : 'Crackling light bows before your steady courage, clearing your path toward the Moonlit Altar.',
      choices: [
        {
          id: 'ws_crys_1',
          label: 'Accept the Moonlit Sanctuary Blessing',
          detail: '+2 Resonance · Full Vitality, Shield & Sight',
          resonance: dom,
          resonanceGain: 2,
          effect: 'divine_blessing',
        },
        {
          id: 'ws_crys_2',
          label: 'Focus on the remaining hidden riddles',
          detail: '+2 Curiosity · Unlocks remaining QQ clues',
          resonance: 'curiosity',
          resonanceGain: 2,
          effect: 'reveal_rare_clue',
        },
      ],
    };
  }

  return null;
}
