<p align="center">
  <img src="build/icon.png" width="96" alt="VioRefiner logo" />
</p>

<h1 align="center">VioRefiner</h1>

<p align="center">Turn MP4 clips into tiny animated <b>AVIF</b> images: a modern desktop app powered by your own FFmpeg.</p>

---

Animated AVIF is typically **10–20× smaller than GIF** at better quality, and every modern browser supports it. VioRefiner wraps FFmpeg's AV1 encoders in a calm, violet-on-black interface: drop a video, trim it, pick a preset, convert.

## Features

- **Drag & drop or Ctrl+O** to import MP4/M4V, with an instant preview and metadata.
- **Trim** with a dual-handle timeline; playback loops inside the selection.
- **Presets** (Small / Balanced / High) plus **advanced options**: encoder (SVT-AV1, libaom, rav1e), CRF, speed, frame rate, max width, loop and chroma.
- **Live progress** with ETA, encoding fps and speed, and **cancel at any time**. Partial files are never left behind.
- A **result screen** with the AVIF preview, before/after size and the percentage saved.
- **Settings**: FFmpeg path (auto-detect or browse), output folder, file-name pattern (`{name} {preset} {date} {time}`), existing file handling and theme.
- **Dark, light and system themes**, a keyboard-first workflow, and WCAG 2.1 AA contrast (checked by automated axe tests).
- **Secure Electron setup**: sandboxed renderer, context isolation, strict CSP, no Node in the UI, and no network access or telemetry.

## Requirements

VioRefiner uses the FFmpeg installed on your computer. You need **FFmpeg 5.1 or newer** with at least one AV1 encoder (`libsvtav1`, `libaom-av1` or `librav1e`).

| OS            | Install                                                  |
| ------------- | -------------------------------------------------------- |
| Windows       | `winget install Gyan.FFmpeg` (or `choco install ffmpeg`) |
| macOS         | `brew install ffmpeg`                                    |
| Debian/Ubuntu | `sudo apt install ffmpeg`                                |

The app looks for FFmpeg in Settings first, then `VT_FFMPEG_PATH`, then `PATH`, then common install folders (WinGet links, `C:\ffmpeg\bin`, Homebrew, `/usr/bin`). If it can't find FFmpeg, it shows an install guide and a **Locate ffmpeg…** button.

## Development

```powershell
npm install
npm run dev          # start with hot reload
npm run build        # production build into out/
npm start            # run the production build
```

| Script                  | What it does                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `npm run typecheck`     | TypeScript (main + renderer)                                                           |
| `npm run lint`          | ESLint                                                                                 |
| `npm test`              | Vitest unit tests                                                                      |
| `npm run test:coverage` | Unit tests with coverage (≥ 90 % lines enforced)                                       |
| `npm run test:e2e`      | Build, then the Playwright end-to-end suite (uses a fake FFmpeg, so no install needed) |
| `npm run test:real`     | Build, then convert a real clip with the FFmpeg on your `PATH` (skipped if absent)     |
| `npm run dist`          | Build installers into `release/<version>/` (Windows: NSIS setup + portable)            |

### Project layout

```
src/
  main/        Electron main process: IPC, settings, media protocol
    ffmpeg/    locate · inspect · probe · args (pure) · progress (pure) · convert
  preload/     contextBridge → window.vt (typed API)
  renderer/    React 19 + Tailwind v4 UI, Zustand store
  shared/      types, presets, error messages, formatting
tests/
  unit/        Vitest
  e2e/         Playwright + Electron (fake FFmpeg in tests/fixtures/fake-ffmpeg)
docs/          BRD, SRS, UI/UX spec, HTML mockup, UML (draw.io), test plan
```

## Documentation

- [Business Requirements (BRD)](docs/BRD.md)
- [Software Requirements Specification (SRS)](docs/SRS.md), including the traceability matrix
- [UI/UX specification](docs/UI-UX.md) and the [clickable mockup](docs/ui-mockup.html)
- [UML diagrams](docs/uml/README.md): editable draw.io sources plus SVGs
- [Test plan](docs/TEST-PLAN.md)

## License

MIT. FFmpeg is a separate project, licensed under LGPL/GPL; VioRefiner only runs it as an external program and does not bundle it.
