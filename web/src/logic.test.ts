import { expect, test } from 'vitest';
import type { Match } from './api';
import { unread } from './chat';
import { isLive, stillOn } from './live';
import { age, dayName, left, time } from './format';

test('danish time and countdown', () => {
  const now = new Date('2026-12-29T22:30:00Z');
  expect(time('2026-12-30T12:30:00Z').replace(':', '.')).toBe('13.30');
  expect(dayName('2026-12-30T12:30:00Z', now)).toBe('I morgen');
  expect(dayName('2027-01-01T12:30:00Z', now)).toMatch(/^Fredag (den )?1\. januar$/);
  expect(left('2026-12-30T12:30:00Z', now)).toBe('14 t. 0 min.');
  expect(left('2026-12-29T22:00:00Z', now)).toBeNull();
  expect(age('1970-12-22', now)).toBe(56);
});
test('a guess is out when the expected loser has won too many sets', () => {
  const m = { a: 'a', b: 'b', setsA: 2, setsB: 1, sets: [], done: false, started: false } as unknown as Match;
  expect(stillOn(m, { winner: 'a', loserSets: 1 })).toBe(true);
  expect(stillOn(m, { winner: 'a', loserSets: 0 })).toBe(false);
  expect(stillOn(m, { winner: 'b', loserSets: 1 })).toBe(false);
  expect(isLive(m)).toBe(true);
  expect(isLive({ ...m, setsA: 0, setsB: 0 })).toBe(false);
  expect(isLive({ ...m, setsA: 0, setsB: 0, started: true })).toBe(true);
});
test('only the others\' messages since last time are new', () => {
  const c = (by: string, at: string) => ({ id: at, matchId: null, by, text: 'x', at });
  const list = [c('Bo', '2026-12-29T20:00:00.123+00:00'), c('Anna', '2026-12-29T20:01:00+00:00'), c('Bo', '2026-12-29T20:02:00+00:00')];
  expect(unread(list, 'Anna', '')).toBe(2);
  expect(unread(list, 'Anna', list[0].at)).toBe(1);
  expect(unread(list, 'Anna', list[2].at)).toBe(0);
});
