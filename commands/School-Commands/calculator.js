const obeyMeta = require("../../services/presentation/metadata")
const math = require("math-expression-evaluator");
const ms = require("ms");
const moment = require("moment");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { ButtonBuilder, ActionRowBuilder } = require("discord.js");
const { Calculator } = require("@m3rcena/weky");
module.exports = {
    name: "calculator",
    aliases: ["ti82", "taschenrechner"],
    category: "School-Commands",
    description: "Allows you to use a calculator",
    usage: "calc",
    type: "math",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "SCHOOL")) {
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
        await Calculator({
            interaction: message,
            embeds: [{
                title: "Calculator",
                color: es.color,
                footer: {
                    text: es.footertext,
                },
            }],
            disabledQuery: "Calculator got disabled!",
            invalidQuery: "The provided equation is invalid!",
        });
    },
};
