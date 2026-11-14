const obeyUi = require("../../services/assets/system")
const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { GetUser, GetGlobalUser, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "serverbanner",
    aliases: ["sbanner"],
    category: "Info",
    description: "Get the Banner of the Servidor",
    usage: "serverbanner",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            if (message.guild.banner) {
                let embed = new Discord.EmbedBuilder()
                    .setTitle(`**${obeyUi.markup("icon.arrow-right")} SERVER BANNER:**`)
                    .setColor(es.color)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setDescription(
                        `[Download Link](${message.guild.bannerURL({ size: 1024 })})${message.guild.discoverySplash ? ` | [Link of Discovery Splash Image](${message.guild.discoverySplashURL({ size: 4096 })})` : ""}\n> This is the Image which is shown on the Top left Corner of this Server, where you see the Channels!`
                    )
                    .setImage(message.guild.bannerURL({ size: 4096 }));
                message.reply({ embeds: [embed] });
            } else {
                let embed = new Discord.EmbedBuilder()
                    .setTitle(`${obeyUi.markup("icon.error")} **This Servidor has no Banner!**`)
                    .setColor(es.color)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    );
                message.reply({ embeds: [embed] });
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
