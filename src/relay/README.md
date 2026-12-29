# Scan-debug relay

`worker.js` is a Cloudflare Worker. After every scan on the test site (and when 🐞 Debug is pressed) the page posts the
scan to it; it saves only the picture(s) in a private GitHub repo as `reports/<YYYY-MM-DD>_<HH-MM-SS>_<character>/photo-N.png|jpg`
(Dutch time; item feedback gets `_<slot>` at the end). It no longer starts a scheduled task.

Settings of the Worker (Settings → Variables and secrets):

| Name | Type | What |
|---|---|---|
| `REPO` | text | `nilse1337/damagecheck-debug` |
| `GH_TOKEN` | secret | fine-grained GitHub token, only that repo, *Contents: read and write* |
| `TG_TOKEN` | secret | optional: token of your own Telegram bot (from @BotFather) |
| `TG_CHAT` | secret | optional: your Telegram chat id (a number; @userinfobot tells you) |
| `DB` | D1 binding (Settings → Bindings) | `damagecheck-users`, so each report is listed on the admin page under the Discord user that sent it; every stat window scan also shows there per character, with a small picture |

Every stat window scan on the test site is sent by itself when its values are applied (`data.auto`): it's saved and listed on the admin page. `FIRE_URL` / `FIRE_TOKEN` are no longer used and can be removed.

Then put the Worker's URL in `DBG_RELAY` in `page2.html`. Only pages on nilse1337.github.io and localhost may post to it.

**Telegram:** with `TG_TOKEN` and `TG_CHAT` set, every feedback comment comes into one Telegram chat with your own bot
(Telegram's Bot API, free; replaced CallMeBot WhatsApp on 29 Dec, which was too often down). Press Start in the bot's chat once,
or it may not write to you. It sends: the note with item feedback, and the live site's feedback and contact form, which only send their text to
`POST /note` (allowed from damagecheck.it too). The message says who (Discord, checked against the login database when `DB` is
bound), what item, and `⚠️ POSSIBLY HOSTILE` when a rough word check hits. At most 6 an hour per address, 40 an hour in all.
Comments are only shown as text, links made unclickable; nothing in them is ever acted on.
