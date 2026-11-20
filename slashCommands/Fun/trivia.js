'use strict'

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js')
const { ensure_economy_user, nFormatter } = require('../../bot/runtime/functions')
const { statusEmbed, highlight, badge } = require('../../services/presentation/discordUi')

const QUESTIONS = [
  {
    category: 'Música',
    question: '¿Qué artista lanzó el álbum **"Un Verano Sin Ti"** en 2022?',
    options: ['Bad Bunny', 'J Balvin', 'Rauw Alejandro', 'Feid'],
    answer: 0,
  },
  {
    category: 'Música',
    question: '¿Cuál de estas plataformas provee **letras sincronizadas LRC** abiertas?',
    options: ['LRCLIB', 'SoundCloud API', 'FFmpeg', 'Lavalink'],
    answer: 0,
  },
  {
    category: 'Gaming',
    question: '¿Qué estudio desarrolló **Hollow Knight**?',
    options: ['Team Cherry', 'Supergiant Games', 'Celeste Team', 'Moon Studios'],
    answer: 0,
  },
  {
    category: 'Cultura Pop',
    question: '¿Cómo se llama la canción de **Linkin Park** que supera los 2 mil millones de reproducciones?',
    options: ['In the End', 'Crawling', 'Papercut', 'One Step Closer'],
    answer: 0,
  },
  {
    category: 'Música',
    question: '¿Qué protocolo usa **Lavalink v4** para enviar audio a canales de voz de Discord?',
    options: ['Opus / UDP', 'RTMP', 'HLS', 'MIDI'],
    answer: 0,
  },
]

const REWARD = 150

function shuffleOptions(item) {
  const tagged = item.options.map((text, idx) => ({ text, correct: idx === item.answer }))
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[tagged[i], tagged[j]] = [tagged[j], tagged[i]]
  }
  return tagged
}

module.exports = {
  name: 'trivia',
  description: 'Responde una trivia rápida de música y cultura pop para ganar monedas',
  options: [],
  run: async (client, interaction) => {
    const item = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]
    const choices = shuffleOptions(item)
    const deadline = Math.floor((Date.now() + 20_000) / 1000)

    const buildButtons = (disabled = false, pickedIndex = -1) =>
      new ActionRowBuilder().addComponents(
        choices.map((c, idx) => {
          let style = ButtonStyle.Secondary
          if (disabled) {
            if (c.correct) style = ButtonStyle.Success
            else if (idx === pickedIndex) style = ButtonStyle.Danger
          }
          return new ButtonBuilder()
            .setCustomId(`trv_${idx}`)
            .setLabel(`${['A', 'B', 'C', 'D'][idx]}. ${c.text}`.slice(0, 80))
            .setStyle(style)
            .setDisabled(disabled)
        })
      )

    const msg = await interaction.reply({
      embeds: [
        statusEmbed({
          title: `Trivia · ${item.category}`,
          tone: 'brand',
          description: [
            `${badge('20 segundos')} ${badge(`+${REWARD} monedas`)}`,
            '',
            `### ${item.question}`,
            '',
            highlight('Termina', `<t:${deadline}:R>`, { code: false }),
          ].join('\n'),
        }),
      ],
      components: [buildButtons(false)],
      fetchReply: true,
    })

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 20_000,
      max: 1,
      filter: (i) => i.user.id === interaction.user.id,
    })

    collector.on('collect', async (btn) => {
      const picked = Number(btn.customId.replace('trv_', ''))
      const win = Boolean(choices[picked]?.correct)
      const correctText = choices.find((c) => c.correct)?.text || '—'

      let rewardLine = '**Modo práctica** (economía desactivada en este servidor).'
      if (win && client.settings?.get(interaction.guild.id, 'ECONOMY') && client.economy) {
        ensure_economy_user(client, interaction.guild.id, interaction.user.id)
        client.economy.math(`${interaction.guild.id}-${interaction.user.id}`, '+', REWARD, 'balance')
        const bal = client.economy.get(`${interaction.guild.id}-${interaction.user.id}`, 'balance')
        rewardLine = `Ganaste **+${nFormatter(REWARD)}** monedas · Balance: **${nFormatter(bal)}**`
      } else if (!win) {
        rewardLine = `La respuesta correcta era **${correctText}**.`
      }

      await btn.update({
        embeds: [
          statusEmbed({
            title: win ? '✅ ¡Respuesta correcta!' : '❌ Respuesta incorrecta',
            tone: win ? 'success' : 'danger',
            description: [
              `### ${item.question}`,
              '',
              rewardLine,
            ].join('\n'),
          }),
        ],
        components: [buildButtons(true, picked)],
      })
    })

    collector.on('end', async (collected, reason) => {
      if (collected.size === 0 && reason === 'time') {
        const correctText = choices.find((c) => c.correct)?.text || '—'
        try {
          await interaction.editReply({
            embeds: [
              statusEmbed({
                title: '⏱️ Tiempo agotado',
                tone: 'warning',
                description: `Nadie respondió a tiempo. La respuesta correcta era **${correctText}**.`,
              }),
            ],
            components: [buildButtons(true)],
          })
        } catch {}
      }
    })
  },
}
