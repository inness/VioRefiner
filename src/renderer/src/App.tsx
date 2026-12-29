import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useApp } from './store';
import { TitleBar } from './components/TitleBar';
import { FfmpegBanner, FfmpegMissingCard } from './components/Ffmpeg';
import { DropZone, useFileInput, useWindowDrop } from './components/DropZone';
import { VideoPreview } from './components/VideoPreview';
import { OptionsPanel } from './components/OptionsPanel';
import { ActionBar } from './components/ActionBar';
import { ErrorView, ProgressView, ResultView } from './components/StageViews';
import { ConfirmOverwriteDialog, SettingsDialog } from './components/Dialogs';
import { Toaster } from './components/Toaster';

function useEffectiveTheme(): 'light' | 'dark' {
  const mode = useApp((s) => s.settings?.theme ?? 'system');
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  const theme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themeMode = mode;
  }, [theme, mode]);
  return theme;
}

/** FR-24 keyboard shortcuts. */
function useShortcuts(openFile: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useApp.getState();
      const mod = e.ctrlKey || e.metaKey;
      const dialogOpen = s.settingsOpen || s.confirmPath !== null;
      if (mod && e.key.toLowerCase() === 'o' && !dialogOpen) {
        e.preventDefault();
        if (s.phase !== 'converting') openFile();
      } else if (mod && e.key === 'Enter' && !dialogOpen) {
        e.preventDefault();
        void s.requestConvert();
      } else if (mod && e.key === ',') {
        e.preventDefault();
        s.setSettingsOpen(true);
      } else if (e.key === 'Escape' && s.phase === 'converting' && !dialogOpen) {
        e.preventDefault();
        void s.cancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openFile]);
}

export function App() {
  const init = useApp((s) => s.init);
  const phase = useApp((s) => s.phase);
  const status = useApp((s) => s.status);
  const hasVideo = useApp((s) => s.video !== null);
  const pickFile = useApp((s) => s.pickFile);
  const theme = useEffectiveTheme();
  const fileInput = useFileInput();
  const { over, handlers } = useWindowDrop();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void init().finally(() => setReady(true));
  }, [init]);

  useShortcuts(() => void pickFile());

  const missing = status?.state === 'missing';
  let stage: ReactNode;
  let key: string;
  if (phase === 'converting') {
    stage = <ProgressView />;
    key = 'converting';
  } else if (phase === 'done') {
    stage = <ResultView />;
    key = 'done';
  } else if (phase === 'error') {
    stage = <ErrorView />;
    key = 'error';
  } else if (hasVideo && phase === 'loaded') {
    stage = <VideoPreview />;
    key = 'loaded';
  } else if (missing) {
    stage = <FfmpegMissingCard />;
    key = 'missing';
  } else {
    stage = <DropZone over={over} />;
    key = 'empty';
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="app-glow relative flex h-full flex-col overflow-hidden bg-bg"
        data-testid="app"
        data-phase={phase}
        data-ready={ready}
        {...handlers}
      >
        <TitleBar effectiveTheme={theme} />
        <FfmpegBanner />
        <div className="relative z-10 flex min-h-0 flex-1">
          <main className="flex min-w-0 flex-1 flex-col gap-3.5 p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={key}
                className="flex min-h-0 flex-1 flex-col"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {stage}
              </motion.div>
            </AnimatePresence>
          </main>
          <OptionsPanel />
        </div>
        <ActionBar />
        <Toaster />
        <SettingsDialog />
        <ConfirmOverwriteDialog />
        {fileInput.input}
        {over && phase !== 'converting' && (
          <div
            className="pointer-events-none absolute inset-0 z-30 border-2 border-accent bg-accent-soft"
            aria-hidden
          />
        )}
      </div>
    </MotionConfig>
  );
}
