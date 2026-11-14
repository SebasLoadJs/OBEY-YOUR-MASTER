const obeyMeta = require("../../services/presentation/metadata")
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);

module.exports = {
    name: "randomcase",
    aliases: ["randomcasetext"],
    category: "MiniGames",
    description: "Make Text to random Cases?",
    usage: "randomcase TEXT",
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
        message.reply(randomCase(args[0] ? args.join(" ") : "No Text Added! Please Retry!"));
    },
};
function randomCase(string) {
    let result = "";
    if (!string) throw new TypeError("Error: A string was not specified.");
    if (typeof string !== "string") {
        throw new TypeError("Error: Provided string is Invalid.");
    }
    for (const i in string) {
        const Random = Math.floor(Math.random() * 2);
        result += Random == 1 ? string[i].toLowerCase() : string[i].toUpperCase();
    }
    return result;
}
