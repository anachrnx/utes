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
