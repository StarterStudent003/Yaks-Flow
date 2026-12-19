// Supabase Edge Function: last-option
// Reads one chart screenshot and returns entry, stop loss and targets as JSON.
// FREE option: a Google Gemini key from aistudio.google.com, saved as the Supabase secret GEMINI_API_KEY.
// Paid option: an Anthropic key, saved as ANTHROPIC_API_KEY. If both exist, Gemini is used.
// The key lives ONLY here on the server. It is never in the app.
// Every call is checked on the server: signed in, administrator, two-factor done, and under the daily limit.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const SYSTEM = `You read one forex or gold chart screenshot for a trader who did no analysis today.
Rules:
- Read prices ONLY from the price scale and labels visible in the picture. Never guess or invent a price.
- If the price scale is not readable, return readable=false and nothing else useful.
- Prefer a clean continuation or a reaction at an obvious level. If there is no clear trade, return bias="wait".
- Stop loss goes beyond the invalidation level. Aim for at least 1:2 to the first target. Targets sit at visible levels.
- Reply with ONE JSON object and no other text, in exactly this shape:
{"readable":true,"bias":"buy"|"sell"|"wait","pair":"EURUSD","timeframe":"H1","lastPrice":0,"axisMin":0,"axisMax":0,"entry":0,"stopLoss":0,"tp1":0,"tp2":0,"rationale":"max 3 short sentences","warnings":["short strings"]}
- axisMin and axisMax are the lowest and highest prices printed on the price scale.
- Numbers must be plain numbers, not strings. Use null for anything you cannot read.`;

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // Opening the function address in a browser shows this, so you can check it is deployed.
  if (req.method === 'GET') return json({ ok: true, fn: 'last-option' });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'signin' }, 401);
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const gem = Deno.env.get('GEMINI_API_KEY');
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!url || !anon) return json({ error: 'server' }, 500);
  if (!gem && !key) return json({ error: 'no-key' }, 503);

  // The caller's own session decides everything. No service-role key is used here.
  const sb = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const limit = Number(Deno.env.get('LAST_OPTION_DAILY_LIMIT') ?? '10') || 10;
  const take = await sb.rpc('last_option_take', { p_limit: limit });
  if (take.error || !take.data || take.data.ok !== true) {
    const reason = take.data?.reason ?? 'not-allowed';
    return json({ error: reason, left: 0 }, reason === 'limit' ? 429 : 403);
  }

  const refund = async () => { try { await sb.rpc('last_option_refund'); } catch { /* ignore */ } };

  let body: { image?: string; mediaType?: string; pair?: string; timeframe?: string };
  try { body = await req.json(); } catch { await refund(); return json({ error: 'bad-request' }, 400); }
  const media = body.mediaType === 'image/png' ? 'image/png' : 'image/jpeg';
  const image = typeof body.image === 'string' ? body.image : '';
  if (!/^[A-Za-z0-9+/=]+$/.test(image) || image.length < 2000 || image.length > 5_000_000) {
    await refund(); return json({ error: 'bad-image' }, 400);
  }
  const pair = String(body.pair ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  const tf = String(body.timeframe ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

  const prompt = 'The trader says this is ' + (pair || 'a pair') + (tf ? ' on ' + tf : '') + '. Read the picture and answer with the JSON only.';
  let text = '';

  if (gem) {
    // Free route. The first model that exists for this key is used.
    const models = [...new Set([Deno.env.get('GEMINI_MODEL') ?? '', 'gemini-2.5-flash', 'gemini-2.0-flash'].filter(Boolean))];
    let fail = 'upstream';
    for (const m of models) {
      let r: Response;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
          method: 'POST',
          headers: { 'x-goog-api-key': gem, 'content-type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: SYSTEM }] },
            contents: [{ role: 'user', parts: [{ inline_data: { mime_type: media, data: image } }, { text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1200, responseMimeType: 'application/json' },
          }),
        });
      } catch { fail = 'upstream'; break; }
      if (r.status === 404) { fail = 'upstream'; continue; }
      if (r.status === 429) { fail = 'busy'; break; }
      if (r.status === 400 || r.status === 401 || r.status === 403) {
        const t = await r.text();
        fail = /API key|API_KEY|permission/i.test(t) ? 'bad-key' : 'upstream';
        break;
      }
      if (!r.ok) { fail = 'upstream'; break; }
      const d = await r.json();
      const parts = d?.candidates?.[0]?.content?.parts;
      text = Array.isArray(parts) ? parts.map((x: { text?: string }) => x.text ?? '').join('\n') : '';
      if (!text) fail = 'empty';
      break;
    }
    if (!text) { await refund(); return json({ error: fail }, fail === 'busy' ? 429 : 502); }
    return json({ text, left: take.data.left ?? null });
  }

  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('LAST_OPTION_MODEL') ?? 'claude-sonnet-5-5',
        max_tokens: 900,
        system: SYSTEM,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: media, data: image } },
            { type: 'text', text: prompt },
          ],
        }],
      }),
    });
  } catch {
    await refund(); return json({ error: 'upstream' }, 502);
  }
  if (!res.ok) { await refund(); return json({ error: res.status === 401 ? 'bad-key' : 'upstream' }, 502); }
  const data = await res.json();
  text = Array.isArray(data?.content) ? data.content.filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n') : '';
  if (!text) { await refund(); return json({ error: 'empty' }, 502); }
  return json({ text, left: take.data.left ?? null });
}

// Answers every browser pre-check by allowing whatever headers it asks about, so newer app versions are never blocked.
Deno.serve(async (req: Request) => {
  const res = await handle(req);
  const h = new Headers(res.headers);
  h.set('Access-Control-Allow-Origin', '*');
  h.set('Access-Control-Allow-Headers', req.headers.get('access-control-request-headers') ?? CORS['Access-Control-Allow-Headers']);
  h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  return new Response(res.body, { status: res.status, headers: h });
});
