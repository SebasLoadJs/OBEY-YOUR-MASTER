const { parseBonusEntries, eligibilityOptions } = require('../../bot/runtime/giveaway')
const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const ms = require("ms");
const { databasing, swap_pages } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "giveaway",
    aliases: ["g"],
    category: "Administration",
    description: "Gestor de Sorteos",
    usage: "giveaway <start/end/reroll/edit/delete/list>",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        let adminroles = client.settings.get(message.guild.id, "adminroles");
        let cmdroles = client.settings.get(message.guild.id, "cmdadminroles.giveaway");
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
        if (
            [...message.member.roles.cache.values()] &&
            !message.member.roles.cache.some(r => cmdroles.includes(r.id)) &&
            !cmdroles.includes(message.author.id) && [...message.member.roles.cache.values()] &&
            !message.member.roles.cache.some(r => adminroles.includes(r ? r.id : r)) &&
            ![message.guild.ownerId, config.ownerid].includes(message.author.id) &&
            !message.member.permissions.has([PermissionFlagsBits.Administrator])
        )
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable1"]), 256))
                        .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable2"]), 4096)),
                ],
            });
        if (!args[0])
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable3"]), 256))
                        .setDescription(obeyUi.limit(`> \`${prefix}giveaway start\` ... para iniciar un nuevo sorteo

> \`${prefix}giveaway end <G-Id>\` ... para finalizar un sorteo específico

> \`${prefix}giveaway reroll <G-Id> [winneramount]\` ... para repetir un sorteo específico

> \`${prefix}giveaway pause <G-Id>\` ... para pausar un sorteo específico

> \`${prefix}giveaway resume <G-Id>\` ... para reanudar un sorteo específico

> \`${prefix}giveaway edit <G-Id>\` ... para editar un sorteo específico

> \`${prefix}giveaway delete <G-Id>\` ... para eliminar un sorteo específico

> \`${prefix}giveaway list [server/all]\` ... para listar sorteos aquí / globalmente

:warning: **A VECES LOS SORTEOS NO TERMINAN** :warning:
> Aquí hay algo que puedes hacer:
> \`${prefix}giveaway winner <G-Id>\`
> Esto enviará los ganadores del Sorteo, recibidos de la Base de Datos`, 4096)),
                ],
            });
        var originalowner = message.author.id;
        if (args[0].toLowerCase() === "start") {
            try {
                let giveawayChannel;
                await message.reply({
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
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable5"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable6"]), 4096)),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                var channel =
                    collected
                        .first()
                        .mentions.channels.filter(ch => ch.guild.id == message.guild.id)
                        .first() || message.guild.channels.cache.get(collected.first().content);
                if (!channel) throw { message: "¡No mencionaste un Canal válido donde debería iniciar el Sorteo!" };
                giveawayChannel = channel;

                let giveawayDuration;
                await message.reply({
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
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable11"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable12"]), 4096)),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                gargs = collected.first().content.split("+");
                giveawayDuration = 0;
                for (const a of gargs) {
                    giveawayDuration += ms(a.split(" ").join(""));
                }
                if (!giveawayDuration || isNaN(giveawayDuration)) throw { message: "¡Agregaste un Tiempo no válido!" };

                let giveawayNumberWinners;
                await message.reply({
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
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable17"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable18"]), 4096)),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                giveawayNumberWinners = collected.first().content;
                if (!giveawayNumberWinners || isNaN(giveawayNumberWinners) || parseInt(giveawayNumberWinners) <= 0)
                    throw { message: "Agregaste una cantidad de Ganadores no válida" };

                let giveawayPrize;
                await message.reply({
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
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable23"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable24"]), 4096)),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                giveawayPrize = collected.first().content;

                giveawayNumberWinners = parseInt(giveawayNumberWinners);
                if (giveawayNumberWinners <= 0) giveawayNumberWinners = 1;
                let options = {
                    time: giveawayDuration,
                    duration: giveawayDuration,
                    prize: `${obeyUi.markup("icon.gift")} ${giveawayPrize} ${obeyUi.markup("icon.gift")}`,
                    winnerCount: giveawayNumberWinners,
                    hostedBy: message.author,
                    thumbnail: es.thumb
                        ? es.footericon && (es.footericon.includes("http://") || es.footericon.includes("https://"))
                            ? es.footericon
                            : client.user.displayAvatarURL()
                        : null,
                    botsCanWin: false,
                    embedColor: require("discord.js").Util.resolveColor(es.color)
                        ? require("discord.js").Util.resolveColor(es.color)
                        : 3932049,
                    embedColorEnd: require("discord.js").Util.resolveColor(es.wrongcolor)
                        ? require("discord.js").Util.resolveColor(es.wrongcolor)
                        : 16731451,
                    reaction: "867721863151747092",
                    lastChance: {
                        enabled: true,
                        content: obeyUi.owned("⚠️ **¡ÚLTIMA OPORTUNIDAD PARA ENTRAR!** ⚠️"),
                        threshold: 60000,
                        embedColor: "#FEE75C",
                    },
                    pauseOptions: {
                        isPaused: false,
                        content: obeyUi.owned("⏸️ **¡ESTE SORTEO ESTÁ PAUSADO!** ⏸️"),
                        unPauseAfter: null,
                        embedColor: "#582812",
                    },
                    bonusEntries: [],
                    messages: {
                        inviteToParticipate: obeyUi.owned("***¡Reacciona con <a:Tada_Yellow:867721863151747092> para participar!***\n"),
                        drawing: "> Termina: {timestamp}\n",
                        hostedBy: "**Organizado por:** {this.hostedBy}",
                        dropMessage: obeyUi.owned("Sé el primero en reaccionar con <a:Tada_Yellow:867721863151747092>"),
                        noWinner: "\n**¡Sorteo cancelado!**\n> No hay participaciones válidas. :cry:",
                        endedAt: "Termina en",
                        giveaway:
                            obeyUi.owned("<a:Tada_Yellow:867721863151747092> **SORTEO INICIADO** <a:Tada_Yellow:867721863151747092>"),
                        giveawayEnded:
                            obeyUi.owned("<a:Tada_Green:867721862858539048> **SORTEO FINALIZADO** <a:Tada_Green:867721862858539048>"),
                        winMessage:
                            "**Felicitaciones** {winners}!\n> Has ganado **{this.prize}**!\n> **Saltar:** {this.messageURL}\nOrganizado por: {this.hostedBy}",
                        embedFooter: '{this.winnerCount} Ganador{this.winnerCount > 1 ? "es" : ""}',
                    },
                };

                let bonusentriesdata;
                await message.reply({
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
                            .setTitle(obeyUi.limit(`¿Quieres agregar Roles de Entrada Extra?`, 256))
                            .setDescription(
                                obeyUi.limit(`Escribe: \`no\` o \`0\` Entradas Extra, si no quieres tener ninguna!\n\nPara agregar Entradas Extra, **Menciona un Rol y luego escribe la cantidad de Entradas!**\n\n**Ejemplo:**\n> \`@ROL 3\`\n\n> *Si quieres agregar Múltiples Entradas Extra haz algo como esto:*\nEjemplo:\n> \`@Rol 2, @Rol 2, @Role5\``, 4096)
                            ),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                bonusentriesdata = collected.first();
                const bonus = parseBonusEntries(bonusentriesdata.content, [...bonusentriesdata.mentions.roles.keys()]);
                if (bonus.length) {
                    const summary = "\n\n**ROLES DE ENTRADA EXTRA:**\n" + bonus.map(rule => `> <@&${rule.roleId}> | \`${rule.amount} Puntos\`\n`).join("");
                    options.messages.giveaway += summary;
                    options.messages.giveawayEnded += summary;
                }

                let requiredroles;
                await message.reply({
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
                            .setTitle(obeyUi.limit(`¿Quieres un Rol Requerido?`, 256))
                            .setDescription(
                                obeyUi.limit(`Escribe: \`no\` o \`0\` Roles Requeridos, si no quieres tener ninguno!\n\nPara agregar Roles Requeridos, **Menciona todos los Roles** que deberían ser **requeridos (los Usuarios solo necesitan al menos uno de ellos)**\n\n**Ejemplo:**\n> \`@ROL1 @Role2\` (1 Rol también es suficiente)\n\n**NOTA:**\n> *Los Usuarios sin el Rol pueden reaccionar, pero __no serán elegidos__!*`, 4096)
                            ),
                    ],
                });
                var collected = await message.channel.awaitMessages({
                    filter: m => m.author.id == originalowner,
                    max: 1,
                    time: 60e3,
                    errors: ["time"],
                });
                requiredroles = collected.first();
                const required = [...requiredroles.mentions.roles.keys()];
                Object.assign(options, eligibilityOptions(bonus, required));
                if (required.length) {
                    const summary = `\n\n**ROLES REQUERIDOS:**\n${required.map(id => `> <@&${id}>`).join("\n")}`;
                    options.messages.giveaway += summary;
                    options.messages.giveawayEnded += summary;
                }
                options.messages.giveaway = options.messages.giveaway.substring(0, 2000);
                options.messages.giveawayEnded = options.messages.giveawayEnded.substring(0, 2000);
                //role requirements
                await client.giveawaysManager.start(giveawayChannel, options);

                message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable27"]) });
            } catch (error) {
                if (error?.code === "giveaway_invalid_bonus" || error?.code === "giveaway_invalid_role") {
                    return message.reply({ content: "Roles o entradas no válidos. Usa menciones de rol y cantidades enteras entre 1 y 1000000, sin repetir roles.", allowedMentions: { parse: [] } });
                }
                return message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.wrongcolor)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                            .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable25"]), 256))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable26"]), 4096)),
                    ],
                });
            }
            // And the giveaway has started!
        } else if (args[0].toLowerCase() === "end") {
            args.shift();
            if (!args[0]) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable28"]) });
            }
            let giveaway =
                client.giveawaysManager.giveaways.find(g => g.prize === args.join(" ")) ||
                client.giveawaysManager.giveaways.find(g => g.messageId === args[0]);

            if (!giveaway) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable29"]) });
            }

            client.giveawaysManager
                .edit(giveaway.messageId, {
                    setEndTimestamp: Date.now(),
                })
                .then(() => {
                    message.reply({ content: "¡El sorteo terminará en menos de 10 Segundos!" });
                })
                .catch(e => {
                    if (e.startsWith(`Giveaway with message Id ${giveaway.messageId} is already ended.`)) {
                        message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable31"]) });
                    } else {
                        console.error(e);
                        message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable32"]) });
                    }
                });
        } else if (args[0].toLowerCase() === "reroll") {
            args.shift();
            if (!args[0]) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable33"]) });
            }
            let rerollamount = parseInt(args[1]);
            let giveaway =
                client.giveawaysManager.giveaways.find(g => g.prize === args.join(" ")) ||
                client.giveawaysManager.giveaways.find(g => g.messageId === args[0]);
            if (!giveaway) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable34"]) });
            }
            client.giveawaysManager
                .reroll(giveaway.messageId, { winnerCount: !isNaN(args[1]) ? Number(args[1]) : 1 })
                .then(() => {
                    message.reply({
                        content:
                            eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable35"]) +
                                    "¡Consejo!\n¡Agrega la cantidad de ganadores para repetir al final!",
                    });
                })
                .catch(e => {
                    if (e.startsWith(`Giveaway with message Id ${giveaway.messageId} is not ended.`)) {
                        message.reply(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable36"]));
                    } else {
                        console.error(e);
                        message.reply({
                            content:
                                obeyUi.owned("<:no:833101993668771842> **Ocurrió un error...**\`\`\`") +
                                String(e.message).substring(0, 1900) +
                                "```",
                        });
                    }
                });
        } else if (args[0].toLowerCase() === "pause") {
            args.shift();
            if (!args[0]) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable33"]) });
            }
            let giveaway = client.giveawaysManager.giveaways.find(g => g.messageId === args[0]);
            if (!giveaway) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable34"]) });
            }
            client.giveawaysManager
                .pause(giveaway.messageId)
                .then(() => {
                    message.reply({ content: "¡Éxito! Sorteo Pausado" });
                })
                .catch(e => {
                    if (e.startsWith(`Giveaway with message Id ${giveaway.messageId} is not ended.`)) {
                        message.reply(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable36"]));
                    } else {
                        console.error(e);
                        message.reply({
                            content:
                                obeyUi.owned("<:no:833101993668771842> **Ocurrió un error...**\`\`\`") +
                                String(e.message).substring(0, 1900) +
                                "```",
                        });
                    }
                });
        } else if (args[0].toLowerCase() === "unpause" || args[0].toLowerCase() === "resume") {
            args.shift();
            if (!args[0]) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable33"]) });
            }
            let giveaway =
                client.giveawaysManager.giveaways.find(g => g.prize === args.join(" ")) ||
                client.giveawaysManager.giveaways.find(g => g.messageId === args[0]);
            if (!giveaway) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable34"]) });
            }
            client.giveawaysManager
                .unpause(giveaway.messageId)
                .then(() => {
                    message.reply({ content: "¡Éxito! Sorteo Reanudado" });
                })
                .catch(e => {
                    if (e.startsWith(`Giveaway with message Id ${giveaway.messageId} is not ended.`)) {
                        message.reply(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable36"]));
                    } else {
                        console.error(e);
                        message.reply({
                            content:
                                obeyUi.owned("<:no:833101993668771842> **Ocurrió un error...**\`\`\`") +
                                String(e.message).substring(0, 1900) +
                                "```",
                        });
                    }
                });
        } else if (args[0].toLowerCase() === "edit") {
            args.shift();
            let messageId = args[0];
            if (!messageId) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable37"]) });
            }
            let giveawayPrize = args.slice(1).join(" ");
            if (!giveawayPrize) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable38"]) });
            }
            client.giveawaysManager
                .edit(messageId, {
                    newWinnerCount: 3,
                    newPrize: giveawayPrize,
                    addTime: 5000,
                })
                .then(() => {
                    // here, we can calculate the time after which we are sure that the lib will update the giveaway
                    const numberOfSecondsMax = client.giveawaysManager.options.updateCountdownEvery / 1000;
                    message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable39"]) });
                })
                .catch(err => {
                    message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable40"]) });
                });
        } else if (args[0].toLowerCase() === "delete") {
            args.shift();
            let messageId = args[0];
            if (!messageId) {
                return message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable41"]) });
            }
            client.giveawaysManager
                .delete(messageId)
                .then(() => {
                    message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable42"]) });
                })
                .catch(err => {
                    message.reply({ content: eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable43"]) });
                });
        } else if (args[0].toLowerCase() === "list") {
            args.shift();
            if (args[0] && args[0].toLowerCase() === "server") {
                let allGiveaways = client.giveawaysManager.giveaways.filter(g => g.guildId === message.guild.id && !g.ended); // [ {Giveaway}, {Giveaway} ]
                buffer = [];
                for (let i = 0; i < allGiveaways.length; i++) {
                    try {
                        buffer.push(
                            `> Premio: ${allGiveaways[i].prize}\n> Duración: \`${ms(new Date() - allGiveaways[i].startAt)}\` | [\`SALTAR A ÉL\`](https://discord.com/channels/${allGiveaways[i].guildId}/${allGiveaways[i].channelId}/${allGiveaways[i].messageId})\n`
                        );
                    } catch {}
                }
                if (buffer.length < 1) return message.reply("¡No hay Sorteos disponibles!");
                return swap_pages(
                    client,
                    message,
                    buffer,
                    eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable45"])
                );
            }
            let allGiveaways = client.giveawaysManager.giveaways.filter(g => !g.ended); // [ {Giveaway}, {Giveaway} ]
            buffer = [];
            for (let i = 0; i < allGiveaways.length; i++) {
                try {
                    let invite =
                        client.guilds.cache.get(allGiveaways[i].guildId).invites.cache.size > 0
                            ? client.guilds.cache.get(allGiveaways[i].guildId).invites.cache.map(invite => invite.url)[0]
                            : client.guilds.cache
                                    .get(allGiveaways[i].guildId)
                                    .channels.cache.first()
                                    .permissionsFor(message.guild.members.me)
                                    .has(PermissionFlagsBits.CreateInstantInvite)
                              ? await client.guilds.cache.get(allGiveaways[i].guildId).channels.cache.first().createInvite()
                              : "";
                    buffer.push(
                        `> Guild: [\`${client.guilds.cache.get(allGiveaways[i].guildId).name}\`](${invite})\n> Premio: ${allGiveaways[i].prize}\n> Duración: \`${ms(new Date() - allGiveaways[i].startAt)}\` | [\`SALTAR A ÉL\`](https://discord.com/channels/${allGiveaways[i].guildId}/${allGiveaways[i].channelId}/${allGiveaways[i].messageId})\n`
                    );
                } catch {}
            }
            if (buffer.length < 1) return message.reply("¡No hay Sorteos disponibles!");
            return swap_pages(
                client,
                message,
                buffer,
                eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable46"])
            );
        } else if (args[0].toLowerCase() === "winner") {
            args.shift();
            if (!args[0]) {
                return message.reply({
                    content: `${obeyUi.markup("icon.error")} El uso correcto de este Comando es: \`${prefix}giveaway winner <GiveawayId>\` ... ten en cuenta que GiveawayId es el MessageId del mensaje (Embed) del Sorteo`,
                });
            }
            let giveaway = client.giveawayDB.find(g => g.messageId === args[0]);

            if (!giveaway) {
                return message.reply({ content: obeyUi.owned("❌ No se pudieron encontrar Datos de este Sorteo") });
            }
            if (giveaway.messages && giveaway.messages.winMessage && giveaway.messages.winMessage.includes("{winners}")) {
                return message.reply({
                    content: `${giveaway.messages.winMessage
                        .replace("{winners}", giveaway.winnerIds.map(d => `<@${d}>`).join(", "))
                        .replace("{this.prize}", giveaway.prize)
                        .replace(
                            "{this.messageURL}",
                            `https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}`
                        )
                        .replace("{this.hostedBy}", giveaway.hostedBy)
                        .substring(0, 2000)}`,
                });
            }
            return message.reply({
                content:
                    `El Ganador de https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId} ${giveaway.winnerIds.length == 1 ? "es" : "son"} ${giveaway.winnerIds.map(d => `<@${d}>`).join(", ")}`.substring(
                        0,
                        2000
                    ),
            });
        } else {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable47"]), 256))
                        .setDescription(obeyUi.limit(`> \`${prefix}giveaway start\` ... para iniciar un nuevo sorteo

> \`${prefix}giveaway end <G-Id>\` ... para finalizar un sorteo específico

> \`${prefix}giveaway reroll <G-Id> [winneramount]\` ... para repetir un sorteo específico

> \`${prefix}giveaway pause <G-Id>\` ... para pausar un sorteo específico

> \`${prefix}giveaway resume <G-Id>\` ... para reanudar un sorteo específico

> \`${prefix}giveaway edit <G-Id>\` ... para editar un sorteo específico

> \`${prefix}giveaway delete <G-Id>\` ... para eliminar un sorteo específico

> \`${prefix}giveaway list [server/all]\` ... para listar sorteos aquí / globalmente

:warning: **A VECES LOS SORTEOS NO TERMINAN** :warning:
> Aquí hay algo que puedes hacer:
> \`${prefix}giveaway winner <G-Id>\`
> Esto enviará los ganadores del Sorteo, recibidos de la Base de Datos`, 4096)),
                ],
            });
        }

        if (client.settings.get(message.guild.id, `adminlog`) != "no") {
            try {
                var channel = message.guild.channels.cache.get(client.settings.get(message.guild.id, `adminlog`));
                if (!channel) return client.settings.set(message.guild.id, "no", `adminlog`);
                channel.send({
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
                            .setAuthor(obeyMeta.asAuthor({ name: `${require("path").parse(__filename).name} | ${message.author.username}`, iconURL: message.author.displayAvatarURL() }))
                            .setDescription(obeyUi.limit(eval(client.la[ls]["cmds"]["administration"]["giveaway"]["variable49"]), 4096))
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
    },
};

function delay(delayInms) {
    return new Promise(resolve => {
        setTimeout(() => {
            resolve(2);
        }, delayInms);
    });
}
