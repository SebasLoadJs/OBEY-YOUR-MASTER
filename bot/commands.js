const obeyMeta = require("../services/presentation/metadata")
const obeyUi = require("../services/assets/system")
const { asAuthor } = require("../services/presentation/metadata")
const { readdirSync } = require("fs");
const { EmbedBuilder } = require("discord.js");
const serialize = require("serialize-javascript");
const { isRestrictedCommand } = require('./runtime/policy');
const ee = require(`${process.cwd()}/config/embed.json`);
console.log(`OBEY YOUR MASTER | By: SebasLoadJs (github.com/SebasLoadJs)`.cyan);
module.exports = async client => {
    let dateNow = Date.now();
    console.log(`${String("[x] :: ".magenta)}Now loading the Commands ...`.brightGreen);
    try {
        readdirSync("./commands/").forEach(dir => {
            if (isRestrictedCommand(null, dir)) return;
            const commands = readdirSync(`./commands/${dir}/`).filter(file => file.endsWith(".js"));
            for (let file of commands) {
                try {
                    let pull = require(`../commands/${dir}/${file}`);
                    if (isRestrictedCommand(pull, dir)) continue;
                    if (pull.name) {
                        client.commands.set(pull.name, pull);
                        //console.log(`    | ${file} :: Ready`.brightGreen)
                    } else {
                        //console.log(`    | ${file} :: error -> missing a help.name,or help.name is not a string.`.brightRed)
                        continue;
                    }

                } catch (e) {
                    console.log(String(e.stack).grey.bgRed);
                }
            }
        });
    } catch (e) {
        console.log(String(e.stack).grey.bgRed);
    }

    const registry = require('./runtime/registry').buildAliases(client.commands)
    client.aliases = new Map(registry.aliases)
    client.commandAliasConflicts = registry.conflicts

    // backupDB: inicializado en database/load.js como EnmapLike
    if (!client.backupDB) { const EnmapLike = require('../database/enmap'); client.backupDB = new EnmapLike() }

    const { GiveawaysManager } = require("discord-giveaways");
    // giveawayDB: Map simple compatible con la API de discord-giveaways
    client.giveawayDB = new Map()
    const GiveawayManagerWithOwnDatabase = class extends GiveawaysManager {
        async getAllGiveaways() {
            return [...client.giveawayDB.values()]
        }
        async saveGiveaway(messageId, giveawayData) {
            client.giveawayDB.set(messageId, giveawayData)
            return true
        }
        async editGiveaway(messageId, giveawayData) {
            client.giveawayDB.set(messageId, giveawayData)
            return true
        }
        async deleteGiveaway(messageId) {
            client.giveawayDB.delete(messageId)
            return true
        }
    };

    const manager = new GiveawayManagerWithOwnDatabase(client, {
        default: {
            botsCanWin: false,
            embedColor: ee.color,
            embedColorEnd: ee.wrongcolor,
            reaction: obeyUi.owned("🎉"),
        },
    });
    // We now have a giveawaysManager property to access the manager everywhere!
    client.giveawaysManager = manager;
    client.giveawaysManager.on("giveawayReactionAdded", async (giveaway, member, reaction) => {
        try {
            const isNotAllowed = await giveaway.exemptMembers(member);
            if (isNotAllowed) {
                member
                    .send({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(ee.wrongcolor)
                                .setThumbnail(member.guild.iconURL())
                                .setAuthor(
                                    asAuthor(`Missing the Requirements`,
                                    obeyUi.image("icon.warning"))
                                )
                                .setDescription(
                                    `> **Your are not fullfilling the Requirements for [this Giveaway](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}), please make sure to fullfill them!.**\n\n> Go back to the Channel: <#${giveaway.channelId}>`
                                )
                                .setFooter(obeyMeta.asFooter({ text: member.guild.name, iconURL: member.guild.iconURL() })),
                        ],
                    })
                    .catch(() => {});
                reaction.users.remove(member.user).catch(() => {});
                return;
            }
            let BonusEntries = (await giveaway.checkBonusEntries(member.user).catch(() => {})) || 0;
            if (!BonusEntries) BonusEntries = 0;
            member
                .send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(ee.color)
                            .setThumbnail(member.guild.iconURL())
                            .setAuthor(
                                asAuthor(`Giveaway Entry Confirmed`,
                                obeyUi.image("icon.success"))
                            )
                            .setDescription(
                                `> **Your entry for [this Giveaway](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}) has been confirmed.**\n\n**Prize:**\n> ${giveaway.prize}\n\n**Winnersamount:**\n> \`${giveaway.winnerCount}\`\n\n**Your Bonus Entries**\n> \`${BonusEntries}\`\n\n> Go back to the Channel: <#${giveaway.channelId}>`
                            )
                            .setFooter(obeyMeta.asFooter({ text: member.guild.name, iconURL: member.guild.iconURL() })),
                    ],
                })
                .catch(() => {});
            console.log(`${member.user.username} entered giveaway #${giveaway.messageId} (${reaction.emoji?.name})`);
        } catch (e) {
            console.log(e);
        }
    });
    client.giveawaysManager.on("giveawayReactionRemoved", (giveaway, member, reaction) => {
        try {
            member
                .send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(ee.wrongcolor)
                            .setThumbnail(member.guild.iconURL())
                            .setAuthor(obeyMeta.asAuthor({ name: `¡Sorteo abandonado!`, iconURL: obeyUi.image("icon.success") }))
                            .setDescription(
                                `> **You left [this Giveaway](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}) and aren't participating anymore.**\n\n> Go back to the Channel: <#${giveaway.channelId}>`
                            )
                            .setFooter(obeyMeta.asFooter({ text: member.guild.name, iconURL: member.guild.iconURL() })),
                    ],
                })
                .catch(() => {});
            console.log(`${member.user.username} left giveaway #${giveaway.messageId} (${reaction.emoji?.name})`);
        } catch (e) {
            console.log(e);
        }
    });
    client.giveawaysManager.on("giveawayEnded", (giveaway, winners) => {
        for (const winner of winners) {
            winner
                .send({
                    contents: `¡Felicidades, **${winner.user.username}**! Ganaste el sorteo.`,
                    embeds: [
                        new EmbedBuilder()
                            .setColor(ee.color)
                            .setThumbnail(winner.guild.iconURL())
                            .setAuthor(obeyMeta.asAuthor({ name: `¡Sorteo ganado!`, iconURL: obeyUi.image("icon.success") }))
                            .setDescription(
                                `> **You won [this Giveaway](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}), congrats!**\n\n> Go to the Channel: <#${giveaway.channelId}>\n\n**Prize:**\n> ${giveaway.prize}`
                            )
                            .setFooter(obeyMeta.asFooter({ text: winner.guild.name, iconURL: winner.guild.iconURL() })),
                    ],
                })
                .catch(() => {});
        }
        console.log(
            `Giveaway #${giveaway.messageId} ended! Winners: ${winners.map(member => member.user.username).join(", ")}`
        );
    });
    // This can be used to add features such as a congratulatory message per DM
    manager.on("giveawayRerolled", (giveaway, winners) => {
        for (const winner of winners) {
            winner
                .send({
                    contents: `¡Felicidades, **${winner.user.username}**! Ganaste el sorteo mediante un \`reroll\`.`,
                    embeds: [
                        new EmbedBuilder()
                            .setColor(ee.wrongcolor)
                            .setThumbnail(winner.guild.iconURL())
                            .setAuthor(obeyMeta.asAuthor({ name: `¡Sorteo ganado!`, iconURL: obeyUi.image("icon.success") }))
                            .setDescription(
                                `> **You won [this Giveaway](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}), congrats!**\n\n> Go to the Channel: <#${giveaway.channelId}>\n\n**Prize:**\n> ${giveaway.prize}`
                            )
                            .setFooter(obeyMeta.asFooter({ text: winner.guild.name, iconURL: winner.guild.iconURL() })),
                    ],
                })
                .catch(() => {});
        }
    });
    console.log(
        `[x] :: `.magenta +
            `LOADED THE ${client.commands.size} COMMANDS after: `.brightGreen +
            `${Date.now() - dateNow}ms`.green
    );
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
