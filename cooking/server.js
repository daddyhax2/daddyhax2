// Serves the app and does one job the browser can't: fetch a recipe page from
// another site (browsers block that) and pull out the recipe.
//   npm start  ->  http://localhost:8080
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRecipeFromHtml } from './js/parse.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

function isPublicHttpUrl(u) {
  try {
    const url = new URL(u);
    if (!/^https?:$/.test(url.protocol)) return false;
    // don't let the importer be used to poke at the local network
    const h = url.hostname;
    return !(h === 'localhost' || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.endsWith('.local') || h.includes(':'));
  } catch { return false; }
}

async function importRecipe(target) {
  if (!isPublicHttpUrl(target) && !(process.env.ALLOW_LOCAL_IMPORT && /^http:\/\/127\.0\.0\.1:/.test(target))) return [400, { error: 'That doesn’t look like a recipe link.' }];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(target, {
      signal: ctrl.signal, redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; Stovetop recipe importer)', accept: 'text/html' },
    });
    if (!res.ok) return [502, { error: `The site answered ${res.status}. Try “Paste text” instead.` }];
    const html = (await res.text()).slice(0, 5_000_000);
    const recipe = extractRecipeFromHtml(html, res.url || target);
    if (!recipe) return [422, { error: 'No recipe data found on that page. Try “Paste text” instead.' }];
    return [200, recipe];
  } catch (e) {
    return [502, { error: e.name === 'AbortError' ? 'The site took too long.' : 'Couldn’t reach that site.' }];
  } finally { clearTimeout(timer); }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/import') {
    const [status, body] = await importRecipe(url.searchParams.get('url') || '');
    res.writeHead(status, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(body));
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || /[/\\](node_modules|test|\.)/.test(file.slice(ROOT.length))) { res.writeHead(404); return res.end(); }
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, () => console.log(`Stovetop running at http://localhost:${PORT}`));
