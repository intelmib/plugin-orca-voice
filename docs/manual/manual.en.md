# Voice for Orca — User manual

[Versão em português](manual.pt-BR.md)

Voice for Orca reads the agent's reply aloud when it finishes. The speech plays on
the computer or on your phone, depending on where you sent the message from.

![Overview: the agent finishes a reply, the plugin turns the text into speech, and it plays on the computer or on the phone](images/en/overview.svg)

> These screenshots show the Orca panel and the app running in an Android emulator with fictional data.
> The example address and QR code cannot connect to a computer. To pair your phone, use the code in your own panel.

## Contents

1. [What you need](#1-what-you-need)
2. [Install the plugin](#2-install-the-plugin)
3. [The panel](#3-the-panel)
4. [Choose the voice](#4-choose-the-voice)
5. [Listen on the phone](#5-listen-on-the-phone)
6. [Where the reply is spoken](#6-where-the-reply-is-spoken)
7. [Dictating on the phone](#7-dictating-on-the-phone)
8. [Status bar shortcuts](#8-status-bar-shortcuts)
9. [Security](#9-security)
10. [Common problems](#10-common-problems)

## 1. What you need

| To | You need |
|---|---|
| Listen on the computer | Orca 1.4.259 or newer |
| Listen on the phone | An Android 9 or newer phone, the Voice for Orca app, and NetBird on in both the computer and the phone |

No voice program has to be installed separately:

| Computer system | Where the voice comes from |
|---|---|
| Linux | The plugin downloads Piper and a voice on first use (about 175 MB) |
| Windows | The plugin downloads Piper and a voice on first use (about 175 MB) |
| macOS | The voice that ships with the system |

So far only Linux has been tested end to end. iPhone is not supported yet.

## 2. Install the plugin

In Orca, open **Settings → Plugins**, search for **Voice for Orca** and install it.

Orca shows the access the plugin asks for and waits for your approval.
The `history:read` permission lets the plugin look up session titles and metadata to identify the source of each reading.

On first use the panel shows **Downloading the voice (first use, about 175 MB)…**.
When the notice goes away, the voice is ready.

## 3. The panel

Open the panel from the **Voice on** / **Voice off** item in Orca's status bar.

Turn on **Read replies aloud** and send a message to the agent. When the reply is complete, the panel shows **Speaking on computer** or **Speaking on phone**. Select that yellow notice to interrupt just the current reading, or **Switch to phone** / **Switch to computer** to restart it in the other place; the switch applies to that reading only.

![Readings showing the garden/spring worktree, the Garden calendar conversation and playback controls](images/en/panel.png)

### Find a reply

**Readings** keeps the last 30 replies read aloud. Each card shows the worktree, agent and conversation title when Orca provides them.

| Filter | What you see |
|---|---|
| **Workspace** | Readings from the active worktree |
| **Project** | Readings from all worktrees in the current project |
| **All** | The full history, including readings with an unknown source |

In **Search readings**, enter a worktree name, agent, conversation title or part of the displayed reply. For example, search for `calendar` to find **Garden calendar**. Search applies within the selected filter.

- **Repeat** plays the reply on that card again.
- **Download audio** saves the WAV file to your downloads folder.

### Read a specific chat

If a reply was not read, or you want the audio of another chat, copy its session ID (Orca's or the agent's own) and select **Read chat from copied ID**. The plugin reads that chat's last reply and adds a card with **Download audio**. It works even with automatic reading turned off.

The plugin reads the main agent’s final reply. It skips subagents and delegated agents. Sending another message in the same conversation stops the previous reading.

## 4. Choose the voice

Open **Voices** and look for **In use**. The list depends on your operating system and installed voices.

![Voices tab showing Robin in use and sample buttons for Sky and Willow](images/en/voices.png)

1. Select ▶ beside a voice to hear a sample without changing your selection.
2. Select **Use** to choose that voice for future readings.
3. Check that **In use** appears beside the voice you chose.

The list starts in Orca’s language. To see voices in another one, change **Voice language**.

On Linux and Windows, the **To download** section lists more voices. Select **Download**; when it finishes, the voice moves to the list above.

## 5. Listen on the phone

The phone and the computer must both have NetBird on.

The app is not on the Play Store and does not come with the plugin. On the phone:

1. Open the [releases page](https://github.com/intelmib/plugin-orca-voice/releases) and download the `.apk` file. The **Download the Android app** button in the panel's **Phone** tab opens the same page.
2. Open the file and allow the installation when Android warns that it did not come from the Play Store.
3. Install NetBird and join the same network as the computer.

### On the computer

Open **Phone**, turn on **Stream to the phone** and keep the QR code visible for pairing.

![Streaming enabled with one listener and a fictional pairing QR code](images/en/phone.png)

### On the phone

| 1. Connect | 2. Start listening |
|---|---|
| ![Connection screen with Scan QR code](images/en/connect.png) | ![Example computer paired and Listen on this phone button](images/en/listen.png) |
| Tap **Scan QR code** and point the camera at the panel on your computer. | Check the computer name and tap **Listen on this phone**. |

Without a camera, select **Copy** in the panel, transfer the address privately, then tap **Paste address** and **Save** in the app.

| 3. Wait for a reply | 4. Listen to the reply |
|---|---|
| ![App ready to listen](images/en/ready.png) | ![App playing the reply](images/en/speaking.png) |
| When you see **Ready to listen**, send a message with the phone unlocked. | **Speaking now** means the reply is playing. |

The app keeps listening in the background. Tap **Stop listening** to play future replies on the computer again.

## 6. Where the reply is spoken

The destination depends on the phone’s state when you send the message. For desktop playback, keep the conversation’s worktree active in Orca.

![Phone screen on: speaks on the phone. Phone locked: speaks on the computer](images/en/routing.svg)

| When you send the message | Playback device |
|---|---|
| With the app listening and the phone screen on and unlocked | On the phone, whatever project is open on the computer |
| With the phone screen off or locked | On the computer |
| With the app stopped | On the computer |

Orca does not tell plugins which device a message came from, so the app reports
it through the phone screen. If you type on the computer with the phone unlocked
next to you, the speech goes to the phone. To hear it on the computer, lock the
screen or tap **Stop listening**.

## 7. Dictating on the phone

When you start dictating on the phone, the speech in progress is cancelled and
does not come back. The app shows **Paused** while the microphone is in use and
resumes by itself; only the next reply is spoken.

## 8. Status bar shortcuts

| Shortcut | Action |
|---|---|
| **Voice on** or **Voice off** | Opens the panel |
| **Speaking · stop** | Stops the current reading. Only visible during playback |
| **Repeat** | Plays the latest reply again |

## 9. Security

- The QR code and the address contain the access code. Do not share them or
  publish a screenshot of them.
- If the code leaks, press **Renew token** and scan the new QR code on the phone.
- The audio is served only on the NetBird address. The port does not answer on
  the local network or on the internet.
- The voice download is pinned to a version and its integrity is checked.

## 10. Common problems

| Symptom | What to check |
|---|---|
| The panel shows **No voice** | Read the reason next to it. If it is the download, check your internet and reopen the panel |
| Nothing is spoken | **Read replies aloud** must be on, and the conversation must belong to the project open on screen |
| The Phone tab shows **the NetBird tunnel is not active** | Turn NetBird on in the computer |
| The app shows **No connection to the computer** | Turn NetBird on in the phone and check that Orca is open |
| The app used to connect and stopped | The token was renewed: scan the QR code again |
| The speech played on the wrong device | See [section 6](#6-where-the-reply-is-spoken) |
