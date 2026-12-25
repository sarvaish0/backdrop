# Backdrop

Live video and web wallpapers for Windows 10 and 11, drawn behind your desktop icons. "Backdrop" is a working name.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```powershell
npm install
npm start
```

The first start may download Electron. Closing the library window leaves the wallpapers running. To stop them, right-click the tray icon and choose **Quit Backdrop**.

## Use it

1. Choose **Add files**, or drag files onto the window. Videos (mp4, webm, m4v, mov) and HTML files work.
2. Select a monitor at the top, then click a wallpaper to show it there.
3. To rotate several wallpapers, choose **New playlist**, select them in order, and click the playlist to show it.
4. Volume, speed and fit are next to the monitor. Pause rules and startup are in **Settings**.

Removing a wallpaper from the library never deletes your file.

## Safety

- Backdrop never runs programs, and refuses `.exe` files and shortcuts.
- Each web wallpaper is sandboxed. It can read only its own folder, and cannot open windows, leave its page, download files, or use the camera, microphone or notifications.
- Web wallpapers see the pointer only while it is over the desktop, never over your other apps. **Settings** can turn this off.
- Web wallpapers can use the internet, so only add ones you trust with that.

## Current limits

- Only web wallpapers react to the mouse, and only to movement and left clicks. Scrolling and the right button stay with the desktop.
- Web wallpapers have sound on or off, not a volume level.
- Pausing and clicks do not reach content inside a web page's iframes.
- Videos play only if Chromium supports their format. H.264, VP9 and AV1 are safe choices.
- Attaching to the desktop uses undocumented Windows behaviour, so a Windows update could break it.

## Develop

```powershell
npm test
```

The desktop checks run the real app with a throwaway data folder. This one covers the basics; `playlist-mouse-check.js` covers playlists, fading and the mouse, and needs its own empty folder. Run one at a time:

```powershell
$env:BACKDROP_DATA_DIR = "$env:TEMP\backdrop-check"; New-Item -ItemType Directory -Force $env:BACKDROP_DATA_DIR | Out-Null; npx electron test/manual/app-check.js --hidden $env:TEMP; Remove-Item Env:BACKDROP_DATA_DIR
```

The design and the reasons behind it are in [docs/design.md](docs/design.md).
