import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage, type Match } from '../api';
import { useAuth } from '../auth';
import { options, pick, possible } from '../bracket';
import Avatar from '../components/Avatar';
import { PageHeader } from '../components/Layout';
import Seed from '../components/Seed';
import { dayName, lastName, left, nameOf, pct, playerOf, ROUNDS, startText, time } from '../format';
import { useGame, useStateCtx } from '../state';
import { useNow } from './Home';

const POINTS = { R16: 1, QF: 3, SF: 6, F: 12 };
const FREE = ['r16-1', 'r16-2'];

export default function Tree() {
  const s = useGame();
  const { user } = useAuth();
  const { change } = useStateCtx();
  const now = useNow();
  const saved = s.brackets.find((b) => b.by === user?.name)?.picks ?? {};
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const matches = s.matches.filter((m) => m.round !== 'R32');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = !s.bracketLocked;
  const picks = mine ? draft ?? saved : s.brackets.find((b) => b.by === (who ?? user?.name))?.picks ?? {};
  const winnerOf = (m: Match) => (m.done ? (m.setsA > m.setsB ? m.a : m.b) : null);
  const effective = mine ? possible(matches, picks) : picks;
  const missing = matches.filter((m) => !effective[m.id]).length;
  const champion = effective['f-1'];

  async function save() {
    setBusy(true); setError(null);
    try { await change('/api/bracket', { method: 'PUT', json: { picks: effective } }); setDraft(null); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Træet til finalen" sub={mine ? `Tryk på dine vindere hele vejen frem. Lukker om ${left(s.bracketLock, now) ?? '0 min.'}` : 'Alles træer er låst. Grønt er rigtigt.'} />
      {!mine && s.brackets.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {s.brackets.map((b) => (
            <button key={b.by} aria-pressed={(who ?? user?.name) === b.by} onClick={() => setWho(b.by)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${(who ?? user?.name) === b.by ? 'bg-accent text-on-accent' : 'bg-soft'}`}>{b.by} · {b.points}</button>
          ))}
        </div>
      )}
      <div className="-mx-5 overflow-x-auto px-5 pb-3 md:mx-0 md:px-0">
        <div className="grid min-w-[58rem] grid-cols-4 gap-4">
          {(['R16', 'QF', 'SF', 'F'] as const).map((round) => (
            <div key={round} className="flex flex-col">
              <p className="mb-3 text-sm font-bold">{ROUNDS[round]} <span className="font-normal text-muted">{POINTS[round]} point</span></p>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {matches.filter((m) => m.round === round).map((m) => {
                  const [a, b] = mine ? options(m, s.matches, effective) : options(m, s.matches, {});
                  const w = winnerOf(m);
                  // Van Gerwen and Joyce meet first; only one of them plays this match.
                  const before = mine && a.length > 1 ? s.matches.find((x) => x.round === 'R32') : undefined;
                  return (
                    <div key={m.id} className="card p-2">
                      <p className="px-2 pb-1 text-[0.7rem] text-muted">{m.done ? 'Slut' : `${dayName(m.startUtc, now)}${m.startKnown ? ` ${startText(m)}` : ''}`}{FREE.includes(m.id) && ' · uden point'}</p>
                      {before && <Link to={`/kamp/${before.id}`} className="block px-2 py-1 text-xs font-semibold text-accent underline">Vinderen af kampen {dayName(before.startUtc, now).toLowerCase()} kl. {time(before.startUtc)}:</Link>}
                      {[a, b].map((ids, side) => ids.length === 0 ? <p key={side} className="flex min-h-11 items-center px-2 text-sm text-muted">Vælg i runden før</p>
                        : ids.map((id, i) => {
                          const chosen = effective[m.id] === id;
                          const tone = !chosen ? '' : w && !mine ? (w === id ? 'bg-chip-green' : 'bg-chip-red') : 'bg-accent text-on-accent';
                          const sep = before && (side === 1 ? 'mod' : i > 0 ? 'eller' : null);
                          return (<Fragment key={id}>
                            {sep && <p className={`px-2 text-xs text-muted ${side === 1 ? 'mt-1 border-t border-line pt-2 font-semibold' : ''}`}>{sep}</p>}
                            <button disabled={!mine || m.done} aria-pressed={chosen} onClick={() => setDraft(pick(effective, m.id, id))}
                              className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm ${chosen ? 'font-bold' : 'font-medium'} ${tone || (mine && !m.done ? 'hover:bg-soft' : '')} ${w && w !== id ? 'line-through opacity-60' : ''}`}>
                              <Avatar p={playerOf(s, id)} size="sm" /><span className="min-w-0 flex-1 truncate">{lastName(nameOf(s, id))}<Seed p={playerOf(s, id)} /></span>
                            </button>
                          </Fragment>);
                        }))}
                      {!mine && !m.done && picks[m.id] && !a.concat(b).includes(picks[m.id]) && <p className="px-2 pt-1 text-xs text-muted">Gæt: {lastName(nameOf(s, picks[m.id]))}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      {mine && (
        <div className="card mt-4 p-5">
          <p className="mb-3 font-bold">{champion ? `Din verdensmester: ${nameOf(s, champion)}` : `Du mangler ${missing} valg`}</p>
          {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
          <button onClick={() => void save()} disabled={busy || !draft} className="btn-primary w-full">{busy ? 'Gemmer…' : draft ? 'Gem mit træ' : Object.keys(saved).length ? 'Gemt' : 'Vælg vindere i træet'}</button>
          {s.bracketDone.length > 0 && <p className="mt-3 text-sm text-muted">Har udfyldt: {s.bracketDone.join(', ')}.</p>}
        </div>
      )}
      <Chances />
    </>
  );
}

function Chances() {
  const s = useGame();
  const rows = s.players.filter((p) => (p.chances['f-1'] ?? 0) > 0).sort((x, y) => (y.chances['f-1'] ?? 0) - (x.chances['f-1'] ?? 0));
  const reach = (p: (typeof rows)[number], round: string) => s.matches.filter((m) => m.round === round).reduce((n, m) => n + (p.chances[m.id] ?? 0), 0);
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">Chancen for at nå langt</h2>
      <p className="mt-1 mb-3 text-sm text-muted">Regnet gennem træet ud fra Claudes bud og spillernes styrke. Et skøn, ikke en facitliste.</p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm num">
          <thead><tr className="border-b border-line text-right text-xs text-muted"><th className="p-3 text-left font-semibold">Spiller</th><th className="p-3 font-semibold">Kvart</th><th className="p-3 font-semibold">Semi</th><th className="p-3 font-semibold">Finale</th><th className="p-3 font-semibold">Vinder</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.player.id} className="border-b border-line text-right last:border-0">
                <th scope="row" className="p-3 text-left font-semibold">{p.player.name}</th>
                <td className="p-3">{pct(reach(p, 'R16'))}</td><td className="p-3">{pct(reach(p, 'QF'))}</td><td className="p-3">{pct(reach(p, 'SF'))}</td><td className="p-3 font-bold text-accent">{pct(reach(p, 'F'))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
