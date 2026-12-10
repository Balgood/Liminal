# Base Intelligence foundation

## Product scope

Liminal's current onchain intelligence scope is Base Mainnet only.

- Network: Base Mainnet
- Namespace: `eip155`
- Chain ID: `8453`
- Native currency: `ETH`
- Explorer: [BaseScan](https://basescan.org)
- Adapter family: EVM

The `chains.json` registry is intentionally limited to Base. Other networks are out of scope and should not appear in product navigation, dashboards or roadmap claims unless the product direction changes.

## Current implementation slice

- `chains.json` is the canonical Base network identity and readiness registry.
- `/networks/` is the Base Intelligence status page.
- The main navigation labels this destination as Base Intelligence.
- Provider status remains `unconfigured` until the RPC health check passes; Base is marked `planned` in the registry.
- `/wallet/` provides a read-only address lookup for native ETH balance after provider verification.
- `/contracts/` checks deployed bytecode and common ERC-20 metadata through read-only RPC calls.
- Transaction history, token holdings, behavioral analysis, token indexing and security auditing are not implemented yet.

## Product modules

1. **Overview** — verified network activity and key ecosystem signals.
2. **Wallet Intelligence** — wallet profile, balances, activity and behavioral summaries.
3. **Token Intelligence** — token metadata, liquidity, holders and risk signals.
4. **Contract Intelligence** — contract verification, permissions and interaction analysis.
5. **Market Intelligence** — price, liquidity, volume and market-structure context.
6. **AI Research** — evidence-linked explanations and due-diligence reports.
7. **Watchlists & Alerts** — user-defined wallet, token and contract monitoring.

## Data and integration rules

- Select a Base RPC/indexing provider based on reliability, historical depth, rate limits, latency and pricing.
- Keep provider credentials in Cloudflare Worker secrets; never expose them in browser code.
- Add Worker-side provider health checks and timeouts before labeling the integration connected.
- Use chain-qualified identifiers and preserve source, timestamp and confidence/provenance metadata.
- Represent token quantities and financial values as decimal strings; do not use JavaScript floating-point values for financial arithmetic.
- Distinguish verified onchain facts, indexed data, estimates and AI interpretation.
- Never replace unavailable data with fabricated zero values.
- Validate inputs, rate-limit expensive routes, cache only suitable public data and return safe errors.
- Add Supabase persistence only with explicit user-scoped Row Level Security policies.

## Base RPC health API

The Worker now exposes:

- `GET /api/v1/chains` — serves the canonical Base registry.
- `GET /api/v1/health` — checks the configured RPC endpoint by requesting `eth_chainId` and accepts only chain ID `8453`.
- `GET /api/v1/base/block/latest` — returns the latest block header summary and transaction count.
- `GET /api/v1/base/wallet/{address}` — returns the native ETH balance as exact wei and decimal ETH strings.
- `GET /api/v1/base/contract/{address}` — reads deployed bytecode and common ERC-20 metadata methods (`name`, `symbol`, `decimals`, `totalSupply`) where supported.
- `/contracts/` — read-only contract inspection UI; this is not a security audit.
- `/wallet/` — read-only wallet lookup UI; no wallet connection or signing.

Configure the provider endpoint as a Cloudflare Worker secret named `BASE_RPC_URL`. Do not put provider URLs containing API credentials in `wrangler.jsonc`, frontend code or Git. From the project root, set it with:

```sh
npx wrangler secret put BASE_RPC_URL
```

The health endpoint returns `providerStatus: unconfigured` when the secret is absent, `unavailable` when the endpoint fails or reports the wrong chain, and `connected` only after a successful Base chain-ID check. It does not expose the endpoint or upstream error details. The health route is rate-limited and uses a five-second timeout.

## Delivery sequence

1. Configure a Base provider adapter and verify `/api/v1/health`.
2. Expand normalized Base transaction and wallet activity read APIs. The first latest-block and native-balance read endpoints are now in place.
3. Add token and contract intelligence using verified sources.
4. Add market data with timestamps, source attribution and stale-data handling.
5. Add evidence-linked AI research, then watchlists and alerts.
6. Enable each module only after integration tests and production health checks pass.

## Deployment safety

This branch changes only the additive registry, Base status page, navigation label and this documentation. It does not modify Worker routing, authentication, chat, Supabase schema, secrets or Cloudflare bindings. Review and merge remain separate from deployment.