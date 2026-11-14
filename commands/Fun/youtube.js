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
    name: "youtubememe",
    aliases: [""],
    category: "Fun",
    description: "COMANDO DE IMAGEN",
    usage: "youtubememe @Usuario <TEXT>",
    type: "usertext",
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
        //get pinged user, if not then use cmd user
        var user = message.mentions.users.first();
        //if user pinged, shift the args,
        if (user) args.shift();
        //else not and define the user to be message.author
        else user = message.author;
        //get avatar of the user
        var avatar = user.displayAvatarURL();
        //get the additional text
        var text = args.join(" ");
        //If no text added, return error
        if (!text)
            return tempmsg
                .edit({
                    embeds: [
                        tempmsg.embeds[0]
                            .setTitle(eval(client.la[ls]["cmds"]["fun"]["youtube"]["variable2"]))
                            .setColor("#ED4245")
                            .setDescription(eval(client.la[ls]["cmds"]["fun"]["youtube"]["variable3"])),
                    ],
                })
                .catch(() => {});

        //get the memer image
        client.memer.youtube(avatar, user.username, text).then(image => {
            //make an attachment
            var attachment = new AttachmentBuilder(image, { name: "youtube.png" });
            //delete old message
            tempmsg.delete();
            //send new Message
            message
                .reply({
                    embeds: [
                        tempmsg.embeds[0]
                            .setAuthor(obeyMeta.asAuthor({ name: `Meme para: ${user.username}`, iconURL: avatar }))
                            .setColor(es.color)
                            .setImage("attachment://youtube.png"),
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
