// Pure functions, no DOM: used by the app in the browser and by server.js in Node.

// ---------- numbers ----------
const UNICODE_FRACTIONS = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅖': 0.4,
  '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};
const UF = Object.keys(UNICODE_FRACTIONS).join('');

// One number: "1", "1.5", "1/2", "1 1/2", "1½", "½"
const NUM = `(?:\\d+\\s+\\d+\\s*\\/\\s*\\d+|\\d+\\s*\\/\\s*\\d+|\\d*\\.\\d+|\\d+\\s*[${UF}]|\\d+|[${UF}])`;

export function parseNumber(s) {
  s = String(s).trim();
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return m[1] / m[2];
  if ((m = s.match(new RegExp(`^(\\d+)\\s*([${UF}])$`)))) return +m[1] + UNICODE_FRACTIONS[m[2]];
  if (UNICODE_FRACTIONS[s] != null) return UNICODE_FRACTIONS[s];
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

const NICE = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'],
  [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];

// 1.5 -> "1½", 0.333 -> "⅓", 2.37 -> "2⅜", 12.4 -> "12"
export function formatNumber(n) {
  if (n == null || !Number.isFinite(n)) return '';
  if (n >= 10) return String(Math.round(n));
  let whole = Math.floor(n);
  const frac = n - whole;
  let best = NICE[0];
  for (const c of NICE) if (Math.abs(c[0] - frac) < Math.abs(best[0] - frac)) best = c;
  if (best[0] === 1) { whole += 1; best = NICE[0]; }
  if (whole === 0 && !best[1]) return n > 0 ? '⅛' : '0';
  return (whole ? String(whole) : '') + best[1];
}

// ---------- units ----------
const UNIT_ALIASES = {
  tsp: ['tsp', 'tsps', 'teaspoon', 'teaspoons', 't'],
  tbsp: ['tbsp', 'tbsps', 'tbs', 'tbl', 'tablespoon', 'tablespoons', 'T'],
  cup: ['cup', 'cups', 'c'],
  'fl oz': ['fl oz', 'fl. oz', 'fl. oz.', 'fluid ounce', 'fluid ounces'],
  ml: ['ml', 'mls', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
  l: ['l', 'liter', 'liters', 'litre', 'litres'],
  pint: ['pint', 'pints', 'pt'],
  quart: ['quart', 'quarts', 'qt'],
  gallon: ['gallon', 'gallons', 'gal'],
  g: ['g', 'gram', 'grams', 'gr'],
  kg: ['kg', 'kgs', 'kilogram', 'kilograms'],
  oz: ['oz', 'ounce', 'ounces'],
  lb: ['lb', 'lbs', 'pound', 'pounds'],
  clove: ['clove', 'cloves'],
  can: ['can', 'cans', 'tin', 'tins'],
  pinch: ['pinch', 'pinches'],
  dash: ['dash', 'dashes'],
  stick: ['stick', 'sticks'],
  slice: ['slice', 'slices'],
  bunch: ['bunch', 'bunches'],
  package: ['package', 'packages', 'pkg', 'packet', 'packets'],
  sprig: ['sprig', 'sprigs'],
  head: ['head', 'heads'],
};
const UNIT_LOOKUP = new Map();
for (const [canon, list] of Object.entries(UNIT_ALIASES)) {
  for (const a of list) UNIT_LOOKUP.set(a.length <= 1 ? a : a.toLowerCase(), canon);
}
UNIT_LOOKUP.set('C', 'cup');
// Longest aliases first, so "fl oz" wins over "fl" and "tablespoons" over "t".
const UNIT_RE_SRC = [...UNIT_LOOKUP.keys()].sort((a, b) => b.length - a.length)
  .map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')).join('|');

// For adding up the grocery list. Volume in tsp, weight in grams.
const TO_BASE = {
  tsp: ['vol', 1], tbsp: ['vol', 3], cup: ['vol', 48], 'fl oz': ['vol', 6], ml: ['vol', 0.202884],
  l: ['vol', 202.884], pint: ['vol', 96], quart: ['vol', 192], gallon: ['vol', 768],
  g: ['wt', 1], kg: ['wt', 1000], oz: ['wt', 28.3495], lb: ['wt', 453.592],
};

// ---------- ingredients ----------
export function parseIngredient(line) {
  const raw = cleanText(line);
  let rest = raw.replace(/^[-•*▢□☐\s]+/, '');
  let qty = null, qtyMax = null, unit = null;

  const qm = rest.match(new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*`));
  if (qm) {
    qty = parseNumber(qm[1]);
    qtyMax = qm[2] ? parseNumber(qm[2]) : null;
    rest = rest.slice(qm[0].length);
    // "1 (14 oz) can tomatoes": keep the size note with the name
    const um = rest.match(new RegExp(`^(?:\\(([^)]*)\\)\\s*)?(${UNIT_RE_SRC})\\.?(?=\\s|$)\\s*(?:of\\s+)?`, 'i'));
    const umAlias = um && um[2].replace(/\s+/g, ' ');
    if (um && (umAlias.length === 1 ? UNIT_LOOKUP.has(umAlias) : UNIT_LOOKUP.has(umAlias.toLowerCase()))) {
      const alias = um[2].replace(/\s+/g, ' ');
      unit = alias.length === 1 ? UNIT_LOOKUP.get(alias) ?? null : UNIT_LOOKUP.get(alias.toLowerCase()) ?? null;
      rest = (um[1] ? `(${um[1]}) ` : '') + rest.slice(um[0].length);
    }
  }
  const name = rest.trim();
  return { raw, qty, qtyMax, unit, name };
}

export function formatIngredient(ing, scale = 1) {
  if (ing.qty == null) return ing.name || ing.raw;
  const q = formatNumber(ing.qty * scale);
  const qMax = ing.qtyMax != null ? '–' + formatNumber(ing.qtyMax * scale) : '';
  let unit = ing.unit || '';
  if (unit && ['cup', 'clove', 'can', 'pinch', 'dash', 'stick', 'slice', 'bunch', 'package', 'sprig', 'head', 'pint', 'quart', 'gallon'].includes(unit)
      && (ing.qtyMax ?? ing.qty) * scale > 1) {
    unit = unit === 'pinch' || unit === 'dash' || unit === 'bunch' ? unit + 'es' : unit + 's';
  }
  return [q + qMax, unit, ing.name].filter(Boolean).join(' ');
}

const PREP_WORDS = /\b(fresh(ly)?|large|small|medium|chopped|diced|minced|sliced|finely|roughly|thinly|ground|grated|shredded|peeled|crushed|softened|melted|cold|warm|room temperature|packed|divided|optional|to taste|boneless|skinless|extra[- ]virgin|plus more|for serving|whole|raw|cooked|uncooked|organic|dried|frozen|halved|quartered|cubed|trimmed|rinsed|drained)\b/g;

export function normalizeName(name) {
  let n = String(name).toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/,|;| - | or /)[0]
    .replace(PREP_WORDS, ' ')
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\b(of|a|an|the|and)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
  // naive singular on the last word
  n = n.replace(/(\w+)$/, (w) => {
    if (/(ss|us|is)$/.test(w) || w.length <= 3) return w;
    if (/oes$/.test(w)) return w.slice(0, -2);
    if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (/(ches|shes|xes)$/.test(w)) return w.slice(0, -2);
    if (/s$/.test(w)) return w.slice(0, -1);
    return w;
  });
  return n || String(name).toLowerCase().trim();
}

// ---------- aisles ----------
export const AISLES = ['Produce', 'Meat & Seafood', 'Dairy & Eggs', 'Bakery', 'Pantry', 'Spices & Oils', 'Canned & Jarred', 'Frozen', 'Other'];
const AISLE_WORDS = {
  'Frozen': ['frozen', 'ice cream', 'pea'],
  'Canned & Jarred': ['canned', 'broth', 'stock', 'tomato paste', 'tomato sauce', 'bean', 'salsa', 'coconut milk', 'chickpea', 'pickle', 'olive', 'jam', 'peanut butter', 'mayo', 'mustard', 'ketchup', 'soy sauce', 'fish sauce', 'hot sauce', 'worcestershire', 'sriracha'],
  'Meat & Seafood': ['chicken', 'beef', 'pork', 'turkey', 'bacon', 'sausage', 'lamb', 'steak', 'ham', 'salmon', 'shrimp', 'fish', 'tuna', 'cod', 'prosciutto', 'chorizo', 'mince', 'ground meat'],
  'Dairy & Eggs': ['milk', 'butter', 'cheese', 'cheddar', 'parmesan', 'mozzarella', 'cream', 'yogurt', 'yoghurt', 'egg', 'sour cream', 'feta', 'ricotta', 'buttermilk'],
  'Bakery': ['bread', 'bun', 'tortilla', 'pita', 'baguette', 'roll', 'naan', 'croissant'],
  'Spices & Oils': ['salt', 'cumin', 'paprika', 'oregano', 'cinnamon', 'nutmeg', 'chili powder', 'chilli powder', 'turmeric', 'thyme', 'bay leaf', 'oil', 'vinegar', 'vanilla', 'garlic powder', 'onion powder', 'cayenne', 'curry', 'seasoning', 'spice', 'coriander seed', 'clove'],
  'Pantry': ['flour', 'sugar', 'rice', 'pasta', 'spaghetti', 'noodle', 'oat', 'baking', 'yeast', 'honey', 'syrup', 'cocoa', 'chocolate', 'breadcrumb', 'cornstarch', 'quinoa', 'lentil', 'nut', 'almond', 'walnut', 'cracker', 'cereal', 'stock cube', 'bouillon'],
  'Produce': ['onion', 'garlic', 'tomato', 'potato', 'carrot', 'celery', 'lettuce', 'spinach', 'kale', 'pepper', 'lemon', 'lime', 'apple', 'banana', 'berry', 'berries', 'avocado', 'cilantro', 'parsley', 'basil', 'mint', 'ginger', 'scallion', 'green onion', 'shallot', 'mushroom', 'zucchini', 'cucumber', 'broccoli', 'cauliflower', 'cabbage', 'squash', 'corn', 'jalapeño', 'jalapeno', 'chile', 'orange', 'herb', 'leek', 'bean sprout', 'pear', 'grape', 'mango', 'pineapple', 'peach', 'eggplant', 'aubergine', 'beet', 'radish', 'arugula', 'rosemary', 'dill', 'chive', 'sweet potato'],
};

const AISLE_RES = Object.fromEntries(Object.entries(AISLE_WORDS).map(([a, words]) =>
  [a, new RegExp(`\\b(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(s|es)?\\b`)]));

export function aisleFor(name) {
  const n = String(name).toLowerCase();
  // specific cases first: "black pepper" isn't produce, "olive oil" isn't jarred olives
  if (/\b(black|white|ground|cracked) pepper|peppercorn|pepper flakes|chil(i|li) flakes|\boils?\b/.test(n)) return 'Spices & Oils';
  if (/\b(powder|dried|ground)\b/.test(n) && AISLE_RES['Spices & Oils'].test(n) && !AISLE_RES['Meat & Seafood'].test(n)) return 'Spices & Oils';
  for (const aisle of ['Frozen', 'Canned & Jarred', 'Meat & Seafood', 'Dairy & Eggs', 'Bakery', 'Spices & Oils', 'Pantry', 'Produce']) {
    if (AISLE_RES[aisle].test(n)) return aisle;
  }
  return 'Other';
}

// ---------- grocery merging ----------
// items: [{ ing: parsedIngredient, scale, recipeTitle }]
export function mergeIngredients(items) {
  const groups = new Map();
  for (const { ing, scale = 1, recipeTitle } of items) {
    const key = normalizeName(ing.name || ing.raw);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { key, name: prettyName(ing.name || ing.raw), amounts: [], from: new Set() });
    const g = groups.get(key);
    if (recipeTitle) g.from.add(recipeTitle);
    if (ing.qty != null) g.amounts.push({ qty: (ing.qtyMax ?? ing.qty) * scale, unit: ing.unit });
  }
  return [...groups.values()].map((g) => ({
    key: g.key,
    name: g.name,
    amount: sumAmounts(g.amounts),
    aisle: g.amounts.some((a) => a.unit === 'can') && !/frozen/.test(g.key) ? 'Canned & Jarred' : aisleFor(g.key),
    from: [...g.from],
  }));
}

function prettyName(name) {
  return String(name).replace(/\([^)]*\)/g, '').split(/,/)[0].replace(/\b(to taste|as needed|for serving|optional)\b/gi, '').replace(/\s+/g, ' ').trim();
}

function sumAmounts(amounts) {
  if (!amounts.length) return '';
  const buckets = new Map(); // dimension or unit -> total
  for (const { qty, unit } of amounts) {
    const base = unit && TO_BASE[unit];
    const k = base ? base[0] : (unit || '');
    buckets.set(k, (buckets.get(k) || 0) + (base ? qty * base[1] : qty));
  }
  const parts = [];
  for (const [k, total] of buckets) {
    if (k === 'vol') parts.push(bestVolume(total));
    else if (k === 'wt') {
      const metric = amounts.some((a) => a.unit === 'g' || a.unit === 'kg');
      if (metric) parts.push(total >= 1000 ? `${formatNumber(total / 1000)} kg` : `${Math.round(total)} g`);
      else parts.push(total >= 453 ? `${formatNumber(total / 453.592)} lb` : `${formatNumber(total / 28.3495)} oz`);
    }
    else {
      const countable = !k || ['clove', 'can', 'stick', 'slice', 'bunch', 'package', 'head', 'sprig'].includes(k);
      parts.push(formatIngredient({ qty: countable ? Math.ceil(total - 0.01) : total, unit: k || null, name: '' }));
    }
  }
  return parts.join(' + ');
}

function bestVolume(tsp) {
  if (tsp >= 12) return `${formatNumber(tsp / 48)} cup${tsp / 48 > 1 ? 's' : ''}`;
  if (tsp >= 3) return `${formatNumber(tsp / 3)} tbsp`;
  return `${formatNumber(tsp)} tsp`;
}

// ---------- timers in steps ----------
export function findTimers(text) {
  const out = [];
  const re = /(\d+(?:\.\d+)?|an?|one)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const n = /^(a|an|one)$/i.test(m[1]) ? 1 : parseFloat(m[1]);
    const mult = /^h/i.test(m[3]) ? 3600 : /^m/i.test(m[3]) ? 60 : 1;
    out.push({ label: m[0], seconds: Math.round(n * mult), index: m.index });
  }
  return out;
}

// ---------- ISO 8601 durations (PT1H30M) ----------
export function parseDuration(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!m) return null;
  const mins = (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) + (+m[4] || 0) / 60;
  return mins > 0 ? Math.round(mins) : null;
}

export function formatMinutes(min) {
  if (!min) return '';
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} hr${m ? ` ${m} min` : ''}` : `${m} min`;
}

// ---------- text cleanup ----------
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', eacute: 'é' };
export function cleanText(s) {
  return String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : all;
      }
      return ENTITIES[e.toLowerCase()] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- importing from a web page (schema.org Recipe JSON-LD) ----------
export function extractRecipeFromHtml(html, sourceUrl = '') {
  const blocks = [...String(html).matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    let data;
    try { data = JSON.parse(b[1].trim()); } catch {
      try { data = JSON.parse(b[1].trim().replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; }
    }
    const node = findRecipeNode(data);
    if (node) return recipeFromSchema(node, sourceUrl);
  }
  return null;
}

function isRecipeType(t) {
  return Array.isArray(t) ? t.some(isRecipeType) : typeof t === 'string' && /(^|\/)Recipe$/i.test(t);
}

function findRecipeNode(data, depth = 0) {
  if (!data || typeof data !== 'object' || depth > 6) return null;
  if (Array.isArray(data)) {
    for (const d of data) { const r = findRecipeNode(d, depth + 1); if (r) return r; }
    return null;
  }
  if (isRecipeType(data['@type'])) return data;
  for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const r = findRecipeNode(data[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function flattenInstructions(ins, out = [], section = null) {
  if (!ins) return out;
  if (typeof ins === 'string') {
    // Some sites put all steps in one string
    const parts = ins.split(/\n+|(?<=\.)\s+(?=\d+[.)]\s)/).map(cleanText).filter(Boolean);
    for (const p of parts) out.push({ text: p.replace(/^\d+[.)]\s*/, ''), section });
    return out;
  }
  if (Array.isArray(ins)) { for (const i of ins) flattenInstructions(i, out, section); return out; }
  if (typeof ins === 'object') {
    const type = [].concat(ins['@type'] || []).join(' ');
    if (/HowToSection/i.test(type) || (ins.itemListElement && !ins.text)) {
      flattenInstructions(ins.itemListElement, out, cleanText(ins.name) || section);
    } else {
      const t = cleanText(ins.text || ins.name || '');
      if (t) out.push({ text: t, section });
    }
  }
  return out;
}

function firstImage(img) {
  if (!img) return '';
  if (typeof img === 'string') return img;
  if (Array.isArray(img)) return firstImage(img[img.length > 1 ? img.length - 1 : 0]) || firstImage(img[0]);
  return img.url || img.contentUrl || '';
}

function parseYield(y) {
  const v = Array.isArray(y) ? y.find((x) => /\d/.test(String(x))) ?? y[0] : y;
  if (v == null) return { servings: null, yieldText: '' };
  const s = cleanText(v);
  const m = s.match(/\d+/);
  return { servings: m ? +m[0] : null, yieldText: s };
}

export function recipeFromSchema(node, sourceUrl = '') {
  const { servings, yieldText } = parseYield(node.recipeYield);
  const keywords = typeof node.keywords === 'string' ? node.keywords.split(',') : [].concat(node.keywords || []);
  const tags = [...new Set([...[].concat(node.recipeCategory || []), ...[].concat(node.recipeCuisine || [])]
    .map((t) => cleanText(t).toLowerCase()).filter((t) => t && t.length < 25))].slice(0, 6);
  return {
    title: cleanText(node.name) || 'Untitled recipe',
    description: cleanText(node.description).slice(0, 400),
    image: firstImage(node.image),
    sourceUrl,
    servings: servings || 4,
    yieldText,
    prepMin: parseDuration(node.prepTime),
    cookMin: parseDuration(node.cookTime),
    totalMin: parseDuration(node.totalTime) || ((parseDuration(node.prepTime) || 0) + (parseDuration(node.cookTime) || 0)) || null,
    ingredients: [].concat(node.recipeIngredient || node.ingredients || []).map(cleanText).filter(Boolean),
    steps: flattenInstructions(node.recipeInstructions),
    tags,
    keywords: keywords.map(cleanText).filter(Boolean).slice(0, 10),
  };
}

// ---------- importing from pasted text ----------
const ING_HEAD = /^(ingredients?|you('ll)? need|what you need)\s*:?$/i;
const STEP_HEAD = /^(instructions?|directions?|method|steps|preparation|how to make( it)?)\s*:?$/i;

export function parseRecipeText(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim());
  const nonEmpty = lines.filter(Boolean);
  if (!nonEmpty.length) return null;
  let title = nonEmpty[0].replace(/^#+\s*/, '');
  const ingredients = [], steps = [];
  let mode = null;
  let sawHeaders = false;
  for (const line of lines.slice(lines.indexOf(nonEmpty[0]) + 1)) {
    if (!line) continue;
    const bare = line.replace(/^#+\s*/, '').replace(/[*_]/g, '');
    if (ING_HEAD.test(bare)) { mode = 'ing'; sawHeaders = true; continue; }
    if (STEP_HEAD.test(bare)) { mode = 'step'; sawHeaders = true; continue; }
    if (mode === 'ing') ingredients.push(bare.replace(/^[-•*▢□☐]\s*/, ''));
    else if (mode === 'step') steps.push({ text: bare.replace(/^(step\s*)?\d+[.):]\s*/i, '').replace(/^[-•*]\s*/, ''), section: null });
  }
  if (!sawHeaders) {
    // No headings: lines that start with an amount are ingredients, the rest are steps
    for (const line of nonEmpty.slice(1)) {
      const p = parseIngredient(line);
      if (p.qty != null && line.length < 80) ingredients.push(line.replace(/^[-•*]\s*/, ''));
      else steps.push({ text: line.replace(/^(step\s*)?\d+[.):]\s*/i, ''), section: null });
    }
  }
  if (ING_HEAD.test(title) || STEP_HEAD.test(title)) title = 'Untitled recipe';
  return { title, description: '', image: '', sourceUrl: '', servings: 4, yieldText: '', prepMin: null, cookMin: null, totalMin: null, ingredients, steps: steps.filter((s) => s.text), tags: [], keywords: [] };
}
