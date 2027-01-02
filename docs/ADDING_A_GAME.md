# Adding a game

For now a game is a folder in `src/games/` and is built into the app. A later step of the build order loads the same folders from the server and adds file signatures. Spectating and co-op (sending state, drawing as a spectator) join the interface later still.

## 1. The manifest

`src/games/my-game/manifest.js`. Copy `controller-test/manifest.js` and change the values.

| Field | Meaning |
| --- | --- |
| `id`, `name`, `version`, `description` | Shown in the Games tab; `id` must be unique |
| `cover` | An SVG picture as text |
| `orientation` | `landscape` or `portrait` |
| `maxPlayers` | 1 for solo, 10 at most |
| `controls` | `shooter` or `car`. The app shows that controller by itself |
| `title` | Optional: a picture shown full screen while the game loads |
| `ownBody` | `true` if the player can see his own body: adds the setting *Your view* (`settings.bodyView`: `full` or `gun`) |
| `controlTest` | `true` only on the control tests: lists the game under *Control tests* |
| `samplePlayers` | `true` only on test screens: shows ten made-up players |
| `load` | `() => import('./game.js')`, so the game loads only when opened |

Then add it to the list in `src/games/index.js`.

## 2. The game

`game.js` exports `create(options)` and returns an object with three methods.

`create({ canvas, overlay, haptics, settings, simple, onLeave })`
- `canvas`: draw here. `overlay`: for extra panels above the picture.
- `haptics(kind)`: `tap`, `shot`, `hit` or `blast`.
- `onLeave()`: call it to go back to the games.
- `settings`: read `lookSpeed`, `invertLook`, `autoFire` and `bodyView` every frame.
- `simple`: `true` when this phone needed the simpler look last time, so build that straight away.

`resize(width, height, pixelRatio)` is called at the start, when the screen changes, and when the app adjusts the 3D detail.

`frame(seconds, input, performance)` runs once per frame and returns what the gamepad should show.

`destroy()` frees everything the game made.

`pause()` is optional: stop any sound here.

These are optional too, but a 3D game needs them to start at full speed (helpers are in `src/engine/quality.js`):
- `prepare()`: draw everything once behind the loading text with `warmUp`.
- `measure()`: how long a frame takes, with `timeFrames`. The app measures a phone once per game version and remembers what worked.
- `choosing`: `true` while the game shows a screen of its own before play, such as choosing a soldier. The controller then moves through that screen, and Back leaves the game.
- `lowestScale`: how coarse the picture may get on slow phones (0.65 if left out).
- `simplify()` and the property `simple`: switch to simpler surfaces for slow phones. `lighten()` and `lightest` are one more step down for the slowest.

The app draws the controller, the top bar and the players (small photos, top left) in every game. A game does not draw them; keep the edges free of anything important. All controllers share one layout: what each button does in each kind of game is in `SCHEMES` in `src/gamepad/layout.js`.

### Input from the shooter controller

| Field | Meaning |
| --- | --- |
| `move` | Left stick: `x` right, `y` forward, length 0 to 1, and `sprint` at full push |
| `look` | How far to turn the view since the last frame, from the right stick or swiping |
| `held` | Buttons that are down now |
| `pressed`, `released` | Buttons that changed since the last frame |
| `touches` | Fingers on the screen |

A Bluetooth or USB gamepad gives exactly the same `input` as the touch buttons, so a game needs nothing extra for it. The touch buttons are hidden while it is connected. `input.amount` holds how far a trigger is pulled (`amount.gas` from 0 to 1); it is missing for touch buttons, which count as 1.

Use `pressed` for single actions: it also catches taps shorter than one frame. Button names are in `src/gamepad/layout.js`.

### Input from the car controller

| Field | Meaning |
| --- | --- |
| `steer` | -1 full left to 1 full right, from the left stick or from tilting |
| `turn` | Right stick, `x` and `y` from -1 to 1, for looking around |
| `held` | `gas`, `brake`, `drift`, `boost`, `camera`, `horn`, `reset`, `behind`, `peekLeft`, `peekRight` |
| `pressed`, `released` | As above |
| `tilting` | `true` while the phone steers |

`src/games/car-test/CarBody.js` is a ready-made car: it takes this input.

### What `frame` returns

Both controllers: `signal` (small green text in the top bar), `map`, `active` (buttons to highlight) and `viewers` (a real count, or `null` when not live).

Car: `speed` (km/h), `gear` (`D` or `R`), `boost` (0 to 1), `wheel` (-1 to 1), `lap` and `lapNote` (text at the top). Its `map` has a `road`: `{width, points: [[x, z]]}`.

Shooter: `health` (0 to 100), `ammo`, `magazine` (a full one), `reserve`, `ammoNote` (the small line, such as the calibre), `fireMode`, `aiming`, `hit` (shows the hit marker; play `HitSound` with it), `heading` (degrees from north), `objective` (`{bearing, text}`), `pings` (`[{bearing}]`), `map` (`{x, z, heading, walls, dots}`).

`performance` is `{ fps, scale, elapsed }`; `elapsed` is the real time since the last frame, while `seconds` is never more than 0.05. If `scale` is at its lowest (0.65) and `fps` is still low, switch to simpler surfaces, as the controller test does.
