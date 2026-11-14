const obeyMeta = require("../../services/presentation/metadata")
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { EmbedBuilder } = require("discord.js");
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "work",
    category: "Economy",
    description: "Lets you work a job",
    usage: "work",
    type: "earn",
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

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["work"]["variable1"]));
            let data = client.economy.get(`${message.guild.id}-${user.id}`);
            //time delay for the Work
            let timeout = 25 * 60 * 1000;
            //if user is on cooldown error
            if (data.work !== 0 && timeout - (Date.now() - data.work) > 0) {
                let time = duration(timeout - (Date.now() - data.work));
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: user.username, iconURL: user.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["work"]["variable2"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["work"]["variable3"])),
                    ],
                });
            }
            let replies = [
                "Programmer",
                "Builder",
                "Waiter",
                "Busboy",
                "Chief",
                "Mechanic",
                "Prostitute",
                "Stripper",
                "Dancer",
                "Drawer",
                "Lawer",
                "Agent",
                "Superman",
                "Moderator",
                "Gamer",
            ];
            //get a random work job
            let result = Math.floor(Math.random() * replies.length);
            //get a random money amount
            let amount = Math.floor(Math.random() * 200) + 50;
            if (amount > 200) amount = amount - Math.floor(Math.random() * 50) + 1;
            amount = amount * data.black_market.boost.multiplier;
            //add the Money to the User's Balance in this Guild
            client.economy.math(`${message.guild.id}-${user.id}`, "+", amount, "balance");
            //set the current time to the db
            client.economy.set(`${message.guild.id}-${user.id}`, Date.now(), "work");
            //get the new data
            data = client.economy.get(`${message.guild.id}-${user.id}`);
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
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["work"]["variable4"]))
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["work"]["variable5"])),
                ],
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: (1)[
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["work"]["variable6"]))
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
