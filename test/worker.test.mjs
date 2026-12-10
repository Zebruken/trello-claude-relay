import assert from 'assert';
import worker, { isClComment } from '../src/worker.js';

assert.ok(isClComment({ type: 'commentCard', data: { text: 'CL> do the thing' } }));
assert.ok(isClComment({ type: 'commentCard', data: { text: '  CL> leading space' } }));
assert.ok(!isClComment({ type: 'commentCard', data: { text: 'RE> [ref:12345678] answer' } }));
assert.ok(!isClComment({ type: 'commentCard', data: { text: 'NA> next action' } }));
assert.ok(!isClComment({ type: 'updateCard', data: { text: 'CL> not a comment' } }));
assert.ok(!isClComment(null));

const env = { HOOK_KEY: 'k', ROUTINE_ID: 'trig_x', ROUTINE_TOKEN: 'tok' };
const fired = [];
globalThis.fetch = async (u, o) => { fired.push({ u, o }); return { status: 200, text: async () => '{}' }; };
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const R = (path, method, body) => new Request('https://x.dev' + path, { method, body: body && JSON.stringify(body) });

assert.strictEqual((await worker.fetch(R('/trello/wrong', 'HEAD'), env, ctx)).status, 404);
assert.strictEqual((await worker.fetch(R('/trello/k', 'HEAD'), env, ctx)).status, 200);
assert.strictEqual(await (await worker.fetch(R('/trello/k', 'POST', { action: { type: 'commentCard', data: { text: 'RE> x' } } }), env, ctx)).text(), 'ignored');
assert.strictEqual(fired.length, 0);
const r = await worker.fetch(R('/trello/k', 'POST', { action: { type: 'commentCard', data: { text: 'CL> go', card: { id: 'c1', name: 'Card' } } } }), env, ctx);
assert.strictEqual(await r.text(), 'queued');
await Promise.all(waits);
assert.strictEqual(fired.length, 1);
assert.ok(fired[0].u.endsWith('/routines/trig_x/fire'));
assert.strictEqual(fired[0].o.headers.Authorization, 'Bearer tok');
assert.strictEqual(fired[0].o.headers['anthropic-beta'], 'experimental-cc-routine-2026-04-01');
console.log('relay tests passed');
