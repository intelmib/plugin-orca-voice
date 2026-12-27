import { assert, test } from 'orca/testing'
import { defaultVoice, parseMacosVoices, voiceFolder } from './builtin-engine'
import { voiceLanguage } from './language'
import { VOICE_CATALOG } from './voice-catalog'

test('lista do macOS: vozes de todos os idiomas, com nome de mais de uma palavra', () => {
  const listing = [
    'Luciana             pt_BR    # Olá, meu nome é Luciana.',
    'Samantha            en_US    # Hello! My name is Samantha.',
    'Eddy (English (US)) en_US    # Hello! My name is Eddy.',
    'Thomas              fr_FR    # Bonjour, je m’appelle Thomas.',
    ''
  ].join('\n')
  assert.deepEqual(
    parseMacosVoices(listing).map((voice) => [voice.file, voice.language]),
    [['Luciana', 'pt'], ['Samantha', 'en'], ['Eddy (English (US))', 'en'], ['Thomas', 'fr']]
  )
})

test('a voz padrão é a do idioma da interface, e idioma sem voz usa a inglesa', () => {
  assert.equal(defaultVoice('pt-BR').file, 'pt_BR-faber-medium.onnx')
  assert.equal(defaultVoice('fr').file, 'fr_FR-siwis-medium.onnx')
  assert.equal(defaultVoice('nb-NO').file, 'no_NO-nvcc-medium.onnx')
  assert.equal(defaultVoice('ja').file, 'en_US-lessac-medium.onnx')
  for (const lang of ['de', 'en', 'es', 'fr', 'pt']) assert.ok(VOICE_CATALOG[defaultVoice(lang).file.replace('.onnx', '')])
})

test('o idioma da voz sai do arquivo, inclusive no Kokoro do script próprio', () => {
  assert.equal(voiceLanguage('piper', 'es_MX-ald-medium.onnx'), 'es')
  assert.equal(voiceLanguage('kokoro', 'pf_dora.bin'), 'pt')
})

test('a pasta da voz no repositório sai do nome dela', () => {
  assert.equal(voiceFolder('en_GB-jenny_dioco-medium'), 'en/en_GB/jenny_dioco/medium')
})
