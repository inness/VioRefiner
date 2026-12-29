import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { ENCODERS, type Encoder, type PresetId } from '@shared/types';
import { FPS_CHOICES, PRESET_ORDER, WIDTH_CHOICES } from '@shared/presets';
import { SectionLabel, Segmented, Select, Slider, cx } from './ui';

function Field({
  label,
  children,
  value,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  value?: string;
  htmlFor?: string;
}) {
  return (
    <div className="mb-3.5 grid grid-cols-[96px_1fr_auto] items-center gap-2.5 text-[13px]">
      <label htmlFor={htmlFor}>{label}</label>
      <div className={value === undefined ? 'col-span-2' : ''}>{children}</div>
      {value !== undefined && <span className="tabular w-7 text-right text-xs text-muted">{value}</span>}
    </div>
  );
}

const fpsLabel = (v: number | null) => (v === null ? t.options.source : `${v} fps`);
const widthLabel = (v: number | null) => (v === null ? t.options.source : `${v} px`);

/** FR-12 / FR-13 presets and advanced options. */
export function OptionsPanel() {
  const options = useApp((s) => s.options);
  const preset = useApp((s) => s.preset);
  const caps = useApp((s) => s.status?.capabilities ?? null);
  const busy = useApp((s) => s.phase === 'converting');
  const setPreset = useApp((s) => s.setPreset);
  const setOption = useApp((s) => s.setOption);
  const [open, setOpen] = useState(true);
  const available = caps?.encoders ?? [];

  return (
    <aside
      className={cx(
        'flex w-[340px] shrink-0 flex-col gap-5 overflow-auto border-l border-line bg-[color-mix(in_srgb,var(--surface)_60%,transparent)] p-5 max-[1000px]:w-[300px]',
        busy && 'pointer-events-none opacity-50',
      )}
      aria-disabled={busy}
      data-testid="options-panel"
    >
      <div>
        <SectionLabel>{t.options.preset}</SectionLabel>
        <Segmented<Exclude<PresetId, 'custom'>>
          label={t.options.preset}
          value={preset}
          brand
          disabled={busy}
          testIdPrefix="preset"
          options={PRESET_ORDER.map((p) => ({ value: p, label: t.options.presets[p] }))}
          onChange={setPreset}
        />
        <div className="mt-2 text-xs text-muted" data-testid="preset-hint" data-preset={preset}>
          {t.options.presetHints[preset]}
        </div>
      </div>

      <div>
        <button
          type="button"
          className="mb-2.5 flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.08em] text-muted uppercase"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {t.options.advanced}
          <ChevronDown size={14} className={cx('transition-transform', !open && '-rotate-90')} />
        </button>
        {open && (
          <div>
            <Field label={t.options.encoder} htmlFor="opt-encoder">
              <Select
                id="opt-encoder"
                data-testid="opt-encoder"
                value={options.encoder}
                disabled={busy}
                onChange={(e) => setOption('encoder', e.target.value as Encoder)}
              >
                {ENCODERS.map((e) => (
                  <option key={e} value={e} disabled={caps !== null && !available.includes(e)}>
                    {t.options.encoders[e]}
                    {caps !== null && !available.includes(e) ? ` (${t.options.unavailable})` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.options.quality} value={String(options.crf)}>
              <Slider
                testId="opt-crf"
                label={t.options.quality}
                valueText={`CRF ${options.crf}. ${t.options.qualityHint}`}
                value={options.crf}
                min={0}
                max={63}
                disabled={busy}
                onChange={(v) => setOption('crf', v)}
              />
            </Field>
            <Field label={t.options.speed} value={String(options.speed)}>
              <Slider
                testId="opt-speed"
                label={t.options.speed}
                valueText={`${options.speed}. ${t.options.speedHint}`}
                value={options.speed}
                min={0}
                max={10}
                disabled={busy}
                onChange={(v) => setOption('speed', v)}
              />
            </Field>
            <Field label={t.options.fps} htmlFor="opt-fps">
              <Select
                id="opt-fps"
                data-testid="opt-fps"
                value={String(options.fps)}
                disabled={busy}
                onChange={(e) => setOption('fps', e.target.value === 'null' ? null : Number(e.target.value))}
              >
                {FPS_CHOICES.map((v) => (
                  <option key={String(v)} value={String(v)}>
                    {fpsLabel(v)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.options.width} htmlFor="opt-width">
              <Select
                id="opt-width"
                data-testid="opt-width"
                value={String(options.maxWidth)}
                disabled={busy}
                onChange={(e) =>
                  setOption('maxWidth', e.target.value === 'null' ? null : Number(e.target.value))
                }
              >
                {WIDTH_CHOICES.map((v) => (
                  <option key={String(v)} value={String(v)}>
                    {widthLabel(v)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.options.loop} htmlFor="opt-loop">
              <Select
                id="opt-loop"
                data-testid="opt-loop"
                value={options.loop}
                disabled={busy}
                onChange={(e) => setOption('loop', e.target.value as 'infinite' | 'once')}
              >
                <option value="infinite">{t.options.infinite}</option>
                <option value="once" disabled={caps !== null && !caps.loopOption}>
                  {t.options.once}
                </option>
              </Select>
            </Field>
            <Field label={t.options.chroma} htmlFor="opt-pixfmt">
              <Select
                id="opt-pixfmt"
                data-testid="opt-pixfmt"
                value={options.pixelFormat}
                disabled={busy}
                onChange={(e) => setOption('pixelFormat', e.target.value as 'yuv420p' | 'yuv444p')}
              >
                <option value="yuv420p">4:2:0</option>
                <option value="yuv444p" disabled={options.encoder === 'libsvtav1'}>
                  4:4:4
                </option>
              </Select>
            </Field>
          </div>
        )}
      </div>
    </aside>
  );
}
