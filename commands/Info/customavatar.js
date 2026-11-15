const obeyUi = require("../../services/assets/system")
const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { GetUser, GetGlobalUser, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "customavatar",
    aliases: ["cav", "cavatar", "memberavatar", "mavatar"],
    category: "Info",
    description: "Get the Avatar of an user",
    usage: "avatar [@USER]",
    type: "user",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            //"HELLO"
            var user;
            let customavatar = false;
            try {
                user = await GetUser(message, args);
            } catch (e) {
                return message.reply({
                    content: String("```" + e.message ? String(e.message).substring(0, 1900) : String(e) + "```"),
                });
            }
            try {
                let member = message.guild.members.cache.get(user.id);
                if (!member) (await message.guild.members.fetch(user.id).catch(() => {})) || false;
                if (member && member.avatar) {
                    customavatar = member.displayAvatarURL({
                        size: 4096,
                    });
                }
            } catch (e) {
                console.log(String(e.stack).grey.bgRed);
            }
            if (customavatar) {
                let embed = new Discord.EmbedBuilder()
                    .setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.avatar.author, {
                            usertag: user.username,
                        }), iconURL: customavatar, url: "https://github.com/SebasLoadJs" }))
                    .setColor(es.color)
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    )
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> PNG"), value: `[\`LINK\`](${customavatar})`, inline: true })
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> JPEG"), value: `[\`LINK\`](${customavatar.replace("png", "jpg").replace("gif", "jpg")})`, inline: true })
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> WEBP"), value: `[\`LINK\`](${customavatar.replace("png", "webp").replace("gif", "webp")})`, inline: true })
                    .setURL(customavatar)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setImage(customavatar);
                message.reply({
                    embeds: [embed],
                });
            } else {
                let embed = new EmbedBuilder()
                    .setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.avatar.author, {
                            usertag: user.username,
                        }), iconURL: user.displayAvatarURL(), url: "https://github.com/SebasLoadJs" }))
                    .setColor(es.color)
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    )
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> PNG"), value: `[\`LINK\`](${user.displayAvatarURL()})`, inline: true })
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> JPEG"), value: `[\`LINK\`](${user.displayAvatarURL()})`, inline: true })
                    .addFields({ name: obeyUi.owned("<:arrow:832598861813776394> WEBP"), value: `[\`LINK\`](${user.displayAvatarURL()})`, inline: true })
                    .setURL(
                        user.displayAvatarURL()
                    )
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setImage(
                        user.displayAvatarURL({
                            size: 512,
                        })
                    )
                    .setDescription(
                        `**Miembro has no Personalizado Avatar / unable to find the Miembro, in this Servidor**\n> *I am displaying, his normal AVATAR!*`
                    );
                message.reply({
                    embeds: [embed],
                });
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["info"]["avatar"]["variable1"])),
                ],
            });
        }
    },
};
/*
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 */
