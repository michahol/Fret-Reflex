// Cloudflare Pages Function: GET/POST /api/scores
// Needs a KV namespace bound as SCORES (Pages project → Settings → Bindings → KV namespace).
const BOARD = /^(blitz|tempo|money|daily-\d{4}-\d{1,2}-\d{1,2})$/;
const MAX = { blitz: 300, tempo: 400, money: 1000000, daily: 2000 };
const LADDER = new Set([100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000]);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  if (!env.SCORES) return json({ error: 'Leaderboard storage is not connected yet.' }, 503);
  const board = new URL(request.url).searchParams.get('board') || '';
  if (!BOARD.test(board)) return json({ error: 'Unknown board' }, 400);
  const top = (await env.SCORES.get('b:' + board, 'json')) || [];
  return json({ board, top: top.slice(0, 25).map(({ name, score }) => ({ name, score })) });
}

export async function onRequestPost({ request, env }) {
  if (!env.SCORES) return json({ error: 'Leaderboard storage is not connected yet.' }, 503);
  let d;
  try { d = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const board = String(d.board || '');
  if (!BOARD.test(board)) return json({ error: 'Unknown board' }, 400);
  const name = String(d.name || '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-']/gu, '').trim().slice(0, 16);
  if (!name) return json({ error: 'Name required' }, 400);
  const kind = board.startsWith('daily') ? 'daily' : board;
  const score = Math.floor(Number(d.score));
  if (!Number.isFinite(score) || score <= 0 || score > MAX[kind]) return json({ error: 'Score out of range' }, 400);
  if (kind === 'money' && !LADDER.has(score)) return json({ error: 'Not a ladder amount' }, 400);

  // Light rate limit: 12 posts per minute per IP
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const rk = 'rl:' + ip;
  const n = Number((await env.SCORES.get(rk)) || 0);
  if (n >= 12) return json({ error: 'Slow down' }, 429);
  await env.SCORES.put(rk, String(n + 1), { expirationTtl: 60 });

  const k = 'b:' + board;
  const top = (await env.SCORES.get(k, 'json')) || [];
  const i = top.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
  if (i >= 0) {
    if (top[i].score >= score) return json({ ok: true, kept: top[i].score });
    top.splice(i, 1);
  }
  top.push({ name, score, at: Date.now() });
  top.sort((a, b) => b.score - a.score || a.at - b.at);
  const keep = top.slice(0, 50);
  await env.SCORES.put(k, JSON.stringify(keep), kind === 'daily' ? { expirationTtl: 60 * 60 * 24 * 14 } : undefined);
  return json({ ok: true });
}
