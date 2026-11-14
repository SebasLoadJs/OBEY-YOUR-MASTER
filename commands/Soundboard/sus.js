const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const Discord = require("discord.js");
const { EmbedBuilder,
    PermissionFlagsBits
} = require("discord.js");
const path = require("path");
const fs = require("fs");
const CmdName = path.parse(__filename).name;
const { joinVoiceChannel, createAudioPlayer, createAudioResource } = require("@discordjs/voice");
module.exports = {
    name: `${CmdName}`,
    description: `Plays the ${CmdName} Soundboard Sound`,
    category: "Soundboard",
    cooldown: 5,
    usage: `${CmdName}`,
    run: async (client, message, args, cmduser, text, prefix) => {
        const es = client.settings.get(message.guild.id, "embed");
        const ls = client.settings.get(message.guild.id, "language");
        if (!client.settings.get(message.guild.id, "SOUNDBOARD")) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es)))
                        .setTitle(obeyUi.limit(client.la[ls].common.disabled.title, 256))
                        .setDescription(
                            obeyUi.limit(require(`${process.cwd()}/bot/runtime/functions`).handlemsg(
                                client.la[ls].common.disabled.description,
                                { prefix: prefix }
                            ), 4096)
                        ),
                ],
            });
        }
        const { channel } = message.member.voice;
        const botchannel = message.guild.members.me.voice.channel;
        if (!channel) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(obeyUi.owned("<:no:833101993668771842> Necesitas unirte a un canal de voz"), 256))
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        if (!channel.permissionsFor(message.guild.members.me).has(PermissionFlagsBits.Connect)) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(obeyUi.owned("❌ Me falta el permiso para unirme a tu canal de voz"), 256))
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        if (!channel.permissionsFor(message.guild.members.me).has(PermissionFlagsBits.Speak)) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(obeyUi.owned("❌ Me falta el permiso para hablar en tu canal de voz"), 256))
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        if (channel.userLimit != 0 && channel.full) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(obeyUi.owned("❌ ¡Tu canal de voz está lleno!"), 256))
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        if (botchannel) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(`${obeyUi.markup("icon.error")} I am already connected in: \`${botchannel.name}\``, 256))
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        const e = await message.react(obeyUi.reaction("🎙️")).catch(e => console.log(String(e).grey));
        let VoiceConnection = joinVoiceChannel({
            channelId: channel.id,
            guildId: channel.guild.id,
            adapterCreator: channel.guild.voiceAdapterCreator,
        });
        let file = path.join(__dirname + `/audio/${CmdName}.mp3`);
        if (!file || !fs.existsSync(file)) {
            file = path.join(__dirname + `/audio/${CmdName}.m4a`);
        }
        if (!file || !fs.existsSync(file)) {
            file = path.join(__dirname + `/audio/${CmdName}.mov`);
        }
        if (!file || !fs.existsSync(file)) {
            return message.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle(obeyUi.limit(obeyUi.owned("❌ No se pudo encontrar el audio"), 256))
                        .setColor(es.wrongcolor)
                        .setFooter(obeyMeta.asFooter(client.getFooter(es))),
                ],
            });
        }
        const resource = createAudioResource(file, { inlineVolume: true });
        resource.volume.setVolume(0.2);
        const player = createAudioPlayer();
        VoiceConnection.subscribe(player);
        player.play(resource);
        player.on("idle", () => {
            try {
                player.stop();
            } catch (e) {
                console.log(String(e).grey);
            }
            try {
                VoiceConnection.destroy();
            } catch (e) {
                console.log(String(e).grey);
            }
            e.remove().catch(e => console.log(String(e).grey));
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
