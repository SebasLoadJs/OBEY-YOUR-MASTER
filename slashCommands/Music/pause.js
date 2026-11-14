const { runPlaybackControl } = require("../../services/music/commands/control")
module.exports = {
  name: 'pause', description: 'Pausa la musica',
  parameters: { type: 'music', activeplayer: true, previoussong: false }, options: [],
  run: (client, interaction) => runPlaybackControl(client, interaction, { action: 'pause', slash: true }),
}
