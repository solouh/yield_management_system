import {
  ApplicationCommandOptionType,
  Client,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
} from 'discord.js';
import { askOpenCode, clearSession, getSession, setSession } from './opencode.mjs';
import { addDeadline, findTextChannel, listDeadlines, removeDeadline } from './deadlines.mjs';

const TOKEN = process.env.DISCORD_TOKEN?.trim();
const GUILD_ID = process.env.DISCORD_GUILD_ID?.trim();
const ALLOWED_CHANNEL = (process.env.ALLOWED_CHANNEL || 'bot-commands').trim().toLowerCase();
const ALLOWED_ROLE_IDS = (process.env.ALLOWED_ROLE_IDS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const MAX_CONCURRENT = Math.max(1, Number(process.env.MAX_CONCURRENT) || 2);
const COOLDOWN_MS = Math.max(0, Number(process.env.REQUEST_COOLDOWN_SECONDS) || 30) * 1000;
const DAILY_CAP = Math.max(1, Number(process.env.MAX_REQUESTS_PER_DAY) || 50);
const COMMAND_COOLDOWN_MS = Math.max(0, Number(process.env.COMMAND_COOLDOWN_SECONDS) || 5) * 1000;
const THREAD_COOLDOWN_MS = Math.max(0, Number(process.env.THREAD_COOLDOWN_SECONDS) || 60) * 1000;

if (!TOKEN) {
  console.error('DISCORD_TOKEN is missing. Run run.cmd and add the bot token to .env.');
  process.exit(1);
}
if (!GUILD_ID) {
  console.error('DISCORD_GUILD_ID is missing. Add the Capstone server ID to .env.');
  process.exit(1);
}

const STANDUP_PROMPT = [
  '🧍 **Weekly async standup**',
  '1. What did you finish since the last check-in?',
  '2. What are you doing next?',
  '3. Any blockers?',
].join('\n');

const MEETING_TEMPLATE = [
  '📝 **Meeting notes**',
  '**Date:**',
  '**Attendees:**',
  '**Agenda:**',
  '1.',
  '**Decisions:**',
  '- [ ] ',
  '**Action items:**',
  '- [ ] @person — task — due',
  '**Blockers:**',
  '**Next meeting:**',
].join('\n');

const COMMANDS = [
  {
    name: 'ask',
    description: 'Ask the YieldTrack OpenCode project assistant',
    options: [
      {
        type: ApplicationCommandOptionType.String,
        name: 'question',
        description: 'What do you want to ask about the project?',
        required: true,
        max_length: 1900,
      },
    ],
  },
  {
    name: 'deadline',
    description: 'Manage team deadlines',
    options: [
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: 'add',
        description: 'Add a team deadline',
        options: [
          {
            type: ApplicationCommandOptionType.String,
            name: 'title',
            description: 'What is due?',
            required: true,
            max_length: 100,
          },
          {
            type: ApplicationCommandOptionType.String,
            name: 'due',
            description: 'YYYY-MM-DD or YYYY-MM-DD HH:mm',
            required: true,
            max_length: 20,
          },
          {
            type: ApplicationCommandOptionType.String,
            name: 'owner',
            description: 'Who owns it?',
            required: false,
            max_length: 50,
          },
          {
            type: ApplicationCommandOptionType.String,
            name: 'link',
            description: 'Optional link',
            required: false,
            max_length: 300,
          },
        ],
      },
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: 'list',
        description: 'Show the deadline count and link',
      },
      {
        type: ApplicationCommandOptionType.Subcommand,
        name: 'remove',
        description: 'Remove a deadline by id',
        options: [
          {
            type: ApplicationCommandOptionType.Integer,
            name: 'id',
            description: 'Deadline id from #deadlines',
            required: true,
            min_value: 1,
          },
        ],
      },
    ],
  },
  {
    name: 'standup',
    description: 'Start a weekly async standup thread in #standup',
  },
  {
    name: 'meeting',
    description: 'Start a meeting-notes thread in #meeting-notes',
    options: [
      {
        type: ApplicationCommandOptionType.String,
        name: 'title',
        description: 'Optional meeting title',
        required: false,
        max_length: 80,
      },
    ],
  },
  {
    name: 'help',
    description: 'List the bot commands',
  },
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const cooldowns = new Map();
const actionCooldowns = new Map();
let usage = { day: dayKey(), count: 0 };
let active = 0;

function dayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

function threadName(question) {
  const clean = question.replace(/\s+/g, ' ').trim();
  return `❓ ${clean.slice(0, 80) || 'OpenCode question'}`;
}

function splitMessage(text, limit = 1900) {
  const chunks = [];
  let rest = text.trim();
  while (rest.length > limit) {
    let cut = rest.lastIndexOf('\n', limit);
    if (cut < limit * 0.5) cut = rest.lastIndexOf(' ', limit);
    if (cut < limit * 0.5) cut = limit;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function ephemeral(interaction, content) {
  if (interaction.deferred || interaction.replied) {
    await interaction.followUp({ content, ephemeral: true }).catch(() => {});
  } else {
    await interaction.reply({ content, ephemeral: true }).catch(() => {});
  }
}

function allowedChannel(interaction) {
  const channel = interaction.channel;
  if (!channel) return false;
  const ownName = (channel.name || '').toLowerCase();
  if (ownName.includes(ALLOWED_CHANNEL)) return true;
  if (channel.isThread?.()) {
    return (channel.parent?.name || '').toLowerCase().includes(ALLOWED_CHANNEL);
  }
  return false;
}

async function guard(interaction) {
  if (!interaction.inGuild() || interaction.guildId !== GUILD_ID) {
    await ephemeral(interaction, 'This command only works in the Capstone server.');
    return false;
  }

  const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
  if (ALLOWED_ROLE_IDS.length > 0 && !isAdmin) {
    const hasRole = ALLOWED_ROLE_IDS.some((roleId) => interaction.member?.roles?.cache?.has(roleId));
    if (!hasRole) {
      await ephemeral(interaction, 'You do not have a role allowed to use the project assistant.');
      return false;
    }
  }

  if (!allowedChannel(interaction)) {
    await ephemeral(interaction, `Use commands in #${ALLOWED_CHANNEL}, or in a thread under it.`);
    return false;
  }

  return true;
}

function checkActionCooldown(interaction, milliseconds) {
  const key = `${interaction.commandName}:${interaction.user.id}`;
  const last = actionCooldowns.get(key) || 0;
  const now = Date.now();
  if (now - last < milliseconds) return Math.ceil((milliseconds - (now - last)) / 1000);
  actionCooldowns.set(key, now);
  return 0;
}

async function handleAsk(interaction) {
  if (!(await guard(interaction))) return;

  const now = Date.now();
  const last = cooldowns.get(interaction.user.id) || 0;
  if (now - last < COOLDOWN_MS) {
    const seconds = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
    await ephemeral(interaction, `Give it ${seconds}s before asking again.`);
    return;
  }

  if (usage.day !== dayKey()) usage = { day: dayKey(), count: 0 };
  if (usage.count >= DAILY_CAP) {
    await ephemeral(interaction, 'The daily question limit has been reached. Try again tomorrow.');
    return;
  }

  if (active >= MAX_CONCURRENT) {
    await ephemeral(interaction, 'The assistant is busy with other questions. Try again in a minute.');
    return;
  }

  const question = interaction.options.getString('question', true).trim();
  cooldowns.set(interaction.user.id, now);
  usage.count += 1;
  active += 1;

  let thread = interaction.channel?.isThread?.() ? interaction.channel : null;
  let placeholder = null;
  let newThread = false;

  try {
    await interaction.deferReply();

    if (!thread) {
      thread = await interaction.channel.threads.create({
        name: threadName(question),
        autoArchiveDuration: 1440,
        reason: `OpenCode question by ${interaction.user.tag}`,
      });
      newThread = true;
      await interaction.editReply({ content: `Answering in ${thread}` });
      placeholder = await thread.send({ content: 'Thinking…' });
    } else {
      await interaction.editReply({ content: 'Thinking…' });
    }

    let sessionId = getSession(thread.id);
    let result = await askOpenCode({ prompt: question, sessionId });

    if (!result.text && sessionId && result.error && /session/i.test(result.error)) {
      log(`Session ${sessionId} was not usable; retrying without it.`);
      clearSession(thread.id);
      sessionId = null;
      result = await askOpenCode({ prompt: question });
    }

    if (result.sessionId) setSession(thread.id, result.sessionId);
    if (!result.text) throw new Error(result.error || 'The assistant returned no answer.');

    log(
      `Answered for ${interaction.user.tag} in #${thread.name} via ${result.sessionId || 'new session'}` +
        ` (${result.tools.length} tool${result.tools.length === 1 ? '' : 's'}, $${result.cost.toFixed(4)})`,
    );

    const answer = `${result.text}\n\n-# OpenCode · DeepSeek V4.1 Flash`;
    const chunks = splitMessage(answer);
    const allowedMentions = { parse: [] };

    if (newThread && placeholder) {
      await placeholder.edit({ content: chunks[0], allowedMentions });
    } else {
      await interaction.editReply({ content: chunks[0], allowedMentions });
    }
    for (const chunk of chunks.slice(1)) {
      await thread.send({ content: chunk, allowedMentions });
    }
  } catch (error) {
    log(`Question failed: ${error.message}`);
    const message = `⚠️ ${error.message}`.slice(0, 1900);
    try {
      if (placeholder) {
        await placeholder.edit({ content: message });
      } else if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: message });
      } else {
        await interaction.reply({ content: message, ephemeral: true });
      }
    } catch {
      // The interaction or thread may have expired.
    }
  } finally {
    active -= 1;
  }
}

async function handleDeadline(interaction) {
  if (!(await guard(interaction))) return;

  const wait = checkActionCooldown(interaction, COMMAND_COOLDOWN_MS);
  if (wait > 0) {
    await ephemeral(interaction, `Wait ${wait}s before using /deadline again.`);
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  await interaction.deferReply({ ephemeral: true });

  try {
    if (subcommand === 'add') {
      const item = await addDeadline(
        {
          title: interaction.options.getString('title', true),
          due: interaction.options.getString('due', true),
          owner: interaction.options.getString('owner') || '',
          link: interaction.options.getString('link') || '',
          userId: interaction.user.id,
        },
        interaction.guild,
      );
      await interaction.editReply({
        content: `Added deadline \`id:${item.id}\` — **${item.title}** — due \`${item.due}\`.\nThe list in #deadlines was updated; pin it once for quick access.`,
      });
      return;
    }

    if (subcommand === 'list') {
      const state = listDeadlines();
      const channel = await findTextChannel(interaction.guild, 'deadlines');
      const content = state.items.length
        ? `${state.items.length} deadline${state.items.length === 1 ? '' : 's'}. See <#${channel.id}>.`
        : 'No deadlines yet. Use `/deadline add` to create one.';
      await interaction.editReply({ content });
      return;
    }

    if (subcommand === 'remove') {
      const id = interaction.options.getInteger('id', true);
      const state = listDeadlines();
      const item = state.items.find((entry) => entry.id === id);
      if (!item) throw new Error(`No deadline with id ${id}.`);
      const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
      if (item.createdBy !== interaction.user.id && !isAdmin) {
        throw new Error('Only the person who created this deadline (or an admin) can remove it.');
      }
      await removeDeadline(id, interaction.guild);
      await interaction.editReply({ content: `Removed \`id:${id}\` — **${item.title}**.` });
    }
  } catch (error) {
    await interaction.editReply({ content: `⚠️ ${error.message}`.slice(0, 1900) }).catch(() => {});
  }
}

async function handleStandup(interaction) {
  if (!(await guard(interaction))) return;
  const wait = checkActionCooldown(interaction, THREAD_COOLDOWN_MS);
  if (wait > 0) {
    await ephemeral(interaction, `Wait ${wait}s before starting another standup thread.`);
    return;
  }
  await interaction.deferReply({ ephemeral: true });

  try {
    const channel = await findTextChannel(interaction.guild, 'standup');
    const thread = await channel.threads.create({
      name: `Standup ${localDate()}`,
      autoArchiveDuration: 1440,
      reason: `Standup started by ${interaction.user.tag}`,
    });
    await thread.send({ content: STANDUP_PROMPT, allowedMentions: { parse: [] } });
    await interaction.editReply({ content: `Started ${thread}.` });
  } catch (error) {
    await interaction.editReply({ content: `⚠️ ${error.message}`.slice(0, 1900) }).catch(() => {});
  }
}

async function handleMeeting(interaction) {
  if (!(await guard(interaction))) return;
  const wait = checkActionCooldown(interaction, THREAD_COOLDOWN_MS);
  if (wait > 0) {
    await ephemeral(interaction, `Wait ${wait}s before starting another meeting thread.`);
    return;
  }
  const title = interaction.options.getString('title');
  await interaction.deferReply({ ephemeral: true });

  try {
    const channel = await findTextChannel(interaction.guild, 'meeting-notes');
    const name = (title?.trim() || `Meeting ${localDate()}`).slice(0, 80);
    const thread = await channel.threads.create({
      name,
      autoArchiveDuration: 1440,
      reason: `Meeting started by ${interaction.user.tag}`,
    });
    await thread.send({ content: MEETING_TEMPLATE, allowedMentions: { parse: [] } });
    await interaction.editReply({ content: `Started ${thread}.` });
  } catch (error) {
    await interaction.editReply({ content: `⚠️ ${error.message}`.slice(0, 1900) }).catch(() => {});
  }
}

async function handleHelp(interaction) {
  if (!(await guard(interaction))) return;
  const content = [
    '**YieldTrack bot commands**',
    '`/ask question:...` — ask the OpenCode/DeepSeek project assistant',
    '`/deadline add title:... due:YYYY-MM-DD [owner] [link]` — add a deadline',
    '`/deadline list` — show the deadline count and link',
    '`/deadline remove id:...` — remove a deadline',
    '`/standup` — start an async standup thread',
    '`/meeting [title]` — start a meeting-notes thread',
  ].join('\n');
  await interaction.reply({ content, ephemeral: true });
}

client.once(Events.ClientReady, async (readyClient) => {
  log(`Logged in as ${readyClient.user.tag}`);
  try {
    const guild = await readyClient.guilds.fetch(GUILD_ID);
    await guild.commands.set(COMMANDS);
    log(`Registered ${COMMANDS.length} commands in ${guild.name} (${guild.id})`);
  } catch (error) {
    log(`Could not register commands: ${error.message}. Is the bot invited with the applications.commands scope?`);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  switch (interaction.commandName) {
    case 'ask':
      await handleAsk(interaction);
      break;
    case 'deadline':
      await handleDeadline(interaction);
      break;
    case 'standup':
      await handleStandup(interaction);
      break;
    case 'meeting':
      await handleMeeting(interaction);
      break;
    case 'help':
      await handleHelp(interaction);
      break;
    default:
      break;
  }
});

client.on(Events.Error, (error) => log(`Discord error: ${error.message}`));

process.on('SIGINT', async () => {
  log('Shutting down.');
  await client.destroy();
  process.exit(0);
});

await client.login(TOKEN);
