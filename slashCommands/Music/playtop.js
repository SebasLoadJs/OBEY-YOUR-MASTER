const { runPriority } = require("../../bot/modulos/musica/comandos/prioridad")
module.exports = {
  name: "playtop",
  description: "Agrega una cancion al inicio de la cola (siguiente en reproducir)",
  parameters: {"type":"music","activeplayer":false,"previoussong":false},
  options: [{"String":{"name":"cancion","description":"Nombre o URL de la cancion","required":true}}],
  run: (client, interaction) => runPriority(client, interaction, interaction.options.getString('cancion'), { slash: true }),
}
