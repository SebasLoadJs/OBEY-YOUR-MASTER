const { createWarning } = require('../../services/moderation')
const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
//import the config.json file
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
var emoji = require(`${process.cwd()}/services/assets/legacy`);
const ms = require("ms");
var { EmbedBuilder, PermissionFlagsBits } = require(`discord.js`);
const { databasing, delay } = require(`../runtime/functions`);
const countermap = new Map();
const messagesmap = new Map();
module.exports = client => {
    client.on("messageUpdate", (oldMessage, newMessage) => {
        checkAntiSpam(newMessage);
    });
    client.on("messageCreate", message => {
        checkAntiSpam(message);
    });
    async function checkAntiSpam(message) {
        try {
            if (!message.guild || message.guild.available === false || !message.channel || message.author.bot) return;
            let ls = client.settings.get(message.guild.id, "language");
            client.settings.ensure(message.guild.id, {
                adminroles: [],
            });
            var adminroles = client.settings.get(message.guild.id, "adminroles");
            if (
                (adminroles &&
                    adminroles.length > 0 &&
                    [...message.member.roles.cache.values()].length > 0 &&
                    message.member.roles.cache.some(r => adminroles.includes(r ? r.id : r))) ||
                [message.guild.ownerId, config.ownerid].includes(message.author.id) ||
                message.member.permissions.has(PermissionFlagsBits.Administrator)
            )
                return;
            client.settings.ensure(message.guild.id, {
                antispam: {
                    enabled: true,
                    whitelistedchannels: [],
                    mute_amount: 2,
                    limit: 7,
                },
            });
            client.settings.ensure(message.guild.id, {
                autowarn: {
                    antispam: false,
                    antiselfbot: false,
                    antimention: false,
                    antilinks: false,
                    antidiscord: false,
                    anticaps: false,
                    blacklist: false,
                    ghost_ping_detector: false,
                },
            });
            let autowarn = client.settings.get(message.guild.id, "autowarn");
            let antispam = client.settings.get(message.guild.id, "antispam");
            if ((antispam.whitelistedchannels || []).some(r => message.channel.parentId == r || message.channel.id == r)) return;
            let mute_amount = antispam.mute_amount;
            let member = message.member;
            if (!antispam.enabled) return;
            let es = client.settings.get(message.guild.id, "embed");
            try {
                let messagelimit = Number(antispam.limit); // allowed messages ... per 10 Seconds
                if (!messagelimit || messagelimit < 1) return;
                if (!messagesmap.has(message.author.id)) messagesmap.set(message.author.id, []);

                let usermessages = messagesmap.get(message.author.id);
                if (!usermessages || !Array.isArray(usermessages)) usermessages = [];
                usermessages.push(Date.now());
                messagesmap.set(message.author.id, usermessages);

                if (
                    usermessages.filter(d => 10000 - (Date.now() - d) >= 0).length > messagelimit //filter messages of the last minute
                ) {
                    if (autowarn.antispam) {
                        const { count, escalationCount } = await createWarning(client, {
                            guildId: message.guild.id, userId: message.author.id, moderatorId: message.author.id, reason: 'Antispam Autowarn', origin: 'auto',
                        });
                        try { client.stats.push(message.guild.id + message.author.id, new Date().getTime(), 'warn') } catch {}
                        const warnings = { length: count ?? '?' };
                        message.channel.send({
                            embeds: [
                                new EmbedBuilder()
                                    .setAuthor(
                                        obeyMeta.asAuthor(client.getAuthor(
                                            message.author.username,
                                            message.member.displayAvatarURL()
                                        ))
                                    )
                                    .setColor("#E67E22")
                                    .setFooter(obeyMeta.asFooter(client.getFooter(
                                            "ID: " + message.author.id,
                                            message.author.displayAvatarURL()
                                        ))
                                    )
                                    .setDescription(
                                        obeyUi.limit(`> <@${message.author.id}> **received an autogenerated Warn - \`antispam\`**!\n\n> **He now has \`${warnings.length} Warnings\`**`, 4096)
                                    ),
                            ],
                        });
                        let warnsettings = client.settings.get(message.guild.id, "warnsettings") || {};
                        if (warnsettings.kick && warnsettings.kick == escalationCount) {
                            if (!message.member.kickable)
                                message.channel.send({
                                    embeds: [
                                        new EmbedBuilder()
                                            .setColor(es.wrongcolor)
                                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable8"]), 256)),
                                    ],
                                });
                            else {
                                try {
                                    message.member.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.color)
                                                .setThumbnail(
                                                    es.thumb
                                                        ? es.footericon &&
                                                          (es.footericon.includes("http://") ||
                                                              es.footericon.includes("https://"))
                                                            ? es.footericon
                                                            : client.user.displayAvatarURL()
                                                        : null
                                                )
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable9"]), 256))
                                                .setDescription(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable10"]), 4096)
                                                ),
                                        ],
                                    });
                                } catch {
                                    return message.channel.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.wrongcolor)
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable11"]), 256)
                                                )
                                                .setDescription(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable12"]), 4096)
                                                ),
                                        ],
                                    });
                                }
                                try {
                                    message.member
                                        .kick({
                                            reason: `Reached ${warnings.length} Warnings`,
                                        })
                                        .then(() => {
                                            message.channel.send({
                                                embeds: [
                                                    new EmbedBuilder()
                                                        .setColor(es.color)
                                                        .setThumbnail(
                                                            es.thumb
                                                                ? es.footericon &&
                                                                  (es.footericon.includes("http://") ||
                                                                      es.footericon.includes("https://"))
                                                                    ? es.footericon
                                                                    : client.user.displayAvatarURL()
                                                                : null
                                                        )
                                                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                        .setTitle(
                                                            obeyUi.limit(eval(
                                                                client.la[ls]["cmds"]["administration"]["warn"]["variable13"]
                                                            ), 256)
                                                        )
                                                        .setDescription(
                                                            obeyUi.limit(eval(
                                                                client.la[ls]["cmds"]["administration"]["warn"]["variable14"]
                                                            ), 4096)
                                                        ),
                                                ],
                                            });
                                        });
                                } catch (e) {
                                    console.log(e.stack ? String(e.stack).grey : String(e).grey);
                                    message.channel.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.wrongcolor)
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                                                .setDescription(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable15"]), 4096)
                                                ),
                                        ],
                                    });
                                }
                            }
                        }
                        if (warnsettings.ban && warnsettings.ban == escalationCount) {
                            if (!message.member.bannable)
                                message.channel.send({
                                    embeds: [
                                        new EmbedBuilder()
                                            .setColor(es.wrongcolor)
                                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable16"]), 256)),
                                    ],
                                });
                            else {
                                try {
                                    message.member.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.color)
                                                .setThumbnail(
                                                    es.thumb
                                                        ? es.footericon &&
                                                          (es.footericon.includes("http://") ||
                                                              es.footericon.includes("https://"))
                                                            ? es.footericon
                                                            : client.user.displayAvatarURL()
                                                        : null
                                                )
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable17"]), 256)
                                                ),
                                        ],
                                    });
                                } catch {
                                    message.channel.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.wrongcolor)
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable18"]), 256)
                                                )
                                                .setDescription(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable19"]), 4096)
                                                ),
                                        ],
                                    });
                                }
                                try {
                                    message.member
                                        .ban({
                                            reason: `Reached ${warnings.length} Warnings`,
                                        })
                                        .then(() => {
                                            message.channel.send({
                                                embeds: [
                                                    new EmbedBuilder()
                                                        .setColor(es.color)
                                                        .setThumbnail(
                                                            es.thumb
                                                                ? es.footericon &&
                                                                  (es.footericon.includes("http://") ||
                                                                      es.footericon.includes("https://"))
                                                                    ? es.footericon
                                                                    : client.user.displayAvatarURL()
                                                                : null
                                                        )
                                                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                        .setTitle(
                                                            obeyUi.limit(eval(
                                                                client.la[ls]["cmds"]["administration"]["warn"]["variable20"]
                                                            ), 256)
                                                        )
                                                        .setDescription(
                                                            obeyUi.limit(eval(
                                                                client.la[ls]["cmds"]["administration"]["warn"]["variable21"]
                                                            ), 4096)
                                                        ),
                                                ],
                                            });
                                        });
                                } catch (e) {
                                    console.log(e.stack ? String(e.stack).grey : String(e).grey);
                                    message.channel.send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.wrongcolor)
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable22"]), 256)
                                                )
                                                .setDescription(
                                                    obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["warn"]["variable23"]), 4096)
                                                ),
                                        ],
                                    });
                                }
                            }
                        }
                        for (const role of Array.isArray(warnsettings.roles) ? warnsettings.roles : []) {
                            if (Number.isSafeInteger(escalationCount) && role.warncount == escalationCount) {
                                if (!message.member.roles.cache.has(role.roleid)) {
                                    message.member.roles.add(role.roleid).catch(O => {});
                                }
                            }
                        }
                    }
                    message.delete().catch(() => {});
                    if (!countermap.get(message.author.id)) countermap.set(message.author.id, 1);
                    setTimeout(() => {
                        countermap.set(message.author.id, Number(countermap.get(message.author.id)) - 1);
                        if (Number(countermap.get(message.author.id)) < 1) countermap.set(message.author.id, 1);
                    }, 15000);
                    countermap.set(message.author.id, Number(countermap.get(message.author.id)) + 1);

                    if (Number(countermap.get(message.author.id)) > mute_amount) {
                        let time = 10 * 60 * 1000;
                        let mutetime = time;

                        member
                            .timeout(mutetime, reason)
                            .then(() => {
                                message.channel
                                    .send({
                                        embeds: [
                                            new EmbedBuilder()
                                                .setColor(es.color)
                                                .setThumbnail(
                                                    es.thumb
                                                        ? es.footericon &&
                                                          (es.footericon.includes("http://") ||
                                                              es.footericon.includes("https://"))
                                                            ? es.footericon
                                                            : client.user.displayAvatarURL()
                                                        : null
                                                )
                                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                                .setTitle(
                                                    obeyUi.limit(`${member.user.username} fue silenciado por spammear demasiado, después de advertencias`, 256)
                                                )
                                                .setDescription(obeyUi.limit(`Será desilenciado después de 10 minutos`, 4096)),
                                        ],
                                    })
                                    .catch(() => {});
                            })
                            .catch(() => {
                                return message.channel.send(`${obeyUi.markup("icon.error")} **No pude aplicar timeout a ${member.user.username}**`).then(m => {
                                    setTimeout(() => {
                                        m.delete().catch(() => {});
                                    }, 5000);
                                });
                            });

                        countermap.set(message.author.id, 1);
                    } else {
                        return message.channel
                            .send({
                                embeds: [
                                    new EmbedBuilder()
                                        .setColor(es.wrongcolor)
                                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                        .setTitle(
                                            obeyUi.limit(`${member.user.username} No tienes permitido enviar más de ${messagelimit} mensajes cada 10 segundos`, 256)
                                        )
                                        .setDescription(obeyUi.limit(`¡Por favor, reduce la velocidad!`, 4096)),
                                ],
                            })
                            .then(msg =>
                                setTimeout(() => {
                                    msg.delete().catch(() => {});
                                }, 3000)
                            )
                            .catch(() => {});
                    }
                }
            } catch (e) {
                console.log(String(e.stack).grey.bgRed);
                return message.channel
                    .send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                                .setDescription(obeyUi.limit(eval(client.la[ls]["handlers"]["anticapsjs"]["anticaps"]["variable7"]), 4096)),
                        ],
                    })
                    .catch(() => {});
            }
        } catch (e) {
            console.log(String(e).grey);
        }
    }
};
