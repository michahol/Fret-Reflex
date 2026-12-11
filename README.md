# Fret Reflex: deploying to Cloudflare Pages

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The app's screens and styles |
| `app.js` | All the app logic (drills, mic, songs, quiz, lessons, duel, progress) |
| `sw.js` | Service worker: offline play and font caching |
| `manifest.webmanifest`, `icons/` | Makes it installable as a home-screen app |
| `_headers` | Security headers, microphone permission, no-cache for app files |
| `functions/api/scores.js` | Online leaderboards (runs as a Cloudflare Pages Function) |
| `wrangler.toml` | Only needed if you deploy with the Wrangler command line |

## Option A: GitHub (recommended, and leaderboards work)

1. Create a new GitHub repo and upload **everything in this folder**, keeping the `functions/api/` and `icons/` folders as they are.
2. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git** and pick the repo.
3. Build settings: Framework preset **None**, Build command **(leave empty)**, Build output directory **`/`**. Deploy.
4. Set up the leaderboard storage:
   - **Storage & Databases → KV → Create namespace**, and name it something like `fret-reflex-scores`.
   - Open your Pages project and go to **Settings → Bindings → Add → KV namespace**. Set the variable name to **`SCORES`** and pick that namespace.
   - Redeploy (Deployments → ⋯ → Retry deployment) so the binding takes effect.
5. Open your `*.pages.dev` link on your phone.

Every time you push a change to GitHub, Cloudflare redeploys automatically.

## Option B: Drag-and-drop upload (quickest, but no leaderboards)

Go to **Workers & Pages → Create → Pages → Upload assets** and drop this folder or the zip. Everything works **except online leaderboards**, because Cloudflare's dashboard upload ignores the `functions/` folder. You can switch to Option A any time by creating a new project from GitHub.

## Option C: Wrangler CLI (leaderboards work)

```
npm i -g wrangler
wrangler login
wrangler kv namespace create SCORES      # copy the id into wrangler.toml
wrangler pages deploy . --project-name fret-reflex
```

## After deploying

- **Guitar mic** needs HTTPS. That's automatic on `pages.dev`, and the browser asks for permission the first time.
- **Install on your phone:** on iPhone, open the site in Safari and tap Share → Add to Home Screen. On Android, use Chrome and tap Install from the Progress tab or the browser menu.
- **Haptics:** these work on Android. On iPhone they rely on a Safari behaviour (iOS 18+), so they're lighter and may not fire everywhere.
- **Fonts:** Fredoka and Nunito load from Google Fonts on the first visit. After that, the service worker keeps them for offline use.
- **Updating:** when you change files, bump `VERSION` in `sw.js` (e.g. `fret-reflex-v3`). Installed copies will then pick up the new version.
- **Leaderboards:** scores are checked on the server to make sure they're in a sensible range and on the money ladder, and each phone is limited to 12 posts a minute. Like any browser game, a determined cheater could still fake a score, so treat it as a friendly board.
