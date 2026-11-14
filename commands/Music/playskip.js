const { runPriority } = require("../../services/music/commands/priority")
module.exports = {
  name: "playskip",
  category: "Music",
  aliases: ["ps"],
  description: "Reproduce inmediatamente saltando la canción actual",
  usage: "playskip <canción>",
  parameters: {"type":"music","activeplayer":false,"previoussong":false},
  run: (client, message, args) => runPriority(client, message, args.join(' '), { skip: true }),
}
