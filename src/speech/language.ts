// Usado pelo painel e pelo worker: não importa nada do Node.

// O catálogo usa `no` para o norueguês; a interface informa `nb` ou `nn`.
const LANGUAGE_ALIASES: Record<string, string> = { nb: 'no', nn: 'no' }

/** Idioma de um código BCP-47 (`pt-BR`) ou do nome de uma voz (`pt_BR-faber-medium`). */
export function languageOf(code: string): string {
  const language = code.toLowerCase().split(/[-_]/)[0]
  return LANGUAGE_ALIASES[language] ?? language
}

// No Kokoro, a primeira letra da voz diz o idioma (`pf_dora` é português).
const KOKORO_LANGUAGES: Record<string, string> = { a: 'en', b: 'en', e: 'es', f: 'fr', h: 'hi', i: 'it', j: 'ja', p: 'pt', z: 'zh' }

/** Idioma de uma voz do script próprio, pelo motor e pelo arquivo; `null` quando o nome não diz. */
export const voiceLanguage = (engine: string, file: string): string | null =>
  engine === 'kokoro' ? (KOKORO_LANGUAGES[file[0]] ?? null) : languageOf(file)
