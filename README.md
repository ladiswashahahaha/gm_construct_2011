# gm_construct_2011

A story horror fangame that runs in the browser. You join an old sandbox server, and then everyone else is gone.

**Status:** Chapter 1 is playable from start to finish. Chapters 2 to 6 are planned.

**Content warning:** loud scares, flashing light, gun violence, death themes, and a character who repeatedly types "kys" in chat.

## Play it

- Run `python3 -m http.server` in this folder and open http://localhost:8000, or
- run `tools/build-single.sh` to pack everything into one HTML file you can double-click, or
- turn on GitHub Pages for the `main` branch.

You need a desktop browser with a mouse and keyboard. There is no build step.

| Control | Action |
| --- | --- |
| WASD, Shift, Space, Ctrl or C | move, sprint, jump, crouch |
| 1, 2, wheel | crowbar, physgun, switch |
| Left click, right click | grab or swing, freeze a held prop |
| Q, Z | prop menu, undo |
| E + mouse, wheel | rotate or push/pull a held prop |
| Y, Tab, V | chat, player list, noclip (while the server allows it) |

## Code

- `src/story.js`: the Chapter 1 script, from joining to disconnecting
- `src/monster.js`: the thing in the suit
- `src/actors.js`: the other players
- `src/player.js`, `src/weapons.js`, `src/props.js`: movement, tools and physics props
- `src/map.js`: the map and pathfinding
- `src/characters.js`: people, animation and ragdolls
- `src/sound.js`: every sound, generated in code

Add `?test` to the address to stop the game loop and drive it from the console through `window.G`.

## Credits

Unofficial fan project. It is not affiliated with or endorsed by Facepunch, Valve or Two Idiot Germans, and contains no files from Garry's Mod or any Valve game. Inspired by Serverblight by Two Idiot Germans.

- Textures and sky: [Poly Haven](https://polyhaven.com), CC0
- [three.js](https://threejs.org), MIT, and [Rapier](https://rapier.rs), Apache 2.0, in `vendor/`
- Models, map and sounds: made for this project
