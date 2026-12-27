# Útes

Kousek korálového moře, který si žije v prohlížeči. Ryby okusují korály a schovávají se ve větvích, medúzy po tmě svítí a den se pomalu mění v noc.

**[Ponořit se →](https://michtesar.github.io/utes/)**

Ovládání je na tři věty. Tažením se rozhlížíš po skále. Klepnutím nasypeš rybám. Když podržíš prst, připlavou se podívat.

## Vlastní útes

Odkaz nahoře je ukázka, útes už má za sebou 60 dní. Na [`#hra`](https://michtesar.github.io/utes/#hra) začínáš od prvního korálu a postup zůstává uložený v prohlížeči.

Když se dlouho neukážeš, útes zpustne. Nic v něm ale neumře a s péčí se zase vzpamatuje. A jednou za čas, obvykle po pár týdnech, může zrovna při tvé návštěvě připlout manta nebo kareta.

Žádné účty, reklamy ani měření návštěvnosti.

## Menu

Přes moře se nic nepíše, takže menu je schované. Otevře se, když do pěti vteřin ťukneš do všech čtyř rohů po směru hodin, začni vlevo nahoře. Na počítači stačí Esc. Zavře ho šipka, Esc nebo na telefonu stažení dolů. Zůstane po něm bublina, která ho otevře znovu, a když ji nikdo nechce, za chvíli odplave.

| Záložka | Co v ní je |
|---|---|
| Moře | verze, novinky, licence a podmínky; denní doba (táhne se slunce), počasí, měsíc, zvuk a hudba |
| Přivolat | kareta, manta, čistič, příhody a chování ryb u skály |
| Útes | stáří, stav ekosystému, rychlost jeho času, péče |
| Obraz | FPS a vykreslovací jádro, rozlišení, světelné jevy, počet ryb, výchozí nastavení |

## Zkratky do různých nálad

| Adresa | Co ukáže |
|---|---|
| [`/`](https://michtesar.github.io/utes/) | ukázka: útes po 60 dnech |
| [`#hra`](https://michtesar.github.io/utes/#hra) | skutečná hra od prvního korálu, postup se ukládá v prohlížeči |
| [`#noc`](https://michtesar.github.io/utes/#noc), [`#zapad`](https://michtesar.github.io/utes/#zapad), [`#hloubka`](https://michtesar.github.io/utes/#hloubka), [`#zpustly`](https://michtesar.github.io/utes/#zpustly) | další nálady |
| [`#okus`](https://michtesar.github.io/utes/#okus), [`#proplav`](https://michtesar.github.io/utes/#proplav), [`#drbani`](https://michtesar.github.io/utes/#drbani), [`#kryt`](https://michtesar.github.io/utes/#kryt) | chování ryb u skály pořád dokola: okusování, proplutí za korálem, drbání o skálu, úkryt hejna ve větvích |

## Zvuk a hudba

Ve výchozím stavu je ticho. Klávesa `m` zapne a vypne obojí, v menu mají útes a hudba vlastní hlasitost. Na iPhonu hraje zapnutý zvuk i v tichém režimu a zastaví hudbu z jiných aplikací.

Všechno počítá prohlížeč (Web Audio) v `src/sound.js` a `src/music.js`: žádné nahrávky, samply ani cizí knihovny, takže se na zvuk neváže žádná cizí licence. Hudba se skládá za běhu: každý den útesu má vlastní motiv a tónina, tempo a hustota se řídí denní dobou, hloubkou, bouřkou a zdravím útesu.

## Pod hladinou

Zbytek je pro zvědavé a pro ty, kdo chtějí do kódu. Útes je napsaný bez jediné knihovny.

### Vykreslovací jádro

Scéna a shadery (GLSL) existují jen jednou. `src/webgpu.js` nabízí útesu stejné příkazy jako WebGL2, ale kreslí přes WebGPU; `src/glsl-to-wgsl.js` při startu přeloží shadery do WGSL. Když prohlížeč WebGPU nemá nebo selže, útes sám naběhne na WebGL2. Které jádro běží, ukazuje Menu na záložce Obraz. Staré jádro jde vynutit adresou `?webgl`, třeba `/utes/?webgl#noc`.

```bash
npm run test:renderers              # obě jádra na stejných scénách, obraz po pixelech a stav ryb po snímcích
npm run test:renderers -- den zapad # jen vybrané scény, seznam je v tests/compare-renderers.mjs
npm run test:fallback               # náběh bez WebGPU a při jeho selhání
npm run test:sound                  # hudba i efekty jdou na výstup, i s omezeními iPhonu
```

Testy potřebují [Playwright](https://playwright.dev/) s Chromem a hotové sestavení.

### Sestavení

```bash
npm run build
```

Stačí Node, nic se neinstaluje. Vzniknou dvě podoby ze stejných zdrojů:

- `web/` – pro GitHub Pages. Data a obrázky jsou zvlášť a v adrese mají otisk obsahu, takže po změně kódu se znovu stáhne jen stránka. Otevírá se přes server, například `npx serve web`.
- `utes-web.html` – všechno v jednom souboru, stačí ho otevřít.

Každý push do `main` web sestaví a nasadí (`.github/workflows/web.yml`).

### Kde co je

| Složka | Obsah |
|---|---|
| `src/` | kód stránky. Soubory se při sestavení lepí za sebe a sdílejí jména; pořadí určuje `SOURCES` v `scripts/build.mjs` |
| `scripts/` | sestavení (`build`, `check`, `pack`, `presets`) a jednorázová příprava dat (`prepare-reef`, `prepare-turtle`) |
| `tests/` | shoda obou vykreslovacích jader, náběh záložního a zvuk |
| `data/` | připravené sítě a textury; jejich názvy v kódu převádí `scripts/assets.mjs` |
| `scans/` | původní sken korálu |
| `drafts/` | odložené poznámky, do sestavení nevstupují |

Kód je formátovaný Prettierem (`npx prettier --write src scripts tests`).

### Verze

Verze běžící stránky, seznam změn, licence a podmínky jsou v Menu na záložce Moře. Historie je v [CHANGELOG.md](CHANGELOG.md), pravidla verzování v [AGENTS.md](AGENTS.md).

## Licence

Kód je pod [licencí MIT](LICENSE). [Podmínky a soukromí](PODMINKY.md).

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
