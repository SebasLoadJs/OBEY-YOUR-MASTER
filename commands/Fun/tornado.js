const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
﻿const Discord = require("discord.js");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const canvacord = require("canvacord");
var ee = require(`${process.cwd()}/config/embed.json`);
const request = require("request");
const emoji = require(`${process.cwd()}/services/assets/legacy`);
module.exports = {
    name: "tornado",
    aliases: [""],
    category: "Fun",
    description: "COMANDO DE IMAGEN",
    usage: "tornado <TEXT1 ++ TEXT2>",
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
        //send loading message
        var tempmsg = await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(ee.color)
                    .setAuthor(obeyMeta.asAuthor({ name: "Obteniendo datos de imagen...", iconURL: obeyUi.image("motion.cargando") })),
            ],
        });
        //get the additional text
        var text1 = args.join(" ").split("++")[0];
        var text2 = args.join(" ").split("++")[1];
        //If no text added, return error
        if (!text1 || !text2)
            return tempmsg
                .edit({
                    embeds: [
                        tempmsg.embeds[0]
                            .setTitle(eval(client.la[ls]["cmds"]["fun"]["tornado"]["variable2"]))
                            .setColor("#ED4245")
                            .setDescription(eval(client.la[ls]["cmds"]["fun"]["tornado"]["variable3"])),
                    ],
                })
                .catch(() => {});

        //get the memer image
        client.memer.tornado(text1, text2).then(image => {
            //make an attachment
            var attachment = new AttachmentBuilder(image, { name: "tornado.png" });
            //delete old message
            tempmsg.delete();
            //send new Message
            message
                .reply({
                    embeds: [
                        tempmsg.embeds[0]
                            .setAuthor(obeyMeta.asAuthor({ name: `Meme para: ${message.author.username}`, iconURL: message.author.displayAvatarURL() }))
                            .setColor(es.color)
                            .setImage("attachment://tornado.png"),
                    ],
                    files: [attachment],
                })
                .catch(() => {});
        });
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
