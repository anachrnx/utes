# Útes

A patch of coral sea that lives in your browser. Fish nibble at the corals and hide among the branches, jellyfish glow after dark and day slowly turns into night. *Útes* is Czech for reef, and the app itself speaks Czech.

**[Dive in →](https://utes.mtesar.com/)**

There isn't much to learn. Drag to look along the rock. Tap to feed the fish. Press and hold, and they come over to have a look.

## A reef of your own

The link above is a showcase, a reef that is already 60 days old. At [`#hra`](https://utes.mtesar.com/#hra) you start from the very first coral, and your progress stays in your browser.

Stay away too long and the reef gets run down. Nothing in it dies, though, and with some care it recovers. And every few weeks or so, a manta or a turtle may swim by while you happen to be watching.

No accounts, no ads, no tracking.

## Menu

Nothing is written over the sea, so the menu is hidden. To open it, tap all four corners clockwise within five seconds, starting top left. On a computer, Esc is enough. Close it with the arrow, Esc or, on a phone, a swipe down. It leaves a bubble behind that opens it again, and if nobody wants it, the bubble soon floats away.

| Tab | What's inside |
|---|---|
| Moře (Sea) | version, news, licence and terms; time of day (you drag the sun), weather, moon, sound and music |
| Přivolat (Summon) | turtle, manta, cleaner fish, events and how the fish behave around the rock |
| Útes (Reef) | age, state of the ecosystem, how fast its time runs, care |
| Obraz (Picture) | FPS and renderer, resolution, light effects, number of fish, reset to defaults |

## Shortcuts to other moods

| Address | What you get |
|---|---|
| [`/`](https://utes.mtesar.com/) | the showcase: a reef after 60 days |
| [`#hra`](https://utes.mtesar.com/#hra) | the real game from the first coral, progress saved in the browser |
| [`#noc`](https://utes.mtesar.com/#noc), [`#zapad`](https://utes.mtesar.com/#zapad), [`#hloubka`](https://utes.mtesar.com/#hloubka), [`#zpustly`](https://utes.mtesar.com/#zpustly) | night, sunset, the deep, a neglected reef |
| [`#okus`](https://utes.mtesar.com/#okus), [`#proplav`](https://utes.mtesar.com/#proplav), [`#drbani`](https://utes.mtesar.com/#drbani), [`#kryt`](https://utes.mtesar.com/#kryt) | fish on repeat: nibbling, swimming behind a coral, scratching on the rock, the shoal hiding in the branches |

## Sound and music

It's silent by default. The `m` key turns both on and off, and in the menu the reef and the music have their own volume. On an iPhone, sound that is turned on plays even in silent mode and stops music from other apps.

The browser makes all of it (Web Audio) in `src/sound.js` and `src/music.js`: no recordings, samples or third-party libraries, so the sound carries no one else's licence. The music is composed as it plays: every day of the reef has its own motif, and key, tempo and density follow the time of day, the depth, storms and the health of the reef.

## Under the surface

The rest is for the curious and for anyone who wants to get into the code. Útes is written without a single library.

### Renderer

The scene and its shaders (GLSL) exist only once. `src/webgpu.js` offers the reef the same calls as WebGL2 but draws through WebGPU, and `src/glsl-to-wgsl.js` translates the shaders to WGSL at startup. If the browser lacks WebGPU or it fails, the reef starts on WebGL2 by itself. The Obraz tab in the menu shows which one is running. Add `?webgl` to the address to force the old one, for example `/?webgl#noc`.

```bash
npm run test:renderers              # both renderers on the same scenes, image pixel by pixel and fish state frame by frame
npm run test:renderers -- den zapad # selected scenes only, the list is in tests/compare-renderers.mjs
npm run test:fallback               # startup without WebGPU and when it fails
npm run test:sound                  # music and effects reach the output, iPhone restrictions included
```

The tests need [Playwright](https://playwright.dev/) with Chrome and a finished build.

### Build

```bash
npm run build
```

Node is all you need, there is nothing to install. The same sources produce two builds:

- `web/` for the website. Data and images are separate files in `assets/` with a content hash in the name, and the page keeps them in its own cache (`src/loader.js`), so after a release only the page and files that really changed are downloaded again. The ordinary browser cache is not enough on hosts that change the ETag of every file on each deploy, as GitHub Pages does. Open it through a server, for example `npx serve web`.
- `utes-web.html`, everything in one file. Just open it.

### Hosting

The site runs on Cloudflare Pages, connected to this repository:

| Environment | Built from | Address |
|---|---|---|
| dev | every pull request from a branch of this repository | its own preview, linked in a comment on the pull request |
| staging | `main` | <https://utes-staging.mtesar.com/> |
| production | `production`, moved to each new release by `.github/workflows/release.yml` | <https://utes.mtesar.com/> |

Each has its own address, so trying things out never touches the progress saved on the real site.

The settings live in the Cloudflare project: production branch `production`, build command `npm run build`, output directory `web`, environment variable `NODE_VERSION=26` (for both production and previews).

### What's where

| Folder | Contents |
|---|---|
| `src/` | code of the page. The build concatenates the files and they share names; `SOURCES` in `scripts/build.mjs` sets the order |
| `scripts/` | the build (`build`, `check`, `pack`, `presets`) and one-off data preparation (`prepare-reef`, `prepare-turtle`) |
| `tests/` | both renderers matching, the fallback startup and sound |
| `data/` | prepared meshes and textures; `scripts/assets.mjs` converts their names in the code |
| `scans/` | the original coral scan |
| `drafts/` | notes set aside, not part of the build |

The code is formatted with Prettier (`npx prettier --write src scripts tests`).

### Versions

The version of the running page, the list of changes, the licence and the terms are on the Moře tab in the menu. History is in [CHANGELOG.md](CHANGELOG.md), versioning rules in [AGENTS.md](AGENTS.md).

## Licence

The code is under the [MIT licence](LICENSE). [Terms and privacy](PODMINKY.md) (in Czech).

## Models used

- Coral: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Turtle: ["Sea Turtle" by vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified
