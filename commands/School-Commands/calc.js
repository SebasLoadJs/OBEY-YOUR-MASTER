const obeyMeta = require("../../services/presentation/metadata")
const math = require("math-expression-evaluator");
const ms = require("ms");
const moment = require("moment");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
module.exports = {
    name: "calc",
    aliases: ["calculate"],
    category: "School-Commands",
    description: "Calculates a math equation",
    usage: "calc <INPUT>",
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
        //command

        if (args.length < 1)
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable1"]))
                        .setDescription(eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable2"])),
                ],
            });

        let answer;

        try {
            answer = math.eval(args.join(" "));
        } catch (err) {
            message.reply({ content: eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable3"]) });
        }

        message.reply({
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
                    .setDescription(eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable4"]))
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .addFields({ name: eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variablex_5"]), value: eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable5"]) })
                    .addFields({ name: eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variablex_6"]), value: eval(client.la[ls]["cmds"]["schoolcommands"]["calc"]["variable6"]) }),
            ],
        });
    },
};
