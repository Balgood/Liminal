(() => {
  const form = document.getElementById("contractForm");
  const input = document.getElementById("contractAddress");
  const button = document.getElementById("inspectContract");
  const message = document.getElementById("contractMessage");
  const result = document.getElementById("contractResult");
  const addressPattern = /^0x[a-fA-F0-9]{40}$/;
  const setMessage = (text, state = "") => { message.textContent = text; message.dataset.state = state; };
  const addMetric = (container, label, value) => {
    const item = document.createElement("div");
    const caption = document.createElement("span");
    const strong = document.createElement("strong");
    caption.textContent = label;
    strong.textContent = value === null || value === undefined || value === "" ? "Unavailable" : String(value);
    item.append(caption, strong);
    container.append(item);
  };

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const address = input.value.trim();
    result.hidden = true;
    if (!addressPattern.test(address)) {
      setMessage("Enter a valid 42-character EVM contract address.", "error");
      input.focus();
      return;
    }
    button.disabled = true;
    button.textContent = "Inspecting…";
    setMessage("Verifying Base Mainnet and reading contract data…", "loading");
    try {
      const response = await fetch("/api/v1/base/contract/" + encodeURIComponent(address), {
        headers: { accept: "application/json" }, cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.providerStatus === "unconfigured" || response.status === 503) {
          setMessage("Base RPC is not configured yet. Contract data will appear after a provider passes the Base Mainnet health check.", "warning");
        } else if (response.status === 429) {
          setMessage("Too many inspections in a short period. Please wait and try again.", "warning");
        } else {
          setMessage(data.error || "Contract data is temporarily unavailable.", "error");
        }
        return;
      }
      if (data.chainId !== 8453 || !data.contract || typeof data.contract.isContract !== "boolean") {
        setMessage("The provider response could not be verified as Base contract data.", "error");
        return;
      }
      const contract = data.contract;
      const metadata = contract.metadata || {};
      document.getElementById("contractName").textContent = metadata.name || (contract.isContract ? "Unnamed contract" : "No contract deployed");
      document.getElementById("contractSymbol").textContent = metadata.symbol ? metadata.symbol : "";
      document.getElementById("contractStatus").textContent = contract.isContract ? (contract.standard || "Contract deployed") : "No bytecode";
      const metrics = document.getElementById("contractMetrics");
      metrics.replaceChildren();
      addMetric(metrics, "CONTRACT", contract.isContract ? "Deployed" : "Not detected");
      addMetric(metrics, "BYTECODE", contract.isContract ? contract.bytecodeBytes + " bytes" : "0 bytes");
      addMetric(metrics, "DECIMALS", metadata.decimals);
      addMetric(metrics, "TOTAL SUPPLY", metadata.totalSupply);
      document.getElementById("resultContractAddress").textContent = data.address;
      document.getElementById("contractExplorer").href = "https://basescan.org/address/" + encodeURIComponent(data.address);
      document.getElementById("contractFetchedAt").textContent = data.fetchedAt ? "Updated " + new Date(data.fetchedAt).toLocaleString() : "RPC response";
      result.hidden = false;
      setMessage("Inspection complete. Metadata fields are shown only when returned by the contract.", "success");
    } catch {
      setMessage("Could not reach Liminal right now. Check your connection and retry.", "error");
    } finally {
      button.disabled = false;
      button.textContent = "Inspect contract";
    }
  });

  const menu = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (menu && nav) menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
})();