const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "clearqueue",
  description: "Limpia la cola sin detener la cancion actual",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  options: [],
  run: (client, interaction) => runQueueEdit(client, interaction, { action: "clearqueue", values: [], slash: true }),
}
