import pokemon from './pokemon.js';
import magic from './magic.js';
import yugioh from './yugioh.js';
import tcgcsv from './tcgcsv.js';
import sports from './sports.js';
export const sources = { pokemon, magic, yugioh, tcgcsv, sports };

export function getCard(id) {
  const i = id.indexOf(':'), source = sources[id.slice(0, i)];
  if (!source) throw new Error('Unknown card');
  return source.card(id.slice(i + 1));
}
// game: 'all', a live source id, or 'tcgcsv:<category>'
export async function search(text, game = 'all') {
  if (game.startsWith('tcgcsv:')) return { cards: tcgcsv.search(text, Number(game.slice(7))), problems: [] };
  const list = game === 'all' ? [pokemon, magic, yugioh, sports].filter((s) => s.configured()) : [sources[game]];
  if (!list[0]) throw new Error('Unknown game');
  if (!list[0].configured()) throw new Error(`${list[0].label} needs a key first. Open Sources to see how.`);
  const results = await Promise.allSettled(list.map((s) => s.search(text)));
  const ok = results.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const cards = [];
  for (let i = 0; i < 400; i++) for (const l of ok) if (l[i]) cards.push(l[i]); // interleave games
  return { cards, problems: results.filter((r) => r.status === 'rejected').map((r) => r.reason.message) };
}
