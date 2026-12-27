import { defineCheck } from 'orca/testing'
import type { VoiceState } from './protocol'

// Dados de exemplo: `orca plugin check` desenha o painel com eles, e é deles que saem as capturas
// de tela da documentação (`orca plugin shot . --panel voice --scenario <nome>`). Nada aqui é real.
const MINUTE = 60_000
const garden = { id: 'garden', name: 'garden/spring', projectId: 'garden' }
const voices = ['Robin', 'Sky', 'Willow'].map((name) => ({ engine: 'piper', engineLabel: 'Piper', file: `${name.toLowerCase()}.onnx`, name, language: 'en' }))

const state = (speakingId: string | null): VoiceState => ({
  enabled: true,
  engine: { path: '', installing: false, error: null },
  speakingId,
  speakingOn: speakingId ? 'computer' : null,
  focused: garden,
  voices,
  downloadable: [],
  choice: { engine: 'piper', file: 'robin.onnx' },
  phone: { enabled: false, url: null, listeners: 0, error: null },
  history: [
    { id: 'calendar', at: Date.now() - 2 * MINUTE, agent: 'Codex', title: 'Garden calendar', workspace: garden, text: 'I added basil and mint to the March calendar. Each plant has a card showing when to water it and how much sunlight it needs.' },
    { id: 'seeds', at: Date.now() - 8 * MINUTE, agent: 'Codex', title: 'Seed list', workspace: garden, text: 'I sorted the seeds by planting season. You can filter the list by month or plant name.' },
    { id: 'beds', at: Date.now() - 21 * MINUTE, agent: 'Claude', title: 'Raised beds', workspace: garden, text: 'The raised bed plan now fits the south wall. Tomatoes go at the back so they do not shade the lettuce.' }
  ]
})

export default defineCheck({
  speaking: { requests: { 'voice.locale': () => state('calendar') } },
  silent: { requests: { 'voice.locale': () => state(null) } }
})
