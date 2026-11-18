import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';

const release = process.env.GITHUB_SHA;
if (!/^[a-f0-9]{40}$/.test(release ?? '')) throw new Error('GITHUB_SHA must be a full commit SHA');
const tag = `<meta name="frev-release" content="${release}">`;
const project = 'openrev-app';
const origins = [`https://${project}.web.app`, `https://${project}.firebaseapp.com`];

switch (process.argv[2]) {
  case 'stamp': {
    const file = new URL('../dist/index.html', import.meta.url);
    const html = await readFile(file, 'utf8');
    if (!html.includes('</head>')) throw new Error('Missing <head> in the built entry page');
    await writeFile(file, html.replace('</head>', `  ${tag}\n</head>`));
    break;
  }
  case 'publish': {
    // Clients can arrive on either Hosting domain. Let the CDN catch up before notifying them.
    async function servesRelease(origin) {
      try {
        const response = await fetch(origin + '/', {
          headers: { 'Cache-Control': 'no-cache' },
          signal: AbortSignal.timeout(8000),
        });
        return response.ok && (await response.text()).includes(tag);
      } catch {
        return false;
      }
    }
    let ready = false;
    for (let i = 0; i < 8; i++) {
      if (i > 0) await setTimeout(4000);
      if ((await Promise.all(origins.map(servesRelease))).every(Boolean)) {
        ready = true;
        break;
      }
    }
    if (!ready) throw new Error('Hosting is not yet serving this release on both domains');

    const { GoogleAuth } = await import('google-auth-library');
    const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });
    const client = await auth.getClient();
    await client.request({
      method: 'PATCH',
      url: `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/appMetadata/release`,
      data: { fields: { version: { stringValue: release } } },
    });
    console.log(`Published Hosting release ${release}`);
    break;
  }
  default:
    throw new Error('Expected stamp or publish');
}
