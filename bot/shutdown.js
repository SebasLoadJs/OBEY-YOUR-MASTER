'use strict'

/**
 * Creates a deterministic, deadline-bounded graceful shutdown handler.
 */
function createShutdown({
  client,
  mongoose,
  stopSetupOperations = async () => {},
  processApi = process,
  timeoutMs = 20000,
}) {
  let pending = null
  let requestedCode = 0

  return function shutdown(exitCode = 0) {
    requestedCode = Math.max(requestedCode, exitCode)
    if (pending) return pending

    client._shuttingDown = true
    const log = client.logger || {
      error: (tag, msg) => console.error(`[${tag}] ${msg}`),
    }

    pending = (async () => {
      let failed = false
      const timer = setTimeout(() => {
        log.error('Shutdown', 'Deadline exceeded, forcing exit')
        processApi.exit(1)
      }, timeoutMs)
      timer.unref?.()

      const steps = [
        ['nodes', () => client.stopNodes?.()],
        ['assets', () => client.stopAssets?.()],
        ['db-init', () => client.stopDatabaseInitialization?.()],
        ['presence', () => client.stopBotStatus?.()],
        ['cards', () => client.stopCards?.()],
        ['jobs', () => client.stopJobs?.()],
        ['owner-notices', () => client.stopOwnerNotifications?.()],
        ['logs', () => client.stopLogs?.()],
        ['configuration', () => client.stopWelcomeConfiguration?.()],
        ['setup-operations', () => stopSetupOperations(client)],
        ['sessions', () => client.music?.flushSessions?.()],
        ['database', () => client.flushDatabase?.()],
        ['voice', () => client.nyxlink?.shutdown?.()],
        ['gateway', () => client.destroy?.()],
        ['mongo', () => mongoose?.disconnect?.()],
      ]

      for (const [name, execute] of steps) {
        try {
          await execute()
        } catch {
          failed = true
          log.error('Shutdown', `Step failed: ${name}`)
        }
      }

      clearTimeout(timer)
      const code = failed ? 1 : requestedCode
      processApi.exit(code)
      return { exitCode: code, failed }
    })()

    return pending
  }
}

module.exports = { createShutdown }
