// Publishes the owner-only files to Storage under private/ (storage.rules lets only the owner read them):
//   private-assets/course-files.
// Uploads what changed (by MD5), deletes what no longer exists locally.
// Auth: Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS in CI, `gcloud auth application-default login` locally).
// Bucket: VITE_FIREBASE_STORAGE_BUCKET. Pass --dry to list what would change.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleAuth } from 'google-auth-library';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bucket = process.env.VITE_FIREBASE_STORAGE_BUCKET;
if (!bucket) throw new Error('Set VITE_FIREBASE_STORAGE_BUCKET.');
const dry = process.argv.includes('--dry');
const sources = [['private-assets/course-files', 'course-files']];
const TYPES = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.pdf': 'application/pdf' };

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

const local = new Map(); // object name -> file
for (const [dir, prefix] of sources) {
  const base = path.join(root, dir);
  try {
    for await (const file of walk(base)) local.set(`private/${prefix}/${path.relative(base, file).split(path.sep).join('/')}`, file);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    throw new Error(`${dir} is missing; check the path.`);
  }
}

const client = await new GoogleAuth({ scopes: 'https://www.googleapis.com/auth/devstorage.read_write' }).getClient();
const api = `https://storage.googleapis.com/storage/v1/b/${bucket}/o`;
const call = async (url, options = {}) => {
  const res = await client.request({ url, ...options, validateStatus: () => true });
  if (res.status >= 300) throw new Error(`${options.method ?? 'GET'} ${url} -> ${res.status} ${JSON.stringify(res.data)}`);
  return res.data;
};

const remote = new Map(); // object name -> md5 (base64)
let pageToken;
do {
  const data = await call(`${api}?prefix=private/&fields=items(name,md5Hash),nextPageToken${pageToken ? `&pageToken=${pageToken}` : ''}`);
  for (const item of data.items ?? []) remote.set(item.name, item.md5Hash);
  pageToken = data.nextPageToken;
} while (pageToken);

const upload = [];
for (const [name, file] of local) {
  const body = await readFile(file);
  if (remote.get(name) !== createHash('md5').update(body).digest('base64')) upload.push([name, file, body]);
}
const stale = [...remote.keys()].filter((name) => !local.has(name));
console.log(`${local.size} local, ${upload.length} to upload, ${stale.length} to delete.`);
if (dry) process.exit(0);

async function pool(items, run, size = 8) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { for (let item; (item = queue.shift()); ) await run(item); }));
}
await pool(upload, ([name, file, body]) => call(`https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=media&name=${encodeURIComponent(name)}`, {
  method: 'POST',
  headers: { 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' },
  body,
}));
await pool(stale, (name) => call(`${api}/${encodeURIComponent(name)}`, { method: 'DELETE' }));
console.log('Private files are up to date.');
