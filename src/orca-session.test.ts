import { assert, test } from 'orca/testing'
import { lastReplyText, orcaIdFromError, parseSessionId } from './orca-session'

const UUID = '8b530959-6efc-4e4f-9d2f-2d2ac0b9fce5'

test('aceita o ID do Orca e o ID do agente, e recusa outro texto copiado', () => {
  assert.equal(parseSessionId(` ${UUID}\n`), UUID)
  assert.equal(parseSessionId(`orca_session_id:${UUID}`), UUID)
  assert.equal(parseSessionId('orca_session_id:codex_9eef9b4f_0e0b'), 'codex_9eef9b4f_0e0b')
  for (const text of ['', 'minha-senha-123', `veja ${UUID}`, 'orca_session_id:--help', 'orca_session_id:']) {
    assert.equal(parseSessionId(text), null)
  }
})

test('pega a última mensagem do agente, pulando ferramentas e mensagens da pessoa', () => {
  const entries = [
    { kind: 'message', role: 'assistant', text: 'antiga' },
    { kind: 'message', role: 'assistant', text: ' final ' },
    { kind: 'message', role: 'user', text: 'ok' },
    { kind: 'tool' }
  ]
  assert.equal(lastReplyText(entries), 'final')
  assert.equal(lastReplyText([{ kind: 'tool' }]), null)
})

test('acha o ID do Orca no aviso da CLI', () => {
  assert.equal(orcaIdFromError(`x is the agent's own conversation id. Address it as orca_session_id:${UUID}.`), UUID)
  assert.equal(orcaIdFromError('No agent x'), null)
})
