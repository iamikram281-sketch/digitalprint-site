// POST /api/contact: a project request from the contact form or from the assistant's "Send request" button.
// It is saved first (table `requests` in LIMITS), then the Worker `reply-alert` (binding NOTIFY) sends it
// to the agency's Gmail and gives a Telegram alert. We only say "sent" when one of the two really went out.
import { clean } from '../_lib/util.js';

const VISITOR_DAY = 5, ALL_DAY = 100, KEEP_DAYS = 180;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Only what we expect, cut to size. Returns null when something needed is missing.
export function readRequest(b) {
  if (!b || typeof b !== 'object') return null;
  const one = (v, n) => typeof v === 'string' ? clean(v.replace(/[\u0000-\u001f\u007f]/g, ' '), n) : '';
  const r = {
    name: one(b.name, 80), email: one(b.email, 120), business: one(b.business, 160), type: one(b.type, 60),
    message: typeof b.message === 'string' ? b.message.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, 2000) : '',
    source: b.source === 'chat' ? 'chat' : 'form',
  };
  if (!r.name || !r.business || !/^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[a-z]{2,}$/i.test(r.email)) return null;
  // `extra` is a field people cannot see: only a robot fills it in
  return { ...r, robot: !!b.extra };
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'origin' }, 403);
  const raw = await request.text();
  if (raw.length > 12000) return json({ error: 'too long' }, 413);
  let body; try { body = JSON.parse(raw); } catch { return json({ error: 'json' }, 400); }
  const r = readRequest(body);
  if (!r) return json({ error: 'input' }, 400);
  if (!env.LIMITS || !env.NOTIFY) return json({ error: 'off' }, 503);

  const db = env.LIMITS, day = new Date().toISOString().slice(0, 10);
  let id = null;
  try {
    const up = key => db.prepare('INSERT INTO usage (day, key, n) VALUES (?1, ?2, 1) ON CONFLICT (day, key) DO UPDATE SET n = n + 1 RETURNING n').bind(day, key);
    // "v:" keys are deleted the next day by /api/chat; the address itself is never stored
    const [v, all] = await db.batch([up(`v:c:${await hash(`${day}|${request.headers.get('cf-connecting-ip') || ''}`)}`), up('contact')]);
    if (v.results[0].n > VISITOR_DAY || all.results[0].n > ALL_DAY) return json({ error: 'limit' }, 429);
    const saved = await db.batch([
      db.prepare('INSERT INTO requests (created, name, email, business, type, message, source, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id')
        .bind(new Date().toISOString(), r.name, r.email, r.business, r.type, r.message, r.source, r.robot ? 'robot' : 'new'),
      db.prepare('DELETE FROM requests WHERE created < ?1').bind(new Date(Date.now() - KEEP_DAYS * 864e5).toISOString()),
    ]);
    id = saved[0].results[0].id;
  } catch (e) { console.error(JSON.stringify({ contact: 'not saved', error: String(e?.message || e).slice(0, 200) })); }
  if (r.robot) return json({ ok: true });

  let sent = {};
  try {
    const a = await env.NOTIFY.fetch('https://reply-alert/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) });
    sent = a.ok ? await a.json() : {};
  } catch (e) { console.error(JSON.stringify({ contact: 'not sent', id, error: String(e?.message || e).slice(0, 200) })); }
  const status = sent.email && sent.telegram ? 'sent' : sent.email ? 'email only' : sent.telegram ? 'telegram only' : 'failed';
  if (id) try { await db.prepare('UPDATE requests SET status = ?1 WHERE id = ?2').bind(status, id).run(); } catch { /* the request itself is saved */ }
  // Telegram alone counts only when the full request is saved, because the alert has no details
  return sent.email || (sent.telegram && id) ? json({ ok: true }) : json({ error: 'failed' }, 502);
}

async function hash(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
