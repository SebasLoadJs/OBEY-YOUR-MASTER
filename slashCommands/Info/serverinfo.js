const obeyUi = require("../../services/assets/system")
const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder,
    ChannelType
} = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const moment = require("moment");
const { swap_pages, handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "serverinfo",
    description: "Muestra información sobre un servidor",
    run: async (client, interaction, cmduser, es, ls, prefix, player, message) => {
        //things u can directly access in an interaction!
        const {
            member,
            channelId,
            guildId,
            applicationId,
            commandName,
            deferred,
            replied,
            ephemeral,
            options,
            id,
            createdTimestamp,
        } = interaction;
        const { guild } = member;

        try {
            function trimArray(arr, maxLen = 25) {
                if (arr.map(this_Code_is_by_Tomato_6966 => this_Code_is_by_Tomato_6966).length > maxLen) {
                    const len = arr.map(this_Code_is_by_Tomato_6966 => this_Code_is_by_Tomato_6966).length - maxLen;
                    arr = arr
                        .map(this_Code_is_by_Tomato_6966 => this_Code_is_by_Tomato_6966)
                        .sort((a, b) => b?.rawPosition - a.rawPosition)
                        .slice(0, maxLen);
                    arr.map(role => `<@&${role.id}>`);
                    arr.push(`${len} more...`);
                }
                return arr.join(", ");
            }
            function emojitrimarray(arr, maxLen = 20) {
                if (arr.length > maxLen) {
                    const len = arr.length - maxLen;
                    arr = arr.slice(0, maxLen);
                    arr.push(`${len} more...`);
                }
                return arr.join(", ");
            }
            guild.owner = await guild.fetchOwner().then(m => m.user);
            message.guild = guild;
            await message.guild.members.fetch();

            let boosts = message.guild.premiumSubscriptionCount;
            var boostlevel = 0;
            if (boosts >= 2) boostlevel = "1";
            if (boosts >= 15) boostlevel = "2";
            if (boosts >= 30) boostlevel = "3 / ∞";
            let maxbitrate = 96000;
            if (boosts >= 2) maxbitrate = 128000;
            if (boosts >= 15) maxbitrate = 256000;
            if (boosts >= 30) maxbitrate = 384000;
            interaction?.reply({
                ephemeral: true,
                embeds: [
                    new Discord.EmbedBuilder()
                        .setAuthor(obeyMeta.asAuthor({
                            name: client.la[ls].cmds.info.serverinfo.author + " " + message.guild.name,
                            iconURL: message.guild.iconURL(),
                            url: "https://discord.com/api/oauth2/authorize?client_id=1460818547193417931&permissions=8&scope=bot%20applications.commands"
                        }))
                        .setColor(es.color)
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .addFields(
                            { name: client.la[ls].cmds.info.serverinfo.field1, value: `${message.guild.owner}\n\`${message.guild.owner.tag}\``, inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field2, value: "`" + moment(message.guild.createdTimestamp).format("DD/MM/YYYY") + "`\n`" + moment(message.guild.createdTimestamp).format("hh:mm:ss") + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field3, value: "`" + moment(message.member.joinedTimestamp).format("DD/MM/YYYY") + "`\n`" + moment(message.member.joinedTimestamp).format("hh:mm:ss") + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field4, value: obeyUi.owned("👁‍🗨 `") + message.guild.channels.cache.size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field5, value: obeyUi.owned("💬 `") + message.guild.channels.cache.filter(channel => channel.type == ChannelType.GuildText).size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field6, value: obeyUi.owned("🔈 `") + message.guild.channels.cache.filter(channel => channel.type == ChannelType.GuildVoice).size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field7, value: obeyUi.owned("😀 `") + message.guild.memberCount + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field8, value: obeyUi.owned("👤 `") + message.guild.members.cache.filter(member => !member.user.bot).size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field9, value: obeyUi.owned("🤖 `") + message.guild.members.cache.filter(member => member.user.bot).size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field10, value: obeyUi.owned("🟢 `") + message.guild.members.cache.filter(member => member.presence && member.presence.status != "offline").size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field11, value: ":black_circle:`" + message.guild.members.cache.filter(member => !member.presence || member.presence.status == "offline").size + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field12, value: obeyUi.owned("<a:nitro_logo:833402717950836806> `") + message.guild.premiumSubscriptionCount + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field13, value: obeyUi.owned("<a:nitro:833402717506502707> `") + boostlevel + "`", inline: true },
                            { name: client.la[ls].cmds.info.serverinfo.field14, value: obeyUi.owned("👾 `") + maxbitrate + " kbps`", inline: true },
                            { name: eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variablex_1"]), value: eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variable1"]) },
                            { name: eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variablex_2"]), value: eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variable1"]) }
                        )
                        .setThumbnail(
                            message.guild.iconURL()
                        )
                        .setFooter(obeyMeta.asFooter(client.getFooter(
                                "ID: " + message.guild.id,
                                message.guild.iconURL()
                            ))
                        ),
                ],
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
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
