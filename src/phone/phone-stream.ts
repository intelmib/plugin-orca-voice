// "Rádio" do Voice for Orca: um fluxo contínuo de áudio que o navegador do celular
// mantém tocando em segundo plano. Silêncio enquanto não há leitura; voz quando há.
import { timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer, type Server, type ServerResponse } from 'node:http'
import { messagesFor, type Messages } from '../i18n'
import { endlessWavHeader, wavToPcm } from './wav'

// Formato do fluxo: WAV sem fim, PCM 16 bits mono, a mesma taxa das vozes do Piper.
const SAMPLE_RATE = 22050
const BYTES_PER_SECOND = SAMPLE_RATE * 2
const TICK_MS = 100
// Som de fundo entre as leituras. Com silêncio puro o Chrome do Android trata a aba como
// muda e a congela ao sair dela; um tom grave e fraco mantém a reprodução viva em segundo
// plano. 40 Hz fica abaixo do que o alto-falante de celular reproduz.
const KEEPALIVE_HZ = 40
const KEEPALIVE_AMPLITUDE = 64
// A página avisa a cada STATUS_POLL_MS que está tocando. Sem aviso por este tempo (aba
// congelada, áudio pausado pelo Android) o celular deixa de contar como ouvinte.
const LIVE_MS = 6000
// Áudio acumulado sem ser lido além disto: a conexão é encerrada para não crescer na memória.
const STALLED_PCM_BYTES = 30 * BYTES_PER_SECOND
export const STREAM_FILE = 'stream.wav'

const STATUS_FILE = 'status.json'
const STOP_FILE = 'stop'
// O endereço carrega o código de acesso: a página não pode ir para cache nem vazar como referência.
const PRIVATE_HEADERS = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' }
// Parâmetros de `status.json`: quem chama, se está tocando e se o celular está em uso.
const CLIENT_PARAM = 'c'
const PLAYING_PARAM = 'p'
const IN_USE_PARAM = 'u'
const STATUS_POLL_MS = 2000
const RESUME_MS = 2000

/** Página de escuta para navegador, no idioma pedido pelo celular. */
const page = (name: string, m: Messages['page'], lang: string) => `<!doctype html>
<html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title>
<style>body{font-family:sans-serif;background:#181818;color:#eee;text-align:center;padding:3rem 1rem}
button{font-size:1.4rem;padding:1rem 2rem;border-radius:.8rem;border:0;background:#4da3ff;color:#000}
.tag{display:inline-block;margin:.3rem;padding:.4rem .9rem;border-radius:1rem;background:#333}
.ok{background:#1f6f3f}.warn{background:#a86a00}.bad{background:#8a2a2a}</style>
<h1>${name}</h1>
<p><span id="link" class="tag">${m.checking}</span><span id="voice" class="tag">—</span></p>
<p id="s">${m.prompt}</p>
<button id="b">${m.listen}</button>
<audio id="a" preload="none"></audio>
<script>
const m=${JSON.stringify(m)},name=${JSON.stringify(name)};
const a=document.getElementById('a'),b=document.getElementById('b'),s=document.getElementById('s');
const link=document.getElementById('link'),voice=document.getElementById('voice');
let on=false;const id=Math.random().toString(36).slice(2);
const tag=(el,text,cls)=>{el.textContent=text;el.className='tag '+cls};
function start(){a.src='${STREAM_FILE}?c='+id+'&t='+Date.now();a.play().catch(()=>{s.textContent=m.playFailed})}
function stop(){a.pause();a.removeAttribute('src');a.load()}
function show(){b.textContent=on?m.stop:m.listen;if(!on)s.textContent=m.stopped}
b.onclick=()=>{on=!on;on?start():stop();show()};
a.addEventListener('playing',()=>{s.textContent=m.listening});
// Outro app tomou o áudio (ditado, ligação) e o Android pausou: retoma sozinho, ao vivo.
a.addEventListener('pause',()=>{if(on)s.textContent=m.paused});
// Insiste até voltar: enquanto o ditado estiver gravando, o Android pausa de novo.
setInterval(()=>{if(on&&a.paused)start()},${RESUME_MS});
a.addEventListener('waiting',()=>{if(on)s.textContent=m.waiting});
// O fluxo caiu (rede, computador): tenta de novo sozinho.
for(const e of ['error','ended'])a.addEventListener(e,()=>{if(on){s.textContent=m.reconnecting;setTimeout(start,2000)}});
if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:name,artist:'Orca'});navigator.mediaSession.setActionHandler('play',()=>{on=true;start();show()});navigator.mediaSession.setActionHandler('pause',()=>{on=false;stop();show()})}
// Mesmo estado que o painel do Orca mostra: ligação com o computador e se há fala agora.
async function poll(){try{const r=await fetch('${STATUS_FILE}?c='+id+'&p='+(on&&!a.paused?1:0)+'&u='+(on?1:0),{cache:'no-store'});if(!r.ok)throw 0;const j=await r.json();tag(link,m.connected,'ok');tag(voice,j.speaking?m.speaking:m.silent,j.speaking?'warn':'')}catch{tag(link,m.disconnected,'bad');tag(voice,'—','')}}
poll();setInterval(poll,${STATUS_POLL_MS});
</script></html>`

/** `id` vem da página ou do app; só quem se identifica e avisa que está tocando conta como ouvinte. */
type Client = { response: ServerResponse; id: string | null }

/** Compara o código de acesso em tempo constante, para a demora da resposta não revelar acertos parciais. */
function sameToken(given: string, token: string): boolean {
  const a = Buffer.from(given)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export type PhoneStream = {
  start(host: string, port: number, token: string): Promise<void>
  stop(): void
  listeners(): number
  /** Algum celular ouvinte avisou há pouco que está com a tela em uso. */
  inUse(): boolean
  /** Converte um .wav para o formato do fluxo. */
  decode(wavFile: string): Promise<Buffer>
  /** Põe áudio na fila do fluxo. */
  push(pcm: Buffer): void
  /** Esvazia a fila: o celular volta ao silêncio. */
  clear(): void
}

export function createPhoneStream(options: {
  log(message: string): void
  onListeners(): void
  /** A fila de áudio acabou de tocar. */
  onDrained(): void
  /** O celular pediu para calar a fala em andamento (o usuário começou a falar). */
  onStopRequested(): void
}): PhoneStream {
  const clients = new Set<Client>()
  let server: Server | null = null
  let timer: NodeJS.Timeout | null = null
  let queue = Buffer.alloc(0)
  let startedAt = 0
  let sentBytes = 0
  let keepaliveSample = 0
  // Último aviso de "estou tocando" de cada página.
  const playingAt = new Map<string, number>()
  // Último aviso de "tela em uso" de cada celular.
  const usedAt = new Map<string, number>()
  let liveCount = 0
  const live = () =>
    [...clients].filter((client) => client.id !== null && Date.now() - (playingAt.get(client.id) ?? 0) < LIVE_MS).length

  // Envia exatamente o áudio devido pelo relógio, para o fluxo não atrasar nem adiantar.
  const tick = () => {
    const owed = Math.floor(((Date.now() - startedAt) / 1000) * BYTES_PER_SECOND) & ~1
    const size = owed - sentBytes
    if (size <= 0) return
    sentBytes = owed
    const chunk = Buffer.alloc(size)
    const hadAudio = queue.length > 0
    const voiced = Math.min(size, queue.length)
    for (let offset = voiced & ~1; offset < size; offset += 2) {
      const angle = (2 * Math.PI * KEEPALIVE_HZ * keepaliveSample++) / SAMPLE_RATE
      chunk.writeInt16LE(Math.round(KEEPALIVE_AMPLITUDE * Math.sin(angle)), offset)
    }
    queue.copy(chunk, 0, 0, size)
    queue = queue.subarray(Math.min(size, queue.length))
    for (const client of [...clients]) {
      if (client.response.writableLength > STALLED_PCM_BYTES) drop(client)
      else client.response.write(chunk)
    }
    if (live() !== liveCount) {
      liveCount = live()
      options.onListeners()
    }
    if (hadAudio && queue.length === 0) options.onDrained()
  }

  const drop = (client: Client) => {
    if (!clients.delete(client)) return
    client.response.end()
  }

  const stop = () => {
    for (const client of [...clients]) drop(client)
    if (timer) clearInterval(timer)
    timer = null
    server?.close()
    server = null
    queue = Buffer.alloc(0)
  }

  return {
    start(host, port, token) {
      stop()
      return new Promise((resolve, reject) => {
        const created = createServer((request, response) => {
          const [path, query] = (request.url ?? '').split('?')
          const params = new URLSearchParams(query)
          const id = params.get(CLIENT_PARAM)
          // Caminho `/<código>` ou `/<código>/<arquivo>`; código errado responde igual a caminho inexistente.
          const [, given = '', file] = /^\/([^/]*)(?:\/(.*))?$/.exec(path) ?? []
          if (!sameToken(given, token)) return void response.writeHead(404).end()
          // Barra final garante que o link relativo do fluxo resolva dentro do token.
          if (file === undefined) return void response.writeHead(302, { Location: `/${token}/` }).end()
          if (file === '') {
            const catalog = messagesFor(request.headers['accept-language'])
            return void response
              .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...PRIVATE_HEADERS })
              .end(page(catalog.name, catalog.page, catalog.lang))
          }
          if (file === STATUS_FILE) {
            if (id && params.get(PLAYING_PARAM) === '1') playingAt.set(id, Date.now())
            else if (id) playingAt.delete(id)
            if (id && params.get(IN_USE_PARAM) === '1') usedAt.set(id, Date.now())
            else if (id) usedAt.delete(id)
            return void response
              .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
              .end(JSON.stringify({ speaking: queue.length > 0 }))
          }
          if (file === STOP_FILE && request.method === 'POST') {
            options.onStopRequested()
            return void response.writeHead(204).end()
          }
          if (file !== STREAM_FILE) return void response.writeHead(404).end()
          response.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' })
          response.write(endlessWavHeader(SAMPLE_RATE))
          const client = { response, id }
          response.on('error', () => drop(client))
          request.on('close', () => drop(client))
          clients.add(client)
        })
        created.once('error', reject)
        created.listen(port, host, () => {
          server = created
          startedAt = Date.now()
          sentBytes = 0
          timer = setInterval(tick, TICK_MS)
          resolve()
        })
      })
    },
    stop,
    listeners: live,
    inUse: () => [...usedAt.values()].some((at) => Date.now() - at < LIVE_MS),
    decode: async (wavFile) => wavToPcm(await readFile(wavFile), SAMPLE_RATE),
    push(pcm) {
      queue = Buffer.concat([queue, pcm])
    },
    clear() {
      queue = Buffer.alloc(0)
    }
  }
}
