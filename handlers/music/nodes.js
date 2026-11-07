function createNodePool(entries, { preferenceFor = () => 'auto', now = Date.now, defaultNodeId = 'auto' } = {}) {
  const registry = new Map(entries.map(entry => [entry.id, entry]))
  if (defaultNodeId !== 'auto' && (!registry.get(defaultNodeId)?.enabled || registry.get(defaultNodeId)?.visibility !== 'public')) throw new Error('invalid_default_node')
  const cooldowns = new Map(), pins = new Map(), information = new Map(), inspections = new Map()
  let manager, disposed = false
  const publicId = id => registry.get(id)?.visibility === 'public' ? id : 'auto'
  function available(name) {
    return registry.get(name)?.enabled && manager?.nodes.nodes.get(name)?.connected && Boolean(manager.nodes.nodes.get(name)?.sessionId) && (cooldowns.get(name) || 0) <= now()
  }
  function candidates(guildId, { preference = preferenceFor(guildId), exclude = [] } = {}) {
    const preferred = pins.get(guildId) || (preference === 'auto' ? defaultNodeId : preference)
    return [...(manager?.nodes.nodes.values() || [])].map(require('./node-view').nodeView).filter(node => available(node.name) && !exclude.includes(node.name))
      .sort((a, b) => Number(b.name === preferred) - Number(a.name === preferred) ||
        Number(registry.get(a.name).visibility !== 'private') - Number(registry.get(b.name).visibility !== 'private') ||
        registry.get(a.name).priority - registry.get(b.name).priority || (a.penalties || 0) - (b.penalties || 0))
  }
  async function readInfo(name) {
    const node = manager?.nodes.nodes.get(name)
    if (!node?.rest) return
    const sessionId = node.sessionId
    const inspection = {}
    inspections.set(name, inspection)
    try {
      const info = node.info || await node.rest.getInfo()
      if (!disposed && inspections.get(name) === inspection && manager.nodes.nodes.get(name) === node && node.sessionId === sessionId && info && Array.isArray(info.sourceManagers)) information.set(name, { node, sessionId, info })
    } catch { /* A provider can connect while optional capability inspection is unavailable. */ }
  }
  function currentInfo(name) {
    const saved = information.get(name), node = manager?.nodes.nodes.get(name)
    return saved?.node === node && saved?.sessionId === node?.sessionId ? saved?.info : undefined
  }
  function onReady(node) { cooldowns.delete(node.identifier); information.delete(node.identifier); readInfo(node.identifier) }
  function view(guildId) {
    const active = require('./node-view').nodeView(manager?.players.get(guildId)?.node) || candidates(guildId)[0]
    return { preferenceId: publicId(preferenceFor(guildId)), currentId: publicId(active?.name), nodes: entries.filter(entry => entry.visibility === 'public').map(entry => {
      const node = manager?.nodes.nodes.get(entry.id)
      return { id: entry.id, label: entry.label, status: !entry.enabled ? 'disabled' : available(entry.id) ? 'online' : node && !node.destroyed ? 'connecting' : 'offline',
        version: currentInfo(entry.id)?.version?.semver || null }
    }) }
  }
  function validateSelection(id) {
    if (id === 'auto') return id
    const entry = registry.get(id)
    if (!entry || entry.visibility !== 'public' || !entry.enabled) throw new Error('node_not_available')
    if (!available(id)) throw new Error('node_unavailable')
    return id
  }
  function pluginState(name, plugin) {
    const plugins = currentInfo(name)?.plugins
    if (!Array.isArray(plugins)) return 'unknown'
    return plugins.some(value => typeof value?.name === 'string' &&
      value.name.toLowerCase().includes(String(plugin).toLowerCase())) ? 'supported' : 'unsupported'
  }
  function sourceState(name, source) {
    const sources = currentInfo(name)?.sourceManagers
    if (!Array.isArray(sources) || !sources.every(value => typeof value === 'string')) return 'unknown'
    const aliases = source === 'ytmusic' ? ['youtube', 'youtubemusic', 'ytmusic', 'ytdlp'] : source === 'youtube' ? ['youtube', 'ytdlp'] : [source]
    return sources.some(value => aliases.includes(value.toLowerCase())) ? 'supported' : 'unsupported'
  }
  return {
    attach(value) { manager = value; manager.on('nodeReady', onReady); for (const name of manager.nodes.nodes.keys()) readInfo(name) },
    candidates, choose: (guildId, options) => candidates(guildId, options)[0], view, validateSelection,
    pin(guildId, name) { if (!registry.has(name)) throw new Error('node_not_available'); pins.set(guildId, name) },
    unpin: guildId => pins.delete(guildId),
    fail: name => cooldowns.set(name, now() + 30000), recover: name => cooldowns.delete(name),
    pluginState, sourceState,
    supportsPlugin: (name, plugin) => pluginState(name, plugin) === 'supported',
    dispose() { disposed = true; manager?.off('nodeReady', onReady); pins.clear(); cooldowns.clear(); information.clear(); inspections.clear() },
  }
}
module.exports = { createNodePool }
