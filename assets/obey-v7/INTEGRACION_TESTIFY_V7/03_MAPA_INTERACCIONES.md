# Mapa de mensajes, controles y eventos

Distingue puntos de reemplazo leídos en el código de candidatos por ruta. Conservar customId, permisos, tipo, estado disabled y lógica de negocio. No usar imágenes grandes como emojis.

| Archivo | Elemento | Actual | Recursos | Nota | Evidencia |
|---|---|---|---|---|---|
| `src/config/theme.ts` | theme.emoji.error | ❌ | B23 | Error visible | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.success | ✅ | A-confirmacion | Resultado | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.warning | ⚠️ | B24 | Aviso | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.info | ℹ️ | B25 | Información | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.arrow | ➜ | G063 | Conservar Unicode si decoración textual | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.auditLog | 📋 | B35 | Registro | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.coin | 🪙 | B38 | Moneda | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.bank | 🏦 | G013 | Banco | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.wallet | 👛 | B38 | Billetera: reutilización G010; distinguir saldo con etiqueta | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.confetti | 🎉 | Texto / verificar | Conservar Unicode hasta icono dedicado; P13 ilustración solo para panel grande | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.counting | 🔢 | T003 | Pendiente, Unicode de respaldo | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.moderation | 🛡️ | B34 | Moderación | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.verify | 🔓 | A-escudo | Confirmar estado | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.first | ⏮️ | Texto / verificar | Conservar Unicode hasta diferenciar primera página de anterior | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.previous | ◀️ | B59 | Página anterior | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.next | ▶️ | B60 | Página siguiente | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.last | ⏭️ | Texto / verificar | Conservar Unicode hasta diferenciar última página de siguiente | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.tick | ✔️ | A-confirmacion | Confirmación | source-inspected; proposed replacement |
| `src/config/theme.ts` | theme.emoji.maintenance | 🛠️ | B51 | Configuración; mantenimiento específico pendiente | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.community.emoji | 👥 | B57 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.economy.emoji | 💰 | B38 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.casino.emoji | 🎰 | G041 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.fun.emoji | 🎮 | B40 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.games.emoji | 🎯 | G180 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.info.emoji | 📚 | G050 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.levelling.emoji | 📈 | B36 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.moderation.emoji | 🛡️ | B34 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.music.emoji | 🎵 | G016 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.settings.emoji | ⚙️ | B51 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.tickets.emoji | 🎫 | A-ticket | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.giveaway.emoji | 🎁 | B41 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.developer.emoji | 💬 | B44 | Categoría y opciones de ayuda; etiqueta legible | source-inspected; proposed replacement |
| `src/config/categories.ts` | CATEGORIES.owner.emoji | 👑 | Texto / verificar | Owner: conservar corona heredada G021 solo tras cotejo; no usar insignia de perfil | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.closeEmoji | 📪 | B14 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.lockEmoji | 🔒 | B26 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.unlockEmoji | 🔓 | B26 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.claimEmoji | 👋 | B13 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.manageEmoji | ➕ | B57 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/config/strings.ts` | strings.ticket.manageMenuEmoji | ❔ | B65 | Lock/unlock: mantener etiqueta y estado distintos; icono específico si existe | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | button | setEmoji(options.emoji) | Texto / verificar | Recibir emoji resoluble de Discord; conservar customId, disabled, estilo y autorización | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | option | setEmoji(config.emoji) | Texto / verificar | Resolver por ID; no insertar Markdown en label | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | linkButton | setEmoji(emoji) | Texto / verificar | Conservar URL y tipo Link; no customId | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | confirmRow | Confirm / Cancel | A-confirmacion, B23 | Etiquetas obligatorias en acción destructiva; mantener ownerId | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | navRow | first/previous/next/last | B59, B60 | Conservar Unicode para first/last hasta tener iconos inequívocos | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | quickAmountRow | 25% / 50% / All / Custom… | Texto / verificar | Texto legible; no cambiar porcentajes ni lógica | source-inspected; proposed replacement |
| `src/lib/discord/components.util.ts` | modalForm | modalForm / text inputs | Texto / verificar | No emoji en ID; priorizar etiquetas de texto y compatibilidad de componentes | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Add to queue | ➕ | B09 | B09 buscar si abre búsqueda, no sustituye icono añadir; mantener + si agrega | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Previous | ⏮️ | B01 | Pista anterior | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Resume | ▶️ | A-reproduccion | Usar idle-128.png: reproducción confirmada visualmente | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Pause | ⏸️ | A-reproduccion | Usar result-128.png: pausa confirmada visualmente; fallback Unicode | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Skip | ⏭️ | B02 | Siguiente | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Loop | 🔁 | A-repetir, B12 | Separar cola/track/off por estado | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Stop | ⏹️ | B03 | Detener | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Shuffle | 🔀 | A-mezcla | Mezcla | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Volume down | 🔉 | B04 | Valor dinámico | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Volume up | 🔊 | B05 | Valor dinámico | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Refresh | 🔄 | A-sincronizar | Actualizar | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Previous page | Previous page | B59 | Navegación no anterior pista | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Next page | Next page | B60 | Navegación no siguiente pista | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | YouTube source | 📺 | C02 | Validar C02 identidad | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Spotify source | 🟢 | C01 | Validar C01 identidad | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | SoundCloud source | 🔊 | C05 | Validar C05 identidad | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Other source | 🎧 | G025 | No inventar marca | source-inspected; proposed replacement |
| `src/lib/music/musicPanel.util.ts` | Artwork/now playing | musicCard | CANVAS-MUSIC | Adaptar a NyxLink; no usar renderer Testify sin migrar contrato | source-inspected; proposed replacement |
| `src/lib/info/helpPages.util.ts` | helpHome/categoryPage | categoryEmoji | B65, D05 | Banner opcional; no cargar siempre | source-inspected; proposed replacement |
| `src/lib/info/helpPages.util.ts` | categoryMenu | 📚 Choose a category | B65 | Placeholder texto; emoji en opciones con ID | source-inspected; proposed replacement |
| `src/lib/info/helpPages.util.ts` | categoryControls | previous/next | B59, B60 | Paginación | source-inspected; proposed replacement |
| `src/lib/info/helpPages.util.ts` | helpLinks | Support server / Source code | C09, C10 | Enlace solo si disponible; revisar logos | source-inspected; proposed replacement |
| `src/lib/appeals/appealPanel.util.ts` | appealPost | Accept and unban / Refuse | T001, A-confirmacion, B23 | T001 pendiente; mantener controles | source-inspected; proposed replacement |
| `src/lib/appeals/appealPanel.util.ts` | appealSettingsPanel | ⚠️ I cannot post there | B24 | Advertencia real | source-inspected; proposed replacement |
| `src/lib/modmail/modmailPanel.util.ts` | writePanel | ✏️ Write to the staff | T002, B52 | T002 pendiente; B52 en escribir | source-inspected; proposed replacement |
| `src/lib/modmail/modmailPanel.util.ts` | openingPost / openedNotice | Close | B14 | Conservar permisos | source-inspected; proposed replacement |
| `src/lib/modmail/modmailPanel.util.ts` | offerPanel | server selector | B57 | Opciones texto, icono opcional | source-inspected; proposed replacement |
| `src/lib/modmail/modmailPanel.util.ts` | modmailSettingsPanel | ⚠️ I cannot work there | B24 | Advertencia | source-inspected; proposed replacement |
| `src/lib/tickets/ticketFlow.util.ts` | ticketControls | close, lock, unlock, claim, members | B14, B26, B13, B57 | Usar strings.ticket; mantener IDs | source-inspected; proposed replacement |
| `src/lib/tickets/ticketFlow.util.ts` | fileTranscript / closeTicket | transcript | B16, A-exportar | Adjunto y permisos; no animar todo | source-inspected; proposed replacement |
| `src/lib/economy/balancePanel.util.ts` | balancePanel | Wallet/Bank/Total | B38, G013 | Saldo visible | source-inspected; proposed replacement |
| `src/lib/economy/balancePanel.util.ts` | Deposit / Withdraw | theme.bank/wallet | G013, B38 | Distinguir etiquetas | source-inspected; proposed replacement |
| `src/lib/economy/balancePanel.util.ts` | Daily | Daily | B39 | Recompensa | source-inspected; proposed replacement |
| `src/lib/economy/balancePanel.util.ts` | Shop / Inventory | 🛒 / 🎒 | G070 | Bolso para inventario; tienda Unicode hasta material inequívoco | source-inspected; proposed replacement |
| `src/lib/economy/balancePanel.util.ts` | Refresh | 🔄 | A-sincronizar | Actualizar | source-inspected; proposed replacement |
| `src/commands/moderation/ban.command.ts` | actionEmbed | theme.emoji.moderation | E109 | Título ban, escudo categoría; no alterar lógica | source-inspected; proposed replacement |
| `src/buttons/antiLink.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-escudo, G017 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/appeal.ts` | Handler de interacciones | file verified; exact action IDs not audited | T001, A-confirmacion, B23 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/appealSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | T001, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/auditLog.ts` | Handler de interacciones | file verified; exact action IDs not audited | B35 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/autoResponder.ts` | Handler de interacciones | file verified; exact action IDs not audited | B45, B44 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/autoRole.ts` | Handler de interacciones | file verified; exact action IDs not audited | B33 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/birthdaySettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | B43, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/balance.ts` | Handler de interacciones | file verified; exact action IDs not audited | B38, G013 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/casino.ts` | Handler de interacciones | file verified; exact action IDs not audited | G041, G042 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/casinoSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | G041, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/counting.ts` | Handler de interacciones | file verified; exact action IDs not audited | T003, G143 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/deleteMyData.ts` | Handler de interacciones | file verified; exact action IDs not audited | B54, B24 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/dmLog.ts` | Handler de interacciones | file verified; exact action IDs not audited | B44, B35 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/errorTriage.ts` | Handler de interacciones | file verified; exact action IDs not audited | B23 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/goodbye.ts` | Handler de interacciones | file verified; exact action IDs not audited | B32, CANVAS-FAREWELL | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/guildList.ts` | Handler de interacciones | file verified; exact action IDs not audited | B57 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/heist.ts` | Handler de interacciones | file verified; exact action IDs not audited | G179, G072 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/help.ts` | Handler de interacciones | file verified; exact action IDs not audited | B65, B59, B60 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/idea.ts` | Handler de interacciones | file verified; exact action IDs not audited | B42, G014, G015 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/ideaSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | B42, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/inventory.ts` | Handler de interacciones | file verified; exact action IDs not audited | G070 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/inviteSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | E054, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/leaderboard.ts` | Handler de interacciones | file verified; exact action IDs not audited | B36 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/levelling.ts` | Handler de interacciones | file verified; exact action IDs not audited | B36, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/messageReport.ts` | Handler de interacciones | file verified; exact action IDs not audited | B19 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/moderationForm.ts` | Handler de interacciones | file verified; exact action IDs not audited | B34, B24 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/modmail.ts` | Handler de interacciones | file verified; exact action IDs not audited | T002, B44, B14 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/modmailSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | T002, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/money.ts` | Handler de interacciones | file verified; exact action IDs not audited | B38, G013 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/music.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-reproduccion, B01, B02, B03, B04, B05, A-mezcla, A-repetir | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/musicAdd.ts` | Handler de interacciones | file verified; exact action IDs not audited | B09 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/notices.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-avisos | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/prefixSetup.ts` | Handler de interacciones | file verified; exact action IDs not audited | G020, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/raid.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-escudo, B24 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/reminder.ts` | Handler de interacciones | file verified; exact action IDs not audited | B43 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/reset.ts` | Handler de interacciones | file verified; exact action IDs not audited | G007, B24 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/roleMenu.ts` | Handler de interacciones | file verified; exact action IDs not audited | B33 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/roleMenuAdmin.ts` | Handler de interacciones | file verified; exact action IDs not audited | B33, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/roulette.ts` | Handler de interacciones | file verified; exact action IDs not audited | G041, G104, G105, G106, G107 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/schedule.ts` | Handler de interacciones | file verified; exact action IDs not audited | B43, G018 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/shop.ts` | Handler de interacciones | file verified; exact action IDs not audited | G070 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/starboardSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/tempVoiceSettings.ts` | Handler de interacciones | file verified; exact action IDs not audited | B55, B56 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/ticket.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-ticket, B13, B14, B16 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/treasure.ts` | Handler de interacciones | file verified; exact action IDs not audited | G049 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/tuning.ts` | Handler de interacciones | file verified; exact action IDs not audited | B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/userInfo.ts` | Handler de interacciones | file verified; exact action IDs not audited | B37 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/verify.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-escudo, A-confirmacion | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/verifySetup.ts` | Handler de interacciones | file verified; exact action IDs not audited | A-escudo, B51 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/voiceStats.ts` | Handler de interacciones | file verified; exact action IDs not audited | B55, B47 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/warnLadder.ts` | Handler de interacciones | file verified; exact action IDs not audited | B24, G002 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/welcome.ts` | Handler de interacciones | file verified; exact action IDs not audited | B31, CANVAS-WELCOME | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/buttons/support.ts` | Handler de interacciones | file verified; exact action IDs not audited | B20 | No cambiar IDs ni lógica; decorar el constructor de vista correspondiente | file-path-verified; candidate mapping |
| `src/menus/addToStarboard.menu.ts` | Context menu | file verified | G014 | Context menu: mantener nombre de comando de Discord; emoji en respuesta, no en nombre arbitrario | file-path-verified; candidate mapping |
| `src/menus/reportMessage.menu.ts` | Context menu | file verified | B19 | Context menu: mantener nombre de comando de Discord; emoji en respuesta, no en nombre arbitrario | file-path-verified; candidate mapping |
| `src/menus/timeOut.menu.ts` | Context menu | file verified | E110 | Context menu: mantener nombre de comando de Discord; emoji en respuesta, no en nombre arbitrario | file-path-verified; candidate mapping |
| `src/menus/warn.menu.ts` | Context menu | file verified | B24, G002 | Context menu: mantener nombre de comando de Discord; emoji en respuesta, no en nombre arbitrario | file-path-verified; candidate mapping |
| `src/events/community/inviteCreate.event.ts` | Event handler | file verified | E054 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/community/inviteDelete.event.ts` | Event handler | file verified | E055 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/community/starboardDelete.event.ts` | Event handler | file verified | B54 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/community/starboardReactionAdd.event.ts` | Event handler | file verified | G014 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/community/starboardReactionRemove.event.ts` | Event handler | file verified | G015 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/community/tempVoice.event.ts` | Event handler | file verified | E071, E072 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/create/guildCreate.event.ts` | Event handler | file verified | B57 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/create/guildDelete.event.ts` | Event handler | file verified | B57 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/create/guildMemberAdd.event.ts` | Event handler | file verified | CANVAS-WELCOME, E001 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/create/guildMemberRemove.event.ts` | Event handler | file verified | CANVAS-FAREWELL, E002 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/banAudit.event.ts` | Event handler | file verified | E109 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/channelCreateAudit.event.ts` | Event handler | file verified | E071 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/channelDeleteAudit.event.ts` | Event handler | file verified | E072 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/messageAudit.event.ts` | Event handler | file verified | E010, E011, E013 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/messageUpdateAudit.event.ts` | Event handler | file verified | E015 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/roleAudit.event.ts` | Event handler | file verified | E090, E092 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/roleDeleteAudit.event.ts` | Event handler | file verified | E091 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/logging/unbanAudit.event.ts` | Event handler | file verified | E113 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/activity.event.ts` | Event handler | file verified | B47 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/afk.event.ts` | Event handler | file verified | G080 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/antiLink.event.ts` | Event handler | file verified | A-escudo, G017 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/autoResponder.event.ts` | Event handler | file verified | B44, B45 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/counting.event.ts` | Event handler | file verified | T003 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/directMessageLog.event.ts` | Event handler | file verified | B35, B44 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/levelling.event.ts` | Event handler | file verified | B36 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/mentionReply.event.ts` | Event handler | file verified | B65 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/modmailDirect.event.ts` | Event handler | file verified | T002, B44 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/modmailReplies.event.ts` | Event handler | file verified | T002, B44 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/sticky.event.ts` | Event handler | file verified | G028 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/treasureDrops.event.ts` | Event handler | file verified | G049 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/ready/primeInvites.event.ts` | Event handler | file verified | E054 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/ready/ready.event.ts` | Event handler | file verified | A-confirmacion | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/ready/scheduleJobs.event.ts` | Event handler | file verified | B43 | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/command/interactionCreate.event.ts` | Event handler | file verified | B23, A-confirmacion | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/command/messageCreate.event.ts` | Event handler | file verified | B23, A-confirmacion | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
| `src/events/message/prefixCommands.event.ts` | Event handler | file verified | B23, A-confirmacion | Decorar solo las salidas públicas reales; no emitir notificación artificial por cada evento | file-path-verified; candidate mapping |
