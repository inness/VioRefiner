import { Diagram, S, addClass, addComponent, addPackage, sequence, esc } from './lib.mjs';

const OUT = process.argv[2];
if (!OUT) throw new Error('usage: node generate.mjs <outDir>');
const save = (d, file) => d.save(`${OUT}/${file}`);

/* ============================================================
 * 01 Use case diagram
 * ============================================================ */
{
  const d = new Diagram('Use Case');
  d.v('VioRefiner — Use Case Diagram', 20, 0, 600, 30, S.title);
  d.v('VioRefiner', 220, 40, 620, 760, S.boundary);
  const user = d.v('User', 70, 350, 40, 80, S.actor);
  const ff = d.v('«system»<br/>FFmpeg', 960, 330, 40, 80, S.actor);

  const W = 180,
    H = 56,
    L = 270,
    R = 590;
  const uc = (label, x, y) => d.v(label, x, y, W, H, S.usecase);
  const imp = uc('Import MP4 video', L, 80);
  const prev = uc('Preview video', L, 155);
  const trim = uc('Trim clip', L, 230);
  const preset = uc('Choose quality preset', L, 305);
  const conv = uc('Convert to AVIF', L, 400);
  const cancel = uc('Cancel conversion', L, 490);
  const open = uc('Open result /<br/>show in folder', L, 565);
  const settings = uc('Configure settings', L, 640);
  const theme = uc('Switch theme', L, 715);

  const probe = uc('Probe video metadata', R, 155);
  const adv = uc('Tune advanced options', R, 305);
  const validate = uc('Validate FFmpeg<br/>capabilities', R, 370);
  const encode = uc('Encode animated AVIF', R, 450);
  const locate = uc('Locate FFmpeg binary', R, 640);
  const dnd = uc('Drag &amp; drop file', R, 80);

  for (const t of [imp, prev, trim, preset, conv, cancel, open, settings, theme]) d.e(user, t, '', S.assoc);
  for (const t of [probe, validate, encode]) d.e(ff, t, '', S.assoc);

  d.e(imp, probe, '«include»', S.include);
  d.e(conv, validate, '«include»', S.include);
  d.e(conv, encode, '«include»', S.include);
  d.e(dnd, imp, '«extend»', S.include);
  d.e(adv, preset, '«extend»', S.include);
  d.e(cancel, conv, '«extend»', S.include);
  d.e(locate, settings, '«extend»', S.include);
  d.e(locate, validate, '«include»', S.include, { extra: 'exitX=0.5;exitY=0;entryX=0.5;entryY=1;' });
  save(d, '01-use-case.drawio');
}

/* ============================================================
 * 02 Component diagram
 * ============================================================ */
{
  const d = new Diagram('Components');
  d.v('VioRefiner — Component Diagram', 20, 0, 600, 30, S.title);

  addPackage(d, 'Renderer process (sandboxed)', 420, 40, 560, 140);
  const ui = addComponent(d, 440, 90, 240, 70, 'UI Components (React)');
  const store = addComponent(d, 720, 90, 240, 70, 'App Store (Zustand)');
  d.e(ui, store, '«use»', S.dep);

  const ifApi = d.v('IVtApi (window.vt)', 830, 210, 20, 20, S.iface);
  d.e(store, ifApi, '«use»', S.dep);

  addPackage(d, 'Preload', 640, 260, 400, 110);
  const pre = addComponent(d, 750, 296, 180, 60, 'Preload Bridge');
  d.e(pre, ifApi, '', S.assoc);

  const ifIpc = d.v('IPC channels', 830, 400, 20, 20, S.iface);
  d.e(pre, ifIpc, '«use»', S.dep);

  addPackage(d, 'Main process (Node.js)', 40, 450, 1330, 370);
  const ipc = addComponent(d, 750, 490, 180, 60, 'IPC Handlers');
  d.e(ipc, ifIpc, '', S.assoc);

  const xs = [60, 280, 500, 720, 940, 1160];
  const names = [
    'Settings Store',
    'FFmpeg Locator',
    'FFmpeg Inspector',
    'Media Prober',
    'Converter',
    'Media Protocol (vt-media://)',
  ];
  const row = names.map((n, i) => addComponent(d, xs[i], 610, 190, 64, n));
  const [settings, locator, inspector, prober, converter, protocol] = row;
  row.forEach((c) => d.e(ipc, c, '', S.dep));

  const args = addComponent(d, 990, 720, 150, 56, 'Args Builder');
  const progress = addComponent(d, 1165, 720, 170, 56, 'Progress Parser');
  d.e(converter, args, '«use»', S.dep);
  d.e(converter, progress, '«use»', S.dep);

  const exe = addComponent(d, 340, 880, 280, 64, 'ffmpeg / ffprobe', 'executable');
  for (const c of [locator, inspector, prober, converter])
    d.e(c, exe, c === converter ? '«spawn»' : '', S.dep);

  const fs = addComponent(d, 900, 880, 220, 64, 'File System', 'subsystem');
  d.e(converter, fs, '«write»', S.dep, { extra: 'exitX=0.1;exitY=1;entryX=0.27;entryY=0;' });
  d.e(protocol, fs, '«read»', S.dep, {
    points: [[1255, 912]],
    extra: 'exitX=0.5;exitY=1;entryX=1;entryY=0.5;',
  });
  d.e(settings, fs, 'settings.json', S.dep, {
    points: [
      [155, 990],
      [1010, 990],
    ],
    extra: 'exitX=0.5;exitY=1;entryX=0.5;entryY=1;',
  });

  d.e(ui, protocol, '«use» &lt;video&gt; / &lt;img&gt; src', S.dep, {
    points: [
      [560, 20],
      [1420, 20],
      [1420, 642],
    ],
    extra: 'exitX=0.5;exitY=0;entryX=1;entryY=0.5;',
  });
  save(d, '02-component.drawio');
}

/* ============================================================
 * 03 Class diagram — domain model
 * ============================================================ */
{
  const d = new Diagram('Class — Domain Model');
  d.v('VioRefiner — Class Diagram: Shared Domain Model (src/shared/types.ts)', 20, 0, 900, 30, S.title);
  const W = 250;
  const settings = addClass(
    d,
    40,
    50,
    W,
    'Settings',
    [
      '+ ffmpegPath: string | null',
      '+ outputDir: string | null',
      '+ filenamePattern: string',
      '+ overwrite: ExistingFileHandling',
      '+ theme: ThemeMode',
      '+ lastPreset: PresetId',
      '+ lastOptions: EncodeOptions | null',
    ],
    null,
  );
  const opts = addClass(
    d,
    380,
    50,
    W,
    'EncodeOptions',
    [
      '+ encoder: Encoder',
      '+ crf: number {0..63}',
      '+ speed: number {0..10}',
      '+ fps: number | null',
      '+ maxWidth: number | null',
      "+ loop: 'infinite' | 'once'",
      "+ pixelFormat: 'yuv420p' | 'yuv444p'",
    ],
    null,
  );
  const job = addClass(
    d,
    720,
    50,
    W,
    'ConversionJob',
    [
      '+ input: string',
      '+ trimStart: number',
      '+ trimEnd: number',
      '+ options: EncodeOptions',
      '+ preset: PresetId',
      "+ overwrite?: 'overwrite' | 'keep-both'",
    ],
    null,
  );
  const prog = addClass(
    d,
    1060,
    50,
    W,
    'ConversionProgress',
    [
      '+ percent: number',
      '+ outTimeSec: number',
      '+ fps: number',
      '+ speed: number',
      '+ elapsedSec: number',
      '+ etaSec: number | null',
    ],
    null,
  );
  const res = addClass(
    d,
    1060,
    290,
    W,
    'ConversionResult',
    [
      '+ output: string',
      '+ url: string',
      '+ inputSize: number',
      '+ outputSize: number',
      '+ elapsedSec: number',
    ],
    null,
  );

  const status = addClass(
    d,
    40,
    360,
    W,
    'FfmpegStatus',
    [
      "+ state: 'ok' | 'missing' | 'unsupported'",
      '+ ffmpegPath: string | null',
      '+ ffprobePath: string | null',
      '+ source: LocateSource | null',
      '+ capabilities: Capabilities | null',
      '+ issue: ErrorCode | null',
    ],
    null,
  );
  const caps = addClass(
    d,
    380,
    360,
    W,
    'Capabilities',
    [
      '+ version: string',
      '+ major: number',
      '+ minor: number',
      '+ encoders: Encoder[]',
      '+ avifMuxer: boolean',
      '+ loopOption: boolean',
      '+ hasProbe: boolean',
    ],
    null,
  );
  const loaded = addClass(
    d,
    720,
    360,
    W,
    'LoadedVideo',
    ['+ path: string', '+ name: string', '+ meta: VideoMeta', '+ url: string'],
    null,
  );
  const meta = addClass(
    d,
    720,
    560,
    W,
    'VideoMeta',
    [
      '+ width: number',
      '+ height: number',
      '+ fps: number',
      '+ duration: number',
      '+ codec: string',
      '+ size: number',
    ],
    null,
  );
  const err = addClass(
    d,
    1060,
    500,
    W,
    'AppError',
    ['+ code: ErrorCode', '+ message: string', '+ log?: string'],
    null,
  );
  const result = addClass(
    d,
    1060,
    650,
    W,
    'Result<T>',
    ['+ ok: boolean', '+ value?: T', '+ error?: AppError'],
    null,
  );

  const E = (x, y, name, vals) => addClass(d, x, y, 200, name, vals, null, 'enumeration');
  E(40, 640, 'Encoder', ['libsvtav1', 'libaom-av1', 'librav1e']);
  E(260, 640, 'PresetId', ['small', 'balanced', 'high', 'custom']);
  E(480, 640, 'ThemeMode', ['system', 'light', 'dark']);
  E(260, 800, 'ExistingFileHandling', ['ask', 'overwrite', 'keep-both']);
  E(40, 800, 'LocateSource', ['settings', 'env', 'path', 'common']);
  E(480, 800, 'ErrorCode', [
    'FFMPEG_NOT_FOUND',
    'FFMPEG_TOO_OLD',
    'NO_AVIF_MUXER',
    'NO_AV1_ENCODER',
    'FFMPEG_INVALID',
    'INPUT_NOT_FOUND',
    'INPUT_UNSUPPORTED',
    'PROBE_FAILED',
    'OUTPUT_DIR_NOT_WRITABLE',
    'BUSY',
    'CONVERSION_FAILED',
    'CONVERSION_CANCELLED',
  ]);

  d.e(settings.id, opts.id, 'lastOptions', S.aggregation, { srcLabel: '1', tgtLabel: '0..1' });
  d.e(job.id, opts.id, 'options', S.composition, { srcLabel: '1', tgtLabel: '1' });
  d.e(job.id, prog.id, '«emits»', S.dep);
  d.e(job.id, res.id, '«produces»', S.dep, { extra: 'exitX=1;exitY=0.85;entryX=0;entryY=0.3;' });
  d.e(status.id, caps.id, 'capabilities', S.aggregation, { srcLabel: '1', tgtLabel: '0..1' });
  d.e(loaded.id, meta.id, 'meta', S.composition, { srcLabel: '1', tgtLabel: '1' });
  d.e(job.id, loaded.id, 'input', S.navAssoc, { srcLabel: '*', tgtLabel: '1' });
  d.e(result.id, err.id, 'error', S.aggregation, { srcLabel: '1', tgtLabel: '0..1' });
  save(d, '03-class-domain.drawio');
}

/* ============================================================
 * 04 Class diagram — main-process modules
 * ============================================================ */
{
  const d = new Diagram('Class — Main Process');
  d.v('VioRefiner — Class Diagram: Main-Process Modules (src/main)', 20, 0, 900, 30, S.title);
  const W = 270;
  const ipc = addClass(
    d,
    870,
    50,
    300,
    'IpcRouter',
    ['- converter: Converter', '- status: FfmpegStatus'],
    [
      '+ register(win: BrowserWindow): void',
      '- refreshStatus(): Promise<FfmpegStatus>',
      '- validatePath(p: unknown): string',
    ],
    'module',
  );

  const xs = [20, 360, 700, 1030, 1360, 1730];
  const Y = 260;
  const settings = addClass(
    d,
    xs[0],
    Y,
    W,
    'SettingsStore',
    ['- file: string', '- cache: Settings'],
    [
      '+ get(): Settings',
      '+ set(patch: Partial<Settings>): Settings',
      '- load(): Settings',
      '- save(): void',
    ],
  );
  const locator = addClass(
    d,
    xs[1],
    Y,
    W,
    'Locator',
    [],
    [
      '+ locateFfmpeg(custom, env): LocateResult',
      '+ siblingProbe(ffmpeg): string | null',
      '- fromPathEnv(): string | null',
      '- fromCommonDirs(): string | null',
    ],
    'module',
  );
  const inspector = addClass(
    d,
    xs[2],
    Y,
    W,
    'Inspector',
    [],
    [
      '+ inspect(ffmpeg): Promise<Capabilities>',
      '+ parseVersion(text): Version',
      '+ parseEncoders(text): Encoder[]',
      '+ hasAvifMuxer(text): boolean',
      '+ evaluate(caps): ErrorCode | null',
    ],
    'module',
  );
  const prober = addClass(
    d,
    xs[3],
    Y,
    W,
    'Prober',
    [],
    [
      '+ probe(file, tools): Promise<VideoMeta>',
      '+ parseFfprobeJson(json): VideoMeta',
      '+ parseFfmpegInfo(stderr): VideoMeta',
    ],
    'module',
  );
  const converter = addClass(
    d,
    xs[4],
    Y,
    W,
    'Converter',
    ['- proc: ChildProcess | null', '- cancelled: boolean'],
    ['+ start(job, ctx, onProgress): Promise<Result>', '+ cancel(): void', '+ isBusy(): boolean'],
  );
  const protocol = addClass(
    d,
    xs[5],
    Y,
    W,
    'MediaProtocol',
    ['- allowed: Set<string>'],
    ['+ registerScheme(): void', '+ handle(req: Request): Promise<Response>', '+ allow(path): string'],
  );

  const Y2 = 540;
  const runner = addClass(
    d,
    560,
    Y2,
    300,
    'ToolRunner',
    [],
    ['+ spawnTool(bin, args): ChildProcess', '+ runTool(bin, args): Promise<ToolOutput>'],
    'module',
  );
  const argsB = addClass(
    d,
    1000,
    Y2,
    W,
    'ArgsBuilder',
    [],
    [
      '+ buildArgs(job, meta, caps, out): string[]',
      '+ encoderArgs(opts): string[]',
      '+ filterGraph(opts, meta): string | null',
    ],
    'utility',
  );
  const parser = addClass(
    d,
    1350,
    Y2,
    W,
    'ProgressParser',
    ['- buffer: string', '- block: Map<string,string>', '- duration: number'],
    ['+ push(chunk: string): ConversionProgress[]', '- toProgress(block): ConversionProgress'],
  );
  const out = addClass(
    d,
    1700,
    Y2,
    W,
    'OutputResolver',
    [],
    [
      '+ resolveOutputPath(input, settings, preset, now): string',
      '+ nextFreeName(path, exists): string',
      '+ sanitize(name): string',
    ],
    'utility',
  );

  for (const c of [settings, locator, inspector, prober, converter, protocol])
    d.e(ipc.id, c.id, '', S.navAssoc);
  d.e(inspector.id, runner.id, '«use»', S.dep);
  d.e(prober.id, runner.id, '«use»', S.dep);
  d.e(locator.id, runner.id, '«use»', S.dep);
  d.e(converter.id, runner.id, '«use»', S.dep);
  d.e(converter.id, argsB.id, '«use»', S.dep);
  d.e(converter.id, parser.id, 'parser', S.composition, { srcLabel: '1', tgtLabel: '0..1' });
  d.e(converter.id, out.id, '«use»', S.dep);
  save(d, '04-class-main.drawio');
}

/* ============================================================
 * 05 Sequence — start-up & FFmpeg detection
 * ============================================================ */
{
  const d = new Diagram('Sequence — Startup');
  sequence(d, {
    title: 'VioRefiner — Sequence: Start-up & FFmpeg Detection',
    participants: [
      { id: 'u', label: 'User', actor: true },
      { id: 'r', label: ':Renderer', stereo: 'UI' },
      { id: 'm', label: ':IpcRouter' },
      { id: 'l', label: ':Locator' },
      { id: 'i', label: ':Inspector' },
      { id: 'f', label: 'ffmpeg', stereo: 'executable' },
    ],
    steps: [
      { from: 'u', to: 'r', label: 'launch app' },
      { from: 'r', to: 'm', label: "invoke('ffmpeg:status')" },
      { from: 'm', to: 'l', label: 'locateFfmpeg(settings.ffmpegPath, env)' },
      { frag: 'alt', guard: 'binary found', span: ['r', 'f'] },
      { from: 'l', to: 'm', label: 'path, source', type: 'return' },
      { from: 'm', to: 'i', label: 'inspect(path)' },
      { from: 'i', to: 'f', label: '-version / -encoders / -muxers' },
      { from: 'f', to: 'i', label: 'stdout', type: 'return' },
      { from: 'i', to: 'i', label: 'evaluate(caps)' },
      { from: 'i', to: 'm', label: 'Capabilities, issue', type: 'return' },
      { frag: 'alt', guard: 'issue == null', span: ['r', 'i'] },
      { from: 'm', to: 'r', label: "FfmpegStatus{state:'ok'}", type: 'return' },
      { from: 'r', to: 'u', label: 'Convert enabled', type: 'return' },
      { else: 'else' },
      { from: 'm', to: 'r', label: "FfmpegStatus{state:'unsupported', issue}", type: 'return' },
      { from: 'r', to: 'u', label: 'warning banner, Convert disabled', type: 'return' },
      { end: true },
      { else: 'not found' },
      { from: 'l', to: 'm', label: 'null', type: 'return' },
      { from: 'm', to: 'r', label: "FfmpegStatus{state:'missing'}", type: 'return' },
      { from: 'r', to: 'u', label: 'show onboarding card', type: 'return' },
      { from: 'u', to: 'r', label: 'click "Locate ffmpeg…"' },
      { from: 'r', to: 'm', label: "invoke('ffmpeg:pick')" },
      { from: 'm', to: 'm', label: 'showOpenDialog, save path, re-inspect' },
      { from: 'm', to: 'r', label: 'FfmpegStatus', type: 'return' },
      { end: true },
    ],
  });
  save(d, '05-sequence-startup.drawio');
}

/* ============================================================
 * 06 Sequence — import & preview
 * ============================================================ */
{
  const d = new Diagram('Sequence — Import');
  sequence(d, {
    title: 'VioRefiner — Sequence: Import & Preview',
    participants: [
      { id: 'u', label: 'User', actor: true },
      { id: 'r', label: ':Renderer', stereo: 'UI' },
      { id: 'p', label: ':Preload', stereo: 'bridge' },
      { id: 'm', label: ':IpcRouter' },
      { id: 'pr', label: ':Prober' },
      { id: 'pt', label: ':MediaProtocol' },
    ],
    steps: [
      { frag: 'alt', guard: 'drag &amp; drop', span: ['u', 'm'] },
      { from: 'u', to: 'r', label: 'drop file' },
      { from: 'r', to: 'p', label: 'file.pathForFile(file)' },
      { from: 'p', to: 'r', label: 'absolute path', type: 'return' },
      { else: 'open dialog (Ctrl+O)' },
      { from: 'u', to: 'r', label: 'click "browse"' },
      { from: 'r', to: 'm', label: "invoke('file:pick')" },
      { from: 'm', to: 'r', label: 'path | null', type: 'return' },
      { end: true },
      { from: 'r', to: 'm', label: "invoke('file:load', path)" },
      { from: 'm', to: 'm', label: 'validate exists &amp; .mp4/.m4v' },
      { from: 'm', to: 'pr', label: 'probe(path, tools)' },
      { from: 'pr', to: 'm', label: 'VideoMeta', type: 'return' },
      { from: 'm', to: 'pt', label: 'allow(path)' },
      { from: 'pt', to: 'm', label: 'vt-media://… url', type: 'return' },
      { from: 'm', to: 'r', label: 'Result{ok, LoadedVideo}', type: 'return' },
      { loopStart: true },
      { frag: 'loop', guard: 'while playing', span: ['r', 'pt'] },
      { from: 'r', to: 'pt', label: 'GET url  (Range: bytes=…)' },
      { from: 'pt', to: 'r', label: '206 Partial Content', type: 'return' },
      { end: true },
      { from: 'r', to: 'u', label: 'player, metadata chips, trim slider', type: 'return' },
    ].filter((s) => !s.loopStart),
  });
  save(d, '06-sequence-import.drawio');
}

/* ============================================================
 * 07 Sequence — conversion
 * ============================================================ */
{
  const d = new Diagram('Sequence — Conversion');
  sequence(d, {
    title: 'VioRefiner — Sequence: Conversion, Progress & Cancel',
    gap: 200,
    participants: [
      { id: 'u', label: 'User', actor: true },
      { id: 'r', label: ':Renderer', stereo: 'UI' },
      { id: 'm', label: ':IpcRouter' },
      { id: 'c', label: ':Converter' },
      { id: 'a', label: ':ArgsBuilder' },
      { id: 'pp', label: ':ProgressParser' },
      { id: 'f', label: 'ffmpeg', stereo: 'process' },
      { id: 'fs', label: 'File System', stereo: 'subsystem', activate: false },
    ],
    steps: [
      { from: 'u', to: 'r', label: 'Convert (Ctrl+Enter)' },
      { from: 'r', to: 'm', label: "invoke('convert:resolve-output')" },
      { from: 'm', to: 'r', label: '{path, exists}', type: 'return' },
      { frag: 'opt', guard: "exists ∧ handling = 'ask'", span: ['u', 'm'] },
      { from: 'r', to: 'u', label: 'confirm dialog', type: 'return' },
      { from: 'u', to: 'r', label: 'Overwrite | Keep both' },
      { end: true },
      { from: 'r', to: 'm', label: "invoke('convert:start', job)" },
      { from: 'm', to: 'c', label: 'start(job, ctx, onProgress)' },
      { from: 'c', to: 'a', label: 'buildArgs(job, meta, caps, out.part)' },
      { from: 'a', to: 'c', label: 'string[]', type: 'return' },
      { from: 'c', to: 'f', label: 'spawn(ffmpeg, args)', type: 'async' },
      { frag: 'loop', guard: 'progress=continue', span: ['r', 'f'] },
      { from: 'f', to: 'c', label: 'stdout: key=value…', type: 'async' },
      { from: 'c', to: 'pp', label: 'push(chunk)' },
      { from: 'pp', to: 'c', label: 'ConversionProgress', type: 'return' },
      { from: 'c', to: 'r', label: "send('convert:progress') ≤10/s", type: 'async' },
      { end: true },
      { frag: 'alt', guard: 'exit code 0', span: ['u', 'fs'] },
      { from: 'c', to: 'fs', label: 'rename out.part → out.avif' },
      { from: 'c', to: 'm', label: 'ConversionResult', type: 'return' },
      { from: 'm', to: 'r', label: 'Result{ok}', type: 'return' },
      { from: 'r', to: 'u', label: 'result screen (−85 %)', type: 'return' },
      { else: 'user cancels' },
      { from: 'u', to: 'r', label: 'Cancel (Esc)' },
      { from: 'r', to: 'm', label: "invoke('convert:cancel')" },
      { from: 'm', to: 'c', label: 'cancel()' },
      { from: 'c', to: 'f', label: 'kill()', type: 'async' },
      { from: 'c', to: 'fs', label: 'unlink out.part' },
      { from: 'm', to: 'r', label: 'Result{CONVERSION_CANCELLED}', type: 'return' },
      { else: 'exit code ≠ 0' },
      { from: 'f', to: 'c', label: 'exit(code), stderr', type: 'async' },
      { from: 'c', to: 'fs', label: 'unlink out.part' },
      { from: 'm', to: 'r', label: 'Result{CONVERSION_FAILED, log}', type: 'return' },
      { from: 'r', to: 'u', label: 'error screen', type: 'return' },
      { end: true },
    ],
  });
  save(d, '07-sequence-conversion.drawio');
}

/* ============================================================
 * 08 State machine
 * ============================================================ */
{
  const d = new Diagram('State Machine');
  d.v('VioRefiner — State Machine Diagram: Renderer Application State', 20, 0, 800, 30, S.title);
  d.v('AppState', 20, 40, 1440, 560, S.composite);
  const st = (l, x, y, w = 130) => d.v(l, x, y, w, 50, S.state);
  const init = d.v('', 60, 303, 24, 24, S.initial);
  const empty = st('Empty', 130, 290);
  const loading = st('Loading', 380, 290);
  const loaded = st('Loaded', 640, 290);
  const confirm = st('ConfirmOverwrite', 800, 150, 160);
  const converting = st('Converting', 980, 290);
  const done = st('Done', 1250, 180);
  const error = st('Error', 1250, 420);

  d.e(init, empty, '', S.trans);
  d.e(empty, loading, 'import file', S.trans, { extra: 'exitY=0.3;entryX=0;entryY=0.3;' });
  d.e(loading, empty, 'probe failed', S.trans, { extra: 'exitX=0;exitY=0.7;entryX=1;entryY=0.7;' });
  d.e(loading, loaded, 'probe ok', S.trans, { extra: 'exitY=0.3;entryX=0;entryY=0.3;' });
  d.e(loaded, loading, 'replace file', S.trans, { extra: 'exitX=0;exitY=0.7;entryX=1;entryY=0.7;' });
  d.e(loaded, confirm, 'convert [exists ∧ ask]', S.trans, {
    points: [[679, 175]],
    extra: 'exitX=0.3;exitY=0;entryX=0;entryY=0.5;',
  });
  d.e(confirm, loaded, 'cancel', S.trans, { extra: 'exitX=0.15;exitY=1;entryX=0.85;entryY=0;' });
  d.e(confirm, converting, 'overwrite /<br/>keep both', S.trans, {
    points: [[1045, 175]],
    extra: 'exitX=1;exitY=0.5;entryX=0.5;entryY=0;',
  });
  d.e(loaded, converting, 'convert', S.trans, { extra: 'exitY=0.3;entryX=0;entryY=0.3;' });
  d.e(converting, loaded, 'cancel', S.trans, { extra: 'exitX=0;exitY=0.7;entryX=1;entryY=0.7;' });
  d.e(converting, done, 'exit 0', S.trans, { extra: 'exitX=1;exitY=0.2;entryX=0;entryY=0.5;' });
  d.e(converting, error, 'failure', S.trans, { extra: 'exitX=1;exitY=0.8;entryX=0;entryY=0.3;' });
  d.e(error, converting, 'try again', S.trans, {
    points: [[1045, 445]],
    extra: 'exitX=0;exitY=0.5;entryX=0.5;entryY=1;',
  });
  d.e(error, loaded, 'back', S.trans, {
    points: [
      [1315, 545],
      [705, 545],
    ],
    extra: 'exitX=0.5;exitY=1;entryX=0.5;entryY=1;',
  });
  d.e(done, loaded, 'back to settings', S.trans, {
    points: [
      [1315, 120],
      [731, 120],
    ],
    extra: 'exitX=0.5;exitY=0;entryX=0.7;entryY=0;',
  });
  d.e(done, empty, 'convert another', S.trans, {
    points: [
      [1420, 205],
      [1420, 92],
      [195, 92],
    ],
    extra: 'exitX=1;exitY=0.5;entryX=0.5;entryY=0;',
  });

  // orthogonal region: FFmpeg gate
  d.v('FfmpegGate', 20, 640, 900, 320, S.composite);
  const gi = d.v('', 40, 773, 24, 24, S.initial);
  const checking = st('Checking', 110, 760);
  const ready = st('Ready', 520, 680);
  const unsupported = st('Unsupported', 520, 760);
  const missing = st('Missing', 520, 850);
  d.e(gi, checking, '', S.trans);
  d.e(checking, ready, 'state = ok', S.trans, { extra: 'exitX=1;exitY=0.1;entryX=0;entryY=0.5;' });
  d.e(checking, unsupported, 'too old / no AV1 / no muxer', S.trans, {
    extra: 'exitX=1;exitY=0.35;entryX=0;entryY=0.35;',
  });
  d.e(unsupported, checking, 'path changed', S.trans, { extra: 'exitX=0;exitY=0.7;entryX=1;entryY=0.7;' });
  d.e(checking, missing, 'not found', S.trans, { extra: 'exitX=1;exitY=0.95;entryX=0;entryY=0.5;' });
  d.e(missing, checking, 're-check / locate', S.trans, {
    points: [
      [585, 935],
      [175, 935],
    ],
    extra: 'exitX=0.5;exitY=1;entryX=0.5;entryY=1;',
  });
  const note = d.v(
    'Orthogonal region.<br/><b>Convert</b> is enabled only in<br/>AppState::Loaded ∧ FfmpegGate::Ready',
    990,
    670,
    270,
    70,
    S.note,
  );
  d.e(note, ready, '', S.noteLink);
  save(d, '08-state-machine.drawio');
}

/* ============================================================
 * 09 Activity diagram
 * ============================================================ */
{
  const d = new Diagram('Activity — Conversion');
  d.v('VioRefiner — Activity Diagram: Conversion Pipeline (main process)', 20, 0, 800, 30, S.title);
  const CX = 400; // center x of main flow
  const act = (l, y, w = 220, x = CX - w / 2) => d.v(l, x, y, w, 44, S.action);
  const dec = (y, l = '', x = CX - 30) => d.v(l, x, y, 60, 50, S.decision);
  const ret = (l, y) => d.v(l, 720, y, 230, 40, S.action);

  const start = d.v('', CX - 12, 40, 24, 24, S.initial);
  const recv = act('Receive convert:start(job)', 90);
  const dBusy = dec(170);
  const dFf = dec(260);
  const dIn = dec(350);
  const resolve = act('Resolve output path<br/>(pattern + existing file handling)', 440);
  const dW = dec(520);
  const build = act('Build FFmpeg args<br/>→ output.avif.part', 610);
  const spawn = act('Spawn ffmpeg process', 690);
  const merge1 = d.v('', CX - 20, 770, 40, 34, S.decision);
  const read = act('Read stdout / stderr chunk', 840);
  const dExit = dec(920, '');
  const parse = act('Parse progress block,<br/>emit convert:progress', 920, 210, 560);
  const dCode = dec(1010);

  const rename = act('Rename .part → .avif', 1100);
  const stat = act('Read input/output sizes', 1170);
  const okRet = act('Return Result{ok, ConversionResult}', 1240, 260);
  const fin = d.v('', CX - 14, 1320, 28, 28, S.final);

  const delCancel = d.v('Delete .part', 70, 1100, 170, 44, S.action);
  const cancelRet = d.v('Return<br/>CONVERSION_CANCELLED', 55, 1170, 200, 44, S.action);
  const delFail = d.v('Delete .part,<br/>keep last 200 log lines', 520, 1100, 200, 44, S.action);
  const failRet = d.v('Return<br/>CONVERSION_FAILED + log', 520, 1170, 200, 44, S.action);

  const rBusy = ret('Return BUSY', 175);
  const rFf = ret('Return FfmpegStatus.issue', 265);
  const rIn = ret('Return INPUT_NOT_FOUND', 355);
  const rW = ret('Return OUTPUT_DIR_NOT_WRITABLE', 525);
  const errFin = d.v('', 1020, 360, 28, 28, S.final);

  const t = (a, b, l = '', o = {}) => d.e(a, b, l, S.trans, o);
  t(start, recv);
  t(recv, dBusy);
  t(dBusy, dFf, '[idle]');
  t(dBusy, rBusy, '[busy]');
  t(dFf, dIn, '[status ok]');
  t(dFf, rFf, '[missing / unsupported]');
  t(dIn, resolve, '[input exists]');
  t(dIn, rIn, '[not found]');
  t(resolve, dW);
  t(dW, build, '[writable]');
  t(dW, rW, '[not writable]');
  t(build, spawn);
  t(spawn, merge1);
  t(merge1, read);
  t(read, dExit);
  t(dExit, parse, '[running]');
  t(parse, merge1, '', { points: [[665, 787]], extra: 'exitX=0.5;exitY=0;entryX=1;entryY=0.5;' });
  t(dExit, dCode, '[process exited]');
  t(dCode, rename, '[code 0]');
  t(dCode, delCancel, '[killed by user]', {
    points: [[155, 1035]],
    extra: 'exitX=0;exitY=0.5;entryX=0.5;entryY=0;',
  });
  t(dCode, delFail, '[code ≠ 0]', { points: [[620, 1035]], extra: 'exitX=1;exitY=0.5;entryX=0.5;entryY=0;' });
  t(rename, stat);
  t(stat, okRet);
  t(okRet, fin);
  t(delCancel, cancelRet);
  t(delFail, failRet);
  t(cancelRet, fin, '', { points: [[155, 1334]], extra: 'exitX=0.5;exitY=1;entryX=0;entryY=0.5;' });
  t(failRet, fin, '', { points: [[620, 1334]], extra: 'exitX=0.5;exitY=1;entryX=1;entryY=0.5;' });
  for (const r of [rBusy, rFf, rIn, rW])
    t(r, errFin, '', { points: [[1034, 0]].slice(0, 0), extra: 'exitX=1;exitY=0.5;' });
  save(d, '09-activity-conversion.drawio');
}

/* ============================================================
 * 10 Deployment diagram
 * ============================================================ */
{
  const d = new Diagram('Deployment');
  d.v('VioRefiner — Deployment Diagram', 20, 0, 600, 30, S.title);
  d.v(
    '«device»<br/><b>User workstation</b><br/>Windows 10+ / macOS 12+ / Linux x64',
    20,
    40,
    1060,
    560,
    S.node,
  );
  d.v('«execution environment»<br/><b>Electron runtime</b> (Chromium + Node.js)', 50, 120, 520, 440, S.node);
  const exe = d.v('«artifact»<br/><b>VioRefiner.exe</b>', 80, 200, 200, 60, S.artifact);
  const asar = d.v('«artifact»<br/><b>app.asar</b>', 330, 200, 200, 60, S.artifact);
  const mainJs = d.v('«artifact»<br/>out/main/index.js', 80, 320, 140, 56, S.artifact);
  const preJs = d.v('«artifact»<br/>out/preload/index.js', 240, 320, 150, 56, S.artifact);
  const rend = d.v('«artifact»<br/>out/renderer/*', 410, 320, 140, 56, S.artifact);
  d.e(asar, mainJs, '«manifest»', S.dep, { extra: 'exitX=0.2;exitY=1;' });
  d.e(asar, preJs, '«manifest»', S.dep);
  d.e(asar, rend, '«manifest»', S.dep, { extra: 'exitX=0.8;exitY=1;' });
  d.e(exe, asar, 'loads', S.dep);

  d.v('«execution environment»<br/><b>Operating system</b>', 620, 120, 430, 200, S.node);
  const ff = d.v('«artifact»<br/><b>ffmpeg[.exe]</b><br/>≥ 5.1, AV1 encoder', 650, 200, 170, 70, S.artifact);
  const fp = d.v('«artifact»<br/><b>ffprobe[.exe]</b>', 850, 200, 170, 70, S.artifact);

  d.v('«storage»<br/><b>File system</b>', 620, 350, 430, 210, S.node);
  const set = d.v('«artifact»<br/>userData/settings.json', 850, 450, 170, 56, S.artifact);
  const mp4 = d.v('«artifact»<br/>*.mp4 (input)', 650, 410, 170, 50, S.artifact);
  const avif = d.v('«artifact»<br/>*.avif (output)', 650, 490, 170, 50, S.artifact);

  d.e(mainJs, ff, '«spawn»', S.dep, {
    points: [
      [150, 590],
      [600, 590],
      [600, 235],
    ],
    extra: 'exitX=0.5;exitY=1;entryX=0;entryY=0.5;',
  });
  d.e(ff, fp, 'sibling', S.assoc + 'labelBackgroundColor=#ffffff;verticalAlign=bottom;');
  d.e(mainJs, set, 'read / write', S.dep, {
    points: [
      [115, 580],
      [935, 580],
    ],
    extra: 'exitX=0.25;exitY=1;entryX=0.5;entryY=1;',
  });
  d.e(ff, mp4, 'reads', S.dep, { extra: 'exitX=0.55;exitY=1;entryX=0.55;entryY=0;' });
  d.e(ff, avif, 'writes', S.dep, {
    points: [
      [835, 259],
      [835, 515],
    ],
    extra: 'exitX=1;exitY=0.85;entryX=1;entryY=0.5;',
  });

  d.v(
    'Installed by the user<br/>(winget / brew / apt).<br/>Not bundled with the app.',
    1110,
    180,
    200,
    60,
    S.note,
  );
  d.e([1110, 210], [1020, 220], '', S.noteLink);
  save(d, '10-deployment.drawio');
}

console.log('generated', OUT);
void esc;
