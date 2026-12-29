import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose, merge, prompt } from './predict.mjs';

const m = { id: 'r16-4', a: 'andrew-gilding', b: 'martin-schindler', nameA: 'Andrew Gilding', nameB: 'Martin Schindler', firstTo: 4, locked: false };
const old = { id: 'r16-1', nameA: 'X', nameB: 'Y', setsA: 4, setsB: 1, locked: true, needsStats: true };
const empty = { predictions: {}, stats: {} };
const good = { winA: 0.3, setsA: 2, setsB: 4, expected180: 14, most180: 'B', high: 120, nineChance: 0.02, summary: 'Ok', reasons: ['a', 7], sources: [{ title: 'x', url: 'javascript:alert(1)' }, { title: 'y', url: 'https://y.dk' }], extra: 1 };

test('the asked match, else the next one', () => {
  assert.equal(choose([old, m], '').id, 'r16-4');
  assert.equal(choose([old, m], 'r16-1').id, 'r16-1');
  assert.throws(() => choose([old], ''));
  assert.throws(() => choose([m], 'qf-1; rm -rf'));
});
test('only known, sane fields get through', () => {
  const p = merge(empty, { prediction: good }, { match: m, stats: [] }, 'now').predictions['r16-4'];
  assert.deepEqual([p.a, p.at, p.reasons, p.sources.length, 'extra' in p], ['andrew-gilding', 'now', ['a'], 1, false]);
  for (const bad of [{ winA: 62 }, { setsB: 3 }, { high: 200 }, { most180: 'C' }]) {
    assert.throws(() => merge(empty, { prediction: { ...good, ...bad } }, { match: m, stats: [] }, 'now'));
  }
});
test('statistics: unknown stays unknown, and never erases a known number', () => {
  const a = { predictions: {}, stats: { 'r16-1': { t180A: 5, t180B: null, high: null, nineDarter: false } } };
  const s = merge(a, { stats: { 'r16-1': { t180A: null, t180B: 7, high: null, nineDarter: null }, 'qf-1': { high: 3 } } }, { match: old, stats: [old] }, 'now').stats;
  assert.deepEqual([s['r16-1'].t180A, s['r16-1'].t180B, s['r16-1'].nineDarter, s['qf-1']], [5, 7, false, undefined]);
});
test('a match that has begun is only asked about its statistics', () => {
  assert.ok(!prompt(old, [old]).includes('"prediction"'));
  assert.ok(prompt(m, []).includes('Martin Schindler'));
});
