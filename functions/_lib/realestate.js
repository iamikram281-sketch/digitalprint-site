import { HOMES, HOODS, DAYS, MON, money, monthly, tagText, fmtT, vslots, agentFor, noViewings } from '../../demos/realestate/data.js';
import { RULES, DEMO, DATE, TIME, tool, str, iso, addDays, daysBetween, parseDate, parseTime, hm, calendar, checkName, checkPhone, checkEmail, usPhone, clean, ref } from './util.js';

const AHEAD = 30;
const label = d => `${DAYS[d.getDay()].slice(0, 3)}, ${MON[d.getMonth()]} ${d.getDate()}`;
const byId = id => HOMES.find(h => h.id === Math.round(+id));

export const closed = noViewings;
export const maxTokens = 900;
export const system = now => `You are the assistant of Harbor Key Realty, an independent real estate team at 1280 Rosecrans St, Suite 200, San Diego, CA 92106. You help buyers find a home and book viewings, and help sellers get a free valuation. Write American English and use times like 2:30 p.m.

${RULES}

FACTS
Homes for sale, the complete list (id: address, area, price, beds, baths, size, monthly estimate, features):
${HOMES.map(h => `${h.id}: ${h.a}, ${h.hood}, ${money(h.p)}, ${h.bd} bd, ${h.ba} ba, ${h.sf} sq ft, about ${money(monthly(h.p))}/mo, ${[h.note, ...h.tags.map(t => tagText[t])].join(', ')}`).join('\n')}
With a pool: ${HOMES.filter(h => h.tags.includes('pool')).map(h => h.a).join(' and ')}. Near the beach: ${HOMES.filter(h => h.tags.includes('beach')).map(h => h.a).join(', ')}. No others.
Monthly estimates assume 20% down, 30 years at 6.5%, with tax and insurance. They are examples, not offers.
Open houses this Saturday: 3436 Utah St, 11 a.m. to 2 p.m.; 7610 Fay Ave, 1 to 4 p.m.
Areas: ${HOODS.map(h => `${h.n}: ${h.d} Median ${h.med}, walk score ${h.walk}.`).join(' ')}
Agents: Elena Ruiz, founder, coastal homes, speaks English and Spanish. Marcus Dela Cruz, first-time buyers. Daniel Hart, sellers and pricing, former appraiser.
Buying: most buyers here put down 10 to 20%, some loans allow 3 to 3.5%; closing costs about 2 to 3%; three local lenders pre-approve in 24 to 48 hours; California has first-time buyer programs. Never quote today's mortgage rate.
Selling: free valuation from Daniel within 24 hours. Listing fee agreed up front, covers photos, video, staging advice and marketing. Buyer-agent pay is agreed in writing before tours. In 2026 the team sold 212 homes, 9 days on average to an offer, 101.4% of asking price.
Rentals are not handled; the team can refer a property manager. HOA, tax and disclosure details come from the agent.
Office hours: Monday to Saturday 9 a.m. to 6 p.m., Sunday by appointment. Phone (619) 555-0172, email hello@harborkeyrealty.com.
Fair housing: never describe an area by who lives there (race, religion, nationality, families) or call it safe or unsafe. Offer public sources instead.
No legal, tax or lending advice; an agent or lender can help.
${DEMO('Harbor Key Realty')}

WHAT TO DO
- When the visitor describes what they want, or you mention a home, always call show_homes first so they see photos, and then say in one or two sentences why they fit. Match all wishes; if nothing fits exactly, say so and show the closest, honestly naming the difference. Never present a home above the budget as if it fits. Only homes tagged "Near the beach" are near the beach.
- Viewing: you need the home, day, time, name and mobile number. Times come from find_viewing_times. Viewings run Monday to Saturday from tomorrow, up to ${AHEAD} days ahead. To move a viewing made in this chat, call book_viewing again; it replaces the old one.
- Valuation, alerts for new homes, a lender introduction or a message to an agent: collect the name and email (and the full address for a valuation), then call send_request.

${calendar(now, noViewings)}
CLOSED in the calendar means no viewings that day.`;

export const tools = [
  tool('show_homes', 'Show homes to the visitor as photo cards.', { home_ids: { type: 'array', items: { type: 'integer' }, description: 'up to 4 ids, best match first' } }, ['home_ids']),
  tool('find_viewing_times', 'Look up free viewing times for one home. Call it whenever the visitor names a day or wants another time.', {
    home_id: { type: 'integer' }, date: { ...DATE, description: 'YYYY-MM-DD from the calendar. Leave out for the next days.' }, after: { ...TIME, description: 'earliest, 24-hour HH:MM' }, before: { ...TIME, description: 'latest, 24-hour HH:MM' },
  }, ['home_id']),
  tool('book_viewing', 'Book a viewing. Only once the visitor has chosen a time and given a name and mobile number.', {
    home_id: { type: 'integer' }, date: DATE, time: TIME, name: str('as the visitor wrote it'), phone: str('as the visitor wrote it'),
  }, ['home_id', 'date', 'time', 'name', 'phone']),
  tool('send_request', 'Pass a request to the team.', {
    type: { type: 'string', enum: ['valuation', 'home alert', 'lender introduction', 'message to agent'] }, name: str('as the visitor wrote it'), email: str('as the visitor wrote it'), details: str('address for a valuation, wishes for an alert, or the message'),
  }, ['type', 'email', 'details']),
];

function findTimes(a, ctx) {
  const h = byId(a.home_id); if (!h) return 'Unknown home id.';
  const day = parseDate(a.date), lo = parseTime(a.after) ?? 0, hi = parseTime(a.before) ?? 1440;
  const free = d => { const x = daysBetween(ctx.now, d); return x < 1 || x > AHEAD || noViewings(d) ? [] : vslots(d, h.id).filter(m => m >= lo && m <= hi); };
  const line = d => `${label(d)} (${iso(d)}): ${free(d).map(hm).join(', ')}`;
  if (day && free(day).length) return `Free viewing times at ${h.a}, ${line(day)}`;
  const out = [], from = day && daysBetween(ctx.now, day) >= 0 ? day : ctx.now;
  for (let i = 1; i < 12 && out.length < 3; i++) { const d = addDays(from, i); if (free(d).length) out.push(line(d)); }
  return `${day ? `No viewing possible on ${label(day)} then. ` : ''}Next free viewing times at ${h.a}:\n${out.join('\n') || 'none, suggest calling'}`;
}

function bookViewing(a, ctx) {
  const h = byId(a.home_id), d = parseDate(a.date), m = parseTime(a.time);
  if (!h || !d || m === null) return 'Not booked: home, date or time is not valid.';
  const x = daysBetween(ctx.now, d);
  if (x < 1 || x > AHEAD || noViewings(d) || !vslots(d, h.id).includes(m)) return `Not booked: that time is not free. ${findTimes({ home_id: h.id, date: a.date }, ctx)}`;
  const name = checkName(a.name, ctx), phone = checkPhone(a.phone, ctx);
  if (name.error || phone.error) return `Not booked. ${[name.error, phone.error].filter(Boolean).join(' ')}`;
  const agent = agentFor(h), code = ref('HK'), day = `${DAYS[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`;
  return { text: `Booked. Reference ${code}. ${agent} will meet them there.`, card: { type: 'ticket', title: 'Viewing booked', ref: code, rows: [['Home', `${h.a}, ${h.hood}`], ['When', `${day} at ${fmtT(m)}`], ['Agent', agent], ['Name', name.value]], note: `${agent.split(' ')[0]} will text ${usPhone(phone.value)} to confirm and meet you at the front door.` }, done: `${code}: viewing of ${h.a}, ${day} at ${fmtT(m)}, for ${name.value}, ${phone.value}` };
}

function sendRequest(a, ctx) {
  const email = checkEmail(a.email, ctx); if (email.error) return `Not sent. ${email.error}`;
  if (a.type === 'valuation' && !/\d/.test(a.details || '')) return 'Not sent. Ask for the street address with the house number.';
  const who = { valuation: 'Daniel', 'home alert': 'The team', 'lender introduction': 'Marcus' }[a.type] || 'The agent';
  const code = ref('RQ'), rows = [['Request', clean(a.type, 40)], ['Details', clean(a.details)], ['Email', email.value]];
  if (a.name) rows.push(['Name', clean(a.name, 40)]);
  return { text: `Request noted, reference ${code}. ${who} will reply by email.`, card: { type: 'ticket', title: 'Request received', ref: code, rows, note: a.type === 'home alert' ? 'We email you as soon as a match is listed.' : `${who} replies by email within 24 hours.` }, done: `${code}: ${clean(a.type, 40)}, ${email.value}` };
}

function showHomes(a) {
  const list = [...new Set([].concat(a.home_ids || []).map(byId).filter(Boolean))].slice(0, 4);
  return list.length ? { text: `Shown to the visitor with photo, price and size: ${list.map(h => `${h.a}, ${h.hood}, ${money(h.p)}, ${h.bd} beds, ${h.tags.includes('pool') ? 'has a pool' : 'no pool'}, ${h.tags.includes('beach') ? 'near the beach' : 'not near the beach'}`).join('; ')}. If any of them is over the visitor's budget or misses a wish, say so plainly. Do not repeat the details.`, card: { type: 'homes', ids: list.map(h => h.id) } } : 'No valid home ids.';
}

export const run = (name, a, ctx) => name === 'show_homes' ? showHomes(a) : name === 'find_viewing_times' ? findTimes(a, ctx) : name === 'book_viewing' ? bookViewing(a, ctx) : name === 'send_request' ? sendRequest(a, ctx) : 'Unknown tool.';
