// Picks cards to sell to reach a goal. No page code in here, so it can be tested by itself.
export const net = (price, { fee, order }) => price * (1 - fee / 100) - order;
export function plan(items, goal, { mode = 'few', fee = 13.25, order = 0.4, min = 5 } = {}) {
  const pool = [];
  for (const i of items) {
    if (i.watched || i.price == null || i.price < min) continue; // starred cards are favorites, never sold
    const take = net(i.price, { fee, order }); if (take <= 0) continue;
    const off = i.high ? Math.max(0, (i.high.price - i.price) / i.high.price) : 1;
    for (let n = mode === 'spare' ? 1 : 0; n < i.qty; n++) pool.push({ item: i, take, off });
  }
  pool.sort(mode === 'time' ? (a, b) => a.off - b.off || b.take - a.take : (a, b) => b.take - a.take);
  const picks = []; let sum = 0;
  if (mode === 'few') { // biggest first, but let the last card be the smallest that still gets there
    while (pool.length && sum < goal) { const need = goal - sum, last = pool.findLast((c) => c.take >= need), c = last ?? pool[0]; pool.splice(pool.indexOf(c), 1); picks.push(c); sum += c.take; }
  } else for (const c of pool) { if (sum >= goal) break; picks.push(c); sum += c.take; }
  // Drop anything the goal turns out not to need.
  for (const c of [...picks].sort((a, b) => a.take - b.take)) if (sum - c.take >= goal) { picks.splice(picks.indexOf(c), 1); sum -= c.take; }
  return { picks, sum, reached: sum >= goal };
}
