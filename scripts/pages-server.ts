import { readFile, stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
};

async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => undefined))?.isFile() ?? false;
}

async function isDirectory(path: string): Promise<boolean> {
  return (await stat(path).catch(() => undefined))?.isDirectory() ?? false;
}

type Resolution = { file: string; status: 200 | 404 } | { redirect: string };

async function resolve(root: string, base: string, pathname: string): Promise<Resolution> {
  const notFound = { file: join(root, '404.html'), status: 404 } as const;
  if (!pathname.startsWith(base)) return notFound;
  const relative = normalize(decodeURIComponent(pathname.slice(base.length)));
  if (relative.startsWith('..')) return notFound;
  const path = join(root, relative);
  if (pathname.endsWith('/')) {
    const index = join(path, 'index.html');
    return (await isFile(index)) ? { file: index, status: 200 } : notFound;
  }
  if (await isFile(path)) return { file: path, status: 200 };
  if (await isFile(`${path}.html`)) return { file: `${path}.html`, status: 200 };
  if (await isDirectory(path)) return { redirect: `${pathname}/` };
  return notFound;
}

/**
 * Serves a build the way GitHub Pages does: files as they are, `/x` from `x.html`, a folder
 * redirected to its trailing-slash URL and answered by its `index.html`, anything else with
 * `404.html` and status 404. `base` is the URL prefix the build was made for (`BASE_PATH`).
 */
export function createPagesServer(root: string, base = '/'): Server {
  return createServer((request, response) => {
    const { pathname, search } = new URL(request.url ?? '/', 'http://localhost');
    void resolve(root, base, pathname).then(async (resolution) => {
      if ('redirect' in resolution) {
        response.writeHead(301, { location: `${resolution.redirect}${search}` }).end();
        return;
      }
      const body = await readFile(resolution.file);
      const type = CONTENT_TYPES[extname(resolution.file)] ?? 'application/octet-stream';
      response.writeHead(resolution.status, { 'content-type': type }).end(body);
    });
  });
}

if (import.meta.filename === process.argv[1]) {
  const port = Number(process.argv[2] ?? 4180);
  const base = process.env.BASE_PATH ?? '/';
  createPagesServer(join(import.meta.dirname, '..', 'dist'), base).listen(port, () => {
    console.log(`Serving dist/ like GitHub Pages at http://localhost:${String(port)}${base}`);
  });
}
