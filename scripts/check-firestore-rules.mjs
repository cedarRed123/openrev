// Proves firestore.rules against the Firestore emulator: run with
//   pnpm exec firebase emulators:exec --project demo-openrev-rules --only firestore "node scripts/check-firestore-rules.mjs"
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';

const OWNER_EMAIL = 'ntfishman@gmail.com';
const env = await initializeTestEnvironment({
  projectId: 'demo-openrev-rules',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});

const alice = env.authenticatedContext('alice', { email: 'alice@example.com', email_verified: true }).firestore();
const bob = env.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
const owner = env.authenticatedContext('owner', { email: OWNER_EMAIL, email_verified: true }).firestore();
const ownerUnverified = env.authenticatedContext('fake', { email: OWNER_EMAIL, email_verified: false }).firestore();
const anon = env.unauthenticatedContext().firestore();

let failures = 0;
async function check(name, promise) {
  try {
    await promise;
    console.log(`ok   ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}\n     ${error.message.split('\n')[0]}`);
  }
}

// Seed a user doc that carries a field from an older app version, written around the rules.
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/alice'), { legacyField: 1 }));
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/alice/wordbank/f1'), { a: 1 }));
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'appMetadata/release'), { version: 'x' }));

// users/{uid}
await check('own user doc: merge allowed fields over legacy data', assertSucceeds(setDoc(doc(alice, 'users/alice'), { folders: [], foundationsVersion: 2 }, { merge: true })));
await check('own user doc: aiSettings', assertSucceeds(setDoc(doc(alice, 'users/alice'), { aiSettings: { provider: 'none' } }, { merge: true })));
await check('own user doc: create with allowed fields', assertSucceeds(setDoc(doc(bob, 'users/bob'), { folderSort: 'name', playlistDone: [], completedChapters: [] })));
await check('own user doc: unknown field rejected', assertFails(setDoc(doc(alice, 'users/alice'), { junk: 'x' }, { merge: true })));
await check('own user doc: create with unknown field rejected', assertFails(setDoc(doc(owner, 'users/owner'), { junk: 'x' })));
await check('own user doc: read', assertSucceeds(getDoc(doc(alice, 'users/alice'))));
await check("other user's doc: read rejected", assertFails(getDoc(doc(bob, 'users/alice'))));
await check("other user's doc: write rejected", assertFails(setDoc(doc(bob, 'users/alice'), { folders: [] }, { merge: true })));
await check('signed out: read rejected', assertFails(getDoc(doc(anon, 'users/alice'))));

// Subcollections the app writes
for (const [path, data] of [
  ['chats/1_a_q', { chapter: 1, messages: [] }],
  ['coach/main', { messages: [], memory: '' }],
  ['progress/1', { chapter: 1, attempts: [] }],
  ['srs/terms0', { records: {} }],
  ['srs/migrations', { wordbank: true }],
  ['studyEvents/2026-11-23', { events: arrayUnion({ t: 1 }) }],
  ['testGrades/main', { grades: { 1: 90 } }],
]) {
  await check(`own ${path}: write`, assertSucceeds(setDoc(doc(alice, `users/alice/${path}`), data, { merge: true })));
}
await check('own progress: list', assertSucceeds(getDocs(collection(alice, 'users/alice/progress'))));
await check("other user's progress: list rejected", assertFails(getDocs(collection(bob, 'users/alice/progress'))));
await check('unknown collection: write rejected', assertFails(setDoc(doc(alice, 'users/alice/junk/x'), { a: 1 })));
await check('nested collection: write rejected', assertFails(setDoc(doc(alice, 'users/alice/chats/x/deeper/y'), { a: 1 })));
await check('overlong document id: rejected', assertFails(setDoc(doc(alice, `users/alice/chats/${'x'.repeat(201)}`), { a: 1 })));
await check('legacy wordbank: read', assertSucceeds(getDocs(collection(alice, 'users/alice/wordbank'))));
await check('legacy wordbank: write rejected', assertFails(setDoc(doc(alice, 'users/alice/wordbank/f2'), { a: 1 })));

// Account deletion (src/accountData.ts)
await check('account deletion: legacy wordbank doc', assertSucceeds(deleteDoc(doc(alice, 'users/alice/wordbank/f1'))));
await check('account deletion: chats doc', assertSucceeds(deleteDoc(doc(alice, 'users/alice/chats/1_a_q'))));
await check('account deletion: user doc', assertSucceeds(deleteDoc(doc(alice, 'users/alice'))));
await check("account deletion: other user's doc rejected", assertFails(deleteDoc(doc(alice, 'users/bob'))));

// Owner-only book indexes
await check('bookIndexes: owner read', assertSucceeds(getDoc(doc(owner, 'bookIndexes/f1'))));
await check('bookIndexes: owner write', assertSucceeds(setDoc(doc(owner, 'bookIndexes/f1/docs/d1'), { a: 1 })));
await check('bookIndexes: other user rejected', assertFails(getDoc(doc(alice, 'bookIndexes/f1'))));
await check('bookIndexes: unverified owner email rejected', assertFails(getDoc(doc(ownerUnverified, 'bookIndexes/f1'))));

// Release marker
await check('release marker: signed-in get', assertSucceeds(getDoc(doc(alice, 'appMetadata/release'))));
await check('release marker: signed-out get rejected', assertFails(getDoc(doc(anon, 'appMetadata/release'))));
await check('release marker: write rejected', assertFails(setDoc(doc(alice, 'appMetadata/release'), { version: 'evil' })));
await check('release marker: list rejected', assertFails(getDocs(collection(alice, 'appMetadata'))));

// Everything else
await check('unknown top-level collection rejected', assertFails(setDoc(doc(alice, 'junk/x'), { a: 1 })));

await env.cleanup();
if (failures) {
  console.error(`\n${failures} rule check(s) failed.`);
  process.exit(1);
}
console.log('\nAll Firestore rule checks passed.');
