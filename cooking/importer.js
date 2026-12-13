// Fetches a recipe page and pulls out the recipe. Used by server.js locally and api/import.js on Vercel.
import { extractRecipeFromHtml } from './js/parse.js';

function isPublicHttpUrl(u) {
  try {
    const url = new URL(u);
    if (!/^https?:$/.test(url.protocol)) return false;
    // don't let the importer be used to poke at the local network
    const h = url.hostname;
    return !(h === 'localhost' || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.endsWith('.local') || h.includes(':'));
  } catch { return false; }
}

export async function importRecipe(target) {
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

