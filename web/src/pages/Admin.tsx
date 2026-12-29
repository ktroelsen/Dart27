import { Download, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api';
import { adminErrorMessage, useAuth } from '../auth';
import { PageHeader } from '../components/Layout';
import { ago, ROUNDS, sideName } from '../format';
import { useGame, useStateCtx } from '../state';

export default function Admin() {
  const { user } = useAuth();
  return <><PageHeader title="Admin" />{user?.admin ? <Tools /> : <CodeForm />}</>;
}

function CodeForm() {
  const { becomeAdmin } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await becomeAdmin(code); } catch (err) { setError(adminErrorMessage(err)); setCode(''); }
  }
  return (
    <form onSubmit={submit} className="card max-w-sm p-5">
      <label htmlFor="code" className="mb-2 block font-semibold">Admin-kode</label>
      <input id="code" type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} className="field" />
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <button disabled={!code} className="btn-primary mt-4 w-full">Åbn admin</button>
    </form>
  );
}

function Tools() {
  const s = useGame();
  const { change } = useStateCtx();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function sync() {
    setBusy(true); setMsg(null);
    try { const n = await change('/api/sync', { method: 'POST' }); setMsg(n.syncError ?? 'Hentet.'); } catch (err) { setMsg(errorMessage(err)); } finally { setBusy(false); }
  }
  const missing = s.players.filter((p) => !p.image);
  return (
    <div className="space-y-6">
      <div className="card p-5">
        <p className="mb-3 text-sm text-muted">Resultater hentes hvert 3. minut{s.syncedAt ? `, sidst ${ago(s.syncedAt)}` : ''}. Claude spørges kun, når du trykker på en kamp.</p>
        <div className="flex flex-wrap gap-2"><button onClick={() => void sync()} disabled={busy} className="btn-quiet"><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Hent nu</button>
          <a href="/api/backup" className="btn-quiet"><Download className="h-4 w-4" /> Hent backup</a></div>
        {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
      </div>
      <div><h2 className="mb-3 text-xl font-bold">Ret eller spørg om en kamp</h2>
        <ul className="card divide-y divide-line">{s.matches.filter((m) => (m.a && m.b) || m.id === 'r16-8').map((m) => (
          <li key={m.id}><Link to={`/kamp/${m.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-soft"><span className="font-semibold">{sideName(s, m, 'a')} – {sideName(s, m, 'b')}</span>
            <span className="shrink-0 text-xs text-muted">{m.done && !m.stats ? 'Mangler statistik' : !m.done && !m.prediction ? 'Uden bud' : ROUNDS[m.round]}</span></Link></li>))}</ul></div>
      {missing.length > 0 && <div><h2 className="mb-3 text-xl font-bold">Mangler billede</h2>
        <p className="flex flex-wrap gap-2">{missing.map((p) => <Link key={p.player.id} to={`/spiller/${p.player.id}`} className="rounded-full bg-soft px-3 py-2 text-sm font-semibold">{p.player.name}</Link>)}</p></div>}
    </div>
  );
}
