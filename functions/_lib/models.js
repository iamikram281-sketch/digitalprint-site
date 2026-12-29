// The free AI models, best first. When one has used its daily share or fails, the next one answers.
//   1. gpt-oss-120b at Cloudflare   about 18 answers a day (170 neurons each)
//   2. the same model at Groq       about 35 answers a day   \
//   3. qwen3.8-27b at Groq          about 35 answers a day    } only when the secret GROQ_API_KEY is set
//   4. gpt-oss-20b at Groq          about 35 answers a day   /
//   5. gemma-4-26b at Cloudflare    about 150 answers a day (40 neurons each)
// Cloudflare gives 10,000 neurons a day (reset 00:00 UTC). Groq gives 100 requests and 200,000 tokens
// a day for each model, does not train on the messages and does not keep them by default.
export const SMART_NEURONS = 3000;
export const DAY_NEURONS = 9000;   // stop a little before Cloudflare's free limit
const GROQ = 'https://api.groq.com/openai/v1/chat/completions';

const cloudflare = (id, options, until, ms) => ({ id, options, until, ms });
const groq = (id, options, ms) => ({ id, options, ms, groq: true });
export const MODELS = [
  cloudflare('@cf/openai/gpt-oss-120b', { reasoning_effort: 'low' }, SMART_NEURONS, 11000),
  groq('openai/gpt-oss-120b', { reasoning_effort: 'low', include_reasoning: false }, 8000),
  groq('qwen/qwen3.8-27b', { reasoning_effort: 'none' }, 8000),
  groq('openai/gpt-oss-20b', { reasoning_effort: 'low', include_reasoning: false }, 8000),
  cloudflare('@cf/google/gemma-4-26b-a4b-it', { chat_template_kwargs: { enable_thinking: false } }, DAY_NEURONS, 20000),
];

// Groq says how long to wait after "too many requests"; until then this copy of the code skips the model.
const resting = new Map();
export const available = (env, neurons, now = Date.now()) =>
  MODELS.filter(m => m.groq ? env.GROQ_API_KEY && (resting.get(m.id) || 0) <= now : env.AI && neurons < m.until);

export async function run(env, model, { messages, tools, max_tokens, ms, session }) {
  const input = { messages, ...(tools ? { tools } : {}), temperature: 0.4, ...model.options };
  const signal = AbortSignal.timeout(Math.min(ms, model.ms));
  if (!model.groq) {
    const r = await env.AI.run(model.id, { ...input, max_tokens }, { signal, extraHeaders: { 'x-session-affinity': session } });
    return { msg: message(r), neurons: r.usage?.neurons || 0 };
  }
  const r = await fetch(GROQ, { method: 'POST', signal, headers: { authorization: `Bearer ${env.GROQ_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: model.id, ...input, max_completion_tokens: max_tokens }) });
  if (!r.ok) {
    const wait = Number(r.headers.get('retry-after')) || 60;
    if (r.status === 429) resting.set(model.id, Date.now() + Math.min(wait, 3600) * 1000);
    if (r.status === 401) resting.set(model.id, Date.now() + 600000);
    throw new Error(`groq ${r.status} ${(await r.text()).slice(0, 200)}`);
  }
  return { msg: message(await r.json()), neurons: 0 };
}
function message(r) {
  const m = r?.choices?.[0]?.message;
  if (!m) throw new Error('no message');
  return m;
}
