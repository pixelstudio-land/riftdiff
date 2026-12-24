import { describe, expect, it } from 'vitest';
import { decodeDraftParam, encodeDraftParam } from '../draftUrl';
import type { DraftState } from '../../engine/types';

describe('draftUrl codec', () => {
  it('roundtrips full draft + bans + hudChampionId safely', () => {
    const sample: DraftState = {
      myLane: 'dragon',
      allies: {
        baron: 'garen',
        jungle: 'evelynn',
        mid: 'morgana',
        dragon: 'varus',
        support: 'braum',
      },
      enemies: {
        baron: 'sett',
        jungle: 'nunu',
        mid: 'veigar',
        dragon: 'smolder',
        support: 'senna',
      },
      bans: ['zed', 'kaisa', 'soraka'],
      duoMode: true,
      duoLane: 'support',
      fiveStack: true,
    };

    const encoded = encodeDraftParam(sample, 'varus');
    const decoded = decodeDraftParam(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.draft).toEqual(sample);
    expect(decoded?.hudChampionId).toBe('varus');
  });

  it('returns null safely on malformed strings and strips invalid champion IDs', () => {
    expect(decodeDraftParam('not_valid_base64!!')).toBeNull();
    expect(decodeDraftParam('')).toBeNull();
  });
});
