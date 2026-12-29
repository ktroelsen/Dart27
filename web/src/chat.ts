import type { Comment } from './api';

const KEY = 'dart27-chat-seen';
export const lastSeen = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const markSeen = (at: string) => { try { localStorage.setItem(KEY, at); } catch { /* private mode: the badge just stays */ } };

/** Messages from the others since this phone last had the chat open. */
export const unread = (list: Comment[], me: string | undefined, seen: string) =>
  list.filter((c) => c.by !== me && (!seen || new Date(c.at) > new Date(seen))).length;
