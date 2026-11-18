import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * `virtual:chapter-index`: one row per src/data/chapter*.json (number, label, title, question counts), built
 * from the files themselves so it cannot drift. Home and the shell read this instead of every chapter.
 */
function chapterIndexPlugin(): Plugin {
  const dir = resolve(process.cwd(), 'src/data');
  return {
    name: 'chapter-index',
    resolveId: (id) => (id === 'virtual:chapter-index' ? '\0virtual:chapter-index' : undefined),
    load(id) {
      if (id !== '\0virtual:chapter-index') return undefined;
      const rows = readdirSync(dir)
        .filter((file) => /^chapter.*\.json$/.test(file))
        .map((file) => {
          this.addWatchFile(join(dir, file));
          const c = JSON.parse(readFileSync(join(dir, file), 'utf8'));
          const sections = c.sections.map((s: { id: string; title: string; questions: unknown[] }) => ({ id: s.id, title: s.title, count: s.questions.length }));
          return { chapter: c.chapter, file, sourceFile: c.sourceFile, title: c.title, label: c.label, total: sections.reduce((n: number, s: { count: number }) => n + s.count, 0), sections };
        })
        .sort((a, b) => a.chapter - b.chapter);
      return `export default ${JSON.stringify(rows)};`;
    },
  };
}

/**
 * Dev only, and only against the emulators (there is no Storage emulator): serves the owner-only files from disk
 * at `/__private/<path>`, mirroring what scripts/upload-private.mjs puts under `private/` in Storage.
 */
function privateDevPlugin(): Plugin {
  const roots = ['.private', 'private-assets'].map((dir) => resolve(process.cwd(), dir));
  return {
    name: 'private-dev-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__private', (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, '');
        const file = roots.map((root) => resolve(root, rel)).find((f) => roots.some((root) => f.startsWith(root + sep)) && existsSync(f));
        if (!file) { next(); return; }
        res.setHeader('Content-Type', mimeOf(file));
        res.end(readFileSync(file));
      });
    },
  };
}
const MIME: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.pdf': 'application/pdf' };
const mimeOf = (file: string): string => MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';

// Honour a port handed down by the environment so the dev server can be started
// alongside others; falls back to Vite's default.
export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_FIREBASE_');
    const missing = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID']
      .map((key) => `VITE_FIREBASE_${key}`)
      .filter((key) => !env[key]?.trim());
    if (missing.length) throw new Error(`Missing Firebase build configuration: ${missing.join(', ')}. Configure .env in this checkout before deploying.`);
  }
  return {
  plugins: [chapterIndexPlugin(), privateDevPlugin()],
  server: {
    port: Number(process.env.PORT) || 5173,
  },
  };
});
