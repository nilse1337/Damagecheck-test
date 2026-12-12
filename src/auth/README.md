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
5. Check: opening `https://damagecheck-auth.damagecheck.workers.dev/me` should show `{"ok":false,"error":"not allowed"}` (and not "login not set up").

## What is stored
- Per user: Discord id, display name, avatar hash, the site data (character + history, at most about 1.4 MB; the pictures of the oldest snapshots are left out when it gets bigger), last-saved time.
- Per login: only the SHA-256 of a random session token, valid 30 days. The token itself stays in the visitor's browser (localStorage).
- No e-mail (scope `identify` only), no password, no Discord access token (used once to read the name and picture, then dropped).
- **Delete my saved data** in the menu deletes the user's row and all sessions straight away.
- The API only answers the site's own pages (damagecheck.it, the test site, localhost).

## How syncing works
- After a real change (character or history), the site saves a copy after 30 seconds, or right away when you leave the page or press **Sync now**.
- Opening the site loads the newest copy if another device saved since.
- Both devices changed? The Worker refuses the older save; the site merges (all snapshots of both, minus deleted ones; the newest character wins) and saves again.
- Per-device view settings (open tab, search, sorting, selected monster) are not synced.
