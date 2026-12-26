# Útes

Živý korálový útes v prohlížeči (WebGL2, bez knihoven).

**https://michtesar.github.io/utes/**

Tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.

## Menu

Na obraz se nic nepíše, menu je schované. Otevře ho obťuknutí čtyř rohů po směru hodin od levého horního, na počítači i klávesa Esc. Zavře ho šipka, Esc nebo na telefonu stažení dolů. Zůstane po něm bublina, která ho otevře znovu, a když ji nikdo nechce, za chvíli odplave.

| Záložka | Co v ní je |
|---|---|
| Moře | denní doba (táhne se slunce), počasí, měsíc, zvuk |
| Přivolat | kareta, manta, čistič a co se může přihodit |
| Útes | stáří, stav ekosystému, rychlost jeho času, péče |
| Obraz | FPS, rozlišení, světelné jevy, počet ryb, výchozí nastavení |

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

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
