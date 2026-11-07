const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "removetrack",
  category: "Music",
  aliases: ["remove","rm","del"],
  description: "Elimina una canción de la cola por su posición",
  usage: "removetrack <posición>",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  run: (client, message, args = []) => runQueueEdit(client, message, { action: "remove", values: args }),
}
