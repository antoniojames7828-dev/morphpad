# Adding a game

For now a game is a folder in `src/games/` and is built into the app. A later step of the build order loads the same folders from the server and adds file signatures. Spectating and co-op (sending state, drawing as a spectator) join the interface later still.

## 1. The manifest

`src/games/my-game/manifest.js`. Copy `controller-test/manifest.js` and change the values.

| Field | Meaning |
| --- | --- |
| `id`, `name`, `version`, `description` | Shown in the Games tab; `id` must be unique |
| `cover` | An SVG picture as text |
| `orientation` | `landscape` or `portrait` |
| `maxPlayers` | 1 for solo |
| `controls` | `shooter`, the only gamepad layout so far |
| `load` | `() => import('./game.js')`, so the game loads only when opened |

Then add it to the list in `src/games/index.js`.

## 2. The game

`game.js` exports `create(options)` and returns an object with three methods.

`create({ canvas, overlay, haptics, settings })`
- `canvas`: draw here. `overlay`: for extra panels above the picture.
- `haptics(kind)`: `tap`, `shot`, `hit` or `blast`.
- `settings`: read `lookSpeed` and `invertLook` every frame.

`resize(width, height, pixelRatio)` is called at the start, when the screen changes, and when the app adjusts the 3D detail.

`frame(seconds, input, performance)` runs once per frame and returns what the gamepad should show.

`destroy()` frees everything the game made.

### Input

| Field | Meaning |
| --- | --- |
| `move` | `x` right, `y` forward, length 0 to 1, and `sprint` |
| `look` | Pixels the looking finger moved since the last frame |
| `held` | Buttons that are down now |
| `pressed`, `released` | Buttons that changed since the last frame |
| `touches` | Fingers on the screen |

Use `pressed` for single actions: it also catches taps shorter than one frame. Button names are in `src/gamepad/layout.js`.

### What `frame` returns

`health` (0 to 100), `ammo`, `magazine` (a full one), `reserve`, `ammoNote` (the small line, such as the calibre), `fireMode`, `active` (buttons to highlight), `aiming`, `hit`, `heading` (degrees from north), `objective` (`{bearing, text}`), `pings` (`[{bearing}]`), `signal` (the green text by the compass), `map` (`{x, z, heading, walls, dots}`), `squad` (`[{id, name, note, level}]`), `micNote` and `viewers` (a real count, or `null` when not live).

`performance` is `{ fps, scale, elapsed }`; `elapsed` is the real time since the last frame, while `seconds` is never more than 0.05. If `scale` is at its lowest (0.65) and `fps` is still low, switch to simpler surfaces, as the controller test does.
