import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../auth';
import AdminMatch from '../components/AdminMatch';
import Avatar from '../components/Avatar';
import Comments from '../components/Comments';
import GuessForm from '../components/GuessForm';
import LateGuess from '../components/LateGuess';
import Overview from '../components/Overview';
import Path from '../components/Path';
import PredictionPanel from '../components/PredictionPanel';
import StartMatch from '../components/StartMatch';
import Walkon from '../components/Walkon';
import { COUNTRIES, dayName, dec, left, playerOf, ROUNDS, sideName, startText } from '../format';
import { isLive } from '../live';
import { useGame } from '../state';
import { useNow } from './Home';

const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-8"><h2 className="mb-3 text-xl font-bold">{title}</h2>{children}</section>;

export default function MatchPage() {
  const { id } = useParams();
  const s = useGame();
  const { user } = useAuth();
  const now = useNow();
  const m = s.matches.find((x) => x.id === id);
  if (!m) return <p>Kampen findes ikke. <Link to="/" className="text-accent underline">Til kampene</Link></p>;
  const known = m.a && m.b;
  const live = isLive(m);
  const st = m.stats;

  return (
    <>
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted"><ArrowLeft className="h-4 w-4" /> Kampe</Link>
      <h1 className="sr-only">{sideName(s, m, 'a')} mod {sideName(s, m, 'b')}</h1>
      <div className="card px-4 py-6">
        <p className="mb-5 text-center text-sm font-semibold text-muted">
          {ROUNDS[m.round]} · {live ? <span className="text-live">i gang</span> : `${dayName(m.startUtc, now)}${m.startKnown ? ` ${startText(m)}` : ''}`} · først til {m.firstTo} sæt
        </p>
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
          {(['a', 'b'] as const).map((side) => {
            const p = playerOf(s, m[side]);
            const avg = side === 'a' ? m.avgA : m.avgB;
            const inner = (
              <><Avatar p={p} size="lg" side={side} />
                <span className="mt-3 block leading-tight font-bold sm:text-xl">{sideName(s, m, side)}</span>
                {p && <span className="text-xs text-muted">{COUNTRIES[p.player.country]}{p.player.seed ? `, seedet ${p.player.seed}` : ''}</span>}
                {avg && <span className="mt-1 text-sm font-semibold num">snit {dec(avg)}</span>}</>
            );
            const cls = 'flex min-w-0 flex-col items-center text-center';
            return (
              <div key={side} className={`min-w-0 ${side === 'b' ? 'order-3' : ''}`}>
                {p ? <><Link to={`/spiller/${p.player.id}`} className={cls}>{inner}</Link><Walkon key={p.player.id} id={p.player.id} name={p.player.name} small /></> : <div className={cls}>{inner}</div>}
              </div>
            );
          })}
          <span className="order-2 grid h-24 place-items-center px-1 text-4xl font-extrabold num sm:h-32 sm:text-5xl">{m.done || live ? `${m.setsA}–${m.setsB}` : <span className="text-lg text-muted">mod</span>}</span>
        </div>
        {m.sets.length > 0 && (
          <p className="mt-5 flex flex-wrap justify-center gap-1.5 text-xs font-semibold num" aria-label="Legs pr. sæt">
            {m.sets.map(([a, b], i) => <span key={i} className="rounded-lg bg-soft px-2 py-1"><b className={a > b ? 'text-side-a' : ''}>{a}</b>–<b className={b > a ? 'text-side-b' : ''}>{b}</b></span>)}
          </p>
        )}
        {m.done && (st ? (
          <p className="mt-4 text-center text-sm text-muted num">
            180'ere {st.t180A ?? '?'}–{st.t180B ?? '?'} · højeste lukning {st.high ?? '?'} · 9-darter {st.nineDarter == null ? '?' : st.nineDarter ? 'ja!' : 'nej'}
            {st.source && <span className="block text-xs">{st.source}</span>}
          </p>
        ) : <p className="mt-4 text-center text-sm text-muted">180'ere og højeste lukning mangler, så de point er ikke givet endnu.</p>)}
      </div>

      {known && user?.admin && !m.done && <div className="mt-4"><StartMatch m={m} /></div>}
      {known && !m.locked && (
        <Section title="Dit gæt">
          <p className="mb-3 text-sm text-muted">{m.held ? 'Kampen er forsinket, så du kan stadig gætte. Låser, når den startes.' : `Låser, når kampen startes, og senest om ${left(m.startUtc, now) ?? '0 min.'}`} De andre kan først se dit gæt bagefter.{m.guessed.length > 0 && ` Har gættet: ${m.guessed.join(', ')}.`}</p>
          <GuessForm key={m.id} m={m} />
        </Section>
      )}
      {known && m.locked && <Section title="Vores gæt"><Overview m={m} /></Section>}
      {known && m.locked && user?.admin && <Section title="Gæt for en, der ikke nåede det"><LateGuess m={m} /></Section>}
      {known && <Section title="Claudes forudsigelse"><PredictionPanel m={m} /></Section>}
      {known && <Section title="Turneringen indtil nu"><div className="grid gap-3 sm:grid-cols-2"><Path id={m.a!} title /><Path id={m.b!} title /></div></Section>}
      {known && user?.admin && <Section title="Admin"><AdminMatch key={`${m.id}-${m.setsA}-${m.setsB}-${m.done}-${JSON.stringify(m.stats)}`} m={m} /></Section>}
      <Section title="Snak om kampen"><p className="mb-3 text-sm text-muted">Det, du skriver her, kommer også i den fælles <Link to="/chat" className="font-semibold text-accent underline">chat</Link>.</p><Comments matchId={m.id} /></Section>
    </>
  );
}
