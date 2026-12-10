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

  const menu = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (menu && nav) menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
})();