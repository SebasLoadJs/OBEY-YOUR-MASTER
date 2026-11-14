const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { swap_pages } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "showblacklist",
    category: "Info",
    aliases: ["blacklist", "blacklistedwords", "bwords"],
    cooldown: 2,
    usage: "showblacklist",
    description: "Shows all blacklisted Words!",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let words = client.blacklist.get(message.guild.id, "words");
            if (!words || words.length <= 0) words = ["No Blacklisted Words added yet!"];
            return swap_pages(
                client,
                message,
                `${words.map(word => `\`${word}\``.split("`").join("`"))}`,
                `${message.guild.name} | ${client.la[ls].cmds.info.showblacklist.info}`
            );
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
