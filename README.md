# orev

A Firebase-backed study app for course quizzes, flashcards, grammar and foundations practice, reading, and study statistics. Flashcards include Learn, Match, Test, and Write modes.

Deployed on Firebase Hosting at https://openrev-app.web.app. Any Google account can sign in and study; progress is private to each account.

## Development

```powershell
pnpm install
pnpm run dev:local
```

`dev:local` starts the local Auth and Firestore emulators and the Vite development server. Use **Sign in locally** in the app.

## Build and deploy

Each checkout or Git worktree needs its own ignored `.env` containing the Firebase web app configuration from `.env.example`. Git does not copy `.env` into new worktrees. Production builds fail if any required Firebase configuration value is missing.

```powershell
node scripts/check-firebase-build.mjs
pnpm run build
firebase deploy
```

Firebase Hosting's live channel is configured to retain five releases; older website builds are automatically scheduled for deletion. This setting lives in Firebase, outside `firebase.json`, and does not delete accounts or Firestore study progress. To change it: Firebase console → Hosting → Release history → Release storage settings.

If a deployment breaks startup, restore a known working release from Hosting's Release history, then fix and rebuild the app. A storage-quota error can block a new upload; restoring an existing release does not require uploading another build.

## GitHub Actions deploy

`.github/workflows/ci-deploy.yml` builds on every push and pull request, and deploys to Firebase (Hosting + Firestore rules/indexes) on pushes to `main`.

One-time setup in GitHub → Settings → Secrets and variables → Actions:

- `FIREBASE_SERVICE_ACCOUNT`: JSON key of a service account for project `openrev-app` with the roles Firebase Hosting Admin, Cloud Datastore Index Admin (or Firebase Rules Admin), Storage Object Admin, and Service Usage Consumer. Create it in Google Cloud Console → IAM → Service Accounts.
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`: the web app config values from Firebase console → Project settings (same as `.env.example`).

The deploy job stamps the Git commit into Hosting's HTML. After both Hosting domains serve that commit, it writes the same commit to `appMetadata/release`. The existing CI account needs Firestore's `datastore.entities.create` and `datastore.entities.update` permissions for this write. Signed-in clients listen to that document and check Hosting directly when the page becomes active or reconnects. They reload the current route as soon as a new release is confirmed, even during study, and verify the stamp in the newly loaded page.

## Book index

Removed from this repo (openrev). The textbook scans, OCR index and PDFs are not stored here; the Read pages stay owner-only and show nothing until files are uploaded to Storage under `private/` (needs the Blaze plan).
