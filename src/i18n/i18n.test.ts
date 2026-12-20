import { assert, test } from 'orca/testing'
import { CATALOGS, messagesFor } from './index'

const keys = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, inner]) => keys(inner, `${prefix}${key}.`))
    : [`${prefix}${typeof value}`]

test('todos os catálogos têm as mesmas chaves do inglês', () => {
  for (const catalog of Object.values(CATALOGS)) assert.deepEqual(keys(catalog).sort(), keys(CATALOGS.en).sort())
})

test('idioma desconhecido cai no inglês e variantes de pt usam o português', () => {
  assert.equal(messagesFor('pt-BR').lang, 'pt-BR')
  assert.equal(messagesFor('pt-PT,pt;q=0.9').lang, 'pt-BR')
  assert.equal(messagesFor('en-US').lang, 'en')
  assert.equal(messagesFor('fr').lang, 'en')
  assert.equal(messagesFor(undefined).lang, 'en')
})
