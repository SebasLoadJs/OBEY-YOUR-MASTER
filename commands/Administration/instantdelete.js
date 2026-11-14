const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder, Collection, AttachmentBuilder, PermissionFlagsBits,
    ButtonStyle
} = require("discord.js");
const Discord = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const moment = require("moment");
const fs = require("fs");
const { databasing, delay, create_transcript, GetUser, GetRole } = require(`${process.cwd()}/bot/runtime/functions`);
const { ButtonBuilder, ActionRowBuilder } = require("discord.js");
module.exports = {
    name: "instantdelete",
    category: "Administration",
    aliases: [
        "instantdelete",
        "instantdel",
        "fastdelete",
        "fastdel",
        "quickdelete",
        "quickcl",
        "idelete",
        "fdelete",
        "forcedelete",
        "forcedel",
    ],
    cooldown: 2,
    usage: "instantdelete",
    description: "Instant Deletes the Ticket",
    type: "channel",
    run: async (client, message, args, cmduser, text, prefix) => {
        const guild = message.guild;
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let adminroles = client.settings.get(message.guild.id, "adminroles");
            let cmdroles = client.settings.get(message.guild.id, "cmdadminroles.ticket");
            let cmdroles2 = client.settings.get(message.guild.id, "cmdadminroles.close");
            try {
                for (const r of cmdroles2) cmdroles.push(r);
            } catch {}
            var cmdrole = [];
            if (cmdroles.length > 0) {
                for (const r of cmdroles) {
                    if (message.guild.roles.cache.get(r)) {
                        cmdrole.push(` | <@&${r}>`);
                    } else if (message.guild.members.cache.get(r)) {
                        cmdrole.push(` | <@${r}>`);
                    }
                }
            }
            if (!client.setups.has(message.channel.id) || !client.setups.has(message.channel.id, "ticketdata"))
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["close"]["variable2"]) });
            let Ticketdata = client.setups.get(message.channel.id, "ticketdata");
            if (!Ticketdata)
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["close"]["variable2"]) });
            let ticketSystemNumber = String(Ticketdata.type).split("-");
            ticketSystemNumber = ticketSystemNumber[ticketSystemNumber.length - 1];
            let ticket = client.setups.get(
                message.guild.id,
                `${String(Ticketdata.type).includes("menu") ? "menu" : ""}ticketsystem${ticketSystemNumber}`
            );

            if (
                [...message.member.roles.cache.values()] &&
                !message.member.roles.cache.some(r => cmdroles.includes(r.id)) &&
                !cmdroles.includes(message.author.id) && [...message.member.roles.cache.values()] &&
                !message.member.roles.cache.some(r => adminroles.includes(r ? r.id : r)) &&
                ![message.guild.ownerId, config.ownerid].includes(message.author.id) &&
                !message.member.permissions.has([PermissionFlagsBits.Administrator]) &&
                !message.member.roles.cache.some(r => ticket.adminroles.includes(r ? r.id : r))
            )
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["close"]["variable3"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["close"]["variable4"]), 4096)),
                    ],
                });
            let buttonuser = cmduser.user;
            let button_ticket_verify = new ButtonBuilder()
                .setStyle(ButtonStyle.Success)
                .setCustomId("ticket_verify")
                .setLabel(obeyUi.plain("Verify this Step"))
                .setEmoji(obeyUi.component("✅"));
            let msg = await message.reply({
                content: `<@${buttonuser.id}>`,
                embeds: [
                    new Discord.EmbedBuilder()
                        .setTitle(obeyUi.limit(eval(client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"]["variable13"]), 256))
                        .setColor(es.color),
                ],
                components: [new ActionRowBuilder().addComponents(button_ticket_verify)],
            });
            const collector = msg.createMessageComponentCollector( { filter:bb => !bb?.user.bot,
                time: 30000,
            }); //collector for 5 seconds
            collector.on("collect", async b => {
                if (b?.user.id !== buttonuser.id)
                    return b?.reply(
                        `${obeyUi.markup("icon.error")} **Only the one who typed ${prefix}help is allowed to react!**`,
                        true
                    );

                //page forward
                if (b?.customId == "ticket_verify") {
                    edited = true;
                    msg.edit({
                        content: `<@${buttonuser.id}>`,
                        embeds: [new Discord.EmbedBuilder().setTitle(obeyUi.limit("¡Verificado!", 256)).setColor(es.color)],
                        components: [new ActionRowBuilder().addComponents(button_ticket_verify.setDisabled(true))],
                    }).catch(e => {
                        console.log(String(e).grey);
                    });
                    let data = client.setups.get(msg.channel.id, "ticketdata");

                    let index = String(data.type).slice(-1);
                    if (data.type.includes("apply")) {
                        client.setups.remove("TICKETS", data.user, `applytickets${index != "-" ? index : ""}`);
                        client.setups.remove("TICKETS", data.channel, `applytickets${index != "-" ? index : ""}`);
                    } else if (data.type.includes("menu")) {
                        client.setups.remove("TICKETS", data.user, `menutickets${index != "-" ? index : ""}`);
                        client.setups.remove("TICKETS", data.channel, `menutickets${index != "-" ? index : ""}`);
                    } else {
                        client.setups.remove("TICKETS", data.user, `tickets${index != "-" ? index : ""}`);
                        client.setups.remove("TICKETS", data.channel, `tickets${index != "-" ? index : ""}`);
                    }
                    try {
                        client.setups.delete(msg.channel.id);
                    } catch {}
                    if (ticket.ticketlogid && ticket.ticketlogid.length > 5) {
                        try {
                            let logChannel = guild.channels.cache.get(ticket.ticketlogid);
                            if (logChannel) {
                                msglimit = 1000;
                                //The text content collection
                                let messageCollection = new Collection(); //make a new collection
                                let channelMessages = await channel.messages
                                    .fetch({
                                        //fetch the last 100 messages
                                        limit: 100,
                                    })
                                    .catch(() => {}); //catch any error
                                messageCollection = messageCollection.concat(channelMessages); //add them to the Collection
                                let tomanymsgs = 1; //some calculation for the messagelimit
                                if (Number(msglimit) === 0) msglimit = 100; //if its 0 set it to 100
                                let messagelimit = Number(msglimit) / 100; //devide it by 100 to get a counter
                                if (messagelimit < 1) messagelimit = 1; //set the counter to 1 if its under 1
                                while (channelMessages.size === 100) {
                                    //make a loop if there are more then 100 messages in this channel to fetch
                                    if (tomanymsgs === messagelimit) break; //if the counter equals to the limit stop the loop
                                    tomanymsgs += 1; //add 1 to the counter
                                    let lastMessageId = channelMessages.lastKey(); //get key of the already fetched messages above
                                    channelMessages = await channel.messages
                                        .fetch({
                                            limit: 100,
                                            before: lastMessageId,
                                        })
                                        .catch(() => {}); //Fetch again, 100 messages above the already fetched messages
                                    if (channelMessages)
                                        //if its true
                                        messageCollection = messageCollection.concat(channelMessages); //add them to the collection
                                }
                                //reverse the array to have it listed like the discord chat
                                create_transcript_buffer([...messageCollection.values()], channel, guild)
                                    .then(async path => {
                                        try {
                                            // try to send the file
                                            const attachment = new AttachmentBuilder(path); //send it as an attachment
                                            //send the Transcript Into the Channel and then Deleting it again from the FOLDER
                                            let sendembed = new EmbedBuilder()
                                                .setTitle(
                                                    obeyUi.limit(eval(
                                                        client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"][
                                                            "variable20"
                                                        ]
                                                    ), 256)
                                                )
                                                .setColor(ee.color)
                                                .setFooter(obeyMeta.asFooter({ text: `${ee.footertext}`, iconURL: `${ee.footericon}` }));
                                            try {
                                                let user = guild.members.cache.get(data.user);
                                                sendembed.setDescription(
                                                    obeyUi.limit(eval(
                                                        client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"][
                                                            "variable21"
                                                        ]
                                                    ), 4096)
                                                );
                                                sendembed.setThumbnail(
                                                    user.user.displayAvatarURL()
                                                );
                                            } catch {
                                                sendembed.setDescription(obeyUi.limit(channel.topic, 4096));
                                            }
                                            await logChannel
                                                .send({
                                                    content: `<@${buttonuser.id}>`,
                                                    embeds: [sendembed],
                                                })
                                                .catch(e => console.log(e.stack ? String(e.stack).grey : String(e).grey));
                                            await logChannel
                                                .send({
                                                    files: [attachment],
                                                })
                                                .catch(e => console.log(e.stack ? String(e.stack).grey : String(e).grey));
                                            //await tmmpmsg.delete().catch(e=>console.log(e.stack ? String(e.stack).grey : String(e).grey))
                                            await fs.unlinkSync(path);
                                        } catch (error) {
                                            //if the file is to big to be sent, then catch it!
                                            console.log(error);
                                        }
                                    })
                                    .catch(e => {
                                        console.log(String(e).grey);
                                    });
                            }
                        } catch (e) {
                            console.log(e.stack ? String(e.stack).grey : String(e).grey);
                        }
                    }

                    await msg.channel.send({
                        embeds: [
                            new Discord.EmbedBuilder()
                                .setTitle(obeyUi.limit(eval(client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"]["variable14"]), 256))
                                .setColor(es.color)
                                .setThumbnail(
                                    es.thumb
                                        ? es.footericon &&
                                          (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                            ? es.footericon
                                            : client.user.displayAvatarURL()
                                        : null
                                )
                                .setDescription(
                                    obeyUi.limit(`Deleting Ticket in less then **\`3 Seconds\`** ....\n\n*If not you can do it manually*`.substring(
                                        0,
                                        2000
                                    ), 4096)
                                )
                                .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                        ],
                    });
                    setTimeout(() => {
                        msg.channel.delete().catch(e => {
                            console.log(String(e).grey);
                        });
                    }, 3500);

                    if (client.settings.get(guild.id, `adminlog`) != "no") {
                        let message = msg; //NEEDED FOR THE EVALUATION!
                        try {
                            var adminchannel = guild.channels.cache.get(client.settings.get(guild.id, `adminlog`));
                            if (!adminchannel) return client.settings.set(guild.id, "no", `adminlog`);
                            adminchannel.send({
                                embeds: [
                                    new EmbedBuilder()
                                        .setColor(es.color)
                                        .setThumbnail(
                                            es.thumb
                                                ? es.footericon &&
                                                  (es.footericon.includes("http://") || es.footericon.includes("https://"))
                                                    ? es.footericon
                                                    : client.user.displayAvatarURL()
                                                : null
                                        )
                                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                        .setAuthor(obeyMeta.asAuthor({ name: `ticket --> LOG | ${message.author.username}`, iconURL: message.author.displayAvatarURL() }))
                                        .setDescription(
                                            obeyUi.limit(eval(client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"]["variable15"]), 4096)
                                        )
                                        .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_15"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable15"]) })
                                        .addFields({ name: eval(client.la[ls]["cmds"]["administration"]["ban"]["variablex_16"]), value: eval(client.la[ls]["cmds"]["administration"]["ban"]["variable16"]) })
                                        .setTimestamp()
                                        .setFooter(obeyMeta.asFooter(client.getFooter(
                                                "ID: " + message.author.id,
                                                message.author.displayAvatarURL()
                                            ))
                                        ),
                                ],
                            });
                        } catch (e) {
                            console.log(e.stack ? String(e.stack).grey : String(e).grey);
                        }
                    }
                } else {
                    edited = true;
                    msg.edit({
                        content: `<@${buttonuser.id}>`,
                        embeds: [new Discord.EmbedBuilder().setTitle(obeyUi.limit("Cancelado!", 256)).setColor(es.wrongcolor)],
                        components: [new ActionRowBuilder().addComponents(button_ticket_verify.setDisabled(true))],
                    }).catch(e => {
                        console.log(String(e).grey);
                    });
                }
            });
            let endedembed = new Discord.EmbedBuilder()
                .setTitle(obeyUi.limit(eval(client.la[ls]["handlers"]["ticketeventjs"]["ticketevent"]["variable18"]), 256))
                .setColor(es.wrongcolor);
            collector.on("end", collected => {
                if (!edited) {
                    edited = true;
                    msg.edit({
                        content: `<@${buttonuser.id}>`,
                        embeds: [endedembed],
                        components: [
                            new ActionRowBuilder().addComponents(
                                button_ticket_verify
                                    .setDisabled(true)
                                    .setLabel(obeyUi.plain("FAILED TO VERIFY"))
                                    .setEmoji(obeyUi.component("❌"))
                                    .setStyle(ButtonStyle.Danger)
                            ),
                        ],
                    }).catch(e => {
                        console.log(String(e).grey);
                    });
                }
            });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["close"]["variable6"]), 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["close"]["variable7"]), 4096)),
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
