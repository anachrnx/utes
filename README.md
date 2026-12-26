# Útes

Živý korálový útes v prohlížeči (WebGL2, bez knihoven).

**https://michtesar.github.io/utes/**

Tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.

| Adresa | Co ukáže |
|---|---|
| [`/`](https://michtesar.github.io/utes/) | ukázka: útes po 60 dnech |
| [`#hra`](https://michtesar.github.io/utes/#hra) | skutečná hra od prvního korálu, postup se ukládá v prohlížeči |
| [`#noc`](https://michtesar.github.io/utes/#noc), [`#zapad`](https://michtesar.github.io/utes/#zapad), [`#hloubka`](https://michtesar.github.io/utes/#hloubka), [`#zpustly`](https://michtesar.github.io/utes/#zpustly) | další nálady |

## Sestavení

```bash
npm run build
```

Stačí Node, nic se neinstaluje. Výsledek je ve složce `web/`. Každý push do `main` web sestaví a nasadí (`.github/workflows/web.yml`).

## Verze

Verze běžící stránky, seznam změn, licence a podmínky jsou v Menu (obtáhni čtyři rohy od levého horního po směru hodin). Historie je v [CHANGELOG.md](CHANGELOG.md), pravidla verzování v [AGENTS.md](AGENTS.md).

## Licence

Kód je pod [licencí MIT](LICENSE). [Podmínky a soukromí](PODMINKY.md).

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
