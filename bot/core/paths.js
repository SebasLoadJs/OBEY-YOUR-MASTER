'use strict'

const path = require('node:path')

const APP_ROOT = path.resolve(__dirname, '../..')

/**
 * Resolves a path strictly relative to the OBEY repository root instead of process.cwd().
 * @param {...string} segments
 * @returns {string}
 */
function fromRoot(...segments) {
  return path.resolve(APP_ROOT, ...segments)
}

/**
 * Resolves a path inside a base root and prevents directory traversal outside it.
 * @param {string} baseDir
 * @param {...string} segments
 * @returns {string}
 */
function resolveSafe(baseDir, ...segments) {
  const root = path.resolve(baseDir)
  const target = path.resolve(root, ...segments)
  const relative = path.relative(root, target)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Unsafe path outside base directory: ${target}`)
  }
  return target
}

module.exports = {
  APP_ROOT,
  fromRoot,
  resolveSafe,
}
