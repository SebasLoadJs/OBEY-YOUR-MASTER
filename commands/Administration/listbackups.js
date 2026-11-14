const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const ms = require("ms");
const moment = require("moment");
const { databasing, swap_pages } = require(`${process.cwd()}/bot/runtime/functions`);
const backup = require("discord-backup");
module.exports = {
    name: "listbackups",
    aliases: ["list-backups"],
    category: "Administration",
    description: "Shows all Backups of the Servidor",
    usage: "listbackups [ServerID]",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let server = client.guilds.cache.get(args[0]) || message.guild;
        if (!server.me.permissions.has(Discord.PermissionFlagsBits.Administrator)) {
            return message.reply(
                `${obeyUi.markup("icon.error")} **I am missing the ADMINISTRATOR Permiso in ${server.name}!**`
            );
        }

        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        let adminroles = client.settings.get(message.guild.id, "adminroles");
        let cmdroles = client.settings.get(message.guild.id, "cmdadminroles.listbackups");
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
                        .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable1"]), 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable2"]), 4096)),
                ],
            });
        client.backupDB.ensure(server.id, {
            backups: [],
        });
        let backups = client.backupDB.get(server.id, "backups");
        if (!backups || backups.length == 0) {
            return message.reply(`${obeyUi.markup("icon.error")} **There are no Backups in ${server.name}**`);
        }
        message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(es.color)
                    .setTitle(obeyUi.limit(`Backups of ${server.name}`, 256))
                    .setThumbnail(server.iconURL())
                    .setFooter(obeyMeta.asFooter(client.getFooter("ID: " + server.id, server.iconURL())))
                    .setDescription(
                        obeyUi.limit(backups
                            .sort((a, b) => b?.createdTimestamp - a.createdTimestamp)
                            .map(
                                (b, index) =>
                                    `> **Created at:** \`${moment(b?.createdTimestamp).format("DD/MM/YYYY HH:mm")}\`\n> **Roles:** \`${b?.roles.length}\`\n> **Channels:** \`${(b?.channels.categories && b?.channels.categories.length > 0 ? b?.channels.categories.map(c => c.children.length).reduce((a, b) => a + b) : 0) + b?.channels.categories.length + b?.channels.others.length}\`\n> **\`${prefix}loadbackup ${server.id} ${index + 1}\`**\n`
                            )
                            .join("\n"), 4096)
                    ),
            ],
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
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable49"]), 4096))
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
    },
};

function delay(delayInms) {
    return new Promise(resolve => {
        setTimeout(() => {
            resolve(2);
        }, delayInms);
    });
}
