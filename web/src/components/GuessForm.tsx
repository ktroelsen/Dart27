import { Sparkles } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage, type GuessInput, type Match, type Most } from '../api';
import { useAuth } from '../auth';
import { dayKey, dec, lastName, nameOf } from '../format';
import { useGame, useStateCtx } from '../state';

function Choice<T>({ value, options, onChange, label }: { value: T | null; options: [T, string][]; onChange: (v: T | null) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-2">
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(value === v ? null : v)}
          className={`min-h-12 rounded-xl px-2 py-2 text-sm font-semibold transition ${value === v ? 'bg-accent text-on-accent' : 'bg-soft hover:bg-line'}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

const Row = ({ title, points, children }: { title: string; points: string; children: ReactNode }) => (
  <div>
    <p className="mb-2 flex justify-between gap-3 text-sm"><span className="font-semibold">{title}</span><span className="shrink-0 text-muted">{points}</span></p>
    {children}
  </div>
);

export default function GuessForm({ m }: { m: Match }) {
  const s = useGame();
  const { change } = useStateCtx();
  const { user } = useAuth();
  const mine = m.guesses.find((g) => g.by === user?.name);
  const [score, setScore] = useState<string | null>(mine ? `${mine.winner}:${mine.loserSets}` : null);
  const [over180, setOver] = useState<boolean | null>(mine?.over180 ?? null);
  const [high, setHigh] = useState(mine?.high?.toString() ?? '');
  const [most180, setMost] = useState<Most | null>(mine?.most180 ?? null);
  const [nineDarter, setNine] = useState<boolean | null>(mine?.nineDarter ?? null);
  const [joker, setJoker] = useState(mine?.joker ?? false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); setSaved(false); };

  const a = lastName(nameOf(s, m.a)), b = lastName(nameOf(s, m.b));
  const losers = Array.from({ length: m.firstTo }, (_, i) => i);
  const jokerElsewhere = s.matches.find((x) => x.id !== m.id && dayKey(x.startUtc) === dayKey(m.startUtc) && x.guesses.some((g) => g.by === user?.name && g.joker));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!score) return;
    const [winner, loserSets] = score.split(':');
    const json: GuessInput = { winner, loserSets: Number(loserSets), over180, high: high ? Number(high) : null, most180, nineDarter, joker };
    setBusy(true); setError(null);
    try { await change(`/api/matches/${m.id}/guess`, { method: 'PUT', json }); setSaved(true); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="card space-y-6 p-5">
      <Row title="Hvem vinder, og hvor meget?" points="3 point, +3 for præcist">
        <div className="grid grid-cols-2 gap-3">
          {[[m.a!, a, 'text-side-a'], [m.b!, b, 'text-side-b']].map(([id, name, color]) => (
            <div key={id}>
              <p className={`mb-2 truncate text-center text-sm font-bold ${color}`}>{name}</p>
              <div className="grid grid-cols-2 gap-2">
                {losers.map((n) => {
                  const v = `${id}:${n}`;
                  return (
                    <button key={v} type="button" aria-pressed={score === v} aria-label={`${name} vinder ${m.firstTo}–${n}`} onClick={() => edit(setScore)(v)}
                      className={`min-h-12 rounded-xl font-bold num transition ${score === v ? 'bg-accent text-on-accent' : 'bg-soft hover:bg-line'}`}>
                      {m.firstTo}–{n}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Row>
      <Row title={`180'ere i alt: over eller under ${dec(m.line180)}?`} points="2 point">
        <Choice label="Antal 180'ere" value={over180} onChange={edit(setOver)} options={[[true, `Over ${dec(m.line180)}`], [false, `Under ${dec(m.line180)}`]]} />
      </Row>
      <Row title="Hvem kaster flest 180'ere?" points="1 point">
        <Choice<Most> label="Flest 180'ere" value={most180} onChange={edit(setMost)} options={[['A', a], ['Equal', 'Lige mange'], ['B', b]]} />
      </Row>
      <Row title="Kampens højeste lukning" points="2 point til den tætteste">
        <input type="number" inputMode="numeric" min={2} max={170} placeholder="Fx 124" aria-label="Højeste lukning" value={high}
          onChange={(e) => edit(setHigh)(e.target.value)} className="field num" />
      </Row>
      <Row title="Kommer der en 9-darter?" points="Nej: 1 point. Ja: 10 point">
        <Choice label="9-darter" value={nineDarter} onChange={edit(setNine)} options={[[true, 'Ja!'], [false, 'Nej']]} />
      </Row>
      <button type="button" aria-pressed={joker} onClick={() => edit(setJoker)(!joker)}
        className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left ${joker ? 'border-gold bg-chip-yellow' : 'border-line'}`}>
        <Sparkles className="h-6 w-6 shrink-0 text-gold" />
        <span><span className="block font-bold">{joker ? 'Joker sat: dobbelte point' : 'Brug dagens joker'}</span>
          <span className="text-sm text-muted">{jokerElsewhere ? 'Du har sat den på en anden kamp i dag. Den flytter hertil.' : 'Dobbelte point på denne kamp. Én om dagen.'}</span></span>
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy || !score} className="btn-primary w-full">
        {busy ? 'Gemmer…' : saved ? 'Gemt' : !score ? 'Vælg et resultat først' : mine ? 'Gem ændringer' : 'Gem mit gæt'}
      </button>
    </form>
  );
}
