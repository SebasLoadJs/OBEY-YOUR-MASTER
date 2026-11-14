const obeyUi = require("../../services/assets/system")
const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "slots",
    category: "Economy",
    description: "Earn your slots cash",
    usage: "slots",
    type: "game",
    run: async (client, message, args, cmduser, text, prefix) => {
        const slotItems = ["🍅", "🥑", "🥒", "🍆", "🥝", "🍇", "🍉", "🍊", "🍏", "💣", "🍓", "🍎", "🍒", "🍈", "🍋", "🍌"].map(obeyUi.owned);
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
            //command
            var user = message.author;
            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable1"]));

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            //get the economy data
            let data = client.economy.get(`${message.guild.id}-${user.id}`);
            //get the delays

            let amount = parseInt(args[0]);
            let win = false;

            if (!amount)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable2"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable3"])),
                    ],
                });
            if (amount <= 0)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable4"])),
                    ],
                });
            if (amount > data.balance)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable5"])),
                    ],
                });

            let number = [];
            for (i = 0; i < 3; i++) {
                number[i] = Math.floor(Math.random() * slotItems.length);
            }

            if (number[0] == number[1] && number[1] == number[2]) {
                amount *= 9;
                win = true;
            } else if (number[0] == number[1] || number[0] == number[2] || number[1] == number[2]) {
                amount *= 2;
                win = true;
            }
            if (win) {
                //write the DB
                client.economy.math(`${message.guild.id}-${message.author.id}`, "+", amount, "balance");
                //get the latest data
                data = client.economy.get(`${message.guild.id}-${message.author.id}`);
                //send the Information Message
                message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable6"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable7"]))
                            .setColor(es.color)
                            .setThumbnail(
                                es.thumb
                                    ? es.footericon &&
                                      (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                        ? es.footericon
                                        : client.user.displayAvatarURL()
                                    : null
                            )
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() })),
                    ],
                });
            } else {
                //write the DB
                client.economy.math(`${message.guild.id}-${message.author.id}`, "-", amount, "balance");
                //get the latest data
                data = client.economy.get(`${message.guild.id}-${message.author.id}`);
                //send the Information Message
                message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable8"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable9"]))
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() })),
                    ],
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["slots"]["variable10"])),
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
