const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require("discord.js");
module.exports = function (client, options) {
    client.on("guildMemberUpdate", async (oM, nM) => {
        client.settings.ensure(nM.guild.id, {
            boost: {
                enabled: false,
                message: "",
                log: false,
                stopBoost:
                    obeyUi.owned("<a:Server_Boosts:867777823468027924> {member} **stopped Boosting us..** <:Cat_Sad:867722685949804565>"),
                startBoost:
                    obeyUi.owned("<a:Server_Boosts:867777823468027924> {member} **has boosted us!** <a:Light_Saber_Dancce:867721861462229013>"),
                againBoost:
                    obeyUi.owned("<a:Server_Boosts:867777823468027924> {member} **has boosted us again!** <:Tada_WON:867724032207224833>"),
            },
        });
        if (!client.settings.has(nM.guild.id)) return;
        if (!client.settings.has(nM.guild.id, "boost")) return;

        let settings = client.settings.get(nM.guild.id, "boost");
        if (settings && settings.enabled) {
            //if he/she starts boosting
            if (!oM.premiumSince && nM.premiumSince) {
                console.log(settings);
                nM.send(settings.message.substring(0, 2000)).catch(() => {});
            }
            //if he/she boosts again
            if (oM.premiumSince && oM.premiumSinceTimestamp != nM.premiumSinceTimestamp) {
                console.log(settings);
                nM.send(settings.message.substring(0, 2000)).catch(() => {});
            }
        }

        if (settings && settings.log) {
            let boostLogChannel = nM.guild.channels.cache.get(settings.log);
            if (!boostLogChannel) boostLogChannel = (await nM.guild.channels.fetch(settings.log).catch(() => {})) || false;
            if (!boostLogChannel) return;

            let stopBoost = new EmbedBuilder()
                .setFooter(obeyMeta.asFooter(client.getFooter("ID: " + nM.user.id)))
                .setTimestamp()
                .setAuthor(obeyMeta.asAuthor(client.getAuthor(nM.user.username, nM.user.displayAvatarURL())))
                .setColor("#ED4245")
                .setDescription(`${String(settings.stopBoost).replace(/\{member\}/giu, `${nM.user}`)}`);
            let startBoost = new EmbedBuilder()
                .setFooter(obeyMeta.asFooter(client.getFooter("ID: " + nM.user.id)))
                .setTimestamp()
                .setAuthor(obeyMeta.asAuthor(client.getAuthor(nM.user.username, nM.user.displayAvatarURL())))
                .setColor("#ff8afb")
                .setDescription(`${String(settings.startBoost).replace(/\{member\}/giu, `${nM.user}`)}`);
            let againBoost = new EmbedBuilder()
                .setFooter(obeyMeta.asFooter(client.getFooter("ID: " + nM.user.id)))
                .setTimestamp()
                .setAuthor(obeyMeta.asAuthor(client.getAuthor(nM.user.username, nM.user.displayAvatarURL())))
                .setColor("#ff8afb")
                .setDescription(`${String(settings.againBoost).replace(/\{member\}/giu, `${nM.user}`)}`);

            //if he/she stops boosting
            if (oM.premiumSince && !nM.premiumSince) {
                return boostLogChannel.send({ embeds: [stopBoost] }).catch(console.warn);
            }
            //if he/she starts boosting
            if (!oM.premiumSince && nM.premiumSince) {
                return boostLogChannel.send({ embeds: [startBoost] }).catch(console.warn);
            }
            //if he/she starts boosting
            if (oM.premiumSince && oM.premiumSinceTimestamp != nM.premiumSinceTimestamp) {
                return boostLogChannel.send({ embeds: [againBoost] }).catch(console.warn);
            }
        }
    });
};
