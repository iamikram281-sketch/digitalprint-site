# DigitalPrint Agency website

Static site (no build step). Served from the repository root by Cloudflare Pages. A push to `main` goes live.

## The AI assistants

The agency site and the three demos (`demos/`) use a real AI model through `POST /api/chat`.

- `functions/api/chat.js`: receives the message, checks the limits, picks the model.
- `functions/_lib/engine.js`: one turn of conversation. The model may only use times, bookings and homes that come from our own code.
- `functions/_lib/salon.js`, `restaurant.js`, `realestate.js`, `agency.js`: what each assistant knows and can do. Change facts here **and** on the page.
- `demos/*/data.js`: prices, team, homes and diary, shared by the page and the assistant.
- `chat-ai.js`: the part that runs in the visitor's browser.

Free models, in this order (`functions/_lib/models.js`):

1. `gpt-oss-120b` at Cloudflare, about 18 answers a day.
2. `gpt-oss-120b`, `qwen3.8-27b` and `gpt-oss-20b` at Groq, about 100 answers a day together. Only when the secret `GROQ_API_KEY` is set. It is not set: Groq refused our sign-up (`signup_blocked`, 29 December 2026).
3. `gemma-4-26b` at Cloudflare, about 150 answers a day.
4. The old scripted answers in the page.

Nothing can be charged: both accounts are on a free plan without a card. Cloudflare: 10,000 neurons a day for the whole account, reset at 00:00 UTC.
The table `usage` counts which model answered (`by:...`).
One visitor gets at most 80 messages a day and 12 a minute.

Settings on the Pages project (production and preview): AI binding `AI`, D1 binding `LIMITS` (database `agency-chat-limits`, table `usage`).
The table `usage` only holds counters. Visitor addresses are hashed and deleted the next day. Chats are not stored.

## Project requests (contact form and the assistant's "Confirm and send" button)

`POST /api/contact` (`functions/api/contact.js`) saves the request in the table `requests` (same database, deleted after 180 days), then asks the Worker `reply-alert` to email it to the agency's Gmail and to give a Telegram alert (name and business only).
If nothing could be delivered, the visitor sees an error and a link to send the same text by email.
Limits: 5 requests per visitor and 100 in total per day. A hidden field catches robots (status `robot`, no alert).
Setting on the Pages project: service binding `NOTIFY` to the Worker `reply-alert`. No key is stored in this project.

Check before a push: `node functions/_lib/test.mjs && node functions/_lib/test-contact.mjs`
