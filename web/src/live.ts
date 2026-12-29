import type { Guess, Match } from './api';

/** Under way: started by the admin, or there are sets on the board. */
export const isLive = (m: Match) => !m.done && (m.started || m.setsA + m.setsB > 0 || m.sets.length > 0);

/** Can the exact result still come true? The one they expect to lose may not have won more sets than guessed. */
export const stillOn = (m: Match, g: Pick<Guess, 'winner' | 'loserSets'>) => (g.winner === m.a ? m.setsB : m.setsA) <= g.loserSets;
