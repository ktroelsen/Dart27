import { ArrowLeft, ImagePlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { errorMessage } from '../api';
import { useAuth } from '../auth';
import Avatar from '../components/Avatar';
import MatchCard from '../components/MatchCard';
import Path from '../components/Path';
import Walkon from '../components/Walkon';
import { age, COUNTRIES, pct, playerOf } from '../format';
import { shrink } from '../image';
import { useGame, useStateCtx } from '../state';
import { isOut } from './Players';

export default function PlayerPage() {
  const { id } = useParams();
  const s = useGame();
  const { user } = useAuth();
  const { change } = useStateCtx();
  const [msg, setMsg] = useState<string | null>(null);
  const v = playerOf(s, id ?? null);
  if (!v) return <p>Spilleren findes ikke. <Link to="/spillere" className="text-accent underline">Alle spillere</Link></p>;
  const p = v.player;
  const next = s.matches.find((m) => !m.done && (m.a === p.id || m.b === p.id));

  async function upload(file?: File) {
    if (!file) return;
    setMsg('Gemmer billedet…');
    try { await change(`/api/images/${p.id}`, { method: 'PUT', body: await shrink(file) }); setMsg(null); } catch (err) { setMsg(errorMessage(err, 'Billedet kunne ikke læses.')); }
  }
  const facts: [string, string | null][] = [
    ['Alder', p.born ? `${age(p.born)} år` : null], ['Fra', p.home], ['Pile', p.darts], ['Bedste VM', p.best], ['Seedet', p.seed ? `Nr. ${p.seed}` : 'Useedet'],
    ['Vinder VM', isOut(s, v) ? 'Ude af turneringen' : pct(v.chances['f-1'] ?? 0)],
  ];
  return (
    <>
      <Link to="/spillere" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted"><ArrowLeft className="h-4 w-4" /> Spillere</Link>
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <Avatar p={v} size="xl" />
        <div><h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{p.name}</h1><p className="mt-1 text-lg text-muted">{p.nickname ? `“${p.nickname}”, ` : ''}{COUNTRIES[p.country]}</p>
          {user?.admin && (
            <label className="btn-quiet mt-3 cursor-pointer text-sm"><ImagePlus className="h-4 w-4" /> {v.image ? 'Skift billede' : 'Tilføj billede'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} /></label>
          )}
          {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}</div>
      </div>
      <div className="mt-6"><Walkon key={p.id} id={p.id} name={p.name} /></div>
      {p.bio && <p className="mt-6 text-lg leading-relaxed">{p.bio}</p>}
      <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">{facts.filter(([, x]) => x).map(([k, x]) => <div key={k} className="card p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-bold">{x}</dd></div>)}</dl>
      {p.titles.length > 0 && <><h2 className="mt-8 mb-3 text-xl font-bold">Største titler</h2><p className="flex flex-wrap gap-2">{p.titles.map((t) => <span key={t} className="rounded-full bg-chip-yellow px-3 py-1.5 text-sm font-semibold">{t}</span>)}</p></>}
      <h2 className="mt-8 mb-3 text-xl font-bold">Ved dette VM</h2>
      <div className="grid items-start gap-3 sm:grid-cols-2"><Path id={p.id} />{next && <MatchCard m={next} />}</div>
    </>
  );
}
