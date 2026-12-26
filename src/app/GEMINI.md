# src/app/
> L2 | Parent: /GEMINI.md
Member list
layout.tsx: Next.js root layout loading Newsreader, Instrument Sans, and IBM Plex Mono font variables with metadata
globals.css: dual-surface design system (warm archival gallery-light landing + flat hairline obsidian dashboard tokens, focus/cursor base, dialog styles, reduced-motion opt-in)
page.tsx: SSR root landing route (/) combining masthead hero, interactive workbench, workflow trays, live voice auditions, guardrail gates, chapter launcher, and solid footer
dashboard/page.tsx: dashboard route (/dashboard) passing ?chapter= and ?view= deep links to DashboardClient
api/: App Router backend endpoints for STT, scoring, TTS, streaming TTS, and finish evaluation (see api/GEMINI.md)
[PROTOCOL]: Update this header on change, then check GEMINI.md
