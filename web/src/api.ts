// Thin fetch wrapper. Auth is a same-origin HttpOnly cookie, so nothing to attach here.
export class ApiError extends Error {
  // detail: the server's explanation (ProblemDetails 'detail', or a plain-text body), if any.
  constructor(public status: number, message: string, public detail?: string) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      headers: json !== undefined ? { 'Content-Type': 'application/json', ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'offline', 'Ingen forbindelse. Prøv igen, når du har net.');
  }
  // Read as text first: some endpoints answer with an empty body.
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`, problemDetail(text));
  return (text ? JSON.parse(text) : undefined) as T;
}

export function problemDetail(text: string) {
  if (!text) return undefined;
  try {
    const body = JSON.parse(text);
    return typeof body === 'string' ? body : (body.detail ?? body.title);
  } catch {
    return text.length < 300 ? text : undefined;
  }
}

export function errorMessage(err: unknown, fallback = 'Noget gik galt. Prøv igen.') {
  if (err instanceof ApiError) {
    if (err.status === 403) return err.detail ?? 'Det kræver admin-koden.';
    return err.detail ?? fallback;
  }
  return fallback;
}

export type Me = { name: string; admin: boolean };

// Mirrors src/Dart27.Api/Game/Models.cs and Views.cs (camelCase JSON, enums as strings). A new field goes in both.
export type Round = 'R32' | 'R16' | 'QF' | 'SF' | 'F';
export type Most = 'A' | 'B' | 'Equal';

export type Player = {
  id: string; name: string; country: string; seed: number | null; nickname: string | null; born: string | null;
  home: string | null; darts: string | null; best: string | null; bio: string | null; titles: string[];
};
/** chances: match id → the chance of winning it (0–1). image: version of the uploaded picture. */
export type PlayerView = { player: Player; image: number | null; chances: Record<string, number> };

export type Points = { winner: number; score: number; over180: number; high: number; most180: number; nine: number; total: number };
export type GuessInput = {
  winner: string; loserSets: number; over180: boolean | null; high: number | null; most180: Most | null; nineDarter: boolean | null;
};
export type Guess = GuessInput & { by: string; winnerSets: number; late: boolean; points: Points | null };
export type Stats = { t180A: number | null; t180B: number | null; high: number | null; nineDarter: boolean | null; source?: string | null; manual?: boolean };
/** What Claude read on a screenshot; saved only when the admin says so. */
export type Screenshot = { finished: boolean; setsA: number | null; setsB: number | null; t180A: number | null; t180B: number | null; high: number | null };
export type Prediction = {
  at: string; winA: number; setsA: number; setsB: number; expected180: number; most180: Most; high: number; nineChance: number;
  summary: string; reasons: string[]; headToHead: string | null; formA: string | null; formB: string | null; sources: { title: string; url: string }[];
};
export type Match = {
  id: string; round: Round; index: number; a: string | null; b: string | null;
  /** Who can still end up on each side. */
  canA: string[]; canB: string[];
  startUtc: string; startKnown: boolean; no: number | null; setsA: number; setsB: number; sets: [number, number][];
  avgA: number | null; avgB: number | null; done: boolean; manual: boolean; locked: boolean; started: boolean; held: boolean; line180: number; firstTo: number;
  /** What a right guess on each side is worth; together 6. */
  winPointsA: number; winPointsB: number;
  stats: Stats | null; prediction: Prediction | null;
  /** Your own, and everyone's once the match has locked; guessed is always everyone who has. */
  guesses: Guess[]; guessed: string[];
};
export type Played = { no: number; round: number; date: string; a: string; b: string; setsA: number; setsB: number; avgA: number | null; avgB: number | null };
export type TableRow = { name: string; points: number; matchPoints: number; bracketPoints: number; winners: number; exact: number; guesses: number };
export type Bracket = { by: string; picks: Record<string, string>; points: number };
export type Comment = { id: string; matchId: string | null; by: string; text: string; at: string };

export type State = {
  version: number; now: string; matches: Match[]; players: PlayerView[]; played: Played[]; table: TableRow[]; brackets: Bracket[]; bracketDone: string[];
  bracketLock: string; bracketLocked: boolean; comments: Comment[]; pending: { matchId: string; at: string } | null; predictError: { matchId: string; text: string } | null;
  /** GitHub's page with the "Run workflow" button; null when the server can start it itself. */
  predictUrl: string | null; syncedAt: string | null; syncError: string | null;
};
