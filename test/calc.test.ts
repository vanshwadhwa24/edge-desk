import { edge, roundTripCost, checkBook, midYes } from "../src/calc.ts";
import assert from "node:assert/strict";
const p = { buyYes: 0.40, sellYes: 0.38, buyNo: 0.62, sellNo: 0.60 };
assert.ok(Math.abs(roundTripCost(p) - 0.05) < 1e-9);
assert.ok(Math.abs(midYes(p) - 0.39) < 1e-9);
// you think 55% vs a 0.40 ask: ev = 0.55/0.40 - 1 = 0.375
const e = edge(p, 0.55, 1000, 1);
assert.equal(e.side, "YES");
assert.ok(Math.abs(e.evPerDollar - 0.375) < 1e-9);
// kelly = (q*b - (1-q))/b, b = 1.5 -> (0.825-0.45)/1.5 = 0.25
assert.ok(Math.abs(e.kellyFraction - 0.25) < 1e-9);
assert.ok(Math.abs(e.stake - 250) < 1e-6);
// agree with market: no edge after spread
assert.equal(edge(p, 0.39, 1000).side, "NONE");
// you think 20%: NO at 0.62 wins 80% -> ev = 0.8/0.62-1
const n = edge(p, 0.2, 1000, 1);
assert.equal(n.side, "NO");
assert.ok(Math.abs(n.evPerDollar - (0.8 / 0.62 - 1)) < 1e-9);
// books
const book = checkBook([{ buyYes: .32, sellYes: .30, buyNo: .70, sellNo: .68 }, { buyYes: .62, sellYes: .60, buyNo: .40, sellNo: .38 }]);
assert.equal(book.verdict, "buy-all-yes");
const ladder = checkBook([{ buyYes: .9, sellYes: .88, buyNo: .1, sellNo: .08 }, { buyYes: .8, sellYes: .78, buyNo: .2, sellNo: .18 }, { buyYes: .7, sellYes: .68, buyNo: .3, sellNo: .28 }]);
assert.equal(ladder.verdict, "not-a-single-winner-book");
// 4 outcomes, NO costs 0.70 each = 2.80 < n-1 = 3 -> lock 0.20
const q = { buyYes: .28, sellYes: .26, buyNo: .70, sellNo: .68 };
const noBook = checkBook([q, q, q, q]);
assert.equal(noBook.verdict, "buy-all-no");
assert.ok(Math.abs(noBook.lockedProfitNo - 0.2) < 1e-9);
assert.equal(checkBook([q, q, q, q], "What will Fed Rate hit before 2027?").verdict, "not-a-single-winner-book");
console.log("calc tests ok");
