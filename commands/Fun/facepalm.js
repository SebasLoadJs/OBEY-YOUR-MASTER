const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const imageEffects = require('../../services/media/effects');
const Discord = require("discord.js");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const canvacord = require("canvacord");
var ee = require(`${process.cwd()}/config/embed.json`);
const request = require("request");
const emoji = require(`${process.cwd()}/services/assets/legacy`);
module.exports = {
    name: "facepalm",
    aliases: [""],
    category: "Fun",
    description: "COMANDO DE IMAGEN",
    usage: "facepalm  @user",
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
            let tempmsg = await message.reply({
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
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setAuthor(obeyMeta.asAuthor({ name: "Obteniendo datos de imagen...", iconURL: obeyUi.image("motion.cargando") })),
                ],
            });
            //find the USER
            let user = message.mentions.users.first();
            if (!user && args[0] && args[0].length == 18) {
                let tmp = await client.users.fetch(args[0]).catch(() => {});
                if (tmp) user = tmp;
                if (!tmp) return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["facepalm"]["variable2"]) });
            } else if (!user && args[0]) {
                let alluser = message.guild.members.cache.map(member => String(member.user.username).toLowerCase());
                user = alluser.find(user => user.includes(args[0].toLowerCase()));
                user = message.guild.members.cache.find(me => me.user.username.toLowerCase() == user).user;
                if (!user || user == null || !user.id)
                    return message.reply({ content: eval(client.la[ls]["cmds"]["fun"]["facepalm"]["variable3"]) });
            } else {
                user = message.mentions.users.first() || message.author;
            }
            let avatar = user.displayAvatarURL({
                dynamic: false,
            });
            let image = await imageEffects.facepalm(avatar);
            let attachment = await new AttachmentBuilder(image, { name: "facepalm.png" });

            message
                .reply({
                    embeds: [
                        tempmsg.embeds[0]
                            .setAuthor(obeyMeta.asAuthor({ name: `Meme para: ${user.username}`, iconURL: avatar }))
                            .setColor(es.color)
                            .setImage("attachment://facepalm.png"),
                    ],
                    files: [attachment],
                })
                .catch(() => {})
                .then(msg => tempmsg.delete().catch(() => {}));
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["fun"]["facepalm"]["variable4"])),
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
