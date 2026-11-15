const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const translate = require("translatte");
const { handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "translate",
    category: "Info",
    aliases: ["trans", "tran", "tr"],
    cooldown: 5,
    usage: "translate <from> <to> <TEXT>",
    description: "Translates Text from a Language to another one!",
    type: "util",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            if (!args[0]) return message.reply(handlemsg(client.la[ls].cmds.info.translate.error, { prefix: prefix }));
            if (!args[1]) return message.reply(handlemsg(client.la[ls].cmds.info.translate.error, { prefix: prefix }));
            if (!args[2]) return message.reply(handlemsg(client.la[ls].cmds.info.translate.error, { prefix: prefix }));

            translate(args.slice(2).join(" "), { from: args[0], to: args[1] })
                .then(res => {
                    let embed = new EmbedBuilder()
                        .setColor(es.color)
                        .setAuthor(obeyMeta.asAuthor({ name: handlemsg(client.la[ls].cmds.info.translate.to, { to: args[1] }), iconURL: "https://imgur.com/0DQuCgg.png", url: "https://github.com/SebasLoadJs" }))
                        .setFooter(obeyMeta.asFooter({ text: handlemsg(client.la[ls].cmds.info.translate.from, { from: args[0] }), iconURL: message.author.displayAvatarURL() }))
                        .setDescription(eval(client.la[ls]["cmds"]["info"]["translate"]["variable1"]));
                    message.reply({ embeds: [embed] });
                })
                .catch(err => {
                    let embed = new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(String("```" + err.stack + "```").substring(0, 2000));
                    message.reply({ embeds: [embed] });
                    console.log(err);
                });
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
