import { assert, test } from 'orca/testing'
import { endlessWavHeader, wavToPcm } from './wav'

/** Um .wav mono de 16 bits com um bloco extra antes do áudio, como alguns motores gravam. */
function wav(rate: number, samples: number[]): Buffer {
  const header = endlessWavHeader(rate)
  const extra = Buffer.from('LIST\x03\x00\x00\x00abc\x00', 'latin1')
  const data = Buffer.alloc(8 + samples.length * 2)
  data.write('data', 0, 'latin1')
  data.writeUInt32LE(samples.length * 2, 4)
  samples.forEach((sample, index) => data.writeInt16LE(sample, 8 + index * 2))
  return Buffer.concat([header.subarray(0, 36), extra, data])
}

test('extrai as amostras do .wav e reamostra quando a taxa é outra', () => {
  assert.deepEqual([...wavToPcm(wav(22050, [1, -2, 3]), 22050)], [1, 0, 0xfe, 0xff, 3, 0])
  const half = wavToPcm(wav(44100, [0, 100, 200, 300]), 22050)
  assert.deepEqual([half.readInt16LE(0), half.readInt16LE(2)], [0, 200])
  assert.throws(() => wavToPcm(Buffer.from('not audio at all'), 22050))
})

test('o cabeçalho do fluxo declara PCM mono de 16 bits sem tamanho', () => {
  const header = endlessWavHeader(22050)
  assert.equal(header.length, 44)
  assert.equal(header.readUInt32LE(24), 22050)
  assert.equal(header.readUInt32LE(40), 0xffffffff)
})
