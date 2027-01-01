# MorphPad server

Runs on Cloudflare's free plan: accounts, follows, blocks, the Inbox, reports and live rooms. Written and tested, but not online yet, and the app does not use it yet.

| File | What it does |
| --- | --- |
| `src/accounts.js` | Google sign-in, sessions, age check, terms, deleting an account |
| `src/people.js` | Follows, blocks, search, reports and moderation |
| `src/inbox.js` | Notifications and private chats |
| `src/Hub.js` | The live line to each person's open app |
| `src/rooms.js`, `src/Room.js` | Live rooms: chat, likes, and who may join |
| `migrations/` | The database tables |

`npm ci && npm test` runs a local copy of Cloudflare and tries every rule against it.

## Rules the server enforces

- Only people who follow each other can message. It stops at once after an unfollow or a block.
- Only the host accepts, declines, removes or ends. Nobody plays before being accepted, and never more than the game's maximum (10 at most).
- A block ends following both ways, and looks to the other person as if you left.
- People are 16 or over. The birth date is checked and not stored.
- Of a Google account, only its number is stored: no email address.
- Messages are stored readable, not end-to-end encrypted, so that reports can be checked.
- Deleting an account removes its messages, follows, chats and rooms at once. Reports about it are kept.

## Putting it online

Nothing here costs money, and no payment card is needed for the free plan. Never put these values in a file or a chat: they go into GitHub's settings.

1. **Cloudflare:** make a free account. Under *Workers & Pages*, choose a name for your `workers.dev` address. Copy the *Account ID* shown there.
2. **Cloudflare token:** under *My Profile > API Tokens*, create a token from the *Edit Cloudflare Workers* template, and add the permission *Account > D1 > Edit*.
3. **Google sign-in:** in the Google Cloud console, make a project called MorphPad and set up the consent screen. Create two OAuth client IDs: one of type *Web application*, and one of type *Android* with the package name `com.morphpad.gaminghub` and the SHA-1 fingerprint from the *Check the APK* step of the newest APK build.
4. **GitHub:** in this repository, open *Settings > Secrets and variables > Actions*.
   - Secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
   - Variables: `GOOGLE_CLIENT_ID` (the *Web application* one) and `DEPLOY_SERVER` with the value `yes`.
5. Open *Actions > Server* and re-run the newest run. Its last step shows the server's address.

To act on reports, put your own account's id in the variable `ADMIN_IDS`.
