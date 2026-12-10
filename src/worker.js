// Trello webhook -> Claude routine relay.
// When a comment starting with "CL>" lands on the watched Trello board, start the
// "Trello CL> sweep" Claude Code routine immediately instead of waiting for its hourly run.
// The relay never answers anything itself: the routine re-reads the board and does the work.

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!env.HOOK_KEY || url.pathname !== '/trello/' + env.HOOK_KEY) return new Response('not found', { status: 404 });

    // Trello checks the callback URL with a HEAD request when the webhook is created.
    if (req.method === 'HEAD' || req.method === 'GET') return new Response('ok');
    if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

    let body;
    try { body = await req.json(); } catch (e) { return new Response('bad json', { status: 400 }); }

    const a = body && body.action;
    if (!isClComment(a)) return new Response('ignored');

    // Respond to Trello right away; fire the routine in the background.
    ctx.waitUntil(fireRoutine(env, a));
    return new Response('queued');
  }
};

export function isClComment(a) {
  if (!a || a.type !== 'commentCard') return false;
  const text = ((a.data && a.data.text) || '').trim();
  return /^CL>/.test(text);
}

async function fireRoutine(env, a) {
  if (!env.ROUTINE_TOKEN || !env.ROUTINE_ID) { console.log('ROUTINE_TOKEN or ROUTINE_ID not set; skipping'); return; }
  const card = (a.data && a.data.card) || {};
  const res = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${env.ROUTINE_ID}/fire`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.ROUTINE_TOKEN}`,
      'anthropic-beta': 'experimental-cc-routine-2026-04-01',
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text: `Trello relay: a new CL> comment was posted on card "${card.name || ''}" (${card.id || ''}). Run the sweep now.` })
  });
  console.log('fire', res.status, await res.text());
}
