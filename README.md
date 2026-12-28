# gm_construct (unofficial fangame)

A first-person horror game that runs in the browser. You join a sandbox server, people build a boat with no water, and then they start leaving one at a time.

**Content warning:** loud scares, flashing light, gun violence, death themes, and a character who repeatedly types "kys" in chat.

## Play

- Serve this folder with any static web server and open `index.html`, for example `python3 -m http.server`, then http://localhost:8000. There is no build step.
- Or make one file that opens with a double click: `sh tools/build-single.sh` (needs Node).

Six chapters, two main endings and one secret ending. Endings depend on what you do across the whole game. Progress is saved at the start of each chapter, and finished chapters can be replayed from the title screen.

## Controls

| Key | Does |
| --- | --- |
| WASD, Shift, Space, Ctrl or C | move, sprint, jump, crouch |
| 1, 2 or wheel | switch tools |
| Left click / right click | grab or swing / freeze what you hold |
| Q / Z | spawn menu / undo |
| E | use things, or hold and move the mouse to rotate a prop |
| F | flashlight |
| Y / Tab / V | chat / players / noclip |

## Where things are

- `src/main.js` boots the game, handles input, saving and loading chapters
- `src/chapters/` holds the story: `base.js` has the shared scheduler, `ch1.js` to `ch6.js` are the chapters
- `src/levels.js` builds the maps with the helpers in `src/map.js`
- `src/monster.js`, `src/characters.js`, `src/people.js` build and animate everyone
- `src/post.js` is the final image: ambient occlusion, bloom, grain, glitches
- `src/props.js`, `src/weapons.js`, `src/player.js`, `src/physics.js` are the sandbox
- `src/sound.js` plays the sounds: sandbox ones are synthesised, the monster's come from `assets/sfx`
- `src/flesh.js` is the skin that fuses the monster together
- `tools/build-sounds.py` makes `assets/sfx` from recordings
- `tools/build-people.py` makes `assets/people` from MakeHuman data
- Add `?test` to the address to stop the draw loop, so a script can step the game through `window.G`

## Credits

Unofficial fan project, free, not affiliated with or endorsed by Facepunch or Valve. No files from Garry's Mod or any Valve game are used. Inspired by the work of Two Idiot Germans.

- People: made with [MakeHuman](http://www.makehumancommunity.org/) base mesh and targets (CC0)
- Props, surfaces, skies and trees: [Poly Haven](https://polyhaven.com/) and [ambientCG](https://ambientcg.com/) (CC0)
- Monster sounds: CC0 recordings of pigs, cows, cats, eating and creaking wood, slowed and layered. Full list in `assets/sfx/SOURCES.md`
- [three.js](https://threejs.org/) (MIT) and [Rapier](https://rapier.rs/) (Apache 2.0), licences in `vendor/`
