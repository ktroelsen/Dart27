import { Link } from 'react-router';
import type { Match } from '../api';
import Avatar from '../components/Avatar';
import { PageHeader } from '../components/Layout';
import Seed from '../components/Seed';
import { dayName, lastName, nameOf, pct, playerOf, ROUNDS, startText } from '../format';
import { isLive } from '../live';
import { useGame } from '../state';
import { useNow } from './Home';

/** The way to the final as it really is. For information only; the game is about the matches. */
export default function Tree() {
  const s = useGame();
  return (
    <>
      <PageHeader title="Træet til finalen" sub="Se, hvem der møder hvem. Træet giver ikke point." />
      <div className="-mx-5 overflow-x-auto px-5 pb-3 md:mx-0 md:px-0">
        <div className="grid min-w-[58rem] grid-cols-4 gap-4">
          {(['R16', 'QF', 'SF', 'F'] as const).map((round) => (
            <div key={round} className="flex flex-col">
              <p className="mb-3 text-sm font-bold">{ROUNDS[round]}</p>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {s.matches.filter((m) => m.round === round).map((m) => <Box key={m.id} m={m} />)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Chances />
    </>
  );
}

function Box({ m }: { m: Match }) {
  const s = useGame();
  const now = useNow();
  const live = isLive(m);
  const inner = (
    <>
      <p className="px-2 pb-1 text-[0.7rem] text-muted">{m.done ? 'Slut' : live ? <span className="font-semibold text-live">I gang</span> : `${dayName(m.startUtc, now)}${m.startKnown ? ` ${startText(m)}` : ''}`}</p>
      {(['a', 'b'] as const).map((side) => {
        const id = m[side], can = side === 'a' ? m.canA : m.canB;
        if (!id) return <p key={side} className="flex min-h-11 items-center px-2 text-sm text-muted">{can.length === 2 ? can.map((p) => lastName(nameOf(s, p))).join(' eller ') : 'Ikke fundet endnu'}</p>;
        const won = m.done && (side === 'a' ? m.setsA > m.setsB : m.setsB > m.setsA);
        return (
          <p key={side} className={`flex min-h-11 items-center gap-2 px-2 text-sm ${won ? 'font-bold' : 'font-medium'} ${m.done && !won ? 'opacity-60' : ''}`}>
            <Avatar p={playerOf(s, id)} size="sm" /><span className="min-w-0 flex-1 truncate">{lastName(nameOf(s, id))}<Seed p={playerOf(s, id)} /></span>
            {(m.done || live) && <span className="font-bold num">{side === 'a' ? m.setsA : m.setsB}</span>}
          </p>
        );
      })}
    </>
  );
  return m.a && m.b ? <Link to={`/kamp/${m.id}`} className="card block p-2 hover:ring-2 hover:ring-accent">{inner}</Link> : <div className="card p-2">{inner}</div>;
}

function Chances() {
  const s = useGame();
  const rows = s.players.filter((p) => (p.chances['f-1'] ?? 0) > 0).sort((x, y) => (y.chances['f-1'] ?? 0) - (x.chances['f-1'] ?? 0));
  const reach = (p: (typeof rows)[number], round: string) => s.matches.filter((m) => m.round === round).reduce((n, m) => n + (p.chances[m.id] ?? 0), 0);
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">Chancen for at nå langt</h2>
      <p className="mt-1 mb-3 text-sm text-muted">Regnet gennem træet ud fra Claudes bud og spillernes styrke. Et skøn, ikke en facitliste.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm num">
          <thead><tr className="border-b border-line text-right text-xs text-muted"><th className="p-3 text-left font-semibold">Spiller</th><th className="p-3 font-semibold">Kvart</th><th className="p-3 font-semibold">Semi</th><th className="p-3 font-semibold">Finale</th><th className="p-3 font-semibold">Vinder</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.player.id} className="border-b border-line text-right last:border-0">
                <th scope="row" className="p-3 text-left font-semibold">{p.player.name}</th>
                <td className="p-3">{pct(reach(p, 'R16'))}</td><td className="p-3">{pct(reach(p, 'QF'))}</td><td className="p-3">{pct(reach(p, 'SF'))}</td><td className="p-3 font-bold text-accent">{pct(reach(p, 'F'))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
