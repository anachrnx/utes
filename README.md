![Útes — A patch of coral sea that lives in your browser](icons/social.png)

# Útes

A patch of coral sea that lives in your browser. Fish nibble at the corals and hide among the branches, jellyfish glow after dark and day slowly turns into night. *Útes* is Czech for reef. The app speaks Czech and English: it follows your browser's language, and you can switch in the Menu.

**[Dive in →](https://utes.mtesar.com/)**

There isn't much to learn. Drag up or down to travel along the rock, all the way above the surface, and sideways to turn. Pinch to zoom. Tap to feed the fish. Press and hold an animal or coral to open its card.

## A reef of your own

The link above is a showcase, a reef that is already 60 days old. At [`#game`](https://utes.mtesar.com/#game) you start from the very first coral, and your progress stays in your browser.

Stay away too long and the reef gets run down. Nothing in it dies, though, and with some care it recovers. And every few weeks or so, a manta or a turtle may swim by while you happen to be watching.

No accounts, no ads, no tracking.

## Menu

The menu button stays on screen and adapts its look and position to the device: bottom-left on desktops, tablets and the inner display of an unfolded phone, bottom-right on phones, and on the iPhone Duo outer display in the right-hand strip among Safari's own buttons, which it matches. On a computer, `Esc` also opens and closes it. Close it with the arrow, `Esc` or, on a phone, a swipe down.

| Tab | What's inside |
|---|---|
| Sea | what the picture shows right now: time of day (you drag the sun), weather, moon and events: a passing cloud, a drifting bottle, a lost net or silt from the shore. Here you also switch between **Reef** (clean picture), **Research** (live data, charts and animal need markers right in the picture) and **Film**, which plays a short film and then returns you to where you were |
| Life | every animal and coral in one place: how big it is, what it eats, what makes it interesting, whether it is here right now, and a button that brings it, sends it hunting or shows it. A fish that doesn't live on the reef comes for a four-minute visit |
| Health | how the reef is doing, how many of each species live on it, how fast its time runs, care |
| Settings | sound and music, picture, blood during hunts (off), language, reset to defaults, version, news, licence and terms |
| Lab | only on a developer's computer, on staging and in pull request previews: build and device details to copy, shortcuts to every mood, lab scenes, single shots of the film, replays and debugging tools |

## Shortcuts to other moods

| Address | What you get |
|---|---|
| [`/`](https://utes.mtesar.com/) | the showcase: a reef after 60 days |
| [`#game`](https://utes.mtesar.com/#game) | the real game from the first coral, progress saved in the browser |
| [`#research`](https://utes.mtesar.com/#research) | Research mode: live reef summary with trends, charts with explanations and animal need markers |
| [`#film`](https://utes.mtesar.com/#film) | Film: one day on the reef. You can pause it, skip a scene or end it at any time, and your own reef stays as it was |
| [`#night`](https://utes.mtesar.com/#night), [`#sunset`](https://utes.mtesar.com/#sunset), [`#depth`](https://utes.mtesar.com/#depth), [`#neglected`](https://utes.mtesar.com/#neglected) | night, sunset, the deep, a neglected reef |
| [`#nibble`](https://utes.mtesar.com/#nibble), [`#swimThrough`](https://utes.mtesar.com/#swimThrough), [`#scratching`](https://utes.mtesar.com/#scratching), [`#cover`](https://utes.mtesar.com/#cover), [`#collision`](https://utes.mtesar.com/#collision) | fish on repeat: nibbling, swimming behind a coral, scratching on the rock, the shoal hiding in the branches, a fish hitting the coral |
| [`#hunt`](https://utes.mtesar.com/#hunt), [`#moray`](https://utes.mtesar.com/#moray), [`#grouper`](https://utes.mtesar.com/#grouper), [`#lionfish`](https://utes.mtesar.com/#lionfish), [`#jack`](https://utes.mtesar.com/#jack) | predators hunting on repeat, all of them or just one species |

## Predators and balance

| Predator | How it hunts | On the reef from |
|---|---|---|
| Lionfish *Pterois volitans* | creeps up with its fins spread and sucks the prey in; mostly at dusk | day 16 |
| Coral grouper *Cephalopholis miniata* | waits by the rock, takes aim and darts out; likes anthias best | day 20 |
| Whitemouth moray *Gymnothorax meleagris* | lives in a hole, chases nobody and strikes only at a fish that swims within its reach; now and then it moves to another hole | day 26 |
| Bluefin trevally *Caranx melampygus* | comes in from open water and breaks up the shoal | day 34 |

Only one hunt runs at a time. The predator picks a fish at the edge of the shoal, and the fish escapes if it reacts in time. The shoal scatters and hides between the coral branches.

`src/ecosystem.js` works out how many of each species there are. Prey grows towards what the reef can feed and shelter (plankton, algae, healthy coral), and a few larvae always drift in from open water. Predators multiply when they have enough to eat. Rare prey hides among the corals, so nothing dies out; without predators the prey would outgrow its normal numbers by about a third. Every fish caught is subtracted and in time a young one replaces it. While the reef is open, fish are born faster than in nature, one minute counts as four hours, otherwise nobody would wait for them.

### What the animals need

`src/needs.js` gives every animal needs from 0 to 1: hunger, fear, tiredness, parasites and, in a shoal, company. Each species has its own temperament. The strongest need decides what the animal does: a hungry fish looks for food, a hungry predator hunts, a frightened fish hides, a tired one sleeps and an itchy one waits near the cleaner. Fear overrides everything at once, the others hold for at least four seconds, so animals do not flicker between two states. Nobody starves, a very hungry animal is only up to 15 % slower.

`needState(F)` returns the needs, one state and one reason as keys (`NEED_STATES`, `NEED_REASONS`), never as sentences. `conditions(c)` returns the health, light, algae and growth of a coral or the anemone. Each animal is worked out about twice a second, each in a different frame.

## Sound and music

It's silent by default. The `m` key turns both on and off, and in the menu the reef and the music have their own volume. On an iPhone, sound that is turned on plays even in silent mode and stops music from other apps.

The film is the exception: it plays with sound even when the reef is silent, and leaves the saved volumes alone. The speaker button on its bar or the `m` key mutes it, and pausing it stops the sound too. Opened straight from `#film`, it can only start its sound after the first tap or key press, because browsers don't allow it sooner; until then it offers **Turn on sound**.

The browser makes all of it (Web Audio) in `src/sound.js` and `src/music.js`: no recordings, samples or third-party libraries, so that sound carries no one else's licence. The one exception is the narration of the film: finished files in `data/narration/`, generated offline by `scripts/narration.mjs` (see Models used for their licences) and played by `src/narrator.js`, which downloads them only while the film runs with sound on. The narrator can be switched off in the menu. The game never runs a model. The music is composed as it plays: every day of the reef has its own motif, and key, tempo and density follow the time of day, the depth, storms and the health of the reef.

## Under the surface

The rest is for the curious and for anyone who wants to get into the code. Útes is written without a single library.

### Renderer

The scene and its shaders (GLSL) exist only once. `src/webgpu.js` offers the reef the same calls as WebGL2 but draws through WebGPU, and `src/glsl-to-wgsl.js` translates the shaders to WGSL at startup. If the browser lacks WebGPU or it fails, the reef starts on WebGL2 by itself. Settings → Picture details in the menu shows which one is running. Add `?webgl` to the address to force the old one, for example `/?webgl#night`.

```bash
npm run test:renderers              # both renderers on the same scenes, image pixel by pixel and fish state frame by frame
npm run test:renderers -- day sunset # selected scenes only, the list is in tests/compare-renderers.mjs
npm run test:fallback               # startup without WebGPU and when it fails
npm run test:sound                  # music and effects reach the output, iPhone restrictions included
npm run test:narrator               # the film's narrator: ducking, pause, missing recordings, nothing downloaded with sound off
npm run test:still                  # once scrolling stops, not a single pixel may change
npm run test:pipelines              # no WebGPU pipeline is created and no draw skipped after loading, with all visitors, predators, events and the film
npm run test:ecosystem              # balance of the species and needs of the animals, a finished build and Node are enough
```

Run alone like this, a test needs a finished build, and all but the last also [Playwright](https://playwright.dev/) with Chrome. Usually there is no need to pick them by hand:

```bash
npm test                 # the tests of what you changed; builds by itself and skips what already passed on the same files
npm test -- --list       # only says what would run, why and for how long
npm run test:full        # everything again, before a release
```

### Smooth scrolling

The reef is prepared in pieces ahead of the camera. `src/scheduler.js` prepares up to four pieces per frame while the device keeps up and slows down to one piece every two frames when it does not. If the next part is not ready, the camera waits for it.

Turning, zooming and the way above the surface belong to the free camera (`src/free-camera.js`), which takes over in the middle of a gesture. It draws one picture for the place it is heading to and keeps a second one of the whole reef underneath, so it can turn and zoom out without waiting. `tests/navigation.mjs` replays real gestures frame by frame in Node and checks speed, glide and that nothing stops on the way.

Whether the device keeps up is judged against the display's refresh rate, which `src/life.js` estimates from the average of 24 frames. It must not come from the shortest frames: Safari on a 60 Hz iPhone reports uneven times of about 14 and 25 ms, which looks like 71 Hz with every third frame missed. The reef then slows down its preparation and lowers the resolution for no reason. To check a change here, feed the main loop uneven frame times, not only regular ones.

### Build

```bash
npm run build
```

Node is all you need, there is nothing to install. The same sources produce two builds:

- `web/` for the website. Data and images are separate files in `assets/` with a content hash in the name, and the page keeps them in its own cache (`src/loader.js`), so after a release only the page and files that really changed are downloaded again. The ordinary browser cache is not enough on hosts that change the ETag of every file on each deploy, as GitHub Pages does. Open it through a server, for example `npx serve web`.
- `utes-web.html`, everything in one file. Just open it.

### Hosting

The site runs on Cloudflare Pages. GitHub Actions build it and upload the finished files:

| Environment | Deployed | Address |
|---|---|---|
| preview | from every pull request that is ready for review and changes the site | its own address, linked in the pull request |
| staging | after a merge into `main` that changes the site | <https://utes-staging.mtesar.com/> |
| production | with each release | <https://utes.mtesar.com/> |

Each has its own address, so trying things out never touches the progress saved on the real site. Drafts, changes to documentation or tests, and pull requests from forks get no preview.

`.github/workflows/deploy.yml` does the work; `web.yml` and `release.yml` call it. The Cloudflare project, its domains, DNS and tokens are described in [`infra/`](infra/README.md).

### What's where

| Folder | Contents |
|---|---|
| `src/` | code of the page. The build concatenates the files and they share names; `SOURCES` in `scripts/build.mjs` sets the order |
| `scripts/` | the build (`build`, `check`, `pack`, `presets`) and one-off data preparation (`prepare-reef`, `prepare-turtle`) |
| `tests/` | both renderers matching, the fallback startup, sound and the balance of the species |
| `data/` | prepared meshes and textures; `scripts/assets.mjs` converts their names in the code |
| `icons/` | app icons, favicons and social preview, generated by `scripts/icons.mjs` |
| `scans/` | the original coral scan |
| `drafts/` | notes set aside, not part of the build |

The code is formatted with Prettier (`npx prettier --write src scripts tests`).

### Versions

The version of the running page, the list of changes, the licence and the terms are on the Settings tab in the menu. History is in [CHANGELOG.md](CHANGELOG.md), versioning rules in [AGENTS.md](AGENTS.md).

## Licence

The code is under the [MIT licence](LICENSE). [Terms and privacy](TERMS.en.md), also [in Czech](TERMS.cs.md), which is the version that applies.

## Models used

- Coral: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Turtle: ["Sea Turtle" by vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified
- Narrator voice in the film: recordings made offline with [MOSS-TTS Local 1.7B](https://huggingface.co/OpenMOSS-Team/MOSS-TTS-Local-Transformer) (OpenMOSS, Apache 2.0) from a reference voice invented by [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) (Qwen team, Alibaba Cloud, Apache 2.0). A synthetic voice, not the voice of a real person.
