# Tiny Town — release guide

Build, deploy, test the production build, debug and test-hook policy, budgets. Config: `vite.config.ts`, `playwright.config.ts`.

## Build and deploy
```bash
npm ci
npm run verify          # local-path check, licences check, typecheck, unit tests, production build → dist/
npm run preview         # serves dist/ on PORT − 1000 (default 4188): test this, not the dev server
```
`dist/` is a fully static site: no server logic, environment variables or API keys. Upload everything in `dist/` **except `assets/*.map`** to any static host (GitHub Pages, Netlify, S3, itch.io). HTTPS is recommended; audio unlock and `localStorage` saves also work on http.

- **Cloudflare.** The live site is a Cloudflare Worker with static assets, built from `main` on push, and `main` only moves at a release: `npm ci`, `npm run build`, then `npx wrangler deploy`, which uploads `dist/` as configured in `wrangler.jsonc`. `public/.assetsignore` keeps the `.map` files out of the upload. Cloudflare's build runs npm 10, so after a dependency change check that `npx -y npm@10.9.2 ci` accepts the lock file.
- **Releasing.** Work merges into `dev`. To release: bump the version and cut the CHANGELOG section on `dev`, tag it (`git tag vX.Y.Z`), `git push origin dev --tags`, then `git checkout main && git merge --ff-only vX.Y.Z && git push`.

- **Base path.** `base: './'`, so the same `dist/` works at a domain root or any sub-path. Every runtime URL goes through `assetUrl()` (`src/game/config.ts`), which prefixes `import.meta.env.BASE_URL`; never hard-code `"/assets/..."` in a `fetch`, loader, `<img src>` or `<audio src>`. Check: every hit of `grep -rn "/assets/" src` is a catalog or constant path passed to `assetUrl()`.
- **Version.** `package.json` `version` is the only source: `define` in `vite.config.ts` turns it into `__APP_VERSION__`, and `VERSION_LABEL` in `src/ui/UiRoot.ts` shows it as `v0.10` (a trailing `.0` is dropped) on the title screen and under Menu → Help. Bump it and cut the CHANGELOG section together.
- **Chunks.** three.js is its own vendor chunk; `PhotoFrame` is a lazy chunk. `chunkSizeWarningLimit` is 900 kB.
- **Sourcemaps.** `sourcemap: 'hidden'`: `.map` files are written, but the JS has no `sourceMappingURL`. Don't deploy them.
- **CSS.** Minified by lightningcss, which drops `translate:` when the same rule also sets `transform:`. Never combine the two in one rule; run the visual baselines against the preview after CSS changes.
- **Robot.** `RobotMode` is a lazy chunk, and `assets/robot/` is fetched with it on the first drive.
- **Stadium crowd.** `assets/audio/stadium-crowd.mp3` (277 kB) is not part of the initial download either: it is fetched the first time a match is audible.
- **Music.** `assets/music/foundation-of-gold.mp3` (4.68 MB) is not part of the initial download: an `<audio>` element streams it once Start or Continue sets its `src`. Hosts must serve `.mp3` as `audio/mpeg` (the common default).
- **Static extras.** `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `og-image.jpg`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `.assetsignore`, `data/default_town_names.json` and `licenses.txt` (the shipped libraries' licence texts, linked from Credits) come from `public/`. After a dependency change run `npm run gen:licenses`; `verify` fails while it is stale.
- **Browsers.** WebGL2 (three r184). Automated coverage is Chromium desktop and Pixel 7 emulation; real iOS Safari and Android need a device check.

## Testing the production build
The e2e suite runs against the dev server by default (`playwright.config.ts` starts `npm run dev`). To run it against `vite preview`, use a local override config, e.g. `artifacts/preview/playwright.preview.config.ts` (gitignored):
```ts
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const baseURL = `http://127.0.0.1:${Number(process.env.PORT ?? 5188) - 1000}`;
export default defineConfig({
  ...base,
  testDir: '../../tests',
  outputDir: './preview-test-results',
  use: { ...base.use, baseURL },
  webServer: { command: 'npm run preview', url: baseURL, reuseExistingServer: true, timeout: 20_000, cwd: '../..' },
});
```
```bash
PORT=5212 npm run build && PORT=5212 npx playwright test -c artifacts/preview/playwright.preview.config.ts
```
The canvas inspector takes `--url http://127.0.0.1:4188` to inspect the preview.

Release checks, on the preview (desktop and mobile) and on `dist/` copied under a sub-path (e.g. `/tiny-town/`) of a plain static server such as `python3 -m http.server`:
- 0 failed requests, 0 console or page errors, no other console output, no request outside the base path;
- no lil-gui panel without `?debug`; the only globals are `__THREE__`, `__THREE_GAME_TEST_HOOKS__` and `__THREE_GAME_DIAGNOSTICS__`;
- Start → name dialog → building through real input; no music request before Start;
- the whole e2e suite passes against the preview, darwin visual baselines included;
- a real photo and the lazy `PhotoFrame` chunk load through the relative base.

## Debug gating and test hooks
| Surface | Player build | Policy |
| --- | --- | --- |
| lil-gui panels | only with `?debug` | keep |
| lil-gui code | bundled (~30 kB min) | builds no panel without `?debug` |
| `__THREE_GAME_TEST_HOOKS__` | installed, inert until called | keep in production |
| `__THREE_GAME_DIAGNOSTICS__` | a getter, built only when read | keep; tests and the inspector read it |
| other globals | none | don't add any |
| console | silent from load to building | `console.error` only on a load or photo failure; `console.warn` for audio, model or name-list problems |

Test hooks stay in production because the canvas inspector, the e2e suite and the bots run against `vite preview`. Rules:
- installing the hooks has no side effects; every hook acts only when called;
- `setState` and `loadTown` turn autosave off, so they never overwrite a player's save;
- never add a hook that runs on load or changes defaults.

## Budgets
Full 64 × 64 town (`stress-town`), production preview, Medium preset, headless full Chromium on the real GPU (M2 Max); desktop 1280 × 720 at DPR 1, mobile Pixel 7 emulation (412 × 915, DPR 2.625).

| Metric | Target desktop / mobile | Latest |
| --- | --- | --- |
| Draw calls | ≤ 150 / ≤ 120 | stress 32 (desktop; the night and mobile figures were not re-measured with the cinema and postbox cyphers), sample town 92 (a postbox is one more part than before: its cypher's atlas material; a cinema is two: building and posters; a corner shop or donut shop is two: building and its Kenney glass); cars in car parks add none; a match night adds 2 (the floodlights' spill pool and mast halos; 1 on Low); a storm adds 2 for the rain, plus 3 by day for the night-light layers it switches on |
| Triangles | ≤ 400k / ≤ 320k; a Large town ≤ 600k desktop | Large stress 528.9k desktop;  stress 330.9k desktop (above the mobile target), sample town 185.9k (the stadium is 1,724; the cinema 771; the burger bar 1,580; each car is about 1,070; the roundabout 906; a postbox 216 + its cypher's 145 to 367); rain submits 15–20k in a storm (sample town at distance 20: 199.7k), half on Low |
| Textures | ≤ 30 | stress 15, sample town 30 (incl. the glow masks, the stadium's floodlight mask and the cinema's poster atlas, which loads with every town); a match night adds none; rain adds 1 while it falls (the splash surface map) |
| Shadow map | 1 × 2048 (Low 1024) | per preset |
| DPR cap | Low 1, Medium 1.5, High 2 | per preset |
| CPU per rendered frame | ≤ 8 ms | stress 1.39 ms building / 1.94 ms idle; sample town 1.68 / 2.88 ms |
| Frame cap | 60 active / 30 idle (Low 30 / 30) | held |
| Download before the title (JS, CSS, font, models, SFX, icons, name list) | ≤ 8 MB | classic look 5.26 MB, town look 5.00 MB, 4.39 MB on Low (what the production preview serves up to the title, plus the sounds fetched on Start); `dist/` without maps or music 10.50 MB, both looks included |
| Main JS chunk | < 900 kB | 501 kB (158 kB gzip) + three.js 656 kB (167 kB gzip) |

The table is the classic look's, except where it names both; its draw-call and triangle targets are for that look only.

**The town look** has targets of its own, for desktop. A full town is 64 × 64 (`stress-town`), a full Large one is the same layout on 84 × 84. Same method and machine, 1280 × 720, both looks measured in one run:

| Metric | Target, town look | Town, Medium | Town, Low | Classic, Medium |
| --- | --- | --- | --- | --- |
| Triangles: full / full Large / sample | ≤ 800k / ≤ 1,400k / – | 777k / 1,345k / 267k | 725k / 1,293k / 215k | 331k / 529k / 192k |
| Draw calls: full / full Large / sample | ≤ 150 each | 59 / 59 / 137 | 59 / 59 / 137 | 35 / 35 / 116 |
| Textures: full / sample | ≤ 30 | 13 / 15 (three are arrays) | 9 / 11 | 15 / 31 |
| CPU per frame, full: active / idle | ≤ 8 ms | 1.6 / 2.8 ms | 2.5 / 2.3 ms | 1.4 / 2.3 ms |
| CPU per frame, full Large: active / idle | ≤ 8 ms | 1.5 / 2.8 ms | 2.4 / 2.2 ms | 1.3 / 2.1 ms |
| GPU busy, active, 1512 × 982 at DPR 2: full / full Large | none set | 49 / 50 % | 21 / 23 % | 45 / 48 % |

Low draws almost as many triangles as Medium: it saves on pixels, materials, shadows and frame rate. No weaker machine than the M2 Max has been measured.

**Large towns** (84 × 84): the same stress layout built on a Large plot (1,323 objects against 675), loaded with `loadTown`, production preview, Medium, desktop 1280 × 720: 33 draw calls, 528.9k triangles, 15 textures (the small stress town in the same run: 33, 331.1k, 15). A Large town has its own desktop triangle target, 600k, and a full one is inside it.

Per preset, stress town: triangles Low 289k–298k, Medium / High 324k–332k (phone / desktop). GPU busy on an M2 Max at 1512 × 982, DPR 2, active / idle: Low 11 / 11 %, Medium 33–35 / 20–21 %, High 44–45 / 26–27 %. On a 1080p DPR-1 screen Low renders about 4× cheaper per frame than Medium (render scale 0.75).

Method:
- **CPU per frame:** rAF callback time (update + render submit) per rendered frame, read with the diagnostics `frame` counter, over 4 s idle and 4 s with the pointer moving. Idle frames cost more because most redraw the sun shadow.
- **Triangles** vary by a few thousand between frames: `renderer.info` counts the shadow pass only on frames that redraw it. Report the range over several runs.
- **GPU busy:** whole-GPU `Device Utilization %` from `ioreg`, median over 8 s, rAF paced at 120 Hz; the machine at rest reads 0–3 %.
- Headless mobile emulation runs on the laptop GPU: it proves layout, DPR and preset settings, not phone speed.
