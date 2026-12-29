import { Bot, ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { errorMessage, type Match } from '../api';
import { useAuth } from '../auth';
import { ago, dec, lastName, nameOf, pct } from '../format';
import { useGame, useStateCtx } from '../state';
import ChanceBar from './ChanceBar';

export default function PredictionPanel({ m }: { m: Match }) {
  const s = useGame();
  const p = m.prediction;
  const a = lastName(nameOf(s, m.a)), b = lastName(nameOf(s, m.b));
  return (
    <div className="card p-5">
      {p ? (
        <>
          <ChanceBar a={p.winA} />
          <p className="mt-4 text-lg leading-snug font-semibold">{p.summary}</p>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Resultat', `${p.setsA}–${p.setsB}`],
              ["180'ere i alt", `ca. ${Math.round(p.expected180)}`],
              ['Højeste lukning', String(p.high)],
              ['9-darter', pct(p.nineChance)],
            ].map(([k, v]) => <div key={k} className="rounded-xl bg-soft p-3"><dt className="text-xs text-muted">{k}</dt><dd className="text-xl font-extrabold num">{v}</dd></div>)}
          </dl>
          <p className="mt-2 text-sm text-muted">Flest 180'ere: {p.most180 === 'Equal' ? 'lige mange' : p.most180 === 'A' ? a : b}. Grænsen i spillet er {dec(m.line180)}.</p>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">{p.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          <div className="mt-4 space-y-3 text-sm">
            {p.headToHead && <p><span className="font-bold">Indbyrdes: </span>{p.headToHead}</p>}
            {p.formA && <p><span className="font-bold text-side-a">{a}: </span>{p.formA}</p>}
            {p.formB && <p><span className="font-bold text-side-b">{b}: </span>{p.formB}</p>}
          </div>
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>Lavet {ago(p.at)}</span>
            {p.sources.map((x) => (
              <a key={x.url} href={x.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{x.title}<ExternalLink className="h-3 w-3" /></a>
            ))}
          </p>
        </>
      ) : (
        <p className="flex items-center gap-3 text-muted"><Bot className="h-6 w-6 shrink-0" /> {m.locked ? 'Claude nåede ikke at komme med et bud på kampen.' : 'Claude har ikke set på kampen endnu.'}</p>
      )}
      <AskButton m={m} />
    </div>
  );
}

/** Only for the admin: nothing is predicted unless somebody presses this. */
function AskButton({ m }: { m: Match }) {
  const s = useGame();
  const { change } = useStateCtx();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsStats = m.done && (m.stats?.t180A == null || m.stats.t180B == null || m.stats.high == null || m.stats.nineDarter == null);
  if (s.pending) {
    const here = s.pending.matchId === m.id;
    // Without a token the app cannot know whether the run was started, so it must not say that it was.
    const manual = s.predictUrl !== null;
    return (
      <div role="status" className="mt-4 border-t border-line pt-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-accent">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin" />
          {here ? (manual ? 'Venter på svar fra GitHub' : 'Claude er på sagen. Svaret kommer her af sig selv.') : 'Venter på svar om en anden kamp.'}
          {user?.admin && <button onClick={() => void change('/api/pending', { method: 'DELETE' })} className="ml-auto shrink-0 text-xs text-muted underline">Vent ikke</button>}
        </p>
        {manual && user?.admin && (
          <div className="mt-3 rounded-xl bg-chip-yellow p-3">
            <p className="font-semibold">Claude går først i gang, når du har startet den på GitHub:</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li><a href={s.predictUrl!} target="_blank" rel="noreferrer" className="font-semibold underline">Åbn GitHub</a>, og log ind.</li>
              <li>Tryk på Run workflow til højre.</li>
              <li>Skriv <b>{s.pending.matchId}</b> i feltet, og tryk på den grønne Run workflow.</li>
            </ol>
            <p className="mt-2">Svaret kommer her af sig selv, når den er færdig.</p>
          </div>
        )}
      </div>
    );
  }
  if (!user?.admin || (m.locked && !needsStats)) return null;

  async function ask() {
    setBusy(true); setError(null);
    // Opened first: a window opened after waiting would be blocked by the browser.
    if (s.predictUrl) window.open(s.predictUrl, '_blank', 'noreferrer');
    try { await change(`/api/matches/${m.id}/predict`, { method: 'POST' }); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  return (
    <div className="mt-4 border-t border-line pt-4">
      <button onClick={() => void ask()} disabled={busy} className="btn-primary w-full"><Bot className="h-5 w-5" />
        {needsStats ? "Lad Claude finde 180'ere og lukninger" : m.prediction ? 'Hent nye odds og point' : 'Hent odds, point og bud'}</button>
      {!m.locked && <p className="mt-2 text-xs text-muted">Claude finder de nyeste odds, og de 6 point for sejr deles på ny. Alle får de samme point, også dem, der allerede har gættet.</p>}
      {s.predictUrl && <p className="mt-2 text-xs text-muted">Åbner GitHub, hvor du selv skal trykke på Run workflow og skrive <b>{m.id}</b> i feltet.</p>}
      {(error ?? (s.predictError?.matchId === m.id ? s.predictError.text : null)) && <p role="alert" className="mt-2 text-sm text-danger">{error ?? s.predictError?.text}</p>}
    </div>
  );
}
