// Catálogos de idioma do plugin. Inglês é o padrão; português vale para qualquer variante de "pt".
import { en, type Messages } from './en'
import { ptBR } from './pt-BR'

export type { Messages }
export const DEFAULT_LOCALE = 'en'
export const CATALOGS: Record<string, Messages> = { en, pt: ptBR }

/** Catálogo para um idioma BCP-47 (`pt-BR`, `en-US`) ou para um cabeçalho Accept-Language. */
export function messagesFor(locale: string | undefined): Messages {
  const language = (locale ?? '').trim().toLowerCase().split(/[-_,;]/)[0]
  return CATALOGS[language] ?? CATALOGS[DEFAULT_LOCALE]
}
