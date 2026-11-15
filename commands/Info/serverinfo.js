const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder, ChannelType } = require("discord.js");
const config = require(`../../config/config.json`);
var ee = require(`../../config/embed.json`);
const emoji = require(`../../services/assets/legacy`);
const moment = require("moment");
const { swap_pages2, handlemsg } = require(`../../bot/runtime/functions`);
module.exports = {
    name: "serverinfo",
    aliases: ["sinfo"],
    category: "Info",
    description: "Shows info about a server",
    usage: "serverinfo",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix, player) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            function trimArray(arr, maxLen = 40) {
                if ([...arr.values()].length > maxLen) {
                    const len = [...arr.values()].length - maxLen;
                    arr = [...arr.values()].sort((a, b) => b?.rawPosition - a.rawPosition).slice(0, maxLen);
                    arr.map(role => `<@&${role.id}>`);
                    arr.push(`${len} more...`);
                }
                return arr.join(", ");
            }
            message.guild.owner = await message.guild
                .fetchOwner()
                .then(m => m.user)
                .catch(() => {});
            await message.guild.members.fetch().catch(() => {});
            function emojitrimarray(arr, maxLen = 35) {
                if (arr.length > maxLen) {
                    const len = arr.length - maxLen;
                    arr = arr.slice(0, maxLen);
                    arr.push(`${len} more...`);
                }
                return arr.join(", ");
            }
            let boosts = message.guild.premiumSubscriptionCount;
            var boostlevel = 0;
            if (boosts >= 2) boostlevel = "1";
            if (boosts >= 7) boostlevel = "2";
            if (boosts >= 14) boostlevel = "3 / ∞";
            let maxbitrate = 96000;
            if (boosts >= 2) maxbitrate = 128000;
            if (boosts >= 7) maxbitrate = 256000;
            if (boosts >= 14) maxbitrate = 384000;
            let embed = new Discord.EmbedBuilder()
                .setAuthor(obeyMeta.asAuthor(client.getAuthor(
                        client.la[ls].cmds.info.serverinfo.author + " " + message.guild.name,
                        message.guild.iconURL(),
                        "https://discord.com/api/oauth2/authorize?client_id=1460818547193417931&permissions=8&scope=bot%20applications.commands"
                    )))
                .setThumbnail(
                    es.thumb
                        ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                            ? es.footericon
                            : client.user.displayAvatarURL()
                        : null
                );
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field1, value: `${message.guild.owner}\n\`${message.guild.owner.tag}\``, inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field2, value: "`" +
                    moment(message.guild.createdTimestamp).format("DD/MM/YYYY") +
                    "`\n" +
                    "`" +
                    moment(message.guild.createdTimestamp).format("hh:mm:ss") +
                    "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field3, value: "`" +
                    moment(message.member.joinedTimestamp).format("DD/MM/YYYY") +
                    "`\n" +
                    "`" +
                    moment(message.member.joinedTimestamp).format("hh:mm:ss") +
                    "`", inline: true });

            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field4, value: obeyUi.owned("👁‍🗨 `") + message.guild.channels.cache.size + "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field5, value: obeyUi.owned("💬 `") + message.guild.channels.cache.filter(channel => channel.type == ChannelType.GuildText).size + "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field6, value: obeyUi.owned("🔈 `") + message.guild.channels.cache.filter(channel => channel.type == ChannelType.GuildVoice).size + "`", inline: true });

            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field7, value: `${obeyUi.markup("icon.face-smile")} \`${message.guild.memberCount}\`/${message.guild.maximumMembers ? "100.000" : message.guild.maximumMembers}`, inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field8, value: obeyUi.owned("👤 `") + message.guild.members.cache.filter(member => !member.user.bot).size + "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field9, value: obeyUi.owned("🤖 `") + message.guild.members.cache.filter(member => member.user.bot).size + "`", inline: true });

            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> Rules Channel:**"), value: `${message.guild.rulesChannel ? `<#${message.guild.rulesChannelId}>` : obeyUi.owned("<:no:833101993668771842> `No Channel`")}`, inline: true });
            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> Public Updates Channel:**"), value: `${message.guild.publicUpdatesChannel ? `<#${message.guild.publicUpdatesChannelId}>` : obeyUi.owned("<:no:833101993668771842> `No Channel`")}`, inline: true });
            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> AFK Channel:**"), value: `${message.guild.afkChannel ? `<#${message.guild.afkChannelId}>` : obeyUi.owned("<:no:833101993668771842> `No Channel`")}`, inline: true });

            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> NSFW Level:**"), value: `\`${message.guild.nsfwLevel}\``, inline: true });
            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> Verifcation Level:**"), value: `\`${message.guild.verificationLevel}\``, inline: true });
            embed.addFields({ name: obeyUi.owned("**<:arrow:832598861813776394> Explicit Content Filter:**"), value: `\`${message.guild.explicitContentFilter}\``, inline: true });

            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field10, value: obeyUi.owned("🟢 `") +
                    message.guild.members.cache.filter(
                        member => member.presence && member.presence && member.presence.status != "offline"
                    ).size +
                    "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field11, value: ":black_circle:`" +
                    message.guild.members.cache.filter(
                        member => !member.presence || (member.presence && member.presence.status == "offline")
                    ).size +
                    "`", inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field12, value: obeyUi.owned("<a:nitro_logo:833402717950836806> `") + message.guild.premiumSubscriptionCount + "`", inline: true });

            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field13, value: `${obeyUi.markup("icon.boost")} \`${boostlevel}\``, inline: true });
            embed.addFields({ name: client.la[ls].cmds.info.serverinfo.field14, value: obeyUi.owned("👾 `") + maxbitrate + " kbps`", inline: true });
            if (boosts >= 14) {
                embed.addFields({ name: `**${obeyUi.markup("icon.arrow-right")} Vanity:**`, value: `${message.guild.vanityURLCode ? `https://discord.gg/${message.guild.vanityURLCode}` : obeyUi.owned("<:no:833101993668771842> No Vanity-Invite")}` });
            }

            let embeds = [];
            embeds.push(embed);
            let embed_emojis = new Discord.EmbedBuilder();
            let embed_roles = new Discord.EmbedBuilder();

            //emoji
            embed_emojis.setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variablex_1"]), 256));
            embed_emojis.setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variable1"]), 4096));
            embeds.push(embed_emojis);
            //Roles
            embed_roles.setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["serverinfo"]["variablex_2"]), 256));
            embed_roles.setDescription(
                obeyUi.limit(`>>> ${
                    message.guild.roles.cache.size <= 40
                        ? [...message.guild.roles.cache.values()]
                              .sort((a, b) => b.rawPosition - a.rawPosition)
                              .map(role => `<@&${role.id}>`)
                              .join(", ")
                        : message.guild.roles.cache.size > 40
                          ? trimArray(message.guild.roles.cache)
                          : "None"
                }`, 4096)
            );
            embeds.push(embed_roles);

            if (message.guild.banner) {
                let embed2 = new Discord.EmbedBuilder()
                    .setTitle(obeyUi.limit(`**${obeyUi.markup("icon.arrow-right")} SERVER BANNER:**`, 256))
                    .setDescription(
                        obeyUi.limit(`[Download Link](${message.guild.bannerURL({ size: 1024 })})${message.guild.discoverySplash ? ` | [Link of Discovery Splash Image](${message.guild.discoverySplashURL({ size: 4096 })})` : ""}\n> This is the Image which is shown on the Top left Corner of this Server, where you see the Channels!`, 4096)
                    )
                    .setImage(message.guild.bannerURL({ size: 4096 }));
                embeds.push(embed2);
            } else if (message.guild.discoverySplash) {
                let embed2 = new Discord.EmbedBuilder()
                    .setTitle(obeyUi.limit(`**${obeyUi.markup("icon.arrow-right")} SERVER DISCOVERY SPLASH:**`, 256))
                    .setDescription(
                        obeyUi.limit(`[Download Link](${message.guild.discoverySplashURL({ size: 1024 })})${message.guild.banner ? ` | [Link of Discovery Splash Image](${message.guild.bannerURL({ size: 4096 })})` : ""}\nThis is the Image you see when you get invited to this Server on the official Discord Website!`, 4096)
                    )
                    .setImage(message.guild.discoverySplashURL({ size: 4096 }));
                embeds.push(embed2);
            }
            //add the footer to the end
            embeds.forEach((embed, index) => {
                if (index < embeds.length - 1) {
                    embed.setThumbnail(
                        message.guild.iconURL()
                    );
                }
                embed.setColor(es.color);
                embed.setFooter(obeyMeta.asFooter(client.getFooter(
                        "ID: " + message.guild.id,
                        message.guild.iconURL()
                    ))
                );
            });
            if (embeds.length == 1) return message.reply({ embeds });
            return swap_pages2(client, message, embeds);
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"]), 4096)),
                ],
            });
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
