# DigitalPrint Agency website

Static site (no build step). Served from the repository root by Cloudflare Pages. A push to `main` goes live.

## The AI assistants

The agency site and the three demos (`demos/`) use a real AI model through `POST /api/chat`.

- `functions/api/chat.js`: receives the message, checks the limits, picks the model.
- `functions/_lib/engine.js`: one turn of conversation. The model may only use times, bookings and homes that come from our own code.
- `functions/_lib/salon.js`, `restaurant.js`, `realestate.js`, `agency.js`: what each assistant knows and can do. Change facts here **and** on the page.
- `demos/*/data.js`: prices, team, homes and diary, shared by the page and the assistant.
- `chat-ai.js`: the part that runs in the visitor's browser.

Models (Cloudflare Workers AI, free: 10,000 neurons a day for the whole Cloudflare account, reset at 00:00 UTC):
`gpt-oss-120b` answers first, about 35 to 40 answers a day. Then `gemma-4-26b` takes over, about 60 more.
After that, or if the AI is down, the page uses its old scripted answers. Nothing can be charged on the free plan.
One visitor gets at most 80 messages a day and 12 a minute.

Settings on the Pages project (production and preview): AI binding `AI`, D1 binding `LIMITS` (database `agency-chat-limits`, table `usage`).
It only holds counters. Visitor addresses are hashed and deleted the next day. Chats are not stored.

Check before a push: `node functions/_lib/test.mjs`
