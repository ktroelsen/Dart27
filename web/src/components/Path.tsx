import type { Match, State } from '../api';
import { dec, lastName, nameOf, playerOf, ROUNDS } from '../format';
import { useGame } from '../state';

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
type Line = { key: string; round: string; against: string; won: boolean; score: string; avg: number | null };

export function pathOf(s: State, id: string): Line[] {
  const name = playerOf(s, id)?.player.name ?? '';
  const early = s.played.filter((p) => fold(p.a) === fold(name) || fold(p.b) === fold(name)).map((p) => {
    const a = fold(p.a) === fold(name);
    return { key: String(p.no), round: `${p.round}. runde`, against: a ? p.b : p.a, won: a === p.setsA > p.setsB, score: a ? `${p.setsA}–${p.setsB}` : `${p.setsB}–${p.setsA}`, avg: a ? p.avgA : p.avgB };
  });
  const late = s.matches.filter((m: Match) => m.done && (m.a === id || m.b === id)).map((m) => {
    const a = m.a === id;
    return { key: m.id, round: ROUNDS[m.round], against: nameOf(s, a ? m.b : m.a), won: a === m.setsA > m.setsB, score: a ? `${m.setsA}–${m.setsB}` : `${m.setsB}–${m.setsA}`, avg: a ? m.avgA : m.avgB };
  });
  return [...early, ...late];
}

/** The player's matches in this tournament, with averages. */
export default function Path({ id, title }: { id: string; title?: boolean }) {
  const s = useGame();
  const lines = pathOf(s, id);
  const avgs = lines.flatMap((l) => (l.avg ? [l.avg] : []));
  return (
    <div className="card p-4">
      <p className="mb-3 flex justify-between gap-2"><span className="font-bold">{title ? lastName(nameOf(s, id)) : 'Vejen hertil'}</span>
        {avgs.length > 0 && <span className="text-sm text-muted num">snit {dec(Math.round((avgs.reduce((x, y) => x + y, 0) / avgs.length) * 100) / 100)}</span>}</p>
      <ul className="space-y-2 text-sm">
        {lines.map((l) => (
          <li key={l.key} className="grid grid-cols-[1fr_auto_3.5rem] items-baseline gap-2">
            <span className="min-w-0"><span className="block truncate font-semibold">{l.against}</span><span className="text-xs text-muted">{l.round}</span></span>
            <span className={`font-bold num ${l.won ? '' : 'text-danger'}`}>{l.score}</span>
            <span className="text-right text-muted num">{l.avg ? dec(l.avg) : '–'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
