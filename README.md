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

Stačí Node, nic se neinstaluje. Vzniknou dvě podoby ze stejných zdrojů:

- `web/` – pro GitHub Pages. Data a obrázky jsou zvlášť a v adrese mají otisk obsahu, takže po změně kódu se znovu stáhne jen stránka. Otevírá se přes server, například `npx serve web`.
- `utes-web.html` – všechno v jednom souboru, stačí ho otevřít.

Každý push do `main` web sestaví a nasadí (`.github/workflows/web.yml`).

## Kde co je

| Složka | Obsah |
|---|---|
| `src/` | kód stránky. Soubory se při sestavení lepí za sebe a sdílejí jména; pořadí určuje `SOURCES` v `scripts/build.mjs` |
| `scripts/` | sestavení (`build`, `check`, `pack`, `presets`) a jednorázová příprava dat (`prepare-reef`, `prepare-turtle`) |
| `data/` | připravené sítě a textury; jejich názvy v kódu převádí `scripts/assets.mjs` |
| `scans/` | původní sken korálu |
| `drafts/` | odložené poznámky, do sestavení nevstupují |

Kód je formátovaný Prettierem (`npx prettier --write src scripts`).

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
