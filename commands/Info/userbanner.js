const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { GetUser, GetGlobalUser, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "userbanner",
    aliases: ["ubanner"],
    category: "Info",
    description: "Get the Banner of a user",
    usage: "userbanner [@USER] [global/guild]",
    type: "user",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            var user;
            if (args[0]) {
                try {
                    if (args[1] && args[1].toLowerCase() == "global") {
                        args.pop();
                        user = await GetGlobalUser(message, args);
                    } else {
                        user = await GetUser(message, args);
                    }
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

            //create the EMBED
            const embeduserinfo = new EmbedBuilder().setColor(es.color).setTitle(obeyUi.limit(`Banner of ${user.username}`, 256));
            let banner = false;
            try {
                await user
                    .fetch()
                    .then(user => {
                        if (user.banner) {
                            banner = user.bannerURL({
                                size: 4096,
                            });
                        }
                    })
                    .catch(() => {});
            } catch (e) {
                console.log(e.stack ? String(e.stack).grey : String(e).grey);
            }
            if (banner) {
                embeduserinfo.setImage(banner);
                embeduserinfo.setColor(user.hexAccentColor ? user.hexAccentColor : es.color);
                embeduserinfo.setDescription(obeyUi.limit(`[Download the Banner of **${user.username}**](${banner}) <@${user.id}>`, 4096));
            } else {
                embeduserinfo.setColor(user.hexAccentColor ? user.hexAccentColor : es.color);
                embeduserinfo.setTitle(obeyUi.limit(`${obeyUi.markup("icon.error")} **Has no Banner!**`, 256));
            }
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
