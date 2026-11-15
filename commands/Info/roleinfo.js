const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { GetRole } = require(`${process.cwd()}/bot/runtime/functions`);
const { swap_pages, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "roleinfo",
    aliases: ["rinfo"],
    category: "Info",
    description: "Get information about a role",
    usage: "roleinfo [@Rol/Id/Name]",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            var role;
            if (args[0]) {
                try {
                    role = await GetRole(message, args);
                } catch (e) {
                    if (!e) return message.reply(client.la[ls].common.rolenotfound);
                    return message.reply({
                        content: String("```" + e.message ? String(e.message).substring(0, 1900) : String(e) + "```"),
                    });
                }
            } else {
                role = message.member.roles.highest;
            }
            if (!role || role == null || role.id == null || !role.id)
                return message.reply(client.la[ls].common.rolenotfound);
            //create the EMBED
            const embeduserinfo = new EmbedBuilder();
            embeduserinfo.setThumbnail(message.guild.iconURL({ size: 512 }));
            embeduserinfo.setAuthor(obeyMeta.asAuthor({ name: client.la[ls].cmds.info.roleinfo.author + " " + role.name, iconURL: message.guild.iconURL(), url: "https://github.com/SebasLoadJs" }));
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field1, value: `\`${role.name}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field2, value: `\`${role.id}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field3, value: `\`${role.hexColor}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field4, value: "`" +
                    moment(role.createdAt).format("DD/MM/YYYY") +
                    "`\n" +
                    "`" +
                    moment(role.createdAt).format("hh:mm:ss") +
                    "`", inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field5, value: `\`${role.rawPosition}\` / \`${message.guild.roles.highest.rawPosition}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field6, value: `\`${role.members.size} Members have it\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field7, value: `\`${role.hoist ? obeyUi.owned("✔️") : obeyUi.owned("❌")}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field8, value: `\`${role.mentionable ? obeyUi.owned("✔️") : obeyUi.owned("❌")}\``, inline: true });
            embeduserinfo.addFields({ name: client.la[ls].cmds.info.roleinfo.field9, value: `${role.permissions
                    .toArray()
                    .map(p => `\`${p}\``)
                    .join(", ")}`
            });
            embeduserinfo.setColor(role.hexColor);
            embeduserinfo.setFooter(obeyMeta.asFooter(client.getFooter(es)));
            //send the EMBED
            message.reply({ embeds: [embeduserinfo] });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"]), 4096)),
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
