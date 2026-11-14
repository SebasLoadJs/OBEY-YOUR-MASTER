const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { parseMilliseconds, duration, GetUser, nFormatter, ensure_economy_user } = require(
    `${process.cwd()}/bot/runtime/functions`
);
module.exports = {
    name: "rob",
    category: "Economy",
    description: "Rob Money from a Specific Usuario, you can Ping him, add his ID / Username, it will be a random amount!",
    usage: "rob @USER",
    type: "game",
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
                    if (!e) return message.reply(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable1"]));
                    return message.reply({
                        content: String("```" + e.message ? String(e.message).substring(0, 1900) : String(e) + "```"),
                    });
                }
            }
            if (!user)
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: message.author.username, iconURL: message.author.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable2"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable3"])),
                    ],
                });
            if (user.bot) return message.reply(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable4"]));

            //ensure the economy data
            ensure_economy_user(client, message.guild.id, user.id);
            //ensure the economy data
            ensure_economy_user(client, message.guild.id, message.author.id);
            //get the economy data
            let data = client.economy.get(`${message.guild.id}-${message.author.id}`);
            let data2 = client.economy.get(`${message.guild.id}-${user.id}`);

            //get the delays
            let timeout = 86400000;

            if (data.rob !== 0 && timeout - (Date.now() - data.rob) > 0) {
                let time = duration(timeout - (Date.now() - data.rob));
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter({ text: message.author.username, iconURL: message.author.displayAvatarURL() }))
                            .setTitle(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable5"]))
                            .setDescription(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable6"])),
                    ],
                });
            }
            if (data2.balance < 500) return message.reply(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable7"]));
            let amountarray = [300, 350, 400, 340, 360, 350, 355, 345, 365, 350, 340, 360, 325, 375, 312.5, 387.5];
            let amount = Math.floor(amountarray[Math.floor(Math.random() * amountarray.length)]);
            amount = amount * data.black_market.boost.multiplier;
            //add the Money to the User's Balance in this Guild
            client.economy.math(`${message.guild.id}-${message.author.id}`, "+", amount, "balance");
            client.economy.math(`${message.guild.id}-${user.id}`, "-", amount, "balance");
            //set the current time to the db
            client.economy.set(`${message.guild.id}-${message.author.id}`, Date.now(), "rob");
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
                        .setTitle(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable8"]))
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable9"])),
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
                        .setDescription(eval(client.la[ls]["cmds"]["economy"]["rob"]["variable10"])),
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
