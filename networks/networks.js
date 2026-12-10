(() => {
  const grid = document.getElementById("networkGrid");
  const filter = document.getElementById("networkFilter");
  let chains = [];
  const labels = { planned: "Planned", partial: "Partial", connected: "Connected" };
  function render() {
    const selected = filter.value;
    const visible = chains.filter(chain => selected === "all" || chain.status === selected);
    grid.innerHTML = "";
    if (!visible.length) { grid.innerHTML = '<p class="network-loading">No networks match this filter.</p>'; return; }
    for (const chain of visible) {
      const card = document.createElement("article");
      card.className = "network-card";
      const top = document.createElement("div"); top.className = "network-card-top";
      const identity = document.createElement("div");
      const name = document.createElement("h3"); name.textContent = chain.name;
      const meta = document.createElement("div"); meta.className = "network-meta";
      meta.textContent = chain.namespace + " · " + chain.chainId + " · " + chain.nativeCurrency;
      identity.append(name, meta);
      const status = document.createElement("span"); status.className = "network-status " + chain.status;
      status.textContent = labels[chain.status] || "Unverified";
      top.append(identity, status); card.append(top);
      const note = document.createElement("p");
      note.textContent = chain.note || (chain.status === "connected" ? "Provider health and indexing are verified." : "Integration is not connected; no live data is claimed.");
      card.append(note);
      if (chain.explorer) {
        const link = document.createElement("a"); link.href = chain.explorer; link.target = "_blank"; link.rel = "noopener noreferrer";
        link.textContent = "Open block explorer"; card.append(link);
      }
      grid.append(card);
    }
  }
  fetch("/chains.json", { headers: { accept: "application/json" } })
    .then(response => { if (!response.ok) throw new Error("Registry unavailable"); return response.json(); })
    .then(registry => {
      chains = Array.isArray(registry.chains) ? registry.chains : [];
      document.getElementById("chainCount").textContent = String(chains.length);
      document.getElementById("providerStatus").textContent = registry.providerStatus === "unconfigured" ? "Not configured" : registry.providerStatus;
      document.getElementById("registryState").textContent = "Registry loaded · no live indexers";
      render();
    })
    .catch(() => {
      document.getElementById("registryState").textContent = "Registry unavailable";
      grid.innerHTML = '<p class="network-loading">The chain registry could not be loaded. Please retry later.</p>';
    });
  filter.addEventListener("change", render);
  const menu = document.getElementById("menuToggle"), nav = document.getElementById("siteNav");
  if (menu && nav) menu.addEventListener("click", () => { const open = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", String(open)); });
})();