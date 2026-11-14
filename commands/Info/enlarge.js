const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const { handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "enlarge",
    aliases: ["enlargeemoji"],
    category: "Info",
    description: "Make the Emoji, just larger",
    usage: "enlarge <EMOJI>",
    type: "util",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let hasEmoteRegex = /<a?:.+:\d+>/gm;
            let emoteRegex = /<:.+:(\d+)>/gm;
            let animatedEmoteRegex = /<a:.+:(\d+)>/gm;

            if (!message.content.match(hasEmoteRegex))
                return message.reply(handlemsg(client.la[ls].cmds.info.enlarge.error1));
            if ((emoji = emoteRegex.exec(message))) {
                let url = "https://cdn.discordapp.com/emojis/" + emoji[1] + ".png?v=1";
                let attachment = new Discord.AttachmentBuilder(url, "emoji?.png");
                message.reply({ files: [attachment] });
            } else if ((emoji = animatedEmoteRegex.exec(message))) {
                let url2 = "https://cdn.discordapp.com/emojis/" + emoji[1] + ".gif?v=1";
                let attachment2 = new Discord.AttachmentBuilder(url2, "emoji?.gif");
                message.reply({ files: [attachment2] });
            } else {
                return message.reply(handlemsg(client.la[ls].cmds.info.enlarge.error2));
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"])),
                ],
            });
        }
    },
};
/**
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 */
