import { Folder, Sparkles, X } from 'lucide-react';
import { canConvert, useApp } from '../store';
import { t } from '../i18n/en';
import { Button, cx } from './ui';

export function ActionBar() {
  const phase = useApp((s) => s.phase);
  const status = useApp((s) => s.status);
  const video = useApp((s) => s.video);
  const outputPath = useApp((s) => s.outputPath);
  const requestConvert = useApp((s) => s.requestConvert);
  const cancel = useApp((s) => s.cancel);
  const enabled = useApp(canConvert);
  const converting = phase === 'converting';
  const reason = !video ? t.action.importFirst : status?.state !== 'ok' ? t.action.ffmpegFirst : undefined;

  return (
    <footer className="relative z-10 flex h-[72px] shrink-0 items-center gap-4 border-t border-line bg-glass px-5 backdrop-blur-xl">
      <div
        className={cx('flex min-w-0 items-center gap-2 text-[13px] text-muted', converting && 'opacity-50')}
      >
        {outputPath && (
          <>
            <Folder size={18} strokeWidth={1.75} className="shrink-0" />
            <b
              className="selectable truncate font-medium text-fg"
              data-testid="output-path"
              title={outputPath}
            >
              {outputPath}
            </b>
          </>
        )}
      </div>
      {video && (
        <span className="hidden shrink-0 text-xs text-muted min-[1060px]:inline">· {t.action.audioNote}</span>
      )}
      <div className="flex-1" />
      {converting ? (
        <Button size="lg" onClick={() => void cancel()} icon={<X size={18} />} data-testid="cancel-button">
          {t.action.cancel}
        </Button>
      ) : (
        <Button
          variant="primary"
          size="lg"
          disabled={!enabled}
          title={enabled ? 'Ctrl+Enter' : reason}
          onClick={() => void requestConvert()}
          icon={<Sparkles size={18} />}
          data-testid="convert-button"
        >
          {t.action.convert}
        </Button>
      )}
    </footer>
  );
}
