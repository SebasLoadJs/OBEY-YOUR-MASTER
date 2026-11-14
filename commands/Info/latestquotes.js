const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { swap_pages } = require(`${process.cwd()}/bot/runtime/functions`);
const moment = require("moment");
module.exports = {
    name: "latestquotes",
    aliases: ["lastquotes", "latestquote", "lastquote"],
    category: "Info",
    description: "Shows the latest Quotes which are saved on this Usuario/you",
    usage: "latestquotes [@USER]",
    type: "user",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            //"HELLO"
            var member = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || message.member;
            var user = member ? member.user : message.author;
            if (user.id != message.author.id) {
                args.shift();
            }
            client.afkDB.ensure(user.id, {
                quotes: [
                    /*
          { by: "id", text: "", image: null, at: Date.now(), }
          */
                ],
            });
            let data = client.afkDB.get(user.id, "quotes");
            if (args[0] && !isNaN(args[0])) {
                if (
                    Number(args[0]) < 0 ||
                    Number(args[0]) > data.length - 1 ||
                    !data[Number(args[0])] ||
                    !data[Number(args[0])].text
                ) {
                    return message.reply(`${obeyUi.markup("icon.error")} **No válido Quote ID!**\n> Use one between \`0\` and \`${data.length - 1}\``);
                }
                let embed = new EmbedBuilder()
                    .setColor(es.color)
                    .setFooter(obeyMeta.asFooter({ text: user.id, iconURL: user.displayAvatarURL() }))
                    .addFields({ name: "**Quote by:**", value: `<@${data[Number(args[0])].by}>` })
                    .addFields({ name: "**Quote at:**", value: `\`\`\`${moment(data[Number(args[0])].at).format("DD/MM/YYYY HH:mm")}\`\`\`` })
                    .setTitle(obeyUi.limit("**Quote Text:**", 256))
                    .setDescription(obeyUi.limit(`${String(data[Number(args[0])].text).substring(0, 2000)}`, 4096));
                if (data[Number(args[0])].image) {
                    embed.setImage(data[Number(args[0])].image);
                }
                return message.reply({ embeds: [embed] });
            }
            if (!data || data.length == 0)
                return message.reply({ content: obeyUi.owned("❌ **¡Este usuario no tiene citas en este servidor todavía!**") });
            var datas = data
                .sort((a, b) => b?.at - a.at)
                .map(
                    (data, index) =>
                        `\` ${index}. \` By: <@${data.by}> | At: \`${moment(data.at).format("DD/MM/YYYY HH:mm")}\` \n> ${String(data.text).length > 80 ? String(data.text).substring(0, 75) + " ..." : String(data.text)}\n`
                );
            swap_pages(
                client,
                message,
                datas,
                `Latest Quotes of **\`${user.username}\`** in **\`${message.guild.name}\`**\nFor more details type:\n> \`${prefix}latestquotes ${user.id} [ID]\``
            );
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["avatar"]["variable1"]), 4096)),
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
