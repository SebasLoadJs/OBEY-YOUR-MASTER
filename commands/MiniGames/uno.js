const obeyMeta = require("../../services/presentation/metadata")
//const { DiscordUNO } = require("discord-uno");
//const discordUNO = new DiscordUNO("#2f3136");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const fetch = require("node-fetch");
module.exports = {
    name: "uno",
    aliases: ["cardgame"],
    category: "MiniGames",
    description: "Allows you to play a Game of UNO",
    usage: "uno --> Play the Game",
    type: "buttons",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "MINIGAMES")) {
            return message.reply({ embeds: [
                new EmbedBuilder()
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setTitle(client.la[ls].common.disabled.title)
                    .setDescription(
                        require(`${process.cwd()}/bot/runtime/functions`).handlemsg(client.la[ls].common.disabled.description, {
                            prefix: prefix,
                        })
                    )] }
            );
        }
        return message.reply("**Due to legal Reasons, This Comando got disabled!** :cry:");
    },
};
