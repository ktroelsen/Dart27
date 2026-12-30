import { ChevronRight, GitFork } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Match } from '../api';
import { useAuth } from '../auth';
import { PageHeader } from '../components/Layout';
import MatchCard from '../components/MatchCard';
import { ago, dayKey, dayName, left } from '../format';
import { isLive } from '../live';
import { useGame } from '../state';

export const byStart = (x: Match, y: Match) => x.startUtc.localeCompare(y.startUtc) || (x.no ?? 999) - (y.no ?? 999) || x.index - y.index;

export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return now;
}

export default function Home() {
  const s = useGame();
  const { user } = useAuth();
  const now = useNow();
  const open = s.matches.filter((m) => !m.done).sort(byStart);
  const done = s.matches.filter((m) => m.done).sort(byStart).reverse();
  const next = open.find((m) => !m.locked && m.a && m.b);
  const toGuess = next ? open.filter((m) => dayKey(m.startUtc) === dayKey(next.startUtc) && !m.locked && m.a && m.b && !m.guessed.includes(user!.name)) : [];
  const waiting = open.filter((m) => !isLive(m));
  const days = [...new Set(waiting.map((m) => dayKey(m.startUtc)))].map((d) => waiting.filter((m) => dayKey(m.startUtc) === d));
  const live = open.filter(isLive);
  const me = s.table.findIndex((r) => r.name === user?.name);

  return (
    <>
      <PageHeader title="VM i dart 2027" sub="Alexandra Palace, frem til finalen den 3. januar" />
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        {next && (
          <Link to={toGuess[0] ? `/kamp/${toGuess[0].id}` : `/kamp/${next.id}`} className="flex items-center gap-3 rounded-2xl bg-accent p-5 text-on-accent">
            <span className="min-w-0 flex-1"><span className="block text-3xl font-extrabold num">{next.held ? 'Forsinket' : left(next.startUtc, now) ?? 'Nu'}</span>
              <span className="block font-medium">{next.held ? `Næste kamp er åben lidt endnu. ${toGuess.length ? `Du mangler ${toGuess.length === 1 ? 'at gætte én' : `at gætte ${toGuess.length}`}.` : 'Du er klar!'}` : toGuess.length ? `til næste kamp låser. Du mangler ${toGuess.length === 1 ? 'at gætte én' : `at gætte ${toGuess.length}`}.` : 'til næste kamp. Du er klar!'}</span></span>
            <ChevronRight className="h-6 w-6 shrink-0" />
          </Link>
        )}
        {!s.bracketLocked && !s.bracketDone.includes(user!.name) ? (
          <Link to="/traeet" className="card flex items-center gap-3 p-5"><GitFork className="h-8 w-8 shrink-0 text-accent" />
            <span className="flex-1"><span className="block font-bold">Udfyld træet til finalen</span><span className="text-sm text-muted">Lukker om {left(s.bracketLock, now) ?? '0 min.'}</span></span></Link>
        ) : me >= 0 && (
          <Link to="/stilling" className="card flex items-center gap-4 p-5"><span className="text-3xl font-extrabold text-accent num">{me + 1}.</span>
            <span className="flex-1"><span className="block font-bold">Din plads i stillingen</span><span className="text-sm text-muted num">{s.table[me].points} point{me > 0 ? `, ${s.table[0].points - s.table[me].points} efter ${s.table[0].name}` : ''}</span></span></Link>
        )}
      </div>

      {live.length > 0 && <Group title="Lige nu" list={live} />}
      {days.map((list) => <Group key={list[0].id} title={dayName(list[0].startUtc, now)} list={list} />)}
      {done.length > 0 && <Group title="Spillet" list={done} />}

      {s.syncedAt && <p className="mt-8 text-center text-xs text-muted">Kampe og snit fra <a className="underline" href="https://en.wikipedia.org/wiki/2027_PDC_World_Darts_Championship" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA), hentet {ago(s.syncedAt, now)}</p>}
    </>
  );
}

const Group = ({ title, list }: { title: string; list: Match[] }) => (
  <section className="mb-8"><h2 className="mb-3 text-xl font-bold">{title}</h2><div className="grid gap-3 sm:grid-cols-2">{list.map((m) => <MatchCard key={m.id} m={m} />)}</div></section>
);
