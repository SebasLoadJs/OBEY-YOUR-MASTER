const obeyMeta = require("../../services/presentation/metadata")
const { GuessThePokemon } = require('../../services/games')
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "guessthepokemon",
    category: "MiniGames",
    description: "Plays a Game",
    aliases: ["guesspokemon"],
    usage: "guessthepokemon --> Play the Game",
    type: "text",
     run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");let ls = client.settings.get(message.guild.id, "language")
        if(!client.settings.get(message.guild.id, "MINIGAMES")){
          return message.reply({ embeds: [new EmbedBuilder()
            .setColor(es.wrongcolor)
            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
            .setTitle(client.la[ls].common.disabled.title)
            .setDescription(require(`${process.cwd()}/bot/runtime/functions`).handlemsg(client.la[ls].common.disabled.description, {prefix: prefix}))] }
          );
        }
        await GuessThePokemon({
          message: message,
          embed: {
            title: 'Guess The Pokémon',
            description:
              '**Type:**\n{{type}}\n\n**Abilities:**\n{{abilities}}\n\nYou only have **{{time}}** to guess the pokémon.',
            color: es.color,
            footer: es.footertext,
            timestamp: true,
          },
          thinkMessage: 'I am thinking',
          othersMessage: 'Only <@{{author}}> can use the buttons!',
          winMessage:
            'GG, It was a **{{answer}}**. You got it correct in **{{time}}**.',
          loseMessage: 'Better luck next time! It was a **{{answer}}**.',
          time: 60000,
          incorrectMessage: "No {{author}}! The pokémon isn't `{{answer}}`",
          buttonText: 'Cancel',
        });


    }
  }
