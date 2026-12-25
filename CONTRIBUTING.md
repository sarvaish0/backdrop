# Contributing

Bug reports, ideas, fixes and new wallpapers are welcome. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Reporting a bug or suggesting a feature

[Open an issue](https://github.com/sarvaish0/backdrop/issues/new/choose) and fill in the template. Report security problems privately, as described in the [security policy](SECURITY.md).

For a large change, open an issue before you write it, so the approach can be agreed first.

## Set up

You need Windows 10 or 11 and [Node.js](https://nodejs.org) 22 or newer.

```powershell
npm install
```

```powershell
npm start
```

## Before you open a pull request

```powershell
npm test
```

If you changed how wallpapers are shown, paused or clicked, also run the desktop checks described under **Develop** in the [README](README.md). [docs/design.md](docs/design.md) explains why the app is built the way it is.

Keep each pull request to one change, and say how you tested it.

## Adding a sample wallpaper

1. Create `wallpapers/<folder>/index.html`. Keep everything it loads inside that folder.
2. Add it to the end of `SAMPLES` in `src/main/index.js`. The order matters, because the app counts how many samples each person has already been offered.
3. Draw its library picture and check it for script errors:

```powershell
npx electron test/manual/render-previews.js $env:TEMP\backdrop-previews <folder>
```

Only submit artwork and code you made yourself or are allowed to share. Contributions are released under the [MIT license](LICENSE).
