# MorphPad: Live Gaming Hub

## Product
An Android gaming app that feels like a live-video feed: people swipe between live rooms, watch others play, **join them in co-op**, and **follow, like, chat and share**. I will keep building new games and adding them to the app. It will be published on Google Play.

Use our own branding and design. Borrow the familiar live-feed pattern, not TikTok's name, logo or assets.

Act as a principal game engine architect, full-stack engineer and Android developer. **No placeholders, no `// TODO`, no truncated code.** I build in the cloud (GitHub Actions, Codespaces) with no local software.

## Start here
The app shell and gamepad are written: read `README.md` and `docs/ADDING_A_GAME.md`, run `npm ci && npm test`, and build on that code. Do not rewrite it without asking me.

Work in the order under **Build order**, one step at a time. After each step, tell me in plain English what to test on my phone, then wait.

## Design references
- `docs/screens/`: screen designs to follow. Names and numbers in them are examples. The two TV screens are here (see **TV mode**); for other screens follow the written descriptions.
- `docs/brand.png`: logo and app icon.
- `docs/mockup.jpg`: **the design to follow** for the Home live screen (left phone), the controller and the game's top bar (right phone). It says "CloudPlay"; the name is **MorphPad**. Never add its waiting queue, ads or VIP.
- Colors: dark slate `#0F172A`, cyan `#06B6D4`, emerald `#10B981`.

## Main screen (phone, portrait)
- Full-screen vertical feed of live rooms; swipe up or down to change room.
- Top of the feed: `Following` and `For you`. Following shows only the rooms of people you follow.
- Follow the left phone in `docs/mockup.jpg`. Top: MorphPad, host photo, name and `Follow`, viewers, Public. Down the right side: like (double-tap too), comment, share, invite. Bottom left: voice status, `Request to join` above it, and chat above that. Chat lines show a small round photo with the name above the message.
- Voice says "Preview" until voice really works.
- The game fills the whole screen. Chat floats over it, see-through, with no solid panel; older messages fade. Floating like and emoji animations.
- Holding a message opens report, block and (host only) remove.
- Tabs: `Home` (feed), `Games`, `Go Live`, `Inbox`, `Profile`.
- Games switch to full screen (landscape if the game needs it) with touch controls.

## Inbox
Laid out like TikTok's inbox, with our own branding.
- Notifications: followers, likes, join requests, invites and app news.
- Private chats: conversation list, unread counts, chat screen, report and block.
- Only people who follow each other can message. The server must enforce this too, and stop it at once after an unfollow or a block.

## Social features
- Accounts and profiles: gamer tag, avatar, followers, following and a privacy setting; follow and unfollow. Minimum age 16.
- Likes and live chat per room.
- Share a room with the Android share sheet; the link opens that room.
- Games with up to 10 players, with voice and a mic mute button. Each game sets its own maximum. Voice goes through a relay.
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

- Each game is a folder with a manifest (id, name, version, icon, orientation, max players up to 10, the controller it needs) and a JavaScript module with one shared interface: create, frame with input, send state, render as spectator, destroy. This extends the interface in `docs/ADDING_A_GAME.md`; keep that file up to date.
- The app reads a game list from the server, downloads a game on first play, keeps it on the phone and updates it when the version changes. A downloaded game can be played solo offline.
- Only my own games. Load them over HTTPS from my server only, and check each file against a signature before running it.
- A downloaded game gets no more access to the phone than the game interface gives it.
- Adding a game must not require editing the app.
- Stay within Google Play's rules on downloaded code: web content only, and never use a download to change what the app is.

## Controllers
Each game says which controller it needs (`controls` in its manifest) and the app switches by itself. An app that does not know a controller asks the player to update.

### The MorphPad controller (every game, and later the TV and laptop controller)
One layout, as on the right phone in `docs/mockup.jpg`, see-through, with a small word on each button saying what it does: LB, RB, left stick with a cyan ring, d-pad, coloured A B X Y and right stick. Buttons must be easy to reach and work with several fingers at once. The left stick never covers LB, even pushed all the way up. The layout and the words are in `src/gamepad/layout.js`.

| | Shooter | Car |
| --- | --- | --- |
| Left stick | Move; a full push runs | Steer (or tilt the phone, chosen in settings) |
| Right stick | Look | Look around |
| RB / LB | Fire / Aim | Boost / Brake, then reverse |
| A / B | Jump / Crouch | Gas / Drift |
| X / Y | Reload / Swap weapon | Horn / Camera |
| D-pad | Stand, Kneel, Fire mode, Grenade | Reset, look behind, left and right |

- Shooter: dragging off Fire or Aim, or swiping the free area, also looks around. A hit shows a marker and plays a sound. Auto-fire is a setting, off by default.
- Car: sliding from Gas onto Drift or Boost holds both.

### Bluetooth and USB gamepads
- A gamepad connected to the phone plays every game with the same actions as the table above. LT and RT do the same as LB and RB, except that in a car RT is gas, like A; a trigger pulled halfway drives slower. Start pauses, View opens a request to join.
- The touch buttons are hidden while it is connected and come back when it disconnects.
- It also moves through the app: d-pad or stick moves, A chooses, B goes back, LB and RB change tab, the right stick changes room.
- Games never read a gamepad themselves: `src/gamepad/PhysicalPad.js` gives them the same input as the touch controller.
- It must also work for a game shown on TV: connected to the phone, or straight to the laptop. Measure which has less delay.

### Game top bar
As on the right phone: live status, who joined or wants to join, invite, voice and settings (which pauses). A request to join waits in the bar; the host opens it and accepts or declines. It never pops up over the game.

### Players on screen (every game)
- Up to 10 players; each game sets its own maximum.
- Very small, see-through round photos with small names, in two rows of five in the top left, beside LB.
- They never cover the middle, the crosshair or any control, and never block touches. No pop-ups or sounds.
- Names fade after a few seconds. A live ring shows who is speaking, on the phone and on TV, once voice works. The circle turns grey if that player is out.
- The pause menu can hide the rows. Players without a photo show their first letter.

### Shooter display
`docs/gamepad.png` is concept art for the mood; keep the 3D as realistic as performance allows. Compass with objective and ping at the top, minimap beside RB, ammo and health at the bottom in the middle.

## Games at launch
1. **Last Don:** the main game (below). It takes the place of ShatterCast.
2. **Apex Drift: Street Racing:** neon night circuit with drift physics.

Later: Horde Survival Co-Op, Crowd Chaos Party. Controller test and Car test are only control tests, not games.

## Last Don
My original tactical shooter for 1 to 10 players.
- **Place:** a gritty, realistic, rainy Mediterranean harbour.
- **Start:** an 8-second boat or helicopter intro that can be skipped, with radio subtitles.
- **View:** a switch between Full body (your own legs, vest and shadow) and Gun only, in the pause menu and in Profile.
- **Moving:** tactical sprint, crouch-slide, climb and vault.
- **Shooting:** aim down sights, recoil, and dragging the Fire button to aim while firing.
- **World:** cover that breaks; power boxes that black out the lights, and then flashlights.
- **Players:** 1 to 10. Bots fill empty places and leave as people join.
- **Spectators** can send supply drops or rain, within limits the host sets.
- **Only original or legally free art, sounds and names.** `art/last-don/README.md` lists where everything comes from; keep it up to date.

How it is built (keep to this, so it stays fast):
- Models, textures and light are made by the Blender scripts in `art/last-don/`. The lamps and the sky light are baked into one picture, so the phone does not work them out.
- Two kinds of surfaces for the place: full ones, and quick ones for slower phones (`quickSurface`). Every new thing needs both, and the quick one must look good: it is what my phone uses. People use one kind everywhere (`figureMaterial`).
- A soldier is one body on shared bones (`Operator.js`): a detailed one near by, a lighter one far away, in reflections and for the shadow (`shadow.js`). Movement comes from free recordings.
- Walking and bullets use the plain boxes in `src/games/last-don/map.js`.

**First look, second version: written**, waiting for my OK. Nothing more of Last Don until I approve the look. Follow `docs/screens/last-don-title.jpg` (the harbour; also the loading screen, without the logos of other companies) and `docs/screens/last-don-operators.jpg` (the soldiers). Never copy from them: PlayStation buttons, brand logos, coins, the red cross or the skull mask.
- **Harbour:** old town with a clock tower and arches, wet cobbles with depth, string lights, moored boats, jeeps, storm clouds, waves and reflections.
- **Soldiers:** ten to choose from: Apex, Ghost, Doc, Anvil, Shadow, Fuse, Phantom, Vortex, Riptide and Beacon (`operators.js`). Apex is the only one built; the others say "Coming soon". Every soldier has a clear, well-lit face, moves naturally, reacts to a hit, falls and comes back.
- **Full body:** looking down shows your vest, legs and boots moving, and your body throws a shadow. The setting `Your view` switches between Full body and Gun only. Other players see the whole soldier (this needs the server step).
- **Speed:** a steady 45 FPS or more on my phone, never below 30. The game shows the FPS and the lowest of the last ten seconds.

## Later phase: TV mode
The phone pairs with a TV or laptop by 4-digit code or QR code and acts as the controller (`/tv`, `/controller`), with tilt steering and haptics. A gamepad works too, on the phone or straight on the laptop.

Up to 4 players can drop in and play together on one screen. Each uses a phone or a gamepad as controller.

Follow these two pictures. They replace any earlier TV design. They say "CloudPlay"; the name is **MorphPad**.
- `docs/screens/tv-live-game.jpg`: the live game large on the left, with a panel on the right for the host, viewers, voice, `Join co-op squad`, chat, emoji reactions and the message box.
- `docs/screens/tv-games-library.jpg`: the Games Library with large covers, tabs, the connected phone controller at the top, a strip to switch game, and the same panel on the right.
- Leave out Store for now.
- Games that do not exist yet say "Coming soon" and cannot be started.
- Never say "no download needed" unless it is true.
- Names, photos and counts are real, as everywhere else.

## Tech
- Keep these tools: Capacitor, Three.js and Cloudflare. Games run on the device.
- Keep everything free. Ask me before anything that could cost money.
- Capacitor Android app (`com.morphpad.gaminghub`), Three.js with WebGL2.
- Server in `server/`: Cloudflare Workers, Durable Objects and a D1 database, starting on the free plan. It replaces the Node.js server of the first plan. See `server/README.md`.
- Sign-in with Google, so there are no passwords to store.
- Voice will go through a relay (Cloudflare Realtime), not phone to phone.
- Bundle Three.js and Capacitor plugins inside the app.
- Games start at full speed: everything is prepared while loading, and the quality a phone can hold is measured once and remembered.
- 60 FPS target: dynamic resolution (0.65x to 1.0x below 55 FPS; Last Don may go to 0.5x), `InstancedMesh`, object pooling, on-demand game loading.

## Google Play
- Signed release `.aab` (plus a debug `.apk` for testing) built by GitHub Actions; the signing key is permanent and lives only in the GitHub secret `MORPHPAD_SIGNING_KEY`; raise `versionCode` each release.
- Target Android 16 (API level 36) or higher; JDK version as the installed Capacitor requires.
- Before chatting or going live, users accept terms of use. Report and block for users, messages and rooms; chat filter; a way for me to act on reports.
- In-app account deletion, privacy policy, age check at sign-up (16 or over), and only the permissions the app uses (add the microphone ones to the manifest).
- Released app needs a permanent `https` / `wss` server, not Codespaces.
- No payments in the first version.

## Build order
Already built: the app shell, one controller for every game, the Home feed, Inbox, the two control tests, up to 10 players on screen, Bluetooth and USB gamepads, and the server code (tested, not online). Keep all of it.

### Fix and add first
**Written**, waiting for my test on the phone.
1. Minimum age 16 (checked by the server at sign-up).
2. Shooter: no slow first seconds.
3. Shooter: hit marker and sound; an Auto-fire switch, off by default.
4. Car: Gas on A, Boost on RB.
5. Inbox: notification previews use 2 lines.
6. Profile: "Tilt sensitivity" is dimmed unless "Tilt phone" is chosen; the connected controller's name is shown.
7. Controller test and Car test are labelled as control tests.
8. A permanent, private signing key. The build is ready for it; I still have to save the key in GitHub (see `README.md`).

### Now: the first look of Last Don
**Second version written**, waiting for my OK (see **Last Don**).

### Then, in this order
1. Server online: Google sign-in, profiles (gamer tag, avatar, followers, following, privacy setting), follows, likes, chat, Inbox, report and block. Remove all sample data.
2. Loading games from the cloud, proved with one tiny test game.
3. Last Don, single player with bots, in the order of its list above. It starts once I approve the first look.
4. Going live, watching, room links, host approval, up to 10 players, voice chat and a mic mute button.
5. Apex Drift racing.
6. TV mode, following the two pictures in `docs/screens/`, with code or QR pairing and up to 4 players on one screen.
7. Last: prepare for Google Play.

### Rules for every step
- Keep every feature the app already has.
- After each step: a new APK, what to test, what could not be tested, then wait for me.
- Ask before anything costs money.
- Guide me through account setup one screen at a time.
- Never ask me to paste a password or a secret key in the chat.

Test each step before the next. Report measured performance, and say what was not tested on a real phone. Finish with the Codespaces steps, how to install the APK, and a checklist of what I must do in Play Console.
