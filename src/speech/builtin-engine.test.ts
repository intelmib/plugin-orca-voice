import { assert, test } from 'orca/testing'
import { defaultVoice, parseMacosVoices, voiceFolder } from './builtin-engine'
import { VOICE_CATALOG } from './voice-catalog'

test('lista do macOS: só vozes em inglês e português, com nome de mais de uma palavra', () => {
  const listing = [
    'Luciana             pt_BR    # Olá, meu nome é Luciana.',
    'Samantha            en_US    # Hello! My name is Samantha.',
    'Eddy (English (US)) en_US    # Hello! My name is Eddy.',
    'Thomas              fr_FR    # Bonjour, je m’appelle Thomas.',
    ''
  ].join('\n')
  assert.deepEqual(
    parseMacosVoices(listing).map((voice) => voice.file),
    ['Luciana', 'Samantha', 'Eddy (English (US))']
  )
})

test('a voz padrão de cada idioma está no catálogo, e idioma sem voz usa a inglesa', () => {
  assert.equal(defaultVoice('pt-BR').file, 'pt_BR-faber-medium.onnx')
  assert.equal(defaultVoice('fr').file, 'en_US-lessac-medium.onnx')
  for (const lang of ['pt', 'en']) assert.ok(VOICE_CATALOG[defaultVoice(lang).file.replace('.onnx', '')])
})

test('a pasta da voz no repositório sai do nome dela', () => {
  assert.equal(voiceFolder('en_GB-jenny_dioco-medium'), 'en/en_GB/jenny_dioco/medium')
})
