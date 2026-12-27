# Útes

Živý korálový útes v prohlížeči (WebGPU, se zálohou na WebGL2, bez knihoven).

**https://michtesar.github.io/utes/**

Tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.

## Menu

Na obraz se nic nepíše, menu je schované. Otevře ho obťuknutí čtyř rohů po směru hodin od levého horního do pěti vteřin, na počítači i klávesa Esc. Zavře ho šipka, Esc nebo na telefonu stažení dolů. Zůstane po něm bublina, která ho otevře znovu, a když ji nikdo nechce, za chvíli odplave.

| Záložka | Co v ní je |
|---|---|
| Moře | verze, novinky, licence a podmínky; denní doba (táhne se slunce), počasí, měsíc, zvuk a hudba |
| Přivolat | kareta, manta, čistič, dravci na lovu, příhody a chování ryb u skály |
| Útes | stáří, stav ekosystému, početnost druhů, rychlost jeho času, péče |
| Obraz | FPS a vykreslovací jádro, rozlišení, světelné jevy, počet ryb, krev při lovu (vypnutá), výchozí nastavení |

## Adresy

| Adresa | Co ukáže |
|---|---|
| [`/`](https://michtesar.github.io/utes/) | ukázka: útes po 60 dnech |
| [`#hra`](https://michtesar.github.io/utes/#hra) | skutečná hra od prvního korálu, postup se ukládá v prohlížeči |
| [`#noc`](https://michtesar.github.io/utes/#noc), [`#zapad`](https://michtesar.github.io/utes/#zapad), [`#hloubka`](https://michtesar.github.io/utes/#hloubka), [`#zpustly`](https://michtesar.github.io/utes/#zpustly) | další nálady |
| [`#okus`](https://michtesar.github.io/utes/#okus), [`#proplav`](https://michtesar.github.io/utes/#proplav), [`#drbani`](https://michtesar.github.io/utes/#drbani), [`#kryt`](https://michtesar.github.io/utes/#kryt) | chování ryb u skály pořád dokola: okusování, proplutí za korálem, drbání o skálu, úkryt hejna ve větvích |
| [`#lov`](https://michtesar.github.io/utes/#lov), [`#murena`](https://michtesar.github.io/utes/#murena), [`#kanic`](https://michtesar.github.io/utes/#kanic), [`#perutyn`](https://michtesar.github.io/utes/#perutyn), [`#kranas`](https://michtesar.github.io/utes/#kranas) | dravci loví pořád dokola, všichni nebo jen jeden druh |

## Dravci a rovnováha

| Dravec | Jak loví | Na útesu od |
|---|---|---|
| Perutýn *Pterois volitans* | plíží se s roztaženými ploutvemi, zblízka kořist nasaje; hlavně za šera | 16. dne |
| Kanic *Cephalopholis miniata* | číhá u skály, prohne se a vyrazí; nejradši má anthias | 20. dne |
| Muréna *Gymnothorax meleagris* | bydlí v díře, nikoho nenahání a vystřelí jen po rybě, která sama připluje na dosah; občas se přestěhuje do jiné díry | 26. dne |
| Kranas *Caranx melampygus* | přilétne z volné vody a rozrazí hejno | 34. dne |

Lov je vždy jen jeden. Dravec si vybere rybu na okraji hejna, a když kořist zareaguje včas, unikne. Hejno se rozprskne a schová mezi větve korálů.

Početnost druhů počítá `src/ecosystem.js`. Kořist roste k únosnosti útesu (plankton, řasy, zdraví korálů) a trochu jí přitéká jako larvy z volné vody. Dravců přibývá, když mají co jíst. Vzácná kořist se mezi korály skryje, takže nic nevymře; bez dravců by se hejna přemnožila asi o třetinu. Každá ulovená ryba se odečte a po čase ji nahradí mladá. U otevřeného útesu běží rození ryb zrychleně, minuta za čtyři hodiny, jinak by na ně nikdo nečekal.

## Zvuk a hudba

Ve výchozím stavu je ticho. Klávesa `m` zapne a vypne obojí, v menu mají útes a hudba vlastní hlasitost.

Všechno počítá prohlížeč (Web Audio) v `src/sound.js` a `src/music.js`: žádné nahrávky, samply ani cizí knihovny, takže se na zvuk neváže žádná cizí licence. Hudba se skládá za běhu: každý den útesu má vlastní motiv a tónina, tempo a hustota se řídí denní dobou, hloubkou, bouřkou a zdravím útesu.

## Vykreslovací jádro

Scéna a shadery (GLSL) existují jen jednou. `src/webgpu.js` nabízí útesu stejné příkazy jako WebGL2, ale kreslí přes WebGPU; `src/glsl-to-wgsl.js` při startu přeloží shadery do WGSL. Když prohlížeč WebGPU nemá nebo selže, útes sám naběhne na WebGL2. Které jádro běží, ukazuje Menu na záložce Obraz. Staré jádro jde vynutit adresou `?webgl`, třeba `/utes/?webgl#noc`.

```bash
npm run test:renderers              # obě jádra na stejných scénách, obraz po pixelech a stav ryb po snímcích
npm run test:renderers -- den zapad # jen vybrané scény, seznam je v tests/compare-renderers.mjs
npm run test:fallback               # náběh bez WebGPU a při jeho selhání
npm run test:ecosystem              # rovnováha druhů, stačí Node
```

První dva testy potřebují [Playwright](https://playwright.dev/) s Chromem a hotové sestavení.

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
| `tests/` | shoda obou vykreslovacích jader, náběh záložního a rovnováha druhů |
| `data/` | připravené sítě a textury; jejich názvy v kódu převádí `scripts/assets.mjs` |
| `scans/` | původní sken korálu |
| `drafts/` | odložené poznámky, do sestavení nevstupují |

Kód je formátovaný Prettierem (`npx prettier --write src scripts tests`).

## Verze

Verze běžící stránky, seznam změn, licence a podmínky jsou v Menu na záložce Moře. Historie je v [CHANGELOG.md](CHANGELOG.md), pravidla verzování v [AGENTS.md](AGENTS.md).

## Licence

Kód je pod [licencí MIT](LICENSE). [Podmínky a soukromí](PODMINKY.md).

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
