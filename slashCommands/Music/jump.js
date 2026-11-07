const { runJump } = require("../../bot/modulos/musica/comandos/saltar")
module.exports = {
  name: "jump",
  description: "Salta directamente a una posicion de la cola",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  options: [{"Integer":{"name":"posicion","description":"Numero de la cancion en la cola","required":true}}],
  run: (client, interaction) => runJump(client, interaction, interaction.options.getInteger('posicion'), { slash: true }),
}
