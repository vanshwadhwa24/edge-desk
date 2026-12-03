// Pure math for Edge Desk. No I/O so it can be unit tested.
export interface Pricing { buyYes: number; sellYes: number; buyNo: number; sellNo: number } // USD per $1 share

export const fromMicro = (v: number | null | undefined): number => (v ? v / 1e6 : 0);

/** Round-trip cost of buying YES then selling it straight back, as a share of the buy price. */
export function roundTripCost(p: Pricing): number {
  if (!p.buyYes) return 1;
  return Math.max(0, (p.buyYes - p.sellYes) / p.buyYes);
}

/** Probability the market implies for YES, using the midpoint of buy and sell. */
export function midYes(p: Pricing): number {
  if (p.sellYes && p.buyYes) return (p.buyYes + p.sellYes) / 2;
  return p.buyYes || p.sellYes || 0;
}

export interface EdgeResult {
  side: "YES" | "NO" | "NONE";
  price: number;          // what you pay per share
  evPerDollar: number;    // expected profit per $1 staked, after paying the ask
  breakEven: number;      // probability you must believe to break even on that side
  kellyFraction: number;  // fraction of bankroll, full Kelly, 0 if no edge
  stake: number;          // bankroll * kelly * kellyScale
}

/**
 * Given your own probability that YES happens, pick the better side to buy and size it.
 * Prices are the ask you actually pay, so the spread is already inside the result.
 */
export function edge(p: Pricing, yourProbYes: number, bankroll: number, kellyScale = 0.25): EdgeResult {
  const q = Math.min(1, Math.max(0, yourProbYes));
  const opts = [
    { side: "YES" as const, price: p.buyYes, win: q },
    { side: "NO" as const, price: p.buyNo, win: 1 - q },
  ].filter((o) => o.price > 0 && o.price < 1);
  let best: EdgeResult = { side: "NONE", price: 0, evPerDollar: 0, breakEven: 0, kellyFraction: 0, stake: 0 };
  let bestEv = 0;
  for (const o of opts) {
    const ev = o.win / o.price - 1;
    if (ev > bestEv) {
      bestEv = ev;
      const b = 1 / o.price - 1; // net odds per $1
      const k = Math.max(0, (o.win * b - (1 - o.win)) / b);
      best = { side: o.side, price: o.price, evPerDollar: ev, breakEven: o.price, kellyFraction: k, stake: bankroll * k * kellyScale };
    }
  }
  if (best.side === "NONE" && opts.length) {
    const o = opts.reduce((a, b) => (a.win / a.price > b.win / b.price ? a : b));
    best.price = o.price; best.breakEven = o.price; best.evPerDollar = o.win / o.price - 1;
  }
  return best;
}

export interface BookCheck {
  count: number;
  sumBuyYes: number;   // cost of buying YES on every outcome
  sumSellYes: number;  // bid for YES on every outcome
  sumBuyNo: number;    // cost of buying NO on every outcome
  lockedProfitYes: number; // $ locked per $1 payout by buying YES on all, if exactly one wins (negative = costs)
  lockedProfitNo: number;  // $ locked by buying NO on all: pays n-1 for sure, if exactly one wins
  looksExclusive: boolean; // mid probabilities add to roughly 1, so outcomes look mutually exclusive
  verdict: "buy-all-yes" | "buy-all-no" | "fair" | "not-a-single-winner-book";
}

/** Sum a multi-outcome event. Only flag when it looks like one winner; ladders ("by March, by June") sum far from 1. */
export function checkBook(rows: Pricing[], title = ""): BookCheck {
  const sumBuyYes = rows.reduce((a, r) => a + r.buyYes, 0);
  const sumSellYes = rows.reduce((a, r) => a + r.sellYes, 0);
  const sumBuyNo = rows.reduce((a, r) => a + r.buyNo, 0);
  const lockedProfitYes = 1 - sumBuyYes;
  const lockedProfitNo = rows.length - 1 - sumBuyNo;
  const mid = (sumBuyYes + sumSellYes) / 2;
  // Titles like "by ...", "before 2027", "hit", "how high" describe ladders where several outcomes can be true at once.
  const ladderTitle = /\b(by|before|hit|reach|how high|how low|at least|above|below)\b|\.\.\./i.test(title);
  const looksExclusive = mid >= 0.9 && mid <= 1.12 && !ladderTitle;
  let verdict: BookCheck["verdict"] = "fair";
  if (!looksExclusive) verdict = "not-a-single-winner-book";
  else if (lockedProfitYes > 0.005) verdict = "buy-all-yes";
  else if (lockedProfitNo > 0.005) verdict = "buy-all-no";
  return { count: rows.length, sumBuyYes, sumSellYes, sumBuyNo, lockedProfitYes, lockedProfitNo, looksExclusive, verdict };
}
