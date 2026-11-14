const obeyMeta = require("../../services/presentation/metadata")
const Discord = require("discord.js");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const config = require(`${process.cwd()}/config/config.json`);
const canvacord = require("canvacord");
var ee = require(`${process.cwd()}/config/embed.json`);
const request = require("request");
const emoji = require(`${process.cwd()}/services/assets/legacy`);
module.exports = {
    name: "wanted",
    aliases: [""],
    category: "🕹️ Fun",
    description: "IMAGE CMD",
    usage: "wanted @Usuario",
    type: "user",
    options: [
        { User: { name: "which_user", description: "De qué usuario quieres obtener...?", required: false } }, //to use in the code: interacton.getUser("ping_a_user")
    ],
    run: async (client, interaction, cmduser, es, ls, prefix, player, message) => {
        if (!client.settings.get(message.guild.id, "FUN")) {
            return interaction?.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
.setTitle(client.la[ls].common.disabled.title)
                        .setDescription(
                            require(`${process.cwd()}/bot/runtime/functions`).handlemsg(
                                client.la[ls].common.disabled.description,
                                { prefix: prefix }
                            )
                        ),
                ],
                ephemeral: true,
            });
        }
        //send loading message
        await interaction?.deferReply({ ephemeral: false });
        //find the USER
        let user = interaction?.options.getUser("which_user");
        if (!user) user = interaction?.member.user;
        //get avatar of the user
        var avatar = user.displayAvatarURL();
        //get the memer image
        client.memer.wanted(avatar).then(image => {
            //make an attachment
            var attachment = new AttachmentBuilder(image, { name: "wanted.png" });
            //send new Message
            interaction
                ?.editReply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(es.color)
                            .setFooter(obeyMeta.asFooter(client.getFooter(es)))
.setAuthor(obeyMeta.asAuthor({ name: `Meme para: ${user.username}`, iconURL: avatar }))
                            .setImage("attachment://wanted.png"),
                    ],
                    files: [attachment],
                })
                .catch(() => {});
        });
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
