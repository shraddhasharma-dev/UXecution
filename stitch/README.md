# Stitch exports — CHROMEWELL

Raw exports from the **Chromewell Cyberware Onboarding Portal** project, kept in-repo so the
team and their coding agents have the full screen context without needing MCP
access.

- **Project ID:** `13187794138334905680`
- **Exported:** 2026-12-04T18:48:43.485Z
- **Source:** Stitch MCP (`https://stitch.googleapis.com/mcp`)

## Screens

| # | Title | Device | Size | Screenshot |
|---|-------|--------|------|------------|
| 0 | [CHROMEWELL — Cyberware Clinic Onboarding Portal](screens/00-landing.html) | DESKTOP | 2560×2048 | [png](screens/00-landing.png) |
| 1 | [CHROMEWELL — Step 1: Enter Your Name](screens/01-name.html) | DESKTOP | 2560×2048 | [png](screens/01-name.png) |
| 2 | [CHROMEWELL — Step 2: Prove You're Human](screens/02-human.html) | DESKTOP | 2560×2048 | [png](screens/02-human.png) |
| 3 | [CHROMEWELL — Step 2: Prove You're Human](screens/02-human-alt.html) | DESKTOP | 2560×2048 | [png](screens/02-human-alt.png) |
| 4 | [CHROMEWELL — Step 3: Consent Gauntlet](screens/03-consent.html) | DESKTOP | 2560×2048 | [png](screens/03-consent.png) |
| 5 | [CHROMEWELL — Step 4: Pawn Shop: Upgrades](screens/04-pawn-shop.html) | DESKTOP | 2560×2086 | [png](screens/04-pawn-shop.png) |
| 6 | [CHROMEWELL — Step 5: Neural Link ID](screens/05-neural-id.html) | DESKTOP | 2560×2048 | [png](screens/05-neural-id.png) |
| 7 | [CHROMEWELL — Step 6: Checkout](screens/06-checkout.html) | DESKTOP | 2560×2048 | [png](screens/06-checkout.png) |
| 8 | [CHROMEWELL — Step 7: Leaving So Soon?](screens/07-exit.html) | DESKTOP | 2560×2048 | [png](screens/07-exit.png) |
| 9 | [CHROMEWELL — Step 8: Fool's Mate in 2 moves.](screens/08-ending.html) | DESKTOP | 2560×2048 | [png](screens/08-ending.png) |

Each `.html` file is a standalone Stitch export (Tailwind CDN, Google Fonts,
inline scripts). Treat them as **design reference**, not production code — the
real app is a hand-built Vite + vanilla JS implementation.

## Refresh

```bash
STITCH_API_KEY=... npm run stitch:export
```

The key is also read from `~/.config/opencode/stitch.key` when present.
See `DESIGN.md` for the distilled design system and per-screen notes.
