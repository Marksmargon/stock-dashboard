# Stock Watchlist Dashboard

A single-page live stock dashboard: prices, 1d / 1w / 1m / YTD change, 52-week
range, sparklines, category summaries, pre/after-hours, a market open/closed
badge, auto-refresh, and an in-page "add ticker" box.

## How the data works

The browser only ever calls **`/.netlify/functions/chart`** on this same site —
so there is no CORS issue and no public-proxy rate-limiting. That function:

1. Fetches history + metadata from Yahoo Finance (server-side).
2. For **US** symbols, overlays **Finnhub's real-time** last price.
3. Returns the merged data to the page.

The Finnhub API key lives only in the `FINNHUB_API_KEY` environment variable —
it is **never** sent to the browser or committed to the repo. If the key is
missing, the site still works and just shows Yahoo's (~15-min delayed) prices.

Non-US tickers (e.g. `*.TA` Tel Aviv, `^`-prefixed indexes) always use Yahoo.

There is also an embedded **snapshot** baked into `index.html` so the page shows
data instantly even before the live calls return.

## One-time setup

### 1. Put this folder on GitHub
Create a new repository and upload these files (drag-and-drop in the GitHub web
UI is fine, or `git init && git add . && git commit && git push`).

### 2. Connect the repo to Netlify
In Netlify: **Add new site → Import an existing project → GitHub →** pick the
repo. No build command is needed; `netlify.toml` already sets:
- publish directory: `.`
- functions directory: `netlify/functions`

### 3. Add the Finnhub key (keeps it secret)
Netlify → **Site settings → Environment variables → Add a variable**:
- Key: `FINNHUB_API_KEY`
- Value: *your Finnhub key*

Redeploy (Netlify → Deploys → Trigger deploy) so the function picks it up.

That's it. Every `git push` now auto-deploys in ~20 seconds.

### 4. (Optional) Daily snapshot refresh
`.github/workflows/refresh-snapshot.yml` runs `scripts/refresh_snapshot.mjs`
each weekday after the US close, rebuilds the embedded snapshot, and commits it
(which triggers a Netlify deploy). Enable Actions on the repo and make sure
workflow write permissions are on (Settings → Actions → General → Workflow
permissions → Read and write).

## Editing your watchlist
Open `index.html` and edit the `STOCKS` array near the top of the `<script>`:

```js
const STOCKS = [
  {t:"AAPL", cat:"Tech"},
  {t:"SPY",  cat:"ETF", shares:10, cost:520},  // shares/cost are optional (enables P&L)
  ...
];
```

Commit + push, and the live site updates automatically. Visitors can also add
their own tickers via the in-page box (saved in their own browser only).

## Going to true streaming real-time (optional)
This uses Finnhub's REST quote (refreshed on load + every 60s if auto-refresh is
on). Finnhub's free tier also offers a websocket that streams live trades for up
to 50 US symbols — wiring that in would give tick-by-tick updates. Ask and it
can be added.

*Data is for personal use and may be delayed. Not investment advice.*

## Live watchlist database (Netlify Blobs)
The watchlist is stored server-side via Netlify Blobs and served by
`netlify/functions/watchlist`. Add/remove from the in-page box updates it live
for everyone — no redeploy. Writes are gated by a passcode:

- Set a Netlify env var **`EDIT_PASSCODE`** to any secret you choose, then redeploy.
- On the site, type that passcode in the "Edit passcode" box before adding/removing.
- Without `EDIT_PASSCODE` set, all edits are rejected (view-only).

`netlify/functions/watchlist.mjs` is pre-bundled (includes the @netlify/blobs
client) so it deploys via drag-and-drop with no `npm install`.
