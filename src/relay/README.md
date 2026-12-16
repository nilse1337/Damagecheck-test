# Scan-debug relay

`worker.js` is a Cloudflare Worker. The test site's **✓ Send Debug Report** button (🐞 Debug after a phone scan) posts the
scan's photos and data to it; it saves them in a private GitHub repo as `reports/<time>-<id>/` (data.json + photo-N.jpg)
and starts Claude's scheduled task, which runs only when a report comes in.

Settings of the Worker (Settings → Variables and secrets):

| Name | Type | What |
|---|---|---|
| `REPO` | text | `nilse1337/damagecheck-debug` |
| `GH_TOKEN` | secret | fine-grained GitHub token, only that repo, *Contents: read and write* |
| `FIRE_URL` | text | the scheduled task's API Fire URL |
| `FIRE_TOKEN` | secret | the scheduled task's API token |
| `WA_PHONE` | secret | optional: your WhatsApp number with country code, e.g. `+31612345678` |
| `WA_KEY` | secret | optional: your CallMeBot API key |
| `DB` | D1 binding (Settings → Bindings) | `damagecheck-users`, so each report is listed on the admin page under the Discord user that sent it; every stat window scan also shows there per character, with a small picture |

Every stat window scan on the test site is sent by itself when its values are applied (`data.auto`): it's saved and listed, but doesn't start the scheduled task. Pressing 🐞 sends it again and does start it.

Then put the Worker's URL in `DBG_RELAY` in `page2.html`. Only pages on nilse1337.github.io and localhost may post to it.

**WhatsApp:** with `WA_PHONE` and `WA_KEY` set, every feedback comment comes into one WhatsApp chat (CallMeBot, free for
personal use): the note with item feedback, and the live site's feedback and contact form, which only send their text to
`POST /note` (allowed from damagecheck.it too). The message says who (Discord, checked against the login database when `DB` is
bound), what item, and `⚠️ Possibly hostile` when a rough word check hits. At most 6 an hour per address, 40 an hour in all.
Comments are only shown as text, links made unclickable; nothing in them is ever acted on.
