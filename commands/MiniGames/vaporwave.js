const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "vaporwave",
    aliases: ["vaporwavetext"],
    category: "MiniGames",
    description: "Would you Rather?",
    usage: "vaporwave TEXT",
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

        message.reply(vaporwave(args[0] ? args.join(" ") : "No Text Added! Please Retry!"));
    },
};
function vaporwave(string) {
    return string
        .replace(/[a-zA-Z0-9!?.'";:\][}{)(@#$%^&*\-_=+`~><]/g, char => String.fromCharCode(0xfee0 + char.charCodeAt(0)))
        .replace(/ /g, "　");
}
