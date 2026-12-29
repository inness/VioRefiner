# UI / UX Design Specification

**Product:** VioRefiner — MP4 → AVIF Converter
**Version:** 1.0 · **Date:** 2026-11-26
**Mockup:** open [`ui-mockup.html`](ui-mockup.html) in a browser.

---

## 1. Design principles

1. **One clear path.** Drop → (optionally tweak) → Convert. Everything else is secondary and progressively disclosed.
2. **Show, don't tell.** Live preview, real file sizes and a visible "saved %" make the value of AVIF obvious.
3. **Calm confidence.** Dark, focused canvas; violet energy only where action happens.
4. **Never a dead end.** Every error state explains what happened and offers the next action.
5. **Accessible by default.** Keyboard first, AA contrast, reduced-motion respected.

## 2. Personas & key journeys

| Persona              | Journey                                                                       | Success                             |
| -------------------- | ----------------------------------------------------------------------------- | ----------------------------------- |
| Web developer "Alex" | Drops a screen recording → picks _Small_ → Convert → copies AVIF into project | < 60 s, file < 1 MB                 |
| Designer "Sam"       | Drops prototype video → trims first 2 s → _High_ → opens result               | Visually lossless loop              |
| First-time user      | Launches app without FFmpeg → follows install guide → Re-check → converts     | Understands what to do without docs |

## 3. Information architecture

```
Window
├─ Title bar: logo · "VioRefiner" · [theme toggle] [settings] · [– □ ×]
├─ Banner zone (conditional): FFmpeg missing / unsupported
├─ Workspace
│  ├─ Stage (left, flexible): Drop zone | Player + Trim | Progress | Result | Error
│  └─ Panel (right, 340 px): Presets · Advanced options · Output summary
└─ Action bar: output path · estimated hint · [Convert]
Settings dialog (modal)
Overwrite confirm dialog (modal)
Toasts (bottom-right)
```

## 4. Visual language

### 4.1 Color — violet → black gradient

Signature gradient (`--gradient-brand`):
`linear-gradient(135deg, #7C3AED 0%, #4C1D95 45%, #0A0A0A 100%)`

Used on: primary **Convert** button, progress ring/bar fill, selected preset pill, trim range, logo mark, background glow (as a radial `rgba(124,58,237,.18)` blur).

| Token             | Dark                   | Light                   | Usage                                  |
| ----------------- | ---------------------- | ----------------------- | -------------------------------------- |
| `--bg`            | `#0A0A0A`              | `#FAFAFA`               | Window background                      |
| `--bg-glow`       | `rgba(124,58,237,.20)` | `rgba(124,58,237,.10)`  | Radial glow top-left                   |
| `--surface`       | `#141414`              | `#FFFFFF`               | Panels, cards                          |
| `--surface-2`     | `#1C1C1C`              | `#F4F4F5`               | Inputs, inner cards                    |
| `--surface-glass` | `rgba(20,20,20,.72)`   | `rgba(255,255,255,.75)` | Floating elements (backdrop-blur 16px) |
| `--border`        | `#2A2A2A`              | `#E4E4E7`               | Hairlines                              |
| `--text`          | `#EDEDED`              | `#171717`               | Primary text                           |
| `--text-muted`    | `#A1A1A1`              | `#52525B`               | Secondary text                         |
| `--accent`        | `#8B5CF6`              | `#6D28D9`               | Focus ring, links, slider thumb, icons |
| `--accent-soft`   | `rgba(139,92,246,.16)` | `rgba(109,40,217,.10)`  | Hover, selected backgrounds            |
| `--on-brand`      | `#FFFFFF`              | `#FFFFFF`               | Text on gradient                       |
| `--success`       | `#22C55E`              | `#166534`               | Saved %, success icon                  |
| `--warning`       | `#F59E0B`              | `#92400E`               | Unsupported FFmpeg                     |
| `--danger`        | `#EF4444`              | `#B91C1C`               | Errors, close hover                    |

All text/background pairs meet ≥ 4.5:1; white on the gradient's lightest stop (`#7C3AED`) is 5.7:1.

### 4.2 Typography

Inter Variable (bundled). Tabular numbers (`font-variant-numeric: tabular-nums`) for sizes, times, percentages.

| Style              | Size / line                        | Weight |
| ------------------ | ---------------------------------- | ------ |
| Display (result %) | 40 / 44                            | 700    |
| Title              | 20 / 28                            | 600    |
| Section label      | 12 / 16, uppercase, tracking .08em | 600    |
| Body               | 14 / 20                            | 400    |
| Caption            | 12 / 16                            | 500    |

### 4.3 Spacing, radii, elevation

- 4-pt grid: 4, 8, 12, 16, 24, 32, 48.
- Radii: `--radius-sm 8px` (inputs), `--radius-md 12px` (buttons, chips), `--radius-lg 20px` (cards, stage).
- Shadows (dark): `0 1px 0 rgba(255,255,255,.04) inset, 0 12px 32px rgba(0,0,0,.45)`; brand glow on Convert hover: `0 8px 30px rgba(124,58,237,.45)`.

### 4.4 Motion

| Token        | Value                      | Usage                      |
| ------------ | -------------------------- | -------------------------- |
| `--dur-fast` | 120 ms                     | Hover, press               |
| `--dur-base` | 200 ms                     | State transitions, panels  |
| `--dur-slow` | 400 ms                     | Stage swaps, result reveal |
| `--ease-out` | `cubic-bezier(.16,1,.3,1)` | Default                    |

Stage content cross-fades + 8 px rise. Progress ring animates smoothly. The gradient on the Convert button slowly shifts (8 s) while converting. All non-essential motion disabled under `prefers-reduced-motion: reduce`.

### 4.5 Iconography

lucide-react, 18 px in controls, 1.75 stroke. Icon-only buttons always carry `aria-label` + tooltip.

## 5. Layout

```
┌─────────────────────────────────────────────────────────────────────────┐
│ ◆ VioRefiner                               ☾  ⚙   │  –   □   ×        │ 40px title bar
├─────────────────────────────────────────────────────────────────────────┤
│ ⚠ FFmpeg not found. Install it or locate the binary.  [Locate…][Re-check]│ banner (conditional)
├───────────────────────────────────────────────┬─────────────────────────┤
│                                               │ PRESET                  │
│                                               │ [Small][Balanced][High] │
│                  STAGE                        │                         │
│      (drop zone / player / progress /         │ ▸ ADVANCED              │
│        result / error)                        │   Encoder  [SVT-AV1 ▾]  │
│                                               │   Quality  ───●──── 32  │
│                                               │   Speed    ─────●── 6   │
│                                               │   FPS      [24 ▾]       │
│                                               │   Max width[1280 ▾]     │
│                                               │   Loop     [Infinite ▾] │
│                                               │   Pixel fmt[4:2:0 ▾]    │
├───────────────────────────────────────────────┴─────────────────────────┤
│ 📁 D:\Videos\clip.avif   · audio is removed        [ ✦ Convert to AVIF ]│ 72px action bar
└─────────────────────────────────────────────────────────────────────────┘
```

Responsive: below 1000 px width the panel shrinks to 300 px; minimum window 900×600.

## 6. Screens & states

### 6.1 Empty

- Stage shows a large drop zone: dashed 2 px border `--border`, radius 20, centered icon (film → arrow), title **"Drop an MP4 here"**, sub-text "or **browse files** · Ctrl+O". Background has the subtle brand glow.
- Drag-over: border becomes `--accent`, background `--accent-soft`, icon scales 1.06, text "Release to import".
- Panel visible but Convert disabled with tooltip "Import a video first".

### 6.2 FFmpeg missing (banner + card)

- Amber banner under title bar: "FFmpeg is required to convert videos." + **Locate ffmpeg…** + **Re-check**.
- In the empty stage, the drop zone is replaced by an onboarding card:
  - Title "Install FFmpeg to get started"
  - Tabs: Windows / macOS / Linux with copyable commands: `winget install Gyan.FFmpeg`, `brew install ffmpeg`, `sudo apt install ffmpeg`.
  - Note: "Version 5.1 or newer with an AV1 encoder is required."
  - Buttons: **Re-check** (primary gradient), **Locate ffmpeg…** (secondary).

### 6.3 FFmpeg unsupported

Same banner pattern, specific message per code (too old / no AVIF muxer / no AV1 encoder), action **Open settings**. Users can still import and preview; Convert is disabled.

### 6.4 Loaded

- Player card: video with rounded corners, letterboxed on `#000`; custom controls overlay (play/pause, current time / duration) appearing on hover/focus.
- Under the player: **Trim timeline** — full-width track, selected range filled with brand gradient, two 16 px circular handles with `aria-label="Trim start"/"Trim end"`, playhead marker. Labels: `Start 00:01.2`, `End 00:06.8`, `Length 5.6 s`. Buttons "Set start" / "Set end" (to current time) and "Reset".
- Metadata chips row: `1920×1080`, `30 fps`, `00:12.4`, `12.4 MB`, `H.264`; file name as title with "Replace" link.

### 6.5 Converting

- Stage dims the player and shows a centered card: 120 px progress ring (gradient stroke) with `42%` in the middle; below a thin linear bar; stats row `Elapsed 00:12 · Remaining ~00:17 · 38 fps · 1.4×`.
- Panel inputs disabled. Action bar: Convert replaced by **Cancel** (secondary, `Esc`).
- Live region announces progress every 25 %.

### 6.6 Done

- Check icon pops in (scale 0.6 → 1, success color), title "Your AVIF is ready".
- Result card with animated AVIF preview (checkerboard background for transparency context).
- Size comparison: `12.4 MB → 1.8 MB` with a bar visual and big **−85 %** in success color; caption "Converted in 18 s".
- Buttons: **Show in folder** (primary gradient), **Open**, **Convert another**, link "Back to settings".

### 6.7 Error

- Danger icon, title from error code, explanatory sentence.
- Disclosure "Show FFmpeg log" → monospace scrollable log (max-height 220 px) + **Copy log**.
- Buttons: **Try again** (primary), **Back**.

### 6.8 Settings dialog (modal, 520 px)

Sections:

1. **FFmpeg** — status pill (✓ 7.1 · SVT-AV1, libaom / ✗ not found), path field (read-only) + **Browse…** + **Auto-detect**.
2. **Output** — radio _Same folder as source_ / _Custom folder_ + **Choose…**; filename pattern input with token hints `{name} {preset} {date} {time}` and a live example; "existing file handling" select (Ask / Overwrite / Keep both).
3. **Appearance** — segmented control System / Light / Dark.
   Footer: app version, "Done" button. Escape / overlay click closes.

### 6.9 Overwrite confirm dialog

"`clip.avif` already exists" — **Overwrite** (danger), **Keep both**, **Cancel**.

### 6.10 Toasts

Bottom-right, glass surface, icon + text, auto-dismiss 4 s, `role="status"`. Types: info, success, error.

## 7. Component inventory

| Component                                                                                                      | Notes                                                                  |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `TitleBar`                                                                                                     | drag region, `-webkit-app-region: drag`; buttons `no-drag`             |
| `FfmpegBanner`, `FfmpegMissingCard`                                                                            | states 6.2/6.3                                                         |
| `DropZone`                                                                                                     | hidden `<input type=file accept=".mp4,.m4v" data-testid="file-input">` |
| `VideoPreview`                                                                                                 | `<video muted playsInline>`, loops within trim range                   |
| `TrimSlider`                                                                                                   | Radix Slider with two thumbs                                           |
| `MetaChips`                                                                                                    |                                                                        |
| `PresetPicker`                                                                                                 | segmented `radiogroup`                                                 |
| `AdvancedOptions`                                                                                              | Radix Collapsible + Slider + native `<select>` styled                  |
| `ActionBar`                                                                                                    | output summary + Convert/Cancel                                        |
| `ProgressView`, `ResultView`, `ErrorView`                                                                      | stage states                                                           |
| `SettingsDialog`, `ConfirmDialog`                                                                              | Radix Dialog                                                           |
| `Toaster`                                                                                                      |                                                                        |
| `Button` (`primary` gradient / `secondary` / `ghost` / `danger`), `IconButton`, `Segmented`, `Field`, `Select` | primitives                                                             |

## 8. Microcopy

| Key             | Text                                         |
| --------------- | -------------------------------------------- |
| drop.title      | Drop an MP4 here                             |
| drop.subtitle   | or browse files · Ctrl+O                     |
| convert         | Convert to AVIF                              |
| converting      | Converting…                                  |
| audioNote       | Audio is removed — AVIF images have no sound |
| done.title      | Your AVIF is ready                           |
| preset.small    | Small — best for the web                     |
| preset.balanced | Balanced — recommended                       |
| preset.high     | High — near-lossless                         |

## 9. Accessibility checklist

- Tab order: title bar → banner actions → stage → panel → action bar.
- Focus ring: 2 px `--accent` + 2 px offset, never removed.
- Sliders expose `aria-valuetext` (e.g. "Start 1.2 seconds").
- Progress: `role="progressbar"` with `aria-valuenow`.
- Color is never the only signal (icons + text for status).
- Hit targets ≥ 32×32 px.
- Reduced motion: no ring spin, no gradient shift, instant transitions.
