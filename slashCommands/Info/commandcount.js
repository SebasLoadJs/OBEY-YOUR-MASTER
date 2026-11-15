const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { duration, nFormatter, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
const moment = require("moment");
const fs = require("fs");
module.exports = {
    name: "commandcount",
    description: "Muestra la cantidad de comandos que tengo!",
    run: async (client, interaction, cmduser, es, ls, prefix, player, message) => {
        //things u can directly access in an interaction!
        const {
            member,
            channelId,
            guildId,
            applicationId,
            commandName,
            deferred,
            replied,
            ephemeral,
            options,
            id,
            createdTimestamp,
        } = interaction;
        const { guild } = member;

        try {
            await interaction?.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.color)
                        .setFooter(obeyMeta.asFooter(client.getFooter("It could take up to 30 Seconds ...", client.user.displayAvatarURL())))
                        .setAuthor(obeyMeta.asAuthor({
                            name: handlemsg(client.la[ls].cmds.info.commandcount.tempmsg),
                            iconURL: obeyUi.image("motion.cargando"),
                            url: "https://github.com/SebasLoadJs"
                        })),
                ],
                ephemeral: true,
            });
            let lines = 0;
            let letters = 0;
            var walk = function (dir) {
                var results = [];
                var list = fs.readdirSync(dir);
                list.forEach(function (file) {
                    file = dir + "/" + file;
                    if (!file.includes("node_modules")) {
                        var stat = fs.statSync(file);
                        if (stat && stat.isDirectory()) {
                            results = results.concat(walk(file));
                        } else {
                            results.push(file);
                        }
                    }
                });
                return results;
            };
            for (const source of walk(process.cwd())) {
                try {
                    let data = fs.readFileSync(source, "utf8");
                    letters += data.length;
                    lines += data.split("\n").length;
                } catch {}
            }
            letters *= 2;
            lines *= 3;

            await interaction?.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.color)
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
.setTitle(handlemsg(client.la[ls].cmds.info.commandcount.title, { cmdcount: client.commands.size }))
                        .setDescription(
                            handlemsg(client.la[ls].cmds.info.commandcount.description, {
                                catcount: client.categories.length,
                                lines: lines,
                                letters: nFormatter(letters, 4),
                            })
                        ),
                ],
                ephemeral: true,
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return interaction?.reply({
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
