import { describe, expect, it, vi } from 'vitest';
import { validateJob } from '../../src/main/ipc';
import { DEFAULT_OPTIONS } from '../../src/shared/presets';

vi.mock('electron', () => ({}));

const job = {
  input: 'D:/clip.mp4',
  trimStart: 0,
  trimEnd: 5,
  options: DEFAULT_OPTIONS,
  preset: 'balanced',
  overwrite: 'keep-both',
};

describe('validateJob', () => {
  it('UT-IPC-01 accepts a valid job and drops unknown keys', () => {
    expect(validateJob({ ...job, evil: 1 })).toEqual(job);
    expect(validateJob({ ...job, overwrite: 'whatever' })?.overwrite).toBeUndefined();
  });

  it('UT-IPC-02 rejects anything malformed', () => {
    const bad = [
      null,
      'job',
      {},
      { ...job, input: 1 },
      { ...job, trimStart: NaN },
      { ...job, trimEnd: Infinity },
      { ...job, preset: 'huge' },
      { ...job, options: { ...DEFAULT_OPTIONS, encoder: 'libx264' } },
    ];
    for (const j of bad) expect(validateJob(j)).toBeNull();
  });
});
