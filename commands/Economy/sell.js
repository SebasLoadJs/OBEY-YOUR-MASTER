const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "sell",
    category: "Economy",
    aliases: ["ecosell"],
    description: "Allows you to sell an item with 10% Zins.",
    usage: "sell [Item]",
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
            //command
            var user = message.author;

            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable1"]));

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            //get the economy data
            var data = client.economy.get(`${message.guild.id}-${user.id}`);
            var items = 0;
            var itemsvalue = 0;
            var theitems = [];
            for (const itemarray in data.items) {
                items += data.items[`${itemarray}`];
                var prize = 0;
                switch (itemarray.toLowerCase()) {
                    case "yacht":
                        prize = 75000;
                        break;
                    case "lamborghini":
                        prize = 50000;
                        break;
                    case "car":
                        prize = 6400;
                        break;
                    case "motorbike":
                        prize = 1500;
                        break;
                    case "bicycle":
                        prize = 500;
                        break;

                    case "nike":
                        prize = 300;
                        break;
                    case "tshirt":
                        prize = 60;
                        break;

                    case "mansion":
                        prize = 45000;
                        break;
                    case "house":
                        prize = 8000;
                        break;
                    case "dirthut":
                        prize = 150;
                        break;

                    case "pensil":
                        prize = 20;
                        break;
                    case "pen":
                        prize = 10;
                        break;
                    case "condom":
                        prize = 30;
                        break;
                    case "bottle":
                        prize = 50;
                        break;

                    case "fish":
                        prize = 1000;
                        break;
                    case "hamster":
                        prize = 1500;
                        break;
                    case "dog":
                        prize = 2000;
                        break;
                    case "cat":
                        prize = 2000;
                        break;
                }
                itemsvalue += Number(prize) * Number(data.items[`${itemarray}`]);
            }
            for (const itemarray in data.items) {
                if (data.items[`${itemarray}`] == 0) continue;
                switch (itemarray.toLowerCase()) {
                    case "yacht":
                        theitems.push(
                            `${obeyUi.markup("icon.boat")} ${data.items[`${itemarray}`]} Yacht${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(75000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "lamborghini":
                        theitems.push(
                            `${obeyUi.markup("icon.car")} ${data.items[`${itemarray}`]} Lamborghini${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(50000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "car":
                        theitems.push(
                            `${obeyUi.markup("icon.car")} ${data.items[`${itemarray}`]} Car${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(6400 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "motorbike":
                        theitems.push(
                            `${obeyUi.markup("icon.car")} ${data.items[`${itemarray}`]} Motorbike${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(1500 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "bicycle":
                        theitems.push(
                            `${obeyUi.markup("icon.bike")} ${data.items[`${itemarray}`]} Bicycle${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(500 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;

                    case "nike":
                        theitems.push(
                            `${obeyUi.markup("icon.shoe")} ${data.items[`${itemarray}`]} Nike${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(300 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "tshirt":
                        theitems.push(
                            `${obeyUi.markup("icon.shirt")} ${data.items[`${itemarray}`]} T-Shirt${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(60 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;

                    case "mansion":
                        theitems.push(
                            `${obeyUi.markup("icon.home")} ${data.items[`${itemarray}`]} Mansion${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(45000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "house":
                        theitems.push(
                            `${obeyUi.markup("icon.home")} ${data.items[`${itemarray}`]} House${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(8000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "dirthut":
                        theitems.push(
                            `${obeyUi.markup("icon.game-empty")} ${data.items[`${itemarray}`]} Dirthut${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(150 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;

                    case "pensil":
                        theitems.push(
                            `${obeyUi.markup("icon.edit")} ${data.items[`${itemarray}`]} Pensil${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(20 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "pen":
                        theitems.push(
                            `${obeyUi.markup("icon.edit")} ${data.items[`${itemarray}`]} Pen${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(10 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "condom":
                        theitems.push(
                            `${obeyUi.markup("icon.piece-purple")} ${data.items[`${itemarray}`]} Condom${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(30 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "bottle":
                        theitems.push(
                            `${obeyUi.markup("icon.baby")} ${data.items[`${itemarray}`]} Bottle${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(50 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;

                    case "fish":
                        theitems.push(
                            `${obeyUi.markup("icon.fish")} ${data.items[`${itemarray}`]} Fish${data.items[`${itemarray}`] > 1 ? "es" : ""} | \`${nFormatter(1000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "hamster":
                        theitems.push(
                            `${obeyUi.markup("icon.hamster")} ${data.items[`${itemarray}`]} Hamster${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(1500 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "dog":
                        theitems.push(
                            `${obeyUi.markup("icon.dog")} ${data.items[`${itemarray}`]} Dog${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(2000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                    case "cat":
                        theitems.push(
                            `${obeyUi.markup("icon.cat")} ${data.items[`${itemarray}`]} Cat${data.items[`${itemarray}`] > 1 ? "s" : ""} | \`${nFormatter(2000 * data.items[`${itemarray}`])} ${obeyUi.markup("icon.wallet")}\``
                        );
                        break;
                }
            }
            //return some message!
            if (!args[0])
                return message.reply({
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
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable2"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable3"]))
                            .addFields({ name: "To sell items:", value: `\`${prefix}sell Pen 2\`` }),
                    ],
                });

            let amountofbuy = Number(args[1]) || 1;
            if (amountofbuy == 0)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable4"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable5"])),
                    ],
                });

            var prize = 0;
            switch (args[0].toLowerCase()) {
                case "yacht":
                    prize = 75000;
                    break;
                case "lamborghini":
                    prize = 50000;
                    break;
                case "car":
                    prize = 6400;
                    break;
                case "motorbike":
                    prize = 1500;
                    break;
                case "bicycle":
                    prize = 500;
                    break;

                case "nike":
                    prize = 300;
                    break;
                case "tshirt":
                    prize = 60;
                    break;

                case "mansion":
                    prize = 45000;
                    break;
                case "house":
                    prize = 8000;
                    break;
                case "dirthut":
                    prize = 150;
                    break;

                case "pensil":
                    prize = 20;
                    break;
                case "pen":
                    prize = 10;
                    break;
                case "condom":
                    prize = 30;
                    break;
                case "bottle":
                    prize = 50;
                    break;

                case "fish":
                    prize = 1000;
                    break;
                case "hamster":
                    prize = 1500;
                    break;
                case "dog":
                    prize = 2000;
                    break;
                case "cat":
                    prize = 2000;
                    break;
                default:
                    prize = false;
                    break;
            }

            if (!prize)
                return message.reply({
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
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable6"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable7"]))
                            .addFields({ name: "To sell items:", value: `\`${prefix}sell Pen 2\`` }),
                    ],
                });
            if (data.items[`${args[0].toLowerCase()}`] == 0)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable8"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable9"])),
                    ],
                });
            if (amountofbuy > data.items[`${args[0].toLowerCase()}`])
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable10"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable11"])),
                    ],
                });

            var endprize = prize * amountofbuy * 0.9;

            client.economy.math(`${message.guild.id}-${user.id}`, "-", amountofbuy, `items.${args[0].toLowerCase()}`);
            client.economy.math(`${message.guild.id}-${user.id}`, "+", endprize, `balance`);
            data = client.economy.get(`${message.guild.id}-${user.id}`);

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
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable12"]))
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable13"])),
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["sell"]["variable14"])),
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
