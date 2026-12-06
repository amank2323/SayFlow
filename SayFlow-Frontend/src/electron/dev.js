import { spawn } from 'node:child_process'
import electronPath from 'electron'
import { createServer } from 'vite'

/**
 * Start the Vite dev server and launch Electron pointing at it.
 */
async function startDev() {
  const server = await createServer()
  await server.listen()
  server.printUrls()

  const devUrl = server.resolvedUrls?.local?.[0] ?? 'http://localhost:5173'
  const env = {
    ...process.env,
    VITE_DEV_SERVER_URL: devUrl,
  }
  delete env.ELECTRON_RUN_AS_NODE

  const electronChild = spawn(electronPath, ['.'], {
    stdio: 'inherit',
    env,
  })

  let shuttingDown = false
  const shutdown = async (exitCode = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    if (!electronChild.killed) {
      electronChild.kill()
    }
    await server.close()
    process.exit(exitCode)
  }

  electronChild.on('close', (code) => {
    shutdown(code ?? 0)
  })

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))
}

startDev().catch((err) => {
  console.error('Failed to start Electron dev environment:', err)
  process.exit(1)
})
