// Gera o QR code do endereço do fluxo, para o app do celular parear sem digitar.
// Cobre o necessário para um endereço curto: modo byte, correção de erro L, versões 1 a 5.

/** Por versão (1 a 5), nível L: bytes de dados e bytes de correção, sempre em bloco único. */
const DATA_CODEWORDS = [19, 34, 55, 80, 108]
const EC_CODEWORDS = [7, 10, 15, 20, 26]
const BYTE_MODE = 0b0100
const PAD_BYTES = [0xec, 0x11]
const EC_LEVEL_L = 0b01
const FORMAT_GENERATOR = 0x537
const FORMAT_MASK = 0x5412
const GF_POLYNOMIAL = 0x11d
/** Margem clara em volta do código, em módulos; sem ela o leitor não acha o código. */
const QUIET_ZONE = 2

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
]

function gfMultiply(a: number, b: number): number {
  let product = 0
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >>> 7) * GF_POLYNOMIAL)
    product ^= ((b >>> bit) & 1) * a
  }
  return product
}

/** Bytes de correção de erro Reed-Solomon para `data`. */
function errorCorrection(data: number[], count: number): number[] {
  const generator = new Array<number>(count).fill(0)
  generator[count - 1] = 1
  let root = 1
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      generator[j] = gfMultiply(generator[j], root) ^ (generator[j + 1] ?? 0)
    }
    root = gfMultiply(root, 2)
  }
  const remainder = new Array<number>(count).fill(0)
  for (const byte of data) {
    const factor = byte ^ (remainder.shift() as number)
    remainder.push(0)
    generator.forEach((coefficient, i) => (remainder[i] ^= gfMultiply(coefficient, factor)))
  }
  return remainder
}

/** Matriz do QR code: `true` é módulo escuro. Lança erro se o texto não couber. */
export function qrMatrix(text: string, mask = 0): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)]
  const version = DATA_CODEWORDS.findIndex((capacity) => bytes.length <= capacity - 2) + 1
  if (version === 0) throw new Error('endereço longo demais para o QR code')
  const capacity = DATA_CODEWORDS[version - 1]

  const bits: number[] = []
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  append(BYTE_MODE, 4)
  append(bytes.length, 8)
  for (const byte of bytes) append(byte, 8)
  append(0, Math.min(4, capacity * 8 - bits.length))
  append(0, (8 - (bits.length % 8)) % 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(Number.parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let i = 0; data.length < capacity; i++) data.push(PAD_BYTES[i % 2])
  const codewords = [...data, ...errorCorrection(data, EC_CODEWORDS[version - 1])]

  const size = 17 + 4 * version
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const reserved = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const put = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    modules[y][x] = dark
    reserved[y][x] = true
  }

  for (let i = 0; i < size; i++) {
    put(6, i, i % 2 === 0)
    put(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy))
        put(cx + dx, cy + dy, ring !== 2 && ring !== 4)
      }
    }
  }
  if (version > 1) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) put(size - 7 + dx, size - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }
  }

  const formatData = (EC_LEVEL_L << 3) | mask
  let remainder = formatData
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * FORMAT_GENERATOR)
  const format = ((formatData << 10) | remainder) ^ FORMAT_MASK
  const formatBit = (i: number) => ((format >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) put(8, i, formatBit(i))
  put(8, 7, formatBit(6))
  put(8, 8, formatBit(7))
  put(7, 8, formatBit(8))
  for (let i = 9; i < 15; i++) put(14 - i, 8, formatBit(i))
  for (let i = 0; i < 8; i++) put(size - 1 - i, 8, formatBit(i))
  for (let i = 8; i < 15; i++) put(8, size - 15 + i, formatBit(i))
  put(8, size - 8, true)

  let index = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step
        if (reserved[y][x]) continue
        const bit = index < codewords.length * 8 && ((codewords[index >>> 3] >>> (7 - (index & 7))) & 1) === 1
        modules[y][x] = bit !== MASKS[mask](x, y)
        index++
      }
    }
  }
  return modules
}

/**
 * Desenha o QR code com caracteres de bloco, duas fileiras de módulos por linha de texto.
 * `lightOnDark` diz que o texto é claro sobre fundo escuro: aí o que se pinta é o módulo claro,
 * para o leitor continuar vendo código escuro em fundo claro.
 */
export function qrText(text: string, lightOnDark: boolean): string {
  const matrix = qrMatrix(text)
  const size = matrix.length + QUIET_ZONE * 2
  const painted = (x: number, y: number) => (matrix[y - QUIET_ZONE]?.[x - QUIET_ZONE] === true) !== lightOnDark
  const lines: string[] = []
  for (let y = 0; y < size; y += 2) {
    let line = ''
    for (let x = 0; x < size; x++) {
      const top = painted(x, y)
      const bottom = painted(x, y + 1)
      line += top ? (bottom ? '█' : '▀') : bottom ? '▄' : ' '
    }
    lines.push(line)
  }
  return lines.join('\n')
}
