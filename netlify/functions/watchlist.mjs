// Watchlist API (Netlify Functions v2) backed by Netlify Blobs.
//   GET  -> { stocks:[...] }   (seeds DEFAULT on first run)
//   POST -> { action:"add"|"remove", ticker, cat?, passcode }
// Writes require env var EDIT_PASSCODE to match body.passcode.
import { getStore } from "@netlify/blobs";

const DEFAULT = [{"t": "AIPO", "cat": "AI ETF"}, {"t": "THNQ", "cat": "AI ETF"}, {"t": "AIQ", "cat": "AI ETF"}, {"t": "LUNR", "cat": "Space"}, {"t": "RKLB", "cat": "Space"}, {"t": "SATL", "cat": "Space"}, {"t": "COHR", "cat": "Photonics"}, {"t": "LITE", "cat": "Photonics"}, {"t": "GLW", "cat": "Photonics"}, {"t": "MU", "cat": "Semiconductors"}, {"t": "AMD", "cat": "Semiconductors"}, {"t": "NBIS", "cat": "AI Infrastructure"}, {"t": "NOW", "cat": "AI Software"}, {"t": "ONDS", "cat": "Drones/Defense"}, {"t": "SOFI", "cat": "Fintech"}, {"t": "PANW", "cat": "Cybersecurity"}, {"t": "HIMS", "cat": "Healthcare"}, {"t": "PSIX", "cat": "Power/Energy"}, {"t": "SEI", "cat": "Power/Energy"}, {"t": "TE", "cat": "Power/Energy"}, {"t": "SEDG", "cat": "Power/Energy"}, {"t": "CLSK", "cat": "Crypto/Mining"}, {"t": "RIOT", "cat": "Crypto/Mining"}, {"t": "IREN", "cat": "Crypto/Mining"}, {"t": "SHAZ", "cat": "AI Infrastructure"}, {"t": "HPE", "cat": "AI Infrastructure"}, {"t": "CRWV", "cat": "AI Infrastructure"}, {"t": "VSAT", "cat": "Space"}, {"t": "SNOW", "cat": "AI Software"}, {"t": "MRVL", "cat": "Semiconductors"}, {"t": "SMCI", "cat": "AI Infrastructure"}, {"t": "BE", "cat": "Power/Energy"}, {"t": "MPC", "cat": "Power/Energy"}, {"t": "OKLO", "cat": "Power/Energy"}, {"t": "HIVE", "cat": "Crypto/Mining"}, {"t": "CORZ", "cat": "Crypto/Mining"}, {"t": "LLY", "cat": "Healthcare"}, {"t": "RGTI", "cat": "Quantum"}, {"t": "DELL", "cat": "AI Infrastructure"}, {"t": "ENLT", "cat": "Power/Energy"}, {"t": "KEEL", "cat": "Infrastructure"}, {"t": "SMSH.TA", "cat": "Drones/Defense"}, {"t": "TA90.TA", "cat": "Index"}];

function watchStore(){
  try { return getStore("watchlist"); }
  catch (e) {
    const siteID = process.env.NETLIFY_SITE_ID, token = process.env.NETLIFY_API_TOKEN;
    if (siteID && token) return getStore({ name: "watchlist", siteID, token });
    throw e;
  }
}
const json = (code, obj) => new Response(JSON.stringify(obj), {
  status: code,
  headers: { "content-type":"application/json", "access-control-allow-origin":"*", "cache-control":"no-store" },
});

export default async (req) => {
  const store = watchStore();

  if (req.method === "GET") {
    let list = await store.get("stocks", { type: "json" });
    if (!Array.isArray(list)) { list = DEFAULT; await store.setJSON("stocks", list); }
    return json(200, { stocks: list });
  }

  if (req.method === "POST") {
    const pass = process.env.EDIT_PASSCODE || "";
    let body = {};
    try { body = await req.json(); } catch (e) {}
    if (!pass) return json(403, { error: "Editing is disabled (EDIT_PASSCODE not set on the server)." });
    if ((body.passcode || "") !== pass) return json(401, { error: "Invalid passcode." });

    let list = await store.get("stocks", { type: "json" });
    if (!Array.isArray(list)) list = DEFAULT.slice();
    const t = String(body.ticker || "").trim().toUpperCase();
    if (!t) return json(400, { error: "Missing ticker." });

    if (body.action === "add") {
      if (!list.some((s) => s.t.toUpperCase() === t))
        list.push({ t, cat: (body.cat || "Uncategorized").trim() || "Uncategorized" });
    } else if (body.action === "remove") {
      list = list.filter((s) => s.t.toUpperCase() !== t);
    } else {
      return json(400, { error: "Unknown action." });
    }
    await store.setJSON("stocks", list);
    return json(200, { stocks: list });
  }

  return json(405, { error: "Method not allowed." });
};
