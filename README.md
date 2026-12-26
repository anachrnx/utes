# Útes

Živý korálový útes v prohlížeči (WebGPU, se zálohou na WebGL2, bez knihoven).

**https://michtesar.github.io/utes/**

Tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.

| Adresa | Co ukáže |
|---|---|
| [`/`](https://michtesar.github.io/utes/) | ukázka: útes po 60 dnech, s menu |
| [`#hra`](https://michtesar.github.io/utes/#hra) | skutečná hra od prvního korálu, postup se ukládá v prohlížeči |
| [`#noc`](https://michtesar.github.io/utes/#noc), [`#zapad`](https://michtesar.github.io/utes/#zapad), [`#hloubka`](https://michtesar.github.io/utes/#hloubka), [`#zpustly`](https://michtesar.github.io/utes/#zpustly) | další nálady |

## Sestavení

```bash
npm run build
```

Stačí Node, nic se neinstaluje. Výsledek je ve složce `web/`. Každý push do `main` web sestaví a nasadí (`.github/workflows/web.yml`).

## Vykreslovací jádro

Scéna a shadery (GLSL) existují jen jednou. `webgpu.js` nabízí útesu stejné příkazy jako WebGL2, ale kreslí přes WebGPU; `glsl.js` při startu přeloží shadery do WGSL. Když prohlížeč WebGPU nemá nebo selže, útes sám naběhne na WebGL2. Které jádro běží, ukazuje Menu. Staré jádro jde vynutit adresou `?webgl`, třeba `/utes/?webgl#noc`.

```bash
npm run porovnej            # obě jádra na stejných scénách, obraz po pixelech a stav ryb po snímcích
npm run porovnej -- den zapad # jen vybrané scény, seznam je v testy/porovnej.mjs
npm run zaloha              # náběh bez WebGPU a při jeho selhání
```

Testy potřebují [Playwright](https://playwright.dev/) s Chromem. Na samotné sestavení stačí Node.

## Použité modely

- Korál: *Acropora secale*, USNM 268, Smithsonian National Museum of Natural History, CC0
- Kareta: [„Sea Turtle“ od vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), upraveno
