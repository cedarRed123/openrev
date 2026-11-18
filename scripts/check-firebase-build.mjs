// node scripts/check-firebase-build.mjs
import assert from 'node:assert/strict';
import { resolveConfig } from 'vite';

const key = 'VITE_FIREBASE_API_KEY';
const previous = process.env[key];
try {
  process.env[key] = '';
  await assert.rejects(resolveConfig({}, 'build'), /Missing Firebase build configuration: VITE_FIREBASE_API_KEY/);
  await resolveConfig({}, 'serve'); // Local dev remains available without production config.
} finally {
  if (previous === undefined) delete process.env[key];
  else process.env[key] = previous;
}
await resolveConfig({}, 'build');
console.log('Firebase build configuration: missing key blocked; configured build accepted.');
