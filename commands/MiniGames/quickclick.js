const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { QuickClick } = require('../../services/games')
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "quickclick",
    category: "MiniGames",
    description: "Plays a Game",
    aliases: ["quickclicker"],
    type: "buttons",
    usage: "quickclick --> Play the Game",
     run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");let ls = client.settings.get(message.guild.id, "language")
        if(!client.settings.get(message.guild.id, "MINIGAMES")){
          return message.reply({ embeds: [new EmbedBuilder()
            .setColor(es.wrongcolor)
            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
            .setTitle(obeyUi.limit(client.la[ls].common.disabled.title, 256))
            .setDescription(obeyUi.limit(require(`${process.cwd()}/bot/runtime/functions`).handlemsg(client.la[ls].common.disabled.description, {prefix: prefix}), 4096))] }
          );
        }
        await QuickClick({
          message: message,
          embed: {
            title: 'Quick Click',
            color: es.color,
            footer: es.footertext,
            timestamp: true,
          },
          time: 60000,
          waitMessage: 'The buttons may appear anytime now!',
          startMessage:
            'First person to press the correct button will win. You have **{{time}}**!',
          winMessage: 'GG, <@{{winner}}> pressed the button in **{{time}} seconds**.',
          loseMessage: 'No one pressed the button in time. So, I dropped the game!',
          emoji: '👆',
          ongoingMessage:
            "A game is already runnning in <#{{channel}}>. You can't start a new one!",
        });

    }
  }
