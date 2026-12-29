import { Lock, Play } from 'lucide-react';
import { useState } from 'react';
import { errorMessage, type Match } from '../api';
import { useAuth } from '../auth';
import { useStateCtx } from '../state';

/** The admin's button: locks everyone's guesses and shows them to all. Can be undone after a slip. */
export default function StartMatch({ m }: { m: Match }) {
  const { user } = useAuth();
  const { change } = useStateCtx();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user?.admin || !m.a || !m.b || m.done) return null;

  async function run(method: 'POST' | 'DELETE', question: string) {
    if (!confirm(question)) return;
    setBusy(true); setError(null);
    try { await change(`/api/matches/${m.id}/start`, { method }); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <div>
      {m.started ? (
        <button disabled={busy} className="btn-quiet w-full" onClick={() => void run('DELETE', 'Fortryd start? Gættene kan så ændres igen, hvis kampens tid ikke er nået.')}>Fortryd start</button>
      ) : (
        <button disabled={busy} className="btn-primary w-full" onClick={() => void run('POST', 'Start kampen? Så kan ingen ændre deres gæt, og alle kan se dem.')}>
          {m.locked ? <Play className="h-4 w-4" /> : <Lock className="h-4 w-4" />} {m.locked ? 'Markér som i gang' : 'Start kampen og lås gæt'}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
