import { useEffect, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import type { ExistingFileHandling, ThemeMode } from '@shared/types';
import { Button, SectionLabel, Segmented, Select, cx } from './ui';

function Modal({
  open,
  onOpenChange,
  title,
  description,
  width = 520,
  children,
  testId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  width?: number;
  children: ReactNode;
  testId: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-[state=open]:animate-in" />
        <Dialog.Content
          data-testid={testId}
          className="shadow-card fixed top-1/2 left-1/2 z-50 flex max-h-[85vh] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-auto rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-fg outline-none"
          style={{ width, maxWidth: 'calc(100vw - 40px)' }}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <Dialog.Title className="m-0 text-lg font-semibold">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t.settings.close}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-accent-soft hover:text-fg"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function exampleName(pattern: string, preset: string, base = 'clip'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const file = (pattern.trim() || '{name}')
    .replace(/\{name\}/g, base)
    .replace(/\{preset\}/g, preset)
    .replace(/\{date\}/g, `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`)
    .replace(/\{time\}/g, `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`)
    .replace(/[<>:"/\\|?*]/g, '_');
  return `${file}.avif`;
}

/** FR-05 / FR-21 / FR-22 settings dialog. */
export function SettingsDialog() {
  const open = useApp((s) => s.settingsOpen);
  const setOpen = useApp((s) => s.setSettingsOpen);
  const settings = useApp((s) => s.settings);
  const status = useApp((s) => s.status);
  const preset = useApp((s) => s.preset);
  const video = useApp((s) => s.video);
  const appInfo = useApp((s) => s.appInfo);
  const update = useApp((s) => s.updateSettings);
  const locate = useApp((s) => s.locateFfmpeg);
  const setFfmpegPath = useApp((s) => s.setFfmpegPath);
  const [pattern, setPattern] = useState(settings?.filenamePattern ?? '{name}');

  useEffect(() => {
    if (open) setPattern(settings?.filenamePattern ?? '{name}');
  }, [open, settings?.filenamePattern]);

  if (!settings) return null;
  const caps = status?.capabilities;
  const ok = status?.state === 'ok';
  const base = video?.name.replace(/\.[^.]+$/, '') ?? 'clip';

  return (
    <Modal open={open} onOpenChange={setOpen} title={t.settings.title} testId="settings-dialog">
      <section>
        <SectionLabel>{t.settings.ffmpeg}</SectionLabel>
        <div className="mb-2">
          <span
            data-testid="settings-ffmpeg-status"
            className={cx(
              'inline-block rounded-full px-2.5 py-1 text-xs font-semibold',
              ok
                ? 'bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success'
                : 'bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-warning',
            )}
          >
            {ok && caps
              ? `✓ ${caps.version} · ${caps.encoders.map((e) => t.options.encoders[e]).join(', ')}`
              : status?.state === 'missing'
                ? `✗ ${t.settings.notFound}`
                : `⚠ ${status?.issue ?? ''}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            readOnly
            aria-label="FFmpeg path"
            value={status?.ffmpegPath ?? ''}
            placeholder={t.settings.notFound}
            className="h-9 min-w-0 flex-1 truncate rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 text-[13px] text-fg outline-none"
          />
          <Button size="sm" onClick={() => void locate()} data-testid="settings-ffmpeg-browse">
            {t.settings.browse}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void setFfmpegPath(null)}
            data-testid="settings-ffmpeg-auto"
          >
            {t.settings.auto}
          </Button>
        </div>
      </section>

      <section>
        <SectionLabel>{t.settings.output}</SectionLabel>
        <div
          role="radiogroup"
          aria-label={t.settings.output}
          className="mb-3 flex flex-col gap-2 text-[13px]"
        >
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="outdir"
              className="accent-[var(--accent)]"
              checked={settings.outputDir === null}
              onChange={() => void update({ outputDir: null })}
              data-testid="settings-output-same"
            />
            {t.settings.sameFolder}
          </label>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="outdir"
                className="accent-[var(--accent)]"
                checked={settings.outputDir !== null}
                onChange={async () => {
                  const dir = await window.vt.dialog.pickOutputDir();
                  if (dir) void update({ outputDir: dir });
                }}
                data-testid="settings-output-custom"
              />
              {t.settings.customFolder}
            </label>
            {settings.outputDir && (
              <span
                className="selectable truncate text-xs text-muted"
                title={settings.outputDir}
                data-testid="settings-output-dir"
              >
                {settings.outputDir}
              </span>
            )}
            <div className="flex-1" />
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                const dir = await window.vt.dialog.pickOutputDir();
                if (dir) void update({ outputDir: dir });
              }}
            >
              {t.settings.choose}
            </Button>
          </div>
        </div>
        <div className="mb-1.5 grid grid-cols-[1fr_170px] gap-x-2 gap-y-1">
          <label htmlFor="settings-pattern" className="text-xs text-muted">
            {t.settings.pattern}
          </label>
          <label htmlFor="settings-overwrite" className="text-xs text-muted">
            {t.settings.overwrite}
          </label>
          <input
            id="settings-pattern"
            data-testid="settings-pattern"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            onBlur={() => void update({ filenamePattern: pattern })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void update({ filenamePattern: pattern });
            }}
            className="h-9 rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 text-[13px] text-fg outline-none focus:border-accent"
          />
          <Select
            id="settings-overwrite"
            data-testid="settings-overwrite"
            value={settings.overwrite}
            onChange={(e) => void update({ overwrite: e.target.value as ExistingFileHandling })}
          >
            {(['ask', 'overwrite', 'keep-both'] as const).map((p) => (
              <option key={p} value={p}>
                {t.settings.overwriteOptions[p]}
              </option>
            ))}
          </Select>
        </div>
        <div className="text-xs text-muted">
          {t.settings.tokens} · {t.settings.example}:{' '}
          <span className="text-fg" data-testid="settings-example">
            {exampleName(pattern, preset, base)}
          </span>
        </div>
      </section>

      <section>
        <SectionLabel>{t.settings.appearance}</SectionLabel>
        <Segmented<ThemeMode>
          label={t.settings.appearance}
          value={settings.theme}
          testIdPrefix="settings-theme"
          options={(['system', 'light', 'dark'] as const).map((v) => ({
            value: v,
            label: t.settings.themes[v],
          }))}
          onChange={(theme) => void update({ theme })}
        />
      </section>

      <div className="flex items-center">
        <span className="flex-1 text-xs text-muted">
          {t.appName} {appInfo?.version}
        </span>
        <Button
          variant="primary"
          size="sm"
          data-testid="settings-done"
          onClick={() => {
            void update({ filenamePattern: pattern });
            setOpen(false);
          }}
        >
          {t.settings.done}
        </Button>
      </div>
    </Modal>
  );
}

/** FR-15 overwrite confirmation. */
export function ConfirmOverwriteDialog() {
  const path = useApp((s) => s.confirmPath);
  const confirm = useApp((s) => s.confirm);
  const name = path?.split(/[\\/]/).pop() ?? '';
  return (
    <Modal
      open={path !== null}
      onOpenChange={(o) => !o && void confirm(null)}
      title={t.confirm.title(name)}
      description={t.confirm.body}
      width={460}
      testId="confirm-dialog"
    >
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => void confirm(null)} data-testid="confirm-cancel">
          {t.confirm.cancel}
        </Button>
        <Button onClick={() => void confirm('keep-both')} data-testid="confirm-keep-both">
          {t.confirm.keepBoth}
        </Button>
        <Button variant="danger" onClick={() => void confirm('overwrite')} data-testid="confirm-overwrite">
          {t.confirm.overwrite}
        </Button>
      </div>
    </Modal>
  );
}
