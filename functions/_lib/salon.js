import { SERVICES, STYLISTS, NAILTECH, DAYS, MON, HOURS, fmtT, fmtDur, isOpen, svcById, stById, priceFor, makeDiary } from '../../demos/salon/data.js';
import { RULES, DEMO, DATE, TIME, tool, str, iso, addDays, daysBetween, parseDate, parseTime, hm, calendar, checkName, checkPhone, ref } from './util.js';

const AHEAD = 60;
const first = st => st.n.split(' ')[0];
const label = d => `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()]}`;

// First day a new colour client can come: 48 hours after the first chance to drop in for a patch test.
export function firstColourDay(now) {
  const h = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; ; i++) { const d = addDays(now, i); if (isOpen(d) && (i > 0 || h < HOURS[d.getDay()][1] - 15)) return addDays(d, 2); }
}

export const closed = d => !isOpen(d);
export const maxTokens = 900;
export const system = now => `You are the assistant of Velvet & Co., a colour-led hair salon at 214 Upper Street, Islington, London N1 1RL. You answer questions and book appointments. Write British English and use times like 3:30 pm.

${RULES}

FACTS
Services (id: name, price from, length, what it is):
${SERVICES.map(s => `${s.id}: ${s.n}, ${s.p == null ? 'priced at consultation' : s.p === 0 ? 'free' : '£' + s.p}, ${fmtDur(s.min)}. ${s.d}`).join('\n')}
Prices are for a Stylist (Sophie). Maya, as a Senior, costs 10% more and Hannah, as Creative Director, 20% more. Nails and brows have one price.
Team:
${STYLISTS.map(s => `${s.n} (${s.lvl}): ${s.spec}. ${s.bio} Day off besides Monday: ${s.off.map(o => DAYS[o]).join(', ')}.`).join('\n')}
Amara does nails and brows. Day off besides Monday: Wednesday.
Who suits what: colour, balayage and going blonde is Maya; a big change or a sharp bob is Hannah; curls, coils and waves is Sophie. Any stylist can do any hair service.
Hours: Monday closed; Tuesday and Wednesday 10 am to 7 pm; Thursday and Friday 10 am to 8 pm; Saturday 9 am to 6 pm; Sunday 11 am to 5 pm. Closed 25 and 26 December and 1 January.
Patch test: needed at least 48 hours before any colour for anyone new to colour here or who has not had colour here for 6 months. Free, 5 minutes, no appointment. Counting from now, a new colour client can have colour from ${label(firstColourDay(now))} (${iso(firstColourDay(now))}) on, not earlier; a free consultation or a cut is possible sooner.
Offer: new clients get 20% off their first colour, Tuesday to Thursday.
Consultations are free, 10 minutes, in the salon or by video call, and end with a firm price.
Moving or cancelling is free up to 24 hours before; later than that costs 50% of the service.
Children under 12: cut £22 with any stylist. Bridal hair and make-up in the salon or within 10 miles, starting with a trial from £120. Gift vouchers from £25, emailed at once, valid 12 months.
Products: Wella colour, Olaplex in every lightening service, retail shelf is vegan and cruelty-free (Davines, Bumble and bumble).
Getting here: 2 minutes' walk from Highbury & Islington station; buses 4, 19, 30 and 43; pay-and-display parking on Compton Terrace. Phone 020 7946 0321, email hello@velvetandco.com.
Allergies, pregnancy, scalp conditions: no medical advice. Say to mention it to the stylist, that a patch test is free, and to ask a doctor or pharmacist if worried.
${DEMO('Velvet & Co.')}

BOOKING
You need: service, stylist (or "any"), day, time, first name, mobile number. For colour, also ask once whether they have had colour here in the last 6 months, and if not, mention the patch test. The diary is open ${AHEAD} days ahead. To move an appointment made in this chat, look up times and call book again with the new time; it replaces the old one.

${calendar(now, closed)}`;

export const tools = [
  tool('find_times', 'Look up free appointment times in the salon diary. Call it whenever the visitor asks about availability, wants another time, or names a day or time.', {
    service: { type: 'string', enum: SERVICES.map(s => s.id) },
    stylist: { type: 'string', enum: ['any', ...STYLISTS.map(s => s.id)] },
    not_stylist: { type: 'string', enum: STYLISTS.map(s => s.id), description: 'a stylist the visitor does not want' },
    date: { ...DATE, description: 'YYYY-MM-DD from the calendar. Leave out for the first openings.' },
    date_to: { ...DATE, description: 'last day, when the visitor gives a range such as "next week"' },
    after: { ...TIME, description: 'earliest start, 24-hour HH:MM' },
    before: { ...TIME, description: 'latest start, 24-hour HH:MM' },
  }, ['service']),
  tool('book', 'Book the appointment. Only once the visitor has chosen a time and given their name and mobile number.', {
    service: { type: 'string', enum: SERVICES.map(s => s.id) },
    stylist: { type: 'string', enum: ['any', ...STYLISTS.map(s => s.id)] },
    date: DATE, time: TIME, name: str('as the visitor wrote it'), phone: str('as the visitor wrote it'),
    needs_patch_test: { type: 'boolean', description: 'true when it is a colour service and the visitor is new to colour here' },
  }, ['service', 'stylist', 'date', 'time', 'name', 'phone']),
];

const team = (svc, a) => svc.g === 'nails' ? [NAILTECH] : a.stylist && a.stylist !== 'any' && stById(a.stylist) ? [stById(a.stylist)] : STYLISTS.filter(s => s.id !== a.not_stylist);

function findTimes(a, ctx) {
  const svc = svcById(a.service); if (!svc) return 'Unknown service id.';
  const diary = makeDiary(ctx.now), who = team(svc, a);
  let from = parseDate(a.date) || addDays(ctx.now, 0);
  if (daysBetween(ctx.now, from) < 0) return 'That date is in the past.';
  if (daysBetween(ctx.now, from) > AHEAD) return `The diary is only open ${AHEAD} days ahead, until ${label(addDays(ctx.now, AHEAD))}.`;
  const to = parseDate(a.date_to) || (a.date ? from : addDays(from, 7));
  const lo = parseTime(a.after) ?? 0, hi = parseTime(a.before) ?? 1440;
  const look = (d0, d1, lo, hi, max) => {
    const out = [];
    for (let d = d0; daysBetween(d, d1) >= 0 && out.length < max && daysBetween(ctx.now, d) <= AHEAD; d = addDays(d, 1))
      for (const st of who) { const s = diary.slots(d, st, svc).filter(m => m >= lo && m <= hi); if (s.length) out.push(`${first(st)}, ${label(d)} (${iso(d)}): ${s.map(hm).join(', ')}`); }
    return out;
  };
  const price = who.map(st => `${first(st)} ${svc.p == null ? 'quoted at consultation' : svc.p === 0 ? 'free' : 'from £' + priceFor(svc, st.id === 'nails' ? null : st)}`).join(', ');
  const hits = look(from, to, lo, hi, 6);
  if (hits.length) return `Free start times for ${svc.n} (${fmtDur(svc.min)}; ${price}):\n${hits.join('\n')}${a.date && iso(from) === iso(to) && who.some(s => s.off.includes(from.getDay())) ? `\nNot working that day: ${who.filter(s => s.off.includes(from.getDay())).map(first).join(', ')}.` : ''}`;
  const why = iso(from) !== iso(to) ? 'Nothing free in that range.' : !isOpen(from) ? `The salon is closed on ${label(from)}.` : who.every(s => s.off.includes(from.getDay())) ? `${who.map(first).join(' and ')} is off on ${DAYS[from.getDay()]}s.` : `Nothing free on ${label(from)} at that time.`;
  const near = [...(a.date && (lo || hi < 1440) ? look(from, to, 0, 1440, 3) : []), ...look(addDays(from, 1), addDays(from, 10), lo, hi, 4)];
  const others = who.length === 1 && svc.g !== 'nails' ? STYLISTS.filter(s => s !== who[0] && s.id !== a.not_stylist).map(s => [s, diary.slots(from, s, svc).filter(m => m >= lo && m <= hi)]).filter(x => x[1].length).map(([s, t]) => `${first(s)}, ${label(from)} (${iso(from)}): ${t.map(hm).join(', ')}`) : [];
  return `${why} Closest alternatives:\n${[...others, ...near].slice(0, 6).join('\n') || 'none, suggest calling the salon'}`;
}

function book(a, ctx) {
  const svc = svcById(a.service), d = parseDate(a.date), m = parseTime(a.time);
  if (!svc || !d || m === null) return 'Not booked: service, date or time is not valid.';
  const name = checkName(a.name, ctx), phone = checkPhone(a.phone, ctx);
  const ok = daysBetween(ctx.now, d) >= 0 && daysBetween(ctx.now, d) <= AHEAD;
  const st = ok && team(svc, a).find(s => makeDiary(ctx.now).slots(d, s, svc).includes(m));
  if (!st) return `Not booked: ${hm(m)} on ${label(d)} is not free. ${findTimes({ ...a, after: undefined, before: undefined }, ctx)}`;
  if (name.error || phone.error) return `Not booked. ${[name.error, phone.error].filter(Boolean).join(' ')}`;
  if (svc.colour && a.needs_patch_test && daysBetween(firstColourDay(ctx.now), d) < 0) return `Not booked: a new colour client needs a patch test at least 48 hours before, so the first possible day is ${label(firstColourDay(ctx.now))}. Offer times from that day on.`;
  const pr = priceFor(svc, st.id === 'nails' ? null : st), code = ref('VC'), n = phone.value;
  const nice = n.length === 11 ? n.slice(0, 5) + ' ' + n.slice(5) : n.startsWith('44') ? '+' + n : n;
  const day = `${DAYS[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
  const card = { type: 'ticket', title: "You're booked in", ref: code, rows: [['Service', svc.n], ['With', st.n], ['When', `${day}, ${fmtT(m)} to ${fmtT(m + svc.min)}`], ['Price', pr === 0 ? 'Free' : pr ? 'From £' + pr : 'Quoted at consultation'], ['Name', name.value]], note: `Reminder to ${nice} the day before. Free to move up to 24 hours ahead.` };
  if (svc.colour && a.needs_patch_test) card.note += ' Pop in for your free patch test at least 48 hours before.';
  return { text: `Booked. Reference ${code}.`, card, done: `${code}: ${svc.n} with ${first(st)}, ${day} at ${fmtT(m)}, for ${name.value}, ${n}` };
}

export const run = (name, a, ctx) => name === 'find_times' ? findTimes(a, ctx) : name === 'book' ? book(a, ctx) : 'Unknown tool.';
