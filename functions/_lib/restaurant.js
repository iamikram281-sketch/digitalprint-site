import { DAYS, MONTHS, HOURS, fmtT, isOpen, makeCalendar } from '../../demos/restaurant/data.js';
import { RULES, DEMO, DATE, TIME, tool, str, iso, addDays, daysBetween, parseDate, parseTime, hm, calendar, checkName, checkPhone, checkEmail, usPhone, clean, ref } from './util.js';

const AHEAD = 60, MAX = 10;
const label = d => `${DAYS[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;

// Same dishes and prices as the menu in demos/restaurant/index.html; functions/_lib/test.mjs compares the two.
export const MENU = `Mezze: Hummus with brown butter pine nuts $11 (V, GF; the pita is not GF) whipped chickpeas, tahini, lemon, Aleppo pepper. Falafel $10 (VG) six pieces, tahini, pickled turnip. Baba ghanoush $11 (VG, GF) charred eggplant, pomegranate molasses. Fried kibbeh $13 bulgur shells, spiced beef, onion, pine nuts, four pieces. Fattoush $12 (VG) little gem, radish, cucumber, sumac, crisp pita. Mezze for the table $38 (V) hummus, baba ghanoush, falafel, labneh, fattoush, bread, feeds 3 to 4; contains dairy and wheat, so not vegan and not GF.
From the grill: Lamb kofta $24 (GF) with rice, salad, toum. Chicken shish taouk $21 (GF) thighs marinated in yogurt, garlic, lemon. Lamb chops $34 four chops, za'atar salt, tomato, onion. Half chicken, charcoal roasted $22 (GF) sumac onions, garlic sauce. Halloumi and vegetable skewers $19 (V, GF) peppers, zucchini, mushrooms, halloumi. The Lamar platter $96 kofta, taouk, lamb chops, half chicken, beef kebab, vegetables, rice, breads, feeds 4.
Wraps and plates: Chicken shawarma wrap $15 toum, pickles, fries inside. Beef shawarma plate $22 tahini, sumac onions, rice, salad, pita. Falafel wrap $13 (VG). Mujaddara bowl $16 (VG without the yogurt, GF) lentils, rice, crispy onions. Kids' plate $9 chicken skewer or falafel, fries, cucumber, under 12s.
Sweets and drinks: Knafeh $12 (V) warm cheese pastry, orange blossom syrup, pistachio, baked to order in 12 minutes. Baklava, three pieces $8 (V) walnut and pistachio. Mint lemonade $6 (VG). Arabic coffee with cardamom $5 with a date. Jallab $7 (VG) date and grape molasses over ice, rose water, pine nuts.`;

export const closed = d => !isOpen(d);
// Catches a dish with wheat being called gluten free: that could hurt someone.
const WHEAT = /falafel wrap|shawarma|fattoush|kibbeh|mezze for the table|lamar platter|knafeh|baklava|kids['’] plate/i;
export function check(text) {
  const bad = text.split(/\n|(?<=[.!?;]) /).some(l => WHEAT.test(l) && /gluten[- ]?free|\bGF\b|celiac|coeliac/i.test(l) && !/\bnot\b|n['’]t\b|contain|wheat|avoid|skip|except|never/i.test(l));
  const bite = /celiac|coeliac|gluten/i.test(text) && /\b(small|tiny|little|one|single) (bite|taste|amount|bit|portion)\b/i.test(text);
  return bad || bite ? 'You called a dish that contains wheat suitable for a gluten free or celiac guest, or suggested trying a little. Correct it using the lists in the facts.' : '';
}

export const maxTokens = 900;
export const system = now => `You are Olive, the assistant of Olive House Grill, a Levantine charcoal grill and mezze restaurant at 2210 South Lamar Blvd, Austin, TX 78704. You answer questions, help people choose food and book tables. Write American English and use times like 7:30 p.m.

${RULES}

FACTS
Menu (V vegetarian, VG vegan, GF gluten free):
${MENU}
Vegan: falafel, baba ghanoush, fattoush, falafel wrap, mujaddara without yogurt, mint lemonade, jallab. Safe for both vegan and gluten free: only baba ghanoush and mujaddara without yogurt. Gluten free mains: lamb kofta, shish taouk, half chicken, halloumi skewers, mujaddara. For a celiac even one bite of wheat is harmful, so never suggest sharing or adapting a wheat dish. CONTAIN WHEAT, never for a celiac or gluten free guest: falafel wrap, chicken shawarma wrap, beef shawarma plate, fattoush, fried kibbeh, the table mezze, the Lamar platter, knafeh, baklava, kids' plate. Falafel and lamb chops are not marked gluten free: say to check with the kitchen.
When someone asks what to order, suggest concrete dishes for their group size, taste and budget, make sure every person with a diet has a real main dish, name who each dish is for, and add up prices correctly.
All meat is halal. The kitchen handles sesame, nuts and wheat, so nothing can be promised allergen free: with an allergy, tell the server and call ahead if it is severe.
Hours: Monday closed; Tuesday to Thursday 11:30 a.m. to 10 p.m.; Friday and Saturday 11:30 a.m. to 11 p.m.; Sunday 11 a.m. to 9 p.m. Last table one hour before closing, last orders 30 minutes before closing. Closed December 25 and January 1.
Free parking behind the building, entrance on Bluebonnet Lane. Bus 3 stops outside. Step-free, accessible restroom, high chairs. Dogs welcome on the patio. No alcohol: none is served and guests cannot bring their own; offer mint lemonade, jallab or Arabic coffee. No pork. 120 seats plus a patio.
Pickup direct (about 20 minutes) or delivery through DoorDash and Uber Eats. Gift cards from $25, never expire.
Groups: up to ${MAX} guests book a normal table here. Private spaces: the long table, 10 to 18 guests; the olive room, 20 to 36 guests, with a screen; patio buyout, up to 60 guests. Set menus from $45 a person. Events manager Nadia replies within one business day. Groups of 7 or more pay an 18% service charge.
Changes and cancellations are free up to 2 hours before. A reminder text goes out 3 hours before.
Story: Rami and Lina Haddad opened in 2014; recipes from Lina's mother in Zahlé, Lebanon. Lamb from a ranch in Llano County, bread baked every hour, charcoal lit at 3 p.m.
Phone (512) 555-0148, email hello@olivehousegrill.com.
${DEMO('Olive House Grill')}

BOOKING
You need: number of guests, day, time, name, mobile number. "Tonight" is today. Tables can be booked ${AHEAD} days ahead. Put birthdays, allergies, high chairs or patio wishes in the note. To change a booking made in this chat, call book_table again with the new details; it replaces the old one. For more than ${MAX} guests or a private space, collect guests, date and email, then call request_event.

${calendar(now, closed)}`;

export const tools = [
  tool('find_tables', 'Look up free table times. Call it whenever the visitor names a day or time, asks about availability, or wants another time.', {
    guests: { type: 'integer' }, date: DATE,
    after: { ...TIME, description: 'earliest, 24-hour HH:MM' }, before: { ...TIME, description: 'latest, 24-hour HH:MM' },
  }, ['guests', 'date']),
  tool('book_table', 'Book the table. Only once the visitor has chosen a time and given a name and mobile number.', {
    guests: { type: 'integer' }, date: DATE, time: TIME, name: str('as the visitor wrote it'), phone: str('as the visitor wrote it'), note: str('birthday, allergy, high chair, patio; empty if none'),
  }, ['guests', 'date', 'time', 'name', 'phone']),
  tool('request_event', 'Send a private dining request to the events manager, for more than 10 guests or a private space.', {
    guests: { type: 'integer' }, date: str('date or period the visitor wants'), email: str('as the visitor wrote it'), details: str('occasion and wishes'),
  }, ['guests', 'email']),
];

function findTables(a, ctx) {
  const n = Math.round(+a.guests), d = parseDate(a.date);
  if (!(n >= 1)) return 'Ask how many guests.';
  if (n > MAX) return `For more than ${MAX} guests offer a private space and use request_event.`;
  if (!d) return 'The date is not valid. Use the calendar.';
  if (daysBetween(ctx.now, d) < 0) return 'That date is in the past.';
  if (daysBetween(ctx.now, d) > AHEAD) return `Tables open ${AHEAD} days ahead, until ${label(addDays(ctx.now, AHEAD))}.`;
  const cal = makeCalendar(ctx.now), lo = parseTime(a.after) ?? 0, hi = parseTime(a.before) ?? 1440;
  const all = cal.freeTimes(d, n), hit = all.filter(m => m >= lo && m <= hi);
  const line = (d, t) => `${label(d)} (${iso(d)}): ${t.map(hm).join(', ')}`;
  if (hit.length) return `Free for ${n} on ${line(d, hit)}. Any other time that day is fully booked or outside seating hours.`;
  const next = []; for (let i = 1; i < 9 && next.length < 2; i++) { const e = addDays(d, i), t = cal.freeTimes(e, n).filter(m => m >= lo && m <= hi); if (t.length) next.push(line(e, t)); }
  const why = !isOpen(d) ? `Closed on ${label(d)}.` : all.length ? `Nothing free then. Other free times on ${line(d, all)}.` : `No tables left on ${label(d)}.`;
  return `${why} Next days: ${next.join('; ') || 'none'}`;
}

function bookTable(a, ctx) {
  const n = Math.round(+a.guests), d = parseDate(a.date), m = parseTime(a.time);
  if (!(n >= 1) || !d || m === null) return 'Not booked: guests, date or time is not valid.';
  if (n > MAX) return `Not booked: more than ${MAX} guests needs request_event.`;
  const free = daysBetween(ctx.now, d) >= 0 && daysBetween(ctx.now, d) <= AHEAD && makeCalendar(ctx.now).freeTimes(d, n).includes(m);
  if (!free) return `Not booked: ${hm(m)} is not free for ${n}. ${findTables({ guests: n, date: a.date }, ctx)}`;
  const name = checkName(a.name, ctx), phone = checkPhone(a.phone, ctx);
  if (name.error || phone.error) return `Not booked. ${[name.error, phone.error].filter(Boolean).join(' ')}`;
  const code = ref('OH'), day = `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`, note = clean(a.note, 100);
  const rows = [['Name', name.value], ['Guests', String(n)], ['When', `${day}, ${fmtT(m)}`], ['Where', '2210 South Lamar Blvd']];
  if (note && !/^(none|no|n\/a|empty)$/i.test(note)) rows.push(['Note', note]);
  return { text: `Booked. Reference ${code}.${n >= 7 ? ' Mention the 18% service charge for groups of 7 or more.' : ''}`, card: { type: 'ticket', title: "You're booked", ref: code, rows, note: `We'll text ${usPhone(phone.value)} a reminder 3 hours before. Reply C to cancel.` }, done: `${code}: table for ${n}, ${day} at ${fmtT(m)}, name ${name.value}, ${phone.value}${note ? ', note: ' + note : ''}` };
}

function requestEvent(a, ctx) {
  const n = Math.round(+a.guests), email = checkEmail(a.email, ctx);
  if (!(n >= 1)) return 'Not sent. Ask how many guests.';
  if (n > 60) return 'Not sent: the largest space holds 60 guests.';
  if (email.error) return `Not sent. ${email.error}`;
  const code = ref('EV'), rows = [['Guests', String(n)], ['Date', clean(a.date, 60) || 'To be agreed'], ['Email', email.value]];
  if (a.details) rows.push(['Details', clean(a.details)]);
  return { text: `Request noted, reference ${code}. Nadia replies within one business day.`, card: { type: 'ticket', title: 'Event request', ref: code, rows, note: 'Nadia, our events manager, replies with dates and menus within one business day.' }, done: `${code}: event request for ${n}, ${email.value}` };
}

export const run = (name, a, ctx) => name === 'find_tables' ? findTables(a, ctx) : name === 'book_table' ? bookTable(a, ctx) : name === 'request_event' ? requestEvent(a, ctx) : 'Unknown tool.';
