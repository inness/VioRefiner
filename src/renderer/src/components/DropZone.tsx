import { useRef, useState, type DragEvent } from 'react';
import { FileVideo, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../store';
import { t } from '../i18n/en';
import { cx } from './ui';

/** Hidden file input shared by the drop zone and tests (setInputFiles). */
export function useFileInput() {
  const importPath = useApp((s) => s.importPath);
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept=".mp4,.m4v,video/mp4"
      className="hidden"
      data-testid="file-input"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void importPath(window.vt.file.pathForFile(file));
      }}
    />
  );
  return { input, open: () => ref.current?.click() };
}

/** FR-07 drag & drop target for the whole window. */
export function useWindowDrop() {
  const importPath = useApp((s) => s.importPath);
  const [over, setOver] = useState(false);
  const handlers = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!over) setOver(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files[0];
      if (file) void importPath(window.vt.file.pathForFile(file));
    },
  };
  return { over, handlers };
}

export function DropZone({ over }: { over: boolean }) {
  const pickFile = useApp((s) => s.pickFile);
  const loading = useApp((s) => s.phase === 'loading');

  return (
    <button
      type="button"
      data-testid="drop-zone"
      onClick={() => void pickFile()}
      disabled={loading}
      className={cx(
        'flex flex-1 flex-col items-center justify-center gap-3.5 rounded-[var(--radius-lg)] border-2 border-dashed text-center transition-all duration-200',
        'bg-[radial-gradient(ellipse_at_center,var(--accent-soft),transparent_70%)]',
        over
          ? 'border-accent bg-accent-soft'
          : 'border-line hover:border-[color-mix(in_srgb,var(--accent)_60%,var(--border))]',
      )}
    >
      <motion.div
        animate={{ scale: over ? 1.08 : 1 }}
        className="bg-brand grid size-[72px] place-items-center rounded-[22px] text-white shadow-[0_12px_40px_rgba(124,58,237,0.4)]"
      >
        {loading ? <Loader2 size={32} className="animate-spin" /> : <FileVideo size={32} strokeWidth={1.5} />}
      </motion.div>
      <h2 className="m-0 text-xl font-semibold">
        {loading ? t.drop.loading : over ? t.drop.release : t.drop.title}
      </h2>
      {!loading && !over && (
        <p className="m-0 text-sm text-muted">
          {t.drop.or} <span className="font-semibold text-accent">{t.drop.browse}</span> ·{' '}
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 text-xs">Ctrl</kbd>{' '}
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 text-xs">O</kbd>
        </p>
      )}
    </button>
  );
}
