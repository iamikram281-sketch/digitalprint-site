// One turn of conversation: ask the model, run the tools it asks for, ask again, return the answer.
import * as salon from './salon.js';
import * as restaurant from './restaurant.js';
import * as realestate from './realestate.js';
import * as agency from './agency.js';

export const SITES = { salon, restaurant, realestate, agency };
const STEPS = 5;

export function parseReply(raw) {
  let text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim(), chips = [];
  const m = /\[\[([^\[\]]*)\]\]/.exec(text);
  if (m) chips = m[1].split('|').map(s => s.trim()).filter(s => s && s.length <= 60).slice(0, 5);
  text = text.replace(/\[\[[\s\S]*?(\]\]|$)/g, '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  return { text: text.slice(0, 1500), chips };
}
const args = v => { if (v && typeof v === 'object') return v; try { return JSON.parse(v) || {}; } catch { return {}; } };
const CLAIM = /\b(you('|’)?re (all )?(booked|set)|(is|are|all) booked( in)?\b|booking is confirmed|i('|’)?ve booked)/i;

export async function converse({ site, now, messages, done, callModel }) {
  const brain = SITES[site];
  const ctx = { now, userText: messages.filter(m => m.role === 'user').map(m => m.content).join('\n') };
  const sys = brain.system(now) + (done.length ? `\nAlready made in this chat:\n${done.join('\n')}` : '');
  const log = [{ role: 'system', content: sys }, ...messages];
  const cards = [], made = []; let nudged = false;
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
        log.push({ role: 'tool', tool_call_id: c.id, content: r });
      }
      continue;
    }
    const { text, chips } = parseReply(msg.content);
    if (!text) { if (cards.length) return { reply: 'Here you go.', chips, cards, done: made }; throw new Error('empty answer'); }
    // the model says it booked something, but no booking was made: make it do the real thing
    if (!nudged && !made.length && !done.length && site !== 'agency' && CLAIM.test(text)) {
      nudged = true;
      log.push({ role: 'assistant', content: text }, { role: 'user', content: '(System check: nothing has been booked yet. If you have every detail, call the booking tool now. Otherwise ask for what is missing. Do not mention this check.)' });
      continue;
    }
    return { reply: text, chips, cards, done: made };
  }
  throw new Error('no answer');
}
