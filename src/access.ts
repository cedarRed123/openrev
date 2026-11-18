import type { User } from 'firebase/auth';

/**
 * Any Google account may sign in and study; each account only ever sees its own data. The
 * textbook scans, book index and course files are the owner's, so they sit in Storage behind
 * storage.rules. This list is the client-side half (it only decides what to show); the
 * authoritative copy is the email check in storage.rules and firestore.rules.
 */
export const OWNER_EMAILS = ['ntfishman@gmail.com'];

export function isOwner(user: User | null): boolean {
  const email = user?.email?.trim().toLowerCase();
  return !!user?.emailVerified && !!email && OWNER_EMAILS.includes(email);
}
