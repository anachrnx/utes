# Útes

Živý korálový útes v prohlížeči (WebGL2, bez knihoven).

**https://michtesar.github.io/utes/**

Tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.

| Adresa | Co ukáže |
|---|---|
| [`/`](https://michtesar.github.io/utes/) | ukázka: útes po 60 dnech |
| [`#hra`](https://michtesar.github.io/utes/#hra) | skutečná hra od prvního korálu, postup se ukládá v prohlížeči |
| [`#noc`](https://michtesar.github.io/utes/#noc), [`#zapad`](https://michtesar.github.io/utes/#zapad), [`#hloubka`](https://michtesar.github.io/utes/#hloubka), [`#zpustly`](https://michtesar.github.io/utes/#zpustly) | další nálady |
| [`#okus`](https://michtesar.github.io/utes/#okus), [`#proplav`](https://michtesar.github.io/utes/#proplav), [`#drbani`](https://michtesar.github.io/utes/#drbani), [`#kryt`](https://michtesar.github.io/utes/#kryt) | chování ryb u skály pořád dokola: okusování, proplutí za korálem, drbání o skálu, úkryt hejna ve větvích |

## Sestavení

```bash
npm run build
```

Stačí Node, nic se neinstaluje. Výsledek je ve složce `web/`. Každý push do `main` web sestaví a nasadí (`.github/workflows/web.yml`).

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
