(() => {
  const grid = document.getElementById("networkGrid");
  const labels = { planned: "Planned", partial: "Partial", connected: "Connected" };
  fetch("/chains.json", { headers: { accept: "application/json" } })
    .then(response => { if (!response.ok) throw new Error("Registry unavailable"); return response.json(); })
    .then(registry => {
      const base = Array.isArray(registry.chains) ? registry.chains.find(chain => chain.id === "base") : null;
      document.getElementById("providerStatus").textContent =
        registry.providerStatus === "unconfigured" ? "Not configured" : registry.providerStatus;
      document.getElementById("registryState").textContent =
        base && base.status === "connected" ? "Base integration verified" : "Base integration not connected";
      fetch("/api/v1/health", { headers: { accept: "application/json" } })
        .then(async response => ({ response, data: await response.json() }))
        .then(({ response, data }) => {
          const provider = document.getElementById("providerStatus");
          const state = document.getElementById("registryState");
          if (data.providerStatus === "connected" && response.ok) {
            provider.textContent = "Connected";
            state.textContent = "Base RPC verified · chain ID " + data.chainId;
          } else if (data.providerStatus === "unconfigured") {
            provider.textContent = "Not configured";
            state.textContent = "Base RPC not configured";
          } else {
            provider.textContent = "Unavailable";
            state.textContent = "Base RPC health check failed";
          }
        })
        .catch(() => {
          document.getElementById("providerStatus").textContent = "Unknown";
          document.getElementById("registryState").textContent = "Base RPC health check unavailable";
        });
      if (!base) throw new Error("Base registry entry missing");

      const card = document.createElement("article");
      card.className = "network-card";
      const top = document.createElement("div");
      top.className = "network-card-top";
      const identity = document.createElement("div");
      const name = document.createElement("h3");
      name.textContent = base.name;
      const meta = document.createElement("div");
      meta.className = "network-meta";
      meta.textContent = base.namespace + " · " + base.chainId + " · " + base.nativeCurrency + " · " + (base.networkType || "EVM");
      identity.append(name, meta);
      const status = document.createElement("span");
      status.className = "network-status " + base.status;
      status.textContent = labels[base.status] || "Unverified";
      top.append(identity, status);
      card.append(top);

      const note = document.createElement("p");
      note.textContent = base.note || "Provider health and indexing have not yet been verified.";
      card.append(note);

      if (base.explorer) {
        const link = document.createElement("a");
        link.href = base.explorer;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open BaseScan";
        card.append(link);
      }
      grid.replaceChildren(card);
    })
    .catch(() => {
      document.getElementById("registryState").textContent = "Base registry unavailable";
      grid.innerHTML = '<p class="network-loading">Base network details could not be loaded. Please retry later.</p>';
    });

  const blockState = document.getElementById("blockState");
  const blockMetrics = document.getElementById("blockMetrics");
  const blockFetchedAt = document.getElementById("blockFetchedAt");
  const renderBlockUnavailable = (label) => {
    if (blockState) blockState.textContent = label;
    if (blockMetrics) {
      blockMetrics.replaceChildren();
      [["BLOCK HEIGHT", "Unavailable"], ["BLOCK TIME", "Unavailable"], ["TRANSACTIONS", "Unavailable"]].forEach(([title, value]) => {
        const item = document.createElement("div");
        const caption = document.createElement("span");
        const strong = document.createElement("strong");
        caption.textContent = title;
        strong.textContent = value;
        item.append(caption, strong);
        blockMetrics.append(item);
      });
    }
    if (blockFetchedAt) blockFetchedAt.textContent = "No verified block data available";
  };

  let blockRequestInFlight = false;
  let blockRetryTimer = null;
  let blockRetryAttempt = 0;
  const fetchLatestBlock = async () => {
    if (blockRequestInFlight || document.visibilityState === "hidden") return;
    blockRetryTimer = null;
    blockRequestInFlight = true;
    if (blockState) blockState.textContent = "Fetching latest Base block…";
    try {
      const response = await fetch("/api/v1/base/block/latest", {
        headers: { accept: "application/json" },
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.chainId !== 8453 || !data.block) {
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        if (retryable && blockRetryAttempt < 4) {
          const delay = Math.min(1000 * (2 ** blockRetryAttempt), 12000);
          blockRetryAttempt += 1;
          if (blockState) blockState.textContent = "RPC busy · retrying automatically…";
          blockRetryTimer = setTimeout(fetchLatestBlock, delay);
          return;
        }
        const label = data.providerStatus === "unconfigured" || response.status === 503
          ? "Provider not configured"
          : response.status === 429 ? "Rate limited" : "Data unavailable";
        renderBlockUnavailable(label);
        return;
      }
      blockRetryAttempt = 0;
      const block = data.block;
      const values = [
        ["BLOCK HEIGHT", typeof block.number === "string" ? BigInt(block.number).toLocaleString("en-US") : "Unavailable"],
        ["BLOCK TIME", block.timestamp ? new Date(block.timestamp).toLocaleString() : "Unavailable"],
        ["TRANSACTIONS", Number.isInteger(block.transactionCount) ? block.transactionCount.toLocaleString("en-US") : "Unavailable"]
      ];
      blockMetrics.replaceChildren();
      values.forEach(([title, value]) => {
        const item = document.createElement("div");
        const caption = document.createElement("span");
        const strong = document.createElement("strong");
        caption.textContent = title;
        strong.textContent = value;
        item.append(caption, strong);
        blockMetrics.append(item);
      });
      blockState.textContent = "Base RPC verified";
      blockFetchedAt.textContent = data.fetchedAt ? "Updated " + new Date(data.fetchedAt).toLocaleTimeString() : "Live RPC response";
    } catch {
      if (blockRetryAttempt < 4) {
        const delay = Math.min(1000 * (2 ** blockRetryAttempt), 12000);
        blockRetryAttempt += 1;
        if (blockState) blockState.textContent = "Connection interrupted · retrying automatically…";
        blockRetryTimer = setTimeout(fetchLatestBlock, delay);
      } else {
        renderBlockUnavailable("Data unavailable");
      }
    } finally {
      blockRequestInFlight = false;
    }
  };

  fetchLatestBlock();
  window.setInterval(() => {
    if (!blockRetryTimer) fetchLatestBlock();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (blockRetryTimer) clearTimeout(blockRetryTimer);
      blockRetryTimer = null;
      blockRetryAttempt = 0;
      fetchLatestBlock();
    }
  });

  const menu = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (menu && nav) menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
})();