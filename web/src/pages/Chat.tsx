import { Send, Trash2 } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api';
import { useAuth } from '../auth';
import { PageHeader } from '../components/Layout';
import { dayKey, dayName, lastName, sideName, time } from '../format';
import { useGame, useStateCtx } from '../state';

/** Everyone's chat across the matches. What is written on a match's page is here too, marked with the match. */
export default function Chat() {
  const s = useGame();
  const { change, refresh } = useStateCtx();
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const list = s.comments.slice(-200);
  const last = list.at(-1);

  // A conversation needs news sooner than the rest of the app.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  // Follow along at the bottom, but do not pull somebody away who has scrolled up to read.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { atEnd.current = e.isIntersecting; });
    if (end.current) seen.observe(end.current);
    return () => seen.disconnect();
  }, []);
  useEffect(() => { if (atEnd.current || last?.by === user?.name) {
    const main = end.current?.closest('main');
    main?.scrollTo(0, main.scrollHeight);
  } }, [last?.id, last?.by, user?.name]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true); setError(null);
    try { await change('/api/comments', { method: 'POST', json: { matchId: null, text } }); setText(''); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Chat" sub="Fælles for alle kampene" />
      {list.length === 0 && <p className="card p-5 text-muted">Ingen har skrevet endnu. Læg ud!</p>}
      <ul className="space-y-1.5" aria-live="polite">
        {list.map((c, i) => {
          const prev = list[i - 1];
          const newDay = !prev || dayKey(prev.at) !== dayKey(c.at);
          const mine = c.by === user?.name;
          const m = c.matchId ? s.matches.find((x) => x.id === c.matchId) : undefined;
          return (
            <Fragment key={c.id}>
              {newDay && <li className="py-3 text-center text-xs font-semibold text-muted">{dayName(c.at)}</li>}
              <li className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {!mine && (newDay || prev.by !== c.by) && <span className="mt-2 mb-1 px-1 text-sm font-bold">{c.by}</span>}
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? 'bg-chip-green' : 'bg-surface shadow-card'}`}>
                  {m && <Link to={`/kamp/${m.id}`} className="mb-0.5 block text-xs font-semibold text-accent underline">{lastName(sideName(s, m, 'a'))} – {lastName(sideName(s, m, 'b'))}</Link>}
                  <p className="break-words whitespace-pre-wrap">{c.text}</p>
                  <p className="mt-0.5 flex items-center justify-end gap-2 text-xs text-muted num">{time(c.at)}
                    {(mine || user?.admin) && (
                      <button aria-label="Slet besked" className="-my-1 rounded-lg p-1.5 hover:bg-soft"
                        onClick={() => { if (confirm('Slet beskeden?')) change(`/api/comments/${c.id}`, { method: 'DELETE' }).catch((err) => setError(errorMessage(err))); }}><Trash2 className="h-3.5 w-3.5" /></button>
                    )}</p>
                </div>
              </li>
            </Fragment>
          );
        })}
      </ul>
      <div ref={end} className="h-px" />
      <form onSubmit={send} className="sticky bottom-0 -mb-6 bg-ink py-3">
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Besked" placeholder="Skriv til de andre…" enterKeyHint="send" autoComplete="off" className="field" />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="btn-primary px-4"><Send className="h-5 w-5" /></button>
        </div>
      </form>
    </>
  );
}
