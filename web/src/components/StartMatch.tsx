import { Lock, LockOpen, Play } from 'lucide-react';
import { useState } from 'react';
import { errorMessage, type Match } from '../api';
import { useAuth } from '../auth';
import { useStateCtx } from '../state';

/** The admin's button: locks everyone's guesses and shows them to all. It can be opened again after a slip or when the match is delayed. */
export default function StartMatch({ m }: { m: Match }) {
  const { user } = useAuth();
  const { change } = useStateCtx();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user?.admin || !m.a || !m.b || m.done) return null;

  const onBoard = m.sets.length > 0 || m.setsA + m.setsB > 0;

  async function run(method: 'POST' | 'DELETE', question: string) {
    if (!confirm(question)) return;
    setBusy(true); setError(null);
    try { await change(`/api/matches/${m.id}/start`, { method }); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <div>
      {m.held && <p className="mb-2 text-sm text-muted">Du har låst kampen op. Den låser, når du trykker her, og ellers når første sæt er spillet.</p>}
      {!m.started && (
        <button disabled={busy} className="btn-primary w-full" onClick={() => void run('POST', 'Start kampen? Så kan ingen ændre deres gæt, og alle kan se dem.')}>
          {m.locked ? <Play className="h-4 w-4" /> : <Lock className="h-4 w-4" />} {m.locked ? 'Markér som i gang' : 'Start kampen og lås gæt'}
        </button>
      )}
      {m.locked && !onBoard && (
        <button disabled={busy} className={`btn-quiet w-full ${m.started ? '' : 'mt-2'}`} onClick={() => void run('DELETE', 'Lås kampen op? Så kan alle gætte og ændre deres gæt igen. Husk at starte den, når den begynder.')}>
          <LockOpen className="h-4 w-4" /> Lås op igen
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
