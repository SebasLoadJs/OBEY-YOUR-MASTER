const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder, ButtonBuilder, ActionRowBuilder,
    ButtonStyle
} = require("discord.js");
const Discord = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
var ee = require(`${process.cwd()}/config/embed.json`);
const emoji = require(`${process.cwd()}/services/assets/legacy`);
const { handlemsg } = require(`${process.cwd()}/bot/runtime/functions`);
module.exports = {
    name: "invite",
    category: "Info",
    aliases: ["add"],
    usage: "invite",
    description: "Gives you an Invite link for this Bot",
    type: "bot",
    run: async (client, message, args, cmduser, text, prefix) => {
        let es = client.settings.get(message.guild.id, "embed");
        let ls = client.settings.get(message.guild.id, "language");
        try {
            let user = message.mentions.users.first() || client.user;
            if (user) {
                if (!user.bot)
                    return message.reply({
                        content: obeyUi.owned("<:no:833101993668771842> ¡No puedes invitar a un usuario normal! **DEBE SER UN BOT**"),
                    });
                const botInviteUrl = process.env.BOT_INVITE_URL || config?.info?.invite || `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`;
                const supportUrl = process.env.SUPPORT_SERVER || config?.info?.supportServer || "https://discord.gg/NaNXXUDsTU";
                let button_public_invite = new ButtonBuilder()
                    .setStyle(ButtonStyle.Link)
                    .setLabel(obeyUi.plain(handlemsg(client.la[ls].cmds.info.invite.buttons.public)))
                    .setURL(botInviteUrl);
                let button_support_dc = new ButtonBuilder()
                    .setStyle(ButtonStyle.Link)
                    .setLabel(obeyUi.plain(handlemsg(client.la[ls].cmds.info.invite.buttons.server)))
                    .setURL(supportUrl);
                let button_invite = new ButtonBuilder()
                    .setStyle(ButtonStyle.Link)
                    .setLabel(obeyUi.plain("Invite " + user.username))
                    .setURL(
                        `https://discord.com/oauth2/authorize?client_id=${user.id}&permissions=8&scope=bot%20applications.commands`
                    );
                //array of all buttons
                const allbuttons = [
                    new ActionRowBuilder().addComponents([button_public_invite, button_support_dc, button_invite]),
                ];
                message.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(ee.color)
                            .setTitle(obeyUi.limit(`Invite: __**${user.username}**__`, 256))
                            .setDescription(
                                obeyUi.limit(`||[*Click here for an Invitelink without Slash Commands*](https://discord.com/oauth2/authorize?client_id=${user.id}&permissions=8&scope=bot)||`, 4096)
                            )
                            .setURL(
                                `https://discord.com/oauth2/authorize?client_id=${user.id}&permissions=8&scope=bot%20applications.commands`
                            )
                            .setFooter(obeyMeta.asFooter(client.getFooter(`${user.username} | powered by github.com/SebasLoadJs`, client.user.displayAvatarURL()))
                            ),
                    ],
                    components: allbuttons,
                });
            }
        } catch (e) {
            console.log(String(e.stack).grey.bgRed);
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.erroroccur, 256))
                        .setDescription(obeyUi.limit(`\`\`\`${String(e.message || e).slice(0, 500)}\`\`\``, 4096)),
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
