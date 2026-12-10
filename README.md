# Liminal

A responsive AI workspace and intelligence hub deployed on Cloudflare Workers.

## Current experience

- Streaming AI chat through the Cloudflare Workers AI binding.
- Four selectable models: Liminal Core, Liminal Reason, Liminal Swift, and Liminal Pro.
- Text-based file attachments (up to five files, 100 KB per file, with a combined extracted-text limit).
- Temporary mode for chats that are not written to saved conversation history.
- Optional account sign-in and persistent conversation history through Supabase.
- Conversation search, rename, delete, edit, regenerate, and export controls.
- Research, Montra Intelligence, Social Intelligence, and Ecosystem workspaces.
- Base Intelligence foundation with a single-network registry and RPC health verification API.
- Read-only Wallet Intelligence page with verified Base native ETH balance lookup (requires `BASE_RPC_URL`).
- Read-only Contract Intelligence page for deployed bytecode and common ERC-20 metadata on Base.
- Existing Elysium token market snapshots through DexScreener and indexed token data through the Montra public API (legacy integrations; not Base data).
- Bounded JSON request bodies, input validation, dedicated per-IP rate limits for chat, auth, research data, and market discovery, and generic server-side error responses.

## Cloudflare configuration

The Worker entry point is `worker.js`. Static assets are served from the repository root through the `ASSETS` binding.

Required bindings and variables:

- `AI`: Cloudflare Workers AI binding.
- `CHAT_LIMITER`: chat rate limit, 8 requests per minute per IP.
- `API_LIMITER`: public research-data endpoints, 30 requests per minute per IP and endpoint.
- `AUTH_LIMITER`: authentication proxy, 10 requests per minute per IP.
- `MARKET_LIMITER`: Elysium market discovery, 6 requests per minute per IP.
- `BASE_RPC_URL`: optional Cloudflare Worker secret containing the HTTPS Base Mainnet JSON-RPC endpoint. Required for a successful Base RPC health check.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_ANON_KEY`: Supabase publishable/anon key. This is intended for client-facing use and is protected by Supabase Row Level Security; never use a service-role key here.
- `DEEPSEEK_API_KEY` is not used by the current Worker implementation.

Base RPC health endpoints:

- `GET /api/v1/chains` — returns the Base network registry.
- `GET /api/v1/health` — verifies that `BASE_RPC_URL` responds with Base chain ID 8453.
- `GET /api/v1/base/block/latest` — returns the latest Base block summary.
- `GET /api/v1/base/wallet/{address}` — returns the wallet's native ETH balance as exact decimal strings.
- `GET /api/v1/base/contract/{address}` — checks deployed bytecode and reads common ERC-20 `name`, `symbol`, `decimals` and `totalSupply` methods when supported.

The `/contracts/` page is a read-only inspection aid, not a security audit. It does not assess honeypots, ownership risk, source verification or contract safety.

The `/wallet/` page provides a read-only address lookup. It does not connect to injected wallets or request signatures. Transaction history, token holdings and behavioral analysis are not implemented yet.

Set the provider endpoint as a Worker secret (never commit it):

```sh
npx wrangler secret put BASE_RPC_URL
```

Deploy from the repository root with:

```sh
npx wrangler deploy --name liminal
```

## Supabase setup

The Supabase project URL and publishable key are configured in `wrangler.jsonc`. Run `supabase/schema.sql` in the Supabase SQL Editor to create the conversation and message tables and their user-scoped Row Level Security policies.

Saved conversation history requires a signed-in user and a successfully configured Supabase database. If the schema has not been applied, chat responses can still be used, but saving and loading history will not work.

## Privacy and limitations

- Chat access does not require sign-in. Sign-in is used for saved conversation history.
- Temporary mode prevents new messages in that session from being saved through the chat UI; it is a client-side behavior, not a server-enforced privacy boundary.
- Attachments are read as text in the browser and included in the chat request. Binary files and large files are not supported.
- Social Intelligence workflows organize evidence supplied by the user; they do not provide a live X monitoring feed.
- Token market and indexer snapshots are informational data, not audits or guarantees of token safety.
- Cloudflare's basic rate limiter is an abuse guard, not a strict spending quota.

Never place a private API key, Supabase service-role key, or other server secret in frontend code or commit it to GitHub.
