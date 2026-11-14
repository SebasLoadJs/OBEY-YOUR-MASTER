const { runJump } = require("../../services/music/commands/jump")
module.exports = {
  name: "jump",
  description: "Salta directamente a una posicion de la cola",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  options: [{"Integer":{"name":"posicion","description":"Numero de la cancion en la cola","required":true}}],
  run: (client, interaction) => runJump(client, interaction, interaction.options.getInteger('posicion'), { slash: true }),
}
