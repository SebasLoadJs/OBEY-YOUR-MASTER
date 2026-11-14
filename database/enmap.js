/**
 * EnmapLike — in-memory store compatible con la API de Enmap
 * Importar donde se necesite: const EnmapLike = require('./enmap')
 */

function getPath(obj, path) {
  if (!path || typeof path !== 'string') return obj
  return path.split('.').reduce((o, k) => (o != null && typeof o === 'object' ? o[k] : undefined), obj)
}
function setPath(obj, path, value) {
  if (!path || typeof path !== 'string') return value
  const keys = path.split('.')
  const last = keys.pop()
  let cur = obj
  for (const k of keys) { if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k] }
  cur[last] = value
  return obj
}

class EnmapLike {
  constructor() { this._data = new Map() }

  ensure(key, def, path) {
    key = String(key)
    if (!this._data.has(key)) {
      this._data.set(key, typeof def === 'object' && def !== null ? JSON.parse(JSON.stringify(def)) : def)
    }
    const val = this._data.get(key)
    if (path && getPath(val, path) === undefined) setPath(val, path, def)
    return this._data.get(key)
  }

  get(key, path) {
    const val = this._data.get(String(key))
    if (val === undefined) return null
    if (path) return getPath(val, path) ?? null
    return val
  }

  set(key, value, path) {
    key = String(key)
    if (path) { this.ensure(key, {}); setPath(this._data.get(key), path, value) }
    else this._data.set(key, value)
    return this
  }

  has(key, path) {
    key = String(key)
    if (!this._data.has(key)) return false
    if (path) return getPath(this._data.get(key), path) !== undefined
    return true
  }

  delete(key) { this._data.delete(String(key)) }

  remove(key, val, path) {
    key = String(key)
    const obj = this._data.get(key)
    if (!obj) return
    const arr = path ? getPath(obj, path) : obj
    if (!Array.isArray(arr)) return
    const fn = typeof val === 'function' ? val : v => v === val
    const filtered = arr.filter(v => !fn(v))
    if (path) setPath(obj, path, filtered)
    else this._data.set(key, filtered)
  }

  math(key, op, path, value) {
    key = String(key)
    this.ensure(key, {})
    const obj = this._data.get(key)
    const n = getPath(obj, path) || 0
    setPath(obj, path, op === 'add' ? n + value : op === 'subtract' ? Math.max(0, n - value) : n)
  }

  inc(key, path) { this.math(String(key), 'add', path, 1) }

  find(fn) {
    for (const v of this._data.values()) { try { if (fn(v)) return v } catch {} }
    return null
  }

  findKey(fn) {
    for (const [k, v] of this._data) { try { if (fn(v)) return k } catch {} }
    return null
  }

  filter(fn) {
    const keys = []
    for (const [k, v] of this._data) { try { if (fn(v)) keys.push(k) } catch {} }
    return { _keys: keys, keyArray() { return this._keys } }
  }

  keyArray() { return [...this._data.keys()] }
  entries()  { return this._data.entries() }
  forEach(fn) { this._data.forEach(fn) }
  each(fn)    { this._data.forEach(fn) }
  get size()  { return this._data.size }
}

function createSettingsView(store, root, { transientKeys = false } = {}) {
  if (!['antinuke', 'epicgames'].includes(root)) throw new Error('invalid_settings_view')
  const transient = new EnmapLike()
  const temporary = key => transientKeys && !/^\d{17,20}$/.test(String(key))
  const pathFor = path => path ? `${root}.${path}` : root
  const view = {
    get(key, path) { return temporary(key) ? transient.get(key, path) : store.get(key, pathFor(path)) },
    ensure(key, defaults, path) {
      if (temporary(key)) return transient.ensure(key, defaults, path)
      store.ensure(key, {})
      if (path || !view.get(key)) store.ensure(key, defaults, pathFor(path))
      else if (defaults && typeof defaults === 'object') for (const [name, value] of Object.entries(defaults)) store.ensure(key, value, `${root}.${name}`)
      return view.get(key)
    },
    set(key, value, path) { if (temporary(key)) transient.set(key, value, path); else store.set(key, value, pathFor(path)); return view },
    push(key, value, path) {
      if (temporary(key)) {
        const previous = transient.get(key, path) || []
        if (!Array.isArray(previous)) throw new Error('invalid_counter')
        transient.set(key, [...previous, value], path)
      } else store.push(key, value, pathFor(path))
      return view
    },
    find(predicate) { for (const doc of store.array()) if (doc[root] && predicate(doc[root])) return doc[root]; return transient.find(predicate) },
  }
  return view
}

EnmapLike.createSettingsView = createSettingsView

module.exports = EnmapLike
