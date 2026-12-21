# Aplicativo de celular

Aplicativo Android do Voice for Orca: pareia por QR code, toca o fluxo em segundo
plano, avisa o computador que este celular está ouvindo e cancela a fala
quando outro aplicativo toma o áudio (ditado, ligação).

## Estrutura

Código em `app/src/main/kotlin/app/orcavoice/`.

| Caminho | Papel |
|---|---|
| `gradle/libs.versions.toml` | Versões (Android, Kotlin, Compose, Media3, SDK) num lugar só |
| `MainActivity.kt` | Liga a tela ao serviço de reprodução |
| `ui/ListenScreen.kt` | Tela: estado em uma frase, um botão, pareamento por QR code ou endereço colado |
| `ui/ListenStatus.kt` | Regra que decide qual estado a tela mostra |
| `playback/PlaybackService.kt` | Player em segundo plano; reabre o fluxo e avisa o computador a cada 2 s |
| `playback/ComputerStatus.kt` | Resposta do computador, levada do serviço para a tela |
| `pairing/StreamAddress.kt` | Valida o endereço e monta as rotas do contrato |
| `pairing/Pairing.kt` | Guarda o endereço e a identidade deste celular |

## Compilar e testar

O `gradle/wrapper/gradle-wrapper.jar` não está no repositório: a loja do Orca
recusa binário. Num clone novo, recrie-o uma vez com o Gradle instalado, na
versão indicada em `gradle/wrapper/gradle-wrapper.properties`:

```bash
cd mobile && gradle wrapper --gradle-version <versão>
```

```bash
cd mobile && ANDROID_HOME=$HOME/Android/Sdk ./gradlew :app:testDebugUnitTest :app:assembleDebug
```

O APK sai em `app/build/outputs/apk/debug/app-debug.apk`.

O Compose está na versão 2026.09.00 porque a seguinte exige a plataforma
Android 37.1, que não está instalada nesta máquina.

## Publicar

O APK pronto fica anexado às versões do repositório no GitHub (Releases), com
tag própria `android-vX.Y.Z`. A loja do Orca distribui só o plugin e recusa
binário, por isso o APK nunca entra na árvore do repositório.

A chave de assinatura fica fora do repositório, num cofre de segredos. Toda
versão publicada precisa ser assinada com a mesma chave, senão quem já instalou
não consegue atualizar. Certificado (SHA-256):
`685935a6a5511091c7202c079f117c96452544c62724f1be1225bb5c5a1d5be9`.

1. Suba `versionCode` e `versionName` em `app/build.gradle.kts`.
2. Compile sem assinar:

   ```bash
   cd mobile && ANDROID_HOME=$HOME/Android/Sdk ./gradlew :app:testDebugUnitTest :app:assembleRelease
   ```

3. Assine com a chave tirada do cofre para um arquivo temporário, passando a
   senha por variável de ambiente (nunca por argumento):

   ```bash
   apksigner sign --ks <keystore.p12> --ks-key-alias voice-for-orca \
     --ks-pass env:ANDROID_KEYSTORE_PASSWORD \
     --out voice-for-orca-X.Y.Z.apk app/build/outputs/apk/release/app-release-unsigned.apk
   apksigner verify --print-certs voice-for-orca-X.Y.Z.apk
   ```

4. Crie a tag `android-vX.Y.Z` e anexe o APK à versão correspondente no GitHub.

## Pareamento

O painel do plugin desenha um QR code com o endereço completo (computador,
porta e código de acesso). O app lê com o leitor do Google Play Services, que
não pede permissão de câmera ao app. Colar o endereço continua disponível.

## Contrato com o plugin

Servido por `src/phone/phone-stream.ts`, só na interface do túnel
NetBird do computador, porta `8335`. Todo caminho começa com o código de
acesso; sem ele a resposta é 404.

| Caminho | Resposta |
|---|---|
| `/<código>/` | Página de escuta para navegador |
| `/<código>/stream.wav?c=<id>` | Fluxo WAV sem fim, PCM 16 bits, 22050 Hz mono; silêncio entre as falas |
| `POST /<código>/stop` | Cala a fala em andamento; resposta 204 |
| `/<código>/status.json?c=<id>&p=1&u=1` | `{ "speaking": true \| false }`; a chamada também avisa que o cliente `<id>` está tocando (`p`) e com a tela em uso (`u`) |

Um cliente com `<id>` conta como ouvinte enquanto chama `status.json` a cada
poucos segundos. A fala sai no celular quando há um ouvinte e a última mensagem
ao agente foi enviada com o celular em uso; senão sai no computador.

## Tecnologia

Kotlin nativo com Media3 (decidido em 2026-12-19). Motivo: tocar em segundo
plano e retomar após o ditado dependem de controle direto do serviço de mídia
e do foco de áudio do Android.
