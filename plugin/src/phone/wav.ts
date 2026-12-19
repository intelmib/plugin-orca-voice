// WAV em JavaScript puro: o fluxo para o celular é PCM dentro de um WAV sem fim, e cada
// leitura (.wav do motor de voz) entra nele sem programa externo de conversão.
const HEADER_BYTES = 44
const PCM_FORMAT = 1
const BITS = 16
const BYTES_PER_SAMPLE = BITS / 8
// Tamanho "desconhecido": o tocador segue lendo enquanto a conexão durar.
const ENDLESS = 0xffffffff

/** Cabeçalho de um WAV mono de 16 bits sem tamanho definido. */
export function endlessWavHeader(sampleRate: number): Buffer {
  const header = Buffer.alloc(HEADER_BYTES)
  header.write('RIFF', 0, 'latin1')
  header.writeUInt32LE(ENDLESS, 4)
  header.write('WAVEfmt ', 8, 'latin1')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(PCM_FORMAT, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * BYTES_PER_SAMPLE, 28)
  header.writeUInt16LE(BYTES_PER_SAMPLE, 32)
  header.writeUInt16LE(BITS, 34)
  header.write('data', 36, 'latin1')
  header.writeUInt32LE(ENDLESS, 40)
  return header
}

/** Amostras PCM 16 bits mono de um .wav, na taxa `sampleRate` (reamostra se o arquivo tiver outra). */
export function wavToPcm(wav: Buffer, sampleRate: number): Buffer {
  if (wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') throw new Error('not a WAV file')
  let rate = 0
  for (let offset = 12; offset + 8 <= wav.length; ) {
    const id = wav.toString('latin1', offset, offset + 4)
    const size = wav.readUInt32LE(offset + 4)
    const start = offset + 8
    if (id === 'fmt ') {
      if (wav.readUInt16LE(start) !== PCM_FORMAT || wav.readUInt16LE(start + 2) !== 1 || wav.readUInt16LE(start + 14) !== BITS)
        throw new Error('WAV must be 16-bit mono PCM')
      rate = wav.readUInt32LE(start + 4)
    }
    if (id === 'data') {
      if (!rate) break
      // Motores que gravam em fluxo deixam o tamanho errado: vale o que o arquivo realmente tem.
      const end = Math.min(wav.length, start + size)
      return resample(wav.subarray(start, end - ((end - start) % BYTES_PER_SAMPLE)), rate, sampleRate)
    }
    // Blocos têm tamanho par; um byte de enchimento segue os ímpares.
    offset = start + size + (size % 2)
  }
  throw new Error('WAV without audio')
}

/** Reamostragem por interpolação linear: suficiente para fala. */
function resample(pcm: Buffer, from: number, to: number): Buffer {
  if (from === to) return pcm
  const samples = pcm.length / BYTES_PER_SAMPLE
  const count = Math.floor((samples * to) / from)
  const out = Buffer.alloc(count * BYTES_PER_SAMPLE)
  for (let index = 0; index < count; index++) {
    const position = (index * from) / to
    const left = Math.floor(position)
    const a = pcm.readInt16LE(left * BYTES_PER_SAMPLE)
    const b = left + 1 < samples ? pcm.readInt16LE((left + 1) * BYTES_PER_SAMPLE) : a
    out.writeInt16LE(Math.round(a + (b - a) * (position - left)), index * BYTES_PER_SAMPLE)
  }
  return out
}
