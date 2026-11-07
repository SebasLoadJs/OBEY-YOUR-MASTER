const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "move",
  category: "Music",
  aliases: ["mv"],
  description: "Mueve una canción en la cola",
  usage: "move <desde> <hasta>",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  run: (client, message, args = []) => runQueueEdit(client, message, { action: "move", values: args }),
}
