import { Minus, Moon, Settings2, Square, Sun, X } from 'lucide-react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { IconButton } from './ui';

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <div
      className="bg-brand grid place-items-center rounded-md shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="#fff">
        <path d="M4 4h4.2l3.8 10.5L15.8 4H20l-6 16h-4z" />
      </svg>
    </div>
  );
}

export function TitleBar({ effectiveTheme }: { effectiveTheme: 'light' | 'dark' }) {
  const platform = useApp((s) => s.appInfo?.platform);
  const updateSettings = useApp((s) => s.updateSettings);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const isMac = platform === 'darwin';
  const nextTheme = effectiveTheme === 'dark' ? 'light' : 'dark';

  return (
    <header
      className="drag relative z-10 flex h-10 shrink-0 items-center gap-2.5 border-b border-line pl-3.5"
      style={isMac ? { paddingLeft: 80 } : undefined}
      data-testid="titlebar"
    >
      <Logo />
      <span className="text-[13px] font-semibold tracking-[0.01em]">{t.appName}</span>
      <div className="flex-1" />
      <IconButton
        label={nextTheme === 'light' ? t.titlebar.themeToLight : t.titlebar.themeToDark}
        data-testid="theme-toggle"
        onClick={() => updateSettings({ theme: nextTheme })}
      >
        {effectiveTheme === 'dark' ? (
          <Moon size={18} strokeWidth={1.75} />
        ) : (
          <Sun size={18} strokeWidth={1.75} />
        )}
      </IconButton>
      <IconButton
        label={t.titlebar.settings}
        data-testid="settings-button"
        onClick={() => setSettingsOpen(true)}
      >
        <Settings2 size={18} strokeWidth={1.75} />
      </IconButton>
      {isMac ? (
        <div className="w-2" />
      ) : (
        <div className="no-drag ml-1.5 flex">
          <button
            type="button"
            aria-label={t.titlebar.minimize}
            className="grid h-10 w-[46px] place-items-center text-muted hover:bg-accent-soft hover:text-fg"
            onClick={() => window.vt.win.minimize()}
          >
            <Minus size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label={t.titlebar.maximize}
            className="grid h-10 w-[46px] place-items-center text-muted hover:bg-accent-soft hover:text-fg"
            onClick={() => window.vt.win.toggleMaximize()}
          >
            <Square size={13} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label={t.titlebar.close}
            className="grid h-10 w-[46px] place-items-center text-muted hover:bg-[#e81123] hover:text-white"
            onClick={() => window.vt.win.close()}
          >
            <X size={17} strokeWidth={1.5} />
          </button>
        </div>
      )}
    </header>
  );
}
