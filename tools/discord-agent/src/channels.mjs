export async function findTextChannel(guild, name) {
  let channel = guild.channels.cache.find((item) => item.name === name && item.isTextBased?.());
  if (!channel) {
    await guild.channels.fetch();
    channel = guild.channels.cache.find((item) => item.name === name && item.isTextBased?.());
  }
  if (!channel) throw new Error(`I can’t find #${name}.`);
  return channel;
}
