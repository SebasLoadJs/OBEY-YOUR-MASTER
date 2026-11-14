const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder, PermissionFlagsBits,
    ButtonStyle
} = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const ms = require("ms");
const { databasing } = require(`${process.cwd()}/bot/runtime/functions`);
const backup = require("discord-backup");
const { allEmojis } = require("../../config/emojiFunctions");
module.exports = {
    name: "createbackup",
    aliases: ["create-backup", "cbackup", "backup"],
    category: "Administration",
    description: "Create a Backup of the Servidor",
    usage: "createbackup",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        if (!message.guild.members.me.permissions.has(Discord.PermissionFlagsBits.Administrator)) {
            return message.reply(obeyUi.owned("<:no:833101993668771842> **I am missing the ADMINISTRATOR Permiso!**"));
        }
        let owner = await message.guild.fetchOwner().catch(e => {
            return message.reply("Could not get owner of target guild");
        });
        if (owner.id != cmduser.id) {
            return message.reply(`${obeyUi.markup("icon.error")} **You need to be the Propietario of this Servidor!**`);
        }
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        let adminroles = client.settings.get(message.guild.id, "adminroles");
        let cmdroles = client.settings.get(message.guild.id, "cmdadminroles.createbackup");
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
        client.backupDB.ensure(message.guild.id, {
            backups: [],
        });
        message.channel
            .send({
                content: `${obeyUi.markup("icon.warning")} **THIS WILL SAVE ALL DATA** ${obeyUi.markup("icon.warning")}\n> If there are more then 6 Backups, the oldest one will get deleted!\n\n> *Have you tried: \`${prefix}setup-autobackup\`, to enable auto backups?*`,
                components: [
                    new Discord.ActionRowBuilder().addComponents([
                        new Discord.ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel(obeyUi.plain("Continue")).setCustomId("verified"),
                    ]),
                ],
            })
            .then(msg => {
                //Create the collector
                const collector = msg.createMessageComponentCollector({
                    filter: i => i?.isButton() && i?.message.author.id == client.user.id && i?.user,
                    time: 90000,
                });
                //Menu Collections
                collector.on("collect", button => {
                    if (button?.user.id === cmduser.id) {
                        collector.stop();
                        button
                            ?.reply({
                                content: `${obeyUi.markup("motion.cargando")} **Now saving the Backup!**\nThis could take up to 2 Minutes (belongs to your data amount)`,
                            })
                            .catch(() => {});
                        // Create the backup
                        backup
                            .create(message.guild, {
                                maxMessagesPerChannel: 10,
                                jsonSave: false,
                                saveImages: "base64",
                                jsonBeautify: true,
                            })
                            .then(backupData => {
                                let backups = client.backupDB.get(message.guild.id, "backups");
                                backups.push(backupData);
                                backups = backups.sort((a, b) => b?.createdTimestamp - a.createdTimestamp);
                                if (backups.length > 5) backups = backups.slice(0, 5);
                                client.backupDB.set(message.guild.id, backups, "backups");
                                // And send informations to the backup owner
                                message.author
                                    .send(
                                        `${allEmojis.msg.SUCCESS} **Backup successfully created.**\n\n**To Load it type:**\n> \`${prefix}loadbackup ${message.guild.id} 1\` ... note 1 is the latest backup, the higher the number the older (5 is the highest) \`${prefix}listbackups ${message.guild.id}\`!\n\n> *Have you tried: \`${prefix}setup-autobackup\`, to enable auto backups?*`
                                    )
                                    .catch(e => {
                                        message.channel.send(
                                            `${allEmojis.msg.SUCCESS} **Backup successfully created.**\n\n**To Load it type:**\n> \`${prefix}loadbackup ${message.guild.id} 1\` ... note 1is the latest backup, the higher the number the older (5 is the highest) \`${prefix}listbackups ${message.guild.id}\`!\n\n> *Have you tried: \`${prefix}setup-autobackup\`, to enable auto backups?*`
                                        );
                                    })
                                    .then(() => {
                                        message.channel.send(
                                            `${allEmojis.msg.SUCCESS} **Backup successfully created.** The backup ID was sent in dm!\n\n> *Have you tried: \`${prefix}setup-autobackup\`, to enable auto backups?*`
                                        );
                                    });
                            })
                            .catch(e => {
                                console.log(e.stack ? String(e.stack).grey : String(e).grey);
                            });
                    }
                });
                //Once the Collections ended edit the menu message
                collector.on("end", collected => {
                    msg.edit({ components: [], content: msg.content }).catch(() => {});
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
