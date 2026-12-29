import { pct } from '../format';

/** Claude's chance for each side, as one split bar with the numbers written out. */
export default function ChanceBar({ a }: { a: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm font-bold num">
        <span className="text-side-a">{pct(a)}</span>
        <span className="text-xs font-semibold text-muted">Claudes bud</span>
        <span className="text-side-b">{pct(1 - a)}</span>
      </div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        <span className="bg-side-a" style={{ width: `${a * 100}%` }} />
        <span className="flex-1 bg-side-b" />
      </div>
    </div>
  );
}
