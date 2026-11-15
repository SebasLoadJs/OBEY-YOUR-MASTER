const obeyUi = require("../../services/assets/system")
const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { swap_pages, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "serveravatar",
    aliases: ["savatar", "guildavatar", "gavatar"],
    category: "Info",
    description: "Shows the ServerAvatar",
    usage: "serveravatar",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            message.reply({
                embeds: [
                    new Discord.EmbedBuilder()
                        .setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.serveravatar.author, { servername: message.guild.name }), iconURL: message.guild.iconURL(), url: "https://github.com/SebasLoadJs" }))
                        .setColor(es.color)
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> PNG"), value: `[\`LINK\`](${message.guild.iconURL()})`, inline: true })
                        .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> JPEG"), value: `[\`LINK\`](${message.guild.iconURL()})`, inline: true })
                        .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> WEBP"), value: `[\`LINK\`](${message.guild.iconURL()})`, inline: true })
                        .setURL(
                            message.guild.iconURL()
                        )
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setImage(
                            message.guild.iconURL({
                                size: 256,
                            })
                        ),
                ],
            });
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
