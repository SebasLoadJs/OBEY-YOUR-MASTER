const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { commandCategoryEnabled } = require('../../bot/runtime/policy')
const { t, localeFor } = require('../../services/i18n')
//Import Modules
const config = require(`${process.cwd()}/config/config.json`);
const ee = require(`${process.cwd()}/config/embed.json`);
const settings = require(`../../config/settings.json`);
const { onCoolDown, escapeRegex, delay, simple_databasing, databasing, handlemsg, check_if_dj } = require(
    `${process.cwd()}/bot/runtime/functions`
);
const Discord = require("discord.js");
const { executeSlashCommand } = require('../../bot/runtime/execution');
module.exports = async (client, interaction) => {
    if (!client._dbReady) return;
    // Autocomplete handler
    if (interaction?.isAutocomplete()) {
        const CategoryName = interaction?.commandName
        const subCmd = interaction?.options.getSubcommand(false)
        let cmd = false
        if (subCmd && client.slashCommands.has(CategoryName + subCmd)) cmd = client.slashCommands.get(CategoryName + subCmd)
        else if (client.slashCommands.has('normal' + CategoryName)) cmd = client.slashCommands.get('normal' + CategoryName)
        if (cmd && !commandCategoryEnabled(client.settings.get(interaction.guildId) || {}, cmd.category || CategoryName)) {
            await interaction.respond([]).catch(() => {})
            return
        }
        if (cmd?.autocomplete) {
            try { await cmd.autocomplete(client, interaction) } catch {}
        }
        return
    }
    if (!interaction?.isChatInputCommand()) return;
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
    if (!guild) {
        return interaction
            ?.reply({ content: obeyUi.owned("❌ ¡Las interacciones solo funcionan dentro de servidores!"), ephemeral: true })
            .catch(() => {});
    }
    const CategoryName = interaction?.commandName;
    simple_databasing(client, guild.id, member.id);
    var not_allowed = false;
    const guild_settings = client.settings.get(guild.id) || {};
    let es = guild_settings.embed || { color: '#fffff9', wrongcolor: '#e01e01', thumb: false, footertext: '', footericon: '' };
    let ls = guild_settings.language && client.la[guild_settings.language] ? guild_settings.language : 'es';
    let prefix = guild_settings.prefix || config.prefix;
    let botchannel = guild_settings.botchannel || [];
    let unkowncmdmessage = guild_settings.unkowncmdmessage ?? false;
    let command = false;
    const subCmd = interaction?.options.getSubcommand(false); // false = don't throw if no subcommand
    if (subCmd && client.slashCommands.has(CategoryName + subCmd)) {
        command = client.slashCommands.get(CategoryName + subCmd);
    } else if (client.slashCommands.has("normal" + CategoryName)) {
        command = client.slashCommands.get("normal" + CategoryName);
    }
    if (command) {
        if (!commandCategoryEnabled(guild_settings, command.category || CategoryName)) {
            return interaction.reply({ content: t(localeFor(client, guild.id), 'setup.categories.blocked'), ephemeral: true, allowedMentions: { parse: [] } });
        }
        if (botchannel.toString() !== "") {
            if (!botchannel.includes(channelId) && !member.permissions.has(Discord.PermissionFlagsBits.Administrator)) {
                for (const channelId of botchannel) {
                    let channel = guild.channels.cache.get(channelId);
                    if (!channel) {
                        client.settings.remove(guild.id, channelId, `botchannel`);
                    }
                }
                not_allowed = true;
                return interaction?.reply({
                    ephemeral: true,
                    embeds: [
                        new Discord.EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(obeyUi.limit(client.la[ls].common.botchat.title, 256))
                            .setDescription(
                                obeyUi.limit(`${client.la[ls].common.botchat.description}\n> ${botchannel.map(c => `<#${c}>`).join(", ")}`, 4096)
                            ),
                    ],
                });
            }
        }
        if (!client.cooldowns.has(command.name)) {
            //if its not in the cooldown, set it too there
            client.cooldowns.set(command.name, new Discord.Collection());
        }
        const now = Date.now(); //get the current time
        const timestamps = client.cooldowns.get(command.name); //get the timestamp of the last used commands
        const cooldownAmount = (command.cooldown || 1) * 1000; //get the cooldownamount of the command, if there is no cooldown there will be automatically 1 sec cooldown, so you cannot spam it^^
        if (timestamps.has(member.id)) {
            //if the user is on cooldown
            const expirationTime = timestamps.get(member.id) + cooldownAmount; //get the amount of time he needs to wait until he can run the cmd again
            if (now < expirationTime) {
                //if he is still on cooldonw
                const timeLeft = (expirationTime - now) / 1000; //get the lefttime
                not_allowed = true;
                return interaction?.reply({
                    ephemeral: true,
                    embeds: [
                        new Discord.EmbedBuilder().setColor(es.wrongcolor).setTitle(
                            obeyUi.limit(handlemsg(client.la[ls].common.cooldown, {
                                time: timeLeft.toFixed(1),
                                commandname: command.name,
                            }), 256)
                        ),
                    ],
                }); //send an information message
            }
        }
        timestamps.set(member.id, now); //if he is not on cooldown, set it to the cooldown
        setTimeout(() => timestamps.delete(member.id), cooldownAmount); //set a timeout function with the cooldown, so it gets deleted later on again
        client.stats.inc(guild.id, "commands"); //counting our Database stats for SERVER
        client.stats.inc("global", "commands"); //counting our Database Stats for GLOBAL
        //if Command has specific permission return error
        if (
            command.memberpermissions &&
            command.memberpermissions.length > 0
        ) {
            const permMap = { 'Administrador': 'Administrator' };
            const resolvedPerms = command.memberpermissions.map(p => permMap[p] || p);
            if (!interaction?.member.permissions.has(resolvedPerms)) {
                return interaction?.reply({
                    ephemeral: true,
                    embeds: [
                        new Discord.EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(obeyUi.limit(client.la[ls].common.permissions.title, 256))
                            .setDescription(
                                obeyUi.limit(`${client.la[ls].common.permissions.description}\n> \`${command.memberpermissions.join("`, ``")}\``, 4096)
                            ),
                    ],
                });
            }
        }

        const player = client.music?.getPlayer?.(guild.id) ?? null;
        const mstate = client.music?.getState(guild.id) ?? null;


        const musicDenial = require('../../services/music/permissions').commandDenial(client, member, command.name, mstate?.currentTrack);
        if (musicDenial) return interaction.reply({ content: musicDenial, ephemeral: true });

        if (command.parameters) {
            if (command.parameters.type == "music") {
                //get the channel instance
                const { channel } = member.voice;
                const mechannel = guild.members.me.voice.channel;
                //if not in a voice Channel return error
                if (!channel) {
                    not_allowed = true;
                    return interaction?.reply({
                        ephemeral: true,
                        embeds: [
                            new Discord.EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(obeyUi.limit(client.la[ls].common.join_vc, 256)),
                        ],
                    });
                }
                if (mstate?.currentTrack && command.parameters.check_dj) {
                    if (check_if_dj(client, interaction?.member, mstate.currentTrack?.info || mstate.currentTrack)) {
                        return interaction?.reply({
                            embeds: [
                                new Discord.EmbedBuilder()
                                    .setColor(ee.wrongcolor)
                                    .setFooter(obeyMeta.asFooter({ text: `${ee.footertext}`, iconURL: `${ee.footericon}` }))
                                    .setTitle(obeyUi.limit(` ${obeyUi.markup("icon.error")} **¡No eres DJ ni el solicitante de la canción!**`, 256))
                                    .setDescription(obeyUi.limit(` **ROLES DE DJ:**\n${check_if_dj(client, interaction?.member, mstate.currentTrack?.info || mstate.currentTrack)}`, 4096)),
                            ],
                            ephemeral: true,
                        });
                    }
                }
                //if no player available return error | aka not playing anything
                if (command.parameters.activeplayer) {
                    if (!player || !mstate?.currentTrack) {
                        not_allowed = true;
                        return interaction?.reply({
                            ephemeral: true,
                            embeds: [
                                new Discord.EmbedBuilder()
                                    .setColor(es.wrongcolor)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(obeyUi.limit(client.la[ls].common.nothing_playing, 256)),
                            ],
                        });
                    }
                    if (!mechannel) {
                        not_allowed = true;
                        return interaction?.reply({
                            ephemeral: true,
                            embeds: [
                                new Discord.EmbedBuilder()
                                    .setColor(es.wrongcolor)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(obeyUi.limit(client.la[ls].common.not_connected, 256)),
                            ],
                        });
                    }
                }
                //if no previoussong
                if (command.parameters.previoussong) {
                    if (!mstate?.history?.length) {
                        not_allowed = true;
                        return interaction?.reply({
                            ephemeral: true,
                            embeds: [
                                new Discord.EmbedBuilder()
                                    .setColor(es.wrongcolor)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(obeyUi.limit(client.la[ls].common.nothing_playing, 256)),
                            ],
                        });
                    }
                }
                // check same voice channel using NyxLink state
                const botVcId = mstate?.voiceChannelId || mechannel?.id
                if (botVcId && channel.id !== botVcId && !command.parameters.notsamechannel) {
                    return interaction?.reply({
                        ephemeral: true,
                        embeds: [
                            new Discord.EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(obeyUi.limit(client.la[ls].common.wrong_vc, 256))
                                .setDescription(obeyUi.limit(`Canal: <#${botVcId}>`, 4096)),
                        ],
                    });
                }
            }
        }
        ///////////////////////////////
        ///////////////////////////////
        ///////////////////////////////
        ///////////////////////////////
        //run the command with the parameters:  client, message, args, user, text, prefix,
        if (not_allowed) return;
        let message = {
            applicationId: interaction?.applicationId,
            attachments: [],
            author: member.user,
            channel: guild.channels.cache.get(interaction?.channelId),
            channelId: interaction?.channelId,
            member: member,
            client: interaction?.client,
            components: [],
            content: null,
            createdAt: new Date(interaction?.createdTimestamp),
            createdTimestamp: interaction?.createdTimestamp,
            embeds: [],
            id: null,
            guild: interaction?.member.guild,
            guildId: interaction?.guildId,
        };
        //Execute the Command
        await executeSlashCommand(interaction, () =>
            command.run(client, interaction, interaction?.member.user, es, ls, prefix, player, message)
        );
    }
};
