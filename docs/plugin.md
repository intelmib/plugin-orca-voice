# Voice for Orca (plugin Orca)

Lê em voz alta a resposta do agente quando ela termina. O worker
(`src/worker.ts`) ouve `agent.status.changed`; em `done`, pega o último texto
da sessão Claude (`~/.claude/projects/*/<sessionId>.jsonl`), tira o Markdown
(`src/speech/speech-text.ts`) e entrega ao motor de voz pela entrada padrão.

Motor de voz (`src/speech/builtin-engine.ts`), sem nada para instalar:

| Sistema | Voz | Como toca |
|---|---|---|
| Linux (x64, arm64) | Piper, baixado no primeiro uso | `pw-play`, `paplay` ou `aplay`, o primeiro instalado |
| Windows (x64) | Piper, baixado no primeiro uso | PowerShell |
| macOS | voz do sistema (`say`) | `afplay` |

O download (Piper 1.9.2, um Python portátil só para ele e uma voz por idioma da
interface, cerca de 175 MB) vai para `~/.local/share/orca-voice`, com versão
fixa e SHA-256 conferido (`src/speech/piper-packages.ts`). O Python do sistema
não é usado nem alterado. O Piper é GPL-3.0 e roda como programa separado. No
macOS vale a voz do sistema. Só o Linux foi testado de verdade.

Opcional: a configuração `Voice script path` aponta um script de voz próprio
(`run.sh`), externo a este repositório; com ela preenchida a voz embutida não
é usada.

- Rodapé: `Voz ligada` / `Voz desligada` abre o painel; `Falando · parar`
  aparece durante a fala; `Repetir` relê a última leitura.
- Painel lateral (`src/panel.tsx`): liga/desliga, para a fala e lista as
  últimas 30 leituras, cada uma com `Repetir` e `Baixar áudio` (copia o `.wav`
  para a pasta de downloads).
- `Ler chat do ID copiado`: pega o ID da sessão na área de transferência e lê a
  última resposta daquele chat (`src/orca-session.ts`). O ID do Claude leva ao
  arquivo da sessão; o do Orca, e o de outros agentes, passa por
  `orca agent read`. O Orca não aceita botão de plugin dentro do chat.
- Vozes: o painel lista as vozes instaladas, com exemplo para ouvir e `Usar`.
  Abaixo delas fica o que dá para baixar, só ao clicar em `Baixar`: 188 vozes do
  Piper (`src/speech/voice-catalog.ts`). No macOS e com script próprio essa parte
  não aparece. `Idioma das vozes` filtra as duas listas e
  começa no idioma da interface do Orca, que também define a voz padrão. Japonês,
  tailandês e parte do chinês ficam de fora: exigem pacotes extras.
  Com script próprio, lista os dois motores dele (Piper e Kokoro) e a escolha
  vai ao `run.sh` por `ORCA_VOICE_ENGINE` + `PIPER_VOICE`/`KOKORO_VOICE`.
- Celular (`src/phone/phone-stream.ts`): com `Transmitir para o celular`
  ligado, o plugin serve um fluxo WAV contínuo só no endereço do túnel
  NetBird (faixa `100.64.0.0/10`), porta `8335`, com código de acesso no endereço. O painel
  mostra o QR code (`src/phone/qr-code.ts`) que o app Voice for Orca lê para
  parear. Precisa do NetBird no computador e no celular.
- `Copiar` usa o comando do sistema: `xclip` (Linux X11), `pbcopy` (macOS) ou
  `clip` (Windows). Para ler o ID copiado: `xclip`, `pbpaste` ou `Get-Clipboard`.
- Aparelho da fala: a resposta é falada no aparelho de onde saiu a última
  mensagem. Quando um agente começa a trabalhar, celular com a tela em uso
  indica o celular; tela apagada ou bloqueada indica o computador. No celular
  a fala só sai se ele estiver ouvindo.
- Idiomas (`src/i18n/`): inglês e português. O painel segue o idioma do Orca e
  informa ao worker; a página do celular segue o idioma do navegador.
- Os áudios ficam em `~/.cache/orca-voice`; o script próprio os guarda via
  `ORCA_VOICE_WAV_OUT`.
- Lê só sessões Claude do projeto em foco; um novo turno na mesma sessão
  interrompe a fala anterior.

```sh
orca plugin validate .
orca plugin test .
orca plugin check .
orca plugin dev load .     # pede aprovação; `orca plugin dev unload .` remove
orca plugin logs local.voice
```
