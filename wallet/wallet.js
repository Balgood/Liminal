(() => {
  const form = document.getElementById("walletForm");
  const input = document.getElementById("walletAddress");
  const button = document.getElementById("lookupWallet");
  const message = document.getElementById("walletMessage");
  const result = document.getElementById("walletResult");
  const addressPattern = /^0x[a-fA-F0-9]{40}$/;
  const setMessage = (text, state = "") => {
    message.textContent = text;
    message.dataset.state = state;
  };
  const compactAddress = value => value.slice(0, 8) + "…" + value.slice(-6);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const address = input.value.trim();
    result.hidden = true;
    if (!addressPattern.test(address)) {
      setMessage("Enter a valid 42-character EVM wallet address.", "error");
      input.focus();
      return;
    }

    button.disabled = true;
    button.textContent = "Checking…";
    setMessage("Checking Base provider and requesting the latest native balance…", "loading");
    try {
      const response = await fetch("/api/v1/base/wallet/" + encodeURIComponent(address), {
        method: "GET",
        headers: { accept: "application/json" },
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.providerStatus === "unavailable" || response.status === 503) {
          setMessage("Base RPC is not ready yet. The provider must be configured and pass a Base Mainnet health check before wallet data can be shown.", "warning");
        } else if (response.status === 429) {
          setMessage("Too many lookups in a short period. Please wait and try again.", "warning");
        } else {
          setMessage(data.error || "Wallet data is temporarily unavailable. Please try again.", "error");
        }
        return;
      }
      if (data.chainId !== 8453 || !data.balance || typeof data.balance.eth !== "string" || typeof data.balance.wei !== "string") {
        setMessage("The provider response could not be verified as Base wallet data.", "error");
        return;
      }
      document.getElementById("balanceValue").textContent = data.balance.eth;
      document.getElementById("resultAddress").textContent = compactAddress(data.address);
      document.getElementById("resultAddress").title = data.address;
      document.getElementById("weiValue").textContent = data.balance.wei;
      document.getElementById("fetchedAt").textContent = data.fetchedAt ? new Date(data.fetchedAt).toLocaleString() : "—";
      document.getElementById("baseScanLink").href = "https://basescan.org/address/" + encodeURIComponent(data.address);
      document.getElementById("resultState").textContent = "Base RPC verified";
      result.hidden = false;
      setMessage("Balance retrieved from the configured Base Mainnet provider.", "success");
    } catch {
      setMessage("Could not reach Liminal right now. Check your connection and retry.", "error");
    } finally {
      button.disabled = false;
      button.textContent = "Analyze wallet";
    }
  });

  const menu = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (menu && nav) menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
})();