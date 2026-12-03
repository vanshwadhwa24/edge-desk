import { loadSnapshot, Snapshot } from "./data";
import { edge } from "./calc";
import { PAGE_HTML } from "./ui";

const TTL = 90; // seconds

async function snapshot(ctx: ExecutionContext): Promise<Snapshot> {
  const cache = caches.default;
  const key = new Request("https://edge-desk.internal/snapshot");
  const hit = await cache.match(key);
  if (hit) return (await hit.json()) as Snapshot;
  const snap = await loadSnapshot();
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(snap), { headers: { "cache-control": `max-age=${TTL}`, "content-type": "application/json" } })));
  return snap;
}

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

export default {
  async fetch(req: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (url.pathname === "/") return new Response(PAGE_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
      if (url.pathname === "/api/markets") {
        const s = await snapshot(ctx);
        const q = (url.searchParams.get("q") ?? "").toLowerCase();
        const minVol = Number(url.searchParams.get("minVol") ?? 1000);
        const maxMid = Number(url.searchParams.get("maxMid") ?? 0.92), minMid = Number(url.searchParams.get("minMid") ?? 0.08);
        let rows = s.markets.filter((m) => m.volume >= minVol && m.mid >= minMid && m.mid <= maxMid && (!q || (m.event + " " + m.title).toLowerCase().includes(q)));
        rows.sort((a, b) => a.rtc - b.rtc || b.volume - a.volume);
        return json({ fetchedAt: s.fetchedAt, eventCount: s.eventCount, total: rows.length, markets: rows.slice(0, 60) });
      }
      if (url.pathname === "/api/books") {
        const s = await snapshot(ctx);
        const kind = url.searchParams.get("kind") ?? "flagged";
        let rows = s.books.filter((b) => b.looksExclusive && b.verdict !== "fair" && b.count >= 2 && b.volume >= 1000);
        if (kind === "all") rows = s.books.filter((b) => b.looksExclusive);
        rows.sort((a, b) => Math.max(b.lockedProfitYes, b.lockedProfitNo) - Math.max(a.lockedProfitYes, a.lockedProfitNo));
        return json({ fetchedAt: s.fetchedAt, eventCount: s.eventCount, books: rows.slice(0, 40) });
      }
      if (url.pathname === "/api/edge") {
        const s = await snapshot(ctx);
        const id = url.searchParams.get("id") ?? "";
        const m = s.markets.find((x) => x.id === id);
        if (!m) return json({ error: "market not found or no longer open" }, 404);
        const prob = Number(url.searchParams.get("p"));
        const bank = Number(url.searchParams.get("bankroll") ?? 1000);
        const scale = Number(url.searchParams.get("kelly") ?? 0.25);
        if (!(prob >= 0 && prob <= 1)) return json({ error: "p must be between 0 and 1" }, 400);
        return json({ market: m, result: edge(m.p, prob, bank, scale) });
      }
      return new Response("Not found", { status: 404 });
    } catch (e: any) {
      return json({ error: String(e?.message ?? e) }, 502);
    }
  },
};
