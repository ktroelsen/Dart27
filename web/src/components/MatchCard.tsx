import { Check, Lock, Pencil } from 'lucide-react';
import { Link } from 'react-router';
import type { Match } from '../api';
import { useAuth } from '../auth';
import { lastName, nameOf, playerOf, ROUNDS, sideName, startText } from '../format';
import { isLive } from '../live';
import { useGame } from '../state';
import Avatar from './Avatar';
import ChanceBar from './ChanceBar';
import Seed from './Seed';

export default function MatchCard({ m }: { m: Match }) {
  const s = useGame();
  const { user } = useAuth();
  const mine = m.guesses.find((g) => g.by === user?.name);
  const known = m.a && m.b;
  const played = m.done || isLive(m);

  return (
    <Link to={`/kamp/${m.id}`} className="card block p-4 transition hover:ring-2 hover:ring-accent">
      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-muted">
        <span>{ROUNDS[m.round]}</span>
        {isLive(m) ? <span className="flex items-center gap-1.5 text-live"><span className="live-dot h-2 w-2 rounded-full bg-live" /> I gang</span>
          : m.done ? <span>Slut</span>
          : <span>{startText(m)}</span>}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {(['a', 'b'] as const).map((side) => {
          const won = m.done && (side === 'a' ? m.setsA > m.setsB : m.setsB > m.setsA);
          return (
            <div key={side} className={`flex min-w-0 flex-col items-center gap-2 text-center ${side === 'b' ? 'order-3' : ''} ${m.done && !won ? 'opacity-60' : ''}`}>
              <Avatar p={playerOf(s, m[side])} side={side} />
              <span className={`text-sm leading-tight ${won ? 'font-bold' : 'font-semibold'}`}>{sideName(s, m, side)}<Seed p={playerOf(s, m[side])} /></span>
            </div>
          );
        })}
        <span className="order-2 text-2xl font-extrabold num">{played ? `${m.setsA}–${m.setsB}` : <span className="text-base text-muted">mod</span>}</span>
      </div>
      {!m.done && m.prediction && <div className="mt-4"><ChanceBar a={m.prediction.winA} /></div>}
      {known && !m.done && <p className="mt-3 flex justify-between text-xs text-muted num"><span>Sejr: <b className="text-fg">{m.winPointsA} point</b></span><span>Sejr: <b className="text-fg">{m.winPointsB} point</b></span></p>}
      {known && (
        <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-sm">
          {mine ? (
            <><Check className="h-4 w-4 text-accent" /> <span>Dit gæt: {lastName(nameOf(s, mine.winner))} {mine.winnerSets}–{mine.loserSets}</span>
              {mine.points && <span className="ml-auto font-bold text-accent num">{mine.points.total} point</span>}</>
          ) : m.locked ? <><Lock className="h-4 w-4 text-muted" /> <span className="text-muted">Du nåede ikke at gætte</span></>
            : <><Pencil className="h-4 w-4 text-accent" /> <span className="font-semibold text-accent">Gæt kampen</span></>}
          {!m.locked && m.guessed.length > 0 && <span className="ml-auto text-xs text-muted">{m.guessed.length} har gættet</span>}
        </div>
      )}
    </Link>
  );
}
