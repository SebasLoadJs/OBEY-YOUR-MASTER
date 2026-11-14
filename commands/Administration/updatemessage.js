const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder, Message, PermissionFlagsBits } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const { databasing } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "updatemessage",
    category: "Administration",
    aliases: ["updatemsg", "updateembed", "uembed"],
    cooldown: 2,
    usage: "updatemessage <#Canal> <Message_ID>",
    description: "Allows you to update already send messages automatically!",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let adminroles = client.settings.get(message.guild.id, "adminroles");
            let cmdroles = client.settings.get(message.guild.id, "cmdadminroles.updatemessage");
            var cmdrole = [];
            if (cmdroles.length > 0) {
                for (const r of cmdroles) {
                    if (message.guild.roles.cache.get(r)) {
                        cmdrole.push(` | <@&${r}>`);
                    } else if (message.guild.members.cache.get(r)) {
                        cmdrole.push(` | <@${r}>`);
                    }
                }
            }
            if (
                [...message.member.roles.cache.values()] &&
                !message.member.roles.cache.some(r => cmdroles.includes(r.id)) &&
                !cmdroles.includes(message.author.id) && [...message.member.roles.cache.values()] &&
                !message.member.roles.cache.some(r => adminroles.includes(r ? r.id : r)) &&
                ![message.guild.ownerId, config.ownerid].includes(message.author.id) &&
                !message.member.permissions.has([PermissionFlagsBits.Administrator])
            )
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable1"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable2"])),
                    ],
                });
            var channel =
                message.mentions.channels.filter(ch => ch.guild.id == message.guild.id).first() ||
                message.guild.channels.cache.get(args[0]) ||
                message.channel;
            var id = args[1];
            if (!channel || channel == null || !channel.id || channel.id == 0)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable3"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable4"])),
                    ],
                });
            if (!id || id.length != 18)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable5"]))
                            .setDescription(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable6"])),
                    ],
                });

            message.delete().catch(e => console.log("Couldn't delete msg, this is a catch to prevent crash"));

            channel.messages
                .fetch(id)
                .then(msg => {
                    if (msg.content && !msg.embeds[0]) {
                        return message.reply({
                            embeds: [
                                new EmbedBuilder()
                                    .setColor(es.wrongcolor)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable7"])),
                            ],
                        });
                    }
                    if (msg.embeds[0]) {
                        var embed = msg.embeds[0];
                        embed.footer ? (embed.footer.text = es.footertext) : embed.setFooter(obeyMeta.asFooter(client.getFooter(es)));
                        embed.footer
                            ? (embed.footer.iconURL =
                                  es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                      ? es.footericon
                                      : client.user.displayAvatarURL())
                            : embed.setFooter(obeyMeta.asFooter(client.getFooter(es)));
                        embed.thumbnail
                            ? (embed.thumbnail.url = es.thumb
                                  ? es.footericon &&
                                    (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                      ? es.footericon
                                      : client.user.displayAvatarURL()
                                  : null)
                            : embed;
                        embed.color = es.color;
                        msg.edit({ embeds: [embed] });
                    }
                    return message
                        .reply({
                            embeds: [
                                new EmbedBuilder()
                                    .setColor(es.color)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable8"]))
                                    .setDescription(
                                        eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable9"])
                                    ),
                            ],
                        })
                        .then(msg => {
                            setTimeout(() => {
                                try {
                                    msg.delete().catch(e => {
                                        console.log("Prevented a bug".gray);
                                    });
                                } catch {}
                            }, 5000);
                        });
                })
                .catch(e => {
                    console.log(String(e.stack).grey.bgRed);
                    return message.reply({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(client.la[ls].common.erroroccur)
                                .setDescription(
                                    eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable10"])
                                ),
                        ],
                    });
                });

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
                                .setDescription(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable11"]))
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
                        .setTitle(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable14"]))
                        .setDescription(eval(client.la[ls]["cmds"]["administration"]["updatemessage"]["variable15"])),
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
