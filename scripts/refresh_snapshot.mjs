// Rebuilds the embedded SNAPSHOT in index.html with fresh 1-year daily data.
// Run by the daily GitHub Action (or manually: `node scripts/refresh_snapshot.mjs`).
// Node 18+ (global fetch).

import fs from "node:fs";

const FILE = "index.html";
let html = fs.readFileSync(FILE, "utf8");

// Pull the ticker symbols straight out of the STOCKS array in index.html.
const start = html.indexOf("const STOCKS");
const stocksBlock = html.slice(start, html.indexOf("];", start) + 2);
const symbols = [...new Set([...stocksBlock.matchAll(/\{\s*t:\s*"([^"]+)"/g)].map((m) => m[1]))];

console.log(`Refreshing ${symbols.length} symbols…`);

const out = {};
for (const s of symbols) {
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1y&interval=1d`,
      { headers: { "User-Agent": "Mozilla/5.0" } }
    );
    const d = (await r.json())?.chart?.result?.[0];
    if (!d) { console.warn("  skip", s); continue; }
    const m = d.meta, ts = d.timestamp || [], cl = d.indicators?.quote?.[0]?.close || [];
    const pairs = ts.map((t, i) => [t, cl[i]]).filter((p) => p[1] != null);
    out[s] = {
      meta: {
        regularMarketPrice: m.regularMarketPrice,
        fiftyTwoWeekHigh: m.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: m.fiftyTwoWeekLow,
        shortName: m.shortName || m.longName || s,
      },
      timestamp: pairs.map((p) => p[0]),
      indicators: { quote: [{ close: pairs.map((p) => +p[1].toFixed(2)) }] },
    };
  } catch (e) {
    console.warn("  error", s, e.message);
  }
  await new Promise((r) => setTimeout(r, 120)); // be gentle on Yahoo
}

const today = new Date().toISOString().slice(0, 10);
const block =
  "const SNAPSHOT = " + JSON.stringify(out) + ";\nconst SNAPSHOT_DATE = " + JSON.stringify(today) + ";";

html = html.replace(/const SNAPSHOT = [\s\S]*?const SNAPSHOT_DATE = .*?;/, () => block);
fs.writeFileSync(FILE, html);
console.log(`Wrote snapshot for ${Object.keys(out).length} symbols (date ${today}).`);
