import type { User } from 'firebase/auth';

/**
 * The only accounts allowed to use this app. This list is the client-side half of
 * the gate; the authoritative copy lives in firestore.rules, so an account that is
 * not listed here can read and write nothing even if it obtains an auth token.
 */
export const ALLOWED_EMAILS = ['ntfishman@gmail.com'];

export function isAllowedUser(user: User | null): boolean {
  if (!user) return false;
  const email = user.email?.trim().toLowerCase();
  if (!email) return false;
  // Google sign-in always verifies the address; refusing unverified ones keeps a
  // provider that does not from being used to claim the allowed address.
  if (!user.emailVerified) return false;
  return ALLOWED_EMAILS.includes(email);
}

export const ACCESS_DENIED_MESSAGE =
  'This app is private. That account is not on the access list, so it has been signed out.';
