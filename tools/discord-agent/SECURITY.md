# Security notes

The bot runs on your PC, so treat it as a small local service. It is built to be
**read-only and useful**, not to give Discord users control of the machine.

## What a Discord user can do

- Run `/ask`, `/standup`, `/help` in `#bot-commands`.
- Make the AI read files in this repository and answer questions about them.
- Consume model usage, within the configured limits.

## What a Discord user cannot do

- Edit, create or delete repository files.
- Run shell/PowerShell commands.
- Browse the web or use MCP servers (Figma, Supabase, Blender).
- Read outside the repository, or read `.env`, keys, certificates or `*secrets*`.
- Use DMs, mentions or commands outside `#bot-commands`.
- Use the bot in another server.
- Use it at all unless they have an allowed role (when `ALLOWED_ROLE_IDS` is set).

The OpenCode agent that enforces this is `.opencode/agents/discord.md`.

## Controls already in place

- **Read-only agent:** shell, edit, web, MCP, subagents, skills, Code Mode and
  external directories are denied. Reads are limited to this repository, with
  `.env`, `*.key`, `*.pem` and `*secrets*` denied.
- **Minimal Discord permissions:** the AI-only invite grants View Channels, Send
  Messages, Embed Links, Attach Files, Read Message History, Create Public
  Threads and Send Messages in Threads. No Administrator, Manage Channels,
  Manage Roles, Manage Webhooks, Kick or Ban.
- **Role allowlist:** `ALLOWED_ROLE_IDS` in `.env` limits use to Project Manager,
  System Developer, System Documents and Leadership. The server owner/admin
  bypasses it.
- **Channel lock:** commands only work in `#bot-commands` (and its threads).
- **Guild lock:** commands only work in the Capstone server.
- **Rate limits:** 30 seconds per user, 50 AI questions/day, 2 concurrent,
  5-minute timeout, 60 seconds between new standup threads.
- **Secret handling:** the bot token lives in
  `%LOCALAPPDATA%\YieldTrackBot\.env`, outside the repository, is never printed,
  and is stripped from the OpenCode child process environment. The agent also
  denies `.env`, key and certificate files inside the repository.
- **No shell interpolation:** Discord input is passed to the AI through stdin,
  never executed as a shell command.
- **No pings:** bot messages use `allowedMentions: { parse: [] }`.
- **Work-session prompts are posted to Discord:** the local
  `.opencode/plugins/work-sessions` plugin sends the first prompt of each new
  OpenCode session to `#work-sessions` so the team can see the task. Do not put
  secrets in prompts; they will be posted to the private server.

## Server checklist

1. In `%LOCALAPPDATA%\YieldTrackBot\.env`, set:
   ```env
   ALLOWED_ROLE_IDS=1577567624286445718,1577567759603339274,1577567829920850011,1577655513938796675
   ```
   Remove the line only if every member of the server should have access.
2. Switch the bot to AI-only permissions:
   https://discord.com/oauth2/authorize?client_id=1577651828605321307&scope=bot%20applications.commands&permissions=309237763072
   or turn off **Manage Channels** manually on the Capstone bot role.
3. Confirm the bot role has no **Administrator**, **Manage Roles**, **Manage
   Webhooks**, **Manage Channels**, **Kick** or **Ban**.
4. Run the bot from a normal Windows account, not an Administrator account.
5. Keep the server invite-only. Do not give team roles to people you do not
   trust with the repository.
6. Keep this repository free of real secrets. The AI reads repository files and
   sends the relevant content to the model provider.
7. Keep the token file outside the repository
   (`%LOCALAPPDATA%\YieldTrackBot\.env`), and run `npm audit` in
   `tools/discord-agent` after dependency updates.
8. Do not expose the OpenCode service port; it is a localhost service.

## Stronger isolation (optional)

For maximum safety, run the bot and OpenCode under a **separate standard Windows
user** or a **VM** that has only a clone of this repository and no personal files
or credentials. The read-only agent already blocks the main abuse paths, but a
separate account/VM limits the impact of any future bug in Node, Discord.js or
OpenCode.

## If something goes wrong

1. Stop the bot (`Ctrl+C` in its window).
2. Reset the Discord bot token in the Developer Portal.
3. Remove the bot from the server if needed and re-invite it.
4. Check the Discord audit log for unexpected actions.
5. Check `git status` in the repository for unexpected changes.
6. Rotate any other credential that may have been exposed.

## Residual risks

- The bot process runs under your Windows user. A vulnerability in a dependency
  could theoretically escape the read-only agent. Keep dependencies updated and
  run as a standard user.
- The AI provider receives repository content needed to answer questions. Do not
  ask it about secrets, and do not store secrets in the repository.
- A compromised Discord account with an allowed role can consume model usage and
  read the repository, within the limits above.
