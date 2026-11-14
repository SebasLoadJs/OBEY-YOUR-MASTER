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
    name: "bed",
    aliases: [""],
    category: "Fun",
    description: "COMANDO DE IMAGEN",
    usage: "bed @Usuario @User2",
    type: "user",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "FUN")) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.disabled.title, 256))
                        .setDescription(
                            obeyUi.limit(require(`${process.cwd()}/bot/runtime/functions`).handlemsg(
                                client.la[ls].common.disabled.description,
                                { prefix: prefix }
                            ), 4096)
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
        //find the USER
        let user = message.mentions.users.first();
        if (!user && args[0] && args[0].length == 18) {
            let tmp = await client.users.fetch(args[0]).catch(() => {});
            if (tmp) user = tmp;
            if (!tmp) return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["bed"]["variable2"]) });
        } else if (!user && args[0]) {
            let alluser = message.guild.members.cache.map(member => String(member.user.username).toLowerCase());
            user = alluser.find(user => user.includes(args[0].toLowerCase()));
            user = message.guild.members.cache.find(me => me.user.username.toLowerCase() == user).user;
            if (!user || user == null || !user.id)
                return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["bed"]["variable3"]) });
        } else {
            user = message.mentions.users.first() || message.author;
        }
        //find the USER
        let user2 = message.mentions.users.last();
        if (!user2 && args[1] && args[1].length == 18) {
            let tmp = await client.users.fetch(args[1]).catch(() => {});
            if (tmp) user2 = tmp;
            if (!tmp) user2 = message.author;
        } else if (!user2 && args[1]) {
            let alluser = message.guild.members.cache.map(member => String(member.user.username).toLowerCase());
            user2 = alluser.find(user => user.includes(args[1].toLowerCase()));
            user2 = message.guild.members.cache.find(me => me.user.username.toLowerCase() == user2).user;
            if (!user2 || user2 == null || !user2.id) user2 = message.author;
        } else {
            user2 = message.mentions.users.last() || message.author;
        }
        if (user.id == user2.id) user2 == message.author;
        if (user.id == user2.id)
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(obeyUi.owned("❌ ¡Olvidaste mencionar al menos a un miembro!"), 256))
                        .setDescription(obeyUi.limit(`Usage: \`${prefix}bed <@User1> [@User2]\``, 4096)),
                ],
            });
        let avatar1 = user.displayAvatarURL({
            dynamic: false,
        });
        let avatar2 = user2.displayAvatarURL({
            dynamic: false,
        });
        client.memer.bed(avatar1, avatar2).then(image => {
            //make an attachment
            var attachment = new AttachmentBuilder(image, { name: "bed.png" });
            //delete old message
            tempmsg.delete();
            //send new Message
            message
                .reply({
                    embeds: [
                        tempmsg.embeds[0]
                            .setAuthor(obeyMeta.asAuthor({ name: `Meme para: ${user1.tag} | ${user2.tag}`, iconURL: avatar1 }))
                            .setColor(es.color)
                            .setImage("attachment://bed.png"),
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
