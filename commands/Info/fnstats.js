const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const Canvas = null; // discord-canvas incompatible con Node 22
const { EmbedBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { GetUser, GetGlobalUser, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "fnstats",
    aliases: ["fortnitestats", "fstats"],
    category: "Info",
    description: "Shows the Fortnite Stats of a Usuario",
    usage: "fnstatns @USER | fnstats <platform> <Epic> | usermentions will only work if the user verification is setup",
    type: "games",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let usermention = message.mentions.users.first();
            let Epic, platform;
            if (!usermention) {
                if (!args[0] || !args[1]) {
                    client.epicgamesDB.ensure(message.author.id, {
                        epic: "",
                        user: message.author.id,
                        guild: message.guild.id,
                        Platform: "",
                        InputMethod: "",
                    });
                    let data = client.epicgamesDB.get(message.author.id);
                    if (!data.epic || data.epic.length < 5)
                        return message.reply(
                            `${obeyUi.markup("icon.error")} **Your Account is not linked!**\nPlease enter a Epic Games name for individual Search!\n>Usage: \`fnstats <platform> <Epic>\``
                        );
                    Epic = data.epic;
                    platform = data.Platform;
                } else {
                    Epic = args.slice(1).join(" ");
                    if (!Epic) return message.reply("Por favor enter a Epic Games name!\n>Usage: `fnstats <platform> <Epic>`");
                    platform = String(args[0]).toLowerCase() || "PC".toLowerCase();
                    if (platform !== "pc" && platform !== "xbl" && platform !== "psn")
                        return message.channel.send(
                            "Please enter a valid platform\n> Valid Platforms: `xbl, psn, pc`\n> Usage: `fnstats <platform> <Epic>`"
                        );
                }
            } else {
                client.epicgamesDB.ensure(message.author.id, {
                    epic: "",
                    user: message.author.id,
                    guild: message.guild.id,
                    Platform: "",
                    InputMethod: "",
                });
                let data = client.epicgamesDB.get(message.author.id);
                if (!data.epic || data.epic.length < 5)
                    return message.reply(`${obeyUi.markup("icon.error")} **${message.author.username}** did not verify/connect their Epic Games Account`);
                Epic = data.epic;
                platform = data.Platform;
            }
            try {
                if (platform !== "pc" && platform !== "xbl" && platform !== "psn") platform = "pc";
                let themsg = await message.reply(`${obeyUi.markup("motion.cargando")} Getting the Fortnite Stats of ${Epic}`);
                const stats = new Canvas.FortniteStats();
                const image = await stats
                    .setToken(process.env.fortnitetracker || config.fortnitetracker)
                    .setUser(Epic)
                    .setPlatform(platform.toLowerCase())
                    .toAttachment();
                if (!image) return message.channel.send("User not found / Epic INvalid");
                let attachment = new Discord.AttachmentBuilder(image.toBuffer(), "FortniteStats.png");
                themsg.edit({ content: `Stats of: \`${Epic}\` on \`${platform}\``, files: [attachment] });
            } catch (e) {
                console.log(e.stack ? String(e.stack).grey : String(e).grey);
                message.channel.send("EPIC INVALID");
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["avatar"]["variable1"]), 4096)),
                ],
            });
        }
    },
};
/*
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 * Desarrollado por Melodia | https://github.com/melodiabl
 * @INFO
 */
