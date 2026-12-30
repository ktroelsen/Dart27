import { useState } from 'react';
import { errorMessage, type Match } from '../api';
import { useGame, useStateCtx } from '../state';
import GuessForm from './GuessForm';

/** The admin writes a guess for somebody who did not make it before the match locked. */
export default function LateGuess({ m }: { m: Match }) {
  const s = useGame();
  const { change } = useStateCtx();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const names = s.table.map((r) => r.name).filter((n) => n !== 'Claude' && !m.guesses.some((g) => g.by === n && !g.late));
  const has = m.guesses.some((g) => g.by === name);

  async function remove() {
    if (!confirm(`Slet gættet for ${name}?`)) return;
    setError(null);
    try { await change(`/api/matches/${m.id}/guess/${encodeURIComponent(name)}`, { method: 'DELETE' }); setName(''); } catch (err) { setError(errorMessage(err)); }
  }
  if (names.length === 0) return <p className="card p-5 text-sm text-muted">Alle nåede at gætte på kampen.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Alle kan se, at gættet er skrevet ind for sent.</p>
      <select aria-label="Spiller" value={name} onChange={(e) => setName(e.target.value)} className="field">
        <option value="">Vælg, hvem der ikke nåede det</option>
        {names.map((n) => <option key={n}>{n}</option>)}
      </select>
      {name && <GuessForm key={name} m={m} late={name} />}
      {name && has && <button type="button" onClick={() => void remove()} className="btn-quiet w-full">Slet gættet</button>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
