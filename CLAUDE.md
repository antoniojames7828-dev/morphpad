# MorphPad: Live Gaming Hub

## Product
An Android gaming app that feels like a live-video feed: people swipe between live rooms, watch others play, **join them in co-op**, and **follow, like, chat and share**. I will keep building new games and adding them to the app. It will be published on Google Play.

Use our own branding and design. Borrow the familiar live-feed pattern, not TikTok's name, logo or assets.

Act as a principal game engine architect, full-stack engineer and Android developer. **No placeholders, no `// TODO`, no truncated code.** I build in the cloud (GitHub Actions, Codespaces) with no local software.

## Start here
The app shell and gamepad are written: read `README.md` and `docs/ADDING_A_GAME.md`, run `npm ci && npm test`, and build on that code. Do not rewrite it without asking me.

Work in the order under **Build order**, one step at a time. After each step, tell me in plain English what to test on my phone, then wait.

## Design references
- `docs/screens/`: the screen designs to follow (feed and chat, host control, games, gamepad). Names and numbers in them are examples.
- `docs/brand.png`: logo and app icon.
- `docs/mockup.png`: layout ideas for the TV mode. It says "CloudPlay"; the name is **MorphPad**.
- Colors: dark slate `#0F172A`, cyan `#06B6D4`, emerald `#10B981`.

## Main screen (phone, portrait)
- Full-screen vertical feed of live rooms; swipe up or down to change room.
- Overlay: host name and `Follow`, viewer count, `Like` (double-tap too), `Chat`, `Share`, `Join co-op`.
- The game fills the whole screen. Chat floats over it, see-through, with no solid panel; older messages fade. Floating like and emoji animations.
- Holding a message opens report, block and (host only) remove.
- Tabs: `Home` (feed), `Games`, `Go Live`, `Following`, `Profile`.
- Games switch to full screen (landscape if the game needs it) with touch controls.

## Social features
- Accounts and profiles; follow and unfollow; follower counts.
- Likes and live chat per room.
- Share a room with the Android share sheet; the link opens that room.
- Co-op squads of up to 4 with peer-to-peer voice.
- All counts are real. No fake viewers or demo streamers in the release build.

## Who can join, and solo play
- The host controls the room. The host can invite people, and viewers can ask to join.
- Nobody plays in the host's game until the host accepts them. The host can decline or remove a player at any time.
- The server enforces this, not just the buttons in the app.
- Anyone can play any game alone, without going live and without waiting for other players (with bots where the game needs opponents).

## Watching a live game
Do **not** stream video in the first version. The host's device sends compact game state and each viewer's device draws the game itself. It costs far less than video. The host is authoritative for co-op.

## Adding new games (important)
Games live **in the cloud and run on the phone**. I upload a game to my server and it appears in the app without a Google Play update. No video streaming of games.

- Each game is a folder with a manifest (id, name, version, icon, orientation, max players, controls) and a JavaScript module with one shared interface: create, frame with input, send state, render as spectator, destroy. This extends the interface in `docs/ADDING_A_GAME.md`; keep that file up to date.
- The app reads a game list from the server, downloads a game on first play, keeps it on the phone and updates it when the version changes. A downloaded game can be played solo offline.
- Only my own games. Load them over HTTPS from my server only, and check each file against a signature before running it.
- A downloaded game gets no more access to the phone than the game interface gives it.
- Adding a game must not require editing the app.
- Stay within Google Play's rules on downloaded code: web content only, and never use a download to change what the app is.

## Gamepad (shooter)
Follow `docs/gamepad.png` for layout and mood. It is concept art: match the HUD and controls; keep the 3D as realistic as performance allows.
- Left: movement stick, stand and kneel buttons, squad voice panel with waveforms, live viewer badge.
- Right: fire (largest), aim down sights, crouch, jump, fire mode, reload, grenade, swap weapon.
- Top: compass with objective and ping; minimap top right. Bottom right: ammo and health.
- Drag on the free right side of the screen to look around.

## Games at launch
1. **ShatterCast: Tactical FPS:** rooftop arena; full-body first person; destructible cover; operators Apex, Ghost, Doc, Anvil, Shadow, Fuse, Phantom, Vortex.
2. **Apex Drift: Street Racing:** neon night circuit with drift physics.

Later: Horde Survival Co-Op, Crowd Chaos Party.

## Later phase: TV mode
The phone pairs with a TV or laptop by 4-digit code and acts as the controller (`/tv`, `/controller`), with tilt steering and haptics.

## Tech
- Capacitor Android app (`com.morphpad.gaminghub`), Three.js with WebGL2, Node.js server with `ws`.
- Accounts, follows and reports need a database. Propose one with a free or low-cost tier and tell me its limits.
- Bundle Three.js and Capacitor plugins inside the app.
- 60 FPS target: dynamic resolution (0.65x to 1.0x below 55 FPS), `InstancedMesh`, object pooling, on-demand game loading.

## Google Play
- Signed release `.aab` (plus a debug `.apk` for testing) built by GitHub Actions; keep the signing key in GitHub secrets; raise `versionCode` each release.
- Target Android 16 (API level 36) or higher; JDK version as the installed Capacitor requires.
- Before chatting or going live, users accept terms of use. Report and block for users, messages and rooms; chat filter; a way for me to act on reports.
- In-app account deletion, privacy policy, age check at sign-up, and only the permissions the app uses (add the microphone ones to the manifest).
- Released app needs a permanent `https` / `wss` server, not Codespaces.
- No payments in the first version.

## Build order
1. Android app shell and the gamepad, with a controller test screen. **Done.** Tested on my phone: controls work, about 49-63 FPS in light mode.
2. The Home feed screen: full-screen live rooms to swipe, see-through floating chat, Follow, Like, Share and Request to Join. It uses sample rooms clearly labelled "Preview". **Written.** Wait for my approval before starting step 3.
3. Server and accounts, so follows, likes and chat are real between phones. Remove the preview rooms from the release build. Ask me before anything that costs money.
4. Loading games from the cloud, proved with one tiny test game.
5. ShatterCast solo, delivered that way.
6. Going live and spectating, room links, then co-op and voice with host approval.
7. Racing, using only the game interface.
8. Signed .aab and Play requirements.
9. TV mode.

Test each step before the next. Report measured performance, and say what was not tested on a real phone. Finish with the Codespaces steps, how to install the APK, and a checklist of what I must do in Play Console.
