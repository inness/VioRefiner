# UML Diagrams

**Product:** VioRefiner — MP4 → AVIF Converter · **Version:** 1.0
**Related:** [SRS](../SRS.md) · [UI/UX](../UI-UX.md) · [Test plan](../TEST-PLAN.md)

Classic UML 2 diagrams drawn with draw.io's standard UML shapes. Each one comes as two files:

- **`*.drawio`**, the editable source. Open it in [diagrams.net](https://app.diagrams.net), the draw.io desktop app (`winget install JGraph.Draw`), or VS Code with the _Draw.io Integration_ extension.
- **`*.svg`**, a rendered image embedded below.

> After editing a `.drawio` file, re-export its SVG from draw.io (_File → Export as → SVG_, 100 %, no transparent background) so the image stays in sync.
> The first version of these diagrams was laid out by `tools/uml/generate.mjs`. Running it again **overwrites** the `.drawio` files, so once diagrams have been edited by hand, edit them in draw.io instead.

| #   | Diagram                                                                           | UML type      | Traces to            |
| --- | --------------------------------------------------------------------------------- | ------------- | -------------------- |
| 1   | [Use cases](#1-use-case-diagram)                                                  | Use case      | BR-01…BR-08          |
| 2   | [Components](#2-component-diagram)                                                | Component     | SRS §2.1, NFR-03     |
| 3   | [Domain model](#3-class-diagram--domain-model)                                    | Class         | SRS §6.1             |
| 4   | [Main-process modules](#4-class-diagram--main-process-modules)                    | Class         | SRS §2.1, §5.3       |
| 5   | [Start-up & FFmpeg detection](#5-sequence-diagram--start-up--ffmpeg-detection)    | Sequence      | FR-01…FR-05          |
| 6   | [Import & preview](#6-sequence-diagram--import--preview)                          | Sequence      | FR-06…FR-10          |
| 7   | [Conversion, progress & cancel](#7-sequence-diagram--conversion-progress--cancel) | Sequence      | FR-15…FR-20          |
| 8   | [Application state](#8-state-machine-diagram)                                     | State machine | SRS §6.6             |
| 9   | [Conversion pipeline](#9-activity-diagram--conversion-pipeline)                   | Activity      | FR-16, FR-18, NFR-04 |
| 10  | [Deployment](#10-deployment-diagram)                                              | Deployment    | SRS §2.3, BRD §10    |

---

## 1. Use case diagram

Actors: **User** (primary) and **FFmpeg** (a secondary system actor). `«include»` marks mandatory sub-behaviour; `«extend»` marks optional behaviour.

![Use case diagram](01-use-case.svg)

## 2. Component diagram

The three Electron processes as packages. The renderer reaches the main process only through the `IVtApi` interface provided by the preload bridge, which in turn uses the IPC channel interface.

![Component diagram](02-component.svg)

## 3. Class diagram — domain model

Shared types in `src/shared/types.ts`: data classes, enumerations, composition (◆) and aggregation (◇).

![Domain model class diagram](03-class-domain.svg)

## 4. Class diagram — main-process modules

Modules and classes in `src/main`. `«utility»` modules hold pure functions with no side effects, which makes them fully unit-testable.

![Main-process class diagram](04-class-main.svg)

## 5. Sequence diagram — start-up & FFmpeg detection

![Start-up sequence diagram](05-sequence-startup.svg)

## 6. Sequence diagram — import & preview

![Import sequence diagram](06-sequence-import.svg)

## 7. Sequence diagram — conversion, progress & cancel

![Conversion sequence diagram](07-sequence-conversion.svg)

## 8. State machine diagram

The renderer's application state, plus an orthogonal **FfmpegGate** region. Convert is enabled only in `Loaded ∧ Ready`.

![State machine diagram](08-state-machine.svg)

## 9. Activity diagram — conversion pipeline

What the main process does for `convert:start`, including the guard checks, the progress loop and the three ways a run can end.

![Activity diagram](09-activity-conversion.svg)

## 10. Deployment diagram

![Deployment diagram](10-deployment.svg)
