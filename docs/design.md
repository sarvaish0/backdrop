# Backdrop: design

Backdrop is a live wallpaper app for Windows 10 and 11. "Backdrop" is a working name, chosen so the app does not borrow Wallpaper Engine's.

Background research: [research/wallpaper-engine-features.md](research/wallpaper-engine-features.md)

## Version one

- Video wallpapers (mp4, webm, m4v, mov where Chromium can decode them)
- Web wallpapers (a folder with an HTML file, or an https address)
- A different wallpaper on each monitor
- Volume, playback speed and fit (fill, fit, stretch) for each wallpaper
- Automatic pausing: fullscreen app, maximized app, on battery, screen locked
- Library window, tray menu, start with Windows
- Wallpapers and settings restored after a restart

Added since:

- Playlists, in order or shuffled, with a fade between wallpapers
- Mouse movement and left clicks for web wallpapers

Not included: scene editor, particles, scripting, audio visualizers, RGB lighting, Android, online sharing.

## Decisions

| Decision | Reason |
|---|---|
| Electron | Node is already installed, and no .NET, Rust or C++ toolchain is. Chromium plays both video and web content. The cost is higher memory use than a native app. |
| `koffi` for Windows calls | Calls user32 directly without needing a C++ compiler. |
| No program wallpapers | Wallpaper Engine had to remove them in 2026 after they were used to spread malware. Backdrop never launches files. |
| Web wallpapers are untrusted | Sandboxed, no Node access, no permissions, no popups or navigation, and files limited to their own folder. |
| The pointer is read on a timer | Windows gives mouse input to the icons, never to a window behind them. A system-wide hook would make every app's mouse wait for Backdrop. |
| Clicks are sent as page events, not real input | A real click would count as the user interacting with the page, which lets an untrusted page open a file picker. |
| Playlist time counts only while playing | A paused wallpaper has not been seen, so it should not be skipped. |
| Pausing by window coverage | Only the monitor that is covered needs to pause. |

## Attaching to the desktop

There are two layouts, detected at run time by the `WS_EX_NOREDIRECTIONBITMAP` style on `Progman`:

- **Raised (Windows 11 24H2 and later).** The icons (`SHELLDLL_DefView`) are a child of `Progman`. The wallpaper becomes a layered child of `Progman`, placed directly below the icons.
- **Classic (Windows 10, older Windows 11).** Message `0x052C` makes `Progman` create a `WorkerW` behind the icons. The wallpaper becomes its child.

The `0x052C` message is sent only when the layer is missing. On the raised layout, sending it again moves Explorer's own background in front of the wallpapers for a moment.

When the wallpaper changes, the new window opens directly below the old one. The old one fades out once the new one is drawing. The classic layout switches without a fade.

Explorer can restart or rebuild these windows, so the app checks regularly that its windows are still attached and reattaches them.

This relies on undocumented Windows behaviour, so a Windows update can break it.

## Structure

| Path | Role |
|---|---|
| `src/core/` | Pure logic with no Electron or Windows calls, covered by unit tests |
| `src/main/` | Electron main process: windows, desktop attachment, tray, storage |
| `src/player/` | Page that plays video wallpapers |
| `src/ui/` | Library window |
| `test/` | Unit tests |
