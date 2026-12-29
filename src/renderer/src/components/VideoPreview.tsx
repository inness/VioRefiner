import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import * as RSlider from '@radix-ui/react-slider';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { codecLabel, formatBytes, formatFps, formatTime } from '@shared/format';
import { Button, Card, cx } from './ui';

/** FR-10 embedded player that loops inside the trim range. */
export function VideoPreview({ dimmed = false }: { dimmed?: boolean }) {
  const video = useApp((s) => s.video);
  const trim = useApp((s) => s.trim);
  const duration = useApp((s) => s.duration);
  const setDuration = useApp((s) => s.setDuration);
  const setTrim = useApp((s) => s.setTrim);
  const pickFile = useApp((s) => s.pickFile);
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (v.currentTime < trim.start || v.currentTime > trim.end) v.currentTime = trim.start;
  }, [trim.start, trim.end]);

  useEffect(() => {
    const v = ref.current;
    if (v && dimmed) v.pause();
  }, [dimmed]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };

  if (!video) return null;
  const m = video.meta;
  return (
    <div
      className={cx(
        'flex min-h-0 flex-1 flex-col gap-3.5 transition-opacity',
        dimmed && 'pointer-events-none opacity-40',
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="m-0 truncate text-[15px] font-semibold" data-testid="video-name" title={video.path}>
          {video.name}
        </h3>
        <button
          type="button"
          className="text-[13px] font-semibold text-accent hover:underline"
          onClick={() => void pickFile()}
        >
          {t.loaded.replace}
        </button>
      </div>

      <div className="group relative min-h-0 flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-black">
        <video
          ref={ref}
          src={video.url}
          muted
          playsInline
          preload="metadata"
          data-testid="video-player"
          className="absolute inset-0 size-full object-contain"
          tabIndex={0}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.currentTime >= trim.end - 0.03 || v.currentTime < trim.start - 0.2)
              v.currentTime = trim.start;
            setTime(v.currentTime);
          }}
        />
        <div className="absolute inset-x-3.5 bottom-3.5 flex items-center gap-2.5 rounded-xl bg-black/60 px-3 py-2 text-xs text-white opacity-90 backdrop-blur-md transition-opacity group-hover:opacity-100">
          <button
            type="button"
            aria-label={playing ? t.loaded.pause : t.loaded.play}
            onClick={toggle}
            className="grid size-6 place-items-center"
          >
            {playing ? <Pause size={16} fill="#fff" /> : <Play size={16} fill="#fff" />}
          </button>
          <span className="tabular">
            {formatTime(time)} / {formatTime(duration)}
          </span>
        </div>
      </div>

      <TrimTimeline
        duration={duration}
        start={trim.start}
        end={trim.end}
        playhead={time}
        onChange={setTrim}
        onSetStart={() => setTrim(ref.current?.currentTime ?? trim.start, trim.end)}
        onSetEnd={() => setTrim(trim.start, ref.current?.currentTime ?? trim.end)}
        onReset={() => setTrim(0, duration)}
      />

      <div className="flex flex-wrap gap-2" data-testid="meta-chips">
        <Chip testId="chip-resolution">
          {m.width}×{m.height}
        </Chip>
        <Chip testId="chip-fps">{formatFps(m.fps)} fps</Chip>
        <Chip testId="chip-duration">{formatTime(duration)}</Chip>
        <Chip testId="chip-size">{formatBytes(m.size)}</Chip>
        <Chip testId="chip-codec">{codecLabel(m.codec)}</Chip>
      </div>
    </div>
  );
}

function Chip({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <span
      data-testid={testId}
      className="tabular rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-muted"
    >
      {children}
    </span>
  );
}

/** FR-11 dual-handle trim slider. */
function TrimTimeline(props: {
  duration: number;
  start: number;
  end: number;
  playhead: number;
  onChange: (s: number, e: number) => void;
  onSetStart: () => void;
  onSetEnd: () => void;
  onReset: () => void;
}) {
  const { duration, start, end, playhead } = props;
  const max = Math.max(duration, 0.1);
  return (
    <Card className="flex flex-col gap-3 px-4 py-3.5">
      <RSlider.Root
        className="timeline-track relative flex h-10 touch-none items-center rounded-[10px] border border-line select-none"
        min={0}
        max={max}
        step={0.1}
        minStepsBetweenThumbs={1}
        value={[start, end]}
        onValueChange={([s, e]) => props.onChange(s ?? start, e ?? end)}
        aria-label="Trim range"
      >
        <RSlider.Track className="relative h-full grow">
          <RSlider.Range className="absolute h-full rounded-[10px] border-2 border-accent bg-[linear-gradient(135deg,rgba(124,58,237,0.35),rgba(76,29,149,0.25),rgba(10,10,10,0.15))]" />
        </RSlider.Track>
        <div
          aria-hidden
          className="pointer-events-none absolute -top-1.5 -bottom-1.5 w-0.5 rounded bg-fg"
          style={{ left: `${(Math.min(playhead, max) / max) * 100}%` }}
        />
        <RSlider.Thumb
          aria-label={t.loaded.trimStart}
          aria-valuetext={`${t.loaded.start} ${start.toFixed(1)} seconds`}
          data-testid="trim-start-handle"
          className="block h-[30px] w-3.5 rounded-md border-2 border-accent bg-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
        />
        <RSlider.Thumb
          aria-label={t.loaded.trimEnd}
          aria-valuetext={`${t.loaded.end} ${end.toFixed(1)} seconds`}
          data-testid="trim-end-handle"
          className="block h-[30px] w-3.5 rounded-md border-2 border-accent bg-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
        />
      </RSlider.Root>
      <div className="tabular flex items-center justify-between gap-3 text-xs text-muted">
        <span>
          {t.loaded.start}{' '}
          <b className="font-semibold text-fg" data-testid="trim-start-label">
            {formatTime(start)}
          </b>
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={props.onSetStart}>
            {t.loaded.setStart}
          </Button>
          <span>
            {t.loaded.length}{' '}
            <b className="font-semibold text-fg" data-testid="trim-length">
              {(end - start).toFixed(1)} s
            </b>
          </span>
          <Button size="sm" variant="ghost" onClick={props.onSetEnd}>
            {t.loaded.setEnd}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={props.onReset}
            aria-label={t.loaded.reset}
            title={t.loaded.reset}
          >
            <RotateCcw size={14} />
          </Button>
        </div>
        <span>
          {t.loaded.end}{' '}
          <b className="font-semibold text-fg" data-testid="trim-end-label">
            {formatTime(end)}
          </b>
        </span>
      </div>
    </Card>
  );
}
