import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIngredient, formatIngredient, formatNumber, normalizeName, aisleFor, mergeIngredients,
  findTimers, parseDuration, extractRecipeFromHtml, parseRecipeText } from '../js/parse.js';

test('parses ingredient amounts and units', () => {
  const cases = [
    ['1 1/2 cups all-purpose flour', 1.5, 'cup', 'all-purpose flour'],
    ['½ tsp salt', 0.5, 'tsp', 'salt'],
    ['2-3 cloves garlic, minced', 2, 'clove', 'garlic, minced'],
    ['1 (14 oz) can diced tomatoes', 1, 'can', '(14 oz) diced tomatoes'],
    ['2 Tbsp olive oil', 2, 'tbsp', 'olive oil'],
    ['1 T butter', 1, 'tbsp', 'butter'],
    ['1 t vanilla', 1, 'tsp', 'vanilla'],
    ['3 large eggs', 3, null, 'large eggs'],
    ['1½ lbs chicken thighs', 1.5, 'lb', 'chicken thighs'],
    ['200g spaghetti', 200, 'g', 'spaghetti'],
    ['Salt to taste', null, null, 'Salt to taste'],
    ['2 G something', 2, null, 'G something'],
  ];
  for (const [line, qty, unit, name] of cases) {
    const p = parseIngredient(line);
    assert.equal(p.qty, qty, line); assert.equal(p.unit, unit, line); assert.equal(p.name, name, line);
  }
  assert.equal(parseIngredient('2-3 cloves garlic').qtyMax, 3);
});

test('scales and formats', () => {
  assert.equal(formatNumber(1.5), '1½');
  assert.equal(formatNumber(0.333), '⅓');
  assert.equal(formatNumber(0.99), '1');
  assert.equal(formatIngredient(parseIngredient('1 cup milk'), 2), '2 cups milk');
  assert.equal(formatIngredient(parseIngredient('3/4 tsp salt'), 0.5), '⅜ tsp salt');
  assert.equal(formatIngredient(parseIngredient('2-3 cloves garlic'), 2), '4–6 cloves garlic');
});

test('normalizes names for merging', () => {
  assert.equal(normalizeName('yellow onions, diced'), 'yellow onion');
  assert.equal(normalizeName('Tomatoes'), 'tomato');
  assert.equal(normalizeName('fresh cilantro (chopped)'), 'cilantro');
  assert.equal(normalizeName('berries'), 'berry');
});

test('aisles', () => {
  assert.equal(aisleFor('red bell pepper'), 'Produce');
  assert.equal(aisleFor('black pepper'), 'Spices & Oils');
  assert.equal(aisleFor('olive oil'), 'Spices & Oils');
  assert.equal(aisleFor('eggplant'), 'Produce');
  assert.equal(aisleFor('eggs'), 'Dairy & Eggs');
  assert.equal(aisleFor('peanut butter'), 'Canned & Jarred');
  assert.equal(aisleFor('chicken broth'), 'Canned & Jarred');
  assert.equal(aisleFor('ground beef'), 'Meat & Seafood');
  assert.equal(aisleFor('garlic powder'), 'Spices & Oils');
  assert.equal(aisleFor('garlic'), 'Produce');
  assert.equal(aisleFor('flour'), 'Pantry');
  assert.equal(aisleFor('nutmeg'), 'Spices & Oils');
});

test('merges grocery items across recipes', () => {
  const items = [
    { ing: parseIngredient('1 cup milk'), recipeTitle: 'A' },
    { ing: parseIngredient('2 tbsp milk'), recipeTitle: 'B' },
    { ing: parseIngredient('1 onion, diced'), recipeTitle: 'A' },
    { ing: parseIngredient('2 onions'), recipeTitle: 'B' },
    { ing: parseIngredient('1 lb ground beef'), scale: 2, recipeTitle: 'A' },
  ];
  const out = mergeIngredients(items);
  const by = Object.fromEntries(out.map((o) => [o.key, o]));
  assert.equal(by['milk'].amount, '1⅛ cups');
  assert.equal(by['onion'].amount, '3');
  assert.deepEqual(by['onion'].from, ['A', 'B']);
  assert.equal(by['beef'].amount, '2 lb');
});

test('finds timers in steps', () => {
  const t = findTimers('Simmer for 10-12 minutes, then rest 1 hour.');
  assert.deepEqual(t.map((x) => x.seconds), [600, 3600]);
  assert.equal(parseDuration('PT1H30M'), 90);
  assert.equal(parseDuration('PT0M'), null);
});

test('extracts schema.org recipe from HTML with @graph and sections', () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [{ '@type': 'WebPage' }, {
      '@type': ['Recipe'], name: 'Best Chili &amp; Cornbread', recipeYield: ['6', '6 servings'],
      image: [{ url: 'https://x/a.jpg' }], totalTime: 'PT1H', recipeIngredient: ['1 lb beef', '2 <b>onions</b>'],
      recipeCategory: 'Dinner',
      recipeInstructions: [{ '@type': 'HowToSection', name: 'Chili', itemListElement: [{ '@type': 'HowToStep', text: 'Brown beef.' }] },
        { '@type': 'HowToStep', text: 'Serve.' }],
    }],
  })}</script></head></html>`;
  const r = extractRecipeFromHtml(html, 'https://x');
  assert.equal(r.title, 'Best Chili & Cornbread');
  assert.equal(r.servings, 6);
  assert.equal(r.totalMin, 60);
  assert.equal(r.image, 'https://x/a.jpg');
  assert.deepEqual(r.ingredients, ['1 lb beef', '2 onions']);
  assert.deepEqual(r.steps, [{ text: 'Brown beef.', section: 'Chili' }, { text: 'Serve.', section: null }]);
  assert.deepEqual(r.tags, ['dinner']);
  assert.equal(extractRecipeFromHtml('<html>no recipe</html>'), null);
});

test('parses pasted text', () => {
  const r = parseRecipeText(`Garlic Pasta\n\nIngredients\n- 200g spaghetti\n- 4 cloves garlic\n\nInstructions\n1. Boil pasta 10 minutes.\n2. Fry garlic.`);
  assert.equal(r.title, 'Garlic Pasta');
  assert.deepEqual(r.ingredients, ['200g spaghetti', '4 cloves garlic']);
  assert.deepEqual(r.steps.map((s) => s.text), ['Boil pasta 10 minutes.', 'Fry garlic.']);
  const r2 = parseRecipeText(`Toast\n2 slices bread\n1 tbsp butter\nToast the bread.\nSpread butter.`);
  assert.equal(r2.ingredients.length, 2);
  assert.equal(r2.steps.length, 2);
});

test('grocery list fixes: cans, whole items, "to taste"', () => {
  const out = mergeIngredients([
    { ing: parseIngredient('1 (28 oz) can crushed tomatoes') },
    { ing: parseIngredient('2 (15 oz) cans kidney beans, drained') },
    { ing: parseIngredient('1 large egg'), scale: 1.25 },
    { ing: parseIngredient('Salt and black pepper to taste') },
    { ing: parseIngredient('1 cup frozen peas') },
  ]);
  const by = Object.fromEntries(out.map((o) => [o.key, o]));
  assert.equal(by['tomato'].aisle, 'Canned & Jarred');
  assert.equal(by['kidney bean'].aisle, 'Canned & Jarred');
  assert.equal(by['egg'].amount, '2');
  assert.equal(by['salt black pepper'].name, 'Salt and black pepper');
  assert.equal(by['frozen pea'] ? by['frozen pea'].aisle : by['pea'].aisle, 'Frozen');
});
