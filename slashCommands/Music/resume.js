const { runPlaybackControl } = require("../../services/music/commands/control")
module.exports = {
  name: 'resume', description: 'Reanuda la musica pausada',
  parameters: { type: 'music', activeplayer: true, previoussong: false }, options: [],
  run: (client, interaction) => runPlaybackControl(client, interaction, { action: 'resume', slash: true }),
}
