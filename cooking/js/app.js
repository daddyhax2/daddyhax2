import { recipes, meta, uid, exportAll, importAll } from './store.js';
import {
  parseIngredient, formatIngredient, findTimers, formatMinutes, mergeIngredients,
  AISLES, aisleFor, normalizeName, parseRecipeText, extractRecipeFromHtml,
} from './parse.js';

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  fwd: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
  paste: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
};

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

function hue(str) { let x = 0; for (const c of String(str)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 360; }
function thumbHtml(r, cls = 'thumb') {
  const bg = `background:linear-gradient(135deg,hsl(${hue(r.title)} 70% 62%),hsl(${(hue(r.title) + 40) % 360} 75% 52%))`;
  const letter = `<div class="letter" style="${bg}">${h((r.title || '?').trim()[0]?.toUpperCase())}</div>`;
  return `<div class="${cls}">${letter}${r.image ? `<img src="${h(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>`;
}

const parsedCache = new WeakMap();
function ingsOf(r) {
  if (!parsedCache.has(r)) parsedCache.set(r, (r.ingredients || []).map(parseIngredient));
  return parsedCache.get(r);
}

// ---------- dates ----------
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function weekStart(offset = 0) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Monday first
  d.setDate(d.getDate() - dow + offset * 7);
  return d;
}
function weekDays(offset) {
  const s = weekStart(offset);
  return [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return d; });
}

// ---------- state ----------
const state = {
  filterTag: null,
  query: '',
  weekOffset: 0,
  draft: null,        // a recipe being reviewed before saving (from an import)
  checked: {},        // recipeId -> Set of ingredient indexes ticked while cooking
  servings: {},       // recipeId -> servings currently shown
};

// ---------- router ----------
function route() {
  const [path, query] = location.hash.slice(1).split('?');
  const parts = (path || '/').split('/').filter(Boolean);
  return { name: parts[0] || 'recipes', id: parts[1] ? decodeURIComponent(parts[1]) : null, params: new URLSearchParams(query) };
}

let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  const r = route();
  const pages = { recipes: pageRecipes, r: pageRecipe, edit: pageEdit, new: pageEdit, cook: pageCook, plan: pagePlan, list: pageList, settings: pageSettings };
  const page = pages[r.name] || pageRecipes;
  const html = await page(r);
  if (seq !== renderSeq) return;
  document.body.classList.toggle('cooking', r.name === 'cook');
  $('#tabs').classList.toggle('hidden', ['r', 'edit', 'new', 'cook', 'settings'].includes(r.name));
  for (const a of document.querySelectorAll('#tabs a')) a.classList.toggle('on', a.dataset.tab === ({ recipes: 'recipes', plan: 'plan', list: 'list' }[r.name]));
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  view.innerHTML = html;
  page.mount?.(r);
  if (!render.keepScroll) window.scrollTo(0, 0);
  render.keepScroll = false;
  if (r.name !== 'cook') releaseWakeLock();
}
// re-render the same page without jumping to the top or replaying the entrance
async function refresh() { render.keepScroll = true; const y = scrollY; await render(); view.classList.remove('enter'); scrollTo(0, y); }
const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
window.addEventListener('hashchange', render);

// ---------- Recipes list ----------
async function pageRecipes() {
  const all = (await recipes.all()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const tags = [...new Set(all.flatMap((r) => r.tags || []))].sort();
  const q = state.query.toLowerCase();
  const list = all.filter((r) => (!state.filterTag || (r.tags || []).includes(state.filterTag))
    && (!q || r.title.toLowerCase().includes(q) || (r.ingredients || []).some((i) => i.toLowerCase().includes(q)) || (r.tags || []).some((t) => t.includes(q))));

  return `
    <header class="topbar">
      <h1>Recipes</h1>
      <a class="icon-btn" href="#/settings" aria-label="Settings">${icon.gear}</a>
    </header>
    ${all.length ? `
      <label class="search">${icon.search}<input class="input" id="q" type="search" placeholder="Search recipes or ingredients" value="${h(state.query)}"></label>
      ${tags.length ? `<div class="chips">
        <button class="chip ${!state.filterTag ? 'on' : ''}" data-tag="">All</button>
        ${tags.map((t) => `<button class="chip ${state.filterTag === t ? 'on' : ''}" data-tag="${h(t)}">${h(t)}</button>`).join('')}
      </div>` : ''}
      <div class="grid" id="grid">${gridHtml(list)}</div>
    ` : `
      <div class="empty">
        <div class="big">🍳</div>
        <h2>No recipes yet</h2>
        <p>Paste a link from any recipe site and you get just the recipe, with no ads and no life story.</p>
        <button class="btn primary" data-act="add">${icon.plus} Add your first recipe</button>
      </div>`}
    <button class="fab" data-act="add" aria-label="Add recipe">${icon.plus}</button>`;
}
function gridHtml(list) {
  if (!list.length) return `<p class="hint" style="grid-column:1/-1">Nothing matches that.</p>`;
  return list.map((r, i) => `
    <a class="card" href="#/r/${encodeURIComponent(r.id)}" style="--i:${Math.min(i, 12)}">
      ${thumbHtml(r)}
      <div class="info"><h3>${h(r.title)}</h3>
      <div class="meta">${[r.totalMin && formatMinutes(r.totalMin), (r.ingredients || []).length + ' ingredients'].filter(Boolean).join(' · ')}</div></div>
    </a>`).join('');
}
pageRecipes.mount = () => {
  const q = $('#q');
  q?.addEventListener('input', async () => {
    state.query = q.value;
    const all = await recipes.all();
    const ql = q.value.toLowerCase();
    $('#grid').innerHTML = gridHtml(all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).filter((r) =>
      (!state.filterTag || (r.tags || []).includes(state.filterTag))
      && (!ql || r.title.toLowerCase().includes(ql) || (r.ingredients || []).some((i) => i.toLowerCase().includes(ql)))));
  });
};

// ---------- Recipe page ----------
async function pageRecipe({ id }) {
  const r = await recipes.get(id);
  if (!r || r.deleted) return `<div class="empty"><h2>Recipe not found</h2><a class="btn" href="#/">Back to recipes</a></div>`;
  const servings = state.servings[id] ?? r.servings ?? 4;
  const scale = servings / (r.servings || 4);
  const checked = state.checked[id] ||= new Set();
  return `
    <div class="hero">${thumbHtml(r, 'hero-img').replace('class="hero-img"', 'style="position:absolute;inset:0"')}
      <div class="hero-bar">
        <a class="icon-btn" href="#/" aria-label="Back">${icon.back}</a>
        <a class="icon-btn" href="#/edit/${encodeURIComponent(id)}" aria-label="Edit">${icon.pen}</a>
      </div>
    </div>
    <div class="sheet-top">
      <h1 class="recipe-title">${h(r.title)}</h1>
      ${r.description ? `<p class="recipe-desc">${h(r.description)}</p>` : ''}
      <div class="facts">
        ${r.prepMin ? `<div class="fact">Prep<b>${formatMinutes(r.prepMin)}</b></div>` : ''}
        ${r.cookMin ? `<div class="fact">Cook<b>${formatMinutes(r.cookMin)}</b></div>` : ''}
        ${r.totalMin ? `<div class="fact">Total<b>${formatMinutes(r.totalMin)}</b></div>` : ''}
        ${(r.tags || []).map((t) => `<div class="fact"><b style="font-size:13px">${h(t)}</b></div>`).join('')}
      </div>
      <div class="actions">
        <a class="btn primary" href="#/cook/${encodeURIComponent(id)}">${icon.play} Cook</a>
        <button class="btn" data-act="plan-recipe" data-id="${h(id)}">${icon.cal} Plan it</button>
      </div>

      <div class="section-h">
        <h2>Ingredients</h2>
        <div class="stepper">
          <button data-act="serv" data-d="-1" aria-label="Fewer servings">−</button>
          <output>${servings} serving${servings === 1 ? '' : 's'}</output>
          <button data-act="serv" data-d="1" aria-label="More servings">+</button>
        </div>
      </div>
      <ul class="ings">
        ${ingsOf(r).map((ing, i) => `
          <li data-act="tick" data-i="${i}" class="${checked.has(i) ? 'done' : ''}">
            <span class="tick">${icon.check}</span>
            <span class="txt">${ingredientHtml(ing, scale)}</span>
          </li>`).join('') || '<li>No ingredients listed.</li>'}
      </ul>

      <div class="section-h"><h2>Steps</h2></div>
      <ol class="steps">${stepsHtml(r.steps || [])}</ol>
      ${r.sourceUrl ? `<a class="source" href="${h(r.sourceUrl)}" target="_blank" rel="noopener">From ${h(new URL(r.sourceUrl, location.href).hostname.replace(/^www\./, ''))} ↗</a>` : ''}
    </div>`;
}
function ingredientHtml(ing, scale) {
  if (ing.qty == null) return h(ing.raw);
  const full = formatIngredient(ing, scale);
  const amt = formatIngredient({ ...ing, name: '' }, scale);
  return `<span class="qty">${h(amt)}</span> ${h(full.slice(amt.length).trim())}`;
}
function withTimers(text, label) {
  const timers = findTimers(text);
  if (!timers.length) return h(text);
  let out = '', last = 0;
  for (const t of timers) {
    out += h(text.slice(last, t.index));
    out += `<button class="timer-chip" data-act="timer" data-s="${t.seconds}" data-label="${h(label)}">${icon.timer}${h(t.label)}</button>`;
    last = t.index + t.label.length;
  }
  return out + h(text.slice(last));
}
function stepsHtml(steps) {
  let sec = null, out = '';
  steps.forEach((s, i) => {
    if (s.section && s.section !== sec) { sec = s.section; out += `<li class="sec">${h(sec)}</li>`; }
    out += `<li>${withTimers(s.text, `Step ${i + 1}`)}</li>`;
  });
  return out || '<li>No steps listed.</li>';
}
pageRecipe.mount = ({ id }) => {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'tick') {
      const set = state.checked[id] ||= new Set();
      const i = +el.dataset.i;
      set.has(i) ? set.delete(i) : set.add(i);
      el.classList.toggle('done', set.has(i));
      navigator.vibrate?.(8);
    } else if (act === 'serv') {
      const r = await recipes.get(id);
      const cur = state.servings[id] ?? r.servings ?? 4;
      state.servings[id] = Math.max(1, Math.min(99, cur + +el.dataset.d));
      refresh();
    }
  };
};

// ---------- Edit / new ----------
const blankRecipe = () => ({ title: '', description: '', image: '', sourceUrl: '', servings: 4, prepMin: null, cookMin: null, totalMin: null, ingredients: [], steps: [], tags: [] });

function stepsToText(steps) {
  let sec = null;
  return steps.map((s) => {
    let pre = '';
    if (s.section && s.section !== sec) { sec = s.section; pre = `# ${sec}\n`; }
    return pre + s.text;
  }).join('\n');
}
function textToSteps(text) {
  let sec = null;
  const out = [];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith('#')) { sec = line.replace(/^#+\s*/, '') || null; continue; }
    out.push({ text: line.replace(/^(step\s*)?\d+[.)]\s*/i, ''), section: sec });
  }
  return out;
}

async function pageEdit({ name, id }) {
  let r;
  if (name === 'new') r = state.draft || blankRecipe();
  else r = await recipes.get(id);
  if (!r) return `<div class="empty"><h2>Recipe not found</h2><a class="btn" href="#/">Back</a></div>`;
  const isDraft = name === 'new' && state.draft;
  return `
    <header class="topbar">
      <a class="icon-btn" href="${id ? `#/r/${encodeURIComponent(id)}` : '#/'}" data-act="cancel" aria-label="Cancel">${icon.x}</a>
      <h1 style="font-size:22px">${name === 'new' ? (isDraft ? 'Check the import' : 'New recipe') : 'Edit recipe'}</h1>
      <button class="btn primary small" data-act="save">Save</button>
    </header>
    ${isDraft ? `<p class="hint">Here's what came in. Fix anything that looks off, then save.</p>` : ''}
    <form id="form" autocomplete="off">
      <label class="field"><span>Title</span><input class="input" name="title" required value="${h(r.title)}" placeholder="Grandma's lasagna"></label>
      <div class="row">
        <label class="field"><span>Servings</span><input class="input" name="servings" type="number" min="1" inputmode="numeric" value="${h(r.servings || 4)}"></label>
        <label class="field"><span>Prep (min)</span><input class="input" name="prepMin" type="number" min="0" inputmode="numeric" value="${h(r.prepMin ?? '')}"></label>
        <label class="field"><span>Cook (min)</span><input class="input" name="cookMin" type="number" min="0" inputmode="numeric" value="${h(r.cookMin ?? '')}"></label>
      </div>
      <label class="field"><span>Ingredients, one per line</span><textarea class="input" name="ingredients" placeholder="2 cups flour&#10;1 tsp salt">${h((r.ingredients || []).join('\n'))}</textarea></label>
      <label class="field"><span>Steps, one per line (start a line with # for a section heading)</span><textarea class="input" name="steps" style="min-height:220px" placeholder="Preheat the oven to 400°F.&#10;Bake for 25 minutes.">${h(stepsToText(r.steps || []))}</textarea></label>
      <label class="field"><span>Tags, separated by commas</span><input class="input" name="tags" value="${h((r.tags || []).join(', '))}" placeholder="dinner, quick, vegetarian"></label>
      <label class="field"><span>Notes</span><input class="input" name="description" value="${h(r.description)}"></label>
      <label class="field"><span>Photo link</span><input class="input" name="image" type="url" value="${h(r.image)}" placeholder="https://…"></label>
      <label class="field"><span>Source link</span><input class="input" name="sourceUrl" type="url" value="${h(r.sourceUrl)}"></label>
    </form>
    ${name === 'edit' ? `<button class="btn danger block" data-act="delete" style="margin-top:10px">${icon.trash} Delete recipe</button>` : ''}`;
}
pageEdit.mount = ({ name, id }) => {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'cancel') { state.draft = null; return; }
    if (el.dataset.act === 'delete') {
      if (!confirm('Delete this recipe? This can’t be undone.')) return;
      await recipes.remove(id);
      toast('Recipe deleted');
      go('#/');
    }
    if (el.dataset.act === 'save') {
      const f = $('#form');
      if (!f.title.value.trim()) { f.title.focus(); f.title.classList.add('error'); toast('Give it a title first'); return; }
      const base = name === 'edit' ? await recipes.get(id) : (state.draft || blankRecipe());
      const num = (v) => (v === '' ? null : Math.max(0, parseInt(v, 10) || 0));
      const prepMin = num(f.prepMin.value), cookMin = num(f.cookMin.value);
      const saved = await recipes.save({
        ...base,
        title: f.title.value.trim(),
        servings: Math.max(1, parseInt(f.servings.value, 10) || 4),
        prepMin, cookMin,
        totalMin: (prepMin || cookMin) ? (prepMin || 0) + (cookMin || 0) : base.totalMin ?? null,
        ingredients: f.ingredients.value.split('\n').map((l) => l.trim()).filter(Boolean),
        steps: textToSteps(f.steps.value),
        tags: f.tags.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
        description: f.description.value.trim(),
        image: f.image.value.trim(),
        sourceUrl: f.sourceUrl.value.trim(),
      });
      state.draft = null;
      delete state.servings[saved.id];
      toast('Saved');
      location.replace(`#/r/${encodeURIComponent(saved.id)}`);
    }
  };
};

// ---------- Cook mode ----------
const cook = { step: 0, dir: 'next' };
let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
function releaseWakeLock() { wakeLock?.release?.(); wakeLock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && route().name === 'cook') keepAwake(); });

async function pageCook({ id, params }) {
  const r = await recipes.get(id);
  if (!r) return `<div class="empty"><h2>Recipe not found</h2><a class="btn" href="#/">Back</a></div>`;
  const steps = r.steps?.length ? r.steps : [{ text: 'This recipe has no steps yet.' }];
  if (params.get('s') != null) cook.step = Math.max(0, Math.min(steps.length - 1, +params.get('s')));
  else if (cook.id !== id) cook.step = 0;
  cook.id = id;
  const s = steps[cook.step];
  const scale = (state.servings[id] ?? r.servings ?? 4) / (r.servings || 4);
  // ingredients that this step mentions, with amounts, so you don't have to scroll back
  const used = ingsOf(r).filter((ing) => {
    const key = normalizeName(ing.name || ing.raw).split(' ').pop();
    return key.length > 2 && s.text.toLowerCase().includes(key);
  });
  const last = cook.step === steps.length - 1;
  return `
    <div class="cook">
      <div class="cook-top">
        <a class="icon-btn" href="#/r/${encodeURIComponent(id)}" aria-label="Close">${icon.x}</a>
        <div class="title">${h(r.title)}</div>
        <button class="icon-btn" data-act="ings" aria-label="Ingredients">${icon.list}</button>
      </div>
      <div class="progress"><i style="width:${((cook.step + 1) / steps.length) * 100}%"></i></div>
      <div class="cook-body">
        <div class="cook-step in-${cook.dir}" id="cook-step">
          <div class="cook-step-n">Step ${cook.step + 1} of ${steps.length}${s.section ? ` · ${h(s.section)}` : ''}</div>
          <div>${withTimers(s.text, `Step ${cook.step + 1}`)}</div>
          ${used.length ? `<div class="cook-step-ings">${used.map((i) => ingredientHtml(i, scale)).join(' · ')}</div>` : ''}
        </div>
      </div>
      <div class="cook-nav">
        <button class="btn" data-act="prev" ${cook.step === 0 ? 'disabled' : ''}>${icon.back} Back</button>
        ${last ? `<button class="btn primary" data-act="done">${icon.check} Done</button>`
               : `<button class="btn primary" data-act="next">Next ${icon.fwd}</button>`}
      </div>
      <div class="wake">${'wakeLock' in navigator ? 'Your screen stays on while cooking' : 'Tip: swipe left or right to change steps'}</div>
    </div>`;
}
pageCook.mount = ({ id }) => {
  keepAwake();
  const move = (d) => {
    cook.dir = d > 0 ? 'next' : 'prev';
    history.replaceState(null, '', `#/cook/${encodeURIComponent(id)}?s=${cook.step + d}`);
    refresh();
  };
  view.onclick = async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'next') move(1);
    if (el.dataset.act === 'prev') move(-1);
    if (el.dataset.act === 'done') { toast('Nice cooking!'); cook.step = 0; go(`#/r/${encodeURIComponent(id)}`); }
    if (el.dataset.act === 'ings') {
      const r = await recipes.get(id);
      const scale = (state.servings[id] ?? r.servings ?? 4) / (r.servings || 4);
      openSheet(`<h2>Ingredients</h2><ul class="ings">${ingsOf(r).map((ing) => `<li><span class="txt">${ingredientHtml(ing, scale)}</span></li>`).join('')}</ul>`);
    }
  };
  let x0 = null;
  const body = $('.cook');
  body.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) < 60) return;
    const btn = $(dx < 0 ? '[data-act="next"]' : '[data-act="prev"]');
    if (btn && !btn.disabled) move(dx < 0 ? 1 : -1);
  });
};
document.addEventListener('keydown', (e) => {
  if (route().name !== 'cook' || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight') $('[data-act="next"]')?.click();
  if (e.key === 'ArrowLeft') $('[data-act="prev"]')?.click();
});

// ---------- Timers (keep running while you move around the app) ----------
const timers = [];
let audioCtx;
function beep() {
  try {
    audioCtx ||= new AudioContext();
    for (let i = 0; i < 3; i++) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.start(t); o.stop(t + 0.3);
    }
  } catch { /* no audio */ }
}
function startTimer(seconds, label) {
  audioCtx ||= window.AudioContext ? new AudioContext() : null; // unlock audio on the tap
  timers.push({ id: uid(), label, end: Date.now() + seconds * 1000, ringing: false });
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  toast(`Timer started: ${formatClock(seconds)}`);
  drawTimers();
}
function formatClock(s) {
  s = Math.max(0, Math.round(s));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
}
function drawTimers() {
  const el = $('#timers');
  document.documentElement.style.setProperty('--timers-h', `${timers.length * 56}px`);
  el.innerHTML = timers.map((t) => `
    <div class="timer ${t.ringing ? 'ringing' : ''}" data-id="${t.id}">
      <b>${t.ringing ? 'Done!' : formatClock((t.end - Date.now()) / 1000)}</b><span>${h(t.label)}</span>
      <button data-act="stop-timer" aria-label="Stop timer">${icon.x}</button>
    </div>`).join('');
}
setInterval(() => {
  if (!timers.length) return;
  for (const t of timers) {
    if (!t.ringing && Date.now() >= t.end) {
      t.ringing = true;
      beep(); navigator.vibrate?.([300, 150, 300]);
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Timer done', { body: t.label, icon: 'icon-192.png' });
    } else if (t.ringing && (Date.now() - t.end) % 4000 < 500) beep();
  }
  // update numbers in place so the pop-in animation doesn't replay every second
  const el = $('#timers');
  if (el.children.length !== timers.length || timers.some((t, i) => el.children[i].dataset.id !== t.id || el.children[i].classList.contains('ringing') !== t.ringing)) drawTimers();
  else timers.forEach((t, i) => { if (!t.ringing) el.children[i].querySelector('b').textContent = formatClock((t.end - Date.now()) / 1000); });
}, 500);
$('#timers').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act="stop-timer"]');
  if (!b) return;
  const i = timers.findIndex((t) => t.id === b.closest('.timer').dataset.id);
  if (i >= 0) timers.splice(i, 1);
  drawTimers();
});

// ---------- Plan ----------
async function pagePlan() {
  const plan = await meta.get('plan', {});
  const all = await recipes.all();
  const byId = Object.fromEntries(all.map((r) => [r.id, r]));
  const days = weekDays(state.weekOffset);
  const today = dayKey(new Date());
  const fmt = (d, o) => d.toLocaleDateString(undefined, o);
  const label = state.weekOffset === 0 ? 'This week' : state.weekOffset === 1 ? 'Next week' : state.weekOffset === -1 ? 'Last week'
    : `${fmt(days[0], { month: 'short', day: 'numeric' })} – ${fmt(days[6], { month: 'short', day: 'numeric' })}`;
  const count = days.reduce((n, d) => n + (plan[dayKey(d)] || []).filter((m) => byId[m.recipeId]).length, 0);
  return `
    <header class="topbar"><h1>Meal plan</h1></header>
    <div class="week-nav">
      <button class="icon-btn" data-act="week" data-d="-1" aria-label="Previous week">${icon.back}</button>
      <div class="label">${label}<div class="sub" style="font-weight:500;color:var(--muted);font-size:13px">${fmt(days[0], { month: 'short', day: 'numeric' })} – ${fmt(days[6], { month: 'short', day: 'numeric' })}</div></div>
      <button class="icon-btn" data-act="week" data-d="1" aria-label="Next week">${icon.fwd}</button>
    </div>
    ${days.map((d, i) => {
      const k = dayKey(d);
      const meals = (plan[k] || []).filter((m) => byId[m.recipeId]);
      return `<section class="day ${k === today ? 'today' : ''}" style="--i:${i}">
        <div class="day-h"><b>${fmt(d, { weekday: 'long' })}<span class="date">${fmt(d, { month: 'short', day: 'numeric' })}</span></b>
          <button class="icon-btn" data-act="add-meal" data-day="${k}" aria-label="Add a meal">${icon.plus}</button></div>
        ${meals.length ? meals.map((m) => `
          <div class="meal">
            <a href="#/r/${encodeURIComponent(m.recipeId)}">${thumbHtml(byId[m.recipeId], 'mini')}</a>
            <div class="t"><a href="#/r/${encodeURIComponent(m.recipeId)}">${h(byId[m.recipeId].title)}</a><small>${m.servings} servings</small></div>
            <button class="icon-btn flat" data-act="rm-meal" data-day="${k}" data-mid="${m.id}" aria-label="Remove">${icon.x}</button>
          </div>`).join('') : `<div class="none">Nothing planned</div>`}
      </section>`;
    }).join('')}
    <button class="btn primary block" data-act="to-list" ${count ? '' : 'disabled'} style="margin-top:8px">${icon.cart} Add this week to grocery list</button>`;
}
pagePlan.mount = () => {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'week') { state.weekOffset += +el.dataset.d; render(); }
    if (act === 'add-meal') pickRecipeSheet(el.dataset.day);
    if (act === 'rm-meal') {
      const plan = await meta.get('plan', {});
      plan[el.dataset.day] = (plan[el.dataset.day] || []).filter((m) => m.id !== el.dataset.mid);
      await meta.set('plan', plan);
      const row = el.closest('.meal');
      row.style.transition = 'opacity .25s, transform .25s'; row.style.opacity = 0; row.style.transform = 'translateX(30px)';
      setTimeout(refresh, 230);
    }
    if (act === 'to-list') {
      const n = await addWeekToList(state.weekOffset);
      toast(`Added ${n} item${n === 1 ? '' : 's'} to your list`);
      go('#/list');
    }
  };
};

async function addToPlan(day, recipeId) {
  const plan = await meta.get('plan', {});
  const r = await recipes.get(recipeId);
  (plan[day] ||= []).push({ id: uid(), recipeId, servings: state.servings[recipeId] ?? r.servings ?? 4 });
  await meta.set('plan', plan);
}

async function pickRecipeSheet(day) {
  const all = (await recipes.all()).sort((a, b) => a.title.localeCompare(b.title));
  if (!all.length) { toast('Add a recipe first'); return; }
  const d = new Date(day + 'T12:00');
  const sheet = openSheet(`
    <h2>${d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h2>
    <label class="search">${icon.search}<input class="input" id="pick-q" type="search" placeholder="Search recipes"></label>
    <div class="pick-list" id="pick-list"></div>`);
  const draw = (q = '') => {
    $('#pick-list', sheet).innerHTML = all.filter((r) => r.title.toLowerCase().includes(q.toLowerCase())).map((r) => `
      <button class="pick" data-id="${h(r.id)}">${thumbHtml(r, 'mini').replace('class="mini"', 'class="mini" style="width:44px;height:44px;border-radius:12px;overflow:hidden;position:relative;flex:none"')}<b>${h(r.title)}</b></button>`).join('');
  };
  draw();
  $('#pick-q', sheet).addEventListener('input', (e) => draw(e.target.value));
  $('#pick-list', sheet).addEventListener('click', async (e) => {
    const b = e.target.closest('.pick');
    if (!b) return;
    await addToPlan(day, b.dataset.id);
    closeSheet();
    toast('Added to plan');
    if (route().name === 'plan') refresh();
  });
}

async function planRecipeSheet(recipeId) {
  const days = [...weekDays(0), ...weekDays(1)].filter((d) => dayKey(d) >= dayKey(new Date()));
  const sheet = openSheet(`<h2>Which day?</h2><div class="menu" id="days">${days.map((d) => `
    <button data-day="${dayKey(d)}"><span class="ic">${icon.cal}</span><span><b>${d.toLocaleDateString(undefined, { weekday: 'long' })}</b><small>${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></span></button>`).join('')}</div>`);
  $('#days', sheet).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    await addToPlan(b.dataset.day, recipeId);
    closeSheet();
    toast('Added to your meal plan');
  });
}

// ---------- Grocery list ----------
async function addWeekToList(offset) {
  const plan = await meta.get('plan', {});
  const items = [];
  for (const d of weekDays(offset)) {
    for (const m of plan[dayKey(d)] || []) {
      const r = await recipes.get(m.recipeId);
      if (!r || r.deleted) continue;
      for (const ing of ingsOf(r)) items.push({ ing, scale: m.servings / (r.servings || 4), recipeTitle: r.title });
    }
  }
  const merged = mergeIngredients(items);
  const list = await meta.get('grocery', []);
  // replace earlier generated items, keep anything typed in by hand; remember what was already ticked
  const wasChecked = new Set(list.filter((i) => i.checked && !i.manual).map((i) => i.key));
  const next = [
    ...list.filter((i) => i.manual),
    ...merged.map((m) => ({ id: uid(), ...m, checked: wasChecked.has(m.key), manual: false })),
  ];
  await meta.set('grocery', next);
  return merged.length;
}

async function pageList() {
  const list = await meta.get('grocery', []);
  const left = list.filter((i) => !i.checked).length;
  const groups = AISLES.map((a) => [a, list.filter((i) => i.aisle === a).sort((x, y) => x.checked - y.checked || x.name.localeCompare(y.name))]).filter(([, l]) => l.length);
  return `
    <header class="topbar"><h1>Groceries</h1>${list.length ? `<span class="sub">${left} left</span>` : ''}</header>
    <form class="add-row" id="add-form">
      <input class="input" id="add-item" placeholder="Add an item, like “2 lemons”" autocomplete="off">
      <button class="icon-btn" style="flex:none" aria-label="Add">${icon.plus}</button>
    </form>
    ${list.length ? groups.map(([aisle, items], gi) => `
      <section class="aisle" style="--i:${gi}">
        <h3>${h(aisle)}</h3>
        <ul class="ings">${items.map((it) => `
          <li class="gitem ${it.checked ? 'done' : ''}" data-act="gtick" data-id="${it.id}">
            <span class="tick">${icon.check}</span>
            <span class="txt">${h(it.name)}${it.from?.length ? `<span class="from">${h(it.from.join(', '))}</span>` : ''}</span>
            <span class="amt">${h(it.amount || '')}</span>
          </li>`).join('')}</ul>
      </section>`).join('') + `
      <div class="row" style="margin-top:6px">
        <button class="btn" data-act="clear-checked" ${list.length - left ? '' : 'disabled'}>Clear ticked</button>
        <button class="btn danger" data-act="clear-all">Clear all</button>
      </div>` : `
      <div class="empty">
        <div class="big">🛒</div>
        <h2>Your list is empty</h2>
        <p>Plan some meals and the list builds itself, grouped by aisle, with matching items added together.</p>
        <a class="btn primary" href="#/plan">${icon.cal} Go to meal plan</a>
      </div>`}`;
}
pageList.mount = () => {
  $('#add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#add-item').value.trim();
    if (!v) return;
    const p = parseIngredient(v);
    const list = await meta.get('grocery', []);
    const name = p.qty != null ? p.name : v;
    list.push({ id: uid(), key: normalizeName(name), name, amount: p.qty != null ? formatIngredient({ ...p, name: '' }) : '', aisle: aisleFor(name), checked: false, manual: true, from: [] });
    await meta.set('grocery', list);
    await refresh();
    $('#add-item').focus();
  });
  view.onclick = async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const list = await meta.get('grocery', []);
    if (el.dataset.act === 'gtick') {
      const it = list.find((i) => i.id === el.dataset.id);
      if (!it) return;
      it.checked = !it.checked;
      await meta.set('grocery', list);
      el.classList.toggle('done', it.checked);
      navigator.vibrate?.(8);
      const left = list.filter((i) => !i.checked).length;
      const sub = $('.topbar .sub'); if (sub) sub.textContent = `${left} left`;
      $('[data-act="clear-checked"]').disabled = left === list.length;
    }
    if (el.dataset.act === 'clear-checked') {
      document.querySelectorAll('.gitem.done').forEach((li) => li.classList.add('leaving'));
      await meta.set('grocery', list.filter((i) => !i.checked));
      setTimeout(refresh, 330);
    }
    if (el.dataset.act === 'clear-all' && confirm('Clear the whole list?')) { await meta.set('grocery', []); refresh(); }
  };
};

// ---------- Settings ----------
async function pageSettings() {
  const count = (await recipes.all()).length;
  return `
    <header class="topbar"><a class="icon-btn" href="#/" aria-label="Back">${icon.back}</a><h1 style="font-size:24px">Settings</h1></header>
    <div class="panel">
      <h2>Account &amp; sync</h2>
      <p>Your recipes are saved on this device and work offline. Signing in to sync between devices is coming next.</p>
    </div>
    <div class="panel">
      <h2>Backup</h2>
      <p>${count} recipe${count === 1 ? '' : 's'} saved. Download a backup file, or load one on another phone.</p>
      <div class="row">
        <button class="btn" data-act="export">Download backup</button>
        <label class="btn" style="cursor:pointer">Load backup<input type="file" id="import-file" accept=".json,application/json" hidden></label>
      </div>
    </div>
    <div class="panel">
      <h2>Add to home screen</h2>
      <p>On iPhone: tap Share, then “Add to Home Screen”. On Android: tap the ⋮ menu, then “Install app”. It then opens full screen like a normal app.</p>
    </div>`;
}
pageSettings.mount = () => {
  view.onclick = async (e) => {
    if (e.target.closest('[data-act="export"]')) {
      const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `stovetop-backup-${dayKey(new Date())}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { const n = await importAll(JSON.parse(await file.text())); toast(`Loaded ${n} recipes`); refresh(); } catch (err) { toast(err.message || 'Couldn’t read that file'); }
  });
};

// ---------- Add recipe sheet ----------
function addSheet(prefillUrl = '') {
  const sheet = openSheet(`
    <h2>Add a recipe</h2>
    <div class="seg" id="seg">
      <button class="on" data-mode="link">Link</button>
      <button data-mode="paste">Paste text</button>
      <button data-mode="write">Write</button>
    </div>
    <div id="mode-body"></div>`);
  const body = $('#mode-body', sheet);
  const modes = {
    link: () => {
      body.innerHTML = `
        <div id="err"></div>
        <label class="field"><span>Recipe link</span><input class="input" id="url" type="url" inputmode="url" placeholder="https://…" value="${h(prefillUrl)}"></label>
        <button class="btn primary block" id="go">Get recipe</button>
        <p class="hint">Works with most recipe sites. You'll get to check it before it's saved.</p>`;
      const btn = $('#go', body), input = $('#url', body);
      const run = async () => {
        const url = input.value.trim();
        if (!url) { input.focus(); return; }
        btn.innerHTML = '<span class="spin"></span> Getting recipe…'; btn.disabled = true;
        $('#err', body).innerHTML = '';
        try {
          const res = await fetch(`api/import?url=${encodeURIComponent(url)}`);
          const data = await res.json().catch(() => ({ error: 'The importer isn’t running. Use “Paste text” instead, or start the app with npm start.' }));
          if (!res.ok || data.error) throw new Error(data.error || 'Couldn’t import that link.');
          state.draft = { ...blankRecipe(), ...data };
          closeSheet();
          go('#/new');
        } catch (err) {
          $('#err', body).innerHTML = `<div class="error">${h(err.message)}</div>`;
          btn.innerHTML = 'Get recipe'; btn.disabled = false;
        }
      };
      btn.onclick = run;
      input.onkeydown = (e) => { if (e.key === 'Enter') run(); };
      if (!prefillUrl) setTimeout(() => input.focus(), 350); else run();
    },
    paste: () => {
      body.innerHTML = `
        <label class="field"><span>Paste the whole recipe (or a page's source code)</span>
        <textarea class="input" id="txt" placeholder="Chicken Tacos&#10;&#10;Ingredients&#10;1 lb chicken&#10;…&#10;&#10;Instructions&#10;1. …"></textarea></label>
        <button class="btn primary block" id="go">Use this</button>`;
      $('#go', body).onclick = () => {
        const txt = $('#txt', body).value;
        const r = (/<script[^>]*ld\+json/i.test(txt) && extractRecipeFromHtml(txt)) || parseRecipeText(txt);
        if (!r) { toast('Paste something first'); return; }
        state.draft = { ...blankRecipe(), ...r };
        closeSheet();
        go('#/new');
      };
    },
    write: () => { state.draft = null; closeSheet(); go('#/new'); },
  };
  $('#seg', sheet).addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    sheet.querySelectorAll('#seg button').forEach((x) => x.classList.toggle('on', x === b));
    modes[b.dataset.mode]();
  });
  modes.link();
}

// ---------- sheets ----------
function openSheet(html) {
  closeSheet(true);
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop" data-close></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  root.querySelector('[data-close]').onclick = () => closeSheet();
  const sheet = root.querySelector('.sheet');
  // drag the handle down to dismiss
  let y0 = null;
  sheet.addEventListener('touchstart', (e) => { if (sheet.scrollTop <= 0 && e.target.closest('.grab, h2')) y0 = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchmove', (e) => { if (y0 != null) sheet.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - y0)}px)`; }, { passive: true });
  sheet.addEventListener('touchend', (e) => {
    if (y0 == null) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null;
    sheet.style.transition = 'transform .25s';
    if (dy > 90) closeSheet(); else sheet.style.transform = '';
    setTimeout(() => { sheet.style.transition = ''; }, 260);
  });
  return sheet;
}
function closeSheet(instant) {
  const root = $('#sheet-root');
  if (!root.firstChild) return;
  if (instant) { root.innerHTML = ''; return; }
  root.querySelectorAll('.backdrop, .sheet').forEach((el) => el.classList.add('out'));
  setTimeout(() => { root.innerHTML = ''; }, 240);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// global buttons that can appear on any page
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.act === 'add') addSheet();
  if (el.dataset.act === 'timer') { e.stopPropagation(); startTimer(+el.dataset.s, el.dataset.label); }
  if (el.dataset.act === 'plan-recipe') planRecipeSheet(el.dataset.id);
}, true);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-tag]');
  if (!el) return;
  state.filterTag = el.dataset.tag || null;
  refresh();
});

// ---------- start ----------
// Android "Share to Stovetop" lands here with the link in the query string
const shared = new URLSearchParams(location.search);
const sharedUrl = shared.get('url') || (shared.get('text') || '').match(/https?:\/\/\S+/)?.[0];
if (sharedUrl) { history.replaceState(null, '', location.pathname + '#/'); }
render().then(() => { if (sharedUrl) addSheet(sharedUrl); });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
