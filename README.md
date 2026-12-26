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

## Zvuk a hudba

Ve výchozím stavu je ticho. Klávesa `m` zapne a vypne obojí, v menu (obťuknout rohy obrazovky po směru hodin od levého horního) mají útes a hudba vlastní hlasitost.

Všechno počítá prohlížeč (Web Audio) v `zvuk.js` a `hudba.js`: žádné nahrávky, samply ani cizí knihovny, takže se na zvuk neváže žádná cizí licence. Hudba se skládá za běhu: každý den útesu má vlastní motiv a tónina, tempo a hustota se řídí denní dobou, hloubkou, bouřkou a zdravím útesu.

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
