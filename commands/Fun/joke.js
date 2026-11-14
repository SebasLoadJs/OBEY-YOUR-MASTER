const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const canvacord = require("canvacord");
var ee = require(`${process.cwd()}/config/embed.json`);
const request = require("request");
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const got = require("got");
const path = require("path");
module.exports = {
    name: path.parse(__filename).name,
    category: "Fun",
    usage: `${path.parse(__filename).name} [@Usuario]`,
    type: "user",
    description: "*Comando de imagen al estilo:* " + path.parse(__filename).name,
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "FUN")) {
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
            got("https://www.reddit.com/r/jokes/random/.json")
                .then(response => {
                    let content = JSON.parse(response.body);
                    var title = content[0].data.children[0].data.title;
                    var joke = content[0].data.children[0].data.selftext;
                    let jokeembed = new EmbedBuilder()
                        .setDescription(joke)
                        .setColor(es.color)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(title)
                        .setAuthor(obeyMeta.asAuthor({ name: "Joke" }))
                        .setTimestamp();
                    return message.reply({ embeds: [jokeembed] });
                })
                .catch(() => {});
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["fun"]["joke"]["variable2"])),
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
