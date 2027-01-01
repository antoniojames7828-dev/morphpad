# MorphPad: Live Gaming Hub

An Android gaming app that feels like a live-video feed. People watch others play, join them in co-op, and play alone. The full plan is in [CLAUDE.md](CLAUDE.md).

**Now:** step 2 of the build order. Home is a feed of full-screen rooms to swipe, with chat, Follow, Like, Share and Request to join. The rooms are samples labelled "Preview": there is no server yet, so nothing is sent and follows stay on the phone. The Games tab opens the controller test, a target range in a rain-soaked ruin.

## Get the app on a phone

1. Sign in to GitHub in the phone's browser and open **Actions**, then the newest **Build debug APK** run with a green tick.
2. Under **Artifacts**, download `morphpad-debug-apk`.
3. Open the zip in the Files app, tap `morphpad-debug.apk`, and allow the install when Android asks.

Every push builds a new APK. Nothing needs to be installed on a computer.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/` | The five tabs, settings and styles |
| `src/feed/` | The Home feed; the sample rooms are in `previewRooms.js` |
| `src/gamepad/` | Touch controls, compass, minimap, ammo and health |
| `src/engine/` | Runs a game full screen, pauses it, and adjusts the 3D detail |
| `src/games/` | The games; for now only the controller test |
| `android/` | The Android project, with our full-screen plugin |
| `.github/` | Builds the APK and tries it on a virtual phone |

Button positions are all in `src/gamepad/layout.js`. How a game plugs in: [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md).

## Commands (Codespaces)

Needs Node 24.

```
npm ci          install
npm test        run the tests
npm run dev     open the app in a browser
npm run sync    build and copy into the Android project
```
