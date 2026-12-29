import type { Match, PlayerView, Round, State } from './api';

/** "Kasper Thomsen" → "KT", "kt" → "KT". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Always Danish time, whatever the phone is set to.
const TZ = 'Europe/Copenhagen';
export const time = (iso: string) => new Date(iso).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
export const dayKey = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: TZ });

/** "I dag", "I morgen", else "fredag 1. januar". */
export function dayName(iso: string, now = new Date()): string {
  const key = dayKey(iso);
  if (key === dayKey(now.toISOString())) return 'I dag';
  if (key === dayKey(new Date(now.getTime() + 24 * 3600_000).toISOString())) return 'I morgen';
  const s = new Date(iso).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  return s[0].toUpperCase() + s.slice(1);
}

/** The start is an estimate; before the order of play is known it is only "from". */
export const startText = (m: Match) => (!m.startKnown ? 'Tid følger' : `${m.no ? 'ca.' : 'fra'} kl. ${time(m.startUtc)}`);

/** "nu", "for 4 min. siden", else day and time. */
export function ago(iso: string, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'nu';
  if (minutes < 60) return `for ${minutes} min. siden`;
  if (minutes < 6 * 60) return `for ${Math.floor(minutes / 60)} t. siden`;
  const day = dayName(iso, now);
  return `${day === 'I dag' ? 'i dag' : new Date(iso).toLocaleDateString('da-DK', { day: 'numeric', month: 'short', timeZone: TZ })} kl. ${time(iso)}`;
}

/** Time left until the guesses lock: "2 d. 3 t.", "4 t. 12 min.", "9 min."; null when it has passed. */
export function left(iso: string, now = new Date()): string | null {
  const min = Math.ceil((new Date(iso).getTime() - now.getTime()) / 60000);
  if (min <= 0) return null;
  if (min < 60) return `${min} min.`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} t. ${min % 60} min.`;
  return `${Math.floor(min / 1440)} d. ${Math.floor((min % 1440) / 60)} t.`;
}

export const ROUNDS: Record<Round, string> = { R32: '3. runde', R16: 'Ottendedelsfinale', QF: 'Kvartfinale', SF: 'Semifinale', F: 'Finale' };
export const COUNTRIES: Record<string, string> = {
  ENG: 'England', NOR: 'Norge', NED: 'Holland', GER: 'Tyskland', NIR: 'Nordirland', SCO: 'Skotland',
};

export const pct = (p: number) => (p > 0 && p < 0.01 ? '<1\u00a0%' : `${Math.round(p * 100)}\u00a0%`);
export const dec = (n: number) => n.toLocaleString('da-DK', { maximumFractionDigits: 2 });
export const playerOf = (s: State, id: string | null): PlayerView | undefined => s.players.find((p) => p.player.id === id);
export const nameOf = (s: State, id: string | null) => playerOf(s, id)?.player.name ?? '?';
/** "van Gerwen", "Littler", "Smith". */
export const lastName = (name: string) => name.split(' ').slice(1).join(' ') || name;

/** Known name, else the ones it can still be: "van Gerwen / Joyce", or "Vinder af …" when there are many. */
export function sideName(s: State, m: Match, side: 'a' | 'b'): string {
  const id = side === 'a' ? m.a : m.b;
  if (id) return nameOf(s, id);
  const can = side === 'a' ? m.canA : m.canB;
  return can.length <= 2 ? can.map((c) => lastName(nameOf(s, c))).join(' / ') : 'Ikke fundet endnu';
}

/** Age on a date. */
export function age(born: string, on = new Date()): number {
  const b = new Date(born);
  const had = on.getMonth() > b.getMonth() || (on.getMonth() === b.getMonth() && on.getDate() >= b.getDate());
  return on.getFullYear() - b.getFullYear() - (had ? 0 : 1);
}
