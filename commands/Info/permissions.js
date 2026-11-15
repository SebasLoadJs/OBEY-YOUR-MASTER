const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { GetUser, GetGlobalUser } = require(`${process.cwd()}/bot/runtime/functions`);
const { handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "permissions",
    aliases: ["perms"],
    category: "Info",
    description: "Get permissions information about a user",
    usage: "permissions [@USER]",
    type: "user",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            var user;
            if (args[0]) {
                try {
                    user = await GetUser(message, args);
                } catch (e) {
                    if (!e) return message.reply(client.la[ls].common.usernotfound);
                    return message.reply({
                        content: String("```" + e.message ? String(e.message).substring(0, 1900) : String(e) + "```"),
                    });
                }
            } else {
                user = message.author;
            }
            if (!user || user == null || user.id == null || !user.id)
                return message.reply(client.la[ls].common.usernotfound);
            try {
                const member = message.guild.members.cache.get(user.id);
                let guildowner = await message.guild.fetchOwner();

                //create the EMBED
                const embeduserinfo = new EmbedBuilder();
                embeduserinfo.setThumbnail(member.user.displayAvatarURL({ size: 512 }));
                embeduserinfo.setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.permissions.from, { usertag: member.user.username }), iconURL: member.user.displayAvatarURL(), url: "https://discord.com/api/oauth2/authorize?client_id=1460818547193417931&permissions=8&scope=bot%20applications.commands" }));
                embeduserinfo.setDescription(
                    `>>> ${
                        member.permissions.toArray().includes("ADMINISTRATOR")
                            ? "`ADMINISTRATOR`"
                            : member.permissions
                                  .toArray()
                                  .sort((a, b) => a.localeCompare(b))
                                  .map(p => `\`${p}\``)
                                  .join("︲")
                    }`.substring(0, 2048)
                );
                embeduserinfo
                    .setColor(es.color)
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    );
                embeduserinfo.setFooter(obeyMeta.asFooter(client.getFooter(es)));
                //send the EMBED
                if (guildowner == member.id) embeduserinfo.setDescription(`>>> \`ALL\` --> \`SERVEROWNER\``);
                message.reply({ embeds: [embeduserinfo] });
            } catch (e) {
                console.log(e.stack ? String(e.stack).grey : String(e).grey);
                //create the EMBED
                const embeduserinfo = new EmbedBuilder();
                embeduserinfo.setThumbnail(user.displayAvatarURL({ size: 512 }));
                embeduserinfo.setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.permissions.from, { usertag: member.user.username }), iconURL: member.user.displayAvatarURL(), url: "https://discord.com/api/oauth2/authorize?client_id=1460818547193417931&permissions=8&scope=bot%20applications.commands" }));
                embeduserinfo.addFields({ name: handlemsg(client.la[ls].cmds.info.permissions.from2), value: `${member.permissions
                        .toArray()
                        .sort((a, b) => a.localeCompare(b))
                        .map(p => `\`${p}\``)
                        .join(", ")}` });
                embeduserinfo
                    .setColor(es.color)
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    );
                embeduserinfo.setFooter(obeyMeta.asFooter(client.getFooter(es)));
                //send the EMBED
                message.reply({ embeds: [embeduserinfo] });
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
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
