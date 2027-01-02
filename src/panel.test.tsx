import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'

test('baixar áudio pede o arquivo ao worker e mostra onde foi salvo', async () => {
  const state = { enabled: true, engine: { path: '/x/run.sh', installing: false, error: null }, speakingId: null, voices: [], downloadable: [], choice: { engine: 'piper', file: 'a.onnx' }, phone: { enabled: false, url: null, listeners: 0, error: null }, history: [{ id: 'r1', at: 1, agent: 'Codex', title: 'Revisão do painel', text: 'Resposta lida.' }] }
  const asked: string[] = []
  const host = mockHost({
    requests: {
      'voice.locale': () => state,
      'voice.download': ({ id }) => {
        asked.push(id)
        return { path: '/home/u/Downloads/orca-voice-x.wav' }
      }
    }
  })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  assert.ok(view.find({ text: 'Codex · Revisão do painel' }))
  await view.press({ text: 'Baixar áudio' })
  assert.deepEqual(asked, ['r1'])
  assert.ok(view.find({ text: /Áudio salvo em \/home\/u\/Downloads\/orca-voice-x\.wav/ }))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('exemplo de voz mostra Tocando e vira botão de parar', async () => {
  const voice = { engine: 'piper', engineLabel: 'Piper', file: 'a.onnx', name: 'a', language: 'pt' }
  const idle = { enabled: true, engine: { path: '/x/run.sh', installing: false, error: null }, speakingId: null, voices: [voice], downloadable: [], choice: { engine: 'piper', file: 'a.onnx' }, phone: { enabled: false, url: null, listeners: 0, error: null }, history: [] }
  const host = mockHost({
    requests: {
      'voice.locale': () => idle,
      'voice.sample': () => ({ ...idle, speakingId: 'sample:piper:a.onnx' }),
      'voice.stop': () => idle
    }
  })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  await view.select({ label: 'Seções do Voice for Orca' }, 'vozes')
  await view.press({ label: 'Ouvir exemplo de a' })
  assert.ok(view.find({ text: 'Tocando' }))
  await view.press({ label: 'Parar exemplo de a' })
  assert.equal(view.find({ text: 'Tocando' }), null)
  // A fala acabou sozinha: o worker avisa e a linha volta ao normal.
  await view.press({ label: 'Ouvir exemplo de a' })
  await view.post('voice.changed', idle)
  assert.equal(view.find({ text: 'Tocando' }), null)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('em inglês o painel usa o catálogo inglês', async () => {
  const state = { enabled: true, engine: { path: '/x/run.sh', installing: false, error: null }, speakingId: null, voices: [], downloadable: [], choice: { engine: 'piper', file: 'a.onnx' }, phone: { enabled: false, url: null, listeners: 0, error: null }, history: [] }
  const asked: string[] = []
  const host = mockHost({ requests: { 'voice.locale': ({ locale }) => (asked.push(locale), state) } })
  const view = await mount(panel, { host, locale: 'en-US' })
  assert.deepEqual(asked, ['en-US'])
  assert.ok(view.find({ text: 'Silent' }))
  assert.ok(view.find({ text: 'Read chat from copied ID' }))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('filtra leituras por worktree, projeto e busca sem misturar projetos', async () => {
  const focused = { id: 'a', name: 'voice/w', projectId: 'voice' }
  const history = [focused, { ...focused, id: 'b', name: 'voice/main' }, { id: 'c', name: 'tools/w', projectId: 'tools' }]
    .map((workspace) => ({ id: workspace.id, at: 1, workspace, agent: 'Claude', title: 'Sessão ' + workspace.id, text: 'Resposta ' + workspace.id }))
  const state = { focused, history, enabled: true, engine: { path: '/x/run.sh' }, voices: [], downloadable: [], choice: {}, phone: {} }
  const host = mockHost({ requests: { 'voice.locale': () => state } })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  const filter = { label: 'Filtrar leituras' }
  const search = { label: 'Buscar leituras' }
  assert.ok(view.find({ text: 'tools/w' }))
  await view.select(filter, 'workspace')
  assert.ok(view.find({ text: 'voice/w' }))
  assert.equal(view.find({ text: 'voice/main' }), null)
  await view.select(filter, 'project')
  assert.ok(view.find({ text: 'voice/main' }))
  assert.equal(view.find({ text: 'tools/w' }), null)
  await view.type(search, 'MAIN')
  assert.equal(view.find({ text: 'voice/w' }), null)
  assert.ok(view.find({ text: 'Resposta b' }))
  await view.type(search, 'Sessão c', { replace: true })
  assert.ok(view.find({ text: 'Nenhuma leitura encontrada' }))
  await view.select(filter, 'all')
  assert.ok(view.find({ text: 'Resposta c' }))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('mostra onde a fala sai e muda para o celular quando ele está ouvindo', async () => {
  const base = { enabled: true, engine: { path: '/x/run.sh', installing: false, error: null }, voices: [], downloadable: [], choice: { engine: 'piper', file: 'a.onnx' }, history: [] }
  const phone = { enabled: true, url: null, listeners: 1, error: null }
  const onComputer = { ...base, phone, speakingId: 'r1', speakingOn: 'computer' }
  let switched = 0
  const host = mockHost({
    requests: {
      'voice.locale': () => onComputer,
      'voice.switch': () => (switched++, { ...onComputer, speakingOn: 'phone' })
    }
  })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  assert.ok(view.find({ text: 'Falando no PC' }))
  await view.press({ text: 'Mudar para o celular' })
  assert.equal(switched, 1)
  assert.ok(view.find({ text: 'Falando no celular' }))
  assert.ok(view.find({ text: 'Mudar para o PC' }))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('vozes: mostra as do idioma da interface, troca pelo seletor e baixa mostrando andamento e falha', async () => {
  const cadu = { name: 'pt_BR-cadu-medium', language: 'pt', bytes: 63_221_984, downloading: false, error: null }
  const siwis = { ...cadu, name: 'fr_FR-siwis-medium', language: 'fr' }
  const installed = (file: string, language: string) => ({ engine: 'piper', engineLabel: 'Piper', file, name: file, language })
  const base = { enabled: true, engine: { path: '', installing: false, error: null }, speakingId: null, voices: [installed('faber', 'pt'), installed('lessac', 'en')], downloadable: [cadu, siwis], choice: { engine: 'piper', file: 'faber' }, phone: { enabled: false, url: null, listeners: 0, error: null }, history: [] }
  const asked: string[] = []
  const host = mockHost({
    requests: {
      'voice.locale': () => base,
      'voice.install': ({ name }) => (asked.push(name), { ...base, downloadable: [{ ...cadu, downloading: true }, siwis] })
    }
  })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  await view.select({ label: 'Seções do Voice for Orca' }, 'vozes')
  assert.ok(view.find({ text: 'pt_BR-cadu-medium' }))
  assert.ok(view.find({ text: 'Para baixar' }))
  assert.equal(view.find({ text: 'lessac' }), null)
  assert.equal(view.find({ text: 'fr_FR-siwis-medium' }), null)
  await view.press({ text: 'Baixar (63 MB)' })
  assert.deepEqual(asked, ['pt_BR-cadu-medium'])
  assert.ok(view.find({ text: 'Baixando…' }))
  await view.post('voice.changed', { ...base, downloadable: [{ ...cadu, error: 'HTTP 500' }, siwis] })
  assert.ok(view.find({ text: 'Não foi possível baixar: HTTP 500' }))
  await view.select({ label: 'Idioma das vozes' }, 'fr')
  assert.ok(view.find({ text: 'fr_FR-siwis-medium' }))
  assert.equal(view.find({ text: 'pt_BR-cadu-medium' }), null)
  // A voz em uso continua à vista.
  assert.ok(view.find({ text: 'faber' }))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('ler chat do ID copiado: mostra a leitura mesmo com filtro e avisa quando falha', async () => {
  const empty = { focused: null, enabled: false, engine: { path: '', installing: false, error: null }, speakingId: null, voices: [], downloadable: [], choice: {}, phone: {}, history: [] }
  const reading = { id: 'r1', at: 1, agent: 'codex', title: 'Outro chat', text: 'Última resposta.' }
  let copied = false
  const host = mockHost({
    requests: {
      'voice.locale': () => empty,
      'voice.readCopied': () => {
        if (!copied) throw new Error('copie antes o ID')
        return { ...empty, history: [reading] }
      }
    }
  })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  await view.press({ text: 'Ler chat do ID copiado' })
  assert.ok(view.find({ text: /Não foi possível ler: .*copie antes o ID/ }))
  await view.select({ label: 'Filtrar leituras' }, 'workspace')
  copied = true
  await view.press({ text: 'Ler chat do ID copiado' })
  assert.ok(view.find({ text: 'Última resposta.' }))
  assert.equal(view.find({ text: /Não foi possível ler/ }), null)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('clicar no aviso de fala, no topo ou no cartão, para a fala', async () => {
  const idle = { focused: null, enabled: true, engine: { path: '', installing: false, error: null }, speakingId: null, speakingOn: null, voices: [], downloadable: [], choice: {}, phone: {}, history: [{ id: 'r1', at: 1, text: 'Resposta.' }] }
  const speaking = { ...idle, speakingId: 'r1', speakingOn: 'computer' }
  let stopped = 0
  const host = mockHost({ requests: { 'voice.locale': () => speaking, 'voice.stop': () => (stopped++, idle) } })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  for (const text of ['Falando no PC', 'Falando']) {
    await view.post('voice.changed', speaking)
    await view.press({ text })
    assert.equal(view.find({ text }), null)
  }
  assert.equal(stopped, 2)
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('aba Celular mostra onde baixar o app e o que ele precisa, mesmo com o fluxo desligado', async () => {
  const state = { focused: null, enabled: true, engine: { path: '', installing: false, error: null }, speakingId: null, voices: [], downloadable: [], choice: {}, phone: { enabled: false, url: null, listeners: 0, error: null }, history: [] }
  const host = mockHost({ requests: { 'voice.locale': () => state }, results: { 'shell.openExternal': { opened: true } } })
  const view = await mount(panel, { host, locale: 'pt-BR' })
  await view.select({ label: 'Seções do Voice for Orca' }, 'celular')
  await view.press({ text: 'Baixar o app Android' })
  assert.deepEqual(host.callsOf('shell.openExternal'), [{ url: 'https://github.com/intelmib/plugin-orca-voice/releases' }])
  assert.deepEqual(view.refusals, [])
  assert.ok(view.find({ text: /NetBird ligado no computador e no celular/ }))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})
