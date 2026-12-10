const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY"
  }
});

const clientIp = request => request.headers.get("CF-Connecting-IP") || "unknown";

async function enforceLimit(binding, key, message) {
  if (!binding) return json({ error: "Request protection is not configured." }, 503);
  try {
    const { success } = await binding.limit({ key });
    return success ? null : json({ error: message || "Too many requests. Please wait and try again." }, 429);
  } catch {
    return json({ error: "Request protection is temporarily unavailable. Please try again shortly." }, 503);
  }
}

async function readJsonBody(request, maxBytes) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) return { response: json({ error: "The request body is too large." }, 413) };
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) return { response: json({ error: "Content-Type must be application/json." }, 415) };
  let raw = "";
  try {
    const reader = request.body?.getReader();
    if (reader) {
      const chunks = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          return { response: json({ error: "The request body is too large." }, 413) };
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      raw = new TextDecoder().decode(bytes);
    }
  } catch {
    return { response: json({ error: "Unable to read the request body." }, 400) };
  }
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { response: json({ error: "The request body must be a JSON object." }, 400) };
    return { value, raw };
  } catch { return { response: json({ error: "Invalid request format." }, 400) }; }
}

async function callBaseRpc(rpcUrl, method, params = []) {
  let endpoint;
  try {
    endpoint = new URL(rpcUrl);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.hash) {
      return { ok: false, reason: "invalid_configuration" };
    }
  } catch {
    return { ok: false, reason: "invalid_configuration" };
  }
  try {
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: { "content-type": "application/json", "accept": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return { ok: false, reason: "upstream_unavailable" };
    const payload = await response.json();
    if (payload?.error || !Object.prototype.hasOwnProperty.call(payload || {}, "result")) {
      return { ok: false, reason: "invalid_rpc_response" };
    }
    return { ok: true, result: payload.result };
  } catch {
    return { ok: false, reason: "upstream_unavailable" };
  }
}

async function checkBaseRpc(rpcUrl) {
  const result = await callBaseRpc(rpcUrl, "eth_chainId");
  if (!result.ok) return result;
  if (typeof result.result !== "string") return { ok: false, reason: "invalid_rpc_response" };
  const chainId = Number.parseInt(result.result, 16);
  if (!Number.isSafeInteger(chainId) || chainId !== 8453) {
    return { ok: false, reason: "wrong_network", chainId: Number.isSafeInteger(chainId) ? chainId : null };
  }
  return { ok: true, chainId };
}

function formatBaseUnits(value, decimals = 18) {
  const amount = BigInt(value);
  const divisor = 10n ** BigInt(decimals);
  const whole = amount / divisor;
  const fraction = (amount % divisor).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? whole.toString() + "." + fraction : whole.toString();
}

function decodeAbiString(value) {
  if (typeof value !== "string" || !/^0x[0-9a-f]*$/i.test(value)) return null;
  const hex = value.slice(2);
  try {
    if (hex.length >= 128) {
      const offset = Number(BigInt("0x" + hex.slice(0, 64)));
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1024) return null;
      const lengthStart = offset * 2;
      if (lengthStart + 64 > hex.length) return null;
      const length = Number(BigInt("0x" + hex.slice(lengthStart, lengthStart + 64)));
      if (!Number.isSafeInteger(length) || length < 0 || length > 1024) return null;
      const bytes = hex.slice(lengthStart + 64, lengthStart + 64 + length * 2);
      if (bytes.length !== length * 2) return null;
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes.match(/.{2}/g) || [], byte => Number.parseInt(byte, 16))).replace(/\0/g, "").trim() || null;
    }
    if (hex.length === 64) {
      const bytes = hex.replace(/(00)+$/i, "");
      if (!bytes) return null;
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes.match(/.{2}/g) || [], byte => Number.parseInt(byte, 16))).trim() || null;
    }
  } catch {}
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/config" && request.method === "GET") {
      return json({ supabaseUrl: env.SUPABASE_URL || "", supabaseAnonKey: env.SUPABASE_ANON_KEY || "" });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, workers_ai_ready: Boolean(env.AI) });
    }

    const ip = clientIp(request);

    if (url.pathname === "/api/v1/chains") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      const limited = await enforceLimit(env.API_LIMITER, ip + ":v1-chains");
      if (limited) return limited;
      const registryResponse = await env.ASSETS.fetch(new Request(new URL("/chains.json", url.origin)));
      if (!registryResponse.ok) return json({ error: "Network registry is unavailable." }, 503);
      const registry = await registryResponse.json();
      return json({
        version: registry.version,
        updatedAt: registry.updatedAt,
        chains: Array.isArray(registry.chains) ? registry.chains : []
      });
    }

    if (url.pathname === "/api/v1/health") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      const limited = await enforceLimit(env.API_LIMITER, ip + ":v1-health");
      if (limited) return limited;
      if (!env.BASE_RPC_URL) {
        return json({
          ok: false,
          network: "Base Mainnet",
          chainId: 8453,
          providerStatus: "unconfigured",
          checkedAt: new Date().toISOString()
        }, 503);
      }
      const result = await checkBaseRpc(env.BASE_RPC_URL);
      if (!result.ok) {
        return json({
          ok: false,
          network: "Base Mainnet",
          chainId: 8453,
          providerStatus: "unavailable",
          reason: result.reason,
          checkedAt: new Date().toISOString()
        }, 502);
      }
      return json({
        ok: true,
        network: "Base Mainnet",
        chainId: result.chainId,
        providerStatus: "connected",
        checkedAt: new Date().toISOString()
      });
    }
    if (url.pathname === "/api/v1/base/block/latest") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      const limited = await enforceLimit(env.API_LIMITER, ip + ":v1-base-latest-block");
      if (limited) return limited;
      if (!env.BASE_RPC_URL) return json({ error: "Base RPC provider is not configured." }, 503);
      const health = await checkBaseRpc(env.BASE_RPC_URL);
      if (!health.ok) return json({ error: "Base RPC provider is unavailable or misconfigured.", providerStatus: "unavailable" }, 502);
      const result = await callBaseRpc(env.BASE_RPC_URL, "eth_getBlockByNumber", ["latest", false]);
      if (!result.ok || !result.result || typeof result.result.number !== "string") {
        return json({ error: "Latest Base block data is temporarily unavailable." }, 502);
      }
      const block = result.result;
      const timestamp = Number.parseInt(block.timestamp || "0x0", 16);
      return json({
        network: "Base Mainnet",
        chainId: 8453,
        source: "configured Base JSON-RPC provider",
        fetchedAt: new Date().toISOString(),
        block: {
          number: BigInt(block.number).toString(),
          hash: block.hash || null,
          parentHash: block.parentHash || null,
          timestamp: Number.isSafeInteger(timestamp) ? new Date(timestamp * 1000).toISOString() : null,
          gasLimit: block.gasLimit || null,
          gasUsed: block.gasUsed || null,
          transactionCount: Array.isArray(block.transactions) ? block.transactions.length : null
        }
      });
    }

    const contractAddress = url.pathname.startsWith("/api/v1/base/contract/") ? url.pathname.slice("/api/v1/base/contract/".length) : "";
    if (url.pathname.startsWith("/api/v1/base/contract/")) {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      if (!/^0x[a-fA-F0-9]{40}$/.test(contractAddress)) return json({ error: "Enter a valid EVM contract address." }, 400);
      const limited = await enforceLimit(env.API_LIMITER, ip + ":v1-base-contract");
      if (limited) return limited;
      if (!env.BASE_RPC_URL) return json({ error: "Base RPC provider is not configured.", providerStatus: "unconfigured" }, 503);
      const health = await checkBaseRpc(env.BASE_RPC_URL);
      if (!health.ok) return json({ error: "Base RPC provider is unavailable or misconfigured.", providerStatus: "unavailable" }, 502);
      const address = contractAddress;
      const codeResult = await callBaseRpc(env.BASE_RPC_URL, "eth_getCode", [address, "latest"]);
      if (!codeResult.ok || typeof codeResult.result !== "string" || !/^0x[0-9a-f]*$/i.test(codeResult.result)) {
        return json({ error: "Contract bytecode is temporarily unavailable." }, 502);
      }
      const bytecode = codeResult.result;
      const isContract = bytecode !== "0x";
      const metadata = { name: null, symbol: null, decimals: null, totalSupplyRaw: null, totalSupply: null };
      if (isContract) {
        const calls = [
          ["name", "0x06fdde03"],
          ["symbol", "0x95d89b41"],
          ["decimals", "0x313ce567"],
          ["totalSupply", "0x18160ddd"]
        ];
        const results = await Promise.all(calls.map(async ([key, data]) => ({
          key,
          result: await callBaseRpc(env.BASE_RPC_URL, "eth_call", [{ to: address, data }, "latest"])
        })));
        const values = Object.fromEntries(results.map(item => [item.key, item.result.ok ? item.result.result : null]));
        metadata.name = decodeAbiString(values.name);
        metadata.symbol = decodeAbiString(values.symbol);
        if (typeof values.decimals === "string" && /^0x[0-9a-f]+$/i.test(values.decimals)) {
          const decimals = Number.parseInt(values.decimals, 16);
          metadata.decimals = Number.isInteger(decimals) && decimals >= 0 && decimals <= 255 ? decimals : null;
        }
        if (typeof values.totalSupply === "string" && /^0x[0-9a-f]+$/i.test(values.totalSupply)) {
          const raw = BigInt(values.totalSupply).toString();
          metadata.totalSupplyRaw = raw;
          if (metadata.decimals !== null && metadata.decimals <= 36) metadata.totalSupply = formatBaseUnits(raw, metadata.decimals);
        }
      }
      return json({
        network: "Base Mainnet",
        chainId: 8453,
        address,
        source: "configured Base JSON-RPC provider",
        fetchedAt: new Date().toISOString(),
        contract: {
          isContract,
          bytecodeBytes: isContract ? Math.max(0, (bytecode.length - 2) / 2) : 0,
          standard: metadata.symbol !== null || metadata.name !== null || metadata.decimals !== null ? "ERC-20 compatible metadata detected" : null,
          metadata
        }
      });
    }

    const walletMatch = url.pathname.match(/^\/api\/v1\/base\/wallet\/(0x[a-fA-F0-9]{40})$/);
    if (url.pathname.startsWith("/api/v1/base/wallet/")) {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      if (!walletMatch) return json({ error: "Enter a valid EVM wallet address." }, 400);
      const limited = await enforceLimit(env.API_LIMITER, ip + ":v1-base-wallet");
      if (limited) return limited;
      if (!env.BASE_RPC_URL) return json({ error: "Base RPC provider is not configured." }, 503);
      const health = await checkBaseRpc(env.BASE_RPC_URL);
      if (!health.ok) return json({ error: "Base RPC provider is unavailable or misconfigured.", providerStatus: "unavailable" }, 502);
      const address = walletMatch[1];
      const result = await callBaseRpc(env.BASE_RPC_URL, "eth_getBalance", [address, "latest"]);
      if (!result.ok || typeof result.result !== "string" || !/^0x[0-9a-f]+$/i.test(result.result)) {
        return json({ error: "Wallet balance is temporarily unavailable." }, 502);
      }
      const wei = BigInt(result.result);
      return json({
        network: "Base Mainnet",
        chainId: 8453,
        address,
        source: "configured Base JSON-RPC provider",
        fetchedAt: new Date().toISOString(),
        balance: {
          wei: wei.toString(),
          eth: formatBaseUnits(wei.toString(), 18)
        }
      });
    }

    const publicDataPaths = ["/api/montra-intelligence", "/api/token-intelligence", "/api/elysium-chart", "/api/official-token"];
    if (request.method === "GET" && publicDataPaths.includes(url.pathname)) {
      const limited = await enforceLimit(env.API_LIMITER, ip + ":" + url.pathname);
      if (limited) return limited;
    }
    if (request.method === "GET" && url.pathname === "/api/elysium-market") {
      const limited = await enforceLimit(env.MARKET_LIMITER, ip + ":elysium-market", "Market data is being requested too frequently. Please wait before refreshing.");
      if (limited) return limited;
    }




    if (url.pathname === "/api/montra-intelligence" && request.method === "GET") {
      const address = (url.searchParams.get("address") || "").trim().toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(address)) return json({ error: "Enter a valid Elysium token contract address." }, 400);
      const cacheKey = new Request(new URL("/api/montra-intelligence?address=" + address, url.origin).toString());
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
      const base = "https://api.montraxyz.com/api/tokens/" + address;
      try {
        const tokenResponse = await fetch(base, { headers: { "accept": "application/json" }, signal: AbortSignal.timeout(6500) });
        if (!tokenResponse.ok) return json({ error: tokenResponse.status === 404 ? "Montra has no indexed token for this contract address." : "Montra token data is temporarily unavailable." }, tokenResponse.status === 404 ? 404 : 502);
        const tokenPayload = await tokenResponse.json();
        const readOptional = async (path) => {
          try {
            const response = await fetch(base + path, { headers: { "accept": "application/json" }, signal: AbortSignal.timeout(5000) });
            return response.ok ? await response.json() : null;
          } catch { return null; }
        };
        const [holders, trades, candles, health] = await Promise.all([
          readOptional("/holders?limit=20"),
          readOptional("/trades?limit=20"),
          readOptional("/candles?interval=1h&limit=48"),
          fetch("https://api.montraxyz.com/health", { headers: { "accept": "application/json" }, signal: AbortSignal.timeout(4000) }).then(r => r.ok ? r.json() : null).catch(() => null)
        ]);
        const response = json({
          network: "Elysium",
          chainId: 99901,
          source: "Montra public indexer",
          fetchedAt: new Date().toISOString(),
          token: tokenPayload,
          holders,
          trades,
          candles,
          indexer: health
        });
        response.headers.set("cache-control", "public, max-age=20, s-maxage=20");
        await caches.default.put(cacheKey, response.clone());
        return response;
      } catch (error) {
        return json({ error: "Unable to connect to the Montra public indexer." }, 502);
      }
    }

    if (url.pathname === "/api/official-token" && request.method === "GET") {
      const pairAddress = (url.searchParams.get("pair") || "").trim();
      if (!/^0x[a-fA-F0-9]{64}$/.test(pairAddress)) return json({ error: "A valid Elysium pair identifier is required." }, 400);
      const cacheKey = new Request(new URL("/api/official-token?pair=" + pairAddress.toLowerCase(), url.origin).toString());
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
      try {
        const upstream = await fetch("https://api.dexscreener.com/latest/dex/pairs/elysium/" + pairAddress, {
          headers: { "accept": "application/json" },
          signal: AbortSignal.timeout(6500)
        });
        if (!upstream.ok) return json({ error: upstream.status === 404 ? "The official token pair is not indexed by DexScreener yet." : "Official token market data is temporarily unavailable." }, upstream.status === 404 ? 404 : 502);
        const payload = await upstream.json();
        const pairs = Array.isArray(payload.pairs) ? payload.pairs : [];
        const pair = pairs.find(item => String(item.chainId).toLowerCase() === "elysium") || pairs[0];
        if (!pair) return json({ error: "No Elysium market pair was returned by DexScreener." }, 404);
        const token = {
          name: pair.baseToken?.name || "",
          symbol: pair.baseToken?.symbol || "",
          address: pair.baseToken?.address || "",
          pairAddress: pair.pairAddress || pairAddress,
          dexId: pair.dexId || "",
          priceUsd: pair.priceUsd || null,
          change24h: Number(pair.priceChange?.h24) || 0,
          volume24h: Number(pair.volume?.h24) || 0,
          liquidityUsd: Number(pair.liquidity?.usd) || 0,
          marketCap: Number(pair.marketCap) || 0,
          fdv: Number(pair.fdv) || 0,
          imageUrl: pair.info?.imageUrl || null,
          pairUrl: pair.url || "https://dexscreener.com/elysium/" + pairAddress
        };
        const response = json({ network: "Elysium", source: "DexScreener", fetchedAt: new Date().toISOString(), token });
        response.headers.set("cache-control", "public, max-age=30, s-maxage=30");
        await caches.default.put(cacheKey, response.clone());
        return response;
      } catch (error) {
        return json({ error: "Unable to retrieve official token data from DexScreener." }, 502);
      }
    }

    if (url.pathname === "/api/token-intelligence" && request.method === "GET") {
      const address = (url.searchParams.get("address") || "").trim();
      const chain = (url.searchParams.get("chain") || "elysium").toLowerCase();
      if (chain !== "elysium") return json({ error: "Only the Elysium network is supported by this research endpoint." }, 400);
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) return json({ error: "Enter a valid Elysium token contract address." }, 400);
      const cacheKey = new Request(new URL("/api/token-intelligence?address=" + address.toLowerCase(), url.origin).toString());
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
      try {
        const upstream = await fetch("https://api.dexscreener.com/token-pairs/v1/elysium/" + address, {
          headers: { "accept": "application/json" },
          signal: AbortSignal.timeout(6500)
        });
        if (!upstream.ok) return json({ error: upstream.status === 404 ? "No indexed Elysium trading pools were found for this address." : "Token market data is temporarily unavailable." }, upstream.status === 404 ? 404 : 502);
        const pairs = await upstream.json();
        if (!Array.isArray(pairs) || !pairs.length) return json({ error: "No indexed Elysium trading pools were found for this address." }, 404);
        const valid = pairs.filter(pair => String(pair.chainId).toLowerCase() === "elysium" && String(pair.baseToken?.address || "").toLowerCase() === address.toLowerCase());
        if (!valid.length) return json({ error: "No Elysium token pools were found for this address. Check the network and contract address." }, 404);
        valid.sort((a,b) => (Number(b.liquidity?.usd)||0) - (Number(a.liquidity?.usd)||0));
        const best = valid[0];
        const token = {
          address: best.baseToken.address,
          name: best.baseToken.name || "",
          symbol: best.baseToken.symbol || "",
          priceUsd: best.priceUsd || null,
          priceNative: best.priceNative || null,
          liquidityUsd: Number(best.liquidity?.usd) || 0,
          volume24h: Number(best.volume?.h24) || 0,
          volume6h: Number(best.volume?.h6) || 0,
          volume1h: Number(best.volume?.h1) || 0,
          marketCap: Number(best.marketCap) || 0,
          fdv: Number(best.fdv) || 0,
          change24h: Number(best.priceChange?.h24) || 0,
          txns24h: best.txns?.h24 || null,
          pairAddress: best.pairAddress || "",
          dexId: best.dexId || "",
          pairUrl: best.url || "",
          pairCreatedAt: best.pairCreatedAt || null,
          imageUrl: best.info?.imageUrl || null
        };
        const pools = valid.slice(0,8).map(pair => ({
          pairAddress: pair.pairAddress || "",
          dexId: pair.dexId || "",
          quoteSymbol: pair.quoteToken?.symbol || "",
          liquidityUsd: Number(pair.liquidity?.usd) || 0,
          volume24h: Number(pair.volume?.h24) || 0,
          pairUrl: pair.url || ""
        }));
        const response = json({ network: "Elysium", source: "DexScreener", fetchedAt: new Date().toISOString(), token, pools, poolCount: valid.length });
        response.headers.set("cache-control", "public, max-age=30, s-maxage=30");
        await caches.default.put(cacheKey, response.clone());
        return response;
      } catch (error) {
        return json({ error: "Unable to retrieve token data from DexScreener." }, 502);
      }
    }

    if (url.pathname === "/api/elysium-chart" && request.method === "GET") {
      const pool = url.searchParams.get("pool") || "";
      if (!/^0x[a-fA-F0-9]{40}$/.test(pool)) return json({ error: "A valid pool address is required." }, 400);
      const cacheKey = new Request(new URL("/api/elysium-chart?pool=" + pool.toLowerCase(), url.origin).toString());
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
      try {
        const upstream = await fetch("https://api.geckoterminal.com/api/v2/networks/elysium/pools/" + pool + "/ohlcv/hour?aggregate=1&limit=48&currency=usd", {
          headers: { "accept": "application/json;version=20230203" }
        });
        if (!upstream.ok) return json({ error: "Historical chart data is unavailable for this pool." }, upstream.status === 404 ? 404 : 502);
        const payload = await upstream.json();
        const candles = payload?.data?.attributes?.ohlcv_list;
        if (!Array.isArray(candles) || !candles.length) return json({ error: "No historical price data is available yet." }, 404);
        const response = json({ pool: pool.toLowerCase(), candles });
        response.headers.set("cache-control", "public, max-age=55, s-maxage=55");
        await caches.default.put(cacheKey, response.clone());
        return response;
      } catch (error) {
        return json({ error: "Unable to load historical chart data." }, 502);
      }
    }

    if (url.pathname === "/api/elysium-market" && request.method === "GET") {
      const symbols = ["KNTQ","MONTRA","UNSEEN","ICE","LONGCAT","IMG","CORPUS","BLOB","POCKET","EACCAT","INFINITE","BUGCAT","TETHYS","LIQUIDV","ELO","PANTHEON","HYDE","YTR","CHAMELEON","TROY","WHYPE","HYPE"];
      try {
        const requestOptions = { headers: { "accept": "application/json" }, signal: AbortSignal.timeout(4500) };
        const searches = [];
        let profiles = [];
        let completedSearches = 0;
        const searchTasks = symbols.map(async symbol => {
          try {
            const response = await fetch("https://api.dexscreener.com/latest/dex/search?q=" + encodeURIComponent(symbol), requestOptions);
            if (!response.ok) throw new Error("DexScreener search failed (" + response.status + ")");
            searches.push({ status: "fulfilled", value: await response.json() });
          } catch {
            searches.push({ status: "rejected" });
          } finally {
            completedSearches++;
          }
        });
        const profilesTask = fetch("https://api.dexscreener.com/token-profiles/latest/v1", requestOptions)
          .then(async response => response.ok ? response.json() : [])
          .then(result => { profiles = Array.isArray(result) ? result : []; })
          .catch(() => {});
        // Render available token results quickly instead of waiting for every symbol lookup.
        await Promise.race([
          Promise.all([...searchTasks, profilesTask]),
          new Promise(resolve => setTimeout(resolve, 2600))
        ]);
        const officialIcons = new Map((Array.isArray(profiles) ? profiles : []).filter(item => String(item.chainId).toLowerCase() === "elysium" && item.tokenAddress && item.icon).map(item => [String(item.tokenAddress).toLowerCase(), item.icon]));
        const pairs = new Map();
        for (const result of searches) {
          if (result.status !== "fulfilled" || !Array.isArray(result.value.pairs)) continue;
          for (const pair of result.value.pairs) {
            if (String(pair.chainId).toLowerCase() !== "elysium" || !pair.pairAddress || !pair.baseToken?.address) continue;
            pairs.set(String(pair.pairAddress).toLowerCase(), pair);
          }
        }
        const tokens = new Map();
        for (const pair of pairs.values()) {
          const address = String(pair.baseToken.address).toLowerCase();
          const token = tokens.get(address) || {
            address, name: pair.baseToken.name || pair.baseToken.symbol, symbol: pair.baseToken.symbol,
            priceUsd: Number(pair.priceUsd) || 0, volume24h: 0, liquidity: 0, marketCap: 0, fdv: 0,
            change24h: 0, url: pair.url, pairAddress: pair.pairAddress, icon: officialIcons.get(address) || pair.info?.imageUrl || null,
            _bestLiquidity: -1
          };
          token.volume24h += Number(pair.volume?.h24) || 0;
          token.liquidity += Number(pair.liquidity?.usd) || 0;
          token.marketCap = Math.max(token.marketCap, Number(pair.marketCap) || 0);
          token.fdv = Math.max(token.fdv, Number(pair.fdv) || 0);
          const pairLiquidity = Number(pair.liquidity?.usd) || 0;
          if (pairLiquidity > token._bestLiquidity) {
            token._bestLiquidity = pairLiquidity;
            token.priceUsd = Number(pair.priceUsd) || token.priceUsd;
            token.change24h = Number(pair.priceChange?.h24) || 0;
            token.url = pair.url || token.url;
            token.pairAddress = pair.pairAddress || token.pairAddress;
            token.icon = officialIcons.get(address) || pair.info?.imageUrl || token.icon;
          }
          tokens.set(address, token);
        }
        const ranked = Array.from(tokens.values()).filter(token => token.volume24h > 0).sort((a,b) => b.volume24h - a.volume24h).slice(0,10).map(({_bestLiquidity,...token}) => token);
        if (!ranked.length) return json({ error: "Elysium token data is still loading. Please retry shortly." }, 503);
        const response = json({ network: "Elysium", chainId: "elysium", source: "DexScreener", ranking: "24h volume across discovered Elysium pairs", updatedAt: new Date().toISOString(), tokens: ranked });
        // Never serve a cached token ranking: each refresh must reflect the latest DexScreener discovery.
        response.headers.set("cache-control", "no-store, no-cache, must-revalidate");
        return response;
      } catch (error) {
        return json({ error: "Unable to retrieve Elysium market data from DexScreener." }, 502);
      }
    }

    if (url.pathname.startsWith("/api/auth/")) {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
      const authLimited = await enforceLimit(env.AUTH_LIMITER, ip + ":auth", "Too many authentication attempts. Please wait before trying again.");
      if (authLimited) return authLimited;
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ error: "Origin not allowed." }, 403);
      if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: "Supabase is not configured." }, 503);

      const authPath = url.pathname.slice("/api/auth/".length);
      const allowed = authPath === "signup" || authPath === "logout" || (authPath === "token" && ["password","refresh_token"].includes(url.searchParams.get("grant_type")));
      if (!allowed) return json({ error: "This authentication endpoint is not allowed." }, 404);

      const parsed = await readJsonBody(request, 16000);
      if (parsed.response) return parsed.response;

      const target = (env.SUPABASE_URL.endsWith("/") ? env.SUPABASE_URL.slice(0, -1) : env.SUPABASE_URL) + "/auth/v1/" + authPath + url.search;
      const headers = new Headers({ "apikey": env.SUPABASE_ANON_KEY, "content-type": "application/json" });
      const authorization = request.headers.get("Authorization");
      if (authorization && authorization.startsWith("Bearer ")) headers.set("Authorization", authorization);
      try {
        const upstream = await fetch(target, { method: "POST", headers, body: parsed.raw, signal: AbortSignal.timeout(20000) });
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            "content-type": upstream.headers.get("content-type") || "application/json",
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
            "referrer-policy": "no-referrer",
            "x-frame-options": "DENY"
          }
        });
      } catch (error) {
        return json({ error: "The authentication service is temporarily unavailable. Please try again." }, 502);
      }
    }

    if (url.pathname !== "/api/chat") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed." }, 405);
    }

    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) {
      return json({ error: "Origin not allowed." }, 403);
    }

    const chatLimited = await enforceLimit(env.CHAT_LIMITER, ip, "Too many chat requests. Please wait a moment and try again.");
    if (chatLimited) return chatLimited;

    // Chat access is public; authentication is optional and only used for saved history.

    if (!env.AI) {
      return json({ error: "Cloudflare Workers AI is not connected. Check the AI binding in your Worker settings." }, 503);
    }

    const parsed = await readJsonBody(request, 50000);
    if (parsed.response) return parsed.response;
    const body = parsed.value;

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
      return json({ error: "Invalid conversation history." }, 400);
    }

    const messages = [
      {
        role: "system",
        content: "You are Liminal, a thoughtful, clear, helpful AI assistant. Respond in the same language as the user. Be accurate, transparent about uncertainty, and concise unless detail is useful."
      }
    ];

    let totalMessageCharacters = 0;
    for (const item of body.messages) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 12000) {
        return json({ error: "Invalid message content." }, 400);
      }
      totalMessageCharacters += item.content.length;
      if (totalMessageCharacters > 40000) return json({ error: "The conversation context is too large. Please shorten the messages and try again." }, 413);
      messages.push({ role: item.role, content: item.content });
    }

    const modelMap = {
      "Liminal Core": "@cf/google/gemma-4-26b-a4b-it",
      "Liminal Reason": "@cf/zai-org/glm-4.7-flash",
      "Liminal Swift": "@cf/qwen/qwen3-30b-a3b-fp8",
      "Liminal Pro": "@cf/openai/gpt-oss-20b"
    };
    const model = modelMap[body.model] || modelMap["Liminal Core"];

    try {
      const stream = await env.AI.run(model, {
        messages,
        stream: true,
        max_tokens: 2048
      });

      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "x-frame-options": "DENY"
        }
      });
    } catch (error) {
      return json({
        error: "Cloudflare Workers AI could not process the request. Check your daily quota or model availability.",
        
      }, 502);
    }
  }
};
