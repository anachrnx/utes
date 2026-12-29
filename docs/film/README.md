# Film storyboard

Storyboard for the film *One day on the reef* (#65), made in #72. **Not approved yet:** no scene is built before the owner approves it.

- `shots.json`: every shot with its number, start, length, scene, light, camera, action, subtitle and music. Texts are in Czech, because they are shown in the app. Shots of the one-minute pilot (#64) also carry `pilot` with second-by-second beats; those times are counted from the start of the pilot.
- The illustrated page `storyboard.html` is not in git (pictures do not belong in `main`). It stays on the owner's computer, in `.noodle/storyboard/` of the checkout the storyboard was made in.

The pictures are real frames from the free camera on branch `spike/free-camera-test`, with fish placed by a throwaway script. They show composition, not gameplay. The two shots above the water are sketches, because that view does not exist yet (#66).

In the last subtitle `{N}` is the age of the player's reef; the Czech plural (den, dny, dní) has to follow it.

Camera positions use the units of that free camera: target point, azimuth and elevation in radians, distance from the target.
