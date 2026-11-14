const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "blackmarket",
    category: "Economy",
    description: "Shows the Black Market",
    usage: "blackmarket <Multiplier>",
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable1"])),
                ],
            });
        }
        try {
            //command
            var user = message.author;
            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable2"]));

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            //get the economy data
            let data = client.economy.get(`${message.guild.id}-${user.id}`);
            //get the delays
            let timeout = 86400000 * 5;
            //if the user is on delay return some error
            if (data.black_market.boost.time !== 0 && timeout - (Date.now() - data.black_market.boost.time) > 0) {
                let thistime = timeout - (Date.now() - data.black_market.boost.time);
                console.log(thistime);
                let time = duration(thistime);
                console.log(time);
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: message.author.username, iconURL: message.author.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable3"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable4"])),
                    ],
                });
            }
            let prize = 10000;
            let amount = parseInt(args[0]);
            if (!amount)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable5"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable6"])),
                    ],
                });
            if (amount <= 0)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable7"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable8"])),
                    ],
                });
            if (amount == 1)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable9"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable10"])),
                    ],
                });

            if (amount > 5)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable11"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable12"])),
                    ],
                });
            if (prize * (amount - 1) > data.balance)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable13"])),
                    ],
                });
            //add the Money to the User's Balance in this Guild
            client.economy.math(`${message.guild.id}-${message.author.id}`, "-", prize * (amount - 1), "balance");
            //set the current time to the db
            client.economy.set(`${message.guild.id}-${message.author.id}`, Date.now(), "black_market.boost.time");
            client.economy.set(`${message.guild.id}-${message.author.id}`, amount, "black_market.boost.multiplier");
            //get the new data
            data = client.economy.get(`${message.guild.id}-${message.author.id}`);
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
                        .setFooter(obeyMeta.asFooter({ text: message.author.username, iconURL: message.author.displayAvatarURL() }))
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable14"]))
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable15"])),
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["blackmarket"]["variable16"])),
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
