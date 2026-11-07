const { runJump } = require("../../bot/modulos/musica/comandos/saltar")
module.exports = {
  name: "jump",
  category: "Music",
  aliases: ["skipto"],
  description: "Salta a una posición específica de la cola",
  usage: "jump <posición>",
  parameters: {"type":"music","activeplayer":true,"previoussong":false},
  run: (client, message, args = []) => runJump(client, message, args.join(' ')),
}
