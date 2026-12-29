// Run: node functions/_lib/test-contact.mjs   (nothing real is sent)
import assert from 'node:assert/strict';
import { onRequestPost, readRequest } from '../api/contact.js';
console.error = () => {};
const good = { name: 'Sam', email: 'sam@example.com', business: "Sam's Cafe", type: 'Restaurant or café', message: 'Hi\nthere' };
assert.equal(readRequest({ ...good, email: 'x' }), null);
assert.equal(readRequest({ ...good, email: 'a@b.com\r\nBcc: c@d.com' }), null);
assert.equal(readRequest({ ...good, name: ' ' }), null);
assert.equal(readRequest({ ...good, name: 'Sam\r\nBcc: x' }).name.includes('\n'), false);
assert.equal(readRequest(good).message, 'Hi\nthere');
assert.equal(readRequest({ ...good, message: 'x'.repeat(5000) }).message.length, 2000);

function setup({ n = 1, email = true, telegram = true, down = false, dbDown = false } = {}) {
  const log = [], told = [];
  const stmt = sql => ({ sql, args: [], bind(...a) { this.args = a; return this; }, async run() { log.push(this); } });
  return { log, told, env: {
    LIMITS: { prepare: stmt, async batch(l) { if (dbDown) throw new Error('db'); log.push(...l); return l.map(s => ({ results: [/usage/.test(s.sql) ? { n } : { id: 7 }] })); } },
    NOTIFY: { async fetch(u, o) { if (down) throw new Error('down'); told.push(JSON.parse(o.body)); return Response.json({ email, telegram }); } },
  } };
}
const post = (env, body, origin = 'https://x.com') => onRequestPost({ env, request: new Request('https://x.com/api/contact', { method: 'POST', headers: { origin }, body: JSON.stringify(body) }) });
const status = s => s.log.find(x => /^UPDATE/.test(x.sql))?.args[0];
let s = setup(); assert.equal((await post(s.env, good)).status, 200); assert.equal(s.told.length, 1); assert.equal(status(s), 'sent');
s = setup(); assert.equal((await post(s.env, good, 'https://evil.com')).status, 403); assert.equal(s.told.length, 0);
s = setup(); assert.equal((await post(s.env, { ...good, extra: 'buy' })).status, 200); assert.equal(s.told.length, 0);
s = setup({ n: 6 }); assert.equal((await post(s.env, good)).status, 429); assert.equal(s.told.length, 0);
s = setup({ email: false, telegram: false }); assert.equal((await post(s.env, good)).status, 502); assert.equal(status(s), 'failed');
s = setup({ down: true }); assert.equal((await post(s.env, good)).status, 502);
s = setup({ email: false }); assert.equal((await post(s.env, good)).status, 200); assert.equal(status(s), 'telegram only');
s = setup({ dbDown: true }); assert.equal((await post(s.env, good)).status, 200);
s = setup({ dbDown: true, email: false }); assert.equal((await post(s.env, good)).status, 502);
console.log('contact: all passed');
