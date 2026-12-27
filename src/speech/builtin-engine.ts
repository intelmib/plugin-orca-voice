// Voz embutida do plugin, usada quando nenhum script de voz está configurado.
// Linux e Windows: o Piper e uma voz são baixados uma vez para a pasta de dados do plugin.
// macOS: a voz do próprio sistema (`say`); o pacote oficial do Piper para macOS não funciona.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { VoiceChoice, VoiceOption } from '../protocol'
import { VOICE_CATALOG } from './voice-catalog'

export const DATA_DIR = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'orca-voice')
const VOICES_DIR = join(DATA_DIR, 'voices')
const PLATFORM = `${process.platform}-${process.arch}`
const MACOS = process.platform === 'darwin'
const WINDOWS = process.platform === 'win32'

// Downloads fixados por versão e conferidos por SHA-256: o plugin executa o que baixa.
const PIPER_RELEASE = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2'
const PIPER_PACKAGES: Record<string, { file: string; sha256: string }> = {
  'linux-x64': { file: 'piper_linux_x86_64.tar.gz', sha256: 'a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992' },
  'linux-arm64': { file: 'piper_linux_aarch64.tar.gz', sha256: 'fea0fd2d87c54dbc7078d0f878289f404bd4d6eea6e7444a77835d1537ab88eb' },
  'win32-x64': { file: 'piper_windows_amd64.zip', sha256: 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea' }
}
// O pacote se extrai na pasta `piper`.
const PIPER_BIN = join(DATA_DIR, 'piper', WINDOWS ? 'piper.exe' : 'piper')
const PIPER_VOICE_EXT = '.onnx'
const PIPER_CONFIG_EXT = '.onnx.json'
// Revisão anterior ao retreino das vozes de 2026-11-12, cujo formato o Piper desta versão não abre.
const VOICES_REVISION = 'https://huggingface.co/rhasspy/piper-voices/resolve/ae9d8352b73c1b1750748843e753a504b00e05b0'
// Voz baixada sozinha no primeiro uso, por idioma da interface; as outras do catálogo, só a pedido.
const DEFAULT_VOICES: Record<string, string> = { pt: 'pt_BR-faber-medium', en: 'en_US-lessac-medium' }
const DEFAULT_VOICE_LANGUAGE = 'en'

const PIPER_ENGINE = 'piper'
const MACOS_ENGINE = 'say'
// Idiomas das vozes do macOS mostradas no painel (os mesmos da interface do plugin).
const MACOS_VOICE_LANGUAGES = /^(en|pt)_/
// Mesmo formato do Piper e do fluxo para o celular: PCM 16 bits, 22050 Hz.
const MACOS_WAV_FORMAT = '--data-format=LEI16@22050'
// Tocadores de .wav do Linux, por ordem de preferência; vale o primeiro instalado.
const LINUX_PLAYERS = ['pw-play', 'paplay', 'aplay']
// O caminho do .wav vai ao PowerShell por variável de ambiente, fora do texto do comando.
const WINDOWS_WAV_ENV = 'ORCA_VOICE_WAV'
const WINDOWS_PLAY = `(New-Object Media.SoundPlayer $env:${WINDOWS_WAV_ENV}).PlaySync()`

export type Command = { command: string; args: string[]; env?: Record<string, string> }

/** `null` quando este sistema tem voz embutida; senão, a plataforma sem suporte. */
export const unsupportedPlatform = (): string | null => (MACOS || PIPER_PACKAGES[PLATFORM] ? null : PLATFORM)

async function sha256Of(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

/** Baixa para `file`; o arquivo só passa a existir com esse nome depois de conferido. */
async function download(url: string, file: string, sha256: string): Promise<void> {
  const partial = `${file}.part`
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`)
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(partial))
  if ((await sha256Of(partial)) !== sha256) {
    rmSync(partial, { force: true })
    throw new Error(`${url}: SHA-256 mismatch`)
  }
  renameSync(partial, file)
}

// Downloads em andamento: dois pedidos do mesmo item esperam o mesmo download.
const running = new Map<string, Promise<void>>()

function once(key: string, task: () => Promise<void>): Promise<void> {
  const current = running.get(key)
  if (current) return current
  const started = task().finally(() => running.delete(key))
  running.set(key, started)
  return started
}

async function installPiper(): Promise<void> {
  const piper = PIPER_PACKAGES[PLATFORM]
  if (!piper) throw new Error(PLATFORM)
  if (existsSync(PIPER_BIN)) return
  mkdirSync(DATA_DIR, { recursive: true })
  const archive = join(DATA_DIR, piper.file)
  await download(`${PIPER_RELEASE}/${piper.file}`, archive, piper.sha256)
  // O `tar` do Windows 10+ (bsdtar) também extrai .zip.
  execFileSync('tar', ['-xf', archive, '-C', DATA_DIR])
  rmSync(archive)
}

/** Pasta da voz no repositório: `pt_BR-faber-medium` fica em `pt/pt_BR/faber/medium`. */
export function voiceFolder(name: string): string {
  const [locale, speaker, quality] = name.split('-')
  return [locale.split('_')[0], locale, speaker, quality].join('/')
}

/** Baixa a voz `name` do catálogo (e o Piper, se faltar); não faz nada se já estiver instalada. */
export async function installVoice(name: string): Promise<void> {
  const voice = Object.hasOwn(VOICE_CATALOG, name) ? VOICE_CATALOG[name] : null
  if (!voice) throw new Error(name)
  await once(PIPER_ENGINE, installPiper)
  await once(name, async () => {
    mkdirSync(VOICES_DIR, { recursive: true })
    const base = `${VOICES_REVISION}/${voiceFolder(name)}/${name}`
    const config = join(VOICES_DIR, name + PIPER_CONFIG_EXT)
    const model = join(VOICES_DIR, name + PIPER_VOICE_EXT)
    if (!existsSync(config)) await download(base + PIPER_CONFIG_EXT, config, voice.configSha256)
    if (!existsSync(model)) await download(base + PIPER_VOICE_EXT, model, voice.sha256)
  })
}

const defaultVoiceName = (lang: string) => DEFAULT_VOICES[lang.split('-')[0]] ?? DEFAULT_VOICES[DEFAULT_VOICE_LANGUAGE]

/** Voz embutida padrão do idioma `lang`. */
export const defaultVoice = (lang: string): VoiceChoice => ({ engine: PIPER_ENGINE, file: defaultVoiceName(lang) + PIPER_VOICE_EXT })

/** Deixa pronta a voz embutida para o idioma `lang`; não faz nada se já estiver instalada. */
export async function installBuiltin(lang: string): Promise<void> {
  if (!MACOS) await installVoice(defaultVoiceName(lang))
}

/** Vozes do catálogo que ainda não estão instaladas; nenhuma onde o Piper não roda. */
export function listDownloadableVoices(): { name: string; bytes: number }[] {
  if (!PIPER_PACKAGES[PLATFORM]) return []
  return Object.entries(VOICE_CATALOG)
    .filter(([name]) => !existsSync(join(VOICES_DIR, name + PIPER_VOICE_EXT)))
    .map(([name, { bytes }]) => ({ name, bytes }))
}

/** Linhas de `say -v ?`: `Nome   idioma_REGIÃO   # frase de exemplo`. */
export function parseMacosVoices(listing: string): VoiceOption[] {
  return listing.split('\n').flatMap((line) => {
    const [, name, locale] = /^(.+?)\s+([a-z]{2}_\w+)\s+#/.exec(line) ?? []
    return name && MACOS_VOICE_LANGUAGES.test(locale)
      ? [{ engine: MACOS_ENGINE, engineLabel: 'macOS', file: name, name: `${name} (${locale})` }]
      : []
  })
}

let macosVoices: VoiceOption[] | null = null

export function listBuiltinVoices(): VoiceOption[] {
  if (MACOS) return (macosVoices ??= parseMacosVoices(execFileSync('say', ['-v', '?'], { encoding: 'utf8' })))
  if (!existsSync(VOICES_DIR)) return []
  return readdirSync(VOICES_DIR)
    .filter((file) => file.endsWith(PIPER_VOICE_EXT))
    .sort()
    .map((file) => ({ engine: PIPER_ENGINE, engineLabel: 'Piper', file, name: file.slice(0, -PIPER_VOICE_EXT.length) }))
}

/** Comando que lê o texto da entrada padrão e grava a fala em `wav`. */
export function synthCommand(voice: VoiceChoice, wav: string): Command {
  if (MACOS) return { command: 'say', args: ['-v', voice.file, '-o', wav, MACOS_WAV_FORMAT, '-f', '-'] }
  return { command: PIPER_BIN, args: ['--model', join(VOICES_DIR, voice.file), '--output_file', wav] }
}

/** Comando que toca `wav` no computador; `null` quando o Linux não tem nenhum tocador conhecido. */
export function playCommand(wav: string): Command | null {
  if (MACOS) return { command: 'afplay', args: [wav] }
  if (WINDOWS) return { command: 'powershell', args: ['-NoProfile', '-Command', WINDOWS_PLAY], env: { [WINDOWS_WAV_ENV]: wav } }
  const folders = (process.env.PATH ?? '').split(delimiter)
  const player = LINUX_PLAYERS.find((name) => folders.some((folder) => existsSync(join(folder, name))))
  return player ? { command: player, args: [wav] } : null
}
