import type { PlayerView } from '../api';
import { initials } from '../format';

const SIZES = { sm: 'h-9 w-9 text-xs', md: 'h-14 w-14 text-base', lg: 'h-24 w-24 text-2xl sm:h-32 sm:w-32 sm:text-3xl', xl: 'h-36 w-36 text-4xl' };

/** The player's picture, or the initials until one is uploaded. */
export default function Avatar({ p, size = 'md', side }: { p?: PlayerView; size?: keyof typeof SIZES; side?: 'a' | 'b' }) {
  const ring = side === 'a' ? 'ring-side-a' : side === 'b' ? 'ring-side-b' : 'ring-line';
  const cls = `${SIZES[size]} shrink-0 rounded-full ring-2 ${ring}`;
  if (p?.image) {
    return <img src={`/api/images/${p.player.id}?v=${p.image}`} alt="" className={`${cls} bg-soft object-cover`} />;
  }
  return <span aria-hidden className={`${cls} grid place-items-center bg-soft font-bold text-muted`}>{p ? initials(p.player.name) : '?'}</span>;
}
