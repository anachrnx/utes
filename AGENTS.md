# Agent guidelines

## Language

Everything on GitHub is written in **English**: PR titles and descriptions, commit messages, review comments and replies, issues. No exceptions, even when the conversation with the owner is in Czech.

`README.md` is in English too. PR titles end up in `CHANGELOG.md`, so the changelog is English.

The app speaks Czech and English. Every text a player reads or hears lives in `src/texts.js`, in both languages: whole sentences with `{values}`, and plural forms where the wording depends on a count. The build fails on a missing translation, and `npm run test:english` looks for Czech left in the English page. The terms are `TERMS.cs.md` (Czech, the version that applies) and `TERMS.en.md`; change them together.

Everything else is English: identifiers, string ids, DOM ids and CSS classes, address hashes and parameters, storage keys, data keys, file names, comments, script and test messages. Czech is only what a player reads in the Czech version (`src/texts.js`, the Czech half of `data/film-scripts.json` and `data/narration/narration.json`), the Czech terms, and the names Útes and Čeština.

## Versioning

Útes uses [Semantic Versioning](https://semver.org) and [Conventional Commits](https://www.conventionalcommits.org). The agent making a change is responsible for versioning it: pick the commit type, and [release-please](https://github.com/googleapis/release-please) computes the version from it.

### When the version goes up

| Change | Type | Before 1.0.0 | From 1.0.0 |
|---|---|---|---|
| Incompatible | `feat!:` / `fix!:` + `BREAKING CHANGE:` footer | minor | major |
| Something new a player notices | `feat:` | minor | minor |
| Bug fix | `fix:` | patch | patch |
| Speed-up | `perf:` | patch | patch |
| Revert | `revert:` | patch | patch |
| Nothing a player would notice | `refactor:`, `docs:`, `chore:`, `test:`, `build:`, `ci:`, `style:` | none | none |

Incompatible means a player loses something: saved progress or settings (`localStorage` keys `utes`, `utes-panel`) no longer load, a URL (`#game`, `#night`…) disappears, or the `settings.js` format changes.

Move to 1.0.0 only when the owner asks for it (footer `Release-As: 1.0.0`).

### Commits and PRs

- PR title and commit subject: `type: description` in English, e.g. `feat: rays near the bottom`.
- **The title is release-note text.** For `feat`, `fix`, `perf` and `revert` it is copied word for word into `CHANGELOG.md` and shown to players in the Menu under "What's new". It must make sense on its own to someone who has never seen the code:
  - say what the player sees, hears or can now do, not how it works inside; no file, function or PR names;
  - one change per title, one plain sentence without a full stop, at most 80 characters;
  - no vague titles such as `fix: bug`, `feat: improvements` or `fix: review comments`.

| Good | Bad |
|---|---|
| `feat: jellyfish drift in swarms and glow at night` | `feat: rewrite jellyfish.js` |
| `fix: sea urchin spines no longer poke through corals` | `fix: urchins` |
| `perf: later visits load faster` | `perf: hash assets` |

- PRs are merged with **Squash and merge**, and the PR title becomes the commit in `main`. A PR with several commits takes the highest type among them; a `BREAKING CHANGE:` footer also goes into the squash commit body.
- One PR, one thing. Split unrelated changes so each gets its own changelog line.
- When a PR has to carry several changes, or a merged title came out badly, list the entries in the PR description. release-please then uses them instead of the title; it also works on an already merged PR, from the next push to `main`:

```
BEGIN_COMMIT_OVERRIDE
feat: jellyfish drift in swarms and glow at night
fix: sea urchin spines no longer poke through corals
END_COMMIT_OVERRIDE
```

- Images for a PR description do not belong in `main`. Commit them, link them by commit SHA, then remove them in a later commit of the same branch.

### Releasing

1. After every merge into `main`, release-please opens or updates the PR "chore(main): release x.y.z".
2. Before merging it, run `npm run test:full` once on `main` (the only time the full suite is required) and fix or revert what fails. Do not release with a failing test.
3. Merging it writes the version to `package.json` and `CHANGELOG.md`, creates the tag `vx.y.z` and a GitHub release, and deploys production.

Never edit the version in `package.json` or `.release-please-manifest.json`, never add `CHANGELOG.md` sections and never tag by hand.

The Menu shows the version and the build commit: between releases staging runs a newer commit under the old version number.

## Environments

| Environment | Deployed | Address |
|---|---|---|
| preview | from a PR that is ready for review and changes the site | linked in the PR |
| staging | after a merge into `main` that changes the site | `utes-staging.mtesar.com` |
| production | with a release, so only then do players get the change | `utes.mtesar.com` |

- There is no separate "dev" environment. A preview shows one PR, staging shows everything in `main`.
- A release ships **everything** in `main`; a single change cannot be released on its own. Do not merge what is not ready for players, or revert it before the release.
- A preview lives at `https://pr-<number>.utes.pages.dev`; the PR links it as "View deployment". It is public and stays up after the PR is merged or closed.
- To put production back to an older version, see "Going back to an older version" in `infra/README.md`.
- Open PRs as **drafts**. A draft gets no preview. Mark it ready when there is something to try, and say in the description what to look at, with the address hash if there is one (e.g. `#night`).
- Push finished work once, not commit by commit: every push to a ready PR deploys again.
- Put changes that do not touch the site (docs, tests, CI) into their own PR. One changed file in `src/` is enough to deploy on every later push.
- The paths that trigger a deploy are in `.github/workflows/web.yml`. When the build starts reading a new file, add it there.

## Security

The repository and its Actions logs are public.

- Never commit or print tokens, account or zone IDs, Pulumi state or `infra/Pulumi.*.yaml`, not even in a PR description or a screenshot.
- Only the upload job in `deploy.yml` may see the Cloudflare token. Code from a PR never runs in that job, and `pull_request_target` is never used.
- Pin actions in workflows that see the token by commit SHA, and npm packages by lockfile.
- `infra/` is applied only by hand from the owner's computer, after the owner has seen `./infra.sh preview`. Never from Actions.

## Target device

The iPhone Duo is the main target device. Check every change to the picture, controls or menu on it:

1. `node tests/webkit-viewports.mjs` opens `web/` in Playwright WebKit at the outer (382×580 @3×) and both inner sizes (669×819, 951×537) and takes seconds. `DUO` in `tests/browser-pool.mjs` holds the presets for other tests.
2. `npm run sim:check -- --hash=night` opens it in Safari in the iOS simulator. It is needed only for what Playwright cannot show: how Safari clips the page under its own controls and safe areas. It takes a screenshot and, with `--video=8`, a video.
3. The inner display is also checked on the owner's real phone (the simulator cannot unfold, see below).

- **Never run `simctl boot` yourself.** `scripts/sim-check.mjs` always shuts the simulator down, also after an error, Ctrl+C or a kill. A forgotten simulator burns a whole core for hours.
- The simulator needs the iOS 27.1 runtime or newer.
- `xcrun simctl` can hang; the script calls the binary directly: `/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl`. Reading with it (`list devices`) is fine.
- WebGPU does not run in the simulator, the reef falls back to WebGL2. Check WebGPU in a desktop browser.
- Do not judge speed there: other running simulators slow it down.
- The simulator cannot be unfolded. Checked 2026-12-29 on iOS 27.1 and Xcode 27: `simctl` has no fold or hinge command, `simctl io <device> screenConfig --display=3 power on` does nothing visible (the inner display stays black and the device once shut down), the device profile has no fold feature, and the runtime has no hinge code (only `hinge-samples.csv`, test data from a real phone). Do not spend time on it again; the inner display is checked on the real phone.
- Outer display, Safari: screen 466×678 pt, page window 382×580 pt (Safari keeps the right and bottom strips for its controls, the reef shows through under them); `io screenshot --display=1` is 1398×2034 px.
- Inner display, Safari, measured on the real phone 2026-12-29 (`screen.width`/`screen.height` stay 466×678 after unfolding, only the page window changes): portrait 669×819 pt, landscape 951×537 pt. Safari keeps 132 pt of the 951 or 669 pt height for its bars and nothing from the sides. Both count as `ipad` (`duo=false`); portrait gives the `bottom` layout (sheet), landscape `side` (side panel). At the `full` picture quality the unfolded portrait canvas (2007×2457 px) runs at about 50 fps; `auto` steps the quality down instead.
- `?perf` opens a panel that lists screen, page window, `innerWidth`/`innerHeight`, `visualViewport`, orientation, device class and layout. **Copy** puts them into the clipboard. This is how the inner display is measured on the real phone.

### Test pages for the owner

When you ask the owner to try or measure something on a real device, the page must have a **Copy** button that puts everything you need into the clipboard as text: results, device, display size, renderer, build and errors. Ask for a screenshot only when you need to see the picture itself.

- `navigator.clipboard` works only over `https` or on `localhost`. Add a fallback with a selected text field and `document.execCommand('copy')`.
- Show errors on the page and include them in the copied text, a black screen tells nobody anything.

## Working efficiently

Agreed with the owner on 2026-12-29, after a day in which most of the cost was re-reading one long thread and most of the lost time was repeated tests and rework.

### Threads

GitHub issues are the only record of what is done and what is left. A thread can be thrown away at any time.

- One checkpoint, one thread, one PR. A checkpoint is a part of an issue that can be merged on its own and fits below about 100k tokens. Split a larger issue into checkpoints in the issue first.
- At most two threads change the code at once, and never the same part of the game.
- **Before changing code**, check for a conflict yourself, the owner does not have to track it: list the project's threads (`t3_thread_list`), their PRs and the open PRs. A thread is busy until its PR is merged, even when its run has ended. If two threads already change the code, or one of them touches the same part of the game, do not start. Tell the owner which thread is in the way and why, and offer: wait, take another checkpoint that does not collide, or start anyway.
- **Waiting**: do not read code meanwhile, so the thread stays small. Watch the other thread's PR (`watch_pull_request`, `until: "merged"`) and end the turn; the merge wakes this thread, which fetches `main`, checks again and starts. If there is no PR yet, ask the other thread (`t3_thread_send`) to send its PR link here once it opens one. If the PR is closed without a merge, ask the owner. Never poll.
- Name the thread after the issue and the checkpoint, e.g. `#64 (2/3) Moray strike`.
- **New idea**: write or extend an issue with acceptance criteria and checkpoints, and show it to the owner. Do not write code for it in the same thread.
- **Start** ("continue on #64"): fetch `main`, read the issue with its last `Handoff` comment and any open PR. Do not read old threads. Say in one or two sentences what this checkpoint will do, then start.
- **"What next?"**: read the open issues, PRs and running threads. Answer in at most ten lines: what is running, what waits for the owner, whether another thread can start now, and the one checkpoint you recommend with the sentence that starts it.
- **End**: after the merge tick the met criteria in the issue, close it if all are met, and remove the thread's own worktree and branch. If something is left, add a `Handoff` comment. Finish with the exact sentence the owner can paste into the next thread.
- **Handoff** comment, at most 15 lines: done, left, decisions, branch and commit, how to check it. If the thread nears 100k tokens before the merge, push the branch, write the handoff and stop.
- Keep tool output short: print results and failures, not whole logs or files. Do not poll; wait for the notification.

### Delegating

- One task, one change, with acceptance criteria and the test that proves it. The agent returns a short report: what changed, the test result, what is not done.
- Delegate only to models from the owner's subscriptions, and check their limits first. Any paid API needs the owner's approval, with the task and an estimated price.
- Models, effects and anything judged by eye are made by Claude, and somebody looks at the picture before the merge.

### Tests

Four tiers, all run by `scripts/test.mjs`:

| Tier | Command | What it runs | When |
|---|---|---|---|
| 0 | `npm run test:unit` | pure Node: texts, shader translation, logic, the test runner itself and the lab scenes in `tests/lab/*.json`; under 3 s, needs no build and no Playwright | after every change; GitHub runs only this one |
| 1 | `npm test` | tier 0 and the tests of the sections the git diff touches: `life`, `render`, `camera`, `film`, `ui`, `perf`, except those longer than 40 s, which it lists | while working |
| 2 | `npm run test:full` | everything, never reusing a result | only before a release, on `main`, before the release PR is merged; never before an ordinary merge |
| 3 | `npm run dev`, `npm run sim:check`, the real phone | the reef seen by eye | anything that changes the look or controls |

- **A test that passed is not run again until something it reads changes.** The runner records every file, folder listing and missing file a test touched and compares their content, so a second `npm test` with nothing changed takes seconds and names what it reused. All worktrees share the results (`.git/utes-tests`). Only passed results are kept; a test that starts another program or writes into the repository always runs. `npm run test:full` runs everything again, `npm run test:full -- --reuse` continues after a fix.
- Start with `npm test -- --list`: it runs nothing and prints which tests would run, why (`change in src/fish.js`) and how long it will take.
- Useful options: `--section=life,film`, `--long` (adds the long tests to tier 1), `--only=picking,sound`, `--only=creature-card --case=tap` (one case of one test), `--fresh` (reuse nothing), `--power=auto|quiet|balanced|turbo` (`auto` is quiet on battery, balanced on AC and turbo for the whole suite on AC), `--help`. Do not start test files in parallel by hand: the script shares one budget, two suites at once cause false failures.
- Outside a terminal the runner prints a progress line every 20 s, failures at once and a summary at the end. Read that, never pipe it through `tail`. A failure shows the lines that matter, the command that repeats only the failed part and the path of the whole output in `tests/output/logs/`. `tests/output/result.json` has the same for scripts.
- `NOTE … already running for …` means a test takes more than twice its usual time on this computer: something else is running, or the change made it slower.
- The build runs by itself when a browser test needs it and the sources are newer.
- A bug fix comes with a test that fails without it. For fish movement that is usually a scene in `tests/lab/`; `"knownBug": 107` marks a scene that is expected to fail until that issue is fixed.
- Before an ordinary merge run only the tests the change touches (tier 0 and tier 1). The full suite is for releases. After a later fix, repeat only the affected tests, unless the fix touches shared code such as rendering or the main loop.
- **A new test** goes into `TESTS` in `scripts/test.mjs` with its sections; `tests/test-runner.mjs` fails until it is there. A test longer than about 20 s is written as independent cases with `tests/cases.mjs`: the runner then splits it (`pieces`) and anybody can run one case (`--case=`, `--names` lists them). A limit over many attempts ("18 of 20") stays inside one case.
- Reefs in Node (`launchBeside` in `tests/live-reef.mjs`) start much faster when the injected code is the same text and only the seed or the address differs.
- Tests of controls and texts do not need the picture: `lighten()` in `tests/browser-pool.mjs` shrinks the textures and `withoutDrawing()` draws nothing, so they also finish without a graphics card (a cloud container). Tests that judge the picture take minutes per scene there and some time out; `LIGHT=1 node tests/compare-renderers.mjs --case=day` compares a reduced one.
- `node tests/history-cost.mjs` measures the price of the history and is run by hand; that history changes nothing in the reef is checked by `history-same`.
- Delegated agents run the tests of their own change, not the full suite.
- Never add Playwright, long simulations or a build to `.github/workflows/tests.yml`; it must finish in seconds.

### Finding and showing a bug

- `npm run dev` serves the page straight from `src/` and `data/` at `http://localhost:3000` and reloads it on save. No build is needed.
- `#seed=<n>` makes the reef the same every time, `&jump=<s>` moves it forward by exact steps, `&follow=<id or species>` follows an animal, `&debug=sdf,vectors,trail,hitbox` draws distances, directions, the last 5 s of the path and the real shapes. `tests/stuck-fish.mjs` and `tests/ecosystem.mjs` print such a link for what they find; the browser shows the same reef that ran in Node.
- `#lab=fish:grouper&coral=branch@0,0,0+branch@1.4,0,0&state=hunt&start=-3,0,0&target=3,0,0&seed=42` is empty water with only the listed animals and corals. 1 is 10 cm, 0 is the middle of the picture. The options are described at the top of `src/lab.js`. Keys: Space pauses, `.` and `,` step forward and back.
- `#lab=director&shot=12` jumps to a shot of the film.
- These options work on staging and in PR previews too, so link them in the PR.
- `npm run lab:find -- --find=stuck --species=grouper` looks for the smallest scene that goes wrong and prints it as a link and a test.
- `npm run lab:sheet -- grouper` draws one species from all sides, moving, by day and by night in one PNG. Look at it after every change of a model.
- `?perf` has **Copy the last 5 s**: input, camera, animals, frame times and errors. Open `#lab=recording` and paste the text to play it back.
- New random numbers come only from `rng('sound')` and the other streams in `src/random.js`, never from `Math.random()`; otherwise a seed stops meaning the same reef.

### Video

- Before encoding a whole film run `npm run film:storyboard` and look at the PNG: start, middle and end of every shot in under a minute.
- On a Mac encode only with `h264_videotoolbox`, never with `libx264` on the CPU. `node scripts/video.mjs <in> <out.mp4>` picks the right one.

### Before a merge

- Check the acceptance criteria of the issue before the merge, not after it.
- Look at pictures of anything that changes the look, and try real gestures for anything that changes controls.

### Feedback

- With each staging build the owner gets a short list of what to try and sends all comments in one round. Only a serious bug interrupts work in progress.
- **Always give the owner the complete link**, one per line, e.g. `https://pr-97.utes.pages.dev/#research`. Never only the hash, `#research`, or "the preview" or "staging". This holds for every page to try: a preview, staging, production, a test page with `?perf`, a PR or an issue.
- After each merge write what is done, what is left and what is needed from the owner.

### When a request conflicts with these rules

If a request, or the agent's own plan, goes against this file or wastes noticeable time or tokens, say so before starting: name the rule, the cost and a better way. The owner then decides.

## Build

`npm run build` builds the site into `web/` and checks it. After a change to rendering or shaders also run `npm test -- --section=render`; it compares both renderers on 8 scenes, `npm run test:full -- --only=compare-renderers` on all of them, in parts side by side (needed when `webgpu.js` or `glsl-to-wgsl.js` changes). The picture may depend only on where the camera is, never on whether it is moving. `scripts/about.mjs` puts the version, changelog, licence and terms into the Menu.

If you change what the app stores or where it connects, update `TERMS.cs.md` and `TERMS.en.md`. A new third-party model or other material needs its author and licence in `TERMS.cs.md`, `TERMS.en.md` and `README.md`.
