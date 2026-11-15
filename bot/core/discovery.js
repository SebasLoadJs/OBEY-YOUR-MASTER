'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { fromRoot, resolveSafe } = require('./paths')

/**
 * Discovers `.js` modules deterministically (sorted alphabetically) inside a directory
 * resolved relative to APP_ROOT rather than process.cwd(). Never throws on a broken file:
 * records isolated diagnostics so healthy modules keep loading.
 *
 * @param {string} relativeDir
 * @param {{ logger?: { warn?: Function, error?: Function }, recursive?: boolean, filter?: (filePath: string) => boolean }} [options]
 */
function discoverModules(relativeDir, options = {}) {
  const logger = options.logger || null
  const recursive = Boolean(options.recursive)
  const filter = options.filter || null
  const baseDir = resolveSafe(fromRoot('.'), relativeDir)

  /** @type {Array<{ filePath: string, relativePath: string, exported: unknown }>} */
  const loaded = []
  /** @type {Array<{ filePath: string, message: string }>} */
  const errors = []

  if (!fs.existsSync(baseDir)) {
    return { baseDir, loaded, errors }
  }

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (recursive) walk(full)
        continue
      }
      if (!entry.isFile() || !entry.name.endsWith('.js')) continue
      if (filter && !filter(full)) continue
      try {
        const exported = require(full)
        loaded.push({
          filePath: full,
          relativePath: path.relative(fromRoot('.'), full).replace(/\\/g, '/'),
          exported,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        errors.push({ filePath: full, message })
        logger?.error?.('Discovery', `Failed loading ${path.relative(baseDir, full)}: ${message}`)
      }
    }
  }

  walk(baseDir)
  return { baseDir, loaded, errors }
}

module.exports = { discoverModules }
