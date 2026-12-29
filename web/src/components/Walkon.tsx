import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lastName } from '../format';
import { WALKONS, type Song } from '../walkons';

// One player for the whole app, so starting a song stops the one before.
let audio: HTMLAudioElement | undefined;
let playing: string | null = null;
const listeners = new Set<() => void>();
const set = (id: string | null) => { playing = id; listeners.forEach((l) => l()); };

function usePlayer(id: string, src: string) {
  const [, redraw] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const l = () => redraw((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); if (playing === id) { audio?.pause(); set(null); } };
  }, [id]);
  const on = playing === id;
  async function toggle() {
    audio?.pause();
    if (on) return set(null);
    setError(false);
    const a = (audio = new Audio(src));
    a.onended = () => { if (audio === a) set(null); };
    set(id);
    try { await a.play(); } catch {
      // Paused again before it got going is no error.
      if (audio === a && playing === id) { set(null); setError(true); }
    }
  }
  return { on, error, toggle };
}

/** The song a player walks on to. `small` is the button under the name on a match. */
export default function Walkon({ id, name, small }: { id: string; name: string; small?: boolean }) {
  const w = WALKONS[id];
  return w ? <SongButton id={id} song={w} label={`${name}s kendingsmelodi, ${w.title}`} note={`${lastName(name)} går ind til`} small={small} /> : null;
}

/** One song with a play button; `id` tells the songs apart. */
export function SongButton({ id, song: w, label: what, note, small }: { id: string; song: Song; label: string; note: string; small?: boolean }) {
  const { on, error, toggle } = usePlayer(id, w.preview);
  const Icon = on ? Pause : Play;
  const label = `${on ? 'Stop' : 'Afspil'} ${what}`;
  if (small) return (
    <button type="button" onClick={() => void toggle()} aria-label={label} className="mx-auto mt-2 flex min-h-10 max-w-full items-center gap-1.5 rounded-2xl bg-soft px-3 py-1.5 text-left text-xs leading-tight font-semibold">
      <Icon className="h-4 w-4 shrink-0 text-accent" /><span className="min-w-0 break-words">{error ? 'Kan ikke afspilles' : w.title}</span>
    </button>
  );
  return (
    <div className="card flex items-center gap-4 p-4">
      <button type="button" onClick={() => void toggle()} aria-label={label} className="btn-primary h-12 w-12 shrink-0 rounded-full p-0"><Icon className="h-5 w-5" /></button>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{note}</p>
        <p className="font-bold">{w.title}</p>
        <p className="text-sm text-muted">{w.artist} · <a href={w.url} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Apple Music</a></p>
        {error && <p role="alert" className="text-sm text-danger">Sangen kan ikke afspilles lige nu.</p>}
      </div>
    </div>
  );
}
