const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "remove",
  description: "Elimina una cancion de la cola",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  options: [{"Integer":{"name":"posicion","description":"Numero de la cancion a eliminar","required":true}}],
  run: (client, interaction) => runQueueEdit(client, interaction, { action: "remove", values: [interaction.options.getInteger('posicion')], slash: true }),
}
