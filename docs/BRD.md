# Business Requirements Document (BRD)

**Product:** VioRefiner — MP4 → AVIF Converter
**Version:** 1.0
**Date:** 2026-11-26
**Status:** Approved for implementation

---

## 1. Executive summary

VioRefiner is a cross-platform desktop application (Electron) that converts MP4 video clips into **animated AVIF** images using the open-source **FFmpeg** toolkit already installed on the user's machine. It wraps FFmpeg's complex command line in a modern, friendly interface with presets, trimming, live preview and clear progress feedback.

## 2. Problem statement

Animated content on the web is still dominated by GIF, a 1987 format with a 256-color palette and very poor compression. A 5-second GIF commonly weighs 5–20 MB. Animated AVIF (AV1 Image File Format) offers:

- 10–20× smaller files than GIF at equal or better visual quality,
- full 8/10-bit color, no palette banding,
- native support in all evergreen browsers (Chrome 85+, Firefox 113+, Safari 16.4+).

Producing animated AVIF today requires knowing FFmpeg flags (`-c:v libaom-av1 -crf … -cpu-used … -f avif`), encoder availability, pixel formats and filter graphs. This barrier stops designers and many developers from adopting the format.

## 3. Business objectives

| ID   | Objective                                                                                             |
| ---- | ----------------------------------------------------------------------------------------------------- |
| BO-1 | Make MP4 → animated AVIF conversion possible in **3 clicks or fewer** without command-line knowledge. |
| BO-2 | Reduce the weight of animated web assets produced by users by **≥ 70 %** compared with GIF.           |
| BO-3 | Provide a polished, trustworthy tool that can serve as a portfolio-grade open-source product.         |
| BO-4 | Keep the distribution small and license-clean by relying on the user's own FFmpeg install.            |

## 4. Key performance indicators

| KPI                                                                                      | Target                                   |
| ---------------------------------------------------------------------------------------- | ---------------------------------------- |
| Time to first successful conversion (new user, FFmpeg installed)                         | < 60 s                                   |
| Conversion of a 10 s 1080p clip with "Balanced" preset on a mid-range PC (4-core, 2020+) | < 60 s with SVT-AV1                      |
| Output size vs. equivalent GIF                                                           | ≥ 70 % smaller                           |
| Crash-free sessions                                                                      | ≥ 99.5 %                                 |
| Accessibility                                                                            | WCAG 2.1 AA, zero serious axe violations |

## 5. Stakeholders

| Role                  | Interest                                      |
| --------------------- | --------------------------------------------- |
| Product owner         | Feature scope, priorities, acceptance         |
| End users             | Fast, simple, reliable conversion             |
| Developer(s)          | Maintainable architecture, testability        |
| QA                    | Automated test coverage (Playwright + Vitest) |
| Open-source community | Clear docs, permissive license                |

## 6. Target users / personas

1. **Web developer (primary)** — wants lightweight hero animations and UI demos for websites; knows what AVIF is but not FFmpeg flags.
2. **UI/UX designer** — records prototype interactions as MP4 and needs a small animated asset for documentation, Dribbble, Notion.
3. **Content creator / blogger** — converts short clips for articles and wants the smallest file possible.

## 7. Scope

### 7.1 In scope (v1.0)

- Import a single MP4 file (drag & drop or file dialog).
- Detect and validate the system FFmpeg/ffprobe (auto-detect, custom path).
- Show video preview and metadata.
- Trim start/end of the clip.
- Quality presets (Small / Balanced / High) and advanced controls (encoder, CRF, speed, FPS, max width, loop, pixel format).
- Conversion with live progress, ETA and cancel.
- Result screen with before/after size, AVIF preview and quick actions.
- Persistent settings (FFmpeg path, output folder, filename pattern, existing file handling, theme).
- Dark / light / system theme with violet → black gradient brand.
- Windows installer; macOS / Linux buildable.

### 7.2 Out of scope (v1.0) — roadmap

| Version | Feature                                                    |
| ------- | ---------------------------------------------------------- |
| v1.1    | Batch queue (multiple files), drag reordering              |
| v1.2    | Other outputs: animated WebP, GIF, still AVIF frame export |
| v1.2    | Bundled FFmpeg build as an optional download               |
| v1.3    | Crop, speed change, reverse / boomerang                    |
| v2.0    | Other input formats (MOV, WebM, MKV), CLI mode             |

## 8. Business requirements

| ID    | Requirement                                                                                         | Priority |
| ----- | --------------------------------------------------------------------------------------------------- | -------- |
| BR-01 | Users can convert an MP4 file to animated AVIF.                                                     | Must     |
| BR-02 | The application uses the user's system FFmpeg and guides the user when it is missing or unsuitable. | Must     |
| BR-03 | Users can choose quality via simple presets and optionally fine-tune advanced parameters.           | Must     |
| BR-04 | Users can trim the clip before converting and preview it.                                           | Must     |
| BR-05 | Users see progress, remaining time and can cancel at any time.                                      | Must     |
| BR-06 | Users see the space saved and can open the result immediately.                                      | Must     |
| BR-07 | The UI is modern, accessible and supports dark and light themes.                                    | Must     |
| BR-08 | User preferences persist between sessions.                                                          | Should   |
| BR-09 | The application is distributed as an installer for Windows.                                         | Should   |
| BR-10 | The product is covered by automated end-to-end tests.                                               | Must     |

## 9. Assumptions

- Users install FFmpeg **5.1 or newer** (first release with the `avif` muxer) built with at least one AV1 encoder (`libsvtav1`, `libaom-av1` or `librav1e`). Common builds (gyan.dev, BtbN, Homebrew, recent distro packages) satisfy this.
- Input videos are short clips (typically < 60 s). Long videos work but take proportionally longer.
- Audio is not required in the output (AVIF has no audio track).

## 10. Constraints

- FFmpeg is LGPL/GPL; the app only **invokes** an external binary and does not link or redistribute it.
- Electron security best practices are mandatory (context isolation, sandbox, CSP).
- No network access or telemetry in v1.0.

## 11. Risks and mitigations

| Risk                            | Impact              | Mitigation                                                                          |
| ------------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| FFmpeg not installed            | User cannot convert | Onboarding card with install instructions per OS, "Locate ffmpeg…" and "Re-check".  |
| FFmpeg too old / no AV1 encoder | Conversion fails    | Capability check at start-up; clear warning, convert disabled, guidance to upgrade. |
| libaom is slow                  | Poor experience     | Prefer SVT-AV1 when available; expose speed slider; show ETA.                       |
| Large files / long clips        | Long waits          | Trimming, FPS and size reduction presets; cancel at any time.                       |
| Partial output on cancel/crash  | Corrupt files       | Write to `*.avif.part`, rename on success, delete on failure.                       |

## 12. Success criteria / acceptance

- All "Must" business requirements are implemented and traced to SRS requirements and passing automated tests.
- A new user with FFmpeg installed converts a sample MP4 in under a minute without reading documentation.
- The UI passes design review against `docs/UI-UX.md`.

## 13. Glossary

| Term                     | Meaning                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------ |
| AVIF                     | AV1 Image File Format, an image container that supports animation (image sequences). |
| AV1                      | Royalty-free video codec by AOMedia.                                                 |
| CRF                      | Constant Rate Factor — quality target; lower = better quality, larger file.          |
| SVT-AV1 / libaom / rav1e | AV1 encoder implementations available in FFmpeg.                                     |
| ffprobe                  | FFmpeg companion tool used to read media metadata.                                   |
