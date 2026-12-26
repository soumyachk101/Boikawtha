# Boikawtha - Voice-first explain-it-back reading coach with Sarvam AI barge-in
Next.js 15.5.9 + React 19.2.0 + Tailwind CSS v4 + TypeScript 5.7 + sarvamai 1.1.27-alpha.1 + Sarvam AI APIs (saaras:v4, sarvam-prism, sarvam-105b-conversations, bulbul:v4-pro, bulbul:v4-flash)
<directory>
src/ - App Router landing page, fixed-sidebar coaching dashboard, API routes, shared UI components, and Sarvam/audio helpers (3 subdirectories: app/, components/, lib/)
</directory>
<config>
package.json - Next.js scripts and dependencies (includes sarvamai@1.1.27-alpha.1)
next.config.ts - Next.js configuration
tsconfig.json - TypeScript compiler config with @/* path alias
.env.example - Required SARVAM_API_KEY and optional SARVAM_* model override template
README.md - Setup guide and Sarvam product mapping
</config>
