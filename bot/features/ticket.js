const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { registry } = require('../../services/assets/registry');
const { t, localeFor } = require('../../services/i18n');
const ee = require(`${process.cwd()}/config/embed.json`);
const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, StringSelectMenuBuilder, PermissionFlagsBits, ButtonStyle,
    ChannelType
} = require(`discord.js`);
const moment = require("moment");
const { dbEnsure } = require("../runtime/functions");
const { allEmojis } = require("../../config/emojiFunctions");
const { keyFor, withTicketCreation } = require('../../services/tickets/guard');

module.exports = (client, preindex) => {
    const maxTicketsAmount = 100;

    client.on("interactionCreate", async interaction => {
        if (!interaction?.isButton()) return;
        var { guild, channel, user, message } = interaction;
        if (!guild || !channel || !message || !user) return;
        if (!interaction?.customId.includes("create_a_ticket")) return;

        let index = preindex ? preindex : false;
        if (!index) {
            for (let i = 1; i <= maxTicketsAmount; i++) {
                let d = client.setups;
                if (d.has(guild.id)) {
                    let data = d.get(guild.id, `ticketsystem${i}`);
                    if (data && message.id === data.messageid && channel.id === data.channelid) index = i;
                }
            }
        }
        if (!index) {
            return interaction?.reply({ content: obeyUi.owned("❌ No encontré la configuración de este ticket."), ephemeral: true }).catch(() => {});
        }

        let result;
        try {
          result = await withTicketCreation(keyFor(guild.id, user.id, `ticketsystem${index}`), async () => {
        let filename = `ticket${index}`;
        let systempath = `ticketsystem${index}`;
        let ticketspath = `tickets${index}`;
        let idpath = `ticketid${index}`;
        let tickettypepath = `ticket-setup-${index}`;

        client.setups.ensure(
            guild.id,
            {
                enabled: false,
                guildid: guild.id,
                defaultname: "ticket-{count}-{member}",
                messageid: "",
                channelid: "",
                parentid: "",
                claim: {
                    enabled: false,
                    messageOpen: "Dear {user}!\n> *Please wait until a Staff Member, claimed your Ticket!*",
                    messageClaim: "{claimer} **has claimed the Ticket!**\n> He will now give {user} support!",
                },
                message: "Hey {user}, thanks for opening an ticket! Someone will help you soon!",
                adminroles: [],
            },
            systempath
        );

        let ticket = client.setups.get(guild.id, systempath);
        if (!ticket.claim || !ticket.claim.messageOpen) {
            client.setups.ensure(
                guild.id,
                {
                    enabled: false,
                    messageOpen: "Dear {user}!\n> *Please wait until a Staff Member, claimed your Ticket!*",
                    messageClaim: "{claimer} **has claimed the Ticket!**\n> He will now give {user} support!",
                },
                `${systempath}.claim`
            );
        }
        //if invalid return
        if (guild.id !== ticket.guildid || interaction?.message.id !== ticket.messageid) return;

        if ((client.setups.get("TICKETS", ticketspath) || []).includes(user.id)) {
            try {
                var ticketchannel = guild.channels.cache.get(client.setups.get(user.id, idpath));
                if (!ticketchannel || ticketchannel == null || !ticketchannel.id || ticketchannel.id == null)
                    throw {
                        message: "NO TICKET CHANNEL FOUND AKA NO ANTISPAM",
                    };
                if (client.setups.has(ticketchannel.id) && client.setups.has(ticketchannel.id, "ticketdata")) {
                    let data = client.setups.get(ticketchannel.id, "ticketdata");
                    if (data.state != "closed") {
                        return interaction?.reply({
                            content: `${obeyUi.markup("icon.error")} **You already have an Ticket!** <#${ticketchannel.id}>`,
                            ephemeral: true,
                        });
                    }
                }
            } catch {
                client.setups.remove("TICKETS", user.id, ticketspath);
            }
        }

        client.stats.ensure(guild.id, {
            ticketamount: 0,
        });
        client.stats.inc(guild.id, "ticketamount");
        let ticketamount = client.stats.get(guild.id, "ticketamount");

        let channelname = ticket.defaultname
            .replace("{member}", user.username)
            .replace("{count}", ticketamount)
            .replace(/\s/giu, "-")
            .substring(0, 31);

        let optionsData = {
            topic: `${obeyUi.markup("icon.send")} #${String(filename).replace("ticket", "").length > 0 ? String(filename).replace("ticket", "") : "1"} Ticket for: ${user.username} (${user.id}) | ${obeyUi.markup("icon.success")} Created at: ${moment().format("LLLL")}`,
            type: ChannelType.GuildText,
            reason: `Ticket System #${String(filename).replace("ticket", "").length > 0 ? String(filename).replace("ticket", "") : "1"} for: ${user.username}`,
            permissionOverwrites: [],
        };

        /**
         * CHANNEL CATEGORY
         */
        try {
            var cat = guild.channels.cache.get(ticket.parentid);
            if (cat) {
                if (cat.type == ChannelType.GuildCategory) {
                    if (cat.children.size < 50) {
                        optionsData.parent = String(cat.id);
                    }
                }
            } else {
                if (channel.parent) {
                    if (channel.parent.children.size < 50) {
                        optionsData.parent = String(channel.parent.id);
                    }
                }
            }
        } catch (e) {
            if (channel.parent) {
                if (channel.parent.children.size < 50) {
                    optionsData.parent = String(channel.parent.id);
                }
            }
        }

        /**
         * CREATE THE PERMISSIONOVERWRITES DATA
         */
        optionsData.permissionOverwrites = [...guild.roles.cache.filter(d => d.id != guild.id).values()]
            .sort((a, b) => b?.rawPosition - a.rawPosition)
            .map(r => {
                let Obj = {};
                if (r.id) {
                    Obj.id = r.id;
                    Obj.type = "role";
                    Obj.deny = ["SEND_MESSAGES", "VIEW_CHANNEL", "EMBED_LINKS", "ADD_REACTIONS", "ATTACH_FILES"];
                    Obj.allow = [];
                    return Obj;
                }
                return false;
            })
            .filter(Boolean);
        //MAKE TICKET PRIVATE
        optionsData.permissionOverwrites.push({
            id: guild.id,
            type: "role",
            allow: [],
            deny: ["SEND_MESSAGES", "VIEW_CHANNEL", "EMBED_LINKS", "ADD_REACTIONS", "ATTACH_FILES"],
        });
        //Add USER ID PermissionFlagsBits to the TICKET
        optionsData.permissionOverwrites.push({
            id: user.id,
            type: "member",
            allow: ["SEND_MESSAGES", "VIEW_CHANNEL", "EMBED_LINKS", "ADD_REACTIONS", "ATTACH_FILES"],
            deny: [],
        });
        if (guild.roles.cache.some(r => ticket.adminroles.includes(r ? r.id : r))) {
            for (let adminrole of ticket.adminroles) {
                if (guild.roles.cache.has(adminrole)) {
                    const index = optionsData.permissionOverwrites.findIndex(d => d.id == adminrole);
                    if (index > -1) {
                        optionsData.permissionOverwrites.splice(index, 1);
                    }
                    if (ticket.claim.enabled) {
                        optionsData.permissionOverwrites.push({
                            id: adminrole,
                            type: "role",
                            allow: ["VIEW_CHANNEL", "EMBED_LINKS", "ADD_REACTIONS", "ATTACH_FILES"],
                            deny: ["SEND_MESSAGES"], //dont allow to send messages until its claimed
                        });
                    } else {
                        optionsData.permissionOverwrites.push({
                            id: adminrole,
                            type: "role",
                            allow: ["SEND_MESSAGES", "VIEW_CHANNEL", "EMBED_LINKS", "ADD_REACTIONS", "ATTACH_FILES"],
                            deny: [],
                        });
                    }
                } else {
                }
            }
        }
        //if there are too many, remove the first ones..
        while (optionsData.permissionOverwrites.length >= 99) {
            optionsData.permissionOverwrites.shift();
        }

        /**
         * CREATE THE CHANNEL
         */
        await interaction?.reply({
            content: `${obeyUi.markup("motion.cargando")} **Creating your Ticket...** (Usually takes 0-2 Seconds)`,
            ephemeral: true,
        });
        await guild.channels
            .create({ name: channelname.substring(0, 31), ...optionsData })
            .then(async ch => {
                let es = client.settings.get(guild.id, "embed");
                client.setups.push("TICKETS", user.id, ticketspath);
                client.setups.push("TICKETS", ch.id, ticketspath);
                client.setups.set(user.id, ch.id, idpath);
                client.setups.set(
                    ch.id,
                    {
                        user: user.id,
                        channel: ch.id,
                        guild: guild.id,
                        type: tickettypepath,
                        state: "open",
                        date: Date.now(),
                    },
                    "ticketdata"
                );

                var ticketembed = new EmbedBuilder()
                    .setColor(es.color)
                    .setThumbnail(
                        es.thumb
                            ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                ? es.footericon
                                : client.user.displayAvatarURL()
                            : null
                    )
                    .setFooter(obeyMeta.asFooter(client.getFooter(
                            `To close/manage this ticket react with the buttons\nYou can also type: ${client.settings.get(guild.id, "prefix")}ticket`,
                            es.footericon
                        ))
                    )
                    .setAuthor(
                        obeyMeta.asAuthor(client.getAuthor(
                            `Ticket for: ${user.username}`,
                            user.displayAvatarURL(),
                            "https://github.com/SebasLoadJs"
                        ))
                    )
                    .setDescription(obeyUi.limit(ticket.message.replace(/\{user\}/giu, `${user}`).substring(0, 2000), 4096));
                var ticketembeds = [ticketembed];
                if (ticket.claim.enabled) {
                    var claimEmbed = new EmbedBuilder()
                        .setColor("#E67E22")
                        .setThumbnail(
                            es.thumb
                                ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                    ? es.footericon
                                    : client.user.displayAvatarURL()
                                : null
                        )
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setAuthor(
                            obeyMeta.asAuthor(client.getAuthor(
                                `A Staff Member will claim the Ticket soon!`,
                                registry.imageURL('motion.cargando'),
                                "https://github.com/SebasLoadJs"
                            ))
                        )
                        .setDescription(obeyUi.limit(ticket.claim.messageOpen.replace(/\{user\}/giu, `${user}`).substring(0, 2000), 4096));
                    ticketembeds.push(claimEmbed);
                }
                const { ButtonBuilder } = require("discord.js");
                let button_close = new ButtonBuilder()
                    .setStyle(ButtonStyle.Primary)
                    .setCustomId("ticket_close")
                    .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.close'))).setEmoji(obeyUi.component(registry.emoji('icon.close')));
                let button_delete = new ButtonBuilder()
                    .setStyle(ButtonStyle.Danger)
                    .setCustomId("ticket_delete")
                    .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.delete')))
                    .setEmoji(obeyUi.component(registry.emoji('icon.delete')));
                let button_transcript = new ButtonBuilder()
                    .setStyle(ButtonStyle.Primary)
                    .setCustomId("ticket_transcript")
                    .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.transcript'))).setEmoji(obeyUi.component(registry.emoji('icon.transcript')));
                let button_user = new ButtonBuilder()
                    .setStyle(ButtonStyle.Success)
                    .setCustomId("ticket_user")
                    .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.users'))).setEmoji(obeyUi.component(registry.emoji('icon.profile')));
                let button_role = new ButtonBuilder()
                    .setStyle(ButtonStyle.Success)
                    .setCustomId("ticket_role")
                    .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.roles'))).setEmoji(obeyUi.component(registry.emoji('icon.roles')));
                const allbuttons = [
                    new ActionRowBuilder().addComponents([
                        button_close,
                        button_delete,
                        button_transcript,
                        button_user,
                        button_role,
                    ]),
                ];
                if (ticket.claim.enabled) {
                    allbuttons.push(
                        new ActionRowBuilder().addComponents([
                            new ButtonBuilder()
                                .setStyle(ButtonStyle.Secondary)
                                .setCustomId("ticket_claim")
                                .setLabel(obeyUi.plain(t(localeFor(client, guild.id), 'tickets.claim'))).setEmoji(obeyUi.component(registry.emoji('icon.claim'))),
                        ])
                    );
                }
                let ticketroles = ticket.adminroles.map(r => `<@&${r}>`);
                if (ch.permissionsFor(ch.guild.members.me).has(PermissionFlagsBits.SendMessages)) {
                    if (ch.permissionsFor(ch.guild.members.me).has(PermissionFlagsBits.EmbedLinks)) {
                        await ch
                            .send({
                                content: `<@${user.id}> ${ticketroles.length > 0 ? "| " + ticketroles.join(" / ") : ""}`,
                                embeds: ticketembeds,
                                components: allbuttons,
                            })
                            .catch(O => {
                                console.log(String(O).grey);
                            })
                            .then(msg => {
                                if (msg.channel.permissionsFor(msg.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
                                    msg.pin().catch(O => {
                                        console.log(String(O).grey);
                                    });
                                }
                            });
                    } else {
                        await ch
                            .send({
                                content:
                                    `<@${user.id}> ${ticketroles.length > 0 ? "| " + ticketroles.join(" / ") : ""}\n${ticketembeds[0].description}`.substring(
                                        0,
                                        2000
                                    ),
                                components: allbuttons,
                            })
                            .catch(O => {
                                console.log(String(O).grey);
                            })
                            .then(msg => {
                                if (msg.channel.permissionsFor(msg.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
                                    msg.pin().catch(O => {
                                        console.log(String(O).grey);
                                    });
                                }
                            });
                    }
                }
                await interaction?.editReply({
                    content: `${allEmojis.msg.SUCCESS} **¡Tu ticket ha sido creado!** <#${ch.id}>`,
                    ephemeral: true,
                });
            })
            .catch(e => {
                interaction?.editReply({ content: obeyUi.owned("❌ **¡Algo salió mal!**"), ephemeral: true });
                console.error(e);
            });
          });
        } catch (error) {
          console.warn('[Tickets] Ticket creation failed:', error?.code || 'unexpected')
          const payload = { content: obeyUi.owned('❌ No se pudo completar la creación. Reintentá.'), ephemeral: true }
          if (interaction.deferred || interaction.replied) await interaction.editReply(payload).catch(() => {})
          else await interaction.reply(payload).catch(() => {})
          return
        }
        if (result?.status === 'pending') {
          await interaction.reply({ content: obeyUi.owned('⏳ Ya estás creando un ticket. Esperá a que termine esa solicitud.'), ephemeral: true }).catch(() => {})
        }
    });
};
