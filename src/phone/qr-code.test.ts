import { createHash } from 'node:crypto'
import { assert, test } from 'orca/testing'
import { qrMatrix, qrText } from './qr-code'

const ADDRESS = 'http://100.1.2.3:8335/0123456789abcdef/'
// Conferido módulo a módulo contra a biblioteca qrcode-generator 1.4.4 (versão 3, nível L, máscara 0).
const ADDRESS_MATRIX_SHA256 = '8be969b6483d72a30a735a9a0f43e10866df75cb053733678c91bca01d4fbb7e'

test('o QR code do endereço bate com a matriz de referência', () => {
  const rows = qrMatrix(ADDRESS).map((row) => row.map(Number).join('')).join('\n')
  assert.equal(createHash('sha256').update(rows).digest('hex'), ADDRESS_MATRIX_SHA256)
})

test('no tema escuro o desenho é o negativo do tema claro', () => {
  const negative: Record<string, string> = { '█': ' ', ' ': '█', '▀': '▄', '▄': '▀', '\n': '\n' }
  const light = qrText(ADDRESS, false)
  const dark = qrText(ADDRESS, true)
  // A última linha tem só meia fileira de módulos; a outra metade é margem.
  const body = (text: string) => text.slice(0, text.lastIndexOf('\n'))
  assert.equal([...body(light)].map((char) => negative[char]).join(''), body(dark))
})

test('endereço longo demais é recusado', () => {
  assert.throws(() => qrMatrix('x'.repeat(200)))
})
