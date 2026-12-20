import { assert, test } from 'orca/testing'
import { lastAssistantReply, mainAgentState, markdownToSpeech } from './speech-text'

const entry = (value: object) => JSON.stringify(value)

test('pega o último texto do agente principal, ignorando subagente e tool_use', () => {
  const jsonl = [
    entry({ type: 'assistant', uuid: 'a1', message: { content: [{ type: 'text', text: 'antiga' }] } }),
    entry({ type: 'user', uuid: 'u1', message: { content: 'oi' } }),
    entry({ type: 'assistant', uuid: 'a2', message: { content: [{ type: 'text', text: 'final' }] } }),
    entry({ type: 'assistant', uuid: 'a3', message: { content: [{ type: 'tool_use', name: 'Bash' }] } }),
    entry({ type: 'assistant', uuid: 's1', isSidechain: true, message: { content: [{ type: 'text', text: 'sub' }] } }),
    '{linha quebrada "assistant"'
  ].join('\n')
  assert.deepEqual(lastAssistantReply(jsonl), { id: 'a2', text: 'final' })
  assert.equal(lastAssistantReply(''), null)
})

test('tira código, tabela, links e marcações', () => {
  const markdown = [
    '### 1. Título',
    '',
    'Veja o [guia](https://exemplo.test/x) e `task valid`.',
    '',
    '```bash',
    'rm -rf segredo',
    '```',
    '',
    '| Dono | Item |',
    '|---|---|',
    '| agente | x |',
    '',
    '- **Item:** pronto',
    '---',
    'Fonte: https://exemplo.test/y'
  ].join('\n')
  assert.equal(
    markdownToSpeech(markdown),
    ['1. Título.', 'Veja o guia e task valid.', 'Item: pronto.', 'Fonte:'].join('\n')
  )
})

test('subagente terminando não conta como fim da resposta', () => {
  assert.equal(mainAgentState({ state: 'done', mainAgent: { state: 'working' } }), 'working')
  assert.equal(mainAgentState({ state: 'done', mainAgent: { state: 'done' } }), 'done')
  assert.equal(mainAgentState({ state: 'done' }), 'done')
})
