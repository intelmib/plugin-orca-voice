// Voz embutida do plugin, usada quando nenhum script de voz está configurado.
// Linux e Windows: o Piper e uma voz são baixados uma vez para a pasta de dados do plugin;
// as outras vozes, só a pedido.
// macOS: a voz do próprio sistema (`say`).
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, delimiter, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import type { VoiceChoice, VoiceOption } from '../protocol'
import { languageOf } from './language'
import { PIPER_PACKAGES, PIPER_VERSION, type Download } from './piper-packages'
import { VOICE_CATALOG } from './voice-catalog'

export const DATA_DIR = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'orca-voice')
const VOICES_DIR = join(DATA_DIR, 'voices')
const PLATFORM = `${process.platform}-${process.arch}`
const MACOS = process.platform === 'darwin'
const WINDOWS = process.platform === 'win32'

// O Piper roda em um Python só dele, dentro da pasta de dados; o do sistema não é usado nem alterado.
// Downloads fixados por versão e conferidos por SHA-256: o plugin executa o que baixa.
const PIPER_DIR = join(DATA_DIR, `piper-${PIPER_VERSION}`)
// O pacote do Python se extrai na pasta `python`.
const PYTHON = join(PIPER_DIR, 'python', ...(WINDOWS ? ['python.exe'] : ['bin', 'python3']))
const PYTHON_ISOLATED = ['-I', '-X', 'utf8']
// Criado no fim da instalação: sem ele, a pasta é de uma instalação interrompida.
const PIPER_READY = join(PIPER_DIR, 'installed')
const PIPER_VOICE_EXT = '.onnx'
const PIPER_CONFIG_EXT = '.onnx.json'
const VOICES_REVISION = 'https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6'
// Voz baixada sozinha no primeiro uso, por idioma da interface; as outras, só a pedido. Idioma do
// catálogo que não está aqui usa a primeira voz dele de qualidade `medium`.
const DEFAULT_VOICES: Record<string, string> = {
  de: 'de_DE-thorsten-medium',
  en: 'en_US-lessac-medium',
  es: 'es_ES-davefx-medium',
  fr: 'fr_FR-siwis-medium',
  pt: 'pt_BR-faber-medium'
}
const DEFAULT_VOICE_LANGUAGE = 'en'

const PIPER_ENGINE = 'piper'
const MACOS_ENGINE = 'say'
// Mesmo formato do Piper e do fluxo para o celular: PCM 16 bits, 22050 Hz.
const MACOS_WAV_FORMAT = '--data-format=LEI16@22050'
// Tocadores de .wav do Linux, por ordem de preferência; vale o primeiro instalado.
const LINUX_PLAYERS = ['pw-play', 'paplay', 'aplay']
// O caminho do .wav vai ao PowerShell por variável de ambiente, fora do texto do comando.
const WINDOWS_WAV_ENV = 'ORCA_VOICE_WAV'
const WINDOWS_PLAY = `(New-Object Media.SoundPlayer $env:${WINDOWS_WAV_ENV}).PlaySync()`

const run = promisify(execFile)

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
  const packages = PIPER_PACKAGES[PLATFORM]
  if (!packages) throw new Error(PLATFORM)
  if (existsSync(PIPER_READY)) return
  rmSync(PIPER_DIR, { recursive: true, force: true })
  mkdirSync(PIPER_DIR, { recursive: true })
  const fetchPackage = async ({ url, sha256 }: Download) => {
    const file = join(PIPER_DIR, basename(new URL(url).pathname))
    await download(url, file, sha256)
    return file
  }
  const [python, ...wheels] = await Promise.all([packages.python, ...packages.wheels].map(fetchPackage))
  await run('tar', ['-xf', python, '-C', PIPER_DIR])
  const { stdout } = await run(PYTHON, [...PYTHON_ISOLATED, '-c', 'import sysconfig; print(sysconfig.get_path("purelib"))'])
  // Um wheel é um .zip; o próprio Python extrai, porque o `tar` do Linux não abre esse formato.
  for (const wheel of wheels) await run(PYTHON, [...PYTHON_ISOLATED, '-m', 'zipfile', '-e', wheel, stdout.trim()])
  for (const file of [python, ...wheels]) rmSync(file)
  writeFileSync(PIPER_READY, '')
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
    // O modelo vem por último: com ele no lugar, a configuração é a do mesmo download.
    if (existsSync(model)) return
    await download(base + PIPER_CONFIG_EXT, config, voice.configSha256)
    await download(base + PIPER_VOICE_EXT, model, voice.sha256)
  })
}

function defaultVoiceName(lang: string): string {
  const language = languageOf(lang)
  const inLanguage = Object.keys(VOICE_CATALOG).filter((name) => languageOf(name) === language)
  return DEFAULT_VOICES[language] ?? inLanguage.find((name) => name.endsWith('-medium')) ?? inLanguage[0] ?? DEFAULT_VOICES[DEFAULT_VOICE_LANGUAGE]
}

/** Voz embutida padrão do idioma `lang`. */
export const defaultVoice = (lang: string): VoiceChoice => ({ engine: PIPER_ENGINE, file: defaultVoiceName(lang) + PIPER_VOICE_EXT })

/** Deixa pronta a voz embutida para o idioma `lang`; não faz nada se já estiver instalada. */
export async function installBuiltin(lang: string): Promise<void> {
  if (!MACOS) await installVoice(defaultVoiceName(lang))
}

/** Vozes do catálogo que ainda não estão instaladas; nenhuma onde o Piper não roda. */
export function listDownloadableVoices(): { name: string; language: string; bytes: number }[] {
  if (!PIPER_PACKAGES[PLATFORM]) return []
  return Object.entries(VOICE_CATALOG)
    .filter(([name]) => !existsSync(join(VOICES_DIR, name + PIPER_VOICE_EXT)))
    .map(([name, { bytes }]) => ({ name, language: languageOf(name), bytes }))
}

/** Linhas de `say -v ?`: `Nome   idioma_REGIÃO   # frase de exemplo`. */
export function parseMacosVoices(listing: string): VoiceOption[] {
  return listing.split('\n').flatMap((line) => {
    const [, name, locale] = /^(.+?)\s+([a-z]{2}_\w+)\s+#/.exec(line) ?? []
    return name ? [{ engine: MACOS_ENGINE, engineLabel: 'macOS', file: name, name: `${name} (${locale})`, language: languageOf(locale) }] : []
  })
}

let macosVoices: VoiceOption[] | null = null

export function listBuiltinVoices(): VoiceOption[] {
  if (MACOS) return (macosVoices ??= parseMacosVoices(execFileSync('say', ['-v', '?'], { encoding: 'utf8' })))
  if (!existsSync(VOICES_DIR)) return []
  return readdirSync(VOICES_DIR)
    .filter((file) => file.endsWith(PIPER_VOICE_EXT))
    .sort()
    .map((file) => ({ engine: PIPER_ENGINE, engineLabel: 'Piper', file, name: file.slice(0, -PIPER_VOICE_EXT.length), language: languageOf(file) }))
}

/** Comando que lê o texto da entrada padrão e grava a fala em `wav`. */
export function synthCommand(voice: VoiceChoice, wav: string): Command {
  if (MACOS) return { command: 'say', args: ['-v', voice.file, '-o', wav, MACOS_WAV_FORMAT, '-f', '-'] }
  return { command: PYTHON, args: [...PYTHON_ISOLATED, '-m', 'piper_tts', '--model', join(VOICES_DIR, voice.file), '--output-file', wav] }
}

/** Comando que toca `wav` no computador; `null` quando o Linux não tem nenhum tocador conhecido. */
export function playCommand(wav: string): Command | null {
  if (MACOS) return { command: 'afplay', args: [wav] }
  if (WINDOWS) return { command: 'powershell', args: ['-NoProfile', '-Command', WINDOWS_PLAY], env: { [WINDOWS_WAV_ENV]: wav } }
  const folders = (process.env.PATH ?? '').split(delimiter)
  const player = LINUX_PLAYERS.find((name) => folders.some((folder) => existsSync(join(folder, name))))
  return player ? { command: player, args: [wav] } : null
}
