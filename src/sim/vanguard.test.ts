/** Characterization tests (intake:testing-features): engagement and wounds of melee vanguard in `vanguard.ts`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from './events';
import { createState } from './state';
import { engagedVanguard, hurtVanguard, placeVanguard } from './vanguard';
import { spawnOrc } from './step';
import { VANGUARD } from '../data/balance';

const SEED = 89;

describe('engagedVanguard', () => {
  it('null with no vanguard; the vanguard within the orc radius plus engageRange otherwise', () => {
    const s = createState(SEED), o = spawnOrc(s, 'grunt', 300)!;
    expect(engagedVanguard(s, o)).toBe(null);
    const v = placeVanguard(s, 'spear')!;
    o.x = v.x + o.r + VANGUARD.engageRange + 1; o.y = v.y; expect(engagedVanguard(s, o)).toBe(null);
    o.x = v.x + o.r + VANGUARD.engageRange - 1; expect(engagedVanguard(s, o)).toBe(v);
  });
});

describe('hurtVanguard', () => {
  it('a wound pushes vanguardHit and leaves it standing', () => {
    const s = createState(SEED), ev = new EventBus(), v = placeVanguard(s, 'spear', true)!, hp = v.hp;
    hurtVanguard(s, ev, v, 1);
    expect(v.hp).toBe(hp - 1); expect(v.live).toBe(true); expect(ev.drain().map((e) => e.t)).toEqual(['vanguardHit']);
  });
  it('a line vanguard that falls queues its respawn timer; a Standing Orders one does not', () => {
    const s = createState(SEED), ev = new EventBus();
    const line = placeVanguard(s, 'spear', true)!, extra = placeVanguard(s, 'spear', false)!;
    hurtVanguard(s, ev, line, 1e9); hurtVanguard(s, ev, extra, 1e9);
    expect(s.vans.count).toBe(0);
    expect(s.vanRespawn).toEqual([VANGUARD.respawn * s.stats.vanRespawn]);
    expect(ev.drain().filter((e) => e.t === 'vanguardFell').length).toBe(2);
  });
  it('the pool caps placed vanguard at VANGUARD.poolCap', () => {
    const s = createState(SEED);
    for (let i = 0; i < VANGUARD.poolCap; i++) expect(placeVanguard(s, 'spear')).not.toBe(null);
    expect(placeVanguard(s, 'spear')).toBe(null);
  });
});
