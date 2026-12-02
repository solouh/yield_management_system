import { Plugin } from "@opencode/plugin";
import { readFileSync } from "node:fs";

const DISCORD_API = "https://discord.com/api/v10";
const FORUM_NAME = "work-sessions";
const MARKER = "[via Discord]";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanTitle(value) {
  return (
    String(value || "")
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/^TASK:\s*/i, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "New work session"
  );
}

export default Plugin.define({
  id: "yieldtrack.work-sessions",
  async setup(ctx) {
    const envPath = `${process.env.LOCALAPPDATA}\\YieldTrackBot\\.env`;
    let token;
    let guildId;
    try {
      const env = readFileSync(envPath, "utf8");
      token = env.match(/^DISCORD_TOKEN=(.*)$/m)?.[1]?.trim();
      guildId = env.match(/^DISCORD_GUILD_ID=(.*)$/m)?.[1]?.trim();
    } catch (error) {
      console.error(`[work-sessions] cannot read ${envPath}: ${error.message}`);
      return;
    }
    if (!token || !guildId) {
      console.error("[work-sessions] DISCORD_TOKEN or DISCORD_GUILD_ID missing");
      return;
    }

    const loadedAt = Date.now();
    let cachedForum = null;
    const watchers = new Map();
    const pending = new Set();

    async function discord(path, options = {}) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const response = await fetch(`${DISCORD_API}${path}`, {
          ...options,
          headers: {
            Authorization: `Bot ${token}`,
            "Content-Type": "application/json",
          },
        });
        if (response.status === 429) {
          const info = await response.json().catch(() => ({}));
          await sleep(Math.max(500, (Number(info.retry_after) || 1) * 1000 + 250));
          continue;
        }
        if (!response.ok) {
          const text = await response.text().catch(() => "");
          const error = new Error(`${options.method ?? "GET"} ${path} -> ${response.status}: ${text}`);
          error.status = response.status;
          throw error;
        }
        return response.status === 204 ? null : response.json();
      }
      throw new Error("Discord rate limit did not clear");
    }

    async function getForum() {
      if (cachedForum) return cachedForum;
      const channels = await discord(`/guilds/${guildId}/channels`);
      const forum = channels.find((channel) => channel.name === FORUM_NAME && channel.type === 15);
      if (!forum) throw new Error(`#${FORUM_NAME} forum not found`);
      const tag = (forum.available_tags ?? []).find((item) => item.name.toLowerCase() === "in progress");
      cachedForum = { forum, tag };
      return cachedForum;
    }

    async function postWorkSession(title) {
      const { forum, tag } = await getForum();
      const content = [
        "🔨 **Work session started**",
        `**Task:** ${title}`,
        "",
        `**Repo:** ${ctx.location.directory}`,
        `**Started:** <t:${Math.floor(Date.now() / 1000)}:R>`,
        "",
        "If this affects your work, reply in this thread.",
      ].join("\n");

      const body = {
        name: title,
        auto_archive_duration: 1440,
        message: {
          content,
          allowed_mentions: { parse: [] },
        },
      };
      if (tag) body.applied_tags = [tag.id];

      try {
        return await discord(`/channels/${forum.id}/threads`, {
          method: "POST",
          body: JSON.stringify(body),
        });
      } catch (error) {
        if (tag && error.status === 400) {
          delete body.applied_tags;
          return discord(`/channels/${forum.id}/threads`, {
            method: "POST",
            body: JSON.stringify(body),
          });
        }
        throw error;
      }
    }

    async function setTag(sessionID, tagName) {
      const threadID = await ctx.storage.get(`thread/${sessionID}`);
      if (!threadID) return;
      const { forum } = await getForum();
      const tag = (forum.available_tags ?? []).find(
        (item) => item.name.toLowerCase() === tagName.toLowerCase(),
      );
      if (!tag) return;
      await discord(`/channels/${threadID}`, {
        method: "PATCH",
        body: JSON.stringify({ applied_tags: [tag.id] }),
      });
    }

    function startStatusWatch(sessionID) {
      const existing = watchers.get(sessionID);
      if (existing) clearInterval(existing);
      const startedAt = Date.now();
      const timer = setInterval(async () => {
        try {
          const session = await ctx.session.get({ sessionID });
          const idle = (session as any)?.time?.idle;
          const busy = (session as any)?.time?.busy;
          const outcome = (session as any)?.outcome;
          if (idle && (!busy || busy <= idle) && outcome === "succeeded") {
            await setTag(sessionID, "Done");
            clearInterval(timer);
            watchers.delete(sessionID);
          } else if (Date.now() - startedAt > 2 * 60 * 60 * 1000) {
            clearInterval(timer);
            watchers.delete(sessionID);
          }
        } catch (error) {
          console.error(`[work-sessions] status watch: ${error.message}`);
          clearInterval(timer);
          watchers.delete(sessionID);
        }
      }, 5000);
      watchers.set(sessionID, timer);
    }

    async function preparePost(sessionID, fallbackText) {
      if (pending.has(sessionID)) return;
      pending.add(sessionID);
      try {
        let title = "";
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const session = await ctx.session.get({ sessionID }).catch(() => null);
          title = (session as any)?.title?.trim() ?? "";
          if (title && !/^new session$/i.test(title)) break;
          await sleep(1000);
        }
        const finalTitle = cleanTitle(title || fallbackText);
        const thread = await postWorkSession(finalTitle);
        await ctx.storage.set(`posted/${sessionID}`, Date.now());
        if (thread?.id) await ctx.storage.set(`thread/${sessionID}`, thread.id);
        startStatusWatch(sessionID);
      } catch (error) {
        console.error(`[work-sessions] post: ${error.message}`);
      } finally {
        pending.delete(sessionID);
      }
    }

    const registration = await ctx.session.hook("prompt", async (event) => {
      try {
        const text = event.prompt?.text?.trim();
        if (!text || text.startsWith("/") || text.includes(MARKER)) return;

        const sessionID = event.sessionID;
        if (!sessionID) return;
        if (pending.has(sessionID)) return;
        const posted = await ctx.storage.get(`posted/${sessionID}`);
        if (posted) {
          await setTag(sessionID, "In progress").catch((error) =>
            console.error(`[work-sessions] in-progress tag: ${error.message}`),
          );
          startStatusWatch(sessionID);
          return;
        }

        const session = await ctx.session.get({ sessionID }).catch(() => null);
        const parentID = (session as any)?.parentID ?? (session as any)?.parent_id;
        const created = (session as any)?.time?.created ?? (session as any)?.created ?? (session as any)?.createdAt;
        if (parentID) return;
        if (typeof created === "number" && created < loadedAt - 5000) return;

        const messages = await ctx.session.context({ sessionID }).catch(() => []);
        if (messages.length > 0) return;

        void preparePost(sessionID, text);
      } catch (error) {
        console.error(`[work-sessions] ${error.message}`);
      }
    });

    console.log("[work-sessions] plugin loaded");
    return async () => {
      for (const timer of watchers.values()) clearInterval(timer);
      watchers.clear();
      await registration.dispose();
    };
  },
});
