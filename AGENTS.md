# Agent guidelines

## Language

Everything on GitHub is written in **English**: PR titles and descriptions, commit messages, review comments and replies, issues. No exceptions, even when the conversation with the owner is in Czech.

`README.md` is in English too. The app itself (UI, `PODMINKY.md`) stays Czech. PR titles end up in `CHANGELOG.md`, so the changelog is English.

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

Incompatible means a player loses something: saved progress or settings (`localStorage` keys `utes`, `utes-panel`) no longer load, a URL (`#hra`, `#noc`…) disappears, or the `nastaveni.js` format changes.

Move to 1.0.0 only when the owner asks for it (footer `Release-As: 1.0.0`).

### Commits and PRs

- PR title and commit subject: `type: description` in English, e.g. `feat: rays near the bottom`.
- **The title is release-note text.** For `feat`, `fix`, `perf` and `revert` it is copied word for word into `CHANGELOG.md` and shown to players in the Menu under "Co je nového". It must make sense on its own to someone who has never seen the code:
  - say what the player sees, hears or can now do, not how it works inside; no file, function or PR names;
  - one change per title, one plain sentence without a full stop, at most 80 characters;
  - no vague titles such as `fix: bug`, `feat: improvements` or `fix: review comments`.

| Good | Bad |
|---|---|
| `feat: jellyfish drift in swarms and glow at night` | `feat: rewrite meduzy.js` |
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
2. Merging it writes the version to `package.json` and `CHANGELOG.md`, creates the tag `vx.y.z` and a GitHub release. It also moves the `production` branch to the release, and Cloudflare Pages deploys the live site from it. Never push to `production` by hand.

Never edit the version in `package.json` or `.release-please-manifest.json`, never add `CHANGELOG.md` sections and never tag by hand.

The Menu shows the version and the build commit: between releases staging runs a newer commit under the old version number.

## Environments

Merging into `main` deploys only to staging (`utes-staging.mtesar.com`). Players get the change with the next release.

Cloudflare Pages builds every PR from a branch of this repository and links the preview in a comment on the PR. The owner tries it there before merging, so say in the PR description what to look at, with the address hash if there is one (e.g. `#noc`).

## Build

`npm run build` builds the site into `web/` and checks it. After a change to rendering or shaders also run `npm run test:renderers` and `npm run test:fallback`. `scripts/about.mjs` puts the version, changelog, licence and terms into the Menu.

If you change what the app stores or where it connects, update `PODMINKY.md`. A new third-party model or other material needs its author and licence in both `PODMINKY.md` and `README.md`.
