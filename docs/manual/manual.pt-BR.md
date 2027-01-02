# Voice for Orca — Manual de uso

[English version](manual.en.md)

O Voice for Orca lê em voz alta a resposta do agente quando ela termina. A fala sai
no computador ou no celular, conforme de onde você enviou a mensagem.

![Visão geral: o agente termina a resposta, o plugin transforma o texto em fala e ela sai no computador ou no celular](images/pt-BR/overview.svg)

> Capturas do painel do Orca e do app em um emulador Android, com dados fictícios.
> O endereço e o QR code das imagens são exemplos sem acesso a nenhum computador. Para parear, use o código do seu próprio painel.

## Sumário

1. [O que você precisa](#1-o-que-você-precisa)
2. [Instalar o plugin](#2-instalar-o-plugin)
3. [O painel](#3-o-painel)
4. [Escolher a voz](#4-escolher-a-voz)
5. [Ouvir no celular](#5-ouvir-no-celular)
6. [Onde a resposta é falada](#6-onde-a-resposta-é-falada)
7. [Ditar pelo celular](#7-ditar-pelo-celular)
8. [Atalhos no rodapé](#8-atalhos-no-rodapé)
9. [Segurança](#9-segurança)
10. [Problemas comuns](#10-problemas-comuns)

## 1. O que você precisa

| Para | Precisa de |
|---|---|
| Ouvir no computador | Orca 1.4.259 ou mais novo |
| Ouvir no celular | Celular Android 9 ou mais novo, o app Voice for Orca e o NetBird ligado no computador e no celular |

Nenhum programa de voz precisa ser instalado à parte:

| Sistema do computador | De onde vem a voz |
|---|---|
| Linux | O plugin baixa o Piper e uma voz no primeiro uso (cerca de 175 MB) |
| Windows | O plugin baixa o Piper e uma voz no primeiro uso (cerca de 175 MB) |
| macOS | A voz que já vem no sistema |

Até agora só o Linux foi testado de ponta a ponta. iPhone ainda não é suportado.

## 2. Instalar o plugin

No Orca, abra **Settings → Plugins**, procure por **Voice for Orca** e instale.

O Orca mostra os acessos que o plugin pede e espera a sua aprovação.
A permissão `history:read` permite consultar os títulos e metadados das sessões para identificar a origem de cada leitura.

No primeiro uso o painel mostra **Baixando a voz (primeiro uso, cerca de 175 MB)…**.
Quando o aviso some, a voz está pronta.

## 3. O painel

Abra o painel pelo item **Voz ligada** / **Voz desligada** no rodapé do Orca.

Ative **Ler respostas em voz alta** e envie uma mensagem ao agente. Quando ele terminar, o painel indica **Falando no PC** ou **Falando no celular**. Clique nesse aviso amarelo para interromper apenas a leitura atual, ou em **Mudar para o celular** / **Mudar para o PC** para recomeçá-la no outro lugar; a troca vale só para essa leitura.

![Leituras com a worktree jardim/primavera, a conversa Calendário da horta e os controles de áudio](images/pt-BR/panel.png)

### Encontrar uma resposta

**Leituras** guarda as últimas 30 respostas lidas. Cada cartão identifica a worktree, o agente e a conversa quando o Orca fornece esses dados.

| Filtro | O que aparece |
|---|---|
| **Espaço de Trabalho** | Leituras da worktree aberta |
| **Projeto** | Leituras de todas as worktrees do projeto atual |
| **Todos** | Histórico completo, inclusive leituras sem origem identificada |

Em **Buscar leituras**, digite o nome da worktree, do agente, da conversa ou parte do texto exibido. Por exemplo, busque `horta` para encontrar **Calendário da horta**. A busca respeita o filtro selecionado.

- **Repetir** lê a resposta daquele cartão novamente.
- **Baixar áudio** salva o arquivo WAV na pasta de downloads.

### Ler um chat específico

Se uma resposta não foi lida, ou se você quer o áudio de outro chat, copie o ID da sessão dele (o ID do Orca ou o do agente) e clique em **Ler chat do ID copiado**. O plugin lê a última resposta daquele chat e cria um cartão, com **Baixar áudio**. Funciona mesmo com a leitura automática desligada.

O plugin lê a resposta final do agente principal. Subagentes e agentes delegados ficam de fora. Uma nova mensagem na mesma conversa interrompe a leitura anterior.

## 4. Escolher a voz

Abra **Vozes** e procure a indicação **Em uso**. A lista varia conforme o sistema e as vozes instaladas.

![Aba Vozes com Aurora em uso e opções para experimentar Brisa e Céu](images/pt-BR/voices.png)

1. Clique em ▶ ao lado de uma voz para ouvir um exemplo sem mudar a seleção.
2. Clique em **Usar** para escolher a voz das próximas leituras.
3. Confira se **Em uso** aparece ao lado da voz escolhida.

A lista começa no idioma do Orca. Para ver vozes de outro, troque em **Idioma das vozes**.

No Linux e no Windows, a parte **Para baixar** lista mais vozes. Clique em **Baixar** e, quando terminar, a voz passa para a lista de cima.

## 5. Ouvir no celular

O celular e o computador precisam estar com o NetBird ligado.

O app não está na Play Store e não vem junto com o plugin. No celular:

1. Abra a [página de versões](https://github.com/intelmib/plugin-orca-voice/releases) e baixe o arquivo `.apk`. O botão **Baixar o app Android**, na aba **Celular** do painel, leva à mesma página.
2. Abra o arquivo e permita a instalação quando o Android avisar que ele não veio da Play Store.
3. Instale o NetBird e entre na mesma rede do computador.

### No computador

Na aba **Celular**, ligue **Transmitir para o celular**. Deixe o QR code visível para o pareamento.

![Transmissão ativa com um ouvinte e QR code fictício de demonstração](images/pt-BR/phone.png)

### No celular

| 1. Conectar | 2. Começar a ouvir |
|---|---|
| ![Tela de conexão com o botão Ler QR code](images/pt-BR/connect.png) | ![Computador fictício pareado e botão Ouvir neste celular](images/pt-BR/listen.png) |
| Toque em **Ler QR code** e aponte a câmera para o painel do computador. | Confira o computador e toque em **Ouvir neste celular**. |

Sem câmera, clique em **Copiar** no painel, transfira o endereço em privado e toque em **Colar endereço** e **Salvar** no app.

| 3. Aguardar | 4. Ouvir a resposta |
|---|---|
| ![App pronto para ouvir](images/pt-BR/ready.png) | ![App reproduzindo a resposta](images/pt-BR/speaking.png) |
| Em **Pronto para ouvir**, envie uma mensagem com a tela desbloqueada. | **Falando agora** indica que a resposta está tocando. |

O app continua em segundo plano. Toque em **Parar de ouvir** para voltar a receber as próximas respostas no computador.

## 6. Onde a resposta é falada

O destino depende do estado do celular quando você envia a mensagem. Para ouvir no computador, mantenha a worktree da conversa aberta no Orca.

![Tela do celular ligada: fala no celular. Celular bloqueado: fala no computador](images/pt-BR/routing.svg)

| Quando você envia a mensagem | Onde ouvir |
|---|---|
| Com o app ouvindo e a tela do celular ligada e desbloqueada | No celular, seja qual for o projeto aberto no computador |
| Com a tela do celular apagada ou bloqueada | No computador |
| Com o app parado | No computador |

O Orca não informa de qual aparelho a mensagem saiu; por isso quem avisa é o
app, pela tela do celular. Se você digitar no computador com o celular
desbloqueado ao lado, a fala vai para o celular. Para ouvir no computador,
bloqueie a tela ou toque em **Parar de ouvir**.

## 7. Ditar pelo celular

Quando você começa a ditar no celular, a fala em andamento é cancelada e não
volta. O app mostra **Em pausa** enquanto o microfone está em uso e retoma
sozinho; só a próxima resposta é falada.

## 8. Atalhos no rodapé

| Atalho | Ação |
|---|---|
| **Voz ligada** ou **Voz desligada** | Abre o painel |
| **Falando · parar** | Interrompe a fala atual. Só aparece durante a reprodução |
| **Repetir** | Lê a última resposta novamente |

## 9. Segurança

- O QR code e o endereço contêm o código de acesso. Não compartilhe nem publique
  uma captura deles.
- Se o código vazar, toque em **Renovar token** e leia o novo QR code no celular.
- O áudio só é servido no endereço do NetBird. Pela rede local e pela internet a
  porta não responde.
- O download da voz tem versão fixa e integridade conferida.

## 10. Problemas comuns

| Sintoma | O que conferir |
|---|---|
| O painel mostra **Sem voz** | Leia o motivo ao lado. Se for o download, confira a internet e reabra o painel |
| Nada é falado | **Ler respostas em voz alta** precisa estar ligado, e a conversa precisa ser a do projeto aberto na tela |
| A aba Celular mostra **túnel NetBird inativo** | Ligue o NetBird no computador |
| O app mostra **Sem conexão com o computador** | Ligue o NetBird no celular e confira se o Orca está aberto |
| O app conectava e parou | O token foi renovado: leia o QR code de novo |
| A fala saiu no aparelho errado | Veja a [seção 6](#6-onde-a-resposta-é-falada) |
