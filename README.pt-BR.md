# <img src="assets/icon.png" width="48" alt=""> Voice for Orca

[English](README.md) · **Português (Brasil)** · [Manual ilustrado](docs/manual/manual.pt-BR.md)

O Voice for Orca lê cada resposta em voz alta assim que o agente termina de escrever.
O áudio toca no computador ou no celular, dependendo de onde você enviou a mensagem.

<img src="docs/manual/images/pt-BR/panel.png" width="420" alt="Painel do Voice for Orca no Orca, lendo uma resposta em voz alta, com a lista de leituras anteriores">

## Ouça no Android

Com o computador e o celular conectados ao NetBird, escaneie o QR code do painel
do plugin pelo aplicativo Voice for Orca. O áudio continua em segundo plano e para
quando você começa a ditar.

<img src="docs/manual/images/pt-BR/phone.png" width="360" alt="Aba Celular do painel do plugin com o QR code de pareamento"> <img src="docs/manual/images/pt-BR/listen.png" width="360" alt="Aplicativo Android do Voice for Orca conectado ao computador">

As capturas usam dados de exemplo. Baixe o aplicativo Android (APK) na
[página de versões](https://github.com/intelmib/plugin-orca-voice/releases).

## Mapa do repositório

```text
plugin-orca-voice/
├── orca-plugin.json     manifesto: acessos, comandos, rodapé, configurações
├── src/                 código do plugin do Orca
├── assets/              ícone e logo do plugin
├── mobile/              aplicativo Android que ouve as respostas no celular
└── docs/                manuais e imagens de apresentação em português e inglês
```

| Pasta | O que é | Estado |
|---|---|---|
| raiz, `src/` | Plugin Voice for Orca (`voice`): leitura automática, painel, vozes e fluxo de áudio para o celular | Na loja do Orca |
| `mobile/` | Aplicativo Android Voice for Orca: pareia por QR code, toca o fluxo em segundo plano e cancela a fala quando você dita | APK nas [versões](https://github.com/intelmib/plugin-orca-voice/releases) |

## Dentro de `src/`

```text
src/
├── worker.ts        entrada do worker: eventos do Orca, fala, histórico
├── panel.tsx        entrada do painel lateral
├── protocol.ts      contrato painel <-> worker
├── plugin-key.ts    chave pela qual o Orca conhece o plugin, lida de onde ele roda
├── i18n/            catálogos de idioma (inglês e português)
├── speech/          texto da resposta -> texto falável
└── phone/           servidor do fluxo de áudio para o celular e QR code de pareamento
```

## Fronteiras

- **Motor de voz:** não mora aqui. No Linux e no Windows o plugin baixa o
  Piper e uma voz no primeiro uso, e outras vozes pela aba **Vozes**;
  no macOS usa a voz do sistema. Quem preferir aponta um script de voz
  próprio na configuração `Voice script path`.

- **Plugin <-> celular:** o único contato é o servidor HTTP de
  `src/phone/`. O contrato está descrito no [README do aplicativo](mobile/README.md).

- **Loja do Orca:** o catálogo da comunidade exige o `orca-plugin.json` na raiz
  do repositório; por isso o plugin mora na raiz, com o aplicativo e os manuais ao lado.

## Comandos

```sh
orca plugin validate .
orca plugin test .
orca plugin check .
orca plugin dev load .      # pede aprovação; `orca plugin dev unload .` remove
orca plugin logs local.voice
```

## Idiomas

Inglês é o padrão; português vale para qualquer variante de `pt`.

| Onde | Catálogo |
|---|---|
| Painel, rodapé e página do celular | `src/i18n/en.ts` e `src/i18n/pt-BR.ts` |
| Aplicativo Android | `mobile/app/src/main/res/values/` e `values-pt-rBR/` |
| Manifesto do plugin (nome, comandos, configurações) | Só inglês: o Orca não traduz o manifesto |

## Segurança

O fluxo leva as respostas do agente em áudio, então o acesso é restrito em
camadas:

- **Só dentro do túnel:** o servidor escuta apenas no endereço do NetBird
  (faixa `100.64.0.0/10`). Pela rede local e pela internet a porta não responde. O tráfego é
  HTTP simples porque o túnel já é cifrado.

- **Código de acesso:** todo caminho começa com um código aleatório de 128
  bits, comparado em tempo constante. Código errado responde igual a caminho
  inexistente.

- **QR code e endereço são a chave:** quem os vê consegue ouvir. O botão
  `Renovar token` do painel invalida o código anterior.

- **No celular:** o endereço fica só no armazenamento privado do app, fora de
  backup em nuvem e de transferência entre aparelhos.

- **Nada de segredo no repositório:** o código de acesso é gerado em cada
  instalação e guardado no armazenamento do plugin. Chaves de assinatura do
  app estão no `.gitignore`.

O plugin roda como `trusted-worker`: executa com o acesso da sua conta de
usuário, baixa o Piper e as vozes de endereços com versão fixa, conferidos
por SHA-256, e chama o script de voz se você configurar um.
