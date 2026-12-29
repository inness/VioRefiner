import type { VtApi } from '../../preload/api';

declare global {
  interface Window {
    vt: VtApi;
  }
}

export {};
