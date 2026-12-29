// A dartboard's two rings and the bull. Same drawing as scripts/gen-icons.mjs and public/favicon.svg.
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold tracking-tight ${className}`}>
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden>
        <rect width="64" height="64" rx="14" className="fill-accent" />
        <circle cx="32" cy="32" r="22" fill="none" strokeWidth="4" className="stroke-on-accent" />
        <circle cx="32" cy="32" r="12" fill="none" strokeWidth="4" className="stroke-on-accent" />
        <circle cx="32" cy="32" r="5" className="fill-gold" />
      </svg>
      Dart 27
    </span>
  );
}
