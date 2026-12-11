# Liminal — Agent Instructions

These instructions apply to all changes in this repository.

## Product and visual direction
- Build Liminal as a polished, dark, space-inspired Web3 research and AI workspace.
- Preserve the established black-hole / deep-space atmosphere and restrained anime-inspired visual language.
- Favor a premium, editorial interface: clear hierarchy, deliberate spacing, refined typography, subtle motion, and high contrast.
- Keep the interface cohesive across every page. Reuse existing design tokens, components, and patterns before introducing new ones.
- Keep copy in English on the website unless the product owner explicitly requests another language.
- Keep the official social destination at https://x.com/liminalsurf.

## UX and responsive behavior
- Mobile-first: test narrow phone widths as well as desktop layouts.
- Prevent horizontal overflow, clipped controls, overlapping panels, and text collisions.
- Keep the AI terminal and model selector within the chat column; do not turn the selector into an obstructive pop-out.
- Keep primary actions obvious and compact. Avoid unnecessary arrows, oversized cards, decorative numbering, and template-like layouts.
- Use motion sparingly and respect reduced-motion preferences. Avoid effects that impair readability or performance.
- Maintain accessible labels, keyboard focus states, semantic controls, and sufficient color contrast.

## Engineering safeguards
- Inspect the existing implementation before changing it; follow its current architecture and conventions.
- Make the smallest focused change that satisfies the request. Do not perform unrelated redesigns or broad refactors.
- Do not modify authentication, Supabase, AI providers, API routes, Cloudflare Worker bindings, secrets, RPC configuration, or deployment settings unless explicitly requested.
- Never expose secrets, tokens, private keys, or environment values in source code, logs, or documentation.
- Preserve existing chat behavior, account/session behavior, wallet/network functionality, and production integrations unless a task explicitly concerns them.
- Avoid adding dependencies when existing browser APIs or project utilities are sufficient.
- Validate changed files for syntax and obvious regressions. Report any checks that could not be run.

## Design workflow
For each UI task:
1. Identify the relevant page, user flow, and existing components.
2. Define the hierarchy and responsive behavior before styling.
3. Reuse the existing palette and tokens; add new tokens only when they solve a real consistency problem.
4. Check loading, empty, error, and success states where relevant.
5. Review both mobile and desktop layouts, including long text and narrow viewports.

## Relationship to UI/UX Pro Max
This file is a project-specific, ChatGPT-friendly design and implementation guide inspired by general UI/UX best practices. It is **not** the official UI/UX Pro Max package, its searchable design database, or an automatically activated ChatGPT skill. Do not claim that the upstream package has been installed.
