const obeyMeta = require("../../services/presentation/metadata")
const config = require(`${process.cwd()}/config/config.json`);
const ms = require(`ms`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { EmbedBuilder } = require(`discord.js`);
const { databasing } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: `report`,
    category: "Administration",
    aliases: [`melden`],
    cooldown: 300,
    usage: `report @Usuario <REASON>`,
    description: `Reports a Usuario for a specific Reason!`,
    type: "member",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            if (client.settings.get(message.guild.id, `reportlog`) == "no")
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable1"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable2"])),
                    ],
                });
            var channel = message.guild.channels.cache.get(client.settings.get(message.guild.id, `reportlog`));
            if (!channel) return client.settings.set(message.guild.id, "no", `reportlog`);

            let member = message.mentions.members.filter(member => member.guild.id == message.guild.id).first();
            if (!member)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable3"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable4"])),
                    ],
                });
            args.shift();
            if (member.roles.highest.position > message.member.roles.highest.position)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable5"])),
                    ],
                });

            let reason = args[0];
            if (!reason)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable6"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable7"])),
                    ],
                });

            reason = args.join(` `);

            message.reply({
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
                        .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable8"]))
                        .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable9"])),
                ],
            });
            member.send({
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
                        .setTitle(eval(client.la[ls]["cmds"]["administration"]["report"]["variable10"]))
                        .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable11"])),
                ],
            });

            try {
                channel.send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.color)
                            .setThumbnail(
                                es.thumb
                                    ? es.footericon &&
                                      (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                        ? es.footericon
                                        : client.user.displayAvatarURL()
                                    : null
                            )
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setAuthor(obeyMeta.asAuthor({ name: `${require("path").parse(__filename).name} | ${message.author.username}`, iconURL: message.author.displayAvatarURL() }))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable12"]))
                            .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_15"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable15"]) })
                            .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_16"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable16"]) })
                            .setTimestamp()
                            .setFooter(obeyMeta.asFooter(client.getFooter("ID: " + member.user.id, member.user.displayAvatarURL()))
                            ),
                    ],
                });
            } catch (e) {
                console.log(e.stack ? String(e.stack).grey : String(e).grey);
            }

            if (client.settings.get(message.guild.id, `adminlog`) != "no") {
                try {
                    var channel = message.guild.channels.cache.get(client.settings.get(message.guild.id, `adminlog`));
                    if (!channel) return client.settings.set(message.guild.id, "no", `adminlog`);
                    channel.send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(es.color)
                                .setThumbnail(
                                    es.thumb
                                        ? es.footericon &&
                                          (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                            ? es.footericon
                                            : client.user.displayAvatarURL()
                                        : null
                                )
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setAuthor(obeyMeta.asAuthor({ name: `${require("path").parse(__filename).name} | ${message.author.username}`, iconURL: message.author.displayAvatarURL() }))
                                .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable15"]))
                                .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_15"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable15"]) })
                                .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_16"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable16"]) })
                                .setTimestamp()
                                .setFooter(obeyMeta.asFooter(client.getFooter(
                                        "ID: " + message.author.id,
                                        message.author.displayAvatarURL()
                                    ))
                                ),
                        ],
                    });
                } catch (e) {
                    console.log(e.stack ? String(e.stack).grey : String(e).grey);
                }
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["administration"]["report"]["variable18"])),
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
