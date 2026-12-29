import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Check, ChevronDown, Copy, FolderOpen, ExternalLink, ImageOff } from 'lucide-react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { formatBytes, formatClock, formatDuration, savedPercent } from '@shared/format';
import { Button, Card, cx } from './ui';

/** FR-17 progress view. */
export function ProgressView() {
  const progress = useApp((s) => s.progress);
  const pct = progress?.percent ?? 0;
  const r = 60;
  const c = 2 * Math.PI * r;
  const [announce, setAnnounce] = useState('');
  const lastQuarter = useRef(-1);

  useEffect(() => {
    const q = Math.floor(pct / 25);
    if (q !== lastQuarter.current) {
      lastQuarter.current = q;
      setAnnounce(`${Math.round(pct)} percent`);
    }
  }, [pct]);

  return (
    <div className="m-auto flex flex-col items-center gap-4.5 text-center" data-testid="progress-view">
      <div className="relative size-[140px]">
        <svg viewBox="0 0 140 140" className="size-[140px] -rotate-90">
          <defs>
            <linearGradient id="vt-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7C3AED" />
              <stop offset=".55" stopColor="#4C1D95" />
              <stop offset="1" stopColor="#1a1a1a" />
            </linearGradient>
          </defs>
          <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="url(#vt-ring)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct / 100)}
            style={{ transition: 'stroke-dashoffset 300ms var(--ease-out)' }}
          />
        </svg>
        <div
          className="tabular absolute inset-0 grid place-items-center text-3xl font-bold"
          data-testid="progress-percent"
        >
          {Math.floor(pct)}%
        </div>
      </div>
      <div className="text-base font-semibold">{progress ? t.progress.title : t.progress.preparing}</div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label={t.progress.title}
        className="h-1.5 w-[360px] max-w-full overflow-hidden rounded-md bg-surface-2"
      >
        <div
          className="bg-brand animate-brand-shift h-full bg-[length:200%_200%] transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="tabular flex gap-4.5 text-[13px] text-muted">
        <span>
          {t.progress.elapsed}{' '}
          <b className="font-semibold text-fg">{formatClock(progress?.elapsedSec ?? 0)}</b>
        </span>
        <span>
          {t.progress.remaining}{' '}
          <b className="font-semibold text-fg">
            {progress?.etaSec != null ? `~${formatClock(progress.etaSec)}` : '—'}
          </b>
        </span>
        <span>
          <b className="font-semibold text-fg">{progress ? Math.round(progress.fps) : 0}</b> {t.progress.fps}
        </span>
        <span>
          <b className="font-semibold text-fg">{progress ? progress.speed.toFixed(1) : '0.0'}×</b>
        </span>
      </div>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/** FR-19 result view. */
export function ResultView() {
  const result = useApp((s) => s.result);
  const reset = useApp((s) => s.reset);
  const back = useApp((s) => s.backToLoaded);
  const [previewFailed, setPreviewFailed] = useState(false);
  // The view stays mounted during its exit animation after the state is cleared.
  if (!result) return null;
  const raw = savedPercent(result.inputSize, result.outputSize);
  // Never claim "−100%" for a non-empty file.
  const saved = result.outputSize > 0 ? Math.min(99, raw) : raw;
  const larger = saved < 0;
  const outPct =
    result.inputSize > 0 ? Math.max(2, Math.min(100, (result.outputSize / result.inputSize) * 100)) : 100;
  const fileName = result.output.split(/[\\/]/).pop();

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1.1fr_1fr] gap-4.5" data-testid="result-view">
      <div className="checkerboard relative overflow-hidden rounded-[var(--radius-lg)] border border-line">
        {previewFailed ? (
          <div
            className="absolute inset-0 grid place-items-center text-muted"
            data-testid="result-preview-fallback"
          >
            <div className="flex flex-col items-center gap-2 text-[13px]">
              <ImageOff size={28} strokeWidth={1.5} />
              {t.done.previewUnavailable}
            </div>
          </div>
        ) : (
          <img
            src={result.url}
            alt={t.done.preview}
            onError={() => setPreviewFailed(true)}
            className="absolute inset-4 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] rounded-xl object-contain"
            data-testid="result-preview"
          />
        )}
      </div>
      <Card className="flex flex-col gap-4.5 overflow-auto p-6">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          className="grid size-11 place-items-center rounded-full bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-success"
        >
          <Check size={22} strokeWidth={2.25} />
        </motion.div>
        <h2 className="m-0 text-xl font-semibold">{larger ? t.done.titleLarger : t.done.title}</h2>
        <div
          className={cx(
            'tabular text-[44px] leading-none font-bold',
            larger ? 'text-warning' : 'text-success',
          )}
          data-testid="result-saved"
          data-larger={larger}
        >
          {larger ? `+${Math.abs(saved)}%` : `−${saved}%`}
        </div>
        {larger && (
          <p className="m-0 text-[13px] text-muted" data-testid="result-larger-hint">
            {t.done.largerHint}
          </p>
        )}
        <div className="flex flex-col gap-2 text-[13px] text-muted">
          <div className="flex justify-between">
            <span>{t.done.original}</span>
            <b className="tabular text-fg" data-testid="result-input-size">
              {formatBytes(result.inputSize)}
            </b>
          </div>
          <div className="h-2 overflow-hidden rounded-md bg-surface-2">
            <div className="h-full w-full rounded-md bg-line" />
          </div>
          <div className="flex justify-between">
            <span>{t.done.avif}</span>
            <b className="tabular text-fg" data-testid="result-output-size">
              {formatBytes(result.outputSize)}
            </b>
          </div>
          <div className="h-2 overflow-hidden rounded-md bg-surface-2">
            <motion.div
              className="bg-brand h-full rounded-md"
              initial={{ width: '100%' }}
              animate={{ width: `${outPct}%` }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <span className="selectable truncate" title={result.output}>
            {t.done.convertedIn(formatDuration(result.elapsedSec))} · {fileName}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            icon={<FolderOpen size={16} />}
            onClick={() => window.vt.shell.showInFolder(result.output)}
            data-testid="show-in-folder"
          >
            {t.done.showInFolder}
          </Button>
          <Button
            icon={<ExternalLink size={16} />}
            onClick={() => window.vt.shell.open(result.output)}
            data-testid="open-file"
          >
            {t.done.open}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={reset} data-testid="convert-another">
            {t.done.another}
          </Button>
          <Button size="sm" variant="ghost" onClick={back} data-testid="back-to-settings">
            {t.done.back}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/** FR-20 error view. */
export function ErrorView() {
  const error = useApp((s) => s.error);
  const retry = useApp((s) => s.startConversion);
  const lastChoice = useApp((s) => s.lastChoice);
  const back = useApp((s) => s.backToLoaded);
  const toast = useApp((s) => s.toast);
  const openSettings = useApp((s) => s.setSettingsOpen);
  const [showLog, setShowLog] = useState(false);
  if (!error) return null;
  const folderError = error.code === 'OUTPUT_DIR_NOT_WRITABLE';

  return (
    <Card
      className="m-auto flex w-[600px] max-w-full flex-col gap-3.5 p-6.5"
      data-testid="error-view"
      data-code={error.code}
    >
      <div className="grid size-11 place-items-center rounded-full bg-[color-mix(in_srgb,var(--danger)_16%,transparent)] text-danger">
        <AlertCircle size={22} />
      </div>
      <h2 className="m-0 text-xl font-semibold" data-testid="error-message">
        {error.message}
      </h2>
      <p className="m-0 text-sm text-muted" data-testid="error-explanation">
        {folderError ? t.error.folderExplanation : t.error.explanation}
      </p>
      {error.log && (
        <div>
          <button
            type="button"
            className="flex items-center gap-1 text-[13px] font-medium text-accent"
            aria-expanded={showLog}
            onClick={() => setShowLog(!showLog)}
            data-testid="toggle-log"
          >
            <ChevronDown size={14} className={cx('transition-transform', !showLog && '-rotate-90')} />
            {folderError
              ? showLog
                ? t.error.hideDetails
                : t.error.details
              : showLog
                ? t.error.hideLog
                : t.error.showLog}
          </button>
          {showLog && (
            <pre
              className="selectable mt-2 max-h-[220px] overflow-auto rounded-[10px] border border-line bg-surface-2 p-3 font-mono text-xs whitespace-pre-wrap text-muted"
              data-testid="error-log"
              tabIndex={0}
            >
              {error.log}
            </pre>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {folderError && (
          <Button variant="primary" onClick={() => openSettings(true)} data-testid="error-open-settings">
            {t.error.openSettings}
          </Button>
        )}
        <Button
          variant={folderError ? 'secondary' : 'primary'}
          onClick={() => void retry(lastChoice)}
          data-testid="try-again"
        >
          {t.error.tryAgain}
        </Button>
        {error.log && (
          <Button
            icon={<Copy size={16} />}
            data-testid="copy-log"
            onClick={() => {
              void window.vt.clipboard.write(error.log ?? '').then(() => toast(t.error.copied, 'success'));
            }}
          >
            {t.error.copyLog}
          </Button>
        )}
        <Button variant="ghost" onClick={back} data-testid="error-back">
          {t.error.back}
        </Button>
      </div>
    </Card>
  );
}
