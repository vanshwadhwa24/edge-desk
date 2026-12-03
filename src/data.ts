import { Pricing, fromMicro, roundTripCost, midYes, checkBook, BookCheck } from "./calc";

const API = "https://api.jup.ag/prediction/v1/events";
const PAGE = 100;
const PAGES = 12;

export interface Mkt {
  id: string; eventId: string; event: string; title: string; provider: string; category: string;
  p: Pricing; mid: number; rtc: number; volume: number; closeTime: number | null; rules: string;
}
export interface Book extends BookCheck { eventId: string; event: string; provider: string; volume: number; closeTime: number | null }
export interface Snapshot { fetchedAt: string; eventCount: number; markets: Mkt[]; books: Book[] }

async function page(start: number): Promise<any[]> {
  const r = await fetch(`${API}?includeMarkets=true&start=${start}&end=${start + PAGE}`, { headers: { "user-agent": "edge-desk/1.0" } });
  if (!r.ok) throw new Error(`Jupiter prediction API ${r.status}`);
  const j: any = await r.json();
  return j.data ?? [];
}

export async function loadSnapshot(): Promise<Snapshot> {
  const pages = await Promise.all(Array.from({ length: PAGES }, (_, i) => page(i * PAGE).catch(() => [])));
  const events = pages.flat();
  const markets: Mkt[] = [];
  const books: Book[] = [];
  for (const e of events) {
    const open = (e.markets ?? []).filter((m: any) => m.status === "open" && m.pricing && m.pricing.buyYesPriceUsd && m.pricing.buyNoPriceUsd);
    const rows: Pricing[] = [];
    let vol = 0;
    for (const m of open) {
      const p: Pricing = { buyYes: fromMicro(m.pricing.buyYesPriceUsd), sellYes: fromMicro(m.pricing.sellYesPriceUsd), buyNo: fromMicro(m.pricing.buyNoPriceUsd), sellNo: fromMicro(m.pricing.sellNoPriceUsd) };
      if (p.buyYes <= 0 || p.buyYes >= 1) continue;
      rows.push(p);
      const v = Number(m.pricing.volume) || 0;
      vol += v;
      markets.push({
        id: m.marketId, eventId: e.eventId, event: e.metadata?.title ?? "", title: m.title ?? "", provider: m.provider ?? e.metadata?.series ?? "",
        category: e.category ?? "", p, mid: midYes(p), rtc: roundTripCost(p), volume: v,
        closeTime: m.closeTime ?? null, rules: String(m.rulesPrimary ?? "").slice(0, 700),
      });
    }
    if (rows.length >= 2) {
      const b = checkBook(rows, e.metadata?.title ?? "");
      books.push({ ...b, eventId: e.eventId, event: e.metadata?.title ?? "", provider: open[0]?.provider ?? "", volume: vol, closeTime: e.metadata?.closeTime ? Date.parse(e.metadata.closeTime) / 1000 : null });
    }
  }
  return { fetchedAt: new Date().toISOString(), eventCount: events.length, markets, books };
}
