const { escapeMarkdown } = require('discord.js')

function membershipDefaults(root) {
  return {
    ...(root === 'leave'
      ? { channel: 'nochannel', msg: '{user} left this Server' }
      : { roles: [], captcha: false, secondchannel: 'nochannel', secondmsg: ':wave: {user} **Welcome to our Server!** :v:' }),
    image: true, custom: 'no', background: 'transparent', frame: true, framecolor: 'white', pb: true, invite: true, discriminator: true, membercount: true, servername: true,
    dm: root === 'leave', imagedm: root === 'leave', customdm: 'no', backgrounddm: 'transparent', framedm: true, framecolordm: 'white', pbdm: true, invitedm: true, discriminatordm: true, membercountdm: true, servernamedm: true,
    dm_msg: root === 'leave' ? '{user} left this Server' : '{user} Welcome to this Server',
  }
}

function membershipTitle(client, locale, kind, member, key) {
  const username = escapeMarkdown(String(member.user.tag || member.user.username || 'Miembro'))
  const guild = escapeMarkdown(String(member.guild.name || 'Tu comunidad'))
  const fallback = locale === 'en' ? `${kind === 'welcome' ? 'Welcome' : 'Goodbye'}, ${username}` : `${kind === 'welcome' ? 'Bienvenido' : 'Hasta pronto'}, ${username}`
  const template = client.la?.[locale]?.handlers?.[`${kind}js`]?.[kind]?.[key]
  if (typeof template !== 'string') return fallback.slice(0, 256)
  const values = {
    'member.user.tag': username, 'member.user.username': username, 'member.guild.name': guild,
    'Miembro.Usuario.tag': username, 'Miembro.Usuario.username': username, 'Miembro.guild.name': guild,
  }
  let valid = true
  const title = template.replace(/^`([\s\S]*)`$/, '$1').replace(/\$\{([^}]+)\}/g, (match, expression) => {
    if (!Object.hasOwn(values, expression)) { valid = false; return '' }
    return values[expression]
  })
  return (valid && title.trim() ? title : fallback).slice(0, 256).replace(/[\uD800-\uDBFF]$/, '')
}

module.exports = { membershipDefaults, membershipTitle }
