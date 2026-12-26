# Agent guidelines

## Language

Everything on GitHub is written in **English**: PR titles and descriptions, commit messages, review comments and replies, issues. No exceptions, even when the conversation with the owner is in Czech.

The app itself (UI, `PODMINKY.md`, `README.md`) stays Czech. PR titles end up in `CHANGELOG.md`, so the changelog is English.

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
- For `feat`, `fix`, `perf` and `revert` the description is shown to players in the Menu under "Co je nového". Say what changes for them, not how it works inside.
- PRs are merged with **Squash and merge**, and the PR title becomes the commit in `main`. A PR with several commits takes the highest type among them; a `BREAKING CHANGE:` footer also goes into the squash commit body.
- One PR, one thing. Split unrelated changes so each gets its own changelog line.

### Releasing

1. After every merge into `main`, release-please opens or updates the PR "chore(main): release x.y.z".
2. Merging it writes the version to `package.json` and `CHANGELOG.md`, creates the tag `vx.y.z` and a GitHub release, and deploys the site.

Never edit the version in `package.json` or `.release-please-manifest.json`, never add `CHANGELOG.md` sections and never tag by hand.

The Menu shows the version and the build commit: between releases the site runs a newer commit under the old version number.

## Build

`npm run build` builds the site into `web/` and checks it. `verze.mjs` puts the version, changelog, licence and terms into the Menu.

If you change what the app stores or where it connects, update `PODMINKY.md`. A new third-party model or other material needs its author and licence in both `PODMINKY.md` and `README.md`.
