# Liminal

A premium, responsive intelligence workspace with an original visual identity and an interaction model inspired by the focused simplicity of Orbio.

## Current experience

- Responsive landing page and compact navigation
- Dark visual system with violet/mint accents, ambient lighting, and glass-like surfaces
- Central prompt composer with starter prompts
- Model selector for Core, Reason, Swift, and Vision (UI preview only)
- Private and Temporary controls (visual controls only; no privacy/session backend yet)
- Responsive feature and developer sections
- Accessible labels, reduced-motion support, and keyboard-friendly composer

## Cloudflare Pages deployment

Connect this repository to Cloudflare Pages:

- Framework preset: **None**
- Build command: leave empty
- Build output directory: `/`
- Root directory: `/`

The site is static HTML, CSS, and JavaScript. No build step is required.

## Not connected yet

The current interface is a frontend preview. It does not yet provide real AI model calls, authentication, persistent conversation history, file storage, billing, or enforceable private/temporary sessions. Do not present the toggles as security guarantees until the backend is implemented and tested.

## Project structure

- `index.html` — semantic page structure and metadata
- `styles.css` — responsive visual system and component styling
- `app.js` — client-side interaction for composer, prompts, and model selection
- `404.html` — branded not-found page for Cloudflare Pages
- `_headers` — baseline browser security headers and static asset cache policies
- `robots.txt` — crawler access policy
