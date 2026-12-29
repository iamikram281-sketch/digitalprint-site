// One turn of conversation: ask the model, run the tools it asks for, ask again, return the answer.
import * as salon from './salon.js';
import * as restaurant from './restaurant.js';
import * as realestate from './realestate.js';
import * as agency from './agency.js';
import { dayHints } from './util.js';

export const SITES = { salon, restaurant, realestate, agency };
const STEPS = 5;

export function parseReply(raw) {
  let text = String(raw || '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\u2011/g, '-').replace(/ ?\u2014 ?/g, ', ').replace(/<think>[\s\S]*?<\/think>/g, '').trim(), chips = [];
  const m = /\[\[([^\[\]]*)\]\]/.exec(text);
  if (m) chips = m[1].split('|').map(s => s.trim()).filter(s => s && s.length <= 60).slice(0, 5);
  text = text.replace(/\[\[[\s\S]*?(\]\]|$)/g, '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  // no buttons under a question that has to be typed
  if (/\b(name|mobile|phone|number|email)\b[^.!?]*\?\s*$/i.test(text)) chips = [];
  return { text: text.slice(0, 1500), chips };
}
const args = v => { if (v && typeof v === 'object') return v; try { return JSON.parse(v) || {}; } catch { return {}; } };
const CLAIM = /\b(you('|’)?re (all )?(booked|set)|(is|are|all) booked( in)?\b|booking is confirmed|i('|’)?ve booked)/i;

// Clock times in a text, as minutes after midnight on a 12-hour dial ("3:30 pm" and "15:30" are the same).
export function timesIn(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b|\b(\d{1,2}):(\d{2})\b/gi)) {
    const h = +(m[1] ?? m[4]), mm = +(m[2] ?? m[5] ?? 0);
    if (h < 24 && mm < 60) out.add((h % 12) * 60 + mm);
  }
  return out;
}

export async function converse({ site, now, messages, done, notes = [], callModel }) {
  const brain = SITES[site];
  const ctx = { now, userText: messages.filter(m => m.role === 'user').map(m => m.content).join('\n') };
  const sys = brain.system(now) + (done.length ? `\nAlready made in this chat:\n${done.join('\n')}` : '')
    + (notes.length ? `\nYour earlier look-ups in this chat (look up again if the wishes changed):\n${notes.join('\n')}` : '');
  const last = messages.at(-1), hint = brain.closed ? dayHints(last.content, now, brain.closed) : '';
  const log = [{ role: 'system', content: sys }, ...messages.slice(0, -1), { ...last, content: last.content + hint }];
  const cards = [], made = [], found = []; let nudged = false, corrected = false;
  // times the assistant may mention: from the facts, from the visitor and from look-ups
  const known = timesIn([sys, ...messages.filter(m => m.role === 'user').map(m => m.content)].join('\n'));
  for (let step = 0; step < STEPS; step++) {
    // on the last step the model gets no tools, so it has to answer
    const msg = await callModel(log, step < STEPS - 1 ? brain.tools : undefined, brain.maxTokens);
    const calls = (msg.tool_calls || []).slice(0, 4);
    if (calls.length && step < STEPS - 1) {
      const list = calls.map((c, i) => ({ id: c.id || `call_${step}_${i}`, type: 'function', function: { name: c.function?.name || c.name || '', arguments: JSON.stringify(args(c.function?.arguments ?? c.arguments)) } }));
      log.push({ role: 'assistant', content: msg.content || '', tool_calls: list });
      for (const c of list) {
        let r; try { r = brain.run(c.function.name, JSON.parse(c.function.arguments), ctx); } catch { r = 'The tool failed. Answer without it.'; }
        if (typeof r === 'object') {
          // a corrected booking or a second set of homes replaces the first one of this turn
          const same = cards.findIndex(x => x.type === r.card.type); if (same >= 0) cards.splice(same, 1);
          cards.push(r.card); if (r.done) made.push(r.done); r = r.text;
        }
        else if (/^find_/.test(c.function.name)) found.push(r.slice(0, 600));
        timesIn(r).forEach(t => known.add(t));
        log.push({ role: 'tool', tool_call_id: c.id, content: r });
      }
      continue;
    }
    const { text, chips } = parseReply(msg.content);
    if (!text) { if (cards.length) return { reply: 'Here you go.', chips, cards, done: made, notes: found }; throw new Error('empty answer'); }
    // the model says it booked something, but no booking was made: make it do the real thing
    if (!nudged && !made.length && !done.length && site !== 'agency' && CLAIM.test(text)) {
      nudged = true;
      log.push({ role: 'assistant', content: text }, { role: 'user', content: '(System check: nothing has been booked yet. If you have every detail, call the booking tool now. Otherwise ask for what is missing. Do not mention this check.)' });
      continue;
    }
    // the model offers a time it did not look up: make it look
    const loose = site === 'agency' ? [] : [...timesIn(text + ' ' + chips.join(' '))].filter(t => !known.has(t));
    if (loose.length && !made.length) {
      if (nudged) throw new Error('unchecked times');
      nudged = true;
      log.push({ role: 'assistant', content: text }, { role: 'user', content: '(System check: you mentioned times you have not looked up. Call the look-up tool now, then answer the visitor again using only times it returns. Do not mention this check.)' });
      continue;
    }
    const wrong = brain.check?.(text, cards, done, last.content);
    if (wrong) {
      if (corrected) throw new Error('unsafe answer');
      corrected = true;
      log.push({ role: 'assistant', content: text }, { role: 'user', content: `(System check: ${wrong} Answer the visitor again. Do not mention this check.)` });
      continue;
    }
    brain.extras?.(text, cards);
    // the real "Confirm and send" link is on the card
    return { reply: text, chips: cards.some(c => c.type === 'lead') ? chips.filter(c => !/confirm|send/i.test(c)) : chips, cards, done: made, notes: found };
  }
  throw new Error('no answer');
}
