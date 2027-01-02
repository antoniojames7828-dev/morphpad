# MorphPad: Live Gaming Hub

An Android gaming app that feels like a live-video feed. People watch others play, join them in co-op, and play alone. The full plan is in [CLAUDE.md](CLAUDE.md).

**Now:** the first look of Last Don, the main game: the harbour street in the rain with Apex, the first of ten soldiers, in the Games tab. Home is a feed of full-screen rooms to swipe and Inbox holds notifications and private chats. All people, rooms and chats are samples labelled "Preview": nothing is sent yet, and follows and chats stay on the phone.

## Get the app on a phone

1. Sign in to GitHub in the phone's browser and open **Actions**, then the newest **Build debug APK** run with a green tick.
2. Under **Artifacts**, download `morphpad-debug-apk`.
3. Open the zip in the Files app, tap `morphpad-debug.apk`, and allow the install when Android asks.

Every push builds a new APK. Nothing needs to be installed on a computer.

## The signing key

Android only updates an app when the new version is signed with the same key. MorphPad's key is made once and kept in a GitHub secret, never in this public repository.

1. In a Codespace, run `bash scripts/make-signing-key.sh`. It writes `morphpad-signing-key.txt`, which git ignores.
2. Download that file as a private backup.
3. Save its whole line as the repository secret `MORPHPAD_SIGNING_KEY` (**Settings**, **Secrets and variables**, **Actions**).
4. Delete the file from the Codespace.

The next build uses it. Without the secret, builds use a temporary test key. Changing the key means uninstalling the old app once.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/` | The five tabs, settings and styles |
| `src/games/last-don/` | The main game; its models and textures are made by `art/last-don/` |
| `src/feed/` | The Home feed; the sample rooms are in `previewRooms.js` |
| `src/inbox/` | Notifications and private chats; the samples are in `previewInbox.js` |
| `src/social/` | The sample people, their pictures and the sample players |
| `src/gamepad/` | The shooter and car controllers, Bluetooth and USB gamepads, and the players on screen |
| `src/engine/` | Runs a game full screen, pauses it, and adjusts the 3D detail |
| `src/games/` | The games; for now the two test screens |
| `android/` | The Android project, with our full-screen plugin |
| `server/` | The server: accounts, follows, Inbox and live rooms; not online yet |
| `.github/` | Builds the APK and tries it on a virtual phone |

## Try it on a laptop

Useful for comparing a gamepad connected to the laptop with one connected to the phone. In a Codespace on this branch:

1. Run `npm ci && npm run dev`.
2. Open the address of port 5173 (the *Ports* tab) in Chrome on the laptop.
3. Connect the gamepad to the laptop and press any button on it.

The controller's layout and what each button does are in `src/gamepad/layout.js`. The design to follow is `docs/mockup.jpg`. How a game plugs in: [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md).

## Commands (Codespaces)

Needs Node 24.

```
npm ci          install
npm test        run the tests
npm run dev     open the app in a browser
npm run sync    build and copy into the Android project
```
