// Painel do Voice for Orca: liga/desliga, para a fala e lista as leituras já feitas.
import {
  atom,
  Badge,
  Button,
  Card,
  Code,
  env,
  EmptyState,
  Heading,
  host,
  IconButton,
  Image,
  Input,
  List,
  ListItem,
  plugin,
  read,
  RadioGroup,
  RelativeTime,
  Row,
  Select,
  set,
  Stack,
  Switch,
  Tab,
  Tabs,
  Text,
  type PanelContext
} from 'orca'
import { messagesFor } from './i18n'
import { languageOf } from './speech/language'
import { qrText } from './phone/qr-code'
import type { VoiceOption, VoiceState } from './protocol'

// Textos no idioma da interface do Orca.
const t = () => messagesFor(env.locale).panel

const scope = atom('all')
const query = atom('')
/** Idioma das vozes mostradas; vazio = o da interface do Orca. */
const voiceLanguage = atom('')
const state = atom<VoiceState>({ focused: null, enabled: false, engine: { path: '', installing: false, error: null }, speakingId: null, speakingOn: null, history: [], voices: [], downloadable: [], choice: { engine: '', file: '' }, phone: { enabled: false, url: null, listeners: 0, error: null } })
const BYTES_PER_MB = 1_000_000
// A loja do Orca só leva o plugin; o APK fica nas versões do repositório.
const ANDROID_APP_URL = 'https://github.com/intelmib/plugin-orca-voice/releases'
/** Aviso logo abaixo do endereço do celular: copiado ou erro. */
const copyNotice = atom('')

async function copyPhoneUrl(): Promise<void> {
  try {
    await plugin.request('voice.phone.copy')
    set(copyNotice, t().addressCopied)
  } catch (error) {
    set(copyNotice, t().copyFailed((error as Error).message))
  }
}

async function renewPhoneToken(): Promise<void> {
  try {
    apply(await plugin.request('voice.phone.renew'))
    set(copyNotice, t().tokenRenewed)
  } catch (error) {
    set(copyNotice, t().renewFailed((error as Error).message))
  }
}

// Resultado do último download, mostrado no cartão da leitura baixada.
const notice = atom<{ id: string; text: string } | null>(null)

/** Nome do idioma na língua da interface. */
function languageName(code: string): string {
  const name = new Intl.DisplayNames([env.locale], { type: 'language' }).of(code) ?? code
  return name.charAt(0).toLocaleUpperCase(env.locale) + name.slice(1)
}

/** Idioma da interface, se houver voz nele; senão inglês, o mesmo da voz padrão. */
function interfaceLanguage(available: string[]): string {
  const code = languageOf(env.locale)
  return available.includes(code) ? code : 'en'
}

const apply = (next: VoiceState) => set(state, next)

/** Por que o último pedido de ler o chat copiado falhou; vazio se deu certo. */
const readCopiedError = atom('')

async function readCopied(): Promise<void> {
  set(readCopiedError, '')
  try {
    apply(await plugin.request('voice.readCopied'))
    // A leitura nova pode ser de outro projeto: sem filtro ela aparece no topo.
    set(scope, 'all')
    set(query, '')
  } catch (error) {
    set(readCopiedError, t().readCopiedFailed((error as Error).message))
  }
}

async function download(id: string): Promise<void> {
  try {
    const { path } = await plugin.request('voice.download', { id })
    set(notice, { id, text: t().audioSaved(path) })
  } catch (error) {
    set(notice, { id, text: t().audioSaveFailed((error as Error).message) })
  }
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('voice.changed', apply))
  // O pedido informa o idioma ao worker e devolve o estado já nesse idioma.
  void plugin.request('voice.locale', { locale: env.locale }).then(apply)
}

/** Aviso amarelo de fala em andamento; clicar nele para a fala (o selo do Orca não aceita clique). */
function SpeakingButton({ children }: { children: string }) {
  return (
    <Button icon="stop" size="sm" tone="warning" tooltip={t().stopSpeaking} onPress={() => void plugin.request('voice.stop').then(apply)}>
      {children}
    </Button>
  )
}

export default function Panel() {
  const { enabled, engine, speakingId, speakingOn, history, focused, voices, downloadable, choice, phone } = read(state)
  const inUse = (voice: VoiceOption) => choice.engine === voice.engine && choice.file === voice.file
  // O worker identifica a fala de um exemplo como `sample:<motor>:<arquivo>`.
  const sampling = (voice: VoiceOption) => speakingId === `sample:${voice.engine}:${voice.file}`
  const languages = [...new Set([...voices.map((voice) => voice.language), ...downloadable.map((voice) => voice.language)])]
    .filter((code) => code !== null)
    .map((value) => ({ value, label: languageName(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, env.locale))
  const language = read(voiceLanguage) || interfaceLanguage(languages.map(({ value }) => value))
  // A voz em uso aparece sempre, mesmo sendo de outro idioma.
  const shown = voices.filter((voice) => inUse(voice) || voice.language === null || voice.language === language)
  const engines = [...new Set(shown.map((voice) => voice.engineLabel))]
  const toDownload = downloadable.filter((voice) => voice.language === language)
  const message = read(notice)
  const copied = read(copyNotice)
  const copiedError = read(readCopiedError)
  const m = t()
  const onPhone = speakingOn === 'phone'
  const selected = read(scope)
  const search = read(query).trim().toLowerCase()
  const readings = history.filter(({ workspace, agent, title, text }) => {
    if (selected === 'workspace' && (!focused || workspace?.id !== focused.id)) return false
    if (selected === 'project' && (!focused?.projectId || workspace?.projectId !== focused.projectId)) return false
    return !search || [workspace?.name, agent, title, text].some((value) => value?.toLowerCase().includes(search))
  })
  return (
    <Stack gap="md">
      <Row align="center" gap="sm">
        <Image src="assets/icon.png" alt="" size="xs" fit="contain" />
        <Heading>{messagesFor(env.locale).name}</Heading>
      </Row>
      <Row align="center" gap="xs" wrap>
        {speakingId ? <SpeakingButton>{onPhone ? m.speakingOnPhone : m.speakingOnComputer}</SpeakingButton> : <Badge>{m.silent}</Badge>}
        {/* Para o celular só dá para mudar com ele ouvindo. */}
        <Button
          icon="refresh"
          size="sm"
          variant="ghost"
          disabled={!speakingId || (!onPhone && phone.listeners === 0)}
          onPress={() => void plugin.request('voice.switch').then(apply)}
        >
          {onPhone ? m.switchToComputer : m.switchToPhone}
        </Button>
      </Row>
      {engine.installing ? (
        <Text muted>{m.downloadingVoice}</Text>
      ) : engine.error ? (
        <Stack gap="sm">
          <Text tone="danger">{m.noVoice(engine.error)}</Text>
          {engine.path ? (
            <Input
              label={m.enginePathLabel}
              defaultValue={engine.path}
              placeholder={m.enginePathPlaceholder}
              onSubmit={(path) => void plugin.request('voice.engine.set', { path }).then(apply)}
            />
          ) : null}
        </Stack>
      ) : null}
      <Switch
        label={m.readAloud}
        checked={enabled}
        onChange={() => void plugin.request('voice.toggle').then(apply)}
      />
      <Tabs label={m.tabsLabel} defaultValue="leituras">
        <Tab value="leituras" label={m.tabReadings}>
          <Stack gap="md">
              <Stack gap="xs">
                <Row>
                  <Button icon="play" size="sm" tooltip={m.readCopiedHint} onPress={() => void readCopied()}>
                    {m.readCopied}
                  </Button>
                </Row>
                {copiedError ? <Text tone="danger" size="xs">{copiedError}</Text> : null}
              </Stack>
              <RadioGroup label={m.scope} labelHidden orientation="horizontal" value={selected}
                options={[
                  { value: 'workspace', label: m.workspace },
                  { value: 'project', label: m.project },
                  { value: 'all', label: m.all }
                ]}
                onChange={(value) => set(scope, value)}
              />
              <Input type="search" label={m.search} labelHidden placeholder={m.search}
                value={read(query)} onChange={(value) => set(query, value)} />
              {history.length === 0 ? (
                <EmptyState title={m.emptyTitle} description={m.emptyDescription} />
              ) : readings.length === 0 ? (
                <EmptyState title={m.noResults} />
              ) : (
                readings.map((entry) => (
                  <Card key={entry.id}>
                    <Stack gap="xs">
                      {entry.workspace ? <Text size="xs" tone="accent" weight="semibold">{entry.workspace.name}</Text> : null}
                      {entry.agent || entry.title ? (
                        <Text weight="semibold" size="sm">{[entry.agent, entry.title].filter(Boolean).join(' · ')}</Text>
                      ) : null}
                      <Row justify="between">
                        <Text muted size="xs">
                          <RelativeTime at={entry.at} />
                        </Text>
                        {speakingId === entry.id ? <SpeakingButton>{m.speaking}</SpeakingButton> : null}
                      </Row>
                      <Text size="sm">{entry.text}</Text>
                      <Row gap="xs">
                        <Button
                          icon="refresh"
                          onPress={() => void plugin.request('voice.repeat', { id: entry.id }).then(apply)}
                        >
                          {m.repeat}
                        </Button>
                        <Button variant="ghost" icon="download" onPress={() => void download(entry.id)}>
                          {m.download}
                        </Button>
                      </Row>
                      {message?.id === entry.id ? (
                        <Text tone="accent" size="xs">
                          {message.text}
                        </Text>
                      ) : null}
                    </Stack>
                  </Card>
                ))
              )}
          </Stack>
        </Tab>
        <Tab value="vozes" label={m.tabVoices}>
          <Stack gap="md">
              {languages.length > 1 ? (
                <Select label={m.voiceLanguage} value={language} options={languages} onChange={(value) => set(voiceLanguage, value)} />
              ) : null}
              {engines.map((engine) => (
                <Stack key={engine} gap="xs">
                  <Text muted size="xs" weight="semibold">
                    {engine}
                  </Text>
                <List label={engine}>
                  {shown
                    .filter((voice) => voice.engineLabel === engine)
                    .map((voice) => (
                      <ListItem key={voice.file} current={inUse(voice)}>
                        <Row justify="between" align="center">
                          <Row gap="xs" align="center">
                            <Text size="sm" weight={inUse(voice) ? 'semibold' : 'regular'}>
                              {voice.name}
                            </Text>
                            {inUse(voice) ? <Badge tone="accent">{m.inUse}</Badge> : null}
                        {sampling(voice) ? <Badge tone="warning">{m.playing}</Badge> : null}
                          </Row>
                          <Row gap="xs" align="center">
                          <IconButton
                          icon={sampling(voice) ? 'stop' : 'play'}
                          label={sampling(voice) ? m.stopSampleOf(voice.name) : m.playSampleOf(voice.name)}
                          tooltip={sampling(voice) ? m.stopSample : m.playSample}
                          variant="ghost"
                          tone={sampling(voice) ? 'warning' : undefined}
                          onPress={() =>
                            void (sampling(voice) ? plugin.request('voice.stop') : plugin.request('voice.sample', voice)).then(apply)
                          }
                        />
                          {inUse(voice) ? null : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onPress={() => void plugin.request('voice.select', voice).then(apply)}
                            >
                              {m.use}
                            </Button>
                          )}
                          </Row>
                        </Row>
                      </ListItem>
                    ))}
                </List>
                </Stack>
              ))}
              {toDownload.length > 0 ? (
                  <Stack gap="xs">
                    <Text muted size="xs" weight="semibold">
                      {m.toDownload}
                    </Text>
                    <List label={m.toDownload}>
                      {toDownload.map((voice) => (
                        <ListItem key={voice.name}>
                          <Row justify="between" align="center">
                            <Text size="sm">{voice.name}</Text>
                            {voice.downloading ? (
                              <Badge tone="warning">{m.downloadingThisVoice}</Badge>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                icon="download"
                                tooltip={m.downloadVoiceOf(voice.name)}
                                onPress={() => void plugin.request('voice.install', { name: voice.name }).then(apply)}
                              >
                                {m.downloadVoice(Math.round(voice.bytes / BYTES_PER_MB))}
                              </Button>
                            )}
                          </Row>
                          {voice.error ? (
                            <Text tone="danger" size="xs">
                              {m.voiceDownloadFailed(voice.error)}
                            </Text>
                          ) : null}
                        </ListItem>
                      ))}
                    </List>
                  </Stack>
              ) : null}
          </Stack>
        </Tab>
        <Tab value="celular" label={m.tabPhone}>
          <Stack gap="md">
            <Switch
              label={m.streamToPhone}
              checked={phone.enabled}
              onChange={() => void plugin.request('voice.phone.toggle').then(apply)}
            />
            <Stack gap="xs">
              <Text muted size="sm">{m.phoneNeeds}</Text>
              <Row>
                <Button icon="download" size="sm" onPress={() => void host.call('shell.openExternal', { url: ANDROID_APP_URL })}>
                  {m.downloadApp}
                </Button>
              </Row>
            </Stack>
            {phone.error ? <Text tone="danger">{m.streamFailed(phone.error)}</Text> : null}
            {phone.url ? (
              <Stack gap="xs">
                <Row justify="between">
                  <Text size="sm">{m.scanHint}</Text>
                  <Badge tone={phone.listeners > 0 ? 'success' : 'neutral'}>
                    {phone.listeners > 0 ? m.listening(phone.listeners) : m.nobodyListening}
                  </Badge>
                </Row>
                <Code block>{qrText(phone.url, env.theme.colorScheme === 'dark')}</Code>
                <Text size="sm">{m.browserHint}</Text>
                <Code block>{phone.url}</Code>
                <Row gap="xs" align="center">
                  <Button icon="copy" size="sm" onPress={() => void copyPhoneUrl()}>
                    {m.copy}
                  </Button>
                  <Button icon="refresh" size="sm" variant="ghost" onPress={() => void renewPhoneToken()}>
                    {m.renewToken}
                  </Button>
                  {copied ? (
                    <Text tone="accent" size="xs">
                      {copied}
                    </Text>
                  ) : null}
                </Row>
                <Text muted size="xs">
                  {m.phoneHelp}
                </Text>
              </Stack>
            ) : null}
          </Stack>
        </Tab>
      </Tabs>
    </Stack>
  )
}
