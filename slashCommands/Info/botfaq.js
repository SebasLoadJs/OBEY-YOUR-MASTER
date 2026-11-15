const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { duration, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
const { ActionRowBuilder, StringSelectMenuBuilder } = require("discord.js");
module.exports = {
    name: "botfaq",
    description: "Preguntas frecuentes sobre mí!",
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
            let partnercount = { size: 0 };
            partnercount = partnercount.map(m => m.id).length;

            let menuoptions = [
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[0].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[0].description,
                    replymsg: client.la[ls].cmds.info.botfaq.menuoptions[0].replymsg,
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[0].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[1].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[1].description,
                    replymsg: handlemsg(client.la[ls].cmds.info.botfaq.menuoptions[1].replymsg, {
                        commandcount: client.commands.map(a => a).length,
                        guildcount: client.guilds.cache.size,
                        uptime: duration(client.uptime)
                            .map(i => `\`${i}\``)
                            .join(", "),
                        ping: Math.floor(client.ws.ping),
                    }),
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[1].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[2].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[2].description,
                    replymsg: handlemsg(client.la[ls].cmds.info.botfaq.menuoptions[2].replymsg, {
                        prefix: prefix,
                        commandcount: client.commands.map(a => a).length,
                    }),
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[2].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[3].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[3].description,
                    replymsg: client.la[ls].cmds.info.botfaq.menuoptions[3].replymsg,
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[3].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[4].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[4].description,
                    replymsg: handlemsg(client.la[ls].cmds.info.botfaq.menuoptions[4].replymsg, {
                        partnercount: partnercount,
                    }),
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[4].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[5].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[5].description,
                    replymsg: handlemsg(client.la[ls].cmds.info.botfaq.menuoptions[5].replymsg, {
                        prefix: prefix,
                    }),
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[5].emoji), //optional
                },
                {
                    value: client.la[ls].cmds.info.botfaq.menuoptions[6].value,
                    description: client.la[ls].cmds.info.botfaq.menuoptions[6].description,
                    replymsg: handlemsg(client.la[ls].cmds.info.botfaq.menuoptions[6].replymsg, {
                        prefix: prefix,
                        clientusertag: client.user.username,
                    }),
                    emoji: obeyUi.component(client.la[ls].cmds.info.botfaq.menuoptions[6].emoji), //optional
                },
            ];
            //define the selection
            let Selection = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId("Botfaq-SlashCmd")
                    .setPlaceholder(obeyUi.plain(client.la[ls].cmds.info.botfaq.placeholder))
                    .addOptions(
                        menuoptions.map(o => {
                            let Obj = {};
                            Obj.value = o.value.substring(0, 25);
                            Obj.label = o.value.substring(0, 25);
                            Obj.description = o.description.substring(0, 50);
                            Obj.emoji = o.emoji;
                            return Obj;
                        })
                    )
            );
            //define the embed
            let MenuEmbed = new Discord.EmbedBuilder()
                .setColor(es.color)
                .setAuthor(obeyMeta.asAuthor({
                    name: client.la[ls].cmds.info.botfaq.menuembed.title,
                    iconURL: client.user.displayAvatarURL(),
                    url: "https://github.com/SebasLoadJs"
                }))
                .setDescription(obeyUi.limit(client.la[ls].cmds.info.botfaq.menuembed.description, 4096));
            //send the menu msg
            await interaction?.reply({ embeds: [MenuEmbed], components: [Selection], ephemeral: true });
            //function to handle the menuselection
            function menuselection(interaction) {
                let menuoptiondata = menuoptions.find(v => v.value.substring(0, 25) == interaction?.values[0]);
                interaction?.reply({
                    embeds: [
                        new Discord.EmbedBuilder()
                            .setColor(es.color)
                            .setAuthor(obeyMeta.asAuthor({
                                name: client.la[ls].cmds.info.botfaq.menuembed.title,
                                iconURL: client.user.displayAvatarURL(),
                                url: "https://github.com/SebasLoadJs"
                            }))
                            .setDescription(obeyUi.limit(menuoptiondata.replymsg, 4096)),
                    ],
                    ephemeral: true,
                });
            }
            //Event
            client.on("interactionCreate", interaction => {
                if (!interaction?.isStringSelectMenu()) return;
                if (interaction?.customId === "Botfaq-SlashCmd" && interaction?.applicationId == client.user.id) {
                    menuselection(interaction);
                }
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
