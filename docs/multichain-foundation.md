# Multi-chain foundation

## Current implementation slice

This branch adds a first, additive multi-chain foundation to the existing static-site + Cloudflare Worker application:

- `chains.json` is the single registry for chain identity, namespace, chain ID, native currency, explorer URL, adapter family and integration status.
- `/networks/` renders the registry and supports filtering by status.
- The main navigation links to Network Intelligence.
- The page intentionally reports the provider as unconfigured and live indexers as zero.

## Integration status rules

- `planned`: listed in the roadmap; no production provider connection is claimed.
- `partial`: a limited existing integration exists, but it does not provide general wallet, transaction or block indexing.
- `connected`: reserve this value for a provider that has been configured and passed a health check. Do not set it based on a chain's existence or a public explorer.

Elysium is marked `partial` because existing token-market endpoints are not equivalent to general chain indexing. Solana is listed for roadmap visibility, but requires its own adapter and account/transaction semantics.

## Next engineering steps

1. Select a provider abstraction after comparing chain coverage, historical depth, rate limits, reliability and pricing.
2. Add a Worker-side provider interface and health checks; keep provider credentials in Worker secrets.
3. Implement normalized chain-qualified wallet, transaction, token and market contracts. Keep token quantities and financial values as decimal strings.
4. Add API routes behind validation, timeouts, rate limits, cache policy and safe error handling.
5. Enable a chain only after integration tests and health checks pass.
6. Add Supabase persistence only with explicit RLS policies and user-scoped access.

## Deployment

This is an additive static UI/data-registry slice. It does not modify Worker routing, authentication, chat, Supabase schema, secrets or Cloudflare bindings. It is safe to review independently before merging.