const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { ButtonBuilder } = require("discord.js");
const { handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "getinvitechannel",
    category: "Info",
    usage: "getinvitechannel",
    description: "Gives you an Invite link for an Canal",
    type: "server",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let Channel = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]) || message.channel;
            if (!Channel) return message.reply(handlemsg(client.la[ls].cmds.info.getinvitechannel.error));
            if (!Channel.permissionsFor(Channel.guild.members.me).has(PermissionFlagsBits.CreateInstantInvite)) {
                return `${obeyUi.markup("icon.error")} **I am missing the CREATE_INSTANT_INVITE PERMISSION for \`${Channel.name}\`**`;
            }
            await Channel.createInvite()
                .then(invite => {
                    if (invite.error) {
                        let e = invite.error;
                        console.log(String(e.stack).grey.bgRed);
                        return message.reply({
                            embeds: [
                                new EmbedBuilder()
                                    .setColor(es.wrongcolor)
                                    .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                    .setTitle(client.la[ls].common.erroroccur)
                                    .setDescription(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"])),
                            ],
                        });
                    }
                    message.reply(`https://discord.gg/${invite.code}`);
                })
                .catch(e => {
                    console.log(String(e.stack).grey.bgRed);
                    return message.reply({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(es.wrongcolor)
                                .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                                .setTitle(client.la[ls].common.erroroccur)
                                .setDescription(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"])),
                        ],
                    });
                });
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(client.la[ls].common.erroroccur)
                        .setDescription(eval(client.la[ls]["cmds"]["info"]["color"]["variable2"])),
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
