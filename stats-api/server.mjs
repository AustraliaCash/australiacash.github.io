import http from "node:http";

const HOST = process.env.API_HOST || "127.0.0.1";
const PORT = Number(process.env.API_PORT || 8788);
const RPC_URL = process.env.AUS_RPC_URL || "http://127.0.0.1:4466/";
const RPC_USER = process.env.AUS_RPC_USER;
const RPC_PASSWORD = process.env.AUS_RPC_PASSWORD;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://australiacash.github.io";
const CACHE_MS = Number(process.env.CACHE_MS || 30000);
const SUPPLY_CACHE_MS = Number(process.env.SUPPLY_CACHE_MS || 600000);

let cache = { updatedAt: null, blocks: null, difficulty: null, connections: null, circulatingSupply: null };
let refreshing = false;
let lastSupplyAt = 0;
let rpcId = 0;

async function rpc(method, params = [], timeoutMs = 15000) {
  if (!RPC_USER || !RPC_PASSWORD) throw new Error("AUS_RPC_USER and AUS_RPC_PASSWORD must be configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(RPC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Basic " + Buffer.from(RPC_USER + ":" + RPC_PASSWORD).toString("base64")
      },
      body: JSON.stringify({ jsonrpc: "1.0", id: ++rpcId, method, params }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Core RPC returned HTTP " + response.status);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "Core RPC error");
    return payload.result;
  } finally {
    clearTimeout(timer);
  }
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [chain, network] = await Promise.all([
      rpc("getblockchaininfo"),
      rpc("getnetworkinfo")
    ]);
    cache = {
      ...cache,
      updatedAt: new Date().toISOString(),
      blocks: Number.isFinite(chain.blocks) ? chain.blocks : null,
      difficulty: Number.isFinite(chain.difficulty) ? chain.difficulty : null,
      connections: Number.isFinite(network.connections) ? network.connections : null
    };
  } catch (error) {
    console.error("Could not refresh AustraliaCash node stats:", error.message);
  } finally {
    refreshing = false;
  }
}

async function refreshSupply() {
  if (Date.now() - lastSupplyAt < SUPPLY_CACHE_MS) return;
  lastSupplyAt = Date.now();
  try {
    // This may be a comparatively expensive RPC. Run it infrequently and cache the result.
    const result = await rpc("gettxoutsetinfo", [], 180000);
    if (Number.isFinite(result.total_amount)) cache.circulatingSupply = result.total_amount;
  } catch (error) {
    console.error("Could not refresh UTXO supply estimate:", error.message);
  }
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin === ALLOWED_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.writeHead(204).end();
    return;
  }
  if (req.method !== "GET" || req.url?.split("?")[0] !== "/api/stats") {
    res.writeHead(404, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Not found" }));
    return;
  }
  if (!cache.updatedAt || Date.now() - Date.parse(cache.updatedAt) > CACHE_MS) await refresh();
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({
    updatedAt: cache.updatedAt,
    blocks: cache.blocks,
    difficulty: cache.difficulty,
    connections: cache.connections,
    circulatingSupply: cache.circulatingSupply,
    supplyMethod: "utxo_total"
  }));
});

server.listen(PORT, HOST, () => {
  console.log(`AustraliaCash stats API listening on http://${HOST}:${PORT}`);
  refresh();
  setTimeout(refreshSupply, 15000);
  setInterval(refresh, CACHE_MS);
  setInterval(refreshSupply, SUPPLY_CACHE_MS);
});
