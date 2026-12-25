# Wallpaper Engine: complete feature reference

Researched 25 December 2026. Current version at that date: **2.9**, released 10 December 2026.

**How to read this.** Unmarked statements come from Wallpaper Engine's own docs, help site, store page or release notes. Other statements carry a mark:

- **[RE]**: community reverse engineering, not confirmed by the developers.
- **[3P]**: third-party guide or forum post. Treat exact labels as approximate.
- **[Old]**: from the official help site, but the page may predate version 2.8 or 2.9.

Sources are listed at the end. Section 14 lists what could not be confirmed.

## Contents

1. [What it is](#1-what-it-is)
2. [Wallpaper types](#2-wallpaper-types)
3. [Using wallpapers](#3-using-wallpapers)
4. [Performance and playback rules](#4-performance-and-playback-rules)
5. [System integration](#5-system-integration)
6. [Workshop and sharing](#6-workshop-and-sharing)
7. [The scene editor](#7-the-scene-editor)
8. [SceneScript](#8-scenescript)
9. [Shaders](#9-shaders)
10. [Web wallpapers](#10-web-wallpapers)
11. [Android app](#11-android-app)
12. [How it works inside](#12-how-it-works-inside)
13. [History, security and alternatives](#13-history-security-and-alternatives)
14. [Known gaps and conflicts](#14-known-gaps-and-conflicts)
15. [Sources](#15-sources)

---

## 1. What it is

A paid Windows application, sold on Steam, that replaces the static desktop background with animated, interactive or audio-reactive content. It has four parts:

| Part | Purpose |
|---|---|
| Wallpaper runtime | Draws wallpapers behind the desktop icons, per monitor |
| Browser UI | Finds, installs, configures and schedules wallpapers |
| Editor | Creates scene, web and video wallpapers |
| Android app | Free companion that plays wallpapers sent from the PC |

| Fact | Value |
|---|---|
| Developer | Wallpaper Engine Team / Skutta Software GmbH (Kristjan Skutta, Tim Eulitz) |
| Early Access | 10 October 2016 (Wikipedia) |
| Full release | 16 November 2018 |
| Price | One-time purchase, no subscription. ₹259 on the Indian store |
| Reviews | 97% positive of 237,473 English reviews |
| Workshop size | "Over a million" free wallpapers per Steam; the website says "hundreds of thousands" |
| Interface languages | 38 on Steam |
| OS | Windows 10 and 11. No Linux or macOS version planned |
| Minimum PC | 1.66 GHz i5, 1 GB RAM, HD Graphics 4000, DirectX 11, 512 MB disk |
| Recommended PC | 2.0 GHz i7, 2 GB RAM, GTX 660 / HD 7870 with 2 GB VRAM |
| Extra requirement | Windows N editions need Microsoft's Media Feature Pack |

Steam is needed only to download, upload and update. The app folder can be copied to another PC and run there.

---

## 2. Wallpaper types

| Type | What it is | Interactive | Android |
|---|---|---|---|
| **Scene** | 2D or 3D real-time scene made in the editor | Yes | Yes |
| **Web** | HTML/CSS/JS page in an embedded Chromium browser | Yes | No |
| **Video** | Looping video file | No | Yes |
| **Application** | A Windows `.exe` used as a wallpaper | Yes | No |

**Application wallpapers no longer exist.** They left the Workshop in 2.8.42 (29 June 2026), and local ones stopped working with hotfix 2.8.52 (2 December 2026). See [section 13](#security).

**Video formats:** mp4, WebM, avi, m4v, mov and wmv for local files. The Workshop accepts only mp4. `.mkv` works with user-installed LAV Filters.

**URL wallpapers:** a user can also add a website by address ("Open URL").

---

## 3. Using wallpapers

### Browser

- Tabs: **Installed**, **Discover**, **Workshop**.
- **Filter results** sidebar: age rating, genre, type, resolution, "Approved" (hand-checked) and My Favorites.
- **Hide Anime** switches off anime-heavy categories and survives a filter reset.
- Adult content is filtered twice: by the user's Steam preferences, then by the app.
- Search supports exact phrases and browsing by author. Local author blocking is available.
- Folders and multi-select for organising installed wallpapers. A details page and sort by last modified arrived in 2.8.
- Right-click actions include **Open in Explorer**, **Play in Window** and **Send to Mobile Device**.
- In-app reporting of Workshop items.

### Per-wallpaper settings

Every wallpaper has built-in settings, plus whatever its author exposes as user properties.

| Built in | Notes |
|---|---|
| Scheme color | Always present; can also drive the Windows accent colour |
| Volume | Per wallpaper, on top of a per-display mute |
| Playback rate | Speed |
| Alignment | Includes free alignment with position, and horizontal flip |
| Colour options | Brightness, contrast, saturation, hue shift |
| Image filters | 25 filters for scenes (2.7); also for video with the new renderer (2.8) |
| Mouse parallax | When the scene uses it |
| Audio recording | When the wallpaper reacts to sound |
| Enable LED effects | When the RGB plugin is on |

**Presets** save a set of property values. They can be shared on the Workshop and used inside playlists. **Share JSON** exports the values.

### Quick Effects (2.9)

Applies effect presets to an imported static image directly from the browser, without opening the editor.

### Playlists

- Change on a timer, at sign-in, by time of day, by weekday, or when a video ends.
- Day/night playlists (2.9) switch at fixed times, at sunrise/sunset, or with the Windows light/dark theme.
- Order: sorted or random, with an option to always start with the first wallpaper.
- Around 30 transition animations plus Random (2.5).
- **Allow wallpaper to change while paused** toggle.
- The former 1,000-wallpaper limit was removed in 2.9.
- Saved playlists can be loaded from the tray, a rule or the command line.

### Multiple monitors

- A different wallpaper or playlist on each display.
- One wallpaper stretched across several displays.
- One wallpaper cloned to all displays or to clone groups, optionally flipped.
- **Profiles** save the whole monitor layout and can be loaded on demand.
- **Monitor identification** can be set to Layout or GDI, to fix displays being mixed up after a restart.
- A spanned wallpaper follows pixel layout, not physical monitor size.

### Screensaver

- Any wallpaper can be a screensaver, installed as `C:\Windows\System32\wpxscreensaver64.scr`.
- It mirrors the running wallpapers by default, or uses **Configured separately** per screen.
- Windows controls the timeout and lock behaviour.

---

## 4. Performance and playback rules

### Playback rules (Performance tab)

Each condition can be set to a playback behaviour.

| Condition | Typical options |
|---|---|
| Other application focused | Keep running, Pause [3P] |
| Other application maximized | Keep running, Pause [3P] |
| Other application fullscreen | Pause, Stop (free memory) |
| Other application playing audio | Mute, Keep running |
| Display asleep | Stop [3P] |
| Laptop on battery | Pause, Stop |

**Pause** freezes the wallpaper and keeps it in memory. **Stop (free memory)** unloads it and reloads it later. Pausing can apply to all monitors at once.

### Application rules

Per-program rules, matched on the exact `.exe` name (case-sensitive).

- Conditions: **Is running**, **Is playing audio**.
- Actions: keep running, pause, mute, stop, or load a given wallpaper, playlist or profile.

### Quality settings

- FPS limit, with presets of 10, 15, 25 and 30, and a slider up to the monitor's refresh rate.
- Anti-aliasing (MSAA), which has no effect on 2D scenes.
- Post-processing: at least Enabled, Ultra (HDR bloom) and Ultra (Display HDR).
- Texture resolution, including a High Performance mode. For web wallpapers this sets `devicePixelRatio` to 2, so the page measures half the screen size.
- Shadows, soft shadows (PCSS), ambient occlusion (SSAO) and volumetric lighting.
- Shader compiler: FXC default, plus experimental Nitro and Sparkplug.

None of these change video wallpapers, whose resolution and frame rate are fixed by the file.

### Practical notes

- Video uses the GPU's hardware decoder by default. Web wallpapers cost the most.
- Task Manager's GPU percentage ignores clock speed. The docs' example shows 24% load at idle clocks being about 2.6% of real capacity.
- All monitors should be on one GPU. A mismatch forces copies through the CPU and shows up as high `dwm.exe` usage.
- Screen recorders and overlays (ShadowPlay, ReLive, Game Bar) can hook the wallpaper and slow it down.

---

## 5. System integration

### Audio

- Wallpapers can play sound through a selectable Windows output.
- Visualizers record system audio through Windows loopback capture. The recording device and volume (default 50) are configurable.
- It cannot listen to just one app. The documented workaround is a virtual audio cable.

### Media integration (Windows 10+)

Reads song title, artist, album, cover art, playback state and position from the Windows media session. A **Media blocklist** excludes chosen apps.

### RGB lighting

Supports **Razer Chroma** (Synapse 3 or newer) and **Corsair iCUE**, through one plugin. Colours follow the wallpaper. Options include Boost LED colors, reduced update rate and a load delay.

### Windows

- Start with Windows, in normal mode or as a high-priority service.
- **Adjust Windows color**: match the accent colour, or everything, to the wallpaper. [3P]
- **Override lock screen image** with a static snapshot. Live lock-screen wallpapers are not possible.
- **Safe start after hibernation**.
- Tray icon with quick controls. It can be hidden with registry DWORD `hideTrayIcon` = `1` under `HKCU\Software\WallpaperEngine`.
- Global hotkeys.

### Video playback backends

- **Video framework**: includes Scene DX11 with HDR support (default on new installs since 2.8) and DirectShow (LAV Decoder).
- **WebM framework**: includes Prefer Native.

### Command line

Run against the already-running app: `wallpaper64.exe -control <command>`.

| Command | Parameters |
|---|---|
| `pause`, `stop`, `play` | none |
| `mute`, `unmute` | none |
| `openWallpaper` | `-file` plus optional `-location`, `-monitor`, `-preset`, `-playInWindow`, `-width`, `-height`, `-x`, `-y`, `-borderless`, `-activate` |
| `nextWallpaper`, `closeWallpaper`, `getWallpaper` | optional `-location`, `-monitor` |
| `openPlaylist` | `-playlist`, optional `-location`, `-monitor` |
| `openProfile` | `-profile` |
| `applyProperties` | `-properties RAW~({"key":value})~END`, optional `-location`, `-monitor` |
| `hideIcons`, `showIcons` | none |

`-monitor` counts from 0. `-location` is the internal monitor ID from `config.json`.

### What it does not do

- Export wallpapers as video or GIF (the docs suggest OBS or ScreenToGif).
- Run live on the Windows lock screen.
- Run on Linux, macOS or iOS.
- Edit a downloaded scene in the editor, since published scenes are packed.

---

## 6. Workshop and sharing

- Publishing happens only through the app. SteamCMD uploads are treated as tampering, and the docs warn they lead to a ban.
- Required: title (128 bytes), one genre, an age-rating questionnaire and a preview image. Description is optional (about 8,000 bytes).
- Visibility: Public, Friends only or Private.
- Preview: JPG/PNG up to 1024×1024, or a square GIF up to 256×256. Both are capped at 1 MB. A GIF recorder is built in.
- Web projects must be under 1,024 MB.
- Since 2.9, new uploads are reviewed before going public.
- Also shareable: assets, asset packs, effects, SceneScript snippets and presets.
- Removed uploads trigger a block of about 24 hours. Permanent bans affect uploading only.
- Creators must accept a Workshop addendum before their wallpapers can be sent to Android.

**Genres:** Abstract, Animal, Anime, Cartoon, CGI, Cyberpunk, Fantasy, Game, Girls, Guys, Landscape, Medieval, Memes, MMD, Music, Nature, Pixel art, Relaxing, Retro, Sci-Fi, Sports, Technology, Television, Vehicle, Unspecified.

---

## 7. The scene editor

### Layers and assets

| Group | Types |
|---|---|
| Renderables | Image, Text, Sound, Particle system, 3D model, Sprite (3D scenes) |
| Utilities | Solid layer, Solid placeholder, Post-processing layer, Full composition layer, Adjustable composition layer, Path |
| Scene objects | Light, Camera |
| Presets | Clock, 3D clock, light shafts, stars, snow, lightning, smoke and more |

Layers support parenting, attachments, blend modes, tint, opacity, HDR brightness, click events and parallax depth.

- **Image:** up to 8192×8192. Sprite sheets, GIFs and video textures are supported.
- **Text:** custom fonts, outline, shadow, blur, spacing, width and row limits, optional MSDF rendering.
- **Sound:** MP3, OGG, FLAC, WAV; Loop, Random or Single; spatial audio for mono files.

### Image preparation

- Foreground separation, using bounding box, brush, prompt points or polygon.
- Character sheet creation, PSD puppet import and re-import (2.9).
- Automatic depth-map and normal-map generation.

### Effects (47)

| Group | Effects |
|---|---|
| Animate (13) | Foliage Sway, Iris Movement, Pulse, Cloud Motion, Depth Shimmer, Scroll, Shake, Spin, Swing, Twirl, Water Flow, Water Ripple, Water Waves |
| Blur (4) | Blur, Blur (Precise), Motion Blur, Radial Blur |
| Colorize (16) | Blend, Blend Gradient, Chromatic Aberration, Clouds, Color Key, Film Grain, Glitter, Shimmer, Fire, Light Shafts, Nitro, Opacity, Reflection, Tint, VHS, Water Caustics |
| Distort (6) | Fisheye, Perspective, Refraction, Skew, Transform, Water Overlay |
| Enhance (4) | Edge Detection, God Rays, Local Contrast, Shine |
| Interactive (4) | Advanced Fluid Simulation, Cursor Ripple, Depth Parallax, X-Ray |

Effects stack in order on a layer, can be masked with a brush, and have bindable settings. Bloom is scene-wide, in standard and HDR versions.

### Particle systems

- **Emitters (4):** sphere random, box random, layer image, layer path.
- **Initializers (16):** lifetime, size, color, HSV color, color list, alpha, velocity, inherit control point velocity, turbulent velocity, rotation, position offset, angular velocity, position around control point, position between control points, remap initial value, inherit initial value from event.
- **Operators (26):**
  - Motion: movement, move along path, force along path, angular movement, cap velocity, boids.
  - Over lifetime: alpha fade, size change, color change, alpha change.
  - Oscillation: position, alpha, size.
  - Control point: force, maintain distance to a point, maintain distance between points, reduce movement near a point.
  - Field: turbulence, vortex.
  - Data: remap value, inherit value from event.
  - Collision: plane, rectangle, sphere, bounds, animated model.
- **Renderers (4):** sprite, sprite trail, rope, rope trail.
- **Child systems (4):** static, event follow, event spawn, event death.
- Eight control points (0–7), which can follow the mouse.
- Audio response on emission rate, turbulent velocity, turbulence and vortex.

### Puppet warp (2D character animation)

- Workflow: geometry, skeleton, weights, animation.
- Multiple animations blended or added together.
- Bone physics: spring, rigid and kinematic chain (rope), with gravity and wind.
- Inverse kinematics, blend rules, blend shapes and clipping masks.
- Texture channels (such as blinking), appearances (drawing swaps) and attachments.
- 3D perspective extrusion from a depth map.
- Bones can be dragged with the mouse through SceneScript.

### 3D models

- **Import:** `.fbx` recommended. Also `.obj`, `.blend`, `.gltf`, `.3ds`, `.dae`, `.lxo`, `.x`. Axes are -Z forward, +Y up.
- **Materials:** PBR maps (albedo, normal, metallic, roughness, reflection, emissive), toon, rim lighting, and special Fur, Vegetation and Chroma shaders.
- **Animation:** clips, 1D and 2D blends, root motion, events, sync markers and state machines.
- **Physics:** simple presets, or advanced spring and rigid simulation.
- **Dynamic geometry:** built from SceneScript (2.8).

### Lighting, fog and camera

- Lights: point, spot (can project a texture), tube, directional.
- Shadows from up to three point or spot lights, plus one directional light with cascades.
- Volumetric lighting from point, spot and directional lights.
- Up to 256 lights per scene and 16 per screen area. The docs advise 8 or fewer in 2D.
- Distance fog and height fog, usable together.
- Camera paths, field of view, shake, parallax and zoom.

### Timeline animation

- Dope sheet and curve editor. Interpolation is smooth, linear, step or bezier.
- Modes: Loop, Mirror, Single, Time of day.
- A global timeline can be shared across layers. Events trigger scripts.

### Paths (2.9)

Drawn curves that layers, particles and text can follow. Image and text layers can also be bent along them. Modes include characters along path, words along path, fixed length, reveal and stretch.

### User properties

These are the settings a creator exposes to users.

| Kind | Types |
|---|---|
| Inputs | Checkbox, color, slider, combo, text, texture (image or MP4), user shortcut |
| Web only | File, directory (the texture and user shortcut inputs are documented for scenes) |
| Layout | Title, description box, image, divider, group |

- Display conditions show or hide properties (`showclock.value == true`).
- Names can be translated into 38 languages.
- **User shortcuts** open a file, folder, website or command. Only the user can assign the target.

### Texture formats and memory

| Format | Size per pixel | Transparency |
|---|---|---|
| RGBA 8888 | 4 bytes | Yes |
| DXT5 | 1 byte | Yes |
| DXT1 | 0.5 byte | No |

The docs target about 300 MB of active texture memory. The editor warns above 400 MB.

---

## 8. SceneScript

JavaScript (modern ECMAScript, on V8) that controls scenes. Each script binds to one property and returns that property's new value.

**Events**

| Area | Functions |
|---|---|
| Lifecycle | `init`, `update`, `destroy`, `resizeScreen`, `editorDraw` |
| Settings | `applyUserProperties`, `applyGeneralSettings` |
| Mouse | `cursorEnter`, `cursorLeave`, `cursorMove`, `cursorDown`, `cursorUp`, `cursorClick` |
| Media | `mediaStatusChanged`, `mediaPlaybackChanged`, `mediaPropertiesChanged`, `mediaThumbnailChanged`, `mediaTimelineChanged` |
| Animation | `animationEvent`, `cameraEvent` |

**Globals:** `engine`, `thisScene`, `thisLayer`, `thisObject`, `input`, `localStorage`, `shared`, `console`.

**Modules:** `WEMath`, `WEVector`, `WEColor`. No others can be imported.

**What scripts can do**

- Create, duplicate, reorder and destroy layers; generate 2D and 3D geometry.
- Control particles, sound, video textures, bones, blend shapes, state machines and cameras.
- Read audio in 16, 32 or 64 bands per channel.
- Animate with `engine.animate`, and set timers with `engine.setTimeout` and `engine.setInterval`.
- Save up to 100,000 bytes per storage location.

**What scripts cannot do:** use the network, files, DOM, keyboard, mouse wheel or right button.

---

## 9. Shaders

- Custom effects use loosely written GLSL (`.vert`, `.frag`), translated to HLSL Shader Model 5.0 on Windows and GLSL ES 3.00 on Android.
- Settings are declared in shader comments. `[COMBO]` defines compile-time options, and user uniforms start with `u_`.
- Engine uniforms include `g_Time`, `g_Daytime`, `g_Frametime`, `g_PointerPosition`, `g_Screen`, `g_Texture0Resolution`, and `g_AudioSpectrum16/32/64` Left and Right.
- Include files: `common.h`, `common_fragment.h`, `common_vertex.h`, `common_blending.h`.
- Texture inputs can be paintable masks: `opacitymask`, `rgbmask`, `flowmask`.
- Shaders that fail on Android are dropped automatically.

---

## 10. Web wallpapers

**Runtime.** Chromium Embedded Framework, loaded from `file:///`. Canvas, WebGL and localStorage work. Not available on Android.

**Restrictions**

- Files outside the project folder are blocked, except those the user picks through a property.
- No iframes, navigation, popups, downloads, keyboard, wheel or right-click.
- H.264 and H.265 do not play. Use VP8, VP9 or AV1.
- `localStorage` is shared by all web wallpapers on the same monitor.

**JavaScript API**

| API | Purpose |
|---|---|
| `wallpaperPropertyListener.applyUserProperties` | User settings; later calls contain only what changed |
| `wallpaperPropertyListener.applyGeneralProperties` | FPS limit and language |
| `wallpaperPropertyListener.setPaused` | Pause state |
| `userDirectoryFilesAddedOrChanged`, `userDirectoryFilesRemoved` | Folder contents (`fetchall` mode) |
| `wallpaperRequestRandomFileForProperty` | Random file from a folder (`ondemand` mode) |
| `wallpaperRegisterAudioListener` | 128 values about 30 times a second: 0–63 left, 64–127 right, bass first |
| `wallpaperRegisterMedia{Status,Properties,Thumbnail,Playback,Timeline}Listener` | Now-playing data |
| `wallpaperGetUtilities()` | `isScreensaver()`, `isWallpaper()` |
| `wallpaperPluginListener.onPluginLoaded` | RGB plugin is ready |
| `wpPlugins.led.setAllDevicesByImageData` | Send a small image to RGB devices |
| `window.cue` | Corsair iCUE functions |

The app does **not** cap the frame rate of web wallpapers. The page must respect `properties.fps` itself.

**Debugging:** General tab → Developers → Open Devtools.

---

## 11. Android app

- Free, no ads, Android 10 or newer. Available from Google Play or as an APK.
- Plays scene and video wallpapers. Web wallpapers are not supported, and all playback is silent.
- Cannot download from the Workshop. Wallpapers come from the PC by:
  - **Wi-Fi pairing** with a four-digit PIN (UDP 7884, TCP 7889), or
  - **`.mpkg` files** exported on the PC and imported on the phone.
- Scenes are optimised for mobile during transfer, at a chosen quality level.
- Supports settings, playlists, a quality level, an FPS limit and pausing in power-saving mode.
- Lock-screen support depends on the phone maker.
- Not available on mobile: HDR bloom, volumetric lighting, 2D shadows.

---

## 12. How it works inside

### Processes

| File | Role |
|---|---|
| `wallpaper64.exe`, `wallpaper32.exe` | Main runtime for scene and video |
| `bin\wallpaperui.exe` | Browser and editor UI (named `ui32.exe` before 2.8) |
| `bin\webwallpaper32.exe` or `webwallpaper64.exe` | Chromium host for web wallpapers |
| `launcher.exe` | Launcher |

Written in C++, JavaScript and PHP (Wikipedia). Scenes render with DirectX 11.

### Files on disk

| Location | Contents |
|---|---|
| `steamapps\common\wallpaper_engine\projects\myprojects` | The user's own projects |
| `...\projects\defaultprojects` | Bundled wallpapers |
| `...\projects\backup` | Manual backups |
| `steamapps\workshop\content\431960` | Workshop downloads |
| `config.json` | App configuration, including monitor IDs |

Every wallpaper has a `project.json` with its type, main file, title, tags, ratings, properties and translations. A scene adds `scene.json` (layers, options, bindings) and folders for materials, models, particles, effects, shaders, scripts, sounds and fonts.

### `.pkg` container [RE]

Published scenes are packed into `scene.pkg`. All values are little-endian.

1. Magic: int32 length, then the string.
2. Entry count: int32.
3. Per entry: path (int32 length, then UTF-8), offset (int32), length (int32).
4. File data. Offsets count from the end of the entry table.

### `.tex` texture [RE]

1. `TEXV0005`, then `TEXI0001`, both null-terminated.
2. Header: format, flags, texture width, texture height, image width, image height, unknown. Four bytes each.
3. Image container, `TEXB0001` to `TEXB0004`. Version 3 adds a source image format. Version 4 adds MP4 video.
4. Mipmaps, with optional LZ4 compression from version 2.
5. Animation frames (`TEXS0001` to `TEXS0003`), if the GIF flag is set.

Formats: 0 = RGBA8888, 4 = DXT5, 6 = DXT3, 7 = DXT1, 8 = RG88, 9 = R8.
Flags: 2 = clamp UVs, 4 = GIF, 32 = video texture. Flag 1 concerns interpolation, but the two sources disagree on whether it turns it on or off.

### Drawing behind the desktop icons

Wallpaper Engine's docs say only that wallpapers are part of the desktop and must share a GPU with Windows Explorer. Its exact method is not published. Similar programs do this [RE]:

1. Find the `Progman` window and send it the undocumented message `0x052C`, which creates a `WorkerW` window behind the icons.
2. Find the `WorkerW` next to the one holding `SHELLDLL_DefView` (the icons).
3. Make the wallpaper window its child with `SetParent`.

**Windows 11 24H2 changed this** [RE]. The icons now stay inside `Progman`, which has the `WS_EX_NOREDIRECTIONBITMAP` style, and the wallpaper `WorkerW` is a child of `Progman`. Projects now add a layered child window to `Progman`, placed between the icons and that `WorkerW`. They keep the older method for Windows 10.

---

## 13. History, security and alternatives

### Major versions

Dates marked * were read from a summary of the release feed, not the original text.

| Version | Date | Main additions |
|---|---|---|
| Early Access | Oct 2016 | First public release |
| 1.0.1424 | Sep 2018* | Global hotkeys, multi-monitor profiles |
| 1.1 | Nov 2018* | Leaves Early Access |
| 1.1.154 | Apr 2019* | SceneScript, 3D models in 2D scenes |
| 1.1.232 | Sep 2019 | Text layers, clocks |
| 1.1.301 | Dec 2019 | Command line |
| 1.1.341 | Feb 2020 | Razer Chroma |
| 1.2.6 | May 2020 | Asset sharing, shader editor |
| 1.4.107 | Dec 2020* | Puppet warp, timelines, HDR bloom |
| 1.6 | Jun 2021* | Screensavers, lighting, foreground separation |
| 2.0 | Nov 2021 | Android app, Depth Parallax, weekday playlists |
| 2.1 | Jun 2022 | Inverse kinematics, user texture and video imports |
| 2.2 | Oct 2022 | Media integration, fluid simulation |
| 2.3 | Sep 2023 | 3D model editor, cameras, light types |
| 2.4 | Feb 2024 | Shadows, volumetrics, fog, localStorage |
| 2.5 | May 2024 | Playlist transitions; Windows 7 and 8 dropped |
| 2.6 | Feb 2025 | Clipping masks, rope physics, Windows 11 24H2 fixes |
| 2.7 | Sep 2025 | Particle overhaul, user shortcuts, 25 image filters |
| 2.8 | May 2026 | 64-bit UI, dynamic models, HDR video |
| 2.9 | Dec 2026 | Paths, Quick Effects, day/night playlists, state machines |

### Security

- **16 June 2026:** Kaspersky reported dozens of malicious application wallpapers, spreading since late 2025. One sample installed a DarkKomet-family backdoor and hijacked the live Steam session, which attackers could use to upload more.
- **29 June 2026 (2.8.42):** application wallpapers were removed from the Workshop. The developers put them at about 0.5% of all wallpapers.
- **2 December 2026 (2.8.52):** attackers uploaded forged "Scene" items that got the app to offer to run an `.exe`. The hotfix closed this and removed all application-wallpaper code, so local ones stopped working too.
- **10 December 2026 (2.9):** uploads are reviewed before going public. Iframes and redirects are gone from Workshop web wallpapers. The notes also disclose a critical flaw fixed in October, with no abuse detected. They do not describe it or say whether it relates to the 2 December attack.

**Lesson for any similar product:** shared content should never be able to start native code.

### Alternatives

| | Wallpaper Engine | Lively Wallpaper |
|---|---|---|
| Price | Paid | Free |
| Licence | Proprietary | GPL-3.0 |
| Types | Scene, web, video | Video/GIF, web, application/games |
| Editor | Full 2D/3D editor | None found in the sources read |
| Library | Steam Workshop | No equivalent found in the sources read |
| Interface | Own UI | WinUI 3 |
| Video | Own renderer, or DirectShow | mpv or VLC |
| Extras | RGB, Android, SceneScript | Shadertoy URLs, hardware readings, command line |

Community project **linux-wallpaperengine** plays many of these wallpapers on Linux, using the assets of a purchased copy. Support is partial.

---

## 14. Known gaps and conflicts

- **App settings labels.** The official help site has no full list. Section 4's items marked [3P] and the exact quality options come from guides and scattered mentions. The installed app is the best source for these.
- **Web wallpaper process.** Help pages disagree on `webwallpaper32.exe` or `webwallpaper64.exe`. The page saying it is always 32-bit [Old] probably predates 2.8.
- **When local application wallpapers stopped.** The 2.9 notes list the removal, but the developers' hotfix post says 2.8.52 already did it. This document uses the hotfix post.
- **Light limits.** Release notes for 2.6 say the limit was removed. Current docs give 256 per scene and 16 per area. This document uses the current docs.
- **Hotfix year.** The Steam post shows "2 Dec" without a year. 2026 is inferred from the surrounding versions.
- **Not found:** `.mpkg` internals, `.mdl` animation data, sales figures, and Wallpaper Engine's own method for attaching to the desktop.
- **Pages that would not load:** Google Play listing, VideoCardz article, Windows Central comparison.

---

## 15. Sources

**Official**

- [Steam store page](https://store.steampowered.com/app/431960/Wallpaper_Engine/), [website](https://www.wallpaperengine.io/en), [Android page](https://www.wallpaperengine.io/android/en)
- [Designer documentation](https://docs.wallpaperengine.io/en/), [scene reference](https://docs.wallpaperengine.io/scene/ai-reference.md), [web reference](https://docs.wallpaperengine.io/web/ai-reference.md), [SceneScript definitions](https://docs.wallpaperengine.io/reference/lib.sceneScript.d.ts)
- [Help site](https://help.wallpaperengine.io/en/), [command line](https://help.wallpaperengine.io/en/functionality/cli.html), [application rules](https://help.wallpaperengine.io/en/functionality/applicationrules.html)
- [Release announcements](https://steamcommunity.com/app/431960/announcements/), [release feed](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=431960&count=60&maxlength=0&format=json), [Security Hotfix 2.8.52](https://steamcommunity.com/app/431960/discussions/2/574934148152609745/)

**Community and press**

- [RePKG](https://github.com/notscuffed/repkg) and [linux-wallpaperengine docs](https://github.com/Almamu/linux-wallpaperengine/tree/main/docs) for file formats
- [DynamicWallpaper guide](https://dynamicwallpaper.readthedocs.io/en/docs/dev/make-wallpaper.html) for drawing behind the icons
- Windows 11 24H2 changes: [Intonaco](https://github.com/77worldd/Intonaco/pull/5), [LiteWall](https://github.com/sahrulportfolio-cpu/LiteWall/releases/tag/v2.3.5), [Rexpaper](https://github.com/rexxpaper/rexpaper/pull/1)
- [Lively Wallpaper](https://github.com/rocksdanister/lively)
- [Wikipedia](https://en.wikipedia.org/wiki/Wallpaper_Engine), [Kaspersky's malware report](https://securelist.com/dozens-of-malicious-wallpapers-found-on-steam-workshop/120186/), [PC Guide on the malware](https://www.pcguide.com/news/malware-that-can-steal-your-steam-login-details-found-in-wallpaper-engine-and-flagged-by-researchers/)
- [Alphr on playlists](https://www.alphr.com/wallpaper-engine-create-playlist/) (2021), [TechBloat guide](https://www.techbloat.com/how-to-use-wallpaper-engine-full-guide-wallpaper-engine-tutorial.html), [Steam thread on Windows colours](https://steamcommunity.com/app/431960/discussions/1/3182358518950860932/)
