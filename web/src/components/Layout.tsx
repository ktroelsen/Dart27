import { GitFork, Home, MessageCircle, Radio, Shield, Trophy, Users, WifiOff, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth';
import { lastSeen, markSeen, unread } from '../chat';
import { useStateCtx } from '../state';
import Logo from './Logo';
import SettingsMenu from './SettingsMenu';

const nav: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Kampe', icon: Home },
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/traeet', label: 'Træet', icon: GitFork },
  { to: '/stilling', label: 'Stilling', icon: Trophy },
  { to: '/spillere', label: 'Spillere', icon: Users },
];

// Every page: mobile has no top bar (each page has its own heading) and a tab bar at the bottom;
// desktop has the same links in a top bar.
export default function Layout() {
  const { error, state } = useStateCtx();
  const { user } = useAuth();
  const main = useRef<HTMLElement>(null);
  const { pathname, hash } = useLocation();

  // The page scrolls inside <main>, so a new page starts at the top (a #hash and the chat scroll themselves).
  useEffect(() => { if (!hash && pathname !== '/chat') main.current?.scrollTo(0, 0); }, [pathname, hash]);

  // Reading the chat marks it as seen; elsewhere the menu shows how many new messages there are.
  const [seen, setSeen] = useState(lastSeen);
  const newest = state?.comments.at(-1)?.at;
  useEffect(() => { if (pathname === '/chat' && newest) { markSeen(newest); setSeen(newest); } }, [pathname, newest]);
  const news = pathname === '/chat' ? 0 : unread(state?.comments ?? [], user?.name, seen);
  const badge = (to: string) => to === '/chat' && news > 0 && (
    <span className="absolute -top-1.5 left-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[0.65rem] leading-none font-bold text-ink num">
      {news > 9 ? '9+' : news}<span className="sr-only"> nye beskeder</span></span>
  );

  return (
    <div className="flex h-full flex-col">
      <header className="hidden border-b border-line bg-surface md:block">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <NavLink to="/" aria-label="Til forsiden"><Logo /></NavLink>
          <nav className="flex items-center gap-1">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-soft text-accent' : 'text-muted hover:bg-soft hover:text-fg'
                  }`
                }
              >
                <span className="relative"><Icon className="h-4 w-4" />{badge(to)}</span>
                {label}
              </NavLink>
            ))}
            {user?.admin && (
              <NavLink to="/admin" className={({ isActive }) =>
                `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-soft text-accent' : 'text-muted hover:bg-soft hover:text-fg'}`}>
                <Shield className="h-4 w-4" /> Admin
              </NavLink>
            )}
            <div className="ml-2"><SettingsMenu /></div>
          </nav>
        </div>
      </header>

      {(error ?? state?.syncError) && (
        <p role="status" className="flex items-center justify-center gap-2 bg-chip-yellow px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-sm md:pt-2">
          <WifiOff className="h-4 w-4 shrink-0" /> {error ?? state?.syncError}
        </p>
      )}

      <main ref={main} className="flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10">
        <div className="mx-auto max-w-4xl px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-6 md:px-4 md:pt-10">
          {state ? <Outlet /> : <p className="py-20 text-center text-muted">Henter kampene…</p>}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[0.7rem] font-semibold ${isActive ? 'text-accent' : 'text-muted'}`}
          >
            <span className="relative"><Icon className="h-5 w-5" />{badge(to)}</span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** A page heading with the settings button on the right on mobile (desktop has it in the top bar). */
export function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl leading-tight font-bold tracking-tight break-words hyphens-auto sm:text-3xl md:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      <div className="md:hidden"><SettingsMenu /></div>
    </div>
  );
}
