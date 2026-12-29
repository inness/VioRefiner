# Test Plan

**Product:** VioRefiner — MP4 → AVIF Converter · **Version:** 1.0 · **Date:** 2026-11-26
**Related:** [SRS §7 traceability](SRS.md#7-traceability-matrix) · [UML test-relevant flows](uml/README.md)

---

## 1. Objectives

- Verify every functional requirement (FR-01…FR-25) and the testable non-functional requirements (NFR-03, -04, -05, -08).
- Keep the end-to-end suite **deterministic and runnable without FFmpeg**, so it works on any developer machine or CI runner.
- Additionally prove that real FFmpeg produces a valid animated AVIF when FFmpeg is available.

## 2. Test levels

| Level         | Tool                     | Scope                                                                                        | Command                             |
| ------------- | ------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------- |
| Unit          | Vitest                   | Pure logic in `src/main/ffmpeg/*`, `src/main/output.ts`, `src/shared/*`, renderer formatters | `npm test`                          |
| Coverage      | Vitest + v8              | ≥ 90 % lines for pure modules (NFR-08)                                                       | `npm run test:coverage`             |
| End-to-end    | Playwright (`_electron`) | Full built app, fake FFmpeg, real UI                                                         | `npm run test:e2e`                  |
| Integration   | Playwright (`@real` tag) | Built app + real system FFmpeg                                                               | `npm run test:real`                 |
| Accessibility | `@axe-core/playwright`   | Each main UI state                                                                           | part of `test:e2e`                  |
| Static        | TypeScript, ESLint       | Whole codebase                                                                               | `npm run typecheck`, `npm run lint` |

## 3. Test environment

- Windows 10/11 x64 (primary). The suite is OS-agnostic and also runs on macOS and Linux.
- Node 22+, Electron (version pinned in `package.json`).
- E2E runs against the **production build** (`out/`), launched by `_electron.launch({ args: ['.'] })`.
- Each test gets an isolated user-data folder (`VT_USER_DATA=<tmp>`) and output folder, so tests never touch the real profile.

### 3.1 Fake FFmpeg (test double)

Location: `tests/fixtures/fake-ffmpeg/ffmpeg.js` and `ffprobe.js` (plain CommonJS Node scripts).

The app accepts a `.js` path as the FFmpeg binary (a test seam documented in NFR-11): it runs it with Electron's bundled Node via `ELECTRON_RUN_AS_NODE=1`. This means no shell, `.cmd` wrappers or real binaries are needed, and `kill()` works exactly as with real FFmpeg. Packaged builds refuse script paths.

Behaviour is controlled by environment variables passed from the test:

| Variable              | Values         | Effect                                                                                         |
| --------------------- | -------------- | ---------------------------------------------------------------------------------------------- |
| `FAKE_FFMPEG_MODE`    | `ok` (default) | Version 7.1, encoders libsvtav1 + libaom-av1, avif muxer with loop option; conversion succeeds |
|                       | `slow`         | Like `ok`, but conversion takes ~6 s (used for cancel tests)                                   |
|                       | `fail`         | Conversion prints an error to stderr and exits with code 1                                     |
|                       | `old`          | Reports version 4.4 (no avif muxer)                                                            |
|                       | `no-av1`       | Version 7.1 without AV1 encoders                                                               |
| `FAKE_FFMPEG_LOG`     | file path      | Every invocation appends its argv as a JSON line (used to assert arguments)                    |
| `FAKE_PROBE_DURATION` | seconds        | Duration reported by ffprobe (default 12.5)                                                    |

During conversion the fake writes `-progress` blocks (`out_time_us`, `fps`, `speed`, `progress=continue|end`) to stdout at ~20 Hz, then writes a small dummy AVIF (valid `ftyp avis` header) to the output path given as the last argument.

### 3.2 Fixtures

- Placeholder MP4s are created per test by `makeVideo()` in `tests/e2e/support/app.ts`. Their content doesn't matter, because the fake ffprobe returns the metadata. For `@real` tests, real FFmpeg generates a clip on the fly (`testsrc`, 2 s, 320×240), so no binary video is committed.
- Non-video files for rejection tests are also written at runtime.

### 3.3 Native dialogs

Native dialogs can't be automated, so tests stub them in the main process:

```ts
await app.evaluate(({ dialog }, file) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
}, samplePath);
```

## 4. Test cases

### 4.1 Unit tests (Vitest)

| ID        | Module   | Case                                                                                                                                                                             |
| --------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UT-LOC-01 | locate   | Custom settings path takes precedence over env and PATH                                                                                                                          |
| UT-LOC-02 | locate   | `siblingProbe` maps `ffmpeg.exe`→`ffprobe.exe`, `ffmpeg.js`→`ffprobe.js`, `ffmpeg`→`ffprobe`                                                                                     |
| UT-LOC-03 | locate   | Returns `null` when nothing exists                                                                                                                                               |
| UT-INS-01 | inspect  | `parseVersion` handles `7.1`, `6.0.1`, `n7.1-12-gabc`, `2024-05-01-git-…` (date build → treated as modern)                                                                       |
| UT-INS-02 | inspect  | `parseEncoders` extracts libsvtav1 / libaom-av1 / librav1e from `-encoders` output                                                                                               |
| UT-INS-03 | inspect  | `evaluate` → `FFMPEG_TOO_OLD` for 4.4                                                                                                                                            |
| UT-INS-04 | inspect  | `evaluate` → `NO_AVIF_MUXER` when muxer missing                                                                                                                                  |
| UT-INS-05 | inspect  | `evaluate` → `NO_AV1_ENCODER` when list empty; `null` when OK                                                                                                                    |
| UT-PRB-01 | probe    | `parseFfprobeJson` reads width, height, `r_frame_rate` "30000/1001" → 29.97, duration, codec, size                                                                               |
| UT-PRB-02 | probe    | `parseFfmpegInfo` fallback parses `Duration:` and `Stream … Video:` lines                                                                                                        |
| UT-ARG-01 | args     | SVT-AV1: `-c:v libsvtav1 -crf 32 -preset 7` for speed 6                                                                                                                          |
| UT-ARG-02 | args     | libaom: `-cpu-used`, `-b:v 0`, `-row-mt 1`                                                                                                                                       |
| UT-ARG-03 | args     | rav1e: `-qp` mapped from CRF, `-speed`                                                                                                                                           |
| UT-ARG-04 | args     | Trim emits `-ss`/`-t` before `-i`; full range emits neither                                                                                                                      |
| UT-ARG-05 | args     | Filter graph: fps only, scale only, both, none                                                                                                                                   |
| UT-ARG-06 | args     | `-loop 1` only when loop = once **and** `loopOption`; `-f avif` and output last                                                                                                  |
| UT-ARG-07 | args     | Paths with spaces and unicode stay a single argv entry                                                                                                                           |
| UT-PRG-01 | progress | Parses a full block → percent, fps, speed                                                                                                                                        |
| UT-PRG-02 | progress | Handles a block split across chunks                                                                                                                                              |
| UT-PRG-03 | progress | Falls back to `out_time_ms` and to `out_time`                                                                                                                                    |
| UT-PRG-04 | progress | Clamps 0–100; ETA null until progress > 0; `progress=end` → 100 %                                                                                                                |
| UT-PRE-01 | presets  | Each preset maps to the SRS §6.3 values                                                                                                                                          |
| UT-PRE-02 | presets  | `detectPreset(options)` returns `custom` when values differ                                                                                                                      |
| UT-OUT-01 | output   | `{name}` / `{preset}` / `{date}` / `{time}` substitution                                                                                                                         |
| UT-OUT-02 | output   | Same-as-source vs. custom folder                                                                                                                                                 |
| UT-OUT-03 | output   | Sanitises `<>:"/\|?*` and trims trailing dots/spaces                                                                                                                             |
| UT-OUT-04 | output   | `nextFreeName` → `clip (1).avif`, `clip (2).avif`                                                                                                                                |
| UT-OUT-05 | output   | `ensureWritableDir` accepts an existing drive root where `mkdir` fails with EPERM, creates missing folders, proves writability with a probe file and reports folder + error code |
| UT-OUT-06 | filename | `$` sequences and `{tokens}` inside the video's own name are kept as they are                                                                                                    |
| UT-CNV-01 | convert  | Replaces an existing file; progress ends at 100 %                                                                                                                                |
| UT-CNV-02 | convert  | The existing file survives when the final rename fails                                                                                                                           |
| UT-CNV-03 | convert  | `stop()` cancels, waits and removes the `.part` file; a second start returns `BUSY`                                                                                              |
| UT-CNV-04 | convert  | A failed run returns the FFmpeg log                                                                                                                                              |
| UT-RUN-01 | runner   | Scripts are refused as FFmpeg once disallowed (packaged builds)                                                                                                                  |
| UT-MED-01 | protocol | `parseRange` handles full, open-ended, suffix and invalid ranges                                                                                                                 |
| UT-MED-02 | protocol | `vt-media://` serves only allowed files (403 otherwise), including partial content                                                                                               |
| UT-IPC-01 | ipc      | `validateJob` accepts valid jobs and drops unknown keys                                                                                                                          |
| UT-IPC-02 | ipc      | `validateJob` rejects malformed jobs                                                                                                                                             |
| UT-SET-01 | settings | Missing/corrupt file → defaults                                                                                                                                                  |
| UT-SET-02 | settings | Partial patch merges and persists; unknown keys dropped                                                                                                                          |
| UT-FMT-01 | format   | `formatBytes`, `formatTime` (mm:ss.s), `formatDuration`                                                                                                                          |

### 4.2 End-to-end tests (Playwright + Electron)

Page object: `tests/e2e/support/app.ts` (`launchApp(opts)` → `{ app, page, paths }`, plus helper locators by `data-testid`).

| ID      | Spec file              | Scenario                                                                                 | Expected                                                                                                                                                |
| ------- | ---------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2E-01  | `launch.spec.ts`       | Launch with fake FFmpeg                                                                  | Window title "VioRefiner"; title bar, drop zone and settings panel visible; no console errors; `contextIsolation` on, `nodeIntegration` off, sandbox on |
| E2E-02  | `ffmpeg.spec.ts`       | Launch with `VT_FFMPEG_PATH` pointing to a missing file and empty PATH                   | Missing card visible; Convert disabled. Stub dialog → fake path, click **Locate ffmpeg…** → card disappears, status OK                                  |
| E2E-03  | `ffmpeg.spec.ts`       | `FAKE_FFMPEG_MODE=old` / `no-av1`                                                        | Banner with the right message; Convert disabled after import                                                                                            |
| E2E-04  | `import.spec.ts`       | Import via stubbed dialog (Ctrl+O)                                                       | Player visible; chips show `1920×1080`, `30 fps`, `00:12.5`, codec `H.264`; trim end = 12.5 s                                                           |
| E2E-05  | `import.spec.ts`       | `setInputFiles` with mp4, then with `.txt`                                               | mp4 loads; txt shows error toast "Only MP4 videos are supported", state unchanged                                                                       |
| E2E-06  | `options.spec.ts`      | Click Small / High; change CRF slider                                                    | Advanced values update to the preset table; editing selects **Custom**                                                                                  |
| E2E-07  | `trim.spec.ts`         | Move trim handles with keyboard (arrows) and convert                                     | Labels update; fake log shows `-ss 1` and `-t` = selected length                                                                                        |
| E2E-08  | `convert.spec.ts`      | Happy path                                                                               | Progress view appears; percent rises; result view shows sizes and "−…%"; output file exists; no `.part` left                                            |
| E2E-09  | `convert.spec.ts`      | `slow` mode, press **Esc** mid-way                                                       | Back to loaded state; toast "Conversion cancelled"; no output or `.part` file                                                                           |
| E2E-10  | `convert.spec.ts`      | `fail` mode                                                                              | Error view; log disclosure shows stderr; **Copy log** works; **Back** returns to loaded                                                                 |
| E2E-11  | `output.spec.ts`       | Custom folder and pattern `{name}-{preset}`; existing file handling set to _Ask_         | File written as `sample-balanced.avif` in the custom folder; confirm dialog → **Keep both** → `sample-balanced (1).avif`                                |
| E2E-12  | `settings.spec.ts`     | Change theme, preset and pattern, close the app, relaunch with the same user-data folder | Values restored                                                                                                                                         |
| E2E-13  | `theme.spec.ts`        | Toggle theme in the title bar                                                            | `<html data-theme>` cycles light/dark; persists                                                                                                         |
| E2E-14  | `shortcuts.spec.ts`    | Ctrl+O, Ctrl+Enter, Esc, Ctrl+,                                                          | Dialog opens, conversion starts, cancels, settings opens                                                                                                |
| E2E-15  | `a11y.spec.ts`         | axe scan on empty, loaded, converting, done, error, settings (both themes)               | No `serious`/`critical` violations                                                                                                                      |
| E2E-16  | `visual.spec.ts`       | Screenshot of empty and loaded states, both themes                                       | Matches baseline within 2 % (`toHaveScreenshot`); baselines are per-platform                                                                            |
| E2E-08b | `convert.spec.ts`      | `slow` mode                                                                              | Percentage increases monotonically; `progressbar` exposes `aria-valuenow`                                                                               |
| E2E-13b | `theme.spec.ts`        | Launch with a light system scheme                                                        | `data-theme="light"`                                                                                                                                    |
| E2E-15b | `a11y.spec.ts`         | axe on result and error views                                                            | No `serious`/`critical` violations                                                                                                                      |
| E2E-17  | `output-dir.spec.ts`   | Output folder is a drive root (e.g. `D:\`); skipped when no drive root is writable       | Conversion succeeds; no probe file left behind (regression for the EPERM bug)                                                                           |
| E2E-18  | `output-dir.spec.ts`   | Output folder is not writable                                                            | Error view with folder-specific explanation and the path in details; **Open settings** → choose another folder → **Try again** succeeds                 |
| E2E-19  | `convert.spec.ts`      | Close the window during a conversion                                                     | App exits; no `.part` file left                                                                                                                         |
| INT-01  | `real.spec.ts` `@real` | Real FFmpeg on PATH: generate a 2 s clip, convert with Small preset                      | Output exists, starts with `ftyp` brand `avis`, size > 0; skipped automatically if FFmpeg isn't found                                                   |

### 4.3 Release smoke test

After `npm run dist`, launch `release/<version>/win-unpacked/VioRefiner.exe` with Playwright (`executablePath`) and check that the renderer loads under the production CSP with no console errors. This was verified for 1.0.0.

## 5. Entry / exit criteria

**Entry:** the app builds (`npm run build`) and typecheck passes.

**Exit (release):**

- 100 % of unit and E2E tests pass on Windows.
- No open defect of severity _critical_ or _major_.
- Coverage ≥ 90 % on pure modules.
- INT-01 passes on at least one machine with real FFmpeg.

## 6. Defect severity

| Severity | Definition                                            |
| -------- | ----------------------------------------------------- |
| Critical | Crash, data loss, corrupt output presented as success |
| Major    | A _Must_ requirement does not work; no workaround     |
| Minor    | Works with workaround, or cosmetic issue in main flow |
| Trivial  | Cosmetic issue outside main flow                      |

## 7. CI recommendation

GitHub Actions matrix `windows-latest`, `ubuntu-latest` (with `xvfb-run`), `macos-latest`: `npm ci → lint → typecheck → test → build → test:e2e`. An optional job installs FFmpeg (`choco install ffmpeg` / `apt-get install ffmpeg` / `brew install ffmpeg`) and runs `test:real`. Upload `playwright-report/` and traces on failure.

## 8. Risks for testing

| Risk                                                  | Mitigation                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| Visual snapshots differ between OS/font rendering     | Per-platform baselines; run visual tests on Windows only by default   |
| Timing flakiness in progress assertions               | Assert with `expect.poll` / auto-waiting locators, never fixed sleeps |
| Electron single-instance lock across parallel workers | Tests run with `workers: 1`; each test closes its app                 |
