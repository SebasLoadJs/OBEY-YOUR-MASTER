const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "ecohelp",
    category: "Economy",
    aliases: ["economyhelp"],
    description: "Shows Help for the Economy",
    usage: "ecohelp [@USER]",
    type: "info",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "ECONOMY")) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.disabled.title)
                        .setDescription(
                            require(`${process.cwd()}/bot/runtime/functions`).handlemsg(
                                client.la[ls].common.disabled.description,
                                { prefix: prefix }
                            )
                        ),
                ],
            });
        }
        try {
            var user = message.author;
            const economycmds = [
                `work`,
                `beg`,
                `rob`,
                `crime`,
                `pay`,
                `balance`,
                `profile`,
                `withdraw`,
                `deposit`,
                `hourly`,
                `daily`,
                `weekly`,
                `monthly`,
                `store`,
                `buy`,
                `sell`,
            ];
            const gamblingcmds = ["slots", "coinflip", "dice"];
            const extracmds = [`storeinfo`, `buy <item> [Amount]`];
            //return some message!
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.color)
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variable1"]))
                        .addFields({ name: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variablex_2"]), value: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variable2"]) })
                        .addFields({ name: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variablex_3"]), value: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variable3"]) })
                        .addFields({ name: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variablex_4"]), value: eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variable4"]) }),
                ],
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["ecohelp"]["variable5"])),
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
