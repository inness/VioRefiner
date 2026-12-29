import {
  forwardRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import * as RSlider from '@radix-ui/react-slider';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg' | 'sm';

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: ReactNode }
>(function Button({ variant = 'secondary', size = 'md', icon, className, children, ...rest }, ref) {
  const sizes: Record<Size, string> = {
    sm: 'h-8 px-3 text-[13px] rounded-[10px]',
    md: 'h-10 px-4 text-sm rounded-[var(--radius-md)]',
    lg: 'h-11 px-5 text-sm rounded-[var(--radius-md)]',
  };
  const variants: Record<Variant, string> = {
    primary: 'btn-primary font-semibold',
    secondary:
      'bg-surface-2 text-fg border border-line hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--border))] disabled:opacity-50',
    ghost: 'text-muted hover:text-fg hover:bg-accent-soft disabled:opacity-50',
    danger: 'bg-danger text-white hover:brightness-110 disabled:opacity-50',
  };
  return (
    <button
      ref={ref}
      type="button"
      className={cx(
        'no-drag inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors duration-150 select-none',
        sizes[size],
        variants[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export function IconButton({
  label,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'no-drag grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-fg',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  valueText,
  disabled,
  testId,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  valueText?: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <RSlider.Root
      className="relative flex h-5 w-full touch-none items-center select-none data-[disabled]:opacity-50"
      value={[value]}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onValueChange={(v) => onChange(v[0] ?? value)}
    >
      <RSlider.Track className="relative h-1 grow rounded-full border border-line bg-surface-2">
        <RSlider.Range className="bg-brand absolute h-full rounded-full" />
      </RSlider.Track>
      <RSlider.Thumb
        data-testid={testId}
        aria-label={label}
        aria-valuetext={valueText}
        className="block size-4 rounded-full border-[3px] border-accent bg-white shadow-md transition-transform hover:scale-110"
      />
    </RSlider.Root>
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'vt-select h-9 w-full rounded-[var(--radius-sm)] border border-line bg-surface-2 px-3 text-[13px] text-fg outline-none disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  brand,
  disabled,
  testIdPrefix,
}: {
  value: T | 'custom';
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  brand?: boolean;
  disabled?: boolean;
  testIdPrefix?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'grid gap-1 rounded-[var(--radius-md)] border border-line bg-surface-2 p-1',
        disabled && 'pointer-events-none opacity-50',
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-testid={testIdPrefix ? `${testIdPrefix}-${o.value}` : undefined}
            onClick={() => onChange(o.value)}
            className={cx(
              'h-8 rounded-[9px] text-[13px] font-medium transition-all duration-200',
              on
                ? brand
                  ? 'bg-brand text-white shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                  : 'bg-surface text-fg shadow-sm'
                : 'text-muted hover:text-fg',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
      <span>{children}</span>
      {right}
    </div>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('shadow-card rounded-[var(--radius-lg)] border border-line bg-surface', className)}
      {...rest}
    >
      {children}
    </div>
  );
}
