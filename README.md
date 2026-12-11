# Fret Reflex

A guitar fretboard trainer that builds instant note recall, not fret counting. It's an installable, offline web app that runs on a Cloudflare Worker.

## Repo layout

| Path | What it is |
|---|---|
| `public/` | The app itself: `index.html`, `app.js`, service worker, manifest, icons, `_headers` |
| `src/worker.js` | The Worker: serves `public/` and routes `/api/scores` |
| `src/scores.js` | Leaderboard API (GET top scores, POST a score), stored in KV |
| `wrangler.toml` | Worker config: static assets plus the `SCORES` KV binding |

## Deploying on Cloudflare (Workers, connected to this GitHub repo)

Build settings in the Worker's **Settings → Build**:

- **Build command:** leave empty
- **Deploy command:** `npx wrangler deploy`
- **Root directory:** `/`

Every push to `main` redeploys. On the first deploy, Wrangler creates the leaderboard KV namespace by itself, because `wrangler.toml` lists the `SCORES` binding without an id.

The Worker name in `wrangler.toml` (`fret-reflex`) must match the Worker's name in the Cloudflare dashboard. If yours is named differently, change `name` to match.

## Notes

- The guitar mic needs HTTPS, which `*.workers.dev` provides.
- To install on iPhone, use Safari → Share → Add to Home Screen. On Android, use Chrome's Install option.
- When you ship changes, bump `VERSION` in `public/sw.js` so installed copies update.
- Leaderboard scores are checked to be in a sensible range and rate-limited (12 posts a minute per IP). It's still a browser game, so treat the board as friendly rather than tamper-proof.
