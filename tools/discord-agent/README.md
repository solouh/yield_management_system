# YieldTrack Discord agent

`/ask` bot backed by the local OpenCode service and **DeepSeek V4.1 Flash**.
It runs on the same PC as OpenCode and uses the read-only `discord` agent in
`.opencode/agents/discord.md`.

See [SECURITY.md](SECURITY.md) for the trust model and hardening checklist.

## Prerequisites

- Node 20+ (this repo uses Node 24)
- OpenCode installed, logged in, and able to run `opencode run`
- The bot invited with **View Channels, Send Messages, Embed Links, Attach Files,
  Read Message History, Create Public Threads, Send Messages in Threads**, and the
  `applications.commands` scope

Invite URL:

```text
https://discord.com/oauth2/authorize?client_id=1577651828605321307&scope=bot%20applications.commands&permissions=309237763072
```

The bot token that was pasted in chat must be reset first:
Developer Portal → your application → **Bot** → **Reset Token**.

## Setup

```bat
cd tools\discord-agent
run.cmd
```

The first run creates `%LOCALAPPDATA%\YieldTrackBot\.env` from `.env.example`
and opens Notepad. Set `DISCORD_TOKEN` to the new token, save, close Notepad,
then run `run.cmd` again. Keep `DISCORD_GUILD_ID` and `OPENCODE_CWD` as they
are. The token file lives outside the repository.

In Discord, use the commands in `#bot-commands`:

```text
/ask question: How does the yield calculation work?
/deadline add title: Submit report due: 2026-12-15 owner: Maria link: https://...
/deadline list
/deadline remove id: 1
/standup
/meeting title: Weekly sync
/help
```

`/ask` creates a thread for a new question; running `/ask` again in that thread
continues the OpenCode session. `/deadline` maintains a single list message in
`#deadlines` — pin it once. Deadline data is stored in `data/deadlines.json`
and is gitignored.

## Behaviour

- Read-only agent: it can read, glob and grep the repository; it cannot edit
  files, run shell commands, fetch the web, use MCP servers, or read `.env`.
- Limits: 30 seconds per user, 100 questions per day, 2 concurrent requests,
  5 minute timeout. All configurable in `.env`.
- The bot is online while `run.cmd` is open. For 24/7 use, deploy it and OpenCode
  to a machine that stays on.
- `sessions.json` stores the OpenCode session per Discord thread and is
  gitignored. Delete it to reset all conversations.
- Never commit `.env`; it contains the bot token.
