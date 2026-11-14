const obeyMeta = require("../../services/presentation/metadata")
const weather = require("weather-js");
const Discord = require("discord.js");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const canvacord = require("canvacord");
var ee = require(`${process.cwd()}/config/embed.json`);
const request = require("request");
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const path = require("path");
module.exports = {
    name: path.parse(__filename).name,
    category: "Fun",
    usage: `${path.parse(__filename).name} <C/F> <Location>`,
    description: "*Comando de imagen al estilo:* " + path.parse(__filename).name,
    type: "text",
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
        let degree;
        if (!args[0]) return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["weather"]["variable1"]) });
        if (args[0].toLowerCase() === "c" || args[0].toLowerCase() === "f") {
            degree = args[0].toUpperCase();
        } else {
            return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["weather"]["variable2"]) });
        }
        if (!args[1]) return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["weather"]["variable3"]) });
        weather.find(
            {
                search: args[1],
                degreeType: degree,
            },
            function (e, result) {
                if (e) return console.log(e.stack ? String(e.stack).grey : String(e).grey);
                try {
                    let embed = new EmbedBuilder()
                        .setColor(es.color)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(eval(client.la[ls]["cmds"]["fun"]["weather"]["variable4"]))
                        .setThumbnail(result[0].current.imageUrl)
                        .setDescription(eval(client.la[ls]["cmds"]["fun"]["weather"]["variable5"]))
                        .addFields({ name: "**Temp:**", value: `${result[0].current.temperature}°${result[0].location.degreetype}`, inline: true })
                        .addFields({ name: "**Weather:**", value: `${result[0].current.skytext}`, inline: true })
                        .addFields({ name: "**Day:**", value: `${result[0].current.shortday}`, inline: true })
                        .addFields({ name: "**Feels like:**", value: `${result[0].current.feelslike}°${result[0].location.degreetype}`, inline: true })
                        .addFields({ name: "**Humidity:**", value: `${result[0].current.humidity}%`, inline: true })
                        .addFields({ name: "**Wind:**", value: `${result[0].current.winddisplay}`, inline: true });
                    message.reply({ embeds: [embed] });
                } catch (e) {
                    console.log(String(e.stack).grey.bgRed);
                    return message.reply({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(client.la[ls].common.erroroccur)
                                .setDescription(eval(client.la[ls]["cmds"]["fun"]["weather"]["variable6"])),
                        ],
                    });
                }
            }
        );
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
