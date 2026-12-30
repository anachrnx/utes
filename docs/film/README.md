# Film storyboard

Storyboard for the film *One day on the reef* (#65), made in #72. **Approved by the owner on 2026-12-29.**

- `shots.json`: every shot with its number, start, length, scene, light, camera, action, subtitle and music. Texts are in English; the subtitles shown in the app, in both languages, are in `data/film-scripts.json`. Shots of the one-minute pilot (#64) also carry `pilot` with second-by-second beats; those times are counted from the start of the pilot.
- The illustrated page `storyboard.html` is not in git (pictures do not belong in `main`). It stays on the owner's computer, in `.noodle/storyboard/` of the checkout the storyboard was made in.

The pictures are real frames from the free camera on branch `spike/free-camera-test`, with fish placed by a throwaway script. They show composition, not gameplay. The two shots above the water are sketches, because that view does not exist yet (#66).

In the last subtitle `{N}` is the age of the player's reef; the plural in both languages has to follow it.

Camera positions use the units of that free camera: target point, azimuth and elevation in radians, distance from the target.

## Decisions

Approved together with the storyboard. They apply in the film only, the reef outside it does not change.

- **Hero:** a smaller female anthias with a white dot near the tail.
- **Manta:** gets its own path over the reef instead of passing beyond its edge. Camera positions of shots 18 to 21 in `shots.json` were made for the old path and need adjusting.
- **Night:** shots 25 to 32 are slightly brighter than the reef's own night, so that the hero can be seen in shelter.

## How the film holds the picture

- **The sky is the same for everyone.** A scene with a numeric `period` runs at `position` (otherwise 50° N, 15° E) on 24 December. The player's place, date or fixed light do not change it. `period: "real"` brings back the player's sky.
- **The reef is drawn from the place of the film camera** (`src/film-picture.js`), not from the grid of the game. A shot may be close, far and from the side. The picture is finished completely before a cut.
- `camera.continues` joins a shot with the previous one into a single move without a stop. It must begin exactly where the previous one ends.
- `filmTitle` and `subtitleFrom`/`subtitleTo` control the large title and the time of the subtitle.
- The actions `position` and `school` with `immediately` move the fish at a cut, and `direction` turns them. `lead` with `smoothly` keeps the given speed. `grazing_event` leads a fish through places where it fits.
- From high above the reef a hole shows in the back wall (around x −8, z −90). The descent therefore comes from the right.
- Whoever is not in the `cast` of a new scene stops doing the tasks of the previous one, and the manta disappears from it.
- Fish larger than the fish canvas (1700 points) are drawn in parts, so they may span the whole picture even on a fine display. Closer than 12 units in front of the camera an animal is not drawn.

## Scenes with visitors

- `host` has its own `track` (the points the manta swims through) and `period` for every shot. `quietly` leaves out the sound of the arrival when it is the same manta after a cut.
- `cleaning` brings a client to the cleaning station. `where` says what the cleaner does: `dance` waits at the station, `side` runs along the side from tail to head, `mouth` swims into the mouth and out again. `immediately` puts the client at the station right at the cut, `yaw` turns it.
- `hideIn` pulls the moray into its hole. Before the first scene it plays in, the moray is not visible in the film at all.
- All fish give way to the manta: `mantaDodge` in `src/manta.js` sends them above or below it before it arrives. A fish led by the script (`filmTarget`) is pushed away only by a real contact, so that it does not disappear from the shot.

## Return to the player's reef

- The last scene has `yourReef: true`. At its start the film reef is exchanged for the player's, so the previous shot ends and its first one begins under white.
- The camera pose `"game"` is the place where the player left the reef before the film. It may be only in a scene with `yourReef`. The last shot stands still in it, so the film turns into the game without a cut.
- `subtitleNoReef` replaces the subtitle for a player whose reef is on day 0.
- The Exit film button and Esc take the same way, only shorter: glitter covers the picture and the reef returns under it.

## Sound

- The film plays even for a player whose reef is muted: music at 75 %, reef at 20 % (`FILM_MUSIC_GAIN`, `FILM_VOICE` in `src/sound.js`). Volumes the player has set apply in the film too. The film does not change the saved settings.
- `music` of a shot is a mood from `MOODS` in `src/director.js`. A new one starts with its first chord right away and the old one fades out under it. The film is silent only where the script says so (`silence`), and then the sea is heard.
- A pause stops the sound and the music goes on after it. The sound button and the `m` key mute the film until the page is closed.
- From the address `#film` the browser may start the sound only after the first tap. For the first 15 seconds the film offers it with the button Turn on sound, later with a crossed-out speaker on the bar.

## Tests

- `node tests/film-full.mjs`: the whole film 10× on the outer and inner display, leaving from every scene, saved progress.
- `node tests/director.mjs`, `film-frame.mjs`, `film-transitions.mjs`, `film-hard-cut.mjs`, `film-camera.mjs`: director, controls, crossfades, cuts, camera.
- `node tests/sound.mjs film`: sound of the film at the output, muting, pause, iPhone restrictions.
- `node tests/manta-fish.mjs`: the manta does not swim through fish, eight random runs.
- `node tests/big-fish.mjs`: a large fish on a fine display.
