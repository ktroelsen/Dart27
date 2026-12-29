import { useState } from 'react';
import { errorMessage, type Match } from '../api';
import { lastName, nameOf } from '../format';
import { useGame, useStateCtx } from '../state';

const toNum = (v: string) => (v === '' ? null : Number(v));

/** Type a result or the statistics, when the sources are slow or wrong. */
export default function AdminMatch({ m }: { m: Match }) {
  const s = useGame();
  const { change } = useStateCtx();
  const [a, setA] = useState(String(m.setsA)), [b, setB] = useState(String(m.setsB));
  const [ta, setTa] = useState(m.stats?.t180A?.toString() ?? ''), [tb, setTb] = useState(m.stats?.t180B?.toString() ?? '');
  const [high, setHigh] = useState(m.stats?.high?.toString() ?? '');
  const [nine, setNine] = useState(m.stats?.nineDarter == null ? '' : m.stats.nineDarter ? 'ja' : 'nej');
  const [msg, setMsg] = useState<string | null>(null);
  const na = lastName(nameOf(s, m.a)), nb = lastName(nameOf(s, m.b));

  async function run(path: string, init: Parameters<typeof change>[1]) {
    setMsg(null);
    try { await change(path, init); setMsg('Gemt.'); } catch (err) { setMsg(errorMessage(err)); }
  }
  if (m.id === 'r16-8' && !m.a) {
    return (
      <div className="card p-5">
        <p className="mb-3 font-semibold">Hvem vandt van Gerwen – Joyce?</p>
        <div className="grid grid-cols-2 gap-2">
          {m.canA.map((id) => <button key={id} className="btn-quiet" onClick={() => void run('/api/matches/r16-8/opponent', { method: 'PUT', json: { player: id } })}>{nameOf(s, id)}</button>)}
        </div>
        {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
      </div>
    );
  }
  if (!m.a || !m.b) return null;
  const num = (label: string, value: string, set: (v: string) => void) => (
    <label className="block text-sm"><span className="mb-1 block truncate text-muted">{label}</span>
      <input type="number" inputMode="numeric" min={0} value={value} onChange={(e) => set(e.target.value)} className="field num" /></label>
  );
  return (
    <div className="card space-y-5 p-5">
      <div>
        <div className="grid grid-cols-2 gap-3">{num(`Sæt, ${na}`, a, setA)}{num(`Sæt, ${nb}`, b, setB)}</div>
        <div className="mt-3 flex gap-2">
          <button className="btn-quiet flex-1" onClick={() => void run(`/api/matches/${m.id}/result`, { method: 'PUT', json: { setsA: Number(a), setsB: Number(b) } })}>Gem slutresultat</button>
          {m.manual && <button className="btn-quiet" onClick={() => void run(`/api/matches/${m.id}/result`, { method: 'DELETE' })}>Brug Wikipedias</button>}
        </div>
      </div>
      {m.done && (
        <div>
          <div className="grid grid-cols-2 gap-3">
            {num(`180'ere, ${na}`, ta, setTa)}{num(`180'ere, ${nb}`, tb, setTb)}{num('Højeste lukning', high, setHigh)}
            <label className="block text-sm"><span className="mb-1 block text-muted">9-darter</span>
              <select value={nine} onChange={(e) => setNine(e.target.value)} className="field"><option value="">Ved ikke</option><option value="ja">Ja</option><option value="nej">Nej</option></select></label>
          </div>
          <button className="btn-quiet mt-3 w-full" onClick={() => void run(`/api/matches/${m.id}/stats`, { method: 'PUT',
            json: { t180A: toNum(ta), t180B: toNum(tb), high: toNum(high), nineDarter: nine === '' ? null : nine === 'ja' } })}>Gem statistik</button>
        </div>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
