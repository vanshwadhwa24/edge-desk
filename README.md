# Edge Desk

Live: https://edge-desk.vanshreads.workers.dev

A read-only desk for people trading Solana prediction markets (Jupiter prediction markets API, settled in USD on Solana). Three things:

1. **Cheapest to trade.** Ranks open markets by round-trip cost: what you lose if you buy YES and sell it straight back. Filter by volume and keyword.
2. **Size a bet.** Enter your own probability. Edge Desk compares it with the ask you would actually pay (spread included), picks YES or NO, and shows break-even probability, expected profit per $1 and a fractional Kelly stake.
3. **Book check.** For events where exactly one outcome should win, buying YES on all outcomes should cost about $1 (or NO on all should cost about n-1 paying n-1). When it does not, the book is flagged. Ladder events ("by March", "before 2027", "hit") are excluded because several outcomes can be true at once.

## Honest limits
- Quotes are top of book. A large order can fill worse.
- Jupiter fees are not modelled.
- A flagged book is a lead, not free money. The usual reason is a missing outcome such as "other". Read the rules first.
- No wallet connection, no trading, no funds. Not financial advice.

## Stack
TypeScript on a Cloudflare Worker (free tier). `src/calc.ts` holds the math and is unit tested: `npm test`. `src/data.ts` pulls and normalises Jupiter data, cached 90 seconds at the edge.

## Why Solana
Prices come from Jupiter's Solana prediction markets and settle in USD on Solana. Edge Desk is the pre-trade check a trader there lacked: what does this trade cost, and how big should I go.

## What is new
Built from scratch during the Solana Perps and Prediction Markets hackathon (Dec 2026).
