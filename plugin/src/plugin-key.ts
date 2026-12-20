import { basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Igual ao "id" de orca-plugin.json.
const PLUGIN_ID = 'voice'
// Publicador que o Orca dá a um plugin carregado direto da pasta.
const DEV_PUBLISHER = 'local'
// Plugin instalado fica em <plugins>/<publicador>.<id>/<hash do conteúdo>/.
const INSTALL_HASH = /^[0-9a-f]{64}$/

/** Chave "<publicador>.<id>" pela qual o Orca conhece este plugin, lida do lugar onde ele roda.
 *  A API de plugins não informa a chave. `workerUrl` é o import.meta.url de src/worker.ts. */
export function pluginKey(workerUrl: string): string {
  const root = dirname(dirname(fileURLToPath(workerUrl)))
  const installed = basename(dirname(root))
  const isInstall = INSTALL_HASH.test(basename(root)) && installed.endsWith(`.${PLUGIN_ID}`)
  return isInstall ? installed : `${DEV_PUBLISHER}.${PLUGIN_ID}`
}
