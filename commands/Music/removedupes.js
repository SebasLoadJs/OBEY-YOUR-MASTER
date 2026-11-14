const { runQueueEdit } = require("../../services/music/commands/queue")
module.exports = {
  name: "removedupes",
  category: "Music",
  aliases: ["dedup"],
  description: "Elimina duplicados de la cola",
  usage: "removedupes",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  run: (client, message) => runQueueEdit(client, message, { action: "removedupes" }),
}
