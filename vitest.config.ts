import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/main/ffmpeg/**/*.ts',
        'src/main/protocol.ts',
        'src/main/output.ts',
        'src/main/settings.ts',
        'src/shared/**/*.ts',
      ],
      thresholds: { lines: 90 },
    },
  },
});
