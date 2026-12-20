// Transforma a resposta do agente (Markdown) em texto que faz sentido ouvir.

type SessionEntry = {
  type?: string
  uuid?: string
  isSidechain?: boolean
  message?: { content?: unknown }
}

export type Reply = { id: string; text: string }

/** Último texto do agente principal em um arquivo de sessão do Claude Code (.jsonl). */
export function lastAssistantReply(jsonl: string): Reply | null {
  const lines = jsonl.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"assistant"')) continue
    let entry: SessionEntry
    try {
      entry = JSON.parse(lines[i])
    } catch {
      continue
    }
    if (entry.type !== 'assistant' || entry.isSidechain || !entry.uuid) continue
    const content = entry.message?.content
    if (!Array.isArray(content)) continue
    const text = content
      .filter((block) => block?.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text)
      .join('\n')
      .trim()
    if (text) return { id: entry.uuid, text }
  }
  return null
}

/** Tira o que não se lê em voz alta: blocos de código, tabelas, links, marcações. */
export function markdownToSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, '\n')
    .split('\n')
    .filter((line) => !/^\s*\|/.test(line) && !/^\s*([-*_]\s*){3,}$/.test(line))
    .map((line) =>
      line
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\b(?:https?|file):\/\/\S+/g, '')
        .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.)\s+/, '')
        .replace(/[*_`~]/g, '')
        .trim()
    )
    .filter((line) => line && /[\p{L}\p{N}]/u.test(line))
    .map((line) => (/[.!?:;,]$/.test(line) ? line : `${line}.`))
    .join('\n')
}

type AgentState = 'working' | 'blocked' | 'waiting' | 'done'

/**
 * Estado do agente principal de um painel. O evento traz o estado do painel em `state` e, quando
 * há subagentes, o do agente principal em `mainAgent`: é este que diz se a resposta terminou.
 */
export function mainAgentState(event: { state: AgentState; mainAgent?: { state: AgentState } }): AgentState {
  return event.mainAgent?.state ?? event.state
}
