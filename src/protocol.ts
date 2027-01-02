// Contrato painel <-> worker, declarado uma vez: src/panel.tsx e src/worker.ts leem daqui.
export {}

export type Workspace = { id: string; name: string; projectId: string | null }

/** Uma leitura já feita; `text` vem cortado para caber na mensagem ao painel. */
export type VoiceEntry = { id: string; at: number; text: string; agent?: string | null; title?: string | null; workspace?: Workspace | null }
/** Uma voz instalada: `engine` é o motor e `file` o arquivo do modelo. */
export type VoiceOption = { engine: string; engineLabel: string; file: string; name: string; language: string | null }
/** Uma voz do catálogo ainda não instalada; `error` é o motivo de o último download ter falhado. */
export type DownloadableVoice = { name: string; language: string; bytes: number; downloading: boolean; error: string | null }
export type VoiceChoice = { engine: string; file: string }
/** Fluxo de áudio para o celular; `url` só existe com o fluxo no ar. */
/** Onde uma fala sai: no alto-falante do computador ou no celular que está ouvindo. */
export type Output = 'computer' | 'phone'
export type PhoneState = { enabled: boolean; url: string | null; listeners: number; error: string | null }
/**
 * Motor de voz: `path` é o script configurado (vazio = voz embutida), `installing` avisa que a
 * voz embutida está sendo baixada e `error` diz por que não dá para falar.
 */
export type EngineState = { path: string; installing: boolean; error: string | null }
export type VoiceState = {
  enabled: boolean
  engine: EngineState
  speakingId: string | null
  /** Onde a fala em andamento está saindo; `null` em silêncio. */
  speakingOn: Output | null
  focused: Workspace | null
  history: VoiceEntry[]
  voices: VoiceOption[]
  /** Vozes que dá para baixar; vazio com script de voz próprio e no macOS. */
  downloadable: DownloadableVoice[]
  /** Voz que o plugin usa para ler. */
  choice: VoiceChoice
  phone: PhoneState
}

declare module 'orca' {
  interface PluginRequests {
    /** Informa o idioma da interface do Orca, para o worker falar a mesma língua do painel. */
    'voice.locale': { input: { locale: string }; output: VoiceState }
    'voice.toggle': { output: VoiceState }
    'voice.stop': { output: VoiceState }
    /** Recomeça a fala em andamento no outro lugar (computador ou celular); vale só para ela. */
    'voice.switch': { output: VoiceState }
    /** Liga ou desliga o fluxo de áudio para o celular. */
    'voice.phone.toggle': { output: VoiceState }
    /** Troca o código de acesso do fluxo; o endereço anterior deixa de funcionar. */
    'voice.phone.renew': { output: VoiceState }
    /** Copia para a área de transferência do computador o endereço de pareamento. */
    'voice.phone.copy': { output: { copied: boolean } }
    /** Guarda o caminho do script de voz. */
    'voice.engine.set': { input: { path: string }; output: VoiceState }
    /** Lê a última resposta da conversa cujo ID está na área de transferência do computador. */
    'voice.readCopied': { output: VoiceState }
    'voice.repeat': { input: { id: string }; output: VoiceState }
    /** Passa a ler as respostas com esta voz. */
    'voice.select': { input: VoiceChoice; output: VoiceState }
    /** Começa a baixar uma voz do catálogo; o andamento chega por `voice.changed`. */
    'voice.install': { input: { name: string }; output: VoiceState }
    /** Fala uma frase curta com esta voz, sem mudar a escolha. */
    'voice.sample': { input: VoiceChoice; output: VoiceState }
    /** Copia o áudio da leitura para a pasta de downloads e devolve o caminho. */
    'voice.download': { input: { id: string }; output: { path: string } }
  }
  interface PluginPanelEvents {
    'voice.changed': VoiceState
  }
}
