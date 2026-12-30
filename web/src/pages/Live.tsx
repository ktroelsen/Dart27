import { Link } from 'react-router';
import type { Match } from '../api';
import { PageHeader } from '../components/Layout';
import Overview from '../components/Overview';
import Seed from '../components/Seed';
import StartMatch from '../components/StartMatch';
import { dayName, left, playerOf, sideName, startText } from '../format';
import { isLive } from '../live';
import { useGame } from '../state';
import { byStart, useNow } from './Home';

/** What everybody guessed on the match being played, on one page. Between matches: the last one and the next. */
export default function Live() {
  const s = useGame();
  const now = useNow();
  const known = s.matches.filter((m) => m.a && m.b).sort(byStart);
  const running = known.filter((m) => m.locked && !m.done);
  const last = known.filter((m) => m.done).at(-1);
  const next = known.find((m) => !m.locked);
  return (
    <>
      <PageHeader title="Live" sub="Se, hvad alle har gættet" />
      {running.map((m) => <Board key={m.id} m={m} />)}
      {running.length === 0 && (last ? <Board m={last} /> : <p className="card mb-8 p-5 text-muted">Når en kamp går i gang, står alles gæt her.</p>)}
      {next && (
        <section className="card p-5">
          <h2 className="font-bold">Næste kamp: {sideName(s, next, 'a')} mod {sideName(s, next, 'b')}</h2>
          <p className="mt-1 text-sm text-muted">{dayName(next.startUtc, now)} {startText(next)}. {next.held ? 'Forsinket, så I kan stadig gætte. ' : left(next.startUtc, now) && `Låser senest om ${left(next.startUtc, now)} `}{next.guessed.length ? `Har gættet: ${next.guessed.join(', ')}.` : 'Ingen har gættet endnu.'}</p>
          <div className="mt-4 space-y-3"><Link to={`/kamp/${next.id}`} className="btn-quiet w-full">Til kampen</Link><StartMatch m={next} /></div>
        </section>
      )}
    </>
  );
}

function Board({ m }: { m: Match }) {
  const s = useGame();
  return (
    <section className="mb-8 space-y-4">
      <Link to={`/kamp/${m.id}`} className="card block p-4 text-center">
        <p className="mb-2 text-sm font-semibold text-muted">{m.done ? 'Seneste kamp, slut' : isLive(m) ? <span className="text-live">I gang</span> : 'Gættene er låst'} · først til {m.firstTo} sæt</p>
        <h2 className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 leading-tight font-bold">
          <span className="text-side-a">{sideName(s, m, 'a')}<Seed p={playerOf(s, m.a)} /></span><span className="text-4xl font-extrabold num">{m.setsA}–{m.setsB}</span><span className="text-side-b">{sideName(s, m, 'b')}<Seed p={playerOf(s, m.b)} /></span>
        </h2>
      </Link>
      <Overview m={m} />
      {!m.done && <StartMatch m={m} />}
    </section>
  );
}
