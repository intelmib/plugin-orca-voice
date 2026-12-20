import { assert, test } from 'orca/testing'
import { pluginKey } from './plugin-key'

test('plugin carregado da pasta usa o publicador local', () => {
  assert.equal(pluginKey('file:///home/dev/plugin-orca-voice/plugin/src/worker.ts'), 'local.voice')
})

test('plugin instalado usa o publicador da pasta de instalação', () => {
  const hash = 'a'.repeat(64)
  assert.equal(pluginKey(`file:///home/u/.config/orca/plugins/acme.voice/${hash}/src/worker.ts`), 'acme.voice')
})
