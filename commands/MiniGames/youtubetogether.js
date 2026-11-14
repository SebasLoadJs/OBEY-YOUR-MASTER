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
    name: "youtubetogether",
    aliases: ["yttogether", "ytt", "watchtogether", "wt", "together", "yt", "youtube"],
    category: "MiniGames",
    description: "Generate a youtube link to watch youtube together (through discord)",
    usage: "youtubetogether --> Click on the Link | YOU HAVE TO BE IN A VOICE CHANNEL!",
    type: "voice",
    /*
755827207812677713 Poker Night
773336526917861400 Betrayal.io
832012586023256104 Chess
773336526917861400 End-Game
755600276941176913 YouTube Together
814288819477020702 Fishington.io
    */
    run: async (client, message, args, cmduser, text, prefix) => {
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
                        .setTitle(eval(client.la[ls]["cmds"]["minigames"]["youtubetogether"]["variable1"]))
                );
            if (!channel.permissionsFor(channel.guild.members.me).has(PermissionFlagsBits.CreateInstantInvite)) {
                const nochannel = new EmbedBuilder()
                    .setDescription(eval(client.la[ls]["cmds"]["minigames"]["youtubetogether"]["variable2"]))
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)));
                return message.reply(nochannel);
            }
            await fetch(`https://discord.com/api/v8/channels/${channel.id}/invites`, {
                method: "POST",
                body: JSON.stringify({
                    max_age: 86400,
                    max_uses: 0,
                    target_application_id: "755600276941176913", // youtube together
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
                    if (invite.error || !invite.code) {
                        return message.reply(
                            new EmbedBuilder()
                                .setDescription(eval(client.la[ls]["cmds"]["minigames"]["youtubetogether"]["variable3"]))
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        );
                    }
                    message.reply(eval(client.la[ls]["cmds"]["minigames"]["youtubetogether"]["variable4"]));
                });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply(
                new Discord.EmbedBuilder()
                    .setColor(es.wrongcolor)
                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                    .setTitle(client.la[ls].common.erroroccur)
                    .setDescription(eval(client.la[ls]["cmds"]["minigames"]["youtubetogether"]["variable5"]))
            );
        }
    },
};
