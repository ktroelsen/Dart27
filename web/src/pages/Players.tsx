import { ChevronRight, Music } from 'lucide-react';
import { Link } from 'react-router';
import type { PlayerView, State } from '../api';
import Avatar from '../components/Avatar';
import { PageHeader } from '../components/Layout';
import { COUNTRIES, pct } from '../format';
import { useGame } from '../state';

/** Out: he has lost, or his place in the last 16 went to somebody else. */
export const isOut = (s: State, p: PlayerView) => !(p.chances['f-1'] > 0) && !s.matches.some((m) => !m.done && (m.a === p.player.id || m.b === p.player.id));

export default function Players() {
  const s = useGame();
  const list = [...s.players].sort((x, y) => Number(isOut(s, x)) - Number(isOut(s, y)) || (y.chances['f-1'] ?? 0) - (x.chances['f-1'] ?? 0));
  return (
    <>
      <PageHeader title="Spillere" sub="Tryk på en spiller for at se vejen hertil" />
      <Link to="/musik" className="card mb-4 flex items-center gap-3 p-4 font-semibold hover:ring-2 hover:ring-accent"><Music className="h-5 w-5 text-accent" /> Hør dartmusikken <ChevronRight className="ml-auto h-5 w-5 text-muted" /></Link>
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((p) => (
          <li key={p.player.id}>
            <Link to={`/spiller/${p.player.id}`} className={`card flex items-center gap-4 p-4 hover:ring-2 hover:ring-accent ${isOut(s, p) ? 'opacity-60' : ''}`}>
              <Avatar p={p} />
              <span className="min-w-0 flex-1"><span className="block truncate font-bold">{p.player.name}</span><span className="text-sm text-muted">{p.player.nickname ? `“${p.player.nickname}”, ` : ''}{COUNTRIES[p.player.country]}</span></span>
              <span className="text-right"><span className="block font-bold num">{isOut(s, p) ? 'Ude' : pct(p.chances['f-1'] ?? 0)}</span>{!isOut(s, p) && <span className="text-xs text-muted">vinder VM</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
