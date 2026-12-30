import { Link } from 'react-router';
import type { Match } from '../api';
import { useAuth } from '../auth';
import { lastName, sideName } from '../format';
import { useGame } from '../state';
import { byStart } from '../pages/Home';

/** Who got points in which match: a row for each match played, newest first, and a column for each of us in the order of the standings. */
export default function PointsTable() {
  const s = useGame();
  const { user } = useAuth();
  const done = s.matches.filter((m) => m.done).sort(byStart).reverse();
  const people = s.table;
  const mine = (name: string) => (name === user?.name ? 'bg-soft' : '');
  const first = 'sticky left-0 z-10 bg-surface py-3 pr-2 pl-4 text-left';
  if (done.length === 0) return <p className="card p-5 text-muted">Når den første kamp er slut, kan I se pointene her.</p>;

  const cells = (m: Match) => {
    const total = (name: string) => m.guesses.find((g) => g.by === name)?.points?.total;
    const best = Math.max(0, ...people.map((r) => total(r.name) ?? 0));
    return people.map((r) => {
      const p = total(r.name);
      return <td key={r.name} className={`px-2 ${mine(r.name)} ${p === undefined ? 'text-muted' : p > 0 && p === best ? 'font-extrabold text-accent' : 'font-semibold'}`}>{p === undefined ? <span aria-label="Intet gæt">–</span> : p}</td>;
    });
  };
  return (
    <>
      <div className="card overflow-x-auto">
        <table className="w-full text-center text-sm num">
          <thead>
            <tr className="border-b border-line text-xs">
              <th className={`${first} font-semibold text-muted`}>Kamp</th>
              {people.map((r) => <th key={r.name} scope="col" className={`max-w-20 truncate px-2 py-3 ${mine(r.name)} ${r.name === user?.name ? 'font-extrabold text-accent' : 'font-semibold'}`}>{r.name}</th>)}
            </tr>
            <tr className="border-b-2 border-line text-base font-extrabold">
              <th scope="row" className={first}>I alt</th>
              {people.map((r) => <td key={r.name} className={`px-2 ${mine(r.name)}`}>{r.points}</td>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {done.map((m) => (
              <tr key={m.id}>
                <th scope="row" className={`${first} font-normal`}>
                  <Link to={`/kamp/${m.id}`} className="block leading-tight hover:underline">
                    <span className={`block whitespace-nowrap ${m.setsA > m.setsB ? 'font-bold' : 'text-muted'}`}>{lastName(sideName(s, m, 'a'))} {m.setsA}</span>
                    <span className={`block whitespace-nowrap ${m.setsB > m.setsA ? 'font-bold' : 'text-muted'}`}>{lastName(sideName(s, m, 'b'))} {m.setsB}</span>
                  </Link>
                </th>
                {cells(m)}
              </tr>
            ))}
            <tr>
              <th scope="row" className={`${first} font-bold`}>Træet</th>
              {people.map((r) => <td key={r.name} className={`px-2 font-semibold ${mine(r.name)}`}>{r.bracketPoints}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">Grønt er flest point i kampen, og – betyder intet gæt. Tryk på en kamp for at se, hvad alle gættede.</p>
    </>
  );
}
