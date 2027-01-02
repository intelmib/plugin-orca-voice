# <img src="assets/icon.png" width="48" alt=""> Voice for Orca

**English** · [Português (Brasil)](README.pt-BR.md) · [Illustrated user manual](docs/manual/manual.en.md)

Voice for Orca reads each reply aloud as soon as the agent finishes writing.
Audio plays on your computer or phone, depending on where you sent the message from.

<img src="docs/manual/images/en/panel.png" width="420" alt="Voice for Orca panel in Orca, reading a reply aloud, with the list of past readings">

## Listen on Android

Connect your computer and phone to NetBird, then use the Voice for Orca app to scan
the QR code in the plugin panel. Playback continues in the background and stops
when you start dictating.

<img src="docs/manual/images/en/phone.png" width="360" alt="Phone tab of the plugin panel with the pairing QR code"> <img src="docs/manual/images/en/listen.png" width="360" alt="Voice for Orca Android app connected to the computer">

The screenshots use sample data. Download the Android app (APK) from the
[releases page](https://github.com/intelmib/plugin-orca-voice/releases).

## Repository layout

```text
plugin-orca-voice/
├── orca-plugin.json     Manifest for permissions, commands, status bar and settings
├── src/                 Orca plugin source
├── assets/              Plugin icon and logo
├── mobile/              Android app for listening to replies on your phone
└── docs/                User manuals and presentation images in English and Portuguese
```

| Folder | Features | Status |
|---|---|---|
| root, `src/` | Voice for Orca (`voice`) reads replies automatically, offers voice controls in the side panel and streams audio to your phone. | In the Orca store |
| `mobile/` | The Android app pairs by QR code, plays audio in the background and stops playback when you dictate. | APK on the [releases page](https://github.com/intelmib/plugin-orca-voice/releases) |

## Inside `src/`

```text
src/
├── worker.ts        Worker entry point for Orca events, speech and history
├── panel.tsx        Side panel entry point
├── protocol.ts      Message contract between the panel and worker
├── plugin-key.ts    Key Orca knows this plugin by, read from where it runs
├── i18n/            English and Portuguese translations
├── speech/          Prepares replies for speech synthesis
└── phone/           Audio streaming server and pairing QR code
```

## How the components connect

- **Speech engine** — On Linux and Windows, the plugin downloads Piper and a
  voice on first use; more voices can be downloaded from the **Voices** tab. On macOS, it uses the system voice. To use your own
  speech script, set `Voice script path`.

- **Phone connection** — The app communicates with the plugin exclusively
  through the HTTP server in `src/phone/`. The [mobile README](mobile/README.md)
  describes the protocol.

- **Orca store** — The community catalog requires `orca-plugin.json` at the
  repository root, so the plugin lives there and the app and manuals sit beside it.

## Commands

```sh
orca plugin validate .
orca plugin test .
orca plugin check .
orca plugin dev load .      # Requires approval. Run orca plugin dev unload . to remove it.
orca plugin logs local.voice
```

## Languages

English is the default. All `pt` locales use Portuguese.

| Component | Translations |
|---|---|
| Panel, status bar and phone page | `src/i18n/en.ts` and `src/i18n/pt-BR.ts` |
| Android app | `mobile/app/src/main/res/values/` and `values-pt-rBR/` |
| Plugin name, commands and settings | English only. Orca does not translate the manifest. |

## Security

The audio stream carries the agent's replies. The following controls restrict access.

- **Network access** — The server listens only on the NetBird address
  (`100.64.0.0/10`). The port is unreachable over the local network or public
  internet. NetBird encrypts the tunnel carrying the HTTP traffic.

- **Access code** — Each path starts with a random 128-bit code. The server
  compares codes in constant time and returns the same response for an invalid
  code as for a missing path.

- **Pairing** — Keep the QR code and address private. Anyone with either can
  listen over the tunnel. Select **Renew token** in the panel to invalidate
  the previous address.

- **Phone storage** — The app keeps the address in private storage and excludes
  it from cloud backups and device transfers.

- **Secrets** — Each installation generates its own access code and saves it
  in plugin storage. The app's `.gitignore` excludes signing keys.

The plugin runs as a `trusted-worker` with your user account's permissions.
It downloads pinned versions of Piper and the voices, verifies their SHA-256
checksums and runs your speech script if you configure one.
