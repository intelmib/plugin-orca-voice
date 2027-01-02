import { execFile, execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { copyFile, readFile } from 'node:fs/promises'
import { homedir, networkInterfaces } from 'node:os'
import { join } from 'node:path'
import type { OrcaWorkerApi } from 'orca/worker'
import { DEFAULT_LOCALE, messagesFor } from './i18n'
import { findOrcaPlace, parseSessionId, readOrcaReply } from './orca-session'
import { pluginKey } from './plugin-key'
import { createPhoneStream } from './phone/phone-stream'
import { defaultVoice, installBuiltin, installVoice, listBuiltinVoices, listDownloadableVoices, playCommand, synthCommand, unsupportedPlatform, type Command } from './speech/builtin-engine'
import { languageOf, voiceLanguage } from './speech/language'
import { sampleText } from './speech/voice-samples'
import type { DownloadableVoice, EngineState, Output, VoiceChoice, VoiceEntry, VoiceOption, VoiceState, Workspace } from './protocol'
import { lastAssistantReply, mainAgentState, markdownToSpeech } from './speech/speech-text'

// Motor de voz: sem nada configurado, a voz embutida (src/speech/builtin-engine.ts). Com um
// caminho nesta configuração, um script externo (run.sh), que recebe o texto pela entrada
// padrão e guarda o áudio no caminho de ORCA_VOICE_WAV_OUT.
const SETTING_ENGINE = 'enginePath'
// Onde o Claude Code grava as sessões: <projeto>/<sessionId>.jsonl.
const CLAUDE_PROJECTS_DIR = join(homedir(), '.claude', 'projects')
// Áudios das leituras, um .wav por item do histórico.
const AUDIO_DIR = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'orca-voice')
// Motores do script de voz: onde ficam as vozes e a variável que o run.sh lê para cada um.
const ENGINES = [
  { id: 'piper', label: 'Piper', dir: join(homedir(), '.local/share/piper/voices'), ext: '.onnx', env: 'PIPER_VOICE' },
  { id: 'kokoro', label: 'Kokoro', dir: join(homedir(), '.local/share/kokoro/voices'), ext: '.bin', env: 'KOKORO_VOICE' }
]
// Voz do script próprio enquanto nada foi escolhido no painel (a mesma padrão do run.sh).
const DEFAULT_CHOICE: VoiceChoice = { engine: 'piper', file: 'pt_BR-faber-medium.onnx' }
const SAMPLE_ID_PREFIX = 'sample:'
// Fluxo para o celular: só no endereço do túnel NetBird, com um código no endereço. O túnel é
// reconhecido pela faixa 100.64.0.0/10, porque o nome da interface muda de um sistema para outro.
const TUNNEL_ADDRESS = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
const STREAM_PORT = 8335
const STREAM_TOKEN_BYTES = 16
// Com o celular ouvindo, o run.sh só gera o áudio; este "player" não toca nada no computador.
const SILENT_PLAYER = 'true'
// A API de painel não tem área de transferência; copiar e colar usam o comando de cada sistema.
const CLIPBOARD_COMMANDS: Record<string, string[]> = {
  linux: ['xclip', '-selection', 'clipboard'],
  darwin: ['pbcopy'],
  win32: ['clip']
}
const PASTE_COMMANDS: Record<string, string[]> = {
  linux: ['xclip', '-selection', 'clipboard', '-o'],
  darwin: ['pbpaste'],
  win32: ['powershell', '-NoProfile', '-Command', 'Get-Clipboard']
}
const LINUX = process.platform === 'linux'
const WINDOWS = process.platform === 'win32'
// Fora do Linux a pasta de downloads tem este nome em qualquer idioma do sistema.
const DOWNLOADS_FOLDER = 'Downloads'
// O Orca inicia o worker sem DISPLAY; a tela X11 em uso é o soquete X<n> desta pasta.
const X11_SOCKET_DIR = '/tmp/.X11-unix'
// Processo da fala em andamento. Se o worker cair no meio de uma fala, o próximo a encerra por
// este arquivo; sem isso a fala antiga segue tocando por baixo da nova.
const SPEAKING_PID_FILE = join(AUDIO_DIR, 'speaking.pid')
// Arquivo mais velho que isto é de outra execução da máquina: o número pode ser de outro programa.
const ORPHAN_MAX_AGE_MS = 10 * 60_000
const HISTORY_MAX = 30
// Quanto do texto de cada leitura vai para o painel.
const PANEL_TEXT_MAX = 600
// O painel abre pela CLI do Orca: a API de plugins não tem chamada para isso. No Linux a CLI
// se chama orca-ide; lá "orca" é o leitor de tela do GNOME.
const ORCA_CLI = LINUX ? 'orca-ide' : 'orca'
const PLUGIN_KEY = pluginKey(import.meta.url)
const PANEL_ID = 'voice'
const SETTING_ENABLED = 'enabled'
const SETTING_PHONE = 'phoneStream'
const STORAGE_STREAM_TOKEN = 'streamToken'
const STORAGE_HISTORY = 'history'
const STORAGE_CHOICE = 'choice'
const STORAGE_LOCALE = 'locale'
const STATUS_ITEM = 'voice-status'
const SPEAKING_ITEM = 'voice-speaking'
const REPEAT_ITEM = 'voice-repeat'
const DOWNLOAD_PREFIX = 'orca-voice-'

/** Uma leitura feita: `id` é o uuid da resposta na sessão e o nome do .wav. */
type Reading = VoiceEntry & { sessionId: string }

/** Encerra a fala pelo processo que a iniciou; no Linux e no macOS, o grupo inteiro (motor e player). */
function killSpeech(pid: number): void {
  try {
    // No Windows não há grupo de processos para encerrar.
    process.kill(WINDOWS ? pid : -pid)
  } catch {
    // já terminou
  }
}

/** Fala deixada tocando por um worker que caiu. */
function killOrphanSpeech(): void {
  if (!existsSync(SPEAKING_PID_FILE)) return
  const pid = Number(readFileSync(SPEAKING_PID_FILE, 'utf8'))
  if (pid > 0 && Date.now() - statSync(SPEAKING_PID_FILE).mtimeMs < ORPHAN_MAX_AGE_MS) killSpeech(pid)
  rmSync(SPEAKING_PID_FILE, { force: true })
}

export default function activate(orca: OrcaWorkerApi) {
  killOrphanSpeech()
  let speaking: ChildProcess | null = null
  let speakingId: string | null = null
  let speakingSession: string | null = null
  let speakingOn: Output | null = null
  // Como a fala em andamento foi pedida, para recomeçá-la no outro lugar.
  let current: { id: string; sessionId: string | null; text: string; voice: VoiceChoice; wavOut?: string } | null = null
  let history: Reading[] = []
  let focused: Workspace | null = null
  const workspaceInfo = ({ id, name, projectId }: { id: string; name: string; projectId?: string | null }): Workspace =>
    ({ id, name, projectId: projectId ?? null })
  // Voz escolhida no painel; `null` enquanto nada foi escolhido.
  let choice: VoiceChoice | null = null
  // Cada fala nova ou parada invalida o áudio que ainda estava sendo preparado para o celular.
  let turn = 0
  let phoneUrl: string | null = null
  let phoneError: string | null = null
  // Voz embutida: baixando agora, ou o motivo de o download ter falhado.
  let installing = false
  let installError: string | null = null
  // Vozes do catálogo pedidas no painel: baixando agora, ou o motivo de o download ter falhado.
  const downloading = new Set<string>()
  const downloadErrors = new Map<string, string>()
  // A última mensagem saiu do celular (tela dele em uso quando o agente começou a trabalhar):
  // a resposta é falada nele. O Orca não informa aos plugins de onde a mensagem veio.
  let sentFromPhone = true
  // Último estado do agente principal de cada sessão, para notar o início de um turno.
  const mainStates = new Map<string, string | undefined>()
  // Sessões cujo turno atual começou com o celular em uso.
  const phoneTurns = new Set<string>()
  // Idioma da interface do Orca; o painel informa ao abrir (o worker não tem como perguntar).
  let locale = DEFAULT_LOCALE
  let t = messagesFor(locale)

  const stream = createPhoneStream({
    log: (message) => orca.log(message),
    onListeners: () => void publish(),
    onDrained: () => {
      if (speaking || !speakingId) return
      stop()
      void publish()
    },
    onStopRequested: () => {
      stop()
      void publish()
    }
  })

  const newStreamToken = async () => {
    const token = randomBytes(STREAM_TOKEN_BYTES).toString('hex')
    await orca.storage.set(STORAGE_STREAM_TOKEN, token)
    return token
  }

  /** Põe o fluxo no ar ou tira, conforme a configuração. */
  const syncPhone = async () => {
    stream.stop()
    phoneUrl = null
    phoneError = null
    if ((await orca.settings.get(SETTING_PHONE)) !== true) return
    const address = Object.values(networkInterfaces())
      .flat()
      .find((item) => item?.family === 'IPv4' && TUNNEL_ADDRESS.test(item.address))?.address
    if (!address) {
      phoneError = t.error.tunnelDown
      return
    }
    let token = await orca.storage.get(STORAGE_STREAM_TOKEN)
    if (typeof token !== 'string') token = await newStreamToken()
    try {
      await stream.start(address, STREAM_PORT, token)
      phoneUrl = `http://${address}:${STREAM_PORT}/${token}/`
    } catch (error) {
      phoneError = t.error.portFailed(STREAM_PORT, (error as Error).message)
    }
  }

  const wavOf = (id: string) => join(AUDIO_DIR, `${id}.wav`)
  const isEnabled = async () => (await orca.settings.get(SETTING_ENABLED)) === true
  /** Script de voz configurado (vazio = voz embutida) e, se não der para falar, o motivo. */
  const engine = async (): Promise<EngineState> => {
    const value = await orca.settings.get(SETTING_ENGINE)
    const path = typeof value === 'string' ? value.trim() : ''
    if (path) return { path, installing: false, error: existsSync(path) ? null : t.error.engineNotFound(path) }
    return { path, installing, error: installing ? t.error.downloading : installError }
  }
  /** Baixa a voz embutida se ela for a usada e ainda faltar. */
  const ensureBuiltin = async () => {
    if (installing || (await engine()).path) return
    const unsupported = unsupportedPlatform()
    installing = !unsupported
    installError = unsupported ? t.error.unsupportedSystem(unsupported) : null
    if (unsupported) return
    void publish()
    await installBuiltin(locale).catch((error) => (installError = t.error.downloadFailed((error as Error).message)))
    installing = false
    void publish()
  }
  const voices = async () => ((await engine()).path ? listVoices() : listBuiltinVoices())
  const downloadable = async (): Promise<DownloadableVoice[]> =>
    (await engine()).path
      ? []
      : listDownloadableVoices().map((voice) => ({
          ...voice,
          downloading: downloading.has(voice.name),
          error: downloadErrors.get(voice.name) ?? null
        }))
  const isWorker = async (sessionId: string, workspaceId?: string) => {
    const { agents } = await orca.host.call('agents.list', workspaceId ? { workspaceId } : {})
    return agents.some((agent) => agent.sessionId === sessionId && agent.task)
  }
  const statusBar = (item: object) => void orca.host.call('statusBar.update', item as never)

  const state = async (): Promise<VoiceState> => ({
    enabled: await isEnabled(),
    engine: await engine(),
    speakingId,
    speakingOn,
    phone: { enabled: (await orca.settings.get(SETTING_PHONE)) === true, url: phoneUrl, listeners: stream.listeners(), error: phoneError },
    voices: await voices(),
    downloadable: await downloadable(),
    choice: await voiceInUse(),
    focused,
    history: history.map(({ id, at, text, agent = null, title = null, workspace = null }) => ({
      workspace,
      id,
      at,
      agent,
      title,
      text: text.length > PANEL_TEXT_MAX ? `${text.slice(0, PANEL_TEXT_MAX)}…` : text
    }))
  })

  /** Atualiza o rodapé e os painéis abertos. */
  const publish = async (): Promise<VoiceState> => {
    const current = await state()
    statusBar({
      id: STATUS_ITEM,
      text: current.enabled ? t.status.on : t.status.off,
      icon: current.enabled ? 'play' : 'pause',
      tone: current.enabled ? 'accent' : 'neutral',
      tooltip: t.status.tooltip
    })
    statusBar({ id: SPEAKING_ITEM, visible: speakingId !== null, text: t.status.speaking, tooltip: t.status.speakingTooltip })
    statusBar({ id: REPEAT_ITEM, visible: history.length > 0, text: t.status.repeat, tooltip: t.status.repeatTooltip })
    orca.panels.post('voice.changed', current)
    return current
  }

  const stop = () => {
    // run.sh encadeia motor e player: encerra o grupo inteiro.
    if (speaking?.pid) killSpeech(speaking.pid)
    rmSync(SPEAKING_PID_FILE, { force: true })
    speaking = null
    speakingId = null
    speakingSession = null
    speakingOn = null
    current = null
    turn++
    stream.clear()
  }

  /** Roda um passo da fala (gerar ou tocar); `next` vem quando ele termina bem. */
  const step = ({ command, args, env }: Command, input: string, next: () => void) => {
    const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'ignore'], detached: !WINDOWS, env: { ...process.env, ...env } })
    const finish = () => {
      stop()
      void publish()
    }
    child.on('error', (error) => {
      orca.log(`voz falhou (${command}): ${error.message}`)
      if (speaking === child) finish()
    })
    child.on('exit', (code) => {
      if (speaking !== child) return
      if (code === 0) return next()
      orca.log(`voz falhou (${command}): saída ${code}`)
      finish()
    })
    child.stdin?.on('error', () => {})
    child.stdin?.end(input)
    speaking = child
    if (child.pid) writeFileSync(SPEAKING_PID_FILE, String(child.pid))
  }

  /** Fala `text`; `wavOut` guarda o áudio, `voice` troca a voz só nesta fala e `output` escolhe onde ela sai. */
  const play = async (id: string, sessionId: string | null, text: string, voice: VoiceChoice, wavOut?: string, output?: Output) => {
    const { path, error } = await engine()
    if (error) throw new Error(error)
    // Sem escolha de quem pediu: mensagem vinda do celular e ele ouvindo, o áudio vai para ele em vez
    // do alto-falante do computador.
    const toPhone = output ? output === 'phone' : sentFromPhone && stream.listeners() > 0
    const wav = wavOut ?? join(AUDIO_DIR, 'sample.wav')
    const player = path || toPhone ? null : playCommand(wav)
    if (!path && !toPhone && !player) throw new Error(t.error.noPlayer)
    stop()
    const mine = turn
    mkdirSync(AUDIO_DIR, { recursive: true, mode: 0o700 })
    const done = () => {
      stop()
      void publish()
    }
    // Áudio pronto: entra no fluxo; `onDrained` encerra a fala quando acabar de tocar.
    const toStream = async () => {
      speaking = null
      rmSync(SPEAKING_PID_FILE, { force: true })
      const pcm = await stream.decode(wav).catch((error) => void orca.log(`áudio para o celular falhou: ${error.message}`))
      if (mine !== turn) return
      if (pcm?.length) stream.push(pcm)
      else done()
    }
    if (path) {
      // O script gera e toca; com o celular ouvindo, o "player" dele não toca nada no computador.
      const env = { ...voiceEnv(voice), ORCA_VOICE_WAV_OUT: wav, ...(toPhone ? { PIPER_PLAYER: SILENT_PLAYER, KOKORO_PLAYER: SILENT_PLAYER } : {}) }
      step({ command: path, args: [], env }, text, toPhone ? () => void toStream() : done)
    } else {
      step(synthCommand(voice, wav), text, toPhone ? () => void toStream() : () => step(player!, '', done))
    }
    speakingId = id
    speakingSession = sessionId
    speakingOn = toPhone ? 'phone' : 'computer'
    current = { id, sessionId, text, voice, wavOut }
  }

  const installed = async ({ engine, file }: VoiceChoice) =>
    (await voices()).find((voice) => voice.engine === engine && voice.file === file)

  /** Voz das leituras: a escolhida; sem escolha, na voz embutida, a padrão do idioma da interface. */
  const readingVoice = async (): Promise<VoiceChoice | undefined> => {
    if ((await engine()).path) return choice ?? DEFAULT_CHOICE
    const options = await voices()
    return (
      (choice && (await installed(choice))) ??
      (await installed(defaultVoice(locale))) ??
      options.find((voice) => voice.language === languageOf(locale)) ??
      options[0]
    )
  }
  const voiceInUse = async (): Promise<VoiceChoice> => {
    const { engine, file } = (await readingVoice()) ?? choice ?? DEFAULT_CHOICE
    return { engine, file }
  }

  const speak = async (reading: Reading) => {
    const voice = await readingVoice()
    if (!voice) throw new Error(t.error.voiceNotInstalled)
    await play(reading.id, reading.sessionId, reading.text, voice, wavOf(reading.id))
  }

  const remember = async (reading: Reading) => {
    history = [reading, ...history.filter((item) => item.id !== reading.id)]
    for (const dropped of history.splice(HISTORY_MAX)) rmSync(wavOf(dropped.id), { force: true })
    await orca.storage.set(STORAGE_HISTORY, history)
  }

  const toggle = async () => {
    const enabled = !(await isEnabled())
    if (!enabled) stop()
    await orca.settings.set(SETTING_ENABLED, enabled)
    return enabled
  }

  const repeat = async (reading: Reading | undefined) => {
    if (reading) await speak(reading)
    return reading
  }

  orca.commands.register('voice.open', () => {
    const child = spawn(ORCA_CLI, ['plugin', 'open', PLUGIN_KEY, '--panel', PANEL_ID], { stdio: 'ignore' })
    child.on('error', (error) => orca.log(`não abriu o painel: ${error.message}`))
    child.on('exit', (code) => code && orca.log(`não abriu o painel: ${ORCA_CLI} saiu com ${code}`))
  })
  orca.commands.register('voice.toggle', async () => {
    const enabled = await toggle()
    await publish()
    return enabled ? t.command.readingOn : t.command.readingOff
  })
  orca.commands.register('voice.stop', async () => {
    stop()
    await publish()
    return t.command.stopped
  })
  orca.commands.register('voice.repeat', async () => {
    const reading = await repeat(history[0])
    await publish()
    return reading ? t.command.repeating : t.command.nothingToRepeat
  })

  orca.panels.handle('voice.locale', async (input) => {
    locale = input.locale
    t = messagesFor(locale)
    await orca.storage.set(STORAGE_LOCALE, locale)
    // A voz embutida do novo idioma pode ainda não ter sido baixada.
    void ensureBuiltin()
    // Os erros do fluxo já guardados estão no idioma antigo.
    if (phoneError) await syncPhone()
    return publish()
  })
  orca.panels.handle('voice.toggle', async () => {
    await toggle()
    return publish()
  })
  orca.panels.handle('voice.stop', () => {
    stop()
    return publish()
  })
  orca.panels.handle('voice.switch', async () => {
    const output: Output = speakingOn === 'phone' ? 'computer' : 'phone'
    // Sem ninguém ouvindo no celular não há para onde mudar: a fala segue onde está.
    if (current && (output === 'computer' || stream.listeners() > 0)) {
      const { id, sessionId, text, voice, wavOut } = current
      await play(id, sessionId, text, voice, wavOut, output)
    }
    return publish()
  })
  orca.panels.handle('voice.phone.toggle', async () => {
    await orca.settings.set(SETTING_PHONE, (await orca.settings.get(SETTING_PHONE)) !== true)
    await syncPhone()
    return publish()
  })
  orca.panels.handle('voice.phone.renew', async () => {
    await newStreamToken()
    await syncPhone()
    return publish()
  })
  orca.panels.handle('voice.phone.copy', () => {
    if (!phoneUrl) throw new Error(t.error.streamOff)
    const url = phoneUrl
    return new Promise<{ copied: boolean }>((resolve, reject) => {
      const [command, ...args] = CLIPBOARD_COMMANDS[process.platform] ?? []
      if (!command) throw new Error(t.error.noClipboard)
      const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'pipe'], env: clipboardEnv(t.error.noDisplay) })
      let problem = ''
      child.stderr?.on('data', (chunk) => (problem += chunk))
      child.on('error', reject)
      // O xclip segue em segundo plano guardando o texto; a saída 0 já confirma a cópia.
      child.on('exit', (code) => (code === 0 ? resolve({ copied: true }) : reject(new Error(problem.trim() || `${command}: ${code}`))))
      child.stdin?.end(url)
    })
  })
  orca.panels.handle('voice.engine.set', async ({ path }) => {
    await orca.settings.set(SETTING_ENGINE, path.trim())
    return publish()
  })
  orca.panels.handle('voice.repeat', async ({ id }) => {
    await repeat(history.find((item) => item.id === id))
    return publish()
  })
  orca.panels.handle('voice.readCopied', async () => {
    const [command, ...args] = PASTE_COMMANDS[process.platform] ?? []
    if (!command) throw new Error(t.error.noPaste)
    const sessionId = parseSessionId(await pasteText(command, args, clipboardEnv(t.error.noDisplay)))
    if (!sessionId) throw new Error(t.error.noCopiedId)
    const reading = await readingOf(sessionId)
    if (!reading) throw new Error(t.error.noReply)
    await remember(reading)
    await speak(reading)
    return publish()
  })
  orca.panels.handle('voice.select', async (input) => {
    const voice = await installed(input)
    if (!voice) throw new Error(t.error.voiceNotInstalled)
    choice = { engine: voice.engine, file: voice.file }
    await orca.storage.set(STORAGE_CHOICE, choice)
    return publish()
  })
  orca.panels.handle('voice.install', async ({ name }) => {
    if (!(await downloadable()).some((voice) => voice.name === name)) throw new Error(t.error.voiceNotInCatalog)
    if (!downloading.has(name)) {
      downloading.add(name)
      downloadErrors.delete(name)
      // Segue em segundo plano: o modelo tem dezenas de MB e o painel não espera a resposta.
      void installVoice(name)
        .catch((error) => void downloadErrors.set(name, (error as Error).message))
        .finally(() => {
          downloading.delete(name)
          void publish()
        })
    }
    return publish()
  })
  orca.panels.handle('voice.sample', async (input) => {
    const voice = await installed(input)
    if (!voice) throw new Error(t.error.voiceNotInstalled)
    await play(`${SAMPLE_ID_PREFIX}${voice.engine}:${voice.file}`, null, sampleText(voice.name, voice.language), voice)
    return publish()
  })
  orca.panels.handle('voice.download', async ({ id }) => {
    const reading = history.find((item) => item.id === id)
    if (!reading || !existsSync(wavOf(id)) || statSync(wavOf(id)).size === 0) throw new Error(t.error.audioGone)
    // No Linux o nome da pasta de downloads segue o idioma do sistema.
    const downloads = LINUX ? execFileSync('xdg-user-dir', ['DOWNLOAD'], { encoding: 'utf8' }).trim() : join(homedir(), DOWNLOADS_FOLDER)
    // Horário local da leitura, no formato AAAAMMDD-HHMMSS.
    const stamp = new Date(reading.at).toLocaleString('sv-SE').replace(/[-:]/g, '').replace(' ', '-')
    const path = join(downloads, `${DOWNLOAD_PREFIX}${stamp}.wav`)
    await copyFile(wavOf(id), path)
    return { path }
  })

  async function updateSources(entries: Reading[], workspaceId?: string) {
    const [{ workspaces }, context, { sessions }] = await Promise.all([
      orca.host.call('workspace.list'),
      orca.host.call('workspace.readContext'),
      orca.host.call('agent.listSessions', workspaceId ? { workspaceId } : {})
    ])
    const active = workspaces.find((item) => item.id === context?.workspaceId)
    focused = active ? workspaceInfo(active) : null
    for (const entry of entries) {
      const session = sessions.find((item) => item.sessionId === entry.sessionId)
      if (session) {
        entry.agent = session.agent
        entry.title = session.title
      }
      const origin = workspaceId ?? session?.workspaceId
      const workspace = workspaces.find((item) => item.id === origin)
      if (workspace) entry.workspace = workspaceInfo(workspace)
    }
  }

  /** Leitura da última resposta de uma conversa, pelo ID do Claude ou do Orca. */
  async function readingOf(sessionId: string): Promise<Reading | null> {
    const file = findSessionFile(sessionId)
    const claude = file ? lastAssistantReply(await readFile(file, 'utf8')) : null
    const other = file ? null : await readOrcaReply(ORCA_CLI, sessionId)
    const text = markdownToSpeech((claude ?? other)?.text ?? '')
    if (!text) return null
    // A mesma resposta pode já ter sido lida: o ID do Claude e o do Orca levam à mesma conversa.
    const known = history.find((item) => item.id === claude?.id || item.text === text)
    if (known) return known
    if (claude) {
      const reading: Reading = { id: claude.id, at: Date.now(), sessionId, text }
      await updateSources([reading])
      return reading
    }
    const { orcaSessionId, agent } = other!
    const [{ worktreeId, title }, { workspaces }] = await Promise.all([findOrcaPlace(ORCA_CLI, orcaSessionId), orca.host.call('workspace.list')])
    const workspace = workspaces.find((item) => `${item.projectId}::${item.path}` === worktreeId)
    // A CLI não informa o id da mensagem; este sai da conversa e do texto, e dá nome ao .wav.
    const id = createHash('sha256').update(`${orcaSessionId}\n${text}`).digest('hex')
    const reading: Reading = { id, at: Date.now(), sessionId: orcaSessionId, text, agent, title }
    await updateSources([reading], workspace?.id)
    return reading
  }

  orca.settings.onDidChange(() => {
    void ensureBuiltin()
    void publish()
  })
  void Promise.all([orca.storage.get(STORAGE_HISTORY), orca.storage.get(STORAGE_CHOICE), orca.storage.get(STORAGE_LOCALE)]).then(
    async ([storedHistory, storedChoice, storedLocale]) => {
      if (Array.isArray(storedHistory)) history = storedHistory as Reading[]
      if (storedChoice && typeof storedChoice === 'object') choice = storedChoice as VoiceChoice
      if (typeof storedLocale === 'string') locale = storedLocale
      t = messagesFor(locale)
      if (history.length) await updateSources(history)
      await syncPhone()
      void publish()
      void ensureBuiltin()
    }
  )

  orca.events.on('workspace.changed', async ({ context }) => {
    if (context?.workspaceId === focused?.id) return
    const { workspaces } = await orca.host.call('workspace.list')
    const active = workspaces.find((item) => item.id === context?.workspaceId)
    focused = active ? workspaceInfo(active) : null
    await publish()
  })

  orca.events.on('agent.status.changed', async (event) => {
    const { sessionId } = event
    if (!sessionId) return
    // Só o agente principal do painel conta: um subagente terminando não é o fim da resposta.
    const state = mainAgentState(event)
    const turnStarted = state === 'working' && mainStates.get(sessionId) !== 'working'
    mainStates.set(sessionId, state)
    if (state === 'working') {
      // Medido já: o sinal vale para o instante em que a mensagem foi enviada.
      const phoneInUse = stream.inUse()
      if (turnStarted && !(await isWorker(sessionId, event.workspaceListId))) {
        sentFromPhone = phoneInUse
        if (phoneInUse) phoneTurns.add(sessionId)
        else phoneTurns.delete(sessionId)
      }
      // Novo turno na sessão que está falando: cala a resposta antiga.
      if (speakingSession === sessionId) {
        stop()
        await publish()
      }
      return
    }
    if (state !== 'done' || !(await isEnabled()) || (await engine()).error) return
    // Mensagem enviada do celular: a resposta é lida seja qual for o workspace aberto no computador.
    // Senão, só a conversa aberta: a API informa o workspace em foco, não a aba; o id do foco é o
    // mesmo de `workspace.list`, que o evento traz em `workspaceListId`.
    if (!phoneTurns.has(sessionId)) {
      const focused = await orca.host.call('workspace.readContext')
      if (!event.workspaceListId || focused?.workspaceId !== event.workspaceListId) return
    }
    // Worker despachado por outro agente: o relato dele é para o coordenador, não para ser lido.
    if (await isWorker(sessionId, event.workspaceListId)) return
    const file = findSessionFile(sessionId)
    if (!file) return
    const reply = lastAssistantReply(await readFile(file, 'utf8'))
    if (!reply || history.some((item) => item.id === reply.id)) return
    const text = markdownToSpeech(reply.text)
    if (!text) return
    const reading: Reading = { id: reply.id, at: Date.now(), sessionId, text }
    await updateSources([reading], event.workspaceListId)
    await remember(reading)
    await speak(reading)
    await publish()
  })
}

/** Ambiente dos comandos de copiar e colar. */
function clipboardEnv(noDisplay: string): NodeJS.ProcessEnv {
  return LINUX ? { ...process.env, DISPLAY: x11Display(noDisplay) } : process.env
}

/** Texto copiado; vazio se o que foi copiado não é texto. */
function pasteText(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { env }, (error, stdout) => {
      // Código numérico: o comando rodou e não achou texto. Outro erro: ele nem rodou.
      if (error && typeof error.code !== 'number') reject(error)
      else resolve(error ? '' : stdout)
    })
  })
}

function x11Display(notFound: string): string {
  if (process.env.DISPLAY) return process.env.DISPLAY
  const socket = readdirSync(X11_SOCKET_DIR).find((name) => /^X\d+$/.test(name))
  if (!socket) throw new Error(notFound)
  return `:${socket.slice(1)}`
}

function listVoices(): VoiceOption[] {
  return ENGINES.flatMap((engine) =>
    existsSync(engine.dir)
      ? readdirSync(engine.dir)
          .filter((file) => file.endsWith(engine.ext))
          .sort()
          .map((file) => ({ engine: engine.id, engineLabel: engine.label, file, name: file.slice(0, -engine.ext.length), language: voiceLanguage(engine.id, file) }))
      : []
  )
}

/** Variáveis do contrato do run.sh para falar com a voz escolhida. */
function voiceEnv(voice: VoiceChoice): Record<string, string> {
  const engine = ENGINES.find((item) => item.id === voice.engine)
  if (!engine) return {}
  return { ORCA_VOICE_ENGINE: engine.id, [engine.env]: join(engine.dir, voice.file) }
}

function findSessionFile(sessionId: string): string | null {
  if (!/^[\w-]+$/.test(sessionId) || !existsSync(CLAUDE_PROJECTS_DIR)) return null
  for (const project of readdirSync(CLAUDE_PROJECTS_DIR)) {
    const file = join(CLAUDE_PROJECTS_DIR, project, `${sessionId}.jsonl`)
    if (existsSync(file)) return file
  }
  return null
}
