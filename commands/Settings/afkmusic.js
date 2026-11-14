const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
module.exports = {
    name: "afkmusic",
    category: "Settings",
    aliases: ["awayfromkeyboard"],
    cooldown: 10,
    usage: "afkmusic",
    description: "Toggles if the Current Cola should be stated on 'afk' or not [DEFAULT: false]",
    memberpermissions: ['Administrador'],
    parameters: { type: "music", activeplayer: true },
    type: "music",
    run: async (client, message, args, user, text, prefix, player) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            await player.set(`afk`, !player.get(`afk`));
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setColor(es.color)
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .setTitle(eval(client.la[ls]["cmds"]["settings"]["afk"]["variable1"]))
                        .setDescription(eval(client.la[ls]["cmds"]["settings"]["afk"]["variable2"])),
                ],
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setColor(es.wrongcolor)
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["settings"]["afk"]["variable3"])),
                ],
            });
        }
    },
};
/**
 * @INFO
 * Bot Coded by Melodia | https://github?.com/melodiabl/discord-js-lavalink-Music-Bot-erela-js
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 */
