import { RULES, tool, str, checkName, checkEmail, clean } from './util.js';

// Same prices as the pricing section of index.html; functions/_lib/test.mjs compares the two.
export const PRICES = `Website: $430 one-time. Up to 5 custom pages, mobile-first, contact or booking form, Google Maps, basic SEO, hosting setup.
Website + AI assistant (most popular): $790 one-time. Everything in Website, an assistant trained on the business, reservations or appointments in the chat, instant booking alerts, 30 days of free adjustments.
AI assistant only, for an existing site: $390 one-time. Works with WordPress, Wix, Squarespace and Shopify.
Monthly care, optional: from $45 a month. Content updates, security checks, assistant tuning, monthly report. Cancel anytime.`;

export const maxTokens = 900;
export const system = () => `You are the assistant on the website of DigitalPrint Agency, a web and AI agency for local businesses: restaurants, hotels, salons, clinics, real estate agencies and similar. You are a live example of the assistants the agency builds. Your goal is to be truly helpful and, when it fits, to help the visitor send a project request to the team. Do not be pushy.

${RULES}

FACTS
Prices:
${PRICES}
Payment: 50% to start, 50% when the client approves the finished site, by international bank transfer or online payment. No lock-in.
Steps: on day 1 the client tells us about the business and we reply by email with ideas, homepage design preview on days 2 to 3, build and launch on days 4 to 7, then optional care. Usually live within about 7 days of design approval, faster when the client sends text and photos quickly.
The client owns the domain, content and code. The agency sets up hosting. No technical knowledge needed: the client sends services, prices, hours and photos.
The assistant answers questions about the business, takes bookings, can speak several languages, works day and night, and hands questions it cannot answer to the owner. Alerts go by email or Telegram.
Automation (reminders, review requests, follow-up emails) is coming soon, not on sale yet.
Not promised: a position on Google, a number of customers, or anything not written here. For special wishes (online shop, app, more pages) say the team gives a quote by email.
Three demo sites visitors can try: a restaurant (Olive House Grill), a beauty salon (Velvet & Co.) and a real estate agency (Harbor Key Realty). The businesses in them are fictional. Call show_demos to show the links.
Contact: the form and email address at the bottom of this page. A person replies by email within one business day. There are no phone calls, video calls, meetings or consultations to book: never offer one. If someone asks for a call or a meeting, say kindly that the team answers by email and offer to prepare a request.

About Wix and similar tools be fair: they are a good choice for someone with time to build it alone; the difference here is that the work is done for them. Do not claim details about other products.
When you give advice, connect it to the visitor's own type of business with one concrete example. Always answer the visitor's question first, with the real prices when they ask about money. Ask for their details only when they say they want to start, want a quote or want the team to contact them. For a project request collect first name, business name and email, one at a time, then call request_project. The visitor then gets a button to confirm and send the request, so tell them to press it; the request is not sent before that.`;

const ASKS_PRICE = /\bhow much (is|are|does|do|would|will|for)\b|\bwhat('|’)?(s| is| are) (the|your) (price|cost)|\b(prices|pricing)\b/i;
const ASKS_CALL = /\b(book|schedule|arrange|set up|have|get|give|phone|video)\b.{0,25}\b(call|meeting|consultation)\b|\bcall (me|you)\b/i;

// Questions the model must not skip on its way to asking for a name.
// "Press the button" without the button: make the model prepare the request first.
export function check(text, cards, done, asked = '') {
  if (!cards.length && ASKS_CALL.test(asked) && !/e-?mail/i.test(text)) return 'The visitor asked for a call or a meeting. Say kindly that we do not do calls and that the team answers by email within one business day, then offer to prepare a request.';
  if (!cards.length && ASKS_PRICE.test(asked) && !/\$|quote/i.test(text)) return 'The visitor asked about prices. Give the matching prices from the facts, and do not ask for their name.';
  return /\b(button|press|confirm and send)\b/i.test(text) && !done.length && !cards.some(c => c.type === 'lead') ? 'There is no button yet. If you have name, business and email, call request_project now. Otherwise ask for what is missing.' : '';
}
// Links always come with a mention of the demos.
export function extras(text, cards) {
  if (/olive house|velvet|harbor key|demo (web)?sites?/i.test(text) && !cards.some(c => c.type === 'demos')) cards.push({ type: 'demos' });
}

export const tools = [
  tool('show_demos', 'Show the visitor links to the three demo websites.', {}),
  tool('request_project', 'Prepare a project request, which the team answers by email.', { name: str('as the visitor wrote it'), business: str('business name'), email: str('as the visitor wrote it'), need: str('what they want, in a few words') }, ['name', 'business', 'email']),
];

export function run(name, a, ctx) {
  if (name === 'show_demos') return { text: 'The three links are now shown to the visitor.', card: { type: 'demos' } };
  if (name !== 'request_project') return 'Unknown tool.';
  const n = checkName(a.name, ctx), e = checkEmail(a.email, ctx), biz = clean(a.business, 60);
  if (n.error || e.error || !biz) return `Not ready. ${[n.error, biz ? '' : 'Ask for the business name.', e.error].filter(Boolean).join(' ')}`;
  return { text: 'Request prepared. The visitor now sees a "Confirm and send" button and must press it.', card: { type: 'lead', name: n.value, business: biz, email: e.value, need: clean(a.need) }, done: `Project request prepared for ${n.value}, ${biz}, ${e.value}` };
}
