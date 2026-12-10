# trello-claude-relay

A Cloudflare Worker that lets a Trello comment start a Claude Code agent run.

I run my task system on a Trello board. When I want Claude to pick something up,
I comment on the card with a line starting `CL>` (for example
`CL> draft a reply to this and attach it`). A scheduled Claude Code routine
sweeps the board for those comments every hour. This relay removes the wait:
Trello's webhook hits the Worker, and if the action is a new `CL>` comment, the
Worker fires the routine's API trigger straight away.

```
Trello webhook ──► Worker /trello/<HOOK_KEY>
                     ├─ not a CL> comment ─► "ignored"
                     └─ CL> comment ─► 200 to Trello now,
                                       POST /routines/<id>/fire in the background
```

Design choices:

- **The relay never does the work.** It only says "run now". The routine
  re-reads the board itself, so a dropped or duplicated webhook can't cause a
  wrong action, and the hourly schedule stays as a backstop.
- **Answer Trello first.** The routine call runs in `ctx.waitUntil`, so Trello
  gets its response immediately and doesn't retry.
- **Unguessable callback path.** Trello webhooks aren't authenticated by default,
  so the endpoint lives under a secret path segment.

## Setup

```bash
npx wrangler secret put ROUTINE_ID
npx wrangler secret put ROUTINE_TOKEN
npx wrangler secret put HOOK_KEY
npx wrangler deploy
```

Then create a Trello webhook on the board with callback URL
`https://<your-worker>/trello/<HOOK_KEY>`.

## Test

```bash
npm test
```
