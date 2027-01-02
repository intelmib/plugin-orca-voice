// Conversas pelo ID: reconhece o ID copiado do Orca e lê a última resposta pela CLI do Orca, que
// atende qualquer agente. A API de plugins não entrega o texto das conversas.
import { execFile } from 'node:child_process'

const ORCA_ID_PREFIX = 'orca_session_id:'
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
// Máximo que `orca agent read` aceita; a resposta pode vir antes de muitas chamadas de ferramenta.
const READ_LIMIT = 100
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024

type Entry = { kind: string; role?: string; text?: string }
type CliAnswer<T> = { ok: true; result: T } | { ok: false; error: { code: string; message: string } }
export type OrcaReply = { orcaSessionId: string; agent: string; text: string }
/** `worktreeId` é `<projeto>::<pasta>`, diferente do id que `workspace.list` dá ao mesmo workspace. */
export type OrcaPlace = { worktreeId: string | null; title: string | null }

/**
 * ID de conversa no texto copiado, ou `null`. Sem o prefixo do Orca só vale um UUID: qualquer outra
 * coisa copiada (uma senha, por exemplo) não pode ir parar nos argumentos de um comando.
 */
export function parseSessionId(copied: string): string | null {
  const text = copied.trim()
  if (text.startsWith(ORCA_ID_PREFIX)) {
    const id = text.slice(ORCA_ID_PREFIX.length).trim()
    return /^\w[\w-]*$/.test(id) ? id : null
  }
  return UUID.test(text) ? text : null
}

/** Último texto do agente nas entradas de `orca agent read`. */
export function lastReplyText(entries: Entry[]): string | null {
  return entries.filter((entry) => entry.kind === 'message' && entry.role === 'assistant' && entry.text?.trim()).at(-1)?.text?.trim() ?? null
}

/** ID do Orca que a CLI indica quando recebe o ID que o próprio agente (Codex, por exemplo) dá à conversa. */
export function orcaIdFromError(message: string): string | null {
  return /orca_session_id:([\w-]+)/.exec(message)?.[1] ?? null
}

function runAgent<T>(cli: string, args: string[]): Promise<CliAnswer<T>> {
  return new Promise((resolve, reject) => {
    execFile(cli, ['agent', ...args, '--json'], { maxBuffer: MAX_OUTPUT_BYTES }, (error, stdout) => {
      // Em erro a CLI sai com 1, mas explica o motivo no JSON.
      try {
        resolve(JSON.parse(stdout))
      } catch {
        reject(error ?? new Error(`${cli} agent: resposta inesperada`))
      }
    })
  })
}

/** Última resposta da conversa; `null` se o Orca não conhece o ID ou se ela ainda não tem resposta. */
export async function readOrcaReply(cli: string, id: string): Promise<OrcaReply | null> {
  const read = (target: string) =>
    runAgent<{ orcaSessionId: string; agent: string; entries: Entry[] }>(cli, ['read', target, '--limit', String(READ_LIMIT)])
  let answer = await read(id)
  if (!answer.ok && answer.error.code === 'agent_provider_id') {
    const orcaId = orcaIdFromError(answer.error.message)
    if (orcaId) answer = await read(orcaId)
  }
  if (!answer.ok) {
    if (answer.error.code === 'agent_unknown') return null
    throw new Error(answer.error.message)
  }
  const { orcaSessionId, agent, entries } = answer.result
  const text = lastReplyText(entries)
  return text ? { orcaSessionId, agent, text } : null
}

/** Onde a conversa está aberta; vazio se estiver fechada. */
export async function findOrcaPlace(cli: string, orcaSessionId: string): Promise<OrcaPlace> {
  const answer = await runAgent<{ places: { worktreeId?: string; title?: string }[] }>(cli, ['show', orcaSessionId])
  const place = answer.ok ? answer.result.places[0] : undefined
  return { worktreeId: place?.worktreeId ?? null, title: place?.title ?? null }
}
