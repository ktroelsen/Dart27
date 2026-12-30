import type { Guess, Match } from '../api';
import { useAuth } from '../auth';
import { dec, lastName, nameOf } from '../format';
import { stillOn } from '../live';
import { useGame } from '../state';

const byName = (x: Guess, y: Guess) => x.by.localeCompare(y.by, 'da');

/** Everyone's guesses on one match side by side: who believes in whom, then the other bets. */
export default function Overview({ m }: { m: Match }) {
  const s = useGame();
  const { user } = useAuth();
  const mine = (g: Guess) => (g.by === user?.name ? 'font-extrabold text-accent' : 'font-semibold');
  if (m.guesses.length === 0) return <p className="card p-5 text-sm text-muted">Ingen nåede at gætte på kampen.</p>;
  const a = lastName(nameOf(s, m.a)), b = lastName(nameOf(s, m.b));
  const cell = (text: string, points?: number) => <td className={`px-1 py-2.5 ${points ? 'font-bold text-accent' : ''}`}>{text}{points ? <span className="block text-xs">+{points}</span> : null}</td>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {([[m.a, a, 'text-side-a', m.winPointsA], [m.b, b, 'text-side-b', m.winPointsB]] as const).map(([id, name, color, worth]) => {
          const list = m.guesses.filter((g) => g.winner === id).sort((x, y) => x.loserSets - y.loserSets || byName(x, y));
          return (
            <section key={id} className="card min-w-0 p-3 sm:p-4">
              <h3 className="mb-2 text-sm leading-tight text-muted"><span className={`block truncate text-base font-bold ${color}`}>{name}</span>{list.length === 0 ? 'Ingen tror på sejr' : `${list.length} tror på sejr`}<span className="block">Sejr giver {worth} point</span></h3>
              <ul className="divide-y divide-line">
                {list.map((g) => {
                  const hit = m.done ? !!g.points?.score : stillOn(m, g);
                  return (
                    <li key={g.by} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="min-w-0"><span className={`block truncate ${mine(g)}`}>{g.by}</span>
                        {g.late && <span className="block text-xs text-muted">Skrevet ind for sent</span>}
                        {m.done ? <span className="block text-xs text-muted num">{g.points?.total ?? 0} point</span>
                          : !hit && <span className="block text-xs text-muted">Kun vinderen kan nås</span>}</span>
                      <span className={`shrink-0 rounded-lg px-2 py-1 text-lg font-extrabold num ${hit ? 'bg-chip-green' : 'text-muted line-through'}`}>{g.winnerSets}–{g.loserSets}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="card overflow-x-auto p-3 sm:p-4">
        <table className="w-full text-center text-sm num">
          <thead className="text-xs text-muted"><tr><th className="py-2 text-left font-semibold">Navn</th><th className="px-1 font-semibold">180'ere<br />({dec(m.line180)})</th><th className="px-1 font-semibold">Flest<br />180'ere</th><th className="px-1 font-semibold">Højeste<br />lukning</th><th className="px-1 font-semibold">9-<br />darter</th></tr></thead>
          <tbody className="divide-y divide-line">
            {[...m.guesses].sort(byName).map((g) => (
              <tr key={g.by}>
                <th scope="row" className={`max-w-24 truncate py-2.5 text-left ${mine(g)}`}>{g.by}</th>
                {cell(g.over180 === null ? '–' : g.over180 ? 'Over' : 'Under', g.points?.over180)}
                {cell(!g.most180 ? '–' : g.most180 === 'Equal' ? 'Lige' : g.most180 === 'A' ? a : b, g.points?.most180)}
                {cell(g.high?.toString() ?? '–', g.points?.high)}
                {cell(g.nineDarter === null ? '–' : g.nineDarter ? 'Ja' : 'Nej', g.points?.nine)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
