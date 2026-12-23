import { describe, expect, it } from 'vitest';
import { CAR_MODELS } from '../life/TrafficSim';
import { DEFAULT_LOOK, isLookId, LOOK_IDS, LOOKS, TOWN_LOOK } from './looks';
import { MODELS } from './models';

describe('looks', () => {
  it('players start on the classic look', () => {
    expect(DEFAULT_LOOK).toBe('classic');
  });

  it('every look has every model and one file per traffic model', () => {
    expect(Object.keys(LOOKS).sort()).toEqual([...LOOK_IDS].sort());
    for (const id of LOOK_IDS) expect(LOOKS[id].id).toBe(id);
    for (const look of [...Object.values(LOOKS), TOWN_LOOK]) {
      expect(Object.keys(look.models).sort(), look.id).toEqual(Object.keys(MODELS).sort());
      expect(look.cars.urls, look.id).toHaveLength(CAR_MODELS);
    }
  });

  it('validates ids', () => {
    for (const id of LOOK_IDS) expect(isLookId(id)).toBe(true);
    for (const bad of ['toy', 'Town', '', null, undefined, 1, {}]) expect(isLookId(bad)).toBe(false);
  });
});
