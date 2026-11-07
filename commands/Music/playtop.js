const { runPriority } = require("../../bot/modulos/musica/comandos/prioridad")
module.exports = {
  name: "playtop",
  category: "Music",
  aliases: ["pt","playnext"],
  description: "Añade una canción al inicio de la cola",
  usage: "playtop <canción>",
  parameters: {"type":"music","activeplayer":false,"previoussong":false},
  run: (client, message, args) => runPriority(client, message, args.join(' '), { skip: false }),
}
