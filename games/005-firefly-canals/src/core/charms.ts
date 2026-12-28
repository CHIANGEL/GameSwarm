import type { BridgeDef, CharmDef, CharmId, ScoreBeat } from './types';

export const MAX_CHARMS = 4;
export const CHARMS: Record<CharmId, CharmDef> = {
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
  const twin = bridge.op === 'mul' && !hasMultiplied && charms.includes('twin_windmill');
  const value = bridge.value + (twin ? 1 : 0);
  const label = twin ? `×${value}` : bridge.label;
  const echo = ordinal % 4 === 0 && charms.includes('echo_bell');
  for (let i = 0; i < (echo ? 2 : 1); i++) {
    switch (bridge.op) {
      case 'add': scoreAfter += value; break;
      case 'sub': scoreAfter = Math.max(0, scoreAfter - value); break;
      case 'mul': scoreAfter *= value; break;
      case 'div': scoreAfter = Math.floor(scoreAfter / value); break;
    }
    record(label, i === 1 ? 'echo_bell' : twin ? 'twin_windmill' : undefined);
  }
  if (ordinal === 1) bonus('golden_oar', 2);
  if (bridge.op === 'add') {
    bonus('firefly_jar', 1);
    if (previousWasAdd) bonus('clover_compass', 3);
  }
  if (ordinal === totalEdges) bonus('rainbow_lantern', 3);
  const deltaLabel = breakdown.map(beat => beat.label).join('');
  return { scoreAfter, deltaLabel, triggeredCharms, breakdown };
}
