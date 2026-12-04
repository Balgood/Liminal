# Liminal

A premium, responsive AI workspace deployed on Cloudflare Workers.

## Current experience

- Responsive Liminal chat interface
- Streaming AI responses through the DeepSeek API
- `Liminal Core` uses `deepseek-flash`
- `Liminal Reason` uses `deepseek-v4-pro` with thinking enabled
- Request validation and per-IP rate limiting
- API credentials stay server-side in a Cloudflare Worker secret

## Configure DeepSeek

1. Create an API key at https://platform.deepseek.com/
2. In Cloudflare, open Workers & Pages → `liminal` → Settings → Variables and Secrets.
3. Add a secret named `DEEPSEEK_API_KEY` and paste the key into the secret value.
4. Deploy the latest `main` branch.

Never put the DeepSeek key in frontend files or commit it to GitHub.

## Cloudflare Worker

- Worker entry point: `worker.js`
- Static assets: repository root, served through the `ASSETS` binding
- Chat endpoint: `POST /api/chat`
- Deployment command: `npx wrangler deploy`

The API route streams responses from DeepSeek. The built-in Cloudflare rate limiter is approximate and is a basic abuse guard, not a strict spending quota.

## Not connected yet

File uploads, authentication, persistent conversation history, and enforceable Private/Temporary sessions are not implemented yet. The current chat history exists only in the active browser page and is not saved to a database.

