# Klearoku

Klearoku is a Progressive Web App that keeps a log of the games you have completed, stored in your own GitHub repository, a local folder, or both.

![Library](docs/screenshots/library.png)

*Sample data. Entries can have a screenshot or none; the flat colors are placeholders.*

|Connect screen|Source menu|Add game|Mobile|
|-|-|-|-|
|![Connect screen](docs/screenshots/login.png)|![Source menu](docs/screenshots/menu.png)|![Add game](docs/screenshots/editor.png)|![Mobile](docs/screenshots/mobile.png)|

<br/>

## Features

* Log each game with a title, platform, completion date and an optional screenshot (PNG, JPG, WEBP or GIF, up to 8 MB).
* Newest completions come first. Duplicate titles are rejected.
* Platforms: PC, Nintendo Switch 2, Nintendo Switch, Nintendo 3DS and Nintendo DS. Want to log games from other systems? Clone this repository and make the platform list match yours.
* Full-screen screenshot viewer with a tilt effect.
* With GitHub connected, download the whole library as a ZIP.

<br/>

## Using it

1. **Connect** a private GitHub repository (with a fine-grained token that has *Contents: read and write*), a local folder, or both.
2. **Add** a game with the **+** button.
3. **Edit or delete** by switching on edit mode and tapping a card.
4. **View** a screenshot by tapping its card outside edit mode.
5. **Manage sources** from the menu: connect, disconnect, toggle Auto Sync or download the ZIP.

<br/>

## Storage and sync

The library is a `klearoku.md` file plus an `images/` folder. With **Auto Sync** on, the most recently updated source overwrites the other, and unreferenced `\*\_screenshot.\*` files in the target `images/` folder are deleted.

Local folders need a browser with the File System Access API (Chromium-based).

**Remember source** reconnects on the next visit.

> [!WARNING]
> A remembered GitHub token is stored unencrypted in the browser. Use it only on a trusted device, with a token limited to the library repository.

<br/>

## Offline behavior

The app shell (pages, styles, scripts, icons and fonts) is cached, so the app opens without a connection. It loads from the network first and falls back to the cache. GitHub data and changes need a connection and are not queued. A local folder keeps working offline.

<br/>

## Installing

Use your browser’s **Install app** or **Add to Home Screen** option. Klearoku then opens in its own window.

<br/>

## AI disclaimer

> [!NOTE]
> AI was used in the development of this project, mainly for advanced JavaScript functionality and code cleanup.

