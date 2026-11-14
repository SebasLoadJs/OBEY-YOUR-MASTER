const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { getRandomInt, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "stats",
    description: "Muestra estadísticas de música, como la cantidad de comandos y canciones reproducidas, etc.",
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
            let global = client.stats.get("global");
            let guild = client.stats.get(message.guild.id);

            let size = client.setups.filter(s => s.textchannel != "0").size + [...client.guilds.cache.values()].length / 3;
            if (size > [...client.guilds.cache.values()].length) size = [...client.guilds.cache.values()].length;
            interaction?.reply({
                ephemeral: true,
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
.addFields({ name: client.la[ls].cmds.info.stats.field1.title, value: handlemsg(client.la[ls].cmds.info.stats.field1.value, {
                                allcommands: Math.ceil((global.commands * [...client.guilds.cache.values()].length) / 10),
                            }), inline: true })
                        .addFields({ name: client.la[ls].cmds.info.stats.field2.title, value: handlemsg(client.la[ls].cmds.info.stats.field2.value, {
                                allsongs: Math.ceil((global.songs * [...client.guilds.cache.values()].length) / 10),
                            }), inline: true })
                        .addFields({ name: eval(client.la[ls]["cmds"]["info"]["stats"]["variablex_1"]), value: eval(client.la[ls]["cmds"]["info"]["stats"]["variable1"]) })
                        .addFields({ name: client.la[ls].cmds.info.stats.field3.title, value: handlemsg(client.la[ls].cmds.info.stats.field3.value, { guildcommands: guild.commands }), inline: true })
                        .addFields({ name: client.la[ls].cmds.info.stats.field4.title, value: handlemsg(client.la[ls].cmds.info.stats.field4.value, { guildsongs: guild.songs }), inline: true })
                        .setTitle(handlemsg(client.la[ls].cmds.info.stats.title, { botname: client.user.username })),
                ],
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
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
