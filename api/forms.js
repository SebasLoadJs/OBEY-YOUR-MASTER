const { replaceDjRoles } = require('../services/config/dj')
const { saveMusicDefaults } = require('../services/config/music')

const wantsJsonResponse = req => Boolean(req.is('application/json') || req.get?.('accept')?.includes('application/json'))

async function saveDjRoleForm(client, req, res, guild) {
  const body = req.body || {}
  if (Object.keys(body).some(key => !['_intent', 'djRoles', 'djRolesRevision', '_csrf'].includes(key)))
    return res.status(400).json({ error: 'invalid_setup' })
  const roles = body.djRoles === undefined ? [] : typeof body.djRoles === 'string' ? [body.djRoles] : body.djRoles
  try {
    const saved = await replaceDjRoles(client, { guildId: guild.id, actorId: req.session.user.id, transport: 'web' }, roles, body.djRolesRevision)
    if (wantsJsonResponse(req)) return res.json({ ok: true, djroles: saved.values.roles, djRolesRevision: saved.revision })
    return res.redirect(303, `/panel/?server=${guild.id}&view=music&djRolesSaved=1`)
  } catch (error) {
    const codes = { invalid_setup: 400, invalid_dj_role: 400, setup_denied: 403, setup_conflict: 409, setup_unavailable: 503, setup_storage: 503 }
    const code = Object.hasOwn(codes, error.code) ? error.code : 'setup_storage'
    return res.status(codes[code]).json({
      error: code,
      message: code === 'setup_conflict'
        ? 'Los roles DJ cambiaron. Actualiza la página y revisa la selección antes de guardar.'
        : 'No se pudo guardar la selección de roles DJ. Revisa tus permisos y vuelve a abrir la configuración.',
    })
  }
}

async function saveMusicDefaultForm(client, req, res, guild) {
  const body = req.body || {}
  const rawVolume = typeof body.defaultVolume === 'number' && Number.isInteger(body.defaultVolume)
    ? String(body.defaultVolume)
    : body.defaultVolume
  const autoplayValid = body.autoplay === undefined || body.autoplay === 'on' || typeof body.autoplay === 'boolean'
  if (Object.keys(body).some(key => !['_intent', 'defaultVolume', 'autoplay', 'defaultEqualizer', 'musicDefaultsRevision', '_csrf'].includes(key)) ||
      typeof rawVolume !== 'string' || !/^\d{1,3}$/.test(rawVolume) || !autoplayValid)
    return res.status(400).json({ error: 'invalid_setup' })
  try {
    const saved = await saveMusicDefaults(client, { guildId: guild.id, actorId: req.session.user.id, transport: 'web' },
      { volume: Number(rawVolume), autoplay: body.autoplay === 'on' || body.autoplay === true, ...(Object.hasOwn(body, 'defaultEqualizer') ? { equalizer: body.defaultEqualizer } : {}) }, body.musicDefaultsRevision)
    if (wantsJsonResponse(req)) {
      return res.json({
        ok: true,
        defaultVolume: saved.values.volume,
        autoplay: saved.values.autoplay,
        defaultEqualizer: saved.values.equalizer,
        musicDefaultsRevision: saved.revision,
      })
    }
    return res.redirect(303, `/panel/?server=${guild.id}&view=music&musicDefaultsSaved=1`)
  } catch (error) {
    const codes = { invalid_setup: 400, setup_denied: 403, setup_conflict: 409, setup_unavailable: 503, setup_storage: 503 }
    const code = Object.hasOwn(codes, error.code) ? error.code : 'setup_storage'
    return res.status(codes[code]).json({
      error: code,
      message: code === 'setup_conflict'
        ? 'Los ajustes de música cambiaron. Actualiza la página y revísalos antes de guardar.'
        : 'No se pudo guardar. Revisa tus permisos y vuelve a abrir la configuración de música.',
    })
  }
}

module.exports = { saveDjRoleForm, saveMusicDefaultForm }
