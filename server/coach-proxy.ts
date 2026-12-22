/**
 * Optional AI coach proxy — Cloudflare Worker.
 *
 * The app NEVER holds an API key. If you want AI answers in the Coach, deploy this worker,
 * store your key as a secret, and paste the worker URL into Coach → settings.
 *
 *   npm create cloudflare@latest coach-proxy   (choose "Hello World" worker, TypeScript)
 *   replace src/index.ts with this file
 *   npx wrangler secret put ANTHROPIC_API_KEY
 *   npx wrangler secret put ALLOWED_ORIGIN      (e.g. https://your-app.pages.dev)
 *   npx wrangler deploy
 *
 * The app sends { message, context } where context is an anonymous training summary
 * (level, goals, limitations, equipment, totals, weekly consistency, 14-day volume, targets).
 */

interface Env {
  ANTHROPIC_API_KEY: string;
  ALLOWED_ORIGIN: string;
  MODEL?: string;
}

const SYSTEM = `You are the coach inside "Become a God", a personal home bodyweight training app.
Rules:
- Use ONLY the training data in the provided context. Never invent records, measurements or progress. If data is missing, say so.
- Never diagnose medical conditions. For chest pain, dizziness, fainting, breathlessness at rest, numbness, sharp or joint pain, tell the user to stop exercising and seek medical help (in the UK: 999 for emergencies, NHS 111 otherwise).
- No promises of results by a date. Spot reduction of fat is not possible; visible abs depend mainly on body-fat level.
- Respect the user's limitations and equipment. Prefer progressions that are safe and gradual.
- Be concise, practical and direct. Plain text, short lists.`;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || origin !== env.ALLOWED_ORIGIN) return new Response('Forbidden', { status: 403, headers: cors });

    let body: { message?: string; context?: unknown };
    try {
      body = await req.json();
    } catch {
      return new Response('Bad JSON', { status: 400, headers: cors });
    }
    const message = String(body.message ?? '').slice(0, 2000);
    if (!message) return new Response('Missing message', { status: 400, headers: cors });
    const context = JSON.stringify(body.context ?? {}).slice(0, 8000);

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: env.MODEL ?? 'claude-sonnet-5-5',
        max_tokens: 700,
        system: SYSTEM,
        messages: [{ role: 'user', content: `Training context (JSON):\n${context}\n\nQuestion: ${message}` }],
      }),
    });
    if (!r.ok) return new Response(JSON.stringify({ error: `Upstream ${r.status}` }), { status: 502, headers: { ...cors, 'content-type': 'application/json' } });
    const data = (await r.json()) as { content?: { type: string; text?: string }[] };
    const reply = (data.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return new Response(JSON.stringify({ reply }), { headers: { ...cors, 'content-type': 'application/json' } });
  },
};
