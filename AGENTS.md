# openrev

Multi-user study app. Firebase project `openrev-app` (Hosting + Firestore), repo `cedarRed123/openrev`. This is a separate project from frev: never use the frev Firebase project or repo from here.

- Any Google account can sign in; each account only reaches its own `users/{uid}` data (`firestore.rules`).
- Owner-only material (`private/` in Storage, `storage.rules`) is read-locked to the verified owner address. Storage needs the Blaze plan, so it is not deployed.
- CI (`.github/workflows/ci-deploy.yml`): PRs build; pushes to `main` deploy Hosting and Firestore to `openrev-app`.
- Firestore rules are proven by `scripts/check-firestore-rules.mjs` (CI runs it on the emulator; locally: `pnpm exec firebase emulators:exec --project demo-openrev-rules --only firestore "node scripts/check-firestore-rules.mjs"`). Add a check there when the app writes a new field or collection, or the deployed rules will reject it.
- Local testing: `pnpm run dev:local` (Auth + Firestore emulators, project `demo-frev-quiz-app-local`), then **Sign in locally**.
- Never commit textbook scans, PDFs or other copyrighted course material.
