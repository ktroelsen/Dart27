import type { Match } from '../api';
import { dec, lastName, nameOf } from '../format';
import { useGame } from '../state';

/** Everyone's guesses, shown once the match has locked, best first. */
export default function Guesses({ m }: { m: Match }) {
  const s = useGame();
  if (m.guesses.length === 0) return <p className="text-sm text-muted">Ingen nåede at gætte på kampen.</p>;
  const name = (id: string | null) => lastName(nameOf(s, id));
  return (
    <ul className="space-y-3">
      {[...m.guesses].sort((x, y) => (y.points?.total ?? 0) - (x.points?.total ?? 0) || x.by.localeCompare(y.by, 'da')).map((g) => {
        const p = g.points;
        const bits: [string, number | undefined][] = [[`${name(g.winner)} ${g.winnerSets}–${g.loserSets}`, p ? p.winner + p.score : undefined]];
        if (g.over180 !== null) bits.push([`${g.over180 ? 'Over' : 'Under'} ${dec(m.line180)} 180'ere`, p?.over180]);
        if (g.most180) bits.push([`Flest: ${g.most180 === 'Equal' ? 'lige' : name(g.most180 === 'A' ? m.a : m.b)}`, p?.most180]);
        if (g.high) bits.push([`Lukning ${g.high}`, p?.high]);
        if (g.nineDarter !== null) bits.push([`9-darter: ${g.nineDarter ? 'ja' : 'nej'}`, p?.nine]);
        return (
          <li key={g.by} className="card p-4">
            <p className="mb-2 flex items-center gap-2 font-bold">
              {g.by}{g.joker && <span className="rounded-full bg-chip-yellow px-2 py-0.5 text-xs">Joker ×2</span>}
              {p && <span className="ml-auto text-accent num">{p.total} point</span>}
            </p>
            <p className="flex flex-wrap gap-1.5 text-xs font-semibold">
              {bits.map(([text, pts]) => (
                <span key={text} className={`rounded-full px-2.5 py-1 ${pts ? 'bg-chip-green' : 'bg-soft text-muted'}`}>{text}{pts ? ` +${pts}` : ''}</span>
              ))}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
