const { runQueueEdit } = require("../../bot/modulos/musica/comandos/editar-cola")
module.exports = {
  name: "clearqueue",
  category: "Music",
  aliases: ["cq","clear"],
  description: "Limpia la cola de reproducción",
  usage: "clearqueue",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  run: (client, message, args = []) => runQueueEdit(client, message, { action: "clearqueue", values: [] }),
}
