# Software Requirements Specification (SRS)

**Product:** VioRefiner — MP4 → AVIF Converter
**Version:** 1.0
**Date:** 2026-11-26
**Related:** [BRD](BRD.md) · [UI/UX](UI-UX.md) · [UML diagrams](uml/README.md) · [Test plan](TEST-PLAN.md)

---

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements, architecture, interfaces and data model for VioRefiner v1.0. It is the single source of truth for implementation and test design.

### 1.2 Scope

A desktop Electron application that converts one MP4 at a time to animated AVIF by invoking the user's system FFmpeg. See BRD §7 for scope boundaries.

### 1.3 Definitions

See BRD §13. Additionally: **main** = Electron main process; **renderer** = UI process; **preload** = isolated bridge script; **capabilities** = the detected features of the FFmpeg build.

### 1.4 References

- FFmpeg documentation: `ffmpeg -h muxer=avif`, `-h encoder=libsvtav1|libaom-av1|librav1e`
- Electron security checklist
- WCAG 2.1

---

## 2. Overall description

### 2.1 Product perspective

Stand-alone desktop app. External dependency: FFmpeg ≥ 5.1 and (optionally) ffprobe, installed by the user.
Detailed UML (component, class, sequence, state, activity and deployment diagrams): [uml/README.md](uml/README.md).

```
┌──────────────────────── Electron ────────────────────────┐
│ Renderer (React, sandboxed)                              │
│   UI ── Zustand store ── window.vt (typed API)           │
│                │ contextBridge / IPC                     │
│ Preload ───────┘                                         │
│ Main (Node)                                              │
│   ipc.ts ─┬─ settings.ts (JSON in userData)              │
│           ├─ ffmpeg/locate · inspect · probe             │
│           ├─ ffmpeg/args (pure) · progress (pure)        │
│           ├─ ffmpeg/convert (child_process.spawn)        │
│           └─ protocol.ts (vt-media:// file streaming)    │
└───────────────────────────┬──────────────────────────────┘
                            │ spawn (no shell)
                     system ffmpeg / ffprobe
```

### 2.2 User classes

Web developers, designers, content creators (BRD §6). No admin/multi-user roles.

### 2.3 Operating environment

- Windows 10/11 x64 (primary, verified), macOS 12+, Linux (buildable).
- Minimum window 900×600, default 1100×720.

### 2.4 Design constraints

- Electron + React 19 + TypeScript (strict) + Tailwind CSS v4.
- FFmpeg invoked only via `spawn(binary, argsArray)` — never through a shell.
- No network requests; fonts and icons bundled.

---

## 3. Functional requirements

Priority: **M** = must, **S** = should.

### 3.1 FFmpeg management

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                   | Pri |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| FR-01 | On start-up the app shall locate FFmpeg in this order: (1) custom path from settings, (2) environment variable `VT_FFMPEG_PATH`, (3) system `PATH` (`where` / `which`), (4) common install folders (`C:\ffmpeg\bin`, `%ProgramFiles%\ffmpeg\bin`, `%LOCALAPPDATA%\Microsoft\WinGet\Links`, `/opt/homebrew/bin`, `/usr/local/bin`, `/usr/bin`). ffprobe is looked up next to the found ffmpeg. | M   |
| FR-02 | The app shall validate the found binary by running `-version`, `-encoders`, `-muxers` (and `-h muxer=avif`) and derive **capabilities**: version string, major/minor, available AV1 encoders, AVIF muxer presence, loop-option support, ffprobe availability.                                                                                                                                 | M   |
| FR-03 | If FFmpeg is not found, the app shall display the _FFmpeg missing_ onboarding card with per-OS install instructions, a **Locate ffmpeg…** button (file dialog) and a **Re-check** button. Conversion shall be disabled.                                                                                                                                                                       | M   |
| FR-04 | If FFmpeg is older than 5.1, lacks the `avif` muxer, or has no AV1 encoder, the app shall display a specific warning (`FFMPEG_TOO_OLD`, `NO_AVIF_MUXER`, `NO_AV1_ENCODER`) and disable conversion.                                                                                                                                                                                            | M   |
| FR-05 | Users can set a custom FFmpeg path in Settings; the app re-validates immediately and shows version and encoders. Users can reset to auto-detect.                                                                                                                                                                                                                                              | M   |

### 3.2 Input

| ID    | Requirement                                                                                                                                                                                                        | Pri |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| FR-06 | Users can import a file through a native open dialog (filter: `*.mp4`, `*.m4v`) via button or `Ctrl/Cmd+O`.                                                                                                        | M   |
| FR-07 | Users can drag and drop a file onto the drop zone. The zone highlights on drag-over.                                                                                                                               | M   |
| FR-08 | The app shall reject files that do not exist or whose extension is not `.mp4`/`.m4v`, showing an error toast (`INPUT_UNSUPPORTED`). Only one file is loaded at a time; a new import replaces the current one.      | M   |
| FR-09 | After import the app shall probe the file (ffprobe JSON, fallback: parse `ffmpeg -i` stderr) and display: file name, resolution, frame rate, duration, file size, video codec. Probe failure shows `PROBE_FAILED`. | M   |

### 3.3 Preview and trim

| ID    | Requirement                                                                                                                                                                                                                                       | Pri |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| FR-10 | The app shall play the loaded video in an embedded player (muted, play/pause, scrub), served through the `vt-media://` protocol with HTTP Range support.                                                                                          | M   |
| FR-11 | Users can set trim start and end via a dual-handle slider (step 0.1 s, min length 0.1 s) and via "Set start/end to current time" buttons. The selected range and its length are displayed as `mm:ss.s`. Playback loops within the selected range. | M   |

### 3.4 Encoding options

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                | Pri |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| FR-12 | The app shall offer presets **Small**, **Balanced** (default), **High** and an implicit **Custom** state. Selecting a preset sets the advanced options per table §6.3.                                                                                                                                                                                                                     | M   |
| FR-13 | Advanced options: encoder (only detected ones enabled; default by preference SVT-AV1 → libaom → rav1e), quality CRF 0–63, speed 0–10, FPS (Source/30/24/15/10), max width (Source/1920/1280/720/480), loop (Infinite/Once — "Once" enabled only if supported), pixel format (yuv420p / yuv444p — 444 disabled for SVT-AV1). Changing any advanced value switches the preset to **Custom**. | M   |
| FR-14 | Output path = output folder + filename pattern. Output folder: _same as source_ (default) or custom folder. Pattern supports `{name}` (source base name), `{preset}`, `{date}` (YYYYMMDD), `{time}` (HHmmss); default `{name}`; extension `.avif` is always appended. Invalid filename characters are replaced by `_`.                                                                     | M   |
| FR-15 | If the output file exists, behaviour follows the _existing file handling_ setting: **Ask** (default — confirm dialog: Overwrite / Keep both / Cancel), **Overwrite**, **Keep both** (append ` (1)`, ` (2)`, …).                                                                                                                                                                            | M   |

### 3.5 Conversion

| ID    | Requirement                                                                                                                                                                                                                                                       | Pri |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| FR-16 | **Convert** (button or `Ctrl/Cmd+Enter`) starts FFmpeg with arguments built per §6.2. Only one conversion can run at a time (`BUSY`). The encoder writes to `<output>.part` and renames it to the final path on success.                                          | M   |
| FR-17 | During conversion the app shall show percentage, a progress ring/bar, elapsed time, ETA, encoding fps and speed, updated at least 2× per second. Percentage = output time / trimmed duration, clamped 0–100.                                                      | M   |
| FR-18 | Users can cancel (button or `Esc`). The process is terminated, the `.part` file deleted and the UI returns to the loaded state with a "Conversion cancelled" toast.                                                                                               | M   |
| FR-19 | On success the app shall show the result screen: animated AVIF preview, source size → output size, percentage saved, duration of conversion, and actions **Show in folder**, **Open**, **Convert another** (clears input) and **Back to settings** (keeps input). | M   |
| FR-20 | On failure the app shall show the error screen with a human-readable message for the error code, an expandable raw FFmpeg log (last 200 lines) and **Copy log** / **Try again** actions.                                                                          | M   |

### 3.6 Settings, theme and shell

| ID    | Requirement                                                                                                                                                                                                                                                                            | Pri |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| FR-21 | Settings dialog (gear icon or `Ctrl/Cmd+,`) contains: FFmpeg path, output folder, filename pattern, existing file handling, theme. Changes are saved immediately to `settings.json` in the user-data folder and restored on next start. Last used encoding options are also persisted. | M   |
| FR-22 | Theme can be **System** (default, follows OS), **Light**, **Dark**; applied instantly via `data-theme` on `<html>`; a quick toggle is in the title bar.                                                                                                                                | M   |
| FR-23 | Custom frameless title bar with app name, theme toggle, settings button and window controls (minimise, maximise/restore, close) on Windows/Linux; native traffic lights on macOS. The bar is a drag region.                                                                            | M   |
| FR-24 | Keyboard shortcuts: `Ctrl/Cmd+O` open, `Ctrl/Cmd+Enter` convert, `Esc` cancel conversion / close dialog, `Ctrl/Cmd+,` settings, `Space` play/pause preview when the player has focus.                                                                                                  | S   |
| FR-25 | Notifications are shown as non-blocking toasts (auto-dismiss 4 s, `role="status"`).                                                                                                                                                                                                    | S   |

---

## 4. Non-functional requirements

| ID     | Category        | Requirement                                                                                                                                                                                                                                                          |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 | Performance     | App window visible < 2 s after launch on a mid-range PC. FFmpeg validation runs asynchronously and must not block first paint.                                                                                                                                       |
| NFR-02 | Responsiveness  | Encoding runs in a child process; the UI stays at 60 fps during conversion. Progress events are throttled to ≤ 10/s.                                                                                                                                                 |
| NFR-03 | Security        | `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`; strict CSP; navigation and `window.open` blocked; IPC arguments validated in main; `vt-media://` serves only files explicitly imported or produced in the current session. |
| NFR-04 | Reliability     | No partial output files left after cancel or failure. A crashed FFmpeg process produces an error screen, never a hung UI.                                                                                                                                            |
| NFR-05 | Accessibility   | WCAG 2.1 AA contrast; every control reachable and operable by keyboard with visible focus ring; ARIA labels on icon buttons; `prefers-reduced-motion` disables non-essential animation; zero serious/critical axe violations.                                        |
| NFR-06 | Usability       | Primary flow (import → convert) completable in ≤ 3 interactions.                                                                                                                                                                                                     |
| NFR-07 | Portability     | Windows 10+ verified; macOS/Linux build targets configured.                                                                                                                                                                                                          |
| NFR-08 | Maintainability | TypeScript strict, ESLint clean, pure functions for argument building and progress parsing with ≥ 90 % unit coverage.                                                                                                                                                |
| NFR-09 | Privacy         | No telemetry, no network access.                                                                                                                                                                                                                                     |
| NFR-10 | i18n-readiness  | All UI strings centralised in `src/renderer/i18n/en.ts`.                                                                                                                                                                                                             |
| NFR-11 | Testability     | Test seams: `VT_FFMPEG_PATH` (in unpackaged builds it may point to a `.js` fake run with Electron's Node), `VT_USER_DATA` (isolated settings), native dialogs stubbable from Playwright.                                                                             |

---

## 5. External interface requirements

### 5.1 User interface

Defined in [UI-UX.md](UI-UX.md).

### 5.2 Software interfaces — FFmpeg

- `ffmpeg -hide_banner -version | -encoders | -muxers | -h muxer=avif`
- `ffprobe -v error -print_format json -show_format -show_streams <file>`
- Conversion command §6.2. Progress read from `-progress pipe:1` on stdout; log read from stderr.

### 5.3 IPC interface (`window.vt`, exposed by preload)

| Method                                                    | Channel                              | Returns                                                                   |
| --------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| `ffmpeg.status()`                                         | `ffmpeg:status`                      | `FfmpegStatus`                                                            |
| `ffmpeg.recheck()`                                        | `ffmpeg:recheck`                     | `FfmpegStatus`                                                            |
| `ffmpeg.pickPath()`                                       | `ffmpeg:pick`                        | `FfmpegStatus \| null`                                                    |
| `ffmpeg.setPath(path \| null)`                            | `ffmpeg:set-path`                    | `FfmpegStatus`                                                            |
| `file.pick()`                                             | `file:pick`                          | `string \| null`                                                          |
| `file.pathForFile(file)`                                  | (preload, `webUtils.getPathForFile`) | `string`                                                                  |
| `file.load(path)`                                         | `file:load`                          | `Result<LoadedVideo>`                                                     |
| `convert.resolveOutput(job)`                              | `convert:resolve-output`             | `{ path, exists }`                                                        |
| `convert.start(job)`                                      | `convert:start`                      | `Result<ConversionResult>`                                                |
| `convert.cancel()`                                        | `convert:cancel`                     | `void`                                                                    |
| `convert.onProgress(cb)`                                  | `convert:progress` (event)           | unsubscribe fn                                                            |
| `settings.get()` / `settings.set(patch)`                  | `settings:get` / `settings:set`      | `Settings`                                                                |
| `dialog.pickOutputDir()`                                  | `dialog:pick-dir`                    | `string \| null`                                                          |
| `shell.showInFolder(path)` / `shell.open(path)`           | `shell:show` / `shell:open`          | `void`                                                                    |
| `win.minimize()` / `win.toggleMaximize()` / `win.close()` | `win:*`                              | `void`                                                                    |
| `app.info()`                                              | `app:info`                           | `{ version, platform }`                                                   |
| `clipboard.write(text)`                                   | `clipboard:write`                    | `void` (main-process clipboard; the renderer has no clipboard permission) |

`Result<T> = { ok: true, value: T } | { ok: false, error: { code: ErrorCode, message: string, log?: string } }`

---

## 6. Detailed design

### 6.1 Data model (`src/shared/types.ts`)

```ts
type Encoder = 'libsvtav1' | 'libaom-av1' | 'librav1e';
type PresetId = 'small' | 'balanced' | 'high' | 'custom';
type ThemeMode = 'system' | 'light' | 'dark';
type ExistingFileHandling = 'ask' | 'overwrite' | 'keep-both';

interface EncodeOptions {
  encoder: Encoder; crf: number /*0-63*/; speed: number /*0-10*/;
  fps: number | null /*null=source*/; maxWidth: number | null; loop: 'infinite' | 'once';
  pixelFormat: 'yuv420p' | 'yuv444p';
}
interface Capabilities {
  version: string; major: number; minor: number;
  encoders: Encoder[]; avifMuxer: boolean; loopOption: boolean; hasProbe: boolean;
}
interface FfmpegStatus {
  state: 'ok' | 'missing' | 'unsupported'; ffmpegPath: string | null; ffprobePath: string | null;
  source: 'settings' | 'env' | 'path' | 'common' | null;
  capabilities: Capabilities | null; issue: ErrorCode | null;
}
interface VideoMeta { width; height; fps; duration /*s*/; codec; size /*bytes*/; }
interface LoadedVideo { path; name; meta: VideoMeta; url /*vt-media://*/; }
interface ConversionJob { input; trimStart; trimEnd; options: EncodeOptions; preset: PresetId; overwrite?: 'overwrite' | 'keep-both'; }
interface ConversionProgress { percent; outTimeSec; fps; speed; elapsedSec; etaSec | null; }
interface ConversionResult { output; url; inputSize; outputSize; elapsedSec; }
interface Settings {
  ffmpegPath: string | null; outputDir: string | null /*null = same as source*/;
  filenamePattern: string; overwrite: ExistingFileHandling; theme: ThemeMode;
  lastPreset: PresetId; lastOptions: EncodeOptions | null;
}
```

### 6.2 FFmpeg command specification

```
ffmpeg -hide_banner -nostats -y -progress pipe:1
       [-ss <trimStart>] [-t <trimEnd − trimStart>] -i <input>
       -vf "<filters>"     # fps=<fps>, scale='min(<maxWidth>,iw)':-2:flags=lanczos
                           # or, when not downscaling, scale=trunc(iw/2)*2:trunc(ih/2)*2 (AV1 4:2:0 needs even sizes)
       -an
       <encoder args>
       -pix_fmt <pixelFormat>
       [-loop 1]            # only when loop = once and muxer supports it
       -f avif <output>.part
```

`-ss/-t` are emitted only when the range differs from the full clip (> 0.05 s difference). The fps filter is skipped when the target is ≥ the source rate, and scaling is skipped when the source is already narrower than the maximum width.

Encoder argument mapping (unified CRF _c_ 0–63, unified speed _s_ 0–10):

| Encoder    | Arguments                                                                                                                                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| libsvtav1  | `-c:v libsvtav1 -crf c -preset round(s × 1.2)` (clamped 0–12)                                                                                                                                                                                                              |
| libaom-av1 | `-c:v libaom-av1 -crf c -b:v 0 -cpu-used round(s × 0.8)` (0–8) `-row-mt 1`                                                                                                                                                                                                 |
| librav1e   | `-c:v librav1e -qp round(c × 255 / 63) -speed round(4 + s × 0.6) -tiles t` (speed 4–10, because rav1e is much slower than the other encoders at equal settings; t = 8 / 4 / 2 for output width ≥ 1280 / ≥ 640 / smaller, since rav1e only uses several cores across tiles) |

### 6.3 Presets

| Preset   | CRF | Speed | FPS    | Max width |
| -------- | --- | ----- | ------ | --------- |
| Small    | 42  | 7     | 15     | 720       |
| Balanced | 32  | 6     | 24     | 1280      |
| High     | 24  | 4     | Source | Source    |

Encoder, loop and pixel format are kept when switching presets.

### 6.4 Progress parsing

`-progress` emits `key=value` lines grouped into blocks ending with `progress=continue|end`. The parser buffers partial lines across chunks; on each block it reads `out_time_us` (fallbacks: `out_time_ms` — microseconds in FFmpeg — then `out_time` `HH:MM:SS.ffffff`), `fps`, `speed` (`1.5x`). ETA = (duration − outTime) / (outTime / elapsed) once outTime > 0.

### 6.5 Error codes

| Code                      | User message                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `FFMPEG_NOT_FOUND`        | FFmpeg was not found on this computer.                                                                                                           |
| `FFMPEG_TOO_OLD`          | Your FFmpeg is too old. Version 5.1 or newer is required for AVIF.                                                                               |
| `NO_AVIF_MUXER`           | This FFmpeg build cannot write AVIF files.                                                                                                       |
| `NO_AV1_ENCODER`          | This FFmpeg build has no AV1 encoder (SVT-AV1, libaom or rav1e).                                                                                 |
| `FFMPEG_INVALID`          | The selected file is not a working FFmpeg executable.                                                                                            |
| `INPUT_NOT_FOUND`         | The selected video no longer exists.                                                                                                             |
| `INPUT_UNSUPPORTED`       | Only MP4 videos are supported.                                                                                                                   |
| `PROBE_FAILED`            | Could not read this video. It may be damaged.                                                                                                    |
| `OUTPUT_DIR_NOT_WRITABLE` | Cannot write to the output folder. (Checked by writing a probe file; missing folders are created; the details show the folder and system error.) |
| `BUSY`                    | A conversion is already running.                                                                                                                 |
| `CONVERSION_FAILED`       | FFmpeg could not convert this video.                                                                                                             |
| `CONVERSION_CANCELLED`    | Conversion cancelled.                                                                                                                            |

### 6.6 State machine (renderer)

```
            ┌────────── import ─────────┐
 [empty] ───┘                           ▼
    ▲                               [loaded] ◄──── back / cancel / try again
    │ convert another                  │ convert
    │                                  ▼
 [done] ◄──────── success ───── [converting] ───── failure ───► [error]
```

`ffmpeg-missing` / `ffmpeg-unsupported` are orthogonal banners that disable _convert_.

---

## 7. Traceability matrix

| Requirement                  | BR    | Test cases                                                                    |
| ---------------------------- | ----- | ----------------------------------------------------------------------------- |
| FR-01 Locate FFmpeg          | BR-02 | UT-LOC-01..03, E2E-01, E2E-02                                                 |
| FR-02 Capabilities           | BR-02 | UT-INS-01..05                                                                 |
| FR-03 Missing onboarding     | BR-02 | E2E-02                                                                        |
| FR-04 Unsupported build      | BR-02 | E2E-03, UT-INS-03..05                                                         |
| FR-05 Custom path            | BR-02 | E2E-02, E2E-12                                                                |
| FR-06 Open dialog            | BR-01 | E2E-04, E2E-14                                                                |
| FR-07 Drag & drop            | BR-01 | E2E-05                                                                        |
| FR-08 Input validation       | BR-01 | E2E-05                                                                        |
| FR-09 Probe & metadata       | BR-01 | E2E-04, UT-PRB-01..02                                                         |
| FR-10 Preview                | BR-04 | E2E-04                                                                        |
| FR-11 Trim                   | BR-04 | E2E-07, UT-ARG-04                                                             |
| FR-12 Presets                | BR-03 | E2E-06, UT-PRE-01..02                                                         |
| FR-13 Advanced options       | BR-03 | E2E-06, UT-ARG-01..07                                                         |
| FR-14 Output naming          | BR-01 | E2E-11, E2E-17, E2E-18, UT-OUT-01..03, UT-OUT-05..06                          |
| FR-15 Existing file handling | BR-01 | E2E-11, UT-OUT-04, UT-CNV-01..02                                              |
| FR-16 Start conversion       | BR-01 | E2E-08, INT-01                                                                |
| FR-17 Progress               | BR-05 | E2E-08, UT-PRG-01..04                                                         |
| FR-18 Cancel                 | BR-05 | E2E-09                                                                        |
| FR-19 Result screen          | BR-06 | E2E-08                                                                        |
| FR-20 Error screen           | BR-05 | E2E-10                                                                        |
| FR-21 Settings persistence   | BR-08 | E2E-12, UT-SET-01..02                                                         |
| FR-22 Theme                  | BR-07 | E2E-13                                                                        |
| FR-23 Title bar              | BR-07 | E2E-01                                                                        |
| FR-24 Shortcuts              | BR-07 | E2E-14                                                                        |
| FR-25 Toasts                 | BR-07 | E2E-05, E2E-09                                                                |
| NFR-03 Security              | —     | E2E-01 (window prefs and CSP assertions), UT-RUN-01, UT-MED-02, UT-IPC-01..02 |
| NFR-04 No partial files      | BR-05 | E2E-09, E2E-10, E2E-19, UT-CNV-03                                             |
| NFR-05 Accessibility         | BR-07 | E2E-15                                                                        |
| NFR-08 Unit coverage         | BR-10 | `npm run test:coverage`                                                       |
