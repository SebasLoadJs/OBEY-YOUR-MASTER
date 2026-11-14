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
    name: "inventory",
    category: "Economy",
    aliases: ["ecoinventory"],
    description: "Lets you check how much money you have",
    usage: "inventory [@USER]",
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
            var user;
            if (args[0]) {
                try {
                    user = await GetUser(message, args);
                } catch (e) {
                    if (!e) return message.reply(eval(client.la[ls]["cmds"]["economy"]["inventory"]["variable1"]));
                    return message.reply({
                        content: String("```" + e.message ? String(e.message).substring(0, 1900) : String(e) + "```"),
                    });
                }
            } else {
                user = message.author;
            }
            if (!user || user == null || user.id == null || !user.id) user = message.author;
            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["inventory"]["variable2"]));

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            //get the economy data
            const data = client.economy.get(`${message.guild.id}-${user.id}`);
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
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["inventory"]["variable3"]))
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["inventory"]["variable4"])),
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["inventory"]["variable5"])),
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
