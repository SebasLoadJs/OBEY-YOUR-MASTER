const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "move",
  description: "Mueve una cancion a otra posicion en la cola",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  options: [{"Integer":{"name":"desde","description":"Posicion actual de la cancion","required":true}},{"Integer":{"name":"hasta","description":"Nueva posicion destino","required":true}}],
  run: (client, interaction) => runQueueEdit(client, interaction, { action: "move", values: [interaction.options.getInteger('desde'), interaction.options.getInteger('hasta')], slash: true }),
}
