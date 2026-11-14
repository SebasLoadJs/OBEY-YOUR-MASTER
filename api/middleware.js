'use strict'
const crypto = require('node:crypto')
const { createLogger } = require('../services/logger')

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  next()
}

function noStore(req, res, next) {
  res.set('Cache-Control', 'private, no-store')
  next()
}

function createRequestLogger(baseLogger = createLogger()) {
  return function requestLogger(req, res, next) {
    const requestId = req.headers['x-request-id'] || crypto.randomUUID().slice(0, 8)
    const start = process.hrtime.bigint()

    req.requestId = String(requestId)
    req.log = baseLogger.child({
      tag: 'API',
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl || req.url,
    })

    if (typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', req.requestId)
    }

    if (typeof res.on === 'function') {
      res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'
        req.log[level](`${req.method} ${req.originalUrl || req.url} -> ${res.statusCode}`, {
          statusCode: res.statusCode,
          durationMs: Math.round(durationMs * 100) / 100,
        })
      })
    }

    next()
  }
}

function errorHandler(err, req, res, _next) {
  const status = Number(err?.statusCode || err?.status) || 500
  const code = err?.code || 'internal_error'

  if (req?.log?.error) {
    req.log.error(err?.message || 'Unhandled API error', { status, code, err })
  }

  if (res.headersSent) return
  res.status(status).json({
    error: code,
    message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : err?.message || 'Internal server error',
    requestId: req?.requestId || null,
  })
}

module.exports = { securityHeaders, noStore, createRequestLogger, errorHandler }
