import { ImagePlus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage, type Match, type Screenshot } from '../api';
import { lastName, nameOf } from '../format';
import { fit } from '../image';
import { useGame, useStateCtx } from '../state';

const toNum = (v: string) => (v === '' ? null : Number(v));

/** Type a result or the statistics, or let Claude read both off a screenshot. Nothing is saved before a button is pressed. */
export default function AdminMatch({ m }: { m: Match }) {
  const s = useGame();
  const { change } = useStateCtx();
  const [a, setA] = useState(String(m.setsA)), [b, setB] = useState(String(m.setsB));
  const [ta, setTa] = useState(m.stats?.t180A?.toString() ?? ''), [tb, setTb] = useState(m.stats?.t180B?.toString() ?? '');
  const [high, setHigh] = useState(m.stats?.high?.toString() ?? '');
  const [nine, setNine] = useState(m.stats?.nineDarter == null ? '' : m.stats.nineDarter ? 'ja' : 'nej');
  const [msg, setMsg] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState<Screenshot | null>(null);
  const busy = useRef(false);
  const na = lastName(nameOf(s, m.a)), nb = lastName(nameOf(s, m.b));

  const look = useCallback(async (file: Blob | null | undefined) => {
    if (!file || busy.current) return;
    busy.current = true; setReading(true); setMsg(null); setRead(null);
    try {
      const x = await api<Screenshot>(`/api/matches/${m.id}/screenshot`, { method: 'POST', body: await fit(file) });
      const put = (v: number | null, set: (v: string) => void) => { if (v !== null) set(String(v)); };
      put(x.setsA, setA); put(x.setsB, setB); put(x.t180A, setTa); put(x.t180B, setTb); put(x.high, setHigh);
      setRead(x);
    } catch (err) { setMsg(errorMessage(err, 'Billedet kunne ikke læses.')); }
    finally { busy.current = false; setReading(false); }
  }, [m.id]);

  // A screenshot on the clipboard goes straight in with Ctrl+V.
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { e.preventDefault(); void look(file); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [look]);

  async function run(path: string, init: Parameters<typeof change>[1]) {
    setMsg(null);
    try { await change(path, init); setRead(null); setMsg('Gemt.'); } catch (err) { setMsg(errorMessage(err)); }
  }
  if (!m.a || !m.b) return null;
  const stats = () => ({ t180A: toNum(ta), t180B: toNum(tb), high: toNum(high), nineDarter: nine === '' ? null : nine === 'ja' });
  const num = (label: string, value: string, set: (v: string) => void) => (
    <label className="block text-sm"><span className="mb-1 block truncate text-muted">{label}</span>
      <input type="number" inputMode="numeric" min={0} value={value} onChange={(e) => set(e.target.value)} className="field num" /></label>
  );
  const missing = read && [read.t180A === null || read.t180B === null ? "180'ere" : '', read.high === null ? 'højeste lukning' : ''].filter(Boolean).join(' og ');
  // Read off a finished match: result and statistics are saved together.
  const together = read !== null && (read.finished || m.done);
  return (
    <div className="card space-y-5 p-5">
      <div>
        <label className={`btn-primary w-full cursor-pointer ${reading ? 'pointer-events-none opacity-70' : ''}`}>
          {reading ? <RefreshCw className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />} {reading ? 'Claude læser billedet…' : 'Læs fra skærmbillede'}
          <input type="file" accept="image/*" disabled={reading} className="sr-only" onChange={(e) => { void look(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <p className="mt-2 text-sm text-muted">Åbn kampen på <a href="https://www.flashscore.dk/dart/" target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Flashscore</a>, vælg Statistikker, og tag et billede. På computeren kan du også sætte det ind med Ctrl+V.</p>
      </div>
      {read && (
        <p role="status" className="rounded-xl bg-chip-yellow p-3 text-sm">
          {together ? <><b>Tjek tallene, før du gemmer.</b>{missing && ` Claude kunne ikke se ${missing}.`}{nine === '' && ' Vælg også, om der kom en 9-darter.'}</>
            : 'Kampen er ikke slut på billedet, så der er ikke noget at gemme endnu.'}
        </p>
      )}
      <div>
        <div className="grid grid-cols-2 gap-3">{num(`Sæt, ${na}`, a, setA)}{num(`Sæt, ${nb}`, b, setB)}</div>
        {!together && (
          <div className="mt-3 flex gap-2">
            <button className="btn-quiet flex-1" onClick={() => void run(`/api/matches/${m.id}/result`, { method: 'PUT', json: { setsA: Number(a), setsB: Number(b) } })}>Gem slutresultat</button>
            {m.manual && <button className="btn-quiet" onClick={() => void run(`/api/matches/${m.id}/result`, { method: 'DELETE' })}>Brug Wikipedias</button>}
          </div>
        )}
      </div>
      {(m.done || together) && (
        <div>
          <div className="grid grid-cols-2 gap-3">
            {num(`180'ere, ${na}`, ta, setTa)}{num(`180'ere, ${nb}`, tb, setTb)}{num('Højeste lukning', high, setHigh)}
            <label className="block text-sm"><span className="mb-1 block text-muted">9-darter</span>
              <select value={nine} onChange={(e) => setNine(e.target.value)} className="field"><option value="">Ved ikke</option><option value="ja">Ja</option><option value="nej">Nej</option></select></label>
          </div>
          {together
            ? <button className="btn-primary mt-3 w-full" onClick={() => void run(`/api/matches/${m.id}/result`, { method: 'PUT', json: { setsA: Number(a), setsB: Number(b), stats: stats() } })}>Gem resultat og statistik</button>
            : <button className="btn-quiet mt-3 w-full" onClick={() => void run(`/api/matches/${m.id}/stats`, { method: 'PUT', json: stats() })}>Gem statistik</button>}
        </div>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
