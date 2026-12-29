# Film storyboard

Storyboard for the film *One day on the reef* (#65), made in #72. **Approved by the owner on 2026-12-29.**

- `shots.json`: every shot with its number, start, length, scene, light, camera, action, subtitle and music. Texts are in Czech, because they are shown in the app. Shots of the one-minute pilot (#64) also carry `pilot` with second-by-second beats; those times are counted from the start of the pilot.
- The illustrated page `storyboard.html` is not in git (pictures do not belong in `main`). It stays on the owner's computer, in `.noodle/storyboard/` of the checkout the storyboard was made in.

The pictures are real frames from the free camera on branch `spike/free-camera-test`, with fish placed by a throwaway script. They show composition, not gameplay. The two shots above the water are sketches, because that view does not exist yet (#66).

In the last subtitle `{N}` is the age of the player's reef; the Czech plural (den, dny, dní) has to follow it.

Camera positions use the units of that free camera: target point, azimuth and elevation in radians, distance from the target.

## Decisions

Approved together with the storyboard. They apply in the film only, the reef outside it does not change.

- **Hero:** a smaller female anthias with a white dot near the tail.
- **Manta:** gets its own path over the reef instead of passing beyond its edge. Camera positions of shots 18 to 21 in `shots.json` were made for the old path and need adjusting.
- **Night:** shots 25 to 32 are slightly brighter than the reef's own night, so that the hero can be seen in shelter.

## Jak film drží obraz

- **Obloha je pro všechny stejná.** Scéna s číselnou `doba` běží na místě `poloha` (jinak 50° s. š., 15° v. d.) 24. prosince. Místo, datum ani pevně zvolené světlo hráče ji nemění. `doba: "skutecna"` vrátí oblohu hráče.
- **Útes se kreslí z místa filmové kamery** (`src/film-picture.js`), ne z mřížky hry. Záběr smí být blízko, daleko i ze strany. Před střihem se obraz dokreslí celý.
- `kamera.navazuje` spojí záběr s předchozím do jedné jízdy bez zastavení. Musí začínat přesně tam, kde předchozí končí.
- `nazevFilmu` a `titulekOd`/`titulekDo` řídí velký název a čas titulku.
- Akce `pozice` a `hejno` s `hned` při střihu ryby přemístí a `smer` je natočí. `naved` s `plynule` drží danou rychlost. `paseni` vede rybu po místech, kam se vejde.
- Z výšky nad útesem je v zadní stěně vidět díra (kolem x −8, z −90). Sestup proto vede zprava.
- Kdo v nové scéně není v `obsazeni`, přestane plnit úkoly z té předchozí a manta z ní zmizí.
- Ryby větší než plátno ryb (1700 bodů) se kreslí po dílech, takže smí být přes celý obraz i na jemném displeji. Blíž než 12 jednotek před kamerou se zvíře nekreslí.

## Scény s hosty

- `host` má pro každý záběr vlastní `draha` (body, kterými manta pluje) a `doba`. `tise` vynechá zvuk příchodu, když je to tatáž manta po střihu.
- `cisteni` přivede klienta na čisticí stanici. `kde` říká, co čistič dělá: `tanec` čeká u stanice, `bok` jede po boku od ocasu k hlavě, `tlama` vpluje do tlamy a zase ven. `hned` klienta na stanici při střihu rovnou postaví, `yaw` ho natočí.
- `zalez` stáhne murénu do díry. Před první scénou, kde hraje, není muréna ve filmu vůbec vidět.
- Mantě uhýbají všechny ryby: `mantaUhni` v `src/manta.js` je pošle nad ni, nebo pod ni dřív, než připluje. Rybu vedenou scénářem (`filmCil`) odsune až skutečný dotyk, aby nezmizela ze záběru.

## Návrat do hráčova útesu

- Poslední scéna má `tvujUtes: true`. Na jejím začátku se filmový útes vymění za hráčův, proto předchozí záběr končí a její první začíná pod bílou.
- Póza kamery `"hra"` je místo, kde hráč útes před filmem opustil. Smí být jen ve scéně s `tvujUtes`. Poslední záběr v ní stojí, takže film přejde do hry bez střihu.
- `titulekBezUtesu` nahradí titulek hráči, který má útes na dni 0.
- Tlačítko Ukončit a Esc vedou stejnou cestou, jen kratší: obraz zakryje třpyt a pod ním se útes vrátí.

## Zvuk

- Film hraje i hráči, který má útes ztlumený: hudba na 75 %, útes na 20 % (`FILM_HUD`, `FILM_HLAS` v `src/sound.js`). Kdo má hlasitosti nastavené, tomu platí i ve filmu. Uložené nastavení film nemění.
- `hudba` u záběru je nálada z `NALADY` v `src/director.js`. Nová začne hned prvním akordem, stará pod ní dozní. Ticho je ve filmu jen tam, kde ho má scénář (`ticho`), a pak je slyšet moře.
- Pauza zvuk zastaví a po ní hudba naváže. Tlačítko zvuku a klávesa `m` film ztlumí do zavření stránky.
- Z adresy `#film` smí prohlížeč pustit zvuk až po prvním klepnutí. Prvních 15 vteřin to film nabízí tlačítkem Zapnout zvuk, potom přeškrtnutým reproduktorem na liště.

## Zkoušky

- `node tests/film-full.mjs`: celý film 10× na vnějším i vnitřním displeji, odchod z každé scény, uložený postup.
- `node tests/director.mjs`, `film-frame.mjs`, `film-transitions.mjs`, `film-hard-cut.mjs`, `film-camera.mjs`: režisér, ovládání, prolínání, střihy, kamera.
- `node tests/sound.mjs film`: zvuk filmu na výstupu, ztlumení, pauza, omezení iPhonu.
- `node tests/manta-fish.mjs`: manta neproplouvá rybami, osm náhodných běhů.
- `node tests/big-fish.mjs`: velká ryba na jemném displeji.
