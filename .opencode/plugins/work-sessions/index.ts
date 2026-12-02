import { Plugin } from "@opencode/plugin";
import { readFileSync } from "node:fs";

const DISCORD_API = "https://discord.com/api/v10";
const FORUM_NAME = "work-sessions";
const MARKER = "[via Discord]";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

    async function postWorkSession(text) {
      const { forum, tag } = await getForum();
      const title =
        (text
          .split("\n")
          .map((line) => line.trim())
          .find(Boolean) ?? "New work session")
          .replace(/\s+/g, " ")
          .slice(0, 80) || "New work session";

      const clipped = text.length > 1200 ? `${text.slice(0, 1199)}…` : text;
      const content = [
        "🔨 **Work session started**",
        "**Prompt:**",
        clipped,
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
        await discord(`/channels/${forum.id}/threads`, {
          method: "POST",
          body: JSON.stringify(body),
        });
      } catch (error) {
        if (tag && error.status === 400) {
          delete body.applied_tags;
          await discord(`/channels/${forum.id}/threads`, {
            method: "POST",
            body: JSON.stringify(body),
          });
          return;
        }
        throw error;
      }
    }

    const registration = await ctx.session.hook("prompt", async (event) => {
      try {
        const text = event.prompt?.text?.trim();
        if (!text || text.startsWith("/") || text.includes(MARKER)) return;

        const sessionID = event.sessionID;
        if (!sessionID) return;
        if (await ctx.storage.get(`posted/${sessionID}`)) return;

        const session = await ctx.session.get({ sessionID }).catch(() => null);
        const parentID = (session as any)?.parentID ?? (session as any)?.parent_id;
        if (parentID) return;

        const created = (session as any)?.time?.created ?? (session as any)?.created ?? (session as any)?.createdAt;
        if (typeof created === "number" && created < loadedAt - 5000) return;

        const messages = await ctx.session.context({ sessionID }).catch(() => []);
        if (messages.length > 0) return;

        await postWorkSession(text);
        await ctx.storage.set(`posted/${sessionID}`, Date.now());
      } catch (error) {
        console.error(`[work-sessions] ${error.message}`);
      }
    });

    console.log("[work-sessions] plugin loaded");
    return async () => {
      await registration.dispose();
    };
  },
});
