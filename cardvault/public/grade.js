// Is grading worth it? Pure sums, no page code.
export function gradeMath({ raw, ten, nine, cost, chance, fee = 13.25, order = 0.4 }) {
  const keep = (p) => Math.max(0, p * (1 - fee / 100) - order), now = keep(raw), win = keep(ten) - cost, miss = keep(nine) - cost, c = chance / 100;
  const expected = win * c + miss * (1 - c), need = win === miss ? (win > now ? 0 : null) : (now - miss) / (win - miss);
  return { now, win, miss, expected, gain: expected - now, need: need == null || need > 1 ? null : Math.max(0, need) }; // need: chance of a 10 where both choices pay the same
}
