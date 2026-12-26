# Pokyny pro agenty

## Verze

Útes používá [sémantické verzování](https://semver.org/lang/cs/) a [Conventional Commits](https://www.conventionalcommits.org/cs/). Za správné verzování odpovídá agent, který změnu dělá: zvolí typ commitu, z něj pak [release-please](https://github.com/googleapis/release-please) spočítá verzi.

### Kdy se verze zvedá

| Změna | Typ | Do 1.0.0 | Od 1.0.0 |
|---|---|---|---|
| Nekompatibilní | `feat!:` / `fix!:` + patička `BREAKING CHANGE:` | minor | major |
| Nová věc, kterou hráč pozná | `feat:` | minor | minor |
| Oprava chyby | `fix:` | patch | patch |
| Zrychlení | `perf:` | patch | patch |
| Vrácení změny | `revert:` | patch | patch |
| Nic, co by hráč poznal | `refactor:`, `docs:`, `chore:`, `test:`, `build:`, `ci:`, `style:` | nic | nic |

Nekompatibilní znamená, že hráč o něco přijde: uložený postup nebo nastavení (`localStorage` klíče `utes`, `utes-panel`) se nenačtou, zmizí některá adresa (`#hra`, `#noc`…) nebo se změní formát `nastaveni.js`.

Na 1.0.0 se přechází jen na pokyn majitele (patička `Release-As: 1.0.0`).

### Commity a PR

- Název PR i commit: `typ: popis` česky, např. `feat: rejnoci u dna`. Typ je anglicky.
- Popis u `feat`, `fix`, `perf` a `revert` se ukáže hráčům v Menu pod „Co je nového“. Piš, co se pro ně mění, ne jak je to uvnitř uděláno.
- PR se slučuje přes **Squash and merge** a do `main` jde název PR. PR s více commity tedy musí mít v názvu nejvyšší typ z nich; `BREAKING CHANGE:` patří i do těla squash commitu.
- Jeden PR, jedna věc. Když jich je víc, rozděl je, ať má každá vlastní řádek v seznamu změn.

### Vydání

1. Po každém sloučení do `main` release-please otevře nebo doplní PR „chore(main): release x.y.z“.
2. Jeho sloučením se zapíše verze do `package.json` a `CHANGELOG.md`, vznikne tag `vx.y.z` a vydání na GitHubu a web se nasadí.

Ručně neupravuj verzi v `package.json`, `.release-please-manifest.json` ani nové oddíly v `CHANGELOG.md` a netaguj.

Menu ukazuje verzi i commit sestavení: mezi vydáními běží na webu novější commit se starým číslem verze.

## Sestavení

`npm run build` sestaví web do `web/` a zkontroluje ho. Verzi, seznam změn, licenci a podmínky do Menu skládá `verze.mjs`.

Když změníš, co útes ukládá nebo kam se připojuje, uprav i `PODMINKY.md`. Nový cizí model nebo jiný materiál musí mít uvedeného autora a licenci v `PODMINKY.md` i v `README.md`.
