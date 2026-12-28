# Source files of damagecheck.it

These are the readable source files. The sites (damagecheck.it and this test site) only serve the built, minified `index.html`.

## Rebuilding (in a new Claude workspace)

```bash
git clone https://github.com/nilse1337/damagecheck-test /home/claude/damagecheck-test
git clone https://github.com/nilse1337/Mob-Filer /home/claude/mob-filer
mkdir -p /home/claude/work /home/claude/acc-sim
cp -r /home/claude/damagecheck-test/src/. /home/claude/work/
cp -r /home/claude/damagecheck-test/ocr /home/claude/work/ocr      # Tesseract worker, mscw model, phone scanner
cp /home/claude/damagecheck-test/src/deploy/*.sh /home/claude/ && chmod +x /home/claude/*.sh
npm i --prefix /opt/npm-tools esbuild
cd /home/claude/work && python3 build.py          # writes /home/claude/acc-sim/index.html
```

`build.py` and `minify.js` use absolute paths under `/home/claude` (see above). `minify.js` looks for esbuild in `/opt/npm-tools/node_modules`.

## Files

| File | What |
|---|---|
| `page2.html` | the page itself: layout, CSS, main script |
| `logic.js` | accuracy, damage and kill math |
| `logic.js` `killOdds` | the chance to kill in n hits, worked out exactly (not simulated), so more damage never needs more hits; `hitsFor(d, 0.85)` = the hits to kill the site counts on, `hitsFor(d, 0.99)` = the "worst" in the damage window; test: `test/killodds_test.js` |
| `gear.js`, `sets.js`, `stars.js`, `scrolls.json` | equipment, sets, throwing stars and arrows, scrolls |
| `crprog.js` | level graph on the Your progress tile: own saves + ClassicRank (`S.crLv`): level now from their public API, every earlier level through `/levels` in `auth/worker.js` (secret `CLASSICRANK_KEY`, put on the Worker by the "Deploy workers" Action). Also `crDaily()`: once a day level, job, fame and picture of every saved character (public API, 20 names a request); test: `test/cr_daily.js`. And `mctTick()`: level and EXP of the character you track on Maple Classic Tracker, and when you do not track, what it knows by name (shown only, never saved), through `/tracker` in `auth/worker.js` (secret `MCT_KEY`); test: `test/tracker_test.js` |
| `quests.js` | Next quests tile: the next level with new quests, from `quests.json`, made by `../scripts/fetch_quests.py` in the drops Action (format at the top of the file; test: `test/quests_test.js`) |
| `droplist.js` | the Drop list and map list (the titles Monsters / Maps / Drops switch the lists), the item window and the map window, and how the monster, item and map windows open next to each other (`WINS`); and the framed Recent maps on top of the map list (`mapsOpened`): the three maps you opened last, kept in this browser, folds from its title (`S.rcShut`, per device; test: `test/recentmaps_test.js`); `searchState`, `listEmpty`, `listBusy` = the search field and list while loading or without a result; `statList` = the Stats column; `icCols`, `icGrid`, `icMenu` = its columns: lines to drag, the + with properties (`S.dlCols`, `S.dlW`, per device); tests: `test/droplist_test.js`, `test/searchstate_test.js`, `test/itemcols_test.js` |
| `droplist.js` `COL_W`, `colLine` | the lines between the titles of Monsters, Maps and Items: drag to change the width, double-click = back; the widths are kept per list and per device in `S.dlW`; a new column needs its widths there (Items: `icW`); tests: `test/listcols_test.js`, `test/itemcols_test.js` |
| `itemstats.js` | stats of equips that `items.json` lacks (defence, HP, MP, evasion ...), only shown, not used by the scanner; made by `../scripts/build_item_stats.py` from maplestory.io (MCW 3.1), run it again after adding equips |
| `gametip.js` | the game's own item tooltip on the pictures in Most useful upgrades (hover; phones: press and hold), with the stats once the suggested scrolls worked. Pixel letters, sizes and colours come from real screenshots; test: `test/gametip_test.js` |
| `share.js` | the address bar follows the Monsters page: list, search, filters and open windows (`#maps/map-010001010/mob-7?q=…`), and opens the same again; test: `test/share_test.js` |
| `gearscore.js` | the gear score under the EXP bar (formula, monsters and job factors at the top of the file); `test/gearscore_ref.js` works out the job factors and checks that the score rises every level |
| `guild.js` | guild tiles (Your guild, You in your guild, Guild mates near you, Guilds you can join, Rival guilds by gear score through `/rivals`) and the guild strip on the character block, from 86Hub (then ClassicRank) through `/guild` in `auth/worker.js`; test: `test/guild_test.js` |
| `friends.js` | the Your friends tile: sort, add someone from Damagecheck (`/chars?q=`), and the window that reads the in-game buddy list from the shared screen or at most 4 screenshots (`buddies` in `ocr.js`) and shows levels over time; saved in `S.friends`; test: `test/friends_test.js` |
| `page2.html` `TOURS` | the two tours behind the ? at the top: short (the four tabs, also by itself on the first visit) and full (every part); change the texts here when a part of the site changes; test: `test/tour_test.js` |
| `page2.html` `TILE_ASK` | the three "What do you want to do?" tiles a new visitor starts with (no character and no saved row), three choices each; a pick turns that place into the tile. The answers are the saved tile layout (`S.tilePref`) Reset tiles goes back to, until Reset in Settings; test: `test/tileask_test.js` |
| `page2.html` `mapTile`, `mapList`, `droplist.js` `mapRank` | the tiles Best EXP per map and Best mesos per map and their top 5: maps where at least half of the spawns are monsters you always hit and kill in 10 hits or less, ranked by what players get there per hour (`exprates.json`); test: `test/maptiles_test.js` |
| `shothelp.js` | the ? on every window that takes a screenshot (`data-shot`): how to make one with Windows+Shift+S, per kind of window; a new window that takes a screenshot gets the same button; test: `test/shothelp_test.js` |
| `shothelp.js` `scanTut`, `page2.html` `statShut` | the explanation before the first stat window scan (right and wrong, once per browser, again behind the ?), and refusing a stat window whose right half is closed (DETAIL not clicked); test: `test/statshut_test.js` (needs a damagecheck-debug clone) |
| `../fonts/` | Nunito, Fredoka, Press Start 2P, Chakra Petch and Russo One (latin, OFL), used by `page2.html` and `style2.js`; goes along to the live site |
| `tess.js`, `tipocr.js`, `ocr.js`, `charinfo.js` | desktop scanner (Tesseract) and the stat, tooltip and CHARACTER INFO readers. On a shared screen `tipByLine` (`gear.js`) finds the item tooltip by its white line and orange dots; test: `test/tooltip_test.js` |
| `gear.js` `pipOpen`, `pipSay` | the scan notice on top of the game while scanning gear on a PC: a small always-on-top window (Document Picture-in-Picture; opens only in a click, where a browser lacks it the notice in the corner stays the only one). An item is only certain, and then never read again, when both readers give the same numbers (`tipSure`). Stopping the share while updating the gear leaves the window with what was read (`IMPW.held`), and Looks good there stops the share by itself; test: `test/scanpop_test.js` |
| `paddle.js`, `mobile.js` | phone scanner (PaddleOCR via ONNX Runtime Web) |
| `sync.js`, `qr.js` | phone ↔ computer link |
| `frames.js` | borders around the character block: own pixel art drawn from shapes, and ten made of the game's own pictures (`borders/`, scripts/build_borders.py) (`FRAMES`), one to choose per 7 achievements in the medals window |
| `medals.js` | medals: achievements with up to four ranks (`MEDALS`), the five places next to the character, the medals window with the invite link, the pop-ups; merged over devices and invites counted by `/medals` in `auth/worker.js`; tests: `test/medals_test.js`, `test/borderfly_test.js` (the notice of a new border flies to the All borders button) |
| `style2.js` | the style picker on the left edge and the backgrounds; the Christmas style (button 7) and the lights come by themselves every 1 December and stop on 1 January, 10:00 on the visitor's own clock (`xmasOn`); test: `test/xmasend_test.js` |
| `../admin.html` `openSec`, `drawMedals` | account page in the admin: buttons that open one part at a time, and the achievements (to change) and borders (to unlock, and to see which one is worn) of an account. What an admin gives or takes is kept in `medals.fix` (Worker), apart from what the player earned; a new medal or border also goes in its lists `MEDALS` / `BORDERS`; test: `test/adminunlock_test.js` |
| `announce.js` | notices made on the admin page (Announcements): for whom, when, how often; the look (html + css by Claude) stands in a frame without scripts. `annOwn(key)` = is a notice the site makes itself on for this visitor (`ANN_OWN` in `auth/worker.js`, `OWN` in `../admin.html`): a new kind of notice asks this too. `__annPreview` = the preview on the admin page; test: `test/announce_test.js` |
| `charpage.js` | character pages (`#char/<world>/<name>`) and My Profile (`#profile`): sends every stat window scan to `/scan` in `auth/worker.js`, where a scan while logged in claims the character; `CHARS_PUBLIC` there decides if everyone may see them; test: `test/charpage_test.js` |
| `logic.js` `POTIONS`, `PARTY_BUFFS`, `OWN_BUFFS` | the Potions & Buffs window: values from the game's own texts (maplestory.io, MCW 3.1), a new potion only when a drop, a quest reward or a sale on Cozy Markets confirms it, and it also needs its picture (`POT_ICON` in `page2.html`, `BUFF_SKILLS` in `../scripts/build_icons.py`); test: `test/potions_test.js` |
| `page2.html` `impBuffList` | the buffs in the window after a stat window scan (Buffs active?): under Skill buff every party buff for every job, then the job's own (`ownBuffs` in `logic.js`); level, attack, magic and accuracy are what gets saved, so a buff that changes none of those only has a text; test: `test/partybuffs_test.js` |
| `page2.html` `foldBtn`, `foldEnd`, `foldUp` | the double arrow "Close" at the bottom of every window that folds out: add `foldEnd("css name of its bar", "what")` as the last child of the box and it folds up with an animation; also the dots that divide the width of the boxes next to each other (`boxWidths`, `S.edW`, per device) and the three buttons under the character (`edShow`), whose window is joined to its button by the same line as a tile and its list (`ttDraw`); test: `test/foldwin_test.js` |
| `page2.html` `edLid`, `edShow` | the three buttons under the character: only their tops show (`.edbox.shut`) until one is picked, and the window each button opens; test: `test/foldwin_test.js` |
| `page2.html` `cbSel` | a click on the character block, then Ctrl+V with the stat window updates only the stats (same scan as the box on the Time to level up tile, `lvScanFile`); test: `test/charpaste_test.js` |
| `auth/worker.js` `scanFault` | does a scan count: checks level, stats, attack, magic and accuracy against what ability points, the best items with perfect Chaos scrolls and buffs can give, plus a quarter + 15; in doubt it counts (`GEAR_TOP`, from `test/scan_limits.py`). A scan that can't be right (`chars.fault`) is on no page, ranking or partner data; the admin page shows a red triangle and can correct it (`reports.fix`). The level for others is always the scanned one (`chars.lvby`, `lvScanned` in `page2.html`); tests: `test/scanfault_test.js`, `test/scanlevel_test.js` |
| `auth/worker.js` `hubPower` | sends the gear score of a claimed character to 86Hub after a scan; OFF until `HUB_POWER` there is true (that also shows the notes for players, class `hubnote`); test: `test/hubpower_test.js` |
| `auth.js`, `auth/` | optional Log in with Discord + online saving of character and history (Worker, D1 schema, setup in `auth/README.md`) |
| `../admin.html` | admin page (accounts, what is linked to them, scanner reports, flagged notes, blocking). Readable, not built; lives in the repo root. Only Discord ids in the Worker's `ADMIN_IDS` get data |
| `../admin.html` → `page2.html` (top) | Debug view: "View site as new user" opens the site as a new visitor in a new tab. That tab uses `sessionStorage` in place of `localStorage` (`window.__newUser`), so nothing of your own is read or changed; logging in and visitor counting are off there. Test: `test/newuser_test.js` |
| `pages.js` | the pages search engines read: `monster/`, `item/` and `map/` (a list and one page each), `pages.css` and `sitemap.xml`, written by `build.py`; pictures `../mobs/pic/` from `../scripts/build_mob_sprites.py --pics`. They go along with every `index.html`. Test: `test/pages_test.js` |
| `icons.js`, `../icons/` | item pictures, `icons/<item id>.png`, fetched by `../scripts/build_icons.py` from maplestory.io (MCW = Classic World). Run it again after adding items; one that is missing is shown straight from maplestory.io. `icons/` goes along to the live site; test: `test/icons_test.js` |
| `items.json`, `extra_items.txt` | items (extra format: `name\|sub\|lv\|job\|slots\|spd\|code\|req`, separated by `;`) |
| `build.py`, `minify.js` | build |
| `../scripts/fetch_drops.py`, `../.github/workflows/drops.yml` | confirmed monster drops from MeowDB (`/msclassic/api/drops?monsterId=`, kept when voted up) into `drops.json`, once a day here and 4× a day on the live site by a GitHub Action, one request per 10 seconds (NiaDB's rules); the site only uses them for what `mctdrops.json` misses, and for the ids, pictures and types |
| `../scripts/fetch_exprates.py`, `../.github/workflows/exprates.yml` | EXP per hour per map from Maple Classic Tracker (secret `MCT_KEY`) into `exprates.json`, once a day; the Top 5 lists show it with the credit link their rules ask for |
| `../scripts/fetch_mctdrops.py` | same Action and key: what each monster drops according to Maple Classic Tracker into `mctdrops.json`. This comes first, MeowDB fills in what is missing (`dropMerge` in `mapspawns.js`). Their API has no item stats or pictures |
| `../scripts/build_mob_sprites.py`, `../mobs/` | monster animations: idle + death of every monster from maplestory.io (GMS; its 12 own monsters from MCW, Classic World itself) in one sheet `mobs/sprites.webp` + `mobs/sprites.json` (`mobs/missing.txt` = monsters it couldn't find). Run it again after adding monsters; `mobSpr*` in `mapspawns.js` plays them |
| `../scripts/build_maps.py`, `../maps/` | large map pictures for the map window (`maps/<id>.webp`), small ones for the map list (`maps/small/`; `maps/mark/` = the game's own map icons, from `api/MCW/3.1/map/<id>/icon`) the NPCs of every map, towns and shops too (`MAP_NPCS`, `NPC_MAPS` in `spawns.js`, pictures in `maps/npc/`), the portals between maps (`MAP_LINKS`), and missing spawn spots in `spawns.js`, from maplestory.io's Classic World data (region MCW). Run it again after adding maps |
| `deploy/` | `deploy_test.sh` (test site) and `golive.sh` (live site): the branch `live` holds the sources damagecheck.it runs, one commit per test PR; `golive.sh` without anything lists the PRs that are not live, `golive.sh 302 319` puts those on it, builds and copies the result to Mob-Filer |
| `train/` | scripts for training the `mscw` Tesseract model (without the training data) |
| `train/namefont/` | the PC stat window's name font (Arial 12 px, no smoothing) for the name reader in `ocr.js`; test: `test/eval_names.js` |
| `paddle-prep/` | script for preparing the PaddleOCR model |

## Rules
- `build.py` also writes `scan.js` (`ocr.js`, `tipocr.js`, `glyph.js`), loaded after the page. It goes along with every `index.html`, to the test site and the live site.
- No `html:has()` / `body:has()` and no `[style]` inside `:has()` in the CSS for things that change often: every change then restyles the whole page (each frame of a monster animation did). Use a class or `html[data-win~="…"]` (open windows).
- Changes go to the test site first. They go to main only when Niels asks for it.
- No API keys and no e-mail address in the code. The Cozy key lives only in the GitHub Actions secret `COZY_KEY`, the Maple Classic Tracker key only in `MCT_KEY`.
- The Random tile (`k:"rnd"`) picks from `TILE_KINDS` + `GTILE_KINDS` by itself, so a tile left out there is never shown; test: `test/random_tile.js`.
- Scanning from the PC with your phone (QR code) and the debug camera stay off on main (`phoneScanOn()`); the phone's own camera scan is on everywhere as beta (`liveScanOn`, `betaCard`, explained first by `camTut` in `shothelp.js`; test: `test/phonescan_test.js`). Also off: the Next quests tile (`QUESTS_ON` in `quests.js`). Both look at the address, so the live site gets the same build as the test site.
