import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(HERE, '..', 'data');
const DATA_PATH = join(DATA_DIR, 'deadlines.json');

function emptyState() {
  return { items: [], nextId: 1, messageId: null };
}

function load() {
  if (!existsSync(DATA_PATH)) return emptyState();
  try {
    const parsed = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      nextId: Number.isInteger(parsed.nextId) && parsed.nextId > 0 ? parsed.nextId : 1,
      messageId: typeof parsed.messageId === 'string' ? parsed.messageId : null,
    };
  } catch {
    return emptyState();
  }
}

function save(state) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DATA_PATH, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

export function parseDue(input) {
  const value = String(input || '').trim();
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
  if (!match) throw new Error('Use `YYYY-MM-DD` or `YYYY-MM-DD HH:mm`.');
  const [, year, month, day, hour, minute] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    hour === undefined ? 12 : Number(hour),
    minute === undefined ? 0 : Number(minute),
    0,
    0,
  );
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day) ||
    (hour !== undefined && (date.getHours() !== Number(hour) || date.getMinutes() !== Number(minute)))
  ) {
    throw new Error('That date or time is not valid.');
  }
  if (date.getTime() < Date.now() - 86_400_000) {
    throw new Error('That deadline is in the past.');
  }
  return { ts: date.getTime(), display: value };
}

export function formatDeadlines(state, now = Date.now()) {
  const header = `📅 **Team deadlines**\nUpdated <t:${Math.floor(now / 1000)}:R>`;
  const sorted = [...state.items].sort((a, b) => a.dueTs - b.dueTs);
  if (sorted.length === 0) {
    return `${header}\n\nNo deadlines yet. Use \`/deadline add\` in #bot-commands.`;
  }
  const lines = sorted.map((item) => {
    const owner = item.owner ? ` — ${item.owner}` : '';
    const link = item.link ? ` — [link](${item.link})` : '';
    return `• **${item.title}** — due \`${item.due}\`${owner}${link} — \`id:${item.id}\``;
  });
  let content = `${header}\n\n${lines.join('\n')}\n\n-# This message updates automatically. Pin it for quick access.`;
  if (content.length > 1900) content = `${content.slice(0, 1880)}…`;
  return content;
}

export async function findTextChannel(guild, name) {
  let channel = guild.channels.cache.find((item) => item.name === name && item.isTextBased?.());
  if (!channel) {
    await guild.channels.fetch();
    channel = guild.channels.cache.find((item) => item.name === name && item.isTextBased?.());
  }
  if (!channel) throw new Error(`I can’t find #${name}.`);
  return channel;
}

export async function syncDeadlineMessage(guild, state) {
  const channel = await findTextChannel(guild, 'deadlines');
  const content = formatDeadlines(state);
  let message = null;

  if (state.messageId) {
    try {
      message = await channel.messages.fetch(state.messageId);
      await message.edit({ content, allowedMentions: { parse: [] } });
    } catch {
      message = null;
    }
  }

  if (!message) {
    message = await channel.send({ content, allowedMentions: { parse: [] } });
    state.messageId = message.id;
    save(state);
  }
  return message;
}

export async function addDeadline({ title, due, owner, link, userId }, guild) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('A title is required.');
  if (cleanTitle.length > 100) throw new Error('Keep the title under 100 characters.');
  const cleanLink = String(link || '').trim();
  if (cleanLink && !/^https?:\/\//i.test(cleanLink)) throw new Error('The link must start with http:// or https://.');
  const parsed = parseDue(due);

  const state = load();
  if (state.items.length >= 100) throw new Error('The deadline list is full (100 items).');
  const item = {
    id: state.nextId,
    title: cleanTitle,
    due: parsed.display,
    dueTs: parsed.ts,
    owner: String(owner || '').trim().slice(0, 50),
    link: cleanLink.slice(0, 300),
    createdBy: userId,
    createdAt: Date.now(),
  };
  state.nextId += 1;
  state.items.push(item);
  save(state);
  await syncDeadlineMessage(guild, state);
  return item;
}

export async function removeDeadline(id, guild) {
  const state = load();
  const index = state.items.findIndex((item) => item.id === id);
  if (index < 0) throw new Error(`No deadline with id ${id}.`);
  const [item] = state.items.splice(index, 1);
  save(state);
  await syncDeadlineMessage(guild, state);
  return item;
}

export function listDeadlines() {
  return load();
}
