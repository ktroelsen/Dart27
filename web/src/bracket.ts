import type { Match } from './api';

/** The match a winner goes on to, and on which side: r16-3 → qf-2 side a. null after the final. */
export function next(id: string): { id: string; side: 'a' | 'b' } | null {
  const [round, n] = id.split('-');
  const i = Number(n) - 1;
  const to = { r16: 'qf', qf: 'sf', sf: 'f' }[round];
  return to ? { id: `${to}-${Math.floor(i / 2) + 1}`, side: i % 2 === 0 ? 'a' : 'b' } : null;
}
export function feeders(id: string): [string, string] | null {
  const [round, n] = id.split('-');
  const i = Number(n);
  const from = { qf: 'r16', sf: 'qf', f: 'sf' }[round];
  return from ? [`${from}-${2 * i - 1}`, `${from}-${2 * i}`] : null;
}

/** Who can be chosen on each side of a match, given real winners and the picks before it. */
export function options(m: Match, matches: Match[], picks: Record<string, string>): [string[], string[]] {
  const f = feeders(m.id);
  if (!f) return [m.a ? [m.a] : m.canA, m.b ? [m.b] : m.canB];
  return f.map((id) => {
    const from = matches.find((x) => x.id === id)!;
    const w = from.done ? (from.setsA > from.setsB ? from.a : from.b) : picks[id];
    return w ? [w] : [];
  }) as [string[], string[]];
}

/** Chooses a winner and removes the picks after it that no longer can happen. */
export function pick(picks: Record<string, string>, id: string, player: string): Record<string, string> {
  const out = { ...picks };
  const old = out[id];
  out[id] = player;
  if (old && old !== player) for (let n = next(id); n; n = next(n.id)) if (out[n.id] === old) delete out[n.id];
  return out;
}

/** The picks that can still come true: real winners take their place, and players who are out are gone all the way up. */
export function possible(matches: Match[], picks: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const round of ['R16', 'QF', 'SF', 'F']) {
    for (const m of matches.filter((x) => x.round === round)) {
      const p = m.done ? (m.setsA > m.setsB ? m.a : m.b) : picks[m.id];
      if (p && (m.done || options(m, matches, out).flat().includes(p))) out[m.id] = p;
    }
  }
  return out;
}
