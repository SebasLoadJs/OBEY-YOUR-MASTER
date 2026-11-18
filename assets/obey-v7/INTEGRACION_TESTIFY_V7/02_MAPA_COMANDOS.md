# Mapa de los 96 archivos de comandos Testify

Árbol fijado al commit `3597d62c5d8faf93e557f504bcd610864499b92b`. Los nombres son stems de archivo, no una garantía del nombre público exacto. Las rutas existen; los recursos y superficies son una propuesta de integración, no auditoría de cada subcomando. T requiere aprobación.

| Archivo | Recursos candidatos | Destino / observación |
|---|---|---|
| `src/commands/casino/casino.command.ts` | B40, G041, G042 | Panel de casino, botones de juego, símbolos G088–G103 solo si coinciden con la máquina real |
| `src/commands/community/afk.command.ts` | G080 | Aviso AFK y retorno; B25 texto informativo |
| `src/commands/community/birthday.command.ts` | B43 | Cumpleaños; conservar G030 heredado solo tras cotejar, no está en V6 |
| `src/commands/community/calculator.command.ts` | T005, B25 | Resultado de cálculo; T005 pendiente |
| `src/commands/community/idea.command.ts` | B42, G014, G015 | Sugerencia, votos + y −, respuesta |
| `src/commands/community/impersonate.command.ts` | G069, B44 | Mensaje de impersonación con identificación visible |
| `src/commands/community/invites.command.ts` | E054, E055, G017 | Invitaciones y enlace; logs separados |
| `src/commands/community/lookup.command.ts` | B09 | Resultado de búsqueda |
| `src/commands/community/poll.command.ts` | T006, G014, G015 | Encuesta; no reemplazar votos nativos por botones si usa poll nativo |
| `src/commands/community/remind.command.ts` | B43, G018 | Confirmación y recordatorio |
| `src/commands/community/starboard.command.ts` | G014 | Destacado: usar estrella heredada G006 tras cotejo; G014 solo si la interfaz muestra voto positivo |
| `src/commands/community/tempVoice.command.ts` | B55, E071, E072 | Panel de voz temporal; creación y eliminación de canal |
| `src/commands/developer/bugReport.command.ts` | B19 | Reporte de error |
| `src/commands/developer/suggest.command.ts` | B42 | Feedback / sugerencia |
| `src/commands/economy/accountInfo.command.ts` | B38, B37 | Cuenta de economía |
| `src/commands/economy/balance.command.ts` | B38, G013 | Saldo y panel de acciones |
| `src/commands/economy/beg.command.ts` | G077, B38 | Resultado de solicitar monedas |
| `src/commands/economy/cooldowns.command.ts` | G018 | Tiempo restante |
| `src/commands/economy/create.command.ts` | B38 | Creación de cuenta |
| `src/commands/economy/daily.command.ts` | B39, G018 | Recompensa diaria |
| `src/commands/economy/deposit.command.ts` | G013, B38 | Depósito y monto |
| `src/commands/economy/give.command.ts` | B39, B38 | Regalo de dinero |
| `src/commands/economy/heist.command.ts` | G179, G072 | Atraco; inicio/resultado según lógica real |
| `src/commands/economy/inventory.command.ts` | G070 | Inventario; iconos por artículo |
| `src/commands/economy/leaderboard.command.ts` | B36 | Ranking economía |
| `src/commands/economy/lottery.command.ts` | T004, B39 | Lotería; T004 pendiente |
| `src/commands/economy/pet.command.ts` | G036, G037, G038, G039, G040 | Mascotas; solo especies existentes |
| `src/commands/economy/reset.command.ts` | G007, B24 | Confirmación destructiva |
| `src/commands/economy/rob.command.ts` | G179, B38 | Robo |
| `src/commands/economy/shop.command.ts` | G070 | Tienda: artículos G031–G035 únicamente según catálogo |
| `src/commands/economy/transfer.command.ts` | B63, B38 | Transferencia, confirmar importe/destinatario |
| `src/commands/economy/treasureConfig.command.ts` | G049, B51 | Configuración de tesoros |
| `src/commands/economy/withdraw.command.ts` | B38, G013 | Retiro |
| `src/commands/economy/work.command.ts` | G020, B38 | Trabajo; resultado y recompensa |
| `src/commands/fun/fun.command.ts` | B40 | Diversión; expresiones G108–G120 solo si encajan |
| `src/commands/fun/how.command.ts` | B25 | Respuesta informativa |
| `src/commands/games/game.command.ts` | B40, G180 | Juegos; G043–G045 tablero, G041 dados cuando corresponda |
| `src/commands/giveaway/giveaway.command.ts` | B41, B39 | Sorteo, participar, resultado |
| `src/commands/info/ask.command.ts` | B65 | Pregunta/respuesta |
| `src/commands/info/avatar.command.ts` | B64 | Imagen de avatar |
| `src/commands/info/bot.command.ts` | G019 | Información bot |
| `src/commands/info/botNotifications.command.ts` | A-avisos, B58 | Notificaciones |
| `src/commands/info/botStatsChannel.command.ts` | B47, B56 | Estadísticas de bot/canal |
| `src/commands/info/deleteMyData.command.ts` | B54, B24 | Confirmación de borrado |
| `src/commands/info/help.command.ts` | B65, D05 | Menú de ayuda; categorías de tema |
| `src/commands/info/memberCount.command.ts` | B57 | Conteo de miembros |
| `src/commands/info/permissions.command.ts` | B26 | Permisos |
| `src/commands/info/ping.command.ts` | B25 | Latencia en texto; B25 opcional, no icono de reconexión |
| `src/commands/info/profile.command.ts` | CANVAS-PROFILE, B37 | Perfil aprobado; campos reales, no roles |
| `src/commands/info/roleInfo.command.ts` | B33 | Información de rol |
| `src/commands/info/serverInfo.command.ts` | B57, B47 | Información del servidor |
| `src/commands/info/userInfo.command.ts` | B37, G069 | Información de usuario |
| `src/commands/levelling/levellingSystem.command.ts` | B36, B51 | Ajustes de nivel |
| `src/commands/levelling/rank.command.ts` | B36, G046, G047 | Tarjeta rank de Testify; conservar P22 solo como plantilla candidata |
| `src/commands/moderation/add.command.ts` | B33, B57 | Acción de añadir; depende del subcomando |
| `src/commands/moderation/announce.command.ts` | A-avisos, B63 | Anuncio |
| `src/commands/moderation/appeals.command.ts` | T001, B34 | Apelaciones; T001 pendiente |
| `src/commands/moderation/ban.command.ts` | E109, B34 | Sanción y registro |
| `src/commands/moderation/case.command.ts` | G002, B35 | Caso |
| `src/commands/moderation/clear.command.ts` | E011, B54 | Limpieza de mensajes |
| `src/commands/moderation/create.command.ts` | B51, B56 | Creación moderación; confirmar subcomando |
| `src/commands/moderation/kick.command.ts` | E111, B34 | Expulsión y registro |
| `src/commands/moderation/lock.command.ts` | B26, E031 | Bloqueo; E031 solo hilo, no canal |
| `src/commands/moderation/modmail.command.ts` | T002, B44 | Modmail; T002 pendiente |
| `src/commands/moderation/mute.command.ts` | E110, B34 | Timeout si la acción real es timeout; micrófono E042 solo voz |
| `src/commands/moderation/nickname.command.ts` | E003, B52 | Cambio de apodo |
| `src/commands/moderation/role.command.ts` | B33, E005, E006 | Gestión de roles |
| `src/commands/moderation/say.command.ts` | B44, B63 | Mensaje enviado |
| `src/commands/moderation/slowmode.command.ts` | G170 | Modo lento |
| `src/commands/moderation/softban.command.ts` | E109, E113 | Softban; solo describir resultado real, no duplicar logs |
| `src/commands/moderation/unban.command.ts` | E113 | Retirar ban |
| `src/commands/moderation/unlock.command.ts` | B26, E032 | Desbloqueo; E032 solo hilo |
| `src/commands/moderation/unmute.command.ts` | E112 | Retirar timeout si corresponde |
| `src/commands/moderation/warn.command.ts` | B24, G002 | Advertencia y caso |
| `src/commands/music/music.command.ts` | CANVAS-MUSIC, G016, B07 | Panel musical, controles y cola; migrar a NyxLink |
| `src/commands/music/play.command.ts` | A-reproduccion, B09 | Búsqueda/añadir a cola; datos NyxLink |
| `src/commands/owner/blacklist.command.ts` | A-escudo, B24 | Lista de bloqueo |
| `src/commands/owner/directMessage.command.ts` | B44, B63 | DM autorizado |
| `src/commands/owner/eval.command.ts` | G020, B24 | Evaluación owner; no ampliar acceso |
| `src/commands/owner/flushLogs.command.ts` | B35, B54 | Limpiar logs; confirmar |
| `src/commands/owner/guildList.command.ts` | B57 | Listado de servidores |
| `src/commands/settings/antiLink.command.ts` | A-escudo, G017 | Ajuste anti-enlace |
| `src/commands/settings/auditLogging.command.ts` | B35 | Panel logs y eventos E |
| `src/commands/settings/autoResponder.command.ts` | B45, B44 | Autorespuesta |
| `src/commands/settings/autoRole.command.ts` | B33, E005 | Configuración de autorol |
| `src/commands/settings/automod.command.ts` | A-escudo, E024 | AutoMod |
| `src/commands/settings/counting.command.ts` | T003, G143, G144 | Conteo; T003 pendiente, números normales para cantidades arbitrarias |
| `src/commands/settings/prefix.command.ts` | G020, B51 | Prefijo |
| `src/commands/settings/raidProtection.command.ts` | A-escudo, B24 | Protección raid |
| `src/commands/settings/roleMenu.command.ts` | B33, B51 | Selector roles |
| `src/commands/settings/schedule.command.ts` | B43, G018 | Programar |
| `src/commands/settings/sticky.command.ts` | G028, E018 | Sticky; evento fijado solo si realmente se fijó |
| `src/commands/settings/verify.command.ts` | A-escudo, A-confirmacion | Verificación |
| `src/commands/settings/voiceStats.command.ts` | B55, B47 | Estadísticas voz |
| `src/commands/settings/welcome.command.ts` | CANVAS-WELCOME, CANVAS-FAREWELL, B31, B32 | Configuración de bienvenida y despedida |
| `src/commands/tickets/ticket.command.ts` | A-ticket, B13, B14, B16 | Panel de tickets, acciones y estados |
