const obeyMeta = require("../../services/presentation/metadata")
const { GuessTheNumber } = require("../../services/games");
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "guessthenumber",
    category: "MiniGames",
    description: "Plays a Game",
    aliases: ["guessnumber"],
    usage: "guessthenumber --> Play the Game",
    type: "text",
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
        await GuessTheNumber({
            interaction: message,
            embeds: [{
                footer: {
                    text: es.footertext,
                },
                title: "Guess The Number",
                description: "You have **{{time}}** to guess the number. (1-100)",
                color: es.color,
                timestamp: new Date(),
            }],
            publicGame: true,
            number: Math.floor(Math.random() * 100) + 1,
            time: 60000,
            winMessage: {
                publicGame:
                    "GG, The number which I guessed was **{{number}}**. <@{{winner}}> made it in **{{time}}**.\n\n__**Stats of the game:**__\n**Duration**: {{time}}\n**Number of participants**: {{totalparticipants}} Participants\n**Participants**: {{participants}}",
                privateGame: "GG, The number which I guessed was **{{number}}**. You made it in **{{time}}**.",
            },
            loseMessage: "Better luck next time! The number which I guessed was **{{number}}**.",
            bigNumber: "No {{author}}! My number is greater than **{{number}}**.",
            smallNumber: "No {{author}}! My number is smaller than **{{number}}**.",
            otherMessage: "Only <@{{author}}> can use the buttons!",
            button: "Cancel",
            ongoingMessage: "A game is already runnning in <#{{channel}}>. You can't start a new one!",
            returnWinner: false,
        });
    },
};
