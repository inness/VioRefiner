import { useState } from 'react';
import { AlertTriangle, Copy } from 'lucide-react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { ERROR_MESSAGES } from '@shared/errors';
import { Button, Card, cx } from './ui';

/** FR-03 / FR-04 banner under the title bar. */
export function FfmpegBanner() {
  const status = useApp((s) => s.status);
  const recheck = useApp((s) => s.recheck);
  const locate = useApp((s) => s.locateFfmpeg);
  const openSettings = useApp((s) => s.setSettingsOpen);
  if (!status || status.state === 'ok') return null;
  const missing = status.state === 'missing';
  const message = missing ? t.ffmpeg.bannerMissing : ERROR_MESSAGES[status.issue ?? 'FFMPEG_INVALID'];

  return (
    <div
      role="alert"
      data-testid="ffmpeg-banner"
      data-issue={status.issue ?? ''}
      className="relative z-10 flex items-center gap-2.5 border-b border-[color-mix(in_srgb,var(--warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] px-4 py-2 text-[13px]"
    >
      <AlertTriangle size={18} strokeWidth={1.75} className="shrink-0 text-warning" />
      <span data-testid="ffmpeg-banner-text">{message}</span>
      <div className="flex-1" />
      {missing ? (
        <>
          <Button size="sm" onClick={locate} data-testid="banner-locate">
            {t.ffmpeg.locate}
          </Button>
          <Button size="sm" variant="ghost" onClick={recheck}>
            {t.ffmpeg.recheck}
          </Button>
        </>
      ) : (
        <Button size="sm" onClick={() => openSettings(true)}>
          {t.ffmpeg.openSettings}
        </Button>
      )}
    </div>
  );
}

const OS_TABS = ['Windows', 'macOS', 'Linux'] as const;

/** FR-03 onboarding card shown in the stage when FFmpeg is missing. */
export function FfmpegMissingCard() {
  const platform = useApp((s) => s.appInfo?.platform);
  const recheck = useApp((s) => s.recheck);
  const locate = useApp((s) => s.locateFfmpeg);
  const toast = useApp((s) => s.toast);
  const initial = platform === 'darwin' ? 'macOS' : platform === 'linux' ? 'Linux' : 'Windows';
  const [tab, setTab] = useState<(typeof OS_TABS)[number]>(initial);
  const cmd = t.ffmpeg.commands[tab] ?? '';

  return (
    <Card className="m-auto flex w-[520px] max-w-full flex-col gap-4 p-7" data-testid="ffmpeg-missing">
      <h2 className="m-0 text-xl font-semibold">{t.ffmpeg.cardTitle}</h2>
      <p className="m-0 text-sm leading-5 text-muted">{t.ffmpeg.cardBody}</p>
      <div role="tablist" className="flex gap-1">
        {OS_TABS.map((os) => (
          <button
            key={os}
            role="tab"
            type="button"
            aria-selected={tab === os}
            onClick={() => setTab(os)}
            className={cx(
              'rounded-lg px-3 py-1.5 text-xs',
              tab === os ? 'bg-accent-soft text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {os}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-[10px] border border-line bg-surface-2 px-3.5 py-3 font-mono text-[13px]">
        <span className="selectable">{cmd}</span>
        <button
          type="button"
          aria-label={t.ffmpeg.copy}
          title={t.ffmpeg.copy}
          className="text-muted hover:text-fg"
          onClick={() => {
            void window.vt.clipboard.write(cmd).then(() => toast(t.ffmpeg.copied, 'success'));
          }}
        >
          <Copy size={16} />
        </button>
      </div>
      <div className="flex gap-2">
        <Button variant="primary" size="lg" onClick={recheck} data-testid="recheck-ffmpeg">
          {t.ffmpeg.recheck}
        </Button>
        <Button size="lg" onClick={locate} data-testid="locate-ffmpeg">
          {t.ffmpeg.locate}
        </Button>
      </div>
    </Card>
  );
}
