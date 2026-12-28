import type { BridgeDef, CharmDef, CharmId } from './types';

export const MAX_CHARMS = 4;
export const CHARMS: Record<CharmId, CharmDef> = {
  golden_oar: {
    id: 'golden_oar', name: 'Golden Oar', badge: '1st +2',
    shortEffect: '+2 after the first bridge', accentColor: '#FFD166',
  },
  echo_bell: {
    id: 'echo_bell', name: 'Echo Bell', badge: '4th 2×',
    shortEffect: 'Repeat every fourth bridge', accentColor: '#FB923C',
  },
  firefly_jar: {
    id: 'firefly_jar', name: 'Firefly Jar', badge: '+N → +1',
    shortEffect: '+1 per additive bridge', accentColor: '#FDE047',
  },
  rainbow_lantern: {
    id: 'rainbow_lantern', name: 'Rainbow Lantern', badge: '★ +2/+3',
    shortEffect: '+2 at launch, +3 at the finish', accentColor: '#EC4899',
  },
  twin_windmill: {
    id: 'twin_windmill', name: 'Twin Windmill', badge: '1st ×+1',
    shortEffect: 'Raise the first multiplier by 1', accentColor: '#C084FC',
  },
  clover_compass: {
    id: 'clover_compass', name: 'Clover Compass', badge: '++ → +3',
    shortEffect: '+3 for consecutive additions', accentColor: '#4ADE80',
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

export function initialScore(baseScore: number, charms: CharmId[]): number {
  return baseScore + (charms.includes('rainbow_lantern') ? 2 : 0);
}

interface BridgeStep {
  bridge: BridgeDef;
  scoreBefore: number;
  /** Number of crossings already completed, starting at zero. */
  stepIndex: number;
  totalEdges: number;
  charms: CharmId[];
  hasMultiplied: boolean;
  previousWasAdd: boolean;
}

export function evaluateBridgeStep({
  bridge, scoreBefore, stepIndex, totalEdges, charms, hasMultiplied, previousWasAdd,
}: BridgeStep) {
  const triggeredCharms: CharmId[] = [];
  const ordinal = stepIndex + 1;
  let value = bridge.value;
  if (bridge.op === 'mul' && !hasMultiplied && charms.includes('twin_windmill')) {
    value++;
    triggeredCharms.push('twin_windmill');
  }

  // Echo repeats the resolved operation. Bonuses for crossing a bridge apply once.
  const echo = ordinal % 4 === 0 && charms.includes('echo_bell');
  if (echo) triggeredCharms.push('echo_bell');
  let scoreAfter = scoreBefore;
  for (let i = 0; i < (echo ? 2 : 1); i++) {
    switch (bridge.op) {
      case 'add': scoreAfter += value; break;
      case 'sub': scoreAfter -= value; break;
      case 'mul': scoreAfter *= value; break;
    }
  }
  if (ordinal === 1 && charms.includes('golden_oar')) {
    scoreAfter += 2;
    triggeredCharms.push('golden_oar');
  }
  if (bridge.op === 'add' && charms.includes('firefly_jar')) {
    scoreAfter++;
    triggeredCharms.push('firefly_jar');
  }
  if (bridge.op === 'add' && previousWasAdd && charms.includes('clover_compass')) {
    scoreAfter += 3;
    triggeredCharms.push('clover_compass');
  }
  if (ordinal === totalEdges && charms.includes('rainbow_lantern')) {
    scoreAfter += 3;
    triggeredCharms.push('rainbow_lantern');
  }
  const label = bridge.op === 'mul' ? `×${value}` : bridge.label;
  const deltaLabel = triggeredCharms.length ? label + '⚡' : label;
  return { scoreAfter, deltaLabel, triggeredCharms };
}
