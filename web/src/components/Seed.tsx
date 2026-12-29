import type { PlayerView } from '../api';

/** The seeding after a name, "(1)"; nothing for an unseeded player. */
export default function Seed({ p }: { p: PlayerView | undefined }) {
  return p?.player.seed ? <span className="font-normal opacity-70 num"><span aria-hidden>{'\u00a0'}({p.player.seed})</span><span className="sr-only">, seedet {p.player.seed}</span></span> : null;
}
