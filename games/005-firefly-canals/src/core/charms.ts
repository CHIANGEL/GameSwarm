import type { BridgeDef, CharmDef, CharmId, ScoreBeat } from './types';

export const MAX_CHARMS = 4;
// A restored victory still displays the rules that earned its score.
export const LEGACY_CHARMS: Record<CharmId, CharmDef> = {
  golden_oar: {
    id: 'golden_oar', name: 'Golden Oar', badge: '1st +2',
    example: 'ANY 1ST BRIDGE: +2',
    shortEffect: '+2 after the first bridge', accentColor: '#FFD166',
  },
  echo_bell: {
    id: 'echo_bell', name: 'Echo Bell', badge: '4th 2×',
    example: 'EVERY 4TH: ×3→×3×3',
    shortEffect: 'Repeat every fourth bridge', accentColor: '#FB923C',
  },
  firefly_jar: {
    id: 'firefly_jar', name: 'Firefly Jar', badge: '+N → +1',
    example: 'ALL +: 3 +4 (+1) = 8',
    shortEffect: '+1 per additive bridge', accentColor: '#FDE047',
  },
  rainbow_lantern: {
    id: 'rainbow_lantern', name: 'Rainbow Lantern', badge: '★ +2/+3',
    example: '2→4 START · +3 END',
    shortEffect: '+2 at launch, +3 at the finish', accentColor: '#EC4899',
  },
  twin_windmill: {
    id: 'twin_windmill', name: 'Twin Windmill', badge: '1st ×+1',
    example: '1ST × BRIDGE: 3×2 → 3×3=9',
    shortEffect: 'Raise the first multiplier by 1', accentColor: '#C084FC',
  },
  clover_compass: {
    id: 'clover_compass', name: 'Clover Compass', badge: '++ → +3',
    example: 'EACH ++: +3 (+++ = +6)',
    shortEffect: '+3 for consecutive additions', accentColor: '#4ADE80',
  },
};

export const CHARMS: Record<CharmId, CharmDef> = {
  golden_oar: {
    ...LEGACY_CHARMS.golden_oar, badge: '1st +1',
    example: 'ANY 1ST BRIDGE: +1',
    shortEffect: '+1 after the first bridge',
  },
  echo_bell: {
    ...LEGACY_CHARMS.echo_bell, badge: '4th 2×',
    example: '4TH ONLY: ×3→×3×3',
    shortEffect: 'Repeat only the fourth bridge',
  },
  firefly_jar: {
    ...LEGACY_CHARMS.firefly_jar, badge: 'PRE × +1',
    example: 'BEFORE 1ST ×: +4→+5',
    shortEffect: '+1 per + bridge before the first ×',
  },
  rainbow_lantern: {
    ...LEGACY_CHARMS.rainbow_lantern, badge: '★ +1/+2',
    example: '2→3 START · +2 END',
    shortEffect: '+1 at launch, +2 at the finish',
  },
  twin_windmill: {
    ...LEGACY_CHARMS.twin_windmill, badge: '5+ ×+1',
    example: '1ST × ON STEP 5+: ×2→×3',
    shortEffect: 'Raise the first × by 1 if saved until step 5 or later',
  },
  clover_compass: {
    ...LEGACY_CHARMS.clover_compass, badge: '++ → +1',
    example: 'EACH ++: +1 (+++ = +2)',
    shortEffect: '+1 for consecutive additions',
  },
};

export function rollCharmChoices(equipped: CharmId[], seed: number): CharmId[] {
  const pool = Object.values(CHARMS).map(c => c.id).filter(id => !equipped.includes(id));
  // Shuffle a fresh pool so retrying a milestone always deals the same choices.
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function initialScore(baseScore: number, charms: CharmId[], legacyCharms = false): number {
  return charms.includes('rainbow_lantern') ? baseScore + (legacyCharms ? 2 : 1) : baseScore;
}

export function twinArmed(stepIndex: number, hasMultiplied: boolean, legacyCharms = false): boolean {
  return !hasMultiplied && (legacyCharms || stepIndex >= 4);
}

interface BridgeStep {
  bridge: BridgeDef;
  scoreBefore: number;
  /** Number of crossings already completed, starting at zero. */
  stepIndex: number;
  totalEdges: number;
  charms: CharmId[];
  legacyCharms?: boolean;
  hasMultiplied: boolean;
  previousWasAdd: boolean;
}

export function evaluateBridgeStep({
  bridge, scoreBefore, stepIndex, totalEdges, charms, hasMultiplied, previousWasAdd, legacyCharms = false,
}: BridgeStep) {
  const triggeredCharms: CharmId[] = [];
  const breakdown: ScoreBeat[] = [];
  const ordinal = stepIndex + 1;
  let scoreAfter = scoreBefore;
  function record(label: string, charmId?: CharmId) {
    if (charmId) triggeredCharms.push(charmId);
    breakdown.push(charmId ? { label, scoreAfter, charmId } : { label, scoreAfter });
  }
  function bonus(charm: CharmId, amount: number) {
    if (!charms.includes(charm)) return;
    scoreAfter += amount;
    record('+' + amount, charm);
  }

  // Echo repeats the resolved operation. Bonuses for crossing a bridge apply once.
  const twin = bridge.op === 'mul' && charms.includes('twin_windmill') &&
    twinArmed(stepIndex, hasMultiplied, legacyCharms);
  const value = bridge.value + (twin ? 1 : 0);
  const label = twin ? `×${value}` : bridge.label;
  const echo = (legacyCharms ? ordinal % 4 === 0 : ordinal === 4) && charms.includes('echo_bell');
  for (let i = 0; i < (echo ? 2 : 1); i++) {
    switch (bridge.op) {
      case 'add': scoreAfter += value; break;
      case 'sub': scoreAfter = Math.max(0, scoreAfter - value); break;
      case 'mul': scoreAfter *= value; break;
      case 'div': scoreAfter = Math.floor(scoreAfter / value); break;
    }
    record(label, i === 1 ? 'echo_bell' : twin ? 'twin_windmill' : undefined);
  }
  if (ordinal === 1) bonus('golden_oar', legacyCharms ? 2 : 1);
  if (bridge.op === 'add') {
    if (legacyCharms || !hasMultiplied) bonus('firefly_jar', 1);
    if (previousWasAdd) bonus('clover_compass', legacyCharms ? 3 : 1);
  }
  if (ordinal === totalEdges) bonus('rainbow_lantern', legacyCharms ? 3 : 2);
  const deltaLabel = breakdown.map(beat => beat.label).join('');
  return { scoreAfter, deltaLabel, triggeredCharms, breakdown };
}
