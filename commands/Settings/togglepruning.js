const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require("../../services/assets/legacy");
module.exports = {
    name: "togglepruning",
    aliases: ["toggleprunning", "pruning", "prunning", "toggeldebug", "debug"],
    category: "Settings",
    description:
        "Toggles pruning. If its true a message of playing a new track will be sent, even if your afk. If false it wont send any message if a new Pista plays! | Default: true aka send new Pista information",
    usage: "togglepruning",
    memberpermissions: ['Administrador'],
    type: "music",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            client.settings.ensure(message.guild.id, {
                playmsg: true,
            });

            client.settings.set(message.guild.id, !client.settings.get(message.guild.id, "playmsg"), "playmsg");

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
                        .setTitle(eval(client.la[ls]["cmds"]["settings"]["togglepruning"]["variable1"]))
                        .setDescription(eval(client.la[ls]["cmds"]["settings"]["togglepruning"]["variable2"])),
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
                        .setDescription(eval(client.la[ls]["cmds"]["settings"]["togglepruning"]["variable3"])),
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
