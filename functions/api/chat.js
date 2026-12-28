// POST /api/chat: the AI behind the assistants on the agency site and the three demos.
// The free models and their limits are in functions/_lib/models.js. When none of them can answer,
// this returns an error and the page carries on with its simple built-in answers. Chats are not stored.
import { SITES, converse } from '../_lib/engine.js';
import { available, run } from '../_lib/models.js';

const VISITOR_DAY = 80;       // messages per visitor per day
const VISITOR_MINUTE = 12;
const TIMEOUT = 20000;

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const day = () => new Date().toISOString().slice(0, 10);

export async function onRequestPost({ request, env, waitUntil }) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);
  const raw = await request.text();
  if (raw.length > 30000) return json({ error: 'too long' }, 413);
  let body; try { body = JSON.parse(raw); } catch { return json({ error: 'json' }, 400); }
  const input = read(body);
  if (!input) return json({ error: 'input' }, 400);
  if (!env.AI || !env.LIMITS) return json({ error: 'off' }, 503);

  try {
    const ip = await hash(`${day()}|${request.headers.get('cf-connecting-ip') || ''}`);
    const minute = Math.floor(Date.now() / 60000);
    const up = (key) => env.LIMITS.prepare('INSERT INTO usage (day, key, n) VALUES (?1, ?2, 1) ON CONFLICT (day, key) DO UPDATE SET n = n + 1 RETURNING n').bind(day(), key);
    const [d, m, total] = await env.LIMITS.batch([up(`v:${ip}`), up(`m:${ip}:${minute}`), env.LIMITS.prepare("SELECT neurons FROM usage WHERE day = ?1 AND key = 'all'").bind(day())]);
    if (d.results[0].n > VISITOR_DAY) return json({ error: 'limit' }, 429);
    if (m.results[0].n > VISITOR_MINUTE) return json({ error: 'slow down' }, 429);

    const models = available(env, total.results[0]?.neurons || 0);
    if (!models.length) return json({ error: env.GROQ_API_KEY ? 'busy' : 'limit' }, 429);

    let neurons = 0, by = ''; const started = Date.now(), left = () => TIMEOUT - (Date.now() - started);
    try {
      for (const model of models) {
        if (left() < 1500) break;
        const callModel = async (messages, tools, max_tokens) => {
          if (left() < 500) throw new Error('timeout');
          const r = await run(env, model, { messages, tools, max_tokens, ms: left(), session: `digitalprint-${input.site}` });
          neurons += r.neurons;
          return r.msg;
        };
        try { const out = await converse({ ...input, callModel }); by = model.id; return json(out); }
        catch (e) { console.warn(JSON.stringify({ site: input.site, model: model.id, error: String(e?.message || e).slice(0, 300) })); }
      }
      return json({ error: 'ai' }, 503);
    } finally {
      waitUntil(env.LIMITS.batch([
        ...(by ? [up(`by:${by}`)] : []),
        env.LIMITS.prepare("INSERT INTO usage (day, key, n, neurons) VALUES (?1, 'all', 1, ?2) ON CONFLICT (day, key) DO UPDATE SET n = n + 1, neurons = neurons + ?2").bind(day(), neurons),
        env.LIMITS.prepare("DELETE FROM usage WHERE day < ?1 AND key <> 'all' AND key NOT LIKE 'by:%'").bind(day()),
      ]));
      console.log(JSON.stringify({ site: input.site, by, groq: !!env.GROQ_API_KEY, ms: Date.now() - started, neurons }));
    }
  } catch (e) {
    console.error(JSON.stringify({ site: input.site, error: String(e?.message || e).slice(0, 300) }));
    return json({ error: 'ai' }, 503);
  }
}

// Take only what we expect from the page, cut to size.
export function read(b) {
  if (!b || !Object.hasOwn(SITES, String(b.site)) || !Array.isArray(b.messages)) return null;
  const messages = b.messages.slice(-24)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .map(m => ({ role: m.role, content: m.text.trim().slice(0, m.role === 'user' ? 500 : 900) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (messages.at(-1)?.role !== 'user') return null;
  const list = (v, n, size) => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string').slice(-n).map(x => x.slice(0, size));
  const done = list(b.done, 4, 200), notes = list(b.notes, 2, 600);
  return { site: b.site, now: clock(b.now), messages, done, notes };
}
// The visitor's own wall clock, if it is plausible (time zones differ by at most 14 hours).
export function clock(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(String(s)), real = new Date();
  if (m) { const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); if (Math.abs(d - real) < 15 * 36e5) return d; }
  return real;
}
async function hash(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
