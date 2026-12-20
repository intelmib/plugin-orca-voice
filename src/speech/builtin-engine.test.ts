import { assert, test } from 'orca/testing'
import { parseMacosVoices } from './builtin-engine'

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
