const obeyMeta = require("../../services/presentation/metadata")
const { WouldYouRather } = require("../../services/games");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "wouldyourather",
    aliases: ["wyr"],
    category: "MiniGames",
    description: "Would you Rather?",
    usage: "wouldyourather --> Play the Game",
    type: "buttons",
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
        await WouldYouRather({
            interaction: message,
            embeds: [{
                title: "Will you press the button?",
                description: "```{{statement1}}```\n**but**\n\n```{{statement2}}```",
                color: es.color,
                footer: {
                    text: es.footertext,
                },
                timestamp: new Date(),
            }],
            button: { optionA: "Yes", optionB: "No" },
            thinkMessage: "I am thinking",
            othersMessage: "Only <@{{author}}> can use the buttons!",
        });
    },
};
