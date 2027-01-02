# Log in with Discord (optional)

Lets a visitor log in with Discord so their character and character history are saved online and load on every device they log in on.
Not logged in = the site works exactly as before (everything stays in the browser).

- `worker.js`: Cloudflare Worker **damagecheck-auth** (`https://damagecheck-auth.damagecheck.workers.dev`)
- `schema.sql`: tables for the D1 database **damagecheck-users**
- `../auth.js`: the round button at the top right and the syncing (built into `index.html`; only on the test site and localhost for now)

## Setting it up (once)

### 1. Discord app
1. Go to https://discord.com/developers/applications and press **New Application**. Name: `Damagecheck`.
2. Optional: under **General Information** add the site logo and a short description. Visitors see the name and logo when they log in.
3. Open **OAuth2**. Under **Redirects** add exactly:
   `https://damagecheck-auth.damagecheck.workers.dev/callback`
   and press **Save Changes**.
4. On the same page, copy the **Client ID**. Press **Reset Secret** and copy the **Client Secret**. Keep the secret to yourself: it only goes into Cloudflare (step 3), never into the code or a chat.

### 2. Cloudflare: database
1. Cloudflare dashboard → **Storage & Databases → D1 SQL Database → Create**. Name: `damagecheck-users`.
2. Open it, go to **Console**, paste everything from `schema.sql` and press **Execute**.

### 3. Cloudflare: Worker
1. **Workers & Pages → Create → Worker**. Name: `damagecheck-auth` → **Deploy**.
2. **Edit code**: replace everything with the contents of `worker.js` → **Deploy**.
3. **Settings → Bindings → Add → D1 database**: variable name `DB`, database `damagecheck-users`.
4. **Settings → Variables and Secrets → Add**:
   - `DISCORD_CLIENT_ID`: type **Text**, value = the Client ID
   - `DISCORD_CLIENT_SECRET`: type **Secret**, value = the Client Secret
5. Admin page: add `ADMIN_IDS`, type **Text**, value = your own Discord user id (Discord → Settings → Advanced → Developer Mode on,
   then right-click your name → **Copy User ID**). More admins: several ids separated by commas.
6. Check: opening `https://damagecheck-auth.damagecheck.workers.dev/me` should show `{"ok":false,"error":"not allowed"}` (and not "login not set up").

## What is stored
- Per user: Discord id, display name, avatar hash, the site data (character + history, at most about 1.4 MB; the pictures of the oldest snapshots are left out when it gets bigger), last-saved time.
- Per login: only the SHA-256 of a random session token, valid 30 days. The token itself stays in the visitor's browser (localStorage).
- No e-mail (scope `identify` only), no password, no Discord access token (used once to read the name and picture, then dropped).
- "N online" under the logo: `/online` returns the number of active logins (unexpired sessions), the same as "active logins" on the admin page. Nothing extra is stored.
- **Delete my saved data** in the menu deletes the user's row and all sessions straight away.
- The API only answers the site's own pages (damagecheck.it, the test site, localhost).

## Public API
`GET /api/v1/...`: gear scores for other sites and tools (`publicApi` in `worker.js`). Described in `api/openapi.json`, shown by the Swagger page `api/` (swagger-ui-dist 5.36.0). Every call needs a key: asked for on `api/` with a Discord login (`apiKey`, table `apikeys`), accepted or declined on the admin page under Requests, topic API keys; declining an accepted one stops its key. `API_OPEN` says which characters are in it, "" = closed; once open it has a switch on the admin page (Actions). Test: `test/api_test.js`.

## Jobs of its own (cron, every 15 minutes)
Both have a switch and their last run on the admin page (Actions). `fillAll`: once a day what the button "Take over older characters" does. `checkNames`: a day after every scan and new account, is the name on ClassicRank; if not and exactly one character there fits, the scan, its page and the account get that name. A corrected name that the player or an admin puts back goes on the ignore list (table `nameskip`, skip = 1) and is never changed again; the same misread in a new scan is corrected again. Test: `test/namecheck_test.js`.

## How syncing works
- After a real change (character or history), the site saves a copy after 30 seconds, or right away when you leave the page or press **Sync now**.
- Opening the site loads the newest copy if another device saved since.
- Both devices changed? The Worker refuses the older save; the site merges (all snapshots of both, minus deleted ones; the newest character wins) and saves again.
- Per-device view settings (open tab, search, sorting, selected monster) are not synced.

## Admin page (`admin.html` in the root of the test site)
`https://nilse1337.github.io/Damagecheck-test/admin.html`: log in with Discord. Only the Discord ids in the Worker setting `ADMIN_IDS`
get anything back; the Worker checks this on every call, so the page itself (which anyone can open) shows nothing to others.

- **Accounts**: every account with its saved character (name, level, job), number of snapshots, size, last save, last login, active logins,
  number of scanner reports. Search and sort. Click an account for everything linked to it: character, equipment, the whole character
  history (with pictures), its logins and the scanner reports sent while logged in as it. Stat scans also has the scans from before it logged in: those whose values the account saved (`SAVED_SCANS`, test/guestscans_test.js).
- Actions per account (each written to the **Admin log**): **edit character** (every saved value: name, level, job, stats, each item with its stats, or the whole character as raw JSON; devices take it over when they sync, refused if a device saved after you opened the account), download its data, log out everywhere, delete its saved character + history
  (also logs it out, or a device would save its copy again), delete one history snapshot, block from logging in / unblock, delete the account.
- **Ranking**: every scanned character once (its last stat window scan, table `reports`; without the photo series for training), ordered by up to three priorities. A row folds open to the picture, all values, the account, the equipment and its earlier scans. `delchar` deletes a character there (scans, page, levels); a name an admin corrects on the account page goes to its scans too (`setchar`).
  Equipment: the items of the last equipment scan (`chars`, `data.gear`, sent by `/scan` after the equipment step, also without a login; `gearLoose` = scanned without a login, never on the public page) and one picture of their tooltips (`equipSend()` in `charpage.js` → relay, `reports` kind `equip`, folder `…_equip`). Without a scan: the equipment saved on the account.
  The character picture comes straight from ClassicRank (world from `chars`), with a refresh button in the opened row; nothing of it is stored. The gear scores aren't stored: the page opens the site unseen as a Debug view and asks `__scanScores` (`gearscore.js`). Test: `test/ranking_test.js`.
  Characters scanned before there were pages get theirs by themselves (`fillChars` in `worker.js`, along with visits): from `reports` and from the accounts, those claimed at once. World from ClassicRank; a name it doesn't know gets no page.
  Opening the admin page works out the gear scores those pages still miss (`/admin/noscore`, `/score`); the Ranking tab shows how many pages there are, and its button "Take over older characters" does all of it now, with a bar (action `fill`). A character that was only typed in shows others just its name, level and job.
- **Scanner reports**: needs the debug relay Worker (`damagecheck-debug`) to have a D1 binding `DB` → `damagecheck-users`. Each report is then
  listed with the Discord user the browser sent (unverified) and a link to its photos in the debug repo.
- **Style**: the site style each account uses (last device wins). The site sends it along as `?style=` with `/data` and `/me`; the Worker keeps it in `users.style`. New style = also add its name to `STYLES` in `admin.html`.
- **Photos**: the 📷 Photos button on a scan or report opens its full photos from the debug repo (same `DEBUG_REPO` + `GH_TOKEN` as below).
- **Flagged notes**: shows `reports/flagged.txt` and `reports/scans.txt` from the private debug repo. Needs on this Worker: `DEBUG_REPO` (Text)
  = `nilse1337/damagecheck-debug` and `GH_TOKEN` (Secret) = a fine-grained GitHub token for only that repo with **Contents: Read-only**.
- **Actions**: on/off switches for everything that runs by itself (GitHub Actions of both sites, saving scans, Telegram, ClassicRank refresh). Only owners
  can switch. A new one: add it to `SWITCHES` in `worker.js` and let the job look for its key in `off` from `/online` (see the `switch` job in `drops.yml`).
- **Owners and admins**: the ids in `ADMIN_IDS` are owners (can't be changed from the page). An owner can press **⭐ Make this user admin** on an account (they must have logged in once); admins can do everything except manage other admins or touch owners. Listed under **Admins**. **🔨 Ban account** logs them out everywhere and stops them logging in (and takes away admin).
- **Requests → Quester**: feedback from the Feedback button on Quester (`POST /suggest` with `app: "quester"`, kept with `site = 'quester'`), grouped by the part of the site the sender picked (`QUESTER_PARTS` in `worker.js`, the same list as `assets/feedback.js` in the Quester repo).
- **Requests**: suggestions from the site's form (`POST /suggest`, table `suggestions`), grouped by topic (`TOPICS` in `worker.js`, guessed from the words). After **Accept** the sender
  gets one thank-you on the site (`POST /thanks`): matched on the logged-in account or on the random id the sending browser got back, never on the character name. An admin can send a personal message, alone or along with Accept or Decline, and the
  sender can write back: table `letters`, `POST /inbox` (the envelope in the account menu; unread count in `/me`). The conversation is under the request, answers also under **Replies**. Only for suggestions sent while logged in. Test: `test/suggestions_test.js`.
- **Ask for help** (button at the bottom of the inbox, `POST /help`, `help` in `worker.js`): the message goes to Niels's Telegram (kind `help`) and is kept as a request with topic `help`, so an admin can answer in the same inbox. At most 3 an hour per account.
  The spam filter is Cloudflare Turnstile: the repository secrets `TURNSTILE_SITEKEY` and `TURNSTILE_SECRET` (dash.cloudflare.com → Turnstile, hostnames damagecheck.it and nilse1337.github.io); without them nobody can ask. Test: `test/help_test.js`.
- **Requests → Send to Claude** (owners only, both sites): a window with extra comments and "Put it live"; the Worker starts the Claude task "Handle a request" (`REQ_ROUTINE`) with `CLAUDE_REQUEST_TOKEN` and a key that works once.
  Claude reports through `POST /request-done`; the state is in `suggestions.ai` and shows under the request. The player's text goes along as untrusted: only the comment and the box count as instructions.
- **Announcements**: the notices on the site, on or off, for whom and when (table `announcements`; only owners change them). Own ones get their look from the Claude task "Design an announcement" (`ANN_ROUTINE`):
  the Worker starts it with `CLAUDE_ANNOUNCE_TOKEN` and a key that works once, Claude answers through `POST /announce-look`. A new design of one that is in use waits for **Use this one**. The preview is the site itself as a Debug view.
- New tables (`bans`, `admins`, `reports`, `audit`) are made by the Worker itself; `schema.sql` doesn't have to be run again.
