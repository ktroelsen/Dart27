import { expect, test } from 'vitest';
import type { Match } from './api';
import { next, options, pick, possible } from './bracket';
import { unread } from './chat';
import { isLive, stillOn } from './live';
import { age, dayName, left, time } from './format';

test('the bracket: who meets whom', () => {
  expect(next('r16-3')).toEqual({ id: 'qf-2', side: 'a' });
  expect(next('qf-4')).toEqual({ id: 'sf-2', side: 'b' });
  expect(next('sf-1')).toEqual({ id: 'f-1', side: 'a' });
  expect(next('f-1')).toBeNull();
});
test('changing a pick removes the old winner further on, and only him', () => {
  const before = { 'r16-1': 'a', 'r16-2': 'c', 'qf-1': 'a', 'sf-1': 'a', 'f-1': 'z' };
  expect(pick(before, 'r16-1', 'b')).toEqual({ 'r16-1': 'b', 'r16-2': 'c', 'f-1': 'z' });
  expect(pick(before, 'r16-2', 'd')).toEqual({ ...before, 'r16-2': 'd' });
});
test('a real winner beats the pick', () => {
  const m = (id: string, x: Partial<Match> = {}) => ({ id, a: null, b: null, canA: [], canB: [], done: false, setsA: 0, setsB: 0, ...x }) as unknown as Match;
  const all = [m('r16-1', { a: 'a', b: 'b', done: true, setsA: 1, setsB: 4 }), m('r16-2', { a: 'c', b: 'd' }), m('qf-1')];
  expect(options(all[2], all, { 'r16-1': 'a', 'r16-2': 'c' })).toEqual([['b'], ['c']]);
});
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
test('a player who is out disappears from the picks all the way up', () => {
  const m = (id: string, round: string, x: Partial<Match> = {}) => ({ id, round, a: null, b: null, canA: [], canB: [], done: false, setsA: 0, setsB: 0, ...x }) as unknown as Match;
  const all = [m('r16-1', 'R16', { a: 'a', b: 'b', done: true, setsA: 4, setsB: 1 }), m('r16-2', 'R16', { b: 'd', canA: ['c'], a: 'c' }), m('qf-1', 'QF')];
  expect(possible(all, { 'r16-1': 'b', 'r16-2': 'd', 'qf-1': 'b' })).toEqual({ 'r16-1': 'a', 'r16-2': 'd' });
  expect(possible(all, { 'r16-2': 'gone', 'qf-1': 'a' })).toEqual({ 'r16-1': 'a', 'qf-1': 'a' });
});
