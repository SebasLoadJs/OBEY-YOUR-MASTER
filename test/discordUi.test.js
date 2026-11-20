'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { ButtonStyle } = require('discord.js')
const {
  statusEmbed,
  webLinkRow,
  confirmRow,
  highlight,
  badge,
  actionSummary,
  TONE_COLORS,
} = require('../services/presentation/discordUi')

test('statusEmbed builds sanitized embed with expected tone color and fields', () => {
  const embed = statusEmbed({
    title: 'Cola actualizada',
    description: 'Se añadieron 3 pistas.',
    tone: 'success',
    fields: [{ name: 'Canal', value: 'general', inline: true }],
  })
  const data = embed.toJSON()
  assert.equal(data.color, TONE_COLORS.success)
  assert.equal(data.title, 'Cola actualizada')
  assert.equal(data.description, 'Se añadieron 3 pistas.')
  assert.equal(data.fields.length, 1)
  assert.equal(data.fields[0].inline, true)
})

test('webLinkRow returns null without public URL and Link button when configured', () => {
  const prevWeb = process.env.WEB_URL
  const prevPub = process.env.PUBLIC_URL
  delete process.env.WEB_URL
  delete process.env.PUBLIC_URL
  assert.equal(webLinkRow('Abrir', '/panel'), null)

  process.env.WEB_URL = 'https://obey.example.com/'
  const row = webLinkRow('Abrir Estudio', '/panel?view=music')
  const json = row.toJSON()
  assert.equal(json.components[0].style, ButtonStyle.Link)
  assert.equal(json.components[0].url, 'https://obey.example.com/panel?view=music')

  if (prevWeb !== undefined) process.env.WEB_URL = prevWeb
  else delete process.env.WEB_URL
  if (prevPub !== undefined) process.env.PUBLIC_URL = prevPub
  else delete process.env.PUBLIC_URL
})

test('confirmRow builds confirm and cancel buttons with expected styles', () => {
  const row = confirmRow({ confirmId: 'q_clear_ok', cancelId: 'q_clear_no' }).toJSON()
  assert.equal(row.components.length, 2)
  assert.equal(row.components[0].custom_id, 'q_clear_ok')
  assert.equal(row.components[0].style, ButtonStyle.Danger)
  assert.equal(row.components[1].custom_id, 'q_clear_no')
  assert.equal(row.components[1].style, ButtonStyle.Secondary)
})

test('highlight, badge, and actionSummary format bold hierarchy consistently', () => {
  assert.equal(highlight('Pistas', 12), '**Pistas:** `12`')
  assert.equal(badge('Listo'), '`[ LISTO ]`')

  const embed = actionSummary({
    title: 'Cola limpiada',
    actor: '<@123>',
    reason: 'Limpieza manual',
    tone: 'warning',
  }).toJSON()

  assert.equal(embed.title, 'Cola limpiada')
  assert.equal(embed.color, TONE_COLORS.warning)
  assert.match(embed.description, /\*\*Ejecutado por:\*\* <@123>/)
  assert.match(embed.description, /\*\*Motivo:\*\* Limpieza manual/)
  assert.match(embed.description, /\*\*Momento:\*\* <t:\d+:R>/)
})
