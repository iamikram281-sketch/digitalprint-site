// Browser side of the AI assistants: keeps the conversation and asks /api/chat.
// ask() returns null when the AI cannot answer; the page then uses its built-in answers.
export function createAI(site) {
  const history = [], done = [];
  let notes = [];
  let offUntil = 0;
  const pad = n => String(n).padStart(2, '0');
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  return {
    say(role, text) { history.push({ role, text: String(text).slice(0, role === 'user' ? 500 : 900) }); if (history.length > 40) history.shift(); },
    async ask() {
      if (Date.now() < offUntil) return null;
      try {
        const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ site, now: now(), messages: history.slice(-24), done, notes }), signal: AbortSignal.timeout(24000) });
        if (!r.ok) { const e = await r.json().catch(() => ({})); offUntil = Date.now() + (e.error === 'limit' ? 36e5 : 6e4); return null; }
        const a = await r.json();
        if (!a.reply) return null;
        done.push(...(a.done || []));
        notes = notes.concat(a.notes || []).slice(-2);
        return a;
      } catch { offUntil = Date.now() + 6e4; return null; }
    },
  };
}
// The confirmation card, built without innerHTML because it holds what the visitor typed.
export function ticket(c) {
  const el = (t, x, cls) => { const e = document.createElement(t); if (cls) e.className = cls; if (x) e.textContent = x; return e; };
  const t = el('div', '', 'ticket'), top = el('div', c.title, 't1'), dl = el('dl');
  top.append(el('small', c.ref));
  c.rows.forEach(([k, v]) => dl.append(el('dt', k), el('dd', v)));
  t.append(top, dl, el('div', c.note, 't2'));
  return t;
}
// Used by the built-in answers: is this a name, or is the visitor saying something else?
export function looksLikeName(t) {
  return /^[\p{L}\p{M}'’.\- ]{2,40}$/u.test(t) && t.trim().split(/\s+/).length <= 4 &&
    !/\b(not?|don'?t|doesn'?t|can'?t|cannot|won'?t|need|want|another|other|different|change|cancel|stop|time|day|later|earlier|today|tomorrow|what|when|why|how|who|where|is|are|please|sorry|help|yes|ok|okay|hello|price)\b/i.test(t);
}
