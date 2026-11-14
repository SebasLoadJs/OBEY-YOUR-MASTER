const { runPlaybackControl } = require("../../services/music/commands/control")
module.exports = {
  name: 'stop', description: 'Detiene la musica y limpia la cola',
  parameters: { type: 'music', activeplayer: false, previoussong: false }, options: [],
  run: (client, interaction) => runPlaybackControl(client, interaction, { action: 'stop', slash: true }),
}
