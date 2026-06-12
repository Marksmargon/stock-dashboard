// Serverless data endpoint for the Stock Watchlist Dashboard.
//
// The browser only ever calls THIS function (same-origin) — so there is no CORS
// problem and no dependency on a public CORS proxy. The function fetches the
// chart/history from Yahoo server-side, and for US symbols overlays Finnhub's
// real-time last price. The Finnhub key is read from the FINNHUB_API_KEY
// environment variable and never reaches the browser.
//
// If FINNHUB_API_KEY is not set, the function still works and simply returns
// Yahoo's (delayed) data — so the site is functional before you add the key.

const KEY = process.env.FINNHUB_API_KEY;
const isUS = (s) => !s.includes(".") && !s.startsWith("^");

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const symbol = (q.symbol || "").trim();
  const range = q.range || "1y";
  const interval = q.interval || "1d";
  const pre = q.pre === "1";
  if (!symbol) return resp(400, { error: "missing symbol" }, false);

  // 1) History + metadata from Yahoo (server-side: no CORS, no public proxy).
  const yUrl =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
    `?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}` +
    (pre ? "&includePrePost=true" : "");

  let data;
  try {
    const r = await fetch(yUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    data = await r.json();
  } catch (e) {
    return resp(502, { error: "yahoo fetch failed" }, false);
  }

  const result = data && data.chart && data.chart.result && data.chart.result[0];
  if (!result) return resp(200, data || { chart: { result: null } }, false);

  // 2) Overlay Finnhub real-time last price for US symbols (key stays server-side).
  if (KEY && isUS(symbol)) {
    try {
      const fr = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${KEY}`
      );
      const fq = await fr.json();
      if (fq && typeof fq.c === "number" && fq.c > 0) {
        result.meta = result.meta || {};
        // preserve Yahoo's own regular-session price (last settled close outside RTH) before
        // overlaying Finnhub's last trade, which can include pre/post-market trades
        if (typeof result.meta.regularMarketPrice === "number")
          result.meta.yahooRegularMarketPrice = result.meta.regularMarketPrice;
        result.meta.regularMarketPrice = fq.c; // real-time last trade
        if (typeof fq.pc === "number" && fq.pc > 0) result.meta.finnhubPrevClose = fq.pc;
        result.meta.dataSource = "finnhub+yahoo";
      }
    } catch (e) {
      /* fall back to Yahoo's price */
    }
  }

  // history responses are cacheable briefly; intraday/quote stay fresh
  return resp(200, data, interval === "1d" && !pre);
};

function resp(code, body, cacheable) {
  return {
    statusCode: code,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "cache-control": cacheable ? "public, max-age=30" : "no-store",
    },
    body: JSON.stringify(body),
  };
}
