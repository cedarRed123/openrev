import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectId = 'demo-frev-quiz-app-local';
const email = 'ntfishman@gmail.com';
const password = randomBytes(24).toString('base64url');
const authBase = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const emulatorBase = `http://127.0.0.1:9099/emulator/v1/projects/${projectId}`;
const viteBin = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));

async function post(path, body) {
  const response = await fetch(`${authBase}/${path}?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? response.statusText);
  return data;
}

async function signInOrCreate() {
  try {
    return await post('accounts:signUp', { email, password, returnSecureToken: true });
  } catch (error) {
    if (!String(error).includes('EMAIL_EXISTS')) throw error;
    return post('accounts:signInWithPassword', { email, password, returnSecureToken: true });
  }
}

async function ensureVerified(account) {
  if (account.emailVerified) return;
  await post('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: account.idToken });
  const response = await fetch(`${emulatorBase}/oobCodes`);
  const { oobCodes = [] } = await response.json();
  const code = oobCodes.find((item) => item.email === email && item.requestType === 'VERIFY_EMAIL')?.oobCode;
  if (!code) throw new Error('Auth Emulator did not provide an email-verification code.');
  await post('accounts:update', { oobCode: code });
}

async function main() {
  await ensureVerified(await signInOrCreate());
  const account = await signInOrCreate();
  const user = (await post('accounts:lookup', { idToken: account.idToken })).users?.[0];
  if (!user?.emailVerified) {
    throw new Error('Auth Emulator account was not email-verified.');
  }
  const vite = spawn(process.execPath, [viteBin, '--host', '127.0.0.1'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_USE_FIREBASE_EMULATORS: 'true',
      VITE_DEV_EMAIL: email,
      VITE_DEV_PASSWORD: password,
      VITE_FIREBASE_API_KEY: 'fake-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
      VITE_FIREBASE_PROJECT_ID: projectId,
      VITE_FIREBASE_STORAGE_BUCKET: `${projectId}.appspot.com`,
      VITE_FIREBASE_MESSAGING_SENDER_ID: '0',
      VITE_FIREBASE_APP_ID: '1:0:web:local',
    },
  });
  vite.on('exit', (code) => process.exit(code ?? 0));
}

main().catch((error) => {
  console.error(`Local Firebase setup failed: ${error.message}`);
  process.exitCode = 1;
});
