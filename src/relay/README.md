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
| `DB` | D1 binding (Settings → Bindings) | optional: `damagecheck-users`, so each report is listed on the admin page under the Discord user that sent it |

Then put the Worker's URL in `DBG_RELAY` in `page2.html`. Only pages on nilse1337.github.io and localhost may post to it.
