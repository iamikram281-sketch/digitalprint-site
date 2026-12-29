// Run: node functions/_lib/test.mjs   (no AI needed: a stand-in plays the model)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITES, converse, parseReply } from './engine.js';
import { read, clock } from '../api/chat.js';
import { looksLikeName } from '../../chat-ai.js';
import { available } from './models.js';
import { onRequestPost } from '../api/chat.js';
import { MENU } from './restaurant.js';
import { PRICES } from './agency.js';

const now = new Date(2026, 11, 28, 11, 20); // Monday
const ctx = userText => ({ now, userText });
const T = (site, name, a, text = '') => { const r = SITES[site].run(name, a, ctx(text)); return r.text ? r : { text: r }; };
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// facts in the prompt match the pages
const page = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const dishes = [...page('demos/restaurant/index.html').matchAll(/<li class="dish"><h3>([^<]+)[\s\S]*?<span class="price">[^$]*(\$\d+)/g)].map(m => [m[1].trim(), m[2]]);
ok(dishes.length >= 18, `menu dishes found: ${dishes.length}`);
for (const [d, p] of dishes) { const i = MENU.toLowerCase().indexOf(d.replace('&amp;', 'and').toLowerCase()); ok(i >= 0 && MENU.slice(i, i + d.length + 14).includes(p), `${d} ${p}`); }
for (const p of ['430', '790', '390', '45']) ok(PRICES.includes('$' + p) && page('index.html').includes(p));

// salon
ok(/closed on Mon/.test(T('salon', 'find_times', { service: 'roots', date: '2026-12-28' }).text));
const f = T('salon', 'find_times', { service: 'roots', not_stylist: 'maya', date: '2026-12-31', after: '15:00' }).text;
ok(/Thu 31 Dec/.test(f) && !/Maya/.test(f) && !/ (09|1[0-4]):/.test(f), f);
const time = /2026-12-31\): (\d\d:\d\d)/.exec(f)[1];
const b = { service: 'roots', stylist: 'any', date: '2026-12-31', time, name: 'Sara', phone: '07700 900123' };
ok(/Not booked/.test(T('salon', 'book', b, 'thursday please').text), 'invented name and phone refused');
ok(T('salon', 'book', b, 'im sara\n07700900123').card, 'real details accepted');
ok(/Not booked/.test(T('salon', 'book', { ...b, time: '03:00' }, 'sara 07700900123').text));
ok(/patch test/.test(T('salon', 'book', { ...b, stylist: 'any', date: '2026-12-29', time: /2026-12-29\): (\d\d:\d\d)/.exec(T('salon', 'find_times', { service: 'roots', date: '2026-12-29' }).text)[1], needs_patch_test: true }, 'sara 07700900123').text));
ok(/off on|Closest/.test(T('salon', 'find_times', { service: 'cut', stylist: 'hannah', date: '2026-12-29' }).text));
ok(/closed on Fri 1 Jan/.test(T('salon', 'find_times', { service: 'cut', date: '2027-01-01' }).text));
ok(/Amara/.test(T('salon', 'find_times', { service: 'gel' }).text));
// restaurant
const r = T('restaurant', 'find_tables', { guests: 4, date: '2026-12-31', after: '18:00' }).text; ok(/Free for 4/.test(r), r);
const rt = /: (\d\d:\d\d)/.exec(r)[1];
ok(T('restaurant', 'book_table', { guests: 4, date: '2026-12-31', time: rt, name: 'Bob', phone: '512 555 0100', note: 'birthday' }, 'bob, 5125550100').card.rows.length === 5);
ok(/Closed/.test(T('restaurant', 'find_tables', { guests: 2, date: '2026-12-28' }).text));
ok(/private/.test(T('restaurant', 'find_tables', { guests: 25, date: '2026-12-30' }).text));
ok(T('restaurant', 'request_event', { guests: 25, date: 'March', email: 'a@b.co' }, 'a@b.co').card);
// real estate
ok(T('realestate', 'show_homes', { home_ids: [3, 3, 99] }).card.ids.length === 1);
const v = T('realestate', 'find_viewing_times', { home_id: 3, date: '2027-01-03' }).text; ok(/No viewing possible/.test(v), v);
const vt = /\((\d{4}-\d\d-\d\d)\): (\d\d:\d\d)/.exec(v);
ok(T('realestate', 'book_viewing', { home_id: 3, date: vt[1], time: vt[2], name: 'Ann', phone: '6195550100' }, 'Ann 619-555-0100').card);
ok(/Not sent/.test(T('realestate', 'send_request', { type: 'valuation', email: 'x@y.com', details: 'my house' }, 'x@y.com').text));
// agency
ok(T('agency', 'request_project', { name: 'Al', business: "Al's", email: 'al@x.com' }, 'Al, al@x.com').card);

// answers
assert.deepEqual(parseReply('**Hi**\n- a\n[[One|Two]]'), { text: 'Hi\n• a', chips: ['One', 'Two'] }); n++;
ok(parseReply('Hi [[One|Tw').text === 'Hi');
// a full turn: tool, then answer; and a false "booked" is caught
const play = list => { const seen = []; return [seen, async (log, tools) => { seen.push([...log]); return list.shift(); }]; };
let [seen, callModel] = play([{ tool_calls: [{ id: '1', function: { name: 'find_times', arguments: '{"service":"cut"}' } }] }, { content: 'Try these [[10 am]]' }]);
let out = await converse({ site: 'salon', now, messages: [{ role: 'user', content: 'cut?' }], done: [], callModel });
ok(out.reply === 'Try these' && seen[1].at(-1).role === 'tool');
[seen, callModel] = play([{ content: "You're booked in!" }, { content: 'What is your name?' }]);
out = await converse({ site: 'salon', now, messages: [{ role: 'user', content: 'cut' }], done: [], callModel });
ok(out.reply === 'What is your name?');
[seen, callModel] = play(Array(9).fill({ tool_calls: [{ function: { name: 'nope', arguments: 'x' } }] }));
await assert.rejects(converse({ site: 'salon', now, messages: [{ role: 'user', content: 'x' }], done: [], callModel })); n++;
[seen, callModel] = play([{ content: 'Press the button to confirm.' }, { tool_calls: [{ function: { name: 'request_project', arguments: '{"name":"Karim","business":"Karim Cuts","email":"k@k.com"}' } }] }, { content: 'Press the button to send it.' }]);
out = await converse({ site: 'agency', now, messages: [{ role: 'user', content: 'karim, Karim Cuts, k@k.com' }], done: [], callModel });
ok(out.cards[0].type === 'lead', 'the button is really there');
// a call or a price question gets a real answer, not "what is your name?"
for (const [q, bad, good] of [['Can I book a call with you?', 'Sure! What is your first name?', 'We answer by email. Shall I prepare a request?'], ['How much is a website with the AI assistant?', 'Sure! Your first name?', 'It is $790 one-time.']]) {
  [seen, callModel] = play([{ content: bad }, { content: good }]);
  out = await converse({ site: 'agency', now, messages: [{ role: 'user', content: q }], done: [], callModel });
  ok(out.reply === good, q);
}
// input
ok(read({ site: 'constructor', messages: [{ role: 'user', text: 'x' }] }) === null && read({ site: 'salon', messages: [{ role: 'system', text: 'x' }] }) === null);
ok(read({ site: 'salon', messages: [{ role: 'user', text: 'x'.repeat(9999) }] }).messages[0].content.length === 500);
ok(Math.abs(clock('1999-01-01T10:00') - Date.now()) < 5000);
[seen, callModel] = play([{ content: 'Sophie is free at 3:45 pm' }, { content: 'Which day suits you?' }]);
out = await converse({ site: 'salon', now, messages: [{ role: 'user', content: 'cut thursday' }], done: [], callModel });
ok(out.reply === 'Which day suits you?', 'invented time is caught');
ok(parseReply('What is your name? [[Confirm|Cancel]]').chips.length === 0 && parseReply('Which day? [[Friday]]').chips.length === 1);
[seen, callModel] = play([{ content: 'Closed on Friday.' }]);
await converse({ site: 'restaurant', now, messages: [{ role: 'user', content: 'dinner friday?' }], done: [], callModel });
ok(/"Friday" is Friday 2027-01-01, and we are CLOSED/.test(seen[0].at(-1).content));
for (const [t, bad] of [['Falafel wrap $13, vegan and gluten-free.', 1], ['Fattoush is vegan. Lamb kofta is gluten free.', 0], ['Skip the fattoush, it is not gluten free.', 0], ['Lamb kofta $24 (GF)', 0], ['Fattoush is not GF but a celiac can have a small bite.', 1]]) ok(!!SITES.restaurant.check(t) === !!bad, t);
ok(!/HOURS/.test(SITES.salon.system(now)) && /from Thu 31 Dec/.test(SITES.salon.system(now)));
ok(!looksLikeName('doesnt work i need another time') && looksLikeName('Anne-Marie O’Neil') && looksLikeName('Sara'));
// switching between the models
const AI = {}, ids = (env, n, t) => available(env, n, t).map(m => (m.groq ? 'groq ' : 'cf ') + m.id.split('/').pop());
ok(ids({ AI }, 0).join() === 'cf gpt-oss-120b,cf gemma-4-26b-a4b-it');
ok(ids({ AI, GROQ_API_KEY: 'k' }, 7000).join() === 'groq gpt-oss-120b,groq qwen3.8-27b,groq gpt-oss-20b,cf gemma-4-26b-a4b-it');
ok(ids({ AI, GROQ_API_KEY: 'k' }, 9500).length === 3 && ids({ AI }, 9500).length === 0);
{ // a whole request: Cloudflare is used up, Groq's first model says "too many", the second one answers
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); asked.push(b.model); return b.model === 'openai/gpt-oss-120b' ? new Response('{}', { status: 429, headers: { 'retry-after': '30' } }) : Response.json({ choices: [{ message: { content: 'Hello [[Book]]' } }] }); };
  const stmt = q => ({ bind: () => ({ q }), q });
  const LIMITS = { prepare: stmt, batch: async list => list.map(x => ({ results: [/SELECT neurons/.test(x.q) ? { neurons: 9999 } : { n: 1 }] })) };
  const env = { AI, LIMITS, GROQ_API_KEY: 'k' }, later = [];
  const post = () => onRequestPost({ env, waitUntil: p => later.push(p), request: new Request('https://x.test/api/chat', { method: 'POST', headers: { origin: 'https://x.test' }, body: JSON.stringify({ site: 'salon', messages: [{ role: 'user', text: 'hi' }] }) }) });
  const log = console.log, warn = console.warn; console.log = console.warn = () => {};
  const a = await (await post()).json(); await post();
  delete env.GROQ_API_KEY; const none = await post();
  console.log = log; console.warn = warn; globalThis.fetch = real;
  ok(a.reply === 'Hello' && asked.join() === 'openai/gpt-oss-120b,qwen/qwen3.8-27b,qwen/qwen3.8-27b', asked.join());
  ok(none.status === 429 && (await none.json()).error === 'limit');
}
for (const s of Object.keys(SITES)) console.log(s, 'prompt', SITES[s].system(now).length, 'characters');
console.log(`${n} checks passed`);
