const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder, AttachmentBuilder,
    PermissionFlagsBits
} = require("discord.js");
const Discord = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const fetch = require("node-fetch");
module.exports = {
    name: "poker-night",
    aliases: ["pokernight", "poker"],
    category: "MiniGames",
    type: "voice",
    description: "Generate a poker-night link to play poker with your friends. (through discord)",
    usage: "poker-night --> Click on the Link | YOU HAVE TO BE IN A VOICE CHANNEL!",
    /*
755827207812677713 Poker Night
773336526917861400 Betrayal.io
832012586023256104 Chess
773336526917861400 End-Game
755600276941176913 YouTube Together
814288819477020702 Fishington.io
    */
    run: async (client, message, args, cmduser, text, prefix) => {
        return message.reply("This Comando is not currently not supported!");

        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "MINIGAMES")) {
            return message.reply({ embeds: [
                new EmbedBuilder()
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setTitle(client.la[ls].common.disabled.title)
                    .setDescription(
                        require(`${process.cwd()}/bot/runtime/functions`).handlemsg(client.la[ls].common.disabled.description, {
                            prefix: prefix,
                        })
                    )] }
            );
        }
        try {
            const { channel } = message.member.voice;
            if (!channel)
                return message.reply(
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(eval(client.la[ls]["cmds"]["minigames"]["poker-night"]["variable1"]))
                );
            if (!channel.permissionsFor(channel.guild.members.me).has(PermissionFlagsBits.CreateInstantInvite)) {
                const nochannel = new EmbedBuilder()
                    .setDescription(eval(client.la[ls]["cmds"]["minigames"]["poker-night"]["variable2"]))
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)));
                return message.reply(nochannel);
            }

            fetch(`https://discord.com/api/v8/channels/${channel.id}/invites`, {
                method: "POST",
                body: JSON.stringify({
                    max_age: 86400,
                    max_uses: 0,
                    target_application_id: "755827207812677713", // poker night
                    target_type: 2,
                    temporary: false,
                    validate: null,
                }),
                headers: {
                    Authorization: `Bot ${process.env.BOT_TOKEN || process.env.token || client.token || config.token}`,
                    "Content-Type": "application/json",
                },
            })
                .then(res => res.json())
                .then(invite => {
                    if (!invite.code) {
                        return message.reply(
                            new EmbedBuilder()
                                .setDescription(eval(client.la[ls]["cmds"]["minigames"]["poker-night"]["variable3"]))
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        );
                    }

                    message.reply(eval(client.la[ls]["cmds"]["minigames"]["poker-night"]["variable4"]));
                });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply(
                new Discord.EmbedBuilder()
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setTitle(client.la[ls].common.erroroccur)
                    .setDescription(eval(client.la[ls]["cmds"]["minigames"]["poker-night"]["variable5"]))
            );
        }
    },
};
